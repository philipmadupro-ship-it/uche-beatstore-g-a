'use client';

/**
 * The frame every EMBEDDED add-on runs in. Nothing here is specific to one
 * add-on: it reads the manifest, checks the add-on is installed, frames its
 * entry (with `?track=<uuid>` when opened on a beat and the add-on can be),
 * and listens for the add-on protocol (lib/addons/protocol) so a stored result
 * is one click away. Height follows the dashboard shell (main.pt-14.pb-28), like
 * the Cover Art Studio.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from '@/lib/ui/silverline';
import { toast } from '@/hooks/useToast';
import { AddonBadges } from '@/components/addons/AddonBadges';
import { installRecordPath, parseInstalledAddon, type AddonManifest } from '@/lib/addons/manifest';
import { MSG_OUTPUT, outputHref, readAddonMessage, type AddonOutputMessage } from '@/lib/addons/protocol';

export function AddonHost({ manifest, trackId }: { manifest: AddonManifest; trackId: string | null }) {
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [output, setOutput] = useState<AddonOutputMessage | null>(null);
  const opensOnTrack = manifest.opensOn.includes('track') && !!trackId;

  useEffect(() => {
    let live = true;
    fetch(installRecordPath(manifest.id), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => live && setInstalled(!!parseInstalledAddon(j, manifest.id)))
      .catch(() => live && setInstalled(false));
    if (opensOnTrack) {
      fetch(`/api/tracks/${trackId}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((t: { title?: string } | null) => live && setTitle(t?.title ?? null))
        .catch(() => undefined);
    }
    return () => { live = false; };
  }, [manifest.id, trackId, opensOnTrack]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const m = readAddonMessage(e, window.location.origin, manifest);
      if (m?.type !== MSG_OUTPUT) return;
      setOutput(m);
      toast.success(`${manifest.name}: sent to the store`);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [manifest]);

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 pt-3 sm:px-6">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Link href={opensOnTrack ? '/library' : '/addons'} className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-white/40 hover:text-white/70">
          <ArrowLeft size={12} /> {opensOnTrack ? 'Library' : 'Add-ons'}
        </Link>
        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/60">
          {manifest.name}{title ? ` · ${title}` : ''}
        </p>
        <div className="hidden sm:block"><AddonBadges manifest={manifest} /></div>
        {output && (
          <Link href={outputHref(output)} className="ml-auto rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-white/80 hover:border-white/20 hover:bg-white/[0.10]">
            View on the beat page
          </Link>
        )}
      </div>

      {installed === false ? (
        <p className="rounded-xl border border-white/10 bg-[#0D0D0A] p-6 text-[11px] leading-relaxed text-white/60">
          {manifest.name} is not installed on this site yet. <Link href="/addons" className="underline">See how</Link>.
        </p>
      ) : (
        <iframe
          title={manifest.name}
          src={`${manifest.entry}${opensOnTrack ? `?track=${trackId}` : ''}`}
          allow="autoplay; fullscreen; clipboard-write"
          className="h-[calc(100vh-10.5rem)] w-full rounded-xl border border-white/10 bg-black"
        />
      )}
    </div>
  );
}
