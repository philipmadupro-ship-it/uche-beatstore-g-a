/**
 * Paint one promo layout onto a canvas. Browser only. A canvas on the page
 * uses the page's own @font-face fonts (unlike an SVG rasterised through
 * `new Image()`), so the brand faces are real here. Every position comes
 * from `promoLayout`; nothing is placed in this file.
 */
import { fallbackStops, promoLines, type PromoInfo, type PromoLayout } from './promo';

export interface DrawInput {
  layout: PromoLayout;
  info: PromoInfo;
  cover: HTMLImageElement | ImageBitmap | null;
  qr: boolean[][] | null;
  accent: string;
  seed: string;
}

const BG = '#090907';
const TEXT = 'rgba(255,255,255,0.92)';
const TEXT_DIM = 'rgba(255,255,255,0.6)';
const HEADING = 'Synkopy, "Akira Expanded", sans-serif';
const MONO = 'Panchang, monospace';
const BODY = '"Akira Expanded", sans-serif';

/** Shrink the font until the text fits its box. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, family: string): void {
  let s = size;
  ctx.font = `${s}px ${family}`;
  while (s > 12 && ctx.measureText(text).width > maxW) {
    s -= 2;
    ctx.font = `${s}px ${family}`;
  }
}

function drawCover(ctx: CanvasRenderingContext2D, d: DrawInput): void {
  const c = d.layout.cover;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(c.x, c.y, c.w, c.h, 20);
  ctx.clip();
  if (d.cover) {
    const iw = 'naturalWidth' in d.cover ? d.cover.naturalWidth : d.cover.width;
    const ih = 'naturalHeight' in d.cover ? d.cover.naturalHeight : d.cover.height;
    const s = Math.max(c.w / (iw || c.w), c.h / (ih || c.h));
    ctx.drawImage(d.cover, c.x + (c.w - iw * s) / 2, c.y + (c.h - ih * s) / 2, iw * s, ih * s);
  } else {
    const g = ctx.createLinearGradient(c.x, c.y, c.x + c.w, c.y + c.h);
    for (const st of fallbackStops(d.seed)) g.addColorStop(Math.min(1, Math.max(0, st.position / 100)), st.color);
    ctx.fillStyle = g;
    ctx.fillRect(c.x, c.y, c.w, c.h);
  }
  ctx.restore();
}

function drawQr(ctx: CanvasRenderingContext2D, d: DrawInput): void {
  const box = d.layout.qr;
  if (!box || !d.qr) return;
  const n = d.qr.length;
  const quiet = 2;
  const cell = Math.max(1, Math.floor(box.w / (n + quiet * 2)));
  const size = cell * (n + quiet * 2);
  const ox = box.x + (box.w - size);
  const oy = box.y + (box.h - size);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(ox, oy, size, size, 12);
  ctx.fill();
  ctx.fillStyle = BG;
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      if (d.qr[r][col]) ctx.fillRect(ox + (col + quiet) * cell, oy + (r + quiet) * cell, cell, cell);
    }
  }
}

export function drawPromo(ctx: CanvasRenderingContext2D, d: DrawInput): void {
  const L = d.layout;
  const lines = promoLines(d.info);
  ctx.save();
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, L.w, L.h);
  drawCover(ctx, d);

  ctx.textBaseline = 'top';
  ctx.fillStyle = TEXT;
  fitText(ctx, lines.title, L.title.w, L.title.size, HEADING);
  ctx.fillText(lines.title, L.title.x, L.title.y);

  ctx.fillStyle = d.accent;
  ctx.fillRect(L.rule.x, L.rule.y, L.rule.w, L.rule.h);

  const meta = lines.meta.toUpperCase();
  ctx.fillStyle = TEXT_DIM;
  fitText(ctx, meta, L.meta.w, L.meta.size, MONO);
  ctx.fillText(meta, L.meta.x, L.meta.y);

  if (L.tagline && lines.tagline) {
    fitText(ctx, lines.tagline, L.tagline.w, L.tagline.size, BODY);
    ctx.fillText(lines.tagline, L.tagline.x, L.tagline.y);
  }

  if (L.price && lines.price) {
    const price = lines.price.toUpperCase();
    ctx.fillStyle = d.accent;
    fitText(ctx, price, L.price.w, L.price.size, HEADING);
    ctx.fillText(price, L.price.x, L.price.y);
  }

  drawQr(ctx, d);
  ctx.restore();
}
