import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { isR2Configured } from '@/lib/local-store';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { requirePluginToken } from '@/lib/plugin/auth';
import { MAX_PLUGIN_BEAT_BYTES, pluginBeatKey } from '@/lib/plugin/beats';
import { storeLocalBeat } from '@/lib/plugin/beat-storage';
import { ALLOWED_EXT } from '@/lib/upload/audio-rules';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const log = createLogger('api.plugin.beats.upload');

/**
 * PUT /api/plugin/beats/upload/[uploadId]?ext=wav — local development only
 * (no R2). With R2 the bytes never touch the server, so this answers 404.
 */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ uploadId: string }> }) {
  const { uploadId } = await params;
  if (isR2Configured() || !isSupabaseConfigured()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requirePluginToken(req);
  if (!auth.ok) return auth.res;
  const ext = req.nextUrl.searchParams.get('ext') ?? '';
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(uploadId) || !ALLOWED_EXT.includes(ext)) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_PLUGIN_BEAT_BYTES) return NextResponse.json({ error: 'Too large' }, { status: 413 });
  try {
    const body = Buffer.from(await req.arrayBuffer());
    if (body.length === 0) return NextResponse.json({ error: 'Empty upload' }, { status: 400 });
    if (declared > 0 && body.length !== declared) return NextResponse.json({ error: 'The upload arrived incomplete' }, { status: 400 });
    storeLocalBeat(pluginBeatKey(auth.userId, uploadId, ext), body);
    return new NextResponse(null, { status: 200 });
  } catch (err) {
    log.error('local upload failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
