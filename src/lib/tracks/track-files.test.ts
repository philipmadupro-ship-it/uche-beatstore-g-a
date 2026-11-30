import { describe, expect, it } from 'vitest';
import { assetsOfTrackFiles, parseAssetId } from '@/lib/assets';
import { toTrackFileView, trackFileKeyOf, trackFileObjectKey, type TrackFileRow } from './track-files';

const T = '40000000-0000-4000-8000-0000000000a1';
const OTHER = '40000000-0000-4000-8000-0000000000b2';

describe('trackFileKeyOf', () => {
  it('accepts only an object of THIS song\'s folder in an allowed bucket', () => {
    expect(trackFileKeyOf(`r2://priv/track-files/${T}/abcdef12.flp`, T, ['priv'])).toBe(`track-files/${T}/abcdef12.flp`);
    expect(trackFileKeyOf(`r2://priv/track-files/${OTHER}/abcdef12.flp`, T, ['priv'])).toBeNull();
    expect(trackFileKeyOf(`r2://other/track-files/${T}/abcdef12.flp`, T, ['priv'])).toBeNull();
    expect(trackFileKeyOf(`r2://priv/project-assets/${T}/abcdef12.flp`, T, ['priv'])).toBeNull();
    expect(trackFileKeyOf(`r2://priv/tracks/${T}/master.wav`, T, ['priv'])).toBeNull();
    expect(trackFileKeyOf(`r2://priv/track-files/${T}/../x/abcdef12.flp`, T, ['priv'])).toBeNull();
    expect(trackFileKeyOf(`r2://priv/track-files/${T}/abcdef12.flp`, 'not-a-uuid', ['priv'])).toBeNull();
  });
  it('accepts a local reference of the same shape', () => {
    expect(trackFileKeyOf(`local://track-files/${T}/abcdef12.als`, T, ['priv'])).toBe(`track-files/${T}/abcdef12.als`);
  });
});

describe('trackFileObjectKey', () => {
  it('builds the folder key and refuses a bad id or extension', () => {
    expect(trackFileObjectKey(T, 'abcdef12', 'flp')).toBe(`track-files/${T}/abcdef12.flp`);
    expect(() => trackFileObjectKey('x', 'abcdef12', 'flp')).toThrow();
    expect(() => trackFileObjectKey(T, 'a/b', 'flp')).toThrow();
    expect(() => trackFileObjectKey(T, 'abcdef12', 'f.l')).toThrow();
  });
});

const row = (over: Partial<TrackFileRow> = {}): TrackFileRow => ({
  id: 'f1', track_id: T, label: 'Session', file_name: 'Night.flp', url: `r2://priv/track-files/${T}/abcdef12.flp`,
  project_asset_id: null, mime: 'application/octet-stream', size_bytes: '1234', position: 0, created_at: 'x', ...over,
});

describe('toTrackFileView', () => {
  it('never carries the stored reference and points at the owner-gated download', () => {
    const v = toTrackFileView(row());
    expect(JSON.stringify(v)).not.toMatch(/r2:\/\/|local:\/\/|"url"/);
    expect(v).toMatchObject({ linked: false, project: null, size_bytes: 1234, downloadUrl: `/api/tracks/${T}/files/f1/download` });
  });
  it('a link shows the project file\'s name, size and project', () => {
    const v = toTrackFileView(row({ url: null, project_asset_id: 'pa', file_name: 'old.flp' }), {
      id: 'pa', project_id: 'p1', label: 'Proj label', file_name: 'Real.flp', mime: null, size_bytes: 99, created_at: 'y', project_name: 'EP',
    });
    expect(v).toMatchObject({ linked: true, file_name: 'Real.flp', size_bytes: 99, project: { id: 'p1', name: 'EP' } });
  });
});

describe('assetsOfTrackFiles', () => {
  it('maps to a private, non-playable project asset with the DAW identity and no reference', () => {
    const [a] = assetsOfTrackFiles([toTrackFileView(row())]);
    expect(a).toMatchObject({
      id: `track:${T}:file:f1`, source: 'track_file', kind: 'project', ownerType: 'track', ownerId: T,
      location: 'private', playable: false, offline: 'unsupported', daw: { app: 'fl_studio' },
      openUrl: `/api/tracks/${T}/files/f1/download`,
    });
    expect(JSON.stringify(a)).not.toMatch(/r2:\/\/|local:\/\//);
  });
  it('the Studio cannot open it', () => {
    expect(parseAssetId(`track:${T}:file:f1`)).toBeNull();
  });
});
