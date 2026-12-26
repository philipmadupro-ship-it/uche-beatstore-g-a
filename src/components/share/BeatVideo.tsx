'use client';

/**
 * Beat videos on a share page or an artist portal.
 *
 * `ShareVideoProvider` asks the link's videos route once for the page's
 * tracks (with the share password header when there is one) and holds the
 * answer; `BeatVideoButton` renders a Video control on a row only for a
 * track that has one; the dialog plays it (with its own audio, so the page's
 * player is paused first), switches Reel / Wide when both exist, and offers
 * Download only when the server minted a download link for it, which it does
 * only when the link allows downloads.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Clapperboard, Download } from '@/lib/ui/silverline';
import { Modal } from '@/components/ui/Modal';
import { useShareTransport } from '@/components/share/ShareTransport';
import { cn } from '@/lib/utils';
import type { SharedVideo } from '@/lib/visualizers/shared';

export interface ShareVideoSource {
  /** `/api/share/<token>/videos` or `/api/portal/<token>/videos`. */
  listUrl: string;
  password?: string | null;
  trackIds: string[];
}

interface OpenVideo { trackId: string; title: string }

interface ShareVideoState {
  videosFor: (trackId: string) => SharedVideo[];
  open: (track: OpenVideo) => void;
}

const ShareVideoContext = createContext<ShareVideoState | null>(null);

export function useShareVideos(): ShareVideoState | null {
  return useContext(ShareVideoContext);
}

/** Loads the videos for `source.trackIds`; renders nothing extra when there are none. */
export function ShareVideoProvider({ source, children, onBeforePlay }: { source: ShareVideoSource | null; children: ReactNode; onBeforePlay?: () => void }) {
  const [videos, setVideos] = useState<Record<string, SharedVideo[]>>({});
  const [current, setCurrent] = useState<OpenVideo | null>(null);
  const idsKey = source ? [...source.trackIds].sort().join(',') : '';
  const listUrl = source?.listUrl ?? null;
  const password = source?.password ?? null;

  useEffect(() => {
    if (!listUrl || !idsKey) return;
    let live = true;
    fetch(`${listUrl}?track_ids=${encodeURIComponent(idsKey)}`, {
      headers: password ? { 'x-share-password': password } : {},
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : { videos: {} }))
      .then((j: { videos?: Record<string, SharedVideo[]> }) => { if (live) setVideos(j.videos ?? {}); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [listUrl, idsKey, password]);

  const videosFor = useCallback((trackId: string) => videos[trackId.toLowerCase()] ?? [], [videos]);
  const value = useMemo<ShareVideoState>(() => ({ videosFor, open: setCurrent }), [videosFor]);
  const open = current ? videosFor(current.trackId) : [];

  return (
    <ShareVideoContext.Provider value={value}>
      {children}
      {current && open.length > 0 && (
        <BeatVideoDialog title={current.title} videos={open} onClose={() => setCurrent(null)} onBeforePlay={onBeforePlay} />
      )}
    </ShareVideoContext.Provider>
  );
}

/** The row control: nothing at all for a track without a video. */
export function BeatVideoButton({ track, className }: { track: { id: string; title: string }; className?: string }) {
  const ctx = useShareVideos();
  if (!ctx || ctx.videosFor(track.id).length === 0) return null;
  return (
    <button
      type="button"
      onClick={() => ctx.open({ trackId: track.id, title: track.title })}
      aria-label={`Watch the video for ${track.title}`}
      title="Video"
      data-testid="beat-video-button"
      className={cn('flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white', className)}
    >
      <Clapperboard size={14} aria-hidden="true" />
    </button>
  );
}

function formatLabel(v: SharedVideo): string {
  return v.aspect === '9:16' ? 'Reel 9:16' : 'Wide 16:9';
}

export function BeatVideoDialog({ title, videos, onClose, onBeforePlay }: { title: string; videos: SharedVideo[]; onClose: () => void; onBeforePlay?: () => void }) {
  const transport = useShareTransport();
  const [pickId, setPickId] = useState<string>(videos[0].id);
  const video = videos.find((v) => v.id === pickId) ?? videos[0];

  // The video carries its own audio: stop the page's player so the two never overlap.
  useEffect(() => {
    if (transport?.playing) transport.toggle();
    onBeforePlay?.();
    // Only on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal open onClose={onClose} title={title} description="Beat video" size={video.aspect === '9:16' ? 'md' : 'xl'}>
      <div className="flex flex-col gap-4" data-testid="beat-video-dialog">
        <video
          key={video.id}
          src={video.src}
          controls
          autoPlay
          playsInline
          preload="metadata"
          className={cn('mx-auto block rounded-xl bg-black', video.aspect === '16:9' && 'w-full', video.aspect === '9:16' ? 'h-[min(56vh,560px)] w-auto max-w-full' : 'aspect-video')}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          {videos.length > 1 ? (
            <div role="group" aria-label="Video format" className="flex gap-1.5">
              {videos.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={v.id === video.id}
                  onClick={() => setPickId(v.id)}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider transition-colors',
                    v.id === video.id
                      ? 'border-white/30 bg-white/[0.14] text-white'
                      : 'border-white/10 bg-white/[0.06] text-white/60 hover:border-white/20 hover:bg-white/[0.10]',
                  )}
                >
                  {formatLabel(v)}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">{formatLabel(video)}</span>
          )}
          {video.downloadSrc ? (
            <a
              href={video.downloadSrc}
              download
              data-testid="beat-video-download"
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-[11px] font-medium text-white transition-colors hover:border-white/20 hover:bg-white/[0.10]"
            >
              <Download size={12} aria-hidden="true" />
              Download video
            </a>
          ) : (
            <span className="text-[10px] text-white/40">Downloads are off for this link.</span>
          )}
        </div>
      </div>
    </Modal>
  );
}
