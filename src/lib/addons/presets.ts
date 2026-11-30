/**
 * Add-on presets: the producer's own saved settings, per add-on kind.
 *
 * One shape for every kind (`{ id, kind, name, settings }`), validated here so
 * the route, the local copy and the panels agree. Presets live on the
 * account (mig 209, `addon_presets`) once that migration is applied, and in
 * this browser (localStorage) until then; `mergePresets` puts the two lists
 * together so a preset saved before the migration is not lost after it.
 */
import { z } from 'zod';
import { VISUALIZER_ASPECTS, VISUALIZER_LOOKS, VISUALIZER_STAGES } from '../visualizers/rules';
import { PublishPresetSettingsSchema, type PublishPresetSettings } from '../publishing/contracts';
import { DEFAULT_DESCRIPTION_TEMPLATE, DEFAULT_TITLE_TEMPLATE } from '../publishing/metadata';

export const PRESET_KINDS = ['video', 'promo', 'stems', 'publish'] as const;
export type PresetKind = (typeof PRESET_KINDS)[number];

export const PRESET_NAME_MAX = 40;
/** Per kind, per producer. */
export const PRESETS_PER_KIND_MAX = 30;

export const VideoPresetSettingsSchema = z.object({
  aspect: z.enum(VISUALIZER_ASPECTS),
  length_s: z.union([z.literal(15), z.literal(30), z.literal(60)]),
  look: z.enum(VISUALIZER_LOOKS),
  stage: z.enum(VISUALIZER_STAGES),
}).strict();
export type VideoPresetSettings = z.infer<typeof VideoPresetSettingsSchema>;

export const PROMO_FORMATS = ['post', 'story', 'thumbnail'] as const;
export type PromoFormat = (typeof PROMO_FORMATS)[number];

export const PromoPresetSettingsSchema = z.object({
  formats: z.array(z.enum(PROMO_FORMATS)).min(1).max(PROMO_FORMATS.length),
  showPrice: z.boolean(),
  showQr: z.boolean(),
  /** A short line under the title, e.g. "Prod. U2C". Empty = none. */
  tagline: z.string().max(40),
  /** Colour of the accent rule and the price, #rrggbb. */
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
}).strict();
export type PromoPresetSettings = z.infer<typeof PromoPresetSettingsSchema>;

export const StemsPresetSettingsSchema = z.object({
  includeMidi: z.boolean(),
  includeMaster: z.boolean(),
}).strict();
export type StemsPresetSettings = z.infer<typeof StemsPresetSettingsSchema>;

export { PublishPresetSettingsSchema, type PublishPresetSettings };

export type PresetSettings<K extends PresetKind> =
  K extends 'video' ? VideoPresetSettings
    : K extends 'promo' ? PromoPresetSettings
      : K extends 'publish' ? PublishPresetSettings
        : StemsPresetSettings;

const NAME = z.string().trim().min(1).max(PRESET_NAME_MAX).refine((s) => !/[\u0000-\u001f\u007f]/.test(s), 'no control characters');

export const AddonPresetBodySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('video'), name: NAME, settings: VideoPresetSettingsSchema }).strict(),
  z.object({ kind: z.literal('promo'), name: NAME, settings: PromoPresetSettingsSchema }).strict(),
  z.object({ kind: z.literal('stems'), name: NAME, settings: StemsPresetSettingsSchema }).strict(),
  // Publish templates (YouTube publisher). Stored on the account once mig 211 widens the kind CHECK.
  z.object({ kind: z.literal('publish'), name: NAME, settings: PublishPresetSettingsSchema }).strict(),
]);
export type AddonPresetBody = z.infer<typeof AddonPresetBodySchema>;

export type AddonPreset = AddonPresetBody & {
  id: string;
  /** `account` = stored on the server, `device` = this browser only, `builtin` = shipped. */
  source: 'account' | 'device' | 'builtin';
  updatedAt: string;
};

