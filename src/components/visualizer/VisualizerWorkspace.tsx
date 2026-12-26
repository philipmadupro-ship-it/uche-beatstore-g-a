'use client';

/**
 * /visualizer/[trackId] — the beat's videos, and where a rendered MP4 is sent
 * to the cloud. Logic lives in lib/visualizers (rules, detect, client-upload,
 * all tested); this is wiring and layout only.
 *
 * Studio (the beat-video editor) is a separate app. When this deployment ships
 * it at /addons/u2c-studio/, a link opens it on this track; until then the page says
 * so rather than showing a dead button, and the upload below still works for
 * a video rendered anywhere (browser export, native renderer, Python).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download, ExternalLink, Trash2, UploadCloud } from '@/lib/ui/silverline';
import { PageHeader } from '@/components/layout/PageHeader';
import { RenderPanel } from '@/components/visualizer/RenderPanel';
import { studioHref } from '@/lib/addons/registry';
import { installRecordPath } from '@/lib/addons/manifest';
import { Button } from '@/components/ui/Button';
import { toast, confirmToast } from '@/hooks/useToast';
import { cn } from '@/lib/utils';
import { aspectFromSize, formatLength, storableLength } from '@/lib/visualizers/detect';
import { sendVisualizer } from '@/lib/visualizers/client-upload';
import { MAX_VISUALIZER_BYTES, type VisualizerAspect } from '@/lib/visualizers/rules';
import { formatBytes } from '@/lib/projects/assets';
import type { VisualizerView } from '@/lib/visualizers/view';

interface Picked {
  file: File;
  aspect: VisualizerAspect;
  length: number | null;
}

export function VisualizerWorkspace({ trackId }: { trackId: string }) {
  const [title, setTitle] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [items, setItems] = useState<VisualizerView[] | null>(null);
  const [schemaReady, setSchemaReady] = useState(true);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [studio, setStudio] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/tracks/${trackId}/visualizer`, { cache: 'no-store' });
    if (res.ok) {
      const j = (await res.json()) as { schemaReady?: boolean; visualizers: VisualizerView[] };
      setSchemaReady(j.schemaReady !== false);
      setItems(j.visualizers);
    } else {
      setItems([]);
    }
  }, [trackId]);

  useEffect(() => {
    let live = true;
    (async () => {
      const res = await fetch(`/api/tracks/${trackId}`, { cache: 'no-store' });
      if (!live) return;
      if (!res.ok) { setMissing(true); return; }
      const t = (await res.json()) as { title?: string };
      setTitle(t.title ?? 'Untitled');
      await load();
    })().catch(() => live && setMissing(true));
    fetch(installRecordPath('u2c-studio'), { method: 'HEAD' }).then((r) => live && setStudio(r.ok)).catch(() => undefined);
    return () => { live = false; };
  }, [trackId, load]);

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_VISUALIZER_BYTES) { toast.error(`That video is over ${MAX_VISUALIZER_BYTES / 1024 / 1024} MB.`); return; }
    // Read size and length from the file itself: a producer should not type either.
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      setPicked({ file, aspect: aspectFromSize(v.videoWidth, v.videoHeight) ?? '9:16', length: storableLength(v.duration) });
      URL.revokeObjectURL(url);
    };
    v.onerror = () => { URL.revokeObjectURL(url); toast.error('That file is not a video this browser can read.'); };
    v.src = url;
  };

  const send = async () => {
    if (!picked) return;
    if (picked.length === null) { toast.error('The video length could not be read, or it is over 10 minutes.'); return; }
    setBusy('Starting…');
    try {
      await sendVisualizer({
        trackId, file: picked.file, aspect: picked.aspect, lengthSeconds: picked.length,
        onProgress: (s) => setBusy(s === 'presign' ? 'Starting…' : s === 'upload' ? 'Uploading…' : 'Saving…'),
      });
      toast.success('Video sent to the cloud');
      setPicked(null);
      if (input.current) input.current.value = '';
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(null);
    }
  };

  const setPublic = async (v: VisualizerView, next: boolean) => {
    setItems((cur) => (cur ?? []).map((x) => (x.id === v.id ? { ...x, isPublic: next } : x)));
    const res = await fetch(`/api/tracks/${trackId}/visualizer/${v.id}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ is_public: next }),
    });
    if (!res.ok) {
      setItems((cur) => (cur ?? []).map((x) => (x.id === v.id ? { ...x, isPublic: !next } : x)));
      toast.error('Could not change that');
      return;
    }
    toast.success(next ? 'Shown on the store page while the beat is listed' : 'Hidden from the store');
  };

  const remove = async (v: VisualizerView) => {
    if (!(await confirmToast('Delete this video?', 'The file is removed from the cloud. Your cue sheet in Studio is not.', { confirmLabel: 'Delete', danger: true }))) return;
    const res = await fetch(`/api/tracks/${trackId}/visualizer/${v.id}`, { method: 'DELETE' });
    if (!res.ok) { toast.error('Could not delete the video'); return; }
    setItems((cur) => (cur ?? []).filter((x) => x.id !== v.id));
  };

  if (missing) {
    return <p className="p-8 text-sm text-white/60">That track was not found. <Link href="/library" className="underline">Back to the library</Link></p>;
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 sm:px-6">
      <Link href="/library" className="mb-4 inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.2em] text-white/40 hover:text-white/70">
        <ArrowLeft size={12} /> Library
      </Link>
      <PageHeader
        eyebrow="Visualizer"
        title={title ?? '…'}
        description="Beat videos for this track. Make one in Studio or anywhere else, then send it to the cloud so it lives with the beat."
        actions={(
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/library/publish?track=${trackId}`}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-white/80 hover:border-white/20 hover:bg-white/[0.10]"
            >
              Publish to YouTube
            </Link>
            {studio && (
              <Link
                href={studioHref(trackId)}
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-white/80 hover:border-white/20 hover:bg-white/[0.10]"
              >
                Open Studio <ExternalLink size={12} />
              </Link>
            )}
          </div>
        )}
      />

      {!studio && (
        <p className="mb-6 rounded-xl border border-white/10 bg-[#0D0D0A] p-4 text-[11px] leading-relaxed text-white/50">
          The Studio add-on is not installed on this site yet. Render your video elsewhere (or in the cloud below) and send the MP4 here.
        </p>
      )}
      {!schemaReady && (
        <p className="mb-6 rounded-xl border border-white/10 bg-[#0D0D0A] p-4 text-[11px] text-white/60">
          Videos need database migration 206 applied before they can be saved.
        </p>
      )}

      <RenderPanel trackId={trackId} onFinished={load} />

      <section className="mb-8 rounded-xl border border-white/10 bg-[#0D0D0A] p-4">
        <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">Send a video to the cloud</h2>
        <input
          ref={input} type="file" accept="video/mp4,.mp4" className="sr-only" id="viz-file"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        {!picked ? (
          <label htmlFor="viz-file" className="mt-3 flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-white/20 p-5 text-sm text-white/60 hover:border-white/30 hover:text-white/80">
            <UploadCloud size={18} /> Choose an MP4 (up to {MAX_VISUALIZER_BYTES / 1024 / 1024} MB)
          </label>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="text-sm text-white/80">{picked.file.name}</span>
            <span className="text-[11px] font-mono text-white/40">
              {formatBytes(picked.file.size)} · {picked.length === null ? 'length unreadable' : formatLength(picked.length)}
            </span>
            <div role="group" aria-label="Format" className="flex gap-1.5">
              {(['9:16', '16:9'] as const).map((a) => (
                <button
                  key={a} type="button" aria-pressed={picked.aspect === a}
                  onClick={() => setPicked({ ...picked, aspect: a })}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 text-xs transition-colors',
                    picked.aspect === a ? 'border-white/30 bg-white/[0.14] text-white' : 'border-white/10 bg-white/[0.06] text-white/60 hover:border-white/20 hover:bg-white/[0.10]',
                  )}
                >
                  {a === '9:16' ? '9:16 Reel' : '16:9 YouTube'}
                </button>
              ))}
            </div>
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => { setPicked(null); if (input.current) input.current.value = ''; }}>Cancel</Button>
              <Button variant="primary" size="sm" loading={!!busy} disabled={!schemaReady || picked.length === null} onClick={send}>
                {busy ?? 'Send to cloud'}
              </Button>
            </div>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">Videos {items ? `· ${items.length}` : ''}</h2>
        {items && items.length === 0 && <p className="text-sm text-white/40">No video for this beat yet.</p>}
        <ul className="grid gap-4 sm:grid-cols-2">
          {(items ?? []).map((v) => (
            <li key={v.id} className="rounded-xl border border-white/10 bg-[#0D0D0A] p-3">
              <video
                src={v.videoPath} controls preload="metadata" playsInline
                className={cn('mx-auto w-full rounded-lg bg-black', v.aspect === '9:16' ? 'max-h-[480px] w-auto' : 'aspect-video')}
              />
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-[11px] font-mono uppercase tracking-wider text-white/50">
                  {v.aspect} · {formatLength(v.lengthSeconds)} · {formatBytes(v.sizeBytes)}
                  {v.stage ? ` · ${v.stage}` : ''}
                </p>
                <label className="ml-auto mr-1 flex cursor-pointer items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-white/50">
                  <input
                    type="checkbox" checked={v.isPublic} onChange={(e) => setPublic(v, e.target.checked)}
                    className="h-3.5 w-3.5 accent-white"
                  />
                  On store
                </label>
                <a
                  href={v.videoPath} download aria-label="Download this video" title="Download"
                  className="rounded-lg p-2 text-white/40 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <Download size={14} />
                </a>
                <button
                  type="button" aria-label="Delete this video" onClick={() => remove(v)}
                  className="rounded-lg p-2 text-white/40 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
