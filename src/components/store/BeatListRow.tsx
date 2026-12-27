'use client';

import { compactKeyLabel } from '@/lib/audio/key-normalize';
import { memo } from 'react';
import { Music, ExternalLink } from '@/lib/ui/silverline';
import { PlayGlyph, PauseGlyph } from '@/components/player/TransportIcons';
import { fmtDur } from './helpers';
import type { StoreTrack } from './types';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';
import { TagOverflowChip } from '@/components/ui/TagOverflowToggle';
import { hiddenTagsTitle, splitTags, TAG_LIMIT_CARD } from '@/lib/ui/tag-overflow';
import { artworkTagsOf } from '@/lib/artwork/artwork-tags';
import { SessionFitMarkers } from '@/components/tracks/SessionFitMarkers';

interface Props {
  track: StoreTrack;
  index: number;
  priceLease: number | null;
  priceExclusive: number | null;
  isCurrent: boolean;
  isPlaying: boolean;
  isPreview: boolean;
  onPlay: () => void;
  onPreview: () => void;
  onAddLease: () => void;
  onAddExclusive: () => void;
  onFreeDownload: () => void;
  accentColor: string;
}

/** Memoised — see the equivalent note on `BeatCard`. Effective only when the
 *  caller (currently `StoreListView`) passes stable callback references. */
