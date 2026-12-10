/* Day 15: the nest, rebuilt on the entity system (decision D150; the 5 Dec module is day15-net.js).
 * Robin set no note on day 15 itself; the bar is his words for days 1 to 13 (docs/entities/day15.md).
 *
 * A net of two thread families (five blue winding one way, five bone the other, on two shells so they cross
 * without touching) round a hoop and a collar, with a clutch of seven amber eggs in it, each with a slit eye
 * (D152). A rope runs from the collar back to the iron ring in the attic floor. When the door opens it
 * crawls forward on its rope, dashes for the door until the rope comes taut, arrives in the doorway with
 * the back end slamming in behind, and opens like a pot turned out, keeping its area (the bag flattens as
 * the rim flares), coming out to hang in front of the calendar (D151). It shoots three guy lines onto the
 * calendar (the face above, the face to the right, and round the edge to the folded boards, which it tugs),
 * the eggs turn round to look at you, the last one late, and then it lets go, closes and is drawn home.
 *
 * Built on the entity system: one beat script for every move and cue (entities/beats.js), on its own clock
 * with no freezes (D122.15; the alt brings back the dead stop, the held cuts and the stepped haul); the
 * net's seven sections, collar to rim, each a set of springs (entities/spring.js) stiffest at the rim, so
 * the mouth leads and the back end arrives late; the rope an XPBD chain (entities/xpbd.js) between the ring
 * and the collar, paid out through the ring and going taut by itself; the guy lines a spring per row, tip
 * stiffest, so each is thrown and pays out behind its tip; the eggs a spring each for the turn and another
 * three for where they look; the threads, hoop, collar, rope and lines drawn as strands (entities/strands.js);
 * the eyes the shared eye.js ones (makeEyes). The stage (entities/stage.js) says how large it may hang out
 * of the door. No light at run time: the amber is emissive.
 * Static form: the small closed net low at the back of the attic, rope slack to the ring, six eggs looking
 * out through the mouth and one still turned away. Woken: the six eggs follow the pointer, each on its own
 * spring, and the net swells a little and leans towards it. Replay: from 0, blended from the clicked form.
 * Motion: docs/MOTION.md. Spec: docs/entities/day15.md. */

import { makeEyes } from './eye.js';
import { makeBeats } from '../entities/beats.js';
import { makeSprings, followLeader } from '../entities/spring.js';
import { makeXPBD } from '../entities/xpbd.js';
import { makeStrands } from '../entities/strands.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const NS = 7;                                   // body sections, collar (0) to rim (6)
const NA = 5, NB = 5, ROWS = 48, RADIAL = 5;    // threads
const FR = 48;                                  // hoop, collar and rope rows
const NR = 24;                                  // rope particles
const GUYS = 3, GR = 18;                        // guy lines and their rows
const EGGS = 7, LATE = 4;
const T_A = 0.012, T_B = 0.0105, T_HOOP = 0.016, T_ROPE = 0.013, T_GUY = 0.0065;
const GAP = (T_A + T_B) * 1.75;                 // between the blue shell and the bone one
// the shell: a spherical cap of radius R and opening angle a from the back pole; its area is kept as it opens
const R_S = 0.24, A_S = 2.45, R_OPEN = 0.42;
const AREA = R_S * R_S * (1 - Math.cos(A_S));   // area / 2 pi
const F0 = (1 - Math.cos(0.44)) / (1 - Math.cos(A_S));   // the collar's share of it
const TWIST = 1.25 * Math.PI;
const S_EGG = 0.06;
const P_S = 0.52;                               // the static net's mouth tilted up towards the door
const DROP = 5.4;                               // presentFor: the way home is in the script

