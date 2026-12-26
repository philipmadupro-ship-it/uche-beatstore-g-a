'use client';

/**
 * /playlists/[id] = playlist detail (consumption layer).
 * Not a workspace — just a curated list for listening / sharing.
 */

import { ChainLoader } from '@/components/ui/ChainLoader';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { lyricsStudioHref } from '@/lib/library/lyrics-link';
import { studioHref } from '@/lib/library/studio-link';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageContainer } from '@/components/layout/PageHeader';
import { TrackCard, TRACK_ROW_GRID } from '@/components/tracks/TrackCard';
import { TrackDetailsDrawer } from '@/components/tracks/TrackDetailsDrawer';
import { ContentShareModal } from '@/components/share/ContentShareModal';
import { PlaylistOfflineSync } from '@/components/offline/PlaylistOfflineSync';
import { Check, X, Pencil, Play, Share2, Music, Plus, Search, Tag, ListMusic, CheckSquare, ListPlus, UploadCloud } from '@/lib/ui/silverline';
import { PlaylistSuggestions } from '@/components/playlists/PlaylistSuggestions';
import { AddFromLibraryModal } from '@/components/projects/AddFromLibraryModal';
import { Track } from '@/lib/types';
import { usePlayer } from '@/hooks/usePlayer';
import { fmtDuration } from '@/lib/audio/format';
import { toast, confirmToast } from '@/hooks/useToast';
import { BatchActionBar, DeleteIcon } from '@/components/ui/BatchActionBar';
import { DropZone } from '@/components/upload/DropZone';
import { uploadAndAttachImage } from '@/lib/upload/image-upload-client';
import { CoverEditor } from '@/components/ui/CoverEditor';

type PlaylistDetail = {
  id: string;
  name: string;
  cover_url: string | null;
  description?: string | null;
  store_featured?: boolean | null;
};

type TrackWithTags = Track & {
  track_tags?: { tag: string }[];
};

function trackTags(track: Track): { tag: string }[] {
  return (track as TrackWithTags).track_tags ?? [];
}

