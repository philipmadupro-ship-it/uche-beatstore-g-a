'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, History as HistoryIcon, RotateCcw, Download, Loader2 } from '@/lib/ui/silverline';
import { toast, confirmToast } from '@/hooks/useToast';
import { useRealtimeTable } from '@/hooks/useRealtimeTable';
import { errorMessage } from '@/lib/errors';

interface TrackVersion {
  id: string;
  version_number: number;
  version_label: string;
  audio_url: string;
  bpm?: number | null;
  key?: string | null;
  scale?: string | null;
  duration_seconds?: number | null;
  created_at: string;
}

export function TrackVersionsPanel({
  trackId,
  trackTitle,
  onReverted,
  refreshKey = 0,
}: {
  trackId: string;
  trackTitle: string;
  onReverted?: () => void;
  /** bump this number to force a refetch — parent uses it after a replace */
  refreshKey?: number;
}) {
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<TrackVersion[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [revertingId, setRevertingId] = useState<string | null>(null);

  const fetchVersions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tracks/${trackId}/versions`);
      const data = await res.json();
      setVersions(Array.isArray(data.versions) ? data.versions : []);
    } catch {
      setVersions([]);
    } finally {
      setLoading(false);
    }
  }, [trackId]);

  /**
   * Lazy-load on first open, and refetch when `refreshKey` changes after a
   * replace.
   *
   * One effect, not two: the previous pair both fired on the first open — one
   * on `versions === null`, the other on `open` — so opening the panel sent
   * two identical requests.
   */
  useEffect(() => {
    if (open) fetchVersions();
  }, [fetchVersions, open, refreshKey]);

  // Realtime: refetch the list when a new version row lands (replace
  // flow) or an existing one mutates. Versions are rare + the list is
  // small, so a full refetch is simpler and just as cheap as the
  // push-state strategy used in ProjectCommentsPanel. Only subscribes
  // when the panel is open — no need to spend a channel slot on
  // collapsed panels.
  useRealtimeTable({
    table: 'track_versions',
    filter: `track_id=eq.${trackId}`,
    enabled: open,
    onChange: fetchVersions,
  });

  const handleRevert = async (v: TrackVersion) => {
    const ok = await confirmToast(
      `Revert to ${v.version_label}?`,
      'The current audio will be archived as a new version, then this one becomes live.',
      { confirmLabel: 'Revert', cancelLabel: 'Cancel' },
    );
    if (!ok) return;
    setRevertingId(v.id);
    try {
      const res = await fetch(`/api/tracks/${trackId}/versions/${v.id}/revert`, { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error('Revert failed', json.error || `HTTP ${res.status}`);
        return;
      }
      toast.success(`Reverted to ${v.version_label}`);
      await fetchVersions();
      if (onReverted) onReverted();
    } catch (err: unknown) {
      toast.error('Revert failed', errorMessage(err));
    } finally {
      setRevertingId(null);
    }
  };

  const handleDownload = (v: TrackVersion) => {
    // Same proxy-through-Content-Disposition trick as the main Export
    // action — without it, R2 cross-origin URLs would open in a new tab
    // instead of downloading.
    const ext = (v.audio_url.match(/\.(mp3|wav|flac|aiff|aif|m4a|ogg)(?:\?|$)/i)?.[1] || 'wav').toLowerCase();
    const filename = `${trackTitle} — ${v.version_label}.${ext}`;
    const proxied =
      `/api/audio?src=${encodeURIComponent(v.audio_url)}` +
      `&download=1&filename=${encodeURIComponent(filename)}`;
    const a = document.createElement('a');
    a.href = proxied;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="mb-2 rounded-lg border border-white/10 bg-black">
      <button
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between rounded-lg bg-gradient-to-b from-white/[0.065] to-white/[0.015] px-4 py-3 min-h-11 hover:bg-white/10 transition-colors"
      >
        <div className="flex items-center gap-2">
          <HistoryIcon size={11} className="text-white/60" />
          <h3 className="text-xs font-mono uppercase tracking-wider text-white/85">Version history</h3>
          {versions && versions.length > 0 && (
            <span className="text-[9px] font-mono text-white/40">{versions.length}</span>
          )}
        </div>
        {open ? <ChevronDown size={14} className="text-white/40" /> : <ChevronRight size={14} className="text-white/40" />}
      </button>

      {open && (
        <div className="px-4 pb-4">
          {loading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 size={14} className="animate-spin text-white/40" />
            </div>
          ) : !versions || versions.length === 0 ? (
            <p className="text-[11px] text-white/40 px-4 py-4 leading-relaxed">
              No prior versions. When you replace this track&rsquo;s audio, the previous file is archived here.
            </p>
          ) : (
            <div className="space-y-1">
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="group flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-[#0D0D0D] border border-transparent hover:border-white/10 transition-all"
                >
                  <div className="w-7 h-7 rounded-md bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
                    <span className="text-[9px] font-black text-white">v{v.version_number}</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] text-white truncate font-medium">{v.version_label}</p>
                    <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider mt-0.5">
                      {new Date(v.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      {v.bpm ? ` · ${v.bpm} BPM` : ''}
                      {v.key ? ` · ${v.key}${v.scale ? ' ' + v.scale : ''}` : ''}
                    </p>
                  </div>

                  {/* focus-within, not hover alone: these are real buttons,
                      and revealing them on hover only means a keyboard user
                      tabs onto a control they cannot see. */}
                  <div className="flex items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                    <button
                      onClick={() => handleDownload(v)}
                      className="p-1.5 rounded text-white/60 hover:text-white hover:bg-white/[0.05]"
                      title="Download this version"
                    >
                      <Download size={11} />
                    </button>
                    <button
                      onClick={() => handleRevert(v)}
                      disabled={revertingId === v.id}
                      className="p-1.5 rounded text-white/60 hover:text-white hover:bg-white/[0.05] disabled:opacity-50"
                      title="Make this version live"
                    >
                      {revertingId === v.id ? <Loader2 size={11} className="animate-spin" /> : <RotateCcw size={11} />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
