/**
 * Personal access token scopes (mig 207). Pure and browser-safe on purpose: the
 * add-on manifests (lib/addons) name scopes too, and lib/auth/api-token pulls in
 * node:crypto, which must never reach a client bundle.
 *
 * `visualizer:write` sends / lists / deletes beat videos; `visualizer:render`
 * lets the cloud render worker claim jobs.
 */
export const TOKEN_SCOPES = ['visualizer:write', 'visualizer:render'] as const;
export type TokenScope = (typeof TOKEN_SCOPES)[number];
