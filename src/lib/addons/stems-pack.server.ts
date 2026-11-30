/**
 * Build the stems pack as a streamed zip. Files are read through
 * `streamAudioSource` (the single-download path), never a public URL.
 */
import { NextRequest } from 'next/server';
import type { AdminClient } from '@/lib/auth/ownership';
import { streamAudioSource } from '@/lib/audio/stream-source';
import { zipStream, type ZipEntrySource } from '@/lib/tracks/zip-stream';
import { createLogger } from '@/lib/log';
import { STEM_PARTS, stemsPackEntries, stemsPackReadme, stemsPackZipName, type StemPart, type StemsPackOptions, type StemsPackTrack } from './stems-pack';

const log = createLogger('addons.stems-pack');

/** Read the beat + its finished stems. Null when the track is not there. */
export async function loadStemsPackTrack(admin: AdminClient, trackId: string, ownerId?: string): Promise<StemsPackTrack | null> {
  let q = admin.from('tracks').select('id, title, bpm, key, scale, duration_seconds, chords, audio_url, wav_url').eq('id', trackId);
  if (ownerId) q = q.eq('user_id', ownerId);
  const { data: t } = await q.maybeSingle();
  if (!t) return null;
  const row = t as Record<string, unknown>;
  const stems: Partial<Record<StemPart, string | null>> = {};
  const { data: s } = await admin.from('stems').select('status, vocals_url, drums_url, bass_url, other_url').eq('track_id', trackId).eq('status', 'done').maybeSingle();
  if (s) for (const p of STEM_PARTS) stems[p] = ((s as Record<string, unknown>)[`${p}_url`] as string | null) ?? null;
  return {
    title: (row.title as string | null) ?? null,
    bpm: (row.bpm as number | null) ?? null,
    key: (row.key as string | null) ?? null,
    scale: (row.scale as string | null) ?? null,
    durationSeconds: (row.duration_seconds as number | null) ?? null,
    chords: row.chords,
    stems,
    master: ((row.wav_url as string | null) || (row.audio_url as string | null)) ?? null,
  };
}

export function stemsPackResponse(req: NextRequest, track: StemsPackTrack, opts: StemsPackOptions): Response {
  const entries = stemsPackEntries(track, opts);
  const plain = new NextRequest(req.url);
  const skipped: string[] = [];
  const files: ZipEntrySource[] = entries.map((e) => ({
    name: e.name,
    open: e.kind === 'midi'
      ? async () => e.bytes
      : async () => {
          const res = await streamAudioSource(plain, e.source, e.name);
          return res.ok && res.body ? res.body : null;
        },
  }));
  files.push({ name: 'README.txt', exempt: true, open: async () => new TextEncoder().encode(stemsPackReadme(track, entries, skipped)) });
  const body = zipStream(files, { onSkip: (name, reason) => { skipped.push(name); log.warn('stems pack entry skipped', { name, reason }); } });
  const filename = stemsPackZipName(track.title);
  return new Response(body, {
    headers: {
      'content-type': 'application/zip',
      'content-disposition': `attachment; filename="${filename.replace(/[\r\n"\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}
