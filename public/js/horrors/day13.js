/* Day 13: the wheels. Three rings, one inside the other and pinned like a gimbal, lie flat in the
 * tray with every eye on them shut, rocking a little like a coin about to go up on its edge.
 * Beats (seconds): 0.3 it snaps up onto its edge and the outer ring swings side-on; 0.36-0.86 it
 * creeps back against the folded boards, scraping them; 0.55 and 0.68 the inner two unlock onto their
 * own axes; 0.86-1.0 it lunges out of the door and grows in two snaps (1.04, 1.36). 1.1-2.7 it hangs
 * in the room, swaying, each ring turning on its own clock at staggered times, heavy outside and
 * quick inside, while the rim's eyes open in no order; the middle eye and the first rim eyes to open
 * watch the pointer. 2.7 everything stops dead and every eye turns on the viewer, pupils wide; a jolt,
 * the eyes shut, 3.45 it shrinks and is snatched back in, the rings lock flat one after another, it
 * drops (4.02) and rattles down like a coin, walking a little across the tray. Replay starts at 0.12,
 * from the rock in the tray.
 * Static form: the rings locked flat on the tray floor, eyes shut. Woken, the lids part a little and
 * the middle eye opens and follows the pointer. The middle eye is the shared eye (eye.js); the rim's
 * eyes stay instanced. */
import { makeEye } from './eye.js';

const RINGS = [
  // radius, tube, eye slots per face
  { R: 0.42, tube: 0.036, slots: 12 },
  { R: 0.29, tube: 0.03, slots: 8 },
  { R: 0.19, tube: 0.019, slots: 8 },
];
const BULGE = 1.6;                // an eye reaches this many tubes from the rim's centre line
const EYE_K = 1.25;               // eye radius in tubes
const S0 = 0.7, S1 = 1.4;         // scale in the tray, and out in the room
const MID_EYE = 0.09, MID_Z = 0.05; // the eye in the middle, in ring units, raised off the inner ring's plane
const STARE = 2.7, STARE_FOR = 0.32;
const BACK = 3.45;

