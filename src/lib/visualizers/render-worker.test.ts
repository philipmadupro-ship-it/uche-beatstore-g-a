// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { coverSlotPath, installCover, publicReason, rendererArgs, runOnce, type WorkerJob } from '../../../scripts/render-worker/worker';

const TRACK = '0b2a3c4d-1111-4222-8333-444455556666';
const JOB: WorkerJob = {
  id: 'job1', trackId: TRACK, title: 'Night Shift', aspect: '9:16', lengthSeconds: 30, look: 'exe', stage: 'rubedo',
  cueSheet: { version: 1 }, audioPath: '/api/render/jobs/job1/audio', heartbeatSeconds: 30,
};
const MP4 = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 1, 2, 3, 4]);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });

interface Call { url: string; method: string; body?: string; auth?: string }

function makeFetch(opts: { claim?: Response; heartbeat?: number; complete?: number } = {}) {
  const calls: Call[] = [];
  const f = (async (url: string, init: RequestInit = {}) => {
    const headers = (init.headers ?? {}) as Record<string, string>;
    calls.push({ url, method: init.method ?? 'GET', body: typeof init.body === 'string' ? init.body : undefined, auth: headers.authorization });
    if (url.endsWith('/api/render/claim')) return opts.claim ?? json({ job: JOB });
    if (url.endsWith('/audio')) return new Response('RIFFfake', { status: 200 });
    if (url.endsWith('/heartbeat')) return json({ ok: true }, opts.heartbeat ?? 200);
    if (url.endsWith('/presign')) return json({ uploadId: 'n'.repeat(24), uploadUrl: 'https://bucket.example/o?sig', method: 'PUT', headers: { 'content-type': 'video/mp4' } });
    if (url.startsWith('https://bucket.example')) return new Response(null, { status: 200 });
    if (url.endsWith('/visualizer')) return json({ visualizer: { id: 'viz1' } }, 201);
    if (url.endsWith('/complete')) return json({ ok: true }, opts.complete ?? 200);
    if (url.endsWith('/fail')) return json({ ok: true });
    return new Response('?', { status: 500 });
  }) as unknown as typeof fetch;
  return { f, calls };
}

const base = { baseUrl: 'https://s.example', token: 'u2c_x', rendererDir: '/renderer' };
const goodRender = (seen: { args?: string[]; cues?: unknown }) => async (args: string[]) => {
  seen.args = args;
  const { writeFile } = await import('node:fs/promises');
  await writeFile(args[args.indexOf('--out') + 1], MP4);
  const ci = args.indexOf('--cues');
  if (ci >= 0) seen.cues = JSON.parse(await readFile(args[ci + 1], 'utf8'));
};

describe('rendererArgs', () => {
  it('builds the documented CLI, with the cue sheet only when there is one', () => {
    const a = rendererArgs(JOB, { beat: '/t/beat.wav', out: '/t/out.mp4', cues: '/t/cues.json' });
    expect(a).toEqual(['render.mjs', '--beat', '/t/beat.wav', '--look', 'exe', '--stage', 'rubedo', '--aspect', '9:16', '--len', '30', '--title', 'Night Shift', '--out', '/t/out.mp4', '--cues', '/t/cues.json']);
    expect(rendererArgs(JOB, { beat: 'b', out: 'o' })).not.toContain('--cues');
  });
  it('a title can never become a flag', () => {
    const a = rendererArgs({ ...JOB, title: '--out /etc/passwd' }, { beat: 'b', out: 'o' });
    expect(a[a.indexOf('--title') + 1]).toBe('out /etc/passwd');
    expect(rendererArgs({ ...JOB, title: '---' }, { beat: 'b', out: 'o' })[12]).toBe('U2C');
  });
});

describe('publicReason', () => {
  it('never leaks paths or commands', () => {
    const r = publicReason(new Error('node exited 1 at /home/secret/render.mjs'));
    expect(r).toBe('The renderer failed on this beat.');
    expect(publicReason(new Error('render timed out'))).toMatch(/too long/);
  });
});

