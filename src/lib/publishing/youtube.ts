/**
 * YouTube adapter: Google OAuth for the producer's channel and the YouTube
 * Data API v3 resumable upload. Server only. Every call takes a `fetch`, so
 * the tests drive it against a fake Google without a network.
 *
 * Upload protocol (developers.google.com/youtube/v3/guides/using_resumable_upload_protocol):
 *  1. POST …/upload/youtube/v3/videos?uploadType=resumable with the metadata;
 *     the `Location` header is the upload session URL (valid about a week).
 *  2. PUT chunks (multiples of 256 KiB) with `Content-Range: bytes a-b/total`;
 *     308 = more please (its `Range` says what arrived), 200/201 = done, with
 *     the video resource as the body.
 *  3. After an interruption, PUT an empty body with `Content-Range: bytes * /total`
 *     to ask how much arrived, and carry on from there. A 404 means the
 *     session is gone and the upload starts again.
 *
 * Errors are reduced to a fixed, safe sentence for the producer (`YouTubeError`);
 * Google's own message is logged by the caller, never shown or stored raw.
 */
import { YOUTUBE_MUSIC_CATEGORY } from './metadata';
import type { Privacy } from './platforms';

export type Fetch = typeof fetch;

export const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
] as const;

/** 8 MiB: a multiple of 256 KiB, small enough to sit in a function's memory. */
export const CHUNK_BYTES = 32 * 256 * 1024;

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const CHANNELS_URL = 'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true';
const UPLOAD_URL = 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';

export interface YouTubeConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** The app's Google OAuth client, or null when it is not configured on this deploy. */
export function youtubeConfig(appUrl: string, env: NodeJS.ProcessEnv = process.env): YouTubeConfig | null {
  const clientId = env.YOUTUBE_CLIENT_ID?.trim();
  const clientSecret = env.YOUTUBE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, redirectUri: `${appUrl.replace(/\/+$/, '')}/api/publishing/youtube/callback` };
}

export type YouTubeErrorCode =
  | 'reconnect'      // the grant was revoked or expired: connect again
  | 'no_channel'     // the Google account has no YouTube channel
  | 'quota'          // the API project's daily quota, or the channel's upload limit
  | 'rejected'       // YouTube refused the metadata or the file
  | 'session_gone'   // the resumable session expired: start the upload again
  | 'transient';     // 5xx, network: try again later

export const YOUTUBE_ERROR_TEXT: Record<YouTubeErrorCode, string> = {
  reconnect: 'YouTube access was removed or expired. Connect YouTube again in Settings.',
  no_channel: 'This Google account has no YouTube channel yet. Create one on YouTube, then connect again.',
  quota: "YouTube's daily upload limit was reached. Try again tomorrow.",
  rejected: 'YouTube refused this upload. Check the title, description and tags, then retry.',
  session_gone: 'The upload session expired, so it starts again.',
  transient: 'YouTube did not answer. It will be retried.',
};

export class YouTubeError extends Error {
  constructor(readonly code: YouTubeErrorCode, readonly detail = '') {
    super(YOUTUBE_ERROR_TEXT[code]);
    this.name = 'YouTubeError';
  }
}

export const isRetryable = (e: unknown): boolean =>
  e instanceof YouTubeError ? e.code === 'transient' || e.code === 'session_gone' : true;

export function authorizeUrl(cfg: YouTubeConfig, state: string): string {
  const q = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    scope: YOUTUBE_SCOPES.join(' '),
    access_type: 'offline',
    // Without consent Google returns no refresh token on a second connect.
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `${AUTH_URL}?${q.toString()}`;
}

async function googleReason(res: Response): Promise<string> {
  try {
    const j = (await res.json()) as { error?: unknown; error_description?: unknown };
    if (typeof j.error === 'string') return j.error;
    const err = j.error as { errors?: Array<{ reason?: string }>; status?: string } | undefined;
    return err?.errors?.[0]?.reason ?? err?.status ?? '';
  } catch {
    return '';
  }
}

/** Map a failed Google response to the producer-facing error. */
export async function errorFromResponse(res: Response): Promise<YouTubeError> {
  const reason = await googleReason(res);
  if (res.status >= 500 || (res.status === 429 && !/quota|limit/i.test(reason))) return new YouTubeError('transient', `${res.status} ${reason}`);
  if (reason === 'invalid_grant' || res.status === 401) return new YouTubeError('reconnect', reason);
  if (/youtubeSignupRequired|channelNotFound/i.test(reason)) return new YouTubeError('no_channel', reason);
  if (/quotaExceeded|uploadLimitExceeded|rateLimitExceeded|dailyLimitExceeded/i.test(reason)) return new YouTubeError('quota', reason);
  if (res.status === 404 || res.status === 410) return new YouTubeError('session_gone', reason);
  return new YouTubeError('rejected', `${res.status} ${reason}`);
}

async function call(f: Fetch, url: string, init: RequestInit): Promise<Response> {
  try {
    return await f(url, { ...init, cache: 'no-store' });
  } catch (err) {
    throw new YouTubeError('transient', err instanceof Error ? err.message : 'network');
  }
}

export interface GrantedTokens {
  accessToken: string;
  refreshToken: string | null;
  scopes: string[];
}

