'use client';

import { useMemo } from 'react';
import { Music } from '@/lib/ui/silverline';
import type { Track } from '@/lib/types';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { TrackSummary } from '@/components/tracks/TrackSummary';

type TrackWithInlineTags = Track & { track_tags?: Array<{ tag: string; category?: string | null }> };

/**
 * Compact card for the Library's Sections (browse) rows.
 *
 * The cover plays directly. The menu exposes playback and details, then
 * any studio actions supplied by the owning view.
 */
export function MiniTrackCard({
  track,
  isCurrent,
  isPlaying,
  onPlay,
  onOpen,
  onOpenLyrics,
  onOpenStudio,
}: {
  track: Track;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlay: () => void;
  onOpen: () => void;
  onOpenLyrics?: (track: Track) => void;
  onOpenStudio?: (track: Track) => void;
}) {
  // Genre first, then mood — the gradient leads on the first entry, so a
  // Browse row of one genre comes out as one colour family.
  const artworkTags = useMemo(() => {
    const tags = (track as TrackWithInlineTags).track_tags ?? [];
    return [
      ...tags.filter((t) => t.category === 'genre').map((t) => t.tag),
      ...tags.filter((t) => t.category === 'mood').map((t) => t.tag),
    ];
  }, [track]);
  return (
    <div
      className="group relative shrink-0 w-[136px] sm:w-[166px] cursor-pointer"
      onClick={onOpen}
    >
      {/* Cover art + overlays */}
      <div className={`relative w-full shadow-lg shadow-black/50 aspect-square rounded-xl overflow-hidden bg-white/[0.04] border mb-2 transition-all ${isCurrent ? 'border-white/60 ring-1 ring-white/30' : 'border-white/10 group-hover:border-white/20'}`}>
        <ArtworkFallback src={track.cover_url} seed={track.id} alt={track.title} kind="track" tags={artworkTags} className="object-cover">
          <Music size={24} aria-hidden />
        </ArtworkFallback>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onPlay(); }}
          className="absolute inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        />
        <div
          className="absolute top-1.5 right-1.5 z-10"
          onClick={(e) => e.stopPropagation()}
        >
          <ActionMenu
            align="right"
            width={248}
            label={`Actions for ${track.title}`}
            triggerClassName="flex size-8 pointer-coarse:size-10 items-center justify-center rounded-md border border-white/10 bg-black/60 text-white/70 backdrop-blur-sm transition-colors hover:bg-black/80 hover:text-white"
            sections={[{
              id: 'open',
              items: [
                { id: 'play', label: isPlaying ? 'Pause' : 'Play', onSelect: onPlay },
                { id: 'details', label: 'View details', onSelect: onOpen },
                {
                  id: 'lyrics', label: 'Lyrics Studio', shortcut: 'L', shortcutKey: 'l',
                  hidden: !onOpenLyrics, onSelect: () => onOpenLyrics?.(track),
                },
                {
                  id: 'studio', label: 'Send to studio', shortcut: 'S', shortcutKey: 's',
                  hidden: !onOpenStudio, onSelect: () => onOpenStudio?.(track),
                },
              ],
            }]}
          />
        </div>
      </div>
      {/* Meta */}
      <p className={`font-heading text-sm font-medium line-clamp-2 break-words leading-snug ${isCurrent ? 'text-white' : 'text-white'}`}>{track.title}</p>
      <TrackSummary track={track} />
    </div>
  );
}
