'use client';

/**
 * The producer's beat video on a store track page. Renders nothing unless the
 * producer switched a video on for this listed track (the API answers an empty
 * list otherwise), so a page without one is unchanged.
 *
 * Muted, looping and inline, with the cover as the poster. Under
 * prefers-reduced-motion it does not autoplay: the poster shows and the
 * viewer presses play.
 */

import { useEffect, useState } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';
import type { PublicVideo } from '@/lib/visualizers/public';

export function StoreVisualizer({ trackId, poster }: { trackId: string; poster?: string | null }) {
  const reduced = useReducedMotion();
  const [videos, setVideos] = useState<PublicVideo[]>([]);
  const [pick, setPick] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/store/visualizer/${trackId}`)
      .then((r) => (r.ok ? r.json() : { videos: [] }))
      .then((j: { videos?: PublicVideo[] }) => { if (live) setVideos(j.videos ?? []); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [trackId]);

  if (videos.length === 0) return null;
  const current = videos.find((v) => v.id === pick) ?? videos[0];

  return (
    <section aria-label="Beat video" className="rounded-xl border border-white/10 bg-[#0D0D0A] p-3">
      <video
        key={current.id}
        src={current.src}
        poster={poster || undefined}
        muted loop playsInline
        autoPlay={!reduced}
        controls={reduced}
        preload="metadata"
        className={cn('mx-auto w-full rounded-lg bg-black', current.aspect === '9:16' ? 'max-h-[560px] w-auto' : 'aspect-video')}
      />
      {videos.length > 1 && (
        <div role="group" aria-label="Video format" className="mt-3 flex justify-center gap-1.5">
          {videos.map((v) => (
            <button
              key={v.id} type="button" aria-pressed={v.id === current.id} onClick={() => setPick(v.id)}
              className={cn(
                'rounded-lg border px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider transition-colors',
                v.id === current.id ? 'border-white/30 bg-white/[0.14] text-white' : 'border-white/10 bg-white/[0.06] text-white/60 hover:border-white/20 hover:bg-white/[0.10]',
              )}
            >
              {v.aspect === '9:16' ? 'Reel' : 'Wide'}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
