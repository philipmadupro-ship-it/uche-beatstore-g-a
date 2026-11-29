import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mockFrom = vi.fn();
const mockStreamAudioSource = vi.fn();

vi.mock('@/lib/db', () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock('@/lib/auth/ownership', () => ({
  createServiceClient: () => ({
    from: (table: string) => mockFrom(table),
  }),
}));

vi.mock('@/lib/audio/stream-source', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/audio/stream-source')>()),
  streamAudioSource: (...args: unknown[]) => mockStreamAudioSource(...args),
}));

const mockEnsureMp3 = vi.fn();
vi.mock('@/lib/audio/mp3-deliverable.server', () => ({
  ensureTrackMp3: (...args: unknown[]) => mockEnsureMp3(...args),
}));

const mockRateLimit = vi.fn();
vi.mock('@/lib/security/rate-limit', () => ({
  rateLimitDurable: (...args: unknown[]) => mockRateLimit(...args),
  clientIp: () => '203.0.113.9',
}));

function req(format: string): NextRequest {
  return new NextRequest(
    `http://localhost/api/store/download-file?session_id=cs_test&track_id=track-1&format=${format}`,
  );
}

function purchaseTable(lineItem: Record<string, unknown>, licenseType = 'lease') {
  return {
    select: () => ({
      eq: () => ({
        maybeSingle: () => Promise.resolve({
          data: {
            id: 'purchase-1',
            seller_user_id: 'seller-1',
            download_unlocked: true,
            license_type: licenseType,
            track_ids: ['track-1'],
            line_items: [lineItem],
          },
          error: null,
        }),
      }),
    }),
  };
}

async function loadRoute() {
  return import('./route');
}

beforeEach(() => {
  vi.clearAllMocks();
  mockStreamAudioSource.mockResolvedValue(new NextResponse('audio'));
  mockRateLimit.mockResolvedValue(true);
  mockEnsureMp3.mockResolvedValue(null);
});

