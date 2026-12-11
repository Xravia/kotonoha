/* KBody: Kotohana's body language for the 3D model.
   Every mood has a gesture: where each hand goes, given against landmarks measured on her own body when the model loads
   (her obi, the front of her chest, her chin), where the elbow points, which way the palm faces and how the fingers curl.
   Arms are solved with two-bone IK, so hands land where they should instead of passing through the kimono. Idle life is
   layered on top: breathing, a slow weight shift, and small beats of the hands while she talks. Gestures blend smoothly. */
(function () {
  'use strict';
  let THREE = null;
  const S = { vrm: null, ready: false, sign: {}, lm: null, len: {}, rest: {}, from: null, to: null, k: 1, mood: 'neutral', moodT: 0, gesture: null, last: null };
  const nb = n => S.vrm.humanoid.getNormalizedBoneNode(n);
  const rb = n => S.vrm.humanoid.getRawBoneNode(n) || nb(n);
  const mname = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return (m && m.name) || ''; };   // MToon meshes with an outline carry [surface, outline]
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

  /* ---------- gestures (right hand first; the left mirrors x). Positions: landmark name + offset in metres ---------- */
  // x: her left (+); y: up; z: toward you. Landmarks: obi, bust, heart, chin, mouth, cheek, temple, side, hip, out.
  const G = {
    // hands folded right over left just below the obi: the left palm on the kimono, the right hand lying across it 2 cm in front.
    // Nearly level (a steep slope crosses them in an X), fingers together, thumbs along the index fingers (a thumb left standing
    // out pokes up at the obi and back through the other hand)
    fold:  { R: { at: 'obi', d: [-0.06, -0.072, 0.062], pole: [-0.6, -0.7, -0.4], fing: [1, -0.15, 0.04], palm: [0, -0.06, -1], curl: [0, 0.08, 0.1, 0.13, 0.16], tad: 1 },
             L: { at: 'obi', d: [0.065, -0.086, 0.028], pole: [0.6, -0.7, -0.4], fing: [-1, -0.15, 0.04], palm: [0, -0.06, -1], curl: [0.05, 0.1, 0.12, 0.15, 0.18], tad: 1 } },
    rest:  { R: { at: 'side', d: [0, 0, 0], pole: [-0.2, 0, -1], fing: [0, -1, 0.1], palm: [1, 0, 0], curl: [0.25, 0.2, 0.25, 0.3, 0.35] },
             L: { at: 'side', d: [0, 0, 0], pole: [0.2, 0, -1], fing: [0, -1, 0.1], palm: [-1, 0, 0], curl: [0.25, 0.2, 0.25, 0.3, 0.35] } }
  };
  const GEST = {
    neutral:     { R: G.fold.R, L: G.fold.L },
    welcome:     { R: { at: 'cheek', d: [-0.15, -0.07, 0.10], pole: [-0.8, -1, 0.1], fing: [0.1, 1, 0.15], palm: [0, 0, 1], curl: [0.1, 0.05, 0.05, 0.08, 0.1], wave: 1 }, L: G.fold.L, lean: [-0.03, 0, 0] },
    happy:       { R: { at: 'bust', d: [-0.027, 0.075, 0.035], pole: [-0.8, -0.9, -0.1], fing: [-0.35, 1, 0.3], palm: [0.94, 0.33, 0], curl: [0.1, 0.04, 0.04, 0.05, 0.08] },
                   L: { at: 'bust', d: [-0.004, 0.083, 0.035], pole: [0.8, -0.9, -0.1], fing: [-0.35, 1, 0.3], palm: [-0.94, -0.33, 0], curl: [0.1, 0.04, 0.04, 0.05, 0.08] }, lean: [0, 0, 0.05] },
    proud:       { R: { at: 'heart', d: [0.0, 0.0, 0.02], pole: [-1, -0.6, 0.1], fing: [1, 0.35, 0.1], palm: [0, 0, -1], curl: [0.15, 0.1, 0.12, 0.15, 0.2] }, L: G.fold.L, lean: [-0.05, 0, 0] },
    celebrate:   { R: { at: 'bust', d: [-0.016, -0.05, 0.06], pole: [-1, -0.8, 0], fing: [0, 1, 0.3], palm: [1, 0, 0], curl: [0.05, 0.03, 0.03, 0.03, 0.06], clap: 1 },
                   L: { at: 'bust', d: [0.016, -0.05, 0.06], pole: [1, -0.8, 0], fing: [0, 1, 0.3], palm: [-1, 0, 0], curl: [0.05, 0.03, 0.03, 0.03, 0.06], clap: 1 }, lean: [-0.04, 0, 0], bounce: 1 },
    laugh:       { R: { at: 'mouth', d: [-0.06, -0.095, 0.055], pole: [-0.3, -1, 0.35], fing: [0.8, 0.42, 0.08], palm: [0.15, 0, -1], curl: [0.3, 0.2, 0.26, 0.32, 0.38] }, L: G.fold.L, lean: [-0.06, 0, 0], shake: 1 },
    explain:     { R: { at: 'cheek', d: [-0.15, -0.07, 0.11], pole: [-0.8, -1, 0.1], fing: [0.05, 1, 0.1], palm: [0.35, 0, 1], curl: [0.55, 0.0, 0.9, 0.95, 1.0] }, L: G.fold.L, beat: 1 },
    thinking:    { R: { at: 'chin', d: [0.01, -0.115, 0.045], pole: [0.25, -1, 0.5], fing: [0.2, 0.8, 0.5], palm: [0.65, 0, -0.75], curl: [0.45, 0.25, 0.75, 0.85, 0.9] },
                   L: { at: 'obi', d: [-0.04, 0.075, 0.095], pole: [1, -0.6, -0.1], fing: [-1, 0.15, 0.2], palm: [0, 1, 0], curl: [0.35, 0.4, 0.45, 0.5, 0.55], hold: 'R', hd: [0.05, -0.04, 0.0] } },
    curious:     { R: { at: 'bust', d: [-0.125, -0.1, 0.0], pole: [-0.7, -0.8, -0.3], fing: [0.8, 0.25, 0.55], palm: [0, -1, 0.1], curl: [0.55, 0.0, 0.95, 1.0, 1.0], tap: 1 },
                   L: { at: 'bust', d: [0.125, -0.1, 0.0], pole: [0.7, -0.8, -0.3], fing: [-0.8, 0.25, 0.55], palm: [0, -1, 0.1], curl: [0.55, 0.0, 0.95, 1.0, 1.0], tap: 1 }, lean: [0.06, 0, 0] },
    impressed:   { R: { at: 'cheek', d: [-0.035, -0.115, 0.02], pole: [-0.35, -1, 0.3], fing: [-0.2, 1, -0.1], palm: [0.85, 0, -0.5], curl: [0.25, 0.12, 0.18, 0.25, 0.3] }, L: G.fold.L, lean: [-0.02, 0, 0] },
    surprised:   { R: { at: 'bust', d: [-0.14, 0.12, 0.08], pole: [-1, -1, -0.2], fing: [0, 1, 0], palm: [0, 0, 1], curl: [0.05, 0.0, 0.0, 0.0, 0.05] },
                   L: { at: 'bust', d: [0.14, 0.12, 0.08], pole: [1, -1, -0.2], fing: [0, 1, 0], palm: [0, 0, 1], curl: [0.05, 0.0, 0.0, 0.0, 0.05] }, lean: [-0.07, 0, 0], shrug: 1 },
    embarrassed: { R: { at: 'mouth', d: [-0.075, -0.075, 0.05], pole: [-0.25, -1, 0.4], fing: [0.95, 0.22, 0.05], palm: [0, 0, -1], curl: [0.2, 0.12, 0.16, 0.22, 0.28] },
                   L: { at: 'bust', d: [0.025, -0.075, 0.075], pole: [0.8, -0.6, -0.3], fing: [-0.6, 0.55, 0.5], palm: [0, 0, -1], curl: [0.4, 0.4, 0.45, 0.5, 0.55] }, shrug: 0.6 },
    encouraging: { R: { at: 'cheek', d: [-0.13, -0.08, 0.06], pole: [-1, -0.9, -0.2], fing: [0.1, 1, 0.1], palm: [0.15, 0, -1], curl: [1, 1, 1, 1, 1], fist: 1, pump: 1 }, L: G.fold.L, lean: [0.02, 0, 0] },
    strict:      { R: { at: 'out', d: [-0.03, 0.03, 0], pole: [-0.5, -1, -0.2], fing: [0, 0.02, 1], palm: [0.8, 0, 0], curl: [0.55, 0.0, 0.95, 1.0, 1.0] },
                   L: { at: 'hip', d: [0, 0, 0], pole: [1, -0.2, -0.6], fing: [-0.4, -0.8, 0.3], palm: [-1, 0, 0], curl: [0.35, 0.3, 0.35, 0.4, 0.45] }, lean: [0.05, 0, 0] },
    worried:     { R: { at: 'bust', d: [-0.012, 0.085, -0.03], pole: [-0.6, -1, 0.25], fing: [0.5, 0.85, 0], palm: [0, 0, -1], curl: [0.4, 0.45, 0.5, 0.55, 0.6] }, L: G.fold.L, shrug: 0.7, lean: [0.02, 0, 0] },
    comfort:     { R: { at: 'out', d: [-0.06, -0.12, -0.06], pole: [-0.6, -1, -0.3], fing: [-0.1, 0.05, 1], palm: [0.2, 1, 0.1], curl: [0.15, 0.1, 0.15, 0.2, 0.25] }, L: G.fold.L, lean: [0.05, 0, 0.03] },
    sad:         { R: { at: 'obi', d: [-0.03, -0.17, 0.066], pole: [-0.4, -0.6, -0.6], fing: [0.9, -0.5, 0], palm: [0, 0, -1], curl: [0.3, 0.3, 0.35, 0.4, 0.45] },
                   L: { at: 'obi', d: [0.035, -0.18, 0.044], pole: [0.4, -0.6, -0.6], fing: [-0.9, -0.5, 0], palm: [0, 0, -1], curl: [0.3, 0.3, 0.35, 0.4, 0.45] }, lean: [0.06, 0, 0], slump: 1, shrug: -0.3 },
    sorry:       { R: { at: 'chin', d: [-0.0125, -0.09, 0.075], pole: [-1, -0.9, -0.1], fing: [0, 1, 0.15], palm: [1, 0, 0], curl: [0.05, 0.0, 0.0, 0.0, 0.0] },
                   L: { at: 'chin', d: [0.0125, -0.09, 0.075], pole: [1, -0.9, -0.1], fing: [0, 1, 0.15], palm: [-1, 0, 0], curl: [0.05, 0.0, 0.0, 0.0, 0.0] }, lean: [0.07, 0, 0] },
    // sheets C and D (3 Dec). Fingertips are placed from her own hand: wrist to index tip 14 cm, to middle tip 15 cm
    excited:     { R: { at: 'chin', d: [-0.075, -0.075, 0.1], pole: [-1, -0.9, -0.2], fing: [0.1, 1, 0.1], palm: [0.15, 0, -1], curl: [1, 1, 1, 1, 1], fist: 1 },
                   L: { at: 'chin', d: [0.075, -0.075, 0.1], pole: [1, -0.9, -0.2], fing: [-0.1, 1, 0.1], palm: [-0.15, 0, -1], curl: [1, 1, 1, 1, 1], fist: 1 }, lean: [-0.03, 0, 0], bounce: 1 },
    teasing:     { R: { at: 'cheek', d: [-0.014, -0.107, 0.093], pole: [-0.4, -1, 0.3], fing: [0.1, 0.75, -0.65], palm: [1, 0, 0.1], curl: [0.55, 0.0, 0.9, 0.95, 1.0] }, L: G.fold.L, lean: [0.02, 0, 0.03] },
    // arms folded across her waist just under her bust, chin up: the right forearm in front, hands at the opposite elbows
    smug:        { R: { at: 'obi', d: [0.07, 0.07, 0.075], pole: [-1, -0.6, 0.1], fing: [1, 0.1, -0.3], palm: [0, -0.2, -1], curl: [0.6, 0.7, 0.75, 0.8, 0.85] },
                   L: { at: 'obi', d: [-0.07, 0.045, 0.05], pole: [1, -0.6, 0.1], fing: [-1, 0.1, -0.3], palm: [0, -0.2, -1], curl: [0.6, 0.7, 0.75, 0.8, 0.85] }, lean: [-0.05, 0, 0], shrug: 0.15 },
    // hands on her hips, turned away: mock-sulky
    pouting:     { R: { at: 'hip', d: [0, 0, 0], pole: [-1, -0.2, -0.6], fing: [0.4, -0.8, 0.3], palm: [1, 0, 0], curl: [0.55, 0.6, 0.65, 0.7, 0.75] },
                   L: { at: 'hip', d: [0, 0, 0], pole: [1, -0.2, -0.6], fing: [-0.4, -0.8, 0.3], palm: [-1, 0, 0], curl: [0.55, 0.6, 0.65, 0.7, 0.75] }, lean: [-0.03, 0, 0], shrug: 0.45 },
    exasperated: { R: { at: 'mouth', d: [-0.03, 0.03, 0.035], pole: [-0.5, -1, 0.2], fing: [0.75, 0.6, -0.15], palm: [0, -0.1, -1], curl: [0.2, 0.1, 0.12, 0.15, 0.2] },
                   L: { at: 'hip', d: [0, 0, 0], pole: [1, -0.2, -0.6], fing: [-0.4, -0.8, 0.3], palm: [-1, 0, 0], curl: [0.35, 0.3, 0.35, 0.4, 0.45] }, slump: 0.5 },
    confused:    { R: { at: 'temple', d: [-0.05, -0.079, 0.109], pole: [-0.6, -1, 0.1], fing: [0.35, 0.55, -0.76], palm: [1, 0, 0.2], curl: [0.55, 0.0, 0.9, 0.95, 1.0] }, L: G.fold.L, lean: [0, 0, 0.03] },
    relieved:    { R: { at: 'bust', d: [-0.005, 0.09, -0.025], pole: [-0.6, -1, 0.25], fing: [0.55, 0.8, 0], palm: [0, 0, -1], curl: [0.2, 0.15, 0.18, 0.2, 0.25] }, L: G.fold.L, slump: 0.6, shrug: -0.3 },
    shy:         { R: { at: 'bust', d: [-0.024, -0.02, 0.1], pole: [-1, -0.9, -0.1], fing: [0.16, 1, 0.2], palm: [1, 0, 0], curl: [0.1, 0.12, 0.12, 0.12, 0.15] },
                   L: { at: 'bust', d: [0.024, -0.02, 0.1], pole: [1, -0.9, -0.1], fing: [-0.16, 1, 0.2], palm: [-1, 0, 0], curl: [0.1, 0.12, 0.12, 0.12, 0.15] }, shrug: 0.4, lean: [0.03, 0, 0.02] },
    determined:  { R: { at: 'bust', d: [-0.08, -0.07, 0.13], pole: [-1, -0.8, -0.1], fing: [0.2, 1, 0.15], palm: [0.3, 0, -1], curl: [1, 1, 1, 1, 1], fist: 1, pump: 0.6 },
                   L: { at: 'bust', d: [0.08, -0.07, 0.13], pole: [1, -0.8, -0.1], fing: [-0.2, 1, 0.15], palm: [-0.3, 0, -1], curl: [1, 1, 1, 1, 1], fist: 1, pump: 0.6 }, lean: [0.04, 0, 0] },
    moved:       { R: { at: 'chin', d: [-0.0125, -0.12, 0.075], pole: [-1, -0.9, -0.1], fing: [0.1, 1, 0.15], palm: [1, 0, 0], curl: [0.25, 0.3, 0.3, 0.32, 0.35] },
                   L: { at: 'chin', d: [0.0125, -0.12, 0.075], pole: [1, -0.9, -0.1], fing: [-0.1, 1, 0.15], palm: [-1, 0, 0], curl: [0.25, 0.3, 0.3, 0.32, 0.35] }, lean: [-0.02, 0, 0.03] },
    // wiping her right eye with the back of her curled fingers; the left hand at her chest
    crying:      { R: { at: 'cheek', d: [-0.015, -0.021, 0.045], pole: [-0.5, -1, 0.3], fing: [0.4, 0.85, -0.35], palm: [0.2, 0, 1], curl: [0.4, 0.55, 0.6, 0.65, 0.7] },
                   L: { at: 'bust', d: [0.012, 0.085, -0.03], pole: [0.6, -1, 0.25], fing: [-0.5, 0.85, 0], palm: [0, 0, -1], curl: [0.4, 0.45, 0.5, 0.55, 0.6] }, slump: 0.6, shake: 0.5, shrug: 0.5 },
    shocked:     { R: { at: 'cheek', d: [-0.035, -0.09, 0.02], pole: [-1, -1, 0.2], fing: [-0.05, 1, -0.15], palm: [0.8, 0, -0.6], curl: [0.1, 0.05, 0.05, 0.05, 0.08] },
                   L: { at: 'cheek', d: [0.035, -0.09, 0.02], pole: [1, -1, 0.2], fing: [0.05, 1, -0.15], palm: [-0.8, 0, -0.6], curl: [0.1, 0.05, 0.05, 0.05, 0.08] }, lean: [-0.08, 0, 0], shrug: 1 },
    nervous:     { R: { at: 'bust', d: [-0.12, -0.14, 0.02], pole: [-0.7, -0.8, -0.3], fing: [0.8, 0.25, 0.55], palm: [0, -1, 0.1], curl: [0.55, 0.0, 0.95, 1.0, 1.0], tap: 1 },
                   L: { at: 'bust', d: [0.12, -0.14, 0.02], pole: [0.7, -0.8, -0.3], fing: [-0.8, 0.25, 0.55], palm: [0, -1, 0.1], curl: [0.55, 0.0, 0.95, 1.0, 1.0], tap: 1 }, shrug: 0.6, lean: [0.03, 0, 0] },
    // maru: both arms up in a ring, fingertips meeting above her head
    correct:     { R: { at: 'temple', d: [-0.056, 0.06, -0.03], pole: [-1, 0.15, -0.1], fing: [0.8, 0.55, 0], palm: [0.2, -1, 0], curl: [0.1, 0.05, 0.05, 0.05, 0.08] },
                   L: { at: 'temple', d: [0.056, 0.06, -0.03], pole: [1, 0.15, -0.1], fing: [-0.8, 0.55, 0], palm: [-0.2, -1, 0], curl: [0.1, 0.05, 0.05, 0.05, 0.08] }, lean: [-0.04, 0, 0], bounce: 0.6 },
    // batsu: forearms crossed at the wrists in front of her chest, the right in front, palms to you
    wrong:       { R: { at: 'bust', d: [0.03, 0.05, 0.17], pole: [-0.5, -1, 0.3], fing: [0.5, 0.85, 0], palm: [0, 0, 1], curl: [0.1, 0.05, 0.05, 0.05, 0.08], tad: 1 },
                   L: { at: 'bust', d: [-0.03, 0.05, 0.12], pole: [0.5, -1, 0.3], fing: [-0.5, 0.85, 0], palm: [0, 0, 1], curl: [0.1, 0.05, 0.05, 0.05, 0.08], tad: 1 }, lean: [0.03, 0, 0] },
    listening:   { R: { at: 'temple', d: [-0.035, -0.075, -0.04], pole: [-1, -0.7, -0.2], fing: [0.15, 1, -0.15], palm: [0.15, 0, 1], curl: [0.3, 0.3, 0.32, 0.35, 0.38] }, L: G.fold.L, lean: [0.05, 0, 0.04] },
    secret:      { R: { at: 'mouth', d: [0, -0.113, 0.026], pole: [-0.4, -1, 0.3], fing: [0, 1, -0.1], palm: [0.6, 0, -0.8], curl: [0.55, 0.0, 0.9, 0.95, 1.0] }, L: G.fold.L, lean: [0.02, 0, 0.04] },
    grateful:    { R: G.fold.R, L: G.fold.L, lean: [0.3, 0, 0] }
  };

  /* ---------- measuring her at rest ---------- */
  function measure() {
    const vrm = S.vrm;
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
    const rc = new THREE.Raycaster();
    const matName = h => { const m = h.object.material; const mm = Array.isArray(m) ? m[h.face.materialIndex] : m; return (mm && mm.name) || ''; };
    const front = (x, y) => {
      rc.set(V3(x, y, 1.5), V3(0, 0, -1));
      const hit = rc.intersectObjects(meshes, false).find(h => !/hair/i.test(matName(h)) && !/hair/i.test(h.object.name));
      return hit ? hit.point.z : null;
    };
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
      chin: V3(0, chin - 0.005, zAt(0, chin + 0.012, faceZ - 0.02)),
      mouth: V3(0, mouthY, zAt(0, mouthY, faceZ - 0.01)),
      cheek: V3(-0.045, mouthY + 0.02, zAt(-0.045, mouthY + 0.02, faceZ - 0.03)),
      temple: V3(-0.068, eyeY + 0.02, zAt(-0.06, eyeY + 0.01, faceZ - 0.06)),
      side: null, hip: null, out: null
    };
    // where the hand hangs, the hip, and a reach toward you, from the shoulders
    const sh = J.rightUpperArm, la = S.len.rightUpper + S.len.rightLower;
    S.lm.side = V3(sh.x - 0.06, sh.y - la * 0.96, sh.z + 0.02);
    S.lm.hip = V3(-0.13, J.hips.y + 0.03, J.hips.z + 0.02);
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
    // a map of how far her body stands out in front and behind (kimono, obi, bust), so her arms and hands stay outside it
    const back = (x, y) => { rc.set(V3(x, y, -1.5), V3(0, 0, 1)); const hit = rc.intersectObjects(meshes, false).find(h => !/hair/i.test(matName(h)) && !/hair|KCloth/i.test(h.object.name)); return hit ? hit.point.z : null; };
    const fr2 = (x, y) => { rc.set(V3(x, y, 1.5), V3(0, 0, -1)); const hit = rc.intersectObjects(meshes, false).find(h => !/hair/i.test(matName(h)) && !/hair|KCloth/i.test(h.object.name)); return hit ? hit.point.z : null; };
    const FM = { x0: -0.17, y0: J.hips.y - 0.16, c: 0.02, nx: 18, ny: Math.ceil((J.neck.y - J.hips.y + 0.16) / 0.02) + 1 };
    FM.zf = new Float32Array(FM.nx * FM.ny).fill(-9); FM.zb = new Float32Array(FM.nx * FM.ny).fill(9);
    for (let iy = 0; iy < FM.ny; iy++) for (let ix = 0; ix < FM.nx; ix++) { const x = FM.x0 + ix * FM.c, y = FM.y0 + iy * FM.c, f = fr2(x, y), b = back(x, y); if (f !== null && b !== null && f > b) { FM.zf[iy * FM.nx + ix] = f; FM.zb[iy * FM.nx + ix] = b; } }
    S.fm = FM;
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
      const skin = h => !/Eye|Brow|Mouth|Iris|Highlight/i.test(mname(h.object));
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const g = cv.getContext('2d');
      const gr = g.createRadialGradient(64, 32, 2, 64, 32, 62); gr.addColorStop(0, 'rgba(255,105,140,0.95)'); gr.addColorStop(0.5, 'rgba(255,120,150,0.6)'); gr.addColorStop(1, 'rgba(255,140,170,0)');
      g.save(); g.scale(1, 0.5); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill(); g.restore();
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      S.blushMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      S.blushM = []; const head = rb('head');
      for (const e of eyes) {
        // the blush: an oval just under each eye, centred a little outside the iris, draped onto the skin of her cheek
        rc.set(V3(e.x * 1.13, e.y - 0.036, 1.5), V3(0, 0, -1)); const hit = rc.intersectObject(faceObj, true).find(skin); if (!hit) continue;
        const n = (hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : V3(0, 0, 1)).lerp(V3(0, 0, 1), 0.35).normalize();
        S.cheeks.push({ p: hit.point.clone(), n });
        const geo = new THREE.PlaneGeometry(0.062, 0.03, 12, 6), m = new THREE.Mesh(geo, S.blushMat);
        m.position.copy(hit.point); m.lookAt(hit.point.clone().add(n)); m.updateMatrixWorld(true);
        const pa = geo.attributes.position, w = V3(), inv = m.matrixWorld.clone().invert(), back = n.clone().negate();
        for (let i = 0; i < pa.count; i++) {
          w.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld); rc.set(w.clone().addScaledVector(n, 0.03), back);
          const h = rc.intersectObject(faceObj, true).find(skin);
          if (h) { w.copy(h.point).addScaledVector(n, 0.0012).applyMatrix4(inv); pa.setXYZ(i, w.x, w.y, w.z); }
        }
        pa.needsUpdate = true; geo.computeBoundingSphere();
        m.renderOrder = 5; m.name = 'KBlush'; m.visible = false; vrm.scene.add(m); if (head) head.attach(m); S.blushM.push(m);
      }
    }
  }

  /* ---------- solving an arm ---------- */
  const tmpQ = () => new THREE.Quaternion();
  function basisQ(x, y) { // a rotation whose local X goes to x and Y to y (orthonormalised)
    const X = x.clone().normalize(), Z = new THREE.Vector3().crossVectors(X, y).normalize(), Y = new THREE.Vector3().crossVectors(Z, X);
    const m = new THREE.Matrix4().makeBasis(X, Y, Z); return new THREE.Quaternion().setFromRotationMatrix(m);
  }
  function solveArm(side, P, chainQ, shrug) {
    const s = side, sx = s === 'left' ? 1 : -1;
    const J = S.rest, L1 = S.len[s + 'Upper'], L2 = S.len[s + 'Lower'];
    const restDir = V3(sx, 0, 0);
    // the shoulder, with a small shrug
    const shq = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), sx * shrug * 0.12);
    const shoulderJ = J[s + 'Shoulder'] || J[s + 'UpperArm'];
    const Sp = J[s + 'UpperArm'].clone().sub(shoulderJ).applyQuaternion(shq).add(shoulderJ);
    // the target (chest frame, rest coordinates)
    let T = P.target.clone();
    const d0 = T.clone().sub(Sp), dist = THREE.MathUtils.clamp(d0.length(), Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.004);
    const u = d0.normalize();
    const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), hgt = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
    const pole = P.pole.clone().normalize(); const v = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u)));
    if (v.lengthSq() < 1e-6) v.set(0, -1, 0); v.normalize();
    const E = Sp.clone().add(u.clone().multiplyScalar(a)).add(v.clone().multiplyScalar(hgt));
    const Hd = Sp.clone().add(u.clone().multiplyScalar(dist));
    const up = E.clone().sub(Sp).normalize(), fore = Hd.clone().sub(E).normalize();
    // the elbow bends in its own plane: the upper arm's frame takes its rest hinge to the bend's normal
    const bendN = new THREE.Vector3().crossVectors(up, fore);
    const restBend = new THREE.Vector3().crossVectors(restDir, V3(0, 0, 1));          // bending toward the front at rest
    let nrm = bendN.lengthSq() > 1e-6 ? bendN.normalize() : new THREE.Vector3().crossVectors(up, v).normalize();
    const Qup = basisQ(up, new THREE.Vector3().crossVectors(nrm, up)).multiply(basisQ(restDir, new THREE.Vector3().crossVectors(restBend.clone().normalize(), restDir)).invert());
    const ang = up.angleTo(fore);
    const qLowLocal = new THREE.Quaternion().setFromAxisAngle(restBend.clone().normalize(), ang);
    // the palm: twist the forearm toward it, then let the wrist do the rest (within reach)
    const QforeW = Qup.clone().multiply(qLowLocal);
    const palmRest = V3(0, -1, 0), axisW = fore.clone();
    const p0 = palmRest.clone().applyQuaternion(QforeW);
    const pd = P.palm.clone().normalize();
    const pdPerp = pd.clone().sub(axisW.clone().multiplyScalar(pd.dot(axisW)));
    let twist = 0;
    if (pdPerp.lengthSq() > 1e-4) { pdPerp.normalize(); twist = Math.atan2(new THREE.Vector3().crossVectors(p0, pdPerp).dot(axisW), p0.dot(pdPerp)); }
    twist = THREE.MathUtils.clamp(twist, -1.9, 1.9);
    const qTw = new THREE.Quaternion().setFromAxisAngle(restDir, twist * 0.85);
    const qLow = qLowLocal.clone().multiply(qTw);
    const QforeW2 = Qup.clone().multiply(qLow);
    // the hand's own orientation: fingers along P.fing, palm along P.palm
    const fd = P.fing.clone().normalize(); const pn = pd.clone().sub(fd.clone().multiplyScalar(pd.dot(fd))).normalize();
    const Qhand = basisQ(fd, pn.clone().negate()).multiply(basisQ(restDir, palmRest.clone().negate()).invert());
    let qHand = QforeW2.clone().invert().multiply(Qhand);
    const wristAng = 2 * Math.acos(Math.min(1, Math.abs(qHand.w)));
    if (wristAng > 1.05) qHand = new THREE.Quaternion().slerp(qHand, 1.05 / wristAng);
    // into each bone's parent frame (shoulder, then the chest chain)
    const qUpLocal = shq.clone().invert().multiply(Qup);
    return { shoulder: shq, upper: qUpLocal, lower: qLow, hand: qHand };
  }

  /* ---------- sleeves with weight: they hang and swing instead of keeping their T-pose shape ---------- */
  function weighSleeves(vrm) {
    const m = vrm.springBoneManager; if (!m) return 0;
    const pname = c => (c.parent && c.parent.name) || '';
    const groups = (m.colliderGroups || []).filter(g => g.colliders && g.colliders.length);
    const torso = groups.filter(g => g.colliders.some(c => /Spine|Chest|UpperLeg|Hips/.test(pname(c))) && !g.colliders.some(c => /Arm|Hand|Head|Neck/.test(pname(c))));
    let n = 0;
    for (const jt of m.joints) {
      const name = (jt.bone && jt.bone.name) || '';
      if (!/Sleeve/.test(name) || /^KH_/.test(name)) continue;           // sleeves rigged with their own chains keep their settings
      jt.settings.gravityPower = 1.7; jt.settings.gravityDir.set(0, -1, 0);
      jt.settings.stiffness = Math.min(jt.settings.stiffness, 0.1); jt.settings.dragForce = 0.38;
      jt.colliderGroups = torso.slice(); n++;
    }
    return n;
  }

  /* ---------- gesture state ---------- */
  function pose(mood) {
    const g = GEST[mood] || GEST.neutral, out = { lean: g.lean || [0, 0, 0], shrug: g.shrug || 0, slump: g.slump || 0, bounce: g.bounce || 0, shake: g.shake || 0 };
    for (const s of ['R', 'L']) {
      const h = g[s], lm = S.lm[h.at] || S.lm.obi, mir = (s === 'L' && ['cheek', 'temple', 'side', 'hip', 'out'].includes(h.at)) ? -1 : 1;
      const base = V3(lm.x * mir, lm.y, lm.z);
      out[s] = { target: base.add(V3(h.d[0], h.d[1], h.d[2])), pole: V3(...h.pole), palm: V3(...h.palm), fing: V3(...h.fing), curl: h.curl.slice(), wave: h.wave || 0, clap: h.clap || 0, pump: h.pump || 0, beat: g.beat || 0, face: ['chin', 'mouth', 'cheek', 'temple'].includes(h.at), fist: h.fist || 0, tad: h.tad || 0, tap: h.tap || 0, hold: h.hold ? 1 : 0, hd: V3(...(h.hd || [0, 0, 0])) };
    }
    return out;
  }
  function blendPose(a, b, k) {
    const L = (x, y) => x + (y - x) * k;
    const o = { lean: a.lean.map((v, i) => L(v, b.lean[i])), shrug: L(a.shrug, b.shrug), slump: L(a.slump, b.slump), bounce: L(a.bounce, b.bounce), shake: L(a.shake, b.shake) };
    for (const s of ['R', 'L']) {
      const A = a[s], B = b[s];
      // hands travel in front of her: an arc that keeps clear of the body on the way
      const mid = Math.sin(Math.PI * k) * 0.05;
      o[s] = { target: A.target.clone().lerp(B.target, k).add(V3(0, 0, mid)), pole: A.pole.clone().lerp(B.pole, k), palm: A.palm.clone().lerp(B.palm, k), fing: A.fing.clone().lerp(B.fing, k),
        curl: A.curl.map((v, i) => L(v, B.curl[i])), wave: L(A.wave, B.wave), clap: L(A.clap, B.clap), pump: L(A.pump, B.pump), beat: L(A.beat, B.beat), face: k < 0.5 ? A.face : B.face, fist: L(A.fist, B.fist), tad: L(A.tad || 0, B.tad || 0), tap: L(A.tap, B.tap), hold: L(A.hold, B.hold), hd: A.hd.clone().lerp(B.hd, k) };
    }
    return o;
  }

  function placeArm(s, tgt, H, shrug) {
    const side = s === 'R' ? 'right' : 'left';
    const R = solveArm(side, { target: tgt, pole: H.pole, palm: H.palm, fing: H.fing }, null, shrug);
    const bs = nb(side + 'Shoulder'), bu = nb(side + 'UpperArm'), bl = nb(side + 'LowerArm'), bh = nb(side + 'Hand');
    if (bs) bs.quaternion.copy(R.shoulder); if (bu) bu.quaternion.copy(R.upper); if (bl) bl.quaternion.copy(R.lower); if (bh) bh.quaternion.copy(R.hand);
    // fingers: thumb, index, middle, ring, little
    const sg = S.sign[side] || 1, sx = side === 'left' ? 1 : -1;
    ['Index', 'Middle', 'Ring', 'Little'].forEach((f, i) => {
      const c = H.curl[i + 1];
      [['Proximal', 1.0], ['Intermediate', 1.35], ['Distal', 0.9]].forEach(([seg, w]) => { const b = nb(side + f + seg); if (b) b.rotation.set(0, 0, sg * c * w * 1.05); });
    });
    const tc = H.curl[0];
    const tm = nb(side + 'ThumbMetacarpal'), tp = nb(side + 'ThumbProximal'), td = nb(side + 'ThumbDistal');
    const fs = H.fist || 0;            // a fist: the thumb folds across the curled fingers instead of standing out
    const ta = H.tad || 0;             // a flat hand: the thumb lies along the index finger
    if (tm) tm.rotation.set(0, -sx * tc * (0.45 + 0.4 * fs) + sx * ta * 0.45, sg * tc * (0.25 + 0.15 * fs));
    if (tp) tp.rotation.set(0, -sx * tc * (0.35 + 0.25 * fs) + sx * ta * 0.15, sg * tc * (0.3 + 0.3 * fs));
    if (td) td.rotation.set(0, 0, sg * tc * (0.5 + 0.2 * fs));
    if (fs > 0.01 && tm && tp && td) fistThumb(side, tm, tp, fs);
  }
  // a fist: the thumb laid across the outside of the curled index and middle fingers. Aimed there by a few CCD passes
  // (the curl alone swings the thumb forward, out of the fist: it pointed back at her)
  const _q = [], _qa = () => new THREE.Quaternion();
  function fistThumb(side, tm, tp, fs) {
    const P = n => nb(side + n).getWorldPosition(V3());
    nb(side + 'Hand').updateWorldMatrix(true, true);
    const T = P('IndexIntermediate').lerp(P('IndexDistal'), 0.5).add(P('MiddleIntermediate').lerp(P('MiddleDistal'), 0.5)).multiplyScalar(0.5);
    T.addScaledVector(T.clone().sub(P('Hand').lerp(P('MiddleProximal'), 0.5)).normalize(), 0.011);
    const q0 = tm.quaternion.clone(), q1 = tp.quaternion.clone(), qw = _q[0] || (_q[0] = _qa()), pq = _q[1] || (_q[1] = _qa());
    for (let it = 0; it < 4; it++) for (const b of [tp, tm]) {
      b.updateWorldMatrix(true, true);
      const pd = P('ThumbDistal'), tip = pd.clone().addScaledVector(pd.clone().sub(P('ThumbProximal')), 0.75), piv = b.getWorldPosition(V3());
      qw.setFromUnitVectors(tip.sub(piv).normalize(), T.clone().sub(piv).normalize());
      b.parent.getWorldQuaternion(pq);
      b.quaternion.premultiply(pq.clone().invert().multiply(qw).multiply(pq));
    }
    if (fs < 1) { tm.quaternion.slerpQuaternions(q0, tm.quaternion.clone(), fs); tp.quaternion.slerpQuaternions(q1, tp.quaternion.clone(), fs); }
    tm.updateWorldMatrix(false, true);
  }
  // how deep her forearm or hand has sunk into her body (bust, obi, kimono), measured in her upper chest's rest frame
  function bodyPen(side) {
    const F = S.fm, uc = nb('upperChest') || nb('chest'); if (!F || !uc || !S.ucRest) return 0;
    uc.updateWorldMatrix(true, false);
    const M = S._m || (S._m = new THREE.Matrix4()), Mi = S._mi || (S._mi = new THREE.Matrix4());
    M.copy(S.ucRest).multiply(Mi.copy(uc.matrixWorld).invert());
    const sd = side === 'R' ? 'right' : 'left', e = nb(sd + 'LowerArm'), h = nb(sd + 'Hand'), m = nb(sd + 'MiddleProximal'), d = nb(sd + 'MiddleDistal');
    if (!e || !h) return 0;
    const pe = e.getWorldPosition(V3()), ph = h.getWorldPosition(V3()), pm = m ? m.getWorldPosition(V3()) : ph.clone(), pd = d ? d.getWorldPosition(V3()) : pm.clone();
    const pts = [[pe, 0.04], [pe.clone().lerp(ph, 0.33), 0.035], [pe.clone().lerp(ph, 0.66), 0.031], [ph, 0.025], [ph.clone().lerp(pm, 0.6), 0.015], [pd, 0.009]];
    let pen = 0;
    for (const [p, r] of pts) {
      p.applyMatrix4(M);
      const fx = (p.x - F.x0) / F.c, fy = (p.y - F.y0) / F.c, ix = Math.floor(fx), iy = Math.floor(fy);
      if (ix < 0 || iy < 0 || ix >= F.nx - 1 || iy >= F.ny - 1) continue;
      const k = iy * F.nx + ix, a = [k, k + 1, k + F.nx, k + F.nx + 1];
      if (a.some(j => F.zf[j] < -8)) continue;
      const u = fx - ix, v = fy - iy, bl = (A, j) => A[a[0]] * (1 - u) * (1 - v) + A[a[1]] * u * (1 - v) + A[a[2]] * (1 - u) * v + A[a[3]] * u * v;
      const zf = bl(F.zf), zb = bl(F.zb);
      if (p.z > zb - r && p.z < zf + r) pen = Math.max(pen, zf + r - p.z);
    }
    return pen;
  }
  // each hand as a few balls (palm, wrist, each finger's tip); the deepest overlap between her two hands, if any
  const _hp = [[], []];
  function handOverlap() {
    const root = (S.vrm.humanoid && S.vrm.humanoid.normalizedHumanBonesRoot) || (nb('hips') && nb('hips').parent);
    if (!root) return null;
    root.updateWorldMatrix(true, true);
    const wp = (b, v) => b.getWorldPosition(v || V3());
    ['left', 'right'].forEach((side, k) => {
      const out = _hp[k]; out.length = 0;
      const h = nb(side + 'Hand'), mp = nb(side + 'MiddleProximal'); if (!h) return;
      const ph = wp(h); out.push([ph, 0.012]);
      if (mp) out.push([ph.clone().lerp(wp(mp), 0.6), 0.0135]);
      for (const f of ['Index', 'Little']) { const pp = nb(side + f + 'Proximal'); if (pp) out.push([ph.clone().lerp(wp(pp), 0.62), 0.011]); }
      for (const f of ['Index', 'Middle', 'Ring', 'Little']) { const a = nb(side + f + 'Proximal'), b2 = nb(side + f + 'Intermediate'); if (a && b2) out.push([wp(a).lerp(wp(b2), 0.5), 0.0085]); }
      for (const [f, a, b2, r] of [['Thumb', 'Proximal', 'Distal', 0.009], ['Index', 'Intermediate', 'Distal', 0.008], ['Middle', 'Intermediate', 'Distal', 0.008], ['Ring', 'Intermediate', 'Distal', 0.008], ['Little', 'Intermediate', 'Distal', 0.0075]]) {
        const ba = nb(side + f + a), bb = nb(side + f + b2); if (!ba || !bb) continue;
        const pa = wp(ba), pb = wp(bb); out.push([pb.clone().addScaledVector(pb.clone().sub(pa), 0.9), r]); out.push([pa.clone().lerp(pb, 0.5), r]);
      }
    });
    let best = null;
    for (const [pl, rl] of _hp[0]) for (const [pr, rr] of _hp[1]) {
      const d = pl.distanceTo(pr), o = rl + rr - d;
      if (o > 0 && (!best || o > best.o)) best = { o, n: d > 1e-6 ? pl.clone().sub(pr).divideScalar(d) : V3(1, 0, 0) };
    }
    return best;
  }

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
  }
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
  window.KHair = { wind(level) { HAIR.level = Math.max(0, Math.min(1.5, +level || 0)); }, get level() { return HAIR.level; }, get count() { return HAIR.joints.length; }, get frozen() { return HAIR.frozen || 0; } };

  const KBody = {
    get ready() { return S.ready; },
    get debug() { return { lm: S.lm, rest: S.rest, fm: S.fm && { x0: S.fm.x0, y0: S.fm.y0, nx: S.fm.nx, ny: S.fm.ny } }; },
    GEST,
    attach(vrm) {
      THREE = window.VRMKit.THREE; S.vrm = vrm; S.ready = false;
      try { measure(); } catch (e) { console.warn('KBody: could not measure the model', e); return false; }
      S.hips0 = nb('hips') ? nb('hips').position.clone() : null;
      S.sleeves = 0;                       // the sleeves are cloth now (cloth.js)
      try { hairAttach(vrm); } catch (e) { console.warn('KBody: hair', e); }
      S.to = pose('neutral'); S.from = S.to; S.k = 1; S.mood = 'neutral'; S.moodT = 0; S.ready = true;
      return true;
    },
    info() { return { sleeves: S.sleeves, lm: S.lm && Object.fromEntries(Object.entries(S.lm).map(([k, v]) => [k, v && v.toArray().map(x => +x.toFixed(3))])), len: S.len, sign: S.sign }; },
    blush(v) {
      if (!S.ready || !S.blushM || !S.blushM.length) return false;
      const o = Math.max(0, Math.min(1, v || 0)) * 0.8; S.blushMat.opacity = o; for (const m of S.blushM) m.visible = o > 0.01;
      return true;
    },
    snap(mood) { S.mood = mood; S.to = pose(mood); S.from = S.to; S.k = 1; S.moodT = 3; },
    update(dt, t, mood, speaking, headQ) {
      if (!S.ready) return;
      hairUpdate(t);
      if (mood !== S.mood) { const cur = S.k < 1 ? blendPose(S.from, S.to, ease(S.k)) : S.to; S.from = cur; S.to = pose(mood); S.k = 0; S.mood = mood; S.moodT = 0; }
      S.k = Math.min(1, S.k + dt / 0.55); S.moodT += dt;
      const P = S.k < 1 ? blendPose(S.from, S.to, ease(S.k)) : S.to;
      const mt = S.moodT, fresh = Math.max(0, 1 - mt / 1.8);                       // flourishes fade after the first moments
      // ---- her trunk: breathing, a slow weight shift, the mood's lean, a small bounce or shake ----
      const breath = Math.sin(t * 1.55), sway = Math.sin(t * 0.55) * 0.012 + Math.sin(t * 0.23) * 0.006;
      const hips = nb('hips'), spine = nb('spine'), chest = nb('chest'), upc = nb('upperChest');
      const lean = P.lean, slump = P.slump;
      if (hips) { hips.rotation.set(0, Math.sin(t * 0.31) * 0.02, sway); }
      if (spine) spine.rotation.set(lean[0] * 0.45 + slump * 0.03, Math.sin(t * 0.31) * -0.012, -sway * 0.7 + lean[2] * 0.5);
      if (chest) chest.rotation.set(lean[0] * 0.35 + breath * 0.008 + slump * 0.03, 0, -sway * 0.3 + lean[2] * 0.3);
      if (upc) upc.rotation.set(lean[0] * 0.2 - breath * 0.006 + (P.shake ? Math.sin(t * 22) * 0.012 * P.shake * fresh : 0), 0, P.shake ? Math.sin(t * 17) * 0.01 * P.shake * fresh : 0);
      if (hips && S.hips0) hips.position.set(S.hips0.x + sway * 0.25, S.hips0.y + (P.bounce ? Math.abs(Math.sin(mt * 6.5)) * 0.018 * P.bounce * fresh : 0), S.hips0.z);
      // ---- the arms ----
      const shrug = P.shrug + Math.max(0, breath) * 0.08, tg = {};
      for (const s of ['R', 'L']) {
        const H = P[s];
        const tgt = H.target.clone();
        if (H.wave) tgt.x += Math.sin(mt * 9) * 0.035 * H.wave * (0.35 + 0.65 * fresh);
        if (H.clap) { const open = (1 - Math.cos(mt * 13)) * 0.5 * fresh; tgt.x += (s === 'R' ? -1 : 1) * open * 0.07 * H.clap; }
        if (H.pump) tgt.y += Math.max(0, Math.sin(mt * 7)) * 0.04 * H.pump * fresh;
        if (H.tap) tgt.x += (s === 'R' ? -1 : 1) * (1 - Math.cos(mt * 9)) * 0.5 * 0.012 * H.tap;
        if (H.hold > 0.01 && s === 'L') {      // her left hand cups her right elbow
          const el = nb('rightLowerArm'); if (el) { el.updateWorldMatrix(true, false); const ep = el.getWorldPosition(V3()).add(H.hd); tgt.lerp(ep, H.hold); }
        }
        if (speaking && (H.beat || s === 'R')) { const b = Math.sin(t * 6.3) * Math.sin(t * 1.7); tgt.y += b * 0.010 * (H.beat ? 1.6 : 0.5); tgt.z += b * 0.006 * (H.beat ? 1.6 : 0.5); }
        tgt.y += breath * 0.003;
        // hands near her face follow her head's tilt and turn
        if (H.face && headQ) { const piv = S.rest.neck; tgt.sub(piv).applyQuaternion(headQ).add(piv); }
        tg[s] = tgt; placeArm(s, tgt, H, shrug);
      }
      // her arms stay outside her body: where a forearm or hand would sink into her bust, obi or kimono, the hand moves out in front
      const ucw = nb('upperChest') || nb('chest');
      if (ucw && S.fm) {
        ucw.updateWorldMatrix(true, false); const fwd = V3(0, 0, 1).transformDirection(ucw.matrixWorld.clone().multiply(new THREE.Matrix4().copy(S.ucRest).invert()));
        for (let it = 0; it < 3; it++) { let moved = false; for (const s of ['R', 'L']) { const pen = bodyPen(s); if (pen > 0.002) { tg[s].addScaledVector(fwd, pen * 1.15); placeArm(s, tg[s], P[s], shrug); moved = true; } } if (!moved) break; }
      }
      // her two hands never pass through each other: where they would, both move apart and the arms are solved again
      for (let it = 0; it < 5; it++) {
        const fix = handOverlap(); if (!fix) break;
        tg.L.addScaledVector(fix.n, fix.o * 0.55); tg.R.addScaledVector(fix.n, -fix.o * 0.55);
        placeArm('L', tg.L, P.L, shrug); placeArm('R', tg.R, P.R, shrug);
      }
    }
  };
  window.KBody = KBody;
})();
