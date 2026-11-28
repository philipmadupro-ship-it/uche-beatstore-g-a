import { NextResponse } from 'next/server';
import { requireProducer } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { isUUID } from '@/lib/uuid';
import { createLogger } from '@/lib/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.settings.tokens.item');

/** DELETE /api/settings/tokens/[id] — revoke (the row stays, so "last used" history is kept). */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured() || !isUUID(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const { data, error } = await auth.admin
    .from('api_tokens')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', auth.userId)
    .is('revoked_at', null)
    .select('id')
    .maybeSingle();
  if (error) {
    log.error('revoke failed', { error: error.message });
    return NextResponse.json({ error: 'Could not revoke the token' }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ success: true });
}
