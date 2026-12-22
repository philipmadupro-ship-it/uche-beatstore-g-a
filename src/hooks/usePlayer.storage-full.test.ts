// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '@/lib/types';
import { usePlayer } from './usePlayer';

const track = (id: string) => ({ id, title: id, type: 'beat', created_at: '2026-01-01T00:00:00Z' }) as Track;

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('usePlayer when browser storage is full', () => {
  // Every play handler calls setQueue() then setTrack(). zustand's persist writes to
  // localStorage inside each set, so a throwing write in setQueue meant setTrack never
  // ran: the click did nothing, with no message.
  it('still starts the clicked track', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });

    const queue = [track('a'), track('b')];
    const play = () => {
      usePlayer.getState().setQueue(queue);
      usePlayer.getState().setTrack(queue[1]);
    };

    expect(play).not.toThrow();
    expect(usePlayer.getState().currentTrack?.id).toBe('b');
    expect(usePlayer.getState().isPlaying).toBe(true);
  });

  it('saves as usual when there is room', () => {
    usePlayer.getState().setQueue([track('c')]);
    expect(localStorage.getItem('antigravity-player')).toContain('"id":"c"');
  });
});
