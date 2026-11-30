/**
 * The taxonomy route through the real handlers over an in-memory table: the
 * owner filter, validation, the cap, the 409 on a value in use, reset of a
 * built-in, reorder, and the answer before mig 212 is applied.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  authed: true,
  missing: false,
  taxonomy: [] as Row[],
  contacts: [] as Row[],
}));

vi.mock('@/lib/log', () => ({ createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }) }));
vi.mock('@/lib/db', () => ({ isSupabaseConfigured: () => true }));
vi.mock('@/lib/auth/ownership', () => ({
  requireProducer: async () => {
    if (!state.authed) return { ok: false, res: NextResponse.json({ error: 'Not authenticated' }, { status: 401 }) };
    return { ok: true, userId: 'owner', admin: { from: (t: string) => table(t) } };
  },
}));

function table(name: string) {
  const filters: Array<[string, unknown, 'eq' | 'ilike']> = [];
  let op: 'select' | 'delete' | 'upsert' = 'select';
  let head = false;
  let payload: Row[] = [];
  const src = () => (name === 'crm_taxonomy' ? state.taxonomy : state.contacts);
  const match = (r: Row) => filters.every(([c, v, k]) => (k === 'eq' ? r[c] === v : String(r[c] ?? '').toLowerCase() === String(v).toLowerCase()));
  const q: Record<string, unknown> = {};
  Object.assign(q, {
    select: (_c?: string, o?: { head?: boolean }) => { head = !!o?.head; return q; },
    eq: (c: string, v: unknown) => { filters.push([c, v, 'eq']); return q; },
    ilike: (c: string, v: unknown) => { filters.push([c, v, 'ilike']); return q; },
    delete: () => { op = 'delete'; return q; },
    upsert: (p: Row | Row[]) => {
      op = 'upsert'; payload = Array.isArray(p) ? p : [p]; return q;
    },
    then: (resolve: (v: unknown) => void) => {
      if (name === 'crm_taxonomy' && state.missing) return resolve({ data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.crm_taxonomy' in the schema cache" } });
      if (op === 'upsert') {
        for (const p of payload) {
          const i = state.taxonomy.findIndex((r) => r.user_id === p.user_id && r.kind === p.kind && r.key === p.key);
          if (i >= 0) state.taxonomy[i] = { ...state.taxonomy[i], ...p };
          else state.taxonomy.push(p);
        }
        return resolve({ data: null, error: null });
      }
      if (op === 'delete') {
        state.taxonomy = state.taxonomy.filter((r) => !match(r));
        return resolve({ data: null, error: null });
      }
      const rows = src().filter(match);
      return resolve({ data: head ? null : rows, count: rows.length, error: null });
    },
  });
  return q;
}

import { DELETE, GET, PATCH, PUT } from './route';

const json = (method: string, body: unknown) => new NextRequest('http://t/api/crm/taxonomy', {
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

beforeEach(() => { state.authed = true; state.missing = false; state.taxonomy = []; state.contacts = []; });

describe('GET', () => {
  it('serves the built-in lists for an untouched account', async () => {
    const j = await (await GET()).json();
    expect(j.schemaReady).toBe(true);
    expect(j.stages.map((s: { key: string }) => s.key)).toEqual(['prospect', 'active', 'engaged', 'customer', 'cold', 'archived']);
    expect(j.roles.length).toBeGreaterThan(10);
  });
  it('before mig 212: still the built-ins, flagged not ready', async () => {
    state.missing = true;
    const j = await (await GET()).json();
    expect(j.schemaReady).toBe(false);
    expect(j.stages).toHaveLength(6);
  });
  it('only the caller\'s own rows are read', async () => {
    state.taxonomy.push({ user_id: 'someone-else', kind: 'stage', key: 'theirs', label: 'Theirs', hidden: false });
    const j = await (await GET()).json();
    expect(j.stages.some((s: { key: string }) => s.key === 'theirs')).toBe(false);
  });
});

describe('PUT', () => {
  it('creates a custom stage from a label, then it persists across a new read', async () => {
    const res = await PUT(json('PUT', { kind: 'stage', label: 'Hot lead', color: 'orange' }));
    expect(res.status).toBe(201);
    const j = await res.json();
    expect(j.key).toBe('hot-lead');
    const again = await (await GET()).json();
    expect(again.stages.at(-1)).toMatchObject({ key: 'hot-lead', label: 'Hot lead', color: 'orange', builtin: false });
    expect(state.taxonomy[0]).toMatchObject({ user_id: 'owner', kind: 'stage', key: 'hot-lead' });
  });
  it('renames and recolours a built-in without changing its key', async () => {
    await PUT(json('PUT', { kind: 'stage', key: 'prospect', label: 'Lead', color: 'gold' }));
    const j = await (await GET()).json();
    expect(j.stages.find((s: { key: string }) => s.key === 'prospect')).toMatchObject({ label: 'Lead', color: 'gold', builtin: true });
  });
  it('hides a built-in and keeps the other fields', async () => {
    await PUT(json('PUT', { kind: 'stage', key: 'prospect', label: 'Lead' }));
    await PUT(json('PUT', { kind: 'stage', key: 'prospect', hidden: true }));
    const p = (await (await GET()).json()).stages.find((s: { key: string }) => s.key === 'prospect');
    expect(p).toMatchObject({ label: 'Lead', hidden: true });
  });
  it('creates a custom role in a group; the group is validated', async () => {
    expect((await PUT(json('PUT', { kind: 'role', label: 'Vocalist', role_group: 'artist' }))).status).toBe(201);
    expect((await PUT(json('PUT', { kind: 'role', label: 'Roadie', role_group: 'boss' }))).status).toBe(400);
  });
  it('refuses a duplicate name, a free colour, a role colour, an unknown key and no name', async () => {
    await PUT(json('PUT', { kind: 'stage', label: 'VIP', color: 'gold' }));
    expect((await PUT(json('PUT', { kind: 'stage', label: ' vip ' }))).status).toBe(409);
    expect((await PUT(json('PUT', { kind: 'stage', label: 'Pink', color: '#ff00ff' }))).status).toBe(400);
    expect((await PUT(json('PUT', { kind: 'role', label: 'Colourful', color: 'mint' }))).status).toBe(400);
    expect((await PUT(json('PUT', { kind: 'stage', key: 'made-up', label: 'x' }))).status).toBe(404);
    expect((await PUT(json('PUT', { kind: 'stage' }))).status).toBe(400);
  });
  it('another owner\'s custom key cannot be edited by this one', async () => {
    state.taxonomy.push({ user_id: 'someone-else', kind: 'stage', key: 'theirs', label: 'Theirs', hidden: false });
    expect((await PUT(json('PUT', { kind: 'stage', key: 'theirs', label: 'Mine' }))).status).toBe(404);
  });
  it('caps what one owner can keep', async () => {
    for (let i = 0; i < 40; i += 1) state.taxonomy.push({ user_id: 'owner', kind: 'stage', key: `s${i}`, label: `S${i}`, hidden: false });
    expect((await PUT(json('PUT', { kind: 'stage', label: 'One too many' }))).status).toBe(409);
  });
  it('503 naming 212 before the migration is applied; 401 signed out', async () => {
    state.missing = true;
    const res = await PUT(json('PUT', { kind: 'stage', label: 'X' }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain('212');
    state.missing = false; state.authed = false;
    expect((await PUT(json('PUT', { kind: 'stage', label: 'X' }))).status).toBe(401);
  });
});

describe('PATCH order', () => {
  it('writes the order down and a new read returns it', async () => {
    const order = ['archived', 'cold', 'customer', 'engaged', 'active', 'prospect'];
    expect((await PATCH(json('PATCH', { kind: 'stage', order }))).status).toBe(200);
    const j = await (await GET()).json();
    expect(j.stages.map((s: { key: string }) => s.key)).toEqual(order);
  });
  it('refuses an unknown or repeated key', async () => {
    expect((await PATCH(json('PATCH', { kind: 'stage', order: ['prospect', 'nope'] }))).status).toBe(400);
    expect((await PATCH(json('PATCH', { kind: 'stage', order: ['prospect', 'prospect'] }))).status).toBe(400);
  });
  it('keys left out keep their place after the named ones', async () => {
    await PATCH(json('PATCH', { kind: 'stage', order: ['customer'] }));
    const j = await (await GET()).json();
    expect(j.stages.map((s: { key: string }) => s.key).slice(0, 2)).toEqual(['customer', 'prospect']);
  });
});

describe('DELETE', () => {
  const del = (q: string) => DELETE(new NextRequest(`http://t/api/crm/taxonomy?${q}`, { method: 'DELETE' }));
  it('removes an unused custom value', async () => {
    await PUT(json('PUT', { kind: 'stage', label: 'VIP' }));
    expect((await del('kind=stage&key=vip')).status).toBe(200);
    expect((await (await GET()).json()).stages.some((s: { key: string }) => s.key === 'vip')).toBe(false);
  });
  it('409 with the count when contacts still hold it, and nothing is deleted', async () => {
    await PUT(json('PUT', { kind: 'stage', label: 'VIP' }));
    state.contacts.push({ user_id: 'owner', crm_status: 'vip' }, { user_id: 'owner', crm_status: 'vip' }, { user_id: 'other', crm_status: 'vip' });
    const res = await del('kind=stage&key=vip');
    expect(res.status).toBe(409);
    expect((await res.json()).used).toBe(2);
    expect(state.taxonomy.some((r) => r.key === 'vip')).toBe(true);
  });
  it('a role in use is counted on either slot, ignoring case', async () => {
    await PUT(json('PUT', { kind: 'role', label: 'Vocalist' }));
    state.contacts.push({ user_id: 'owner', category: 'Vocalist' }, { user_id: 'owner', secondary_category: 'vocalist' });
    expect((await (await del('kind=role&key=vocalist')).json()).used).toBe(2);
  });
  it('deleting a built-in override resets it to the default; the built-in stays', async () => {
    await PUT(json('PUT', { kind: 'stage', key: 'prospect', label: 'Lead' }));
    expect((await del('kind=stage&key=prospect')).status).toBe(200);
    const p = (await (await GET()).json()).stages.find((s: { key: string }) => s.key === 'prospect');
    expect(p).toMatchObject({ label: 'Prospect', builtin: true });
  });
  it('400 without kind or key; 404 for a made-up key', async () => {
    expect((await del('kind=stage')).status).toBe(400);
    expect((await del('kind=stage&key=nope')).status).toBe(404);
  });
});
