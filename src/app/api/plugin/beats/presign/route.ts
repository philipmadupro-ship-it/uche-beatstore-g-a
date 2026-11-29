import { NextRequest, NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { PluginBeatPresignBodySchema } from '@/lib/contracts';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { requirePluginToken } from '@/lib/plugin/auth';
import { audioExt, beatContentType, beatFileProblem, pluginBeatKey } from '@/lib/plugin/beats';
import { presignBeatPut } from '@/lib/plugin/beat-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.plugin.beats.presign');

/**
 * POST /api/plugin/beats/presign { file_name, size_bytes }
 *   → { uploadId, uploadUrl, method: 'PUT', headers, expiresIn }
 *
 * The bounce goes straight to the private bucket. The key is minted from the
 * token's owner and an opaque nonce; the plugin only holds `uploadId`.
 */
export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Needs Supabase.' }, { status: 501 });
  const auth = await requirePluginToken(req);
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, PluginBeatPresignBodySchema);
  if (!parsed.ok) return parsed.res;
  const problem = beatFileProblem(parsed.data.file_name, parsed.data.size_bytes);
  if (problem) return NextResponse.json({ error: problem.error }, { status: problem.status });
  const ext = audioExt(parsed.data.file_name)!;

  try {
    const nonce = nanoid(24);
    const key = pluginBeatKey(auth.userId, nonce, ext);
    const headers = { 'content-type': beatContentType(ext) };
    const signed = await presignBeatPut(key, ext);
    const uploadUrl = signed ? signed.uploadUrl : `/api/plugin/beats/upload/${nonce}?ext=${ext}`;
    return NextResponse.json({ uploadId: nonce, uploadUrl, method: 'PUT', headers, expiresIn: 15 * 60 });
  } catch (err) {
    log.error('presign failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not start the upload' }, { status: 500 });
  }
}
