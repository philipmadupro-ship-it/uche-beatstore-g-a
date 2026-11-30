/**
 * Server side of the CRM taxonomy (mig 212): read an owner's rows, turn them
 * into entries, and check a key a request wants to write. Degrades when the
 * migration is not applied: built-in lists only, nothing throws.
 */
import {
  buildTaxonomy, keyAccepted, type TaxonomyEntry, type TaxonomyKind, type TaxonomyRow,
} from './taxonomy';

type Admin = { from(table: string): any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export const TAXONOMY_COLUMNS = 'kind, key, label, color, position, hidden, role_group';

export interface LoadedTaxonomy {
  /** False when the table is missing (mig 212 not applied): defaults only, edits unavailable. */
  schemaReady: boolean;
  rows: TaxonomyRow[];
  stages: TaxonomyEntry[];
  roles: TaxonomyEntry[];
}

export async function loadTaxonomy(admin: Admin, userId: string): Promise<LoadedTaxonomy> {
  const { data, error } = await admin.from('crm_taxonomy').select(TAXONOMY_COLUMNS).eq('user_id', userId);
  if (error) {
    // A missing table (mig 212 not applied) or any other read failure serves the defaults: the CRM must not break over its vocabulary.
    return { schemaReady: false, rows: [], stages: buildTaxonomy('stage'), roles: buildTaxonomy('role') };
  }
  const rows = (data ?? []) as TaxonomyRow[];
  return { schemaReady: true, rows, stages: buildTaxonomy('stage', rows), roles: buildTaxonomy('role', rows) };
}

/**
 * The stage a request wants to write, or why not. `current` is what the
 * contact(s) hold now: a value stored before configuration existed stays
 * savable even when the producer later removed it from the list.
 */
export async function checkStageWrite(
  admin: Admin | null,
  userId: string,
  next: string | null | undefined,
  current: ReadonlyArray<string | null | undefined> = [],
): Promise<{ ok: true; stages: TaxonomyEntry[] } | { ok: false; error: string }> {
  const loaded = admin ? await loadTaxonomy(admin, userId) : null;
  const stages = loaded?.stages ?? buildTaxonomy('stage');
  if (next == null) return { ok: true, stages };
  const allKnown = current.length > 0 && current.every((c) => (c ?? '') === next);
  if (allKnown || keyAccepted('stage', stages, next, null)) return { ok: true, stages };
  return { ok: false, error: `"${next}" is not one of your stages` };
}

export function labelMap(entries: readonly TaxonomyEntry[]): Record<string, string> {
  return Object.fromEntries(entries.map((e) => [e.key, e.label]));
}

export type { TaxonomyKind };
