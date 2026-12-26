'use client';

/**
 * Stems + MIDI pack for one beat: one zip of its named stems, the chord MIDI
 * and a README. The zip is built on the server from the private files
 * (`/api/tracks/[id]/stems-pack`); buyers whose licence includes stems get the
 * same pack on their delivery page. File naming lives in lib/addons/stems-pack.
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Download } from '@/lib/ui/silverline';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/layout/PageHeader';
import { PresetBar } from '@/components/addons/PresetBar';
import { ToggleChip } from '@/components/addons/Segmented';
import type { StemsPresetSettings } from '@/lib/addons/presets';
import { stemsPackEntries, tempoKeyLabel, type StemsPackTrack } from '@/lib/addons/stems-pack';

interface TrackRow {
  id: string; title: string | null; bpm: number | null; key: string | null; scale: string | null;
  duration_seconds: number | null; chords?: unknown;
}

type StemFiles = Partial<Record<'vocals' | 'drums' | 'bass' | 'other', string | null>>;

export function StemsPackPage({ trackId }: { trackId: string }) {
  const [track, setTrack] = useState<TrackRow | null>(null);
  const [stems, setStems] = useState<StemFiles>({});
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<StemsPresetSettings>({ includeMidi: true, includeMaster: false });

  useEffect(() => {
    let live = true;
    fetch(`/api/tracks/${trackId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status === 404 ? 'Beat not found' : 'Could not load the beat'))))
      .then((t: TrackRow) => live && setTrack(t))
      .catch((e: Error) => live && setError(e.message));
    fetch(`/api/stems?track_id=${trackId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { job?: { stems?: StemFiles | null } } | null) => live && setStems(j?.job?.stems ?? {}))
      .catch(() => undefined);
    return () => { live = false; };
  }, [trackId]);

  if (error) return <div className="mx-auto max-w-4xl px-6 py-8 text-sm text-white/60">{error}. <Link href="/library" className="underline">Back to the library</Link></div>;

  // What the pack will hold, named exactly as the server names it.
  const preview: StemsPackTrack | null = track && {
    title: track.title, bpm: track.bpm, key: track.key, scale: track.scale,
    durationSeconds: track.duration_seconds, chords: track.chords,
    stems: Object.fromEntries(Object.entries(stems).map(([k, v]) => [k, v ? `${k}.wav` : null])),
    master: settings.includeMaster ? 'master.wav' : null,
  };
  const entries = preview ? stemsPackEntries(preview, settings) : [];
  const hasStemFiles = entries.some((e) => e.kind === 'stem');
  const href = `/api/tracks/${trackId}/stems-pack?midi=${settings.includeMidi ? '1' : '0'}&master=${settings.includeMaster ? '1' : '0'}`;

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-6 py-8">
      <PageHeader
        title="Stems pack"
        description={track ? `${track.title ?? 'This beat'}${tempoKeyLabel(track) ? ` · ${tempoKeyLabel(track)}` : ''}. Named stems and the chord MIDI in one zip. Buyers whose licence includes stems get the same pack.` : 'Loading the beat…'}
        actions={hasStemFiles
          ? <a href={href} download><Button variant="primary" size="sm" leadingIcon={<Download size={13} aria-hidden />}>Download pack</Button></a>
          : undefined}
      />

      <section className="grid gap-6 rounded-xl border border-white/10 bg-[#0D0D0A] p-5 md:grid-cols-2">
        <PresetBar kind="stems" settings={settings} onApply={setSettings} />
        <div>
          <p className="mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">Include</p>
          <div className="flex flex-wrap gap-1.5">
            <ToggleChip label="Chord MIDI" checked={settings.includeMidi} onChange={(includeMidi) => setSettings((s) => ({ ...s, includeMidi }))} />
            <ToggleChip label="Full mix" checked={settings.includeMaster} onChange={(includeMaster) => setSettings((s) => ({ ...s, includeMaster }))} />
          </div>
        </div>
      </section>

      {track && (
        <section className="space-y-2">
          <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">In the zip</h2>
          {!hasStemFiles ? (
            <p className="rounded-xl border border-white/10 px-4 py-4 text-sm text-white/60">
              This beat has no stems yet. Open it in the <Link href={`/library?track=${trackId}`} className="underline">library</Link> and separate its stems first.
            </p>
          ) : (
            <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/10">
              {entries.map((e) => (
                <li key={e.name} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="flex-1 truncate text-white/80">{e.name}</span>
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">{e.kind === 'midi' ? 'MIDI' : e.kind === 'master' ? 'Mix' : 'Stem'}</span>
                </li>
              ))}
              <li className="flex items-center gap-3 px-4 py-2.5 text-sm"><span className="flex-1 text-white/60">README.txt</span></li>
            </ul>
          )}
          {hasStemFiles && settings.includeMidi && !entries.some((e) => e.kind === 'midi') && (
            <p className="text-[11px] text-white/40">No chord MIDI yet: run Detect chords on this beat in the library and it will be added.</p>
          )}
        </section>
      )}
    </div>
  );
}
