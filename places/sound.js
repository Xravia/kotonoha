/* Kotohana — the sound of the place, and music to study by. Everything here is synthesised in the browser as it
   plays (no recordings, nothing borrowed): wind, birds, a bamboo water-clapper, cicadas, a glass wind chime, rain on
   the window, a café's murmur, festival drums and fireworks, crickets, an owl, hot-spring water, waves; and
   pieces of generative music that never repeat exactly — koto in a pentatonic garden, a slow night lo-fi, sparse
   rain piano, and a shō-like moonlit drone with bells. While she speaks, everything steps back so her voice leads.
   API: KSound.enable(bool) (from a click: browsers start sound only after one); KSound.ambience(name);
   KSound.music(name); KSound.hold(bool) (the learner's own music is on: the place's waits); KSound.volumes({ master, music, amb }); KSound.duck(bool); KSound.event(type, data). */
(function () {
  'use strict';
  let C = null;
  const S = { on: false, vol: { master: 0.85, music: 0.5, amb: 0.65 }, ambName: 'none', musName: 'off', amb: null, mus: null, timer: 0, ducked: false, held: false };
  const rnd = Math.random, pick = a => a[Math.floor(rnd() * a.length)], mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function build() {
    C = new (window.AudioContext || window.webkitAudioContext)();
    S.out = C.createDynamicsCompressor(); S.out.threshold.value = -14; S.out.knee.value = 12; S.out.ratio.value = 3; S.out.attack.value = 0.01; S.out.release.value = 0.25;
    S.master = C.createGain(); S.master.gain.value = S.vol.master; S.master.connect(S.out); S.out.connect(C.destination);
    S.mBus = C.createGain(); S.aBus = C.createGain(); S.mDuck = C.createGain(); S.aDuck = C.createGain();
    S.mBus.gain.value = S.vol.music; S.aBus.gain.value = S.vol.amb;
    S.mBus.connect(S.mDuck).connect(S.master); S.aBus.connect(S.aDuck).connect(S.master);
    // a room for everything to sound in
    S.verb = C.createConvolver(); S.verb.buffer = impulse(2.8, 2.2); S.verbOut = C.createGain(); S.verbOut.gain.value = 0.9; S.verb.connect(S.verbOut).connect(S.master);
    S.noise = { white: noiseBuf('white'), pink: noiseBuf('pink'), brown: noiseBuf('brown') };
    S.ks = new Map();
  }
  function impulse(sec, decay) {
    const n = Math.floor(C.sampleRate * sec), b = C.createBuffer(2, n, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < 80 ? i / 80 : 1); }
    return b;
  }
  function noiseBuf(kind) {
    const n = C.sampleRate * 4, b = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const w = rnd() * 2 - 1;
      if (kind === 'white') d[i] = w * 0.5;
      else if (kind === 'pink') { b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
      else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    }
    // the loop's seam, softened
    for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] = d[i] * k + d[n - 2000 + i] * (1 - k); }
    return b;
  }
  const now = () => C.currentTime;
  const gain = (v, dest) => { const g = C.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; };
  const filt = (type, f, q, dest) => { const x = C.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q != null) x.Q.value = q; if (dest) x.connect(dest); return x; };
  const pan = (p, dest) => { if (!C.createStereoPanner) return dest; const x = C.createStereoPanner(); x.pan.value = p; x.connect(dest); return x; };
  function loop(kind, dest, rate) { const s = C.createBufferSource(); s.buffer = S.noise[kind]; s.loop = true; s.loopStart = rnd() * 3; s.playbackRate.value = rate || 1; s.connect(dest); s.start(now(), rnd() * 3); return s; }
  function env(g, t, a, peak, d, sus, r, end) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(sus, t + a, d); if (end != null) { g.gain.setTargetAtTime(0, end, r); } }
  function burst(kind, t, dur, dest, peak) { const s = C.createBufferSource(); s.buffer = S.noise[kind]; const g = gain(0, dest); s.connect(g); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.start(t, rnd() * 3); s.stop(t + dur + 0.05); }
  function tone(type, f, t, dur, peak, dest, f2, attack) { const ny = C.sampleRate * 0.45; if (f > ny) return null; const o = C.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(Math.min(ny, f2), t + dur); const g = gain(0, dest); o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + (attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.start(t); o.stop(t + dur + 0.05); return o; }

  /* ---------- the sounds of places ---------- */
  // each layer: { tick(t0, t1) schedules what falls in that window, stop(t) fades it out }
  function Layer(level, verb) {
    const out = gain(0, S.aBus); out.gain.setTargetAtTime(level, now(), 1.2);
    let send = null; if (verb) { send = gain(verb, S.verb); out.connect(send); }
    const srcs = [];
    return { out, srcs, tick: null, stop(t) { out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.6); setTimeout(() => { for (const s of srcs) { try { s.stop(); } catch (e) {} } out.disconnect(); }, 3500); } };
  }
  function wind(level, lo, hi) {
    const L = Layer(level, 0.15), f = filt('bandpass', (lo + hi) / 2, 0.7, L.out), g = gain(0.5, f);
    L.srcs.push(loop('brown', g, 1)); const hiss = filt('highpass', 2500, 0.5, gain(0.05, L.out)); L.srcs.push(loop('pink', hiss));
    let next = 0;
    L.tick = (t0, t1) => { if (t0 < next) return; next = t0 + 1.5 + rnd() * 3; const k = rnd(); g.gain.setTargetAtTime(0.25 + k * 0.75, t0, 1.2); f.frequency.setTargetAtTime(lo + (hi - lo) * k, t0, 1.5); };
    return L;
  }
  function birds(level, rate) {
    const L = Layer(level, 0.35); let next = 0;
    const chirp = (t, p) => { const d = pan(p, L.out), f = 2600 + rnd() * 2200, n = 2 + Math.floor(rnd() * 5); for (let i = 0; i < n; i++) { const tt = t + i * (0.07 + rnd() * 0.05); tone('sine', f * (0.9 + rnd() * 0.2), tt, 0.06 + rnd() * 0.05, 0.12, d, f * (1.2 + rnd() * 0.4)); } };
    const song = (t, p) => { const d = pan(p, L.out); tone('sine', 1150, t, 0.7, 0.1, d, 1280, 0.15); const b = t + 0.85; tone('sine', 2300, b, 0.14, 0.12, d, 1900); tone('sine', 1700, b + 0.16, 0.26, 0.12, d, 2600); tone('sine', 2500, b + 0.46, 0.12, 0.1, d, 2200); };
    L.tick = (t0, t1) => { if (t0 < next) return; next = t0 + (2 + rnd() * 6) / rate; const p = rnd() * 1.6 - 0.8; if (rnd() < 0.25) song(t0 + 0.05, p); else chirp(t0 + 0.05, p); };
    return L;
  }
  function water(level, bright) {
    const L = Layer(level, 0.2), b = filt('bandpass', bright ? 3200 : 1800, 0.9, L.out), g = gain(0.6, b); L.srcs.push(loop('pink', g, 1));
    const low = filt('bandpass', 380, 1.5, L.out), gl = gain(0.5, low); L.srcs.push(loop('brown', gl, 1.3));
    L.tick = (t0) => { g.gain.setTargetAtTime(0.4 + rnd() * 0.5, t0, 0.05); gl.gain.setTargetAtTime(0.2 + rnd() * 0.6, t0, 0.08); };
    return L;
  }
  function clapper(level) {   // shishi-odoshi: the bamboo tips, empties, knocks on the stone
    const L = Layer(level, 0.5); let next = 0;
    L.tick = (t0) => { if (!next) next = t0 + 4 + rnd() * 6; if (t0 < next) return; next = t0 + 14 + rnd() * 10;
      const t = t0 + 0.05; const k = filt('bandpass', 950, 9, L.out); burst('white', t, 0.12, k, 1.4); tone('sine', 520, t, 0.16, 0.5, L.out, 470); tone('sine', 1250, t, 0.06, 0.15, L.out); };
    return L;
  }
  function cicadas(level, n) {
    const L = Layer(level, 0.12), bugs = [];
    for (let i = 0; i < n; i++) {
      const p = pan(rnd() * 1.4 - 0.7, L.out), e = gain(0, p), am = gain(0.5, e), o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 4300 + rnd() * 900;
      const bp = filt('bandpass', o.frequency.value, 5, am); o.connect(bp);
      const lfo = C.createOscillator(); lfo.frequency.value = 38 + rnd() * 14; const lg = gain(0.5, am.gain); lfo.connect(lg);
      o.start(); lfo.start(); L.srcs.push(o, lfo); bugs.push({ e, o, next: 0 });
    }
    L.tick = (t0) => { for (const b of bugs) { if (t0 < b.next) continue; const pulses = 5 + Math.floor(rnd() * 8), on = 0.22 + rnd() * 0.08, off = 0.12 + rnd() * 0.06; let t = t0 + 0.05;
      for (let i = 0; i < pulses; i++) { b.e.gain.setTargetAtTime(0.25, t, 0.03); b.e.gain.setTargetAtTime(0.02, t + on, 0.04); b.o.frequency.setTargetAtTime(b.o.frequency.value * (0.97 + rnd() * 0.06), t, 0.1); t += on + off; }
      b.e.gain.setTargetAtTime(0.3, t, 0.05); b.e.gain.setTargetAtTime(0, t + 1.2 + rnd(), 0.5); b.next = t + 2.5 + rnd() * 6; } };
    return L;
  }
  function chime(dest, t, base) { const d = pan(rnd() * 0.8 - 0.4, dest); const f = base || 2300 + rnd() * 600; [[1, 0.16, 2.2], [2.43, 0.07, 1.4], [3.92, 0.05, 1.0], [5.41, 0.03, 0.7]].forEach(([k, a, dur]) => tone('sine', f * k, t, dur, a, d)); }
  function chimes(level) { const L = Layer(level, 0.4); let next = 0; L.ring = t => chime(L.out, t || now() + 0.02); L.tick = (t0) => { if (t0 < next) return; next = t0 + 3 + rnd() * 9; L.ring(t0 + 0.05); if (rnd() < 0.4) L.ring(t0 + 0.3 + rnd() * 0.3); }; return L; }
  function rain(level) {
    const L = Layer(level, 0.1), hp = filt('highpass', 450, 0.5, null), lp = filt('lowpass', 6500, 0.5, L.out); hp.connect(lp); const g = gain(0.9, hp); L.srcs.push(loop('pink', g, 1));
    const rum = filt('lowpass', 220, 0.7, gain(0.5, L.out)); L.srcs.push(loop('brown', rum, 0.8));
    L.tick = (t0, t1) => { const n = Math.floor((t1 - t0) * 18); for (let i = 0; i < n; i++) { const t = t0 + rnd() * (t1 - t0); tone('sine', 2500 + rnd() * 3500, t, 0.02, 0.025 + rnd() * 0.03, pan(rnd() * 1.6 - 0.8, L.out)); } };
    return L;
  }
  function murmur(level, low, clinks) {
    const L = Layer(level, 0.3), mix = filt('lowpass', low ? 1800 : 2600, 0.7, L.out), vs = [];
    for (let i = 0; i < 6; i++) { const bp = filt('bandpass', (low ? 300 : 380) + rnd() * 600, 2 + rnd() * 2, pan(rnd() * 1.6 - 0.8, mix)), g = gain(0.2, bp); L.srcs.push(loop('brown', g, 1 + rnd() * 0.3)); vs.push({ g, bp, next: 0 }); }
    let nc = 0;
    L.tick = (t0) => { for (const v of vs) { if (t0 < v.next) continue; v.next = t0 + 0.1 + rnd() * 0.25; v.g.gain.setTargetAtTime(rnd() < 0.25 ? 0.05 : 0.2 + rnd() * 0.8, t0, 0.05); v.bp.frequency.setTargetAtTime((low ? 300 : 380) + rnd() * 700, t0, 0.1); }
      if (clinks && t0 > nc) { nc = t0 + 5 + rnd() * 10; const t = t0 + 0.05, d = pan(rnd() * 1.2 - 0.6, L.out), f = 2500 + rnd() * 500; tone('sine', f, t, 0.35, 0.05, d); tone('sine', f * 1.52, t, 0.25, 0.03, d); if (rnd() < 0.5) { tone('sine', f * 1.1, t + 0.09, 0.3, 0.04, d); } } };
    return L;
  }
  function taiko(level) {
    const L = Layer(level, 0.6), lp = filt('lowpass', 1400, 0.7, L.out); let next = 0, bar = 0, rest = 0;
    const don = (t, v) => { tone('sine', 92, t, 0.45, 0.9 * v, lp, 52); burst('brown', t, 0.18, filt('lowpass', 500, 0.7, lp), 0.8 * v); };
    const ka = (t, v) => burst('white', t, 0.03, filt('highpass', 2500, 0.7, lp), 0.5 * v);
    const PAT = [[0, 'd', 1], [0.5, 'd', 0.6], [1, 'k', 0.7], [1.5, 'd', 0.8], [2, 'd', 1], [2.75, 'd', 0.5], [3, 'k', 0.8], [3.5, 'k', 0.5]];
    L.tick = (t0) => { if (t0 < next) return; const beat = 60 / 112; if (rest > t0) { next = rest; return; }
      for (const [b, k, v] of PAT) (k === 'd' ? don : ka)(t0 + 0.05 + b * beat, v * (0.8 + rnd() * 0.3)); next = t0 + 4 * beat; bar++; if (bar % 8 === 0) rest = next + 6 + rnd() * 10; };
    return L;
  }
  function crickets(level, n) {
    const L = Layer(level, 0.25), bugs = [];
    for (let i = 0; i < n; i++) { const p = pan(rnd() * 1.6 - 0.8, L.out), e = gain(0, p), am = gain(0.5, e), o = C.createOscillator(); o.type = 'sine'; o.frequency.value = 4100 + rnd() * 700; o.connect(am);
      const lfo = C.createOscillator(); lfo.frequency.value = 28 + rnd() * 12; lfo.connect(gain(0.5, am.gain)); o.start(); lfo.start(); L.srcs.push(o, lfo); bugs.push({ e, next: rnd() * 2 }); }
    const field = filt('bandpass', 5600, 3, gain(0.04, L.out)), fg = gain(1, field); L.srcs.push(loop('white', fg, 1));
    L.tick = (t0) => { for (const b of bugs) { if (t0 < b.next) continue; let t = t0 + 0.05; const k = 2 + Math.floor(rnd() * 4); for (let i = 0; i < k; i++) { b.e.gain.setTargetAtTime(0.16, t, 0.02); b.e.gain.setTargetAtTime(0, t + 0.32, 0.05); t += 0.5; } b.next = t + 0.6 + rnd() * 3; }
      fg.gain.setTargetAtTime(0.5 + 0.5 * Math.sin(t0 * 19), t0, 0.02); };
    return L;
  }
  function owl(level) { const L = Layer(level, 0.6); let next = 0; L.tick = (t0) => { if (!next) next = t0 + 8 + rnd() * 10; if (t0 < next) return; next = t0 + 30 + rnd() * 40; const d = pan(rnd() * 1.2 - 0.6, filt('lowpass', 900, 0.7, L.out)); for (const [dt, f] of [[0, 390], [0.55, 372], [1.4, 380]]) { const t = t0 + 0.05 + dt; tone('sine', f, t, 0.42, 0.2, d, f * 0.94, 0.08); } }; return L; }
  function waves(level) {
    const L = Layer(level, 0.15), lp = filt('lowpass', 600, 0.6, L.out), g = gain(0.2, lp); L.srcs.push(loop('brown', g, 1)); const p2 = filt('bandpass', 1500, 0.5, gain(0.4, lp)); const g2 = gain(0.3, p2); L.srcs.push(loop('pink', g2, 1));
    let next = 0;
    L.tick = (t0) => { if (t0 < next) return; const per = 6 + rnd() * 4; next = t0 + per; const t = t0 + 0.05;
      g.gain.setTargetAtTime(0.9, t, per * 0.18); g.gain.setTargetAtTime(0.15, t + per * 0.45, per * 0.2); lp.frequency.setTargetAtTime(2200, t + per * 0.2, per * 0.12); lp.frequency.setTargetAtTime(450, t + per * 0.5, per * 0.2); g2.gain.setTargetAtTime(0.7, t + per * 0.3, 0.4); g2.gain.setTargetAtTime(0.1, t + per * 0.6, per * 0.15); };
    return L;
  }
  function roomTone(level, kettle) {
    const L = Layer(level, 0.05), lp = filt('lowpass', 260, 0.7, L.out); L.srcs.push(loop('brown', gain(0.6, lp), 1));
    if (kettle) { const k = filt('bandpass', 3200, 1.2, gain(0.06, L.out)); L.srcs.push(loop('pink', k, 1)); }
    L.tick = (t0, t1) => { if (!kettle) return; const n = Math.floor((t1 - t0) * 5 + rnd()); for (let i = 0; i < n; i++) tone('sine', 500 + rnd() * 700, t0 + rnd() * (t1 - t0), 0.05, 0.012, L.out, 900 + rnd() * 600); };
    return L;
  }
  function higurashi(level) {
    const L = Layer(level, 0.35); let next = 0;
    L.tick = (t0) => { if (!next) next = t0 + 1 + rnd() * 3; if (t0 < next) return; next = t0 + 7 + rnd() * 8; const d = pan(rnd() * 1.4 - 0.7, L.out), f0 = 4700 + rnd() * 400, n = 14 + Math.floor(rnd() * 8);
      for (let i = 0; i < n; i++) { const t = t0 + 0.05 + i * 0.13, k = 1 - i / n; tone('sawtooth', f0 * (1 - i * 0.004), t, 0.11, 0.035 * (0.4 + k), filt('bandpass', f0, 6, d), f0 * 0.96); } };
    return L;
  }
  function booms(level) {
    const L = Layer(level, 0.5);
    L.boom = (data) => { const t = now() + 0.35 + rnd() * 0.7, s = (data && data.size) || 1, d = pan(((data && data.x) || 0.5) * 1.6 - 0.8, L.out);
      tone('sine', 62, t, 1.4, 0.9 * s, d, 34, 0.01); burst('brown', t, 1.1, filt('lowpass', 320, 0.7, d), 1.0 * s);
      for (let i = 0; i < 26; i++) burst('white', t + 0.25 + rnd() * 1.1, 0.012, filt('highpass', 2200, 0.7, d), 0.25 + rnd() * 0.3); };
    L.tick = () => {};
    return L;
  }
  function crossing(level) {   // a Tokyo crossing's walk signal: a bird-like ピヨ・ピヨピヨ while the light is green
    const L = Layer(level, 0.3), d = pan(0.35, L.out); let next = now() + 3, left = 9;
    L.tick = t0 => { if (t0 < next) return; const t = t0 + 0.05;
      if (left <= 0) { left = 8 + Math.floor(rnd() * 5); next = t + 16 + rnd() * 14; return; }
      tone('sine', 2650, t, 0.08, 0.07, d, 2350); tone('sine', 2650, t + 0.22, 0.07, 0.06, d, 2350); tone('sine', 2650, t + 0.34, 0.07, 0.06, d, 2350);
      left--; next = t + 1.5; };
    return L;
  }
  const AMB = {
    none: () => [],
    garden: () => [wind(0.55, 250, 700), birds(1.2, 1.2), water(0.22, true), clapper(0.9)],
    room: () => [roomTone(0.36, true), birds(0.25, 0.3)],
    summer: () => [cicadas(0.7, 3), wind(0.3, 300, 800), chimes(0.6)],
    cafe: () => [rain(0.4), murmur(0.26, false, true)],
    festival: () => [murmur(0.42, true, false), taiko(0.42), booms(0.6)],
    shrine: () => [crickets(0.9, 3), wind(0.35, 200, 500), owl(0.6)],
    onsen: () => [water(0.75, false), wind(0.3, 250, 650)],
    sea: () => [waves(0.45), wind(0.15, 300, 900)],
    forest: () => [birds(1.4, 1.8), wind(0.6, 500, 1400)],
    dusk: () => [higurashi(1.4), wind(0.5, 250, 650)],
    night: () => [crickets(0.7, 2), wind(0.3, 200, 500)],
    gym: () => [roomTone(0.3, false), murmur(0.14, true, true)],
    classroom: () => [roomTone(0.3, false), birds(0.3, 0.35), wind(0.12, 300, 800)],
    city: () => [murmur(0.36, false, false), wind(0.18, 300, 900), crossing(0.5)],
    citynight: () => [murmur(0.3, true, true), wind(0.15, 250, 700), crossing(0.4)]
  };

  /* ---------- instruments ---------- */
  function ksBuffer(m) {
    if (S.ks.has(m)) return S.ks.get(m);
    const sr = C.sampleRate, f = mtof(m), N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * (m < 55 ? 3.2 : 2.4)), b = C.createBuffer(1, len, sr), d = b.getChannelData(0);
    const ring = new Float32Array(N); let prev = 0; for (let i = 0; i < N; i++) { const w = rnd() * 2 - 1; prev = prev * 0.45 + w * 0.55; ring[i] = prev; }
    const decay = Math.min(0.9985, 0.994 + (70 - m) * 0.0002); let idx = 0, last = 0;
    for (let i = 0; i < len; i++) { const a = ring[idx], nb = ring[(idx + 1) % N]; const v = (a + nb) * 0.5 * decay; ring[idx] = v; d[i] = a - last * 0.18; last = a; idx = (idx + 1) % N; }
    let mx = 0; for (let i = 0; i < len; i++) mx = Math.max(mx, Math.abs(d[i])); for (let i = 0; i < len; i++) d[i] = d[i] / (mx || 1) * (i > len - 2000 ? (len - i) / 2000 : 1);
    S.ks.set(m, b); return b;
  }
  function pluck(m, t, v, dest, bend) { const s = C.createBufferSource(); s.buffer = ksBuffer(Math.round(m)); s.playbackRate.value = Math.pow(2, (m - Math.round(m)) / 12); if (bend) { s.playbackRate.setValueAtTime(s.playbackRate.value * Math.pow(2, bend / 12), t); s.playbackRate.linearRampToValueAtTime(Math.pow(2, (m - Math.round(m)) / 12), t + 0.12); } const g = gain(v, dest); const bp = filt('peaking', 320, 1.2, g); bp.gain.value = 4; s.connect(bp); s.start(t); }
  function ep(m, t, dur, v, dest) { const f = mtof(m), car = C.createOscillator(), mod = C.createOscillator(), mg = gain(0, car.frequency), g = gain(0, dest);
    car.frequency.value = f; mod.frequency.value = f; mod.connect(mg); car.connect(g);
    mg.gain.setValueAtTime(f * 2.2, t); mg.gain.setTargetAtTime(f * 0.35, t, 0.25);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.setTargetAtTime(v * 0.45, t + 0.01, 0.5); g.gain.setTargetAtTime(0, t + dur, 0.35);
    const tine = C.createOscillator(); tine.frequency.value = f * 4.01; const tg = gain(0, dest); tine.connect(tg); tg.gain.setValueAtTime(v * 0.12, t); tg.gain.exponentialRampToValueAtTime(0.0005, t + 0.4);
    for (const o of [car, mod, tine]) { o.start(t); o.stop(t + dur + 2); } }
  function piano(m, t, v, dest) { const f = mtof(m), B = 0.0004, g = gain(0, dest), lp = filt('lowpass', 2200 + v * 4000, 0.5, g);
    for (let n = 1; n <= 6; n++) { const o = C.createOscillator(); o.frequency.value = f * n * Math.sqrt(1 + B * n * n); const pg = gain(0, lp); o.connect(pg); const a = v / Math.pow(n, 1.25), d = 2.6 / (1 + (n - 1) * 0.6) * (m < 60 ? 1.4 : 1); pg.gain.setValueAtTime(0, t); pg.gain.linearRampToValueAtTime(a, t + 0.004); pg.gain.exponentialRampToValueAtTime(0.0005, t + d); o.start(t); o.stop(t + d + 0.1); }
    g.gain.value = 1; burst('pink', t, 0.03, filt('lowpass', 1800, 0.7, g), v * 0.08); }
  function bell(m, t, v, dest) { const f = mtof(m); [[1, 1, 7], [2.71, 0.45, 4.5], [5.15, 0.22, 2.6], [8.43, 0.1, 1.5], [1.004, 0.5, 6]].forEach(([k, a, d]) => tone('sine', f * k, t, d, v * a * 0.5, dest, null, 0.003)); }
  function pad(ms, t, dur, v, dest) { const g = gain(0, dest), lp = filt('lowpass', 1300, 0.6, g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.4); g.gain.linearRampToValueAtTime(v * 0.8, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur);
    for (const m of ms) for (const det of [-6, 6]) { const o = C.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(m); o.detune.value = det + (rnd() - 0.5) * 4; const og = gain(0.5 / ms.length, lp); o.connect(og); o.start(t); o.stop(t + dur + 0.2); } }
  function kick(t, v, dest) { tone('sine', 120, t, 0.38, v, dest, 44, 0.002); }
  function snare(t, v, dest) { burst('white', t, 0.14, filt('bandpass', 1900, 0.8, dest), v * 0.5); tone('triangle', 190, t, 0.08, v * 0.3, dest, 150); }
  function hat(t, v, dest) { burst('white', t, 0.045, filt('highpass', 7500, 0.7, dest), v * 0.35); }
  function bass(m, t, dur, v, dest) { const g = gain(0, filt('lowpass', 520, 0.7, dest)); const o = C.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(m); o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.setTargetAtTime(v * 0.6, t + 0.02, 0.2); g.gain.setTargetAtTime(0, t + dur, 0.08); o.start(t); o.stop(t + dur + 0.6); }

  /* ---------- the music ---------- */
  function Track(level, verb, lp) {
    const out = gain(0, S.mBus); out.gain.setTargetAtTime(level, now(), 1.5);
    const tone_ = lp ? filt('lowpass', lp, 0.5, out) : out; const send = gain(verb, S.verb); tone_.connect(send);
    const srcs = [];
    return { out, dest: tone_, srcs, next: 0, stop(t) { out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.8); setTimeout(() => { for (const s of srcs) { try { s.stop(); } catch (e) {} } out.disconnect(); }, 5000); } };
  }
  const YO = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86];
  function koto() {
    const T = Track(0.55, 0.45, null), beat = 60 / 64; let deg = 5, bar = 0;
    const CELLS = [[1, 1, 2], [0.5, 0.5, 1, 2], [2, 2], [1, 0.5, 0.5, 2], [3, 1], [1.5, 0.5, 2], [0.5, 0.5, 0.5, 0.5, 2]];
    T.next = now() + 0.3;
    T.tick = (t0, t1) => { while (T.next < t1) { const t = T.next;
      if (bar % 2 === 0) { const root = pick([50, 57, 55, 50]); pluck(root, t, 0.5, T.dest); pluck(root + 12, t + beat * 0.02, 0.18, T.dest); if (bar % 8 === 0) pad([50, 57, 62], t, beat * 16, 0.05, T.dest); }
      if (rnd() < 0.82) { let tt = t; const cell = pick(CELLS);
        if (rnd() < 0.18) { for (let i = 0; i < 4; i++) pluck(YO[Math.min(YO.length - 1, deg + i)], tt + i * 0.07, 0.22, T.dest); }
        for (const d of cell) { const step = pick([-2, -1, -1, 0, 1, 1, 2, 3, -3]); deg = Math.max(0, Math.min(YO.length - 1, deg + step)); pluck(YO[deg], tt, 0.32 + rnd() * 0.15, T.dest, rnd() < 0.15 ? -1 : 0); if (rnd() < 0.12) pluck(YO[Math.max(0, deg - 2)], tt + 0.02, 0.15, T.dest); tt += d * beat; }
        if (rnd() < 0.5) deg = pick([0, 3, 5, 8]); }
      T.next += 4 * beat; bar++; } };
    return T;
  }
  function lofi() {
    const T = Track(0.5, 0.2, 3600), beat = 60 / 72, sw = 0.6; let bar = 0;
    const CH = [[53, [57, 60, 64, 67]], [52, [55, 59, 62, 66]], [50, [53, 57, 60, 64]], [48, [52, 55, 59, 62]], [53, [57, 60, 64, 69]], [52, [55, 59, 62, 64]], [50, [53, 57, 60, 65]], [43, [53, 57, 59, 62]]];
    const crack = filt('highpass', 2500, 0.6, gain(0.035, T.out)); T.srcs.push(loop('pink', crack, 1));
    T.next = now() + 0.3;
    T.tick = (t0, t1) => { while (T.next < t1) { const t = T.next, [b, ch] = CH[bar % CH.length], e = i => t + (i % 2 ? (Math.floor(i / 2) + sw) : i / 2) * beat;
      for (const m of ch) ep(m, t + rnd() * 0.02, beat * 1.8, 0.07, T.dest);
      if (rnd() < 0.5) for (const m of ch.slice(1)) ep(m, e(5), beat * 0.9, 0.045, T.dest);
      bass(b - 12, t, beat * 1.6, 0.28, T.dest); bass(b - 12 + (rnd() < 0.5 ? 7 : 12), e(4), beat * 0.9, 0.2, T.dest);
      if (bar % 16 > 1) { kick(t, 0.55, T.dest); kick(e(3), 0.35, T.dest); if (rnd() < 0.3) kick(e(5), 0.25, T.dest); snare(t + beat, 0.4, T.dest); snare(t + 3 * beat, 0.42, T.dest); for (let i = 0; i < 8; i++) hat(e(i), (i % 2 ? 0.35 : 0.55) * (0.7 + rnd() * 0.3), T.dest); }
      if (rnd() < 0.35) { const mel = [72, 74, 76, 79, 81]; let tt = e(2 + Math.floor(rnd() * 4)); for (let i = 0; i < 2 + Math.floor(rnd() * 3); i++) { ep(pick(mel), tt, beat * 0.6, 0.05, T.dest); tt += beat * 0.5; } }
      T.next += 4 * beat; bar++; } };
    return T;
  }
  function rainPiano() {
    const T = Track(0.5, 0.75, null), beat = 60 / 54; let bar = 0;
    const CH = [[51, [58, 62, 67, 69, 74]], [56, [60, 63, 67, 70, 72]], [48, [55, 58, 62, 63, 67]], [46, [53, 58, 60, 65, 70]]];
    T.next = now() + 0.4;
    T.tick = (t0, t1) => { while (T.next < t1) { const t = T.next, [b, ch] = CH[bar % CH.length];
      piano(b - 12, t, 0.22, T.dest); if (rnd() < 0.6) piano(b, t + 0.03, 0.12, T.dest);
      let tt = t + beat * (0.5 + rnd() * 0.5); for (const m of ch) { if (rnd() < 0.72) piano(m, tt, 0.1 + rnd() * 0.08, T.dest); tt += beat * (0.45 + rnd() * 0.35); }
      if (rnd() < 0.45) piano(pick(ch) + 12, t + beat * (2.5 + rnd()), 0.09, T.dest);
      T.next += 4 * beat; bar++; } };
    return T;
  }
  function moon() {
    const T = Track(0.9, 0.8, 2400); let k = 0;
    const CL = [[62, 64, 69, 71, 76], [60, 62, 67, 69, 74], [62, 67, 69, 72, 74], [57, 62, 64, 69, 71]];
    T.next = now() + 0.3;
    T.tick = (t0, t1) => { while (T.next < t1) { const t = T.next, cl = CL[k % CL.length];
      pad(cl, t, 9, 0.09, T.dest);
      if (rnd() < 0.7) bell(pick([74, 79, 81, 86]), t + 1 + rnd() * 4, 0.13, T.dest);
      if (rnd() < 0.6) { let tt = t + 2 + rnd() * 3; for (let i = 0; i < 2 + Math.floor(rnd() * 3); i++) { pluck(pick([50, 55, 57, 62, 64, 67]), tt, 0.25, T.dest); tt += 0.5 + rnd() * 0.9; } }
      T.next += 8; k++; } };
    return T;
  }
  function gym() {   // four on the floor at 124 bpm: off-beat bass, claps, stabs and an arpeggio for the second half
    const T = Track(0.42, 0.12, 8000), beat = 60 / 124; let bar = 0;
    const CH = [[45, [57, 60, 64]], [41, [57, 60, 65]], [36, [55, 60, 64]], [43, [55, 59, 62]]];
    T.next = now() + 0.3;
    T.tick = (t0, t1) => { while (T.next < t1) { const t = T.next, [b, ch] = CH[Math.floor(bar / 2) % CH.length], drop = bar % 16 < 14;
      for (let i = 0; i < 4; i++) { const tb = t + i * beat; if (drop || i < 2) kick(tb, 0.7, T.dest); hat(tb + beat / 2, 0.55, T.dest); if (i % 2) hat(tb + beat * 0.75, 0.25, T.dest); bass(b + (i % 2 ? 12 : 0), tb + beat / 2, beat * 0.42, 0.26, T.dest); }
      if (drop) { snare(t + beat, 0.32, T.dest); snare(t + 3 * beat, 0.34, T.dest); }
      if (bar % 4 !== 3) for (const k of [0, 1.5, 2.5]) for (const m of ch) ep(m + 12, t + k * beat + 0.01, beat * 0.35, 0.03, T.dest);
      if (bar % 8 >= 4) for (let i = 0; i < 8; i++) pluck(ch[(i * 2) % 3] + 24, t + i * beat / 2, 0.1, T.dest);
      T.next += 4 * beat; bar++; } };
    return T;
  }
  function citypop() {   // Fmaj7 | E7 | Am7 | Gm7 C7 at 104 bpm: electric piano, a busy bass and a bell melody now and then
    const T = Track(0.46, 0.22, 6500), beat = 60 / 104; let bar = 0;
    const BARS = [[[41, [57, 60, 64, 65]]], [[40, [56, 59, 62, 64]]], [[45, [55, 60, 64, 67]]], [[43, [53, 58, 62, 65]], [48, [52, 58, 62, 64]]]];
    T.next = now() + 0.3;
    T.tick = (t0, t1) => { while (T.next < t1) { const t = T.next, chs = BARS[bar % 4];
      chs.forEach(([b, ch], j) => { const s = t + j * 2 * beat, whole = chs.length === 1;
        for (const m of ch) { ep(m, s + 0.01, beat * 0.9, 0.045, T.dest); if (whole) ep(m, s + beat * 1.5, beat * 0.4, 0.03, T.dest); }
        bass(b - 12, s, beat * 0.45, 0.3, T.dest); bass(b, s + beat * 0.5, beat * 0.2, 0.18, T.dest); if (whole) { bass(b - 12, s + beat * 2, beat * 0.45, 0.26, T.dest); bass(b - 5, s + beat * 3.5, beat * 0.3, 0.2, T.dest); } });
      kick(t, 0.55, T.dest); kick(t + beat * 2, 0.5, T.dest); if (rnd() < 0.4) kick(t + beat * 2.5, 0.3, T.dest);
      snare(t + beat, 0.36, T.dest); snare(t + 3 * beat, 0.38, T.dest);
      for (let i = 0; i < 8; i++) hat(t + i * beat / 2, i % 2 ? 0.28 : 0.42, T.dest);
      if (bar % 2 === 0 && rnd() < 0.7) { let tt = t + beat * (0.5 + Math.floor(rnd() * 2)); for (let i = 0; i < 3 + Math.floor(rnd() * 3); i++) { bell(pick([72, 74, 76, 79, 81, 84]), tt, 0.07, T.dest); tt += beat * pick([0.5, 0.5, 1]); } }
      T.next += 4 * beat; bar++; } };
    return T;
  }
  function school() {   // a bright marimba-like arpeggio over C, G, Am, F at 92 bpm
    const T = Track(0.45, 0.3, 5000), beat = 60 / 92; let bar = 0;
    const CH = [[48, [60, 64, 67]], [43, [59, 62, 67]], [45, [60, 64, 69]], [41, [60, 65, 69]]];
    T.next = now() + 0.3;
    T.tick = (t0, t1) => { while (T.next < t1) { const t = T.next, [b, ch] = CH[bar % 4];
      piano(b, t, 0.16, T.dest); piano(b + 7, t + beat * 2, 0.1, T.dest);
      const arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2], ch[1], ch[0] + 12, ch[2]];
      for (let i = 0; i < 8; i++) if (rnd() < 0.9) pluck(arp[i] + 12, t + i * beat / 2, 0.16 + (i % 2 ? 0 : 0.05), T.dest);
      if (bar % 2 === 0) kick(t, 0.25, T.dest); for (let i = 0; i < 8; i++) hat(t + i * beat / 2, 0.12, T.dest);
      if (bar % 4 === 3 && rnd() < 0.6) bell(pick([79, 84, 88]), t + beat * 3, 0.06, T.dest);
      T.next += 4 * beat; bar++; } };
    return T;
  }
  /* ---------- the kitchen's own music: a composed piece (its themes written out, small changes each time round) ---------- */
  function marimba(m, t, v, dest) { const f = mtof(m), g = gain(1, dest); tone('sine', f, t, m < 60 ? 0.9 : 0.6, v, g, null, 0.003); tone('sine', f * 3.93, t, 0.12, v * 0.28, g, null, 0.002); tone('sine', f * 9.2, t, 0.035, v * 0.1, g, null, 0.001); }
  function flute(m, t, dur, v, dest) {   // a soft bamboo-flute voice: a little breath, the shake coming in late
    const f = mtof(m), g = gain(0, filt('lowpass', 3200, 0.5, dest)), end = t + dur;
    const vib = C.createOscillator(), vg = gain(0, null); vib.frequency.value = 5.1; vib.connect(vg); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.5, dur));
    for (const [k, a] of [[1, 1], [2, 0.16], [3, 0.06]]) { const o = C.createOscillator(); o.frequency.setValueAtTime(f * k * 0.985, t); o.frequency.linearRampToValueAtTime(f * k, t + 0.06); vg.connect(o.frequency); const og = gain(a, g); o.connect(og); o.start(t); o.stop(end + 0.4); }
    vib.start(t); vib.stop(end + 0.4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.07); g.gain.setTargetAtTime(v * 0.75, t + 0.1, 0.25); g.gain.setTargetAtTime(0, end - 0.05, 0.07);
    burst('pink', t, 0.09, filt('bandpass', f * 2, 1.5, dest), v * 0.25); }
  const tuned = m => { const p = C.sampleRate / mtof(m); return m + 12 * Math.log2((Math.max(2, Math.round(p)) - 0.5) / p); };   // the string model is a whole number of samples long: put the note back in tune
  const kotoN = (m, t, v, dest, bend) => { const s = C.createBufferSource(), r = Math.pow(2, (tuned(m) - m) / 12), g = gain(v, dest); s.buffer = ksBuffer(m); s.playbackRate.setValueAtTime(bend ? r * Math.pow(2, bend / 12) : r, t); if (bend) s.playbackRate.linearRampToValueAtTime(r, t + 0.12); const bp = filt('peaking', 320, 1.2, g); bp.gain.value = 4; s.connect(bp); s.start(t); };
  function board(t, v, dest) { tone('sine', 410, t, 0.07, v * 0.5, dest, 330, 0.001); burst('white', t, 0.035, filt('bandpass', 1500, 2.5, dest), v * 0.9); }   // a knife on the chopping board
  /* a theme: one list per bar of [note or 0 for a rest, beats] */
  const play = (bar, t, beat, fn) => { let b = 0; bar.forEach(([m, d], i) => { if (m) fn(m, t + b * beat, d * beat, i); b += d; }); };

  function asa() {   // 朝の台所, Morning kitchen: G major without its 4th and 7th, 96 bpm; koto, marimba, flute, the chopping board
    const T = Track(0.5, 0.22, 9000), beat = 60 / 96; let bar = 0, round = 0;
    const A = [[[74, .5], [76, .5], [74, 1], [71, 1], [69, .5], [71, .5]], [[67, 1.5], [69, .5], [71, 2]], [[64, .5], [67, .5], [69, 1], [71, .5], [69, .5], [67, 1]], [[69, 2.5], [62, .5], [67, .5], [69, .5]],
      [[71, 1], [74, 1], [76, .5], [74, .5], [71, 1]], [[76, 1.5], [74, .5], [71, 2]], [[69, .5], [71, .5], [74, 1], [71, .5], [69, .5], [67, .5], [64, .5]], [[67, 4]]];
    const B = [[[76, 1], [79, 1], [76, .5], [74, .5], [76, 1]], [[74, 1.5], [71, .5], [69, 2]], [[71, .5], [74, .5], [74, 1], [71, .5], [69, .5], [71, 1]], [[67, 3], [67, .5], [69, .5]],
      [[71, 1], [76, 1], [74, .5], [71, .5], [69, 1]], [[74, 1], [76, .5], [74, .5], [69, 1], [71, 1]], [[67, 4]], [[0, 4]]];
    const CA = [[43, [59, 62, 67, 69]], [40, [59, 62, 64, 67]], [48, [59, 60, 64, 67]], [50, [57, 62, 64, 66]], [47, [57, 59, 62, 66]], [40, [59, 62, 64, 67]], [45, [57, 60, 62, 67]], [43, [59, 62, 64, 67]]];
    const CB = [[48, [59, 60, 64, 67]], [50, [57, 60, 62, 66]], [47, [57, 59, 62, 66]], [40, [59, 62, 64, 67]], [48, [59, 60, 64, 67]], [50, [57, 60, 62, 66]], [43, [59, 62, 64, 67]], [50, [57, 60, 62, 67]]];
    const FORM = ['A', 'a', 'B', 'a', '-'];   // koto alone with the marimba; with the flute; the bridge; the theme again; a rest from the tune
    T.next = now() + 0.3;
    T.tick = (t0, t1) => { while (T.next < t1) { const t = T.next, k = bar % 8, part = FORM[round % FORM.length], first = round === 0, [b, ch] = (part === 'B' ? CB : CA)[k], rest = part === '-';
      const sw = i => t + (Math.floor(i / 2) + (i % 2 ? 0.56 : 0)) * beat, hum = () => rnd() * 0.012;
      bass(b, t, beat * 1.3, 0.3, T.dest); bass(b + (k % 2 ? 12 : 7), sw(4), beat * 0.8, 0.2, T.dest); if (!first && k % 2) bass(b + 7, sw(7), beat * 0.4, 0.14, T.dest);
      pad([ch[0], ch[2], ch[3]], t - 0.05 < t0 ? t : t - 0.05, beat * 4.6, 0.075, T.dest);
      const PAT = k % 2 ? [0, 2, 1, 3, 2, 1, 3, 2] : [0, 1, 2, 3, 2, 3, 1, 2];
      PAT.forEach((n, i) => { if (i % 2 || rnd() < 0.75) marimba(ch[n], sw(i) + hum(), (i % 2 ? 0.2 : 0.15) * (rest ? 1.2 : 1), T.dest); });
      if (!rest) play(part === 'B' ? B[k] : A[k], t, beat, (m, tt, d, i) => { const at = tt + hum();
        kotoN(m, at, 0.4 + (i ? 0 : 0.06), T.dest, d >= 1.5 && rnd() < 0.3 ? -1 : 0); if (d >= 1.5) kotoN(m - 12, at + 0.015, 0.16, T.dest);
        if (part === 'a') flute(m + 12, at, d * 0.92, 0.045, T.dest); });
      else if (k % 4 === 3) [79, 76, 74, 71, 69].forEach((m, i) => kotoN(m, sw(4) + i * 0.09, 0.24 - i * 0.02, T.dest));
      if (part === 'B' && k === 7) [62, 64, 67, 69, 71, 74, 76].forEach((m, i) => kotoN(m, t + beat * 2 + i * 0.1, 0.18 + i * 0.02, T.dest));
      if (!first || k > 3) { const chop = k % 4 === 3 ? [2, 3, 4, 5, 6, 7] : [2, 3, 6]; chop.forEach((i, n) => board(sw(i) + hum(), 0.13 + (n % 2 ? 0 : 0.04), T.dest)); for (let i = 0; i < 8; i++) hat(sw(i), i % 2 ? 0.09 : 0.15, T.dest); }
      if (k === 0) bell(86, t, 0.05, T.dest);
      T.next += 4 * beat; if (++bar % 8 === 0) round++; } };
    return T;
  }
  const MUSIC = { off: null, koto, lofi, asa, piano: rainPiano, moon, gym, citypop, school };

  /* ---------- running it ---------- */
  function tick() {
    if (!C || C.state !== 'running') return;
    const t0 = now(), t1 = t0 + 0.3;
    if (S.amb) for (const L of S.amb) { try { L.tick && L.tick(t0, t1); } catch (e) { console.warn('KSound amb', e); } }
    if (S.mus) { try { S.mus.tick(t0, t1); } catch (e) { console.warn('KSound music', e); } }
  }
  function startAmb() { if (S.amb) for (const L of S.amb) L.stop(now()); S.amb = (AMB[S.ambName] || AMB.none)(); }
  function startMus() { if (S.mus) S.mus.stop(now()); S.mus = !S.held && MUSIC[S.musName] ? MUSIC[S.musName]() : null; }
  const K = {
    enable(on) {
      on = !!on;
      if (on && !C) { try { build(); } catch (e) { console.warn('KSound: no audio here', e); return false; } }
      S.on = on;
      if (!C) return false;
      if (on) { C.resume(); if (!S.timer) S.timer = setInterval(tick, 80); startAmb(); startMus(); }
      else { if (S.amb) for (const L of S.amb) L.stop(now()); if (S.mus) S.mus.stop(now()); S.amb = null; S.mus = null; setTimeout(() => { if (!S.on && C) C.suspend(); }, 1500); }
      return true;
    },
    ambience(name) { if (name === S.ambName) return; S.ambName = AMB[name] ? name : 'none'; if (S.on && C) startAmb(); },
    music(name) { if (name === S.musName) return; S.musName = MUSIC[name] !== undefined ? name : 'off'; if (S.on && C) startMus(); },
    /** The learner's own music (their background songs, the radio) leads: the place's music waits, silent, and comes back after. The place's other sounds go on. */
    hold(on) { on = !!on; if (on === S.held) return; S.held = on; if (S.on && C) startMus(); },
    volumes(v) { Object.assign(S.vol, v || {}); if (!C) return; const t = now(); S.master.gain.setTargetAtTime(S.vol.master, t, 0.1); S.mBus.gain.setTargetAtTime(S.vol.music, t, 0.1); S.aBus.gain.setTargetAtTime(S.vol.amb, t, 0.1); },
    duck(on) { if (!C || S.ducked === !!on) return; S.ducked = !!on; const t = now(); S.mDuck.gain.setTargetAtTime(on ? 0.3 : 1, t, on ? 0.12 : 0.5); S.aDuck.gain.setTargetAtTime(on ? 0.6 : 1, t, on ? 0.15 : 0.6); },
    event(type, data) { if (!S.on || !S.amb) return; for (const L of S.amb) { if (type === 'flash' && L.boom) L.boom(data); if (type === 'chime' && L.ring) L.ring(); } },
    get on() { return S.on; }, get held() { return S.held; }, get track() { return S.musName; }, get playing() { return !!(S.on && S.mus); }, get state() { return C ? C.state : 'none'; },
    AMB: Object.keys(AMB), MUSIC: Object.keys(MUSIC),
    // for checking the sound without speakers: render a few seconds of a place or a piece offline
    async render(kind, name, sec) {
      const sr = 22050, off = new OfflineAudioContext(2, sr * sec, sr), keep = C, keepS = Object.assign({}, S);
      C = off; S.out = off.destination; S.master = gain(1, off.destination); S.mBus = gain(1, S.master); S.aBus = gain(1, S.master); S.mDuck = S.mBus; S.aDuck = S.aBus; S.verb = off.createConvolver(); S.verb.buffer = impulse(2.8, 2.2); S.verb.connect(S.master); S.noise = { white: noiseBuf('white'), pink: noiseBuf('pink'), brown: noiseBuf('brown') }; S.ks = new Map();
      let gen = kind === 'amb' ? AMB[name]() : [MUSIC[name]()];
      for (let t = 0; t < sec; t += 0.1) { for (const L of gen) L.tick && L.tick(t, Math.min(sec, t + 0.3)); }
      if (kind === 'amb' && name === 'festival') gen.forEach(L => L.boom && [1, 3].forEach(() => {}));
      const buf = await off.startRendering();
      C = keep; Object.assign(S, keepS);
      const d = buf.getChannelData(0); let ss = 0, pk = 0; for (let i = 0; i < d.length; i++) { ss += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); }
      return { rms: Math.sqrt(ss / d.length), peak: pk };
    }
  };
  window.KSound = K;
})();
