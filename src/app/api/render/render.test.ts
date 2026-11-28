/**
 * The cloud-render WORKER routes through their real handlers. The token check
 * and the database are faked; ownership scoping (user + running), the
 * visualizer-belongs-to-the-job's-track rule and response shaping are real.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const JOB = '60000000-0000-4000-8000-0000000000e1';
const VIZ = '50000000-0000-4000-8000-0000000000e1';
const TRACK = '40000000-0000-4000-8000-0000000000e1';

const state = vi.hoisted(() => ({
  authed: true,
  claim: [] as Array<Record<string, unknown>>,
  claimError: null as null | { code: string; message: string },
  running: null as null | Record<string, unknown>,
  viz: null as null | Record<string, unknown>,
  updated: null as null | Record<string, unknown>,
  updates: [] as Array<Record<string, unknown>>,
  filters: [] as Array<[string, unknown]>,
  trackRow: { audio_url: 'r2://priv/a.mp3', wav_url: 'r2://priv/a.wav', title: 'Night Shift', org_id: null } as null | Record<string, unknown>,
  streamed: [] as string[],
}));

vi.mock('@/lib/log', () => ({ createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }) }));
vi.mock('@/lib/db', () => ({ isSupabaseConfigured: () => true }));
vi.mock('@/lib/audio/stream-source', () => ({
  streamAudioSource: async (_r: unknown, src: string) => { state.streamed.push(src); return new Response('audio', { status: 200, headers: { 'content-type': 'audio/wav' } }); },
}));
vi.mock('@/lib/visualizers/auth', () => ({
  requireRenderWorker: async () => {
    if (!state.authed) return { ok: false, res: NextResponse.json({ error: 'Invalid token' }, { status: 401 }) };
    return {
      ok: true,
      userId: 'owner',
      admin: {
        rpc: async () => ({ data: state.claim, error: state.claimError }),
        from: (table: string) => {
          const q: Record<string, unknown> = {};
          Object.assign(q, {
            select: () => q,
            eq: (c: string, v: unknown) => { state.filters.push([c, v]); return q; },
            update: (patch: Record<string, unknown>) => { state.updates.push(patch); return q; },
            maybeSingle: async () => {
              if (table === 'tracks') return { data: state.trackRow, error: null };
              if (table === 'track_visualizers') return { data: state.viz, error: null };
              // the job table: a read of the running job, or the result of an UPDATE ... RETURNING
              return { data: state.updates.length ? state.updated : state.running, error: null };
            },
          });
          return q;
        },
      },
    };
  },
}));

import { POST as CLAIM } from './claim/route';
import { GET as AUDIO } from './jobs/[id]/audio/route';
import { POST as HEARTBEAT } from './jobs/[id]/heartbeat/route';
import { POST as COMPLETE } from './jobs/[id]/complete/route';
import { POST as FAIL } from './jobs/[id]/fail/route';

const ctx = { params: Promise.resolve({ id: JOB }) };
const post = (body?: unknown) => new NextRequest('http://x/api/render', { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
const runningJob = { id: JOB, track_id: TRACK, status: 'running', user_id: 'owner' };

beforeEach(() => {
  Object.assign(state, {
    authed: true, claim: [], claimError: null, running: { ...runningJob }, viz: { id: VIZ }, updated: { id: JOB },
    updates: [], filters: [], streamed: [], trackRow: { audio_url: 'r2://priv/a.mp3', wav_url: 'r2://priv/a.wav', title: 'Night Shift', org_id: null },
  });
});

describe('POST /api/render/claim', () => {
  it('204 when there is no work', async () => {
    expect((await CLAIM(post())).status).toBe(204);
  });
  it('hands the worker its job, with the track title and an audio path, and nothing else of the row', async () => {
    state.claim = [{ id: JOB, track_id: TRACK, status: 'running', aspect: '9:16', length_s: 30, look: 'exe', stage: 'rubedo', title: null, cue_sheet: null, attempts: 1, user_id: 'owner' }];
    const res = await CLAIM(post());
    const { job } = await res.json();
    expect(job).toMatchObject({ id: JOB, trackId: TRACK, title: 'Night Shift', aspect: '9:16', lengthSeconds: 30, stage: 'rubedo', audioPath: `/api/render/jobs/${JOB}/audio` });
    expect(JSON.stringify(job)).not.toContain('owner');
  });
  it('names migration 208 when the claim function is missing', async () => {
    state.claimError = { code: 'PGRST202', message: 'Could not find the function' };
    const res = await CLAIM(post());
    expect(res.status).toBe(503);
    expect((await res.json()).migration).toBe('208');
  });
  it('401 without a worker token', async () => {
    state.authed = false;
    expect((await CLAIM(post())).status).toBe(401);
  });
});

describe('GET /api/render/jobs/[id]/audio', () => {
  it('streams the WAV of a running job of the token owner', async () => {
    const res = await AUDIO(new NextRequest('http://x/a'), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(state.streamed).toEqual(['r2://priv/a.wav']);
    expect(state.filters).toContainEqual(['user_id', 'owner']);
    expect(state.filters).toContainEqual(['status', 'running']);
  });
  it('falls back to the master when there is no WAV', async () => {
    state.trackRow = { audio_url: 'r2://priv/a.mp3', wav_url: null, title: 't', org_id: null };
    await AUDIO(new NextRequest('http://x/a'), ctx);
    expect(state.streamed).toEqual(['r2://priv/a.mp3']);
  });
  it.each([
    ['a job that is not running (canceled / done / someone else\'s)', () => { state.running = null; }],
    ['an organization recording', () => { state.trackRow = { audio_url: 'r2://priv/a.mp3', wav_url: null, title: 't', org_id: 'org-1' }; }],
  ])('404s for %s and reads no audio', async (_n, arrange) => {
    arrange();
    expect((await AUDIO(new NextRequest('http://x/a'), ctx)).status).toBe(404);
    expect(state.streamed).toEqual([]);
  });
});

describe('heartbeat / complete / fail', () => {
  it('heartbeat keeps a running job and tells a canceled worker to stop', async () => {
    expect((await HEARTBEAT(post(), ctx)).status).toBe(200);
    state.updated = null;
    const res = await HEARTBEAT(post(), ctx);
    expect(res.status).toBe(409);
    expect((await res.json()).canceled).toBe(true);
  });
  it('complete ties the job to a video of the same track and owner', async () => {
    const res = await COMPLETE(post({ visualizer_id: VIZ }), ctx);
    expect(res.status).toBe(200);
    expect(state.updates.at(-1)).toMatchObject({ status: 'done', visualizer_id: VIZ });
    expect(state.filters).toContainEqual(['track_id', TRACK]);
  });
  it('complete refuses a video that is not on this job\'s beat', async () => {
    state.viz = null;
    expect((await COMPLETE(post({ visualizer_id: VIZ }), ctx)).status).toBe(404);
    expect(state.updates).toEqual([]);
  });
  it('complete after a cancel is 409 and writes nothing', async () => {
    state.running = null;
    expect((await COMPLETE(post({ visualizer_id: VIZ }), ctx)).status).toBe(409);
    expect(state.updates).toEqual([]);
  });
  it('complete rejects a malformed body', async () => {
    expect((await COMPLETE(post({ visualizer_id: 'nope' }), ctx)).status).toBe(400);
  });
  it('fail records the reason, only while running', async () => {
    const res = await FAIL(post({ error: 'ffmpeg exited 1' }), ctx);
    expect(res.status).toBe(200);
    expect(state.updates.at(-1)).toMatchObject({ status: 'failed', error: 'ffmpeg exited 1' });
    state.updated = null;
    expect((await FAIL(post({ error: 'again' }), ctx)).status).toBe(409);
    expect((await FAIL(post({ error: 'x'.repeat(501) }), ctx)).status).toBe(400);
  });
});
