import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { isUUID } from '@/lib/uuid';
import { readBody } from '@/lib/validate';
import { RenderJobCompleteBodySchema } from '@/lib/contracts';
import { requireRenderWorker } from '@/lib/visualizers/auth';
import { NOT_RUNNING, loadRunningJob } from '@/lib/visualizers/render-worker-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/render/jobs/[id]/complete { visualizer_id }
 * The worker has registered the MP4 through the visualizer upload; this ties it
 * to the job. The visualizer must be THIS job's track and owner, and the job
 * must still be running (a canceled job answers 409 and the worker discards).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured() || !isUUID(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireRenderWorker(req);
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, RenderJobCompleteBodySchema);
  if (!parsed.ok) return parsed.res;

  const job = await loadRunningJob(auth.admin, id, auth.userId);
  if (!job) return NextResponse.json(NOT_RUNNING, { status: 409 });
  const viz = await auth.admin
    .from('track_visualizers')
    .select('id')
    .eq('id', parsed.data.visualizer_id)
    .eq('track_id', job.track_id)
    .eq('user_id', auth.userId)
    .maybeSingle();
  if (!viz.data) return NextResponse.json({ error: 'That video was not found on this job\'s beat.' }, { status: 404 });

  const { data } = await auth.admin
    .from('visualizer_render_jobs')
    .update({ status: 'done', visualizer_id: parsed.data.visualizer_id, finished_at: new Date().toISOString(), error: null })
    .eq('id', id)
    .eq('user_id', auth.userId)
    .eq('status', 'running')
    .select('id')
    .maybeSingle();
  if (!data) return NextResponse.json(NOT_RUNNING, { status: 409 });
  return NextResponse.json({ ok: true });
}
