/**
 * U2C Studio add-on bridge: runs INSIDE the Studio page (served at /addons/u2c-studio/,
 * same origin as the store, so the producer's session cookie applies).
 *
 * It never edits Studio's code. It uses what Studio already exposes:
 *   - the hidden file inputs `#file` (the beat) and `#coverFile` (slot 0);
 *   - Studio's own export, which hands a file to the browser as an
 *     `<a download>` click: the bridge watches those clicks, keeps the MP4 and
 *     the cue sheet, and offers "Send to store". The normal download still happens.
 *
 * Source of truth for the upload is lib/visualizers/client-upload (the same
 * three calls the dashboard page and the render worker use).
 */
import { sendVisualizer, VisualizerUploadError } from '../../visualizers/client-upload';
import { aspectFromSize, formatLength, storableLength } from '../../visualizers/detect';
import type { VisualizerAspect } from '../../visualizers/rules';
import { outputMessage, readyMessage } from '../protocol';
import {
  audioFileName, checkSendable, classifyDownload, parseBridgeParams, parseCueSheet, trackAudioSrc, trackCoverSrc,
  type BridgeTrack,
} from './core';

/** Studio's host API (BEATMAKING-VISUALS web-app/HOST-API.md, v1). Absent in older Studio builds: the bridge then falls back to Studio's DOM. */
interface StudioHost {
  version: number;
  loadBeat(file: Blob, name?: string): Promise<boolean>;
  setCover(blob: Blob, name?: string): Promise<boolean>;
  onExport(fn: (e: { blob: Blob; name: string; kind: 'video' | 'cues' | 'file' }) => void): () => void;
}
const hostApi = (): StudioHost | null => ((window as unknown as { u2cHost?: StudioHost }).u2cHost ?? null);

/** Resolves with the host API once Studio has announced it, or null if this Studio build has none (after `ms`). */
function whenHostReady(ms: number): Promise<StudioHost | null> {
  const now = hostApi();
  if (now) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = (h: StudioHost | null) => { window.removeEventListener('u2c:ready', onReady); clearTimeout(timer); resolve(h); };
    const onReady = () => done(hostApi());
    const timer = setTimeout(() => done(hostApi()), ms);
    window.addEventListener('u2c:ready', onReady, { once: true });
  });
}

/** This add-on's id in the manifest (src/lib/addons/manifests/u2c-studio.json). */
const ADDON_ID = 'u2c-studio';

interface Captured { blob: Blob; name: string; aspect: VisualizerAspect; length: number | null }

const state: { trackId: string | null; video: Captured | null; cues: Record<string, unknown> | null; busy: boolean; open: boolean; last: string } = {
  trackId: null, video: null, cues: null, busy: false, open: false, last: '',
};

const CSS = `
#u2c-store-bridge{position:fixed;right:16px;bottom:56px;z-index:2147483000;width:300px;max-width:calc(100vw - 32px);font:12px/1.45 ui-sans-serif,system-ui,sans-serif;color:rgba(255,255,255,.8);background:#0D0D0A;border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:12px 14px;box-shadow:0 12px 40px rgba(0,0,0,.5)}
#u2c-store-bridge.chip{width:auto;padding:0;border-radius:999px}
#u2c-store-bridge.chip button{border:0;border-radius:999px;background:transparent;padding:6px 12px;color:rgba(255,255,255,.6)}
#u2c-store-bridge h4{margin:0 0 6px;font:10px ui-monospace,monospace;letter-spacing:.2em;text-transform:uppercase;color:rgba(255,255,255,.4);font-weight:400}
#u2c-store-bridge p{margin:0 0 8px;color:rgba(255,255,255,.6)}
#u2c-store-bridge .ok{color:#6DC6A4}
#u2c-store-bridge button,#u2c-store-bridge a.btn{display:inline-block;cursor:pointer;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.06);color:rgba(255,255,255,.85);border-radius:8px;padding:6px 12px;font:inherit;text-decoration:none}
#u2c-store-bridge button:hover,#u2c-store-bridge a.btn:hover{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2)}
#u2c-store-bridge button[disabled]{opacity:.4;cursor:default}
`;

