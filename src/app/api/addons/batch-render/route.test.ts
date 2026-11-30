/**
 * Batch videos through the real handler: the producer check and the database
 * are faked; the owner filter, the plan (what is queued, what is skipped and
 * why) and the response shape are real.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const T1 = '40000000-0000-4000-8000-000000000001';
const T2 = '40000000-0000-4000-8000-000000000002';
const T3 = '40000000-0000-4000-8000-000000000003';

const state = vi.hoisted(() => ({
  authed: true,
  open: [] as Array<{ track_id: string }>,
  openError: null as null | { code: string; message: string },
  tracks: [] as Array<Record<string, unknown>>,
  inserted: [] as Array<Record<string, unknown>>,
  filters: [] as Array<[string, string, unknown]>,
}));

vi.mock('@/lib/log', () => ({ createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }) }));
vi.mock('@/lib/db', () => ({ isSupabaseConfigured: () => true }));
vi.mock('@/lib/auth/ownership', () => ({
  requireProducer: async () => {
    if (!state.authed) return { ok: false, res: NextResponse.json({ error: 'Not authenticated' }, { status: 401 }) };
    return {
      ok: true,
      userId: 'owner',
      admin: {
        from: (table: string) => {
          let rows: unknown[] = [];
          let error: unknown = null;
          if (table === 'visualizer_render_jobs') { rows = state.open; error = state.openError; }
          if (table === 'tracks') rows = state.tracks;
          const q: Record<string, unknown> = {};
          Object.assign(q, {
            select: () => q,
            eq: (c: string, v: unknown) => { state.filters.push([table, c, v]); return q; },
            in: (c: string, v: unknown) => { state.filters.push([table, `in:${c}`, v]); return q; },
            is: (c: string, v: unknown) => { state.filters.push([table, `is:${c}`, v]); return q; },
            insert: (payload: Array<Record<string, unknown>>) => {
              state.inserted.push(...payload);
              rows = payload.map((p, i) => ({
                id: `60000000-0000-4000-8000-00000000000${i}`, status: 'queued', attempts: 0, created_at: 'now',
                claimed_at: null, finished_at: null, error: null, visualizer_id: null, ...p,
              }));
              return q;
            },
            then: (resolve: (v: unknown) => void) => resolve({ data: rows, error }),
          });
          return q;
        },
      },
    };
  },
}));

import { POST } from './route';

const post = (body: unknown) => new NextRequest('http://x/api/addons/batch-render', { method: 'POST', body: JSON.stringify(body) });
const preset = { aspect: '9:16', length_s: 30, look: 'exe', stage: 'nigredo' };

beforeEach(() => {
  Object.assign(state, {
    authed: true, open: [], openError: null, inserted: [], filters: [],
    tracks: [
      { id: T1, title: 'One', audio_url: 'r2://priv/1.wav', wav_url: null },
      { id: T2, title: 'Two', audio_url: null, wav_url: null },
    ],
  });
});

describe('POST /api/addons/batch-render', () => {
  it('queues one job per owned beat with audio and names the rest', async () => {
    const res = await POST(post({ track_ids: [T1, T2, T3], ...preset }));
    expect(res.status).toBe(201);
    const j = await res.json();
    expect(j.jobs).toHaveLength(1);
    expect(j.jobs[0]).toMatchObject({ trackId: T1, aspect: '9:16', lengthSeconds: 30, status: 'queued' });
    expect(j.skipped).toEqual([{ trackId: T2, reason: 'no-audio' }, { trackId: T3, reason: 'not-found' }]);
    expect(state.inserted).toEqual([{ user_id: 'owner', track_id: T1, aspect: '9:16', length_s: 30, look: 'exe', stage: 'nigredo', title: 'One' }]);
  });

  it('reads tracks only through the owner filter and never an org recording', async () => {
    await POST(post({ track_ids: [T1], ...preset }));
    expect(state.filters).toContainEqual(['tracks', 'user_id', 'owner']);
    expect(state.filters).toContainEqual(['tracks', 'is:org_id', null]);
    expect(state.filters).toContainEqual(['visualizer_render_jobs', 'user_id', 'owner']);
  });

  it('queues nothing and says why when every beat is busy', async () => {
    state.open = [{ track_id: T1 }, { track_id: T1 }];
    const res = await POST(post({ track_ids: [T1], ...preset }));
    expect(res.status).toBe(200);
    expect((await res.json()).skipped).toEqual([{ trackId: T1, reason: 'track-busy' }]);
    expect(state.inserted).toEqual([]);
  });

  it('503 naming 208 before the render queue exists', async () => {
    state.openError = { code: '42P01', message: 'relation does not exist' };
    const res = await POST(post({ track_ids: [T1], ...preset }));
    expect(res.status).toBe(503);
    expect((await res.json()).migration).toBe('208');
  });

  it('refuses a bad body and a signed-out caller', async () => {
    expect((await POST(post({ track_ids: [], ...preset }))).status).toBe(400);
    expect((await POST(post({ track_ids: ['nope'], ...preset }))).status).toBe(400);
    expect((await POST(post({ track_ids: [T1], ...preset, length_s: 45 }))).status).toBe(400);
    expect((await POST(post({ track_ids: Array.from({ length: 51 }, () => T1), ...preset }))).status).toBe(400);
    state.authed = false;
    expect((await POST(post({ track_ids: [T1], ...preset }))).status).toBe(401);
  });
});