function BeatListRowImpl({
  track, index, priceLease, priceExclusive, isCurrent, isPlaying, isPreview,
  onPlay, onPreview, onAddLease, onAddExclusive, onFreeDownload, accentColor,
}: Props) {
  void index;
  const rowTags = splitTags(
    (track.tags ?? []).filter((t) => t.category === 'genre' || t.category === 'mood'),
    { limit: TAG_LIMIT_CARD, strict: true },
  );

  return (
    <div
      id={`beat-${track.id}`}
      className={`overflow-hidden rounded-xl border transition-all duration-200 ${isPreview
          ? 'border-white/20 bg-[#101010]'
          : isCurrent
            ? 'border-white/20 bg-[#101010]'
            : 'border-white/10 bg-white/[0.04] hover:border-white/10 hover:bg-[#101010]'
        }`}
      style={
        isPreview
          ? { borderColor: `${accentColor}66`, boxShadow: `inset 3px 0 0 ${accentColor}` }
          : isCurrent
            ? { borderColor: `${accentColor}33`, boxShadow: `inset 3px 0 0 ${accentColor}` }
            : {}
      }
    >
      <div className="flex items-center gap-3 px-3 py-2.5">
        <button
          onClick={onPlay}
          className="glass-play-surface w-7 h-7 rounded-full flex items-center justify-center shrink-0"
          data-playing={isCurrent ? 'true' : 'false'}
          style={isCurrent ? { backgroundColor: accentColor } : {}}
        >
          {isCurrent && isPlaying
            ? <PauseGlyph size={12} />
            : <PlayGlyph size={12} className="ml-0.5" />}
        </button>

        <button
          onClick={onPreview}
          className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-[#111111] cursor-pointer relative group"
        >
          <ArtworkFallback
            src={track.cover_url}
            seed={track.id}
            kind="track"
            tags={artworkTagsOf(track.tags)}
            sizes="40px"
            className="object-cover"
          >
            <Music size={14} aria-hidden="true" />
          </ArtworkFallback>
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <ExternalLink size={10} className="text-white" />
          </div>
        </button>

        <div className="flex-1 min-w-0">
          <button onClick={onPreview} className="text-left w-full" title={track.title}>
            <p className={`text-[14px] font-bold leading-tight truncate transition-colors ${isPreview || isCurrent ? '' : 'text-[#FFFFFF] hover:text-white'}`}
              style={isPreview || isCurrent ? { color: accentColor } : {}}
            >
              {track.title}
            </p>
          </button>
          <p className="text-[10px] font-mono text-white/40 uppercase tracking-wider truncate">
            {track.type}
            {track.duration_seconds ? ` · ${fmtDur(track.duration_seconds)}` : ''}
          </p>
          {(track.tags ?? []).length > 0 && (
            <div className="hidden sm:flex items-center gap-1 mt-1 h-[18px] overflow-hidden">
              {rowTags.visible.map((t) => (
                  <span key={t.tag} className={`px-1.5 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider border shrink-0 ${t.category === 'genre'
                      ? 'bg-white/10 text-white border-white/20'
                      : 'bg-white/20 text-white/60 border-white/10'}`}>
                    {t.tag}
                  </span>
                ))}
              {rowTags.hiddenCount > 0 && (
                <TagOverflowChip
                  count={rowTags.hiddenCount}
                  title={hiddenTagsTitle(rowTags.hidden.map((t) => t.tag))}
                  className="text-[8px] font-mono tracking-wider"
                />
              )}
            </div>
          )}
        </div>

        {track.bpm && (
          <div className="hidden md:block text-right shrink-0">
            <p className="text-[8px] font-mono uppercase text-white/40">BPM</p>
            <p className="text-[11px] font-mono text-white tabular-nums">{track.bpm}</p>
          </div>
        )}

        {track.key && (
          <div className="hidden md:block text-right shrink-0">
            <p className="text-[8px] font-mono uppercase text-white/40">Key</p>
            <p className="text-[11px] font-mono font-semibold tabular-nums" style={{ color: accentColor }}>
              {compactKeyLabel(track.key, track.scale)}
            </p>
          </div>
        )}

        {/* Only ever renders for the producer's own browser — the session
            context is a localStorage preference, never a buyer's, so this
            is invisible on every visit but the producer's own. Renders
            nothing at all when no session is set. */}
        <div className="hidden md:flex shrink-0 items-center">
          <SessionFitMarkers track={track} />
        </div>

        {track.has_wav && (
          <div className="hidden md:flex shrink-0 items-center">
            <span className="rounded-sm bg-white/[0.06] border border-white/10 px-1.5 py-0.5 text-[8px] font-mono uppercase tracking-[0.15em] text-white/60">
              WAV
            </span>
          </div>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
          {track.exclusive_sold ? (
            <span className="px-2 py-1.5 sm:px-3 sm:py-2 rounded-md bg-white/[0.03] border border-white/20 text-white text-[9px] sm:text-[10px] font-bold uppercase tracking-wider">
              <span className="sm:hidden">Sold</span>
              <span className="hidden sm:inline">Exclusive Sold</span>
            </span>
          ) : track.free_download_enabled ? (
            <button
              onClick={onFreeDownload}
              className="px-2 py-1.5 sm:px-3 sm:py-2 rounded-md bg-[#6DC6A4]/10 border border-[#6DC6A4]/20 text-[#6DC6A4] text-[9px] sm:text-[10px] font-bold uppercase tracking-wider hover:bg-[#6DC6A4]/20 transition-colors"
            >
              <span className="sm:hidden">Free</span>
              <span className="hidden sm:inline">Free Download</span>
            </button>
          ) : (
            <>
              {/* Mobile: one compact price chip → opens the preview drawer, where
                  the full lease/exclusive license picker lives. Keeps the title
                  readable on narrow screens. */}
              <button
                onClick={onPreview}
                className="sm:hidden px-2.5 py-1.5 rounded-md bg-white/[0.06] border border-white/[0.10] text-white text-[11px] font-bold leading-none whitespace-nowrap"
              >
                {priceLease != null ? `$${priceLease}` : priceExclusive != null ? `$${priceExclusive}` : 'Buy'}
              </button>
              {/* Desktop: full dual-price buttons. */}
              <button
                onClick={onAddLease}
                disabled={priceLease == null}
                className="hidden sm:flex px-3 py-2 rounded-md bg-white/[0.06] border border-white/[0.10] text-white text-[11px] font-bold hover:bg-white/[0.12] hover:border-white/[0.18] transition-colors disabled:opacity-30 flex-col items-center leading-none"
              >
                <span>{priceLease != null ? `$${priceLease}` : '—'}</span>
                <span className="text-[8px] font-mono text-white/60 mt-0.5 uppercase tracking-wider">Lease</span>
              </button>
              <button
                onClick={onAddExclusive}
                disabled={priceExclusive == null}
                className="hidden sm:flex px-3 py-2 rounded-md text-black text-[11px] font-bold hover:opacity-90 transition-opacity disabled:opacity-30 flex-col items-center leading-none"
                style={{ backgroundColor: accentColor }}
              >
                <span>{priceExclusive != null ? `$${priceExclusive}` : '—'}</span>
                <span className="text-[8px] font-mono text-black/60 mt-0.5 uppercase tracking-wider">Excl.</span>
              </button>
            </>
          )}
          <button
            onClick={onPreview}
            className="hidden sm:flex w-8 h-8 rounded-md items-center justify-center text-white/80 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 transition-colors"
            title="Preview"
          >
            <ExternalLink size={11} />
          </button>
        </div>
      </div>
    </div>
  );
}

export const BeatListRow = memo(BeatListRowImpl);
