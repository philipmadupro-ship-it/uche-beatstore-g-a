import { rgba, roundedRect as rr } from './core.js';
const TAU = Math.PI * 2;
const stroke = (c, col, w = 1.6) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; };
// ---------------------------------------------------------------- icons (24 box centred on cx, cy; s = size in px)
export function icon(c, name, cx, cy, s, col, fill = false) {
  const k = s / 24; c.save(); c.translate(cx, cy); c.scale(k, k); stroke(c, col, 1.7 / Math.max(0.6, k * 0.75)); c.fillStyle = col; c.beginPath();
  const ln = (...p) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
  switch (name) {
    case 'play': ln(-6, -8, 7, 0, -6, 8); c.closePath(); fill ? c.fill() : c.stroke(); break;
    case 'pause': c.rect(-6, -8, 4.5, 16); c.rect(2, -8, 4.5, 16); c.fill(); break;
    case 'next': ln(-8, -8, 3, 0, -8, 8); c.closePath(); c.fill(); c.rect(5, -8, 3, 16); c.fill(); break;
    case 'prev': ln(8, -8, -3, 0, 8, 8); c.closePath(); c.fill(); c.rect(-8, -8, 3, 16); c.fill(); break;
    case 'shuffle': ln(-9, 5, -4, 5, 4, -5, 9, -5); ln(-9, -5, -4, -5, -1, -1.5); ln(1, 1.5, 4, 5, 9, 5); ln(6, -8, 9, -5, 6, -2); ln(6, 2, 9, 5, 6, 8); c.stroke(); break;
    case 'repeat': ln(-9, 0, -9, -4, -5, -6, 6, -6); ln(3, -9, 6, -6, 3, -3); ln(9, 0, 9, 4, 5, 6, -6, 6); ln(-3, 3, -6, 6, -3, 9); c.stroke(); break;
    case 'heart': c.moveTo(0, 8); c.bezierCurveTo(-13, -1, -8, -11, 0, -5); c.bezierCurveTo(8, -11, 13, -1, 0, 8); c.stroke(); break;
    case 'dots': c.fill(); for (const y of [-6, 0, 6]) { c.beginPath(); c.arc(0, y, 1.6, 0, TAU); c.fill(); } break;
    case 'expand': ln(-3, -9, 9, -9, 9, 3); ln(3, 9, -9, 9, -9, -3); c.stroke(); break;
    case 'link': c.arc(-4, 0, 5, 0.6 * Math.PI, 1.9 * Math.PI); c.stroke(); c.beginPath(); c.arc(4, 0, 5, 1.6 * Math.PI, 2.9 * Math.PI); c.stroke(); break;
    case 'cross': ln(-7, 0, 7, 0); ln(0, -7, 0, 7); c.stroke(); break;
    case 'target': c.arc(0, 0, 6.5, 0, TAU); c.moveTo(0, -10); c.lineTo(0, -3); c.moveTo(0, 3); c.lineTo(0, 10); c.moveTo(-10, 0); c.lineTo(-3, 0); c.moveTo(3, 0); c.lineTo(10, 0); c.stroke(); break;
    case 'bars': c.fill(); for (const [x, h0] of [[-7.5, 5], [-2.5, 11], [2.5, 8], [7.5, 14]]) c.fillRect(x - 1.4, -h0 / 2, 2.8, h0); break;
    case 'library': c.rect(-8, -7, 16, 14); c.stroke(); c.beginPath(); ln(-8, -3, 8, -3); c.stroke(); break;
    case 'tools': c.arc(0, 0, 4.5, 0, TAU); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; c.moveTo(Math.cos(a) * 6.5, Math.sin(a) * 6.5); c.lineTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5); } c.stroke(); break;
    case 'projects': c.rect(-8, -8, 7, 7); c.rect(1, -8, 7, 7); c.rect(-8, 1, 7, 7); c.rect(1, 1, 7, 7); c.stroke(); break;
    case 'archive': c.rect(-8, -8, 16, 5); c.rect(-6, -3, 12, 11); c.stroke(); c.beginPath(); ln(-2.5, 1, 2.5, 1); c.stroke(); break;
    case 'meta': c.fill(); for (const y of [-6, 0, 6]) { c.fillRect(-8, y - 1.2, 3, 2.4); c.fillRect(-3, y - 1.2, 11, 2.4); } break;
    default: break;
  }
  c.restore();
}

export function drawTransport(c, ink, trX, trY, compact, beatE, playing = true, shuffle = false, repeat = false, playScale = 1) {
  const sp = compact ? 54 : 76, dim = rgba(ink, 0.55);
  if (compact) { icon(c, 'prev', trX - sp, trY, 22, ink); icon(c, 'next', trX + sp, trY, 22, ink); }
  else { icon(c, 'shuffle', trX - 2 * sp, trY, 24, shuffle ? ink : dim); icon(c, 'prev', trX - sp, trY, 24, ink); icon(c, 'next', trX + sp, trY, 24, ink); icon(c, 'repeat', trX + 2 * sp, trY, 24, repeat ? ink : dim); }
  const pr = (compact ? 26 : 32) * playScale, ps = 1 + 0.07 * beatE;   // pause pill: outline + two bars, a subtle pulse
  c.save(); c.translate(trX, trY); c.scale(ps, ps); c.strokeStyle = rgba(ink, 0.85); c.lineWidth = 1.6; c.stroke(rr(-pr * 1.55, -pr * 0.78, pr * 3.1, pr * 1.56, pr * 0.78)); c.fillStyle = rgba(ink, 0.06); c.fill(rr(-pr * 1.55, -pr * 0.78, pr * 3.1, pr * 1.56, pr * 0.78)); c.restore();
  icon(c, playing ? 'pause' : 'play', trX, trY, (compact ? 22 : 26) * Math.sqrt(playScale), ink, true);
}
