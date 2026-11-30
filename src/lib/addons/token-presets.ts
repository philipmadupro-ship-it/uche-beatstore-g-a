/**
 * Access-token presets for Settings → Access tokens, derived from the add-on
 * manifests so a plugin's token and the add-on it belongs to always agree on
 * scopes. Pure.
 */
import type { AddonManifest } from './manifest';
import type { TokenScope } from '../auth/token-scopes';

export interface TokenPreset {
  id: string;
  label: string;
  scopes: TokenScope[];
}

export function tokenPresetsFor(addons: readonly AddonManifest[]): TokenPreset[] {
  const out: TokenPreset[] = [];
  for (const a of addons) {
    if (a.tokenScopes.length === 0) continue;
    const plugin = a.tokenScopes.filter((s) => s !== 'visualizer:render');
    if (plugin.length > 0) out.push({ id: `${a.id}:plugin`, label: `${a.name}: plugin or script`, scopes: plugin });
    // The worker renders and uploads videos; it never needs to send beats.
    if (a.cloud?.features.includes('render')) out.push({ id: `${a.id}:render`, label: `${a.name}: render worker`, scopes: a.tokenScopes.filter((s) => s !== 'beats:write') });
  }
  return out;
}
