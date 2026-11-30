/**
 * What a published video says: its title, description and tags, built from
 * the beat as the store shows it. Pure and browser-safe, so the publish form
 * previews exactly what the server will send, and the server re-builds and
 * re-checks it rather than trusting the form.
 *
 * Templates are plain text with `{placeholder}`s. A part wrapped in `[[ ]]`
 * is dropped when any placeholder inside it has no value, so
 * `{title}[[ | {bpm} BPM]]` reads "Night Shift" for a beat with no tempo
 * instead of "Night Shift |  BPM". Unknown placeholders are left as typed,
 * so a typo shows in the preview instead of silently disappearing.
 *
 * YouTube's limits (Data API v3, videos.insert) are enforced here:
 *  - title: 1–100 characters, no `<` or `>`;
 *  - description: at most 5000 BYTES (UTF-8), no `<` or `>`;
 *  - tags: at most 500 characters in total, where a tag containing a space
 *    counts its quotes and every tag after the first counts its comma.
 */

export const TITLE_MAX = 100;
export const DESCRIPTION_MAX_BYTES = 5000;
export const TAGS_MAX_CHARS = 500;
export const TAG_MAX = 60;
export const TEMPLATE_MAX = 5000;
/** YouTube's "Music" category. */
export const YOUTUBE_MUSIC_CATEGORY = '10';

export const PLACEHOLDERS = [
  'title', 'bpm', 'key', 'genre', 'mood', 'producer', 'store_url', 'price', 'description', 'tags', 'hashtags',
] as const;
export type Placeholder = (typeof PLACEHOLDERS)[number];

export const PLACEHOLDER_HELP: Record<Placeholder, string> = {
  title: 'Beat title',
  bpm: 'Tempo, e.g. 140',
  key: 'Key, e.g. F minor',
  genre: 'First genre tag',
  mood: 'First mood tag',
  producer: 'Your producer name',
  store_url: "The beat's store page",
  price: 'Lease price, e.g. $29.99',
  description: "The beat's description",
  tags: 'Genre and mood tags, comma separated',
  hashtags: 'Genre and mood tags as #hashtags',
};

export const DEFAULT_TITLE_TEMPLATE = '{title}[[ | {bpm} BPM]][[ | {key}]]';
export const DEFAULT_DESCRIPTION_TEMPLATE = [
  '{title}[[ · {bpm} BPM]][[ · {key}]]',
  '',
  '[[Buy or lease this beat: {store_url}]]',
  '[[Lease from {price}]]',
  '',
  '[[{description}]]',
  '',
  '[[Prod. {producer}]]',
  '[[{hashtags}]]',
].join('\n');

/** The beat as the store shows it. Every field optional: a draft beat has few. */
export interface BeatFacts {
  title: string | null;
  bpm: number | null;
  key: string | null;
  scale: string | null;
  description: string | null;
  genres: string[];
  moods: string[];
  instruments: string[];
  producer: string | null;
  storeUrl: string | null;
  leasePriceUsd: number | null;
}

export function formatKey(key: string | null | undefined, scale: string | null | undefined): string | null {
  const k = (key ?? '').trim();
  if (!k) return null;
  const s = (scale ?? '').trim().toLowerCase();
  if (!s || k.toLowerCase().endsWith(s)) return k;
  return `${k} ${s}`;
}

