/**
 * The publish driver against a fake YouTube (a `fetch` that speaks the
 * resumable upload protocol) and an in-memory publication row.
 */
import { describe, expect, it } from 'vitest';
import { youtubeAdapter } from './adapters';
import { MAX_ATTEMPTS, runPublication, type PublicationPatch, type PublicationRow, type PublishDeps } from './publish-run';
import { CHUNK_BYTES, YOUTUBE_ERROR_TEXT, errorFromResponse, receivedFromRange, videoResource } from './youtube';

const cfg = { clientId: 'cid', clientSecret: 'cs', redirectUri: 'https://app.example/api/publishing/youtube/callback' };

interface FakeYouTube {
  fetch: typeof fetch;
  received: number;
  started: number;
  metadata: unknown[];
  fail: Partial<{ refresh: Response; start: Response; chunk: Response; statusOnce: Response }>;
  /** Accept at most this many bytes of the next chunk (simulates a partial write). */
  partialNext: number | null;
}

function fakeYouTube(size: number): FakeYouTube {
  const yt: FakeYouTube = { received: 0, started: 0, metadata: [], fail: {}, partialNext: null, fetch: null as unknown as typeof fetch };
  const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
  yt.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith('https://oauth2.googleapis.com/token')) {
      return yt.fail.refresh ?? json(200, { access_token: 'access-1' });
    }
    if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) {
      if (yt.fail.start) return yt.fail.start;
      yt.started += 1;
      yt.received = 0;
      yt.metadata.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 200, headers: { location: `https://upload.example/session/${yt.started}` } });
    }
    if (url.startsWith('https://upload.example/session/')) {
      const headers = new Headers(init?.headers);
      expect(headers.get('authorization')).toBe('Bearer access-1');
      const range = headers.get('content-range') ?? '';
      if (range.startsWith('bytes */')) {
        if (yt.fail.statusOnce) { const r = yt.fail.statusOnce; delete yt.fail.statusOnce; return r; }
        if (url !== `https://upload.example/session/${yt.started}`) return json(404, { error: { errors: [{ reason: 'notFound' }] } });
        if (yt.received >= size) return json(200, { id: 'vid123' });
        return new Response(null, { status: 308, headers: yt.received ? { range: `bytes=0-${yt.received - 1}` } : {} });
      }
      if (yt.fail.chunk) { const r = yt.fail.chunk; delete yt.fail.chunk; return r; }
      const m = range.match(/^bytes (\d+)-(\d+)\/(\d+)$/)!;
      const start = Number(m[1]);
      const end = Number(m[2]);
      expect(start).toBe(yt.received);
      const body = init?.body as Uint8Array;
      expect(body.byteLength).toBe(end - start + 1);
      const take = yt.partialNext ?? body.byteLength;
      yt.partialNext = null;
      yt.received = start + take;
      if (yt.received >= size) return json(201, { id: 'vid123' });
      return new Response(null, { status: 308, headers: { range: `bytes=0-${yt.received - 1}` } });
    }
    throw new Error(`unexpected ${url}`);
  }) as typeof fetch;
  return yt;
}

function harness(size: number, over: Partial<PublicationRow & { locked_at: string | null }> = {}) {
  const yt = fakeYouTube(size);
  let clock = 1_800_000_000_000;
  const row: PublicationRow & { locked_at: string | null; external_url?: string | null; error?: string | null } = {
    id: 'p1', user_id: 'u1', track_id: 't1', visualizer_id: 'v1', account_id: 'a1', platform: 'youtube',
    status: 'queued', title: 'Night Shift', description: 'd', tags: ['drill'], privacy: 'unlisted', publish_at: null,
    made_for_kids: false, upload_url: null, bytes_total: null, bytes_sent: 0, attempts: 0, locked_at: null, ...over,
  };
  const marked: string[] = [];
  let reads = 0;
  const deps: PublishDeps & { tick(ms: number): void } = {
    now: () => clock,
    tick(ms) { clock += ms; },
    async claim() {
      if (row.status !== 'queued' && row.status !== 'uploading') return null;
      if (row.locked_at) return null;
      row.attempts += 1;
      row.status = 'uploading';
      row.locked_at = new Date(clock).toISOString();
      return { ...row };
    },
    async save(_id, patch: PublicationPatch) {
      if (row.status === 'canceled') return false;
      Object.assign(row, patch);
      return true;
    },
    async refreshToken() { return 'refresh-1'; },
    async markNeedsReconnect(id) { marked.push(id); },
    async video() { return { ref: 'r2://private/v.mp4', size }; },
    async readRange(_ref, start, end) { reads += 1; clock += 1000; return new Uint8Array(end - start + 1); },
    adapter: () => youtubeAdapter(cfg, yt.fetch),
  };
  return { yt, row, deps, marked, reads: () => reads };
}

