/* The bridge between the game and Kotohana's places. The game opens this page in its places overlay as
   places/index.html#embed=1&xp=<the learner's XP>&place=<a place to open> (&ny=<a part of the New Year corner>: straight
   into it, open to everyone in its season). Then:
   · XP earned here is sent to the game (and counts there like any other);
   · a place opens once the learner's XP reaches its outfit's (from data/kotohana/index.js);
   · her voice can be the game's own (Settings › Voice: Kokoro, ElevenLabs, AivisSpeech…), asked of the game line by line;
   · while the learner's own music plays in the game (background songs, the radio), the place's music waits;
   · the tea room's talk is the game's Talk, with the AI;
   · Escape closes an open place, then the overlay;
   · her story across the places knows the learner's name, and the game keeps a copy of it in its save (and gives its ending's XP).
   Opened on its own (no #embed=1), the page works as it always did. */
(function () {
  'use strict';
  const q = new URLSearchParams(location.hash.replace(/^#/, ''));
  const embed = q.get('embed') === '1' && window.parent && window.parent !== window;
  const KT = window.KT = {
    embed, xp: Math.max(0, +q.get('xp') || 0), place: q.get('place') || '', ny: /^[a-z]{4,8}$/.test(q.get('ny') || '') ? q.get('ny') : '', bgm: false, me: null, meArc: null,
    idx() { return (window.KH_INDEX && window.KH_INDEX.outfits) || []; },
    outfit(id) { return this.idx().find(o => o.id === id) || null; },
    /** The XP a place needs: its outfit's. */
    need(pl) { const o = this.outfit(pl.outfit); return o ? (o.at || 0) : 0; },
    locked(pl) { if (this.ny && pl.newyear) return false; return this.embed && pl.kind !== 'soon' && this.xp < this.need(pl); },
    packV(o) { const r = this.outfit(o); return r && r.v ? r.v : '1'; },
    post(m) { if (this.embed) try { window.parent.postMessage(Object.assign({ kt: 1 }, m), '*'); } catch (e) {} },
    xpAdd(n, why) { n = Math.round(n || 0); if (n <= 0) return; this.xp += n; this.post({ type: 'xp', n, why: why || '' }); },
    gameVoice() { const s = document.getElementById('voiceSel'); return this.embed && !!s && s.value === 'game'; },
    _w: {}, _n: 0,
    /** The microphone. In the game it is the game's own (its speech recognition, and its word splitter to compare
        what was heard by sound); opened on its own, the browser's speech recognition with a simpler comparison.
        listen(cands, onPartial): cands are [text, kana] pairs; resolves { text, scores } with a 0–1 score each. */
    mic: {
      ok: false, _w: {}, _n: 0, _rec: null,
      available() { return KT.embed ? this.ok : !!(window.SpeechRecognition || window.webkitSpeechRecognition); },
      listen(cands, onPartial) {
        if (!KT.embed) return localListen(cands, onPartial);
        const id = ++this._n;
        KT.post({ type: 'listen', id, cands: cands.map(c => c[0]) });
        return new Promise((res, rej) => { this._w[id] = { res, rej, onPartial }; setTimeout(() => { if (this._w[id]) { delete this._w[id]; rej({ code: 'timeout' }); } }, 30000); });
      },
      stop() { if (KT.embed) KT.post({ type: 'listen-stop' }); else if (this._rec) try { this._rec.stop(); } catch (e) {} },
      why(e) {
        const c = e && e.code;
        return c === 'not_granted' ? 'マイクが使えないみたい · The microphone is blocked: allow it in the browser’s site settings.'
          : c === 'network' ? 'Speech recognition needs an internet connection.'
          : c === 'unavailable' ? 'Japanese speech recognition isn’t available in this browser (Chrome and Edge have it).'
          : c === 'no-speech' ? '…聞こえなかったみたい · I didn’t catch anything. Once more?'
          : 'The microphone didn’t answer. Try again.';
      }
    },
    /** Asks the game to say a line in its voice; resolves when it has finished (or after 20 s). */
    say(text) {
      if (!this.embed) return Promise.resolve(false);
      const id = ++this._n; this.post({ type: 'say', id, text });
      return new Promise(res => { this._w[id] = res; setTimeout(() => { if (this._w[id]) { delete this._w[id]; res(false); } }, 20000); });
    }
  };
  // ---- the page's own speech recognition, when it is opened on its own
  const norm = t => String(t || '').replace(/[\s、。，．！？!?「」『』…・〜～,.　]/g, '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
  const lev = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
  const sim = (a, b) => { a = norm(a); b = norm(b); const L = Math.max(a.length, b.length); return L ? 1 - lev(a, b) / L : 0; };
  KT.sim = sim;
  function localListen(cands, onPartial) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    return new Promise((res, rej) => {
      let rec; try { rec = new SR(); } catch (e) { rej({ code: 'unavailable' }); return; }
      KT.mic._rec = rec; rec.lang = 'ja-JP'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
      let fin = '', part = '', done = false;
      rec.onresult = ev => { part = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) fin += r[0].transcript; else part += r[0].transcript; } if (onPartial) onPartial((fin + part).trim()); };
      rec.onerror = ev => { if (done) return; done = true; rej({ code: ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'not_granted' : ev.error === 'language-not-supported' ? 'unavailable' : ev.error || 'error' }); };
      rec.onend = () => { if (done) return; done = true; const text = (fin + part).trim(); res({ text, scores: cands.map(c => text ? Math.max(sim(text, c[0]), sim(text, c[1] || '')) : 0) }); };
      try { rec.start(); } catch (e) { done = true; rej({ code: 'error' }); }
    });
  }
  if (!embed) return;
  document.documentElement.classList.add('kt-embed');
  window.addEventListener('message', e => {
    const m = e.data; if (!m || !m.kt) return;
    if (m.type === 'said' && KT._w[m.id]) { const r = KT._w[m.id]; delete KT._w[m.id]; r(true); }
    if (m.type === 'xp' && typeof m.xp === 'number') KT.xp = m.xp;
    if (m.type === 'mic') { KT.mic.ok = !!m.ok; try { document.dispatchEvent(new CustomEvent('kt-mic')); } catch (e) {} }
    if (m.type === 'bgm') { KT.bgm = !!m.on; try { document.dispatchEvent(new CustomEvent('kt-bgm')); } catch (e) {} }   // the learner's own music: the place's steps aside
    if (m.type === 'me') {   // who the learner is (their name in her story), and the game's copy of her story across the places
      KT.me = { name: String(m.name || '').slice(0, 40) }; KT.meArc = m.arc && typeof m.arc === 'object' ? m.arc : null;
      try { document.dispatchEvent(new CustomEvent('kt-me')); } catch (e) {}
    }
    const w = (m.type === 'hearing' || m.type === 'heard') && KT.mic._w[m.id];
    if (w && m.type === 'hearing' && w.onPartial) w.onPartial(String(m.text || ''));
    if (w && m.type === 'heard') { delete KT.mic._w[m.id]; if (m.error) w.rej({ code: m.error }); else w.res({ text: String(m.text || ''), scores: Array.isArray(m.scores) ? m.scores : [] }); }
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
