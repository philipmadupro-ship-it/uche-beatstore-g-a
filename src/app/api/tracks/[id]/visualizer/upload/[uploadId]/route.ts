import { NextRequest, NextResponse } from 'next/server';
import { requireTrackAccess } from '@/lib/visualizers/auth';
import { isSupabaseConfigured } from '@/lib/db';
import { isR2Configured } from '@/lib/local-store';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { MAX_VISUALIZER_BYTES } from '@/lib/visualizers/rules';
import { storeVisualizerBuffer } from '@/lib/visualizers/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const log = createLogger('api.tracks.visualizer.upload');

/**
 * PUT /api/tracks/[id]/visualizer/upload/[uploadId] — local-development
 * upload, used only when R2 is not configured (the presign route then points
 * here). With R2 the bytes never touch the server, so this refuses (404):
 * it must not become a way around the bucket's own size limit in production.
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string; uploadId: string }> }) {
  const { id, uploadId } = await params;
  if (isR2Configured() || !isSupabaseConfigured()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireTrackAccess(req, id);
  if (!auth.ok) return auth.res;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(uploadId)) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_VISUALIZER_BYTES) return NextResponse.json({ error: 'Too large' }, { status: 413 });
  try {
    const body = Buffer.from(await req.arrayBuffer());
    if (body.length === 0) return NextResponse.json({ error: 'Empty upload' }, { status: 400 });
    if (body.length > MAX_VISUALIZER_BYTES) return NextResponse.json({ error: 'Too large' }, { status: 413 });
    // A body cut short on the way in (Next's proxy buffers request bodies up to
    // `proxyClientMaxBodySize` and silently drops the rest) must not be stored as
    // if it were the video: register only checks the `ftyp` head, so a truncated
    // MP4 would be saved and never play to the end (found by the render worker e2e).
    if (declared > 0 && body.length !== declared) {
      log.warn('local upload truncated', { id, declared, received: body.length });
      return NextResponse.json({ error: 'The upload arrived incomplete' }, { status: 400 });
    }
    await storeVisualizerBuffer(id, uploadId, body);
    return new NextResponse(null, { status: 200 });
  } catch (err) {
    log.error('local upload failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
