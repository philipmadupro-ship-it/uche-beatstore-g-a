import { describe, expect, it } from 'vitest';
import {
  BUILTIN_STAGES, TAXONOMY_KEY_RE, buildTaxonomy, countUse, groupOverrides, humanizeKey, keyAccepted, labelFor,
  labelTaken, moveKey, normalizeRowInput, optionsFor, positionsFor, roleLookup, slugKey, stageRank, visibleEntries,
  type TaxonomyRow,
} from './taxonomy';
import { CONTACT_CATEGORIES, contactGroups, splitByRole } from '@/lib/contacts/roles';
import { roleLine, roleName, roleChoices, sendPresetsFor, tabLabelFor } from '@/lib/contacts/row-model';

const row = (p: Partial<TaxonomyRow> & Pick<TaxonomyRow, 'kind' | 'key'>): TaxonomyRow => ({
  label: null, color: null, position: null, hidden: false, role_group: null, ...p,
});

describe('buildTaxonomy', () => {
  it('an untouched account is exactly the old hardcoded lists, in order', () => {
    expect(buildTaxonomy('stage').map((e) => e.key)).toEqual(['prospect', 'active', 'engaged', 'customer', 'cold', 'archived']);
    expect(buildTaxonomy('stage').map((e) => e.label)).toEqual(['Prospect', 'Active', 'Engaged', 'Customer', 'Cold', 'Archived']);
    expect(buildTaxonomy('role').map((e) => e.key)).toEqual([...CONTACT_CATEGORIES]);
    expect(buildTaxonomy('role').find((e) => e.key === 'a&r')?.label).toBe('A&R');
  });

  it('overrides label, colour and hidden on a built-in key without changing the key', () => {
    const e = buildTaxonomy('stage', [row({ kind: 'stage', key: 'prospect', label: 'Cold lead', color: 'orange', hidden: true })]);
    const p = e.find((x) => x.key === 'prospect')!;
    expect(p).toMatchObject({ label: 'Cold lead', color: 'orange', hidden: true, builtin: true });
    expect(visibleEntries(e).some((x) => x.key === 'prospect')).toBe(false);
  });

  it('adds custom values after the built-ins, and orders by position', () => {
    const e = buildTaxonomy('stage', [
      row({ kind: 'stage', key: 'vip', label: 'VIP', color: 'gold' }),
      row({ kind: 'stage', key: 'customer', position: 5 }),
    ]);
    expect(e.map((x) => x.key)).toEqual(['prospect', 'customer', 'active', 'engaged', 'cold', 'archived', 'vip']);
    expect(e.at(-1)).toMatchObject({ builtin: false, label: 'VIP', color: 'gold' });
  });

  it('ignores rows of the other kind and unknown colours', () => {
    const e = buildTaxonomy('stage', [row({ kind: 'role', key: 'vip', label: 'X' }), row({ kind: 'stage', key: 'active', color: 'neon' })]);
    expect(e.some((x) => x.key === 'vip')).toBe(false);
    expect(e.find((x) => x.key === 'active')?.color).toBe('mint');
  });

  it('a custom role defaults to the other group; a built-in can be regrouped', () => {
    const e = buildTaxonomy('role', [
      row({ kind: 'role', key: 'vocalist', label: 'Vocalist' }),
      row({ kind: 'role', key: 'dj', role_group: 'producer' }),
    ]);
    expect(e.find((x) => x.key === 'vocalist')?.group).toBe('other');
    expect(e.find((x) => x.key === 'dj')?.group).toBe('producer');
    expect(groupOverrides(e)).toEqual({ dj: 'producer' });
  });
});

