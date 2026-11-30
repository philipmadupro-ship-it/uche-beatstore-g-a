/**
 * The one GET handler body for a shared visualizer video, used by the share
 * and portal routes. The page minted the signed grant after passing the share
 * gate (password, portal sign-in); a <video> element or a download link cannot
 * resend that, so this checks the grant, then re-resolves the token and runs
 * the lifecycle gate (revoked / expired) and membership on every request.
 */
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { recordShareEventFor } from '@/lib/links/share-events-server';
import { clientIp, rateLimitDurable } from '@/lib/security/rate-limit';
import { verifyShareMediaGrant } from '@/lib/share-media-token';
import { shouldLogGrant } from '@/lib/store/download-audit';
import { streamProjectAsset } from '@/lib/storage/project-assets';
import { isProducerUserId } from '@/lib/auth/producer';
import { isUUID } from '@/lib/uuid';
import {
  lockableOf,
  resolveShareToken,
  shareAccessFailure,
  shareGateResponse,
  shareNotFoundResponse,
  type ShareKind,
} from '@/lib/share/token-access';
import { visualizerDownloadName } from './rules';
import { loadSharedVideo } from './shared-store';
import { videoGrantSubject } from './shared';
import { VISUALIZER_MIME } from './storage';

const log = createLogger('api.share.video');

const KINDS: Record<'share' | 'portal', ShareKind[]> = {
  share: ['project_share', 'share_link', 'paid_access'],
  portal: ['artist_portal'],
};

export async function streamSharedVideo(req: NextRequest, surface: 'share' | 'portal', token: string, vizId: string): Promise<Response> {
  const url = new URL(req.url);
  const download = url.searchParams.get('download') === '1';
  if (!isUUID(vizId) || !verifyShareMediaGrant(token, videoGrantSubject(vizId, download), url.searchParams.get('expires'), url.searchParams.get('sig'))) {
    return NextResponse.json({ error: 'Video link expired. Reload the page.' }, { status: 403 });
  }
  if (!isSupabaseConfigured()) return shareNotFoundResponse();
  try {
    if (!(await rateLimitDurable(`share-viz:${clientIp(req)}`, 240))) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'retry-after': '60' } });
    }
    const admin = createServiceClient();
    const resolved = await resolveShareToken(admin, token, KINDS[surface]);
    if (!resolved) return shareNotFoundResponse();
    const failure = await shareAccessFailure(lockableOf(resolved), { password: '', checkPassword: false });
    if (failure) return shareGateResponse(failure);
    if (resolved.kind === 'artist_portal' && !(await isProducerUserId(admin, resolved.row.user_id))) return shareNotFoundResponse();

    const file = await loadSharedVideo(admin, resolved, vizId);
    if (!file) return shareNotFoundResponse();
    if (download && !file.canSave) {
      return NextResponse.json({ error: 'Downloads are off for this link.' }, { status: 403 });
    }

    const upstream = await streamProjectAsset(req, file.videoUrl, {
      fileName: visualizerDownloadName(file.title, file.aspect),
      mime: VISUALIZER_MIME,
    });
    if (!upstream.ok && upstream.status !== 206) return NextResponse.json({ error: 'Video unavailable' }, { status: 404 });
    const headers = new Headers(upstream.headers);
    if (!download) headers.set('content-disposition', 'inline');
    if (download && resolved.kind !== 'artist_portal' && shouldLogGrant(req.headers.get('range'), req.headers.has('x-download-probe'))) {
      recordShareEventFor(req, admin, resolved, 'download', file.trackId);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (err) {
    log.error('stream failed', { surface, vizId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Video unavailable' }, { status: 500 });
  }
}
