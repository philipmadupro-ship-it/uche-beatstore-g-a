'use client';

import { useState, useId } from 'react';
import {
  X, ChevronDown, RotateCcw, Heart, Download,
} from '@/lib/ui/silverline';
import { Sparkles } from '@/lib/ui/silverline';
import { Dropdown } from '@/components/ui/Dropdown';
import { TYPE_FILTERS, type TypeFilter } from './types';

/* ───────── Small atoms ───────── */

function ActiveChip({
  label, onClear,
}: { label: string; onClear: () => void; }) {
  return (
    <button
      onClick={onClear}
      className="tap inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 py-1 text-[9px] font-mono uppercase tracking-[0.15em] text-white border border-white/20 bg-white/10 hover:bg-white/20"
      aria-label={`Remove filter: ${label}`}
    >
      {label}
      <X size={9} strokeWidth={2.5} />
    </button>
  );
}

function FacetSection({
  title, count, children, selected, select,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
  selected: string;
  select: (title: string) => void;
}) {
  const id = useId();
  const open = selected === title;
  return (
    <>
      <button
        type="button"
        onClick={() => select(open ? '' : title)}
        className="tap inline-flex min-h-11 items-center gap-2 max-sm:text-[9px] rounded-md border border-white/15 bg-gradient-to-b from-white/[0.08] to-white/[0.025] px-3 text-[10px] uppercase tracking-wider text-white/75 shadow-[inset_0_1px_0_#ffffff12] transition-colors hover:bg-white/10 hover:text-white aria-expanded:border-white/35 aria-expanded:bg-white/15 aria-expanded:text-white md:min-h-9"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
      >
        {title}
        {!!count && <span className="rounded bg-white/15 px-1">{count}</span>}
        <ChevronDown size={12} className={open ? 'rotate-180' : ''} />
      </button>
      {open && <div id={id} className="order-1 basis-full border-t border-white/10 pt-3 mt-1">
        <div className={title === 'Sort by' ? 'max-w-56' : 'max-w-full'}>{children}</div>
      </div>}
    </>
  );
}

function ShowMoreList({ items, max = 6 }: { items: React.ReactNode[]; max?: number }) {
  const [expanded, setExpanded] = useState(false);
  if (items.length <= max) return <>{items}</>;
  const visible = expanded ? items : items.slice(0, max);
  return (
    <>
      {visible}
      <button
        onClick={() => setExpanded((e) => !e)}
        className="tap mt-1.5 min-h-11 self-start rounded-md px-2 text-[9px] font-mono uppercase tracking-wider text-white/40 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
      >
        {expanded ? '− Show less' : `+ Show all ${items.length}`}
      </button>
    </>
  );
}

function PillButton({
  active, onClick, children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`tap min-h-11 md:min-h-9 whitespace-nowrap rounded-md border px-3 py-2 font-mono text-[10px] uppercase tracking-wider transition-[background-color,border-color,color,opacity] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-black ${active
        ? 'text-white bg-white/15 border-white/30'
        : 'bg-transparent text-white/60 border-white/10 hover:border-white/20 hover:text-white/80'
      }`}
      aria-pressed={active}
    >
      {children}
    </button>
  );
}

const SORT_LABELS: Record<string, string> = {
  featured: 'Featured',
  newest: 'Newest first',
  popular: 'Popular first',
  'bpm-asc': 'BPM: low → high',
  'bpm-desc': 'BPM: high → low',
  'price-asc': 'Price: low → high',
  'price-desc': 'Price: high → low',
  title: 'A → Z',
};

/* ───────── Catalog filters ───────── */

type SortBy = 'featured' | 'newest' | 'popular' | 'bpm-asc' | 'bpm-desc' | 'price-asc' | 'price-desc' | 'title';

