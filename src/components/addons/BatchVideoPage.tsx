'use client';

/**
 * Batch videos: pick beats, pick (or make) a preset, queue one cloud render
 * per beat, watch them finish. Rules live in lib/addons/batch.ts; the worker
 * and its queue are the ones /visualizer/<id> already uses.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Clapperboard, Search } from '@/lib/ui/silverline';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/layout/PageHeader';
import { toast } from '@/hooks/useToast';
import { useVisiblePoll } from '@/hooks/useVisiblePoll';
import { Segmented } from '@/components/addons/Segmented';
import { PresetBar } from '@/components/addons/PresetBar';
import { batchProgress, batchProgressLabel, batchSkipLabel, chunkBatch, type BatchSkipReason } from '@/lib/addons/batch';
import { takeSelection } from '@/lib/addons/batch-handoff';
import type { VideoPresetSettings } from '@/lib/addons/presets';
import { RENDER_LENGTHS, RENDER_LOOKS, RENDER_STAGES, renderStatusLabel, type RenderJobView } from '@/lib/visualizers/render-jobs';
import { VISUALIZER_ASPECTS } from '@/lib/visualizers/rules';
import { cn } from '@/lib/utils';

interface Beat { id: string; title: string | null; bpm: number | null; key: string | null; hasAudio: boolean }

export function BatchVideoPage() {
  const [beats, setBeats] = useState<Beat[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [settings, setSettings] = useState<VideoPresetSettings>({ aspect: '9:16', length_s: 30, look: 'exe', stage: 'nigredo' });
  const [busy, setBusy] = useState(false);
  const [jobs, setJobs] = useState<RenderJobView[]>([]);
  const [skipped, setSkipped] = useState<Array<{ trackId: string; reason: BatchSkipReason }>>([]);
  const [schemaReady, setSchemaReady] = useState(true);

  useEffect(() => {
    const handed = takeSelection(typeof window === 'undefined' ? null : window.sessionStorage);
    if (handed.length) setPicked(new Set(handed));
    fetch('/api/tracks', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: Array<Record<string, unknown>>) => {
        setBeats((Array.isArray(rows) ? rows : []).map((t) => ({
          id: String(t.id),
          title: (t.title as string | null) ?? null,
          bpm: (t.bpm as number | null) ?? null,
          key: (t.key as string | null) ?? null,
          hasAudio: Boolean(t.audio_url || t.wav_url),
        })));
      })
      .catch(() => setBeats([]));
  }, []);

  const titleOf = useMemo(() => new Map((beats ?? []).map((b) => [b.id, b.title ?? 'Untitled'])), [beats]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (beats ?? []).filter((b) => !q || (b.title ?? '').toLowerCase().includes(q));
  }, [beats, query]);

  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const queue = async () => {
    const ids = [...picked];
    if (ids.length === 0) return;
    setBusy(true);
    const newJobs: RenderJobView[] = [];
    const newSkipped: typeof skipped = [];
    try {
      for (const chunk of chunkBatch(ids)) {
        const res = await fetch('/api/addons/batch-render', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ track_ids: chunk, ...settings }),
        });
        const j = (await res.json().catch(() => ({}))) as { jobs?: RenderJobView[]; skipped?: typeof skipped; error?: string; schemaReady?: boolean };
        if (res.status === 503) { setSchemaReady(false); toast.error(j.error ?? 'Cloud rendering is not switched on yet'); break; }
        if (!res.ok) { toast.error(j.error ?? 'Could not queue the batch'); break; }
        newJobs.push(...(j.jobs ?? []));
        newSkipped.push(...(j.skipped ?? []));
      }
      setJobs((prev) => [...newJobs, ...prev]);
      setSkipped(newSkipped);
      if (newJobs.length) toast.success(`Queued ${newJobs.length} video${newJobs.length === 1 ? '' : 's'}`);
      if (newJobs.length) setPicked(new Set());
    } finally {
      setBusy(false);
    }
  };

  const refresh = useCallback(async () => {
    if (jobs.length === 0) return;
    const res = await fetch(`/api/addons/batch-render?ids=${jobs.slice(0, 200).map((j) => j.id).join(',')}`, { cache: 'no-store' });
    if (!res.ok) return;
    const j = (await res.json()) as { jobs?: RenderJobView[] };
    const byId = new Map((j.jobs ?? []).map((x) => [x.id, x]));
    setJobs((prev) => prev.map((x) => byId.get(x.id) ?? x));
  }, [jobs]);
  const progress = batchProgress(jobs);
  useVisiblePoll(refresh, 5000, jobs.length > 0 && !progress.finished);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-6 py-8">
      <PageHeader
        title="Batch videos"
        description="Pick as many beats as you like and one preset. Each beat gets its own video, rendered on your worker with its cover art."
      />

      {!schemaReady && (
        <p className="rounded-xl border border-white/10 bg-[#0D0D0A] px-4 py-3 text-sm text-white/60">
          Cloud rendering needs its database update (migration 208) before videos can be queued.
        </p>
      )}

      <section className="grid gap-6 rounded-xl border border-white/10 bg-[#0D0D0A] p-5 md:grid-cols-2">
        <PresetBar kind="video" settings={settings} onApply={setSettings} />
        <div className="space-y-4">
          <Segmented label="Format" value={settings.aspect} options={VISUALIZER_ASPECTS} onChange={(aspect) => setSettings((s) => ({ ...s, aspect }))} show={(v) => (v === '9:16' ? '9:16 Reels' : '16:9 YouTube')} />
          <Segmented label="Length" value={settings.length_s} options={RENDER_LENGTHS} onChange={(length_s) => setSettings((s) => ({ ...s, length_s }))} show={(v) => `${v}s`} />
          <Segmented label="Look" value={settings.look} options={RENDER_LOOKS} onChange={(look) => setSettings((s) => ({ ...s, look }))} />
          <Segmented label="Stage" value={settings.stage} options={RENDER_STAGES} onChange={(stage) => setSettings((s) => ({ ...s, stage }))} />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" aria-hidden />
            <input
              value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a beat" aria-label="Find a beat"
              className="h-9 w-full rounded-lg border border-white/10 bg-white/[0.06] pl-8 pr-3 text-sm text-white/80 placeholder:text-white/30 focus:border-white/30 focus:outline-none"
            />
          </div>
          <Button size="sm" variant="ghost" onClick={() => setPicked(new Set(shown.filter((b) => b.hasAudio).map((b) => b.id)))}>Select all {shown.length}</Button>
          {picked.size > 0 && <Button size="sm" variant="ghost" onClick={() => setPicked(new Set())}>Clear</Button>}
          <Button size="sm" variant="primary" loading={busy} disabled={picked.size === 0 || busy} leadingIcon={<Clapperboard size={13} aria-hidden />} onClick={() => void queue()}>
            Make {picked.size || ''} video{picked.size === 1 ? '' : 's'}
          </Button>
        </div>

        <div className="max-h-[420px] overflow-y-auto rounded-xl border border-white/10">
          {beats === null ? (
            <p className="px-4 py-6 text-sm text-white/40">Loading your beats…</p>
          ) : shown.length === 0 ? (
            <p className="px-4 py-6 text-sm text-white/40">No beats match.</p>
          ) : shown.map((b) => (
            <label key={b.id} className={cn('flex cursor-pointer items-center gap-3 border-b border-white/[0.06] px-4 py-2.5 last:border-0 hover:bg-white/[0.04]', !b.hasAudio && 'cursor-not-allowed opacity-40')}>
              <input type="checkbox" checked={picked.has(b.id)} disabled={!b.hasAudio} onChange={() => toggle(b.id)} className="accent-white" />
              <span className="flex-1 truncate text-sm text-white/80">{b.title ?? 'Untitled'}</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                {[b.bpm ? `${Math.round(b.bpm)} BPM` : null, b.key].filter(Boolean).join(' · ') || (b.hasAudio ? '' : 'No audio')}
              </span>
            </label>
          ))}
        </div>
      </section>

      {(jobs.length > 0 || skipped.length > 0) && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">This batch</h2>
            <p className="text-sm text-white/60" aria-live="polite">{batchProgressLabel(progress)}</p>
          </div>
          {jobs.length > 0 && (
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]" aria-hidden>
              <div className="h-full bg-[#6DC6A4] transition-[width] duration-500" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
            </div>
          )}
          <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/10">
            {jobs.map((j) => (
              <li key={j.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="flex-1 truncate text-white/80">{titleOf.get(j.trackId) ?? 'Beat'}</span>
                <span className={cn('text-xs', j.status === 'done' ? 'text-[#6DC6A4]' : j.status === 'failed' ? 'text-[#ff8b73]' : 'text-white/60')}>
                  {renderStatusLabel(j.status, j.attempts)}
                </span>
                {j.status === 'done' && <Link href={`/visualizer/${j.trackId}`} className="text-xs text-white/60 underline-offset-2 hover:text-white hover:underline">Open</Link>}
              </li>
            ))}
            {skipped.map((s) => (
              <li key={`skip-${s.trackId}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="flex-1 truncate text-white/40">{titleOf.get(s.trackId) ?? 'Beat'}</span>
                <span className="text-xs text-white/40">Not queued: {batchSkipLabel(s.reason)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
