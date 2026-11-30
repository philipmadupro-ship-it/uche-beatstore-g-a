/**
 * Platform adapters for the publish driver (publish-run.ts). One per
 * platform; YouTube is the only one today. A TikTok or Instagram adapter
 * implements the same `PlatformAdapter` and is returned by `publishDeps`.
 */
import type { PlatformAdapter } from './publish-run';
import { putChunk, refreshAccessToken, startUpload, uploadStatus, watchUrl, type Fetch, type YouTubeConfig } from './youtube';

export function youtubeAdapter(cfg: YouTubeConfig, f: Fetch = fetch): PlatformAdapter {
  return {
    accessToken: (refresh) => refreshAccessToken(cfg, refresh, f),
    start: (token, meta, size) => startUpload(token, meta, size, f),
    status: (url, token, size) => uploadStatus(url, token, size, f),
    put: (url, token, chunk, start, size) => putChunk(url, token, chunk, start, size, f),
    url: watchUrl,
  };
}
