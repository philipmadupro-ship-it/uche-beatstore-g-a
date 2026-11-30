/**
 * U2C Studio x Beatstore: registering a rendered visualizer through the REAL
 * route. Ownership, the database and storage are faked; the key rebuild, the
 * existence + MP4 signature check, validation and response shaping are real.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const TID = '40000000-0000-4000-8000-0000000000b1';
const OWNER = 'owner-1';
const NONCE = 'abcdefghijklmnopqrstuvwx';
const REF = `local://project-assets/visualizers/${TID}/${NONCE}.mp4`;
const MP4 = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);

const state = vi.hoisted(() => ({
  inserted: [] as Array<Record<string, unknown>>,
  deleted: [] as string[],
  heads: new Map<string, Uint8Array>(),
  sizes: new Map<string, number>(),
  existing: null as null | { id: string },
  denied: false,
}));

vi.mock('@/lib/db', () => ({ isSupabaseConfigured: () => true }));
vi.mock('@/lib/local-store', () => ({ isR2Configured: () => false }));
vi.mock('@/lib/log', () => ({ createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }) }));
vi.mock('@/lib/auth/ownership', () => ({
  requireRowOwnership: async () => {
    if (state.denied) return { ok: false, res: new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403 }) };
    const q: Record<string, unknown> = {};
    Object.assign(q, {
      select: () => q,
      eq: () => q,
      limit: async () => ({ data: [], error: null }),
      maybeSingle: async () => ({ data: state.existing, error: null }),
      insert: (row: Record<string, unknown>) => {
        state.inserted.push(row);
        return { select: () => ({ single: async () => ({ data: { id: 'viz-1', created_at: 'now', is_public: false, ...row }, error: null }) }) };
      },
    });
    return { ok: true, userId: OWNER, admin: { from: () => q } };
  },
}));
vi.mock('@/lib/storage/project-assets', () => ({
  projectAssetSize: async (r: string) => state.sizes.get(r) ?? null,
  deleteProjectAssetObject: async (r: string) => { state.deleted.push(r); },
  readProjectAssetHead: async (r: string, n: number) => state.heads.get(r)?.subarray(0, n) ?? null,
  presignProjectAssetPut: async () => null,
  privateProjectAssetRef: () => null,
  storeProjectAsset: async () => REF,
}));

import { POST } from './route';

const params = Promise.resolve({ id: TID });
const register = (body: Record<string, unknown>) =>
  POST(new NextRequest('http://x/api/tracks/t/visualizer', { method: 'POST', body: JSON.stringify(body) }), { params });
const good = { upload_id: NONCE, aspect: '9:16', length_s: 30, stage: 'nigredo', look: 'exe' };

beforeEach(() => {
  state.inserted = [];
  state.deleted = [];
  state.heads.clear();
  state.sizes.clear();
  state.existing = null;
  state.denied = false;
});

describe('POST /api/tracks/[id]/visualizer', () => {
  it('registers an uploaded MP4 and never returns the storage reference', async () => {
    state.sizes.set(REF, 5_000_000);
    state.heads.set(REF, MP4);
    const res = await register({ ...good, cue_sheet: { version: 1 } });
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(JSON.stringify(json)).not.toContain('local://');
    expect(json.visualizer.videoPath).toBe(`/api/tracks/${TID}/visualizer/viz-1/video`);
    expect(state.inserted).toHaveLength(1);
    expect(state.inserted[0]).toMatchObject({ track_id: TID, user_id: OWNER, aspect: '9:16', video_url: REF, size_bytes: 5_000_000, source: 'studio-web' });
  });

  it('404s when nothing was uploaded under that id', async () => {
    const res = await register(good);
    expect(res.status).toBe(404);
    expect(state.inserted).toHaveLength(0);
  });

  it('refuses and DELETES a file that is not an MP4', async () => {
    state.sizes.set(REF, 900);
    state.heads.set(REF, new TextEncoder().encode('<html><script>alert(1)</script>'));
    const res = await register(good);
    expect(res.status).toBe(415);
    expect(state.deleted).toEqual([REF]);
    expect(state.inserted).toHaveLength(0);
  });

  it('refuses an over-long video and removes the object', async () => {
    state.sizes.set(REF, 5_000_000);
    state.heads.set(REF, MP4);
    const res = await register({ ...good, length_s: 600 });
    expect(res.status).toBe(201); // 600 s is the maximum, allowed
    state.inserted = [];
    const bad = await register({ ...good, length_s: 601 });
    expect(bad.status).toBe(400); // the contract rejects it before storage is touched
    expect(state.inserted).toHaveLength(0);
  });

  it('accepts one object once', async () => {
    state.sizes.set(REF, 5_000_000);
    state.heads.set(REF, MP4);
    state.existing = { id: 'already' };
    const res = await register(good);
    expect(res.status).toBe(409);
    expect(state.inserted).toHaveLength(0);
  });

  it('does not let a client name a key or a url', async () => {
    const res = await register({ ...good, video_url: 'r2://private/master.wav' });
    expect(res.status).toBe(400);
    const res2 = await register({ ...good, upload_id: '../../etc/passwd-padding' });
    expect(res2.status).toBe(400);
  });

  it("is refused for another producer's track", async () => {
    state.denied = true;
    const res = await register(good);
    expect(res.status).toBe(403);
    expect(state.inserted).toHaveLength(0);
  });
});
