/**
 * What a private share (share link, project share, purchase link) or an
 * artist portal may show of a track's visualizer videos. Pure.
 *
 * Unlike the public store (`./public`), a share shows ANY finished video of a
 * track it covers, switched on for the store or not: the producer chose who
 * holds the link, so the store switch would only hide videos from the people
 * they sent the beat to. Everything else the store requires still holds, and
 * the routes check it on every request:
 *   - the token's own gate (revoked / expired / password / portal sign-in),
 *   - the track is in the share and the share's owner may grant it
 *     (`resolvedShareIncludesTrack` / `portalProjectsWithTrack` + `shareGrantsTrack`),
 *   - the video row belongs to that same owner.
 * Saving the file follows the share's download rule (the audio's), never more.
 * A share the producer limited to the 75 s preview shows only videos that are
 * no longer than that preview, so a video never plays more than the audio may.
 */
import type { VisualizerAspect } from './rules';

export interface SharedVizRow {
  id: string;
  track_id: string;
  user_id: string;
  aspect: VisualizerAspect;
  length_s: number | string;
  created_at: string;
}

export interface SharedVideo {
  id: string;
  aspect: VisualizerAspect;
  lengthSeconds: number;
  /** Inline stream (Range), carrying a signed grant: a <video> element cannot send the share password. */
  src: string;
  /** Attachment download; present only when this share lets the holder save files. */
  downloadSrc?: string;
}

export type SharedVideoSurface = 'share' | 'portal';

/** The storefront preview clip's length: the longest video a preview-only share shows. */
export const PREVIEW_SHARE_MAX_VIDEO_SECONDS = 75;

/** Longest video this share may show; null = no limit (full playback, a purchase, a portal). */
export function maxVideoSecondsFor(fullPlayback: boolean): number | null {
  return fullPlayback ? null : PREVIEW_SHARE_MAX_VIDEO_SECONDS;
}

/** Most track ids one list request may ask about. */
export const MAX_SHARED_VIDEO_TRACKS = 200;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `?track_ids=a,b,c` → distinct lower-cased uuids, capped; anything else is dropped. */
export function parseTrackIdList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(',')) {
    const id = part.trim().toLowerCase();
    if (!UUID.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_SHARED_VIDEO_TRACKS) break;
  }
  return out;
}

/** Unsigned path of a shared video route; the server appends a signed grant (`lib/share-media-token`). */
export function sharedVideoPath(surface: SharedVideoSurface, token: string, vizId: string): string {
  const base = surface === 'share' ? `/api/share/${encodeURIComponent(token)}` : `/api/portal/${encodeURIComponent(token)}`;
  return `${base}/video/${encodeURIComponent(vizId)}`;
}

/** What a grant signs for one video: watching and saving are separate grants. */
export function videoGrantSubject(vizId: string, download: boolean): string {
  return `${download ? 'video-dl' : 'video'}:${vizId}`;
}

/**
 * Newest video per aspect for each track, portrait first, built field by
 * field (no storage reference can ride along). Rows of any other owner, or
 * of a track not in `grantedTrackIds`, are dropped. `downloadSrc` is set only
 * for tracks in `downloadableTrackIds`.
 */
export function pickSharedVideos(
  rows: SharedVizRow[],
  opts: { ownerId: string; grantedTrackIds: Iterable<string>; downloadableTrackIds: Iterable<string>; urlFor: (vizId: string, download: boolean) => string; maxLengthSeconds?: number | null },
): Record<string, SharedVideo[]> {
  const granted = new Set(Array.from(opts.grantedTrackIds, (id) => id.toLowerCase()));
  const savable = new Set(Array.from(opts.downloadableTrackIds, (id) => id.toLowerCase()));
  const newest = new Map<string, Map<VisualizerAspect, SharedVizRow>>();
  for (const r of rows) {
    const trackId = r.track_id.toLowerCase();
    if (r.user_id !== opts.ownerId || !granted.has(trackId)) continue;
    if (opts.maxLengthSeconds != null && !(Number(r.length_s) <= opts.maxLengthSeconds)) continue;
    const perTrack = newest.get(trackId) ?? new Map<VisualizerAspect, SharedVizRow>();
    const cur = perTrack.get(r.aspect);
    if (!cur || Date.parse(r.created_at) > Date.parse(cur.created_at)) perTrack.set(r.aspect, r);
    newest.set(trackId, perTrack);
  }
  const out: Record<string, SharedVideo[]> = {};
  for (const [trackId, perTrack] of newest) {
    out[trackId] = (['9:16', '16:9'] as const)
      .map((a) => perTrack.get(a))
      .filter((r): r is SharedVizRow => !!r)
      .map((r) => ({
        id: r.id,
        aspect: r.aspect,
        lengthSeconds: Number(r.length_s),
        src: opts.urlFor(r.id, false),
        ...(savable.has(trackId) ? { downloadSrc: opts.urlFor(r.id, true) } : {}),
      }));
  }
  return out;
}

/** The 9:16 video when there is one (what TikTok / Reels want), else the first. */
export function verticalFirst(videos: SharedVideo[] | undefined): SharedVideo | null {
  if (!videos || videos.length === 0) return null;
  return videos.find((v) => v.aspect === '9:16') ?? videos[0];
}
