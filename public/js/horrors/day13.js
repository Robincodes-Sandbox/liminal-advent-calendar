/* Day 13: the wheels. Three rings, one inside the other and pinned like a gimbal, lie flat in the
 * tray with every eye on them shut. When the boards are down the outer ring hitches up onto its edge
 * and swings round, the inner two unlock one at a time onto their own axes, and the whole thing
 * lunges out of the door and grows. It turns, each ring on its own axis and its own clock, heavy
 * outside and quick inside, while the eyes on both faces of every rim open in no order and look
 * about. Then everything stops dead and every eye, and the one in the middle, turns to the viewer
 * and the pupils widen. A jolt, the eyes shut, it shrinks, is snatched back in, locks flat and drops.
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
const STARE = 2.7, STARE_FOR = 0.4;
const BACK = 3.45;

export default {
  name: 'The wheels',
  presentFor: 4.4,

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
    const UP = MO.track([[0.3, 0], [0.4, 1, 'snap']]);                                   // onto its edge
    const FLAT = MO.track([[3.78, 0], [3.9, 1, 'lunge']]);                                // back down flat
    const CX = MO.track([[0.3, 0], [0.42, 0.03, 'lunge'], [3.6, 0.03], [3.75, 0, 'lunge']]);
    const CY = MO.track([[0.3, 0], [0.42, 1, 'lunge'], [3.95, 1], [4.1, 0, 'strike']]);   // 0 resting, 1 lifted
    const CZ = MO.track([[0, -0.7], [0.85, -0.7], [1.02, 0.85, 'lunge'], [3.56, 0.85], [3.74, -0.7, 'lunge']]);
    const SC = MO.track([[0, S0], [1.04, S0], [1.1, S0 * 1.4, 'snap'], [1.36, S0 * 1.4], [1.44, S1, 'snap'], [BACK, S1], [BACK + 0.1, S0, 'snap']]);
    const UNLOCK1 = MO.track([[0.55, 0], [0.6, 1, 'snap']]), UNLOCK2 = MO.track([[0.68, 0], [0.72, 1, 'snap']]);
    const SWING0 = MO.track([[0.46, 0], [0.56, Math.PI / 2, 'lunge']]);                    // the outer ring swings side-on
    const clock = MO.freeze([[STARE, STARE_FOR, 0.25]]);
    // free turning, in radians a second on the warped clock, from 0.9; each ring on its own grid
    const SPIN = [{ w: 0.9, n: 4, ph: 0 }, { w: -1.6, n: 3, ph: 1 }, { w: 2.6, n: 2, ph: 1 }];
    const JUMP2 = [[1.9, Math.PI / 3], [2.35, -Math.PI / 4]];                              // the inner ring is suddenly elsewhere
    const free = (i, t) => {
      const c = MO.onGrid(clock(t), SPIN[i].n, SPIN[i].ph);
      let a = SPIN[i].w * Math.max(0, c - 0.9);
      // a hitch now and then: holds and catches up
      a -= 0.25 * SPIN[i].w * MO.boil(c, 40 + i, 30, i) * 0.2;
      if (i === 2) for (const [at, d] of JUMP2) a += d * MO.snap(t, at, 0.05, 2);
      return a;
    };
    const TWO_PI = Math.PI * 2;
    const back = (a0, a) => { const goal = Math.round(a0 / TWO_PI) * TWO_PI; return lerp(a0, goal, a); };
    const LOCK = [MO.track([[3.88, 0], [3.96, 1, 'lunge']]), MO.track([[3.72, 0], [3.8, 1, 'lunge']]), MO.track([[3.62, 0], [3.7, 1, 'lunge']])];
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
    function keepWheel(c, s, q, a) {
      for (let pass = 0; pass < 3; pass++) {
        chain(c, s, q, a);
        let worst = 0; best.set(0, 0, 0);
        for (const smp of samples) {
          sp0.copy(smp.p).applyMatrix4(M[smp.ri]);
          sp.copy(sp0); kit.keepOut(sp, smp.r * s + 0.004);
          const d = sp.distanceToSquared(sp0);
          if (d > worst) { worst = d; best.subVectors(sp, sp0); }
        }
        if (worst < 1e-12) break;
        c.add(best);
      }
      chain(c, s, q, a);
    }

    const target = V(0, 0, 0), ep = V(0, 0, 0), eq = new THREE.Quaternion(), es = V(1, 1, 1), dir = V(0, 0, 0);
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
    const ang = [0, 0, 0];
    let prevT = -1;
    const restY = floorY + BULGE * RINGS[0].tube * S0 + 0.006;

    const self = {
      root,
      update(s) {
        const isStatic = s.phase === 'static';
        const settling = s.phase === 'settle';
        const live = !isStatic && !settling;
        const tt = live ? s.t : 0;
        const passed = (at) => live && prevT < at && tt >= at;

        // centre, scale, the base turn (flat in the tray, upright and leaning a little to the viewer)
        const sc = live ? SC(tt) : S0;
        const up = live ? UP(tt) * (1 - FLAT(tt)) : 0;
        qb.copy(qFlat).slerp(qUp, up);
        const lift = live ? CY(tt) : 0;
        centre.set(live ? CX(tt) : 0, lerp(restY, 0.0, lift), live ? CZ(tt) : -0.7);
        // a shiver while the boards fold, and the last shiver as it settles
        const shiver = live && tt < 0.3 ? 0.004 * MO.boil(tt, 5, 2) : settling ? 0.003 * MO.boil(s.settle * 1.6, 6, 3) * (1 - MO.steps(s.settle / 0.5, 3)) : 0;
        centre.x += shiver;
        for (let i = 0; i < 3; i++) ang[i] = live ? ringAngle(i, tt) : 0;
        keepWheel(centre, sc, qb, ang);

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
        for (let i = 0; i < NE; i++) {
          const e = eyes[i];
          let open = 0, jit = null;
          if (live) {
            open = MO.snap(tt, openAt(e), 0.07, 2) * (1 - MO.snap(tt, shutAt(e), 0.05, 2)) * (1 - blink(e, tt));
            jit = tt;
            if (stare || e.mid) target.set(0, 0.15, 5);
            else {
              // each eye about its own business until the stare
              const sd = e.seed || 1;
              target.set(MO.glance(tt, sd, { every: 0.7 }) * 3, MO.glance(tt, sd + 9, { every: 0.9 }) * 2, 2 + MO.glance(tt, sd + 17) * 2);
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

        // sounds
        if (live) {
          const p = centre, B = 0.3 + sc * 0.3;
          if (passed(0.32)) kit.cue('creak', { p, strength: 0.5, bulk: B });
          if (passed(0.47)) kit.cue('scrape', { p, strength: 0.4, bulk: B });
          if (passed(0.56)) kit.cue('snap', { p, strength: 0.45, bulk: 0.35 });
          if (passed(0.69)) kit.cue('snap', { p, strength: 0.4, bulk: 0.25 });
          if (passed(0.88)) kit.cue('scrape', { p, strength: 0.5, bulk: B });
          for (const at of [1.06, 1.2, 1.34]) if (passed(at)) kit.cue('tick', { p, strength: 0.3, bulk: 0.1 });
          if (passed(1.7)) kit.cue('wet', { p, strength: 0.4, bulk: 0.2 });
          if (passed(STARE)) kit.cue('snap', { p, strength: 0.7, bulk: 0.6 });
          if (passed(BACK)) kit.cue('snap', { p, strength: 0.6, bulk: 0.5 });
          if (passed(3.6)) kit.cue('scrape', { p, strength: 0.5, bulk: B });
          for (const at of [3.62, 3.72, 3.88]) if (passed(at + 0.02)) kit.cue('tick', { p, strength: 0.4, bulk: 0.2 });
          if (passed(4.08)) kit.cue('thud', { p, strength: 0.8, bulk: 0.7 });
        }
        prevT = live ? tt : -1;
      },
      look(s) {
        const g = aim.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        woke.on = true; woke.wake = s.wake; woke.yaw = g.yaw; woke.pitch = g.pitch; woke.t = s.t;
        try { self.update({ phase: 'static', settle: 1, t: 0 }); } finally { woke.on = false; }
      },
    };
    self.update({ phase: 'static', settle: 1, t: 0 });
    return self;
  },
};
