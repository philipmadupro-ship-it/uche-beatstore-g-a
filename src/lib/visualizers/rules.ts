/**
 * Rules for a track's visualizer video (U2C Studio x Beatstore, mig 206).
 * Pure: the routes, the tests and any future client share these.
 *
 * A visualizer MP4 holds the full section audio, so it lives in the PRIVATE
 * bucket under `project-assets/visualizers/<trackId>/<nonce>.mp4` (the same
 * prefix project files use, so the local fallback under data/ and the bucket
 * allowlist already cover it). The register step accepts only a key this
 * track's presign minted.
 */

export const VISUALIZER_ASPECTS = ['9:16', '16:9'] as const;
export type VisualizerAspect = (typeof VISUALIZER_ASPECTS)[number];

export const VISUALIZER_STAGES = ['nigredo', 'albedo', 'citrinitas', 'rubedo'] as const;
export const VISUALIZER_LOOKS = ['exe', 'lab', 'scope', 'player'] as const;
export const VISUALIZER_SOURCES = ['studio-web', 'studio-plugin', 'studio-native', 'python', 'server-render'] as const;
export type VisualizerSource = (typeof VISUALIZER_SOURCES)[number];

/** A 60 s 1080p H.264 export is ~60 MB; this leaves room for a long HQ render. */
export const MAX_VISUALIZER_BYTES = 300 * 1024 * 1024;
export const MAX_VISUALIZER_SECONDS = 600;
/** A cue sheet is JSON; a sane edit is well under this. */
export const MAX_CUE_SHEET_BYTES = 512 * 1024;
/** Enough of the file to read the `ftyp` box. */
export const MP4_SNIFF_BYTES = 12;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NONCE = /^[A-Za-z0-9_-]{16,64}$/;

/** Where a visualizer is stored, relative to the bucket (or the local data dir). */
export function visualizerObjectKey(trackId: string, nonce: string): string {
  if (!UUID.test(trackId)) throw new Error('visualizerObjectKey: track id must be a uuid');
  if (!NONCE.test(nonce)) throw new Error('visualizerObjectKey: bad nonce');
  return `project-assets/visualizers/${trackId.toLowerCase()}/${nonce}.mp4`;
}

/** The nonce inside a minted key for THIS track, or null for anything else. */
export function visualizerNonceOfKey(key: string, trackId: string): string | null {
  if (!UUID.test(trackId)) return null;
  const prefix = `project-assets/visualizers/${trackId.toLowerCase()}/`;
  if (!key.startsWith(prefix) || !key.endsWith('.mp4')) return null;
  const nonce = key.slice(prefix.length, -4);
  return NONCE.test(nonce) ? nonce : null;
}

/** An MP4 / MOV-family file starts `<size:4>ftyp`. The declared MIME is not evidence. */
export function matchesMp4Signature(head: Uint8Array | null | undefined): boolean {
  if (!head || head.length < 8) return false;
  return head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70; // "ftyp"
}

export type VisualizerValidation =
  | { ok: true }
  | { ok: false; error: 'empty' | 'too-large' | 'too-long' | 'bad-length' };

export function validateVisualizerFile(file: { size: number; lengthS: number }): VisualizerValidation {
  if (!Number.isFinite(file.size) || file.size <= 0) return { ok: false, error: 'empty' };
  if (file.size > MAX_VISUALIZER_BYTES) return { ok: false, error: 'too-large' };
  if (!Number.isFinite(file.lengthS) || file.lengthS <= 0) return { ok: false, error: 'bad-length' };
  if (file.lengthS > MAX_VISUALIZER_SECONDS) return { ok: false, error: 'too-long' };
  return { ok: true };
}

export function visualizerValidationMessage(error: Exclude<VisualizerValidation, { ok: true }>['error']): string {
  switch (error) {
    case 'empty': return 'The video is empty.';
    case 'too-large': return `The video is over ${MAX_VISUALIZER_BYTES / 1024 / 1024} MB.`;
    case 'too-long': return `The video is longer than ${MAX_VISUALIZER_SECONDS / 60} minutes.`;
    case 'bad-length': return 'The video length is missing or invalid.';
  }
}

/** UTF-8 byte size of a JSON-serialisable value; Infinity when it cannot be serialised. */
export function jsonByteSize(value: unknown): number {
  try {
    const text = JSON.stringify(value);
    return text === undefined ? 0 : new TextEncoder().encode(text).length;
  } catch {
    return Infinity;
  }
}

/** The download name the owner sees: "<title> - 9x16.mp4". */
export function visualizerDownloadName(title: string, aspect: VisualizerAspect): string {
  const safe = title.replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Visualizer';
  return `${safe} - ${aspect.replace(':', 'x')}.mp4`;
}
