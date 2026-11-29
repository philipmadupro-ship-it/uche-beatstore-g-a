import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { requireProducer } from '@/lib/auth/ownership';
import { createLogger } from '@/lib/log';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { presetsNotReady } from '@/lib/addons/presets-http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.addons.presets.id');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** DELETE /api/addons/presets/[id] — remove one of the producer's own presets. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (!isSupabaseConfigured()) return presetsNotReady();
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const { data, error } = await auth.admin.from('addon_presets').delete().eq('id', id.toLowerCase()).eq('user_id', auth.userId).select('id');
  if (error) {
    if (isMissingSchema(error)) return presetsNotReady();
    log.error('delete failed', { error: error.message });
    return NextResponse.json({ error: 'Could not delete the preset' }, { status: 500 });
  }
  if (!data || data.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
