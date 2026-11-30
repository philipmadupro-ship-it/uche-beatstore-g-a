/**
 * The share + portal visualizer routes through their real handlers. The
 * database, storage and token resolution are faked; the gate order, the
 * download rule, the preview-length rule, the signed grants and the response
 * shaping are the real code.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const TRACK = '40000000-0000-4000-8000-0000000000a1';
const OTHER = '40000000-0000-4000-8000-0000000000a2';
const VIZ = '50000000-0000-4000-8000-0000000000b1';

const state = vi.hoisted(() => ({
  resolved: null as null | { kind: string; row: Record<string, unknown> },
  includes: true,
  locked: null as null | { status: 401; error: string; requiresPassword: true },
  vizRows: [] as Array<Record<string, unknown>>,
  vizOne: null as null | Record<string, unknown>,
  portalProjects: [] as Array<{ allow_downloads: boolean }>,
  grants: true,
  streamed: [] as string[],
}));

vi.mock('@/lib/log', () => ({ createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }) }));
vi.mock('@/lib/db', () => ({ isSupabaseConfigured: () => true }));
vi.mock('@/lib/security/rate-limit', () => ({ rateLimitDurable: async () => true, clientIp: () => '1.2.3.4' }));
vi.mock('@/lib/auth/producer', () => ({ isProducerUserId: async () => true }));
vi.mock('@/lib/links/share-events-server', () => ({ recordShareEventFor: () => undefined }));
vi.mock('@/lib/storage/project-assets', () => ({
  streamProjectAsset: async (_req: unknown, ref: string) => {
    state.streamed.push(ref);
    return new Response('bytes', { status: 200, headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="x.mp4"' } });
  },
}));
vi.mock('@/lib/share/share-owner', () => ({
  projectShareOwnerId: async () => 'owner',
  shareGrantsTrack: async () => state.grants,
}));
vi.mock('@/lib/artist-portal/membership', () => ({ portalProjectsWithTrack: async () => state.portalProjects }));
vi.mock('@/lib/artist-portal/gate', () => ({
  gatePortal: async () => (state.resolved?.kind === 'artist_portal'
    ? { ok: true, portal: state.resolved.row }
    : { ok: false, res: new Response(null, { status: 404 }) }),
}));
vi.mock('@/lib/share/token-access', async () => {
  const actual = await vi.importActual<typeof import('@/lib/share/token-access')>('@/lib/share/token-access');
  return {
    ...actual,
    resolveShareToken: async () => state.resolved,
    resolvedShareIncludesTrack: async () => state.includes,
    shareAccessFailure: async (...a: Parameters<typeof actual.shareAccessFailure>) => state.locked ?? actual.shareAccessFailure(...a),
  };
});
vi.mock('@/lib/auth/ownership', () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      Object.assign(q, {
        select: () => q,
        eq: () => q,
        in: async () => ({ data: state.vizRows, error: null }),
        maybeSingle: async () => (table === 'tracks' ? { data: { title: 'Night Shift' }, error: null } : { data: state.vizOne, error: null }),
      });
      return q;
    },
  }),
}));

import { GET as SHARE_LIST } from './route';
import { GET as SHARE_VIDEO } from '../video/[vizId]/route';
import { GET as PORTAL_LIST } from '../../../portal/[token]/videos/route';
import { GET as PORTAL_VIDEO } from '../../../portal/[token]/video/[vizId]/route';

const TOKEN = 'abcdefghijkl';
const viz = (o: Record<string, unknown> = {}) => ({ id: VIZ, track_id: TRACK, user_id: 'owner', aspect: '9:16', length_s: '30', created_at: '2026-11-01T00:00:00Z', video_url: 'r2://private/v.mp4', ...o });
const shareList = () => SHARE_LIST(new NextRequest(`http://x/api/share/${TOKEN}/videos?track_ids=${TRACK},${OTHER}`), { params: Promise.resolve({ token: TOKEN }) });
const portalList = () => PORTAL_LIST(new NextRequest(`http://x/api/portal/${TOKEN}/videos?track_ids=${TRACK}`), { params: Promise.resolve({ token: TOKEN }) });
const fetchVideo = (handler: typeof SHARE_VIDEO, url: string) => {
  const u = new URL(url, 'http://x');
  return handler(new NextRequest(u), { params: Promise.resolve({ token: TOKEN, vizId: u.pathname.split('/').pop()! }) });
};

beforeEach(() => {
  Object.assign(state, {
    resolved: { kind: 'share_link', row: { id: 's1', user_id: 'owner', allow_downloads: false, full_playback: true, revoked_at: null, expires_at: null, password_hash: null } },
    includes: true, locked: null, vizRows: [viz()], vizOne: viz(), portalProjects: [], grants: true, streamed: [],
  });
});

describe('share videos', () => {
  it('lists a video that is not on the store, with a signed stream and no download when downloads are off', async () => {
    const json = await (await shareList()).json();
    expect(Object.keys(json.videos)).toEqual([TRACK]);
    const [v] = json.videos[TRACK];
    expect(v.src).toMatch(new RegExp(`^/api/share/${TOKEN}/video/${VIZ}\\?expires=\\d+&sig=`));
    expect(v.downloadSrc).toBeUndefined();
    expect(JSON.stringify(json)).not.toContain('r2://');
  });
  it('adds a signed download when the link allows downloads', async () => {
    state.resolved!.row.allow_downloads = true;
    const [v] = (await (await shareList()).json()).videos[TRACK];
    expect(v.downloadSrc).toMatch(/\?download=1&expires=/);
  });
  it('honours the password gate', async () => {
    state.locked = { status: 401, error: 'This link needs its password.', requiresPassword: true };
    expect((await shareList()).status).toBe(401);
  });
  it('drops a track the link does not cover', async () => {
    state.includes = false;
    expect((await (await shareList()).json()).videos).toEqual({});
  });
  it('a preview-only link shows only videos within the preview length', async () => {
    state.resolved!.row.full_playback = false;
    state.vizRows = [viz({ length_s: '180' })];
    expect((await (await shareList()).json()).videos).toEqual({});
  });
  it('streams inline with a valid grant and refuses a forged one', async () => {
    const [v] = (await (await shareList()).json()).videos[TRACK];
    const ok = await fetchVideo(SHARE_VIDEO, v.src);
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-disposition')).toBe('inline');
    expect((await fetchVideo(SHARE_VIDEO, v.src.replace(/sig=[^&]+/, 'sig=forged'))).status).toBe(403);
  });
  it('a watch grant cannot be turned into a download', async () => {
    const [v] = (await (await shareList()).json()).videos[TRACK];
    expect((await fetchVideo(SHARE_VIDEO, v.src.replace('?', '?download=1&'))).status).toBe(403);
  });
  it('a download grant still stops once downloads are switched off', async () => {
    state.resolved!.row.allow_downloads = true;
    const [v] = (await (await shareList()).json()).videos[TRACK];
    state.resolved!.row.allow_downloads = false;
    expect((await fetchVideo(SHARE_VIDEO, v.downloadSrc)).status).toBe(403);
    state.resolved!.row.allow_downloads = true;
    const res = await fetchVideo(SHARE_VIDEO, v.downloadSrc);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toContain('attachment');
  });
  it('a revoked link stops the stream', async () => {
    const [v] = (await (await shareList()).json()).videos[TRACK];
    state.resolved!.row.revoked_at = '2026-11-01T00:00:00Z';
    expect((await fetchVideo(SHARE_VIDEO, v.src)).status).toBe(410);
    expect(state.streamed).toEqual([]);
  });
  it('404s for another owner\'s video', async () => {
    const [v] = (await (await shareList()).json()).videos[TRACK];
    state.vizOne = null; // the owner filter found nothing
    expect((await fetchVideo(SHARE_VIDEO, v.src)).status).toBe(404);
  });
});

describe('portal videos', () => {
  beforeEach(() => {
    state.resolved = { kind: 'artist_portal', row: { id: 'p1', token: TOKEN, user_id: 'owner', contact_id: 'c1', revoked_at: null, expires_at: null, password_hash: null } };
  });
  it('lists nothing for a track outside the portal', async () => {
    state.portalProjects = [];
    expect((await (await portalList()).json()).videos).toEqual({});
  });
  it('follows the project download switch', async () => {
    state.portalProjects = [{ allow_downloads: false }];
    const [watchOnly] = (await (await portalList()).json()).videos[TRACK];
    expect(watchOnly.src).toMatch(new RegExp(`^/api/portal/${TOKEN}/video/`));
    expect(watchOnly.downloadSrc).toBeUndefined();
    state.portalProjects = [{ allow_downloads: true }];
    const [savable] = (await (await portalList()).json()).videos[TRACK];
    expect((await fetchVideo(PORTAL_VIDEO, savable.downloadSrc)).status).toBe(200);
  });
});