interface Props {
  open: boolean;
  onClose: () => void;
  genreFilter: string;
  setGenreFilter: (v: string) => void;
  keyFilter: string;
  setKeyFilter: (v: string) => void;
  bpmMin: number;
  setBpmMin: (v: number) => void;
  bpmMax: number;
  setBpmMax: (v: number) => void;
  bpmRange: { min: number; max: number };
  typeFilter: TypeFilter;
  setTypeFilter: (v: TypeFilter) => void;
  freeOnly: boolean;
  setFreeOnly: (v: boolean) => void;
  favoritesOnly: boolean;
  setFavoritesOnly: (v: boolean) => void;
  favoritesCount: number;
  newThisWeek: boolean;
  setNewThisWeek: (v: boolean) => void;
  moodFilter: string;
  setMoodFilter: (v: string) => void;
  scaleFilter: '' | 'major' | 'minor';
  setScaleFilter: (v: '' | 'major' | 'minor') => void;
  durationBucket: '' | 'short' | 'medium' | 'long';
  setDurationBucket: (v: '' | 'short' | 'medium' | 'long') => void;
  sortBy: SortBy;
  setSortBy: (v: SortBy) => void;
  priceMin: number;
  setPriceMin: (v: number) => void;
  priceMax: number;
  setPriceMax: (v: number) => void;
  priceRange: { min: number; max: number };
  totalResults: number;
  searchQuery: string;
  clearSearch: () => void;
  hasActiveFilters: boolean;
  onReset: () => void;
  availableGenres: string[];
  availableMoods: string[];
  availableKeys: string[];
  accentColor: string;
}

