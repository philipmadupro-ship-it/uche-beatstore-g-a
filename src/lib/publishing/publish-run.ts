/**
 * The publish driver: takes ONE queued publication and moves its video to the
 * platform, resumably, inside a time budget. Called in `after()` by the
 * publish route, by Retry, and by the `social-publish` cron, which is the
 * retry path. Every dependency is injected, so the tests run the whole
 * protocol against a fake YouTube and a fake store.
 *
 * Rules:
 *  - A driver CLAIMS a row by compare-and-set on `locked_at` (free, or older
 *    than LOCK_STALE_MS). Two drivers never upload the same row at once; a
 *    driver that died mid-upload is taken over 15 minutes later.
 *  - Progress (`upload_url`, `bytes_sent`) is saved after every chunk, so a
 *    function that runs out of time stops cleanly, releases the claim, and
 *    the next run asks YouTube how much arrived and carries on.
 *  - A transient failure releases the claim and keeps the row open; after
 *    MAX_ATTEMPTS claims it fails. A permanent one (quota, refused metadata,
 *    a revoked grant) fails at once with a fixed sentence, and a revoked
 *    grant also marks the account `needs_reconnect`.
 */
import type { PublicationStatus, SocialPlatform } from './platforms';
import { CHUNK_BYTES, YouTubeError, isRetryable, type ChunkResult, type VideoMetadata } from './youtube';

export const LOCK_STALE_MS = 15 * 60_000;
export const MAX_ATTEMPTS = 6;
/** YouTube's default API quota (10,000 units, 1,600 per upload) fits about six uploads a day; more is refused before it reaches Google. */
export const DAILY_PUBLISH_LIMIT = 6;

export interface PublicationRow {
  id: string;
  user_id: string;
  track_id: string;
  visualizer_id: string | null;
  account_id: string | null;
  platform: SocialPlatform;
  status: PublicationStatus;
  title: string;
  description: string;
  tags: string[];
  privacy: VideoMetadata['privacy'];
  publish_at: string | null;
  made_for_kids: boolean;
  upload_url: string | null;
  bytes_total: number | null;
  bytes_sent: number;
  attempts: number;
}

export type PublicationPatch = Partial<{
  status: PublicationStatus;
  upload_url: string | null;
  bytes_total: number | null;
  bytes_sent: number;
  external_id: string | null;
  external_url: string | null;
  error: string | null;
  locked_at: string | null;
  published_at: string | null;
}>;

/** What a platform must do for the driver. YouTube implements it today. */
export interface PlatformAdapter {
  accessToken(refreshToken: string): Promise<string>;
  start(accessToken: string, meta: VideoMetadata, size: number): Promise<string>;
  status(uploadUrl: string, accessToken: string, size: number): Promise<ChunkResult>;
  put(uploadUrl: string, accessToken: string, chunk: Uint8Array, start: number, size: number): Promise<ChunkResult>;
  url(externalId: string): string;
}

export interface PublishDeps {
  now(): number;
  /** Compare-and-set claim: returns the row (attempts already counted) or null if someone else holds it / it is not open. */
  claim(id: string, staleBefore: string, nowIso: string): Promise<PublicationRow | null>;
  /** False when the row is no longer there to update (the producer canceled it). */
  save(id: string, patch: PublicationPatch): Promise<boolean>;
  /** The account's refresh token in plain text, or null if it is gone / does not open. */
  refreshToken(userId: string, accountId: string): Promise<string | null>;
  markNeedsReconnect(accountId: string): Promise<void>;
  /** The stored video of this row (owner-checked): its private reference and size. */
  video(userId: string, trackId: string, visualizerId: string): Promise<{ ref: string; size: number } | null>;
  /** Bytes [start, endInclusive] of the stored video. */
  readRange(ref: string, start: number, endInclusive: number): Promise<Uint8Array>;
  adapter(platform: SocialPlatform): PlatformAdapter | null;
  log?(event: string, data: Record<string, unknown>): void;
}

export type RunOutcome =
  | { outcome: 'published'; externalId: string }
  | { outcome: 'paused'; bytesSent: number }
  | { outcome: 'retry'; error: string }
  | { outcome: 'failed'; error: string }
  | { outcome: 'skipped' };

const MISSING_VIDEO = 'The video for this upload was deleted. Pick another video and publish again.';
const MISSING_ACCOUNT = 'YouTube is not connected. Connect it in Settings, then retry.';
const GAVE_UP = 'The upload kept failing, so it was stopped. Press Retry to try again.';
const UNSUPPORTED = 'This platform is not available yet.';

