/* 言花 Kotohana · learning places (platforms)
   Each place ties together a backdrop, her outfit, music and its own lessons: a story walk with choices, word and
   kanji cards, culture notes and a wrap-up quiz, or a coaching mode (the gym). Adding a place means adding an entry to
   PLATFORMS and, for a story, an entry to STORIES; painted backdrops dropped into bg/ replace the drawn ones. */
(() => {
  'use strict';
  const KV = window.KV; if (!KV || !window.KScene) { console.warn('platforms: the Talk layout did not load'); return; }
  const H = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const HAS = window.KASSETS || null, hasBg = f => !HAS || HAS.bg.includes(String(f).replace(/^bg\//, '')), hasOutfit = o => !HAS || HAS.outfits.includes(o);

  /* ---------- look ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .kp-bar { max-width: 1320px; margin: 0 auto; padding: 0 18px 8px; }
  .kp-bar .kp-h { display: flex; align-items: baseline; gap: 8px; margin: 2px 0 8px; flex-wrap: wrap; } .kp-bar .kp-h b { font-size: 15px; } .kp-bar .kp-h span { color: var(--muted); font-size: 13px; }
  .kp-row { display: flex; gap: 10px; overflow-x: auto; padding: 3px 3px 10px; scroll-snap-type: x proximity; }
  .kp-card { flex: 0 0 172px; scroll-snap-align: start; border-radius: 16px; background: var(--card); box-shadow: 0 4px 14px rgba(40,50,100,.1), inset 0 0 0 1px var(--line); padding: 0; overflow: hidden; text-align: left; position: relative; color: var(--ink); transition: transform .15s, box-shadow .15s; }
  .kp-card:hover { background: var(--card); transform: translateY(-2px); }
  .kp-card .kp-th { display: block; width: 100%; height: 96px; background: linear-gradient(135deg, #c9d4f2, #f3d9e6); }
  .kp-card .kp-tx { display: block; padding: 7px 11px 10px; } .kp-card b { display: block; font-size: 15px; } .kp-card b small { font-weight: 500; color: var(--muted); font-size: 11px; margin-left: 5px; }
  .kp-card .kp-en { display: block; font-size: 12.5px; font-weight: 600; } .kp-card .kp-sub { display: block; color: var(--muted); font-size: 11.5px; line-height: 1.3; margin-top: 2px; }
  .kp-card .kp-tag { position: absolute; top: 7px; left: 7px; font-size: 11px; padding: 2px 8px; border-radius: 999px; background: rgba(255,255,255,.93); color: var(--accent); font-weight: 700; }
  .kp-card .kp-best { position: absolute; top: 7px; right: 7px; font-size: 11px; padding: 2px 7px; border-radius: 999px; background: rgba(232,182,76,.95); color: #3b2a07; font-weight: 700; }
  .kp-card.soon { opacity: .6; } .kp-card.on { box-shadow: 0 0 0 2.5px var(--accent), 0 8px 20px rgba(40,50,100,.18); }
  .kp-sheet { position: fixed; top: 0; right: 0; bottom: 0; width: min(560px, 100vw); background: var(--bg); box-shadow: -14px 0 40px rgba(20,30,70,.24); z-index: 60; display: flex; flex-direction: column; transform: translateX(105%); transition: transform .35s ease; }
  .kp-sheet.open { transform: none; } .kp-sheet.open.min { transform: translateX(calc(100% - 56px)); cursor: pointer; }
  .kp-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; background: var(--card); border-bottom: 1px solid var(--line); }
  .kp-head .t { flex: 1; min-width: 0; } .kp-head b { font-size: 16px; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .kp-head small { color: var(--muted); font-size: 12px; } .kp-head button { padding: 6px 11px; }
  .kp-body { flex: 1; overflow-y: auto; padding: 14px; overscroll-behavior: contain; }
  .kp-box { background: var(--card); border-radius: 16px; padding: 12px 14px; box-shadow: inset 0 0 0 1px var(--line); margin: 0 0 12px; }
  .kp-box h3 { margin: 0 0 8px; font-size: 15px; } .kp-box h3 small { color: var(--muted); font-weight: 500; margin-left: 6px; font-size: 12.5px; }
  .kp-sheet .rd { color: var(--muted); font-size: 12px; font-weight: 400; } .kp-sheet .sp { padding: 2px 7px; font-size: 13px; background: #eef1fa; line-height: 1.3; }
  .kp-sheet button.big { width: 100%; padding: 12px; font-size: 16px; margin: 4px 0 12px; }
  .kp-line { margin: 0 0 8px; padding: 8px 11px; border-radius: 14px; background: #f6f7fc; animation: in .3s ease-out; } .kp-line.me { background: #e6ebfb; margin-left: 30px; }
  .kp-line .jp { font-size: 16px; line-height: 1.5; } .kp-line .en { font-size: 13px; color: var(--muted); transition: filter .2s; }
  .en-hide .kp-line .en { filter: blur(5px); cursor: pointer; user-select: none; } .en-hide .kp-line .en.show { filter: none; }
  .kp-choice button { display: block; width: 100%; text-align: left; margin: 6px 0; border-radius: 14px; padding: 9px 12px; background: #fff; box-shadow: inset 0 0 0 1px var(--line); }
  .kp-mic { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 8px; } .kp-mic button { border-radius: 99px; padding: 7px 14px; background: #263a7a; color: #fff; font-weight: 600; } .kp-mic button[data-hear] { background: #fff; color: #263a7a; box-shadow: inset 0 0 0 1px var(--line); } .kp-mic button:disabled { opacity: 0.5; }
  .kp-heard { font-size: 14px; color: #3c4a6e; } .kp-heard b { color: #e0a72a; letter-spacing: 1px; } .kp-heard .xp { color: #2f8a5a; font-weight: 600; } .kp-shadow .kp-line b { font-size: 19px; display: block; } .kp-shadow .kp-line .rd { color: #6b7896; }
  .kp-choice button b { font-weight: 600; } .kp-choice button.ok, .kp-q .opts button.ok { box-shadow: inset 0 0 0 2px #3d9a6a; background: #eefaf3; } .kp-choice button.no, .kp-q .opts button.no { box-shadow: inset 0 0 0 2px #d9746a; background: #fdf0ee; }
  .kp-word { display: flex; gap: 10px; align-items: baseline; padding: 7px 0; border-top: 1px solid var(--line); } .kp-word:first-of-type { border-top: 0; } .kp-word b { font-size: 17px; min-width: 6.5em; }
  .kp-tagx { font-size: 11px; background: #fff1dc; color: #8a5a12; border-radius: 6px; padding: 0 5px; white-space: nowrap; }
  .kp-kanji { display: flex; gap: 12px; align-items: center; padding: 6px 0; } .kp-kanji .k { flex: 0 0 58px; font-size: 40px; line-height: 58px; font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; text-align: center; background: #f6f7fc; border-radius: 12px; }
  .kp-prog { display: flex; gap: 4px; margin: 2px 0 10px; } .kp-prog i { flex: 1; height: 5px; border-radius: 99px; background: #dfe3ef; } .kp-prog i.on { background: var(--accent); } .kp-prog i.now { background: var(--gold); }
  .kp-q .q { font-size: 22px; margin: 4px 0; } .kp-q .sub { color: var(--muted); margin-bottom: 8px; }
  .kp-q .opts button { display: block; width: 100%; text-align: left; margin: 6px 0; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 1px var(--line); padding: 10px 12px; }
  .kp-q .why { background: #f6f7fc; border-radius: 12px; padding: 8px 10px; margin: 8px 0; font-size: 14px; }
  .kp-score { font-size: 34px; font-weight: 800; text-align: center; margin: 8px 0 2px; color: var(--accent); }
  .kp-stops { margin: 6px 0 10px; padding-left: 22px; } .kp-stops li { margin: 2px 0; } .kp-cb { display: flex; gap: 8px; align-items: center; font-size: 13.5px; }
  @media (max-width: 760px) { .kp-sheet { width: 100vw; top: 40vh; border-radius: 18px 18px 0 0; transform: translateY(105%); box-shadow: 0 -10px 30px rgba(20,30,70,.24); } .kp-sheet.open { transform: none; } .kp-sheet.open.min { transform: translateY(calc(100% - 54px)); } }
  /* fitness */
  .kf .kf-tabs { display: flex; gap: 5px; overflow-x: auto; margin: 0 0 12px; padding-bottom: 2px; }
  .kf .kf-tabs button { flex: 0 0 auto; padding: 6px 12px; font-size: 14px; background: #e6e9f4; line-height: 1.15; text-align: center; } .kf .kf-tabs button small { display: block; font-size: 10.5px; color: var(--muted); }
  .kf .kf-tabs button.on { background: var(--accent); color: #fff; } .kf .kf-tabs button.on small { color: #dfe4ff; }
  .kf .fine { color: var(--muted); font-size: 12px; margin: 6px 0; } .kf button.sm { padding: 4px 10px; font-size: 13px; } .kf button.big { width: 100%; padding: 12px; font-size: 16px; margin: 8px 0 4px; }
  .kf .bar { height: 8px; background: #e6e9f4; border-radius: 99px; overflow: hidden; margin: 6px 0; } .kf .bar i { display: block; height: 100%; background: var(--accent); border-radius: 99px; transition: width .4s; } .kf .bar.over i { background: #d9746a; }
  .kf .kf-g2, .kf .kf-g3 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: end; } .kf .kf-g3 { grid-template-columns: repeat(3, 1fr); }
  .kf .kf-g3 b, .kf .kf-g2 > div b { font-size: 20px; margin: 0 2px; } .kf .kf-g3 small { color: var(--muted); font-size: 11.5px; }
  .kf label { display: block; font-size: 13px; } .kf label .rd { font-size: 11px; }
  .kf input[type=number], .kf input[type=text], .kf textarea { font: inherit; padding: 7px 9px; border: 1px solid var(--line); border-radius: 10px; background: #fff; width: 100%; margin-top: 3px; color: var(--ink); }
  .kf .kf-cb { display: flex; gap: 8px; align-items: center; margin: 8px 0; } .kf .kf-cb input { width: auto; }
  .kf .kf-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 10px; } .kf .kf-chips button { padding: 5px 11px; font-size: 13px; } .kf .kf-chips button.on { background: var(--accent); color: #fff; } .kf .kf-chips button.on small { color: #dfe4ff; } .kf .kf-chips small { color: var(--muted); font-size: 11px; }
  .kf .kf-chips.mus span { background: #eef1fa; border-radius: 99px; padding: 2px 9px; font-size: 12.5px; }
  .kf .kf-ex { display: flex; justify-content: space-between; gap: 10px; padding: 8px 0; border-top: 1px solid var(--line); align-items: center; } .kf .kf-ex:first-of-type { border-top: 0; }
  .kf .kf-tg { text-align: right; font-size: 13px; white-space: nowrap; } .kf .kf-mini { margin: 4px 0 10px; padding-left: 20px; font-size: 14px; } .kf .kf-mini li { margin: 2px 0; }
  .kf .kf-t { width: 100%; border-collapse: collapse; font-size: 13.5px; } .kf .kf-t td, .kf .kf-t th { padding: 6px 4px; border-top: 1px solid var(--line); text-align: left; vertical-align: middle; } .kf .kf-t th small { color: var(--muted); font-weight: 400; }
  .kf .kf-dn { display: flex; align-items: center; justify-content: space-between; margin: 0 0 10px; } .kf .kf-dn b { font-size: 16px; }
  .kf .kf-label { background: #fff; border: 2px solid #232842; border-radius: 8px; padding: 8px 12px; margin: 0 0 12px; font-size: 14px; } .kf .kf-lt { font-weight: 700; border-bottom: 3px solid #232842; padding-bottom: 4px; margin-bottom: 2px; }
  .kf .kf-lr { display: flex; justify-content: space-between; border-top: 1px solid #cfd3e0; padding: 4px 0; gap: 8px; } .kf .kf-lr small { color: var(--muted); }
  .kf .kf-add { box-shadow: inset 0 0 0 2px var(--accent); } .kf .kf-list { max-height: 300px; overflow-y: auto; margin-top: 6px; }
  .kf .kf-list button { display: block; width: 100%; text-align: left; border-radius: 10px; margin: 3px 0; background: #f6f7fc; padding: 7px 10px; } .kf .kf-list button.on { background: #e3e8fb; box-shadow: inset 0 0 0 1.5px var(--accent); } .kf .kf-list small { display: block; color: var(--muted); font-size: 12px; }
  .kf .kf-pick { background: #f6f7fc; border-radius: 12px; padding: 10px; margin: 8px 0; font-size: 13.5px; } .kf .kf-own { margin-top: 10px; } .kf .kf-own summary { cursor: pointer; color: var(--accent); font-weight: 600; }
  .kf .kf-cups { display: flex; gap: 5px; flex-wrap: wrap; } .kf .kf-cups button { width: 28px; height: 34px; padding: 0; border-radius: 5px 5px 11px 11px; background: #e6eef9; box-shadow: inset 0 0 0 1px #c9d8ee; } .kf .kf-cups button.on { background: linear-gradient(180deg, #a9d6f5, #5aa7e0); }
  .kf .kf-cups.veg button { border-radius: 50% 50% 40% 40%; } .kf .kf-cups.veg button.on { background: linear-gradient(180deg, #a5dc8c, #5fae4a); }
  .kf .kf-check { box-shadow: inset 0 0 0 2px var(--gold); } .kf .kf-tip { background: #fffaf0; } .kf .kf-chart { width: 100%; height: auto; display: block; }
  .kf .kf-dots { display: flex; gap: 5px; margin: 6px 0; } .kf .kf-dots i { width: 11px; height: 11px; border-radius: 50%; background: #dfe3ef; display: inline-block; } .kf .kf-dots i.on { background: var(--accent); }
  .kf .kf-warn { background: #fff4e5; border-radius: 10px; padding: 7px 10px; font-size: 13px; color: #7a4b12; }
  .kf .kf-pt { display: flex; justify-content: space-between; align-items: center; margin: 0 0 10px; font-variant-numeric: tabular-nums; color: var(--muted); }
  .kf .kf-rest { text-align: center; background: #eef3ff; } .kf .kf-big { font-size: 60px; font-weight: 800; text-align: center; font-variant-numeric: tabular-nums; line-height: 1.1; margin: 4px 0; color: var(--accent); }
  .kf .kf-name { font-size: 26px; font-weight: 800; line-height: 1.25; margin-top: 2px; } .kf .kf-tl { font-size: 15px; font-weight: 600; margin: 8px 0; }
  .kf .kf-cues { margin: 8px 0; } .kf .kf-cue { display: flex; gap: 8px; align-items: flex-start; padding: 5px 0; border-top: 1px dashed var(--line); } .kf .kf-cue i { font-style: normal; font-size: 11px; color: var(--accent); background: #eef1fa; border-radius: 6px; padding: 0 5px; } .kf .kf-cue small { color: var(--muted); }
  .kf .kf-sg { background: #fffaf0; border-radius: 10px; padding: 7px 10px; font-size: 13.5px; } .kf .kf-pm { display: flex; gap: 6px; align-items: center; } .kf .kf-pm input { text-align: center; font-size: 18px; } .kf .kf-pm button { padding: 6px 12px; font-size: 18px; }
  .kf .kf-done { text-align: center; }
  .kp-arch { font-size: 13px; font-weight: 700; color: #6e5014; background: linear-gradient(90deg, #fff4dc, #fdf0f4); border-radius: 12px; padding: 7px 12px; margin: 0 0 10px; } .kp-arch small { display: block; font-weight: 500; color: var(--muted); font-size: 11.5px; }
  .kp-arcnote { font-size: 13px; background: #f6f7fc; border-radius: 12px; padding: 8px 11px; margin: 0 0 10px; color: #3c4a6e; } .kp-arcnote.on { background: linear-gradient(90deg, #fff4dc, #fdf0f4); color: #5e4512; font-weight: 600; }
  .kp-ask button { display: block; width: 100%; text-align: left; margin: 6px 0; border-radius: 14px; padding: 9px 12px; background: #fff; box-shadow: inset 0 0 0 1px var(--line); } .kp-ask button b { font-weight: 600; } .kp-ask button.on { box-shadow: inset 0 0 0 2px #c98a2e; background: #fff8ea; }
  .kp-leaf { background: linear-gradient(160deg, #f1f9ec, #fffdf6); box-shadow: inset 0 0 0 1.5px #a7cf8d; animation: kp-leafin .7s ease-out; } .kp-leaf .kp-lw b { font-size: 26px; display: block; font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; } .kp-leaf .kp-lw .en { font-size: 13.5px; font-weight: 600; color: #3f6b2c; }
  @keyframes kp-leafin { from { transform: translateY(14px) rotate(-2deg); opacity: 0; } to { transform: none; opacity: 1; } }
  .kp-card .kp-arcb { position: absolute; top: 70px; left: 7px; font-size: 11px; padding: 2px 8px; border-radius: 999px; background: #fff4dc; color: #6e5014; font-weight: 700; box-shadow: 0 1px 4px rgba(0,0,0,.14); }
  .kp-card .kp-leafb { position: absolute; top: 68px; right: 8px; font-size: 16px; filter: drop-shadow(0 1px 2px rgba(0,0,0,.25)); }
  .kp-leaves { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 6px; margin: 8px 0; }
  .kp-sheet .kp-lf { border-radius: 12px; padding: 6px 6px 7px; background: #f1f2f6; text-align: center; line-height: 1.2; box-shadow: inset 0 0 0 1px var(--line); color: var(--muted); }
  .kp-lf i { display: block; font-style: normal; font-size: 10.5px; } .kp-lf b { display: block; font-size: 14px; margin: 3px 0; color: var(--ink); font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; } .kp-lf small { font-size: 10.5px; }
  .kp-sheet .kp-lf.on { background: linear-gradient(160deg, #eef8e8, #fffdf6); box-shadow: inset 0 0 0 1.5px #a7cf8d; color: #3f6b2c; } .kp-lf:disabled { opacity: .7; cursor: default; }
  .kp-nbn { font-size: 13px; color: var(--muted); } .kp-nbn b { font-size: 24px; color: #3f6b2c; } .kp-lfd { min-height: 1.2em; font-size: 13.5px; }
  .kp-mem { margin: 4px 0; padding-left: 18px; } .kp-mem li { margin: 5px 0; } .kp-mem b { color: #6e5014; }
  .kp-letter { border-radius: 6px; padding: 18px 20px 8px; margin: 0 0 12px; box-shadow: 0 6px 22px rgba(60,40,10,.14), inset 0 0 0 1px #eadfc6; background: #fffdf6 repeating-linear-gradient(transparent 0 31px, #f1e9d6 31px 32px); font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; }
  .kp-letter p { margin: 0 0 10px; font-size: 16px; line-height: 1.9; animation: in .5s ease-out; } .kp-letter p .en { display: block; font-family: system-ui, sans-serif; font-size: 12.5px; color: var(--muted); line-height: 1.45; transition: filter .2s; }
  .kp-letter.en-hide p .en { filter: blur(5px); cursor: pointer; user-select: none; } .kp-letter.en-hide p .en.show { filter: none; } .kp-letter .lh { font-weight: 700; } .kp-letter .ls { text-align: right; }
  .kp-waka .kp-wk { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 6px 0 8px; font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; } .kp-waka .kp-wk span { display: flex; flex-direction: column; } .kp-waka .kp-wk b { font-size: 19px; font-weight: 600; } .kp-waka .kp-wk small { font-size: 11px; color: var(--muted); font-family: system-ui, sans-serif; }
  .kp-gift { text-align: center; background: linear-gradient(160deg, #fdf0f4, #fff8ea); }`;
  document.head.appendChild(css);

  /* ---------- a notebook of every word met, shared by all places ---------- */
  const NKEY = 'kotohana.notebook';
  let NB = (() => { try { return JSON.parse(localStorage.getItem(NKEY)) || {}; } catch (e) { return {}; } })();
  const KNote = window.KNote = {
    get: k => NB[k] || null,
    mark(k, ok, info) { const o = NB[k] || (NB[k] = { r: 0, w: 0, s: 0 }); if (info) Object.assign(o, info); if (ok === true) o.r++; else if (ok === false) o.w++; else o.s++; o.t = Date.now(); try { localStorage.setItem(NKEY, JSON.stringify(NB)); } catch (e) {} return o; },
    all: () => NB
  };

  /* ---------- her Japanese voice for single words and short cues ---------- */
  let jaV = null, warned = false;
  const pickV = () => { try { jaV = speechSynthesis.getVoices().find(v => /^ja/i.test(v.lang)) || null; } catch (e) {} return jaV; };
  if (window.speechSynthesis) { pickV(); try { speechSynthesis.addEventListener('voiceschanged', pickV); } catch (e) {} }
  function jaSpeak(t, quiet) {
    if (window.KT && KT.gameVoice()) { KT.say(t); return; }
    const v = jaV || pickV();
    if (!v) { if (!quiet && !warned) { warned = true; KV.toast('This browser has no Japanese voice. Edge and Chrome have one built in.'); } return; }
    try { const u = new SpeechSynthesisUtterance(t); u.lang = 'ja-JP'; u.voice = v; u.rate = 0.95; speechSynthesis.speak(u); } catch (e) {}
  }
  const voiceOn = () => { const c = document.getElementById('voice'); return !!(c && c.checked); };
  const jaCue = t => { if (voiceOn()) jaSpeak(t, true); };
  const MOODS = new Set(Object.keys(KV.MOODS || {}));
  function say(jp, en, mood) { try { return KV.speak(jp, en, MOODS.has(mood) ? mood : 'neutral') || Promise.resolve(); } catch (e) { console.warn(e); return Promise.resolve(); } }

  /* ---------- a quiz, one question at a time ---------- */
  function quiz(el, qs, done) {
    let i = 0, ok = 0;
    const show = () => {
      if (i >= qs.length) { el.innerHTML = '<div class="kp-score">' + ok + ' / ' + qs.length + '</div><p style="text-align:center">' + (ok === qs.length ? '満点！ · Full marks!' : ok >= qs.length * 0.7 ? 'よくできました！ · Well done!' : 'また練習しよう · Let’s practise again soon') + '</p>'; if (done) done(ok, qs.length); return; }
      const q = qs[i];
      el.innerHTML = '<div class="kp-q"><div class="kp-prog">' + qs.map((_, k) => '<i class="' + (k < i ? 'on' : k === i ? 'now' : '') + '"></i>').join('') + '</div><div class="q">' + q.q + (q.say ? ' <button class="sp" data-say="' + H(q.say) + '">🔊</button>' : '') + '</div><div class="sub">' + H(q.sub || '') + '</div><div class="opts">' + q.opts.map((o, k) => '<button data-k="' + k + '">' + o + '</button>').join('') + '</div><div class="after"></div></div>';
      const opts = el.querySelector('.opts');
      opts.querySelectorAll('button').forEach(b => b.onclick = () => {
        if (opts.dataset.done) return; opts.dataset.done = 1;
        const k = +b.dataset.k, right = k === q.a; if (right) ok++;
        b.classList.add(right ? 'ok' : 'no'); opts.querySelectorAll('button')[q.a].classList.add('ok');
        if (q.key) KNote.mark(q.key, right);
        el.querySelector('.after').innerHTML = '<div class="why">' + (right ? '⭕ 正解！ ' : '❌ ') + (q.why || '') + '</div><button class="primary" data-next>次へ · Next</button>';
        el.querySelector('[data-next]').onclick = () => { i++; show(); };
      });
      const s = el.querySelector('[data-say]'); if (s) s.onclick = () => jaSpeak(s.dataset.say);
    };
    show();
  }
  window.KUI = { quiz, jaSpeak };

  /* ---------- stories: [who, mood, Japanese, English]; choices: [Japanese, reading, English, right?, [mood, reply, reply in English]] ---------- */
  const STORIES = {
    shibuya: {
      title: ['渋谷ギャルさんぽ', 'しぶや ギャル さんぽ', 'A Shibuya walk with gyaru Kotohana'],
      about: 'From Hachikō to Omotesandō and back to Shibuya at night: casual speech and gyaru slang next to the polite forms you use with shop staff, the kanji on Tokyo’s signs, and everyday life in the city.',
      hello: ['やっほー！今日はギャルのことはが、東京を案内してあげる！', 'Heyy! Today gyaru Kotohana is showing you around Tokyo!', 'excited'],
      stops: [
        { scene: 'shibuya', img: 'bg/shibuya-hachiko.webp', t: ['ハチ公前', 'ハチこう まえ', 'The Hachikō statue'],
          lines: [['k', 'excited', 'おまたせ〜！ごめん、待った？', 'Sorry to keep you waiting~! Did you wait long?']],
          choice: { q: ['なんて答える？', 'なんて こたえる？', 'How do you answer?'], opts: [
            ['ううん、今来たところ！', 'ううん、いま きた ところ！', 'Nope, I just got here!', 1, ['laugh', 'それ、待ち合わせの定番セリフじゃん！ウケる〜！', 'That’s THE classic meet-up line! LOL~!']],
            ['はい、30分待ちました。', 'はい、さんじゅっぷん まちました。', 'Yes, I waited thirty minutes.', 0, ['sorry', 'マジごめん！お詫びにクレープおごるね！', 'So sorry, for real! I’ll treat you to a crepe to make up for it!']],
            ['おはようございます、先生。', 'おはよう ございます、せんせい。', 'Good morning, teacher.', 0, ['laugh', '今日は先生じゃなくて、ギャルのことはだよ〜！タメ口でいこ！', 'Today I’m not your teacher, I’m gyaru Kotohana~! Let’s talk casually!']]] },
          after: [['k', 'explain', 'ここはハチ公前。渋谷で待ち合わせっていったら、ここだよね。', 'This is Hachikō. If you’re meeting up in Shibuya, it’s here.'], ['k', 'comfort', 'ハチ公はね、亡くなった飼い主を、駅で10年近く待ち続けた犬なんだって。', 'Hachikō was a dog who kept waiting at the station for nearly ten years for his owner, who had died.']],
          words: [['待ち合わせ', 'まちあわせ', 'meeting up at an agreed place', ''], ['おまたせ', 'おまたせ', 'sorry to keep you waiting', 'カジュアル · casual'], ['今来たところ', 'いま きた ところ', 'I just got here', ''], ['タメ口', 'タメぐち', 'casual speech between equals', 'カジュアル · casual'], ['飼い主', 'かいぬし', '(pet) owner', '']],
          kanji: [['駅', 'エキ', 'station', '渋谷駅（しぶやえき）Shibuya Station'], ['口', 'くち・ぐち', 'mouth; an exit or entrance', 'ハチ公口（ハチこうぐち）the Hachikō exit']],
          culture: 'People in Tokyo say “Hachikō-mae” (in front of Hachikō) for a meeting point, and the station exit beside the statue is ハチ公口. Being a few minutes early is normal; おまたせ is what the person who arrives second says.' },
        { scene: 'shibuya', img: 'bg/shibuya-crossing.webp', t: ['スクランブル交差点', 'スクランブル こうさてん', 'The scramble crossing'],
          lines: [['k', 'excited', '見て！スクランブル交差点！信号が青になると、全部の方向から一気に渡るの。', 'Look! The scramble crossing! When the light turns green, everyone crosses from every direction at once.'], ['k', 'explain', 'ちなみに日本では、緑の信号も「青」って言うんだよ。', 'By the way, in Japan we call the green light “blue” (ao).']],
          choice: { q: ['「信号が変わった！渡ろう」って言いたい。', 'しんごうが かわった！わたろう', 'You want to say: “The light changed! Let’s cross.”'], opts: [
            ['信号、青になった！渡ろう！', 'しんごう、あおに なった！わたろう！', 'The light’s turned green! Let’s cross!', 1, ['happy', '正解！行こ行こ！', 'Right! Let’s go, let’s go!']],
            ['信号、緑になった！渡ろう！', 'しんごう、みどりに なった！わたろう！', 'The light’s turned green (midori)! Let’s cross!', 0, ['thinking', '通じるけど、普通は「青」って言うよ〜。', 'People would get it, but we usually say “ao”~.']],
            ['信号、赤になった！渡ろう！', 'しんごう、あかに なった！わたろう！', 'The light’s turned red! Let’s cross!', 0, ['surprised', '赤は止まれ！渡っちゃダメ〜！', 'Red means stop! Don’t cross~!']]] },
          after: [['k', 'encouraging', '人が多いから、はぐれないでね！', 'It’s crowded, so don’t get separated!']],
          words: [['交差点', 'こうさてん', 'intersection', ''], ['信号', 'しんごう', 'traffic light', ''], ['青信号', 'あおしんごう', 'green light (literally “blue light”)', ''], ['渡る', 'わたる', 'to cross', ''], ['はぐれる', 'はぐれる', 'to get separated from your group', '']],
          kanji: [['止', 'と(まる)・シ', 'to stop', '止まれ（とまれ）STOP, painted on the road'], ['青', 'あお・セイ', 'blue; green (lights and leaves)', '青信号（あおしんごう）green light']],
          culture: 'At peak times thousands of people cross at once. Even on an empty road, people in Japan usually wait for the green light.' },
        { scene: 'shibuya', img: 'bg/shibuya-109.webp', t: ['SHIBUYA109', 'しぶや いちまるきゅう', 'The 109 fashion building'],
          lines: [['k', 'excited', 'ここが109（いちまるきゅう）！ギャルの聖地だよ〜！', 'Here’s 109 (ichi-maru-kyū)! The holy land of gyaru~!'], ['k', 'explain', '90年代は、ここの店員さんがギャルファッションの流行を作ってたんだって。', 'In the ’90s, the shop staff here set the gyaru fashion trends.'], ['k', 'curious', 'ねえ、この服、試着してみない？', 'Hey, why don’t you try this on?']],
          choice: { q: ['店員さんに試着できるか聞く。', 'てんいんさんに しちゃく できるか きく。', 'Ask the shop assistant if you can try it on.'], opts: [
            ['すみません、試着してもいいですか？', 'すみません、しちゃく しても いいですか？', 'Excuse me, may I try this on?', 1, ['proud', '完璧！店員さんには丁寧語ね。', 'Perfect! Polite speech with shop staff.']],
            ['これ、着てもいい？', 'これ、きても いい？', 'Can I wear this?', 0, ['thinking', '友だちにはOKだけど、店員さんには「試着してもいいですか？」だよ。', 'Fine with a friend, but with staff say “shichaku shite mo ii desu ka?”']],
            ['これ、ください。', 'これ、ください。', 'I’ll take this.', 0, ['laugh', 'え、もう買うの？決めるのはや〜！', 'Wait, you’re buying it already? So decisive~!']]] },
          after: [['k', 'happy', 'めっちゃ似合ってる！マジ盛れてる〜！', 'It looks so good on you! Seriously on point~!']],
          words: [['試着', 'しちゃく', 'trying clothes on', ''], ['試着室', 'しちゃくしつ', 'fitting room', ''], ['似合う', 'にあう', 'to suit (someone)', ''], ['流行', 'りゅうこう', 'trend; fashion', ''], ['盛れる', 'もれる', 'to look great (photos, styling)', 'ギャル語 · gyaru'], ['めっちゃ', 'めっちゃ', 'really; super', 'カジュアル · casual']],
          kanji: [['試', 'ため(す)・シ', 'to try', '試着（しちゃく）trying on'], ['新', 'あたら(しい)・シン', 'new', '新作（しんさく）new arrivals']],
          culture: 'Shop staff greet you with いらっしゃいませ. You don’t need to reply; a small nod is fine. Fitting rooms usually ask you to take your shoes off and may hand you a face cover (フェイスカバー) so makeup doesn’t mark the clothes.' },
        { scene: 'shibuya', img: 'bg/shibuya-centergai.webp', t: ['センター街', 'センターがい', 'Center Gai'],
          lines: [['k', 'excited', '次はプリ撮ろ！プリクラはギャルの必須アイテムだよ。', 'Next, let’s take purikura! It’s a gyaru essential.'], ['k', 'explain', '「プリ」はプリクラのこと。撮ったら落書きして、もっと盛るの！', '“Puri” means purikura. After taking them, you doodle on them and glam them up even more!']],
          choice: { q: ['「どのポーズにする？」――ピースしようと誘う。', 'どの ポーズに する？', '“Which pose?” Suggest a peace sign.'], opts: [
            ['ピースしよう！', 'ピース しよう！', 'Let’s do a peace sign!', 1, ['laugh', '定番！じゃあ、せーの！', 'The classic! OK, ready, set—!']],
            ['ピースしない？', 'ピース しない？', 'Shall we do a peace sign?', 1, ['happy', 'いいね！ギャルピースね！', 'Nice! Gyaru peace!']],
            ['ピースしてください。', 'ピース して ください。', 'Please do a peace sign.', 0, ['thinking', '丁寧すぎ〜！友だちには「ピースしよう！」でいいよ。', 'Too polite~! With friends, “piisu shiyō!” is fine.']]] },
          after: [['k', 'happy', '見て、めっちゃ盛れた！目、大きくなってない？', 'Look, these came out amazing! Don’t our eyes look bigger?']],
          words: [['プリ（プリクラ）', 'プリ', 'photo-sticker booth', '若者言葉 · youth slang'], ['撮る', 'とる', 'to take (a photo)', ''], ['落書き', 'らくがき', 'doodles', ''], ['せーの', 'せーの', 'ready, set (to do something together)', ''], ['〜しよう', '〜しよう', 'let’s … (casual)', 'カジュアル · casual'], ['ギャルピース', 'ギャルピース', 'gyaru peace sign (an upside-down V)', 'ギャル語 · gyaru']],
          kanji: [['撮', 'と(る)・サツ', 'to photograph', '撮影禁止（さつえいきんし）no photography'], ['街', 'まち・ガイ', 'town; street', 'センター街（センターがい）Center Gai']],
          culture: 'Purikura booths appeared in the mid-1990s and became part of gyaru culture. Many purikura floors don’t let men in unless they’re with a woman, to keep the space comfortable for the main users.' },
        { scene: 'shibuya', img: 'bg/shibuya-miyashita.webp', t: ['宮下パーク', 'みやした パーク', 'Miyashita Park'],
          lines: [['k', 'happy', 'ちょっと休憩〜。宮下パークの屋上、芝生があって気持ちいいんだよね。', 'Let’s take a little break~. Miyashita Park’s rooftop has a lawn, it’s so nice.'], ['k', 'curious', 'ねえ、タピる？それともコーヒーにする？', 'Hey, wanna “tapiru”? Or shall we get coffee?'], ['k', 'explain', '「タピる」はタピオカを飲むこと。言葉に「る」をつけて動詞にするのは、若者言葉の定番！', '“Tapiru” means drinking tapioca. Adding “-ru” to a word to make a verb is a classic youth-slang move!']],
          choice: { q: ['タピオカミルクティーを一つ注文する。', 'タピオカ ミルクティーを ひとつ ちゅうもん する。', 'Order one tapioca milk tea.'], opts: [
            ['タピオカミルクティーを一つお願いします。', 'タピオカ ミルクティーを ひとつ おねがい します。', 'One tapioca milk tea, please.', 1, ['proud', '注文カンペキ！「一つ」は物を数える便利な言葉だよ。', 'Perfect order! “Hitotsu” is the handy way to count things.']],
            ['タピオカミルクティーを一人お願いします。', 'タピオカ ミルクティーを ひとり おねがい します。', 'One person of tapioca milk tea, please.', 0, ['laugh', '「一人」は人を数えるの！飲み物は「一つ」ね。', '“Hitori” counts people! For a drink, it’s “hitotsu”.']],
            ['タピる！', 'タピる！', 'Tapiru!', 0, ['laugh', 'それ、店員さんに言っても通じないかも〜！', 'The staff might not get that~!']]] },
          after: [['k', 'explain', '「店内でお召し上がりですか？」って聞かれたら、「店内で」か「持ち帰りで」って答えてね。', 'If they ask “Will you be eating in?”, answer “here” or “to go”.']],
          words: [['休憩', 'きゅうけい', 'a break', ''], ['屋上', 'おくじょう', 'rooftop', ''], ['芝生', 'しばふ', 'lawn', ''], ['タピる', 'タピる', 'to drink tapioca', '若者言葉 · youth slang'], ['一つ', 'ひとつ', 'one (thing)', ''], ['持ち帰り', 'もちかえり', 'takeaway; to go', '']],
          kanji: [['休', 'やす(む)・キュウ', 'to rest', '定休日（ていきゅうび）regular closing day'], ['円', 'エン', 'yen; circle', '500円（ごひゃくえん）500 yen']],
          culture: 'Food and drink to go are taxed at 8% and eating in at 10%, so cafés ask 店内でお召し上がりですか？ (Will you eat in?). Answer 店内で (here) or 持ち帰りで (to go).' },
        { scene: 'harajuku', img: 'bg/harajuku-takeshita.webp', t: ['竹下通り', 'たけした どおり', 'Takeshita Street, Harajuku'],
          lines: [['k', 'excited', '原宿に着いた〜！竹下通り、今日も人多すぎ！', 'We’re in Harajuku~! Takeshita Street is packed again today!'], ['k', 'explain', 'ここはカワイイ系も古着も、色んなファッションが混ざってる場所なの。', 'Kawaii styles, vintage, all kinds of fashion mix here.'], ['k', 'curious', 'クレープ食べよ！何味にする？', 'Let’s get crepes! What flavour?']],
          choice: { q: ['「いちごクリームにする」と決める。', 'いちご クリームに する', 'Decide: “I’ll have strawberry and cream.”'], opts: [
            ['いちごクリームにする！', 'いちご クリームに する！', 'I’ll go with strawberry cream!', 1, ['happy', 'わかる〜！定番が一番！', 'Same~! The classic is the best!']],
            ['いちごクリームがする。', 'いちご クリームが する。', '(Strawberry cream does.)', 0, ['thinking', 'おしい！選ぶときは「〜にする」だよ。', 'Close! When you choose something, it’s “… ni suru”.']],
            ['チョコバナナしか勝たん！', 'チョコ バナナ しか かたん！', 'Choco-banana is the best!', 1, ['laugh', '「しか勝たん」使えてる！最強じゃん！', 'You used “shika katan”! That’s the best!']]] },
          after: [['k', 'comfort', '食べ歩きはね、場所によってはマナー違反なの。お店の前で食べてから歩こ。', 'Eating while walking is bad manners in some places. Let’s eat in front of the shop, then walk.']],
          words: [['〜にする', '〜に する', 'to decide on …', ''], ['食べ歩き', 'たべあるき', 'eating while walking', ''], ['古着', 'ふるぎ', 'second-hand clothes; vintage', ''], ['〜しか勝たん', '〜しか かたん', '… is the best (only … wins)', '若者言葉 · youth slang'], ['定番', 'ていばん', 'the classic; the standard', ''], ['混む', 'こむ', 'to be crowded', '']],
          kanji: [['通', 'とお(る)・ツウ', 'to pass; a street', '竹下通り（たけしたどおり）Takeshita Street'], ['味', 'あじ・ミ', 'taste; flavour', '何味（なにあじ）which flavour']],
          culture: 'Queues (行列, ぎょうれつ) are part of Harajuku: people wait quietly in single file. Public bins are rare in Tokyo, so people take their rubbish home or back to the shop.' },
        { scene: 'omotesando', img: 'bg/omotesando.webp', t: ['表参道', 'おもてさんどう', 'Omotesandō'],
          lines: [['k', 'impressed', '表参道は、ちょっと大人っぽい雰囲気だよね。', 'Omotesandō has a more grown-up feel, doesn’t it?'], ['k', 'explain', '「参道」は神社にお参りするための道のこと。この道、明治神宮につながってるんだよ。', '“Sandō” is the road to a shrine. This avenue leads to Meiji Jingū.'], ['k', 'curious', 'ウィンドウショッピングしよ？見るだけならタダだし！', 'Shall we window-shop? Looking is free!']],
          choice: { q: ['「高すぎるから見るだけにする」と言う。', 'たかすぎるから みるだけに する', 'Say: “It’s too expensive, so I’ll just look.”'], opts: [
            ['高すぎるから、見るだけにする。', 'たかすぎるから、みるだけに する。', 'It’s too expensive, so I’ll just look.', 1, ['laugh', 'わかる〜！見るだけで目の保養！', 'I feel you~! Just looking is a feast for the eyes!']],
            ['高いすぎるから、見るだけにする。', 'たかいすぎるから、みるだけに する。', '(Expensive-too, so I’ll just look.)', 0, ['thinking', 'おしい！「高い」の「い」を取って「高すぎる」だよ。', 'Close! Drop the “i” of “takai”: “takasugiru”.']],
            ['安すぎるから、見るだけにする。', 'やすすぎるから、みるだけに する。', 'It’s too cheap, so I’ll just look.', 0, ['surprised', '安いなら買お？笑', 'If it’s cheap, why not buy it? lol']]] },
          after: [['k', 'happy', '夕方の表参道、きれいだね。', 'Omotesandō at dusk is lovely, isn’t it?']],
          words: [['大人っぽい', 'おとなっぽい', 'grown-up; mature-looking', ''], ['雰囲気', 'ふんいき', 'atmosphere; vibe', ''], ['参道', 'さんどう', 'the approach to a shrine', ''], ['〜すぎる', '〜すぎる', 'too …', ''], ['見るだけ', 'みる だけ', 'just looking', ''], ['目の保養', 'めの ほよう', 'a feast for the eyes', '']],
          kanji: [['参', 'まい(る)・サン', 'to visit a shrine; to go (humble)', 'お参り（おまいり）a visit to a shrine'], ['道', 'みち・ドウ', 'road; way', '参道（さんどう）shrine approach']],
          culture: 'Omotesandō was laid out as the approach to Meiji Jingū, which opened in 1920. Today it is lined with zelkova trees (けやき) and buildings by famous architects.' },
        { scene: 'shibuya-night', img: 'bg/shibuya-night.webp', t: ['夜の渋谷', 'よるの しぶや', 'Shibuya at night'],
          lines: [['k', 'comfort', '夜の渋谷、エモくない？今日、めっちゃ楽しかった！', 'Isn’t Shibuya at night so emo? Today was so much fun!'], ['k', 'explain', '「エモい」は、なんだか懐かしくて、胸がぎゅっとなる感じ。', '“Emoi” is that nostalgic feeling that squeezes your heart.'], ['k', 'worried', '終電、大丈夫？東京の電車は夜中の12時すぎには終わっちゃうから、気をつけてね。', 'Are you OK for the last train? Tokyo trains stop a little after midnight, so be careful.']],
          choice: { q: ['友だちに「今日はありがとう、またね」と言う。', 'きょうは ありがとう、またね', 'Say goodbye to a friend: “Thanks for today, see you!”'], opts: [
            ['今日はありがとう！またね！', 'きょうは ありがとう！またね！', 'Thanks for today! See you!', 1, ['celebrate', 'こちらこそ！あざまる水産〜！', 'Right back at you! Azamaru suisan~!']],
            ['本日はありがとうございました。失礼いたします。', 'ほんじつは ありがとう ございました。しつれい いたします。', 'Thank you very much for today. If you’ll excuse me.', 0, ['laugh', '会社のメールみたい〜！友だちには「またね！」でOK。', 'You sound like a work email~! With friends, “mata ne!” is fine.']],
            ['さようなら。', 'さようなら。', 'Goodbye.', 0, ['sad', '「さようなら」は、ちょっと長いお別れっぽいかも…「またね！」がいいな。', '“Sayōnara” can sound like a long goodbye… I’d like “mata ne!” better.']]] },
          after: [['k', 'explain', '「あざまる水産」は「ありがとう」のギャル語だよ。友だち同士だけで使ってね！', '“Azamaru suisan” is gyaru slang for “thanks”. Only use it with friends!']],
          words: [['夜景', 'やけい', 'night view', ''], ['エモい', 'エモい', 'moving; nostalgic', '若者言葉 · youth slang'], ['懐かしい', 'なつかしい', 'nostalgic', ''], ['終電', 'しゅうでん', 'the last train', ''], ['またね', 'またね', 'see you', 'カジュアル · casual'], ['あざまる水産', 'あざまる すいさん', 'thanks (joking)', 'ギャル語 · gyaru']],
          kanji: [['夜', 'よる・ヤ', 'night', '夜景（やけい）night view'], ['終', 'お(わる)・シュウ', 'to end', '終電（しゅうでん）last train']],
          culture: 'Miss the last train (終電を逃す, しゅうでんを のがす) and the choices are a taxi, a manga café or karaoke until the first train (始発, しはつ) around five in the morning.' }
      ],
      quiz: [
        { q: '「おまたせ！」', sub: 'What is your friend saying?', opts: ['Sorry to keep you waiting!', 'Let’s wait here!', 'Long time no see!', 'Excuse me!'], why: 'おまたせ is short for お待たせしました: “I kept you waiting.”', say: 'おまたせ' },
        { q: '「待った？」', sub: 'The classic reply is…', opts: ['ううん、今来たところ。', 'はい、待ちました。', 'いいえ、待ちませんでした。', 'まだです。'], why: 'ううん、今来たところ (No, I just got here) is the line everyone knows.', say: '待った？' },
        { q: '🚦', sub: 'What do people in Japan call a green traffic light?', opts: ['青信号（あおしんごう）', '緑信号（みどりしんごう）', '黄信号（きしんごう）', '赤信号（あかしんごう）'], why: 'Traffic lights are “blue”: 青信号.' },
        { q: 'At the shop', sub: 'Which is right to ask the shop assistant?', opts: ['すみません、試着してもいいですか？', 'これ、着てもいい？', '試着しよう！', 'ねえ、これ着る？'], why: 'Use polite です・ます speech with staff.' },
        { q: '「タピる」', sub: 'What does it mean?', opts: ['to drink tapioca', 'to take photos', 'to go shopping', 'to dance'], why: 'Youth slang: タピオカ + る.', say: 'タピる' },
        { q: 'One drink', sub: 'Which counter do you use?', opts: ['一つ（ひとつ）', '一人（ひとり）', '一枚（いちまい）', '一匹（いっぴき）'], why: '一つ counts things, 一人 people, 一枚 flat things, 一匹 small animals.' },
        { q: '止まれ', sub: 'You see this painted on the road. It means…', opts: ['Stop', 'Go', 'Exit', 'Slow down'], why: '止まれ (とまれ) is the command form of 止まる (to stop).', say: '止まれ' },
        { q: '「チョコバナナしか勝たん」', sub: 'What is she saying?', opts: ['Choco-banana is the best', 'Choco-banana lost', 'There’s only one choco-banana left', 'I can’t eat choco-banana'], why: '〜しか勝たん: “only … wins”, so … is the best.', say: 'チョコバナナしか勝たん' },
        { q: '「高すぎる」', sub: 'What does it mean?', opts: ['too expensive', 'a very tall building', 'not expensive', 'a bit cheap'], why: 'Drop い and add すぎる: 高い → 高すぎる.', say: '高すぎる' },
        { q: '終電', sub: 'What is it?', opts: ['the last train', 'the first train', 'an express train', 'a train station'], why: '終 (end) + 電 (electric train). The first train is 始発.', say: '終電' }
      ]
    },
    classroom: {
      title: ['教室', 'きょうしつ', 'In the classroom'],
      about: 'Teacher Kotohana takes the class, and you’re the student: classroom rituals, how to ask questions and polite versus casual answers.',
      hello: ['みなさん、教室へようこそ。今日の授業を始めますよ。', 'Welcome to the classroom, everyone. Let’s begin today’s lesson.', 'welcome'],
      stops: [
        { scene: 'classroom', t: ['ホームルーム', 'ホームルーム', 'Homeroom'],
          lines: [['k', 'strict', '起立！', 'Stand up!'], ['k', 'strict', '礼！', 'Bow!'], ['k', 'welcome', '着席。…おはようございます、みなさん。', 'Sit down. …Good morning, everyone.'], ['k', 'explain', '日本の学校では、授業の始めと終わりに「起立・礼・着席」をするのよ。', 'In Japanese schools, lessons begin and end with “stand, bow, sit”.'], ['k', 'curious', 'では、出席を取ります。', 'Now I’ll take attendance.']],
          choice: { q: ['名前を呼ばれた！返事をする。', 'なまえを よばれた！へんじを する。', 'She calls your name. Answer.'], opts: [
            ['はい！', 'はい！', 'Here! (Yes!)', 1, ['happy', '元気な返事ね。出席、っと。', 'What a lively answer. Present, noted.']],
            ['いいえ！', 'いいえ！', 'No!', 0, ['surprised', 'いないの…？ちゃんといるじゃない！', 'You’re not here…? You’re right there!']],
            ['何？', 'なに？', 'What?', 0, ['strict', '先生には「はい」でしょう？', 'To your teacher, it’s “hai”, isn’t it?']]] },
          words: [['起立', 'きりつ', 'stand up', ''], ['礼', 'れい', 'bow', ''], ['着席', 'ちゃくせき', 'sit down; be seated', ''], ['出席', 'しゅっせき', 'attendance; being present', ''], ['返事', 'へんじ', 'a reply', ''], ['授業', 'じゅぎょう', 'a class; a lesson', '']],
          kanji: [['立', 'た(つ)・リツ', 'to stand', '起立（きりつ）stand up'], ['席', 'セキ', 'seat', '着席（ちゃくせき）be seated']],
          culture: 'In most Japanese schools the students clean their own classrooms every day (掃除の時間, そうじの じかん) instead of leaving it to cleaners.' },
        { scene: 'classroom', t: ['授業', 'じゅぎょう', 'In class'],
          lines: [['k', 'explain', '今日は「質問のしかた」を勉強しましょう。', 'Today let’s study how to ask questions.'], ['k', 'encouraging', 'わからないときは、遠慮しないで手を挙げてね。', 'When you don’t understand, don’t hold back: raise your hand.'], ['k', 'explain', '「質問があります」「もう一度お願いします」…どちらも大事な言葉よ。', '“I have a question.” “Once more, please.” Both are important phrases.']],
          choice: { q: ['先生の話が聞き取れなかった。', 'せんせいの はなしが ききとれなかった。', 'You didn’t catch what she said.'], opts: [
            ['すみません、もう一度お願いします。', 'すみません、もう いちど おねがい します。', 'Excuse me, once more, please.', 1, ['proud', 'そう！「もう一度」は丁寧な言い方よ。', 'Yes! “Mō ichido” is the polite way to say it.']],
            ['もう一回言って。', 'もう いっかい いって。', 'Say it again.', 0, ['thinking', '友だちにはいいけど、先生には少しカジュアルすぎるわね。', 'Fine with friends, but a little too casual for your teacher.']],
            ['わかりました。', 'わかりました。', 'I understand.', 0, ['worried', '本当に？わからないときは、わからないって言っていいのよ。', 'Really? It’s fine to say when you don’t understand.']]] },
          words: [['質問', 'しつもん', 'a question', ''], ['手を挙げる', 'てを あげる', 'to raise your hand', ''], ['遠慮', 'えんりょ', 'holding back out of politeness', ''], ['もう一度', 'もう いちど', 'once more', '丁寧 · polite'], ['もう一回', 'もう いっかい', 'once more', 'カジュアル · casual'], ['黒板', 'こくばん', 'blackboard', '']],
          kanji: [['問', 'と(う)・モン', 'to ask; a question', '質問（しつもん）a question'], ['題', 'ダイ', 'topic; title', '宿題（しゅくだい）homework']],
          culture: 'Japanese students often wait to be called on rather than speaking up, so teachers welcome learners who ask. 質問があります (I have a question) is always polite.' },
        { scene: 'classroom', t: ['放課後', 'ほうかご', 'After class'],
          lines: [['k', 'encouraging', '今日の宿題は、新しい言葉を五つ使って文を作ることよ。', 'Today’s homework: write sentences using five new words.'], ['k', 'curious', 'できそう？', 'Think you can do it?']],
          choice: { q: ['「がんばります！」と答える。', 'がんばります！', 'Answer: “I’ll do my best!”'], opts: [
            ['がんばります！', 'がんばります！', 'I’ll do my best!', 1, ['proud', 'その意気よ！', 'That’s the spirit!']],
            ['がんばって！', 'がんばって！', 'Good luck! (You do your best!)', 0, ['laugh', 'それは先生があなたに言う言葉ね〜。自分ががんばるなら「がんばります」よ。', 'That’s what I say to you~. For yourself, it’s “ganbarimasu”.']],
            ['宿題はありません。', 'しゅくだいは ありません。', 'There’s no homework.', 0, ['strict', 'あります！', 'There is!']]] },
          after: [['k', 'happy', 'では、また明日。気をつけて帰ってね。', 'See you tomorrow, then. Get home safely.']],
          words: [['放課後', 'ほうかご', 'after school', ''], ['宿題', 'しゅくだい', 'homework', ''], ['文', 'ぶん', 'sentence', ''], ['がんばります', 'がんばります', 'I’ll do my best', '丁寧 · polite'], ['がんばって', 'がんばって', 'good luck; do your best', 'カジュアル · casual'], ['気をつけて', 'きを つけて', 'take care', '']],
          kanji: [['文', 'ブン・モン', 'writing; sentence', '作文（さくぶん）essay'], ['帰', 'かえ(る)・キ', 'to go home', '帰宅（きたく）getting home']],
          culture: 'After class many students stay for club activities (部活, ぶかつ): sport, music, art and more, often until early evening.' }
      ],
      quiz: [
        { q: '「起立！」', sub: 'What does the teacher want?', opts: ['Stand up', 'Sit down', 'Bow', 'Be quiet'], why: '起立 (きりつ) stand up · 礼 (れい) bow · 着席 (ちゃくせき) sit.', say: '起立' },
        { q: '「着席」', sub: 'What does it mean?', opts: ['Sit down', 'Stand up', 'Attendance', 'Homework'], why: '着 (to arrive, to wear) + 席 (seat).', say: '着席' },
        { q: 'You didn’t hear the teacher.', sub: 'What do you say?', opts: ['すみません、もう一度お願いします。', 'もう一回言って。', 'わかりました。', 'さようなら。'], why: 'The polite form is もう一度お願いします.' },
        { q: 'Before a test, a friend says 「がんばって！」', sub: 'You answer:', opts: ['がんばります！', 'がんばって！', 'いただきます！', 'ごちそうさま！'], why: 'がんばって is said to others; がんばります is about yourself.' },
        { q: '「宿題」', sub: 'What is it?', opts: ['homework', 'a question', 'a classroom', 'after school'], why: '宿題 (しゅくだい) homework.', say: '宿題' },
        { q: '「質問があります。」', sub: 'What does it mean?', opts: ['I have a question.', 'I have homework.', 'I’m present.', 'I don’t understand.'], why: '質問 (しつもん) a question.', say: '質問があります' }
      ]
    },
    festival: {
      title: ['夏祭り', 'なつまつり', 'The summer festival'], about: 'Food stalls, fireworks and how to compliment a yukata.',
      hello: ['お祭りの音が聞こえるね！行ってみよう！', 'I can hear the festival! Let’s go!', 'excited'],
      stops: [{ scene: 'festival', t: ['夏祭りの夜', 'なつまつりの よる', 'Festival night'],
        lines: [['k', 'excited', '夏祭りに来たね！浴衣、どうかな？', 'We made it to the summer festival! How do I look in my yukata?'], ['k', 'explain', 'お祭りには屋台がたくさん出るの。焼きそば、たこ焼き、かき氷…', 'Lots of food stalls come out for festivals: yakisoba, takoyaki, shaved ice…']],
        choice: { q: ['浴衣をほめる。', 'ゆかたを ほめる。', 'Compliment her yukata.'], opts: [
          ['浴衣、すごく似合ってるね！', 'ゆかた、すごく にあってるね！', 'Your yukata really suits you!', 1, ['embarrassed', 'えへへ…ありがとう。ちょっと照れるな。', 'Hehe… thank you. That’s a bit embarrassing.']],
          ['浴衣、すごく似合うでした！', 'ゆかた、すごく にあうでした！', '(Suits-was!)', 0, ['thinking', 'おしい！「似合ってる」か「似合ってます」ね。', 'Close! It’s “niatteru” or “niattemasu”.']],
          ['お腹すいた。', 'おなか すいた。', 'I’m hungry.', 0, ['laugh', 'もう〜！じゃあ、屋台に行こう！', 'Hey~! Fine, let’s hit the stalls!']]] },
        after: [['k', 'happy', 'あ、花火が始まる！「たまや〜！」って言うのよ。', 'Oh, the fireworks are starting! You call out “Tamaya~!”']],
        words: [['浴衣', 'ゆかた', 'summer cotton kimono', ''], ['屋台', 'やたい', 'food stall', ''], ['花火', 'はなび', 'fireworks', ''], ['かき氷', 'かきごおり', 'shaved ice', ''], ['金魚すくい', 'きんぎょすくい', 'goldfish scooping', ''], ['似合う', 'にあう', 'to suit (someone)', '']],
        kanji: [['祭', 'まつ(り)・サイ', 'festival', '夏祭り（なつまつり）summer festival'], ['花', 'はな・カ', 'flower', '花火（はなび）fireworks, “fire flowers”']],
        culture: 'At fireworks shows people traditionally shout たまや and かぎや, the names of two famous fireworks makers of old Edo.' }],
      quiz: [
        { q: '「屋台」', sub: 'What is it?', opts: ['a food stall', 'a shrine', 'fireworks', 'a summer kimono'], why: '屋台 (やたい) food stall.', say: '屋台' },
        { q: '「花火」', sub: 'What is it?', opts: ['fireworks', 'a flower shop', 'a bonfire', 'a lantern'], why: '花 (flower) + 火 (fire).', say: '花火' },
        { q: 'Compliment her yukata.', sub: 'Which is right?', opts: ['浴衣、似合ってるね！', '浴衣、似合うでした！', '浴衣、似合いた！', '浴衣、似合っだね！'], why: '似合う → 似合っている → 似合ってる.' }
      ]
    },
    shrine: {
      title: ['初詣', 'はつもうで', 'The first shrine visit of the year'], about: 'New Year greetings, shrine manners and fortune slips.',
      hello: ['年が明けたね！初詣に行きましょう。', 'The new year is here! Let’s make our first shrine visit.', 'welcome'],
      stops: [{ scene: 'shrine', t: ['神社', 'じんじゃ', 'At the shrine'],
        lines: [['k', 'welcome', 'あけましておめでとうございます！今年もよろしくお願いします。', 'Happy New Year! I look forward to another year together.'], ['k', 'explain', '新年に初めて神社やお寺にお参りすることを「初詣」って言うの。', 'Visiting a shrine or temple for the first time in the new year is called “hatsumōde”.'], ['k', 'explain', 'お参りは「二礼二拍手一礼」。二回お辞儀して、二回手をたたいて、もう一回お辞儀よ。', 'At a shrine: bow twice, clap twice, then bow once more.']],
        choice: { q: ['新年のあいさつを返す。', 'しんねんの あいさつを かえす。', 'Return her New Year greeting.'], opts: [
          ['あけましておめでとうございます。今年もよろしくお願いします。', 'あけまして おめでとう ございます。ことしも よろしく おねがい します。', 'Happy New Year. I look forward to this year with you too.', 1, ['happy', '完璧なあいさつね！', 'A perfect greeting!']],
          ['メリークリスマス！', 'メリー クリスマス！', 'Merry Christmas!', 0, ['laugh', 'それは先月よ〜！', 'That was last month~!']],
          ['よいお年を！', 'よい おとしを！', 'Have a good year! (said before New Year)', 0, ['thinking', 'それは年末に言う言葉。新年は「あけましておめでとう」よ。', 'That’s for the end of the year. In the new year, it’s “akemashite omedetō”.']]] },
        after: [['k', 'curious', 'おみくじ、引いてみる？大吉が出るといいね！', 'Want to draw an omikuji? I hope you get great luck!']],
        words: [['初詣', 'はつもうで', 'first shrine visit of the year', ''], ['お参り', 'おまいり', 'a visit to pray', ''], ['おみくじ', 'おみくじ', 'fortune slip', ''], ['大吉', 'だいきち', 'great luck', ''], ['お守り', 'おまもり', 'good-luck charm', ''], ['巫女', 'みこ', 'shrine maiden', '']],
        kanji: [['神', 'かみ・シン・ジン', 'god; spirit', '神社（じんじゃ）shrine'], ['吉', 'キチ・キツ', 'good luck', '大吉（だいきち）great luck']],
        culture: 'Hatsumōde draws huge crowds in the first days of January, and the biggest shrines see millions of visitors. If your omikuji says bad luck, tie it to the rack at the shrine to leave the luck behind.' }],
      quiz: [
        { q: '「あけましておめでとうございます」', sub: 'When do you say it?', opts: ['In the new year', 'On someone’s birthday', 'At the end of the year', 'At a wedding'], why: 'It literally celebrates the year “opening”.' },
        { q: '「大吉」', sub: 'What does it mean?', opts: ['great luck', 'bad luck', 'a big shrine', 'a charm'], why: '大 (big) + 吉 (good luck).', say: '大吉' },
        { q: 'Shrine manners', sub: 'Which order is right?', opts: ['Bow twice, clap twice, bow once', 'Clap once, bow once', 'Bow three times', 'Clap three times, then bow'], why: '二礼二拍手一礼 (にれい にはくしゅ いちれい).' }
      ]
    },
    pool: {
      title: ['プール', 'プール', 'A day at the pool'], about: 'Summer words, sunscreen and inviting with 〜しよう.',
      hello: ['夏だ！プールだ！今日は思いっきり泳ごうね。', 'It’s summer! It’s the pool! Let’s swim to our heart’s content.', 'excited'],
      stops: [{ scene: 'g-sea', t: ['プールサイド', 'プールサイド', 'Poolside'],
        lines: [['k', 'excited', 'いい天気！プール日和ね。', 'What great weather! A perfect day for the pool.'], ['k', 'explain', '日焼け止め、ちゃんと塗った？日本の夏の日差しは強いのよ。', 'Did you put on sunscreen? Japan’s summer sun is strong.']],
        choice: { q: ['「先に準備運動しよう」と言う。', 'さきに じゅんびうんどう しよう', 'Say: “Let’s warm up first.”'], opts: [
          ['先に準備運動しよう！', 'さきに じゅんびうんどう しよう！', 'Let’s warm up first!', 1, ['proud', 'えらい！ケガをしないためにね。', 'Good thinking! So we don’t get hurt.']],
          ['先に準備運動した！', 'さきに じゅんびうんどう した！', 'I warmed up first!', 0, ['thinking', '「しよう」は誘う形、「した」はもう終わったことよ。', '“Shiyō” invites; “shita” says it’s already done.']],
          ['もう泳ごう！', 'もう およごう！', 'Let’s just swim already!', 0, ['strict', 'だめよ、準備運動が先！', 'No, the warm-up comes first!']]] },
        after: [['k', 'happy', 'じゃあ、ゆっくり入ろうね。冷たくて気持ちいい〜！', 'Then let’s get in slowly. So cold and refreshing~!']],
        words: [['泳ぐ', 'およぐ', 'to swim', ''], ['水着', 'みずぎ', 'swimsuit', ''], ['日焼け止め', 'ひやけどめ', 'sunscreen', ''], ['日差し', 'ひざし', 'sunshine', ''], ['浮き輪', 'うきわ', 'swim ring', ''], ['〜日和', '〜びより', 'perfect weather for …', '']],
        kanji: [['泳', 'およ(ぐ)・エイ', 'to swim', '水泳（すいえい）swimming'], ['水', 'みず・スイ', 'water', '水着（みずぎ）swimsuit']],
        culture: 'Many public pools in Japan ask you to shower first, wear a swim cap and cover tattoos, and many clear the water for a short rest break every hour.' }],
      quiz: [
        { q: '「泳ぐ」', sub: 'What does it mean?', opts: ['to swim', 'to float', 'to dive', 'to wash'], why: '泳ぐ (およぐ) to swim.', say: '泳ぐ' },
        { q: '「準備運動しよう！」', sub: 'What is she saying?', opts: ['Let’s warm up!', 'I warmed up!', 'Don’t warm up!', 'Did you warm up?'], why: '〜しよう invites: let’s ….' },
        { q: '「日焼け止め」', sub: 'What is it?', opts: ['sunscreen', 'sunglasses', 'a sunshade', 'a sunburn'], why: '日焼け (sunburn) + 止め (stopper).', say: '日焼け止め' }
      ]
    },
    graduation: {
      title: ['卒業式', 'そつぎょうしき', 'Graduation day'], about: 'Ceremonies, congratulations and the spring when Japan’s year begins.',
      hello: ['いよいよ卒業式ね。なんだか緊張するわ。', 'It’s finally graduation day. I’m a little nervous.', 'embarrassed'],
      stops: [{ scene: 'g-sakura', t: ['卒業式', 'そつぎょうしき', 'The ceremony'],
        lines: [['k', 'proud', '今日は卒業式。袴、似合うかな？', 'Today is graduation. Does my hakama suit me?'], ['k', 'explain', '日本では、大学の卒業式に女性が袴を着るのが人気なの。', 'In Japan it’s popular for women to wear hakama to university graduation.']],
        choice: { q: ['お祝いを言う。', 'おいわいを いう。', 'Congratulate her.'], opts: [
          ['ご卒業おめでとうございます！', 'ごそつぎょう おめでとう ございます！', 'Congratulations on your graduation!', 1, ['celebrate', 'ありがとう！これからもよろしくね。', 'Thank you! Let’s keep going together.']],
          ['お疲れさまでした！', 'おつかれさま でした！', 'Thanks for all your hard work!', 0, ['happy', 'うれしいけど、卒業には「おめでとう」がぴったりね。', 'That’s kind, but “omedetō” fits graduation best.']],
          ['いただきます！', 'いただきます！', '(Said before eating)', 0, ['laugh', 'それはご飯の前よ〜！', 'That’s for before a meal~!']]] },
        after: [['k', 'comfort', '桜の季節は、始まりと別れの季節なの。', 'Cherry-blossom season is a season of beginnings and farewells.']],
        words: [['卒業', 'そつぎょう', 'graduation', ''], ['卒業式', 'そつぎょうしき', 'graduation ceremony', ''], ['袴', 'はかま', 'hakama (pleated trousers-skirt)', ''], ['卒業証書', 'そつぎょうしょうしょ', 'diploma', ''], ['桜', 'さくら', 'cherry blossom', ''], ['新生活', 'しんせいかつ', 'a new life (a fresh start)', '']],
        kanji: [['卒', 'ソツ', 'to finish (school)', '卒業（そつぎょう）graduation'], ['式', 'シキ', 'ceremony', '入学式（にゅうがくしき）entrance ceremony']],
        culture: 'Japan’s school and working year starts in April, so March is graduation season and April brings entrance ceremonies and first jobs, just as the cherry blossoms open.' }],
      quiz: [
        { q: '「ご卒業おめでとうございます」', sub: 'When do you say it?', opts: ['At a graduation', 'At New Year', 'Before eating', 'When leaving work'], why: 'おめでとう congratulates; 卒業 is graduation.' },
        { q: '「卒業式」', sub: 'What is it?', opts: ['graduation ceremony', 'entrance ceremony', 'wedding', 'festival'], why: '卒業 (graduation) + 式 (ceremony).', say: '卒業式' },
        { q: 'The Japanese school year starts in…', sub: '', opts: ['April', 'January', 'September', 'March'], why: 'April, with the cherry blossoms.' }
      ]
    },
    office: {
      title: ['オフィス', 'オフィス', 'Business Japanese'], about: 'Work greetings, business cards and humble speech.',
      hello: ['今日はお仕事モードよ。ビジネス日本語、がんばりましょう。', 'Today I’m in work mode. Let’s practise business Japanese.', 'proud'],
      stops: [{ scene: 'cafe', t: ['打ち合わせ', 'うちあわせ', 'A meeting with a client'],
        lines: [['k', 'welcome', 'お疲れさまです。', 'Hello. (Thanks for your hard work.)'], ['k', 'explain', '職場では、あいさつに「お疲れさまです」をよく使うのよ。', 'At work, people often greet each other with “otsukaresama desu”.'], ['k', 'explain', '初めて会う人には、名刺を両手で渡すの。', 'When you meet someone for the first time, you hand over your business card with both hands.']],
        choice: { q: ['初めて会う取引先にあいさつする。', 'はじめて あう とりひきさきに あいさつ する。', 'Greet a client you’re meeting for the first time.'], opts: [
          ['はじめまして。〇〇と申します。よろしくお願いいたします。', 'はじめまして。まるまると もうします。よろしく おねがい いたします。', 'How do you do. My name is ___. I look forward to working with you.', 1, ['proud', '完璧！「申します」は謙譲語ね。', 'Perfect! “Mōshimasu” is humble speech.']],
          ['よろしく〜！', 'よろしく〜！', 'Nice to meet ya~!', 0, ['strict', 'それは友だち同士ね。お客様には丁寧に。', 'That’s for friends. Be polite with clients.']],
          ['お疲れさまです。', 'おつかれさまです。', 'Thanks for your hard work.', 0, ['thinking', '同じ会社の人にはいいけど、初めての取引先には「はじめまして」から。', 'Fine with colleagues, but start with “hajimemashite” for a new client.']]] },
        words: [['名刺', 'めいし', 'business card', ''], ['取引先', 'とりひきさき', 'client; business partner', ''], ['申します', 'もうします', 'my name is (humble)', '謙譲語 · humble'], ['お疲れさまです', 'おつかれさまです', 'the everyday work greeting', ''], ['会議', 'かいぎ', 'meeting', ''], ['敬語', 'けいご', 'polite and honorific language', '']],
        kanji: [['社', 'シャ', 'company; shrine', '会社（かいしゃ）company'], ['議', 'ギ', 'discussion', '会議（かいぎ）meeting']],
        culture: 'Business cards are exchanged with both hands and a small bow. Read the card before putting it away, and never into a back pocket.' }],
      quiz: [
        { q: '「名刺」', sub: 'What is it?', opts: ['a business card', 'a name tag', 'an email', 'a contract'], why: '名 (name) + 刺 (card).', say: '名刺' },
        { q: 'Meeting a client for the first time', sub: 'Which is right?', opts: ['はじめまして。〇〇と申します。', 'よろしく〜！', 'お疲れ〜！', 'じゃあね！'], why: '申します is humble: right for clients.' },
        { q: '「お疲れさまです」', sub: 'Who do you say it to?', opts: ['Colleagues at work', 'A new client', 'A shrine maiden', 'Your pet'], why: 'It’s the everyday greeting between colleagues.' }
      ]
    }
  };
  // the deepened and new stories (stories2.js): 'add' puts stops and quiz items after a story's own, the rest replace or are new
  if (window.KSTORIES2) for (const [id, x] of Object.entries(window.KSTORIES2)) {
    if (x.mode === 'add' && STORIES[id]) { STORIES[id].stops = STORIES[id].stops.concat(x.stops); STORIES[id].quiz = (STORIES[id].quiz || []).concat(x.quiz || []); }
    else STORIES[id] = x;
  }

  /* ---------- the places ---------- */
  const OUTFITS = { kimono: '着物 · kimono', suit: 'スーツ · suit', fitness: 'トレーニングウェア · gym wear', gyaru: 'ギャル · gyaru', yukata: '浴衣 · yukata', miko: '巫女 · shrine maiden', swim: '水着 · swimwear', hakama: '袴 · hakama', goth: 'ゴス · goth', punk: 'パンク · punk', maid: 'メイド · maid', tennis: 'テニスウェア · tennis', idol: 'アイドル衣装 · idol' };
  const TAG = { story: '物語 · Story', fitness: 'コーチ · Coach', talk: '会話 · Talk', soon: '準備中 · Soon', finale: '終章 · Finale' };
  const PLATFORMS = [
    { id: 'tearoom', jp: 'お茶の間', kana: 'おちゃのま', en: 'Tea room', sub: 'Talk with her in her kimono', scene: 'room', outfit: 'kimono', music: 'koto', kind: 'talk' },
    { id: 'school', jp: '教室', kana: 'きょうしつ', en: 'Classroom', sub: 'Teacher Kotohana; you’re the student', scene: 'classroom', outfit: 'suit', music: 'school', kind: 'story', story: 'classroom' },
    { id: 'gym', jp: 'ジム', kana: 'ジム', en: 'Gym', sub: 'Workouts, meals and body words in Japanese', scene: 'gym', outfit: 'fitness', music: 'gym', kind: 'fitness' },
    { id: 'konbini', jp: 'コンビニ', kana: 'コンビニ', en: 'Konbini', sub: 'After the gym: いらっしゃいませ, bags and paying', scene: 'shibuya', outfit: 'fitness', music: 'citypop', kind: 'story', story: 'konbini', icon: '🏪' },
    { id: 'food', jp: '食', kana: 'しょく', en: 'Food', sub: 'Shopping, labels, cooking, the table and eating out', scene: 'room', outfit: 'yukata', music: 'asa', kind: 'story', story: 'food', icon: '🍳', kitchen: true },
    { id: 'shibuya', jp: '渋谷さんぽ', kana: 'しぶや さんぽ', en: 'Shibuya walk', sub: 'Gyaru Kotohana shows you Tokyo', scene: 'shibuya', outfit: 'gyaru', music: 'citypop', kind: 'story', story: 'shibuya' },
    { id: 'ramen', jp: 'ラーメン屋', kana: 'ラーメンや', en: 'Ramen shop', sub: 'Meal tickets, 〜め and いただきます', scene: 'shibuya-night', outfit: 'gyaru', music: 'lofi', kind: 'story', story: 'ramen', icon: '🍜' },
    { id: 'office', jp: 'オフィス', kana: 'オフィス', en: 'Office', sub: 'Business Japanese and keigo', scene: 'cafe', outfit: 'suit', music: 'lofi', kind: 'story', story: 'office' },
    { id: 'station', jp: '駅', kana: 'えき', en: 'Train station', sub: 'IC cards, tracks and changing lines', scene: 'shibuya', outfit: 'suit', music: 'citypop', kind: 'story', story: 'station', icon: '🚉' },
    { id: 'clinic', jp: '病院', kana: 'びょういん', en: 'At the doctor’s', sub: 'Symptoms, 〜んです and the pharmacy', scene: 'room', img: 'bg/clinic.webp', outfit: 'suit', music: 'piano', kind: 'story', story: 'clinic', icon: '🏥' },
    { id: 'festival', jp: '夏祭り', kana: 'なつまつり', en: 'Summer festival', sub: 'Stalls, fireworks and yukata', scene: 'festival', outfit: 'yukata', music: 'lofi', kind: 'story', story: 'festival' },
    { id: 'onsen', jp: '温泉旅館', kana: 'おんせん りょかん', en: 'Hot-spring inn', sub: 'Check-in, bath manners and kaiseki', scene: 'onsen', outfit: 'yukata', music: 'koto', kind: 'story', story: 'onsen', icon: '♨️' },
    { id: 'shrine', jp: '初詣', kana: 'はつもうで', en: 'New Year shrine', sub: 'Greetings, omikuji and manners', scene: 'shrine', outfit: 'miko', music: 'moon', kind: 'story', story: 'shrine', newyear: true },
    { id: 'pool', jp: 'プール', kana: 'プール', en: 'Pool day', sub: 'Summer and swimming words', scene: 'g-sea', outfit: 'swim', music: 'citypop', kind: 'story', story: 'pool', tint: ['#7fc3e6', '#e9f6fb'] },
    { id: 'graduation', jp: '卒業式', kana: 'そつぎょうしき', en: 'Graduation day', sub: 'Ceremonies and congratulations', scene: 'g-sakura', outfit: 'hakama', music: 'piano', kind: 'story', story: 'graduation', tint: ['#f6c9d8', '#fdf0f4'] },
    { id: 'goth', jp: '夜の原宿ゴス', kana: 'よるの はらじゅく ゴス', en: 'Goth night', sub: 'Dark fashion, 〜わ and night-out Japanese', scene: 'shibuya-night', outfit: 'goth', music: 'lofi', kind: 'story', story: 'goth', icon: '🖤' },
    { id: 'livehouse', jp: 'ライブハウス', kana: 'ライブハウス', en: 'Live house', sub: 'Gigs, counters, merch and music talk', scene: 'shibuya-night', outfit: 'punk', alt: 'goth', music: 'citypop', kind: 'story', story: 'livehouse', icon: '🎸' },
    { id: 'akiba', jp: '秋葉原', kana: 'あきはばら', en: 'Akihabara maid café', sub: 'Katakana signs, ordering, home greetings', scene: 'cafe', outfit: 'maid', music: 'lofi', kind: 'story', story: 'akiba', icon: '☕' },
    { id: 'tennis', jp: 'テニスコート', kana: 'テニスコート', en: 'Tennis court', sub: 'Sport, scores, senpai and cheering', scene: 'g-forest', outfit: 'tennis', music: 'citypop', kind: 'story', story: 'tennis', icon: '🎾' },
    { id: 'idol', jp: 'アイドルステージ', kana: 'アイドル ステージ', en: 'Idol stage', sub: 'Her debut: fans, calls and katakana', scene: 'g-night', outfit: 'idol', alt: 'maid', music: 'citypop', kind: 'story', story: 'idol', icon: '🎤' },
    { id: 'finale', jp: '終章', kana: 'しゅうしょう', en: 'Final chapter', sub: 'Her notebook of leaves, and the end of her story', scene: 'room', outfit: 'kimono', music: 'piano', kind: 'finale', icon: '🍃', tint: ['#f6d9c4', '#fdf3e8'] }
  ];

  /* ---------- the row of places ---------- */
  const top = document.querySelector('.top');
  const bar = document.createElement('section'); bar.className = 'kp-bar';
  bar.innerHTML = '<div class="kp-h"><b>学ぶ場所 · Places to learn</b><span>Each place brings its own outfit, music and lessons.</span></div><div class="kp-row"></div>';
  if (top) top.after(bar); else document.body.prepend(bar);
  let cur = null, run = null;
  function renderBar() {
    const row = bar.querySelector('.kp-row'); row.innerHTML = '';
    PLATFORMS.forEach((pl, k) => {
      const b = document.createElement('button'), rec = KV.store.get('plat.' + pl.id, null);
      b.className = 'kp-card' + (pl.kind === 'soon' ? ' soon' : '') + (window.KT && KT.locked(pl) ? ' locked' : '') + (cur && cur.id === pl.id ? ' on' : ''); b.dataset.id = pl.id;
      b.innerHTML = '<canvas class="kp-th" width="344" height="192"></canvas><span class="kp-tag">' + (window.KT && KT.locked(pl) ? '🔒 ' + KT.need(pl) + ' XP' : TAG[pl.kind]) + '</span>' + (rec && rec.best != null ? '<span class="kp-best">★ ' + rec.best + '%</span>' : '') + arcBadge(pl) + '<span class="kp-tx"><b>' + H(pl.jp) + '<small>' + H(pl.kana) + '</small></b><span class="kp-en">' + H(pl.en) + '</span><span class="kp-sub">' + H(pl.sub) + '</span></span>';
      b.onclick = () => enter(pl.id);
      row.appendChild(b);
      setTimeout(() => thumbFor(pl, b.querySelector('canvas')), 60 * k);
    });
  }
  function thumbFor(pl, c) { if (!hasBg('plat-' + pl.id + '.webp')) return drawThumb(pl, c); const im = new Image(); im.onload = () => { const g = c.getContext('2d'), s = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight); g.drawImage(im, (c.width - im.naturalWidth * s) / 2, (c.height - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s); }; im.onerror = () => drawThumb(pl, c); im.src = 'bg/plat-' + pl.id + '.webp'; }
  function drawThumb(pl, c) {
    const g = c.getContext('2d'), sc = pl.scene && KScene.get(pl.scene);
    if (sc && !sc.game) { const t = document.createElement('canvas'); t.width = 320; t.height = 400; try { KScene.thumb(pl.scene, t); g.drawImage(t, 0, 110, 320, 178, 0, 0, c.width, c.height); return; } catch (e) {} }
    const tint = pl.tint || ['#c9d4f2', '#f3d9e6'], gr = g.createLinearGradient(0, 0, c.width, c.height); gr.addColorStop(0, tint[0]); gr.addColorStop(1, tint[1]); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    if (pl.icon) { g.font = '72px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(pl.icon, c.width / 2, c.height / 2 + 4); }
  }

  // a place's painted backdrop (bg/<scene>.webp, or a stop's own picture) replaces the drawn scene once it exists
  function place(id, img) {
    if (!id || !KScene.get(id)) return;
    img = img && hasBg(img) ? img : hasBg('bg/' + id + '.webp') ? 'bg/' + id + '.webp' : null;
    if (img && KScene.add) { const k = 'img:' + img; if (!KScene.get(k)) KScene.add({ id: k, base: id, img }); KScene.set(k); } else KScene.set(id);
  }

  /* ---------- the side sheet ---------- */
  const sheet = document.createElement('aside'); sheet.className = 'kp-sheet'; sheet.setAttribute('aria-label', 'Learning place');
  sheet.innerHTML = '<div class="kp-head"><div class="t"><b></b><small></small></div><button data-x="min" title="Hide or show the panel">⇥</button><button data-x="close" title="Close">✕</button></div><div class="kp-body"></div>';
  document.body.appendChild(sheet);
  const sBody = sheet.querySelector('.kp-body'), sT = sheet.querySelector('.kp-head b'), sS = sheet.querySelector('.kp-head small');
  sheet.querySelector('[data-x="min"]').onclick = e => { e.stopPropagation(); sheet.classList.toggle('min'); };
  sheet.querySelector('[data-x="close"]').onclick = e => { e.stopPropagation(); close(); };
  sheet.addEventListener('click', e => { if (sheet.classList.contains('min') && !e.target.closest('[data-x]')) sheet.classList.remove('min'); });
  function close() { if (window.KFit) KFit.unmount(); if (window.KFood) KFood.unmount(); if (window.KNew) KNew.unmount(); if (KV.placeMusic) KV.placeMusic(null); run = null; cur = null; sheet.classList.remove('open', 'min'); renderBar(); }
  const ctx = { say, pts: (n, why) => KV.addPts(n, why), speak: t => jaSpeak(t), cue: jaCue, quiz };

  async function enter(id) {
    const pl = PLATFORMS.find(p => p.id === id); if (!pl) return;
    if (pl.kind === 'soon') { KV.toast('🌱 ' + pl.jp + ' · ' + pl.en + ': coming soon'); return; }
    if (window.KT && KT.locked(pl)) { KV.toast('🔒 ' + pl.jp + ' · ' + pl.en + ' opens at ' + KT.need(pl) + ' XP, with her ' + (OUTFITS[pl.outfit] || pl.outfit) + '. You have ' + KT.xp + '.'); return; }
    if (window.KFit) KFit.unmount(); if (window.KFood) KFood.unmount(); if (window.KNew) KNew.unmount();
    cur = pl; run = null; renderBar();
    if (KV.placeMusic) KV.placeMusic(pl.music);   // before the backdrop changes, or the backdrop's track starts first
    place(pl.scene, pl.img);
    const ok = KV.outfit && hasOutfit(pl.outfit) ? await KV.outfit(pl.outfit) : false;
    const alt = !ok && pl.alt && KV.outfit && hasOutfit(pl.alt) ? await KV.outfit(pl.alt) : false;   // its own outfit is still being drawn
    if (!ok && !alt && KV.outfit && hasOutfit('kimono')) await KV.outfit('kimono');
    if ((ok && pl.outfit !== 'kimono' || alt) && KV.presenter === '3d') KV.setPresenter('2d');
    sT.textContent = pl.jp + ' · ' + pl.en; sS.textContent = (OUTFITS[pl.outfit] || '') + (ok ? '' : alt ? ' (in her ' + (OUTFITS[pl.alt] || pl.alt) + ' until it’s drawn)' : ' (her outfit art is on the way)');
    sheet.classList.add('open'); sheet.classList.remove('min'); sBody.scrollTop = 0;
    if (innerWidth <= 760) { const s = document.getElementById('stage'); if (s) s.scrollIntoView({ block: 'start' }); }   // a phone: her above, the place's panel below
    if (pl.kind === 'fitness') { if (window.KFit) KFit.mount(sBody, ctx); else sBody.innerHTML = '<p>The gym did not load.</p>'; }
    else if (pl.kind === 'story') storyIntro(pl);
    else if (pl.kind === 'finale') finaleIntro(pl);
    else talkIntro(pl);
  }
  function talkIntro(pl) {
    if (window.KT && KT.embed) {   // in the game, the tea room's talk is the game's Talk, with the AI
      sBody.innerHTML = '<div class="kp-box"><h3>' + H(pl.jp) + '<small>' + H(pl.en) + '</small></h3><p>Talk with Kotohana in her kimono. In the game’s Talk she answers you with the AI, at your level, shows a natural way to say what you wrote, and keeps your conversations.</p><button class="primary" data-talk>Talk with her</button> <button data-hide>Stay here</button></div>';
      sBody.querySelector('[data-talk]').onclick = () => KT.post({ type: 'talk' }); sBody.querySelector('[data-hide]').onclick = () => close();
      say('ゆっくりお話ししましょう。', 'Let’s have a relaxed chat.', 'welcome'); return;
    }
    sBody.innerHTML = '<div class="kp-box"><h3>' + H(pl.jp) + '<small>' + H(pl.en) + '</small></h3><p>Talk with Kotohana here: play the sample lesson, or type a line in the conversation and she answers with how she feels.</p><button class="primary big" data-play>▶ サンプルを聞く · Play the sample lesson</button><button class="big" data-hide>会話に戻る · Back to the conversation</button></div>';
    sBody.querySelector('[data-play]').onclick = () => { const p = document.getElementById('play'); if (p) p.click(); sheet.classList.add('min'); };
    sBody.querySelector('[data-hide]').onclick = () => close();
    say('ゆっくりお話ししましょう。', 'Let’s have a relaxed chat.', 'welcome');
  }
  function storyIntro(pl) {
    if (pl.newyear && window.KNew && window.KT && KT.ny) {   // straight into the New Year corner; the shrine's own story waits until the place is open
      const t = KT.ny, shut = KT.xp < KT.need(pl); if (!shut) KT.ny = ''; KNew.mount(sBody, ctx, t, shut ? null : () => storyIntro(pl)); return;
    }
    const st = STORIES[pl.story], rec = KV.store.get('plat.' + pl.id, null);
    sBody.innerHTML = '<div class="kp-box"><h3>' + H(st.title[0]) + '<small>' + H(st.title[2]) + '</small></h3><p>' + H(st.about) + '</p><ol class="kp-stops">' + st.stops.map(s => '<li>' + H(s.t[0]) + ' <span class="rd">' + H(s.t[2]) + '</span></li>').join('') + '</ol>' + (rec ? '<p class="rd">Played ' + rec.done + ' times · best quiz ' + rec.best + '%</p>' : '') + arcNote(pl) + '<button class="primary big" data-go>▶ 始める · Start</button><label class="kp-cb"><input type="checkbox" data-en' + (KV.store.get('enHide', true) ? ' checked' : '') + '> Hide the English until I tap it (try first!)</label></div>';
    sBody.querySelector('[data-go]').onclick = () => { run = { pl, st, k: 0, right: 0 }; if (arcDue(pl.id) && !arcGet().seen[pl.id]) arcPro(run); else showStop(run); };
    sBody.querySelector('[data-en]').onchange = e => KV.store.set('enHide', e.target.checked);
    if (pl.kitchen && window.KFood) KFood.door(sBody, ctx, () => storyIntro(pl));   // 食: the kitchen (food.js) beside the story
    if (pl.newyear && window.KNew) KNew.door(sBody, ctx, () => storyIntro(pl));     // 初詣: the New Year corner (newyear.js)
    say(st.hello[0], st.hello[1], st.hello[2]);
  }
  function addL(box, ln) {
    const d = document.createElement('div'); d.className = 'kp-line' + (ln[0] === 'me' ? ' me' : '');
    d.innerHTML = '<div class="jp">' + H(ln[2]) + ' <button class="sp" title="Listen">🔊</button></div><div class="en">' + H(ln[3]) + '</div>';
    d.querySelector('.sp').onclick = () => jaSpeak(ln[2]); d.querySelector('.en').onclick = e => e.target.classList.add('show');
    box.appendChild(d); sBody.scrollTop = sBody.scrollHeight;
  }
  async function showStop(R) {
    const s = R.st.stops[R.k];
    place(s.scene, s.img);
    sBody.innerHTML = '<div class="kp-prog">' + R.st.stops.map((_, k) => '<i class="' + (k < R.k ? 'on' : k === R.k ? 'now' : '') + '"></i>').join('') + '</div><div class="kp-box"><h3>' + H(s.t[0]) + '<small>' + H(s.t[1]) + ' · ' + H(s.t[2]) + '</small></h3><div class="kp-lines' + (KV.store.get('enHide', true) ? ' en-hide' : '') + '"></div><div class="kp-ctl"><button data-skip>▶▶ 早送り · Skip ahead</button></div></div><div class="kp-after"></div>';
    sBody.scrollTop = 0;
    const lines = sBody.querySelector('.kp-lines'); let skip = false;
    sBody.querySelector('[data-skip]').onclick = () => { skip = true; };
    for (const ln of s.lines) { if (run !== R) return; addL(lines, ln); if (!skip) { await say(ln[2], ln[3], ln[1]); await wait(300); } }
    if (run !== R) return;
    sBody.querySelector('.kp-ctl').innerHTML = '';
    if (s.choice) choose(s, R, lines); else cards(s, R);
  }
  function choose(s, R, lines) {
    const after = sBody.querySelector('.kp-after'), c = s.choice;
    after.innerHTML = '<div class="kp-box kp-choice"><h3>' + H(c.q[0]) + '<small>' + H(c.q[2]) + '</small></h3>' + c.opts.map((o, k) => '<button data-k="' + k + '"><b>' + H(o[0]) + '</b><div class="rd">' + H(o[1]) + '</div></button>').join('') + '</div>';
    sBody.scrollTop = sBody.scrollHeight;
    let done = false;
    if (window.KT && KT.mic.available()) {   // answer aloud: what was heard is matched to the answers by sound
      after.querySelector('.kp-choice').insertAdjacentHTML('beforeend', '<div class="kp-mic"><button data-mic>🎤 声で答える · Answer aloud</button><span class="kp-heard" aria-live="polite"></span></div>');
      const mb = after.querySelector('[data-mic]'), heard = after.querySelector('.kp-heard');
      mb.onclick = async () => {
        if (done) return;
        mb.disabled = true; heard.textContent = '聞いてるよ… Listening…';
        try {
          const r = await KT.mic.listen(c.opts.map(o => [o[0], o[1]]), p => { heard.textContent = p; });
          if (done) return;
          if (R.micAt !== R.k && r.text) { R.micAt = R.k; KV.addPts(1, 'Answering aloud'); }   // effort: once a stop
          const sc = r.scores || []; let k = -1, b1 = 0, b2 = 0;
          sc.forEach((v, i) => { if (v > b1) { b2 = b1; b1 = v; k = i; } else if (v > b2) b2 = v; });
          const said = '🎤 「' + H(r.text) + '」';
          if (!r.text) heard.textContent = KT.mic.why({ code: 'no-speech' });
          else if (b1 >= 0.6 && b1 - b2 >= 0.06) { heard.innerHTML = said + ' · ' + Math.round(b1 * 100) + '%'; const b = after.querySelectorAll('[data-k]')[k]; b.dataset.spoken = '1'; b.click(); }
          else if (b1 >= 0.6) heard.innerHTML = said + ' — close to two answers: tap the one you meant.';
          else heard.innerHTML = said + ' — that isn’t one of these yet. Try again, or tap your answer.';
        } catch (e) { heard.textContent = KT.mic.why(e); }
        finally { mb.disabled = done; }   // once an answer is chosen, the microphone is done here
      };
    }
    after.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
      if (done) return; done = true;
      const o = c.opts[+b.dataset.k], btns = after.querySelectorAll('[data-k]'), spoken = b.dataset.spoken === '1';
      const mb = after.querySelector('[data-mic]'); if (mb) mb.disabled = true;
      b.classList.add(o[3] ? 'ok' : 'no'); if (!o[3]) { const g = c.opts.findIndex(x => x[3]); if (g >= 0) btns[g].classList.add('ok'); }
      c.opts.forEach((x, k) => btns[k].insertAdjacentHTML('beforeend', '<div class="rd">' + H(x[2]) + '</div>'));
      if (o[3]) { R.right++; KV.addPts(spoken ? 3 : 2); }   // said aloud and right: one more
      KV.addLine('me', o[0], o[2]); addL(lines, ['me', '', (spoken ? '🎤 ' : '') + o[0], o[2]]);
      addL(lines, ['k', o[4][0], o[4][1], o[4][2]]); await say(o[4][1], o[4][2], o[4][0]); await wait(300);
      for (const ln of (s.after || [])) { if (run !== R) return; addL(lines, ln); await say(ln[2], ln[3], ln[1]); await wait(300); }
      if (run === R) cards(s, R);
    });
  }
  function cards(s, R) {
    const after = sBody.querySelector('.kp-after'), last = R.k >= R.st.stops.length - 1;
    let h = '';
    const key = s.choice && s.choice.opts.find(o => o[3]), mic = !!(window.KT && KT.mic.available());
    if (key) h += '<div class="kp-box kp-shadow"><h3>まねして言おう<small>Say it after her</small></h3><p class="kp-line"><b>' + H(key[0]) + '</b><span class="rd">' + H(key[1]) + '</span></p><div class="kp-mic"><button data-hear>🔊 聞く · Hear it</button>' + (mic ? '<button data-shadow>🎤 言ってみる · Say it</button>' : '') + '<span class="kp-heard" aria-live="polite">' + (mic ? '' : 'Say it aloud with her: it sticks better.') + '</span></div></div>';
    if (s.words) h += '<div class="kp-box"><h3>ことば<small>Words</small></h3>' + s.words.map(w => { KNote.mark('w:' + w[0], null, { jp: w[0], kana: w[1], en: w[2] }); return '<div class="kp-word"><b>' + H(w[0]) + '</b><button class="sp" data-say="' + H(w[0]) + '">🔊</button><span><span class="rd">' + H(w[1]) + '</span><br>' + H(w[2]) + (w[3] ? ' <span class="kp-tagx">' + H(w[3]) + '</span>' : '') + '</span></div>'; }).join('') + '</div>';
    if (s.kanji) h += '<div class="kp-box"><h3>漢字<small>Kanji you’ll see here</small></h3>' + s.kanji.map(k => '<div class="kp-kanji"><div class="k">' + H(k[0]) + '</div><div><b>' + H(k[2]) + '</b><div class="rd">' + H(k[1]) + '</div><div>' + H(k[3]) + '</div></div></div>').join('') + '</div>';
    if (s.culture) h += '<div class="kp-box"><h3>カルチャー<small>Culture note</small></h3><p>' + H(s.culture) + '</p></div>';
    h += '<button class="primary big" data-next>' + (last ? 'まとめクイズへ · On to the quiz' : '次へ · Next stop ▶') + '</button>';
    after.insertAdjacentHTML('beforeend', h);
    after.querySelectorAll('[data-say]').forEach(b => b.onclick = () => jaSpeak(b.dataset.say));
    if (key) shadowUi(after.querySelector('.kp-shadow'), key, R);
    after.querySelector('[data-next]').onclick = () => { if (run !== R) return; KV.addPts(3); if (last) storyQuiz(R); else { R.k++; showStop(R); } };
    sBody.scrollTo({ top: sBody.scrollHeight, behavior: 'smooth' });
  }
  /** Say it after her: hear the key sentence, say it, see how close it sounded. Effort earns points once per stop:
      1 for trying, 1 more at 60%, 1 more at 85%. The best is kept per place. */
  function shadowUi(box, key, R) {
    const hb = box.querySelector('[data-hear]'), sb = box.querySelector('[data-shadow]'), out = box.querySelector('.kp-heard');
    hb.onclick = () => jaSpeak(key[0]);
    if (!sb) return;
    sb.onclick = async () => {
      sb.disabled = true; out.textContent = '聞いてるよ… Listening…';
      try {
        const r = await KT.mic.listen([[key[0], key[1]]], p => { out.textContent = p; });
        if (!r.text) { out.textContent = KT.mic.why({ code: 'no-speech' }); return; }
        const v = (r.scores && r.scores[0]) || 0, t = v >= 0.85 ? 3 : v >= 0.6 ? 2 : 1;
        R.sh = R.sh || {}; const had = R.sh[R.k] || 0, n = Math.max(0, t - had); R.sh[R.k] = Math.max(had, t);
        if (n) KV.addPts(n, 'Saying it after her');
        const k = 'shadow.' + R.pl.id, rec = KV.store.get(k, { n: 0, best: 0 }); rec.n++; rec.best = Math.max(rec.best, Math.round(v * 100)); KV.store.set(k, rec);
        out.innerHTML = '<b>' + '★'.repeat(t) + '☆'.repeat(3 - t) + '</b> ' + Math.round(v * 100) + '% 🎤 「' + H(r.text) + '」' + (n ? ' <span class="xp">+' + n + '</span>' : '');
        if (t === 3) say('ばっちり！本物みたい。', 'Spot on! You sound like the real thing.', 'impressed');
        else if (t === 2) say('いい感じ！もう少しで完璧よ。', 'Nice! Nearly perfect.', 'happy');
        else say('もう一回、ゆっくり言ってみて。', 'Once more, nice and slow.', 'encouraging');
      } catch (e) { out.textContent = KT.mic.why(e); }
      finally { sb.disabled = false; }
    };
  }
  function storyQuiz(R) {
    const qs = shuffle(R.st.quiz).slice(0, 8).map(q => { const order = shuffle(q.opts.map((_, k) => k)); return { q: H(q.q), sub: q.sub, opts: order.map(k => H(q.opts[k])), a: order.indexOf(0), why: H(q.why || ''), key: 'q:' + R.st.title[0] + ':' + q.q, say: q.say }; });
    sBody.innerHTML = '<div class="kp-box"><h3>まとめクイズ<small>Wrap-up quiz</small></h3><div class="kp-qz"></div></div>'; sBody.scrollTop = 0;
    say('最後にクイズよ！今日の言葉、覚えてるかな？', 'A quiz to finish! Do you remember today’s words?', 'curious');
    quiz(sBody.querySelector('.kp-qz'), qs, (ok, n) => {
      const pct = Math.round(ok / n * 100), key = 'plat.' + R.pl.id, rec = KV.store.get(key, { done: 0, best: 0 });
      rec.done = (rec.done || 0) + 1; rec.best = Math.max(rec.best || 0, pct); rec.at = Date.now(); KV.store.set(key, rec);
      KV.addPts(10 + ok * 2, R.st.title[0] + ' · ' + R.st.title[2]);
      if (pct >= 90) say('すごい！完璧に近いわね！', 'Amazing! That’s nearly perfect!', 'celebrate'); else if (pct >= 60) say('よくできました！また一緒に来ようね。', 'Well done! Let’s come here together again.', 'happy'); else say('大丈夫、もう一回やれば覚えられるわ。', 'It’s fine. Once more and it’ll stick.', 'comfort');
      const box = sBody.querySelector('.kp-box'), due = arcDue(R.pl.id);   // her story goes on from here: its epilogue and leaf
      box.insertAdjacentHTML('beforeend', (due ? '<button class="primary big kp-arcgo" data-arc>🍃 物語の続き · Her story goes on</button>' : '') + '<button class="' + (due ? '' : 'primary ') + 'big" data-again>もう一回 · Play again</button><button class="big" data-out>ほかの場所へ · Another place</button>');
      if (due) box.querySelector('[data-arc]').onclick = () => arcEpi(R);
      box.querySelector('[data-again]').onclick = () => { run = { pl: R.pl, st: R.st, k: 0, right: 0 }; showStop(run); };
      box.querySelector('[data-out]').onclick = () => { close(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
      renderBar();
    });
  }
  /* ---------- her own story across the places: 言の葉の国から (arc.js, made by tools/build-arc.js) ----------
     A chapter is played around the story of the place that comes next in ARC.order: a scene before its first stop (and a
     question about you she keeps), and after the quiz a scene and the word she keeps from there, a leaf for her notebook.
     What you told her comes back in later chapters. With all seventeen leaves the final chapter opens: her letter, made
     from your answers, and a waka for your favourite season. Kept here as kotohana.arc; in the game, in the game's save too. */
  const ARC = window.KARC || null;
  const arcGet = () => { const a = KV.store.get('arc', null) || {}; a.seen = a.seen || {}; a.mem = a.mem || {}; return a; };
  const arcNext = a => ARC.order.find(id => (a.seen[id] || 0) < 2) || null;
  const arcLeaves = a => ARC.order.filter(id => a.seen[id] === 2).length;
  const arcNo = id => ARC.order.indexOf(id) + 1;
  const arcDue = id => !!(ARC && ARC.chapters[id]) && arcNext(arcGet()) === id;   // this place holds the next chapter
  function arcPut(a) { KV.store.set('arc', a); if (window.KT) KT.post({ type: 'arc', st: a }); }
  const myName = () => (window.KT && KT.me && KT.me.name) || '';
  /** [mood, ja, en, nm?] → [ja, en], with the learner's name first where the line asks for it. */
  function nmL(l) {
    const n = l[3] && myName(); if (!n) return [l[1], l[2]];
    const en = /^[A-Z][a-z’']/.test(l[2]) && !/^I[ ’']/.test(l[2]) ? l[2].charAt(0).toLowerCase() + l[2].slice(1) : l[2];
    return [n + 'さん、' + l[1], n + ', ' + en];
  }
  const enCls = () => KV.store.get('enHide', true) ? ' en-hide' : '';
  const plOf = id => PLATFORMS.find(p => p.id === id) || null;
  async function arcLines(box, ls, R, sk) {
    for (const l of ls) {
      if (run !== R) return false;
      const [ja, en] = nmL(l); addL(box, ['k', l[0], ja, en]);
      if (!sk.on) { await say(ja, en, l[0]); await wait(300); }
    }
    return run === R;
  }
  function newLines(host) { host.insertAdjacentHTML('beforeend', '<div class="kp-box"><div class="kp-lines' + enCls() + '"></div></div>'); const b = host.lastElementChild.querySelector('.kp-lines'); sBody.scrollTop = sBody.scrollHeight; return b; }
  // which answer was heard: the best by sound, when it is clearly ahead of the next
  const heardPick = sc => { let k = -1, b1 = 0, b2 = 0; (sc || []).forEach((v, i) => { if (v > b1) { b2 = b1; b1 = v; k = i; } else if (v > b2) b2 = v; }); return { k: b1 >= 0.6 && b1 - b2 >= 0.06 ? k : -1, close: b1 >= 0.6 }; };
  /** Her question about you: no wrong answer, tapped or said aloud; she keeps it (a.mem[key]) and answers.
      lines: where your answer and her reply go (null: a new box under the question). Resolves { k, lines } (or null if left). */
  function arcAsk(host, lines, q, R, sk) {
    return new Promise(async res => {
      const top = lines || host.parentNode.querySelector('.kp-lines');
      addL(top, ['k', 'curious', q.q[0], q.q[1]]);
      if (!sk.on) await say(q.q[0], q.q[1], 'curious');
      if (run !== R) return res(null);
      host.insertAdjacentHTML('beforeend', '<div class="kp-box kp-ask"><h3>' + H(q.q[0]) + '<small>' + H(q.q[1]) + '</small></h3>' + q.opts.map((o, k) => '<button data-k="' + k + '"><b>' + H(o[0]) + '</b>' + (o[1] && o[1].replace(/\s/g, '') !== o[0] ? '<div class="rd">' + H(o[1]) + '</div>' : '') + '</button>').join('') + '</div>');
      const box = host.lastElementChild; sBody.scrollTop = sBody.scrollHeight;
      let done = false;
      const pick = async (k, spoken) => {
        if (done || run !== R) return; done = true;
        const o = q.opts[k], btns = box.querySelectorAll('[data-k]'), mb = box.querySelector('[data-mic]'); if (mb) mb.disabled = true;
        btns[k].classList.add('on'); q.opts.forEach((x, i) => btns[i].insertAdjacentHTML('beforeend', '<div class="rd">' + H(x[2]) + '</div>'));
        const a = arcGet(); a.mem[q.key] = k; arcPut(a);
        KV.addPts(spoken ? 3 : 2, 'Telling Kotohana about you');
        const L = lines || newLines(host);
        KV.addLine('me', o[0], o[2]); addL(L, ['me', '', (spoken ? '🎤 ' : '') + o[0], o[2]]);
        addL(L, ['k', o[3], o[4], o[5]]); if (!sk.on) { await say(o[4], o[5], o[3]); await wait(300); }
        res(run === R ? { k, lines: L } : null);
      };
      box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => pick(+b.dataset.k, false));
      if (window.KT && KT.mic.available()) {
        box.insertAdjacentHTML('beforeend', '<div class="kp-mic"><button data-mic>🎤 声で答える · Answer aloud</button><span class="kp-heard" aria-live="polite"></span></div>');
        const mb = box.querySelector('[data-mic]'), heard = box.querySelector('.kp-heard');
        mb.onclick = async () => {
          if (done) return; mb.disabled = true; heard.textContent = '聞いてるよ… Listening…';
          try {
            const r = await KT.mic.listen(q.opts.map(o => [o[0], o[1]]), p => { heard.textContent = p; });
            if (done) return;
            const p = heardPick(r.scores), said = '🎤 「' + H(r.text) + '」';
            if (!r.text) heard.textContent = KT.mic.why({ code: 'no-speech' });
            else if (p.k >= 0) { heard.innerHTML = said; pick(p.k, true); }
            else heard.innerHTML = said + (p.close ? ' — close to two answers: tap the one you meant.' : ' — that isn’t one of these yet. Try again, or tap your answer.');
          } catch (e) { heard.textContent = KT.mic.why(e); }
          finally { mb.disabled = done; }
        };
      }
    });
  }
  function arcHead(id) { const n = arcNo(id); return '<div class="kp-arch">📖 ' + H(ARC.title[0]) + ' · 第' + n + '話<small>' + H(ARC.title[1]) + ' · Kotohana’s story, chapter ' + n + ' of ' + ARC.order.length + '</small></div>'; }
  function arcScene(id) {
    sBody.innerHTML = arcHead(id) + '<div class="kp-box"><div class="kp-lines' + enCls() + '"></div><div class="kp-ctl"><button data-skip>▶▶ 早送り · Skip ahead</button></div></div><div class="kp-after"></div>';
    sBody.scrollTop = 0;
    const sk = { on: false }; sBody.querySelector('[data-skip]').onclick = () => { sk.on = true; };
    return { lines: sBody.querySelector('.kp-lines'), after: sBody.querySelector('.kp-after'), ctl: sBody.querySelector('.kp-ctl'), sk };
  }
  const cbLine = (c, at, a) => c.cb && c.cb.at === at && a.mem[c.cb.key] != null ? c.cb.lines[a.mem[c.cb.key]] || null : null;
  /** A chapter's prologue, before the place's first stop. */
  async function arcPro(R) {
    const id = R.pl.id, c = ARC.chapters[id], S = arcScene(id), cb = cbLine(c, 'pro', arcGet());
    if (!await arcLines(S.lines, cb ? c.pro.concat([cb]) : c.pro, R, S.sk)) return;
    if (c.ask && !await arcAsk(S.after, S.lines, c.ask, R, S.sk)) return;
    if (run !== R) return;
    S.ctl.innerHTML = '';
    const a = arcGet(); if (!a.seen[id]) { a.seen[id] = 1; arcPut(a); }
    S.after.insertAdjacentHTML('beforeend', '<button class="primary big" data-on>▶ ' + H(R.st.title[0]) + ' · ' + H(R.st.title[2]) + '</button>');
    S.after.querySelector('[data-on]').onclick = () => { if (run === R) showStop(R); };
    sBody.scrollTo({ top: sBody.scrollHeight, behavior: 'smooth' });
  }
  /** A chapter's epilogue, after the quiz: her scene, then the leaf she keeps from here. */
  async function arcEpi(R) {
    run = R;
    const id = R.pl.id, c = ARC.chapters[id], S = arcScene(id), cb = cbLine(c, 'epi', arcGet());
    if (!await arcLines(S.lines, cb ? [cb].concat(c.epi) : c.epi, R, S.sk)) return;
    S.ctl.innerHTML = '';
    const a = arcGet(), first = a.seen[id] !== 2; a.seen[id] = 2; arcPut(a);
    const L = c.leaf, got = arcLeaves(a), nx = arcNext(a), np = nx && plOf(nx), mic = !!(window.KT && KT.mic.available());
    if (first) KV.addPts(10, '🍃 ' + L[0]);
    S.after.insertAdjacentHTML('beforeend', '<div class="kp-box kp-leaf"><h3>🍃 言の葉 · A leaf for her notebook<small>' + got + ' / ' + ARC.order.length + '</small></h3><div class="kp-lw"><b>' + H(L[0]) + '</b>'
      + (L[1].replace(/\s/g, '') !== L[0] ? '<span class="rd">' + H(L[1]) + '</span>' : '') + '<div class="en">' + H(L[2]) + '</div></div><p>' + H(L[3]) + '<br><span class="rd">' + H(L[4]) + '</span></p>'
      + '<div class="kp-mic"><button data-hear>🔊 聞く · Hear it</button>' + (mic ? '<button data-shadow>🎤 言ってみる · Say it</button>' : '') + '<span class="kp-heard" aria-live="polite">' + (mic ? '' : 'Say it aloud with her: it sticks better.') + '</span></div></div>'
      + (got >= ARC.order.length ? '<button class="primary big" data-fin>🌸 終章へ · On to the final chapter</button>'
        : np ? '<button class="primary big" data-nx>📖 第' + arcNo(nx) + '話 · Next chapter: ' + H(np.jp) + ' · ' + H(np.en) + '</button>' : '')
      + '<button class="big" data-out>ほかの場所へ · Another place</button>');
    shadowUi(S.after.querySelector('.kp-leaf'), [L[0], L[1]], { pl: R.pl, k: 'leaf' });
    const g = S.after.querySelector('[data-fin]'), n = S.after.querySelector('[data-nx]');
    if (g) g.onclick = () => enter('finale');
    if (n) n.onclick = () => enter(nx);
    S.after.querySelector('[data-out]').onclick = () => { close(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    sBody.scrollTo({ top: sBody.scrollHeight, behavior: 'smooth' });
    renderBar();
    say(L[3], L[4], 'happy');
  }
  /** What a place's intro says about her story. */
  function arcNote(pl) {
    if (!ARC || !ARC.chapters[pl.id]) return '';
    const a = arcGet(), n = arcNo(pl.id), nx = arcNext(a), c = ARC.chapters[pl.id];
    if (a.seen[pl.id] === 2) return '<div class="kp-arcnote">🍃 第' + n + '話 · chapter ' + n + ' of her story: the leaf she kept here is 「' + H(c.leaf[0]) + '」, ' + H(c.leaf[2]) + '.</div>';
    if (nx === pl.id) return '<div class="kp-arcnote on">📖 ' + H(ARC.title[0]) + ' · 第' + n + '話: Kotohana’s own story goes on here, with a scene before the story and a leaf for her notebook after the quiz.</div>';
    const p = nx && plOf(nx);
    return p ? '<div class="kp-arcnote">📖 Here is chapter ' + n + ' of her story. Chapter ' + arcNo(nx) + ' comes first, at ' + H(p.jp) + ' · ' + H(p.en) + '.</div>' : '';
  }
  function arcBadge(pl) {
    if (!ARC) return '';
    const a = arcGet();
    if (pl.kind === 'finale') return '<span class="kp-best">🍃 ' + arcLeaves(a) + '/' + ARC.order.length + '</span>';
    if (!ARC.chapters[pl.id]) return '';
    if (a.seen[pl.id] === 2) return '<span class="kp-leafb" title="Her leaf from here is in her notebook">🍃</span>';
    return arcNext(a) === pl.id ? '<span class="kp-arcb">📖 第' + arcNo(pl.id) + '話</span>' : '';
  }
  /* ---------- the final chapter (in the tea room, in her kimono): her notebook, then her letter ---------- */
  const SEASONS = [['春', 'spring'], ['夏', 'summer'], ['秋', 'autumn'], ['冬', 'winter']];
  function arcLetter(a) {
    const L = ARC.finale.letter, m = a.mem, n = myName(), one = (arr, k, mood) => k != null && arr[k] ? [mood, arr[k][0], arr[k][1]] : null;
    return [['shy', n ? n + 'さんへ' : L.head[0], n ? 'To ' + n : L.head[1], 'lh'], ['moved', L.first[0], L.first[1]], one(L.snack, m.snack, 'happy'), one(L.dream, m.dream, 'excited'),
      ['moved', L.mid[0], L.mid[1]], one(L.change, m.change, 'proud'), one(L.wish, m.wish, 'moved'), ['grateful', L.end[0], L.end[1]], ['shy', L.sign[0], L.sign[1], 'ls']].filter(Boolean);
  }
  const wakaOf = a => { const k = a.mem.season; return { w: ARC.finale.waka[k != null && ARC.finale.waka[k] ? k : 0], s: SEASONS[k != null && SEASONS[k] ? k : 0] }; };
  function wakaBox(a, mic) {
    const { w, s } = wakaOf(a);
    return '<div class="kp-box kp-waka"><h3>和歌<small>Her waka for you · ' + s[0] + ', your ' + s[1] + ' · 5-7-5-7-7</small></h3><div class="kp-wk">' + w.lines.map((l, i) => '<span><b>' + H(l) + '</b><small>' + H(w.kana[i]) + '</small></span>').join('') + '</div><p class="rd">' + H(w.en) + '</p>'
      + '<div class="kp-mic"><button data-hear>🔊 聞く · Hear it</button>' + (mic ? '<button data-shadow>🎤 言ってみる · Say it</button>' : '') + '<span class="kp-heard" aria-live="polite"></span></div></div>';
  }
  function letterBox(a, live) {
    const d = document.createElement('div'); d.className = 'kp-letter' + enCls();
    if (!live) d.innerHTML = arcLetter(a).map(p => '<p' + (p[3] ? ' class="' + p[3] + '"' : '') + '>' + H(p[1]) + '<span class="en">' + H(p[2]) + '</span></p>').join('');
    d.addEventListener('click', e => { if (e.target.classList.contains('en')) e.target.classList.add('show'); });
    return d;
  }
  function finaleIntro(pl) {
    if (!ARC) { sBody.innerHTML = '<div class="kp-box"><p>Her story did not load.</p></div>'; return; }
    const a = arcGet(), got = arcLeaves(a), all = ARC.order.length, nx = arcNext(a), np = nx && plOf(nx), mic = !!(window.KT && KT.mic.available());
    let h = '<div class="kp-arch">🌸 ' + H(ARC.finale.title[0]) + '<small>' + H(ARC.finale.title[1]) + '</small></div><div class="kp-box kp-nb"><h3>' + H(ARC.finale.gift[0]) + '<small>' + H(ARC.finale.gift[2]) + '</small></h3><div class="kp-nbn"><b>' + got + '</b> / ' + all + ' 🍃</div><div class="kp-leaves">';
    ARC.order.forEach((id, i) => {
      const c = ARC.chapters[id], p = plOf(id), on = a.seen[id] === 2;
      h += '<button class="kp-lf' + (on ? ' on' : '') + '" data-lf="' + id + '"' + (on ? '' : ' disabled') + '><i>第' + (i + 1) + '話</i><b>' + (on ? H(c.leaf[0]) : '？') + '</b><small>' + H(p ? p.jp : id) + '</small></button>';
    });
    h += '</div><div class="kp-lfd" aria-live="polite"></div></div>';
    const mem = ARC.order.map(id => ARC.chapters[id]).filter(c => c.ask && a.mem[c.ask.key] != null && c.ask.opts[a.mem[c.ask.key]]);
    if (mem.length) h += '<div class="kp-box"><h3>覚えていること<small>What she remembers about you</small></h3><ul class="kp-mem">' + mem.map(c => { const o = c.ask.opts[a.mem[c.ask.key]]; return '<li>' + H(c.ask.q[0]) + ' <b>' + H(o[0]) + '</b><div class="rd">' + H(c.ask.q[1]) + ' ' + H(o[2]) + '</div></li>'; }).join('') + '</ul></div>';
    if (got >= all) h += '<button class="primary big" data-fin>' + (a.done ? '🌸 終章をもう一度 · The final chapter again' : '🌸 終章を読む · Read the final chapter') + '</button>';
    else h += '<div class="kp-box"><p>Each leaf comes from a chapter of her story, played at its place in turn. With all ' + all + ', her final chapter opens here.</p>' + (np ? '<button class="primary big" data-nx>📖 第' + arcNo(nx) + '話 · Next: ' + H(np.jp) + ' · ' + H(np.en) + '</button>' : '') + '</div>';
    sBody.innerHTML = h;
    if (a.done) { const lt = letterBox(a, false); lt.insertAdjacentHTML('afterbegin', '<p class="rd">💌 Her letter to you</p>'); sBody.appendChild(lt); sBody.insertAdjacentHTML('beforeend', wakaBox(a, mic)); const w = wakaOf(a).w; shadowUi(sBody.querySelector('.kp-waka'), [w.lines.join('、'), w.kana.join('')], { pl, k: 'waka' }); }
    const lfd = sBody.querySelector('.kp-lfd');
    sBody.querySelectorAll('.kp-lf.on').forEach(b => b.onclick = () => { const id = b.dataset.lf, L = ARC.chapters[id].leaf, p = plOf(id); jaSpeak(L[0]); lfd.innerHTML = '<b>' + H(L[0]) + '</b> ' + H(L[2]) + ' · ' + H(p ? p.en : id) + '<br>' + H(L[3]) + '<br>' + H(L[4]); });
    const f = sBody.querySelector('[data-fin]'), n = sBody.querySelector('[data-nx]');
    if (f) f.onclick = () => finalePlay(pl);
    if (n) n.onclick = () => enter(nx);
    const B = ARC.finale.book, G = ARC.finale.gift;
    if (a.done) say(G[3], G[4], 'happy'); else if (got >= all) say(B[1][1], B[1][2], B[1][0]); else say(B[0][1], B[0][2], B[0][0]);
  }
  async function finalePlay(pl) {
    const F = ARC.finale, R = run = { pl, fin: 1 }, mic = !!(window.KT && KT.mic.available());
    sBody.innerHTML = '<div class="kp-arch">🌸 ' + H(F.title[0]) + '<small>' + H(F.title[1]) + '</small></div><div class="kp-box"><div class="kp-lines' + enCls() + '"></div><div class="kp-ctl"><button data-skip>▶▶ 早送り · Skip ahead</button></div></div><div class="kp-after"></div>';
    sBody.scrollTop = 0;
    const sk = { on: false }, lines = sBody.querySelector('.kp-lines'), after = sBody.querySelector('.kp-after');
    sBody.querySelector('[data-skip]').onclick = () => { sk.on = true; };
    if (!await arcLines(lines, F.pre, R, sk)) return;
    const r = await arcAsk(after, null, F.ask, R, sk); if (!r) return;
    if (!await arcLines(r.lines, F.post, R, sk)) return;
    // her letter, read aloud a paragraph at a time
    const a = arcGet(), lt = letterBox(a, true); after.appendChild(lt);
    for (const p of arcLetter(a)) {
      if (run !== R) return;
      lt.insertAdjacentHTML('beforeend', '<p' + (p[3] ? ' class="' + p[3] + '"' : '') + '>' + H(p[1]) + '<span class="en">' + H(p[2]) + '</span></p>');
      sBody.scrollTop = sBody.scrollHeight;
      if (!sk.on) { await say(p[1], p[2], p[0]); await wait(400); }
    }
    // the waka for your season
    if (!await arcLines(newLines(after), [F.wakaIntro], R, sk)) return;
    after.insertAdjacentHTML('beforeend', wakaBox(a, mic));
    const { w } = wakaOf(a); shadowUi(after.querySelector('.kp-waka'), [w.lines.join('、'), w.kana.join('')], { pl, k: 'waka' });
    sBody.scrollTop = sBody.scrollHeight;
    if (!sk.on) { await say(w.lines.join('　'), w.en, 'moved'); await wait(500); }
    if (!await arcLines(newLines(after), F.end, R, sk)) return;
    // her gift: the notebook itself
    sBody.querySelector('.kp-ctl').innerHTML = '';
    const b = arcGet(), first = !b.done; b.done = 1; arcPut(b);
    if (first) { if (window.KT && KT.embed) { KT.post({ type: 'arc-end' }); KV.toast('🌸 ' + ARC.title[0] + ' · Kotohana’s story is complete: +100 XP'); } else KV.addPts(100, ARC.title[0] + ' · ' + ARC.title[1]); }
    after.insertAdjacentHTML('beforeend', '<div class="kp-box kp-gift"><h3>🎁 ' + H(F.gift[0]) + '<small>' + H(F.gift[2]) + '</small></h3><p>' + H(F.gift[3]) + '<br><span class="rd">' + H(F.gift[4]) + '</span></p></div>'
      + '<button class="primary big" data-nb>📖 ' + H(F.gift[0]) + ' · Open her notebook</button><button class="big" data-out>ほかの場所へ · Another place</button>');
    after.querySelector('[data-nb]').onclick = () => finaleIntro(pl);
    after.querySelector('[data-out]').onclick = () => { close(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    sBody.scrollTo({ top: sBody.scrollHeight, behavior: 'smooth' });
    renderBar();
    say(F.gift[3], F.gift[4], 'celebrate');
  }
  /** In the game: its copy of her story (the game's save) and yours are joined, the furthest of each. */
  function arcMerge(g) {
    if (!ARC || !g || typeof g !== 'object') return;
    const a = arcGet(), was = JSON.stringify(a);
    for (const id of ARC.order) { const v = g.seen && g.seen[id]; if ((v === 1 || v === 2) && (a.seen[id] || 0) < v) a.seen[id] = v; }
    if (g.mem && typeof g.mem === 'object') for (const [k, v] of Object.entries(g.mem)) if (a.mem[k] == null && Number.isInteger(v) && v >= 0) a.mem[k] = v;
    if (g.done && !a.done) a.done = 1;
    if (JSON.stringify(a) !== was) KV.store.set('arc', a);
    const gs = g.seen || {}, behind = ARC.order.some(id => (gs[id] || 0) < (a.seen[id] || 0)) || Object.keys(a.mem).some(k => !g.mem || g.mem[k] !== a.mem[k]) || (!!a.done !== !!g.done);
    if (behind && window.KT) KT.post({ type: 'arc', st: a });   // the game's copy was behind: send it the joined one
  }
  document.addEventListener('kt-me', () => { if (window.KT) arcMerge(KT.meArc); renderBar(); });
  renderBar();
  window.KPlaces = { list: PLATFORMS, stories: STORIES, enter, close, arc: ARC && { data: ARC, get: arcGet, put: arcPut, next: () => arcNext(arcGet()), leaves: () => arcLeaves(arcGet()) } };
})();
