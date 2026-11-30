import { describe, expect, it } from 'vitest';
import { checkQueueLimits, cleanRenderTitle, safeCoverUrl, toClaimedJob, toRenderJobView, type RenderJobRow } from './render-jobs';

const row: RenderJobRow = {
  id: 'j1', track_id: 't1', status: 'queued', aspect: '9:16', length_s: 30, look: 'exe', stage: 'nigredo', title: null,
  cue_sheet: { version: 1 }, attempts: 0, created_at: 'now', claimed_at: null, finished_at: null, error: null, visualizer_id: null,
};

describe('cleanRenderTitle', () => {
  it('makes one safe line', () => {
    expect(cleanRenderTitle('  Night\n\tShift  ')).toBe('Night Shift');
    expect(cleanRenderTitle('a\u0000b')).toBe('a b');
    expect(cleanRenderTitle('x'.repeat(200))).toHaveLength(80);
    expect(cleanRenderTitle('   ')).toBeNull();
    expect(cleanRenderTitle(null)).toBeNull();
  });
});

describe('checkQueueLimits', () => {
  it('caps open jobs per beat and per producer', () => {
    expect(checkQueueLimits(0, 0)).toEqual({ ok: true });
    expect(checkQueueLimits(1, 4)).toEqual({ ok: true });
    expect(checkQueueLimits(2, 2)).toEqual({ ok: false, error: 'track-busy' });
    expect(checkQueueLimits(0, 99)).toEqual({ ok: true });
    expect(checkQueueLimits(0, 100)).toEqual({ ok: false, error: 'user-busy' });
  });
});

describe('views', () => {
  it('the producer view carries no cue sheet and no owner', () => {
    const v = toRenderJobView({ ...row, user_id: 'secret-owner' } as RenderJobRow);
    expect(JSON.stringify(v)).not.toContain('secret-owner');
    expect(JSON.stringify(v)).not.toContain('cue');
    expect(v.lengthSeconds).toBe(30);
  });
  it('the worker gets the title (job, else track, else fallback), the cue sheet and an audio path of this job', () => {
    expect(toClaimedJob(row, 'Night Shift').title).toBe('Night Shift');
    expect(toClaimedJob({ ...row, title: 'Custom' }, 'Night Shift').title).toBe('Custom');
    expect(toClaimedJob(row, '').title).toBe('U2C');
    const c = toClaimedJob(row, 'x');
    expect(c.cueSheet).toEqual({ version: 1 });
    expect(c.audioPath).toBe('/api/render/jobs/j1/audio');
    expect(toClaimedJob({ ...row, cue_sheet: [1] }, 'x').cueSheet).toBeNull();
  });
});

describe('safeCoverUrl', () => {
  it('allows an https URL or a path on the store, nothing else', () => {
    expect(safeCoverUrl('https://cdn.example.com/covers/a.jpg')).toBe('https://cdn.example.com/covers/a.jpg');
    expect(safeCoverUrl('/api/covers/a.jpg')).toBe('/api/covers/a.jpg');
    for (const bad of ['http://x/a.jpg', 'r2://private/a.jpg', 'local://a.jpg', 'data:image/png;base64,AAAA', 'file:///etc/passwd',
      '//evil.example/a.jpg', 'https://user:pw@x.example/a.jpg', 'javascript:alert(1)', 'https://x.example/a b.jpg', '', null, undefined]) {
      expect(safeCoverUrl(bad as string | null)).toBeNull();
    }
    expect(safeCoverUrl('https://x.example/' + 'a'.repeat(3000))).toBeNull();
  });
  it('rides on the claimed job and is filtered there too', () => {
    expect(toClaimedJob(row, 't', 'https://cdn.example.com/c.jpg').coverUrl).toBe('https://cdn.example.com/c.jpg');
    expect(toClaimedJob(row, 't', 'r2://private/c.jpg').coverUrl).toBeNull();
    expect(toClaimedJob(row, 't').coverUrl).toBeNull();
  });
});
