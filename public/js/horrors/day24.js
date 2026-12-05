/* Day 24: the last door. Inside the box is a wall, and in the wall a second door, small, of the same amber
 * planks as the calendar's own (the wall and the black beyond it are the room, interiors.js 'void').
 * Something behind it knocks, twice; a tip comes through the crack and curls round the edge, and the door
 * is dragged open on held frames, groaning, then flung back against the wall. Beyond is black space, and
 * in it, filling the doorway, a vast closed eye ringed by three toothed wheels. The arms pour out through
 * the doorway: one over the sill and down the calendar's face, one to the folded boards, one up onto the
 * face above, one at you. The wheels turn, each on its own clock and its own way, and lock one by one,
 * their red marks under the pawls: clack, clack, CLACK. Everything stops. Then the eye opens, in held
 * frames, a keyhole for a pupil, and looks at you, and keeps looking wherever the pointer goes, while
 * the wheels spin again and the arms reach and slap. Settling, the arms slide back the way they came,
 * the eye shuts and the door swings to, ajar.
 * Static form: the inner door ajar, the eye closed behind it, the arms coiled round it, the wheels
 * stopped with their marks astray. Woken, the lids part a little and the eye follows the pointer
 * through the gap; the door gives a few degrees, a wheel creeps, a tip twitches. */
import { makeEye } from './eye.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The inner doorway, horror units: interiors.js 'void' cuts it in the wall it builds (keep the two alike).
const DW = { x0: -0.17, x1: 0.27, top: 0.3, front: -0.26, back: -0.29 };
const LW = DW.x1 - DW.x0 - 0.01, LT = 0.018, LY0 = -0.494, LY1 = DW.top - 0.006;   // the leaf
const AJAR = 0.42, OPEN = 1.72;            // radians, swung out towards the viewer, hinged on the left
const EYE = { x: 0.05, y: -0.1, z: -0.445, fwd: -0.405, R: 0.14, keep: 0.168 };
const RINGS = [
  { r0: 0.215, r1: 0.25, z: -0.5, rest: 5, dir: -1, align: 2.45 },
  { r0: 0.27, r1: 0.305, z: -0.53, rest: -8, dir: 1, align: 2.6 },
  { r0: 0.325, r1: 0.36, z: -0.56, rest: 11, dir: 1, align: 2.75 },
];
const TOOTH = (Math.PI * 2) / 24;
const STOP = 2.75, STOP_FOR = 0.3;          // the dead stop, after the last wheel locks
const N = 16;                               // points down an arm

