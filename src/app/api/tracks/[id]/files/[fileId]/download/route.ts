import { NextRequest, NextResponse } from 'next/server';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { assetDownloadName } from '@/lib/projects/assets';
import { streamProjectAsset } from '@/lib/storage/project-assets';
import { loadLinkedProjectFile, loadOwnedTrackFile } from '@/lib/tracks/track-files-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.files.download');

/**
 * GET /api/tracks/[id]/files/[fileId]/download — the producer's copy, through
 * the same private-bucket stream as project files (attachment, nosniff, sandbox
 * CSP, private no-store). A link streams the project file it points at, after
 * re-reading that file under this owner. Never inline: a session is not
 * viewable in a tab.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const { id, fileId } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  try {
    const row = await loadOwnedTrackFile(auth.admin, auth.userId, id, fileId);
    if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (row.project_asset_id) {
      const linked = await loadLinkedProjectFile(auth.admin, auth.userId, row.project_asset_id);
      if (!linked) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      return streamProjectAsset(req, linked.url, { fileName: assetDownloadName(row.label || linked.label, linked.file_name), mime: linked.mime, inline: false });
    }
    if (!row.url) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return streamProjectAsset(req, row.url, { fileName: assetDownloadName(row.label, row.file_name), mime: row.mime, inline: false });
  } catch (err) {
    log.error('download failed', { id, fileId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Download failed' }, { status: 500 });
  }
}
