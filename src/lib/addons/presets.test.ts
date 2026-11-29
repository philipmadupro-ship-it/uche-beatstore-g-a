import { describe, expect, it } from 'vitest';
import {
  AddonPresetBodySchema, BUILTIN_PRESETS, DEVICE_PRESETS_KEY, PRESETS_PER_KIND_MAX, mergePresets, parsePreset,
  readDevicePresets, sameSettings, upsertDevicePreset, writeDevicePresets, type AddonPreset,
} from './presets';

const video = { aspect: '9:16', length_s: 30, look: 'exe', stage: 'nigredo' } as const;

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), raw: m };
}

describe('preset bodies', () => {
  it('accepts each kind with its own settings and refuses mixed or unknown ones', () => {
    expect(AddonPresetBodySchema.safeParse({ kind: 'video', name: 'Reels', settings: video }).success).toBe(true);
    expect(AddonPresetBodySchema.safeParse({ kind: 'promo', name: 'P', settings: { formats: ['post'], showPrice: true, showQr: false, tagline: '', accent: '#ffffff' } }).success).toBe(true);
    expect(AddonPresetBodySchema.safeParse({ kind: 'stems', name: 'S', settings: { includeMidi: true, includeMaster: false } }).success).toBe(true);
    expect(AddonPresetBodySchema.safeParse({ kind: 'video', name: 'X', settings: { includeMidi: true, includeMaster: false } }).success).toBe(false);
    expect(AddonPresetBodySchema.safeParse({ kind: 'video', name: 'X', settings: { ...video, length_s: 45 } }).success).toBe(false);
    expect(AddonPresetBodySchema.safeParse({ kind: 'video', name: 'X', settings: { ...video, extra: 1 } }).success).toBe(false);
    expect(AddonPresetBodySchema.safeParse({ kind: 'tag', name: 'X', settings: {} }).success).toBe(false);
    expect(AddonPresetBodySchema.safeParse({ kind: 'promo', name: 'P', settings: { formats: [], showPrice: true, showQr: false, tagline: '', accent: '#fff' } }).success).toBe(false);
  });
  it('refuses empty, long or control-character names', () => {
    expect(AddonPresetBodySchema.safeParse({ kind: 'video', name: '   ', settings: video }).success).toBe(false);
    expect(AddonPresetBodySchema.safeParse({ kind: 'video', name: 'x'.repeat(41), settings: video }).success).toBe(false);
    expect(AddonPresetBodySchema.safeParse({ kind: 'video', name: 'a\u0007b', settings: video }).success).toBe(false);
  });
  it('every built-in preset is valid', () => {
    for (const p of BUILTIN_PRESETS) expect(parsePreset(p, 'builtin')).not.toBeNull();
  });
});

describe('mergePresets', () => {
  const at = (iso: string) => iso;
  const acc: AddonPreset = { id: 'a1', source: 'account', updatedAt: at('2026-11-02T00:00:00Z'), kind: 'video', name: 'Reels', settings: video };
  const dev: AddonPreset = { id: 'd1', source: 'device', updatedAt: at('2026-11-03T00:00:00Z'), kind: 'video', name: 'reels ', settings: { ...video, look: 'lab' } };
  const dev2: AddonPreset = { id: 'd2', source: 'device', updatedAt: at('2026-11-04T00:00:00Z'), kind: 'video', name: 'Night', settings: video };
  it('built-ins first, then own newest first; an account preset wins over a device one of the same name', () => {
    const list = mergePresets('video', [acc], [dev, dev2]);
    const own = list.filter((p) => p.source !== 'builtin');
    expect(own.map((p) => p.id)).toEqual(['d2', 'a1']);
    expect(list.slice(0, 3).every((p) => p.source === 'builtin')).toBe(true);
  });
  it('keeps kinds apart', () => {
    expect(mergePresets('stems', [acc], [dev]).every((p) => p.kind === 'stems')).toBe(true);
  });
});

describe('device presets', () => {
  it('round-trips through storage and ignores junk', () => {
    const s = memory();
    const list = upsertDevicePreset([], { kind: 'video', name: 'Reels', settings: video }, new Date('2026-11-29T00:00:00Z'), 'device:1');
    writeDevicePresets(s, list);
    expect(readDevicePresets(s)).toEqual(list);
    s.setItem(DEVICE_PRESETS_KEY, '{broken');
    expect(readDevicePresets(s)).toEqual([]);
    s.setItem(DEVICE_PRESETS_KEY, JSON.stringify([{ id: 'x', kind: 'video', name: 'bad', settings: {} }]));
    expect(readDevicePresets(s)).toEqual([]);
    expect(readDevicePresets(null)).toEqual([]);
  });
  it('saving under an existing name replaces it; the list per kind is capped', () => {
    let list = upsertDevicePreset([], { kind: 'video', name: 'Reels', settings: video }, new Date(1), 'device:1');
    list = upsertDevicePreset(list, { kind: 'video', name: 'REELS', settings: { ...video, stage: 'albedo' } }, new Date(2), 'device:2');
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 'device:2', name: 'REELS' });
    for (let i = 0; i < PRESETS_PER_KIND_MAX + 3; i++) list = upsertDevicePreset(list, { kind: 'video', name: `P${i}`, settings: video }, new Date(10 + i), `d:${i}`);
    expect(list.filter((p) => p.kind === 'video').length).toBeLessThanOrEqual(PRESETS_PER_KIND_MAX);
  });
});

describe('sameSettings', () => {
  it('ignores key order', () => {
    expect(sameSettings({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 })).toBe(true);
    expect(sameSettings({ a: 1 }, { a: 2 })).toBe(false);
  });
});
