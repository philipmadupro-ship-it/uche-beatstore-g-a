/**
 * Cloud render worker for U2C Beatstore (mig 208).
 *
 * Runs on a machine that has the U2C Studio native renderer (BEATMAKING-VISUALS
 * /motion: Node 22, ffmpeg, Python venv, Chromium). It claims a job from the
 * store, downloads the beat, renders it, uploads the MP4 through the ordinary
 * visualizer upload (source "server-render") and reports back.
 *
 *   U2C_STORE_URL=https://…  U2C_TOKEN=u2c_…  U2C_RENDERER_DIR=/path/to/motion \
 *   node --experimental-strip-types scripts/render-worker/worker.ts
 *
 * The token needs BOTH scopes: visualizer:render (claim, audio, heartbeat,
 * complete, fail) and visualizer:write (the upload). Make it in Settings →
 * Access tokens → "Render worker". Erasable TypeScript only, so Node runs it
 * as is; the logic is exported and tested (src/lib/visualizers/render-worker.test.ts).
 */
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { sendVisualizer } from '../../src/lib/visualizers/client-upload.ts';

export interface WorkerJob {
  id: string;
  trackId: string;
  title: string;
  aspect: '9:16' | '16:9';
  lengthSeconds: number;
  look: string;
  stage: string;
  cueSheet: Record<string, unknown> | null;
  audioPath: string;
  coverUrl?: string | null;
  heartbeatSeconds: number;
}

export interface WorkerDeps {
  baseUrl: string;
  token: string;
  /** The renderer checkout (BEATMAKING-VISUALS/motion). */
  rendererDir: string;
  fetchImpl?: typeof fetch;
  /** Turn whatever was downloaded into a WAV the renderer accepts. */
  toWav?: (input: string, output: string, signal: AbortSignal) => Promise<void>;
  /** Run `node <args>` in cwd; reject on a non-zero exit or when the signal aborts. */
  render?: (args: string[], cwd: string, signal: AbortSignal) => Promise<void>;
  /** Square-crop an image to a 1024 px JPEG (the renderer's cover format). */
  cropCover?: (input: string, output: string, signal: AbortSignal) => Promise<void>;
  /** Longest cover the worker will download. */
  maxCoverBytes?: number;
  /** Length of the finished MP4 in seconds, or null if unknown. */
  probeSeconds?: (file: string) => Promise<number | null>;
  log?: (msg: string) => void;
  renderTimeoutMs?: number;
  /** Heartbeat period in ms; defaults to the job's own (tests shorten it). */
  heartbeatMs?: number;
}

export type RunResult = 'idle' | 'done' | 'failed' | 'canceled';

/** The renderer's CLI (motion/README.md). A title is one argument and can never start a flag. */
export function rendererArgs(job: WorkerJob, paths: { beat: string; out: string; cues?: string }): string[] {
  const title = job.title.replace(/^[-\s]+/, '') || 'U2C';
  return [
    'render.mjs',
    '--beat', paths.beat,
    '--look', job.look,
    '--stage', job.stage,
    '--aspect', job.aspect,
    '--len', String(job.lengthSeconds),
    '--title', title,
    '--out', paths.out,
    ...(paths.cues ? ['--cues', paths.cues] : []),
  ];
}

/** Where the renderer reads its covers; slot 0 is the beat's cover (tools/u2c.py apply_covers). */
export const coverSlotPath = (rendererDir: string) => join(rendererDir, 'film', 'v9', 'assets', 'covers', 'cover-0.jpg');

/**
 * Put the beat's cover in the renderer's slot 0 for ONE render and give the
 * renderer's own cover back afterwards. Best effort by design: a cover that
 * cannot be fetched is a log line, never a failed job (the renderer has a
 * default). Only an https URL or a path on the store is fetched (the store
 * already filters, this is the second line), and the cover is capped in size.
 * Returns the restore function.
 */
