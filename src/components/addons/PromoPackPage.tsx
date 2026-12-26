'use client';

/**
 * Promo graphics pack for one beat: square post, story and YouTube thumbnail
 * from its cover art, with BPM, key, lease price and a QR code to its store
 * page. Drawn on this computer (canvas), downloaded as one zip; nothing is
 * uploaded. Layout rules live in lib/addons/promo.ts.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Download } from '@/lib/ui/silverline';
import { zipSync } from 'fflate';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/layout/PageHeader';
import { toast } from '@/hooks/useToast';
import { PresetBar } from '@/components/addons/PresetBar';
import { ToggleChip } from '@/components/addons/Segmented';
import { drawPromo } from '@/lib/addons/promo-draw';
import {
  PROMO_SIZES, promoFileName, promoLayout, promoZipName, qrMatrix, resolvePromoPrice, type PromoInfo,
} from '@/lib/addons/promo';
import { PROMO_FORMATS, type PromoFormat, type PromoPresetSettings } from '@/lib/addons/presets';

interface TrackRow {
  id: string; title: string | null; bpm: number | null; key: string | null; scale: string | null;
  cover_url: string | null; lease_price_usd: number | string | null; store_listed: boolean | null;
}

const ACCENTS = ['#c8a47a', '#6DC6A4', '#ffffff', '#c8a84b'] as const;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** A cover we can draw AND export: a cross-origin image without CORS would taint the canvas. */
async function loadCover(url: string | null): Promise<HTMLImageElement | null> {
  if (!url || url.startsWith('r2://') || url.startsWith('local://')) return null;
  const img = await loadImage(url);
  if (!img) return null;
  try {
    const c = document.createElement('canvas');
    c.width = 1; c.height = 1;
    const ctx = c.getContext('2d');
    ctx?.drawImage(img, 0, 0, 1, 1);
    ctx?.getImageData(0, 0, 1, 1);
    return img;
  } catch {
    return null;
  }
}

function PromoCanvas({ format, info, cover, qr, settings, seed, register }: {
  format: PromoFormat; info: PromoInfo; cover: HTMLImageElement | null; qr: boolean[][] | null;
  settings: PromoPresetSettings; seed: string; register: (f: PromoFormat, c: HTMLCanvasElement | null) => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const { w, h, label } = PROMO_SIZES[format];
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const layout = promoLayout(format, { showPrice: settings.showPrice && info.priceUsd !== null, showQr: settings.showQr && qr !== null, hasTagline: settings.tagline.trim().length > 0 });
    drawPromo(ctx, { layout, info, cover, qr: settings.showQr ? qr : null, accent: settings.accent, seed });
  }, [format, info, cover, qr, settings, seed]);
  useEffect(() => { register(format, ref.current); return () => register(format, null); }, [format, register]);
  return (
    <figure className="space-y-2">
      <canvas ref={ref} width={w} height={h} className="w-full rounded-xl border border-white/10" style={{ aspectRatio: `${w} / ${h}` }} aria-label={`${label} preview`} />
      <figcaption className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">{label} · {w}×{h}</figcaption>
    </figure>
  );
}

