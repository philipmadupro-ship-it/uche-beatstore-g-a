/**
 * Promo graphics pack: a square post, a story and a YouTube thumbnail for one
 * beat, made from its cover art, showing title, BPM, key, lease price and a
 * QR code to its store page.
 *
 * Pure: sizes, the layout of every element as rectangles, the text lines, the
 * price rule and the QR matrix. `promo-draw.ts` paints a layout onto a canvas;
 * the tests check the layout itself (nothing off the canvas, nothing
 * overlapping the QR code, the cover kept square).
 */
import qrcode from 'qrcode-generator';
import type { PromoFormat } from './presets';
import { safeBase, tempoKeyLabel } from './stems-pack';
import { FALLBACK_PALETTE, generateGradient } from '../artwork/gradient';

export const PROMO_SIZES: Record<PromoFormat, { w: number; h: number; label: string }> = {
  post: { w: 1080, h: 1080, label: 'Square post' },
  story: { w: 1080, h: 1920, label: 'Story' },
  thumbnail: { w: 1280, h: 720, label: 'YouTube thumbnail' },
};

export interface Rect { x: number; y: number; w: number; h: number }
export type TextRect = Rect & { size: number };

export interface PromoInfo {
  title: string | null;
  bpm: number | null;
  key: string | null;
  scale?: string | null;
  /** Lease price in USD, already resolved (track override, else profile default). */
  priceUsd: number | null;
  /** The beat's store page, for the QR code. */
  storeUrl: string | null;
  tagline: string;
}

export interface PromoLayout {
  w: number;
  h: number;
  cover: Rect;
  title: TextRect;
  meta: TextRect;
  tagline: TextRect | null;
  price: TextRect | null;
  qr: Rect | null;
  rule: Rect;
}

/** Track price, else the producer's default; null for none (blank is not free). */
export function resolvePromoPrice(trackPrice: unknown, profilePrice: unknown): number | null {
  for (const v of [trackPrice, profilePrice]) {
    const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

export function formatPrice(usd: number): string {
  return Number.isInteger(usd) ? `$${usd}` : `$${usd.toFixed(2)}`;
}

export function promoLines(info: PromoInfo): { title: string; meta: string; price: string | null; tagline: string | null } {
  return {
    title: safeBase(info.title).toUpperCase(),
    meta: tempoKeyLabel(info) || 'Beat',
    price: info.priceUsd !== null ? `Lease ${formatPrice(info.priceUsd)}` : null,
    tagline: info.tagline.trim() || null,
  };
}

/**
 * Where everything goes. Portrait and square stack the cover over the text;
 * landscape puts the cover on the left. The QR code sits bottom-right and the
 * text column stops short of it.
 */
export function promoLayout(format: PromoFormat, opts: { showPrice: boolean; showQr: boolean; hasTagline: boolean }): PromoLayout {
  const { w, h } = PROMO_SIZES[format];
  const m = Math.round(Math.min(w, h) * 0.06);
  const qrSize = opts.showQr ? Math.round(Math.min(w, h) * (format === 'thumbnail' ? 0.26 : 0.2)) : 0;

  if (format === 'thumbnail') {
    const coverSide = h - 2 * m;
    const cover = { x: m, y: m, w: coverSide, h: coverSide };
    const tx = cover.x + cover.w + m;
    const tw = w - tx - m;
    const title = { x: tx, y: m + 10, w: tw, h: 90, size: 64 };
    const rule = { x: tx, y: title.y + title.h + 10, w: Math.min(140, tw), h: 6 };
    const meta = { x: tx, y: rule.y + 30, w: tw, h: 46, size: 34 };
    const tagline = opts.hasTagline ? { x: tx, y: meta.y + meta.h + 8, w: tw, h: 36, size: 26 } : null;
    const qr = opts.showQr ? { x: w - m - qrSize, y: h - m - qrSize, w: qrSize, h: qrSize } : null;
    const priceW = qr ? qr.x - tx - Math.round(m / 2) : tw;
    const price = opts.showPrice ? { x: tx, y: h - m - 60, w: priceW, h: 60, size: 44 } : null;
    return { w, h, cover, title, meta, tagline, price, qr, rule };
  }

  const coverSide = format === 'story' ? w - 2 * m : Math.round(h * 0.56);
  const cover = { x: Math.round((w - coverSide) / 2), y: format === 'story' ? Math.round(h * 0.1) : m, w: coverSide, h: coverSide };
  const below = cover.y + cover.h + m;
  // The text column stops short of the QR code, which sits bottom-right.
  const textW = w - 2 * m - (qrSize ? qrSize + Math.round(m / 2) : 0);
  const titleSize = format === 'story' ? 88 : 60;
  const title = { x: m, y: below, w: textW, h: Math.round(titleSize * 1.25), size: titleSize };
  const rule = { x: m, y: title.y + title.h + 8, w: 140, h: 6 };
  const metaSize = format === 'story' ? 42 : 30;
  const meta = { x: m, y: rule.y + 26, w: textW, h: Math.round(metaSize * 1.3), size: metaSize };
  const tagline = opts.hasTagline ? { x: m, y: meta.y + meta.h + 6, w: textW, h: Math.round(metaSize * 1.1), size: Math.round(metaSize * 0.8) } : null;
  const qr = opts.showQr ? { x: w - m - qrSize, y: h - m - qrSize, w: qrSize, h: qrSize } : null;
  const priceSize = format === 'story' ? 60 : 42;
  const priceH = Math.round(priceSize * 1.3);
  const price = opts.showPrice ? { x: m, y: h - m - priceH, w: textW, h: priceH, size: priceSize } : null;
  return { w, h, cover, title, meta, tagline, price, qr, rule };
}

/** The QR code as a square boolean matrix (true = dark). Null for no URL or one too long to encode. */
export function qrMatrix(url: string | null): boolean[][] | null {
  if (!url || url.length > 500) return null;
  try {
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    const n = q.getModuleCount();
    return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
  } catch {
    return null;
  }
}

/**
 * The stops of the beat's own generated artwork (lib/artwork/gradient.ts, the
 * same seed the library and the store use), for a beat without a cover.
 */
export function fallbackStops(seed: string): Array<{ color: string; position: number }> {
  const stops = generateGradient(FALLBACK_PALETTE, seed, 'track').stops;
  return stops.length >= 2 ? stops : [{ color: FALLBACK_PALETTE[0], position: 0 }, { color: FALLBACK_PALETTE[1], position: 100 }];
}

export function promoFileName(title: string | null, format: PromoFormat): string {
  return `${safeBase(title)} - ${PROMO_SIZES[format].label}.png`;
}

export function promoZipName(title: string | null): string {
  return `${safeBase(title)} - Promo pack.zip`;
}
