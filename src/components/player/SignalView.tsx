'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { GlassTabs } from '@/components/ui/GlassTabs';

const modes = ['Spectrum', 'Equalizer', 'Levels', 'Imager', 'Waveform'] as const;
type Mode = typeof modes[number];
const key = 'u2c-player-module';

export function SignalView({ src, bpm, time, height }: {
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
  const worker = useRef<Worker | null>(null);
  const reduced = useReducedMotion();
  const position = useRef({ mode, time, reduced });
  useEffect(() => { position.current = { mode, time, reduced }; }, [mode, time, reduced]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const controller = new AbortController();
    const { signal } = controller;
    function message(text: string) {
      if (!ctx || signal.aborted) return;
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
      engine.onmessage = ({ data }: MessageEvent<ImageBitmap>) => {
        if (!signal.aborted && busy === position.current.mode) {
          ctx.clearRect(0, 0, 960, 440);
          ctx.drawImage(data, 0, 0);
          el?.setAttribute('data-rendered', busy);
        }
        data.close();
        busy = null;
      };
      let last = '';
      interval = window.setInterval(() => {
        const { time, mode, reduced } = position.current;
        const frame = mode + Math.floor(time * (reduced ? 1 : 30));
        if (busy || document.hidden || frame === last) return;
        busy = mode;
        last = frame;
        engine.postMessage({ time, mode: mode === 'Equalizer' ? 'eq' : mode === 'Waveform' ? 'session' : mode.toLowerCase() });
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
      }} render={name => <span className="text-[10px] sm:text-xs">{name === 'Equalizer' ? <><span aria-hidden>EQ</span><span className="sr-only">Equalizer</span></> : name}</span>} />
  </div>;
}
