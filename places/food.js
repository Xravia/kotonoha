/* 食 Food's kitchen (台所), opened from the Food place beside its story: four corners, in the gym's manner.
   - 料理 Cook: a home dish made one step at a time. She says each step; under it are its reading, its English (hidden until
     tapped, if the place hides it), the grammar that joins the steps (〜て, 〜たら, 〜てから, 〜ながら, 〜まで), its verbs
     in dictionary form with their meaning, and a timer where the step waits. Three questions when the dish is done.
   - ラベル Labels: a Japanese food label to read (名称, 原材料名, 賞味期限 or 消費期限, the allergens, 栄養成分表示), and
     questions on it.
   - 旬 Seasons: what is in season in Japan, month by month, and a quiz on which season a food belongs to.
   - 食堂 Order: a 食堂's menu board; choose a dish and 大盛り or ご飯少なめ, hear the order said, and pay the right total.
   The words come from places-src/stories2-src.js (kitchen), built by tools/build-place-stories.js into window.KFOOD:
   every line as [Japanese, reading, English], every verb as [word, reading, meaning]. */
(function () {
  'use strict';
  const F = window.KFOOD; if (!F) return;
  const H = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const TABS = [['cook', '料理', 'りょうり', 'Cook'], ['labels', 'ラベル', 'らべる', 'Labels'], ['shun', '旬', 'しゅん', 'Seasons'], ['order', '食堂', 'しょくどう', 'Order']];
  const GRAM = {
    '〜て': 'The て form joins two actions: do this, and then that.',
    '〜たら': 'Once this happens, do that. Recipes use it for the moment to act: 沸騰したら, once it boils.',
    '〜てから': 'After doing this, then that: the order matters.',
    '〜ながら': 'While doing this, also do that, both at once.',
    '〜まで': 'Until: keep going until the change happens.'
  };
  const MEASURE = [['大さじ', 'おおさじ', 'tablespoon (15 ml)'], ['小さじ', 'こさじ', 'teaspoon (5 ml)'], ['少々', 'しょうしょう', 'a pinch'], ['適量', 'てきりょう', 'as much as you need'], ['丁', 'ちょう', 'a block (of tofu)'], ['玉', 'たま', 'counter for round things: a head, a ball'], ['杯', 'はい', 'counter for bowls and cups'], ['個', 'こ', 'counter for small things'], ['片', 'かけ', 'a knob (of ginger, garlic)']];
  const ALLERGY = { 卵: 'egg', 乳: 'milk', 乳成分: 'milk', 小麦: 'wheat', そば: 'buckwheat', 落花生: 'peanut', えび: 'prawn', かに: 'crab', 大豆: 'soya', 鶏肉: 'chicken', 豚肉: 'pork', 牛肉: 'beef', ごま: 'sesame', くるみ: 'walnut', さば: 'mackerel', ゼラチン: 'gelatine' };
  const CAT = { 野菜: 'vegetables', 果物: 'fruit', 魚: 'fish', 肉: 'meat', その他: 'other' };
  const SEASON = m => m >= 3 && m <= 5 ? ['春', 'はる', 'spring'] : m >= 6 && m <= 8 ? ['夏', 'なつ', 'summer'] : m >= 9 && m <= 11 ? ['秋', 'あき', 'autumn'] : ['冬', 'ふゆ', 'winter'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const shuf = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const pick = (a, n) => shuf(a).slice(0, n);
  const yen = n => n.toLocaleString('en') + '円';
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const jpNum = n => (window.KFit && KFit.jpNum ? KFit.jpNum(n) : String(n));

  let C = null, root = null, back = null, tab = 'cook', R = null, step = -1, timer = null, left = 0, label = 0, month = new Date().getMonth() + 1, order = { item: -1, extra: -1 };
  const store = () => (window.KV && KV.store) || { get: (k, d) => d, set() {} };
  const TUNE = 'asa';   // the kitchen's piece (sound.js, MUSIC); to change it, name another
  const tune = on => { if (window.KV && KV.tune) KV.tune(on ? TUNE : null); };
  const rec = () => store().get('kitchen', null) || { cooked: {}, best: {} };
  const keep = o => store().set('kitchen', o);
  const hide = () => store().get('enHide', true);
  const en = t => '<div class="en' + (hide() ? ' blur' : '') + '" data-a="reveal">' + H(t) + '</div>';
  const rd = (jp, kana) => kana && kana.replace(/\s/g, '') !== jp.replace(/\s/g, '') ? '<div class="rd">' + H(kana) + '</div>' : '';
  const sp = jp => '<button class="sp" data-a="say" data-v="' + H(jp) + '" title="Listen">🔊</button>';
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  function css() {
    if (document.getElementById('kk-css')) return;
    const s = document.createElement('style'); s.id = 'kk-css';
    s.textContent = `
  .kk .kk-top { display: flex; gap: 6px; align-items: center; margin: 0 0 10px; } .kk .kk-top .kf-tabs { margin: 0; flex: 1; }
  .kk .kk-rec { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  .kk table.kk-ing { width: 100%; border-collapse: collapse; font-size: 14px; } .kk .kk-ing td { padding: 6px 4px; border-top: 1px solid var(--line); vertical-align: top; } .kk .kk-ing td.amt { white-space: nowrap; font-weight: 600; }
  .kk .kk-ing .en, .kk .kk-label .en { font-size: 12.5px; }
  .kk .kk-meas { font-size: 12.5px; color: var(--muted); margin: 8px 0 0; }
  .kk .kk-n { font-size: 12px; color: var(--muted); }
  .kk .kk-say { font-size: 21px; line-height: 1.6; margin: 4px 0 2px; }
  .kk .en { color: var(--muted); font-size: 13.5px; transition: filter .2s; } .kk .en.blur { filter: blur(5px); cursor: pointer; user-select: none; }
  .kk .kk-gram { background: #fff6e0; border-radius: 10px; padding: 7px 10px; font-size: 13.5px; margin: 8px 0; } .kk .kk-gram b { font-size: 15px; margin-right: 4px; }
  .kk .kk-verbs { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; } .kk .kk-verbs button { display: flex; flex-direction: column; align-items: flex-start; padding: 5px 10px; background: #eef1fb; text-align: left; } .kk .kk-verbs small { font-size: 11px; color: var(--muted); }
  .kk .kk-timer { margin: 8px 0; } .kk .kk-timer button { font-variant-numeric: tabular-nums; font-size: 16px; } .kk .kk-timer button.run { background: #ffe3e3; }
  .kk .kk-nav { display: flex; justify-content: space-between; gap: 8px; margin-top: 12px; }
  .kk .kk-pick { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 10px; } .kk .kk-pick button.on { background: var(--accent); color: #fff; }
  .kk .kk-label { border: 2px solid #2b2b2b; border-radius: 4px; background: #fff; font-size: 13.5px; overflow: hidden; } .kk .kk-label table { width: 100%; border-collapse: collapse; }
  .kk .kk-label th, .kk .kk-label td { border-bottom: 1px solid #2b2b2b; padding: 5px 7px; text-align: left; vertical-align: top; } .kk .kk-label tr:last-child th, .kk .kk-label tr:last-child td { border-bottom: 0; }
  .kk .kk-label th { width: 6.6em; border-right: 1px solid #2b2b2b; font-weight: 600; background: #f7f7f2; } .kk .kk-label th small { display: block; font-weight: 400; font-size: 10.5px; color: var(--muted); }
  .kk .kk-all { margin: 10px 0 6px; padding: 7px 9px; border: 1px dashed #c33; border-radius: 8px; font-size: 13.5px; } .kk .kk-all span { display: inline-block; margin: 3px 6px 0 0; padding: 1px 9px; background: #ffecec; border-radius: 99px; } .kk .kk-all small { color: var(--muted); }
  .kk table.kk-nut { border: 2px solid #2b2b2b; border-collapse: collapse; font-size: 13px; margin: 6px 0; min-width: 62%; } .kk .kk-nut caption { text-align: left; font-weight: 600; padding: 4px 0; caption-side: top; } .kk .kk-nut caption small { font-weight: 400; color: var(--muted); }
  .kk .kk-nut th, .kk .kk-nut td { border-top: 1px solid #999; padding: 3px 8px; text-align: left; font-weight: 400; } .kk .kk-nut td { text-align: right; font-variant-numeric: tabular-nums; } .kk .kk-nut th small { color: var(--muted); }
  .kk .kk-months { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; margin: 0 0 10px; } .kk .kk-months button { padding: 5px 0; } .kk .kk-months button.on { background: var(--accent); color: #fff; } .kk .kk-months button.now { box-shadow: inset 0 0 0 2px var(--accent); }
  .kk .kk-cat { font-size: 13px; text-align: right; } .kk .kk-cat small { display: block; color: var(--muted); }
  .kk .kk-menu { background: linear-gradient(#5b3a22, #46291a); color: #fdf3e1; border-radius: 14px; padding: 10px 12px 12px; margin: 0 0 12px; box-shadow: inset 0 0 0 3px #7a5435; }
  .kk .kk-menu h3 { color: #fff; margin: 2px 0 6px; font-family: "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif; letter-spacing: .08em; } .kk .kk-menu h3 small { color: #e8d4b5; }
  .kk .kk-menu .it { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; width: 100%; margin: 4px 0; background: rgba(255,255,255,.07); color: #fdf3e1; text-align: left; padding: 6px 10px; }
  .kk .kk-menu .it small { display: block; opacity: .75; font-size: 11.5px; } .kk .kk-menu .it.on { background: #f6c86b; color: #3a2410; } .kk .kk-menu .it b { white-space: nowrap; }
  .kk .kk-menu .ex { display: flex; gap: 6px; margin-top: 8px; } .kk .kk-menu .ex button { background: rgba(255,255,255,.1); color: #fdf3e1; } .kk .kk-menu .ex button.on { background: #f6c86b; color: #3a2410; } .kk .kk-menu .ex button:disabled { opacity: .4; }
  .kk .kk-orderline { font-size: 19px; margin: 2px 0; } .kk .kk-total { font-size: 24px; font-weight: 700; margin: 6px 0 0; } .kk .kk-total small { font-size: 13px; font-weight: 400; color: var(--muted); }
  .kk-door .kk-doors { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } .kk-door .kk-doors button { display: flex; flex-direction: column; align-items: center; padding: 8px 4px; font-size: 18px; } .kk-door .kk-doors small { font-size: 11px; color: var(--muted); }
  @media (max-width: 520px) { .kk-door .kk-doors { grid-template-columns: repeat(2, 1fr); } .kk .kk-months { grid-template-columns: repeat(4, 1fr); } }`;
    document.head.appendChild(s);
  }

  /* ---------- the door into the kitchen, under the Food place's story ---------- */
  function door(el, ctx, onBack) {
    css();
    const box = document.createElement('div'); box.className = 'kp-box kk-door';
    box.innerHTML = '<h3>台所<small>The kitchen: cook, read labels, the seasons’ foods, order at a 食堂</small></h3><div class="kk-doors">' + TABS.map(t => '<button data-kk="' + t[0] + '" title="' + t[2] + '">' + t[1] + '<small>' + t[3] + '</small></button>').join('') + '</div>';
    box.querySelectorAll('[data-kk]').forEach(b => b.onclick = () => mount(el, ctx, b.dataset.kk, onBack));
    el.appendChild(box);
  }

  function mount(el, ctx, startTab, onBack) {
    css(); stopTimer();
    C = ctx; back = onBack || null; R = null; step = -1; order = { item: -1, extra: -1 };
    el.innerHTML = '<div class="kf kk"></div>'; root = el.firstChild; el.scrollTop = 0;
    root.addEventListener('click', onClick); tune(true);
    go(startTab || 'cook');
  }
  function unmount() { stopTimer(); root = null; tune(false); }
  const HELLO = {
    cook: ['何を作る？一緒に作ろう！', 'What shall we make? Let’s cook together!', 'excited'],
    labels: ['ラベルを読んでみよう。日付とアレルギーが大事だよ。', 'Let’s read the label. The date and the allergens matter most.', 'explain'],
    shun: ['旬の食べものは、おいしくて安いんだよ。', 'Food in season tastes best and costs less.', 'happy'],
    order: ['いらっしゃいませ！ご注文はお決まりですか？', 'Welcome! Have you decided what you’d like?', 'welcome']
  };
  function go(t) { tab = t; stopTimer(); if (t !== 'cook') { R = null; step = -1; } render(); const h = HELLO[t]; if (h) C.say(h[0], h[1], h[2]); }

  function render() {
    if (!root) return;
    root.innerHTML = '<div class="kk-top">' + (back ? '<button data-a="back" title="Back to the Food place">‹ 食</button>' : '') + '<div class="kf-tabs">' + TABS.map(([k, jp, kana, e]) => '<button data-a="tab" data-v="' + k + '" class="' + (k === tab ? 'on' : '') + '" title="' + kana + '">' + jp + '<small>' + e + '</small></button>').join('') + '</div></div>' + ({ cook: vCook, labels: vLabels, shun: vShun, order: vOrder })[tab]();
    const q = root.querySelector('.kk-quiz[data-q]'); if (q) startQuiz(q, q.dataset.q);
  }

  /* ---------- 料理 Cook ---------- */
  function vCook() {
    const r = rec();
    if (!R) return '<div class="kp-box"><h3>料理<small>Cook a Japanese home dish</small></h3><p>Cook along one step at a time. Kotohana says each step; under it are the verbs in dictionary form and the grammar that joins the steps. Recipes are for two.</p></div>' +
      F.recipes.map(x => '<div class="kp-box kk-rec"><div><b>' + H(x.jp) + '</b> ' + sp(x.jp) + '<span class="rd"> ' + H(x.kana) + '</span><div class="rd">' + H(x.en) + ' · ' + x.minutes + '分 · ' + H(x.level) + (r.cooked[x.id] ? ' · ✓ made ' + r.cooked[x.id] + '×' : '') + '</div></div><button class="primary" data-a="open" data-v="' + x.id + '">作る · Cook</button></div>').join('');
    const n = R.steps.length;
    if (step < 0) {
      const used = MEASURE.filter(m => R.ingredients.some(g => g[2].indexOf(m[0]) >= 0));
      return '<div class="kp-box"><h3>' + H(R.jp) + ' ' + sp(R.jp) + '<small>' + H(R.kana) + ' · ' + H(R.en) + '</small></h3><p class="rd">' + R.serves + '人分 (for ' + R.serves + ') · ' + R.minutes + '分 (' + R.minutes + ' minutes) · ' + n + ' steps · ' + H(R.level) + '</p>' +
        '<h4>材料 <span class="rd">ざいりょう · ingredients</span></h4><table class="kk-ing">' + R.ingredients.map(g => '<tr><td>' + sp(g[0]) + ' <b>' + H(g[0]) + '</b>' + rd(g[0], g[1]) + '</td><td class="amt">' + H(g[2]) + '</td><td>' + en(g[3]) + '</td></tr>').join('') + '</table>' +
        (used.length ? '<p class="kk-meas">' + used.map(m => '<b>' + H(m[0]) + '</b> ' + H(m[1]) + ': ' + H(m[2])).join(' · ') + '</p>' : '') +
        '<div class="kk-nav"><button data-a="list">‹ 料理 · Recipes</button><button class="primary big" data-a="step" data-v="0">▶ 作り始める · Start cooking</button></div></div>';
    }
    if (step >= n) return '<div class="kp-box"><h3>できあがり！<small>Your ' + H(R.en) + ' is ready</small></h3><p>Three questions about what you just cooked.</p><div class="kk-quiz" data-q="cook"></div><div class="kk-nav"><button data-a="list">‹ 料理 · Recipes</button><button data-a="step" data-v="0">もう一度 · Cook it again</button></div></div>';
    const p = R.steps[step];
    return '<div class="kp-box kk-step"><div class="kp-prog">' + R.steps.map((_, k) => '<i class="' + (k < step ? 'on' : k === step ? 'now' : '') + '"></i>').join('') + '</div>' +
      '<div class="kk-n">' + H(R.jp) + ' · 手順 ' + (step + 1) + ' / ' + n + ' <span class="rd">てじゅん · step</span></div>' +
      '<p class="kk-say">' + H(p.say[0]) + ' ' + sp(p.say[0]) + '</p>' + rd(p.say[0], p.say[1]) + en(p.say[2]) +
      (p.grammar ? '<div class="kk-gram"><b>' + H(p.grammar) + '</b> ' + H(GRAM[p.grammar] || '') + '</div>' : '') +
      '<div class="kk-verbs">' + p.verbs.map(v => '<button data-a="say" data-v="' + H(v[0]) + '"><b>' + H(v[0]) + '</b><small>' + H(v[1]) + (v[2] ? ' · ' + H(v[2]) : '') + '</small></button>').join('') + '</div>' +
      (p.timer ? '<div class="kk-timer"><button data-a="timer" class="' + (timer ? 'run' : '') + '">⏱ <span data-t>' + mmss(timer ? left : p.timer) + '</span> ' + (timer ? '止める · Stop' : 'タイマー · Start the timer') + '</button></div>' : '') +
      '<div class="kk-nav"><button data-a="step" data-v="' + (step - 1) + '">‹ ' + (step ? '戻る · Back' : '材料 · Ingredients') + '</button><button class="primary" data-a="step" data-v="' + (step + 1) + '">' + (step + 1 < n ? '次へ · Next ›' : 'できた！ · Done') + '</button></div></div>';
  }
  function toStep(k) {
    stopTimer();
    const n = R.steps.length; step = Math.max(-1, Math.min(n, k)); render();
    if (step >= 0 && step < n) { const p = R.steps[step]; C.say(p.say[0], p.say[2], step ? 'explain' : 'encouraging'); }
    else if (step === n) { const r = rec(); r.cooked[R.id] = (r.cooked[R.id] || 0) + 1; keep(r); C.say('できあがり！おいしそう！', 'It’s ready! It looks delicious!', 'celebrate'); }
  }
  function stopTimer() { if (timer) clearInterval(timer); timer = null; }
  function startTimer() {
    const p = R.steps[step]; left = p.timer;
    timer = setInterval(() => {
      left--; const t = root && root.querySelector('[data-t]'); if (t) t.textContent = mmss(Math.max(0, left));
      if (left <= 0) { stopTimer(); render(); C.say('時間だよ！次へ進もう。', 'Time’s up! On to the next step.', 'happy'); }
    }, 1000);
    render();
  }

  /* ---------- ラベル Labels ---------- */
  function vLabels() {
    const L = F.labels[label] || F.labels[0];
    const nut = L.nutrition, NUT = [['エネルギー', 'energy', nut.kcal + 'kcal'], ['たんぱく質', 'protein', nut.protein + 'g'], ['脂質', 'fat', nut.fat + 'g'], ['炭水化物', 'carbohydrate', nut.carbs + 'g'], ['食塩相当量', 'salt', nut.salt + 'g']];
    return '<div class="kk-pick">' + F.labels.map((x, k) => '<button data-a="label" data-v="' + k + '" class="' + (k === label ? 'on' : '') + '">' + H(x.product[0]) + '<small> · ' + H(x.product[2]) + '</small></button>').join('') + '</div>' +
      '<div class="kp-box"><h3>' + H(L.product[0]) + ' ' + sp(L.product[0]) + '<small>' + H(L.product[1]) + ' · ' + H(L.product[2]) + '</small></h3>' +
      '<div class="kk-label"><table>' + L.fields.map(f => '<tr><th>' + H(f[0][0]) + '<small>' + H(f[0][1]) + '</small><small>' + H(f[0][2]) + '</small></th><td>' + H(f[1][0]) + rd(f[1][0], f[1][1]) + (f[1][2] !== f[1][0] ? en(f[1][2]) : '') + '</td></tr>').join('') + '</table></div>' +
      '<div class="kk-all"><b>アレルギー物質</b> <small>あれるぎーぶっしつ · allergens</small><br>' + L.allergens.map(a => '<span>' + H(a) + ' <small>' + H(ALLERGY[a] || '') + '</small></span>').join('') + '</div>' +
      '<table class="kk-nut"><caption>栄養成分表示（' + H(nut.per) + 'あたり）<br><small>えいようせいぶんひょうじ · nutrition facts, per ' + H(nut.per) + '</small></caption>' + NUT.map(r => '<tr><th>' + H(r[0]) + ' <small>' + H(r[1]) + '</small></th><td>' + H(r[2]) + '</td></tr>').join('') + '</table>' +
      '<p class="rd">賞味期限 (しょうみきげん) is “best before”: it tastes best until then. 消費期限 (しょうひきげん) is “use by”: after it, don’t eat it.</p></div>' +
      '<div class="kp-box"><h3>質問<small>Questions on this label</small></h3><div class="kk-quiz" data-q="label"></div></div>';
  }

  /* ---------- 旬 Seasons ---------- */
  function vShun() {
    const now = new Date().getMonth() + 1, row = F.shun.find(s => s[0] === month) || F.shun[0], S = SEASON(month);
    return '<div class="kp-box"><h3>旬<small>しゅん · what’s in season in Japan</small></h3><p class="rd">Japan is in the northern hemisphere: its spring is March to May. South of the equator the seasons run the other way.</p>' +
      '<div class="kk-months">' + F.shun.map(s => '<button data-a="month" data-v="' + s[0] + '" class="' + (s[0] === month ? 'on' : '') + (s[0] === now ? ' now' : '') + '">' + s[0] + '月</button>').join('') + '</div>' +
      '<h4>' + month + '月 <span class="rd">' + H(MONTHS[month - 1]) + ' · ' + H(S[0]) + ' (' + H(S[1]) + ') ' + H(S[2]) + '</span></h4>' +
      row[1].map(it => '<div class="kf-ex"><div>' + sp(it[0]) + ' <b>' + H(it[0]) + '</b>' + (it[1] !== it[0] ? '<span class="rd"> ' + H(it[1]) + '</span>' : '') + '<div class="rd">' + H(it[2]) + '</div></div><div class="kk-cat">' + H(it[3]) + '<small>' + H(CAT[it[3]] || '') + '</small></div></div>').join('') + '</div>' +
      '<div class="kp-box"><h3>旬クイズ<small>Which season is it at its best?</small></h3><div class="kk-quiz" data-q="shun"></div></div>';
  }

  /* ---------- 食堂 Order ---------- */
  const M = F.menu;
  const riceDish = it => /定食|丼/.test(it[0]);
  function total() { if (order.item < 0) return 0; return M.items[order.item][3] + (order.extra >= 0 ? M.extras[order.extra][3] : 0); }
  function orderLine() {
    const it = M.items[order.item], tanpin = /単品/.test(it[0]), name = it[0].replace(/[(（][^)）]*[)）]/g, '');
    const ex = order.extra >= 0 ? M.extras[order.extra] : null;
    const ja = name + 'を' + (tanpin ? '単品' + (ex ? '、' : 'で') : '') + (ex ? ex[0] + 'で' : '') + 'お願いします。';
    const e = (tanpin ? 'Just the ' + it[2].replace(/, dish only/, '') + ', on its own' : 'The ' + it[2]) + (ex ? ', ' + ex[2] : '') + ', please.';
    return [ja, e];
  }
  function vOrder() {
    let h = '<div class="kk-menu"><h3>' + H(M.shop[0]) + '<small> · ' + H(M.shop[1]) + '</small></h3>' +
      M.items.map((it, k) => '<button class="it' + (k === order.item ? ' on' : '') + '" data-a="item" data-v="' + k + '"><span>' + H(it[0]) + '<small>' + H(it[1]) + ' · ' + H(it[2]) + '</small></span><b>' + yen(it[3]) + '</b></button>').join('') +
      '<div class="ex">' + M.extras.map((x, k) => '<button data-a="extra" data-v="' + k + '" class="' + (k === order.extra ? 'on' : '') + '"' + (x[0].indexOf('ご飯') >= 0 && order.item >= 0 && !riceDish(M.items[order.item]) ? ' disabled' : '') + '>' + H(x[0]) + ' <small>' + H(x[2]) + (x[3] ? ' +' + x[3] + '円' : '') + '</small></button>').join('') + '</div></div>';
    if (order.item >= 0) {
      const [ja, e] = orderLine(), t = total();
      h += '<div class="kp-box"><h3>注文<small>ちゅうもん · your order</small></h3><p class="kk-orderline">' + H(ja) + ' ' + sp(ja) + '</p>' + en(e) +
        '<p class="kk-total">' + yen(t) + ' <small>' + H(jpNum(t)) + 'えん</small></p><button class="primary" data-a="order">注文する · Order</button></div>';
    } else h += '<div class="kp-box"><p>Choose a dish from the board. 定食 (ていしょく) comes with rice, miso soup and pickles; 丼 (どんぶり) is a bowl of rice with the dish on top.</p></div>';
    return h + '<div class="kp-box"><h3>質問<small>Questions on the menu</small></h3><div class="kk-quiz" data-q="menu"></div></div>';
  }

  /* ---------- the questions, in the places' own quiz ---------- */
  const mk = (q, sub, right, wrong, why, say) => { const opts = shuf([right].concat(wrong)); return { q, sub, opts: opts.map(H), a: opts.indexOf(right), why, say }; };
  const fromData = qs => qs.map(x => { const o = shuf(x.opts); return { q: H(x.q[0]) + '<div class="rd" style="font-size:13px">' + H(x.q[1]) + '</div>', sub: hide() ? '' : x.q[2], say: x.q[0], opts: o.map(y => H(y[0][0])), a: o.findIndex(y => y[1]), why: o.filter(y => y[1]).map(y => H(y[2][0]) + '<div class="rd">' + H(y[2][2]) + '</div>')[0] || '' }; });
  function startQuiz(el, kind) {
    let qs = [];
    if (kind === 'cook') {
      const steps = F.recipes.flatMap(r => r.steps), verbs = []; F.recipes.forEach(r => r.steps.forEach(p => p.verbs.forEach(v => { if (v[2] && !verbs.some(w => w[0] === v[0])) verbs.push(v); })));
      const st = pick(R.steps, 1)[0], vb = pick(R.steps.flatMap(p => p.verbs).filter(v => v[2]), 1)[0], ing = pick(R.ingredients, 1)[0];
      const others = (all, right, f) => pick([...new Set(all.map(f))].filter(x => x && x !== right), 3);
      qs.push(mk(H(st.say[0]), 'What is she asking you to do?', st.say[2], others(steps, st.say[2], x => x.say[2]), H(st.say[0]) + '<div class="rd">' + H(st.say[2]) + '</div>', st.say[0]));
      if (vb) qs.push(mk('「' + H(vb[0]) + '」', 'What does it mean?', vb[2], others(verbs, vb[2], x => x[2]), H(vb[0]) + '（' + H(vb[1]) + '）: ' + H(vb[2]) + '.', vb[0]));
      const ings = F.recipes.flatMap(r => r.ingredients);
      qs.push(mk('「' + H(ing[0]) + '」', 'Which ingredient is it?', ing[3], others(ings, ing[3], x => x[3]), H(ing[0]) + '（' + H(ing[1]) + '）: ' + H(ing[3]) + '.', ing[0]));
    } else if (kind === 'label') qs = fromData((F.labels[label] || F.labels[0]).questions);
    else if (kind === 'menu') qs = fromData(M.questions);
    else if (kind === 'shun') {
      const SEAS = ['春 · spring', '夏 · summer', '秋 · autumn', '冬 · winter'];
      qs = pick(F.shun.flatMap(s => s[1].map(it => [it, s[0]])), 5).map(([it, m]) => {
        const S = SEASON(m), right = S[0] + ' · ' + S[2];
        return { q: '「' + H(it[0]) + '」', sub: it[2], say: it[0], opts: SEAS, a: SEAS.indexOf(right), why: H(it[0]) + ' is at its best in ' + m + '月 (' + MONTHS[m - 1] + '), in ' + S[2] + '.' };
      });
    }
    if (!qs.length) return;
    C.quiz(el, qs, (ok, n) => {
      const r = rec(), key = kind === 'cook' ? 'cook:' + R.id : kind === 'label' ? 'label:' + F.labels[label].id : kind;
      r.best[key] = Math.max(r.best[key] || 0, Math.round(ok / n * 100)); keep(r);
      if (ok) C.pts(ok * 2, 'Kitchen: ' + (kind === 'cook' ? R.en : kind));
      C.say(ok === n ? '満点！すごいね！' : 'よくがんばったね！', ok === n ? 'Full marks! Brilliant!' : 'Nicely done!', ok === n ? 'proud' : 'encouraging');
    });
  }

  function onClick(e) {
    const b = e.target.closest('[data-a]'); if (!b || !root || !root.contains(b)) return;
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'reveal') { b.classList.remove('blur'); return; }
    if (a === 'say') { C.speak(v); return; }
    if (a === 'back') { unmount(); if (back) back(); return; }
    if (a === 'tab') return go(v);
    if (a === 'open') { R = F.recipes.find(x => x.id === v); step = -1; render(); C.say(R.jp + 'を作ろう！材料はこれだよ。', 'Let’s make ' + R.en + '! Here are the ingredients.', 'happy'); return; }
    if (a === 'list') { stopTimer(); R = null; step = -1; render(); return; }
    if (a === 'step') return toStep(+v);
    if (a === 'timer') { if (timer) { stopTimer(); render(); } else startTimer(); return; }
    if (a === 'label') { label = +v; render(); return; }
    if (a === 'month') { month = +v; render(); const row = F.shun.find(s => s[0] === month); if (row) C.speak(row[1].map(it => it[0]).join('、')); return; }
    if (a === 'item') { order.item = +v; if (order.extra >= 0 && M.extras[order.extra][0].indexOf('ご飯') >= 0 && !riceDish(M.items[order.item])) order.extra = -1; render(); return; }
    if (a === 'extra') { order.extra = order.extra === +v ? -1 : +v; render(); return; }
    if (a === 'order') {
      const it = M.items[order.item], ex = order.extra >= 0 ? M.extras[order.extra] : null, t = total(), name = it[0].replace(/[(（][^)）]*[)）]/g, '');
      C.speak(orderLine()[0]);
      setTimeout(() => C.say(name + (ex ? '、' + ex[0] : '') + 'ですね。かしこまりました！' + t + '円になります。', cap(ex ? it[2] + ', ' + ex[2] : it[2]) + '. Certainly! That comes to ' + t + ' yen.', 'happy'), 900);
    }
  }

  window.KFood = { door, mount, unmount, TABS, data: F };
})();