describe('runOnce', () => {
  it('is idle when there is no job', async () => {
    const { f, calls } = makeFetch({ claim: new Response(null, { status: 204 }) });
    expect(await runOnce({ ...base, fetchImpl: f })).toBe('idle');
    expect(calls).toHaveLength(1);
    expect(calls[0].auth).toBe('Bearer u2c_x');
  });

  it('claims, downloads, renders, uploads as server-render and completes', async () => {
    const { f, calls } = makeFetch();
    const seen: { args?: string[]; cues?: unknown } = {};
    const res = await runOnce({ ...base, fetchImpl: f, toWav: async (i, o) => { const { copyFile } = await import('node:fs/promises'); await copyFile(i, o); }, render: goodRender(seen), probeSeconds: async () => 29.97 });
    expect(res).toBe('done');
    expect(seen.args?.[0]).toBe('render.mjs');
    expect(seen.cues).toEqual({ version: 1 });
    const urls = calls.map((c) => c.url.replace('https://s.example', ''));
    expect(urls).toEqual([
      '/api/render/claim', '/api/render/jobs/job1/audio',
      `/api/tracks/${TRACK}/visualizer/presign`, 'https://bucket.example/o?sig', `/api/tracks/${TRACK}/visualizer`,
      '/api/render/jobs/job1/complete',
    ]);
    const register = JSON.parse(calls[4].body ?? '{}');
    expect(register).toMatchObject({ aspect: '9:16', length_s: 29.97, source: 'server-render', stage: 'rubedo', look: 'exe' });
    expect(JSON.parse(calls[5].body ?? '{}')).toEqual({ visualizer_id: 'viz1' });
    expect(calls[3].auth).toBeUndefined(); // the bucket never sees our token
  });

  it('reports a renderer failure with a safe reason and uploads nothing', async () => {
    const { f, calls } = makeFetch();
    const res = await runOnce({ ...base, fetchImpl: f, toWav: async () => undefined, render: async () => { throw new Error('node exited 1 /secret/path'); } });
    expect(res).toBe('failed');
    const fail = calls.find((c) => c.url.endsWith('/fail'));
    expect(JSON.parse(fail?.body ?? '{}').error).toBe('The renderer failed on this beat.');
    expect(calls.some((c) => c.url.endsWith('/presign'))).toBe(false);
  });

  it('drops a job that was canceled while rendering: no upload, no report', async () => {
    const { f, calls } = makeFetch({ heartbeat: 409 });
    const res = await runOnce({
      ...base, fetchImpl: f, toWav: async () => undefined, heartbeatMs: 20,
      render: (_a, _c, signal) => new Promise((_ok, bad) => { signal.addEventListener('abort', () => bad(new Error('aborted'))); }),
    });
    expect(res).toBe('canceled');
    expect(calls.some((c) => c.url.endsWith('/presign') || c.url.endsWith('/fail') || c.url.endsWith('/complete'))).toBe(false);
  }, 10_000);

  it('a 409 on complete means the job was canceled after upload', async () => {
    const { f } = makeFetch({ complete: 409 });
    const res = await runOnce({ ...base, fetchImpl: f, toWav: async () => undefined, render: goodRender({}), probeSeconds: async () => null });
    expect(res).toBe('canceled');
  });
});

