// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useLibraryColumns } from '@/hooks/useLibraryColumns';
import { StoreListView } from './StoreListView';
import type { StoreTrack } from './types';

vi.mock('@/components/ui/ArtworkFallback', () => ({ ArtworkFallback: () => null }));

const track: StoreTrack = {
  id: 'beat-1',
  user_id: 'producer-1',
  title: 'Midnight',
  type: 'beat',
  audio_url: '',
  duration_seconds: 75,
  bpm: 140,
  stems_status: 'none',
  created_at: '2026-01-01',
};

function renderList() {
  const onPlay = vi.fn();
  const onPreview = vi.fn();
  const onAddLease = vi.fn();
  const result = render(
    <StoreListView
      tracks={[track]}
      accentColor="#ff7700"
      currentTrackId={null}
      isPlaying={false}
      priceFor={(_, kind) => kind === 'lease' ? 30 : 100}
      onPlay={onPlay}
      onPreview={onPreview}
      onAddLease={onAddLease}
      onAddExclusive={vi.fn()}
      onFreeDownload={vi.fn()}
      isWishlisted={() => false}
      onToggleWishlist={vi.fn()}
    />,
  );
  return { ...result, onPlay, onPreview, onAddLease };
}

afterEach(() => {
  cleanup();
  useLibraryColumns.getState().reset();
  useLibraryColumns.persist.clearStorage();
});

it('reads and updates the shared desktop Library row height', () => {
  act(() => useLibraryColumns.getState().setRowHeight(60));
  const { container } = renderList();
  const density = screen.getByRole<HTMLSelectElement>('combobox', { name: 'List row height' });
  const list = container.querySelector('.vault-list');

  expect(density.value).toBe('60');
  expect(list?.getAttribute('data-row-height')).toBe('60');

  fireEvent.change(density, { target: { value: '68' } });

  expect(useLibraryColumns.getState().rowHeight).toBe(68);
  expect(list?.getAttribute('data-row-height')).toBe('68');
  expect(JSON.parse(localStorage.getItem('antigravity-library-columns')!).state.rowHeight).toBe(68);
});

it('keeps cover playback and checkout actions separate from opening the beat', () => {
  const { onPlay, onPreview, onAddLease } = renderList();

  const cover = screen.getByRole('button', { name: 'Play Midnight' });
  fireEvent.keyDown(cover, { key: 'Enter' });
  fireEvent.click(cover);
  fireEvent.click(screen.getByRole('button', { name: /^Lease\s*\$30$/ }));

  expect(onPlay).toHaveBeenCalledWith(track);
  expect(onAddLease).toHaveBeenCalledWith(track);
  expect(onPreview).not.toHaveBeenCalled();

  fireEvent.keyDown(cover.closest('li')!, { key: 'Enter' });

  expect(onPreview).toHaveBeenCalledWith(track);
});
