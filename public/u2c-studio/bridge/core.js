/**
 * Pure logic of the U2C Studio add-on bridge. The bridge (entry.ts) runs inside
 * the Studio page served at /u2c-studio/ and connects it to this store: it loads
 * the track's beat and cover into Studio, and offers to send an exported MP4 (and
 * its cue sheet) to the store. Nothing here touches the DOM, so it is tested.
 */
import { safeCoverUrl } from './render-jobs.js';
import { MAX_CUE_SHEET_BYTES, MAX_VISUALIZER_BYTES } from './rules.js';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** `?track=<uuid>`. Anything else is ignored: the bridge only ever talks to its own origin. */
export function parseBridgeParams(search) {
    const t = new URLSearchParams(search).get('track');
    return { trackId: t && UUID.test(t) ? t.toLowerCase() : null };
}
/** What a Studio export is, from the download's file name. */
export function classifyDownload(fileName) {
    const n = fileName.trim().toLowerCase();
    if (n.endsWith('.mp4'))
        return 'video';
    if (n.endsWith('.json') && /cue/.test(n))
        return 'cues';
    return 'other';
}
/** A cue sheet saved from Studio (`format: "u2c-cues"`), parsed and size-capped; else null. */
export function parseCueSheet(text) {
    if (text.length > MAX_CUE_SHEET_BYTES)
        return null;
    try {
        const v = JSON.parse(text);
        if (!v || typeof v !== 'object' || Array.isArray(v))
            return null;
        return v.format === 'u2c-cues' ? v : null;
    }
    catch {
        return null;
    }
}
/** The owner-gated audio route for a track's file (the WAV when there is one). No private reference reaches the DOM. */
export function trackAudioSrc(t) {
    const ref = t.wav_url || t.audio_url;
    return ref ? `/api/audio?src=${encodeURIComponent(ref)}` : null;
}
/** The cover to put in Studio's slot 0: an https URL or a path on the store (same filter as the render worker). */
export function trackCoverSrc(t) {
    return safeCoverUrl(t.cover_url);
}
/** "Night Shift.wav" from a title and the response type. */
export function audioFileName(title, mime) {
    const ext = /wav/i.test(mime) ? 'wav' : /mpeg|mp3/i.test(mime) ? 'mp3' : /flac/i.test(mime) ? 'flac' : /mp4|m4a|aac/i.test(mime) ? 'm4a' : /ogg/i.test(mime) ? 'ogg' : 'wav';
    const base = (title ?? '').replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'beat';
    return `${base}.${ext}`;
}
/** Can this captured export be sent? (Studio exports well under the cap; this only refuses the absurd.) */
export function checkSendable(video) {
    if (!video)
        return { ok: false, reason: 'Export an MP4 from Studio first.' };
    if (video.size <= 0)
        return { ok: false, reason: 'The export is empty.' };
    if (video.size > MAX_VISUALIZER_BYTES)
        return { ok: false, reason: `The export is over ${MAX_VISUALIZER_BYTES / 1024 / 1024} MB.` };
    return { ok: true };
}
/** The message the host page receives after a successful send. */
export const BRIDGE_MESSAGE = 'u2c-studio:uploaded';
/** The host accepts the message only from its own origin and only in this shape. */
export function readBridgeMessage(event, ownOrigin) {
    if (event.origin !== ownOrigin)
        return null;
    const d = event.data;
    if (!d || d.type !== BRIDGE_MESSAGE)
        return null;
    if (typeof d.trackId !== 'string' || !UUID.test(d.trackId))
        return null;
    if (typeof d.visualizerId !== 'string' || !UUID.test(d.visualizerId))
        return null;
    return { type: BRIDGE_MESSAGE, trackId: d.trackId, visualizerId: d.visualizerId };
}
