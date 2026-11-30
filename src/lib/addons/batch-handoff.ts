/**
 * Library selection → Batch videos page. The selection can be hundreds of
 * ids, too long for a URL, so it rides in sessionStorage for one read.
 */
const KEY = 'antigravity-batch-video-selection';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export function handOffSelection(storage: StorageLike | null | undefined, ids: readonly string[]): void {
  try { storage?.setItem(KEY, JSON.stringify(ids.filter((i) => UUID.test(i)).map((i) => i.toLowerCase()))); } catch { /* ignore */ }
}

/** Read once and forget, so a reload does not resurrect an old selection. */
export function takeSelection(storage: StorageLike | null | undefined): string[] {
  if (!storage) return [];
  try {
    const raw = JSON.parse(storage.getItem(KEY) ?? '[]');
    storage.removeItem(KEY);
    return Array.isArray(raw) ? raw.filter((i): i is string => typeof i === 'string' && UUID.test(i)).map((i) => i.toLowerCase()) : [];
  } catch {
    return [];
  }
}
