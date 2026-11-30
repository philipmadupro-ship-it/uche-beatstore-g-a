/**
 * The one intake for a project-style file (AUDIO-02b extraction): validate,
 * check the signature, store or verify the object. Used by the project Files
 * route and by the song-level files route, so the rules cannot drift between
 * them. It returns a result; the route decides what row to write.
 *
 *   uploaded   a multipart file (<= 4 MB): validated, sniffed, then stored.
 *   registered a file the browser PUT to a presigned URL: the reference must be
 *              an object this owner's presign minted (`ownsRef`), it must exist,
 *              and its head is read for the signature. A refused object is
 *              DELETED, because it would otherwise stay in the bucket unseen.
 *
 * With `requireDaw` only a DAW session or a zipped session is accepted (the
 * song-level files). Nothing here ever returns a stored reference to a browser.
 */
import { assetValidationMessage, validateAssetFile } from '@/lib/projects/assets';
import { DAW_EXTENSIONS, DAW_SNIFF_BYTES, dawMismatchMessage, dawOf, sniffDaw } from '@/lib/projects/daw';
import { deleteProjectAssetObject, projectAssetSize, readProjectAssetHead, storeProjectAsset } from '@/lib/storage/project-assets';

export type IntakeResult =
  | { ok: true; fileName: string; url: string; mime: string; size: number; extension: string; isDaw: boolean; storedHere: boolean }
  | { ok: false; status: number; error: string };

export interface IntakeOptions {
  /** Storage key for a NEW object of this extension (uploaded files). */
  newKey: (extension: string) => string;
  /** Is this reference an object the caller's own presign minted? (registered files) */
  ownsRef: (ref: string) => boolean;
  /** Message for a reference that is not the caller's. */
  foreignMessage: string;
  /** Accept only DAW sessions and zipped sessions. */
  requireDaw?: boolean;
}

export const NOT_A_SESSION_MESSAGE =
  'That is not a project file. Add an FL Studio, Ableton, Reaper, Pro Tools or Cubase project, or a zipped session.';

const fail = (status: number, error: string): IntakeResult => ({ ok: false, status, error });
const statusOf = (e: 'empty' | 'too-large' | 'unsupported-type') => (e === 'too-large' ? 413 : 415);

/** Cheap name-level gate for the song-level files: a session extension or a zip (a zip's first entry is read later). */
export function isSessionCandidate(extension: string): boolean {
  return !!DAW_EXTENSIONS[extension] || extension === 'zip';
}

export async function intakeUploadedFile(file: File, opts: IntakeOptions): Promise<IntakeResult> {
  const check = validateAssetFile({ name: file.name, size: file.size });
  if (!check.ok) return fail(statusOf(check.error), assetValidationMessage(check.error));
  if (opts.requireDaw && !isSessionCandidate(check.extension)) return fail(415, NOT_A_SESSION_MESSAGE);
  const bytes = Buffer.from(await file.arrayBuffer());
  const head = bytes.subarray(0, DAW_SNIFF_BYTES);
  // A DAW file must be what its extension says (FL Studio / Ableton / Reaper have a signature).
  if (sniffDaw(check.extension, head) === 'mismatch') return fail(415, dawMismatchMessage(check.extension));
  const daw = dawOf(file.name, head);
  if (opts.requireDaw && !daw) return fail(415, NOT_A_SESSION_MESSAGE);
  const url = await storeProjectAsset(bytes, opts.newKey(check.extension), check.mime);
  return { ok: true, fileName: file.name, url, mime: check.mime, size: file.size, extension: check.extension, isDaw: !!daw, storedHere: true };
}

export async function intakeRegisteredObject(body: { url: string; file_name: string }, opts: IntakeOptions): Promise<IntakeResult> {
  if (!opts.ownsRef(body.url)) return fail(400, opts.foreignMessage);
  const stored = await projectAssetSize(body.url);
  if (stored == null) return fail(409, 'The upload did not finish. Try again.');
  const refuse = async (status: number, error: string): Promise<IntakeResult> => {
    // Refused: the object must not stay in the bucket.
    await deleteProjectAssetObject(body.url).catch(() => {});
    return fail(status, error);
  };
  const check = validateAssetFile({ name: body.file_name, size: stored });
  if (!check.ok) return refuse(statusOf(check.error), assetValidationMessage(check.error));
  if (opts.requireDaw && !isSessionCandidate(check.extension)) return refuse(415, NOT_A_SESSION_MESSAGE);
  // The bytes were never in this request, so read the head of the stored object: a DAW file
  // must match its signature, and a zip may be a bundled session.
  let head: Uint8Array | null = null;
  if (isSessionCandidate(check.extension)) {
    head = await readProjectAssetHead(body.url, DAW_SNIFF_BYTES).catch(() => null);
  }
  if (DAW_EXTENSIONS[check.extension] && sniffDaw(check.extension, head ?? new Uint8Array(0)) === 'mismatch') {
    return refuse(415, dawMismatchMessage(check.extension));
  }
  const daw = dawOf(body.file_name, head);
  if (opts.requireDaw && !daw) return refuse(415, NOT_A_SESSION_MESSAGE);
  return { ok: true, fileName: body.file_name, url: body.url, mime: check.mime, size: stored, extension: check.extension, isDaw: !!daw, storedHere: false };
}
