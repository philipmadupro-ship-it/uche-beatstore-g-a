import { describe, expect, it } from 'vitest';
import { cleanClientName, generateDeviceCode, generateUserCode, hashDeviceCode, isDecidable, isDeviceCode, judgePoll, normalizeUserCode } from './link';

const now = Date.parse('2026-11-29T02:00:00Z');
const later = new Date(now + 60_000).toISOString();
const earlier = new Date(now - 1).toISOString();

describe('plugin link codes', () => {
  it('user codes are 8 unambiguous characters with a dash', () => {
    for (let i = 0; i < 200; i++) expect(generateUserCode()).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });
  it('normalizes what a person types', () => {
    expect(normalizeUserCode('abcd efgh')).toBe('ABCD-EFGH');
    expect(normalizeUserCode(' ab-cd-ef-gh ')).toBe('ABCD-EFGH');
    expect(normalizeUserCode('ABCDEFG')).toBeNull();
    expect(normalizeUserCode(42)).toBeNull();
  });
  it('device codes are secret-shaped and stored only as a hash', () => {
    const { deviceCode, hash } = generateDeviceCode();
    expect(isDeviceCode(deviceCode)).toBe(true);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(hashDeviceCode(deviceCode));
    expect(hash).not.toContain(deviceCode);
    expect(isDeviceCode('u2c_' + 'a'.repeat(43))).toBe(false);
  });
  it('cleans the device name', () => {
    expect(cleanClientName('  FL\nStudio   on PC ')).toBe('FL Studio on PC');
    expect(cleanClientName('')).toBe('U2C plugin');
    expect(cleanClientName('x'.repeat(200))).toHaveLength(80);
  });
});

describe('judgePoll', () => {
  const base = { status: 'pending' as const, expires_at: later, user_id: null, last_poll_at: null };
  it('pending until approved', () => expect(judgePoll(base, now)).toEqual({ kind: 'pending' }));
  it('too fast is slow_down', () => expect(judgePoll({ ...base, last_poll_at: new Date(now - 200).toISOString() }, now)).toEqual({ kind: 'slow_down' }));
  it('approved issues to the approver', () => expect(judgePoll({ ...base, status: 'approved', user_id: 'u1' }, now)).toEqual({ kind: 'issue', userId: 'u1' }));
  it('an approval past expiry issues nothing', () => expect(judgePoll({ ...base, status: 'approved', user_id: 'u1', expires_at: earlier }, now)).toEqual({ kind: 'expired' }));
  it('denied and used are final', () => {
    expect(judgePoll({ ...base, status: 'denied' }, now)).toEqual({ kind: 'denied' });
    expect(judgePoll({ ...base, status: 'consumed', user_id: 'u1' }, now)).toEqual({ kind: 'used' });
  });
  it('only an open, unexpired request can be decided', () => {
    expect(isDecidable(base, now)).toBe(true);
    expect(isDecidable({ ...base, expires_at: earlier }, now)).toBe(false);
    expect(isDecidable({ ...base, status: 'approved' }, now)).toBe(false);
  });
});
