import type { VisualizerAspect } from './rules';
import { MAX_VISUALIZER_SECONDS } from './rules';

/** Portrait (or square) video is a Reel; wider than tall is a YouTube cut. */
export function aspectFromSize(width: number, height: number): VisualizerAspect | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  return height >= width ? '9:16' : '16:9';
}

/** Round to the 2 decimals the column holds; null when it cannot be stored. */
export function storableLength(seconds: number): number | null {
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_VISUALIZER_SECONDS) return null;
  return Math.round(seconds * 100) / 100;
}

/** "0:30", "2:05" */
export function formatLength(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
