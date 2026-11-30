import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { RenderJobCreateBodySchema } from '@/lib/contracts';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { requireTrackAccess } from '@/lib/visualizers/auth';
import {
  RENDER_JOB_COLUMNS, checkQueueLimits, cleanRenderTitle, queueLimitMessage, toRenderJobView, type RenderJobRow,
} from '@/lib/visualizers/render-jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.visualizer.render');

const notReady = () =>
  NextResponse.json({ error: 'Cloud rendering needs migration 208 applied on Supabase.', migration: '208', schemaReady: false }, { status: 503 });

/** GET /api/tracks/[id]/visualizer/render — this beat's last render jobs, newest first. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ schemaReady: false, jobs: [] });
  const auth = await requireTrackAccess(req, id);
  if (!auth.ok) return auth.res;
  const { data, error } = await auth.admin
    .from('visualizer_render_jobs')
    .select(RENDER_JOB_COLUMNS)
    .eq('track_id', id)
    .eq('user_id', auth.userId)
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) {
    if (isMissingSchema(error)) return NextResponse.json({ schemaReady: false, jobs: [] });
    log.error('list failed', { id, error: error.message });
    return NextResponse.json({ error: 'Could not load renders' }, { status: 500 });
  }
  return NextResponse.json({ schemaReady: true, jobs: ((data ?? []) as unknown as RenderJobRow[]).map(toRenderJobView) });
}

/**
 * POST /api/tracks/[id]/visualizer/render { aspect, length_s, look?, stage?, title?, from_visualizer_id? }
 * Queues one render. The worker (a separate machine with a `visualizer:render`
 * token) picks it up; the finished MP4 arrives as an ordinary visualizer with
 * source `server-render`. At most 2 open jobs per beat and 5 per producer.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Rendering needs Supabase.' }, { status: 501 });
  const auth = await requireTrackAccess(req, id);
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, RenderJobCreateBodySchema);
  if (!parsed.ok) return parsed.res;
  const body = parsed.data;

  try {
    const open = await auth.admin
      .from('visualizer_render_jobs')
      .select('track_id')
      .eq('user_id', auth.userId)
      .in('status', ['queued', 'running']);
    if (open.error) {
      if (isMissingSchema(open.error)) return notReady();
      throw open.error;
    }
    const openRows = (open.data ?? []) as Array<{ track_id: string }>;
    const limit = checkQueueLimits(openRows.filter((r) => r.track_id === id).length, openRows.length);
    if (!limit.ok) return NextResponse.json({ error: queueLimitMessage(limit.error) }, { status: 409 });

    // The beat needs audio to render from (the worker reads the WAV, else the master).
    const track = await auth.admin.from('tracks').select('audio_url, wav_url').eq('id', id).maybeSingle();
    const t = track.data as { audio_url: string | null; wav_url: string | null } | null;
    if (!t || (!t.audio_url && !t.wav_url)) return NextResponse.json({ error: 'This beat has no audio to render.' }, { status: 409 });

    let cue: unknown = null;
    if (body.from_visualizer_id) {
      const src = await auth.admin
        .from('track_visualizers')
        .select('cue_sheet')
        .eq('id', body.from_visualizer_id)
        .eq('track_id', id)
        .eq('user_id', auth.userId)
        .maybeSingle();
      if (!src.data) return NextResponse.json({ error: 'That video was not found on this beat.' }, { status: 404 });
      cue = (src.data as { cue_sheet: unknown }).cue_sheet ?? null;
    }

    const { data, error } = await auth.admin
      .from('visualizer_render_jobs')
      .insert({
        user_id: auth.userId,
        track_id: id,
        aspect: body.aspect,
        length_s: body.length_s,
        look: body.look,
        stage: body.stage,
        title: cleanRenderTitle(body.title),
        cue_sheet: cue,
      })
      .select(RENDER_JOB_COLUMNS)
      .single();
    if (error || !data) throw error ?? new Error('no row');
    return NextResponse.json({ job: toRenderJobView(data as unknown as RenderJobRow) }, { status: 201 });
  } catch (err) {
    log.error('enqueue failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not queue the render' }, { status: 500 });
  }
}
