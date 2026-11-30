/** What the browser sees of a token: never the hash, never the secret. */
export const TOKEN_COLUMNS = 'id, name, token_prefix, scopes, last_used_at, expires_at, created_at';

export interface TokenListRow {
  id: string;
  name: string;
  token_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface TokenView {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export function isActiveToken(row: { expires_at: string | null }, now = Date.now()): boolean {
  return !row.expires_at || Date.parse(row.expires_at) > now;
}

export function toTokenView(row: TokenListRow): TokenView {
  return {
    id: row.id,
    name: row.name,
    prefix: row.token_prefix,
    scopes: row.scopes,
    lastUsedAt: row.last_used_at,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}
