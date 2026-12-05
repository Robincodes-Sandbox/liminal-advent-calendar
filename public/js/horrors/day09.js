/* Day 9: the bell. A jellyfish bell fills on the tray floor in held frames, and eight small eyes round
 * its margin open one at a time, out of order, every one on the viewer. It leaves the box in three
 * contractions, each a squeeze that arrives at full force and a slow even release, the bell lurching
 * forward on each and dead still between. Its tendrils drag over the sill as it goes and slip off it one
 * by one, dropping to hang. One never comes free: it is tied to an iron ring at the back of the tray, and
 * when the bell has drifted as far as it allows, the bell is pulled up short, tilted all at once, and holds
 * there straining while the ring rattles. Static form: the bell deflated on the tray floor, eyes shut,
 * tendrils pooled round it, the one still tied to the ring. */

const TENDRILS = 16;
const T_ROWS = 30;        // points per tendril
const ARMS = 4;
const A_ROWS = 22;
const RIM_EYES = 8;
const COLS = 48;          // round the bell
const PROWS = 18;         // apex to margin, per surface
const PU = [0.8, 1.5, 2.15];  // the three contractions
const YANK_AT = 3.45;     // the tie goes taut
const HOLD = 0.42;        // everything stops dead after the yank, then it strains
const PRESENT = 9;           // it bobs on, held by the tie, five seconds longer than you'd expect

/* Several tubes in one geometry (one draw call), each swept through given points with a radius
 * per row. Frames carried along each tube from an up hint. Writes in place. */
function tubes(kit, material, { count, segments, radial }) {
  const { THREE } = kit;
  const rows = segments + 1, cols = radial + 1, per = rows * cols;
  const pos = new Float32Array(count * per * 3), nor = new Float32Array(count * per * 3), uvs = new Float32Array(count * per * 2);
  const index = [];
  for (let c = 0; c < count; c++) for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const v = c * per + i * cols + j;
    uvs[v * 2] = j / radial; uvs[v * 2 + 1] = i / segments;
    if (i < segments && j < radial) { const a = v, b = a + cols; index.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(index);
  const m = kit.mesh(g, material);
  m.frustumCulled = false;
  const T = [], N = [], B = [], q = new THREE.Quaternion();
  for (let i = 0; i < rows; i++) { T.push(new THREE.Vector3()); N.push(new THREE.Vector3()); B.push(new THREE.Vector3()); }
  const cs = [], sn = [];
  for (let j = 0; j < cols; j++) { cs.push(Math.cos((j / radial) * Math.PI * 2)); sn.push(Math.sin((j / radial) * Math.PI * 2)); }
  m.set = (c, P, R, up) => {
    for (let i = 0; i < rows; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(segments, i + 1)];
      T[i].subVectors(b, a); if (T[i].lengthSq() < 1e-14) T[i].set(0, -1, 0); T[i].normalize();
    }
    N[0].copy(up).addScaledVector(T[0], -up.dot(T[0]));
    if (N[0].lengthSq() < 1e-8) N[0].set(1, 0, 0).addScaledVector(T[0], -T[0].x);
    N[0].normalize(); B[0].crossVectors(T[0], N[0]);
    for (let i = 1; i < rows; i++) {
      q.setFromUnitVectors(T[i - 1], T[i]);
      N[i].copy(N[i - 1]).applyQuaternion(q).addScaledVector(T[i], -N[i].dot(T[i])).normalize();
      B[i].crossVectors(T[i], N[i]);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const k = (c * per + i * cols + j) * 3, cc = cs[j], s = sn[j];
      const nx = N[i].x * cc + B[i].x * s, ny = N[i].y * cc + B[i].y * s, nz = N[i].z * cc + B[i].z * s;
      pos[k] = P[i].x + nx * R[i]; pos[k + 1] = P[i].y + ny * R[i]; pos[k + 2] = P[i].z + nz * R[i];
      nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
    }
  };
  m.done = () => { g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; };
  return m;
}

