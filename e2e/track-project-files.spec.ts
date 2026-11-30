import { expect, test } from '@playwright/test';
import { startStubSupabase, signInCookie, stubSupabaseConfigured } from './fixtures/stub-supabase';

/**
 * AUDIO-02b: a DAW project file attached to a SONG, in the track drawer's Files
 * section. /api is stubbed (the route rules — signature check, link membership,
 * cleanup order — are covered by src/app/api/tracks/[id]/files/files.test.ts),
 * so this asserts what the producer sees and which owner-gated requests the
 * drawer makes: upload, link from a project, details, download, unlink / remove.
 * Signs in through the stub Supabase like project-daw-files.spec.ts.
 */
let stub: Awaited<ReturnType<typeof startStubSupabase>> = null;
test.beforeAll(async () => {
  if (stubSupabaseConfigured()) stub = await startStubSupabase();
});
test.afterAll(async () => {
  await stub?.close();
});

const T = '70000000-0000-4000-8000-000000000001';
const P = '40000000-0000-4000-8000-0000000000a1';
const F = `/api/tracks/${T}/files`;
const now = new Date().toISOString();
const track = { id: T, user_id: 'local-user', title: 'Night Shift', type: 'beat', audio_url: 'r2://priv/t.mp3', wav_url: null, bpm: 140, key: 'F', scale: 'minor', stems_status: 'none', duration_seconds: 120, created_at: now, state: 'WIP' };
const owned = { id: 'f1', track_id: T, label: 'Night Shift', file_name: 'Night Shift.flp', mime: 'application/octet-stream', size_bytes: 2_621_440, position: 0, created_at: now, linked: false, project: null, downloadUrl: `${F}/f1/download` };
const linked = { id: 'f2', track_id: T, label: 'Night Shift (Ableton)', file_name: 'Night Shift.als', mime: 'application/octet-stream', size_bytes: 1_048_576, position: 1, created_at: now, linked: true, project: { id: P, name: 'Night Drive EP' }, downloadUrl: `${F}/f2/download` };

test.beforeEach(async ({ page, context, baseURL }) => {
  if (stub) await context.addCookies([signInCookie(baseURL!)]);
  await page.route('**/api/tracks?*', (r) => r.fulfill({ json: [track] }));
  await page.route('**/api/tracks', (r) => r.fulfill({ json: [track] }));
  await page.route(`**/api/tracks/${T}`, (r) => r.fulfill({ json: track }));
  await page.route(`**/api/projects/${P}`, (r) => r.fulfill({ json: { project: { id: P, name: 'Night Drive EP', status: 'active', tags: [], price_usd: null, created_at: now } } }));
  await page.route(`**/api/projects/${P}/assets`, (r) => r.fulfill({ json: { schemaReady: true, sharedWithArtists: false, assets: [] } }));
});

async function openDrawer(page: import('@playwright/test').Page) {
  await page.goto(`/projects/${P}`);
  await page.getByRole('button', { name: 'Track actions' }).first().click();
  await page.getByRole('menuitem', { name: /View details/ }).click();
  await expect(page.getByTestId('track-files')).toBeVisible();
}

test('upload, link, details and remove a song project file from the drawer', async ({ page }) => {
  let files: unknown[] = [];
  const calls: string[] = [];
  await page.route(`**${F}`, async (route) => {
    const req = route.request();
    if (req.method() === 'POST') {
      expect(req.postData() ?? '').toContain('Night Shift.flp');
      files = [owned];
      calls.push('upload');
      return route.fulfill({ status: 201, json: { file: owned } });
    }
    return route.fulfill({ json: { files } });
  });
  await page.route(`**${F}/f1/meta`, (r) => r.fulfill({ json: { app: 'FL Studio', appVersion: '21.2', bpm: 140 }, headers: { 'cache-control': 'private, no-store' } }));
  await page.route(`**${F}/f2/meta`, (r) => r.fulfill({ json: { app: 'Ableton Live', appVersion: '12.0', bpm: 140 } }));
  await page.route(`**${F}/candidates`, (r) => r.fulfill({ json: { candidates: [{ id: 'c1', label: 'Night Shift (Ableton)', file_name: 'Night Shift.als', project: { id: P, name: 'Night Drive EP' } }] } }));
  await page.route(`**${F}/link`, (r) => {
    expect(JSON.parse(r.request().postData() ?? '{}')).toEqual({ project_asset_id: 'c1' });
    files = [owned, linked];
    calls.push('link');
    return r.fulfill({ status: 201, json: { file: linked } });
  });
  await page.route(`**${F}/f2`, (r) => {
    if (r.request().method() === 'DELETE') {
      files = [owned];
      calls.push('unlink');
      return r.fulfill({ json: { ok: true, unlinked: true } });
    }
    return r.fallback();
  });

  await openDrawer(page);
  await expect(page.getByTestId('song-project-files')).toContainText('No DAW project attached to this song.');

  // Upload from the drawer.
  await page.getByTestId('song-file-input').setInputFiles({ name: 'Night Shift.flp', mimeType: 'application/octet-stream', buffer: Buffer.from('FLhd\0\0\0\0') });
  const row = page.getByTestId('song-file-f1');
  await expect(row).toBeVisible();
  await expect(row).toContainText('Project file · FL Studio 21.2 · 140 BPM');
  await expect(page.getByTestId('song-file-download-f1')).toHaveAttribute('href', `${F}/f1/download`);
  await expect(page.getByTestId('song-file-replace-f1')).toBeVisible();

  // Link a DAW file that already lives in one of the song's projects.
  await page.getByTestId('song-file-link').click();
  await page.getByTestId('song-file-link-c1').click();
  const link = page.getByTestId('song-file-f2');
  await expect(link).toContainText('Ableton Live 12.0');
  await expect(link).toContainText('in Night Drive EP');
  await expect(page.getByTestId('song-file-replace-f2')).toHaveCount(0);
  await expect(page.getByTestId('song-file-remove-f2')).toHaveText('Unlink');

  // Unlinking asks first, then leaves the owned file alone.
  await page.getByTestId('song-file-remove-f2').click();
  await page.getByRole('button', { name: 'Unlink' }).last().click();
  await expect(page.getByTestId('song-file-f2')).toHaveCount(0);
  await expect(page.getByTestId('song-file-f1')).toBeVisible();
  expect(calls).toEqual(['upload', 'link', 'unlink']);
});

test('nothing about song files shows before migration 211 is applied', async ({ page }) => {
  await page.route(`**${F}`, (r) => r.fulfill({ json: { schemaReady: false, files: [] } }));
  await page.goto(`/projects/${P}`);
  await page.getByRole('button', { name: 'Track actions' }).first().click();
  await page.getByRole('menuitem', { name: /View details/ }).click();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('song-project-files')).toHaveCount(0);
});