export const BUILTIN_PRESETS: AddonPreset[] = [
  { id: 'builtin:video-reel', source: 'builtin', updatedAt: '2026-11-29T00:00:00Z', kind: 'video', name: 'Reel 30s', settings: { aspect: '9:16', length_s: 30, look: 'exe', stage: 'nigredo' } },
  { id: 'builtin:video-youtube', source: 'builtin', updatedAt: '2026-11-29T00:00:00Z', kind: 'video', name: 'YouTube 60s', settings: { aspect: '16:9', length_s: 60, look: 'player', stage: 'rubedo' } },
  { id: 'builtin:video-teaser', source: 'builtin', updatedAt: '2026-11-29T00:00:00Z', kind: 'video', name: 'Teaser 15s', settings: { aspect: '9:16', length_s: 15, look: 'lab', stage: 'citrinitas' } },
  { id: 'builtin:promo-all', source: 'builtin', updatedAt: '2026-11-29T00:00:00Z', kind: 'promo', name: 'Full pack', settings: { formats: ['post', 'story', 'thumbnail'], showPrice: true, showQr: true, tagline: '', accent: '#c8a47a' } },
  { id: 'builtin:publish-store', source: 'builtin', updatedAt: '2026-11-29T00:00:00Z', kind: 'publish', name: 'Store copy', settings: { titleTemplate: DEFAULT_TITLE_TEMPLATE, descriptionTemplate: DEFAULT_DESCRIPTION_TEMPLATE, privacy: 'unlisted' } },
  { id: 'builtin:publish-type-beat', source: 'builtin', updatedAt: '2026-11-29T00:00:00Z', kind: 'publish', name: 'Type beat', settings: { titleTemplate: '[[{genre} Type Beat - ]]"{title}"[[ | {bpm} BPM]]', descriptionTemplate: DEFAULT_DESCRIPTION_TEMPLATE, privacy: 'public' } },
  { id: 'builtin:stems-full', source: 'builtin', updatedAt: '2026-11-29T00:00:00Z', kind: 'stems', name: 'Stems + MIDI', settings: { includeMidi: true, includeMaster: false } },
];

/** Parse a stored or received preset; null for anything that is not one. */
export function parsePreset(raw: unknown, source: AddonPreset['source']): AddonPreset | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const body = AddonPresetBodySchema.safeParse({ kind: r.kind, name: r.name, settings: r.settings });
  if (!body.success || typeof r.id !== 'string' || r.id.length === 0 || r.id.length > 80) return null;
  const updatedAt = typeof r.updatedAt === 'string' ? r.updatedAt : typeof r.updated_at === 'string' ? r.updated_at : new Date(0).toISOString();
  return { ...body.data, id: r.id, source, updatedAt };
}

/**
 * One list per kind: built-ins first, then the producer's own, newest first.
 * An account preset and a device preset with the same name are one preset:
 * the account copy wins (it is the one every browser sees).
 */
export function mergePresets<K extends PresetKind>(
  kind: K,
  account: readonly AddonPreset[],
  device: readonly AddonPreset[],
): Array<AddonPreset & { kind: K }> {
  const own = new Map<string, AddonPreset>();
  for (const p of [...device, ...account]) if (p.kind === kind) own.set(p.name.trim().toLowerCase(), p);
  const sorted = [...own.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return [...BUILTIN_PRESETS.filter((p) => p.kind === kind), ...sorted] as Array<AddonPreset & { kind: K }>;
}

/** Same settings? Used to show which preset the current form matches. */
export function sameSettings(a: unknown, b: unknown): boolean {
  return stable(a) === stable(b);
}
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

// ── This browser's copy ─────────────────────────────────────────────────

export const DEVICE_PRESETS_KEY = 'antigravity-addon-presets';

interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }

export function readDevicePresets(storage: StorageLike | null | undefined): AddonPreset[] {
  if (!storage) return [];
  try {
    const raw = JSON.parse(storage.getItem(DEVICE_PRESETS_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.map((r) => parsePreset(r, 'device')).filter((p): p is AddonPreset => p !== null) : [];
  } catch {
    return [];
  }
}

export function writeDevicePresets(storage: StorageLike | null | undefined, presets: readonly AddonPreset[]): void {
  if (!storage) return;
  try {
    storage.setItem(DEVICE_PRESETS_KEY, JSON.stringify(presets.filter((p) => p.source === 'device')));
  } catch {
    /* quota or private mode: the preset lives for this page only */
  }
}

/** Add or replace (by name, case-insensitively) a device preset. */
export function upsertDevicePreset(list: readonly AddonPreset[], body: AddonPresetBody, now: Date, id: string): AddonPreset[] {
  const key = body.name.trim().toLowerCase();
  const rest = list.filter((p) => !(p.kind === body.kind && p.name.trim().toLowerCase() === key));
  const kept = rest.filter((p) => p.kind === body.kind).length >= PRESETS_PER_KIND_MAX ? rest.slice(1) : rest;
  return [...kept, { ...body, name: body.name.trim(), id, source: 'device', updatedAt: now.toISOString() } as AddonPreset];
}
