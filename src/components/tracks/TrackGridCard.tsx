'use client';

import { RowWaveform } from './RowWaveform';
import { resolveColumns, type LibraryColumn } from '@/lib/library/columns';
import type { TrackStatsMap } from '@/lib/library/track-stats';
import { StudioMark } from '@/components/ui/StudioMark';

import { memo, useMemo } from 'react';
import { Track } from '@/lib/types';
import { Star } from 'lucide-react';
import { PlayGlyph, PauseGlyph } from '@/components/player/TransportIcons';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { usePlayer } from '@/hooks/usePlayer';
import { useRating } from '@/hooks/useRating';
import { isInteractiveDragStartTarget, setTrackDragData } from '@/lib/dnd';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';
import { SessionFitMarkers } from './SessionFitMarkers';

interface TrackGridCardProps {
  track: Track;
  columns?: LibraryColumn[];
  columnStats?: TrackStatsMap;
  onClickDetails?: (track: Track) => void;
  onPlayClick?: () => void;
  onRemoveFromContext?: (track: Track) => void;
  removeLabel?: string;
  onDelete?: (track: Track) => void;
  onShare?: (track: Track) => void;
  /** Exposes "Lyrics Studio" when provided — library only. */
  onOpenLyrics?: (track: Track) => void;
  /** Exposes "Send to studio" when provided — library only. */
  onOpenStudio?: (track: Track) => void;
  selectable?: boolean;
  selected?: boolean;
  onSelectChange?: (track: Track, selected: boolean) => void;
}

const defaultColumns = resolveColumns(undefined);

/** See the same note on `TrackCard` — memoised, but only effective when the
 *  parent (library page) hands it stable callback props. */
