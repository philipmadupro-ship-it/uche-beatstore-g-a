/**
 * Database and storage glue for publishing (mig 211). Server only. Every read
 * and write filters on the owner, because these tables are service-role only
 * and RLS does not stand behind the routes.
 */
import type { AdminClient } from '@/lib/auth/ownership';
import { getAppUrl } from '@/lib/env';
import { createLogger } from '@/lib/log';
import { readProjectAssetRange } from '@/lib/storage/project-assets';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import type { BeatFacts } from './metadata';
import { openToken } from './token-box';
import { LOCK_STALE_MS, type PublicationRow, type PublishDeps } from './publish-run';
import type { SocialPlatform } from './platforms';
import { youtubeConfig } from './youtube';
import { youtubeAdapter } from './adapters';

const log = createLogger('publishing');

export const MIGRATION = '211';
export const notReadyBody = {
  error: 'Publishing needs migration 211 applied on Supabase.',
  migration: MIGRATION,
  schemaReady: false,
} as const;

export { isMissingSchema };

export interface TrackForPublish {
  id: string;
  title: string | null;
  bpm: number | null;
  key: string | null;
  scale: string | null;
  description: string | null;
  lease_price_usd: number | string | null;
  store_listed: boolean | null;
  cover_url: string | null;
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

/** The beat as the store shows it, owner-checked. Null when it is not this producer's. */
export async function loadBeatFacts(
  admin: AdminClient,
  userId: string,
  trackId: string,
): Promise<{ track: TrackForPublish; facts: BeatFacts } | null> {
  const t = await admin
    .from('tracks')
    .select('id, title, bpm, key, scale, description, lease_price_usd, store_listed, cover_url, org_id')
    .eq('id', trackId)
    .eq('user_id', userId)
    .maybeSingle();
  if (t.error) throw t.error;
  const track = t.data as (TrackForPublish & { org_id?: string | null }) | null;
  if (!track || track.org_id) return null;

  const [tags, profile] = await Promise.all([
    admin.from('track_tags').select('tag, category').eq('track_id', trackId),
    admin.from('creator_profiles').select('display_name, license_lease_price_usd').eq('user_id', userId).maybeSingle(),
  ]);
  const rows = ((tags.data ?? []) as Array<{ tag: string; category: string | null }>);
  const byCat = (c: string) => rows.filter((r) => r.category === c).map((r) => r.tag);
  const p = (profile.data ?? null) as { display_name?: string | null; license_lease_price_usd?: unknown } | null;

  return {
    track,
    facts: {
      title: track.title,
      bpm: num(track.bpm),
      key: track.key,
      scale: track.scale,
      description: track.description,
      genres: byCat('genre'),
      moods: byCat('mood'),
      instruments: byCat('instrument'),
      producer: p?.display_name ?? null,
      storeUrl: track.store_listed ? `${getAppUrl()}/store/${track.id}` : null,
      leasePriceUsd: num(track.lease_price_usd) ?? num(p?.license_lease_price_usd),
    },
  };
}

const PUBLICATION_RUN_COLUMNS =
  'id, user_id, track_id, visualizer_id, account_id, platform, status, title, description, tags, privacy, publish_at, made_for_kids, upload_url, bytes_total, bytes_sent, attempts, locked_at';

/** The production dependencies of the publish driver. */
export function publishDeps(admin: AdminClient): PublishDeps {
  return {
    now: () => Date.now(),

    async claim(id, staleBefore, nowIso) {
      const read = await admin.from('social_publications').select(PUBLICATION_RUN_COLUMNS).eq('id', id).maybeSingle();
      if (read.error) throw read.error;
      const row = read.data as (PublicationRow & { locked_at: string | null }) | null;
      if (!row || (row.status !== 'queued' && row.status !== 'uploading')) return null;
      if (row.locked_at && Date.parse(row.locked_at) > Date.parse(staleBefore)) return null;
      // Compare-and-set on what was read: attempts and the lock. A second
      // driver that read the same row changes nothing.
      let q = admin
        .from('social_publications')
        .update({ status: 'uploading', locked_at: nowIso, attempts: row.attempts + 1, updated_at: nowIso })
        .eq('id', id)
        .eq('attempts', row.attempts)
        .in('status', ['queued', 'uploading']);
      q = row.locked_at ? q.eq('locked_at', row.locked_at) : q.is('locked_at', null);
      const won = await q.select('id');
      if (won.error) throw won.error;
      if (!won.data || won.data.length !== 1) return null;
      return {
        ...row,
        tags: Array.isArray(row.tags) ? row.tags : [],
        bytes_total: row.bytes_total == null ? null : Number(row.bytes_total),
        bytes_sent: Number(row.bytes_sent) || 0,
        attempts: row.attempts + 1,
      };
    },

    async save(id, patch) {
      // A row the producer canceled mid-upload stays canceled.
      const { data, error } = await admin.from('social_publications').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).neq('status', 'canceled').select('id');
      if (error) throw error;
      return (data ?? []).length > 0;
    },

    async refreshToken(userId, accountId) {
      const { data, error } = await admin
        .from('social_accounts')
        .select('refresh_token_enc, platform')
        .eq('id', accountId)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      const row = data as { refresh_token_enc: string; platform: string } | null;
      return row ? openToken(row.refresh_token_enc, userId, row.platform) : null;
    },

    async markNeedsReconnect(accountId) {
      await admin.from('social_accounts').update({ status: 'needs_reconnect', updated_at: new Date().toISOString() }).eq('id', accountId);
    },

    async video(userId, trackId, visualizerId) {
      const { data, error } = await admin
        .from('track_visualizers')
        .select('video_url, size_bytes')
        .eq('id', visualizerId)
        .eq('track_id', trackId)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      const row = data as { video_url: string; size_bytes: number | string } | null;
      return row ? { ref: row.video_url, size: Number(row.size_bytes) } : null;
    },

    async readRange(ref, start, end) {
      return (await readProjectAssetRange(ref, start, end)) ?? new Uint8Array(0);
    },

    adapter(platform: SocialPlatform) {
      if (platform !== 'youtube') return null;
      const cfg = youtubeConfig(getAppUrl());
      return cfg ? youtubeAdapter(cfg) : null;
    },

    log: (event, data) => log.info(event, data),
  };
}

/** Open publications a driver may pick up now: queued, or uploading with a free / stale lock. */
export async function duePublicationIds(admin: AdminClient, limit: number, now = Date.now()): Promise<string[]> {
  const stale = now - LOCK_STALE_MS;
  const { data, error } = await admin
    .from('social_publications')
    .select('id, locked_at')
    .in('status', ['queued', 'uploading'])
    .order('created_at', { ascending: true })
    .limit(limit * 4);
  if (error) throw error;
  return ((data ?? []) as Array<{ id: string; locked_at: string | null }>)
    .filter((r) => !r.locked_at || Date.parse(r.locked_at) <= stale)
    .slice(0, limit)
    .map((r) => r.id);
}