let panel: HTMLElement;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, text?: string) => {
  const e = document.createElement(tag);
  Object.assign(e, props);
  if (text !== undefined) e.textContent = text;
  return e;
};

/** Collapsed to a one-line chip unless there is something to act on, so it never covers Studio's own controls. */
function render(opts: { status?: string; ok?: boolean; viewHref?: string; open?: boolean } = {}) {
  if (opts.status) state.last = opts.status;
  if (opts.open !== undefined) state.open = opts.open;
  const v = state.video;
  const needsAction = !!v || state.busy;
  const expanded = state.open || needsAction;
  panel.className = expanded ? '' : 'chip';

  if (!expanded) {
    const chip = el('button', { type: 'button', title: 'U2C Beatstore' }, `Beatstore · ${state.last || (state.trackId ? 'ready' : 'not linked to a beat')}`);
    chip.addEventListener('click', () => render({ open: true }));
    panel.replaceChildren(chip);
    return;
  }

  panel.replaceChildren(el('h4', {}, 'U2C Beatstore'));
  if (state.last) panel.append(el('p', { className: opts.ok ? 'ok' : '' }, state.last));
  if (!state.trackId) {
    panel.append(el('p', {}, 'Open Studio from a beat in your library to send finished videos to the store.'));
  } else if (!v) {
    panel.append(el('p', {}, 'Export an MP4 from the Export tab, then send it to the store from here.'));
  } else {
    panel.append(el('p', {}, `${v.name} · ${(v.blob.size / 1024 / 1024).toFixed(1)} MB · ${v.length === null ? '?' : formatLength(v.length)} · ${v.aspect}${state.cues ? ' · with your cue sheet' : ''}`));
    const send = el('button', { type: 'button', disabled: state.busy }, state.busy ? 'Sending…' : 'Send to store');
    send.addEventListener('click', () => void sendCaptured());
    panel.append(send);
  }
  if (opts.viewHref) panel.append(document.createTextNode(' '), el('a', { className: 'btn', href: opts.viewHref, target: '_top' }, 'View'));
  if (!needsAction) {
    const close = el('button', { type: 'button' }, 'Hide');
    close.addEventListener('click', () => render({ open: false }));
    panel.append(document.createTextNode(' '), close);
  }
}

async function readSize(blob: Blob): Promise<{ aspect: VisualizerAspect; length: number | null }> {
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise((resolve) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => resolve({ aspect: aspectFromSize(v.videoWidth, v.videoHeight) ?? '9:16', length: storableLength(v.duration) });
      v.onerror = () => resolve({ aspect: '9:16', length: null });
      v.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

/** An export arrived (from the host API, or from the legacy download click): keep the MP4 / the cue sheet. */
async function capture(blob: Blob, name: string, kind: 'video' | 'cues' | 'file') {
  if (kind === 'file') return;
  if (kind === 'cues') { state.cues = parseCueSheet(await blob.text()); render({ status: state.cues ? 'Cue sheet kept for the next send.' : undefined }); return; }
  const dims = await readSize(blob);
  state.video = { blob, name, ...dims };
  render({ status: 'Export captured.', ok: true });
}

/** Legacy path (Studio without the host API): Studio hands every export to the browser as an <a download> click. Watch, never block. */
function watchDownloads() {
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[download]') as HTMLAnchorElement | null;
    if (!a || !a.href.startsWith('blob:')) return;
    const name = a.getAttribute('download') ?? '';
    const kind = classifyDownload(name);
    if (kind === 'other') return;
    // Studio revokes the object URL after a minute; read it now.
    fetch(a.href).then((r) => r.blob()).then((blob) => capture(blob, name, kind === 'video' ? 'video' : 'cues')).catch(() => undefined);
  }, true);
}

