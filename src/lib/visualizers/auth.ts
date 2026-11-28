/**
 * Who may touch a track's visualizers: the producer in a browser (cookie
 * session, exactly requireRowOwnership) OR a client holding one of the
 * producer's personal access tokens with the `visualizer:write` scope (mig 207).
 *
 * A token is accepted ONLY here. Every other route keeps its cookie check, so
 * a leaked plugin token cannot reach sales, contacts, files or settings. A
 * request that presents something shaped like our token is judged as a token
 * and never falls back to a cookie, so a bad token is a 401, not a silent
 * downgrade.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient, requireRowOwnership, type OwnershipResult } from '@/lib/auth/ownership';
import { isMissingOrgColumn } from '@/lib/auth/org-column';
import { isProducerUserId } from '@/lib/auth/producer';
import { bearerToken, hashToken, judgeToken, looksLikeToken, type TokenRow } from '@/lib/auth/api-token';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { rateLimitDurable } from '@/lib/security/rate-limit';
import { createLogger } from '@/lib/log';

const log = createLogger('auth.api-token');

const TOUCH_AFTER_MS = 5 * 60_000;
const TOKEN_REQUESTS_PER_MINUTE = 120;

function fail(status: number, error: string, extra: Record<string, unknown> = {}): { ok: false; res: NextResponse } {
  return { ok: false, res: NextResponse.json({ error, ...extra }, { status }) };
}

export async function requireTrackAccess(req: NextRequest, trackId: string): Promise<OwnershipResult> {
  const header = req.headers.get('authorization');
  if (!looksLikeToken(header)) return requireRowOwnership('tracks', trackId);

  const token = bearerToken(header);
  if (!token) return fail(401, 'Invalid token');
  const hash = hashToken(token);

  if (!(await rateLimitDurable(`apitoken:${hash.slice(0, 16)}`, TOKEN_REQUESTS_PER_MINUTE))) {
    return fail(429, 'Too many requests');
  }

  const admin = createServiceClient();
  const found = await admin
    .from('api_tokens')
    .select('id, user_id, scopes, expires_at, revoked_at, last_used_at')
    .eq('token_hash', hash)
    .maybeSingle();
  if (found.error) {
    if (isMissingSchema(found.error)) return fail(503, 'Access tokens need migration 207 applied on Supabase.', { migration: '207' });
    log.error('token lookup failed', { error: found.error.message });
    return fail(500, 'Could not check the token');
  }
  const row = found.data as (TokenRow & { id: string; last_used_at: string | null }) | null;
  if (!row) return fail(401, 'Invalid token');
  const verdict = judgeToken(row, 'visualizer:write');
  if (!verdict.ok) return fail(401, verdict.reason === 'scope' ? 'This token cannot do that' : `Token ${verdict.reason}`);

  // Buyers share Supabase auth; the token's owner must still be the producer.
  if (!(await isProducerUserId(admin, verdict.userId))) return fail(403, 'Producer account required');

  // The same ownership rule as requireRowOwnership: own row, never an org row.
  const read = (columns: string) => admin.from('tracks').select(columns).eq('id', trackId).maybeSingle();
  let { data, error } = await read('user_id, org_id');
  if (error && isMissingOrgColumn(error)) ({ data, error } = await read('user_id'));
  const track = data as { user_id?: string | null; org_id?: string | null } | null;
  if (error) return fail(500, 'Could not check the track');
  if (!track || track.org_id) return fail(404, 'Not found');
  if (track.user_id !== verdict.userId) return fail(403, 'Forbidden');

  if (!row.last_used_at || Date.now() - Date.parse(row.last_used_at) > TOUCH_AFTER_MS) {
    // Best effort: never fail a request over a bookkeeping write.
    void Promise.resolve(admin.from('api_tokens').update({ last_used_at: new Date().toISOString() }).eq('id', row.id)).catch(() => undefined);
  }
  return { ok: true, userId: verdict.userId, admin };
}
