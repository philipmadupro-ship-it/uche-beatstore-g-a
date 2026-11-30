import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { requireProducer } from '@/lib/auth/ownership';
import { getAppUrl } from '@/lib/env';
import { createLogger } from '@/lib/log';
import { errorMessage } from '@/lib/errors';
import { isMissingSchema } from '@/lib/publishing/store.server';
import { STATE_COOKIE, verifyOAuthState } from '@/lib/publishing/oauth-state';
import { sealToken } from '@/lib/publishing/token-box';
import { exchangeCode, myChannel, revokeGrant, YouTubeError, youtubeConfig } from '@/lib/publishing/youtube';
import { NEXT_COOKIE, publishingSettingsUrl, type ConnectError } from '@/lib/publishing/settings-url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.publishing.youtube.callback');

/**
 * GET /api/publishing/youtube/callback?code&state — Google sends the producer
 * back here. The state must be this producer's, from this browser, under 10
 * minutes old; then the code becomes a refresh token, the channel is read,
 * and ONE row per producer and platform is written (reconnecting replaces
 * it). The refresh token is sealed before it is stored and never logged.
 */
export async function GET(req: NextRequest) {
  const app = getAppUrl();
  const cookieNonce = req.cookies.get(STATE_COOKIE)?.value ?? null;
  const next = req.cookies.get(NEXT_COOKIE)?.value ?? null;
  const done = (outcome: { error: ConnectError } | { connected: 'youtube' }) => {
    const res = NextResponse.redirect(publishingSettingsUrl(app, outcome, next), 303);
    res.cookies.set(STATE_COOKIE, '', { path: '/api/publishing', maxAge: 0 });
    res.cookies.set(NEXT_COOKIE, '', { path: '/api/publishing', maxAge: 0 });
    return res;
  };

  const cfg = youtubeConfig(app);
  if (!cfg) return done({ error: 'not_configured' });
  if (!isSupabaseConfigured()) return done({ error: 'not_ready' });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;

  const params = req.nextUrl.searchParams;
  if (params.get('error')) return done({ error: 'denied' });
  const verdict = verifyOAuthState(params.get('state'), { userId: auth.userId, platform: 'youtube', cookieNonce });
  if (!verdict.ok) {
    log.warn('state refused', { reason: verdict.reason });
    return done({ error: 'state' });
  }
  const code = params.get('code');
  if (!code || code.length > 2048) return done({ error: 'failed' });

  try {
    const granted = await exchangeCode(cfg, code);
    if (!granted.refreshToken) return done({ error: 'no_refresh' });
    let channel;
    try {
      channel = await myChannel(granted.accessToken);
    } catch (err) {
      // No channel = nothing to publish to; drop the grant we were just given.
      await revokeGrant(granted.refreshToken);
      if (err instanceof YouTubeError && err.code === 'no_channel') return done({ error: 'no_channel' });
      throw err;
    }
    const now = new Date().toISOString();
    const { error } = await auth.admin.from('social_accounts').upsert({
      user_id: auth.userId,
      platform: 'youtube',
      external_id: channel.id,
      display_name: channel.title,
      avatar_url: channel.avatarUrl,
      refresh_token_enc: sealToken(granted.refreshToken, auth.userId, 'youtube'),
      scopes: granted.scopes,
      status: 'active',
      connected_at: now,
      updated_at: now,
    }, { onConflict: 'user_id,platform' });
    if (error) {
      if (isMissingSchema(error)) return done({ error: 'not_ready' });
      throw error;
    }
    log.info('youtube connected', { channel: channel.id });
    return done({ connected: 'youtube' });
  } catch (err) {
    log.error('callback failed', { error: err instanceof YouTubeError ? `${err.code} ${err.detail}` : errorMessage(err) });
    return done({ error: err instanceof YouTubeError && err.code === 'no_channel' ? 'no_channel' : 'failed' });
  }
}
