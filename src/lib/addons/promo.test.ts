import { describe, expect, it } from 'vitest';
import { PROMO_SIZES, formatPrice, promoFileName, promoLayout, promoLines, qrMatrix, resolvePromoPrice, type Rect } from './promo';
import { PROMO_FORMATS } from './presets';

const inside = (r: Rect, w: number, h: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('promo layout', () => {
  for (const f of PROMO_FORMATS) {
    for (const showQr of [true, false]) {
      it(`${f}${showQr ? ' with QR' : ''}: everything on the canvas, cover square, nothing under the QR code`, () => {
        const L = promoLayout(f, { showPrice: true, showQr, hasTagline: true });
        const { w, h } = PROMO_SIZES[f];
        expect([L.w, L.h]).toEqual([w, h]);
        expect(L.cover.w).toBe(L.cover.h);
        const boxes = [L.cover, L.title, L.meta, L.rule, L.tagline!, L.price!, ...(L.qr ? [L.qr] : [])];
        for (const b of boxes) expect(inside(b, w, h)).toBe(true);
        if (L.qr) for (const b of [L.cover, L.title, L.meta, L.tagline!, L.price!]) expect(overlaps(b, L.qr)).toBe(false);
        expect(overlaps(L.title, L.cover)).toBe(false);
        expect(overlaps(L.price!, L.meta)).toBe(false);
        expect(overlaps(L.price!, L.tagline!)).toBe(false);
      });
    }
  }
  it('drops what is switched off', () => {
    const L = promoLayout('post', { showPrice: false, showQr: false, hasTagline: false });
    expect(L.price).toBeNull();
    expect(L.qr).toBeNull();
    expect(L.tagline).toBeNull();
  });
});

describe('price', () => {
  it('track price, else the profile default; blank or zero is no price, never free', () => {
    expect(resolvePromoPrice(29.99, 20)).toBe(29.99);
    expect(resolvePromoPrice(null, '25')).toBe(25);
    expect(resolvePromoPrice('', null)).toBeNull();
    expect(resolvePromoPrice(0, 0)).toBeNull();
    expect(formatPrice(30)).toBe('$30');
    expect(formatPrice(29.9)).toBe('$29.90');
  });
  it('lines', () => {
    const l = promoLines({ title: 'night shift', bpm: 140, key: 'F', scale: 'minor', priceUsd: 30, storeUrl: null, tagline: '  ' });
    expect(l).toEqual({ title: 'NIGHT SHIFT', meta: '140 BPM · F minor', price: 'Lease $30', tagline: null });
  });
});

describe('qr', () => {
  it('encodes the store URL as a square matrix with finder patterns', () => {
    const m = qrMatrix('https://uche-beatstore-g-a.vercel.app/store/00000000-0000-4000-8000-000000000001');
    expect(m).not.toBeNull();
    const n = m!.length;
    expect(m!.every((row) => row.length === n)).toBe(true);
    // Finder pattern corners are dark.
    expect(m![0][0] && m![0][n - 1] && m![n - 1][0]).toBe(true);
  });
  it('refuses nothing or too much', () => {
    expect(qrMatrix(null)).toBeNull();
    expect(qrMatrix('x'.repeat(600))).toBeNull();
  });
  it('file names', () => {
    expect(promoFileName('A/B', 'story')).toBe('A B - Story.png');
  });
});
