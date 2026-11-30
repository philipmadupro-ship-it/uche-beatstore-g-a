import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { isMissingOrgColumn } from '@/lib/auth/org-column';
import { requirePluginToken } from '@/lib/plugin/auth';
import { createLogger } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.plugin.tracks');
const COLUMNS = 'id, title, bpm, key, scale, duration_seconds, store_listed, created_at';

/**
 * GET /api/plugin/tracks?q=night&limit=20 → { tracks } — the producer's OWN
 * tracks (never an org's), newest first, so the plugin can send a new version
 * or a video to one. Titles and numbers only: no storage reference.
 */
export async function GET(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ tracks: [] });
  const auth = await requirePluginToken(req);
  if (!auth.ok) return auth.res;

  const q = (req.nextUrl.searchParams.get('q') ?? '').replace(/[%_,()]/g, ' ').trim().slice(0, 80);
  const limit = Math.min(Math.max(Number.parseInt(req.nextUrl.searchParams.get('limit') ?? '20', 10) || 20, 1), 50);
  const run = (withOrg: boolean) => {
    let query = auth.admin.from('tracks').select(COLUMNS).eq('user_id', auth.userId);
    if (withOrg) query = query.is('org_id', null);
    if (q) query = query.ilike('title', `%${q}%`);
    return query.order('created_at', { ascending: false }).limit(limit);
  };
  let { data, error } = await run(true);
  if (error && isMissingOrgColumn(error)) ({ data, error } = await run(false));
  if (error) {
    log.error('list failed', { error: error.message });
    return NextResponse.json({ error: 'Could not load tracks' }, { status: 500 });
  }
  return NextResponse.json({ tracks: data ?? [] });
}
