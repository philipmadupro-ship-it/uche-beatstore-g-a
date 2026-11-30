import { describe, expect, it } from 'vitest';
import { BATCH_MAX_TRACKS, batchProgress, batchProgressLabel, batchSkipLabel, chunkBatch, planBatch } from './batch';
import { MAX_OPEN_JOBS_PER_USER } from '../visualizers/render-jobs';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('planBatch', () => {
  it('queues every owned beat with audio, in the order asked', () => {
    const p = planBatch([id(3), id(1), id(2)], [1, 2, 3].map((n) => ({ id: id(n), hasAudio: true })), []);
    expect(p.queue).toEqual([id(3), id(1), id(2)]);
    expect(p.skipped).toEqual([]);
  });

  it('names every beat it does not queue, with the reason', () => {
    const p = planBatch(
      [id(1), id(1), id(2), id(9), id(4)],
      [{ id: id(1), hasAudio: true }, { id: id(2), hasAudio: false }, { id: id(4), hasAudio: true }],
      [{ track_id: id(4) }, { track_id: id(4) }],
    );
    expect(p.queue).toEqual([id(1)]);
    expect(p.skipped).toEqual([
      { trackId: id(1), reason: 'duplicate' },
      { trackId: id(2), reason: 'no-audio' },
      { trackId: id(9), reason: 'not-found' },
      { trackId: id(4), reason: 'track-busy' },
    ]);
  });

  it('stops at the producer queue cap and reports the rest as queue-full', () => {
    const open = Array.from({ length: MAX_OPEN_JOBS_PER_USER - 2 }, (_, i) => ({ track_id: id(1000 + i) }));
    const p = planBatch([id(1), id(2), id(3)], [1, 2, 3].map((n) => ({ id: id(n), hasAudio: true })), open);
    expect(p.queue).toEqual([id(1), id(2)]);
    expect(p.skipped).toEqual([{ trackId: id(3), reason: 'queue-full' }]);
  });

  it('compares ids case-insensitively', () => {
    const p = planBatch([id(1).toUpperCase()], [{ id: id(1), hasAudio: true }], []);
    expect(p.queue).toEqual([id(1)]);
  });

  it('every reason has words', () => {
    for (const r of ['duplicate', 'not-found', 'no-audio', 'track-busy', 'queue-full'] as const) expect(batchSkipLabel(r).length).toBeGreaterThan(3);
  });
});

describe('progress', () => {
  it('counts done, failed, running and waiting', () => {
    const p = batchProgress([{ status: 'done' }, { status: 'done' }, { status: 'failed' }, { status: 'running' }, { status: 'queued' }, { status: 'canceled' }]);
    expect(p).toEqual({ total: 6, done: 2, failed: 2, running: 1, queued: 1, finished: false });
    expect(batchProgressLabel(p)).toBe('2 of 6 done · 1 rendering · 2 failed');
  });
  it('is finished when nothing is waiting', () => {
    expect(batchProgress([{ status: 'done' }, { status: 'failed' }]).finished).toBe(true);
    expect(batchProgressLabel(batchProgress([]))).toBe('Nothing queued');
  });
});

describe('chunkBatch', () => {
  it('splits a big selection into request-sized pieces, in order', () => {
    const ids = Array.from({ length: BATCH_MAX_TRACKS * 2 + 3 }, (_, i) => i);
    const c = chunkBatch(ids);
    expect(c.map((x) => x.length)).toEqual([BATCH_MAX_TRACKS, BATCH_MAX_TRACKS, 3]);
    expect(c.flat()).toEqual(ids);
  });
});
