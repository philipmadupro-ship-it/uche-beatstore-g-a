/**
 * Cloud render jobs (mig 208). Pure: the producer routes, the worker routes and
 * the tests share these. A job asks the native renderer (U2C Studio's
 * motion/render.mjs) for one beat video of one track.
 */
import { VISUALIZER_LOOKS, VISUALIZER_STAGES, type VisualizerAspect } from './rules';

/** The renderer rounds to whole bars; these three are its documented lengths. */
export const RENDER_LENGTHS = [15, 30, 60] as const;
export type RenderLength = (typeof RENDER_LENGTHS)[number];
export const RENDER_STATUSES = ['queued', 'running', 'done', 'failed', 'canceled'] as const;
export type RenderStatus = (typeof RENDER_STATUSES)[number];

export const MAX_OPEN_JOBS_PER_TRACK = 2;
/**
 * Open jobs per producer. Raised from 5 for batch videos (one job per beat):
 * a worker takes them one at a time, so this bounds the queue, not the load.
 */
export const MAX_OPEN_JOBS_PER_USER = 100;
/** A worker must heartbeat well inside this window. */
export const STALE_SECONDS = 300;
export const HEARTBEAT_SECONDS = 30;
export const MAX_RENDER_ATTEMPTS = 3;
export const RENDER_TITLE_MAX = 80;

export { VISUALIZER_LOOKS as RENDER_LOOKS, VISUALIZER_STAGES as RENDER_STAGES };

export interface RenderJobRow {
  id: string;
  track_id: string;
  status: RenderStatus;
  aspect: VisualizerAspect;
  length_s: number;
  look: string;
  stage: string;
  title: string | null;
  cue_sheet?: unknown;
  attempts: number;
  created_at: string;
  claimed_at: string | null;
  finished_at: string | null;
  error: string | null;
  visualizer_id: string | null;
}

export const RENDER_JOB_COLUMNS =
  'id, track_id, status, aspect, length_s, look, stage, title, attempts, created_at, claimed_at, finished_at, error, visualizer_id';

/** One line, trimmed, no control characters: it ends up on a video and in a process argument. */
export function cleanRenderTitle(input: string | null | undefined): string | null {
  if (!input) return null;
  const t = input.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, RENDER_TITLE_MAX);
  return t || null;
}

/** What the producer's page sees. No cue sheet, no owner. */
export interface RenderJobView {
  id: string;
  trackId: string;
  status: RenderStatus;
  aspect: VisualizerAspect;
  lengthSeconds: number;
  look: string;
  stage: string;
  attempts: number;
  error: string | null;
  visualizerId: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export function toRenderJobView(row: RenderJobRow): RenderJobView {
  return {
    id: row.id,
    trackId: row.track_id,
    status: row.status,
    aspect: row.aspect,
    lengthSeconds: row.length_s,
    look: row.look,
    stage: row.stage,
    attempts: row.attempts,
    error: row.error,
    visualizerId: row.visualizer_id,
    createdAt: row.created_at,
    finishedAt: row.finished_at,
  };
}

/** What a worker is handed when it claims a job. Built field by field. */
export interface ClaimedJob {
  id: string;
  trackId: string;
  title: string;
  aspect: VisualizerAspect;
  lengthSeconds: number;
  look: string;
  stage: string;
  cueSheet: Record<string, unknown> | null;
  audioPath: string;
  /** The beat's cover for the renderer's slot 0: an https URL or a site-relative path, else null (the renderer keeps its default). */
  coverUrl: string | null;
  heartbeatSeconds: number;
}

/**
 * What a worker may be told to fetch as the cover. Only an https URL or a path
 * on the store itself: never `r2://`, `local://`, `data:`, `file:`, `http:` or
 * a protocol-relative `//host` (the worker is a machine on someone's network,
 * and a stored value must not be able to point it at an internal address).
 */
export function safeCoverUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const v = raw.trim();
  if (v.length === 0 || v.length > 2048 || /[\u0000-\u001f\u007f\s]/.test(v)) return null;
  if (v.startsWith('/') && !v.startsWith('//')) return v;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && !u.username && !u.password ? u.toString() : null;
  } catch {
    return null;
  }
}

export function toClaimedJob(row: RenderJobRow, trackTitle: string, coverUrl: string | null = null): ClaimedJob {
  const cue = row.cue_sheet && typeof row.cue_sheet === 'object' && !Array.isArray(row.cue_sheet)
    ? (row.cue_sheet as Record<string, unknown>)
    : null;
  return {
    id: row.id,
    trackId: row.track_id,
    title: cleanRenderTitle(row.title) ?? cleanRenderTitle(trackTitle) ?? 'U2C',
    aspect: row.aspect,
    lengthSeconds: row.length_s,
    look: row.look,
    stage: row.stage,
    cueSheet: cue,
    audioPath: `/api/render/jobs/${row.id}/audio`,
    coverUrl: safeCoverUrl(coverUrl),
    heartbeatSeconds: HEARTBEAT_SECONDS,
  };
}

export type QueueCheck = { ok: true } | { ok: false; error: 'track-busy' | 'user-busy' };

/** May this producer queue one more render? */
export function checkQueueLimits(openOnTrack: number, openForUser: number): QueueCheck {
  if (openOnTrack >= MAX_OPEN_JOBS_PER_TRACK) return { ok: false, error: 'track-busy' };
  if (openForUser >= MAX_OPEN_JOBS_PER_USER) return { ok: false, error: 'user-busy' };
  return { ok: true };
}

export function queueLimitMessage(error: 'track-busy' | 'user-busy'): string {
  return error === 'track-busy'
    ? `This beat already has ${MAX_OPEN_JOBS_PER_TRACK} renders waiting. Wait for one to finish or cancel it.`
    : `You already have ${MAX_OPEN_JOBS_PER_USER} renders waiting. Wait for one to finish or cancel it.`;
}

export const isOpenStatus = (s: RenderStatus) => s === 'queued' || s === 'running';

/** The word the producer sees for a job. */
export function renderStatusLabel(status: RenderStatus, attempts: number): string {
  switch (status) {
    case 'queued': return 'Waiting for a worker';
    case 'running': return attempts > 1 ? `Rendering (try ${attempts})` : 'Rendering';
    case 'done': return 'Done';
    case 'failed': return 'Failed';
    case 'canceled': return 'Canceled';
  }
}
