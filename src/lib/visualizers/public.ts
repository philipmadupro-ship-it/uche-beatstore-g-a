/**
 * What the PUBLIC store may show of a track's visualizer (mig 206 `is_public`).
 * Pure. The MP4 carries the full section audio, so a video is public only when
 * ALL of these hold, and every public route re-checks them on every request:
 *   - the producer switched that video on (`is_public`),
 *   - the track is listed in the store (an exclusive sale delists it, which
 *     takes its video down with it),
 *   - the track is the producer's own (not an org recording) and its owner is
 *     still the producer,
 *   - the video row belongs to the track's owner.
 */
import type { VisualizerAspect } from './rules';

export interface PublicTrackRow {
  user_id: string | null;
  store_listed: boolean | null;
  org_id?: string | null;
}

export interface PublicVizRow {
  id: string;
  user_id: string;
  aspect: VisualizerAspect;
  length_s: number | string;
  is_public: boolean;
  created_at: string;
}

export interface PublicVideo {
  id: string;
  aspect: VisualizerAspect;
  lengthSeconds: number;
  src: string;
}

export function trackMayShowVideo(track: PublicTrackRow | null | undefined, ownerIsProducer: boolean): boolean {
  return !!track && !!track.user_id && track.store_listed === true && !track.org_id && ownerIsProducer;
}

export function publicVideoPath(trackId: string, vizId: string): string {
  return `/api/store/visualizer/${trackId}/${vizId}/video`;
}

/** Newest public video per aspect, portrait first. Built field by field (no storage reference exists here to leak). */
export function pickPublicVideos(rows: PublicVizRow[], trackId: string, trackOwnerId: string): PublicVideo[] {
  const newest = new Map<VisualizerAspect, PublicVizRow>();
  for (const r of rows) {
    if (!r.is_public || r.user_id !== trackOwnerId) continue;
    const cur = newest.get(r.aspect);
    if (!cur || Date.parse(r.created_at) > Date.parse(cur.created_at)) newest.set(r.aspect, r);
  }
  return (['9:16', '16:9'] as const)
    .map((a) => newest.get(a))
    .filter((r): r is PublicVizRow => !!r)
    .map((r) => ({ id: r.id, aspect: r.aspect, lengthSeconds: Number(r.length_s), src: publicVideoPath(trackId, r.id) }));
}
