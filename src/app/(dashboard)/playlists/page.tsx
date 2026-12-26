'use client';

import { ChainLoader } from '@/components/ui/ChainLoader';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CollectionFolderStrip } from '@/components/ui/CollectionFolderStrip';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ListMusic, Plus, Clock } from '@/lib/ui/silverline';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast, confirmToast } from '@/hooks/useToast';
import { BatchActionBar, DeleteIcon } from '@/components/ui/BatchActionBar';
import { usePlayer } from '@/hooks/usePlayer';
import { MediaCard } from '@/components/ui/MediaCard';
import { PlaylistFilterBar } from '@/components/playlists/PlaylistFilterBar';
import { PlaylistOptionsMenu } from '@/components/playlists/PlaylistOptionsMenu';
import { renameCollection } from '@/lib/ui/rename-collection';
import { useRealtimeTable } from '@/hooks/useRealtimeTable';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';
import { filterAndSortPlaylists, DEFAULT_PLAYLIST_FILTERS, type PlaylistFilterState, type PlaylistListItem } from '@/lib/playlists/filters';
import { PlayGlyph } from '@/components/player/TransportIcons';
import { seededGradient } from '@/lib/ui/cover-gradient';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { LiquidGlassButton } from '@/components/ui/LiquidGlassButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { CreateProjectModal } from '@/components/layout/CreateProjectModal';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';

interface Playlist extends PlaylistListItem {
  cover_url?: string | null;
  total_duration?: number | null;
  preview_covers?: (string | null)[];
}
interface FolderRow { id: string; name: string; color?: string | null; cover_urls?: string[] }

