import { NextRequest, NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { TrackFilePatchBodySchema, TrackFileRegisterBodySchema } from '@/lib/contracts';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { MAX_DIRECT_UPLOAD_BYTES } from '@/lib/projects/assets';
import { intakeRegisteredObject, intakeUploadedFile, type IntakeResult } from '@/lib/projects/asset-intake';
import { deleteProjectAssetObject, projectAssetBuckets } from '@/lib/storage/project-assets';
import { TRACK_FILE_COLUMNS, toTrackFileView, trackFileKeyOf, trackFileObjectKey, type TrackFileRow } from '@/lib/tracks/track-files';
import { TRACK_FILES_NOT_READY, loadOwnedTrackFile, sweepTrackFileObjects } from '@/lib/tracks/track-files-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const log = createLogger('api.tracks.files.item');
type Ctx = { params: Promise<{ id: string; fileId: string }> };
const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 });

/** PATCH /api/tracks/[id]/files/[fileId] { label } — rename (a link keeps its own label; the project file is untouched). */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id, fileId } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Song files need Supabase.' }, { status: 501 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, TrackFilePatchBodySchema);
  if (!parsed.ok) return parsed.res;
  try {
    const { data, error } = await auth.admin
      .from('track_files')
      .update({ label: parsed.data.label, updated_at: new Date().toISOString() })
      .eq('id', fileId)
      .eq('track_id', id)
      .eq('user_id', auth.userId)
      .select(TRACK_FILE_COLUMNS)
      .maybeSingle();
    if (error) {
      if (isMissingSchema(error)) return NextResponse.json(TRACK_FILES_NOT_READY, { status: 503 });
      throw error;
    }
    if (!data) return notFound();
    return NextResponse.json({ file: toTrackFileView(data as unknown as TrackFileRow) });
  } catch (err) {
    log.error('rename failed', { id, fileId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not rename the file' }, { status: 500 });
  }
}

/**
 * PUT /api/tracks/[id]/files/[fileId] — replace an OWNED file's contents (same
 * two shapes as POST). The new object is stored and verified first, the row is
 * switched to it, and only then is the OLD object deleted, so a failed replace
 * never loses the file. A link is replaced in its project (409).
 */
export async function PUT(req: NextRequest, { params }: Ctx) {
  const { id, fileId } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Song files need Supabase.' }, { status: 501 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  const { admin, userId } = auth;

  try {
    const current = await loadOwnedTrackFile(admin, userId, id, fileId);
    if (!current) return notFound();
    if (current.project_asset_id || !current.url) {
      return NextResponse.json({ error: 'This file lives in a project. Replace it there.' }, { status: 409 });
    }

    const intakeOptions = {
      requireDaw: true,
      newKey: (extension: string) => trackFileObjectKey(id, nanoid(16), extension),
      ownsRef: (ref: string) => !!trackFileKeyOf(ref, id, projectAssetBuckets()) && ref !== current.url,
      foreignMessage: 'That upload does not belong to this song.',
    };
    let intake: IntakeResult;
    if ((req.headers.get('content-type') ?? '').includes('multipart/form-data')) {
      const form = await req.formData().catch(() => null);
      const file = form?.get('file');
      if (!form || !(file instanceof File)) return NextResponse.json({ error: 'No file provided' }, { status: 400 });
      if (file.size > MAX_DIRECT_UPLOAD_BYTES) {
        return NextResponse.json({ error: 'Files over 4 MB upload directly to storage — request a presigned upload.' }, { status: 413 });
      }
      intake = await intakeUploadedFile(file, intakeOptions);
    } else {
      const parsed = TrackFileRegisterBodySchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request body' }, { status: 400 });
      intake = await intakeRegisteredObject(parsed.data, intakeOptions);
    }
    if (!intake.ok) return NextResponse.json({ error: intake.error }, { status: intake.status });

    const { data, error } = await admin
      .from('track_files')
      .update({
        url: intake.url,
        file_name: intake.fileName.split(/[\\/]/).pop()!.slice(0, 300),
        mime: intake.mime,
        size_bytes: intake.size,
        updated_at: new Date().toISOString(),
      })
      .eq('id', fileId)
      .eq('track_id', id)
      .eq('user_id', userId)
      .eq('url', current.url) // compare-and-set: a concurrent replace leaves exactly one winner
      .select(TRACK_FILE_COLUMNS)
      .maybeSingle();
    if (error || !data) {
      // The row did not switch: the new object has no owner, so it must not stay behind.
      await deleteProjectAssetObject(intake.url).catch(() => {});
      if (error) {
        if (isMissingSchema(error)) return NextResponse.json(TRACK_FILES_NOT_READY, { status: 503 });
        throw error;
      }
      return NextResponse.json({ error: 'The file changed while it was being replaced. Try again.' }, { status: 409 });
    }
    // Switched: the old object is no longer referenced by anything.
    await sweepTrackFileObjects(id, [current.url]);
    return NextResponse.json({ file: toTrackFileView(data as unknown as TrackFileRow) });
  } catch (err) {
    log.error('replace failed', { id, fileId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not replace the file' }, { status: 500 });
  }
}

/**
 * DELETE /api/tracks/[id]/files/[fileId] — remove an owned file (row, then its
 * object) or unlink a project file (the row only; the project file and its
 * object are never touched).
 */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id, fileId } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Song files need Supabase.' }, { status: 501 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  try {
    const current = await loadOwnedTrackFile(auth.admin, auth.userId, id, fileId);
    if (!current) return notFound();
    const { error } = await auth.admin.from('track_files').delete().eq('id', fileId).eq('track_id', id).eq('user_id', auth.userId);
    if (error) throw error;
    if (current.url && !current.project_asset_id) await sweepTrackFileObjects(id, [current.url]);
    return NextResponse.json({ ok: true, unlinked: !!current.project_asset_id });
  } catch (err) {
    log.error('delete failed', { id, fileId, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not remove the file' }, { status: 500 });
  }
}
