'use client';

import { compactKeyLabel } from '@/lib/audio/key-normalize';
import type { ReactNode } from 'react';
import { TriangleAlert, ChevronDown, Music } from '@/lib/ui/silverline';
import { StudioTransport } from './StudioTransport';
import { MarqueeText } from './MarqueeText';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';
import { cn } from '@/lib/utils';

export function formatPillTime(seconds: number): string {
  if (!isFinite(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export interface PlayerPillProps {
  track: { bpm?: number | null; id: string; title: string; cover_url?: string | null; key?: string | null; scale?: string | null };
  artworkTags?: string[];
  metaLabel: string;
  badgeLabel?: string | null;
  isPlaying: boolean;
  isBuffering?: boolean;
  canPlay?: boolean;
  playTitle?: string;
  currentSeconds: number;
  totalSeconds: number;
  /** The seekable waveform between the two times (hidden below md). */
  waveform: ReactNode;
  onOpenNowPlaying?: () => void;
  onPrev: () => void;
  onPlay: () => void;
  onNext: () => void;
  /** Right-hand utilities (shuffle, repeat, queue, volume). Omitted on a share page. */
  children?: ReactNode;
}

/**
 * The floating bottom pill of the app's player: cover and title, times with a
 * waveform, and prev / play / next. Presentational only. `PlayerBar` (the
 * store's and dashboard's global player) and the share page's transport bar
 * render this same component, so they cannot drift apart; what drives it is
 * the caller's business (the global store there, the page's one engine here).
 */
export function PlayerPill({
  track, artworkTags = [], metaLabel, badgeLabel = null, isPlaying, isBuffering = false, canPlay = true, playTitle,
  currentSeconds, totalSeconds, waveform, onOpenNowPlaying, onPrev, onPlay, onNext, children,
}: PlayerPillProps) {
  return (
    <div
      className={cn(
        'pointer-events-auto ui-pop-up relative flex w-full max-w-[min(920px,calc(100vw-1rem))] items-center gap-1 rounded-[17px] p-2 md:w-[min(900px,calc(100vw-2rem))] md:gap-2 lg:gap-3 md:pr-3',
        'border border-white/15 bg-[#141414]/75 backdrop-blur-2xl backdrop-saturate-125',
        'shadow-[inset_0_1px_0_#ffffff12,0_14px_42px_#0007]',
      )}
    >
      {totalSeconds > 0 && (
        <div aria-hidden className="absolute inset-x-4 bottom-0 h-0.5 overflow-hidden rounded-full bg-white/10 md:hidden">
          <div className="h-full origin-left rounded-full bg-white/65" style={{ transform: `scaleX(${Math.min(1, Math.max(0, currentSeconds / totalSeconds))})` }} />
        </div>
      )}
      <div className="group/cover relative flex items-center gap-2 md:gap-3 flex-1 min-w-0 md:flex-none md:w-[138px] lg:w-[166px]">
        {onOpenNowPlaying && (
          <button type="button" className="absolute inset-0 z-20 rounded-lg focus-visible:outline-white"
            aria-label="Open Now Playing" onClick={onOpenNowPlaying} />
        )}
        <div
          className="w-9 h-9 md:w-11 md:h-11 bg-white/[0.04] rounded-[9px] overflow-hidden flex-shrink-0 border border-white/[0.08] relative transition-transform duration-200 group-active/cover:scale-95"
        >
          {/* The player is on screen on every route, so a coverless beat
              showed a grey glyph app-wide while its own row two inches
              above rendered generated artwork. */}
          <ArtworkFallback
            src={track.cover_url}
            seed={track.id}
            tags={artworkTags}
            kind="track"
            sizes="44px"
            className="w-full h-full object-cover"
          >
            <Music size={14} aria-hidden />
          </ArtworkFallback>
          {onOpenNowPlaying && <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] opacity-0 group-hover/cover:opacity-100 transition-opacity flex items-center justify-center">
            <ChevronDown size={15} className="text-white rotate-180" />
          </div>}
        </div>
        <div className="min-w-0 flex-1">
          <MarqueeText text={track.title || 'Untitled'} className="font-mono text-[13px] font-semibold text-white leading-tight md:hidden" />
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap md:flex-col md:items-start md:gap-1">
            <span className="text-[10px] font-mono text-white/65 truncate">
              {metaLabel}
            </span>
            {badgeLabel ? (
              <span className="inline-flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded uppercase tracking-wider leading-none text-neutral-200 bg-neutral-950/50 border border-neutral-400/20">
                <TriangleAlert size={9} />
                {badgeLabel}
              </span>
            ) : track.key && (
              <span className="hidden sm:inline text-[9px] font-mono font-bold px-1.5 py-0.5 rounded normal-case tracking-wider leading-none text-[#e0e0e0] bg-[#222222]/70 border border-[#505050]/35">
                {compactKeyLabel(track.key, track.scale)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* The title opens the player. The smaller waveform remains its own seek target. */}
      <div className="hidden min-w-0 flex-1 flex-col items-stretch gap-1 md:flex">
        {onOpenNowPlaying ? (
          <button type="button" onClick={onOpenNowPlaying} aria-label="Show full player" title={track.title}
            className="block min-w-0 rounded-md px-2 text-center font-mono text-[13px] font-semibold leading-5 text-white hover:bg-white/10 focus-visible:outline-white">
            <MarqueeText text={track.title || 'Untitled'} />
          </button>
        ) : (
          <MarqueeText text={track.title || 'Untitled'} className="text-center font-mono text-[13px] font-semibold leading-5 text-white" />
        )}
        <div className="grid grid-cols-[36px_minmax(0,1fr)_36px] items-center gap-2 font-mono text-[10px] tabular-nums">
          <span className="text-right text-white/80">{formatPillTime(currentSeconds)}</span>
          <div className="flex min-w-0 items-center rounded-md bg-black/20">{waveform}</div>
          <span className="text-white/60">{formatPillTime(totalSeconds)}</span>
        </div>
      </div>

      <StudioTransport time={currentSeconds} bpm={track.bpm} playing={isPlaying} buffering={isBuffering}
        canPlay={canPlay} title={playTitle} onPrev={onPrev} onPlay={onPlay} onNext={onNext} />
      {children}
    </div>
  );
}
