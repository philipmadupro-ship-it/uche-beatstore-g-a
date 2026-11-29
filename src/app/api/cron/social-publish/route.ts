import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { createServiceClient } from '@/lib/auth/ownership';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { runPublication } from '@/lib/publishing/publish-run';
import { duePublicationIds, isMissingSchema, publishDeps } from '@/lib/publishing/store.server';

const log = createLogger('cron.social-publish');
export const runtime = 'nodejs';
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const BUDGET_MS = 240_000;

/**
 * Carries on social uploads (mig 211) that the publish route's after() could
 * not finish: queued rows, and uploading rows whose claim is free or stale.
 * Idempotent: each row is claimed by compare-and-set, so a row another driver
 * holds is skipped. Daily on Vercel (Hobby), every 15 minutes through
 * .github/workflows/frequent-crons.yml.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'CRON_SECRET not configured' }, { status: 500 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isSupabaseConfigured()) return NextResponse.json({ skipped: 'Supabase not configured' });

  const admin = createServiceClient();
  const started = Date.now();
  try {
    const ids = await duePublicationIds(admin, 5);
    const outcomes: Record<string, number> = {};
    for (const id of ids) {
      const left = BUDGET_MS - (Date.now() - started);
      if (left < 20_000) break;
      const r = await runPublication(publishDeps(admin), id, { budgetMs: left - 10_000 });
      outcomes[r.outcome] = (outcomes[r.outcome] ?? 0) + 1;
    }
    log.info('social publish batch', { due: ids.length, ...outcomes });
    return NextResponse.json({ due: ids.length, outcomes });
  } catch (err) {
    if (isMissingSchema(err as { code?: string; message?: string })) return NextResponse.json({ skipped: 'migration 211 not applied' });
    log.error('social publish batch failed', { error: errorMessage(err) });
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}
