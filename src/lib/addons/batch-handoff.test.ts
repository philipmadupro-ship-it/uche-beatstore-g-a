import { describe, expect, it } from 'vitest';
import { handOffSelection, takeSelection } from './batch-handoff';

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
const A = '00000000-0000-4000-8000-00000000000A';

describe('library → batch hand-off', () => {
  it('passes uuids once, lower-cased, and drops anything else', () => {
    const s = memory();
    handOffSelection(s, [A, 'not-a-uuid']);
    expect(takeSelection(s)).toEqual([A.toLowerCase()]);
    expect(takeSelection(s)).toEqual([]);
    expect(takeSelection(null)).toEqual([]);
  });
});
