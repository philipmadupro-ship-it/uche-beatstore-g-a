// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';

vi.mock('@/hooks/useToast', () => ({ toast: { error: vi.fn(), success: vi.fn() }, confirmToast: vi.fn().mockResolvedValue(true) }));
vi.mock('@/hooks/useOfflineCache', () => ({ useOfflineCache: () => ({ cached: [] }) }));

import { TrackFilesSection } from './TrackFilesSection';

const T = '40000000-0000-4000-8000-0000000000a1';
const res = (body: unknown, status = 200) => ({ ok: status < 300, status, json: () => Promise.resolve(body) });
const view = (over: Record<string, unknown> = {}) => ({
  id: 'f1', track_id: T, label: 'Night Shift', file_name: 'Night.flp', mime: null, size_bytes: 10, position: 0, created_at: 'x',
  linked: false, project: null, downloadUrl: `/api/tracks/${T}/files/f1/download`, ...over,
});

let files: unknown[];
let calls: Array<[string, RequestInit | undefined]>;
beforeEach(() => {
  files = [];
  calls = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push([url, init]);
    if (url.endsWith('/meta')) return res({ app: 'FL Studio', appVersion: '21.2', bpm: 140 });
    if (url.endsWith('/candidates')) return res({ candidates: [{ id: 'pa1', label: 'Session', file_name: 'x.als', project: { id: 'p', name: 'EP' } }] });
    if (url.endsWith('/link')) { files = [view({ id: 'l1', linked: true, project: { id: 'p', name: 'EP' } })]; return res({ file: files[0] }, 201); }
    if (init?.method === 'DELETE') { files = []; return res({ ok: true }); }
    return res({ files });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('TrackFilesSection — song project files', () => {
  it('shows "Project file · FL Studio 21 · 140 BPM" style details with Download, Replace and Remove', async () => {
    files = [view()];
    render(<TrackFilesSection trackId={T} />);
    const row = await screen.findByTestId('song-file-f1');
    await waitFor(() => expect(row.textContent).toMatch(/Project file · FL Studio 21\.2 · 140 BPM/));
    expect(screen.getByTestId('song-file-download-f1').getAttribute('href')).toBe(`/api/tracks/${T}/files/f1/download`);
    expect(screen.getByTestId('song-file-replace-f1')).toBeTruthy();
    expect(screen.getByTestId('song-file-remove-f1').textContent).toBe('Remove');
  });

  it('a link says where it lives, cannot be replaced and is unlinked, not deleted', async () => {
    files = [view({ linked: true, project: { id: 'p', name: 'Night Shift EP' } })];
    render(<TrackFilesSection trackId={T} />);
    const row = await screen.findByTestId('song-file-f1');
    expect(row.textContent).toMatch(/in Night Shift EP/);
    expect(screen.queryByTestId('song-file-replace-f1')).toBeNull();
    fireEvent.click(screen.getByTestId('song-file-remove-f1'));
    await waitFor(() => expect(calls.some(([u, i]) => u.endsWith('/files/f1') && i?.method === 'DELETE')).toBe(true));
  });

  it('Link from project offers the candidates and links the chosen one', async () => {
    render(<TrackFilesSection trackId={T} />);
    fireEvent.click(await screen.findByTestId('song-file-link'));
    fireEvent.click(await screen.findByTestId('song-file-link-pa1'));
    await waitFor(() => expect(screen.getByTestId('song-file-l1')).toBeTruthy());
    const post = calls.find(([u]) => u.endsWith('/files/link'));
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ project_asset_id: 'pa1' });
  });

  it('renders nothing for the song files before migration 211 is applied (and no master to list)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => res({ schemaReady: false, files: [] })));
    const { container } = render(<TrackFilesSection trackId={T} />);
    await waitFor(() => expect(container.innerHTML).toBe(''));
    expect(screen.queryByTestId('song-project-files')).toBeNull();
  });
});
