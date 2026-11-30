import { createServiceClient } from '@/lib/auth/ownership';
import { isMissingOrgColumn } from '@/lib/auth/org-column';
import { isProducerUserId } from '@/lib/auth/producer';
import { trackMayShowVideo, type PublicTrackRow } from './public';

/** The track row if the public store may show its video, else null. Re-read on every request. */
export async function loadShowableTrack(admin: ReturnType<typeof createServiceClient>, trackId: string): Promise<(PublicTrackRow & { user_id: string }) | null> {
  const read = (cols: string) => admin.from('tracks').select(cols).eq('id', trackId).maybeSingle();
  let { data, error } = await read('user_id, store_listed, org_id');
  if (error && isMissingOrgColumn(error)) ({ data, error } = await read('user_id, store_listed'));
  if (error || !data) return null;
  const track = data as unknown as PublicTrackRow;
  if (!track.user_id || !trackMayShowVideo(track, true)) return null;
  if (!(await isProducerUserId(admin, track.user_id))) return null;
  return track as PublicTrackRow & { user_id: string };
}
