import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { clientIp, rateLimitDurable } from '@/lib/security/rate-limit';
import {
  lockableOf,
  resolveShareToken,
  shareAccessFailure,
  shareGateResponse,
  shareLifecycleFailure,
  shareNotFoundResponse,
  sharePasswordFrom,
} from '@/lib/share/token-access';
import { parseTrackIdList } from '@/lib/visualizers/shared';
import { listSharedVideos } from '@/lib/visualizers/shared-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.share.videos');
const PRIVATE = { 'cache-control': 'private, no-store' };

/**
 * GET /api/share/[token]/videos?track_ids=a,b,c — the beat videos this link
 * shows, keyed by track: `{ videos: { [trackId]: SharedVideo[] } }`. Same gate
 * as the page (revoked / expired / password header). Each video carries a
 * signed stream URL and, only when the link allows downloads, a signed
 * download URL. A link with no videos answers an empty map.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const trackIds = parseTrackIdList(new URL(req.url).searchParams.get('track_ids'));
  if (!isSupabaseConfigured() || trackIds.length === 0) return NextResponse.json({ videos: {} }, { headers: PRIVATE });
  try {
    if (!(await rateLimitDurable(`share-videos:${clientIp(req)}`, 60))) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'retry-after': '60' } });
    }
    const admin = createServiceClient();
    const resolved = await resolveShareToken(admin, token, ['project_share', 'share_link', 'paid_access']);
    if (!resolved) return shareNotFoundResponse();
    const lifecycle = shareLifecycleFailure(lockableOf(resolved));
    if (lifecycle) return shareGateResponse(lifecycle);
    const locked = await shareAccessFailure(lockableOf(resolved), { password: sharePasswordFrom(req) });
    if (locked) return shareGateResponse(locked);
    const videos = await listSharedVideos(admin, resolved, token, trackIds);
    return NextResponse.json({ videos }, { headers: PRIVATE });
  } catch (err) {
    log.error('list failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not load videos' }, { status: 500 });
  }
}
