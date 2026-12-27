/**
 * Now Playing layout: with no scrolling, the scrubber and the transport must
 * sit inside both the modal's visible area and the viewport.
 */
import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

function wav(seconds: number, rate = 22050): Buffer {
  const n = seconds * rate;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) {
    const t = i / rate;
    buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 110 * t) * Math.exp(-(t % 0.5) * 7) * 0.6 * 32767), 44 + i * 2);
  }
  return buf;
}
// Leave enough audio for switching views on slower Chromium workers.
const duration = 30;
const WAV = wav(duration);

const TRACK = {
  id: '00000000-0000-4000-8000-000000000001', title: 'Midnight Run', type: 'beat', bpm: 140, key: 'F', scale: 'minor',
  audio_url: '/api/store/preview/00000000-0000-4000-8000-000000000001', preview_url: null, cover_url: null,
  duration_seconds: duration, store_listed: true, lease_price_usd: 30, exclusive_price_usd: 300, tags: [],
  created_at: '2026-01-01T00:00:00Z',
};

async function openNowPlaying(page: Page) {
  await page.route('**/api/store/facets', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/store/momentum', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/store?*', (route) =>
    route.fulfill({ json: { creator: null, artworkTheme: null, tracks: [TRACK], licenses: [], featuredPlaylists: [], featuredProjects: [], pageInfo: { hasMore: false, nextCursor: null } } }));
  await page.route('**/api/store/preview/**', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'accept-ranges': 'bytes', 'cache-control': 'no-store' }, body: WAV }));
  await page.goto('/store');
  const card = page.locator('[id^="beat-"]').first();
  await card.waitFor({ state: 'visible', timeout: 15_000 });
  await card.click();
  await page.locator('[role="dialog"]').getByRole('button', { name: 'Play', exact: true }).first().click();
  await page.waitForFunction(() => ((document.querySelector('audio') as HTMLAudioElement | null)?.currentTime ?? 0) > 0.3, null, { timeout: 10_000 });
  await page.keyboard.press('Escape');
  // The expanded Next development badge can cover the phone's bottom-left artwork.
  const badge = page.getByRole('button', { name: 'Collapse issues badge' });
  if (await badge.isVisible()) await badge.click();
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    const title = page.getByRole('button', { name: 'Show full player' });
    await expect(title).toContainText(TRACK.title);
    const waveform = page.getByRole('slider', { name: 'Seek Midnight Run' });
    const center = (node: Element) => {
      const rect = node.getBoundingClientRect();
      return rect.left + rect.width / 2;
    };
    expect(Math.abs(await title.evaluate(center) - await waveform.evaluate(center))).toBeLessThan(2);
    await title.click();
  } else {
    await page.getByRole('button', { name: 'Open Now Playing' }).click();
  }
  await expect(page.getByRole('dialog', { name: 'Now playing' })).toBeVisible();
}

