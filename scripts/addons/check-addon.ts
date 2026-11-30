/**
 * Conformance check for an EMBEDDED add-on's built folder (public/addons/<id>/).
 * Every add-on must pass the same rules, so the dashboard treats them all alike:
 *
 *   node --experimental-strip-types scripts/addons/check-addon.ts [public/addons/<id> ...]
 *
 * With no arguments it checks every folder under public/addons/. Exit 1 on any
 * problem. The rules are exported (and tested) as `checkAddonFolder`.
 *
 * Erasable TypeScript only; no imports from the app (it must run anywhere).
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ID = /^[a-z][a-z0-9-]{1,39}$/;
/** Brand faces that are licensed to the owner and must never ship inside any add-on. */
const LICENSED_FONT = /(^|\/)(akira|synkopy)/i;
const MAX_FILE_BYTES = 16 * 1024 * 1024;

function walk(dir: string, base = dir, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, base, out);
    else out.push(relative(base, full).replace(/\\/g, '/'));
  }
  return out;
}

export interface CheckOptions {
  /** The add-on declares it can send results to the store, so its page must load the bridge. */
  expectBridge?: boolean;
}

/** Problems found in one add-on folder; empty = conforms. */
export function checkAddonFolder(dir: string, opts: CheckOptions = {}): string[] {
  const problems: string[] = [];
  const folder = resolve(dir);
  const id = folder.split(/[\\/]/).pop() ?? '';
  if (!ID.test(id)) problems.push(`folder name "${id}" is not a valid add-on id`);

  const recordPath = join(folder, 'store-addon.json');
  if (!existsSync(recordPath)) return [...problems, 'store-addon.json is missing (the install record)'];
  let record: { manifest?: Record<string, unknown>; build?: Record<string, unknown> };
  try { record = JSON.parse(readFileSync(recordPath, 'utf8')); } catch { return [...problems, 'store-addon.json is not valid JSON']; }
  const m = record.manifest;
  if (!m || typeof m !== 'object') return [...problems, 'store-addon.json has no manifest'];

  if (m.id !== id) problems.push(`manifest id "${String(m.id)}" does not match the folder "${id}"`);
  if (m.kind !== 'embedded') problems.push('only an embedded add-on has a built folder');
  if (m.local !== true) problems.push('manifest.local must be true: every add-on works without the cloud');
  if (m.entry !== `/addons/${id}/index.html`) problems.push(`manifest.entry must be /addons/${id}/index.html`);
  if (!record.build || typeof record.build.syncedAt !== 'string') problems.push('store-addon.json has no build record');

  const index = join(folder, 'index.html');
  if (!existsSync(index)) problems.push('index.html is missing');
  const sends = Array.isArray(m.capabilities) && (m.capabilities as unknown[]).includes('output.send');
  if ((opts.expectBridge ?? sends) && existsSync(index) && !readFileSync(index, 'utf8').includes('bridge/entry.js')) {
    problems.push('the add-on can send results to the store but index.html does not load bridge/entry.js');
  }

  for (const rel of walk(folder)) {
    if (LICENSED_FONT.test(rel)) problems.push(`${rel}: a licensed brand font must never ship in an add-on`);
    if (statSync(join(folder, rel)).size > MAX_FILE_BYTES) problems.push(`${rel}: larger than ${MAX_FILE_BYTES / 1024 / 1024} MB`);
    if (/\.(map)$/i.test(rel)) problems.push(`${rel}: source maps do not belong in a deployed add-on`);
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(process.cwd(), 'public', 'addons');
  const targets = process.argv.slice(2).length ? process.argv.slice(2) : existsSync(root) ? readdirSync(root).map((n) => join(root, n)).filter((p) => statSync(p).isDirectory()) : [];
  let bad = 0;
  for (const t of targets) {
    const problems = checkAddonFolder(t);
    console.log(problems.length ? `FAIL ${t}\n  - ${problems.join('\n  - ')}` : `ok   ${t}`);
    bad += problems.length;
  }
  process.exit(bad ? 1 : 0);
}
