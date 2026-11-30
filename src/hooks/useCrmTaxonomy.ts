'use client';

import { create } from 'zustand';
import { useEffect, useMemo } from 'react';
import { buildTaxonomy, roleLookup, type RoleLookup, type TaxonomyEntry, type TaxonomyKind } from '@/lib/crm/taxonomy';

/**
 * The producer's CRM stages and roles (mig 213), fetched once per session.
 * Starts as the built-in lists, so the first paint is the old one and an
 * unapplied migration or a failed fetch changes nothing visible.
 */
interface State {
  stages: TaxonomyEntry[];
  roles: TaxonomyEntry[];
  /** False until mig 213 is applied: the editor is disabled, the lists are the built-ins. */
  schemaReady: boolean;
  loaded: boolean;
  loading: boolean;
  load: (force?: boolean) => void;
  apply: (j: { stages?: TaxonomyEntry[]; roles?: TaxonomyEntry[]; schemaReady?: boolean }) => void;
}

export const useCrmTaxonomyStore = create<State>((set, get) => ({
  stages: buildTaxonomy('stage'),
  roles: buildTaxonomy('role'),
  schemaReady: false,
  loaded: false,
  loading: false,
  load: (force) => {
    const { loaded, loading } = get();
    if ((loaded && !force) || loading) return;
    set({ loading: true });
    fetch('/api/crm/taxonomy')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && Array.isArray(j.stages) && Array.isArray(j.roles)) set({ stages: j.stages, roles: j.roles, schemaReady: !!j.schemaReady });
        set({ loaded: true, loading: false });
      })
      .catch(() => set({ loaded: true, loading: false }));
  },
  apply: (j) => set({
    ...(j.stages ? { stages: j.stages } : {}),
    ...(j.roles ? { roles: j.roles } : {}),
    ...(j.schemaReady !== undefined ? { schemaReady: j.schemaReady } : {}),
  }),
}));

export function useCrmTaxonomy() {
  const stages = useCrmTaxonomyStore((s) => s.stages);
  const roles = useCrmTaxonomyStore((s) => s.roles);
  const schemaReady = useCrmTaxonomyStore((s) => s.schemaReady);
  const loaded = useCrmTaxonomyStore((s) => s.loaded);
  const load = useCrmTaxonomyStore((s) => s.load);
  useEffect(() => { load(); }, [load]);
  const lookup: RoleLookup = useMemo(() => roleLookup(roles), [roles]);
  return { stages, roles, schemaReady, loaded, lookup };
}

type Result = { ok: true; key?: string } | { ok: false; error: string };

async function call(method: string, url: string, body?: unknown): Promise<Result> {
  try {
    const res = await fetch(url, {
      method,
      ...(body !== undefined ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: typeof j?.error === 'string' ? j.error : `HTTP ${res.status}` };
    useCrmTaxonomyStore.getState().apply({ stages: j.stages, roles: j.roles });
    return { ok: true, key: typeof j.key === 'string' ? j.key : undefined };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export interface TaxonomyChange {
  kind: TaxonomyKind;
  key?: string;
  label?: string;
  color?: string | null;
  hidden?: boolean;
  role_group?: string | null;
}
export const saveTaxonomyValue = (c: TaxonomyChange) => call('PUT', '/api/crm/taxonomy', c);
export const saveTaxonomyOrder = (kind: TaxonomyKind, order: string[]) => call('PATCH', '/api/crm/taxonomy', { kind, order });
export const removeTaxonomyValue = (kind: TaxonomyKind, key: string) =>
  call('DELETE', `/api/crm/taxonomy?kind=${kind}&key=${encodeURIComponent(key)}`);
