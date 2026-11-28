import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { isUUID } from '@/lib/uuid';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { requireTrackAccess } from '@/lib/visualizers/auth';
import { RENDER_JOB_COLUMNS, toRenderJobView, type RenderJobRow } from '@/lib/visualizers/render-jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.visualizer.render.item');

/**
 * DELETE /api/tracks/[id]/visualizer/render/[jobId] — cancel a waiting or running render.
 * A running worker learns on its next heartbeat (409) and drops the job; a
 * finished job is left alone (404).
 */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; jobId: string }> }) {
  const { id, jobId } = await params;
  if (!isSupabaseConfigured() || !isUUID(jobId)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireTrackAccess(req, id);
  if (!auth.ok) return auth.res;
  try {
    const { data, error } = await auth.admin
      .from('visualizer_render_jobs')
      .update({ status: 'canceled', finished_at: new Date().toISOString() })
      .eq('id', jobId)
      .eq('track_id', id)
      .eq('user_id', auth.userId)
      .in('status', ['queued', 'running'])
      .select(RENDER_JOB_COLUMNS)
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ job: toRenderJobView(data as unknown as RenderJobRow) });
  } catch (err) {
    log.error('cancel failed', { id, jobId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not cancel the render' }, { status: 500 });
  }
}
