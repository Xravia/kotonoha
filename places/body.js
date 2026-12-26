/* KBody: Kotohana's body language for the 3D model (rebuilt 26 Dec 2026).
   Every mood and gesture says where each hand goes: a point of the hand (its palm, a fingertip, a knuckle) is laid on a point
   of her own body, measured when the model loads, with the fingers in one of a few natural shapes. The arms are solved with
   two-bone IK, in the frame of her chest. Nothing passes through anything: her hands are capsules, one for each bone; they keep
   off each other, off the other arm's sleeve, off her body (a map of how far her kimono and obi stand out) and off her face
   and hair (a shell round her head).
   Movement: every part follows its target like a weight on a spring, the arm first, the wrist a little later, the fingers last,
   so gestures overlap and settle instead of stopping dead. Idle life lies on top: breathing, a slow weight shift, small beats
   of the hands while she talks. Repeated movements (a wave, a beckoning hand) come in bursts and rest between them. */
(function () {
  'use strict';
  let THREE = null;
  const S = { vrm: null, ready: false, sign: {}, lm: null, len: {}, rest: {}, mood: 'neutral', moodT: 0, x: {}, v: {}, tg: {}, old: {} };
  const nb = n => S.vrm.humanoid.getNormalizedBoneNode(n);
  const rb = n => S.vrm.humanoid.getRawBoneNode(n) || nb(n);
  const mname = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return (m && m.name) || ''; };   // MToon meshes with an outline carry [surface, outline]
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const smooth = k => { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
  const SIDES = ['R', 'L'], FULL = { R: 'right', L: 'left' };

  /* ---------- the hands' shapes. f: index, middle, ring and little finger, each [knuckle, middle joint, end joint], in radians;
     sp: how far each leans sideways (+ toward the thumb); th: the thumb's three bones, as directions in the hand:
     [along the fingers, out of the back of the hand, toward the thumb's side] ---------- */
  const TH = {
    side: [[0.90, -0.24, 0.36], [0.985, -0.08, 0.15], [0.995, -0.04, 0.08]],        // along the edge of the hand
    press: [[0.84, 0.05, 0.54], [0.97, 0.13, 0.24], [0.99, 0.13, 0.12]],            // palms together: the thumbs lie beside each other
    easy: [[0.80, -0.32, 0.50], [0.93, -0.24, 0.27], [0.97, -0.18, 0.14]],           // loose
    out: [[0.76, -0.14, 0.63], [0.86, -0.06, 0.50], [0.90, 0.02, 0.43]],             // an open hand
    cup: [[0.82, -0.40, 0.40], [0.94, -0.30, 0.16], [0.98, -0.20, 0.04]],
    over: [[0.66, -0.50, 0.56], [0.56, -0.50, -0.66], [0.12, -0.06, -0.99]],         // folded across the curled fingers
    ring: [[0.80, -0.45, 0.40], [0.86, -0.30, -0.40], [0.75, -0.58, -0.31]]           // its tip against the index finger's
  };
  const CURL = [1.34, 1.72, 0.95];
  const SHAPES = {
    rest: { f: [[0.10, 0.20, 0.10], [0.18, 0.28, 0.14], [0.26, 0.34, 0.18], [0.32, 0.38, 0.20]], sp: [0.01, 0, 0, -0.01], th: 'easy' },
    soft: { f: [[0.10, 0.12, 0.07], [0.13, 0.16, 0.09], [0.17, 0.20, 0.11], [0.21, 0.24, 0.13]], sp: [-0.03, 0, 0.03, 0.05], th: 'side' },
    flat: { f: [[0.01, 0.03, 0.02], [0.01, 0.03, 0.02], [0.02, 0.04, 0.02], [0.03, 0.05, 0.03]], sp: [-0.035, 0, 0.03, 0.06], th: 'side' },
    press: { f: [[0, -0.07, 0], [-0.01, -0.07, 0], [0, -0.07, 0], [0.05, -0.06, 0]], sp: [-0.035, 0, 0.03, 0.06], th: 'press' },      // pressed flat: the fingers bend back a little
    open: { f: [[-0.02, 0.07, 0.04], [0.02, 0.10, 0.05], [0.05, 0.13, 0.06], [0.05, 0.15, 0.07]], sp: [0.07, 0.02, -0.04, -0.13], th: 'out' },
    wide: { f: [[-0.06, 0.05, 0.03], [-0.03, 0.05, 0.03], [-0.02, 0.07, 0.04], [-0.03, 0.09, 0.05]], sp: [0.16, 0.04, -0.09, -0.26], th: 'out' },
    give: { f: [[-0.04, 0.12, 0.08], [0.04, 0.16, 0.10], [0.12, 0.20, 0.12], [0.18, 0.24, 0.14]], sp: [0.03, 0.01, -0.01, -0.05], th: 'easy' },
    cup: { f: [[0.26, 0.30, 0.16], [0.28, 0.32, 0.17], [0.32, 0.36, 0.18], [0.36, 0.40, 0.20]], sp: [-0.03, 0, 0.03, 0.06], th: 'cup' },
    loose: { f: [[0.62, 0.95, 0.45], [0.74, 1.05, 0.50], [0.84, 1.12, 0.52], [0.90, 1.15, 0.52]], sp: [-0.02, 0, 0.02, 0.04], th: [[0.80, -0.42, 0.43], [0.94, -0.33, 0.02], [0.94, -0.26, -0.22]] },
    fist: { f: [CURL, CURL, CURL, CURL], sp: [-0.02, 0, 0.02, 0.04], th: 'over' },
    point: { f: [[0.0, 0.05, 0.03], CURL, CURL, CURL], sp: [0, 0, 0.02, 0.04], th: 'over' },
    tip: { f: [[0.16, 0.34, 0.20], [0.95, 1.30, 0.70], [1.10, 1.40, 0.80], [1.15, 1.42, 0.80]], sp: [0, 0, 0.02, 0.04], th: [[0.78, -0.46, 0.42], [0.86, -0.50, 0.02], [0.84, -0.40, -0.36]] },
    self: { f: [[0.55, 0.36, 0.16], [1.12, 1.42, 0.80], [1.20, 1.50, 0.84], [1.24, 1.52, 0.84]], sp: [0, 0, 0.02, 0.04], th: [[0.80, -0.44, 0.41], [0.88, -0.46, 0.02], [0.86, -0.38, -0.33]] },      // the finger bent back toward herself
    peace: { f: [[-0.02, 0.03, 0.02], [-0.02, 0.03, 0.02], CURL, CURL], sp: [0.13, -0.11, 0.0, 0.03], th: [[0.62, -0.52, 0.58], [0.42, -0.46, -0.78], [0.05, 0.02, -0.99]] },
    ring: { f: [[0.70, 0.76, 0.36], [0.20, 0.26, 0.14], [0.10, 0.18, 0.10], [0.02, 0.12, 0.07]], sp: [0, 0.0, -0.05, -0.13], th: 'ring' },
    pinky: { f: [CURL, CURL, [1.30, 1.68, 0.92], [0.0, 0.05, 0.03]], sp: [0, 0, 0, -0.10], th: 'over' }
  };
  // counting the Japanese way: from an open hand, the thumb folds first, then each finger to the little one
  const COUNT = [0, 1, 2, 3, 4, 5].map(n => ({ f: [0, 1, 2, 3].map(i => i < n - 1 ? CURL : [0.02 + 0.02 * i, 0.08, 0.04]), sp: [0.04, 0.01, -0.02, -0.08], th: n ? 'over' : 'out' }));

  /* ---------- gestures. at: a landmark (obi, bust, heart, chin, mouth, nose, cheek, temple, crown, hip, side, out; the ones at one
     side are mirrored for the left hand); d: from there, in metres (x: her left, y: up, z: toward you); pt: the point of the hand
     that goes there; fing: where the fingers point; palm: which way the palm faces; pole: where the elbow points; sh: the shape;
     mo: a repeated movement. lean: [forward, turned to her left, tilted to her left] ---------- */
  const G = {
    fold: { R: { at: 'obi', pt: 'palm', d: [-0.029, -0.062, 0.031], fing: [0.944, -0.312, 0.111], palm: [0.106, -0.034, -0.994], pole: [-0.845, -0.446, -0.295], sh: 'soft' },
      L: { at: 'obi', pt: 'palm', d: [0.025, -0.066, -0.009], fing: [-0.968, -0.245, 0.057], palm: [-0.099, 0.165, -0.981], pole: [0.930, -0.132, -0.342], sh: 'soft' } },
    hip: { R: { at: 'hip', pt: 'palm', d: [-0.004, 0.005, 0], fing: [0.163, -0.139, 0.977], palm: [0.984, -0.057, -0.172], pole: [-0.679, -0.437, -0.590], sh: 'soft' },
      L: { at: 'hip', pt: 'palm', d: [0.004, 0.005, 0], fing: [-0.163, -0.139, 0.977], palm: [-0.984, -0.057, -0.172], pole: [0.679, -0.437, -0.590], sh: 'soft' } },
    hang: { L: { at: 'side', pt: 'wrist', d: [0, 0, 0], fing: [-0.05, -1, 0.12], palm: [-1, 0, -0.15], pole: [0.35, 0, -1], sh: 'rest' }, R: { at: 'side', pt: 'wrist', d: [0, 0, 0], fing: [0.05, -1, 0.12], palm: [1, 0, -0.15], pole: [-0.35, 0, -1], sh: 'rest' } }
  };
  // the left hand as the right one's mirror image
  const mir = h => { const m = v => [-v[0], v[1], v[2]]; return Object.assign({}, h, { d: m(h.d), fing: m(h.fing), palm: m(h.palm), pole: m(h.pole) }); };
  const both = (R, o) => Object.assign({ R, L: mir(R) }, o);
  const GEST = {
    neutral: { top: 'R', R: G.fold.R, L: G.fold.L },
    welcome: { R: { at: 'cheek', pt: 'palm', d: [-0.155, -0.015, 0.060], fing: [0.040, 0.999, 0.020], palm: [0.118, -0.025, 0.993], pole: [-0.572, -0.816, -0.082], sh: 'open', mo: 'wave' }, L: G.fold.L, lean: [-0.02, 0.05, 0.02] },
    // palms together, tilted beside her chin: pleased
    happy: { R: { at: 'chin', pt: 'press', d: [-0.028, -0.081, 0.153], fing: [0.360, 0.928, -0.096], palm: [0.915, -0.330, 0.233], pole: [-0.937, -0.327, -0.120], sh: 'press' },
      L: { at: 'chin', pt: 'press', d: [-0.028, -0.081, 0.153], fing: [-0.061, 0.983, -0.174], palm: [-0.987, -0.085, -0.133], pole: [0.977, -0.194, -0.086], sh: 'press' }, pair: 1, lean: [0, 0, 0.05] },
    // a hand on her heart
    proud: { R: { at: 'heart', pt: 'palm', d: [-0.042, 0.005, 0.019], fing: [0.853, 0.451, -0.264], palm: [-0.120, -0.321, -0.939], pole: [-0.995, 0.102, 0.002], sh: 'soft' }, L: G.fold.L, lean: [-0.05, 0, 0] },
    celebrate: both({ at: 'bust', pt: 'press', d: [0, 0.055, 0.089], fing: [0.213, 0.820, 0.531], palm: [0.977, -0.179, -0.116], pole: [-0.992, -0.112, -0.062], sh: 'press', mo: 'clap' }, { pair: 1, lean: [-0.04, 0, 0], bounce: 1 }),
    // laughing behind her hand
    laugh: { R: { at: 'mouth', pt: 'palm', d: [0.006, -0.034, 0.028], fing: [0.936, 0.318, -0.152], palm: [-0.092, -0.198, -0.976], pole: [-0.735, -0.678, -0.009], sh: 'soft' }, L: G.fold.L, lean: [-0.05, 0, 0.03], shake: 1 },
    explain: { R: { at: 'cheek', pt: 'palm', d: [-0.145, -0.060, 0.080], fing: [0.040, 0.996, 0.080], palm: [0.546, -0.088, 0.833], pole: [-0.572, -0.816, -0.082], sh: 'point' }, L: G.fold.L, beat: 1, lean: [0.02, 0.05, 0] },
    // a finger at her chin, the other arm under that elbow
    thinking: { R: { at: 'chin', pt: 'index', d: [-0.026, 0.015, 0.013], fing: [0.774, 0.559, -0.298], palm: [0.559, -0.824, -0.093], pole: [-0.634, -0.771, -0.059], sh: 'tip' },
      L: { at: 'obi', pt: 'palm', d: [-0.118, 0.038, 0.007], fing: [-0.789, -0.074, -0.610], palm: [0.303, 0.816, -0.492], pole: [0.785, -0.490, 0.379], sh: 'soft' } },
    // leaning in, her hands behind her back
    curious: { R: { at: 'obi', pt: 'wrist', d: [-0.055, -0.045, -0.285], fing: [0.90, -0.30, 0.05], palm: [0, 0, -1], pole: [-1, -0.1, -0.5], sh: 'rest', back: 1, way: [[-0.26, 0.94, -0.03], [-0.25, 0.96, 0.15]] }, L: { at: 'obi', pt: 'wrist', d: [0.055, -0.045, -0.315], fing: [-0.90, -0.30, 0.05], palm: [0, 0, -1], pole: [1, -0.1, -0.5], sh: 'rest', back: 1, way: [[-0.26, 0.94, -0.03], [-0.25, 0.96, 0.15]] }, lean: [0.12, 0.10, 0.06] },
    // a hand laid to her cheek
    impressed: { R: { at: 'cheek', pt: 'palm', d: [-0.018, -0.074, 0.058], fing: [0.592, 0.743, -0.311], palm: [0.221, -0.521, -0.824], pole: [-0.912, -0.410, -0.032], sh: 'soft' }, L: G.fold.L, lean: [-0.02, 0, -0.03] },
    surprised: both({ at: 'bust', pt: 'palm', d: [-0.205, 0.155, -0.035], fing: [-0.060, 0.998, 0.002], palm: [0.119, 0.005, 0.993], pole: [-0.654, -0.746, -0.128], sh: 'wide' }, { lean: [-0.07, 0, 0], shrug: 1 }),
    // her loosely closed hand before her lips
    embarrassed: { R: { at: 'mouth', pt: 'knuckle', d: [0.002, -0.005, 0.025], fing: [0.593, 0.655, -0.469], palm: [-0.017, -0.572, -0.820], pole: [-0.972, -0.233, -0.022], sh: 'loose' }, L: G.fold.L, shrug: 0.6, lean: [0.03, -0.12, 0] },
    encouraging: { R: { at: 'cheek', pt: 'palm', d: [-0.135, -0.075, 0.075], fing: [0.060, 0.997, 0.055], palm: [0.424, 0.025, -0.905], pole: [-0.671, -0.731, -0.124], sh: 'fist', mo: 'pump' }, L: G.fold.L, lean: [0.02, 0.06, 0] },
    // a raised finger, the other hand on her hip
    strict: { R: { at: 'chin', pt: 'palm', d: [-0.125, -0.050, 0.150], fing: [0.054, 0.997, 0.057], palm: [0.707, -0.078, 0.702], pole: [-0.489, -0.869, -0.076], sh: 'point', mo: 'wag' }, L: G.hip.L, lean: [0.05, 0.05, 0] },
    worried: { R: { at: 'heart', pt: 'palm', d: [-0.054, 0.006, 0.040], fing: [0.751, 0.654, -0.092], palm: [-0.077, -0.052, -0.996], pole: [-0.910, -0.292, 0.294], sh: 'loose' }, L: G.fold.L, shrug: 0.7, lean: [0.03, 0, 0.02] },
    // patting you on the head: よしよし
    comfort: both({ at: 'bust', pt: 'palm', d: [-0.165, -0.040, 0.085], fing: [-0.255, -0.333, 0.908], palm: [0.133, 0.918, 0.374], pole: [-0.390, -0.859, -0.332], sh: 'soft' }, { lean: [0.06, 0, 0.04] }),
    sad: { top: 'R', R: { at: 'obi', pt: 'palm', d: [-0.026, -0.096, 0.036], fing: [0.849, -0.527, -0.024], palm: [0.074, 0.163, -0.984], pole: [-0.759, -0.651, 0.032], sh: 'soft' }, L: { at: 'obi', pt: 'palm', d: [0.022, -0.095, -0.007], fing: [-0.897, -0.440, -0.044], palm: [-0.024, 0.148, -0.989], pole: [0.706, -0.701, 0.106], sh: 'soft' }, lean: [0.06, 0, 0], slump: 1, shrug: -0.3 },
    // ごめん: palms together before her chin
    sorry: both({ at: 'chin', pt: 'press', d: [0, -0.060, 0.154], fing: [0.213, 0.900, -0.379], palm: [0.977, -0.197, 0.083], pole: [-0.947, -0.300, -0.112], sh: 'press' }, { pair: 1, lean: [0.09, 0, 0] }),
    excited: both({ at: 'chin', pt: 'palm', d: [-0.068, -0.042, 0.079], fing: [0.635, 0.737, -0.232], palm: [0.191, -0.441, -0.877], pole: [-0.836, -0.536, -0.114], sh: 'fist' }, { lean: [-0.03, 0, 0], bounce: 1 }),
    teasing: { R: { at: 'cheek', pt: 'index', d: [-0.006, -0.005, 0.019], fing: [0.544, 0.664, -0.514], palm: [0.836, -0.482, 0.262], pole: [-0.560, -0.828, 0.044], sh: 'point' }, L: G.fold.L, lean: [0.02, 0, 0.03] },
    // her arms crossed under her bust, chin up
    smug: { top: 'R', R: { at: 'obi', pt: 'palm', d: [0.036, 0.087, 0.041], fing: [0.964, -0.249, -0.090], palm: [-0.116, -0.091, -0.989], pole: [-0.876, 0.477, 0.070], sh: 'soft' }, L: { at: 'obi', pt: 'palm', d: [-0.031, 0.030, 0.002], fing: [-0.973, 0.011, -0.232], palm: [0.233, 0.014, -0.972], pole: [0.949, -0.313, -0.042], sh: 'soft' }, lean: [-0.05, 0, 0], shrug: 0.15 },
    pouting: { R: G.hip.R, L: G.hip.L, lean: [-0.02, 0.16, 0], shrug: 0.35 },
    // やれやれ: palms up, a shrug
    exasperated: both({ at: 'bust', pt: 'palm', d: [-0.205, 0.005, -0.010], fing: [-0.725, 0.181, 0.665], palm: [0.072, 0.979, -0.189], pole: [-0.304, -0.869, -0.391], sh: 'give', mo: 'shrug' }, { slump: 0.2, shrug: 0.6 }),
    // a finger at her temple
    confused: { R: { at: 'temple', pt: 'index', d: [-0.026, 0.004, 0.026], fing: [0.426, 0.772, -0.472], palm: [0.781, -0.577, -0.239], pole: [-0.537, -0.832, 0.141], sh: 'tip', mo: 'scratch' }, L: G.fold.L, lean: [0, 0, 0.03] },
    relieved: { R: { at: 'heart', pt: 'palm', d: [-0.053, 0.005, 0.025], fing: [0.807, 0.488, -0.334], palm: [-0.277, -0.187, -0.943], pole: [-0.866, -0.199, 0.458], sh: 'soft' }, L: G.fold.L, slump: 0.6, shrug: -0.3 },
    // playing with a lock of her hair
    shy: { R: { at: 'cheek', pt: 'index', d: [-0.057, -0.066, 0.005], fing: [0.630, 0.750, -0.202], palm: [0.585, -0.629, -0.512], pole: [-0.593, -0.805, -0.035], sh: 'ring', mo: 'twirl' }, L: G.fold.L, shrug: 0.4, lean: [0.03, 0.08, 0.03] },
    determined: both({ at: 'bust', pt: 'palm', d: [-0.088, 0.001, 0.105], fing: [0.246, 0.847, 0.472], palm: [0.641, 0.223, -0.734], pole: [-0.370, -0.923, -0.104], sh: 'fist', mo: 'pump' }, { lean: [0.04, 0, 0] }),
    // both hands over her heart
    moved: { top: 'L', R: { at: 'heart', pt: 'palm', d: [-0.052, 0.001, 0.021], fing: [0.840, 0.451, -0.301], palm: [-0.192, -0.272, -0.943], pole: [-0.964, 0.184, 0.192], sh: 'soft' }, L: { at: 'heart', pt: 'palm', d: [-0.058, 0.013, 0.071], fing: [-0.821, 0.563, -0.095], palm: [-0.027, -0.204, -0.979], pole: [0.775, -0.431, 0.463], sh: 'soft' }, lean: [-0.02, 0, 0.03] },
    // wiping away a tear with the back of her fingers; the other hand at her chest
    crying: { R: { at: 'cheek', pt: 'knuckle', d: [-0.012, 0.002, 0.023], fing: [0.561, 0.626, -0.541], palm: [-0.059, -0.622, -0.781], pole: [-0.799, -0.600, 0.034], sh: 'loose' }, L: { at: 'bust', pt: 'palm', d: [0.045, 0.030, 0.040], fing: [-0.755, 0.644, 0.126], palm: [-0.125, 0.047, -0.991], pole: [0.751, -0.660, -0.008], sh: 'loose' }, slump: 0.6, shake: 0.5, shrug: 0.5 },
    shocked: both({ at: 'cheek', pt: 'palm', d: [-0.026, -0.064, 0.058], fing: [0.406, 0.774, -0.485], palm: [0.280, -0.611, -0.741], pole: [-0.643, -0.757, -0.116], sh: 'soft' }, { lean: [-0.08, 0, 0], shrug: 1 }),
    // つんつん: her fingertips tapping each other
    nervous: both({ at: 'bust', pt: 'index', d: [-0.001, -0.045, 0.085], fing: [0.946, 0.062, 0.317], palm: [0.239, -0.795, -0.557], pole: [-0.831, -0.533, -0.157], sh: 'point', mo: 'tap' }, { shrug: 0.6, lean: [0.03, 0, 0] }),
    // maru: both arms up in a ring, the fingertips meeting above her head
    correct: both({ at: 'crown', pt: 'middle', d: [-0.002, 0.062, 0.030], fing: [0.800, 0.600, 0], palm: [0.600, -0.800, 0], pole: [-0.966, 0.241, -0.097], sh: 'soft' }, { lean: [-0.03, 0, 0], bounce: 0.6 }),
    // batsu: her hands crossed at the wrists before her chest, the right in front
    wrong: { top: 'R', R: { at: 'bust', pt: 'palm', d: [0.012, 0.085, 0.120], fing: [0.649, 0.757, -0.077], palm: [-0.080, 0.169, 0.982], pole: [-0.762, -0.635, 0.126], sh: 'flat' }, L: { at: 'bust', pt: 'palm', d: [-0.011, 0.093, 0.068], fing: [-0.671, 0.708, 0.220], palm: [-0.144, -0.416, 0.898], pole: [1.000, -0.003, 0], sh: 'flat' }, lean: [0.03, 0, 0] },
    // a hand cupped behind her ear, the palm toward you: 聞こえますか
    listening: { R: { at: 'temple', pt: 'edge', d: [-0.030, -0.052, 0], fing: [0.201, 0.966, 0.161], palm: [0.297, -0.217, 0.930], pole: [-0.976, -0.195, -0.098], sh: 'cup' }, L: G.fold.L, lean: [0.07, 0.10, 0.05] },
    // しーっ: a finger before her lips
    secret: { R: { at: 'mouth', pt: 'index', d: [0.005, 0.006, 0.010], fing: [0.353, 0.667, -0.656], palm: [0.900, -0.433, 0.043], pole: [-0.872, -0.490, 0.008], sh: 'point' }, L: G.fold.L, lean: [0.03, 0, 0.04] },
    grateful: { top: 'R', R: G.fold.R, L: G.fold.L, lean: [0.26, 0, 0] },

    /* ---- しぐさ: gestures Japanese people use (26 Dec; sources in docs/gestures.md) ---- */
    // 手招き: come here, the palm down
    come: { R: { at: 'cheek', pt: 'wrist', d: [-0.115, -0.085, 0.155], fing: [0.060, 0.621, 0.781], palm: [0.060, -0.784, 0.618], pole: [-0.566, -0.808, -0.162], sh: 'soft', mo: 'beckon' }, L: G.fold.L, lean: [0.04, 0.05, 0.03] },
    // 私？: a finger at her own nose
    me: { R: { at: 'breast', pt: 'index', d: [0.002, 0.018, 0.022], fing: [0.978, -0.202, -0.058], palm: [-0.164, -0.560, -0.812], pole: [-0.959, -0.282, -0.006], sh: 'self' }, L: G.fold.L, lean: [-0.03, 0, 0.03] },
    // 違う違う: the hand waved before her face, its thumb side toward her
    no: { R: { at: 'mouth', pt: 'palm', d: [0.002, -0.089, 0.141], fing: [0.104, 0.986, -0.130], palm: [0.940, -0.140, -0.310], pole: [-0.858, -0.506, -0.083], sh: 'flat', mo: 'no' }, L: G.fold.L, lean: [-0.02, 0, 0] },
    // 指折り数える: from an open hand, the thumb folds first
    count: { R: { at: 'cheek', pt: 'palm', d: [-0.095, -0.055, 0.115], fing: [0.020, 0.998, 0.060], palm: [0.199, -0.063, 0.978], pole: [-0.623, -0.778, -0.078], sh: 'open', mo: 'count' }, L: G.fold.L, lean: [0.02, 0.04, 0] },
    // どうぞ: an open hand shows the way
    offer: { R: { at: 'bust', pt: 'palm', d: [-0.205, 0.030, 0.030], fing: [-0.622, 0.301, 0.723], palm: [0.274, 0.948, -0.159], pole: [-0.348, -0.870, -0.348], sh: 'give' }, L: G.fold.L, lean: [0.06, -0.08, -0.02] },
    // いただきます: palms together, a small bow
    itadakimasu: both({ at: 'chin', pt: 'press', d: [0, -0.100, 0.171], fing: [0.213, 0.968, -0.135], palm: [0.977, -0.211, 0.030], pole: [-0.914, -0.403, -0.048], sh: 'press' }, { pair: 1, bow: 0.22 }),
    // バイバイ: a small quick wave, the elbow at her side
    bye: { R: { at: 'cheek', pt: 'palm', d: [-0.130, -0.075, 0.095], fing: [0.030, 0.999, 0.040], palm: [0.059, -0.042, 0.997], pole: [-0.318, -0.908, -0.272], sh: 'open', mo: 'bye' }, L: G.fold.L, lean: [0, 0.04, 0.05] },
    // お辞儀: 敬礼, about 30 degrees
    bow: { top: 'R', R: G.fold.R, L: G.fold.L, bow: 0.52 },
    peace: { R: { at: 'cheek', pt: 'palm', d: [-0.100, -0.050, 0.085], fing: [0.155, 0.987, 0.037], palm: [0.085, -0.050, 0.995], pole: [-0.677, -0.731, -0.078], sh: 'peace' }, L: G.fold.L, lean: [0, 0.05, 0.06] },
    ok: { R: { at: 'cheek', pt: 'palm', d: [-0.115, -0.050, 0.095], fing: [0.040, 0.997, 0.060], palm: [0.198, -0.067, 0.978], pole: [-0.623, -0.778, -0.078], sh: 'ring' }, L: G.fold.L, lean: [0, 0.04, 0.03] },
    // 指切り: her little finger, for a promise
    promise: { R: { at: 'cheek', pt: 'palm', d: [-0.086, -0.090, 0.110], fing: [0.243, 0.964, 0.109], palm: [0.336, 0.022, -0.942], pole: [-0.638, -0.768, -0.061], sh: 'pinky' }, L: G.fold.L, lean: [0.05, 0, 0.04] },
    // 手刀: excuse me, coming through
    excuse: { R: { at: 'chin', pt: 'palm', d: [0.001, -0.084, 0.166], fing: [0.294, 0.899, 0.325], palm: [0.815, -0.057, -0.577], pole: [-0.926, -0.377, -0.002], sh: 'flat', mo: 'chop' }, L: G.fold.L, lean: [0.14, 0, 0] },
    // 万歳
    banzai: both({ at: 'crown', pt: 'palm', d: [-0.215, 0.045, 0.030], fing: [-0.099, 0.994, 0.040], palm: [0.151, -0.024, 0.988], pole: [-0.990, 0.099, -0.099], sh: 'open' }, { lean: [-0.05, 0, 0], bounce: 1 }),
    // 頭をかく: a hand to the back of her head, embarrassed
    awkward: { R: { at: 'temple', pt: 'palm', d: [-0.050, 0.030, -0.135], fing: [0.700, 0.595, -0.394], palm: [0.607, -0.208, 0.767], pole: [-0.966, 0.241, -0.096], sh: 'cup', mo: 'scratch', way: [[-0.25, 1.30, -0.06]] }, L: G.fold.L, lean: [0.03, -0.06, -0.05] }
  };

  /* ---------- measuring her at rest ---------- */
  /* every corner of her as she stands to be measured, read once. Asked for a ray, three.js works out all 72,000 triangles again,
     each time: with 230 rays that froze the page for 6 seconds here and for 25 on his PC; read once, the same rays take a tenth of a second */
  function corners(o) {
    let p = S.solid.get(o); if (p) return p;
    const n = o.geometry.attributes.position.count, v = V3(); p = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) { if (o.getVertexPosition) o.getVertexPosition(i, v); else v.fromBufferAttribute(o.geometry.attributes.position, i); v.applyMatrix4(o.matrixWorld); p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z; }
    S.solid.set(o, p); return p;
  }
  /** The nearest place where a ray meets one of these meshes: { p, n (its outward direction), o } or null. want(name of the material, mesh) says what counts. */
  function meet(meshes, from, dir, want) {
    const ox = from.x, oy = from.y, oz = from.z, dx = dir.x, dy = dir.y, dz = dir.z; let best = Infinity, N = null, on = null;
    for (const o of meshes) {
      const g = o.geometry, ix = g.index && g.index.array, len = ix ? ix.length : g.attributes.position.count, many = Array.isArray(o.material), P = corners(o);
      for (const G of many ? g.groups : [{ start: 0, count: len, materialIndex: 0 }]) {
        const m = many ? o.material[G.materialIndex] : o.material; if (!m || !want(m.name || '', o)) continue;
        const flip = m.side === THREE.BackSide, one = m.side !== THREE.DoubleSide, end = Math.min(len, G.start + G.count);
        for (let i = G.start; i + 2 < end; i += 3) {
          let a = (ix ? ix[i] : i) * 3, b = (ix ? ix[i + 1] : i + 1) * 3, c = (ix ? ix[i + 2] : i + 2) * 3; if (flip) { const q = a; a = c; c = q; }
          const ax = P[a], ay = P[a + 1], az = P[a + 2], e1x = P[b] - ax, e1y = P[b + 1] - ay, e1z = P[b + 2] - az, e2x = P[c] - ax, e2y = P[c + 1] - ay, e2z = P[c + 2] - az;
          const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; let d = dx * nx + dy * ny + dz * nz, s = -1; if (d > 0) { if (one) continue; s = 1; } else if (d < 0) d = -d; else continue;
          const qx = ox - ax, qy = oy - ay, qz = oz - az, u = s * (dx * (qy * e2z - qz * e2y) + dy * (qz * e2x - qx * e2z) + dz * (qx * e2y - qy * e2x)); if (u < 0) continue;
          const w = s * (dx * (e1y * qz - e1z * qy) + dy * (e1z * qx - e1x * qz) + dz * (e1x * qy - e1y * qx)); if (w < 0 || u + w > d) continue;
          const t = -s * (qx * nx + qy * ny + qz * nz) / d; if (t >= 0 && t < best) { best = t; N = [nx, ny, nz]; on = o; }
        }
      }
    }
    return on ? { p: V3(ox + dx * best, oy + dy * best, oz + dz * best), n: V3(N[0], N[1], N[2]).normalize(), o: on } : null;
  }
  function measure() {
    const vrm = S.vrm; S.solid = new Map();
    vrm.humanoid.resetNormalizedPose(); vrm.humanoid.update(); vrm.scene.updateMatrixWorld(true);
    const wp = n => { const b = rb(n); return b ? new THREE.Vector3().setFromMatrixPosition(b.matrixWorld) : null; };
    const J = {};
    for (const n of ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand', 'leftMiddleProximal', 'rightMiddleProximal', 'leftMiddleDistal', 'rightMiddleDistal', 'leftEye', 'rightEye']) J[n] = wp(n);
    S.rest = J;
    for (const s of ['left', 'right']) {
      S.len[s + 'Upper'] = J[s + 'UpperArm'].distanceTo(J[s + 'LowerArm']);
      S.len[s + 'Lower'] = J[s + 'LowerArm'].distanceTo(J[s + 'Hand']);
      S.len[s + 'Palm'] = J[s + 'MiddleProximal'] ? J[s + 'Hand'].distanceTo(J[s + 'MiddleProximal']) : 0.08;
    }
    // the front of her body, felt for with rays (hair and sleeves ignored)
    const meshes = []; vrm.scene.traverse(o => { if (o.isMesh) meshes.push(o); });
    const front = (x, y) => { const h = meet(meshes, V3(x, y, 1.5), V3(0, 0, -1), (m, o) => !/hair/i.test(m) && !/hair/i.test(o.name)); return h ? h.p.z : null; };
    const yW = (J.spine.y + J.chest.y) / 2;
    let bust = { y: J.chest.y, z: -1 };
    for (let y = J.chest.y; y <= J.upperChest.y + 0.02; y += 0.01) { const z = front(0.06, y); if (z !== null && z > bust.z) bust = { y, z }; }
    const face = vrm.scene.getObjectByName('Face');
    let chin = J.neck.y + 0.06, faceZ = J.head.z + 0.09;
    if (face) {
      const box = new THREE.Box3().setFromObject(face, true); chin = Math.max(box.min.y, J.neck.y + 0.03); faceZ = box.max.z;
    }
    const eyeY = J.leftEye ? J.leftEye.y : J.head.y + 0.06;
    const mouthY = chin + (eyeY - chin) * 0.33;
    const zAt = (x, y, fb) => { const z = front(x, y); return z === null ? fb : z; };
    S.lm = {
      obi: V3(0, yW, zAt(0, yW, 0.12)),
      bust: V3(0, bust.y, bust.z),
      heart: V3(0.055, J.upperChest.y + 0.035, zAt(0.055, J.upperChest.y + 0.035, bust.z - 0.03)),
      breast: V3(0, J.upperChest.y + 0.062, zAt(0, J.upperChest.y + 0.062, bust.z - 0.05)),      // the breastbone, where one points to say “me”
      chin: V3(0, chin - 0.005, zAt(0, chin + 0.012, faceZ - 0.02)),
      mouth: V3(0, mouthY, zAt(0, mouthY, faceZ - 0.01)),
      cheek: V3(-0.045, mouthY + 0.02, zAt(-0.045, mouthY + 0.02, faceZ - 0.03)),
      temple: V3(-0.068, eyeY + 0.02, zAt(-0.06, eyeY + 0.01, faceZ - 0.06)),
      nose: null, crown: null,
      side: null, hip: null, out: null
    };
    // where the hand hangs, the hip, and a reach toward you, from the shoulders
    const sh = J.rightUpperArm, la = S.len.rightUpper + S.len.rightLower;
    S.lm.side = V3(sh.x - 0.06, sh.y - la * 0.96, sh.z + 0.02);
    S.lm.hip = V3(-0.13, J.hips.y + 0.034, J.hips.z + 0.036);
    S.lm.nose = V3(0, mouthY, -1); for (let y = mouthY + 0.008; y < eyeY - 0.012; y += 0.003) { const z = front(0, y); if (z !== null && z > S.lm.nose.z) S.lm.nose.set(0, y, z); }
    let top = eyeY + 0.12; vrm.scene.traverse(o => { if (!o.isMesh || !/HAIR/i.test(mname(o)) || !o.getVertexPosition) return; const p = corners(o); for (let i = 1; i < p.length; i += 3) if (p[i] > top) top = p[i]; });
    S.lm.crown = V3(0, top, J.head.z + 0.01);
    S.lm.out = V3(sh.x + 0.05, sh.y - 0.06, sh.z + la * 0.9);
    // finger and thumb curl directions, measured instead of assumed
    S.sign = {};
    for (const s of ['left', 'right']) {
      const b = nb(s + 'IndexProximal'), tip = s + 'IndexDistal';
      if (!b) continue;
      const y0 = wp(tip).y; b.rotation.z = 0.4; vrm.humanoid.update(); vrm.scene.updateMatrixWorld(true);
      S.sign[s] = wp(tip).y < y0 ? 1 : -1; b.rotation.z = 0; vrm.humanoid.update(); vrm.scene.updateMatrixWorld(true);
    }
    // the chest (arms) frame: positions relative to the upper chest joint
    S.origin = J.upperChest.clone();
    const ucn = nb('upperChest') || nb('chest'); if (ucn) { ucn.updateWorldMatrix(true, false); S.ucRest = ucn.matrixWorld.clone(); }
    S.cheeks = [];
    const faceObj = vrm.scene.getObjectByName('Face');
    if (faceObj) {
      // her irises (the eye bones are the eyeballs' pivots, 2 cm in from the irises: a blush placed from them lands beside her nose)
      const ir = [[0, 0, 0, 0], [0, 0, 0, 0]], q = V3(); faceObj.updateWorldMatrix(true, true);
      faceObj.traverse(o => {
        if (!o.isMesh || !/Iris/i.test(mname(o))) return;
        const pa = o.geometry.attributes.position;
        for (let i = 0; i < pa.count; i++) { q.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); const a = ir[q.x < 0 ? 0 : 1]; a[0] += q.x; a[1] += q.y; a[2] += q.z; a[3]++; }
      });
      const eyes = ir.every(a => a[3] > 0) ? ir.map(a => V3(a[0] / a[3], a[1] / a[3], a[2] / a[3]))
                 : (J.leftEye && J.rightEye ? [J.rightEye, J.leftEye].map(e => V3(e.x * 2.4, e.y - 0.007, 0)) : []);
      const skin = (m, o) => !/Eye|Brow|Mouth|Iris|Highlight/i.test(mname(o)), parts = []; faceObj.traverse(o => { if (o.isMesh) parts.push(o); });
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const g = cv.getContext('2d');
      const gr = g.createRadialGradient(64, 32, 2, 64, 32, 62); gr.addColorStop(0, 'rgba(255,105,140,0.95)'); gr.addColorStop(0.5, 'rgba(255,120,150,0.6)'); gr.addColorStop(1, 'rgba(255,140,170,0)');
      g.save(); g.scale(1, 0.5); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill(); g.restore();
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      S.blushMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      S.blushM = []; const head = rb('head');
      for (const e of eyes) {
        // the blush: an oval just under each eye, centred a little outside the iris, draped onto the skin of her cheek
        const hit = meet(parts, V3(e.x * 1.13, e.y - 0.036, 1.5), V3(0, 0, -1), skin); if (!hit) continue;
        const n = hit.n.lerp(V3(0, 0, 1), 0.35).normalize();
        S.cheeks.push({ p: hit.p.clone(), n });
        const geo = new THREE.PlaneGeometry(0.062, 0.03, 12, 6), m = new THREE.Mesh(geo, S.blushMat);
        m.position.copy(hit.p); m.lookAt(hit.p.clone().add(n)); m.updateMatrixWorld(true);
        const pa = geo.attributes.position, w = V3(), inv = m.matrixWorld.clone().invert(), back = n.clone().negate();
        for (let i = 0; i < pa.count; i++) {
          w.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld); const h = meet(parts, w.clone().addScaledVector(n, 0.03), back, skin);
          if (h) { w.copy(h.p).addScaledVector(n, 0.0012).applyMatrix4(inv); pa.setXYZ(i, w.x, w.y, w.z); }
        }
        pa.needsUpdate = true; geo.computeBoundingSphere();
        m.renderOrder = 5; m.name = 'KBlush'; m.visible = false; vrm.scene.add(m); if (head) head.attach(m); S.blushM.push(m);
      }
    }
  }

  /* ---------- her hands, measured: where each joint sits, seen from the wrist ---------- */
  function measureHands() {
    S.off = {}; S.caps = {};
    for (const s of SIDES) {
      const w = FULL[s], sx = s === 'L' ? 1 : -1, F = [];
      for (const f of ['Index', 'Middle', 'Ring', 'Little']) {
        const a = nb(w + f + 'Proximal'), b = nb(w + f + 'Intermediate'), c = nb(w + f + 'Distal'); if (!a || !b || !c) throw new Error('no fingers');
        F.push({ p: a.position.clone(), a: b.position.clone(), b: c.position.clone(), t: V3(sx * (f === 'Little' ? 0.0145 : 0.0175), 0, 0) });
      }
      const tm = nb(w + 'ThumbMetacarpal'), tp = nb(w + 'ThumbProximal'), td = nb(w + 'ThumbDistal');
      S.off[s] = { f: F, t: { p: tm.position.clone(), a: tp.position.clone(), b: td.position.clone(), t: td.position.clone().normalize().multiplyScalar(0.0185) } };
      S.caps[s] = { n: 0, a: new Float32Array(20 * 8), wa: new Float32Array(20 * 8), pt: {} };
    }
  }
  /* how far her kimono and obi stand out, front and back, at every centimetre, and how wide she is at each height */
  const ARMS = /^J_(Bip|Sec)_[LR]_.*(UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little|Sleeve)/;
  function bodyMap() {
    const M = { x0: -0.24, y0: 0.62, c: 0.01, nx: 49, ny: 60 }, N = M.nx * M.ny, f = new Float32Array(N).fill(-9), b = new Float32Array(N).fill(9), v = V3();
    S.vrm.scene.traverse(o => {
      if (!o.isSkinnedMesh || !/CLOTH_0[12]|KH_Obi|KH_Cord|KH_Jewel/.test(mname(o)) || /^KCloth/.test(o.name)) return;
      const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, mb = o.skeleton.bones, arm = mb.map(q => ARMS.test(q.name)), p = corners(o);
      for (let i = 0; i < g.attributes.position.count; i++) {
        let w = 0; for (let k = 0; k < 4; k++) if (arm[si.getComponent(i, k)]) w += sw.getComponent(i, k); if (w > 0.25) continue;
        v.set(p[i * 3], p[i * 3 + 1] - S.vrm.scene.position.y, p[i * 3 + 2]);
        const ix = Math.round((v.x - M.x0) / M.c), iy = Math.round((v.y - M.y0) / M.c); if (ix < 0 || iy < 0 || ix >= M.nx || iy >= M.ny) continue;
        const k = iy * M.nx + ix; if (v.z > f[k]) f[k] = v.z; if (v.z < b[k]) b[k] = v.z;
      }
    });
    for (let pass = 0; pass < 4; pass++) {           // close the gaps between vertices
      const f2 = f.slice(), b2 = b.slice();
      for (let iy = 0; iy < M.ny; iy++) for (let ix = 0; ix < M.nx; ix++) {
        const k = iy * M.nx + ix; let n = 0, mf = -9, mb = 9;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = ix + dx, y = iy + dy; if (x < 0 || y < 0 || x >= M.nx || y >= M.ny) continue; const j = y * M.nx + x; if (f[j] > -9) { n++; mf = Math.max(mf, f[j]); mb = Math.min(mb, b[j]); } }
        if (f[k] <= -9 && n >= 4) { f2[k] = mf; b2[k] = mb; } else if (f[k] > -9 && pass === 3) { f2[k] = Math.max(f[k], mf - 0.012); }
      }
      f.set(f2); b.set(b2);
    }
    M.half = new Float32Array(M.ny); M.cz = new Float32Array(M.ny);
    for (let iy = 0; iy < M.ny; iy++) { let h = 0, zf = -9, zb = 9; for (let ix = 0; ix < M.nx; ix++) { const k = iy * M.nx + ix; if (f[k] > -9) { h = Math.max(h, Math.abs(M.x0 + ix * M.c)); zf = Math.max(zf, f[k]); zb = Math.min(zb, b[k]); } } M.half[iy] = h; M.cz[iy] = zf > -9 ? (zf + zb) / 2 : 0; }
    M.wide = [1, 2].map(R => {                       // as a finger meets it, and as a forearm does
      const F = f.slice(), B = b.slice(); for (let iy = 0; iy < M.ny; iy++) for (let ix = 0; ix < M.nx; ix++) { const k = iy * M.nx + ix; if (f[k] <= -9) continue; for (let dy = -R; dy <= R; dy += R) for (let dx = -R; dx <= R; dx += R) { const x = ix + dx, y = iy + dy; if (x < 0 || y < 0 || x >= M.nx || y >= M.ny) continue; const j = y * M.nx + x; if (f[j] > -9) { F[k] = Math.max(F[k], f[j] - (dx || dy ? 0.004 : 0)); B[k] = Math.min(B[k], b[j]); } } }
      return { f: F, b: B };
    });
    M.f = f; M.b = b; S.fm = M;
  }
  /* a shell round her head: how far her face and hair reach in every direction, in her head's own frame */
  function headShell() {
    const c = S.rest.head.clone().add(V3(0, 0.075, -0.015)), H = { c, na: 48, ne: 24, r: new Float32Array(48 * 24) }, v = V3(), low = S.lm.chin.y - 0.02;
    S.vrm.scene.traverse(o => {
      if (!o.isMesh || !/HAIR|Face_00_SKIN/i.test(mname(o)) || !o.getVertexPosition) return;
      const p = corners(o);
      for (let i = 0; i < p.length; i += 3) {
        v.set(p[i], p[i + 1] - S.vrm.scene.position.y, p[i + 2]); if (v.y < low) continue; v.sub(c);
        const r = v.length(), a = Math.atan2(v.x, v.z), e = Math.asin(Math.max(-1, Math.min(1, v.y / (r || 1))));
        const ia = Math.min(H.na - 1, Math.floor((a / Math.PI + 1) / 2 * H.na)), ie = Math.min(H.ne - 1, Math.floor((e / Math.PI + 0.5) * H.ne)), k = ie * H.na + ia; if (r > H.r[k]) H.r[k] = r;
      }
    });
    for (let pass = 0; pass < 3; pass++) { const q = H.r.slice(); for (let e = 0; e < H.ne; e++) for (let a = 0; a < H.na; a++) { const k = e * H.na + a; if (H.r[k] > 0) continue; let m = 0, n = 0; for (const [de, da] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const e2 = e + de; if (e2 < 0 || e2 >= H.ne) continue; const r = H.r[e2 * H.na + (a + da + H.na) % H.na]; if (r > 0) { m += r; n++; } } if (n) q[k] = m / n; } H.r.set(q); }
    S.shell = H;
  }
  const shellAt = v => {      // the shell's radius in the direction of v (already seen from its centre)
    const H = S.shell, r = v.length() || 1e-6, a = (Math.atan2(v.x, v.z) / Math.PI + 1) / 2 * H.na - 0.5, e = Math.max(0, Math.min(H.ne - 1.001, (Math.asin(Math.max(-1, Math.min(1, v.y / r))) / Math.PI + 0.5) * H.ne - 0.5));
    const a0 = Math.floor(a), e0 = Math.floor(e), u = a - a0, w = e - e0, at = (i, j) => H.r[Math.min(H.ne - 1, j) * H.na + ((i % H.na) + H.na) % H.na];
    return (at(a0, e0) * (1 - u) + at(a0 + 1, e0) * u) * (1 - w) + (at(a0, e0 + 1) * (1 - u) + at(a0 + 1, e0 + 1) * u) * w;
  };

  /* ---------- a hand's state: 37 numbers. 0 wrist or contact point, 3 fingers' direction, 6 palm's direction, 9 elbow's pole,
     12 the fingers' bends (4 × 3), 24 their lean (4), 28 the thumb (3 directions) ---------- */
  const N = 37, GROUP = [[0, 3, 9.6, 0.90, 0], [3, 9, 9.0, 0.82, 0.03], [9, 12, 7.5, 0.95, 0], [12, 28, 13, 0.76, 0.07], [28, 37, 12, 0.80, 0.05]];   // from, to, speed, damping, delay (s)
  const shapeOf = sh => typeof sh === 'string' ? SHAPES[sh] : sh;
  function putShape(a, sh) {
    const H = shapeOf(sh), th = typeof H.th === 'string' ? TH[H.th] : H.th;
    for (let i = 0; i < 4; i++) { for (let j = 0; j < 3; j++) a[12 + i * 3 + j] = H.f[i][j]; a[24 + i] = H.sp[i]; }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) a[28 + i * 3 + j] = th[i][j];
    return a;
  }
  const q_ = () => new THREE.Quaternion(), TQ = {};
  const AX = {};
  const basisQ = (x, y) => {   // a rotation whose local X goes to x and Y to y (made square)
    const X = x.clone().normalize(), Z = new THREE.Vector3().crossVectors(X, y).normalize(), Y = new THREE.Vector3().crossVectors(Z, X);
    return q_().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  };
  const handQ = (s, fing, palm) => { const fd = fing.clone().normalize(), pn = palm.clone().sub(fd.clone().multiplyScalar(palm.dot(fd))).normalize(); return basisQ(fd, pn.negate()).multiply(basisQ(V3(s === 'L' ? 1 : -1, 0, 0), V3(0, 1, 0)).invert()); };

  /* the fingers of one hand bent to its state: sets the bones (if asked) and the capsules, seen from the wrist */
  function fingers(s, a, set) {
    const O = S.off[s], C = S.caps[s], sx = s === 'L' ? 1 : -1, sg = S.sign[FULL[s]] || 1, w = FULL[s], Y = AX.y, Z = AX.z; let n = 0;
    const put = (p, r, q, r2) => { const o = n * 8, A = C.a; A[o] = p.x; A[o + 1] = p.y; A[o + 2] = p.z; A[o + 3] = r; A[o + 4] = q.x; A[o + 5] = q.y; A[o + 6] = q.z; A[o + 7] = r2; n++; };
    const flesh = q => V3(0, -0.004, 0).applyQuaternion(q);
    ['Index', 'Middle', 'Ring', 'Little'].forEach((f, i) => {
      const o = O.f[i], k = [1, 1.02, 0.97, 0.86][i];
      const l0 = q_().setFromAxisAngle(Y, -sx * a[24 + i]).multiply(q_().setFromAxisAngle(Z, sg * a[12 + i * 3])), l1 = q_().setFromAxisAngle(Z, sg * a[13 + i * 3]), l2 = q_().setFromAxisAngle(Z, sg * a[14 + i * 3]);
      if (set) { nb(w + f + 'Proximal').quaternion.copy(l0); nb(w + f + 'Intermediate').quaternion.copy(l1); nb(w + f + 'Distal').quaternion.copy(l2); }
      const q1 = l0, q2 = l0.clone().multiply(l1), q3 = q2.clone().multiply(l2), j0 = o.p.clone(), j1 = j0.clone().add(o.a.clone().applyQuaternion(q1)), j2 = j1.clone().add(o.b.clone().applyQuaternion(q2)), t = j2.clone().add(o.t.clone().applyQuaternion(q3));
      put(V3(sx * 0.010, -0.003, o.p.z * 0.75 + (i === 0 ? 0.002 : 0)), 0.0165, V3(o.p.x, o.p.y - 0.004, o.p.z), 0.0108 * k);     // the palm, under this finger
      put(j0.clone().add(flesh(q1)), 0.0102 * k, j1.clone().add(flesh(q1)), 0.0088 * k);
      put(j1.clone().add(flesh(q2)), 0.0086 * k, j2.clone().add(flesh(q2)), 0.0076 * k);
      put(j2.clone().add(flesh(q3)), 0.0076 * k, t.clone().add(flesh(q3)), 0.0062 * k);
      if (i === 0) { C.pt.index = t.clone().add(V3(sx * 0.0055, -0.004, 0).applyQuaternion(q3)); C.pt.pad = j2.clone().add(V3(sx * 0.012, -0.0105, 0).applyQuaternion(q3)); C.pt.knuckle = j1.clone().add(V3(sx * 0.004, -0.004, 0.009).applyQuaternion(q2)); }
      if (i === 1) C.pt.middle = t.clone().add(V3(sx * 0.0055, -0.004, 0).applyQuaternion(q3));
    });
    // the thumb: its three bones turned to their directions one after the other
    const d = i => V3(a[28 + i * 3] * sx, a[29 + i * 3], a[30 + i * 3]).normalize(), T0 = O.t, rm = T0.a.clone().normalize(), rp = T0.b.clone().normalize();
    const m0 = q_().setFromUnitVectors(rm, d(0)), m1 = q_().setFromUnitVectors(rp.clone().applyQuaternion(m0), d(1)).multiply(m0), m2 = q_().setFromUnitVectors(rp.clone().applyQuaternion(m1), d(2)).multiply(m1);
    if (set) { nb(w + 'ThumbMetacarpal').quaternion.copy(m0); nb(w + 'ThumbProximal').quaternion.copy(m0.clone().invert().multiply(m1)); nb(w + 'ThumbDistal').quaternion.copy(m1.clone().invert().multiply(m2)); }
    const t0 = T0.p.clone(), t1 = t0.clone().add(T0.a.clone().applyQuaternion(m0)), t2 = t1.clone().add(T0.b.clone().applyQuaternion(m1)), t3 = t2.clone().add(T0.t.clone().applyQuaternion(m2));
    put(t0, 0.0140, t1, 0.0112); put(t1, 0.0108, t2, 0.0092); put(t2, 0.0092, t3, 0.0066);
    C.pt.thumb = t3; C.pt.palm = V3(sx * 0.050, -0.0195, 0); C.pt.press = V3(sx * 0.050, -0.0161, 0);      /* the plane between two pressed palms: 12° off the hand, from the ball of the thumb (4 mm into its flesh) to the fingertips */ C.pt.back = V3(sx * 0.050, 0.0135, 0); C.pt.edge = V3(sx * 0.062, -0.004, 0.034); C.pt.wrist = V3(0, 0, 0); C.n = n;
  }

  /* one arm: the wrist at W, the hand turned to its directions, the elbow toward its pole. In the frame of her chest at rest */
  function arm(s, a, W, shrug) {
    const sx = s === 'L' ? 1 : -1, J = S.rest, w = FULL[s], L1 = S.len[w + 'Upper'], L2 = S.len[w + 'Lower'], restDir = V3(sx, 0, 0);
    const shJ = J[w + 'Shoulder'] || J[w + 'UpperArm'], up0 = W.clone().sub(J[w + 'UpperArm']).normalize().y;
    const shq = q_().setFromAxisAngle(AX.z, sx * (shrug * 0.12 + 0.34 * smooth((up0 + 0.1) / 1.1)));        // her shoulder rises with a raised arm
    const Sp = J[w + 'UpperArm'].clone().sub(shJ).applyQuaternion(shq).add(shJ);
    const d0 = W.clone().sub(Sp), dist = THREE.MathUtils.clamp(d0.length(), Math.abs(L1 - L2) + 0.035, L1 + L2 - 0.004), u = d0.normalize();
    const al = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(L1 * L1 - al * al, 0));
    const pole = V3(a[9], a[10], a[11]).normalize(), v = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))); if (v.lengthSq() < 1e-6) v.set(0, -1, 0); v.normalize();
    const E = Sp.clone().addScaledVector(u, al).addScaledVector(v, h), Hd = Sp.clone().addScaledVector(u, dist), up = E.clone().sub(Sp).normalize(), fore = Hd.clone().sub(E).normalize();
    const bend = V3().crossVectors(up, fore), restBend = V3().crossVectors(restDir, AX.z), nrm = bend.lengthSq() > 1e-6 ? bend.normalize() : V3().crossVectors(up, v).normalize();
    const Qup = basisQ(up, V3().crossVectors(nrm, up)).multiply(basisQ(restDir, V3().crossVectors(restBend.clone().normalize(), restDir)).invert());
    const qLowL = q_().setFromAxisAngle(restBend.clone().normalize(), up.angleTo(fore)), Qf = Qup.clone().multiply(qLowL), Qh = handQ(s, V3(a[3], a[4], a[5]), V3(a[6], a[7], a[8]));
    // the hand against the forearm: its turn about the arm goes to the forearm, the rest is the wrist's, within its reach
    const rel = Qf.clone().invert().multiply(Qh), tw = 2 * Math.atan2(rel.x * sx, rel.w), twist = THREE.MathUtils.clamp(Math.atan2(Math.sin(tw), Math.cos(tw)), -2.3, 2.3);
    const qTw = q_().setFromAxisAngle(restDir, twist * 0.88), qLow = qLowL.clone().multiply(qTw), Qf2 = Qup.clone().multiply(qLow);
    let qHand = Qf2.clone().invert().multiply(Qh); const ang = 2 * Math.acos(Math.min(1, Math.abs(qHand.w))); S.bend[s] = ang;
    if (ang > 1.45) qHand = q_().slerp(qHand, 1.45 / ang);
    const A = S.arm[s]; A.sh = shq; A.up = shq.clone().invert().multiply(Qup); A.lo = qLow; A.ha = qHand; A.E = E; A.W = Hd; A.S = Sp; A.Q = Qf2.multiply(qHand);
    // the hand's capsules, where they are now
    const C = S.caps[s], p = V3(); for (let i = 0; i < C.n; i++) for (const o of [i * 8, i * 8 + 4]) { p.set(C.a[o], C.a[o + 1], C.a[o + 2]).applyQuaternion(A.Q).add(Hd); C.wa[o] = p.x; C.wa[o + 1] = p.y; C.wa[o + 2] = p.z; C.wa[o + 3] = C.a[o + 3]; }
    return A;
  }
  const setArm = s => { const A = S.arm[s], w = FULL[s]; nb(w + 'Shoulder') && nb(w + 'Shoulder').quaternion.copy(A.sh); nb(w + 'UpperArm').quaternion.copy(A.up); nb(w + 'LowerArm').quaternion.copy(A.lo); nb(w + 'Hand').quaternion.copy(A.ha); };

  /* where her waist and hips have gone, seen from her chest at rest (she leans and bows from the waist): a turn and a shift */
  function lowFrame(hips, up) {
    if (!hips || !up || !S.ucRest || !S.hipRest) return null;
    hips.updateWorldMatrix(true, false); up.updateWorldMatrix(true, false);
    const M = new THREE.Matrix4(), I = new THREE.Matrix4();
    M.copy(S.ucRest).multiply(I.copy(up.matrixWorld).invert()).multiply(hips.matrixWorld).multiply(I.copy(S.hipRest).invert());
    const p = V3(), q = q_(), k = V3(); M.decompose(p, q, k); return { p, q, i: q.clone().invert() };
  }
  /* ---------- keeping apart ---------- */
  // the nearest points of two segments a→b (in A at i) and c→d (in B at j); returns the overlap and the way apart
  const near = { o: 0, x: 0, y: 0, z: 0 };
  function capcap(A, i, B, j) {
    const ax = A[i], ay = A[i + 1], az = A[i + 2], ux = A[i + 4] - ax, uy = A[i + 5] - ay, uz = A[i + 6] - az, cx = B[j], cy = B[j + 1], cz = B[j + 2], vx = B[j + 4] - cx, vy = B[j + 5] - cy, vz = B[j + 6] - cz, wx = ax - cx, wy = ay - cy, wz = az - cz;
    const aa = ux * ux + uy * uy + uz * uz, bb = ux * vx + uy * vy + uz * vz, cc = vx * vx + vy * vy + vz * vz, dd = ux * wx + uy * wy + uz * wz, ee = vx * wx + vy * wy + vz * wz, den = aa * cc - bb * bb;
    let sN = den > 1e-12 ? (bb * ee - cc * dd) / den : 0; sN = sN < 0 ? 0 : sN > 1 ? 1 : sN;
    let t = cc > 1e-12 ? (bb * sN + ee) / cc : 0; if (t < 0) { t = 0; sN = aa > 1e-12 ? Math.max(0, Math.min(1, -dd / aa)) : 0; } else if (t > 1) { t = 1; sN = aa > 1e-12 ? Math.max(0, Math.min(1, (bb - dd) / aa)) : 0; }
    const dx = ax + ux * sN - cx - vx * t, dy = ay + uy * sN - cy - vy * t, dz = az + uz * sN - cz - vz * t, d = Math.sqrt(dx * dx + dy * dy + dz * dz), r = A[i + 3] + (A[i + 7] - A[i + 3]) * sN + B[j + 3] + (B[j + 7] - B[j + 3]) * t;
    near.o = r - d; if (d > 1e-7) { near.x = dx / d; near.y = dy / d; near.z = dz / d; } else { near.x = 0; near.y = 0; near.z = 1; } near.d = d; return near.o;
  }
  const GIVE = 0.0045;      // pressed together, two palms give way this much: flesh, not stone
  const SLEEVE = 0.043, foreA = { R: new Float32Array(8), L: new Float32Array(8) };
  function foreCap(s, pair) { const A = S.arm[s], f = foreA[s]; f[0] = A.E.x; f[1] = A.E.y; f[2] = A.E.z; f[3] = SLEEVE; const k = 0.94; f[4] = A.E.x + (A.W.x - A.E.x) * k; f[5] = A.E.y + (A.W.y - A.E.y) * k; f[6] = A.E.z + (A.W.z - A.E.z) * k; f[7] = pair ? 0.017 : SLEEVE * 0.86; return f; }       // laid together, her wrists press the cuffs flat
  // how deep a ball sits in her body, and the way out: forward, or to the side where that is nearer
  function bodyOut(x, y, z, r, out) {
    const M = S.fm, fx = (x - M.x0) / M.c, fy = (y - M.y0) / M.c, ix = Math.floor(fx), iy = Math.floor(fy); if (ix < 0 || iy < 0 || ix >= M.nx - 1 || iy >= M.ny - 1) return 0;
    const half = M.half[iy] + (M.half[iy + 1] - M.half[iy]) * (fy - iy); if (half < 0.02) return 0; const side = half + r - Math.abs(x); if (side <= 0) return 0;
    // the surface before and behind, taken over the ball's own width; read between the centimetres, so that a hand near a slope never jumps
    const D = M.wide[r > 0.0245 ? 1 : 0]; let zf = 0, zb = 0, n = 0; const u = fx - ix, w = fy - iy;
    for (let c = 0; c < 4; c++) { const k = (iy + (c >> 1)) * M.nx + ix + (c & 1); if (D.f[k] <= -9) continue; const q = (c & 1 ? u : 1 - u) * (c >> 1 ? w : 1 - w); zf += D.f[k] * q; zb += D.b[k] * q; n += q; }
    if (n < 1e-6) return 0; zf /= n; zb /= n;
    if (zf <= -9 || z > zf + r || z < zb - r) return 0;
    const f = zf + r - z, b = z - zb + r; out.set(0, 0, 0);
    if (side < f && side < b) { out.x = x < 0 ? -side : side; return side; } if (b < f) { out.z = -b; return b; } out.z = f; return f;
  }
  function apart(P, W, shrug, headQ) {
    const v = V3(), o = V3(), hq = headQ ? headQ.clone().invert() : null, piv = S.rest.neck; S.push = { R: 0, L: 0 };
    for (let it = 0; it < 9 && S.push.R < 0.14 && S.push.L < 0.14; it++) {
      let moved = false; const mv = { R: V3(), L: V3() };
      for (const s of SIDES) {
        const A = S.arm[s], C = S.caps[s]; if (P.back[s]) continue; let best = 0; const bv = V3();
        const F = S.low, ball = (x, y, z, r) => { let d; if (F && y < 0.93) { v.set(x, y, z).sub(F.p).applyQuaternion(F.i); d = bodyOut(v.x, v.y, v.z, r, o); if (d > best) o.applyQuaternion(F.q); } else d = bodyOut(x, y, z, r, o); if (d > best) { best = d; bv.copy(o); } };
        for (const [k, r] of [[0.45, 0.031], [0.75, 0.030], [0.97, 0.028]]) ball(A.E.x + (A.W.x - A.E.x) * k, A.E.y + (A.W.y - A.E.y) * k, A.E.z + (A.W.z - A.E.z) * k, r);
        // a forearm in the way: her elbow swings clear first, and her hand stays where it is meant to be
        if (best > 0.0012 && it < 5) {
          const a = P[s], ax = A.W.clone().sub(A.S), m = A.S.clone().addScaledVector(ax, A.E.clone().sub(A.S).dot(ax) / (ax.lengthSq() || 1)), e = A.E.clone().sub(m).addScaledVector(bv, 1.7); if (e.lengthSq() > 1e-6) { e.normalize(); a[9] = e.x; a[10] = e.y; a[11] = e.z; arm(s, a, W[s], shrug); moved = true; }
          best = 0; bv.set(0, 0, 0);
        }
        for (let i = 0; i < C.n; i++) { const q = i * 8; ball(C.wa[q + 4], C.wa[q + 5], C.wa[q + 6], C.wa[q + 7]); if (i % 4 === 0) ball(C.wa[q], C.wa[q + 1], C.wa[q + 2], C.wa[q + 3]); }
        if (best > 0.0012) { mv[s].add(bv); }
        // her face and hair
        best = 0; const tip = P.tip && P.tip[s]; for (let i = 0; i < C.n; i++) for (const k of [0, 0.5, 1]) { if (tip && (i === tip || i === tip + 1)) continue;      /* the finger that is meant to touch her face */ const q = i * 8, r = C.wa[q + 3] + (C.wa[q + 7] - C.wa[q + 3]) * k; v.set(C.wa[q] + (C.wa[q + 4] - C.wa[q]) * k, C.wa[q + 1] + (C.wa[q + 5] - C.wa[q + 1]) * k, C.wa[q + 2] + (C.wa[q + 6] - C.wa[q + 2]) * k); if (hq) v.sub(piv).applyQuaternion(hq).add(piv); if (v.y < S.lm.chin.y - 0.004) continue; v.sub(S.shell.c); const l = v.length(), d = shellAt(v) + r - l; if (d > best && l > 1e-4) { best = d; bv.copy(v).multiplyScalar(d / l); if (hq) bv.applyQuaternion(headQ); } }
        if (best > 0.0012) mv[s].add(bv);
      }
      if (P.pair) { const m = mv.R.lengthSq() > mv.L.lengthSq() ? mv.R : mv.L; mv.R.copy(m); mv.L.copy(m); }      // hands laid together stay together
      if (mv.R.lengthSq() + mv.L.lengthSq() > 1e-7) { for (const s of SIDES) { W[s].add(mv[s]); S.push[s] += mv[s].length(); if (mv[s].lengthSq() > 0) arm(s, P[s], W[s], shrug); } moved = true; }
      // the two hands, and each hand against the other's sleeve
      if (!P.back.R && !P.back.L) {
        const A = S.caps.L, B = S.caps.R; let best = 0, k = 0.55; const bv = V3();
        if (S.arm.L.W.distanceTo(S.arm.R.W) < 0.36) for (let i = 0; i < A.n; i++) for (let j = 0; j < B.n; j++) if (capcap(A.wa, i * 8, B.wa, j * 8) - (P.pair ? GIVE : 0) > best) { best = near.o - (P.pair ? GIVE : 0); bv.set(near.x, near.y, near.z); }
        const fl = foreCap('L', P.pair), fr = foreCap('R', P.pair);
        for (let j = 0; j < B.n; j++) if (capcap(fl, 0, B.wa, j * 8) > best) { best = near.o; bv.set(near.x, near.y, near.z); }
        for (let i = 0; i < A.n; i++) if (capcap(A.wa, i * 8, fr, 0) > best) { best = near.o; bv.set(near.x, near.y, near.z); }
        if (capcap(fl, 0, fr, 0) > best) { best = near.o; bv.set(near.x, near.y, near.z); k = 0.7; }
        if (best > 0.0008) { W.L.addScaledVector(bv, best * k); W.R.addScaledVector(bv, -best * k); S.push.L += best * k; S.push.R += best * k; arm('L', P.L, W.L, shrug); arm('R', P.R, W.R, shrug); moved = true; }
      }
      if (!moved) break;
    }
  }

  /* ---------- a gesture laid out on her body: where each wrist has to be so that the named point of the hand is where it belongs ---------- */
  const ONFACE = ['chin', 'mouth', 'nose', 'cheek', 'temple', 'crown'], PAIR = ['cheek', 'temple', 'hip', 'side', 'out'];
  const LOOSE = new Set(['welcome', 'explain', 'strict', 'exasperated', 'encouraging', 'comfort', 'offer', 'come', 'count', 'bye', 'peace', 'ok']);   // hands in the air: these move with her words
  function bake(mood) {
    const g = GEST[mood] || GEST.neutral, P = { mood, g, back: {}, face: {}, low: {}, tip: {}, loose: LOOSE.has(mood), pair: !!g.pair };
    for (const s of SIDES) {
      const h = g[s], lm = S.lm[h.at] || S.lm.obi, m = s === 'L' && PAIR.includes(h.at) ? -1 : 1, a = putShape(new Float32Array(N), h.sh), fg = V3(...h.fing).normalize(), pm = V3(...h.palm).normalize(), pl = V3(...h.pole).normalize();
      fingers(s, a, false); const p = V3(lm.x * m + h.d[0], lm.y + h.d[1], lm.z + h.d[2]).sub(S.caps[s].pt[h.pt || 'wrist'].clone().applyQuaternion(handQ(s, fg, pm)));
      p.toArray(a, 0); fg.toArray(a, 3); pm.toArray(a, 6); pl.toArray(a, 9);
      P[s] = a; P.back[s] = !!h.back; P.face[s] = ONFACE.includes(h.at); P.tip[s] = P.face[s] ? (h.pt === 'index' ? 2 : h.pt === 'knuckle' ? 1 : 0) : 0; P.low[s] = !h.back && ['obi', 'hip', 'side'].includes(h.at) && lm.y + h.d[1] < 0.93;
    }
    if (!g.top && g.L === G.fold.L) g.top = 'R';
    P.b = [(g.lean || [0, 0, 0])[0], (g.lean || [0, 0, 0])[1], (g.lean || [0, 0, 0])[2], g.shrug || 0, g.slump || 0];
    return P;
  }
  const start = P => { S.P = P; S.O = P; for (const s of SIDES) { S.x[s] = P[s].slice(); S.v[s] = new Float32Array(N); } S.bx = P.b.slice(); S.bv = [0, 0, 0, 0, 0]; S.arc = { R: 0, L: 0 }; S.way = { R: [], L: [] }; };
  // a repeated movement comes in bursts: on for a while, then a rest, then again a little smaller
  const burst = (t, on, every) => { const k = t % every; return (t < every ? 1 : 0.6) * smooth(k / 0.2) * (1 - smooth((k - on) / 0.4)); };
  const LOOP = {
    wave(a, s, t) { const k = burst(t, 2.3, 5.6) + 0.1, f = t * 8.2; a[0] += 0.028 * Math.sin(f) * k; a[3] += 0.30 * Math.sin(f - 0.55) * k; },
    bye(a, s, t) { const k = burst(t, 1.8, 4.6) + 0.06, f = t * 13; a[0] += 0.010 * Math.sin(f) * k; a[3] += 0.34 * Math.sin(f - 0.5) * k; },
    no(a, s, t) { const k = burst(t, 1.7, 4.4), f = t * 11; a[0] += 0.032 * Math.sin(f) * k; a[3] += 0.15 * Math.sin(f - 0.5) * k; },
    beckon(a, s, t) { const k = burst(t, 2.5, 5), c = (1 - Math.cos(t * 9.2)) / 2 * k; for (let i = 0; i < 4; i++) { a[12 + i * 3] += 0.85 * c; a[13 + i * 3] += 0.75 * c; a[14 + i * 3] += 0.30 * c; } a[4] -= 0.80 * c; a[8] -= 0.30 * c; a[7] -= 0.2 * c; },
    clap(a, s, t) { const k = 1 - smooth((t - 1.7) / 0.5), c = (1 - Math.cos(t * 13)) / 2 * k; a[0] += (s === 'R' ? -1 : 1) * 0.042 * c; },
    pump(a, s, t) { a[1] += Math.max(0, Math.sin(t * 7)) * 0.034 * Math.max(0, 1 - t / 2); },
    wag(a, s, t) { const k = burst(t, 1.9, 5.2), f = t * 7.6; a[0] += 0.010 * Math.sin(f) * k; a[3] += 0.20 * Math.sin(f - 0.4) * k; },
    pat(a, s, t) { const k = burst(t, 3.2, 6), c = (1 - Math.cos(t * 6.4)) / 2 * k; a[1] += 0.026 * c; a[4] += 0.20 * c; },
    shrug(a, s, t) { a[1] += 0.020 * burst(t, 1.0, 5); },
    scratch(a, s, t) { const k = burst(t, 1.3, 4.6), f = Math.sin(t * 17); a[12] += 0.10 * f * k; a[13] += 0.12 * f * k; a[1] += 0.004 * f * k; },
    twirl(a, s, t) { const k = burst(t, 2.2, 5.2), f = t * 7; a[0] += 0.006 * Math.cos(f) * k; a[1] += 0.006 * Math.sin(f) * k; a[12] += 0.08 * Math.sin(f) * k; },
    tap(a, s, t) { a[0] += (s === 'R' ? -1 : 1) * 0.011 * (1 - Math.cos(t * 8)) / 2 * burst(t, 2.6, 4.7); },
    chop(a, s, t) { const c = (1 - Math.cos(t * 7.4)) / 2 * burst(t, 1.7, 5); a[1] -= 0.022 * c; a[4] -= 0.10 * c; }
  };
  const COUNT_STEP = 0.66, COUNT_ALL = 0.55 + 5 * COUNT_STEP + 1.3;
  const countAt = t => { const k = t % COUNT_ALL; return Math.max(0, Math.min(5, Math.floor((k - 0.55) / COUNT_STEP) + 1)); };

  /* ---------- her hair: softer springs so it flows, strands that keep off her body, and a breeze ---------- */
  const HAIR = { joints: [], level: 0.35, on: false };
  function hairAttach(vrm) {
    HAIR.joints = [];
    if (!vrm.springBoneManager) return;
    const v = V3(), hd = S.rest && S.rest.head, hairJ = [...vrm.springBoneManager.joints].filter(j => /Hair/.test(j.bone.name));
    const bones = new Set(hairJ.map(j => j.bone)), rootOf = b => { while (b.parent && bones.has(b.parent)) b = b.parent; return b; }, tipY = new Map(), tip = new Map();
    for (const j of hairJ) { const r = rootOf(j.bone); j.bone.getWorldPosition(v); if (!tipY.has(r) || v.y < tipY.get(r)) { tipY.set(r, v.y); tip.set(r, v.clone()); } }
    // the strands that frame her face (tips in front of her head, below her brow) keep their shape: stiffer, calmer in the breeze,
    // so a tilt of her head never swings the fringe across her eyes
    const frontStrand = new Set([...tip].filter(([, t]) => hd && t.z > hd.z + 0.03 && Math.abs(t.x) < 0.11 && t.y < hd.y + 0.12).map(([r]) => r));
    // the fringe itself (strands whose lowest joint sits just above her eyes, in front of her face) holds its modelled shape:
    // a heavy blunt cut moves with her head and nothing else. On springs one outer clump swung across her forehead
    // (top left to bottom right) and the tips fell out of line
    const eyeY = S.rest && S.rest.leftEye ? S.rest.leftEye.y : (hd ? hd.y + 0.055 : 0);
    const fringe = new Set([...tip].filter(([, t]) => hd && t.z > hd.z + 0.04 && Math.abs(t.x) < 0.085 && t.y > eyeY - 0.01 && t.y < eyeY + 0.1).map(([r]) => r));
    HAIR.frozen = 0;
    for (const j of hairJ) if (fringe.has(rootOf(j.bone))) { j.reset(); vrm.springBoneManager.deleteJoint(j); HAIR.frozen++; }
    for (const j of hairJ.filter(j => !fringe.has(rootOf(j.bone)))) {
      const s = j.settings, o = { stiffness: s.stiffness, dragForce: s.dragForce, hitRadius: s.hitRadius, gravityPower: s.gravityPower, gravityDir: s.gravityDir.clone() };
      j.bone.getWorldPosition(v);
      const front = frontStrand.has(rootOf(j.bone));
      s.stiffness = o.stiffness * (front ? 1.7 : 0.75); s.dragForce = front ? Math.min(0.85, o.dragForce * 1.35 + 0.1) : Math.max(0.25, o.dragForce * 0.8); s.hitRadius = Math.max(o.hitRadius, 0.016);
      HAIR.joints.push({ j, o, ph: v.x * 11 + v.y * 4 + v.z * 7, front });
    }
    HAIR.on = HAIR.joints.length > 0;
    // the hair behind her stays behind her: when she bowed, a strand slid through her shoulder and was left hanging on her chest
    const c = nb('chest') || nb('spine'); HAIR.kept = 0; if (!c || !S.fm) return; c.updateWorldMatrix(true, false); HAIR.c0 = c.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeTranslation(0, vrm.scene.position.y, 0)); HAIR.M = new THREE.Matrix4(); HAIR.Mi = new THREE.Matrix4(); HAIR.back = V3(0, 0, -1);
    const holder = new THREE.Object3D(); holder.name = 'KHairBack'; vrm.scene.add(holder);
    for (const h of HAIR.joints) {
      if (h.front) continue; const at = h.j._initialLocalChildPosition; if (!at) continue; const q = h.j.bone.localToWorld(at.clone()); q.y -= vrm.scene.position.y; const r = h.j.settings.hitRadius; if (q.y > 1.32 || q.z > behind(q.x, q.y) + 0.030) continue;
      const slack = Math.max(0, q.z - (behind(q.x, q.y) - r)) + 0.004, o = new THREE.Object3D(); o.colliderMatrix = new THREE.Matrix4();
      o.shape = { type: 'behind her', offset: V3(), calculateCollision(_, tail, rad, out) { if (!HAIR.live) return 1; const p = HAIR.p.copy(tail).applyMatrix4(HAIR.Mi); if (p.y > 1.32 || p.y < 0.66) return 1; out.copy(HAIR.back); return behind(p.x, p.y) - rad + slack - p.z; } };
      holder.add(o); h.j.colliderGroups = h.j.colliderGroups.concat([{ name: 'behind her', colliders: [o] }]); HAIR.kept++;
    }
    HAIR.p = V3();
  }
  // how far forward the hair behind her may come, at rest: to her back; beside her and at her neck, not past her shoulders
  function behind(x, y) {
    const M = S.fm; if (y > 1.185) return -0.035; const fy = Math.max(0, Math.min(M.ny - 1.001, (y - M.y0) / M.c)), iy = Math.floor(fy), half = M.half[iy] + (M.half[iy + 1] - M.half[iy]) * (fy - iy); if (Math.abs(x) > half - 0.012) return -0.030;
    const fx = (x - M.x0) / M.c, ix = Math.floor(fx); let z = 0, n = 0; for (let c = 0; c < 4; c++) { const xx = ix + (c & 1), yy = Math.min(M.ny - 1, iy + (c >> 1)); if (xx < 0 || xx >= M.nx) continue; const k = yy * M.nx + xx; if (M.f[k] <= -9) continue; const w = (c & 1 ? fx - ix : 1 - fx + ix) * (c >> 1 ? fy - iy : 1 - fy + iy); z += M.b[k] * w; n += w; } return n > 1e-6 ? Math.min(-0.030, z / n) : -0.030;
  }
  function hairBack() { const c = nb('chest') || nb('spine'); if (!HAIR.c0 || !c) return; c.updateWorldMatrix(true, false); HAIR.M.multiplyMatrices(c.matrixWorld, HAIR.c0); HAIR.Mi.copy(HAIR.M).invert(); HAIR.back.set(0, 0, -1).transformDirection(HAIR.M); HAIR.live = true; }
  function hairUpdate(t) {
    if (!HAIR.on) return;
    const L = HAIR.level, gust = 0.55 + 0.45 * Math.sin(t * 0.43 + 1.3) * Math.sin(t * 0.19 + 0.4);
    for (const h of HAIR.joints) {
      const s = h.j.settings, p = h.ph;
      // her hair's weight, and one breeze across her (from the side and a little from in front) that each strand
      // answers slightly out of step
      const wx = (0.32 * Math.sin(t * 0.8) + 0.1 * Math.sin(t * 1.9 + p * 1.7)) * L * gust;
      const wz = -(0.12 + 0.06 * Math.sin(t * 0.6 + p * 0.5)) * L * gust;
      const f = h.front ? 0.3 : 1, gx = wx * f, gy = -0.16, gz = wz * f, m = Math.hypot(gx, gy, gz) || 1;
      s.gravityDir.set(gx / m, gy / m, gz / m); s.gravityPower = m * (h.front ? 0.6 : 1);
    }
  }
  window.KHair = { wind(level) { HAIR.level = Math.max(0, Math.min(1.5, +level || 0)); }, get level() { return HAIR.level; }, get count() { return HAIR.joints.length; }, get frozen() { return HAIR.frozen || 0; }, get kept() { return HAIR.kept || 0; } };

  const KBody = {
    get ready() { return S.ready; },
    get debug() { return { lm: S.lm, rest: S.rest, fm: S.fm, shell: S.shell, bend: S.bend, push: S.push, arm: S.arm, caps: S.caps }; },
    _: { S, arm, fingers, capcap, foreCap, bodyOut, shellAt, handQ, bake, near, GEST, SIDES, PAIR, ONFACE, apart, basisQ, GIVE },
    GEST, SHAPES,
    attach(vrm) {
      THREE = window.VRMKit.THREE; S.vrm = vrm; S.ready = false; AX.y = V3(0, 1, 0); AX.z = V3(0, 0, 1); S.arm = { R: {}, L: {} }; S.bend = {}; S.push = {}; S.fresh = true; S.soft = { R: { d: V3(), e: V3() }, L: { d: V3(), e: V3() } };
      try { measure(); measureHands(); bodyMap(); headShell(); const M = S.fm, y = S.lm.hip.y; S.lm.hip.x = -(M.half[Math.round((y - M.y0) / M.c)] + 0.002); }
      catch (e) { console.warn('KBody: could not measure the model', e); return false; }
      finally { S.solid = null; }
      S.hips0 = nb('hips') ? nb('hips').position.clone() : null; if (nb('hips')) { vrm.humanoid.resetNormalizedPose(); nb('hips').updateWorldMatrix(true, false); S.hipRest = nb('hips').matrixWorld.clone(); }
      S.sleeves = 0;                       // the sleeves are cloth (cloth.js)
      try { hairAttach(vrm); } catch (e) { console.warn('KBody: hair', e); }
      start(bake('neutral')); S.mood = 'neutral'; S.moodT = 0; S.ready = true;
      return true;
    },
    info() { return { sleeves: S.sleeves, lm: S.lm && Object.fromEntries(Object.entries(S.lm).map(([k, v]) => [k, v && v.toArray().map(x => +x.toFixed(3))])), len: S.len, sign: S.sign }; },
    /** The count shown on her fingers now (0 to 5), or -1 when she is not counting. */
    get counting() { return S.mood === 'count' ? countAt(S.moodT) : -1; },
    blush(v) {
      if (!S.ready || !S.blushM || !S.blushM.length) return false;
      const o = Math.max(0, Math.min(1, v || 0)) * 0.8; S.blushMat.opacity = o; for (const m of S.blushM) m.visible = o > 0.01;
      return true;
    },
    snap(mood) { S.mood = mood; start(bake(mood)); S.moodT = 3; },
    /** Play the same gesture again from its beginning. */
    again() { S.moodT = 0; },
    update(dt, t, mood, speaking) {
      if (!S.ready) return;
      hairUpdate(t);
      if (mood !== S.mood) {
        S.O = S.P; S.P = bake(mood); S.mood = mood; S.moodT = 0;
        for (const s of SIDES) { const a = S.O.g[s].way || [], b = S.P.g[s].way || [], m = q => s === 'L' ? [-q[0], q[1], q[2]] : q; S.way[s] = S.O.g[s] === S.P.g[s] ? [] : a.map(m).concat(b.slice().reverse().map(m)); }
        for (const s of SIDES) S.arc[s] = Math.min(1, Math.hypot(S.P[s][0] - S.x[s][0], S.P[s][1] - S.x[s][1], S.P[s][2] - S.x[s][2]) / 0.25);
      }
      S.moodT += dt; const mt = S.moodT, P = S.P, O = S.O, g = P.g, fresh = Math.max(0, 1 - mt / 1.8);
      // ---- every part follows its target like a weight on a spring; the wrist and the fingers start a moment later ----
      const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, cn = mood === 'count' ? countAt(mt) : -1;
      if (cn >= 0) for (const s of SIDES) if (g[s].mo === 'count') putShape(P[s], COUNT[cn]);
      for (const s of SIDES) {
        const x = S.x[s], v = S.v[s];
        // to a place behind her, or back from there, a hand goes round her side
        const way = S.way[s], leg = Math.floor(mt / 0.17), round = leg < way.length ? way[leg] : null;
        for (const [i0, i1, w, z, wait] of GROUP) { const tg = !i0 && round ? round : mt >= wait ? P[s] : O[s], w1 = !i0 && round ? 14 : w; for (let i = i0; i < i1; i++) for (let k = 0; k < n; k++) { v[i] += (w1 * w1 * (tg[i] - x[i]) - 2 * z * w1 * v[i]) * h; x[i] += v[i] * h; } }
      }
      for (let i = 0; i < 5; i++) for (let k = 0; k < n; k++) { S.bv[i] += (42 * (P.b[i] - S.bx[i]) - 11.6 * S.bv[i]) * h; S.bx[i] += S.bv[i] * h; }
      // ---- her trunk: breathing, a slow weight shift, the mood's lean and turn, a bow, a small bounce or shake ----
      const breath = Math.sin(t * 1.55), sway = Math.sin(t * 0.55) * 0.012 + Math.sin(t * 0.23) * 0.006;
      const hips = nb('hips'), spine = nb('spine'), chest = nb('chest'), upc = nb('upperChest'), nk = nb('neck'), hd = nb('head');
      const bow = g.bow ? g.bow * smooth(mt / 0.75) * (1 - smooth((mt - 1.8) / 0.95)) : 0, pit = S.bx[0] + bow, yaw = S.bx[1], rol = S.bx[2], slump = S.bx[4], shake = (g.shake || 0) * fresh;
      if (hips) hips.rotation.set(0, Math.sin(t * 0.31) * 0.02 + yaw * 0.15, sway);
      if (spine) spine.rotation.set(pit * 0.55 + slump * 0.03, Math.sin(t * 0.31) * -0.012 + yaw * 0.35, -sway * 0.7 + rol * 0.5);
      if (chest) chest.rotation.set(pit * 0.28 + breath * 0.008 + slump * 0.03, yaw * 0.3, -sway * 0.3 + rol * 0.3);
      if (upc) upc.rotation.set(pit * 0.17 - breath * 0.006 + Math.sin(t * 22) * 0.012 * shake, yaw * 0.2, Math.sin(t * 17) * 0.01 * shake);
      if (hips && S.hips0) hips.position.set(S.hips0.x + sway * 0.25, S.hips0.y + (g.bounce ? Math.abs(Math.sin(mt * 6.5)) * 0.018 * g.bounce * fresh : 0), S.hips0.z);
      if (nk) { nk.rotation.y -= yaw * 0.72; nk.rotation.x -= S.bx[0] * 0.45; }                 // her face stays with you while her body turns or leans; in a bow it goes down with her
      const headQ = nk && hd ? nk.quaternion.clone().multiply(hd.quaternion) : null;
      S.low = lowFrame(hips, upc || chest);
      // ---- the arms ----
      const shrug = S.bx[3] + Math.max(0, breath) * 0.08, W = {}, A = { back: {}, pair: P.pair && mt > 0.3, tip: mt > 0.35 ? P.tip : null }, piv = S.rest.neck, qv = V3();
      for (const s of SIDES) {
        const a = S.x[s].slice(), mo = g[s].mo; if (mo && LOOP[mo]) LOOP[mo](a, s, mt);
        for (let i = 0; i < 4; i++) { const w = 0.022 * Math.sin(t * 0.83 + i * 1.1 + (s === 'L' ? 2 : 0)); a[12 + i * 3] += w; a[13 + i * 3] += w; }        // her fingers are never quite still
        a[1] += breath * 0.0025; a[0] += 0.0022 * Math.sin(t * 0.47); a[2] += 0.0022 * Math.sin(t * 0.39);
        if (speaking && P.loose && s === 'R') { const b = Math.sin(t * 6.3) * Math.sin(t * 1.7); a[1] += b * (g.beat ? 0.016 : 0.008); a[2] += b * (g.beat ? 0.010 : 0.005); a[4] += b * 0.10; }
        // on the way a hand swings out in front of her (to a place behind her: round her side)
        const k = Math.sin(Math.PI * Math.min(1, mt / 0.5)) * S.arc[s], beh = P.back[s] || O.back[s];
        if (beh) a[0] += (s === 'R' ? -1 : 1) * 0.06 * k; else a[2] += 0.050 * k;
        if ((P.pair || O.pair) && P !== O) a[0] += (s === 'R' ? -1 : 1) * 0.050 * Math.sin(Math.PI * Math.min(1, mt / 0.42));      // hands laid together part, or meet, from the sides
        else if (P !== O && s === (mt < 0.22 ? O.g.top || P.g.top : P.g.top || O.g.top)) a[2] += 0.055 * Math.sin(Math.PI * Math.min(1, mt / 0.55)) * Math.max(S.arc.R, S.arc.L);      // where one hand lies on the other, the upper one comes and goes in front
        if (S.low && (P.low[s] || O.low[s])) {     // hands at her waist go with her waist
          const kf = P.low[s] ? (O.low[s] ? 1 : smooth(mt / 0.45)) : 1 - smooth(mt / 0.45); qv.set(a[0], a[1], a[2]).applyQuaternion(S.low.q).add(S.low.p); for (let i = 0; i < 3; i++) a[i] += (qv.getComponent(i) - a[i]) * kf;
          const q = q_().slerp(S.low.q, kf); for (const o of [3, 6]) { qv.set(a[o], a[o + 1], a[o + 2]).applyQuaternion(q); a[o] = qv.x; a[o + 1] = qv.y; a[o + 2] = qv.z; }
        }
        if (headQ && (P.face[s] || O.face[s])) {    // hands at her face go with her head
          const kf = P.face[s] ? (O.face[s] ? 1 : smooth(mt / 0.45)) : 1 - smooth(mt / 0.45), q = q_().slerp(headQ, kf);
          for (const o of [0, 3, 6]) { qv.set(a[o], a[o + 1], a[o + 2]); if (!o) qv.sub(piv); qv.applyQuaternion(q); if (!o) qv.add(piv); a[o] = qv.x; a[o + 1] = qv.y; a[o + 2] = qv.z; }
        }
        A[s] = a; A.back[s] = beh && (P.back[s] ? true : mt < 0.2); fingers(s, a, true); W[s] = V3(a[0], a[1], a[2]); arm(s, a, W[s], shrug);
      }
      // kept apart: the way each hand is moved for it, and the way its elbow swings, comes and goes softly, so a hand held still stays still (on the way from one gesture to the next it gives way at once)
      const at0 = {}; for (const s of SIDES) at0[s] = { W: W[s].clone(), e: V3(A[s][9], A[s][10], A[s][11]).normalize() };
      apart(A, W, shrug, headQ);
      for (const s of SIDES) {
        const q = S.soft[s], d = W[s].clone().sub(at0[s].W), e = V3(A[s][9], A[s][10], A[s][11]).normalize().sub(at0[s].e), k = S.fresh ? 1 : 1 - Math.exp(-dt / (d.lengthSq() + e.lengthSq() * 0.03 > q.d.lengthSq() + q.e.lengthSq() * 0.03 ? (mt < 1 ? 0.002 : 0.035) : mt < 1 ? 0.02 : 0.10));
        q.d.lerp(d, k); q.e.lerp(e, k); if (k < 1) { W[s].copy(at0[s].W).add(q.d); e.copy(at0[s].e).add(q.e).normalize(); A[s][9] = e.x; A[s][10] = e.y; A[s][11] = e.z; arm(s, A[s], W[s], shrug); }
      }
      S.fresh = false;
      setArm('R'); setArm('L'); hairBack();
    }
  };
  window.KBody = KBody;
})();
