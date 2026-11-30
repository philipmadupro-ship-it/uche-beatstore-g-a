import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { requireProducer } from '@/lib/auth/ownership';
import { readBody } from '@/lib/validate';
import { AddonPresetBodySchema } from '@/lib/contracts';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { isCheckViolation, presetsNotReady, publishPresetsNotReady } from '@/lib/addons/presets-http';
import { PRESETS_PER_KIND_MAX, parsePreset, type AddonPreset } from '@/lib/addons/presets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.addons.presets');
const COLUMNS = 'id, kind, name, settings, updated_at';


function toPresets(rows: unknown[]): AddonPreset[] {
  return rows.map((r) => parsePreset(r, 'account')).filter((p): p is AddonPreset => p !== null);
}

/** GET /api/addons/presets — the producer's own presets, every kind. */
export async function GET() {
  if (!isSupabaseConfigured()) return NextResponse.json({ schemaReady: false, presets: [] });
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const { data, error } = await auth.admin.from('addon_presets').select(COLUMNS).eq('user_id', auth.userId).order('updated_at', { ascending: false });
  if (error) {
    if (isMissingSchema(error)) return NextResponse.json({ schemaReady: false, presets: [] });
    log.error('list failed', { error: error.message });
    return NextResponse.json({ error: 'Could not load presets' }, { status: 500 });
  }
  return NextResponse.json({ schemaReady: true, presets: toPresets(data ?? []) });
}

/**
 * POST /api/addons/presets { kind, name, settings } — save a preset. A preset
 * with the same name and kind (any case) is replaced, so "Save" twice under
 * one name updates it rather than failing.
 */
export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) return presetsNotReady();
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, AddonPresetBodySchema);
  if (!parsed.ok) return parsed.res;
  const body = parsed.data;
  const name = body.name.trim();
  const { admin, userId } = auth;

  try {
    // Probe with a read first: an INSERT into a missing table is an empty 404 PostgREST cannot name.
    const existing = await admin.from('addon_presets').select('id, name').eq('user_id', userId).eq('kind', body.kind);
    if (existing.error) {
      if (isMissingSchema(existing.error)) return presetsNotReady();
      throw existing.error;
    }
    const rows = (existing.data ?? []) as Array<{ id: string; name: string }>;
    const same = rows.find((r) => r.name.trim().toLowerCase() === name.toLowerCase());
    if (same) {
      const { data, error } = await admin
        .from('addon_presets')
        .update({ name, settings: body.settings, updated_at: new Date().toISOString() })
        .eq('id', same.id)
        .eq('user_id', userId)
        .select(COLUMNS)
        .single();
      if (error || !data) throw error ?? new Error('no row');
      return NextResponse.json({ preset: toPresets([data])[0] });
    }
    if (rows.length >= PRESETS_PER_KIND_MAX) {
      return NextResponse.json({ error: `You already have ${PRESETS_PER_KIND_MAX} presets of this kind. Delete one first.` }, { status: 409 });
    }
    const { data, error } = await admin
      .from('addon_presets')
      .insert({ user_id: userId, kind: body.kind, name, settings: body.settings })
      .select(COLUMNS)
      .single();
    if (error || !data) throw error ?? new Error('no row');
    return NextResponse.json({ preset: toPresets([data])[0] }, { status: 201 });
  } catch (err) {
    if (body.kind === 'publish' && isCheckViolation(err)) return publishPresetsNotReady();
    log.error('save failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not save the preset' }, { status: 500 });
  }
}
