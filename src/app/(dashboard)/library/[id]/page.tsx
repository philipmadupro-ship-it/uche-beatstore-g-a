'use client';

/**
 * /library/[id] = TRACK DETAIL (Vault item).
 * A single track + its version history, stems, and metadata.
 * NOT a project (projects live under /projects/[id]).
 */

import { TrackPanel } from '@/components/ui/TrackPanel';
import { ChainLoader } from '@/components/ui/ChainLoader';
import React, { useEffect, useRef, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageContainer } from '@/components/layout/PageHeader';
import { Loader2, Check, X, Pencil, Music, Download, Share2, Activity, Sliders } from '@/lib/ui/silverline';
import { PlayGlyph } from '@/components/player/TransportIcons';
import { useRouter } from 'next/navigation';
import { Track, TrackStatus, TrackType } from '@/lib/types';
import { usePlayer } from '@/hooks/usePlayer';
import { fmtBpm, fmtKey, fmtDuration } from '@/lib/audio/format';
import { StarRating } from '@/components/tracks/StarRating';
import { TagPicker } from '@/components/tracks/TagPicker';
import { ContentShareModal } from '@/components/share/ContentShareModal';
import { audioSrc } from '@/lib/audio/url';
import { OfflineToggle } from '@/components/offline/OfflineToggle';
import { LyricsStudio } from '@/components/lyrics/LyricsStudio';
import { ToplineRecorder } from '@/components/lyrics/ToplineRecorder';
import { toast } from '@/hooks/useToast';
import { LibraryMetadataGrid } from '@/components/library/LibraryMetadataGrid';
import { LibraryVersionHistory, type TrackVersion } from '@/components/library/LibraryVersionHistory';
import { StemUploader } from '@/components/tracks/StemUploader';
import { SimilarTracks } from '@/components/tracks/SimilarTracks';
import { ArrangementOverlay } from '@/components/tracks/ArrangementOverlay';
import { TrackListingEditor } from '@/components/tracks/TrackListingEditor';
import { uploadAndAttachImage } from '@/lib/upload/image-upload-client';
import { CoverEditor } from '@/components/ui/CoverEditor';
import { LYRICS_ANCHOR, focusLyricsSection } from '@/lib/library/lyrics-link';
import { studioHref } from '@/lib/library/studio-link';
// `analyzeAudio` is dynamically imported inside `handleReanalyze` so the
// audio-decode worker chain doesn't break client/SSR bundling.

const STATUS_OPTIONS: { value: TrackStatus; label: string; color: string }[] = [
  { value: 'maq',         label: 'MAQ',        color: 'bg-[#161616] text-[#cccccc] border-[#383838]/40' },
  { value: 'needs_work',  label: 'WIP',        color: 'bg-[#161616] text-white border-[#383838]' },
  { value: 'finished',    label: 'Finished',   color: 'bg-[#0a1f0a] text-[#8ecf9f] border-[#1f3a1f]' },
  { value: 'archived',    label: 'Archived',   color: 'bg-[#222222] text-white/60 border-white/10' },
];

const TYPE_OPTIONS: { value: TrackType; label: string }[] = [
  { value: 'beat',         label: 'Beat' },
  { value: 'instrumental', label: 'Instrumental' },
  { value: 'song',         label: 'Song' },
  { value: 'remix',        label: 'Remix' },
  { value: 'loop',         label: 'Loop' },
  { value: 'topline',      label: 'Topline' },
];

type AnalyzeResponse = Partial<Track> & {
  track?: Track;
  error?: string;
  source?: string;
};

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

// TrackVersion is re-exported from components/library/LibraryVersionHistory
// — single source of truth, prevents the shape from drifting between
// page state and the renderer.


