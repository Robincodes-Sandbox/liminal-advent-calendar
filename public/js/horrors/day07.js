/* Day 7: the fingers. A skeletal hand lies on the waiting-room chair at the back of the box, palm down, its
 * fingers curled under it like a dead spider's legs, and on every fingertip two to four more fingers, shrunk
 * to stubs. It twitches. It rises and creeps to the opening on its fingertips, comes out with its back to the
 * viewer, turned so it reads as a hand, and the stubs grow out into fingers of their own, each a
 * different length (D122.7; its alt grows them in jerks). Then it searches: it reaches over the face to the right and taps along it, pulls back
 * from the window, comes at it again, closer; flips over in held steps, palm out, and looks on the left; then
 * comes right up to the viewer, fingers splayed, taps twice on the inside of the glass and lingers there,
 * slowing almost to a stop while the fingers still feel about (D122.7; its alt stops dead). It is pulled back
 * in, the grown fingers shrinking first, and lies down on the chair again in one ease (its alt in held steps).
 *
 * Built on the entity system (docs/ENTITY-SYSTEM.md, "Worked example: day 7's hand"):
 *  - Anatomy as a hand is built: the forearm's two bones (radius and ulna) running back into the dark, a
 *    carpus of eight small round bones in two rows, five metacarpals fanning from it (the thumb's set lower
 *    and turned), three phalanges to a finger and two in the thumb, each shorter than the one before. Each
 *    finger is one rig.rod in jointed mode (a straight bone between each two joints, as a skeleton's are),
 *    knobbed at the joints, darker there, the last bone pointed. Joints are hinges, 0 to 100 degrees of
 *    flexion and at most 10 of hyperextension; the knuckle also spreads. Proportions are by eye.
 *  - One beat script (makeBeats) for the wrist, the hand's turn, the curl, the spread and each finger's taps,
 *    with the sound cued from it. At the glass the script's clock slows and catches up (D122.7; the alt freezes
 *    it with motion.freeze).
 *  - One spring set (makeSprings) for the fingers' joints, stiff at the knuckle and softer to the tip, so
 *    the tips arrive late (mass), and for the forearm's middle.
 *  - makeChains so no finger passes through another: the five main fingers first, round each other, then
 *    the grown fingers round them and each other (each rooted on its fingertip, `from: 1`, `root`). Where a
 *    main finger pins a grown one against the face the grown one rides up over it (`slide`, `firm`), and on
 *    the face a grown finger grows out along it, never down into it.
 *  - Decision D14: the five main fingers are one group on screen and give the palm's frame to the analyser.
 *  - Decision D9: the motion checks measure the five main fingers, the forearm and the carpus; the grown
 *    fingers are declared exempt (root.userData.exempt) and checked for crossing by tools/chains.mjs.
 *    ?decide=D9:alt measures every grown finger as a part of its own.
 * Static form: on the chair, palm down, fingers curled under, the grown fingers shrunk to stubs.
 * Woken by the pointer: the fingers loosen a little and the hand turns towards the pointer. */
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSprings } from '../entities/spring.js';
import { makeChains } from '../entities/chains.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';

const PRESENT = 7.0;
const SC = 2.0;          // about 1.5 times the 1.35 of the hand it replaces ("one and a half times bigger")
const HOLD_AT = 6.04, HOLD_FOR = 0.36;   // the dead stop at the glass, in the script's clock
// D122.7 (Robin, 6 Dec, note 224128: "take away any of the freezes"): instead of the dead stop the script's clock
// slows from HOLD_AT over DIP seconds, to about three tenths of its pace at the middle, and loses the same HOLD_FOR
// seconds, so everything after it (the pull, its scrape, the settle) keeps its time; the settle and the grown
// fingers ease where they went in held steps, and the grown fingers feel about continuously where they moved on
// held frames. ?decide=D122.7:alt is the old stop and steps.
const D122_7 = chosen('D122.7'), DIP = 0.77;
// each finger feeling about at a slow swing (at 2 Hz and over, a finger's bend reads as a shiver at the 30 poses
// a second it is judged at), each neighbour about half a swing from the next and no two in step
const FEEL_HZ = 1.2, FEEL_PH = [0, 3.1, 0.5, 3.6, 1.0];
// seconds each finger's curl runs behind the script's: neighbours far apart, so no two close together
const RIPPLE = [0.04, 0, 0.1, 0.02, 0.12];
const ROLL = 0.06;   // seconds each hinge runs behind the one nearer the knuckle
// when a tap's tick sounds: as the fingertip lands, which is its ripple and the roll out to the tip behind the
// script's beat, and a little more for the springs (the thumb has one hinge fewer)
const TIP_LATE = (f) => RIPPLE[f] + ROLL * (f === 0 ? 1 : 2) + 0.04;