describe('covers', () => {
  const coverJob: WorkerJob = { ...JOB, coverUrl: 'https://cdn.example.com/c.jpg' };
  async function setup() {
    const rendererDir = await mkdtemp(join(tmpdir(), 'u2c-rd-'));
    await mkdir(join(rendererDir, 'film', 'v9', 'assets', 'covers'), { recursive: true });
    await writeFile(coverSlotPath(rendererDir), 'DEFAULT-COVER');
    const work = await mkdtemp(join(tmpdir(), 'u2c-work-'));
    return { rendererDir, work };
  }
  const coverFetch = (res: () => Response, seen: string[] = []) => (async (url: string, init?: RequestInit) => {
    seen.push(`${url} auth=${(init?.headers as Record<string, string> | undefined)?.authorization ?? 'none'}`);
    return res();
  }) as unknown as typeof fetch;
  const crop = async (i: string, o: string) => { await writeFile(o, 'CROPPED:' + (await readFile(i, 'utf8'))); };

  it('puts the beat cover in slot 0 for the render and gives the renderer its own back', async () => {
    const { rendererDir, work } = await setup();
    const seen: string[] = [];
    const restore = await installCover(coverJob, { baseUrl: 'https://s.example', token: 'u2c_x', rendererDir, fetchImpl: coverFetch(() => new Response('IMG'), seen), cropCover: crop }, work, new AbortController().signal);
    expect(await readFile(coverSlotPath(rendererDir), 'utf8')).toBe('CROPPED:IMG');
    expect(seen).toEqual(['https://cdn.example.com/c.jpg auth=none']); // a third-party host never sees our token
    await restore();
    expect(await readFile(coverSlotPath(rendererDir), 'utf8')).toBe('DEFAULT-COVER');
    await rm(rendererDir, { recursive: true, force: true }); await rm(work, { recursive: true, force: true });
  });

  it('sends the token only to the store itself', async () => {
    const { rendererDir, work } = await setup();
    const seen: string[] = [];
    await installCover({ ...JOB, coverUrl: '/api/covers/a.jpg' }, { baseUrl: 'https://s.example', token: 'u2c_x', rendererDir, fetchImpl: coverFetch(() => new Response('IMG'), seen), cropCover: crop }, work, new AbortController().signal);
    expect(seen).toEqual(['https://s.example/api/covers/a.jpg auth=Bearer u2c_x']);
    await rm(rendererDir, { recursive: true, force: true }); await rm(work, { recursive: true, force: true });
  });

  it.each([
    ['no cover on the job', { ...JOB, coverUrl: null }, () => new Response('IMG')],
    ['a failing download', coverJob, () => new Response('nope', { status: 404 })],
    ['a non-https cover on another host', { ...JOB, coverUrl: 'http://evil.example/c.jpg' }, () => new Response('IMG')],
  ])('leaves the renderer\'s own cover alone for %s', async (_n, job, res) => {
    const { rendererDir, work } = await setup();
    const restore = await installCover(job as WorkerJob, { baseUrl: 'https://s.example', token: 'u2c_x', rendererDir, fetchImpl: coverFetch(res), cropCover: crop }, work, new AbortController().signal);
    await restore();
    expect(await readFile(coverSlotPath(rendererDir), 'utf8')).toBe('DEFAULT-COVER');
    await rm(rendererDir, { recursive: true, force: true }); await rm(work, { recursive: true, force: true });
  });

  it('refuses an oversized cover and restores what was there', async () => {
    const { rendererDir, work } = await setup();
    const restore = await installCover(coverJob, { baseUrl: 'https://s.example', token: 'u2c_x', rendererDir, maxCoverBytes: 4, fetchImpl: coverFetch(() => new Response('0123456789')), cropCover: crop }, work, new AbortController().signal);
    await restore();
    expect(await readFile(coverSlotPath(rendererDir), 'utf8')).toBe('DEFAULT-COVER');
    await rm(rendererDir, { recursive: true, force: true }); await rm(work, { recursive: true, force: true });
  });

  it('a cover problem never fails the render job', async () => {
    const { rendererDir } = await setup();
    const calls: string[] = [];
    const f = (async (url: string) => {
      calls.push(url);
      if (url.endsWith('/api/render/claim')) return json({ job: coverJob });
      if (url.includes('c.jpg')) return new Response('x', { status: 500 });
      if (url.endsWith('/audio')) return new Response('RIFFfake');
      if (url.endsWith('/heartbeat')) return json({ ok: true });
      if (url.endsWith('/presign')) return json({ uploadId: 'n'.repeat(24), uploadUrl: 'https://bucket.example/o', method: 'PUT', headers: {} });
      if (url.startsWith('https://bucket.example')) return new Response(null, { status: 200 });
      if (url.endsWith('/visualizer')) return json({ visualizer: { id: 'v' } }, 201);
      return json({ ok: true });
    }) as unknown as typeof fetch;
    const res = await runOnce({ baseUrl: 'https://s.example', token: 'u2c_x', rendererDir, fetchImpl: f, toWav: async () => undefined, render: goodRender({}), probeSeconds: async () => 15 });
    expect(res).toBe('done');
    await rm(rendererDir, { recursive: true, force: true });
  });
});
