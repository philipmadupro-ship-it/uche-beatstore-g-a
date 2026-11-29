import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient, isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { PluginLinkPollBodySchema } from '@/lib/contracts';
import { generateToken, MAX_ACTIVE_TOKENS } from '@/lib/auth/api-token';
import { isActiveToken } from '@/lib/auth/api-token-view';
import { rateLimitDurable } from '@/lib/security/rate-limit';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { createLogger } from '@/lib/log';
import { PLUGIN_TOKEN_DAYS, PLUGIN_TOKEN_SCOPES, hashDeviceCode, judgePoll, type LinkRow } from '@/lib/plugin/link';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.plugin.link.poll');

const answer = (status: number, body: Record<string, unknown>) => {
  const res = NextResponse.json(body, { status });
  res.headers.set('cache-control', 'no-store');
  return res;
};

/**
 * POST /api/plugin/link/poll { device_code }
 *   202 { status: 'pending' } · 429 { status: 'slow_down' }
 *   200 { status: 'approved', token, scopes, expires_at } — once
 *   403 { status: 'denied' } · 410 { status: 'expired' | 'used' }
 *
 * The token is minted here, at the moment it is handed over, so no plaintext
 * token is ever stored. The approved → consumed flip is a compare-and-set:
 * two polls racing get one token between them.
 */
export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) return answer(501, { error: 'Plugin sign-in needs Supabase.' });
  const parsed = await readBody(req, PluginLinkPollBodySchema);
  if (!parsed.ok) return parsed.res;
  const hash = hashDeviceCode(parsed.data.device_code);
  if (!(await rateLimitDurable(`plugin-poll:${hash.slice(0, 16)}`, 40))) return answer(429, { status: 'slow_down' });

  const admin = createServiceClient();
  const found = await admin
    .from('plugin_link_requests')
    .select('id, status, expires_at, user_id, last_poll_at, client_name')
    .eq('device_code_hash', hash)
    .maybeSingle();
  if (found.error) {
    if (isMissingSchema(found.error)) return answer(503, { error: 'Plugin sign-in needs migration 210 applied on Supabase.', migration: '210' });
    log.error('lookup failed', { error: found.error.message });
    return answer(500, { error: 'Could not check sign-in' });
  }
  const row = found.data as (LinkRow & { id: string; client_name: string }) | null;
  if (!row) return answer(410, { status: 'expired' });

  const verdict = judgePoll(row);
  if (verdict.kind === 'pending' || verdict.kind === 'slow_down') {
    void Promise.resolve(admin.from('plugin_link_requests').update({ last_poll_at: new Date().toISOString() }).eq('id', row.id)).catch(() => undefined);
    return verdict.kind === 'pending' ? answer(202, { status: 'pending' }) : answer(429, { status: 'slow_down' });
  }
  if (verdict.kind === 'denied') return answer(403, { status: 'denied' });
  if (verdict.kind !== 'issue') return answer(410, { status: verdict.kind });

  const flip = await admin
    .from('plugin_link_requests')
    .update({ status: 'consumed' })
    .eq('id', row.id)
    .eq('status', 'approved')
    .select('id')
    .maybeSingle();
  if (flip.error || !flip.data) return answer(410, { status: 'used' });
  const putBack = () =>
    Promise.resolve(admin.from('plugin_link_requests').update({ status: 'approved' }).eq('id', row.id)).catch(() => undefined);

  const active = await admin.from('api_tokens').select('id, expires_at').eq('user_id', verdict.userId).is('revoked_at', null);
  const count = ((active.data ?? []) as Array<{ expires_at: string | null }>).filter((r) => isActiveToken(r)).length;
  if (count >= MAX_ACTIVE_TOKENS) {
    await putBack();
    return answer(409, { status: 'pending', error: `This account already has ${MAX_ACTIVE_TOKENS} active tokens. Revoke one in Settings → Access tokens, then try again.` });
  }

  const { token, hash: tokenHash, prefix } = generateToken();
  const expiresAt = new Date(Date.now() + PLUGIN_TOKEN_DAYS * 86_400_000).toISOString();
  const minted = await admin
    .from('api_tokens')
    .insert({
      user_id: verdict.userId,
      name: row.client_name,
      token_hash: tokenHash,
      token_prefix: prefix,
      scopes: PLUGIN_TOKEN_SCOPES,
      expires_at: expiresAt,
    })
    .select('id')
    .single();
  if (minted.error || !minted.data) {
    await putBack();
    log.error('token insert failed', { error: minted.error?.message });
    return answer(500, { error: 'Could not finish sign-in' });
  }
  void Promise.resolve(
    admin.from('plugin_link_requests').update({ token_id: (minted.data as { id: string }).id }).eq('id', row.id),
  ).catch(() => undefined);
  return answer(200, { status: 'approved', token, scopes: PLUGIN_TOKEN_SCOPES, expires_at: expiresAt });
}
