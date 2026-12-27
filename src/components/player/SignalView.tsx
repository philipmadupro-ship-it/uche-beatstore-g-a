'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { resolveAnalysisUrl } from '@/hooks/useSpectralPeaks';
import { BandScrubber } from '@/components/visuals/BandScrubber';

// A three-minute stereo WAV is already over 30 MB. Keep the Studio decode bounded.
const MAX_BYTES = 64 * 1024 * 1024;

export function SignalView({ src, bpm, height, scrubber }: {
  scrubber: React.ComponentProps<typeof BandScrubber>;
  src?: string | null;
  bpm?: number | null;
  height: number;
}) {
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
  const { progress } = scrubber;
  const position = useRef({ progress, reduced });
  useEffect(() => { position.current = { progress, reduced }; }, [progress, reduced]);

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
      el?.removeAttribute('data-rendered');
      const url = scrubber.publicAnalysisUrl ?? (src && resolveAnalysisUrl(src));
      if (!url || !ctx) return fail();
      message('Analysing audio…');
      const response = await fetch(url, { signal, cache: 'force-cache' });
      if (!response.ok || Number(response.headers.get('content-length')) > MAX_BYTES) return fail();
      const bytes = await response.arrayBuffer();
      if (signal.aborted || bytes.byteLength > MAX_BYTES) return fail();
      const audio = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(bytes);
      if (signal.aborted || audio.duration > 480) return fail();
      // A store preview may be much shorter than the catalogue track.
      const duration = audio.duration;
      const L = audio.getChannelData(0);
      const R = audio.numberOfChannels > 1 ? audio.getChannelData(1) : L;
      const engine = new Worker('/addons/u2c-studio/player-meter.js', { type: 'module' });
      let busy = false;
      let interval = 0;
      let spectrumSize = '';
      engine.onerror = () => { clearInterval(interval); fail(); };
      worker.current = engine;
      engine.postMessage({ L, R, sr: audio.sampleRate, beat: 60 / Math.max(50, bpm || 120) },
        L === R ? [L.buffer] : [L.buffer, R.buffer]);
      engine.onmessage = ({ data }: MessageEvent<{ bitmap: ImageBitmap; waveform: ImageBitmap }>) => {
        if (!signal.aborted) {
          // Keep the spectrum still under reduced motion, while retaining
          // position updates for the seekable waveform below it.
          const size = data.bitmap.width + 'x' + data.bitmap.height;
          if (!position.current.reduced || size !== spectrumSize) {
            ctx.clearRect(0, 0, 960, 440);
            ctx.drawImage(data.bitmap, 0, 0, 960, 440);
            spectrumSize = size;
          }
          if (lower && waveCtx) {
            if (lower.width !== data.waveform.width || lower.height !== data.waveform.height) {
              lower.width = data.waveform.width;
              lower.height = data.waveform.height;
            }
            waveCtx.clearRect(0, 0, lower.width, lower.height);
            waveCtx.drawImage(data.waveform, 0, 0);
            lower.hidden = false;
          }
          el?.setAttribute('data-rendered', 'Spectrum');
        }
        data.bitmap.close();
        data.waveform.close();
        busy = false;
      };
      let last = '';
      interval = window.setInterval(() => {
        const { progress, reduced } = position.current;
        const time = progress * duration;
        if (busy || document.hidden || !el?.clientWidth) return;
        const height = Math.round(960 * el.clientHeight / el.clientWidth);
        const wide = el.clientWidth >= 480;
        const frame = String(wide) + ':' + height + ':' + Math.floor(time * (reduced ? 1 : 30));
        if (frame === last) return;
        busy = true;
        last = frame;
        engine.postMessage({ time, height, wide });
      }, 33);
      signal.addEventListener('abort', () => clearInterval(interval));
    }
    void prepare().catch(fail);
    return () => {
      controller.abort();
      worker.current?.terminate();
      worker.current = null;
    };
  }, [src, bpm, scrubber.publicAnalysisUrl]);

  return <div className="min-w-0">
    <canvas ref={canvas} width={960} height={440} style={{ height }} aria-label="Spectrum"
      data-testid="audio-visual-canvas" className="mt-2 w-full rounded-xl bg-black/40" />
    <BandScrubber {...scrubber} className="mt-2 grayscale" height={waveHeight}
      visibleSeconds={4 * 60 / Math.max(50, bpm || 120)}
      overlay={<canvas hidden ref={wave} width={984} height={280} aria-hidden
        data-testid="studio-waveform" className="pointer-events-none absolute inset-0 h-full w-full bg-[#0b0b0d]" />} />
  </div>;
}
