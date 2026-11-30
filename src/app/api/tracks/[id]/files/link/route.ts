import { NextRequest, NextResponse } from 'next/server';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { TrackFileLinkBodySchema } from '@/lib/contracts';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { DAW_SNIFF_BYTES, dawOf } from '@/lib/projects/daw';
import { readProjectAssetHead } from '@/lib/storage/project-assets';
import { TRACK_FILE_COLUMNS, toTrackFileView, type TrackFileRow } from '@/lib/tracks/track-files';
import { TRACK_FILES_NOT_READY } from '@/lib/tracks/track-files-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.files.link');

/**
 * POST /api/tracks/[id]/files/link  { project_asset_id, label? }
 *
 * Attach a DAW file that already lives in one of THIS song's projects. The link
 * owns no object: name, size and download read through the project file, and
 * its portal flag stays the project file's. Refused (404, no hint which part
 * failed) unless the file is this owner's, is a session / zipped session, and
 * sits in a project that contains this track (the database checks the same).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Song files need Supabase.' }, { status: 501 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  const { admin, userId } = auth;

  const parsed = await readBody(req, TrackFileLinkBodySchema);
  if (!parsed.ok) return parsed.res;
  const notFound = () => NextResponse.json({ error: 'That project file cannot be linked to this song.' }, { status: 404 });

  try {
    const probe = await admin.from('track_files').select('id').eq('track_id', id).limit(1);
    if (probe.error && isMissingSchema(probe.error)) return NextResponse.json(TRACK_FILES_NOT_READY, { status: 503 });

    const { data: asset } = await admin
      .from('project_assets')
      .select('id, project_id, label, file_name, mime, size_bytes, url')
      .eq('id', parsed.data.project_asset_id)
      .eq('user_id', userId)
      .maybeSingle();
    const file = asset as { id: string; project_id: string; label: string; file_name: string; mime: string | null; size_bytes: number | string | null; url: string } | null;
    if (!file) return notFound();

    // The project must contain this song.
    const { data: member } = await admin.from('project_tracks').select('track_id').eq('project_id', file.project_id).eq('track_id', id).maybeSingle();
    if (!member) return notFound();

    // A session by name, or a zip whose first entry is one.
    const head = file.file_name.toLowerCase().endsWith('.zip') ? await readProjectAssetHead(file.url, DAW_SNIFF_BYTES).catch(() => null) : null;
    if (!dawOf(file.file_name, head)) return notFound();

    const { data: last } = await admin.from('track_files').select('position').eq('track_id', id).eq('user_id', userId).order('position', { ascending: false }).limit(1);
    const position = ((last as Array<{ position: number }> | null)?.[0]?.position ?? -1) + 1;

    const { data, error } = await admin
      .from('track_files')
      .insert({
        user_id: userId,
        track_id: id,
        project_asset_id: file.id,
        label: parsed.data.label ?? file.label,
        file_name: file.file_name,
        mime: file.mime,
        size_bytes: file.size_bytes,
        position,
      })
      .select(TRACK_FILE_COLUMNS)
      .single();
    if (error) {
      if (isMissingSchema(error)) return NextResponse.json(TRACK_FILES_NOT_READY, { status: 503 });
      if ((error as { code?: string }).code === '23505') return NextResponse.json({ error: 'That file is already linked to this song.' }, { status: 409 });
      throw error;
    }
    const { data: project } = await admin.from('projects').select('name').eq('id', file.project_id).eq('user_id', userId).maybeSingle();
    return NextResponse.json(
      { file: toTrackFileView(data as unknown as TrackFileRow, { ...file, created_at: '', project_name: (project as { name?: string } | null)?.name ?? null }) },
      { status: 201 },
    );
  } catch (err) {
    log.error('link failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not link the file' }, { status: 500 });
  }
}
