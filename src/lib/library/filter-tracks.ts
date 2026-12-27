/**
 * The Library's shared filter predicate — one rule for "does this track pass
 * the Filters menu", used by BOTH views.
 *
 * All tracks and the Browse rows used to carry their own copy. The rows' copy
 * only knew genre, state and type, so a BPM, key, scale, rating, stage or
 * offline filter narrowed All tracks but left every Browse row untouched — the
 * Filters button read "1" over rows that had not moved. One predicate means the
 * two views cannot disagree about what a filter means.
 *
 * Pure by design (CLAUDE.md: logic inside the component gets silently
 * reverted).
 */

import type { LibraryFilters } from '@/components/library/FilterBar';
import { matchesRating } from '@/lib/library/rating-filter';
import { triageStage, type TriageTrack } from '@/lib/library/triage';
import { matchesTagFilter, libraryGenre } from '@/lib/library/tag-filter';

export interface FilterableTrack extends TriageTrack {
  id: string;
  title?: string;
  created_at?: string | null;
  type?: string | null;
  scale?: string | null;
  status?: string | null;
  rating?: number | null;
}

export interface FilterContext {
  /** Ids cached for offline play (the `offlineOnly` facet). */
  cachedIds: ReadonlySet<string>;
  /** The producer has a default price, so a beat with none of its own is still sellable. */
  hasDefaultPrice: boolean;
  playsByTrack?: Readonly<Record<string, number>>;
}

export function matchesLibraryFilters(
  t: FilterableTrack,
  filters: LibraryFilters,
  ctx: FilterContext,
): boolean {
  if (filters.addedFrom || filters.addedTo) {
    const added = new Date(t.created_at ?? '');
    if (!Number.isFinite(added.getTime())) return false;
    const day = [added.getFullYear(), String(added.getMonth() + 1).padStart(2, '0'), String(added.getDate()).padStart(2, '0')].join('-');
    if (filters.addedFrom && day < filters.addedFrom) return false;
    if (filters.addedTo && day > filters.addedTo) return false;
  }
  const plays = ctx.playsByTrack?.[t.id] ?? 0;
  if (filters.playsMin != null && plays < filters.playsMin) return false;
  if (filters.playsMax != null && plays > filters.playsMax) return false;
  if (filters.offlineOnly && !ctx.cachedIds.has(t.id)) return false;
  if (filters.types.size > 0 && !(t.type && filters.types.has(t.type as never))) return false;
  if (filters.bpmMin != null && (t.bpm == null || t.bpm < filters.bpmMin)) return false;
  if (filters.bpmMax != null && (t.bpm == null || t.bpm > filters.bpmMax)) return false;
  if (filters.keys.size > 0 && (!t.key || !filters.keys.has(t.key))) return false;
  if (filters.scale !== 'all' && t.scale !== filters.scale) return false;
  if (filters.statuses.size > 0 && (!t.status || !filters.statuses.has(t.status))) return false;
  if (!matchesRating(t.rating, filters.rating, filters.ratingMatch)) return false;
  // Pipeline stage — derived from the row, so it needs no extra fetch.
  if (filters.triage.size > 0 && !filters.triage.has(triageStage(t, { hasDefaultPrice: ctx.hasDefaultPrice }))) {
    return false;
  }
  // Genre — track_tags come down from the API rich select.
  if (filters.genres.size > 0) {
    const has = (t.track_tags ?? []).some(
      (tt) => {
        const genre = libraryGenre(tt);
        return genre != null && (filters.genres.has(genre) || filters.genres.has(tt.tag));
      },
    );
    if (!has) return false;
  }
  // Every other tag (status, mood, instruments, the producer's own) — by name,
  // not category: see lib/library/tag-filter.
  if (!matchesTagFilter(t.track_tags, filters.tags)) return false;
  return true;
}

/** The caller normalizes the query once per search, outside the track loop. */
export function matchesLibrarySearch(t: FilterableTrack, query: string): boolean {
  if (!query) return true;
  const key = t.key ?? '';
  const fields = [t.title, key, t.scale, t.bpm, ...(t.track_tags ?? []).map(tag => tag.tag)];
  if (t.scale === 'minor' && key) fields.push(key + 'm');
  return fields.join(' ').toLowerCase().includes(query);
}
