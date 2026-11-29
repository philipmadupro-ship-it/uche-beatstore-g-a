/**
 * Beat videos on a share page: a Video button appears on exactly the rows
 * whose beat has a video, the dialog plays it (Reel / Wide switch), and
 * Download video is offered only when the link allows downloads.
 *
 * The share APIs and the video files are mocked: this is about what the PAGE
 * does with the videos route's answer. The gating (grants, password, the
 * download rule, the preview-length rule) is covered by the route tests in
 * src/app/api/share/[token]/videos/videos.test.ts.
 *
 * E2E_VIDEO_TALL / E2E_VIDEO_WIDE point at real MP4s to play; without them a
 * tiny placeholder is served and only the controls are checked.
 * E2E_SCREENSHOT_DIR, when set, saves a screenshot of each step.
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const TOKEN = 'e2eShareVid01';
const ONE = '11111111-1111-4111-8111-111111111111';
const TWO = '22222222-2222-4222-8222-222222222222';
const TALL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const WIDE = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SHOTS = process.env.E2E_SCREENSHOT_DIR;

const tracks = [
  { id: ONE, title: 'Night Shift', bpm: 140 },
  { id: TWO, title: 'Cold Front', bpm: 92 },
].map((t) => ({
  ...t, type: 'beat', audio_url: '/e2e-share-tone.wav', peaks_url: null, cover_url: null, duration_seconds: 150,
  key: 'F', scale: 'minor', lyrics: null, description: null, lease_price_usd: null, exclusive_price_usd: null,
}));

const json = (status: number, body: unknown) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const fileOr = (p: string | undefined) => (p && fs.existsSync(p) ? fs.readFileSync(p) : Buffer.from([0, 0, 0, 8, 0x66, 0x74, 0x79, 0x70]));

async function stub(page: Page, allowDownloads: boolean) {
  const tall = fileOr(process.env.E2E_VIDEO_TALL);
  const wide = fileOr(process.env.E2E_VIDEO_WIDE);
  const saved: string[] = [];
  await page.route(/\/e2e-share-tone\.wav/, (r) => r.fulfill({ status: 200, contentType: 'audio/wav', body: Buffer.alloc(44) }));
  await page.route(/\/api\/tracks\/[^/]+\/heatmap/, (r) => r.fulfill(json(200, { heatmap: [] })));
  await page.route(new RegExp(`/api/projects/share/${TOKEN}/comments`), (r) => r.fulfill(json(200, { comments: [] })));
  await page.route(new RegExp(`/api/projects/share/${TOKEN}(\\?.*)?$`), (r) => r.fulfill(json(200, {
    share: { token: TOKEN, role: 'viewer', allow_downloads: allowDownloads, full_playback: true, expires_at: null, label: 'For Nova', recipient_kind: 'rapper', sales_enabled: false },
    project: { id: 'p1', name: 'Winter Pack', cover_url: null, description: 'Two beats for the session.', bpm_target: null, key_target: null, status: 'active' },
    tracks, creator: null, licenses: [], stems: [], artworkTheme: null,
  })));
  await page.route(new RegExp(`/api/share/${TOKEN}/videos\\?`), (r) => {
    const ids = new URL(r.request().url()).searchParams.get('track_ids') ?? '';
    expect(ids.split(',').sort()).toEqual([ONE, TWO].sort());
    const v = (id: string, aspect: string) => ({
      id, aspect, lengthSeconds: 12,
      src: `/api/share/${TOKEN}/video/${id}?expires=9999999999&sig=x`,
      ...(allowDownloads ? { downloadSrc: `/api/share/${TOKEN}/video/${id}?download=1&expires=9999999999&sig=y` } : {}),
    });
    return r.fulfill(json(200, { videos: { [ONE]: [v(TALL, '9:16'), v(WIDE, '16:9')] } }));
  });
  await page.route(new RegExp(`/api/share/${TOKEN}/video/`), (r) => {
    const u = new URL(r.request().url());
    const isTall = u.pathname.endsWith(TALL);
    if (u.searchParams.get('download') === '1') {
      saved.push(u.pathname);
      return r.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'content-disposition': 'attachment; filename="Night Shift - 9x16.mp4"' }, body: isTall ? tall : wide });
    }
    return r.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'content-disposition': 'inline', 'accept-ranges': 'none' }, body: isTall ? tall : wide });
  });
  return { saved };
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, name) });
}

/** Show a real frame rather than the first (often black) one: play it, muted, for a moment. */
async function settleVideo(page: Page) {
  if (!process.env.E2E_VIDEO_TALL) return;
  await page.locator('[data-testid="beat-video-dialog"] video').evaluate((el: HTMLVideoElement) => new Promise<void>((done) => {
    el.muted = true;
    const go = () => { void el.play().catch(() => undefined); setTimeout(() => { el.pause(); done(); }, 2500); };
    if (el.readyState >= 2) go(); else el.addEventListener('canplay', go, { once: true });
    setTimeout(done, 10_000);
  }));
}

test.describe('beat video on a share link', () => {
  test('Video on the row that has one; plays; Reel / Wide; Download when allowed', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const h = await stub(page, true);
    await page.goto(`/projects/share/${TOKEN}`);
    const rowOne = page.getByTestId('share-track-row').filter({ hasText: 'Night Shift' });
    const rowTwo = page.getByTestId('share-track-row').filter({ hasText: 'Cold Front' });
    await expect(rowOne.getByTestId('beat-video-button')).toBeVisible({ timeout: 20_000 });
    await expect(rowTwo.getByTestId('beat-video-button')).toHaveCount(0);
    await shot(page, '1-share-row-video-button.png');

    await rowOne.getByTestId('beat-video-button').click();
    const dialog = page.getByTestId('beat-video-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('video')).toHaveAttribute('src', new RegExp(`/video/${TALL}\\?`));
    await settleVideo(page);
    await shot(page, '2-share-video-reel.png');

    await dialog.getByRole('button', { name: 'Wide 16:9' }).click();
    await expect(dialog.locator('video')).toHaveAttribute('src', new RegExp(`/video/${WIDE}\\?`));
    await settleVideo(page);
    await shot(page, '3-share-video-wide.png');

    await dialog.getByRole('button', { name: 'Reel 9:16' }).click();
    // The link is the signed download grant the route minted (a plain <a download>:
    // the server's attachment header names the file, see the route tests).
    await settleVideo(page);
    const link = dialog.getByTestId('beat-video-download');
    await expect(link).toHaveAttribute('href', new RegExp(`/video/${TALL}\\?download=1&`));
    await expect(link).toHaveAttribute('download', '');
    await shot(page, '3b-share-video-download-button.png');
    void h;
  });

  test('downloads off: watch only, and the dialog says so', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stub(page, false);
    await page.goto(`/projects/share/${TOKEN}`);
    const rowOne = page.getByTestId('share-track-row').filter({ hasText: 'Night Shift' });
    await rowOne.getByTestId('beat-video-button').click({ timeout: 20_000 });
    const dialog = page.getByTestId('beat-video-dialog');
    await expect(dialog.getByTestId('beat-video-download')).toHaveCount(0);
    await expect(dialog.getByText('Downloads are off for this link.')).toBeVisible();
    await settleVideo(page);
    await shot(page, '4-share-video-phone-downloads-off.png');
  });
});
