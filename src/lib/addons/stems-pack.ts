/**
 * The stems + MIDI pack: ONE zip of a beat's named stems, its chord MIDI and
 * a README, for the producer (track drawer / Add-ons) and for a buyer whose
 * licence includes stems (delivery page, `format=stems_pack`).
 *
 * Pure: which files go in, what they are called, what the README says. The
 * server half (stems-pack.server.ts) opens the files through the same storage
 * path as a single download, so no private URL ever leaves the server.
 */
import { chordsToMidiNotes, hasPlayableChords, writeMidiFile, type ChordSegmentInput } from '../audio/chord-midi';

export const STEM_PARTS = ['drums', 'bass', 'vocals', 'other'] as const;
export type StemPart = (typeof STEM_PARTS)[number];

const PART_LABEL: Record<StemPart, string> = { drums: 'Drums', bass: 'Bass', vocals: 'Vocals', other: 'Melody & FX' };

export interface StemsPackTrack {
  title: string | null;
  bpm: number | null;
  key: string | null;
  scale?: string | null;
  durationSeconds?: number | null;
  chords?: unknown;
  /** Stem references from the `stems` row, only when its status is done. */
  stems: Partial<Record<StemPart, string | null>>;
  /** The master, when the pack should carry it too. */
  master?: string | null;
}

export interface StemsPackOptions {
  includeMidi: boolean;
  includeMaster: boolean;
}

export type StemsPackEntry =
  | { kind: 'stem'; part: StemPart; name: string; source: string }
  | { kind: 'master'; name: string; source: string }
  | { kind: 'midi'; name: string; bytes: Uint8Array };

/** Safe on every OS, no control characters, bounded. */
export function safeBase(title: string | null | undefined): string {
  const base = (title ?? '')
    .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+|[\s.]+$/g, '')
    .slice(0, 100);
  return base || 'Beat';
}

/** "140 BPM · F minor" or "" when nothing is known. */
export function tempoKeyLabel(t: Pick<StemsPackTrack, 'bpm' | 'key' | 'scale'>): string {
  const parts: string[] = [];
  if (typeof t.bpm === 'number' && Number.isFinite(t.bpm) && t.bpm > 0) parts.push(`${Math.round(t.bpm)} BPM`);
  if (t.key) parts.push([t.key, t.scale].filter(Boolean).join(' '));
  return parts.join(' · ');
}

function extOf(ref: string): string {
  const m = ref.match(/\.(wav|mp3|flac|aiff|aif|m4a|ogg)(?:\?|$)/i);
  return (m?.[1] ?? 'wav').toLowerCase();
}

function validChords(raw: unknown): ChordSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((c): c is ChordSegmentInput =>
    !!c && typeof c === 'object' && typeof (c as ChordSegmentInput).chord === 'string' && Number.isFinite((c as ChordSegmentInput).time));
}

/** The pack's entries, in the order they go in the zip. */
export function stemsPackEntries(track: StemsPackTrack, opts: StemsPackOptions): StemsPackEntry[] {
  const base = safeBase(track.title);
  const tk = tempoKeyLabel(track);
  const suffix = tk ? ` (${tk.replace(' · ', ', ')})` : '';
  const out: StemsPackEntry[] = [];
  let n = 1;
  for (const part of STEM_PARTS) {
    const src = track.stems[part];
    if (typeof src !== 'string' || !src) continue;
    out.push({ kind: 'stem', part, source: src, name: `${String(n).padStart(2, '0')} ${base} - ${PART_LABEL[part]}${suffix}.${extOf(src)}` });
    n += 1;
  }
  if (opts.includeMaster && track.master) {
    out.push({ kind: 'master', source: track.master, name: `${base} - Full mix${suffix}.${extOf(track.master)}` });
  }
  const chords = validChords(track.chords);
  if (opts.includeMidi && hasPlayableChords(chords)) {
    const notes = chordsToMidiNotes(chords, { durationSeconds: track.durationSeconds ?? null, bpm: track.bpm });
    if (notes.length > 0) out.push({ kind: 'midi', name: `${base} - Chords${suffix}.mid`, bytes: writeMidiFile(notes, { bpm: track.bpm }) });
  }
  return out;
}

/** Does this beat have anything a stems pack could hold? */
export function hasStems(stems: StemsPackTrack['stems']): boolean {
  return STEM_PARTS.some((p) => typeof stems[p] === 'string' && !!stems[p]);
}

export function stemsPackZipName(title: string | null | undefined): string {
  return `${safeBase(title)} - Stems pack.zip`;
}

export function stemsPackReadme(track: StemsPackTrack, entries: readonly StemsPackEntry[], skipped: readonly string[] = []): string {
  const tk = tempoKeyLabel(track);
  const lines = [
    safeBase(track.title),
    tk ? tk : 'Tempo and key not set',
    '',
    'In this pack:',
    ...entries.map((e) => `  ${e.name}  —  ${e.kind === 'stem' ? `${PART_LABEL[e.part]} stem` : e.kind === 'master' ? 'Full mix' : 'Chord progression as MIDI, one chord per change, at the beat\'s tempo'}`),
    '',
    'Every stem starts at bar 1. Drop them all at 0:00 in your DAW at the tempo above and they line up.',
  ];
  if (!entries.some((e) => e.kind === 'midi')) lines.push('No chord MIDI: chords have not been detected for this beat yet.');
  if (skipped.length) lines.push('', `Left out (file unavailable): ${skipped.join(', ')}`);
  return lines.join('\n') + '\n';
}
