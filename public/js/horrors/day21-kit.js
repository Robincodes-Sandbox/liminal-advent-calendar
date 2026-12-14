/* Day 21: the choir. A rose window of small red hoods rises out of the drowned dark, three rings of
 * them round a conductor in the middle, every hood facing out with its tip pointing away from the
 * centre. The rings turn against each other like the wheels of a lock and click round a notch at a
 * time. The hoods part, featureless dark faces show, and round mouths open on an amber glow and sing
 * in a wave that runs round each ring, while rings of sound spread from the middle. The conductor's
 * neck gathers out of the middle, too long, jointed in too many places. The last clicks line the rings
 * up, every mouth shuts and the whole choir stops dead; then the neck lurches out, its hood falls open
 * on one slit eye that finds you, and every face in the choir turns to stare where it stares.
 * Static form: the rose shrunk back into the cavity, every hood drawn shut and bowed, the conductor's
 * head bowed in the middle with its eye shut.
 *
 * Motion (docs/MOTION.md): smooth designed curves. The rose rises at an even speed and heaves; each
 * ring winds at its own rate and the clicks of the lock are its accents; the neck gathers in one
 * jo-ha-kyu and lurches; the eye saccades. One dead stop, when they all stop, on a frozen clock that
 * drives everything. The neck's thick end runs late behind its head. */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeEye } from './eye.js';

const PRESENT = 4.4;
const RINGS = [
  { n: 12, r: 0.66, size: 0.135, z: 0.0, spin: 0.3, wave: 1, seed: 40 },
  { n: 9, r: 0.44, size: 0.12, z: 0.09, spin: -0.42, wave: -1, seed: 41 },
  { n: 6, r: 0.24, size: 0.105, z: 0.17, spin: 0.55, wave: 1, seed: 42 },
];
// the rings wind like the wheels of a lock, one at a time: each surges round in turn and clicks a notch
// on as it ends (a notch is half the spacing of that ring's hoods). [start of surge, how far, click]
const SURGE = 0.4;
// each ring follows the rose out of the dark a little after the one inside it, like a lens drawn out
const LAG = [0.3, 0.2, 0.1];
const SURGES = [
  [[2.2, 0.35, 1], [3.1, 0.22, 1]],
  [[1.9, 0.45, 1], [2.8, 0.3, 1], [3.7, 0.25, 0]],
  [[1.6, 0.6, 1], [2.5, 0.5, 1], [3.4, 0.35, 1]],
];
const WAVES = 6;
const JOINTS = 6;
const RISE0 = 0.45, RISE1 = 0.9, SING = 1.75;
const STOP = 2.95, STOP_FOR = 0.45;   // they all stop: a dead stop of 27 frames, then it stares

