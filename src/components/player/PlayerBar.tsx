'use client';

import { publicAnalysisUrl as publicAnalysisSource } from '@/lib/store/public-media';
import { usePlayer } from '@/hooks/usePlayer';
import { usePlayerReactivity } from '@/hooks/usePlayerReactivity';
import {
  Volume2, VolumeX,
  Music, Shuffle, Repeat, ChevronDown,
  TriangleAlert, Loader2, Minimize2,
} from '@/lib/ui/silverline';
import { AsciiCoverArt } from './AsciiCoverArt';
import { PlayGlyph, PauseGlyph } from './TransportIcons';
import { MarqueeText } from './MarqueeText';
import { SimpleAudioEngine } from './SimpleAudioEngine';
import { StudioMark } from '@/components/ui/StudioMark';
import { LiquidVolume } from './LiquidVolume';
import { StudioTransport } from './StudioTransport';
import { SignalView } from '@/components/player/SignalView';
import { MiniWaveform } from './MiniWaveform';
import { PlayerPill } from './PlayerPill';
import { QueueDrawer } from './QueueDrawer';
import { useDialogBehavior } from '@/hooks/useDialogBehavior';
import { routeBoundOverlay } from '@/lib/ui/route-bound-overlay';
import { useState, useSyncExternalStore, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { focusLyricsSection, lyricsStudioHref } from '@/lib/library/lyrics-link';
import { BookOpen } from '@/lib/ui/silverline';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { CoverImage } from '@/components/ui/CoverImage';
import { getPlayerStreamStatus } from '@/lib/audio/player-status';
import { isSilent } from '@/lib/audio/player-volume';
import { useAudioReactivity } from '@/hooks/useAudioReactivity';
import { bandsUrlFromPeaksUrl } from '@/lib/audio/sidecar-url';
import { useNextTrackPreload } from '@/hooks/useNextTrackPreload';
import { useAmbientCoverColor } from '@/hooks/useAmbientCoverColor';
import { usePlayerKeyboardShortcuts } from '@/hooks/usePlayerKeyboardShortcuts';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';
import { SessionTempoBadge } from './SessionTempoBadge';

const subscribeToClientSnapshot = () => () => undefined;
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * Floating mini-player pill, centered along the bottom edge.
 *
 * Replaces the previous full-width bottom bar. The pill is content-sized
 * (not edge-to-edge), backdrop-blurred, with the waveform inline so the
 * whole player reads as one floating surface rather than chrome glued
 * to the page edge.
 *
 * Business logic is identical to the old PlayerBar — only the visual
 * layer changed. Queue, volume, transport all behave the same.
 */
const PLAYER_COLLAPSED_KEY = 'antigravity-player-collapsed';
const collapsedListeners = new Set<() => void>();
function subscribeCollapsed(listener: () => void) {
  collapsedListeners.add(listener);
  return () => { collapsedListeners.delete(listener); };
}
function readCollapsed(): boolean {
  try { return localStorage.getItem(PLAYER_COLLAPSED_KEY) === '1'; } catch { return false; }
}

/** Height of everything in the Now Playing card that is not the cover or the visual stage, plus the outer margin. Measured by e2e/store-nowplaying-layout. */
const NOW_PLAYING_CHROME_PX = 392;

function QueueIcon({ size }: { size: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5h18M3 12h9M3 19h9" />
      <path d="M16 11l6 4-6 4z" />
    </svg>
  );
}

export function PlayerBar({
  publicStore = false,
  enableLyrics = false,
}: {
  /**
   * Mounted by the public store layout. Buyers have no session, so spectral
   * analysis reads the public /api/store/preview/<id> route instead of falling
   * back to the session-gated /api/audio proxy (a 401 for every buyer).
   */
  publicStore?: boolean;
  enableLyrics?: boolean;
} = {}) {
  const {
    currentTrack, isPlaying, togglePlay, next, prev,
    volume, muted: mutedFlag, setVolume, toggleMute, progress, queue, seekTo, isBuffering, playbackError,
    // Pulled from the store now, not local useState — local state
    // was decorative; the playback engine in usePlayer reads these
    // values to decide auto-advance / shuffle order.
    shuffle, toggleShuffle, repeat, cycleRepeat,
  } = usePlayer();

  useNextTrackPreload({ currentTrack, queue, isPlaying, shuffle, repeat });

  // Mute is its own flag in the store (lib/audio/player-volume.ts), not a
  // volume of zero: muting keeps the level (restored on unmute), and
  // both survive a refresh. The icon shows silence either way.
  const muted = isSilent({ volume, muted: mutedFlag });
  // What the slider shows: the level while audible, the bottom while muted.
  const sliderValue = mutedFlag ? 0 : volume;
  const [queueOpen, setQueueOpen] = useState(false);
  // Tucked away into a small pill in the corner, so the bar stops covering
  // the bottom of long pages. Playback carries on; the choice persists per
  // browser. Read after mount so SSR and first client render agree.
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const setCollapsedPersisted = (value: boolean) => {
    try { localStorage.setItem(PLAYER_COLLAPSED_KEY, value ? '1' : '0'); } catch { /* storage denied */ }
    collapsedListeners.forEach((l) => l());
  };
  // Bound to the route it was opened on: this bar lives in the layout, so a
  // plain boolean kept the overlay up after browser Back changed the page.
  const pathname = usePathname();
  const [nowPlayingOpenedOn, setNowPlayingOpenedOn] = useState<string | null>(null);
  const nowPlayingRoute = routeBoundOverlay(nowPlayingOpenedOn, pathname);
  const nowPlayingOpen = nowPlayingRoute.open;
  // Render-phase reset (React's "adjust state when a prop changes" pattern):
  // forget the route once it has moved, so Forward cannot reopen the overlay.
  if (nowPlayingRoute.openedOn !== nowPlayingOpenedOn) setNowPlayingOpenedOn(nowPlayingRoute.openedOn);
  // Viewport height, so the numeric cover/stage sizes follow it.
  const [viewportH, setViewportH] = useState(() => (typeof window === 'undefined' ? 800 : window.innerHeight));
  useEffect(() => {
    const onResize = () => setViewportH(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  // Preserve the square cover and keep the waveform and controls in reach.
  const idealCover = Math.min(viewportH * 0.385, 328);
  const idealStage = Math.min(viewportH * 0.155, 150);
  const budget = viewportH - NOW_PLAYING_CHROME_PX;
  let coverSize = idealCover;
  let stageHeight = idealStage;
  if (coverSize + stageHeight > budget) {
    stageHeight = Math.max(96, budget - coverSize);
    if (coverSize + stageHeight > budget) coverSize = Math.max(160, budget - stageHeight);
  }
  coverSize = Math.round(coverSize);
  stageHeight = Math.round(stageHeight);
  const setNowPlayingOpen = (open: boolean) => setNowPlayingOpenedOn(open ? pathname : null);
  const nowPlayingPanelRef = useDialogBehavior({ open: nowPlayingOpen, onClose: () => setNowPlayingOpen(false) });
  const mounted = useSyncExternalStore(subscribeToClientSnapshot, getClientSnapshot, getServerSnapshot);

  // Ambient colour from the cover art, used to tint the Now Playing overlay.
  const displayAmbient = useAmbientCoverColor(currentTrack?.cover_url);
  const playerArtworkTags = useMemo(() => {
    const tags = (currentTrack as (typeof currentTrack & { track_tags?: Array<{ tag: string; category?: string | null }> }) | null)?.track_tags ?? [];
    return [
      ...tags.filter((t) => t.category === 'genre').map((t) => t.tag),
      ...tags.filter((t) => t.category === 'mood').map((t) => t.tag),
    ];
  }, [currentTrack]);

  usePlayerKeyboardShortcuts({
    currentTrack, progress, volume, togglePlay, next, prev, seekTo, setVolume, toggleMute,
  });

  // Analysis for the reactive cover art. Module-cached per track, so when the
  // Now Playing card is open alongside the store drawer this is a cache hit
  // rather than a second decode. Called before the early return below because
  // hooks must run unconditionally. Same hook as the store preview drawer, so
  // both surfaces react identically by construction rather than by coincidence.

  const publicAnalysisUrl = publicStore ? publicAnalysisSource(currentTrack?.id, currentTrack?.audio_url) : null;
  const { level: nowPlayingLevel, bass: nowPlayingBass } = useAudioReactivity(
    currentTrack?.id ?? null,
    currentTrack?.audio_url,
    progress,
    true,
    bandsUrlFromPeaksUrl(currentTrack?.peaks_url),
    publicAnalysisUrl,
  );

  // Hand the numbers to the hero backdrops — one analysis for the whole app.
  const publishReactivity = usePlayerReactivity((s) => s.publish);
  useEffect(() => {
    publishReactivity({ level: nowPlayingLevel, bass: nowPlayingBass, playing: Boolean(currentTrack) && isPlaying });
  }, [publishReactivity, nowPlayingLevel, nowPlayingBass, isPlaying, currentTrack]);

  if (!currentTrack) return null;

  const formatTime = (seconds: number) => {
    if (!isFinite(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const totalSeconds = currentTrack.duration_seconds || 0;
  const currentSeconds = totalSeconds * progress;
  const streamStatus = getPlayerStreamStatus({
    hasAudioUrl: Boolean(currentTrack.audio_url),
    isPlaying,
    isBuffering,
    playbackError,
    trackType: currentTrack.type,
    bpm: currentTrack.bpm,
  });
  const lyricsHref = enableLyrics && !publicStore && currentTrack.id ? lyricsStudioHref(currentTrack.id) : null;
  const openLyrics = () => {
    setNowPlayingOpen(false);
    // A same-page hash change doesn't remount the track page.
    if (lyricsHref === pathname + '#lyrics') {
      requestAnimationFrame(() => focusLyricsSection(document, '#lyrics'));
    }
  };
  const handlePrimaryPlay = () => {
    if (!streamStatus.canAttemptPlayback) return;
    togglePlay();
  };

  return (
    <>
      {/* Global audio engine — plain <audio>, plays on every viewport
          (the old WaveSurfer player only rendered at md+, so phones got
          no sound). Headless; renders nothing visible. */}
      <SimpleAudioEngine />

      {collapsed ? (
        <div
          className="fixed bottom-3 right-3 md:bottom-5 md:right-5 z-50"
          style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="ui-pop-up flex items-center gap-1 rounded-[15px] border border-white/[0.12] bg-[#141414]/75 p-1 pr-1.5 shadow-[0_12px_40px_-10px_rgba(0,0,0,0.6)] backdrop-blur-md backdrop-saturate-150">
            <button
              type="button"
              onClick={() => setCollapsedPersisted(false)}
              className="relative size-9 overflow-hidden rounded-[10px] border border-white/[0.08]"
              aria-label={`Expand player — ${currentTrack.title || 'Untitled'}`}
              title="Expand player"
            >
              <ArtworkFallback
                src={currentTrack.cover_url}
                seed={currentTrack.id}
                tags={playerArtworkTags}
                kind="track"
                sizes="36px"
                className="h-full w-full object-cover"
              >
                <Music size={12} aria-hidden />
              </ArtworkFallback>
            </button>
            <button
              type="button"
              onClick={handlePrimaryPlay}
              disabled={!streamStatus.canAttemptPlayback}
              className="glass-play-surface flex size-9 items-center justify-center rounded-full disabled:opacity-40"
              aria-label={isPlaying ? 'Pause' : 'Play'}
              data-playing={isPlaying ? 'true' : 'false'}
            >
              {isBuffering ? <Loader2 size={14} className="animate-spin" /> : isPlaying ? <PauseGlyph size={15} /> : <PlayGlyph size={15} className="ml-0.5" />}
            </button>
          </div>
        </div>
      ) : (
      <div
        className="fixed bottom-3 md:bottom-5 left-2 right-2 md:left-1/2 md:right-auto md:-translate-x-1/2 z-50 pointer-events-none flex justify-center"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      >
        <PlayerPill
          track={currentTrack}
          artworkTags={playerArtworkTags}
          metaLabel={streamStatus.metaLabel}
          badgeLabel={streamStatus.badgeLabel}
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          canPlay={streamStatus.canAttemptPlayback}
          playTitle={streamStatus.detail ?? streamStatus.title}
          currentSeconds={currentSeconds}
          totalSeconds={totalSeconds}
          waveform={currentTrack.audio_url ? (
            <MiniWaveform trackId={currentTrack.id} peaksUrl={currentTrack.peaks_url} height={26} isActive />
          ) : (
            <div className="w-full h-[2px] bg-white/10 rounded" />
          )}
          onOpenNowPlaying={() => setNowPlayingOpen(true)}
          onPrev={prev}
          onPlay={handlePrimaryPlay}
          onNext={next}
        >
          {/* Right utilities — shuffle, repeat, queue, volume. Compact
              icon row; only the icons are visible, no labels. Volume
              uses a small range; full mixer-grade control lives in the
              studio. Progressive disclosure on narrow screens — phone
              keeps only Queue, tablet adds Shuffle/Repeat, desktop adds
              the volume slider. */}
          <div className="flex items-center gap-0 sm:gap-1 shrink-0 sm:pl-2 md:border-l md:border-white/[0.07] md:ml-1">
            {/* Shuffle + Repeat — hidden below sm (phones) since the
                pill is already cramped with transport + cover. Volume
                stays hidden until md per its hover-slider design. */}
            <button
              onClick={toggleShuffle}
              className={cn(
                'hidden sm:flex w-7 h-7 items-center justify-center transition-colors rounded-md active:scale-95 hover:bg-white/10 aria-pressed:bg-white/10',
                shuffle ? 'text-white' : 'text-white/60 hover:text-white',
              )}
              aria-label="Shuffle"
              aria-pressed={shuffle}
              title={shuffle ? 'Shuffle on' : 'Shuffle off'}
            >
              <Shuffle size={12} />
            </button>
            {/* Three-state repeat: off → all → one → off. The Repeat icon
                gets a tiny "1" badge in `one` mode so the user can tell
                the two on-states apart at a glance — same convention
                Apple / Spotify use. */}
            <button
              onClick={cycleRepeat}
              className={cn(
                'hidden sm:flex relative w-7 h-7 items-center justify-center transition-colors rounded-md active:scale-95 hover:bg-white/10 aria-pressed:bg-white/10',
                repeat !== 'off' ? 'text-white' : 'text-white/60 hover:text-white',
              )}
              aria-label={`Repeat ${repeat}`} aria-pressed={repeat !== 'off'}
              title={
                repeat === 'off' ? 'Repeat off' :
                repeat === 'all' ? 'Repeat all' : 'Repeat one'
              }
            >
              <Repeat size={12} />
              {repeat === 'one' && (
                <span className="absolute -top-0.5 -right-0.5 text-[9px] font-bold leading-none">1</span>
              )}
            </button>
            {lyricsHref && (
              <Link href={lyricsHref} prefetch={false} onNavigate={openLyrics}
                aria-label="Lyrics Studio" title={`Lyrics Studio · ${currentTrack.title}`}
                className="hidden size-8 items-center justify-center rounded-md text-white/75 transition-colors hover:bg-white/10 hover:text-white lg:flex">
                <BookOpen size={16} />
              </Link>
            )}
            <button
              onClick={() => setQueueOpen(true)}
              className="relative hidden min-[360px]:flex items-center gap-1 size-9 justify-center sm:w-auto sm:px-2 sm:h-7 text-white/75 hover:text-white transition-colors rounded-full hover:bg-white/[0.04]"
              aria-label="Queue" title="Up next"
            >
              <QueueIcon size={16} />
              {queue.length > 0 && (() => {
                const pos = queue.findIndex((t) => t.id === currentTrack?.id);
                return (
                  <span className="hidden sm:inline text-[11px] font-mono tabular-nums leading-none">
                    {pos >= 0 ? `${pos + 1}/${queue.length}` : queue.length}
                  </span>
                );
              })()}
            </button>
            <button
              type="button"
              onClick={() => setCollapsedPersisted(true)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white"
              aria-label="Minimise player"
              title="Minimise player"
            >
              <Minimize2 size={12} />
            </button>
            {/* Volume — clickable mute toggle + hover-revealed slider so
                the pill stays compact in the resting state. Hidden on
                touch-only screens where hover isn't a thing anyway. */}
            <div className="hidden md:flex group relative items-center">
              <button
                onClick={toggleMute}
                className="w-7 h-7 flex items-center justify-center text-white/60 hover:text-white transition-colors rounded-full"
                aria-label={muted ? 'Unmute' : 'Mute'}
                title={muted ? 'Unmute' : 'Mute'}
              >
                {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
              </button>
              <div className="w-0 group-hover:w-24 group-focus-within:w-24 overflow-hidden transition-[width] duration-200 flex items-center">
                <LiquidVolume value={sliderValue} muted={mutedFlag} change={setVolume} />
              </div>
            </div>
          </div>
        </PlayerPill>
      </div>
      )}

      {queueOpen && <QueueDrawer onClose={() => setQueueOpen(false)} />}

      {/* Full-screen Now Playing overlay — portaled to body so it escapes
          the pill's stacking context and covers everything. */}
      {mounted && nowPlayingOpen && createPortal(
 <div className="fixed inset-0 z-[200] flex items-center justify-center p-2 ui-fade-in duration-300">
          {/* Ambient backdrop — a color wash + heavily blurred copy of the
              cover (the Spotify depth treatment). Clicking it closes. */}
          <button
            aria-label="Close now playing"
            onClick={() => setNowPlayingOpen(false)}
            className="absolute inset-0 cursor-default grayscale"
          >
            {displayAmbient && (
              <div
                className="absolute inset-0 transition-colors duration-700"
                style={{ background: `linear-gradient(180deg, ${displayAmbient} 0%, #090909 80%)` }}
              />
            )}
            {currentTrack.cover_url ? (
              <CoverImage
                src={currentTrack.cover_url}
                alt=""
                sizes="100vw"
                className="w-full h-full object-cover scale-125 blur-[72px] opacity-40"
              />
            ) : null}
            <div className="absolute inset-0 bg-[#090909]/55 backdrop-blur-2xl" />
          </button>

          {/* The translucent now-playing panel. Holds the whole now-playing
              experience: vinyl, title, waveform, transport, volume. */}
          <div
            ref={nowPlayingPanelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Now playing"
            tabIndex={-1}
            className="relative z-10 w-full max-w-[400px] lg:max-w-[920px] max-h-[calc(100vh-1rem)] overflow-y-auto no-scrollbar rounded-[22px] border border-white/[0.15] bg-[#121212]/75 backdrop-blur-2xl shadow-[inset_0_1px_0_#ffffff0d,0_4px_12px_#0006,0_32px_84px_-16px_#000d] px-5 pt-3 pb-2 focus:outline-none"
          >
            {/* Top bar */}
            <div className="flex items-center justify-between">
              <button
                onClick={() => setNowPlayingOpen(false)}
                className="tap grid size-9 shrink-0 place-items-center rounded-md border border-white/[0.08] bg-transparent text-white/70 transition-colors hover:bg-white/[0.08] hover:text-white"
                aria-label="Close"
              >
                <ChevronDown size={18} />
              </button>
              {lyricsHref ? (
                <Link href={lyricsHref} prefetch={false} onNavigate={openLyrics}
                  className="tap inline-flex h-9 items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 font-mono text-[11px] text-white transition-colors hover:bg-white/10">
                  <BookOpen size={15} /> Lyrics Studio
                </Link>
              ) : (
                <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-white/75">
                  <StudioMark name="orbit" size={18} /> Now Playing
                </p>
              )}
              <button
                onClick={() => { setNowPlayingOpen(false); setQueueOpen(true); }}
                className="tap grid size-9 shrink-0 place-items-center rounded-md border border-white/[0.08] bg-transparent text-white/70 transition-colors hover:bg-white/[0.08] hover:text-white"
                aria-label="Queue" title="Up next"
              >
                <QueueIcon size={19} />
              </button>
            </div>

            <div className="lg:grid lg:grid-cols-[42%_1fr] lg:items-center lg:gap-8 lg:pt-4 lg:pb-2">
            <div>
            {/* Cover — a centred square, the one big image. */}
            <div className="flex justify-center pt-3 lg:pt-0">
              <div
                data-testid="now-playing-cover"
                className="relative shrink-0 overflow-hidden rounded-[11px] lg:!size-[350px] shadow-[0_2px_5px_#0009,0_14px_26px_-10px_#000b,0_30px_55px_-24px_#000a] border border-white/[0.06] bg-white/[0.04]"
                style={{ width: coverSize, maxWidth: '100%', aspectRatio: '1' }}
              >
                {currentTrack.cover_url ? (
                  <>
                    <CoverImage
                      src={currentTrack.cover_url}
                      alt=""
                      sizes="350px"
                      className="h-full w-full object-cover"
                    />
                    {/* Same audio-reactive ASCII treatment as the store preview,
                        so the card and the drawer are one visual language. */}
                    <AsciiCoverArt
                      src={currentTrack.cover_url}
                      level={nowPlayingLevel}
                      bass={nowPlayingBass}
                      playing={isPlaying}
                      className="absolute inset-0 h-full w-full mix-blend-screen opacity-0 sm:opacity-10"
                    />
                  </>
                ) : (
                  <ArtworkFallback
                    src={null}
                    seed={currentTrack.id}
                    tags={playerArtworkTags}
                    kind="track"
                    className="h-full w-full object-cover"
                  >
                    <StudioMark name="shine" size={78} />
                  </ArtworkFallback>
                )}
              </div>
            </div>

            {/* Title, centred under the cover. */}
            <div className="mt-3 pb-1 text-center lg:pb-0">
              <h2 className="font-heading text-2xl font-semibold text-white tracking-tight leading-tight truncate px-2">
                {currentTrack.title || 'Untitled'}
              </h2>
              <div data-testid="now-playing-meta" className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono text-[11px] leading-4 text-white/75">
                <span className="text-white/70 uppercase tracking-wider">
                  {currentTrack.type}
                </span>
                {currentTrack.bpm && (
                  <span className="tabular-nums">{currentTrack.type && <span aria-hidden className="mr-2 text-white/40">·</span>}{currentTrack.bpm} BPM</span>
                )}
                {/* Only when the preview is being stretched — otherwise the
                    tempo shown here is the tempo you are hearing. */}
                <SessionTempoBadge bpm={currentTrack.bpm} />
                {currentTrack.key && (
                  <span className="font-semibold px-1.5 rounded-md text-[#e0e0e0] bg-[#222222]/70 border border-[#505050]/40">
                    {currentTrack.key}{currentTrack.scale === 'minor' ? 'm' : ''}
                  </span>
                )}
              </div>
            </div>
            {playbackError && streamStatus.canAttemptPlayback && (
              <button
                onClick={togglePlay}
                className="mt-2 w-full rounded-[8px] border border-white/15 bg-white/[0.06] px-3 py-2 text-[10px] font-mono uppercase tracking-[0.18em] text-white hover:bg-white/[0.10]"
              >
                Retry playback
              </button>
            )}

            </div>
            <div className="min-w-0">
              <SignalView src={currentTrack.audio_url} bpm={currentTrack.bpm}
                height={stageHeight}
                scrubber={{ trackId: currentTrack.id, audioUrl: currentTrack.audio_url, peaksUrl: currentTrack.peaks_url,
                  publicAnalysisUrl, progress, isPlaying, canSeek: streamStatus.canSeek && totalSeconds > 0,
                  onSeek: seekTo, label: currentTrack.title || 'current track', durationSeconds: totalSeconds }} />

              </div>
            </div>
            <div className="mx-auto max-w-[440px] pb-1">
              <StudioTransport time={currentSeconds} bpm={currentTrack.bpm} playing={isPlaying}
                canPlay={streamStatus.canAttemptPlayback} title={streamStatus.detail ?? streamStatus.title}
                onPrev={prev} onPlay={handlePrimaryPlay} onNext={next} shuffle={shuffle}
                repeat={repeat} toggleShuffle={toggleShuffle} cycleRepeat={cycleRepeat} />

              {/* Volume */}
              <div className="flex items-center gap-3 px-2">
                <button onClick={toggleMute} className="text-white/60 hover:text-white transition-colors" aria-label={muted ? 'Unmute' : 'Mute'}>
                  {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>
                <LiquidVolume value={sliderValue} muted={mutedFlag} change={setVolume} />
                <Volume2 size={15} className="text-white/60 opacity-80" />
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
