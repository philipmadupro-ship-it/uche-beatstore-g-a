import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { requirePluginToken } from '@/lib/plugin/auth';
import { appOrigin } from '@/lib/plugin/origin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/plugin/me → who the plugin is signed in as, and where their store lives. */
export async function GET(req: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Needs Supabase.' }, { status: 501 });
  const auth = await requirePluginToken(req);
  if (!auth.ok) return auth.res;
  const { data } = await auth.admin
    .from('creator_profiles')
    .select('display_name')
    .eq('user_id', auth.userId)
    .maybeSingle();
  const profile = (data ?? {}) as { display_name?: string | null };
  const origin = appOrigin(req);
  return NextResponse.json({
    producer: { display_name: profile.display_name ?? null },
    store_url: `${origin}/store`,
    library_url: `${origin}/library`,
  });
}
