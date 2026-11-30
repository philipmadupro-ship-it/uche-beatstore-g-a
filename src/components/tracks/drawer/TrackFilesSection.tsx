'use client';

/**
 * Every file a track has, in one list (AUDIO-01): master, WAV, stems — each
 * with the same storage and offline wording the offline page, the project
 * Files section and the Studio use (`lib/assets`). Read-only: saving offline
 * stays on the controls that already do it. Stems are read only when the
 * track says they are done, through the same stems API the Studio uses.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast, confirmToast } from '@/hooks/useToast';
import { DAW_APP_LABEL, dawOf, dawRowInfo } from '@/lib/projects/daw';
import { assetsOfTrackFiles } from '@/lib/assets';
import type { TrackFileView } from '@/lib/tracks/track-files';
import { uploadTrackFile } from '@/lib/tracks/upload-track-file';
import { useOfflineCache } from '@/hooks/useOfflineCache';
import {
  assetKindLabel,
  assetsOfTrack,
  locationLabel,
  offlineCacheId,
  offlineLabel,
  studioHref,
  withOfflineState,
  type StemRefs,
} from '@/lib/assets';

interface Props {
  trackId: string;
  title?: string | null;
  audioUrl?: string | null;
  wavUrl?: string | null;
  stemsDone?: boolean;
}

interface Candidate { id: string; label: string; file_name: string; project: { id: string; name: string | null } }
interface DawMeta { app: string; appVersion: string | null; bpm: number | null }

const ACTION = 'shrink-0 text-[10px] font-mono uppercase tracking-[0.2em] text-white/60 underline-offset-4 hover:text-white hover:underline disabled:opacity-40';
const LABEL = 'text-[10px] font-mono uppercase tracking-[0.2em] text-white/40';

export function TrackFilesSection({ trackId, title, audioUrl, wavUrl, stemsDone }: Props) {
  // Keyed by track so a previous track's stems never show against the next one.
  const [loaded, setLoaded] = useState<{ trackId: string; refs: StemRefs } | null>(null);
  const stems = stemsDone && loaded?.trackId === trackId ? loaded.refs : null;
  const { cached } = useOfflineCache();

  // Song project files (migration 211): a DAW session attached to this song itself.
  const [songFiles, setSongFiles] = useState<{ trackId: string; files: TrackFileView[]; ready: boolean } | null>(null);
  const [metas, setMetas] = useState<Record<string, DawMeta>>({});
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [busy, setBusy] = useState(false);
  const addRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const replaceId = useRef<string | null>(null);
  const files = useMemo(() => (songFiles?.trackId === trackId ? songFiles.files : []), [songFiles, trackId]);

  const reload = useCallback(async () => {
    try {
      const r = await fetch(`/api/tracks/${trackId}/files`);
      const d = r.ok ? ((await r.json()) as { schemaReady?: boolean; files?: TrackFileView[] }) : null;
      setSongFiles({ trackId, files: d?.files ?? [], ready: !!d && d.schemaReady !== false });
    } catch {
      setSongFiles({ trackId, files: [], ready: false });
    }
  }, [trackId]);

  useEffect(() => {
    void reload();
    setCandidates(null);
  }, [reload]);

  const fileKey = files.map((x) => x.id).join(',');
  useEffect(() => {
    let cancelled = false;
    for (const id of fileKey ? fileKey.split(',') : []) {
      fetch(`/api/tracks/${trackId}/files/${id}/meta`)
        .then((r) => (r.ok ? (r.json() as Promise<DawMeta>) : null))
        .then((m) => { if (!cancelled && m && typeof m.app === 'string') setMetas((prev) => ({ ...prev, [id]: m })); })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [trackId, fileKey]);

  const add = async (list: FileList | null, replacing?: string) => {
    const file = list?.[0];
    if (!file) return;
    setBusy(true);
    try {
      await uploadTrackFile(trackId, file, { replaceId: replacing });
      await reload();
    } catch (err) {
      toast.error(`Could not upload ${file.name}`, err instanceof Error ? err.message : 'Try again');
    } finally {
      setBusy(false);
    }
  };

  const openLinkPicker = async () => {
    try {
      const r = await fetch(`/api/tracks/${trackId}/files/candidates`);
      const d = r.ok ? ((await r.json()) as { candidates?: Candidate[] }) : null;
      setCandidates(d?.candidates ?? []);
    } catch {
      setCandidates([]);
    }
  };

  const link = async (c: Candidate) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/tracks/${trackId}/files/link`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project_asset_id: c.id }),
      });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'Could not link');
      setCandidates(null);
      await reload();
    } catch (err) {
      toast.error('Could not link the file', err instanceof Error ? err.message : 'Try again');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (v: TrackFileView) => {
    const ok = await confirmToast(
      v.linked ? `Unlink ${v.label}?` : `Delete ${v.label}?`,
      v.linked ? `It stays in ${v.project?.name ?? 'its project'}.` : undefined,
      { confirmLabel: v.linked ? 'Unlink' : 'Delete', danger: !v.linked },
    );
    if (!ok) return;
    try {
      const res = await fetch(`/api/tracks/${trackId}/files/${v.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'Failed');
      await reload();
    } catch (err) {
      toast.error('Could not remove the file', err instanceof Error ? err.message : 'Try again');
    }
  };

  useEffect(() => {
    if (!stemsDone) return;
    let cancelled = false;
    fetch(`/api/stems?track_id=${encodeURIComponent(trackId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const s = d?.stem || d?.stems || d;
        if (cancelled || !s) return;
        setLoaded({ trackId, refs: { vocals: s.vocals_url, drums: s.drums_url, bass: s.bass_url, other: s.other_url } });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [trackId, stemsDone]);

  const rows = useMemo(() => {
    const byId = new Map(cached.map((m) => [m.id, m]));
    return withOfflineState(
      assetsOfTrack({ id: trackId, title, audio_url: audioUrl, wav_url: wavUrl }, stems),
      offlineCacheId,
      byId,
    );
  }, [trackId, title, audioUrl, wavUrl, stems, cached]);

  const songRows = useMemo(() => {
    const byId = new Map(files.map((v) => [v.id, v]));
    return assetsOfTrackFiles(files).map((a) => ({ asset: a, view: byId.get(a.id.split(':').pop() as string) as TrackFileView }));
  }, [files]);

  const songReady = songFiles?.trackId === trackId && songFiles.ready;
  if (rows.length === 0 && songRows.length === 0 && !songReady) return null;
  return (
    <section aria-label="Files" data-testid="track-files" className="border-b border-white/10 px-6 py-5">
      <p className={LABEL}>Files</p>
      <ul className="mt-2 divide-y divide-white/[0.06]">
        {rows.map((a) => {
          const word = offlineLabel(a.offline);
          return (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-[11px]" data-testid={`track-file-${a.source}${a.kind === 'stem' ? `-${a.id.split(':').pop()}` : ''}`}>
              <span className="min-w-0 break-words text-white/80">{a.label}</span>
              {a.source !== 'track_audio' && studioHref(a) && (
                <a
                  href={studioHref(a) as string}
                  data-testid={`track-file-studio-${a.id.split(':').slice(2).join('-')}`}
                  className="shrink-0 text-[10px] font-mono uppercase tracking-[0.2em] text-white/60 underline-offset-4 hover:text-white hover:underline"
                >
                  Open in Studio
                </a>
              )}
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                <span>{assetKindLabel(a.kind)} · {locationLabel(a.location)}</span>
                {word && <span className={a.offline === 'saved' ? 'text-[#6DC6A4]' : a.offline === 'stale' ? 'text-white/70' : ''}>{word}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {songReady && (
        <div data-testid="song-project-files" className={rows.length ? 'mt-4 border-t border-white/[0.06] pt-4' : ''}>
          <p className={LABEL}>Project files</p>
          {songRows.length === 0 && <p className="mt-2 text-[11px] text-white/40">No DAW project attached to this song.</p>}
          <ul className="mt-2 divide-y divide-white/[0.06]">
            {songRows.map(({ asset, view }) => {
              const meta = metas[view.id];
              const info = dawRowInfo(view.file_name, meta);
              // "FL Studio 21.2 · 140 BPM": the app (from the file's own header when read, else its extension) and what it holds.
              const appName = meta?.app ?? (dawOf(view.file_name) ? DAW_APP_LABEL[dawOf(view.file_name)!.app] : null);
              const detail = [appName ? [appName, meta?.appVersion].filter(Boolean).join(' ') : info.kindLabel, meta?.bpm != null ? `${meta.bpm} BPM` : null].filter(Boolean).join(' · ');
              return (
                <li key={view.id} data-testid={`song-file-${view.id}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-[11px]">
                  <span className="min-w-0 break-words text-white/80">{view.label}</span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                    Project file · {detail}{view.linked && view.project?.name ? ` · in ${view.project.name}` : ''}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {asset.openUrl && <a href={asset.openUrl} download className={ACTION} data-testid={`song-file-download-${view.id}`}>Download</a>}
                    {!view.linked && (
                      <button type="button" disabled={busy} className={ACTION} data-testid={`song-file-replace-${view.id}`}
                        onClick={() => { replaceId.current = view.id; replaceRef.current?.click(); }}>Replace</button>
                    )}
                    <button type="button" disabled={busy} className={ACTION} data-testid={`song-file-remove-${view.id}`} onClick={() => void remove(view)}>
                      {view.linked ? 'Unlink' : 'Remove'}
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <button type="button" disabled={busy} className={ACTION} data-testid="song-file-add" onClick={() => addRef.current?.click()}>Add project file</button>
            <button type="button" disabled={busy} className={ACTION} data-testid="song-file-link" onClick={() => void openLinkPicker()}>Link from project…</button>
          </div>
          <input ref={addRef} type="file" hidden data-testid="song-file-input" accept=".flp,.als,.rpp,.ptx,.cpr,.zip"
            onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
          <input ref={replaceRef} type="file" hidden data-testid="song-file-replace-input" accept=".flp,.als,.rpp,.ptx,.cpr,.zip"
            onChange={(e) => { const id = replaceId.current; void add(e.target.files, id ?? undefined); e.target.value = ''; }} />
          {candidates && (
            <div data-testid="song-file-candidates" className="mt-2 rounded-lg border border-white/10 p-2">
              {candidates.length === 0 ? (
                <p className="text-[11px] text-white/40">No DAW files in this song&apos;s projects to link.</p>
              ) : (
                <ul className="divide-y divide-white/[0.06]">
                  {candidates.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5 text-[11px]">
                      <span className="min-w-0 break-words text-white/80">{c.label}<span className="text-white/40"> · {c.project.name ?? 'Project'}</span></span>
                      <button type="button" disabled={busy} className={ACTION} data-testid={`song-file-link-${c.id}`} onClick={() => void link(c)}>Link</button>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className={`${ACTION} mt-1`} onClick={() => setCandidates(null)}>Close</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
