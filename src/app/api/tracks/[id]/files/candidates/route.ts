import { NextRequest, NextResponse } from 'next/server';
import { requireRowOwnership } from '@/lib/auth/ownership';
import { isSupabaseConfigured } from '@/lib/db';
import { isMissingSchema } from '@/lib/artists/workspace-load';
import { errorMessage } from '@/lib/errors';
import { createLogger } from '@/lib/log';
import { fileExtension } from '@/lib/projects/assets';
import { DAW_EXTENSIONS } from '@/lib/projects/daw';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const log = createLogger('api.tracks.files.candidates');

/**
 * GET /api/tracks/[id]/files/candidates
 *
 * The DAW files (sessions, and zips that might be a bundled session) in the
 * projects that contain THIS song and are not linked to it yet — what the
 * drawer's "Link from project" offers. Owner-filtered at every read; no stored
 * reference. A zip is offered by name only: the link route reads its first
 * entry and refuses one that is not a session.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSupabaseConfigured()) return NextResponse.json({ candidates: [] });
  const auth = await requireRowOwnership('tracks', id);
  if (!auth.ok) return auth.res;
  const { admin, userId } = auth;
  try {
    const { data: memberships } = await admin.from('project_tracks').select('project_id').eq('track_id', id);
    const projectIds = [...new Set(((memberships ?? []) as Array<{ project_id: string }>).map((m) => m.project_id))];
    if (projectIds.length === 0) return NextResponse.json({ candidates: [] });

    const { data: projects } = await admin.from('projects').select('id, name').in('id', projectIds).eq('user_id', userId);
    const names = new Map(((projects ?? []) as Array<{ id: string; name: string | null }>).map((p) => [p.id, p.name]));
    const ownedProjectIds = [...names.keys()];
    if (ownedProjectIds.length === 0) return NextResponse.json({ candidates: [] });

    const { data: files, error } = await admin
      .from('project_assets')
      .select('id, project_id, label, file_name, size_bytes, position, created_at')
      .in('project_id', ownedProjectIds)
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    if (error) throw error;

    const { data: linked, error: linkedError } = await admin.from('track_files').select('project_asset_id').eq('track_id', id).eq('user_id', userId).not('project_asset_id', 'is', null);
    if (linkedError && !isMissingSchema(linkedError)) throw linkedError;
    const taken = new Set(((linked ?? []) as Array<{ project_asset_id: string }>).map((l) => l.project_asset_id));

    const candidates = ((files ?? []) as Array<{ id: string; project_id: string; label: string; file_name: string; size_bytes: number | string | null }>)
      .filter((f) => !taken.has(f.id) && (DAW_EXTENSIONS[fileExtension(f.file_name)] || fileExtension(f.file_name) === 'zip'))
      .map((f) => ({
        id: f.id,
        label: f.label,
        file_name: f.file_name,
        size_bytes: f.size_bytes == null ? null : Number(f.size_bytes),
        project: { id: f.project_id, name: names.get(f.project_id) ?? null },
      }));
    return NextResponse.json({ candidates });
  } catch (err) {
    log.error('candidates failed', { id, error: errorMessage(err) });
    return NextResponse.json({ error: 'Could not load project files' }, { status: 500 });
  }
}
