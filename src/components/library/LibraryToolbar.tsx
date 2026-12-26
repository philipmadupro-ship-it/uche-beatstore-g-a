'use client';

import type { ReactNode } from 'react';
import { Search, SlidersHorizontal } from '@/lib/ui/silverline';

interface Props {
  compact?: boolean;
  search: string;
  onSearch: (value: string) => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  /** Whether any filter is narrowing the list, and how many. */
  filtersActive: boolean;
  filterCount: number;
  /** Trailing controls (columns, sort, view toggles). */
  children?: ReactNode;
}

/**
 * The secondary toolbar of the Library: search, the Filters button and
 * the trailing controls. Shared with the share pages so a recipient's list is
 * searched and filtered with the same controls as the producer's own.
 */
export function LibraryToolbar({ compact = false, search, onSearch, showFilters, onToggleFilters, filtersActive, filterCount, children }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-3 mb-3">
      <div className={compact ? "relative min-w-0 flex-1" : "relative w-full sm:flex-1 sm:min-w-[160px] sm:max-w-sm"}>
        <Search size={13} className="z-10 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
        <input
          type="search"
          aria-label="Search tracks"
          placeholder={compact ? "Search" : "Search tracks"}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          className="workspace-field max-sm:min-h-9! max-sm:text-[10px] w-full bg-white/[0.03] border border-white/[0.06] rounded-full pl-8 pr-3 py-2 text-[11px] text-white placeholder-white/40 focus:outline-none focus:border-white/[0.12] transition-colors"
        />
      </div>
      {/* Wraps below sm: an `ml-auto` group with nowrap keeps its full
          intrinsic width inside a wrapping parent, so trailing controls fall
          outside the viewport with nothing to scroll. */}
      <div className={compact
        ? "flex items-center gap-1.5 [&>.workspace-pill]:min-h-9! [&>.workspace-pill]:text-[10px]! [&>.workspace-pill]:px-2 [&>.workspace-pill:last-child]:w-[78px] max-[360px]:[&>.workspace-pill:first-child>svg]:hidden"
        : "flex flex-wrap items-center gap-1.5 sm:gap-2 sm:ml-auto max-sm:w-full max-sm:[&>.workspace-pill]:min-h-9! max-sm:[&>.workspace-pill]:text-[10px]! max-sm:[&>.workspace-pill]:px-2 max-sm:[&>.workspace-pill:last-child]:min-w-0 max-sm:[&>.workspace-pill:last-child]:flex-1"}>
        <button
          onClick={onToggleFilters}
          aria-expanded={showFilters}
          data-active={filtersActive}
          className={`workspace-pill flex items-center gap-1.5 px-3 py-2 rounded-full text-[11px] font-medium transition-colors ${
            showFilters || filtersActive
              ? 'bg-white/15 border border-white/40 text-white'
              : 'bg-white/[0.04] border border-white/[0.06] text-white/60 hover:text-white hover:bg-white/[0.08]'
          }`}
        >
          <SlidersHorizontal size={11} />
          Filters
          {filtersActive && (
            <span className="w-4 h-4 rounded-full border border-white/20 text-white/70 text-[9px] font-bold flex items-center justify-center leading-none">
              {filterCount}
            </span>
          )}
        </button>
        {children}
      </div>
    </div>
  );
}
