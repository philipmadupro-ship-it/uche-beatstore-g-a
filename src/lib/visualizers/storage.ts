/**
 * Storage glue for visualizer videos (rules in ./rules). Everything rides on
 * the project-file helpers: private bucket (or data/ locally), never public.
 */
import { isR2Configured } from '@/lib/local-store';
import {
  deleteProjectAssetObject,
  presignProjectAssetPut,
  privateProjectAssetRef,
  projectAssetSize,
  readProjectAssetHead,
  storeProjectAsset,
} from '@/lib/storage/project-assets';
import { MP4_SNIFF_BYTES, matchesMp4Signature, visualizerObjectKey } from './rules';

export const VISUALIZER_MIME = 'video/mp4';

/** The stored reference for a minted key: an R2 ref, or `local://` without R2. */
export function visualizerRefForKey(key: string): string | null {
  return isR2Configured() ? privateProjectAssetRef(key) : `local://${key}`;
}

/** A 15-minute presigned PUT, or null without R2 (the caller then offers the same-origin upload). */
export async function presignVisualizerPut(trackId: string, nonce: string) {
  return presignProjectAssetPut(visualizerObjectKey(trackId, nonce), VISUALIZER_MIME);
}

/** Local-development upload (no R2): the bytes are stored under data/. */
export async function storeVisualizerBuffer(trackId: string, nonce: string, body: Buffer): Promise<string> {
  return storeProjectAsset(body, visualizerObjectKey(trackId, nonce), VISUALIZER_MIME);
}

export type StoredVideoCheck =
  | { ok: true; size: number }
  | { ok: false; reason: 'missing' | 'not-mp4' };

/** The object exists, and its first bytes are an MP4's. Reads 12 bytes, never the file. */
export async function checkStoredVideo(ref: string): Promise<StoredVideoCheck> {
  const size = await projectAssetSize(ref);
  if (size === null || size <= 0) return { ok: false, reason: 'missing' };
  const head = await readProjectAssetHead(ref, MP4_SNIFF_BYTES);
  if (!matchesMp4Signature(head)) return { ok: false, reason: 'not-mp4' };
  return { ok: true, size };
}

export async function deleteStoredVideo(ref: string): Promise<void> {
  await deleteProjectAssetObject(ref);
}
