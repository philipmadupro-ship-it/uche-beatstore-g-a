import { describe, expect, it } from 'vitest';
import { ADDONS, parseAddonManifest, studioHref } from './registry';

const T = '0b2a3c4d-1111-4222-8333-444455556666';

describe('studioHref', () => {
  it('opens on a beat only for a real uuid', () => {
    expect(studioHref(T)).toBe(`/addons/studio?track=${T}`);
    expect(studioHref(T.toUpperCase())).toBe(`/addons/studio?track=${T}`);
    expect(studioHref('../x')).toBe('/addons/studio');
    expect(studioHref(null)).toBe('/addons/studio');
  });
});

describe('parseAddonManifest', () => {
  it('reads our manifest and nothing else', () => {
    expect(parseAddonManifest({ addon: 'u2c-studio', studioCommit: '53f719fabcdef012345', syncedAt: '2026-11-28T00:00:00Z', files: 105 }, 'u2c-studio'))
      .toEqual({ addon: 'u2c-studio', studioCommit: '53f719fabcde', syncedAt: '2026-11-28T00:00:00Z', files: 105 });
    expect(parseAddonManifest({ addon: 'other' }, 'u2c-studio')).toBeNull();
    expect(parseAddonManifest('<html>404</html>', 'u2c-studio')).toBeNull();
    expect(parseAddonManifest(null, 'u2c-studio')).toBeNull();
  });
  it('registers Studio', () => {
    expect(ADDONS.map((a) => a.id)).toEqual(['u2c-studio']);
    expect(ADDONS[0].manifest).toBe('/u2c-studio/store-addon.json');
  });
});
