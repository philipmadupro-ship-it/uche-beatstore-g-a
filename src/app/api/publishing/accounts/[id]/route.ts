import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { requireProducer } from '@/lib/auth/ownership';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { isUUID } from '@/lib/uuid';
import { isMissingSchema, notReadyBody } from '@/lib/publishing/store.server';
import { openToken } from '@/lib/publishing/token-box';
import { revokeGrant } from '@/lib/publishing/youtube';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.publishing.accounts.id');

/**
 * DELETE /api/publishing/accounts/[id] — disconnect. Asks Google to drop the
 * grant (best effort; a failure there never keeps the account connected),
 * then deletes the row and its token. Uploads already made stay on YouTube;
 * open ones fail on their next run with "connect YouTube again".
 */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUUID(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (!isSupabaseConfigured()) return NextResponse.json(notReadyBody, { status: 503 });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  try {
    const read = await auth.admin
      .from('social_accounts')
      .select('id, platform, refresh_token_enc')
      .eq('id', id)
      .eq('user_id', auth.userId)
      .maybeSingle();
    if (read.error) {
      if (isMissingSchema(read.error)) return NextResponse.json(notReadyBody, { status: 503 });
      throw read.error;
    }
    const row = read.data as { id: string; platform: string; refresh_token_enc: string } | null;
    if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const token = openToken(row.refresh_token_enc, auth.userId, row.platform);
    const revoked = token && row.platform === 'youtube' ? await revokeGrant(token) : false;

    const del = await auth.admin.from('social_accounts').delete().eq('id', id).eq('user_id', auth.userId);
    if (del.error) throw del.error;
    return NextResponse.json({ ok: true, revoked });
  } catch (err) {
    log.error('disconnect failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not disconnect the account' }, { status: 500 });
  }
}
