// Host API v1: the small, stable surface for whatever frames or drives U2C Studio (the U2C Beatstore add-on today, a DAW
// plugin shell tomorrow). A host never reaches into Studio's DOM or internals; it uses this, and Studio keeps it working
// across refactors. Contract and rationale: HOST-API.md.
//
//   window.u2cHost = { version, loadBeat(file), setCover(blob), onExport(fn) }
//   window events:  'u2c:ready'  { version }                       Studio is up and has loaded its demo beat
//                   'u2c:export' { blob, name, kind }              every file Studio hands to the browser (see save.js)
//
// Installed AFTER the demo beat has loaded on purpose: Studio boots with a demo, and a host that loads the producer's
// beat first would have it replaced by the demo a moment later.
export const HOST_API_VERSION = 1;

export function installHostApi(app) {
  const A = app.actions;
  const asFile = (blob, name, type) => (typeof File !== 'undefined' && blob instanceof File ? blob : new File([blob], name, { type: type || blob.type || 'application/octet-stream' }));
  const api = {
    version: HOST_API_VERSION,
    /** Load a beat (File or Blob). Resolves true when it decoded, false when it could not be read. */
    async loadBeat(file, name = 'beat.wav') { return !!(await A.loadFile(asFile(file, name))); },
    /** Put an image in cover slot 0 (the beat's cover). */
    async setCover(blob, name = 'cover') { await app.media.setCover(0, blob, name); return true; },
    /** Subscribe to every export. fn({ blob, name, kind }); kind is 'video' | 'cues' | 'file'. Returns the unsubscribe. */
    onExport(fn) {
      const h = (e) => fn(e.detail);
      window.addEventListener('u2c:export', h);
      return () => window.removeEventListener('u2c:export', h);
    },
  };
  window.u2cHost = api;
  window.dispatchEvent(new CustomEvent('u2c:ready', { detail: { version: HOST_API_VERSION } }));
  return api;
}

/** What kind of file an export is, from its name. */
export function exportKind(name) {
  const n = String(name || '').toLowerCase();
  if (n.endsWith('.mp4') || n.endsWith('.webm') || n.endsWith('.mov')) return 'video';
  if (n.endsWith('.json') && n.includes('cue')) return 'cues';
  return 'file';
}
