/* Day 21: the choir. A rose window of small red hoods rises out of the drowned dark, three rings of
 * them round a conductor in the middle, every hood facing out with its tip pointing away from the
 * centre. The rings turn like the wheels of a lock, on held frames, each on its own count, and click
 * round a notch at a time. The hoods part, featureless dark faces show, and round mouths open on an
 * amber glow and sing in a wave that runs round each ring, while rings of sound spread from the middle.
 * Then the conductor's neck comes out of the middle: too long, jointed in too many places, led by the
 * head, which is cocked to one side, holds dead still on the viewer and has no mouth. When it lurches
 * closer every mouth in the choir shuts and every face turns to stare out with it.
 * Static form: the rose shrunk back into the cavity, every hood drawn shut and bowed, the conductor's
 * head bowed in the middle.
 *
 * Motion (docs/MOTION.md): the rose itself is the one smooth layer (it rises at an even speed and
 * heaves). Each ring is posed whole on its own pose grid, so its hoods hold still in door space while
 * the rose drifts under them. The neck is a limb posed point by point at its own time: the thick root
 * smooth and late, the thin end stepped on finer grids and leading. */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PRESENT = 4.4;
const RINGS = [
  { n: 12, r: 0.66, size: 0.135, z: 0.0, spin: 0.3, grid: 3, ph: 0, beat: 7.5, wave: 1 },
  { n: 9, r: 0.44, size: 0.12, z: 0.09, spin: -0.42, grid: 3, ph: 1, beat: 9.0, wave: -1 },
  { n: 6, r: 0.24, size: 0.105, z: 0.17, spin: 0.55, grid: 3, ph: 2, beat: 10.5, wave: 1 },
];
// the clicks of the lock: [time, notches], a notch being half the spacing of that ring's hoods
const CLICKS = [
  [[1.05, 1], [2.25, -1], [3.35, 2]],
  [[1.45, -1], [2.6, 1], [3.75, -1]],
  [[1.25, 1], [2.05, 1], [3.05, -2]],
];
const WAVES = 6;
const JOINTS = 6;
const NGRID = [1, 1, 4, 3, 3, 2], NPH = [0, 0, 1, 0, 2, 1];
const RISE0 = 0.5, RISE1 = 1.5, SING = 1.75, STARE = [2.96, 3.5];

