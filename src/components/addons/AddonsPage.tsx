'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Puzzle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ADDONS, parseAddonManifest, type AddonManifest } from '@/lib/addons/registry';

type Probe = { state: 'checking' } | { state: 'missing' } | { state: 'installed'; manifest: AddonManifest };

/** The add-ons list: what is installed on this site, and a way in. */
export function AddonsPage() {
  const [probes, setProbes] = useState<Record<string, Probe>>({});

  useEffect(() => {
    let live = true;
    for (const a of ADDONS) {
      fetch(a.manifest, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          const manifest = parseAddonManifest(j, a.id);
          if (live) setProbes((p) => ({ ...p, [a.id]: manifest ? { state: 'installed', manifest } : { state: 'missing' } }));
        })
        .catch(() => live && setProbes((p) => ({ ...p, [a.id]: { state: 'missing' } })));
    }
    return () => { live = false; };
  }, []);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 sm:px-6">
      <PageHeader eyebrow="Add-ons" title="Add-ons" description="Tools built elsewhere that live inside your beatstore." />
      <ul className="grid gap-4 sm:grid-cols-2">
        {ADDONS.map((a) => {
          const probe = probes[a.id] ?? { state: 'checking' as const };
          return (
            <li key={a.id} className="flex flex-col rounded-xl border border-white/10 bg-[#0D0D0A] p-5">
              <div className="flex items-center gap-2">
                <Puzzle size={14} className="text-white/40" />
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-white">{a.name}</h2>
                <span className={
                  probe.state === 'installed'
                    ? 'ml-auto rounded-full border border-[#6DC6A4]/30 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-[#6DC6A4]'
                    : 'ml-auto rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-white/50'
                }>
                  {probe.state === 'installed' ? 'Installed' : probe.state === 'missing' ? 'Not installed' : 'Checking'}
                </span>
              </div>
              <p className="mt-1 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">{a.tagline}</p>
              <p className="mt-3 text-[12px] leading-relaxed text-white/60">{a.description}</p>
              {probe.state === 'installed' && probe.manifest.studioCommit && (
                <p className="mt-3 text-[10px] font-mono text-white/40">Version {probe.manifest.studioCommit} · {probe.manifest.files} files</p>
              )}
              {probe.state === 'missing' && (
                <p className="mt-3 text-[11px] leading-relaxed text-white/50">
                  Not built into this site yet. Run <code className="text-white/70">node --experimental-strip-types scripts/addons/sync-studio.ts --from &lt;BEATMAKING-VISUALS&gt;/web-app</code> and deploy.
                </p>
              )}
              <div className="mt-auto pt-4">
                {probe.state === 'installed' ? (
                  <Link href={a.href()} className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-white/80 hover:border-white/20 hover:bg-white/[0.10]">
                    Open {a.name}
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
