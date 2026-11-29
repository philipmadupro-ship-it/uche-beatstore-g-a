/**
 * The DAW plugin's routes (/api/plugin/*) take a personal access token with
 * `beats:write` (mig 210) and nothing else: no cookie path, so a browser
 * session can never be confused for the plugin and a plugin token reaches only
 * what the plugin needs. Videos still go through the visualizer routes, which
 * the same token reaches with `visualizer:write`.
 */
import type { NextRequest } from 'next/server';
import { authenticateToken, failWith, type TokenAuth } from '@/lib/visualizers/auth';
import { looksLikeToken } from '@/lib/auth/api-token';

export async function requirePluginToken(req: NextRequest): Promise<TokenAuth> {
  const header = req.headers.get('authorization');
  if (!looksLikeToken(header)) return failWith(401, 'Sign in from the plugin first (Authorization: Bearer u2c_…).');
  return authenticateToken(header, 'beats:write');
}
