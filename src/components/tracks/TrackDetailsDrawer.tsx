'use client';

import { compactKeyLabel } from '@/lib/audio/key-normalize';
import { TrackWidgets } from './TrackWidgets';
import { LyricsStudio } from '@/components/lyrics/LyricsStudio';
import { ToplineRecorder } from '@/components/lyrics/ToplineRecorder';
import { TrackPanel } from '@/components/ui/TrackPanel';
import { Track } from '@/lib/types';
import {
  X, Share, RefreshCw,
  Scissors, PlusSquare, Download, Trash2,
  Loader2, Mic2, ExternalLink, Sliders, Play, Pause,
} from '@/lib/ui/silverline';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ContentShareModal } from '@/components/share/ContentShareModal';
import { usePlayer } from '@/hooks/usePlayer';
import { toast, confirmToast } from '@/hooks/useToast';
import { errorMessage } from '@/lib/errors';
import { TrackVersionsPanel } from '@/components/tracks/TrackVersionsPanel';
import { ProjectCommentsPanel } from '@/components/projects/ProjectCommentsPanel';
import { TrackAnalysisSection } from '@/components/tracks/drawer/TrackAnalysisSection';
import { DrawerStemOverlay } from '@/components/tracks/drawer/DrawerStemOverlay';
import { TrackMetadataEditor } from '@/components/tracks/drawer/TrackMetadataEditor';
import { TrackNotesEditor } from '@/components/tracks/drawer/TrackNotesEditor';
import { DrawerActionList } from '@/components/tracks/drawer/DrawerActionList';
import { useDialogBehavior } from '@/hooks/useDialogBehavior';
import { InlineText } from '@/components/ui/InlineText';
import { InlineTagStrip, type TagGroup } from '@/components/ui/InlineTagStrip';
import { TrackCollaboratorStrip } from '@/components/tracks/TrackCollaboratorStrip';
import { TrackLinkedSection } from '@/components/tracks/TrackLinkedSection';
import { TrackFilesSection } from '@/components/tracks/drawer/TrackFilesSection';
import { TrackDeliverySection } from '@/components/tracks/drawer/TrackDeliverySection';
import { TrackPeopleSection } from '@/components/artists/TrackPeopleSection';
import { TAG_TAXONOMY } from '@/lib/types/tags';
import { useTags } from '@/hooks/useTags';
import { lyricsStudioHref } from '@/lib/library/lyrics-link';
import { studioHref } from '@/lib/library/studio-link';

/** Track tag vocabulary — the shared taxonomy, in scanning order. */
const TRACK_TAG_GROUPS: TagGroup[] = Object.entries(TAG_TAXONOMY).map(([category, options]) => ({
  category,
  label: category,
  options: options as readonly string[],
}));

// Type/Status options moved into drawer/TrackMetadataEditor along with
// the editor UI itself.

interface TrackDetailsDrawerProps {
  track: Track | null;
  onClose: () => void;
  onUpdate?: () => void;
  /**
   * When the drawer is opened from a project context, pass the project's id
   * here. The drawer surfaces a Track Feedback section pinned to this track
   * inside that project — so reviewers' notes on a specific track show up
   * exactly where the owner is listening. Omitted in library / playlist
   * contexts where comments aren't scoped to a project.
   */
  projectId?: string | null;
}

interface StemData {
  vocals_url: string;
  drums_url: string;
  bass_url: string;
  other_url: string;
}

interface ApiErrorResponse {
  error?: string;
}

interface StemJobView {
  status: 'none' | 'queued' | 'processing' | 'ready' | 'failed';
  error?: string | null;
  stems?: {
    vocals?: string | null;
    drums?: string | null;
    bass?: string | null;
    other?: string | null;
  } | null;
}

interface StemStatusResponse extends ApiErrorResponse {
  job?: StemJobView | null;
}

