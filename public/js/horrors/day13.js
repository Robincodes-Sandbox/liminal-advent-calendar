/* Day 13: the wheels. Five rings, one inside the other and pinned like a gimbal, with two fine toothed
 * blades folded flat between them, lie in the tray with every eye on them shut, rocking a little like a
 * coin about to go up on its edge. Wheels within wheels, rims full of eyes, burnished metal (Robin,
 * 5 Dec: "really metallic ... biblical angel, that level of terror").
 * Beats (seconds): 0.3 it snaps up onto its edge and the outer ring swings side-on; 0.36-0.86 it creeps
 * back against the folded boards, scraping them; 0.55 to 0.8 the inner four unlock onto their own axes
 * one after another; 0.86-1.0 it lunges out of the door and grows in three snaps (1.1, 1.42, 1.76) to
 * twice the size it used to reach; 1.5 and 1.62 the blades flick up across the rings and start to spin.
 * 1.1-5.7 it hangs in the room, swaying, the heavy outer rings turning on their own clocks while the
 * inner three spin up one after another until they whirl (2.75, 2.9, 3.6), and the eyes open in no order:
 * each ring's eyes are their own kind and dart in their own way. 5.7 everything stops dead, the whirling
 * rings and blades included, and every eye turns on the viewer, pupils wide; a jolt, the eyes shut, 6.45
 * it shrinks and is snatched back in, the blades fold, the rings lock flat one after another, it drops
 * (7.02) and rattles down like a coin, walking a little across the tray. Replay starts at 0.12.
 * Static form: the rings locked flat on the tray floor, blades folded, eyes shut. Woken, the lids part a
 * little and the middle eye opens and follows the pointer. The middle eye is the shared eye (eye.js);
 * the rims' eyes stay instanced.
 * Nesting: every ring and blade keeps to its own shell of radius around the centre, so whatever the
 * angles nothing passes through anything else; each blade stands across the pin axis of the ring inside
 * it and spins in its own plane, so it never meets a pin either. */
import { makeEye } from './eye.js';

// radius, tube, eye slots per face, and the kind of eye: iris colour, glow, iris size, pupil (x, y) shut and wide
const RINGS = [
  { R: 0.43, tube: 0.026, slots: 16, iris: '#D9963A', glow: 0.35, ir: 0.5, pupil: [[0.24, 0.24], [0.42, 0.42]] },   // amber, round
  { R: 0.31, tube: 0.022, slots: 12, iris: '#B4BE4E', glow: 0.3, ir: 0.52, pupil: [[0.4, 0.07], [0.46, 0.17]] },    // goat, a bar
  { R: 0.245, tube: 0.019, slots: 12, iris: '#C9D8E2', glow: 0.22, ir: 0.6, pupil: [[0.06, 0.06], [0.18, 0.18]] },  // milky, a pinprick
  { R: 0.15, tube: 0.016, slots: 8, iris: '#C4513A', glow: 0.45, ir: 0.5, pupil: [[0.06, 0.42], [0.2, 0.44]] },     // red, a slit
  { R: 0.1, tube: 0.012, slots: 8, iris: '#1A1C24', glow: 0, ir: 0.64, pupil: [[0.3, 0.3], [0.5, 0.5]] },           // all black
];
// The blades: which ring's frame carries each (it stands across that ring's inner pin axis, x), its radius,
// half-width, tooth height and count, and how far it stands off the ring's plane so it clears the pins.
const BLADES = [
  { host: 0, R: 0.355, w: 0.008, tooth: 0.018, teeth: 7, off: 0.02 },
  { host: 2, R: 0.19, w: 0.006, tooth: 0.014, teeth: 5, off: 0.016 },
];
const NR = RINGS.length, NB = BLADES.length;
const BULGE = 1.45;               // an eye and its lids reach this many tubes from the rim's centre line
const EYE_K = 1.2;                // eye radius in tubes
const S0 = 0.7, S1 = 2.8;         // scale in the tray, and out in the room (twice the 1.4 it used to reach)
const MID_EYE = 0.055, MID_Z = 0; // the eye in the middle, in ring units
const STARE = 5.7, STARE_FOR = 0.32;
const BACK = 6.45;
const D = 3;                      // the hang is three seconds longer than it was: the times after it are the old ones + D

