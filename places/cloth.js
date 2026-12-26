/* Kotohana — kimono sleeves that hang and swing like silk.
   The loose part of each sleeve (beyond the elbow) moves as cloth. Each frame every particle gets the place silk would
   hang: its ring of fabric slides down until it rests on the top of the forearm, so the sleeve stays on her arm and
   its cuff sags a little below it (since 2 Dec the sleeves are slim; letting a sleeve fall back from a raised arm,
   CFG.lift, is off). Particles chase those places with inertia (so the sleeves sway and
   settle), never stretch past their cut, and are kept off her arms, body and head by capsules that follow her bones.
   The sleeve stays pinned where it hugs the upper arm and elbow. VRoid trimmed away the forearms hidden under the sleeves, so they are
   rebuilt from the edge of each hand: a sleeve can slide back and show her wrist.
   API: KCloth.attach(vrm) once; KCloth.step(dt) after vrm.update(dt); KCloth.settle(seconds) for a held pose;
   KCloth.enable(bool) (off = the sleeves as modelled, used for the chibi form). */
(function () {
  'use strict';
  let T = null;
  const S = { ready: false, on: true, k: {} };
  const CFG = {
    hz: 90, damp: 0.94, pull: 0.09, iters: 2, stretch: 0.6, gravity: 9.8, maxDev: 0.16,
    droop: 0.6, armR: 0.047, ext: 0.12, hangAngle: 0.87, lift: false,
    pinR: 0.052, pinX: 0.285, thick: 0.007, other: 0.026, sepR: 0.032, sepK: 0.6, bodyM: 0.011,
    linKeep: 0, linGap: 0.003, cuff: 0.016
  };
  const nameOf = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return (m && m.name) || ''; };

  function attach(vrm) {
    T = window.VRMKit.THREE;
    S.vrm = vrm;
    const sk = [];
    vrm.scene.traverse(o => { if (o.isSkinnedMesh) sk.push(o); });
    const outer = sk.find(o => /Tops_01_CLOTH_01/.test(nameOf(o)));
    const lining = sk.find(o => /Tops_01_CLOTH(?![_\d])/.test(nameOf(o)));
    const skin = sk.find(o => /Body_00_SKIN/.test(nameOf(o)));
    if (!outer || !skin) { S.err = 'no kimono/skin mesh'; return false; }
    const bones = outer.skeleton.bones, invs = outer.skeleton.boneInverses;
    const BI = new Map(bones.map((b, i) => [b, i]));
    const byName = {}; bones.forEach((b, i) => { byName[b.name] = i; });
    const bindPos = n => byName[n] == null ? null : new T.Vector3().setFromMatrixPosition(new T.Matrix4().copy(invs[byName[n]]).invert());
    const J = {};
    for (const s of ['L', 'R']) J[s] = { Sh: bindPos('J_Bip_' + s + '_UpperArm'), E: bindPos('J_Bip_' + s + '_LowerArm'), W: bindPos('J_Bip_' + s + '_Hand'), ub: byName['J_Bip_' + s + '_UpperArm'], lb: byName['J_Bip_' + s + '_LowerArm'], hb: byName['J_Bip_' + s + '_Hand'] };
    if (!J.L.E || !J.R.E) { S.err = 'no arm bones'; return false; }
    S.J = J; S.bones = bones; S.invs = invs; S.byName = byName;
    const ARM = { L: /^J_(Bip|Sec)_L_.*(UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little|Sleeve)/, R: /^J_(Bip|Sec)_R_.*(UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little|Sleeve)/ };

    /* ---------- the forearms ---------- */
    S.forearms = [];
    for (const s of ['L', 'R']) { try { const f = buildForearm(skin, s, J[s], BI); if (f) S.forearms.push(f); } catch (e) { console.warn('KCloth forearm', s, e); } }

    /* ---------- the particles ---------- */
    const P = [], key = new Map();
    const meshes = [outer, lining].filter(Boolean);
    const MS = [];
    for (const mesh of meshes) {
      const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      const mb = mesh.skeleton.bones, bm = mesh.bindMatrix;
      const n = pos.count, isS = new Uint8Array(n), side = new Uint8Array(n);
      const p = new T.Vector3();
      for (let i = 0; i < n; i++) {
        p.fromBufferAttribute(pos, i);
        if (Math.abs(p.x) < 0.2) continue;
        const s = p.x > 0 ? 'L' : 'R';
        let w = 0;
        for (let k = 0; k < 4; k++) { const wk = sw.getComponent(i, k); if (wk > 0 && ARM[s].test(mb[si.getComponent(i, k)].name)) w += wk; }
        if (w > 0.5) { isS[i] = 1; side[i] = s === 'L' ? 0 : 1; }
      }
      const idx = g.index.array, keep = [], tris = [];
      const usedOutside = new Uint8Array(n);
      for (let f = 0; f < idx.length; f += 3) {
        const a = idx[f], b = idx[f + 1], c = idx[f + 2];
        if (isS[a] && isS[b] && isS[c]) tris.push(a, b, c);
        else { keep.push(a, b, c); usedOutside[a] = 1; usedOutside[b] = 1; usedOutside[c] = 1; }
      }
      const pid = new Int32Array(n).fill(-1);
      for (let i = 0; i < n; i++) {
        if (!isS[i]) continue;
        p.fromBufferAttribute(pos, i).applyMatrix4(bm);
        const kq = Math.round(p.x * 2e4) + ',' + Math.round(p.y * 2e4) + ',' + Math.round(p.z * 2e4);
        let id = key.get(kq);
        if (id == null) {
          id = P.length; key.set(kq, id);
          const inf = [];
          for (let k = 0; k < 4; k++) { const wk = sw.getComponent(i, k); if (wk > 0) inf.push([BI.get(mb[si.getComponent(i, k)]), wk]); }
          P.push({ b: p.clone(), inf, side: side[i], pin: 0, lin: mesh === lining });
        }
        if (usedOutside[i]) P[id].pin = 1;
        pid[i] = id;
      }
      MS.push({ mesh, g, keep, tris, pid });
    }
    const N = P.length;
    if (!N) { S.err = 'no sleeve vertices'; return false; }

    // each particle at rest: how far along the forearm it sits (from the elbow; negative up the upper arm), how far from
    // the arm, how loose it is, and how much it hangs from the forearm rather than the upper arm
    const sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
    for (const q of P) {
      const j = J[q.side ? 'R' : 'L'], EW = j.W.clone().sub(j.E), SE = j.E.clone().sub(j.Sh), Lf = EW.length();
      const ufa = q.b.clone().sub(j.E).dot(EW) / Lf;
      const tua = Math.min(1, Math.max(0, q.b.clone().sub(j.Sh).dot(SE) / SE.lengthSq()));
      const rua = q.b.distanceTo(j.Sh.clone().addScaledVector(SE, tua));
      const rfa = q.b.distanceTo(j.E.clone().addScaledVector(EW, Math.max(0, ufa) / Lf));
      q.ufa = ufa; q.r = ufa < 0 ? rua : rfa;
      if (Math.abs(q.b.x) < CFG.pinX || (ufa < 0.05 && q.r < CFG.pinR)) q.pin = 1;
      q.wfree = q.pin ? 0 : Math.max(sm((ufa - 0.03) / 0.05), sm((q.r - CFG.pinR) / 0.035)) * sm((Math.abs(q.b.x) - CFG.pinX) / 0.05);
      q.wfa = sm((ufa + 0.02) / 0.10);
    }

    // the inner cuff (the lining's tube round the wrist): when the hand rises it drops into the bag with the bell around it
    const bellR = [0, 1].map(sd => { const t = new Float32Array(16); for (const q of P) if (q.side === sd && !q.lin && q.ufa > 0) { const b = Math.min(15, Math.floor(q.ufa / 0.02)); t[b] = Math.max(t[b], q.r); } for (let b = 1; b < 16; b++) if (!t[b]) t[b] = t[b - 1]; return t; });
    for (const q of P) { q.rb = 0; if (!q.pin && q.ufa > 0.08 && (q.lin || q.r < 0.06)) q.rb = Math.max(0, bellR[q.side][Math.min(15, Math.floor(q.ufa / 0.02))] * 0.95 - q.r); }

    // constraints: every edge of the sleeve, the bends across each pair of triangles, lining glued to the outer cloth
    const E = new Map(), opp = new Map();
    const addE = (a, b, c) => {
      if (a === b) return;
      const k = a < b ? a * N + b : b * N + a;
      if (!E.has(k)) E.set(k, [Math.min(a, b), Math.max(a, b)]);
      if (c != null && c !== a && c !== b) { const o = opp.get(k); if (o) { if (o.length < 2) o.push(c); } else opp.set(k, [c]); }
    };
    for (const m of MS) for (let f = 0; f < m.tris.length; f += 3) {
      const a = m.pid[m.tris[f]], b = m.pid[m.tris[f + 1]], c = m.pid[m.tris[f + 2]];
      addE(a, b, c); addE(b, c, a); addE(c, a, b);
    }
    const st = [], bd = [];
    for (const [k, [a, b]] of E) { if (P[a].pin && P[b].pin) continue; st.push(a, b, P[a].b.distanceTo(P[b].b)); }
    // the lining: each free lining particle held to its three nearest outer particles
    const outerIds = P.map((q, i) => i).filter(i => !P[i].lin);
    for (let i = 0; i < N; i++) {
      if (!P[i].lin || P[i].pin) continue;
      const near = outerIds.filter(o => P[o].side === P[i].side).map(o => [o, P[o].b.distanceTo(P[i].b)]).sort((x, y) => x[1] - y[1]).slice(0, 3);
      for (const [o, d] of near) if (d > 1e-5) st.push(i, o, d);
    }
    S.ST = Float32Array.from(st); S.BD = Float32Array.from(bd);

    // typed state
    S.N = N; S.P = P;
    S.X = new Float32Array(N * 3); S.Xp = new Float32Array(N * 3); S.R = new Float32Array(N * 3); S.R0 = new Float32Array(N * 3);
    S.pin = Uint8Array.from(P.map(q => q.pin));
    S.side = Uint8Array.from(P.map(q => q.side));
    S.wfree = Float32Array.from(P.map(q => q.wfree)); S.wfa = Float32Array.from(P.map(q => q.wfa)); S.ufa = Float32Array.from(P.map(q => q.ufa)); S.rb = Float32Array.from(P.map(q => q.rb));
    S.Tg = new Float32Array(N * 3); S.Tg0 = new Float32Array(N * 3);
    S.used = [...new Set(P.flatMap(q => q.inf.map(x => x[0])))];
    S.M = new Float32Array(bones.length * 16);

    /* ---------- the colliders ---------- */
    S.col = buildColliders(byName, bindPos, sk, ARM);

    /* ---------- the meshes that show the simulated cloth ---------- */
    S.MS = MS;
    const cuffU = [0, 1].map(sd => { const a = P.filter(q => q.side === sd && !q.lin).map(q => q.ufa).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length * 0.97)] : 9; });
    for (const m of MS) {
      m.orig = m.g.index;
      if (m.mesh === lining) {   // the slim sleeve needs no inner tube: its own inside shows at the cuff (the old tube poked through)
        const t2 = [];
        for (let f = 0; f < m.tris.length; f += 3) {
          const a = P[m.pid[m.tris[f]]], b = P[m.pid[m.tris[f + 1]]], c = P[m.pid[m.tris[f + 2]]];
          if (CFG.linKeep > 0 && Math.max(a.ufa, b.ufa, c.ufa) > cuffU[a.side] - CFG.linKeep) t2.push(m.tris[f], m.tris[f + 1], m.tris[f + 2]);
        }
        m.shown = t2;
      }
      const shown = m.shown || m.tris;
      m.cut = new T.BufferAttribute(m.orig.array.constructor.from(m.keep), 1);
      const used = [...new Set(shown)], remap = new Map(used.map((v, i) => [v, i]));
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(used.length * 3), 3));
      g.setAttribute('normal', new T.BufferAttribute(new Float32Array(used.length * 3), 3));
      if (m.g.attributes.uv) { const uv = m.g.attributes.uv, a = new Float32Array(used.length * 2); used.forEach((v, i) => { a[i * 2] = uv.getX(v); a[i * 2 + 1] = uv.getY(v); }); g.setAttribute('uv', new T.BufferAttribute(a, 2)); }
      g.setIndex(shown.map(v => remap.get(v)));
      const mats = Array.isArray(m.mesh.material) ? m.mesh.material : [m.mesh.material];
      mats.forEach((_, i) => g.addGroup(0, shown.length, i));
      m.vp = Int32Array.from(used.map(v => m.pid[v]));
      let mm = m.mesh.material;
      if (m.mesh === outer) {
        const base = Array.isArray(mm) ? mm[0] : mm, surf = base.clone(); surf.side = base.side;   // both faces, as modelled: where cloth folds, it shows cloth
        // silk catches light: the hanging sleeves' shadow side a little lighter and softer than the stiff cut's
        const U = surf.uniforms || {};
        if (U.shadeColorFactor && U.litFactor) U.shadeColorFactor.value.lerp(U.litFactor.value, 0.45);
        if (U.shadingShiftFactor) U.shadingShiftFactor.value -= 0.08;
        if (U.shadingToonyFactor) U.shadingToonyFactor.value = Math.min(U.shadingToonyFactor.value, 0.7);
        mm = Array.isArray(mm) ? [surf].concat(mm.slice(1)) : surf;
      }
      m.sim = new T.Mesh(g, mm);
      m.sim.name = 'KCloth_' + m.mesh.name; m.sim.frustumCulled = false; m.sim.renderOrder = m.mesh.renderOrder;
      m.sim.matrixAutoUpdate = false;
      vrm.scene.add(m.sim);
    }
    S.AN = anchors(P, MS.find(m => m.mesh === outer), J);
    S.inv = new T.Matrix4();
    S.ready = true;
    enable(true);
    reset();
    return true;
  }

  /* the lining stays inside the outer cloth: each lining particle held on the inner side of the outer triangle beside it */
  function anchors(P, om, J) {
    const A = []; if (!om) return new Float32Array(0);
    const ot = []; for (let f = 0; f < om.tris.length; f += 3) ot.push([om.pid[om.tris[f]], om.pid[om.tris[f + 1]], om.pid[om.tris[f + 2]]]);
    const cen = ot.map(([a, b, c]) => P[a].b.clone().add(P[b].b).add(P[c].b).multiplyScalar(1 / 3));
    const tri = new T.Triangle(), pl = new T.Plane(), pp = new T.Vector3(), bc = new T.Vector3(), nr = new T.Vector3(), cl = new T.Vector3(), seg = new T.Line3();
    for (let i = 0; i < P.length; i++) {
      const q = P[i]; if (!q.lin || q.pin) continue;
      let best = null, bd = 0.025;
      for (let t = 0; t < ot.length; t++) {
        const [a, b, c] = ot[t]; if (P[a].side !== q.side || cen[t].distanceToSquared(q.b) > 0.0036) continue;
        tri.set(P[a].b, P[b].b, P[c].b); tri.getPlane(pl);
        const d = Math.abs(pl.distanceToPoint(q.b)); if (d >= bd) continue;
        pl.projectPoint(q.b, pp); tri.getBarycoord(pp, bc);
        if (bc.x < -0.05 || bc.y < -0.05 || bc.z < -0.05) continue;
        bd = d; best = [a, b, c, bc.x, bc.y, bc.z, pp.clone()];
      }
      if (!best) continue;
      const [a, b, c, u, v, w, Q] = best, j = J[q.side ? 'R' : 'L'];
      tri.set(P[a].b, P[b].b, P[c].b); tri.getNormal(nr);
      seg.set(j.Sh, j.E); seg.closestPointToPoint(Q, true, cl); const d1 = cl.distanceToSquared(Q); const c1 = cl.clone();
      seg.set(j.E, j.W.clone().addScaledVector(j.W.clone().sub(j.E), 0.5)); seg.closestPointToPoint(Q, true, cl);
      const out = Q.clone().sub(cl.distanceToSquared(Q) < d1 ? cl : c1), sg = nr.dot(out) < 0 ? -1 : 1;
      const s0 = q.b.clone().sub(Q).dot(nr) * sg;
      A.push(i, a, b, c, u, v, w, Math.min(s0, -CFG.linGap), sg);
    }
    return Float32Array.from(A);
  }
  function keepIn() {
    const A = S.AN, X = S.X; if (!A || !A.length) return;
    for (let k = 0; k < A.length; k += 9) {
      const i = A[k] * 3, a = A[k + 1] * 3, b = A[k + 2] * 3, c = A[k + 3] * 3, u = A[k + 4], v = A[k + 5], w = A[k + 6], lim = A[k + 7], sg = A[k + 8];
      const e1x = X[b] - X[a], e1y = X[b + 1] - X[a + 1], e1z = X[b + 2] - X[a + 2], e2x = X[c] - X[a], e2y = X[c + 1] - X[a + 1], e2z = X[c + 2] - X[a + 2];
      let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const nl = Math.hypot(nx, ny, nz); if (nl < 1e-10) continue;
      nx *= sg / nl; ny *= sg / nl; nz *= sg / nl;
      const qx = X[a] * u + X[b] * v + X[c] * w, qy = X[a + 1] * u + X[b + 1] * v + X[c + 1] * w, qz = X[a + 2] * u + X[b + 2] * v + X[c + 2] * w;
      const sd = (X[i] - qx) * nx + (X[i + 1] - qy) * ny + (X[i + 2] - qz) * nz;
      if (sd > lim) { const e = sd - lim; X[i] -= nx * e; X[i + 1] -= ny * e; X[i + 2] -= nz * e; }
    }
  }

  /* the forearm VRoid removed: rings swept from the open edge of the hand back past the elbow */
  function buildForearm(skin, s, j, BI) {
    const g = skin.geometry, pos = g.attributes.position, idx = g.index.array, nrm = g.attributes.normal, uv = g.attributes.uv;
    const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, mb = skin.skeleton.bones;
    const dir = j.W.clone().sub(j.E).normalize(), sx = s === 'L' ? 1 : -1;
    const n = pos.count, canon = new Int32Array(n), seen = new Map(), p = new T.Vector3();
    for (let i = 0; i < n; i++) { p.fromBufferAttribute(pos, i); const k = Math.round(p.x * 2e4) + ',' + Math.round(p.y * 2e4) + ',' + Math.round(p.z * 2e4); if (!seen.has(k)) seen.set(k, i); canon[i] = seen.get(k); }
    const inHand = i => { p.fromBufferAttribute(pos, i); return p.x * sx > 0.40; };
    const cnt = new Map();
    for (let f = 0; f < idx.length; f += 3) {
      const a = idx[f], b = idx[f + 1], c = idx[f + 2];
      if (!(inHand(a) && inHand(b) && inHand(c))) continue;
      for (const [x, y] of [[a, b], [b, c], [c, a]]) { const u = canon[x], v = canon[y], k = u < v ? u + ',' + v : v + ',' + u; cnt.set(k, (cnt.get(k) || 0) + 1); }
    }
    const ring = new Set();
    for (const [k, c] of cnt) {
      if (c !== 1) continue;
      const [u, v] = k.split(',').map(Number);
      const du = p.fromBufferAttribute(pos, u).clone().sub(j.W).dot(dir), dv = p.fromBufferAttribute(pos, v).clone().sub(j.W).dot(dir);
      if (du < 0.025 && dv < 0.025) { ring.add(u); ring.add(v); }
    }
    if (ring.size < 6) return null;
    const R = [...ring].map(i => ({ i, p: new T.Vector3().fromBufferAttribute(pos, i) }));
    const c0 = R.reduce((a, q) => a.add(q.p), new T.Vector3()).multiplyScalar(1 / R.length);
    const up = new T.Vector3(0, 1, 0), e1 = up.clone().addScaledVector(dir, -up.dot(dir)).normalize(), e2 = dir.clone().cross(e1);
    for (const q of R) { const o = q.p.clone().sub(c0); q.a = Math.atan2(o.dot(e2), o.dot(e1)); }
    R.sort((x, y) => x.a - y.a);
    // the skin's texture is cut at the hand's edge: take each ring's colour from 2 cm inside the hand
    const handV = []; for (let i = 0; i < n; i++) if (inHand(i)) handV.push(i);
    for (const q of R) {
      const want = q.p.clone().addScaledVector(dir, 0.02); let best = q.i, bd = 1e9;
      for (const i of handV) { const d = p.fromBufferAttribute(pos, i).distanceToSquared(want); if (d < bd) { bd = d; best = i; } }
      q.ui = best;
    }
    const K = R.length, NR = 7;
    const back = j.E.clone().sub(c0).dot(dir) * -0.40;                 // from the hand's edge 40 % of the way to the elbow: it only fills the view into the cuff (with 60 % it came through the sleeve near her elbow)
    const V = [], UV = [], SI = [], SW = [], NR0 = [];
    for (let r = 0; r <= NR; r++) {
      const t = r / NR, sc = (1 + 0.09 * Math.pow(t, 0.7)) * (1 - 0.45 * Math.pow(Math.max(0, (t - 0.55) / 0.45), 2));      // thinner at its far end, out of the cloth's way
      const c = c0.clone().addScaledVector(dir, -back * t);
      for (const q of R) {
        const o = q.p.clone().sub(c0); const along = o.dot(dir); o.addScaledVector(dir, -along);
        const v = r === 0 ? c0.clone().add(o.multiplyScalar(1.05)).addScaledVector(dir, along + 0.004) : c.clone().add(o.multiplyScalar(sc * 1.03)).addScaledVector(dir, along * (1 - t));
        V.push(v.x, v.y, v.z);
        if (uv) UV.push(uv.getX(q.ui), uv.getY(q.ui));
        // weights: the hand's own at its edge, easing to the forearm bone
        const m = new Map();
        const kh = Math.pow(1 - t, 2);
        for (let k = 0; k < 4; k++) { const w = sw.getComponent(q.i, k); if (w > 0) { const b = si.getComponent(q.i, k); m.set(b, (m.get(b) || 0) + w * kh); } }
        const lbi = mb.indexOf(S.bones[j.lb]);
        m.set(lbi, (m.get(lbi) || 0) + (1 - kh));
        const top = [...m].sort((x, y) => y[1] - x[1]).slice(0, 4), tot = top.reduce((a, x) => a + x[1], 0);
        for (let k = 0; k < 4; k++) { SI.push(top[k] ? top[k][0] : 0); SW.push(top[k] ? top[k][1] / tot : 0); }
        if (r === 0) NR0.push(nrm.getX(q.i), nrm.getY(q.i), nrm.getZ(q.i));
      }
    }
    const I = [];
    for (let r = 0; r < NR; r++) for (let k = 0; k < K; k++) {
      const a = r * K + k, b = r * K + (k + 1) % K, c = (r + 1) * K + k, d = (r + 1) * K + (k + 1) % K;
      I.push(a, c, b, b, c, d);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(V), 3));
    if (UV.length) geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(UV), 2));
    geo.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(SI), 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(new Float32Array(SW), 4));
    geo.setIndex(I);
    geo.computeVertexNormals();
    // facing outward?
    const nv = new T.Vector3().fromBufferAttribute(geo.attributes.normal, K * 3), pv = new T.Vector3().fromBufferAttribute(geo.attributes.position, K * 3);
    const ax = c0.clone().addScaledVector(dir, -back * 3 / NR);
    if (nv.dot(pv.clone().sub(ax)) < 0) { for (let f = 0; f < I.length; f += 3) { const t = I[f + 1]; I[f + 1] = I[f + 2]; I[f + 2] = t; } geo.setIndex(I); geo.computeVertexNormals(); }
    const na = geo.attributes.normal; for (let k = 0; k < K; k++) na.setXYZ(k, NR0[k * 3], NR0[k * 3 + 1], NR0[k * 3 + 2]);
    const mats = Array.isArray(skin.material) ? skin.material : [skin.material];
    mats.forEach((_, i) => geo.addGroup(0, I.length, i));
    const m = new T.SkinnedMesh(geo, skin.material);
    m.name = 'KCloth_forearm_' + s; m.frustumCulled = false;
    m.position.copy(skin.position); m.quaternion.copy(skin.quaternion); m.scale.copy(skin.scale);
    skin.parent.add(m);
    m.bind(skin.skeleton, skin.bindMatrix);
    // the shadow inside the sleeve: the further in, the darker her arm; without it the arm looks cut off where the sleeve's inner end closes round it
    try {
      const sg = new T.BufferGeometry(), P = geo.attributes.position.array.slice(), NA = geo.attributes.normal.array, col = new Float32Array(V.length / 3 * 4), DARK = [0, 0.20, 0.44, 0.68, 0.86, 0.95, 1, 1];
      for (let i = 0; i < V.length / 3; i++) { for (let k = 0; k < 3; k++) P[i * 3 + k] += NA[i * 3 + k] * 0.0007; col.set([1, 1, 1, DARK[Math.floor(i / K)]], i * 4); }
      sg.setAttribute('position', new T.BufferAttribute(P, 3)); sg.setAttribute('color', new T.BufferAttribute(col, 4)); sg.setAttribute('skinIndex', geo.attributes.skinIndex); sg.setAttribute('skinWeight', geo.attributes.skinWeight); sg.setIndex(geo.index);
      const sh = new T.SkinnedMesh(sg, new T.MeshBasicMaterial({ color: 0x2a2240, transparent: true, vertexColors: true, depthWrite: false })); sh.name = 'KCloth_shade_' + s; sh.frustumCulled = false; sh.renderOrder = 3;
      sh.position.copy(skin.position); sh.quaternion.copy(skin.quaternion); sh.scale.copy(skin.scale); skin.parent.add(sh); sh.bind(skin.skeleton, skin.bindMatrix);
    } catch (e) { console.warn('KCloth shade', s, e); }
    return { mesh: m, ring: K };
  }

  /* capsules and spheres that follow her bones: arms, hands, torso (measured from the kimono), thighs, neck, head */
  function buildColliders(byName, bindPos, sk, ARM) {
    const C = [];
    const add = (bone, a, b, r) => {
      const bi = byName[bone]; if (bi == null || !a) return;
      const inv = S.invs[bi], sd = /_L_/.test(bone) ? 0 : /_R_/.test(bone) ? 1 : 2;
      C.push({ bi, a: a.clone().applyMatrix4(inv), b: (b || a).clone().applyMatrix4(inv), r, sd });
    };
    for (const s of ['L', 'R']) {
      const j = S.J[s], dir = j.W.clone().sub(j.E).normalize();
      add('J_Bip_' + s + '_UpperArm', j.Sh, j.E, 0.047);
      const mid = j.E.clone().lerp(j.W, 0.5);
      add('J_Bip_' + s + '_LowerArm', j.E, mid, 0.036); add('J_Bip_' + s + '_LowerArm', mid, j.W, 0.029);
      add('J_Bip_' + s + '_Hand', j.W, j.W.clone().addScaledVector(dir, 0.085), 0.024);
      for (const [z, r] of [[0.017, 0.019], [-0.017, 0.017]]) add('J_Bip_' + s + '_Hand', j.W.clone().add(new T.Vector3(0, -0.004, z * 0.7)), j.W.clone().addScaledVector(dir, 0.06).add(new T.Vector3(0, -0.004, z)), r);        // the thumb's side and the little finger's
      const ul = bindPos('J_Bip_' + s + '_UpperLeg'), ll = bindPos('J_Bip_' + s + '_LowerLeg');
      if (ul && ll) add('J_Bip_' + s + '_UpperLeg', ul, ll, 0.088);
    }
    // the torso is a height field: how far her kimono and obi stand out in front (and behind) at every centimetre
    const T0 = { X0: -0.27, Y0: 0.78, NX: 55, NY: 70, C: 0.01 }, NC = T0.NX * T0.NY;
    const zf = new Float32Array(NC).fill(-9), zb = new Float32Array(NC).fill(9);
    for (const mesh of sk) {
      const nm = nameOf(mesh); if (!/CLOTH_0[12]|KH_Obi/.test(nm)) continue;
      const pos = mesh.geometry.attributes.position, si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, mb = mesh.skeleton.bones;
      for (let i = 0; i < pos.count; i++) {
        let w = 0; for (let k = 0; k < 4; k++) { const wk = sw.getComponent(i, k); if (wk > 0 && (ARM.L.test(mb[si.getComponent(i, k)].name) || ARM.R.test(mb[si.getComponent(i, k)].name))) w += wk; }
        if (w > 0.25) continue;
        const ix = Math.round((pos.getX(i) - T0.X0) / T0.C), iy = Math.round((pos.getY(i) - T0.Y0) / T0.C);
        if (ix < 0 || iy < 0 || ix >= T0.NX || iy >= T0.NY) continue;
        const k = iy * T0.NX + ix, z = pos.getZ(i); if (z > zf[k]) zf[k] = z; if (z < zb[k]) zb[k] = z;
      }
    }
    for (let pass = 0; pass < 3; pass++) {                // close the gaps between vertices, then take the outer envelope
      const f2 = zf.slice(), b2 = zb.slice();
      for (let iy = 0; iy < T0.NY; iy++) for (let ix = 0; ix < T0.NX; ix++) {
        const k = iy * T0.NX + ix; let n = 0, mf = -9, mb2 = 9;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = ix + dx, y = iy + dy; if (x < 0 || y < 0 || x >= T0.NX || y >= T0.NY) continue; const j = y * T0.NX + x; if (zf[j] > -9) { n++; mf = Math.max(mf, zf[j]); mb2 = Math.min(mb2, zb[j]); } }
        if (zf[k] <= -9 ? n >= 4 : true) { if (n) { f2[k] = Math.max(zf[k], pass === 2 ? mf : zf[k] > -9 ? zf[k] : mf); b2[k] = Math.min(zb[k], pass === 2 ? mb2 : zb[k] < 9 ? zb[k] : mb2); } }
      }
      zf.set(f2); zb.set(b2);
    }
    const sb = byName['J_Bip_C_Spine'];
    S.torso = Object.assign(T0, { zf, zb, bi: sb, bindW: new T.Matrix4().copy(S.invs[sb]).invert(), M: new T.Matrix4(), Mi: new T.Matrix4(), cells: zf.reduce((a, v) => a + (v > -9 ? 1 : 0), 0) });
    const nk = bindPos('J_Bip_C_Neck'), hd = bindPos('J_Bip_C_Head');
    if (nk && hd) { add('J_Bip_C_Neck', nk, hd, 0.052); add('J_Bip_C_Head', hd.clone().add(new T.Vector3(0, 0.085, 0.012)), null, 0.118); }
    S.CW = new Float32Array(C.length * 8);
    return C;
  }

  /* ---------- per frame ---------- */
  const _m = () => new T.Matrix4();
  let MA = null, MB = null;
  function skinAll(out) {
    const P = S.P, M = S.M;
    MA = MA || _m(); MB = MB || _m();
    for (const bi of S.used) { MA.multiplyMatrices(S.bones[bi].matrixWorld, S.invs[bi]); M.set(MA.elements, bi * 16); }
    for (let i = 0; i < S.N; i++) {
      const q = P[i], x = q.b.x, y = q.b.y, z = q.b.z;
      let ox = 0, oy = 0, oz = 0;
      for (const [bi, w] of q.inf) {
        const e = bi * 16;
        ox += w * (M[e] * x + M[e + 4] * y + M[e + 8] * z + M[e + 12]);
        oy += w * (M[e + 1] * x + M[e + 5] * y + M[e + 9] * z + M[e + 13]);
        oz += w * (M[e + 2] * x + M[e + 6] * y + M[e + 10] * z + M[e + 14]);
      }
      out[i * 3] = ox; out[i * 3 + 1] = oy; out[i * 3 + 2] = oz;
    }
  }
  function updColliders() {
    const C = S.col, W = S.CW, v = new T.Vector3();
    const tb = S.torso; tb.Mi.multiplyMatrices(S.bones[tb.bi].matrixWorld, S.invs[tb.bi]); tb.M.copy(tb.Mi).invert();
    for (let c = 0; c < C.length; c++) {
      const m = S.bones[C[c].bi].matrixWorld;
      v.copy(C[c].a).applyMatrix4(m); W[c * 7] = v.x; W[c * 7 + 1] = v.y; W[c * 7 + 2] = v.z;
      v.copy(C[c].b).applyMatrix4(m); W[c * 7 + 3] = v.x; W[c * 7 + 4] = v.y; W[c * 7 + 5] = v.z;
      W[c * 7 + 6] = C[c].r + CFG.thick; S.CS = S.CS || new Uint8Array(C.length); S.CS[c] = C[c].sd;
    }
  }
  const AX = { L: [new Float32Array(9)], R: [new Float32Array(9)] };
  function updAxes() {
    for (const s of ['L', 'R']) {
      const j = S.J[s], a = AX[s][0], m1 = S.bones[j.ub].matrixWorld.elements, m2 = S.bones[j.lb].matrixWorld.elements, m3 = S.bones[j.hb].matrixWorld.elements;
      a[0] = m1[12]; a[1] = m1[13]; a[2] = m1[14]; a[3] = m2[12]; a[4] = m2[13]; a[5] = m2[14]; a[6] = m3[12]; a[7] = m3[13]; a[8] = m3[14];
    }
  }

  function reset() {
    if (!S.ready) return;
    S.vrm.scene.updateMatrixWorld(true);
    skinAll(S.R); updAxes(); targets(S.Tg);
    S.X.set(S.Tg); keepIn(); S.Xp.set(S.X); S.R0.set(S.R); S.Tg0.set(S.Tg); S.acc = 0;
    write(0);
  }

  /* where silk would hang now: the ring slid down onto the forearm, and back along it when the hand is raised */
  /* where silk would hang now. A raised forearm leaves its sleeve behind: the sleeve hangs from an arm held level
     (the forearm's heading, tipped down from the elbow), and the real forearm comes up out of the opening. Then each ring of fabric
     slides down until it rests on top of that arm, so the bag hangs below it; a lowered hand lets the cuff fall a
     little over the wrist. */
  const _q = [null, null], _qi = { q: null, v: null };
  function targets(out) {
    const X = S.R, N = S.N, wfree = S.wfree, wfa = S.wfa, ufa = S.ufa, side = S.side, armR = CFG.armR;
    if (!_qi.q) { _qi.q = new T.Quaternion(); _qi.v = new T.Vector3(); _q[0] = new T.Quaternion(); _q[1] = new T.Quaternion(); }
    const ax = [[], []], tmpA = new T.Vector3(), tmpV = new T.Vector3();
    for (let sd = 0; sd < 2; sd++) {
      const A = AX[sd ? 'R' : 'L'][0];
      for (const o of [0, 3]) {
        let x = A[o + 3] - A[o], y = A[o + 4] - A[o + 1], z = A[o + 5] - A[o + 2]; const L = Math.hypot(x, y, z) || 1; x /= L; y /= L; z /= L;
        ax[sd].push({ ox: A[o], oy: A[o + 1], oz: A[o + 2], L, x, y, z });
      }
      const U = ax[sd][0], F = ax[sd][1];
      // the arm the sleeve hangs from: the forearm, or — as the hand rises — that forearm laid level
      let hx = F.x * 0.5 + U.x, hz = F.z * 0.5 + U.z, hl = Math.hypot(hx, hz);
      if (hl < 1e-4) { hx = sd ? -1 : 1; hz = 0; hl = 1; }
      hx /= hl; hz /= hl;
      let k = CFG.lift ? Math.min(1, Math.max(0, F.y / 0.85)) : 0; k = k * k * (3 - 2 * k);
      const cb = Math.cos(CFG.hangAngle), sb = Math.sin(CFG.hangAngle);   // a raised forearm's sleeve falls this far below level
      let vx = F.x + (hx * cb - F.x) * k, vy = F.y + (-sb - F.y) * k, vz = F.z + (hz * cb - F.z) * k; const vl = Math.hypot(vx, vy, vz); vx /= vl; vy /= vl; vz /= vl;
      _q[sd].setFromUnitVectors(tmpA.set(F.x, F.y, F.z), tmpV.set(vx, vy, vz));
      F.vx = vx; F.vy = vy; F.vz = vz; F.k = k;
      for (const A2 of [U, F]) {
        const dx = A2 === F ? vx : A2.x, dy = A2 === F ? vy : A2.y, dz = A2 === F ? vz : A2.z, gA = -dy;
        A2.gA = gA; A2.px = -dx * gA; A2.py = -1 - dy * gA; A2.pz = -dz * gA; A2.dx = dx; A2.dy = dy; A2.dz = dz;
      }
    }
    const q = _qi.q, v = _qi.v;
    for (let i = 0; i < N; i++) {
      const k3 = i * 3; let tx = X[k3], ty = X[k3 + 1], tz = X[k3 + 2];
      const w = wfree[i];
      if (w > 0) {
        const [U, F] = ax[side[i]], wf = wfa[i];
        // carried round with the level arm
        let bx = tx, by = ty, bz = tz;
        if (F.k > 0 && wf > 0) {
          q.identity().slerp(_q[side[i]], wf);
          v.set(tx - F.ox, ty - F.oy, tz - F.oz).applyQuaternion(q);
          bx = F.ox + v.x; by = F.oy + v.y; bz = F.oz + v.z;
        }
        let dx = 0, dy = 0, dz = 0;
        if (wf < 1) {
          const t = Math.min(U.L, Math.max(0, (bx - U.ox) * U.dx + (by - U.oy) * U.dy + (bz - U.oz) * U.dz));
          const r = Math.hypot(bx - U.ox - U.dx * t, by - U.oy - U.dy * t, bz - U.oz - U.dz * t), e = Math.max(0, r - armR) * (1 - wf);
          dx += U.px * e; dy += U.py * e; dz += U.pz * e;
        }
        if (wf > 0) {
          const t = Math.max(0, (bx - F.ox) * F.dx + (by - F.oy) * F.dy + (bz - F.oz) * F.dz);
          const r = Math.hypot(bx - F.ox - F.dx * t, by - F.oy - F.dy * t, bz - F.oz - F.dz * t) + S.rb[i] * F.k, e = Math.max(0, r - armR) * wf;
          dx += F.px * e; dy += F.py * e; dz += F.pz * e;
        }
        // the cuff sits a little back from her hand, so her wrist shows and nothing catches on her thumb
        const back = ufa[i] > F.L - 0.07 ? CFG.cuff * Math.min(1, (ufa[i] - F.L + 0.07) / 0.06) : 0; if (back > 0) { bx -= F.dx * back; by -= F.dy * back; bz -= F.dz * back; }
        const du = (F.gA > 0 ? CFG.ext * F.gA * Math.max(0, ufa[i] - 0.05) : 0) - (S.rb[i] > 0 ? 0.06 * F.k : 0);
        tx += w * (bx - tx + dx * CFG.droop + F.dx * du); ty += w * (by - ty + dy * CFG.droop + F.dy * du); tz += w * (bz - tz + dz * CFG.droop + F.dz * du);
      }
      out[k3] = tx; out[k3 + 1] = ty; out[k3 + 2] = tz;
    }
  }

  function substep(h, f) {
    const X = S.X, Xp = S.Xp, R = S.R, R0 = S.R0, T1 = S.Tg, T0 = S.Tg0, pin = S.pin, N = S.N, dmp = CFG.damp, gy = -CFG.gravity * h * h, kp = CFG.pull, md = CFG.maxDev;
    for (let i = 0; i < N; i++) {
      const k = i * 3;
      if (pin[i]) {
        const x = R0[k] + (R[k] - R0[k]) * f, y = R0[k + 1] + (R[k + 1] - R0[k + 1]) * f, z = R0[k + 2] + (R[k + 2] - R0[k + 2]) * f;
        Xp[k] = X[k]; Xp[k + 1] = X[k + 1]; Xp[k + 2] = X[k + 2]; X[k] = x; X[k + 1] = y; X[k + 2] = z; continue;
      }
      const vx = (X[k] - Xp[k]) * dmp, vy = (X[k + 1] - Xp[k + 1]) * dmp, vz = (X[k + 2] - Xp[k + 2]) * dmp;
      Xp[k] = X[k]; Xp[k + 1] = X[k + 1]; Xp[k + 2] = X[k + 2];
      let x = X[k] + vx, y = X[k + 1] + vy + gy, z = X[k + 2] + vz;
      const tx = T0[k] + (T1[k] - T0[k]) * f, ty = T0[k + 1] + (T1[k + 1] - T0[k + 1]) * f, tz = T0[k + 2] + (T1[k + 2] - T0[k + 2]) * f;
      x += (tx - x) * kp; y += (ty - y) * kp; z += (tz - z) * kp;
      const dx = x - tx, dy = y - ty, dz = z - tz, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > md) { const s = md / d; x = tx + dx * s; y = ty + dy * s; z = tz + dz * s; }
      X[k] = x; X[k + 1] = y; X[k + 2] = z;
    }
    for (let it = 0; it < CFG.iters; it++) solve(S.ST, CFG.stretch);
    keepIn();
    collide();
  }
  /* silk does not stretch, but it gathers freely */
  function solve(C, stiff) {
    const X = S.X, pin = S.pin;
    for (let c = 0; c < C.length; c += 3) {
      const a = C[c], b = C[c + 1], L = C[c + 2], ka = a * 3, kb = b * 3;
      const dx = X[kb] - X[ka], dy = X[kb + 1] - X[ka + 1], dz = X[kb + 2] - X[ka + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d <= L * 1.02) continue;
      const diff = (d - L * 1.02) / d * stiff;
      const wa = pin[a] ? 0 : 1, wb = pin[b] ? 0 : 1, ws = wa + wb; if (!ws) continue;
      const fa = diff * wa / ws, fb = diff * wb / ws;
      X[ka] += dx * fa; X[ka + 1] += dy * fa; X[ka + 2] += dz * fa;
      X[kb] -= dx * fb; X[kb + 1] -= dy * fb; X[kb + 2] -= dz * fb;
    }
  }
  function collide() {
    const X = S.X, Xp = S.Xp, pin = S.pin, W = S.CW, nc = S.col.length, CS = S.CS, side = S.side, other = CFG.other;
    const tb = S.torso, M = tb.M.elements, Mi = tb.Mi.elements, zf = tb.zf, zb = tb.zb, NX = tb.NX, NY = tb.NY, X0 = tb.X0, Y0 = tb.Y0, CC = tb.C, bm = CFG.bodyM + CFG.thick;
    for (let i = 0; i < S.N; i++) {
      if (pin[i]) continue; const k = i * 3;
      let x = X[k], y = X[k + 1], z = X[k + 2]; const x0 = x, y0 = y, z0 = z, xq = Xp[k], yq = Xp[k + 1], zq = Xp[k + 2];   // where it was a substep ago
      // her body and obi: into the torso's rest frame, out to the nearer surface, and back
      const lx = M[0] * x + M[4] * y + M[8] * z + M[12], ly = M[1] * x + M[5] * y + M[9] * z + M[13], lz = M[2] * x + M[6] * y + M[10] * z + M[14];
      const fx = (lx - X0) / CC, fy = (ly - Y0) / CC, ix = Math.floor(fx), iy = Math.floor(fy);
      if (ix >= 0 && iy >= 0 && ix < NX - 1 && iy < NY - 1) {
        const j = iy * NX + ix, a0 = zf[j], a1 = zf[j + 1], a2 = zf[j + NX], a3 = zf[j + NX + 1];
        if (a0 > -9 && a1 > -9 && a2 > -9 && a3 > -9) {
          const u = fx - ix, v = fy - iy, front = (a0 * (1 - u) + a1 * u) * (1 - v) + (a2 * (1 - u) + a3 * u) * v + bm;
          const back = (zb[j] * (1 - u) + zb[j + 1] * u) * (1 - v) + (zb[j + NX] * (1 - u) + zb[j + NX + 1] * u) * v - bm;
          if (lz < front && lz > back) {
            const lzq = M[2] * xq + M[6] * yq + M[10] * zq + M[14], nz = lzq > (front + back) / 2 ? front : back;   // back out the side it came in
            x = Mi[0] * lx + Mi[4] * ly + Mi[8] * nz + Mi[12]; y = Mi[1] * lx + Mi[5] * ly + Mi[9] * nz + Mi[13]; z = Mi[2] * lx + Mi[6] * ly + Mi[10] * nz + Mi[14];
          }
        }
      }
      for (let c = 0; c < nc; c++) {
        const o = c * 7, ax = W[o], ay = W[o + 1], az = W[o + 2], bx = W[o + 3] - ax, by = W[o + 4] - ay, bz = W[o + 5] - az, r = W[o + 6] + (CS[c] < 2 && CS[c] !== side[i] ? other : 0);
        const bb = bx * bx + by * by + bz * bz;
        let t = bb > 1e-12 ? ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / bb : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = ax + bx * t, cy = ay + by * t, cz = az + bz * t, px = x - cx, py = y - cy, pz = z - cz, dd = px * px + py * py + pz * pz;
        if (dd < r * r) {
          let ux = px, uy = py, uz = pz, ul = Math.sqrt(dd);
          const qx = xq - cx, qy = yq - cy, qz = zq - cz;
          if (px * qx + py * qy + pz * qz < 0) { const ql = Math.sqrt(qx * qx + qy * qy + qz * qz); if (ql > 1e-5) { ux = qx; uy = qy; uz = qz; ul = ql; } }   // it crossed the axis: back to its own side
          if (ul > 1e-6) { x = cx + ux / ul * r; y = cy + uy / ul * r; z = cz + uz / ul * r; }
        }
      }
      X[k] = x; X[k + 1] = y; X[k + 2] = z;
      if (x !== x0 || y !== y0 || z !== z0) {   // moved out of a collider: carry its previous position along (no kick) and damp it a little
        Xp[k] += x - x0; Xp[k] += (X[k] - Xp[k]) * 0.25; Xp[k + 1] += y - y0; Xp[k + 1] += (X[k + 1] - Xp[k + 1]) * 0.25; Xp[k + 2] += z - z0; Xp[k + 2] += (X[k + 2] - Xp[k + 2]) * 0.25;
      }
    }
    separate();
  }
  /* the two sleeves keep apart (3.2 cm between their particles, and each keeps 2.6 cm off the other arm): a grid of one sleeve's particles, the other's pushed off them */
  const _head = new Map();
  function separate() {
    const X = S.X, side = S.side, pin = S.pin, N = S.N, R = CFG.sepR, R2 = R * R;
    let ax0 = 9, ay0 = 9, az0 = 9, ax1 = -9, ay1 = -9, az1 = -9, bx0 = 9, by0 = 9, bz0 = 9, bx1 = -9, by1 = -9, bz1 = -9;
    for (let i = 0; i < N; i++) { const k = i * 3, x = X[k], y = X[k + 1], z = X[k + 2];
      if (side[i]) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; if (z < bz0) bz0 = z; if (z > bz1) bz1 = z; }
      else { if (x < ax0) ax0 = x; if (x > ax1) ax1 = x; if (y < ay0) ay0 = y; if (y > ay1) ay1 = y; if (z < az0) az0 = z; if (z > az1) az1 = z; } }
    if (ax0 > bx1 + R || bx0 > ax1 + R || ay0 > by1 + R || by0 > ay1 + R || az0 > bz1 + R || bz0 > az1 + R) return;
    const next = S.next || (S.next = new Int32Array(N)), key = (a, b, c) => ((a + 600) * 1200 + (b + 600)) * 1200 + (c + 600);
    _head.clear();
    for (let i = 0; i < N; i++) { if (!side[i]) continue; const k = i * 3, kk = key(Math.floor(X[k] / R), Math.floor(X[k + 1] / R), Math.floor(X[k + 2] / R)); next[i] = _head.has(kk) ? _head.get(kk) : -1; _head.set(kk, i); }
    for (let i = 0; i < N; i++) {
      if (side[i]) continue; const k = i * 3, cx = Math.floor(X[k] / R), cy = Math.floor(X[k + 1] / R), cz = Math.floor(X[k + 2] / R);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        let j = _head.get(key(cx + dx, cy + dy, cz + dz)); if (j === undefined) continue;
        for (; j >= 0; j = next[j]) {
          const kj = j * 3, ex = X[kj] - X[k], ey = X[kj + 1] - X[k + 1], ez = X[kj + 2] - X[k + 2], d2 = ex * ex + ey * ey + ez * ez;
          if (d2 >= R2) continue;
          const wi = pin[i] ? 0 : 1, wj = pin[j] ? 0 : 1, ws = wi + wj; if (!ws) continue;
          const Xp = S.Xp, qx = Xp[kj] - Xp[k], qy = Xp[kj + 1] - Xp[k + 1], qz = Xp[kj + 2] - Xp[k + 2], ql = Math.sqrt(qx * qx + qy * qy + qz * qz);
          let nx = ex, ny = ey, nz = ez, nl = Math.sqrt(d2);
          if ((ex * qx + ey * qy + ez * qz < 0 || nl < 1e-6) && ql > 1e-6) { nx = qx; ny = qy; nz = qz; nl = ql; }   // they passed through each other: part them the way they were
          if (nl < 1e-6) continue;
          const g = CFG.sepK / ws, dx = (nx / nl * R - ex) * g, dy = (ny / nl * R - ey) * g, dz = (nz / nl * R - ez) * g;
          X[k] -= dx * wi; X[k + 1] -= dy * wi; X[k + 2] -= dz * wi; X[kj] += dx * wj; X[kj + 1] += dy * wj; X[kj + 2] += dz * wj;
          Xp[k] -= dx * wi; Xp[k + 1] -= dy * wi; Xp[k + 2] -= dz * wi; Xp[kj] += dx * wj; Xp[kj + 1] += dy * wj; Xp[kj + 2] += dz * wj;
        }
      }
    }
  }

  function step(dt) {
    if (!S.ready || !S.on) return;
    S.vrm.scene.updateMatrixWorld(true);
    S.R0.set(S.R); S.Tg0.set(S.Tg); skinAll(S.R); updColliders(); updAxes(); targets(S.Tg);
    const h = 1 / CFG.hz;
    S.acc = Math.min((S.acc || 0) + Math.min(dt, 0.1), h * 8);
    const n = Math.floor(S.acc / h);
    for (let k = 0; k < n; k++) substep(h, (k + 1) / n);
    S.acc -= n * h;
    write(dt);
  }
  function settle(sec) {
    if (!S.ready || !S.on) return;
    reset(); updColliders();
    const h = 1 / CFG.hz, n = Math.round((sec || 1) * CFG.hz);
    for (let k = 0; k < n; k++) substep(h, 1);
    write(0);
  }
  /* what is drawn: where her arm carries each particle (its target) plus the silk's own deviation from it, eased over ~70 ms.
     A particle squeezed between two colliders (her arm against her bust, the sleeves pressed together) can flick between
     them every substep; drawn raw, that is the sleeve's flutter. Rigid motion is not delayed: the target moves with the arm. */
  function write(dt) {
    const inv = S.inv.copy(S.vrm.scene.matrixWorld).invert().elements, Xs = S.X, T = S.Tg, pin = S.pin, n3 = Xs.length;
    if (!S.D || S.D.length !== n3) { S.D = new Float32Array(n3); S.O = new Float32Array(n3); dt = 0; }
    const D = S.D, O = S.O, b = dt > 0 ? 1 - Math.exp(-Math.min(dt, 0.1) / 0.07) : 1;
    for (let i = 0, k = 0; i < S.N; i++, k += 3) {
      if (pin[i]) { D[k] = Xs[k]; D[k + 1] = Xs[k + 1]; D[k + 2] = Xs[k + 2]; continue; }
      for (let c = k; c < k + 3; c++) { O[c] += (Xs[c] - T[c] - O[c]) * b; D[c] = T[c] + O[c]; }
    }
    const X = D;
    for (const m of S.MS) {
      if (m.fine) { window.KSmooth.follow(m.fine, X, inv); continue; }
      const pa = m.sim.geometry.attributes.position, a = pa.array, vp = m.vp;
      for (let j = 0; j < vp.length; j++) {
        const k = vp[j] * 3, x = X[k], y = X[k + 1], z = X[k + 2];
        a[j * 3] = inv[0] * x + inv[4] * y + inv[8] * z + inv[12];
        a[j * 3 + 1] = inv[1] * x + inv[5] * y + inv[9] * z + inv[13];
        a[j * 3 + 2] = inv[2] * x + inv[6] * y + inv[10] * z + inv[14];
      }
      pa.needsUpdate = true;
      m.sim.geometry.computeVertexNormals();
    }
  }
  /* the sleeves drawn with more, smaller triangles than are simulated, and the still part of the kimono made finer to match */
  function smooth(levels) {
    if (!S.ready || !window.KSmooth || S.smooth) return;
    for (const m of S.MS) {
      const g0 = m.sim.geometry; if (!g0.index.count) continue; const free = i => !S.pin[i], P0 = new Float32Array(S.N * 3); S.P.forEach((q, i) => q.b.toArray(P0, i * 3));
      try {
        const F = window.KSmooth.plan(g0.index.array, m.vp, g0.attributes.uv.array, P0, levels, (a, b) => free(a) && free(b)); for (const gr of g0.groups) F.G.addGroup(0, F.G.index.count, gr.materialIndex);
        const still = window.KSmooth.fine(m.g, m.cut.array, levels); m.fine = F; m.still = still; m.sim.geometry = F.G; g0.dispose();
      } catch (e) { console.warn('KCloth: finer cloth', e); }
    }
    S.smooth = true; if (S.on) { S.applied = false; enable(true); }
  }
  function enable(on) {
    if (!S.ready) return;
    on = !!on;
    if (S.on === on && S.applied) return;
    S.on = on; S.applied = true;
    for (const m of S.MS) { m.g.setIndex(on ? m.cut : m.orig); for (const gr of m.g.groups) gr.count = (on ? m.cut : m.orig).count; if (m.still) m.mesh.geometry = on ? m.still : m.g; m.sim.visible = on; if (m.inner) m.inner.visible = on; }
    if (on) reset();
  }
  function info() {
    return S.ready ? { n: S.N, pinned: S.pin.reduce((a, b) => a + b, 0), edges: S.ST.length / 3, colliders: S.col.length, torso: S.torso.cells, forearms: S.forearms.map(f => f.ring), meshes: S.MS.map(m => [m.mesh.name, m.tris.length / 3, (m.shown || m.tris).length / 3]), anchored: S.AN.length / 9 } : { err: S.err };
  }
  window.KCloth = { attach, step, settle, enable, smooth, reset, info, CFG, _S: S, get ready() { return S.ready; }, get on() { return S.on; } };
})();