describe('runPublication', () => {
  it('uploads in 8 MiB chunks and records the watch URL', async () => {
    const size = CHUNK_BYTES * 2 + 100;
    const h = harness(size);
    const r = await runPublication(h.deps, 'p1');
    expect(r).toEqual({ outcome: 'published', externalId: 'vid123' });
    expect(h.reads()).toBe(3);
    expect(h.row).toMatchObject({ status: 'published', external_url: 'https://www.youtube.com/watch?v=vid123', upload_url: null, locked_at: null, error: null });
    expect(h.yt.metadata[0]).toMatchObject({
      snippet: { title: 'Night Shift', categoryId: '10', tags: ['drill'] },
      status: { privacyStatus: 'unlisted', selfDeclaredMadeForKids: false },
    });
  });

  it('stops inside its time budget and the next run resumes where YouTube says it stopped', async () => {
    const size = CHUNK_BYTES * 3;
    const h = harness(size);
    const first = await runPublication(h.deps, 'p1', { budgetMs: 1500 });
    expect(first).toEqual({ outcome: 'paused', bytesSent: CHUNK_BYTES * 2 });
    expect(h.row).toMatchObject({ status: 'uploading', locked_at: null, bytes_sent: CHUNK_BYTES * 2 });
    const second = await runPublication(h.deps, 'p1');
    expect(second.outcome).toBe('published');
    expect(h.yt.started).toBe(1);
  });

  it('trusts the Range YouTube reports after a partial write', async () => {
    const size = CHUNK_BYTES * 2;
    const h = harness(size);
    h.yt.partialNext = 1000;
    expect((await runPublication(h.deps, 'p1')).outcome).toBe('published');
    expect(h.yt.received).toBe(size);
  });

  it('starts a new session when the old one is gone', async () => {
    const h = harness(1000, { status: 'uploading', upload_url: 'https://upload.example/session/old', bytes_total: 1000, bytes_sent: 500 });
    expect((await runPublication(h.deps, 'p1')).outcome).toBe('published');
    expect(h.yt.started).toBe(1);
  });

  it('a session for a different file size is not resumed', async () => {
    const h = harness(1000, { status: 'uploading', upload_url: 'https://upload.example/session/1', bytes_total: 999 });
    expect((await runPublication(h.deps, 'p1')).outcome).toBe('published');
    expect(h.yt.started).toBe(1);
  });

  it('quota is a permanent failure with a plain sentence, not a retry loop', async () => {
    const h = harness(1000);
    h.yt.fail.start = new Response(JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }] } }), { status: 403 });
    const r = await runPublication(h.deps, 'p1');
    expect(r).toEqual({ outcome: 'failed', error: YOUTUBE_ERROR_TEXT.quota });
    expect(h.row.status).toBe('failed');
  });

  it('a revoked grant fails the upload and marks the account for reconnecting', async () => {
    const h = harness(1000);
    h.yt.fail.refresh = new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 });
    const r = await runPublication(h.deps, 'p1');
    expect(r).toEqual({ outcome: 'failed', error: YOUTUBE_ERROR_TEXT.reconnect });
    expect(h.marked).toEqual(['a1']);
  });

  it('a 5xx keeps the row open and frees the claim; after MAX_ATTEMPTS it gives up', async () => {
    const h = harness(1000);
    h.yt.fail.chunk = new Response('', { status: 503 });
    const r = await runPublication(h.deps, 'p1');
    expect(r.outcome).toBe('retry');
    expect(h.row).toMatchObject({ status: 'uploading', locked_at: null });

    const g = harness(1000, { attempts: MAX_ATTEMPTS - 1 });
    g.yt.fail.chunk = new Response('', { status: 503 });
    expect((await runPublication(g.deps, 'p1')).outcome).toBe('failed');
    expect(g.row.error).toMatch(/kept failing/);
  });

  it('skips a row another driver holds, and stops when the producer cancels mid-upload', async () => {
    const held = harness(1000, { locked_at: new Date().toISOString() });
    expect(await runPublication(held.deps, 'p1')).toEqual({ outcome: 'skipped' });

    const h = harness(CHUNK_BYTES * 3);
    const save = h.deps.save;
    let chunks = 0;
    h.deps.save = async (id, patch) => {
      if (patch.bytes_sent && ++chunks === 1) h.row.status = 'canceled';
      return save(id, patch);
    };
    expect(await runPublication(h.deps, 'p1')).toEqual({ outcome: 'skipped' });
    expect(h.yt.received).toBe(CHUNK_BYTES);
  });

  it('fails clearly when the video or account is gone', async () => {
    const h = harness(1000);
    h.deps.video = async () => null;
    expect((await runPublication(h.deps, 'p1')).outcome).toBe('failed');
    expect(h.row.error).toMatch(/video for this upload was deleted/);

    const k = harness(1000);
    k.deps.refreshToken = async () => null;
    expect((await runPublication(k.deps, 'p1')).outcome).toBe('failed');
    expect(k.marked).toEqual(['a1']);
  });
});

describe('YouTube protocol helpers', () => {
  it('reads the Range header', () => {
    expect(receivedFromRange('bytes=0-1023')).toBe(1024);
    expect(receivedFromRange(null)).toBe(0);
  });
  it('a scheduled video is private with publishAt', () => {
    const r = videoResource({ title: 't', description: '', tags: [], privacy: 'public', publishAt: '2026-12-01T18:00:00+01:00', madeForKids: false });
    expect(r.status).toMatchObject({ privacyStatus: 'private', publishAt: '2026-12-01T17:00:00.000Z' });
  });
  it('maps Google errors to the producer’s words', async () => {
    const res = (status: number, reason: string) => new Response(JSON.stringify({ error: { errors: [{ reason }] } }), { status });
    expect((await errorFromResponse(res(403, 'uploadLimitExceeded'))).code).toBe('quota');
    expect((await errorFromResponse(res(403, 'youtubeSignupRequired'))).code).toBe('no_channel');
    expect((await errorFromResponse(res(400, 'invalidTitle'))).code).toBe('rejected');
    expect((await errorFromResponse(res(500, 'backendError'))).code).toBe('transient');
    expect((await errorFromResponse(res(401, 'authError'))).code).toBe('reconnect');
  });
});
