'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { StudioMark } from '@/components/ui/StudioMark';
import { BandScrubber } from '@/components/visuals/BandScrubber';
import { GlassTabs } from '@/components/ui/GlassTabs';

const modes = ['Spectrum', 'Imager'] as const;
type Mode = typeof modes[number];
const key = 'u2c-player-module';

export function SignalView({ src, bpm, time, height, scrubber }: {
  scrubber: React.ComponentProps<typeof BandScrubber>;
  src?: string | null;
  bpm?: number | null;
  time: number;
  height: number;
}) {
  const [mode, setMode] = useState<Mode>(() => {
    try {
      const saved = localStorage.getItem(key);
      return modes.find(item => item === saved) ?? 'Spectrum';
    } catch { return 'Spectrum'; }
  });
  const canvas = useRef<HTMLCanvasElement>(null);
  const wave = useRef<HTMLCanvasElement>(null);
  const [waveHeight, setWaveHeight] = useState(94);
  useEffect(() => {
    const panel = canvas.current;
    if (!panel) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      // Preserve the Studio Player session proportions even in a narrow desktop drawer.
      setWaveHeight(Math.round(width * (width >= 480 ? 200 / 1192 : 280 / 984)));
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);
  const worker = useRef<Worker | null>(null);
  const reduced = useReducedMotion();
  const position = useRef({ mode, time, reduced });
  useEffect(() => { position.current = { mode, time, reduced }; }, [mode, time, reduced]);

  useEffect(() => {
    const el = canvas.current;
    const lower = wave.current;
    const waveCtx = lower?.getContext('2d');
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const controller = new AbortController();
    const { signal } = controller;
    function message(text: string) {
      if (!ctx || signal.aborted) return;
      if (lower) lower.hidden = true;
      ctx.clearRect(0, 0, 960, 440);
      ctx.fillStyle = '#aaa';
      ctx.font = '32px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(text, 480, 225);
    }
    const fail = () => {
      if (signal.aborted) return;
      worker.current?.terminate();
      worker.current = null;
      message('Meter unavailable');
    };
    async function prepare() {
      if (!src || !ctx) return fail();
      el?.removeAttribute('data-rendered');
      message('Analysing audio…');
      const response = await fetch(src, { signal, cache: 'force-cache' });
      if (!response.ok || Number(response.headers.get('content-length')) > 24000000) return fail();
      const bytes = await response.arrayBuffer();
      if (signal.aborted || bytes.byteLength > 24000000) return fail();
      const audio = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(bytes);
      if (signal.aborted || audio.duration > 480) return fail();
      const L = audio.getChannelData(0).slice();
      const R = audio.numberOfChannels > 1 ? audio.getChannelData(1).slice() : L;
      const engine = new Worker('/addons/u2c-studio/player-meter.js', { type: 'module' });
      let busy: Mode | null = null;
      let interval = 0;
      engine.onerror = () => { clearInterval(interval); fail(); };
      worker.current = engine;
      engine.postMessage({ L, R, sr: audio.sampleRate, beat: 60 / Math.max(50, bpm || 120) },
        L === R ? [L.buffer] : [L.buffer, R.buffer]);
      engine.onmessage = ({ data }: MessageEvent<{ bitmap: ImageBitmap; waveform: ImageBitmap }>) => {
        if (!signal.aborted && busy === position.current.mode) {
          ctx.clearRect(0, 0, 960, 440);
          ctx.drawImage(data.bitmap, 0, 0, 960, 440);
          if (lower && waveCtx) {
            if (lower.width !== data.waveform.width || lower.height !== data.waveform.height) {
              lower.width = data.waveform.width;
              lower.height = data.waveform.height;
            }
            waveCtx.clearRect(0, 0, lower.width, lower.height);
            waveCtx.drawImage(data.waveform, 0, 0);
            lower.hidden = false;
          }
          el?.setAttribute('data-rendered', busy);
        }
        data.bitmap.close();
        data.waveform.close();
        busy = null;
      };
      let last = '';
      interval = window.setInterval(() => {
        const { time, mode, reduced } = position.current;
        if (busy || document.hidden || !el?.clientWidth) return;
        const height = Math.round(960 * el.clientHeight / el.clientWidth);
        const wide = el.clientWidth >= 480;
        const frame = mode + ':' + wide + ':' + height + ':' + Math.floor(time * (reduced ? 1 : 30));
        if (frame === last) return;
        busy = mode;
        last = frame;
        engine.postMessage({ time, height, wide, mode: mode.toLowerCase() });
      }, 33);
      signal.addEventListener('abort', () => clearInterval(interval));
    }
    void prepare().catch(fail);
    return () => {
      controller.abort();
      worker.current?.terminate();
      worker.current = null;
    };
  }, [src, bpm]);

  return <div className="min-w-0">
    <canvas ref={canvas} width={960} height={440} style={{ height }} aria-label={mode}
      data-testid="audio-visual-canvas" className="my-2 w-full rounded-xl bg-black/40" />
    <GlassTabs label="Studio module" className="flex" options={modes} value={mode}
      onChange={next => {
        setMode(next);
        try { localStorage.setItem(key, next); } catch { /* Session only. */ }
      }} render={name => <><StudioMark name={name === 'Spectrum' ? 'waves' : 'orb'} size={24} />{name}</>} />
    <BandScrubber {...scrubber} className="mt-2" height={waveHeight}
      visibleSeconds={4 * 60 / Math.max(50, bpm || 120)}
      overlay={<canvas hidden ref={wave} width={984} height={280} aria-hidden
        data-testid="studio-waveform" className="pointer-events-none absolute inset-0 h-full w-full bg-[#0b0b0d]" />} />
  </div>;
}