export async function installCover(job: WorkerJob, deps: WorkerDeps, dir: string, signal: AbortSignal): Promise<() => Promise<void>> {
  const none = async () => undefined;
  if (!job.coverUrl) return none;
  const log = deps.log ?? (() => undefined);
  const f = deps.fetchImpl ?? fetch;
  const base = deps.baseUrl.replace(/\/$/, '');
  let url: URL;
  try { url = new URL(job.coverUrl, `${base}/`); } catch { return none; }
  const sameStore = url.origin === new URL(base).origin;
  if (url.protocol !== 'https:' && !sameStore) { log('cover skipped: not https'); return none; }

  const slot = coverSlotPath(deps.rendererDir);
  let backup: Buffer | null = null;
  try {
    const res = await f(url.toString(), { signal, headers: sameStore ? { authorization: `Bearer ${deps.token}` } : {} });
    if (!res.ok || !res.body) { log(`cover skipped: ${res.status}`); return none; }
    const max = deps.maxCoverBytes ?? 15 * 1024 * 1024;
    const raw = join(dir, 'cover.src');
    let got = 0;
    const limit = new Transform({ transform(chunk, _e, cb) { got += chunk.length; cb(got > max ? new Error('cover too large') : null, chunk); } });
    await pipeline(Readable.fromWeb(res.body as never), limit, createWriteStream(raw));
    const cropped = join(dir, 'cover.jpg');
    await (deps.cropCover ?? ((i, o, s) => runProcess('ffmpeg', ['-y', '-loglevel', 'error', '-i', i, '-vf', "crop='min(iw,ih)':'min(iw,ih)',scale=1024:1024:flags=lanczos", '-frames:v', '1', '-q:v', '2', o], undefined, s, 60_000)))(raw, cropped, signal);
    backup = await readFile(slot).catch(() => null);
    await writeFile(slot, await readFile(cropped));
    log('cover installed');
    return async () => {
      if (backup) await writeFile(slot, backup).catch(() => undefined);
    };
  } catch (err) {
    log(`cover skipped: ${err instanceof Error ? err.message : String(err)}`);
    if (backup) await writeFile(slot, backup).catch(() => undefined);
    return none;
  }
}

/** What the producer is told. Never a path, a command line or a token. */
export function publicReason(err: unknown): string {
  const m = err instanceof Error ? err.message : '';
  if (/timed out/i.test(m)) return 'The render took too long and was stopped.';
  if (/audio/i.test(m) && /download|fetch/i.test(m)) return 'The beat\'s audio could not be fetched.';
  if (/upload/i.test(m)) return 'The finished video could not be uploaded.';
  return 'The renderer failed on this beat.';
}

const runProcess = (cmd: string, args: string[], cwd: string | undefined, signal: AbortSignal, timeoutMs: number): Promise<void> =>
  new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: ['ignore', 'inherit', 'inherit'] });
    const stop = () => child.kill('SIGKILL');
    const timer = setTimeout(() => { stop(); reject(new Error('render timed out')); }, timeoutMs);
    signal.addEventListener('abort', stop, { once: true });
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code, sig) => {
      clearTimeout(timer);
      if (signal.aborted) reject(new Error('aborted'));
      else if (code === 0) resolve();
      else reject(new Error(`${cmd} exited ${code ?? sig}`));
    });
  });

