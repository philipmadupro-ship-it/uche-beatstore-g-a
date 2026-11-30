import { NextRequest, NextResponse, after } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { PluginBeatRegisterBodySchema } from '@/lib/contracts';
import { parseClientAnalysis } from '@/lib/contracts/client-analysis';
import { mergeFeatures } from '@/lib/audio/merge';
import { parseTitleMetadata } from '@/lib/upload/title-metadata';
import { nextVersionLabel } from '@/lib/naming';
import { enqueueUploadProcessingJob, processUploadProcessingJobById } from '@/lib/upload/processing';
import { deleteStoredObject } from '@/lib/storage/upload';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { requirePluginToken } from '@/lib/plugin/auth';
import { audioExt, cleanTitle, pluginBeatKey } from '@/lib/plugin/beats';
import { beatRefForKey, checkStoredBeat } from '@/lib/plugin/beat-storage';
import { appOrigin } from '@/lib/plugin/origin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const log = createLogger('api.plugin.beats');

/**
 * POST /api/plugin/beats { upload_id, file_name, title?, analysis?, replace_track_id? }
 *   → 201 { track: { id, title, store_listed }, version?, links: { library, visualizer, video_api } }
 *
 * Registers a beat the plugin uploaded after presign. A new beat becomes a
 * DRAFT track (never listed: pricing and licences are set on the dashboard);
 * `replace_track_id` makes it the new version of one of the producer's own
 * tracks, keeping the old audio in its version history, exactly like the
 * dashboard's "upload new version". `analysis` carries what the DAW knows for
 * certain (project tempo, key), validated per field like a browser's.
 * Background processing (preview, waveform, bands) is the same job the
 * dashboard upload queues.
 */
export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Needs Supabase.' }, { status: 501 });
  const auth = await requirePluginToken(req);
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, PluginBeatRegisterBodySchema);
  if (!parsed.ok) return parsed.res;
  const body = parsed.data;
  const ext = audioExt(body.file_name);
  if (!ext) return NextResponse.json({ error: 'Unsupported file.' }, { status: 415 });

  const key = pluginBeatKey(auth.userId, body.upload_id, ext);
  const audioUrl = beatRefForKey(key);
  const discard = () => deleteStoredObject(audioUrl).catch(() => undefined);

  const stored = await checkStoredBeat(audioUrl);
  if (!stored.ok) {
    return stored.reason === 'missing'
      ? NextResponse.json({ error: 'The upload was not found. Upload the file first.' }, { status: 404 })
      : NextResponse.json({ error: `That file is not audio (detected: ${stored.format ?? 'unknown'}).` }, { status: 415 });
  }

  // One upload registers once.
  const dupe = await auth.admin.from('tracks').select('id').eq('audio_url', audioUrl).limit(1);
  if ((dupe.data ?? []).length > 0) return NextResponse.json({ error: 'That upload is already registered.' }, { status: 409 });

  const title = cleanTitle(body.title);
  const titleMeta = parseTitleMetadata(title ? `${title}.${ext}` : body.file_name);
  const analysis = parseClientAnalysis(body.analysis ?? null);
  if (analysis.rejected.length) log.warn('dropped invalid plugin analysis fields', { rejected: analysis.rejected });
  const merged = mergeFeatures({ title: titleMeta, client: analysis.analysis, server: null, audd: null });
  const trackData = {
    title: titleMeta.title,
    type: 'instrumental',
    audio_url: audioUrl,
    preview_url: null,
    peaks_url: null,
    ...merged,
    stems_status: 'none' as const,
  };

  let track: Record<string, unknown> | null = null;
  let version: string | null = null;
  try {
    if (body.replace_track_id) {
      const { data, error } = await auth.admin.from('tracks').select('*').eq('id', body.replace_track_id).maybeSingle();
      const existing = data as (Record<string, unknown> & { user_id?: string | null; org_id?: string | null }) | null;
      if (error) throw new Error(error.message);
      if (!existing || existing.org_id) { await discard(); return NextResponse.json({ error: 'Track not found' }, { status: 404 }); }
      if (existing.user_id !== auth.userId) { await discard(); return NextResponse.json({ error: 'Forbidden' }, { status: 403 }); }

      const { data: vs } = await auth.admin.from('track_versions').select('version_number').eq('track_id', body.replace_track_id);
      const { number, label } = nextVersionLabel((vs ?? []) as Array<{ version_number: number }>);
      const saved = await auth.admin.from('track_versions').insert({
        track_id: body.replace_track_id,
        version_number: number,
        version_label: label,
        audio_url: existing.audio_url,
        preview_url: existing.preview_url,
        duration_seconds: existing.duration_seconds,
        bpm: existing.bpm,
        key: existing.key,
        scale: existing.scale,
        loudness: existing.loudness,
        energy: existing.energy,
        danceability: existing.danceability,
        valence: existing.valence,
        acousticness: existing.acousticness,
        notes: existing.notes,
        created_by: auth.userId,
      });
      if (saved.error) throw new Error(`Could not keep the previous version: ${saved.error.message}`);
      version = label;
      // The title stays the one on the store: a bounce named "Beat v7" must not rename a listed beat.
      const { title: _ignored, ...update } = trackData;
      void _ignored;
      const upd = await auth.admin.from('tracks').update(update).eq('id', body.replace_track_id).select('id, title, store_listed').single();
      if (upd.error) throw new Error(upd.error.message);
      track = upd.data as Record<string, unknown>;
    } else {
      const ins = await auth.admin.from('tracks').insert({ user_id: auth.userId, ...trackData }).select('id, title, store_listed').single();
      if (ins.error) throw new Error(ins.error.message);
      track = ins.data as Record<string, unknown>;
    }
  } catch (err) {
    log.error('register failed', { error: errorMessage(err) });
    await discard();
    return NextResponse.json({ error: 'Could not save the beat' }, { status: 500 });
  }

  const trackId = String(track!.id);
  try {
    const jobId = await enqueueUploadProcessingJob({
      trackId,
      userId: auth.userId,
      audioUrl,
      fileName: body.file_name,
      clientAnalysis: analysis.analysis,
    });
    if (jobId) {
      after(async () => {
        try { await processUploadProcessingJobById(jobId); } catch (err) {
          log.warn('immediate processing failed; cron will retry', { error: errorMessage(err) });
        }
      });
    }
  } catch (err) {
    // The beat is saved; the daily cron's backfill picks up a missing preview.
    log.warn('processing enqueue failed', { error: errorMessage(err) });
  }

  const origin = appOrigin(req);
  return NextResponse.json(
    {
      track,
      version,
      links: {
        library: `${origin}/library?track=${trackId}`,
        visualizer: `${origin}/visualizer/${trackId}`,
        video_api: `/api/tracks/${trackId}/visualizer`,
      },
    },
    { status: 201 },
  );
}
