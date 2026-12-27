'use client';

import { ChevronDown, X, Check } from '@/lib/ui/silverline';
import type { RatingMatch } from '@/lib/library/rating-filter';
import { TAG_TAXONOMY } from '@/lib/types/tags';
import { TAG_FACET_GROUPS, TAG_FACET_GROUP_LABELS, type TagFacetOptions } from '@/lib/library/tag-filter';
import { TRIAGE_STAGE_LABELS, TRIAGE_STAGE_ORDER, type TriageStage } from '@/lib/library/triage';
import { Popover } from '@/components/ui/Popover';
import { cn } from '@/lib/utils';

const CHROMATIC_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#', 'F'];

// Status options including MAQ — ordered by workflow stage
const STATUS_OPTIONS: { value: string; label: string; color: string }[] = [
  { value: 'maq',        label: 'MAQ',      color: 'bg-[#222222] text-[#e0e0e0] border-[#505050]/40' },
  { value: 'needs_work', label: 'WIP',      color: 'bg-[#191919] text-white border-[#555555]'   },
  { value: 'finished',   label: 'Finished', color: 'bg-[#282828] text-[#ffffff] border-[#777777]'   },
  { value: 'archived',   label: 'Archived', color: 'bg-[#101010] text-white/60 border-white/10'    },
];

export type LibraryTrackType = 'beat' | 'instrumental' | 'song' | 'remix' | 'loop' | 'topline';

export const LIBRARY_TRACK_TYPES: readonly LibraryTrackType[] = ['beat', 'instrumental', 'song', 'remix', 'loop', 'topline'];

export interface LibraryFilters {
  /** Track types to show (any match qualifies; empty = every type). Folded in
   *  from the standalone pill row so every facet that narrows the list lives in
   *  one control. A set, not a single value, because a Browse row may span
   *  several types and See all has to be able to say so. */
  types: Set<LibraryTrackType>;
  /** Cached-for-offline only. Was a sixth pill sitting beside the types even
   *  though it is a different axis entirely. */
  offlineOnly: boolean;
  // Genre chips (first-class)
  genres: Set<string>;
  /** Every other tag — status ("Ready to send"), mood, instruments and the
   *  producer's own. Any of a group, all of the groups: see lib/library/tag-filter. */
  tags: Set<string>;
  // State chips (first-class)
  statuses: Set<string>;
  /**
   * Pipeline stage — derived, not stored. Answers "what haven't I finished
   * yet", which is the question that replaces "find a beat" once the vault
   * outgrows what the producer can hold in their head. See lib/library/triage.
   */
  triage: Set<TriageStage>;
  // Inclusive local calendar dates, matching the Date added column.
  addedFrom?: string;
  addedTo?: string;
  playsMin?: number;
  playsMax?: number;
  // Advanced
  bpmMin: number | null;
  bpmMax: number | null;
  keys: Set<string>;
  scale: 'all' | 'major' | 'minor';
  rating: number | null;
  /** How `rating` matches — see lib/library/rating-filter. */
  ratingMatch: RatingMatch;
}

export const DEFAULT_FILTERS: LibraryFilters = {
  types: new Set(),
  offlineOnly: false,
  genres: new Set(),
  tags: new Set(),
  statuses: new Set(),
  triage: new Set(),
  bpmMin: null,
  bpmMax: null,
  keys: new Set(),
  scale: 'all',
  rating: null,
  ratingMatch: 'atLeast',
};

export function hasActiveFilters(f: LibraryFilters): boolean {
  return (
    f.types.size > 0 ||
    f.offlineOnly ||
    f.genres.size > 0 ||
    f.tags.size > 0 ||
    f.statuses.size > 0 ||
    f.triage.size > 0 ||
    !!f.addedFrom || !!f.addedTo ||
    f.playsMin != null || f.playsMax != null ||
    f.bpmMin != null ||
    f.bpmMax != null ||
    f.keys.size > 0 ||
    f.scale !== 'all' ||
    f.rating != null
  );
}

