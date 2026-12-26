/* ---------- 63-live: Kotohana blinks and looks around ----------
   Her faces are still pictures. This lays small patches over the eyes of the one being shown: half closed, closed, looking
   left, right or down (data/kotohana/eyes/<outfit>.js, one small picture per outfit, made from her own art by
   tools/kotohana-eyes.py). The art itself is never touched, and a face drawn with an eye shut has no patches and stays still.
   KLive.Mind decides when: blinks come at uneven gaps, some double, some only half; now and then she glances at her words,
   or aside while she thinks, and comes back to you. Nothing runs between two movements: one timer waits for the next.
   Still when the device asks for less motion, when the learner turned it off (Talk), and while the page is hidden.
   Her places (places-src/index.html) use this same file for the pictures and Mind for the 3D model. */
'use strict';

const KLive = {
  V: { /*EYES*/ },                       // outfit → the version of its patches (filled in by tools/build.js)
  BASE: 'data/',
  rnd: Math.random,
  speaking: false,
  off: false,                            // set by her places when the learner turned this off in the game
  STATE: { half: 0, shut: 1, L: 2, R: 3, D: 4 },
  /** How each mood behaves; what is not named here is an easy, attentive face.
      gap: usual time between blinks (s); look: usual time between glances; hold: how long one lasts; to: where, weighted
      (T = toward her words, A = aside, away from them, D = down). */
  EASY: { gap: 3.6, look: 7, hold: [0.45, 1.1], to: 'TTTD' },
  WAYS: {
    thinking: { gap: 4.2, look: 3.2, hold: [1.1, 2.4], to: 'AATD' }, confused: { gap: 3, look: 3.6, hold: [0.7, 1.6], to: 'AATD' },
    explain: { gap: 3.4, look: 4.6, hold: [0.6, 1.3], to: 'TTTTD' }, neutral: { gap: 3.8, look: 8 },
    listening: { gap: 4.6, look: 12, hold: [0.4, 0.8] }, curious: { gap: 4, look: 9 }, welcome: { gap: 3.4, look: 9 },
    embarrassed: { gap: 2.4, look: 3, hold: [0.6, 1.5], to: 'DDAA' }, shy: { gap: 2.6, look: 3.4, hold: [0.8, 1.8], to: 'DDA' },
    nervous: { gap: 1.9, look: 2.8, hold: [0.35, 0.8], to: 'ATDA' }, worried: { gap: 2.6, look: 5, to: 'TAD' }, sorry: { gap: 3, look: 4.5, hold: [0.8, 1.8], to: 'DDD' },
    sad: { gap: 4.4, look: 5, hold: [1, 2.2], to: 'DDA' }, moved: { gap: 2.3, look: 7, to: 'D' }, strict: { gap: 5.2, look: 14, to: 'T' }, determined: { gap: 5, look: 14, to: 'T' },
    pouting: { gap: 3.6, look: 4, hold: [0.9, 2], to: 'AAD' }, smug: { gap: 4.4, look: 7, to: 'AT' }, exasperated: { gap: 3.8, look: 5, hold: [0.8, 1.8], to: 'AAD' },
    shocked: { gap: 5.5, look: 20, to: 'T' }, surprised: { gap: 4.4, look: 12, to: 'T' }, excited: { gap: 2.8, look: 7 }, celebrate: { gap: 3, look: 10 }, laugh: { gap: 3.2, look: 10 }
  },
  way(mood) { return Object.assign({}, this.EASY, this.WAYS[mood]); },

  /** When she moves. at(now, says) gives her state at a moment (ms): lid 0 open, 0.5, 1 closed; look '' at you, or T, A, D;
      next: how long it stays so (ms). */
  Mind: class {
    constructor(mood, now, rnd) { this.rnd = rnd || KLive.rnd; this.lid = 0; this.look = ''; this.q = []; this.mood = ''; this.set(mood, now); }
    /** Another face: her eyes come to rest on you, with a blink soon after, as people do when their expression changes. */
    set(mood, now) {
      this.mood = mood; this.w = KLive.way(mood); this.lid = 0; this.look = ''; this.q = [];
      this.blinkAt = now + 500 + this.rnd() * 1400; this.lookAt = now + 1500 + this.gap(this.w.look);
    }
    /** An uneven gap (ms) around a usual one: mostly near it, now and then much longer, never regular. */
    gap(s) {
      const g = Math.sqrt(-2 * Math.log(1 - this.rnd() * 0.9999)) * Math.cos(2 * Math.PI * this.rnd());
      return 1000 * Math.min(s * 2.6, Math.max(s * 0.32, s * Math.exp(g * 0.45 - 0.1)));
    }
    /** One blink from t: closing is quicker than opening. */
    blink(t, part) {
      const shut = 55 + this.rnd() * 45;
      if (part) { this.q.push([t, 0.5], [t + 70 + this.rnd() * 40, 0]); return this.q[this.q.length - 1][0]; }
      this.q.push([t, 0.5], [t + 45, 1], [t + 45 + shut, 0.5], [t + 45 + shut + 70, 0]);
      return t + 115 + shut;
    }
    at(now, says) {
      const w = this.w;
      if (!this.q.length && now >= this.blinkAt) {
        const r = this.rnd(); let end = this.blink(now, r < 0.12);
        if (r > 0.86) end = this.blink(end + 90 + this.rnd() * 110);                  // a double blink
        this.blinkAt = end + this.gap(w.gap * (says ? 0.75 : 1));                      // people blink more while they speak
      }
      while (this.q.length && this.q[0][0] <= now) this.lid = this.q.shift()[1];
      if (now >= this.lookAt) {
        if (this.look) { this.look = ''; this.lookAt = now + this.gap(w.look * (says ? 1.3 : 1)); }
        else {
          this.look = w.to[Math.floor(this.rnd() * w.to.length)] || 'T';
          this.lookAt = now + 1000 * (w.hold[0] + this.rnd() * (w.hold[1] - w.hold[0]));
          if (!this.q.length && this.lid === 0 && this.rnd() < 0.3) { this.blink(now); this.lid = this.q.shift()[1]; this.blinkAt = Math.max(this.blinkAt, now + 1200); }   // eyes often blink as they move
        }
      }
      return { lid: this.lid, look: this.look, next: Math.max(16, Math.min(this.q.length ? this.q[0][0] : this.blinkAt, this.lookAt) - now) };
    }
  },

  /* ----- on her pictures ----- */
  /** Whether she may move now. */
  on() {
    if (this.off) return false;
    try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) {}
    return !(typeof Game !== 'undefined' && Game.p && Game.p.settings && Game.p.settings.khLive === false);
  },
  _p: {}, acts: new Map(), _t: null,
  now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); },
  /** The patches of an outfit, read once: resolves to {c, f, img}, or null when there are none for this version of her pictures. */
  load(id, packV) {
    if (!this.V[id]) return Promise.resolve(null);
    if (!this._p[id]) this._p[id] = new Promise(res => {
      const s = document.createElement('script'), no = () => { s.remove(); delete this._p[id]; res(null); };
      s.src = this.BASE + 'kotohana/eyes/' + id + '.js?v=' + this.V[id]; s.async = true; s.onerror = no;
      s.onload = () => {
        const d = (window.KEYES || {})[id]; if (!d || (packV && d.v !== packV)) { res(null); return; }      // her pictures were redrawn since: wait for new patches
        const img = new Image(); img.onload = () => res({ c: d.c, f: d.f, img }); img.onerror = no; img.src = d.src; d.src = '';
      };
      document.head.appendChild(s);
    });
    return this._p[id];
  },
  /** Her face `mood` of an outfit is now in `img`: her eyes live from here on. `key` is what stays the same when her face
      changes (a stage with two crossfading pictures); o: {v: the version of the outfit's pictures, words: where her words are ('R', 'L' or 'D', or a function), fade: ms to wait for the crossfade}. */
  show(key, img, id, mood, o) {
    o = o || {};
    let a = this.acts.get(key);
    if (!img || !id || !this.V[id] || !this.on()) { if (a) this.drop(key); return; }
    if (a) this.wipe(a); else this.acts.set(key, a = { cv: null, born: this.now() });
    const from = this.now() + (o.fade || 0);
    a.img = img; a.id = id; a.face = mood; a.words = o.words || 'R'; a.from = from; a.set = null; a.drawn = '';
    if (a.mind) a.mind.set(mood, from); else a.mind = new this.Mind(mood, from);
    this.load(id, o.v).then(S => { if (a.img === img && a.id === id && a.face === mood) { a.set = S; if (S && S.f[mood]) this.wake(); else if (this.acts.get(key) === a) this.drop(key); } });
  },
  drop(key) { const a = this.acts.get(key); if (a) { if (a.cv) a.cv.remove(); this.acts.delete(key); } },
  wipe(a) { if (a.cv && a.drawn) a.cv.getContext('2d').clearRect(0, 0, a.cv.width, a.cv.height); a.drawn = ''; },
  /** Which patch shows a state: the lid first, then the glance, when this face has room for it on that side. */
  pick(st, can, words) {
    if (st.lid >= 1) return 'shut';
    if (st.lid > 0) return 'half';
    const w = words === 'L' || words === 'D' ? words : 'R', side = w === 'L' ? 'L' : 'R', to = st.look === 'T' ? w : st.look === 'A' ? (side === 'R' ? 'L' : 'R') : st.look;
    if (to === 'L') return can & 1 ? 'L' : '';
    if (to === 'R') return can & 2 ? 'R' : '';
    return to === 'D' ? 'D' : '';
  },
  /** The patch layer: a canvas right after the picture, the same size and place, fitted the same way. */
  layer(a) {
    const im = a.img, cs = getComputedStyle(im);
    if (!a.cv) { a.cv = document.createElement('canvas'); a.cv.className = 'kh-eyes'; a.cv.setAttribute('aria-hidden', 'true'); }
    const c = a.cv;
    if (c.width !== im.naturalWidth || c.height !== im.naturalHeight) { c.width = im.naturalWidth; c.height = im.naturalHeight; a.drawn = ''; }
    if (c.previousElementSibling !== im) im.after(c);
    const s = c.style, px = n => n + 'px', b = parseFloat(cs.borderTopWidth) || 0;
    s.left = px(im.offsetLeft); s.top = px(im.offsetTop); s.width = px(im.offsetWidth); s.height = px(im.offsetHeight);
    s.objectFit = cs.objectFit; s.objectPosition = cs.objectPosition; s.borderRadius = cs.borderRadius; s.border = b ? b + 'px solid transparent' : '0';
    return c;
  },
  paint(a, what) {
    if (what === a.drawn) return;
    if (!what) { this.wipe(a); return; }
    const im = a.img; if (!im.naturalWidth) return;
    const c = this.layer(a), g = c.getContext('2d'), f = a.set.f[a.face], [cw, ch] = a.set.c, s = this.STATE[what];
    g.clearRect(0, 0, c.width, c.height);
    for (let n = 0; n < 2; n++) g.drawImage(a.set.img, (n * 5 + s) * cw, f[0] * ch, cw, ch, f[2 + n * 2], f[3 + n * 2], cw, ch);
    a.drawn = what;
  },
  /** Every face moved to where it should be now, and the timer set for the next movement. */
  wake() {
    clearTimeout(this._t); this._t = null;
    if (!this.acts.size || document.hidden) return;
    const now = this.now(), on = this.on(); let next = Infinity;
    for (const [key, a] of this.acts) {
      if (!on || (!a.img.isConnected && (a.seen || now - a.born > 20000))) { this.drop(key); continue; }
      if (!a.set) continue;                                                             // its patches are still on the way
      if (a.img.isConnected) a.seen = true;
      if (now < a.from) { next = Math.min(next, a.from - now); continue; }
      const st = a.mind.at(now, this.speaking), there = a.img.isConnected && a.img.offsetWidth > 0;
      this.paint(a, there ? this.pick(st, a.set.f[a.face][1], typeof a.words === 'function' ? a.words() : a.words) : '');
      next = Math.min(next, there ? st.next : Math.max(400, st.next));
    }
    if (next < Infinity) this._t = setTimeout(() => this.wake(), Math.ceil(next));
  },
  init() {
    if (typeof document === 'undefined' || !document.addEventListener) return;
    document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(this._t); this._t = null; } else this.wake(); });
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', () => { for (const a of this.acts.values()) if (a.cv && a.drawn && a.img.isConnected) this.layer(a); });
    if (typeof Bus !== 'undefined') Bus.on('speaking', v => { this.speaking = !!v; });
  }
};
KLive.init();
