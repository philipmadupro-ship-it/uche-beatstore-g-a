// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { usePlayer } from '@/hooks/usePlayer';
import type { Track } from '@/lib/types';
import { QueueDrawer } from './QueueDrawer';

vi.mock('@/components/ui/ArtworkFallback', () => ({ ArtworkFallback: () => null }));

const tracks: Track[] = Array.from({ length: 600 }, (_, i) => ({
  id: String(i + 1), title: `Track ${i + 1}`, type: 'beat', user_id: 'test',
  audio_url: '/test.mp3', bpm: 120, duration_seconds: 110, stems_status: 'none',
  created_at: '2026-01-01',
}));

describe('Play queue with 600 songs', () => {
  beforeEach(() => {
    usePlayer.setState({ queue: tracks, currentTrack: tracks[0], history: [], isPlaying: true });
    render(<QueueDrawer onClose={() => {}} />);
  });
  afterEach(() => {
    cleanup();
    usePlayer.setState(usePlayer.getInitialState());
  });

  it('mounts only a page of upcoming rows and jumps to the last track', () => {
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(8);
    fireEvent.click(screen.getByLabelText('Next queue page'));
    expect(screen.getByText('Track 10')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Queue page'), { target: { value: '74' } });
    fireEvent.click(screen.getByLabelText('Play Track 600'));
    expect(usePlayer.getState().currentTrack?.id).toBe('600');
    expect(screen.getByText('Nothing else queued.')).toBeTruthy();
  });

  it('uses the original queue indices for filtered drag, drop and removal', () => {
    const search = screen.getByLabelText('Search upcoming tracks');
    fireEvent.change(search, { target: { value: 'track 59' } });
    const target = screen.getByText('Track 590').closest('[draggable]')!;
    fireEvent.dragStart(screen.getByText('Track 59').closest('[draggable]')!);
    fireEvent.dragOver(target);
    fireEvent.drop(target);
    expect(usePlayer.getState().queue[589].id).toBe('59');
    fireEvent.click(screen.getByLabelText('Remove Track 590 from queue'));
    expect(usePlayer.getState().queue.some(track => track.id === '590')).toBe(false);
    expect(usePlayer.getState().currentTrack?.id).toBe('1');
    fireEvent.change(search, { target: { value: 'not a song' } });
    expect(screen.getByText('No matching tracks.')).toBeTruthy();
  });
});
