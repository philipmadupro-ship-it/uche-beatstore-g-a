import { rgba, roundedRect as rr } from './core.js';
// Silverline 073–091. Build paths lazily so server imports need no canvas globals.
const marks = {
  play: [1.55, [["M5 3.8L20 12 5 20.2Z"]]],
  pause: [1.55, [["M6.2 4h2q1 0 1 1v14q0 1 -1 1h-2q-1 0 -1 -1v-14q0 -1 1 -1Z"],["M15.8 4h2q1 0 1 1v14q0 1 -1 1h-2q-1 0 -1 -1v-14q0 -1 1 -1Z"]]],
  next: [1.55, [["M3.3 4.7L14.9 12 3.3 19.3ZM19.4 4.7V19.3"]]],
  prev: [1.55, [["M3.3 4.7L14.9 12 3.3 19.3ZM19.4 4.7V19.3",[-1,0,0,1,24,0]]]],
  shuffle: [1.8, [["M2.8 6.5H5.4C10.7 6.5 12.3 17.5 17 17.5H21M18 14.5L21 17.5 18 20.5M2.8 17.5H5.4Q7.8 17.5 9.5 14.8M14.4 9.2Q16 6.5 18 6.5H21M18 3.5L21 6.5 18 9.5",[0.96,0,0,0.96,0.48,0.48]]]],
  repeat: [1.8, [["M3 12V10Q3 6 7 6H19.7M16.5 2.9L19.7 6 16.5 9.1M21 12V14Q21 18 17 18H4.3M7.5 14.9L4.3 18 7.5 21.1",[0.96,0,0,0.96,0.48,0.48]]]],
  heart: [1.55, [["M12 20.95C10.8 20.3 2.35 14.6 2.35 8.9C2.35 3.15 8.8 1.28 12 6.18C15.2 1.28 21.65 3.15 21.65 8.9C21.65 14.6 13.2 20.3 12 20.95Z",[0.91,0,0,0.91,1.08,1.08]]]],
  dots: [1.25, [["M3.24 12a1.46 1.46 0 1 0 2.92 0a1.46 1.46 0 1 0 -2.92 0",[0,1,-1,0,24,0]],["M10.54 12a1.46 1.46 0 1 0 2.92 0a1.46 1.46 0 1 0 -2.92 0",[0,1,-1,0,24,0]],["M17.84 12a1.46 1.46 0 1 0 2.92 0a1.46 1.46 0 1 0 -2.92 0",[0,1,-1,0,24,0]]]],
  expand: [1.55, [["M4 13V20H11M13 4H20V11M20 4L14.2 9.8M4 20L9.8 14.2"]]],
  link: [1.55, [["M9.4 7H7.2A5 5 0 0 0 7.2 17H9.4M14.6 7H16.8A5 5 0 0 1 16.8 17H14.6M8 12H16"]]],
  cross: [1.55, [["M4 12H20M12 4V20"]]],
  target: [1.55, [["M4.7 12a7.3 7.3 0 1 0 14.6 0a7.3 7.3 0 1 0 -14.6 0"],["M12 2V8M12 16V22M2 12H8M16 12H22"]]],
  bars: [2.1, [["M2.6 9.5v5"],["M7.3 6.0v12"],["M12.0 8.0v8"],["M16.7 3.5v17"],["M21.4 7.0v10"]]],
  library: [1.55, [["M6.4 4.1h11.2q3.8 0 3.8 3.8v8.2q0 3.8 -3.8 3.8h-11.2q-3.8 0 -3.8 -3.8v-8.2q0 -3.8 3.8 -3.8Z"],["M3 9H21M6.1 6.6h.4"]]],
  tools: [1.55, [["M7.35 12a4.65 4.65 0 1 0 9.3 0a4.65 4.65 0 1 0 -9.3 0"],["M12 2.4V4.8"],["M12 2.4V4.8",[0.5,0.86603,-0.86603,0.5,16.3923,-4.3923]],["M12 2.4V4.8",[-0.5,0.86603,-0.86603,-0.5,28.3923,7.6077]],["M12 2.4V4.8",[-1,0,0,-1,24,24]],["M12 2.4V4.8",[-0.5,-0.86603,0.86603,-0.5,7.6077,28.3923]],["M12 2.4V4.8",[0.5,-0.86603,0.86603,0.5,-4.3923,16.3923]]]],
  projects: [1.55, [["M5.1 3h3.15q2.1 0 2.1 2.1v3.15q0 2.1 -2.1 2.1h-3.15q-2.1 0 -2.1 -2.1v-3.15q0 -2.1 2.1 -2.1Z"],["M5.1 13.65h3.15q2.1 0 2.1 2.1v3.15q0 2.1 -2.1 2.1h-3.15q-2.1 0 -2.1 -2.1v-3.15q0 -2.1 2.1 -2.1Z"],["M15.75 3h3.15q2.1 0 2.1 2.1v3.15q0 2.1 -2.1 2.1h-3.15q-2.1 0 -2.1 -2.1v-3.15q0 -2.1 2.1 -2.1Z"],["M15.75 13.65h3.15q2.1 0 2.1 2.1v3.15q0 2.1 -2.1 2.1h-3.15q-2.1 0 -2.1 -2.1v-3.15q0 -2.1 2.1 -2.1Z"]]],
  archive: [1.55, [["M4.0 3.9h16.0q1.5 0 1.5 1.5v1.5q0 1.5 -1.5 1.5h-16.0q-1.5 0 -1.5 -1.5v-1.5q0 -1.5 1.5 -1.5Z"],["M4.6 8.6V16.9Q4.6 20 7.7 20H16.3Q19.4 20 19.4 16.9V8.6M10 12.3H14"]]],
  meta: [1.55, [["M9 5H21"],["M9 12H21"],["M9 19H21"],["M3 5h2.25"],["M3 12h2.25"],["M3 19h2.25"]]],
  playactive: [1.55, [["M5 3.8L20 12 5 20.2Z"],["M8.8 9.75V14.25"]]],
};
const cache = new Map();

