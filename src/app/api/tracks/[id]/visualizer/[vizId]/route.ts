import { NextRequest, NextResponse } from 'next/server';
import { requireTrackAccess } from '@/lib/visualizers/auth';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { deleteStoredVideo } from '@/lib/visualizers/storage';
import { readBody } from '@/lib/validate';
import { VisualizerPatchBodySchema } from '@/lib/contracts';
import { toVisualizerView, VISUALIZER_COLUMNS, type VisualizerRow } from '@/lib/visualizers/view';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.visualizer.item');

/** DELETE /api/tracks/[id]/visualizer/[vizId] — remove the row, then its video. */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; vizId: string }> }) {
  const { id, vizId } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireTrackAccess(req, id);
  if (!auth.ok) return auth.res;
  try {
    const { data, error } = await auth.admin
      .from('track_visualizers')
      .delete()
      .eq('id', vizId)
      .eq('track_id', id)
      .eq('user_id', auth.userId)
      .select('video_url')
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    // Best effort: the row is the source of truth, an orphan object is harmless and private.
    await deleteStoredVideo((data as { video_url: string }).video_url).catch((err) =>
      log.warn('video object not deleted', { id, vizId, error: errorMessage(err) }),
    );
    return NextResponse.json({ success: true });
  } catch (err) {
    log.error('delete failed', { id, vizId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not delete the visualizer' }, { status: 500 });
  }
}

/**
 * PATCH /api/tracks/[id]/visualizer/[vizId] { is_public } — put the video on
 * the public store track page, or take it off. The video carries the full
 * section audio, so it is off until the producer says otherwise; it still
 * shows only while the track itself is listed (lib/visualizers/public.ts).
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; vizId: string }> }) {
  const { id, vizId } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireTrackAccess(req, id);
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, VisualizerPatchBodySchema);
  if (!parsed.ok) return parsed.res;
  try {
    const { data, error } = await auth.admin
      .from('track_visualizers')
      .update({ is_public: parsed.data.is_public })
      .eq('id', vizId)
      .eq('track_id', id)
      .eq('user_id', auth.userId)
      .select(VISUALIZER_COLUMNS)
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ visualizer: toVisualizerView(data as unknown as VisualizerRow) });
  } catch (err) {
    log.error('update failed', { id, vizId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not update the visualizer' }, { status: 500 });
  }
}
