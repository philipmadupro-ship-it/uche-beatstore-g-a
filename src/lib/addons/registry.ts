/**
 * The add-on registry: every add-on the dashboard knows, each declared by a
 * manifest (./manifests/*.json) that the schema validates when this module
 * loads, so a malformed or inconsistent manifest fails the build, not a page.
 *
 * Adding an add-on = one manifest here + (for an embedded one) its files built
 * into public/addons/<id>/. See docs/addons.md.
 */
import { AddonManifestSchema, addonHref, installRecordPath, type AddonManifest } from './manifest';
import u2cStudio from './manifests/u2c-studio.json';
import coverArt from './manifests/cover-art.json';
import batchVideo from './manifests/batch-video.json';
import promoPack from './manifests/promo-pack.json';
import stemsPack from './manifests/stems-pack.json';
import youtubePublisher from './manifests/youtube-publisher.json';

export const ADDONS: AddonManifest[] = [u2cStudio, coverArt, batchVideo, promoPack, stemsPack, youtubePublisher].map((m) => AddonManifestSchema.parse(m));

export const getAddon = (id: string): AddonManifest | undefined => ADDONS.find((a) => a.id === id);

/** U2C Studio, optionally opened on one of the producer's beats. */
export function studioHref(trackId?: string | null): string {
  return addonHref(getAddon('u2c-studio')!, trackId);
}

/** Native add-ons are part of the dashboard (always there); embedded ones are installed when their record answers. */
export const isBuiltIn = (m: AddonManifest) => m.kind === 'native';

export { installRecordPath };