async function sendCaptured() {
  const v = state.video;
  if (!state.trackId || !v || state.busy) return;
  const check = checkSendable({ size: v.blob.size });
  if (!check.ok) { render({ status: check.reason }); return; }
  if (v.length === null) { render({ status: 'The video length could not be read, or it is over 10 minutes.' }); return; }
  state.busy = true;
  render({ status: 'Sending…' });
  try {
    const sent = await sendVisualizer({
      trackId: state.trackId, file: v.blob, aspect: v.aspect, lengthSeconds: v.length,
      source: 'studio-web', cueSheet: state.cues,
    });
    state.busy = false;
    state.video = null;
    render({ status: 'Sent to the store.', ok: true, viewHref: `/visualizer/${state.trackId}`, open: true });
    if (window.parent !== window) window.parent.postMessage(outputMessage(ADDON_ID, 'visualizer', state.trackId, sent.id), window.location.origin);
  } catch (err) {
    state.busy = false;
    render({ status: err instanceof VisualizerUploadError || err instanceof Error ? err.message : 'Could not send the video.' });
  }
}

function setInputFile(selector: string, file: File): boolean {
  const input = document.querySelector<HTMLInputElement>(selector);
  if (!input) return false;
  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

async function loadTrackIntoStudio(trackId: string, host: StudioHost | null) {
  render({ status: 'Loading your beat…' });
  const res = await fetch(`/api/tracks/${trackId}`, { cache: 'no-store' });
  if (!res.ok) { render({ status: 'That beat could not be opened.', open: true }); return; }
  const track = (await res.json()) as BridgeTrack;
  const audio = trackAudioSrc(track);
  if (!audio) { render({ status: 'This beat has no audio to load.' }); return; }
  const a = await fetch(audio);
  if (!a.ok) { render({ status: 'The beat\'s audio could not be fetched.' }); return; }
  const blob = await a.blob();
  const fileName = audioFileName(track.title, blob.type);
  const loaded = host
    ? await host.loadBeat(blob, fileName)
    : setInputFile('#file', new File([blob], fileName, { type: blob.type || 'audio/wav' }));
  if (!loaded) { render({ status: host ? 'Studio could not read that audio.' : 'Studio is not ready yet. Reload the page.' }); return; }

  // The cover is optional: Studio keeps its own if this fails.
  const cover = trackCoverSrc(track);
  if (cover) {
    try {
      const c = await fetch(cover);
      if (c.ok) {
        const cb = await c.blob();
        if (cb.type.startsWith('image/')) { if (host) await host.setCover(cb, 'cover'); else setInputFile('#coverFile', new File([cb], 'cover', { type: cb.type })); }
      }
    } catch { /* keep Studio's cover */ }
  }
  render({ status: `Loaded “${track.title ?? 'your beat'}” from your library.`, ok: true });
}

async function boot() {
  state.trackId = parseBridgeParams(window.location.search).trackId;
  document.head.append(el('style', {}, CSS));
  panel = el('div', { id: 'u2c-store-bridge' });
  document.body.append(panel);
  render();
  if (window.parent !== window) window.parent.postMessage(readyMessage(ADDON_ID), window.location.origin);

  // Studio with the host API tells us when it is ready (and has finished its own demo beat); an older build
  // does not, so after a short wait we fall back to its DOM and a fixed delay.
  const host = await whenHostReady(window.document.readyState === 'complete' ? 4000 : 6000);
  if (host) host.onExport((e) => void capture(e.blob, e.name, e.kind));
  else watchDownloads();
  if (state.trackId) {
    const go = () => void loadTrackIntoStudio(state.trackId as string, host).catch(() => render({ status: 'Could not load the beat.' }));
    if (host || document.readyState === 'complete') setTimeout(go, host ? 0 : 800);
    else window.addEventListener('load', () => setTimeout(go, 800), { once: true });
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => void boot(), { once: true }); else void boot();
