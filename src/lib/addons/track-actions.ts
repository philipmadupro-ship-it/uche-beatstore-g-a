/**
 * The "Add-ons" group of a library beat's ⋯ menu, decided by the manifests.
 * Pure: which add-ons contribute, in registry order; an embedded add-on only
 * once it is installed (a menu item that leads to "not installed" is worse
 * than no item); a native one always.
 */
import type { AddonManifest } from './manifest';

export interface TrackAddonAction {
  /** `<addon-id>:<action-id>`, unique across add-ons. */
  key: string;
  addonId: string;
  addonName: string;
  label: string;
  shortcut?: string;
  /** Still contains `{track}`; fill it with `trackActionHref`. */
  path: string;
}

export function trackActionsFor(addons: readonly AddonManifest[], installed: ReadonlySet<string>): TrackAddonAction[] {
  const out: TrackAddonAction[] = [];
  const used = new Set<string>();
  for (const a of addons) {
    if (!a.opensOn.includes('track')) continue;
    if (a.kind === 'embedded' && !installed.has(a.id)) continue;
    for (const t of a.trackActions) {
      // One accelerator per letter across the whole menu: the first add-on to claim it keeps it.
      const shortcut = t.shortcut && !used.has(t.shortcut) ? t.shortcut : undefined;
      if (shortcut) used.add(shortcut);
      out.push({ key: `${a.id}:${t.id}`, addonId: a.id, addonName: a.name, label: t.label, shortcut, path: t.path });
    }
  }
  return out;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The URL of an action on one beat. A non-uuid id never reaches a URL. */
export function trackActionHref(path: string, trackId: string): string | null {
  return UUID.test(trackId) ? path.replace('{track}', trackId.toLowerCase()) : null;
}
