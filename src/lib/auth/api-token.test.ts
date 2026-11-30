import { describe, expect, it } from 'vitest';
import { bearerToken, generateToken, hashToken, judgeToken, looksLikeToken } from './api-token';

describe('api tokens', () => {
  it('generates a token whose hash is what gets stored', () => {
    const { token, hash, prefix } = generateToken();
    expect(token).toMatch(/^u2c_[A-Za-z0-9_-]{43}$/);
    expect(hash).toBe(hashToken(token));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(prefix).toBe(token.slice(0, 8));
    expect(generateToken().token).not.toBe(token);
  });
  it('reads only well-formed bearer tokens', () => {
    const { token } = generateToken();
    expect(bearerToken(`Bearer ${token}`)).toBe(token);
    expect(bearerToken(`bearer ${token}`)).toBe(token);
    expect(bearerToken(token)).toBeNull();
    expect(bearerToken('Bearer eyJhbGciOi.jwt.like')).toBeNull();
    expect(bearerToken('Bearer u2c_short')).toBeNull();
    expect(bearerToken(null)).toBeNull();
  });
  it('recognises a malformed attempt as ours so it is refused, not ignored', () => {
    expect(looksLikeToken('Bearer u2c_short')).toBe(true);
    expect(looksLikeToken('Bearer eyJ.jwt')).toBe(false);
  });
  it('judges revoked, expired and out-of-scope tokens', () => {
    const base = { user_id: 'u1', scopes: ['visualizer:write'], expires_at: null, revoked_at: null };
    expect(judgeToken(base, 'visualizer:write')).toEqual({ ok: true, userId: 'u1' });
    expect(judgeToken({ ...base, revoked_at: '2026-01-01' }, 'visualizer:write')).toEqual({ ok: false, reason: 'revoked' });
    expect(judgeToken({ ...base, expires_at: '2026-01-01T00:00:00Z' }, 'visualizer:write', Date.parse('2026-06-01'))).toEqual({ ok: false, reason: 'expired' });
    expect(judgeToken({ ...base, expires_at: '2027-01-01T00:00:00Z' }, 'visualizer:write', Date.parse('2026-06-01')).ok).toBe(true);
    expect(judgeToken({ ...base, scopes: [] }, 'visualizer:write')).toEqual({ ok: false, reason: 'scope' });
  });
});
