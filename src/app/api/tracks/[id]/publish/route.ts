import { NextRequest, NextResponse, after } from 'next/server';
import { isSupabaseConfigured, requireRowOwnership } from '@/lib/db';
import { getAppUrl } from '@/lib/env';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { readBody } from '@/lib/validate';
import { PublishBodySchema } from '@/lib/publishing/contracts';
import { buildPublishCopy, checkCopy, fitTags, sanitizeDescription, sanitizeTitle } from '@/lib/publishing/metadata';
import { DAILY_PUBLISH_LIMIT, runPublication } from '@/lib/publishing/publish-run';
import { isMissingSchema, loadBeatFacts, notReadyBody, publishDeps } from '@/lib/publishing/store.server';
import { youtubeConfig } from '@/lib/publishing/youtube';
import {
  ACCOUNT_VIEW_COLUMNS, PUBLICATION_VIEW_COLUMNS, toAccountView, toPublicationView,
  type AccountRow, type PublicationViewRow,
} from '@/lib/publishing/view';
import { VISUALIZER_COLUMNS, toVisualizerView, type VisualizerRow } from '@/lib/visualizers/view';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// The first run of the upload happens in after(); it stops cleanly inside this.
export const maxDuration = 300;

const log = createLogger('api.tracks.publish');

/**
 * GET /api/tracks/[id]/publish — everything the publish form needs: the copy
 * the store gives this beat (title, description, tags), its videos, the
 * connected account, and the beat's publish history. Never a token or an
 * upload URL.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ ...notReadyBody }, { status: 200 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  const { admin, userId } = auth;

  try {
    const beat = await loadBeatFacts(admin, userId, id);
    if (!beat) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const [videos, accounts, pubs] = await Promise.all([
      admin.from('track_visualizers').select(VISUALIZER_COLUMNS).eq('track_id', id).eq('user_id', userId).order('created_at', { ascending: false }),
      admin.from('social_accounts').select(ACCOUNT_VIEW_COLUMNS).eq('user_id', userId),
      admin.from('social_publications').select(PUBLICATION_VIEW_COLUMNS).eq('track_id', id).eq('user_id', userId).order('created_at', { ascending: false }).limit(20),
    ]);
    const videosReady = !videos.error;
    if (videos.error && !isMissingSchema(videos.error)) throw videos.error;
    const schemaReady = !accounts.error && !pubs.error;
    for (const e of [accounts.error, pubs.error]) if (e && !isMissingSchema(e)) throw e;

    return NextResponse.json({
      schemaReady,
      videosReady,
      configured: { youtube: youtubeConfig(getAppUrl()) !== null },
      track: {
        id: beat.track.id,
        title: beat.track.title,
        storeListed: !!beat.track.store_listed,
        coverUrl: beat.track.cover_url && /^https:\/\//.test(beat.track.cover_url) ? beat.track.cover_url : null,
      },
      facts: beat.facts,
      suggested: buildPublishCopy(beat.facts),
      videos: ((videos.data ?? []) as unknown as VisualizerRow[]).map(toVisualizerView),
      accounts: schemaReady ? ((accounts.data ?? []) as unknown as AccountRow[]).map(toAccountView) : [],
      publications: schemaReady ? ((pubs.data ?? []) as unknown as PublicationViewRow[]).map(toPublicationView) : [],
    }, { headers: { 'cache-control': 'private, no-store' } });
  } catch (err) {
    log.error('load failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not load the publish form' }, { status: 500 });
  }
}

/**
 * POST /api/tracks/[id]/publish { platform, visualizer_id, title, description, tags, privacy, publish_at?, made_for_kids }
 *
 * Queues one upload and starts it in after(); the `social-publish` cron
 * carries on any upload a function could not finish. The copy is cleaned and
 * re-checked against YouTube's limits here, whatever the form sent.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json(notReadyBody, { status: 503 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, PublishBodySchema);
  if (!parsed.ok) return parsed.res;
  const body = parsed.data;
  const { admin, userId } = auth;

  if (!youtubeConfig(getAppUrl())) {
    return NextResponse.json({ error: 'YouTube is not set up on this site yet.' }, { status: 503 });
  }

  const title = sanitizeTitle(body.title);
  const description = sanitizeDescription(body.description);
  const tags = fitTags(body.tags);
  const publishAt = body.publish_at ?? null;
  const problems = checkCopy({ title, description, tags, publishAt });
  if (problems.length) return NextResponse.json({ error: problems[0].message, problems }, { status: 400 });

  try {
    const account = await admin
      .from('social_accounts')
      .select('id, status')
      .eq('user_id', userId)
      .eq('platform', body.platform)
      .maybeSingle();
    if (account.error) {
      if (isMissingSchema(account.error)) return NextResponse.json(notReadyBody, { status: 503 });
      throw account.error;
    }
    const acc = account.data as { id: string; status: string } | null;
    if (!acc) return NextResponse.json({ error: 'Connect YouTube in Settings first.', needsConnect: true }, { status: 409 });
    if (acc.status !== 'active') return NextResponse.json({ error: 'YouTube access expired. Connect YouTube again in Settings.', needsConnect: true }, { status: 409 });

    const video = await admin
      .from('track_visualizers')
      .select('id')
      .eq('id', body.visualizer_id)
      .eq('track_id', id)
      .eq('user_id', userId)
      .maybeSingle();
    if (video.error) throw video.error;
    if (!video.data) return NextResponse.json({ error: 'That video is not one of this beat’s.' }, { status: 404 });

    const open = await admin
      .from('social_publications')
      .select('id')
      .eq('user_id', userId)
      .eq('track_id', id)
      .eq('platform', body.platform)
      .in('status', ['queued', 'uploading'])
      .limit(1);
    if (open.error) throw open.error;
    if ((open.data ?? []).length) return NextResponse.json({ error: 'This beat is already being uploaded. Wait for it to finish.' }, { status: 409 });

    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const recent = await admin
      .from('social_publications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('platform', body.platform)
      .neq('status', 'canceled')
      .gte('created_at', since);
    if (recent.error) throw recent.error;
    if ((recent.count ?? 0) >= DAILY_PUBLISH_LIMIT) {
      return NextResponse.json({ error: `YouTube allows about ${DAILY_PUBLISH_LIMIT} uploads a day from this site. Try again tomorrow.` }, { status: 429 });
    }

    const ins = await admin.from('social_publications').insert({
      user_id: userId,
      track_id: id,
      visualizer_id: body.visualizer_id,
      account_id: acc.id,
      platform: body.platform,
      status: 'queued',
      title,
      description,
      tags,
      privacy: publishAt ? 'private' : body.privacy,
      publish_at: publishAt,
      made_for_kids: body.made_for_kids,
    }).select(PUBLICATION_VIEW_COLUMNS).single();
    if (ins.error || !ins.data) throw ins.error ?? new Error('no row');
    const row = ins.data as unknown as PublicationViewRow;

    after(async () => {
      try {
        await runPublication(publishDeps(admin), row.id, { budgetMs: 240_000 });
      } catch (err) {
        log.error('first run failed', { id: row.id, error: errorMessage(err) });
      }
    });
    return NextResponse.json({ publication: toPublicationView(row) }, { status: 202 });
  } catch (err) {
    log.error('queue failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not start the upload' }, { status: 500 });
  }
}