export default {
  name: 'The choir',
  presentFor: PRESENT,
  replayFrom: 0.35,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, motion: M } = kit;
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

    // every singer, in ring order, then the conductor. Each ring's figures are alike, so a ring turned by
    // a whole hood spacing is the same picture: the static form does not care which notch it rests on
    const singers = [];
    RINGS.forEach((ring, k) => {
      for (let i = 0; i < ring.n; i++) singers.push({ k, i, a0: (i / ring.n) * Math.PI * 2 + k * 0.4, size: ring.size, late: M.hash(i, 70 + k) * 0.2, side: i % 2 ? 1 : -1, seed: 100 + k * 20 + i });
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

    // the conductor's one eye, set in the dark of its hood
    const EYE_R = 0.2;   // in the figure's units
    const theEye = makeEye(kit, { radius: EYE_R, pupil: 'slit', seed: 21, membrane: false, palette: { skin: PALETTE.ink } });
    root.add(theEye.group);

    // rings of sound spreading out from the middle
    const waves = kit.instanced(new THREE.TorusGeometry(1, 0.0055, 6, 96), waveMat, WAVES);
    waves.frustumCulled = false;
    root.add(waves);

    const q = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), qL = new THREE.Quaternion(), qH = new THREE.Quaternion();
    const sc = V(), p = V(), off = V(), dv = V();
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
      return faceIn;
    };

    /* ---- the clocks: everything a pure function of time, settle and the pointer ---- */

    // the choir's own clock: it runs with time, stops dead when they all stop, and runs on after
    const FZ = M.freeze([[STOP, STOP_FOR, 0]]);
    // the rose's path out of the box: u 0 inside (the static place) to 1 out in front
    // it eases forward inside the box, then comes out in one push
    const riseU = (tt) => 0.06 * M.ease.smooth(tt / (RISE0 + 0.2)) + 0.94 * M.ease.smooth((tt - RISE0) / (RISE1 - RISE0));
    // each ring spreads open as it comes clear, one after another from the middle out
    const spreadLive = (k, tt) => lerp(0.75, 1, M.ease.lunge((tt - RISE1 - LAG[k] + 0.02) / 0.4));
    const notch = RINGS.map((ring) => Math.PI / ring.n);
    const spacing = RINGS.map((ring) => (2 * Math.PI) / ring.n);
    // a ring's turn: a slow creep and a sway, its surges, and a click a notch on at the end of each,
    // cut in one frame
    const turnAt = (k, tt) => {
      const dir = Math.sign(RINGS[k].spin);
      let a = dir * 0.06 * Math.max(0, tt - 0.9) + 0.05 * (M.heave(tt, RINGS[k].seed, 2.2) - 0.5);
      for (const [at, far, click] of SURGES[k]) {
        a += dir * far * M.ease.smooth((tt - at) / SURGE);
        if (click) a += dir * notch[k] * M.snap(tt, at + SURGE + 0.02, 1 / 60, 1);
      }
      return a;
    };
    const CLICKS = SURGES.map((ss) => ss.filter((x) => x[2]).map((x) => x[0] + SURGE + 0.02));
    // where each ring comes to rest: the nearest whole hood spacing to where it was as the show ended
    const restTurn = RINGS.map((ring, k) => Math.round(turnAt(k, FZ(PRESENT + 0.5)) / spacing[k]) * spacing[k]);

    // how far the neck is out: it gathers slowly from the middle and is there at once as they stop
    // (the one jo-ha-kyu), then lurches out as it stares
    const EXT = M.track([[SING, 0], [STOP, 0.65, 'jhk'], [STOP + 0.034, 1.1, 'snap'], [3.6, 1.02, 'creep'], [PRESENT, 0.96, 'creep']]);
    // the choir's stare: every face turns where the conductor looks, each a little late
    const STARE = M.track([[STOP, 0], [STOP + 0.4, 1, 'lunge'], [FZ(PRESENT) + 0.3, 1]]);

    const W = { yaw: 0, pitch: 0, lift: 0, open: 0, eyeY: 0, eyeP: 0 };   // woken by the pointer
    const aim = kit.follow({ hold: 0.5, cut: 0.7, rate: 0.9 });
    const F = { x: 0, y: 0, z: 0, s: 1, rx: 0, ry: 0 };
    const Fm = new THREE.Matrix4(), RM = new THREE.Matrix4();
    let fold = null;   // the folded boards this frame, while live
    const reachAt = (tt, P) => (RINGS[0].r * lerp(0.75, spreadLive(0, tt), P.spreadK) + RINGS[0].size * 1.45) * F.s;

    const composeF = () => {
      eu.set(F.rx, F.ry, 0);
      qc.setFromEuler(eu);
      return Fm.compose(p.set(F.x, F.y, F.z), qc, sc.set(F.s, F.s, F.s));
    };
    // never into the folded boards: where the rose is level with them, the outer ring's widest reach
    // stays right of them (and never into the right-hand wall)
    // (eased in just before it is level with them and out after, so it never jumps)
    const clampF = (tt, P) => {
      if (!fold) return;
      const w = Math.min(M.ease.smooth((F.z + 0.5 * F.s - fold.z0 + 0.03) / 0.1), M.ease.smooth((fold.z1 - F.z + 0.12 * F.s + 0.03) / 0.1));
      if (w <= 0) return;
      const reach = reachAt(tt, P);
      F.x = lerp(F.x, Math.min(Math.max(F.x, fold.x1 + reach + 0.004), 0.49 - reach), w);
    };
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
      F.z += 0.03 * drift - 0.2 * (1 - M.ease.smooth(tt / RISE0)) * P.uK;   // deeper while the boards are still folding
      F.rx = lerp(0, -0.1, u) + 0.05 * (hv - 0.5) * P.uK;
      F.ry = lerp(0, 0.18, u) + 0.06 * (M.heave(tt, 22, 3.4) - 0.5) * P.uK;
      clampF(tt, P);
      return composeF();
    };

    // the rose's frame at tt, blended towards the held form on a replay
    let fsNow = 0;
    const frameAt = (tt, P) => {
      roseAt(tt, P);
      if (fsNow > 0) { for (const key in F) F[key] = lerp(F[key], H.F[key], fsNow); clampF(tt, P); composeF(); }
      return Fm;
    };
    const D = V(), Up = V(), Side = V(), base = V();
    // one point of the neck at time tt, in door space (j 0 the root at the rose's centre, JOINTS-1 the head)
    const neckAt = (j, tt, P, out) => {
      base.set(0, 0, 0.27).applyMatrix4(roseAt(tt, P));
      const ext = (tt < SING ? 0 : EXT(tt)) * P.neckK + W.lift * 0.3;
      const L = 0.62 * ext * F.s;
      // the head leads where it sways; the root barely follows
      const f = j / (JOINTS - 1), led = Math.pow(f, 1.5);
      const yaw = 0.16 + (0.34 * (M.heave(tt, 211, 1.7) - 0.5) * led + 0.16 * (M.heave(tt, 215, 2.9) - 0.5)) * P.neckK + W.yaw;
      const pitch = 0.42 + 0.2 * (M.heave(tt, 233, 2.3) - 0.5) * led * P.neckK + W.pitch;
      D.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      Side.crossVectors(D, yAxis).normalize();
      Up.crossVectors(Side, D).normalize();
      out.copy(base).addScaledVector(D, L * f);
      // an S that rises then hooks over towards the viewer, and a kink at every joint
      out.addScaledVector(Up, L * 0.32 * Math.sin(Math.PI * f) * (1 - 0.6 * f));
      if (j > 0 && j < JOINTS - 1) out.addScaledVector(Side, L * 0.06 * (j % 2 ? 1 : -1));
      return out;
    };

    // It watches you as it sings (s.pointerNow): the eye fixes where the pointer is, holds, and re-aims in
    // a three-frame cut when the pointer has moved far enough and the hold is up; without a pointer it
    // looks straight out at you. The choir's faces read the same aim a little late each.
    const pAim = { y0: 0, p0: 0, y1: 0, p1: 0, at: -1e9, hold: 0, t: -1e9, n: 0 };
    const pAimAt = (t) => { const k = Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3); return [lerp(pAim.y0, pAim.y1, k), lerp(pAim.p0, pAim.p1, k)]; };
    const toward = (pt, from) => [
      Math.max(-0.6, Math.min(0.6, Math.atan2(pt.x - from.x, 0.9))),
      Math.max(-0.45, Math.min(0.45, Math.atan2(pt.y - from.y, 0.9))),
    ];
    function pointerAim(s, t, from) {
      if (t < pAim.t || s.phase === 'static') { pAim.y0 = pAim.p0 = pAim.y1 = pAim.p1 = 0; pAim.at = -1e9; }
      pAim.t = t;
      const [wy, wp] = s.pointerNow ? toward(s.pointerNow, from) : [0, 0];
      const far = Math.abs(wy - pAim.y1) + Math.abs(wp - pAim.p1);
      const stopped = t >= STOP && t < STOP + STOP_FOR;
      if (!stopped && far > 0.05 && (t - pAim.at > pAim.hold || (!s.pointerNow && far > 0.2))) {
        [pAim.y0, pAim.p0] = pAimAt(t);
        pAim.y1 = wy; pAim.p1 = wp; pAim.at = t; pAim.n++;
        pAim.hold = 0.28 + 0.3 * M.hash(pAim.n, 47);
      }
      return pAimAt(t);
    }

    // per-frame state, shared by update and look
    const P = { uK: 1, spreadK: 1, openK: 1, singK: 1, neckK: 1, angK: 0, stat: false, t: 0 };
    const joints = Array.from({ length: JOINTS }, () => V());
    const jA = V(), jB = V();
    // the values each figure is posed from, and the head's, so a replay can blend them from the form on screen
    const X = {
      F: { ...F }, turn: [0, 0, 0], spread: [0, 0, 0],
      open: new Float32Array(N), mouth: new Float32Array(N), bow: new Float32Array(N), twist: new Float32Array(N),
      lookY: new Float32Array(N), lookP: new Float32Array(N),
      head: { pitch: 0, yaw: 0, roll: 0, out: 0, eyeY: 0, eyeP: 0, lids: 0, pupil: 0.3 },
    };
    const H = {
      F: { ...F }, turn: [0, 0, 0], spread: [0, 0, 0],
      open: new Float32Array(N), mouth: new Float32Array(N), bow: new Float32Array(N), twist: new Float32Array(N),
      head: { ...X.head }, joints: joints.map(() => V()), neck: false,
    };
    let held = false;
    const hold = () => {
      Object.assign(H.F, X.F);
      for (let k = 0; k < 3; k++) { H.turn[k] = X.turn[k]; H.spread[k] = X.spread[k]; }
      H.open.set(X.open); H.mouth.set(X.mouth); H.bow.set(X.bow); H.twist.set(X.twist);
      Object.assign(H.head, X.head);
      joints.forEach((v, j) => H.joints[j].copy(v));
      H.neck = X.neck;
      held = true;
    };
    const eyeAt = V();
    let lastAim = [0, 0];

    const RMk = RINGS.map(() => new THREE.Matrix4());
    const pose = (s) => {
      const stat = s.phase === 'static' || s.settle >= 1;
      const t = stat ? 0 : s.t;
      const tf = stat ? 0 : FZ(t);
      const se = stat ? 1 : s.settle;
      const fs = stat || !held ? 0 : (s.fromStatic || 0);   // a replay: 1 at the click, falling to 0
      P.stat = stat; P.t = tf;
      // the settle, in order: the neck goes back in, the mouths shut, the hoods close, the rings close
      // up and turn to rest, and the rose goes back along its path
      P.neckK = 1 - M.ease.creep(se / 0.35);
      P.singK = 1 - M.ease.smooth(se / 0.25);
      P.openK = 1 - M.ease.smooth((se - 0.15) / 0.3);
      P.angK = M.ease.creep((se - 0.1) / 0.5);
      P.spreadK = 1 - M.ease.creep((se - 0.3) / 0.3);
      P.uK = 1 - M.ease.smooth((se - 0.45) / 0.55);
      fold = !stat && kit.fold ? kit.fold : null;
      fsNow = fs;
      // each ring's frame, a little behind the rose's; then the rose's own, where the neck is rooted
      for (let k = 0; k < 3; k++) RMk[k].copy(frameAt(stat ? 0 : tf - LAG[k], P));
      frameAt(tf, P);

      // the conductor's neck, point by point, the thick end late (on the frozen clock, so it stops too)
      for (let j = 0; j < JOINTS; j++) {
        const w = 1 - j / (JOINTS - 1);
        const ts = stat ? 0 : tf - 0.16 * w;
        neckAt(j, ts, P, jA);
        if (fs > 0) jA.lerp(H.joints[j], fs);
        joints[j].copy(jA);
        if (!stat) kit.keepOut(joints[j], lerp(0.045, 0.02, j / (JOINTS - 1)) * F.s);
      }

      // the rose
      frameAt(tf, P);
      Object.assign(X.F, F);
      RM.copy(Fm);
      const live = !stat;

      // where it looks: the pointer while it performs, held and re-aimed in cuts
      const head = joints[JOINTS - 1];
      const gaze = live ? pointerAim(s, t, head) : [0, 0];
      lastAim = gaze;
      const stareAt = (lag) => (live ? STARE(tf - lag) * P.singK : 0);

      let idx = 0;
      for (let k = 0; k < 3; k++) {
        const ring = RINGS[k];
        let spread = lerp(0.75, spreadLive(k, tf), P.spreadK);
        let turn = stat ? restTurn[k] : lerp(turnAt(k, tf), restTurn[k], P.angK);
        if (fs > 0) {
          // any whole hood spacing is the same picture, so blend from the nearest one
          const h = H.turn[k] + spacing[k] * Math.round((turn - H.turn[k]) / spacing[k]);
          turn = lerp(turn, h, fs); spread = lerp(spread, H.spread[k], fs);
        }
        X.turn[k] = turn; X.spread[k] = spread;
        m4.makeScale(spread, spread, 1).setPosition(0, 0, ring.z - 0.01);
        hoops[k].matrix.multiplyMatrices(RMk[k], m4);
        hoops[k].matrixWorldNeedsUpdate = true;
        // the stop: every mouth shut at once, then the faces turn
        const stopped = live && tf >= STOP ? 1 : 0;
        for (let i = 0; i < ring.n; i++, idx++) {
          const f = singers[idx];
          const a = f.a0 + turn;
          const rad = ring.r * spread;
          let open = live ? M.ease.lunge((tf - 1.3 - 0.1 * k - f.late) / 0.28) * P.openK : 0;
          const sing = live ? M.ease.smooth((tf - SING - 0.1 * k - f.late) / 0.22) * P.singK * (1 - stopped) : 0;
          // the wave: two crests of open mouths travelling round each ring, the rings against each other
          const w = Math.max(0, Math.sin(2 * (f.a0 - k * 0.4) - ring.wave * 2 * Math.PI * tf / 0.95)) ** 2;
          let mouth = lerp(0.15, 0.22 + 0.8 * w, sing);
          const st = stareAt(0.12 * f.late / 0.2 + 0.03 * k);
          let bow = lerp(0.85, lerp(0.3 - 0.25 * w * sing, -0.05, st), open) - W.lift * 0.25;
          let twist = f.side * 0.32 * sing * (1 - 0.5 * w);
          if (fs > 0) {
            open = lerp(open, H.open[idx], fs); mouth = lerp(mouth, H.mouth[idx], fs);
            bow = lerp(bow, H.bow[idx], fs); twist = lerp(twist, H.twist[idx], fs);
          }
          X.open[idx] = open; X.mouth[idx] = mouth; X.bow[idx] = bow; X.twist[idx] = twist;
          // the stare: each face turned towards where the conductor looks, read a little late
          if (st > 0) {
            const [ly, lp] = pAimAt(t - 0.05 - 0.15 * f.late);
            eu.set(-lp * 0.8 * st, ly * 0.8 * st, 0);
            qL.setFromEuler(eu);
          } else qL.identity();
          q.copy(qL).multiply(qb.setFromAxisAngle(zAxis, a - Math.PI / 2));
          q.multiply(qb.setFromAxisAngle(xAxis, bow)).multiply(qb.setFromAxisAngle(yAxis, twist));
          off.set(Math.cos(a) * rad, Math.sin(a) * rad, ring.z + mouth * 0.012);
          fig.multiplyMatrices(RMk[k], local.compose(off, q, sc.set(f.size, f.size, f.size)));
          putFigure(idx, open, mouth, true);
        }
      }

      const fsc = F.s;
      // the robe the neck grows out of
      fig.copy(RM).multiply(m4.compose(p.set(0, -0.02, 0.24), q.identity(), sc.set(0.15, 0.15, 0.15)));
      put(robes, C, 0, 0, 0, 1, 1, 1);
      // the neck, drawn in the rose's scale so its thickness follows
      // there only while it is out (it is folded away in the robe while the rose comes out)
      neck.visible = (live && (tf < SING ? 0 : EXT(tf)) * P.neckK > 0.01) || W.lift > 0.01 || (fs > 0.01 && H.neck);
      X.neck = neck.visible;
      if (neck.visible) {
        neckGroup.scale.setScalar(fsc);
        neck.setPoints(joints.map((v) => v.clone().divideScalar(fsc)));
        for (let j = 1; j < JOINTS - 1; j++) {
          D.subVectors(joints[j + 1], joints[j - 1]).normalize();
          q.setFromUnitVectors(zAxis, D);
          collars.setMatrixAt(j - 1, m4.compose(joints[j], q, sc.setScalar(lerp(0.04, 0.024, j / (JOINTS - 1)) * fsc)));
        }
      } else {
        // put away the same way every time, so the static form never remembers a wake
        neckGroup.scale.setScalar(1);
        neck.setPoints(REST_NECK);
        for (let j = 0; j < JOINTS - 2; j++) collars.setMatrixAt(j, zero);
      }
      collars.instanceMatrix.needsUpdate = true;

      // the head: cocked hard to one side, its hood opening as the neck comes out; it rights itself
      // as it lurches and stares; the eye does the looking
      const HD = X.head;
      const out = live ? M.ease.smooth((tf - SING) / 0.4) * P.neckK : 0;
      const lurch = live ? M.snap(tf, STOP, 0.034, 2) * P.neckK : 0;
      HD.out = Math.max(out * lerp(0.55, 1, lurch), W.open);
      HD.yaw = 0.03 * (M.heave(tf, 501, 1.3) - 0.5) * out - 0.25 * head.x * out + W.yaw * 0.6 + 0.25 * gaze[0] * lurch;
      HD.pitch = lerp(0.85, -0.12 + 0.03 * (M.heave(tf, 502, 1.9) - 0.5), out) - W.lift * 0.4 + W.pitch * 0.4 - 0.2 * gaze[1] * lurch;
      HD.roll = lerp(0.42, -0.22, lurch) * out;
      // the eye: shut while it hides, open a slit as the hood parts, wide as it stares
      const eyeOpen = live ? clamp01(out * 0.35 + 0.55 * lurch) : 0;
      HD.lids = Math.max(eyeOpen, W.open * 0.9);
      HD.pupil = live ? lerp(0.3, 0.08, lurch) : 0.3 - 0.15 * W.open;
      if (fs > 0) for (const key of ['out', 'yaw', 'pitch', 'roll', 'lids', 'pupil']) HD[key] = lerp(HD[key], H.head[key], fs);
      eu.set(HD.pitch, HD.yaw + F.ry, HD.roll);
      qH.setFromEuler(eu);
      const hs = 0.2 * fsc;
      // hung from the back of the head, so the neck goes in under the hood
      off.set(0, -0.35, -0.3).multiplyScalar(hs).applyQuaternion(qH);
      fig.compose(p.copy(head).sub(off), qH, sc.set(hs, hs * 1.25, hs));
      const faceIn = putFigure(C, HD.out, 0.15, false, true);
      for (const mm of figMeshes) mm.instanceMatrix.needsUpdate = true;
      // the eye in the face, turned in the head's frame towards where it looks
      eyeAt.set(0, 0.62, 0.2 + faceIn).applyMatrix4(fig);
      theEye.group.position.copy(eyeAt);
      theEye.group.quaternion.copy(qH);
      theEye.group.scale.setScalar(hs);
      let ey, ep;
      if (live) {
        const gy = gaze[0] + 0.012 * M.fixate(tf, 521), gp = gaze[1] + 0.009 * M.fixate(tf, 524);
        dv.set(Math.sin(gy) * Math.cos(gp), Math.sin(gp), Math.cos(gy) * Math.cos(gp)).applyQuaternion(qb.copy(qH).invert());
        ey = Math.atan2(dv.x, dv.z); ep = Math.atan2(dv.y, Math.hypot(dv.x, dv.z));
      } else { ey = W.eyeY; ep = W.eyeP; }
      if (fs > 0) { ey = lerp(ey, H.head.eyeY, fs); ep = lerp(ep, H.head.eyeP, fs); }
      HD.eyeY = Math.max(-0.6, Math.min(0.6, ey)); HD.eyeP = Math.max(-0.45, Math.min(0.45, ep));
      theEye.setGaze(HD.eyeY, HD.eyeP);
      theEye.setLids(HD.lids);
      theEye.setPupil(HD.pupil);

      // sound you can see: rings leave the middle and spread past the choir
      waves.visible = live && P.singK > 0 && tf > SING;
      if (waves.visible) {
        for (let i = 0; i < WAVES; i++) {
          const age = tf - SING - 0.1 - i * 0.6;
          const k = ((age % (WAVES * 0.6)) + WAVES * 0.6) % (WAVES * 0.6) / 1.4;
          // no new ring once they have stopped
          if (age < 0 || k > 1 || tf - k * 1.4 > STOP) { waves.setMatrixAt(i, zero); continue; }
          const rr = lerp(0.2, 1.3, M.ease.creep(k)) * P.singK;
          waves.setMatrixAt(i, local.multiplyMatrices(RM, m4.compose(p.set(0, 0, 0.3 + k * 0.2), q.identity(), sc.set(rr, rr, 1 + 3 * (1 - k)))));
        }
        waves.instanceMatrix.needsUpdate = true;
      }
      if (stat) hold();
    };

    /* ---- probes, for the motion lab and tools/motion/ ---- */
    const hp = V(), hm = new THREE.Matrix4();
    const hoodAt = (k, i) => {
      hoods.getMatrixAt(firstOf[k] + i, hm);
      hp.set(0, 0.55, 0).applyMatrix4(hm);
      return [hp.x, hp.y, hp.z, RINGS[k].size * 0.6 * X.F.s];
    };
    let probe = {};
    root.userData.probe = () => probe;
    const pa = V(), pb = V(), pr = V();
    root.userData.parts = [
      { name: 'rose', group: 'rose', objects: [robes], probe: () => { const s = X.F.s; pa.set(0, 0, 0.1).applyMatrix4(RM); pb.set(0, -0.55, 0).applyMatrix4(RM); pr.set(0.3, 0.3, 0.1).applyMatrix4(RM); return [[pa.x, pa.y, pa.z, 0.3 * s], [pb.x, pb.y, pb.z, 0.12 * s], [pr.x, pr.y, pr.z, 0.1 * s]]; } },
      { name: 'neck', group: 'conductor', objects: [neck, collars], probe: () => joints.map((v, j) => [v.x, v.y, v.z, neck.visible ? lerp(0.045, 0.02, j / (JOINTS - 1)) * X.F.s : 0]) },
      ...RINGS.map((ring, k) => ({ name: `ring${k}`, group: `ring${k}`, objects: [hoods, hoops[k]], probe: () => [0, 1, 2].map((i) => hoodAt(k, i)) })),
      ...theEye.parts(root, 'eye').map((pt) => ({ ...pt, probe: () => { const r = pt.probe(); return X.head.out > 0.05 || X.head.lids > 0.02 ? r : r.map((v) => [v[0], v[1], v[2], 0]); } })),
    ];

    /* ---- sound and contact ---- */
    // at most seven cues a second, the scrape aside
    const heard = { t: -1, win: [], prev: {}, settle: 0, ring: [], aimN: 0, minor: -1 };
    let lastT = 0;
    const say = (name, o) => {
      if (name !== 'scrape') {
        while (heard.win.length && heard.win[0] <= lastT - 1) heard.win.shift();
        if (heard.win.length >= 7) return;
        heard.win.push(lastT);
      }
      kit.cue(name, o);
    };
    const pc = V();
    const woke = { open: 0, n: 0 };

    return {
      root,
      update(s) {
        pose(s);
        const stat = s.phase === 'static' || s.settle >= 1;
        if (stat) { probe = { stat: true }; heard.t = -1; heard.settle = 0; heard.ring = []; return; }
        const t = s.t, tf = FZ(t);
        if (t < heard.t) { heard.win = []; heard.prev = {}; heard.settle = 0; heard.ring = []; heard.minor = -1; }
        lastT = t;
        const crossed = (x) => heard.t >= 0 && FZ(heard.t) < x && tf >= x;

        // contact: rising past the folded boards the outer ring rubs along them; inside the box the
        // robes drag on the floor of the drowned room
        if (kit.fold && F.z + 0.5 * F.s > kit.fold.z0 && F.z - 0.12 * F.s < kit.fold.z1 && s.settle === 0) {
          const gap = F.x - reachAt(tf, P) - kit.fold.x1;
          const press = clamp01(1 - gap / 0.05) * 0.4 + (t > 0.62 && t < 0.78 ? 0.45 : 0);
          if (press > 0.03) {
            kit.touch(pc.set(kit.fold.x1, F.y, F.z), press);
            if (heard.t >= 0) say('scrape', { p: pc, strength: 0.1 + 0.2 * press, bulk: 0.6, id: 'rose' });
          }
        }
        if (kit.interior && F.z < -0.3) kit.interior.touch(pc.set(F.x, F.y - 0.28 * F.s, F.z), 0.4, 0.1 * F.s);

        const head = joints[JOINTS - 1];
        if (heard.t >= 0 && s.dt > 0) {
          const c = { x: F.x, y: F.y, z: F.z };
          if (crossed(RISE0)) say('wet', { p: c, strength: 0.35, bulk: 0.8 });
          if (crossed(0.72)) say('thud', { p: c, strength: 0.4, bulk: 0.9 });
          if (crossed(RISE1 + 0.1)) say('creak', { p: c, strength: 0.25, bulk: 0.6 });
          for (let k = 0; k < 3; k++) if (crossed(1.3 + 0.1 * k)) say('tick', { p: { x: F.x, y: F.y + RINGS[k].r * F.s, z: F.z }, strength: 0.3, bulk: 0.15 });
          // the lock: every click is heard on the frame the ring takes it, heavier for the outer ring;
          // quieter before they sing, so the choir's voice comes with the mouths
          CLICKS.forEach((cl, k) => cl.forEach((at) => {
            if (crossed(at)) say('snap', { p: { x: F.x + RINGS[k].r * F.s * (k === 1 ? -1 : 1), y: F.y, z: F.z }, strength: (at < SING ? 0.38 : 0.5) + 0.05 * (2 - k), bulk: 0.7 - 0.2 * k });
          }));
          // the mouths open and the choir sings; the neck starts to gather
          if (crossed(SING + 0.05)) { say('thud', { p: c, strength: 0.6, bulk: 0.5 }); say('wet', { p: c, strength: 0.4, bulk: 0.3 }); }
          if (crossed(2.2)) say('creak', { p: head, strength: 0.35, bulk: 0.35 });
          // they all stop: every mouth shut at once; then the lurch and the eye
          if (crossed(STOP) && heard.t < STOP) say('snap', { p: c, strength: 0.6, bulk: 0.5 });
          if (heard.t < STOP + STOP_FOR && t >= STOP + STOP_FOR) { say('snap', { p: head, strength: 1, bulk: 0.4 }); say('wet', { p: head, strength: 0.45, bulk: 0.1 }); }
          // the eye's cuts to the pointer
          if (pAim.n !== heard.aimN && t - heard.minor > 0.25) { heard.minor = t; say('tick', { p: head, strength: 0.2, bulk: 0.05 }); }
          // the settle: the neck draws back in, then the rose is home
          if (s.settle > 0 && heard.settle === 0) say('creak', { p: head, strength: 0.4, bulk: 0.4 });
          if (s.settle >= 0.98 && heard.settle < 0.98) say('thud', { p: c, strength: 0.3, bulk: 0.8 });
        }
        heard.aimN = pAim.n;
        heard.settle = s.settle;
        heard.t = t;
        probe = { u: +(riseU(tf) * P.uK).toFixed(3), x: +F.x.toFixed(3), z: +F.z.toFixed(3), s: +F.s.toFixed(3), tf: +tf.toFixed(3), aim: lastAim.map((v) => +v.toFixed(3)) };
      },
      look(s) {
        // woken: the heads lift, the conductor's hood parts a crack and its eye finds the pointer
        const pt = s.pointer;
        const g = aim.update(Math.max(-0.6, Math.min(0.6, Math.atan2(pt.x - F.x, 1.2))), Math.max(-0.4, Math.min(0.4, Math.atan2(pt.y - F.y, 1.2))), s);
        W.yaw = g.yaw * 0.5; W.pitch = g.pitch * 0.5; W.lift = 0.45 * s.wake;
        W.open = 0.45 * M.ease.smooth((s.wake - 0.2) / 0.6);
        W.eyeY = g.yaw * 1.4; W.eyeP = g.pitch * 1.4;
        pose({ phase: 'static', settle: 1, t: 0, dt: 0 });
        // the eye opening is heard once each waking, a wet click and the choir's voice under it
        if (W.open > 0.2 && woke.open <= 0.2) { const c = theEye.group.position; (s.cue || kit.cue)('wet', { p: c, strength: 0.55, bulk: 0.2 }); (s.cue || kit.cue)('snap', { p: c, strength: 0.5, bulk: 0.3 }); }
        woke.open = W.open;
        W.yaw = W.pitch = W.lift = W.open = W.eyeY = W.eyeP = 0;
      },
    };
  },
};