export function StoreSidebar(props: Props) {
  const [selected, select] = useState('');
  const facet = { selected, select };
  const {
    open, onClose,
    genreFilter, setGenreFilter,
    keyFilter, setKeyFilter,
    bpmMin, setBpmMin,
    bpmMax, setBpmMax, bpmRange,
    typeFilter, setTypeFilter,
    freeOnly, setFreeOnly,
    favoritesOnly, setFavoritesOnly, favoritesCount,
    newThisWeek, setNewThisWeek,
    moodFilter, setMoodFilter,
    scaleFilter, setScaleFilter,
    durationBucket, setDurationBucket,
    sortBy, setSortBy,
    priceMin, setPriceMin, priceMax, setPriceMax, priceRange,
    totalResults, searchQuery, clearSearch,
    hasActiveFilters, onReset,
    availableGenres, availableMoods, availableKeys,
    accentColor,
  } = props;

  const effectivePriceMin = priceMin === 0 ? priceRange.min : priceMin;
  const effectivePriceMax = priceMax === 99999 ? priceRange.max : priceMax;
  const priceRangeActive = effectivePriceMin > priceRange.min || effectivePriceMax < priceRange.max;

  const effectiveMin = bpmMin === 0 ? bpmRange.min : bpmMin;
  const effectiveMax = bpmMax === 999 ? bpmRange.max : bpmMax;
  const bpmRangeActive = effectiveMin > bpmRange.min || effectiveMax < bpmRange.max;

  if (!open) return null;
  return (
    <section id="store-filters" aria-label="Filters" onKeyDown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented) onClose(); }} className="max-sm:[&_.tap]:min-h-9 max-sm:[&_.tap]:px-2 max-sm:[&_.tap]:gap-1 max-sm:[&_.tap]:before:inset-x-0 max-sm:[&_.tap]:before:-inset-y-1 max-sm:p-2 mb-5 scroll-mt-36 rounded-lg border border-white/15 bg-gradient-to-br from-white/[0.08] to-white/[0.02] p-3 shadow-[inset_0_1px_0_#ffffff0d] sm:scroll-mt-20 md:p-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-white/60">
          <span aria-live="polite" className="tabular-nums">{totalResults} {totalResults === 1 ? 'beat' : 'beats'}</span>
        </div>
        <button
          onClick={onClose}
          className="tap grid size-11 place-items-center rounded-md text-white/40 transition-colors hover:bg-white/[0.04] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-black md:size-8"
          aria-label="Close filters"
        >
          <X size={14} />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <FacetSection {...facet} title="Sort by">
          <Dropdown
            value={sortBy}
            onChange={(v) => setSortBy(v as SortBy)}
            options={Object.entries(SORT_LABELS).map(([v, l]) => ({ value: v, label: l }))}
            aria-label="Sort beats"
            className="w-full"
          />
        </FacetSection>

        <FacetSection {...facet} title="Type">
          <div className="flex flex-wrap gap-1.5">
            {TYPE_FILTERS.map((f) => (
              <PillButton key={f} active={typeFilter === f} onClick={() => setTypeFilter(f)}>
                {f}
              </PillButton>
            ))}
          </div>
        </FacetSection>

        {availableGenres.length > 0 && (
          <FacetSection {...facet} title="Genre" count={genreFilter ? 1 : 0}>
            <div className="flex flex-wrap gap-1.5">
              <ShowMoreList
                max={8}
                items={[
                  <PillButton key="__all" active={genreFilter === ''} onClick={() => setGenreFilter('')}>All</PillButton>,
                  ...availableGenres.map((g) => (
                    <PillButton key={g} active={genreFilter === g} onClick={() => setGenreFilter(genreFilter === g ? '' : g)}>
                      {g}
                    </PillButton>
                  )),
                ]}
              />
            </div>
          </FacetSection>
        )}

        {availableMoods.length > 0 && (
          <FacetSection {...facet} title="Mood" count={moodFilter ? 1 : 0}>
            <div className="flex flex-wrap gap-1.5">
              <ShowMoreList
                max={8}
                items={[
                  <PillButton key="__all" active={moodFilter === ''} onClick={() => setMoodFilter('')}>Any</PillButton>,
                  ...availableMoods.map((m) => (
                    <PillButton key={m} active={moodFilter === m} onClick={() => setMoodFilter(moodFilter === m ? '' : m)}>
                      {m}
                    </PillButton>
                  )),
                ]}
              />
            </div>
          </FacetSection>
        )}

        {availableKeys.length > 0 && (
          <FacetSection {...facet} title="Key" count={keyFilter ? 1 : 0}>
            <div className="flex flex-wrap gap-1.5">
              <ShowMoreList
                max={8}
                items={[
                  <PillButton key="__all" active={keyFilter === ''} onClick={() => setKeyFilter('')}>Any</PillButton>,
                  ...availableKeys.map((k) => (
                    <PillButton key={k} active={keyFilter === k} onClick={() => setKeyFilter(keyFilter === k ? '' : k)}>
                      {k}
                    </PillButton>
                  )),
                ]}
              />
            </div>
          </FacetSection>
        )}

        <FacetSection {...facet} title="Scale" count={scaleFilter ? 1 : 0}>
          <div className="flex gap-1.5">
            {(['', 'major', 'minor'] as const).map((s) => (
              <PillButton key={s || 'any'} active={scaleFilter === s} onClick={() => setScaleFilter(s)}>
                {s || 'Any'}
              </PillButton>
            ))}
          </div>
        </FacetSection>

        {bpmRange.min < bpmRange.max && (
          <FacetSection {...facet} title="BPM range" count={bpmRangeActive ? 1 : 0}>
            <div className="max-w-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[8px] font-mono text-white/40">range</span>
                <span
                  className="text-[11px] font-mono font-bold tabular-nums"
                  style={{ color: bpmRangeActive ? accentColor : 'rgba(255,255,255,0.4)' }}
                >
                  {effectiveMin}–{effectiveMax}
                </span>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-mono text-white/40 w-5 text-right shrink-0">min</span>
                  <input
                    type="range"
                    aria-label="Minimum BPM"
                    min={bpmRange.min}
                    max={bpmRange.max}
                    step={1}
                    value={effectiveMin}
                    onChange={(e) => setBpmMin(Math.min(Number(e.target.value), effectiveMax - 1))}
                    className="h-6 min-w-0 flex-1 rounded [&::-webkit-slider-runnable-track]:bg-white/25!"
                    style={{ accentColor }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-mono text-white/40 w-5 text-right shrink-0">max</span>
                  <input
                    type="range"
                    aria-label="Maximum BPM"
                    min={bpmRange.min}
                    max={bpmRange.max}
                    step={1}
                    value={effectiveMax}
                    onChange={(e) => setBpmMax(Math.max(Number(e.target.value), effectiveMin + 1))}
                    className="h-6 min-w-0 flex-1 rounded [&::-webkit-slider-runnable-track]:bg-white/25!"
                    style={{ accentColor }}
                  />
                </div>
              </div>
            </div>
          </FacetSection>
        )}

        {priceRange.min < priceRange.max && (
          <FacetSection {...facet} title="Price (lease)" count={priceRangeActive ? 1 : 0}>
            <div className="max-w-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[8px] font-mono text-white/40">range</span>
                <span
                  className="text-[11px] font-mono font-bold tabular-nums"
                  style={{ color: priceRangeActive ? accentColor : 'rgba(255,255,255,0.4)' }}
                >
                  ${effectivePriceMin}–${effectivePriceMax}
                </span>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-mono text-white/40 w-5 text-right shrink-0">min</span>
                  <input
                    type="range"
                    aria-label="Minimum lease price"
                    min={priceRange.min}
                    max={priceRange.max}
                    step={1}
                    value={effectivePriceMin}
                    onChange={(e) => setPriceMin(Math.min(Number(e.target.value), effectivePriceMax - 1))}
                    className="h-6 min-w-0 flex-1 rounded [&::-webkit-slider-runnable-track]:bg-white/25!"
                    style={{ accentColor }}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-mono text-white/40 w-5 text-right shrink-0">max</span>
                  <input
                    type="range"
                    aria-label="Maximum lease price"
                    min={priceRange.min}
                    max={priceRange.max}
                    step={1}
                    value={effectivePriceMax}
                    onChange={(e) => setPriceMax(Math.max(Number(e.target.value), effectivePriceMin + 1))}
                    className="h-6 min-w-0 flex-1 rounded [&::-webkit-slider-runnable-track]:bg-white/25!"
                    style={{ accentColor }}
                  />
                </div>
              </div>
            </div>
          </FacetSection>
        )}

        <FacetSection {...facet} title="Duration" count={durationBucket ? 1 : 0}>
          <div className="flex flex-wrap gap-1.5">
            <PillButton active={durationBucket === ''} onClick={() => setDurationBucket('')}>Any</PillButton>
            <PillButton active={durationBucket === 'short'} onClick={() => setDurationBucket(durationBucket === 'short' ? '' : 'short')}>&lt; 2 min</PillButton>
            <PillButton active={durationBucket === 'medium'} onClick={() => setDurationBucket(durationBucket === 'medium' ? '' : 'medium')}>2–4 min</PillButton>
            <PillButton active={durationBucket === 'long'} onClick={() => setDurationBucket(durationBucket === 'long' ? '' : 'long')}>4 min +</PillButton>
          </div>
        </FacetSection>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-3 max-sm:mt-2 max-sm:pt-2 max-sm:[&_span]:text-[9px] max-sm:[&_div]:gap-1">
        <button
          aria-pressed={freeOnly}
          onClick={() => setFreeOnly(!freeOnly)}
          className={`tap flex min-h-11 md:min-h-9 items-center gap-3 rounded-md border px-3 py-2 transition-all ${freeOnly
              ? 'bg-white/15 border-white/30 text-white'
              : 'bg-transparent border-white/10 text-white/60 hover:border-white/20'
            }`}
        >
          <div className="flex items-center gap-2">
            <Download size={11} />
            <span className="text-[10px] font-mono uppercase tracking-wider">Free<span className="max-sm:sr-only"> only</span></span>
          </div>
          <span className={`max-sm:sr-only text-[8px] font-mono uppercase ${freeOnly ? 'text-white' : 'text-white/40'}`}>
            {freeOnly ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          aria-pressed={favoritesOnly}
          onClick={() => setFavoritesOnly(!favoritesOnly)}
          className={`tap flex min-h-11 md:min-h-9 items-center gap-3 rounded-md border px-3 py-2 transition-all ${favoritesOnly
              ? 'border-white/30 text-white bg-white/[0.14]'
              : 'bg-transparent border-white/10 text-white/60 hover:border-white/20'
            }`}
        >
          <div className="flex items-center gap-2">
            <Heart size={11} fill={favoritesOnly ? 'currentColor' : 'none'} />
            <span className="text-[10px] font-mono uppercase tracking-wider">Favorites<span className="max-sm:sr-only"> only</span></span>
          </div>
          <span className={`max-sm:sr-only text-[8px] font-mono uppercase tabular-nums ${favoritesOnly ? 'text-white' : 'text-white/40'}`}>
            {favoritesCount}
          </span>
        </button>

        <button
          aria-pressed={newThisWeek}
          onClick={() => setNewThisWeek(!newThisWeek)}
          className="tap flex min-h-11 md:min-h-9 items-center gap-3 rounded-md border px-3 py-2 transition-all"
          style={
            newThisWeek
              ? { borderColor: `${accentColor}66`, color: accentColor, backgroundColor: `${accentColor}14` }
              : { borderColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)' }
          }
        >
          <div className="flex items-center gap-2">
            <Sparkles size={11} />
            <span className="text-[10px] font-mono uppercase tracking-wider">New<span className="max-sm:sr-only"> this week</span></span>
          </div>
          <span className="max-sm:sr-only text-[8px] font-mono uppercase" style={{ color: newThisWeek ? accentColor : 'rgba(255,255,255,0.4)' }}>
            {newThisWeek ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>
      {hasActiveFilters && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
          <p className="text-[8px] font-mono uppercase tracking-[0.2em] text-white/80">
            Applied
          </p>
          <div className="flex flex-wrap gap-1">
            {searchQuery.trim() && (
              <ActiveChip label={`Search: ${searchQuery.trim()}`} onClear={clearSearch} />
            )}
            {typeFilter !== 'all' && (
              <ActiveChip label={typeFilter} onClear={() => setTypeFilter('all')} />
            )}
            {genreFilter && <ActiveChip label={genreFilter} onClear={() => setGenreFilter('')} />}
            {moodFilter && <ActiveChip label={moodFilter} onClear={() => setMoodFilter('')} />}
            {keyFilter && <ActiveChip label={`Key: ${keyFilter}`} onClear={() => setKeyFilter('')} />}
            {scaleFilter && <ActiveChip label={scaleFilter} onClear={() => setScaleFilter('')} />}
            {bpmRangeActive && (
              <ActiveChip
                label={`${effectiveMin}–${effectiveMax} BPM`}
                onClear={() => { setBpmMin(bpmRange.min); setBpmMax(bpmRange.max); }}
              />
            )}
            {priceRangeActive && (
              <ActiveChip
                label={`$${effectivePriceMin}–$${effectivePriceMax}`}
                onClear={() => { setPriceMin(priceRange.min); setPriceMax(priceRange.max); }}
              />
            )}
            {durationBucket && (
              <ActiveChip
                label={durationBucket === 'short' ? '< 2min' : durationBucket === 'medium' ? '2–4min' : '4min +'}
                onClear={() => setDurationBucket('')}
              />
            )}
            {freeOnly && <ActiveChip label="Free only" onClear={() => setFreeOnly(false)} />}
            {favoritesOnly && <ActiveChip label="Favorites" onClear={() => setFavoritesOnly(false)} />}
            {newThisWeek && <ActiveChip label="New this week" onClear={() => setNewThisWeek(false)} />}
          </div>
          <button
            onClick={onReset}
            className="flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-white/80 hover:text-white transition-colors"
          >
            <RotateCcw size={9} /> Clear all
          </button>
        </div>
      )}

    </section>
  );
}

