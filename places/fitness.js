/* 言花 Kotohana · ジム (the gym platform)
   Training plans with Japanese cues, a workout player, a food, water and weight log with Japanese food names and
   nutrition-label words, a weight trend with an adaptive calorie check-in, and a vocabulary drill.
   Every number here is general guidance for healthy adults, not medical advice. */
(() => {
  'use strict';
  const H = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const r1 = x => Math.round(x * 10) / 10, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const uniq = a => Array.from(new Set(a));
  const ymd = d => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
  const between = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const WD = ['日', '月', '火', '水', '木', '金', '土'], WDE = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const jdate = s => { const d = new Date(s + 'T12:00:00'); return (d.getMonth() + 1) + '月' + d.getDate() + '日（' + WD[d.getDay()] + '）'; };
  const fmt = n => Math.round(n).toLocaleString('en');

  /* ---------- numbers read aloud, with the sound changes counters bring ---------- */
  function jpNum(n) {
    n = Math.round(n); if (n === 0) return 'ゼロ';
    const D = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];
    let s = ''; const man = Math.floor(n / 10000); n %= 10000;
    if (man) s += (man === 1 ? 'いち' : jpNum(man)) + 'まん';
    const sen = Math.floor(n / 1000); n %= 1000;
    if (sen) s += ({ 1: 'せん', 3: 'さんぜん', 8: 'はっせん' })[sen] || D[sen] + 'せん';
    const hy = Math.floor(n / 100); n %= 100;
    if (hy) s += ({ 1: 'ひゃく', 3: 'さんびゃく', 6: 'ろっぴゃく', 8: 'はっぴゃく' })[hy] || D[hy] + 'ひゃく';
    const ju = Math.floor(n / 10); n %= 10;
    if (ju) s += (ju === 1 ? '' : D[ju]) + 'じゅう';
    if (n) s += D[n];
    return s;
  }
  function countJa(n, c) {
    let r = jpNum(n), sok = false;
    const d = n % 10, t = n % 100;
    if (/^(回|個|セット|分|歩|杯|本)$/.test(c)) {
      if (d === 1 || (d === 6 && c !== 'セット') || d === 8) { r = r.replace(/(いち|ろく|はち)$/, m => ({ いち: 'いっ', ろく: 'ろっ', はち: 'はっ' })[m]); sok = /っ$/.test(r); }
      else if (d === 0 && t !== 0) { r = r.replace(/じゅう$/, 'じゅっ'); sok = true; }
      else if (d === 0 && t === 0 && /ひゃく$/.test(r)) { r = r.replace(/ひゃく$/, 'ひゃっ'); sok = true; }
    }
    const nasal = /ん$/.test(r);
    switch (c) {
      case '回': return r + 'かい';
      case '個': return r + 'こ';
      case 'セット': return r + 'セット';
      case '秒': return r + 'びょう';
      case 'キロ': return r + 'キロ';
      case '分': return r + (sok || /(さん|よん)$/.test(r) ? 'ぷん' : 'ふん');
      case '歩': return r + (sok || (nasal && !/よん$/.test(r)) ? 'ぽ' : 'ほ');
      case '杯': return r + (sok ? 'ぱい' : nasal && !/よん$/.test(r) ? 'ばい' : 'はい');
      case '本': return r + (sok ? 'ぽん' : nasal && !/よん$/.test(r) ? 'ぼん' : 'ほん');
      default: return r + c;
    }
  }

  /* ---------- muscles, cues, exercises ---------- */
  const MUS = {
    quads: ['大腿四頭筋', 'だいたいしとうきん', 'thighs (quads)'], glutes: ['大臀筋', 'だいでんきん', 'glutes'], hams: ['ハムストリングス', 'ハムストリングス', 'hamstrings'],
    calves: ['下腿三頭筋', 'かたいさんとうきん', 'calves'], chest: ['大胸筋', 'だいきょうきん', 'chest'], lats: ['広背筋', 'こうはいきん', 'lats (side of the back)'],
    upback: ['僧帽筋・菱形筋', 'そうぼうきん・りょうけいきん', 'upper back'], delts: ['三角筋', 'さんかくきん', 'shoulders (delts)'], biceps: ['上腕二頭筋', 'じょうわんにとうきん', 'biceps'],
    triceps: ['上腕三頭筋', 'じょうわんさんとうきん', 'triceps'], abs: ['腹直筋', 'ふくちょくきん', 'abs'], obliques: ['腹斜筋', 'ふくしゃきん', 'obliques'],
    core: ['体幹', 'たいかん', 'core'], erectors: ['脊柱起立筋', 'せきちゅうきりつきん', 'lower-back muscles'], heart: ['心肺', 'しんぱい', 'heart and lungs']
  };
  const CUE = {
    feet: ['足を肩幅に開いて', 'あしを かたはばに ひらいて', 'Feet shoulder-width apart', '〜て'],
    chest: ['胸を張って', 'むねを はって', 'Chest up', '〜て'],
    knees: ['膝はつま先と同じ向きに', 'ひざは つまさきと おなじ むきに', 'Knees point the same way as your toes', ''],
    hips: ['お尻を後ろに引いて', 'おしりを うしろに ひいて', 'Push your hips back', '〜て'],
    slow: ['ゆっくり下ろして', 'ゆっくり おろして', 'Lower it slowly', '〜て'],
    back: ['背中をまっすぐに', 'せなかを まっすぐに', 'Keep your back straight', ''],
    breath: ['呼吸を止めないで', 'こきゅうを とめないで', 'Don’t hold your breath', '〜ないで'],
    line: ['体を一直線に', 'からだを いっちょくせんに', 'Body in one straight line', ''],
    chestdown: ['胸を床に近づけて', 'むねを ゆかに ちかづけて', 'Bring your chest toward the floor', '〜て'],
    exhale: ['息を吐きながら押して', 'いきを はきながら おして', 'Breathe out as you push', '〜ながら'],
    hipsup: ['お尻を高く上げて', 'おしりを たかく あげて', 'Lift your hips high', '〜て'],
    elbowsback: ['肘を後ろに曲げて', 'ひじを うしろに まげて', 'Bend your elbows straight back', '〜て'],
    elbowsin: ['肘を開かないで', 'ひじを ひらかないで', 'Don’t let your elbows flare out', '〜ないで'],
    elbows: ['肘を体の横に固定して', 'ひじを からだの よこに こていして', 'Keep your elbows pinned at your sides', '〜て'],
    shoulders: ['肩をすくめないで', 'かたを すくめないで', 'Don’t shrug your shoulders', '〜ないで'],
    blades: ['肩甲骨を寄せて', 'けんこうこつを よせて', 'Squeeze your shoulder blades together', '〜て'],
    pull: ['肘を後ろに引いて', 'ひじを うしろに ひいて', 'Drive your elbows back', '〜て'],
    neck: ['首の力を抜いて', 'くびの ちからを ぬいて', 'Relax your neck', '〜て'],
    heels: ['かかとで床を押して', 'かかとで ゆかを おして', 'Push the floor away through your heels', '〜て'],
    squeeze: ['お尻をしめて', 'おしりを しめて', 'Squeeze your glutes', '〜て'],
    lowback: ['腰を反らさないで', 'こしを そらさないで', 'Don’t arch your lower back', '〜ないで'],
    upright: ['上半身はまっすぐ', 'じょうはんしんは まっすぐ', 'Upper body stays upright', ''],
    kneedown: ['後ろの膝を床に近づけて', 'うしろの ひざを ゆかに ちかづけて', 'Lower your back knee toward the floor', '〜て'],
    full: ['しっかり伸ばして', 'しっかり のばして', 'Stretch all the way', '〜て'],
    brace: ['お腹に力を入れて', 'おなかに ちからを いれて', 'Brace your stomach', '〜て'],
    floor: ['腰を床につけたまま', 'こしを ゆかに つけたまま', 'Keep your lower back on the floor', '〜たまま'],
    floorback: ['背中をシートにつけたまま', 'せなかを シートに つけたまま', 'Keep your back on the seat', '〜たまま'],
    land: ['静かに着地して', 'しずかに ちゃくちして', 'Land softly', '〜て'],
    pace: ['会話できるくらいのペースで', 'かいわ できる くらいの ペースで', 'At a pace where you can still talk', ''],
    closelegs: ['ダンベルは脚に沿って', 'ダンベルは あしに そって', 'Keep the dumbbells close to your legs', ''],
    bar: ['バーは脚に沿って', 'バーは あしに そって', 'Keep the bar close to your legs', ''],
    control: ['反動を使わないで', 'はんどうを つかわないで', 'No swinging: don’t use momentum', '〜ないで']
  };
  const GRAM = { '〜て': 'te-form: a friendly “do …”', '〜ないで': '“don’t …”', '〜ながら': '“while …ing”', '〜たまま': '“keeping … as it is”' };
  const X = (id, jp, kana, en, pat, eq, mus, met, t, lim, cues, how) => ({ id, jp, kana, en, pat, eq, mus: mus.split(' '), met, t, lim: lim ? lim.split(' ') : [], cues: cues.split(' '), how: how || '' });
  const EX = [
    X('radio', 'ラジオ体操第一', 'ラジオたいそう だいいち', 'Radio Taisō No. 1 (warm-up)', 'warm', 'bw', 'heart', 4, 't', '', 'breath', 'Japan’s 3-minute morning exercise. Follow it along to the radio or a video, or march in place, circle your arms and shoulders and do ten slow squats.'),
    X('squat', 'スクワット', 'スクワット', 'Bodyweight squat', 'squat', 'bw', 'quads glutes', 5, 'r', 'knee', 'feet chest knees hips'),
    X('chairsquat', '椅子スクワット', 'いすスクワット', 'Chair squat (sit back to a chair)', 'squat', 'bw', 'quads glutes', 3.5, 'r', '', 'chest hips slow', 'Touch the chair lightly, then stand. Gentle on the knees.'),
    X('wallsit', '空気椅子', 'くうきいす', 'Wall sit (an “air chair”)', 'quads', 'bw', 'quads', 4, 't', 'knee', 'back breath'),
    X('pushup', '腕立て伏せ', 'うでたてふせ', 'Push-up', 'hpush', 'bw', 'chest triceps delts', 3.8, 'r', 'wrist shoulder', 'line chestdown exhale'),
    X('inclinepush', '台を使った腕立て伏せ', 'だいを つかった うでたてふせ', 'Incline push-up (hands on a table or bench)', 'hpush', 'bw', 'chest triceps', 3.5, 'r', 'wrist', 'line slow exhale'),
    X('kneepush', '膝つき腕立て伏せ', 'ひざつき うでたてふせ', 'Knee push-up', 'hpush', 'bw', 'chest triceps', 3.5, 'r', 'wrist', 'line chestdown'),
    X('pike', 'パイクプッシュアップ', 'パイクプッシュアップ', 'Pike push-up', 'vpush', 'bw', 'delts triceps', 4, 'r', 'shoulder wrist', 'hipsup slow exhale'),
    X('chairdip', '椅子ディップス', 'いすディップス', 'Chair dips', 'arms_t', 'bw', 'triceps', 4, 'r', 'shoulder', 'elbowsback shoulders slow'),
    X('tablerow', '斜め懸垂', 'ななめけんすい', 'Inverted row (under a sturdy table or a low bar)', 'hpull', 'bw', 'lats upback biceps', 4, 'r', '', 'line blades pull', 'Only under something that cannot tip: a solid table or a low bar.'),
    X('ytw', 'うつ伏せYTWレイズ', 'うつぶせ ワイ・ティー・ダブリュー レイズ', 'Prone Y-T-W raises', 'hpull', 'bw', 'upback delts', 3, 'r', '', 'blades shoulders slow', 'Lie face down and lift your arms in a Y, then a T, then a W. One of each is one rep.'),
    X('superman', 'スーパーマン', 'スーパーマン', 'Superman hold', 'hinge', 'bw', 'erectors glutes', 3, 't', 'back', 'neck breath'),
    X('bridge', 'ヒップリフト', 'ヒップリフト', 'Glute bridge', 'glute', 'bw', 'glutes hams', 3.5, 'r', '', 'heels squeeze lowback'),
    X('slbridge', '片脚ヒップリフト', 'かたあし ヒップリフト', 'Single-leg glute bridge', 'hinge', 'bw', 'glutes hams', 4, 'r', '', 'heels squeeze lowback', 'All reps on one leg, then the other.'),
    X('revlunge', 'リバースランジ', 'リバースランジ', 'Reverse lunge', 'lunge', 'bw', 'quads glutes', 4, 'r', 'knee', 'upright kneedown knees', 'Alternate legs; one on each side is one rep.'),
    X('bss', 'ブルガリアンスクワット', 'ブルガリアンスクワット', 'Bulgarian split squat (back foot on a chair)', 'lunge', 'bw', 'quads glutes', 5, 'r', 'knee', 'upright kneedown knees', 'All reps on one leg, then the other.'),
    X('stepup', 'ステップアップ', 'ステップアップ', 'Step-up (a stair or a sturdy step)', 'lunge', 'bw', 'quads glutes', 5, 'r', 'knee', 'upright heels'),
    X('calf', 'カーフレイズ', 'カーフレイズ', 'Calf raise', 'calf', 'bw', 'calves', 3, 'r', '', 'full slow'),
    X('plank', 'プランク', 'プランク', 'Plank', 'core', 'bw', 'core abs', 3, 't', '', 'brace line breath'),
    X('sideplank', 'サイドプランク', 'サイドプランク', 'Side plank', 'core', 'bw', 'obliques core', 3, 't', 'shoulder', 'line brace breath', 'Half the time on each side.'),
    X('deadbug', 'デッドバグ', 'デッドバグ', 'Dead bug', 'core', 'bw', 'abs core', 3, 'r', '', 'floor slow breath', 'One on each side is one rep.'),
    X('birddog', 'バードドッグ', 'バードドッグ', 'Bird dog', 'core', 'bw', 'core erectors', 3, 'r', '', 'back slow breath', 'One on each side is one rep.'),
    X('crunch', 'クランチ', 'クランチ', 'Crunch', 'core', 'bw', 'abs', 3, 'r', '', 'neck exhale slow'),
    X('jacks', 'ジャンピングジャック', 'ジャンピングジャック', 'Jumping jacks', 'cond', 'bw', 'heart', 7, 't', 'knee', 'land breath'),
    X('stepjacks', 'ステップジャック', 'ステップジャック', 'Step jacks (low impact)', 'cond', 'bw', 'heart', 4, 't', '', 'breath pace'),
    X('climber', 'マウンテンクライマー', 'マウンテンクライマー', 'Mountain climbers', 'cond', 'bw', 'heart core', 8, 't', 'wrist', 'line brace breath'),
    X('highknee', 'もも上げ', 'ももあげ', 'High knees', 'cond', 'bw', 'heart', 8, 't', 'knee', 'land breath'),
    X('burpee', 'バーピー', 'バーピー', 'Burpee', 'cond', 'bw', 'heart', 8, 'r', 'knee wrist', 'land line breath'),
    X('goblet', 'ゴブレットスクワット', 'ゴブレットスクワット', 'Goblet squat (one dumbbell held at the chest)', 'squat', 'db', 'quads glutes', 5, 'r', 'knee', 'feet chest knees hips'),
    X('dbrdl', 'ダンベル・ルーマニアンデッドリフト', 'ダンベル・ルーマニアン デッドリフト', 'Dumbbell Romanian deadlift', 'hinge', 'db', 'hams glutes erectors', 5, 'r', 'back', 'back hips closelegs'),
    X('dbrow', 'ワンハンドダンベルロウ', 'ワンハンド ダンベルロウ', 'One-arm dumbbell row', 'hpull', 'db', 'lats upback biceps', 4.5, 'r', '', 'back pull shoulders', 'All reps on one arm, then the other.'),
    X('dbpress', 'ダンベルベンチプレス', 'ダンベル ベンチプレス', 'Dumbbell bench press (or floor press)', 'hpush', 'db', 'chest triceps delts', 5, 'r', 'shoulder', 'blades slow exhale'),
    X('dbohp', 'ダンベルショルダープレス', 'ダンベル ショルダープレス', 'Dumbbell shoulder press', 'vpush', 'db', 'delts triceps', 4.5, 'r', 'shoulder', 'brace lowback exhale'),
    X('lateral', 'サイドレイズ', 'サイドレイズ', 'Lateral raise', 'delt', 'db', 'delts', 3.5, 'r', 'shoulder', 'shoulders control slow'),
    X('curl', 'ダンベルカール', 'ダンベルカール', 'Dumbbell curl', 'arms_b', 'db', 'biceps', 3.5, 'r', '', 'elbows control slow'),
    X('french', 'フレンチプレス', 'フレンチプレス', 'Overhead triceps extension', 'arms_t', 'db', 'triceps', 3.5, 'r', 'shoulder', 'elbowsin slow full'),
    X('dblunge', 'ダンベルランジ', 'ダンベルランジ', 'Dumbbell lunge', 'lunge', 'db', 'quads glutes', 5, 'r', 'knee', 'upright kneedown knees'),
    X('dbthrust', 'ダンベルヒップスラスト', 'ダンベル ヒップスラスト', 'Dumbbell hip thrust (shoulders on a bench or sofa)', 'glute', 'db', 'glutes hams', 4, 'r', '', 'heels squeeze lowback'),
    X('carry', 'ファーマーズウォーク', 'ファーマーズウォーク', 'Farmer’s carry', 'carry', 'db', 'core upback', 5, 't', '', 'upright shoulders breath'),
    X('bbsquat', 'バーベルスクワット', 'バーベル スクワット', 'Barbell back squat', 'squat', 'gym', 'quads glutes erectors', 6, 'r', 'knee back', 'brace chest knees hips', 'Set the safety bars in the rack.'),
    X('legpress', 'レッグプレス', 'レッグプレス', 'Leg press', 'squat', 'gym', 'quads glutes', 5, 'r', 'knee', 'floorback knees slow'),
    X('deadlift', 'デッドリフト', 'デッドリフト', 'Deadlift', 'hinge', 'gym', 'hams glutes erectors', 6, 'r', 'back', 'back bar brace'),
    X('legcurl', 'レッグカール', 'レッグカール', 'Leg curl (machine)', 'hams', 'gym', 'hams', 3.5, 'r', '', 'control slow'),
    X('legext', 'レッグエクステンション', 'レッグエクステンション', 'Leg extension (machine)', 'quads', 'gym', 'quads', 3.5, 'r', 'knee', 'control slow'),
    X('bench', 'ベンチプレス', 'ベンチプレス', 'Barbell bench press', 'hpush', 'gym', 'chest triceps delts', 6, 'r', 'shoulder', 'blades slow exhale', 'Use a spotter or the safety bars.'),
    X('inclinedb', 'インクラインダンベルプレス', 'インクライン ダンベルプレス', 'Incline dumbbell press', 'hpush', 'gym', 'chest delts triceps', 5, 'r', 'shoulder', 'blades slow exhale'),
    X('ohp', 'オーバーヘッドプレス', 'オーバーヘッドプレス', 'Barbell overhead press', 'vpush', 'gym', 'delts triceps', 5, 'r', 'shoulder back', 'brace lowback exhale'),
    X('pulldown', 'ラットプルダウン', 'ラットプルダウン', 'Lat pulldown', 'vpull', 'gym', 'lats biceps', 4.5, 'r', '', 'chest pull shoulders'),
    X('pullup', '懸垂', 'けんすい', 'Pull-up (or assisted pull-up)', 'vpull', 'gym', 'lats biceps', 6, 'r', 'shoulder', 'pull shoulders control'),
    X('cablerow', 'シーテッドロウ', 'シーテッドロウ', 'Seated cable row', 'hpull', 'gym', 'lats upback', 4.5, 'r', '', 'back blades pull'),
    X('facepull', 'フェイスプル', 'フェイスプル', 'Face pull (cable)', 'delt', 'gym', 'upback delts', 3.5, 'r', '', 'blades shoulders control'),
    X('hipthrust', 'ヒップスラスト', 'ヒップスラスト', 'Barbell hip thrust', 'glute', 'gym', 'glutes hams', 5, 'r', '', 'heels squeeze lowback'),
    X('stretch', 'ストレッチ', 'ストレッチ', 'Cool-down stretches', 'cool', 'bw', 'core', 2.3, 't', '', 'breath full', 'Hamstrings, chest, hips and calves: about 30 seconds each, breathing slowly, no bouncing.')
  ];
  const BYID = Object.fromEntries(EX.map(e => [e.id, e]));
  const PICK = {
    squat: { gym: ['bbsquat', 'legpress'], db: ['goblet'], bw: ['squat', 'chairsquat'] },
    hinge: { gym: ['deadlift'], db: ['dbrdl'], bw: ['slbridge', 'superman'] },
    hpush: { gym: ['bench', 'inclinedb'], db: ['dbpress'], bw: ['pushup', 'inclinepush', 'kneepush'] },
    hpull: { gym: ['cablerow'], db: ['dbrow'], bw: ['tablerow', 'ytw'] },
    vpush: { gym: ['ohp'], db: ['dbohp'], bw: ['pike', 'inclinepush'] },
    vpull: { gym: ['pulldown', 'pullup'], db: ['dbrow'], bw: ['ytw', 'tablerow'] },
    lunge: { gym: [], db: ['dblunge'], bw: ['revlunge', 'bss', 'stepup'] },
    glute: { gym: ['hipthrust'], db: ['dbthrust'], bw: ['bridge', 'slbridge'] },
    hams: { gym: ['legcurl'], db: ['dbrdl'], bw: ['slbridge', 'bridge'] },
    quads: { gym: ['legext'], db: ['goblet'], bw: ['wallsit', 'chairsquat'] },
    core: { all: ['plank', 'deadbug', 'birddog', 'sideplank', 'crunch'] },
    delt: { gym: ['facepull'], db: ['lateral'], bw: ['ytw'] },
    arms_b: { gym: [], db: ['curl'], bw: ['tablerow'] },
    arms_t: { gym: [], db: ['french'], bw: ['chairdip', 'kneepush'] },
    calf: { all: ['calf'] },
    cond: { all: ['climber', 'jacks', 'highknee', 'burpee', 'stepjacks'] },
    carry: { gym: [], db: ['carry'], bw: ['plank'] }
  };
  const TPL = {
    FA: ['squat', 'hpush', 'hpull', 'hinge', 'core', 'delt', 'calf'], FB: ['hinge', 'vpush', 'vpull', 'lunge', 'core:1', 'arms_b', 'arms_t'],
    FC: ['squat:1', 'hpush:1', 'hpull:1', 'glute', 'cond', 'core:2'],
    UA: ['hpush', 'hpull', 'vpush', 'vpull', 'arms_b', 'arms_t', 'core'], UB: ['vpush', 'vpull:1', 'hpush:1', 'hpull:1', 'delt', 'core:1', 'arms_t'],
    LA: ['squat', 'hinge', 'lunge', 'calf', 'core', 'glute'], LB: ['hinge', 'squat:1', 'glute', 'hams', 'calf', 'core:1'],
    PU: ['hpush', 'vpush', 'hpush:1', 'delt', 'arms_t', 'core'], PL: ['vpull', 'hpull', 'vpull:1', 'arms_b', 'delt', 'core:1'], LG: ['squat', 'hinge', 'lunge', 'glute', 'calf', 'core:2']
  };
  const SPLIT = { 2: ['FA', 'FB'], 3: ['FA', 'FB', 'FC'], 4: ['UA', 'LA', 'UB', 'LB'], 5: ['UA', 'LA', 'PU', 'PL', 'LG'], 6: ['PU', 'PL', 'LG', 'PU', 'PL', 'LG'] };
  const WEEK = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 4, 5, 6], 6: [1, 2, 3, 4, 5, 6] };
  const NAMES = {
    FA: ['全身A', 'ぜんしん エー', 'Full body A'], FB: ['全身B', 'ぜんしん ビー', 'Full body B'], FC: ['全身C', 'ぜんしん シー', 'Full body C'],
    UA: ['上半身A', 'じょうはんしん エー', 'Upper body A'], UB: ['上半身B', 'じょうはんしん ビー', 'Upper body B'],
    LA: ['下半身A', 'かはんしん エー', 'Lower body A'], LB: ['下半身B', 'かはんしん ビー', 'Lower body B'],
    PU: ['押す日', 'おす ひ', 'Push day'], PL: ['引く日', 'ひく ひ', 'Pull day'], LG: ['脚の日', 'あしの ひ', 'Leg day']
  };

  /* ---------- foods: [id, name, reading, English, serving, grams, kcal, protein, fat, carbs, fibre, salt, kind] ---------- */
  const FOODS = [
    ['rice', 'ご飯', 'ごはん', 'Cooked white rice', '茶碗1杯（ちゃわん いっぱい）', 150, 234, 3.8, 0.5, 55.7, 2.3, 0, 'staple'],
    ['rice_l', 'ご飯（大盛り）', 'ごはん（おおもり）', 'Cooked rice, large bowl', '大盛り1杯（おおもり いっぱい）', 250, 390, 6.3, 0.8, 92.8, 3.8, 0, 'staple'],
    ['genmai', '玄米ご飯', 'げんまい ごはん', 'Brown rice', '茶碗1杯（ちゃわん いっぱい）', 150, 228, 4.2, 1.5, 53.4, 2.1, 0, 'staple'],
    ['bread', '食パン（6枚切り）', 'しょくパン（ろくまいぎり）', 'White bread, thick slice', '1枚（いちまい）', 60, 149, 5.3, 2.5, 27.8, 2.5, 0.7, 'staple'],
    ['oats', 'オートミール', 'オートミール', 'Oatmeal (dry)', '30グラム', 30, 105, 4.1, 1.7, 20.7, 2.8, 0, 'staple'],
    ['onigiri_s', 'おにぎり（鮭）', 'おにぎり（さけ）', 'Rice ball, salmon', '1個（いっこ）', 110, 175, 4.8, 1.4, 36.5, 0.5, 1.2, 'konbini'],
    ['onigiri_t', 'おにぎり（ツナマヨ）', 'おにぎり（ツナマヨ）', 'Rice ball, tuna mayo', '1個（いっこ）', 110, 230, 4.8, 8.5, 34, 0.5, 1.1, 'konbini'],
    ['onigiri_u', 'おにぎり（梅）', 'おにぎり（うめ）', 'Rice ball, pickled plum', '1個（いっこ）', 105, 170, 2.8, 0.4, 38, 0.5, 1.4, 'konbini'],
    ['saladchicken', 'サラダチキン', 'サラダチキン', 'Ready-to-eat chicken breast', '1パック（ひとパック）', 110, 120, 26, 1.5, 0.8, 0, 1.3, 'konbini'],
    ['sandwich', 'たまごサンド', 'たまごサンド', 'Egg sandwich', '1パック（ひとパック）', 130, 300, 11, 18, 25, 1.5, 1.6, 'konbini'],
    ['bento', '唐揚げ弁当', 'からあげ べんとう', 'Karaage bento', '1個（いっこ）', 450, 850, 30, 33, 105, 3, 3.5, 'konbini'],
    ['friedchicken', 'コンビニのフライドチキン', 'コンビニの フライドチキン', 'Convenience-store fried chicken', '1個（いっこ）', 80, 250, 13, 16, 13, 0.5, 1.4, 'konbini'],
    ['oden', 'おでん（大根・卵・こんにゃく）', 'おでん（だいこん・たまご・こんにゃく）', 'Oden: daikon, egg, konjac', '1セット', 300, 120, 8, 5, 10, 3, 2.5, 'konbini'],
    ['udon', 'かけうどん', 'かけうどん', 'Udon in broth', '1杯（いっぱい）', 450, 290, 8, 1, 60, 2, 5.4, 'eatout'],
    ['soba', 'かけそば', 'かけそば', 'Soba in broth', '1杯（いっぱい）', 450, 320, 11, 2, 62, 4, 4.8, 'eatout'],
    ['ramen', 'しょうゆラーメン', 'しょうゆ ラーメン', 'Shoyu ramen', '1杯（いっぱい）', 600, 480, 20, 13, 68, 3, 6.3, 'eatout'],
    ['tonkotsu', 'とんこつラーメン', 'とんこつ ラーメン', 'Tonkotsu ramen', '1杯（いっぱい）', 650, 700, 25, 30, 75, 3, 7, 'eatout'],
    ['curry', 'カレーライス', 'カレーライス', 'Japanese curry rice', '1皿（ひとさら）', 450, 750, 17, 23, 115, 5, 3, 'eatout'],
    ['gyudon', '牛丼（並盛）', 'ぎゅうどん（なみもり）', 'Beef bowl, regular', '1杯（いっぱい）', 380, 650, 20, 24, 88, 3, 2.8, 'eatout'],
    ['oyakodon', '親子丼', 'おやこどん', 'Chicken and egg rice bowl', '1杯（いっぱい）', 450, 700, 30, 18, 100, 2, 3.5, 'eatout'],
    ['katsudon', 'カツ丼', 'カツどん', 'Pork cutlet rice bowl', '1杯（いっぱい）', 500, 900, 35, 30, 115, 2, 4, 'eatout'],
    ['yakisoba', '焼きそば', 'やきそば', 'Fried noodles', '1皿（ひとさら）', 350, 550, 14, 22, 72, 4, 3.5, 'eatout'],
    ['okonomi', 'お好み焼き', 'おこのみやき', 'Okonomiyaki', '1枚（いちまい）', 350, 600, 20, 28, 65, 4, 3, 'eatout'],
    ['takoyaki', 'たこ焼き', 'たこやき', 'Takoyaki', '6個（ろっこ）', 150, 300, 10, 13, 35, 1.5, 1.6, 'eatout'],
    ['pasta', 'ミートソーススパゲッティ', 'ミートソース スパゲッティ', 'Spaghetti bolognese', '1皿（ひとさら）', 400, 600, 22, 18, 85, 5, 3, 'eatout'],
    ['burger', 'ハンバーガー', 'ハンバーガー', 'Hamburger', '1個（いっこ）', 105, 260, 13, 9.5, 30, 1.5, 1.4, 'eatout'],
    ['fries', 'フライドポテト（M）', 'フライドポテト（エム）', 'French fries, medium', '1個（いっこ）', 135, 410, 5, 21, 50, 4, 1, 'eatout'],
    ['pizza', 'ピザ', 'ピザ', 'Pizza', '1切れ（ひときれ）', 80, 200, 8, 9, 22, 1, 1, 'eatout'],
    ['sushi_m', 'にぎり寿司（まぐろ）', 'にぎりずし（まぐろ）', 'Tuna nigiri', '1貫（いっかん）', 35, 45, 4, 0.2, 7, 0.1, 0.2, 'eatout'],
    ['sushi_s', 'にぎり寿司（サーモン）', 'にぎりずし（サーモン）', 'Salmon nigiri', '1貫（いっかん）', 35, 60, 3, 2.5, 7, 0.1, 0.2, 'eatout'],
    ['yakitori', '焼き鳥（もも・塩）', 'やきとり（もも・しお）', 'Chicken skewer, salt', '1本（いっぽん）', 40, 80, 6.5, 5.5, 0.1, 0, 0.4, 'eatout'],
    ['chicken_b', '鶏むね肉（皮なし）', 'とりむねにく（かわなし）', 'Chicken breast, skinless', '100グラム', 100, 105, 23.3, 1.9, 0.1, 0, 0.1, 'main'],
    ['chicken_t', '鶏もも肉（皮つき）', 'とりももにく（かわつき）', 'Chicken thigh, skin on', '100グラム', 100, 190, 16.6, 14.2, 0, 0, 0.2, 'main'],
    ['pork', '豚ロース', 'ぶたロース', 'Pork loin', '100グラム', 100, 248, 19.3, 19.2, 0.2, 0, 0.1, 'main'],
    ['beef', '牛もも肉', 'ぎゅう ももにく', 'Lean beef', '100グラム', 100, 165, 21, 9, 0.4, 0, 0.1, 'main'],
    ['karaage', '唐揚げ', 'からあげ', 'Fried chicken (karaage)', '1個（いっこ）', 30, 80, 5, 5, 3, 0, 0.3, 'main'],
    ['tonkatsu', 'とんかつ', 'とんかつ', 'Pork cutlet', '1枚（いちまい）', 120, 450, 25, 33, 12, 0.5, 0.5, 'main'],
    ['salmon', '鮭の塩焼き', 'さけの しおやき', 'Grilled salted salmon', '1切れ（ひときれ）', 80, 130, 18, 5.5, 0.1, 0, 1.5, 'main'],
    ['saba', 'さばの塩焼き', 'さばの しおやき', 'Grilled salted mackerel', '1切れ（ひときれ）', 80, 210, 17, 15, 0.2, 0, 1.4, 'main'],
    ['sashimi', '刺身（まぐろ赤身）', 'さしみ（まぐろ あかみ）', 'Lean tuna sashimi', '5切れ（ごきれ）', 60, 69, 15.8, 0.8, 0.1, 0, 0.1, 'main'],
    ['nikujaga', '肉じゃが', 'にくじゃが', 'Meat and potato stew', '1皿（ひとさら）', 250, 270, 10, 9, 35, 3, 2.5, 'main'],
    ['egg', '卵', 'たまご', 'Egg', '1個（いっこ）', 50, 71, 6.1, 5.1, 0.2, 0, 0.2, 'main'],
    ['friedegg', '目玉焼き', 'めだまやき', 'Fried egg', '1個（いっこ）', 55, 100, 6.2, 8, 0.2, 0, 0.3, 'side'],
    ['tamagoyaki', '卵焼き', 'たまごやき', 'Rolled omelette', '1切れ（ひときれ）', 30, 50, 3, 3, 2, 0, 0.3, 'side'],
    ['natto', '納豆', 'なっとう', 'Natto (fermented soybeans)', '1パック（ひとパック）', 45, 90, 7.4, 4.5, 6, 3, 0.6, 'side'],
    ['tofu', '木綿豆腐', 'もめん どうふ', 'Firm tofu', '半丁（はんちょう）', 150, 110, 10.5, 7.4, 2.3, 0.6, 0, 'side'],
    ['hiyayakko', '冷ややっこ', 'ひややっこ', 'Chilled tofu with soy sauce', '1皿（ひとさら）', 100, 75, 7, 5, 2, 0.4, 0.5, 'side'],
    ['gyoza', '餃子', 'ぎょうざ', 'Gyoza dumpling', '1個（いっこ）', 25, 40, 1.7, 2, 3.6, 0.3, 0.2, 'side'],
    ['sausage', 'ウインナー', 'ウインナー', 'Sausages', '2本（にほん）', 40, 130, 4.6, 12, 1.2, 0, 0.8, 'side'],
    ['salad', 'サラダ（ドレッシング付き）', 'サラダ（ドレッシング つき）', 'Side salad with dressing', '1皿（ひとさら）', 115, 80, 1, 6, 5, 2, 0.5, 'side'],
    ['yasaiitame', '野菜炒め', 'やさい いため', 'Stir-fried vegetables', '1皿（ひとさら）', 250, 200, 6, 14, 12, 4, 2, 'side'],
    ['ohitashi', 'ほうれん草のおひたし', 'ほうれんそうの おひたし', 'Spinach ohitashi', '小鉢1つ（こばち ひとつ）', 70, 20, 2, 0.3, 3, 2, 0.5, 'side'],
    ['hijiki', 'ひじきの煮物', 'ひじきの にもの', 'Simmered hijiki seaweed', '小鉢1つ（こばち ひとつ）', 70, 70, 3, 3, 8, 3, 1, 'side'],
    ['kinpira', 'きんぴらごぼう', 'きんぴらごぼう', 'Braised burdock root', '小鉢1つ（こばち ひとつ）', 60, 90, 1.5, 4, 11, 2.5, 0.8, 'side'],
    ['edamame', '枝豆', 'えだまめ', 'Edamame', '1皿（ひとさら）', 100, 118, 11.5, 6.1, 8.9, 4.6, 0.5, 'side'],
    ['broccoli', 'ブロッコリー（ゆで）', 'ブロッコリー（ゆで）', 'Boiled broccoli', '小鉢1つ（こばち ひとつ）', 80, 25, 2.9, 0.3, 3.5, 3.4, 0, 'side'],
    ['tsukemono', '漬物（たくあん）', 'つけもの（たくあん）', 'Pickled daikon', '3切れ（さんきれ）', 20, 10, 0.2, 0, 2, 0.5, 0.8, 'side'],
    ['umeboshi', '梅干し', 'うめぼし', 'Pickled plum', '1個（いっこ）', 10, 3, 0.1, 0, 0.8, 0.3, 1.8, 'side'],
    ['miso', '味噌汁', 'みそしる', 'Miso soup', '1杯（いっぱい）', 180, 40, 3, 1.3, 4, 1, 1.5, 'soup'],
    ['banana', 'バナナ', 'バナナ', 'Banana', '1本（いっぽん）', 100, 93, 1.1, 0.2, 22.5, 1.1, 0, 'fruit'],
    ['apple', 'りんご', 'りんご', 'Apple', '半分（はんぶん）', 125, 66, 0.1, 0.2, 19.4, 1.8, 0, 'fruit'],
    ['mikan', 'みかん', 'みかん', 'Mandarin orange', '1個（いっこ）', 70, 34, 0.5, 0.1, 8.4, 0.7, 0, 'fruit'],
    ['strawberry', 'いちご', 'いちご', 'Strawberries', '5粒（ごつぶ）', 75, 23, 0.7, 0.1, 6.4, 1.1, 0, 'fruit'],
    ['avocado', 'アボカド', 'アボカド', 'Avocado', '半分（はんぶん）', 70, 125, 1.5, 12.3, 5.5, 3.9, 0, 'fruit'],
    ['yakiimo', '焼き芋', 'やきいも', 'Roasted sweet potato', '半分（はんぶん）', 100, 151, 1.4, 0.2, 39, 3.5, 0, 'snack'],
    ['almonds', 'アーモンド', 'アーモンド', 'Almonds', 'ひとつかみ', 25, 152, 4.9, 13, 5.2, 2.5, 0, 'snack'],
    ['proteinbar', 'プロテインバー', 'プロテインバー', 'Protein bar', '1本（いっぽん）', 45, 190, 15, 9, 15, 2, 0.3, 'snack'],
    ['melonpan', 'メロンパン', 'メロンパン', 'Melon bread', '1個（いっこ）', 100, 400, 7, 13, 60, 1.5, 0.5, 'snack'],
    ['chips', 'ポテトチップス', 'ポテトチップス', 'Potato chips', '1袋（ひとふくろ）', 60, 330, 2.8, 21, 33, 2.5, 0.6, 'snack'],
    ['choco', '板チョコ', 'いたチョコ', 'Milk chocolate', '半分（はんぶん）', 25, 138, 1.7, 8.5, 14, 1, 0, 'snack'],
    ['icecream', 'アイスクリーム', 'アイスクリーム', 'Ice cream', '1個（いっこ）', 110, 200, 3.5, 12, 21, 0, 0.1, 'snack'],
    ['yogurt', 'ヨーグルト（無糖）', 'ヨーグルト（むとう）', 'Plain yogurt, unsweetened', '100グラム', 100, 56, 3.6, 3, 4.9, 0, 0.1, 'dairy'],
    ['greek', 'ギリシャヨーグルト（脂肪ゼロ・加糖）', 'ギリシャヨーグルト（しぼう ゼロ・かとう）', 'Greek yogurt, fat-free, sweetened', '1個（いっこ）', 113, 92, 10.3, 0, 12.4, 0, 0.1, 'dairy'],
    ['cheese', 'スライスチーズ', 'スライスチーズ', 'Cheese slice', '1枚（いちまい）', 18, 56, 4.1, 4.7, 0.2, 0, 0.5, 'dairy'],
    ['milk', '牛乳', 'ぎゅうにゅう', 'Milk', 'コップ1杯（コップ いっぱい）', 206, 126, 6.8, 7.8, 9.9, 0, 0.2, 'dairy'],
    ['soymilk', '豆乳（無調整）', 'とうにゅう（むちょうせい）', 'Soy milk, unsweetened', 'コップ1杯（コップ いっぱい）', 206, 89, 7.4, 5.8, 6.4, 0.4, 0, 'drink'],
    ['protein', 'プロテイン（ホエイ）', 'プロテイン（ホエイ）', 'Whey protein shake, with water', '1杯（いっぱい）', 30, 115, 22, 1.5, 3, 0, 0.2, 'drink'],
    ['greentea', '緑茶', 'りょくちゃ', 'Green tea', '1杯（いっぱい）', 200, 4, 0.4, 0, 0.4, 0, 0, 'drink'],
    ['coffee', 'ブラックコーヒー', 'ブラック コーヒー', 'Black coffee', '1杯（いっぱい）', 200, 8, 0.4, 0, 1.4, 0, 0, 'drink'],
    ['latte', 'カフェラテ', 'カフェラテ', 'Café latte', '1杯（いっぱい）', 350, 180, 9, 9, 13, 0, 0.3, 'drink'],
    ['sports', 'スポーツドリンク', 'スポーツ ドリンク', 'Sports drink, 500 ml', '1本（いっぽん）', 500, 125, 0, 0, 31, 0, 0.6, 'drink'],
    ['cola', 'コーラ', 'コーラ', 'Cola, 500 ml', '1本（いっぽん）', 500, 225, 0, 0, 56, 0, 0, 'drink'],
    ['oj', 'オレンジジュース', 'オレンジ ジュース', 'Orange juice', 'コップ1杯（コップ いっぱい）', 200, 90, 1.4, 0.2, 21, 0.4, 0, 'drink'],
    ['beer', 'ビール', 'ビール', 'Beer, 350 ml can', '1缶（ひとかん）', 353, 138, 1.1, 0, 10.9, 0, 0, 'drink'],
    ['highball', 'ハイボール', 'ハイボール', 'Whisky highball, 350 ml can', '1缶（ひとかん）', 350, 170, 0, 0, 0, 0, 0, 'drink'],
    ['sake', '日本酒', 'にほんしゅ', 'Sake', '1合（いちごう）', 180, 193, 0.7, 0, 8.8, 0, 0, 'drink']
  ].map(([id, jp, kana, en, srv, g, kcal, p, f, c, fib, salt, cat]) => ({ id, jp, kana, en, srv, g, kcal, p, f, c, fib, salt, cat }));
  const FOODS_BY = Object.fromEntries(FOODS.map(f => [f.id, f]));
  const CATS = [['all', 'すべて', 'すべて', 'All'], ['staple', '主食', 'しゅしょく', 'Staples'], ['main', '主菜', 'しゅさい', 'Mains'], ['side', '副菜', 'ふくさい', 'Sides'], ['soup', '汁物', 'しるもの', 'Soup'], ['fruit', '果物', 'くだもの', 'Fruit'], ['dairy', '乳製品', 'にゅうせいひん', 'Dairy'], ['snack', '間食', 'かんしょく', 'Snacks'], ['drink', '飲み物', 'のみもの', 'Drinks'], ['konbini', 'コンビニ', 'コンビニ', 'Konbini'], ['eatout', '外食', 'がいしょく', 'Eating out'], ['mine', 'マイ食品', 'マイしょくひん', 'My foods']];
  const MEALS = [['b', '朝ごはん', 'あさごはん', 'Breakfast'], ['l', '昼ごはん', 'ひるごはん', 'Lunch'], ['d', '晩ごはん', 'ばんごはん', 'Dinner'], ['s', '間食', 'かんしょく', 'Snacks']];

  /* ---------- words ---------- */
  const WORDS = [
    ['頭', 'あたま', 'head', 'body'], ['首', 'くび', 'neck', 'body'], ['肩', 'かた', 'shoulder', 'body'], ['腕', 'うで', 'arm', 'body'], ['肘', 'ひじ', 'elbow', 'body'], ['手首', 'てくび', 'wrist', 'body'],
    ['胸', 'むね', 'chest', 'body'], ['背中', 'せなか', 'back', 'body'], ['肩甲骨', 'けんこうこつ', 'shoulder blade', 'body'], ['腰', 'こし', 'lower back; hips', 'body'], ['お腹', 'おなか', 'stomach', 'body'],
    ['お尻', 'おしり', 'bottom; glutes', 'body'], ['太もも', 'ふともも', 'thigh', 'body'], ['膝', 'ひざ', 'knee', 'body'], ['ふくらはぎ', 'ふくらはぎ', 'calf', 'body'], ['足首', 'あしくび', 'ankle', 'body'],
    ['かかと', 'かかと', 'heel', 'body'], ['つま先', 'つまさき', 'toes; tiptoe', 'body'],
    ['上げる', 'あげる', 'to raise', 'move'], ['下ろす', 'おろす', 'to lower', 'move'], ['曲げる', 'まげる', 'to bend', 'move'], ['伸ばす', 'のばす', 'to straighten; to stretch', 'move'],
    ['押す', 'おす', 'to push', 'move'], ['引く', 'ひく', 'to pull', 'move'], ['開く', 'ひらく', 'to open; to spread', 'move'], ['寄せる', 'よせる', 'to bring together', 'move'], ['吸う', 'すう', 'to breathe in', 'move'],
    ['吐く', 'はく', 'to breathe out', 'move'], ['止める', 'とめる', 'to stop; to hold', 'move'], ['保つ', 'たもつ', 'to keep; to maintain', 'move'], ['続ける', 'つづける', 'to keep going', 'move'], ['休む', 'やすむ', 'to rest', 'move'],
    ['筋トレ', 'きんトレ', 'strength training', 'gym'], ['筋肉', 'きんにく', 'muscle', 'gym'], ['筋肉痛', 'きんにくつう', 'muscle soreness', 'gym'], ['準備運動', 'じゅんびうんどう', 'warm-up', 'gym'],
    ['有酸素運動', 'ゆうさんそうんどう', 'cardio (aerobic exercise)', 'gym'], ['休憩', 'きゅうけい', 'rest; a break', 'gym'], ['重さ', 'おもさ', 'weight (the load)', 'gym'], ['重い', 'おもい', 'heavy', 'gym'],
    ['軽い', 'かるい', 'light', 'gym'], ['きつい', 'きつい', 'tough; hard', 'gym'], ['汗', 'あせ', 'sweat', 'gym'], ['余力', 'よりょく', 'reps left in reserve', 'gym'], ['休養日', 'きゅうようび', 'rest day', 'gym'], ['回数', 'かいすう', 'number of reps', 'gym'],
    ['1回', 'いっかい', 'one rep; once', 'count'], ['3回', 'さんかい', 'three reps', 'count'], ['6回', 'ろっかい', 'six reps', 'count'], ['10回', 'じゅっかい', 'ten reps', 'count'], ['1セット', 'いっセット', 'one set', 'count'],
    ['30秒', 'さんじゅうびょう', '30 seconds', 'count'], ['1分', 'いっぷん', 'one minute', 'count'], ['3分', 'さんぷん', 'three minutes', 'count'], ['10分', 'じゅっぷん', 'ten minutes', 'count'],
    ['1杯', 'いっぱい', 'one cup or bowl', 'count'], ['3杯', 'さんばい', 'three cups or bowls', 'count'], ['1本', 'いっぽん', 'one long thing (banana, bottle)', 'count'], ['3本', 'さんぼん', 'three long things', 'count'],
    ['1個', 'いっこ', 'one small thing (egg, rice ball)', 'count'], ['1枚', 'いちまい', 'one flat thing (bread slice)', 'count'], ['1切れ', 'ひときれ', 'one slice or fillet', 'count'], ['1皿', 'ひとさら', 'one plate', 'count'],
    ['3歩', 'さんぽ', 'three steps', 'count'], ['8000歩', 'はっせんぽ', '8,000 steps', 'count'], ['1万歩', 'いちまんぽ', '10,000 steps', 'count'],
    ['栄養成分表示', 'えいようせいぶんひょうじ', 'nutrition facts label', 'label'], ['エネルギー', 'エネルギー', 'energy (calories)', 'label'], ['たんぱく質', 'たんぱくしつ', 'protein', 'label'], ['脂質', 'ししつ', 'fat', 'label'],
    ['炭水化物', 'たんすいかぶつ', 'carbohydrate', 'label'], ['糖質', 'とうしつ', 'sugars (net carbs)', 'label'], ['食物繊維', 'しょくもつせんい', 'dietary fibre', 'label'], ['食塩相当量', 'しょくえんそうとうりょう', 'salt equivalent', 'label'],
    ['1食あたり', 'いっしょく あたり', 'per serving', 'label'], ['無糖', 'むとう', 'unsweetened', 'label'], ['大盛り', 'おおもり', 'large portion', 'label'], ['並盛', 'なみもり', 'regular portion', 'label'],
    ['体重', 'たいじゅう', 'body weight', 'health'], ['身長', 'しんちょう', 'height', 'health'], ['体脂肪率', 'たいしぼうりつ', 'body-fat percentage', 'health'], ['歩数', 'ほすう', 'step count', 'health'],
    ['睡眠', 'すいみん', 'sleep', 'health'], ['水分補給', 'すいぶんほきゅう', 'drinking enough water', 'health'], ['基礎代謝', 'きそたいしゃ', 'basal metabolism', 'health'], ['消費カロリー', 'しょうひ カロリー', 'calories burned', 'health'],
    ['摂取カロリー', 'せっしゅ カロリー', 'calories eaten', 'health'], ['腹八分目', 'はらはちぶんめ', 'eating until 80% full', 'health'], ['一汁三菜', 'いちじゅうさんさい', 'one soup and three dishes', 'health'], ['減量', 'げんりょう', 'losing weight', 'health'], ['増量', 'ぞうりょう', 'gaining weight', 'health']
  ];
  const WCATS = [['body', '体', 'からだ', 'Body'], ['move', '動き', 'うごき', 'Moves'], ['gym', 'ジム', 'ジム', 'Gym'], ['count', '数え方', 'かぞえかた', 'Counters'], ['food', '食べ物', 'たべもの', 'Food'], ['label', '栄養表示', 'えいようひょうじ', 'Labels'], ['health', '健康', 'けんこう', 'Health'], ['cue', '合図', 'あいず', 'Cues']];
  const PATTERNS = [
    ['〜て', 'Do … (a friendly command)', '胸を張って。', 'むねを はって。', 'Chest up.'],
    ['〜てください', 'Please do …', 'ゆっくり下ろしてください。', 'ゆっくり おろして ください。', 'Please lower it slowly.'],
    ['〜ないで', 'Don’t …', '呼吸を止めないで。', 'こきゅうを とめないで。', 'Don’t hold your breath.'],
    ['〜ながら', 'while …ing', '息を吐きながら押して。', 'いきを はきながら おして。', 'Push while breathing out.'],
    ['〜たまま', 'keeping … as it is', '腰を床につけたまま。', 'こしを ゆかに つけたまま。', 'Keep your lower back on the floor.'],
    ['〜ましょう', 'Let’s …', '休憩しましょう。', 'きゅうけい しましょう。', 'Let’s rest.'],
    ['あと〜回', '… more (reps)', 'あと3回！', 'あと さんかい！', 'Three more!'],
    ['〜たら', 'if / when …', '痛かったら止めてね。', 'いたかったら とめてね。', 'If it hurts, stop.']
  ];
  const TIPS = [
    ['腹八分目', 'はらはちぶんめ', 'Eat until you are about 80% full. Eating slowly gives your body time to notice it is full.'],
    ['一汁三菜', 'いちじゅうさんさい', 'One soup and three dishes: rice, miso soup, a protein main and two vegetable sides make a balanced meal.'],
    ['たんぱく質は毎食', 'たんぱくしつは まいしょく', 'Spread protein across your meals, about a palm-sized portion each time.'],
    ['野菜は1日350グラム', 'やさいは いちにち さんびゃくごじゅう グラム', 'Japan’s health target is 350 g of vegetables a day, about five small side dishes.'],
    ['睡眠は7〜9時間', 'すいみんは なな から くじかん', 'Sleep shapes hunger, mood and recovery as much as training does.'],
    ['継続は力なり', 'けいぞくは ちからなり', '“Persistence is power.” Showing up most weeks beats one perfect week followed by nothing.'],
    ['余力を残す', 'よりょくを のこす', 'Finish most sets with one to three reps still in the tank. You still get stronger, and your form stays clean.'],
    ['少しずつ重く', 'すこしずつ おもく', 'Progressive overload: add a rep or a little weight over the weeks.'],
    ['減塩', 'げんえん', 'Japanese meals can be salty: soy sauce, miso and pickles add up. Leaving some ramen soup in the bowl helps.'],
    ['水分補給', 'すいぶんほきゅう', 'Drink water through the day and sip it while you train, especially in summer.'],
    ['体重は傾向で見る', 'たいじゅうは けいこうで みる', 'Weight moves a kilo or more from day to day. Weigh at the same time each morning and watch the trend line.'],
    ['一日一万歩？', 'いちにち いちまんぽ', 'More steps help health, with most of the benefit by about 7,000 to 10,000 a day. Any increase counts.'],
    ['お酒はほどほどに', 'おさけは ほどほどに', 'Alcohol has about 7 kcal per gram and slows recovery. Enjoy it in moderation.'],
    ['筋肉痛', 'きんにくつう', 'Muscle soreness a day or two after training is normal at first. Sharp pain is not: stop and rest.']
  ];
  const LINES = {
    hello: [['ジムへようこそ！今日も一緒に体を動かしましょう。', 'Welcome to the gym! Let’s get moving together today.', 'welcome'], ['来てくれたのね！今日もがんばろう！', 'You came! Let’s do our best today!', 'excited']],
    restday: [['今日は休養日。軽く歩いたり、ストレッチしたりしましょう。', 'Today is a rest day. Let’s walk a little or stretch.', 'comfort']],
    start: [['じゃあ、準備運動から始めましょう。ラジオ体操、知ってる？', 'Let’s start with a warm-up. Do you know Radio Taisō?', 'encouraging']],
    set: [['いいね、その調子！', 'Nice, keep it up!', 'happy'], ['フォーム、きれいよ！', 'Your form looks great!', 'impressed'], ['よくできました！', 'Well done!', 'proud'], ['休憩しましょう。水を飲んでね。', 'Let’s rest. Have some water.', 'comfort']],
    last: [['ラスト1セット！がんばって！', 'Last set! You can do it!', 'encouraging']],
    done: [['お疲れさまでした！今日もよくがんばったね。', 'Great work! You really did your best today.', 'celebrate']],
    food: [['食べたものを記録しましょう。料理の名前も一緒に覚えられるわよ。', 'Let’s log what you ate. You’ll learn the names of the dishes too.', 'explain']],
    body: [['体重は毎日少し上下するの。大事なのは傾向よ。', 'Weight goes up and down a little every day. The trend is what matters.', 'explain']],
    setup: [['はじめまして！まず、あなたのことを少し教えてね。', 'Nice to meet you! First, tell me a little about yourself.', 'welcome']],
    saved: [['ありがとう！あなたに合ったメニューを作ったわ。', 'Thank you! I made a plan that suits you.', 'happy']]
  };
  const CQ = [
    ['1回', 'いっかい', ['いちかい', 'ひとかい', 'いっぱい'], ''], ['3回', 'さんかい', ['さんがい', 'みかい', 'さんこ'], '三階 (third floor) is さんがい: a classic mix-up.'],
    ['6回', 'ろっかい', ['ろくかい', 'むかい', 'ろっこ'], ''], ['10回', 'じゅっかい', ['とおかい', 'じゅうがい', 'じゅっぷん'], ''],
    ['1分', 'いっぷん', ['いちふん', 'ひとふん', 'いっぽん'], ''], ['3分', 'さんぷん', ['さんふん', 'みっぷん', 'さんぼん'], ''],
    ['10分', 'じゅっぷん', ['じゅうぶん', 'とおふん', 'じゅっぽん'], '十分 read じゅうぶん means “enough”!'], ['3杯', 'さんばい', ['さんはい', 'さんぱい', 'みはい'], ''],
    ['1本', 'いっぽん', ['いちほん', 'ひとほん', 'いっぽ'], ''], ['3本', 'さんぼん', ['さんほん', 'さんぽん', 'みほん'], ''], ['6個', 'ろっこ', ['ろくこ', 'むっこ', 'ろっかい'], ''],
    ['8000歩', 'はっせんぽ', ['はちせんほ', 'はっせんほ', 'はちせんぽ'], '']
  ];
  const ACT = [[1.2, 'ほとんど座っている', 'ほとんど すわっている', 'Mostly sitting'], [1.375, '少し動く', 'すこし うごく', 'Light: exercise 1–3 times a week'], [1.55, 'よく動く', 'よく うごく', 'Moderate: 3–5 times a week'], [1.725, 'とても活発', 'とても かっぱつ', 'Very active: 6–7 times a week'], [1.9, '体を使う仕事＋運動', 'からだを つかう しごと', 'Physical job and training']];
  const GOALS = [['lose', '減量', 'げんりょう', 'Lose fat'], ['general', '健康・体力', 'けんこう・たいりょく', 'Health and fitness'], ['muscle', '筋肉をつける', 'きんにくを つける', 'Build muscle'], ['strength', '力をつける', 'ちからを つける', 'Get stronger'], ['endure', '持久力', 'じきゅうりょく', 'Endurance']];
  const EXP = [['beg', '初心者', 'しょしんしゃ', 'Beginner (under 6 months)'], ['int', '中級者', 'ちゅうきゅうしゃ', 'Intermediate'], ['adv', '上級者', 'じょうきゅうしゃ', 'Advanced']];
  const EQ = [['bw', '器具なし', 'きぐ なし', 'No equipment (home)'], ['db', 'ダンベル', 'ダンベル', 'Dumbbells'], ['gym', 'ジム', 'ジム', 'Full gym']];
  const LIM = [['knee', '膝', 'ひざ', 'Knees'], ['back', '腰', 'こし', 'Lower back'], ['shoulder', '肩', 'かた', 'Shoulders'], ['wrist', '手首', 'てくび', 'Wrists']];
  const RATE = [[0.25, 'ゆっくり', 'Gentle'], [0.5, 'ふつう', 'Steady'], [0.75, 'しっかり', 'Faster'], [1, 'はやい', 'Fastest (the safe maximum)']];
  const DEF = { sex: 'f', age: 28, h: 165, w: 60, act: 1.375, goal: 'general', rate: 0.5, exp: 'beg', eq: 'bw', days: 3, mins: 30, lim: [], habit: false, steps: 8000, preg: false };

  /* ---------- saved state ---------- */
  const KEY = 'kotohana.fit';
  let F = (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } })() || {};
  F = Object.assign({ v: 1, prof: null, plan: null, adj: 0, logs: {}, hist: {}, custom: [], recent: [], done: {} }, F);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(F)); } catch (e) {} };
  const today = () => ymd();
  const peek = d => F.logs[d] || null;
  const dayLog = d => F.logs[d] || (F.logs[d] = { food: [], water: 0, veg: 0, steps: 0, sleep: 0, w: null, work: [] });
  const FOOD = id => FOODS_BY[id] || F.custom.find(c => c.id === id);

  /* ---------- energy, protein and the plan ---------- */
  function targets(p, raw) {
    p = p || DEF;
    const bmr = 10 * p.w + 6.25 * p.h - 5 * p.age + (p.sex === 'm' ? 5 : -161), tdee = bmr * p.act, bmi = p.w / Math.pow(p.h / 100, 2);
    const notes = []; let goal = p.goal;
    const noCut = p.age < 18 || bmi < 18.5 || p.preg;
    if (goal === 'lose' && noCut) { goal = 'general'; notes.push('No weight-loss target here: under 18, a BMI under 18.5 or pregnancy. The plan keeps you at maintenance and builds strength; a doctor can advise on weight.'); }
    let kcal = tdee;
    if (goal === 'lose') kcal = tdee - Math.min(p.rate / 100 * p.w * 7700 / 7, tdee * 0.25);
    else if (goal === 'muscle' && !p.preg) kcal = tdee + clamp(p.w * 2.75 * (p.exp === 'beg' ? 2 : 1), 150, 400);
    if (!raw) kcal += F.adj || 0;
    const floor = p.sex === 'm' ? 1500 : 1200;
    if (kcal < floor) { kcal = floor; notes.push('Your target is held at ' + floor + ' kcal, the usual lowest intake without a doctor’s supervision.'); }
    kcal = Math.round(kcal / 10) * 10;
    const refW = bmi > 30 ? 27.5 * Math.pow(p.h / 100, 2) : p.w;
    const prot = Math.round(refW * (goal === 'lose' ? 2.0 : 1.8));
    const fat = Math.round(Math.max(0.6 * refW, kcal * 0.27 / 9));
    const carb = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4));
    return { bmr: Math.round(bmr), tdee: Math.round(tdee), bmi: r1(bmi), kcal, p: prot, f: fat, c: carb, fib: Math.round(kcal / 1000 * 14), salt: p.sex === 'm' ? 7.5 : 6.5, cups: Math.max(6, Math.round(p.w * 30 / 200)), goal, notes };
  }
  const T = () => targets(F.prof);
  function scheme(ex, idx, p) {
    const g = p.goal, beg = p.exp === 'beg', main = idx === 0, compound = /^(squat|hinge|hpush|hpull|vpush|vpull|lunge|glute)$/.test(ex.pat);
    if (ex.t === 't') {
      if (ex.pat === 'cond') return { sets: g === 'endure' || g === 'lose' ? 3 : 2, time: 30, rest: 30 };
      if (ex.id === 'carry') return { sets: 3, time: 40, rest: 60 };
      return { sets: beg ? 2 : 3, time: beg ? 20 : 30, rest: 45 };
    }
    if (g === 'strength' && compound && idx < 2) return { sets: beg ? 3 : 4, reps: [4, 6], rest: 150 };
    if (g === 'endure') return { sets: beg ? 2 : 3, reps: [12, 20], rest: 45 };
    if (compound) return { sets: beg ? (main ? 3 : 2) : 3, reps: g === 'muscle' ? [6, 10] : [8, 12], rest: main ? 120 : 90 };
    return { sets: beg ? 2 : 3, reps: [10, 15], rest: 60 };
  }
  function pickEx(pat, alt, p, used) {
    const P = PICK[pat]; if (!P) return null;
    const list = P.all ? P.all : (p.eq === 'gym' ? (P.gym || []).concat(P.db || []) : p.eq === 'db' ? (P.db || []) : []).concat(P.bw || []);
    const ok = list.filter(id => BYID[id] && !used.has(id));
    const safe = ok.filter(id => !BYID[id].lim.some(l => (p.lim || []).includes(l)));
    if (!safe.length && SAFE_ALT[pat] && (p.lim || []).length) return pickEx(SAFE_ALT[pat], alt, p, used);
    const pool = safe.length ? safe : ok;
    return pool.length ? pool[Math.min(alt, pool.length - 1)] : null;
  }
  const SAFE_ALT = { lunge: 'glute', quads: 'glute', vpush: 'hpush', cond: 'core' };
  function makePlan(p) {
    const days = clamp(p.days, 2, 6), n = { 20: 4, 30: 5, 45: 6, 60: 7 }[p.mins] || 5;
    const ses = SPLIT[days].map(k => {
      const used = new Set(), items = [];
      for (const slot of TPL[k]) {
        if (items.length >= n) break;
        const [pat, a] = slot.split(':'), id = pickEx(pat, +(a || 0), p, used);
        if (!id) continue; used.add(id); items.push(Object.assign({ id }, scheme(BYID[id], items.length, p)));
      }
      return { key: k, name: NAMES[k], items };
    });
    return { made: ymd(), week: WEEK[days], ses, cardio: /^(lose|endure|general)$/.test(p.goal) };
  }
  const sesFor = d => { if (!F.plan) return -1; return F.plan.week.indexOf(new Date(d + 'T12:00:00').getDay()); };
  const lastOf = id => { const h = F.hist[id]; return h && h.length ? h[h.length - 1] : null; };
  function suggest(it) {
    const ex = BYID[it.id], last = lastOf(it.id);
    if (!last || ex.t === 't' || !it.reps || !last.sets.length) return null;
    const [lo, top] = it.reps, hit = last.sets.length >= it.sets && last.sets.every(s => s.r >= top), miss = last.sets.some(s => s.r < lo), w = last.sets[0].w || 0;
    if (ex.eq === 'bw') return hit ? { w: 0, jp: '前回は全部' + top + '回できたわね。今日は回数を増やすか、難しい種目にしてみよう。', en: 'Last time you hit ' + top + ' on every set. Add reps, or swap to a harder version.' } : null;
    if (hit && w) { const inc = ex.eq === 'gym' && /^(squat|hinge)$/.test(ex.pat) ? 5 : ex.eq === 'gym' ? 2.5 : 1; return { w: w + inc, jp: '前回は全部' + top + '回！今日は' + (w + inc) + 'キロに挑戦しよう。', en: 'You hit ' + top + ' on every set last time. Try ' + (w + inc) + ' kg today.' }; }
    if (miss && w) return { w, jp: '前回と同じ' + w + 'キロで、回数を増やしましょう。', en: 'Stay at ' + w + ' kg and add reps.' };
    return w ? { w, jp: '前回と同じ' + w + 'キロで、あと1回ずつ増やしてみよう。', en: 'Same ' + w + ' kg as last time; aim for one more rep per set.' } : null;
  }
  function totals(d) {
    const L = peek(d), o = { kcal: 0, p: 0, f: 0, c: 0, fib: 0, salt: 0, prot: 0 };
    if (!L) return o;
    for (const e of L.food) { const f = FOOD(e.id); if (!f) continue; const n = e.n; o.kcal += f.kcal * n; o.p += f.p * n; o.f += f.f * n; o.c += f.c * n; o.fib += (f.fib || 0) * n; o.salt += (f.salt || 0) * n; if (f.p * n >= 10) o.prot++; }
    for (const k in o) o[k] = k === 'salt' ? r1(o[k]) : Math.round(o[k]);
    return o;
  }
  function trend() {
    const ds = Object.keys(F.logs).filter(d => F.logs[d].w).sort(); let t = null, prev = null; const out = [];
    for (const d of ds) { const w = F.logs[d].w; if (t == null) t = w; else t += (1 - Math.pow(0.9, Math.max(1, between(prev, d)))) * (w - t); prev = d; out.push({ d, w, t }); }
    return out;
  }
  function weekRate(tr) {
    if (tr.length < 3) return null;
    const end = tr[tr.length - 1].d, win = tr.filter(p => between(p.d, end) <= 21);
    if (win.length < 3 || between(win[0].d, end) < 7) return null;
    const xs = win.map(p => between(win[0].d, p.d)), ys = win.map(p => p.t), n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
    let num = 0, den = 0; for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) * (xs[i] - mx); }
    return den ? num / den * 7 : null;
  }
  function adapt() {
    if (!F.prof) return null;
    const tr = trend(); if (tr.length < 8) return null;
    const end = tr[tr.length - 1].d, win = tr.filter(p => between(p.d, end) <= 20); if (win.length < 6) return null;
    const span = between(win[0].d, end); if (span < 14) return null;
    const kc = []; for (let i = 0; i <= span; i++) { const k = totals(addDays(win[0].d, i)).kcal; if (k > 500) kc.push(k); }
    if (kc.length < 10) return null;
    const avgIn = kc.reduce((a, b) => a + b) / kc.length, dT = win[win.length - 1].t - win[0].t, est = avgIn - dT * 7700 / span;
    const base = targets(F.prof, true), want = est + (base.kcal - base.tdee), cur = T().kcal;
    const sug = Math.max(F.prof.sex === 'm' ? 1500 : 1200, Math.round(clamp(want, cur - 150, cur + 150) / 10) * 10);
    return { est: Math.round(est), avgIn: Math.round(avgIn), rate: r1(dT / span * 7), sug, cur, diff: sug - cur };
  }

  /* ---------- a tiny beep for timers ---------- */
  let AC = null;
  function beep(f) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.frequency.value = f || 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.3); } catch (e) {} }

  /* ---------- the view ---------- */
  let root = null, C = null, tab = 'today', P = null, fday = null, adding = null, cat = 'all', q = '', picked = null, serv = 1, wcat = 'body', draft = null, resetArm = false, tickT = 0;
  const say = k => { const l = pick(LINES[k]); if (C) C.say(l[0], l[1], l[2]); };
  const sp = jp => '<button class="sp" data-act="say" data-v="' + H(jp) + '" title="Listen">🔊</button>';
  const rb = (jp, kana) => H(jp) + (kana && kana !== jp ? '<span class="rd"> ' + H(kana) + '</span>' : '');
  const bar = (v, max, over) => '<div class="bar' + (over && v > max ? ' over' : '') + '"><i style="width:' + clamp(max ? v / max * 100 : 0, 0, 100).toFixed(1) + '%"></i></div>';
  const TABS = [['today', '今日', 'きょう', 'Today'], ['train', '筋トレ', 'きんトレ', 'Training'], ['food', '食事', 'しょくじ', 'Meals'], ['body', '体', 'からだ', 'Body'], ['words', '単語', 'たんご', 'Words'], ['setup', '設定', 'せってい', 'Setup']];
  const award = (kind, n, why) => { const d = today(); const o = F.done[d] || (F.done[d] = {}); if (o[kind]) return; o[kind] = 1; save(); if (C) C.pts(n, why); };

  function mount(el, ctx) {
    C = ctx; P = null; adding = null; picked = null; draft = null;
    el.innerHTML = '<div class="kf"></div>'; root = el.firstChild;
    root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('input', onInput);
    if (!F.prof) { tab = 'setup'; render(); say('setup'); return; }
    if (!F.plan) { F.plan = makePlan(F.prof); save(); }
    tab = 'today'; render();
    const i = sesFor(today()), done = (peek(today()) || { work: [] }).work.length;
    if (i >= 0 && !done) C.say('今日は「' + F.plan.ses[i].name[0] + '」の日よ。準備ができたら始めましょう！', 'Today is “' + F.plan.ses[i].name[2] + '”. Let’s start when you’re ready!', 'encouraging');
    else if (i < 0) say('restday'); else say('hello');
  }
  function unmount() { stopTick(); root = null; P = null; }
  function render() {
    if (!root) return;
    if (P) return renderPlayer();
    root.innerHTML = '<div class="kf-tabs">' + TABS.map(([k, jp, kana, en]) => '<button data-tab="' + k + '" class="' + (k === tab ? 'on' : '') + '" title="' + kana + '">' + jp + '<small>' + en + '</small></button>').join('') + '</div>' + ({ today: vToday, train: vTrain, food: vFood, body: vBody, words: vWords, setup: vSetup })[tab]();
  }

  /* today */
  function vToday() {
    const d = today(), L = peek(d) || { work: [], water: 0, veg: 0, steps: 0, sleep: 0 }, i = sesFor(d), t = T(), x = totals(d), tip = TIPS[(new Date().getDate() + new Date().getMonth() * 7) % TIPS.length];
    let h = '<div class="kp-box"><h3>' + jdate(d) + '<small>' + WDE[new Date().getDay()] + '</small></h3>';
    if (L.work.length) h += '<p>✓ ' + L.work.map(w => H(w.name)).join('・') + ' · ' + L.work.reduce((a, w) => a + w.sets, 0) + ' sets done. お疲れさま！<span class="rd"> おつかれさま</span></p>';
    if (i >= 0) { const s = F.plan.ses[i]; h += '<p><b>' + rb(s.name[0], s.name[1]) + '</b> · ' + H(s.name[2]) + '</p><ol class="kf-mini">' + s.items.map(it => '<li>' + H(BYID[it.id].jp) + ' <span class="rd">' + H(BYID[it.id].en) + '</span></li>').join('') + '</ol><button class="primary" data-act="start" data-v="' + i + '">▶ 始める · Start</button>'; }
    else h += '<p><b>休養日</b><span class="rd"> きゅうようび</span> · Rest day. ' + (F.plan.cardio ? 'A brisk walk (早歩き, はやあるき) of 20–30 minutes or easy cardio suits today.' : 'Walk a little and stretch.') + '</p><button data-act="tab" data-v="train">別のメニューを選ぶ · Pick a session anyway</button>';
    h += '</div>';
    if (F.prof.habit) h += '<div class="kp-box"><h3>習慣<small>Habits today</small></h3><p>たんぱく質 <span class="rd">protein portions</span> <b>' + x.prot + '</b> / 3 · 野菜 <span class="rd">vegetable dishes</span> <b>' + (L.veg || 0) + '</b> / 5</p>' + bar(x.prot, 3) + '</div>';
    else h += '<div class="kp-box"><h3>食事<small>Meals · ' + fmt(x.kcal) + ' / ' + fmt(t.kcal) + ' kcal</small></h3>' + bar(x.kcal, t.kcal, 1) + '<div class="kf-g3">' + mac('たんぱく質', 'protein', x.p, t.p) + mac('脂質', 'fat', x.f, t.f) + mac('炭水化物', 'carbs', x.c, t.c) + '</div><button data-act="tab" data-v="food">記録する · Log food</button></div>';
    h += '<div class="kp-box"><h3>水<small>Water · ' + (L.water || 0) + ' / ' + t.cups + ' cups (コップ, 200 ml)</small></h3>' + cups(L.water || 0, t.cups) + '</div>';
    h += '<div class="kp-box kf-g2"><label>歩数 <span class="rd">ほすう · steps</span><input type="number" min="0" step="500" data-in="steps" value="' + (L.steps || '') + '" placeholder="' + F.prof.steps + '"></label><label>睡眠 <span class="rd">すいみん · sleep (hours)</span><input type="number" min="0" max="16" step="0.5" data-in="sleep" value="' + (L.sleep || '') + '" placeholder="7.5"></label></div>';
    const ad = adapt(); if (ad && Math.abs(ad.diff) >= 50) h += checkin(ad);
    h += '<div class="kp-box kf-tip"><h3>今日のひとこと<small>Today’s tip</small></h3><p><b>' + H(tip[0]) + '</b> ' + sp(tip[0]) + '<span class="rd"> ' + H(tip[1]) + '</span></p><p>' + H(tip[2]) + '</p></div>';
    return h;
  }
  const mac = (jp, en, v, tgt) => '<div><small>' + jp + ' · ' + en + '</small><b>' + v + '</b><small> / ' + tgt + ' g</small>' + bar(v, tgt) + '</div>';
  const cups = (n, max) => '<div class="kf-cups">' + Array.from({ length: Math.max(max, n) }, (_, k) => '<button data-act="water" data-v="' + (k + 1 === n ? k : k + 1) + '" class="' + (k < n ? 'on' : '') + '" title="' + (k + 1) + '杯"></button>').join('') + '</div>';
  function checkin(ad) {
    return '<div class="kp-box kf-check"><h3>言花のチェックイン<small>Kotohana’s check-in</small></h3><p>Over the last few weeks you ate about <b>' + fmt(ad.avgIn) + ' kcal</b> a day and your trend weight changed <b>' + (ad.rate > 0 ? '+' : '') + ad.rate + ' kg a week</b>. That puts your real maintenance near <b>' + fmt(ad.est) + ' kcal</b>.</p><p>Suggested target: <b>' + fmt(ad.sug) + ' kcal</b> (' + (ad.diff > 0 ? '+' : '') + ad.diff + '). Changes are kept to 150 kcal at a time.</p><button class="primary" data-act="accept" data-v="' + ad.diff + '">そうする · Use it</button></div>';
  }

  /* training */
  function vTrain() {
    const pl = F.plan; let h = '<div class="kp-box"><h3>今週のメニュー<small>This week</small></h3><table class="kf-t">';
    for (let k = 1; k <= 7; k++) { const dd = k % 7, i = pl.week.indexOf(dd); h += '<tr><th>' + WD[dd] + '<small> ' + WDE[dd] + '</small></th><td>' + (i >= 0 ? rb(pl.ses[i].name[0], pl.ses[i].name[1]) + ' <small>' + H(pl.ses[i].name[2]) + '</small> <button class="sm" data-act="start" data-v="' + i + '">▶</button>' : pl.cardio ? '有酸素 <span class="rd">ゆうさんそ</span> <small>cardio or a brisk walk, 20–30 min</small>' : '休養日 <span class="rd">きゅうようび</span> <small>rest</small>') + '</td></tr>'; }
    h += '</table><p class="fine">Plan: ' + H(GOALS.find(g => g[0] === F.prof.goal)[3]) + ' · ' + H(EQ.find(e => e[0] === F.prof.eq)[3]) + ' · ' + F.prof.days + ' days · about ' + F.prof.mins + ' min. Rest between sets is timed for you.</p></div>';
    const seen = new Set();
    pl.ses.forEach((s, i) => { if (seen.has(s.key)) return; seen.add(s.key);
      h += '<div class="kp-box"><h3>' + rb(s.name[0], s.name[1]) + '<small>' + H(s.name[2]) + '</small></h3>' + s.items.map(it => { const ex = BYID[it.id]; return '<div class="kf-ex"><div><b>' + H(ex.jp) + '</b> ' + sp(ex.jp) + '<div class="rd">' + H(ex.kana) + ' · ' + H(ex.en) + '</div></div><div class="kf-tg">' + target(it, ex, true) + '</div></div>'; }).join('') + '<button class="primary" data-act="start" data-v="' + i + '">▶ 始める · Start</button></div>'; });
    const hist = []; Object.keys(F.logs).sort().reverse().forEach(d => (F.logs[d].work || []).forEach(w => hist.push([d, w])));
    if (hist.length) h += '<div class="kp-box"><h3>記録<small>History</small></h3><table class="kf-t">' + hist.slice(0, 10).map(([d, w]) => '<tr><td>' + jdate(d) + '</td><td>' + H(w.name) + '</td><td>' + w.sets + ' sets</td><td>' + w.min + ' 分</td><td>' + (w.vol ? fmt(w.vol) + ' kg' : '') + '</td></tr>').join('') + '</table></div>';
    h += '<div class="kp-box"><button data-act="regen">メニューを作り直す · Rebuild the plan</button> <button data-act="tab" data-v="setup">設定 · Change setup</button></div>';
    return h;
  }
  function target(it, ex, short) {
    const s = it.sets + 'セット', sr = countJa(it.sets, 'セット');
    if (it.time) return s + ' × ' + it.time + '秒' + (short ? '' : '<span class="rd"> ' + sr + ' × ' + countJa(it.time, '秒') + '</span>');
    const [a, b] = it.reps; return s + ' × ' + a + '〜' + b + '回' + (short ? '' : '<span class="rd"> ' + sr + ' × ' + jpNum(a) + '〜' + countJa(b, '回') + '</span>');
  }

  /* food */
  function vFood() {
    const d = fday || today(), L = peek(d) || { food: [], water: 0, veg: 0 }, t = T(), x = totals(d);
    let h = '<div class="kf-dn"><button data-act="fday" data-v="-1">‹</button><b>' + jdate(d) + '</b><button data-act="fday" data-v="1"' + (d >= today() ? ' disabled' : '') + '>›</button></div>';
    if (!F.prof.habit) {
      const row = (jp, kana, en, v, tgt, u) => '<div class="kf-lr"><span>' + jp + '<span class="rd"> ' + (kana ? kana + ' · ' : '') + en + '</span></span><span><b>' + v + '</b> ' + u + ' <small>/ ' + tgt + '</small></span></div>';
      h += '<div class="kf-label"><div class="kf-lt">栄養成分表示 <span class="rd">えいようせいぶんひょうじ · nutrition for the day</span></div>' + row('エネルギー', '', 'energy', fmt(x.kcal), fmt(t.kcal), 'kcal') + row('たんぱく質', 'たんぱくしつ', 'protein', x.p, t.p, 'g') + row('脂質', 'ししつ', 'fat', x.f, t.f, 'g') + row('炭水化物', 'たんすいかぶつ', 'carbs', x.c, t.c, 'g') + row('食物繊維', 'しょくもつせんい', 'fibre', x.fib, t.fib, 'g') + row('食塩相当量', 'しょくえんそうとうりょう', 'salt', x.salt, t.salt, 'g') + bar(x.kcal, t.kcal, 1) + '</div>';
    } else h += '<div class="kp-box"><p>たんぱく質 <span class="rd">protein portions</span> <b>' + x.prot + '</b> / 3 · 野菜 <span class="rd">vegetable dishes</span> <b>' + (L.veg || 0) + '</b> / 5</p></div>';
    if (adding) h += addPanel();
    for (const [k, jp, kana, en] of MEALS) {
      const items = L.food.map((e, i) => [e, i]).filter(([e]) => e.meal === k);
      const kc = items.reduce((a, [e]) => { const f = FOOD(e.id); return a + (f ? f.kcal * e.n : 0); }, 0);
      h += '<div class="kp-box"><h3>' + rb(jp, kana) + '<small>' + en + (F.prof.habit ? '' : ' · ' + fmt(kc) + ' kcal') + '</small></h3>' + items.map(([e, i]) => { const f = FOOD(e.id); if (!f) return ''; return '<div class="kf-ex"><div><b>' + H(f.jp) + '</b> ' + sp(f.jp) + '<div class="rd">' + H(f.kana) + ' · ' + H(f.en) + '</div></div><div class="kf-tg">' + H(f.srv) + (e.n !== 1 ? ' ×' + e.n : '') + (F.prof.habit ? '' : '<br><b>' + fmt(f.kcal * e.n) + '</b> kcal') + ' <button class="sm" data-act="fdel" data-v="' + i + '" title="Remove">✕</button></div></div>'; }).join('') + '<button class="sm" data-act="fadd" data-v="' + k + '">＋ 追加 <small>add</small></button></div>';
    }
    h += '<div class="kp-box"><h3>水<small>Water · cups of 200 ml</small></h3>' + cups(L.water || 0, t.cups) + '<h3 style="margin-top:10px">野菜<small>Vegetable side dishes (小鉢, about 70 g)</small></h3><div class="kf-cups veg">' + [1, 2, 3, 4, 5].map(k => '<button data-act="veg" data-v="' + (k === (L.veg || 0) ? k - 1 : k) + '" class="' + (k <= (L.veg || 0) ? 'on' : '') + '"></button>').join('') + '</div><p class="fine">Japan’s health target is 350 g of vegetables a day, about five small dishes.</p></div>';
    return h;
  }
  function addPanel() {
    const ql = q.trim().toLowerCase(), meal = MEALS.find(m => m[0] === adding);
    const src = cat === 'mine' ? F.custom : FOODS.concat(F.custom);
    let list = src.filter(f => (cat === 'all' || cat === 'mine' || f.cat === cat) && (!ql || (f.jp + ' ' + f.kana + ' ' + f.en + ' ' + f.id).toLowerCase().includes(ql)));
    if (!ql && cat === 'all') { const rec = F.recent.map(FOOD).filter(Boolean); list = rec.concat(list.filter(f => !F.recent.includes(f.id))); }
    let h = '<div class="kp-box kf-add"><h3>' + rb(meal[1], meal[2]) + 'に追加<small>Add to ' + meal[3] + '</small><button class="sm" data-act="fclose" style="float:right">✕</button></h3><input type="text" data-in="fq" placeholder="検索 · search: ramen, 納豆, おにぎり…" value="' + H(q) + '"><div class="kf-chips">' + CATS.map(c => '<button class="' + (c[0] === cat ? 'on' : '') + '" data-act="fcat" data-v="' + c[0] + '" title="' + c[2] + '">' + c[1] + '<small> ' + c[3] + '</small></button>').join('') + '</div>';
    if (picked) { const f = FOOD(picked); h += '<div class="kf-pick"><b>' + H(f.jp) + '</b> ' + sp(f.jp) + '<div class="rd">' + H(f.kana) + ' · ' + H(f.en) + '</div><div>' + H(f.srv) + ' · ' + f.g + ' g · ' + f.kcal + ' kcal · P ' + f.p + ' / F ' + f.f + ' / C ' + f.c + '</div><div class="kf-chips">' + [0.5, 1, 1.5, 2, 3].map(n => '<button class="' + (n === serv ? 'on' : '') + '" data-act="fserv" data-v="' + n + '">×' + n + '</button>').join('') + '</div><button class="primary" data-act="fok">追加する · Add (' + fmt(f.kcal * serv) + ' kcal)</button></div>'; }
    h += '<div class="kf-list">' + list.slice(0, 40).map(f => '<button data-act="fpick" data-v="' + H(f.id) + '" class="' + (f.id === picked ? 'on' : '') + '"><b>' + H(f.jp) + '</b><span class="rd"> ' + H(f.kana) + '</span><small>' + H(f.en) + ' · ' + H(f.srv) + ' · ' + f.kcal + ' kcal</small></button>').join('') + (list.length ? '' : '<p class="fine">Nothing found. Add it as your own food below.</p>') + '</div>';
    h += '<details class="kf-own"><summary>マイ食品を作る · Add your own food</summary><div class="kf-g2"><label>名前 · name<input type="text" data-in="cn"></label><label>量 · serving<input type="text" data-in="cs" placeholder="1個, 100グラム…"></label><label>kcal<input type="number" data-in="ck"></label><label>たんぱく質 g<input type="number" data-in="cp"></label><label>脂質 g<input type="number" data-in="cf"></label><label>炭水化物 g<input type="number" data-in="cc"></label></div><p class="fine">Read the 栄養成分表示 (nutrition label) on the packet: エネルギー, たんぱく質, 脂質, 炭水化物.</p><button data-act="cown">保存 · Save</button></details></div>';
    return h;
  }

  /* body */
  function vBody() {
    const d = today(), L = peek(d) || {}, tr = trend(), rate = weekRate(tr), ad = adapt(), last = tr[tr.length - 1];
    let h = '<div class="kp-box"><h3>体重<small>Weight · ' + jdate(d) + '</small></h3><div class="kf-g2"><input type="number" step="0.1" min="25" max="300" data-in="wt" value="' + (L.w || '') + '" placeholder="' + (last ? last.w : F.prof.w) + '"><button class="primary" data-act="wsave">記録 · Save</button></div><p class="fine">Weigh in the morning, after the bathroom and before eating, so the days compare fairly.</p></div>';
    h += '<div class="kp-box"><h3>傾向<small>Trend</small></h3>' + chart(tr) + (last ? '<div class="kf-g3"><div><small>傾向 · trend</small><b>' + last.t.toFixed(1) + '</b><small> kg</small></div><div><small>1週間 · per week</small><b>' + (rate == null ? '–' : (rate > 0 ? '+' : '') + rate.toFixed(2)) + '</b><small> kg</small></div><div><small>BMI</small><b>' + r1(last.w / Math.pow(F.prof.h / 100, 2)) + '</b></div></div>' : '') + '<p class="fine">Dots are daily weigh-ins; the line smooths out water and food swings.</p></div>';
    if (ad) h += Math.abs(ad.diff) >= 50 ? checkin(ad) : '<div class="kp-box"><p>Your target fits what your trend shows (maintenance about ' + fmt(ad.est) + ' kcal). Keep going!</p></div>';
    else h += '<div class="kp-box"><p class="fine">After two weeks of weigh-ins and food logs, Kotohana estimates your real maintenance calories and suggests small adjustments.</p></div>';
    const rows = []; for (let k = 6; k >= 0; k--) { const dd = addDays(d, -k), Lx = peek(dd) || {}; rows.push('<tr><td>' + jdate(dd) + '</td><td>' + (Lx.w || '–') + '</td><td>' + (Lx.steps ? fmt(Lx.steps) : '–') + '</td><td>' + (Lx.sleep || '–') + '</td><td>' + (Lx.water || 0) + '</td></tr>'); }
    h += '<div class="kp-box"><h3>この1週間<small>The last 7 days</small></h3><table class="kf-t"><tr><th></th><th>kg</th><th>歩数</th><th>睡眠</th><th>水</th></tr>' + rows.join('') + '</table></div>';
    return h;
  }
  function chart(tr) {
    const pts = tr.filter(p => between(p.d, today()) <= 90); if (pts.length < 2) return '<p class="fine">Log your weight for a few days to see the trend line.</p>';
    const W = 520, Hh = 170, d0 = pts[0].d, span = Math.max(1, between(d0, pts[pts.length - 1].d)), ws = pts.map(p => p.w).concat(pts.map(p => p.t)), lo = Math.min.apply(null, ws) - 0.4, hi = Math.max.apply(null, ws) + 0.4;
    const Xf = d => 34 + between(d0, d) / span * (W - 44), Yf = w => 8 + (hi - w) / (hi - lo) * (Hh - 26);
    let s = '<svg viewBox="0 0 ' + W + ' ' + Hh + '" class="kf-chart" role="img" aria-label="Weight trend">';
    for (let k = 0; k <= 4; k++) { const w = lo + (hi - lo) * k / 4, y = Yf(w).toFixed(1); s += '<line x1="34" x2="' + (W - 8) + '" y1="' + y + '" y2="' + y + '" stroke="#e1e5f0"/><text x="2" y="' + (+y + 4) + '" font-size="11" fill="#6c7391">' + w.toFixed(1) + '</text>'; }
    s += pts.map(p => '<circle cx="' + Xf(p.d).toFixed(1) + '" cy="' + Yf(p.w).toFixed(1) + '" r="3" fill="#a9b1d4"/>').join('');
    s += '<polyline fill="none" stroke="#3f4f9a" stroke-width="2.6" stroke-linejoin="round" points="' + pts.map(p => Xf(p.d).toFixed(1) + ',' + Yf(p.t).toFixed(1)).join(' ') + '"/>';
    return s + '</svg>';
  }

  /* words */
  function wordsOf(c) {
    if (c === 'food') return FOODS.map(f => ({ jp: f.jp, kana: f.kana, en: f.en, key: 'food:' + f.id }));
    if (c === 'cue') return Object.entries(CUE).map(([k, v]) => ({ jp: v[0], kana: v[1], en: v[2], key: 'cue:' + k, g: v[3] }));
    return WORDS.filter(w => w[3] === c).map(w => ({ jp: w[0], kana: w[1], en: w[2], key: 'w:' + w[0] }));
  }
  function vWords() {
    const list = wordsOf(wcat), N = window.KNote;
    let h = '<div class="kp-box"><h3>形<small>Patterns you hear in the gym</small></h3>' + PATTERNS.map(p => '<div class="kf-ex"><div><b>' + H(p[0]) + '</b> <small>' + H(p[1]) + '</small><div>' + H(p[2]) + ' ' + sp(p[2]) + '<span class="rd"> ' + H(p[3]) + '</span></div><small>' + H(p[4]) + '</small></div></div>').join('') + '</div>';
    h += '<div class="kf-chips">' + WCATS.map(c => '<button class="' + (c[0] === wcat ? 'on' : '') + '" data-act="wcat" data-v="' + c[0] + '" title="' + c[2] + '">' + c[1] + '<small> ' + c[3] + '</small></button>').join('') + '</div>';
    h += '<div class="kp-box"><button class="primary" data-act="wquiz">練習 · Practise these (8 questions)</button><div class="kf-wl">' + list.map(w => { const s = N ? N.get(w.key) : null; const m = s ? Math.min(3, s.r - s.w) : -1; return '<div class="kf-ex"><div><b>' + H(w.jp) + '</b> ' + sp(w.jp) + '<span class="rd"> ' + H(w.kana) + '</span><div><small>' + H(w.en) + (w.g ? ' · ' + H(w.g) + ' ' + H(GRAM[w.g] || '') : '') + '</small></div></div><div class="kf-dots" title="How well you know it">' + [0, 1, 2].map(k => '<i class="' + (m > k ? 'on' : '') + '"></i>').join('') + '</div></div>'; }).join('') + '</div></div>';
    return h;
  }
  function meaningQ(it, all) {
    const wrong = shuffle(uniq(all.filter(x => x.en !== it.en).map(x => x.en))).slice(0, 3), opts = shuffle([it.en].concat(wrong));
    return { q: '「' + H(it.jp) + '」<div class="rd">' + H(it.kana) + '</div>', sub: 'What does it mean?', opts: opts.map(H), a: opts.indexOf(it.en), why: H(it.jp) + '（' + H(it.kana) + '）= ' + H(it.en), key: it.key, say: it.jp };
  }
  function readingQ(it, all) {
    const wrong = shuffle(uniq(all.filter(x => x.kana !== it.kana).map(x => x.kana))).slice(0, 3), opts = shuffle([it.kana].concat(wrong));
    return { q: '「' + H(it.jp) + '」', sub: 'How do you read it?', opts: opts.map(H), a: opts.indexOf(it.kana), why: H(it.jp) + ' is read ' + H(it.kana) + ': ' + H(it.en), key: it.key, say: it.jp };
  }
  function counterQ() { const c = pick(CQ), opts = shuffle([c[1]].concat(c[2])); return { q: '「' + c[0] + '」', sub: 'How do you read this count?', opts, a: opts.indexOf(c[1]), why: c[0] + ' is read ' + c[1] + '. ' + c[3], key: 'w:' + c[0], say: c[0] }; }
  function wordQuiz(c) {
    const all = wordsOf(c), N = window.KNote, score = w => { const s = N ? N.get(w.key) : null; return s ? s.r - s.w * 2 : -1; };
    const chosen = shuffle(all).sort((a, b) => score(a) - score(b)).slice(0, 8);
    return chosen.map((w, k) => c === 'count' && k % 3 === 2 ? counterQ() : (k % 3 === 1 && /[一-龯]/.test(w.jp) ? readingQ(w, all) : meaningQ(w, all)));
  }
  function sessionQuiz() {
    const exs = P.items.map(it => BYID[it.id]).filter(e => e.pat !== 'warm' && e.pat !== 'cool');
    const names = EX.filter(e => e.pat !== 'warm').map(e => ({ jp: e.jp, kana: e.kana, en: e.en, key: 'ex:' + e.id }));
    const cues = Object.entries(CUE).map(([k, v]) => ({ jp: v[0], kana: v[1], en: v[2], key: 'cue:' + k }));
    const mus = Object.entries(MUS).map(([k, v]) => ({ jp: v[0], kana: v[1], en: v[2], key: 'mus:' + k }));
    const myCues = cues.filter(c => exs.some(e => e.cues.includes(c.key.slice(4)))), myMus = mus.filter(m => exs.some(e => e.mus.includes(m.key.slice(4))));
    const kanjiEx = names.filter(n => exs.some(e => 'ex:' + e.id === n.key) && /[一-龯]/.test(n.jp));
    const qs = shuffle(myCues).slice(0, 2).map(c => meaningQ(c, cues));
    if (myMus.length) qs.push(meaningQ(pick(myMus), mus));
    qs.push(kanjiEx.length ? readingQ(pick(kanjiEx), names) : meaningQ(pick(names.filter(n => exs.some(e => 'ex:' + e.id === n.key))), names));
    qs.push(counterQ());
    return shuffle(qs);
  }
  function runQuiz(qs, title, done) {
    if (!window.KUI) return;
    root.innerHTML = '<div class="kp-box"><h3>' + title + '</h3><div class="kf-quiz"></div></div>';
    window.KUI.quiz(root.querySelector('.kf-quiz'), qs, (ok, n) => { if (ok) C.pts(ok * 2, 'クイズ · quiz'); C.say(ok >= n - 1 ? '完璧に近いわね！すごい！' : ok >= n / 2 ? 'いい感じ！少しずつ覚えていこう。' : '大丈夫、何回も練習すれば覚えられるわ。', ok >= n - 1 ? 'Nearly perfect! Amazing!' : ok >= n / 2 ? 'Nicely done! We’ll learn them bit by bit.' : 'It’s fine. Practise a few times and they’ll stick.', ok >= n - 1 ? 'celebrate' : ok >= n / 2 ? 'happy' : 'comfort'); done && done(); });
  }

  /* setup */
  function vSetup() {
    const p = draft || (draft = JSON.parse(JSON.stringify(Object.assign({}, DEF, F.prof || {}))));
    const chips = (k, opts) => '<div class="kf-chips">' + opts.map(o => '<button class="' + (String(p[k]) === String(o[0]) ? 'on' : '') + '" data-act="pset" data-k="' + k + '" data-v="' + o[0] + '" title="' + H(o[2] || '') + '">' + H(o[1]) + (o[3] ? '<small> ' + H(o[3]) + '</small>' : '') + '</button>').join('') + '</div>';
    const num = (k, jp, kana, en, step, min, max) => '<label>' + jp + ' <span class="rd">' + kana + ' · ' + en + '</span><input type="number" data-in="p.' + k + '" step="' + step + '" min="' + min + '" max="' + max + '" value="' + p[k] + '"></label>';
    const t = targets(p, true);
    let h = '<div class="kp-box"><h3>あなたについて<small>About you</small></h3>' + chips('sex', [['f', '女性', 'じょせい', 'Female'], ['m', '男性', 'だんせい', 'Male']]) + '<p class="fine">Used only in the energy formula.</p><div class="kf-g3">' + num('age', '年齢', 'ねんれい', 'age', 1, 13, 100) + num('h', '身長', 'しんちょう', 'cm', 0.5, 120, 230) + num('w', '体重', 'たいじゅう', 'kg', 0.1, 30, 300) + '</div>';
    h += '<h3>活動レベル<small>Daily activity, training included</small></h3>' + chips('act', ACT.map(a => [a[0], a[1], a[2], a[3]]));
    h += '<h3>目標<small>Goal</small></h3>' + chips('goal', GOALS);
    if (p.goal === 'lose') h += '<h3>ペース<small>Pace (of body weight per week)</small></h3>' + chips('rate', RATE.map(r => [r[0], r[1], '', r[2] + ' · ' + r1(p.w * r[0] / 100) + ' kg']));
    h += '<label class="kf-cb"><input type="checkbox" data-in="p.preg"' + (p.preg ? ' checked' : '') + '> 妊娠中・授乳中 <span class="rd">にんしんちゅう・じゅにゅうちゅう · pregnant or breastfeeding</span></label></div>';
    h += '<div class="kp-box"><h3>トレーニング<small>Training</small></h3>' + chips('exp', EXP) + chips('eq', EQ) + '<h3>週に何回？<small>Days a week</small></h3>' + chips('days', [2, 3, 4, 5, 6].map(n => [n, '週' + n + '回', 'しゅう ' + countJa(n, '回')])) + '<h3>1回の時間<small>Minutes a session</small></h3>' + chips('mins', [20, 30, 45, 60].map(n => [n, n + '分', countJa(n, '分')]));
    h += '<h3>気になるところ<small>Go easy on (swaps the exercises)</small></h3><div class="kf-chips">' + LIM.map(l => '<button class="' + (p.lim.includes(l[0]) ? 'on' : '') + '" data-act="plim" data-v="' + l[0] + '" title="' + l[2] + '">' + l[1] + '<small> ' + l[3] + '</small></button>').join('') + '</div>';
    h += '<label>歩数の目標 <span class="rd">ほすうの もくひょう · daily steps goal</span><input type="number" step="500" min="2000" max="30000" data-in="p.steps" value="' + p.steps + '"></label><label class="kf-cb"><input type="checkbox" data-in="p.habit"' + (p.habit ? ' checked' : '') + '> 数字を出さない（習慣モード）<span class="rd">すうじを ださない · hide calorie numbers and track habits instead</span></label></div>';
    h += '<div class="kp-box kf-sum"><h3>目安<small>Your numbers</small></h3><p>基礎代謝 <span class="rd">きそたいしゃ · BMR</span> <b>' + fmt(t.bmr) + '</b> kcal × ' + p.act + ' = 消費 <span class="rd">しょうひ · maintenance</span> <b>' + fmt(t.tdee) + '</b> kcal</p><p>目標 <span class="rd">もくひょう · target</span> <b>' + fmt(t.kcal) + ' kcal</b> · たんぱく質 ' + t.p + ' g · 脂質 ' + t.f + ' g · 炭水化物 ' + t.c + ' g · BMI ' + t.bmi + '</p>' + t.notes.map(n => '<p class="kf-warn">' + H(n) + '</p>').join('') + '<button class="primary" data-act="psave">保存してメニューを作る · Save and build my plan</button></div>';
    h += '<div class="kp-box"><h3>データ<small>Your data stays in this browser</small></h3><textarea data-in="bk" rows="3" placeholder="Paste a backup here to restore it"></textarea><div class="kf-chips"><button data-act="bkout">バックアップを表示 · Show backup</button><button data-act="bkin">復元 · Restore</button><button data-act="reset">' + (resetArm ? '本当に？ · Sure? Tap again' : 'リセット · Reset') + '</button></div></div>';
    h += '<p class="fine">General guidance for healthy adults, not medical advice. Ask a doctor before starting if you have a health condition, an injury, are pregnant, or are under 18. Stop if anything hurts sharply.</p>';
    return h;
  }

  /* the workout player */
  function startWorkout(i) {
    const s = F.plan.ses[i]; if (!s) return;
    const items = [{ id: 'radio', sets: 1, time: 180, warm: 1 }].concat(s.items.map(x => Object.assign({}, x)), [{ id: 'stretch', sets: 1, time: 180, cool: 1 }]);
    P = { s, items, i: 0, set: 0, log: items.map(() => []), start: Date.now(), restEnd: 0, runEnd: 0, w: 0, r: 0, said: null };
    prep(); render(); say('start');
  }
  function prep() { const it = P.items[P.i], ex = BYID[it.id], sg = suggest(it), last = lastOf(it.id); P.w = sg ? sg.w : last && last.sets[0] && last.sets[0].w ? last.sets[0].w : 0; P.r = it.reps ? it.reps[1] : 0; P.sg = sg; P.ex = ex; }
  function renderPlayer() {
    if (P.done) {
      const D = P.done;
      root.innerHTML = '<div class="kp-box kf-done"><h3>お疲れさまでした！<small>Workout complete</small></h3><div class="kf-g3"><div><small>時間 · time</small><b>' + D.min + '</b><small> 分</small></div><div><small>セット · sets</small><b>' + D.sets + '</b></div><div><small>消費 · burned (about)</small><b>' + D.kcal + '</b><small> kcal</small></div></div>' + (D.vol ? '<p>総重量 <span class="rd">そうじゅうりょう · total volume</span> <b>' + fmt(D.vol) + ' kg</b></p>' : '') + '<p class="fine">Your calorie target already counts your training, so this isn’t added back as extra food.</p><button class="primary" data-act="pquiz">今日の言葉クイズ · Quiz on today’s words</button> <button data-act="pclose">戻る · Back</button></div>';
      return;
    }
    const it = P.items[P.i], ex = P.ex, sg = P.sg, last = lastOf(it.id), timed = !!it.time;
    let h = '<div class="kf-pt"><span>' + (P.i + 1) + ' / ' + P.items.length + '</span><span id="kf-clock">0:00</span><button class="sm" data-act="pend">終了 · End</button></div>';
    if (P.restEnd) h += '<div class="kp-box kf-rest"><div class="rd">休憩（きゅうけい）· Rest</div><div class="kf-big" id="kf-rest">' + Math.max(0, Math.ceil((P.restEnd - Date.now()) / 1000)) + '</div><div class="rd">秒（びょう）· seconds</div><div class="kf-chips"><button data-act="rest15">+15秒</button><button class="primary" data-act="restskip">次へ · Go</button></div></div>';
    h += '<div class="kp-box kf-card"><div class="rd">' + (it.warm ? '準備運動（じゅんびうんどう）· Warm-up' : it.cool ? '整理運動（せいりうんどう）· Cool-down' : P.restEnd && !P.set ? '次は（つぎは）· Up next' : 'セット ' + (P.set + 1) + ' / ' + it.sets) + '</div><div class="kf-name">' + H(ex.jp) + ' ' + sp(ex.jp) + '</div><div class="rd">' + H(ex.kana) + '</div><div>' + H(ex.en) + '</div>';
    h += '<div class="kf-chips mus">' + ex.mus.map(m => '<span title="' + H(MUS[m][1]) + '">' + H(MUS[m][0]) + '<small> ' + H(MUS[m][2]) + '</small></span>').join('') + '</div><p class="kf-tl">' + target(it, ex) + '</p>' + (ex.how ? '<p class="fine">' + H(ex.how) + '</p>' : '');
    h += '<div class="kf-cues">' + ex.cues.map(k => { const c = CUE[k]; return '<div class="kf-cue">' + sp(c[0]) + '<div><b>' + H(c[0]) + '</b>' + (c[3] ? ' <i title="' + H(GRAM[c[3]] || '') + '">' + H(c[3]) + '</i>' : '') + '<div class="rd">' + H(c[1]) + '</div><small>' + H(c[2]) + '</small></div></div>'; }).join('') + '</div>';
    if (sg) h += '<p class="kf-sg">💡 ' + H(sg.jp) + '<br><small>' + H(sg.en) + '</small></p>'; else if (last && last.sets.length && !timed) h += '<p class="fine">前回 · last time: ' + last.sets.map(s => (s.w ? s.w + 'kg×' : '') + s.r).join(', ') + '</p>';
    h += '<div class="kf-dots">' + Array.from({ length: it.sets }, (_, k) => '<i class="' + (k < P.set ? 'on' : '') + '"></i>').join('') + '</div>';
    if (timed) h += '<div class="kf-big" id="kf-run">' + (P.runEnd ? Math.max(0, Math.ceil((P.runEnd - Date.now()) / 1000)) : it.time) + '</div><div class="kf-chips">' + (P.runEnd ? '<button class="primary" data-act="tstop">終わり · Done</button>' : '<button class="primary big" data-act="tgo">スタート · Start ' + it.time + '秒</button>') + '</div>';
    else h += '<div class="kf-g2">' + (ex.eq !== 'bw' ? '<label>重さ <span class="rd">おもさ · kg</span><div class="kf-pm"><button data-act="pw" data-v="-' + (ex.eq === 'gym' ? 2.5 : 1) + '">−</button><input type="number" step="0.5" min="0" data-in="pw" value="' + P.w + '"><button data-act="pw" data-v="' + (ex.eq === 'gym' ? 2.5 : 1) + '">＋</button></div></label>' : '') + '<label>回数 <span class="rd">かいすう · reps</span><div class="kf-pm"><button data-act="pr" data-v="-1">−</button><input type="number" min="0" data-in="pr" value="' + P.r + '"><button data-act="pr" data-v="1">＋</button></div></label></div><button class="primary big" data-act="pdone">セット完了 · Set done</button>';
    h += '<div class="kf-chips"><button data-act="pswap">別の種目 · Swap exercise</button><button data-act="pskip">スキップ · Skip</button></div></div>';
    h += '<p class="fine">Stop if anything hurts sharply. 痛かったら止めてね（いたかったら とめてね）.</p>';
    root.innerHTML = h; startTick(); tick();
  }
  function startTick() { if (!tickT) tickT = setInterval(tick, 250); }
  function stopTick() { clearInterval(tickT); tickT = 0; }
  function tick() {
    if (!P || !root || P.done) return stopTick();
    const now = Date.now(), it = P.items[P.i];
    const ck = root.querySelector('#kf-clock'); if (ck) { const s = Math.floor((now - P.start) / 1000); ck.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    if (P.restEnd) {
      const left = Math.ceil((P.restEnd - now) / 1000), el = root.querySelector('#kf-rest'); if (el) el.textContent = Math.max(0, left);
      if (left !== P.said) { P.said = left; if (left === 10) C.cue('あと10秒'); if (left === 3) C.cue('さん、に、いち'); }
      if (left <= 0) { P.restEnd = 0; beep(880); C.cue(P.set ? 'スタート！' : '次は' + P.ex.jp); render(); }
    }
    if (P.runEnd) {
      const left = Math.ceil((P.runEnd - now) / 1000), el = root.querySelector('#kf-run'); if (el) el.textContent = Math.max(0, left);
      if (left !== P.said) { P.said = left; if (it.id === 'sideplank' && left === Math.round(it.time / 2)) C.cue('反対側！'); else if (left === 10 && it.time > 15) C.cue('あと10秒'); else if (left === 3) C.cue('さん、に、いち'); }
      if (left <= 0) { P.runEnd = 0; beep(660); C.cue('はい、終わり！'); setDone(it.time); }
    }
  }
  function setDone(val) {
    const it = P.items[P.i], rec = it.time ? { s: val != null ? val : it.time } : { w: +P.w || 0, r: +P.r || 0 };
    P.log[P.i].push(rec); P.set++; P.said = null;
    if (P.set < it.sets) { P.restEnd = Date.now() + (it.rest || 60) * 1000; say(P.set === it.sets - 1 ? 'last' : 'set'); render(); return; }
    next(it.warm || it.cool ? 0 : Math.max(45, it.rest || 60));
  }
  function next(restSec) {
    P.i++; P.set = 0; P.runEnd = 0; P.restEnd = 0; P.said = null;
    if (P.i >= P.items.length) return finish();
    prep();
    if (restSec) P.restEnd = Date.now() + restSec * 1000;
    C.say(P.items[P.i].cool ? '最後はストレッチ。ゆっくり呼吸してね。' : '次は「' + P.ex.jp + '」よ。', P.items[P.i].cool ? 'Last, stretches. Breathe slowly.' : 'Next is “' + P.ex.jp + '” (' + P.ex.en + ').', P.items[P.i].cool ? 'comfort' : 'explain');
    render();
  }
  function finish() {
    stopTick();
    const min = Math.max(1, Math.round((Date.now() - P.start) / 60000)), d = today(), L = dayLog(d); let sets = 0, vol = 0;
    P.items.forEach((it, k) => { const lg = P.log[k]; if (!lg.length || it.warm || it.cool) return; sets += lg.length; lg.forEach(s => { vol += (s.w || 0) * (s.r || 0); }); const hh = F.hist[it.id] || (F.hist[it.id] = []); hh.push({ d, sets: lg }); if (hh.length > 8) hh.shift(); });
    const kcal = Math.round(5 * (F.prof.w || 60) * min / 60);
    if (sets) { L.work.push({ key: P.s.key, name: P.s.name[0], min, sets, vol: Math.round(vol), kcal }); save(); C.pts(10 + sets, '筋トレ · workout'); }
    P.done = { min, sets, vol: Math.round(vol), kcal }; say('done'); render();
  }

  /* ---------- events ---------- */
  function onClick(e) {
    const b = e.target.closest('[data-act],[data-tab]'); if (!b || !root || !root.contains(b)) return;
    if (b.dataset.tab) { tab = b.dataset.tab; adding = null; picked = null; if (tab === 'food') say('food'); if (tab === 'body') say('body'); render(); return; }
    const a = b.dataset.act, v = b.dataset.v, d = fday || today();
    switch (a) {
      case 'say': C.speak(v); return;
      case 'tab': tab = v; render(); return;
      case 'start': startWorkout(+v); return;
      case 'regen': F.plan = makePlan(F.prof); save(); C.say('新しいメニューを作ったわ！', 'I made you a fresh plan!', 'happy'); render(); return;
      case 'water': { const L = dayLog(tab === 'food' ? d : today()); L.water = +v; save(); if (L.water >= T().cups) award('water', 1, '水分補給 · water goal'); render(); return; }
      case 'veg': dayLog(d).veg = +v; save(); render(); return;
      case 'accept': F.adj = (F.adj || 0) + (+v); save(); C.say('目標を調整したわ。また二週間後に見てみましょう。', 'I adjusted your target. Let’s look again in two weeks.', 'happy'); render(); return;
      case 'fday': fday = addDays(d, +v); if (fday > today()) fday = today(); render(); return;
      case 'fadd': adding = v; picked = null; serv = 1; q = ''; render(); const s = root.querySelector('[data-in="fq"]'); if (s) s.focus(); return;
      case 'fclose': adding = null; picked = null; render(); return;
      case 'fcat': cat = v; render(); return;
      case 'fpick': picked = v; serv = 1; render(); return;
      case 'fserv': serv = +v; render(); return;
      case 'fok': { const L = dayLog(d); L.food.push({ id: picked, n: serv, meal: adding }); F.recent = [picked].concat(F.recent.filter(x => x !== picked)).slice(0, 12); save(); const f = FOOD(picked); C.say('「' + f.jp + '」を記録したわ。', 'Logged “' + f.jp + '” (' + f.en + ').', 'happy'); picked = null; award('food', 3, '食事の記録 · food log'); render(); return; }
      case 'fdel': dayLog(d).food.splice(+v, 1); save(); render(); return;
      case 'cown': { const g = k => (root.querySelector('[data-in="' + k + '"]') || {}).value || ''; const name = g('cn').trim(); if (!name) return; const f = { id: 'c' + Date.now(), jp: name, kana: '', en: 'My food', srv: g('cs') || '1', g: 0, kcal: +g('ck') || 0, p: +g('cp') || 0, f: +g('cf') || 0, c: +g('cc') || 0, fib: 0, salt: 0, cat: 'mine' }; F.custom.push(f); save(); picked = f.id; cat = 'mine'; render(); return; }
      case 'wsave': { const el = root.querySelector('[data-in="wt"]'), w = parseFloat(el && el.value); if (!(w > 25 && w < 300)) return; dayLog(today()).w = r1(w); F.prof.w = r1(w); save(); award('weigh', 1, '体重の記録 · weigh-in'); render(); return; }
      case 'wcat': wcat = v; render(); return;
      case 'wquiz': runQuiz(wordQuiz(wcat), '練習<small>' + H((WCATS.find(c => c[0] === wcat) || [0, 0, 0, ''])[3]) + '</small>', () => { const btn = document.createElement('button'); btn.textContent = '戻る · Back'; btn.onclick = () => render(); root.appendChild(btn); }); return;
      case 'pset': draft[b.dataset.k] = isNaN(+v) || b.dataset.k === 'sex' || b.dataset.k === 'goal' || b.dataset.k === 'exp' || b.dataset.k === 'eq' ? v : +v; render(); return;
      case 'plim': draft.lim = draft.lim.includes(v) ? draft.lim.filter(x => x !== v) : draft.lim.concat(v); render(); return;
      case 'psave': {
        const p = draft; p.age = clamp(+p.age || 28, 13, 100); p.h = clamp(+p.h || 165, 120, 230); p.w = clamp(+p.w || 60, 30, 300);
        const old = F.prof || {}, replan = !F.plan || ['goal', 'exp', 'eq', 'days', 'mins'].some(k => old[k] !== p[k]) || String(old.lim) !== String(p.lim);
        if (old.goal !== p.goal) F.adj = 0;
        F.prof = JSON.parse(JSON.stringify(p)); if (replan) F.plan = makePlan(F.prof); save(); draft = null; tab = 'today'; say('saved'); render(); return;
      }
      case 'bkout': { const el = root.querySelector('[data-in="bk"]'); el.value = JSON.stringify(F); el.select(); try { navigator.clipboard.writeText(el.value); } catch (e) {} return; }
      case 'bkin': { const el = root.querySelector('[data-in="bk"]'); try { const o = JSON.parse(el.value); if (!o || typeof o !== 'object' || !o.logs) throw 0; F = Object.assign({ v: 1, prof: null, plan: null, adj: 0, logs: {}, hist: {}, custom: [], recent: [], done: {} }, o); save(); draft = null; C.say('データを戻したわ。', 'Your data is restored.', 'happy'); render(); } catch (e) { el.value = ''; el.placeholder = 'That doesn’t look like a backup.'; } return; }
      case 'reset': if (!resetArm) { resetArm = true; render(); return; } resetArm = false; F = { v: 1, prof: null, plan: null, adj: 0, logs: {}, hist: {}, custom: [], recent: [], done: {} }; save(); draft = null; tab = 'setup'; render(); return;
      case 'pw': P.w = Math.max(0, r1((+P.w || 0) + (+v))); render(); return;
      case 'pr': P.r = Math.max(0, (+P.r || 0) + (+v)); render(); return;
      case 'pdone': setDone(); return;
      case 'tgo': P.runEnd = Date.now() + P.items[P.i].time * 1000; P.said = null; C.cue('スタート！'); render(); return;
      case 'tstop': { const it = P.items[P.i], s = Math.max(0, Math.round(it.time - (P.runEnd - Date.now()) / 1000)); P.runEnd = 0; setDone(s); return; }
      case 'rest15': P.restEnd += 15000; tick(); return;
      case 'restskip': P.restEnd = Date.now(); tick(); return;
      case 'pskip': P.restEnd = 0; next(0); return;
      case 'pswap': { const it = P.items[P.i], used = new Set(P.items.map(x => x.id)); const id = pickEx(P.ex.pat, 0, F.prof, used) || (PICK[P.ex.pat] && (PICK[P.ex.pat].bw || PICK[P.ex.pat].all || []).find(x => x !== it.id)); if (!id || it.warm || it.cool) return; const sc = scheme(BYID[id], P.i - 1, F.prof); Object.assign(it, { id, reps: sc.reps, time: sc.time, rest: sc.rest }); if (!sc.time) delete it.time; if (!sc.reps) delete it.reps; prep(); render(); return; }
      case 'pend': if (P.log.some((l, k) => l.length && !P.items[k].warm && !P.items[k].cool)) finish(); else { stopTick(); P = null; render(); } return;
      case 'pquiz': { const qs = sessionQuiz(); runQuiz(qs, '今日の言葉<small>Today’s words</small>', () => { const btn = document.createElement('button'); btn.className = 'primary'; btn.textContent = '戻る · Back to today'; btn.onclick = () => { P = null; tab = 'today'; render(); }; root.appendChild(btn); }); return; }
      case 'pclose': P = null; tab = 'today'; render(); return;
    }
  }
  function onChange(e) {
    const k = e.target.dataset && e.target.dataset.in; if (!k) return;
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (k === 'steps') { const L = dayLog(today()); L.steps = Math.max(0, +v || 0); save(); if (F.prof && L.steps >= F.prof.steps) { award('steps', 1, '歩数 · steps goal'); C.say(countJa(L.steps, '歩') + '！よく歩いたわね。', fmt(L.steps) + ' steps! You walked a lot.', 'impressed'); } return; }
    if (k === 'sleep') { dayLog(today()).sleep = clamp(+v || 0, 0, 16); save(); return; }
    if (k === 'pw') { P.w = Math.max(0, +v || 0); return; }
    if (k === 'pr') { P.r = Math.max(0, Math.round(+v || 0)); return; }
    if (k.startsWith('p.') && draft) { const f = k.slice(2); draft[f] = typeof v === 'boolean' ? v : f === 'steps' ? Math.round(+v || 8000) : +v; if (f !== 'steps') render(); }
  }
  function onInput(e) { const k = e.target.dataset && e.target.dataset.in; if (k === 'fq') { q = e.target.value; const pos = e.target.selectionStart; render(); const s = root.querySelector('[data-in="fq"]'); if (s) { s.focus(); try { s.setSelectionRange(pos, pos); } catch (x) {} } } }

  window.KFit = { mount, unmount, targets: () => targets(F.prof), data: () => F, jpNum, countJa, makePlan };
})();