describe('GET /api/store/download-file', () => {
  it('rejects WAV and stems when the purchased tier only includes MP3', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'license_purchases') {
        return purchaseTable({
          track_id: 'track-1',
          license_id: 'custom-license',
          license_type: 'lease',
          file_types: ['MP3'],
          stems_included: false,
          is_exclusive: false,
        });
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const mod = await loadRoute();
    const wavRes = await mod.GET(req('wav'));
    const stemRes = await mod.GET(req('drums'));

    expect(wavRes.status).toBe(403);
    expect(stemRes.status).toBe(403);
    expect(mockStreamAudioSource).not.toHaveBeenCalled();
  });

  it('allows WAV for a custom tier that includes WAV without granting stems', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'license_purchases') {
        return purchaseTable({
          track_id: 'track-1',
          license_id: 'custom-license',
          license_type: 'lease',
          file_types: ['MP3', 'WAV'],
          stems_included: false,
          is_exclusive: false,
        });
      }
      if (table === 'tracks') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({
                data: {
                  title: 'Tiered Beat',
                  audio_url: 'https://cdn.example.test/beat.mp3',
                  wav_url: 'https://cdn.example.test/beat.wav',
                },
                error: null,
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const mod = await loadRoute();
    const wavRes = await mod.GET(req('wav'));
    const stemRes = await mod.GET(req('drums'));

    expect(wavRes.status).toBe(200);
    expect(stemRes.status).toBe(403);
    expect(mockStreamAudioSource).toHaveBeenCalledTimes(1);
  });

  it('keeps legacy exclusive rows compatible when entitlement fields are absent', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'license_purchases') {
        return purchaseTable({
          track_id: 'track-1',
          license_id: 'exclusive',
          license_type: 'exclusive',
        }, 'exclusive');
      }
      if (table === 'tracks') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({
                data: {
                  title: 'Legacy Beat',
                  audio_url: 'https://cdn.example.test/beat.mp3',
                  wav_url: 'https://cdn.example.test/beat.wav',
                },
                error: null,
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const mod = await loadRoute();
    const res = await mod.GET(req('wav'));

    expect(res.status).toBe(200);
    expect(mockStreamAudioSource).toHaveBeenCalledTimes(1);
  });

  describe('MP3 for a track whose master is a WAV', () => {
    function mockWavMasterPurchase(fileTypes: string[]) {
      mockFrom.mockImplementation((table: string) => {
        if (table === 'license_purchases') {
          return purchaseTable({
            track_id: 'track-1', license_id: 'custom-license', license_type: 'lease',
            file_types: fileTypes, stems_included: false, is_exclusive: false,
          });
        }
        if (table === 'tracks') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: () => Promise.resolve({
                  data: { title: 'WAV Main Beat', audio_url: 'r2://private/tracks/beat.wav', wav_url: null },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'notifications') {
          return {
            select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null }) }) }) }),
            insert: (row: unknown) => { notifications.push(row as Record<string, unknown>); return Promise.resolve({ error: null }); },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      });
    }
    let notifications: Array<Record<string, unknown>> = [];
    beforeEach(() => { notifications = []; });

    it('serves an MP3-only lease the MP3 made from the WAV master — never the WAV itself', async () => {
      mockWavMasterPurchase(['MP3']);
      mockEnsureMp3.mockResolvedValue({ kind: 'ref', ref: 'r2://private/deliverables/track-1-abc.mp3', created: true });

      const mod = await loadRoute();
      const res = await mod.GET(req('mp3'));

      expect(res.status).toBe(200);
      expect(mockEnsureMp3).toHaveBeenCalledWith({ id: 'track-1', audio_url: 'r2://private/tracks/beat.wav' });
      expect(mockStreamAudioSource).toHaveBeenCalledWith(
        expect.anything(), 'r2://private/deliverables/track-1-abc.mp3', 'WAV Main Beat.mp3',
      );
      // The master is never what was streamed.
      expect(JSON.stringify(mockStreamAudioSource.mock.calls)).not.toContain('beat.wav');
    });

    it('serves the bytes directly when the MP3 was made but could not be stored', async () => {
      mockWavMasterPurchase(['MP3']);
      mockEnsureMp3.mockResolvedValue({ kind: 'buffer', buffer: Buffer.from('ID3-mp3-bytes') });

      const mod = await loadRoute();
      const res = await mod.GET(req('mp3'));

      expect(res.status).toBe(200);
      expect(mockStreamAudioSource).not.toHaveBeenCalled();
      expect(res.headers.get('content-type')).toBe('audio/mpeg');
      expect(res.headers.get('content-disposition')).toContain('WAV Main Beat.mp3');
      expect(Buffer.from(await res.arrayBuffer()).toString()).toBe('ID3-mp3-bytes');
    });

    it('says the MP3 is being prepared — and alerts the producer once — when it cannot be made', async () => {
      mockWavMasterPurchase(['MP3']);
      mockEnsureMp3.mockResolvedValue(null);

      const mod = await loadRoute();
      const res = await mod.GET(req('mp3'));

      expect(res.status).toBe(503);
      expect(res.headers.get('retry-after')).toBe('60');
      expect((await res.json()).error).toMatch(/being prepared/);
      // It must not fall back to the master the tier does not include.
      expect(mockStreamAudioSource).not.toHaveBeenCalled();
      expect(notifications).toHaveLength(1);
      expect(notifications[0]).toMatchObject({ kind: 'fulfillment_alert', data: { alert_kind: 'mp3_unavailable', track_id: 'track-1' } });
    });

    it('still refuses the WAV itself to an MP3-only tier', async () => {
      mockWavMasterPurchase(['MP3']);
      const mod = await loadRoute();

      expect((await mod.GET(req('wav'))).status).toBe(403);
      expect(mockStreamAudioSource).not.toHaveBeenCalled();
      expect(mockEnsureMp3).not.toHaveBeenCalled();
    });

    it('does not transcode for a tier that does not include MP3', async () => {
      mockWavMasterPurchase(['WAV']);
      const mod = await loadRoute();

      expect((await mod.GET(req('mp3'))).status).toBe(403);
      expect(mockEnsureMp3).not.toHaveBeenCalled();
    });
  });

  describe('project bundle purchases', () => {
    function mockProject(expiresAt: string | null) {
      const one = (data: unknown) => ({ maybeSingle: () => Promise.resolve({ data, error: null }) });
      mockFrom.mockImplementation((table: string) => {
        if (table === 'license_purchases') return { select: () => ({ eq: () => one(null) }) };
        if (table === 'project_access_links') {
          return { select: () => ({ eq: () => one({ project_id: 'proj-1', expires_at: expiresAt }) }) };
        }
        if (table === 'project_tracks') {
          return { select: () => ({ eq: () => ({ eq: () => one({ track_id: 'track-1' }) }) }) };
        }
        if (table === 'tracks') {
          return {
            select: () => ({
              eq: () => one({ title: 'Bundle Beat', audio_url: 'r2://priv/beat.mp3', wav_url: 'r2://priv/beat.wav' }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      });
    }

    it('denies an expired (refunded, disputed or lapsed) project access link', async () => {
      mockProject(new Date(Date.now() - 60_000).toISOString());
      const mod = await loadRoute();
      const res = await mod.GET(req('wav'));

      expect(res.status).toBe(403);
      expect(mockStreamAudioSource).not.toHaveBeenCalled();
    });

    it('still serves an unexpired or non-expiring project access link', async () => {
      mockProject(new Date(Date.now() + 60_000).toISOString());
      const mod = await loadRoute();
      expect((await mod.GET(req('wav'))).status).toBe(200);

      mockProject(null);
      expect((await mod.GET(req('mp3'))).status).toBe(200);
      expect(mockStreamAudioSource).toHaveBeenCalledTimes(2);
    });
  });
});

describe('GET /api/store/download-file entitlement', () => {
  const mp3Lease = {
    track_id: 'track-1',
    license_id: 'lease',
    license_type: 'lease',
    file_types: ['MP3'],
    stems_included: false,
    is_exclusive: false,
  };

  /** What the route wrote to store_events (the audit log). */
  let auditRows: Array<Record<string, unknown>> = [];
  let auditError: { message: string } | null = null;

  function mockPurchase(
    purchase: Record<string, unknown> | null,
    opts: { error?: { message: string } | null } = {},
  ) {
    auditRows = [];
    auditError = null;
    mockFrom.mockImplementation((table: string) => {
      if (table === 'store_events') {
        return { insert: (row: Record<string, unknown>) => { auditRows.push(row); return Promise.resolve({ error: auditError }); } };
      }
      if (table === 'license_purchases') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({ data: purchase, error: opts.error ?? null }),
            }),
          }),
        };
      }
      if (table === 'project_access_links') {
        return { select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) }) }) };
      }
      if (table === 'tracks') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({
                data: { title: 'Night Shift', audio_url: 'https://cdn.example.test/beat.mp3', wav_url: 'https://cdn.example.test/beat.wav' },
                error: null,
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });
  }

  const paid = {
    id: 'purchase-1',
    seller_user_id: 'seller-1',
    download_unlocked: true,
    needs_refund_review: false,
    license_type: 'lease',
    track_ids: ['track-1'],
    line_items: [mp3Lease],
  };

  it('streams the purchased file to the buyer who paid for it', async () => {
    mockPurchase(paid);
    const mod = await loadRoute();
    const res = await mod.GET(req('mp3'));

    expect(res.status).toBe(200);
    expect(mockStreamAudioSource).toHaveBeenCalledWith(
      expect.anything(),
      'https://cdn.example.test/beat.mp3',
      'Night Shift.mp3',
    );
  });

  it('refuses a refunded or disputed purchase', async () => {
    mockPurchase({ ...paid, download_unlocked: false });
    const mod = await loadRoute();
    const res = await mod.GET(req('mp3'));

    expect(res.status).toBe(403);
    expect(mockStreamAudioSource).not.toHaveBeenCalled();
  });

  it('holds the files of an exclusive that sold twice until the producer has reviewed it', async () => {
    // The webhook lets the second buyer's payment through, flags the row and
    // leaves download_unlocked true. Without this gate that buyer can pull the
    // WAV and stems of a beat whose exclusive rights belong to someone else.
    mockPurchase({
      ...paid,
      needs_refund_review: true,
      license_type: 'exclusive',
      line_items: [{ ...mp3Lease, license_type: 'exclusive', file_types: ['MP3', 'WAV', 'STEMS'], stems_included: true, is_exclusive: true }],
    });
    const mod = await loadRoute();
    const res = await mod.GET(req('wav'));

    expect(res.status).toBe(403);
    expect(mockStreamAudioSource).not.toHaveBeenCalled();
  });

  it('refuses a track that is not part of this purchase', async () => {
    mockPurchase({ ...paid, track_ids: ['someone-elses-track'] });
    const mod = await loadRoute();
    const res = await mod.GET(req('mp3'));

    expect(res.status).toBe(403);
    expect(mockStreamAudioSource).not.toHaveBeenCalled();
  });

  it('answers 404 for a session that matches no purchase and no bundle', async () => {
    mockPurchase(null);
    const mod = await loadRoute();
    const res = await mod.GET(req('mp3'));

    expect(res.status).toBe(404);
    expect(mockStreamAudioSource).not.toHaveBeenCalled();
  });

  it('answers 400 when the session or track is missing', async () => {
    const mod = await loadRoute();
    const noTrack = await mod.GET(new NextRequest('http://localhost/api/store/download-file?session_id=cs_test'));
    const noSession = await mod.GET(new NextRequest('http://localhost/api/store/download-file?track_id=track-1'));

    expect(noTrack.status).toBe(400);
    expect(noSession.status).toBe(400);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  describe('audit log and rate limit', () => {
    it('writes one granted event for a download, naming the purchase and format but not the session', async () => {
      mockPurchase(paid);
      const mod = await loadRoute();
      expect((await mod.GET(req('mp3'))).status).toBe(200);

      expect(auditRows).toHaveLength(1);
      expect(auditRows[0]).toMatchObject({
        event_type: 'download',
        seller_user_id: 'seller-1',
        metadata: { purchase_kind: 'track_license', purchase_id: 'purchase-1', format: 'mp3', outcome: 'granted' },
      });
      expect(JSON.stringify(auditRows[0])).not.toContain('cs_test');
      expect(auditRows[0].ip_hash).toMatch(/^[0-9a-f]{32}$/);
    });

    it('does not count the page\'s pre-check or a mid-file resume as downloads', async () => {
      mockPurchase(paid);
      const mod = await loadRoute();
      const url = 'http://localhost/api/store/download-file?session_id=cs_test&track_id=track-1&format=mp3';

      await mod.GET(new NextRequest(url, { headers: { range: 'bytes=0-0', 'x-download-probe': '1' } }));
      await mod.GET(new NextRequest(url, { headers: { range: 'bytes=9000000-' } }));
      expect(auditRows).toEqual([]);

      await mod.GET(new NextRequest(url));
      expect(auditRows).toHaveLength(1);
    });

    it.each([
      ['a refunded purchase', { download_unlocked: false }, 'revoked'],
      ['a purchase held for review', { needs_refund_review: true }, 'under-review'],
      ['a track outside the purchase', { track_ids: ['other'] }, 'track-not-in-purchase'],
    ])('writes a denied event with the reason for %s', async (_label, over, reason) => {
      mockPurchase({ ...paid, ...over });
      const mod = await loadRoute();
      expect((await mod.GET(req('mp3'))).status).toBe(403);

      expect(auditRows).toHaveLength(1);
      expect(auditRows[0].metadata).toMatchObject({ outcome: 'denied', reason, purchase_id: 'purchase-1' });
    });

    it('writes a denied event when the license does not include the format', async () => {
      mockPurchase(paid);
      const mod = await loadRoute();
      expect((await mod.GET(req('wav'))).status).toBe(403);
      expect(auditRows[0].metadata).toMatchObject({ outcome: 'denied', reason: 'format-not-permitted', format: 'wav' });
    });

    it('logs nothing for a session that matches no purchase', async () => {
      mockPurchase(null);
      const mod = await loadRoute();
      expect((await mod.GET(req('mp3'))).status).toBe(404);
      expect(auditRows).toEqual([]);
    });

    it('still serves the file when the audit write fails', async () => {
      mockPurchase(paid);
      auditError = { message: 'store_events unavailable' };
      const mod = await loadRoute();

      expect((await mod.GET(req('mp3'))).status).toBe(200);
      expect(mockStreamAudioSource).toHaveBeenCalledTimes(1);
    });

    it('answers 429 over the limit, before touching the database', async () => {
      mockPurchase(paid);
      mockRateLimit.mockResolvedValue(false);
      const mod = await loadRoute();
      const res = await mod.GET(req('mp3'));

      expect(res.status).toBe(429);
      expect(res.headers.get('retry-after')).toBe('60');
      expect(mockFrom).not.toHaveBeenCalled();
      expect(mockStreamAudioSource).not.toHaveBeenCalled();
      expect(mockRateLimit).toHaveBeenCalledWith('dl:203.0.113.9', 240, 60_000);
    });
  });

  it('reports a failed purchase lookup as a server error, not as "purchase not found"', async () => {
    mockPurchase(null, { error: { message: 'column needs_refund_review does not exist' } });
    const mod = await loadRoute();
    const res = await mod.GET(req('mp3'));

    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('needs_refund_review');
  });
});