export default {
  name: 'The choir',
  presentFor: PRESENT,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, motion: M } = kit;
    const r = kit.rng(2121);
    const root = new THREE.Group();
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

    // one figure, in its own units: hood rim at y = 0, the face at y = 0.55, tip at y = 1.4
    const OPEN = 0.86;   // half the hood's front opening, radians
    const hoodProfile = [[0.5, -0.02], [0.58, 0.22], [0.61, 0.52], [0.57, 0.84], [0.45, 1.06], [0.28, 1.2], [0.12, 1.31], [0.0, 1.4]].map(([x, y]) => new THREE.Vector2(x, y));
    const hoodGeo = new THREE.LatheGeometry(hoodProfile, 22, OPEN, Math.PI * 2 - 2 * OPEN);
    const flapGeo = new THREE.LatheGeometry(hoodProfile.map((p) => p.clone().multiplyScalar(0.975)), 6, OPEN, OPEN);
    const robeGeo = new THREE.LatheGeometry([[0.0, -0.75], [0.62, -0.72], [0.66, -0.55], [0.56, -0.3], [0.45, -0.05], [0.42, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
    const faceGeo = new THREE.SphereGeometry(0.44, 18, 14); faceGeo.scale(1, 1.05, 0.74); faceGeo.translate(0, 0.56, 0);
    const lipGeo = new THREE.TorusGeometry(0.17, 0.045, 8, 22);
    const glowGeo = new THREE.CircleGeometry(0.17, 22);
    const beadGeo = new THREE.IcosahedronGeometry(0.07, 1); beadGeo.translate(0, 1.5, 0);

    const redDark = kit.mat(PALETTE.redDark, { rough: 0.8, side: 'double' });
    const hoodIn = kit.mat(PALETTE.red, { rough: 0.78, side: 'double', print: 'rows', printScale: 14 });
    const ink = kit.mat(PALETTE.ink, { rough: 0.55 });
    const bone = kit.mat(PALETTE.bone, { rough: 0.45 });
    const glow = kit.mat(PALETTE.amber, { rough: 0.5, emissive: 1.6 });
    const waveMat = kit.mat(PALETTE.amber, { rough: 0.6, emissive: 0.2, transient: true });

    // every singer, in ring order, then the conductor
    const singers = [];
    RINGS.forEach((ring, k) => {
      for (let i = 0; i < ring.n; i++) singers.push({ k, i, a0: (i / ring.n) * Math.PI * 2 + k * 0.4, size: ring.size * r.range(0.93, 1.07), late: r.range(0, 0.2), side: i % 2 ? 1 : -1, seed: 100 + k * 20 + i });
    });
    const N = singers.length + 1, C = N - 1;
    const firstOf = [0, RINGS[0].n, RINGS[0].n + RINGS[1].n];

    const hoods = kit.instanced(hoodGeo, hoodIn, N);
    const flaps = kit.instanced(flapGeo, redDark, N * 2);
    const robes = kit.instanced(robeGeo, redDark, N);
    const faces = kit.instanced(faceGeo, ink, N);
    const lips = kit.instanced(lipGeo, bone, N);
    const glows = kit.instanced(glowGeo, glow, N);
    const beads = kit.instanced(beadGeo, bone, N);
    const figMeshes = [hoods, flaps, robes, faces, lips, glows, beads];
    for (const m of figMeshes) { m.frustumCulled = false; root.add(m); }

    // the hoop each ring stands on, with its beads; each is posed with its ring
    const hoops = RINGS.map((ring) => {
      const rr = ring.r - ring.size * 0.95;
      const gs = [new THREE.TorusGeometry(rr, 0.011, 6, 96)];
      for (let i = 0; i < ring.n * 2; i++) {
        const a = (i / (ring.n * 2)) * Math.PI * 2;
        const g = new THREE.SphereGeometry(i % 2 ? 0.012 : 0.02, 8, 6); g.translate(Math.cos(a) * rr, Math.sin(a) * rr, 0);
        gs.push(g);
      }
      const m = kit.mesh(mergeGeometries(gs), bone);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      root.add(m);
      return m;
    });

    // the conductor's neck: a cloth tube with bone collars at the joints, drawn in the rose's scale
    const REST_NECK = Array.from({ length: JOINTS }, (_, j) => V(0, 0, 0.27 + 0.004 * j));
    const neckGroup = new THREE.Group();
    root.add(neckGroup);
    const neck = kit.tube(redDark, { segments: 30, radial: 9, radius: (u) => lerp(0.042, 0.017, u) });
    neckGroup.add(neck);
    const collars = kit.instanced(new THREE.TorusGeometry(1, 0.28, 6, 16), bone, JOINTS - 2);
    collars.frustumCulled = false;
    root.add(collars);

    // rings of sound spreading out from the middle
    const waves = kit.instanced(new THREE.TorusGeometry(1, 0.0055, 6, 96), waveMat, WAVES);
    waves.frustumCulled = false;
    root.add(waves);

    const q = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), sc = V(), p = V(), off = V();
    const zAxis = V(0, 0, 1), xAxis = V(1, 0, 0), yAxis = V(0, 1, 0);
    const local = new THREE.Matrix4(), part = new THREE.Matrix4(), fig = new THREE.Matrix4(), m4 = new THREE.Matrix4();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const eu = new THREE.Euler();

    const put = (mesh, idx, x, y, z, sx, sy, sz, ry = 0) => {
      q.setFromAxisAngle(yAxis, ry);
      part.compose(p.set(x, y, z), q, sc.set(sx, sy, sz));
      mesh.setMatrixAt(idx, local.multiplyMatrices(fig, part));
    };
    // one figure's parts from fig; open 0..1 parts its hood; mouth 0.15 is shut
    const putFigure = (idx, open, mouth, sings, conductor = false) => {
      put(hoods, idx, 0, 0, 0, 1, 1, 1);
      if (!conductor) put(robes, idx, 0, 0, 0, 1, 1, 1);
      const shut = OPEN * (1 - open);
      put(flaps, idx * 2, 0, 0, 0, 1, 1, 1, -shut);
      put(flaps, idx * 2 + 1, 0, 0, 0, -1, 1, 1, shut);
      const faceIn = lerp(-0.08, 0, open);
      put(faces, idx, 0, 0, faceIn, 1, 1, 1);
      if (sings && (mouth > 0.16 || open > 0.02)) {
        put(lips, idx, 0, 0.5, 0.34 + faceIn, 1, mouth, 1);
        put(glows, idx, 0, 0.5, 0.336 + faceIn, 0.95, mouth * 0.95, 1);
      } else { lips.setMatrixAt(idx, zero); glows.setMatrixAt(idx, zero); }
      put(beads, idx, 0, 0, 0, 1, 1, 1);
    };

    /* ---- the clocks: everything a pure function of time, settle and the pointer ---- */

    // the rose's path out of the box: u 0 inside (the static place) to 1 out in front; it grows only
    // once it is clear of the opening
    const riseU = (tt) => (tt < RISE0 ? 0.06 * clamp01(tt / RISE0) : 0.06 + 0.94 * M.ease.creep((tt - RISE0) / (RISE1 - RISE0)));
    // a ring spreads open in four held steps, the outer ring first
    const spreadAt = (k, tt, P) => lerp(0.75, lerp(0.75, 1, M.steps((tt - 0.85 - 0.12 * k) / 0.5, 4)), P.spreadK);
    const notch = RINGS.map((ring) => Math.PI / ring.n);
    // a ring's turn, before the settle: a slow wind on its grid, uneven from pose to pose, plus the clicks
    const turnAt = (k, tt) => {
      let a = RINGS[k].spin * tt + 0.035 * M.boil(tt, 40 + k, RINGS[k].grid, RINGS[k].ph);
      for (const [at, n] of CLICKS[k]) a += n * notch[k] * M.snap(tt, at, 0.05, 3);
      return a;
    };
    // where each ring comes to rest: the nearest whole hood spacing to where it was as the show ended
    const restTurn = RINGS.map((ring, k) => { const P2 = (2 * Math.PI) / ring.n; return Math.round(turnAt(k, PRESENT + 0.5) / P2) * P2; });

    const W = { yaw: 0, pitch: 0, lift: 0 };   // woken by the pointer
    const aim = kit.follow({ hold: 0.6, cut: 0.6, rate: 0.8 });
    const F = { x: 0, y: 0, z: 0, s: 1, rx: 0, ry: 0 };
    const Fm = new THREE.Matrix4();
    let fold = null;   // the folded boards this frame, while live
    const reachAt = (tt, P) => (RINGS[0].r * spreadAt(0, tt, P) + RINGS[0].size * 1.45) * F.s;

    // the rose at time tt: its frame F and matrix Fm
    const roseAt = (tt, P) => {
      const u = riseU(tt) * P.uK;
      F.z = lerp(-0.55, 0.92, clamp01(u / 0.72));
      F.s = lerp(0.45, 1, M.ease.smooth((u - 0.42) / 0.58));
      const hv = M.heave(tt, 21, 2.6) * P.uK;
      // out in front it keeps drifting, never quite still: left and towards the viewer
      const drift = Math.max(0, tt - RISE1) * P.uK;
      F.x = 0.05 - 0.085 * Math.sin(Math.PI * clamp01(u / 0.5)) - 0.035 * drift;
      F.y = lerp(-0.02, 0.06, u) + 0.025 * hv;
      F.z += 0.03 * drift - 0.07 * (1 - clamp01(tt / RISE0)) * P.uK;   // lower while the boards are still folding
      F.rx = lerp(0, -0.1, u) + 0.05 * (hv - 0.5) * P.uK;
      F.ry = lerp(0, 0.18, u) + 0.06 * (M.heave(tt, 22, 3.4) - 0.5) * P.uK;
      // never into the folded boards: where the rose is level with them, the outer ring's widest reach
      // stays right of them (and never into the right-hand wall)
      if (fold && F.z + 0.5 * F.s > fold.z0 && F.z - 0.12 * F.s < fold.z1) {
        const reach = reachAt(tt, P);
        F.x = Math.min(Math.max(F.x, fold.x1 + reach + 0.004), 0.49 - reach);
      }
      eu.set(F.rx, F.ry, 0);
      qc.setFromEuler(eu);
      Fm.compose(p.set(F.x, F.y, F.z), qc, sc.set(F.s, F.s, F.s));
      return Fm;
    };

    // how far the neck is out, before the settle
    const EXT = M.track([[SING, 0], [2.45, 0.8, 'creep'], [STARE[0], 0.8], [STARE[0] + 0.06, 1.05, 'snap'], [3.9, 1.05], [PRESENT, 0.95, 'creep']]);
    const D = V(), Up = V(), Side = V(), base = V();
    // one point of the neck at time tt, in door space (j 0 the root at the rose's centre, JOINTS-1 the head)
    const neckAt = (j, tt, P, out) => {
      const m = roseAt(tt, P);
      base.set(0, 0, 0.27).applyMatrix4(m);
      const ext = (tt < SING ? 0 : EXT(tt)) * P.neckK + W.lift * 0.3;
      const L = 0.62 * ext * F.s;
      // the head leads where it looks; the root barely follows
      const f = j / (JOINTS - 1), led = Math.pow(f, 1.5);
      const yaw = 0.16 + (0.3 * M.glance(tt, 211, { every: 0.85 }) * led + 0.2 * (M.heave(tt, 215, 1.9) - 0.5)) * P.neckK + W.yaw;
      const pitch = 0.42 + 0.18 * M.glance(tt, 233, { every: 1.15 }) * led * P.neckK + W.pitch;
      D.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      Side.crossVectors(D, yAxis).normalize();
      Up.crossVectors(Side, D).normalize();
      out.copy(base).addScaledVector(D, L * f);
      // an S that rises then hooks over towards the viewer, and a kink at every joint
      out.addScaledVector(Up, L * 0.32 * Math.sin(Math.PI * f) * (1 - 0.6 * f));
      if (j > 0 && j < JOINTS - 1) out.addScaledVector(Side, L * 0.06 * (j % 2 ? 1 : -1));
      // yanked sideways at the middle by something that is not the conductor
      out.addScaledVector(Side, 0.07 * F.s * M.yank(tt, 77, { every: 1.1, from: 2.2 }) * Math.sin(Math.PI * f) * Math.min(1, 2 * f) * P.neckK);
      return out;
    };

    // per-frame state, shared by update and look
    const P = { uK: 1, spreadK: 1, openK: 1, singK: 1, neckK: 1, angK: 0, stat: false, t: 0 };
    const joints = Array.from({ length: JOINTS }, () => V());
    const jA = V(), jB = V();
    const ringT = [0, 0, 0];

    const pose = (s) => {
      const stat = s.phase === 'static' || s.settle >= 1;
      const t = stat ? 0 : s.t;
      const se = stat ? 1 : s.settle;
      P.stat = stat; P.t = t;
      // the settle, in order: the neck goes back in, the mouths shut, the hoods close, the rings close
      // up and turn to rest, and the rose goes back along its path
      P.neckK = 1 - M.ease.creep(se / 0.35);
      P.singK = 1 - M.steps(se / 0.25, 3);
      P.openK = 1 - M.steps((se - 0.15) / 0.3, 3);
      P.angK = M.ease.creep((se - 0.1) / 0.5);
      P.spreadK = 1 - M.ease.creep((se - 0.3) / 0.3);
      P.uK = 1 - M.ease.smooth((se - 0.45) / 0.55);
      fold = !stat && kit.fold ? kit.fold : null;

      let idx = 0;
      for (let k = 0; k < 3; k++) {
        const ring = RINGS[k];
        const tq = stat ? 0 : M.onGrid(t, ring.grid, ring.ph);
        ringT[k] = tq;
        const spread = spreadAt(k, tq, P);
        const m = roseAt(tq, P);
        const turn = stat ? restTurn[k] : lerp(turnAt(k, tq), restTurn[k], P.angK);
        m4.makeScale(spread, spread, 1).setPosition(0, 0, ring.z - 0.01);
        hoops[k].matrix.multiplyMatrices(m, m4);
        hoops[k].matrixWorldNeedsUpdate = true;
        const beat = Math.floor(tq * ring.beat * 0.6);
        const stare = (tq >= STARE[0] + 0.03 * k && tq < STARE[1] + 0.05 * k ? 1 : 0) * P.singK;
        for (let i = 0; i < ring.n; i++, idx++) {
          const f = singers[idx];
          const a = f.a0 + turn;
          const rad = ring.r * spread;
          const hoodOpen = M.steps((tq - 1.3 - 0.1 * k - f.late) / 0.3, 3) * P.openK;
          const sing = (tq >= SING + 0.1 * k + f.late ? 1 : 0) * P.singK * (1 - stare);
          // the wave: a run of open mouths travelling round the ring, a hood at a time
          const lit = ((beat * ring.wave - i) % ring.n + ring.n) % ring.n < ring.n / 3;
          const mouth = lerp(0.15, lit ? 0.6 + 0.45 * M.hash(beat, f.seed) : 0.18 + 0.12 * M.hash(beat, f.seed + 1), sing);
          const bow = lerp(0.85, stare ? -0.05 : lit ? 0.05 : 0.3, hoodOpen) - W.lift * 0.25;
          const twist = f.side * 0.38 * sing * (lit ? 0.5 : 1);
          q.setFromAxisAngle(zAxis, a - Math.PI / 2);
          q.multiply(qb.setFromAxisAngle(xAxis, bow)).multiply(qb.setFromAxisAngle(yAxis, twist));
          off.set(Math.cos(a) * rad, Math.sin(a) * rad, ring.z + mouth * 0.012);
          fig.multiplyMatrices(m, local.compose(off, q, sc.set(f.size, f.size, f.size)));
          putFigure(idx, hoodOpen, mouth, true);
        }
      }

      // the conductor: the neck point by point, each at its own time
      const live = !stat;
      for (let j = 0; j < JOINTS; j++) {
        const w = 1 - j / (JOINTS - 1);
        const ms = M.mass(w, { lag: 0.11, from: 0.45, to: 0.8 });
        const ts = live ? t - ms.lag : 0;
        const tg = live ? M.onGrid(ts, NGRID[j], NPH[j]) : 0;
        neckAt(j, tg, P, jA);
        if (ms.smooth > 0) { neckAt(j, ts, P, jB); jA.lerp(jB, ms.smooth); }
        if (live && j > 1) jA.addScaledVector(Side, 0.006 * ms.twitch * M.boil(ts, 300 + j, NGRID[j], NPH[j]) * F.s);
        joints[j].copy(jA);
        if (live) kit.keepOut(joints[j], lerp(0.045, 0.02, j / (JOINTS - 1)) * F.s);
      }
      const head = joints[JOINTS - 1];
      const m = roseAt(t, P);
      const fs = F.s;
      // the robe the neck grows out of, on the smooth layer
      fig.copy(m).multiply(m4.compose(p.set(0, -0.02, 0.24), q.identity(), sc.set(0.15, 0.15, 0.15)));
      put(robes, C, 0, 0, 0, 1, 1, 1);
      // the neck, drawn in the rose's scale so its thickness follows
      const len = head.distanceTo(joints[0]);
      neck.visible = len > 0.02;
      if (neck.visible) {
        neckGroup.scale.setScalar(fs);
        neck.setPoints(joints.map((v) => v.clone().divideScalar(fs)));
        for (let j = 1; j < JOINTS - 1; j++) {
          D.subVectors(joints[j + 1], joints[j - 1]).normalize();
          q.setFromUnitVectors(zAxis, D);
          collars.setMatrixAt(j - 1, m4.compose(joints[j], q, sc.setScalar(lerp(0.04, 0.024, j / (JOINTS - 1)) * fs)));
        }
      } else {
        // put away the same way every time, so the static form never remembers a wake
        neckGroup.scale.setScalar(1);
        neck.setPoints(REST_NECK);
        for (let j = 0; j < JOINTS - 2; j++) collars.setMatrixAt(j, zero);
      }
      collars.instanceMatrix.needsUpdate = true;
      // the head: held on the tip's grid, cocked hard to one side, staring out; no mouth
      const tH = live ? M.onGrid(t, NGRID[JOINTS - 1], NPH[JOINTS - 1]) : 0;
      const out = (live && tH >= SING ? 1 : 0) * P.neckK;
      const yawH = (0.035 * M.fixate(tH, 501) - 0.25 * head.x) * out + W.yaw * 0.6;
      const pitchH = lerp(0.85, -0.12 + 0.03 * M.fixate(tH, 502), out) - W.lift * 0.4 + W.pitch * 0.4;
      const roll = (tH < STARE[0] ? 0.42 : -0.3) * out;
      eu.set(pitchH, yawH + F.ry, roll);
      q.setFromEuler(eu);
      const hs = 0.2 * fs;
      // hung from the back of the head, so the neck goes in under the hood
      off.set(0, -0.35, -0.3).multiplyScalar(hs).applyQuaternion(q);
      fig.compose(p.copy(head).sub(off), q, sc.set(hs, hs * 1.25, hs));
      putFigure(C, out, 0.15, false, true);
      for (const mm of figMeshes) mm.instanceMatrix.needsUpdate = true;

      // sound you can see: rings leave the middle and spread past the choir, in held steps
      waves.visible = live && P.singK > 0;
      if (waves.visible) {
        const tw = M.onGrid(t, 4, 3);
        const m0 = roseAt(tw, P);
        for (let i = 0; i < WAVES; i++) {
          const age = tw - SING - 0.25 - i * 0.6;
          const k = ((age % (WAVES * 0.6)) + WAVES * 0.6) % (WAVES * 0.6) / 1.4;
          if (age < 0 || k > 1) { waves.setMatrixAt(i, zero); continue; }
          const rr = lerp(0.2, 1.3, M.ease.creep(k));
          waves.setMatrixAt(i, local.multiplyMatrices(m0, m4.compose(p.set(0, 0, 0.3 + k * 0.2), q.identity(), sc.set(rr, rr, 1 + 3 * (1 - k)))));
        }
        waves.instanceMatrix.needsUpdate = true;
      }
      roseAt(t, P);
    };

    /* ---- probes, for the motion lab and tools/motion/ ---- */
    const hp = V(), hm = new THREE.Matrix4();
    const hoodAt = (k, i) => {
      hoods.getMatrixAt(firstOf[k] + i, hm);
      hp.set(0, 0.55, 0).applyMatrix4(hm);
      return [hp.x, hp.y, hp.z, RINGS[k].size * 0.6 * F.s];
    };
    let probe = {};
    root.userData.probe = () => probe;
    const pa = V(), pb = V(), pr = V();
    root.userData.parts = [
      { name: 'rose', group: 'rose', objects: [robes], probe: () => { const m = roseAt(P.t, P); pa.set(0, 0, 0.1).applyMatrix4(m); pb.set(0, -0.55, 0).applyMatrix4(m); pr.set(0.3, 0.3, 0.1).applyMatrix4(m); return [[pa.x, pa.y, pa.z, 0.3 * F.s], [pb.x, pb.y, pb.z, 0.12 * F.s], [pr.x, pr.y, pr.z, 0.1 * F.s]]; } },
      { name: 'neck', group: 'conductor', objects: [neck, collars], probe: () => joints.map((v, j) => [v.x, v.y, v.z, neck.visible ? lerp(0.045, 0.02, j / (JOINTS - 1)) * F.s : 0]) },
      ...RINGS.map((ring, k) => ({ name: `ring${k}`, group: `ring${k}`, objects: [hoods, hoops[k]], probe: () => [0, 1, 2].map((i) => hoodAt(k, i)) })),
    ];

    /* ---- sound and contact ---- */
    const heard = { t: -1, win: [], snap: -1, prev: {}, minor: -1, settle: 0, ring: [] };
    let lastT = 0;
    const say = (name, o) => {
      if (name !== 'scrape') {
        while (heard.win.length && heard.win[0] <= lastT - 1) heard.win.shift();
        if (heard.win.length >= (name === 'snap' || name === 'thud' ? 8 : 6)) return;
        heard.win.push(lastT);
      }
      kit.cue(name, o);
    };
    const pc = V();

    return {
      root,
      update(s) {
        pose(s);
        const stat = s.phase === 'static' || s.settle >= 1;
        if (stat) { probe = { stat: true }; heard.t = -1; heard.settle = 0; heard.ring = []; return; }
        const t = s.t;
        if (t < heard.t) { heard.win = []; heard.prev = {}; heard.snap = -1; heard.minor = -1; heard.settle = 0; heard.ring = []; }
        lastT = t;
        const crossed = (x) => heard.t < x && t >= x;

        // contact: rising past the folded boards the outer ring rubs along them; inside the box the
        // robes drag on the floor of the drowned room
        if (kit.fold && F.z + 0.5 * F.s > kit.fold.z0 && F.z - 0.12 * F.s < kit.fold.z1 && s.settle === 0) {
          const gap = F.x - reachAt(t, P) - kit.fold.x1;
          const press = clamp01(1 - gap / 0.05) * 0.4 + (t > 0.62 && t < 0.78 ? 0.45 : 0);
          if (press > 0.03) {
            kit.touch(pc.set(kit.fold.x1, F.y, F.z), press);
            if (heard.t >= 0) say('scrape', { p: pc, strength: 0.1 + 0.2 * press, bulk: 0.6 });
          }
        }
        if (kit.interior && F.z < -0.3) kit.interior.touch(pc.set(F.x, F.y - 0.28 * F.s, F.z), 0.4, 0.1 * F.s);

        if (heard.t >= 0) {
          const c = { x: F.x, y: F.y, z: F.z };
          if (crossed(RISE0)) say('wet', { p: c, strength: 0.35, bulk: 0.8 });
          if (crossed(RISE1)) say('thud', { p: c, strength: 0.4, bulk: 0.9 });
          // the lock: every click is heard, heavier for the outer ring
          // on the frame the ring's pose takes the click
          CLICKS.forEach((cl, k) => cl.forEach(([at]) => { const a1 = M.snap(ringT[k], at, 0.05, 3), a0 = heard.ring[k] === undefined ? a1 : M.snap(heard.ring[k], at, 0.05, 3); if (a1 > a0 + 0.3) { heard.snap = t; say('snap', { p: { x: F.x + RINGS[k].r * F.s * (k === 1 ? -1 : 1), y: F.y, z: F.z }, strength: 0.45 + 0.1 * (2 - k), bulk: 0.7 - 0.2 * k }); } }));
          // the rings spreading and the hoods parting: once per ring, on its first step
          for (let k = 0; k < 3; k++) {
            if (crossed(0.85 + 0.12 * k + 1 / 60)) say('creak', { p: c, strength: 0.25, bulk: 0.6 - 0.15 * k });
            if (crossed(1.3 + 0.1 * k)) say('tick', { p: { x: F.x, y: F.y + RINGS[k].r * F.s, z: F.z }, strength: 0.3, bulk: 0.15 });
          }
          const head = joints[JOINTS - 1];
          if (crossed(SING + 0.02)) say('creak', { p: head, strength: 0.45, bulk: 0.35 });
          if (crossed(STARE[0] + 0.02)) say('snap', { p: head, strength: 0.9, bulk: 0.35 });
          if (crossed(STARE[1])) say('tick', { p: head, strength: 0.3, bulk: 0.2 });
          // anything else that jumps: the head's glances and the yanks on the neck, the rings' steps
          const jump = (key, q2, thr, bulk) => {
            const o = heard.prev[key];
            heard.prev[key] = q2.slice();
            if (!o || q2[3] === 0) return;
            const d = Math.hypot(q2[0] - o[0], q2[1] - o[1], q2[2] - o[2]);
            if (d > thr && t - heard.snap > 0.08) { heard.snap = t; say('snap', { p: { x: q2[0], y: q2[1], z: q2[2] }, strength: Math.min(1, 0.25 + d * 4), bulk }); }
            else if (d > thr * 0.5 && t - heard.minor > 0.35 && heard.win.length < 4) { heard.minor = t; say('tick', { p: { x: q2[0], y: q2[1], z: q2[2] }, strength: 0.2, bulk: bulk * 0.5 }); }
          };
          jump('head', [head.x, head.y, head.z, neck.visible && t > RISE1 + 0.1 ? 1 : 0], 0.06, 0.3);
          // (not while the rose climbs: those steps are the rise, already heard as the wet and the thud)
          for (let k = 0; k < 3; k++) { const q = hoodAt(k, 0); if (t < RISE1 + 0.1) { heard.prev[`r${k}`] = q.slice(); continue; } jump(`r${k}`, q, 0.07, 0.6 - 0.15 * k); }
          // the settle: the neck draws back in, then the rose is home
          if (s.settle > 0 && heard.settle === 0) say('creak', { p: head, strength: 0.4, bulk: 0.4 });
          if (s.settle >= 0.98 && heard.settle < 0.98) say('thud', { p: c, strength: 0.3, bulk: 0.8 });
        }
        heard.settle = s.settle;
        heard.ring = ringT.slice();
        heard.t = t;
        probe = { u: +(riseU(t) * P.uK).toFixed(3), x: +F.x.toFixed(3), z: +F.z.toFixed(3), s: +F.s.toFixed(3), ring: ringT.map((v) => +v.toFixed(3)) };
      },
      look(s) {
        const pt = s.pointer;
        const g = aim.update(Math.max(-0.6, Math.min(0.6, Math.atan2(pt.x - F.x, 1.2))), Math.max(-0.4, Math.min(0.4, Math.atan2(pt.y - F.y, 1.2))), s);
        W.yaw = g.yaw; W.pitch = g.pitch; W.lift = 0.45 * s.wake;
        pose({ phase: 'static', settle: 1, t: 0, dt: 0 });
        W.yaw = W.pitch = W.lift = 0;
      },
    };
  },
};
