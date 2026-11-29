import { describe, expect, it } from 'vitest';
import {
  ADDON_CLOUD_FEATURES, AddonManifestSchema, addonHref, installRecordPath, parseInstalledAddon, type AddonManifest,
} from './manifest';
import { ADDONS, getAddon, isBuiltIn, studioHref } from './registry';
import { MSG_OUTPUT, MSG_READY, outputHref, outputMessage, readAddonMessage, readyMessage } from './protocol';

const T = '0b2a3c4d-1111-4222-8333-444455556666';
const O = '50000000-0000-4000-8000-000000000001';

const embedded = (over: Record<string, unknown> = {}) => ({
  schema: 1, id: 'demo', name: 'Demo', tagline: 'A demo', description: 'Does a thing.', kind: 'embedded', entry: '/addons/demo/index.html',
  hub: 'catalog', opensOn: [], capabilities: [], outputs: [], local: true, cloud: null, tokenScopes: [], ...over,
});

describe('the manifest contract', () => {
  it('every registered add-on is valid, uniquely named and local-first', () => {
    expect(new Set(ADDONS.map((a) => a.id)).size).toBe(ADDONS.length);
    for (const a of ADDONS) {
      expect(AddonManifestSchema.safeParse(a).success, a.id).toBe(true);
      expect(a.local).toBe(true);
      expect(a.hub).toBe('catalog');
    }
  });
  it('local-first is enforced: an add-on cannot require the cloud', () => {
    expect(AddonManifestSchema.safeParse(embedded({ local: false })).success).toBe(false);
    expect(AddonManifestSchema.safeParse(embedded({ cloud: { features: [] } })).success).toBe(false);
    expect(AddonManifestSchema.safeParse(embedded()).success).toBe(true);
  });
  it('ids and entries are plain and match their kind', () => {
    expect(AddonManifestSchema.safeParse(embedded({ id: 'Bad Id' })).success).toBe(false);
    expect(AddonManifestSchema.safeParse(embedded({ entry: '/addons/other/index.html' })).success).toBe(false);
    expect(AddonManifestSchema.safeParse(embedded({ entry: '//evil.example/x' })).success).toBe(false);
    expect(AddonManifestSchema.safeParse(embedded({ kind: 'native', entry: '/addons/demo/index.html' })).success).toBe(false);
    expect(AddonManifestSchema.safeParse(embedded({ kind: 'native', entry: '/cover-art' })).success).toBe(true);
    expect(AddonManifestSchema.safeParse(embedded({ entry: '/addons/demo/../x' })).success).toBe(false);
    expect(AddonManifestSchema.safeParse({ ...embedded(), extra: 1 }).success).toBe(false);
  });
  it('power is declared coherently: outputs, cloud upload and cloud render each need their capability / scope', () => {
    expect(AddonManifestSchema.safeParse(embedded({ outputs: ['visualizer'] })).success).toBe(false);
    expect(AddonManifestSchema.safeParse(embedded({ outputs: ['visualizer'], capabilities: ['output.send'] })).success).toBe(true);
    expect(AddonManifestSchema.safeParse(embedded({ cloud: { features: ['upload'] } })).success).toBe(false);
    expect(AddonManifestSchema.safeParse(embedded({ cloud: { features: ['render'] }, capabilities: ['output.send'] })).success).toBe(false);
    expect(AddonManifestSchema.safeParse(embedded({ cloud: { features: ['render'] }, capabilities: ['output.send'], tokenScopes: ['visualizer:render'] })).success).toBe(true);
    expect(ADDON_CLOUD_FEATURES).toEqual(['upload', 'render']);
  });
});

describe('registry + links', () => {
  it('knows Studio (embedded, cloud optional) and Cover Art (built in)', () => {
    const studio = getAddon('u2c-studio')!;
    expect(studio.kind).toBe('embedded');
    expect(studio.cloud?.features).toEqual(['upload', 'render']);
    expect(isBuiltIn(getAddon('cover-art')!)).toBe(true);
    expect(isBuiltIn(studio)).toBe(false);
  });
  it('opens on a beat only when the add-on says it can', () => {
    expect(studioHref(T)).toBe(`/addons/u2c-studio?track=${T}`);
    expect(studioHref('../x')).toBe('/addons/u2c-studio');
    expect(addonHref(getAddon('cover-art')!, T)).toBe('/cover-art');
    expect(installRecordPath('u2c-studio')).toBe('/addons/u2c-studio/store-addon.json');
  });
});

describe('install record', () => {
  const rec = (m: AddonManifest | Record<string, unknown>) => ({ manifest: m, build: { source: '53f719f', syncedAt: '2026-11-28T00:00:00Z', files: 105 } });
  it('trusts only a valid record for the add-on asked about', () => {
    const studio = getAddon('u2c-studio')!;
    expect(parseInstalledAddon(rec(studio), 'u2c-studio')?.build.files).toBe(105);
    expect(parseInstalledAddon(rec(studio), 'cover-art')).toBeNull();
    expect(parseInstalledAddon(rec({ ...studio, local: false }), 'u2c-studio')).toBeNull();
    expect(parseInstalledAddon('<html>404</html>', 'u2c-studio')).toBeNull();
    expect(parseInstalledAddon(null, 'u2c-studio')).toBeNull();
  });
});

describe('the host/add-on protocol', () => {
  const studio = getAddon('u2c-studio')!;
  const own = 'https://s.example';
  const ok = outputMessage('u2c-studio', 'visualizer', T, O);
  it('round-trips a valid output and a ready message', () => {
    expect(readAddonMessage({ origin: own, data: ok }, own, studio)).toEqual(ok);
    expect(readAddonMessage({ origin: own, data: readyMessage('u2c-studio') }, own, studio)?.type).toBe(MSG_READY);
    expect(ok.type).toBe(MSG_OUTPUT);
    expect(outputHref(ok)).toBe(`/visualizer/${T}`);
  });
  it('refuses a foreign origin, another add-on, a wrong version, a bad id and an undeclared kind', () => {
    expect(readAddonMessage({ origin: 'https://evil.example', data: ok }, own, studio)).toBeNull();
    expect(readAddonMessage({ origin: own, data: { ...ok, addonId: 'cover-art' } }, own, studio)).toBeNull();
    expect(readAddonMessage({ origin: own, data: { ...ok, protocol: 2 } }, own, studio)).toBeNull();
    expect(readAddonMessage({ origin: own, data: { ...ok, trackId: 'x' } }, own, studio)).toBeNull();
    expect(readAddonMessage({ origin: own, data: { ...ok, outputId: '../x' } }, own, studio)).toBeNull();
    expect(readAddonMessage({ origin: own, data: { ...ok, kind: 'fashion' } }, own, studio)).toBeNull();
    expect(readAddonMessage({ origin: own, data: ok }, own, getAddon('cover-art')!)).toBeNull(); // cover-art declares no outputs
    expect(readAddonMessage({ origin: own, data: null }, own, studio)).toBeNull();
    expect(readAddonMessage({ origin: own, data: 'u2c-studio:uploaded' }, own, studio)).toBeNull();
  });
});