describe('lookups', () => {
  const e = buildTaxonomy('stage', [row({ kind: 'stage', key: 'vip', label: 'VIP' }), row({ kind: 'stage', key: 'active', hidden: true })]);

  it('optionsFor keeps a hidden or unknown current value selectable', () => {
    expect(optionsFor(e, 'active').some((x) => x.key === 'active')).toBe(true);
    expect(optionsFor(e).some((x) => x.key === 'active')).toBe(false);
    expect(optionsFor(e, 'gone').at(-1)).toMatchObject({ key: 'gone', label: 'Gone' });
  });
  it('labelFor humanises an unknown key instead of dropping it', () => {
    expect(labelFor(e, 'vip')).toBe('VIP');
    expect(labelFor(e, 'old_lead')).toBe('Old lead');
    expect(labelFor(e, null)).toBe('');
    expect(humanizeKey('a&r')).toBe('A&R');
  });
  it('stageRank keeps the old order for built-ins and slots customs by position', () => {
    const d = buildTaxonomy('stage');
    expect(BUILTIN_STAGES.map((s) => stageRank(d, s.key))).toEqual([2, 3, 4, 5, 1, 0]);
    expect(stageRank(d, null)).toBe(-1);
    expect(stageRank(d, 'nope')).toBe(-1);
    const c = buildTaxonomy('stage', [row({ kind: 'stage', key: 'vip', label: 'VIP', position: 25 })]);
    expect(stageRank(c, 'vip')).toBeGreaterThan(stageRank(c, 'engaged'));
    expect(stageRank(c, 'vip')).toBeLessThan(stageRank(c, 'customer'));
  });
});

describe('keys', () => {
  it('slugKey makes a valid, unique key', () => {
    expect(slugKey('Hot Lead!', [])).toBe('hot-lead');
    expect(slugKey('Hot Lead', ['hot-lead'])).toBe('hot-lead-2');
    expect(slugKey('A&R Scout', [])).toBe('a&r-scout');
    expect(slugKey('Éclair', [])).toBe('eclair');
    expect(TAXONOMY_KEY_RE.test(slugKey('!!!', []))).toBe(true);
    expect(TAXONOMY_KEY_RE.test(slugKey('x'.repeat(100), []))).toBe(true);
  });
  it('keyAccepted: built-in, own row, or what the contact already holds', () => {
    const e = buildTaxonomy('stage', [row({ kind: 'stage', key: 'vip', label: 'VIP' })]);
    expect(keyAccepted('stage', e, 'prospect')).toBe(true);
    expect(keyAccepted('stage', e, 'vip')).toBe(true);
    expect(keyAccepted('stage', e, 'someone-elses')).toBe(false);
    expect(keyAccepted('stage', e, 'legacy', 'legacy')).toBe(true);
    expect(keyAccepted('stage', e, '')).toBe(false);
  });
  it('every built-in key, and the values the migrations wrote, are accepted as stored', () => {
    for (const s of BUILTIN_STAGES) expect(keyAccepted('stage', [], s.key)).toBe(true);
    for (const c of CONTACT_CATEGORIES) expect(keyAccepted('role', [], c)).toBe(true);
    // mig 112 wrote customer / purchased; mig 134 only added the column.
    expect(keyAccepted('stage', [], 'customer')).toBe(true);
  });
});

describe('normalizeRowInput', () => {
  it('accepts a custom stage and a built-in override', () => {
    expect(normalizeRowInput({ kind: 'stage', key: 'vip', label: ' VIP ', color: 'gold' })).toMatchObject({ ok: true, row: { label: 'VIP' } });
    expect(normalizeRowInput({ kind: 'stage', key: 'cold', color: 'faint' }).ok).toBe(true);
  });
  it('refuses a bad key, empty name, long name, unknown colour, role colour, bad group', () => {
    expect(normalizeRowInput({ kind: 'stage', key: 'Bad Key', label: 'x' }).ok).toBe(false);
    expect(normalizeRowInput({ kind: 'stage', key: 'vip', label: '' }).ok).toBe(false);
    expect(normalizeRowInput({ kind: 'stage', key: 'vip' }).ok).toBe(false);
    expect(normalizeRowInput({ kind: 'stage', key: 'vip', label: 'x'.repeat(41) }).ok).toBe(false);
    expect(normalizeRowInput({ kind: 'stage', key: 'vip', label: 'V', color: '#ff00ff' }).ok).toBe(false);
    expect(normalizeRowInput({ kind: 'role', key: 'vocalist', label: 'V', color: 'mint' }).ok).toBe(false);
    expect(normalizeRowInput({ kind: 'role', key: 'vocalist', label: 'V', role_group: 'boss' }).ok).toBe(false);
    expect(normalizeRowInput({ kind: 'stage', key: 'vip', label: 'V', role_group: 'artist' }).ok).toBe(false);
    expect(normalizeRowInput({ kind: 'stage', key: 'vip', label: 'V', position: -1 }).ok).toBe(false);
  });
});

