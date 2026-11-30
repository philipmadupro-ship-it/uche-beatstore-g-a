/**
 * Storage glue for plugin beats (rules in ./beats). With R2: the private
 * bucket, presigned PUT. Without R2 (local development): public/uploads, the
 * same place every local track's audio lives.
 */
import fs from 'node:fs';
import path from 'node:path';
import { isR2Configured } from '@/lib/local-store';
import { presignProjectAssetPut, projectAssetSize } from '@/lib/storage/project-assets';
import { privateAudioBucket, r2ObjectRef } from '@/lib/storage/upload';
import { verifyStoredAudio } from '@/lib/upload/verify-stored-audio';
import { sniffAudioBuffer } from '@/lib/upload/processing';
import { beatContentType, localBeatPath } from './beats';

const PUBLIC_ROOT = path.join(process.cwd(), 'public');

export function beatRefForKey(key: string): string {
  return isR2Configured() ? r2ObjectRef(privateAudioBucket(), key) : localBeatPath(key);
}

export async function presignBeatPut(key: string, ext: string) {
  return presignProjectAssetPut(key, beatContentType(ext));
}

function localFile(ref: string): string {
  const full = path.resolve(PUBLIC_ROOT, `.${ref}`);
  if (!full.startsWith(path.resolve(PUBLIC_ROOT, 'uploads', 'plugin') + path.sep)) throw new Error('Invalid local beat path');
  return full;
}

export function storeLocalBeat(key: string, body: Buffer): void {
  const file = localFile(localBeatPath(key));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
}

export type StoredBeatCheck = { ok: true; size: number } | { ok: false; reason: 'missing' | 'not-audio'; format?: string };

/** The object exists and its first bytes are audio. A non-audio object is deleted. */
export async function checkStoredBeat(ref: string): Promise<StoredBeatCheck> {
  if (ref.startsWith('/uploads/')) {
    const file = localFile(ref);
    let size = 0;
    try { size = fs.statSync(file).size; } catch { return { ok: false, reason: 'missing' }; }
    if (size <= 0) return { ok: false, reason: 'missing' };
    const fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(16);
    try { fs.readSync(fd, head, 0, 16, 0); } finally { fs.closeSync(fd); }
    const sniff = sniffAudioBuffer(head);
    if (!sniff.ok) { fs.rmSync(file, { force: true }); return { ok: false, reason: 'not-audio', format: sniff.format }; }
    return { ok: true, size };
  }
  const size = await projectAssetSize(ref);
  if (size === null || size <= 0) return { ok: false, reason: 'missing' };
  const verified = await verifyStoredAudio(ref);
  if (!verified.ok) return { ok: false, reason: 'not-audio', format: verified.format };
  return { ok: true, size };
}
