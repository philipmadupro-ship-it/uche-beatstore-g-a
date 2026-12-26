'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Puzzle } from '@/lib/ui/silverline';
import { PageHeader } from '@/components/layout/PageHeader';
import { AddonBadges } from '@/components/addons/AddonBadges';
import { addonHref, installRecordPath, parseInstalledAddon, type AddonManifest, type InstalledAddon } from '@/lib/addons/manifest';
import { ADDONS, isBuiltIn } from '@/lib/addons/registry';

type Probe = { state: 'checking' } | { state: 'missing' } | { state: 'installed'; record: InstalledAddon | null };

/** The add-ons list, read from the manifests: what each does, what is installed, and a way in. */
export function AddonsPage() {
  const [probes, setProbes] = useState<Record<string, Probe>>({});

  useEffect(() => {
    let live = true;
    for (const a of ADDONS) {
      if (isBuiltIn(a)) continue;
      fetch(installRecordPath(a.id), { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          const record = parseInstalledAddon(j, a.id);
          if (live) setProbes((p) => ({ ...p, [a.id]: record ? { state: 'installed', record } : { state: 'missing' } }));
        })
        .catch(() => live && setProbes((p) => ({ ...p, [a.id]: { state: 'missing' } })));
    }
    return () => { live = false; };
  }, []);

  const probeOf = (a: AddonManifest): Probe => (isBuiltIn(a) ? { state: 'installed', record: null } : probes[a.id] ?? { state: 'checking' });

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 sm:px-6">
      <PageHeader eyebrow="Add-ons" title="Add-ons" description="Tools built elsewhere that live inside your beatstore. Every one works on this computer; the cloud is an optional side." />
      <ul className="grid gap-4 sm:grid-cols-2">
        {ADDONS.map((a) => {
          const probe = probeOf(a);
          const installed = probe.state === 'installed';
          return (
            <li key={a.id} className="flex flex-col rounded-xl border border-white/10 bg-[#0D0D0A] p-5">
              <div className="flex items-center gap-2">
                <Puzzle size={14} className="text-white/40" />
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-white">{a.name}</h2>
                <span className={
                  installed
                    ? 'ml-auto rounded-full border border-[#6DC6A4]/30 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-[#6DC6A4]'
                    : 'ml-auto rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-white/50'
                }>
                  {isBuiltIn(a) ? 'Built in' : installed ? 'Installed' : probe.state === 'missing' ? 'Not installed' : 'Checking'}
                </span>
              </div>
              <p className="mt-1 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">{a.tagline}</p>
              <p className="mt-3 text-[11px] leading-relaxed text-white/60">{a.description}</p>
              <div className="mt-3"><AddonBadges manifest={a} showUses /></div>
              {probe.state === 'installed' && probe.record && (
                <p className="mt-3 text-[10px] font-mono text-white/40">
                  {probe.record.build.source ? `Version ${probe.record.build.source} · ` : ''}{probe.record.build.files} files
                </p>
              )}
              {probe.state === 'missing' && (
                <p className="mt-3 text-[11px] leading-relaxed text-white/50">
                  Not built into this site yet. See <code className="text-white/70">docs/addons.md</code>: <code className="text-white/70">scripts/addons/sync-studio.ts</code>, then deploy.
                </p>
              )}
              <div className="mt-auto pt-4">
                {installed && (
                  <Link href={addonHref(a)} className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-white/80 hover:border-white/20 hover:bg-white/[0.10]">
                    Open {a.name}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
