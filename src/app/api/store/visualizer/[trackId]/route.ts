import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/local-store';
import { isUUID } from '@/lib/uuid';
import { createLogger } from '@/lib/log';
import { errorMessage } from '@/lib/errors';
import { clientIp, rateLimitDurable } from '@/lib/security/rate-limit';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { pickPublicVideos, type PublicVizRow } from '@/lib/visualizers/public';
import { loadShowableTrack } from '@/lib/visualizers/public-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.store.visualizer');
const NONE = { videos: [] as unknown[] };
const SHORT_CACHE = 'public, max-age=30, s-maxage=60, stale-while-revalidate=60';

/**
 * GET /api/store/visualizer/[trackId] → { videos: [{ id, aspect, lengthSeconds, src }] }
 *
 * The producer's opt-in beat videos for a LISTED track, newest per format.
 * Anything else (unlisted, sold exclusive, not switched on, migration 206
 * missing) is an empty list, never an error, so the page just shows nothing.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ trackId: string }> }) {
  const { trackId } = await params;
  if (!isUUID(trackId) || !isSupabaseConfigured()) return NextResponse.json(NONE, { headers: { 'cache-control': SHORT_CACHE } });
  try {
    if (!(await rateLimitDurable(`store-viz:${clientIp(req)}`, 120))) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'retry-after': '60' } });
    }
    const admin = createServiceClient();
    const track = await loadShowableTrack(admin, trackId);
    if (!track) return NextResponse.json(NONE, { headers: { 'cache-control': SHORT_CACHE } });
    const { data, error } = await admin
      .from('track_visualizers')
      .select('id, user_id, aspect, length_s, is_public, created_at')
      .eq('track_id', trackId)
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) {
      if (!isMissingSchema(error)) log.error('list failed', { trackId, error: error.message });
      return NextResponse.json(NONE, { headers: { 'cache-control': SHORT_CACHE } });
    }
    return NextResponse.json(
      { videos: pickPublicVideos((data ?? []) as unknown as PublicVizRow[], trackId, track.user_id) },
      { headers: { 'cache-control': SHORT_CACHE } },
    );
  } catch (err) {
    log.error('visualizer list failed', { trackId, error: errorMessage(err) });
    return NextResponse.json(NONE, { headers: { 'cache-control': 'no-store' } });
  }
}
