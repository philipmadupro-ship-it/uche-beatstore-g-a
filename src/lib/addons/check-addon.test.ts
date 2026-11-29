// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkAddonFolder } from '../../../scripts/addons/check-addon';
import { ADDON_ID } from '../../../scripts/addons/sync-studio';
import { ADDONS } from './registry';

const made: string[] = [];
afterEach(() => { while (made.length) rmSync(made.pop()!, { recursive: true, force: true }); });

function addon(id: string, over: { manifest?: Record<string, unknown>; files?: Record<string, string>; index?: string } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'addons-'));
  made.push(root);
  const dir = join(root, id);
  mkdirSync(dir, { recursive: true });
  const manifest = {
    schema: 1, id, kind: 'embedded', entry: `/addons/${id}/index.html`, local: true, capabilities: ['output.send'], ...over.manifest,
  };
  writeFileSync(join(dir, 'store-addon.json'), JSON.stringify({ manifest, build: { source: 'abc', syncedAt: 'now', files: 1 } }));
  writeFileSync(join(dir, 'index.html'), over.index ?? '<html><body><script type="module" src="bridge/entry.js"></script></body></html>');
  for (const [name, body] of Object.entries(over.files ?? {})) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), body);
  }
  return dir;
}

describe('checkAddonFolder', () => {
  it('accepts a conforming add-on', () => {
    expect(checkAddonFolder(addon('demo-tool'))).toEqual([]);
  });
  it('rejects each way an add-on can be inconsistent', () => {
    expect(checkAddonFolder(addon('demo', { manifest: { id: 'other' } })).join()).toMatch(/does not match the folder/);
    expect(checkAddonFolder(addon('demo', { manifest: { local: false } })).join()).toMatch(/without the cloud/);
    expect(checkAddonFolder(addon('demo', { manifest: { entry: '/elsewhere/index.html' } })).join()).toMatch(/manifest.entry/);
    expect(checkAddonFolder(addon('demo', { manifest: { kind: 'native' } })).join()).toMatch(/embedded/);
    expect(checkAddonFolder(addon('demo', { index: '<html></html>' })).join()).toMatch(/bridge\/entry.js/);
    expect(checkAddonFolder(addon('demo', { index: '<html></html>', manifest: { capabilities: [] } }))).toEqual([]);
    expect(checkAddonFolder(addon('demo', { files: { 'assets/fonts/AkiraExpanded.otf': 'x' } })).join()).toMatch(/licensed brand font/);
    expect(checkAddonFolder(addon('demo', { files: { 'src/main.js.map': '{}' } })).join()).toMatch(/source maps/);
  });
  it('rejects a folder with no install record or a broken one', () => {
    const root = mkdtempSync(join(tmpdir(), 'addons-')); made.push(root);
    mkdirSync(join(root, 'demo'));
    expect(checkAddonFolder(join(root, 'demo')).join()).toMatch(/store-addon.json is missing/);
    writeFileSync(join(root, 'demo', 'store-addon.json'), 'not json');
    expect(checkAddonFolder(join(root, 'demo')).join()).toMatch(/not valid JSON/);
    expect(checkAddonFolder(join(root, 'Bad Name')).join()).toMatch(/not a valid add-on id/);
  });
});

describe('the add-ons shipped in this repo', () => {
  const root = join(process.cwd(), 'public', 'addons');
  const folders = existsSync(root) ? readdirSync(root).filter((n) => statSync(join(root, n)).isDirectory()) : [];

  it('every built add-on conforms, and has a manifest in the registry', () => {
    for (const id of folders) {
      expect(checkAddonFolder(join(root, id)), id).toEqual([]);
      const declared = ADDONS.find((a) => a.id === id);
      expect(declared, `${id} has no manifest in src/lib/addons/manifests`).toBeTruthy();
      expect(declared?.kind).toBe('embedded');
      const record = JSON.parse(readFileSync(join(root, id, 'store-addon.json'), 'utf8'));
      expect(record.manifest, `${id}: the built manifest is stale, re-run its sync`).toEqual(declared);
    }
  });

  it('every embedded add-on in the registry is built, or knowingly not yet', () => {
    const missing = ADDONS.filter((a) => a.kind === 'embedded' && !folders.includes(a.id)).map((a) => a.id);
    expect(missing).toEqual([]);
  });

  it('the bridge bundle runs in a plain browser: relative imports only, nothing from node_modules', () => {
    for (const id of folders) {
      const dir = join(root, id, 'bridge');
      if (!existsSync(dir)) continue;
      for (const file of readdirSync(dir)) {
        const src = readFileSync(join(dir, file), 'utf8');
        for (const m of src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
          expect(m[1], `${id}/bridge/${file}`).toMatch(/^\.\/[a-z-]+\.js$/);
        }
      }
    }
  });

  it("the bridge's add-on id is the manifest's id", () => {
    const entry = readFileSync(join(process.cwd(), 'src/lib/addons/studio-bridge/entry.ts'), 'utf8');
    expect(entry).toContain(`const ADDON_ID = '${ADDON_ID}'`);
    expect(ADDONS.some((a) => a.id === ADDON_ID)).toBe(true);
  });
});