export function TrackDetailsDrawer({ track: trackProp, onClose, onUpdate, projectId }: TrackDetailsDrawerProps) {
  const { addToQueue, setTrack, currentTrack, isPlaying, setPlaying } = usePlayer();
  const router = useRouter();

  // Optimistic patch overlay. We merge it on top of the parent prop so
  // status/type/notes mutations feel instant. When `onUpdate` refetches and
  // the parent re-supplies a track with our patch already applied, the
  // overlay is naturally a no-op.
  const [optimistic, setOptimistic] = useState<Partial<Track>>({});

  // Reset overlay whenever the user opens a different track.
  useEffect(() => {
    setOptimistic({});
  }, [trackProp?.id]);

  const track = trackProp ? ({ ...trackProp, ...optimistic } as Track) : null;
  const [showStems, setShowStems] = useState(false);
  const [stemData, setStemData] = useState<StemData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  // The server owns the job (AUDIO-05): this mirrors GET /api/stems?track_id,
  // so a reload, a closed drawer or a second tab all show the same state.
  const [stemStatus, setStemStatus] = useState<'idle' | 'queued' | 'processing' | 'ready' | 'failed'>('idle');
  const [stemError, setStemError] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [versionsRefreshKey, setVersionsRefreshKey] = useState(0);

  const stemTrackId = trackProp?.id ?? null;

  const applyStemJob = useCallback((job: StemJobView | null | undefined) => {
    if (!job || job.status === 'none') { setStemStatus('idle'); setStemError(null); return; }
    setStemStatus(job.status);
    setStemError(job.status === 'failed' ? job.error || 'Stem separation failed.' : null);
    if (job.status === 'ready' && job.stems) {
      setStemData({
        vocals_url: job.stems.vocals || '',
        drums_url: job.stems.drums || '',
        bass_url: job.stems.bass || '',
        other_url: job.stems.other || '',
      });
    }
  }, []);

  const refreshStems = useCallback(async (id: string): Promise<StemJobView | null> => {
    try {
      const res = await fetch(`/api/stems?track_id=${encodeURIComponent(id)}`, { cache: 'no-store' });
      if (!res.ok) return null;
      const body = await res.json() as StemStatusResponse;
      return body.job ?? null;
    } catch {
      return null;
    }
  }, []);

  // Pick the job up again whenever a track is opened.
  useEffect(() => {
    setStemData(null);
    setStemStatus('idle');
    setStemError(null);
    if (!stemTrackId) return;
    let cancelled = false;
    void refreshStems(stemTrackId).then((job) => { if (!cancelled) applyStemJob(job); });
    return () => { cancelled = true; };
  }, [stemTrackId, refreshStems, applyStemJob]);

  // While a job is queued or running, ask the server every 4 s. The poll only
  // reads; the pipeline advances the job whether or not this drawer is open.
  useEffect(() => {
    if (!stemTrackId || (stemStatus !== 'queued' && stemStatus !== 'processing')) return;
    const id = setInterval(() => {
      void refreshStems(stemTrackId).then((job) => { if (job) applyStemJob(job); });
    }, 4000);
    return () => clearInterval(id);
  }, [stemTrackId, stemStatus, refreshStems, applyStemJob]);

  // Notes editor (and its save/rollback) moved to drawer/TrackNotesEditor;
  // optimistic overlay sync still happens here via callbacks.

  // These three hooks were originally declared further down the file, AFTER
  // the `if (!track) return null` early-out. That violates the Rules of Hooks
  // — once `track` flipped to null mid-session, React saw fewer hooks than
  // the previous render and crashed with "Rendered fewer hooks than expected".
  // Move them up so the hook order is invariant regardless of which branch
  // we take below.
  const [view, setView] = useState<'details' | 'insights'>('details');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isReplacing, setIsReplacing] = useState(false);
  const panelRef = useDialogBehavior({ open: true, onClose });
  // Same rule as the three hooks above: unconditional, because `track` can go
  // null mid-session and a hook that disappears crashes the render.
  const { tags, toggleTag } = useTags(trackProp?.id ?? '');

  if (!track) return null;

  const patchTrack = async (patch: Record<string, unknown>) => {
    if (!track?.id) return;

    // Optimistic
    setOptimistic((o) => ({ ...o, ...(patch as Partial<Track>) }));

    try {
      const res = await fetch(`/api/tracks/${track.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({})) as ApiErrorResponse;
        // Roll back the keys we changed
        setOptimistic((o) => {
          const next = { ...o };
          for (const k of Object.keys(patch) as Array<keyof Track>) delete next[k];
          return next;
        });
        toast.error('Update failed', j.error || `HTTP ${res.status}`);
        return;
      }
      if (onUpdate) onUpdate();
    } catch (err: unknown) {
      setOptimistic((o) => {
        const next = { ...o };
        for (const k of Object.keys(patch) as Array<keyof Track>) delete next[k];
        return next;
      });
      toast.error('Update failed', errorMessage(err));
    }
  };

  const handleDelete = async () => {
    const ok = await confirmToast(
      `Delete "${track.title}"?`,
      'This permanently removes the track from your library.',
      { confirmLabel: 'Delete', cancelLabel: 'Keep', danger: true },
    );
    if (!ok) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/tracks/${track.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        if (onUpdate) onUpdate();
        onClose();
      }
    } catch (err) {
      console.error('Delete track error:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAction = async (label: string) => {
    if (label === 'Split stems' && track.id) {
      if (!track.audio_url) {
        toast.error('No audio file', 'This track has no associated audio file.');
        return;
      }
      // A finished split just opens; only a failed or missing one is (re)queued.
      if (stemStatus === 'ready' && stemData) {
        setShowStems(true);
        return;
      }
      setShowStems(true);
      if (stemStatus === 'queued' || stemStatus === 'processing') return;
      setStemStatus('queued');
      setStemError(null);
      try {
        const res = await fetch('/api/stems', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trackId: track.id }),
        });
        const body = await res.json().catch(() => ({})) as StemStatusResponse;
        if (!res.ok) throw new Error(body.error || `Failed to start stem split (${res.status})`);
        applyStemJob(body.job);
      } catch (err: unknown) {
        console.error('Stem split error:', err);
        setStemStatus('idle');
        setShowStems(false);
        // The dispatcher's combined "Demucs + Moises" message is surfaced verbatim.
        toast.error(
          'Stem separation unavailable',
          errorMessage(err) || 'Start the Demucs service or set MOISES_API_KEY.',
        );
      }
    }

    if (label === 'Add to queue' && track) {
      addToQueue(track);
    }

    if (label === 'Export' && track.audio_url) {
      // Route the download through /api/audio?download=1 so the response
      // carries Content-Disposition: attachment. Without that, the
      // browser ignores the <a download> attribute for cross-origin R2
      // URLs and just navigates to the audio file in a new tab — which
      // is what the user reported as "export opens a new page instead
      // of downloading."
      //
      // We sniff the real extension off the audio URL when possible so
      // the saved file matches the source format (wav stays wav, etc.).
      const ext = (track.audio_url.match(/\.(mp3|wav|flac|aiff|aif|m4a|ogg)(?:\?|$)/i)?.[1] || 'mp3').toLowerCase();
      const filename = `${track.title || 'track'}.${ext}`;
      const proxied =
        `/api/audio?src=${encodeURIComponent(track.audio_url)}` +
        `&download=1&filename=${encodeURIComponent(filename)}`;
      const a = document.createElement('a');
      a.href = proxied;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handleReplaceAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !track.id) return;

    setIsReplacing(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('trackId', track.id);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json().catch(() => ({})) as ApiErrorResponse;
      if (!res.ok) {
        toast.error('Replace failed', json.error || `HTTP ${res.status}`);
        return;
      }
      // Don't close — keep the drawer open so the user can inspect new metadata
      // and navigate to the versions panel. Just refresh the parent list.
      if (onUpdate) onUpdate();
      setVersionsRefreshKey((k) => k + 1);
      toast.success('Replacement saved', 'Previous version archived in History.');
    } catch (err: unknown) {
      console.error(err);
      toast.error('Replace failed', errorMessage(err));
    } finally {
      setIsReplacing(false);
    }
  };

  // Curated to what's functional + decision-light. Insights dropped (it's a
  // top tab already); dead "Move"/"Duplicate" placeholders removed. The first
  // few show inline; the rest tuck behind "More" so the drawer doesn't end on
  // a wall of options.
  const actions = [
    { icon: Share, label: 'Share', color: 'text-blue-400', action: () => setShowShareModal(true) },
    // Send to studio — deep-links /studio?track=ID. The studio reads the
    // param on mount via useSearchParams and auto-selects the track. We
    // close the drawer immediately because the destination page IS the
    // new context; leaving the drawer open behind it would be confusing.
    {
      icon: Sliders,
      label: 'Send to studio',
      color: 'text-white',
      action: () => {
        router.push(studioHref(track.id));
        onClose();
      },
    },
    { icon: Scissors, label: 'Split stems', color: 'text-purple-400' },
    { icon: Download, label: 'Export', color: 'text-white' },
    { icon: PlusSquare, label: 'Add to queue', color: 'text-white' },
    { icon: RefreshCw, label: 'Replace audio', color: 'text-white', action: () => fileInputRef.current?.click() },
    { icon: Trash2, label: 'Delete', color: 'text-red-500', action: handleDelete },
  ];
  const DRAWER_PRIMARY_ACTIONS = 4;

  return (
    <>
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleReplaceAudio} 
        className="hidden" 
        accept="audio/*" 
      />
      
      <div 
 className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 ui-fade-in" 
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${track.title} details`}
        tabIndex={-1}
 className="fixed right-0 top-0 bottom-0 w-full sm:w-[420px] bg-[#0c0b09] border-l border-white/[0.06] z-50 flex flex-col ui-drawer-right duration-300 focus:outline-none"
      >
        <div className="relative p-6 border-b border-white/[0.06]">
          <div className="relative flex items-start justify-between w-full gap-3">
            <div className="min-w-0 flex-1">
              {/* Tab switcher */}
              <div className="flex items-center gap-2 mb-3">
                <button
                  onClick={() => setView('details')}
                  className={`text-[9px] font-black uppercase tracking-[0.2em] px-3 py-1 rounded-md transition-colors ${view === 'details' ? 'bg-white/[0.14] text-white' : 'bg-white/[0.05] text-white/40 hover:text-white/80'}`}
                >
                  Details
                </button>
                <button
                  onClick={() => setView('insights')}
                  className={`text-[9px] font-black uppercase tracking-[0.2em] px-3 py-1 rounded-md transition-colors ${view === 'insights' ? 'bg-white/[0.14] text-white' : 'bg-white/[0.05] text-white/40 hover:text-white/80'}`}
                >
                  Insights
                </button>
              </div>
              {/* Title — editable right here. It used to be static text, so
                  renaming a beat meant leaving the drawer for /library/[id]. */}
              <InlineText
                label="Track title"
                value={track.title}
                onSave={async (next) => {
                  if (!next) return false;
                  await patchTrack({ title: next });
                  return true;
                }}
                maxLength={200}
                className="mb-2 -mx-1 px-1 text-[28px] font-heading uppercase leading-tight tracking-tight text-white"
                inputClassName="text-xl font-black uppercase tracking-tighter"
              />
              {/* Key / BPM / type meta strip */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[9px] font-mono uppercase tracking-widest text-white/60 bg-white/[0.05] border border-white/20 px-2 py-0.5 rounded">
                  {track.type}
                </span>
                {track.bpm && (
                  <span className="text-[9px] font-mono text-white/80 bg-white/[0.05] border border-white/20 px-2 py-0.5 rounded tabular-nums">
                    {track.bpm} BPM
                  </span>
                )}
                {track.key && (
                  <span className="text-[9px] font-mono font-bold text-[#eeeeee] bg-white/[0.05] border border-white/20 px-2 py-0.5 rounded">
                    {compactKeyLabel(track.key, track.scale)}
                  </span>
                )}
                {track.duration_seconds != null && track.duration_seconds > 0 && (
                  <span className="text-[9px] font-mono text-white/40 ml-auto tabular-nums">
                    {Math.floor(track.duration_seconds / 60)}:{String(Math.floor(track.duration_seconds % 60)).padStart(2, '0')}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 mt-1">
              {/* Play — the only transport here; the waveform lives in the
                  global player bar, so this just promotes the track to it. */}
              {track.audio_url && (
                <button
                  onClick={() => {
                    if (currentTrack?.id === track.id) setPlaying(!isPlaying);
                    else setTrack(track);
                  }}
                  title={currentTrack?.id === track.id && isPlaying ? 'Pause' : 'Play'}
                  className="tap p-1.5 bg-white/[0.04] rounded-md border border-white/[0.06] hover:border-white/20 text-white hover:text-white transition-colors"
                >
                  {currentTrack?.id === track.id && isPlaying
                    ? <Pause size={14} />
                    : <Play size={14} className="ml-0.5" />}
                </button>
              )}
              <button aria-label="Close track details" onClick={onClose} className="text-white/60 hover:text-white transition-colors p-2 bg-white/[0.04] rounded-xl border border-white/[0.06] hover:border-white/20">
                <X size={18} />
              </button>
            </div>
          </div>
        </div>

        <div key={track.id + view} className="flex-1 overflow-y-auto custom-scrollbar">
          {view === 'insights' ? (
 <div className="p-6 space-y-6 ui-pop-up duration-500">
              {/* Top stat cards — BPM + Key large */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-black border border-white/10 rounded-2xl p-4">
                  <span className="text-[9px] font-black text-white/40 uppercase tracking-widest block mb-1">BPM</span>
                  <p className="text-3xl font-black text-white leading-none font-mono">{track.bpm ?? '—'}</p>
                </div>
                <div className="rounded-2xl p-4 bg-[#161616]/40 border border-[#383838]/30">
                  <span className="text-[9px] font-black text-white/40 uppercase tracking-widest block mb-1">Key</span>
                  <p className="text-3xl font-black leading-none font-mono text-[#cccccc]">
                    {track.key ? compactKeyLabel(track.key, track.scale) : '—'}
                  </p>
                  {track.scale && (
                    <span className="text-[8px] font-mono uppercase tracking-wider mt-1 block text-[#6a5a3a]">{track.scale}</span>
                  )}
                </div>
              </div>

              {/* Percentage meters */}
              {(() => {
                const bars = [
                  { label: 'Energy', value: track.energy, color: '#e87a5a' },
                  { label: 'Groove', value: track.danceability, color: '#FFFFFF' },
                  { label: 'Mood', value: track.valence, color: '#eeeeee' },
                  { label: 'Acoustic', value: track.acousticness, color: '#8ecf9f' },
                ].filter((b) => b.value != null);
                if (!bars.length) return null;
                return (
                  <div className="bg-black border border-white/10 rounded-2xl p-4 space-y-3">
                    <h3 className="text-[9px] font-black uppercase tracking-[0.3em] text-white/40 mb-3">Vibe Analysis</h3>
                    {bars.map(({ label, value, color }) => {
                      const pct = Math.round((value as number) * 100);
                      return (
                        <div key={label}>
                          <div className="flex justify-between items-baseline mb-1">
                            <span className="text-[9px] font-mono uppercase tracking-wider text-white/60">{label}</span>
                            <span className="text-[10px] font-mono font-bold tabular-nums" style={{ color }}>{pct}%</span>
                          </div>
                          <div className="h-1.5 bg-white/[0.05] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.85 }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Loudness */}
              {track.loudness != null && (
                <div className="bg-black border border-white/10 rounded-2xl p-4 flex items-center justify-between">
                  <span className="text-[9px] font-black text-white/40 uppercase tracking-widest">Loudness</span>
                  <span className="text-[13px] font-mono font-bold text-white tabular-nums">{track.loudness} LUFS</span>
                </div>
              )}

              {/* File info */}
              <div className="bg-black border border-white/10 rounded-2xl p-4 space-y-2.5">
                <h3 className="text-[9px] font-black uppercase tracking-[0.3em] text-white/40 mb-3">File Info</h3>
                {[
                  { label: 'Type', value: track.type?.toUpperCase() ?? '—' },
                  { label: 'Duration', value: track.duration_seconds ? `${Math.floor(track.duration_seconds / 60)}:${String(Math.floor(track.duration_seconds % 60)).padStart(2, '0')}` : '—' },
                  { label: 'Rating', value: track.rating ? `${track.rating} / 5 ★` : 'Unrated' },
                  { label: 'Added', value: new Date(track.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between items-center">
                    <span className="text-[9px] font-black text-white/40 uppercase tracking-widest">{label}</span>
                    <span className="text-[11px] font-mono text-white">{value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* No inline waveform — playback lives in the global player bar;
                  the header Play button promotes this track to it. */}

              {/* Lyrics + word tools entry point */}
              <div className="px-8 pt-6 pb-4 border-b border-white/10">
                <Link
                  href={lyricsStudioHref(track.id)}
                  onClick={onClose}
                  className="group flex items-center gap-4 p-4 rounded-xl bg-white/[0.04] border border-white/10 hover:border-white/20 transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-black border border-white/10 flex items-center justify-center text-white">
                    <Mic2 size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-black uppercase tracking-[0.2em] text-white">Lyrics Studio</p>
                    <p className="text-[10px] text-white/80 mt-1 leading-tight">
                      Write with rhymes · synonyms · dictionary · syllable counter
                    </p>
                  </div>
                  <ExternalLink size={14} className="text-white/60 group-hover:text-white transition-colors shrink-0" />
                </Link>
                <Link href={`/library/${encodeURIComponent(track.id)}#versions`} onClick={onClose}
                  className="mt-2 flex items-center justify-between rounded-md border border-white/10 bg-white/5 px-4 py-3 text-[11px] text-white/85 hover:bg-white/10">
                  Version history <ExternalLink size={14} />
                </Link>
              </div>

              {/* Private notes — extracted to drawer/TrackNotesEditor.
                  Drives optimistic/rollback through the drawer's overlay
                  so the parent doesn't have to refetch on every blur. */}
              <TrackNotesEditor
                track={track}
                onOptimistic={(n) => setOptimistic((o) => ({ ...o, notes: n }))}
                onRollback={() => setOptimistic((o) => {
                  const next = { ...o };
                  delete next.notes;
                  return next;
                })}
                onSaved={onUpdate}
              />

              {/* Tags — inline, with per-pill remove. Editing a beat's tags
                  previously required leaving the drawer for the full
                  /library/[id] page; the drawer showed none of them. */}
              <div className="border-b border-white/10 px-6 py-5">
                <h3 className="mb-3 text-[9px] font-black uppercase tracking-[0.25em] text-white/40">Tags</h3>
                <InlineTagStrip
                  subject="track"
                  tags={tags}
                  groups={TRACK_TAG_GROUPS}
                  onToggle={({ tag, category, active }) => toggleTag.mutate({ tag, category, active })}
                />
              </div>

              {/* Credits — who's on this track. A filename credit
                  (source: 'filename') is marked distinctly from one typed
                  by hand, since only the former is ever replaced by a
                  re-parse. See lib/upload/collaborators.ts. */}
              <div className="border-b border-white/10 px-6 py-5">
                <h3 className="mb-3 text-[9px] font-black uppercase tracking-[0.25em] text-white/40">Credits</h3>
                <TrackCollaboratorStrip trackId={track.id} />
              </div>

              {/* People / Built on (artist workspace) — who has this beat, the
                  songs built on it, and for a song the beat it is built on. */}
              <TrackPeopleSection trackId={track.id} trackType={track.type} onUpdate={onUpdate} />

              {/* Type / Status / Rating — extracted to drawer/TrackMetadataEditor. */}
              <TrackMetadataEditor
                track={track}
                onPatch={patchTrack}
                onRatingChange={(newRating) => {
                  setOptimistic((o) => ({ ...o, rating: newRating }));
                  if (onUpdate) onUpdate();
                }}
              />

              {/* Asset Intelligence — extracted to drawer/TrackAnalysisSection. */}
              <div className="mx-4 my-3">
                <TrackWidgets track={track} onUpdate={onUpdate} onStems={onUpdate} />
                <TrackPanel title="Asset Intelligence">
                  <TrackAnalysisSection track={track} onUpdate={onUpdate} />
                </TrackPanel>
              </div>

              {/* Linked material — beat, instrumental, loops, topline, versions;
                  download them as one zip or send them together (mig 133). */}
              <TrackLinkedSection trackId={track.id} trackTitle={track.title ?? null} trackType={track.type} onUpdate={onUpdate} />

              {/* Delivery — is the MP3 a lease hands over ready (or made on the
                  first download)? Own lookup: nothing stores it. */}
              <TrackDeliverySection trackId={track.id} audioUrl={track.audio_url} />

              {/* Files — master, WAV and stems with where each lives and whether
                  a current copy is saved on this device (lib/assets). */}
              <TrackFilesSection trackId={track.id} title={track.title} audioUrl={track.audio_url} wavUrl={track.wav_url} stemsDone={track.stems_status === 'done'} />

              {/* Track feedback — only shows when the drawer is opened from
                  a project (projectId provided). Comments pinned to this
                  track inside that project surface here, so reviewers'
                  notes appear exactly where the owner is listening. */}
              {projectId && (
                <div className="border-b border-white/10 px-8 py-5">
                  <div className="flex items-center gap-2 mb-3">
                    <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/80">
                      Track feedback
                    </h3>
                  </div>
                  <ProjectCommentsPanel
                    projectId={projectId}
                    pinnedTrackId={track.id}
                    compact
                  />
                </div>
              )}

              {/* Actions — extracted to drawer/DrawerActionList. */}
              <DrawerActionList actions={actions} onAction={handleAction} disabled={isDeleting} defaultVisible={DRAWER_PRIMARY_ACTIONS} />
              <div key={track.id} className="mx-4 my-3">
              {/* Version history */}
              <TrackVersionsPanel
                trackId={track.id}
                trackTitle={track.title}
                refreshKey={versionsRefreshKey}
                onReverted={() => {
                  if (onUpdate) onUpdate();
                }}
              />

                <TrackPanel title="Lyrics Studio" lazy>
                  <LyricsStudio title={track.title} trackId={track.id} />
                </TrackPanel>
                <TrackPanel title="Topline" lazy>
                  <ToplineRecorder trackId={track.id} />
                </TrackPanel>
              </div>
            </>
          )}
        </div>

        {/* Replace-audio progress — panel-level overlay (the waveform block
            that used to host it was removed). */}
        {isReplacing && (
 <div className="absolute inset-0 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 ui-fade-in z-10">
            <Loader2 size={32} className="animate-spin text-white mb-4" />
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white">Replacing Source Asset</p>
          </div>
        )}
      </div>

      {/* Stem Player Overlay — extracted to drawer/DrawerStemOverlay.
          The drawer keeps the job-submission + poll loop; the overlay
          is purely presentational. */}
      <DrawerStemOverlay
        open={showStems}
        status={stemStatus}
        error={stemError}
        data={stemData}
        onRetry={() => { void handleAction('Split stems'); }}
        onClose={() => setShowStems(false)}
      />

      {showShareModal && track && (
        <ContentShareModal
          onClose={() => setShowShareModal(false)}
          contentType="track"
          contentId={track.id}
          contentTitle={track.title}
          coverUrl={track.cover_url}
        />
      )}

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 0px;
        }
      `}</style>
    </>
  );
}
