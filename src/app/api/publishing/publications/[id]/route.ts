import { NextRequest, NextResponse, after } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { requireProducer } from '@/lib/auth/ownership';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { isUUID } from '@/lib/uuid';
import { runPublication } from '@/lib/publishing/publish-run';
import { isMissingSchema, notReadyBody, publishDeps } from '@/lib/publishing/store.server';
import { PUBLICATION_VIEW_COLUMNS, toPublicationView, type PublicationViewRow } from '@/lib/publishing/view';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const log = createLogger('api.publishing.publications.id');

async function load(id: string) {
  if (!isUUID(id)) return { res: NextResponse.json({ error: 'Not found' }, { status: 404 }) } as const;
  if (!isSupabaseConfigured()) return { res: NextResponse.json(notReadyBody, { status: 503 }) } as const;
  const auth = await requireProducer();
  if (!auth.ok) return { res: auth.res } as const;
  const read = await auth.admin
    .from('social_publications')
    .select(PUBLICATION_VIEW_COLUMNS)
    .eq('id', id)
    .eq('user_id', auth.userId)
    .maybeSingle();
  if (read.error) {
    if (isMissingSchema(read.error)) return { res: NextResponse.json(notReadyBody, { status: 503 }) } as const;
    throw read.error;
  }
  if (!read.data) return { res: NextResponse.json({ error: 'Not found' }, { status: 404 }) } as const;
  return { auth, row: read.data as unknown as PublicationViewRow } as const;
}

/** GET — one publication's progress (the form polls it while an upload runs). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const r = await load(id);
    if ('res' in r) return r.res;
    return NextResponse.json({ publication: toPublicationView(r.row) }, { headers: { 'cache-control': 'private, no-store' } });
  } catch (err) {
    log.error('read failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not load the upload' }, { status: 500 });
  }
}

/**
 * POST { action: "retry" } — put a failed upload back in the queue and start
 * it. The attempt count starts again; the resumable session is kept, so a
 * retry carries on from where YouTube stopped when it can.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { action?: unknown } | null;
  if (body?.action !== 'retry') return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  try {
    const r = await load(id);
    if ('res' in r) return r.res;
    if (r.row.status !== 'failed') return NextResponse.json({ error: 'Only a failed upload can be retried.' }, { status: 409 });
    const { admin, userId } = r.auth;
    const upd = await admin
      .from('social_publications')
      .update({ status: 'queued', attempts: 0, error: null, locked_at: null, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId)
      .eq('status', 'failed')
      .select(PUBLICATION_VIEW_COLUMNS)
      .maybeSingle();
    if (upd.error) throw upd.error;
    if (!upd.data) return NextResponse.json({ error: 'Only a failed upload can be retried.' }, { status: 409 });
    after(async () => {
      try { await runPublication(publishDeps(admin), id, { budgetMs: 240_000 }); } catch (err) {
        log.error('retry run failed', { id, error: errorMessage(err) });
      }
    });
    return NextResponse.json({ publication: toPublicationView(upd.data as unknown as PublicationViewRow) }, { status: 202 });
  } catch (err) {
    log.error('retry failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not retry the upload' }, { status: 500 });
  }
}

/**
 * DELETE — cancel an upload that has not finished, or clear a failed one from
 * the list. A published video is never touched here: it lives on YouTube,
 * and is removed there.
 */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const r = await load(id);
    if ('res' in r) return r.res;
    if (r.row.status === 'published') return NextResponse.json({ error: 'This video is on YouTube. Remove it there.' }, { status: 409 });
    const { admin, userId } = r.auth;
    const upd = await admin
      .from('social_publications')
      .update({ status: 'canceled', upload_url: null, locked_at: null, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId)
      .neq('status', 'published');
    if (upd.error) throw upd.error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    log.error('cancel failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not cancel the upload' }, { status: 500 });
  }
}
