import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { isProjectAccessActive } from '@/lib/store/project-access';
import { purchaseAccess } from '@/lib/store/purchase-access';
import { canDeriveMp3 } from '@/lib/audio/mp3-deliverable';
import { clientIp, rateLimitDurable } from '@/lib/security/rate-limit';
import {
  canDownloadFormat,
  parsePurchaseLineItem,
  type PurchaseLineItem,
} from '@/lib/store/license-entitlements';

const log = createLogger('api.store.delivery');
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type PurchaseRow = {
  id: string;
  buyer_email: string;
  amount_usd: number | string | null;
  created_at: string;
  status: string;
  download_unlocked: boolean;
  needs_refund_review?: boolean | null;
  license_type?: string | null;
  track_ids?: unknown;
  line_items?: unknown;
};

type ProjectAccessRow = {
  id: string;
  project_id: string;
  buyer_email: string;
  amount_usd?: number | string | null;
  created_at: string;
  stripe_session_id: string;
  expires_at?: string | null;
};

type ProjectTrackRow = { track_id: string };

type DeliveryTrackRow = {
  id: string;
  title?: string | null;
  type?: string | null;
  cover_url?: string | null;
  audio_url?: string | null;
  wav_url?: string | null;
  peaks_url?: string | null;
  duration_seconds?: number | null;
  bpm?: number | null;
  key?: string | null;
  scale?: string | null;
  stems_status?: string | null;
};

type StemRow = {
  track_id: string;
  status?: string | null;
  vocals_url?: string | null;
  drums_url?: string | null;
  bass_url?: string | null;
  other_url?: string | null;
};

