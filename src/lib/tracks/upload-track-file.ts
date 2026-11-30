/**
 * Browser side of a song-level project file upload (AUDIO-02b). Same shape as
 * the project-file upload: small files through the app, bigger ones PUT to a
 * presigned URL and then registered. Without R2 the presign answers 501 and the
 * file goes through the app instead. `replaceId` switches to the PUT that
 * replaces an owned file. Resolves to the saved view, or throws the server's
 * message.
 */
import { MAX_DIRECT_UPLOAD_BYTES } from '@/lib/projects/assets';
import type { TrackFileView } from './track-files';

async function errorOf(res: Response, fallback: string): Promise<Error> {
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  return new Error(body.error || fallback);
}

export async function uploadTrackFile(
  trackId: string,
  file: File,
  opts: { label?: string; replaceId?: string; fetchImpl?: typeof fetch } = {},
): Promise<TrackFileView> {
  const f = opts.fetchImpl ?? fetch;
  const base = `/api/tracks/${trackId}/files`;
  const target = opts.replaceId ? `${base}/${opts.replaceId}` : base;
  const method = opts.replaceId ? 'PUT' : 'POST';

  const viaServer = async (): Promise<TrackFileView> => {
    const form = new FormData();
    form.append('file', file);
    if (opts.label && !opts.replaceId) form.append('label', opts.label);
    const res = await f(target, { method, body: form });
    if (!res.ok) throw await errorOf(res, 'Upload failed');
    return ((await res.json()) as { file: TrackFileView }).file;
  };

  if (file.size <= MAX_DIRECT_UPLOAD_BYTES) return viaServer();

  const pre = await f(`${base}/presign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_name: file.name, size_bytes: file.size }),
  });
  if (pre.status === 501) throw new Error('Files over 4 MB need R2 storage.');
  if (!pre.ok) throw await errorOf(pre, 'Could not start the upload');
  const { uploadUrl, url, contentType } = (await pre.json()) as { uploadUrl: string; url: string; contentType: string };

  const put = await f(uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: file });
  if (!put.ok) throw new Error('Upload to storage failed');

  const reg = await f(target, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, file_name: file.name, ...(opts.label && !opts.replaceId ? { label: opts.label } : {}) }),
  });
  if (!reg.ok) throw await errorOf(reg, 'Upload failed');
  return ((await reg.json()) as { file: TrackFileView }).file;
}
