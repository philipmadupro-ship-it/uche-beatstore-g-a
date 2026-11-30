import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TEMPLATE, buildPublishCopy, byteLength, checkCopy, fitTags, formatKey, placeholderValues, renderTemplate,
  sanitizeDescription, sanitizeTitle, suggestTags, tagsCost, truncateBytes, type BeatFacts,
} from './metadata';

const facts = (over: Partial<BeatFacts> = {}): BeatFacts => ({
  title: 'Night Shift', bpm: 140, key: 'F', scale: 'minor', description: 'Dark drill beat.\nMixed loud.',
  genres: ['Drill'], moods: ['Dark'], instruments: ['808s'], producer: 'U2C',
  storeUrl: 'https://store.example/store/abc', leasePriceUsd: 29.99, ...over,
});

describe('templates', () => {
  it('fills placeholders and drops [[optional]] parts with a missing value', () => {
    const v = placeholderValues(facts({ bpm: null }));
    expect(renderTemplate('{title}[[ | {bpm} BPM]][[ | {key}]]', v)).toBe('Night Shift | F minor');
  });
  it('leaves an unknown placeholder visible so a typo shows', () => {
    expect(renderTemplate('{title} {tittle}', placeholderValues(facts()))).toBe('Night Shift {tittle}');
  });
  it('the default description has the buy link, price, producer and hashtags, with no blank runs', () => {
    const { description, title } = buildPublishCopy(facts());
    expect(title).toBe('Night Shift | 140 BPM | F minor');
    expect(description).toContain('Buy or lease this beat: https://store.example/store/abc');
    expect(description).toContain('Lease from $29.99');
    expect(description).toContain('Prod. U2C');
    expect(description).toContain('#Drill #Dark');
    expect(description).toContain('Dark drill beat.\nMixed loud.');
    expect(description).not.toMatch(/\n{3,}/);
  });
  it('a beat that is not on the store gets no buy line at all', () => {
    const { description } = buildPublishCopy(facts({ storeUrl: null, leasePriceUsd: null }));
    expect(description).not.toContain('Buy or lease');
    expect(description).not.toContain('Lease from');
  });
  it('a bare beat still gets a title', () => {
    const copy = buildPublishCopy(facts({ title: null, bpm: null, key: null, genres: [], moods: [], producer: null, storeUrl: null, description: null }), DEFAULT_TEMPLATE);
    expect(copy.title).toBe('Untitled beat');
  });
  it('formats keys without doubling the scale', () => {
    expect(formatKey('F', 'minor')).toBe('F minor');
    expect(formatKey('F minor', 'minor')).toBe('F minor');
    expect(formatKey('', 'minor')).toBeNull();
  });
});

describe("YouTube's limits", () => {
  it('titles lose < > and stop at 100 characters', () => {
    expect(sanitizeTitle('<b>Hot</b> beat')).toBe('bHot/b beat');
    expect([...sanitizeTitle('é'.repeat(150))]).toHaveLength(100);
  });
  it('descriptions stop at 5000 bytes without splitting a character', () => {
    const d = sanitizeDescription('🔥'.repeat(2000));
    expect(byteLength(d)).toBeLessThanOrEqual(5000);
    expect(d).toBe('🔥'.repeat(1250));
    expect(truncateBytes('aé', 2)).toBe('a');
  });
  it('tags count quotes and commas, dedupe case-insensitively and fit in 500', () => {
    expect(tagsCost(['a b', 'c'])).toBe(3 + 2 + 1 + 1);
    expect(fitTags(['Drill', 'drill', ' x,y ', '<z>'])).toEqual(['Drill', 'x y', 'z']);
    const many = fitTags(Array.from({ length: 200 }, (_, i) => `tag number ${i}`));
    expect(tagsCost(many)).toBeLessThanOrEqual(500);
    expect(many[0]).toBe('tag number 0');
  });
  it('suggested tags put the beat’s own first, then search phrases', () => {
    const t = suggestTags(facts());
    expect(t.slice(0, 3)).toEqual(['Drill', 'Dark', '808s']);
    expect(t).toContain('Drill type beat');
    expect(t).toContain('140 bpm');
  });
  it('checkCopy names each problem in plain words', () => {
    const now = new Date('2026-11-29T12:00:00Z');
    expect(checkCopy({ title: '', description: '', tags: [] }, now)[0].field).toBe('title');
    expect(checkCopy({ title: 'a<b', description: '', tags: [] }, now).map((p) => p.field)).toEqual(['title']);
    expect(checkCopy({ title: 'ok', description: '', tags: [], publishAt: '2026-11-29T12:01:00Z' }, now)[0].field).toBe('publishAt');
    expect(checkCopy({ title: 'ok', description: '', tags: [], publishAt: '2026-11-30T12:00:00Z' }, now)).toEqual([]);
  });
});
