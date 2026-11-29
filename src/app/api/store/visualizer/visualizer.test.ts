/**
 * The PUBLIC visualizer routes through their real handlers. Database and
 * storage are faked; the gating (listed, producer-owned, switched on, same
 * owner) and the response shaping are the real code.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const TID = '40000000-0000-4000-8000-0000000000d1';
const VID = '50000000-0000-4000-8000-0000000000d1';

const state = vi.hoisted(() => ({
  track: null as null | Record<string, unknown>,
  producer: true,
  vizList: [] as Array<Record<string, unknown>>,
  vizOne: null as null | Record<string, unknown>,
  filters: [] as Array<[string, unknown]>,
  streamed: [] as string[],
  limited: false,
}));

vi.mock('@/lib/log', () => ({ createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }) }));
vi.mock('@/lib/local-store', () => ({ isSupabaseConfigured: () => true }));
vi.mock('@/lib/security/rate-limit', () => ({ rateLimitDurable: async () => !state.limited, clientIp: () => '1.2.3.4' }));
vi.mock('@/lib/auth/producer', () => ({ isProducerUserId: async () => state.producer }));
vi.mock('@/lib/storage/project-assets', () => ({
  streamProjectAsset: async (_req: unknown, ref: string) => {
    state.streamed.push(ref);
    return new Response('bytes', { status: 200, headers: { 'content-type': 'video/mp4', 'cache-control': 'private, no-store', 'content-disposition': 'attachment; filename="x"' } });
  },
}));
vi.mock('@/lib/auth/ownership', () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      Object.assign(q, {
        select: () => q,
        eq: (c: string, v: unknown) => { state.filters.push([c, v]); return q; },
        order: () => q,
        limit: async () => ({ data: state.vizList, error: null }),
        maybeSingle: async () => (table === 'tracks' ? { data: state.track, error: null } : { data: state.vizOne, error: null }),
      });
      return q;
    },
  }),
}));

import { GET as LIST } from './[trackId]/route';
import { GET as VIDEO } from './[trackId]/[vizId]/video/route';

const listed = { user_id: 'owner', store_listed: true, org_id: null };
const list = () => LIST(new NextRequest('http://x/api/store/visualizer/t'), { params: Promise.resolve({ trackId: TID }) });
const video = () => VIDEO(new NextRequest('http://x/v'), { params: Promise.resolve({ trackId: TID, vizId: VID }) });

beforeEach(() => {
  Object.assign(state, { track: { ...listed }, producer: true, vizList: [], vizOne: { video_url: 'r2://private/p.mp4' }, filters: [], streamed: [], limited: false });
});

describe('GET /api/store/visualizer/[trackId]', () => {
  it('lists switched-on videos without any storage reference', async () => {
    state.vizList = [{ id: VID, user_id: 'owner', aspect: '9:16', length_s: '30.00', is_public: true, created_at: '2026-11-01T00:00:00Z', video_url: 'r2://private/p.mp4' }];
    const res = await list();
    const json = await res.json();
    expect(json.videos).toEqual([{ id: VID, aspect: '9:16', lengthSeconds: 30, src: `/api/store/visualizer/${TID}/${VID}/video` }]);
    expect(JSON.stringify(json)).not.toContain('r2://');
    expect(state.filters).toContainEqual(['is_public', true]);
  });
  it.each([
    ['unlisted', () => { state.track = { ...listed, store_listed: false }; }],
    ['an org recording', () => { state.track = { ...listed, org_id: 'org-1' }; }],
    ['owner no longer the producer', () => { state.producer = false; }],
    ['unknown track', () => { state.track = null; }],
  ])('answers an empty list for %s', async (_n, arrange) => {
    state.vizList = [{ id: VID, user_id: 'owner', aspect: '9:16', length_s: 30, is_public: true, created_at: '2026-11-01T00:00:00Z' }];
    arrange();
    expect((await (await list()).json()).videos).toEqual([]);
  });
  it('ignores a video row owned by someone else', async () => {
    state.vizList = [{ id: VID, user_id: 'intruder', aspect: '9:16', length_s: 30, is_public: true, created_at: '2026-11-01T00:00:00Z' }];
    expect((await (await list()).json()).videos).toEqual([]);
  });
  it('rate limits', async () => {
    state.limited = true;
    expect((await list()).status).toBe(429);
  });
});

describe('GET /api/store/visualizer/[trackId]/[vizId]/video', () => {
  it('streams a switched-on video of a listed track, inline and briefly cacheable', async () => {
    const res = await video();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toBe('inline');
    expect(res.headers.get('cache-control')).toBe('public, max-age=60, s-maxage=60');
    expect(state.streamed).toEqual(['r2://private/p.mp4']);
    expect(state.filters).toContainEqual(['is_public', true]);
    expect(state.filters).toContainEqual(['user_id', 'owner']);
  });
  it.each([
    ['unlisted', () => { state.track = { ...listed, store_listed: false }; }],
    ['not switched on / not this track', () => { state.vizOne = null; }],
    ['owner no longer the producer', () => { state.producer = false; }],
  ])('404s for %s and never touches storage', async (_n, arrange) => {
    arrange();
    expect((await video()).status).toBe(404);
    expect(state.streamed).toEqual([]);
  });
  it('404s for a malformed id before any lookup', async () => {
    const res = await VIDEO(new NextRequest('http://x/v'), { params: Promise.resolve({ trackId: 'x', vizId: VID }) });
    expect(res.status).toBe(404);
  });
  it('?download=1 saves it as an attachment named after the beat', async () => {
    state.vizOne = { video_url: 'r2://private/p.mp4', aspect: '9:16' };
    state.track = { ...listed, title: 'Night Shift' };
    const res = await VIDEO(new NextRequest('http://x/v?download=1'), { params: Promise.resolve({ trackId: TID, vizId: VID }) });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toContain('attachment');
  });
});
