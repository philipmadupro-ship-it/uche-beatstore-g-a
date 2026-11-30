import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient, isSupabaseConfigured } from '@/lib/db';
import { readBody } from '@/lib/validate';
import { PluginLinkStartBodySchema } from '@/lib/contracts';
import { clientIp, rateLimitDurable } from '@/lib/security/rate-limit';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { createLogger } from '@/lib/log';
import { LINK_TTL_MS, POLL_INTERVAL_S, cleanClientName, generateDeviceCode, generateUserCode } from '@/lib/plugin/link';
import { appOrigin } from '@/lib/plugin/origin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.plugin.link');

/**
 * POST /api/plugin/link { client_name? }
 *   → { device_code, user_code, verification_uri, verification_uri_complete, expires_in, interval }
 *
 * Step 1 of "Sign in with the store" from the DAW plugin. Anyone may ask (the
 * plugin has no credential yet); nothing happens until the signed-in producer
 * approves the code at /link. Limited per IP.
 */
export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Plugin sign-in needs Supabase.' }, { status: 501 });
  if (!(await rateLimitDurable(`plugin-link:${clientIp(req)}`, 10))) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }
  const parsed = await readBody(req, PluginLinkStartBodySchema);
  if (!parsed.ok) return parsed.res;

  const admin = createServiceClient();
  const { deviceCode, hash } = generateDeviceCode();
  const expiresAt = new Date(Date.now() + LINK_TTL_MS).toISOString();
  // A clash with another open code is a unique violation; three draws make it vanishingly rare.
  for (let attempt = 0; attempt < 3; attempt++) {
    const userCode = generateUserCode();
    const { error } = await admin.from('plugin_link_requests').insert({
      device_code_hash: hash,
      user_code: userCode,
      client_name: cleanClientName(parsed.data.client_name),
      expires_at: expiresAt,
    });
    if (!error) {
      const origin = appOrigin(req);
      const res = NextResponse.json({
        device_code: deviceCode,
        user_code: userCode,
        verification_uri: `${origin}/link`,
        verification_uri_complete: `${origin}/link?code=${userCode}`,
        expires_in: Math.round(LINK_TTL_MS / 1000),
        interval: POLL_INTERVAL_S,
      });
      res.headers.set('cache-control', 'no-store');
      return res;
    }
    if (isMissingSchema(error)) {
      return NextResponse.json({ error: 'Plugin sign-in needs migration 210 applied on Supabase.', migration: '210' }, { status: 503 });
    }
    if (error.code !== '23505') {
      log.error('insert failed', { error: error.message });
      break;
    }
  }
  return NextResponse.json({ error: 'Could not start sign-in' }, { status: 500 });
}
