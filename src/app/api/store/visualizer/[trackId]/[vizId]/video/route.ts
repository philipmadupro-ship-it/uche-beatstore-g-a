import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/local-store';
import { isUUID } from '@/lib/uuid';
import { createLogger } from '@/lib/log';
import { errorMessage } from '@/lib/errors';
import { clientIp, rateLimitDurable } from '@/lib/security/rate-limit';
import { streamProjectAsset } from '@/lib/storage/project-assets';
import { loadShowableTrack } from '@/lib/visualizers/public-store';
import { VISUALIZER_MIME } from '@/lib/visualizers/storage';
import { visualizerDownloadName, type VisualizerAspect } from '@/lib/visualizers/rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.store.visualizer.video');
const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 });

/**
 * GET /api/store/visualizer/[trackId]/[vizId]/video — the public stream (Range).
 * Every request re-checks: the video is switched on, belongs to the track's
 * owner, and the track is still listed. Unpublishing, delisting or an
 * exclusive sale therefore stops it at the origin; the short cache below is
 * the only delay.
 *
 * `?download=1` saves the same file as "<title> - 9x16.mp4" (the store page's
 * "Download 9:16 video"): nothing more is exposed than the stream already is.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ trackId: string; vizId: string }> }) {
  const { trackId, vizId } = await params;
  const download = new URL(req.url).searchParams.get('download') === '1';
  if (!isUUID(trackId) || !isUUID(vizId) || !isSupabaseConfigured()) return notFound();
  try {
    if (!(await rateLimitDurable(`store-viz-video:${clientIp(req)}`, 240))) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'retry-after': '60' } });
    }
    const admin = createServiceClient();
    const track = await loadShowableTrack(admin, trackId);
    if (!track) return notFound();
    const { data, error } = await admin
      .from('track_visualizers')
      .select('video_url, aspect')
      .eq('id', vizId)
      .eq('track_id', trackId)
      .eq('user_id', track.user_id)
      .eq('is_public', true)
      .maybeSingle();
    if (error || !data) return notFound();

    const row = data as { video_url: string; aspect: VisualizerAspect };
    let fileName = 'visualizer.mp4';
    if (download) {
      const { data: t } = await admin.from('tracks').select('title').eq('id', trackId).maybeSingle();
      fileName = visualizerDownloadName((t as { title?: string | null } | null)?.title || 'Beat', row.aspect);
    }
    const upstream = await streamProjectAsset(req, row.video_url, {
      fileName,
      mime: VISUALIZER_MIME,
    });
    if (!upstream.ok && upstream.status !== 206) return notFound();
    // streamProjectAsset is the private download shape; this is a public, inline,
    // briefly cacheable media response.
    const headers = new Headers(upstream.headers);
    if (!download) headers.set('content-disposition', 'inline');
    headers.set('cache-control', 'public, max-age=60, s-maxage=60');
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (err) {
    log.error('stream failed', { trackId, vizId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Video unavailable' }, { status: 500 });
  }
}

export async function HEAD(req: NextRequest, ctx: { params: Promise<{ trackId: string; vizId: string }> }) {
  return GET(req, ctx);
}
