/**
 * Project playback behaves like one music player (STORE-07).
 *
 * Two defects this pins, both seen in a browser against the old code:
 *   - A bought bundle's delivery page (/store/projects/access/[token]) drives
 *     the global player — Play all, every row — but the store layout did not
 *     mount the player there. Play all flipped to "Pause" and nothing played:
 *     there was no <audio> element on the page at all.
 *   - Leaving the player's layout (bundle → Buy bundle → checkout) removes its
 *     <audio>, which stops, but the store still said "playing". Coming Back
 *     mounted a new element that started on its own from 0:00.
 *
 * Plus the invariant the task asks for: across play / pause / seek / switch /
 * navigate away and back, there is never more than one audible element.
 *
 * The local fixture store has no projects or access links, so those two API
 * responses are stubbed. The pages, layout and player are real.
 *
 * The last block leaves the DASHBOARD for a share page in the same tab. Every
 * dashboard entry point opens a share in a new tab, so in one tab this is
 * always a full page load (a pasted URL), and Back reloads the dashboard.
 */
import { test, expect, type Page } from '@playwright/test';
import { startStubSupabase, signInCookie, stubSupabaseConfigured } from './fixtures/stub-supabase';

const BUNDLE_ID = 'e2e-playback-bundle';
const ACCESS_TOKEN = 'e2e-playback-token';
const SECONDS = 30;

const track = (n: number) => ({
  id: `e2e-playback-${n}`,
  title: `PLAYBACK ${n}`,
  type: 'beat',
  audio_url: `/e2e-playback-${n}.wav`,
  wav_url: null,
  peaks_url: null,
  cover_url: null,
  duration_seconds: SECONDS,
  bpm: 140,
  key: 'F',
  scale: 'minor',
  lease_price_usd: 30,
  exclusive_price_usd: 300,
  free_download_enabled: false,
});

const payload = {
  project: {
    id: BUNDLE_ID,
    name: 'Playback Bundle',
    cover_url: null,
    description: 'Fixture bundle for the playback spec.',
    price_usd: 49,
    store_featured: true,
    created_at: '2026-09-01T00:00:00.000Z',
  },
  tracks: [track(1), track(2), track(3)],
  creator: { display_name: 'E2E Producer', accent_color: null },
  artworkTheme: null,
};

/**
 * The public bundle page as production serves it: the player streams a short
 * preview clip while `duration_seconds` is the full beat (75 s of 179 s there).
 * With the two equal, a resume computed from the wrong one looked correct —
 * that is how #40 shipped one that landed ~2.4x too far into the clip.
 */
const storePayload = {
  ...payload,
  tracks: payload.tracks.map((t) => ({ ...t, duration_seconds: SECONDS * 3 })),
};

/** Quiet 8 kHz mono PCM, long enough to seek around in. */
function toneWav(seconds = SECONDS, rate = 8000): Buffer {
  const samples = seconds * rate;
  const buf = Buffer.alloc(44 + samples);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + samples, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate, 28);
  buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34);
  buf.write('data', 36); buf.writeUInt32LE(samples, 40);
  for (let i = 0; i < samples; i++) buf[44 + i] = 128 + Math.round(4 * Math.sin((2 * Math.PI * 220 * i) / rate));
  return buf;
}