describe('GET /api/store/download-file errors', () => {
  it('does not echo internal error text to the buyer', async () => {
    mockFrom.mockImplementation(() => {
      throw new Error('relation "license_purchases" secret-internal-detail');
    });
    const mod = await loadRoute();
    const res = await mod.GET(req('mp3'));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('secret-internal-detail');
  });
});

describe('GET /api/store/download-file?format=stems_pack', () => {
  const stemsTier = { track_id: 'track-1', license_id: 'ex', license_type: 'exclusive', file_types: ['MP3', 'WAV', 'STEMS'], stems_included: true, is_exclusive: true };
  const chain = (data: unknown) => {
    const q: Record<string, unknown> = {};
    Object.assign(q, { select: () => q, eq: () => q, maybeSingle: () => Promise.resolve({ data, error: null }) });
    return q;
  };

  it('is refused for a tier without stems', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'license_purchases') return purchaseTable({ ...stemsTier, file_types: ['MP3'], stems_included: false, is_exclusive: false });
      throw new Error(`Unexpected table ${table}`);
    });
    const mod = await loadRoute();
    expect((await mod.GET(req('stems_pack'))).status).toBe(403);
    expect(mockStreamAudioSource).not.toHaveBeenCalled();
  });

  it('streams one zip of the stems plus the chord MIDI for a stems tier, through the private stream path', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'license_purchases') return purchaseTable(stemsTier, 'exclusive');
      if (table === 'tracks') return chain({ id: 'track-1', title: 'Night Shift', bpm: 140, key: 'F', scale: 'minor', duration_seconds: 8, chords: [{ time: 0, chord: 'Fm' }, { time: 4, chord: 'Db' }], audio_url: 'r2://priv/m.wav', wav_url: null });
      if (table === 'stems') return chain({ status: 'done', drums_url: 'r2://priv/d.wav', bass_url: 'r2://priv/b.wav', vocals_url: null, other_url: null });
      return chain(null);
    });
    mockStreamAudioSource.mockImplementation(async () => new NextResponse(new Uint8Array([1, 2, 3])));
    const mod = await loadRoute();
    const res = await mod.GET(req('stems_pack'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/zip');
    expect(res.headers.get('content-disposition')).toContain('Night Shift - Stems pack.zip');
    const bytes = new Uint8Array(await res.arrayBuffer());
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text).toContain('01 Night Shift - Drums (140 BPM, F minor).wav');
    expect(text).toContain('02 Night Shift - Bass (140 BPM, F minor).wav');
    expect(text).toContain('Night Shift - Chords (140 BPM, F minor).mid');
    expect(text).toContain('README.txt');
    expect(mockStreamAudioSource.mock.calls.map((c) => c[1])).toEqual(['r2://priv/d.wav', 'r2://priv/b.wav']);
  });

  it('answers the page pre-check without building the zip', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'license_purchases') return purchaseTable(stemsTier, 'exclusive');
      if (table === 'tracks') return chain({ id: 'track-1', title: 'X', audio_url: 'r2://priv/m.wav' });
      if (table === 'stems') return chain({ status: 'done', drums_url: 'r2://priv/d.wav' });
      return chain(null);
    });
    const mod = await loadRoute();
    const probe = new NextRequest('http://localhost/api/store/download-file?session_id=cs_test&track_id=track-1&format=stems_pack', { headers: { 'x-download-probe': '1', range: 'bytes=0-0' } });
    const res = await mod.GET(probe);
    expect(res.status).toBe(200);
    expect(mockStreamAudioSource).not.toHaveBeenCalled();
  });

  it('404 when the beat has no finished stems', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'license_purchases') return purchaseTable(stemsTier, 'exclusive');
      if (table === 'tracks') return chain({ id: 'track-1', title: 'X', audio_url: 'r2://priv/m.wav' });
      return chain(null);
    });
    const mod = await loadRoute();
    expect((await mod.GET(req('stems_pack'))).status).toBe(404);
  });
});
