// Use the film's own analysis and drawing code, off the playback thread.
import { clipData } from './src/analysis/clipdata.js';
import { createCore, stageOf } from './src/v8/core.js';
import { createMeters } from './src/v8/meters.js';

const stage = stageOf('nigredo');
const canvas = new OffscreenCanvas(960, 440);
const ctx = canvas.getContext('2d');
const cache = new Map();
let audio;

function meters(index) {
  if (!cache.has(index)) {
    const { L, R, sr, beat } = audio;
    const data = clipData({ L, R, sr, beat, target: null, bars: 4, inT: index * 16 * beat });
    data.song = { startBar: index * 4 + 1, startTime: data.inT, duration: L.length / sr,
      bar1: 0, phrases: [], overview: audio.overview };
    cache.set(index, createMeters(createCore(data)));
    if (cache.size > 2) cache.delete(cache.keys().next().value);
  }
  return cache.get(index);
}

self.onmessage = ({ data }) => {
  if (data.L) {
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
  const local = data.time - index * span;
  const draw = meters(index)[data.mode];
  ctx.save();
  draw(ctx, stage, [12, 12, 936, 416], local, 1);
  ctx.restore();
  const bitmap = canvas.transferToImageBitmap();
  self.postMessage(bitmap, [bitmap]);
  if (local > span - 1 && (index + 1) * span < audio.L.length / audio.sr) meters(index + 1);
};
