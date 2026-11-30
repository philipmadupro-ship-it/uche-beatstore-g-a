import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { requireRenderWorker } from '@/lib/visualizers/auth';
import { STALE_SECONDS, toClaimedJob, type RenderJobRow } from '@/lib/visualizers/render-jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.render.claim');

/**
 * POST /api/render/claim → 200 { job } | 204
 *
 * The render worker asks for work. Needs a `visualizer:render` token; the job
 * is the OLDEST of the token owner's, taken atomically by
 * visualizer_claim_render_job (a stale running job is handed out again, up to
 * 3 attempts). The worker must heartbeat while it renders.
 */
export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Rendering needs Supabase.' }, { status: 501 });
  const auth = await requireRenderWorker(req);
  if (!auth.ok) return auth.res;
  try {
    const { data, error } = await auth.admin.rpc('visualizer_claim_render_job', { p_user: auth.userId, p_stale_seconds: STALE_SECONDS });
    if (error) {
      const missing = isMissingSchema(error) || (error as { code?: string }).code === 'PGRST202';
      if (missing) return NextResponse.json({ error: 'Cloud rendering needs migration 208 applied on Supabase.', migration: '208' }, { status: 503 });
      throw error;
    }
    const rows = (Array.isArray(data) ? data : data ? [data] : []) as Array<RenderJobRow & { user_id: string }>;
    const job = rows[0];
    if (!job) return new NextResponse(null, { status: 204 });
    const track = await auth.admin.from('tracks').select('title, cover_url').eq('id', job.track_id).maybeSingle();
    const t = track.data as { title?: string; cover_url?: string | null } | null;
    return NextResponse.json({ job: toClaimedJob(job, t?.title ?? '', t?.cover_url ?? null) });
  } catch (err) {
    log.error('claim failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not claim a job' }, { status: 500 });
  }
}
