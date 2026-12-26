'use client';

import { Music, Play, Pause } from '@/lib/ui/silverline';
import { WavePlayer } from '@/components/player/WavePlayer';
import type { Track as PlayerTrack } from '@/lib/types';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface Track {
  id: string;
  user_id?: string | null;
  title: string;
  type: string;
  audio_url: string;
  cover_url?: string | null;
  peaks_url?: string | null;
  duration_seconds?: number | null;
  bpm?: number | null;
  key?: string | null;
  scale?: string | null;
  stems_status?: PlayerTrack['stems_status'] | null;
  created_at?: string | null;
}

interface Props {
  track: Track | null;
  /** Project-level cover used as the fallback when the track has none. */
  projectCover?: string | null;
  /** Display name on the meta row above the title. */
  caption?: string | null;
  /** Global play state from the parent. */
  isPlaying?: boolean;
  /** Currently-playing id from the parent. The vinyl only spins when
   *  this matches our track. */
  playingId?: string | null;
  /** Toggle play/pause for this track via the parent's player. */
  onTogglePlay?: (track: Track) => void;
  /** Visual variant — `compact` is for sidebars where 200px is the
   *  cap; `large` is for hero spots. */
  size?: 'compact' | 'large';
  /** External waveRef from parent's WaveSurfer hook. */
  waveRef?: React.RefObject<HTMLDivElement | null>;
}

function toPlayerTrack(track: Track): PlayerTrack {
  return {
    ...track,
    user_id: track.user_id ?? '',
    type: track.type as PlayerTrack['type'],
    duration_seconds: track.duration_seconds ?? null,
    bpm: track.bpm ?? null,
    stems_status: track.stems_status ?? 'none',
    created_at: track.created_at ?? '',
  };
}

/**
 * Spinning vinyl + waveform — the signature share-page hero that
 * was previously only in FriendShareVariant. Now extracted so the
 * Client, Producer, and Rapper variants can all embed the same
 * "this is the track you're listening to" surface without each
 * re-inventing the layout.
 *
 * The vinyl spins via tailwind's animate-spin keyframe; it only
 * runs when the parent says `isPlaying && playingId === track.id`.
 *
 * On a share page, pass `waveRef`: the page's own WaveSurfer — the one
 * engine that actually makes the sound — draws its waveform into that
 * container, so the disc, the waveform and the audio run off one clock.
 * Without it the component falls back to a standalone `WavePlayer`, which
 * is a SECOND player bound to the global `usePlayer` store, not to the
 * page's `isPlaying`: the variants used to take that path, so the vinyl
 * spun on the page's state while the waveform advanced on another's.
 */
export function ShareWaveformVinyl({
  track,
  projectCover,
  caption,
  isPlaying = false,
  playingId,
  onTogglePlay,
  size = 'large',
  waveRef,
}: Props) {
  const reducedMotion = useReducedMotion();
  if (!track) return null;

  // `isPlaying` is the ENGINE's state (the audio element's play / pause /
  // ended / stall events), not a click: the disc must not spin over silence.
  const spinning = isPlaying && playingId === track.id;
  const dim = size === 'compact'
    ? { vinyl: 'w-44 h-44 md:w-48 md:h-48', inner: 'w-32 h-32 md:w-36 md:h-36', label: 'w-16 h-16' }
    : { vinyl: 'w-64 h-64 md:w-72 md:h-72', inner: 'w-48 h-48 md:w-56 md:h-56', label: 'w-24 h-24' };

  const cover = track.cover_url || projectCover || null;

  return (
    <div className="w-full flex flex-col items-center">
      {/* Vinyl disc — concentric grooves, cover in the center label,
          spindle hole drawn in the middle of the label so the spin
          looks anchored. */}
      <div data-testid="share-vinyl-disc" data-spinning={spinning} className={`relative ${dim.vinyl} rounded-full bg-[#0c0907] border border-black/40 shadow-[0_20px_60px_rgba(0,0,0,0.5),inset_0_0_40px_rgba(0,0,0,0.6)] flex items-center justify-center group mb-6 ${
        reducedMotion ? '' : 'animate-[spin_8s_linear_infinite]'
      }`}
        // Paused, not removed: the disc stops where it is instead of snapping
        // back to angle zero, and the speed is constant while it runs.
        style={reducedMotion ? undefined : { animationPlayState: spinning ? 'running' : 'paused' }}
      >
        {/* Concentric grooves — thin opacities so the disc doesn't read
            as a flat black circle. */}
        <div className="absolute inset-2 rounded-full border border-white/[0.025]" />
        <div className="absolute inset-6 rounded-full border border-white/[0.02]" />
        <div className="absolute inset-12 rounded-full border border-white/[0.015]" />
        <div className="absolute inset-20 rounded-full border border-white/[0.01]" />

        {/* Center label — slightly inset, holds the cover art with a
            tiny spindle hole punched through. */}
        <div className={`${dim.inner} rounded-full overflow-hidden border-4 border-[#090907] relative`}>
          <ArtworkFallback src={cover} seed={track?.id ?? 'vinyl'} kind="track" sizes={size === 'compact' ? '192px' : '288px'} className="object-cover">
            <Music size={32} aria-hidden="true" />
          </ArtworkFallback>
          {/* Spindle hole — the bit that holds the record on the
              turntable. Drawn as a tiny inset circle. */}
          <div className="absolute inset-0 m-auto w-3 h-3 rounded-full bg-[#090907] border border-black/60" />
        </div>

        {/* Center play button — appears on hover OR when paused, so
            the user can resume from the vinyl itself without aiming
            at a separate transport. */}
        {onTogglePlay && (
          <button
            onClick={() => onTogglePlay(track)}
            aria-label={spinning ? 'Pause' : 'Play'}
            className={`absolute inset-0 flex items-center justify-center rounded-full transition-opacity ${
              spinning ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
            }`}
          >
            <div className="w-14 h-14 rounded-full bg-black/60 backdrop-blur-sm border border-white/20 flex items-center justify-center">
              {spinning
                ? <Pause size={20} className="text-white" fill="currentColor" />
                : <Play size={20} className="text-white ml-0.5" fill="currentColor" />}
            </div>
          </button>
        )}
      </div>

      {/* Title block — caption (creator/project) + track title +
          quick meta line. */}
      <div className="text-center w-full mb-4 px-4">
        {caption && (
          <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-white/80 mb-1">
            {caption}
          </p>
        )}
        <h3 className="text-base md:text-lg font-bold text-white tracking-wide truncate">
          {track.title}
        </h3>
        {(track.bpm || track.key) && (
          <p className="text-[10px] font-mono text-white/60 uppercase tracking-widest mt-1">
            {track.bpm ? `${track.bpm} bpm` : ''}
            {track.bpm && track.key ? ' · ' : ''}
            {track.key ? `${track.key}${track.scale ? ' ' + track.scale : ''}` : ''}
          </p>
        )}
      </div>

      {/* Waveform visual — if parent waveRef is supplied, we let the parent's
          WaveSurfer handle layout/rendering directly to prevent audio collisions.
          Otherwise fall back to the standalone WavePlayer component. */}
      <div className="w-full max-w-2xl bg-white/[0.02] rounded-lg p-2 border border-white/[0.02]">
        {waveRef ? (
          <div ref={waveRef} data-testid="share-vinyl-wave" className="w-full" style={{ minHeight: 48 }} />
        ) : (
          <WavePlayer
            url={track.audio_url}
            peaksUrl={track.peaks_url ?? null}
            publicSrc
            trackId={track.id}
            track={toPlayerTrack(track)}
            height={48}
          />
        )}
      </div>
    </div>
  );
}