export function activeFilterCount(f: LibraryFilters): number {
  return [
    f.types.size > 0,
    f.offlineOnly,
    f.genres.size > 0,
    f.tags.size > 0,
    f.statuses.size > 0,
    f.triage.size > 0,
    !!f.addedFrom || !!f.addedTo,
    f.playsMin != null || f.playsMax != null,
    f.bpmMin != null || f.bpmMax != null,
    f.keys.size > 0,
    f.scale !== 'all',
    f.rating != null,
  ].filter(Boolean).length;
}

/** Serialize filters to a plain JSON object (Sets → arrays) for storage. */
export function serializeFilters(f: LibraryFilters): Record<string, unknown> {
  return {
    types: Array.from(f.types),
    offlineOnly: f.offlineOnly,
    genres: Array.from(f.genres),
    tags: Array.from(f.tags),
    statuses: Array.from(f.statuses),
    triage: Array.from(f.triage),
    addedFrom: f.addedFrom,
    addedTo: f.addedTo,
    playsMin: f.playsMin,
    playsMax: f.playsMax,
    bpmMin: f.bpmMin,
    bpmMax: f.bpmMax,
    keys: Array.from(f.keys),
    scale: f.scale,
    rating: f.rating,
    ratingMatch: f.ratingMatch,
  };
}

type SerializedLibraryFilters = {
  /** Legacy single-select value (`'all'` or one type) — still read, never written. */
  type?: unknown;
  types?: unknown;
  offlineOnly?: unknown;
  genres?: unknown;
  tags?: unknown;
  statuses?: unknown;
  triage?: unknown;
  addedFrom?: unknown;
  addedTo?: unknown;
  playsMin?: unknown;
  playsMax?: unknown;
  bpmMin?: unknown;
  bpmMax?: unknown;
  keys?: unknown;
  scale?: unknown;
  rating?: unknown;
  ratingMatch?: unknown;
};

function dateValue(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : undefined;
}

function playCount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

/** Rehydrate filters from a stored JSON object (arrays → Sets). */
export function deserializeFilters(raw: unknown): LibraryFilters {
  const r = (raw && typeof raw === 'object' ? raw : {}) as SerializedLibraryFilters;
  // Smart playlists saved before this became a set carry `type: 'beat'` (or
  // 'all'); fold that in so they keep narrowing to what they always did.
  const types = new Set<LibraryTrackType>(
    [...(Array.isArray(r.types) ? r.types : []), r.type].filter(
      (t): t is LibraryTrackType => LIBRARY_TRACK_TYPES.includes(t as LibraryTrackType),
    ),
  );
  return {
    types,
    offlineOnly: r.offlineOnly === true,
    genres: new Set<string>(Array.isArray(r.genres) ? r.genres : []),
    // Absent in views saved before the Tags facet existed — reads as none.
    tags: new Set<string>(
      (Array.isArray(r.tags) ? r.tags : []).filter((t): t is string => typeof t === 'string' && t.trim() !== ''),
    ),
    statuses: new Set<string>(Array.isArray(r.statuses) ? r.statuses : []),
    // Drop unknown stage names — a saved view from an older build (or a
    // hand-edited row) must not smuggle a value the filter can never match,
    // which would silently render an empty library.
    triage: new Set<TriageStage>(
      (Array.isArray(r.triage) ? r.triage : []).filter(
        (s): s is TriageStage => TRIAGE_STAGE_ORDER.includes(s as TriageStage),
      ),
    ),
    addedFrom: dateValue(r.addedFrom),
    addedTo: dateValue(r.addedTo),
    playsMin: playCount(r.playsMin),
    playsMax: playCount(r.playsMax),
    bpmMin: typeof r.bpmMin === 'number' ? r.bpmMin : null,
    bpmMax: typeof r.bpmMax === 'number' ? r.bpmMax : null,
    keys: new Set<string>(Array.isArray(r.keys) ? r.keys : []),
    scale: r.scale === 'major' || r.scale === 'minor' ? r.scale : 'all',
    rating: typeof r.rating === 'number' ? r.rating : null,
    ratingMatch: r.ratingMatch === 'exact' ? 'exact' : 'atLeast',
  };
}

