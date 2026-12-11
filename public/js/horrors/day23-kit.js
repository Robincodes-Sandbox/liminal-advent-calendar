/* Day 23: the lure. A dark fish lies curled on the boards at the back of the room, a dead lure hanging
 * in front of its face. The lure lights first, in one cut, and its stalk lifts; the eyes are already
 * open. The lure goes ahead and the fish follows under it, edging along the floor, then out of the dark
 * in one rush past the folded boards, brushing them, and it stops dead in front of the door with the
 * lure hanging in front of you. The lure turns after the pointer in stepped cuts and twitches like bait
 * while the jaw gathers open. Everything stops, the light goes out, and the fish strikes out of the dark
 * with its jaw wide, snaps it shut on nothing and backs off, still watching.
 * Static form: the fish curled on the floor at the back, jaw shut, eyes almost closed, the lure stalk
 * drooping in front of its face with a faint ember in the lure.
 *
 * Motion (docs/MOTION.md): the body follows its head along one path, a train of kicks running down it
 * from head to tail (each a lunge and a glide), so the tail is late; the lure leads its stalk, so the
 * stalk's root is late; the fins flutter on their own stepped clocks; the jaw gathers in one jo-ha-kyu
 * and snaps; one dead stop on a frozen clock that drives everything. */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uniform, color, float } from 'three/tsl';
import { makeEye } from './eye.js';

const PRESENT = 4.4;
const STOP = 2.9, STOP_FOR = 0.45;     // the dead stop: 27 frames, the light out
const NS = 7;                          // body points, head to tail
const NK = 6;                          // stalk points, root to lure
const BODY = 0.6;                      // body length behind the head's centre, at scale 1
const LEAD = 0.12;                     // how far ahead in time the lure is of the stalk's root
const WAVE_LAG = 0.15;                 // how late the tail's kick is behind the head's

