import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { isUUID } from '@/lib/uuid';
import { requireRenderWorker } from '@/lib/visualizers/auth';
import { NOT_RUNNING } from '@/lib/visualizers/render-worker-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/render/jobs/[id]/heartbeat — still working. 409 { canceled } = stop, the job is gone. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured() || !isUUID(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireRenderWorker(req);
  if (!auth.ok) return auth.res;
  const { data } = await auth.admin
    .from('visualizer_render_jobs')
    .update({ heartbeat_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', auth.userId)
    .eq('status', 'running')
    .select('id')
    .maybeSingle();
  if (!data) return NextResponse.json(NOT_RUNNING, { status: 409 });
  return NextResponse.json({ ok: true });
}
