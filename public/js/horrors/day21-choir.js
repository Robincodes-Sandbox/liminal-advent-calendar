/* Day 21: the choir. A rose window of small red hoods rises out of a drowned cathedral: three stone wheels
 * of hooded figures turning like the wheels of a lock and singing in waves, round a conductor whose
 * too-long neck strikes out of the hub to stare. Round 13 rebuild (Robin: "rebuild all entities from first
 * principles ... they can move out of the room to grow i.e. floating in front of the calendar"; "increasing
 * realism of form and structure"). Spec, anatomy and sources: docs/entities/day21.md.
 *
 * What it is made of:
 *  - three wheels of pale stone, each a wheel window in its own right (a moulded rim, an inner band, a round
 *    arch over every bay, mullions, one keystone for its gate), radially apart and each on its own depth,
 *    the innermost in front, as a lock's wheel pack sits on its spindle;
 *  - 25 figures (12, 8 and 5), each a bust: a cape with folds, a deep pointed hood, a dark face set back
 *    in it, a pale jaw that drops and an amber throat behind it (D213);
 *  - a hub with an iris of six stone leaves that hinge forward;
 *  - the conductor: a neck of 18 vertebrae on one cord (entities/strands.js), coiled flat behind the hub
 *    and paid out through it, and a larger hood with one slit eye (eye.js, D211).
 * How it moves: one beat script (entities/beats.js). The rose lifts out of the water, turns edge-on and is
 * carried out past the folded boards as a wheel is carried through a doorway, swings round and grows in
 * three surges (D212, stage.fitView). The inner wheel turns first and picks the next up with a knock; heads
 * lift and jaws drop in waves round each wheel. The gates line up, the iris opens, the neck strikes. Where
 * the conductor looks the figures clap shut and bow. Every figure and the neck read the same script a
 * little late, each by its own amount, so nothing moves as one piece and nothing carries state.
 * Nothing passes through itself by construction: the wheels are radially disjoint (0.70 to 1.0, 0.43 to
 * 0.69, 0.18 to 0.42 of the rose) and on their own depths; figures bow forwards; the neck's coil lies
 * behind every wheel and its free length stays in front of the tallest bowed figure. root.userData.chains
 * is the measure.
 * No dead stop (D122.21; its alt stops the clock for 0.45 s after the strike). No light at run time.
 * The wheel pickups bring in three voices. The iris cuts them off.
 * Static form: the rose at 0.36 radius upright in the cavity, gates out of line, every figure bowed and
 * shut, the iris shut on the conductor. Woken: the iris opens, the conductor's head comes a little way out
 * with its eye a slit on the pointer, the figures nearest the pointer lift their heads.
 * Replay: from 0.3 s. */
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeSurface } from '../entities/surface.js';
import { makeStrands } from '../entities/strands.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeStage } from '../entities/stage.js';
import { makeEyes } from './eye.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const PRESENT = 6.2;
const R0 = 0.36;                       // the rose's radius in its room
const YAW_EDGE = 1.5;                  // edge-on, radians
const WHEELS = [
  { n: 12, rim: 0.97, rw: 0.035, band: 0.72, bw: 0.02, z: 0, base: 0.744, h: 0.25, w0: 0.62 },
  { n: 8, rim: 0.66, rw: 0.028, band: 0.45, bw: 0.016, z: 0.08, base: 0.47, h: 0.21, w0: -0.29 },
  { n: 5, rim: 0.40, rw: 0.024, band: 0.2, bw: 0.014, z: 0.16, base: 0.218, h: 0.19, w0: 0.37 },
];
const NFIG = 25;
const HUB = 0.18, LEAVES = 6;
const N_ROWS = 24, N_VERT = 18;
const HC = 0.4;                        // the conductor's head, in figure heights of 1
const NECK_A = [0, 0, -0.07];          // where the coil ends and the free neck begins
const BOW = 1.15;

