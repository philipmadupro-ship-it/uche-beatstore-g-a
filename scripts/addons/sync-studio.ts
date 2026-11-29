/**
 * Build the U2C Studio add-on into public/addons/u2c-studio/.
 *
 *   node --experimental-strip-types scripts/addons/sync-studio.ts \
 *        --from /path/to/BEATMAKING-VISUALS/web-app [--to public/addons/u2c-studio]
 *
 * It builds the EMBEDDED add-on `u2c-studio` (manifest: src/lib/addons/manifests/
 * u2c-studio.json; contract and checklist: docs/addons.md). What it does: copies Studio's web app (index.html, src, assets, NOTICE) without
 * tests, demos, notes, sample covers or any licensed font (Akira Expanded and
 * Synkopy are never in the public Studio repo and must never be copied here),
 * transpiles the store bridge (src/lib/addons/studio-bridge) into
 * bridge/*.js, and adds ONE script tag to index.html. Studio's own files are not
 * edited. Re-running is safe: the target folder is rebuilt from scratch.
 *
 * Erasable TypeScript only (Node runs it as is); the pure parts are exported
 * and tested in src/lib/addons/sync-studio.test.ts.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

export const ADDON_ID = 'u2c-studio';

export const BRIDGE_MARKER = '<!-- u2c-store-bridge -->';
export const BRIDGE_TAG = `${BRIDGE_MARKER}<script type="module" src="bridge/entry.js"></script>`;

/** What of Studio's web app ships in the add-on. Paths are relative to web-app/, forward slashes. */
export function isStudioFileIncluded(rel: string): boolean {
  const p = rel.replace(/\\/g, '/');
  if (p === 'index.html' || p === 'NOTICE') return true;
  if (/(^|\/)(akira|synkopy)/i.test(p)) return false; // licensed brand faces: never
  if (/\.(map|md|txt)$/i.test(p) && !/^assets\/fonts\/OFL-/.test(p)) return false;
  if (p.startsWith('assets/covers/')) return false; // sample covers; the store supplies the track's own
  if (p.startsWith('src/') || p.startsWith('assets/')) return true;
  return false; // tests, demo, refs, tools, PUBLISH-*, notes
}

/** Put the bridge's script tag in index.html once. */
export function injectBridge(html: string): string {
  if (html.includes(BRIDGE_MARKER)) return html;
  const i = html.lastIndexOf('</body>');
  return i === -1 ? `${html}\n${BRIDGE_TAG}\n` : `${html.slice(0, i)}${BRIDGE_TAG}\n${html.slice(i)}`;
}

/** The bridge is served as flat files, so every relative import becomes `./<basename>.js`. */
export function flattenImports(js: string): string {
  return js.replace(/(from\s+|import\s*\(\s*|import\s+)(['"])(\.{1,2}\/[^'"]*)\2/g, (_m, pre: string, q: string, spec: string) => {
    const base = spec.split('/').pop()!.replace(/\.(js|ts)$/, '');
    return `${pre}${q}./${base}.js${q}`;
  });
}

/** TypeScript → browser ES module, imports flattened. */
export function transpileBridgeFile(source: string, fileName: string): string {
  const out = ts.transpileModule(source, {
    fileName,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: false, isolatedModules: true },
  });
  return flattenImports(out.outputText);
}

/** The TS files the bridge needs, relative to the repo root. Every one must be browser-safe and dependency-free. */
export const BRIDGE_SOURCES = [
  'src/lib/addons/studio-bridge/entry.ts',
  'src/lib/addons/studio-bridge/core.ts',
  'src/lib/addons/protocol.ts',
  'src/lib/addons/kinds.ts',
  'src/lib/visualizers/client-upload.ts',
  'src/lib/visualizers/detect.ts',
  'src/lib/visualizers/rules.ts',
  'src/lib/visualizers/render-jobs.ts',
] as const;

function walk(dir: string, base = dir, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, base, out);
    else out.push(relative(base, full).replace(/\\/g, '/'));
  }
  return out;
}

export function buildStudioAddon(opts: { from: string; to: string; repoRoot: string }): { files: number; bridge: number; manifestId: string } {
  const from = resolve(opts.from);
  if (!existsSync(join(from, 'index.html'))) throw new Error(`${from} does not look like Studio's web-app (no index.html)`);
  const to = resolve(opts.to);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });

  let files = 0;
  for (const rel of walk(from)) {
    if (!isStudioFileIncluded(rel)) continue;
    const dest = join(to, rel);
    mkdirSync(dirname(dest), { recursive: true });
    if (rel === 'index.html') writeFileSync(dest, injectBridge(readFileSync(join(from, rel), 'utf8')));
    else cpSync(join(from, rel), dest);
    files += 1;
  }

  mkdirSync(join(to, 'bridge'), { recursive: true });
  for (const src of BRIDGE_SOURCES) {
    const name = src.split('/').pop()!.replace(/\.ts$/, '.js');
    writeFileSync(join(to, 'bridge', name), transpileBridgeFile(readFileSync(join(opts.repoRoot, src), 'utf8'), src));
  }

  // The install record: the manifest the dashboard declared for this add-on, plus what was built.
  // The dashboard validates it (lib/addons/manifest#parseInstalledAddon); the conformance check reads it too.
  const manifest = JSON.parse(readFileSync(join(opts.repoRoot, 'src', 'lib', 'addons', 'manifests', `${ADDON_ID}.json`), 'utf8')) as { id: string };
  if (manifest.id !== ADDON_ID) throw new Error(`manifest id ${manifest.id} is not ${ADDON_ID}`);
  const commit = spawnSync('git', ['-C', from, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim() || null;
  writeFileSync(
    join(to, 'store-addon.json'),
    JSON.stringify({ manifest, build: { source: commit, syncedAt: new Date().toISOString(), files } }, null, 2) + '\n',
  );
  return { files, bridge: BRIDGE_SOURCES.length, manifestId: manifest.id };
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const from = arg('from');
  if (!from) { console.error('Usage: sync-studio.ts --from <BEATMAKING-VISUALS/web-app> [--to public/u2c-studio]'); process.exit(2); }
  const repoRoot = resolve(dirname(new URL(import.meta.url).pathname), '..', '..');
  const r = buildStudioAddon({ from, to: arg('to') ?? join(repoRoot, 'public', 'addons', ADDON_ID), repoRoot });
  console.log(`${r.manifestId} add-on built: ${r.files} Studio files + ${r.bridge} bridge modules`);
}
