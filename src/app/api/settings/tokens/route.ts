import { NextRequest, NextResponse } from 'next/server';
import { requireProducer } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { ApiTokenCreateBodySchema } from '@/lib/contracts';
import { generateToken, MAX_ACTIVE_TOKENS } from '@/lib/auth/api-token';
import { toTokenView, TOKEN_COLUMNS, isActiveToken, type TokenListRow } from '@/lib/auth/api-token-view';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { createLogger } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.settings.tokens');

const notReady = () =>
  NextResponse.json({ error: 'Access tokens need migration 207 applied on Supabase.', migration: '207', schemaReady: false }, { status: 503 });

/**
 * Personal access tokens are managed from the browser session ONLY (requireProducer
 * reads the cookie): a token can never list, mint or revoke tokens.
 */

/** GET /api/settings/tokens — the producer's active tokens (never the secret or hash). */
export async function GET() {
  if (!isSupabaseConfigured()) return NextResponse.json({ schemaReady: false, tokens: [] });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const { data, error } = await auth.admin
    .from('api_tokens')
    .select(TOKEN_COLUMNS)
    .eq('user_id', auth.userId)
    .is('revoked_at', null)
    .order('created_at', { ascending: false });
  if (error) {
    if (isMissingSchema(error)) return NextResponse.json({ schemaReady: false, tokens: [] });
    log.error('list failed', { error: error.message });
    return NextResponse.json({ error: 'Could not load tokens' }, { status: 500 });
  }
  const now = Date.now();
  const tokens = ((data ?? []) as unknown as TokenListRow[]).filter((r) => isActiveToken(r, now)).map(toTokenView);
  return NextResponse.json({ schemaReady: true, tokens });
}

/** POST /api/settings/tokens { name, scopes?, expires_in_days? } → { token, view } — the secret is returned once. */
export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Tokens need Supabase.' }, { status: 501 });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, ApiTokenCreateBodySchema);
  if (!parsed.ok) return parsed.res;

  const existing = await auth.admin
    .from('api_tokens')
    .select(TOKEN_COLUMNS)
    .eq('user_id', auth.userId)
    .is('revoked_at', null);
  if (existing.error) {
    if (isMissingSchema(existing.error)) return notReady();
    log.error('count failed', { error: existing.error.message });
    return NextResponse.json({ error: 'Could not create the token' }, { status: 500 });
  }
  const active = ((existing.data ?? []) as unknown as TokenListRow[]).filter((r) => isActiveToken(r, Date.now())).length;
  if (active >= MAX_ACTIVE_TOKENS) {
    return NextResponse.json({ error: `You already have ${MAX_ACTIVE_TOKENS} active tokens. Revoke one first.` }, { status: 409 });
  }

  const { token, hash, prefix } = generateToken();
  const days = parsed.data.expires_in_days;
  const { data, error } = await auth.admin
    .from('api_tokens')
    .insert({
      user_id: auth.userId,
      name: parsed.data.name,
      token_hash: hash,
      token_prefix: prefix,
      scopes: parsed.data.scopes ?? ['visualizer:write'],
      expires_at: days ? new Date(Date.now() + days * 86_400_000).toISOString() : null,
    })
    .select(TOKEN_COLUMNS)
    .single();
  if (error || !data) {
    log.error('insert failed', { error: error?.message });
    return NextResponse.json({ error: 'Could not create the token' }, { status: 500 });
  }
  const res = NextResponse.json({ token, view: toTokenView(data as unknown as TokenListRow) }, { status: 201 });
  res.headers.set('cache-control', 'no-store');
  return res;
}