export default {
  name: 'The wheels',
  presentFor: 7.4,
  replayFrom: 0.12,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, smooth, cavity } = kit;
    const MO = kit.motion;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = kit.rng(1313);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;
    const hash = (a, b) => MO.hash(a, b);

    // burnished bronze, engraved in rows; the blades bright steel, faceted so the edges catch the light
    const ringMat = kit.mat('#B08A4E', { rough: 0.26, metal: 0.85, print: 'rows', printScale: 90 });
    const bladeMat = kit.mat('#D4D8DE', { rough: 0.12, metal: 0.92, flat: true, side: 'double' });
    const pinMat = kit.mat('#6E5A3A', { rough: 0.3, metal: 0.8 });
    const lidMat = kit.mat(kit.shade(kit.blend(PALETTE.bone, PALETTE.red, 0.25), 0.4), { rough: 0.6, print: 'dots', printScale: 14, side: 'double' });
    const scleraMat = kit.mat(kit.shade(kit.blend(PALETTE.bone, PALETTE.red, 0.12), 0.05), { rough: 0.25 });
    const irisMats = RINGS.map((g) => kit.mat(g.iris, { rough: 0.35, emissive: g.glow, glow: g.iris }));
    const pupilMat = kit.mat(PALETTE.ink, { rough: 0.2 });

    // Rings, one mesh each (their tube to radius ratios differ).
    const ringMesh = RINGS.map((g) => {
      const m = kit.mesh(new THREE.TorusGeometry(1, g.tube / g.R, 12, 120), ringMat);
      m.matrixAutoUpdate = false; root.add(m); return m;
    });
    // Blades: a double-edged annulus, a thin spine, the outer edge running out into hooked teeth.
    function bladeGeo(b, seg = 280) {
      const pos = [], idx = [];
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * Math.PI * 2, f = ((i / seg) * b.teeth) % 1;
        const rTip = b.R + b.w + b.tooth * f ** 1.6, rIn = b.R - b.w, rMid = b.R - 0.2 * b.w, sp = 0.0022;
        const c = Math.cos(th), s = Math.sin(th);
        pos.push(rIn * c, rIn * s, 0, rMid * c, rMid * s, sp, rTip * c, rTip * s, 0, rMid * c, rMid * s, -sp);
        if (i < seg) for (let k = 0; k < 4; k++) {
          const a = i * 4 + k, b2 = i * 4 + ((k + 1) % 4), c2 = a + 4, d2 = b2 + 4;
          idx.push(a, c2, b2, b2, c2, d2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    }
    const bladeMesh = BLADES.map((b) => { const m = kit.mesh(bladeGeo(b), bladeMat); m.matrixAutoUpdate = false; root.add(m); return m; });
    // Pins: ring i hangs in ring i-1 on its x axis when i is odd, on its y axis when even.
    const NP = 2 * (NR - 1);
    const pins = kit.instanced(new THREE.CylinderGeometry(1, 1, 1, 10), pinMat, NP);
    root.add(pins);

    // Eyes: the middle one first, then both faces of every rim.
    const eyes = [];
    eyes.push({ ring: NR - 1, mid: true, order: 99 });
    const perRing = RINGS.map(() => 0);
    RINGS.forEach((g, ri) => {
      for (let k = 0; k < g.slots; k++) for (const side of [1, -1]) {
        // slots come in fours, so the pins (on the quarters) always fall between two eyes
        const th = ((k + 0.5) / g.slots) * Math.PI * 2;
        const radial = V(Math.cos(th), Math.sin(th), 0), tan = V(-Math.sin(th), Math.cos(th), 0);
        const face = V(0, 0, side).multiplyScalar(Math.cos(0.5)).addScaledVector(radial, Math.sin(0.5)).normalize();
        const X = tan.clone().addScaledVector(face, -tan.dot(face)).normalize(), Y = new THREE.Vector3().crossVectors(face, X);
        const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, face));
        const p = radial.clone().multiplyScalar(g.R).add(V(0, 0, side * 0.35 * g.tube));
        const e = g.tube * EYE_K;
        eyes.push({ ring: ri, k: perRing[ri]++, local: new THREE.Matrix4().compose(p, q, V(e, e, e)), order: r.range(0, 1), seed: eyes.length * 13 + 7 });
      }
    });
    const NE = eyes.length;
    const sclera = kit.instanced(new THREE.SphereGeometry(1, 16, 12), scleraMat, NE);
    const irisGeo = new THREE.SphereGeometry(1, 16, 10);
    const iris = RINGS.map((g, ri) => kit.instanced(irisGeo, irisMats[ri], perRing[ri]));
    const pupil = kit.instanced(new THREE.SphereGeometry(1, 12, 8), pupilMat, NE);
    const lidGeo = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const lidTop = kit.instanced(lidGeo, lidMat, NE), lidBot = kit.instanced(lidGeo, lidMat, NE);
    root.add(sclera, ...iris, pupil, lidTop, lidBot);
    const eyeMeshes = [sclera, ...iris, pupil, lidTop, lidBot];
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
    const FLAT = MO.track([[3.62 + D, 0], [3.94 + D, 1, 'smooth']]);                         // back down flat
    const CX = MO.track([[0.3, 0], [0.36, 0.03, 'lunge'], [0.86, -0.25, 'creep'], [1.2, 0.03, 'smooth'], [3.6 + D, 0.03], [3.85 + D, 0, 'smooth']]);
    const CY = MO.track([[0.3, 0], [0.35, 1, 'snap'], [3.9 + D, 1], [4.02 + D, 0, 'creep']]);   // 0 resting, 1 lifted
    // out in the room it stands further off the face than it did, to have room to turn at twice the size
    const CZ = MO.track([[0, -0.7], [0.36, -0.7], [0.86, -0.32, 'creep'], [1.0, 0.85, 'lunge'], [1.7, 0.85], [2.1, 1.12, 'smooth'],
      [4.9, 1.12], [5.5, 1.24, 'creep'], [3.56 + D, 1.24], [3.61 + D, -0.7, 'snap']]);
    const SC = MO.track([[0, S0], [1.04, S0], [1.1, 1.25, 'snap'], [1.36, 1.25], [1.42, 1.9, 'snap'], [1.7, 1.9], [1.76, S1, 'snap'],
      [BACK, S1], [BACK + 0.05, S0, 'snap']]);
    const UNLOCK = [null, [0.55, 0.9], [0.63, -1.1], [0.71, 1.3], [0.79, -1.5]].map((u) => u && { g: MO.track([[u[0], 0], [u[0] + 0.05, 1, 'snap']]), kick: u[1], at: u[0] });
    const SWING0 = MO.track([[0.35, 0], [0.62, Math.PI / 2, 'lunge']]);                    // the outer ring swings side-on
    const FOLD = [MO.track([[1.5, 0], [1.56, 1, 'snap'], [3.5 + D, 1], [3.64 + D, 0, 'smooth']]),
      MO.track([[1.62, 0], [1.68, 1, 'snap'], [3.52 + D, 1], [3.66 + D, 0, 'smooth']])];
    const clock = MO.freeze([[STARE, STARE_FOR, 0.25]]);
    // Free turning on the warped clock: each ring drifts on its own axis at its own speed and now and then
    // throws a turn of its own, the outer two slow and heavy. The inner three spin up until they whirl.
    const DRIFT = [0.3, -0.45, 0.8, -0.6, 0.9];
    const TURNS = [
      [[1.18, 0.6, 1.2, 'smooth'], [2.05, 0.55, -0.9, 'smooth'], [3.3, 1.0, 1.6, 'smooth'], [4.7, 0.7, -1.6, 'smooth']],
      [[1.46, 0.4, -1.6, 'smooth'], [2.3, 0.36, 1.4, 'smooth'], [3.9, 0.5, -2.2, 'smooth'], [5.0, 0.4, 1.8, 'smooth']],
      [[0.98, 0.16, 1.8, 'lunge'], [1.74, 0.34, -2.2, 'smooth'], [2.42, 0.26, 2.0, 'smooth']],
      [[1.3, 0.2, -1.4, 'lunge'], [2.1, 0.3, 1.9, 'smooth']],
      [[1.2, 0.18, 2.2, 'lunge'], [1.9, 0.25, -2.4, 'smooth']],
    ];
    // spin-ups: [at, ramp, rad/s] on the clock; held until the stare stops them dead
    const SPIN = [null, null, [3.6, 0.5, -9], [2.9, 0.45, 16], [2.75, 0.35, -24]];
    const BSPIN = [[1.75, 0.6, 20], [1.85, 0.5, -27]];
    const spun = (sp, c) => {
      if (!sp) return 0;
      const [at, ramp, w] = sp, u = Math.min(c, STARE) - at;
      if (u <= 0) return 0;
      return u < ramp ? (w * u * u) / (2 * ramp) : w * (ramp / 2 + u - ramp);
    };
    const spinRate = (sp, c) => {
      if (!sp || c >= STARE) return 0;
      const u = c - sp[0];
      return u <= 0 ? 0 : Math.abs(sp[2]) * Math.min(1, u / sp[1]);
    };
    const TURN_CUES = TURNS.flatMap((L, i) => L.map(([at]) => [at, i])).sort((x, y) => x[0] - y[0]);
    const free = (i, t) => {
      const c = clock(t);
      let a = DRIFT[i] * Math.max(0, c - 0.5) + spun(SPIN[i], c);
      for (const [at, dur, d, how] of TURNS[i]) if (c > at) a += d * MO.ease[how]((c - at) / dur);
      return a;
    };
    const TWO_PI = Math.PI * 2;
    const back = (a0, a) => { const goal = Math.round(a0 / TWO_PI) * TWO_PI; return lerp(a0, goal, a); };
    const LOCK = [[3.7, 3.94], [3.6, 3.8], [3.48, 3.66], [3.48, 3.62], [3.46, 3.58]].map(([a, b]) => MO.track([[a + D, 0], [b + D, 1, 'smooth']]));
    const ringAngle = (i, t) => {
      const base = i === 0 ? SWING0(t) : 0;
      const gate = i === 0 ? 1 : UNLOCK[i].g(t);
      const unlockKick = i === 0 ? 0 : UNLOCK[i].kick * gate;
      const a = base + unlockKick + gate * free(i, Math.min(t, BACK));
      return back(a, LOCK[i](t));
    };
    const bladeAngle = (b, t) => spun(BSPIN[b], clock(Math.min(t, BACK)));
    const openAt = (e) => e.mid ? 1.7 : 1.05 + e.ring * 0.12 + e.order * 0.6;
    const shutAt = (e) => e.mid ? BACK + 0.02 : BACK - 0.05 + e.order * 0.2;
    const blink = (e, t) => {
      if (e.mid || t > STARE - 0.1) return 0;
      for (let k = 0; k < 4; k++) {
        const at = 1.6 + hash(e.seed, k) * 3.8;
        if (t > at && t < at + 0.12) return 1;
      }
      return 0;
    };
    // How each ring's eyes dart: how often, and whether the whole ring looks as one.
    const DART = [{ every: 0.75, one: false }, { every: 0.3, one: true }, { every: 0.42, one: false }, { every: 0.2, one: false }, { every: 0.55, one: true }];

    // ---- posing --------------------------------------------------------------------------------
    const Mc = new THREE.Matrix4(), M = RINGS.map(() => new THREE.Matrix4()), MB = BLADES.map(() => new THREE.Matrix4());
    const Rx = new THREE.Matrix4(), Ry = new THREE.Matrix4(), Rz = new THREE.Matrix4(), Tz = new THREE.Matrix4(), tmpM = new THREE.Matrix4(), mi = new THREE.Matrix4();
    const qb = new THREE.Quaternion(), qFlat = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);
    const qUp = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.12);
    const centre = V(0, 0, 0), scl = V(1, 1, 1);
    const samples = [];
    RINGS.forEach((g, ri) => { for (let k = 0; k < 24; k++) { const th = (k / 24) * TWO_PI; samples.push({ M: M[ri], p: V(g.R * Math.cos(th), g.R * Math.sin(th), 0), r: BULGE * g.tube }); } });
    BLADES.forEach((b, bi) => { for (let k = 0; k < 32; k++) { const th = (k / 32) * TWO_PI, rb = b.R + 0.5 * b.tooth; samples.push({ M: MB[bi], p: V(rb * Math.cos(th), rb * Math.sin(th), 0), r: b.w + b.tooth }); } });
    samples.push({ M: M[NR - 1], p: V(0, 0, MID_Z), r: MID_EYE * 1.34 });   // the globe and the flesh of its lids
    const sp = V(0, 0, 0), sp0 = V(0, 0, 0), best = V(0, 0, 0);
    const fold = [0, 0], bspin = [0, 0];

    function chain(c, s, q, a) {
      Mc.compose(c, q, scl.set(s, s, s));
      M[0].copy(Mc).multiply(Ry.makeRotationY(a[0]));
      for (let i = 1; i < NR; i++) M[i].copy(M[i - 1]).multiply(i % 2 ? Rx.makeRotationX(a[i]) : Ry.makeRotationY(a[i]));
      // a blade folds up about its ring's y axis until it stands across the x pins, then spins in its own plane
      BLADES.forEach((b, bi) => {
        MB[bi].copy(M[b.host]).multiply(Ry.makeRotationY(-fold[bi] * Math.PI / 2)).multiply(Tz.makeTranslation(0, 0, b.off)).multiply(Rz.makeRotationZ(bspin[bi]));
      });
    }
    /** Keep the whole wheel off the walls, the face, the lip and the boards: push its centre by the
     *  worst push any rim sample needs, three times over. */
    function keepWheel(c, s, q, a, press = 0) {
      // Out in the room the wheel is far wider than the opening, and keepOut would pull a rim point that is
      // behind the face back in through the opening: first stand the whole wheel off the face instead.
      const w2 = cavity.w / 2, h2 = cavity.h / 2;
      for (let pass = 0; pass < 2; pass++) {
        chain(c, s, q, a);
        let need = 0;
        for (const smp of samples) {
          sp.copy(smp.p).applyMatrix4(smp.M);
          const rr = smp.r * s + 0.012;
          // weighted in over a band short of the edge, so the push never jumps when the worst sample changes
          const out = Math.max(Math.abs(sp.x) - w2, Math.abs(sp.y) - h2), wgt = smooth(-rr - 0.08, -rr, out);
          if (sp.z < rr) need = Math.max(need, wgt * (rr - sp.z));
        }
        if (need < 1e-6) break;
        // only while it is out: in the tray and at the lip the walls and boards are keepOut's to handle
        if (c.z > 0.2) c.z += need; else break;
      }
      for (let pass = 0; pass < 3; pass++) {
        chain(c, s, q, a);
        let worst = 0; best.set(0, 0, 0);
        for (const smp of samples) {
          sp0.copy(smp.p).applyMatrix4(smp.M);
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
    const Z = V(0, 0, 1), qg = new THREE.Quaternion(), qi = new THREE.Quaternion(), lp = V(0, 0, 0);
    const qLidT = new THREE.Quaternion(), qLidB = new THREE.Quaternion(), qZpi = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI);
    const XA = V(1, 0, 0), midL = new THREE.Matrix4(), ORIGIN = V(0, 0, 0);
    const D2R = Math.PI / 180;

    function poseEye(i, e, open, look, dilate, jitterT) {
      const L = e.local;
      if (e.mid) {
        // the middle eye is a loose ball: the whole of it, lids and all, turns to what it looks at,
        // kept upright against the room so its lids stay above and below
        const Mm = M[NR - 1];
        ep.set(0, 0, MID_Z).applyMatrix4(Mm);
        mi.copy(Mm).invert();
        dir.copy(look).sub(ep).transformDirection(mi);
        lp.set(0, 1, 0).transformDirection(mi);
        if (Math.abs(lp.dot(dir)) > 0.98) lp.set(0, 0, 1).transformDirection(mi);
        midL.lookAt(dir, ORIGIN, lp).setPosition(0, 0, MID_Z);
        midEye.group.matrix.copy(Mm).multiply(midL);
        midEye.group.matrixWorldNeedsUpdate = true;
        midEye.group.updateMatrixWorld(true);
        midEye.setLids(0.85 * open);
        midEye.setPupil(lerp(0.2, 0.75, dilate));
        midEye.aim(root.localToWorld(lp.copy(look)), jitterT ?? 0, { micro: jitterT === null ? 0 : 1 });
        for (const m of [sclera, pupil, lidTop, lidBot]) m.setMatrixAt(i, ZERO);
        return;
      }
      const g = RINGS[e.ring], Mr = M[e.ring];
      const Me = tmpM.copy(Mr).multiply(L);
      sclera.setMatrixAt(i, Me);
      Me.decompose(ep, eq, es);
      dir.subVectors(look, ep).applyQuaternion(qi.copy(eq).invert()).normalize();
      if (jitterT !== null) { dir.x += 0.04 * MO.fixate(jitterT, e.seed || 3); dir.y += 0.04 * MO.fixate(jitterT, (e.seed || 3) + 1); dir.normalize(); }
      // the eye can turn only so far in its socket; past that it strains at the edge
      const ang = Math.acos(Math.max(-1, Math.min(1, dir.z)));
      if (ang > 0.6) { const k = Math.sin(0.6) / Math.max(1e-6, Math.hypot(dir.x, dir.y)); dir.set(dir.x * k, dir.y * k, Math.cos(0.6)); }
      qg.setFromUnitVectors(Z, dir);
      const ir = g.ir, px = lerp(g.pupil[0][0], g.pupil[1][0], dilate), py = lerp(g.pupil[0][1], g.pupil[1][1], dilate);
      lp.set(0, 0, 0.78).applyQuaternion(qg); mi.compose(lp, qg, es.set(ir, ir, 0.3)); iris[e.ring].setMatrixAt(e.k, tmpM.copy(Mr).multiply(L).multiply(mi));
      lp.set(0, 0, 0.93).applyQuaternion(qg); mi.compose(lp, qg, es.set(px, py, 0.17)); pupil.setMatrixAt(i, tmpM.copy(Mr).multiply(L).multiply(mi));
      const shut = 1 - open;
      qLidT.setFromAxisAngle(XA, lerp(-55, 50, shut) * D2R);
      qLidB.setFromAxisAngle(XA, lerp(62, -40, shut) * D2R).multiply(qZpi);
      lp.set(0, 0, 0);
      mi.compose(lp, qLidT, es.set(1.14, 1.14, 1.14)); lidTop.setMatrixAt(i, tmpM.copy(Mr).multiply(L).multiply(mi));
      mi.compose(lp, qLidB, es.set(1.14, 1.14, 1.14)); lidBot.setMatrixAt(i, tmpM.copy(Mr).multiply(L).multiply(mi));
    }

    const aim = kit.follow({ hold: 0.35, cut: 0.8, rate: 1.3 });
    const woke = { on: false, wake: 0, yaw: 0, pitch: 0, t: 0 };
    // what was on screen when the form last rested (the static form, or the woken one look() posed):
    // a replay (s.fromStatic) blends the eyes out of it; the rings already start where they lie
    const held = { wake: 0, yaw: 0, pitch: 0, t: 0 };
    let jitOff = 0;
    const ang = RINGS.map(() => 0);
    let prevT = -1;
    const restY = floorY + BULGE * RINGS[0].tube * S0 + 0.006;
    const hangOf = MO.track([[1.1, 0], [1.5, 1, 'smooth'], [BACK, 1], [BACK + 0.05, 0, 'cut']]);
    const RATTLE = 4.02 + D, RATTLE_FOR = 0.36;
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

    // Parts for the motion lab and the clip check, in root space: each ring and blade by three points, the middle eye.
    const probeOf = (Mx, R, rad) => () => {
      const out = [], s = Mx.getMaxScaleOnAxis();
      for (let k = 0; k < 3; k++) {
        const th = (k / 3) * TWO_PI + 0.3;
        sp.set(R * Math.cos(th), R * Math.sin(th), 0).applyMatrix4(Mx);
        out.push([sp.x, sp.y, sp.z, rad * s]);
      }
      return out;
    };
    const NAMES = ['outer ring', 'second ring', 'third ring', 'fourth ring', 'inner ring'];
    root.userData.parts = [
      ...RINGS.map((g, i) => ({ name: NAMES[i], objects: i === 0 ? [ringMesh[0], pins, ...eyeMeshes] : [ringMesh[i]], probe: probeOf(M[i], g.R, g.tube * BULGE) })),
      ...BLADES.map((b, i) => ({ name: i ? 'inner blade' : 'outer blade', objects: [bladeMesh[i]], probe: probeOf(MB[i], b.R, b.w + b.tooth) })),
      { name: 'eye', objects: [midEye.group],
        probe: () => { sp.set(0, 0, MID_Z).applyMatrix4(M[NR - 1]); return [[sp.x, sp.y, sp.z, MID_EYE * M[NR - 1].getMaxScaleOnAxis()]]; } },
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
          qb.premultiply(qT.setFromAxisAngle(axisT, 0.13 * (1 - u) * (1 - u)));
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
        // between the stare and the snatch it trembles, eyes shut, as if held back
        if (live && tt > STARE + STARE_FOR && tt < BACK) {
          const k = 0.012 * sc * MO.steps((tt - STARE - STARE_FOR) / 0.15, 2);
          centre.x += k * kit.noise1(tt * 11, 41); centre.y += k * kit.noise1(tt * 13, 43);
        }
        // a shiver while the boards fold, and the last shiver as it settles
        const shiver = settling ? 0.003 * MO.boil(s.settle * 1.6, 6, 3) * (1 - MO.steps(s.settle / 0.5, 3)) : 0;
        centre.x += shiver;
        for (let i = 0; i < NR; i++) ang[i] = live ? ringAngle(i, tt) : 0;
        for (let b = 0; b < NB; b++) { fold[b] = live ? FOLD[b](tt) : 0; bspin[b] = live ? bladeAngle(b, tt) : 0; }
        // it shoves the folded boards on its way up and out
        keepWheel(centre, sc, qb, ang, live && tt < 1.2 ? 0.7 : 0);

        ringMesh.forEach((m, i) => { m.matrix.copy(M[i]).multiply(mi.makeScale(RINGS[i].R, RINGS[i].R, RINGS[i].R)); m.matrixWorldNeedsUpdate = true; });
        bladeMesh.forEach((m, i) => { m.matrix.copy(MB[i]); m.matrixWorldNeedsUpdate = true; });
        // pins, in the outer ring's frame of each pair
        for (let i = 1; i < NR; i++) {
          const a = RINGS[i].R, b = RINGS[i - 1].R, mid = (a + b) / 2, len = b - a, rr = 0.006 + 0.012 * RINGS[i - 1].tube / RINGS[0].tube;
          for (const sgn of [1, -1]) {
            if (i % 2) mi.compose(V(sgn * mid, 0, 0), qg.setFromAxisAngle(V(0, 0, 1), Math.PI / 2), es.set(rr, len, rr));
            else mi.compose(V(0, sgn * mid, 0), qg.identity(), es.set(rr, len, rr));
            pins.setMatrixAt(2 * (i - 1) + (sgn > 0 ? 0 : 1), tmpM.copy(M[i - 1]).multiply(mi));
          }
        }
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
            // the middle eye and some of the outer ring's follow the pointer; the rest dart about, each
            // ring in its own way, until the stare, when every eye turns to the viewer
            if (stare || e.mid || (pa.on && e.ring === 0 && e.order < 0.45)) target.copy(pa.p);
            else {
              const dz = DART[e.ring], sd = dz.one ? 500 + e.ring * 31 : (e.seed || 1);
              target.set(MO.glance(tt, sd, { every: dz.every, hit: 0.03 }) * 3, MO.glance(tt, sd + 9, { every: dz.every * 1.2, hit: 0.03 }) * 2,
                2 + MO.glance(tt, sd + 17, { every: dz.every * 1.5 }) * 2);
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
        for (const m of eyeMeshes) m.instanceMatrix.needsUpdate = true;

        // contact: the rims shove whatever they pass inside the tray
        if (live && tt >= 0.3 && kit.interior) {
          for (let k = 0; k < samples.length; k += 3) {
            const smp = samples[k];
            sp.copy(smp.p).applyMatrix4(smp.M);
            if (sp.z < -0.05) kit.interior.touch(sp, tt > 4.05 + D ? 0.9 : 0.5, smp.r * sc);
          }
        }

        // sounds: every hitch, unlock, lunge, growth and turn, the blades, the stare, the snatch, the drop and the rattle
        if (live) {
          const p = centre, B = 0.3 + sc * 0.15;
          if (passed(0.3)) say(tt, 'creak', { p, strength: 0.5, bulk: B });
          for (let i = 1; i < 3; i++) if (passed(UNLOCK[i].at)) say(tt, 'snap', { p, strength: 0.45 - 0.05 * i, bulk: 0.4 - 0.06 * i });
          if (passed(0.85)) say(tt, 'thud', { p, strength: 0.5, bulk: B });
          for (const [at, k] of [[1.05, 0.45], [1.37, 0.55], [1.71, 0.7]]) if (passed(at)) say(tt, 'snap', { p, strength: k, bulk: 0.3 + k * 0.5 });
          if (passed(1.5) || passed(1.62)) say(tt, 'snap', { p, strength: 0.4, bulk: 0.2 });
          for (const [at, i] of TURN_CUES) if (passed(at)) say(tt, i < 2 ? 'creak' : 'tick', { p, strength: 0.3 + 0.06 * (4 - i), bulk: 0.1 + 0.08 * (4 - i) });
          for (const sp2 of SPIN) if (sp2 && passed(sp2[0])) say(tt, 'creak', { p, strength: 0.4, bulk: 0.3 });
          if (passed(1.7)) say(tt, 'wet', { p, strength: 0.4, bulk: 0.2 });
          if (passed(STARE)) say(tt, 'snap', { p, strength: 0.9, bulk: 0.8 });
          if (passed(STARE + STARE_FOR)) say(tt, 'snap', { p, strength: 0.5, bulk: 0.4 });
          if (passed(BACK)) say(tt, 'snap', { p, strength: 0.6, bulk: 0.5 });
          if (passed(3.56 + D)) say(tt, 'snap', { p, strength: 0.5, bulk: B });
          for (const at of [3.64, 3.8]) if (passed(at + D)) say(tt, 'tick', { p, strength: 0.4, bulk: 0.2 });
          if (passed(3.9 + D)) say(tt, 'tick', { p, strength: 0.35, bulk: 0.2 });
          if (passed(4.02 + D)) say(tt, 'thud', { p, strength: 0.8, bulk: 0.7 });
          for (const at of [4.16, 4.24, 4.3, 4.35]) if (passed(at + D)) say(tt, 'tick', { p, strength: 0.25, bulk: 0.1 });
          // the whirl: a held metal grind while the blades and the inner rings spin, as loud as they are fast
          let whirl = 0;
          for (const sp2 of [...SPIN, ...BSPIN]) whirl = Math.max(whirl, spinRate(sp2, c) / 27);
          if (whirl > 0.05 && tt < BACK) kit.cue('scrape', { p, strength: 0.12 + 0.2 * whirl, bulk: 0.2 });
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
