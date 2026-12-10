/* Day 14: the neck, rebuilt on the entity system (round 12; decision D140, the 5 Dec module behind its alt).
 * Robin, 10 Dec: "bring them up to the high standard of all the others"; 6 Dec, of the whole calendar: "too
 * many eyeballs" (D141); "take away any of the freezes" (D122.14). Spec: docs/entities/day14.md.
 *
 * A small long head with a few eyes, on a neck that comes up out of the shaft behind the room. The room is a
 * window into the side of the shaft, and the neck comes through the back of it low down, climbs the back wall
 * like a swan's folded neck and hangs its head bowed under the top of the opening. When the door opens it
 * lifts, jerks its face square to you, and rises out of the room past the lintel and up over the face of the
 * calendar while the neck pays out of the shaft, the thick end late. It hovers there, never still, tips its
 * head over on its side in one quick move, and comes down at you slowly; the neck takes its weight in a jolt,
 * and it hangs swaying in front of you. A blink runs round its eyes and it jerks at you. It goes home the way
 * it came: up, back over the lintel and down into its fold, drawn back into the shaft.
 *
 * Built on the system: one beat script (entities/beats.js) for every move and cue; one rig and one skin for
 * the neck (a rod of 18 bones), its dorsal ridges and the skull (solids on bones); a second for the frill (one
 * blade on eight stations); eye.js's instanced eyes. The neck is the last LEN of a path that runs from deep in
 * the shaft, out of the back wall through a declared opening (root.userData.through; the room is drawn as it
 * is), up the back wall, out of the mouth and on to the head, so its length never changes. The head, the
 * path's two middle points and the back wall's point each ride a spring, stiff at the head and softer towards
 * the root, so the head leads and the thick end comes late (MOTION.md, mass). Each frill ray's tip rides its
 * own spring at its own rate, so the frill answers the head a few frames after it, never on the same frame
 * (S15), and no two rays move alike. The stage (entities/stage.js) keeps the head out of the face and in view.
 * No light at run time. */

import { makeEyes } from './eye.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSprings } from '../entities/spring.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const PRESENT = 4.8, SETTLE = 1.6;
const NB = 18, NP = NB + 1;       // the neck's bones and joints
const LEN = 3.7;                  // the neck's length, root (deep in the shaft) to the skull
const SAMPLES = 180;              // the path is measured at this many points a frame
const HX = 0.1, HY = -0.74;       // where the neck comes through the back wall
const HOLE_R = 0.17;
const HEAD = { a: 0.13, b: 0.115, c: 0.2 };   // the skull's half-sizes: across, up, along
const SOCK = [0, -0.07, -0.13];    // where the neck meets the skull, in the head's frame
const NECK_IN = [0, 0.45, 1];      // the neck's way into the skull, in the head's frame
const FRILL = 8;                   // frill stations (7 bones)
const RIDGES = 9;
const ROLL = 1.4;                  // how far it tips its head over (radians, about 80 degrees)

const radiusAt = (u) => 0.044 + 0.068 * Math.pow(1 - u, 1.15) + 0.008 * Math.exp(-((u - 0.97) ** 2) / 0.0008);

