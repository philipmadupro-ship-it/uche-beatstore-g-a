import { NextRequest, NextResponse } from 'next/server';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { dawMetaBody, readStoredDawMetadata } from '@/lib/projects/daw-meta-read';
import { loadLinkedProjectFile, loadOwnedTrackFile } from '@/lib/tracks/track-files-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.files.meta');
const NO_STORE = { 'cache-control': 'private, no-store' };

/**
 * GET /api/tracks/[id]/files/[fileId]/meta — `{ app, appVersion, bpm }` and
 * nothing else (no sample paths, plugin or track names), from a bounded head of
 * the object; a link reads the project file's. Owner-gated like the download;
 * 404 for anything that is not a readable session. `private, no-store`.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const { id, fileId } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  try {
    const row = await loadOwnedTrackFile(auth.admin, auth.userId, id, fileId);
    if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
    const source = row.project_asset_id
      ? await loadLinkedProjectFile(auth.admin, auth.userId, row.project_asset_id)
      : row.url ? { url: row.url, file_name: row.file_name } : null;
    const meta = source ? await readStoredDawMetadata(source) : null;
    if (!meta) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
    return NextResponse.json(dawMetaBody(meta), { headers: NO_STORE });
  } catch (err) {
    log.error('meta failed', { id, fileId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not read the file' }, { status: 500, headers: NO_STORE });
  }
}