export function PromoPackPage({ trackId }: { trackId: string }) {
  const [track, setTrack] = useState<TrackRow | null>(null);
  const [profilePrice, setProfilePrice] = useState<unknown>(null);
  const [cover, setCover] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<PromoPresetSettings>({ formats: ['post', 'story', 'thumbnail'], showPrice: true, showQr: true, tagline: '', accent: '#c8a47a' });
  const [busy, setBusy] = useState(false);
  const canvases = useRef(new Map<PromoFormat, HTMLCanvasElement>());

  useEffect(() => {
    let live = true;
    fetch(`/api/tracks/${trackId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status === 404 ? 'Beat not found' : 'Could not load the beat'))))
      .then(async (t: TrackRow) => {
        if (!live) return;
        setTrack(t);
        setCover(await loadCover(t.cover_url));
      })
      .catch((e: Error) => live && setError(e.message));
    fetch('/api/profile', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => live && setProfilePrice(j?.profile?.license_lease_price_usd ?? null))
      .catch(() => undefined);
    return () => { live = false; };
  }, [trackId]);

  const storeUrl = typeof window === 'undefined' ? null : `${window.location.origin}/store/${trackId}`;
  const info: PromoInfo | null = useMemo(() => track && ({
    title: track.title, bpm: track.bpm, key: track.key, scale: track.scale,
    priceUsd: resolvePromoPrice(track.lease_price_usd, profilePrice),
    storeUrl, tagline: settings.tagline,
  }), [track, profilePrice, storeUrl, settings.tagline]);
  const qr = useMemo(() => qrMatrix(storeUrl), [storeUrl]);
  const register = useMemo(() => (f: PromoFormat, c: HTMLCanvasElement | null) => {
    if (c) canvases.current.set(f, c); else canvases.current.delete(f);
  }, []);

  const toggleFormat = (f: PromoFormat) => setSettings((s) => {
    const has = s.formats.includes(f);
    const formats = has ? s.formats.filter((x) => x !== f) : PROMO_FORMATS.filter((x) => x === f || s.formats.includes(x));
    return formats.length ? { ...s, formats } : s;
  });

  const download = async () => {
    if (!track) return;
    setBusy(true);
    try {
      const files: Record<string, Uint8Array> = {};
      for (const f of settings.formats) {
        const c = canvases.current.get(f);
        if (!c) continue;
        const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
        if (blob) files[promoFileName(track.title, f)] = new Uint8Array(await blob.arrayBuffer());
      }
      const zip = zipSync(files, { level: 0 });
      const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }));
      const a = document.createElement('a');
      a.href = url; a.download = promoZipName(track.title);
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast.success('Promo pack downloaded');
    } catch {
      toast.error('Could not make the promo pack');
    } finally {
      setBusy(false);
    }
  };

  if (error) return <div className="mx-auto max-w-5xl px-6 py-8 text-sm text-white/60">{error}. <Link href="/library" className="underline">Back to the library</Link></div>;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-6 py-8">
      <PageHeader
        title="Promo pack"
        description={track ? `Graphics for ${track.title ?? 'this beat'}, made from its cover. Drawn on this computer and downloaded as one zip.` : 'Loading the beat…'}
        actions={<Button variant="primary" size="sm" loading={busy} disabled={!track || busy} leadingIcon={<Download size={13} aria-hidden />} onClick={() => void download()}>Download pack</Button>}
      />

      <section className="grid gap-6 rounded-xl border border-white/10 bg-[#0D0D0A] p-5 md:grid-cols-2">
        <PresetBar kind="promo" settings={settings} onApply={setSettings} />
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">Formats</p>
            <div className="flex flex-wrap gap-1.5">
              {PROMO_FORMATS.map((f) => <ToggleChip key={f} label={PROMO_SIZES[f].label} checked={settings.formats.includes(f)} onChange={() => toggleFormat(f)} />)}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">Show</p>
            <div className="flex flex-wrap gap-1.5">
              <ToggleChip label="Price" checked={settings.showPrice} onChange={(showPrice) => setSettings((s) => ({ ...s, showPrice }))} />
              <ToggleChip label="QR code" checked={settings.showQr} onChange={(showQr) => setSettings((s) => ({ ...s, showQr }))} />
            </div>
            {info && settings.showPrice && info.priceUsd === null && <p className="mt-1.5 text-[11px] text-white/40">No lease price is set for this beat or in your store defaults, so none is shown.</p>}
            {track && !track.store_listed && settings.showQr && <p className="mt-1.5 text-[11px] text-white/40">This beat is not on your store yet, so the QR code leads to a page buyers cannot open.</p>}
          </div>
          <div>
            <p className="mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">Line under the title</p>
            <input
              value={settings.tagline} maxLength={40} placeholder="e.g. Prod. U2C" aria-label="Line under the title"
              onChange={(e) => setSettings((s) => ({ ...s, tagline: e.target.value }))}
              className="h-9 w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 text-sm text-white/80 placeholder:text-white/30 focus:border-white/30 focus:outline-none"
            />
          </div>
          <div>
            <p className="mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">Accent</p>
            <div role="group" aria-label="Accent" className="flex gap-2">
              {ACCENTS.map((c) => (
                <button key={c} type="button" aria-label={`Accent ${c}`} aria-pressed={settings.accent === c}
                  onClick={() => setSettings((s) => ({ ...s, accent: c }))}
                  className={`h-8 w-8 rounded-lg border ${settings.accent === c ? 'border-white/60' : 'border-white/10'}`} style={{ background: c }} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {info && (
        <section className="grid items-start gap-6 md:grid-cols-3">
          {settings.formats.map((f) => (
            <PromoCanvas key={f} format={f} info={info} cover={cover} qr={qr} settings={settings} seed={trackId} register={register} />
          ))}
        </section>
      )}
    </div>
  );
}
