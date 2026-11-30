import { NextRequest, NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/db';
import { requireProducer } from '@/lib/auth/ownership';
import { readBody } from '@/lib/validate';
import { TaxonomyKindSchema, TaxonomyOrderBodySchema, TaxonomyPutBodySchema } from '@/lib/contracts';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { loadTaxonomy } from '@/lib/crm/taxonomy-store';
import {
  TAXONOMY_ROW_CAP, buildTaxonomy, isBuiltinKey, labelTaken, normalizeRowInput, positionsFor, slugKey,
  type TaxonomyRow,
} from '@/lib/crm/taxonomy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.crm.taxonomy');

const notReady = () => NextResponse.json(
  { error: 'Customising stages and roles needs migration 212 (crm_taxonomy), which has not been applied yet.', schemaReady: false },
  { status: 503 },
);

/** GET /api/crm/taxonomy — the owner's stages and roles, hidden ones included. */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ schemaReady: false, stages: buildTaxonomy('stage'), roles: buildTaxonomy('role') });
  }
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const t = await loadTaxonomy(auth.admin, auth.userId);
  return NextResponse.json({ schemaReady: t.schemaReady, stages: t.stages, roles: t.roles });
}

/**
 * PUT /api/crm/taxonomy { kind, key?, label?, color?, hidden?, role_group? }
 * No `key` creates a custom value from `label`. A `key` changes that value:
 * the fields sent are written, the rest stay (a built-in gets an override row).
 */
export async function PUT(req: NextRequest) {
  if (!isSupabaseConfigured()) return notReady();
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, TaxonomyPutBodySchema);
  if (!parsed.ok) return parsed.res;
  const body = parsed.data;
  const { admin, userId } = auth;

  try {
    const t = await loadTaxonomy(admin, userId);
    if (!t.schemaReady) return notReady();
    const entries = body.kind === 'stage' ? t.stages : t.roles;
    const existing = body.key ? t.rows.find((r) => r.kind === body.kind && r.key === body.key) : undefined;

    let key = body.key;
    if (!key) {
      if (!body.label) return NextResponse.json({ error: 'Give it a name' }, { status: 400 });
      key = slugKey(body.label, entries.map((e) => e.key));
    } else if (!isBuiltinKey(body.kind, key) && !existing) {
      return NextResponse.json({ error: 'Unknown value' }, { status: 404 });
    }
    if (body.label && labelTaken(entries, body.label, key)) {
      return NextResponse.json({ error: `You already have "${body.label}"` }, { status: 409 });
    }
    if (!existing && t.rows.filter((r) => r.kind === body.kind).length >= TAXONOMY_ROW_CAP) {
      return NextResponse.json({ error: `You can keep up to ${TAXONOMY_ROW_CAP} custom or changed values here.` }, { status: 409 });
    }

    const merged = normalizeRowInput({
      kind: body.kind,
      key,
      label: body.label ?? existing?.label ?? null,
      color: body.color !== undefined ? body.color : existing?.color ?? null,
      hidden: body.hidden ?? existing?.hidden ?? false,
      role_group: body.role_group !== undefined ? body.role_group : existing?.role_group ?? null,
      position: existing?.position ?? (isBuiltinKey(body.kind, key) ? null : (entries.length + 1) * 10),
    });
    if (!merged.ok) return NextResponse.json({ error: merged.error }, { status: 400 });

    const { error } = await admin
      .from('crm_taxonomy')
      .upsert({ user_id: userId, ...merged.row, updated_at: new Date().toISOString() }, { onConflict: 'user_id,kind,key' });
    if (error) throw error;
    const next = await loadTaxonomy(admin, userId);
    return NextResponse.json({ key, stages: next.stages, roles: next.roles }, { status: existing ? 200 : 201 });
  } catch (err) {
    log.error('save failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not save' }, { status: 500 });
  }
}

