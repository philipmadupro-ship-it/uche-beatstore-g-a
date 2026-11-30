import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { requireProducer } from '@/lib/auth/ownership';
import { getAppUrl } from '@/lib/env';
import { createLogger } from '@/lib/log';
import { errorMessage } from '@/lib/errors';
import { isMissingSchema } from '@/lib/publishing/store.server';
import { createOAuthState, STATE_COOKIE, STATE_TTL_MS } from '@/lib/publishing/oauth-state';
import { authorizeUrl, youtubeConfig } from '@/lib/publishing/youtube';
import { NEXT_COOKIE, publishingSettingsUrl, safeNext, type ConnectError } from '@/lib/publishing/settings-url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.publishing.youtube.connect');

/**
 * GET /api/publishing/youtube/connect — a navigation, not a fetch: sends the
 * producer to Google's consent screen with a signed `state` and the matching
 * nonce cookie (lib/publishing/oauth-state.ts). Anything that stops it sends
 * them back to Settings with a reason the card turns into a sentence.
 * `?next=/library/publish?track=<uuid>` returns them to that beat's form
 * instead (only that shape is honoured, lib/publishing/settings-url.ts).
 */
export async function GET(req: NextRequest) {
  const app = getAppUrl();
  const next = safeNext(req.nextUrl.searchParams.get('next'));
  const back = (reason: ConnectError) => NextResponse.redirect(publishingSettingsUrl(app, { error: reason }, next), 303);
  const cfg = youtubeConfig(app);
  if (!cfg) return back('not_configured');
  if (!isSupabaseConfigured()) return back('not_ready');
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;

  try {
    const probe = await auth.admin.from('social_accounts').select('id').eq('user_id', auth.userId).limit(1);
    if (probe.error) {
      if (isMissingSchema(probe.error)) return back('not_ready');
      throw probe.error;
    }
    const { state, nonce } = createOAuthState(auth.userId, 'youtube');
    const res = NextResponse.redirect(authorizeUrl(cfg, state), 303);
    const cookie = {
      httpOnly: true,
      secure: app.startsWith('https://'),
      sameSite: 'lax' as const,
      path: '/api/publishing',
      maxAge: Math.floor(STATE_TTL_MS / 1000),
    };
    res.cookies.set(STATE_COOKIE, nonce, cookie);
    if (next) res.cookies.set(NEXT_COOKIE, next, cookie);
    else res.cookies.set(NEXT_COOKIE, '', { path: '/api/publishing', maxAge: 0 });
    return res;
  } catch (err) {
    log.error('connect failed', { error: errorMessage(err) });
    return back('failed');
  }
}
