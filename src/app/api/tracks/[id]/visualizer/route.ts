import { NextRequest, NextResponse } from 'next/server';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { VisualizerRegisterBodySchema } from '@/lib/contracts';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { validateVisualizerFile, visualizerObjectKey, visualizerValidationMessage } from '@/lib/visualizers/rules';
import { checkStoredVideo, deleteStoredVideo, visualizerRefForKey } from '@/lib/visualizers/storage';
import { toVisualizerView, VISUALIZER_COLUMNS, type VisualizerRow } from '@/lib/visualizers/view';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.visualizer');

function notReady() {
  return NextResponse.json(
    { error: 'Visualizers need migration 206 applied on Supabase.', migration: '206', schemaReady: false },
    { status: 503 },
  );
}

/** GET /api/tracks/[id]/visualizer — this track's visualizers, newest first (no storage reference). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ schemaReady: false, visualizers: [] });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;

  const { data, error } = await auth.admin
    .from('track_visualizers')
    .select(VISUALIZER_COLUMNS)
    .eq('track_id', id)
    .eq('user_id', auth.userId)
    .order('created_at', { ascending: false });
  if (error) {
    if (isMissingSchema(error)) return NextResponse.json({ schemaReady: false, visualizers: [] });
    log.error('list failed', { id, error: error.message });
    return NextResponse.json({ error: 'Could not load visualizers' }, { status: 500 });
  }
  return NextResponse.json({
    schemaReady: true,
    visualizers: ((data ?? []) as unknown as VisualizerRow[]).map(toVisualizerView),
  });
}

/**
 * POST /api/tracks/[id]/visualizer { upload_id, aspect, length_s, stage?, look?, source?, cue_sheet? }
 *
 * Registers an upload this track's presign issued. The key is rebuilt from the
 * opaque `upload_id` (a client never names one), the object must exist, and
 * its first bytes must be an MP4's; anything else is deleted and refused.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Visualizers need Supabase.' }, { status: 501 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;

  const parsed = await readBody(req, VisualizerRegisterBodySchema);
  if (!parsed.ok) return parsed.res;
  const body = parsed.data;

  // Probe first: PostgREST answers an INSERT into a missing table with an empty 404.
  const probe = await auth.admin.from('track_visualizers').select('id').eq('track_id', id).limit(1);
  if (probe.error && isMissingSchema(probe.error)) return notReady();

  try {
    const key = visualizerObjectKey(id, body.upload_id);
    const ref = visualizerRefForKey(key);
    if (!ref) return NextResponse.json({ error: 'Storage is not configured.' }, { status: 501 });

    const stored = await checkStoredVideo(ref);
    if (!stored.ok) {
      if (stored.reason === 'not-mp4') await deleteStoredVideo(ref).catch(() => undefined);
      return NextResponse.json(
        { error: stored.reason === 'missing' ? 'The upload was not found. Upload the video first.' : 'That file is not an MP4 video.' },
        { status: stored.reason === 'missing' ? 404 : 415 },
      );
    }
    const check = validateVisualizerFile({ size: stored.size, lengthS: body.length_s });
    if (!check.ok) {
      await deleteStoredVideo(ref).catch(() => undefined);
      return NextResponse.json({ error: visualizerValidationMessage(check.error) }, { status: check.error === 'too-large' ? 413 : 400 });
    }

    // One object registers once.
    const dupe = await auth.admin.from('track_visualizers').select('id').eq('video_url', ref).maybeSingle();
    if (dupe.data) return NextResponse.json({ error: 'That upload is already registered.' }, { status: 409 });

    const { data, error } = await auth.admin
      .from('track_visualizers')
      .insert({
        track_id: id,
        user_id: auth.userId,
        aspect: body.aspect,
        length_s: body.length_s,
        stage: body.stage ?? null,
        look: body.look ?? null,
        video_url: ref,
        size_bytes: stored.size,
        cue_sheet: body.cue_sheet ?? null,
        source: body.source,
      })
      .select(VISUALIZER_COLUMNS)
      .single();
    if (error || !data) {
      await deleteStoredVideo(ref).catch(() => undefined);
      log.error('insert failed', { id, error: error?.message });
      return NextResponse.json({ error: 'Could not save the visualizer' }, { status: 500 });
    }
    return NextResponse.json({ visualizer: toVisualizerView(data as unknown as VisualizerRow) }, { status: 201 });
  } catch (err) {
    log.error('register failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not save the visualizer' }, { status: 500 });
  }
}
