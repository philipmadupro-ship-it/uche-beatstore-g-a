import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { Track } from '@/lib/types';
import { buildShuffleOrder, nextInShuffle, newShuffleSeed } from '@/lib/audio/shuffle';
import { DEFAULT_VOLUME, applyVolume, migratePersistedVolume, toggleMuted } from '@/lib/audio/player-volume';

export type RepeatMode = 'off' | 'all' | 'one';

interface PlayerState {
  currentTrack: Track | null;
  queue: Track[];
  history: Track[];
  isPlaying: boolean;
  isBuffering: boolean;
  playbackError: string | null;
  progress: number;
  /** The listener's chosen level (0..1). Kept while muted. */
  volume: number;
  /**
   * Independent of `volume` and of playback — see lib/audio/player-volume.ts.
   * Engines output `outputVolume({ volume, muted }, …)`, never `volume` alone.
   */
  muted: boolean;
  shuffle: boolean;
  /** Seeded play order (track ids) for the current shuffle cycle — a bag that
   *  plays every track once before any repeat. Empty when shuffle is off. */
  shuffleOrder: string[];
  shuffleSeed: number;
  repeat: RepeatMode;
  /**
   * When non-null, WavePlayer reads this on every render cycle and seeks
   * its WaveSurfer instance to that fraction (0..1), then clears it back
   * to null.  External components (store grid waveform, share page) write
   * here via seekTo() to seek the active audio engine without holding a
   * direct ref to the WaveSurfer instance.
   */
  seekTarget: number | null;
  /**
   * Transient playback gain multiplier (0..1) used to "duck" the beat under
   * the voice-tag overlay on store previews. WavePlayer multiplies it into
   * the engine volume. Default 1 (no ducking). VoiceTagPlayer dips it while
   * the tag fires, then restores it.
   */
  duckGain: number;

  // Core controls
  setTrack: (track: Track) => void;
  setQueue: (tracks: Track[]) => void;
  addToQueue: (track: Track) => void;
  removeFromQueue: (id: string) => void;
  reorderQueue: (from: number, to: number) => void;
  clearQueue: () => void;
  togglePlay: () => void;
  setPlaying: (isPlaying: boolean) => void;
  setBuffering: (isBuffering: boolean) => void;
  setPlaybackError: (message: string | null) => void;
  setProgress: (progress: number) => void;
  /** Set the level. Raising it above zero while muted unmutes. */
  setVolume: (volume: number) => void;
  setMuted: (muted: boolean) => void;
  /** Flip mute without touching the level or playback. */
  toggleMute: () => void;
  /** Set the transient duck gain (0..1). Used by the voice-tag overlay. */
  setDuckGain: (g: number) => void;
  /** Seek the active audio engine to a fraction 0..1 of the track. */
  seekTo: (fraction: number) => void;

  // Navigation
  next: () => void;
  prev: () => void;

  // Modes
  toggleShuffle: () => void;
  setRepeat: (mode: RepeatMode) => void;
  cycleRepeat: () => void;
}

const serverStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

/**
 * localStorage that never throws on write. `persist` writes inside every `set`,
 * so a full (or blocked) store made `setQueue` throw before the caller reached
 * `setTrack`: pressing play did nothing. Remembering the queue is a
 * convenience; playing is not.
 */
const playerStorage = (): StateStorage => ({
  getItem: (name) => localStorage.getItem(name),
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
    } catch {
      // Quota exceeded or storage denied: keep playing, just don't remember it.
    }
  },
  removeItem: (name) => localStorage.removeItem(name),
});

