import { describe, expect, it } from 'vitest';
import { hasStems, safeBase, stemsPackEntries, stemsPackReadme, stemsPackZipName, tempoKeyLabel, type StemsPackTrack } from './stems-pack';

const track: StemsPackTrack = {
  title: 'Night/Shift: "v2"',
  bpm: 140.2,
  key: 'F',
  scale: 'minor',
  durationSeconds: 16,
  chords: [{ time: 0, chord: 'Fm' }, { time: 4, chord: 'Db' }, { time: 8, chord: 'N' }, { time: 12, chord: 'Eb' }],
  stems: { vocals: 'r2://priv/s/v.wav', drums: 'r2://priv/s/d.wav', bass: null, other: 'r2://priv/s/o.flac' },
  master: 'r2://priv/m.wav',
};

describe('stems pack', () => {
  it('names stems in a fixed order, numbered, with tempo and key, keeping each file\'s own extension', () => {
    const e = stemsPackEntries(track, { includeMidi: false, includeMaster: false });
    expect(e.map((x) => x.name)).toEqual([
      '01 Night Shift v2 - Drums (140 BPM, F minor).wav',
      '02 Night Shift v2 - Vocals (140 BPM, F minor).wav',
      '03 Night Shift v2 - Melody & FX (140 BPM, F minor).flac',
    ]);
  });
  it('adds the chord MIDI as a real SMF and the full mix only when asked', () => {
    const e = stemsPackEntries(track, { includeMidi: true, includeMaster: true });
    const midi = e.find((x) => x.kind === 'midi');
    expect(midi && midi.kind === 'midi' && new TextDecoder().decode(midi.bytes.slice(0, 4))).toBe('MThd');
    expect(e.some((x) => x.kind === 'master')).toBe(true);
  });
  it('leaves the MIDI out when no chords were detected', () => {
    const e = stemsPackEntries({ ...track, chords: null }, { includeMidi: true, includeMaster: false });
    expect(e.some((x) => x.kind === 'midi')).toBe(false);
    expect(stemsPackReadme({ ...track, chords: null }, e)).toMatch(/No chord MIDI/);
  });
  it('ignores malformed chord rows instead of failing', () => {
    const e = stemsPackEntries({ ...track, chords: [{ time: 'x', chord: 3 }, null] }, { includeMidi: true, includeMaster: false });
    expect(e.some((x) => x.kind === 'midi')).toBe(false);
  });
  it('safe names and labels', () => {
    expect(safeBase('  ..  ')).toBe('Beat');
    expect(safeBase('a\u0000b')).toBe('a b');
    expect(stemsPackZipName(null)).toBe('Beat - Stems pack.zip');
    expect(tempoKeyLabel({ bpm: null, key: null })).toBe('');
    expect(hasStems({})).toBe(false);
    expect(hasStems({ bass: 'r2://x' })).toBe(true);
  });
  it('the README lists every file and what was left out', () => {
    const e = stemsPackEntries(track, { includeMidi: true, includeMaster: false });
    const r = stemsPackReadme(track, e, ['02 x.wav']);
    for (const x of e) expect(r).toContain(x.name);
    expect(r).toContain('Left out (file unavailable): 02 x.wav');
  });
});