export async function runPublication(
  deps: PublishDeps,
  id: string,
  opts: { budgetMs: number } = { budgetMs: 240_000 },
): Promise<RunOutcome> {
  const startedAt = deps.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  const row = await deps.claim(id, iso(startedAt - LOCK_STALE_MS), iso(startedAt));
  if (!row) return { outcome: 'skipped' };

  const fail = async (error: string): Promise<RunOutcome> => {
    await deps.save(id, { status: 'failed', error, locked_at: null });
    deps.log?.('publish.failed', { id, error });
    return { outcome: 'failed', error };
  };

  if (row.attempts > MAX_ATTEMPTS) return fail(GAVE_UP);
  const adapter = deps.adapter(row.platform);
  if (!adapter) return fail(UNSUPPORTED);
  if (!row.visualizer_id) return fail(MISSING_VIDEO);
  if (!row.account_id) return fail(MISSING_ACCOUNT);

  const video = await deps.video(row.user_id, row.track_id, row.visualizer_id);
  if (!video || video.size <= 0) return fail(MISSING_VIDEO);
  const refresh = await deps.refreshToken(row.user_id, row.account_id);
  if (!refresh) {
    await deps.markNeedsReconnect(row.account_id);
    return fail(MISSING_ACCOUNT);
  }

  const meta: VideoMetadata = {
    title: row.title, description: row.description, tags: row.tags,
    privacy: row.privacy, publishAt: row.publish_at, madeForKids: row.made_for_kids,
  };

  let sent = 0;
  try {
    const token = await adapter.accessToken(refresh);
    let uploadUrl = row.upload_url;
    const size = video.size;

    // A session for a different file size (the video was replaced) cannot be resumed.
    if (uploadUrl && row.bytes_total !== size) uploadUrl = null;

    if (uploadUrl) {
      try {
        const st = await adapter.status(uploadUrl, token, size);
        if (st.done) return await finish(deps, adapter, id, st.videoId);
        sent = st.received;
      } catch (err) {
        if (!(err instanceof YouTubeError && err.code === 'session_gone')) throw err;
        uploadUrl = null;
      }
    }
    if (!uploadUrl) {
      uploadUrl = await adapter.start(token, meta, size);
      sent = 0;
      await deps.save(id, { upload_url: uploadUrl, bytes_total: size, bytes_sent: 0, error: null });
    }

    while (sent < size) {
      if (deps.now() - startedAt > opts.budgetMs) {
        await deps.save(id, { bytes_sent: sent, locked_at: null });
        return { outcome: 'paused', bytesSent: sent };
      }
      const end = Math.min(sent + CHUNK_BYTES, size) - 1;
      const chunk = await deps.readRange(video.ref, sent, end);
      if (chunk.byteLength !== end - sent + 1) throw new YouTubeError('transient', 'short read from storage');
      const r = await adapter.put(uploadUrl, token, chunk, sent, size);
      if (r.done) return await finish(deps, adapter, id, r.videoId);
      // Trust what YouTube says arrived, not what we sent.
      sent = r.received;
      // Canceled while uploading: stop sending. YouTube drops an unfinished session by itself.
      if (!(await deps.save(id, { bytes_sent: sent, locked_at: iso(deps.now()) }))) return { outcome: 'skipped' };
    }
    // Every byte is there but no final answer came: ask once more.
    const st = await adapter.status(uploadUrl, token, size);
    if (st.done) return await finish(deps, adapter, id, st.videoId);
    throw new YouTubeError('transient', 'upload not finalised');
  } catch (err) {
    const message = err instanceof YouTubeError ? err.message : 'Something went wrong while uploading. It will be retried.';
    deps.log?.('publish.error', { id, code: err instanceof YouTubeError ? err.code : 'unknown', detail: err instanceof YouTubeError ? err.detail : String(err) });
    if (err instanceof YouTubeError && err.code === 'reconnect') {
      await deps.markNeedsReconnect(row.account_id);
      return fail(message);
    }
    if (isRetryable(err) && row.attempts < MAX_ATTEMPTS) {
      await deps.save(id, { status: 'uploading', bytes_sent: sent, error: message, locked_at: null });
      return { outcome: 'retry', error: message };
    }
    return fail(isRetryable(err) ? GAVE_UP : message);
  }
}

async function finish(deps: PublishDeps, adapter: PlatformAdapter, id: string, externalId: string): Promise<RunOutcome> {
  await deps.save(id, {
    status: 'published',
    external_id: externalId,
    external_url: adapter.url(externalId),
    upload_url: null,
    error: null,
    locked_at: null,
    published_at: new Date(deps.now()).toISOString(),
  });
  deps.log?.('publish.done', { id, externalId });
  return { outcome: 'published', externalId };
}
