/* お正月 The New Year corner, opened from the 初詣 place beside its story: five things to do, in the manner of the gym and the
   kitchen.
   - かるた Karuta: she reads, you take the card. いろはかるた (the Edo set of proverbs: take the card with the first letter)
     and 百人一首 (she reads the first half of a poem, you take the card with the second, in the old spelling without its ゛
     marks, as real cards are). Listening first: the words come up after four seconds, or never with “ears only”. Every
     card taken is kept with how often and how fast, and its meaning, an example and its story can be read afterwards.
   - おせち The New Year box: she makes a wish (〜ますように); which dish carries it? Each right dish goes into the box.
   - お雑煮 New Year soup: ten towns on a map of Japan, their mochi, broth and speciality, and a quiz.
   - 暦 Calendar: the days of the season from 13 December to 20 January, with today marked, and a quiz.
   - 年賀状 New Year card: choose the words for a teacher or a friend; the finished card can be saved as a picture.
   The words come from places-src/newyear-src.js through tools/build-place-stories.js, as window.KNEWYEAR: every line as
   [Japanese, reading, English]. What the learner has done is kept under 'newyear' in the places' own store. */
(function () {
  'use strict';
  const F = window.KNEWYEAR; if (!F) return;
  const H = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const TABS = [['karuta', 'かるた', 'かるた', 'Karuta'], ['osechi', 'おせち', 'おせち', 'The box'], ['zoni', 'お雑煮', 'おぞうに', 'Soup map'], ['koyomi', '暦', 'こよみ', 'Calendar'], ['nenga', '年賀状', 'ねんがじょう', 'Card']];
  const shuf = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const pick = (a, n) => shuf(a).slice(0, n);
  const secs = ms => (ms / 1000).toFixed(1) + ' s';
  /** The kana of a card as printed on it: no ゛ or ゜, no spaces. */
  const bare = s => s.replace(/\s/g, '').normalize('NFD').replace(/[\u3099\u309A]/g, '').normalize('NFC');
  const HINT = 4000;   // how long she is only heard before her words are shown

  let C = null, root = null, back = null, tab = 'karuta', deck = 'iroha', G = null, B = null, N = null, zo = '', hintT = null, look = null;
  const store = () => (window.KV && KV.store) || { get: (k, d) => d, set() {} };
  const rec = () => { const r = store().get('newyear', null) || {}; return { iroha: r.iroha || {}, hyaku: r.hyaku || {}, best: r.best || {}, ears: !!r.ears, from: r.from || '' }; };
  const keep = o => store().set('newyear', o);
  const hide = () => store().get('enHide', true);
  const en = t => '<div class="en' + (hide() ? ' blur' : '') + '" data-a="reveal">' + H(t) + '</div>';
  const rd = (jp, kana) => kana && kana.replace(/\s/g, '') !== jp.replace(/\s/g, '') ? '<div class="rd">' + H(kana) + '</div>' : '';
  const sp = jp => '<button class="sp" data-a="say" data-v="' + H(jp) + '" title="Listen">🔊</button>';
  /** Her reading of a card: in the game's own voice when that is the one chosen, else the browser's. */
  const read = t => { try { if (window.KT && KT.gameVoice && KT.gameVoice()) { KT.say(t); return; } } catch (e) {} C.speak(t); };
  const says = k => { const s = F.says[k]; C.say(s[1][0], s[1][2], s[0]); };

  function css() {
    if (document.getElementById('ny-css')) return;
    const s = document.createElement('style'); s.id = 'ny-css';
    s.textContent = `
  .ny .ny-top { display: flex; gap: 6px; align-items: center; margin: 0 0 10px; } .ny .ny-top .kf-tabs { margin: 0; flex: 1; min-width: 0; }
  .ny .en { color: var(--muted); font-size: 13.5px; transition: filter .2s; } .ny .en.blur { filter: blur(5px); cursor: pointer; user-select: none; }
  .ny .ny-seg { display: flex; gap: 6px; margin: 0 0 10px; } .ny .ny-seg button { flex: 1; display: flex; flex-direction: column; align-items: center; padding: 8px 6px; } .ny .ny-seg button.on { background: #b3261e; color: #fff; } .ny .ny-seg small { font-size: 11px; opacity: .8; }
  .ny .ny-bar { height: 8px; border-radius: 99px; background: #eceff7; overflow: hidden; margin: 6px 0; } .ny .ny-bar i { display: block; height: 100%; background: linear-gradient(90deg, #e8b64c, #b3261e); }
  .ny .ny-note { font-size: 13px; color: var(--muted); margin: 6px 0 0; line-height: 1.5; } .ny .ny-note b { color: var(--ink); }
  .ny .ny-read { min-height: 4.4em; display: flex; flex-direction: column; justify-content: center; text-align: center; } .ny .ny-read .big { font-size: 20px; line-height: 1.5; font-weight: 600; } .ny .ny-read .wait { font-size: 26px; letter-spacing: .3em; color: #b3261e; animation: nyp 1.1s ease-in-out infinite alternate; } @keyframes nyp { from { opacity: .35; } to { opacity: 1; } }
  .ny .ny-ctl { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; color: var(--muted); }
  .ny .ny-field { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; padding: 10px; margin: 0 0 12px; border-radius: 14px; background: #7f9a5c repeating-linear-gradient(0deg, rgba(255,255,255,.09) 0 1px, transparent 1px 5px); box-shadow: inset 0 0 0 5px #3d4b2a; }
  .ny .ny-field.h { grid-template-columns: repeat(4, 1fr); max-width: 400px; margin-left: auto; margin-right: auto; }
  .ny .ny-card { position: relative; aspect-ratio: 5 / 7.4; min-width: 0; padding: 0; border-radius: 6px; background: #fffaf0; box-shadow: 0 2px 6px rgba(20,30,10,.35), inset 0 0 0 3px #b3261e; overflow: hidden; transition: transform .18s, opacity .35s; color: #2a1c14; touch-action: manipulation; } .ny .ny-card:hover { background: #fffaf0; transform: translateY(-2px); }
  .ny .ny-card.green { box-shadow: 0 2px 6px rgba(20,30,10,.35), inset 0 0 0 3px #2f5d3a; }
  .ny .ny-card .pic { position: absolute; inset: 40% 0 3%; display: grid; place-items: center; font-size: 27px; line-height: 1; } .ny .ny-card .k { position: absolute; top: 6px; left: 50%; transform: translateX(-50%); width: 1.62em; height: 1.62em; display: grid; place-items: center; border-radius: 50%; background: #b3261e; color: #fff; font-weight: 700; font-size: 18px; font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; }
  .ny .ny-card .v { position: absolute; inset: 6px 4px; writing-mode: vertical-rl; text-orientation: upright; display: flex; flex-direction: column; align-items: center; justify-content: center; font: 700 14.5px/1.3 "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; letter-spacing: .04em; } .ny .ny-card .v span { display: block; }
  .ny .ny-card.got { opacity: 0; transform: translate(26%, -34%) rotate(14deg); pointer-events: none; } .ny .ny-card.no { animation: nys .32s; } .ny .ny-card.show { outline: 4px solid #ffd54a; outline-offset: 2px; } @keyframes nys { 25% { transform: translateX(-7px); } 75% { transform: translateX(7px); } }
  .ny .ny-took { border-left: 5px solid #b3261e; } .ny .ny-took .big { font-size: 19px; font-weight: 600; margin: 0; } .ny .ny-took p { margin: 4px 0; }
  .ny .ny-poem { font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; font-size: 18px; line-height: 1.75; margin: 2px 0; } .ny .ny-poem mark { background: #ffe9a8; color: inherit; border-radius: 3px; padding: 0 2px; }
  .ny .ny-tiles { display: flex; flex-wrap: wrap; gap: 5px; } .ny .ny-tiles button { width: 38px; height: 46px; padding: 0; font-size: 18px; font-weight: 700; color: #9aa1b8; background: #f0f2f8; border-radius: 6px; font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; } .ny .ny-tiles.w button { width: auto; padding: 0 9px; } .ny .ny-tiles button.t { color: #fff; background: #b3261e; } .ny .ny-tiles button.m { color: #fff; background: linear-gradient(160deg, #d9a227, #b3261e); } .ny .ny-tiles button.on { outline: 3px solid var(--accent); outline-offset: 1px; }
  .ny .ny-boxes { display: grid; gap: 7px; } .ny .ny-tier { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 7px; border-radius: 9px; background: #1f1512; box-shadow: inset 0 0 0 2px #b3261e, 0 3px 9px rgba(30,10,0,.3); } .ny .ny-tier > b { grid-column: 1 / -1; color: #e8c46a; font-size: 12px; font-weight: 600; } .ny .ny-tier > b small { color: #c9a894; font-weight: 400; }
  .ny .ny-cell { min-height: 62px; border-radius: 6px; background: #b3261e; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 11.5px; padding: 3px 2px; text-align: center; line-height: 1.25; } .ny .ny-cell.e { background: #6d1b16; color: #d99a92; font-size: 18px; } .ny .ny-cell i { font-style: normal; font-size: 23px; line-height: 1.15; } .ny .ny-cell.new { animation: nyd .5s ease-out; } @keyframes nyd { from { transform: translateY(-26px) scale(1.25); opacity: 0; } }
  .ny .ny-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 10px 0 0; } .ny .ny-opts button { padding: 9px 6px; } .ny .ny-opts button b { display: block; font-size: 17px; } .ny .ny-opts button.ok { background: #dff3df; } .ny .ny-opts button.no { background: #ffe3e3; } .ny .ny-opts.one { grid-template-columns: 1fr; } .ny .ny-opts.one button { text-align: left; }
  .ny .ny-map { display: block; width: 100%; height: auto; border-radius: 12px; background: linear-gradient(#cfe6f3, #b6d7ea); } .ny .ny-map .land { fill: #f4ecd8; stroke: #b79d72; stroke-width: .8; stroke-linejoin: round; } .ny .ny-map .line { stroke: #b3261e; stroke-width: 1.6; stroke-dasharray: 4 4; fill: none; } .ny .ny-map text { font-family: inherit; }
  .ny .ny-map .pin { cursor: pointer; } .ny .ny-map .pin circle { fill: #b3261e; stroke: #fff; stroke-width: 1.6; } .ny .ny-map .pin rect { fill: #2f5d3a; stroke: #fff; stroke-width: 1.6; } .ny .ny-map .pin.on circle, .ny .ny-map .pin.on rect { fill: #e8a91c; } .ny .ny-map .pin text { font-size: 10.5px; font-weight: 700; fill: #2b2230; paint-order: stroke; stroke: rgba(255,255,255,.85); stroke-width: 2.6px; }
  .ny .ny-facts { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; } .ny .ny-facts span { background: #f3f5fc; border-radius: 99px; padding: 3px 11px; font-size: 13px; } .ny .ny-facts small { color: var(--muted); }
  .ny .ny-day { display: grid; grid-template-columns: 58px 1fr; gap: 10px; } .ny .ny-date { text-align: center; } .ny .ny-date b { display: block; font-size: 19px; } .ny .ny-date small { color: var(--muted); font-size: 11px; } .ny .ny-day.now { box-shadow: inset 0 0 0 2px #b3261e; } .ny .ny-day.now .ny-date b { color: #b3261e; } .ny .ny-day h4 { margin: 0 0 2px; font-size: 17px; } .ny .ny-day h4 small { font-weight: 400; color: var(--muted); font-size: 12.5px; margin-left: 6px; }
  .ny .ny-words { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 0; } .ny .ny-words button { display: flex; flex-direction: column; align-items: flex-start; padding: 5px 10px; background: #eef1fb; text-align: left; } .ny .ny-words small { font-size: 11px; color: var(--muted); }
  .ny .ny-nenga { width: min(270px, 80%); aspect-ratio: 100 / 148; display: block; margin: 0 auto 10px; border-radius: 6px; box-shadow: 0 6px 20px rgba(60,40,10,.25); background: #fffdf6; }
  .ny .ny-eto { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; } .ny .ny-eto button { padding: 5px 0; font-size: 19px; line-height: 1.2; } .ny .ny-eto small { display: block; font-size: 11px; color: var(--muted); } .ny .ny-eto button.on { background: #b3261e; color: #fff; } .ny .ny-eto button.on small { color: #fff; } .ny .ny-eto button.yr { box-shadow: inset 0 0 0 2px #b3261e; }
  .ny input.ny-from { font: inherit; padding: 7px 10px; border-radius: 10px; border: 1px solid var(--line); width: 12em; max-width: 100%; }
  .ny .ny-nav { display: flex; justify-content: space-between; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
  .ny-door .ny-doors { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; } .ny-door .ny-doors button { display: flex; flex-direction: column; align-items: center; padding: 8px 2px; font-size: 16px; } .ny-door .ny-doors small { font-size: 11px; color: var(--muted); }
  @media (max-width: 520px) { .ny-door .ny-doors { grid-template-columns: repeat(3, 1fr); } .ny .ny-top { gap: 4px; } .ny .ny-top > button { padding: 6px 8px; } .ny .ny-top > button span { display: none; } .ny .kf-tabs { gap: 3px; } .ny .kf-tabs button { flex: 1 1 0; min-width: 0; padding: 6px 0; font-size: 14px; } .ny .kf-tabs small { font-size: 10px; } }
  @media (prefers-reduced-motion: reduce) { .ny .ny-card, .ny .ny-cell.new, .ny .ny-read .wait { animation: none !important; transition: none !important; } }`;
    document.head.appendChild(s);
  }

  /* ---------- the door, under the shrine's story ---------- */
  function door(el, ctx, onBack) {
    css();
    const box = document.createElement('div'); box.className = 'kp-box ny-door';
    box.innerHTML = '<h3>お正月<small>The New Year corner: karuta, the osechi box, soups, the calendar and a card to send</small></h3><div class="ny-doors">' + TABS.map(t => '<button data-ny="' + t[0] + '" title="' + t[2] + '">' + t[1] + '<small>' + t[3] + '</small></button>').join('') + '</div>';
    box.querySelectorAll('[data-ny]').forEach(b => b.onclick = () => mount(el, ctx, b.dataset.ny, onBack));
    el.appendChild(box);
  }
  function mount(el, ctx, startTab, onBack) {
    css(); stopHint();
    C = ctx; back = onBack || null; G = B = N = look = null; zo = '';
    el.innerHTML = '<div class="kf ny"></div>'; root = el.firstChild; el.scrollTop = 0;
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('pin')) { e.preventDefault(); act('town', e.target.dataset.v, e.target); } });
    go(TABS.some(t => t[0] === startTab) ? startTab : 'karuta');
  }
  function unmount() { stopHint(); G = null; root = null; }
  function go(t) { stopHint(); tab = t; G = B = N = look = null; render(); const h = F.hello[t]; if (h) C.say(h[1][0], h[1][2], h[0]); }
  function render() {
    if (!root) return;
    const playing = tab === 'karuta' && G && !G.over;                       // during a round the cards have the whole panel
    root.innerHTML = (playing ? '' : '<div class="ny-top">' + (back ? '<button data-a="back" title="Back to the shrine">‹<span> 初詣</span></button>' : '') + '<div class="kf-tabs">' + TABS.map(([k, jp, kana, e]) => '<button data-a="tab" data-v="' + k + '" class="' + (k === tab ? 'on' : '') + '" title="' + kana + '">' + jp + '<small>' + e + '</small></button>').join('') + '</div></div>') + ({ karuta: vKaruta, osechi: vOsechi, zoni: vZoni, koyomi: vKoyomi, nenga: vNenga })[tab]();
    const q = root.querySelector('.ny-quiz[data-q]'); if (q) startQuiz(q, q.dataset.q);
    const cv = root.querySelector('canvas.ny-nenga'); if (cv) drawCard(cv);
  }

  /* ---------- かるた ---------- */
  const DECK = {
    iroha: { all: () => F.iroha, id: c => c[0], say: c => c[2][0], field: 10, n: 8 },
    hyaku: { all: () => F.hyakunin, id: c => String(c.n), say: c => c.sup.split(' ').join('、'), field: 8, n: 7 }
  };
  const got = d => { const r = rec()[d]; return DECK[d].all().filter(c => r[DECK[d].id(c)]).length; };
  /** The poems in play: first the seven that one sound settles; when each has been taken, all twenty. */
  const pool = d => { if (d === 'iroha') return F.iroha; const r = rec().hyaku, seven = F.hyakunin.filter(c => c.kim.length === 1); return seven.every(c => r[String(c.n)]) ? F.hyakunin : seven; };
  function stopHint() { if (hintT) clearTimeout(hintT); hintT = null; }
  const split5 = s => { const t = bare(s), out = []; for (let i = 0; i < t.length; i += 5) out.push(t.slice(i, i + 5)); return out; };
  function face(d, c) {
    return d === 'iroha' ? '<span class="k" lang="ja">' + c[0] + '</span><span class="pic" aria-hidden="true">' + c[1] + '</span>'
      : '<span class="v" lang="ja">' + split5(c.klo).map(x => '<span>' + x + '</span>').join('') + '</span>';
  }
  function vKaruta() {
    if (G) return G.over ? vRoundEnd() : vRound();
    const r = rec(), D = DECK[deck], all = D.all(), n = got(deck), best = Math.min(...Object.values(r[deck]).map(x => x[1] || 9e9), 9e9), P = pool(deck);
    const intro = deck === 'iroha' ? '<p>Kotohana reads a proverb. Find the card with its <b>first letter</b> and touch it, as fast as you can. This is the Edo set: the first card, 犬も歩けば棒に当たる, is so well known that people call it 犬棒かるた.</p>'
      : '<p>She reads the first half of a poem; you take the card with the <b>second half</b>. The cards are in the old spelling and leave out the ゛ marks, as real ones do. ' + (P.length < F.hyakunin.length ? 'Start with the seven that players learn first, <b>む・す・め・ふ・さ・ほ・せ</b>: for each of them one sound is enough, because no other of the hundred poems begins with it.' : 'All twenty are in play now. The highlighted start of each poem is its 決まり字, the sounds that settle which one it is.') + '</p>';
    return '<div class="ny-seg"><button data-a="deck" data-v="iroha" class="' + (deck === 'iroha' ? 'on' : '') + '">いろはかるた<small>Proverbs</small></button><button data-a="deck" data-v="hyaku" class="' + (deck === 'hyaku' ? 'on' : '') + '">百人一首<small>A hundred poets</small></button></div>' +
      '<div class="kp-box"><h3>' + (deck === 'iroha' ? 'いろはかるた' : '百人一首') + '<small>' + (deck === 'iroha' ? 'いろは かるた · proverb cards' : 'ひゃくにん いっしゅ · one poem each by a hundred poets') + '</small></h3>' + intro +
      '<div class="ny-ctl"><span>取った札 <b>' + n + '</b> / ' + all.length + ' cards taken' + (best < 9e8 ? ' · fastest ' + secs(best) : '') + '</span></div><div class="ny-bar"><i style="width:' + (100 * n / all.length) + '%"></i></div>' +
      '<p><label class="chk"><input type="checkbox" data-ears' + (r.ears ? ' checked' : '') + '> 耳だけ · Ears only (never show the words; otherwise they appear after four seconds)</label></p>' +
      '<button class="primary big" data-a="deal">▶ 始める · Deal ' + Math.min(D.n, P.length) + ' cards</button></div>' +
      '<div class="kp-box"><h3>札<small>ふだ · the cards: tap one to read it</small></h3><div class="ny-tiles' + (deck === 'hyaku' ? ' w' : '') + '">' + all.map(c => { const x = r[deck][D.id(c)]; return '<button data-a="look" data-v="' + D.id(c) + '" class="' + (x ? x[0] >= 3 ? 'm' : 't' : '') + (look === D.id(c) ? ' on' : '') + '" title="' + (x ? 'taken ' + x[0] + '×, fastest ' + secs(x[1]) : 'not taken yet') + '">' + (deck === 'iroha' ? c[0] : c.kim) + '</button>'; }).join('') + '</div>' +
      (look ? '<div class="ny-look" style="margin-top:12px">' + about(deck, all.find(c => D.id(c) === look)) + '</div>' : '<p class="ny-note">Red: taken. Gold: taken three times.</p>') + '</div>' +
      (deck === 'iroha' ? '<div class="kp-box"><h3>昔の文字<small>むかしの もじ · letters from the old order</small></h3><p class="ny-note">The set follows the いろは poem, which uses every kana once, so it still holds letters that everyday Japanese has given up.</p>' + F.old.map(c => '<div class="ny-took" style="padding:2px 0 6px 10px;margin:8px 0"><p class="big">' + H(c[0]) + ' · ' + H(c[2][0]) + ' ' + sp(c[2][0]) + '</p>' + rd(c[2][0], c[3]) + en(c[2][2]) + '<p>' + H(c[4][0]) + '</p>' + en(c[4][2]) + '<p class="ny-note">' + H(c[5]) + '</p></div>').join('') + '</div>' : '');
  }
  /** What a card says: the proverb or the poem, what it means, and more. */
  function about(d, c) {
    if (d === 'iroha') return '<p class="big" lang="ja">' + H(c[0]) + ' · ' + H(c[2][0]) + ' ' + sp(c[2][0]) + '</p>' + rd(c[2][0], c[3]) + en(c[2][2]) +
      '<p>' + H(c[4][0]) + ' ' + sp(c[4][0]) + '</p>' + rd(c[4][0], c[4][1]) + en(c[4][2]) + '<p>例 ' + H(c[5][0]) + ' ' + sp(c[5][0]) + '</p>' + rd(c[5][0], c[5][1]) + en(c[5][2]) + (c[6] ? '<p class="ny-note">In English people say: <b>' + H(c[6]) + '</b></p>' : '');
    const k = c.kup.indexOf(c.kim) === 0 ? '<mark>' + H(c.kup.slice(0, c.kim.length)) + '</mark>' + H(c.kup.slice(c.kim.length)) : H(c.kup);
    return '<p class="ny-poem" lang="ja">' + H(c.up) + '<br>' + H(c.lo) + ' ' + sp((c.sup + ' ' + c.slo).split(' ').join('、')) + '</p><div class="rd" lang="ja">' + k + '<br>' + H(c.klo) + '</div>' +
      '<p>' + H(c.m[0]) + ' ' + sp(c.m[0]) + '</p>' + rd(c.m[0], c.m[1]) + en(c.m[2]) + '<p class="ny-note">' + c.n + '番 · ' + H(c.poet[0]) + ' <span class="rd">' + H(c.poet[1]) + '</span> · 決まり字 <b>' + H(c.kim) + '</b><br>' + H(c.note) + '</p>';
  }
  function deal() {
    const r = rec(), D = DECK[deck], P = pool(deck), id = D.id;
    // the cards least often taken come up first, with a little chance
    const order = P.map(c => [(r[deck][id(c)] || [0])[0] + Math.random() * 1.4, c]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const q = shuf(order.slice(0, Math.min(D.n, P.length))), spare = pick(P.filter(c => !q.includes(c)), Math.max(0, D.field - q.length));
    G = { d: deck, q, field: shuf(q.concat(spare)), i: -1, taken: {}, first: 0, times: [], misses: 0, over: false };
    nextCard();
  }
  function nextCard() {
    stopHint(); G.i++; G.wrong = 0; G.done = null;
    if (G.i >= G.q.length) return endRound();
    G.shown = false; G.tapped = []; G.t0 = performance.now();
    render(); top();
    const c = G.q[G.i], g = G; read(DECK[G.d].say(c));
    if (!rec().ears) hintT = setTimeout(() => { if (G !== g || g.done) return; g.shown = true; const el = root && root.querySelector('.ny-read'); if (el) el.innerHTML = readHtml(); }, HINT);
  }
  const top = () => { const b = root && root.parentNode; if (b) b.scrollTop = 0; };
  function readHtml() {
    const c = G.q[G.i];
    if (!G.shown) return '<div class="wait" aria-label="Listen">聞いて…</div>';
    return G.d === 'iroha' ? '<div class="big" lang="ja">' + H(c[2][0]) + '</div><div class="rd">' + H(c[3]) + '</div>' : '<div class="big ny-poem" lang="ja">' + H(c.up) + '</div><div class="rd">' + H(c.kup) + '</div>';
  }
  function vRound() {
    const c = G.q[G.i], D = DECK[G.d];
    return '<div class="kp-prog">' + G.q.map((x, k) => '<i class="' + (k < G.i ? 'on' : k === G.i ? 'now' : '') + '"></i>').join('') + '</div>' +
      '<div class="kp-box"><div class="ny-read" aria-live="polite">' + readHtml() + '</div><div class="ny-ctl"><button data-a="again">🔊 もう一度 · Again</button><span>' + (G.i + 1) + ' / ' + G.q.length + (G.misses ? ' · お手つき ' + G.misses : '') + '</span><button data-a="quit">やめる · Stop</button></div></div>' +
      '<div class="ny-field' + (G.d === 'hyaku' ? ' h' : '') + '">' + G.field.map(x => '<button class="ny-card' + (G.d === 'hyaku' ? ' green' : '') + (G.taken[D.id(x)] ? ' got' : '') + (G.wrong >= 2 && x === c && !G.done ? ' show' : '') + '" data-a="card" data-v="' + D.id(x) + '" aria-label="' + H(G.d === 'iroha' ? x[0] : bare(x.klo)) + '"' + (G.taken[D.id(x)] ? ' disabled' : '') + '>' + face(G.d, x) + '</button>').join('') + '</div>' +
      '<div class="ny-after"></div>';
  }
  function touch(id, b) {
    if (!G || G.over || G.done) return;
    const c = G.q[G.i], D = DECK[G.d], ms = performance.now() - G.t0;
    if (id !== D.id(c)) {
      if (G.tapped.includes(id)) return; G.tapped.push(id);
      G.wrong++; G.misses++; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
      if (G.wrong === 1) says('miss'); if (G.wrong >= 2) { const x = root.querySelector('.ny-card[data-v="' + D.id(c) + '"]'); if (x) x.classList.add('show'); }
      return;
    }
    stopHint(); G.done = true; G.taken[id] = 1; b.classList.remove('show'); b.classList.add('got');
    const r = rec(), o = r[G.d][id] || [0, 9e9]; let fast = false;
    if (!G.wrong) { G.first++; G.times.push(ms); fast = ms < 2500; r[G.d][id] = [o[0] + 1, Math.round(Math.min(o[1], ms))]; keep(r); }
    if (fast) says('fast');
    const el = root.querySelector('.ny-read'); if (el) el.innerHTML = '<div class="big">' + (G.wrong ? 'とりました' : 'はい！ ' + secs(ms)) + '</div>';
    const af = root.querySelector('.ny-after'), last = G.i + 1 >= G.q.length;
    af.innerHTML = '<div class="kp-box ny-took">' + about(G.d, c) + '<div class="ny-nav"><span></span><button class="primary" data-a="next">' + (last ? '結果 · See the result' : '次の札 · Next card ›') + '</button></div></div>';
    const nb = af.querySelector('[data-a="next"]'); if (nb && nb.scrollIntoView) af.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function endRound() {
    G.over = true; const n = G.q.length, pts = G.first * 2 + (n - G.first);
    C.pts(pts, 'Karuta: ' + (G.d === 'iroha' ? 'iroha' : 'Hyakunin Isshu'));
    G.pts = pts; render(); top(); says(G.first === n ? 'all' : 'some');
  }
  function vRoundEnd() {
    const n = G.q.length, avg = G.times.length ? G.times.reduce((a, b) => a + b, 0) / G.times.length : 0, best = G.times.length ? Math.min(...G.times) : 0;
    return '<div class="kp-box"><h3>結果<small>けっか · how it went</small></h3><div class="kp-score">' + G.first + ' / ' + n + '</div><p style="text-align:center">' + (G.first === n ? '全部取った！ · Every card at the first touch' : 'taken at the first touch') + (avg ? '<br><span class="rd">average ' + secs(avg) + ' · fastest ' + secs(best) + ' · +' + G.pts + ' XP</span>' : '') + '</p>' +
      '<div class="ny-nav"><button data-a="quit">‹ 札 · The cards</button><button class="primary" data-a="deal">もう一回 · Deal again</button></div></div>' +
      '<div class="kp-box"><h3>今の札<small>The cards you just heard</small></h3>' + G.q.map(c => '<div class="ny-took" style="padding:2px 0 8px 10px;margin:10px 0">' + about(G.d, c) + '</div>').join('') + '</div>';
  }

  /* ---------- おせち ---------- */
  const TIER = { 1: ['一の重', 'いちのじゅう', 'first tier: celebration dishes and sweet ones'], 2: ['二の重', 'にのじゅう', 'second tier: grilled and vinegared'], 3: ['三の重', 'さんのじゅう', 'third tier: simmered'] };
  function newBox() { B = { q: shuf(F.osechi), i: 0, in: {}, first: 0, wrong: [], why: null, last: '' }; setOpts(); }
  function setOpts() { const c = B.q[B.i]; if (!c) return; B.opts = shuf([c].concat(pick(F.osechi.filter(x => x !== c), 3))); B.wrong = []; B.why = null; }
  function vOsechi() {
    const r = rec();
    if (!B) return '<div class="kp-box"><h3>おせち<small>The New Year box</small></h3><p>Boxes of small dishes, cooked before the New Year so that the kitchen could rest. They are stacked so that good luck stacks up, too. Every dish is a wish, often a play on words.</p><p>Kotohana makes the wish; you find the dish that carries it. Fill all three boxes.</p>' + (r.best.osechi ? '<p class="rd">Best: ' + r.best.osechi + ' of ' + F.osechi.length + ' at the first try</p>' : '') + '<button class="primary big" data-a="box">▶ 詰める · Pack the box</button></div>' +
      '<div class="kp-box"><h3>〜ますように<small>May …</small></h3><p class="ny-note">A wish takes the polite form of a verb and adds ように: 働けます → 働けます<b>ように</b>, may I be able to work. What you don’t want takes ません: 近づき<b>ませんように</b>, may it not come near. You write it on 絵馬 at the shrine, too.</p></div>' +
      '<div class="kp-box"><h3>料理<small>りょうり · the dishes and their wishes</small></h3>' + F.osechi.map(dish).join('') + '</div>';
    const boxes = '<div class="kp-box"><div class="ny-boxes">' + [1, 2, 3].map(t => '<div class="ny-tier"><b>' + TIER[t][0] + ' <small>' + TIER[t][1] + ' · ' + TIER[t][2] + '</small></b>' + F.osechi.filter(d => d.box === t).map(d => B.in[d.id] ? '<div class="ny-cell' + (B.last === d.id ? ' new' : '') + '"><i>' + d.look + '</i>' + H(d.jp) + '</div>' : '<div class="ny-cell e">？</div>').join('') + '</div>').join('') + '</div></div>';
    const c = B.q[B.i];
    if (!c) return boxes + '<div class="kp-box"><h3>できあがり！<small>The box is packed</small></h3><div class="kp-score">' + B.first + ' / ' + F.osechi.length + '</div><p style="text-align:center" class="rd">right at the first try · +' + B.pts + ' XP</p><div class="ny-nav"><button data-a="tab" data-v="osechi">‹ おせち</button><button class="primary" data-a="box">もう一回 · Pack another</button></div></div><div class="kp-box"><h3>料理<small>The dishes and their wishes</small></h3>' + F.osechi.map(dish).join('') + '</div>';
    return boxes + '<div class="kp-box"><div class="ny-ctl"><span>願い <span class="rd">ねがい · the wish</span></span><span>' + (B.i + 1) + ' / ' + B.q.length + '</span></div><p class="big" style="font-size:19px;margin:4px 0">' + H(c.wish[0]) + ' ' + sp(c.wish[0]) + '</p>' + rd(c.wish[0], c.wish[1]) + en(c.wish[2]) +
      '<div class="ny-opts">' + B.opts.map(o => '<button data-a="dish" data-v="' + o.id + '" class="' + (B.why && o === c ? 'ok' : B.wrong.includes(o.id) ? 'no' : '') + '"' + (B.why || B.wrong.includes(o.id) ? ' disabled' : '') + '><b>' + o.look + ' ' + H(o.jp) + '</b><span class="rd">' + H(o.kana) + '</span>' + (B.why || B.wrong.includes(o.id) ? '<div class="rd">' + H(o.en) + '</div>' : '') + '</button>').join('') + '</div>' +
      (B.why ? '<div class="ny-took" style="padding-left:10px;margin-top:10px"><p>' + H(c.why[0]) + ' ' + sp(c.why[0]) + '</p>' + rd(c.why[0], c.why[1]) + en(c.why[2]) + '</div><div class="ny-nav"><span></span><button class="primary" data-a="nextdish">' + (B.i + 1 < B.q.length ? '次の願い · Next wish ›' : 'できあがり · Finish') + '</button></div>' : B.wrong.length ? '<p class="ny-note">' + B.wrong.map(id => { const o = F.osechi.find(x => x.id === id); return H(o.jp) + ' wishes for something else: <b>' + H(o.wish[2]) + '</b>'; }).join('<br>') + '</p>' : '') + '</div>';
  }
  const dish = d => '<div class="kf-ex"><div>' + sp(d.jp) + ' <b>' + d.look + ' ' + H(d.jp) + '</b> <span class="rd">' + H(d.kana !== d.jp ? d.kana + ' · ' : '') + H(d.en) + '</span><div>' + H(d.wish[0]) + '</div>' + en(d.wish[2]) + '<div class="rd">' + H(d.why[0]) + '</div>' + en(d.why[2]) + '</div></div>';
  function tryDish(id) {
    const c = B.q[B.i]; if (!c || B.why) return;
    if (id !== c.id) { if (!B.wrong.includes(id)) B.wrong.push(id); render(); return; }
    if (!B.wrong.length) B.first++;
    B.in[id] = 1; B.last = id; B.why = true; render(); C.say(c.why[0], c.why[2], 'happy');
  }
  function nextDish() {
    B.i++; B.last = '';
    if (B.i < B.q.length) { setOpts(); render(); const c = B.q[B.i]; C.say(c.wish[0], c.wish[2], 'encouraging'); return; }
    const r = rec(); r.best.osechi = Math.max(r.best.osechi || 0, B.first); keep(r);
    B.pts = B.first * 2 + (B.q.length - B.first); C.pts(B.pts, 'The osechi box'); render(); top(); says('box');
  }

  /* ---------- お雑煮 ---------- */
  // Japan's coasts, drawn for this map from the places of its capes and bays: [longitude, latitude]
  const LAND = [
    [[140.9, 41.55], [141.46, 41.43], [141.4, 40.9], [141.55, 40.55], [141.98, 39.65], [141.65, 38.95], [141.55, 38.27], [141.02, 38.2], [140.98, 37.4], [140.75, 36.7], [140.65, 35.95], [140.87, 35.72], [140.4, 35.25], [139.88, 34.9], [139.85, 35.3], [139.95, 35.62], [139.72, 35.45], [139.68, 35.13], [139.2, 35.25], [138.95, 34.62], [138.72, 34.7], [138.75, 35.1], [138.5, 34.9], [138.22, 34.6], [137.5, 34.65], [137.02, 34.6], [136.95, 34.85], [136.75, 35.05], [136.6, 34.65], [136.9, 34.28], [136.3, 34.0], [135.76, 33.44], [135.3, 33.75], [135.1, 34.22], [135.4, 34.6], [135.0, 34.63], [134.4, 34.72], [133.95, 34.5], [133.2, 34.4], [132.5, 34.32], [132.1, 33.85], [131.4, 33.98], [130.9, 33.93], [130.88, 34.4], [131.4, 34.45], [132.05, 34.9], [132.65, 35.42], [133.15, 35.58], [133.4, 35.48], [134.2, 35.55], [134.8, 35.66], [135.22, 35.77], [135.6, 35.52], [136.05, 35.72], [135.98, 36.0], [136.4, 36.4], [136.72, 36.9], [136.7, 37.3], [137.32, 37.52], [137.05, 37.12], [137.2, 36.78], [137.7, 37.03], [138.25, 37.2], [138.75, 37.7], [139.1, 38.0], [139.45, 38.3], [139.82, 38.95], [140.03, 39.5], [139.72, 39.92], [140.0, 40.2], [139.9, 40.6], [140.3, 41.15], [140.42, 41.22], [140.65, 40.9], [140.9, 40.98], [141.12, 40.9], [141.2, 41.2], [140.82, 41.15]],
    [[141.94, 45.52], [142.9, 44.75], [143.9, 44.15], [144.6, 43.95], [145.33, 44.34], [145.15, 43.75], [145.8, 43.38], [144.9, 43.0], [144.0, 42.92], [143.3, 42.25], [143.25, 41.93], [142.4, 42.3], [141.6, 42.6], [140.98, 42.3], [140.75, 42.55], [140.35, 42.45], [140.6, 42.1], [141.18, 41.8], [140.7, 41.78], [140.2, 41.4], [140.05, 41.7], [139.85, 42.4], [140.4, 42.85], [140.35, 43.33], [141.0, 43.2], [141.38, 43.3], [141.6, 43.95], [141.75, 44.6], [141.65, 45.42]],
    [[134.05, 34.36], [134.62, 34.23], [134.6, 34.0], [134.75, 33.83], [134.35, 33.55], [134.18, 33.25], [133.9, 33.5], [133.4, 33.4], [133.2, 33.05], [133.02, 32.72], [132.7, 32.9], [132.45, 33.3], [132.02, 33.34], [132.65, 33.65], [132.72, 33.9], [133.0, 34.1], [133.6, 34.05], [133.65, 34.2]],
    [[130.95, 33.95], [131.05, 33.65], [131.7, 33.66], [131.65, 33.3], [131.92, 33.25], [131.95, 32.85], [131.6, 32.35], [131.45, 31.8], [131.34, 31.37], [131.05, 31.3], [130.7, 31.0], [130.8, 31.4], [130.65, 31.7], [130.58, 31.3], [130.3, 31.25], [130.15, 31.45], [130.3, 31.9], [130.2, 32.3], [130.6, 32.75], [130.2, 32.75], [130.15, 32.6], [129.75, 32.6], [129.8, 32.95], [129.65, 33.1], [129.6, 33.35], [130.0, 33.45], [130.4, 33.65], [130.6, 33.9]]
  ];
  const MX = lo => (lo - 129.2) * 25.4, MY = la => (45.7 - la) * 31.6;   // the map: 420 by 480, a degree of longitude shorter than one of latitude, as it is there
  const SOUP = { すまし: ['すまし汁', 'clear broth'], 白みそ: ['白みそ', 'sweet white miso'], 小豆汁: ['小豆の汁', 'sweet red bean'] };
  function mapSvg() {
    const path = P => { const n = P.length, q = P.map(([x, y]) => [MX(x), MY(y)]), m = i => [(q[i % n][0] + q[(i + 1) % n][0]) / 2, (q[i % n][1] + q[(i + 1) % n][1]) / 2]; let d = 'M' + m(n - 1).map(v => v.toFixed(1)).join(' '); for (let i = 0; i < n; i++) d += 'Q' + q[i].map(v => v.toFixed(1)).join(' ') + ' ' + m(i).map(v => v.toFixed(1)).join(' '); return d + 'Z'; };
    const side = { tottori: [-6, -9, 'end'], hiroshima: [-9, 4, 'end'], kagawa: [2, 21, 'middle'], nara: [6, 20, 'start'], kyoto: [-2, -10, 'middle'], nagoya: [10, 14, 'start'] };
    return '<svg class="ny-map" viewBox="0 0 420 480" role="group" aria-label="Map of Japan with ten towns">' + LAND.map(P => '<path class="land" d="' + path(P) + '"/>').join('') +
      '<path class="line" d="M' + MX(136.2) + ' ' + MY(36.9) + ' L' + MX(136.47) + ' ' + MY(35.36) + ' L' + MX(137.0) + ' ' + MY(33.5) + '"/>' +
      '<text x="203" y="402" font-size="12" fill="#8c1f18">関ケ原 <tspan font-size="10">せきがはら</tspan></text><text x="306" y="366" font-size="13" font-weight="700" fill="#2f5d3a">角 square →</text><text x="66" y="250" font-size="13" font-weight="700" fill="#8c1f18">← 丸 round</text>' +
      F.zoni.map(z => { const x = MX(z.at[1]), y = MY(z.at[0]), s = side[z.id] || [10, 4, 'start']; return '<g class="pin' + (zo === z.id ? ' on' : '') + '" data-a="town" data-v="' + z.id + '" tabindex="0" role="button" aria-label="' + H(z.en) + '"><circle cx="' + x + '" cy="' + y + '" r="15" style="fill:transparent;stroke:none"/>' + (z.mochi === '丸' ? '<circle cx="' + x + '" cy="' + y + '" r="6.5"/>' : '<rect x="' + (x - 6) + '" y="' + (y - 6) + '" width="12" height="12" rx="1.5"/>') + '<text x="' + (x + s[0]) + '" y="' + (y + s[1]) + '" text-anchor="' + s[2] + '">' + H(z.town) + '</text></g>'; }).join('') + '</svg>';
  }
  function vZoni() {
    const z = F.zoni.find(x => x.id === zo);
    return '<div class="kp-box"><h3>お雑煮<small>おぞうに · New Year mochi soup</small></h3><p>East of 関ケ原 the mochi is square and usually grilled; west of it, round and usually simmered. Tap a town to see its bowl.</p>' + mapSvg() + '</div>' +
      '<div class="kp-box ny-town">' + (z ? '<h3>' + H(z.town) + ' ' + sp(z.town) + '<small>' + H(z.kana) + ' · ' + H(z.en) + '</small></h3><p class="big" style="font-size:18px;margin:4px 0">' + H(z.line[0]) + ' ' + sp(z.line[0]) + '</p>' + rd(z.line[0], z.line[1]) + en(z.line[2]) +
        '<div class="ny-facts"><span>' + (z.mochi === '丸' ? '丸餅 <small>まるもち · round</small>' : '角餅 <small>かくもち · square</small>') + '</span>' + (z.cook ? '<span>' + H(z.cook) + ' <small>' + (z.cook === '焼く' ? 'やく · grilled' : 'にる · simmered') + '</small></span>' : '') + '<span>' + H(SOUP[z.soup][0]) + ' <small>' + H(SOUP[z.soup][1]) + '</small></span><span>' + H(z.star[0]) + ' <small>' + H(z.star[1] !== z.star[0] ? z.star[1] + ' · ' : '') + H(z.star[2]) + '</small></span></div>' : '<p class="rd">Tap a town on the map.</p>') +
      '<p class="ny-note">The line has its exceptions: 高知 and 鹿児島 in the west have square mochi, because their lords spent so long in Edo, and 庄内 in the north has round ones, which came with Kyoto culture on the trading ships. In 沖縄 there was no お雑煮 at all.</p></div>' +
      '<div class="kp-box"><h3>お雑煮クイズ<small>Whose bowl is it?</small></h3><div class="ny-quiz" data-q="zoni"></div></div>';
  }

  /* ---------- 暦 ---------- */
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  /** When a day of the season comes, seen from today: this season's (13 December to 20 January), or the next one's. */
  function when(md, now) {
    now = day0(now || new Date()); const y = now.getFullYear(), start = now.getMonth() === 0 && now.getDate() <= 20 ? y - 1 : y;   // the December this season began in
    return new Date(md[0] === 12 ? start : start + 1, md[0] - 1, md[1]);
  }
  const daysTo = (d, now) => Math.round((d - day0(now || new Date())) / 864e5);
  const inSeason = now => { now = now || new Date(); const m = now.getMonth() + 1, d = now.getDate(); return m === 12 && d >= 13 || m === 1 && d <= 20; };
  function vKoyomi() {
    const L = F.koyomi.map(k => ({ k, n: daysTo(when(k.d)) })), next = L.find(x => x.n >= 0), YOBI = '日月火水木金土';
    return '<div class="kp-box"><h3>暦<small>こよみ · the New Year season, day by day</small></h3><p>' + (next ? next.n === 0 ? '今日は<b>' + H(next.k.jp) + '</b>です。 <span class="rd">Today is ' + H(next.k.kana) + '.</span>' : H(next.k.jp) + 'まで、あと<b>' + next.n + '日</b>です。 <span class="rd">' + next.n + (next.n === 1 ? ' day' : ' days') + ' until ' + H(next.k.en) + '.</span>' : '') + '</p></div>' +
      L.map(({ k, n }) => { const d = when(k.d); return '<div class="kp-box ny-day' + (n === 0 ? ' now' : '') + '"><div class="ny-date"><b>' + k.d[0] + '/' + k.d[1] + '</b><small>' + YOBI[d.getDay()] + '曜日<br>' + (n === 0 ? '今日' : n > 0 ? 'あと' + n + '日' : -n + '日前') + '</small></div><div><h4>' + H(k.jp) + ' ' + sp(k.jp) + '<small>' + H(k.kana) + ' · ' + H(k.en) + '</small></h4><div>' + H(k.line[0]) + ' ' + sp(k.line[0]) + '</div>' + rd(k.line[0], k.line[1]) + en(k.line[2]) +
        '<div class="ny-words">' + k.words.map(w => '<button data-a="say" data-v="' + H(w[0]) + '"><b>' + H(w[0]) + '</b><small>' + H(w[1] !== w[0] ? w[1] + ' · ' : '') + H(w[2]) + '</small></button>').join('') + '</div><p class="ny-note">' + H(k.note) + '</p></div></div>'; }).join('') +
      '<div class="kp-box"><h3>暦クイズ<small>What is it?</small></h3><div class="ny-quiz" data-q="koyomi"></div></div>';
  }

  /* ---------- 年賀状 ---------- */
  const KN = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'], num = n => n < 10 ? KN[n] : n < 20 ? '十' + (n % 10 ? KN[n % 10] : '') : KN[Math.floor(n / 10)] + '十' + (n % 10 ? KN[n % 10] : '');
  const NK = ['', 'いち', 'に', 'さん', 'よ', 'ご', 'ろく', 'なな', 'はち', 'く'], numK = n => n < 10 ? NK[n] : n < 20 ? 'じゅう' + NK[n % 10] : NK[Math.floor(n / 10)].replace(/^よ$/, 'よん') + 'じゅう' + NK[n % 10];
  /** The year the cards are for: the coming one from April on, this one until then. */
  const cardYear = now => { now = now || new Date(); return now.getMonth() >= 3 ? now.getFullYear() + 1 : now.getFullYear(); };
  const eto = y => F.eto[((y - 4) % 12 + 12) % 12];
  /** A line with this year's 令和 in place of the ninth. */
  const yr = t => { const n = cardYear() - 2018; return [t[0].replace('令和九年', '令和' + num(n) + '年'), t[1].replace('れいわ くねん', 'れいわ ' + numK(n) + 'ねん'), t[2].replace('Reiwa 9', 'Reiwa ' + n + ' (' + cardYear() + ')')]; };
  const WRAP = { '昨年は大変お世話になりました': ['昨年は大変', 'お世話になりました'], '本年もどうぞよろしくお願いいたします': ['本年もどうぞよろしく', 'お願いいたします'], '昨年は一緒にたくさん笑ったね': ['昨年は一緒に', 'たくさん笑ったね'], '今年もいっぱい遊ぼうね！': ['今年もいっぱい', '遊ぼうね！'] };
  const stepsOf = who => F.nenga.steps[who].concat([F.nenga.steps.date]);
  function vNenga() {
    const y = cardYear(), e = eto(y), etoBox = '<div class="kp-box"><h3>干支<small>えと · the animal of the year</small></h3><p>' + y + ' is ' + H(e[0]) + '年, the year of the ' + H(e[2]) + '. The characters are not the animals’ everyday kanji: a sheep is 羊, but its year is 未. Which year were you born in?</p><div class="ny-eto">' + F.eto.map((x, k) => '<button data-a="eto" data-v="' + k + '" class="' + (x === e ? 'yr ' : '') + (N && N.eto === k ? 'on' : '') + '"><span aria-hidden="true">' + x[3] + '</span><small>' + H(x[0]) + ' ' + H(x[1]) + '</small></button>').join('') + '</div><div class="ny-etod">' + (N && N.eto != null ? etoLine(N.eto) : '') + '</div></div>';
    if (!N || !N.who) return '<div class="kp-box"><h3>年賀状<small>ねんがじょう · a New Year card</small></h3><p>Post it before Christmas and Japan Post holds it back, to deliver every card on the morning of 1 January. What you write depends on who will read it. Who is this one for?</p><div class="ny-opts">' + F.nenga.who.map(w => '<button data-a="who" data-v="' + w[0] + '"><b>' + w[1] + ' ' + H(w[2]) + '</b><span class="rd">' + H(w[3]) + ' · ' + H(w[4]) + '</span></button>').join('') + '</div><p class="ny-note">' + H(F.nenga.tips) + '</p></div>' + etoBox;
    const S = stepsOf(N.who), k = N.lines.length, s = S[k];
    const card = '<div class="kp-box"><canvas class="ny-nenga" width="800" height="1184" role="img" aria-label="Your card: ' + H(N.lines.map(l => l[0]).join(' / ')) + '"></canvas>' + (s ? '' : '<p style="text-align:center"><label>差出人 <span class="rd">さしだしにん · from</span> <input class="ny-from" data-from maxlength="24" value="' + H(rec().from || (window.KT && KT.me && KT.me.name) || '') + '" placeholder="your name"></label></p><div class="ny-nav"><button data-a="readcard">🔊 読む · Read it aloud</button><button class="primary" data-a="savecard">⬇ 画像で保存 · Save as a picture</button></div><div class="ny-nav"><button data-a="tab" data-v="nenga">もう一枚 · Write another</button><span class="rd">+' + N.pts + ' XP</span></div>') + '</div>';
    if (!s) return card + '<div class="kp-box"><h3>できあがり！<small>Your card</small></h3>' + N.lines.map(l => '<p class="big" style="margin:6px 0 0">' + H(l[0]) + ' ' + sp(l[0]) + '</p>' + rd(l[0], l[1]) + en(l[2])).join('') + '<p class="ny-note">' + H(F.nenga.tips) + '</p></div>' + etoBox;
    if (!N.order) N.order = shuf(s.opts.map((_, i) => i));
    return card + '<div class="kp-box"><div class="kp-prog">' + S.map((_, i) => '<i class="' + (i < k ? 'on' : i === k ? 'now' : '') + '"></i>').join('') + '</div><h3>' + H(s.q[0]) + ' ' + sp(s.q[0]) + '<small>' + H(s.q[1]) + '</small></h3>' + en(s.q[2]) + '<div class="ny-opts one">' + N.order.map(i => { const o = s.opts[i], t = yr(o[0]), tried = N.tried.includes(i); return '<button data-a="write" data-v="' + i + '" class="' + (tried ? o[1] ? 'ok' : 'no' : '') + '"' + (N.ok || tried ? ' disabled' : '') + '><b>' + H(t[0]) + '</b><span class="rd">' + H(t[1]) + '</span>' + (tried ? '<div class="rd">' + H(t[2]) + '</div>' : '') + '</button>'; }).join('') + '</div>' +
      (N.tried.length ? '<div class="ny-took" style="padding-left:10px;margin-top:10px">' + (r => '<p>' + H(r[0]) + ' ' + sp(r[0]) + '</p>' + rd(r[0], r[1]) + en(r[2]))(s.opts[N.tried[N.tried.length - 1]][2]) + '</div>' : '') + (N.ok ? '<div class="ny-nav"><span></span><button class="primary" data-a="nextline">次へ · Next ›</button></div>' : '') + '</div>';
  }
  function etoLine(k) {
    const x = F.eto[k], y = new Date().getFullYear(), ys = []; for (let i = y - 95; i <= y; i++) if (eto(i) === x) ys.push(i);
    const line = (x[1] === 'い' ? 'いのしし' : x[1] === 'う' ? 'うさぎ' : x[1] === 'み' ? 'へび' : x[1] === 'ね' ? 'ねずみ' : x[1]);
    return '<p style="margin:10px 0 2px" class="big">わたしは' + H(x[0]) + '年生まれです。 ' + sp(x[1] + 'どし生まれです') + '</p><div class="rd">わたしは ' + H(x[1]) + 'どし うまれです。</div>' + en('I was born in the year of the ' + x[2] + '.') + '<p class="ny-note">' + ys.join(' · ') + '<br>In speech the everyday name (' + H(line) + ') is the animal, and ' + H(x[1]) + 'どし the year: 年 changes from とし to どし. Asking someone’s 干支 is a polite way to find out their age. A birthday before the New Year counts for the year you were born in.</p>';
  }
  function write(i) {
    const s = stepsOf(N.who)[N.lines.length], o = s.opts[i]; if (N.ok || N.tried.includes(i)) return;
    N.tried.push(i); if (o[1]) { N.ok = true; N.pick = yr(o[0]); if (N.tried.length === 1) N.first++; }
    render(); C.say(o[2][0], o[2][2], o[1] ? 'proud' : 'thinking');
  }
  function nextLine() {
    N.lines.push(N.pick); N.ok = false; N.tried = []; N.order = null;
    const S = stepsOf(N.who);
    if (N.lines.length >= S.length) { N.pts = N.first * 2 + (S.length - N.first); const r = rec(); r.best.nenga = Math.max(r.best.nenga || 0, N.first); keep(r); C.pts(N.pts, 'A New Year card'); render(); top(); says('card'); return; }
    render(); top(); const q = S[N.lines.length].q; C.say(q[0], q[2], 'explain');
  }
  /** The card itself: the first sunrise over Fuji and the sea, the words from right to left, a seal with the year's sign. */
  function drawCard(cv) {
    const c = cv.getContext('2d'), W = cv.width, HH = cv.height, L = N ? N.lines : [], F1 = '"Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif JP","Noto Serif CJK JP",serif';
    c.clearRect(0, 0, W, HH); const bg = c.createLinearGradient(0, 0, 0, HH); bg.addColorStop(0, '#fffdf6'); bg.addColorStop(0.55, '#fff6e6'); bg.addColorStop(1, '#fde3cf'); c.fillStyle = bg; c.fillRect(0, 0, W, HH);
    c.save(); c.beginPath(); c.rect(0, HH * 0.6, W, HH * 0.4); c.clip();                                     // the sun, the mountain, the sea
    const sx = W * 0.3, sy = HH * 0.755; const gl = c.createRadialGradient(sx, sy, 40, sx, sy, 330); gl.addColorStop(0, 'rgba(240,90,60,.35)'); gl.addColorStop(1, 'rgba(240,90,60,0)'); c.fillStyle = gl; c.fillRect(0, 0, W, HH);
    c.fillStyle = '#d8382a'; c.beginPath(); c.arc(sx, sy, 104, 0, 7); c.fill();
    c.fillStyle = '#5f7fa8'; c.beginPath(); c.moveTo(W * 0.24, HH * 0.9); c.quadraticCurveTo(W * 0.5, HH * 0.84, W * 0.625, HH * 0.695); c.lineTo(W * 0.7, HH * 0.695); c.quadraticCurveTo(W * 0.83, HH * 0.84, W * 1.08, HH * 0.9); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(W * 0.625, HH * 0.695); c.lineTo(W * 0.7, HH * 0.695); c.quadraticCurveTo(W * 0.733, HH * 0.745, W * 0.766, HH * 0.775); c.lineTo(W * 0.722, HH * 0.762); c.lineTo(W * 0.69, HH * 0.79); c.lineTo(W * 0.655, HH * 0.763); c.lineTo(W * 0.615, HH * 0.785); c.lineTo(W * 0.56, HH * 0.772); c.quadraticCurveTo(W * 0.597, HH * 0.745, W * 0.625, HH * 0.695); c.fill();
    for (let j = 0; j < 7; j++) for (let i = -1; i < 11; i++) {                                               // 青海波, the pattern of calm seas
      const r = 46, x = i * r * 2 + (j % 2 ? r : 0), y = HH * 0.905 + j * r * 0.52; for (const [f, col] of [[1, '#2f5f93'], [0.78, '#fdf6ea'], [0.6, '#2f5f93'], [0.4, '#fdf6ea'], [0.22, '#2f5f93']]) { c.fillStyle = col; c.beginPath(); c.arc(x, y + r * 0.5, r * f, Math.PI, 0); c.fill(); }
    }
    c.restore();
    c.strokeStyle = '#c9a24a'; c.lineWidth = 4; c.strokeRect(22, 22, W - 44, HH - 44);
    const col = (t, x, y, size, ls, ink) => { c.fillStyle = ink || '#2a1c14'; c.font = '700 ' + size + 'px ' + F1; c.textAlign = 'center'; c.textBaseline = 'middle'; let yy = y; for (const ch of t) { if (ch === ' ' || ch === '　') { yy += size * 0.5; continue; }
      if (ch === 'ー' || ch === '〜') { c.save(); c.translate(x, yy); c.rotate(Math.PI / 2); c.scale(1, -1); c.fillText(ch, 0, 0); c.restore(); } else if (/[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(ch)) c.fillText(ch, x + size * 0.12, yy - size * 0.1); else c.fillText(ch, x, yy); yy += size * (ls || 1.1); } return yy; };
    const clean = t => t.replace(/[。、]/g, '');
    if (L[0]) { const t = clean(L[0][0]), sz = Math.min(128, 572 / (t.length * 1.12)); col(t, W * 0.84, 96 + sz * 0.5, sz, 1.12); }
    const body = (t, x) => { t = clean(t); const ls = WRAP[t] || t.match(/.{1,11}/g); ls.forEach((l, k) => col(l, x - k * 62, 130 + k * 40, 46, 1.14)); return ls.length; };   // each new column starts a little lower, as in a letter
    let x = W * 0.63; if (L[1]) x -= 62 * body(L[1][0], x) + 26; if (L[2]) x -= 62 * body(L[2][0], x) + 26;
    if (L[3]) col(clean(L[3][0]), Math.max(118, x), 300, 34, 1.16);
    const from = root && root.querySelector('[data-from]'); const nm = (from ? from.value : rec().from || '').trim();
    if (L.length >= 4 && nm) { if (/^[\x20-\x7e]+$/.test(nm)) { c.save(); c.translate(64, 560); c.rotate(Math.PI / 2); c.fillStyle = '#2a1c14'; c.font = '600 30px ' + F1; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(nm, 130, 0); c.restore(); } else col(nm, 64, 680 - nm.length * 38, 34, 1.12); }
    const e = eto(cardYear()); c.fillStyle = '#b3261e'; c.beginPath(); const q = 104, qx = W - 74 - q, qy = HH * 0.6 - q * 0.2, rr = 14; c.moveTo(qx + rr, qy); c.arcTo(qx + q, qy, qx + q, qy + q, rr); c.arcTo(qx + q, qy + q, qx, qy + q, rr); c.arcTo(qx, qy + q, qx, qy, rr); c.arcTo(qx, qy, qx + q, qy, rr); c.fill();   // the seal
    c.fillStyle = '#fff6e6'; c.font = '700 78px ' + F1; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e[0], qx + q / 2, qy + q / 2 + 3);
  }
  async function saveCard() {
    const cv = root.querySelector('canvas.ny-nenga'); if (!cv) return; drawCard(cv);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (!blob) return; const name = 'nengajo-' + cardYear() + '.png';
    try { const f = new File([blob], name, { type: 'image/png' }); if (/Android|iPhone|iPad/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* ---------- the questions, in the places' own quiz ---------- */
  const mk = (q, sub, right, wrong, why, say) => { const opts = shuf([right].concat(wrong)); return { q, sub, opts: opts.map(H), a: opts.indexOf(right), why, say }; };
  function startQuiz(el, kind) {
    let qs = [];
    if (kind === 'zoni') {
      const nm = z => z.town + ' · ' + z.en.replace(/,.*/, '');
      qs = pick(F.zoni, 4).map(z => mk(H(z.line[0]) + '<div class="rd" style="font-size:13px">' + H(z.line[1]) + '</div>', 'Which town’s ozōni is this?', nm(z), pick(F.zoni.filter(x => x !== z), 3).map(nm), H(z.town) + ': ' + H(z.line[2]), z.line[0]));
      const z = pick(F.zoni, 1)[0]; qs.push({ q: H(z.town) + 'の餅は、丸？ 角？', sub: 'Is the mochi in ' + z.en.replace(/,.*/, '') + ' round or square?', say: z.town + 'の餅は、丸ですか。角ですか。', opts: ['丸 · round', '角 · square'], a: z.mochi === '丸' ? 0 : 1, why: H(z.town) + ' is ' + (z.mochi === '丸' ? 'west of 関ケ原: 丸餅, round.' : 'east of 関ケ原: 角餅, square.') });
    } else {
      const W = F.koyomi.flatMap(k => k.words), K = F.koyomi;
      qs = pick(K, 2).map(k => mk('「' + H(k.jp) + '」', 'When is it?', dateEn(k.d), pick([...new Set(K.map(x => dateEn(x.d)))].filter(x => x !== dateEn(k.d)), 3), H(k.jp) + '（' + H(k.kana) + '）: ' + dateEn(k.d) + '.', k.jp))
        .concat(pick(W, 2).map(w => mk('「' + H(w[0]) + '」', 'What does it mean?', w[2], pick(W.filter(x => x[2] !== w[2]), 3).map(x => x[2]), H(w[0]) + '（' + H(w[1]) + '）: ' + H(w[2]) + '.', w[0])));
      const k = pick(K, 1)[0]; qs.push(mk(H(k.line[0]) + '<div class="rd" style="font-size:13px">' + H(k.line[1]) + '</div>', 'Which day is she talking about?', k.jp, pick([...new Set(K.map(x => x.jp))].filter(x => x !== k.jp && !k.line[0].includes(x)), 3), H(k.jp) + ': ' + H(k.line[2]), k.line[0]));
    }
    C.quiz(el, qs, (ok, n) => {
      const r = rec(); r.best[kind] = Math.max(r.best[kind] || 0, Math.round(ok / n * 100)); keep(r);
      if (ok) C.pts(ok * 2, 'New Year: ' + (kind === 'zoni' ? 'the soup map' : 'the calendar'));
      C.say(ok === n ? '満点！すごいですね！' : 'よくがんばりました！', ok === n ? 'Full marks! Brilliant!' : 'Nicely done!', ok === n ? 'proud' : 'encouraging');
    });
  }
  const dateEn = d => d[1] + ' ' + (d[0] === 12 ? 'December' : 'January');

  function onClick(e) {
    const ears = e.target.closest('[data-ears]'); if (ears) { const r = rec(); r.ears = ears.checked; keep(r); return; }
    const b = e.target.closest('[data-a]'); if (!b || !root || !root.contains(b)) return;
    act(b.dataset.a, b.dataset.v, b);
  }
  function act(a, v, b) {
    if (a === 'reveal') { b.classList.remove('blur'); return; }
    if (a === 'say') { C.speak(v); return; }
    if (a === 'back') { unmount(); if (back) back(); return; }
    if (a === 'tab') return go(v);
    if (a === 'deck') { deck = v; look = null; render(); return; }
    if (a === 'deal') return deal();
    if (a === 'look') { look = look === v ? null : v; render(); const l = root.querySelector('.ny-look'); if (l) l.scrollIntoView({ block: 'nearest' }); return; }
    if (a === 'card') return touch(v, b);
    if (a === 'again') { if (G && !G.over) read(DECK[G.d].say(G.q[G.i])); return; }
    if (a === 'next') return nextCard();
    if (a === 'quit') { stopHint(); G = null; render(); top(); return; }
    if (a === 'box') { newBox(); render(); top(); const c = B.q[0]; C.say(c.wish[0], c.wish[2], 'encouraging'); return; }
    if (a === 'dish') return tryDish(v);
    if (a === 'nextdish') return nextDish();
    if (a === 'town') { zo = v; const z = F.zoni.find(x => x.id === v); const y = root.parentNode ? root.parentNode.scrollTop : 0; render(); if (root.parentNode) root.parentNode.scrollTop = y; const p = root.querySelector('.ny-town'); if (p) p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); C.say(z.line[0], z.line[2], 'happy'); return; }
    if (a === 'who') { N = { who: v, lines: [], tried: [], ok: false, first: 0, eto: N ? N.eto : null }; render(); top(); const q = stepsOf(v)[0].q; C.say(q[0], q[2], 'explain'); return; }
    if (a === 'write') return write(+v);
    if (a === 'nextline') return nextLine();
    if (a === 'readcard') { C.speak(N.lines.map(l => l[0]).join('。')); return; }
    if (a === 'savecard') { saveCard(); return; }
    if (a === 'eto') { if (!N) N = { who: '', lines: [], tried: [], ok: false, first: 0 }; N.eto = +v; const d = root.querySelector('.ny-etod'); root.querySelectorAll('.ny-eto button').forEach(x => x.classList.toggle('on', x === b)); if (d) d.innerHTML = etoLine(+v); C.speak(F.eto[+v][1] + 'どし'); return; }
  }
  document.addEventListener('input', e => { const t = e.target; if (!root || !t || !t.matches || !t.matches('[data-from]') || !root.contains(t)) return; const r = rec(); r.from = t.value.slice(0, 24); keep(r); const cv = root.querySelector('canvas.ny-nenga'); if (cv) drawCard(cv); });

  window.KNew = { door, mount, unmount, TABS, data: F, inSeason, when, cardYear, eto, bare, state: () => ({ G, B, N, tab, deck }) };
})();
