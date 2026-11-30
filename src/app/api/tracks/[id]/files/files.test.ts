/**
 * AUDIO-02b: song-level project files through the REAL routes. Ownership, the
 * database (a small in-memory fake) and storage are faked; the validation,
 * signature check, link rules, cleanup order and response shaping are the real
 * code.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { flpFixture, alsFixture } from '@/lib/projects/mocks/daw-fixtures';

const TID = '40000000-0000-4000-8000-0000000000a1';
const OTHER_TID = '40000000-0000-4000-8000-0000000000b2';
const PID = '40000000-0000-4000-8000-0000000000c3';
const OWNER = 'owner-1';
const PA_FLP = '50000000-0000-4000-8000-000000000001';
const PA_WAV = '50000000-0000-4000-8000-000000000002';
const PA_FOREIGN = '50000000-0000-4000-8000-000000000003';
const PA_2 = '50000000-0000-4000-8000-000000000004';
const BUCKET = 'priv';

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  stored: [] as string[],
  deleted: [] as string[],
  heads: new Map<string, Uint8Array>(),
  sizes: new Map<string, number>(),
  denied: false,
  seq: 0,
}));

function table(name: string): Row[] { return (state.tables[name] ??= []); }

function builder(name: string) {
  let op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  let payload: Row = {};
  const filters: Array<(r: Row) => boolean> = [];
  let order: { col: string; asc: boolean } | null = null;
  let lim = Infinity;
  const matches = () => table(name).filter((r) => filters.every((f) => f(r)));
  const run = (single: 'none' | 'single' | 'maybe') => {
    if (op === 'insert') {
      const row: Row = { id: `new-${++state.seq}`, created_at: 'now', updated_at: 'now', ...payload };
      if (name === 'track_files' && row.project_asset_id && table('track_files').some((r) => r.track_id === row.track_id && r.project_asset_id === row.project_asset_id)) {
        return { data: null, error: { code: '23505', message: 'duplicate' } };
      }
      table(name).push(row);
      return { data: row, error: null };
    }
    let rows = matches();
    if (op === 'update') { rows.forEach((r) => Object.assign(r, payload)); }
    if (op === 'delete') { state.tables[name] = table(name).filter((r) => !rows.includes(r)); return { data: null, error: null }; }
    if (order) { const { col, asc } = order; rows = [...rows].sort((a, b) => ((a[col] as number) - (b[col] as number)) * (asc ? 1 : -1)); }
    rows = rows.slice(0, lim).map((r) => ({ ...r })); // a real database answers with copies
    if (single === 'none') return { data: rows, error: null };
    return { data: rows[0] ?? null, error: null };
  };
  const q: Record<string, unknown> = {
    select: () => q,
    insert: (p: Row) => { op = 'insert'; payload = p; return q; },
    update: (p: Row) => { op = 'update'; payload = p; return q; },
    delete: () => { op = 'delete'; return q; },
    eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return q; },
    in: (c: string, v: unknown[]) => { filters.push((r) => v.includes(r[c])); return q; },
    not: (c: string, _o: string, v: unknown) => { filters.push((r) => r[c] !== v); return q; },
    order: (col: string, o?: { ascending?: boolean }) => { order = { col, asc: o?.ascending !== false }; return q; },
    limit: (n: number) => { lim = n; return q; },
    single: async () => run('single'),
    maybeSingle: async () => run('maybe'),
    then: (res: (v: unknown) => unknown) => res(run('none')),
  };
  return q;
}

vi.mock('@/lib/db', () => ({ isSupabaseConfigured: () => true }));
vi.mock('@/lib/log', () => ({ createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }) }));
vi.mock('@/lib/auth/ownership', () => ({
  requireRowOwnership: async (_t: string, id: string) => {
    const track = table('tracks').find((t) => t.id === id);
    if (state.denied || !track || track.user_id !== OWNER || track.org_id) {
      return { ok: false, res: new Response(JSON.stringify({ error: 'Not found' }), { status: 404 }) };
    }
    return { ok: true, userId: OWNER, admin: { from: (n: string) => builder(n) } };
  },
}));
vi.mock('@/lib/storage/project-assets', () => ({
  projectAssetBuckets: () => [BUCKET],
  storeProjectAsset: async (_b: Buffer, key: string) => { state.stored.push(key); return `r2://${BUCKET}/${key}`; },
  presignProjectAssetPut: async (key: string) => ({ uploadUrl: `https://up/${key}`, url: `r2://${BUCKET}/${key}` }),
  projectAssetSize: async (r: string) => state.sizes.get(r) ?? null,
  deleteProjectAssetObject: async (r: string) => { state.deleted.push(r); },
  readProjectAssetHead: async (r: string, n: number) => state.heads.get(r)?.subarray(0, n) ?? null,
  streamProjectAsset: async (_req: unknown, ref: string, o: { fileName: string }) =>
    new Response(ref, { headers: { 'content-disposition': `attachment; filename="${o.fileName}"`, 'x-content-type-options': 'nosniff' } }),
}));

import { GET as LIST, POST } from './route';
import { POST as PRESIGN } from './presign/route';
import { POST as LINK } from './link/route';
import { GET as CANDIDATES } from './candidates/route';
import { PUT, DELETE, PATCH } from './[fileId]/route';
import { GET as DOWNLOAD } from './[fileId]/download/route';
import { GET as META } from './[fileId]/meta/route';

const ctx = (id = TID, fileId?: string) => ({ params: Promise.resolve({ id, fileId: fileId as string }) });
const upload = (name: string, bytes: Uint8Array, id = TID) => {
  const form = new FormData();
  form.append('file', new File([bytes as BlobPart], name));
  return POST(new NextRequest('http://x', { method: 'POST', body: form }), ctx(id));
};
const json = (method: string, body: unknown) => new NextRequest('http://x', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

beforeEach(() => {
  state.tables = {
    tracks: [{ id: TID, user_id: OWNER }, { id: OTHER_TID, user_id: 'someone-else' }, { id: 'org-track', user_id: OWNER, org_id: 'org-1' }],
    projects: [{ id: PID, user_id: OWNER, name: 'Night Shift EP' }],
    project_tracks: [{ project_id: PID, track_id: TID }],
    project_assets: [
      { id: PA_FLP, project_id: PID, user_id: OWNER, label: 'Session', file_name: 'Night.flp', mime: 'application/octet-stream', size_bytes: 10, url: `r2://${BUCKET}/project-assets/${PID}/a.flp`, created_at: '1' },
      { id: PA_WAV, project_id: PID, user_id: OWNER, label: 'Ref', file_name: 'ref.wav', mime: 'audio/wav', size_bytes: 10, url: `r2://${BUCKET}/project-assets/${PID}/b.wav`, created_at: '2' },
    ],
    track_files: [],
  };
  state.stored.length = 0; state.deleted.length = 0; state.heads.clear(); state.sizes.clear(); state.denied = false; state.seq = 0;
});

describe('upload', () => {
  it('stores an FLP under the song folder, never in a portal, and never shows the reference', async () => {
    const res = await upload('Night Shift.flp', flpFixture({ version: '21.2.3.3586', bpm: 140 }));
    expect(res.status).toBe(201);
    expect(state.stored[0]).toMatch(new RegExp(`^track-files/${TID}/[A-Za-z0-9_-]+\\.flp$`));
    expect(table('track_files')[0]).toMatchObject({ user_id: OWNER, track_id: TID, file_name: 'Night Shift.flp', mime: 'application/octet-stream' });
    const text = JSON.stringify(await res.json());
    expect(text).not.toMatch(/r2:\/\/|"url"/);
    expect(text).toContain(`/api/tracks/${TID}/files/`);
  });

  it('refuses a renamed file and a non-session file: nothing stored or inserted', async () => {
    expect((await upload('fake.flp', new Uint8Array(Buffer.from('<html>')))).status).toBe(415);
    expect((await upload('fake.als', flpFixture())).status).toBe(415);
    expect((await upload('beat.wav', new Uint8Array(Buffer.from('RIFF....WAVE')))).status).toBe(415);
    expect(state.stored).toHaveLength(0);
    expect(table('track_files')).toHaveLength(0);
  });

  it('a registered object must be one THIS song presigned; a refused object is deleted', async () => {
    const foreign = `r2://${BUCKET}/track-files/${OTHER_TID}/abcdef12.flp`;
    expect((await POST(json('POST', { url: foreign, file_name: 'x.flp' }), ctx())).status).toBe(400);
    expect(state.deleted).not.toContain(foreign);

    const ref = `r2://${BUCKET}/track-files/${TID}/abcdef12.flp`;
    state.sizes.set(ref, 100);
    state.heads.set(ref, new Uint8Array(Buffer.from('<html>not a flp')));
    expect((await POST(json('POST', { url: ref, file_name: 'x.flp' }), ctx())).status).toBe(415);
    expect(state.deleted).toContain(ref);
    expect(table('track_files')).toHaveLength(0);
  });

  it('registers a good presigned object', async () => {
    const pre = await PRESIGN(json('POST', { file_name: 'Big.flp', size_bytes: 9_000_000 }), ctx());
    expect(pre.status).toBe(200);
    const { url } = await pre.json() as { url: string };
    expect(url).toMatch(new RegExp(`track-files/${TID}/`));
    state.sizes.set(url, 9_000_000);
    state.heads.set(url, flpFixture());
    const res = await POST(json('POST', { url, file_name: 'Big.flp' }), ctx());
    expect(res.status).toBe(201);
    expect(table('track_files')[0]).toMatchObject({ url });
  });

  it('presign refuses a non-session extension', async () => {
    expect((await PRESIGN(json('POST', { file_name: 'x.wav', size_bytes: 1000 }), ctx())).status).toBe(415);
  });

  it('is 404 for another producer\'s song and for an org song', async () => {
    expect((await upload('a.flp', flpFixture(), OTHER_TID)).status).toBe(404);
    expect((await upload('a.flp', flpFixture(), 'org-track')).status).toBe(404);
    expect((await LIST(new NextRequest('http://x'), ctx('org-track'))).status).toBe(404);
    expect(state.stored).toHaveLength(0);
  });
});

describe('link', () => {
  it('links a DAW file from a project that contains the song, without copying it', async () => {
    const res = await LINK(json('POST', { project_asset_id: PA_FLP }), ctx());
    expect(res.status).toBe(201);
    expect(table('track_files')[0]).toMatchObject({ project_asset_id: PA_FLP, track_id: TID });
    expect(table('track_files')[0].url).toBeUndefined();
    expect(state.stored).toHaveLength(0);
    const body = await res.json() as { file: { linked: boolean; project: { name: string } } };
    expect(body.file.linked).toBe(true);
    expect(body.file.project.name).toBe('Night Shift EP');
  });

  it('refuses a duplicate (409), a non-session file, another owner\'s file and a project without the song', async () => {
    expect((await LINK(json('POST', { project_asset_id: PA_FLP }), ctx())).status).toBe(201);
    expect((await LINK(json('POST', { project_asset_id: PA_FLP }), ctx())).status).toBe(409);
    expect((await LINK(json('POST', { project_asset_id: PA_WAV }), ctx())).status).toBe(404);
    table('project_assets').push({ id: PA_FOREIGN, project_id: PID, user_id: 'someone-else', label: 'x', file_name: 'x.flp', url: 'r2://priv/x', created_at: '3' });
    expect((await LINK(json('POST', { project_asset_id: PA_FOREIGN }), ctx())).status).toBe(404);
    state.tables.project_tracks = [];
    table('project_assets').push({ id: PA_2, project_id: PID, user_id: OWNER, label: 'y', file_name: 'y.als', url: 'r2://priv/y', created_at: '4' });
    expect((await LINK(json('POST', { project_asset_id: PA_2 }), ctx())).status).toBe(404);
  });

  it('candidates lists unlinked DAW files of the song\'s projects only', async () => {
    let body = await (await CANDIDATES(new NextRequest('http://x'), ctx())).json() as { candidates: Array<{ id: string }> };
    expect(body.candidates.map((c) => c.id)).toEqual([PA_FLP]);
    await LINK(json('POST', { project_asset_id: PA_FLP }), ctx());
    body = await (await CANDIDATES(new NextRequest('http://x'), ctx())).json() as { candidates: Array<{ id: string }> };
    expect(body.candidates).toEqual([]);
  });
});

describe('replace, remove, download, meta', () => {
  const addOwned = async () => {
    await upload('Night.flp', flpFixture({ version: '21.2.3.3586', bpm: 140 }));
    return table('track_files')[0].id as string;
  };

  it('replace stores the new object, switches the row, then deletes the OLD object', async () => {
    const id = await addOwned();
    const old = table('track_files')[0].url as string;
    const form = new FormData();
    form.append('file', new File([flpFixture({ bpm: 100 }) as BlobPart], 'Night v2.flp'));
    const res = await PUT(new NextRequest('http://x', { method: 'PUT', body: form }), ctx(TID, id));
    expect(res.status).toBe(200);
    expect(table('track_files')[0].url).not.toBe(old);
    expect(table('track_files')[0].file_name).toBe('Night v2.flp');
    expect(state.deleted).toEqual([old]);
  });

  it('a refused replacement leaves the file and its object alone', async () => {
    const id = await addOwned();
    const old = table('track_files')[0].url as string;
    const form = new FormData();
    form.append('file', new File([new Uint8Array(Buffer.from('<html>')) as BlobPart], 'bad.flp'));
    expect((await PUT(new NextRequest('http://x', { method: 'PUT', body: form }), ctx(TID, id))).status).toBe(415);
    expect(table('track_files')[0].url).toBe(old);
    expect(state.deleted).toHaveLength(0);
  });

  it('a link cannot be replaced here (409)', async () => {
    await LINK(json('POST', { project_asset_id: PA_FLP }), ctx());
    const id = table('track_files')[0].id as string;
    const form = new FormData();
    form.append('file', new File([flpFixture() as BlobPart], 'x.flp'));
    expect((await PUT(new NextRequest('http://x', { method: 'PUT', body: form }), ctx(TID, id))).status).toBe(409);
  });

  it('removing an owned file deletes its object; unlinking never touches the project file', async () => {
    const id = await addOwned();
    const ref = table('track_files')[0].url as string;
    expect((await DELETE(new NextRequest('http://x', { method: 'DELETE' }), ctx(TID, id))).status).toBe(200);
    expect(state.deleted).toEqual([ref]);
    expect(table('track_files')).toHaveLength(0);

    state.deleted.length = 0;
    await LINK(json('POST', { project_asset_id: PA_FLP }), ctx());
    const linkId = table('track_files')[0].id as string;
    const res = await DELETE(new NextRequest('http://x', { method: 'DELETE' }), ctx(TID, linkId));
    expect(await res.json()).toMatchObject({ unlinked: true });
    expect(state.deleted).toHaveLength(0);
    expect(table('project_assets')).toHaveLength(2);
  });

  it('rename changes only the label, scoped to this song', async () => {
    const id = await addOwned();
    const res = await PATCH(json('PATCH', { label: 'Final session' }) as NextRequest, ctx(TID, id));
    expect(res.status).toBe(200);
    expect(table('track_files')[0].label).toBe('Final session');
    expect((await PATCH(json('PATCH', { label: 'x' }) as NextRequest, ctx(TID, 'nope'))).status).toBe(404);
  });

  it('download is an attachment; a link streams the project file; a stranger is 404', async () => {
    const id = await addOwned();
    const res = await DOWNLOAD(new NextRequest('http://x'), ctx(TID, id));
    expect(res.headers.get('content-disposition')).toMatch(/^attachment/);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    await LINK(json('POST', { project_asset_id: PA_FLP }), ctx());
    const linkId = table('track_files')[1].id as string;
    expect(await (await DOWNLOAD(new NextRequest('http://x'), ctx(TID, linkId))).text()).toBe(`r2://${BUCKET}/project-assets/${PID}/a.flp`);
    expect((await DOWNLOAD(new NextRequest('http://x'), ctx(OTHER_TID, id))).status).toBe(404);
  });

  it('meta answers exactly app / appVersion / bpm and is no-store', async () => {
    const id = await addOwned();
    const ref = table('track_files')[0].url as string;
    state.heads.set(ref, flpFixture({ version: '21.2.3.3586', bpm: 140 }));
    const res = await META(new NextRequest('http://x'), ctx(TID, id));
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const body = await res.json() as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(['app', 'appVersion', 'bpm']);
    expect(body.bpm).toBe(140);
  });

  it('GET lists the song\'s files with links first-class and no stored reference', async () => {
    await addOwned();
    await LINK(json('POST', { project_asset_id: PA_FLP }), ctx());
    const res = await LIST(new NextRequest('http://x'), ctx());
    const body = await res.json() as { files: Array<{ linked: boolean }> };
    expect(body.files.map((f) => f.linked)).toEqual([false, true]);
    expect(JSON.stringify(body)).not.toMatch(/r2:\/\/|local:\/\//);
  });
});

void alsFixture;