export default {
  name: 'The lure',
  presentFor: PRESENT,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, blend, shade, motion: M } = kit;
    const root = new THREE.Group();
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

    /* ---- the path it swims: from its tail's place on the floor at the back, out past the boards ---- */
    const ROUTE = [
      V(-0.06, -0.39, -1.1), V(0.2, -0.39, -1.06), V(0.3, -0.37, -0.86), V(0.18, -0.33, -0.62),
      V(-0.06, -0.18, -0.4), V(-0.21, -0.06, -0.17), V(-0.05, 0.0, 0.08), V(0.06, 0.02, 0.3), V(0.1, 0.03, 0.46),
    ];
    const curve = new THREE.CatmullRomCurve3(ROUTE, false, 'centripetal');
    const RN = 400;
    const RT = new Float32Array((RN + 1) * 3);
    { const v = V(); for (let i = 0; i <= RN; i++) { curve.getPointAt(i / RN, v); RT[i * 3] = v.x; RT[i * 3 + 1] = v.y; RT[i * 3 + 2] = v.z; } }
    const TOTAL = curve.getLength();
    const arcOf = (pt) => { let best = 0, bd = 1e9; for (let i = 0; i <= RN; i++) { const d = (RT[i * 3] - pt.x) ** 2 + (RT[i * 3 + 1] - pt.y) ** 2 + (RT[i * 3 + 2] - pt.z) ** 2; if (d < bd) { bd = d; best = i; } } return (best / RN) * TOTAL; };
    const S0 = arcOf(ROUTE[3]), SOUT = arcOf(ROUTE[7]);
    // the point and the forward direction at arc length a
    const routeAt = (a, out, tan) => {
      const f = Math.max(0, Math.min(RN - 1e-6, (a / TOTAL) * RN)), i = Math.floor(f), k = f - i;
      out.set(lerp(RT[i * 3], RT[i * 3 + 3], k), lerp(RT[i * 3 + 1], RT[i * 3 + 4], k), lerp(RT[i * 3 + 2], RT[i * 3 + 5], k));
      if (tan) {
        const a0 = Math.max(0, i - 2), a1 = Math.min(RN, i + 3);
        tan.set(RT[a1 * 3] - RT[a0 * 3], RT[a1 * 3 + 1] - RT[a0 * 3 + 1], RT[a1 * 3 + 2] - RT[a0 * 3 + 2]).normalize();
      }
      return out;
    };

    /* ---- materials ---- */
    const skinHex = blend(PALETTE.slate, PALETTE.ink, 0.35);
    const skin = kit.mat(skinHex, { rough: 0.62, print: 'dots', printScale: 22, under: blend(PALETTE.slate, PALETTE.bone, 0.38) });
    const skull = kit.mat(skinHex, { rough: 0.62, print: 'dots', printScale: 10 });
    const jawSkin = kit.mat(blend(skinHex, PALETTE.bone, 0.22), { rough: 0.6 });
    const lining = kit.mat(blend(PALETTE.redDark, PALETTE.purple, 0.55), { rough: 0.5, side: 'double' });
    const bone = kit.mat(PALETTE.bone, { rough: 0.4 });
    const finMat = kit.mat(blend(skinHex, PALETTE.purple, 0.25), { rough: 0.7, side: 'double', print: 'rows', printScale: 16 });
    const stalkMat = kit.mat(skinHex, { rough: 0.55 });
    // the lure's glow is driven per frame: bright while it hunts, out for the stop, an ember when static
    const glowU = uniform(0.35);
    const lureMat = kit.mat(shade(PALETTE.amber, 0.5), { rough: 0.35, emissive: 1 });
    lureMat.emissiveNode = color(PALETTE.amber).mul(glowU.mul(float(1).sub(kit.uniforms.grey)).add(float(0.38).mul(kit.uniforms.grey)));

    /* ---- the fish ---- */
    const body = kit.tube(skin, { segments: 36, radial: 14, under: true });
    for (const u of body.under) u.set(0, -1, 0);
    root.add(body);
    const bodyR = (u) => 0.016 + 0.11 * Math.pow(1 - u, 1.35) + 0.012 * Math.sin(Math.PI * Math.min(1, u / 0.4));

    // the head: a skull and a jaw, hemispheres hinged at the back, each lined inside
    const HINGE_Z = -0.15, JAW = 0.78;
    const hemi = (top, sx, sy, sz, dz = 0) => {
      const g = new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2);
      g.scale(sx, sy, sz); g.translate(0, 0, dz - HINGE_Z);   // pivot at the hinge
      return g;
    };
    const headParts = [
      [hemi(true, 0.16, 0.13, 0.19), skull, 'skull'],
      [hemi(true, 0.152, 0.122, 0.182), lining, 'skull'],
      [hemi(false, 0.166, 0.12, 0.2, 0.014), jawSkin, 'jaw'],
      [hemi(false, 0.158, 0.112, 0.19, 0.014), lining, 'jaw'],
    ].map(([g, m, which]) => { const x = kit.mesh(g, m); x.matrixAutoUpdate = false; root.add(x); return { mesh: x, which }; });
    // the throat: a dark gullet between the two halves, so an open mouth reads as one mouth with depth
    const throat = kit.mesh(new THREE.SphereGeometry(1, 22, 12), kit.mat(shade(PALETTE.ink, 0.6), { rough: 1 }));
    throat.matrixAutoUpdate = false;
    root.add(throat);
    // needle teeth along the jaw's rim, standing outside the shut mouth
    const TEETH = 7;
    const toothGeo = new THREE.ConeGeometry(0.006, 0.05, 5); toothGeo.translate(0, 0.025, 0);
    const teeth = kit.instanced(toothGeo, bone, TEETH * 2);
    teeth.frustumCulled = false;
    root.add(teeth);
    const toothAt = [];
    for (let i = 0; i < TEETH; i++) {
      const a = lerp(-1.15, 1.15, i / (TEETH - 1)), len = lerp(0.75, 1.1, 1 - Math.abs(a) / 1.15) * (i % 2 ? 0.8 : 1);
      toothAt.push({ x: Math.sin(a) * 0.166, z: Math.cos(a) * 0.2 + 0.014 - HINGE_Z, len, up: 1 });
      toothAt.push({ x: Math.sin(a + 0.08) * 0.158, z: Math.cos(a + 0.08) * 0.19 - HINGE_Z, len: len * 0.7, up: -1 });
    }

    // fins: two pectoral fans and a forked tail
    const fan = (a0, a1, r) => new THREE.CircleGeometry(r, 7, a0, a1 - a0);
    const pectGeo = fan(0.15, 1.35, 0.1); pectGeo.rotateX(-Math.PI / 2);
    const fins = kit.instanced(pectGeo, finMat, 2);
    fins.frustumCulled = false;
    root.add(fins);
    const tailGeo = mergeGeometries([fan(0.12, 0.8, 0.14), fan(-0.8, -0.12, 0.14)]); tailGeo.rotateY(Math.PI / 2);
    // (rotated, the fan points along -z: it trails behind the tail)
    const tail = kit.mesh(tailGeo, finMat);
    tail.matrixAutoUpdate = false;
    root.add(tail);

    // the stalk and its lure
    const stalk = kit.tube(stalkMat, { segments: 22, radial: 7, radius: (u) => lerp(0.012, 0.006, u) });
    root.add(stalk);
    const LURE_R = 0.034;
    const lure = kit.mesh(new THREE.IcosahedronGeometry(LURE_R, 2), lureMat);
    lure.castShadow = false;
    root.add(lure);
    const cap = kit.mesh(new THREE.ConeGeometry(0.014, 0.03, 8), bone);
    root.add(cap);

    // two small eyes high on the skull, turned out to the sides
    const EYE_R = 0.034;
    const eyes = [-1, 1].map((side) => {
      const e = makeEye(kit, { radius: EYE_R, pupil: 'round', seed: 23 + side, membrane: false, inner: side, palette: { skin: skinHex } });
      root.add(e.group);
      return { e, side, at: V(side * 0.098, 0.078, 0.1 - HINGE_Z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, side * 0.55, 0)) };
    });

    /* ---- clocks and tracks (all on the frozen clock tf) ---- */
    const FZ = M.freeze([[STOP, STOP_FOR, 0]]);
    const STRIKE = STOP + 0.02;
    // the head's place along the path: it edges along the floor, rushes out and brakes dead in front of
    // the door, drifts, strikes and backs off
    const PROG = M.track([
      [0, S0], [1.0, S0 + 0.17, 'creep'], [1.72, SOUT, 'lunge'], [STOP, SOUT + 0.05, 'creep'],
      [STRIKE + 0.13, SOUT + 0.16, 'lunge'], [STRIKE + 0.95, SOUT - 0.01, 'creep'], [PRESENT, SOUT - 0.05, 'creep'],
    ]);
    // the swim: the phase of the kicks (one a whole number), and how hard
    const PHASE = M.track([[0, 0], [1.0, 1.4, 'creep'], [1.72, 3.2, 'creep'], [STOP, 4.6, 'creep'], [STRIKE + 0.3, 5.6, 'creep'], [PRESENT, 7.2, 'creep']]);
    const AMP = M.track([[0, 0.35], [1.0, 0.55, 'creep'], [1.3, 1, 'creep'], [1.72, 1], [2.1, 0.55, 'creep'], [STOP, 0.55], [STRIKE + 0.1, 1.2, 'creep'], [STRIKE + 0.9, 0.6, 'creep']]);
    // the stalk lifts first; the lure lights in one cut before it
    const LIFT = M.track([[0, 0], [0.12, 0.08, 'creep'], [0.42, 1, 'lunge'], [STOP, 1], [STRIKE + 0.06, 0.82, 'snap'], [STRIKE + 0.8, 1, 'creep']]);
    const GLOW = M.track([[0, 0.35], [0.1, 0.42, 'creep'], [0.16, 2.2, 'snap'], [STOP, 2.2], [STRIKE, 0.12, 'cut'], [STRIKE + 0.05, 3, 'snap'], [STRIKE + 0.6, 2.2, 'creep']]);
    // the jaw: shut, gathering open (the jo-ha-kyu) until the stop, then wide in a snap and shut on nothing
    const GAPE = M.track([[0, 0], [1.9, 0], [STOP, 0.32, 'jhk'], [STRIKE, 0.32], [STRIKE + 0.05, 1, 'snap'], [STRIKE + 0.28, 1], [STRIKE + 0.34, 0.02, 'snap'], [PRESENT, 0, 'creep']]);
    // the eyes open as the lure lights
    const LIDS = M.track([[0, 0.12], [0.2, 0.12], [0.26, 0.62, 'snap'], [STRIKE, 0.62], [STRIKE + 0.05, 0.85, 'snap'], [STRIKE + 0.8, 0.7, 'creep']]);
    // the fins fold flat for the rush and the strike
    const FOLD = M.track([[0, 0], [0.97, 0], [1.03, 1, 'snap'], [1.55, 1], [1.95, 0, 'creep'], [STRIKE, 0], [STRIKE + 0.05, 1, 'snap'], [STRIKE + 0.4, 1], [STRIKE + 0.9, 0, 'creep']]);
    // the bait twitches: [at, up]
    const TWITCH = [[2.16, 1], [2.5, -0.7], [3.62, 0.8]];
    const twitchAt = (tt) => { let v = 0; for (const [at, k] of TWITCH) v += k * (M.snap(tt, at, 0.05, 2) - M.ease.creep((tt - at - 0.05) / 0.35)) * (tt > at ? 1 : 0); return v; };
    // a kick: from one side to the other, fast at first and braking into the glide
    const stroke = (ph) => { const n = Math.floor(ph), f = ph - n, s = n % 2 ? 1 : -1; return lerp(-s, s, M.ease.lunge(f)); };

    /* ---- where it looks: the pointer, held and re-aimed in cuts ---- */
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
        pAim.hold = 0.28 + 0.3 * M.hash(pAim.n, 53);
      }
      return pAimAt(t);
    }

    /* ---- the pose: the values everything is posed from, live, settled, woken and blended ---- */
    const W = { lift: 0, glow: 0, lids: 0, gape: 0, yaw: 0, pitch: 0, eyeY: 0, eyeP: 0 };
    const aim = kit.follow({ hold: 0.45, cut: 0.7, rate: 1 });
    const KEYS = ['prog', 'amp', 'lift', 'glow', 'gape', 'lids', 'yaw', 'pitch', 'roll', 'dx', 'dy', 'finL', 'finR', 'tuck'];
    const X = Object.fromEntries(KEYS.map((k) => [k, 0]));
    const H = { ...X, eyes: [[0, 0], [0, 0]] };
    let held = false;
    const STAT = { prog: S0, amp: 0, lift: 0, glow: 0.35, gape: 0, lids: 0.14, yaw: 0.06, pitch: -0.08, roll: 0.22, dx: -0.02, dy: 0, finL: 0.1, finR: -0.05, tuck: 0.35 };
    const scaleAt = (prog) => lerp(0.82, 1.08, M.ease.smooth((prog - S0) / (SOUT - S0)));
    const ctx = { se: 1, stat: true, fs: 0, gaze: [0, 0] };

    // every posed value at time tt on the frozen clock, settled by se, woken by W, blended to H by fs
    const valuesAt = (tt, out) => {
      const { se, stat, fs, gaze } = ctx;
      if (stat) Object.assign(out, STAT);
      else {
        const back = M.ease.creep((se - 0.12) / 0.8);
        out.prog = lerp(PROG(tt), S0, back);
        out.amp = AMP(tt) * (1 - M.ease.smooth(se / 0.9)) + 0.4 * Math.sin(Math.PI * back);
        out.lift = lerp(LIFT(tt), 0, M.ease.creep((se - 0.15) / 0.55));
        out.glow = lerp(GLOW(tt), STAT.glow, M.steps((se - 0.05) / 0.5, 4));
        out.gape = GAPE(tt) * (1 - M.ease.creep(se / 0.2));
        out.lids = lerp(LIDS(tt), STAT.lids, M.ease.creep((se - 0.3) / 0.5));
        const k = 1 - M.ease.creep((se - 0.1) / 0.7);
        const sw = M.heave(tt, 231, 2.1) - 0.5;
        out.yaw = lerp(STAT.yaw, 0.25 * gaze[0] + 0.12 * sw, k);
        out.pitch = lerp(STAT.pitch, -0.12 * gaze[1] + 0.05 * (M.heave(tt, 233, 2.7) - 0.5) - 0.18 * GAPE(tt), k);
        out.roll = lerp(STAT.roll, 0.1 * sw, k);
        // the bait: turned after the pointer, swaying, twitched
        const out1 = M.ease.smooth((tt - 1.5) / 0.4);
        out.dx = lerp(STAT.dx, (0.16 * gaze[0] + 0.05 * (M.heave(tt, 241, 1.6) - 0.5)) * out1, k);
        out.dy = lerp(STAT.dy, (0.1 * gaze[1] + 0.06 * twitchAt(tt) + 0.03 * (M.heave(tt, 243, 1.9) - 0.5)) * out1, k);
        // the fins flutter on their own stepped clocks
        const fl = (seed, per) => (M.heave(tt, seed, per) - 0.5) * 2, fold = 1 - FOLD(tt);
        out.finL = lerp(STAT.finL, lerp(0.08, 0.45 + 0.35 * fl(251, 0.9), fold), k);
        out.finR = lerp(STAT.finR, lerp(0.08, 0.45 + 0.35 * fl(257, 1.15), fold), k);
        out.tuck = Math.max(lerp(STAT.tuck, 1 - fold, k), Math.sin(Math.PI * Math.min(1, back * 1.15)));   // tucked as it backs past the boards
      }
      out.lift += W.lift; out.glow += W.glow; out.lids = Math.max(out.lids, W.lids); out.gape += W.gape; out.yaw += W.yaw; out.pitch += W.pitch;
      if (fs > 0) for (const key of KEYS) out[key] = lerp(out[key], H[key], fs);
      return out;
    };

    // the head's frame: on the path at prog, facing along it, turned by yaw, pitch and roll
    const hp = V(), tan = V(), side = V(), upv = V(), yAxis = V(0, 1, 0), xAxis = V(1, 0, 0);
    const basis = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler();
    const headM = new THREE.Matrix4(), skullM = new THREE.Matrix4(), jawM = new THREE.Matrix4(), m4 = new THREE.Matrix4(), part = new THREE.Matrix4();
    const headQ = new THREE.Quaternion(), skullQ = new THREE.Quaternion(), sc3 = V(), push = V();
    const frameOf = (val, wave, outM, outQ) => {
      const sc = scaleAt(val.prog);
      routeAt(val.prog, hp, tan);
      side.crossVectors(tan, yAxis).normalize();
      hp.addScaledVector(side, wave * 0.008 * sc);
      upv.crossVectors(side, tan).normalize();
      basis.makeBasis(side.negate(), upv, tan);   // x to the fish's left... flipped back below
      side.negate();
      outQ.setFromRotationMatrix(basis);
      eu.set(val.pitch, val.yaw - 0.035 * wave, val.roll);
      outQ.multiply(qa.setFromEuler(eu));
      outM.compose(hp, outQ, sc3.set(sc, sc, sc));
      return sc;
    };
    // the skull, hinged up as the jaw opens; the jaw hinged down
    const hingeM = (gape, up, out) => {
      part.makeRotationX(up ? -0.28 * gape : JAW * gape).setPosition(0, 0, HINGE_Z);
      return out.multiplyMatrices(headM, part);
    };

    // the stalk, in the skull's frame: drooping (lift 0) or raised (1)
    const DROOP = [[0, 0.12, 0.09], [0, 0.19, 0.14], [0, 0.215, 0.22], [0, 0.17, 0.29], [0, 0.09, 0.325], [0, 0.015, 0.33]];
    const RAISE = [[0, 0.12, 0.09], [0, 0.24, 0.11], [0, 0.34, 0.17], [0, 0.37, 0.26], [0, 0.34, 0.33], [0, 0.28, 0.37]];
    const stalkPts = Array.from({ length: NK }, () => V());
    const spine = Array.from({ length: NS }, () => V());
    const spineR = new Float32Array(NS);
    const tmpV = { ...X }, tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Matrix4();
    const lureAt = V(), capQ = new THREE.Quaternion(), dv = V(), ev = V();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    let fold = null, press = 0, pressAt = V(), belly = 0;

    const pose = (s) => {
      const stat = s.phase === 'static' || s.settle >= 1;
      const t = stat ? 0 : s.t;
      const tf = stat ? 0 : FZ(t);
      ctx.stat = stat; ctx.se = stat ? 1 : s.settle;
      ctx.fs = stat || !held ? 0 : (s.fromStatic || 0);
      fold = !stat && kit.fold ? kit.fold : null;

      // where it looks (from last frame's head, so the cut is computed once a frame)
      ctx.gaze = stat ? [0, 0] : pointerAim(s, t, hp);
      valuesAt(tf, X);
      const sc = scaleAt(X.prog);
      const ph = PHASE(tf);
      const wave = (u) => X.amp * stroke(PHASE(tf - WAVE_LAG * u)) * (0.05 + u * u) / 1.05;

      // the body along the path behind the head, each point kicked out to the side by the wave, late
      for (let j = 0; j < NS; j++) {
        const u = j / (NS - 1);
        routeAt(Math.max(0, X.prog - u * BODY * sc), spine[j], tan);
        side.crossVectors(tan, yAxis).normalize();
        spine[j].addScaledVector(side, wave(u) * 0.075 * sc);
        spineR[j] = bodyR(u) * sc;
      }
      // the head on the front of it, kept off the boards, the lip and the walls: the body goes with it
      frameOf(X, X.amp * stroke(ph), headM, headQ);
      push.setFromMatrixPosition(headM);
      dv.copy(push);
      press = 0;
      if (!stat) {
        kit.keepOut(push, 0.2 * sc);
        dv.subVectors(push, dv);
        press = dv.length();
        if (press > 1e-5) { headM.elements[12] += dv.x; headM.elements[13] += dv.y; headM.elements[14] += dv.z; pressAt.copy(push).addScaledVector(dv.normalize(), -0.2 * sc); for (let j = 0; j < NS; j++) spine[j].addScaledVector(dv, press * (1 - j / (NS - 1))); }
      }
      spine[0].setFromMatrixPosition(headM);
      // near the folded boards the fins tuck in
      if (fold) {
        const bx = Math.max(fold.x0 - push.x, 0, push.x - fold.x1), bz = Math.max(fold.z0 - push.z, 0, push.z - fold.z1);
        X.tuck = Math.max(X.tuck, clamp01(1 - (Math.hypot(bx, bz) - 0.24 * sc) / 0.12));
      }
      belly = 0;
      for (let j = 1; j < NS; j++) {
        if (!stat) kit.keepOut(spine[j], spineR[j]);
        belly = Math.max(belly, clamp01(1 - (spine[j].y - spineR[j] + 0.5) / 0.07));
      }
      body.setRadius((u) => bodyR(u) * sc);
      body.setPoints(spine);

      // skull and jaw
      hingeM(X.gape, true, skullM);
      hingeM(X.gape, false, jawM);
      for (const hp2 of headParts) { hp2.mesh.matrix.copy(hp2.which === 'skull' ? skullM : jawM); hp2.mesh.matrixWorldNeedsUpdate = true; }
      part.makeRotationX((JAW - 0.28) / 2 * X.gape).setPosition(0, 0, HINGE_Z);
      m4.compose(sc3.set(0, 0, 0.07), qa.identity(), dv.set(0.14, 0.03 + 0.1 * X.gape, 0.14));
      throat.matrix.multiplyMatrices(headM, part).multiply(m4);
      throat.matrixWorldNeedsUpdate = true;
      toothAt.forEach((th, i) => {
        part.compose(sc3.set(th.x, 0, th.z), qa.setFromAxisAngle(xAxis, th.up > 0 ? 0 : Math.PI), dv.set(1, th.len, 1));
        teeth.setMatrixAt(i, m4.multiplyMatrices(th.up > 0 ? jawM : skullM, part));
      });
      teeth.instanceMatrix.needsUpdate = true;
      skullQ.setFromRotationMatrix(m4.extractRotation(skullM));

      // fins: pectorals at the sides behind the head, tail fin on the end of the body
      // (tucked, each fan swings back to lie along the body)
      [[-1, X.finL], [1, X.finR]].forEach(([sd, a], i) => {
        part.makeRotationZ(-sd * a).premultiply(m4.makeScale(sd, 1, 1)).premultiply(m4.makeRotationY(sd * clamp01(X.tuck) * 1.25)).setPosition(sd * 0.125, -0.05, -0.07);
        m4.multiplyMatrices(headM, part);
        // the fan's middle kept off the boards: the fin is pushed aside with it
        if (!stat) { ev.set(0.05, 0, -0.05).applyMatrix4(m4); dv.copy(ev); kit.keepOut(ev, 0.075 * sc); m4.elements[12] += ev.x - dv.x; m4.elements[13] += ev.y - dv.y; m4.elements[14] += ev.z - dv.z; }
        fins.setMatrixAt(i, m4);
      });
      fins.instanceMatrix.needsUpdate = true;
      tan.subVectors(spine[NS - 1], spine[NS - 2]).normalize();
      side.crossVectors(tan, yAxis).normalize(); upv.crossVectors(side, tan);
      basis.makeBasis(side, upv, dv.copy(tan).negate());
      tail.matrix.copy(basis).scale(sc3.set(sc, sc, sc)).setPosition(spine[NS - 1]);
      tail.matrixWorldNeedsUpdate = true;

      // the stalk: the root on the skull now, each point further out posed from where the head will be
      // a little later, so the lure leads and the root comes after it
      for (let j = 0; j < NK; j++) {
        const u = j / (NK - 1);
        let M2 = skullM;
        if (!stat && u > 0) {
          const tt = tf <= STOP ? Math.min(STOP, tf + LEAD * Math.pow(u, 1.2)) : tf + LEAD * Math.pow(u, 1.2);
          valuesAt(tt, tmpV);
          frameOf(tmpV, tmpV.amp * stroke(PHASE(tt)), tmpM, tmpQ);
          M2 = tmpS.multiplyMatrices(tmpM, part.makeRotationX(-0.28 * X.gape).setPosition(0, 0, HINGE_Z));
        }
        const src = j === 0 || stat ? X : tmpV;
        const L = clamp01(src.lift), dr = DROOP[j], ra = RAISE[j];
        stalkPts[j].set(lerp(dr[0], ra[0], L) + src.dx * u * u, lerp(dr[1], ra[1], L) + src.dy * u * u, lerp(dr[2], ra[2], L) - HINGE_Z).applyMatrix4(M2);
        if (!stat) kit.keepOut(stalkPts[j], 0.012 * sc);
      }
      stalk.setRadius((u) => lerp(0.012, 0.006, u) * sc);
      stalk.setPoints(stalkPts);
      // the lure hangs from the stalk's end
      tan.subVectors(stalkPts[NK - 1], stalkPts[NK - 2]).normalize();
      lureAt.copy(stalkPts[NK - 1]).addScaledVector(tan, (LURE_R + 0.008) * sc);
      if (!stat) kit.keepOut(lureAt, LURE_R * sc);
      lure.position.copy(lureAt); lure.scale.setScalar(sc * (0.92 + 0.08 * clamp01(X.glow / 2.2)));
      capQ.setFromUnitVectors(yAxis, dv.copy(tan).negate());
      cap.position.copy(stalkPts[NK - 1]).addScaledVector(tan, 0.004 * sc); cap.quaternion.copy(capQ); cap.scale.setScalar(sc);
      // in the dead stop the light goes out (on the real clock: nothing moves, only the light dies)
      if (!stat && t >= STOP + 0.05 && t < STOP + STOP_FOR) X.glow = Math.min(X.glow, 0.12);
      glowU.value = Math.max(0, X.glow);

      // the eyes: on the skull, each turned to the pointer (or straight out at you) within its socket
      const g = ctx.gaze;
      eyes.forEach((E, i) => {
        E.e.group.position.copy(ev.copy(E.at)).applyMatrix4(skullM);
        E.e.group.quaternion.copy(skullQ).multiply(E.q);
        E.e.group.scale.setScalar(sc);
        let ey, ep;
        if (!stat) {
          const gy = g[0] + 0.015 * M.fixate(tf, 261 + i), gp = g[1] + 0.012 * M.fixate(tf, 263 + i);
          dv.set(Math.sin(gy) * Math.cos(gp), Math.sin(gp), Math.cos(gy) * Math.cos(gp)).applyQuaternion(qb.copy(E.e.group.quaternion).invert());
          ey = Math.atan2(dv.x, dv.z); ep = Math.atan2(dv.y, Math.hypot(dv.x, dv.z));
        } else { ey = W.eyeY - E.side * 0.25; ep = W.eyeP; }
        if (ctx.fs > 0) { ey = lerp(ey, H.eyes[i][0], ctx.fs); ep = lerp(ep, H.eyes[i][1], ctx.fs); }
        ey = Math.max(-0.6, Math.min(0.6, ey)); ep = Math.max(-0.45, Math.min(0.45, ep));
        E.ey = ey; E.ep = ep;
        E.e.setGaze(ey, ep);
        E.e.setLids(X.lids);
        E.e.setPupil(0.75);
      });

      if (stat) {
        for (const key of KEYS) H[key] = X[key];
        eyes.forEach((E, i) => { H.eyes[i][0] = E.ey; H.eyes[i][1] = E.ep; });
        held = true;
      }
    };

    /* ---- probes, for the motion lab and tools/motion/ ---- */
    let probe = {};
    root.userData.probe = () => probe;
    const pj = V(), pr = new THREE.Matrix4();
    root.userData.parts = [
      { name: 'body', group: 'fish', objects: [body], probe: () => spine.map((v, j) => [v.x, v.y, v.z, spineR[j]]) },
      { name: 'stalk', group: 'lure', objects: [stalk, lure], probe: () => [...stalkPts.map((v) => [v.x, v.y, v.z, 0.012 * scaleAt(X.prog)]), [lureAt.x, lureAt.y, lureAt.z, LURE_R * scaleAt(X.prog)]] },
      { name: 'jaw', group: 'fish', objects: [headParts[2].mesh], probe: () => [[0, -0.06, 0.2], [0.12, -0.04, 0.08], [-0.12, -0.04, 0.08]].map(([x, y, z]) => { pj.set(x, y, z - HINGE_Z).applyMatrix4(jawM); return [pj.x, pj.y, pj.z, 0.04 * scaleAt(X.prog)]; }) },
      ...[0, 1].map((i) => ({ name: i ? 'fin right' : 'fin left', group: 'fish', objects: [fins], probe: () => { fins.getMatrixAt(i, pr); return [[0, 0, 0], [0.07, 0, -0.06]].map(([x, y, z]) => { pj.set(x, y, z).applyMatrix4(pr); return [pj.x, pj.y, pj.z, 0.02]; }); } })),
      { name: 'tail fin', group: 'fish', objects: [tail], probe: () => [[0, 0.06, -0.1], [0, -0.06, -0.1]].map(([x, y, z]) => { pj.set(x, y, z).applyMatrix4(tail.matrix); return [pj.x, pj.y, pj.z, 0.02]; }) },
      // the eyes are set in the skull and ride with it: one mass with the body, not a pair against it
      ...eyes.flatMap((E, i) => E.e.parts(root, i ? 'eye right' : 'eye left').map((p) => ({ ...p, group: 'fish' }))),
    ];

    /* ---- sound and contact ---- */
    // at most seven cues a second, the scrape aside
    const heard = { t: -1, win: [], settle: 0, aimN: 0, minor: -1, kick: 0 };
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
    const woke = { open: 0 };

    return {
      root,
      update(s) {
        pose(s);
        const stat = s.phase === 'static' || s.settle >= 1;
        if (stat) { probe = { stat: true }; heard.t = -1; heard.settle = 0; return; }
        const t = s.t, tf = FZ(t);
        if (t < heard.t) { heard.win = []; heard.settle = 0; heard.minor = -1; heard.kick = Math.floor(PHASE(tf)); }
        lastT = t;
        const crossed = (x) => heard.t >= 0 && FZ(heard.t) < x && tf >= x;
        const head = hp.setFromMatrixPosition(headM);

        // contact: the head brushes the folded boards as it rushes past them; the belly drags on the floor
        if (s.settle === 0 && kit.fold && press > 0.002) {
          if (!heard.press && heard.t >= 0) say('creak', { p: pressAt, strength: 0.45, bulk: 0.6 });
          const k = clamp01(press / 0.03) * 0.6 + 0.1;
          kit.touch(pressAt, k);
          if (heard.t >= 0) say('scrape', { p: pressAt, strength: 0.15 + 0.3 * k, bulk: 0.7, id: 'fish' });
        }
        heard.press = s.settle === 0 && kit.fold && press > 0.002;
        if (belly > 0 && s.dt > 0) {
          pc.copy(spine[3]); pc.y -= spineR[3];
          if (kit.interior) kit.interior.touch(pc, 0.4 * belly, spineR[3]);
          if (heard.t >= 0 && X.prog - PROG(0) > 0.005) say('scrape', { p: pc, strength: 0.12 * belly, bulk: 0.8, id: 'belly' });
        }

        if (heard.t >= 0 && s.dt > 0) {
          const lp = lureAt;
          if (crossed(0.16)) say('tick', { p: lp, strength: 0.35, bulk: 0.05 });
          if (crossed(0.26)) say('wet', { p: head, strength: 0.2, bulk: 0.05 });
          if (crossed(0.42)) say('tick', { p: lp, strength: 0.25, bulk: 0.15 });
          if (crossed(1.0 - LEAD)) say('tick', { p: lp, strength: 0.3, bulk: 0.1 });
          if (crossed(1.0)) say('wet', { p: head, strength: 0.35, bulk: 0.7 });
          if (crossed(1.72)) say('thud', { p: head, strength: 0.55, bulk: 0.9 });
          for (const [at] of TWITCH) if (crossed(at)) say('tick', { p: lp, strength: 0.3, bulk: 0.05 });
          if (crossed(2.4)) say('creak', { p: head, strength: 0.3, bulk: 0.5 });
          // the stop: the light goes out
          if (heard.t < STOP + 0.05 && t >= STOP + 0.05) say('tick', { p: lp, strength: 0.4, bulk: 0.2 });
          // the strike out of the dark, and the jaw shut on nothing
          if (crossed(STRIKE + 0.01)) { say('snap', { p: head, strength: 1, bulk: 0.7 }); say('wet', { p: head, strength: 0.5, bulk: 0.4 }); }
          if (crossed(STRIKE + 0.33)) say('snap', { p: head, strength: 0.75, bulk: 0.6 });
          if (crossed(STRIKE + 0.13)) say('thud', { p: head, strength: 0.45, bulk: 0.9 });
          // each kick of the tail, while it swims hard
          const kick = Math.floor(PHASE(tf));
          if (kick !== heard.kick && X.amp > 0.5 && s.settle < 0.5) say('tick', { p: spine[NS - 1], strength: 0.14, bulk: 0.45 });
          heard.kick = kick;
          // the eyes' and the bait's cuts to the pointer
          if (pAim.n !== heard.aimN && t - heard.minor > 0.25) { heard.minor = t; say('tick', { p: lp, strength: 0.16, bulk: 0.05 }); }
          // the settle: it backs into the dark; home
          if (s.settle > 0 && heard.settle === 0) say('creak', { p: head, strength: 0.35, bulk: 0.6 });
          if (s.settle >= 0.98 && heard.settle < 0.98) say('thud', { p: head, strength: 0.3, bulk: 0.8 });
        } else heard.kick = Math.floor(PHASE(tf));
        heard.aimN = pAim.n;
        heard.settle = s.settle;
        heard.t = t;
        probe = { tf: +tf.toFixed(3), prog: +X.prog.toFixed(3), sc: +scaleAt(X.prog).toFixed(3), gape: +X.gape.toFixed(3), glow: +X.glow.toFixed(2), press: +press.toFixed(4), aim: ctx.gaze.map((v) => +v.toFixed(3)) };
      },
      look(s) {
        // woken: the lure lifts a little and brightens, the eyes open and follow the pointer, the jaw parts
        const pt = s.pointer;
        hp.setFromMatrixPosition(headM);
        const g = aim.update(Math.max(-0.6, Math.min(0.6, Math.atan2(pt.x - hp.x, 1.1))), Math.max(-0.4, Math.min(0.4, Math.atan2(pt.y - hp.y, 1.1))), s);
        W.lift = 0.3 * s.wake; W.glow = 0.6 * s.wake; W.gape = 0.08 * M.ease.smooth((s.wake - 0.3) / 0.6);
        W.lids = 0.5 * M.ease.smooth((s.wake - 0.1) / 0.6);
        W.yaw = g.yaw * 0.25; W.pitch = -g.pitch * 0.2;
        W.eyeY = g.yaw * 1.3; W.eyeP = g.pitch * 1.3;
        pose({ phase: 'static', settle: 1, t: 0, dt: 0 });
        if (W.lids > 0.2 && woke.open <= 0.2) (s.cue || kit.cue)('wet', { p: hp, strength: 0.4, bulk: 0.15 });
        woke.open = W.lids;
        for (const k in W) W[k] = 0;
      },
    };
  },
};