export function icon(c, name, cx, cy, s, col, fill = false) {
  const key = name === 'play' && fill ? 'playactive' : name;
  if (!Object.hasOwn(marks, key)) return;
  const [weight, parts] = marks[key];
  if (!cache.has(key)) {
    const path = new Path2D();
    for (const [d, matrix] of parts) {
      path.addPath(new Path2D(d), new DOMMatrix(matrix));
    }
    cache.set(key, path);
  }
  c.save();
  c.translate(cx - s / 2, cy - s / 2);
  c.scale(s / 24, s / 24);
  c.lineWidth = Math.max(weight, 24 / s);
  c.lineCap = c.lineJoin = 'round';
  c.globalAlpha *= 0.88;
  c.strokeStyle = col;
  c.stroke(cache.get(key));
  c.restore();
}

export function drawTransport(c, ink, trX, trY, compact, beatE, playing = true, shuffle = false, repeat = false, playScale = 1) {
  const sp = compact ? 54 : 76, dim = rgba(ink, 0.55);
  if (compact) { icon(c, 'prev', trX - sp, trY, 22, ink); icon(c, 'next', trX + sp, trY, 22, ink); }
  else { icon(c, 'shuffle', trX - 2 * sp, trY, 24, shuffle ? ink : dim); icon(c, 'prev', trX - sp, trY, 24, ink); icon(c, 'next', trX + sp, trY, 24, ink); icon(c, 'repeat', trX + 2 * sp, trY, 24, repeat ? ink : dim); }
  const pr = (compact ? 26 : 32) * playScale, ps = 1 + 0.07 * beatE;   // play key: outline + two bars, a subtle pulse
  c.save(); c.translate(trX, trY); c.scale(ps, ps); c.strokeStyle = rgba(ink, 0.85); c.lineWidth = 1.6; c.stroke(rr(-pr * 1.55, -pr * 0.78, pr * 3.1, pr * 1.56, 7)); c.fillStyle = rgba(ink, 0.06); c.fill(rr(-pr * 1.55, -pr * 0.78, pr * 3.1, pr * 1.56, 7)); c.restore();
  icon(c, playing ? 'pause' : 'play', trX, trY, (compact ? 22 : 26) * Math.sqrt(playScale), ink, true);
}
