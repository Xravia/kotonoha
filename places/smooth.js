/* KSmooth: a finer skin for the 3D model (26 Dec 2026). Her shape, her textures and her expressions stay as they are; every
   triangle of her skin, face and kimono becomes four (or sixteen), and each new corner is lifted off the flat onto the curve that the
   surface round it describes (after "Phong Tessellation", T. Boubekeur and M. Alexa, 2008; at the middle of an edge half the
   weight gives a true arc). So fingers, cheeks and sleeves are round at their edges too. It happens once, when she loads: nothing
   more to download. Bone weights and expression shapes are carried to the new corners. Folds sharper than 60° and open edges
   stay where they are, so no seam opens; the free edge of a sleeve gets a smooth curve of its own.
   API: KSmooth.dress(vrm, cloth, levels) once, after the cloth; KSmooth.plan / KSmooth.follow for cloth that moves every frame. */
(function () {
  'use strict';
  const nameOf = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return (m && m.name) || ''; };
  const pair = (a, b) => a < b ? a * 1048576 + b : b * 1048576 + a;

  /* one round: idx: triangles (corners), w: the welded point of each corner, P: the points' places. Returns the new corners as
     pairs of old ones, the new points with their places, and the new triangles */
  function round(idx, w, P, nW, open) {
    const F = idx.length / 3, fn = new Float32Array(F * 3), E = new Map(), at = new Map();
    for (let f = 0; f < F; f++) {
      const a = w[idx[f * 3]] * 3, b = w[idx[f * 3 + 1]] * 3, c = w[idx[f * 3 + 2]] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      fn[f * 3] = uy * vz - uz * vy; fn[f * 3 + 1] = uz * vx - ux * vz; fn[f * 3 + 2] = ux * vy - uy * vx;                  // its length is twice the triangle's area: big faces count for more
      for (let k = 0; k < 3; k++) { const i = w[idx[f * 3 + k]], j = w[idx[f * 3 + (k + 1) % 3]]; let l = at.get(i); if (!l) at.set(i, l = []); l.push(f); if (i === j) continue; const q = pair(i, j), e = E.get(q); if (e) e.f.push(f); else E.set(q, { a: i, b: j, f: [f], id: -1 }); }
    }
    // along an open edge: the neighbours on it, for a curve through all four
    const along = new Map(); if (open) for (const e of E.values()) if (e.f.length === 1 && open(e.a, e.b)) { for (const [i, j] of [[e.a, e.b], [e.b, e.a]]) { const l = along.get(i); if (l) l.push(j); else along.set(i, [j]); } }
    const Pn = [], kinds = []; let n = nW; const na = [0, 0, 0], nb = [0, 0, 0];
    const normal = (v, ex, ey, ez, o) => { o[0] = o[1] = o[2] = 0; for (const f of at.get(v)) { const x = fn[f * 3], y = fn[f * 3 + 1], z = fn[f * 3 + 2], l = Math.hypot(x, y, z); if (l < 1e-14 || (x * ex + y * ey + z * ez) / l < 0.5) continue; o[0] += x; o[1] += y; o[2] += z; } const l = Math.hypot(o[0], o[1], o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; };
    for (const e of E.values()) {
      e.id = n++; const a = e.a * 3, b = e.b * 3; let x = (P[a] + P[b]) / 2, y = (P[a + 1] + P[b + 1]) / 2, z = (P[a + 2] + P[b + 2]) / 2, kind = 0, c = -1, d = -1;
      if (e.f.length === 2) {
        const f = e.f[0] * 3, g = e.f[1] * 3, lf = Math.hypot(fn[f], fn[f + 1], fn[f + 2]) || 1, lg = Math.hypot(fn[g], fn[g + 1], fn[g + 2]) || 1; let ex = fn[f] / lf + fn[g] / lg, ey = fn[f + 1] / lf + fn[g + 1] / lg, ez = fn[f + 2] / lf + fn[g + 2] / lg; const le = Math.hypot(ex, ey, ez);
        if ((fn[f] * fn[g] + fn[f + 1] * fn[g + 1] + fn[f + 2] * fn[g + 2]) / (lf * lg) > 0.5) {
          kind = 1; ex /= le; ey /= le; ez /= le; normal(e.a, ex, ey, ez, na); normal(e.b, ex, ey, ez, nb);
          const hx = (P[b] - P[a]) / 2, hy = (P[b + 1] - P[a + 1]) / 2, hz = (P[b + 2] - P[a + 2]) / 2, da = hx * na[0] + hy * na[1] + hz * na[2], db = -(hx * nb[0] + hy * nb[1] + hz * nb[2]);
          let ox = -(da * na[0] + db * nb[0]) / 4, oy = -(da * na[1] + db * nb[1]) / 4, oz = -(da * na[2] + db * nb[2]) / 4; const l = Math.hypot(ox, oy, oz), lim = Math.hypot(hx, hy, hz) * 0.3; if (l > lim) { ox *= lim / l; oy *= lim / l; oz *= lim / l; }
          x += ox; y += oy; z += oz;
        }
      } else if (e.f.length === 1 && open && open(e.a, e.b)) {
        const A = along.get(e.a) || [], B = along.get(e.b) || []; if (A.length === 2 && B.length === 2) { c = A[0] === e.b ? A[1] : A[0]; d = B[0] === e.a ? B[1] : B[0]; kind = 2; x = (x * 18 - P[c * 3] - P[d * 3]) / 16; y = (y * 18 - P[c * 3 + 1] - P[d * 3 + 1]) / 16; z = (z * 18 - P[c * 3 + 2] - P[d * 3 + 2]) / 16; }
      }
      Pn.push(x, y, z); kinds.push([e.a, e.b, kind, c, d]);
    }
    const V = new Map(), from = [], w2 = [], base = w.length; let m = base;
    const mid = (i, j) => { const q = pair(i, j); let v = V.get(q); if (v === undefined) { v = m++; V.set(q, v); from.push(i, j); w2.push(w[i] === w[j] ? w[i] : E.get(pair(w[i], w[j])).id); } return v; };
    const T = new Uint32Array(F * 12);
    for (let f = 0; f < F; f++) { const a = idx[f * 3], b = idx[f * 3 + 1], c = idx[f * 3 + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); T.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], f * 12); }
    const Pa = new Float32Array(P.length + Pn.length); Pa.set(P); Pa.set(Pn, P.length); const wa = new Int32Array(m); wa.set(w); wa.set(w2, base);
    return { idx: T, w: wa, P: Pa, nW: n, from, kinds };
  }

  /* corners that lie in one place are one point */
  function weld(pos, used) {
    const w = new Int32Array(pos.count).fill(-1), seen = new Map(), P = [];
    for (const i of used) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = Math.round(x * 5e4) + ',' + Math.round(y * 5e4) + ',' + Math.round(z * 5e4); let id = seen.get(k); if (id === undefined) { id = seen.size; seen.set(k, id); P.push(x, y, z); } w[i] = id; }
    return { w, P: Float32Array.from(P), n: seen.size };
  }

  /* a skinned geometry made finer, for the triangles of `index` */
  function fine(g, index, levels, opt) {
    const T = window.VRMKit.THREE, src = index || g.index.array, used = [...new Set(src)].sort((a, b) => a - b), re = new Map(used.map((v, i) => [v, i])), W0 = weld(g.attributes.position, used); opt = opt || {};
    let S = { idx: Uint32Array.from(src, v => re.get(v)), w: Int32Array.from(used, v => W0.w[v]), P: W0.P, nW: W0.n }; const pick = a => { const s = a.itemSize, o = new Float32Array(used.length * s); used.forEach((v, i) => { for (let k = 0; k < s; k++) o[i * s + k] = a.getComponent(v, k); }); return { s, a: o }; };
    const A = {}; for (const k of ['normal', 'uv', 'uv1', 'color']) if (g.attributes[k]) A[k] = pick(g.attributes[k]); const si = g.attributes.skinIndex ? pick(g.attributes.skinIndex) : null, sw = si ? pick(g.attributes.skinWeight) : null;
    const M = {}; for (const k of ['position', 'normal']) if (g.morphAttributes[k]) M[k] = g.morphAttributes[k].map(pick);
    for (let r = 0; r < levels; r++) {
      const only = opt.only && r >= 1 ? opt.only : null; let idx = S.idx, rest = null;
      if (only) { const x = [], y = []; for (let f = 0; f < idx.length; f += 3) (only(idx[f], idx[f + 1], idx[f + 2], si, sw) ? x : y).push(idx[f], idx[f + 1], idx[f + 2]); idx = Uint32Array.from(x); rest = y; }
      const R = round(idx, S.w, S.P, S.nW, opt.open), n0 = S.w.length, n1 = R.w.length;
      const mix = q => { const o = new Float32Array(n1 * q.s); o.set(q.a); for (let v = n0, j = 0; v < n1; v++, j += 2) { const a = R.from[j] * q.s, b = R.from[j + 1] * q.s; for (let k = 0; k < q.s; k++) o[v * q.s + k] = (q.a[a + k] + q.a[b + k]) / 2; } return { s: q.s, a: o }; };
      for (const k in A) A[k] = mix(A[k]); for (const k in M) M[k] = M[k].map(mix);
      const N = A.normal.a; for (let v = n0; v < n1; v++) { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; N[v * 3] /= l; N[v * 3 + 1] /= l; N[v * 3 + 2] /= l; }
      if (si) {
        const a = new Float32Array(n1 * 4), b = new Float32Array(n1 * 4); a.set(si.a); b.set(sw.a);
        for (let v = n0, j = 0; v < n1; v++, j += 2) { const m = new Map(); for (const p of [R.from[j], R.from[j + 1]]) for (let k = 0; k < 4; k++) { const x = b[p * 4 + k]; if (x > 0) m.set(a[p * 4 + k], (m.get(a[p * 4 + k]) || 0) + x); } const top = [...m].sort((x, y) => y[1] - x[1]).slice(0, 4), tot = top.reduce((q, x) => q + x[1], 0) || 1; top.forEach((x, k) => { a[v * 4 + k] = x[0]; b[v * 4 + k] = x[1] / tot; }); }
        si.a = a; sw.a = b;
      }
      S = { idx: rest ? Uint32Array.from([...rest, ...R.idx]) : R.idx, w: R.w, P: R.P, nW: R.nW };
    }
    const n = S.w.length, G = new T.BufferGeometry(), pos = new Float32Array(n * 3); for (let v = 0; v < n; v++) { const p = S.w[v] * 3; pos[v * 3] = S.P[p]; pos[v * 3 + 1] = S.P[p + 1]; pos[v * 3 + 2] = S.P[p + 2]; }
    G.setAttribute('position', new T.BufferAttribute(pos, 3)); for (const k in A) G.setAttribute(k, new T.BufferAttribute(A[k].a, A[k].s));
    if (si) { G.setAttribute('skinIndex', new T.BufferAttribute(Uint16Array.from(si.a), 4)); G.setAttribute('skinWeight', new T.BufferAttribute(sw.a, 4)); }
    for (const k in M) G.morphAttributes[k] = M[k].map((q, i) => { const a = new T.BufferAttribute(q.a, q.s); a.name = g.morphAttributes[k][i].name; return a; }); G.morphTargetsRelative = g.morphTargetsRelative;
    G.setIndex(new T.BufferAttribute(n > 65535 ? S.idx : Uint16Array.from(S.idx), 1)); for (const gr of g.groups) G.addGroup(0, S.idx.length, gr.materialIndex); G.userData.fine = levels;
    return G;
  }

  /* cloth that moves every frame: worked out once (which points make each new one), then followed.
     tris: triangles of corners, vp: each corner's particle, uv: 2 a corner, P0: the particles at rest, open(a, b): a free edge */
  function plan(tris, vp, uv, P0, levels, open) {
    const T = window.VRMKit.THREE; let S = { idx: Uint32Array.from(tris), w: Int32Array.from(vp), P: P0, nW: P0.length / 3 }, U = Float32Array.from(uv); const rounds = [];
    for (let r = 0; r < levels; r++) {
      const opened = r ? (a, b) => S.free.has(a) && S.free.has(b) : open, R = round(S.idx, S.w, S.P, S.nW, opened), n0 = S.w.length, u = new Float32Array(R.w.length * 2); u.set(U); for (let v = n0, j = 0; v < R.w.length; v++, j += 2) { u[v * 2] = (U[R.from[j] * 2] + U[R.from[j + 1] * 2]) / 2; u[v * 2 + 1] = (U[R.from[j] * 2 + 1] + U[R.from[j + 1] * 2 + 1]) / 2; }
      const free = new Set(); R.kinds.forEach(([a, b, k], i) => { if (k === 2) { free.add(a); free.add(b); free.add(S.nW + i); } }); rounds.push({ n0: S.nW, k: Int32Array.from(R.kinds.flat()) }); U = u; S = R; S.free = free;
    }
    const n = S.w.length, G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); G.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); G.setAttribute('uv', new T.BufferAttribute(U, 2)); G.setIndex(new T.BufferAttribute(n > 65535 ? S.idx : Uint16Array.from(S.idx), 1));
    const base = new Set(vp); return { G, w: S.w, rounds, tris: Int32Array.from(tris, v => vp[v]), X: new Float32Array(S.nW * 3), N: new Float32Array(S.nW * 3), base: Int32Array.from(base), nP: P0.length / 3 };
  }
  /* D: where the particles are now; m: the matrix that takes them into the mesh's own space */
  function follow(L, D, m) {
    const { X, N, tris, rounds, base } = L; for (const i of base) { const k = i * 3; X[k] = D[k]; X[k + 1] = D[k + 1]; X[k + 2] = D[k + 2]; N[k] = N[k + 1] = N[k + 2] = 0; }
    for (let f = 0; f < tris.length; f += 3) { const a = tris[f] * 3, b = tris[f + 1] * 3, c = tris[f + 2] * 3, ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
    for (const i of base) { const k = i * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
    for (const R of rounds) { const K = R.k; for (let q = 0, o = R.n0 * 3; q < K.length; q += 5, o += 3) {
      const a = K[q] * 3, b = K[q + 1] * 3, kind = K[q + 2]; let x = (X[a] + X[b]) / 2, y = (X[a + 1] + X[b + 1]) / 2, z = (X[a + 2] + X[b + 2]) / 2; let nx = N[a] + N[b], ny = N[a + 1] + N[b + 1], nz = N[a + 2] + N[b + 2]; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      if (kind === 1) { const hx = (X[b] - X[a]) / 2, hy = (X[b + 1] - X[a + 1]) / 2, hz = (X[b + 2] - X[a + 2]) / 2, da = hx * N[a] + hy * N[a + 1] + hz * N[a + 2], db = -(hx * N[b] + hy * N[b + 1] + hz * N[b + 2]); let ox = -(da * N[a] + db * N[b]) / 4, oy = -(da * N[a + 1] + db * N[b + 1]) / 4, oz = -(da * N[a + 2] + db * N[b + 2]) / 4; const s = ox * ox + oy * oy + oz * oz, lim = (hx * hx + hy * hy + hz * hz) * 0.06; if (s > lim) { const f = Math.sqrt(lim / s); ox *= f; oy *= f; oz *= f; } x += ox; y += oy; z += oz; }
      else if (kind === 2) { const c = K[q + 3] * 3, d = K[q + 4] * 3; x = (x * 18 - X[c] - X[d]) / 16; y = (y * 18 - X[c + 1] - X[d + 1]) / 16; z = (z * 18 - X[c + 2] - X[d + 2]) / 16; }
      X[o] = x; X[o + 1] = y; X[o + 2] = z; N[o] = nx / l; N[o + 1] = ny / l; N[o + 2] = nz / l;
    } }
    const pa = L.G.attributes.position, na = L.G.attributes.normal, P = pa.array, Q = na.array, w = L.w;
    for (let v = 0, o = 0; v < w.length; v++, o += 3) { const k = w[v] * 3, x = X[k], y = X[k + 1], z = X[k + 2], a = N[k], b = N[k + 1], c = N[k + 2]; P[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; Q[o] = m[0] * a + m[4] * b + m[8] * c; Q[o + 1] = m[1] * a + m[5] * b + m[9] * c; Q[o + 2] = m[2] * a + m[6] * b + m[10] * c; }
    pa.needsUpdate = true; na.needsUpdate = true;
  }

  /* the tied hair at the back of her head: its strands rise from one point and arch over, four centimetres clear of her head,
     and when she bows their ends stood up behind her like a ragged comb. They are combed down: each strand starts just under the
     hair it is tied over, comes out from below it at the back and leaves it little by little; from two thirds down it hangs as
     it was drawn */
  function comb(o) {
    const T = window.VRMKit.THREE, bones = o.skeleton.bones, g = o.geometry, pa = g.attributes.position, na = g.attributes.normal, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index.array, N = pa.count, by = new Map(), v = new T.Vector3();
    // whole strands: pieces of the mesh that hang together, each with the hair root it follows
    const root = b => { while (b.parent && /^J_Sec_Hair/.test(b.parent.name)) b = b.parent; return b; }, roots = bones.map(b => /^J_Sec_Hair/.test(b.name) ? root(b) : null), up = new Int32Array(N).map((_, i) => i), find = i => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
    for (let f = 0; f < ix.length; f += 3) { const a = find(ix[f]); up[find(ix[f + 1])] = a; up[find(ix[f + 2])] = a; }
    const spot = new Map(), same = new Int32Array(N); for (let i = 0; i < N; i++) { const k = Math.round(pa.getX(i) * 2e4) + ',' + Math.round(pa.getY(i) * 2e4) + ',' + Math.round(pa.getZ(i) * 2e4), j = spot.get(k); if (j === undefined) { spot.set(k, i); same[i] = i; } else { same[i] = j; up[find(i)] = find(j); } }
    const strand = new Map(); for (let i = 0; i < N; i++) { let r = null, w = 0; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > w && roots[si.getComponent(i, k)]) { w = sw.getComponent(i, k); r = roots[si.getComponent(i, k)]; } const f = find(i); if (r && !strand.has(f)) strand.set(f, r); }
    // the tied ones: of the roots behind her head, the one with the most hair
    for (let i = 0; i < N; i++) { const r = strand.get(find(i)); if (!r) continue; v.fromBufferAttribute(pa, i); let e = by.get(r); if (!e) by.set(r, e = { n: 0, y: -9, z: 0, x: 0 }); e.n++; if (v.y > e.y) { e.y = v.y; e.z = v.z; e.x = v.x; } }
    const [r, e] = [...by].filter(([, q]) => q.z < -0.10 && Math.abs(q.x) < 0.03 && q.y > 1.4).sort((a, b) => b[1].n - a[1].n)[0] || []; if (!r || e.n < 1500) return 0;
    const mine = new Uint8Array(N); for (let i = 0; i < N; i++) if (strand.get(find(i)) === r) mine[i] = 1;
    // how far out the other hair lies, seen from the middle of her head, every five degrees
    const H = new T.Vector3(0, e.y - 0.10, -0.02), A = 72, B = 36, R = new Float32Array(A * B), cell = q => [(Math.atan2(q.x, -q.z) / Math.PI + 1) / 2 * A, (Math.asin(Math.max(-1, Math.min(1, q.y / q.length()))) / Math.PI + 0.5) * B];
    for (let i = 0; i < N; i++) { if (mine[i]) continue; v.fromBufferAttribute(pa, i).sub(H); const l = v.length(); if (l > 0.16) continue; const [a, b] = cell(v), ai = Math.min(A - 1, a | 0), bi = Math.min(B - 1, b | 0); for (let y = Math.max(0, bi - 1); y <= Math.min(B - 1, bi + 1); y++) for (let x = ai - 1; x <= ai + 1; x++) { const k = y * A + (x + A) % A; if (l > R[k]) R[k] = l; } }
    const out = q => { let [a, b] = cell(q); a -= 0.5; b = Math.max(0, Math.min(B - 1.001, b - 0.5)); const a0 = Math.floor(a), b0 = Math.floor(b), fa = a - a0, fb = b - b0, at = (x, y) => R[y * A + (x + A) % A] || 0.108; return (at(a0, b0) * (1 - fa) + at(a0 + 1, b0) * fa) * (1 - fb) + (at(a0, b0 + 1) * (1 - fa) + at(a0 + 1, b0 + 1) * fa) * fb; };
    let m = 0; const w = new Float32Array(N);
    for (let i = 0; i < N; i++) { if (!mine[i]) continue; let s = Math.max(0, Math.min(1, (uv.getY(i) - 0.25) / 0.45)); s = s * s * (3 - 2 * s); if (s >= 1) continue; v.fromBufferAttribute(pa, i).sub(H); const l = v.length(), l1 = Math.min(l, out(v) - 0.006); v.multiplyScalar((l1 + (l - l1) * s) / l).add(H); pa.setXYZ(i, v.x, v.y, v.z); w[i] = 1 - s; m++; }
    // light falls on them as they lie now
    const nn = new Float32Array(N * 3), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(); for (let f = 0; f < ix.length; f += 3) { if (!mine[ix[f]]) continue; a.fromBufferAttribute(pa, ix[f]); b.fromBufferAttribute(pa, ix[f + 1]).sub(a); c.fromBufferAttribute(pa, ix[f + 2]).sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const q = same[ix[f + k]] * 3; nn[q] += b.x; nn[q + 1] += b.y; nn[q + 2] += b.z; } }
    for (let i = 0; i < N; i++) { if (!w[i]) continue; const q = same[i] * 3; a.set(nn[q], nn[q + 1], nn[q + 2]); if (a.lengthSq() < 1e-16) continue; a.normalize(); b.fromBufferAttribute(na, i).lerp(a, Math.min(1, w[i] * 1.6)).normalize(); na.setXYZ(i, b.x, b.y, b.z); }
    pa.needsUpdate = na.needsUpdate = true; return m;
  }

  /* her skin, face and kimono. levels: 2 on a computer, 1 on a phone */
  function dress(vrm, cloth, levels) {
    const T = window.VRMKit.THREE, t0 = performance.now(), out = {}; levels = levels || 2; if (S.done === vrm) return S.out;
    const count = () => { let n = 0; vrm.scene.traverse(o => { if (o.isMesh && o.visible && o.geometry.index && !/KBlush/.test(o.name)) n += o.geometry.index.count / 3; }); return n; }; out.before = count();
    const list = []; vrm.scene.traverse(o => { if (o.isSkinnedMesh) list.push(o); });
    const swap = (o, g) => { const old = o.geometry; o.geometry = g; if (old !== g) old.dispose(); };
    for (const o of list) {
      const n = nameOf(o); try {
        if (/Body_00_SKIN/.test(n)) { const hand = o.skeleton.bones.map(b => /^J_Bip_[LR]_(Hand|Thumb|Index|Middle|Ring|Little)/.test(b.name)); const most = (v, si, sw) => { let s = 0; for (let k = 0; k < 4; k++) if (hand[si.a[v * 4 + k]]) s += sw.a[v * 4 + k]; return s > 0.5; };
          swap(o, fine(o.geometry, null, levels, { only: (a, b, c, si, sw) => most(a, si, sw) && most(b, si, sw) && most(c, si, sw) })); }
        else if (/Face_00_SKIN/.test(n)) swap(o, fine(o.geometry, null, 1));
        else if (/Tops_01_CLOTH_02/.test(n)) swap(o, fine(o.geometry, null, levels));
        else if (/_Hair_00_HAIR/.test(n)) out.combed = (out.combed || 0) + comb(o);
      } catch (e) { console.warn('KSmooth', n, e); }
    }
    if (cloth && cloth.ready && cloth.smooth) cloth.smooth(levels);
    S.done = vrm; out.after = count(); out.ms = Math.round(performance.now() - t0); S.out = out; return out;
  }
  const S = { done: null, out: null };
  window.KSmooth = { dress, fine, plan, follow, get info() { return S.out; } };
})();
