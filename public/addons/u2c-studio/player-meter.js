import { windowChrome } from './src/v8/window-chrome.js';
import { icon } from './src/v8/transport.js';
import { DEFAULT_TAGS } from './src/v8/tags.js';
// Use the film's own analysis and drawing code, off the playback thread.
import { LAYOUT } from './src/v8/layout.js';
import { playerMeters } from './src/cues/player-meters.js';
import { clipData } from './src/analysis/clipdata.js';
import { createCore, stageOf } from './src/v8/core.js';
import { createMeters } from './src/v8/meters.js';

const stage = stageOf('nigredo');
const canvas = new OffscreenCanvas(960, 440);
const wave = new OffscreenCanvas(1, 1);
const waveCtx = wave.getContext('2d');
const ctx = canvas.getContext('2d');
const cache = new Map();
let audio;

function meters(index) {
  if (!cache.has(index)) {
    const { L, R, sr, beat } = audio;
    // Include one bar either side so the centred one-bar waveform never
    // runs into an artificial gap when a cached block changes.
    const startBar = Math.max(0, index * 4 - 1);
    const data = clipData({ L, R, sr, beat, target: null, bars: index ? 6 : 5, inT: startBar * 4 * beat });
    data.song = { startBar: startBar + 1, startTime: data.inT, duration: L.length / sr,
      bar1: 0, phrases: [], overview: audio.overview };
    const core = createCore(data);
    core.meter = (kind, key, fallback) => playerMeters[`meter.${kind}.${key}`] ?? fallback;
    cache.set(index, { core, views: createMeters(core) });
    if (cache.size > 2) cache.delete(cache.keys().next().value);
  }
  return cache.get(index);
}

self.onmessage = ({ data }) => {
  if (data.L) {
    cache.clear();
    audio = data;
    const { L, R } = audio;
    const overview = new Int16Array(1200);
    for (let i = 0; i < L.length; i++) {
      const col = Math.floor(i * overview.length / L.length);
      overview[col] = Math.max(overview[col], Math.abs(L[i] + R[i]) * 500);
    }
    audio.overview = overview;
    return;
  }
  const span = 16 * audio.beat;
  const index = Math.floor(data.time / span);
  const offset = data.time - index * span;
  const local = offset + (index ? 4 * audio.beat : 0);
  const { core, views } = meters(index);
  function frame(c, id) {
    const { chrome } = windowChrome({
      c, L: core, S: stage, LOOK: 'player', port: !data.wide, PL: { icon },
      V: (_, fallback) => fallback,
      WIN: key => DEFAULT_TAGS.windows[key === 'session' ? 'wave' : key === 'stereo' ? 'gonio' : key],
      contentOf: key => key === 'session' ? 'waveform' : key,
    });
    return chrome(id, [0, 0, c.canvas.width, c.canvas.height], 6, local, stage, false);
  }
  if (canvas.height !== data.height) canvas.height = data.height;

  ctx.save();
  const rect = frame(ctx, data.mode === 'imager' ? 'stereo' : 'spectrum');
  // Same wide orbit, width / correlation / balance and four bands as film.js.
  if (data.mode === 'imager') views.stereo(ctx, stage, rect, local, 1, { variant: 'player' });
  else views.spectrum(ctx, stage, rect, local, 1);
  ctx.restore();
  const bitmap = canvas.transferToImageBitmap();
  const [, , width, height] = LAYOUT.player[data.wide ? '169' : '916'].session;
  if (wave.width !== width || wave.height !== height) {
    wave.width = width;
    wave.height = height;
  }
  waveCtx.save();
  views.session(waveCtx, stage, frame(waveCtx, 'session'), local, 1);
  waveCtx.restore();
  const waveform = wave.transferToImageBitmap();
  self.postMessage({ bitmap, waveform }, [bitmap, waveform]);
  if (offset > span - 1 && (index + 1) * span < audio.L.length / audio.sr) meters(index + 1);
};
