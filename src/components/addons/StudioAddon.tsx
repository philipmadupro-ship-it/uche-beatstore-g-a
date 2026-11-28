'use client';

/**
 * U2C Studio inside the dashboard: the editor is served at /u2c-studio/ (same
 * origin) and framed here. When opened on a beat, the bridge loads its audio and
 * cover into Studio, and tells this page when a finished video was sent, so the
 * producer is one click from the beat's page.
 * Height follows the dashboard shell (main.pt-14.pb-28), like the Cover Art Studio.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { toast } from '@/hooks/useToast';
import { ADDONS, parseAddonManifest } from '@/lib/addons/registry';
import { readBridgeMessage } from '@/lib/addons/studio-bridge/core';

export function StudioAddon({ trackId }: { trackId: string | null }) {
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const def = ADDONS[0];
    fetch(def.manifest, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => live && setInstalled(!!parseAddonManifest(j, def.id)))
      .catch(() => live && setInstalled(false));
    if (trackId) {
      fetch(`/api/tracks/${trackId}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((t: { title?: string } | null) => live && setTitle(t?.title ?? null))
        .catch(() => undefined);
    }
    return () => { live = false; };
  }, [trackId]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const m = readBridgeMessage(e, window.location.origin);
      if (!m) return;
      setSent(m.trackId);
      toast.success('Video sent to the store');
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 pt-3 sm:px-6">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Link href={trackId ? '/library' : '/addons'} className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-white/40 hover:text-white/70">
          <ArrowLeft size={12} /> {trackId ? 'Library' : 'Add-ons'}
        </Link>
        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/60">
          U2C Studio{title ? ` · ${title}` : ''}
        </p>
        {sent && (
          <Link href={`/visualizer/${sent}`} className="ml-auto rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-white/80 hover:border-white/20 hover:bg-white/[0.10]">
            View on the beat page
          </Link>
        )}
      </div>

      {installed === false ? (
        <p className="rounded-xl border border-white/10 bg-[#0D0D0A] p-6 text-[12px] leading-relaxed text-white/60">
          U2C Studio is not installed on this site yet. <Link href="/addons" className="underline">See how</Link>.
        </p>
      ) : (
        <iframe
          title="U2C Studio"
          src={`/u2c-studio/index.html${trackId ? `?track=${trackId}` : ''}`}
          allow="autoplay; fullscreen; clipboard-write"
          className="h-[calc(100vh-10.5rem)] w-full rounded-xl border border-white/10 bg-black"
        />
      )}
    </div>
  );
}