export async function runOnce(deps: WorkerDeps): Promise<RunResult> {
  const f = deps.fetchImpl ?? fetch;
  const log = deps.log ?? (() => undefined);
  const base = deps.baseUrl.replace(/\/$/, '');
  const auth = { authorization: `Bearer ${deps.token}` };
  const json = { ...auth, 'content-type': 'application/json' };
  const timeoutMs = deps.renderTimeoutMs ?? 30 * 60_000;

  const claim = await f(`${base}/api/render/claim`, { method: 'POST', headers: auth });
  if (claim.status === 204) return 'idle';
  if (!claim.ok) throw new Error(`claim failed (${claim.status})`);
  const { job } = (await claim.json()) as { job: WorkerJob };
  log(`claimed ${job.id} (${job.look}/${job.stage} ${job.aspect} ${job.lengthSeconds}s)`);

  const dir = await mkdtemp(join(tmpdir(), 'u2c-render-'));
  const abort = new AbortController();
  let canceled = false;
  let restoreCover: () => Promise<void> = async () => undefined;
  const beat = setInterval(async () => {
    try {
      const r = await f(`${base}/api/render/jobs/${job.id}/heartbeat`, { method: 'POST', headers: auth });
      if (r.status === 409) { canceled = true; abort.abort(); }
    } catch { /* a missed heartbeat is retried; the store waits out the stale window */ }
  }, deps.heartbeatMs ?? Math.max(1, job.heartbeatSeconds) * 1000);

  const report = async (path: 'fail' | 'complete', body: unknown) => {
    const r = await f(`${base}/api/render/jobs/${job.id}/${path}`, { method: 'POST', headers: json, body: JSON.stringify(body) });
    return r.status;
  };

  try {
    const raw = join(dir, 'audio.src');
    const wav = join(dir, 'beat.wav');
    const out = join(dir, 'out.mp4');

    const audio = await f(`${base}${job.audioPath}`, { headers: auth, signal: abort.signal });
    if (!audio.ok || !audio.body) throw new Error(`audio download failed (${audio.status})`);
    await pipeline(Readable.fromWeb(audio.body as never), createWriteStream(raw));

    await (deps.toWav ?? ((i, o, s) => runProcess('ffmpeg', ['-y', '-loglevel', 'error', '-i', i, '-ar', '44100', '-ac', '2', o], undefined, s, timeoutMs)))(raw, wav, abort.signal);

    let cues: string | undefined;
    if (job.cueSheet) { cues = join(dir, 'cues.json'); await writeFile(cues, JSON.stringify(job.cueSheet)); }

    const args = rendererArgs(job, { beat: wav, out, cues });
    restoreCover = await installCover(job, deps, dir, abort.signal);
    await (deps.render ?? ((a, cwd, s) => runProcess(process.execPath, a, cwd, s, timeoutMs)))(args, deps.rendererDir, abort.signal);
    if (canceled) return 'canceled';

    const size = (await stat(out)).size;
    if (size <= 0) throw new Error('renderer wrote an empty file');
    const seconds = (await (deps.probeSeconds ?? defaultProbe)(out)) ?? job.lengthSeconds;
    const visualizer = await sendVisualizer({
      trackId: job.trackId,
      file: new Blob([await readFile(out)], { type: 'video/mp4' }),
      aspect: job.aspect,
      lengthSeconds: Math.min(600, Math.max(0.1, Math.round(seconds * 100) / 100)),
      stage: job.stage,
      look: job.look,
      source: 'server-render',
      cueSheet: job.cueSheet,
      baseUrl: base,
      headers: auth,
      fetchImpl: f,
    });
    if (canceled) return 'canceled';
    const status = await report('complete', { visualizer_id: visualizer.id });
    if (status === 409) return 'canceled';
    log(`done ${job.id}`);
    return 'done';
  } catch (err) {
    if (canceled || abort.signal.aborted) return 'canceled';
    log(`failed ${job.id}: ${err instanceof Error ? err.message : String(err)}`);
    await report('fail', { error: publicReason(err) }).catch(() => undefined);
    return 'failed';
  } finally {
    clearInterval(beat);
    await restoreCover().catch(() => undefined);
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function defaultProbe(file: string): Promise<number | null> {
  let text = '';
  await new Promise<void>((resolve) => {
    const c = spawn('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { stdio: ['ignore', 'pipe', 'ignore'] });
    c.stdout.on('data', (d) => { text += String(d); });
    c.on('close', () => resolve());
    c.on('error', () => resolve());
  });
  const n = Number.parseFloat(text);
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function main() {
  const baseUrl = process.env.U2C_STORE_URL ?? '';
  const token = process.env.U2C_TOKEN ?? '';
  const rendererDir = process.env.U2C_RENDERER_DIR ?? '';
  if (!baseUrl || !token || !rendererDir) {
    console.error('Set U2C_STORE_URL, U2C_TOKEN and U2C_RENDERER_DIR (the motion/ folder).');
    process.exit(2);
  }
  const pollMs = Number(process.env.U2C_POLL_SECONDS ?? '15') * 1000;
  let stopping = false;
  for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { stopping = true; });
  const log = (m: string) => console.log(`[${new Date().toISOString()}] ${m}`);
  log('render worker started');
  while (!stopping) {
    let result: RunResult = 'idle';
    try { result = await runOnce({ baseUrl, token, rendererDir, log }); } catch (e) { log(`error: ${e instanceof Error ? e.message : String(e)}`); }
    // Work waiting? Ask again at once; otherwise (or after an error) sleep.
    if (result === 'idle' || result === 'failed') await new Promise((r) => setTimeout(r, pollMs));
  }
  log('render worker stopped');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void main();