export const usePlayer = create<PlayerState>()(
  persist(
    (set, get) => ({
      currentTrack: null,
      queue: [],
      history: [],
      isPlaying: false,
      isBuffering: false,
      playbackError: null,
      progress: 0,
      volume: DEFAULT_VOLUME,
      muted: false,
      shuffle: false,
      shuffleOrder: [],
      shuffleSeed: newShuffleSeed(),
      repeat: 'off',
      seekTarget: null,
      duckGain: 1,

      setTrack: (track) => {
        const prev = get().currentTrack;
        set((state) => {
          const inQueue = state.queue.some((t) => t.id === track.id);
          // Keep the shuffle bag covering the new track so it's accounted for.
          const shuffleOrder =
            state.shuffle && !state.shuffleOrder.includes(track.id)
              ? [...state.shuffleOrder, track.id]
              : state.shuffleOrder;
          return {
            currentTrack: track,
            isPlaying: true,
            isBuffering: true,
            playbackError: null,
            progress: 0,
            // Ensure the new track lives in the queue so the queue drawer
            // reflects what's actually playing. If it's already there we
            // leave order intact.
            queue: inQueue ? state.queue : [...state.queue, track],
            shuffleOrder,
            history: prev && prev.id !== track.id ? [...state.history, prev].slice(-50) : state.history,
          };
        });
      },

      setQueue: (tracks) =>
        set((state) => {
          if (!state.shuffle) return { queue: tracks };
          // Rebuild the shuffle bag for the new queue, keeping whatever's
          // playing at the front so it isn't interrupted.
          const seed = newShuffleSeed();
          return {
            queue: tracks,
            shuffleSeed: seed,
            shuffleOrder: buildShuffleOrder(
              tracks.map((t) => t.id),
              seed,
              state.currentTrack?.id ?? null,
            ),
          };
        }),

      addToQueue: (track) =>
        set((state) => {
          if (state.queue.some((t) => t.id === track.id)) return state;
          // Keep the new track in the bag so shuffle still reaches it.
          const shuffleOrder = state.shuffle
            ? [...state.shuffleOrder, track.id]
            : state.shuffleOrder;
          return { queue: [...state.queue, track], shuffleOrder };
        }),

      removeFromQueue: (id) =>
        set((state) => ({
          queue: state.queue.filter((t) => t.id !== id),
          shuffleOrder: state.shuffleOrder.filter((sid) => sid !== id),
        })),

      reorderQueue: (from, to) =>
        set((state) => {
          const next = [...state.queue];
          const [moved] = next.splice(from, 1);
          if (!moved) return state;
          next.splice(to, 0, moved);
          return { queue: next };
        }),

      clearQueue: () => set({ queue: [] }),

      togglePlay: () => set((state) => ({
        isPlaying: !state.isPlaying,
        playbackError: state.isPlaying ? state.playbackError : null,
      })),
      setPlaying: (isPlaying) => set({ isPlaying }),
      setBuffering: (isBuffering) => set({ isBuffering }),
      setPlaybackError: (message) => set({ playbackError: message, isBuffering: false }),
      setProgress: (progress) => set({ progress }),
      setVolume: (volume) => set((state) => applyVolume(state, volume)),
      setMuted: (muted) => set((state) => (muted === state.muted ? state : toggleMuted(state))),
      toggleMute: () => set((state) => toggleMuted(state)),
      setDuckGain: (g) => set({ duckGain: Math.max(0, Math.min(1, g)) }),
      seekTo: (fraction) => set({ seekTarget: Math.max(0, Math.min(1, fraction)) }),

      next: () => {
        const { currentTrack, queue, repeat, shuffle, history } = get();
        if (!currentTrack || queue.length === 0) return;

        // repeat one → restart current
        if (repeat === 'one') {
          set({ progress: 0, isPlaying: true, isBuffering: true, playbackError: null });
          return;
        }

        const index = queue.findIndex((t) => t.id === currentTrack.id);

        if (shuffle) {
          const { shuffleOrder, shuffleSeed } = get();
          // Ensure we have a bag (e.g. shuffle persisted on across reload).
          let order = shuffleOrder.length ? shuffleOrder : buildShuffleOrder(
            queue.map((t) => t.id), shuffleSeed, currentTrack.id,
          );
          let nextId = nextInShuffle(order, currentTrack.id);
          if (nextId === null) {
            // Bag exhausted — every track played once.
            if (repeat !== 'all') { set({ isPlaying: false, progress: 0 }); return; }
            // Reshuffle a fresh cycle for repeat-all (new seed), current first.
            const seed = newShuffleSeed();
            order = buildShuffleOrder(queue.map((t) => t.id), seed, currentTrack.id);
            nextId = nextInShuffle(order, currentTrack.id);
            if (nextId === null) { set({ isPlaying: false, progress: 0 }); return; }
            set({ shuffleSeed: seed });
          }
          const pick = queue.find((t) => t.id === nextId);
          if (!pick) { set({ isPlaying: false, progress: 0 }); return; }
          set({
            currentTrack: pick,
            shuffleOrder: order,
            progress: 0,
            isPlaying: true,
            isBuffering: true,
            playbackError: null,
            history: [...history, currentTrack].slice(-50),
          });
          return;
        }

        let nextTrack: Track | undefined = queue[index + 1];
        if (!nextTrack) {
          if (repeat === 'all') nextTrack = queue[0];
          else {
            set({ isPlaying: false, progress: 0 });
            return;
          }
        }
        set({
          currentTrack: nextTrack,
          progress: 0,
          isPlaying: true,
          isBuffering: true,
          playbackError: null,
          history: [...history, currentTrack].slice(-50),
        });
      },

      prev: () => {
        const { currentTrack, queue, history, progress } = get();
        if (!currentTrack) return;

        // If >3s into track, restart instead of going back
        if (progress > 3) {
          set({ progress: 0 });
          return;
        }

        // Pop from history first
        if (history.length > 0) {
          const prevTrack = history[history.length - 1];
          set((state) => ({
            currentTrack: prevTrack,
            history: state.history.slice(0, -1),
            progress: 0,
            isPlaying: true,
            isBuffering: true,
            playbackError: null,
          }));
          return;
        }

        // Fallback to queue index
        const index = queue.findIndex((t) => t.id === currentTrack.id);
        const prevTrack = queue[index - 1] || queue[queue.length - 1];
        if (prevTrack) set({ currentTrack: prevTrack, progress: 0, isPlaying: true, isBuffering: true, playbackError: null });
      },

      toggleShuffle: () =>
        set((state) => {
          const shuffle = !state.shuffle;
          if (!shuffle) return { shuffle, shuffleOrder: [] };
          // Turning shuffle ON — build a fresh bag from the current queue,
          // keeping the playing track at the front.
          const seed = newShuffleSeed();
          return {
            shuffle,
            shuffleSeed: seed,
            shuffleOrder: buildShuffleOrder(
              state.queue.map((t) => t.id),
              seed,
              state.currentTrack?.id ?? null,
            ),
          };
        }),
      setRepeat: (mode) => set({ repeat: mode }),
      cycleRepeat: () =>
        set((state) => ({
          repeat: state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off',
        })),
    }),
    {
      name: 'antigravity-player',
      // v1 added `muted`. v0 stored a mute as `volume: 0`.
      version: 1,
      migrate: (persisted) => ({
        ...(persisted as object),
        ...migratePersistedVolume(persisted),
      }) as unknown as PlayerState,
      storage: createJSONStorage(() => (typeof window !== 'undefined' ? playerStorage() : serverStorage)),
      // Don't persist transient playback state. `progress` is kept on purpose:
      // it belongs to `currentTrack` (every track change resets it), and a
      // reload or a full-page Back (dashboard → share page → Back) mounts a
      // fresh SimpleAudioEngine that resumes from it instead of 0:00.
      // `isPlaying` stays out, so nothing starts on its own after a load.
      partialize: (state) => ({
        progress: state.progress,
        volume: state.volume,
        muted: state.muted,
        shuffle: state.shuffle,
        shuffleOrder: state.shuffleOrder,
        shuffleSeed: state.shuffleSeed,
        repeat: state.repeat,
        queue: state.queue,
        currentTrack: state.currentTrack,
      }),
    }
  )
);
