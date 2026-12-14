/* Day 20, the brood (Decision D204). docs/entities/day20.md has the list and the script.
 *
 * The egg and its hatching are day20-hatch.js's: a speckled egg, blunt end up, drawn out of its door,
 * knocked from inside, six chips of the girdle popped out one after another, the cap struck off. What
 * comes out is new: a naked, wet hatchling far too large for the shell. A bulbous head with a short
 * wide bill, swollen yellow flanges at the corners of the mouth and two heavy-lidded eyes squeezes out
 * of the mouth of the cup and swells; a scrawny neck and a pot belly are paid out after it, thin where
 * they are still inside and filling as they clear the rim; and two wings, packed in a Z down its
 * flanks, are pumped open: an arm (humerus, forearm), three long fingers from the wrist, a thumb claw,
 * and skin between the fingers and from the last finger to the flank, scalloped along its free edge.
 * The left wing snaps open and is shaken dry; the right sticks, gropes with its elbow and tears free
 * late. It begs once at the viewer, the whole gape open (there is an eye in the back of its throat,
 * D205), folds and goes home. Static: the cup lying tilted in the room, the head sitting in its mouth
 * like a stopper, eyes half shut.
 *
 * Nothing passes through itself, by construction: a wing is laid out flat (in two dimensions: every
 * bone an angle in the wing's plane, each one outboard of the last, the three fingers in a fixed order
 * of angle and of curl so their lines only part), and the flat wing is then bent as one sheet about
 * the body's long axis (the beat, the cupping, the shake), which cannot bring two parts of a sheet
 * together. Each wing keeps to its own side, and wings and size are held down until the shoulders are
 * out of the cup and the egg out of the door.
 *
 * The shell is one skinned rig (cup, cap and chips, a rigid piece each), the flesh another (spine rod,
 * head, jaw, arm and finger rods, thumb claws); each wing's skin is a surface written every frame
 * (entities/surface.js). Eyes from eye.js makeEyes. Five draws. No light at run time. */

import { float, vec3, vec2, mix, smoothstep, attribute, positionGeometry, mx_noise_float, uv, sin } from 'three/tsl';
import { makeEyes } from './eye.js';
import { makeRig } from '../entities/rig.js';
import { makeSurface } from '../entities/surface.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const R = 0.2, H = 0.56, TH = 0.012, NC = 48;      // the egg: largest radius, height, shell thickness, columns
const S0 = 0.9;                                     // its size in the room
const INX = 0.14, INZ = -0.62, TILT0 = -0.25;       // where the cup lies, and how far it leans
const SHK = 0.62;                                   // the shell out front, as a part of the thing's own size
const RBW = 1.0, BALL_UP = 0.68;                    // the ball the stage keeps in view (the opened wings), and how far above the egg's centre
const BASE_Y = -0.2;                                // where the body is rooted in the cup
const CHIP_AT = [0, 7, 16, 23, 31, 40, 48];         // the girdle's six chips, by column
const T_OUT = 0.1, T_CAP = 2.35, T_TEAR = 5.0, T_LUNGE = 5.9, T_END = 8.95;
const T_CHIP = [1.55, 1.78, 1.95, 2.07, 2.16, 2.23];
const KNOCKS = [[0.04, 0.16], [1.0, -0.12], [1.35, 0.14], [1.55, -0.1], [1.78, 0.11], [1.95, -0.1], [2.07, 0.1], [2.16, -0.1], [2.23, 0.11]];   // time, how far it is rocked
// the spine, tail to skull, in the thing's own units: its length, how much of it ever leaves the cup,
// and where the shoulders and hips are along it
const LEN = 1.1, LOUT = 0.92, USH = 0.62, UHIP = 0.34, NSP = 10, NBODY = 14;
// a wing, flat: bone lengths, and each angle in its plane folded and open (degrees; 0 is straight out
// from the flank, 90 is towards the head)
const LH = 0.2, LF = 0.26, FL = [0.5, 0.45, 0.38], NF = 4;
const HUM = [-75, 22], FOR = [80, 48];
const FIN = [[-40, 8], [-55, -28], [-70, -62]], CURL = [[-30, -8], [-45, -14], [-60, -20]];
const AMAX = 1.2, NT = 16;                          // the bend table: how far out it runs, and its steps
const WINGS = [
  { name: 'wing left', sx: -1, ch: 'wl', per: 1.31, ph: 0.1 },
  { name: 'wing right', sx: 1, ch: 'wr', per: 1.9, ph: 0.55 },
];
const MC = 18, MR = 10;                             // a wing's skin: columns (six a panel) and rows
// the eyes, in the head's frame: direction from its centre, radius
const EYES = [[-0.8, 0.2, 0.56, 0.066], [0.8, 0.2, 0.56, 0.066]];
// what every channel is in the static form
const ST = { fly: 0, grow: 0, face: 0, rise: 0.07, swell: 0, lids: 0.5, wl: 0, wr: 0, beat: 0, lunge: 0, gape: 0, tilt: 0, shk: 0 };

