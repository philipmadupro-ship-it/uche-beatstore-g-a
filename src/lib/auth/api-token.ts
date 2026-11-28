/**
 * Personal access tokens (mig 207), pure parts. A token is `u2c_` + 43
 * base64url characters (256 bits). Only its SHA-256 is stored.
 *
 * A token is never a general credential: it carries scopes, and only the
 * routes that ask for a scope accept one at all (lib/visualizers/auth.ts).
 */
import { createHash, randomBytes } from 'node:crypto';

export const TOKEN_PREFIX = 'u2c_';
/** `visualizer:write` sends / lists / deletes beat videos; `visualizer:render` lets the cloud render worker claim jobs. */
export const TOKEN_SCOPES = ['visualizer:write', 'visualizer:render'] as const;
export type TokenScope = (typeof TOKEN_SCOPES)[number];
export const MAX_ACTIVE_TOKENS = 10;

const TOKEN_SHAPE = /^u2c_[A-Za-z0-9_-]{43}$/;

export function generateToken(): { token: string; hash: string; prefix: string } {
  const token = TOKEN_PREFIX + randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token), prefix: token.slice(0, 8) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** The token in an `Authorization: Bearer u2c_…` header, or null (any other credential is not ours). */
export function bearerToken(header: string | null | undefined): string | null {
  if (!header) return null;
  const m = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return m && TOKEN_SHAPE.test(m[1]) ? m[1] : null;
}

/** Does the Authorization header present something that looks like one of ours? */
export function looksLikeToken(header: string | null | undefined): boolean {
  return !!header && /^Bearer\s+u2c_/i.test(header.trim());
}

export interface TokenRow {
  user_id: string;
  scopes: string[];
  expires_at: string | null;
  revoked_at: string | null;
}

export type TokenVerdict = { ok: true; userId: string } | { ok: false; reason: 'revoked' | 'expired' | 'scope' };

export function judgeToken(row: TokenRow, scope: TokenScope, now = Date.now()): TokenVerdict {
  if (row.revoked_at) return { ok: false, reason: 'revoked' };
  if (row.expires_at && Date.parse(row.expires_at) <= now) return { ok: false, reason: 'expired' };
  if (!row.scopes.includes(scope)) return { ok: false, reason: 'scope' };
  return { ok: true, userId: row.user_id };
}
