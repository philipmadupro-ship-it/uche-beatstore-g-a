'use client';

/**
 * SimpleAudioEngine — the global audio source for the bottom PlayerBar.
 *
 * Replaces the WaveSurfer-based WavePlayer that used to live inline in the
 * PlayerBar. WaveSurfer coupled audio playback to waveform decoding: with no
 * peaks sidecar it had to download + decode the entire file just to draw bars,
 * and any decode/CORS hiccup killed BOTH the waveform AND playback
 * ("waveform unavailable / Retry", songs not loading).
 *
 * This engine is a plain HTML5 <audio> element. It never decodes for visuals,
 * so it can't fail that way — it just plays. The PlayerBar renders a simple
 * progress line instead of a waveform (real waveforms live only on the beat
 * page + preview drawer via MiniWaveform, which is pure SVG and never fails).
 *
 * Responsibilities (mirrors what WavePlayer used to do for the global bar):
 *   - Load currentTrack.audio_url (preferring an IndexedDB offline blob).
 *   - Play / pause from the global `isPlaying`.
 *   - Apply volume × duckGain (0 while muted — mute is its own flag).
 *   - Report progress (0..1 fraction) every timeupdate.
 *   - Consume seekTarget (0..1) written by MiniWaveform / keyboard shortcuts.
 *   - Advance to the next track on `ended`.
 *   - Survive its own remount: unmounting marks the store paused (the element
 *     stopped), and the next engine resumes the track where it left off.
 *
 * Headless: renders only a hidden <audio>. Mount once, near the PlayerBar.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePlayer } from '@/hooks/usePlayer';
import { playbackAudioSrc } from '@/lib/audio/cdn';
import { normalizationGain } from '@/lib/audio/loudness';
import { outputVolume } from '@/lib/audio/player-volume';
import { getOfflineSrc } from '@/lib/offline/audio-cache';
import { getPreviewSrc, peekPreviewSrc } from '@/lib/audio/preview-cache';
import { useSessionContext } from '@/hooks/useSessionContext';
import { previewAdjustment } from '@/lib/audio/session-match';
import { seekSeconds } from '@/lib/audio/waveform-path';
import { classifyPlayRejection, holdsSource } from '@/lib/audio/play-rejection';
import {
  attachElement, disableCapture, ensureRunning, installGestureUnlock, isCaptured, markOriginBad, probeCors,
  releaseHubElement, sourceClass,
} from '@/lib/visuals/analyser-hub';
import { canCapture, crossOriginFor } from '@/lib/visuals/analysable';

export function SimpleAudioEngine() {
  const audioRef = useRef<HTMLAudioElement>(null);
  // Bumped to swap in a FRESH <audio>. A captured element (Web Audio) can never
  // be released, and one playing a non-CORS cross-origin source is silent, so
  // whenever capture could break playback we replace the element instead.
  const [epoch, setEpoch] = useState(0);
  const liveEl = useRef<HTMLAudioElement | null>(null);
  useEffect(() => { liveEl.current = audioRef.current; }, [epoch]);

  const {
    currentTrack, isPlaying, volume, muted, duckGain, seekTarget,
    setProgress, setPlaying, setBuffering, setPlaybackError, next,
  } = usePlayer();

  const trackId = currentTrack?.id;
  const url = currentTrack?.audio_url ?? null;

  // Where the listener was when the previous engine went away. The engine
  // unmounts whenever its layout does (store → checkout, dashboard → a share
  // page) and a fresh <audio> starts at 0, so without this, coming back
  // restarted the track from the top. `progress` is reset by every track
  // change, so a non-zero value at mount always belongs to `currentTrack`;
  // the id is kept with it so a track picked before it is applied never
  // inherits it. Cleared only once applied: StrictMode's rehearsal cleanup
  // must not use it up before the real mount runs.
  const resumeRef = useRef<{ trackId: string | undefined; fraction: number } | null>(null);
  if (resumeRef.current === null) {
    const s = usePlayer.getState();
    resumeRef.current = { trackId: s.currentTrack?.id, fraction: s.progress };
  }
  const normGain = normalizationGain(currentTrack?.loudness);

  // What the producer is working in, and whether they asked previews to match
  // it. `previewAdjustment` returns null unless there is something to do, so
  // the common case costs one comparison and leaves playbackRate at 1.
  const sessionBpm = useSessionContext((s) => s.bpm);
  const previewInSession = useSessionContext((s) => s.previewInSession);
  const adjustment = previewInSession
    ? previewAdjustment(
      { bpm: sessionBpm, key: null, scale: null },
      { bpm: currentTrack?.bpm ?? null },
    )
    : null;

  // Every play() goes through here. A rejection is not always a blocked
  // autoplay — see `classifyPlayRejection`.
  const onPlayRejected = useCallback((err: unknown) => {
    const kind = classifyPlayRejection(err);
    if (kind === 'ignore') return;
    setBuffering(false);
    if (kind === 'needs-gesture') {
      setPlaybackError('Tap play to start this preview.');
      setPlaying(false);
    }
  }, [setBuffering, setPlaybackError, setPlaying]);

  // The origin whose CORS-mode load failed; its plain-element retry loads
  // without `crossOrigin`. The origin is only marked bad if that retry works.
  const retryPlainRef = useRef<string | null>(null);
  // Set when audio was interrupted and the player is paused with a message;
  // cleared when the listener taps play.
  const interruptedRef = useRef(false);

  // Lift the Web Audio context inside the user's first gesture (iOS needs it).
  useEffect(() => { installGestureUnlock(); }, []);

  /**
   * Replace the <audio> element (a captured one can never be released).
   * `trackChanged`: the store's progress still belongs to the OLD track, so the
   * new element starts at 0. `interrupted`: the audio was already silent, so
   * show a paused player with a clear message instead of a `play()` outside a
   * gesture that iOS may refuse.
   */
  const remountElement = useCallback((opts: { trackChanged: boolean; interrupted?: boolean }) => {
    const a = audioRef.current;
    if (a) releaseHubElement(a);
    const s = usePlayer.getState();
    resumeRef.current = opts.trackChanged
      ? { trackId: undefined, fraction: 0 }
      : { trackId: s.currentTrack?.id, fraction: s.progress };
    if (opts.interrupted) {
      interruptedRef.current = true;
      usePlayer.setState({ isPlaying: false, isBuffering: false, playbackError: 'Audio was interrupted. Tap play to continue.' });
    }
    setEpoch((e) => e + 1);
  }, []);

  /** Capture for the visuals only when that cannot silence this source. */
  const maybeCapture = useCallback((a: HTMLAudioElement) => {
    const src = a.getAttribute('src');
    if (!src) return;
    const cls = sourceClass(src);
    const safe = cls === 'same-origin' || (cls === 'cors-ok' && a.crossOrigin === 'anonymous');
    if (!safe) return;
    if (!isCaptured(a)) { attachElement(a); return; }
    ensureRunning(() => remountElement({ trackChanged: false, interrupted: true }));
  }, [remountElement]);

  // ── Load source when the track changes ────────────────────────────────
  // Latency-critical: nothing async may sit between the tap and play().
  // Awaiting IndexedDB before setting src added tens/hundreds of ms per tap
  // (and risked iOS revoking the user-gesture autoplay grant). Fast path is
  // fully synchronous: in-memory prefetched blob if warmed, else the direct
  // CDN/R2 URL. The persistent caches are consulted in the background and
  // only swapped in if buffering hasn't produced audio yet.
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !url) return;
    let cancelled = false;

    const instant = peekPreviewSrc(trackId) ?? playbackAudioSrc(url);
    // `progress` is a fraction of what this element played, so it converts
    // back with the element's own duration — never `duration_seconds`. A store
    // track streams its 75 s preview while `duration_seconds` is the full beat,
    // and resuming against the latter landed ~2.4× too far into the clip. With
    // no metadata yet, wait for it (each `load()` fires it again).
    let onMeta: (() => void) | null = null;
    const applyResume = () => {
      const pending = resumeRef.current;
      if (!pending || pending.fraction <= 0) return true;
      if (pending.trackId !== trackId) { resumeRef.current = { trackId: undefined, fraction: 0 }; return true; }
      const seconds = seekSeconds(pending.fraction, a.duration, null);
      if (seconds == null) return false;
      a.currentTime = seconds;
      resumeRef.current = { trackId: undefined, fraction: 0 };
      return true;
    };
    const resume = () => {
      if (onMeta) a.removeEventListener('loadedmetadata', onMeta);
      onMeta = null;
      if (applyResume()) return;
      onMeta = () => { if (applyResume() && onMeta) { a.removeEventListener('loadedmetadata', onMeta); onMeta = null; } };
      a.addEventListener('loadedmetadata', onMeta);
    };
    // Only reset src when it actually changes — avoids re-buffering on
    // unrelated re-renders.
    if (!holdsSource(a, instant)) {
      setBuffering(true);
      if (!interruptedRef.current) setPlaybackError(null);
      // CORS-safe analysis (lib/visuals/analysable): a captured element must
      // never be handed a source that would play silent — replace it instead.
      const cls = sourceClass(instant);
      if (cls === 'unknown') probeCors(instant);
      if (isCaptured(a) && !canCapture(cls)) {
        // Unavoidable: a captured element would play this silent. Never capture
        // again this session; the fresh element starts the NEW track at 0.
        disableCapture();
        remountElement({ trackChanged: true });
        return;
      }
      const co = retryPlainRef.current === instant ? null : crossOriginFor(cls);
      if (co) a.crossOrigin = co; else a.removeAttribute('crossorigin'); // BEFORE src
      a.src = instant;
      a.load();
    }
    resume();
    if (isPlaying) a.play().catch(onPlayRejected);

    // Background: prefer an explicit offline download, then a persisted (but
    // not yet memory-warmed) preview blob. Swap only while nothing has played
    // yet, so we never restart audible playback.
    if (trackId && !instant.startsWith('blob:')) {
      (async () => {
        try {
          const offline = await getOfflineSrc(trackId);
          const blob = offline ?? (await getPreviewSrc(trackId));
          if (cancelled || !blob || holdsSource(a, blob)) return;
          if (a.currentTime > 0 && !a.paused) return; // already audible — leave it
          // load() rewinds to 0. Keep a position already applied (a paused
          // resume) by re-arming it against the same, now-cached, audio.
          if (a.currentTime > 0 && Number.isFinite(a.duration) && a.duration > 0) {
            resumeRef.current = { trackId, fraction: a.currentTime / a.duration };
          }
          if (isCaptured(a)) a.crossOrigin = 'anonymous'; // blob: is same-origin, harmless
          a.src = blob;
          a.load();
          resume();
          // The listener may have paused while IndexedDB was resolving.
          if (usePlayer.getState().isPlaying) a.play().catch(onPlayRejected);
        } catch {
          // best-effort; the network stream is already loading
        }
      })();
    }

    return () => {
      cancelled = true;
      if (onMeta) a.removeEventListener('loadedmetadata', onMeta);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, url, epoch]);

  // ── Hand-over on unmount ──────────────────────────────────────────────
  // A media element removed from the document pauses itself, but the store
  // kept `isPlaying: true`. Pages that stay mounted (a bundle's delivery page,
  // the OS media controls) then showed Pause over silence, and the next engine
  // to mount started playing on its own. Say what actually happened.
  // Keyed on the element really having left the page: StrictMode's simulated
  // unmount runs this cleanup too, with the element still in place, at the
  // exact moment the first track starts (the bar mounts with it).
  useEffect(() => {
    return () => {
      const a = liveEl.current;
      if (!a || a.isConnected) return;
      const s = usePlayer.getState();
      if (s.isPlaying || s.isBuffering) usePlayer.setState({ isPlaying: false, isBuffering: false });
    };
  }, []);

  // ── Play / pause ──────────────────────────────────────────────────────
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (isPlaying) {
      interruptedRef.current = false;
      // A failed media element needs a fresh resource selection on manual retry.
      if (a.error) a.load();
      setPlaybackError(null);
      a.play().catch(onPlayRejected);
    } else {
      a.pause();
      setBuffering(false);
    }
  }, [isPlaying, trackId, epoch, setBuffering, setPlaybackError, onPlayRejected]);

  // ── Session tempo (time-stretch, pitch preserved) ─────────────────────
  // Applied in its own effect, after the source effect, because loading a new
  // source resets BOTH `playbackRate` and `preservesPitch` to their defaults —
  // setting them next to the `src` assignment silently does nothing.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;

    a.playbackRate = adjustment?.rate ?? 1;

    // `preservesPitch` is in the HTML spec but not in TypeScript's
    // HTMLMediaElement, and Safari and older Firefox only ship it prefixed.
    // Without it the stretch becomes a varispeed and a beat changes key.
    const el = a as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    el.preservesPitch = true;
    el.mozPreservesPitch = true;
    el.webkitPreservesPitch = true;
  }, [adjustment, trackId, url, epoch]);

  // ── Volume (× duck × loudness normalization) ──────────────────────────
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = outputVolume({ volume, muted }, duckGain, normGain);
  }, [volume, muted, duckGain, normGain, epoch]);

  // ── Seek — consume seekTarget (0..1) from the store ───────────────────
  useEffect(() => {
    const a = audioRef.current;
    if (!a || seekTarget == null) return;
    // Falls back to the track's stored duration when the element has no
    // metadata yet — see `seekSeconds`. Without it, seeking a track that is
    // not already playing (load and seek in one click, e.g. on a row
    // waveform) was silently dropped and playback started from zero.
    const seconds = seekSeconds(seekTarget, a.duration, currentTrack?.duration_seconds);
    if (seconds != null) a.currentTime = seconds;
    usePlayer.setState({ seekTarget: null });
  }, [seekTarget, currentTrack?.duration_seconds, epoch]);

  return (
    <audio
      key={epoch}
      ref={audioRef}
      hidden
      preload="auto"
      onTimeUpdate={(e) => {
        const a = e.currentTarget;
        if (isFinite(a.duration) && a.duration > 0) {
          setProgress(a.currentTime / a.duration);
        }
      }}
      onLoadStart={() => {
        if (isPlaying) setBuffering(true);
      }}
      onWaiting={() => setBuffering(true)}
      onCanPlay={(e) => {
        setBuffering(false);
        // The plain retry worked where CORS mode failed: now the origin is bad.
        const el = e.currentTarget;
        const r = retryPlainRef.current;
        if (r && el.getAttribute('src') === r && !el.crossOrigin) markOriginBad(r);
      }}
      onPlaying={(e) => {
        setBuffering(false);
        setPlaybackError(null);
        setPlaying(true);
        // Last: capture can replace the element, and that must win.
        maybeCapture(e.currentTarget);
      }}
      onPause={() => setBuffering(false)}
      onEnded={() => {
        setBuffering(false);
        next();
      }}
      onError={(e) => {
        // A CORS-fetched source that errors must not cost the listener the
        // track: retry the same source on a plain element. Only if THAT plays
        // is the origin marked bad (see onCanPlay) — an error can be anything.
        const el = e.currentTarget;
        const failed = el.getAttribute('src');
        if (failed && el.crossOrigin === 'anonymous' && !failed.startsWith('blob:') && retryPlainRef.current !== failed) {
          retryPlainRef.current = failed;
          if (isCaptured(el)) {
            disableCapture();
            remountElement({ trackChanged: false });
            return;
          }
          el.removeAttribute('crossorigin');
          el.src = failed;
          el.load();
          if (usePlayer.getState().isPlaying) el.play().catch(onPlayRejected);
          return;
        }
        setBuffering(false);
        setPlaybackError('Preview stream unavailable. Try another beat.');
        setPlaying(false);
      }}
    />
  );
}