async function stub(page: Page) {
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route(`**/api/store/projects/${BUNDLE_ID}`, (route) => route.fulfill(json(storePayload)));
  await page.route(`**/api/store/projects/access/${ACCESS_TOKEN}`, (route) => route.fulfill(json(payload)));
  // With Range support, as the real delivery and preview routes have: Chromium
  // cannot seek a media resource served without it, and restarts at 0:00.
  const wav = toneWav();
  await page.route('**/e2e-playback-*.wav', (route) => {
    const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers()['range'] ?? '');
    if (!range) {
      return route.fulfill({
        status: 200, contentType: 'audio/wav', body: wav, headers: { 'accept-ranges': 'bytes' },
      });
    }
    const start = Number(range[1]);
    const end = range[2] ? Math.min(Number(range[2]), wav.length - 1) : wav.length - 1;
    return route.fulfill({
      status: 206,
      contentType: 'audio/wav',
      body: wav.subarray(start, end + 1),
      headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${wav.length}` },
    });
  });
}

interface AudioState { src: string; paused: boolean; time: number }

function audios(page: Page): Promise<AudioState[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('audio')).map((a) => ({
      src: a.currentSrc || a.src,
      paused: a.paused,
      time: a.currentTime,
    })),
  );
}

async function audible(page: Page): Promise<AudioState[]> {
  return (await audios(page)).filter((a) => !a.paused);
}

/** Exactly one element is playing, it is `n`, and it is past `after` seconds. */
async function expectPlaying(page: Page, n: number, after = 0.3) {
  await expect
    .poll(async () => {
      const on = await audible(page);
      return on.length === 1 && on[0].src.includes(`e2e-playback-${n}.wav`) && on[0].time > after;
    })
    .toBe(true);
}

async function expectSilent(page: Page) {
  await expect.poll(async () => (await audible(page)).length).toBe(0);
}

test.describe('project playback', () => {
  test('delivery page: play all, pause, seek and switch tracks through one player', async ({ page }) => {
    await stub(page);
    await page.goto(`/store/projects/access/${ACCESS_TOKEN}`);
    await expect(page.getByRole('heading', { name: 'Playback Bundle' })).toBeVisible();

    await page.getByRole('button', { name: 'Play all' }).click();
    await expectPlaying(page, 1);
    // The player bar is there to control it.
    await expect(page.getByRole('button', { name: 'Next track' }).first()).toBeVisible();

    // Pause from the page's own control; the bar follows.
    await page.getByRole('button', { name: 'Pause', exact: true }).first().click();
    await expectSilent(page);
    await expect(page.getByRole('button', { name: 'Play all' })).toBeVisible();

    // Resume and seek forward with the player's keyboard shortcut.
    await page.getByRole('button', { name: 'Play all' }).click();
    await expectPlaying(page, 1);
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    const before = (await audible(page))[0].time;
    await page.keyboard.press('ArrowRight'); // +5 s
    await expect.poll(async () => (await audible(page))[0]?.time ?? 0).toBeGreaterThan(before + 4);
    expect(await audios(page)).toHaveLength(1);

    // Switch tracks from the bar: the same single element moves on.
    await page.getByRole('button', { name: 'Next track' }).first().click();
    await expectPlaying(page, 2, 0.1);
    expect(await audios(page)).toHaveLength(1);
  });

  test('bundle page: browsing away and back inside the store keeps one continuous stream', async ({ page }) => {
    await stub(page);
    await page.goto(`/store/projects/${BUNDLE_ID}`);
    await expect(page.getByRole('heading', { name: 'Playback Bundle' })).toBeVisible();
    await page.getByRole('button', { name: 'Preview' }).click();
    await expectPlaying(page, 1, 1);
    const t0 = (await audible(page))[0].time;

    await page.getByRole('link', { name: 'E2E Producer' }).first().click();
    await expect(page).toHaveURL(/\/store\/producer\//);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Playback Bundle' })).toBeVisible();

    // Same track, still moving forward — never restarted, never doubled.
    await expectPlaying(page, 1, t0);
    expect(await audios(page)).toHaveLength(1);
  });

  test('bundle page → checkout → Back: stops honestly, then resumes where it was on request', async ({ page }) => {
    await stub(page);
    await page.goto(`/store/projects/${BUNDLE_ID}`);
    await expect(page.getByRole('heading', { name: 'Playback Bundle' })).toBeVisible();
    await page.getByRole('button', { name: 'Preview' }).click();
    await expectPlaying(page, 1, 3);
    const leftAt = (await audible(page))[0].time;

    // Checkout hides the player, so its element goes and the audio stops.
    await page.getByRole('button', { name: /Buy bundle/i }).first().click();
    await expect(page).toHaveURL(/\/store\/checkout/);
    await expectSilent(page);
    // Where it really stopped: the audio played on while the route changed.
    const stoppedAt = await page.evaluate(
      (clip) => JSON.parse(localStorage.getItem('antigravity-player') ?? '{}').state.progress * clip,
      SECONDS,
    );
    expect(stoppedAt).toBeGreaterThanOrEqual(leftAt - 0.5);

    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Playback Bundle' })).toBeVisible();

    // Nothing starts by itself, and the controls say so.
    await page.waitForTimeout(1500);
    await expectSilent(page);
    await expect(page.getByRole('button', { name: 'Preview' })).toBeVisible();

    // Play resumes the same track near where the buyer left it, not at 0:00.
    // Checked on the paused element first: once playing, a track restarted
    // from 0:00 would pass a time check within a few seconds anyway.
    // Within a second of it either way: past it is as wrong as 0:00.
    await expect.poll(async () => (await audios(page))[0]?.time ?? 0).toBeGreaterThan(stoppedAt - 1);
    expect((await audios(page))[0].time).toBeLessThan(stoppedAt + 1);
    await page.getByRole('button', { name: 'Play', exact: true }).first().click();
    await expectPlaying(page, 1, stoppedAt - 1);
    expect(await audios(page)).toHaveLength(1);
  });

  test('delivery page at phone width: the player fits and plays', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stub(page);
    await page.goto(`/store/projects/access/${ACCESS_TOKEN}`);
    await expect(page.getByRole('heading', { name: 'Playback Bundle' })).toBeVisible();

    await page.getByRole('button', { name: 'Play all' }).click();
    await expectPlaying(page, 1);
    await expect(page.getByRole('button', { name: /Pause/ }).last()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

/**
 * Every media element that has been played, including ones never attached to
 * the document (WaveSurfer's). `document.querySelectorAll('audio')` misses
 * those, and they are exactly the ones that could double the audio.
 */
async function trackAllMedia(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __media: HTMLMediaElement[] };
    w.__media = [];
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      if (!w.__media.includes(this)) w.__media.push(this);
      return original.call(this);
    };
  });
}

function playingMedia(page: Page): Promise<AudioState[]> {
  return page.evaluate(() =>
    (window as unknown as { __media: HTMLMediaElement[] }).__media
      .filter((m) => !m.paused)
      .map((m) => ({ src: m.currentSrc || m.src, paused: m.paused, time: m.currentTime })),
  );
}

test.describe('dashboard player', () => {
  let stubSupabase: Awaited<ReturnType<typeof startStubSupabase>> = null;
  test.beforeAll(async () => {
    if (stubSupabaseConfigured()) stubSupabase = await startStubSupabase();
  });
  test.afterAll(async () => {
    await stubSupabase?.close();
  });

  test('Library shelves preserve custom covers and compose playlist artwork on phones', async ({ page, context, baseURL }) => {
    test.skip(!stubSupabase, 'needs the stub Supabase');
    await context.addCookies([signInCookie(baseURL!)]);
    await stub(page);
    const previews = [2, 3, 4].map(n => `/images/hero-abstract-${n}.jpg`);
    await page.route('**/api/playlists', route => route.fulfill({ json: {
      playlists: [
        { id: 'one', name: 'Favourites', preview_covers: previews, track_count: 3 },
        { id: 'two', name: 'Sessions', preview_covers: previews, cover_url: previews[0] },
      ],
    } }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/library');
    const shelf = page.getByTestId('home-row-playlists');
    const first = shelf.getByRole('link', { name: /Favourites/ });
    await expect(first).toHaveAttribute('href', '/playlists/one');
    await expect(first.locator('img')).toHaveCount(3);
    await expect(shelf.getByRole('link', { name: /Sessions/ }).locator('img')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  for (const layout of ['Portfolio', 'Grid']) {
    test(`Library ${layout} can pause and resume the selected beat without resetting playback`, async ({ page, context, baseURL }) => {
      test.skip(!stubSupabase, 'needs the stub Supabase (NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321)');
      await context.addCookies([signInCookie(baseURL!)]);
      await stub(page);
      await page.route(/\/api\/tracks\?/, (route) => route.fulfill({
        json: { tracks: [1, 2].map(n => ({ ...track(n), created_at: '2026-09-01T00:00:00Z', track_tags: [] })), pageInfo: { hasMore: false, nextCursor: null } },
      }));
      if (layout === 'Grid') await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/library');
      // A late Home shelf can move the layout switch under the pointer.
      // Wait until the fixture tracks and the responsive tabs have mounted.
      await expect(page.getByText(/^2 tracks\b/).first()).toBeVisible();
      const tabs = page.getByRole('group', { name: 'Library layout' });
      if (layout === 'Grid') await expect(tabs.getByRole('button')).toHaveCount(2);
      const view = tabs.getByRole('button', { name: `${layout} view` });
      await view.click();
      if (layout === 'Grid') await expect(view).toHaveAttribute('aria-pressed', 'true');
      const play = page.getByRole('button', { name: 'Play PLAYBACK 1', exact: true });
      await play.click();
      await expectPlaying(page, 1);
      await page.getByRole('button', { name: 'Pause PLAYBACK 1', exact: true }).click();
      await expectSilent(page);
      const pausedAt = (await audios(page))[0].time;
      await play.click();
      await expectPlaying(page, 1, pausedAt + 0.1);
    });
  }

  test('mobile Lyrics Studio follows the playing track after Next and keeps playback running', async ({ page, context, baseURL }) => {
    test.skip(!stubSupabase, 'needs the stub Supabase');
    await context.addCookies([signInCookie(baseURL!)]);
    await stub(page);
    await page.setViewportSize({ width: 390, height: 844 });
    const song = { ...track(2), track_tags: [], created_at: '2026-09-01T00:00:00Z' };
    await page.route('/api/tracks/' + song.id, route => route.fulfill({ json: song }));
    await page.addInitScript(queue => localStorage.setItem('antigravity-player', JSON.stringify({
      state: { currentTrack: queue[0], queue, volume: 0.8, muted: false, shuffle: false, shuffleOrder: [], shuffleSeed: 1, repeat: 'off' },
      version: 1,
    })), [track(1), song]);
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Open Now Playing' }).click();
    const player = page.getByRole('dialog', { name: 'Now playing' });
    await player.getByRole('button', { name: 'Next track' }).click();
    await expectPlaying(page, 2);
    const start = (await audible(page))[0].time;
    await player.getByRole('button', { name: 'Track actions' }).click();
    await page.getByRole('menuitem', { name: /Lyrics Studio/ }).click();
    await expect(page).toHaveURL('/library/' + song.id + '#lyrics');
    await expect(page.locator('#lyrics[open]')).toBeFocused();
    await expectPlaying(page, 2, start);
  });

  test('the share page plays alone, and Back returns paused at the same position', async ({ page, context, baseURL }) => {
    test.skip(!stubSupabase, 'needs the stub Supabase (NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321)');
    await context.addCookies([signInCookie(baseURL!)]);
    await trackAllMedia(page);
    await stub(page);

    const shareTrack = { ...track(3), id: '33333333-3333-4333-8333-333333333333', title: 'SHARED ONE', lyrics: null, description: null };
    await page.route(/\/api\/projects\/share\/e2ePlaybackShare(\?.*)?$/, (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        share: { token: 'e2ePlaybackShare', role: 'viewer', allow_downloads: false, full_playback: true, expires_at: null, label: 'x', recipient_kind: 'friend', sales_enabled: false },
        project: { id: 'p1', name: 'Shared Project', cover_url: null, description: null, bpm_target: null, key_target: null, status: 'active' },
        tracks: [shareTrack],
        creator: null, licenses: [], stems: [], artworkTheme: null,
      }),
    }));

    // A track loaded in the dashboard's player bar, as a previous session left it.
    await page.goto('/settings');
    await page.evaluate((t) => localStorage.setItem('antigravity-player', JSON.stringify({
      state: { currentTrack: t, queue: [t], volume: 0.8, muted: false, shuffle: false, shuffleOrder: [], shuffleSeed: 1, repeat: 'off' },
      version: 1,
    })), track(1));
    await page.reload();
    await page.getByRole('button', { name: 'Play', exact: true }).first().click();
    await expect.poll(async () => (await playingMedia(page)).some((m) => m.src.includes('e2e-playback-1.wav') && m.time > 3)).toBe(true);
    const leftAt = (await playingMedia(page))[0].time;

    // Same tab, full load: only the share page's player may be heard.
    await page.goto('/projects/share/e2ePlaybackShare');
    // Where the dashboard really stopped: it played on until the page unloaded.
    const stoppedAt = await page.evaluate(
      (clip) => JSON.parse(localStorage.getItem('antigravity-player') ?? '{}').state.progress * clip,
      SECONDS,
    );
    expect(stoppedAt).toBeGreaterThanOrEqual(leftAt - 0.5);
    await page.getByRole('button', { name: 'Play', exact: true }).first().click();
    await expect.poll(async () => {
      const on = await playingMedia(page);
      // WaveSurfer plays its own fetch of the file through a blob: URL.
      return on.length === 1 && !on[0].src.includes('e2e-playback-1.wav') && on[0].time > 0.3;
    }).toBe(true);

    // Back: the dashboard does not start by itself, the bar says so, and Play
    // continues from where the producer left, not 0:00.
    await page.goBack();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('button', { name: 'Play', exact: true }).first()).toBeVisible();
    await page.waitForTimeout(1000);
    expect(await playingMedia(page)).toHaveLength(0);
    // The paused bar's element already sits at the old position (see the
    // checkout test for why this is checked before Play).
    await expect.poll(async () => (await audios(page))[0]?.time ?? 0).toBeGreaterThan(stoppedAt - 1);
    expect((await audios(page))[0].time).toBeLessThan(stoppedAt + 1);

    await page.getByRole('button', { name: 'Play', exact: true }).first().click();
    await expect.poll(async () => {
      const on = await playingMedia(page);
      return on.length === 1 && on[0].src.includes('e2e-playback-1.wav') && on[0].time > stoppedAt - 1;
    }).toBe(true);
  });
});
