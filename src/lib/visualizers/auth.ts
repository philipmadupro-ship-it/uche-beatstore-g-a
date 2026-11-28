/**
 * Who may act on the visualizer routes: the producer in a browser (cookie
 * session) OR a client holding one of the producer's personal access tokens
 * with the right scope (mig 207).
 *
 * A token is accepted ONLY by routes that ask for one here. Every other route
 * keeps its cookie check, so a leaked plugin or worker token cannot reach
 * sales, contacts, files or settings. A request that presents something
 * shaped like our token is judged as a token and never falls back to a cookie,
 * so a bad token is a 401, not a silent downgrade.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient, requireRowOwnership, type AdminClient, type OwnershipResult } from '@/lib/auth/ownership';
import { isMissingOrgColumn } from '@/lib/auth/org-column';
import { isProducerUserId } from '@/lib/auth/producer';
import { bearerToken, hashToken, judgeToken, looksLikeToken, type TokenRow, type TokenScope } from '@/lib/auth/api-token';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { rateLimitDurable } from '@/lib/security/rate-limit';
import { createLogger } from '@/lib/log';

const log = createLogger('auth.api-token');

const TOUCH_AFTER_MS = 5 * 60_000;
const TOKEN_REQUESTS_PER_MINUTE = 120;

export function failWith(status: number, error: string, extra: Record<string, unknown> = {}): { ok: false; res: NextResponse } {
  return { ok: false, res: NextResponse.json({ error, ...extra }, { status }) };
}

export type TokenAuth = { ok: true; userId: string; admin: AdminClient } | { ok: false; res: NextResponse };

/**
 * Judge a bearer token for `scope`: shape, rate limit, lookup by hash, revoked /
 * expired / scope, and that its owner is still the producer. Never reads a cookie.
 */
export async function authenticateToken(header: string | null, scope: TokenScope): Promise<TokenAuth> {
  const token = bearerToken(header);
  if (!token) return failWith(401, 'Invalid token');
  const hash = hashToken(token);

  if (!(await rateLimitDurable(`apitoken:${hash.slice(0, 16)}`, TOKEN_REQUESTS_PER_MINUTE))) {
    return failWith(429, 'Too many requests');
  }

  const admin = createServiceClient();
  const found = await admin
    .from('api_tokens')
    .select('id, user_id, scopes, expires_at, revoked_at, last_used_at')
    .eq('token_hash', hash)
    .maybeSingle();
  if (found.error) {
    if (isMissingSchema(found.error)) return failWith(503, 'Access tokens need migration 207 applied on Supabase.', { migration: '207' });
    log.error('token lookup failed', { error: found.error.message });
    return failWith(500, 'Could not check the token');
  }
  const row = found.data as (TokenRow & { id: string; last_used_at: string | null }) | null;
  if (!row) return failWith(401, 'Invalid token');
  const verdict = judgeToken(row, scope);
  if (!verdict.ok) return failWith(401, verdict.reason === 'scope' ? 'This token cannot do that' : `Token ${verdict.reason}`);

  // Buyers share Supabase auth; the token's owner must still be the producer.
  if (!(await isProducerUserId(admin, verdict.userId))) return failWith(403, 'Producer account required');

  if (!row.last_used_at || Date.now() - Date.parse(row.last_used_at) > TOUCH_AFTER_MS) {
    // Best effort: never fail a request over a bookkeeping write.
    void Promise.resolve(admin.from('api_tokens').update({ last_used_at: new Date().toISOString() }).eq('id', row.id)).catch(() => undefined);
  }
  return { ok: true, userId: verdict.userId, admin };
}

/** Cookie producer, or a `visualizer:write` token, on a track the caller owns. */
export async function requireTrackAccess(req: NextRequest, trackId: string): Promise<OwnershipResult> {
  const header = req.headers.get('authorization');
  if (!looksLikeToken(header)) return requireRowOwnership('tracks', trackId);

  const auth = await authenticateToken(header, 'visualizer:write');
  if (!auth.ok) return auth;

  // The same ownership rule as requireRowOwnership: own row, never an org row.
  const read = (columns: string) => auth.admin.from('tracks').select(columns).eq('id', trackId).maybeSingle();
  let { data, error } = await read('user_id, org_id');
  if (error && isMissingOrgColumn(error)) ({ data, error } = await read('user_id'));
  const track = data as { user_id?: string | null; org_id?: string | null } | null;
  if (error) return failWith(500, 'Could not check the track');
  if (!track || track.org_id) return failWith(404, 'Not found');
  if (track.user_id !== auth.userId) return failWith(403, 'Forbidden');
  return { ok: true, userId: auth.userId, admin: auth.admin };
}

/** The cloud render worker: a `visualizer:render` token, nothing else (no cookie path). */
export async function requireRenderWorker(req: NextRequest): Promise<TokenAuth> {
  return authenticateToken(req.headers.get('authorization'), 'visualizer:render');
}
