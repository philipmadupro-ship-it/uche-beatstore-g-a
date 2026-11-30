import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { requireProducer } from '@/lib/auth/ownership';
import { getAppUrl } from '@/lib/env';
import { createLogger } from '@/lib/log';
import { isMissingSchema } from '@/lib/publishing/store.server';
import { PLATFORM_INFO } from '@/lib/publishing/platforms';
import { youtubeConfig } from '@/lib/publishing/youtube';
import { ACCOUNT_VIEW_COLUMNS, toAccountView, type AccountRow } from '@/lib/publishing/view';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.publishing.accounts');

/**
 * GET /api/publishing/accounts — the producer's connected social accounts
 * (never a token), which platforms this deploy can connect, and whether
 * migration 211 is applied.
 */
export async function GET() {
  const configured = { youtube: youtubeConfig(getAppUrl()) !== null };
  const base = { platforms: PLATFORM_INFO, configured };
  if (!isSupabaseConfigured()) return NextResponse.json({ ...base, schemaReady: false, accounts: [] });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const { data, error } = await auth.admin
    .from('social_accounts')
    .select(ACCOUNT_VIEW_COLUMNS)
    .eq('user_id', auth.userId)
    .order('connected_at', { ascending: true });
  if (error) {
    if (isMissingSchema(error)) return NextResponse.json({ ...base, schemaReady: false, accounts: [] });
    log.error('list failed', { error: error.message });
    return NextResponse.json({ error: 'Could not load connected accounts' }, { status: 500 });
  }
  return NextResponse.json({
    ...base,
    schemaReady: true,
    accounts: ((data ?? []) as unknown as AccountRow[]).map(toAccountView),
  }, { headers: { 'cache-control': 'private, no-store' } });
}