interface FilterBarProps {
  filters: LibraryFilters;
  onChange: (f: LibraryFilters) => void;
  embedded?: boolean;
  /**
   * Per-stage counts for the Stage menu. Computed by the caller over the
   * loaded list (via `summarizeTriage`) so the menu can show how much work
   * sits behind each option before you pick it. Omit to render bare labels.
   */
  triageCounts?: Record<TriageStage, number> | null;
  /**
   * What the Tags menu offers, with per-tag counts over the loaded list
   * (`buildTagFacetOptions`). Omit and the menu still lists the whole taxonomy,
   * just without counts or the producer's own tags.
   */
  tagOptions?: TagFacetOptions | null;
  genreOptions?: string[];
  /**
   * Recipient mode, for the share pages: the same bar without the facets that
   * only mean something to the owner (State, Stage, Rating, Offline). Type,
   * Genre, Tags and the BPM / scale / key facets stay exactly as they are.
   */
  recipient?: boolean;
}

const TYPE_OPTIONS: Array<{ value: LibraryTrackType; label: string }> = [
  { value: 'beat', label: 'Beats' },
  { value: 'instrumental', label: 'Instrumentals' },
  { value: 'song', label: 'Songs' },
  { value: 'remix', label: 'Remixes' },
  { value: 'loop', label: 'Loops' },
  { value: 'topline', label: 'Toplines' },
];

