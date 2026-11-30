import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { isUUID } from '@/lib/uuid';
import { readBody } from '@/lib/validate';
import { RenderJobFailBodySchema } from '@/lib/contracts';
import { requireRenderWorker } from '@/lib/visualizers/auth';
import { NOT_RUNNING } from '@/lib/visualizers/render-worker-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/render/jobs/[id]/fail { error } — the render could not be made. The reason is shown to the producer, so the worker must not put paths or secrets in it. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured() || !isUUID(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireRenderWorker(req);
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, RenderJobFailBodySchema);
  if (!parsed.ok) return parsed.res;
  const { data } = await auth.admin
    .from('visualizer_render_jobs')
    .update({ status: 'failed', error: parsed.data.error, finished_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', auth.userId)
    .eq('status', 'running')
    .select('id')
    .maybeSingle();
  if (!data) return NextResponse.json(NOT_RUNNING, { status: 409 });
  return NextResponse.json({ ok: true });
}