export function BeatCardSkeleton() {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] overflow-hidden flex flex-col">
      <div className="w-full aspect-square bg-white/[0.05] animate-pulse" />
      <div className="p-4 flex flex-col gap-3">
        <div className="h-3.5 bg-white/20 rounded animate-pulse w-3/4" />
        <div className="flex gap-1">
          <div className="h-4 w-12 bg-white/[0.05] rounded animate-pulse" />
          <div className="h-4 w-10 bg-white/[0.05] rounded animate-pulse" />
        </div>
        <div className="h-9 bg-white/[0.05] rounded animate-pulse mt-1" />
        <div className="mt-auto pt-2 flex gap-2">
          <div className="flex-1 h-10 bg-white/[0.05] rounded animate-pulse" />
          <div className="flex-1 h-10 bg-white/20 rounded animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export function BeatListRowSkeleton() {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04]">
      <div className="flex items-center gap-3 px-3 py-2.5">
        <div className="w-7 h-7 rounded-md bg-white/[0.05] animate-pulse shrink-0" />
        <div className="w-10 h-10 rounded-lg bg-white/[0.05] animate-pulse shrink-0" />
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="h-3 bg-white/20 rounded animate-pulse w-2/3" />
          <div className="h-2.5 bg-white/[0.05] rounded animate-pulse w-1/3" />
        </div>
        <div className="hidden md:flex gap-2 shrink-0">
          <div className="h-8 w-14 bg-white/[0.05] rounded animate-pulse" />
          <div className="h-8 w-14 bg-white/20 rounded animate-pulse" />
        </div>
      </div>
    </div>
  );
}
