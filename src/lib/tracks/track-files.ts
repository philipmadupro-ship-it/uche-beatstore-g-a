/**
 * Song-level project files (AUDIO-02b, migration 212): the pure rules.
 *
 * A DAW session (or a zipped one) attached to a TRACK, as one of two kinds of
 * row: OWNED (its own object under `track-files/<track>/`) or LINKED (a file
 * that already lives in one of the song's projects; it owns no object). The
 * browser never sees a stored reference: `toTrackFileView` is built field by
 * field and carries only the owner-gated download route.
 */
import { assetRefKey, assetDownloadName, defaultAssetLabel } from '@/lib/projects/assets';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Where an owned file's object is stored, relative to the bucket (or the local data dir). */
export function trackFileObjectKey(trackId: string, uniqueId: string, extension: string): string {
  if (!UUID.test(trackId)) throw new Error('trackFileObjectKey: track id must be a uuid');
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(uniqueId)) throw new Error('trackFileObjectKey: bad unique id');
  if (!/^[a-z0-9]{1,8}$/.test(extension)) throw new Error('trackFileObjectKey: bad extension');
  return `track-files/${trackId}/${uniqueId}.${extension}`;
}

/**
 * The storage key inside a stored reference, only if the reference is an
 * object of THIS track's folder in an allowed bucket (or `local://`). Null for
 * anything else — another track's file, a project file, a master — so a
 * registration, a replace or a cleanup can never touch an object that is not
 * this track's own.
 */
export function trackFileKeyOf(ref: string, trackId: string, allowedBuckets: readonly string[]): string | null {
  if (!UUID.test(trackId)) return null;
  const key = assetRefKey(ref, allowedBuckets);
  if (key === null) return null;
  const pattern = new RegExp(`^track-files/${trackId}/[A-Za-z0-9_-]{6,64}\\.[a-z0-9]{1,8}$`);
  return pattern.test(key) ? key : null;
}

export const TRACK_FILE_COLUMNS =
  'id, track_id, label, file_name, url, project_asset_id, mime, size_bytes, position, created_at, updated_at';

/** What the routes read from `track_files` (the stored `url` stays on the server). */
export interface TrackFileRow {
  id: string;
  track_id: string;
  label: string;
  file_name: string;
  url: string | null;
  project_asset_id: string | null;
  mime: string | null;
  size_bytes: number | string | null;
  position: number;
  created_at: string;
  updated_at?: string | null;
}

/** The project file a LINKED row reads through (its own columns are the source of truth). */
export interface LinkedProjectFile {
  id: string;
  project_id: string;
  label: string;
  file_name: string;
  mime: string | null;
  size_bytes: number | string | null;
  created_at: string;
  project_name?: string | null;
}

export interface TrackFileView {
  id: string;
  track_id: string;
  label: string;
  file_name: string;
  mime: string | null;
  size_bytes: number | null;
  position: number;
  created_at: string;
  /** True for a link to a project file (edited in the project; removing it only unlinks). */
  linked: boolean;
  /** For a link: the project the file lives in. */
  project: { id: string; name: string | null } | null;
  downloadUrl: string;
}

const num = (v: number | string | null | undefined): number | null => (v == null ? null : Number(v));

export function toTrackFileView(row: TrackFileRow, linked?: LinkedProjectFile | null): TrackFileView {
  const isLink = row.project_asset_id != null;
  return {
    id: row.id,
    track_id: row.track_id,
    // A link shows the project file's name and size (its source of truth); the row's own label wins if the producer renamed it.
    label: row.label || linked?.label || defaultAssetLabel(row.file_name || linked?.file_name || ''),
    file_name: isLink ? (linked?.file_name ?? row.file_name) : row.file_name,
    mime: isLink ? (linked?.mime ?? row.mime) : row.mime,
    size_bytes: isLink ? num(linked?.size_bytes ?? row.size_bytes) : num(row.size_bytes),
    position: row.position,
    created_at: row.created_at,
    linked: isLink,
    project: isLink && linked ? { id: linked.project_id, name: linked.project_name ?? null } : null,
    downloadUrl: `/api/tracks/${row.track_id}/files/${row.id}/download`,
  };
}

/** The download name of a track file: its label with the stored extension. */
export function trackFileDownloadName(view: Pick<TrackFileView, 'label' | 'file_name'>): string {
  return assetDownloadName(view.label, view.file_name);
}