export default {
  name: 'The last door',
  presentFor: 5,
  // a replay starts as the door is dragged open (the knocks are for a first opening)
  replayFrom: 0.95,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity } = kit;
    const M = kit.motion;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    const P = 5;
    const mtOf = M.freeze([[STOP, STOP_FOR, 0]]);

    /* ---- materials ------------------------------------------------------------------------------ */
    const plankMat = kit.mat(kit.shade(PALETTE.amber, 0.18), { rough: 0.78, print: 'rows', printScale: 46 });
    const ironMat = kit.mat(kit.shade(PALETTE.slate, 0.45), { rough: 0.5, metal: 0.45 });
    const inkMat = kit.mat(PALETTE.ink, { rough: 0.9 });
    const ringMat = kit.mat(kit.shade(kit.blend(PALETTE.bone, PALETTE.amber, 0.3), 0.35), { rough: 0.42, metal: 0.4, print: 'rows', printScale: 70 });
    const markMat = kit.mat(PALETTE.red, { rough: 0.4, emissive: 0.55, glow: PALETTE.red });
    const flesh = kit.blend(PALETTE.redDark, PALETTE.purple, 0.35);
    const armMat = kit.mat(kit.shade(flesh, 0.15), { rough: 0.5, print: 'dots', printScale: 30, under: kit.tint(kit.blend(PALETTE.red, PALETTE.bone, 0.3), 0.25) });

    /* ---- the inner door: five planks, two straps, hinge knuckles, a lock plate and a ring --------- */
    const leaf = new THREE.Group();
    leaf.position.set(DW.x0 + 0.004, 0, DW.front);
    root.add(leaf);
    {
      const bw = LW / 5, LH = LY1 - LY0, g = [];
      for (let i = 0; i < 5; i++) {
        const h = LH - 0.006 * ((i * 7) % 3);
        const b = new THREE.BoxGeometry(bw - 0.004, h, LT, 1, 1, 1);
        b.translate(bw * (i + 0.5), LY0 + h / 2, -LT / 2);
        g.push(b);
      }
      const planks = kit.mesh(mergeGeometries(g), plankMat);
      const ig = [];
      for (const y of [LY0 + 0.14, LY1 - 0.14]) {
        const s = new THREE.BoxGeometry(LW * 0.9, 0.032, 0.005); s.translate(LW * 0.45, y, 0.0025); ig.push(s);
        const k = new THREE.CylinderGeometry(0.011, 0.011, 0.07, 10); k.translate(0, y, -LT / 2); ig.push(k);
      }
      const plate = new THREE.BoxGeometry(0.05, 0.085, 0.005); plate.translate(LW - 0.06, -0.07, 0.0025); ig.push(plate);
      const ring = new THREE.TorusGeometry(0.024, 0.0055, 6, 16); ring.translate(LW - 0.06, -0.14, 0.008); ig.push(ring);
      for (const p of ig) { if (p.index) continue; }
      const iron = kit.mesh(mergeGeometries(ig.map((x) => x.index ? x.toNonIndexed() : x)), ironMat);
      const hole = kit.mesh(new THREE.BoxGeometry(0.009, 0.026, 0.002), inkMat);
      hole.position.set(LW - 0.06, -0.064, 0.0058);
      leaf.add(planks, iron, hole);
    }
    const leafObjects = leaf.children.slice();
    const hingeAt = leaf.position;
    const ex = V(1, 0, 0), ez = V(0, 0, 1);
    const setLeaf = (th) => { leaf.rotation.y = -th; ex.set(Math.cos(th), 0, Math.sin(th)); ez.set(-Math.sin(th), 0, Math.cos(th)); };
    /** a point on the leaf: s along it from the hinge, y, z' off its front face */
    const leafPt = (out, s, y, zz) => out.copy(hingeAt).addScaledVector(ex, s).addScaledVector(ez, zz).setY(y);

    /* ---- the eye ------------------------------------------------------------------------------- */
    const theEye = makeEye(kit, {
      radius: EYE.R, pupil: 'keyhole', seed: 24, width: 1.05, thick: 0.2,
      palette: { iris: kit.blend(PALETTE.amber, PALETTE.red, 0.2), skin: kit.shade(kit.blend(PALETTE.redDark, PALETTE.slate, 0.5), 0.15), wet: kit.blend(PALETTE.redDark, PALETTE.ink, 0.3) },
    });
    const eye = theEye.group;
    root.add(eye);
    const Ec = V(EYE.x, EYE.y, EYE.z);

    /* ---- the wheels: toothed bands round the eye, 24 teeth, a red mark each, a pawl over each ------ */
    const rings = RINGS.map((g, i) => {
      const sh = new THREE.Shape();
      const T = 24, tooth = 0.013;
      for (let k = 0; k < T; k++) {
        const a0 = (k / T) * Math.PI * 2, a1 = ((k + 0.42) / T) * Math.PI * 2, a2 = ((k + 0.58) / T) * Math.PI * 2, a3 = ((k + 1) / T) * Math.PI * 2;
        const pts = [[a0, g.r1], [a1, g.r1], [a1 + 0.01, g.r1 + tooth], [a2 - 0.01, g.r1 + tooth], [a2, g.r1], [a3, g.r1]];
        for (const [a, r] of pts) { const x = Math.cos(a + Math.PI / 2) * r, y = Math.sin(a + Math.PI / 2) * r; if (k === 0 && a === a0) sh.moveTo(x, y); else sh.lineTo(x, y); }
      }
      const hole = new THREE.Path();
      hole.absarc(0, 0, g.r0, 0, Math.PI * 2, true);
      sh.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.011, bevelEnabled: false, curveSegments: 48 });
      geo.translate(0, 0, -0.0055);
      const grp = new THREE.Group();
      grp.position.set(EYE.x, EYE.y, g.z);
      const band = kit.mesh(geo, ringMat);
      // the mark: a red inlay on the band's face at the top, under the pawl when the wheel is home
      const mark = kit.mesh(new THREE.BoxGeometry(0.014, (g.r1 - g.r0) * 0.8, 0.004), markMat);
      mark.position.set(0, (g.r0 + g.r1) / 2, 0.0065);
      grp.add(band, mark);
      root.add(grp);
      // the pawl: an iron tooth fixed over the top of the wheel
      const pawl = kit.mesh(new THREE.BoxGeometry(0.016, 0.03, 0.013), ironMat);
      pawl.position.set(EYE.x, EYE.y + g.r1 + 0.026, g.z);
      root.add(pawl);
      return { g, i, grp, band, mark, pawl, n: g.rest };
    });

    /* ---- the arms ------------------------------------------------------------------------------ */
    // out: rooted behind the eye's rim, through the doorway at `gate`, then wherever their outer points
    // go; wreath: rooted the same, coiled round the eye and never through the doorway. Each keeps to its
    // own sector of the rim, so none crosses another as the camera sees them.
    const SPEC = [
      { id: 'A', kind: 'out', a: 0.42, thick: 0.034, gate: [0.23, 0.05], seed: 11, curl0: 0.9, n: 2, ph: 0 },
      { id: 'B', kind: 'out', a: -2.12, thick: 0.03, gate: [-0.115, -0.425], seed: 23, curl0: -0.8, n: 3, ph: 1 },
      { id: 'C', kind: 'out', a: -1.02, thick: 0.031, gate: [0.215, -0.425], seed: 37, curl0: 0.85, n: 2, ph: 1 },
      { id: 'G', kind: 'out', a: 1.02, thick: 0.027, gate: [0.215, 0.215], seed: 41, curl0: -0.9, n: 3, ph: 2 },
      { id: 'D', kind: 'wreath', a: 2.05, sweep: 0.5, thick: 0.024, seed: 53, curl0: 0.7, n: 2, ph: 0 },
      { id: 'E', kind: 'wreath', a: 2.92, sweep: 1.05, thick: 0.026, seed: 67, curl0: -0.6, n: 3, ph: 0 },
      { id: 'F', kind: 'wreath', a: -0.78, sweep: 0.4, thick: 0.022, seed: 79, curl0: 0.8, n: 2, ph: 1 },
    ];
    const arms = SPEC.map((sp, i) => {
      const radius = (u) => sp.thick * Math.pow(1 - u, 1.15) + 0.0055;
      const m = kit.tube(armMat, { segments: 52, radial: 10, radius, crease: 0.3, under: true });
      root.add(m);
      const ctl = Array.from({ length: 8 }, () => V(0, 0, 0));
      const curve = new THREE.CatmullRomCurve3(ctl, false, 'centripetal');
      curve.arcLengthDivisions = 140;
      return {
        ...sp, i, m, radius, ctl, curve,
        pts: Array.from({ length: N }, () => V(0, 0, 0)),
        held: Array.from({ length: N }, () => V(0, 0, 0)),
        last: Array.from({ length: N }, () => V(0, 0, 0)),
        A: V(0, 0, 0), B: V(0, 0, 0), live: Array.from({ length: 8 }, () => V(0, 0, 0)), stat: Array.from({ length: 8 }, () => V(0, 0, 0)),
      };
    });
    const byId = Object.fromEntries(arms.map((a) => [a.id, a]));
    // the smooth layer: every control point but the root goes round a small loop of its own, the tip
    // ahead of the root, so no part of an arm is ever quite still while it plays
    function sway(arm, C, mt, k) {
      if (k <= 0) return;
      const w = 2.2 + 0.23 * arm.i, out = arm.kind === 'out';
      for (let j = 1; j < 8; j++) {
        const u = j / 7, a = k * (out ? 0.004 + 0.012 * u : 0.003 + 0.006 * u), ph = mt * w + u * 1.6 + arm.seed;
        C[j].x += a * Math.cos(ph);
        C[j].y += a * 0.9 * Math.sin(ph);
        C[j].z += a * 0.5 * Math.sin(ph * 0.7 + 1.3);
      }
    }
    const rim = (out, a, r, z) => out.set(EYE.x + Math.cos(a) * r, EYE.y + Math.sin(a) * r, z);

    // the outer points of each out arm, live: three after the doorway (Q1..Q3), as a function of time
    const tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), tmp3 = V(0, 0, 0);
    const doorPhase = M.track([[1.56, 0], [1.7, 1, 'lunge']]);   // A lets go of the door and comes out
    const A_REACH = M.track([[1.6, 0], [2.1, 1, 'creep'], [3.6, 1], [3.95, 1.08, 'jhk'], [4.6, 0.8, 'creep']]);
    // a slow wander on the smooth layer, -1..1, never still
    const wander = (t, seed) => 0.6 * Math.sin(t * 1.7 + seed) + 0.4 * Math.sin(t * 2.9 + seed * 2.3);
    function outer(arm, t, mt, th, C) {
      const gx = arm.gate[0], gy = arm.gate[1];
      // the inside: root, along the eye's side, up to the doorway
      rim(C[0], arm.a, 0.165, -0.505);
      rim(C[1], arm.a + 0.08, 0.198, -0.44);
      rim(C[2], arm.a + 0.12, 0.222, -0.37);
      C[3].set(lerp(C[2].x, gx, 0.6), lerp(C[2].y, gy, 0.6), -0.318);
      C[4].set(gx, gy, (DW.front + DW.back) / 2);
      const gl = wander(mt, arm.seed + 3), gl2 = wander(mt, arm.seed + 5);
      if (arm.id === 'A') {
        // on the door: behind the leaf, round its free edge, onto its face
        const r = 0.022;
        leafPt(C[5], LW - 0.1, 0.05, -LT - r - 0.006);
        leafPt(C[6], LW + r + 0.004, 0.035, -LT / 2);
        leafPt(C[7], LW - 0.06, 0.02, r + 0.006);
        // and out: low and to the right, over the calendar's face, then at you (down as it comes,
        // so that on screen it stays clear of the arms round the eye)
        const w = doorPhase(t);
        if (w > 0) {
          const reach = A_REACH(t);
          tmp.set(0.31, -0.01, -0.12);
          tmp2.set(0.46 + 0.02 * gl, -0.05 + 0.02 * gl2, 0.12);
          tmp3.set(lerp(0.6, 0.66, reach) + 0.03 * gl, lerp(-0.06, -0.22, reach) + 0.03 * gl2, lerp(0.2, 0.55, reach));
          C[5].lerp(tmp, w); C[6].lerp(tmp2, w); C[7].lerp(tmp3, w);
        }
      } else if (arm.id === 'B') {
        // along the floor, out past the door's edge, round to the folded boards and against them
        const drum = 0.03 * Math.max(0, Math.sin((mt - 3.4) * 9)) * (mt > 3.4 && mt < 4.6 ? 1 : 0);
        C[5].set(-0.1, -0.455, -0.12);
        C[6].set(-0.17 + 0.02 * gl, -0.455, 0.25);
        C[7].set(-0.43, -0.38 + 0.03 * gl2, 0.05 + drum);
      } else if (arm.id === 'C') {
        // over the floor, over the sill, down the calendar's face; later it lifts and curls at you
        const lift = M.track([[3.4, 0], [3.9, 1, 'jhk'], [4.6, 1], [4.9, 0.6, 'creep']])(t);
        C[5].set(0.25, -0.46, -0.1);
        C[6].set(0.37, -0.47 + 0.05 * lift, 0.07 + 0.1 * lift);
        C[7].set(0.44 + 0.04 * gl + 0.1 * lift, lerp(-0.85, -0.45, lift) + 0.03 * gl2, lerp(0.05, 0.45, lift));
      } else {
        // G: up and out over the top of the opening, flat on the face above; later it lifts and slaps again
        const lift = M.track([[3.3, 0], [3.8, 1, 'creep'], [4.25, 1], [4.33, 0, 'strike']])(t);
        C[5].set(0.27, 0.27, -0.1);
        C[6].set(0.37, 0.46, 0.06 + 0.12 * lift);
        C[7].set(0.6 + 0.05 * gl, 0.78 + 0.05 * gl2, 0.02 + 0.35 * lift);
      }
    }
    // the static path of an out arm: the inside as above, then straight on through the doorway
    function outerStatic(arm, C) {
      rim(C[0], arm.a, 0.165, -0.505);
      rim(C[1], arm.a + 0.08, 0.198, -0.44);
      rim(C[2], arm.a + 0.12, 0.222, -0.37);
      C[3].set(lerp(C[2].x, arm.gate[0], 0.6), lerp(C[2].y, arm.gate[1], 0.6), -0.318);
      C[4].set(arm.gate[0], arm.gate[1], (DW.front + DW.back) / 2);
      for (let k = 5; k < 8; k++) C[k].copy(C[4]).setZ(C[4].z + 0.08 * (k - 4));
    }
    // a wreath arm: coiled round the eye at the rim; unwound, its outer half lifts off and rears
    function wreath(arm, u, mt, C) {
      rim(C[0], arm.a, 0.165, -0.505);
      rim(C[1], arm.a + 0.06 * Math.sign(arm.sweep), 0.2, -0.455);
      const gl = wander(mt, arm.seed + 7);
      for (let j = 1; j <= 6; j++) {
        const f = j / 6, uu = u * f * f;
        const a = arm.a + arm.sweep * f * (1 - 0.35 * uu) + 0.12 * uu * gl;
        rim(C[j + 1], a, 0.207 + 0.09 * uu, -0.425 + 0.07 * uu + 0.012 * Math.sin(j * 1.7 + arm.seed));
      }
    }

    // when each out arm comes out, as a control index along its path (2.2 coiled by the eye, 4 at the
    // doorway, 7 at its outer point; past 7 it carries on straight)
    const EIDX = {
      A: M.track([[0, 2.2], [0.3, 2.2], [0.42, 5.0, 'lunge'], [0.58, 4.85, 'creep'], [0.7, 4.85], [0.8, 6.0, 'lunge'], [0.95, 6.0],
        [1.4, 6.9, 'creep'], [1.56, 6.9], [1.7, 6.4, 'lunge'], [2.15, 7.25, 'jhk'], [3.6, 7.25], [3.95, 7.6, 'jhk'], [4.6, 7.2, 'creep']]),
      B: M.track([[0, 2.2], [1.66, 2.2], [1.8, 4.3, 'lunge'], [2.15, 7.25, 'creep'], [3.3, 7.25], [3.55, 6.9, 'creep'], [4.7, 7.15, 'creep']]),
      C: M.track([[0, 2.2], [1.76, 2.2], [1.98, 4.4, 'creep'], [2.36, 7.1, 'creep'], [4.0, 7.1], [4.4, 6.9, 'creep']]),
      G: M.track([[0, 2.2], [1.86, 2.2], [2.08, 4.5, 'creep'], [2.42, 7.2, 'creep'], [5.2, 7.2]]),
    };
    const ESTAT = 2.2;
    const UNWIND = {
      D: M.track([[0, 0], [1.7, 0], [2.1, 0.7, 'jhk'], [3.1, 0.7], [3.35, 1, 'lunge'], [4.4, 1], [4.7, 0.6, 'creep']]),
      E: M.track([[0, 0], [1.95, 0], [2.4, 0.85, 'creep'], [3.3, 0.85], [3.65, 1.15, 'creep'], [4.8, 0.9, 'creep']]),
      F: M.track([[0, 0], [1.6, 0], [1.75, 0.5, 'lunge'], [3.1, 0.5], [3.4, 0.7, 'creep'], [4.1, 0.7], [4.2, 0.45, 'snap']]),
    };
    const CURL = {
      A: M.track([[0, 0.9], [0.42, 0.2, 'lunge'], [0.8, 1.4, 'lunge'], [1.56, 1.4], [1.7, -0.2, 'lunge'], [2.2, 0.4, 'creep'], [3.5, 0.4], [3.85, 1.1, 'creep'], [4.7, 1.0, 'creep']]),
      B: M.track([[0, -0.8], [1.78, -0.8], [1.95, 0.1, 'creep'], [2.3, 0.9, 'creep'], [3.4, 0.9], [3.75, -0.6, 'creep'], [4.8, 0.2, 'creep']]),
      C: M.track([[0, 0.85], [1.9, 0.85], [2.05, 0, 'creep'], [2.4, 0.6, 'creep'], [3.5, 0.6], [3.95, 0.95, 'creep'], [4.9, 0.75, 'creep']]),
      G: M.track([[0, -1.1], [2.02, -1.1], [2.15, 0, 'creep'], [2.45, 0.5, 'creep'], [3.3, 0.5], [3.8, 1.7, 'creep'], [4.25, 1.7], [4.33, 0.2, 'snap']]),
      D: M.track([[0, 0.7], [1.7, 0.7], [2.1, -0.6, 'jhk'], [3.1, -0.6], [3.4, 0.8, 'creep'], [4.5, -0.5, 'creep']]),
      E: M.track([[0, -0.6], [1.95, -0.6], [2.4, 0.9, 'creep'], [3.3, 0.9], [3.65, -0.8, 'creep'], [4.8, 0.4, 'creep']]),
      F: M.track([[0, 0.8], [1.6, 0.8], [1.75, -0.7, 'lunge'], [3.1, -0.7], [3.4, 0.9, 'creep'], [4.1, 0.9], [4.2, 1.7, 'snap']]),
    };
    const WIG = M.track([[0, 0], [1.6, 0], [1.9, 1, 'creep']]);

    /* ---- the door, the eye, the wheels over time ---------------------------------------------- */
    // knocked from behind twice, held a crack open, dragged open on held frames, flung back
    const DOOR = M.track([[0, 0], [0.42, 0], [0.46, 0.07, 'strike'], [0.58, 0, 'snap'], [0.7, 0], [0.74, 0.13, 'strike'], [0.86, 0.09, 'snap'],
      [0.95, 0.09], [1.4, 0.52, 'step6'], [1.56, 0.52], [1.69, OPEN, 'strike']]);
    const LIDS = M.track([[0, 0], [3.05, 0], [3.09, 0.16, 'snap'], [3.22, 0.16], [3.27, 0.5, 'snap'], [3.38, 0.5], [3.46, 0.95, 'step3'], [4.42, 0.95], [4.46, 0, 'snap'], [4.52, 0, 'cut'], [4.58, 0.9, 'snap']]);
    const PUPIL = M.track([[0, 0.3], [3.4, 0.3], [3.5, 0.08, 'snap'], [3.9, 0.08], [3.95, 0.7, 'snap'], [4.6, 0.7], [5.0, 0.4, 'step3']]);
    const EYEZ = M.track([[0, EYE.z], [1.7, EYE.z], [2.2, EYE.fwd, 'jhk']]);
    const ringN = (i, t, mt) => {
      const g = RINGS[i];
      // before: turning slowly far off; then each makes for home on its own clock, locks; after the eye
      // opens they spin again, each its own way, with stutters
      const c = M.onGrid(mt, 3 + i, i);
      let n = g.rest + 0.6 * g.dir * Math.sin(c * (0.7 + 0.3 * i) + i);
      const home = M.track([[1.4, 0], [g.align - 0.04, 0.93, 'creep'], [g.align, 1, 'snap']])(t);
      const before = g.rest + 0.6 * g.dir * Math.sin(M.onGrid(1.4, 3 + i, i) * (0.7 + 0.3 * i) + i);
      if (t >= 1.4) n = lerp(before, 0, home);
      // spinning again: faster inside, the middle one the other way
      const spin = [1.9, -2.6, 1.3][i];
      if (t > 3.3) n += spin * Math.max(0, M.onGrid(t, 2 + i, i) - 3.3) + 0.5 * M.yank(mt, 90 + i, { every: 0.7, chance: 0.5, hold: 0.12, back: 0.3, from: 3.5 });
      // before they lock, a strain on every pose
      if (t < g.align) n += 0.05 * M.boil(mt, 70 + i, 3, i);
      else if (t < STOP || t > STOP + STOP_FOR) n += 0.03 * M.boil(mt, 80 + i, 4, i) * (t < 3.3 ? 1 : 0.5);
      return n;
    };

    // It watches you as it plays (s.pointerNow): fixes where the pointer is, holds, re-aims in a
    // three-frame cut when it has moved far enough and the hold is up; back to you when it leaves.
    const pAim = { y0: 0, p0: 0, y1: 0, p1: 0, at: -1e9, hold: 0, t: -1e9, n: 0 };
    const pAimAt = (t) => { const k = Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3); return [lerp(pAim.y0, pAim.y1, k), lerp(pAim.p0, pAim.p1, k)]; };
    const aimAt = (p) => [
      Math.max(-0.55, Math.min(0.55, Math.atan2(p.x - eye.position.x, p.z - eye.position.z))),
      Math.max(-0.42, Math.min(0.42, Math.atan2(p.y - eye.position.y, Math.hypot(p.x - eye.position.x, p.z - eye.position.z)))),
    ];
    const VIEW = V(0.25, 0.05, 3);
    function pointerAim(s, t) {
      if (t < pAim.t || s.phase === 'static') { pAim.y0 = pAim.p0 = pAim.y1 = pAim.p1 = 0; pAim.at = -1e9; }
      pAim.t = t;
      const [wy, wp] = aimAt(s.pointerNow || VIEW);
      const far = Math.abs(wy - pAim.y1) + Math.abs(wp - pAim.p1);
      if (far > 0.04 && t - pAim.at > pAim.hold) {
        [pAim.y0, pAim.p0] = pAimAt(t);
        pAim.y1 = wy; pAim.p1 = wp; pAim.at = t; pAim.n++;
        pAim.hold = 0.28 + 0.3 * M.hash(pAim.n, 47);
      }
      return pAimAt(t);
    }

    /* ---- settling: everything goes home on its own schedule ------------------------------------ */
    const S_ARM = M.track([[0, 0], [0.62, 1, 'creep']]);
    const S_PATH = M.track([[0, 0], [0.3, 0], [0.75, 1, 'creep']]);
    const S_CURL = M.track([[0, 0], [0.55, 0], [0.95, 1, 'step6']]);
    const S_WIG = M.track([[0, 0], [0.4, 1, 'creep']]);
    const S_DOOR = M.track([[0, 0], [0.62, 0.15, 'creep'], [0.7, 0.4, 'snap'], [0.8, 0.4], [0.88, 0.75, 'step3'], [0.95, 1, 'strike']]);
    const S_LIDS = M.track([[0, 0], [0.5, 0], [0.56, 0.55, 'snap'], [0.74, 0.55], [0.8, 1, 'snap']]);
    const S_EYE = M.track([[0, 0], [0.25, 0], [0.7, 1, 'creep']]);
    const S_RING = [M.track([[0, 0], [0.15, 0], [0.6, 1, 'step6']]), M.track([[0, 0], [0.25, 0], [0.75, 1, 'step6']]), M.track([[0, 0], [0.35, 0], [0.9, 1, 'step6']])];

    /* ---- posing an arm ------------------------------------------------------------------------- */
    const Tn = V(0, 0, 0), side = V(0, 0, 0), side2 = V(0, 0, 0), axis = V(0, 0, 0), seg = V(0, 0, 0), qq = new THREE.Quaternion();
    const lengths = [];
    function sampleArm(arm, eIdx, curl, wig, mt) {
      const { curve, ctl, pts } = arm;
      curve.needsUpdate = true;
      const L = curve.getLengths(), D = curve.arcLengthDivisions, Lt = L[D];
      lengths.length = 0;
      for (let j = 0; j < 8; j++) lengths.push(L[Math.round((j / 7) * D)]);
      const j0 = Math.max(0, Math.min(6, Math.floor(eIdx)));
      const E = eIdx >= 7 ? Lt + (eIdx - 7) * (lengths[7] - lengths[6]) : lerp(lengths[j0], lengths[j0 + 1], eIdx - j0);
      const gateS = arm.kind === 'out' ? lengths[4] : 1e9;
      curve.getTangentAt(1, Tn);
      for (let k = 0; k < N; k++) {
        const s = (E * k) / (N - 1);
        if (s <= Lt) curve.getPointAt(Math.max(0, s / Lt), pts[k]);
        else pts[k].copy(ctl[7]).addScaledVector(Tn, s - Lt);
      }
      // the travelling wave down the outer length: the root on smooth time, the tip on its grid, late
      if (wig > 0) for (let k = 2; k < N; k++) {
        const s = (E * k) / (N - 1), u = k / (N - 1);
        const amp = wig * clamp01((s - gateS - 0.06) / 0.25) * (0.008 + 0.018 * u) + (arm.kind === 'wreath' ? wig * 0.01 * u : 0);
        if (amp <= 0) continue;
        const tg = mt - 0.12 * (1 - u);
        seg.subVectors(pts[Math.min(N - 1, k + 1)], pts[k - 1]).normalize();
        side.set(-seg.y, seg.x, 0); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
        side2.crossVectors(seg, side).normalize();
        const w1 = Math.sin(tg * 1.9 + arm.seed - u * 3.1), w2 = Math.sin(tg * 2.6 + arm.seed * 2 - u * 4.3);
        pts[k].addScaledVector(side, amp * w1).addScaledVector(side2, amp * 0.6 * w2);
      }
      // the tip curls: the last third bends round, more towards the end
      if (Math.abs(curl) > 1e-4) {
        const kc = Math.floor(N * 0.5);
        seg.subVectors(pts[kc], pts[kc - 1]).normalize();
        side.set(-seg.y, seg.x, 0.25 * Math.sign(arm.a || 1)); if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
        axis.crossVectors(seg, side).normalize();
        let ang = 0;
        const prev = arm.A.copy(pts[kc]);
        for (let k = kc + 1; k < N; k++) {
          // each step as it was before bending, turned, and laid on from the bent point before
          seg.subVectors(arm.B.copy(pts[k]), prev);
          prev.copy(arm.B);
          ang += curl * 0.5 * ((k - kc) / (N - kc));
          qq.setFromAxisAngle(axis, ang);
          seg.applyQuaternion(qq);
          pts[k].copy(pts[k - 1]).add(seg);
        }
      }
    }

    // keep a point clear of the eye, the inner door, the wall round the doorway and the box itself
    const lp = V(0, 0, 0);
    function keepArm(arm, k, press) {
      const p = arm.pts[k], r = arm.radius(k / (N - 1)) + 0.004;
      for (let pass = 0; pass < 2; pass++) {
        // the eye (its lids and all)
        const d = tmp.subVectors(p, eye.position), dl = d.length(), need = EYE.keep + r;
        if (dl < need) p.copy(eye.position).addScaledVector(d, need / Math.max(1e-6, dl));
        // the leaf: into its frame, out of its slab by the nearest way
        lp.subVectors(p, hingeAt);
        const lx = lp.dot(ex), lz = lp.dot(ez);
        if (lx > -r && lx < LW + r && p.y > LY0 - r && p.y < LY1 + r && lz > -LT - r && lz < r) {
          const toF = r - lz, toB = lz + LT + r, toE = LW + r - lx;
          if (toE < toF && toE < toB && lx > LW * 0.5) p.addScaledVector(ex, toE);
          else if (toF < toB) p.addScaledVector(ez, toF);
          else p.addScaledVector(ez, -toB);
        }
        // the wall: anything near its plane is in the doorway
        if (arm.kind === 'out' && p.z > DW.back - 0.06 && p.z < DW.front + 0.06) {
          p.x = Math.max(DW.x0 + r, Math.min(DW.x1 - r, p.x));
          p.y = Math.min(DW.top - r, p.y);
        }
        // at the face the tube between two points cuts the lip's corner: keep a little more room there
        kit.keepOut(p, Math.abs(p.z) < 0.1 ? r + 0.014 : r, press);
      }
      // the eye last: the folding boards can push a point towards it, never into it
      const d = tmp.subVectors(p, eye.position), dl = d.length(), need = EYE.keep + r;
      if (dl < need) p.copy(eye.position).addScaledVector(d, need / Math.max(1e-6, dl));
    }

    /* ---- what was last on screen at rest, for a replay to start from --------------------------- */
    const held = { th: AJAR, lids: 0, pupil: 0.3, yaw: 0, pitch: 0, ez: EYE.z, n: RINGS.map((g) => g.rest) };
    function hold(th, lids, pupil, yaw, pitch) {
      Object.assign(held, { th, lids, pupil, yaw, pitch, ez: eye.position.z });
      held.n = rings.map((r) => r.n);
      for (const arm of arms) for (let k = 0; k < N; k++) arm.held[k].copy(arm.pts[k]);
    }

    const woke = { on: false, wake: 0, yaw: 0, pitch: 0, t: 0 };
    const heard = { t: -1e9, minor: -1e9, last: null, scrape: -1e9 };
    let probe = {};
    root.userData.probe = () => probe;
    root.userData.parts = [
      ...arms.map((arm) => ({ name: `arm ${arm.id}${arm.kind === 'wreath' ? ' (round the eye)' : ''}`, objects: [arm.m],
        probe: () => arm.pts.map((p, k) => [p.x, p.y, p.z, arm.radius(k / (N - 1))]) })),
      ...theEye.parts(root),
      { name: 'inner door', objects: leafObjects, probe: () => [leafPt(V(0, 0, 0), LW, LY1, 0).toArray().concat(0.02), leafPt(V(0, 0, 0), LW, LY0 + 0.1, 0).toArray().concat(0.02)] },
      ...rings.map((r) => ({ name: `wheel ${r.i + 1}`, objects: [r.band, r.mark], probe: () => { r.mark.getWorldPosition(tmp3); root.worldToLocal(tmp3); return [[tmp3.x, tmp3.y, tmp3.z, 0.012]]; } })),
    ];

    const self = {
      root,
      update(s) {
        const isStatic = s.phase === 'static';
        const st = isStatic ? 1 : s.phase === 'settle' ? clamp01(s.settle) : 0;
        const t = isStatic || s.phase === 'settle' ? P : Math.max(0, s.t);
        const mt = mtOf(t) + (s.phase === 'settle' ? st * 1.6 : 0);
        const fs = isStatic ? 0 : s.fromStatic || 0;
        const W = woke.on ? woke.wake : 0;

        // the door
        // pressed on from behind until it gives; flung open, it shivers against the wall
        const strain = t < 1.69 ? 0.01 * (1 + Math.sin(mt * 7.1)) + 0.007 * (1 + Math.sin(mt * 11.3 + 1)) : -clamp01((t - 1.69) / 0.3) * (0.05 * M.heave(mt, 5, 1.7) + 0.03 * (1 + Math.sin(mt * 4.7)) + 0.01 * (1 + Math.sin(mt * 7.3 + 2)));
        let th = lerp(DOOR(t) + strain, AJAR, S_DOOR(st));
        if (woke.on) th += 0.05 * W + 0.01 * W * M.boil(woke.t, 7, 6);
        th = lerp(th, held.th, fs);
        setLeaf(th);

        // the eye: where it is, how open, where it looks
        const eL = isStatic ? 0 : 1 - S_EYE(st);
        eye.position.set(EYE.x + eL * (0.005 * Math.cos(mt * 2.7) + 0.002 * Math.sin(mt * 5.3)), EYE.y + eL * (0.006 * Math.sin(mt * 2.3) + 0.002 * Math.cos(mt * 4.9)), lerp(EYEZ(t), EYE.z, S_EYE(st)));
        eye.position.x = lerp(eye.position.x, EYE.x, fs); eye.position.y = lerp(eye.position.y, EYE.y, fs);
        eye.position.z = lerp(eye.position.z, held.ez, fs);
        let lids = lerp(LIDS(t), 0, S_LIDS(st)), pupil = lerp(PUPIL(t), 0.3, S_EYE(st));
        // closed, it still moves under the lids: slow drift and quick jumps (dreaming)
        const rem = (1 - S_EYE(st)) * (t < 3.05 ? 1 : 0);
        let yaw = rem * (0.22 * M.glance(mt, 31, { every: 0.45 }) + 0.05 * M.fixate(mt, 3)), pitch = rem * 0.12 * M.glance(mt, 33, { every: 0.6 });
        if (t >= 3.05 && !isStatic) {
          const [py, pp] = pointerAim(s, t), k = 1 - S_EYE(st);
          yaw = (py + 0.012 * M.fixate(mt, 24)) * k; pitch = (pp + 0.009 * M.fixate(mt, 27)) * k;
        }
        if (woke.on) { lids = 0.32 * W; pupil = 0.3 + 0.15 * W; yaw = woke.yaw; pitch = woke.pitch; }
        theEye.setGaze(lerp(yaw, held.yaw, fs), lerp(pitch, held.pitch, fs));
        theEye.setLids(lerp(lids, held.lids, fs));
        theEye.setPupil(lerp(pupil, held.pupil, fs));

        // the wheels
        for (const r of rings) {
          let n = r.g.rest;
          if (!isStatic) {
            const live = ringN(r.i, t, mt);
            // home to the rest angle by the nearest way round
            const goal = r.g.rest + 24 * Math.round((live - r.g.rest) / 24);
            n = lerp(live, goal, S_RING[r.i](st));
          }
          if (woke.on && r.i === 0) n += 0.8 * W * M.onGrid(woke.t, 4) * 0.5;
          n = lerp(n, held.n[r.i], fs);
          r.n = n;
          r.grp.rotation.z = n * TOOTH;
        }

        // the arms
        const wigOn = WIG(t) * (1 - S_WIG(st)) * (isStatic ? 0 : 1);
        const live = isStatic ? 0 : 1 - S_WIG(st);
        for (const arm of arms) {
          const C = arm.ctl;
          if (arm.kind === 'out') {
            outer(arm, t, mt, th, arm.live);
            outerStatic(arm, arm.stat);
            const k = S_PATH(st);
            for (let j = 0; j < 8; j++) C[j].copy(arm.live[j]).lerp(arm.stat[j], k);
            sway(arm, C, mt, live);
            let eIdx = lerp(EIDX[arm.id](t), ESTAT, S_ARM(st));
            const curl = lerp(CURL[arm.id](t), arm.curl0, S_CURL(st));
            if (woke.on && arm.id === 'C') eIdx += 0.15 * W;
            sampleArm(arm, eIdx, curl + (woke.on ? 0.2 * W * M.yank(woke.t, arm.seed, { every: 0.8, chance: 0.7 }) : 0), wigOn, mt);
          } else {
            let u = lerp(UNWIND[arm.id](t), 0, S_PATH(st));
            if (woke.on && arm.id === 'D') u += 0.35 * W * Math.abs(M.yank(woke.t, 5, { every: 0.9, chance: 0.6, hold: 0.2, back: 0.5 }));
            wreath(arm, u, mt, C);
            sway(arm, C, mt, live);
            const curl = lerp(CURL[arm.id](t), arm.curl0, S_CURL(st));
            sampleArm(arm, 7, curl, wigOn, mt);
          }
          const press = arm.id === 'B' && !isStatic && st < 0.3 ? 0.7 : 0;
          for (let k = 1; k < N; k++) keepArm(arm, k, press);
          if (fs > 0) for (let k = 0; k < N; k++) arm.pts[k].lerp(arm.held[k], fs);
          arm.m.setPoints(arm.pts);
        }
        if (isStatic) hold(th, lids, pupil, yaw, pitch);

        // contact with the room: the tips that lie on the sill, the face and the boards press on them
        const tipsOut = !isStatic && st < 0.4 && t > 2.1;
        if (tipsOut && kit.interior) for (const id of ['B', 'C', 'G']) {
          const a = byId[id], tp = a.pts[N - 2];
          if (tp.z > -0.02 || id === 'B') kit.interior.touch(tp, 0.5, a.radius(0.9));
        }

        const es = theEye.state();
        probe = { th, lids: es.upper, pupil: es.pupil, n: rings.map((r) => +r.n.toFixed(3)), tipA: byId.A.pts[N - 1].toArray().map((x) => +x.toFixed(3)) };

        // Sound: once per change, on the frame it happens; never from the static pose or a replay backwards
        const T = s.phase === 'settle' ? P + st * 1.6 : t;
        const sound = s.phase !== 'static' && st < 1 && (s.dt ?? 0) > 0 && T > heard.t && fs < 0.5;
        if (sound && heard.last) {
          const crossed = (x) => heard.t < x && T >= x;
          const cue = (name, o, minor = false) => {
            if (minor && T - heard.minor < 0.12) return;
            if (minor) heard.minor = T;
            kit.cue(name, o);
          };
          const door = leafPt(tmp2, LW * 0.8, -0.1, 0), eyeP = eye.position;
          // the knocks, the crack, the drag, the door flung open
          if (crossed(0.32)) cue('thud', { p: door, strength: 0.55, bulk: 0.6 });
          if (crossed(0.74)) cue('thud', { p: door, strength: 0.75, bulk: 0.7 });
          if (crossed(0.8)) cue('wet', { p: byId.A.pts[N - 1], strength: 0.45, bulk: 0.2 });
          if (crossed(0.96)) cue('creak', { p: door, strength: 0.7, bulk: 0.7 });
          if (crossed(1.56)) cue('wet', { p: byId.A.pts[N - 1], strength: 0.4, bulk: 0.3 });
          if (crossed(1.63)) cue('thud', { p: door, strength: 0.95, bulk: 0.9 });
          // the arms pour through the doorway: one wet slap each as it comes
          if (crossed(1.67)) cue('wet', { p: byId.B.pts[8], strength: 0.45, bulk: 0.5 });
          if (crossed(2.23)) cue('wet', { p: byId.C.pts[N - 1], strength: 0.3, bulk: 0.35 });
          if (crossed(1.92)) cue('wet', { p: byId.B.pts[N - 1], strength: 0.25, bulk: 0.3 });
          if (crossed(1.77)) cue('wet', { p: byId.C.pts[8], strength: 0.4, bulk: 0.5 });
          if (crossed(1.87)) cue('wet', { p: byId.G.pts[8], strength: 0.35, bulk: 0.4 });
          if (crossed(2.15)) cue('scrape', { p: byId.B.pts[N - 1], strength: 0.35, bulk: 0.4 });
          // the wheels lock: clack, clack, CLACK, and everything stops
          if (crossed(RINGS[0].align - 0.02)) cue('snap', { p: rings[0].pawl.position, strength: 0.45, bulk: 0.3 });
          if (crossed(RINGS[1].align - 0.02)) cue('snap', { p: rings[1].pawl.position, strength: 0.6, bulk: 0.45 });
          if (crossed(RINGS[2].align - 0.02)) cue('thud', { p: rings[2].pawl.position, strength: 1, bulk: 1 });
          // the eye opens, wet, in two cracks; the wheels grind round again
          if (crossed(3.06)) cue('wet', { p: eyeP, strength: 0.7, bulk: 0.6 });
          if (crossed(3.23)) cue('wet', { p: eyeP, strength: 0.45, bulk: 0.4 });
          if (crossed(3.32)) cue('creak', { p: rings[1].pawl.position, strength: 0.4, bulk: 0.8 });
          if (crossed(3.38)) cue('wet', { p: eyeP, strength: 0.35, bulk: 0.3 });
          if (crossed(3.5)) cue('snap', { p: eyeP, strength: 0.3, bulk: 0.2 });
          if (crossed(3.95)) cue('wet', { p: byId.A.pts[N - 1], strength: 0.4, bulk: 0.3 });
          if (crossed(4.07)) cue('wet', { p: byId.B.pts[N - 1], strength: 0.3, bulk: 0.3 });
          if (crossed(4.15)) cue('snap', { p: byId.F.pts[N - 1], strength: 0.35, bulk: 0.2 });
          if (crossed(4.28)) cue('thud', { p: byId.G.pts[N - 1], strength: 0.7, bulk: 0.5 });
          if (crossed(4.42)) cue('wet', { p: eyeP, strength: 0.5, bulk: 0.4 });
          // its saccades as it follows you, now and then
          if (T > 3.6 && heard.last.sacc !== pAim.n && T - heard.minor > 0.4) { heard.minor = T; kit.cue('tick', { p: eyeP, strength: 0.15, bulk: 0.05 }); }
          // settling: the arms slide back, the door swings to, the lids shut, the wheels go home
          if (crossed(P + 0.02)) cue('wet', { p: byId.A.pts[N - 1], strength: 0.3, bulk: 0.4 });
          if (crossed(P + 0.62 * 1.6)) cue('creak', { p: door, strength: 0.6, bulk: 0.6 });
          if (crossed(P + 0.95 * 1.6)) cue('thud', { p: door, strength: 0.6, bulk: 0.7 });
          if (crossed(P + 0.56 * 1.6)) cue('wet', { p: eyeP, strength: 0.35, bulk: 0.3 });
          if (crossed(P + 0.8 * 1.6)) cue('wet', { p: eyeP, strength: 0.3, bulk: 0.3 });
        }
        if (T < heard.t) heard.minor = heard.scrape = -1e9;
        heard.t = T;
        heard.last = { sacc: pAim.n };
      },

      // Posed from the static form every frame, so it settles back to it exactly.
      look(s) {
        const p = s.pointer || VIEW;
        eye.position.set(EYE.x, EYE.y, EYE.z);
        const [wy, wp] = aimAt(p);
        const g = aim.update(wy, wp, s);
        woke.on = true; woke.wake = s.wake; woke.yaw = g.yaw; woke.pitch = g.pitch; woke.t = s.t;
        try { self.update({ phase: 'static', settle: 1, t: 0, dt: 0 }); } finally { woke.on = false; }
      },
    };
    const aim = kit.follow({ hold: 0.3, cut: 0.85, rate: 1.6 });
    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
