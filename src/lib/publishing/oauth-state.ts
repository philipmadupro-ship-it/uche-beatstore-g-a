/**
 * The `state` of a social OAuth round trip. It must prove, when Google sends
 * the producer back, that THIS producer started THIS connect in THIS browser
 * in the last 10 minutes; otherwise anyone could hand the callback a code for
 * their own channel (login CSRF) and the producer would publish to it.
 *
 *   state  = base64url(JSON{ u: user id, p: platform, n: nonce, e: expiry ms }) + "." + HMAC
 *   cookie = the same nonce, httpOnly, SameSite=Lax, path /api/publishing, 10 min
 *
 * The callback checks the HMAC, the expiry, that the signed-in user is `u`,
 * and that the cookie holds `n`. The cookie is cleared whatever the outcome.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { tokenSecrets, TokenSecretUnavailableError } from './token-box';

export const STATE_COOKIE = 'social_oauth_nonce';
export const STATE_TTL_MS = 10 * 60_000;

const INFO = 'beatstore/social-oauth-state/v1';

interface StatePayload { u: string; p: string; n: string; e: number }

const sign = (secret: string, body: string) => createHmac('sha256', `${INFO}:${secret}`).update(body).digest('base64url');

export function createOAuthState(
  userId: string,
  platform: string,
  now: number = Date.now(),
  env: NodeJS.ProcessEnv = process.env,
): { state: string; nonce: string } {
  const [secret] = tokenSecrets(env);
  if (!secret) throw new TokenSecretUnavailableError();
  const nonce = randomBytes(18).toString('base64url');
  const body = Buffer.from(JSON.stringify({ u: userId, p: platform, n: nonce, e: now + STATE_TTL_MS } satisfies StatePayload)).toString('base64url');
  return { state: `${body}.${sign(secret, body)}`, nonce };
}

export type StateVerdict =
  | { ok: true }
  | { ok: false; reason: 'malformed' | 'signature' | 'expired' | 'user' | 'platform' | 'browser' };

export function verifyOAuthState(
  state: string | null | undefined,
  expect: { userId: string; platform: string; cookieNonce: string | null | undefined },
  now: number = Date.now(),
  env: NodeJS.ProcessEnv = process.env,
): StateVerdict {
  if (!state || state.length > 1024) return { ok: false, reason: 'malformed' };
  const dot = state.indexOf('.');
  if (dot <= 0) return { ok: false, reason: 'malformed' };
  const body = state.slice(0, dot);
  const sig = Buffer.from(state.slice(dot + 1));
  const good = tokenSecrets(env).some((secret) => {
    const want = Buffer.from(sign(secret, body));
    return want.length === sig.length && timingSafeEqual(want, sig);
  });
  if (!good) return { ok: false, reason: 'signature' };
  let payload: StatePayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as StatePayload;
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (typeof payload?.e !== 'number' || typeof payload.n !== 'string') return { ok: false, reason: 'malformed' };
  if (payload.e < now) return { ok: false, reason: 'expired' };
  if (payload.u !== expect.userId) return { ok: false, reason: 'user' };
  if (payload.p !== expect.platform) return { ok: false, reason: 'platform' };
  const cookie = Buffer.from(expect.cookieNonce ?? '');
  const nonce = Buffer.from(payload.n);
  if (cookie.length !== nonce.length || !timingSafeEqual(cookie, nonce)) return { ok: false, reason: 'browser' };
  return { ok: true };
}