const RECENTLY_KEY = 'antigravity-recent-playlists';
const MAX_RECENT = 6;
function loadRecentIds(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENTLY_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
function trackRecentOpen(id: string) { const prev = loadRecentIds().filter((x) => x !== id); localStorage.setItem(RECENTLY_KEY, JSON.stringify([id, ...prev].slice(0, MAX_RECENT))); }

function fmtDuration(secs: number): string {
  const h = Math.floor(secs / 3600); const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`; return `${Math.max(1, m)} min`;
}

export default function PlaylistsPage() {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [folders, setFolders] = useState<FolderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [filters, setFilters] = useState<PlaylistFilterState>(() => ({ ...DEFAULT_PLAYLIST_FILTERS, tags: new Set() }));
  const [togglingPin, setTogglingPin] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const hasMounted = useRef(false);
  useEffect(() => { setRecentIds(loadRecentIds()); hasMounted.current = true; }, []);

  const { setTrack, setQueue } = usePlayer();
  const router = useRouter();

  const fetchPlaylists = async () => {
    try {
      const res = await fetch('/api/playlists');
      const data = await res.json();
      setPlaylists(Array.isArray(data) ? data : data.playlists || []);
    } catch (err) { console.error('Error fetching playlists:', err); }
    finally { setLoading(false); }
  };
  const fetchFolders = async () => {
    try { const res = await fetch('/api/playlists/folders'); if (!res.ok) return; const d = await res.json(); setFolders(d.folders ?? []); } catch {}
  };
  const refreshPlaylistsAndFolders = () => {
    fetchPlaylists();
    fetchFolders();
  };
  useEffect(() => { fetchPlaylists(); fetchFolders(); }, []);
  const refreshPlaylists = useDebouncedCallback(fetchPlaylists, 500);
  const refreshFolders = useDebouncedCallback(fetchFolders, 500);
  useRealtimeTable({ table: 'playlists', onChange: refreshPlaylists });
  useRealtimeTable({ table: 'playlist_tags', onChange: refreshPlaylists });
  useRealtimeTable({ table: 'playlist_folder_items', onChange: refreshPlaylists });
  useRealtimeTable({ table: 'playlist_tracks', onChange: refreshPlaylists });
  useRealtimeTable({ table: 'tracks', onChange: refreshPlaylists });
  useRealtimeTable({ table: 'playlist_folders', onChange: refreshFolders });

  const togglePin = async (playlist: Playlist, e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const next = !playlist.pinned;
    setTogglingPin(playlist.id);
    setPlaylists((prev) => prev.map((p) => p.id === playlist.id ? { ...p, pinned: next } : p));
    try { await fetch(`/api/playlists/${playlist.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pinned: next }) }); }
    catch { setPlaylists((prev) => prev.map((p) => p.id === playlist.id ? { ...p, pinned: !next } : p)); }
    finally { setTogglingPin(null); }
  };

  const filtered = useMemo(() => {
    const result = filterAndSortPlaylists(playlists, filters) as Playlist[];
    return [...result.filter((p) => p.pinned), ...result.filter((p) => !p.pinned)];
  }, [playlists, filters]);

  const isFiltered = filters.search.trim() !== '' || filters.folder !== 'all' || filters.tags.size > 0;

  const recentPlaylists = useMemo(() => {
    if (!hasMounted.current) return [];
    const byId = new Map(playlists.map((p) => [p.id, p]));
    return recentIds.map((id) => byId.get(id)).filter(Boolean).slice(0, 4) as Playlist[];
  }, [recentIds, playlists]);

  const foldersWithCovers = useMemo(() => folders.map((folder) => ({
    ...folder,
    cover_urls: playlists
      .filter((playlist) => (playlist.folder_ids ?? []).includes(folder.id))
      .flatMap((playlist) => [playlist.cover_url, ...(playlist.preview_covers ?? [])])
      .filter(Boolean)
      .filter((cover, index, all) => all.indexOf(cover) === index)
      .slice(0, 4) as string[],
  })), [folders, playlists]);

  return (
    <DashboardLayout>
      <PageContainer>
        <PageHeader
          eyebrow="For listening"
          title="Playlists"
          description="Curated sets for sharing. Order tracks, generate links, send to people to play."
          meta={`${playlists.length} playlist${playlists.length !== 1 ? 's' : ''}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <LiquidGlassButton
                onClick={() => { setSelectMode((v) => !v); setSelectedIds(new Set()); }}
                active={selectMode}
              >
                {selectMode ? 'Done' : 'Select'}
              </LiquidGlassButton>
              <LiquidGlassButton
                onClick={() => setCreateOpen(true)}
              >
                <Plus size={13} aria-hidden="true" />
                New playlist
              </LiquidGlassButton>
            </div>
          }
        />

        <CollectionFolderStrip
          resource="playlists"
          folders={folders}
          items={playlists}
          value={filters.folder}
          onChange={(folder) => setFilters({ ...filters, folder })}
          onChanged={refreshPlaylistsAndFolders}
        />
        <PlaylistFilterBar value={filters} onChange={setFilters} folders={foldersWithCovers} onFoldersChanged={fetchFolders} resultCount={filtered.length} />

        {loading ? (
          <div className="flex items-center justify-center py-32"><ChainLoader /></div>
        ) : playlists.length === 0 ? (
          <EmptyState
            icon={<ListMusic size={22} aria-hidden="true" />}
            title="No playlists yet"
            description="Group tracks for clients, labels, or private listening."
            action={
              <LiquidGlassButton
                onClick={() => setCreateOpen(true)}
              >
                <Plus size={12} aria-hidden="true" />
                Create first playlist
              </LiquidGlassButton>
            }
            className="py-32"
          />
        ) : (
          <>
          {!isFiltered && recentPlaylists.length > 0 && (
            <div className="mb-6">
              <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/40 mb-3 flex items-center gap-2"><Clock size={10} /> Recently opened</p>
              <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
                {recentPlaylists.map((p) => (
                  <Link key={p.id} href={`/playlists/${p.id}`} onClick={() => trackRecentOpen(p.id)}
                    className="shrink-0 flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:border-white/20 hover:bg-white/[0.05] transition-colors min-w-[180px] max-w-[240px]">
                    {/* `relative` contains the next/image `fill` cover; without it the
                        cover escaped this 32px chip and spread over the whole row. */}
                    <div data-testid="recent-cover" className="relative w-8 h-8 rounded-md overflow-hidden bg-[#090907] shrink-0">
                      <ArtworkFallback src={p.cover_url} seed={p.id} kind="playlist" sizes="32px" className="object-cover">
                        <ListMusic size={12} aria-hidden="true" />
                      </ArtworkFallback>
                    </div>
                    <span className="text-[11px] font-medium text-white truncate">{p.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
          {filtered.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-white/50 text-[13px] mb-3">No matches</p>
              <button onClick={() => setFilters({ ...DEFAULT_PLAYLIST_FILTERS, tags: new Set() })} className="text-white/60 hover:text-white text-[11px] underline underline-offset-2">Clear filters</button>
            </div>
          ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((playlist) => {
              const count = playlist.track_count ?? 0;
              const toggleSelected = () => setSelectedIds((prev) => {
                    const n = new Set(prev);
                    if (n.has(playlist.id)) n.delete(playlist.id);
                    else n.add(playlist.id);
                    return n;
                  });

              return (
                <MediaCard
                  artworkSeed={playlist.id}
                  dragId={playlist.id}
                  kind="playlist"
                  key={playlist.id}
                  title={playlist.name}
                  href={`/playlists/${playlist.id}`}
                  onOpen={() => trackRecentOpen(playlist.id)}
                  coverUrl={playlist.cover_url}
                  previewCovers={playlist.preview_covers}
                  fallbackIcon={<ListMusic size={26} className="sm:size-8" />}
                  fallbackStyle={seededGradient(playlist.id)}
                  pinned={playlist.pinned}
                  onTogglePin={(e) => togglePin(playlist, e)}
                  pinBusy={togglingPin === playlist.id}
                  selectMode={selectMode}
                  selected={selectedIds.has(playlist.id)}
                  onToggleSelect={toggleSelected}
                  /* Rename edits the card's own title in place; the menu just
                     focuses it, so there is one rename UI, not two. */
                  onRename={(next) => renameCollection('playlists', playlist.id, next, refreshPlaylistsAndFolders)}
                  optionsMenu={({ startRename }) => (
                    <PlaylistOptionsMenu
                      playlist={playlist}
                      onChanged={refreshPlaylistsAndFolders}
                      onDeleted={fetchPlaylists}
                      onEditTitle={startRename}
                    />
                  )}
                  overlay={
                    <>
                      <button
                        onClick={async (e) => { e.preventDefault(); e.stopPropagation(); try { const res = await fetch(`/api/playlists/${playlist.id}/tracks`); const data = await res.json(); const tracks = Array.isArray(data) ? data : data.tracks ?? []; if (tracks.length > 0) { setQueue(tracks); setTrack(tracks[0]); } } catch {} }}
                        className="glass-play glass-play-surface absolute bottom-2 left-2 grid size-7 place-items-center rounded-full sm:size-9"
                        title="Play playlist"
                      >
                        <PlayGlyph size={11} className="ml-0.5 sm:size-[13px]" />
                      </button>
                      {count > 0 && (
                        <div className="absolute bottom-2 right-2 rounded-full bg-black/60 px-1.5 py-0.5 backdrop-blur-sm">
                          <span className="text-[8px] font-mono text-white/80 tabular-nums sm:text-[9px]">{count}</span>
                        </div>
                      )}
                    </>
                  }
                  meta={
                    <>
                      <span>{count} track{count !== 1 ? 's' : ''}</span>
                      {playlist.total_duration != null && playlist.total_duration > 0 && (
                        <><span className="text-white/30">·</span><span>{fmtDuration(playlist.total_duration)}</span></>
                      )}
                      {(playlist.tags?.length ?? 0) > 0 && (
                        <><span className="text-white/30">·</span><span className="truncate">{playlist.tags!.slice(0, 2).map((t) => t.tag).join(' / ')}</span></>
                      )}
                    </>
                  }
                />
              );
            })}
          </div>
          )}
          </>
        )}
      </PageContainer>
      <BatchActionBar count={selectedIds.size} noun={['playlist', 'playlists']} onClear={() => setSelectedIds(new Set())} busy={bulkDeleting}
        actions={[{ label: 'Delete', icon: <DeleteIcon size={11} />, intent: 'danger', onClick: async () => {
          const ok = await confirmToast(`Delete ${selectedIds.size} playlist${selectedIds.size === 1 ? '' : 's'}?`, 'Tracks stay in your library.', { confirmLabel: 'Delete', cancelLabel: 'Keep', danger: true });
          if (!ok) return; setBulkDeleting(true);
          const ids = Array.from(selectedIds);
          const results = await Promise.allSettled(ids.map((id) => fetch(`/api/playlists/${id}`, { method: 'DELETE' }).then((r) => { if (!r.ok) throw new Error(); })));
          const failed = results.filter((r) => r.status === 'rejected').length;
          setBulkDeleting(false); setSelectedIds(new Set()); setSelectMode(false);
          await fetchPlaylists();
          if (failed === 0) toast.success(`Deleted ${ids.length} playlist${ids.length === 1 ? '' : 's'}`); else toast.error(`${failed} failed to delete`);
        }}]}
      />
      {createOpen && (
        <CreateProjectModal
          kind="playlist"
          onClose={() => setCreateOpen(false)}
          onSuccess={(playlist, flow) => {
            setCreateOpen(false);
            fetchPlaylists();
            router.push(`/playlists/${playlist.id}${flow === 'library' ? '?start=library' : ''}`);
          }}
        />
      )}
    </DashboardLayout>
  );
}
