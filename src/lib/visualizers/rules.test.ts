import { describe, expect, it } from 'vitest';
import {
  MAX_VISUALIZER_BYTES,
  jsonByteSize,
  matchesMp4Signature,
  validateVisualizerFile,
  visualizerDownloadName,
  visualizerNonceOfKey,
  visualizerObjectKey,
} from './rules';
import { toVisualizerView } from './view';

const TRACK = '0b2a3c4d-1111-4222-8333-444455556666';
const NONCE = 'abcdefghijklmnopqrstuvwx';

describe('visualizer keys', () => {
  it('mints a key inside the track folder and reads the nonce back', () => {
    const key = visualizerObjectKey(TRACK, NONCE);
    expect(key).toBe(`project-assets/visualizers/${TRACK}/${NONCE}.mp4`);
    expect(visualizerNonceOfKey(key, TRACK)).toBe(NONCE);
  });
  it('refuses a key of another track, another folder or a bad shape', () => {
    const key = visualizerObjectKey(TRACK, NONCE);
    expect(visualizerNonceOfKey(key, '9b2a3c4d-1111-4222-8333-444455556666')).toBeNull();
    expect(visualizerNonceOfKey(`project-assets/${TRACK}/${NONCE}.mp4`, TRACK)).toBeNull();
    expect(visualizerNonceOfKey(`project-assets/visualizers/${TRACK}/../x.mp4`, TRACK)).toBeNull();
    expect(visualizerNonceOfKey(`project-assets/visualizers/${TRACK}/${NONCE}.wav`, TRACK)).toBeNull();
  });
  it('never builds a key from a non-uuid track or a path-shaped nonce', () => {
    expect(() => visualizerObjectKey('../etc', NONCE)).toThrow();
    expect(() => visualizerObjectKey(TRACK, '../../escape-escape-escape')).toThrow();
    expect(() => visualizerObjectKey(TRACK, 'short')).toThrow();
  });
});

describe('matchesMp4Signature', () => {
  it('accepts an ftyp box', () => {
    const head = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    expect(matchesMp4Signature(head)).toBe(true);
  });
  it('refuses HTML, short and empty input', () => {
    expect(matchesMp4Signature(new TextEncoder().encode('<html><script>'))).toBe(false);
    expect(matchesMp4Signature(new Uint8Array([1, 2, 3]))).toBe(false);
    expect(matchesMp4Signature(null)).toBe(false);
  });
});

describe('validateVisualizerFile', () => {
  it('accepts a normal export', () => {
    expect(validateVisualizerFile({ size: 40 * 1024 * 1024, lengthS: 30 })).toEqual({ ok: true });
  });
  it('names each failure', () => {
    expect(validateVisualizerFile({ size: 0, lengthS: 30 })).toEqual({ ok: false, error: 'empty' });
    expect(validateVisualizerFile({ size: MAX_VISUALIZER_BYTES + 1, lengthS: 30 })).toEqual({ ok: false, error: 'too-large' });
    expect(validateVisualizerFile({ size: 10, lengthS: 601 })).toEqual({ ok: false, error: 'too-long' });
    expect(validateVisualizerFile({ size: 10, lengthS: NaN })).toEqual({ ok: false, error: 'bad-length' });
  });
});

describe('helpers', () => {
  it('measures JSON by bytes, not characters', () => {
    expect(jsonByteSize({ a: 'é' })).toBe(new TextEncoder().encode('{"a":"é"}').length);
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(jsonByteSize(loop)).toBe(Infinity);
  });
  it('builds a safe download name', () => {
    expect(visualizerDownloadName('A/B:C "x"', '9:16')).toBe('A B C x - 9x16.mp4');
    expect(visualizerDownloadName('', '16:9')).toBe('Visualizer - 16x9.mp4');
  });
});

describe('toVisualizerView', () => {
  it('never carries the storage reference', () => {
    const view = toVisualizerView({
      id: 'v1', track_id: TRACK, aspect: '9:16', length_s: '30.00', stage: 'nigredo', look: 'exe',
      size_bytes: '1234', cue_sheet: { a: 1 }, source: 'studio-web', is_public: false, created_at: 'now',
      // @ts-expect-error a stray column must not be copied through
      video_url: 'r2://private/secret.mp4',
    });
    expect(JSON.stringify(view)).not.toContain('r2://');
    expect(view.lengthSeconds).toBe(30);
    expect(view.sizeBytes).toBe(1234);
    expect(view.hasCueSheet).toBe(true);
    expect(view.videoPath).toBe(`/api/tracks/${TRACK}/visualizer/v1/video`);
  });
});