export default {
  name: 'The fingers',
  presentFor: PRESENT,
  // a replay starts just before the twitch, so the hand jerks out of the curl it was clicked in
  replayFrom: 0.02,

  build(kit) {
    const { THREE, PALETTE, lerp, blend, motion: M } = kit;
    const r = kit.rng(707);
    const root = new THREE.Group();
    const D = kit.cavity.d, w2 = kit.cavity.w / 2, h2 = kit.cavity.h / 2;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const XL = V(1, 0, 0), YL = V(0, 1, 0), ZL = V(0, 0, 1);
    const clamp01 = (x) => Math.max(0, Math.min(1, x));
    const DEG = Math.PI / 180;

    // ---- Where it rests: on the chair's seat, or where a seat would be.
    const chair = kit.interior && kit.interior.prop ? kit.interior.prop('chair') : null;
    const seat = V(0.04, -0.33, -0.74);
    if (chair) seat.set(chair.p.x, chair.p.y + chair.r * 0.03 + 0.05, chair.p.z);
    seat.x = Math.max(-w2 + 0.3, Math.min(w2 - 0.25, seat.x));
    seat.y = Math.max(-h2 + 0.06, Math.min(0, seat.y));
    seat.z = Math.max(-D + 0.45, Math.min(-0.45, seat.z));

    // ---- The skeleton, in the hand's frame: wrist at the origin, fingers along +y, the back of the hand
    // towards +z, the thumb on -x. Metacarpal base and head, then the phalanges, each shorter than the one
    // before; the middle finger longest, the little finger shortest. `w`: how each joint shares a curl.
    const FING = [
      { base: V(-0.06, 0.03, -0.012), head: V(-0.15, 0.165, -0.045), len: [0.12, 0.085], r: 0.018, fan: -0.6, w: [0.5, 0.85], rate: 9 },
      { base: V(-0.035, 0.065, 0), head: V(-0.112, 0.315, 0.004), len: [0.165, 0.1, 0.068], r: 0.0155, fan: -0.28, w: [0.6, 0.8, 0.55], rate: 13 },
      { base: V(-0.008, 0.07, 0.002), head: V(-0.036, 0.335, 0.008), len: [0.185, 0.115, 0.074], r: 0.0165, fan: 0, w: [0.55, 0.85, 0.6], rate: 7 },
      { base: V(0.02, 0.065, 0), head: V(0.04, 0.31, 0.004), len: [0.172, 0.105, 0.07], r: 0.015, fan: 0.26, w: [0.65, 0.75, 0.5], rate: 11 },
      { base: V(0.045, 0.055, -0.004), head: V(0.112, 0.268, -0.006), len: [0.135, 0.078, 0.062], r: 0.013, fan: 0.5, w: [0.6, 0.8, 0.6], rate: 8 },
    ];
    const NAMES = ['thumb', 'index', 'middle', 'ring', 'little'];
    const THUMB = V(-0.5, 0.78, -0.36).normalize();
    const NF = FING.length;
    const fingers = FING.map((F, i) => {
      const md = F.head.clone().sub(F.base).normalize(), ang = i === 0 ? 0 : Math.atan2(-md.x, md.y);
      const bones = [F.head.distanceTo(F.base), ...F.len];   // in the hand's frame (times the scale in the world)
      const n = bones.length;   // 4 in a finger (metacarpal and three phalanges), 3 in the thumb
      return { i, F, md, ang, bones, n, r0: F.r * SC, J: Array.from({ length: n + 1 }, () => V(0, 0, 0)),
        G: Array.from({ length: n + 1 }, () => V(0, 0, 0)), tipD: V(0, 1, 0), tipA: V(1, 0, 0), grown: [] };
    });
    // fingers grown from the fingertips: two to four on each, each two or three phalanges of its own length,
    // fanned across the fingertip so they leave it splayed (the chains keep them apart from there)
    const grown = [];
    for (const f of fingers) {
      const n = 2 + Math.floor(r() * 3);
      for (let j = 0; j < n; j++) {
        const ph = r() < 0.5 ? 2 : 3, total = r.range(0.05, 0.17), u = j / (n - 1) - 0.5;
        const share = ph === 2 ? [0.58, 0.42] : [0.46, 0.32, 0.22];
        const g = {
          parent: f, k: grown.length, ph,
          bones: [0, ...share.map((x) => x * total)],          // bone 0 is the stub that leaves the pad
          r0: r.range(0.0095, 0.0115) * SC,
          fan: u * r.range(1.3, 1.7) + r.range(-0.08, 0.08), lift: r.range(-0.3, 0.3),
          grow0: r.range(1.05, 1.45), shrink0: r.range(6.06, 6.16), seed: 300 + grown.length, rate: 6 + Math.floor(r() * 7),
          J: Array.from({ length: ph + 2 }, () => V(0, 0, 0)), g: 0, on: false,
        };
        f.grown.push(g); grown.push(g);
      }
    }
    const CARP = [[-0.055, 0.012], [-0.02, 0.006], [0.015, 0.006], [0.048, 0.012], [-0.05, 0.045], [-0.017, 0.05], [0.017, 0.05], [0.046, 0.044]]
      .map(([x, y], k) => ({ p: V(x, y, 0), r: [0.019, 0.02, 0.019, 0.017, 0.017, 0.019, 0.019, 0.017][k] }));

    // ---- Surfaces: old bone, darker at the joints, the grown fingers wet at the tips.
    const MAT = makeMaterials(kit);
    const boneHex = blend(PALETTE.bone, PALETTE.grey, 0.25), jointHex = blend(boneHex, PALETTE.ink, 0.38);
    const boneMat = MAT.make('bone', boneHex, { under: jointHex, rim: 0.3 });
    const wetMat = MAT.make('bone', blend(boneHex, PALETTE.ink, 0.12), { under: blend(boneHex, PALETTE.ink, 0.5), rough: 0.3, rim: 0.6, rimPow: 4 });
    const carpMat = MAT.make('bone', blend(boneHex, PALETTE.ink, 0.16), { rough: 0.7 });
    // a knob at every joint (u = k/n on a jointed rod) and the shaft thin between; darker where it knobs
    const bump = (u, n, wd) => { let b = 0; for (let k = 1; k < n; k++) b = Math.max(b, 1 - Math.min(1, Math.abs(u - k / n) / wd)); return b * b * (3 - 2 * b); };
    const knobbed = (r0, n, taper) => (u) => r0 * (1 - taper * u) * (0.78 + 0.5 * bump(u, n, (0.5 / n) * 0.45) + (u < 0.04 ? 0.3 * (1 - u / 0.04) : 0));
    const darkAt = (n) => (u) => bump(u, n, (0.5 / n) * 0.5);

    const rig = makeRig(kit, { radial: 9 });
    for (const f of fingers) f.rod = rig.rod(f.n, { radius: knobbed(f.r0, f.n, 0.35), rings: 5, cap: 'point', capLen: 0.55, jointed: true, under: darkAt(f.n) });
    const arms = [0, 1].map((a) => rig.rod(4, { radius: (u) => (0.0135 + 0.009 * kit.smooth(0.82, 1, u) + 0.006 * (1 - kit.smooth(0, 0.08, u))) * SC * (a ? 0.82 : 1), rings: 3, cap: 'round', capLen: 0.2 }));
    const skin = rig.build(boneMat);
    const grig = makeRig(kit, { radial: 7 });
    for (const g of grown) g.rod = grig.rod(g.ph + 1, { radius: knobbed(g.r0, g.ph + 1, 0.4), rings: 4, cap: 'point', capLen: 0.7, jointed: true, under: (u) => Math.max(darkAt(g.ph + 1)(u), kit.smooth(0.75, 1, u)) });
    const gskin = grig.build(wetMat);
    const carp = kit.instanced(new THREE.SphereGeometry(1, 12, 8), carpMat, CARP.length);
    for (const x of [skin, gskin, carp]) { x.frustumCulled = false; root.add(x); }

    // ---- The performance, written down. W the wrist; Y where the fingers point; Z the back of the hand;
    // curl (0 open, 1 closed) and spread; tap0..tap4 each finger's taps (added to its curl: down fast,
    // lifted slowly). Times are the script's clock, which falls HOLD_FOR behind at HOLD_AT (slowing, D122.7; dead, alt).
    // the static form: the wrist against the back wall, the palm level over the seat, every finger folded
    // tight under it so the fingertips rest on the seat (a hand this size lies flat only out of the box)
    // (it points along the line of sight from the calendar's own view of this door, so the folded fingers are
    // seen end on, each its own column, rather than as hooks across each other)
    const yS = V(0.3, -0.04, 1).normalize(), zS = V(0, 1, 0.04);
    const STATIC = { W: V(seat.x * 0.6 - 0.2, seat.y + 0.33, -D + 0.17), Y: yS.clone(), Z: zS.clone(), curl: 1.0, spread: 0 };
    const tapBeat = (at, f, depth, glass = false) => [
      { at, dur: 0.035, how: 'strike', set: { [`tap${f}`]: depth }, cue: ['tick', { finger: f, strength: glass ? 0.32 : 0.26, bulk: 0.1, glass }], cueAt: TIP_LATE(f) },
      { at: at + 0.1, dur: 0.26, how: 'creep', set: { [`tap${f}`]: 0 } },
    ];
    const script = makeBeats({
      init: { W: STATIC.W.toArray(), Y: STATIC.Y.toArray(), Z: STATIC.Z.toArray(), curl: STATIC.curl, spread: STATIC.spread, tap0: 0, tap1: 0, tap2: 0, tap3: 0, tap4: 0 },
      beats: [
        // it twitches: the fingers jerk open and close again
        { at: 0.02, dur: 0.06, how: 'snap', set: { curl: 0.8 }, cue: ['creak', { strength: 0.35, bulk: 0.45 }] },
        { at: 0.1, dur: 0.14, how: 'strike', set: { curl: 0.92 } },
        // rises off the seat and creeps to the opening on its fingertips
        { at: 0.24, dur: 0.76, how: 'creep', set: { W: [0.14, -0.16, -0.36], Y: [0.04, -0.12, 1], Z: [0, 1, 0.12], curl: 0.42, spread: 1 } },
        // two fingertips reach ahead and plant, each with a tick: the gait
        ...tapBeat(0.42, 3, -0.3), ...tapBeat(0.7, 1, -0.3),
        // out with its back to the viewer, turned a little so it reads as a hand
        { at: 1.0, dur: 0.42, how: 'lunge', set: { W: [0.04, -0.16, 0.3], Y: [0.28, 0.94, 0.14], Z: [-0.24, -0.1, 1], curl: 0.1, spread: 1 }, cue: ['creak', { strength: 0.3, bulk: 0.5 }], cueAt: 0.03 },
        // its fingertips land on the face, and it starts to drag them
        { at: 1.6, cue: ['scrape', { strength: 0.2, bulk: 0.3 }] },
        // searches right: over the face, fingers laid towards it, sliding along as it taps
        { at: 1.62, dur: 0.5, how: 'creep', set: { W: [0.48, 0.0, 0.34], Y: [1, 0.1, -0.22], Z: [0.22, 0.08, 1], curl: 0.22, spread: 0.85 } },
        { at: 2.12, dur: 0.78, how: 'creep', set: { W: [0.56, -0.08, 0.31] } },
        ...tapBeat(2.2, 4, 0.5), ...tapBeat(2.46, 2, 0.45), ...tapBeat(2.74, 3, 0.5),
        // pulls back from the window
        { at: 2.94, dur: 0.26, how: 'lunge', set: { W: [0.14, -0.06, 0.52], Y: [0.55, 0.83, 0.1], Z: [0, 0, 1], curl: 0.32, spread: 0.5 }, cue: ['creak', { strength: 0.25, bulk: 0.4 }], cueAt: 0.08 },
        // and comes at it again, closer
        { at: 3.24, dur: 0.34, how: 'lunge', set: { W: [0.12, -0.08, 0.98], Y: [0.1, 1, 0.06], Z: [0.15, 0, 1], curl: 0.06, spread: 1 }, cue: ['creak', { strength: 0.3, bulk: 0.5 }] },
        { at: 3.58, dur: 0.24, how: 'creep', set: { W: [0.09, -0.06, 1.02] } },
        // the flip, palm out, in two held-step halves: a pitch about the knuckles, fingertips jabbed at the
        // viewer and then hung down, so the fingers keep their order across the screen
        { at: 3.86, dur: 0.09, how: 'snap', set: { Y: [0.04, 0.1, 1], Z: [0.15, -1, 0.1], curl: 0.08 }, cue: ['snap', { strength: 0.5, bulk: 0.5 }], cueAt: 0.12 },
        { at: 4.06, dur: 0.09, how: 'snap', set: { Y: [0, -1, 0.06], Z: [-0.15, 0, -1], curl: 0.06 }, cue: ['snap', { strength: 0.45, bulk: 0.5 }], cueAt: 0.03 },
        // searches left, palm out: the fingers held off the face, each straightening to touch it
        // (D122.7: a tenth slower, ending at the same time, so the motion lab stops reading its peak as a snap)
        { at: 4.26, dur: D122_7 ? 0.55 : 0.5, how: 'creep', set: { W: [-0.5, -0.02, 0.38], Y: [-1, 0.12, -0.3], Z: [0.28, 0.05, -1], curl: 0.45, spread: 0.9 } },
        { at: D122_7 ? 4.81 : 4.76, dur: D122_7 ? 0.75 : 0.8, how: 'creep', set: { W: [-0.56, -0.1, 0.35] } },
        ...tapBeat(4.9, 1, -0.42), ...tapBeat(5.24, 3, -0.45),
        // right up to the viewer, splayed, and two taps on the inside of the glass; then it stops dead
        { at: 5.6, dur: 0.28, how: 'lunge', set: { W: [0.0, -0.26, 1.3], Y: [0, 1, 0.12], Z: [0, 0.12, -1], curl: 0.0, spread: 1 }, cue: ['thud', { strength: 0.45, bulk: 0.6 }], cueAt: 0.22 },
        { at: 5.68, cue: ['creak', { strength: 0.3, bulk: 0.5 }] },
        ...tapBeat(5.9, 2, 0.45, true), ...tapBeat(HOLD_AT - 0.035, 3, 0.5, true),
        { at: HOLD_AT, hold: HOLD_FOR },
        // pulled back in: the grown fingers first, then the hand, slowly and then all at once
        { at: 6.12, dur: 0.52, how: 'jhk', set: { W: [0.02, -0.2, -0.42], Y: [0.1, -0.12, 1], Z: [0, 1, -0.05], curl: 0.6, spread: 0.5 }, cue: ['scrape', { strength: 0.35, bulk: 0.4 }], cueAt: 0.47 },
        // D122.7: the "all at once" is a quick move, and a scrape is not counted as its cue; a jerk on its frame
        ...(D122_7 ? [{ at: 6.62, cue: ['jerk', { strength: 0.4, bulk: 0.35 }] }] : []),
      ],
    });
    const sm = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
    const clock = D122_7 ? (t) => t - HOLD_FOR * sm((t - HOLD_AT) / DIP) : M.freeze([[HOLD_AT, HOLD_FOR]]);
    // the settle, from where it was pulled to the seat: one ease (D122.7), or fourteen held steps (alt)
    const settleK = (x) => (D122_7 ? sm(x) : M.steps(clamp01(x), 14));

    // ---- Kinematics: the hand's frame, then each finger hinged at its joints.
    const qx = V(0, 0, 0), qy = V(0, 0, 0), qz = V(0, 0, 0), qm = new THREE.Matrix4();
    const quatOf = (y, z, out) => {
      qy.copy(y).normalize(); qx.crossVectors(qy, z).normalize(); qz.crossVectors(qx, qy);
      return out.setFromRotationMatrix(qm.makeBasis(qx, qy, qz));
    };
    const stage = makeStage(kit);
    const P = { W: V(0, 0, 0), q: new THREE.Quaternion(), curl: 0, spread: 0, s: SC };
    const L = { W: V(0, 0, 0), q: new THREE.Quaternion(), curl: 0, spread: 0 };
    const HELD = { W: V(0, 0, 0), q: new THREE.Quaternion(), curl: 0, spread: 0 };
    const Sq = quatOf(STATIC.Y, STATIC.Z, new THREE.Quaternion());
    const ay = V(0, 0, 0), az = V(0, 0, 0), qa = new THREE.Quaternion(), Mh = new THREE.Matrix4(), SCV = V(1, 1, 1);
    const d0 = V(0, 0, 0), dd = V(0, 0, 0), ax = V(0, 0, 0), nn = V(0, 0, 0), p = V(0, 0, 0), pc0 = V(0, 0, 0), aim = V(0, 0, 0);
    const curls = new Float64Array(NF);
    const ga = [0, 0, 0];
    const hinge = (a) => Math.max(-10 * DEG, Math.min(100 * DEG, a));
    // each finger feels about on its own: a slow swing, neighbours bending opposite ways, and a slow noise
    function feel(i, tc, amp) {
      return amp * (0.3 * kit.noise1(tc * 1.1 + i * 3.1, 90 + i) + 0.7 * Math.sin(tc * 2 * Math.PI * FEEL_HZ + FEEL_PH[i]));
    }
    let ctx = { staticPose: true, woke: null, fs: 0, pointer: null, t: 0, tc: 0, scale: 1 };
    let poseX = null;   // the sprung wrist and axes this frame (null: straight from the script)

    /** The hand at script time tc (and real time t for the settle): wrist, orientation, curls. Pure in its inputs. */
    function handAt(tc, t, out) {
      const c = ctx;
      if (c.staticPose) {
        out.W.copy(STATIC.W); out.q.copy(Sq); out.curl = STATIC.curl; out.spread = STATIC.spread;
        if (c.woke) {
          // the fingers loosen and the hand turns about its palm towards the pointer
          pc0.set(0, 0.18 * SC, 0).applyQuaternion(out.q).add(out.W);
          qa.setFromAxisAngle(YL, c.woke.yaw * 0.35);
          out.W.sub(pc0).applyQuaternion(qa).add(pc0); out.q.premultiply(qa);
          out.curl -= 0.1 * c.woke.wake;
        }
        out.s = SC;
        return out;
      }
      if (poseX) { L.W.set(poseX[0], poseX[1], poseX[2]); ay.set(poseX[3], poseX[4], poseX[5]); az.set(poseX[6], poseX[7], poseX[8]); }
      else { L.W.fromArray(script.get('W', tc, ga)); ay.fromArray(script.get('Y', tc, ga)); az.fromArray(script.get('Z', tc, ga)); }
      quatOf(ay, az, L.q);
      L.curl = script.get('curl', tc); L.spread = script.get('spread', tc);
      // while out it is never quite still: a slow wander on the script's clock (slowed at the glass, D122.7; held
      // still in the alt's dead stop)
      const out1 = kit.smooth(1.2, 1.6, tc) * (1 - kit.smooth(6.1, 6.3, tc));
      L.W.x += out1 * 0.03 * kit.noise1(tc * 0.9, 71); L.W.y += out1 * 0.025 * kit.noise1(tc * 0.8, 72); L.W.z += out1 * 0.035 * kit.noise1(tc * 0.7, 73);
      // the twitch on the seat
      L.W.y += (M.snap(tc, 0.03, 0.05, 2) - M.snap(tc, 0.12, 0.05, 2)) * 0.03;
      // close to the glass it drifts towards the pointer
      if (c.pointer && tc > 5.6 && tc < 6.3) {
        const k = kit.smooth(5.6, 5.85, tc) * (1 - kit.smooth(6.12, 6.3, tc));
        aim.set(Math.max(-0.3, Math.min(0.3, c.pointer.x)), Math.max(-0.45, Math.min(0.05, c.pointer.y - 0.35)), 0);
        L.W.x += (aim.x - L.W.x) * 0.3 * k; L.W.y += (aim.y - L.W.y) * 0.3 * k;
      }
      // the settle: from where it was pulled to the seat; a replay: out of the form it was clicked in
      const kk = settleK((t - PRESENT) / 1.6);
      out.W.lerpVectors(L.W, STATIC.W, kk); out.q.slerpQuaternions(L.q, Sq, kk);
      out.curl = lerp(L.curl, STATIC.curl, kk); out.spread = lerp(L.spread, STATIC.spread, kk);
      if (c.fs > 0) { out.W.lerp(HELD.W, c.fs); out.q.slerp(HELD.q, c.fs); out.curl = lerp(out.curl, HELD.curl, c.fs); out.spread = lerp(out.spread, HELD.spread, c.fs); }
      out.s = SC * c.scale;
      return out;
    }

    /** Every main finger's joints at script time tc, in the world (written into f.G). */
    function fingersAt(tc, t) {
      handAt(tc, t, P);
      const c = ctx, live = c.staticPose ? 0 : (1 - settleK((t - PRESENT) / 1.6)) * (1 - c.fs);
      const creep = kit.smooth(0.2, 0.35, tc) * (1 - kit.smooth(0.95, 1.15, tc));
      const amp = 0.08 + 0.14 * creep + 0.36 * kit.smooth(1.2, 1.6, tc);
      SCV.setScalar(P.s); Mh.compose(P.W, P.q, SCV);
      for (const f of fingers) {
        const F = f.F, i = f.i;
        // (the thumb folds about half as far: it closes beside the index, not across it)
        // once out of the box the fingers close and open one after another, the little finger first (a ripple,
        // as fingers drum), never all at once
        // and each finger bends from the knuckle out, every hinge a little after the one before it (a curl rolls
        // along the finger, so the tip trails its base)
        const on = live * kit.smooth(0.2, 0.4, tc);
        const curlAt = (b) => {
          const late = on * (RIPPLE[i] + ROLL * (b - 1)), tl = Math.max(0, tc - late);
          const cu = late > 0 ? P.curl + script.get('curl', tl) - script.get('curl', tc) : P.curl;
          return (i === 0 ? 0.55 : 1) * (cu + live * (kit.smooth(0.2, 0.5, tl) * feel(i, tl, amp) + script.get(`tap${i}`, tl)));
        };
        curls[i] = curlAt(1);
        const m = f.G;
        // the metacarpal is fixed in the palm; the finger spreads from its head and bends at each hinge
        m[0].copy(F.base); m[1].copy(F.head);
        // spread: 0 the fingers laid side by side, parallel; 1 splayed, each turned out past its metacarpal's own
        // line by its fan (a turn about the back's normal: + turns +y towards -x, the thumb's side)
        d0.copy(i === 0 ? THUMB : YL).applyAxisAngle(ZL, (f.ang - 1.3 * F.fan) * P.spread);
        ax.crossVectors(d0, ZL).normalize();
        let cum = 0; p.copy(F.head);
        for (let b = 1; b < f.n; b++) {
          cum += hinge((b === 1 ? curls[i] : curlAt(b)) * F.w[b - 1] * 100 * DEG);
          dd.copy(d0).applyQuaternion(qa.setFromAxisAngle(ax, -cum));
          p.addScaledVector(dd, f.bones[b]);
          m[b + 1].copy(p);
        }
        for (const q of m) q.applyMatrix4(Mh);
      }
    }

    // the springs: each finger's joints past the knuckle, stiff to soft towards the tip, and the forearm's middle
    const OMEGA = [60, 40, 28];
    const sprIdx = [];   // [finger, joint] per spring triple
    for (const f of fingers) for (let k = 2; k <= f.n; k++) sprIdx.push([f.i, k]);
    const NS = sprIdx.length;
    const omegas = [];
    for (const [i, k] of sprIdx) { const w = OMEGA[Math.min(2, k - 2 + (fingers[i].n === 3 ? 1 : 0))] * (0.9 + 0.05 * i); omegas.push(w, w, w); }
    omegas.push(14, 14, 14, 9, 9, 9);   // the forearm's two middle points
    const springs = makeSprings(NS * 3 + 6, { omega: omegas });
    // where the arm comes out of the dark: just behind the static wrist, so the resting hand shows no forearm
    // lying across its own folded fingers
    const A0 = V(Math.max(-w2 + 0.1, Math.min(w2 - 0.1, seat.x * 0.6 - 0.2)), Math.max(-h2 + 0.08, Math.min(h2 - 0.08, seat.y + 0.31)), -D + 0.1);
    // Decision D66: a hole in the back wall where the forearm starts (the room's damage, as day 4's hole is
    // made), standing open from the first frame: nothing bursts. The two bones run back into its dark; the
    // rest of the arm is where it was.
    const HOLE = chosen('D66') ? { x: A0.x, y: A0.y, R: 0.1, crack: 0.09 } : null;
    if (HOLE) root.userData.through = () => [{ x: HOLE.x, y: HOLE.y, r: HOLE.R * 0.8 }];
    const O = V(0, 0, 0), wr = V(0, 0, 0), handX = V(0, 0, 0), tq = V(0, 0, 0), mid = [V(0, 0, 0), V(0, 0, 0)];
    function armMid(out0, out1) {
      // the forearm from the back of the box, through the opening when the hand is out, to the wrist
      wr.copy(P.W);
      const o = kit.smooth(-0.2, 0.08, wr.z);
      O.set(Math.max(-0.28, Math.min(0.28, wr.x * 0.6)), Math.max(-0.28, Math.min(0.28, wr.y * 0.6)), -0.06);
      out1.lerpVectors(A0, wr, 0.7).lerp(O, o);
      out0.lerpVectors(A0, out1, 0.5);
    }
    // the hand's own pose (the wrist and its two axes) on a spring: the palm turns with weight and the fingers
    // ride it, so a fast turn never flops all five over together like a rubber glove
    const poseSpr = makeSprings(9, { omega: 24 });
    const poseGoal = (tt, g) => {
      script.get('W', tt, ga); g[0] = ga[0]; g[1] = ga[1]; g[2] = ga[2];
      script.get('Y', tt, ga); g[3] = ga[0]; g[4] = ga[1]; g[5] = ga[2];
      script.get('Z', tt, ga); g[6] = ga[0]; g[7] = ga[1]; g[8] = ga[2];
    };
    // the fingers' springs work in the palm's frame: each finger lags its own bending (the curl rolling out to
    // the tip, the taps), not the palm's turning
    const MhI = new THREE.Matrix4(), gl = V(0, 0, 0);
    const goal = (tc, g) => {
      fingersAt(tc, tc + (ctx.t - ctx.tc));
      MhI.copy(Mh).invert();
      let o = 0;
      for (const [i, k] of sprIdx) { gl.copy(fingers[i].G[k]).applyMatrix4(MhI); g[o++] = gl.x; g[o++] = gl.y; g[o++] = gl.z; }
      armMid(mid[0], mid[1]);
      for (const q of mid) { g[o++] = q.x; g[o++] = q.y; g[o++] = q.z; }
    };

    // ---- Chains: no finger through another. The main fingers bend round each other first, from the
    // knuckle out; then the grown fingers round them and round each other. The knuckle row is the collar:
    // the fingers leave the palm side by side there.
    const knA = V(0, 0, 0), knB = V(0, 0, 0), collar = { c: knA, c2: knB, r: 0.03 * SC };
    const sk = () => P.s / SC;
    const padR = (f) => f.r0 * 0.95 * sk();
    const fRad = (f, c) => f.r0 * (1 - 0.35 * ((c + 1) / f.n)) * 0.95 * sk();
    const chMain = makeChains({ margin: 0.004, iterations: 8, tip: 0.5, collar, ramp: 0.03, carry: 0.08 });
    const chAll = makeChains({ margin: 0.004, iterations: 8, tip: 0.6, collar, ramp: 0.03, carry: 0.08, slide: true });
    for (const f of fingers) {
      f.cp = f.J.slice(1);   // knuckle to tip
      const m = f.cp.length;
      f.ch = chMain.add({ pts: f.cp, radius: (c) => fRad(f, c), give: (c) => c / (m - 1), curved: false,
        head: { radius: () => padR(f), ahead: () => 0.4 * padR(f), back: 1 } });
      // in the second pass the main fingers are fixed and the grown fingers do the bending; where a main finger
      // pins a grown one against the face (`firm`, how hard by bone), the grown one rides up over it instead
      f.ob = chAll.add({ pts: f.cp, radius: (c) => fRad(f, c), give: () => 0, curved: false, firm: (c) => Math.min(1, c / (m - 1)),
        head: { radius: () => padR(f), ahead: () => 0.4 * padR(f), back: 1 } });
    }
    const gRad = (g, c) => g.r0 * (1 - 0.4 * (c / (g.ph + 1))) * Math.min(1, 0.45 + g.g) * sk();
    for (const g of grown) {
      const m = g.J.length;
      g.ch = chAll.add({ pts: g.J, radius: (c) => gRad(g, c), give: (c) => (c === 0 ? 0 : (0.3 + c) / (m - 0.7)), curved: false, from: 1, root: g.parent.ob,
        head: { radius: () => gRad(g, m - 1) * 0.8, ahead: () => 0.3 * gRad(g, m - 1), back: 1 } });
    }

    // the grown fingers: out, each in its own time, back in before the hand is pulled; in one ease each way
    // (D122.7), or in three jerks (alt)
    const SUBW = [0.3, 0.45, 0.45];
    const growK = (x) => (D122_7 ? sm(x) : M.steps(x, 3));
    function growAt(g, tc, live) {
      const up = growK((tc - g.grow0) / 0.3), dn = growK((tc - g.shrink0) / 0.16);
      return lerp(0.22, 1, ctx.staticPose ? 0 : up * (1 - dn) * live);
    }
    function poseGrown(tc, live) {
      const s = P.s;
      for (const g of grown) {
        const f = g.parent, tip = f.J[f.n];
        g.g = growAt(g, tc, live);
        // the fingertip's own frame: along its last bone, its hinge axis, and across
        f.tipD.subVectors(f.J[f.n], f.J[f.n - 1]).normalize();
        f.tipA.crossVectors(f.tipD, p.copy(ZL).applyQuaternion(P.q)).normalize();
        nn.crossVectors(f.tipA, f.tipD).normalize();
        d0.copy(f.tipD).applyAxisAngle(nn, g.fan * (0.6 + 0.4 * P.spread)).applyAxisAngle(f.tipA, g.lift);
        // a pad pressed to the face: the finger grows out along the face, never down into it
        if (P.W.z > -0.15 && (Math.abs(tip.x) > w2 || Math.abs(tip.y) > h2)) {
          const lo = -1 + 1.3 * Math.min(1, Math.max(0, (0.09 - tip.z) / 0.05)), h = Math.hypot(d0.x, d0.y);
          if (d0.z < lo && h > 1e-6) { const k = Math.sqrt(1 - lo * lo) / h; d0.set(d0.x * k, d0.y * k, lo); }
        }
        ax.crossVectors(d0, nn).normalize();
        // each feels about on its own clock: continuously (D122.7), or on held frames, R a second (alt)
        const R = g.rate, q = D122_7 ? tc + (g.k * 0.37) / R : Math.floor(tc * R + g.k * 0.37) / R;
        const bend = lerp(0.55, 0.12, live) + live * 0.25 * kit.noise1(q * 2.2, g.seed) - (ctx.woke ? 0.2 * ctx.woke.wake : 0);
        g.J[0].copy(tip);
        // the stub leaves the pad straight out, clear of it, before the first joint
        g.J[1].copy(tip).addScaledVector(d0, padR(f) + (g.r0 + 0.006) * sk());
        p.copy(g.J[1]);
        let cum = 0;
        for (let b = 1; b <= g.ph; b++) {
          cum += hinge(bend * SUBW[b - 1] * 100 * DEG);
          dd.copy(d0).applyQuaternion(qa.setFromAxisAngle(ax, -cum));
          p.addScaledVector(dd, g.bones[b] * g.g * s);
          g.J[b + 1].copy(p);
        }
        g.on = g.g >= 0.45;
      }
    }

    // a joint pressed past the face outside the opening lies on it (keepOut alone would pull it into the box);
    // while the wrist is still in the box, a joint past a wall is only kept in by keepOut (lifting it onto the
    // face would be a jump of the box's depth in a frame)
    const rest = (q, rr) => { if (P.W.z > -0.15 && (Math.abs(q.x) > w2 || Math.abs(q.y) > h2) && q.z < rr) q.z = rr; };
    function lip(J, rad, n) {
      // a bone from the face to over the opening stays above the lip rather than cutting its corner
      for (let k = 1; k < n; k++) {
        const A = J[k - 1], B = J[k], rr = rad(k);
        const oA = Math.abs(A.x) > w2 || Math.abs(A.y) > h2, oB = Math.abs(B.x) > w2 || Math.abs(B.y) > h2;
        if (oA !== oB) { if (A.z < rr) A.z = rr; if (B.z < rr) B.z = rr; }
      }
    }
    // the bones keep their lengths: each joint back onto its bone's length from the one before
    const fix = (J, from, n, len) => {
      for (let k = from; k < n; k++) { dd.subVectors(J[k], J[k - 1]); const l = dd.length() || 1; J[k].copy(J[k - 1]).addScaledVector(dd, len(k) / l); }
    };

    // ---- Sound, waking, probe.
    let heard = -1, lastTick = -1e9, lastK = 0;
    const palmC = V(0, 0, 0), carpW = CARP.map(() => V(0, 0, 0));
    const armPts = [0, 1].map(() => [0, 1, 2, 3, 4].map(() => V(0, 0, 0)));
    const spine = [0, 1, 2, 3, 4].map(() => V(0, 0, 0));
    let woke = null, probe = {};
    const prevG = grown.map(() => 0);
    const aimF = kit.follow({ hold: 0.5, cut: 0.7, rate: 0.9 });
    const gp = V(0, 0, 0), cm = new THREE.Matrix4(), cs = V(1, 1, 1);
    const D9 = chosen('D9'), D14 = chosen('D14');
    root.userData.probe = () => probe;
    root.userData.exempt = D9 ? [{ name: 'grown fingers', why: 'Decision D9: the motion checks measure the five main fingers; the fingers grown from the fingertips are measured by the chain check instead', checked: 'tools/chains.mjs: no grown finger inside another, a main finger or itself' }] : [];
    // a finger is measured from its knuckle, where it leaves the palm: the metacarpals lie bound side by side
    // in the palm, one body with it (the carpus part), and from the knuckle out it moves as a limb of its own
    // (sampled at the middle of the first phalanx as well, so a finger is measured at as many points as the
    // bouquet's stalks)
    const fb = V(0, 0, 0);
    const fingerProbe = (f) => [[f.J[1].x, f.J[1].y, f.J[1].z, f.rod.frameAt(1 / f.n).r],
      [...fb.lerpVectors(f.J[1], f.J[2], 0.5).toArray(), f.rod.frameAt(1.5 / f.n).r],
      ...f.J.slice(2).map((q, k) => [q.x, q.y, q.z, f.rod.frameAt(Math.min(1, (k + 2) / f.n)).r])];
    root.userData.parts = [
      { name: 'forearm', group: 'hand', objects: [skin], probe: () => spine.map((q, k) => [q.x, q.y, q.z, (k < 4 ? 0.024 : 0.03) * P.s]) },
      { name: 'carpus', group: 'hand', objects: [carp], probe: () => [0, 3, 6].map((j) => [carpW[j].x, carpW[j].y, carpW[j].z, CARP[j].r * P.s]) },
      ...fingers.map((f) => ({ name: NAMES[f.i], ...(D14 ? { group: 'fingers', frame: () => [P.q.x, P.q.y, P.q.z, P.q.w] } : {}), objects: [skin], probe: () => fingerProbe(f) })),
      ...(D9 ? [] : grown.map((g) => ({ name: `${NAMES[g.parent.i]} grown ${g.parent.grown.indexOf(g) + 1}`, objects: [gskin],
        probe: () => g.J.slice(1).map((q, k) => [q.x, q.y, q.z, g.on ? gRad(g, k + 1) : 0]) }))),
    ];
    // the fingers as chains, for tools/chains.mjs: every main finger from the knuckle out, with its pad, and
    // every grown finger that is out (a stub is inside its fingertip's pad), each rooted at its fingertip
    const col = () => [knA.x, knA.y, knA.z, knB.x, knB.y, knB.z, collar.r];
    root.userData.chains = () => [
      ...fingers.map((f) => ({ name: NAMES[f.i], collar: col(), pts: f.cp.map((q, c) => [q.x, q.y, q.z, fRad(f, c)]), head: [f.ob.hp.x, f.ob.hp.y, f.ob.hp.z, padR(f)] })),
      ...grown.filter((g) => g.on).map((g) => ({ name: `${NAMES[g.parent.i]} grown ${g.parent.grown.indexOf(g) + 1}`, collar: col(), from: 1,
        pts: g.J.map((q, c) => [q.x, q.y, q.z, gRad(g, c)]), head: [g.ch.hp.x, g.ch.hp.y, g.ch.hp.z, gRad(g, g.J.length - 1) * 0.8] })),
    ];

    const lens = (f) => (k) => f.bones[k - 1] * P.s;
    const girth = () => P.s / SC;
    return {
      root,
      update(s) {
        if (HOLE) kit.interior?.damage?.set(0, HOLE.x, HOLE.y, HOLE.R, HOLE.crack);
        const staticPose = s.phase === 'static';
        const t = staticPose ? 0 : s.t;
        const tc = staticPose ? 0 : clock(t);
        const kk = staticPose ? 1 : settleK(s.settle || 0);
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const live = staticPose ? 0 : (1 - kk) * (1 - fs);
        const press = staticPose || woke ? 0 : 0.6 * (1 - kk);
        // narrow screens: out of the room, the whole hand kept in the frame (decision D8)
        let scale = 1;
        ctx = { staticPose, woke, fs, pointer: s.pointerNow || null, t, tc, scale };
        if (!staticPose) {
          const cam = stage.view();
          if (cam.aspect < 1) { handAt(tc, t, P); scale = lerp(1, Math.min(1, stage.fitView(P.W, 0.75 * SC)), kit.smooth(0, 0.3, P.W.z)); ctx.scale = scale; }
        }

        // the fingers' joints on their springs, then back onto their bones' lengths
        poseX = staticPose ? poseSpr.rest(0, poseGoal) : poseSpr.advance(tc, poseGoal);
        const x = staticPose ? springs.rest(0, goal) : springs.advance(tc, goal);
        fingersAt(tc, t);
        let o = 0;
        for (const f of fingers) { f.J[0].copy(f.G[0]); f.J[1].copy(f.G[1]); }
        for (const [i, k] of sprIdx) { fingers[i].J[k].set(x[o], x[o + 1], x[o + 2]).applyMatrix4(Mh); o += 3; }
        mid[0].set(x[o], x[o + 1], x[o + 2]); mid[1].set(x[o + 3], x[o + 4], x[o + 5]);
        for (const f of fingers) {
          fix(f.J, 2, f.n + 1, lens(f));
          const rr = f.r0 * 1.3 * sk();
          for (let k = 0; k <= f.n; k++) { rest(f.J[k], rr); kit.keepOut(f.J[k], rr, press); }
          lip(f.J, () => rr, f.n + 1);
        }
        // the knuckle row, where the fingers leave the palm together
        knA.copy(fingers[1].J[1]); knB.copy(fingers[4].J[1]);
        collar.r = 0.03 * P.s;
        const keep = (ch, c, q) => { rest(q, 0.02); kit.keepOut(q, 0.02 * sk() + 0.01, 0); };
        if (staticPose || woke) { chMain.reset(); chAll.reset(); }
        chMain.solve(tc, keep);
        poseGrown(tc, live);
        for (const g of grown) {
          for (let k = 1; k < g.J.length; k++) { const rr = gRad(g, k) * 1.3; rest(g.J[k], rr); kit.keepOut(g.J[k], rr, press); }
          lip(g.J, (k) => gRad(g, k) * 1.3, g.J.length);
          g.ch.on = g.on;
        }
        chAll.solve(tc, keep);

        // ---- the skin
        for (const f of fingers) f.rod.set(f.J, { girth });
        for (const g of grown) g.rod.set(g.J, { girth: () => Math.min(1, 0.45 + g.g) * sk() });
        SCV.setScalar(P.s); Mh.compose(P.W, P.q, SCV);
        handX.copy(XL).applyQuaternion(P.q);
        palmC.set(0, 0.18, 0).applyMatrix4(Mh);
        CARP.forEach((c, j) => {
          carpW[j].copy(c.p).applyMatrix4(Mh);
          const rr = c.r * P.s;
          rest(carpW[j], rr); kit.keepOut(carpW[j], rr, press);
          cs.set(rr, rr * 0.85, rr);
          carp.setMatrixAt(j, cm.compose(carpW[j], P.q, cs));
        });
        carp.instanceMatrix.needsUpdate = true;
        // the forearm: radius and ulna from the back of the box to either side of the wrist
        wr.copy(P.W).addScaledVector(tq.copy(YL).applyQuaternion(P.q), -0.02 * P.s);
        for (let a = 0; a < 2; a++) {
          const sg = a === 0 ? -1 : 1, pts = armPts[a];
          pts[0].copy(A0); pts[0].x += sg * 0.02;
          if (HOLE) pts[0].z = -D - 0.06;
          pts[1].copy(mid[0]).addScaledVector(handX, sg * 0.014);
          pts[3].copy(mid[1]).addScaledVector(handX, sg * 0.02);
          pts[4].copy(wr).addScaledVector(handX, sg * 0.024 * P.s);
          pts[2].lerpVectors(pts[1], pts[3], 0.5);
          for (let k = HOLE ? 1 : 0; k < 5; k++) kit.keepOut(pts[k], 0.026 * P.s, k > 2 ? press : 0);
          arms[a].set(pts, { girth });
        }
        for (let k = 0; k < 5; k++) spine[k].lerpVectors(armPts[0][k], armPts[1][k], 0.5);
        rig.update(); grig.update();

        // ---- sound: the script's cues, placed where they happen; taps on the face touch it
        const sound = !staticPose && !woke && (s.settle || 0) < 1;
        if (sound) {
          if (tc < heard) heard = -1;
          if (heard >= 0 && tc > heard) script.cues(heard, tc, (name, o2) => {
            const f = o2.finger !== undefined ? fingers[o2.finger] : null;
            const at = f ? f.J[f.n] : palmC;
            if (name === 'tick') {
              if (tc - lastTick < 0.08 && tc >= lastTick) return;
              lastTick = tc;
              if (!o2.glass && (Math.abs(at.x) > w2 || Math.abs(at.y) > h2)) kit.touch(gp.set(at.x, at.y, 0), 0.45);
            }
            kit.cue(name, { p: at, strength: o2.strength, bulk: o2.bulk });
          });
          // the grown fingers arriving: one quiet tick a fingertip, on its first jerk out
          grown.forEach((g, j) => { if (g.parent.grown[0] === g && prevG[j] < 0.3 && g.g >= 0.3) kit.cue('tick', { p: g.parent.J[g.parent.n], strength: 0.16, bulk: 0.05 }); prevG[j] = g.g; });
          if (D122_7 ? kk > 0 && lastK === 0 : kk > 0 && kk < 0.08) kit.cue('scrape', { p: palmC, strength: 0.2, bulk: 0.3 });
          lastK = kk;
          heard = tc;
        }
        if (!staticPose && !woke && kit.interior && kit.interior.touch && (t < 0.3 || kk > 0.85)) kit.interior.touch(palmC, 0.5, 0.12 * SC);
        if (staticPose) { HELD.W.copy(P.W); HELD.q.copy(P.q); HELD.curl = P.curl; HELD.spread = P.spread; }
        if (!woke) probe = { t, tc: +tc.toFixed(3), wrist: P.W.toArray().map((q) => +q.toFixed(3)), curl: +P.curl.toFixed(3), scale: +P.s.toFixed(3),
          grown: +(grown.reduce((a, g) => a + g.g, 0) / grown.length).toFixed(3) };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        gp.copy(s.pointer).sub(STATIC.W).normalize();
        const a = aimF.update(Math.max(-0.7, Math.min(0.7, Math.atan2(gp.x, gp.z))), 0, s);
        woke = { wake: s.wake, yaw: a.yaw };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