export default {
  name: 'The neck',
  presentFor: PRESENT,
  replayFrom: 0,

  build(kit) {
    const { THREE, clamp01, lerp, cavity } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const D = cavity.d, h2 = cavity.h / 2;
    const root = new THREE.Group();
    const D122 = chosen('D122.14'), FEW = chosen('D141'), OUTSIDE = chosen('D142');
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);
    const rnd = kit.rng(14);
    const smoothstep = (a, b, x) => sm(clamp01((x - a) / (b - a)));

    /* ---- the skin: the neck, its ridges, the skull. One rig, one material, the bone plates as `under` ---- */
    const rig = makeRig(kit, { radial: 12 });
    const dorsal = V(0, 0, 1), headUp = V(0, 1, 0);
    const rod = rig.rod(NB, {
      radius: radiusAt, rings: 3, cap: 'point', capLen: 0.3,
      // the rod's x is the neck's back: away from the back wall low down, the head's up towards the skull
      toward: (T, u, out) => out.copy(dorsal).lerp(headUp, smoothstep(0.45, 0.95, u)),
    });
    const ridgeU = Array.from({ length: RIDGES }, (_, k) => lerp(0.44, 0.93, k / (RIDGES - 1)));
    const ridgeS = ridgeU.map((u, k) => (0.75 + 0.5 * Math.sin(Math.PI * (k + 0.5) / RIDGES)) * (1.05 - 0.45 * u));
    const ridges = ridgeU.map((u, k) => {
      const b = rig.bone(`ridge${k}`, null, [0, 0, 0]);
      const g = new THREE.ConeGeometry(0.022, 0.085, 5);
      g.rotateZ(-Math.PI / 2); g.translate(0.035, 0, 0); g.scale(1, 1, 0.55);
      rig.solid(b, g, { under: () => 1 });
      return b;
    });
    const headBone = rig.bone('head', null, [0, 0, 0]);
    {
      const skull = new THREE.SphereGeometry(1, 20, 14);
      skull.scale(HEAD.a, HEAD.b, HEAD.c);
      // the jaw line drawn in under the skull, a little hollow at the temples
      const p = skull.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const temple = Math.exp(-(((Math.abs(x) - 0.1) / 0.04) ** 2) - (((z + 0.02) / 0.06) ** 2)) * (y > 0 ? 1 : 0.3);
        p.setX(i, x * (1 - 0.18 * temple));
        if (y < 0) p.setY(i, y * (0.8 + 0.2 * clamp01((z + 0.2) / 0.4)));
      }
      skull.computeVertexNormals();
      rig.solid(headBone, skull, { under: () => 0 });
      const plate = new THREE.SphereGeometry(1, 16, 10, 0, TAU, 0, Math.PI / 2);
      plate.scale(0.095, 0.05, 0.16); plate.translate(0, 0.06, -0.015);
      rig.solid(headBone, plate, { under: () => 1 });
      for (const s of [-1, 1]) {   // two bony brows over the big eye's sockets
        const brow = new THREE.SphereGeometry(1, 10, 8);
        brow.scale(0.035, 0.018, 0.06); brow.rotateY(s * 0.5); brow.translate(s * 0.06, 0.075, 0.095);
        rig.solid(headBone, brow, { under: () => 1 });
      }
    }
    const flesh = MAT.make('skin', '#B8958A', { under: '#DCD3C2' });
    const skin = rig.build(flesh);
    root.add(skin);

    /* ---- the frill: one blade down the back of the upper neck, on eight stations ---- */
    const rigF = makeRig(kit);
    const frill = rigF.blade(FRILL - 1, { length: 1, width: () => 1, rows: 28, across: 6,
      shape: (u, v) => 0.006 * Math.sin(v * Math.PI * 7) * v });
    const membrane = MAT.make('petal', '#7A4A4E', { rough: 0.8, under: '#3A2226' });
    const skinF = rigF.build(membrane);
    root.add(skinF);
    const frillU = Array.from({ length: FRILL }, (_, k) => lerp(0.6, 0.95, k / (FRILL - 1)));
    const frillH = frillU.map((u, k) => 0.05 + 0.13 * Math.sin(Math.PI * (k + 0.7) / (FRILL + 0.4)));

    /* ---- the eyes: five on the skull (D141), or thirteen and six down the neck ---- */
    const eyeSpec = [];
    if (FEW) {
      eyeSpec.push([0.05, 0.26, 0.044], [-0.62, 0.12, 0.031], [0.55, 0.22, 0.033], [-0.28, -0.22, 0.022], [0.8, -0.12, 0.025]);
    } else {
      eyeSpec.push([0.05, 0.26, 0.036]);
      while (eyeSpec.length < 13) {
        const az = rnd.range(-0.95, 0.95), el = rnd.range(-0.35, 0.6), r = rnd.range(0.016, 0.032);
        if (eyeSpec.every(([a, e, rr]) => Math.hypot((a - az) * 0.17, (e - el) * 0.12) > (r + rr) * 1.15)) eyeSpec.push([az, el, r]);
      }
    }
    const NECK_EYES = FEW ? [] : [0.52, 0.58, 0.65, 0.71, 0.78, 0.84].map((u, i) => ({ u, side: i % 2 ? 1 : -1, r: 0.019 + 0.004 * (i % 3) }));
    const NE = eyeSpec.length + NECK_EYES.length;
    const eyes = makeEyes(kit, NE, { pupil: 'slit', seed: 14, palette: { skin: '#A07F76' } });
    root.add(eyes.group);
    // each skull eye's socket in the head's frame: on the skull, sunk by 0.4 of its radius
    const socket = eyeSpec.map(([az, el, r]) => {
      const d = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      const p = V(d.x * HEAD.a, d.y * HEAD.b, d.z * HEAD.c);
      const n = V(d.x / HEAD.a, d.y / HEAD.b, d.z / HEAD.c).normalize();
      p.addScaledVector(n, -0.4 * r);
      const x = V(0, 1, 0).cross(n).normalize(), y = V().crossVectors(n, x);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n));
      return { p, q, r };
    });

    /* ---- the script: every move and every cue ---- */
    const quick = D122 ? 'lunge' : 'cut';
    const script = makeBeats({
      init: { lift: 0, face: 0, out: 0, hov: 0, roll: 0, down: 0, jolt: 0, sway: 0, jab: 0, open: 0, blink: 0, flare: 0, yaw: 0, neyes: 0 },
      beats: [
        // jo: the open eye rolls to you and the head comes up off its bow, slowly
        { at: 0, dur: 0.34, how: 'creep', set: { lift: 0.3 } },
        { at: 0, dur: 0.3, how: 'smooth', set: { hov: 0.4 } },
        { at: 0.34, dur: 0.07, how: 'lunge', set: { lift: 1 }, cue: ['snap', { strength: 0.5, bulk: 0.3 }], cueAt: 0 },
        { at: 0.44, dur: 0.07, how: 'lunge', set: { face: 1 }, cue: ['snap', { strength: 0.45, bulk: 0.25 }], cueAt: 0.09 },
        // ha: out of the room past the lintel and up over the face, the neck paying out of the shaft
        { at: 0.47, dur: 1.45, how: 'smooth', set: { out: 1 }, cue: ['creak', { strength: 0.45, bulk: 0.7 }], cueAt: 0.2 },
        { at: 0.6, dur: 0.7, how: 'smooth', set: { flare: 0.45 } },
        { at: 0.9, dur: 0.75, how: 'smooth', set: { open: 1 }, cue: ['tick', { strength: 0.3, bulk: 0.15, minor: true }], cueAt: 0.05 },
        // the hover at the top: never still (D122.14); the alt stops the clock dead here instead
        { at: 1.55, dur: 0.45, how: 'smooth', set: { hov: 1 } },
        { at: 1.98, dur: 0.1, how: 'lunge', set: { yaw: -0.22 }, cue: ['tick', { strength: 0.25, bulk: 0.1, minor: true }], cueAt: 0 },
        { at: 2.12, dur: 0.1, how: 'lunge', set: { yaw: 0 }, cue: ['tick', { strength: 0.2, bulk: 0.1, minor: true }], cueAt: 0.04 },
        ...(D122 ? [] : [{ at: 1.92, hold: 0.35 }]),
        // the tip-over, and the frill flaring a few frames after it
        { at: 2.28, dur: D122 ? 0.1 : 0.017, how: quick, set: { roll: 1 }, cue: ['snap', { strength: 0.75, bulk: 0.6 }], cueAt: 0 },
        { at: 2.33, dur: 0.22, how: 'lunge', set: { flare: 1 } },
        { at: 2.35, dur: 0.4, how: 'smooth', set: { hov: 0 } },
        { at: 2.36, dur: 0.18, how: 'smooth', set: { neyes: 1 } },
        // kyu: down at you, slowly; the neck takes its weight in a jolt
        { at: 2.42, dur: 1.5, how: 'smooth', set: { down: 1 }, cue: ['creak', { strength: 0.35, bulk: 0.5, minor: true }], cueAt: 0.3 },
        { at: 3.05, dur: 0.08, how: 'lunge', set: { jolt: 1 }, cue: ['thud', { strength: 0.6, bulk: 0.7 }], cueAt: 0 },
        { at: 3.13, dur: 0.45, how: 'smooth', set: { jolt: 0 } },
        { at: 3.35, dur: 0.9, how: 'smooth', set: { sway: 1 } },
        // the blink round the eyes, and the jerk at you
        { at: 4.2, dur: 0.07, how: 'lunge', set: { blink: 1 }, cue: ['wet', { strength: 0.4, bulk: 0.2, minor: true }], cueAt: 0 },
        { at: 4.27, dur: 0.16, how: 'smooth', set: { blink: 0 } },
        { at: 4.4, dur: 0.08, how: 'lunge', set: { jab: 1 }, cue: ['snap', { strength: 0.6, bulk: 0.45 }], cueAt: 0 },
        { at: 4.48, dur: 0.3, how: 'smooth', set: { jab: 0.35 } },
      ],
    });
    const clock = D122 ? (t) => t : M.freeze(script.holds.map(([at, f]) => [at, f, 0]));
    const PFc = clock(PRESENT);
    // how live the performance is at clock time tt: 1 while it plays, easing to 0 over the settle, so every
    // channel goes back the way it came (the route out reversed) and lands on the static pose
    const liveAt = (tt) => (tt <= PFc ? 1 : 1 - sm(clamp01((tt - PFc) / SETTLE)));
    const g = (ch, tt) => script.get(ch, tt) * liveAt(tt);

    /* ---- where things are ---- */
    const IN = V(0.02, 0.62, -0.46);                // the bowed head's centre at rest
    const BOW = V(0, -0.88, 0.47).normalize();      // its face, bowed
    const TOP = V(0.12, OUTSIDE ? 1.55 : 0.72, OUTSIDE ? 0.72 : 0.32);
    const LOW = V(0.04, OUTSIDE ? 0.78 : 0.5, OUTSIDE ? 1.22 : 0.36);
    const RH = 0.24;
    const LINTEL = V(0.06, h2 - 0.04, 0.03);
    const As = V(0.0, 0.28, -D + 0.17), Ao = V(-0.03, 0.18, -D + 0.42);
    const Bs = V(0.0, 0.76, -D + 0.24), Fs = V(0.0, 0.86, -0.8);
    const P0 = V(HX, HY, -D - 3.2), P1 = V(HX, HY, -D - 0.25), P2 = V(HX, HY + 0.03, -D + 0.15), P3 = V(HX - 0.03, HY + 0.32, -D + 0.17);
    const OT = V(), OL = V(), toCam = V(), tmp = V(), tmp2 = V(), look = V(), ptrAim = V();
    // out in front it grows (the head and the upper neck), as large as the stage allows (D142)
    const GROW = OUTSIDE ? 2.4 : 1.3;
    let gMax = 1;
    function places() {
      stage.view();
      stage.safe(TOP, RH * GROW, OT); stage.safe(LOW, RH * GROW, OL);
      if (!OUTSIDE) { OT.copy(TOP); OL.copy(LOW); }
      gMax = Math.max(1, Math.min(GROW, stage.maxScale(OL, RH)) * stage.fitView(OL, RH * GROW));
    }

    // the head's goal at clock time tt: position (3), face direction (3); then the path's middle points
    const goalP = V(), goalF = V(), goalA = V(), goalB = V(), goalC = V();
    function headGoal(tt, wk) {
      const o = g('out', tt), dn = g('down', tt);
      stage.route(o, IN, OT, goalP);
      goalP.lerp(OL, dn);
      const hv = g('hov', tt), sw = g('sway', tt);
      goalP.x += 0.05 * hv * Math.sin(TAU * tt / 1.3) + 0.085 * sw * Math.sin(TAU * (tt - 3.35) / 1.9);
      goalP.y += 0.035 * hv * Math.sin(TAU * tt / 0.65 + 0.4) + 0.02 * sw * Math.sin(TAU * (tt - 3.35) / 0.95);
      goalP.z += 0.025 * hv * Math.sin(TAU * tt / 1.7 + 1) + 0.03 * sw * Math.sin(TAU * (tt - 3.35) / 1.9 + 1.2);
      // the face: bowed, lifted a little, then square to the viewer, turned part way to the pointer
      look.copy(stage.cam.pos);
      if (ptrOn) look.lerp(ptrAim, 0.45);
      look.sub(goalP).normalize();
      const f = clamp01(g('face', tt) + 0.2 * g('lift', tt));
      goalF.copy(BOW).lerp(tmp.set(0, -0.2, 1).normalize(), 0.45 * g('lift', tt)).lerp(look, f).normalize();
      // never quite square on: a quarter turn off the line of sight, so the long skull shows its length
      goalF.applyAxisAngle(tmp.set(0, 1, 0), 0.55 * f).normalize();
      const yaw = g('yaw', tt);
      if (yaw) goalF.applyAxisAngle(tmp.set(0, 1, 0), yaw);
      if (wk) {   // woken: lifted a little off its bow and turned to the pointer
        goalP.y += 0.05 * wk.w; goalP.z += 0.03 * wk.w;
        goalF.lerp(tmp.set(0.6 * wk.yaw, 0.15 + 0.5 * wk.pitch, 1).normalize(), 0.4 * wk.w).normalize();
      }
      // the path's middle: the back wall's point lifts off the wall; the two upper points follow the head's own
      // way out, part way behind it, then the upper one rises into the swan's arch as the head comes down
      goalA.copy(As).lerp(Ao, sm(o));
      stage.route(Math.max(0, o - 0.5), IN, OT, tmp);
      goalB.copy(Bs).lerp(tmp, smoothstep(0.1, 0.55, o));
      // once the head is up over the face the neck hangs over the lintel, its weight on the boards there
      goalB.lerp(LINTEL, smoothstep(0.6, 0.95, o) * (1 - 0.5 * sm(dn)));
      stage.route(Math.max(0, o - 0.22), IN, OT, tmp);
      goalC.copy(Fs).lerp(tmp, smoothstep(0.05, 0.35, o));
      tmp2.addVectors(goalB, goalP).multiplyScalar(0.5); tmp2.y += 0.32;
      goalC.lerp(tmp2, sm(dn));
    }
    const head = makeSprings(15, { omega: [15, 15, 15, 20, 20, 20, 5, 5, 5, 7, 7, 7, 10, 10, 10] });
    const headGoalFn = (tt, out) => {
      headGoal(tt, null);
      const src = [goalP, goalF, goalA, goalB, goalC];
      for (let i = 0; i < 5; i++) { out[3 * i] = src[i].x; out[3 * i + 1] = src[i].y; out[3 * i + 2] = src[i].z; }
    };

    // the frill's ray tips, each on its own spring (in the neck's frame: offsets from the ray's root)
    const frillOmega = [];
    for (let k = 0; k < FRILL; k++) { const w = [11, 8.5, 13, 9.5, 12, 8, 14, 10][k]; frillOmega.push(w, w, w); }
    const rays = makeSprings(FRILL * 3, { omega: frillOmega });
    const rayGoal = new Float64Array(FRILL * 3);
    let flareNow = 0;

    /* ---- the path and the neck ---- */
    const curve = new THREE.CatmullRomCurve3([P0, P1, P2, P3, V(), V(), V(), V(), V()], false, 'centripetal');
    const CP = curve.points;
    const S = Array.from({ length: SAMPLES + 1 }, () => V()), cum = new Float64Array(SAMPLES + 1);
    const N = Array.from({ length: NP }, () => V()), before = Array.from({ length: NP }, () => V());
    // the neck keeps out by its radius and a margin (the skin between the joints bows a little), more where the
    // folded frill lies along it
    const rad = (i) => { const u = i / NB; return radiusAt(u) + 0.03 + 0.035 * smoothstep(0.5, 0.6, u); };
    function layNeck() {
      for (let i = 0; i <= SAMPLES; i++) curve.getPoint(i / SAMPLES, S[i]);
      cum[0] = 0;
      for (let i = 1; i <= SAMPLES; i++) cum[i] = cum[i - 1] + S[i].distanceTo(S[i - 1]);
      const total = cum[SAMPLES], s0 = total - LEN;
      let j = 1;
      for (let i = 0; i < NP; i++) {
        const s = Math.max(0, s0 + (LEN * i) / NB);
        while (j < SAMPLES && cum[j] < s) j++;
        const f = (s - cum[j - 1]) / Math.max(1e-9, cum[j] - cum[j - 1]);
        N[i].lerpVectors(S[j - 1], S[j], clamp01(f));
      }
    }

    /* ---- sound: at most 7 cues in any second, 5 for the minor ones ---- */
    const heard = [];
    let now = 0, prevT = -1, prevSettle = 0, lastScrape = -1;
    const HP = V();
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: HP });
    }

    /* ---- the pointer: the eyes fix on it and jump to it (a saccade, eased over 3 frames) ---- */
    let ptrOn = false;
    const sac = { from: V(), to: V(), at: -1e9, hold: 0, n: 0, t: -1e9 };
    function gaze(s, t, out) {
      const p = s.pointerNow;
      ptrOn = !!p && s.phase !== 'static';
      // the point the eyes look at: on the line from the camera through the pointer, half way to the head
      if (p) { tmp.copy(p).sub(stage.cam.pos).normalize(); ptrAim.copy(stage.cam.pos).addScaledVector(tmp, stage.cam.pos.distanceTo(HP) * 0.55); }
      const want = p ? ptrAim : stage.cam.pos;
      if (t < sac.t - 1e-6 || s.phase === 'static') { sac.from.copy(want); sac.to.copy(want); sac.at = -1e9; }
      sac.t = t;
      const k = sm(clamp01((t - sac.at) / 0.05));
      out.lerpVectors(sac.from, sac.to, k);
      const far = want.distanceTo(sac.to) / Math.max(0.5, want.distanceTo(HP));
      if (far > 0.04 && t - sac.at > sac.hold) {
        sac.from.copy(out); sac.to.copy(want); sac.at = t; sac.n++;
        sac.hold = 0.25 + 0.35 * M.hash(sac.n, 14);
      }
      return out;
    }

    /* ---- state and the static pose's numbers ---- */
    const follow = kit.follow({ hold: 0.3, cut: 0.8, rate: 1.3 });
    let woke = null, lastWoke = null;
    const Q = new THREE.Quaternion(), qa = new THREE.Quaternion(), Mm = new THREE.Matrix4();
    const hx = V(), hy = V(), hz = V(), sockW = V(), inW = V(), v1 = V(), v2 = V(), gazeAt = V(), camW = V();
    const st = { P: V(), F: V(), A: V(), B: V(), C: V() };   // the static (or woken) pose's points
    const live = { P: V(), F: V(), A: V(), B: V(), C: V() };
    const fin = Array.from({ length: FRILL }, () => ({ base: V(), tip: V(), x: V(), t: V() }));
    const stations = Array.from({ length: FRILL }, () => V()), acrossD = Array.from({ length: FRILL }, () => V());
    const frillScale = new Float64Array(FRILL);
    const pin = V(), was = V();
    let probe = {}, gNow = 1, lintel = 0, wasLintel = 0;
    const lin = V();
    root.userData.through = () => [{ x: HX, y: HY, r: HOLE_R }];
    root.userData.probe = () => probe;
    const wp = (v, r) => [v.x, v.y, v.z, r];
    const neckU = [0.45, 0.6, 0.72, 0.84, 0.95];
    root.userData.parts = [
      { name: 'head', group: 'head', objects: [skin, eyes.group], probe: () => [wp(HP, 0.12 * gNow), wp(v1.copy(hz).multiplyScalar(HEAD.c * gNow).add(HP), 0.03), wp(v2.copy(hy).multiplyScalar(HEAD.b * gNow).add(HP), 0.03)] },
      { name: 'neck', group: 'neck', objects: [skin], probe: () => neckU.map((u) => { const f = rod.frameAt(u); return wp(f.p, f.r); }) },
      { name: 'frill', group: 'frill', objects: [skinF], probe: () => [1, 4, 6].map((k) => wp(fin[k].tip, 0.01)) },
    ];

    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) : 0;
        const wk = Wk ? { w: wl, yaw: Wk.yaw, pitch: Wk.pitch } : null;
        const t = staticPose ? 0 : s.t, ct = clock(t);
        const settle = s.settle || 0;
        const K = staticPose ? 1 : Math.max(smoothstep(0.7, 1, settle), fs);
        const sounding = !staticPose && !woke && fs < 0.5 && settle < 1;
        const presenting = s.phase === 'present' && !woke && fs === 0;
        now = t;
        if (t < prevT) { prevT = -1; prevSettle = 0; }
        const pct = prevT >= 0 ? clock(prevT) : -1;
        places();
        gaze(s, t, gazeAt);

        // ---- the static (or woken) pose, a pure function of the pointer and the wake
        ptrOn = false;
        headGoal(-1, wk);
        st.P.copy(goalP); st.F.copy(goalF); st.A.copy(goalA); st.B.copy(goalB); st.C.copy(goalC);
        ptrOn = !!s.pointerNow && !staticPose;

        // ---- the live pose: the springs on the script's clock
        if (!staticPose) {
          head.advance(ct, headGoalFn);
          const x = head.x, L = [live.P, live.F, live.A, live.B, live.C];
          for (let i = 0; i < 5; i++) L[i].set(x[3 * i], x[3 * i + 1], x[3 * i + 2]);
          live.F.normalize();
        }
        const blend = (k) => (staticPose ? st[k] : live[k].lerp(st[k], K));
        const P = blend('P'), F = blend('F').normalize(), A = blend('A'), B = blend('B'), C = blend('C');
        // the quick moves ride on top of the springs, so they land on their cues: the jerk up off the bow, the
        // jolt as the neck takes the weight, the jab at you
        if (!staticPose) {
          const q = 1 - K, o = g('out', ct);
          P.y += q * (0.09 * g('lift', ct) * (1 - o) - 0.11 * g('jolt', ct));
          toCam.subVectors(stage.cam.pos, P).normalize();
          P.addScaledVector(toCam, q * 0.28 * g('jab', ct));
        }
        HP.copy(P);
        const G = staticPose ? 1 : lerp(1 + (gMax - 1) * smoothstep(0.3, 1, g('out', ct)), 1, K);
        const girth = (u) => 1 + (G - 1) * smoothstep(0.3, 1, u);
        gNow = G;
        // the head keeps out of the boards and walls as a whole, and bears on them as it passes
        if (!staticPose && P.z > -0.3 && P.z < 0.5) { was.copy(P); kit.keepOut(P, 0.16 * G, presenting ? 0.6 : 0); if (presenting && was.distanceToSquared(P) > 1e-6 && kit.interior) kit.interior.touch(P, 0.5, 0.18); }

        // ---- the head's frame: its face along F, upright, then tipped over on its side
        const roll = ROLL * (staticPose ? 0 : g('roll', ct) * (1 - K));
        hz.copy(F);
        hx.crossVectors(v1.set(0, 1, 0), hz);
        if (hx.lengthSq() < 1e-6) hx.set(1, 0, 0);
        hx.normalize(); hy.crossVectors(hz, hx);
        if (roll) { hx.applyAxisAngle(hz, roll); hy.applyAxisAngle(hz, roll); }
        Q.setFromRotationMatrix(Mm.makeBasis(hx, hy, hz));
        headBone.position.copy(P); headBone.quaternion.copy(Q); headBone.scale.setScalar(G);
        headUp.copy(hy);
        sockW.set(SOCK[0], SOCK[1], SOCK[2]).multiplyScalar(G).applyQuaternion(Q).add(P);
        inW.set(NECK_IN[0], NECK_IN[1], NECK_IN[2]).normalize().applyQuaternion(Q);

        // ---- the neck: the last LEN of the path from the shaft, through the back wall, to the skull
        CP[4].copy(A); CP[5].copy(B); CP[6].copy(C);
        CP[7].copy(sockW).addScaledVector(inW, -0.12 * G); CP[8].copy(sockW);
        // a middle point that would fold the path back on itself is let go
        if (CP[6].distanceTo(CP[7]) < 0.05) CP[6].lerp(CP[5], 0.5);
        layNeck();
        let from = 0;
        while (from < NP && N[from].z < -D + 0.12) from++;
        let pushed = 0;
        // kept out of the boards and walls in the static pose too, so the settle lands on it exactly
        for (let i = 0; i < NP; i++) before[i].copy(N[i]);
        kit.keepOutChain(N, (i) => rad(i) * girth(i / NB), NP - 2, { from: Math.max(1, from), press: presenting ? 0.5 : 0 });
        for (let i = from; i < NP - 2; i++) {
          const d = N[i].distanceTo(before[i]);
          if (d > pushed) { pushed = d; pin.copy(N[i]); }
        }
        // the neck drags over the lintel on its way out and home: the boards there give under it
        lintel = 0;
        if (presenting) for (let i = from; i < NP - 3; i++) {
          const p = N[i], rr = rad(i) * girth(i / NB);
          const gap = p.y < h2 ? h2 - (p.y + rr) : p.y - rr - h2;
          if (p.z > -0.15 && p.z < 0.25 && gap < 0.1) {
            const k = clamp01(1 - gap / 0.1);
            if (k > lintel) { lintel = k; lin.set(p.x, h2 + 0.01, Math.min(0.05, Math.max(0, p.z))); }
          }
        }
        if (lintel > 0) kit.touch(lin, 0.25 + 0.5 * lintel);
        dorsal.set(0, 0, 1);
        rod.set(N, { girth });

        // ---- the ridges along its back
        for (let k = 0; k < RIDGES; k++) {
          const f = rod.frameAt(ridgeU[k]);
          const b = ridges[k];
          b.position.copy(f.p).addScaledVector(f.x, f.r * 0.82);
          v1.crossVectors(f.x, f.t);
          b.quaternion.setFromRotationMatrix(Mm.makeBasis(f.x, f.t, v1));
          b.scale.setScalar(ridgeS[k] * girth(ridgeU[k]));
        }
        hz.copy(F);
        rig.update();

        // ---- the frill: each ray's tip on its own spring, folded flat at rest, standing as it flares
        flareNow = staticPose ? 0.25 * wl : lerp(g('flare', ct), 0.25 * wl, K);
        for (let k = 0; k < FRILL; k++) {
          const f = rod.frameAt(frillU[k]), fk = fin[k];
          fk.base.copy(f.p).addScaledVector(f.x, f.r * 0.75);
          fk.x.copy(f.x); fk.t.copy(f.t);
          // near the lintel the ray folds flat and short, so it slides under it
          const nearL = (Math.abs(fk.base.z) < 0.5 && fk.base.y > h2 - 0.5) ? 1 - smoothstep(0.12, 0.4, Math.hypot(fk.base.y - h2, fk.base.z)) : 0;
          const fl = flareNow * (1 - nearL);
          const ripple = 0.25 * fl * Math.sin(TAU * (t * 1.4 - k * 0.17));
          v1.copy(f.x).multiplyScalar(0.2).addScaledVector(f.t, -1).normalize();
          v2.copy(f.x).addScaledVector(f.t, 0.15 + ripple).normalize();
          v1.lerp(v2, fl).normalize().multiplyScalar(frillH[k] * girth(frillU[k]) * (1 - 0.5 * nearL));
          // the tip's goal in the world: it rides its spring there, so it trails the neck as the neck moves
          v1.add(fk.base);
          rayGoal[3 * k] = v1.x; rayGoal[3 * k + 1] = v1.y; rayGoal[3 * k + 2] = v1.z;
        }
        if (!staticPose) rays.advance(ct, (tt, out) => { for (let i = 0; i < out.length; i++) out[i] = rayGoal[i]; });
        for (let k = 0; k < FRILL; k++) {
          const fk = fin[k];
          if (staticPose) fk.tip.set(rayGoal[3 * k], rayGoal[3 * k + 1], rayGoal[3 * k + 2]);
          else fk.tip.set(lerp(rays.x[3 * k], rayGoal[3 * k], K), lerp(rays.x[3 * k + 1], rayGoal[3 * k + 1], K), lerp(rays.x[3 * k + 2], rayGoal[3 * k + 2], K));
          // a ray never shorter than half its height nor longer than 1.3 of it, and never into the neck
          fk.tip.sub(fk.base);
          const l = fk.tip.length(), hk = frillH[k] * girth(frillU[k]);
          if (l < 0.5 * hk) fk.tip.multiplyScalar((0.5 * hk) / Math.max(1e-6, l));
          else if (l > 1.3 * hk) fk.tip.multiplyScalar((1.3 * hk) / l);
          if (fk.tip.dot(fk.x) < 0) fk.tip.addScaledVector(fk.x, -fk.tip.dot(fk.x));
          fk.tip.add(fk.base);
          if (!staticPose && fk.tip.z > -D && fk.tip.z < 0.4) { was.copy(fk.tip); kit.keepOut(fk.tip, 0.008, presenting ? 0.3 : 0); if (presenting && was.distanceToSquared(fk.tip) > 1e-6 && kit.interior) kit.interior.touch(fk.tip, 0.3, 0.08); }
          stations[k].addVectors(fk.base, fk.tip).multiplyScalar(0.5);
          if (!staticPose && stations[k].z > -D && stations[k].z < 0.4) { was.copy(stations[k]); kit.keepOut(stations[k], 0.012); if (was.distanceToSquared(stations[k]) > 1e-8) fk.tip.copy(stations[k]).multiplyScalar(2).sub(fk.base); }
          acrossD[k].subVectors(fk.tip, fk.base);
          frillScale[k] = Math.max(1e-4, acrossD[k].length() / 2);
          acrossD[k].normalize();
        }
        // the blade's eighth station is its end: the last bone is aimed at it
        frill.set(stations, acrossD, (k) => (frillScale[k] + frillScale[Math.min(FRILL - 1, k + 1)]) / 2);
        rigF.update();

        // ---- the eyes: placed on the skull, lids from the script, fixed on the pointer or the viewer
        const open = staticPose ? 0 : g('open', ct) * (1 - K);
        const blinkAt = (i) => (staticPose ? 0 : g('blink', ct - 0.028 * i) * (1 - K));
        for (let i = 0; i < socket.length; i++) {
          const so = socket[i], e = eyes.at(i);
          v1.copy(so.p).multiplyScalar(G).applyQuaternion(Q).add(P);
          qa.copy(Q).multiply(so.q);
          e.place(v1, qa, so.r * G);
          const first = i === 0 ? 0.35 : 0;
          const oi = clamp01(open * 1.7 - (i / socket.length) * 0.7);
          const lid = Math.max(first, sm(oi), 0.5 * wl) * (1 - blinkAt(i));
          e.setLids(lid);
          e.setPupil(lerp(0.3, 0.75, open));
          e.aim(root.localToWorld(camW.copy(gazeAt)), t, { micro: 1 });
        }
        for (let j = 0; j < NECK_EYES.length; j++) {
          const ne = NECK_EYES[j], e = eyes.at(socket.length + j), f = rod.frameAt(ne.u);
          v2.crossVectors(f.x, f.t).normalize().multiplyScalar(ne.side);
          v1.copy(f.p).addScaledVector(v2, f.r * 0.8);
          hy.copy(f.t); hx.crossVectors(hy, v2).normalize();
          qa.setFromRotationMatrix(Mm.makeBasis(hx, v3.crossVectors(v2, hx), v2));
          e.place(v1, qa, ne.r * girth(ne.u));
          e.setLids(staticPose ? 0 : g('neyes', ct - 0.04 * j) * (1 - K) * (1 - blinkAt(j + 3)));
          e.aim(root.localToWorld(camW.copy(gazeAt)), t, { micro: 1 });
        }
        hy.crossVectors(hz, hx);

        // ---- sound: the script's cues; a scrape as the neck or the frill bears on the lintel; the settle's
        // creak as it goes back over the lintel and thud as the head comes to rest
        if (sounding && pct >= 0) {
          script.cues(pct, ct, say);
          if (lintel > 0 && wasLintel === 0 && t - lastScrape > 0.3) { say('scrape', { strength: 0.3 + 0.2 * lintel, bulk: 0.4, minor: true }); lastScrape = t; }
          if (prevSettle < 0.08 && settle >= 0.08) say('creak', { strength: 0.4, bulk: 0.6, minor: true });
          if (prevSettle < 0.9 && settle >= 0.9) say('thud', { strength: 0.4, bulk: 0.5 });
        }
        if (presenting && pushed > 0.004 && kit.interior) kit.interior.touch(pin, Math.min(1, pushed * 40), 0.12);
        if (!staticPose && !woke) { prevT = t; prevSettle = settle; wasLintel = lintel; }
        probe = { ct, out: g('out', ct), from, pushed, G, lintel, head: [P.x, P.y, P.z] };
      },
      look(s) {
        const a = follow.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { self.update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
    const v3 = V();
    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