export default {
  name: 'The nest',
  presentFor: DROP,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const D122 = chosen('D122.15'), D151 = chosen('D151'), D152 = chosen('D152');
    const stage = makeStage(kit);

    /* ---- meshes ---- */
    const blue = makeStrands(kit, kit.mat(PALETTE.blue, { rough: 0.62 }), { count: NA, rows: ROWS, radial: RADIAL });
    const bone = makeStrands(kit, kit.mat(PALETTE.bone, { rough: 0.7 }), { count: NB, rows: ROWS, radial: RADIAL });
    const frame = makeStrands(kit, kit.mat(PALETTE.slate, { rough: 0.55 }), { count: 3, rows: FR, radial: 7 });   // hoop, collar, rope
    const guys = makeStrands(kit, kit.mat(kit.tint(PALETTE.bone, 0.15), { rough: 0.8, transient: true }), { count: GUYS, rows: GR, radial: 4 });
    const eggGeo = new THREE.SphereGeometry(1, 22, 16); eggGeo.scale(0.8, 1.05, 0.8);
    const eggs = kit.instanced(eggGeo, kit.mat(PALETTE.amber, { rough: 0.42, emissive: 0.4 }), EGGS);
    const tackGeo = new THREE.CylinderGeometry(1, 1, 1, 10); tackGeo.rotateX(Math.PI / 2);
    const tacks = kit.instanced(tackGeo, kit.mat(PALETTE.slate, { rough: 0.5, transient: true }), 2);
    root.add(blue.mesh, bone.mesh, frame.mesh, guys.mesh, eggs, tacks);
    // D152: an eye.js slit eye in each egg; alt, the 5 Dec ink slit
    const eyes = D152 ? makeEyes(kit, EGGS, { pupil: 'slit', seed: 1515, lidOpen: 0.8, palette: { skin: kit.tint(PALETTE.amber, 0.22) } }) : null;
    const slits = D152 ? null : kit.instanced(new THREE.SphereGeometry(1, 14, 8), kit.mat(PALETTE.ink, { rough: 0.3 }), EGGS);
    if (eyes) { eyes.group.traverse((o) => { o.frustumCulled = false; }); root.add(eyes.group); }
    if (slits) root.add(slits);

    /* ---- where things are ---- */
    const RING_AT = V(-0.225, -0.49, -1.066), JARS_AT = V(-0.24, 0.28, -1.2);
    const PS = V(0.06, -0.29, -1.009);           // the static net's back pole
    const MOUTH = V(0.0, -0.01, 0.2);            // where the pole arrives in the doorway
    const OUTP = D151 ? V(0.02, 0.03, 0.4) : MOUTH.clone();   // D151: out in front; alt: it stays in the doorway
    const FACE = [V(-w2 - 0.46, h2 + 0.14, 0), V(w2 + 0.5, -0.14, 0)];   // wide on the face, so the shots cross the view
    const GUY_AZ = [0.7 * Math.PI, -0.1, Math.PI];    // where on the net each line leaves: rim top, rim right, collar left
    const PULL = V(-0.8, 0.1, -0.6).normalize(); // the boards line's tug on the net

    /* ---- the script ---- */
    const OPEN_HOW = D122 ? 'smooth' : 'snap', HOME_HOW = D122 ? 'smooth' : 'snap';
    const GA = [2.72, 2.88, 3.06], GL = [4.56, 4.66, 4.76];
    const script = makeBeats({
      init: { go: 0, out: 0, open: 0, face: 0, slack: 0.3, g0: 0, g1: 0, g2: 0, tug: 0, turn: 0, late: 0, hk: 1, sway: 0 },
      beats: [
        // the crawl: forward on its rope, slow and even, the rope dragging behind
        { at: 0.3, dur: 1.39, how: 'creep', set: { go: 0.62, slack: 0.12 }, cue: ['creak', { strength: 0.3, bulk: 0.5 }] },
        { at: 0.3, dur: 0.4, how: 'smooth', set: { sway: 1 } },
        { at: 0.9, cue: ['scrape', { strength: 0.2, bulk: 0.35, minor: true }] },
        { at: 1.4, cue: ['scrape', { strength: 0.3, bulk: 0.35, minor: true }] },
        { at: 0.3, dur: 1.75, how: 'smooth', set: { face: 1 } },
        // the dash: the mouth lunges for the door, the rope comes taut a frame later
        { at: 1.69, dur: 0.36, how: 'strike', set: { go: 1 }, cue: ['snap', { strength: 0.45, bulk: 0.3 }] },
        { at: 1.71, dur: 0.06, how: 'lunge', set: { slack: 0 } },
        { at: 1.69, dur: 0.3, how: 'smooth', set: { sway: 0 } },
        { at: 2.05, cue: ['thud', { strength: 0.8, bulk: 0.85 }] },
        { at: 2.14, cue: ['thud', { strength: 0.45, bulk: 0.7 }] },
        // it opens like a pot turned out (area kept) and comes out in front of the calendar (D151)
        { at: 2.12, dur: 0.63, how: OPEN_HOW, set: { open: 1 }, cue: ['creak', { strength: 0.3, bulk: 0.45 }] },
        { at: 2.12, dur: 0.63, how: 'smooth', set: { out: 1 } },
        // the guy lines: shot, and they stick
        ...GA.flatMap((at, i) => [
          { at, dur: 0.05, how: 'strike', set: { [`g${i}`]: 1 }, cue: ['snap', { strength: 0.4, bulk: 0.15 }], cueAt: 0.065 },
          { at: at + 0.13, cue: ['tick', { strength: 0.25, bulk: 0.15, minor: true }] },
        ]),
        // the boards line tugs the boards in slow eased pulls
        ...[3.2, 3.62, 4.05].flatMap((at) => [
          { at, dur: 0.18, how: 'smooth', set: { tug: 1 }, cue: ['tick', { strength: 0.22, bulk: 0.3, minor: true }], cueAt: 0.04 },
          { at: at + 0.18, dur: 0.22, how: 'smooth', set: { tug: 0 } },
        ]),
        // six eggs turn at once to look out, each landing on its own spring; the last one later
        { at: 3.34, dur: 0.04, how: 'strike', set: { turn: 1 }, cue: ['wet', { strength: 0.55, bulk: 0.25 }] },
        { at: 3.92, dur: 0.04, how: 'strike', set: { late: 1 }, cue: ['tick', { strength: 0.3, bulk: 0.06 }] },
        // the lines let go, one after another, and spring back to the net
        ...GL.map((at, i) => ({ at, dur: 0.035, how: 'strike', set: { [`g${i}`]: 0 }, cue: ['snap', { strength: 0.4 - 0.06 * i, bulk: 0.2 }], cueAt: 0.045 })),
        // the last egg turns away again, the net closes and is drawn home on its rope, slowing as it lands
        { at: 4.62, dur: 0.38, how: HOME_HOW, set: { open: 0 }, cue: ['creak', { strength: 0.3, bulk: 0.55 }], cueAt: 0.05 },
        { at: 4.75, dur: 0.05, how: 'strike', set: { late: 0 } },
        { at: 4.68, dur: 0.42, how: 'smooth', set: { out: 0 }, cue: ['scrape', { strength: 0.25, bulk: 0.35 }] },
        { at: 4.8, dur: 0.4, how: 'smooth', set: { face: 0 } },
        { at: 4.85, dur: 0.4, how: HOME_HOW, set: { go: 0 }, cue: ['scrape', { strength: 0.2, bulk: 0.35, minor: true }], cueAt: 0.15 },
        { at: 4.9, dur: 0.35, how: 'smooth', set: { slack: 0.3 } },
        { at: 4.9, dur: 0.35, how: 'smooth', set: { hk: 0 } },
      ],
    });
    // D122.15 alt: the dead stop on arrival, 0.34 s of the whole clock held
    const clock = D122 ? (t) => t : M.freeze([[2.05, 0.34, 0]]);

    /* ---- the body: seven sections, each [pole x, y, z, open, grow, yaw, pitch] on springs, the rim stiffest ---- */
    const NC = 7;
    const OM = Array.from({ length: NS * NC }, (_, i) => lerp(7, 34, (Math.floor(i / NC) / (NS - 1)) ** 2));   // the collar heavy, the rim quick: the open travels up the net
    const body = makeSprings(NS * NC, { omega: OM });
    const sec = Array.from({ length: NS }, () => ({ pole: V(), c: V(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(), d: V(0, 0, 1), R: R_S, a: A_S }));
    const Z = V(0, 0, 1), UP = V(0, 1, 0), ORIGIN = V();
    let camYaw = 0, camPitch = 0.06, Gout = 1;
    const goalPole = (tt, out) => {
      const go = script.get('go', tt), o = script.get('out', tt), tug = script.get('tug', tt);
      out.lerpVectors(PS, MOUTH, go).lerp(OUTP, o).addScaledVector(PULL, 0.03 * tug);
      return out;
    };
    const gp = V();
    const bodyGoal = (tt, g) => {
      const ct = clock(tt);
      goalPole(ct, gp);
      const face = script.get('face', ct), o = script.get('out', ct), open = script.get('open', ct);
      for (let k = 0; k < NS; k++) {
        const b = k * NC;
        g[b] = gp.x; g[b + 1] = gp.y; g[b + 2] = gp.z; g[b + 3] = open; g[b + 4] = lerp(1, Gout, o);
        g[b + 5] = camYaw * face; g[b + 6] = lerp(P_S, camPitch, face);
      }
    };

    /* ---- eggs: a spring each for the turn, three each for where they look (performance), two each when woken ---- */
    const TURN_OM = [40, 30, 22, 17, 45, 26, 34];
    const turnS = makeSprings(EGGS, { omega: TURN_OM });
    const aimS = makeSprings(EGGS * 3, { omega: Array.from({ length: EGGS * 3 }, (_, i) => [9, 7, 12, 6, 10, 8, 13][Math.floor(i / 3)]) });
    const hovS = makeSprings(EGGS * 2, { omega: Array.from({ length: EGGS * 2 }, (_, i) => [8, 5.5, 11, 4.5, 9, 6.5, 12.5][i >> 1]) });
    const camL = V(0.4, 0.5, 7), ptr = V();
    const eggAz = (i) => (i === 0 ? 0 : ((i - 1) / 6) * TAU + 0.26);
    const eggAl = (i, a) => (i === 0 ? 0 : Math.acos(1 - 0.45 * (1 - Math.cos(a))));
    const AWAY_J = Array.from({ length: EGGS }, (_, i) => V(0.3 * (M.hash(i, 3) - 0.5), -0.35 + 0.2 * M.hash(i, 5), 0));
    const LOOK_STATIC = V(0, 0.25, 1).normalize();
    const E = Array.from({ length: EGGS }, () => ({ p: V(), s: S_EGG, q: new THREE.Quaternion(), turn: 0, front: V() }));

    /* ---- the rope: an XPBD chain from the ring (0) to the collar (NR - 1), its length paid out through the ring ---- */
    const rope = makeXPBD(NR, { step: 1 / 120, sub: 2, damping: 0.04, gravity: [0, -3, 0] });
    const links = Array.from({ length: NR - 1 }, (_, i) => rope.distance(i, i + 1, 0.05, 0));
    rope.w[0] = 0; rope.w[NR - 1] = 0;
    const ringP = V(), anc = V(), ancPrev = V(), ropeP = Array.from({ length: NR }, () => V()), ropeR = new Float32Array(NR);
    let ancT = -1, ancPrevT = -1;
    const ancAt = (tt, out) => {
      if (ancPrevT < 0 || ancT <= ancPrevT || tt >= ancT) return out.copy(anc);
      return out.lerpVectors(ancPrev, anc, clamp01((tt - ancPrevT) / (ancT - ancPrevT)));
    };
    const sagCurve = (A, B, slack, i, out) => {
      const u = i / (NR - 1), d = A.distanceTo(B);
      out.lerpVectors(A, B, u); out.y -= d * 0.61 * Math.sqrt(Math.max(0, slack)) * 4 * u * (1 - u);
      return out;
    };
    const ta = V(), tb = V();
    const ropePose = (tt, X) => {
      ancAt(tt, ta);
      const sl = script.get('slack', clock(tt));
      for (let i = 0; i < NR; i++) { sagCurve(ringP, ta, sl, i, tb); X[3 * i] = tb.x; X[3 * i + 1] = tb.y; X[3 * i + 2] = tb.z; }
    };
    let ropeLen = 0.05;

    /* ---- guy lines: a spring per row on how far out it is, the tip stiffest ---- */
    const GOM = Array.from({ length: GUYS * GR }, (_, i) => lerp(34, 80, (i % GR) / (GR - 1)));
    const guyS = makeSprings(GUYS * GR, { omega: GOM });
    const GP = Array.from({ length: GUYS }, () => Array.from({ length: GR }, () => V()));
    const GRad = Array.from({ length: GUYS }, () => new Float32Array(GR));
    const H = Array.from({ length: GUYS }, () => V()), A = Array.from({ length: GUYS }, () => V());
    const ext = new Float32Array(GUYS);

    /* ---- scratch ---- */
    const v1 = V(), v2 = V(), v3 = V(), sA = V(), sB = V(), nrm = V(), sc = V();
    const eulTmp = new THREE.Euler(), vc = V();
    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    const m4 = new THREE.Matrix4();
    const lookQ = (dir, out) => out.setFromRotationMatrix(m4.lookAt(dir, ORIGIN, UP));
    const threadPts = Array.from({ length: ROWS }, () => V()), threadRad = new Float32Array(ROWS);
    const hoopP = Array.from({ length: FR }, () => V()), collarP = Array.from({ length: FR }, () => V()), ropeDraw = Array.from({ length: FR }, () => V());
    const hoopR = new Float32Array(FR).fill(T_HOOP), collarR = new Float32Array(FR).fill(T_HOOP * 0.85), ropeDrawR = new Float32Array(FR);
    const threads = [];
    for (let f = 0; f < 2; f++) for (let i = 0; i < 5; i++) threads.push({ f, c: i, b0: (i / 5) * TAU + f * Math.PI / 5, dir: f ? -1 : 1, T: f ? T_B : T_A });

    // a point on section k's shell: polar angle al from the back pole, azimuth az, at radius rad
    const onShell = (S, al, az, rad, out) => {
      const s = Math.sin(al);
      return out.set(s * Math.cos(az) * rad, s * Math.sin(az) * rad, -Math.cos(al) * rad).applyQuaternion(S.q).add(S.c);
    };
    const alAt = (S, u) => Math.acos(1 - (F0 + (1 - F0) * u) * (1 - Math.cos(S.a)));
    // a point of the net at u along it (0 collar, 1 rim), az round it, dr out from the blue shell
    function netPt(u, az, dr, out) {
      const f = u * (NS - 1), i0 = Math.min(NS - 2, Math.floor(f)), fr = f - i0, L0 = sec[i0], L1 = sec[i0 + 1];
      onShell(L0, alAt(L0, u), az, L0.R + dr, sA);
      onShell(L1, alAt(L1, u), az, L1.R + dr, sB);
      return out.lerpVectors(sA, sB, fr);
    }
    // keep a line's point off the net's shells
    function offNet(p, r) {
      for (const L of [sec[0], sec[3], sec[NS - 1]]) {
        v3.copy(p).sub(L.c);
        const d = v3.length(), out = L.R + GAP + T_B + r + 0.004;
        if (d >= out || d < 1e-6) continue;
        v3.applyQuaternion(L.qi);
        const al = Math.acos(Math.max(-1, Math.min(1, -v3.z / d)));
        if (al > L.a + 0.3) continue;
        p.sub(L.c).multiplyScalar(out / d).add(L.c);
      }
      return p;
    }

    /* ---- sound: at most 7 cues in any second, 5 for the minor ones ---- */
    const heard = [];
    let now = 0, prevT = -1;
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: name === 'snap' || name === 'tick' ? H[0] : sec[NS - 1].c });
    }

    /* ---- state ---- */
    const follow = kit.follow({ hold: 0.4, cut: 0.75, rate: 1.0 });
    let woke = null, lastWoke = null, lastKey = '';
    let probe = {};

    const pt = (p, r) => [p.x, p.y, p.z, r];
    const sAt = (st, c, i) => { const a = st.at(c, i); return pt(a.p, a.r); };
    root.userData.parts = [
      { name: 'blue thread', group: 'net', objects: [blue.mesh], probe: () => [0, 9, 19, 28, 38, 47].map((i) => sAt(blue, 0, i)) },
      { name: 'bone thread', group: 'net', objects: [bone.mesh], probe: () => [0, 9, 19, 28, 38, 47].map((i) => sAt(bone, 2, i)) },
      { name: 'hoop', group: 'net', objects: [frame.mesh], probe: () => [sAt(frame, 0, 12)] },
      { name: 'rope', group: 'net', objects: [], probe: () => [12, 24, 36].map((i) => sAt(frame, 2, i)) },
      ...Array.from({ length: GUYS }, (_, i) => ({ name: `guy line ${i + 1}`, group: 'net', objects: i ? [] : [guys.mesh, tacks], probe: () => [sAt(guys, i, 6), sAt(guys, i, 12)] })),
      { name: 'middle egg', group: 'eggs', objects: [eggs, ...(eyes ? [eyes.group] : [slits])], probe: () => [pt(E[0].front, E[0].s * 0.3)] },
      { name: 'ring eggs', group: 'eggs', objects: [], probe: () => [1, 3, 5].map((i) => pt(E[i].front, E[i].s * 0.3)) },
      { name: 'late egg', group: 'eggs', objects: [], probe: () => [pt(E[LATE].front, E[LATE].s * 0.3)] },
    ];
    // the eggs ride the net: while it crawls, dashes, turns out and is drawn home they move as its wake (MOTION.md)
    root.userData.wake = { groups: ['eggs'], at: [[0.3, 2.95], [4.5, 5.4]] };
    root.userData.probe = () => probe;

    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const K = staticPose ? 1 : Math.max(sm(clamp01(s.settle || 0)), fs), live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { ...lastWoke, wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) : 0;
        const t = staticPose ? 0 : s.t, ct = clock(t);
        const sounding = !staticPose && !woke && fs < 0.5 && (s.settle || 0) < 1;
        const presenting = s.phase === 'present' && !woke && fs === 0;
        const g = (ch) => script.get(ch, ct);
        now = t;
        if (t < prevT) prevT = -1;
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const key = `${s.phase}|${t}|${woke ? woke.wake : -1}|${s.t}`;
        const fresh = key !== lastKey; lastKey = key;
        if (fresh) { blue.begin(); bone.begin(); frame.begin(); guys.begin(); }
        stage.view();
        const room = presenting ? kit.interior : null;
        const ringProp = kit.interior?.prop?.('ring') ?? null, jarsProp = kit.interior?.prop?.('jars') ?? null;
        ringP.copy(ringProp ? ringProp.p : RING_AT);
        kit.keepOut(ringP, T_ROPE + 0.004);

        // ---- where it looks out to and how large it may hang out of the door (D151)
        v1.copy(OUTP).add(v2.set(0, 0, R_OPEN));
        v2.subVectors(stage.cam.pos, v1).normalize();
        camYaw = Math.atan2(v2.x, v2.z); camPitch = Math.asin(Math.max(-1, Math.min(1, v2.y)));
        if (D151) { const G0 = Math.min(1.5, stage.maxScale(v1, R_OPEN)); Gout = G0 * stage.fitView(v1, R_OPEN * G0); }
        else Gout = 1;

        // ---- the body: springs on the script's clock, blended to the static form (and the woken lean) by K
        if (!staticPose) body.advance(t, bodyGoal);
        const hk = g('hk') * live, sway = g('sway');
        const bt = Wk && staticPose ? (s.t || 0) : t;
        const breath = Math.max(hk, 0.5 * wl);
        for (let k = 0; k < NS; k++) {
          const S = sec[k], b = k * NC, x = body.x;
          const yawW = Wk ? 0.18 * Wk.yaw * wl : 0, pitW = Wk ? 0.14 * Wk.pitch * wl : 0;
          const ph = 0.16 * k;
          let px = PS.x, py = PS.y, pz = PS.z, open = 0, G = 1, yaw = yawW, pitch = P_S + pitW;
          if (!staticPose) {
            px = lerp(x[b], px, K); py = lerp(x[b + 1], py, K); pz = lerp(x[b + 2], pz, K);
            open = lerp(x[b + 3], 0, K); G = lerp(x[b + 4], 1, K); yaw = lerp(x[b + 5], yaw, K); pitch = lerp(x[b + 6], pitch, K);
          }
          // breathing, a circle so it never stands still, rippling from the collar to the rim; and the crawl's sway
          const w = TAU * (bt / 2.3 - ph * 0.06);   // the ripple reaches the rim about 0.14 s after the collar
          px += 0.012 * breath * Math.sin(w) + 0.02 * sway * live * Math.sin(TAU * (t / 0.62 - ph * 0.15));
          py += 0.012 * breath * Math.cos(w);
          yaw += 0.05 * breath * Math.sin(TAU * (bt / 3.1 + 0.2 - ph * 0.045));
          pitch += 0.04 * breath * Math.sin(TAU * (bt / 2.7 + 0.5 - ph * 0.05));
          S.pole.set(px, py, pz);
          const Rn = lerp(R_S, R_OPEN, open);
          S.a = Math.acos(Math.max(-1, Math.min(1, 1 - AREA / (Rn * Rn))));
          S.R = Rn * G * (1 + 0.06 * wl + 0.025 * breath * Math.sin(TAU * (bt / 1.9 - ph * 0.075)));
          S.d.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
          S.q.setFromUnitVectors(Z, S.d); S.qi.copy(S.q).invert();
          S.c.copy(S.pole).addScaledVector(S.d, S.R);
          // the net keeps off the walls and the boards as a whole, section by section
          v1.copy(S.c); kit.keepOut(v1, S.R + GAP + T_B + 0.006, 0);
          S.c.copy(v1); S.pole.copy(S.c).addScaledVector(S.d, -S.R);
        }
        const RIM = sec[NS - 1], BACK = sec[0];

        // ---- threads laid on their shells
        for (const th of threads) {
          const dr = th.f ? GAP : 0;
          for (let j = 0; j < ROWS; j++) {
            const u = j / (ROWS - 1);
            netPt(u, th.b0 + th.dir * TWIST * u, dr, threadPts[j]);
            kit.keepOut(threadPts[j], th.T);
            threadRad[j] = th.T * (1 - 0.4 * u) * Math.min(1, 0.3 + u * 12, 0.25 + (1 - u) * 14);
          }
          (th.f ? bone : blue).set(th.c, threadPts, threadRad);
        }

        // ---- hoop round the rim, collar round the base
        const dH = (T_HOOP + T_A + 0.008) / RIM.R, dC = (T_HOOP + T_A + 0.008) / BACK.R;
        const alR = alAt(RIM, 1) + dH, alC = alAt(BACK, 0) - dC;
        for (let j = 0; j < FR; j++) {
          const az = (j / (FR - 1)) * TAU;
          kit.keepOut(onShell(RIM, alR, az, RIM.R + GAP / 2, hoopP[j]), T_HOOP);
          kit.keepOut(onShell(BACK, alC, az, BACK.R + GAP / 2, collarP[j]), T_HOOP);
        }
        frame.set(0, hoopP, hoopR); frame.set(1, collarP, collarR);

        // ---- the rope: XPBD from the ring to the bottom of the collar; at rest the sag curve
        onShell(BACK, alC, -Math.PI / 2, BACK.R + GAP / 2, v1);
        if (!staticPose && fresh) { ancPrev.copy(anc); ancPrevT = ancT; anc.copy(v1); ancT = t; }
        const slackNow = g('slack');
        if (!staticPose) {
          rope.advance(t, ropePose, (tt) => {
            ancAt(tt, ta);
            const L = ringP.distanceTo(ta) * (1 + 0.9 * script.get('slack', clock(tt))) / (NR - 1);
            setRest(L);
          }, (i, p) => { vc.set(p.x, p.y, p.z); offNet(vc, T_ROPE); kit.keepOut(vc, T_ROPE + 0.004); p.x = vc.x; p.y = vc.y; p.z = vc.z; });
        }
        for (let i = 0; i < NR; i++) {
          sagCurve(ringP, v1, staticPose ? 0.3 : lerp(slackNow, 0.3, K), i, ropeP[i]);
          if (!staticPose && K < 1) { v2.set(rope.x[3 * i], rope.x[3 * i + 1], rope.x[3 * i + 2]); ropeP[i].lerp(v2, live); }
          if (i === 0) ropeP[i].copy(ringP);
          if (i === NR - 1) ropeP[i].copy(v1);
        }
        kit.keepOutChain(ropeP, T_ROPE + 0.004, NR, { from: 1 });
        for (let j = 0; j < FR; j++) {
          // the drawn rope runs collar first, so its thick end is at the net
          const f = (1 - j / (FR - 1)) * (NR - 1), i0 = Math.min(NR - 2, Math.floor(f));
          ropeDraw[j].lerpVectors(ropeP[i0], ropeP[i0 + 1], f - i0);
          ropeDrawR[j] = T_ROPE * Math.min(1, 0.6 + (j / (FR - 1)) * 20);
        }
        frame.set(2, ropeDraw, ropeDrawR);

        // ---- guy lines: thrown from the net, the tip leading; stuck to the face, the last round the edge to the boards
        if (!staticPose) guyS.advance(t, (tt, gg) => { const c = clock(tt); for (let i = 0; i < GUYS; i++) { const e = script.get(`g${i}`, c); for (let j = 0; j < GR; j++) gg[i * GR + j] = e; } });
        const tug = g('tug');
        for (let i = 0; i < GUYS; i++) {
          if (i < 2) { onShell(RIM, alR, GUY_AZ[i], RIM.R + GAP / 2, H[i]); A[i].copy(FACE[i]); kit.keepOut(A[i], T_GUY); }
          else {
            onShell(BACK, alC, GUY_AZ[i], BACK.R + GAP / 2, H[i]);
            const f = kit.fold;
            if (f) A[i].set(f.x1 - 0.004, 0.16, Math.max(f.z0 + 0.03, Math.min(f.z1 - 0.004, -0.05)));
            else A[i].set(-w2 + 0.1, 0.16, -0.15);
            const press = presenting && ext[i] > 0.95 ? 0.3 + 0.4 * tug : 0;
            kit.keepOut(A[i], T_GUY, press);
          }
          const tip = staticPose ? 0 : guyS.x[i * GR + GR - 1] * live;
          ext[i] = tip;
          nrm.copy(A[i]).sub(H[i]).cross(Z); if (nrm.lengthSq() < 1e-8) nrm.set(0, 1, 0); nrm.normalize();
          const hum = 0.008 * hk * Math.sin(TAU * (t / 0.41 + i * 0.3));
          const len = H[i].distanceTo(A[i]);
          for (let j = 0; j < GR; j++) {
            const u = j / (GR - 1), e = staticPose ? 0 : Math.max(0, guyS.x[i * GR + j]) * live;
            const p = GP[i][j].lerpVectors(H[i], A[i], u * e);
            // a thrown line droops where it has not yet caught up with its tip, and hums when it is stuck
            p.y -= 0.05 * len * Math.sin(Math.PI * u) * Math.max(0, tip - e);
            p.addScaledVector(nrm, hum * Math.sin(Math.PI * u) * tip);
            if (j > 0) offNet(p, T_GUY);
            GRad[i][j] = T_GUY * (1.5 - 0.6 * u) * clamp01(tip * 25);
          }
          followLeader(GP[i], (len / (GR - 1)) * 1.15 + 1e-4);
          kit.keepOutChain(GP[i], T_GUY, GR, { from: 1 });
          guys.set(i, GP[i], GRad[i]);
          if (i < 2) {
            const on = clamp01((tip - 0.96) * 40);
            tacks.setMatrixAt(i, m4.compose(v2.set(A[i].x, A[i].y, 0.0045), qa.identity(), sc.set(0.013 * on, 0.013 * on, 0.008 * on)));
          }
        }
        tacks.instanceMatrix.needsUpdate = true;

        // ---- eggs: inside the blue shell at the back of the net; turned away, then round to look out
        const EL = sec[2];
        const target = s.pointerNow && !staticPose ? ptr.set(s.pointerNow.x * 1.8, s.pointerNow.y * 1.8, 1.8 + Math.max(0, EL.c.z)) : null;
        camL.copy(stage.cam.pos);
        if (!staticPose) {
          turnS.advance(t, (tt, gg) => { const c = clock(tt), tu = script.get('turn', c), la = script.get('late', c); for (let i = 0; i < EGGS; i++) gg[i] = i === LATE ? la : tu; });
          aimS.advance(t, (tt, gg) => { const tg = target || camL; for (let i = 0; i < EGGS; i++) { gg[3 * i] = tg.x; gg[3 * i + 1] = tg.y; gg[3 * i + 2] = tg.z; } });
        }
        for (let i = 0; i < EGGS; i++) {
          const e = E[i];
          const G = staticPose ? 1 : lerp(body.x[2 * NC + 4], 1, K);
          e.s = S_EGG * G;
          onShell(EL, eggAl(i, EL.a), eggAz(i), EL.R - 1.3 * e.s - 0.02, e.p);
          kit.keepOut(e.p, e.s * 1.1);
          // turned away: into the net wall behind it
          v1.subVectors(e.p, EL.c).normalize().add(v2.copy(AWAY_J[i]).applyQuaternion(EL.q)).normalize();
          lookQ(v1, qa);
          // looking: at the viewer, or the pointer, through its own spring
          if (!staticPose) v2.set(aimS.x[3 * i], aimS.x[3 * i + 1], aimS.x[3 * i + 2]).sub(e.p).normalize();
          else v2.copy(camL).sub(e.p).normalize();
          v2.x += 0.03 * hk * Math.sin(TAU * (t / 1.3 + i * 0.37)); v2.y += 0.03 * hk * Math.cos(TAU * (t / 1.7 + i * 0.21));
          lookQ(v2.normalize(), qb);
          const tu = staticPose ? 0 : clamp01(turnS.x[i]);
          e.q.slerpQuaternions(qa, qb, tu);
          // the static form: six look out (towards the door, or the pointer when woken), the late one is turned away
          if (i === LATE) qb.copy(qa);
          else {
            v2.copy(LOOK_STATIC);
            if (Wk && Wk.eg) v2.applyEuler(eulTmp.set(-Wk.eg[2 * i + 1] * wl * 0.8, Wk.eg[2 * i] * wl * 0.9, 0));
            lookQ(v2, qb);
          }
          e.q.slerp(qb, K);
          e.turn = i === LATE ? lerp(tu, 0, K) : lerp(tu, 1, K);
          eggs.setMatrixAt(i, m4.compose(e.p, e.q, sc.setScalar(e.s)));
          e.front.set(0, 0, 0.8 * e.s).applyQuaternion(e.q).add(e.p);
          if (eyes) {
            const h = eyes.at(i);
            v1.set(0, 0, 0.42 * e.s).applyQuaternion(e.q).add(e.p);
            h.place(v1, e.q, 0.4 * e.s);
            h.setGaze(0.12 * hk * Math.sin(TAU * (t / 1.1 + i * 0.29)), 0.08 * hk * Math.sin(TAU * (t / 1.5 + i * 0.41)));
            h.setLids(lerp(0.3, 1, e.turn) * (0.8 + 0.2 * wl));
            h.setPupil(lerp(0.5, 0.75, wl));
          } else {
            v1.set(0, 0, 0.76 * e.s).applyQuaternion(e.q).add(e.p);
            slits.setMatrixAt(i, m4.compose(v1, e.q, sc.set(0.38 * e.s, 0.075 * e.s, 0.1 * e.s)));
          }
        }
        eggs.instanceMatrix.needsUpdate = true;
        if (slits) slits.instanceMatrix.needsUpdate = true;

        blue.done(); bone.done(); frame.done(); guys.done();

        // ---- contact: the rope hauls on its ring while taut; the jars rattle as the eggs turn
        if (room) {
          if (ct > 1.72 && slackNow < 0.04) room.touch(ringP, 0.5 + 0.4 * (1 - slackNow / 0.04), 0.03);
          if (ct >= 3.34 && ct < 3.49) room.touch(jarsProp ? jarsProp.p : JARS_AT, 0.6, 0);
          if (ct >= 3.92 && ct < 4.02) room.touch(jarsProp ? jarsProp.p : JARS_AT, 0.3, 0);
        }
        // ---- sound: the script's cues
        if (sounding && pct >= 0) script.cues(pct, ct, say);
        if (!staticPose && !woke) prevT = t;
        probe = { ct, G: E[0].s / S_EGG, out: g('out'), open: g('open'), slack: slackNow, ropeLen, rim: [RIM.c.x, RIM.c.y, RIM.c.z], back: [BACK.c.x, BACK.c.y, BACK.c.z], ext: [...ext] };
      },
      look(s) {
        v1.copy(s.pointer).sub(sec[2].c);
        const yaw = Math.max(-0.7, Math.min(0.7, Math.atan2(v1.x, Math.max(0.05, v1.z))));
        const pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(v1.y, Math.hypot(v1.x, Math.max(0.05, v1.z)))));
        const a = follow.update(yaw, pitch, s);
        hovS.advance(s.t || 0, (tt, gg) => { for (let i = 0; i < EGGS; i++) { gg[2 * i] = i === LATE ? 0 : a.yaw; gg[2 * i + 1] = i === LATE ? 0 : a.pitch; } });
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch, eg: Float64Array.from(hovS.x) };
        try { self.update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
    const setRest = (L) => { ropeLen = L; for (const c of links) c.rest = L; };

    // Own parts: thread against thread, eggs against everything, rope and lines against the net
    root.userData.selfCheck = () => {
      let pen = -1, info = '';
      const f3 = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
      const hit = (a, ra, b, rb, what) => { const d = ra + rb - a.distanceTo(b); if (d > pen) { pen = d; info = `${what} (${f3(a)}) (${f3(b)})`; } };
      const list = (st, c, n) => Array.from({ length: n }, (_, i) => { const a = st.at(c, i); return [a.p.clone(), a.r]; });
      const TA = Array.from({ length: NA }, (_, c) => list(blue, c, ROWS)), TB = Array.from({ length: NB }, (_, c) => list(bone, c, ROWS));
      for (const a of TA) for (const b of TB) for (let i = 0; i < ROWS; i += 2) for (let j = 0; j < ROWS; j += 2) if (a[i][1] && b[j][1]) hit(a[i][0], a[i][1], b[j][0], b[j][1], 'blue x bone');
      const lines = [list(frame, 0, FR), list(frame, 1, FR), list(frame, 2, FR), ...Array.from({ length: GUYS }, (_, c) => list(guys, c, GR))];
      for (let i = 0; i < EGGS; i++) {
        const e = E[i];
        for (let j = i + 1; j < EGGS; j++) hit(e.p, e.s * 1.1, E[j].p, E[j].s * 1.1, 'egg x egg');
        for (const L of [...TA, ...TB, ...lines]) for (const [p, r] of L) if (r) hit(e.p, e.s * 1.1, p, r, 'egg x line');
      }
      for (const L of lines.slice(2)) for (let j = 3; j < L.length; j++) {
        if (!L[j][1]) continue;
        for (const T of [...TA, ...TB]) for (let i = 0; i < ROWS; i += 2) if (T[i][1]) hit(L[j][0], L[j][1], T[i][0], T[i][1], 'line x thread');
      }
      return { pen, info };
    };

    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
