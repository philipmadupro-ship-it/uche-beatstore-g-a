// Studio and the live player share the same glass, labels and content bounds.
export function windowChrome({ c, L, S, LOOK, port, PL, V, WIN, contentOf, lab }) {
  const { text, UI, rgba } = L;
  const NO_LABEL = new Set(['logo', 'pendant', 'cover', 'hero', 'now']);
  const PAD = 20, LABEL_H = port ? 46 : 40;
  /** Content rect of window id for its rect r (also used by the camera framing and the API). */
  function contentRect(id, r) {
    const [x, y, w, h] = r, kind = contentOf(id), top = NO_LABEL.has(kind) ? PAD : LABEL_H;
    if (LOOK === 'scope') { const sr = screenRect(id, r); return [sr[0] + 10, sr[1] + 10, sr[2] - 20, sr[3] - 20]; }
    return [x + PAD, y + top, w - 2 * PAD, h - top - PAD];
  }
  const screenRect = (id, r) => { const [x, y, w, h] = r, top = NO_LABEL.has(contentOf(id)) ? 16 : LABEL_H - 4; return [x + 16, y + top, w - 32, h - top - 16]; };
  function lights(x, y, Sx, active) {
    // v16: stage colours (Nigredo = black buttons with an ink hairline; colour stages = hot / sig2 / sig1); the white stage / negative invert them naturally
    const col = V('chrome.lightsColor', true), r = port ? 8 : 7, gp = port ? 24 : 21, neg = false, P3 = Sx.grey ? ['#0a0a0a', '#0a0a0a', '#0a0a0a'] : [Sx.hot, Sx.sig2, Sx.sig1];
    P3.forEach((h, i) => { const cx = x + i * gp, cc = col ? h : rgba(Sx.ink, 0.35);
      c.beginPath(); c.arc(cx, y, r, 0, 2 * Math.PI); c.fillStyle = cc; c.globalAlpha = active || !col ? 1 : 0.85; c.fill(); c.globalAlpha = 1;
      c.strokeStyle = Sx.grey ? rgba(Sx.ink, 0.55) : 'rgba(0,0,0,0.25)'; c.lineWidth = 0.8; c.stroke();
      if (V('chrome.glyphs', true)) { const gcol = Sx.grey ? rgba(Sx.ink, 0.75) : 'rgba(0,0,0,0.55)', d = r * 0.45; c.strokeStyle = gcol; c.lineWidth = 1.3; c.beginPath();
        if (i === 0) { c.moveTo(cx - d, y - d); c.lineTo(cx + d, y + d); c.moveTo(cx + d, y - d); c.lineTo(cx - d, y + d); } else { c.moveTo(cx - d * 1.2, y); c.lineTo(cx + d * 1.2, y); if (i === 2) { c.moveTo(cx, y - d * 1.2); c.lineTo(cx, y + d * 1.2); } }
        c.stroke(); } });
    return 3 * gp + 4;
  }
  function label(id, x, y, w, Sx, active) {
    if (V('chrome.lights', LOOK === 'player') && contentOf(id) !== 'now') { const lw = lights(x + PAD + 8, y + (port ? 26 : 24), Sx, active); if (NO_LABEL.has(contentOf(id))) return; x += lw; }
    if (NO_LABEL.has(contentOf(id))) return;
    if (LOOK === 'player') { PL.icon(c, contentOf(id) === 'inserts' ? 'bars' : contentOf(id) === 'meta' ? 'meta' : 'bars', x + PAD + 10, y + (port ? 26 : 24), 22, rgba(Sx.ink, active ? 0.95 : 0.7), true); x += 30; }
    text(c, String(WIN(id)).toUpperCase(), x + PAD + 2, y + (port ? 26 : 24), { size: 18, fam: UI, w: 500, ls: 2.4, col: rgba(Sx.ink, active ? 0.95 : 0.52), maxW: w - 2 * PAD });
  }
  function chrome(id, r, n, t, Sx, active) {
    const [x, y, w, h] = r, rad = V('glass.radius', 22), lit = rgba(Sx.ink, 0.55);
    if (n < 3) {   // hairline build: top edge, then the full outline
      c.strokeStyle = lit; c.lineWidth = 1.2;
      if (n === 1) { c.beginPath(); c.moveTo(x + rad, y); c.lineTo(x + w - rad, y); c.stroke(); } else c.stroke(L.rr(x, y, w, h, rad));
      c.lineWidth = 1; return null;
    }
    // v12 depth (exe): the meter windows sit behind the hero: darker, calmer glass (lower edge light, softer shadow)
    const back = LOOK === 'exe' || LOOK === 'player' ? V('glass.back', 1) : 0;
    L.glass(c, x, y, w, h, Sx, { r: rad, tint: V('glass.tint', LOOK === 'scope' ? 0.5 : 0.36) + 0.2 * back, active: active && V('bracket.on', LOOK !== 'player'), edge: 1 - 0.4 * back, shadow: 1 - 0.25 * back });
    // v14 player: double bezel, the glass is the tray and an inner core sits 6 px in (concentric radius, top-lit hairline) = machined hardware
    if (LOOK === 'player' && V('glass.bezel', 1) > 0) { const bz = V('glass.bezel', 1), q = 6; c.save(); c.lineWidth = 1;
      c.strokeStyle = rgba(S.ink, 0.07 * bz); c.stroke(L.rr(x + q + 0.5, y + q + 0.5, w - 2 * q - 1, h - 2 * q - 1, Math.max(4, rad - q)));
      const g = c.createLinearGradient(0, y + q, 0, y + q + 40); g.addColorStop(0, rgba(S.ink, 0.10 * bz)); g.addColorStop(1, rgba(S.ink, 0));
      c.strokeStyle = g; c.beginPath(); c.moveTo(x + q + rad, y + q + 1.5); c.lineTo(x + w - q - rad, y + q + 1.5); c.stroke(); c.restore(); }
    if (LOOK === 'lab') { c.save(); c.clip(L.rr(x, y, w, h, rad)); lab.graphPaper(c, x, y, w, h, Sx, 10, 50, 0.45); c.restore(); }
    if (LOOK === 'scope') { const sr = screenRect(id, r); c.fillStyle = rgba(Sx.bg, 0.62); c.fill(L.rr(sr[0], sr[1], sr[2], sr[3], 12)); c.strokeStyle = rgba(Sx.ink, 0.12); c.stroke(L.rr(sr[0] + 0.5, sr[1] + 0.5, sr[2] - 1, sr[3] - 1, 12)); }
    if (n >= 5 || LOOK !== 'player') label(id, x, y, w, Sx, active);   // v17 (tip C): the label + buttons wait until the glass is mostly open
    return contentRect(id, r);
  }

  return { chrome, lights };
}
