import { describe, expect, it } from 'vitest';
import type { LibraryFilters } from '@/components/library/FilterBar';
import { matchesLibraryFilters, matchesLibrarySearch, type FilterableTrack } from './filter-tracks';

const none = (): LibraryFilters => ({
  types: new Set(), offlineOnly: false, genres: new Set(), tags: new Set(), statuses: new Set(), triage: new Set(),
  bpmMin: null, bpmMax: null, keys: new Set(), scale: 'all', rating: null, ratingMatch: 'atLeast',
});
const ctx = { cachedIds: new Set<string>(['cached']), hasDefaultPrice: true };
const track = (over: Partial<FilterableTrack> = {}): FilterableTrack => ({
  id: 't', type: 'beat', bpm: 140, key: 'F', scale: 'minor', status: 'finished', rating: 4,
  cover_url: 'x', store_listed: false, track_tags: [{ tag: 'Trap', category: 'genre' }], ...over,
});
const pass = (f: Partial<LibraryFilters>, t = track()) => matchesLibraryFilters(t, { ...none(), ...f }, ctx);

describe('matchesLibraryFilters', () => {
  it('no filters passes everything', () => expect(pass({})).toBe(true));

  it('types: any of the selected', () => {
    expect(pass({ types: new Set(['beat', 'song']) })).toBe(true);
    expect(pass({ types: new Set(['remix']) })).toBe(false);
    expect(pass({ types: new Set(['beat']) }, track({ type: null }))).toBe(false);
  });

  // The regression this module exists for: the Browse rows used to ignore all of these.
  it('bpm range, key, scale, rating, stage and offline each narrow', () => {
    expect(pass({ bpmMin: 150 })).toBe(false);
    expect(pass({ bpmMax: 130 })).toBe(false);
    expect(pass({ bpmMin: 120, bpmMax: 150 })).toBe(true);
    expect(pass({ bpmMin: 100 }, track({ bpm: null }))).toBe(false);
    expect(pass({ keys: new Set(['G']) })).toBe(false);
    expect(pass({ keys: new Set(['F']) })).toBe(true);
    expect(pass({ scale: 'major' })).toBe(false);
    expect(pass({ scale: 'minor' })).toBe(true);
    expect(pass({ rating: 5 })).toBe(false);
    expect(pass({ rating: 4 })).toBe(true);
    expect(pass({ rating: 4, ratingMatch: 'exact' }, track({ rating: 5 }))).toBe(false);
    expect(pass({ triage: new Set(['listed']) })).toBe(false);
    expect(pass({ triage: new Set(['listed']) }, track({ store_listed: true }))).toBe(true);
    expect(pass({ offlineOnly: true })).toBe(false);
    expect(pass({ offlineOnly: true }, track({ id: 'cached' }))).toBe(true);
  });

  it('finds R&B saved by the bulk tagger without pulling in mood labels', () => {
    const genres = new Set(['R&B']);
    expect(pass({ genres }, track({ track_tags: [{ tag: 'r&b', category: 'custom' }] }))).toBe(true);
    expect(pass({ genres }, track({ track_tags: [{ tag: 'R&B', category: 'mood' }] }))).toBe(false);
  });

  it('statuses and genres', () => {
    expect(pass({ statuses: new Set(['maq']) })).toBe(false);
    expect(pass({ statuses: new Set(['finished', 'maq']) })).toBe(true);
    expect(pass({ statuses: new Set(['maq']) }, track({ status: null }))).toBe(false);
    expect(pass({ genres: new Set(['Drill']) })).toBe(false);
    expect(pass({ genres: new Set(['Drill', 'Trap']) })).toBe(true);
    // A mood tag named like a genre is not a genre.
    expect(pass({ genres: new Set(['Dark']) }, track({ track_tags: [{ tag: 'Dark', category: 'mood' }] }))).toBe(false);
  });

  it('tags: finds any tag category by name, not just genre', () => {
    const tagged = track({ track_tags: [{ tag: 'ready to send', category: 'custom' }, { tag: 'Dark', category: 'mood' }] });
    expect(pass({ tags: new Set(['Ready to send']) }, tagged)).toBe(true);
    expect(pass({ tags: new Set(['Ready to send']) })).toBe(false);
    expect(pass({ tags: new Set(['Dark', 'Ready to send']) }, tagged)).toBe(true);
    expect(pass({ tags: new Set(['Dark', 'Needs mix']) }, tagged)).toBe(false);
    // Genre and tags combine (all of the facets).
    expect(pass({ genres: new Set(['Trap']), tags: new Set(['Dark']) }, track({ track_tags: [{ tag: 'Trap', category: 'genre' }, { tag: 'Dark', category: 'mood' }] }))).toBe(true);
    expect(pass({ genres: new Set(['Drill']), tags: new Set(['Dark']) }, tagged)).toBe(false);
  });

  it('a track with no default price reads as needs_price (stage filter uses the context)', () => {
    const bare = track({ lease_price_usd: null, exclusive_price_usd: null });
    const f = { ...none(), triage: new Set(['needs_price' as const]) };
    expect(matchesLibraryFilters(bare, f, { ...ctx, hasDefaultPrice: false })).toBe(true);
    expect(matchesLibraryFilters(bare, f, { ...ctx, hasDefaultPrice: true })).toBe(false);
  });
});

describe('shared Library matches', () => {
  it('does not classify a missing scale as major', () => {
    expect(pass({ scale: 'major' }, track({ scale: null }))).toBe(false);
    expect(pass({ scale: 'major' }, track({ scale: 'major' }))).toBe(true);
  });

  it('searches title, key, minor shorthand, tempo and inline tags', () => {
    const t = track({ title: 'Blue Noon' });
    for (const q of ['', 'blue', 'f minor', 'fm', '140', 'trap']) {
      expect(matchesLibrarySearch(t, q)).toBe(true);
    }
    expect(matchesLibrarySearch(t, 'drill')).toBe(false);
    expect(matchesLibrarySearch(track({ scale: 'major' }), 'fm')).toBe(false);
  });
});
