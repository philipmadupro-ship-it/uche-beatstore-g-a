'use client';

/**
 * "Render in the cloud": queue a render of this beat by the U2C native renderer
 * on a worker machine, and watch it. The finished MP4 arrives as an ordinary
 * video on this page (source "server-render"). Rules live in
 * lib/visualizers/render-jobs; this is wiring and layout.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Cloud, X } from '@/lib/ui/silverline';
import { Button } from '@/components/ui/Button';
import { toast } from '@/hooks/useToast';
import { useVisiblePoll } from '@/hooks/useVisiblePoll';
import { cn } from '@/lib/utils';
import { formatLength } from '@/lib/visualizers/detect';
import {
  RENDER_LENGTHS, RENDER_LOOKS, RENDER_STAGES, isOpenStatus, renderStatusLabel, type RenderJobView,
} from '@/lib/visualizers/render-jobs';
import type { VisualizerAspect } from '@/lib/visualizers/rules';

function Seg<T extends string | number>({ label, value, options, onChange, show }: {
  label: string; value: T; options: readonly T[]; onChange: (v: T) => void; show?: (v: T) => string;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={String(o)} type="button" aria-pressed={o === value} onClick={() => onChange(o)}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs transition-colors',
              o === value ? 'border-white/30 bg-white/[0.14] text-white' : 'border-white/10 bg-white/[0.06] text-white/60 hover:border-white/20 hover:bg-white/[0.10]',
            )}
          >
            {show ? show(o) : String(o)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RenderPanel({ trackId, onFinished }: { trackId: string; onFinished: () => void }) {
  const [ready, setReady] = useState(true);
  const [jobs, setJobs] = useState<RenderJobView[]>([]);
  const [aspect, setAspect] = useState<VisualizerAspect>('9:16');
  const [length, setLength] = useState<(typeof RENDER_LENGTHS)[number]>(30);
  const [look, setLook] = useState<string>('exe');
  const [stage, setStage] = useState<string>('nigredo');
  const [busy, setBusy] = useState(false);
  const seen = useRef<Map<string, string>>(new Map());

  const load = useCallback(async () => {
    const res = await fetch(`/api/tracks/${trackId}/visualizer/render`, { cache: 'no-store' });
    if (!res.ok) return;
    const j = (await res.json()) as { schemaReady?: boolean; jobs: RenderJobView[] };
    setReady(j.schemaReady !== false);
    // A job that just turned "done" means a new video exists: refresh the page's list.
    const finished = j.jobs.some((x) => x.status === 'done' && seen.current.get(x.id) && seen.current.get(x.id) !== 'done');
    seen.current = new Map(j.jobs.map((x) => [x.id, x.status]));
    setJobs(j.jobs);
    if (finished) { toast.success('Your render is ready'); onFinished(); }
  }, [trackId, onFinished]);

  useEffect(() => { load().catch(() => undefined); }, [load]);
  const active = jobs.some((j) => isOpenStatus(j.status));
  useVisiblePoll(load, 5000, active);

  const queue = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/tracks/${trackId}/visualizer/render`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ aspect, length_s: length, look, stage }),
      });
      const j = (await res.json()) as { error?: string };
      if (!res.ok) { toast.error(j.error ?? 'Could not queue the render'); return; }
      toast.success('Render queued');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (job: RenderJobView) => {
    const res = await fetch(`/api/tracks/${trackId}/visualizer/render/${job.id}`, { method: 'DELETE' });
    if (!res.ok) { toast.error('Could not cancel that render'); return; }
    await load();
  };

  return (
    <section className="mb-8 rounded-xl border border-white/10 bg-[#0D0D0A] p-4">
      <div className="flex items-center gap-2">
        <Cloud size={13} className="text-white/40" />
        <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">Render in the cloud</h2>
      </div>
      {!ready ? (
        <p className="mt-3 text-[11px] text-white/60">Cloud rendering needs database migration 208 applied first.</p>
      ) : (
        <>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Seg label="Look" value={look} options={RENDER_LOOKS} onChange={setLook} />
            <Seg label="Stage" value={stage} options={RENDER_STAGES} onChange={setStage} />
            <Seg label="Format" value={aspect} options={['9:16', '16:9'] as const} onChange={setAspect} show={(a) => (a === '9:16' ? '9:16 Reel' : '16:9 YouTube')} />
            <Seg label="Length" value={length} options={RENDER_LENGTHS} onChange={setLength} show={(n) => `${n} s`} />
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-[11px] text-white/40">A 30 s render takes a few minutes on a worker.</p>
            <Button variant="primary" size="sm" loading={busy} onClick={queue}>Queue render</Button>
          </div>
          {jobs.length > 0 && (
            <ul className="mt-4 divide-y divide-white/10 border-t border-white/10">
              {jobs.map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs text-white/80">
                      <span className={cn(
                        'mr-2 inline-block rounded-full border px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider',
                        j.status === 'done' ? 'border-[#6DC6A4]/30 text-[#6DC6A4]' : j.status === 'failed' ? 'border-white/20 text-white/70' : 'border-white/10 text-white/50',
                      )}>
                        {renderStatusLabel(j.status, j.attempts)}
                      </span>
                      {j.aspect} · {formatLength(j.lengthSeconds)} · {j.look} · {j.stage}
                    </p>
                    {j.status === 'failed' && j.error && <p className="mt-1 text-[11px] text-white/50">{j.error}</p>}
                  </div>
                  {isOpenStatus(j.status) && (
                    <button type="button" aria-label="Cancel this render" onClick={() => cancel(j)}
                      className="rounded-lg p-2 text-white/40 transition-colors hover:bg-white/[0.06] hover:text-white">
                      <X size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
