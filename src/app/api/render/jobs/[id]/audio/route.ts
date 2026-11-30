import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { isUUID } from '@/lib/uuid';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { streamAudioSource } from '@/lib/audio/stream-source';
import { requireRenderWorker } from '@/lib/visualizers/auth';
import { loadRunningJob } from '@/lib/visualizers/render-worker-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const log = createLogger('api.render.audio');

/**
 * GET /api/render/jobs/[id]/audio — the beat's audio for the worker that holds
 * this RUNNING job (Range supported). It is the one place a worker reads a
 * private master: only the claimed job's own track, only for its owner, only
 * while the job runs (cancel or completion closes it), never an org row.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured() || !isUUID(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireRenderWorker(req);
  if (!auth.ok) return auth.res;
  try {
    const job = await loadRunningJob(auth.admin, id, auth.userId);
    if (!job) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const { data } = await auth.admin
      .from('tracks')
      .select('audio_url, wav_url, title, org_id')
      .eq('id', job.track_id)
      .eq('user_id', auth.userId)
      .maybeSingle();
    const t = data as { audio_url: string | null; wav_url: string | null; title: string | null; org_id?: string | null } | null;
    const src = t && !t.org_id ? (t.wav_url || t.audio_url) : null;
    if (!src) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const res = await streamAudioSource(req, src, `${job.id}.audio`);
    const headers = new Headers(res.headers);
    headers.set('cache-control', 'private, no-store');
    return new Response(res.body, { status: res.status, headers });
  } catch (err) {
    log.error('audio failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Audio unavailable' }, { status: 500 });
  }
}
