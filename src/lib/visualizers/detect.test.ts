import { describe, expect, it } from 'vitest';
import { aspectFromSize, formatLength, storableLength } from './detect';

describe('visualizer detection', () => {
  it('maps size to an aspect', () => {
    expect(aspectFromSize(1080, 1920)).toBe('9:16');
    expect(aspectFromSize(1920, 1080)).toBe('16:9');
    expect(aspectFromSize(1080, 1080)).toBe('9:16');
    expect(aspectFromSize(0, 10)).toBeNull();
    expect(aspectFromSize(NaN, 10)).toBeNull();
  });
  it('rounds a length and refuses what the column cannot hold', () => {
    expect(storableLength(30.004)).toBe(30);
    expect(storableLength(0)).toBeNull();
    expect(storableLength(Infinity)).toBeNull();
    expect(storableLength(601)).toBeNull();
  });
  it('formats m:ss', () => {
    expect(formatLength(30)).toBe('0:30');
    expect(formatLength(125.4)).toBe('2:05');
  });
});
