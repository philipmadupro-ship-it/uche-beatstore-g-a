// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useSessionContext } from '@/hooks/useSessionContext';
import { MOBILE_COLUMN_IDS, resolveColumns } from '@/lib/library/columns';
import { TrackGridCard } from './TrackGridCard';
import type { Track } from '@/lib/types';

function renderCard(track: Track, ids?: string[], compact = false) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <TrackGridCard compact={compact} track={track} columns={resolveColumns(ids)} />
    </QueryClientProvider>,
  );
}

const baseTrack: Track = {
  id: 't1',
  user_id: 'u1',
  title: 'Night Shift',
  type: 'beat',
  audio_url: 'https://example.com/a.mp3',
  duration_seconds: 120,
  bpm: 140,
  key: 'F',
  scale: 'minor',
  stems_status: 'none',
  created_at: '2026-01-01T00:00:00.000Z',
};

const setSession = (bpm: number | null, key: 'F' | 'G#' | null, scale: 'major' | 'minor' | null) =>
  useSessionContext.setState({ bpm, key, scale, matchTolerance: 2, previewInSession: false });

describe('TrackGridCard session fit markers', () => {
  beforeEach(() => setSession(null, null, null));

  it('shows no session-fit marker when no session is set', () => {
    const { container } = renderCard(baseTrack);
    expect(container.querySelector('[aria-label*="session" i]')).toBe(null);
  });

  it('shows a session-fit marker once a matching session is set', () => {
    setSession(140, 'F', 'minor');
    const { container } = renderCard(baseTrack);
    expect(container.querySelector('[aria-label="Same key as your session"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Same tempo as your session"]')).toBeTruthy();
  });
});

it('renders chosen grid fields in order and omits hidden metadata', () => {
  const { container } = renderCard(baseTrack, ['title', 'key', 'bpm']);
  expect(container.textContent).toContain('Key FmBPM 140');
  expect(container.textContent).not.toContain('2:00');
  expect(container.querySelector('[aria-label^="Rate "]')).toBeNull();
});

it('keeps only essential metadata on compact cards by default', () => {
  const { container } = renderCard({ ...baseTrack, description: 'Muted piano', rating: 5 }, MOBILE_COLUMN_IDS, true);
  expect(container.textContent).toBe('Night Shift140 BPMFm2:00');
  expect(container.querySelector('[aria-label^="Rate "]')).toBeNull();
});

it('renders custom phone columns without displaying descriptions', () => {
  const { container } = renderCard({ ...baseTrack, description: 'Muted piano', rating: 5 }, ['key', 'rating'], true);
  expect(container.textContent).toBe('Night ShiftFmRating 5');
});

it('uses key and tempo chips instead of a description or price on the default grid', () => {
  const { container } = renderCard({ ...baseTrack, description: 'Muted piano', store_listed: true, lease_price_usd: 30 });
  expect(Array.from(container.querySelectorAll('.track-fact'), el => el.textContent)).toEqual(['BPM 140', 'Key Fm']);
  expect(container.textContent).not.toContain('Muted piano');
  expect(container.textContent).not.toContain('$30');
});
