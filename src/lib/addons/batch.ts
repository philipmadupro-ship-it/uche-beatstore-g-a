/**
 * Batch videos: one preset applied to many beats, one render job per beat.
 * Pure: the route decides what to queue with `planBatch`, the page shows
 * progress with `batchProgress`. Every beat that is not queued is named with
 * a reason, so a batch never drops a beat silently.
 */
import { MAX_OPEN_JOBS_PER_TRACK, MAX_OPEN_JOBS_PER_USER, type RenderStatus } from '../visualizers/render-jobs';

/** Beats per request. A larger set is sent as several requests by the page. */
export const BATCH_MAX_TRACKS = 50;

export type BatchSkipReason = 'duplicate' | 'not-found' | 'no-audio' | 'track-busy' | 'queue-full';

export interface BatchTrackFacts {
  id: string;
  hasAudio: boolean;
}

export interface BatchPlan {
  queue: string[];
  skipped: Array<{ trackId: string; reason: BatchSkipReason }>;
}

/**
 * Which of `requested` to queue, in the order asked. `tracks` are the beats
 * the owner filter found (anything else is not-found); `openRows` are the
 * producer's queued and running jobs.
 */
export function planBatch(
  requested: readonly string[],
  tracks: readonly BatchTrackFacts[],
  openRows: ReadonlyArray<{ track_id: string }>,
): BatchPlan {
  const byId = new Map(tracks.map((t) => [t.id.toLowerCase(), t]));
  const openPerTrack = new Map<string, number>();
  for (const r of openRows) openPerTrack.set(r.track_id.toLowerCase(), (openPerTrack.get(r.track_id.toLowerCase()) ?? 0) + 1);
  let openTotal = openRows.length;

  const seen = new Set<string>();
  const plan: BatchPlan = { queue: [], skipped: [] };
  for (const raw of requested) {
    const id = raw.toLowerCase();
    if (seen.has(id)) { plan.skipped.push({ trackId: id, reason: 'duplicate' }); continue; }
    seen.add(id);
    const t = byId.get(id);
    if (!t) { plan.skipped.push({ trackId: id, reason: 'not-found' }); continue; }
    if (!t.hasAudio) { plan.skipped.push({ trackId: id, reason: 'no-audio' }); continue; }
    if ((openPerTrack.get(id) ?? 0) >= MAX_OPEN_JOBS_PER_TRACK) { plan.skipped.push({ trackId: id, reason: 'track-busy' }); continue; }
    if (openTotal >= MAX_OPEN_JOBS_PER_USER) { plan.skipped.push({ trackId: id, reason: 'queue-full' }); continue; }
    plan.queue.push(id);
    openTotal += 1;
  }
  return plan;
}

export function batchSkipLabel(reason: BatchSkipReason): string {
  switch (reason) {
    case 'duplicate': return 'Picked twice';
    case 'not-found': return 'Not found';
    case 'no-audio': return 'No audio to render';
    case 'track-busy': return `Already has ${MAX_OPEN_JOBS_PER_TRACK} renders waiting`;
    case 'queue-full': return `Queue full (${MAX_OPEN_JOBS_PER_USER} waiting)`;
  }
}

export interface BatchProgress {
  total: number;
  done: number;
  failed: number;
  running: number;
  queued: number;
  /** True when nothing is left to wait for. */
  finished: boolean;
}

export function batchProgress(jobs: ReadonlyArray<{ status: RenderStatus }>): BatchProgress {
  const p: BatchProgress = { total: jobs.length, done: 0, failed: 0, running: 0, queued: 0, finished: false };
  for (const j of jobs) {
    if (j.status === 'done') p.done += 1;
    else if (j.status === 'failed' || j.status === 'canceled') p.failed += 1;
    else if (j.status === 'running') p.running += 1;
    else p.queued += 1;
  }
  p.finished = p.running === 0 && p.queued === 0;
  return p;
}

/** "12 of 40 done · 1 failed". */
export function batchProgressLabel(p: BatchProgress): string {
  if (p.total === 0) return 'Nothing queued';
  const parts = [`${p.done} of ${p.total} done`];
  if (p.running) parts.push(`${p.running} rendering`);
  if (p.failed) parts.push(`${p.failed} failed`);
  return parts.join(' · ');
}

/** Split a big selection into request-sized chunks, keeping order. */
export function chunkBatch<T>(ids: readonly T[], size = BATCH_MAX_TRACKS): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  return out;
}
