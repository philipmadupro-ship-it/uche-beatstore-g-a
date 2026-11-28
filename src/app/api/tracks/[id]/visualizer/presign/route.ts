import { NextRequest, NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { VisualizerPresignBodySchema } from '@/lib/contracts';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { validateVisualizerFile, visualizerValidationMessage } from '@/lib/visualizers/rules';
import { VISUALIZER_MIME, presignVisualizerPut } from '@/lib/visualizers/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.visualizer.presign');

/**
 * POST /api/tracks/[id]/visualizer/presign  { size_bytes }
 *   → { uploadId, uploadUrl, method: 'PUT', headers, expiresIn }
 *
 * The rendered MP4 is too big for the app server (Vercel caps bodies), so it
 * goes straight to the PRIVATE bucket. The key is minted here inside this
 * track's folder; the client only ever holds the opaque `uploadId`, and the
 * register step (POST ../visualizer) accepts nothing else. Without R2 the
 * upload goes to the same-origin PUT route (local development).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Visualizers need Supabase.' }, { status: 501 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;

  const parsed = await readBody(req, VisualizerPresignBodySchema);
  if (!parsed.ok) return parsed.res;
  const check = validateVisualizerFile({ size: parsed.data.size_bytes, lengthS: 1 });
  if (!check.ok) return NextResponse.json({ error: visualizerValidationMessage(check.error) }, { status: 413 });

  try {
    const nonce = nanoid(24);
    const signed = await presignVisualizerPut(id, nonce);
    const headers = { 'content-type': VISUALIZER_MIME };
    if (!signed) {
      return NextResponse.json({
        uploadId: nonce,
        uploadUrl: `/api/tracks/${id}/visualizer/upload/${nonce}`,
        method: 'PUT',
        headers,
        expiresIn: 15 * 60,
      });
    }
    return NextResponse.json({ uploadId: nonce, uploadUrl: signed.uploadUrl, method: 'PUT', headers, expiresIn: 15 * 60 });
  } catch (err) {
    log.error('presign failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not start the upload' }, { status: 500 });
  }
}
