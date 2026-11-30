/**
 * The producer's CRM vocabulary: the stages a contact moves through
 * (`contacts.crm_status`) and the roles a contact can hold
 * (`contacts.category` / `secondary_category`).
 *
 * The built-in values live HERE, in code, and stay stable: derived logic
 * (kind.ts 'prospect', relationship.ts cold/archived, link-buyer 'customer',
 * the store routes, ROLE_SENDS, the portal audience, Label OS and the SQL
 * lists) switches on those keys. A producer's own rows (`crm_taxonomy`,
 * mig 212) only ever
 *   - OVERRIDE a built-in key: label, colour, order, hidden, or
 *   - ADD a custom key, which derived logic treats as neutral (a stage) or as
 *     the group the producer filed it under (a role).
 * The same shape as `tag_colors`: code owns the defaults, the table owns the
 * taste. Pure and tested; components and routes only call it.
 */
import { CONTACT_CATEGORIES, ROLE_GROUPS, groupOfCategory, type RoleGroup } from '@/lib/contacts/roles';

export type TaxonomyKind = 'stage' | 'role';

/** One stored row of `crm_taxonomy`. Null fields mean "the built-in's own value". */
export interface TaxonomyRow {
  kind: TaxonomyKind;
  key: string;
  label: string | null;
  color: string | null;
  position: number | null;
  hidden: boolean;
  role_group: RoleGroup | null;
}

export interface TaxonomyEntry {
  key: string;
  label: string;
  /** Palette id (see PALETTE), or null for a role / an uncoloured value. */
  color: string | null;
  hidden: boolean;
  builtin: boolean;
  /** Roles only. */
  group: RoleGroup | null;
}

/** What a new custom key must look like. Built-ins and anything already stored are exempt (`keyAccepted`). */
export const TAXONOMY_KEY_RE = /^[a-z0-9][a-z0-9_&-]{0,39}$/;
export const TAXONOMY_LABEL_MAX = 40;
/** Per owner, per kind, counting built-in overrides. */
export const TAXONOMY_ROW_CAP = 40;

/** The colours the app already uses for state; a stage picks one of these ids, never a free colour. */
export const PALETTE = {
  blue: { label: 'Blue', css: '#7aa8e8' },
  mint: { label: 'Mint', css: '#6DC6A4' },
  white: { label: 'White', css: 'rgba(255,255,255,0.9)' },
  tan: { label: 'Tan', css: '#D4BFA0' },
  gold: { label: 'Gold', css: '#c8a84b' },
  orange: { label: 'Orange', css: '#e8a86a' },
  muted: { label: 'Muted', css: 'rgba(255,255,255,0.6)' },
  faint: { label: 'Faint', css: 'rgba(255,255,255,0.4)' },
} as const;
export type PaletteId = keyof typeof PALETTE;
export const PALETTE_IDS = Object.keys(PALETTE) as PaletteId[];

export function isPaletteId(v: unknown): v is PaletteId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(PALETTE, v);
}

/** CSS colour for a palette id; unknown or null falls back to `muted`. */
export function paletteCss(id: string | null | undefined): string {
  return isPaletteId(id) ? PALETTE[id].css : PALETTE.muted.css;
}

// ── Built-in defaults ──────────────────────────────────────────────────────

export const BUILTIN_STAGES: ReadonlyArray<{ key: string; label: string; color: PaletteId }> = [
  { key: 'prospect', label: 'Prospect', color: 'blue' },
  { key: 'active', label: 'Active', color: 'mint' },
  { key: 'engaged', label: 'Engaged', color: 'white' },
  // The one stage that means money changed hands.
  { key: 'customer', label: 'Customer', color: 'tan' },
  { key: 'cold', label: 'Cold', color: 'muted' },
  { key: 'archived', label: 'Archived', color: 'faint' },
];

/** Stages that PARK a contact: they sort below the pipeline and relationship.ts reads them. */
const PARKED = ['archived', 'cold'];

