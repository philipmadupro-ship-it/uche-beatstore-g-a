/**
 * Server reads for visualizer videos behind a share token or an artist portal
 * (rules in ./shared). Every check is re-run on every request; nothing here
 * returns a storage reference to a caller that builds JSON from it.
 */
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { portalProjectsWithTrack, type PortalRef } from '@/lib/artist-portal/membership';
import { projectShareOwnerId, shareGrantsTrack } from '@/lib/share/share-owner';
import { resolvedShareIncludesTrack, type ResolvedShare } from '@/lib/share/token-access';
import { isFullPlayback } from '@/lib/share/playback';
import type { VisualizerAspect } from './rules';
import { signedShareVideoUrl } from '@/lib/share-media-token';
import { maxVideoSecondsFor, pickSharedVideos, sharedVideoPath, videoGrantSubject, type SharedVideo, type SharedVizRow } from './shared';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

const VIZ_COLUMNS = 'id, track_id, user_id, aspect, length_s, created_at';

/** Who owns what this token shares (the only owner whose videos it may show). */
export async function sharedOwnerId(admin: Admin, resolved: ResolvedShare): Promise<string | null> {
  switch (resolved.kind) {
    case 'share_link': return resolved.row.user_id ?? null;
    case 'artist_portal': return resolved.row.user_id;
    case 'paid_access': return projectShareOwnerId(admin, { content_type: 'project', project_id: resolved.row.project_id });
    case 'project_share': return projectShareOwnerId(admin, resolved.row);
  }
}

/** Longest video this token may play: a preview-only share is held to the preview's length. */
export function shareMaxVideoSeconds(resolved: ResolvedShare): number | null {
  if (resolved.kind === 'paid_access' || resolved.kind === 'artist_portal') return null;
  return maxVideoSecondsFor(isFullPlayback(resolved.row as { full_playback?: boolean | null }));
}

/** The same rule the audio download route applies (a purchase link always may). */
export function shareLetsHolderSave(resolved: ResolvedShare): boolean {
  if (resolved.kind === 'paid_access') return true;
  if (resolved.kind === 'artist_portal') return false; // per project, see portalTrackAccess
  return resolved.row.allow_downloads === true;
}

/** Is the track in the portal (and grantable), and may the artist save it? */
export async function portalTrackAccess(admin: Admin, portal: PortalRef, trackId: string): Promise<{ inPortal: boolean; canSave: boolean }> {
  const projects = await portalProjectsWithTrack(admin, portal, trackId);
  if (projects.length === 0 || !(await shareGrantsTrack(admin, portal.user_id, trackId))) return { inPortal: false, canSave: false };
  return { inPortal: true, canSave: projects.some((p) => p.allow_downloads) };
}

async function readVideoRows(admin: Admin, ownerId: string, trackIds: string[]): Promise<SharedVizRow[]> {
  if (trackIds.length === 0) return [];
  const { data, error } = await admin
    .from('track_visualizers')
    .select(VIZ_COLUMNS)
    .eq('user_id', ownerId)
    .in('track_id', trackIds);
  if (error) {
    if (isMissingSchema(error)) return []; // mig 206 not applied: no videos anywhere
    throw error;
  }
  return (data ?? []) as SharedVizRow[];
}

/**
 * Videos for the asked tracks that this token covers. Reads the (usually few)
 * tracks that HAVE a video first, then checks membership only for those.
 */
export async function listSharedVideos(
  admin: Admin,
  resolved: ResolvedShare,
  token: string,
  trackIds: string[],
): Promise<Record<string, SharedVideo[]>> {
  const ownerId = await sharedOwnerId(admin, resolved);
  if (!ownerId) return {};
  const rows = await readVideoRows(admin, ownerId, trackIds);
  const withVideo = Array.from(new Set(rows.map((r) => r.track_id.toLowerCase())));
  const granted: string[] = [];
  const savable: string[] = [];
  const surface = resolved.kind === 'artist_portal' ? 'portal' : 'share';
  await Promise.all(withVideo.map(async (trackId) => {
    if (resolved.kind === 'artist_portal') {
      const access = await portalTrackAccess(admin, resolved.row, trackId);
      if (!access.inPortal) return;
      granted.push(trackId);
      if (access.canSave) savable.push(trackId);
      return;
    }
    if (!(await resolvedShareIncludesTrack(admin, resolved, trackId))) return;
    granted.push(trackId);
    if (shareLetsHolderSave(resolved)) savable.push(trackId);
  }));
  return pickSharedVideos(rows, {
    ownerId,
    maxLengthSeconds: shareMaxVideoSeconds(resolved),
    grantedTrackIds: granted,
    downloadableTrackIds: savable,
    urlFor: (vizId, download) => signedShareVideoUrl(sharedVideoPath(surface, token, vizId), token, videoGrantSubject(vizId, download)),
  });
}

export interface SharedVideoFile {
  videoUrl: string;
  aspect: VisualizerAspect;
  trackId: string;
  title: string;
  canSave: boolean;
}

/** One video this token may stream, with what the holder may do with it; null = not found. */
export async function loadSharedVideo(admin: Admin, resolved: ResolvedShare, vizId: string): Promise<SharedVideoFile | null> {
  const ownerId = await sharedOwnerId(admin, resolved);
  if (!ownerId) return null;
  const { data, error } = await admin
    .from('track_visualizers')
    .select('video_url, aspect, track_id, length_s')
    .eq('id', vizId)
    .eq('user_id', ownerId)
    .maybeSingle();
  if (error) {
    if (isMissingSchema(error)) return null;
    throw error;
  }
  if (!data) return null;
  const row = data as { video_url: string; aspect: VisualizerAspect; track_id: string; length_s: number | string };
  const max = shareMaxVideoSeconds(resolved);
  if (max != null && !(Number(row.length_s) <= max)) return null;

  let canSave: boolean;
  if (resolved.kind === 'artist_portal') {
    const access = await portalTrackAccess(admin, resolved.row, row.track_id);
    if (!access.inPortal) return null;
    canSave = access.canSave;
  } else {
    if (!(await resolvedShareIncludesTrack(admin, resolved, row.track_id))) return null;
    canSave = shareLetsHolderSave(resolved);
  }
  const { data: track } = await admin.from('tracks').select('title').eq('id', row.track_id).eq('user_id', ownerId).maybeSingle();
  return {
    videoUrl: row.video_url,
    aspect: row.aspect,
    trackId: row.track_id,
    title: (track as { title?: string | null } | null)?.title || 'Visualizer',
    canSave,
  };
}