export function FilterBar({ filters, onChange, embedded = false, triageCounts = null, tagOptions = null, genreOptions = [], recipient = false }: FilterBarProps) {
  const set = (partial: Partial<LibraryFilters>) => onChange({ ...filters, ...partial });

  const toggleIn = (key: 'genres' | 'tags' | 'statuses' | 'keys', value: string) => {
    const next = new Set(filters[key]);
    if (next.has(value)) next.delete(value); else next.add(value);
    set({ [key]: next } as Partial<LibraryFilters>);
  };
  const toggleGenre  = (g: string) => toggleIn('genres', g);
  const toggleTag    = (t: string) => toggleIn('tags', t);
  const toggleStatus = (v: string) => toggleIn('statuses', v);
  const toggleKey    = (k: string) => toggleIn('keys', k);
  const toggleTriage = (s: TriageStage) => {
    const next = new Set(filters.triage);
    if (next.has(s)) next.delete(s); else next.add(s);
    set({ triage: next });
  };

  const advancedCount = [
    filters.bpmMin != null || filters.bpmMax != null,
    filters.keys.size > 0,
    filters.scale !== 'all',
    !recipient && filters.rating != null,
  ].filter(Boolean).length;

  const typeLabelOf = (v: LibraryTrackType) => TYPE_OPTIONS.find((t) => t.value === v)?.label ?? v;
  const toggleType = (value: LibraryTrackType) => {
    const next = new Set(filters.types);
    if (next.has(value)) next.delete(value); else next.add(value);
    set({ types: next });
  };

  /* Each facet is a menu, not a permanently-open row of chips.
     The old bar stacked Type, Genre and State as three wrapping chip rows plus
     an Advanced disclosure — roughly 200px of chrome above the list, always,
     even when nothing was filtered. Everything below collapses to one line and
     opens on demand. */
  const facets = (
    <>
      <FacetMenu
        label="Type"
        value={filters.types.size === 1 ? typeLabelOf([...filters.types][0]) : null}
        count={filters.types.size > 1 ? filters.types.size : 0}
      >
        {() => (
          <MenuList>
            <MenuItem label="All" selected={filters.types.size === 0} onClick={() => set({ types: new Set() })} />
            {TYPE_OPTIONS.map(({ value, label }) => (
              <MenuItem key={value} label={label} selected={filters.types.has(value)} onClick={() => toggleType(value)} />
            ))}
          </MenuList>
        )}
      </FacetMenu>

      <FacetMenu label="Genre" count={filters.genres.size}>
        {() => (
          <MenuList>
            <MenuItem label="All genres" selected={filters.genres.size === 0} onClick={() => set({ genres: new Set() })} />
            {Array.from(new Set([...genreOptions, ...TAG_TAXONOMY.genre])).map((g) => (
              <MenuItem key={g} label={g} selected={filters.genres.has(g)} onClick={() => toggleGenre(g)} />
            ))}
          </MenuList>
        )}
      </FacetMenu>

      <FacetMenu label="Tags" count={filters.tags.size} width={248}>
        {() => (
          <div className="max-h-[min(60vh,360px)] overflow-y-auto p-1">
            {TAG_FACET_GROUPS.map((group) => {
              // Taxonomy groups always list; "Your tags" only when there are some.
              const options = tagOptions?.[group]
                ?? (group === 'custom' ? [] : TAG_TAXONOMY[group].map((tag) => ({ tag, count: -1 })));
              if (options.length === 0) return null;
              return (
                <div key={group} role="group" aria-label={TAG_FACET_GROUP_LABELS[group]}>
                  <p className="px-2.5 pb-1 pt-2 font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">
                    {TAG_FACET_GROUP_LABELS[group]}
                  </p>
                  {options.map(({ tag, count }) => (
                    <MenuItem
                      key={tag}
                      label={count >= 0 ? `${tag} · ${count}` : tag}
                      selected={[...filters.tags].some((s) => s.trim().toLowerCase() === tag.trim().toLowerCase())}
                      onClick={() => toggleTag(
                        // Toggle whichever spelling is already selected, so a
                        // saved lower-case tag and the taxonomy's capitalised
                        // one cannot both end up in the set.
                        [...filters.tags].find((s) => s.trim().toLowerCase() === tag.trim().toLowerCase()) ?? tag,
                      )}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </FacetMenu>

      {!recipient && <FacetMenu label="State" count={filters.statuses.size}>
        {() => (
          <MenuList>
            {STATUS_OPTIONS.map(({ value, label }) => (
              <MenuItem key={value} label={label} selected={filters.statuses.has(value)} onClick={() => toggleStatus(value)} />
            ))}
          </MenuList>
        )}
      </FacetMenu>}

      {!recipient && <FacetMenu label="Stage" count={filters.triage.size} width={200}>
        {() => (
          <MenuList>
            {TRIAGE_STAGE_ORDER.map((stage) => (
              <MenuItem
                key={stage}
                label={`${TRIAGE_STAGE_LABELS[stage]}${triageCounts ? ` · ${triageCounts[stage]}` : ''}`}
                selected={filters.triage.has(stage)}
                onClick={() => toggleTriage(stage)}
              />
            ))}
          </MenuList>
        )}
      </FacetMenu>}

      {!recipient && <FacetMenu label="Activity" width={276} count={
        Number(!!(filters.addedFrom || filters.addedTo)) + Number(filters.playsMin != null || filters.playsMax != null)
      }>
        {() => (
          <div className="space-y-3 p-3 [&_input]:min-w-0 [&_input]:rounded-md [&_input]:border [&_input]:border-white/15 [&_input]:bg-white/5 [&_input]:px-2 [&_input]:py-2 [&_input]:font-mono [&_input]:text-[11px] [&_input]:text-white">
            <fieldset>
              <legend className="mb-2 text-[10px] text-white/80">Date added</legend>
              <div className="grid grid-cols-[auto_1fr] items-center gap-2 text-[10px] text-white/65">
                <label htmlFor="added-from">From</label>
                <input id="added-from" aria-label="Added from" type="date" max={filters.addedTo}
                  value={filters.addedFrom ?? ''} onChange={(e) => set({ addedFrom: e.target.value || undefined })} />
                <label htmlFor="added-to">To</label>
                <input id="added-to" aria-label="Added through" type="date" min={filters.addedFrom}
                  value={filters.addedTo ?? ''} onChange={(e) => set({ addedTo: e.target.value || undefined })} />
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-[10px] text-white/80">Number of plays</legend>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={0} step={1} placeholder="Min" aria-label="Minimum plays"
                  value={filters.playsMin ?? ''} onChange={(e) => set({ playsMin: playCount(e.target.valueAsNumber) })} />
                <input type="number" min={0} step={1} placeholder="Max" aria-label="Maximum plays"
                  value={filters.playsMax ?? ''} onChange={(e) => set({ playsMax: playCount(e.target.valueAsNumber) })} />
              </div>
            </fieldset>
          </div>
        )}
      </FacetMenu>}

      <FacetMenu label="Advanced" count={advancedCount} width={288}>
        {() => (
          <div className="space-y-3 p-3">
            <div>
              <FacetLabel>BPM range</FacetLabel>
              <div className="flex items-center gap-2">
                <input
                  type="number" placeholder="Min" min={0} max={999} aria-label="Minimum BPM"
                  value={filters.bpmMin ?? ''}
                  onChange={(e) => set({ bpmMin: e.target.value ? Number(e.target.value) : null })}
                  className="w-full rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] tabular-nums text-white placeholder-white/30 focus:border-white/30 focus:outline-none"
                />
                <span className="shrink-0 text-[10px] text-white/30">–</span>
                <input
                  type="number" placeholder="Max" min={0} max={999} aria-label="Maximum BPM"
                  value={filters.bpmMax ?? ''}
                  onChange={(e) => set({ bpmMax: e.target.value ? Number(e.target.value) : null })}
                  className="w-full rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] tabular-nums text-white placeholder-white/30 focus:border-white/30 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <FacetLabel>Scale</FacetLabel>
              <div className="flex gap-1.5">
                {(['all', 'major', 'minor'] as const).map((sc) => (
                  <button
                    key={sc}
                    onClick={() => set({ scale: sc })}
                    aria-pressed={filters.scale === sc}
                    className={`rounded-md px-3 py-1.5 text-[11px] font-medium capitalize transition-colors ${
                      filters.scale === sc
                        ? 'border border-[#505050]/60 bg-[#222222] text-[#e0e0e0]'
                        : 'border border-white/10 bg-white/[0.04] text-white/60 hover:text-white/80'
                    }`}
                  >{sc === 'all' ? 'Any' : sc}</button>
                ))}
              </div>
            </div>

            {!recipient && (
            <div>
              <FacetLabel>Rating</FacetLabel>
              <div className="flex items-center gap-2">
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const lit = filters.rating != null && filters.rating > 0 && star <= filters.rating;
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() => set({ rating: filters.rating === star ? null : star })}
                        aria-label={`${filters.ratingMatch === 'exact' ? 'Exactly' : 'At least'} ${star} star${star === 1 ? '' : 's'}`}
                        aria-pressed={lit}
                        className={`grid size-7 place-items-center rounded-lg text-[14px] transition-colors ${
                          lit ? 'text-[#e0e0e0]' : 'text-white/30 hover:text-white/60'
                        }`}
                      >★</button>
                    );
                  })}
                </div>
                {/* Two-way segmented: "4★ and up" vs "exactly 4★". Unrated is
                    only meaningful as an exact match, so it lives beside it. */}
                <div role="group" aria-label="Rating match" className="flex rounded-lg border border-white/10 p-0.5">
                  {([['atLeast', '≥'], ['exact', '=']] as const).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={filters.ratingMatch === mode}
                      aria-label={mode === 'exact' ? 'Exact rating' : 'Rating or higher'}
                      onClick={() => set({
                        ratingMatch: mode,
                        rating: mode === 'atLeast' && filters.rating === 0 ? null : filters.rating,
                      })}
                      className={`h-6 min-w-6 rounded-md px-1.5 font-mono text-[11px] transition-colors ${
                        filters.ratingMatch === mode ? 'bg-white/[0.14] text-white/90' : 'text-white/40 hover:text-white/70'
                      }`}
                    >{label}</button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-pressed={filters.rating === 0}
                  onClick={() => set(filters.rating === 0 ? { rating: null } : { rating: 0, ratingMatch: 'exact' })}
                  className={`h-7 rounded-lg border px-2 text-[10px] font-mono uppercase tracking-[0.2em] transition-colors ${
                    filters.rating === 0 ? 'border-white/30 bg-white/[0.14] text-white/90' : 'border-white/10 text-white/40 hover:border-white/20 hover:text-white/70'
                  }`}
                >Unrated</button>
              </div>
            </div>
            )}

            <div>
              <FacetLabel>Key</FacetLabel>
              <div className="flex flex-wrap gap-1.5">
                {CHROMATIC_KEYS.map((k) => (
                  <button
                    key={k}
                    onClick={() => toggleKey(k)}
                    aria-pressed={filters.keys.has(k)}
                    className={`size-8 rounded-lg font-mono text-[11px] font-bold transition-all ${
                      filters.keys.has(k)
                        ? 'border border-white/20 bg-white/10 text-white'
                        : 'border border-white/10 bg-white/[0.04] text-white/40 hover:border-white/20 hover:text-white/80'
                    }`}
                  >{k}</button>
                ))}
              </div>
            </div>
          </div>
        )}
      </FacetMenu>

      {!recipient && <button
        onClick={() => set({ offlineOnly: !filters.offlineOnly })}
        aria-pressed={filters.offlineOnly}
        className={`workspace-pill tap min-h-8 rounded-md border px-3 py-1 text-[11px] font-medium backdrop-blur-md transition-colors ${
          filters.offlineOnly
            ? 'border-white/25 bg-white/[0.13] text-white'
            : 'border-white/10 bg-white/[0.04] text-white/60 hover:border-white/20 hover:text-white/80'
        }`}
      >Offline</button>}
    </>
  );

  return (
    <div className={cn(
      'vault-filters ui-pop duration-200',
      embedded ? 'space-y-3 pb-2' : 'mb-4 rounded-xl border border-white/10 bg-white/[0.02] p-3',
    )}>
      <div className="flex flex-wrap items-center gap-1.5">{facets}</div>

      {/* Active filters stay visible — a hidden facet menu must never leave the
          list quietly filtered with no on-screen explanation. */}
      {hasActiveFilters(filters) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
          <span className="font-mono text-[9px] uppercase tracking-wider text-white/40">Active:</span>
          {Array.from(filters.types).map((v) => <Chip key={v} label={typeLabelOf(v)} onRemove={() => toggleType(v)} />)}
          {filters.offlineOnly && <Chip label="Offline" onRemove={() => set({ offlineOnly: false })} />}
          {Array.from(filters.genres).map((g) => <Chip key={g} label={g} onRemove={() => toggleGenre(g)} />)}
          {Array.from(filters.tags).map((t) => <Chip key={`tag-${t}`} label={t} onRemove={() => toggleTag(t)} />)}
          {Array.from(filters.statuses).map((v) => {
            const opt = STATUS_OPTIONS.find((o) => o.value === v);
            return <Chip key={v} label={opt?.label ?? v} onRemove={() => toggleStatus(v)} />;
          })}
          {(filters.addedFrom || filters.addedTo) && (
            <Chip label={`Added ${filters.addedFrom ?? '…'} – ${filters.addedTo ?? '…'}`} onRemove={() => set({ addedFrom: undefined, addedTo: undefined })} />
          )}
          {(filters.playsMin != null || filters.playsMax != null) && (
            <Chip label={`Plays ${filters.playsMin ?? 0}–${filters.playsMax ?? '∞'}`} onRemove={() => set({ playsMin: undefined, playsMax: undefined })} />
          )}
          {(filters.bpmMin != null || filters.bpmMax != null) && (
            <Chip label={`BPM ${filters.bpmMin ?? '?'}–${filters.bpmMax ?? '?'}`} onRemove={() => set({ bpmMin: null, bpmMax: null })} />
          )}
          {filters.scale !== 'all' && <Chip label={filters.scale} onRemove={() => set({ scale: 'all' })} />}
          {Array.from(filters.keys).map((k) => <Chip key={k} label={k} onRemove={() => toggleKey(k)} />)}
          {filters.rating != null && <Chip label={filters.rating === 0 ? 'Unrated' : `★ ${filters.ratingMatch === 'exact' ? '=' : '≥'} ${filters.rating}`} onRemove={() => set({ rating: null })} />}
          <button
            onClick={() => onChange({ ...DEFAULT_FILTERS, types: new Set(), genres: new Set(), tags: new Set(), statuses: new Set(), triage: new Set(), keys: new Set() })}
            className="ml-1 font-mono text-[9px] text-white/60 transition-colors hover:text-white"
          >Clear all</button>
        </div>
      )}
    </div>
  );
}

/** One collapsed facet: a glass pill that opens its options in a popover. */
function FacetMenu({
  label, count, value, width = 224, children,
}: {
  label: string;
  /** Number of selections, shown as a badge. */
  count?: number;
  /** Single-select facets show the chosen value instead of a count. */
  value?: string | null;
  width?: number;
  children: (close: () => void) => React.ReactNode;
}) {
  const active = (count ?? 0) > 0 || !!value;
  return (
    <Popover
      width={width}
      trigger={({ open, toggle, ref }) => (
        <button
          ref={ref as (el: HTMLButtonElement | null) => void}
          onClick={toggle}
          data-active={active}
          aria-expanded={open}
          aria-haspopup="true"
          className={`workspace-pill tap inline-flex min-h-8 items-center gap-1.5 rounded-md border px-3 py-1 text-[11px] font-medium backdrop-blur-md transition-colors ${
            active || open
              ? 'border-white/25 bg-white/[0.13] text-white'
              : 'border-white/10 bg-white/[0.04] text-white/60 hover:border-white/20 hover:text-white/80'
          }`}
        >
          {label}
          {value && <span className="text-white/70">· {value}</span>}
          {!value && (count ?? 0) > 0 && (
            <span className="grid size-4 place-items-center rounded-md bg-white/20 text-[9px] font-bold tabular-nums text-white">
              {count}
            </span>
          )}
          <ChevronDown size={11} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      )}
    >
      {(close) => children(close)}
    </Popover>
  );
}

function MenuList({ children }: { children: React.ReactNode }) {
  return <div className="max-h-[min(60vh,320px)] overflow-y-auto p-1">{children}</div>;
}

function MenuItem({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      role="menuitemcheckbox"
      aria-checked={selected}
      className="tap flex w-full min-h-9 items-center justify-between gap-2 rounded-lg px-2.5 text-left text-[11px] text-white/75 transition-colors hover:bg-white/[0.06] hover:text-white"
    >
      <span className="truncate">{label}</span>
      {selected && <Check size={12} className="shrink-0 text-[var(--accent)]" />}
    </button>
  );
}

function FacetLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.2em] text-white/40">{children}</p>;
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="vault-chip inline-flex items-center gap-1 bg-white/[0.05] border border-white/20 rounded-md pl-2.5 pr-1.5 py-1 text-[10px] text-white font-mono">
      {label}
      <button aria-label={`Remove ${label}`} onClick={onRemove} className="text-white/60 hover:text-white transition-colors leading-none">
        <X size={9} />
      </button>
    </span>
  );
}
