import { NextRequest, NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { TrackFileRegisterBodySchema } from '@/lib/contracts';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { MAX_DIRECT_UPLOAD_BYTES, defaultAssetLabel } from '@/lib/projects/assets';
import { intakeRegisteredObject, intakeUploadedFile, type IntakeResult } from '@/lib/projects/asset-intake';
import { deleteProjectAssetObject, projectAssetBuckets } from '@/lib/storage/project-assets';
import { TRACK_FILE_COLUMNS, toTrackFileView, trackFileKeyOf, trackFileObjectKey, type TrackFileRow } from '@/lib/tracks/track-files';
import { TRACK_FILES_NOT_READY, loadTrackFileViews } from '@/lib/tracks/track-files-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const log = createLogger('api.tracks.files');

/**
 * Song-level project files (AUDIO-02b, migration 211): a DAW session attached to
 * a TRACK, not only parked in a project.
 *
 * GET  /api/tracks/[id]/files — the song's files (no stored reference).
 * POST /api/tracks/[id]/files — add an OWNED file:
 *   multipart  file + label?  (up to 4 MB, through the server)
 *   JSON       { url, file_name, label? } after a presigned PUT (see ./presign);
 *              the reference must be an object THIS track's presign issued.
 * Only DAW sessions and zipped sessions; the signature check and the private
 * bucket are the project Files rules (lib/projects/asset-intake). Owner-gated on
 * the parent track; an org song is refused (requireRowOwnership answers 404).
 * A file is never in any portal, share or store: nothing outside these routes
 * reads the table. Linking a project's file is POST ./link.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ schemaReady: false, files: [] });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  try {
    return NextResponse.json(await loadTrackFileViews(auth.admin, auth.userId, id));
  } catch (err) {
    log.error('list failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not load the files' }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Song files need Supabase.' }, { status: 501 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  const { admin, userId } = auth;

  // Before migration 211 PostgREST answers an INSERT into the missing table with a bare 404;
  // a read reports it properly. Check first so nothing is stored for a row that cannot be written.
  const probe = await admin.from('track_files').select('id').eq('track_id', id).limit(1);
  if (probe.error && isMissingSchema(probe.error)) return NextResponse.json(TRACK_FILES_NOT_READY, { status: 503 });

  let label: string | undefined;
  let intake: IntakeResult;
  try {
    const intakeOptions = {
      requireDaw: true,
      newKey: (extension: string) => trackFileObjectKey(id, nanoid(16), extension),
      ownsRef: (ref: string) => !!trackFileKeyOf(ref, id, projectAssetBuckets()),
      foreignMessage: 'That upload does not belong to this song.',
    };
    if ((req.headers.get('content-type') ?? '').includes('multipart/form-data')) {
      const form = await req.formData().catch(() => null);
      const file = form?.get('file');
      if (!form || !(file instanceof File)) return NextResponse.json({ error: 'No file provided' }, { status: 400 });
      if (file.size > MAX_DIRECT_UPLOAD_BYTES) {
        return NextResponse.json({ error: 'Files over 4 MB upload directly to storage — request a presigned upload.' }, { status: 413 });
      }
      const rawLabel = form.get('label');
      label = typeof rawLabel === 'string' ? rawLabel.slice(0, 200) : undefined;
      intake = await intakeUploadedFile(file, intakeOptions);
    } else {
      const parsed = TrackFileRegisterBodySchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' }, { status: 400 });
      label = parsed.data.label;
      intake = await intakeRegisteredObject(parsed.data, intakeOptions);
    }
    if (!intake.ok) return NextResponse.json({ error: intake.error }, { status: intake.status });

    const { data: last } = await admin
      .from('track_files')
      .select('position')
      .eq('track_id', id)
      .eq('user_id', userId)
      .order('position', { ascending: false })
      .limit(1);
    const position = ((last as Array<{ position: number }> | null)?.[0]?.position ?? -1) + 1;
    const fileName = intake.fileName.split(/[\\/]/).pop()!.slice(0, 300);

    const { data, error } = await admin
      .from('track_files')
      .insert({
        user_id: userId,
        track_id: id,
        label: label?.trim() || defaultAssetLabel(fileName),
        file_name: fileName,
        url: intake.url,
        mime: intake.mime,
        size_bytes: intake.size,
        position,
      })
      .select(TRACK_FILE_COLUMNS)
      .single();
    if (error) {
      // The row was not written: the object it would have owned must not stay behind.
      await deleteProjectAssetObject(intake.url).catch(() => {});
      if (isMissingSchema(error)) return NextResponse.json(TRACK_FILES_NOT_READY, { status: 503 });
      throw error;
    }
    return NextResponse.json({ file: toTrackFileView(data as unknown as TrackFileRow) }, { status: 201 });
  } catch (err) {
    log.error('upload failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
