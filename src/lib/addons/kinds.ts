/**
 * The add-on vocabulary, as plain constants. Kept apart from manifest.ts (which
 * needs zod) so the bundle that runs INSIDE an add-on (the bridge, the message
 * protocol) can share it without dragging a validation library into the browser.
 */

/** What an add-on may read from the beatstore on the producer's behalf. */
export const ADDON_CAPABILITIES = ['track.read', 'track.audio', 'track.cover', 'output.send'] as const;
export type AddonCapability = (typeof ADDON_CAPABILITIES)[number];

/** What an add-on can hand back to the store. Each kind has its own routes and rules. */
export const ADDON_OUTPUT_KINDS = ['visualizer'] as const;
export type AddonOutputKind = (typeof ADDON_OUTPUT_KINDS)[number];

/** The optional cloud side. */
/** `publish`: send a beat's video to the producer's own social channel (lib/publishing). */
export const ADDON_CLOUD_FEATURES = ['upload', 'render', 'publish'] as const;
export type AddonCloudFeature = (typeof ADDON_CLOUD_FEATURES)[number];