export default function PlaylistDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = React.use(paramsPromise);
  const searchParams = useSearchParams();
  // Row ⋯ menu destinations — same two the Library offers, same links.
  const router = useRouter();
  const openLyrics = (t: Track) => router.push(lyricsStudioHref(t.id));
  const openStudio = (t: Track) => router.push(studioHref(t.id));
  const [playlist, setPlaylist] = useState<PlaylistDetail | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingArt, setUploadingArt] = useState(false);
  const [removingArt, setRemovingArt] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<Track | null>(null);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState('');
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [tempDescription, setTempDescription] = useState('');
  const [showShareModal, setShowShareModal] = useState(false);
  const [showAddTracks, setShowAddTracks] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [trackSearch, setTrackSearch] = useState('');
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const { setTrack: setGlobalTrack, setQueue } = usePlayer();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const startHandledRef = useRef(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const plRes = await fetch(`/api/playlists/${params.id}`);
      const plData = await plRes.json();
      if (plData.playlist) {
        setPlaylist(plData.playlist);
        setTempTitle(plData.playlist.name);
        setTempDescription(plData.playlist.description ?? '');
      }
      const trRes = await fetch(`/api/tracks?playlist_id=${params.id}`);
      const trData = await trRes.json();
      setTracks(Array.isArray(trData) ? trData : trData.tracks || []);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [params.id]);

  useEffect(() => {
    if (startHandledRef.current || loading || !playlist) return;
    const start = searchParams.get('start');
    if (start === 'library') {
      setShowAddTracks(true);
      startHandledRef.current = true;
    } else if (start === 'upload') {
      setShowUpload(true);
      startHandledRef.current = true;
    }
  }, [loading, playlist, searchParams]);

  const handleArtChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingArt(true);
    try {
      // A rejected save discards the upload rather than orphaning it.
      const coverUrl = await uploadAndAttachImage(file, async (url) => {
        const patch = await fetch(`/api/playlists/${params.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cover_url: url }),
        });
        if (patch.ok) return true;
        const e = await patch.json().catch(() => ({}));
        toast.error('Could not save cover', e.error || `HTTP ${patch.status}`);
        return false;
      });
      if (coverUrl) fetchData();
    } catch (err) {
      toast.error('Cover upload failed', err instanceof Error ? err.message : 'Try again');
    } finally {
      setUploadingArt(false);
    }
  };

  /** Clear the cover — the playlist falls back to the default playlist artwork. */
  const handleArtRemove = async () => {
    setRemovingArt(true);
    try {
      const patch = await fetch(`/api/playlists/${params.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cover_url: null }),
      });
      if (!patch.ok) {
        const e = await patch.json().catch(() => ({}));
        toast.error('Could not remove cover', e.error || `HTTP ${patch.status}`);
        return;
      }
      toast.success('Cover removed');
      fetchData();
    } catch (err) {
      toast.error('Could not remove cover', err instanceof Error ? err.message : 'Try again');
    } finally {
      setRemovingArt(false);
    }
  };

  const handleRename = async () => {
    if (!tempTitle.trim() || tempTitle === playlist?.name) {
      setIsEditingTitle(false);
      return;
    }
    await fetch(`/api/playlists/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: tempTitle.trim() }),
    });
    setPlaylist((p) => p ? ({ ...p, name: tempTitle.trim() }) : p);
    setIsEditingTitle(false);
  };

  const handleDescriptionSave = async () => {
    const next = tempDescription.trim();
    if (next === (playlist?.description ?? '')) {
      setIsEditingDescription(false);
      return;
    }
    const res = await fetch(`/api/playlists/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: next || null }),
    });
    if (res.ok) {
      setPlaylist((p) => p ? ({ ...p, description: next || null }) : p);
      toast.success(next ? 'Description saved' : 'Description cleared');
    } else {
      const j = await res.json().catch(() => ({}));
      toast.error('Could not save', j.error ?? 'try again');
    }
    setIsEditingDescription(false);
  };

  const toggleStoreFeatured = async () => {
    const next = !playlist?.store_featured;
    const res = await fetch(`/api/playlists/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ store_featured: next }),
    });
    if (!res.ok) {
      const e = await res.json().catch(() => ({}));
      toast.error('Failed to update', e.error || `HTTP ${res.status}`);
      return;
    }
    setPlaylist((p) => p ? ({ ...p, store_featured: next }) : p);
    toast.success(next ? 'Featured in store' : 'Removed from featured');
  };

  const handlePlayTrack = (track: Track) => {
    setQueue(tracks);
    setGlobalTrack(track);
  };

  const openAddTracks = async () => {
    setShowAddTracks(true);
  };

  // Derived tag filter for the track list
  const availableTags = useMemo(() => {
    const s = new Set<string>();
    for (const t of tracks) for (const tt of trackTags(t)) s.add(tt.tag);
    return [...s].sort();
  }, [tracks]);

  const visibleTracks = useMemo(() => {
    let list = tracks;
    if (trackSearch.trim()) list = list.filter((t) => t.title.toLowerCase().includes(trackSearch.trim().toLowerCase()));
    if (selectedTags.size > 0) list = list.filter((t) => {
      const tags = trackTags(t).map((tt) => tt.tag);
      return [...selectedTags].every((sel) => tags.includes(sel));
    });
    return list;
  }, [tracks, trackSearch, selectedTags]);

  const trackIndexById = useMemo(
    () => new Map(tracks.map((track, index) => [track.id, index])),
    [tracks],
  );

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkPlay = () => {
    const selectedTracks = tracks.filter((track) => selectedIds.has(track.id));
    if (!selectedTracks.length) return;
    setQueue(selectedTracks);
    setGlobalTrack(selectedTracks[0]);
  };

  const handleBulkRemove = async () => {
    const count = selectedIds.size;
    const ok = await confirmToast(
      `Remove ${count} track${count === 1 ? '' : 's'} from playlist?`,
      'Tracks stay in your library — only this playlist changes.',
      { confirmLabel: 'Remove', cancelLabel: 'Keep' },
    );
    if (!ok) return;

    const ids = Array.from(selectedIds);
    setBulkBusy(true);
    setTracks((prev) => prev.filter((track) => !selectedIds.has(track.id)));
    const results = await Promise.allSettled(
      ids.map((trackId) =>
        fetch(`/api/playlists/${params.id}/tracks`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ track_id: trackId }),
        }).then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
        }),
      ),
    );
    const failed = results.filter((result) => result.status === 'rejected').length;
    setBulkBusy(false);
    setSelectedIds(new Set());
    setSelectMode(false);
    await fetchData();
    if (failed === 0) {
      toast.success(`Removed ${ids.length} from playlist`);
    } else {
      toast.warning(`Removed ${ids.length - failed}, ${failed} failed`);
    }
  };

  const removeTrack = async (trackId: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    try {
      await fetch(`/api/playlists/${params.id}/tracks`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track_id: trackId }),
      });
    } catch (err) {
      console.error('Remove error:', err);
      fetchData();
    }
  };

  const moveTrack = async (idx: number, dir: -1 | 1) => {
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= tracks.length) return;
    const next = tracks.slice();
    [next[idx], next[newIdx]] = [next[newIdx], next[idx]];
    setTracks(next);
    try {
      await fetch(`/api/playlists/${params.id}/tracks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track_ids: next.map((t) => t.id) }),
      });
    } catch (err) {
      console.error('Reorder error:', err);
      fetchData();
    }
  };

  const handlePlayAll = () => {
    if (tracks.length) handlePlayTrack(tracks[0]);
  };

  const totalDuration = tracks.reduce((acc, t) => acc + (t.duration_seconds || 0), 0);

  if (loading && !playlist) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-full">
          <ChainLoader />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <PageContainer>
        <div className="mb-4 lg:hidden">
          <p className="mb-1.5 text-[9px] font-mono uppercase tracking-[0.2em] text-white/50">Playlist</p>
          {isEditingTitle ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                className="min-w-0 flex-1 border-b border-white/20 bg-transparent text-2xl font-medium text-white outline-none focus:border-white"
                value={tempTitle}
                onChange={(e) => setTempTitle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRename()}
              />
              <button type="button" aria-label="Save playlist title" onClick={handleRename} className="grid h-10 w-10 place-items-center rounded-md text-white hover:bg-[#0D0D0A]"><Check size={15} /></button>
              <button type="button" aria-label="Cancel title edit" onClick={() => { setIsEditingTitle(false); setTempTitle(playlist?.name || ''); }} className="grid h-10 w-10 place-items-center rounded-md text-white/50 hover:bg-[#0D0D0A]"><X size={15} /></button>
            </div>
          ) : (
            <div className="flex items-start gap-2">
              <h1 className="min-w-0 flex-1 break-words font-heading text-2xl font-medium leading-tight text-white">{playlist?.name}</h1>
              <button type="button" aria-label="Edit playlist title" onClick={() => setIsEditingTitle(true)} className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-white/50 hover:bg-[#0D0D0A] hover:text-white">
                <Pencil size={14} />
              </button>
            </div>
          )}
          <div className="mt-2 flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-white/50">
            <span>{tracks.length} track{tracks.length !== 1 ? 's' : ''}</span>
            <span className="text-white/30">·</span>
            <span>{fmtDuration(totalDuration)}</span>
          </div>
        </div>

        {/* Side-by-side layout — cover LEFT (sticky), meta + action row
            + track list RIGHT. Same shape as the library detail and
            project detail pages so all three feel like one family. */}
        <div className="grid grid-cols-1 gap-5 sm:gap-8 lg:grid-cols-[minmax(280px,360px)_1fr] lg:gap-10">
          <div className="mx-auto w-full max-w-[240px] sm:max-w-none lg:sticky lg:top-10 lg:self-start">
            <CoverEditor
              src={playlist?.cover_url}
              seed={playlist?.id ?? 'pl'}
              kind="playlist"
              inputRef={fileInputRef}
              uploading={uploadingArt}
              removing={removingArt}
              onFile={handleArtChange}
              onRemove={handleArtRemove}
              removeLabel={playlist?.name}
              priority
              className="rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.4)] sm:rounded-2xl"
            >
              <ListMusic size={64} />
            </CoverEditor>
          </div>

          <div className="min-w-0">
            <div className="mb-4 flex flex-col gap-3 pb-2 sm:mb-8 sm:gap-4 sm:border-b sm:border-white/[0.04] sm:pb-8">
            <div className="min-w-0">
              <div className="hidden lg:block">
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/50 mb-2">Playlist</p>
              {isEditingTitle ? (
                <div className="flex items-center gap-2 mb-3">
                  <input
                    autoFocus
                    className="bg-transparent border-b border-white/20 text-3xl font-medium tracking-tight outline-none text-white flex-1 focus:border-white"
                    value={tempTitle}
                    onChange={(e) => setTempTitle(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                  />
                  <button aria-label="Save name" onClick={handleRename} className="p-1.5 rounded hover:bg-[#0D0D0A] text-white"><Check size={14} /></button>
                  <button aria-label="Cancel rename" onClick={() => { setIsEditingTitle(false); setTempTitle(playlist?.name || ''); }} className="p-1.5 rounded hover:bg-[#0D0D0A] text-white/50"><X size={14} /></button>
                </div>
              ) : (
                <div className="group flex items-center gap-2 mb-3">
                  <h1 className="text-3xl font-medium text-white leading-none tracking-tight truncate font-heading">{playlist?.name}</h1>
                  <button aria-label="Rename playlist" onClick={() => setIsEditingTitle(true)} className="opacity-0 group-hover:opacity-100 p-1.5 text-white/50 hover:text-white transition-all">
                    <Pencil size={13} />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-3 text-[11px] font-mono text-white/50 uppercase tracking-wider">
                <span>{tracks.length} track{tracks.length !== 1 ? 's' : ''}</span>
                <span>·</span>
                <span>{fmtDuration(totalDuration)}</span>
              </div>
              </div>

              {/* Curator description — shows on the public playlist page
                  (mig 061). Click to edit; blur or ⌘+Enter to save. */}
              {isEditingDescription ? (
                <div className="mt-3">
                  <textarea
                    autoFocus
                    value={tempDescription}
                    onChange={(e) => setTempDescription(e.target.value)}
                    onBlur={handleDescriptionSave}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleDescriptionSave();
                      if (e.key === 'Escape') { setTempDescription(playlist?.description ?? ''); setIsEditingDescription(false); }
                    }}
                    rows={4}
                    maxLength={2000}
                    placeholder="What's this playlist about? Late-night drives, gospel chops, etc."
                    className="w-full bg-[#090907] border border-white/20 rounded-lg px-3 py-2.5 text-[14px] font-light leading-[1.7] text-white placeholder:text-white/40 focus:outline-none focus:border-white/40 resize-none"
                  />
                  <p className="mt-1 text-[9px] font-mono text-white/40">
                    {tempDescription.length}/2000 · ⌘/Ctrl+Enter to save
                  </p>
                </div>
              ) : (
                <button
                  onClick={() => setIsEditingDescription(true)}
                  className="group mt-2 block w-full text-left sm:mt-4"
                >
                  {playlist?.description ? (
                    <p className="text-[14px] text-white/60 leading-[1.7] whitespace-pre-line group-hover:text-white transition-colors font-light tracking-wide">
                      {playlist.description}
                    </p>
                  ) : (
                    <p className="text-[14px] text-white/40 italic group-hover:text-white/50 transition-colors">
                      + Add a description
                    </p>
                  )}
                </button>
              )}

              {/* Featured in Store toggle — owner only, persists via PATCH */}
              <div className="mt-3 flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-white/50">Featured in Store</span>
                <button
                  onClick={toggleStoreFeatured}
                  className={`relative inline-flex w-9 h-5 rounded-full transition-colors ${playlist?.store_featured ? 'bg-white' : 'bg-white/20 border border-white/20'}`}
                  aria-pressed={!!playlist?.store_featured}
                  title="Toggle visibility on the public /store page"
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-black shadow-sm transition-transform ${playlist?.store_featured ? 'translate-x-4' : ''}`}
                  />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handlePlayAll}
                disabled={!tracks.length}
                className="glass-play-surface flex items-center gap-2 px-4 py-2 rounded-md text-[11px] font-medium disabled:opacity-30"
              >
                <Play size={12} fill="currentColor" className="ml-0.5" />
                Play
              </button>
              <button
                onClick={() => setShowShareModal(true)}
                disabled={!tracks.length}
                className="flex items-center gap-2 bg-white/[0.04] border border-white/10 text-white px-4 py-2 rounded-md text-[11px] font-medium hover:border-white/20 disabled:opacity-30 transition-colors"
              >
                <Share2 size={12} />
                Share
              </button>
              <button
                onClick={openAddTracks}
                className="flex items-center gap-2 bg-white/[0.04] border border-white/10 text-white px-4 py-2 rounded-md text-[11px] font-medium hover:border-white/20 transition-colors"
              >
                <Plus size={12} />
                Add tracks
              </button>
              <button
                type="button"
                onClick={() => setShowUpload((value) => !value)}
                aria-expanded={showUpload}
                className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-4 py-2 text-[11px] font-medium text-white transition-colors hover:border-white/20"
              >
                <UploadCloud size={12} />
                Upload
              </button>
              {/* "Sync offline" — caches every track's audio blob in
                  IndexedDB so the artist can play the curated set
                  with no network. Hidden when the playlist is empty.
                  Same per-track cache as the TrackCard's compact
                  toggle — the playlist button is just a bulk loop. */}
              <PlaylistOfflineSync
                tracks={tracks.map((t) => ({ id: t.id, audio_url: t.audio_url, title: t.title }))}
              />
            </div>
            </div>
            {/* end meta panel — track list follows inside the right column */}

        {showUpload && (
          <div className="mb-5 rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:mb-8 sm:p-4">
            <DropZone
              playlistId={params.id}
              onUploadSuccess={() => {
                void fetchData();
              }}
            />
          </div>
        )}

        {/* Track list */}
        <div className="mb-24 pb-1 sm:mb-32 sm:border-y sm:border-[#24211B]">
          {/* Search + tag chips */}
          {tracks.length > 0 && (
            <div className="space-y-2 py-2 sm:border-b sm:border-[#24211B] sm:px-4 sm:py-3">
              <div className="relative max-w-xs">
                <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
                <input value={trackSearch} onChange={(e) => setTrackSearch(e.target.value)} placeholder="Search tracks or tags…"
                  className="w-full bg-white/[0.04] border border-white/10 rounded-md py-1.5 pl-8 pr-3 text-[11px] text-white placeholder:text-white/40 focus:outline-none focus:border-white/20" />
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectMode((value) => {
                    if (value) setSelectedIds(new Set());
                    return !value;
                  });
                }}
                aria-pressed={selectMode}
                className={`inline-flex min-h-8 items-center gap-2 rounded-md border px-3 text-[10px] font-mono uppercase tracking-[0.14em] transition-colors ${
                  selectMode
                    ? 'border-white/40 bg-white/15 text-white font-bold'
                    : 'border-white/10 bg-white/[0.04] text-white/60 hover:border-white/20 hover:text-white'
                }`}
              >
                <CheckSquare size={12} />
                {selectMode ? 'Done' : 'Select'}
              </button>
              {availableTags.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Tag size={10} className="text-white/40 shrink-0" />
                  {availableTags.map((tag) => {
                    const on = selectedTags.has(tag);
                    return (
                      <button key={tag} onClick={() => setSelectedTags((prev) => {
                        const n = new Set(prev);
                        if (n.has(tag)) n.delete(tag);
                        else n.add(tag);
                        return n;
                      })}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium border transition-all ${on ? 'bg-white/[0.14] text-white border-white/30' : 'bg-transparent border-white/10 text-white/60 hover:text-white hover:border-white/20'}`}>
                        {tag}
                      </button>
                    );
                  })}
                  {selectedTags.size > 0 && <button onClick={() => setSelectedTags(new Set())} className="text-[9px] font-mono uppercase tracking-wider text-white/50 hover:text-white ml-1 flex items-center gap-1"><X size={9} /> Clear</button>}
                </div>
              )}
            </div>
          )}
          {/* Uses the same column template as the rows beneath it.
              This header previously declared its own 8/9/10-column table
              (#, Title, Type, BPM · Key, Added, Rating, Tags) while the rows
              are `TrackCard`, which renders six. They could not line up at any
              breakpoint, and the labels named columns TrackCard stopped drawing
              — "Added" and "Tags" had no corresponding cell at all. */}
          <div className={`hidden md:grid ${TRACK_ROW_GRID} h-8 items-center gap-4 border border-transparent border-b-[#24211B] px-3 text-[9px] font-mono uppercase tracking-wider text-white/40`}>
            <span className="text-center">#</span>
            <span>Title</span>
            <span className="hidden md:block">Tags · Store</span>
            <span className="hidden md:block text-right">Time</span>
            <span className="hidden md:block text-right">Rating</span>
            <span />
          </div>

          {!tracks.length ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white/[0.04] border border-white/10 flex items-center justify-center">
                <Music size={16} className="text-white/40" />
              </div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-white/40">Empty playlist</p>
              <button
                onClick={openAddTracks}
                className="mt-2 flex items-center gap-2 bg-white/[0.04] border border-white/10 text-white px-3 py-1.5 rounded-md text-[10px] font-mono uppercase tracking-wider hover:border-white/50 hover:text-white font-bold transition-colors"
              >
                <Plus size={12} /> Add tracks
              </button>
            </div>
          ) : (
            visibleTracks.map((track, i) => {
              const trackIndex = trackIndexById.get(track.id) ?? i;
              return (
                <TrackCard
                  key={track.id}
                  track={track}
                  index={i + 1}
                  onClickDetails={(t) => setSelectedTrack(t)}
                  onPlayClick={() => handlePlayTrack(track)}
                  rowAction="play"
                  selectable={selectMode}
                  selected={selectedIds.has(track.id)}
                  onSelectChange={() => toggleSelectOne(track.id)}
                  selectionBehavior="button"
                  draggableTrack={false}
                  onMoveUp={() => moveTrack(trackIndex, -1)}
                  onMoveDown={() => moveTrack(trackIndex, 1)}
                  moveControls="menu"
                  isFirstInOrder={trackIndex <= 0}
                  isLastInOrder={trackIndex === tracks.length - 1}
                  onRemoveFromContext={() => removeTrack(track.id)}
                  removeLabel="Remove from playlist"
                  editable
                  onChanged={fetchData}
                  onOpenLyrics={openLyrics}
                  onOpenStudio={openStudio}
                />
              );
            })
          )}
        </div>
          {/* Similar track suggestions — collapsed by default, opens on demand.
              Seeds from up to 3 spread playlist tracks to capture the full vibe. */}
          <PlaylistSuggestions
            playlistId={params.id}
            playlistTracks={tracks}
            onAdded={fetchData}
          />
          </div>
          {/* end right column */}
        </div>
        {/* end side-by-side grid */}
      </PageContainer>

      {selectedTrack && (
        <TrackDetailsDrawer track={selectedTrack} onClose={() => setSelectedTrack(null)} onUpdate={fetchData} />
      )}

      {showShareModal && playlist && (
        <ContentShareModal
          contentType="playlist"
          contentId={params.id}
          contentTitle={playlist.name}
          coverUrl={playlist.cover_url}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {showAddTracks && (
        <AddFromLibraryModal
          endpoint={`/api/playlists/${params.id}/tracks`}
          excludeIds={tracks.map((t) => t.id)}
          title={`Add to ${playlist?.name || 'playlist'}`}
          onClose={() => setShowAddTracks(false)}
          onAdded={(count) => { fetchData(); if (count > 0) setShowAddTracks(false); }}
        />
      )}

      <BatchActionBar
        count={selectedIds.size}
        noun={['track', 'tracks']}
        onClear={() => { setSelectedIds(new Set()); setSelectMode(false); }}
        busy={bulkBusy}
        actions={[
          {
            label: `Play ${selectedIds.size}`,
            icon: <ListPlus size={11} />,
            intent: 'primary',
            onClick: handleBulkPlay,
          },
          {
            label: 'Remove',
            icon: <DeleteIcon size={11} />,
            intent: 'danger',
            onClick: handleBulkRemove,
          },
        ]}
      />
    </DashboardLayout>
  );
}