/**
 * GET /api/store/delivery?session_id=cs_xxx
 *
 * Public-ish endpoint (no auth, but requires a valid Stripe session_id
 * that matches a license_purchases row with download_unlocked=true).
 *
 * Returns everything the /store/download portal needs to render:
 *   {
 *     purchase: { id, buyer_email, amount_usd, created_at, status },
 *     tracks: [
 *       {
 *         ...track fields...,
 *         license_type: 'lease' | 'exclusive',
 *         downloads: [
 *           { format: 'mp3', label: 'MP3', proxied_url: '/api/store/download-file?...' },
 *           { format: 'wav', label: 'WAV', proxied_url: '...' },      // if wav_url uploaded
 *           { format: 'vocals', label: 'Vocals Stem', proxied_url: '...' }, // if stems done + exclusive
 *           ...
 *         ]
 *       }
 *     ]
 *   }
 *
 * Download URLs are entitlement-checked API URLs, relative so they stay on the
 * origin the buyer is actually on. They do not include raw storage URLs; the
 * gated route validates the session again before streaming.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get('session_id');

  if (!sessionId) {
    return NextResponse.json({ error: 'session_id required' }, { status: 400 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase not configured' }, { status: 503 });
  }

  // The lookup returns the buyer's email for a session id, so it is capped per
  // IP like the downloads it leads to (a lower cap: a page load is one call).
  if (!(await rateLimitDurable(`dl-list:${clientIp(req)}`, 60, 60_000))) {
    return NextResponse.json(
      { error: 'Too many requests. Wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': '60' } },
    );
  }

  try {
    const admin = createServiceClient();

    // ── Validate purchase ──────────────────────────────────────────────────
    const { data: purchase, error: pErr } = await admin
      .from('license_purchases')
      .select('id, buyer_email, amount_usd, created_at, status, download_unlocked, needs_refund_review, license_type, track_ids, line_items')
      .eq('stripe_session_id', sessionId)
      .maybeSingle();

    if (pErr) throw pErr;

    let isProjectPurchase = false;
    let projectAccess: ProjectAccessRow | null = null;
    if (!purchase) {
      // Check for project storefront purchase
      const { data: access } = await admin
        .from('project_access_links')
        .select('id, project_id, buyer_email, amount_usd, created_at, stripe_session_id, expires_at')
        .eq('stripe_session_id', sessionId)
        .maybeSingle();
      if (access && !isProjectAccessActive(access)) {
        return NextResponse.json(
          { error: 'Download access revoked (refunded, disputed or expired)' },
          { status: 403 },
        );
      }
      if (access) {
        const expiresAt = (access as ProjectAccessRow).expires_at;
        if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
          return NextResponse.json(
            { error: 'Download access revoked (refunded, disputed or expired)' },
            { status: 403 },
          );
        }
        isProjectPurchase = true;
        projectAccess = access as ProjectAccessRow;
      } else {
        return NextResponse.json({ error: 'Purchase not found' }, { status: 404 });
      }
    }
    if (!isProjectPurchase && purchase) {
      const access = purchaseAccess(purchase as PurchaseRow);
      if (!access.allowed) {
        return NextResponse.json({ error: access.message }, { status: 403 });
      }
    }

    let trackIds: string[] = [];
    let lineItems: PurchaseLineItem[] = [];
    if (isProjectPurchase && projectAccess) {
      // Load all tracks belonging to the purchased project; grant full access (stems included)
      const { data: junctions } = await admin
        .from('project_tracks')
        .select('track_id')
        .eq('project_id', projectAccess.project_id)
        .order('position', { ascending: true });
      trackIds = ((junctions ?? []) as ProjectTrackRow[]).map((j) => j.track_id);
      // treat as exclusive for stems inclusion
      lineItems = trackIds.map((trackId) => ({
        track_id: trackId,
        license_id: 'project',
        license_type: 'exclusive',
        file_types: ['MP3', 'WAV', 'STEMS'],
        stems_included: true,
        is_exclusive: true,
      }));
    } else if (purchase) {
      const purchaseRow = purchase as PurchaseRow;
      trackIds = Array.isArray(purchaseRow.track_ids) ? purchaseRow.track_ids.filter((id): id is string => typeof id === 'string') : [];
      lineItems = Array.isArray(purchaseRow.line_items)
        ? purchaseRow.line_items
            .map(parsePurchaseLineItem)
            .filter((item): item is PurchaseLineItem => item !== null)
        : [];
      if (lineItems.length === 0) {
        const legacyType = purchaseRow.license_type === 'exclusive' ? 'exclusive' : 'lease';
        lineItems = trackIds.map((trackId) => parsePurchaseLineItem({
          track_id: trackId,
          license_id: legacyType,
          license_type: legacyType,
        })!);
      }
    }

    let tracks: DeliveryTrackRow[] = [];
    if (trackIds.length > 0) {
      const { data: trackRows } = await admin
        .from('tracks')
        .select('id, title, type, cover_url, audio_url, wav_url, peaks_url, duration_seconds, bpm, key, scale, stems_status')
        .in('id', trackIds);
      tracks = (trackRows ?? []) as DeliveryTrackRow[];
    }

    // ── WAV urls (migration 039, non-fatal if column absent) ──────────────
    // wav_url is already in the select above. No extra query needed.

    // ── Stems (done rows for these tracks) ────────────────────────────────
    const stemsByTrack: Record<string, StemRow> = {};
    if (trackIds.length > 0) {
      try {
        const { data: stemRows } = await admin
          .from('stems')
          .select('track_id, status, vocals_url, drums_url, bass_url, other_url')
          .in('track_id', trackIds)
          .eq('status', 'done');
        for (const r of (stemRows ?? []) as StemRow[]) {
          stemsByTrack[r.track_id] = r;
        }
      } catch {
        // stems table may not exist — non-fatal
      }
    }

    // ── Build per-track downloads array ────────────────────────────────────
    function proxied(format: string, trackId: string): string {
      return `/api/store/download-file?session_id=${encodeURIComponent(sessionId!)}&track_id=${encodeURIComponent(trackId)}&format=${encodeURIComponent(format)}`;
    }

    const tracksWithDownloads = tracks.map((t) => {
      const item = lineItems.find((li) => li.track_id === t.id);
      const licenseType = item?.license_type ?? 'lease';

      const audioExt = (
        (t.audio_url as string | null)?.match(/\.(mp3|wav|flac|aiff|aif|m4a|ogg)(?:\?|$)/i)?.[1] ?? 'mp3'
      ).toLowerCase();

      const downloads: Array<{ format: string; label: string; proxied_url: string }> = [];

      // A tier that includes MP3 on a track whose master is not one (usually a
      // WAV): the MP3 is made from the master when it is first downloaded
      // (/api/store/download-file), so it is offered here whether or not it
      // exists yet. Without this such a lease listed nothing at all.
      if (item && canDeriveMp3(t.audio_url) && canDownloadFormat(item, 'mp3')) {
        downloads.push({ format: 'mp3', label: 'MP3', proxied_url: proxied('mp3', t.id) });
      }

      const mainFormat = audioExt === 'wav' ? 'wav' : audioExt;
      if (t.audio_url && item && canDownloadFormat(item, mainFormat)) {
        downloads.push({
          format: audioExt === 'wav' ? 'wav-main' : audioExt,
          label: audioExt === 'wav' ? 'WAV (main)' : audioExt.toUpperCase(),
          proxied_url: proxied(audioExt, t.id),
        });
      }

      const wavUrl = t.wav_url as string | null;
      if (wavUrl && audioExt !== 'wav' && item && canDownloadFormat(item, 'wav')) {
        downloads.push({
          format: 'wav',
          label: 'WAV (high quality)',
          proxied_url: proxied('wav', t.id),
        });
      }

      if (item?.stems_included) {
        const stem = stemsByTrack[t.id];
        if (stem) {
          const stemMap: Array<{ format: string; label: string; urlKey: keyof StemRow }> = [
            { format: 'vocals', label: 'Vocals Stem', urlKey: 'vocals_url' },
            { format: 'drums',  label: 'Drums Stem',  urlKey: 'drums_url' },
            { format: 'bass',   label: 'Bass Stem',   urlKey: 'bass_url' },
            { format: 'other',  label: 'Other Stem',  urlKey: 'other_url' },
          ];
          for (const { format, label, urlKey } of stemMap) {
            const url = stem[urlKey] as string | null;
            if (url) {
              downloads.push({
                format,
                label,
                proxied_url: proxied(format, t.id),
              });
            }
          }
          // All the stems (plus the chord MIDI when detected) as one zip.
          if (stemMap.some(({ urlKey }) => stem[urlKey])) {
            downloads.push({ format: 'stems_pack', label: 'Stems + MIDI pack', proxied_url: proxied('stems_pack', t.id) });
          }
        }
      }

      return {
        ...t,
        // remove raw R2 URLs from client response (they're embedded inside proxied_url already)
        audio_url: undefined,
        wav_url: undefined,
        license_type: licenseType,
        file_types: item?.file_types ?? [],
        downloads,
      };
    });

    const purchaseForClient = isProjectPurchase && projectAccess
      ? {
          id: projectAccess.id,
          buyer_email: projectAccess.buyer_email,
          amount_usd: Number(projectAccess.amount_usd ?? 0),
          created_at: projectAccess.created_at,
          status: 'paid',
        }
      : {
          id: purchase!.id,
          buyer_email: purchase!.buyer_email,
          amount_usd: purchase!.amount_usd,
          created_at: purchase!.created_at,
          status: purchase!.status,
        };

    return NextResponse.json({
      purchase: purchaseForClient,
      tracks: tracksWithDownloads,
    });
  } catch (err) {
    log.error('delivery lookup failed', { sessionId, error: errorMessage(err) });
    // Public route: log the detail, never return it (DB/storage internals).
    return NextResponse.json({ error: 'Could not load your delivery' }, { status: 500 });
  }
}
