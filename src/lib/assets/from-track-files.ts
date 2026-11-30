import { assetContentKey } from './content-key';
import type { Asset } from './types';
import type { TrackFileView } from '@/lib/tracks/track-files';
import { dawOf } from '@/lib/projects/daw';

/**
 * A song-level project file (AUDIO-02b, migration 211) as an Asset. The input
 * is `TrackFileView`, which has no stored reference, so none can get in here.
 * Always a `project` kind (a DAW session, or a zip that may hold one), private,
 * not playable and not savable offline. `openUrl` is the owner-gated download.
 * `parseAssetId` deliberately does not accept this id: the Studio cannot open a
 * session.
 */
export function assetsOfTrackFiles(views: readonly TrackFileView[]): Asset[] {
  return views.map((v): Asset => {
    const daw = dawOf(v.file_name);
    return {
      id: `track:${v.track_id}:file:${v.id}`,
      source: 'track_file',
      kind: 'project',
      ownerType: 'track',
      ownerId: v.track_id,
      label: v.label,
      fileName: v.file_name,
      mime: v.mime,
      sizeBytes: v.size_bytes,
      location: 'private',
      contentKey: assetContentKey(`${v.file_name}|${v.size_bytes ?? ''}|${v.created_at}`),
      playable: false,
      openUrl: v.downloadUrl,
      offline: 'unsupported',
      ...(daw ? { daw: { app: daw.app, label: daw.label } } : {}),
    };
  });
}