export default {
  name: 'The wheels',
  presentFor: 4.4,
  replayFrom: 0.12,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity } = kit;
    const MO = kit.motion;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = kit.rng(1313);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;
    const hash = (a, b) => MO.hash(a, b);

    const ringMat = kit.mat(kit.shade(kit.blend(PALETTE.bone, PALETTE.amber, 0.35), 0.62), { rough: 0.5, metal: 0.3, print: 'rows', printScale: 90 });
    const pinMat = kit.mat(kit.shade(PALETTE.slate, 0.3), { rough: 0.45, metal: 0.4 });
    const lidMat = kit.mat(kit.shade(kit.blend(PALETTE.bone, PALETTE.red, 0.25), 0.4), { rough: 0.6, print: 'dots', printScale: 14, side: 'double' });
    const scleraMat = kit.mat(kit.shade(kit.blend(PALETTE.bone, PALETTE.red, 0.12), 0.05), { rough: 0.25 });
    const irisMat = kit.mat(PALETTE.amber, { rough: 0.35, emissive: 0.35, glow: PALETTE.amber });
    const pupilMat = kit.mat(PALETTE.ink, { rough: 0.2 });

    // Rings, one mesh each (their tube to radius ratios differ).
    const ringMesh = RINGS.map((g) => {
      const m = kit.mesh(new THREE.TorusGeometry(1, g.tube / g.R, 12, 96), ringMat);
      m.matrixAutoUpdate = false; root.add(m); return m;
    });
    // Pins: ring 1 hangs in ring 0 on its x axis, ring 2 in ring 1 on its y axis.
    const pins = kit.instanced(new THREE.CylinderGeometry(1, 1, 1, 10), pinMat, 4);
    root.add(pins);

    // Eyes: the middle one first, then both faces of every rim, never on a pin.
    const eyes = [];
    eyes.push({ ring: 2, mid: true, local: new THREE.Matrix4().compose(V(0, 0, MID_Z), new THREE.Quaternion(), V(MID_EYE, MID_EYE, MID_EYE)), order: 99 });
    RINGS.forEach((g, ri) => {
      for (let k = 0; k < g.slots; k++) for (const side of [1, -1]) {
        const th = ((k + 0.5) / g.slots) * Math.PI * 2;
        const radial = V(Math.cos(th), Math.sin(th), 0), tan = V(-Math.sin(th), Math.cos(th), 0);
        const face = V(0, 0, side).multiplyScalar(Math.cos(0.5)).addScaledVector(radial, Math.sin(0.5)).normalize();
        const X = tan.clone().addScaledVector(face, -tan.dot(face)).normalize(), Y = new THREE.Vector3().crossVectors(face, X);
        const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, face));
        const p = radial.clone().multiplyScalar(g.R).add(V(0, 0, side * 0.35 * g.tube));
        const e = g.tube * EYE_K;
        eyes.push({ ring: ri, local: new THREE.Matrix4().compose(p, q, V(e, e, e)), order: r.range(0, 1), seed: eyes.length * 13 + 7 });
      }
    });
    const NE = eyes.length;
    const sclera = kit.instanced(new THREE.SphereGeometry(1, 16, 12), scleraMat, NE);
    const iris = kit.instanced(new THREE.SphereGeometry(1, 16, 10), irisMat, NE);
    const pupil = kit.instanced(new THREE.SphereGeometry(1, 12, 8), pupilMat, NE);
    const lidGeo = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const lidTop = kit.instanced(lidGeo, lidMat, NE), lidBot = kit.instanced(lidGeo, lidMat, NE);
    root.add(sclera, iris, pupil, lidTop, lidBot);
    // the middle eye: the shared, modelled eye, lids, eyeshine and all, in the lids' palette
    const midEye = makeEye(kit, {
      radius: MID_EYE, pupil: 'round', seed: 13, membrane: false,
      palette: { skin: kit.shade(kit.blend(PALETTE.bone, PALETTE.red, 0.25), 0.4) },
    });
    midEye.group.matrixAutoUpdate = false;
    root.add(midEye.group);
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

    // ---- timing (present seconds) ------------------------------------------------------------
    // The boards are down by about 0.3. Nothing in the tray moves before that but a shiver.
    const UP = MO.track([[0.3, 0], [0.35, 1, 'snap']]);                                   // onto its edge
    const FLAT = MO.track([[3.62, 0], [3.94, 1, 'smooth']]);                                // back down flat
    const CX = MO.track([[0.3, 0], [0.36, 0.03, 'lunge'], [0.86, -0.25, 'creep'], [1.2, 0.03, 'smooth'], [3.6, 0.03], [3.85, 0, 'smooth']]);
    const CY = MO.track([[0.3, 0], [0.35, 1, 'snap'], [3.9, 1], [4.02, 0, 'creep']]);   // 0 resting, 1 lifted
    const CZ = MO.track([[0, -0.7], [0.36, -0.7], [0.86, -0.32, 'creep'], [1.0, 0.85, 'lunge'], [3.56, 0.85], [3.61, -0.7, 'snap']]);
    const SC = MO.track([[0, S0], [1.04, S0], [1.1, S0 * 1.4, 'snap'], [1.36, S0 * 1.4], [1.44, S1, 'snap'], [BACK, S1], [BACK + 0.05, S0, 'snap']]);
    const UNLOCK1 = MO.track([[0.55, 0], [0.6, 1, 'snap']]), UNLOCK2 = MO.track([[0.68, 0], [0.72, 1, 'snap']]);
    const SWING0 = MO.track([[0.35, 0], [0.62, Math.PI / 2, 'lunge']]);                    // the outer ring swings side-on
    const clock = MO.freeze([[STARE, STARE_FOR, 0.25]]);
    // Free turning from 0.9 on the warped clock: each ring drifts on its own axis at its own speed and
    // now and then throws a turn of its own, one ring at a time (inner first, outer last and heaviest).
    const DRIFT = [0.3, -0.45, 0.8];
    const TURNS = [
      [[1.18, 0.6, 1.2, 'smooth'], [2.05, 0.55, -0.9, 'smooth']],
      [[1.46, 0.4, -1.6, 'smooth'], [2.3, 0.36, 1.4, 'smooth']],
      [[0.98, 0.16, 1.8, 'lunge'], [1.74, 0.34, -2.2, 'smooth'], [2.42, 0.26, 2.0, 'smooth']],
    ];
    const TURN_CUES = TURNS.flatMap((L, i) => L.map(([at]) => [at, i])).sort((x, y) => x[0] - y[0]);
    const free = (i, t) => {
      const c = clock(t);
      let a = DRIFT[i] * Math.max(0, c - 0.5);
      for (const [at, dur, d, how] of TURNS[i]) if (c > at) a += d * MO.ease[how]((c - at) / dur);
      return a;
    };
    const TWO_PI = Math.PI * 2;
    const back = (a0, a) => { const goal = Math.round(a0 / TWO_PI) * TWO_PI; return lerp(a0, goal, a); };
    const LOCK = [MO.track([[3.7, 0], [3.94, 1, 'smooth']]), MO.track([[3.6, 0], [3.8, 1, 'smooth']]), MO.track([[3.48, 0], [3.66, 1, 'smooth']])];
    const ringAngle = (i, t) => {
      const base = i === 0 ? SWING0(t) : 0;
      const gate = i === 0 ? 1 : i === 1 ? UNLOCK1(t) : UNLOCK2(t);
      const unlockKick = i === 1 ? 0.9 * UNLOCK1(t) : i === 2 ? -1.1 * UNLOCK2(t) : 0;
      const a = base + unlockKick + gate * free(i, Math.min(t, BACK));
      return back(a, LOCK[i](t));
    };
    const openAt = (e) => e.mid ? 1.7 : 1.05 + e.ring * 0.14 + e.order * 0.45;
    const shutAt = (e) => e.mid ? BACK + 0.02 : BACK - 0.05 + e.order * 0.2;
    const blink = (e, t) => {
      if (e.mid || t > STARE - 0.1) return 0;
      for (let k = 0; k < 2; k++) {
        const at = 1.6 + hash(e.seed, k) * 1.0;
        if (t > at && t < at + 0.12) return 1;
      }
      return 0;
    };

    // ---- posing --------------------------------------------------------------------------------
    const Mc = new THREE.Matrix4(), M = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
    const Rx = new THREE.Matrix4(), Ry = new THREE.Matrix4(), tmpM = new THREE.Matrix4(), mi = new THREE.Matrix4();
    const qb = new THREE.Quaternion(), qFlat = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);
    const qUp = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.12);
    const centre = V(0, 0, 0), scl = V(1, 1, 1);
    const samples = [];
    RINGS.forEach((g, ri) => { for (let k = 0; k < 24; k++) { const th = (k / 24) * TWO_PI; samples.push({ ri, p: V(g.R * Math.cos(th), g.R * Math.sin(th), 0), r: BULGE * g.tube }); } });
    samples.push({ ri: 2, p: V(0, 0, MID_Z), r: MID_EYE * 1.34 });   // the globe and the flesh of its lids
    const sp = V(0, 0, 0), sp0 = V(0, 0, 0), best = V(0, 0, 0);

    function chain(c, s, q, a) {
      Mc.compose(c, q, scl.set(s, s, s));
      M[0].copy(Mc).multiply(Ry.makeRotationY(a[0]));
      M[1].copy(M[0]).multiply(Rx.makeRotationX(a[1]));
      M[2].copy(M[1]).multiply(Ry.makeRotationY(a[2]));
    }
    /** Keep the whole wheel off the walls, the face, the lip and the boards: push its centre by the
     *  worst push any rim sample needs, three times over. Returns the samples so props can be touched. */
    function keepWheel(c, s, q, a, press = 0) {
      for (let pass = 0; pass < 3; pass++) {
        chain(c, s, q, a);
        let worst = 0; best.set(0, 0, 0);
        for (const smp of samples) {
          sp0.copy(smp.p).applyMatrix4(M[smp.ri]);
          sp.copy(sp0); kit.keepOut(sp, smp.r * s + 0.004, pass === 0 ? press : 0);
          const d = sp.distanceToSquared(sp0);
          if (d > worst) { worst = d; best.subVectors(sp, sp0); }
        }
        if (worst < 1e-12) break;
        c.add(best);
      }
      chain(c, s, q, a);
    }

    const target = V(0, 0, 0), tp = V(0, 0, 0), ep = V(0, 0, 0), eq = new THREE.Quaternion(), es = V(1, 1, 1), dir = V(0, 0, 0);
    const Z = V(0, 0, 1), qg = new THREE.Quaternion(), qi = new THREE.Quaternion(), lp = V(0, 0, 0), one = V(1, 1, 1);
    const qLidT = new THREE.Quaternion(), qLidB = new THREE.Quaternion(), qZpi = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI);
    const XA = V(1, 0, 0), midL = new THREE.Matrix4(), ORIGIN = V(0, 0, 0);
    const D2R = Math.PI / 180;

    function poseEye(i, e, open, look, dilate, jitterT) {
      let L = e.local;
      if (e.mid) {
        // the middle eye is a loose ball: the whole of it, lids and all, turns to what it looks at,
        // kept upright against the room so its lids stay above and below
        ep.set(0, 0, MID_Z).applyMatrix4(M[2]);
        mi.copy(M[2]).invert();
        dir.copy(look).sub(ep).transformDirection(mi);
        lp.set(0, 1, 0).transformDirection(mi);
        if (Math.abs(lp.dot(dir)) > 0.98) lp.set(0, 0, 1).transformDirection(mi);
        midL.lookAt(dir, ORIGIN, lp).setPosition(0, 0, MID_Z);
        midEye.group.matrix.copy(M[2]).multiply(midL);
        midEye.group.matrixWorldNeedsUpdate = true;
        midEye.group.updateMatrixWorld(true);
        midEye.setLids(0.85 * open);
        midEye.setPupil(lerp(0.2, 0.75, dilate));
        midEye.aim(root.localToWorld(lp.copy(look)), jitterT ?? 0, { micro: jitterT === null ? 0 : 1 });
        for (const m of [sclera, iris, pupil, lidTop, lidBot]) m.setMatrixAt(i, ZERO);
        return;
      }
      const Me = tmpM.copy(M[e.ring]).multiply(L);
      sclera.setMatrixAt(i, Me);
      Me.decompose(ep, eq, es);
      dir.subVectors(look, ep).applyQuaternion(qi.copy(eq).invert()).normalize();
      if (jitterT !== null) { dir.x += 0.04 * MO.fixate(jitterT, e.seed || 3); dir.y += 0.04 * MO.fixate(jitterT, (e.seed || 3) + 1); dir.normalize(); }
      // the eye can turn only so far in its socket; past that it strains at the edge
      const ang = Math.acos(Math.max(-1, Math.min(1, dir.z)));
      if (!e.mid && ang > 0.6) { const k = Math.sin(0.6) / Math.max(1e-6, Math.hypot(dir.x, dir.y)); dir.set(dir.x * k, dir.y * k, Math.cos(0.6)); }
      qg.setFromUnitVectors(Z, dir);
      const ir = 0.5, pr = lerp(0.24, 0.42, dilate);
      lp.set(0, 0, 0.78).applyQuaternion(qg); mi.compose(lp, qg, es.set(ir, ir, 0.3)); iris.setMatrixAt(i, tmpM.copy(M[e.ring]).multiply(L).multiply(mi));
      lp.set(0, 0, 0.93).applyQuaternion(qg); mi.compose(lp, qg, es.set(pr, pr, 0.17)); pupil.setMatrixAt(i, tmpM.copy(M[e.ring]).multiply(L).multiply(mi));
      const shut = 1 - open;
      qLidT.setFromAxisAngle(XA, lerp(-55, 50, shut) * D2R);
      qLidB.setFromAxisAngle(XA, lerp(62, -40, shut) * D2R).multiply(qZpi);
      lp.set(0, 0, 0);
      mi.compose(lp, qLidT, es.set(1.14, 1.14, 1.14)); lidTop.setMatrixAt(i, tmpM.copy(M[e.ring]).multiply(L).multiply(mi));
      mi.compose(lp, qLidB, es.set(1.14, 1.14, 1.14)); lidBot.setMatrixAt(i, tmpM.copy(M[e.ring]).multiply(L).multiply(mi));
    }

    const aim = kit.follow({ hold: 0.35, cut: 0.8, rate: 1.3 });
    const woke = { on: false, wake: 0, yaw: 0, pitch: 0, t: 0 };
    // what was on screen when the form last rested (the static form, or the woken one look() posed):
    // a replay (s.fromStatic) blends the eyes out of it; the rings already start where they lie
    const held = { wake: 0, yaw: 0, pitch: 0, t: 0 };
    let jitOff = 0;
    const ang = [0, 0, 0];
    let prevT = -1;
    const restY = floorY + BULGE * RINGS[0].tube * S0 + 0.006;
    const hangOf = MO.track([[1.1, 0], [1.5, 1, 'smooth'], [BACK, 1], [BACK + 0.05, 0, 'cut']]);
    const RATTLE = 4.02, RATTLE_FOR = 0.36;
    const qT = new THREE.Quaternion(), axisT = V(1, 0, 0), qSway = new THREE.Quaternion(), YA = V(0, 1, 0);

    // The eyes watch the pointer while it plays (s.pointerNow): fixed where it is, re-aimed in a cut
    // every quarter second or so, the way day 1's eye does it. Null when the pointer is off the door.
    const pAim = { p: V(0, 0.15, 5), at: -1e9, on: false };
    const pointerAt = (s, t) => {
      if (t < pAim.at) pAim.at = -1e9;
      const P = s.pointerNow;
      if (t - pAim.at > 0.22 + 0.1 * hash(Math.floor(t * 4), 3)) {
        pAim.at = t; pAim.on = !!P;
        if (P) pAim.p.set(P.x * 1.6, P.y * 1.6, 1.8); else pAim.p.set(0, 0.15, 5);
      }
      return pAim;
    };

    // Sound: the snaps and the contacts, never more than seven cues in a second.
    const heard = [];
    const say = (t, name, o) => {
      while (heard.length && (heard[0] > t || heard[0] <= t - 1)) heard.shift();
      if (heard.length >= 7) return;
      heard.push(t); kit.cue(name, o);
    };

    // Parts for the motion lab and the clip check, in root space: each ring by three points, the middle eye.
    const probeRing = (i) => {
      const out = [], s = M[i].getMaxScaleOnAxis();
      for (let k = 0; k < 3; k++) {
        const th = (k / 3) * TWO_PI + 0.3;
        sp.set(RINGS[i].R * Math.cos(th), RINGS[i].R * Math.sin(th), 0).applyMatrix4(M[i]);
        out.push([sp.x, sp.y, sp.z, RINGS[i].tube * BULGE * s]);
      }
      return out;
    };
    root.userData.parts = [
      { name: 'outer ring', objects: [ringMesh[0], pins, sclera, iris, pupil, lidTop, lidBot], probe: () => probeRing(0) },
      { name: 'middle ring', objects: [ringMesh[1]], probe: () => probeRing(1) },
      { name: 'inner ring', objects: [ringMesh[2]], probe: () => probeRing(2) },
      { name: 'eye', objects: [midEye.group],
        probe: () => { sp.set(0, 0, MID_Z).applyMatrix4(M[2]); return [[sp.x, sp.y, sp.z, MID_EYE * M[2].getMaxScaleOnAxis()]]; } },
    ];

    const self = {
      root,
      update(s) {
        const isStatic = s.phase === 'static';
        const settling = s.phase === 'settle';
        const live = !isStatic && !settling;
        const tt = live ? s.t : 0;
        const passed = (at) => live && prevT < at && tt >= at;
        const fs = live ? (s.fromStatic || 0) : 0;
        if (isStatic && !woke.on) held.wake = 0;
        if (live && (prevT < 0 || tt < prevT)) { jitOff = fs > 0 ? held.t - tt : 0; heard.length = 0; pAim.at = -1e9; }

        // centre, scale, the base turn (flat in the tray, upright and leaning a little to the viewer)
        const sc = live ? SC(tt) : S0;
        const up = live ? UP(tt) * (1 - FLAT(tt)) : 0;
        const c = live ? clock(tt) : 0, hang = live ? hangOf(tt) : 0;
        qb.copy(qFlat).slerp(qUp, up);
        // out in the room it hangs and sways on the smooth layer, and stops dead with the stare
        if (hang > 0) qb.premultiply(qSway.setFromAxisAngle(YA, 0.16 * Math.sin(TWO_PI * c / 2.7 + 0.4) * hang));
        // waiting for the boards it rocks in the tray like a coin about to go up on its edge
        if (live && tt < 0.32) {
          const u = clamp01(tt / 0.3), ph = 4 + 7 * tt;
          axisT.set(Math.cos(ph), 0, Math.sin(ph));
          qb.premultiply(qT.setFromAxisAngle(axisT, 0.06 * u * (1 - fs)));
        }
        // dropped flat, it rattles down like a coin: a tilt that runs round faster as it dies away
        if (live && tt > RATTLE) {
          const u = clamp01((tt - RATTLE) / RATTLE_FOR), ph = 1 + 6 * (tt - RATTLE) + 14 * (tt - RATTLE) ** 2;
          axisT.set(Math.cos(ph), 0, Math.sin(ph));
          qb.premultiply(qT.setFromAxisAngle(axisT, 0.09 * (1 - u) * (1 - u)));
        }
        const lift = live ? CY(tt) : 0;
        centre.set(live ? CX(tt) : 0, lerp(restY, 0.0, lift), live ? CZ(tt) : -0.7);
        centre.x += 0.05 * Math.sin(TWO_PI * c / 2.2 + 1.1) * hang;
        centre.y += 0.035 * Math.sin(TWO_PI * c / 1.5) * hang;
        centre.z += 0.04 * Math.sin(TWO_PI * c / 3.1 + 2) * hang;
        // the rattle walks it a little across the tray as the tilt runs round
        if (live && tt > RATTLE) {
          const u = clamp01((tt - RATTLE) / RATTLE_FOR), ph = 1 + 6 * (tt - RATTLE) + 14 * (tt - RATTLE) ** 2;
          centre.x += 0.02 * (1 - u) * (1 - u) * Math.sin(ph); centre.z += 0.02 * (1 - u) * (1 - u) * Math.cos(ph);
        }
        // a shiver while the boards fold, and the last shiver as it settles
        const shiver = settling ? 0.003 * MO.boil(s.settle * 1.6, 6, 3) * (1 - MO.steps(s.settle / 0.5, 3)) : 0;
        centre.x += shiver;
        for (let i = 0; i < 3; i++) ang[i] = live ? ringAngle(i, tt) : 0;
        // it shoves the folded boards on its way up and out
        keepWheel(centre, sc, qb, ang, live && tt < 1.2 ? 0.7 : 0);

        ringMesh.forEach((m, i) => { m.matrix.copy(M[i]).multiply(mi.makeScale(RINGS[i].R, RINGS[i].R, RINGS[i].R)); m.matrixWorldNeedsUpdate = true; });
        // pins
        const pin = (n, ri, axis, sgn, a, b) => {
          const mid = (a + b) / 2, len = b - a;
          if (axis === 'x') mi.compose(V(sgn * mid, 0, 0), qg.setFromAxisAngle(V(0, 0, 1), Math.PI / 2), es.set(0.011, len, 0.011));
          else mi.compose(V(0, sgn * mid, 0), qg.identity(), es.set(0.009, len, 0.009));
          pins.setMatrixAt(n, tmpM.copy(M[ri]).multiply(mi));
        };
        pin(0, 0, 'x', 1, RINGS[1].R, RINGS[0].R); pin(1, 0, 'x', -1, RINGS[1].R, RINGS[0].R);
        pin(2, 1, 'y', 1, RINGS[2].R, RINGS[1].R); pin(3, 1, 'y', -1, RINGS[2].R, RINGS[1].R);
        pins.instanceMatrix.needsUpdate = true;

        // eyes: where they look, how open
        const stare = live && tt >= STARE;
        const dilate = live ? MO.snap(tt, STARE + 0.06, 0.06, 2) * (1 - MO.snap(tt, BACK, 0.05, 2)) : 0;
        const pa = live ? pointerAt(s, tt) : null;
        for (let i = 0; i < NE; i++) {
          const e = eyes[i];
          let open = 0, jit = null;
          if (live) {
            open = MO.snap(tt, openAt(e), 0.07, 2) * (1 - MO.snap(tt, shutAt(e), 0.05, 2)) * (1 - blink(e, tt));
            jit = tt + jitOff;
            // the middle eye and about half the rim's follow the pointer; the rest go about their own
            // business until the stare, when every eye turns to it
            if (stare || e.mid || (pa.on && e.order < 0.45)) target.copy(pa.p);
            else {
              const sd = e.seed || 1;
              target.set(MO.glance(tt, sd, { every: 0.7 }) * 3, MO.glance(tt, sd + 9, { every: 0.9 }) * 2, 2 + MO.glance(tt, sd + 17) * 2);
            }
            if (fs > 0) {
              open = lerp(open, held.wake * (e.mid ? 0.6 : 0.16 + 0.06 * hash(i, 4)), fs);
              target.lerp(tp.set(held.yaw * 2, held.pitch * 2, 1.5), fs);
            }
          } else if (woke.on) {
            open = woke.wake * (e.mid ? 0.6 : 0.16 + 0.06 * hash(i, 4));
            target.set(woke.yaw * 2, woke.pitch * 2, 1.5);
            jit = woke.t;
          } else target.set(0, 1, 0.3);
          poseEye(i, e, open, target, e.mid ? dilate * 0.6 : dilate, jit);
        }
        for (const m of [sclera, iris, pupil, lidTop, lidBot]) m.instanceMatrix.needsUpdate = true;

        // contact: the rims shove whatever they pass inside the tray
        if (live && tt >= 0.3 && kit.interior) {
          for (let k = 0; k < samples.length; k += 3) {
            const smp = samples[k];
            sp.copy(smp.p).applyMatrix4(M[smp.ri]);
            if (sp.z < -0.05) kit.interior.touch(sp, tt > 4.05 ? 0.9 : 0.5, smp.r * sc);
          }
        }

        // sounds: every hitch, unlock, lunge and turn, the stare, the snatch, the drop and the rattle
        if (live) {
          const p = centre, B = 0.3 + sc * 0.3;
          if (passed(0.3)) say(tt, 'creak', { p, strength: 0.5, bulk: B });
          if (passed(0.38)) say(tt, 'creak', { p, strength: 0.4, bulk: B });
          if (passed(0.55)) say(tt, 'snap', { p, strength: 0.45, bulk: 0.35 });
          if (passed(0.68)) say(tt, 'snap', { p, strength: 0.4, bulk: 0.25 });
          if (passed(0.85)) say(tt, 'thud', { p, strength: 0.5, bulk: B });
          for (const at of [1.04, 1.36]) if (passed(at)) say(tt, 'tick', { p, strength: 0.35, bulk: 0.15 });
          for (const [at, i] of TURN_CUES) if (passed(at)) say(tt, i === 0 ? 'creak' : 'tick', { p, strength: 0.3 + 0.1 * (2 - i), bulk: 0.1 + 0.15 * (2 - i) });
          if (passed(1.7)) say(tt, 'wet', { p, strength: 0.4, bulk: 0.2 });
          if (passed(STARE)) say(tt, 'snap', { p, strength: 0.7, bulk: 0.6 });
          if (passed(STARE + STARE_FOR)) say(tt, 'snap', { p, strength: 0.5, bulk: 0.4 });
          if (passed(BACK)) say(tt, 'snap', { p, strength: 0.6, bulk: 0.5 });
          if (passed(3.56)) say(tt, 'snap', { p, strength: 0.5, bulk: B });
          for (const at of [3.66, 3.8]) if (passed(at)) say(tt, 'tick', { p, strength: 0.4, bulk: 0.2 });
          if (passed(4.02)) say(tt, 'thud', { p, strength: 0.8, bulk: 0.7 });
          for (const at of [4.16, 4.24, 4.3, 4.35]) if (passed(at)) say(tt, 'tick', { p, strength: 0.25, bulk: 0.1 });
        }
        prevT = live ? tt : -1;
      },
      look(s) {
        const g = aim.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        woke.on = true; woke.wake = s.wake; woke.yaw = g.yaw; woke.pitch = g.pitch; woke.t = s.t;
        held.wake = s.wake; held.yaw = g.yaw; held.pitch = g.pitch; held.t = s.t;
        try { self.update({ phase: 'static', settle: 1, t: 0 }); } finally { woke.on = false; }
      },
    };
    self.update({ phase: 'static', settle: 1, t: 0 });
    return self;
  },
};