export default {
  name: 'The choir',
  presentFor: PRESENT,
  replayFrom: 0.3,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, blend } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const ss = (a, b, x) => sm((x - a) / (b - a));
    const rnd = kit.rng(2121);
    const TH = [0, 0, 0], WCH = ['w0', 'w1', 'w2'], UCH = ['up0', 'up1', 'up2'];
    const root = new THREE.Group();
    const w2 = cavity.w / 2;
    const D122 = chosen('D122.21'), D211 = chosen('D211'), D212 = chosen('D212'), D213 = chosen('D213');
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const BIG = D212 ? 1.62 : 1.0;
    const frozen = D122 ? null : M.freeze([[3.35, 0.45, 0]]);

    // ---- the script
    const script = makeBeats({
      init: { lift: 0, yaw: 0, out: 0, big: 0, w0: WHEELS[0].w0, w1: WHEELS[1].w0, w2: WHEELS[2].w0, up0: 0, up1: 0, up2: 0,
        sing: 0, iris: 0, neck: 0, lid: 0, sw: 0, ga: 0.25, all: 0, lean: 0, kn: 0 },
      beats: [
        // out of the water, edge-on, through the door
        { at: 0.02, dur: 0.33, how: 'smooth', set: { lift: 1 }, cue: ['wet', { at: 'low', strength: 0.5, bulk: 0.8 }] },
        { at: 0.12, dur: 0.4, how: 'smooth', set: { yaw: 1 }, cue: ['creak', { at: 'rose', strength: 0.3, bulk: 0.8, minor: true }] },
        { at: 0.35, dur: 0.75, how: 'smooth', set: { out: 1 }, cue: ['scrape', { at: 'rim', strength: 0.4, bulk: 0.6 }], cueAt: 0.2 },
        // round to face you and the first surge
        { at: 1.08, dur: 0.36, how: 'smooth', set: { yaw: 0 } },
        { at: 1.15, dur: 0.3, how: 'lunge', set: { big: 0.4 }, cue: ['thud', { at: 'rose', strength: 0.55, bulk: 1 }] },
        { at: 1.75, dur: 0.3, how: 'lunge', set: { big: 0.72 }, cue: ['creak', { at: 'rim', strength: 0.35, bulk: 0.9, minor: true }] },
        { at: 2.25, dur: 0.32, how: 'lunge', set: { big: 1 }, cue: ['creak', { at: 'rim', strength: 0.4, bulk: 1 }] },
        { at: 4.3, dur: 0.1, how: 'smooth', set: { kn: 1 }, cue: ['tick', { at: 'w1', strength: 0.45, bulk: 0.5 }] },
        // the wheel pack: the inner wheel first, each picking the next up with a knock
        { at: 1.3, dur: 0.6, how: 'smooth', set: { w2: 1.0 }, cue: ['creak', { at: 'hub', strength: 0.3, bulk: 0.4, minor: true }] },
        { at: 1.9, dur: 1.0, how: 'smooth', set: { w2: 2.0 } },
        { at: 1.9, dur: 1.0, how: 'lunge', set: { w1: -1.0 }, cue: ['tick', { at: 'w1', strength: 0.6, bulk: 0.5 }] },
        { at: 2.3, dur: 0.6, how: 'lunge', set: { w0: 1.0 }, cue: ['tick', { at: 'w0', strength: 0.7, bulk: 0.7 }] },
        // the gates in line: a crawl, never a stop
        { at: 2.9, dur: 0.75, how: 'creep', set: { w2: 2.03, w1: -1.02 } },
        { at: 2.9, dur: 0.7, how: 'creep', set: { w0: 1.012 } },
        // let go one by one, the other way
        { at: 3.6, dur: 1.3, how: 'smooth', set: { w0: 0.72 }, cue: ['creak', { at: 'w0', strength: 0.3, bulk: 0.9, minor: true }] },
        { at: 3.9, dur: 1.0, how: 'smooth', set: { w1: -0.5 } },
        { at: 4.2, dur: 0.7, how: 'smooth', set: { w2: 1.3 }, cue: ['creak', { at: 'hub', strength: 0.29, bulk: 0.42, minor: true }] },
        { at: 4.9, dur: 1.3, how: 'creep', set: { w0: 0.68, w1: -0.44, w2: 1.2 } },
        // heads lift round each wheel, and they sing
        { at: 1.5, dur: 0.5, how: 'smooth', set: { up2: 1 } },
        { at: 1.95, dur: 0.55, how: 'smooth', set: { up1: 1 } },
        { at: 2.35, dur: 0.5, how: 'smooth', set: { up0: 1 }, cue: ['wet', { at: 'low', strength: 0.26, bulk: 0.33, minor: true }], cueAt: 0.31 },
        { at: 1.6, dur: 0.4, how: 'smooth', set: { sing: 1 } },
        // the iris, the strike, the eye
        { at: 2.9, dur: 0.12, how: 'lunge', set: { iris: 1 }, cue: ['snap', { at: 'hub', strength: 0.6, bulk: 0.4 }] },
        { at: 3.08, dur: 0.24, how: 'lunge', set: { neck: 1 }, cue: ['snap', { at: 'head', strength: 0.8, bulk: 0.6 }] },
        { at: 3.3, dur: 0.1, how: 'lunge', set: { lid: 1 }, cue: ['tick', { at: 'head', strength: 0.4, bulk: 0.15 }] },
        // it looks round the wheels: where it looks they shut and bow
        { at: 3.6, dur: 0.3, how: 'smooth', set: { sw: 1 }, cue: ['creak', { at: 'head', strength: 0.3, bulk: 0.5, minor: true }] },
        { at: 3.62, dur: 1.2, how: 'smooth', set: { ga: -0.8 } },
        { at: 4.72, dur: 0.18, how: 'smooth', set: { sw: 0 } },
        // back at you: every jaw at once, the rose leans in
        { at: 4.9, dur: 0.09, how: 'lunge', set: { all: 1 }, cue: ['thud', { at: 'rose', strength: 0.7, bulk: 1 }] },
        { at: 4.9, dur: 0.3, how: 'lunge', set: { lean: 1 } },
        { at: 5.3, dur: 0.35, how: 'smooth', set: { all: 0, sing: 0, lean: 0 } },
        // the neck folds back, the iris shuts, they bow from the outside in
        { at: 5.0, dur: 0.1, how: 'smooth', set: { lid: 0 } },
        { at: 5.05, dur: 0.36, how: 'smooth', set: { neck: 0 } },
        { at: 5.45, dur: 0.12, how: 'lunge', set: { iris: 0 }, cue: ['snap', { at: 'hub', strength: 0.45, bulk: 0.4 }] },
        { at: 5.35, dur: 0.4, how: 'smooth', set: { up0: 0 }, cue: ['tick', { at: 'w0', strength: 0.3, bulk: 0.3, minor: true }] },
        { at: 5.5, dur: 0.4, how: 'smooth', set: { up1: 0 }, cue: ['tick', { at: 'w1', strength: 0.25, bulk: 0.24, minor: true }], cueAt: 0.05 },
        { at: 5.65, dur: 0.4, how: 'smooth', set: { up2: 0 }, cue: ['tick', { at: 'hub', strength: 0.22, bulk: 0.18, minor: true }], cueAt: 0.06 },
      ],
    });
    const g = (ch, t) => script.get(ch, Math.max(0, t));

    // ---- geometry. Everything is in units of the rose's radius; the figures in units of their own height.
    const stone = MAT.make('bone', blend(PALETTE.bone, PALETTE.amber, 0.29), { rim: 0.25, side: 'double', print: 'dots', printScale: 26 });
    function wheelGeo(W, k) {
      const gs = [];
      const d = W.rw * 0.62, w = W.rw, R = W.rim;
      const prof = [[R - w, -d], [R + w, -d], [R + w, d], [R + 0.55 * w, d], [R + 0.4 * w, 0.4 * d], [R - 0.4 * w, 0.4 * d], [R - 0.55 * w, d], [R - w, d], [R - w, -d]]
        .map(([x, y]) => new THREE.Vector2(x, y));
      const rimG = new THREE.LatheGeometry(prof, 96); rimG.rotateX(Math.PI / 2); gs.push(rimG);
      gs.push(new THREE.TorusGeometry(W.band, W.bw, 6, 72));
      const half = Math.PI / W.n, rho = (R - w - 0.004) / (Math.cos(half) + Math.sin(half)), arcR = rho * Math.sin(half);
      for (let j = 0; j < W.n; j++) {
        const a = Math.PI / 2 + (j + 0.5) * TAU / W.n;
        const arch = new THREE.TorusGeometry(arcR, 0.011, 5, 14, Math.PI);
        arch.rotateZ(a - Math.PI / 2); arch.translate(Math.cos(a) * rho * Math.cos(half), Math.sin(a) * rho * Math.cos(half), 0);
        gs.push(arch);
        const len = rho - W.band;
        const mul = new THREE.CylinderGeometry(0.011, 0.014, len, 6);
        mul.translate(0, W.band + len / 2, 0); mul.rotateZ(a + half - Math.PI / 2); gs.push(mul);
      }
      // the gate's keystone at the top, pointing in, and the drive lug on the face of the rim a third round
      const key = new THREE.ConeGeometry(w * 0.9, w * 2.6, 4); key.rotateZ(Math.PI); key.translate(0, R - w * 0.5, d + w * 0.35); gs.push(key);
      const lug = new THREE.CylinderGeometry(w * 0.5, w * 0.62, w * 0.9, 8); lug.rotateX(Math.PI / 2); lug.translate(0, R, d + w * 0.3);
      lug.rotateZ(TAU * (0.31 + 0.07 * k)); gs.push(lug);
      return mergeGeometries(gs);
    }
    const wheels = WHEELS.map((W, k) => { const m = kit.mesh(wheelGeo(W, k), stone); m.matrixAutoUpdate = false; m.frustumCulled = false; root.add(m); return m; });

    // a hood: turned round its own front-to-back axis, a rolled edge round the opening, the crown pulled up and back to a point
    function hoodGeo() {
      const p = [[0.002, -0.3], [0.1, -0.285], [0.19, -0.23], [0.255, -0.13], [0.28, 0], [0.275, 0.1], [0.25, 0.17], [0.225, 0.2], [0.2, 0.195], [0.19, 0.16], [0.2, 0.08]]
        .map(([x, y]) => new THREE.Vector2(x, y));
      const gq = new THREE.LatheGeometry(p, 20); gq.rotateX(Math.PI / 2);
      const P = gq.attributes.position;
      for (let i = 0; i < P.count; i++) {
        let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        const k = ss(0.02, 0.26, y) * ss(0.14, -0.2, z);
        y += 0.25 * k; z -= 0.1 * k * k; x *= 1 - 0.45 * k * k;
        // the cloth hangs a little fuller under the chin
        if (y < 0) y *= 1 + 0.44 * ss(-0.05, 0.2, z);
        P.setXYZ(i, x, y, z);
      }
      gq.computeVertexNormals();
      return gq;
    }
    function capeGeo() {
      const p = [[0.4, 0], [0.385, 0.05], [0.31, 0.24], [0.21, 0.4], [0.13, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
      const gq = new THREE.LatheGeometry(p, 21);
      const P = gq.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x);
        const f = 1 + 0.1 * Math.cos(7 * a) * (1 - y / 0.5);
        P.setXYZ(i, x * f, y, z * f * 0.8);
      }
      gq.computeVertexNormals();
      return gq;
    }
    const RED = blend(PALETTE.redDark, PALETTE.red, 0.56), DARK = blend(PALETTE.redDark, PALETTE.ink, 0.25);
    const cloth = MAT.make('petal', RED, { rim: 0.45, print: 'hatch', printScale: 30 });
    const cloth2 = MAT.make('petal', DARK, { rim: 0.4, print: 'hatch', printScale: 30 });
    const HG = hoodGeo();
    const capes = kit.instanced(capeGeo(), cloth2, NFIG);
    const hoods = kit.instanced(HG, cloth, NFIG);
    const faceG = new THREE.SphereGeometry(1, 12, 9); faceG.scale(0.175, 0.26, 0.091); faceG.translate(0, 0.005, 0.081);
    const faces = kit.instanced(faceG, MAT.make('bone', blend(PALETTE.bone, PALETTE.slate, 0.3), { rim: 0.2 }), NFIG);
    // two pits for eyes, one mesh
    const pitG = mergeGeometries([-1, 1].map((sd) => { const x = new THREE.SphereGeometry(1, 8, 6); x.scale(0.034, 0.079, 0.024); x.translate(sd * 0.07, 0.055, 0.159); return x; }));
    const pits = kit.instanced(pitG, MAT.make('chitin', PALETTE.ink, { rim: 0.1 }), NFIG);
    const jawG = new THREE.SphereGeometry(1, 12, 5, 0, TAU, Math.PI * 0.56, Math.PI * 0.44); jawG.scale(0.135, 0.17, 0.08); jawG.translate(0, -0.04, 0.085);
    const jaws = kit.instanced(jawG, MAT.make('bone', blend(PALETTE.bone, PALETTE.grey, 0.15), { rim: 0.3, side: 'double' }), NFIG);
    const glowG = new THREE.SphereGeometry(1, 10, 7); glowG.scale(0.071, 0.116, 0.041);
    const glows = kit.instanced(glowG, D213 ? kit.mat(PALETTE.amber, { emissive: 2.6, glow: PALETTE.amber }) : kit.mat(PALETTE.ink), NFIG);
    // an iris leaf: hinged along x at the origin, lying towards the hub's middle (+y), ribbed
    function leafGeo() {
      const s = new THREE.Shape();
      const hw = HUB * Math.sin(Math.PI / LEAVES) * 0.94, L = HUB * 0.97;
      s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw * 0.12, L); s.lineTo(-hw * 0.12, L); s.closePath();
      const gq = new THREE.ExtrudeGeometry(s, { depth: 0.016, bevelEnabled: false });
      gq.translate(0, 0, -0.008);
      const rib = new THREE.CylinderGeometry(0.008, 0.013, L * 0.9, 5); rib.translate(0, L * 0.47, 0.012);
      return mergeVertices(mergeGeometries([gq.index ? gq.toNonIndexed() : gq, rib.toNonIndexed()]));
    }
    const leaves = kit.instanced(leafGeo(), stone, LEAVES);
    for (const m of [capes, hoods, faces, pits, jaws, glows, leaves]) { m.frustumCulled = false; root.add(m); }
    glows.castShadow = false;

    // A drowned vestment caught under the rose. Folds are gathered at the stone
    // and draw out into separate wet tails. A tug takes time to reach the hem.
    const vestment = makeSurface(kit, MAT.make('petal', DARK, { side: 'double', rim: 0.48,
      print: 'hatch', printScale: 58 }), { cols: 144, rows: 32 });
    root.add(vestment.mesh);
    const bells = kit.instanced(new THREE.LatheGeometry([
      [0.002, 0.1], [0.032, 0.075], [0.038, 0.014], [0.052, -0.012],
      [0.057, -0.025], [0.049, -0.025], [0.032, 0.03], [0.001, 0.06],
    ].map(a => new THREE.Vector2(...a)), 12), stone, 9);
    bells.frustumCulled = false; root.add(bells);
    const fringe = makeStrands(kit, MAT.make('skin', blend(PALETTE.amber, PALETTE.ink, 0.43), { rim: 0.4 }),
      { count: 9, rows: 18, radial: 6 });
    root.add(fringe.mesh);
    const ropes = Array.from({ length: 18 }, () => V()), ropeWidths = new Float32Array(18);
    const hems = Array.from({ length: 9 }, () => V());
    // the conductor
    const cHood = kit.mesh(HG, MAT.make('petal', blend(PALETTE.ink, PALETTE.redDark, 0.45), { rim: 0.5, print: 'hatch', printScale: 30 }));
    cHood.matrixAutoUpdate = false; cHood.frustumCulled = false; root.add(cHood);
    const cFace = kit.mesh(faceG, MAT.make('chitin', PALETTE.ink, { rim: 0.15 }));
    cFace.matrixAutoUpdate = false; cFace.frustumCulled = false; root.add(cFace);
    const neck = makeStrands(kit, MAT.make('skin', blend(PALETTE.bone, PALETTE.ink, 0.5), { rim: 0.3 }), { count: 1, rows: N_ROWS, radial: 8 });
    root.add(neck.mesh);
    const vertG = new THREE.TorusGeometry(1, 0.3, 5, 10);
    const verts = kit.instanced(vertG, MAT.make('bone', blend(PALETTE.bone, PALETTE.grey, 0.45), { rim: 0.25 }), N_VERT);
    verts.frustumCulled = false; root.add(verts);
    const eyes = D211 ? makeEyes(kit, 1, { pupil: 'slit', seed: 21, palette: { skin: blend(PALETTE.ink, PALETTE.redDark, 0.4) } }) : null;
    const eye = eyes ? eyes.at(0) : null;
    if (eyes) root.add(eyes.group);

    // ---- the figures
    const FIG = [];
    WHEELS.forEach((W, k) => { for (let j = 0; j < W.n; j++) FIG.push({ k, j, a: Math.PI / 2 + j * TAU / W.n , W, lag: rnd.range(0.0, 0.11), seed: rnd.range(0, TAU), hc: V(), up: 0, jaw: 0 }); });
    // the gate is at the top between two figures
    for (const f of FIG) f.a += Math.PI / f.W.n;
    const SING = [{ f: 1.5, m: 2 }, { f: -1.9, m: 1 }, { f: 2.4, m: 1 }];

    // ---- the neck's path: a flat coil behind the hub, then up through it; the free length is laid each frame
    const COIL = [];
    {
      const NS = 44, zc = -0.2;
      for (let i = 0; i <= NS; i++) { const u = i / NS, a = u * 1.25 * TAU + 0.6, rr = lerp(0.3, 0.1, u); COIL.push(V(Math.cos(a) * rr, Math.sin(a) * rr, zc)); }
      const E = COIL[NS].clone(), Tg = E.clone().sub(COIL[NS - 1]).normalize();
      const c1 = E.clone().addScaledVector(Tg, 0.1), A = V(...NECK_A), c2 = V(0, 0, -0.17);
      for (let i = 1; i <= 12; i++) {
        const u = i / 12, u1 = 1 - u;
        COIL.push(V().addScaledVector(E, u1 * u1 * u1).addScaledVector(c1, 3 * u1 * u1 * u).addScaledVector(c2, 3 * u1 * u * u).addScaledVector(A, u * u * u));
      }
    }
    const COIL_L = [0];
    for (let i = 1; i < COIL.length; i++) COIL_L.push(COIL_L[i - 1] + COIL[i].distanceTo(COIL[i - 1]));
    const LS = COIL_L[COIL.length - 1];
    const NF = 20, FWD = Array.from({ length: NF + 1 }, () => V()), FWD_L = new Float32Array(NF + 1);
    let LF = 0;
    const b0 = V(...NECK_A), b1 = V(), b2 = V(), b3 = V();
    function layFree() {
      for (let i = 0; i <= NF; i++) {
        const u = i / NF, u1 = 1 - u;
        FWD[i].set(0, 0, 0).addScaledVector(b0, u1 * u1 * u1).addScaledVector(b1, 3 * u1 * u1 * u).addScaledVector(b2, 3 * u1 * u * u).addScaledVector(b3, u * u * u);
        FWD_L[i] = i ? FWD_L[i - 1] + FWD[i].distanceTo(FWD[i - 1]) : 0;
      }
      LF = FWD_L[NF];
    }
    function pathAt(a, out) {
      if (a <= LS) {
        a = Math.max(0, a);
        let i = 1; while (i < COIL.length - 1 && COIL_L[i] < a) i++;
        const u = (a - COIL_L[i - 1]) / Math.max(1e-9, COIL_L[i] - COIL_L[i - 1]);
        return out.copy(COIL[i - 1]).lerp(COIL[i], u);
      }
      a = Math.min(LF, a - LS);
      let i = 1; while (i < NF && FWD_L[i] < a) i++;
      const u = (a - FWD_L[i - 1]) / Math.max(1e-9, FWD_L[i] - FWD_L[i - 1]);
      return out.copy(FWD[i - 1]).lerp(FWD[i], u);
    }
    const ptsN = Array.from({ length: N_ROWS }, () => V()), radN = new Float32Array(N_ROWS);

    // ---- sound: the script's cues, at most 7 a second (5 for the minor ones)
    const heard = [];
    let now = 0;
    const cueAt = { rose: V(), low: V(), rim: V(), hub: V(), head: V(), w0: V(), w1: V() };
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      kit.cue(name, { p: cueAt[o.at] || cueAt.rose, strength: o.strength, bulk: o.bulk });
    }

    // ---- state (none carried between frames but the cue clock and the last woken pose)
    const follow = kit.follow({ hold: 0.45, cut: 0.75, rate: 1.1 });
    let woke = null, lastWoke = null, prevT = -1, prevSettle = -1, probe = {};
    const RM = new THREE.Matrix4(), RMi = new THREE.Matrix4(), mW = new THREE.Matrix4(), mF = new THREE.Matrix4(), mH = new THREE.Matrix4(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4();
    const Qr = new THREE.Quaternion(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eul = new THREE.Euler();
    const Pc = V(), C = V(), v = V(), w = V(), sc = V(), camL = V(), gz = V(), gzT = V(), Hn = V(), T = V(), tgt = V(), headC = V(), headR = V(), up = V(0, 1, 0), O = V(), Zv = V(0, 0, 1);
    let Sr = R0, neckShown = 0, headRad = 0;
    const pt = (p, r) => [p.x, p.y, p.z, r];
    const wheelOf = (k) => FIG.filter((f) => f.k === k);
    const WF = [0, 1, 2].map(wheelOf);
    root.userData.parts = [
      { name: 'rose', group: 'rose', objects: [wheels[0], capes], probe: () => [pt(Pc, 0.3 * Sr)] },
      ...[0, 1, 2].map((k) => ({ name: `wheel ${k + 1}`, group: `wheel ${k + 1}`, objects: [wheels[k], ...(k ? [] : [hoods, faces, pits, jaws, glows])],
        probe: () => [0, 1, 2].map((i) => { const f = WF[k][Math.floor(i * WF[k].length / 3)]; return pt(f.hc, 0.27 * f.W.h * Sr); }) })),
      { name: 'vestment', group: 'rose', objects: [vestment.mesh, fringe.mesh, bells],
        probe: () => hems.map((h) => pt(h, vestment.mesh.visible ? 0.01 * Sr : 0)) },
      { name: 'neck', group: 'conductor', objects: [neck.mesh, verts, cHood, cFace], probe: () => [5, 8, 11, 14, 17, 20, 23].map((i) => pt(ptsN[i], neckShown > 0.03 ? radN[i] : 0)) },
      { name: 'iris', group: 'rose', objects: [leaves], probe: () => [pt(cueAt.hub, 0.12 * Sr)] },
      ...(eye ? eye.parts(root, 'eye').map((p) => ({ ...p, group: 'conductor', probe: () => { const r = p.probe(); return neckShown > 0.03 ? r : r.map((x) => [x[0], x[1], x[2], 0]); } })) : []),
    ];
    root.userData.chains = () => [
      { name: 'neck', pts: ptsN.map((p, i) => [p.x, p.y, p.z, radN[i]]), head: [headC.x, headC.y, headC.z, headRad] },
      ...FIG.map((f) => ({ name: `figure ${f.k + 1}.${f.j + 1}`, pts: [[f.ca.x, f.ca.y, f.ca.z, 0.2 * f.W.h * Sr], [f.hc.x, f.hc.y, f.hc.z, 0.25 * f.W.h * Sr]] })),
    ];
    for (const f of FIG) f.ca = V();
    root.userData.probe = () => probe;
    root.userData.dim = 0;

    function update(s) {
      const staticPose = s.phase === 'static';
      const fs = staticPose ? 0 : (s.fromStatic || 0);
      const settle = staticPose ? 1 : (s.settle || 0);
      if (staticPose && !woke) lastWoke = null;
      const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs, t: lastWoke.t } : null);
      const wl = Wk ? Wk.wake : 0;
      const t = staticPose ? 0 : s.t;
      const ct = frozen ? frozen(t) : t;
      const live = D122 ? t : ct;
      const perform = !staticPose && !woke;
      now = t;
      if (t < prevT) { prevT = -1; prevSettle = -1; }
      // going home: it shrinks, turns edge-on, is drawn back in, turns to face the door and sinks
      const hm = (a, b) => (staticPose ? 1 : Math.max(sm(clamp01((settle - a) / (b - a))), fs));
      const Kall = hm(0, 1), Kbig = hm(0, 0.36), Kout = hm(0.4, 0.8), Klift = hm(0.86, 1), Kfig = hm(0, 0.25);
      const yawHome = staticPose ? 0 : ss(0.26, 0.44, settle) * (1 - ss(0.76, 0.93, settle)) * (1 - fs);
      const liveK = 1 - Kall;

      const lift = g('lift', ct) * (1 - Klift), out = g('out', ct) * (1 - Kout), big = g('big', ct) * (1 - Kbig);
      const yawK = Math.max(g('yaw', ct) * (1 - Kall), yawHome);

      // ---- where it goes and how large (D212), wholly in view
      stage.view();
      const cam = stage.cam;
      // the middle of the view on the face of the calendar
      const kz = cam.fwd.z < -1e-3 ? -cam.pos.z / cam.fwd.z : 0;
      tgt.copy(cam.pos).addScaledVector(cam.fwd, kz);
      C.set(Math.max(-1, Math.min(1, tgt.x)) * 0.75, Math.max(-1, Math.min(1, tgt.y)) * 0.55, 0);
      C.z = 0.5 + 0.35 * BIG;
      let S = BIG * stage.fitView(C, BIG * 1.1);
      S = Math.max(0.55, S);
      C.z = 0.5 + 0.35 * S;
      Sr = lerp(R0, S, big);
      const psi = yawK * YAW_EDGE + big * Math.atan2(cam.pos.x - C.x, Math.max(1, cam.pos.z)) * 0.5;
      const lean = g('lean', ct) * liveK;
      const tilt = big * (0.05 * Math.sin(live * 0.9) + 0.12 * lean) - big * Math.atan2(cam.pos.y - C.y, Math.max(1, cam.pos.z)) * 0.5;
      const roll = big * 0.03 * Math.sin(live * 0.7 + 1);
      Qr.setFromEuler(eul.set(tilt, psi, roll, 'YXZ'));
      // edge-on it slides past the folded boards, a touch into them so they give
      const f = kit.fold, cs = Math.abs(Math.cos(psi)), sn = Math.abs(Math.sin(psi));
      const halfL = R0 * (1.01 * cs + 0.24 * sn), halfR = R0 * (1.01 * cs + 0.38 * sn);
      const edgeL = R0 * (1.01 * Math.cos(YAW_EDGE) + 0.24 * Math.sin(YAW_EDGE));
      const xPass = f && f.x1 - f.x0 > 1e-4 ? f.x1 + edgeL - 0.012 : -0.2;
      const yk = yawK * yawK * yawK;
      const zc = lerp(-0.72, 0.64, out);
      Pc.set(lerp(0.05, xPass, yk) * (1 - ss(0.84, 1, out)), lerp(-0.08, 0, lift), zc);
      if (zc - R0 * 1.01 * sn - 0.1 < 0 && big < 0.01) {
        Pc.x = Math.max(-w2 + halfL + 0.012, Math.min(w2 - halfR - 0.012, Pc.x));
        if (f && f.x1 - f.x0 > 1e-4 && zc + R0 * sn > f.z0 && zc - R0 * sn < f.z1) {
          v.set(Pc.x - halfL, Pc.y, Math.max(f.z0, Math.min(f.z1, zc)));
          const x0 = v.x;
          kit.keepOut(v, 0.004, perform ? 0.7 : 0);
          if (v.x > x0) Pc.x += v.x - x0;
          cueAt.rim.copy(v);
        }
      }
      Pc.lerp(C, big);
      Pc.y += big * 0.415 + big * 0.06 * Math.sin(live * 1.3); Pc.x += big * liveK * 0.05 * Math.sin(live * 0.9 + 2);
      RM.compose(Pc, Qr, sc.set(Sr, Sr, Sr));
      RMi.copy(RM).invert();
      camL.copy(cam.pos).applyMatrix4(RMi);
      cueAt.rose.copy(Pc); cueAt.low.set(Pc.x, Pc.y - Sr * 0.8, Pc.z);
      cueAt.hub.set(0, 0, WHEELS[2].z).applyMatrix4(RM);
      if (perform && kit.interior && ((lift > 0.03 && lift < 0.97) || (settle > 0.86 && settle < 0.99))) kit.interior.touch(cueAt.low, 0.6, 0.3);

      // ---- the wheels
      for (let k = 0; k < 3; k++) TH[k] = TAU * lerp(g(WCH[k], ct), WHEELS[k].w0, Kall);
      for (let k = 0; k < 3; k++) {
        mW.makeRotationZ(TH[k]); mW.setPosition(0, 0, WHEELS[k].z);
        wheels[k].matrix.multiplyMatrices(RM, mW);
      }
      cueAt.w0.set(0, 0.97, 0).applyMatrix4(wheels[0].matrix); cueAt.w1.set(0, 0.66, 0).applyMatrix4(wheels[1].matrix);

      const wet = ss(0.28, 0.98, big);
      vestment.mesh.visible = fringe.mesh.visible = bells.visible = wet > 0;
      if (wet > 0) {
        const pull = g('all', ct) * liveK;
        vestment.write((i, j, u, v, point) => {
          const a = (u - 0.5) * 2.14;
          const phase = 2.3 * live - 2.8 * v + a;
          const fold = TAU * 9 * u + 0.36 * v * Math.sin(phase);
          const hem = 0.46 + 0.26 * Math.cos(9 * a) + 0.082 * Math.sin(41 * a) + 0.19 * Math.cos(3 * a);
          const l = v * wet;
          const billow = 0.075 * Math.sin(phase) + 0.025 * Math.cos(1.6 * phase);
          const scallop = 0.069 * Math.sin(fold) + 0.018 * Math.cos(2 * fold);
          point.set(0.976 * Math.sin(a) + l * (billow - 0.095 * a),
            -0.976 * Math.cos(a) - l * (0.128 + hem - 0.11 * pull),
            -0.012 + l * (0.24 + scallop + 0.13 * Math.sin(phase + a) + 0.06 * pull));
          point.applyMatrix4(RM);
        });
        vestment.done();
        fringe.begin();
        for (let j = 0; j < 9; j++) {
          const hem = vestment.at(32, 8 + 16 * j, hems[j]);
          const len = Sr * wet * (0.155 + 0.07 * Math.sin(j * 17.8));
          for (let k = 0; k < ropes.length; k++) {
            const u = k / 17, sway = 0.35 * Math.sin(live * 3.3 - 0.89 * u + j * 0.83);
            ropes[k].set(hem.x + len * u * sway, hem.y - len * u, hem.z + 0.031 * wet * Math.sin(Math.PI * u));
            ropeWidths[k] = Sr * wet * 0.007;
          }
          fringe.set(j, ropes, ropeWidths);
          const scale = Sr * wet * (j % 2 ? 0.76 : 1);
          mA.makeScale(scale, scale, scale);
          mA.setPosition(ropes[17].x, ropes[17].y - 0.083 * scale, ropes[17].z);
          bells.setMatrixAt(j, mA);
        }
        fringe.done();
        bells.instanceMatrix.needsUpdate = true;
      } else {
        for (let j = 0; j < hems.length; j++) {
          const a = ((j + 0.5) / hems.length - 0.5) * 2.14;
          hems[j].set(0.976 * Math.sin(a), -0.976 * Math.cos(a), -0.012).applyMatrix4(RM);
        }
      }

      // ---- the conductor: where it looks (a moment late), how far out
      const th = ct - 0.07;
      const neckK = Math.max(g('neck', ct) * (1 - Kfig), 0.31 * wl);
      const irisK = Math.max(g('iris', ct) * (1 - Kfig), ss(0, 0.5, wl));
      const sw = g('sw', th) * liveK, ga = TAU * g('ga', th);
      // full reach: at you, or over the wheel it is looking at
      w.set(camL.x, camL.y, Math.max(0.5, camL.z)).sub(b0).normalize();
      if (Wk) { w.x += 0.5 * Wk.yaw * wl; w.y += 0.5 * Wk.pitch * wl; w.normalize(); }
      T.copy(b0).addScaledVector(w, 1.02);
      T.x -= 0.23 * big; T.x += 0.05 * Math.sin(live * 1.7) * liveK; T.y += 0.1 + 0.04 * Math.sin(live * 2.3 + 1) * liveK;
      gz.copy(w);
      v.set(0.61 * Math.cos(ga), 0.61 * Math.sin(ga), 0.84);
      T.lerp(v, sw);
      gzT.set(0.86 * Math.cos(ga - 0.12), 0.86 * Math.sin(ga - 0.12), 0.12).sub(v).normalize();
      // half at the wheel, half still at you, so the eye is never turned away
      gz.lerp(gzT, 0.28 * sw).normalize();
      if (T.z < 0.86) T.z = 0.86;
      // straight up the axis through the hub first, sideways only once it is clear of the inner wheel
      const latK = ss(0.5, 1, neckK);
      Hn.set(lerp(b0.x, T.x, latK), lerp(b0.y, T.y, latK), lerp(b0.z, T.z, neckK));
      b1.set(0, 0, NECK_A[2] + 0.5 * neckK);
      // the neck's middle reads the script later still: the head leads, the S follows
      const sw2 = g('sw', ct - 0.16) * liveK, ga2 = TAU * g('ga', ct - 0.16);
      b2.copy(Hn).addScaledVector(gz, -0.34 * neckK);
      b2.x += neckK * (0.1 * Math.cos(ga2) * sw2); b2.y += neckK * (0.16 * (1 - sw2) + 0.1 * Math.sin(ga2) * sw2);
      if (b2.z < b1.z * 0.8) b2.z = b1.z * 0.8;
      b3.copy(Hn);
      layFree();
      neckShown = neckK;
      for (let i = 0; i < N_ROWS; i++) {
        const u = i / (N_ROWS - 1);
        pathAt(LF + u * LS, ptsN[i]).applyMatrix4(RM);
        radN[i] = lerp(0.05, 0.036, u) * Sr;
      }
      neck.begin(); neck.set(0, ptsN, radN); neck.done();
      for (let c = 0; c < N_VERT; c++) {
        const a = LF + ((c + 0.5) / N_VERT) * LS;
        pathAt(a, v); pathAt(a + 0.02, w).sub(v);
        if (w.lengthSq() < 1e-12) w.set(0, 0, 1);
        w.normalize().transformDirection(RM);
        q.setFromUnitVectors(Zv, w);
        const rr = lerp(0.05, 0.036, (c + 0.5) / N_VERT) * 1.12 * Sr;
        verts.setMatrixAt(c, mA.compose(v.applyMatrix4(RM), q, sc.set(rr, rr, rr * 1.5)));
      }
      verts.instanceMatrix.needsUpdate = true;
      // the head: the hood's back sits over the neck's end, its face along the gaze
      mA.lookAt(gz, O, up); q.setFromRotationMatrix(mA);
      headR.copy(Hn).addScaledVector(gz, 0.1);
      const hs = HC * Sr * (1 + 1.21 * latK);
      q2.copy(Qr).multiply(q);
      headC.copy(headR).applyMatrix4(RM);
      cHood.matrix.compose(headC, q2, sc.set(hs, hs, hs));
      cFace.matrix.copy(cHood.matrix);
      headRad = 0.3 * hs;
      cueAt.head.copy(headC);
      if (eye) {
        v.set(0, 0, 0.075).applyQuaternion(q).multiplyScalar(hs / Sr).add(headR).applyMatrix4(RM);
        eye.place(v, q2, 0.18 * hs);
        eye.setShine(0.72 * neckK);
        const lid = Math.max(g('lid', ct) * (1 - Kfig), 0.38 * ss(0.5, 1, wl));
        eye.setLids(lid);
        eye.setPupil(perform ? lerp(0.45, 0.2, clamp01(g('lid', ct - 0.25))) : 0.3);
        if (Wk) w.set(Pc.x + Wk.yaw * 3, Pc.y + Wk.pitch * 3, Pc.z + 8);
        else { w.copy(camL).lerp(v.set(0.86 * Math.cos(ga), 0.86 * Math.sin(ga), 0.12), sw).applyMatrix4(RM); }
        eye.aim(root.localToWorld(w), staticPose ? 0 : ct, { micro: staticPose ? 0 : liveK });
      }

      // ---- the iris
      for (let j = 0; j < LEAVES; j++) {
        const a = j * TAU / LEAVES;
        const late = Math.max(g('iris', ct - 0.012 * j) * (1 - Kfig), ss(0, 0.5, wl));
        mA.makeRotationZ(a); mA.setPosition(0, 0, WHEELS[2].z);
        mB.makeRotationX((Math.PI / 2) * late * (1 + 0.07 * liveK * Math.sin(live * 4.3 + j * 1.7))); mB.setPosition(0, -HUB, 0);
        mF.multiplyMatrices(RM, mA).multiply(mB);
        leaves.setMatrixAt(j, mF);
      }
      leaves.instanceMatrix.needsUpdate = true;

      // ---- the figures: each reads the script a little late, by its own amount
      const px = Wk ? Wk.yaw * 1.1 : 0, py = Wk ? Wk.pitch * 1.1 : 0;
      let n = 0;
      for (const fg of FIG) {
        const W = fg.W, k = fg.k, tau = ct - fg.lag, frac = fg.j / W.n;
        const phi = TH[k] + fg.a;
        let upK = ss(0, 0.3, g(UCH[k], tau) * 1.3 - frac);
        let jaw = upK * g('sing', tau) * Math.pow(0.5 + 0.5 * Math.sin(TAU * (SING[k].f * (D122 ? t : tau) - SING[k].m * frac)), 1.6);
        // under the conductor's eye they shut and bow
        const swf = g('sw', tau - 0.05), gaf = TAU * g('ga', tau - 0.05);
        let dA = (phi - gaf) % TAU; if (dA > Math.PI) dA -= TAU; if (dA < -Math.PI) dA += TAU;
        const hush = swf * ss(1.34, 0.14, Math.abs(dA));
        upK *= 1 - 0.85 * hush; jaw *= 1 - hush;
        jaw = Math.max(jaw, g('all', tau * 0.5 + ct * 0.5) * upK);
        upK *= 1 - Kfig; jaw *= 1 - Kfig;
        let turn = 0.31 * Math.sin(1.1 * live + fg.seed) * upK - 0.42 * g('all', tau) * liveK * Math.cos(phi);
        if (Wk) {
          const fx = Math.cos(phi) * (W.base + 0.6 * W.h), fy = Math.sin(phi) * (W.base + 0.6 * W.h);
          const near = wl * ss(0.8, 0.2, Math.hypot(fx - px, fy - py));
          upK = Math.max(upK, 0.8 * near); jaw = Math.max(jaw, 0.2 * near);
        }
        fg.up = upK; fg.jaw = jaw;
        const pitch = lerp(BOW, -0.1, upK) + 0.03 * Math.sin(1.3 * live + fg.seed * 2) * liveK;
        mA.makeRotationZ(phi - Math.PI / 2); mA.setPosition(0, 0, WHEELS[k].z);
        const stand = upK * big * (k === 0 ? 1 : 0.36);
        const width = W.h * (1 + 0.47 * stand);
        mB.makeScale(width, W.h * (1 + 0.68 * stand), width);
        mB.setPosition(0, W.base, 0.32 * W.h + 0.024 + 0.027 * stand);
        mF.multiplyMatrices(RM, mA).multiply(mB);
        capes.setMatrixAt(n, mF);
        fg.ca.set(0, 0.3, 0).applyMatrix4(mF);
        mA.makeRotationFromEuler(eul.set(pitch, turn, 0, 'XYZ')); mA.setPosition(0, 0.45, 0);
        mB.makeTranslation(0, 0.25, 0.03);
        mH.multiplyMatrices(mF, mA).multiply(mB);
        hoods.setMatrixAt(n, mH); faces.setMatrixAt(n, mH); pits.setMatrixAt(n, mH);
        fg.hc.set(0, 0, 0).applyMatrix4(mH);
        mA.makeRotationX(0.8 * jaw);
        mB.multiplyMatrices(mH, mA);
        jaws.setMatrixAt(n, mB);
        // the mouth: a slit when shut, a hole as the jaw drops
        mA.makeScale(0.7 + 0.3 * jaw, 0.035 + 0.965 * jaw, 1); mA.setPosition(0, -0.07 - 0.035 * jaw, 0.164 - 0.011 * jaw);
        mB.multiplyMatrices(mH, mA);
        glows.setMatrixAt(n, mB);
        n++;
      }
      for (const m of [capes, hoods, faces, pits, jaws, glows]) m.instanceMatrix.needsUpdate = true;
      root.userData.dim = 0.5 * big * liveK;

      // ---- sound
      if (perform && fs < 0.5) {
        if (prevT >= 0 && settle <= 0) script.cues(frozen ? frozen(prevT) : prevT, ct, say);
        const xK = (a) => prevSettle >= 0 && prevSettle < a && settle >= a;
        if (xK(0.03)) say('creak', { at: 'rose', strength: 0.35, bulk: 1 });
        if (xK(0.45)) say('scrape', { at: 'rim', strength: 0.35, bulk: 0.6 });
        if (xK(0.9)) say('wet', { at: 'low', strength: 0.45, bulk: 0.8 });
      }
      if (perform) { prevT = t; prevSettle = settle; }
      probe = { ct, S, Sr, big, out, yawK, x: Pc.x, neckK, LF, fold: f };
    }

    const self = {
      root,
      update,
      look(s) {
        const a = follow.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch, t: s.t };
        try { update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
    update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