/** PATCH /api/crm/taxonomy { kind, order } — write a whole order down. Unknown keys are refused. */
export async function PATCH(req: NextRequest) {
  if (!isSupabaseConfigured()) return notReady();
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const parsed = await readBody(req, TaxonomyOrderBodySchema);
  if (!parsed.ok) return parsed.res;
  const { kind, order } = parsed.data;
  const { admin, userId } = auth;
  try {
    const t = await loadTaxonomy(admin, userId);
    if (!t.schemaReady) return notReady();
    const entries = kind === 'stage' ? t.stages : t.roles;
    const known = new Set(entries.map((e) => e.key));
    if (new Set(order).size !== order.length || order.some((k) => !known.has(k))) {
      return NextResponse.json({ error: 'That order names a value you do not have' }, { status: 400 });
    }
    // Keys the client left out keep their place, after the ones it named.
    const full = [...order, ...entries.map((e) => e.key).filter((k) => !order.includes(k))];
    const pos = positionsFor(full);
    const have = new Map(t.rows.filter((r) => r.kind === kind).map((r) => [r.key, r]));
    const rows = full.map((key) => {
      const r = have.get(key);
      return {
        user_id: userId, kind, key,
        label: r?.label ?? null, color: r?.color ?? null, hidden: r?.hidden ?? false, role_group: r?.role_group ?? null,
        position: pos[key], updated_at: new Date().toISOString(),
      };
    });
    if (new Set([...have.keys(), ...full]).size > TAXONOMY_ROW_CAP) {
      return NextResponse.json({ error: 'Too many values to reorder' }, { status: 409 });
    }
    const { error } = await admin.from('crm_taxonomy').upsert(rows, { onConflict: 'user_id,kind,key' });
    if (error) throw error;
    const next = await loadTaxonomy(admin, userId);
    return NextResponse.json({ stages: next.stages, roles: next.roles });
  } catch (err) {
    log.error('reorder failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not save the order' }, { status: 500 });
  }
}

/**
 * DELETE /api/crm/taxonomy?kind=&key= — a built-in is RESET to its defaults
 * (its override row goes); a custom value is removed, but only when no contact
 * holds it (409 with the count — hide it instead).
 */
export async function DELETE(req: NextRequest) {
  if (!isSupabaseConfigured()) return notReady();
  const auth = await requireProducer();
  if (!auth.ok) return auth.res;
  const kindParsed = TaxonomyKindSchema.safeParse(req.nextUrl.searchParams.get('kind'));
  const key = (req.nextUrl.searchParams.get('key') ?? '').trim();
  if (!kindParsed.success || !key) return NextResponse.json({ error: 'kind and key are required' }, { status: 400 });
  const kind = kindParsed.data;
  const { admin, userId } = auth;
  try {
    const t = await loadTaxonomy(admin, userId);
    if (!t.schemaReady) return notReady();
    const row = t.rows.find((r: TaxonomyRow) => r.kind === kind && r.key === key);
    if (!row) return isBuiltinKey(kind, key)
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: 'Unknown value' }, { status: 404 });

    if (!isBuiltinKey(kind, key)) {
      const col = kind === 'stage' ? ['crm_status'] : ['category', 'secondary_category'];
      let used = 0;
      for (const c of col) {
        const q = admin.from('contacts').select('id', { count: 'exact', head: true }).eq('user_id', userId);
        const { count, error } = kind === 'stage' ? await q.eq(c, key) : await q.ilike(c, key);
        if (error) throw error;
        used += count ?? 0;
      }
      if (used > 0) {
        return NextResponse.json({ error: `${used} contact${used === 1 ? '' : 's'} still use this. Hide it instead.`, used }, { status: 409 });
      }
    }
    const { error } = await admin.from('crm_taxonomy').delete().eq('user_id', userId).eq('kind', kind).eq('key', key);
    if (error) throw error;
    const next = await loadTaxonomy(admin, userId);
    return NextResponse.json({ stages: next.stages, roles: next.roles });
  } catch (err) {
    log.error('delete failed', { error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not remove it' }, { status: 500 });
  }
}
