/**
 * Where the OAuth round trip lands: the Connected accounts card in Settings,
 * with `?publishing=connected` or `?publishing_error=<reason>`. Pure, so the
 * card and the routes share the reasons.
 */

export const CONNECT_ERRORS = {
  not_configured: 'YouTube is not set up on this site yet. Add the Google OAuth client ID and secret to the deploy (see docs/youtube-publisher.md).',
  not_ready: 'Publishing needs migration 211 applied on Supabase.',
  denied: 'You did not allow access, so nothing was connected.',
  state: 'That sign-in link was too old or came from another browser. Press Connect again.',
  no_channel: 'This Google account has no YouTube channel yet. Create one on YouTube, then connect again.',
  no_refresh: 'Google did not grant offline access. Remove the app in your Google account permissions, then connect again.',
  failed: 'Could not connect YouTube. Try again.',
} as const;
export type ConnectError = keyof typeof CONNECT_ERRORS;

export const isConnectError = (v: unknown): v is ConnectError =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(CONNECT_ERRORS, v);

/**
 * Where to land after connecting, when the producer started from a beat's
 * publish form. Only two shapes are honoured, so the parameter can never
 * become an open redirect.
 */
const NEXT_RE = /^\/library\/publish\?track=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const NEXT_COOKIE = 'social_oauth_next';

export function safeNext(raw: string | null | undefined): string | null {
  return raw && NEXT_RE.test(raw) ? raw : null;
}

export function publishingSettingsUrl(
  appUrl: string,
  outcome: { error: ConnectError } | { connected: 'youtube' },
  next: string | null = null,
): string {
  const q = 'error' in outcome ? `publishing_error=${outcome.error}` : `publishing=connected`;
  const base = appUrl.replace(/\/+$/, '');
  const back = safeNext(next);
  if (back) return `${base}${back}&${q}`;
  return `${base}/settings?${q}#connected-accounts`;
}