export default {
  name: 'The bell',
  presentFor: PRESENT,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const M = kit.motion;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = kit.rng(909);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2, halfW = cavity.w / 2;

    // A glassy bell you see the inside through: a dark, swollen gut of purple gas with three blade-sharp
    // rings of light turning in it (Robin, 5 Dec). The tendrils are the same glass, a little thicker.
    const bellMat = kit.mat('#DCD0EE', { rough: 0.12, opacity: 0.28, print: 'dots', printScale: 26, side: 'double', emissive: 0.12, glow: '#B99CEB' });
    const armMat = kit.mat('#E4DAF2', { rough: 0.3, opacity: 0.55, emissive: 0.1, glow: '#C7B0EE' });
    const tendrilMat = kit.mat(kit.tint(PALETTE.purple, 0.4), { rough: 0.3, opacity: 0.6, emissive: 0.18, glow: '#9F7BE0' });
    const glowMat = kit.mat('#F4ECFF', { rough: 0.3, emissive: 2.6, glow: '#D9BEFF' });
    const gasMat = kit.mat('#1B1029', { rough: 0.95, opacity: 0.42, emissive: 0.5, glow: '#5A2C9C', side: 'double' });
    const scleraMat = kit.mat(PALETTE.bone, { rough: 0.35 });
    const pupilMat = kit.mat(PALETTE.ink, { rough: 0.3 });

    // The bell: an outer and an inner surface of revolution joined at the margin, rebuilt from its shape.
    const bell = new THREE.Group();
    root.add(bell);
    const rows = PROWS * 2, cols = COLS + 1;
    const bPos = new Float32Array(rows * cols * 3), bNor = new Float32Array(rows * cols * 3), bUv = new Float32Array(rows * cols * 2);
    const bIdx = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      bUv[(i * cols + j) * 2] = j / COLS; bUv[(i * cols + j) * 2 + 1] = i / (rows - 1);
      if (i < rows - 1 && j < COLS) { const a = i * cols + j, b = a + cols; bIdx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3).setUsage(THREE.DynamicDrawUsage));
    bGeo.setAttribute('normal', new THREE.BufferAttribute(bNor, 3).setUsage(THREE.DynamicDrawUsage));
    bGeo.setAttribute('uv', new THREE.BufferAttribute(bUv, 2));
    bGeo.setIndex(bIdx);
    const bellMesh = kit.mesh(bGeo, bellMat);
    bellMesh.frustumCulled = false;
    bell.add(bellMesh);
    const cosT = [], sinT = [];
    for (let j = 0; j < cols; j++) { const th = (j / COLS) * Math.PI * 2; cosT.push(Math.cos(th)); sinT.push(Math.sin(th)); }

    /** A point on a bell of shape sh: phi 0 apex to 1 margin, j round, inner surface if inner. */
    function surf(sh, phi, j, inner, out) {
      const { R, H, c, wr } = sh;
      const th = (j / COLS) * Math.PI * 2;
      const lobe = 1 + 0.05 * Math.cos(th * 8) * phi * phi * phi + wr * 0.13 * Math.sin(th * 5 + phi * 4) * phi;
      // eight radial canals stand proud of the dome
      const canal = 0.022 * Math.pow(Math.abs(Math.cos(th * 4)), 14) * Math.sin(phi * Math.PI) * (1 - wr * 0.6);
      const flare = (1 - c) * 0.09 * smooth(0.7, 1, phi);
      const sp = Math.sin(phi * Math.PI * 0.5);
      let rr = (R * sp * (1 - c * 0.3 * phi * phi) * lobe + flare * R) + canal * sp;
      let yy = H * Math.pow(Math.cos(phi * Math.PI * 0.5), 0.8) - flare * 0.4 * H + wr * 0.03 * Math.sin(th * 7) * phi + canal * Math.cos(phi * 1.4);
      if (inner) { const th2 = 0.055 * (1 - phi) + 0.01; rr -= th2 * 0.55; yy -= th2; }
      return out.set(rr * cosT[j], yy, -rr * sinT[j]);
    }
    const pv = V(0, 0, 0), da = V(0, 0, 0), db = V(0, 0, 0), dn = V(0, 0, 0);
    function rebuildBell(sh) {
      for (let i = 0; i < rows; i++) {
        const inner = i >= PROWS;
        const phi = inner ? 1 - (i - PROWS) / (PROWS - 1) : i / (PROWS - 1);
        for (let j = 0; j < cols; j++) { surf(sh, phi, j % COLS, inner, pv); const k = (i * cols + j) * 3; bPos[k] = pv.x; bPos[k + 1] = pv.y; bPos[k + 2] = pv.z; }
      }
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const i0 = Math.max(0, i - 1), i1 = Math.min(rows - 1, i + 1);
        const j0 = (j + COLS - 1) % COLS, j1 = (j + 1) % COLS;
        const k0 = (i0 * cols + j) * 3, k1 = (i1 * cols + j) * 3, l0 = (i * cols + j0) * 3, l1 = (i * cols + j1) * 3;
        da.set(bPos[k1] - bPos[k0], bPos[k1 + 1] - bPos[k0 + 1], bPos[k1 + 2] - bPos[k0 + 2]);
        db.set(bPos[l1] - bPos[l0], bPos[l1 + 1] - bPos[l0 + 1], bPos[l1 + 2] - bPos[l0 + 2]);
        dn.crossVectors(da, db);
        if (dn.lengthSq() < 1e-14) dn.set(0, i < PROWS ? 1 : -1, 0);
        dn.normalize();
        const k = (i * cols + j) * 3; bNor[k] = dn.x; bNor[k + 1] = dn.y; bNor[k + 2] = dn.z;
      }
      bGeo.attributes.position.needsUpdate = true; bGeo.attributes.normal.needsUpdate = true;
    }

    // Inside: a churn of dark purple gas, and three rings of light with a blade's edge (a three-sided
    // section, so they catch the light like a cutting edge) spiralling down through it.
    const RINGS = 3, GAS = 9;
    const glows = kit.instanced(new THREE.TorusGeometry(1, 0.016, 3, 72), glowMat, RINGS);
    const gas = kit.instanced(new THREE.SphereGeometry(1, 16, 12), gasMat, GAS);
    const gasInfo = Array.from({ length: GAS }, (_, g) => ({ a: r.range(0, 6.28), w: r.range(0.25, 0.6) * r.sign(), h: r.range(0.25, 0.75), d: r.range(0.1, 0.42), s: r.range(0.26, 0.4), ph: r.range(0, 6.28) }));
    bell.add(gas);
    // its own light: a strong purple from the mouth of the bell that throws the tendrils' shadows down the
    // calendar as it comes out. Redrawn a few times a second, and only while it is lit.
    const purple = new THREE.PointLight('#9C5BFF', 0, 4.2, 1.4);
    purple.castShadow = true;
    purple.shadow.mapSize.set(256, 256);
    purple.shadow.bias = -0.004;
    purple.shadow.autoUpdate = false;
    root.add(purple);
    let shadowTick = 0;
    const eyeGeo = new THREE.SphereGeometry(1, 14, 10), discGeo = new THREE.CircleGeometry(1, 18);
    const sclera = kit.instanced(eyeGeo, scleraMat, RIM_EYES), pupils = kit.instanced(discGeo, pupilMat, RIM_EYES);
    bell.add(glows, sclera, pupils);
    // the eyes open out of order, one at a time; the fifth is the one that looks elsewhere
    const OPEN_ORDER = [3, 6, 0, 5, 1, 7, 2, 4], ODD = 5;
    const eyeJ = Array.from({ length: RIM_EYES }, (_, e) => Math.round(((e + 0.5) / RIM_EYES) * COLS) % COLS);

    // Tendrils from the margin, frilled arms from under the middle: tubes drawn through rope paths.
    const tend = tubes(kit, tendrilMat, { count: TENDRILS, segments: T_ROWS - 1, radial: 5 });
    const arms = tubes(kit, armMat, { count: ARMS, segments: A_ROWS - 1, radial: 9 });
    root.add(tend, arms);
    const TETHER = 5;
    const ropes = [];
    for (let k = 0; k < TENDRILS; k++) {
      const j = k === TETHER ? 14 : Math.round(((k + 0.5) / TENDRILS) * COLS) % COLS;
      ropes.push({ kind: 'tendril', k, j, rows: T_ROWS, L: r.range(1.25, 1.75), rad: r.range(0.008, 0.012), ph: r.range(0, 6.28), curl: r.sign() * r.range(0.6, 1.1), spread: r.range(-0.7, 0.7), yank: r() < 0.3 });
    }
    for (let k = 0; k < ARMS; k++) ropes.push({ kind: 'arm', k, a: (k / ARMS) * Math.PI * 2 + 0.4, rows: A_ROWS, L: r.range(0.62, 0.8), rad: 0.03, ph: r.range(0, 6.28), curl: r.sign() * 0.7, spread: r.range(-0.4, 0.4), yank: false });

    /* ---- The performance as pure functions of t ---- */
    const Q = [V(0.12, floorY + 0.02, -0.7), V(0.12, -0.2, -0.42), V(0.1, 0.0, 0.1), V(0.2, 0.5, 0.78), V(0.25, 0.7, 0.98)];
    const Q5 = Q[4].clone().add(V(-0.02, -0.06, -0.08)), Q6 = Q5.clone().add(V(0.02, 0.02, 0.04));
    // between contractions it drifts on a little way, so it is never quite still
    const Qd = [Q[1].clone().lerp(Q[2], 0.1), Q[2].clone().lerp(Q[3], 0.08)], Q0d = Q[0].clone().add(V(0.01, 0.015, 0.03));
    const YS = YANK_AT + 0.034;
    const axis = (k) => M.track([[0, Q[0][k]], [PU[0], Q0d[k], 'creep'], [PU[0] + 0.42, Q[1][k], 'lunge'], [PU[1], Qd[0][k], 'creep'], [PU[1] + 0.42, Q[2][k], 'lunge'],
      [PU[2], Qd[1][k], 'creep'], [PU[2] + 0.5, Q[3][k], 'lunge'], [YANK_AT, Q[4][k], 'creep'], [YS, Q5[k], 'snap'], [YS + HOLD, Q5[k]], [PRESENT, Q6[k], 'creep']]);
    const PX = axis('x'), PY = axis('y'), PZ = axis('z');
    const RX = M.track([[0, 0.05], [PU[0], 0.08, 'creep'], [PU[0] + 0.42, 0.18, 'lunge'], [PU[1], 0.21, 'creep'], [PU[1] + 0.42, 0.3, 'lunge'], [PU[2], 0.26, 'creep'],
      [PU[2] + 0.5, -0.12, 'lunge'], [YANK_AT, -0.18, 'creep'], [YS, 0.16, 'snap'], [YS + HOLD, 0.16], [PRESENT, 0.2, 'creep']]);
    const RZ = M.track([[0, 0], [PU[2], 0], [PU[2] + 0.5, 0.06, 'lunge'], [YANK_AT, 0.08], [YS, -0.4, 'snap'], [YS + HOLD, -0.4], [PRESENT, -0.47, 'creep']]);
    const GROW = M.track([[PU[2], 0], [PU[2] + 0.5, 1, 'lunge']]);
    /** A clock that stops for the hold after the yank: the sway, the glances and the strain run on it. */
    const still = (t) => t - clamp01((t - YS) / HOLD) * HOLD;
    /** The squeeze: arrives at full force, holds a moment, lets go evenly. A spasm when it is pulled up. */
    const squeeze = (t) => {
      let c = 0;
      for (const p of PU) {
        const x = t - p;
        if (x < 0) continue;
        c = Math.max(c, x < 0.07 ? M.ease.lunge(x / 0.07) : x < 0.15 ? 1 : 1 - smooth(0, 1, (x - 0.15) / 0.95));   // a quick beat, a long slow release
      }
      const y = t - YS;
      if (y >= 0) c = Math.max(c, 0.55 * (y < HOLD ? 1 : 1 - clamp01((y - HOLD) / 0.4)));
      return c;
    };
    const eu = new THREE.Euler();
    function poseAt(t, p, q) {
      p.set(PX(t), PY(t), PZ(t));
      q.setFromEuler(eu.set(RX(t), 0, RZ(t)));
    }
    /** The bell's shape at t: it fills fast and slows, then grows once more as it rises. */
    function shapeAt(t, sh) {
      const fill = M.ease.lunge(t / 0.75), grow = GROW(t);
      sh.R = 0.2 + 0.13 * fill + 0.15 * grow;
      sh.H = 0.05 + 0.23 * fill + 0.11 * grow;
      sh.c = squeeze(t);
      sh.wr = 0;
      return sh;
    }

    // The tray: the sill a rope passes over, and the ring the tie is fastened to.
    const ANCHOR0 = V(-0.2, floorY + 0.022, -cavity.d + 0.12);
    const anchor = () => (kit.interior?.prop ? kit.interior.prop('ring')?.p : null) ?? ANCHOR0;
    const fy = (rad) => floorY + rad + 0.004;
    const stackX = () => (kit.fold ? kit.fold.x1 : -0.35);

    /* A rope from the root: in the box it falls to the floor and trails; out of the box it runs back over
     * the sill and trails on the floor inside, until its tail is drawn out and it slips off and hangs. Keys
     * written into K, returns the count. */
    const K = Array.from({ length: 8 }, () => V(0, 0, 0));
    const C1 = V(0, 0, 0), C2 = V(0, 0, 0), F = V(0, 0, 0), dir = V(0, 0, 0);
    function sillPoints(Rt, rad) {
      const cx = Math.max(stackX() + rad + 0.03, Math.min(halfW - rad - 0.03, Rt.x));
      C1.set(cx, fy(rad), rad * 1.3 + 0.004);
      C2.set(cx, fy(rad), -0.03);
    }
    /* Three keys along the floor, kept in a box-shaped patch of floor clear of the face and the boards: deep in
     * the tray while the bell is inside, or up to the sill right of the boards once it hangs over it. */
    function floorRun(K, n, from, a, curl, rem, rad, sill) {
      let x = from.x, z = from.z, h = a;
      const x0 = (sill ? Math.max(-halfW, stackX()) : -halfW) + rad + 0.03, x1 = halfW - rad - 0.03;
      const z0 = -cavity.d + rad + 0.03, z1 = sill ? -0.03 : -0.36;
      for (let i = 0; i < 3; i++) {
        const l = rem * [0.4, 0.35, 0.25][i];
        x += Math.cos(h) * l; z += Math.sin(h) * l; h += curl;
        x = Math.max(x0, Math.min(x1, x)); z = Math.max(z0, Math.min(z1, z));
        K[n++].set(x, from.y, z);
      }
      return n;
    }
    /** Over the sill: how much rope is left past it (negative once the tail has been drawn out). */
    function overRem(Rt, rope, L) {
      sillPoints(Rt, rope.rad);
      return L - Rt.distanceTo(C1) - C1.distanceTo(C2);
    }
    function ropeKeys(Rt, rope, L, centre, free) {
      let n = 0;
      K[n++].copy(Rt);
      if (Rt.z < 0) {
        const y = fy(rope.rad);
        let rem = L;
        if (Rt.y > y) { F.set(Rt.x, y, Rt.z); rem -= Rt.y - y; K[n++].copy(F); } else F.copy(Rt);
        const a = Math.atan2(Rt.z - centre.z, Rt.x - centre.x) * 0.6 - Math.PI / 2 * 0.4 + rope.spread * 0.3;
        return floorRun(K, n, F, a, rope.curl * 0.5, Math.max(0, rem), rope.rad, false);
      }
      if (!free) {
        const rem = overRem(Rt, rope, L);
        if (rem > 0) { K[n++].copy(C1); K[n++].copy(C2); return floorRun(K, n, C2, -Math.PI / 2 + rope.spread, rope.curl * 0.4, rem, rope.rad, true); }
      }
      return -1;   // hanging free
    }
    /** Sample n points at even arc length along keys K[0..m), out to length L. */
    function sampleKeys(m, L, P, n) {
      let total = 0;
      for (let i = 0; i < m - 1; i++) total += K[i].distanceTo(K[i + 1]);
      L = Math.min(L, total);   // a run cut short by the walls makes the rope shorter, never longer than its keys
      let seg = 0, segStart = 0, segLen = K[1].distanceTo(K[0]);
      for (let i = 0; i < n; i++) {
        const s = (L * i) / (n - 1);
        while (seg < m - 2 && s > segStart + segLen) { segStart += segLen; seg++; segLen = K[seg + 1].distanceTo(K[seg]); }
        const u = segLen > 1e-9 ? (s - segStart) / segLen : 0;
        P[i].copy(K[seg]).lerp(K[seg + 1], Math.min(1, u));
      }
    }

    // When does each rope slip off the sill? Found once, from the bare performance, at 60 a second.
    const shTmp = { R: 0, H: 0, c: 0, wr: 0 }, pT = V(0, 0, 0), qT = new THREE.Quaternion(), mT = new THREE.Matrix4(), one = V(1, 1, 1);
    const rootAt = (rope, sh, mat, out) => (rope.kind === 'arm'
      ? out.set(Math.cos(rope.a) * 0.06, sh.H * 0.15, -Math.sin(rope.a) * 0.06).applyMatrix4(mat)
      : surf(sh, 0.98, rope.j, false, out).applyMatrix4(mat));
    const tieLen = { L: 0 };
    {
      const Rt = V(0, 0, 0);
      for (const rope of ropes) rope.slipAt = Infinity;
      for (let f = 0; f <= PRESENT * 60; f++) {
        const t = f / 60;
        poseAt(t, pT, qT); shapeAt(t, shTmp); mT.compose(pT, qT, one);
        for (const rope of ropes) {
          if (rope.k === TETHER && rope.kind === 'tendril') continue;
          if (rope.slipAt < Infinity) continue;
          rootAt(rope, shTmp, mT, Rt);
          if (Rt.z >= 0 && overRem(Rt, rope, rope.L) <= 0) rope.slipAt = t;
        }
      }
      // the tie is exactly as long as the way from the bell, over the sill, to the ring at the moment it goes taut
      poseAt(YANK_AT, pT, qT); shapeAt(YANK_AT, shTmp); mT.compose(pT, qT, one);
      surf(shTmp, 0.98, ropes[TETHER].j, false, Rt).applyMatrix4(mT);
      sillPoints(Rt, ropes[TETHER].rad);
      tieLen.L = Rt.distanceTo(C1) + C1.distanceTo(C2) + C2.distanceTo(ANCHOR0);
    }

    /* ---- The static form: deflated on the floor, tendrils curled round it, the tie run to the ring ---- */
    const SB = V(0.06, floorY + 0.073, -cavity.d * 0.55);
    const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.3, -0.05));
    const SHAPE0 = { R: 0.27, H: 0.075, c: 0, wr: 1 };
    const staticP = ropes.map((rope) => {
      const pts = [];
      if (rope.kind === 'arm') {
        for (let i = 0; i < rope.rows; i++) {
          const f = i / (rope.rows - 1), a = rope.a + f * 1.6;
          pts.push(V(SB.x + Math.cos(a) * f * 0.2, floorY + 0.03 - f * 0.012, SB.z - Math.sin(a) * f * 0.2));
        }
        return pts;
      }
      const a0 = (rope.j / COLS) * Math.PI * 2;
      for (let i = 0; i < rope.rows; i++) {
        const f = i / (rope.rows - 1);
        let p;
        if (rope.k === TETHER) {
          // from the margin straight back to the ring, a little slack in it
          const m = V(SB.x + Math.cos(a0) * 0.27, floorY + 0.012, SB.z - Math.sin(a0) * 0.27 * 0.9);
          p = m.lerp(ANCHOR0, f); p.x += Math.sin(Math.PI * f) * 0.04; p.y = floorY + 0.012;
        } else {
          const a = a0 + rope.curl * f * 2.5, rad = 0.2 + f * 0.22;
          p = V(SB.x + Math.cos(a) * rad, floorY + 0.012, SB.z - Math.sin(a) * rad * 0.9);
        }
        p.x = Math.max(-halfW + 0.05, Math.min(halfW - 0.05, p.x));
        p.z = Math.max(-cavity.d + 0.06, Math.min(-0.46, p.z));
        pts.push(p);
      }
      return pts;
    });

    /* ---- Per-frame state ---- */
    const bp = V(0, 0, 0), bq = new THREE.Quaternion(), sh = { R: 0, H: 0, c: 0, wr: 0 }, tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), fwd = V(0, 0, 1);
    const m4 = new THREE.Matrix4(), sc = V(1, 1, 1), qe = new THREE.Quaternion(), Z = V(0, 0, 1);
    const rimLocal = V(0, 0, 0), Rt = V(0, 0, 0), push = V(0, 0, 0), best = V(0, 0, 0);
    const VIEW = V(0, 0.3, 8), invBell = new THREE.Matrix4(), lagP = V(0, 0, 0), lagQ = new THREE.Quaternion();
    const PB = Array.from({ length: T_ROWS }, () => V(0, 0, 0)), PS = Array.from({ length: T_ROWS }, () => V(0, 0, 0)), RB = new Float32Array(T_ROWS);
    const retract = [V(0, 0, 0), V(0.1, 0.0, 0.08), V(0.12, -0.28, -0.6)];
    const eyeAim = kit.follow({ hold: 0.35, cut: 0.75, rate: 1.4 });
    const woke = { on: false, wake: 0, at: V(0, 0, 0) };
    let ropesAtRest = false, prevRopeT = -1, prevT = -1, prevSqz = 0, tieDrawn = 0, tieLenNow = 0, lastTick = -1, lastScrape = -1, scrapeAcc = 0, lastAimT = -1, lastSlip = -1;
    const prevYk = new Float32Array(ropes.length), heldOpen = new Float32Array(RIM_EYES), heldLook = new Float32Array(RIM_EYES);
    const held = { wake: 0, at: V(0, 0, 0) }, aimAt = V(0, 0.3, 8), want = V(0, 0, 0), aimT = V(0, 0, 0), perp = V(0, 0, 0);
    /** Ticks are kept apart, so a run of them never chatters. */
    const tick = (t, p, strength, bulk) => { if (t - lastTick < 0.14) return; lastTick = t; kit.cue('tick', { p, strength, bulk }); };
    const prevOpen = new Float32Array(RIM_EYES), prevGl = new Float32Array(RIM_EYES), prevRem = new Float32Array(ropes.length);
    const bellPts = [];
    for (let e = 0; e < 12; e++) bellPts.push({ j: Math.round((e / 12) * COLS) % COLS, phi: 0.98 });
    bellPts.push({ j: 0, phi: 0 });

    // For the motion lab: the bell, three rim eyes, and eight ropes as limbs.
    const store = ropes.map((rope) => new Float32Array(rope.rows * 4));
    const eyeStore = new Float32Array(RIM_EYES * 4), bellStore = new Float32Array(3 * 4);
    const ropeProbe = (n, rows) => () => rows.map((i) => [store[n][i * 4], store[n][i * 4 + 1], store[n][i * 4 + 2], store[n][i * 4 + 3]]);
    const TR = [0, 6, 12, 18, 24, 29], AR = [0, 5, 10, 15, 21];
    root.userData.parts = [
      { name: 'bell', objects: [bellMesh, glows], probe: () => [0, 1, 2].map((i) => [bellStore[i * 4], bellStore[i * 4 + 1], bellStore[i * 4 + 2], bellStore[i * 4 + 3]]) },
      { name: 'eyes', objects: [sclera, pupils], probe: () => [0, 3, 6].map((e) => [eyeStore[e * 4], eyeStore[e * 4 + 1], eyeStore[e * 4 + 2], eyeStore[e * 4 + 3]]) },
      ...[0, 3, 8, 11, 14].map((n) => ({ name: 'tendril' + n, group: 'tendrils', objects: [tend], probe: ropeProbe(n, TR) })),
      { name: 'tie', group: 'tendrils', objects: [tend], probe: ropeProbe(TETHER, TR) },
      ...[0, 2].map((k) => ({ name: 'arm' + k, group: 'arms', objects: [arms], probe: ropeProbe(TENDRILS + k, AR) })),
    ];

    const self = {
      root,
      update(s) {
        const isStatic = s.phase === 'static' || s.settle >= 1;
        const sK = isStatic ? 1 : s.settle;
        const t = isStatic ? 0 : Math.min(s.t, PRESENT);
        // a replay starts from the held form and blends out of it as it begins to fill
        const fs = isStatic ? 0 : (s.fromStatic || 0);
        const live = 1 - Math.max(sK, fs);
        const tc = still(t);
        const cueing = !isStatic && s.phase === 'present';
        const passed = (at) => cueing && prevT >= 0 && prevT < at && s.t >= at;

        // settle: the ropes draw up, the bell backs into the box along the way it came, then deflates
        const shorten = smooth(0, 0.35, sK);
        const back = smooth(0.25, 0.8, sK);
        const down = isStatic ? 1 : Math.max(fs, smooth(0.78, 1, sK));

        poseAt(t, bp, bq);
        shapeAt(t, sh);
        if (back > 0) {
          retract[0].copy(bp);
          const f = back * 2, i = Math.min(1, Math.floor(f)), u = f - i;
          bp.copy(retract[i]).lerp(retract[Math.min(2, i + 1)], back >= 1 ? 1 : u);
          bq.slerp(qe.identity(), back);
          const g = 1 - Math.min(1, back * 2);
          sh.R = lerp(0.33, sh.R, g); sh.H = lerp(0.28, sh.H, g); sh.c *= g;
        }
        if (down > 0) {
          bp.lerp(SB, down); bq.slerp(sq, down);
          sh.R = lerp(sh.R, SHAPE0.R, down); sh.H = lerp(sh.H, SHAPE0.H, down); sh.c = lerp(sh.c, 0, down); sh.wr = down;
        }
        if (isStatic) { bp.copy(SB); bq.copy(sq); Object.assign(sh, SHAPE0); }
        if (woke.on) sh.H += 0.035 * woke.wake;   // it draws a little breath under the pointer
        if (isStatic) { held.wake = woke.on ? woke.wake : 0; if (woke.on) held.at.copy(woke.at); }
        else if (fs > 0) sh.H += 0.035 * held.wake * fs;

        // the yank: once the hold is over it strains against the tie, a shudder that comes and goes
        if (!isStatic && t >= YS + HOLD) {
          const u = t - YS - HOLD, amp = 0.005 * Math.min(1, u * 6) * (1 - smooth(0.6, 1.8, u)) * live;
          bp.x += Math.sin(u * 31) * Math.sin(u * 4.3 + 1) * amp; bp.y += Math.cos(u * 23) * amp * 0.8;
          // then it gives up straining and bobs, as if under water: a slow rise on each soft pulse, a sink
          // between, a lean that lags behind, on and on
          const b = smooth(0.4, 1.8, u) * live, ph = (u * Math.PI * 2) / 2.7;
          bp.y += 0.06 * b * Math.sin(ph); bp.x += 0.025 * b * Math.sin(ph * 0.63 + 1.1); bp.z += 0.02 * b * Math.sin(ph * 0.41);
          sh.c = Math.max(sh.c, 0.4 * b * Math.pow(Math.max(0, Math.sin(ph + 0.9)), 3));
          bq.multiply(qe.setFromEuler(eu.set(0.08 * b * Math.sin(ph - 0.8), 0, 0.06 * b * Math.sin(ph * 0.63 + 0.2))));
        }
        bell.position.copy(bp); bell.quaternion.copy(bq);
        // keep the bell's margin, eyes and crown off the walls, the lip and the folded boards: the whole bell
        // gives way to the deepest press, and where the boards push it they give too
        for (let pass = 0; pass < 2; pass++) {
          bell.updateMatrix();
          best.set(0, 0, 0);
          for (const b of bellPts) {
            surf(sh, b.phi, b.j, false, push).applyMatrix4(bell.matrix);
            tmp.copy(push);
            kit.keepOut(push, 0.045, isStatic ? 0 : 0.5 * live);
            push.sub(tmp);
            if (push.lengthSq() > best.lengthSq()) best.copy(push);
          }
          if (best.lengthSq() < 1e-12) break;
          bell.position.add(best);
        }
        bell.updateMatrix();
        invBell.copy(bell.matrix).invert();
        rebuildBell(sh);
        for (let i = 0; i < 3; i++) {
          surf(sh, i ? 0.98 : 0, i === 2 ? COLS / 2 : 0, false, tmp).applyMatrix4(bell.matrix);
          bellStore[i * 4] = tmp.x; bellStore[i * 4 + 1] = tmp.y; bellStore[i * 4 + 2] = tmp.z; bellStore[i * 4 + 3] = i ? 0.05 : sh.R * 0.5;
        }

        // the rings: each spirals down from the crown to the margin, tilted on an axis that wanders round,
        // and is gone at the margin before it starts again at the crown; only while it is alive
        const tr = isStatic ? 0 : s.t;
        for (let g = 0; g < RINGS; g++) {
          const u = (((tr * 0.32 + g / RINGS) % 1) + 1) % 1, show = Math.sqrt(Math.max(0, Math.sin(Math.PI * u))) * live * smooth(0.7, 1.4, tr) * smooth(0.1, 0.2, sh.H);
          const yr = sh.H * (0.78 - 0.62 * u), rr = 0.78 * sh.R * Math.sqrt(Math.max(0, 1 - (yr / Math.max(1e-3, sh.H)) ** 2)) * (1 - 0.25 * sh.c);
          const spin = tr * 2.4 + (g * Math.PI * 2) / RINGS, tilt = 0.38 * smooth(0.12, 0.26, sh.H);
          qe.setFromEuler(eu.set(Math.PI / 2 + tilt * Math.cos(spin), spin * 0.5, tilt * Math.sin(spin)));
          const gs = Math.max(1e-5, rr * show);
          m4.compose(tmp.set(0.04 * Math.cos(spin) * sh.R, yr, 0.04 * Math.sin(spin) * sh.R), qe, sc.set(gs, gs, Math.max(1e-5, show * (0.6 + 0.4 * rr / 0.3))));
          glows.setMatrixAt(g, m4);
        }
        glows.instanceMatrix.needsUpdate = true;
        // the gas: soft dark lobes turning slowly round inside the dome, swelling with the squeeze
        for (let g = 0; g < GAS; g++) {
          const G = gasInfo[g], a = G.a + G.w * (isStatic ? 0 : s.t), rr = G.d * sh.R;
          const gsz = G.s * sh.R * (1 + 0.15 * sh.c + 0.08 * Math.sin((isStatic ? 0 : s.t) * 1.3 + G.ph)) * lerp(0.35, 1, live);
          m4.compose(tmp.set(Math.cos(a) * rr, sh.H * G.h * (1 - 0.3 * sh.c), -Math.sin(a) * rr), qe.identity(), sc.set(gsz, gsz * 0.8 * Math.max(0.3, sh.H / 0.3), gsz));
          gas.setMatrixAt(g, m4);
        }
        gas.instanceMatrix.needsUpdate = true;
        // the light comes up as the bell leaves the box, from just under its mouth
        const outK = smooth(-0.35, 0.35, bell.position.z) * live * (isStatic ? 0 : 1);
        purple.intensity = 9 * outK * (1 + 0.25 * sh.c);
        root.userData.dim = outK;   // and the room darkens round it (doors.js dim, main.js)
        bell.updateMatrix(); purple.position.set(0, -0.04, 0).applyMatrix4(bell.matrix);
        if (purple.intensity > 0.01 && (shadowTick++ % 3 === 0)) purple.shadow.needsUpdate = true;

        // rim eyes: open one at a time, each snapping onto the viewer; then quick small jumps, and the odd
        // one keeps looking back into the box until the yank snaps it round
        // the eyes look where the pointer meets the opening, seen from the front; at the viewer without one
        if (s.pointerNow) want.subVectors(s.pointerNow, VIEW).multiplyScalar(4 / Math.max(0.5, VIEW.z - s.pointerNow.z)).add(VIEW);
        else want.copy(VIEW);
        if (isStatic || lastAimT < 0 || t < lastAimT) aimAt.copy(want);
        else aimAt.lerp(want, 1 - Math.exp(-(t - lastAimT) * 10));
        lastAimT = isStatic ? -1 : t;
        const target = woke.on ? woke.at : fs > 0 && held.wake > 0 ? aimT.copy(aimAt).lerp(held.at, fs) : aimAt;
        for (let e = 0; e < RIM_EYES; e++) {
          const j = eyeJ[e];
          surf(sh, 0.9, j, false, rimLocal);
          tmp2.set(rimLocal.x, -0.25, rimLocal.z).normalize();               // resting: out and down
          da.copy(target).applyMatrix4(invBell).sub(rimLocal).normalize();
          const order = OPEN_ORDER.indexOf(e), openAt = 0.42 + order * 0.05;
          let open, look;
          if (isStatic) { open = woke.on ? 0.5 * woke.wake * (e === 1 || e === 2 ? 1 : 0.3) : 0; look = woke.on ? woke.wake : 0; }
          else {
            open = M.snap(t, openAt, 0.06, 2) * (1 - down); look = M.snap(t, openAt + 0.04, 0.05, 2) * (1 - down);
            if (fs > 0) { open = Math.max(open, heldOpen[e] * fs); look = Math.max(look, heldLook[e] * fs); }
          }
          if (isStatic) { heldOpen[e] = open; heldLook[e] = look; }
          tmp2.lerp(da, look * 0.9).normalize();
          if (!isStatic) {
            const odd = e === ODD && t < YS;
            const gx = M.glance(tc, 60 + e, { every: 1.3, jitter: 0.6 }), gy = M.glance(tc, 80 + e, { every: 1.3, jitter: 0.6 });
            const amt = odd ? 0 : 0.12 * smooth(1.0, 1.3, t);
            tmp2.x += gx * amt; tmp2.y += gy * amt * 0.6;
            if (odd && t > openAt + 0.3) { tmp.copy(anchor()).applyMatrix4(invBell).sub(rimLocal).normalize(); tmp2.copy(tmp); }
            tmp2.normalize();
            if (cueing && prevT >= 0) {
              if (prevOpen[e] < 0.5 && open >= 0.5 && order % 3 === 0) tick(s.t, bell.position, 0.18, 0.04);
              if (Math.abs(gx - prevGl[e]) > 0.25 && amt > 0.05 && e % 3 === 0) tick(s.t, bell.position, 0.08, 0.02);
            }
            prevOpen[e] = open; prevGl[e] = gx;
          }
          const es = 0.04 * lerp(0.6, 1, live + (woke.on ? 0.3 * woke.wake : 0.3 * held.wake * fs));
          tmp.copy(rimLocal).addScaledVector(tmp2, es * 0.3);
          qe.setFromUnitVectors(Z, tmp2);
          m4.compose(tmp, qe, sc.set(es, es * lerp(0.25, 1, open), es));
          sclera.setMatrixAt(e, m4);
          push.copy(tmp).applyMatrix4(bell.matrix);
          eyeStore[e * 4] = push.x; eyeStore[e * 4 + 1] = push.y; eyeStore[e * 4 + 2] = push.z; eyeStore[e * 4 + 3] = es * open;
          tmp.addScaledVector(tmp2, es * 1.003);
          m4.compose(tmp, qe, sc.set(es * 0.45 * open + 1e-5, es * 0.6 * open + 1e-5, 1));
          pupils.setMatrixAt(e, m4);
        }
        sclera.instanceMatrix.needsUpdate = true; pupils.instanceMatrix.needsUpdate = true;

        // the ropes (at rest they lie where they lay: a woken frame only moves the bell and its eyes)
        const ropesStill = isStatic && ropesAtRest;
        ropesAtRest = isStatic;
        let scrape = 0;
        const A = anchor();
        if (!ropesStill) {
          const tf = tc, ta = tc;
          // on the door's clock, not t: t stops at PRESENT, and the settle's re-lie needs the drag too
          const dragDt = s.t - prevRopeT, dragOn = !isStatic && prevRopeT >= 0 && dragDt > 0 && dragDt < 0.1;
          prevRopeT = isStatic ? -1 : s.t;
          for (let n = 0; n < ropes.length; n++) {
            const rope = ropes[n], isArm = rope.kind === 'arm', P = isArm ? PB.slice(0, A_ROWS) : PB, R = RB;
            const rowsN = rope.rows, tie = !isArm && rope.k === TETHER;
            const L = rope.L * (1 - 0.7 * shorten);
            rootAt(rope, sh, bell.matrix, Rt);
            if (down >= 1) {
              for (let i = 0; i < rowsN; i++) P[i].copy(staticP[n][i]);
            } else if (tie) {
              // the tie: from the margin (over the sill when out) to the ring; its slack lies on the floor in an S
              let m = 0;
              K[m++].copy(Rt);
              if (Rt.z >= 0) { sillPoints(Rt, rope.rad); K[m++].copy(C1); K[m++].copy(C2); }
              else { K[m++].set(Rt.x, fy(rope.rad), Rt.z); }
              K[m++].copy(A);
              let len = 0;
              for (let i = 0; i < m - 1; i++) len += K[i].distanceTo(K[i + 1]);
              sampleKeys(m, len, P, rowsN);
              tieLenNow = len;
              const slack = Math.max(0, tieLen.L - len), lastFloor = m - 2;
              if (slack > 0) {
                const amp = Math.min(0.12, Math.sqrt(slack * K[lastFloor].distanceTo(A)) * 0.35);
                const s0 = len - K[lastFloor].distanceTo(A);
                for (let i = 0; i < rowsN; i++) {
                  const sAt = (len * i) / (rowsN - 1);
                  if (sAt <= s0) continue;
                  const u = (sAt - s0) / (len - s0);
                  P[i].x += Math.sin(u * Math.PI * 2) * Math.sin(u * Math.PI) * amp;
                }
              } else if (!isStatic) {
                // taut: it trembles on held frames between the bell and the sill
                for (let i = 1; i < rowsN - 1; i++) { const u = i / (rowsN - 1); P[i].y += Math.sin(tc * 29 + i * 0.7) * 0.004 * Math.sin(u * Math.PI) * live; }
              }
              if (down > 0) for (let i = 0; i < rowsN; i++) P[i].lerp(staticP[n][i], down);
            } else {
              const centre = bell.position;
              const free = (!isStatic && t >= rope.slipAt) || (sK > 0 && overRem(Rt, rope, L) <= 0);   // in the settle a rope still over the sill stays on it until it is drawn short enough to slip
              const m = ropeKeys(Rt, rope, L, centre, free);
              if (m > 0) {
                sampleKeys(m, L, P, rowsN);
                // what lies on the floor writhes, the tip first, a little more towards the tip
                const wa = 0.022 * live * smooth(0, 0.4, t);
                if (wa > 0) for (let i = 1; i < rowsN - 1; i++) {
                  if (P[i].y > fy(rope.rad) + 0.01) continue;
                  const f = i / (rowsN - 1);
                  perp.set(P[i - 1].z - P[i + 1].z, 0, P[i + 1].x - P[i - 1].x);
                  const l = perp.length(); if (l < 1e-6) continue;
                  P[i].addScaledVector(perp, (wa * f * Math.sin(tc * (isArm ? 3.1 : 4.3) + rope.ph + f * 5)) / l);
                }
                if (cueing && prevT >= 0 && Rt.z >= 0) scrape += Math.abs(prevRem[n] - (L - (Rt.distanceTo(C1) + C1.distanceTo(C2))));
                if (Rt.z >= 0) prevRem[n] = L - (Rt.distanceTo(C1) + C1.distanceTo(C2));
              } else {
                // hanging: straight down from the root, trailing where the bell was a moment ago, on held frames,
                // tip first; a few are yanked aside now and then by nothing
                const clock = isArm ? ta : tf;
                // a tendril that has slipped off pays out, dropping on down the face of the calendar
                const Lh = isArm ? L : L * (1 + 1.2 * (rope.slipAt < Infinity ? smooth(rope.slipAt, rope.slipAt + 2.2, tc) : 1) * (1 - shorten));
                const swing = rope.slipAt < Infinity ? M.ease.lunge((tc - rope.slipAt) / 0.3) : 1;
                sillPoints(Rt, rope.rad);
                const yk = rope.yank ? M.yank(tc, 300 + n, { every: 1.2, chance: 0.6, hit: 0.034, hold: 0.25, back: 0.6, from: 2.4 }) * 0.18 : 0;
                if (cueing && Math.abs(prevYk[n]) < 0.02 && Math.abs(yk) > 0.06) tick(s.t, Rt, 0.14, 0.05);
                prevYk[n] = yk;
                for (let i = 0; i < rowsN; i++) {
                  const f = i / (rowsN - 1), sAt = Lh * f;
                  const lag = M.lead(1 - f, 0.25, 'tip', n) + f * 0.18;
                  poseAt(Math.max(0, clock - lag), lagP, lagQ);
                  P[i].copy(Rt).add(tmp.set(lagP.x - bp.x, lagP.y - bp.y, lagP.z - bp.z).multiplyScalar(f * 0.8 * (1 - sK)));
                  P[i].y -= sAt;
                  P[i].x += (Math.sin(clock * 1.7 + rope.ph + f * 2) * 0.05 + yk) * f;
                  P[i].z += Math.cos(clock * 1.3 + rope.ph + f * 1.6) * 0.03 * f;
                }
                if (swing < 1) {
                  // slipping off: it swings from where it lay over the sill down to hanging, in three cuts
                  K[0].copy(Rt); K[1].copy(C1); K[2].copy(C2); K[3].copy(C2).add(tmp.copy(C2).sub(C1));
                  sampleKeys(4, L, PS, rowsN);
                  for (let i = 0; i < rowsN; i++) P[i].lerp(PS[i], 1 - swing);
                }
                if (isArm ? passed(rope.slipAt) : passed(rope.slipAt + 0.08)) { if (isArm) tick(s.t, C1, 0.3, 0.2); else if (s.t - lastSlip > 0.18) { lastSlip = s.t; kit.cue('wet', { p: C1, strength: 0.3, bulk: 0.2 }); } }   // a long frond slithers off the sill, heard as its swing lands
              }
              if (down > 0) for (let i = 0; i < rowsN; i++) P[i].lerp(staticP[n][i], down);
            }
            // the ropes drag: each point follows its place a little late, the tip latest, so a rope that changes
            // its lie (over the sill, off it) slides there rather than jumping
            if (dragOn && !tie && down < 1) {
              const S = store[n];
              for (let i = 1; i < rowsN; i++) {
                const f = i / (rowsN - 1), k = Math.max(down, 1 - Math.exp(-dragDt * lerp(40, 11, f) * (t > YS && t < YS + HOLD ? 4 : 1)));   // caught up by the time they lie still
                P[i].set(S[i * 4] + (P[i].x - S[i * 4]) * k, S[i * 4 + 1] + (P[i].y - S[i * 4 + 1]) * k, S[i * 4 + 2] + (P[i].z - S[i * 4 + 2]) * k);
              }
            }
            for (let i = 0; i < rowsN; i++) {
              const f = i / (rowsN - 1);
              R[i] = isArm ? (0.03 * (1 - 0.6 * f) + 0.003) * lerp(0.6, 1, live) : rope.rad * (1 - 0.75 * f) * lerp(0.8, 1, live) + 0.002;
              kit.keepOut(P[i], R[i] + 0.009);
            }
            // dragged over the floor past the ring it rattles; the tie pulls it hard
            // the ring stirs while the tie is drawn out along the floor, and is wrenched up when it goes taut
            if (tie && cueing && kit.interior) {
              const drawn = tieDrawn - tieLenNow;
              if (t >= YANK_AT && t < YANK_AT + 0.6) kit.interior.touch(P[rowsN - 1], 0.6, 0.03);
              else if (drawn < -0.004) kit.interior.touch(P[rowsN - 1], 0.2, 0.03);
            }
            if (tie) tieDrawn = tieLenNow;
            for (let i = 0, S = store[n]; i < rowsN; i++) { S[i * 4] = P[i].x; S[i * 4 + 1] = P[i].y; S[i * 4 + 2] = P[i].z; S[i * 4 + 3] = R[i]; }
            (isArm ? arms : tend).set(isArm ? n - TENDRILS : n, P, R, fwd);
          }
          tend.done(); arms.done();
        }

        if (cueing && prevT >= 0) {
          for (const p of PU) if (passed(p)) kit.cue('wet', { p: bell.position, strength: 0.7, bulk: 0.8 });
          // the drag over the sill, gathered into a scrape every so often rather than one a frame
          scrapeAcc += scrape;
          if (scrapeAcc > 0.006 && s.t - lastScrape > 0.32) { kit.cue('scrape', { p: C2, strength: Math.min(0.45, 0.12 + scrapeAcc * 1.5), bulk: 0.3 }); scrapeAcc = 0; lastScrape = s.t; }
          if (passed(YANK_AT + 0.017)) {
            kit.cue('snap', { p: bell.position, strength: 0.9, bulk: 0.7 });
            kit.cue('creak', { p: A, strength: 0.6, bulk: 0.5 });
            if (kit.interior) kit.interior.touch(A, 1, 0.05);
          }
        }
        if (cueing) { prevT = s.t; prevSqz = sh.c; } else if (isStatic) { prevT = -1; lastTick = -1; lastSlip = -1; lastScrape = -1; scrapeAcc = 0; prevYk.fill(0); }
      },

      // Woken: two eyes half open on the pointer, the rest barely, on the house attention; the bell draws a breath.
      look(s) {
        const g = eyeAim.update(Math.max(-0.7, Math.min(0.7, s.pointer.x * 0.8)), Math.max(-0.5, Math.min(0.5, s.pointer.y * 0.8)), s);
        woke.on = true; woke.wake = s.wake;
        woke.at.set(SB.x + Math.sin(g.yaw) * 4, SB.y + Math.sin(g.pitch) * 4 + 0.3, SB.z + Math.cos(g.yaw) * 4);
        try { self.update({ phase: 'static', settle: 1, t: 0 }); } finally { woke.on = false; }
      },
    };
    return self;
  },
};
