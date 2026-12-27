'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Loader2 } from '@/lib/ui/silverline';
import { drawTransport } from '../../../public/addons/u2c-studio/src/v8/transport.js';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const phone = () => window.matchMedia('(max-width: 639px)');
function subscribePhone(update: () => void) {
  const media = phone();
  media.addEventListener('change', update);
  return () => media.removeEventListener('change', update);
}

interface Props {
  time: number;
  bpm?: number | null;
  playing: boolean;
  canPlay: boolean;
  buffering?: boolean;
  title?: string;
  onPrev: () => void;
  onPlay: () => void;
  onNext: () => void;
  shuffle?: boolean;
  repeat?: string;
  toggleShuffle?: () => void;
  cycleRepeat?: () => void;
}

// The film draws the controls. Native buttons above it handle touch, keyboard and screen readers.
export function StudioTransport({ time, bpm, playing, canPlay, buffering, title,
  onPrev, onPlay, onNext, shuffle, repeat, toggleShuffle, cycleRepeat }: Props) {
  const mobile = useSyncExternalStore(subscribePhone, () => phone().matches, () => false);
  const compact = !toggleShuffle;
  const reduced = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const width = compact ? 162 : 380;
  const height = compact ? 54 : 64;
  const repeating = repeat === 'all' || repeat === 'one';
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const pulse = playing && !reduced && bpm ? Math.exp(-(time % (60 / bpm)) / 0.16) : 0;
    drawTransport(ctx, '#f2f2f2', width / 2, height / 2, compact, pulse, playing, shuffle, repeating, mobile ? 0.67 : 0.82);
  }, [width, height, compact, mobile, time, bpm, playing, reduced, shuffle, repeating]);

  const target = 'relative grid h-full flex-1 place-items-center rounded-md transition-colors hover:bg-white/5 active:bg-white/10 aria-pressed:bg-white/10 focus-visible:outline focus-visible:outline-white';
  return <div className={compact ? 'relative flex h-11 w-[132px] shrink-0' : 'relative mx-auto my-1 flex h-[52px] w-full max-w-[320px]'}>
    <canvas aria-hidden ref={canvas} width={width * 2} height={height * 2}
      className="pointer-events-none absolute inset-0 size-full object-contain" />
    {toggleShuffle && <button className={target} onClick={toggleShuffle} aria-pressed={shuffle}
      aria-label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'} />}
    <button className={target} onClick={onPrev} aria-label="Previous track" />
    <button className={target} disabled={!canPlay} title={title} aria-label={playing ? 'Pause' : 'Play'}
      data-playing={playing} onClick={onPlay}>
      {buffering && <Loader2 className="animate-spin rounded-full bg-neutral-900" size={20} />}
    </button>
    <button className={target} onClick={onNext} aria-label="Next track" />
    {cycleRepeat && <button className={target} onClick={cycleRepeat} aria-pressed={repeating}
      aria-label={repeat === 'off' ? 'Turn repeat all on' : repeat === 'all' ? 'Switch to repeat one' : 'Turn repeat off'}>
      {repeat === 'one' && <span className="absolute right-2 top-1 text-[9px]">1</span>}
    </button>}
  </div>;
}
