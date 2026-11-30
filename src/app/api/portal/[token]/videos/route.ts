import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { clientIp, rateLimitDurable } from '@/lib/security/rate-limit';
import { gatePortal } from '@/lib/artist-portal/gate';
import { parseTrackIdList } from '@/lib/visualizers/shared';
import { listSharedVideos } from '@/lib/visualizers/shared-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.portal.videos');
const PRIVATE = { 'cache-control': 'private, no-store' };

/**
 * GET /api/portal/[token]/videos?track_ids=a,b,c — the beat videos of the
 * portal's tracks, keyed by track. The portal's own gate (password, email
 * sign-in) and membership apply; a download URL is included only for tracks
 * in a project whose downloads are on.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const trackIds = parseTrackIdList(new URL(req.url).searchParams.get('track_ids'));
  if (!isSupabaseConfigured() || trackIds.length === 0) return NextResponse.json({ videos: {} }, { headers: PRIVATE });
  try {
    if (!(await rateLimitDurable(`portal-videos:${clientIp(req)}`, 60))) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'retry-after': '60' } });
    }
    const admin = createServiceClient();
    const gate = await gatePortal(admin, token, req);
    if (!gate.ok) return gate.res;
    const videos = await listSharedVideos(admin, { kind: 'artist_portal', row: gate.portal }, token, trackIds);
    return NextResponse.json({ videos }, { headers: PRIVATE });
  } catch (err) {
    log.error('list failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not load videos' }, { status: 500 });
  }
}
