import { describe, expect, it } from 'vitest';
import {
  MAX_SHARED_VIDEO_TRACKS,
  maxVideoSecondsFor,
  parseTrackIdList,
  pickSharedVideos,
  sharedVideoPath,
  verticalFirst,
  videoGrantSubject,
  type SharedVizRow,
} from './shared';

const A = '0b2a3c4d-1111-4222-8333-444455556666';
const B = '0b2a3c4d-1111-4222-8333-444455557777';
const row = (o: Partial<SharedVizRow> & { id: string }): SharedVizRow => ({
  track_id: A, user_id: 'owner', aspect: '9:16', length_s: '30.00', created_at: '2026-11-01T00:00:00Z', ...o,
});
const urlFor = (id: string, dl: boolean) => `/v/${id}${dl ? '?dl' : ''}`;
const base = { ownerId: 'owner', grantedTrackIds: [A, B], downloadableTrackIds: [] as string[], urlFor };

describe('parseTrackIdList', () => {
  it('keeps distinct lower-cased uuids and drops anything else', () => {
    expect(parseTrackIdList(`${A.toUpperCase()}, ${A},nope,${B}`)).toEqual([A, B]);
    expect(parseTrackIdList(null)).toEqual([]);
  });
  it('caps the list', () => {
    const ids = Array.from({ length: MAX_SHARED_VIDEO_TRACKS + 5 }, (_, i) => `0b2a3c4d-1111-4222-8333-${String(i).padStart(12, '0')}`);
    expect(parseTrackIdList(ids.join(','))).toHaveLength(MAX_SHARED_VIDEO_TRACKS);
  });
});

describe('pickSharedVideos', () => {
  it('shows videos the store switch never turned on, but only the owner\'s and only granted tracks', () => {
    const out = pickSharedVideos([
      row({ id: 'mine' }),
      row({ id: 'theirs', user_id: 'someone-else' }),
      row({ id: 'outside', track_id: '0b2a3c4d-1111-4222-8333-999999999999' }),
    ], base);
    expect(Object.keys(out)).toEqual([A]);
    expect(out[A].map((v) => v.id)).toEqual(['mine']);
  });
  it('newest per aspect, portrait first', () => {
    const out = pickSharedVideos([
      row({ id: 'wide-old', aspect: '16:9', created_at: '2026-01-01T00:00:00Z' }),
      row({ id: 'wide-new', aspect: '16:9', created_at: '2026-06-01T00:00:00Z' }),
      row({ id: 'tall' }),
    ], base);
    expect(out[A].map((v) => v.id)).toEqual(['tall', 'wide-new']);
  });
  it('adds a download link only for tracks the link lets the holder save', () => {
    const out = pickSharedVideos([row({ id: 'a' }), row({ id: 'b', track_id: B })], { ...base, downloadableTrackIds: [B] });
    expect(out[A][0]).toEqual({ id: 'a', aspect: '9:16', lengthSeconds: 30, src: '/v/a' });
    expect(out[B][0].downloadSrc).toBe('/v/b?dl');
  });
  it('a preview-only share shows no video longer than the preview', () => {
    const out = pickSharedVideos([row({ id: 'short', length_s: 60 }), row({ id: 'long', aspect: '16:9', length_s: '180' })], { ...base, maxLengthSeconds: maxVideoSecondsFor(false) });
    expect(out[A].map((v) => v.id)).toEqual(['short']);
    expect(maxVideoSecondsFor(true)).toBeNull();
  });
  it('carries no storage reference', () => {
    const out = pickSharedVideos([{ ...row({ id: 'x' }), video_url: 'r2://private/x.mp4' } as SharedVizRow], base);
    expect(JSON.stringify(out)).not.toContain('r2://');
  });
});

describe('paths and grants', () => {
  it('builds each surface\'s route', () => {
    expect(sharedVideoPath('share', 'tok', 'v1')).toBe('/api/share/tok/video/v1');
    expect(sharedVideoPath('portal', 'tok', 'v1')).toBe('/api/portal/tok/video/v1');
  });
  it('watching and saving are different grant subjects', () => {
    expect(videoGrantSubject('v1', false)).not.toBe(videoGrantSubject('v1', true));
  });
  it('verticalFirst prefers 9:16', () => {
    expect(verticalFirst([{ id: 'w', aspect: '16:9', lengthSeconds: 1, src: '' }, { id: 't', aspect: '9:16', lengthSeconds: 1, src: '' }])?.id).toBe('t');
    expect(verticalFirst([])).toBeNull();
  });
});
