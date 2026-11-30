'use client';

import { useEffect, useState } from 'react';
import { installRecordPath, parseInstalledAddon } from '@/lib/addons/manifest';
import { ADDONS } from '@/lib/addons/registry';

/**
 * Which EMBEDDED add-ons are installed on this deployment, probed once per page
 * load (the answer is cached for every component that asks). Native add-ons are
 * always there and are not listed. Starts empty, so a menu never offers an
 * add-on before it knows the add-on exists.
 */
let cached: Promise<ReadonlySet<string>> | null = null;

function probe(): Promise<ReadonlySet<string>> {
  cached ??= Promise.all(
    ADDONS.filter((a) => a.kind === 'embedded').map(async (a) => {
      try {
        const r = await fetch(installRecordPath(a.id), { cache: 'no-store' });
        return r.ok && parseInstalledAddon(await r.json(), a.id) ? a.id : null;
      } catch {
        return null;
      }
    }),
  ).then((ids) => new Set(ids.filter((i): i is string => !!i)));
  return cached;
}

export function useInstalledAddons(): ReadonlySet<string> {
  const [installed, setInstalled] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    let live = true;
    probe().then((s) => { if (live) setInstalled(s); });
    return () => { live = false; };
  }, []);
  return installed;
}
