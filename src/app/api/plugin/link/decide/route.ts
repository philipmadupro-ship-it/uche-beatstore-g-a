import { NextRequest, NextResponse } from 'next/server';
import { requireProducer, type AdminClient } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { PluginLinkDecideBodySchema } from '@/lib/contracts';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { createLogger } from '@/lib/log';
import { isDecidable, normalizeUserCode } from '@/lib/plugin/link';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.plugin.link.decide');

/**
 * The /link page, in the producer's browser session ONLY (requireProducer
 * reads the cookie): a token can never approve a sign-in.
 *
 * GET  ?code=ABCD-EFGH → { request: { client_name, expires_at } } for an open request, else 404
 * POST { code, approve } → { status: 'approved' | 'denied' }
 */
function findOpen(admin: AdminClient, code: string) {
  return admin
    .from('plugin_link_requests')
    .select('id, status, expires_at, client_name')
    .eq('user_code', code)
    .eq('status', 'pending')
    .maybeSingle();
}

export async function GET(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Plugin sign-in needs Supabase.' }, { status: 501 });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const code = normalizeUserCode(req.nextUrl.searchParams.get('code'));
  if (!code) return NextResponse.json({ error: 'That code is not valid.' }, { status: 400 });
  const { data, error } = await findOpen(auth.admin, code);
  if (error) {
    if (isMissingSchema(error)) return NextResponse.json({ error: 'Plugin sign-in needs migration 210 applied on Supabase.', migration: '210' }, { status: 503 });
    log.error('lookup failed', { error: error.message });
    return NextResponse.json({ error: 'Could not check the code' }, { status: 500 });
  }
  const row = data as { status: 'pending'; expires_at: string; client_name: string } | null;
  if (!row || !isDecidable(row)) return NextResponse.json({ error: 'That code has expired or was already used. Ask the plugin for a new one.' }, { status: 404 });
  return NextResponse.json({ request: { code, client_name: row.client_name, expires_at: row.expires_at } });
}

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Plugin sign-in needs Supabase.' }, { status: 501 });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, PluginLinkDecideBodySchema);
  if (!parsed.ok) return parsed.res;
  const code = normalizeUserCode(parsed.data.code);
  if (!code) return NextResponse.json({ error: 'That code is not valid.' }, { status: 400 });

  const { data, error } = await findOpen(auth.admin, code);
  if (error) {
    if (isMissingSchema(error)) return NextResponse.json({ error: 'Plugin sign-in needs migration 210 applied on Supabase.', migration: '210' }, { status: 503 });
    return NextResponse.json({ error: 'Could not check the code' }, { status: 500 });
  }
  const row = data as { id: string; status: 'pending'; expires_at: string } | null;
  if (!row || !isDecidable(row)) return NextResponse.json({ error: 'That code has expired or was already used. Ask the plugin for a new one.' }, { status: 404 });

  const status = parsed.data.approve ? 'approved' : 'denied';
  const upd = await auth.admin
    .from('plugin_link_requests')
    .update({ status, user_id: parsed.data.approve ? auth.userId : null, decided_at: new Date().toISOString() })
    .eq('id', row.id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();
  if (upd.error || !upd.data) return NextResponse.json({ error: 'That code was already used.' }, { status: 409 });
  return NextResponse.json({ status });
}