for (const vp of [
  { name: '390x844', width: 390, height: 844 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1280x720', width: 1280, height: 720 },
]) {
  test.describe(`now playing layout @${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('scrubber and transport are visible on open without scrolling', async ({ page }) => {
      const logs: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
      page.on('pageerror', (e) => logs.push(`pageerror: ${e.message.slice(0, 300)}`));
      await openNowPlaying(page);
      await page.waitForTimeout(600);
      console.log(`CONSOLE@${vp.name} ${JSON.stringify(logs)}`); // let the open animation settle
      const m = await page.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"][aria-label="Now playing"]')!;
        const r = (el: Element | null) => { const b = el!.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
        const buttons = ['Previous track', 'Next track', 'Pause', 'Play'].map((n) => dlg.querySelector(`button[aria-label="${n}"]`)).filter(Boolean) as Element[];
        return {
          vh: window.innerHeight,
          dialog: r(dlg),
          cover: r(dlg.querySelector('[data-testid="now-playing-cover"]')),
          title: r(dlg.querySelector('h2')),
          meta: r(dlg.querySelector('[data-testid="now-playing-meta"]')),
          stage: r(dlg.querySelector('[data-testid="audio-visual-canvas"]')),
          scrubber: r(dlg.querySelector('[data-band-scrubber]')),
          volume: r(dlg.querySelector('input[aria-label="Volume"]')),
          overflow: dlg.scrollHeight - dlg.clientHeight,
          transportBottom: Math.max(...buttons.map((b) => r(b).bottom)),
        };
      });
      console.log(`LAYOUT@${vp.name} ${JSON.stringify(m)}`);
      const limit = Math.min(m.vh, m.dialog.bottom);
      if (vp.width < 1024) expect(m.title.top).toBeGreaterThan(m.cover.bottom);
      expect(m.meta.top - m.title.bottom).toBe(4);
      expect(m.stage.top).toBeGreaterThan(m.meta.bottom);
      expect(m.scrubber.bottom).toBeLessThanOrEqual(limit);
      expect(m.transportBottom).toBeLessThanOrEqual(limit);
      expect(m.volume.bottom).toBeLessThanOrEqual(limit);
      expect(m.overflow).toBe(0);
      expect(m.stage.bottom).toBeLessThan(m.scrubber.top);
      mkdirSync('screens', { recursive: true });
      await page.screenshot({ path: `screens/layout-nowplaying-${vp.name}.png` });
    });
  });
}

test('spectrum and waveform keep the same playing audio and support keyboard seeking', async ({ page }) => {
  await openNowPlaying(page);
  const dialog = page.getByRole('dialog', { name: 'Now playing' });
  const audio = await page.locator('audio').elementHandle();
  if (!audio) throw new Error('Missing audio element');
  const before = await audio.evaluate(el => (el as HTMLAudioElement).currentTime);
  const spectrum = dialog.getByTestId('audio-visual-canvas');
  await expect(spectrum).toHaveAttribute('data-rendered', 'Spectrum', { timeout: 15000 });
  await expect(dialog.getByTestId('studio-waveform')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Imager' })).toHaveCount(0);
  await expect.poll(() => audio.evaluate(el => {
    const player = el as HTMLAudioElement;
    return player.isConnected && !player.paused ? player.currentTime : -1;
  })).toBeGreaterThan(before);
  // Read the landing position at the media event. Playback keeps advancing
  // while Playwright waits for the next browser round trip.
  await audio.evaluate(el => {
    el.addEventListener('seeked', () => {
      el.dataset.seekLanding = String((el as HTMLAudioElement).currentTime);
    }, { once: true });
  });
  await dialog.getByRole('slider', { name: /Seek/ }).press('Home');
  await expect.poll(async () => Number(await audio.getAttribute('data-seek-landing') ?? Infinity)).toBeLessThan(0.5);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Open Now Playing' }).click();
  await expect(spectrum).toHaveAttribute('data-rendered', 'Spectrum', { timeout: 15000 });
});

test('the current queue row pauses and resumes the same track', async ({ page }) => {
  await openNowPlaying(page);
  const audio = page.locator('audio').first();
  await page.getByRole('dialog', { name: 'Now playing' }).getByRole('button', { name: 'Queue' }).click();
  const queue = page.getByRole('dialog', { name: 'Play queue' });
  await queue.getByRole('button', { name: 'Pause Midnight Run', exact: true }).click();
  await expect(audio).toHaveJSProperty('paused', true);
  const position = await audio.evaluate(el => (el as HTMLAudioElement).currentTime);
  expect(position).toBeGreaterThan(0.3);
  await queue.getByRole('button', { name: 'Play Midnight Run', exact: true }).click();
  await expect(audio).toHaveJSProperty('paused', false);
  await expect.poll(() => audio.evaluate(el => (el as HTMLAudioElement).currentTime)).toBeGreaterThan(position);
});
