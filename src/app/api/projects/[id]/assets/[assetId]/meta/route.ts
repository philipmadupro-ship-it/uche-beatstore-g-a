import { NextRequest, NextResponse } from 'next/server';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { dawMetaBody, readStoredDawMetadata } from '@/lib/projects/daw-meta-read';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.projects.assets.meta');

const NO_STORE = { 'cache-control': 'private, no-store' };

/**
 * GET /api/projects/[id]/assets/[assetId]/meta — what a DAW project file says
 * about itself: `{ app, appVersion, bpm }` and NOTHING else (no sample paths,
 * plugin or track names; see lib/projects/daw-meta). Owner-gated exactly like
 * the download route, reads a bounded head of the object, never the stored
 * reference. 404 for a file that is not a DAW project, an unreadable object or
 * another owner's file.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string; assetId: string }> }) {
  const { id, assetId } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
  const auth = await requireRowOwnership('projects', id);
  if (!auth.ok) return auth.res;

  try {
    const { data, error } = await auth.admin
      .from('project_assets')
      .select('url, file_name')
      .eq('id', assetId)
      .eq('project_id', id)
      .eq('user_id', auth.userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
    const meta = await readStoredDawMetadata(data as { url: string; file_name: string });
    if (!meta) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
    return NextResponse.json(dawMetaBody(meta), { headers: NO_STORE });
  } catch (err) {
    log.error('meta failed', { id, assetId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not read the file' }, { status: 500, headers: NO_STORE });
  }
}
