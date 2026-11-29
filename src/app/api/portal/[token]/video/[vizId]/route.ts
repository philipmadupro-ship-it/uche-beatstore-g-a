import { NextRequest } from 'next/server';
import { streamSharedVideo } from '@/lib/visualizers/shared-stream';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/portal/[token]/video/[vizId]?expires&sig[&download=1] — a beat video
 * behind this link (Range). Watching and saving are separate signed grants,
 * minted by GET /api/portal/[token]/videos after the link's own gate.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string; vizId: string }> }) {
  const { token, vizId } = await params;
  return streamSharedVideo(req, 'portal', token, vizId);
}

export async function HEAD(req: NextRequest, ctx: { params: Promise<{ token: string; vizId: string }> }) {
  return GET(req, ctx);
}
