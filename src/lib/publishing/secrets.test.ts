import { describe, expect, it } from 'vitest';
import { openToken, sealToken, TokenSecretUnavailableError } from './token-box';
import { createOAuthState, verifyOAuthState } from './oauth-state';
import { publishingSettingsUrl, safeNext } from './settings-url';

const env = { SOCIAL_TOKEN_SECRET: 'secret-one' } as unknown as NodeJS.ProcessEnv;
const U = '11111111-1111-4111-8111-111111111111';
const V = '22222222-2222-4222-8222-222222222222';

describe('token box', () => {
  it('round-trips, and only for the same user and platform', () => {
    const sealed = sealToken('1//refresh', U, 'youtube', env);
    expect(sealed).not.toContain('refresh');
    expect(openToken(sealed, U, 'youtube', env)).toBe('1//refresh');
    expect(openToken(sealed, V, 'youtube', env)).toBeNull();
    expect(openToken(sealed, U, 'tiktok', env)).toBeNull();
  });
  it('rotates: the previous secret still opens, an unknown one does not', () => {
    const sealed = sealToken('tok', U, 'youtube', env);
    const rotated = { SOCIAL_TOKEN_SECRET: 'secret-two', SOCIAL_TOKEN_SECRET_PREVIOUS: 'secret-one' } as unknown as NodeJS.ProcessEnv;
    expect(openToken(sealed, U, 'youtube', rotated)).toBe('tok');
    expect(openToken(sealed, U, 'youtube', { SOCIAL_TOKEN_SECRET: 'other' } as unknown as NodeJS.ProcessEnv)).toBeNull();
  });
  it('never throws on garbage, and refuses to seal without a secret', () => {
    expect(openToken('v1.x.y.z.w', U, 'youtube', env)).toBeNull();
    expect(openToken('', U, 'youtube', env)).toBeNull();
    // Flip a character in the MIDDLE of the last part: the final base64url
    // character can carry only padding bits, so changing it may not change a byte.
    const parts = sealToken('tok', U, 'youtube', env).split('.');
    const last = parts[parts.length - 1];
    const mid = Math.floor(last.length / 2);
    parts[parts.length - 1] = last.slice(0, mid) + (last[mid] === 'A' ? 'B' : 'A') + last.slice(mid + 1);
    const tampered = parts.join('.');
    expect(openToken(tampered, U, 'youtube', env)).toBeNull();
    expect(() => sealToken('tok', U, 'youtube', {} as NodeJS.ProcessEnv)).toThrow(TokenSecretUnavailableError);
  });
});

describe('OAuth state', () => {
  const now = 1_800_000_000_000;
  it('accepts the same producer, platform and browser within 10 minutes', () => {
    const { state, nonce } = createOAuthState(U, 'youtube', now, env);
    expect(verifyOAuthState(state, { userId: U, platform: 'youtube', cookieNonce: nonce }, now + 60_000, env)).toEqual({ ok: true });
  });
  it('refuses another user, another browser, an old link and a forged one', () => {
    const { state, nonce } = createOAuthState(U, 'youtube', now, env);
    const v = (s: string, o: Partial<{ userId: string; cookieNonce: string | null }>, at = now) =>
      verifyOAuthState(s, { userId: U, platform: 'youtube', cookieNonce: nonce, ...o }, at, env);
    expect(v(state, { userId: V })).toEqual({ ok: false, reason: 'user' });
    expect(v(state, { cookieNonce: null })).toEqual({ ok: false, reason: 'browser' });
    expect(v(state, { cookieNonce: 'x'.repeat(nonce.length) })).toEqual({ ok: false, reason: 'browser' });
    expect(v(state, {}, now + 11 * 60_000)).toEqual({ ok: false, reason: 'expired' });
    const [body] = state.split('.');
    expect(v(`${body}.AAAA`, {})).toEqual({ ok: false, reason: 'signature' });
    expect(v('nonsense', {})).toEqual({ ok: false, reason: 'malformed' });
  });
});

describe('where the round trip lands', () => {
  it('only a beat publish form is honoured as next; anything else goes to Settings', () => {
    const form = `/library/publish?track=${U}`;
    expect(safeNext(form)).toBe(form);
    for (const bad of ['//evil.example', 'https://evil.example', '/settings', `/library/publish?track=${U}&x=1`]) expect(safeNext(bad)).toBeNull();
    expect(publishingSettingsUrl('https://app.example/', { connected: 'youtube' }, form)).toBe(`https://app.example${form}&publishing=connected`);
    expect(publishingSettingsUrl('https://app.example', { error: 'denied' }, 'https://evil.example'))
      .toBe('https://app.example/settings?publishing_error=denied#connected-accounts');
  });
});
