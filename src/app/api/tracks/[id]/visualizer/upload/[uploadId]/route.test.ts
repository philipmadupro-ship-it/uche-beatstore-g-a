/**
 * The local (no R2) visualizer upload must refuse a body that arrived shorter
 * than its Content-Length instead of storing a truncated MP4 (render worker
 * e2e, 2026-11-29: a 10.5 MB render was cut at Next's 10 MB proxy buffer).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const TID = '40000000-0000-4000-8000-0000000000b1';
const UPLOAD = 'abcdefghijklmnopqrstuvwx';
const stored = vi.hoisted(() => ({ bodies: [] as number[] }));

vi.mock('@/lib/db', () => ({ isSupabaseConfigured: () => true }));
vi.mock('@/lib/local-store', () => ({ isR2Configured: () => false }));
vi.mock('@/lib/log', () => ({ createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }) }));
vi.mock('@/lib/visualizers/auth', () => ({ requireTrackAccess: async () => ({ ok: true, userId: 'owner-1' }) }));
vi.mock('@/lib/visualizers/storage', () => ({
  storeVisualizerBuffer: async (_t: string, _u: string, b: Buffer) => { stored.bodies.push(b.length); },
}));

import { PUT } from './route';

const params = Promise.resolve({ id: TID, uploadId: UPLOAD });
const put = (bytes: number, declared: number) =>
  PUT(new NextRequest(`http://x/api/tracks/${TID}/visualizer/upload/${UPLOAD}`, {
    method: 'PUT',
    headers: { 'content-length': String(declared), 'content-type': 'video/mp4' },
    body: new Uint8Array(bytes),
  }), { params });

beforeEach(() => { stored.bodies = []; });

describe('PUT visualizer upload (local)', () => {
  it('stores a complete body', async () => {
    const res = await put(1024, 1024);
    expect(res.status).toBe(200);
    expect(stored.bodies).toEqual([1024]);
  });

  it('refuses a body shorter than its Content-Length and stores nothing', async () => {
    const res = await put(1000, 1024);
    expect(res.status).toBe(400);
    expect(stored.bodies).toEqual([]);
  });
});