function TrackGridCardImpl({
  track,
  columns = defaultColumns,
  columnStats,
  onClickDetails,
  onPlayClick,
  onRemoveFromContext,
  removeLabel = 'Remove from project',
  onDelete,
  onShare,
  onOpenLyrics,
  onOpenStudio,
  selectable = false,
  selected = false,
  onSelectChange,
}: TrackGridCardProps) {
  // Genre first, then mood: the gradient leads on the first entry, and genre
  // is what a producer browses by.
  const artworkTags = useMemo(() => {
    const tags = (track as { track_tags?: Array<{ tag: string; category?: string | null }> }).track_tags ?? [];
    return [
      ...tags.filter((t) => t.category === 'genre').map((t) => t.tag),
      ...tags.filter((t) => t.category === 'mood').map((t) => t.tag),
    ];
  }, [track]);

  const isCurrent = usePlayer(s => s.currentTrack?.id === track.id);
  const isActive = usePlayer(s => s.currentTrack?.id === track.id && s.isPlaying);
  const setTrack = usePlayer(s => s.setTrack);
  const togglePlay = usePlayer(s => s.togglePlay);
  const { rate: rateTrack } = useRating(track.id, track.rating || 0);


  const handlePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCurrent) togglePlay();
    else if (onPlayClick) onPlayClick();
    else setTrack(track);
  };

  const handleCardClick = () => {
    if (selectable) onSelectChange?.(track, !selected);
    else onClickDetails?.(track);
  };

  const handleRating = (e: React.MouseEvent, star: number) => {
    e.stopPropagation();
    rateTrack(star);
  };

  return (
    <div
      className={`group relative min-w-0 flex flex-col cursor-pointer ${selected ? 'ring-2 ring-white/60 rounded-xl' : ''}`}
      onClick={handleCardClick}
      // Native HTML5 draggable — also carries a `DownloadURL` entry (see
      // lib/dnd.ts) so dropping the card onto the desktop or a DAW window
      // saves the real audio file, not just the title as text.
      draggable
      onDragStart={(e) => {
        // The star rating buttons and the ⋯ menu trigger live inside this
        // draggable card; a press-and-drag starting on one of them would
        // otherwise still be picked up by this ancestor's `draggable`.
        if (isInteractiveDragStartTarget(e.target)) {
          e.preventDefault();
          return;
        }
        e.stopPropagation();
        setTrackDragData(
          e,
          { id: track.id, title: track.title, cover_url: track.cover_url ?? null },
          track.audio_url,
        );
      }}
    >
      {/* Cover art */}
      <div className={`relative aspect-square rounded-xl overflow-hidden border transition-all duration-200 mb-2.5 ${
        isCurrent
          ? 'border-white/45 shadow-lg shadow-white/10'
          : selected
            ? 'border-white/20'
            : 'border-white/10 album-depth group-hover:border-white/25'
      }`}>
        {/* No cover falls back to the producer's default artwork, and past
            that to a gradient built from their brand palette and seeded by
            this track's id — so a coverless catalogue still looks deliberate
            rather than like forty grey music glyphs. */}
        <ArtworkFallback
          src={track.cover_url}
          seed={track.id}
          tags={artworkTags}
          sizes="(max-width: 640px) 50vw, 320px"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        >
          <StudioMark name="star" size={40} />
        </ArtworkFallback>

        {!selectable && (
          <div className="absolute bottom-2.5 right-2.5">
            <button
              aria-label={`${isActive ? 'Pause' : 'Play'} ${track.title}`}
              onClick={handlePlay}
              className="glass-play glass-play-surface size-10 sm:size-11 shadow-lg bg-neutral-900/55! hover:bg-neutral-700/70! backdrop-grayscale! rounded-full flex items-center justify-center"
            >
              {isActive ? (
                <PauseGlyph size={20} />
              ) : (
                <PlayGlyph size={20} className="ml-0.5" />
              )}
            </button>
          </div>
        )}

        {/* Selection checkbox */}
        {selectable && (
          <div className={`absolute top-2 right-2 w-6 h-6 rounded-md flex items-center justify-center backdrop-blur-md border transition-colors ${
            selected ? 'bg-white border-white/30' : 'bg-black/50 border-white/20'
          }`}>
            {selected && <span className="text-black text-[10px] font-bold leading-none">✓</span>}
          </div>
        )}

        <div className="absolute bottom-2 left-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <SessionFitMarkers track={track} />
        </div>

        {/* More button — top right on hover. Portaled via Popover so the menu
            escapes the artwork's overflow-hidden clip (was invisible before).
            `focus-within` too: hover-only meant a keyboard user tabbed onto a
            trigger they could not see. */}
        {!selectable && (
          <div
            className="absolute top-2 right-2 opacity-100 sm:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
            onClick={(e) => e.stopPropagation()}
          >
            <ActionMenu
              align="right"
              width={248}
              label="Track actions"
              triggerClassName="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-black/60 text-white/70 backdrop-blur-sm transition-colors hover:bg-black/80 hover:text-white"
              sections={[
                {
                  id: 'edit',
                  items: [
                    {
                      id: 'details', label: 'View details', shortcut: 'I', shortcutKey: 'i',
                      hidden: !onClickDetails, onSelect: () => onClickDetails?.(track),
                    },
                    {
                      id: 'lyrics', label: 'Lyrics Studio', shortcut: 'L', shortcutKey: 'l',
                      hidden: !onOpenLyrics, onSelect: () => onOpenLyrics?.(track),
                    },
                    {
                      id: 'studio', label: 'Send to studio', shortcut: 'S', shortcutKey: 's',
                      hidden: !onOpenStudio, onSelect: () => onOpenStudio?.(track),
                    },
                    { id: 'share', label: 'Share track', hidden: !onShare, onSelect: () => onShare?.(track) },
                  ],
                },
                {
                  id: 'membership',
                  items: [
                    {
                      id: 'remove', label: removeLabel, hidden: !onRemoveFromContext,
                      onSelect: () => onRemoveFromContext?.(track),
                    },
                  ],
                },
                {
                  id: 'danger', danger: true,
                  items: [
                    { id: 'delete', label: 'Delete from library', hidden: !onDelete, onSelect: () => onDelete?.(track) },
                  ],
                },
              ]}
            />
          </div>
        )}
      </div>

      {/* Meta below art */}
      <div className="flex flex-1 flex-col px-0.5">
        <h4 title={track.title} className={`font-heading text-[15px] sm:text-base font-semibold leading-snug tracking-tight line-clamp-2 [overflow-wrap:anywhere] mb-1 transition-colors ${
          isCurrent ? 'text-white' : 'text-white group-hover:text-white'
        }`}>
          {track.title}
        </h4>
        {track.description?.trim() && <p className="mb-1.5 line-clamp-1 sm:line-clamp-2 break-words font-mono text-[10px] sm:text-[11px] leading-snug text-white/70">{track.description}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] leading-relaxed text-white/65">
          {columns.map(column => {
            const { id, label } = column;
            if (id === 'title') return null;
            if (id === 'waveform') {
              return track.peaks_url && !selectable ? (
                <div key={id} className="w-full" onClick={e => e.stopPropagation()}>
                  <RowWaveform trackId={track.id} peaksUrl={track.peaks_url} title={track.title} onPlay={onPlayClick} />
                </div>
              ) : null;
            }
            if (id === 'rating') {
              return (
                <div key={id} className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button key={star} onClick={(e) => handleRating(e, star)} aria-label={`Rate ${track.title} ${star} stars`} className="p-0.5">
                      <Star
                        size={9}
                        fill={track.rating && track.rating >= star ? '#FFFFFF' : 'none'}
                        strokeWidth={1.5}
                        className={track.rating && track.rating >= star ? 'text-white' : 'text-white/30 hover:text-white transition-colors'}
                      />
                    </button>
                  ))}
                </div>
              );
            }
            const value = column.value(track, columnStats);
            if (!value) return null;
            const tags = id === 'tags' || id === 'genre' || id === 'mood';
            return (
              <span key={id} title={`${label}: ${value}`} className={tags ? 'w-full truncate text-white/80' : 'max-w-full truncate'}>
                {id === 'duration' || id === 'added' || tags || id === 'type' || id === 'status' ? value : `${label} ${value}`}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const TrackGridCard = memo(TrackGridCardImpl);