/** "Rapper" from "rapper", "A&R" from "a&r", "DJ" from "dj". Humanises a key with no stored label. */
export function humanizeKey(key: string | null | undefined): string {
  const k = (key ?? '').trim();
  if (!k) return '';
  const lower = k.toLowerCase();
  if (lower === 'a&r' || lower === 'ar') return 'A&R';
  if (lower === 'dj') return 'DJ';
  const spaced = lower.replace(/[_-]+/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function builtinRoles(): Array<{ key: string; label: string; group: RoleGroup }> {
  return CONTACT_CATEGORIES.map((key) => ({
    key, label: humanizeKey(key), group: groupOfCategory(key) ?? 'other',
  }));
}

const BUILTIN_KEYS: Record<TaxonomyKind, ReadonlySet<string>> = {
  stage: new Set(BUILTIN_STAGES.map((s) => s.key)),
  role: new Set(CONTACT_CATEGORIES as readonly string[]),
};

export function isBuiltinKey(kind: TaxonomyKind, key: string): boolean {
  return BUILTIN_KEYS[kind].has(key);
}

// ── Merge ──────────────────────────────────────────────────────────────────

/**
 * The ordered list for one kind: built-ins with the producer's overrides
 * applied, then their custom values. Order is `position` (ties and
 * unpositioned values keep default order, customs last), so an untouched
 * account gets exactly the old hardcoded list in the old order.
 * Hidden values stay IN the list (flagged); `visibleEntries` drops them.
 */
export function buildTaxonomy(kind: TaxonomyKind, rows: readonly TaxonomyRow[] = []): TaxonomyEntry[] {
  const mine = rows.filter((r) => r.kind === kind);
  const byKey = new Map(mine.map((r) => [r.key, r]));
  const defaults: Array<{ key: string; label: string; color: string | null; group: RoleGroup | null }> =
    kind === 'stage'
      ? BUILTIN_STAGES.map((s) => ({ key: s.key, label: s.label, color: s.color, group: null }))
      : builtinRoles().map((r) => ({ key: r.key, label: r.label, color: null, group: r.group }));

  type Work = TaxonomyEntry & { sort: number; tie: number };
  const out: Work[] = defaults.map((d, i) => {
    const o = byKey.get(d.key);
    return {
      key: d.key,
      label: o?.label?.trim() || d.label,
      color: o?.color && isPaletteId(o.color) ? o.color : d.color,
      hidden: o?.hidden ?? false,
      builtin: true,
      group: kind === 'role' ? (o?.role_group ?? d.group) : null,
      sort: o?.position ?? i * 10,
      tie: i,
    };
  });
  let extra = defaults.length;
  for (const r of mine) {
    if (BUILTIN_KEYS[kind].has(r.key)) continue;
    out.push({
      key: r.key,
      label: r.label?.trim() || humanizeKey(r.key),
      color: r.color && isPaletteId(r.color) ? r.color : null,
      hidden: r.hidden,
      builtin: false,
      group: kind === 'role' ? (r.role_group ?? 'other') : null,
      sort: r.position ?? extra * 10,
      tie: extra,
    });
    extra += 1;
  }
  return out
    .sort((a, b) => a.sort - b.sort || a.tie - b.tie)
    .map(({ sort: _s, tie: _t, ...e }) => e);
}

export function visibleEntries(entries: readonly TaxonomyEntry[]): TaxonomyEntry[] {
  return entries.filter((e) => !e.hidden);
}

/**
 * What a picker offers: the visible values, plus the contact's CURRENT value
 * when it is hidden or no longer in the list, so an existing contact never
 * shows a blank control and re-saving it is possible.
 */
export function optionsFor(entries: readonly TaxonomyEntry[], current?: string | null): TaxonomyEntry[] {
  const vis = visibleEntries(entries);
  const cur = (current ?? '').trim();
  if (!cur || vis.some((e) => e.key === cur)) return vis;
  const hit = entries.find((e) => e.key === cur);
  return [...vis, hit ?? { key: cur, label: humanizeKey(cur), color: null, hidden: true, builtin: false, group: null }];
}

/** Display label; an unknown stored key is humanised, never dropped. */
export function labelFor(entries: readonly TaxonomyEntry[], key: string | null | undefined): string {
  const k = (key ?? '').trim();
  if (!k) return '';
  return entries.find((e) => e.key === k)?.label ?? humanizeKey(k);
}

export function entryFor(entries: readonly TaxonomyEntry[], key: string | null | undefined): TaxonomyEntry | null {
  const k = (key ?? '').trim();
  return k ? entries.find((e) => e.key === k) ?? null : null;
}

/**
 * The 'stage' sort rank, higher = further along. Keeps the old order for the
 * built-ins (archived 0, cold 1, prospect 2 … customer 5) and slots a custom
 * stage in by its position. Unknown / empty = -1.
 */
export function stageRank(entries: readonly TaxonomyEntry[], key: string | null | undefined): number {
  const k = (key ?? '').trim();
  if (!k) return -1;
  const pi = PARKED.indexOf(k);
  if (pi >= 0 && entries.find((e) => e.key === k)?.builtin !== false) return pi;
  const pipeline = entries.filter((e) => !(e.builtin && PARKED.includes(e.key)));
  const i = pipeline.findIndex((e) => e.key === k);
  return i < 0 ? -1 : PARKED.length + i;
}

// ── Roles: lookups the pure contact logic can take ─────────────────────────

/** What roles.ts / row-model.ts need to resolve a stored category. Default = built-ins only. */
export interface RoleLookup {
  group(key: string | null | undefined): RoleGroup | null;
  label(key: string | null | undefined): string;
}

export function roleLookup(entries: readonly TaxonomyEntry[]): RoleLookup {
  const byKey = new Map(entries.map((e) => [e.key, e]));
  return {
    group: (key) => {
      const k = (key ?? '').trim().toLowerCase();
      if (!k) return null;
      return byKey.get(k)?.group ?? groupOfCategory(k);
    },
    label: (key) => labelFor(entries, (key ?? '').trim().toLowerCase()),
  };
}

/** The group each custom or regrouped role resolves to, for server code that only needs the group. */
export function groupOverrides(entries: readonly TaxonomyEntry[]): Record<string, RoleGroup> {
  const out: Record<string, RoleGroup> = {};
  for (const e of entries) if (e.group && e.group !== (groupOfCategory(e.key) ?? 'other')) out[e.key] = e.group;
  return out;
}

// ── Keys and validation ────────────────────────────────────────────────────

/** A key for a new value, from its label; suffixed -2, -3… until it is free. */
export function slugKey(label: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const base = label
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9&]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'custom';
  const start = /^[a-z0-9]/.test(base) ? base : `x${base}`;
  if (!used.has(start)) return start;
  for (let n = 2; n < 1000; n += 1) {
    const k = `${start}-${n}`;
    if (!used.has(k)) return k;
  }
  return `${start}-${Date.now() % 100000}`;
}

/**
 * May this value be WRITTEN to a contact? A built-in, one of the owner's own
 * rows, or the value the contact already holds (anything stored before
 * configuration existed, including mig 112 / 134 writes, stays savable).
 */
export function keyAccepted(
  kind: TaxonomyKind,
  entries: readonly TaxonomyEntry[],
  key: string,
  currentValue?: string | null,
): boolean {
  const k = key.trim();
  if (!k) return false;
  if (BUILTIN_KEYS[kind].has(k)) return true;
  if (entries.some((e) => e.key === k)) return true;
  return (currentValue ?? '').trim() === k;
}

export interface RowInput {
  kind: TaxonomyKind;
  key: string;
  label?: string | null;
  color?: string | null;
  position?: number | null;
  hidden?: boolean;
  role_group?: string | null;
}

/** Validate and normalise one write. Returns the row or the first problem, in words. */
export function normalizeRowInput(input: RowInput): { ok: true; row: TaxonomyRow } | { ok: false; error: string } {
  const key = input.key.trim();
  const builtin = isBuiltinKey(input.kind, key);
  if (!builtin && !TAXONOMY_KEY_RE.test(key)) return { ok: false, error: 'That key is not valid' };
  const label = input.label == null ? null : input.label.trim();
  if (label !== null && (label.length < 1 || label.length > TAXONOMY_LABEL_MAX)) {
    return { ok: false, error: `Name must be 1 to ${TAXONOMY_LABEL_MAX} characters` };
  }
  if (!builtin && !label) return { ok: false, error: 'Give it a name' };
  const color = input.color ?? null;
  if (color !== null && !isPaletteId(color)) return { ok: false, error: 'Pick one of the listed colours' };
  if (input.kind === 'role' && color !== null) return { ok: false, error: 'Roles have no colour' };
  const group = input.role_group ?? null;
  if (group !== null && !(ROLE_GROUPS as readonly string[]).includes(group)) return { ok: false, error: 'Unknown role group' };
  if (input.kind === 'stage' && group !== null) return { ok: false, error: 'Stages have no group' };
  const position = input.position ?? null;
  if (position !== null && (!Number.isInteger(position) || position < 0 || position > 100000)) {
    return { ok: false, error: 'Bad position' };
  }
  return {
    ok: true,
    row: {
      kind: input.kind, key, label, color, position, hidden: !!input.hidden,
      role_group: group as RoleGroup | null,
    },
  };
}

/** Two labels collide when they match ignoring case and surrounding space, within one kind. */
export function labelTaken(entries: readonly TaxonomyEntry[], label: string, exceptKey?: string): boolean {
  const l = label.trim().toLowerCase();
  return entries.some((e) => e.key !== exceptKey && e.label.trim().toLowerCase() === l);
}

/**
 * The full order after moving `key` one step (-1 up, +1 down) among the
 * VISIBLE-or-hidden list. Returns the new key order, or null at an end.
 */
export function moveKey(entries: readonly TaxonomyEntry[], key: string, step: -1 | 1): string[] | null {
  const keys = entries.map((e) => e.key);
  const i = keys.indexOf(key);
  const j = i + step;
  if (i < 0 || j < 0 || j >= keys.length) return null;
  [keys[i], keys[j]] = [keys[j], keys[i]];
  return keys;
}

/** Positions (10, 20, 30 …) that write a key order down, leaving room for later inserts. */
export function positionsFor(order: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  order.forEach((k, i) => { out[k] = (i + 1) * 10; });
  return out;
}

/** How many contacts hold a key, so a delete can say what it would orphan. */
export function countUse(
  contacts: ReadonlyArray<{ crm_status?: string | null; category?: string | null; secondary_category?: string | null }>,
  kind: TaxonomyKind,
  key: string,
): number {
  let n = 0;
  for (const c of contacts) {
    if (kind === 'stage') { if ((c.crm_status ?? '') === key) n += 1; }
    else if ((c.category ?? '').trim().toLowerCase() === key || (c.secondary_category ?? '').trim().toLowerCase() === key) n += 1;
  }
  return n;
}