describe('ordering and use', () => {
  it('moveKey swaps with the neighbour and stops at the ends', () => {
    const e = buildTaxonomy('stage');
    expect(moveKey(e, 'active', -1)?.slice(0, 2)).toEqual(['active', 'prospect']);
    expect(moveKey(e, 'prospect', -1)).toBeNull();
    expect(moveKey(e, 'archived', 1)).toBeNull();
    expect(positionsFor(['b', 'a'])).toEqual({ b: 10, a: 20 });
  });
  it('labelTaken ignores case and the key being edited', () => {
    const e = buildTaxonomy('stage');
    expect(labelTaken(e, ' active ')).toBe(true);
    expect(labelTaken(e, 'Active', 'active')).toBe(false);
  });
  it('countUse counts stages and either role slot', () => {
    const cs = [{ crm_status: 'vip' }, { crm_status: 'vip' }, { category: 'Vocalist' }, { secondary_category: 'vocalist' }];
    expect(countUse(cs, 'stage', 'vip')).toBe(2);
    expect(countUse(cs, 'role', 'vocalist')).toBe(2);
  });
});

describe('roles through the lookup', () => {
  const e = buildTaxonomy('role', [
    row({ kind: 'role', key: 'vocalist', label: 'Vocalist', role_group: 'artist' }),
    row({ kind: 'role', key: 'rapper', label: 'MC' }),
  ]);
  const lk = roleLookup(e);
  it('a custom role in the artist group lands in the Artists tab', () => {
    expect(contactGroups({ category: 'vocalist' }, false, lk)).toEqual(['artist']);
    expect(contactGroups({ category: 'vocalist' })).toEqual(['other']);
    const out = splitByRole([{ id: '1', category: 'vocalist' }, { id: '2', category: 'friend' }], new Set(), lk);
    expect(out.artist.map((c) => c.id)).toEqual(['1']);
    expect(out.other.map((c) => c.id)).toEqual(['2']);
  });
  it('labels and presets follow the lookup', () => {
    expect(roleName('rapper', lk)).toBe('MC');
    expect(roleName('rapper')).toBe('Rapper');
    expect(roleLine({ category: 'vocalist', secondary_category: 'producer' }, lk)).toBe('Vocalist · also Producer');
    expect(tabLabelFor('vocalist', lk)).toBe('Artists');
    expect(sendPresetsFor({ category: 'vocalist' }, false, lk)[0].id).toBe('beats');
    expect(roleChoices(['vocalist', 'producer'], lk).map((r) => r.value)).toEqual(['vocalist', 'producer']);
  });
  it('the default lookup is unchanged behaviour', () => {
    expect(contactGroups({ category: 'rapper' }, false, roleLookup(buildTaxonomy('role')))).toEqual(['artist']);
  });
});

describe('what is already stored fits the key rule, and what does not stays savable', () => {
  it('every built-in key, and every value the app itself writes, matches the key regex', async () => {
    const { inferCategory } = await import('@/lib/contacts/import');
    const { CRM_STAGES } = await import('@/lib/contracts');
    for (const k of [...CRM_STAGES, ...CONTACT_CATEGORIES]) expect(TAXONOMY_KEY_RE.test(k), k).toBe(true);
    // mig 112 and the store routes write these; Label OS and team-roster write the rest.
    for (const k of ['customer', 'prospect', 'buyer', 'artist', 'producer', 'engineer', 'press', 'other']) expect(TAXONOMY_KEY_RE.test(k), k).toBe(true);
    for (const text of ['manager', 'A&R', 'producer', 'label', 'mixing engineer', 'dj', 'blogger', 'rapper', 'singer']) {
      const k = inferCategory(text);
      expect(k && TAXONOMY_KEY_RE.test(k), `${text} -> ${k}`).toBe(true);
    }
  });
  it('a free-text value a CSV import left behind is still accepted for the contact that holds it', () => {
    expect(TAXONOMY_KEY_RE.test('Hip Hop Artist')).toBe(false);
    expect(keyAccepted('stage', buildTaxonomy('stage'), 'Hip Hop', 'Hip Hop')).toBe(true);
    expect(keyAccepted('stage', buildTaxonomy('stage'), 'Hip Hop', 'other')).toBe(false);
  });
});
