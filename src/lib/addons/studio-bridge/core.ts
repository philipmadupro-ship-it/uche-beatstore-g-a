/**
 * Pure logic of the U2C Studio add-on bridge. The bridge (entry.ts) runs inside
 * the Studio page served at /u2c-studio/ and connects it to this store: it loads
 * the track's beat and cover into Studio, and offers to send an exported MP4 (and
 * its cue sheet) to the store. Nothing here touches the DOM, so it is tested.
 */
import { safeCoverUrl } from '../../visualizers/render-jobs';
import { MAX_CUE_SHEET_BYTES, MAX_VISUALIZER_BYTES } from '../../visualizers/rules';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface BridgeParams {
  /** The store track to open, or null (Studio then works standalone). */
  trackId: string | null;
}

/** `?track=<uuid>`. Anything else is ignored: the bridge only ever talks to its own origin. */
export function parseBridgeParams(search: string): BridgeParams {
  const t = new URLSearchParams(search).get('track');
  return { trackId: t && UUID.test(t) ? t.toLowerCase() : null };
}

export type DownloadKind = 'video' | 'cues' | 'other';

/** What a Studio export is, from the download's file name. */
export function classifyDownload(fileName: string): DownloadKind {
  const n = fileName.trim().toLowerCase();
  if (n.endsWith('.mp4')) return 'video';
  if (n.endsWith('.json') && /cue/.test(n)) return 'cues';
  return 'other';
}

/** A cue sheet saved from Studio (`format: "u2c-cues"`), parsed and size-capped; else null. */
export function parseCueSheet(text: string): Record<string, unknown> | null {
  if (text.length > MAX_CUE_SHEET_BYTES) return null;
  try {
    const v = JSON.parse(text) as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    return (v as { format?: unknown }).format === 'u2c-cues' ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export interface BridgeTrack {
  title?: string | null;
  audio_url?: string | null;
  wav_url?: string | null;
  cover_url?: string | null;
}

/** The owner-gated audio route for a track's file (the WAV when there is one). No private reference reaches the DOM. */
export function trackAudioSrc(t: BridgeTrack): string | null {
  const ref = t.wav_url || t.audio_url;
  return ref ? `/api/audio?src=${encodeURIComponent(ref)}` : null;
}

/** The cover to put in Studio's slot 0: an https URL or a path on the store (same filter as the render worker). */
export function trackCoverSrc(t: BridgeTrack): string | null {
  return safeCoverUrl(t.cover_url);
}

/** "Night Shift.wav" from a title and the response type. */
export function audioFileName(title: string | null | undefined, mime: string): string {
  const ext = /wav/i.test(mime) ? 'wav' : /mpeg|mp3/i.test(mime) ? 'mp3' : /flac/i.test(mime) ? 'flac' : /mp4|m4a|aac/i.test(mime) ? 'm4a' : /ogg/i.test(mime) ? 'ogg' : 'wav';
  const base = (title ?? '').replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'beat';
  return `${base}.${ext}`;
}

export type SendCheck = { ok: true } | { ok: false; reason: string };

/** Can this captured export be sent? (Studio exports well under the cap; this only refuses the absurd.) */
export function checkSendable(video: { size: number; type?: string } | null): SendCheck {
  if (!video) return { ok: false, reason: 'Export an MP4 from Studio first.' };
  if (video.size <= 0) return { ok: false, reason: 'The export is empty.' };
  if (video.size > MAX_VISUALIZER_BYTES) return { ok: false, reason: `The export is over ${MAX_VISUALIZER_BYTES / 1024 / 1024} MB.` };
  return { ok: true };
}

/** The message the host page receives after a successful send. */
export const BRIDGE_MESSAGE = 'u2c-studio:uploaded' as const;
export interface BridgeUploadedMessage {
  type: typeof BRIDGE_MESSAGE;
  trackId: string;
  visualizerId: string;
}

/** The host accepts the message only from its own origin and only in this shape. */
export function readBridgeMessage(event: { origin: string; data: unknown }, ownOrigin: string): BridgeUploadedMessage | null {
  if (event.origin !== ownOrigin) return null;
  const d = event.data as Partial<BridgeUploadedMessage> | null;
  if (!d || d.type !== BRIDGE_MESSAGE) return null;
  if (typeof d.trackId !== 'string' || !UUID.test(d.trackId)) return null;
  if (typeof d.visualizerId !== 'string' || !UUID.test(d.visualizerId)) return null;
  return { type: BRIDGE_MESSAGE, trackId: d.trackId, visualizerId: d.visualizerId };
}