const clean = (s: string | null | undefined): string => (s ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();

const hashtag = (s: string): string => {
  const word = s.replace(/[^\p{L}\p{N}]+/gu, '');
  return word ? `#${word}` : '';
};

/** Values for each placeholder, empty string = no value. */
export function placeholderValues(facts: BeatFacts): Record<Placeholder, string> {
  const bpm = typeof facts.bpm === 'number' && Number.isFinite(facts.bpm) && facts.bpm > 0 ? String(Math.round(facts.bpm)) : '';
  const price = typeof facts.leasePriceUsd === 'number' && Number.isFinite(facts.leasePriceUsd) && facts.leasePriceUsd > 0
    ? `$${facts.leasePriceUsd.toFixed(2)}`
    : '';
  const tagWords = dedupe([...facts.genres, ...facts.moods].map(clean).filter(Boolean));
  return {
    title: clean(facts.title) || 'Untitled beat',
    bpm,
    key: clean(formatKey(facts.key, facts.scale)),
    genre: clean(facts.genres[0]),
    mood: clean(facts.moods[0]),
    producer: clean(facts.producer),
    store_url: facts.storeUrl && /^https?:\/\//.test(facts.storeUrl) ? facts.storeUrl : '',
    price,
    // The description keeps its line breaks; only angle brackets go.
    description: (facts.description ?? '').replace(/[<>]/g, '').replace(/\r\n?/g, '\n').trim(),
    tags: tagWords.join(', '),
    hashtags: dedupe(tagWords.map(hashtag).filter(Boolean)).join(' '),
  };
}

const PLACEHOLDER_RE = /\{([a-z_]+)\}/g;

function fill(text: string, values: Record<Placeholder, string>): { text: string; missing: boolean } {
  let missing = false;
  const out = text.replace(PLACEHOLDER_RE, (whole, name: string) => {
    if (!(PLACEHOLDERS as readonly string[]).includes(name)) return whole;
    const v = values[name as Placeholder];
    if (!v) missing = true;
    return v;
  });
  return { text: out, missing };
}

/** Fill a template: `[[optional parts]]` first, then the rest. */
export function renderTemplate(template: string, values: Record<Placeholder, string>): string {
  const withOptional = template.replace(/\[\[([\s\S]*?)\]\]/g, (_w, inner: string) => {
    const r = fill(inner, values);
    return r.missing ? '' : r.text;
  });
  return fill(withOptional, values).text;
}

/** Tidy a rendered description: no trailing spaces, no run of blank lines, no blank start or end. */
export function tidyDescription(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function byteLength(s: string): number {
  return new TextEncoder().encode(s).length;
}

/** Cut to at most `max` UTF-8 bytes without splitting a character. */
export function truncateBytes(s: string, max: number): string {
  if (byteLength(s) <= max) return s;
  let out = '';
  let used = 0;
  for (const ch of s) {
    const n = byteLength(ch);
    if (used + n > max) break;
    out += ch;
    used += n;
  }
  return out;
}

export function sanitizeTitle(raw: string): string {
  const t = clean(raw);
  return [...t].slice(0, TITLE_MAX).join('').trim();
}

export function sanitizeDescription(raw: string): string {
  return truncateBytes(tidyDescription(raw.replace(/[<>]/g, '')), DESCRIPTION_MAX_BYTES);
}

function dedupe(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of list) {
    const k = s.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out;
}

/** How many characters a tag list costs against YouTube's 500. */
export function tagsCost(tags: readonly string[]): number {
  return tags.reduce((sum, t, i) => sum + t.length + (/\s/.test(t) ? 2 : 0) + (i > 0 ? 1 : 0), 0);
}

/** Clean, dedupe and fit tags under the limit, keeping the order (earlier = more important). */
export function fitTags(raw: readonly string[]): string[] {
  const cleaned = dedupe(raw.map((t) => clean(t).replace(/,/g, ' ').replace(/\s+/g, ' ').trim()).filter((t) => t.length > 0 && t.length <= TAG_MAX));
  const out: string[] = [];
  for (const t of cleaned) {
    if (tagsCost([...out, t]) > TAGS_MAX_CHARS) continue;
    out.push(t);
  }
  return out;
}

/** Suggested tags for a beat: its own tags first, then the usual search phrases. */
export function suggestTags(facts: BeatFacts): string[] {
  const v = placeholderValues(facts);
  const genres = facts.genres.map(clean).filter(Boolean);
  return fitTags([
    ...genres,
    ...facts.moods,
    ...facts.instruments,
    ...genres.map((g) => `${g} type beat`),
    ...genres.map((g) => `${g} instrumental`),
    v.bpm ? `${v.bpm} bpm` : '',
    v.key ? `${v.key} beat` : '',
    v.producer,
    v.title !== 'Untitled beat' ? v.title : '',
    'type beat',
    'instrumental',
    'beat',
  ]);
}

export interface PublishTemplate {
  titleTemplate: string;
  descriptionTemplate: string;
}

export const DEFAULT_TEMPLATE: PublishTemplate = {
  titleTemplate: DEFAULT_TITLE_TEMPLATE,
  descriptionTemplate: DEFAULT_DESCRIPTION_TEMPLATE,
};

export interface PublishCopy {
  title: string;
  description: string;
  tags: string[];
}

/** The copy a template produces for a beat, already within YouTube's limits. */
export function buildPublishCopy(facts: BeatFacts, template: PublishTemplate = DEFAULT_TEMPLATE): PublishCopy {
  const values = placeholderValues(facts);
  const title = sanitizeTitle(renderTemplate(template.titleTemplate, values)) || values.title.slice(0, TITLE_MAX);
  return {
    title,
    description: sanitizeDescription(renderTemplate(template.descriptionTemplate, values)),
    tags: suggestTags(facts),
  };
}

export type CopyProblem = { field: 'title' | 'description' | 'tags' | 'publishAt'; message: string };

/** What is wrong with copy a producer edited, in their words. Empty = fine to send. */
export function checkCopy(copy: PublishCopy & { publishAt?: string | null }, now: Date = new Date()): CopyProblem[] {
  const problems: CopyProblem[] = [];
  const title = copy.title.trim();
  if (!title) problems.push({ field: 'title', message: 'Add a title.' });
  else if ([...title].length > TITLE_MAX) problems.push({ field: 'title', message: `Titles can be at most ${TITLE_MAX} characters.` });
  if (/[<>]/.test(copy.title)) problems.push({ field: 'title', message: 'YouTube does not allow < or > in a title.' });
  if (byteLength(copy.description) > DESCRIPTION_MAX_BYTES) problems.push({ field: 'description', message: 'The description is longer than YouTube allows (5000 bytes).' });
  if (/[<>]/.test(copy.description)) problems.push({ field: 'description', message: 'YouTube does not allow < or > in a description.' });
  if (tagsCost(copy.tags) > TAGS_MAX_CHARS) problems.push({ field: 'tags', message: 'The tags add up to more than 500 characters.' });
  if (copy.publishAt) {
    const at = Date.parse(copy.publishAt);
    if (!Number.isFinite(at)) problems.push({ field: 'publishAt', message: 'Pick a valid date and time.' });
    else if (at < now.getTime() + 5 * 60_000) problems.push({ field: 'publishAt', message: 'Schedule it at least 5 minutes from now.' });
  }
  return problems;
}
