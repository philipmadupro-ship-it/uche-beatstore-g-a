/**
 * Beats sent from the DAW plugin (mig 210 scope `beats:write`), pure parts.
 *
 * Same shape as the visualizer upload: presign → PUT straight to the private
 * bucket → register. The storage key is minted from the token's OWNER and an
 * opaque nonce, so a client never names a key and one producer can never
 * register another's upload even if it learned the nonce.
 */
import { ALLOWED_EXT, MAX_BYTES, detectContentType } from '@/lib/upload/audio-rules';

const NONCE_SHAPE = /^[A-Za-z0-9_-]{16,64}$/;
const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_PLUGIN_BEAT_BYTES = MAX_BYTES;

export function audioExt(fileName: string): string | null {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  return fileName.includes('.') && ALLOWED_EXT.includes(ext) ? ext : null;
}

export function beatContentType(ext: string): string {
  return detectContentType(ext, 'application/octet-stream');
}

/** `tracks/plugin/<owner>/<nonce>.<ext>` in the private bucket. */
export function pluginBeatKey(userId: string, nonce: string, ext: string): string {
  if (!UUID_SHAPE.test(userId) && !/^[A-Za-z0-9_-]{1,64}$/.test(userId)) throw new Error('bad owner');
  if (!NONCE_SHAPE.test(nonce)) throw new Error('bad upload id');
  if (!ALLOWED_EXT.includes(ext)) throw new Error('bad extension');
  return `tracks/plugin/${userId}/${nonce}.${ext}`;
}

/** Local development (no R2): the same key, under public/uploads like every local track. */
export function localBeatPath(key: string): string {
  return `/uploads/${key.replace(/^tracks\//, '')}`;
}

export type BeatFileProblem = { status: 400 | 413 | 415; error: string } | null;

export function beatFileProblem(fileName: string, size: number): BeatFileProblem {
  if (!fileName || !Number.isFinite(size) || size <= 0) return { status: 400, error: 'file_name and size_bytes required' };
  if (size > MAX_PLUGIN_BEAT_BYTES) return { status: 413, error: `File too large (max ${MAX_PLUGIN_BEAT_BYTES / 1024 / 1024} MB)` };
  if (!audioExt(fileName)) return { status: 415, error: `Unsupported file. Send ${ALLOWED_EXT.join(', ')}.` };
  return null;
}

/** "Night Shift 140 Fm" from the plugin wins over the filename; trimmed to the store's limits. */
export function cleanTitle(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const s = input.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, 120) : null;
}
