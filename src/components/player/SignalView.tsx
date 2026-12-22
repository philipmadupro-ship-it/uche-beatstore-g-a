'use client';

import { useEffect, useRef, useSyncExternalStore, type ComponentProps } from 'react';
import { AudioLines, ChartNoAxesColumn, Waves } from 'lucide-react';
import { BAND_COUNT, readBands } from '@/lib/visuals/analyser-hub';
import { createHistory, historyRow, pushHistory, smoothDecay } from '@/lib/visuals/geometry';
import { BandScrubber } from '@/components/visuals/BandScrubber';
import { GlassTabs } from '@/components/ui/GlassTabs';
import { MiniWaveform } from './MiniWaveform';

const views = ['Overview', 'Detail', 'Equalizer'] as const;
type View = typeof views[number];
const icons = { Overview: AudioLines, Detail: Waves, Equalizer: ChartNoAxesColumn };
const key = 'beatstore-signal-view';
const listeners = new Set<() => void>();
let selection: View | undefined;

function snapshot(): View {
  if (selection) return selection;
  try {
    const saved = localStorage.getItem(key);
    return views.find(view => view === saved) ?? 'Detail';
  } catch { return 'Detail'; }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function select(view: View) {
  selection = view;
  try { localStorage.setItem(key, view); } catch { /* Session only. */ }
  listeners.forEach(listener => listener());
}

function useView() {
  return useSyncExternalStore(subscribe, snapshot, () => 'Detail' as const);
}

// Read the engine's existing FFT. Leave the seekable peaks visible when
// the browser cannot analyse the source or the listener prefers less motion.
function Equalizer() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const bands = new Float32Array(BAND_COUNT);
    const levels = new Float32Array(BAND_COUNT);
    const history = createHistory(6, BAND_COUNT);
    let sampled = -Infinity;
    const frame = { silent: false };
    const gradient = ctx.createLinearGradient(0, 0, 0, 120);
    gradient.addColorStop(0, '#f4ffff');
    gradient.addColorStop(1, '#58d8c6');
    let raf = 0;
    function draw() {
      if (!ctx || !canvas) return;
      ctx.clearRect(0, 0, 512, 120);
      if (motion.matches) return;
      if (canvas.offsetWidth && readBands(bands, frame) && !frame.silent) {
        ctx.fillStyle = '#101115';
        ctx.fillRect(0, 0, 512, 120);
        smoothDecay(levels, bands);
        const now = performance.now();
        if (now - sampled >= 55) {
          pushHistory(history, levels);
          sampled = now;
        }
        // Recede older spectra toward the centre, leaving the live row
        // at full contrast. Keep the compact player to one clear row.
        ctx.fillStyle = gradient;
        for (let age = canvas.clientHeight > 40 ? 5 : 0; age >= 0; age--) {
          const scale = 1 - age * 0.045;
          ctx.globalAlpha = age ? 0.25 - age * 0.035 : 1;
          const row = age ? historyRow(history, age) : levels;
          for (let i = 0; i < row.length; i++) {
            const h = Math.max(3, row[i] * 116 * scale);
            ctx.fillRect(256 + (i * 8 - 255) * scale, 119 - age * 4 - h, 5 * scale, h);
          }
        }
      }
      raf = requestAnimationFrame(draw);
    }
    function restart() { cancelAnimationFrame(raf); draw(); }
    restart();
    motion.addEventListener('change', restart);
    return () => {
      cancelAnimationFrame(raf);
      motion.removeEventListener('change', restart);
    };
  }, []);
  return <canvas aria-hidden ref={ref} width={512} height={120} className="pointer-events-none absolute inset-0 h-full w-full" />;
}

export function CompactSignal(props: ComponentProps<typeof MiniWaveform> & { playing: boolean }) {
  const view = useView();
  const eq = view === 'Equalizer';
  const Icon = eq ? AudioLines : ChartNoAxesColumn;
  const label = eq ? 'Show waveform' : 'Show equalizer';
  const { playing, ...wave } = props;
  return <>
    <MiniWaveform {...wave} overlay={eq && playing ? <Equalizer /> : null} />
    <button type="button" aria-label={label} title={label} onClick={() => select(eq ? 'Overview' : 'Equalizer')}
      className="grid size-10 shrink-0 place-items-center rounded-full text-white/75 hover:bg-white/10 focus-visible:ring-2">
      <Icon size={17} />
    </button>
  </>;
}

type SignalProps = ComponentProps<typeof BandScrubber>;

function time(seconds: number) {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function SignalView(props: SignalProps) {
  const view = useView();
  const { progress, durationSeconds, isPlaying, canSeek } = props;
  return <>
    <GlassTabs label="Signal display" className="mb-2 flex" options={views} value={view} onChange={select}
      render={name => {
        const Icon = icons[name];
        return <><Icon size={14} aria-hidden />{name}</>;
      }} />
    {view === 'Detail' ? <BandScrubber {...props} /> : (
      <div className="rounded-xl bg-[#101115] px-2 pt-2">
        <MiniWaveform isActive={canSeek} label={props.label} trackId={props.trackId}
          peaksUrl={props.peaksUrl} progress={progress} onSeek={props.onSeek}
          durationSeconds={durationSeconds} height={96}
          overlay={view === 'Equalizer' && isPlaying ? <Equalizer /> : null} />
        <div className="flex justify-between py-1 font-mono text-[11px] text-white/70">
          <span>{time(progress * durationSeconds)}</span>
          <span>−{time((1 - progress) * durationSeconds)}</span>
        </div>
      </div>
    )}
  </>;
}