export async function exchangeCode(cfg: YouTubeConfig, code: string, f: Fetch = fetch): Promise<GrantedTokens> {
  const res = await call(f, TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: cfg.redirectUri, grant_type: 'authorization_code',
    }).toString(),
  });
  if (!res.ok) throw await errorFromResponse(res);
  const j = (await res.json()) as { access_token?: string; refresh_token?: string; scope?: string };
  if (!j.access_token) throw new YouTubeError('rejected', 'no access token');
  return { accessToken: j.access_token, refreshToken: j.refresh_token ?? null, scopes: (j.scope ?? '').split(' ').filter(Boolean) };
}

export async function refreshAccessToken(cfg: YouTubeConfig, refreshToken: string, f: Fetch = fetch): Promise<string> {
  const res = await call(f, TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken, client_id: cfg.clientId, client_secret: cfg.clientSecret, grant_type: 'refresh_token',
    }).toString(),
  });
  if (!res.ok) {
    const e = await errorFromResponse(res);
    // A refused refresh is never a "bad upload": the grant itself is gone.
    throw e.code === 'rejected' ? new YouTubeError('reconnect', e.detail) : e;
  }
  const j = (await res.json()) as { access_token?: string };
  if (!j.access_token) throw new YouTubeError('reconnect', 'no access token');
  return j.access_token;
}

/** Best effort: tell Google to drop the grant. A failure here never blocks a disconnect. */
export async function revokeGrant(token: string, f: Fetch = fetch): Promise<boolean> {
  try {
    const res = await f(REVOKE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }).toString(),
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface Channel { id: string; title: string; avatarUrl: string | null }

export async function myChannel(accessToken: string, f: Fetch = fetch): Promise<Channel> {
  const res = await call(f, CHANNELS_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw await errorFromResponse(res);
  const j = (await res.json()) as { items?: Array<{ id?: string; snippet?: { title?: string; thumbnails?: Record<string, { url?: string }> } }> };
  const item = j.items?.[0];
  if (!item?.id) throw new YouTubeError('no_channel');
  const thumbs = item.snippet?.thumbnails ?? {};
  const avatar = thumbs.default?.url ?? thumbs.medium?.url ?? null;
  return {
    id: item.id.slice(0, 128),
    title: (item.snippet?.title ?? 'YouTube channel').slice(0, 200) || 'YouTube channel',
    avatarUrl: avatar && avatar.startsWith('https://') ? avatar : null,
  };
}

export interface VideoMetadata {
  title: string;
  description: string;
  tags: string[];
  privacy: Privacy;
  publishAt: string | null;
  madeForKids: boolean;
}

/** The `videos.insert` body. A scheduled video is private until `publishAt`, which YouTube requires. */
export function videoResource(meta: VideoMetadata) {
  return {
    snippet: {
      title: meta.title,
      description: meta.description,
      tags: meta.tags,
      categoryId: YOUTUBE_MUSIC_CATEGORY,
    },
    status: {
      privacyStatus: meta.publishAt ? 'private' : meta.privacy,
      ...(meta.publishAt ? { publishAt: new Date(meta.publishAt).toISOString() } : {}),
      selfDeclaredMadeForKids: meta.madeForKids,
      embeddable: true,
    },
  };
}

export async function startUpload(accessToken: string, meta: VideoMetadata, size: number, f: Fetch = fetch): Promise<string> {
  const res = await call(f, UPLOAD_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': 'video/mp4',
      'X-Upload-Content-Length': String(size),
    },
    body: JSON.stringify(videoResource(meta)),
  });
  if (!res.ok) throw await errorFromResponse(res);
  const location = res.headers.get('location');
  if (!location || !location.startsWith('https://')) throw new YouTubeError('transient', 'no upload location');
  return location;
}

export type ChunkResult = { done: false; received: number } | { done: true; videoId: string };

/** `Range: bytes=0-N` → N + 1 bytes arrived. No header = nothing yet. */
export function receivedFromRange(header: string | null): number {
  const m = header?.match(/bytes=0-(\d+)/);
  return m ? Number(m[1]) + 1 : 0;
}

async function chunkResult(res: Response): Promise<ChunkResult> {
  if (res.status === 308) return { done: false, received: receivedFromRange(res.headers.get('range')) };
  if (res.status === 200 || res.status === 201) {
    const j = (await res.json().catch(() => ({}))) as { id?: string };
    if (!j.id) throw new YouTubeError('transient', 'upload finished without a video id');
    return { done: true, videoId: j.id };
  }
  throw await errorFromResponse(res);
}

/** How much of the file YouTube already has, or that it is finished. */
export async function uploadStatus(uploadUrl: string, accessToken: string, size: number, f: Fetch = fetch): Promise<ChunkResult> {
  const res = await call(f, uploadUrl, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Range': `bytes */${size}`, 'Content-Length': '0' },
  });
  return chunkResult(res);
}

export async function putChunk(
  uploadUrl: string, accessToken: string, chunk: Uint8Array, start: number, size: number, f: Fetch = fetch,
): Promise<ChunkResult> {
  const end = start + chunk.byteLength - 1;
  const res = await call(f, uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'video/mp4',
      'Content-Length': String(chunk.byteLength),
      'Content-Range': `bytes ${start}-${end}/${size}`,
    },
    body: chunk as BodyInit,
  });
  return chunkResult(res);
}

export const watchUrl = (videoId: string): string => `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
