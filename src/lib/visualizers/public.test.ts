import { describe, expect, it } from 'vitest';
import { pickPublicVideos, publicVideoPath, trackMayShowVideo, type PublicVizRow } from './public';

const T = '0b2a3c4d-1111-4222-8333-444455556666';
const row = (o: Partial<PublicVizRow> & { id: string }): PublicVizRow => ({
  user_id: 'owner', aspect: '9:16', length_s: '30.00', is_public: true, created_at: '2026-11-01T00:00:00Z', ...o,
});

describe('trackMayShowVideo', () => {
  const ok = { user_id: 'owner', store_listed: true, org_id: null };
  it('needs a listed producer track', () => {
    expect(trackMayShowVideo(ok, true)).toBe(true);
    expect(trackMayShowVideo({ ...ok, store_listed: false }, true)).toBe(false);
    expect(trackMayShowVideo({ ...ok, store_listed: null }, true)).toBe(false);
    expect(trackMayShowVideo({ ...ok, org_id: 'org-1' }, true)).toBe(false);
    expect(trackMayShowVideo({ ...ok, user_id: null }, true)).toBe(false);
    expect(trackMayShowVideo(ok, false)).toBe(false);
    expect(trackMayShowVideo(null, true)).toBe(false);
  });
});

describe('pickPublicVideos', () => {
  it('keeps only switched-on videos of the track owner', () => {
    const out = pickPublicVideos([row({ id: 'a', is_public: false }), row({ id: 'b', user_id: 'someone-else' }), row({ id: 'c' })], T, 'owner');
    expect(out.map((v) => v.id)).toEqual(['c']);
  });
  it('takes the newest per aspect and lists portrait first', () => {
    const out = pickPublicVideos([
      row({ id: 'wide-old', aspect: '16:9', created_at: '2026-01-01T00:00:00Z' }),
      row({ id: 'wide-new', aspect: '16:9', created_at: '2026-06-01T00:00:00Z' }),
      row({ id: 'tall', aspect: '9:16' }),
    ], T, 'owner');
    expect(out.map((v) => v.id)).toEqual(['tall', 'wide-new']);
    expect(out[0]).toEqual({ id: 'tall', aspect: '9:16', lengthSeconds: 30, src: publicVideoPath(T, 'tall') });
  });
  it('exposes no storage reference', () => {
    const out = pickPublicVideos([{ ...row({ id: 'x' }), video_url: 'r2://private/x.mp4' } as PublicVizRow], T, 'owner');
    expect(JSON.stringify(out)).not.toContain('r2://');
  });
});
