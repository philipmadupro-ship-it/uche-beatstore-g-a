'use client';

/**
 * The producer's presets for one add-on kind: built-ins, the account's (mig
 * 209) and this browser's, merged by `mergePresets`. Saving goes to the
 * account when it can and to this browser when the account cannot hold them
 * yet (503 before migration 209), so "Save as preset" always works.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  mergePresets, parsePreset, readDevicePresets, upsertDevicePreset, writeDevicePresets,
  type AddonPreset, type AddonPresetBody, type PresetKind,
} from '@/lib/addons/presets';

const storage = () => (typeof window === 'undefined' ? null : window.localStorage);

export function useAddonPresets<K extends PresetKind>(kind: K) {
  const [account, setAccount] = useState<AddonPreset[]>([]);
  const [device, setDevice] = useState<AddonPreset[]>([]);
  const [accountReady, setAccountReady] = useState(false);

  const load = useCallback(async () => {
    const local = readDevicePresets(storage());
    try {
      const res = await fetch('/api/addons/presets', { cache: 'no-store' });
      if (!res.ok) return;
      const j = (await res.json()) as { schemaReady?: boolean; presets?: unknown[] };
      setAccountReady(j.schemaReady !== false);
      setAccount((j.presets ?? []).map((p) => parsePreset(p, 'account')).filter((p): p is AddonPreset => p !== null));
    } catch {
      /* offline: device presets only */
    } finally {
      setDevice(local);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const presets = useMemo(() => mergePresets(kind, account, device), [kind, account, device]);

  const save = useCallback(async (body: AddonPresetBody): Promise<{ where: 'account' | 'device' } | { error: string }> => {
    if (accountReady) {
      const res = await fetch('/api/addons/presets', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      });
      const j = (await res.json().catch(() => ({}))) as { preset?: unknown; error?: string };
      if (res.ok && j.preset) {
        const p = parsePreset(j.preset, 'account');
        if (p) setAccount((list) => [p, ...list.filter((x) => x.id !== p.id)]);
        return { where: 'account' };
      }
      if (res.status !== 503) return { error: j.error ?? 'Could not save the preset' };
    }
    const next = upsertDevicePreset(readDevicePresets(storage()), body, new Date(), `device:${crypto.randomUUID()}`);
    writeDevicePresets(storage(), next);
    setDevice(next);
    return { where: 'device' };
  }, [accountReady]);

  const remove = useCallback(async (preset: AddonPreset): Promise<boolean> => {
    if (preset.source === 'builtin') return false;
    if (preset.source === 'device') {
      const next = readDevicePresets(storage()).filter((p) => p.id !== preset.id);
      writeDevicePresets(storage(), next);
      setDevice(next);
      return true;
    }
    const res = await fetch(`/api/addons/presets/${encodeURIComponent(preset.id)}`, { method: 'DELETE' });
    if (res.ok) setAccount((list) => list.filter((p) => p.id !== preset.id));
    return res.ok;
  }, []);

  return { presets, accountReady, save, remove, reload: load };
}
