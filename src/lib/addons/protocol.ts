/**
 * The one message protocol between an embedded add-on and the dashboard that
 * frames it (window.postMessage, same origin). Every embedded add-on speaks
 * exactly this; nothing here is Studio-specific.
 *
 *   add-on → host   addon:ready    the add-on has started
 *   add-on → host   addon:output   something it made is now stored in the cloud
 *
 * What an add-on is allowed to do is decided by the SERVER (its cookie or token
 * against the real routes); this protocol only carries notifications, so the
 * host can show the result. The host accepts a message only from its own
 * origin, for the add-on it framed, in this exact shape, and for an output kind
 * the add-on's manifest declares. Pure: no DOM, so the bridge bundle can share it.
 */
import { ADDON_OUTPUT_KINDS, type AddonOutputKind } from './kinds';
import type { AddonManifest } from './manifest';

export const ADDON_PROTOCOL_VERSION = 1;
export const MSG_READY = 'addon:ready' as const;
export const MSG_OUTPUT = 'addon:output' as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AddonReadyMessage {
  type: typeof MSG_READY;
  protocol: number;
  addonId: string;
}

export interface AddonOutputMessage {
  type: typeof MSG_OUTPUT;
  protocol: number;
  addonId: string;
  kind: AddonOutputKind;
  trackId: string;
  outputId: string;
}

export type AddonMessage = AddonReadyMessage | AddonOutputMessage;

export const readyMessage = (addonId: string): AddonReadyMessage => ({ type: MSG_READY, protocol: ADDON_PROTOCOL_VERSION, addonId });

export const outputMessage = (addonId: string, kind: AddonOutputKind, trackId: string, outputId: string): AddonOutputMessage => ({
  type: MSG_OUTPUT, protocol: ADDON_PROTOCOL_VERSION, addonId, kind, trackId, outputId,
});

/**
 * Read one message for the add-on the host framed. Null for anything else: a
 * foreign origin, another add-on's message, a wrong protocol version, a
 * malformed field, or an output kind the manifest does not declare.
 */
export function readAddonMessage(
  event: { origin: string; data: unknown },
  ownOrigin: string,
  manifest: Pick<AddonManifest, 'id' | 'outputs'>,
): AddonMessage | null {
  if (event.origin !== ownOrigin) return null;
  const d = event.data as Record<string, unknown> | null;
  if (!d || typeof d !== 'object') return null;
  if (d.protocol !== ADDON_PROTOCOL_VERSION || d.addonId !== manifest.id) return null;
  if (d.type === MSG_READY) return { type: MSG_READY, protocol: ADDON_PROTOCOL_VERSION, addonId: manifest.id };
  if (d.type === MSG_OUTPUT) {
    const kind = d.kind as AddonOutputKind;
    if (!ADDON_OUTPUT_KINDS.includes(kind) || !manifest.outputs.includes(kind)) return null;
    if (typeof d.trackId !== 'string' || !UUID.test(d.trackId)) return null;
    if (typeof d.outputId !== 'string' || !UUID.test(d.outputId)) return null;
    return { type: MSG_OUTPUT, protocol: ADDON_PROTOCOL_VERSION, addonId: manifest.id, kind, trackId: d.trackId, outputId: d.outputId };
  }
  return null;
}

/** Where the host sends the producer to see an output. One place, so every add-on lands the same way. */
export function outputHref(m: AddonOutputMessage): string {
  switch (m.kind) {
    case 'visualizer': return `/visualizer/${m.trackId}`;
  }
}
