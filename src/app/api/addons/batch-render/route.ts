import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { requireProducer } from '@/lib/auth/ownership';
import { readBody } from '@/lib/validate';
import { BatchRenderBodySchema } from '@/lib/contracts';
import { selectIn } from '@/lib/db/chunked-in';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { BATCH_MAX_TRACKS, batchProgress, planBatch } from '@/lib/addons/batch';
import { RENDER_JOB_COLUMNS, cleanRenderTitle, toRenderJobView, type RenderJobRow } from '@/lib/visualizers/render-jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.addons.batch-render');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const notReady = () =>
  NextResponse.json({ error: 'Cloud rendering needs migration 208 applied on Supabase.', migration: '208', schemaReady: false }, { status: 503 });

interface TrackRow { id: string; title: string | null; audio_url: string | null; wav_url: string | null }

/**
 * POST /api/addons/batch-render { track_ids[≤50], aspect, length_s, look, stage }
 * One preset, many beats: queues one render job per beat for the worker.
 * Producer session only (no access token: a token's worker must not be able
 * to fill its own queue). Every beat that is not queued comes back in
 * `skipped` with a reason; the queued ones come back as jobs.
 */
export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Rendering needs Supabase.' }, { status: 501 });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, BatchRenderBodySchema);
  if (!parsed.ok) return parsed.res;
  const body = parsed.data;
  const { admin, userId } = auth;

  try {
    const open = await admin.from('visualizer_render_jobs').select('track_id').eq('user_id', userId).in('status', ['queued', 'running']);
    if (open.error) {
      if (isMissingSchema(open.error)) return notReady();
      throw open.error;
    }
    const ids = [...new Set(body.track_ids.map((t) => t.toLowerCase()))];
    // Owner filter + producer rows only: an org recording is never rendered here.
    const tracks = await selectIn<TrackRow>(
      (chunk) => admin.from('tracks').select('id, title, audio_url, wav_url').in('id', chunk).eq('user_id', userId).is('org_id', null),
      ids,
    );
    const plan = planBatch(
      body.track_ids,
      tracks.map((t) => ({ id: t.id, hasAudio: Boolean(t.audio_url || t.wav_url) })),
      (open.data ?? []) as Array<{ track_id: string }>,
    );
    const titles = new Map(tracks.map((t) => [t.id.toLowerCase(), t.title]));

    let jobs: RenderJobRow[] = [];
    if (plan.queue.length > 0) {
      const { data, error } = await admin
        .from('visualizer_render_jobs')
        .insert(plan.queue.map((trackId) => ({
          user_id: userId,
          track_id: trackId,
          aspect: body.aspect,
          length_s: body.length_s,
          look: body.look,
          stage: body.stage,
          title: cleanRenderTitle(titles.get(trackId)),
        })))
        .select(RENDER_JOB_COLUMNS);
      if (error) throw error;
      jobs = (data ?? []) as unknown as RenderJobRow[];
    }
    log.info('batch queued', { queued: jobs.length, skipped: plan.skipped.length });
    return NextResponse.json({ jobs: jobs.map(toRenderJobView), skipped: plan.skipped }, { status: jobs.length > 0 ? 201 : 200 });
  } catch (err) {
    log.error('batch failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not queue the batch' }, { status: 500 });
  }
}

/**
 * GET /api/addons/batch-render?ids=<job>,<job>… — where a batch's jobs stand
 * (owner filter applied), plus the progress summary the page shows.
 */
export async function GET(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ schemaReady: false, jobs: [] });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const raw = (new URL(req.url).searchParams.get('ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (raw.length === 0 || raw.length > BATCH_MAX_TRACKS * 4 || !raw.every((id) => UUID.test(id))) {
    return NextResponse.json({ error: 'ids must be 1–200 job ids' }, { status: 400 });
  }
  try {
    const rows = await selectIn<RenderJobRow>(
      (chunk) => auth.admin.from('visualizer_render_jobs').select(RENDER_JOB_COLUMNS).in('id', chunk).eq('user_id', auth.userId),
      raw.map((s) => s.toLowerCase()),
    );
    const jobs = rows.map(toRenderJobView);
    return NextResponse.json({ schemaReady: true, jobs, progress: batchProgress(jobs) });
  } catch (err) {
    if (isMissingSchema(err as { code?: string; message?: string })) return NextResponse.json({ schemaReady: false, jobs: [] });
    log.error('batch status failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not load the batch' }, { status: 500 });
  }
}