export default function TrackDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = React.use(paramsPromise);
  const [track, setTrack] = useState<Track | null>(null);
  const [versions, setVersions] = useState<TrackVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingArt, setUploadingArt] = useState(false);
  const [removingArt, setRemovingArt] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  // Distinguish "track exists but failed to load" from "Track not found"
  // so the error fallback page can show the real reason + a retry.
  const [fetchError, setFetchError] = useState<string | null>(null);
  // Stems URLs for the manual-upload UI. Fetched alongside the track
  // so the StemUploader shows already-loaded stems as "Loaded" instead
  // of empty dropzones on every reload. Null means "fetch hasn't
  // completed yet" so we can withhold rendering until we know.
  const [stems, setStems] = useState<{
    vocals_url: string | null;
    drums_url: string | null;
    bass_url: string | null;
    other_url: string | null;
  } | null>(null);

  // Genre then mood, matching how the library rows seed their artwork — the
  // same track must not generate a different gradient here than in the list.
  const artworkTags = React.useMemo(() => {
    const rows = (track as (Track & { track_tags?: Array<{ tag: string; category?: string | null }> }) | null)?.track_tags ?? [];
    return [
      ...rows.filter((t) => t.category === 'genre').map((t) => t.tag),
      ...rows.filter((t) => t.category === 'mood').map((t) => t.tag),
    ];
  }, [track]);

  const { setTrack: setGlobalTrack } = usePlayer();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const [tRes, vRes, sRes] = await Promise.all([
        fetch(`/api/tracks/${params.id}`),
        fetch(`/api/tracks/${params.id}/versions`),
        fetch(`/api/stems?track_id=${params.id}`),
      ]);
      const tData = await tRes.json();
      if (!tRes.ok) throw new Error(tData?.error || `HTTP ${tRes.status}`);
      const vData = await vRes.json();
      if (tData?.id) {
        setTrack(tData);
        setTempTitle(tData.title || '');
      }
      setVersions(vData.versions || []);
      // Stems endpoint returns { stem: <row> | null }. Map the row's URL
      // columns into the shape StemUploader's `initial` prop expects.
      const stemRow = (await sRes.json().catch(() => null))?.stem ?? null;
      setStems({
        vocals_url: stemRow?.vocals_url ?? null,
        drums_url:  stemRow?.drums_url  ?? null,
        bass_url:   stemRow?.bass_url   ?? null,
        other_url:  stemRow?.other_url  ?? null,
      });
    } catch (err) {
      console.error('Fetch error:', err);
      setFetchError(err instanceof Error ? err.message : 'Failed to load track');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [params.id]);

  // Ordinary opens start at the title. Explicit links reveal their panel once
  // the async track fetch has mounted it, never on a metadata refresh.
  const loadedId = track?.id;
  useEffect(() => {
    if (!loadedId || loadedId !== params.id) return;
    const reveal = () => {
      if (focusLyricsSection(document, window.location.hash)) return;
      if (window.location.hash === '#versions') {
        const panel = document.getElementById('versions');
        if (panel instanceof HTMLDetailsElement) {
          panel.open = true;
          panel.focus({ preventScroll: true });
          panel.scrollIntoView({ block: 'start' });
        }
      } else if (!window.location.hash) {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };
    reveal();
    window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, [loadedId, params.id]);

  const handleArtChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingArt(true);
    try {
      // A rejected save discards the upload rather than orphaning it.
      const coverUrl = await uploadAndAttachImage(file, async (url) => {
        const patch = await fetch(`/api/tracks/${params.id}`, {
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

  /** Clear the cover — the track falls back to the default artwork. */
  const handleArtRemove = async () => {
    setRemovingArt(true);
    try {
      const patch = await fetch(`/api/tracks/${params.id}`, {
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
    if (!tempTitle.trim() || tempTitle === track?.title) {
      setIsEditingTitle(false);
      return;
    }
    // Check response before treating the rename as successful. Previously
    // a 400/401 still updated local state, so the user saw a "successful"
    // rename that vanished on next refresh.
    try {
      const res = await fetch(`/api/tracks/${params.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: tempTitle.trim() }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        toast.error('Rename failed', j?.error || `HTTP ${res.status}`);
        return;
      }
      setTrack(track ? { ...track, title: tempTitle.trim() } : track);
      setIsEditingTitle(false);
    } catch (err) {
      toast.error('Rename failed', err instanceof Error ? err.message : 'Network error');
    }
  };

  const handleReanalyze = async () => {
    if (reanalyzing) return;
    if (!track?.audio_url) {
      const message = 'Upload or replace this track’s source audio before running analysis.';
      setAnalysisError(message);
      toast.error('No audio file', message);
      return;
    }
    setReanalyzing(true);
    setAnalysisError(null);
    try {
      // Try client-side Essentia first (more accurate, gets key+scale)
      let features: unknown = null;
      try {
        const res = await fetch(audioSrc(track.audio_url));
        if (!res.ok) throw new Error(`audio ${res.status}`);
        const blob = await res.blob();
        const file = new File([blob], 'analyze.wav', { type: blob.type || 'audio/wav' });
        const { analyzeAudio } = await import('@/lib/audio/analyze.client');
        features = await analyzeAudio(file);
      } catch (err) {
        console.warn('Client analysis failed, falling back to server:', err);
      }

      const body = features ? { features } : {};
      const r = await fetch(`/api/tracks/${params.id}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await r.json()) as AnalyzeResponse;
      if (!r.ok) throw new Error(data.error || 'Analysis failed');
      if (data.track) setTrack(data.track);

      // Always surface a confirmation toast, regardless of whether the
      // response carried back a full track row (supabase path) or just
      // the raw update result (local-store path). Previously the local
      // path looked silent — user clicked Re-analyze, nothing visibly
      // changed.
      const patched = (data.track ?? data) as Partial<Track>;
      const bits = [
        patched.bpm != null ? `${patched.bpm} BPM` : null,
        patched.key ? `${patched.key}${patched.scale ? ' ' + patched.scale : ''}` : null,
      ].filter(Boolean);
      if (bits.length > 0) {
        const src = data?.source === 'client' ? 'via Essentia' : 'via server';
        toast.success('Track re-analyzed', `${bits.join(' · ')} (${src})`);
      } else {
        toast.warning(
          'Re-analyze finished',
          'Audio analyzed but BPM and key extractors couldn’t lock a confident signal.',
        );
      }
    } catch (err: unknown) {
      const message = errorMessage(err, 'Analysis failed');
      setAnalysisError(message);
      toast.error('Re-analyze failed', message);
    } finally {
      setReanalyzing(false);
    }
  };

  const patchTrack = async (patch: Partial<Track>) => {
    if (!track) return;
    setSavingMeta(true);
    // Optimistic
    setTrack({ ...track, ...patch });
    try {
      await fetch(`/api/tracks/${params.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
    } catch (err) {
      console.error('Patch failed:', err);
    } finally {
      setSavingMeta(false);
    }
  };

  if (loading && !track) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-full">
          <ChainLoader />
        </div>
      </DashboardLayout>
    );
  }

  if (!track) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center h-full gap-3">
          <p className="text-white/40 text-sm">
            {fetchError ? 'Couldn’t load this track' : 'Track not found'}
          </p>
          {fetchError && (
            <>
              <p className="text-[10px] text-white/40 font-mono max-w-md text-center">{fetchError}</p>
              <button
                onClick={fetchData}
                className="text-[11px] text-white hover:text-white font-medium"
              >
                Try again
              </button>
            </>
          )}
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <PageContainer className="pt-5 sm:pt-8 lg:pt-10 pb-32">
        {/* Side-by-side layout: big square cover LEFT (sticky on tall
            viewports), all meta + actions + metadata + history + tags +
            lyrics + notes stacked RIGHT. Same shape as the project
            detail page so library and project pages share one mental
            model. Stacks vertically below the lg breakpoint. */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(256px,320px)_minmax(0,1fr)] gap-6 sm:gap-8 lg:gap-10">
          {/* Cover column. Click anywhere on the square to swap the
              cover image — same affordance as the project detail page. */}
          <div className="lg:sticky lg:top-24 lg:self-start">
            <CoverEditor
              src={track.cover_url}
              seed={track.id}
              kind="track"
              tags={artworkTags}
              inputRef={fileInputRef}
              uploading={uploadingArt}
              removing={removingArt}
              onFile={handleArtChange}
              onRemove={handleArtRemove}
              removeLabel={track.title}
              priority
              className="shadow-[0_8px_32px_rgba(0,0,0,0.4)]"
            >
              <Music size={64} strokeWidth={1.2} />
            </CoverEditor>
          </div>

          {/* Right column — meta + all sub-panels. */}
          <div className="min-w-0">
            <div className="flex flex-col gap-3 sm:gap-4 pb-5 sm:pb-8 mb-6 sm:mb-8 border-b border-white/[0.04]">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 mb-2 overflow-x-auto scrollbar-hide pb-1">
                <select
                  value={track.type}
                  onChange={(e) => patchTrack({ type: e.target.value as TrackType })}
                  className="shrink-0 bg-transparent text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.16em] sm:tracking-[0.2em] text-white border border-white/10 rounded px-2 py-1 hover:border-white/20 focus:outline-none focus:border-white/30 cursor-pointer"
                >
                  {TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#090909]">{opt.label}</option>
                  ))}
                </select>
                {/* Instrumental flag (mig 079) — distinct from type; drives the
                    lyrics workflow + storefront/discovery filtering. */}
                <select
                  value={track.instrumental ? 'yes' : 'no'}
                  onChange={(e) => patchTrack({ instrumental: e.target.value === 'yes' })}
                  title="Does this track have vocals?"
                  className="shrink-0 bg-transparent text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.16em] sm:tracking-[0.2em] text-white border border-white/10 rounded px-2 py-1 hover:border-white/20 focus:outline-none focus:border-white/30 cursor-pointer"
                >
                  <option value="no" className="bg-[#090909]">Has Vocals</option>
                  <option value="yes" className="bg-[#090909]">Instrumental</option>
                </select>
                {STATUS_OPTIONS.map((opt) => {
                  const active = (track.status || 'needs_work') === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => patchTrack({ status: opt.value })}
                      className={`shrink-0 px-2 py-1 rounded text-[8px] sm:text-[9px] font-mono uppercase tracking-[0.16em] sm:tracking-[0.2em] border transition-colors ${
                        active ? opt.color : 'bg-transparent text-white/40 border-white/10 hover:border-white/20 hover:text-white/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                {savingMeta && <Loader2 size={11} className="animate-spin text-white/40" />}
              </div>
              {isEditingTitle ? (
                <div className="flex items-center gap-2 mb-3">
                  <input
                    autoFocus
                    className="bg-transparent border-b border-white/20 text-3xl font-medium tracking-tight outline-none text-white flex-1 focus:border-white/30"
                    value={tempTitle}
                    onChange={(e) => setTempTitle(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                  />
                  <button aria-label="Save title" onClick={handleRename} className="p-1.5 rounded hover:bg-[#222222] text-white"><Check size={14} /></button>
                  <button aria-label="Cancel rename" onClick={() => { setIsEditingTitle(false); setTempTitle(track?.title || ''); }} className="p-1.5 rounded hover:bg-[#222222] text-white/40"><X size={14} /></button>
                </div>
              ) : (
                <div className="group flex items-center gap-2 mb-2 sm:mb-3">
                  <h1 className="text-[28px] sm:text-4xl font-medium text-white leading-tight sm:leading-none tracking-tight truncate font-heading">{track.title}</h1>
                  <button aria-label="Rename track" onClick={() => setIsEditingTitle(true)} className="opacity-0 group-hover:opacity-100 p-1.5 text-white/40 hover:text-white transition-all">
                    <Pencil size={13} />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-[11px] font-mono text-white/40 uppercase tracking-wider overflow-x-auto scrollbar-hide pb-1">
                <span>{fmtDuration(track.duration_seconds)}</span>
                <span>·</span>
                <span>{fmtBpm(track.bpm)}</span>
                <span>·</span>
                <span>{fmtKey(track.key, track.scale)}</span>
                <span>·</span>
                <StarRating
                  trackId={track.id}
                  initialRating={track.rating || 0}
                  onChange={(newRating) => {
                    // Reflect the saved rating in our local copy so a
                    // drawer-close/reopen doesn't snap back to the old
                    // value. The API has already persisted by the time
                    // this fires, so we don't need to refetch.
                    setTrack((t) => (t ? { ...t, rating: newRating } : t));
                  }}
                />
              </div>
            </div>

            {/* Action row — every button shares the exact same height /
                padding / radius. Emphasis comes from fill colour, not size:
                Play is the primary white, Re-analyze is accent-filled. */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <button
                onClick={() => setGlobalTrack(track)}
                className="tap inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-3 text-[11px] font-medium text-white transition-colors hover:bg-white/20"
              >
                <PlayGlyph size={13} className="ml-0.5" />
                Play
              </button>
              <button
                onClick={handleReanalyze}
                disabled={reanalyzing || !track.audio_url}
                title={track.audio_url ? 'Re-extract BPM, key and loudness' : 'Upload source audio before analyzing'}
                className="tap inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-white px-3 text-[11px] font-medium text-[#090909] transition-colors hover:bg-[#E2CDA8] disabled:cursor-not-allowed disabled:opacity-50 sm:gap-2 sm:px-4 sm:text-[11px]"
              >
                {reanalyzing ? <Loader2 size={12} className="animate-spin" /> : <Activity size={12} />}
                {reanalyzing ? 'Analyzing…' : 'Analyze'}
              </button>
              <button
                onClick={() => setShareOpen(true)}
                className="tap inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-3 text-[11px] font-medium text-white transition-colors hover:border-white/20 sm:gap-2 sm:px-4 sm:text-[11px]"
              >
                <Share2 size={12} />
                Share
              </button>
              <button
                onClick={() => router.push(studioHref(track.id))}
                title="Open this track in the studio (loop / pitch / stems / record)"
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 h-8 sm:h-9 px-3 sm:px-4 rounded-md text-[11px] sm:text-[11px] font-medium transition-colors bg-white/[0.04] border border-white/10 text-white hover:border-white/20 hover:bg-white/10"
              >
                <Sliders size={12} />
                Studio
              </button>
              {track.audio_url && (
                <a
                  href={audioSrc(track.audio_url)}
                  download={`${track.title || 'track'}.wav`}
                  className="inline-flex items-center justify-center gap-1.5 sm:gap-2 h-8 sm:h-9 px-3 sm:px-4 rounded-md text-[11px] sm:text-[11px] font-medium transition-colors bg-white/[0.04] border border-white/10 text-white hover:border-white/20"
                >
                  <Download size={12} />
                  Download
                </a>
              )}
              <a href="#versions" onClick={() => {
                const panel = document.getElementById('versions');
                if (panel instanceof HTMLDetailsElement) panel.open = true;
              }} className="inline-flex h-9 items-center rounded-md border border-white/10 bg-white/5 px-3 text-[11px] hover:bg-white/10">
                Versions
              </a>
              {track.audio_url && (
                <OfflineToggle trackId={track.id} audioUrl={track.audio_url} title={track.title} />
              )}
            </div>
            {analysisError && (
              <p className="text-[10px] font-mono text-red-400 mt-2">{analysisError}</p>
            )}
            </div>
            {/* end meta panel (title / status / actions row group) */}

            {/* Notes — top of the workspace. Quick capture for session notes,
                references, hooks, mix decisions; autosaves on blur. Includes a
                topline recorder for singing melody ideas straight over the beat. */}
            <div className="mb-8">
              <p className="text-[10px] font-mono uppercase tracking-wider text-white/40 mb-2">Notes</p>
              <textarea
                defaultValue={track.notes || ''}
                onBlur={(e) => {
                  const v = e.target.value;
                  if (v !== (track.notes || '')) patchTrack({ notes: v || null });
                }}
                placeholder="Session notes, references, hook ideas, mix decisions…"
                className="w-full min-h-[80px] bg-white/[0.02] border border-white/10 rounded-lg px-4 py-3 text-[13px] text-white placeholder:text-white/40 focus:outline-none focus:border-white/20 resize-y leading-relaxed"
              />

            </div>

            {/* Metadata — extracted to components/library/LibraryMetadataGrid. */}
            <TrackPanel title="Asset Intelligence">
              <LibraryMetadataGrid track={track} />
            </TrackPanel>

            {/* Arrangement strip — read-only map of song sections
                (Intro / Verse / Chorus / …). Owner sets them up in
                /studio's arrangement editor; here we render the
                lightweight overview. Hidden when no arrangement
                exists yet. */}
            <ArrangementOverlay
              trackId={track.id}
              durationSeconds={track.duration_seconds || 0}
            />

            {/* Discover & match — the matching tool that seeds from this
                track and surfaces compatible beats/instrumentals from the
                producer's library, filterable by type / state / tag and
                tightenable to harmonic-key + tempo-compatible only.
                (Replaced the low-signal audience heatmap block here.) */}
            <TrackPanel title="Discover & match">
              <SimilarTracks trackId={track.id} />
            </TrackPanel>

            {/* Per-track listing: description + lease/exclusive price
                overrides. Empty fields inherit the producer's
                profile-level defaults from /settings. Shown on the
                Client variant share page. */}
            <TrackPanel title="Store">
              <TrackListingEditor track={track} onSaved={fetchData} />
            </TrackPanel>

            {/* Stems — manual upload UI. Producer / engineer flow:
                attach your already-exported stems (vocals / drums /
                bass / other) so a producer-variant share can expose
                per-stem downloads. Each slot is independent so a
                single-stem re-upload doesn't reset the others. */}
            <TrackPanel title="Stems">
              <StemUploader
                trackId={track.id}
                initial={stems ? {
                  vocals: stems.vocals_url,
                  drums:  stems.drums_url,
                  bass:   stems.bass_url,
                  other:  stems.other_url,
                } : undefined}
                onChange={fetchData}
              />
            </TrackPanel>

        {/* Version history — extracted to components/library/LibraryVersionHistory. */}
        <TrackPanel id="versions" title="Version history">
          <LibraryVersionHistory track={track} versions={versions} />
        </TrackPanel>

        {/* Tags */}
        <TrackPanel title="Tags &amp; genre">
          <TagPicker
            trackId={track.id}
            features={{
              bpm: track.bpm,
              key: track.key,
              scale: track.scale,
              energy: track.energy,
              danceability: track.danceability,
              valence: track.valence,
              acousticness: track.acousticness,
              loudness: track.loudness,
            }}
          />
        </TrackPanel>

        <TrackPanel id={LYRICS_ANCHOR} title="Lyrics Studio">
          <LyricsStudio title={track.title} key={track.id} trackId={track.id} />
        </TrackPanel>
        <TrackPanel title="Topline">
          <ToplineRecorder trackId={track.id} />
        </TrackPanel>
          </div>
          {/* end right column */}
        </div>
        {/* end side-by-side grid */}
      </PageContainer>

      {shareOpen && (
        <ContentShareModal
          contentType="track"
          contentId={track.id}
          contentTitle={track.title}
          coverUrl={track.cover_url}
          onClose={() => setShareOpen(false)}
        />
      )}
    </DashboardLayout>
  );
}