export default {
  name: 'The egg',
  presentFor: T_END,
  // a replay picks up with the thing already out of its shell
  replayFrom: 3.6,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, blend, tint } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const Qn = () => new THREE.Quaternion();
    const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
    const wave = (t, per, ph) => Math.sin(TAU * (t / per + ph));
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;
    const D205 = chosen('D205');      // the eye in its throat
    const D206 = chosen('D206');      // grows to 2.6 times its room size
    const D207 = chosen('D207');      // it begs at the viewer
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);

    /* ---- the egg's surface ---- */
    const prof = (v) => { const ph = Math.PI * v; return [R * Math.sin(ph) * (1 - 0.14 * Math.cos(ph)), -Math.cos(ph) * (H / 2)]; };
    const eggP = (th, v, inset, out) => {
      const [r, y] = prof(v), k = 1 - inset / R, ky = 1 - inset / (H / 2);
      return out.set(r * k * Math.cos(th), y * ky, r * k * Math.sin(th));
    };
    /** the lowest point of the egg, in egg units, when its axis leans by `a` */
    const lowY = (a) => {
      let m = 0;
      const c = Math.cos(a), s = Math.sin(Math.abs(a));
      for (let i = 0; i <= 24; i++) { const [r, y] = prof(i / 24); m = Math.min(m, y * c - r * s); }
      return m;
    };
    const rnd = kit.rng(2020);
    const crackV = [], capV = [], liner = [];
    for (let j = 0; j < NC; j++) {
      crackV.push(0.6 + (j % 2 ? 1 : -1) * rnd.range(0.006, 0.022) + 0.012 * Math.sin(j * 0.52));
      capV.push(0.7 + (j % 2 ? -1 : 1) * rnd.range(0.006, 0.02) + 0.01 * Math.sin(j * 0.37 + 1));
      liner.push(rnd.range(0.008, 0.03));
    }
    const thOf = (j) => (j / NC) * TAU;
    const RIM_Y = prof(0.6)[1] + 0.045;      // the top of the rim and its lining, egg units
    const MOUTH_R = prof(0.6)[0] - TH - 0.004;

    /** One piece of shell between two lines over columns j0..j1: outer face, inner face, rims. */
    function shellPiece(j0, j1, lo, hi, { rows, lowRim = false, highRim = false, sides = false, proud = null, centre }) {
      const P = [], N = [], I = [], U = [];
      const nc = j1 - j0, wrap = nc === NC;
      const p = V(), a = V(), b = V(), c = V(), n = V();
      function grid(nr, ncol, fn, flip, und, seam) {
        const base = P.length / 3, w = ncol + 1;
        for (let i = 0; i <= nr; i++) for (let k = 0; k <= ncol; k++) { fn(i, k, p); P.push(p.x, p.y, p.z); N.push(0, 0, 0); U.push(und); }
        const tri = (i0, i1, i2) => {
          a.fromArray(P, i0 * 3); b.fromArray(P, i1 * 3); c.fromArray(P, i2 * 3);
          n.subVectors(b, a).cross(c.sub(a));
          for (const i of [i0, i1, i2]) { N[i * 3] += n.x; N[i * 3 + 1] += n.y; N[i * 3 + 2] += n.z; }
          I.push(i0, i1, i2);
        };
        for (let i = 0; i < nr; i++) for (let k = 0; k < ncol; k++) {
          const A = base + i * w + k, B = A + 1, C = A + w, D = C + 1;
          if (flip) { tri(A, B, C); tri(B, D, C); } else { tri(A, C, B); tri(B, C, D); }
        }
        if (seam) for (let i = 0; i <= nr; i++) {
          const A = (base + i * w) * 3, B = (base + i * w + ncol) * 3;
          for (let q = 0; q < 3; q++) { const s = N[A + q] + N[B + q]; N[A + q] = s; N[B + q] = s; }
        }
      }
      const L = (j) => (lo ? lo[(j0 + j) % NC] : 0), Hh = (j) => (hi ? hi[(j0 + j) % NC] : 1);
      const inset = proud ? TH + 0.002 : TH;
      grid(rows, nc, (i, k, o) => eggP(thOf(j0 + k), lerp(L(k), Hh(k), i / rows), 0, o), false, 0, wrap);
      grid(rows, nc, (i, k, o) => eggP(thOf(j0 + k), lerp(L(k), Hh(k) + (proud ? proud[(j0 + k) % NC] : 0), i / rows), inset, o), true, 1, wrap);
      if (lowRim) grid(1, nc, (i, k, o) => eggP(thOf(j0 + k), L(k), i ? TH : 0, o), true, 0.6, wrap);
      if (highRim) grid(1, nc, (i, k, o) => eggP(thOf(j0 + k), Hh(k), i ? inset : 0, o), false, 0.6, wrap);
      if (sides) {
        grid(rows, 1, (i, k, o) => eggP(thOf(j0), lerp(L(0), Hh(0), i / rows), k ? TH : 0, o), true, 0.6, false);
        grid(rows, 1, (i, k, o) => eggP(thOf(j1), lerp(L(nc), Hh(nc), i / rows), k ? TH : 0, o), false, 0.6, false);
      }
      for (let i = 0; i < P.length; i += 3) {
        const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
        N[i] /= l; N[i + 1] /= l; N[i + 2] /= l;
        P[i] -= centre.x; P[i + 1] -= centre.y; P[i + 2] -= centre.z;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setIndex(I);
      let q = 0;
      return { g, under: () => U[q++] };
    }

    /* ---- materials ---- */
    const col = (hex) => vec3(...new THREE.Color(hex).toArray());
    const shellHex = blend(PALETTE.bone, PALETTE.amber, 0.14);
    const shellMat = MAT.make('bone', shellHex, { under: tint(PALETTE.bone, 0.35), side: 'double',
      paint: (base) => {
        const und = attribute('under', 'float');
        const big = smoothstep(0.3, 0.42, mx_noise_float(positionGeometry.mul(46)));
        const fine = smoothstep(0.42, 0.5, mx_noise_float(positionGeometry.mul(120).add(7)));
        const cloud = mx_noise_float(positionGeometry.mul(9)).mul(0.5).add(0.5);
        const spot = big.mul(0.8).add(fine.mul(0.5)).clamp(0, 1).mul(float(1).sub(und.mul(4).clamp(0, 1)));
        return mix(base.mul(mix(float(0.9), float(1.06), cloud)), col(blend(PALETTE.ink, PALETTE.redDark, 0.45)), spot.mul(0.82));
      } });
    // naked skin: pink, blotched darker, veined; `under` marks the pale belly (0.12), horn (0.4), the flanges (0.7)
    // and the mouth's lining (1)
    const skinHex = blend(PALETTE.red, PALETTE.bone, 0.46), paleHex = blend(PALETTE.bone, PALETTE.amber, 0.22), bruise = blend(PALETTE.purple, PALETTE.redDark, 0.45);
    const hornHex = blend(PALETTE.bone, PALETTE.amber, 0.3), flangeHex = blend(PALETTE.amber, PALETTE.bone, 0.12), liningHex = blend(PALETTE.red, PALETTE.redDark, 0.45);
    const flesh = MAT.make('wet', skinHex, { side: 'double',
      paint: (base) => {
        const und = attribute('under', 'float');
        const mott = mx_noise_float(positionGeometry.mul(vec3(34, 13, 34))).mul(0.5).add(0.5);
        const vein = float(1).sub(smoothstep(0.0, 0.045, mx_noise_float(positionGeometry.mul(vec3(17, 8, 17)).add(3)).abs()));
        let c = mix(base.mul(mix(float(1.1), float(0.86), smoothstep(0.35, 0.7, mott))), col(bruise), smoothstep(0.6, 0.9, mott).mul(0.22).add(vein.mul(0.32)).clamp(0, 0.5));
        // (the belly and throat: pale, thin skin; marked under 0.12 on the spine)
        c = mix(c, col(paleHex).mul(mix(float(0.92), float(1.05), mott)), smoothstep(0.02, 0.11, und).mul(0.62).mul(float(1).sub(vein.mul(0.6))));
        c = mix(c, col(hornHex), smoothstep(0.15, 0.35, und));
        c = mix(c, col(flangeHex), smoothstep(0.5, 0.65, und));
        return mix(c, col(liningHex), smoothstep(0.8, 0.95, und));
      } });
    // the wings' skin: dark and thin, redder along the fingers, veined, pale at its free edge. uv: x across the
    // three panels (finger III to the flank), y from the wrist out
    const webHex = blend(PALETTE.purple, PALETTE.ink, 0.42);
    const web = MAT.make('petal', webHex, { side: 'double',
      paint: (base) => {
        const U = uv().x.mul(3), ul = U.fract(), v = uv().y;
        const edge = ul.min(float(1).sub(ul));
        const nearBone = float(1).sub(smoothstep(0.0, 0.2, edge));
        const vein = float(1).sub(smoothstep(0.0, 0.05, mx_noise_float(vec2(U.mul(2.6), v.mul(7))).abs()));
        const ray = sin(U.mul(Math.PI * 2 * 3)).mul(0.5).add(0.5);
        let c = base.mul(mix(float(0.82), float(1.12), ray.mul(mx_noise_float(vec2(U.mul(1.3), v.mul(3)).add(5)).mul(0.5).add(0.5))));
        c = mix(c, col(blend(PALETTE.red, PALETTE.purple, 0.35)), nearBone.mul(0.6));
        c = mix(c, col(blend(PALETTE.ink, PALETTE.purple, 0.25)), vein.mul(0.55));
        return mix(c, col(blend(PALETTE.amber, PALETTE.bone, 0.3)), smoothstep(0.9, 0.99, v).mul(0.7));
      } });

    /* ---- the shell: cup, cap, six chips ---- */
    const srig = makeRig(kit);
    const O0 = V();
    const bCup = srig.bone('cup', null, [0, 0, 0]);
    { const s = shellPiece(0, NC, null, crackV, { rows: 12, highRim: true, proud: liner, centre: O0 }); srig.solid(bCup, s.g, { under: s.under }); }
    const CAP_C = V(0, prof(0.85)[1], 0);
    const bCap = srig.bone('cap', null, CAP_C.toArray());
    { const s = shellPiece(0, NC, capV, null, { rows: 7, lowRim: true, centre: CAP_C }); srig.solid(bCap, s.g, { under: s.under }); }
    const chips = [];
    for (let i = 0; i < 6; i++) {
      const j0 = CHIP_AT[i], j1 = CHIP_AT[i + 1], c = eggP(thOf((j0 + j1) / 2), 0.65, TH / 2, V());
      const b = srig.bone(`chip${i}`, null, c.toArray());
      const s = shellPiece(j0, j1, crackV, capV, { rows: 2, lowRim: true, highRim: true, sides: true, centre: c });
      srig.solid(b, s.g, { under: s.under });
      const out = V(c.x, 0, c.z).normalize();
      chips.push({ b, c, out, axis: V(rnd.range(-1, 1), rnd.range(-0.4, 0.4), rnd.range(-1, 1)).normalize(), spin: rnd.range(6, 11), kick: rnd.range(0.8, 1.3), up: rnd.range(0.2, 1.0) });
    }
    const shellSkin = srig.build(shellMat);
    root.add(shellSkin);

    /* ---- the flesh: spine, head, jaw, wings ---- */
    const rig = makeRig(kit);
    // radius along the spine: tail, pot belly, chest, scrawny neck
    const bodyR = (u) => {
      const K = [[0, 0.03], [0.12, 0.06], [0.28, 0.15], [0.46, 0.112], [0.6, 0.112], [0.7, 0.056], [0.9, 0.044], [1, 0.05]];
      for (let i = 0; i < K.length - 1; i++) if (u <= K[i + 1][0]) { const f = sm((u - K[i][0]) / (K[i + 1][0] - K[i][0])); return lerp(K[i][1], K[i + 1][1], f); }
      return 0.05;
    };
    const bodyRod = rig.rod(NBODY, { radius: bodyR, rings: 3, cap: 'round',
      under: (u, d) => 0.12 * clamp01(d.z * 1.6 - 0.1) * sm(clamp01((u - 0.08) / 0.12)) * (1 - 0.6 * sm(clamp01((u - 0.5) / 0.15))) });
    // knobs of the backbone under the skin, and the two shoulders the wings leave from
    for (let k = 3; k < NBODY; k++) {
      const u = (k + 0.5) / NBODY, r = bodyR(u), g = new THREE.SphereGeometry(u > 0.66 ? 0.019 : 0.026, 8, 6);
      g.scale(1, 1.25, 0.8); g.translate(0, 0.5 / NBODY, -0.9 * r);
      rig.solid(bodyRod.bones[k], g);
    }
    for (const sx of [-1, 1]) {
      const g = new THREE.SphereGeometry(0.042, 10, 8);
      g.translate(sx * 0.82 * bodyR(USH), (USH * NBODY - Math.floor(USH * NBODY)) / NBODY, 0);
      rig.solid(bodyRod.bones[Math.floor(USH * NBODY)], g);
    }
    const bodyPts = Array.from({ length: NSP + 1 }, () => V());
    const bodyP = new Float32Array(NSP + 1);   // how far each is out of the cup, along the body

    /** a surface turned about z from a profile [z, r], squashed in y by sy(z) and bent down by hook(z) */
    function latheZ(profile, seg, sy, hook) {
      const P = [], I = [];
      for (let i = 0; i < profile.length; i++) for (let k = 0; k < seg; k++) {
        const [z, r] = profile[i], a = (k / seg) * TAU;
        P.push(r * Math.cos(a), r * Math.sin(a) * sy(z) + hook(z), z);
      }
      for (let i = 0; i < profile.length - 1; i++) for (let k = 0; k < seg; k++) {
        const a = i * seg + k, b = i * seg + ((k + 1) % seg), c = a + seg, d = b + seg;
        I.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    }
    // the head: a bulbous cranium and a short wide bill, flattened and lifted off the jaw, hooked at its tip
    const bHead = rig.bone('head', null, [0, 0, 0]);
    const billSy = (z) => lerp(1, 0.5, sm(clamp01((z - 0.07) / 0.07)));
    const billHook = (z) => 0.02 * sm(clamp01((z - 0.07) / 0.06)) - (z > 0.17 ? 2.2 * (z - 0.17) ** 2 : 0);
    rig.solid(bHead, latheZ([[-0.16, 0], [-0.152, 0.05], [-0.125, 0.1], [-0.075, 0.14], [-0.01, 0.155], [0.05, 0.142], [0.09, 0.115], [0.12, 0.09], [0.16, 0.074], [0.2, 0.058], [0.24, 0.04], [0.27, 0.021], [0.285, 0]], 22, billSy, billHook),
      { under: (p, n) => clamp01((p.z - 0.09) / 0.03) * (n.y < -0.25 ? 1 : 0.4) });
    {
      // the egg tooth, on top of the bill near its tip; the flanges, swollen at the corners of the mouth
      const g = new THREE.ConeGeometry(0.011, 0.03, 5);
      g.translate(0, billHook(0.235) + 0.04 * 0.5 + 0.012, 0.235);
      rig.solid(bHead, g, { under: () => 0.25 });
      for (const sx of [-1, 1]) {
        const f = new THREE.SphereGeometry(0.036, 10, 8);
        f.scale(0.8, 0.62, 1.5); f.translate(sx * 0.074, -0.022, 0.118);
        rig.solid(bHead, f, { under: () => 0.7 });
      }
    }
    const JAW = V(0, -0.05, 0.07);
    const bJaw = rig.bone('jaw', null, [0, 0, 0]);
    rig.solid(bJaw, latheZ([[-0.02, 0], [0, 0.05], [0.04, 0.075], [0.1, 0.07], [0.16, 0.045], [0.2, 0.02], [0.21, 0]], 14, () => 0.35, () => 0), { under: (p, n) => (n.y > 0.15 ? 1 : 0.4) });

    const wings = WINGS.map((w, wi) => {
      const arm = rig.rod(2, { radius: (u) => lerp(0.024, 0.014, u), rings: 2, side: 7, jointed: true, cap: 'round' });
      const fingers = FL.map((len, i) => ({ len, i, rod: rig.rod(NF, { radius: (u) => lerp(0.011, 0.004, u), rings: 2, side: 5 }), pts: Array.from({ length: NF + 1 }, () => V()) }));
      const bThumb = rig.bone(`thumb${wi}`, null, [0, 0, 0]);
      const cg = new THREE.ConeGeometry(0.011, 0.075, 6); cg.translate(0, 0.0375, 0);
      rig.solid(bThumb, cg, { under: () => 0.4 });
      return { ...w, wi, arm, armPts: [V(), V(), V()], fingers, bThumb, flank: Array.from({ length: 5 }, () => V()),
        O: V(), ex: V(), tx: new Float32Array(NT + 1), tz: new Float32Array(NT + 1), sc: 0, pump: 0, f: 0, skin: makeSurface(kit, web, { cols: MC, rows: MR }) };
    });
    const skin = rig.build(flesh);
    root.add(skin);
    for (const w of wings) root.add(w.skin.mesh);

    const eyes = makeEyes(kit, 3, { pupil: 'slit', seed: 20, palette: { skin: blend(skinHex, bruise, 0.35), sclera: blend(PALETTE.amber, PALETTE.bone, 0.5) } });
    root.add(eyes.group);
    const eyeQ = EYES.map(([x, y, z]) => {
      const d = V(x, y, z).normalize(), ex = V().crossVectors(Y, d).normalize(), ey = V().crossVectors(d, ex);
      return { d, q: Qn().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, d)) };
    });
    // the one in its throat: between the jaws, looking out along the open mouth
    const THROAT = V(0, -0.04, 0.1), throatQ = (() => { const d = V(0, -0.5, 0.86).normalize(), ex = V(1, 0, 0), ey = V().crossVectors(d, ex); return Qn().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, d)); })();

    /* ---- the script ---- */
    const lungeBeats = D207 ? [
      { at: T_LUNGE, dur: 0.12, how: 'strike', set: { lunge: 1, gape: 1 }, cue: ['snap', { strength: 0.9, bulk: 0.8 }], cueAt: 0.1 },
      { at: T_LUNGE + 0.12, dur: 0.65, how: 'smooth', set: { lunge: 0 } },
      { at: T_LUNGE + 0.42, dur: 0.08, how: 'snap', set: { gape: 0 }, cue: ['tick', { strength: 0.55, bulk: 0.4 }], cueAt: 0.06 },
    ] : [];
    const script = makeBeats({
      init: { fly: 0, grow: 0, face: 0, rise: -1, swell: 0, lids: 0, wl: 0, wr: 0, beat: 0, lunge: 0, gape: 0, tilt: 0, shk: 0 },
      beats: [
        { at: KNOCKS[0][0], cue: ['thud', { strength: 0.5, bulk: 0.5 }] },
        // drawn out of the door, then it grows
        { at: T_OUT, dur: 1.45, how: 'smooth', set: { fly: 1 }, cue: ['creak', { strength: 0.5, bulk: 0.7 }], cueAt: 0.1 },
        { at: 0.7, cue: ['scrape', { strength: 0.4, bulk: 0.6 }] },
        { at: 0.8, dur: 1.0, how: 'smooth', set: { grow: 1 } },
        { at: 0.9, dur: 1.0, how: 'smooth', set: { face: 1 } },
        { at: KNOCKS[1][0], cue: ['thud', { strength: 0.6, bulk: 0.6 }] },
        { at: KNOCKS[2][0], cue: ['thud', { strength: 0.7, bulk: 0.7 }] },
        // the girdle goes, chip by chip
        ...T_CHIP.map((at, i) => ({ at, cue: [i ? 'tick' : 'crumble', { strength: 0.4 + 0.06 * i, bulk: 0.3, minor: i > 0 }] })),
        // the cap is struck off; the head squeezes out, and the body is paid out after it and fills
        { at: T_CAP - 0.03, dur: 0.22, how: 'strike', set: { rise: 0.2 }, cue: ['snap', { strength: 0.9, bulk: 0.7 }], cueAt: 0.2 },
        { at: T_CAP + 0.21, dur: 1.0, how: 'smooth', set: { rise: 1 } },
        { at: T_CAP + 0.28, cue: ['creak', { strength: 0.5, bulk: 0.5 }] },
        { at: 2.6, dur: 1.3, how: 'smooth', set: { swell: 1 } },
        { at: 2.75, dur: 0.45, how: 'smooth', set: { gape: 0.5 }, cue: ['wet', { strength: 0.45, bulk: 0.5 }], cueAt: 0.1 },
        { at: 3.3, dur: 0.4, how: 'smooth', set: { gape: 0.06 } },
        { at: 3.0, dur: 0.5, how: 'smooth', set: { lids: 1 } },
        // the left wing is pumped open, snaps to its full spread and is shaken dry
        { at: 3.3, dur: 0.6, how: 'lunge', set: { wl: 0.82 }, cue: ['creak', { strength: 0.4, bulk: 0.5, minor: true }], cueAt: 0.2 },
        { at: 3.9, dur: 0.07, how: 'snap', set: { wl: 1 }, cue: ['snap', { strength: 0.55, bulk: 0.4 }], cueAt: 0.04 },
        { at: 4.0, dur: 0.15, how: 'smooth', set: { shk: 1 }, cue: ['wet', { strength: 0.35, bulk: 0.3, minor: true }], cueAt: 0.1 },
        { at: 4.15, dur: 0.6, how: 'smooth', set: { shk: 0 } },
        { at: 3.9, dur: 0.8, how: 'smooth', set: { beat: 1 } },
        // the right one sticks part open and gropes, then tears free
        { at: 3.5, dur: 1.3, how: 'smooth', set: { wr: 0.3 }, cue: ['creak', { strength: 0.35, bulk: 0.4, minor: true }], cueAt: 0.5 },
        { at: T_TEAR, dur: 0.14, how: 'strike', set: { wr: 1 }, cue: ['snap', { strength: 0.7, bulk: 0.5 }], cueAt: 0.12 },
        { at: 4.5, dur: 0.1, how: 'snap', set: { tilt: 1 }, cue: ['tick', { strength: 0.4, bulk: 0.3 }], cueAt: 0.05 },
        { at: 5.4, dur: 0.3, how: 'smooth', set: { tilt: -0.6 } },
        ...lungeBeats,
        // it folds, sinks and goes home
        { at: 6.5, dur: 0.3, how: 'smooth', set: { tilt: 0 } },
        { at: 6.9, dur: 0.6, how: 'smooth', set: { beat: 0 } },
        { at: 6.9, dur: 0.7, how: 'smooth', set: { wl: 0 }, cue: ['wet', { strength: 0.4, bulk: 0.5 }], cueAt: 0.2 },
        { at: 7.05, dur: 0.7, how: 'smooth', set: { wr: 0 } },
        { at: 7.5, dur: 0.7, how: 'smooth', set: { rise: ST.rise, swell: 0, grow: 0 }, cue: ['wet', { strength: 0.35, bulk: 0.4, minor: true }], cueAt: 0.3 },
        { at: 7.5, dur: 0.6, how: 'smooth', set: { lids: ST.lids } },
        { at: 7.5, dur: 0.9, how: 'smooth', set: { face: 0 } },
        { at: 7.9, dur: 0.85, how: 'smooth', set: { fly: 0 }, cue: ['scrape', { strength: 0.4, bulk: 0.6 }], cueAt: 0.45 },
        { at: 8.8, cue: ['thud', { strength: 0.45, bulk: 0.6 }] },
      ],
    });

    /* ---- state ---- */
    const IN = V(INX, 0, INZ), OUT = V(0, 0, 2), HOUT = V(0, 0, 2), toCam = V();
    const qa = Qn(), qHead = Qn(), qS = Qn(), qi = Qn();
    const B = { P: V(INX, 0, INZ), q: Qn(), S: S0, C: S0 * 0.9, hang: 0 };
    let SF = 1.3, K = 1, rep = false, prevT = -1, now = 0;
    const v1 = V(), v2 = V(), v3 = V(), up = V(), fwd = V(), right = V(), ut = V(), fz = V(), cur = V(), headC = V(), neck = V(), capP = V(), shP = V();
    const g0 = (ch, ct) => lerp(script.get(ch, ct), ST[ch], K);

    /** where the egg is and how it is turned: a pure function of time (and K) */
    function place(tt, press) {
      const ct = tt;
      const fly = g0('fly', ct);
      // the knocks rock it; on the floor it rocks on its own
      let rock = 0;
      for (const [at, a] of KNOCKS) { const d = ct - at; if (d > 0) rock += a * Math.exp(-3.2 * d) * Math.sin(19 * d) * (1 - K); }
      const inRoom = (1 - sm(clamp01(fly / 0.12)));
      const lean = TILT0 * inRoom + 0.05 * (1 - K) * Math.sin(TAU * ct / 0.9);
      const tilt = lean + rock;
      IN.y = floorY - lowY(tilt) * S0 + 0.006;
      stage.route(fly, IN, HOUT, B.P);
      const hang = sm(clamp01((B.P.z - 0.3) / 0.8));
      B.hang = hang;
      B.S = lerp(S0, Math.max(S0, SHK * SF), g0('grow', ct) * hang);
      B.C = lerp(0.9 * B.S, SF, g0('swell', ct) * hang);
      // over the sill, and by the folded boards close enough to brush them
      B.P.y += 0.09 * sm(clamp01(fly / 0.12)) * (1 - hang);
      if (fly > 0 && fly < 1) { const dz = (B.P.z + 0.1) / 0.3; B.P.x -= 0.4 * Math.exp(-dz * dz) * Math.min(1, 14 * fly, 14 * (1 - fly)); }
      // it never hangs dead still (D122)
      B.P.x += 0.05 * hang * wave(ct, 5.3, 0.1); B.P.y += 0.05 * hang * wave(ct, 4.1, 0.4); B.P.z += 0.03 * hang * wave(ct, 6.1, 0.2);
      toCam.subVectors(stage.cam.pos, B.P).normalize();
      // begging carries the whole thing at the viewer
      const lun = g0('lunge', ct);
      if (lun > 0) B.P.addScaledVector(toCam, 0.22 * SF * lun * hang);
      if (B.P.z < 0.6 && fly > 0) kit.keepOut(B.P, 0.21 * B.S, press);
      const yaw = g0('face', ct) * hang * Math.atan2(toCam.x, toCam.z) + 0.1 * hang * wave(ct, 7.3, 0);
      const pitch = 0.6 * rock + 0.03 * hang * wave(ct, 4.7, 0.3);
      B.q.setFromAxisAngle(Y, yaw).multiply(qa.setFromAxisAngle(Z, tilt + 0.04 * hang * wave(ct, 5.9, 0.6))).multiply(qa.setFromAxisAngle(X, pitch));
      return ct;
    }
    /** a point of the egg's frame (in the shell's units) in the door's */
    const toDoor = (x, y, z, out) => out.set(x, y, z).multiplyScalar(B.S).applyQuaternion(B.q).add(B.P);

    /* ---- sound: at most 7 cues in any second, 5 for the minor ones ---- */
    const heard = [];
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: B.P });
    }

    const follow = kit.follow({ hold: 0.4, cut: 0.8, rate: 1.1 });
    let woke = null, lastWoke = null;
    const CP = [[0, -0.2, 0], [0.17, -0.05, 0], [-0.17, -0.05, 0]];
    let inShell = 0, hs = 0.4;
    const shown = () => (inShell ? 0 : 1);
    const bodyFrame = () => [B.q.x, B.q.y, B.q.z, B.q.w];
    const rodPts = (pts, r0, r1, sc) => pts.map((p, c) => [p.x, p.y, p.z, sc * lerp(r0, r1, c / (pts.length - 1))]);
    const armPts = (w) => rodPts(w.armPts, 0.024, 0.014, w.sc);
    const spinePts = (from) => bodyPts.slice(from).map((p, c) => [p.x, p.y, p.z, shown() * bodyR((from + c) / NSP) * B.C * (bodyP[from + c] > 0 ? 1 : 0.5)]);
    // the collar: the wrist, where the three fingers leave the arm together
    const collarOf = (w) => { const p = w.armPts[2]; return [p.x, p.y, p.z, Math.max(0.01, 0.1 * w.sc)]; };
    root.userData.parts = [
      { name: 'shell', objects: [shellSkin], probe: () => CP.map((p) => { toDoor(p[0], p[1], p[2], v1); return [v1.x, v1.y, v1.z, 0.02 * B.S]; }) },
      // (the trunk is three probes: the wings leave its side and are not scored for running beside it)
      { name: 'body', group: 'thing', objects: [skin], probe: () => [0, 3, 6].map((c) => { const p = bodyPts[c]; return [p.x, p.y, p.z, shown() * bodyR(c / NSP) * B.C * (bodyP[c] > 0 ? 1 : 0.5)]; }) },
      { name: 'neck', group: 'neck', objects: [skin], frame: bodyFrame, probe: () => spinePts(6) },
      { name: 'head', group: 'thing', objects: [skin, eyes.group], probe: () => [[headC.x, headC.y, headC.z, shown() * 0.15 * hs]] },
      ...wings.map((w) => ({ name: w.name, group: w.name, objects: [skin, w.skin.mesh], frame: bodyFrame,
        probe: () => { const s = w.sc > 0.1 * B.C ? 1 : 0; return [...armPts(w), ...[2, 4].map((c) => { const p = w.fingers[0].pts[c]; return [p.x, p.y, p.z, 0.008 * w.sc]; })].map((p) => (p[3] *= s, p)); } })),
    ];
    root.userData.chains = () => [
      // (the neck from above the shoulders, with the head as a ball at its end)
      { name: 'neck', pts: spinePts(7), head: [headC.x, headC.y, headC.z, shown() * 0.15 * hs] },
      ...wings.flatMap((w) => [
        { name: `${w.name} arm`, collar: collarOf(w), pts: armPts(w) },
        ...w.fingers.map((fg) => ({ name: `${w.name} finger ${fg.i + 3}`, collar: collarOf(w), pts: rodPts(fg.pts, 0.011, 0.004, w.sc) })),
      ]),
    ];
    let probe = {};
    root.userData.probe = () => probe;

    const hide = (b) => { b.position.copy(B.P); b.scale.setScalar(1e-4); };
    /** a loose piece under gravity and drag, `d` seconds after it let go: offset in door units */
    const fall = (d, vx, vy, vz, out) => {
      const k = 1.2, e = (1 - Math.exp(-k * d)) / k, vt = 5.8;
      return out.set(vx * e, vy * e - vt * (d - e), vz * e);
    };
    /** a point of a wing's flat plan (a out from the shoulder, b towards the head) on the bent sheet, in the door's frame */
    const onWing = (w, a, b, out) => {
      let x = a, z = 0;
      if (a > 0) { const q = Math.min(NT - 1e-4, (a / AMAX) * NT), i = Math.floor(q), f = q - i; x = lerp(w.tx[i], w.tx[i + 1], f); z = lerp(w.tz[i], w.tz[i + 1], f); }
      return out.copy(w.O).addScaledVector(w.ex, x * w.sc).addScaledVector(fz, z * w.sc).addScaledVector(ut, b * w.sc);
    };
    const railA = V(), railB = V();
    /** a point `s` (0..1) along one of a wing's four rails: fingers III, IV and V from the wrist, then the flank from the shoulder down */
    const rail = (w, r, s, out) => {
      const pts = r < 3 ? w.fingers[r].pts : w.flank, n = pts.length - 1, q = Math.min(n - 1e-4, Math.max(0, s) * n), i = Math.floor(q);
      return out.copy(pts[i]).lerp(pts[i + 1], q - i);
    };

    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        K = staticPose ? 1 : Math.max(sm(clamp01(s.settle || 0)), fs);
        const live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) : 0;
        const t = staticPose ? 0 : s.t, wt = s.t || 0;
        const sounding = !staticPose && !woke && fs < 0.5 && (s.settle || 0) < 1;
        const presenting = s.phase === 'present' && !woke && fs === 0;
        if (!staticPose) { if (fs > 0) rep = true; else if (t < 1) rep = false; }
        now = t;
        if (t < prevT) prevT = -1;
        stage.view();

        // ---- where it may hang and how large (D206)
        const SBIG = D206 ? 2.6 : 1.4;
        stage.toward(stage.cam.pos.length() - (RBW * SBIG + 0.3), OUT);
        stage.safe(OUT, RBW * SBIG, OUT);
        SF = Math.max(1.3, Math.min(SBIG, stage.maxScale(OUT, RBW)) * stage.fitView(OUT, RBW));
        HOUT.set(OUT.x, OUT.y - BALL_UP * SF, OUT.z);

        // ---- the egg
        const ct = place(t, presenting ? 0.7 : 0);
        const g = (ch) => g0(ch, ct);
        const S = B.S, CS = B.C, hang = B.hang;
        up.copy(Y).applyQuaternion(B.q); fwd.copy(Z).applyQuaternion(B.q); right.copy(X).applyQuaternion(B.q);
        bCup.position.copy(B.P); bCup.quaternion.copy(B.q); bCup.scale.setScalar(S);

        // ---- the loose shell: on the egg until its time, then falling; gone from the static form and a replay
        const loose = !staticPose && !rep && K < 1;
        for (let i = 0; i < 6; i++) {
          const c = chips[i], d = ct - T_CHIP[i];
          if (!loose || d > 2.2) { hide(c.b); continue; }
          toDoor(c.c.x, c.c.y, c.c.z, c.b.position); c.b.quaternion.copy(B.q); c.b.scale.setScalar(S);
          if (d > 0) {
            v1.copy(c.out).applyQuaternion(B.q);
            c.b.position.add(fall(d, v1.x * 1.5 * c.kick, c.up, v1.z * 1.5 * c.kick + 0.5, v2));
            c.b.quaternion.premultiply(qa.setFromAxisAngle(c.axis, c.spin * d));
          }
        }
        {
          const d = ct - T_CAP;
          if (!loose || d > 2.2) hide(bCap);
          else {
            toDoor(CAP_C.x, CAP_C.y, CAP_C.z, bCap.position); bCap.quaternion.copy(B.q); bCap.scale.setScalar(S);
            if (d > 0) {
              bCap.position.add(fall(d, -2.4, 3.2, 2.4, v2));
              bCap.quaternion.premultiply(qa.setFromAxisAngle(v1.set(0.5, 0, 0.85).normalize(), 6.5 * d));
            }
          }
          capP.copy(bCap.position);
        }
        inShell = loose && ct < T_CAP ? 1 : 0;

        // ---- the spine: paid out of the mouth of the cup along one curve (back from the rim, then forward to
        // carry the head over it), bunched and thin where it is still inside
        const life = Math.max(live, wl), lt = Wk ? wt : ct;
        const rise = Math.min(g('rise'), ST.rise + (1 - ST.rise) * hang) + (Wk ? 0.3 * wl : 0);
        const lun = g('lunge') * hang;
        // (it strains: the whole body works a little in and out of the cup)
        const pe = (rise < 0 ? 0.25 * rise : LOUT * rise) + 0.035 * life * hang * Math.max(0, rise) * wave(lt, 2.3, 0.15);
        const RIMs = RIM_Y * S, DEPTH = (RIM_Y - BASE_Y) * S;
        const phi = (a) => -0.3 * sm(clamp01(a / 0.2)) + 1.2 * sm(clamp01((a - 0.3) / 0.55)) + 0.45 * lun * sm(clamp01((a - 0.35) / 0.3))
          + 0.1 * life * wave(lt - 0.4 * a, 3.3, 0.5) * sm(clamp01(a / 0.5)) - (Wk ? 0.25 * Wk.pitch * wl : 0) * sm(clamp01(a / 0.2));
        const psi = (a) => (0.2 * life * (1 - 0.7 * lun) * wave(lt - 0.5 * a, 3.1, 0.2) + (Wk ? 0.45 * Wk.yaw * wl : 0)) * sm(clamp01(a / 0.5));
        let done = 0; cur.set(0, RIMs, 0);
        for (let k = 0; k <= NSP; k++) {
          const p = pe - (1 - k / NSP) * LEN;
          bodyP[k] = p;
          if (p <= 0) { bodyPts[k].set(0, RIMs + Math.max(-1, p / LEN) * DEPTH, 0).applyQuaternion(B.q).add(B.P); continue; }
          while (done < p - 1e-6) {
            const h = Math.min(0.04, p - done), a = done + h / 2, f = phi(a), y = psi(a), c = Math.cos(y) * h * CS;
            cur.x += Math.sin(y) * h * CS; cur.y += Math.cos(f) * c; cur.z += Math.sin(f) * c;
            done += h;
          }
          bodyPts[k].copy(cur).applyQuaternion(B.q).add(B.P);
        }
        const breath = 1 + 0.035 * life * wave(lt, 2.7, 0);
        bodyRod.set(bodyPts, { girth: (u) => {
          const p = pe - (1 - u) * LEN, o = sm(clamp01(p / 0.14));
          return lerp(Math.min(CS, (0.13 * S) / bodyR(u)), CS * (u > 0.2 && u < 0.62 ? breath : 1), o);
        } });
        neck.copy(bodyPts[NSP]);

        // ---- the head: swollen as it clears the shell, on the viewer but never square on, tipped by the script,
        // turned to the pointer when woken
        const born = sm(clamp01((rise + 0.6) / 0.6));
        hs = CS * lerp(0.5, 1, born) * (1 + 0.3 * g('swell') * hang);
        v1.copy(toCam).applyQuaternion(qi.copy(B.q).invert());
        const camYaw = Math.atan2(v1.x, v1.z), camPitch = -Math.atan2(v1.y, Math.hypot(v1.x, v1.z));
        const tip = g('tilt');
        const hy = hang * (0.7 * camYaw + 0.38 * (1 - lun)) + 0.2 * life * wave(lt, 4.3, 0.1) + (Wk ? 0.7 * Wk.yaw * wl : 0);
        const hp = hang * (0.7 * camPitch + 0.12) + 0.09 * life * wave(lt, 3.3, 0.5) - 0.25 * lun - (Wk ? 0.5 * Wk.pitch * wl : 0);
        qHead.copy(B.q).multiply(qa.setFromAxisAngle(Y, hy)).multiply(qa.setFromAxisAngle(X, hp)).multiply(qa.setFromAxisAngle(Z, 0.45 * tip));
        headC.copy(neck).addScaledVector(v1.set(0, 0.05, 0.07).applyQuaternion(qHead), hs);
        bHead.position.copy(headC); bHead.quaternion.copy(qHead); bHead.scale.setScalar(hs);
        const gape = g('gape') + 0.05 * life * Math.max(0, wave(lt, 2.7, 0.3));
        bJaw.position.copy(JAW).multiplyScalar(hs).applyQuaternion(qHead).add(headC);
        bJaw.quaternion.copy(qHead).multiply(qa.setFromAxisAngle(X, 0.02 + 1.05 * gape));
        bJaw.scale.setScalar(hs);

        // ---- the wings
        // (their frame is the chest's: along the spine at the shoulders, and square to it)
        const sh = bodyRod.frameAt(USH);
        shP.copy(sh.p); ut.copy(sh.t);
        const shR = sh.r, pSh = pe - (1 - USH) * LEN;
        fz.crossVectors(right, ut).normalize();
        const gate = Math.min(hang, sm(clamp01((pSh - 0.08) / 0.2)));
        for (const w of wings) {
          const f = Math.min(g(w.ch), gate);
          w.pump = f; w.f = f;
          const left = w.wi === 0;
          w.ex.crossVectors(ut, fz).multiplyScalar(w.sx).normalize();
          w.O.copy(shP).addScaledVector(w.ex, 0.8 * shR);
          w.sc = CS * Math.max(0.02, gate * lerp(0.45, 1, sm(f)));
          const eh = sm(clamp01(f / 0.55)), ef = sm(clamp01((f - 0.15) / 0.6)), eg = sm(clamp01((f - 0.45) / 0.55));
          const beat = g('beat') * f, d = ct - T_TEAR;
          // each wing its own work: the left beats in its plane; the right gropes with its elbow while it is stuck,
          // whips when it tears free, then sweeps and curls its fingers at its own pace
          const flap = left ? beat * (0.26 * wave(ct, w.per, w.ph) + 0.08 * wave(ct, w.per * 0.37, 0.3)) : beat * 0.1 * wave(ct, w.per * 1.6, w.ph);
          const grope = left ? 0 : (1 - eg) * sm(clamp01(f / 0.15)) * life * (0.5 + 0.5 * wave(ct, 0.83, 0.2));
          const curlW = left ? 0.12 * beat * (0.5 + 0.5 * wave(ct, w.per, w.ph + 0.3)) : 0.55 * beat * eg * (0.5 + 0.5 * wave(ct, 1.47, 0.6));
          const ah = (lerp(HUM[0], HUM[1], eh)) * DEG + flap + 0.35 * grope;
          const af = (lerp(FOR[0], FOR[1], ef)) * DEG + 0.8 * flap - 0.7 * grope;
          // the bend of the sheet at each distance out: cupped a little, thrown forward to beg, the beat arriving late
          // towards the tip; the left shaken dry, the right whipping as it comes free
          const whip = !left && d > 0 ? 0.55 * Math.exp(-3.2 * d) * Math.sin(15 * d) * live : 0;
          const lunW = D207 ? 0.75 * g0('lunge', ct - 0.04 - 0.03 * w.wi) * hang : 0;
          w.tx[0] = 0; w.tz[0] = 0;
          for (let i = 0; i < NT; i++) {
            const a = ((i + 0.5) / NT) * AMAX, dl = ct - 0.35 * a;
            let b = 0.14 * eg + lunW * f
              + beat * (left ? 0.16 * wave(dl, w.per, w.ph + 0.25) : 0.34 * wave(dl, w.per, w.ph))
              + (left ? g('shk') * 0.3 * wave(ct - 0.12 * a, 0.12, 0) * (0.4 + a) : whip * (0.5 + a))
              + (Wk && !left ? 0.1 * wl * wave(wt, 3.4, 0) : 0);
            b = Math.max(-1.2, Math.min(1.2, b * sm(clamp01(a / 0.1))));
            w.tx[i + 1] = w.tx[i] + Math.cos(b) * (AMAX / NT); w.tz[i + 1] = w.tz[i] + Math.sin(b) * (AMAX / NT);
          }
          const ex = LH * Math.cos(ah), ey = LH * Math.sin(ah), wx = ex + LF * Math.cos(af), wy = ey + LF * Math.sin(af);
          w.armPts[0].copy(w.O); onWing(w, ex, ey, w.armPts[1]); onWing(w, wx, wy, w.armPts[2]);
          w.arm.set(w.armPts, { girth: () => w.sc });
          // the fingers: fanned in a fixed order, each hooked more than the one before it
          const spread = 1 + 0.12 * beat * wave(ct, w.per * 0.71, w.ph + 0.5);
          const mid = lerp(FIN[1][0], FIN[1][1], eg);
          for (const fg of w.fingers) {
            const i = fg.i, a0 = (mid + (lerp(FIN[i][0], FIN[i][1], eg) - mid) * spread) * DEG + 0.8 * flap - 0.3 * grope;
            const cu = lerp(CURL[i][0], CURL[i][1], eg) * DEG - curlW * (0.6 + 0.2 * i);
            let px = wx, py = wy;
            fg.pts[0].copy(w.armPts[2]);
            for (let k = 0; k < NF; k++) {
              const a = a0 + cu * Math.pow((k + 0.5) / NF, 1.4);
              px += (fg.len / NF) * Math.cos(a); py += (fg.len / NF) * Math.sin(a);
              onWing(w, px, py, fg.pts[k + 1]);
            }
            fg.rod.set(fg.pts, { girth: () => w.sc });
          }
          // the thumb: a claw at the wrist, towards the head
          onWing(w, wx + 0.05 * Math.cos(af + 1.1), wy + 0.05 * Math.sin(af + 1.1), v1);
          w.bThumb.position.copy(w.armPts[2]);
          w.bThumb.quaternion.setFromUnitVectors(Y, v1.sub(w.armPts[2]).normalize());
          w.bThumb.scale.setScalar(w.sc);
          // the flank, from the shoulder down to the hip
          for (let q = 0; q < 5; q++) {
            const fr = bodyRod.frameAt(lerp(USH, UHIP, q / 4));
            w.flank[q].copy(fr.p).addScaledVector(w.ex, 0.85 * fr.r);
          }
          w.flank[0].copy(w.O);
        }
        rig.update();
        srig.update();

        // ---- the wings' skin: three panels, finger III to IV, IV to V, V to the flank; scalloped along the free
        // edge, bellied back off the bones, wrinkled while it is still slack
        for (const w of wings) {
          const slack = 1 - sm(w.f), per = w.per, ph = w.ph, sc = w.sc;
          w.skin.write((i, j, u, v, out) => {
            const pn = Math.min(2, Math.floor(u * 3)), ul = u * 3 - pn, sn = Math.sin(Math.PI * ul);
            const ve = v * (1 - (pn < 2 ? 0.3 : 0.2) * sn);
            rail(w, pn, ve, railA); rail(w, pn + 1, ve, railB);
            const belly = -0.045 * sn * Math.sin(Math.PI * Math.min(1, 1.3 * v)) * (0.4 + 0.6 * (1 - slack)) * (1 + 0.45 * live * wave(ct - 0.6 * v, per * 0.7, ph + 0.2 * pn))
              + 0.016 * slack * Math.sin(ul * Math.PI * 6 + v * 5) * sn;
            out.copy(railA).lerp(railB, ul).addScaledVector(fz, belly * sc);
          });
          w.skin.done(w.sx < 0);
        }

        // ---- the eyes: two heavy-lidded ones on the viewer, and the one in the throat, seen when it gapes
        const lids = Math.min(1, g('lids') + 0.4 * wl), aimW = Math.max(live, wl);
        for (let i = 0; i < 3; i++) {
          const e = eyes.at(i);
          if (i === 2) {
            const r = D205 ? 0.042 * hs * sm(clamp01((gape - 0.2) / 0.3)) * shown() : 0;
            if (r < 1e-4) { e.hide(); continue; }
            v1.copy(THROAT).multiplyScalar(hs).applyQuaternion(qHead).add(headC);
            qS.copy(qHead).multiply(qa.setFromAxisAngle(X, 0.5 * gape)).multiply(throatQ);
            e.place(v1, qS, r); e.setLids(1); e.setPupil(0.25);
            e.setGaze(0.3 * aimW * wave(lt, 1.9, 0.2), 0.2 * aimW * wave(lt, 2.6, 0.5));
            continue;
          }
          const E = EYES[i], Q = eyeQ[i];
          v1.copy(Q.d).multiplyScalar((0.152 - 0.45 * E[3]) * hs).applyQuaternion(qHead).add(headC);
          qS.copy(qHead).multiply(Q.q);
          e.place(v1, qS, E[3] * hs * shown());
          // (the right lid peels open late and never quite keeps up)
          e.setLids(i === 1 ? Math.max(0, lids * 1.25 - 0.3) : lids);
          e.setPupil(0.35 + 0.4 * g('lunge') + 0.3 * wl);
          if (Wk) v2.set(Wk.yaw * 2, Wk.pitch * 2, 1.5).add(headC); else v2.copy(stage.cam.pos);
          v2.sub(v1).applyQuaternion(qi.copy(qS).invert());
          const yaw = Math.max(-0.7, Math.min(0.7, Math.atan2(v2.x, v2.z))), pitch = Math.max(-0.55, Math.min(0.55, Math.atan2(v2.y, Math.hypot(v2.x, v2.z))));
          e.setGaze(yaw * aimW + 0.01 * aimW * M.fixate(lt, 20 + i), pitch * aimW + 0.008 * aimW * M.fixate(lt, 31 + i));
        }

        // ---- contact with the room and sound
        if (presenting && kit.interior) {
          for (const [at] of KNOCKS) if (ct >= at && ct < at + 0.08 && B.P.z < 0) kit.interior.touch(B.P, 0.8, 0.25 * S);
          const fly = g('fly');
          if (fly > 0 && fly < 1 && B.P.z < -0.05) kit.interior.touch(B.P, 0.5, 0.25 * S);
          if (ct >= 8.78 && ct < 8.88) kit.interior.touch(B.P, 0.8, 0.25 * S);
        }
        if (sounding && prevT >= 0) script.cues(prevT, ct, say);
        if (!staticPose && !woke) prevT = t;
        probe = { ct, SF, S, CS, hs, K, rise, pe, p: [B.P.x, B.P.y, B.P.z], out: [OUT.x, OUT.y, OUT.z], hang, pump: wings.map((w) => w.pump), cap: [capP.x, capP.y, capP.z] };
      },
      look(s) {
        const a = follow.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { self.update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
