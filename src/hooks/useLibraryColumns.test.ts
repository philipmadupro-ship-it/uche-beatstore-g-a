// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useColumnLayout } from './useLibraryColumns';
import { DEFAULT_COLUMN_IDS, MOBILE_COLUMN_IDS } from '@/lib/library/columns';

it('persists mobile layout edits without altering desktop columns or presets', () => {
  const { result, rerender } = renderHook((mobile: boolean) => useColumnLayout(mobile), { initialProps: true });
  expect(result.current.columnIds).toEqual(MOBILE_COLUMN_IDS);
  act(() => {
    result.current.toggle('genre');
    result.current.saveLayout('Phone');
  });
  const saved = JSON.parse(localStorage.getItem('antigravity-library-columns-mobile')!);
  expect(saved.state.columnIds).toContain('genre');
  rerender(false);
  expect(result.current.columnIds).toEqual(DEFAULT_COLUMN_IDS);
  expect(result.current.layouts).toEqual([]);
  rerender(true);
  expect(result.current.columnIds).toContain('genre');
  act(() => result.current.reset());
  expect(result.current.columnIds).toEqual(MOBILE_COLUMN_IDS);
});
