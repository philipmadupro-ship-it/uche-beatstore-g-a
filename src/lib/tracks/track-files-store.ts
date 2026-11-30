/**
 * Server reads and object cleanup for song-level files (AUDIO-02b). Every
 * function takes the service client AFTER the route proved ownership of the
 * track, and still filters by `user_id` itself (the service role bypasses RLS).
 * Before migration 211 a missing table reads as "nothing here" (`schemaReady:
 * false`), never a 500.
 */
import { isMissingSchema } from '@/lib/artists/workspace-load';
import type { AdminClient } from '@/lib/auth/ownership';
import { createLogger } from '@/lib/log';
import { deleteProjectAssetObject, projectAssetBuckets } from '@/lib/storage/project-assets';
import {
  TRACK_FILE_COLUMNS,
  toTrackFileView,
  trackFileKeyOf,
  type LinkedProjectFile,
  type TrackFileRow,
  type TrackFileView,
} from '@/lib/tracks/track-files';

const log = createLogger('lib.tracks.track-files');

export const TRACK_FILES_NOT_READY = {
  error: 'Song project files need migration 211 applied on Supabase.',
  migration: '211',
  schemaReady: false,
} as const;

const PROJECT_FILE_COLUMNS = 'id, project_id, label, file_name, mime, size_bytes, created_at';

/** The project files a set of link rows read through, with their project names (owner-filtered). */
async function loadLinked(admin: AdminClient, userId: string, ids: string[]): Promise<Map<string, LinkedProjectFile>> {
  const out = new Map<string, LinkedProjectFile>();
  if (ids.length === 0) return out;
  const { data: files } = await admin.from('project_assets').select(PROJECT_FILE_COLUMNS).in('id', ids).eq('user_id', userId);
  const rows = (files ?? []) as unknown as LinkedProjectFile[];
  const projectIds = [...new Set(rows.map((f) => f.project_id))];
  const names = new Map<string, string>();
  if (projectIds.length > 0) {
    const { data: projects } = await admin.from('projects').select('id, name').in('id', projectIds).eq('user_id', userId);
    for (const p of (projects ?? []) as Array<{ id: string; name: string | null }>) if (p.name) names.set(p.id, p.name);
  }
  for (const f of rows) out.set(f.id, { ...f, project_name: names.get(f.project_id) ?? null });
  return out;
}

export async function loadTrackFileViews(
  admin: AdminClient,
  userId: string,
  trackId: string,
): Promise<{ schemaReady: boolean; files: TrackFileView[] }> {
  const { data, error } = await admin
    .from('track_files')
    .select(TRACK_FILE_COLUMNS)
    .eq('track_id', trackId)
    .eq('user_id', userId)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) {
    if (isMissingSchema(error)) return { schemaReady: false, files: [] };
    throw error;
  }
  const rows = (data ?? []) as unknown as TrackFileRow[];
  const linked = await loadLinked(admin, userId, rows.map((r) => r.project_asset_id).filter((x): x is string => !!x));
  return { schemaReady: true, files: rows.map((r) => toTrackFileView(r, r.project_asset_id ? linked.get(r.project_asset_id) ?? null : null)) };
}

/** One of this owner's rows of this track, or null. The stored `url` is returned here (server only). */
export async function loadOwnedTrackFile(admin: AdminClient, userId: string, trackId: string, fileId: string): Promise<TrackFileRow | null> {
  const { data, error } = await admin
    .from('track_files')
    .select(TRACK_FILE_COLUMNS)
    .eq('id', fileId)
    .eq('track_id', trackId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    if (isMissingSchema(error)) return null;
    throw error;
  }
  return (data as unknown as TrackFileRow | null) ?? null;
}

/** The project file a link row reads through (owner-filtered). */
export async function loadLinkedProjectFile(
  admin: AdminClient,
  userId: string,
  projectAssetId: string,
): Promise<{ url: string; label: string; file_name: string; mime: string | null } | null> {
  const { data } = await admin
    .from('project_assets')
    .select('url, label, file_name, mime')
    .eq('id', projectAssetId)
    .eq('user_id', userId)
    .maybeSingle();
  return (data as { url: string; label: string; file_name: string; mime: string | null } | null) ?? null;
}

/**
 * The stored references of a track's OWNED files (not links). Called before the
 * track row is deleted — the delete cascades the rows away — and only ever used
 * after the delete has succeeded.
 */
export async function listOwnedTrackFileRefs(admin: AdminClient, trackId: string): Promise<string[]> {
  try {
    const { data, error } = await admin.from('track_files').select('url').eq('track_id', trackId).not('url', 'is', null);
    if (error) return [];
    return ((data ?? []) as Array<{ url: string | null }>).map((r) => r.url).filter((u): u is string => !!u);
  } catch {
    return [];
  }
}

/**
 * Delete stored objects of a track's own folder. The selection is the safety
 * boundary: a reference is deleted only if it is exactly
 * `track-files/<this track>/<id>.<ext>` in the private bucket, so a project
 * file, a master, a stem or another track's file can never be named here.
 * Best-effort and never throws; returns how many objects were removed.
 */
export async function sweepTrackFileObjects(trackId: string, refs: readonly string[]): Promise<number> {
  let removed = 0;
  for (const ref of new Set(refs)) {
    if (!trackFileKeyOf(ref, trackId, projectAssetBuckets())) continue;
    try {
      await deleteProjectAssetObject(ref);
      removed += 1;
    } catch (err) {
      log.warn('could not delete a song file object', { trackId, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return removed;
}
