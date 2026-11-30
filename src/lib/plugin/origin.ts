import type { NextRequest } from 'next/server';

/** The store's public origin for links shown in the plugin: NEXT_PUBLIC_APP_URL, else the request's own. */
export function appOrigin(req: NextRequest): string {
  const env = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '');
  if (env && /^https?:\/\//.test(env)) return env;
  return req.nextUrl.origin;
}
