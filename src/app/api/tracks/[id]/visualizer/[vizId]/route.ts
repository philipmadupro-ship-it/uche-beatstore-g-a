import { NextRequest, NextResponse } from 'next/server';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { deleteStoredVideo } from '@/lib/visualizers/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.visualizer.item');

/** DELETE /api/tracks/[id]/visualizer/[vizId] — remove the row, then its video. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; vizId: string }> }) {
  const { id, vizId } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireRowOwnership('tracks', id);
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
