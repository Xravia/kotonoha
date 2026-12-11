/* The bridge between the game and Kotohana's places. The game opens this page in its places overlay as
   places/index.html#embed=1&xp=<the learner's XP>&place=<a place to open>. Then:
   · XP earned here is sent to the game (and counts there like any other);
   · a place opens once the learner's XP reaches its outfit's (from data/kotohana/index.js);
   · her voice can be the game's own (Settings › Voice: Kokoro, ElevenLabs, AivisSpeech…), asked of the game line by line;
   · the tea room's talk is the game's Talk, with the AI;
   · Escape closes an open place, then the overlay.
   Opened on its own (no #embed=1), the page works as it always did. */
(function () {
  'use strict';
  const q = new URLSearchParams(location.hash.replace(/^#/, ''));
  const embed = q.get('embed') === '1' && window.parent && window.parent !== window;
  const KT = window.KT = {
    embed, xp: Math.max(0, +q.get('xp') || 0), place: q.get('place') || '',
    idx() { return (window.KH_INDEX && window.KH_INDEX.outfits) || []; },
    outfit(id) { return this.idx().find(o => o.id === id) || null; },
    /** The XP a place needs: its outfit's. */
    need(pl) { const o = this.outfit(pl.outfit); return o ? (o.at || 0) : 0; },
    locked(pl) { return this.embed && pl.kind !== 'soon' && this.xp < this.need(pl); },
    packV(o) { const r = this.outfit(o); return r && r.v ? r.v : '1'; },
    post(m) { if (this.embed) try { window.parent.postMessage(Object.assign({ kt: 1 }, m), '*'); } catch (e) {} },
    xpAdd(n, why) { n = Math.round(n || 0); if (n <= 0) return; this.xp += n; this.post({ type: 'xp', n, why: why || '' }); },
    gameVoice() { const s = document.getElementById('voiceSel'); return this.embed && !!s && s.value === 'game'; },
    _w: {}, _n: 0,
    /** Asks the game to say a line in its voice; resolves when it has finished (or after 20 s). */
    say(text) {
      if (!this.embed) return Promise.resolve(false);
      const id = ++this._n; this.post({ type: 'say', id, text });
      return new Promise(res => { this._w[id] = res; setTimeout(() => { if (this._w[id]) { delete this._w[id]; res(false); } }, 20000); });
    }
  };
  if (!embed) return;
  document.documentElement.classList.add('kt-embed');
  window.addEventListener('message', e => {
    const m = e.data; if (!m || !m.kt) return;
    if (m.type === 'said' && KT._w[m.id]) { const r = KT._w[m.id]; delete KT._w[m.id]; r(true); }
    if (m.type === 'xp' && typeof m.xp === 'number') KT.xp = m.xp;
  });
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const s = document.querySelector('.kp-sheet.open'), x = s && s.querySelector('[data-x="close"]');
    if (x) x.click(); else KT.post({ type: 'close' });
  });
  document.addEventListener('DOMContentLoaded', () => {   // the way back to the game, at the start of the page's top row
    const row = document.querySelector('.top .row'); if (!row) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'kt-back'; b.title = 'Back to the game (Escape)';
    b.innerHTML = '<span lang="ja">言の葉</span> ← Back'; b.onclick = () => KT.post({ type: 'close' }); row.prepend(b);
  });
  window.addEventListener('load', () => {
    KT.post({ type: 'ready' });
    if (KT.place) setTimeout(() => { const b = document.querySelector('.kp-card[data-id="' + KT.place + '"]'); if (b) b.click(); }, 450);
  });
  const st = document.createElement('style');
  st.textContent = '.kt-embed .top h1, .kt-embed .top .lead, .kt-embed #play, .kt-embed #stop, .kt-embed details.demo, .kt-embed .compose { display: none !important; }'
    + ' .kt-embed .top { padding-top: 10px; } .kt-embed .kp-card.locked { filter: grayscale(0.7); opacity: 0.7; }'
    + ' .kt-back { background: #263a7a; color: #fff; border-radius: 99px; padding: 6px 14px; font-weight: 600; } .kt-back span { font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; margin-right: 4px; }';
  document.head.appendChild(st);
})();
