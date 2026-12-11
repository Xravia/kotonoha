/* Kotohana — the places she talks with you in.
   Each scene is painted in code (nothing borrowed): far, middle and near layers on their own canvases, blurred by
   depth like a camera's focus, shifted a little as the pointer moves, with a live layer behind her (petals, rain,
   fireworks, fireflies, snow) and one in front of her. Each scene also carries its light, so whoever stands in it —
   her 3D model or her 2D art — is lit to match, and the ambience and music that suit it.
   The game's own backdrops are here too, as they are, so she can stand over whichever one the learner chose.
   API: KScene.mount(stage); KScene.set(id); KScene.list(); KScene.thumb(id, canvas); KScene.on(fn) for events
   ('scene', 'flash'); KScene.current. */
(function () {
  'use strict';

  /* ---------- small painting tools ---------- */
  const RNG = seed => { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
  const lg = (c, x0, y0, x1, y1, st) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [o, k] of st) g.addColorStop(o, k); return g; };
  const rg = (c, x, y, r0, r1, st) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); for (const [o, k] of st) g.addColorStop(o, k); return g; };
  const ell = (c, x, y, rx, ry, fill, rot) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); };
  const rect = (c, x, y, w, h, fill) => { c.fillStyle = fill; c.fillRect(x, y, w, h); };
  function ridge(c, w, h, y0, amp, rnd, fill, rough) {
    const k = [rnd() * 6, rnd() * 6, rnd() * 6], f = [1.3 + rnd(), 3.1 + rnd() * 2, 7 + rnd() * 4];
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w + 4; x += 4) {
      const u = x / w;
      const y = y0 - amp * (0.55 * Math.sin(u * f[0] * Math.PI + k[0]) + 0.3 * Math.sin(u * f[1] * Math.PI + k[1]) + (rough || 0.15) * Math.sin(u * f[2] * Math.PI + k[2]));
      c.lineTo(x, y);
    }
    c.lineTo(w, h); c.closePath(); c.fillStyle = fill; c.fill();
  }
  function cloud(c, x, y, s, rnd, light, shade) {
    const n = 7 + Math.floor(rnd() * 5), pts = [];
    for (let i = 0; i < n; i++) { const a = (i / (n - 1)) - 0.5; pts.push([x + a * s * 2.2 + (rnd() - 0.5) * s * 0.3, y - Math.cos(a * Math.PI) * s * (0.35 + rnd() * 0.35), s * (0.35 + rnd() * 0.3)]); }
    for (const [px, py, r] of pts) ell(c, px, py + r * 0.18, r, r * 0.92, shade);
    for (const [px, py, r] of pts) ell(c, px - r * 0.08, py, r * 0.94, r * 0.86, light);
    ell(c, x, y + s * 0.1, s * 1.15, s * 0.28, light);
  }
  function petalPath(c, s) { c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.7, s * 0.6, 0, s); c.bezierCurveTo(-s * 0.7, s * 0.6, -s * 0.9, -s * 0.6, 0, -s); c.closePath(); }
  function blossom(c, x, y, s, col, core) {
    c.save(); c.translate(x, y);
    for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * Math.PI * 2 / 5); c.translate(0, -s * 0.55); petalPath(c, s * 0.5); c.fillStyle = col; c.fill(); c.restore(); }
    ell(c, 0, 0, s * 0.2, s * 0.2, core); c.restore();
  }
  function cluster(c, x, y, r, rnd, cols, n) {
    for (let i = 0; i < (n || 40); i++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r; ell(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, r * (0.16 + rnd() * 0.14), r * (0.14 + rnd() * 0.12), cols[Math.floor(rnd() * cols.length)]); }
  }
  function branch(c, pts, w0, w1, col) {
    c.strokeStyle = col; c.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) { c.lineWidth = w0 + (w1 - w0) * (i / (pts.length - 1)); c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.stroke(); }
  }
  function planks(c, w, y0, h, rnd, top, bot, gap) {
    rect(c, 0, y0, w, h - y0, lg(c, 0, y0, 0, h, [[0, top], [1, bot]]));
    let y = y0; let k = 0;
    while (y < h) { const t = 6 + (y - y0) * 0.16; c.fillStyle = gap; c.fillRect(0, y, w, Math.max(1, t * 0.08)); y += t; k++; }
    c.globalAlpha = 0.08; for (let i = 0; i < 70; i++) { c.fillStyle = rnd() < 0.5 ? '#fff' : '#000'; c.fillRect(rnd() * w, y0 + rnd() * (h - y0), 20 + rnd() * 90, 1); } c.globalAlpha = 1;
    rect(c, 0, y0 - 2, w, 3, 'rgba(255,240,220,.35)');
  }
  function stoneLantern(c, x, y, s, body, shade, lit) {
    rect(c, x - s * 0.12, y - s * 0.9, s * 0.24, s * 0.9, body);
    rect(c, x - s * 0.3, y - s * 0.12, s * 0.6, s * 0.12, shade);
    rect(c, x - s * 0.26, y - s * 1.2, s * 0.52, s * 0.3, body);
    if (lit) { rect(c, x - s * 0.14, y - s * 1.16, s * 0.28, s * 0.2, lit); c.fillStyle = rg(c, x, y - s * 1.06, 0, s * 0.8, [[0, 'rgba(255,200,120,.45)'], [1, 'rgba(255,200,120,0)']]); c.fillRect(x - s, y - s * 2, s * 2, s * 2); }
    c.beginPath(); c.moveTo(x - s * 0.5, y - s * 1.2); c.quadraticCurveTo(x, y - s * 1.55, x + s * 0.5, y - s * 1.2); c.closePath(); c.fillStyle = shade; c.fill();
    ell(c, x, y - s * 1.5, s * 0.07, s * 0.07, shade);
  }
  function stars(c, w, h, n, rnd, maxY) { for (let i = 0; i < n; i++) { const r = rnd() < 0.08 ? 1.3 : 0.6 + rnd() * 0.5; c.globalAlpha = 0.4 + rnd() * 0.6; ell(c, rnd() * w, rnd() * h * maxY, r, r, '#fff'); } c.globalAlpha = 1; }
  function bokeh(c, x, y, r, col) { c.fillStyle = rg(c, x, y, r * 0.2, r, [[0, col], [0.75, col.replace(/[\d.]+\)$/, m => (parseFloat(m) * 0.7).toFixed(2) + ')')], [1, 'rgba(0,0,0,0)']]); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  function lantern(c, x, y, s, base, glow) {
    c.fillStyle = rg(c, x, y, 0, s * 2.4, [[0, glow], [1, 'rgba(255,170,80,0)']]); c.fillRect(x - s * 2.4, y - s * 2.4, s * 4.8, s * 4.8);
    ell(c, x, y, s * 0.62, s * 0.82, base);
    c.strokeStyle = 'rgba(80,20,10,.35)'; c.lineWidth = Math.max(0.6, s * 0.05);
    for (let i = -3; i <= 3; i++) { c.beginPath(); c.ellipse(x, y + i * s * 0.2, s * 0.62 * Math.sqrt(1 - Math.pow(i * 0.2 / 0.82, 2)), s * 0.05, 0, 0, Math.PI * 2); c.stroke(); }
    ell(c, x - s * 0.18, y - s * 0.2, s * 0.18, s * 0.34, 'rgba(255,240,210,.35)');
    rect(c, x - s * 0.32, y - s * 0.92, s * 0.64, s * 0.16, '#1b1410'); rect(c, x - s * 0.32, y + s * 0.78, s * 0.64, s * 0.14, '#1b1410');
  }
  function shoji(c, x, y, w, h, frame, paper, glow) {
    rect(c, x, y, w, h, paper);
    if (glow) { c.fillStyle = glow; c.fillRect(x, y, w, h); }
    c.fillStyle = frame; const cols = Math.max(3, Math.round(w / 34)), rows = Math.max(4, Math.round(h / 44));
    for (let i = 0; i <= cols; i++) c.fillRect(x + i * w / cols - 1, y, 2, h);
    for (let j = 0; j <= rows; j++) c.fillRect(x, y + j * h / rows - 1, w, 2);
    c.fillRect(x - 3, y - 3, w + 6, 5); c.fillRect(x - 3, y + h - 2, w + 6, 6); c.fillRect(x - 3, y, 5, h); c.fillRect(x + w - 2, y, 5, h);
  }

  /* ---------- the scenes ---------- */
  // light: key colour & strength, fill colour & strength, ambient, rim (colour, strength) for her outline, and the 2D grade
  /* ---------- the city: Shibuya by day or night, its crowds and its crossing ---------- */
  function cityFar(c, w, h, r, night) {
    rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h * 0.72, night ? [[0, '#0d1330'], [0.6, '#2b2552'], [1, '#5d3b66']] : [[0, '#78b0e6'], [0.62, '#c3def4'], [1, '#f4e8dc']]));
    if (night) stars(c, w, h, 24, r, 0.28); else for (let i = 0; i < 3; i++) cloud(c, w * (0.15 + i * 0.34 + r() * 0.05), h * (0.07 + r() * 0.08), w * 0.075, r, 'rgba(255,255,255,.92)', 'rgba(208,224,240,.9)');
    const cols = ['#ff5a8a', '#4fd2ff', '#ffd24f', '#9b7bff', '#5cf0a8', '#ff8a4f'];
    for (let i = 0; i < 10; i++) {
      const bw = w * (0.11 + r() * 0.1), bh = h * (0.3 + r() * 0.38), x = (i / 10) * w * 1.08 - w * 0.05 + r() * w * 0.02, y = h * 0.73 - bh;
      rect(c, x, y, bw, bh, night ? 'rgb(' + (24 + i * 2) + ',' + (28 + i * 2) + ',52)' : 'rgb(' + ((150 + r() * 30) | 0) + ',' + ((160 + r() * 30) | 0) + ',' + ((182 + r() * 25) | 0) + ')');
      for (let k = 0; k < 46; k++) if (r() < (night ? 0.55 : 0.4)) rect(c, x + bw * (0.06 + r() * 0.82), y + bh * (0.04 + r() * 0.9), bw * 0.07, bh * 0.02, night ? 'rgba(255,224,170,' + (0.35 + r() * 0.55).toFixed(2) + ')' : 'rgba(228,240,252,.75)');
      if (r() < 0.6) {
        const sw = bw * 0.8, sh = bh * (0.12 + r() * 0.08), sx = x + bw * 0.1, sy = y + bh * (0.08 + r() * 0.3), a = cols[Math.floor(r() * cols.length)], b = cols[Math.floor(r() * cols.length)];
        if (night) { c.fillStyle = rg(c, sx + sw / 2, sy + sh / 2, 0, sw * 0.9, [[0, a + '77'], [1, a + '00']]); c.fillRect(sx - sw * 0.6, sy - sh * 1.5, sw * 2.2, sh * 4); }
        rect(c, sx, sy, sw, sh, lg(c, sx, sy, sx + sw, sy + sh, [[0, a], [1, b]]));
        c.globalAlpha = night ? 0.9 : 0.7; for (let q = 0; q < 3; q++) rect(c, sx + sw * (0.08 + r() * 0.5), sy + sh * (0.22 + q * 0.22), sw * (0.15 + r() * 0.3), sh * 0.1, 'rgba(255,255,255,.7)'); c.globalAlpha = 1;
      }
    }
    if (night) { const bc = ['rgba(255,120,170,.5)', 'rgba(120,220,255,.45)', 'rgba(255,220,120,.5)']; for (let i = 0; i < 28; i++) bokeh(c, r() * w, h * (0.5 + r() * 0.24), w * (0.015 + r() * 0.04), bc[Math.floor(r() * bc.length)]); }
  }
  function crowd(c, w, h, r, night, n) {
    for (let i = 0; i < n; i++) {
      const x = r() * w, s = h * (0.03 + r() * 0.028), y = h * (0.74 + r() * 0.05), col = night ? 'rgba(18,18,38,.8)' : 'rgba(64,70,92,' + (0.45 + r() * 0.25).toFixed(2) + ')';
      ell(c, x, y - s * 1.25, s * 0.26, s * 0.3, col); c.fillStyle = col; c.beginPath(); c.moveTo(x - s * 0.34, y); c.lineTo(x - s * 0.28, y - s * 0.95); c.quadraticCurveTo(x, y - s * 1.08, x + s * 0.28, y - s * 0.95); c.lineTo(x + s * 0.34, y); c.closePath(); c.fill();
    }
  }
  function signal(c, w, h, night) {
    rect(c, w * 0.885, h * 0.42, w * 0.011, h * 0.33, night ? '#262a38' : '#4a4f5e'); rect(c, w * 0.866, h * 0.42, w * 0.05, h * 0.085, night ? '#161923' : '#2b2f3a');
    ell(c, w * 0.891, h * 0.443, w * 0.013, w * 0.013, '#6cf0c0'); ell(c, w * 0.891, h * 0.483, w * 0.013, w * 0.013, '#3a1f22');
    if (night) { c.fillStyle = rg(c, w * 0.891, h * 0.443, 0, w * 0.06, [[0, 'rgba(108,240,192,.5)'], [1, 'rgba(108,240,192,0)']]); c.fillRect(w * 0.83, h * 0.39, w * 0.12, h * 0.1); }
  }
  function cityFloor(c, w, h, night) {
    rect(c, 0, h * 0.73, w, h * 0.27, lg(c, 0, h * 0.73, 0, h, night ? [[0, '#2a2b3d'], [1, '#15161d']] : [[0, '#8e9199'], [1, '#62656e']]));
    c.fillStyle = night ? 'rgba(235,235,248,.5)' : 'rgba(250,250,250,.85)';
    for (let i = -7; i <= 7; i++) { const xt = w * 0.5 + i * w * 0.05, xb = w * 0.5 + i * w * 0.12; c.beginPath(); c.moveTo(xt - w * 0.013, h * 0.765); c.lineTo(xt + w * 0.013, h * 0.765); c.lineTo(xb + w * 0.032, h * 0.87); c.lineTo(xb - w * 0.032, h * 0.87); c.closePath(); c.fill(); }
    if (night) { c.fillStyle = lg(c, 0, h * 0.73, 0, h, [[0, 'rgba(255,90,140,.2)'], [0.5, 'rgba(90,200,255,.12)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, h * 0.73, w, h * 0.27); }
  }

  const SCENES = [
    { id: 'garden', jp: '春の庭', en: 'Spring garden', pts: 0, music: 'koto', amb: 'garden', floor: 0.86,
      light: { dir: [0.9, 1.6, 2], key: [1, 0.97, 0.92], ki: 0.95, fill: [0.86, 0.92, 1], fi: 0.34, amb: 0.27, rim: [1, 0.93, 0.95], ri: 0.35, art: 'brightness(1.02) saturate(1.03)', tint: 'rgba(255,236,240,.10)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h * 0.7, [[0, '#86b9e8'], [0.55, '#c9e2f6'], [1, '#f7eee8']]));
        c.fillStyle = rg(c, w * 0.84, h * 0.1, 0, w * 0.6, [[0, 'rgba(255,251,236,.85)'], [1, 'rgba(255,251,236,0)']]); c.fillRect(0, 0, w, h);
        for (let i = 0; i < 4; i++) cloud(c, w * (0.12 + i * 0.27 + r() * 0.08), h * (0.1 + r() * 0.18), w * (0.07 + r() * 0.05), r, 'rgba(255,255,255,.92)', 'rgba(205,222,240,.9)');
        ridge(c, w, h, h * 0.58, h * 0.05, r, '#a5bcd6', 0.2); ridge(c, w, h, h * 0.635, h * 0.035, r, '#93ad94', 0.3);
        for (let i = 0; i < 12; i++) cluster(c, w * (i / 11) + (r() - 0.5) * 30, h * (0.62 + r() * 0.05), w * (0.05 + r() * 0.04), r, ['#f6c8d8', '#f1b6ca', '#fbe3ec', '#eeaec4'], 26);
      },
      mid(c, w, h, r) {
        rect(c, 0, h * 0.665, w, h, lg(c, 0, h * 0.66, 0, h, [[0, '#b2cf94'], [1, '#7ea46b']]));
        c.fillStyle = '#e6dfd0'; c.beginPath(); c.ellipse(w * 0.5, h * 0.78, w * 0.48, h * 0.075, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(150,140,120,.35)'; c.lineWidth = 1.2; for (let k = 1; k < 6; k++) { c.beginPath(); c.ellipse(w * 0.5, h * 0.78, w * 0.48 * k / 6, h * 0.075 * k / 6, 0, 0, Math.PI * 2); c.stroke(); }
        for (const [x, s] of [[0.06, 1], [0.2, 0.8], [0.9, 1.1], [0.74, 0.75]]) { cluster(c, w * x, h * 0.7, w * 0.09 * s, r, ['#5c8a52', '#6e9c5f', '#4f7a47', '#82ad6c'], 34); }
        stoneLantern(c, w * 0.84, h * 0.74, h * 0.1, '#a8a49a', '#8a867c', null);
        branch(c, [[-w * 0.02, h * 0.72], [w * 0.03, h * 0.5], [w * 0.02, h * 0.3], [w * 0.08, h * 0.12]], w * 0.05, w * 0.02, '#5d4038');
        for (let i = 0; i < 9; i++) cluster(c, w * (0.02 + r() * 0.3), h * (0.04 + r() * 0.28), w * (0.07 + r() * 0.05), r, ['#f7cfdc', '#f0b5c9', '#fbe6ee', '#e9a3bb'], 30);
      },
      floor(c, w, h, r) {
        planks(c, w, h * 0.86, h, r, '#c08d5e', '#8e5f3b', 'rgba(60,35,20,.45)');
        rect(c, 0, 0, w * 0.035, h, lg(c, 0, 0, w * 0.035, 0, [[0, '#3c2a1f'], [1, '#5a3f2c']])); rect(c, w * 0.965, 0, w * 0.035, h, lg(c, w * 0.965, 0, w, 0, [[0, '#5a3f2c'], [1, '#3c2a1f']]));
      },
      front(c, w, h, r) {
        branch(c, [[-w * 0.05, h * 0.02], [w * 0.1, h * 0.06], [w * 0.22, h * 0.05], [w * 0.33, h * 0.1]], w * 0.03, w * 0.008, '#4a3029');
        branch(c, [[w * 0.12, h * 0.06], [w * 0.16, h * 0.13], [w * 0.2, h * 0.17]], w * 0.012, w * 0.005, '#4a3029');
        for (let i = 0; i < 16; i++) { const t = r(); blossom(c, w * (0.02 + t * 0.32), h * (0.03 + r() * 0.12), w * (0.018 + r() * 0.014), r() < 0.5 ? '#f9d4e0' : '#f3bccf', '#d66d8e'); }
        for (let i = 0; i < 6; i++) blossom(c, w * (0.86 + r() * 0.16), h * (0.01 + r() * 0.06), w * (0.016 + r() * 0.01), '#f6cad9', '#d66d8e');
      },
      fx: { petals: 30, front: 9, rays: true }
    },
    { id: 'room', jp: '和室', en: 'Tatami room', pts: 0, music: 'koto', amb: 'room', floor: 0.74,
      light: { dir: [-1.3, 1.2, 1.6], key: [1, 0.9, 0.78], ki: 0.9, fill: [0.98, 0.86, 0.74], fi: 0.3, amb: 0.3, rim: [1, 0.85, 0.65], ri: 0.4, art: 'brightness(1) saturate(1.04) sepia(.06)', tint: 'rgba(255,214,160,.10)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h, [[0, '#e8dcc3'], [1, '#d6c6a6']]));
        rect(c, 0, h * 0.1, w, h * 0.05, '#5a3e2b');
        shoji(c, w * 0.02, h * 0.16, w * 0.6, h * 0.58, '#4a3324', '#f3ead6', rg(c, w * 0.25, h * 0.42, 0, w * 0.5, [[0, 'rgba(255,250,232,.9)'], [1, 'rgba(255,250,232,0)']]));
        rect(c, w * 0.64, h * 0.14, w * 0.04, h * 0.62, lg(c, w * 0.64, 0, w * 0.68, 0, [[0, '#6b4a33'], [1, '#4a3324']]));
        rect(c, w * 0.68, h * 0.16, w * 0.32, h * 0.58, lg(c, 0, h * 0.16, 0, h * 0.74, [[0, '#cfc1a3'], [1, '#bba985']]));
        rect(c, w * 0.75, h * 0.2, w * 0.17, h * 0.4, '#7a5a3a'); rect(c, w * 0.765, h * 0.235, w * 0.14, h * 0.33, '#efe6d2');
        c.strokeStyle = 'rgba(30,25,20,.82)'; c.lineCap = 'round';
        for (let i = 0; i < 26; i++) { const a = -0.3 + i / 25 * Math.PI * 1.75; c.lineWidth = w * (0.012 - i * 0.00035); c.beginPath(); c.arc(w * 0.835, h * 0.38, w * 0.045, a, a + 0.09); c.stroke(); }
        rect(c, w * 0.68, h * 0.72, w * 0.32, h * 0.03, '#5a3e2b');
        ell(c, w * 0.86, h * 0.69, w * 0.025, h * 0.035, '#3b4a52'); branch(c, [[w * 0.86, h * 0.66], [w * 0.84, h * 0.58], [w * 0.8, h * 0.53]], 2.2, 1.2, '#3a2a20'); cluster(c, w * 0.81, h * 0.54, w * 0.02, r, ['#d94f5c', '#f08a8f', '#c33a4a'], 10);
      },
      floor(c, w, h, r) {
        const y0 = h * 0.74; rect(c, 0, y0, w, h - y0, lg(c, 0, y0, 0, h, [[0, '#cdbf86'], [1, '#b2a465']]));
        c.strokeStyle = 'rgba(110,100,50,.25)'; c.lineWidth = 1; for (let y = y0 + 3; y < h; y += 3 + (y - y0) * 0.02) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        c.fillStyle = '#2f3a2b'; const vx = w * 0.5, vy = h * 0.42;
        for (const u of [-0.9, -0.2, 0.45, 1.1]) { c.beginPath(); const xa = vx + (u * w - vx) * ((y0 - vy) / (h - vy)); c.moveTo(xa - 1.5, y0); c.lineTo(xa + 1.5, y0); c.lineTo(u * w + 6, h); c.lineTo(u * w - 6, h); c.closePath(); c.fill(); }
        rect(c, 0, h * 0.86, w, h * 0.012, '#2f3a2b');
      },
      front(c, w, h, r) { rect(c, w * 0.95, 0, w * 0.05, h, lg(c, w * 0.95, 0, w, 0, [[0, '#4a3324'], [1, '#2e2016']])); rect(c, 0, 0, w, h * 0.035, '#3a2819'); },
      fx: { motes: 46, beam: true }
    },
    { id: 'summer', jp: '夏の縁側', en: 'Summer veranda', pts: 80, music: 'koto', amb: 'summer', floor: 0.86,
      light: { dir: [0.6, 2, 1.8], key: [1, 1, 0.95], ki: 1.05, fill: [0.82, 0.9, 1], fi: 0.4, amb: 0.3, rim: [1, 1, 0.92], ri: 0.45, art: 'brightness(1.05) saturate(1.08) contrast(1.02)', tint: 'rgba(255,250,220,.08)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h * 0.68, [[0, '#2b74cf'], [0.5, '#6fb0ea'], [1, '#d5edff']]));
        cloud(c, w * 0.78, h * 0.33, w * 0.2, r, '#ffffff', '#c9d8ea'); cloud(c, w * 0.72, h * 0.2, w * 0.15, r, '#ffffff', '#d3e0ef'); cloud(c, w * 0.82, h * 0.1, w * 0.1, r, '#ffffff', '#dbe6f2');
        cloud(c, w * 0.16, h * 0.3, w * 0.09, r, '#ffffff', '#cfdced');
        ridge(c, w, h, h * 0.62, h * 0.05, r, '#5d8db3', 0.25); ridge(c, w, h, h * 0.66, h * 0.03, r, '#5e9468', 0.35);
      },
      mid(c, w, h, r) {
        rect(c, 0, h * 0.68, w, h, lg(c, 0, h * 0.68, 0, h, [[0, '#7fb35e'], [1, '#4e8a3f']]));
        for (let x = 0; x < w; x += w / 26) { rect(c, x, h * 0.58, w / 40, h * 0.16, lg(c, x, 0, x + w / 40, 0, [[0, '#c9b27a'], [1, '#a88f58']])); }
        rect(c, 0, h * 0.61, w, h * 0.012, '#8a6e3f'); rect(c, 0, h * 0.67, w, h * 0.012, '#8a6e3f');
        for (let i = 0; i < 11; i++) { const x = w * (0.04 + i * 0.093 + (r() - 0.5) * 0.03), y = h * (0.66 + r() * 0.05), s = w * (0.03 + r() * 0.012);
          rect(c, x - 1.5, y, 3, h * 0.2, '#3f7a35'); ell(c, x + s * 0.8, y + s * 1.6, s * 0.6, s * 0.25, '#4d8a3d', 0.5);
          for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; ell(c, x + Math.cos(a) * s * 0.78, y + Math.sin(a) * s * 0.78, s * 0.42, s * 0.16, '#f6c42f', a); }
          ell(c, x, y, s * 0.5, s * 0.5, '#6b4220'); }
        for (const [x, s] of [[0.0, 1.2], [0.97, 1.3]]) cluster(c, w * x, h * 0.66, w * 0.14 * s, r, ['#3f7d36', '#4e9142', '#2f6a2c', '#5ea24f'], 44);
      },
      floor(c, w, h, r) { planks(c, w, h * 0.86, h, r, '#c9975f', '#9a6a3d', 'rgba(70,40,20,.4)'); },
      front(c, w, h, r) {
        rect(c, 0, 0, w, h * 0.06, lg(c, 0, 0, 0, h * 0.06, [[0, '#2a1d14'], [1, '#4a3424']]));
        for (let x = 0; x < w; x += 5) rect(c, x, h * 0.06, 2, h * 0.035, 'rgba(160,130,80,.55)');
        rect(c, 0, h * 0.093, w, 2, 'rgba(90,70,40,.8)');
      },
      fx: { furin: [0.8, 0.095], dragonfly: true, glints: true }
    },
    { id: 'cafe', jp: '雨の喫茶店', en: 'Rainy café', pts: 220, music: 'lofi', amb: 'cafe', floor: 0.84,
      light: { dir: [1.3, 1.4, 1.3], key: [1, 0.86, 0.68], ki: 0.85, fill: [0.62, 0.72, 0.98], fi: 0.42, amb: 0.22, rim: [0.66, 0.78, 1], ri: 0.6, art: 'brightness(.96) saturate(.95) sepia(.1)', tint: 'rgba(255,190,120,.10)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h, [[0, '#26324d'], [0.6, '#3d4c6b'], [1, '#2a2f3d']]));
        for (let i = 0; i < 14; i++) { const bw = w * (0.06 + r() * 0.1), bh = h * (0.2 + r() * 0.4), x = r() * w, y = h * 0.75 - bh; rect(c, x, y, bw, bh, 'rgba(20,26,40,.85)'); for (let k = 0; k < 18; k++) if (r() < 0.55) rect(c, x + r() * (bw - 4), y + r() * (bh - 4), 3, 4, r() < 0.7 ? 'rgba(255,205,130,.8)' : 'rgba(180,220,255,.7)'); }
        const cols = ['rgba(255,170,90,.55)', 'rgba(255,90,90,.45)', 'rgba(120,220,220,.4)', 'rgba(255,240,210,.5)', 'rgba(255,120,180,.35)'];
        for (let i = 0; i < 34; i++) bokeh(c, r() * w, h * (0.35 + r() * 0.45), w * (0.02 + r() * 0.05), cols[Math.floor(r() * cols.length)]);
        rect(c, 0, h * 0.72, w, h * 0.28, lg(c, 0, h * 0.72, 0, h, [[0, 'rgba(40,50,70,.9)'], [1, 'rgba(20,24,34,.95)']]));
        for (let i = 0; i < 20; i++) rect(c, r() * w, h * (0.74 + r() * 0.2), w * 0.01, h * (0.02 + r() * 0.06), 'rgba(255,200,130,.25)');
      },
      mid(c, w, h, r) {
        c.save(); c.fillStyle = lg(c, 0, 0, 0, h, [[0, '#4b3428'], [1, '#3a281e']]);
        c.beginPath(); c.rect(0, 0, w, h); c.rect(w * 0.08, h * 0.07, w * 0.84, h * 0.66); c.fill('evenodd'); c.restore();
        c.strokeStyle = '#2e2018'; c.lineWidth = w * 0.022; c.strokeRect(w * 0.08, h * 0.07, w * 0.84, h * 0.66);
        c.lineWidth = w * 0.012; c.beginPath(); c.moveTo(w * 0.5, h * 0.07); c.lineTo(w * 0.5, h * 0.73); c.moveTo(w * 0.08, h * 0.33); c.lineTo(w * 0.92, h * 0.33); c.stroke();
        rect(c, w * 0.06, h * 0.73, w * 0.88, h * 0.025, '#2a1c14');
        c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(w * 0.08, h * 0.07, w * 0.84, h * 0.66);
        for (let i = 0; i < 7; i++) { const a = -1.9 + i * 0.32; c.save(); c.translate(w * 0.03, h * 0.86); c.rotate(a); ell(c, 0, -h * 0.12, w * 0.05, h * 0.11, i % 2 ? '#2f5a3a' : '#3a6b45'); c.restore(); }
        ell(c, w * 0.04, h * 0.88, w * 0.06, h * 0.04, '#6b4a35');
      },
      floor(c, w, h, r) {
        rect(c, 0, h * 0.84, w, h * 0.16, lg(c, 0, h * 0.84, 0, h, [[0, '#7a553c'], [1, '#4f3526']])); rect(c, 0, h * 0.84, w, 3, 'rgba(255,220,170,.35)');
        c.fillStyle = rg(c, w * 0.88, h * 0.1, 0, w * 0.55, [[0, 'rgba(255,190,110,.55)'], [1, 'rgba(255,190,110,0)']]); c.fillRect(0, 0, w, h);
      },
      front(c, w, h, r) {
        branch(c, [[w * 0.88, 0], [w * 0.88, h * 0.07]], 1.5, 1.5, '#1e1510');
        c.beginPath(); c.moveTo(w * 0.8, h * 0.13); c.quadraticCurveTo(w * 0.88, h * 0.055, w * 0.96, h * 0.13); c.closePath(); c.fillStyle = lg(c, 0, h * 0.06, 0, h * 0.13, [[0, '#a07a3c'], [1, '#6b4f24']]); c.fill();
        ell(c, w * 0.88, h * 0.13, w * 0.08, h * 0.012, 'rgba(255,215,150,.95)');
        const x = w * 0.9, y = h * 0.93; ell(c, x, y + h * 0.02, w * 0.075, h * 0.012, '#e9e2d6'); c.fillStyle = '#f3eee6'; c.beginPath(); c.moveTo(x - w * 0.045, y - h * 0.04); c.lineTo(x + w * 0.045, y - h * 0.04); c.lineTo(x + w * 0.035, y + h * 0.015); c.lineTo(x - w * 0.035, y + h * 0.015); c.closePath(); c.fill();
        ell(c, x, y - h * 0.04, w * 0.045, h * 0.008, '#5a3420');
      },
      fx: { rain: [0.08, 0.07, 0.92, 0.73], steam: [0.9, 0.88] }
    },
    { id: 'festival', jp: '夏祭りの夜', en: 'Festival night', pts: 450, music: 'lofi', amb: 'festival', floor: 0.84,
      light: { dir: [0, 2.2, 1.3], key: [1, 0.74, 0.5], ki: 0.8, fill: [0.55, 0.5, 0.92], fi: 0.36, amb: 0.18, rim: [1, 0.62, 0.42], ri: 0.6, art: 'brightness(.93) saturate(1.1)', tint: 'rgba(255,140,80,.12)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h * 0.7, [[0, '#060a24'], [0.6, '#1d1848'], [1, '#4a2747']]));
        stars(c, w, h, 90, r, 0.55);
        c.fillStyle = rg(c, w * 0.5, h * 0.7, 0, w * 0.8, [[0, 'rgba(255,140,70,.35)'], [1, 'rgba(255,140,70,0)']]); c.fillRect(0, 0, w, h);
        ridge(c, w, h, h * 0.64, h * 0.03, r, '#120f26', 0.3);
      },
      mid(c, w, h, r) {
        rect(c, 0, h * 0.68, w, h, lg(c, 0, h * 0.68, 0, h, [[0, '#2a1b24'], [1, '#160e14']]));
        for (let i = 0; i < 6; i++) { const x = w * (-0.05 + i * 0.2 + r() * 0.04), sw = w * 0.17, y = h * 0.6;
          rect(c, x, y + h * 0.04, sw, h * 0.12, '#24161a'); c.fillStyle = rg(c, x + sw / 2, y + h * 0.1, 0, sw * 0.8, [[0, 'rgba(255,170,90,.75)'], [1, 'rgba(255,170,90,0)']]); c.fillRect(x - sw * 0.3, y - h * 0.05, sw * 1.6, h * 0.25);
          c.fillStyle = i % 2 ? '#c8342c' : '#e0e0dc'; c.beginPath(); c.moveTo(x - 4, y + h * 0.045); c.lineTo(x + sw + 4, y + h * 0.045); c.lineTo(x + sw - 6, y); c.lineTo(x + 6, y); c.closePath(); c.fill();
          for (let k = 0; k < 4; k++) rect(c, x + 8 + k * (sw - 16) / 4, y + h * 0.05, (sw - 16) / 4 - 4, h * 0.04, k % 2 ? 'rgba(240,235,225,.85)' : 'rgba(30,40,90,.85)'); }
        for (let i = 0; i < 26; i++) { const x = r() * w, y = h * (0.74 + r() * 0.06), s = h * (0.03 + r() * 0.015); ell(c, x, y, s * 0.55, s * 0.6, '#0e0a10'); ell(c, x, y + s * 1.2, s * 0.8, s, '#0e0a10'); }
      },
      floor(c, w, h, r) { c.fillStyle = rg(c, w * 0.5, h * 0.95, 0, w * 0.7, [[0, 'rgba(255,150,80,.18)'], [1, 'rgba(255,150,80,0)']]); c.fillRect(0, h * 0.7, w, h * 0.3); },
      front(c, w, h, r) {},
      fx: { fireworks: true, lanterns: 2 }
    },
    { id: 'shrine', jp: '月夜の神社', en: 'Moonlit shrine', pts: 800, music: 'moon', amb: 'shrine', floor: 0.8,
      light: { dir: [1.1, 1.7, 1.2], key: [0.74, 0.82, 1], ki: 0.78, fill: [1, 0.76, 0.52], fi: 0.24, amb: 0.2, rim: [0.7, 0.82, 1], ri: 0.75, art: 'brightness(.86) saturate(.86) hue-rotate(-6deg)', tint: 'rgba(90,120,220,.14)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h * 0.75, [[0, '#030a1e'], [0.55, '#0d1f47'], [1, '#22406d']]));
        stars(c, w, h, 120, r, 0.6);
        const mx = w * 0.76, my = h * 0.15, mr = w * 0.075;
        c.fillStyle = rg(c, mx, my, mr * 0.9, mr * 5, [[0, 'rgba(220,230,255,.45)'], [1, 'rgba(220,230,255,0)']]); c.fillRect(0, 0, w, h * 0.7);
        ell(c, mx, my, mr, mr, rg(c, mx - mr * 0.3, my - mr * 0.3, 0, mr * 1.2, [[0, '#fffef5'], [1, '#e6e4d2']]));
        for (let i = 0; i < 5; i++) ell(c, mx + (r() - 0.5) * mr, my + (r() - 0.5) * mr, mr * (0.12 + r() * 0.12), mr * (0.1 + r() * 0.1), 'rgba(190,190,175,.35)');
      },
      mid(c, w, h, r) {
        for (const side of [0, 1]) for (let i = 0; i < 5; i++) { const x = side ? w * (0.82 + i * 0.05) : w * (0.18 - i * 0.05), tw = w * (0.09 + r() * 0.04), top = h * (0.02 + r() * 0.12);
          c.fillStyle = i % 2 ? '#081226' : '#0b1830'; c.beginPath(); c.moveTo(x, top); for (let k = 0; k <= 8; k++) { const yy = top + (h * 0.78 - top) * k / 8, ww = tw * (0.2 + 0.8 * k / 8); c.lineTo(x + ww * (k % 2 ? 0.75 : 1), yy); } for (let k = 8; k >= 0; k--) { const yy = top + (h * 0.78 - top) * k / 8, ww = tw * (0.2 + 0.8 * k / 8); c.lineTo(x - ww * (k % 2 ? 0.75 : 1), yy); } c.closePath(); c.fill(); }
        const tc = '#6e2620', hl = 'rgba(190,210,255,.35)';
        c.fillStyle = tc; c.beginPath(); c.moveTo(w * 0.12, h * 0.2); c.quadraticCurveTo(w * 0.5, h * 0.15, w * 0.88, h * 0.2); c.lineTo(w * 0.86, h * 0.235); c.quadraticCurveTo(w * 0.5, h * 0.19, w * 0.14, h * 0.235); c.closePath(); c.fill();
        rect(c, w * 0.2, h * 0.29, w * 0.6, h * 0.025, tc); rect(c, w * 0.47, h * 0.235, w * 0.06, h * 0.06, '#5a1e1a');
        for (const x of [0.27, 0.73]) { rect(c, w * x - w * 0.022, h * 0.22, w * 0.044, h * 0.58, lg(c, w * x - w * 0.022, 0, w * x + w * 0.022, 0, [[0, '#5e201b'], [0.3, '#7a2b23'], [1, '#4a1814']])); rect(c, w * x - w * 0.028, h * 0.76, w * 0.056, h * 0.04, '#1a1416'); rect(c, w * x + w * 0.012, h * 0.22, 2, h * 0.58, hl); }
        rect(c, w * 0.12, h * 0.2, w * 0.76, 1.5, hl);
        stoneLantern(c, w * 0.1, h * 0.8, h * 0.13, '#5c6372', '#454b58', 'rgba(255,196,120,.95)'); stoneLantern(c, w * 0.9, h * 0.8, h * 0.13, '#5c6372', '#454b58', 'rgba(255,196,120,.95)');
      },
      floor(c, w, h, r) {
        rect(c, 0, h * 0.78, w, h * 0.22, lg(c, 0, h * 0.78, 0, h, [[0, '#1d2740'], [1, '#121a2c']]));
        const vx = w * 0.5, vy = h * 0.5;
        c.fillStyle = '#2b3650'; c.beginPath(); c.moveTo(vx - w * 0.06, h * 0.78); c.lineTo(vx + w * 0.06, h * 0.78); c.lineTo(vx + w * 0.32, h); c.lineTo(vx - w * 0.32, h); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(10,14,26,.7)'; c.lineWidth = 1.2;
        for (let y = h * 0.79; y < h; y += 4 + (y - h * 0.78) * 0.18) { const k = (y - vy) / (h - vy), hw = w * 0.06 + (w * 0.26) * ((y - h * 0.78) / (h * 0.22)); c.beginPath(); c.moveTo(vx - hw, y); c.lineTo(vx + hw, y); c.stroke(); }
        c.fillStyle = rg(c, w * 0.6, h * 0.86, 0, w * 0.35, [[0, 'rgba(200,215,255,.16)'], [1, 'rgba(200,215,255,0)']]); c.fillRect(0, h * 0.78, w, h * 0.22);
      },
      front(c, w, h, r) {},
      fx: { fireflies: 22, clouds: true }
    },
    { id: 'onsen', jp: '雪見の湯', en: 'Snowy hot spring', pts: 1300, music: 'piano', amb: 'onsen', floor: 0.84,
      light: { dir: [-0.7, 1.5, 2], key: [1, 0.9, 0.84], ki: 0.82, fill: [0.74, 0.8, 1], fi: 0.42, amb: 0.3, rim: [0.85, 0.88, 1], ri: 0.5, art: 'brightness(.98) saturate(.94)', tint: 'rgba(200,180,230,.10)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h * 0.7, [[0, '#5d6399'], [0.55, '#b49cc2'], [1, '#f1cfc2']]));
        ridge(c, w, h, h * 0.5, h * 0.1, r, '#e9e6f2', 0.25); ridge(c, w, h, h * 0.52, h * 0.06, r, 'rgba(150,160,205,.55)', 0.4);
        for (let i = 0; i < 16; i++) { const x = r() * w, y = h * (0.6 + r() * 0.06), s = h * (0.07 + r() * 0.06);
          for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#23413b' : '#2b4c44'; c.beginPath(); c.moveTo(x, y - s + k * s * 0.25); c.lineTo(x + s * 0.4 * (1 + k * 0.25), y - s * 0.6 + k * s * 0.3); c.lineTo(x - s * 0.4 * (1 + k * 0.25), y - s * 0.6 + k * s * 0.3); c.closePath(); c.fill();
            ell(c, x, y - s * 0.62 + k * s * 0.3, s * 0.3 * (1 + k * 0.25), s * 0.05, 'rgba(245,245,255,.9)'); } }
      },
      mid(c, w, h, r) {
        rect(c, 0, h * 0.66, w, h, lg(c, 0, h * 0.66, 0, h, [[0, '#dfe0ee'], [1, '#c6c9df']]));
        ell(c, w * 0.5, h * 0.76, w * 0.52, h * 0.07, lg(c, 0, h * 0.7, 0, h * 0.83, [[0, '#5f9ea8'], [1, '#2f6c7a']]));
        c.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 12; i++) c.fillRect(w * (0.1 + r() * 0.8), h * (0.73 + r() * 0.06), w * (0.04 + r() * 0.08), 1.5);
        for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, x = w * 0.5 + Math.cos(a) * w * 0.52, y = h * 0.76 + Math.sin(a) * h * 0.075, s = w * (0.04 + r() * 0.03);
          if (y < h * 0.72) continue; ell(c, x, y, s, s * 0.65, '#6f7488'); ell(c, x, y - s * 0.4, s * 0.85, s * 0.3, '#f4f4fb'); }
        for (let x = 0; x < w * 0.25; x += w * 0.022) rect(c, x, h * 0.44, w * 0.016, h * 0.25, lg(c, x, 0, x + w * 0.016, 0, [[0, '#bfa56c'], [1, '#93783f']]));
        rect(c, 0, h * 0.44, w * 0.27, h * 0.012, 'rgba(250,250,255,.95)');
        stoneLantern(c, w * 0.86, h * 0.7, h * 0.12, '#77798a', '#5f6172', 'rgba(255,200,130,.95)');
      },
      floor(c, w, h, r) { rect(c, 0, h * 0.84, w, h * 0.16, lg(c, 0, h * 0.84, 0, h, [[0, '#cfd2e4'], [1, '#b9bdd6']])); for (let i = 0; i < 20; i++) ell(c, r() * w, h * (0.86 + r() * 0.13), w * (0.05 + r() * 0.04), h * 0.012, 'rgba(120,125,150,.35)'); },
      front(c, w, h, r) {},
      fx: { snow: 70, front: 18, steam: [0.5, 0.74] }
    },
    // learning places (added 3 Dec): a gym, a classroom and Tokyo streets; a painted picture in bg/ can replace any of them
    { id: 'gym', jp: 'ジム', en: 'Gym', pts: 0, music: 'gym', amb: 'gym', floor: 0.84,
      light: { dir: [1.1, 1.7, 1.6], key: [0.97, 0.99, 1], ki: 1.0, fill: [0.84, 0.92, 1], fi: 0.42, amb: 0.28, rim: [0.78, 0.9, 1], ri: 0.5, art: 'brightness(1.03) saturate(1.04)', tint: 'rgba(190,220,255,.08)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h, [[0, '#e3e9f2'], [1, '#c7d0dc']]));
        const t = h * 0.07, b = h * 0.6;
        for (let i = 0; i < 3; i++) {
          const x = w * (0.05 + i * 0.315), ww = w * 0.27;
          rect(c, x, t, ww, b - t, lg(c, 0, t, 0, b, [[0, '#7fb8ea'], [0.7, '#c4e1f7'], [1, '#e9f3fb']]));
          cloud(c, x + ww * (0.25 + r() * 0.45), t + (b - t) * (0.15 + r() * 0.2), ww * 0.16, r, 'rgba(255,255,255,.9)', 'rgba(215,228,242,.9)');
          for (let k = 0; k < 7; k++) { const bw = ww * (0.08 + r() * 0.16), bh = (b - t) * (0.12 + r() * 0.42), bx = x + r() * (ww - bw); rect(c, bx, b - bh, bw, bh, 'rgba(116,140,172,' + (0.35 + r() * 0.3).toFixed(2) + ')'); }
          c.strokeStyle = '#8d9aad'; c.lineWidth = w * 0.012; c.strokeRect(x, t, ww, b - t); c.lineWidth = w * 0.005; c.beginPath(); c.moveTo(x + ww / 2, t); c.lineTo(x + ww / 2, b); c.stroke();
        }
        rect(c, 0, b, w, h * 0.025, '#9aa6b6');
        c.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 5; i++) { const x0 = w * (0.1 + i * 0.2); c.beginPath(); c.moveTo(x0, t); c.lineTo(x0 + w * 0.08, t); c.lineTo(x0 - w * 0.05, b); c.lineTo(x0 - w * 0.13, b); c.closePath(); c.fill(); }
      },
      mid(c, w, h, r) {
        const y = h * 0.66;
        for (const yy of [y, y + h * 0.075]) { rect(c, w * 0.04, yy, w * 0.92, h * 0.014, '#3f4655'); for (let i = 0; i < 10; i++) { const x = w * (0.07 + i * 0.09), s = w * (0.017 + (i % 4) * 0.003), cy = yy - s * 0.7; rect(c, x + s * 0.6, cy - s * 0.2, w * 0.035, s * 0.4, '#9aa1ab'); ell(c, x + s * 0.5, cy, s * 0.55, s, '#262b35'); ell(c, x + w * 0.035 + s * 0.7, cy, s * 0.55, s, '#262b35'); } }
        rect(c, w * 0.04, y - h * 0.005, w * 0.012, h * 0.1, '#3f4655'); rect(c, w * 0.948, y - h * 0.005, w * 0.012, h * 0.1, '#3f4655');
      },
      floor(c, w, h, r) {
        rect(c, 0, h * 0.8, w, h * 0.2, lg(c, 0, h * 0.8, 0, h, [[0, '#454c5c'], [1, '#2a2f39']])); for (let i = 1; i < 6; i++) rect(c, 0, h * (0.8 + i * 0.035), w, 1.2, 'rgba(255,255,255,.06)');
        rect(c, w * 0.52, h * 0.85, w * 0.42, h * 0.07, 'rgba(70,110,190,.55)'); rect(c, w * 0.52, h * 0.85, w * 0.42, 2, 'rgba(255,255,255,.25)');
        c.fillStyle = rg(c, w * 0.5, h * 0.2, 0, w * 0.7, [[0, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(0, 0, w, h);
      },
      front(c, w, h, r) {
        const x = w * 0.1, y = h * 0.95; ell(c, x, y, w * 0.06, h * 0.045, '#22262e'); c.strokeStyle = '#22262e'; c.lineWidth = w * 0.016; c.beginPath(); c.arc(x, y - h * 0.055, w * 0.035, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); ell(c, x - w * 0.02, y - h * 0.012, w * 0.012, h * 0.02, 'rgba(255,255,255,.12)');
        const bx = w * 0.9; rect(c, bx - w * 0.022, h * 0.86, w * 0.044, h * 0.1, 'rgba(120,190,255,.55)'); rect(c, bx - w * 0.016, h * 0.845, w * 0.032, h * 0.018, '#2f3542'); rect(c, bx - w * 0.022, h * 0.89, w * 0.044, h * 0.02, 'rgba(255,255,255,.35)');
      },
      fx: {}
    },
    { id: 'classroom', jp: '教室', en: 'Classroom', pts: 0, music: 'school', amb: 'classroom', floor: 0.84,
      light: { dir: [-1.2, 1.5, 1.6], key: [1, 0.97, 0.9], ki: 0.95, fill: [0.86, 0.92, 1], fi: 0.38, amb: 0.28, rim: [1, 0.95, 0.85], ri: 0.4, art: 'brightness(1.02) saturate(1.02)', tint: 'rgba(255,240,215,.08)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h, [[0, '#f2ead9'], [1, '#e2d6bf']])); rect(c, 0, h * 0.02, w, h * 0.012, '#cbbd9f');
        const bx = w * 0.16, by = h * 0.14, bw = w * 0.68, bh = h * 0.36;
        rect(c, bx - w * 0.015, by - w * 0.015, bw + w * 0.03, bh + w * 0.03, '#8a6a46'); rect(c, bx, by, bw, bh, lg(c, 0, by, 0, by + bh, [[0, '#2f5a46'], [1, '#264a3a']]));
        c.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(bx + r() * bw, by + r() * bh, bw * (0.08 + r() * 0.12), bh * 0.05, r() - 0.5, 0, Math.PI * 2); c.fill(); }
        const font = px => '600 ' + Math.round(px) + 'px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif';
        c.fillStyle = 'rgba(250,250,240,.88)'; c.textBaseline = 'top'; c.font = font(bh * 0.14); c.fillText('今日のめあて', bx + bw * 0.06, by + bh * 0.1);
        c.font = font(bh * 0.12); c.fillText('しつもんしてみよう！', bx + bw * 0.1, by + bh * 0.36); c.fillStyle = 'rgba(245,225,154,.85)'; c.fillText('起立・礼・着席', bx + bw * 0.1, by + bh * 0.6);
        rect(c, bx, by + bh, bw, h * 0.012, '#7a5c3c'); for (let i = 0; i < 4; i++) rect(c, bx + bw * (0.1 + i * 0.05), by + bh - h * 0.006, w * 0.02, h * 0.006, ['#f6f3ea', '#f0c4c4', '#f5e19a', '#bcd7f2'][i]);
        ell(c, w * 0.9, h * 0.08, w * 0.04, w * 0.04, '#fbfaf6'); c.strokeStyle = '#5b4a36'; c.lineWidth = w * 0.004; c.beginPath(); c.arc(w * 0.9, h * 0.08, w * 0.04, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.moveTo(w * 0.9, h * 0.08); c.lineTo(w * 0.9, h * 0.08 - w * 0.028); c.moveTo(w * 0.9, h * 0.08); c.lineTo(w * 0.92, h * 0.08 + w * 0.006); c.stroke();
        rect(c, 0, h * 0.1, w * 0.1, h * 0.5, lg(c, 0, h * 0.1, 0, h * 0.6, [[0, '#9ccbf0'], [1, '#e8f2f9']])); rect(c, w * 0.1, h * 0.1, w * 0.012, h * 0.5, '#d9cfbd');
      },
      mid(c, w, h, r) {
        rect(c, w * 0.3, h * 0.6, w * 0.4, h * 0.03, '#a77d52'); rect(c, w * 0.31, h * 0.63, w * 0.38, h * 0.14, lg(c, 0, h * 0.63, 0, h * 0.77, [[0, '#8f6a45'], [1, '#76573a']]));
        rect(c, w * 0.35, h * 0.585, w * 0.08, h * 0.016, '#e9e1d0'); rect(c, w * 0.36, h * 0.572, w * 0.07, h * 0.014, '#c96b5c');
      },
      floor(c, w, h, r) {
        rect(c, 0, h * 0.78, w, h * 0.22, lg(c, 0, h * 0.78, 0, h, [[0, '#b58a5e'], [1, '#8d6844']])); for (let i = 0; i < 9; i++) rect(c, 0, h * (0.785 + i * 0.024), w, 1, 'rgba(70,45,25,.18)');
        c.fillStyle = rg(c, w * 0.05, h * 0.3, 0, w * 0.9, [[0, 'rgba(255,245,215,.28)'], [1, 'rgba(255,245,215,0)']]); c.fillRect(0, 0, w, h);
      },
      front(c, w, h, r) { for (const x of [w * 0.02, w * 0.78]) { rect(c, x, h * 0.9, w * 0.2, h * 0.025, '#c99a68'); rect(c, x + w * 0.01, h * 0.925, w * 0.18, h * 0.08, '#6e7480'); } },
      fx: {}
    },
    { id: 'shibuya', jp: '渋谷', en: 'Shibuya', pts: 0, music: 'citypop', amb: 'city', floor: 0.86,
      light: { dir: [0.9, 1.5, 1.9], key: [1, 0.97, 0.93], ki: 1, fill: [0.84, 0.9, 1], fi: 0.4, amb: 0.3, rim: [1, 0.92, 0.88], ri: 0.4, art: 'brightness(1.02) saturate(1.04)', tint: 'rgba(255,235,215,.07)' },
      far(c, w, h, r) { cityFar(c, w, h, r, false); }, mid(c, w, h, r) { crowd(c, w, h, r, false, 30); signal(c, w, h, false); }, floor(c, w, h, r) { cityFloor(c, w, h, false); }, fx: {} },
    { id: 'harajuku', jp: '原宿', en: 'Harajuku', pts: 0, music: 'citypop', amb: 'city', floor: 0.86,
      light: { dir: [0.7, 1.6, 1.8], key: [1, 0.97, 0.95], ki: 1, fill: [1, 0.9, 0.96], fi: 0.42, amb: 0.3, rim: [1, 0.86, 0.95], ri: 0.45, art: 'brightness(1.03) saturate(1.06)', tint: 'rgba(255,200,232,.08)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h * 0.6, [[0, '#86c0ee'], [1, '#f6eaf2']])); cloud(c, w * 0.52, h * 0.07, w * 0.1, r, 'rgba(255,255,255,.95)', 'rgba(226,230,246,.9)');
        const vx = w * 0.5, pal = ['#ffb3cf', '#ffe07a', '#9fe3d6', '#c6b4ff', '#ff9a9a', '#a7d8ff', '#ffd1a1', '#b8f0a0'];
        for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) {
          const k0 = i / 7, k1 = (i + 1) / 7, X0 = vx + sd * w * (0.6 - k0 * 0.5), X1 = vx + sd * w * (0.6 - k1 * 0.5), t0 = h * (0.06 + k0 * 0.36), t1 = h * (0.06 + k1 * 0.36), b0 = h * (0.88 - k0 * 0.32), b1 = h * (0.88 - k1 * 0.32);
          c.beginPath(); c.moveTo(X0, t0); c.lineTo(X1, t1); c.lineTo(X1, b1); c.lineTo(X0, b0); c.closePath(); c.fillStyle = pal[(i * 3 + (sd > 0 ? 1 : 0)) % pal.length]; c.fill();
          c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(X0, b0 - (b0 - t0) * 0.34); c.lineTo(X1, b1 - (b1 - t1) * 0.34); c.lineTo(X1, b1 - (b1 - t1) * 0.1); c.lineTo(X0, b0 - (b0 - t0) * 0.1); c.closePath(); c.fill();
          c.fillStyle = 'rgba(60,40,80,.12)'; c.beginPath(); c.moveTo(X0, t0); c.lineTo(X1, t1); c.lineTo(X1, t1 + (b1 - t1) * 0.08); c.lineTo(X0, t0 + (b0 - t0) * 0.08); c.closePath(); c.fill();
        }
        c.strokeStyle = 'rgba(120,110,150,.6)'; c.lineWidth = Math.max(1, w * 0.003); c.beginPath(); c.arc(vx, h * 0.5, w * 0.11, Math.PI, 0); c.stroke();
        for (let k = 0; k < 9; k++) { const a = Math.PI + (k + 0.5) / 9 * Math.PI; ell(c, vx + Math.cos(a) * w * 0.11, h * 0.5 + Math.sin(a) * w * 0.11, w * 0.012, w * 0.014, pal[k % pal.length]); }
        for (let j = 0; j < 3; j++) { const y = h * (0.16 + j * 0.09), x0 = w * (0.1 + j * 0.12), x1 = w * (0.9 - j * 0.12); c.strokeStyle = 'rgba(90,90,110,.45)'; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); for (let k = 0; k < 12; k++) { const x = x0 + (x1 - x0) * (k + 0.5) / 12; c.fillStyle = pal[(k + j) % pal.length]; c.beginPath(); c.moveTo(x - w * 0.012, y); c.lineTo(x + w * 0.012, y); c.lineTo(x, y + h * 0.025); c.closePath(); c.fill(); } }
      },
      mid(c, w, h, r) { crowd(c, w, h, r, false, 34); },
      floor(c, w, h, r) { rect(c, 0, h * 0.74, w, h * 0.26, lg(c, 0, h * 0.74, 0, h, [[0, '#d9d2cf'], [1, '#a99f9c']])); for (let i = 0; i < 10; i++) rect(c, 0, h * (0.76 + i * 0.024), w, 1, 'rgba(120,100,100,.18)'); },
      fx: {} },
    { id: 'omotesando', jp: '表参道', en: 'Omotesandō', pts: 0, music: 'citypop', amb: 'city', floor: 0.86,
      light: { dir: [1.4, 1.1, 1.4], key: [1, 0.82, 0.64], ki: 0.9, fill: [0.66, 0.62, 0.95], fi: 0.36, amb: 0.24, rim: [1, 0.76, 0.52], ri: 0.62, art: 'brightness(.98) saturate(1.05) sepia(.06)', tint: 'rgba(255,170,110,.1)' },
      far(c, w, h, r) {
        rect(c, 0, 0, w, h, lg(c, 0, 0, 0, h * 0.7, [[0, '#3c3f78'], [0.45, '#a3698f'], [0.8, '#f0a77a'], [1, '#f8d3a0']]));
        const vx = w * 0.5, vy = h * 0.6;
        for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) { const k = i / 6, x = vx + sd * w * (0.08 + (1 - k) * 0.44), bw = w * (0.08 + (1 - k) * 0.12), bh = h * (0.18 + (1 - k) * 0.3), bx = sd > 0 ? x : x - bw;
          rect(c, bx, vy - bh, bw, bh, 'rgba(' + (60 + i * 10) + ',' + (58 + i * 8) + ',' + (92 + i * 8) + ',.95)');
          for (let q = 0; q < 22; q++) if (r() < 0.5) rect(c, bx + bw * (0.08 + r() * 0.8), vy - bh + bh * (0.06 + r() * 0.86), bw * 0.08, bh * 0.025, 'rgba(255,214,150,' + (0.4 + r() * 0.5).toFixed(2) + ')'); }
        for (let i = 0; i < 18; i++) bokeh(c, vx + (r() - 0.5) * w * 0.6, vy - h * (0.02 + r() * 0.1), w * (0.008 + r() * 0.02), 'rgba(255,210,140,.6)');
      },
      mid(c, w, h, r) {
        for (const sd of [-1, 1]) for (let i = 5; i >= 0; i--) { const k = i / 6, x = w * 0.5 + sd * w * (0.06 + (1 - k) * 0.5), s = w * (0.05 + (1 - k) * 0.14), y = h * (0.6 - (1 - k) * 0.12);
          rect(c, x - s * 0.06, y, s * 0.12, h * 0.75 - y, '#3b2a24');
          for (let q = 0; q < 7; q++) ell(c, x + (r() - 0.5) * s * 1.3, y - s * (0.2 + r() * 0.7), s * (0.35 + r() * 0.25), s * (0.28 + r() * 0.2), ['#4f6b3a', '#5e7c44', '#6f8a4b', '#87964f'][q % 4]); }
      },
      floor(c, w, h, r) { rect(c, 0, h * 0.74, w, h * 0.26, lg(c, 0, h * 0.74, 0, h, [[0, '#9c8c86'], [1, '#6c605d']])); c.fillStyle = lg(c, 0, h * 0.74, 0, h, [[0, 'rgba(255,190,120,.25)'], [1, 'rgba(255,190,120,0)']]); c.fillRect(0, h * 0.74, w, h * 0.26); },
      fx: {} },
    { id: 'shibuya-night', jp: '夜の渋谷', en: 'Shibuya at night', pts: 0, music: 'citypop', amb: 'citynight', floor: 0.86,
      light: { dir: [-0.8, 1.2, 1.6], key: [0.92, 0.84, 1], ki: 0.8, fill: [1, 0.55, 0.8], fi: 0.42, amb: 0.2, rim: [0.45, 0.85, 1], ri: 0.85, art: 'brightness(.92) saturate(1.08)', tint: 'rgba(150,90,255,.12)' },
      far(c, w, h, r) { cityFar(c, w, h, r, true); }, mid(c, w, h, r) { crowd(c, w, h, r, true, 26); signal(c, w, h, true); }, floor(c, w, h, r) { cityFloor(c, w, h, true); }, fx: {} }
  ];
  // the game's own backdrops (drawn in CSS, exactly as in the game), with a light and sound that suit each
  const GAME = [
    { id: 'g-sakura', css: 'sakura', jp: '桜', en: 'Cherry blossom', light: { key: [1, 0.95, 0.95], ki: 0.95, fill: [1, 0.9, 0.95], fi: 0.3, amb: 0.3, rim: [1, 0.9, 0.95], ri: 0.3, art: 'none', tint: 'rgba(255,220,230,.08)' }, amb: 'garden', music: 'koto' },
    { id: 'g-sea', css: 'sea', jp: '海', en: 'Sea', light: { key: [1, 0.98, 0.94], ki: 1, fill: [0.8, 0.92, 1], fi: 0.36, amb: 0.3, rim: [0.85, 0.95, 1], ri: 0.4, art: 'brightness(1.03)', tint: 'rgba(200,235,255,.08)' }, amb: 'sea', music: 'piano' },
    { id: 'g-forest', css: 'forest', jp: '森', en: 'Forest', light: { key: [1, 0.98, 0.9], ki: 0.92, fill: [0.85, 1, 0.85], fi: 0.3, amb: 0.3, rim: [0.92, 1, 0.88], ri: 0.35, art: 'saturate(1.04)', tint: 'rgba(210,240,200,.08)' }, amb: 'forest', music: 'koto' },
    { id: 'g-dusk', css: 'dusk', jp: '夕焼け', en: 'Sunset', light: { key: [1, 0.78, 0.58], ki: 0.88, fill: [0.6, 0.55, 0.95], fi: 0.34, amb: 0.22, rim: [1, 0.72, 0.5], ri: 0.65, art: 'brightness(.97) saturate(1.06) sepia(.12)', tint: 'rgba(255,150,100,.12)' }, amb: 'dusk', music: 'piano' },
    { id: 'g-night', css: 'night', jp: '夜空', en: 'Night sky', light: { key: [0.78, 0.84, 1], ki: 0.75, fill: [0.6, 0.65, 1], fi: 0.3, amb: 0.2, rim: [0.75, 0.85, 1], ri: 0.7, art: 'brightness(.88) saturate(.9)', tint: 'rgba(80,110,220,.12)' }, amb: 'night', music: 'lofi' },
    { id: 'g-washi', css: 'washi', jp: '和紙', en: 'Washi paper', light: { key: [1, 0.96, 0.9], ki: 0.92, fill: [1, 0.95, 0.9], fi: 0.32, amb: 0.3, rim: [1, 0.95, 0.88], ri: 0.25, art: 'sepia(.05)', tint: 'rgba(255,240,210,.06)' }, amb: 'room', music: 'koto' },
    { id: 'g-waves', css: 'waves', jp: '青海波', en: 'Wave pattern', light: { key: [1, 0.98, 0.96], ki: 0.95, fill: [0.86, 0.9, 1], fi: 0.34, amb: 0.3, rim: [0.9, 0.93, 1], ri: 0.3, art: 'none', tint: 'rgba(200,215,255,.06)' }, amb: 'sea', music: 'koto' },
    { id: 'g-plain', css: 'plain', jp: '無地', en: 'Plain', light: { key: [1, 1, 1], ki: 0.9, fill: [0.87, 0.9, 1], fi: 0.35, amb: 0.25, rim: [1, 1, 1], ri: 0.2, art: 'none', tint: 'rgba(0,0,0,0)' }, amb: 'none', music: 'lofi' }
  ].map(g => Object.assign({ pts: 0, game: true }, g));
  const ALL = SCENES.concat(GAME);
  const byId = id => ALL.find(s => s.id === id);

  const GAME_CSS = `
  .ksc-css { position: absolute; inset: -4%; background-size: cover; background-position: center; }
  .ksc-css[data-scene="sakura"] { background-color: #fbe9ef; background-image: radial-gradient(ellipse 9px 6px at 30px 40px, rgba(233, 128, 160, .75) 55%, transparent 60%), radial-gradient(ellipse 6px 4px at 115px 95px, rgba(233, 128, 160, .6) 55%, transparent 60%), radial-gradient(ellipse 7px 5px at 75px 150px, rgba(240, 150, 180, .65) 55%, transparent 60%), radial-gradient(circle at 85% 10%, #fff6f8 0 18%, transparent 45%), linear-gradient(160deg, #fde7ee, #f6c9d7 55%, #fbeef3); background-size: 170px 190px, 170px 190px, 170px 190px, 100% 100%, 100% 100%; }
  .ksc-css[data-scene="sea"] { background-image: radial-gradient(130% 55% at 50% 118%, #2d7aa3 46%, transparent 47%), radial-gradient(130% 55% at 25% 124%, #4f9dc4 50%, transparent 51%), radial-gradient(130% 55% at 80% 130%, #73b6d6 52%, transparent 53%), radial-gradient(circle at 78% 22%, #fff8e1 0 5%, transparent 5.5%), linear-gradient(180deg, #eaf7fc, #b8e0f0 55%, #84c5df); }
  .ksc-css[data-scene="forest"] { background-image: radial-gradient(90% 45% at 20% 112%, #3f6e3a 55%, transparent 56%), radial-gradient(80% 42% at 70% 116%, #577f4b 55%, transparent 56%), radial-gradient(110% 50% at 45% 125%, #7ea568 55%, transparent 56%), linear-gradient(180deg, #eef6e9, #cfe5c2 55%, #a7c98f); }
  .ksc-css[data-scene="dusk"] { background-image: radial-gradient(circle at 72% 70%, #ffe2a0 0 6%, rgba(255, 210, 140, .5) 9%, transparent 22%), linear-gradient(180deg, #2f2c62 0%, #6d4c8e 34%, #d9806c 66%, #f8c98a 100%); }
  .ksc-css[data-scene="night"] { background-color: #101a3c; background-image: radial-gradient(1.6px 1.6px at 22px 34px, #fff 50%, transparent 55%), radial-gradient(1.1px 1.1px at 86px 72px, #d8e4ff 50%, transparent 55%), radial-gradient(1.3px 1.3px at 54px 118px, #fff 50%, transparent 55%), radial-gradient(circle at 82% 16%, #fff7d6 0 1.4%, rgba(255, 247, 214, .25) 2%, transparent 3.2%), linear-gradient(180deg, #0b1330, #22336b); background-size: 130px 140px, 110px 120px, 160px 150px, 100% 100%, 100% 100%; }
  .ksc-css[data-scene="washi"] { background-color: #f4eddc; background-image: repeating-linear-gradient(83deg, rgba(120, 95, 50, .06) 0 2px, transparent 2px 11px), repeating-linear-gradient(-9deg, rgba(120, 95, 50, .05) 0 1px, transparent 1px 15px), linear-gradient(#f7f1e3, #ece2c9); }
  .ksc-css[data-scene="waves"] { background-color: #8aa6d6; background-size: 80px 40px; background-image: radial-gradient(circle at 100% 150%, #8aa6d6 24%, #eef2fa 24% 28%, #8aa6d6 28% 36%, #eef2fa 36% 40%, transparent 40%), radial-gradient(circle at 0 150%, #8aa6d6 24%, #eef2fa 24% 28%, #8aa6d6 28% 36%, #eef2fa 36% 40%, transparent 40%), radial-gradient(circle at 50% 100%, #eef2fa 10%, #8aa6d6 10% 23%, #eef2fa 23% 30%, #8aa6d6 30% 43%, #eef2fa 43% 50%, #8aa6d6 50% 63%, #eef2fa 63% 71%, transparent 71%), radial-gradient(circle at 100% 50%, #eef2fa 5%, #8aa6d6 5% 15%, #eef2fa 15% 20%, #8aa6d6 20% 29%, #eef2fa 29% 34%, #8aa6d6 34% 44%, #eef2fa 44% 49%, transparent 49%), radial-gradient(circle at 0 50%, #eef2fa 5%, #8aa6d6 5% 15%, #eef2fa 15% 20%, #8aa6d6 20% 29%, #eef2fa 29% 34%, #8aa6d6 34% 44%, #eef2fa 44% 49%, transparent 49%); }
  .ksc-css[data-scene="plain"] { background: linear-gradient(180deg, #ffffff 0%, #eef2ff 70%, #dfe6fb 100%); }
  .ksc { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .ksc canvas, .ksc .ksc-css { position: absolute; left: -4%; top: -4%; width: 108%; height: 108%; will-change: transform; }
  .ksc.back { z-index: 0; } .ksc.front { z-index: 3; }
  .ksc .grade { position: absolute; inset: 0; mix-blend-mode: soft-light; transition: background 1.2s; }
  .ksc .vig { position: absolute; inset: 0; background: radial-gradient(120% 90% at 50% 42%, transparent 55%, rgba(10, 12, 30, .28) 100%); }
  .ksc .flash { position: absolute; inset: 0; opacity: 0; transition: opacity .5s; mix-blend-mode: screen; }
  .ksc-fade { transition: opacity .9s ease; }
  @media (prefers-reduced-motion: reduce) { .ksc canvas { will-change: auto; } }`;

  /* ---------- painted backgrounds: a scene may name a picture; until it loads (or if it is missing) the drawn layers stand in ---------- */
  const IMGS = {};
  function imgOf(src) {
    let o = IMGS[src]; if (o) return o;
    o = IMGS[src] = { ok: false, el: new Image() };
    o.p = new Promise(res => { o.el.onload = () => { o.ok = true; res(true); }; o.el.onerror = () => res(false); });
    o.el.src = src; return o;
  }
  function cover(c, im, w, h) { const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s; c.drawImage(im, (w - dw) / 2, (h - dh) * 0.6, dw, dh); }
  function add(def) { const base = def.base ? byId(def.base) : null, sc = Object.assign({ pts: 0 }, base || {}, def, { hidden: true }); const i = ALL.findIndex(s => s.id === sc.id); if (i >= 0) ALL[i] = sc; else ALL.push(sc); return sc; }

  /* ---------- live layers ---------- */
  function makeFx(sc, w, h, r) {
    const F = sc.fx || {}, P = { back: [], front: [], t: 0, w, h, fw: [], flies: [], drops: [], streaks: [], steam: [], fl: 0 };
    const petal = front => ({ x: r() * w, y: r() * h, s: (front ? 7 : 3.2) + r() * (front ? 6 : 3), vx: 8 + r() * 14, vy: 16 + r() * 22, a: r() * 6, va: (r() - 0.5) * 2.4, ph: r() * 6, c: r() < 0.5 ? '#f8cddb' : '#f2b2c7' });
    if (F.petals) { for (let i = 0; i < F.petals; i++) P.back.push(petal(false)); for (let i = 0; i < (F.front || 0); i++) P.front.push(petal(true)); }
    if (F.motes) for (let i = 0; i < F.motes; i++) P.back.push({ x: r() * w * 0.75, y: h * (0.15 + r() * 0.65), s: 0.6 + r() * 1.4, ph: r() * 6, sp: 0.2 + r() * 0.6 });
    if (F.snow) { for (let i = 0; i < F.snow; i++) P.back.push({ x: r() * w, y: r() * h, s: 0.8 + r() * 1.8, vy: 14 + r() * 20, ph: r() * 6 }); for (let i = 0; i < (F.front || 0); i++) P.front.push({ x: r() * w, y: r() * h, s: 3 + r() * 4, vy: 30 + r() * 30, ph: r() * 6 }); }
    if (F.fireflies) for (let i = 0; i < F.fireflies; i++) P.flies.push({ x: r() * w, y: h * (0.35 + r() * 0.5), ph: r() * 6, f: 0.5 + r() * 0.8, vx: (r() - 0.5) * 10, vy: (r() - 0.5) * 6 });
    if (F.rain) for (let i = 0; i < 70; i++) P.drops.push({ x: r(), y: r(), s: 0.6 + r() * 1.6, v: r() < 0.25 ? 0.02 + r() * 0.08 : 0, hold: r() * 3 });
    if (F.rain) for (let i = 0; i < 60; i++) P.streaks.push({ x: r(), y: r(), l: 0.02 + r() * 0.04, v: 0.8 + r() * 0.8 });
    return P;
  }
  function drawFx(sc, P, cb, cf, dt, r) {
    const F = sc.fx || {}, w = P.w, h = P.h; P.t += dt; const t = P.t;
    cb.clearRect(0, 0, w, h); cf.clearRect(0, 0, w, h);
    if (F.rays) { cb.save(); cb.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const a = 0.05 + 0.03 * Math.sin(t * 0.3 + i * 2); cb.fillStyle = 'rgba(255,248,225,' + a.toFixed(3) + ')'; cb.beginPath(); const x0 = w * (0.62 + i * 0.12); cb.moveTo(x0, -10); cb.lineTo(x0 + w * 0.08, -10); cb.lineTo(x0 - w * 0.25, h); cb.lineTo(x0 - w * 0.42, h); cb.closePath(); cb.fill(); } cb.restore(); }
    if (F.beam) { cb.save(); cb.globalCompositeOperation = 'lighter'; const a = 0.1 + 0.03 * Math.sin(t * 0.4); cb.fillStyle = lg(cb, w * 0.1, h * 0.2, w * 0.6, h, [[0, 'rgba(255,240,200,' + a.toFixed(3) + ')'], [1, 'rgba(255,240,200,0)']]); cb.beginPath(); cb.moveTo(w * 0.05, h * 0.2); cb.lineTo(w * 0.4, h * 0.18); cb.lineTo(w * 0.85, h); cb.lineTo(w * 0.2, h); cb.closePath(); cb.fill(); cb.restore(); }
    const drawPetal = (c, p) => { p.ph += dt; p.x += (p.vx + Math.sin(p.ph * 1.3) * 12) * dt; p.y += p.vy * dt; p.a += p.va * dt; if (p.y > h + 20) { p.y = -20; p.x = r() * w * 1.2 - w * 0.2; } if (p.x > w + 20) p.x = -20;
      c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.ph * 2))); petalPath(c, p.s); c.fillStyle = p.c; c.globalAlpha = 0.88; c.fill(); c.restore(); };
    if (F.petals) { for (const p of P.back) drawPetal(cb, p); for (const p of P.front) drawPetal(cf, p); }
    if (F.motes) { cb.save(); cb.globalCompositeOperation = 'lighter'; for (const m of P.back) { m.ph += dt * m.sp; const x = m.x + Math.sin(m.ph) * 14, y = m.y + Math.cos(m.ph * 0.7) * 10 - (t * 3 % h); const yy = ((y % h) + h) % h; const inBeam = x > w * 0.05 + (yy / h) * w * 0.2 && x < w * 0.4 + (yy / h) * w * 0.45; ell(cb, x, yy, m.s, m.s, 'rgba(255,245,215,' + (inBeam ? 0.85 : 0.25) + ')'); } cb.restore(); }
    if (F.snow) { const fall = (c, f, blur) => { f.ph += dt; f.y += f.vy * dt; f.x += Math.sin(f.ph) * 10 * dt; if (f.y > h + 10) { f.y = -10; f.x = r() * w; } ell(c, f.x, f.y, f.s, f.s, blur ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.9)'); }; for (const f of P.back) fall(cb, f); for (const f of P.front) fall(cf, f, true); }
    if (F.steam) { const [sx, sy] = F.steam; if (P.steam.length < (sc.id === 'onsen' ? 16 : 6) && r() < dt * (sc.id === 'onsen' ? 5 : 2)) P.steam.push({ x: w * sx + (r() - 0.5) * w * (sc.id === 'onsen' ? 0.7 : 0.04), y: h * sy, s: sc.id === 'onsen' ? 20 + r() * 30 : 5 + r() * 5, life: 0, max: 3 + r() * 3, vx: (r() - 0.5) * 6 });
      const c = sc.id === 'onsen' ? cb : cf; for (const s of P.steam) { s.life += dt; s.y -= (sc.id === 'onsen' ? 14 : 10) * dt; s.x += (s.vx + Math.sin(s.life * 1.7) * 4) * dt; const k = s.life / s.max, a = Math.sin(Math.PI * Math.min(1, k)) * (sc.id === 'onsen' ? 0.22 : 0.35); c.fillStyle = rg(c, s.x, s.y, 0, s.s * (1 + k), [[0, 'rgba(255,255,255,' + a.toFixed(3) + ')'], [1, 'rgba(255,255,255,0)']]); c.fillRect(s.x - s.s * 2, s.y - s.s * 2, s.s * 4, s.s * 4); }
      P.steam = P.steam.filter(s => s.life < s.max); }
    if (F.rain) { const [x0, y0, x1, y1] = F.rain, X = v => w * (x0 + (x1 - x0) * v), Y = v => h * (y0 + (y1 - y0) * v);
      cb.save(); cb.beginPath(); cb.rect(w * x0, h * y0, w * (x1 - x0), h * (y1 - y0)); cb.clip();
      cb.strokeStyle = 'rgba(200,215,240,.22)'; cb.lineWidth = 1; for (const s of P.streaks) { s.y += s.v * dt; if (s.y > 1.05) { s.y = -0.05; s.x = r(); } cb.beginPath(); cb.moveTo(X(s.x), Y(s.y)); cb.lineTo(X(s.x) - 2, Y(s.y + s.l)); cb.stroke(); }
      for (const d of P.drops) { if (d.v > 0) { d.hold -= dt; if (d.hold < 0) { d.y += d.v * dt * (1 + Math.sin(t * 3 + d.x * 40) * 0.5); if (d.y > 1.02) { d.y = -0.02; d.x = r(); d.hold = r() * 3; } } cb.strokeStyle = 'rgba(220,230,250,.18)'; cb.lineWidth = d.s * 0.9; cb.beginPath(); cb.moveTo(X(d.x), Y(Math.max(0, d.y - 0.08))); cb.lineTo(X(d.x), Y(d.y)); cb.stroke(); }
        ell(cb, X(d.x), Y(d.y), d.s * 1.6, d.s * 1.9, 'rgba(210,225,245,.35)'); ell(cb, X(d.x) - d.s * 0.4, Y(d.y) - d.s * 0.5, d.s * 0.5, d.s * 0.5, 'rgba(255,255,255,.6)'); }
      if (r() < dt * 6) P.drops[Math.floor(r() * P.drops.length)].v = 0.03 + r() * 0.08;
      cb.restore(); }
    if (F.fireflies) { cb.save(); cb.globalCompositeOperation = 'lighter'; for (const f of P.flies) { f.ph += dt * f.f; f.x += (f.vx + Math.sin(f.ph * 1.3) * 8) * dt; f.y += (f.vy + Math.cos(f.ph) * 6) * dt; if (f.x < -10) f.x = w + 10; if (f.x > w + 10) f.x = -10; if (f.y < h * 0.3) f.vy = Math.abs(f.vy); if (f.y > h * 0.9) f.vy = -Math.abs(f.vy);
      const g = Math.max(0, Math.sin(f.ph * 2.2)) ** 3; if (g < 0.02) continue; cb.fillStyle = rg(cb, f.x, f.y, 0, 14, [[0, 'rgba(220,255,140,' + (0.85 * g).toFixed(3) + ')'], [0.25, 'rgba(180,255,100,' + (0.35 * g).toFixed(3) + ')'], [1, 'rgba(180,255,100,0)']]); cb.fillRect(f.x - 14, f.y - 14, 28, 28); } cb.restore(); }
    if (F.clouds) { cb.save(); cb.globalAlpha = 0.35; for (let i = 0; i < 2; i++) { const x = ((t * (6 + i * 4) + i * w * 0.6) % (w * 1.6)) - w * 0.3; cb.fillStyle = rg(cb, x, h * (0.12 + i * 0.07), 0, w * 0.22, [[0, 'rgba(120,140,190,.6)'], [1, 'rgba(120,140,190,0)']]); cb.fillRect(x - w * 0.3, h * (0.12 + i * 0.07) - w * 0.1, w * 0.6, w * 0.2); } cb.restore(); }
    if (F.fireworks) { if (r() < dt * 0.33 && P.fw.length < 260) { const x = w * (0.12 + r() * 0.76), y = h * (0.08 + r() * 0.3), col = ['#ffd36b', '#ff7aa8', '#7fe3ff', '#ffffff', '#b78bff'][Math.floor(r() * 5)], n = 50 + Math.floor(r() * 40), sp = 50 + r() * 50;
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, v = sp * (0.85 + r() * 0.3); P.fw.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.4 + r() * 0.6, col }); }
        P.fl = 1; emit('flash', { x: x / w, y: y / h, col, size: sp / 100 }); }
      cb.save(); cb.globalCompositeOperation = 'lighter';
      for (const s of P.fw) { s.life += dt; s.vx *= 1 - dt * 1.2; s.vy = s.vy * (1 - dt * 1.2) + 26 * dt; s.x += s.vx * dt; s.y += s.vy * dt; const k = 1 - s.life / s.max; if (k <= 0) continue; cb.globalAlpha = k; ell(cb, s.x, s.y, 1.6, 1.6, s.col); cb.globalAlpha = k * 0.35; ell(cb, s.x - s.vx * 0.04, s.y - s.vy * 0.04, 1.2, 1.2, s.col); }
      P.fw = P.fw.filter(s => s.life < s.max); cb.restore(); }
    if (F.lanterns) { for (let row = 0; row < F.lanterns; row++) { const y0 = h * (0.06 + row * 0.07), sag = h * 0.05, n = 7 - row, sw = Math.sin(t * 0.8 + row) * 2;
      cf.strokeStyle = '#1a1210'; cf.lineWidth = 1.2; cf.beginPath(); cf.moveTo(-10, y0 - 6); cf.quadraticCurveTo(w / 2, y0 + sag * 2 - 6, w + 10, y0 - 6); cf.stroke();
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = u * w, y = y0 + sag * 4 * u * (1 - u), s = h * (row ? 0.026 : 0.034), flick = 0.5 + 0.12 * Math.sin(t * 6 + i * 3.1 + row);
        cf.save(); cf.translate(x, y); cf.rotate(Math.sin(t * 1.1 + i) * 0.05 + sw * 0.01); lantern(cf, 0, s * 1.2, s, i % 3 === 1 ? '#f2ece2' : '#d23a2e', 'rgba(255,170,80,' + flick.toFixed(2) + ')'); cf.restore(); } } }
    if (F.furin) { const [fx, fy] = F.furin, x = w * fx, y = h * fy, ang = Math.sin(t * 1.6) * 0.18 + Math.sin(t * 0.43) * 0.1;
      cf.save(); cf.translate(x, y); cf.rotate(ang); cf.strokeStyle = 'rgba(40,30,20,.8)'; cf.lineWidth = 1; cf.beginPath(); cf.moveTo(0, 0); cf.lineTo(0, h * 0.03); cf.stroke();
      const bw = w * 0.04, bh = h * 0.035; cf.beginPath(); cf.moveTo(-bw * 0.5, h * 0.03 + bh); cf.bezierCurveTo(-bw * 0.55, h * 0.03, bw * 0.55, h * 0.03, bw * 0.5, h * 0.03 + bh); cf.closePath(); cf.fillStyle = 'rgba(190,230,245,.7)'; cf.fill(); cf.strokeStyle = 'rgba(255,255,255,.8)'; cf.stroke();
      cf.strokeStyle = '#d0453e'; cf.lineWidth = 1.6; cf.beginPath(); cf.moveTo(-bw * 0.3, h * 0.03 + bh * 0.55); cf.quadraticCurveTo(0, h * 0.03 + bh * 0.25, bw * 0.3, h * 0.03 + bh * 0.6); cf.stroke();
      cf.rotate(Math.sin(t * 2.3) * 0.25); cf.strokeStyle = 'rgba(40,30,20,.7)'; cf.lineWidth = 0.8; cf.beginPath(); cf.moveTo(0, h * 0.03 + bh); cf.lineTo(0, h * 0.03 + bh * 2.2); cf.stroke();
      rect(cf, -w * 0.011, h * 0.03 + bh * 2.2, w * 0.022, h * 0.05, '#f5c8d6'); cf.restore();
      if (Math.abs(Math.sin(t * 1.6)) > 0.995 && (P.lastChime || 0) < t - 0.8) { P.lastChime = t; emit('chime', {}); } }
    if (F.dragonfly) { const k = (t % 14) / 14; if (k < 0.45) { const u = k / 0.45, x = -30 + (w + 60) * u, y = h * (0.42 + 0.06 * Math.sin(u * 9)); cb.save(); cb.translate(x, y); cb.rotate(0.08 * Math.sin(u * 30));
      rect(cb, -12, -1, 22, 2.2, '#2f3b2c'); ell(cb, 11, 0, 2.6, 2.4, '#33402f'); cb.globalAlpha = 0.45 + 0.25 * Math.sin(t * 60); for (const s of [-1, 1]) { ell(cb, 2, s * 6, 3, 8, 'rgba(230,240,255,.8)', s * 0.35); ell(cb, -3, s * 6, 2.6, 7, 'rgba(230,240,255,.8)', -s * 0.35); } cb.restore(); } }
    if (F.glints) { cb.save(); cb.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const ph = (t * 0.5 + i * 0.37) % 1, a = Math.max(0, Math.sin(ph * Math.PI)) * 0.5; if (a < 0.05) continue; const x = w * ((i * 0.23 + 0.1) % 1), y = h * (0.7 + (i % 3) * 0.03); cb.fillStyle = 'rgba(255,255,230,' + a.toFixed(3) + ')'; cb.fillRect(x - 6, y, 12, 1); cb.fillRect(x, y - 6, 1, 12); } cb.restore(); }
  }

  /* ---------- the stage ---------- */
  const S = { stage: null, cur: null, listeners: [], px: 0, py: 0, tx: 0, ty: 0, raf: 0, last: 0, reduced: false, layers: null, P: null, rnd: RNG(7) };
  function emit(type, data) { for (const f of S.listeners) { try { f(type, data); } catch (e) { console.warn(e); } } }
  function el(tag, cls, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
  function mount(stage) {
    S.stage = stage;
    if (!document.getElementById('ksc-style')) { const st = el('style'); st.id = 'ksc-style'; st.textContent = GAME_CSS; document.head.appendChild(st); }
    const back = el('div', 'ksc back'), front = el('div', 'ksc front');
    stage.insertBefore(back, stage.firstChild); stage.appendChild(front);
    S.layers = { back, front };
    S.reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    stage.addEventListener('pointermove', e => { const b = stage.getBoundingClientRect(); S.tx = ((e.clientX - b.left) / b.width - 0.5) * 2; S.ty = ((e.clientY - b.top) / b.height - 0.5) * 2; });
    stage.addEventListener('pointerleave', () => { S.tx = 0; S.ty = 0; });
    let rt = 0; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (S.cur) build(S.cur, true); }, 150); }).observe(stage);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) S.last = 0; });
  }
  function canvasFor(parent, cls, w, h, dpr, blur, depth) {
    const c = el('canvas', cls, parent); c.width = Math.round(w * 1.08 * dpr); c.height = Math.round(h * 1.08 * dpr);
    if (blur) c.style.filter = 'blur(' + blur + 'px)'; c.dataset.depth = depth;
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return x;
  }
  function build(sc, keep) {
    const st = S.stage, b = st.getBoundingClientRect(), w = Math.max(160, b.width), h = Math.max(200, b.height), dpr = Math.min(2, window.devicePixelRatio || 1);
    const oldBack = S.layers.back, oldFront = S.layers.front;
    const back = el('div', 'ksc back ksc-fade'), front = el('div', 'ksc front ksc-fade');
    back.style.opacity = keep ? 1 : 0; front.style.opacity = keep ? 1 : 0;
    const W = w * 1.08, H = h * 1.08, r = RNG(sc.id.length * 977 + 13);
    if (sc.game) { const d = el('div', 'ksc-css', back); d.dataset.scene = sc.css; d.dataset.depth = 6; }
    else {
      const im = sc.img ? imgOf(sc.img) : null, painted = !!(im && im.ok);
      if (painted) { const x = canvasFor(back, 'L img', w, h, dpr, 0.4, 5); cover(x, im.el, W, H); }
      else { if (im) im.p.then(ok => { if (ok && S.cur === sc) build(sc, true); }); for (const [k, blur, depth] of [['far', 4.5, 4], ['mid', 1.8, 9], ['floor', 0.6, 14]]) if (sc[k]) { const x = canvasFor(back, 'L ' + k, w, h, dpr, blur, depth); sc[k](x, W, H, r); } }
      const fb = canvasFor(back, 'fx', w, h, dpr, sc.id === 'festival' ? 0.4 : 0.8, 10);
      if (sc.front && !painted) { const x = canvasFor(front, 'L front', w, h, dpr, 2.4, 22); sc.front(x, W, H, r); }
      const ff = canvasFor(front, 'fx', w, h, dpr, sc.fx && (sc.fx.snow || sc.fx.petals) ? 1.6 : 0.5, 24);
      S.fx = { b: fb, f: ff, P: makeFx(sc, W, H, RNG(99)) };
    }
    if (sc.game) S.fx = null;
    el('div', 'vig', front); const g = el('div', 'grade', front); g.style.background = sc.light.tint || 'transparent';
    S.flashEl = el('div', 'flash', front);
    st.insertBefore(back, st.firstChild); st.appendChild(front);
    S.layers = { back, front };
    requestAnimationFrame(() => { back.style.opacity = 1; front.style.opacity = 1; if (!keep) { oldBack.style.opacity = 0; oldFront.style.opacity = 0; } });
    setTimeout(() => { oldBack.remove(); oldFront.remove(); }, keep ? 0 : 950);
    if (S.fx && S.reduced) drawFx(sc, S.fx.P, S.fx.b, S.fx.f, 0.016, S.rnd);
    if (!S.raf) S.raf = requestAnimationFrame(loop);
  }
  function loop(now) {
    S.raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    const dt = S.last ? Math.min(0.05, (now - S.last) / 1000) : 0.016; S.last = now;
    S.px += (S.tx - S.px) * Math.min(1, dt * 3); S.py += (S.ty - S.py) * Math.min(1, dt * 3);
    if (S.layers) for (const c of S.layers.back.children) if (c.dataset && c.dataset.depth) c.style.transform = 'translate3d(' + (-S.px * c.dataset.depth).toFixed(2) + 'px,' + (-S.py * c.dataset.depth * 0.5).toFixed(2) + 'px,0)';
    if (S.layers) for (const c of S.layers.front.children) if (c.dataset && c.dataset.depth) c.style.transform = 'translate3d(' + (-S.px * c.dataset.depth).toFixed(2) + 'px,' + (-S.py * c.dataset.depth * 0.5).toFixed(2) + 'px,0)';
    if (S.fx && !S.reduced && S.cur) { S.acc = (S.acc || 0) + dt; if (S.acc >= 1 / 40) { drawFx(S.cur, S.fx.P, S.fx.b, S.fx.f, S.acc, S.rnd); S.acc = 0; } }
    if (S.flashEl && S.fx && S.fx.P.fl > 0) { S.fx.P.fl = Math.max(0, S.fx.P.fl - dt * 1.6); }
  }
  function set(id) {
    const sc = byId(id) || SCENES[0];
    if (S.cur && S.cur.id === sc.id) return sc;
    S.cur = sc; build(sc, false); emit('scene', sc); return sc;
  }
  function thumb(id, canvas) {
    const sc = byId(id); if (!sc || !canvas) return;
    const w = canvas.width, h = canvas.height, c = canvas.getContext('2d');
    if (sc.game) { canvas.style.display = 'none'; return; }
    const pim = sc.img ? imgOf(sc.img) : null; if (pim && pim.ok) { cover(c, pim.el, w, h); return; }
    const r = RNG(sc.id.length * 977 + 13);
    for (const k of ['far', 'mid', 'floor', 'front']) if (sc[k]) { c.save(); sc[k](c, w, h, r); c.restore(); }
    const t = document.createElement('canvas'); t.width = w; t.height = h; const tc = t.getContext('2d');
    const P = makeFx(sc, w, h, RNG(99)); P.t = 3; drawFx(sc, P, tc, tc, 0.01, RNG(5)); c.drawImage(t, 0, 0);
  }
  function flash(data) { if (!S.flashEl) return; S.flashEl.style.transition = 'none'; S.flashEl.style.background = 'radial-gradient(80% 60% at ' + (data.x * 100) + '% ' + (data.y * 100) + '%, ' + data.col + '55, transparent 70%)'; S.flashEl.style.opacity = 0.9; requestAnimationFrame(() => { S.flashEl.style.transition = 'opacity 1.2s'; S.flashEl.style.opacity = 0; }); }
  S.listeners.push((type, d) => { if (type === 'flash') flash(d); });

  window.KScene = {
    mount, set, thumb, add, list: () => ALL.map(s => ({ id: s.id, jp: s.jp, en: s.en, pts: s.pts, game: !!s.game, css: s.css, music: s.music, amb: s.amb, light: s.light })),
    get: id => byId(id), on: f => S.listeners.push(f), get current() { return S.cur; }, GAME_CSS
  };
})();
