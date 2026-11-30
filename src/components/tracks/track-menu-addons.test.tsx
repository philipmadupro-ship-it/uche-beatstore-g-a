// @vitest-environment jsdom

/**
 * The "Add-ons" group of a library row's ⋯ menu. What it lists comes from the
 * add-on manifests (lib/addons/track-actions); TrackCard only renders it, so
 * these check the rendering, the grouping, the keyboard accelerator, and that
 * a row without add-ons wired shows no empty group.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TrackCard } from './TrackCard';
import { ADDONS } from '@/lib/addons/registry';
import { trackActionsFor } from '@/lib/addons/track-actions';
import type { Track } from '@/lib/types';

const ID = '0b2a3c4d-1111-4222-8333-444455556666';
const track: Track = {
  id: ID, user_id: 'u', title: 'Night Shift', type: 'beat', audio_url: 'https://example.com/a.mp3',
  duration_seconds: 120, bpm: 140, key: 'F', scale: 'minor', stems_status: 'none', created_at: '2026-01-01T00:00:00.000Z',
};

const wrap = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, json: async () => ({}) } as Response)));
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: false, media: q, onchange: null, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const actions = trackActionsFor(ADDONS, new Set(['u2c-studio']));

describe('row menu — Add-ons group', () => {
  it('lists Make video and Open in U2C Studio under an Add-ons heading, and navigates with the row track', () => {
    const onAddonAction = vi.fn();
    wrap(<TrackCard track={track} index={1} onClickDetails={() => {}} addonActions={actions} onAddonAction={onAddonAction} />);
    fireEvent.click(screen.getByRole('button', { name: 'Track actions' }));
    expect(screen.getByText('Add-ons')).toBeTruthy();
    const labels = screen.getAllByRole('menuitem').map((el) => el.textContent ?? '');
    expect(labels.some((l) => l.startsWith('Make video'))).toBe(true);
    expect(labels.some((l) => l.startsWith('Open in U2C Studio'))).toBe(true);
    fireEvent.click(screen.getByRole('menuitem', { name: /Open in U2C Studio/ }));
    expect(onAddonAction).toHaveBeenCalledWith(`/addons/u2c-studio?track=${ID}`);
  });

  it('V is still the accelerator for Make video', () => {
    const onAddonAction = vi.fn();
    wrap(<TrackCard track={track} index={1} onClickDetails={() => {}} addonActions={actions} onAddonAction={onAddonAction} />);
    fireEvent.click(screen.getByRole('button', { name: 'Track actions' }));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'v' });
    expect(onAddonAction).toHaveBeenCalledWith(`/visualizer/${ID}`);
  });

  it('shows no empty group when nothing is installed or the caller does not wire add-ons', () => {
    wrap(<TrackCard track={track} index={1} onClickDetails={() => {}} addonActions={[]} onAddonAction={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Track actions' }));
    expect(screen.queryByText('Add-ons')).toBeNull();
    cleanup();
    wrap(<TrackCard track={track} index={1} onClickDetails={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Track actions' }));
    expect(screen.queryByText('Add-ons')).toBeNull();
    expect(screen.queryByRole('menuitem', { name: /Make video/ })).toBeNull();
  });
});
