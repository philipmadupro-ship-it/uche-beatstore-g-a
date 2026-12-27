import { Activity, Copy } from '@/lib/ui/silverline';
import { copyToClipboard } from '@/lib/clipboard';
import { toast } from '@/hooks/useToast';

interface Props {
  bpm: number | null;
  rate: number;
  duration: number;
  position: number;
  loop: [number, number] | null;
}

// A readout of the source timeline, independent of the master output effects.
export function StudioAnalysis({ bpm, rate, duration, position, loop }: Props) {
  const beat = bpm && bpm > 0 ? 60 / bpm : null;
  const seconds = loop ? loop[1] - loop[0] : duration;
  const tempo = beat ? Math.round(60 * rate / beat * 10) / 10 : null;
  const data = {
    bpm: tempo,
    rate: Number(rate.toFixed(3)),
    durationSeconds: duration > 0 ? Number(duration.toFixed(3)) : null,
    loopSeconds: loop?.map(t => Number(t.toFixed(3))) ?? null,
  };
  const json = JSON.stringify(data, null, 2);
  const metrics = [
    ['Tempo', tempo ? String(tempo) : '—', 'BPM'],
    ['Speed', (rate * 100).toFixed(0), '%'],
    ['Position', beat ? String(Math.floor(position / (4 * beat)) + 1) : '—', 'Bar'],
    [loop ? 'Loop' : 'Length', beat && seconds > 0 ? (seconds / (4 * beat)).toFixed(1) : '—', 'Bars'],
  ];
  return (
    <aside aria-label="Studio analytics" className="self-center min-w-0 pt-2">
      <div className="mb-3 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-white/75">
        <span className="flex items-center gap-2"><Activity size={15} /> Analysis</span>
        <span title="Estimated from the source tempo in four-four time">4/4 estimate</span>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2">
        {metrics.map(([label, value, unit]) => (
          <div key={label} className="min-w-0 rounded-lg border border-white/10 bg-gradient-to-br from-white/[0.065] to-white/[0.015] px-3 py-3">
            <dt className="text-[10px] text-white/60">{label}</dt>
            <dd className="mt-1 flex flex-wrap items-baseline gap-1 font-mono tabular-nums text-white">
              <span className="text-base">{value}</span><span className="text-[9px] uppercase text-white/65">{unit}</span>
            </dd>
          </div>
        ))}
      </dl>
      <details className="mt-2 rounded-md border border-white/10 bg-black/50">
        <summary className="cursor-pointer px-3 py-2.5 font-mono text-[11px] text-white/80 hover:text-white">Session JSON</summary>
        <pre className="overflow-x-auto border-y border-white/10 p-3 text-[11px] text-white/75">{json}</pre>
        <button type="button" className="flex min-h-9 w-full items-center justify-center gap-2 text-[11px] text-white/80 hover:bg-white/10"
          onClick={async () => {
            if (await copyToClipboard(json)) toast.success('Session settings copied');
            else toast.error('Could not copy settings');
          }}><Copy size={14} /> Copy JSON</button>
      </details>
    </aside>
  );
}
