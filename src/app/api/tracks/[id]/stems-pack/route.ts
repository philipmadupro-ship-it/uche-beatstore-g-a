import { NextRequest, NextResponse } from 'next/server';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { hasStems } from '@/lib/addons/stems-pack';
import { loadStemsPackTrack, stemsPackResponse } from '@/lib/addons/stems-pack.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const log = createLogger('api.tracks.stems-pack');

/**
 * GET /api/tracks/[id]/stems-pack[?midi=0][&master=1] — the stems + MIDI pack
 * of one of the producer's beats as one zip. Owner only. 409 while the beat
 * has no finished stems (separate them first from the track drawer).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Needs Supabase.' }, { status: 501 });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  const sp = new URL(req.url).searchParams;
  try {
    const track = await loadStemsPackTrack(auth.admin, id, auth.userId);
    if (!track) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (!hasStems(track.stems)) {
      return NextResponse.json({ error: 'This beat has no stems yet. Separate stems from the track drawer first.' }, { status: 409 });
    }
    return stemsPackResponse(req, track, { includeMidi: sp.get('midi') !== '0', includeMaster: sp.get('master') === '1' });
  } catch (err) {
    log.error('stems pack failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not build the stems pack' }, { status: 500 });
  }
}
