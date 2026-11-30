/**
 * Read a stored project file's DAW metadata (AUDIO-02 / 02b): one place for the
 * project Files `/meta` route and the song-level one. Bounded reads only
 * (lib/projects/daw-meta), and the answer is `{ app, appVersion, bpm }` and
 * nothing else — never a path, plugin or track name. Null for a file that is
 * not a DAW project or cannot be read.
 */
import { DAW_APP_LABEL, DAW_EXTENSIONS, DAW_SNIFF_BYTES, dawOf } from '@/lib/projects/daw';
import { DAW_META_HEAD_BYTES, readDawMetadata, type DawMetadata } from '@/lib/projects/daw-meta';
import { fileExtension } from '@/lib/projects/assets';
import { readProjectAssetHead } from '@/lib/storage/project-assets';

export async function readStoredDawMetadata(row: { url: string; file_name: string }): Promise<DawMetadata | null> {
  const ext = fileExtension(row.file_name);
  if (DAW_EXTENSIONS[ext]) {
    const head = await readProjectAssetHead(row.url, DAW_META_HEAD_BYTES);
    return head ? readDawMetadata(ext, head) : null;
  }
  if (ext === 'zip') {
    const head = await readProjectAssetHead(row.url, DAW_SNIFF_BYTES);
    const bundle = dawOf(row.file_name, head);
    return bundle ? { app: DAW_APP_LABEL[bundle.app], appVersion: null, bpm: null } : null;
  }
  return null;
}

/** The exact response body: only these three fields leave the server. */
export function dawMetaBody(meta: DawMetadata): { app: string; appVersion: string | null; bpm: number | null } {
  return { app: meta.app, appVersion: meta.appVersion, bpm: meta.bpm };
}
