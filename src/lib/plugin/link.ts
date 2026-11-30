/**
 * Plugin sign-in (mig 210), pure parts. The DAW plugin asks for a link and
 * shows a short code; the producer approves it at /link in a browser where
 * they are already signed in; the plugin polls with its secret device code and
 * receives a fresh personal access token once.
 *
 * The user code is 8 characters from an alphabet without look-alikes (no 0/O,
 * 1/I/L), shown as `ABCD-EFGH`. The device code is 256 random bits, and only
 * its SHA-256 is stored.
 */
import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { TokenScope } from '@/lib/auth/token-scopes';

export const LINK_TTL_MS = 10 * 60_000;
export const POLL_INTERVAL_S = 3;
/** What a plugin's token may do: send beats and their videos. Never render, never anything else. */
export const PLUGIN_TOKEN_SCOPES: TokenScope[] = ['visualizer:write', 'beats:write'];
/** Plugin tokens expire; the producer signs in again from the plugin. */
export const PLUGIN_TOKEN_DAYS = 180;

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const USER_CODE_SHAPE = /^[A-Z2-9]{4}-[A-Z2-9]{4}$/;
const DEVICE_CODE_SHAPE = /^u2cdev_[A-Za-z0-9_-]{43}$/;

export function generateUserCode(rand: (max: number) => number = randomInt): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += CODE_ALPHABET[rand(CODE_ALPHABET.length)];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

export function generateDeviceCode(): { deviceCode: string; hash: string } {
  const deviceCode = 'u2cdev_' + randomBytes(32).toString('base64url');
  return { deviceCode, hash: hashDeviceCode(deviceCode) };
}

export function hashDeviceCode(code: string): string {
  return createHash('sha256').update(code, 'utf8').digest('hex');
}

export function isDeviceCode(code: unknown): code is string {
  return typeof code === 'string' && DEVICE_CODE_SHAPE.test(code);
}

/** What a person typed (any case, spaces, with or without the dash) as a code, or null. */
export function normalizeUserCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (raw.length !== 8) return null;
  const code = `${raw.slice(0, 4)}-${raw.slice(4)}`;
  return USER_CODE_SHAPE.test(code) ? code : null;
}

/** A name the plugin gives itself ("FL Studio on Studio-PC"), cleaned for display. */
export function cleanClientName(input: unknown): string {
  const s = typeof input === 'string' ? input.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : '';
  return (s || 'U2C plugin').slice(0, 80);
}

export interface LinkRow {
  status: 'pending' | 'approved' | 'denied' | 'consumed';
  expires_at: string;
  user_id: string | null;
  last_poll_at: string | null;
}

export type PollVerdict =
  | { kind: 'pending' }
  | { kind: 'slow_down' }
  | { kind: 'issue'; userId: string }
  | { kind: 'denied' }
  | { kind: 'expired' }
  | { kind: 'used' };

/** What a poll answers. Polling faster than the interval is told to slow down (RFC 8628 §3.5). */
export function judgePoll(row: LinkRow, now = Date.now()): PollVerdict {
  if (row.status === 'consumed') return { kind: 'used' };
  if (row.status === 'denied') return { kind: 'denied' };
  if (Date.parse(row.expires_at) <= now) return { kind: 'expired' };
  if (row.status === 'approved' && row.user_id) return { kind: 'issue', userId: row.user_id };
  if (row.last_poll_at && now - Date.parse(row.last_poll_at) < (POLL_INTERVAL_S * 1000) / 2) return { kind: 'slow_down' };
  return { kind: 'pending' };
}

/** Whether a producer may still approve or deny this request. */
export function isDecidable(row: Pick<LinkRow, 'status' | 'expires_at'>, now = Date.now()): boolean {
  return row.status === 'pending' && Date.parse(row.expires_at) > now;
}
