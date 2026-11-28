import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { generateToken, hashToken } from '@/lib/auth/api-token';

const TID = '40000000-0000-4000-8000-0000000000c1';
const state = vi.hoisted(() => ({
  token: null as null | Record<string, unknown>,
  tokenError: null as null | { code: string; message: string },
  producer: true,
  track: { user_id: 'owner-1', org_id: null } as null | { user_id: string; org_id: string | null },
  cookieCalls: 0,
  limited: false,
  updates: 0,
}));

vi.mock('@/lib/log', () => ({ createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }) }));
vi.mock('@/lib/security/rate-limit', () => ({ rateLimitDurable: async () => !state.limited }));
vi.mock('@/lib/auth/producer', () => ({ isProducerUserId: async () => state.producer }));
vi.mock('@/lib/auth/ownership', () => ({
  requireRowOwnership: async () => { state.cookieCalls += 1; return { ok: true, userId: 'cookie-user', admin: {} }; },
  createServiceClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      Object.assign(q, {
        select: () => q,
        eq: () => q,
        update: () => { state.updates += 1; return q; },
        then: undefined,
        maybeSingle: async () => table === 'api_tokens'
          ? { data: state.token, error: state.tokenError }
          : { data: state.track, error: null },
      });
      return q;
    },
  }),
}));

import { requireTrackAccess } from './auth';

const req = (authorization?: string) =>
  new NextRequest('http://x/api/tracks/t/visualizer', { headers: authorization ? { authorization } : {} });
const live = { id: 'k1', user_id: 'owner-1', scopes: ['visualizer:write'], expires_at: null, revoked_at: null, last_used_at: null };
const status = async (r: Awaited<ReturnType<typeof requireTrackAccess>>) => (r.ok ? 200 : r.res.status);

beforeEach(() => {
  Object.assign(state, { token: { ...live }, tokenError: null, producer: true, track: { user_id: 'owner-1', org_id: null }, cookieCalls: 0, limited: false, updates: 0 });
});

describe('requireTrackAccess', () => {
  it('uses the cookie check when there is no bearer token', async () => {
    const r = await requireTrackAccess(req(), TID);
    expect(r.ok && r.userId).toBe('cookie-user');
    expect(state.cookieCalls).toBe(1);
  });

  it('accepts a live token of the track owner', async () => {
    const { token } = generateToken();
    const r = await requireTrackAccess(req(`Bearer ${token}`), TID);
    expect(r.ok && r.userId).toBe('owner-1');
    expect(state.cookieCalls).toBe(0);
  });

  it('never falls back to the cookie when a token is malformed', async () => {
    expect(await status(await requireTrackAccess(req('Bearer u2c_short'), TID))).toBe(401);
    expect(state.cookieCalls).toBe(0);
  });

  it.each([
    ['unknown', () => { state.token = null; }, 401],
    ['revoked', () => { state.token = { ...live, revoked_at: '2026-01-01' }; }, 401],
    ['expired', () => { state.token = { ...live, expires_at: '2020-01-01T00:00:00Z' }; }, 401],
    ['wrong scope', () => { state.token = { ...live, scopes: [] }; }, 401],
    ['not the producer any more', () => { state.producer = false; }, 403],
    ["someone else's track", () => { state.track = { user_id: 'other', org_id: null }; }, 403],
    ['an organization recording', () => { state.track = { user_id: 'owner-1', org_id: 'org-1' }; }, 404],
    ['a missing track', () => { state.track = null; }, 404],
    ['rate limited', () => { state.limited = true; }, 429],
    ['migration 207 missing', () => { state.token = null; state.tokenError = { code: '42P01', message: 'relation "api_tokens" does not exist' }; }, 503],
  ])('refuses %s', async (_name, arrange, want) => {
    arrange();
    const { token } = generateToken();
    expect(await status(await requireTrackAccess(req(`Bearer ${token}`), TID))).toBe(want);
  });

  it('looks the token up by its hash only', async () => {
    const { token } = generateToken();
    expect(hashToken(token)).not.toContain(token);
    await requireTrackAccess(req(`Bearer ${token}`), TID);
    expect(state.updates).toBe(1); // last_used_at touched
  });
});
