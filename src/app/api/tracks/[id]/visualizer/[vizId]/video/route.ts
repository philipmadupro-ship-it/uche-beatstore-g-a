import { NextRequest, NextResponse } from 'next/server';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { streamProjectAsset } from '@/lib/storage/project-assets';
import { VISUALIZER_MIME } from '@/lib/visualizers/storage';
import { visualizerDownloadName, type VisualizerAspect } from '@/lib/visualizers/rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.visualizer.video');

/** GET /api/tracks/[id]/visualizer/[vizId]/video — the producer's own copy, Range-capable. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string; vizId: string }> }) {
  const { id, vizId } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  try {
    const { data, error } = await auth.admin
      .from('track_visualizers')
      .select('video_url, aspect')
      .eq('id', vizId)
      .eq('track_id', id)
      .eq('user_id', auth.userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const row = data as { video_url: string; aspect: VisualizerAspect };
    const track = await auth.admin.from('tracks').select('title').eq('id', id).maybeSingle();
    const title = (track.data as { title?: string } | null)?.title ?? 'Visualizer';
    return streamProjectAsset(req, row.video_url, {
      fileName: visualizerDownloadName(title, row.aspect),
      mime: VISUALIZER_MIME,
    });
  } catch (err) {
    log.error('stream failed', { id, vizId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not load the video' }, { status: 500 });
  }
}
