import { createHmac, timingSafeEqual } from 'crypto';

// Long enough for a writing session on a FULL track. Shares play the whole
// beat by default (lib/share/playback), and a player that seeks or loops
// fetches new byte ranges from this same URL, so a 15-minute grant cut a
// rapper off mid-session. Revocation and expiry do not depend on this TTL:
// every media request re-resolves the share and runs the lifecycle gate.
const GRANT_TTL_SECONDS = 4 * 60 * 60;

/** The server's HMAC secret for signed share grants (also keys portal sign-in: lib/artist-portal/sign-in). */
export function shareSigningSecret(): string {
  return signingSecret();
}

function signingSecret(): string {
  const secret = process.env.SHARE_MEDIA_TOKEN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (secret) return secret;
  if (process.env.NODE_ENV !== 'production') return 'antigravity-local-share-media';
  throw new Error('SHARE_MEDIA_TOKEN_SECRET is not configured');
}

function signature(token: string, trackId: string, expires: number): string {
  return createHmac('sha256', signingSecret())
    .update(`${token}\0${trackId}\0${expires}`)
    .digest('base64url');
}

export function signedSharePreviewUrl(token: string, trackId: string): string {
  const expires = Math.floor(Date.now() / 1000) + GRANT_TTL_SECONDS;
  const sig = signature(token, trackId, expires);
  return `/api/share/${encodeURIComponent(token)}/preview/${encodeURIComponent(trackId)}?expires=${expires}&sig=${encodeURIComponent(sig)}`;
}

export function signedSharePeaksUrl(token: string, trackId: string): string {
  const expires = Math.floor(Date.now() / 1000) + GRANT_TTL_SECONDS;
  const sig = signature(token, trackId, expires);
  return `/api/share/${encodeURIComponent(token)}/peaks/${encodeURIComponent(trackId)}?expires=${expires}&sig=${encodeURIComponent(sig)}`;
}

/**
 * A signed grant for a share / portal visualizer video. `subject` is
 * `videoGrantSubject(vizId, download)` (lib/visualizers/shared), so a watch
 * grant cannot be replayed as a download. `path` is the unsigned route.
 */
export function signedShareVideoUrl(path: string, token: string, subject: string): string {
  const expires = Math.floor(Date.now() / 1000) + GRANT_TTL_SECONDS;
  const sig = signature(token, subject, expires);
  const download = subject.startsWith('video-dl:');
  return `${path}?${download ? 'download=1&' : ''}expires=${expires}&sig=${encodeURIComponent(sig)}`;
}

export function verifyShareMediaGrant(
  token: string,
  trackId: string,
  expiresRaw: string | null,
  provided: string | null,
): boolean {
  const expires = Number(expiresRaw);
  if (!provided || !Number.isInteger(expires) || expires < Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expected = signature(token, trackId, expires);
  const actualBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}
