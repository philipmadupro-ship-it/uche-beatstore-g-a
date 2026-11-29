/**
 * The add-on contract. Every add-on, whoever builds it and wherever it runs,
 * declares ONE manifest in this shape; the dashboard, the Add-ons page, the
 * install probe, the message protocol and the conformance check all read it.
 *
 * Three rules this schema enforces rather than documents:
 *  1. LOCAL FIRST. `local` is the literal `true`: an add-on must be usable
 *     without the cloud. Opening it, editing, exporting never wait on a server.
 *  2. CLOUD IS A SIDE. `cloud` lists optional features (send the result to the
 *     store, render on a worker). Null = none. A feature here is something the
 *     producer chooses to do, never something the add-on needs to start.
 *  3. ONE WAY TO ASK FOR POWER. `capabilities` and `tokenScopes` name what the
 *     add-on reads and writes. A browser add-on rides the producer's session; a
 *     plugin or script uses a personal access token with those same scopes and
 *     the same HTTP routes, so web and plugin can never drift apart.
 */
import { z } from 'zod';
import { TOKEN_SCOPES } from '../auth/token-scopes';

export { ADDON_CAPABILITIES, ADDON_CLOUD_FEATURES, ADDON_OUTPUT_KINDS } from './kinds';
export type { AddonCapability, AddonCloudFeature, AddonOutputKind } from './kinds';
import { ADDON_CAPABILITIES, ADDON_CLOUD_FEATURES, ADDON_OUTPUT_KINDS } from './kinds';

export const ADDON_ID = /^[a-z][a-z0-9-]{1,39}$/;

const safePath = (p: string) => p.startsWith('/') && !p.startsWith('//') && !p.includes('..') && !/[\s\\?#]/.test(p);

export const AddonManifestSchema = z.object({
  schema: z.literal(1),
  id: z.string().regex(ADDON_ID),
  name: z.string().trim().min(1).max(60),
  tagline: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(400),
  /**
   * `embedded`: static files served from /addons/<id>/ and framed by the
   * dashboard (entry must be exactly /addons/<id>/index.html).
   * `native`: a page of the dashboard itself (entry is its route).
   */
  kind: z.enum(['embedded', 'native']),
  entry: z.string().refine(safePath, 'entry must be a plain site path'),
  /** Which dashboard hub lists it. */
  hub: z.enum(['catalog']).default('catalog'),
  /** What it can be opened on: a track from the library puts `?track=<uuid>` on its URL. */
  opensOn: z.array(z.enum(['track'])).default([]),
  capabilities: z.array(z.enum(ADDON_CAPABILITIES)).default([]),
  outputs: z.array(z.enum(ADDON_OUTPUT_KINDS)).default([]),
  local: z.literal(true),
  cloud: z.object({ features: z.array(z.enum(ADDON_CLOUD_FEATURES)).min(1) }).strict().nullable().default(null),
  /** Scopes of the token a plugin / script of this add-on uses. Empty = browser only. */
  tokenScopes: z.array(z.enum(TOKEN_SCOPES)).default([]),
}).strict().superRefine((m, ctx) => {
  if (m.kind === 'embedded' && m.entry !== `/addons/${m.id}/index.html`) {
    ctx.addIssue({ code: 'custom', path: ['entry'], message: `an embedded add-on's entry must be /addons/${m.id}/index.html` });
  }
  if (m.kind === 'native' && m.entry.startsWith('/addons/')) {
    ctx.addIssue({ code: 'custom', path: ['entry'], message: 'a native add-on is a dashboard route outside /addons/' });
  }
  if (m.outputs.length > 0 && !m.capabilities.includes('output.send')) {
    ctx.addIssue({ code: 'custom', path: ['capabilities'], message: 'an add-on with outputs must declare output.send' });
  }
  if (m.cloud && m.cloud.features.includes('upload') && !m.capabilities.includes('output.send')) {
    ctx.addIssue({ code: 'custom', path: ['cloud'], message: 'cloud upload needs the output.send capability' });
  }
  if (m.cloud?.features.includes('render') && !m.tokenScopes.includes('visualizer:render')) {
    ctx.addIssue({ code: 'custom', path: ['tokenScopes'], message: 'cloud render needs the visualizer:render scope' });
  }
});
export type AddonManifest = z.infer<typeof AddonManifestSchema>;

/** What the build writes next to an embedded add-on's files (store-addon.json). */
export const InstalledAddonSchema = z.object({
  manifest: AddonManifestSchema,
  build: z.object({
    source: z.string().max(80).nullable(),
    syncedAt: z.string().max(40),
    files: z.number().int().nonnegative(),
  }).strict(),
}).strict();
export type InstalledAddon = z.infer<typeof InstalledAddonSchema>;

/** Where an embedded add-on's install record lives. */
export const installRecordPath = (id: string) => `/addons/${id}/store-addon.json`;

/** An install record we trust enough to show: valid, and for the add-on we asked about. */
export function parseInstalledAddon(raw: unknown, expectedId: string): InstalledAddon | null {
  const r = InstalledAddonSchema.safeParse(raw);
  return r.success && r.data.manifest.id === expectedId ? r.data : null;
}

/** The dashboard URL that opens an add-on, optionally on one of the producer's tracks. */
export function addonHref(m: Pick<AddonManifest, 'id' | 'kind' | 'entry' | 'opensOn'>, trackId?: string | null): string {
  const base = m.kind === 'native' ? m.entry : `/addons/${m.id}`;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return trackId && m.opensOn.includes('track') && uuid.test(trackId) ? `${base}?track=${trackId.toLowerCase()}` : base;
}
