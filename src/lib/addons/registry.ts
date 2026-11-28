/**
 * Add-ons: optional tools that live inside the beatstore dashboard but are
 * built elsewhere. An add-on is installed when its files are present on this
 * deployment; the dashboard probes a small manifest to know.
 *
 * Today: U2C Studio, the beat-video editor (BEATMAKING-VISUALS), built into
 * public/u2c-studio/ by scripts/addons/sync-studio.ts.
 */

export interface AddonDef {
  id: string;
  name: string;
  tagline: string;
  description: string;
  /** Where the dashboard opens it. */
  href: (trackId?: string | null) => string;
  /** A file the installed add-on always has; a 200 means installed. */
  manifest: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The Studio add-on page, optionally opened on one of the producer's beats. */
export function studioHref(trackId?: string | null): string {
  return trackId && UUID.test(trackId) ? `/addons/studio?track=${trackId.toLowerCase()}` : '/addons/studio';
}

export const ADDONS: AddonDef[] = [
  {
    id: 'u2c-studio',
    name: 'U2C Studio',
    tagline: 'Beat-video editor',
    description:
      'Make the video for a beat: looks, stages, a keyframe timeline, and an MP4 export. Open it from a beat and the audio and cover load by themselves; send the finished video back to the store in one click.',
    href: studioHref,
    manifest: '/u2c-studio/store-addon.json',
  },
];

export interface AddonManifest {
  addon: string;
  studioCommit: string | null;
  syncedAt: string;
  files: number;
}

/** A manifest answer we trust enough to show; anything else reads as not installed. */
export function parseAddonManifest(raw: unknown, expectedId: string): AddonManifest | null {
  const m = raw as Partial<AddonManifest> | null;
  if (!m || typeof m !== 'object' || m.addon !== expectedId) return null;
  return {
    addon: expectedId,
    studioCommit: typeof m.studioCommit === 'string' ? m.studioCommit.slice(0, 12) : null,
    syncedAt: typeof m.syncedAt === 'string' ? m.syncedAt : '',
    files: typeof m.files === 'number' ? m.files : 0,
  };
}
