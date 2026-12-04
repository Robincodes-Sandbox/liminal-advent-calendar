/* Day 9: the bell. A jellyfish bell fills on the tray floor, then rises out of the door in two
 * slow pulses and hangs in front of the box, perfectly still. Eight small eyes ring its margin and
 * every one of them turns to the viewer and stays there, unblinking; four horseshoe glows show
 * through underneath. Arms and sixteen long tendrils trail behind it, except one, which never left:
 * it runs taut from the bell back into the box, anchored to the floor at the back. While it hangs,
 * the bell is suddenly tilted, all at once, and holds the new angle.
 * Static form: the bell deflated on the tray floor, eyes shut, tendrils pooled round it. */

const PERIOD = 1.5;       // one pulse, seconds
const PULSES = 2;
const START = 0.4;        // it fills in the box first
const TENDRILS = 16;
const T_ROWS = 30;        // points per tendril
const ARMS = 4;
const A_ROWS = 26;
const RIM_EYES = 8;
const COLS = 48;          // round the bell
const PROWS = 18;         // apex to margin, per surface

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
  presentFor: 4.6,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = kit.rng(909);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2, halfW = cavity.w / 2, halfH = cavity.h / 2;

    const bellMat = kit.mat(kit.tint(PALETTE.red, 0.32), { rough: 0.5, print: 'dots', printScale: 26, side: 'double' });
    const armMat = kit.mat(PALETTE.bone, { rough: 0.6 });
    const tendrilMat = kit.mat(PALETTE.red, { rough: 0.55 });
    const glowMat = kit.mat(PALETTE.amber, { rough: 0.4, emissive: 1.1 });
    const scleraMat = kit.mat(PALETTE.bone, { rough: 0.35 });
    const pupilMat = kit.mat(PALETTE.ink, { rough: 0.3 });

    // The bell: an outer and an inner surface of revolution joined at the margin, rebuilt each
    // frame from the pulse, so it contracts, flares and, at the end, slumps and wrinkles.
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

    // shape state written each frame
    const shape = { R: 0.4, H: 0.32, c: 0, wr: 0 };
    /** A point on the bell surface: phi 0 apex to 1 margin, j round, inner surface if inner. */
    function surf(phi, j, inner, out) {
      const { R, H, c, wr } = shape;
      const th = (j / COLS) * Math.PI * 2;
      const lobe = 1 + 0.05 * Math.cos(th * 8) * phi * phi * phi + wr * 0.13 * Math.sin(th * 5 + phi * 4) * phi;
      // eight radial canals stand proud of the dome
      const canal = 0.022 * Math.pow(Math.abs(Math.cos(th * 4)), 14) * Math.sin(phi * Math.PI) * (1 - wr * 0.6);
      const flare = (1 - c) * 0.09 * smooth(0.7, 1, phi);
      const sp = Math.sin(phi * Math.PI * 0.5);
      let rr = (R * sp * (1 - c * 0.3 * phi * phi) * lobe + flare * R) + canal * sp;
      let yy = H * Math.pow(Math.cos(phi * Math.PI * 0.5), 0.8) - flare * 0.4 * H + wr * 0.03 * Math.sin(th * 7) * phi + canal * Math.cos(phi * 1.4);
      if (inner) { const th2 = 0.055 * (1 - phi) + 0.01; rr -= th2 * 0.55; yy -= th2; }
      out.set(rr * cosT[j], yy, -rr * sinT[j]);
      return out;
    }
    const pv = V(0, 0, 0), da = V(0, 0, 0), db = V(0, 0, 0), dn = V(0, 0, 0);
    function rebuildBell() {
      for (let i = 0; i < rows; i++) {
        const inner = i >= PROWS;
        const phi = inner ? 1 - (i - PROWS) / (PROWS - 1) : i / (PROWS - 1);
        for (let j = 0; j < cols; j++) { surf(phi, j % COLS, inner, pv); const k = (i * cols + j) * 3; bPos[k] = pv.x; bPos[k + 1] = pv.y; bPos[k + 2] = pv.z; }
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

    // Four horseshoe glows under the dome.
    const glows = kit.instanced(new THREE.TorusGeometry(0.075, 0.018, 8, 24, Math.PI * 1.45), glowMat, 4);
    bell.add(glows);

    // Eyes round the margin, between the lobes.
    const eyeGeo = new THREE.SphereGeometry(1, 14, 10), discGeo = new THREE.CircleGeometry(1, 18);
    const sclera = kit.instanced(eyeGeo, scleraMat, RIM_EYES), pupils = kit.instanced(discGeo, pupilMat, RIM_EYES);
    bell.add(sclera, pupils);
    const eyeBlink = Array.from({ length: RIM_EYES }, () => r.range(0, PERIOD * 2));

    // Tendrils from the margin, frilled arms from the middle.
    const tend = tubes(kit, tendrilMat, { count: TENDRILS, segments: T_ROWS - 1, radial: 5 });
    const arms = tubes(kit, armMat, { count: ARMS, segments: A_ROWS - 1, radial: 9 });
    root.add(tend, arms);
    const TP = Array.from({ length: T_ROWS }, () => V(0, 0, 0)), TR = new Float32Array(T_ROWS);
    const AP = Array.from({ length: A_ROWS }, () => V(0, 0, 0)), AR = new Float32Array(A_ROWS);
    const tInfo = [];
    for (let k = 0; k < TENDRILS; k++) {
      const j = Math.round(((k + 0.5) / TENDRILS) * COLS) % COLS;
      tInfo.push({ j, len: r.range(1.7, 2.3), ph: r.range(0, 6.28), w: r.range(0.8, 1.3), curl: r.sign() * r.range(0.25, 0.45), thick: r.range(0.008, 0.012) });
    }
    const aInfo = [];
    for (let k = 0; k < ARMS; k++) aInfo.push({ a: (k / ARMS) * Math.PI * 2 + 0.4, len: r.range(0.95, 1.2), ph: r.range(0, 6.28) });

    // The swim: one pulse per PERIOD, each contraction a push along a rising curve.
    const P0 = V(0, -0.16, -cavity.d * 0.5), P1 = V(0.05, -0.05, 0.9), P2 = V(0.3, 1.0, 1.55);
    const pulse = (t) => {
      t -= START;
      if (t <= 0 || t >= PERIOD * PULSES) return 0;
      const ph = (t % PERIOD) / PERIOD;
      return ph < 0.4 ? ease.inOutCubic(ph / 0.4) : 1 - ease.inOutCubic((ph - 0.4) / 0.6);
    };
    const progress = (t) => {
      t = Math.max(0, t - START);
      const n = Math.floor(t / PERIOD), ph = (t % PERIOD) / PERIOD;
      return Math.min(1, (n + (ph < 0.6 ? ease.inOutCubic(ph / 0.6) : 1)) / PULSES);
    };
    // the jarring beat: three frames and the bell is at a new angle
    const snap = (t) => smooth(3.72, 3.77, t);
    const qb = new THREE.Quaternion(), eu = new THREE.Euler();
    /** The live pose at time t: position into p, rotation into q. */
    function poseAt(t, p, q) {
      const u = progress(t), a = 1 - u;
      p.set(0, 0, 0).addScaledVector(P0, a * a).addScaledVector(P1, 2 * a * u).addScaledVector(P2, u * u);
      const tt = Math.max(0, t);
      p.x += Math.sin(tt * 0.5) * 0.06 * smooth(0, 0.3, u);
      p.y += pulse(t) * 0.03;
      const sn = snap(tt);
      p.y -= sn * 0.05;
      eu.set(lerp(0.2, -0.22, smooth(0, 0.5, u)) + sn * 0.16, 0, 0.06 - sn * 0.38);
      q.setFromEuler(eu);
    }

    // The static places: the bell slumped on the floor, tendrils curled round it.
    const SB = V(0.02, floorY + 0.073, -cavity.d * 0.55);
    const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.3, -0.05));
    const staticT = [];
    for (let k = 0; k < TENDRILS; k++) {
      const pts = [], inf = tInfo[k];
      const a0 = (inf.j / COLS) * Math.PI * 2;
      for (let i = 0; i < T_ROWS; i++) {
        const f = i / (T_ROWS - 1);
        const a = a0 + inf.curl * f * 5;
        const rad = 0.2 + f * 0.24;
        const p = V(SB.x + Math.cos(a) * rad, floorY + 0.012, SB.z - Math.sin(a) * rad * 0.9);
        p.x = Math.max(-halfW + 0.05, Math.min(halfW - 0.05, p.x));
        p.z = Math.max(-cavity.d + 0.06, Math.min(-0.1, p.z));
        pts.push(p);
      }
      staticT.push(pts);
    }
    const staticA = [];
    for (let k = 0; k < ARMS; k++) {
      const pts = [];
      for (let i = 0; i < A_ROWS; i++) {
        const f = i / (A_ROWS - 1), a = aInfo[k].a + f * 1.6;
        pts.push(V(SB.x + Math.cos(a) * f * 0.2, floorY + 0.03 - f * 0.012, SB.z - Math.sin(a) * f * 0.2));
      }
      staticA.push(pts);
    }

    const bp = V(0, 0, 0), bq = new THREE.Quaternion(), tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), up = V(0, 1, 0), fwd = V(0, 0, 1);
    const m4 = new THREE.Matrix4(), sc = V(1, 1, 1), qe = new THREE.Quaternion(), Z = V(0, 0, 1);
    const rimLocal = V(0, 0, 0);
    const TETHER = 5, ANCHOR = V(-0.18, floorY + 0.014, -cavity.d + 0.08);
    const VIEW = V(0, 0.3, 8), invBell = new THREE.Matrix4();

    return {
      root,
      update(s) {
        const t = s.phase === 'static' ? 0 : s.t;
        const live = 1 - ease.inOutCubic(s.settle), k = 1 - live;
        const c = live * pulse(t);

        // bell pose: live swim blended to the slump on the floor
        poseAt(t, bp, bq);
        bell.position.copy(bp).lerp(SB, k);
        bell.quaternion.copy(bq).slerp(sq, k);
        shape.c = c;
        const grow = lerp(1, 0.4 + 0.6 * smooth(0, 1.2, t), live);   // swells as it leaves the box
        shape.R = lerp(0.27, 0.56 * grow, live);
        shape.H = lerp(0.075, 0.44 * grow, live);
        shape.wr = k;
        bell.scale.setScalar(1);
        bell.updateMatrix();
        invBell.copy(bell.matrix).invert();
        rebuildBell();

        // glows under the dome
        for (let g = 0; g < 4; g++) {
          const a = (g / 4) * Math.PI * 2 + 0.3;
          eu.set(Math.PI / 2, 0, a);
          qe.setFromEuler(eu);
          const gs = (shape.R / 0.4) * (1 + 0.12 * c);
          m4.compose(tmp.set(Math.cos(a) * shape.R * 0.3, shape.H * 0.55 - 0.03, -Math.sin(a) * shape.R * 0.3), qe, sc.set(gs, gs, gs));
          glows.setMatrixAt(g, m4);
        }
        glows.instanceMatrix.needsUpdate = true;

        // rim eyes: on the outer margin, looking out and a little down; blink out of step
        for (let e = 0; e < RIM_EYES; e++) {
          const j = Math.round(((e + 0.5) / RIM_EYES) * COLS) % COLS;
          surf(0.9, j, false, rimLocal);
          tmp2.set(rimLocal.x, -0.25, rimLocal.z).normalize();
          // every eye turns to the viewer and stays there
          da.copy(VIEW).applyMatrix4(invBell).sub(rimLocal).normalize();
          tmp2.lerp(da, live * smooth(0.1, 0.6, t) * 0.85).normalize();
          const open = live * smooth(0.0, 0.35, t);
          const es = 0.04 * lerp(0.6, 1, live);
          tmp.copy(rimLocal).addScaledVector(tmp2, es * 0.3);
          qe.setFromUnitVectors(Z, tmp2);
          m4.compose(tmp, qe, sc.set(es, es * lerp(0.25, 1, open), es));
          sclera.setMatrixAt(e, m4);
          tmp.addScaledVector(tmp2, es * 1.003);
          m4.compose(tmp, qe, sc.set(es * 0.45 * open + 1e-5, es * 0.6 * open + 1e-5, 1));
          pupils.setMatrixAt(e, m4);
        }
        sclera.instanceMatrix.needsUpdate = true; pupils.instanceMatrix.needsUpdate = true;

        // tendrils: each point sits where the margin was a moment ago, hanging and waving
        for (let n = 0; n < TENDRILS; n++) {
          const inf = tInfo[n], seg = inf.len / (T_ROWS - 1);
          for (let i = 0; i < T_ROWS; i++) {
            const f = i / (T_ROWS - 1), lag = i * 0.045;
            const P = TP[i];
            if (live > 0 && n === TETHER) {
              // the one that never left: taut from the margin to the back of the tray
              surf(0.98, inf.j, false, rimLocal);
              rimLocal.applyMatrix4(bell.matrix);
              P.copy(rimLocal).lerp(ANCHOR, f);
              P.y -= Math.sin(Math.PI * f) * 0.04;
            } else if (live > 0) {
              poseAt(t - lag, tmp, qe);
              surf(0.98, inf.j, false, rimLocal);
              rimLocal.multiplyScalar(1 - 0.35 * f).applyQuaternion(qe);
              P.copy(tmp).add(rimLocal);
              P.y -= i * seg * 0.62;
              P.z -= i * seg * 0.35;
              const w = Math.sin(t * 0.8 * inf.w - i * 0.2 + inf.ph) * 0.03 * f;
              P.x += w; P.z += Math.cos(t * 0.7 * inf.w - i * 0.18 + inf.ph) * 0.02 * f;
              P.x = Math.max(-1.5, Math.min(1.5, P.x)); P.y = Math.max(-1.5, P.y);
            }
            if (k > 0) { if (live > 0) P.lerp(staticT[n][i], k); else P.copy(staticT[n][i]); }
            TR[i] = inf.thick * (1 - 0.75 * f) * lerp(0.8, 1, live) + 0.002;
            kit.keepOut(P, TR[i] + 0.004);
          }
          tend.set(n, TP, TR, fwd);
        }
        tend.done();

        // frilled arms from the centre of the underside
        for (let n = 0; n < ARMS; n++) {
          const inf = aInfo[n], seg = inf.len / (A_ROWS - 1);
          for (let i = 0; i < A_ROWS; i++) {
            const f = i / (A_ROWS - 1), lag = i * 0.05;
            const P = AP[i];
            if (live > 0) {
              poseAt(t - lag, tmp, qe);
              rimLocal.set(Math.cos(inf.a) * 0.05 * (1 + f), shape.H * 0.15, -Math.sin(inf.a) * 0.05 * (1 + f)).applyQuaternion(qe);
              P.copy(tmp).add(rimLocal);
              P.y -= i * seg * 0.75; P.z -= i * seg * 0.25;
              P.x += Math.sin(t * 0.7 - i * 0.2 + inf.ph) * 0.025 * f;
            }
            if (k > 0) { if (live > 0) P.lerp(staticA[n][i], k); else P.copy(staticA[n][i]); }
            AR[i] = (0.03 * (1 - 0.6 * f) + 0.003) * lerp(0.6, 1, live);
            kit.keepOut(P, AR[i] + 0.004);
          }
          arms.set(n, AP, AR, fwd);
        }
        arms.done();
      },
    };
  },
};
