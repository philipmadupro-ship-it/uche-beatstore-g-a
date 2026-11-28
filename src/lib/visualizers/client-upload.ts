/**
 * Browser / Node client for sending a rendered MP4 to the store: presign →
 * PUT → register. Pure orchestration over an injectable `fetch`, so it is
 * tested without a network. Used by the dashboard page; the Studio web app,
 * the plugin and the Python tool follow the same three calls (docs/…).
 */
import type { VisualizerAspect, VisualizerSource } from './rules';
import type { VisualizerView } from './view';

export interface SendVisualizerInput {
  trackId: string;
  file: Blob;
  aspect: VisualizerAspect;
  lengthSeconds: number;
  stage?: string | null;
  look?: string | null;
  source?: VisualizerSource;
  cueSheet?: Record<string, unknown> | null;
  /** Origin of the store, e.g. https://… ; empty = same origin. */
  baseUrl?: string;
  /** Extra headers for every store call (a bearer token for non-browser clients). */
  headers?: Record<string, string>;
  fetchImpl?: typeof fetch;
  onProgress?: (step: 'presign' | 'upload' | 'register') => void;
}

export class VisualizerUploadError extends Error {
  readonly status: number;
  readonly step: 'presign' | 'upload' | 'register';
  constructor(message: string, status: number, step: 'presign' | 'upload' | 'register') {
    super(message);
    this.status = status;
    this.step = step;
  }
}

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const j = (await res.json()) as { error?: string };
    return j.error || fallback;
  } catch {
    return fallback;
  }
}

export async function sendVisualizer(input: SendVisualizerInput): Promise<VisualizerView> {
  const f = input.fetchImpl ?? fetch;
  const base = input.baseUrl ?? '';
  const common = { 'content-type': 'application/json', ...(input.headers ?? {}) };
  const track = `${base}/api/tracks/${input.trackId}/visualizer`;

  input.onProgress?.('presign');
  const pre = await f(`${track}/presign`, { method: 'POST', headers: common, body: JSON.stringify({ size_bytes: input.file.size }) });
  if (!pre.ok) throw new VisualizerUploadError(await readError(pre, 'Could not start the upload'), pre.status, 'presign');
  const signed = (await pre.json()) as { uploadId: string; uploadUrl: string; method: 'PUT'; headers: Record<string, string> };

  input.onProgress?.('upload');
  // A same-origin URL (local dev) takes the session / token; a presigned bucket URL must carry neither.
  const sameOrigin = signed.uploadUrl.startsWith('/');
  const put = await f(sameOrigin ? `${base}${signed.uploadUrl}` : signed.uploadUrl, {
    method: signed.method,
    headers: { ...signed.headers, ...(sameOrigin ? input.headers ?? {} : {}) },
    body: input.file,
  });
  if (!put.ok) throw new VisualizerUploadError(await readError(put, 'The upload failed'), put.status, 'upload');

  input.onProgress?.('register');
  const reg = await f(track, {
    method: 'POST',
    headers: common,
    body: JSON.stringify({
      upload_id: signed.uploadId,
      aspect: input.aspect,
      length_s: input.lengthSeconds,
      stage: input.stage ?? null,
      look: input.look ?? null,
      source: input.source ?? 'studio-web',
      cue_sheet: input.cueSheet ?? null,
    }),
  });
  if (!reg.ok) throw new VisualizerUploadError(await readError(reg, 'Could not save the visualizer'), reg.status, 'register');
  return ((await reg.json()) as { visualizer: VisualizerView }).visualizer;
}
