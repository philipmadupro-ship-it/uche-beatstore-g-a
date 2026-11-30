import { describe, expect, it } from 'vitest';
import { checkStageWrite, labelMap, loadTaxonomy } from './taxonomy-store';

type Row = Record<string, unknown>;
function admin(rows: Row[] | 'missing') {
  const q: Record<string, unknown> = {};
  Object.assign(q, {
    select: () => q,
    eq: (_c: string, v: unknown) => { (q as { owner?: unknown }).owner = v; return q; },
    then: (resolve: (v: unknown) => void) => resolve(rows === 'missing'
      ? { data: null, error: { code: 'PGRST205', message: 'Could not find the table' } }
      : { data: rows.filter((r) => r.user_id === (q as { owner?: unknown }).owner), error: null }),
  });
  return { from: () => q };
}
const own = { user_id: 'u1', kind: 'stage', key: 'vip', label: 'VIP', color: 'gold', position: null, hidden: false, role_group: null };

describe('checkStageWrite', () => {
  it('accepts a built-in, the owner\'s own custom key, and clearing', async () => {
    const a = admin([own]);
    expect((await checkStageWrite(a, 'u1', 'prospect')).ok).toBe(true);
    expect((await checkStageWrite(a, 'u1', 'vip')).ok).toBe(true);
    expect((await checkStageWrite(a, 'u1', null)).ok).toBe(true);
  });
  it('refuses another owner\'s key and an invented one', async () => {
    const a = admin([own]);
    expect((await checkStageWrite(a, 'u2', 'vip')).ok).toBe(false);
    expect((await checkStageWrite(a, 'u1', 'made-up')).ok).toBe(false);
  });
  it('a value the contact already holds stays savable even if it is no longer listed', async () => {
    expect((await checkStageWrite(admin([]), 'u1', 'legacy', ['legacy'])).ok).toBe(true);
    expect((await checkStageWrite(admin([]), 'u1', 'legacy', ['other'])).ok).toBe(false);
  });
  it('before mig 213 only the built-ins are accepted, and nothing throws', async () => {
    const a = admin('missing');
    expect((await checkStageWrite(a, 'u1', 'customer')).ok).toBe(true);
    expect((await checkStageWrite(a, 'u1', 'vip')).ok).toBe(false);
    expect((await loadTaxonomy(a, 'u1')).schemaReady).toBe(false);
  });
  it('without a database (local store) it checks against the built-ins', async () => {
    expect((await checkStageWrite(null, '', 'cold')).ok).toBe(true);
    expect((await checkStageWrite(null, '', 'vip')).ok).toBe(false);
  });
  it('labelMap carries the owner\'s labels for the timeline', async () => {
    const { stages } = await loadTaxonomy(admin([{ ...own, key: 'prospect', label: 'Lead' }]), 'u1');
    expect(labelMap(stages).prospect).toBe('Lead');
  });
});
