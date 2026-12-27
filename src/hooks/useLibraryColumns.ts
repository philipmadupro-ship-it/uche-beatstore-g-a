'use client';

import { create, useStore } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_COLUMN_IDS, MOBILE_COLUMN_IDS, reorderColumns, toggleColumn } from '@/lib/library/columns';

export const ROW_HEIGHTS = [52, 60, 68] as const;
type RowHeight = typeof ROW_HEIGHTS[number];
export const ROW_LABELS: Record<RowHeight, string> = { 52: 'Compact', 60: 'Standard', 68: 'Roomy' };

export interface SavedLayout {
  rowHeight?: RowHeight;
  name: string;
  columnIds: string[];
}

/**
 * Which library columns are shown, in what order, plus named layouts.
 *
 * Persisted because it is a workspace preference, not session state — the
 * point of arranging columns for pricing work is that they are still arranged
 * that way tomorrow.
 *
 * Layouts are named sets rather than a single remembered arrangement: the
 * workflows that motivate this feature alternate (mixing vs pricing vs
 * cataloguing), and re-picking eight columns each time you switch is the
 * problem, not the solution.
 */
interface LibraryColumnsState {
  rowHeight: RowHeight;
  setRowHeight: (rowHeight: RowHeight) => void;
  columnIds: string[];
  layouts: SavedLayout[];
  toggle: (id: string) => void;
  move: (from: number, to: number) => void;
  reset: () => void;
  saveLayout: (name: string) => void;
  applyLayout: (name: string) => void;
  deleteLayout: (name: string) => void;
}

const createLayoutStore = (name: string, defaults: string[]) => create<LibraryColumnsState>()(
  persist(
    (set, get) => ({
      rowHeight: 52,
      setRowHeight: rowHeight => set({ rowHeight }),
      columnIds: defaults,
      layouts: [],

      toggle: (id) => set({ columnIds: toggleColumn(get().columnIds, id) }),
      move: (from, to) => set({ columnIds: reorderColumns(get().columnIds, from, to) }),
      reset: () => set({ columnIds: defaults, rowHeight: 52 }),

      saveLayout: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        const columnIds = [...get().columnIds];
        const existing = get().layouts.filter((l) => l.name !== trimmed);
        // Re-saving a name overwrites it rather than creating a second entry
        // the user cannot tell apart in the menu.
        set({ layouts: [...existing, { name: trimmed, columnIds, rowHeight: get().rowHeight }] });
      },

      applyLayout: (name) => {
        const layout = get().layouts.find((l) => l.name === name);
        if (layout) set({ columnIds: [...layout.columnIds], rowHeight: layout.rowHeight ?? get().rowHeight });
      },

      deleteLayout: (name) => set({ layouts: get().layouts.filter((l) => l.name !== name) }),
    }),
    { name },
  ),
);

// Keep compact layouts and saved presets independent of the desktop table.
export const useLibraryColumns = createLayoutStore('antigravity-library-columns', DEFAULT_COLUMN_IDS);
const mobileColumns = createLayoutStore('antigravity-library-columns-mobile', MOBILE_COLUMN_IDS);

export function useColumnLayout(mobile: boolean) {
  return useStore(mobile ? mobileColumns : useLibraryColumns);
}
