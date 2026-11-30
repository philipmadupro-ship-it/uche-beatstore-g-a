/**
 * A connected social account's refresh token at rest (mig 211). Whoever holds
 * it can upload to the producer's channel, so it is stored only as AES-256-GCM
 * ciphertext in `social_accounts.refresh_token_enc` (service role only) and is
 * never logged, returned or selected by a route that answers a browser.
 *
 * Same scheme as the Label OS digest webhook (`lib/labelos/webhook-secret.ts`),
 * with its own key-derivation label so one secret never yields the same key
 * for both:
 *
 *   v1.<kid>.<salt>.<iv>.<ciphertext+tag>      (base64url parts)
 *
 *  - key: HKDF-SHA256 over the server secret with a random 16-byte salt per row;
 *  - iv: random 12 bytes per encryption;
 *  - aad: `<user id>:<platform>`, so a ciphertext copied onto another row does not open;
 *  - kid: first 8 hex of sha256(secret). `SOCIAL_TOKEN_SECRET` is current,
 *    `SOCIAL_TOKEN_SECRET_PREVIOUS` (comma separated) still decrypts. Without
 *    `SOCIAL_TOKEN_SECRET` the Supabase service role key is used, as
 *    `SHARE_MEDIA_TOKEN_SECRET` does.
 */
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';

export class TokenSecretUnavailableError extends Error {
  constructor() {
    super('No server secret is configured for social account tokens');
    this.name = 'TokenSecretUnavailableError';
  }
}

const VERSION = 'v1';
const INFO = 'beatstore/social-token/v1';

const kidOf = (secret: string): string => createHash('sha256').update(secret).digest('hex').slice(0, 8);
const b64 = (b: Buffer): string => b.toString('base64url');
const aadOf = (userId: string, platform: string) => Buffer.from(`${userId}:${platform}`);

export function tokenSecrets(env: NodeJS.ProcessEnv = process.env): string[] {
  const current = env.SOCIAL_TOKEN_SECRET?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  const previous = (env.SOCIAL_TOKEN_SECRET_PREVIOUS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return [...new Set([current, ...previous].filter(Boolean))];
}

function deriveKey(secret: string, salt: Buffer): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, salt, INFO, 32));
}

export function sealToken(plain: string, userId: string, platform: string, env: NodeJS.ProcessEnv = process.env): string {
  const [secret] = tokenSecrets(env);
  if (!secret) throw new TokenSecretUnavailableError();
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', deriveKey(secret, salt), iv);
  cipher.setAAD(aadOf(userId, platform));
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final(), cipher.getAuthTag()]);
  return [VERSION, kidOf(secret), b64(salt), b64(iv), b64(body)].join('.');
}

/** The plaintext, or null for anything that does not open. Never throws on bad input. */
export function openToken(stored: string, userId: string, platform: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const parts = stored.split('.');
  if (parts.length !== 5 || parts[0] !== VERSION) return null;
  const [, kid, saltRaw, ivRaw, bodyRaw] = parts;
  const salt = Buffer.from(saltRaw, 'base64url');
  const iv = Buffer.from(ivRaw, 'base64url');
  const body = Buffer.from(bodyRaw, 'base64url');
  if (salt.length !== 16 || iv.length !== 12 || body.length < 17) return null;
  for (const secret of tokenSecrets(env).filter((s) => kidOf(s) === kid)) {
    try {
      const decipher = createDecipheriv('aes-256-gcm', deriveKey(secret, salt), iv);
      decipher.setAAD(aadOf(userId, platform));
      decipher.setAuthTag(body.subarray(body.length - 16));
      return Buffer.concat([decipher.update(body.subarray(0, body.length - 16)), decipher.final()]).toString('utf8');
    } catch {
      // Wrong key, other row, or altered: try the next, then give up.
    }
  }
  return null;
}
