/* Day 23, D230: the lure. Robin's brief for the round (docs/entities/day23.md): the old module showed a dim
 * point and a dark shape that never left the door. The idea stands: an anglerfish in a black hold lights
 * its lure, follows it out, dangles it in front of you, then strikes out of the dark with its jaw wide.
 *
 * The fish is a deep-sea angler (a humpback, Melanocetus): a globe of a head that is mostly lower jaw, the
 * mouth's cleft tilted up, long needle teeth on both rims that hinge inward, small eyes, a short trunk that
 * tapers to a fan of a tail, small fins that scull, and the first ray of its back fin grown into a stalk
 * (the illicium) with a lit bulb (the esca) and its filaments on the end. One skinned mesh on the entity rig
 * (entities/rig.js): the head's shells and every tooth are solids on their own bones, the trunk, the stalk
 * and the filaments are rods, the fins are blades. The head's numbers are day23-angler-shape.js.
 *
 * It is near black. What shows it: a cold rim written into the skin, the lure's own light on whatever faces
 * it (a term in the skin's shader, and under D233 the one lamp made at startup, borrowed through
 * root.userData.glow, which also lights the calendar round it), and its shape against the lit face.
 *
 * The script, one list of beats: the ember lights; the stalk lifts and runs out of the door, and the lure
 * hangs alone in front of the calendar, bobbing, twitching twice; the fish comes to the door, glides out
 * under its lure and grows; it dangles the lure towards you while the jaw creeps open and the teeth fold and
 * stand; the light goes out; it strikes at you out of the dark to full size, stalk whipped back over its
 * head, and the jaw snaps shut as the lure flares; it hangs there, swallows once, and backs in the way it
 * came, tail first, still watching, the lure last. Static form: on the boards of the hold, three-quarters
 * on, jaw shut, the stalk drooped over its mouth. Woken, the lure lifts towards the pointer and the eyes
 * follow it. */

import { float, vec3, color, mix, smoothstep, uniform, positionGeometry, positionWorld, positionView, normalView, normalWorld,
  mx_noise_float, attribute, dot } from 'three/tsl';
import { chosen } from '../entities/decisions.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeStage } from '../entities/stage.js';
import { makeSprings } from '../entities/spring.js';
import { makeEye } from './eye.js';
import * as SH from './day23-angler-shape.js';

const TAU = Math.PI * 2;
const sstep = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const lerp = (a, b, f) => a + (b - a) * f;
const { R, A } = SH;

const S0 = 0.9;                              // its size in the hold
const REST = [0.14, -0.288, -0.64];          // the head's middle at rest, on the boards
const YAW0 = 0.55;                           // turned three-quarters on
const RB = 0.34;                             // the radius the stage sizes it by (head and jaw)
const LTR = 0.43, NTP = 7;                   // the trunk: its length and control points
const FD = 0.8;                              // how far down the route it dangles the lure
const NEAR = 0.9;                            // the lunge beyond the stage's point, towards the viewer
const DARK = 4.78, HOLD = 0.45;              // D122.23 alt: the clock stands here in the dark
const END = 7.7;
const LURE = '#8FFFE2', RIM = '#56799A';
// the trunk's radius down its length (u, radius)
const PROFILE = [[0, 0.135], [0.22, 0.165], [0.42, 0.125], [0.62, 0.078], [0.82, 0.046], [1, 0.03]];
const trunkR = (u) => { for (let i = 1; i < PROFILE.length; i++) if (u <= PROFILE[i][0]) { const [a, ra] = PROFILE[i - 1], [b, rb] = PROFILE[i]; return lerp(ra, rb, sstep(a, b, u)); } return 0.03; };

export default {
  name: 'The lure',
  presentFor: chosen('D122.23') ? END : END + HOLD,
  replayFrom: 0,

  build(kit) {
    const { THREE, clamp01 } = kit;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const Qn = () => new THREE.Quaternion();
    const root = new THREE.Group();
    const D231 = chosen('D231'), D232 = chosen('D232'), D233 = chosen('D233'), D122 = chosen('D122.23');
    const SBIG = D231 ? 4.6 : 1.5;
    const stage = makeStage(kit);
    const u = kit.uniforms;
    const alive = float(1).sub(u.grey);

    /* ---- the skin: near black and wet; `under` says what a vertex is (0 hide, 0.3 fin, 0.5 the mouth's
     * lining, 1 tooth). The rim and the lure's light are emissive terms, gone when it greys. ---- */
    const uLit = uniform(0), uFace = uniform(0), uLureR = uniform(1), uLureW = uniform(new THREE.Vector3());
    const und = attribute('under', 'float');
    const tooth = smoothstep(0.7, 0.95, und), lining = smoothstep(0.38, 0.5, und).mul(float(1).sub(tooth)), fin = smoothstep(0.1, 0.3, und).mul(float(1).sub(smoothstep(0.3, 0.42, und)));
    const blot = mx_noise_float(positionGeometry.mul(26)).mul(0.5).add(0.5), wart = smoothstep(0.62, 0.8, mx_noise_float(positionGeometry.mul(70)).mul(0.5).add(0.5));
    const skinMat = kit.mat('#0C1014', { rough: 0.32, side: 'double', paint: (base) => {
      const hide = mix(base, color('#1D262B'), blot.mul(0.8)).add(color('#2A3338').mul(wart.mul(0.5)));
      const mouth = mix(color('#2B0914'), color('#5A1626'), blot);
      return mix(mix(mix(hide, color('#665452'), fin), mouth, lining), color('#D9E3D2'), tooth);
    } });
    skinMat.roughnessNode = mix(float(0.26).add(blot.mul(0.14)).add(wart.mul(0.3)), float(0.85), u.grey).sub(tooth.mul(0.1));
    const facing = dot(normalView, positionView.normalize().negate()).abs().clamp(0, 1);
    const rim = color(RIM).mul(float(1).sub(facing).pow(2.5).mul(0.82));
    const toLure = uLureW.sub(positionWorld), d2 = dot(toLure, toLure);
    const wrap = dot(normalWorld, toLure.normalize()).mul(0.5).add(0.5);
    const lureLight = color(LURE).mul(uFace).mul(wrap.mul(wrap)).div(float(1).add(d2.div(uLureR.mul(uLureR)))).mul(mix(float(0.45), float(1.5), tooth).add(lining.mul(0.4)));
    const pores = float(1).sub(smoothstep(0.01, 0.06, und.sub(0.65).abs()));
    skinMat.emissiveNode = rim.add(lureLight).add(color(LURE).mul(pores).mul(uLit).mul(0.58)).add(color('#9FB8B0').mul(tooth.mul(0.21))).mul(alive);

    /* ---- the rig ---- */
    const rig = makeRig(kit, { radial: 10 });
    const head = rig.bone('head', null, [0, 0, 0]);
    const jaw = rig.bone('jaw', head, [0, 0, 0]);
    const NL = 44;                                         // steps across the head, pole to pole
    const shell = (a0, a1, rho, flip) => {
      const na = Math.max(2, Math.round((a1 - a0) / 3)), pos = [], idx = [], p = [0, 0, 0];
      for (let i = 0; i <= na; i++) {
        const a = lerp(a0, a1, i / na), r = typeof rho === 'function' ? rho(a) : rho;
        for (let j = 0; j <= NL; j++) {
          const lam = (j / NL - 0.5) * Math.PI;
          SH.at(a, lam, r, p);
          if (!flip) {
            // A fluted throat below the cleft. The pleats flatten at the hinge and at the sliding edge.
            const flute = Math.pow(Math.cos(lam * 11), 6) * Math.sin(Math.PI * sstep(0, 88, a));
            const brow = Math.exp(-(((a - 312) / 19) ** 2 + ((Math.abs(lam) - 0.85) / 0.26) ** 2));
            const ridge = 1 + (a < 88 ? 0.09 * flute : 0.105 * brow);
            p[1] *= ridge; p[2] *= ridge;
          }
          pos.push(...p);
        }
      }
      for (let i = 0; i < na; i++) for (let j = 0; j < NL; j++) {
        const a = i * (NL + 1) + j, b = a + NL + 1, c = a + 1, d = b + 1;
        if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    // a lip: the strip that closes a rim between its outer and inner shells
    const lip = (a, r0, r1, flip) => {
      const pos = [], idx = [], p = [0, 0, 0];
      for (let k = 0; k < 2; k++) for (let j = 0; j <= NL; j++) { SH.at(a, (j / NL - 0.5) * Math.PI, k ? r1 : r0, p); pos.push(p[0], p[1], p[2]); }
      for (let j = 0; j < NL; j++) { const a0 = j, b = j + NL + 1, c = j + 1, d = b + 1; if (flip) idx.push(a0, c, b, b, c, d); else idx.push(a0, b, c, b, d, c); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    const HIDE = { under: () => 0 }, LINING = { under: () => 0.5 }, LIP = { under: () => 0.36 };
    rig.solid(head, shell(88, 360, SH.skullOuter, false), HIDE);
    rig.solid(head, shell(100, 360, SH.skullInner, true), LINING);
    rig.solid(head, lip(360, SH.skullOuter(360), SH.skullInner(), true), LIP);
    rig.solid(jaw, shell(0, 92, SH.jawOuter, false), HIDE);
    rig.solid(jaw, shell(0, 92, SH.jawInner, true), LINING);
    rig.solid(jaw, lip(0, SH.jawOuter(0), SH.jawInner(0), false), LIP);

    // Gill covers flare out from the hinge. A comb of small light organs runs back along each one.
    for (const sd of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const plate = new THREE.SphereGeometry(1, 14, 12);
        const a = plate.attributes.position;
        for (let k = 0; k < a.count; k++) {
          const y = a.getY(k), z = a.getZ(k);
          a.setXYZ(k, sd * (0.166 + 0.014 * a.getX(k) - 0.03 * y * y - 0.02 * z - 0.007 * j),
            0.011 + y * (0.165 - j * 0.012), -0.04 - j * 0.036 + 0.052 * z + 0.052 * y * y + 0.035 * y);
        }
        plate.computeVertexNormals();
        rig.solid(head, plate, { under: () => 0.12 + j * 0.035 });
      }
      for (let j = 0; j < 7; j++) {
        const rr = 0.007 - 0.0006 * j, bead = new THREE.SphereGeometry(rr, 7, 5);
        bead.translate(sd * (0.188 - 0.0037 * j), -0.035 + 0.011 * j, -0.066 - 0.019 * j);
        rig.solid(head, bead, { under: () => 0.65 });
      }
    }

    // the teeth: a curved needle each, on its own bone at the rim, its x along the rim, y up the tooth and z
    // into the mouth, so turning it about x folds it inward
    const TEETH = SH.teeth(), toothBones = [];
    const tb = [0, 0, 0];
    const plant = (t, lower, i) => {
      const rho = lower ? SH.LOWER_RHO : SH.UPPER_RHO;
      SH.at(0, t.lam, rho, tb);
      const k = Math.cos(t.lam), dir = V(0, tb[1], tb[2]).normalize();           // out from the hinge
      const w = V(0, -dir.z, dir.y);                                            // the way alpha grows
      const y = w.clone().multiplyScalar(lower ? -1 : 1).multiplyScalar(Math.cos(t.lean)).addScaledVector(dir, -Math.sin(t.lean)).normalize();
      let x = V(1, 0, 0), z = V().crossVectors(x, y);
      if (z.dot(dir) > 0) { x = V(-1, 0, 0); z.crossVectors(x, y); }
      const q = Qn().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      const b = rig.bone(`${lower ? 'lower' : 'upper'}${i}`, lower ? jaw : head, [tb[0], tb[1], tb[2]], { quat: q });
      const g = new THREE.ConeGeometry(t.r, t.len, 6, 5);
      g.translate(0, t.len / 2, 0);
      const pa = g.attributes.position;
      for (let v = 0; v < pa.count; v++) { const f = pa.getY(v) / t.len; pa.setZ(v, pa.getZ(v) + 0.22 * t.len * f * f); }
      g.deleteAttribute('normal'); g.computeVertexNormals();
      rig.solid(b, g, { under: () => 1 });
      toothBones.push({ b, q, lower, lam: t.lam, k });
    };
    TEETH.lower.forEach((t, i) => plant(t, true, i));
    TEETH.upper.forEach((t, i) => plant(t, false, i));

    const trunk = rig.rod(9, { radius: trunkR, rings: 3, side: 14, cap: 'point', capLen: 0.5, toward: (T, uu, out) => out.copy(side) });
    const stalk = rig.rod(12, { radius: (uu) => 0.013 - 0.006 * uu, rings: 2, side: 6, cap: 'round' });
    const NF = 3;
    const fils = Array.from({ length: NF }, () => rig.rod(4, { radius: (uu) => 0.0065 - 0.004 * uu, rings: 2, side: 5, cap: 'point', under: (uu) => 0.2 + 0.8 * uu }));
    const FIN = (uu, vv) => 0.14 + 0.12 * uu + 0.06 * Math.cos(18 * Math.PI * vv);
    const rays = (n, k) => (uu, vv) => k * uu * Math.sin(vv * Math.PI * n);
    const caudal = rig.blade(3, { length: 0.215, width: (uu) => 0.016 + 0.12 * Math.pow(uu, 0.7) * (1 - 0.25 * uu * uu), shape: rays(18, 0.008), rows: 16, across: 36, under: FIN });
    const dorsal = rig.blade(2, { length: 0.212, width: (uu) => 0.012 + 0.085 * Math.sin(Math.PI * Math.pow(uu, 0.8)), shape: rays(18, 0.008), rows: 16, across: 36, under: FIN });
    const anal = rig.blade(2, { length: 0.125, width: (uu) => 0.01 + 0.045 * Math.sin(Math.PI * Math.pow(uu, 0.8)), shape: rays(18, 0.008), rows: 16, across: 36, under: FIN });
    const pecs = [-1, 1].map(() => rig.blade(3, { length: 0.22, width: (uu) => 0.012 + 0.061 * Math.sin(Math.PI * Math.pow(uu, 0.75)), shape: rays(18, 0.008), rows: 16, across: 36, under: FIN }));
    // The web stops short of the bones. Bare, crooked spines continue beyond each trailing edge.
    for (const bl of [caudal, dorsal, anal, ...pecs]) {
      const last = bl.bones.at(-1), l = bl.length / bl.bones.length;
      const half = bl === caudal ? 0.106 : bl === dorsal ? 0.065 : 0.043;
      for (let j = -5; j <= 5; j++) {
        const t = j / 5, len = bl.length * (0.5 + 0.3 * t * t + 0.13 * Math.cos(5 * j));
        const ray = new THREE.ConeGeometry(0.0048, len, 5, 6);
        const attr = ray.attributes.position;
        for (let k = 0; k < attr.count; k++) {
          const u = 0.5 + attr.getY(k) / len;
          attr.setXYZ(k, attr.getX(k) + t * half * (0.68 + u),
            l * (bl === caudal ? 0.72 : 0.25) + u * len, attr.getZ(k) + 0.014 * u * u);
        }
        ray.computeVertexNormals();
        rig.solid(last, ray, { under: () => 0.18 });
      }
    }
    // Filaments under the hinge lift apart in the current before the mouth opens.
    const beard = Array.from({ length: 8 }, (_, i) => ({
      rod: rig.rod(5, { radius: (u) => 0.008 * (1 - 0.78 * u), rings: 2, side: 5, cap: 'point', under: () => 0.23 }),
      sd: i % 2 ? 1 : -1, rank: i >> 1, pts: Array.from({ length: 6 }, () => V()),
    }));
    const skin = rig.build(skinMat);
    root.add(skin);

    // the esca: a bulb on the end of the stalk, lit from inside
    const escaMat = kit.mat('#3C5A58', { rough: 0.25, paint: (base) => mix(base, color('#1A2A2C'), smoothstep(0.45, 0.7, mx_noise_float(positionGeometry.mul(60)).mul(0.5).add(0.5))) });
    const veins = smoothstep(0.35, 0.75, mx_noise_float(positionGeometry.mul(vec3(40, 90, 40))).mul(0.5).add(0.5));
    escaMat.emissiveNode = color(LURE).mul(uLit.mul(mix(float(2.6), float(0.9), veins))).mul(alive);
    const escaGeo = new THREE.SphereGeometry(0.034, 18, 12);
    { const pa = escaGeo.attributes.position; for (let v = 0; v < pa.count; v++) { const y = pa.getY(v); pa.setY(v, y * (y < 0 ? 1.35 : 1.0)); } escaGeo.computeVertexNormals(); }
    const esca = kit.mesh(escaGeo, escaMat);
    esca.castShadow = false; esca.frustumCulled = false;
    root.add(esca);

    const eyes = [-1, 1].map((sd) => {
      const e = makeEye(kit, { radius: 0.032, iris: 0.69, pupil: 'slit', lids: false, membrane: false, seed: 23 + sd, detail: 0.5,
        palette: { iris: '#8C8476', inner: '#D5CDA2', sclera: '#1A2226', limbus: '#05080A' } });
      const p = SH.at(316, sd * 0.86, SH.skullOuter(316) * 1.16);
      const n = V(p[0] / (A * A), p[1] / (R * R), p[2] / (R * R)).normalize();
      root.add(e.group);
      return { e, sd, p: V(p[0], p[1], p[2]).addScaledVector(n, -0.004), q: Qn().setFromUnitVectors(V(0, 0, 1), n) };
    });
    const lent = { k: 0, colour: LURE, at: V(), distance: 3.2, decay: 1.6 };
    if (D233) root.userData.glow = lent;

    /* ---- the script ---- */
    const cue = (at, name, strength, bulk, where = 'head') => ({ at, cue: [name, { strength, bulk, where }] });
    const script = makeBeats({
      init: { lit: 0, reach: 0, carry: 0, jig: 0, lift: 0, turn: 0, fly: 0, grow: 0, face: 0, yaw: 0, pitch: 0, gape: 0, near: 0, bend: 0, whip: 0, bristle: 0, dark: 0 },
      beats: [
        // the ember lights; the head comes up off the boards under it
        { at: 0.1, dur: 0.12, how: 'snap', set: { lit: 1 }, cue: ['tick', { strength: 0.5, bulk: 0.1, where: 'lure' }], cueAt: 0.04 },
        { at: 0.08, dur: 0.75, how: 'smooth', set: { lift: 0.45, pitch: 0.18 } },
        // the stalk runs out of the door; the lure hangs alone in front of the calendar and twitches twice
        { at: 0.9, dur: 0.65, how: 'jhk', set: { reach: 1 }, cue: ['creak', { strength: 0.45, bulk: 0.2, where: 'lure' }] },
        { at: 1.72, dur: 0.07, how: 'lunge', set: { jig: 1 }, cue: ['tick', { strength: 0.4, bulk: 0.1, where: 'lure' }] },
        { at: 1.84, dur: 0.18, how: 'smooth', set: { jig: 0 } },
        { at: 2.04, dur: 0.07, how: 'lunge', set: { jig: -0.8 }, cue: ['tick', { strength: 0.45, bulk: 0.1, where: 'lure' }] },
        { at: 2.14, dur: 0.22, how: 'smooth', set: { jig: 0 } },
        // the fish turns to the door and comes to it, shouldering the boards
        { at: 1.75, dur: 0.6, how: 'smooth', set: { turn: 1 } },
        { at: 1.9, dur: 0.5, how: 'smooth', set: { lift: 1, pitch: 0 } },
        { at: 1.95, dur: 0.53, how: 'smooth', set: { fly: 0.2 } },
        cue(2.05, 'scrape', 0.5, 0.6),
        // out under its lure, growing
        { at: 2.5, dur: 0.85, how: 'smooth', set: { fly: FD, carry: 0.9 }, cue: ['wet', { strength: 0.55, bulk: 0.7, where: 'head' }] },
        { at: 2.6, dur: 0.75, how: 'smooth', set: { grow: 0.67, face: 1, yaw: 1.22 }, cue: ['wet', { strength: 0.4, bulk: 0.5, where: 'head' }], cueAt: 0.31 },
        // it dangles the lure at you; the jaw creeps open, the teeth fold and stand
        { at: 3.38, dur: 0.5, how: 'smooth', set: { carry: 1 } },
        { at: 3.02, dur: 0.38, how: 'smooth', set: { gape: 0.32 } },
        { at: 3.4, dur: 1.0, how: 'creep', set: { gape: 0.81, yaw: 0.89 } },
        { at: 3.4, dur: 0.9, how: 'smooth', set: { pitch: -0.14 } },
        { at: 3.55, dur: 0.3, how: 'smooth', set: { bristle: 1 }, cue: ['tick', { strength: 0.35, bulk: 0.15, where: 'jaw' }] },
        { at: 3.9, dur: 0.07, how: 'lunge', set: { jig: 0.7 }, cue: ['creak', { strength: 0.4, bulk: 0.3, where: 'jaw' }] },
        { at: 4.0, dur: 0.2, how: 'smooth', set: { jig: 0 } },
        { at: 4.05, dur: 0.25, how: 'smooth', set: { bristle: 0 }, cue: ['creak', { strength: 0.31, bulk: 0.2, where: 'jaw' }], cueAt: 0.13 },
        // the light goes out; it sinks back, squares up to you and gathers
        { at: 4.45, dur: 0.1, how: 'cut', set: { lit: 0, dark: 1 }, cue: ['tick', { strength: 0.6, bulk: 0.1, where: 'lure' }], cueAt: 0.04 },
        { at: 4.46, dur: 0.31, how: 'smooth', set: { fly: 0.7, grow: 0.36, face: 1, yaw: 0, gape: 0.69, pitch: -0.1 } },
        { at: 4.55, dur: 0.22, how: 'smooth', set: { bend: 0.35, bristle: 0.6 } },
        // the strike
        { at: 4.81, dur: 0.28, how: 'strike', set: { fly: 1, near: 1, grow: 1, bend: 1 }, cue: ['wet', { strength: 0.9, bulk: 1, where: 'jaw' }], cueAt: 0.2 },
        { at: 4.81, dur: 0.22, how: 'strike', set: { gape: 1, pitch: 0.05 } },
        { at: 4.81, dur: 0.2, how: 'lunge', set: { reach: 0, whip: 1 }, cue: ['creak', { strength: 0.32, bulk: 0.23, where: 'lure' }] },
        { at: 4.81, dur: 0.15, how: 'lunge', set: { bristle: 0 } },
        { at: 5.3, dur: 0.09, how: 'snap', set: { gape: 0 }, cue: ['snap', { strength: 1, bulk: 0.9, where: 'jaw' }], cueAt: 0.03 },
        { at: 5.3, dur: 0.07, how: 'lunge', set: { lit: 1.7, dark: 0 } },
        cue(5.41, 'thud', 0.8, 1, 'jaw'),
        // it hangs there, swallows, eases
        { at: 5.5, dur: 0.7, how: 'smooth', set: { near: 0.38, grow: 0.76, lit: 0.9, pitch: -0.22 } },
        { at: 5.46, dur: 0.79, how: 'smooth', set: { yaw: -1.28 } },
        { at: 5.6, dur: 0.6, how: 'smooth', set: { whip: 0 }, cue: ['creak', { strength: 0.4, bulk: 0.5, where: 'head' }], cueAt: 0.04 },
        { at: 5.85, dur: 0.18, how: 'smooth', set: { gape: 0.46 }, cue: ['wet', { strength: 0.5, bulk: 0.6, where: 'jaw' }], cueAt: 0.03 },
        { at: 6.08, dur: 0.14, how: 'lunge', set: { gape: 0.085 }, cue: ['tick', { strength: 0.45, bulk: 0.4, where: 'jaw' }] },
        // home the way it came, tail first, still watching
        { at: 6.21, dur: 0.83, how: 'smooth', set: { grow: 0, near: 0, bend: 0 }, cue: ['wet', { strength: 0.45, bulk: 0.7, where: 'head' }], cueAt: 0.53 },
        { at: 6.38, dur: 0.97, how: 'smooth', set: { fly: 0 }, cue: ['tick', { strength: 0.3, bulk: 0.1, where: 'lure' }], cueAt: 0.2 },
        cue(6.95, 'scrape', 0.45, 0.6),
        { at: 6.26, dur: 0.91, how: 'smooth', set: { face: 0, turn: 0, yaw: 0 } },
        { at: 7.15, dur: 0.5, how: 'smooth', set: { lift: 0 } },
        { at: 7.25, dur: 0.4, how: 'smooth', set: { lit: 0 }, cue: ['tick', { strength: 0.3, bulk: 0.1, where: 'lure' }], cueAt: 0.3 },
      ],
    });
    // D122.23 alt: the clock holds in the dark before the strike
    const clock = (t) => (D122 ? t : t < DARK ? t : t < DARK + HOLD ? DARK : t - HOLD);

    /* ---- state ---- */
    const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
    const IN = V(), OUT = V(0, 0, 2), PD = V(), toCam = V(0, 0, 1), side = V(1, 0, 0);
    const P = V(), Q = Qn(), qa = Qn(), qb = Qn(), qj = Qn(), qCam = Qn(), qI = Qn();
    const hp = { P: V(), q: Qn(), S: S0 };
    const TP = Array.from({ length: NTP }, () => V());
    const SP = Array.from({ length: 5 }, () => V());
    const FP = fils.map(() => Array.from({ length: 3 }, () => V()));
    const B = V(), E = V(), Eh = V(), Ef = V(), nB = V(), mid = V(), v1 = V(), v2 = V(), v3 = V(), up = V(), tan = V(), camW = V(), jawTip = V();
    const st4 = Array.from({ length: 4 }, () => V()), ac3 = Array.from({ length: 3 }, () => V());
    const finTips = { caudal: V(), dorsal: V(), anal: V(), pecL: V(), pecR: V(), pecLm: V(), pecRm: V() };
    const springs = makeSprings(3 + NF * 3, { omega: [9, 9, 9, ...Array(NF * 3).fill(7)] });
    const goal = new Float64Array(3 + NF * 3);
    const baseP = SH.at(322, 0, SH.skullOuter(322));
    const BASE = V(baseP[0], baseP[1], baseP[2]), BASE_N = V(0, baseP[1], baseP[2]).normalize();
    const FIL = [[0.03, -0.12, 0.02], [-0.035, -0.1, -0.01], [0.005, -0.14, -0.03]];
    let woke = null, lastWake = null, now = 0, prevT = -1, S = S0, Sl = S0, gapeNow = 0;
    const said = [];
    const where = { head: P, lure: E, jaw: jawTip };
    function say(name, o) {
      while (said.length && (said[0] > now || now - said[0] >= 1)) said.shift();
      if (said.length >= 7) return;
      said.push(now);
      kit.cue(name, { strength: o.strength, bulk: o.bulk, p: where[o.where] || P });
    }
    const wave = (t, per, ph) => Math.sin(TAU * (t / per + ph));
    // a fin's twitch of its own: out in 0.14 s, back over 0.45 s, every `per` seconds
    const flick = (t, per, off) => { const a = (((t - off) % per) + per) % per; return a < 0.14 ? sstep(0, 0.14, a) : a < 0.59 ? 1 - sstep(0.14, 0.59, a) : 0; };

    /** Where the head is, how it is turned and how large, at script time ct. `main`: this frame's own pose
     *  (kept off the room's walls and the boards); the trunk asks for earlier ones to trail behind. */
    function pose(ct, tt, live, o, main, press) {
      const g = (ch) => script.get(ch, Math.max(0, ct)) * live;
      const lift = g('lift'), fly = g('fly');
      IN.set(lerp(REST[0], 0.07, lift), lerp(REST[1], 0, lift), lerp(REST[2], -0.5, lift));
      stage.route(fly, IN, OUT, o.P);
      toCam.subVectors(stage.cam.pos, o.P).normalize();
      o.P.addScaledVector(toCam, NEAR * g('near'));
      o.P.y += 0.79 * sstep(0.95, 2.7, o.P.z) * live;
      const hang = sstep(0.3, 1.1, o.P.z) * live, idle = (0.3 + 0.7 * hang) * live;
      o.P.x += 0.05 * idle * wave(tt, 3.1, 0.1); o.P.y += 0.045 * idle * wave(tt, 2.3, 0.4); o.P.z += 0.03 * idle * wave(tt, 2.7, 0.2);
      // no larger than the door lets it be until it is clear of it
      const z = o.P.z, cap = S0 + (SF - S0) * sstep(0.92, 2.55, z);
      o.S = Math.min(lerp(S0, SF, g('grow')), Math.max(S0, cap));
      const profile = Math.sin(g('yaw')) * sstep(0.95, 1.85, z);
      o.P.addScaledVector(stage.cam.right, 0.12 * profile * o.S);
      if (z > 0.95) o.S *= stage.fitView(o.P, o.S * (0.35 + 0.15 * profile * profile));
      if (main && z < 0.45) kit.keepOut(o.P, 0.215 * o.S, press);
      qCam.setFromUnitVectors(Z, toCam);
      const yaw = YAW0 * (1 - g('turn')) + g('yaw') * sstep(0.95, 1.85, z) + 0.05 * live * wave(tt, 0.77, 0.25) * (0.3 + 0.7 * hang);
      o.q.copy(qI).slerp(qCam, g('face') * sstep(0.95, 1.85, z));
      o.q.multiply(qa.setFromAxisAngle(Y, yaw)).multiply(qa.setFromAxisAngle(X, -g('pitch') - 0.03 * hang * wave(tt, 1.9, 0)));
      return o;
    }
    let SF = SBIG;

    const follow = kit.follow({ hold: 0.16, cut: 0.32, rate: 3 });
    let thisReplay = 0, springOffset = 0;
    const self = {
      root,
      update(s) {
        const still = s.phase === 'static';
        const fs = still ? 0 : (s.fromStatic || 0);
        const K = still ? 1 : Math.max(sstep(0, 1, clamp01(s.settle || 0)), fs), live = 1 - K;
        const attention = woke || (fs && s.fromWake ? lastWake : null);
        const wl = attention ? sstep(0, 1, attention.wake) * (woke ? 1 : fs) : 0;
        const t = still ? 0 : s.t, ct = clock(t);
        if (still) springOffset = 0;
        if (fs && (t < prevT || prevT < 0)) {
          thisReplay = t;
          springOffset = attention ? springs.clock - t : 0;
        }
        const tt = attention ? lerp(t, attention.t + (woke ? 0 : t - thisReplay), woke ? 1 : fs) : t;
        const act = Math.max(live, wl);                    // how much it moves of its own accord
        const presenting = s.phase === 'present' && !woke && fs === 0;
        now = t;
        if (t < prevT) prevT = -1;
        const g = (ch, late = 0) => script.get(ch, Math.max(0, ct - late)) * live;
        stage.view();

        // ---- where it may hang and how large (D231)
        stage.toward(stage.cam.pos.length() - (RB * SBIG + 0.3), OUT);
        stage.safe(OUT, RB * SBIG, OUT);
        OUT.z = Math.max(OUT.z, 3.45);
        SF = Math.max(S0, Math.min(SBIG, stage.maxScale(OUT, RB)) * stage.fitView(OUT, RB));

        // ---- the head
        pose(ct, tt, live, hp, true, presenting ? 0.6 : 0);
        P.copy(hp.P); Q.copy(hp.q); S = hp.S;
        if (wl > 0) { P.y += 0.035 * wl; Q.multiply(qa.setFromAxisAngle(Y, 0.17 * wl * Math.max(-1, Math.min(1, attention.p.x - P.x)))).multiply(qa.setFromAxisAngle(X, -0.12 * wl)); }
        const out = sstep(0.3, 1.1, P.z) * live;
        gapeNow = (0.035 + 0.14 * K * (1 - wl) + g('gape') * (1 - 0.035) + 0.2 * wl + 0.028 * act * wave(tt, 1.7, 0.3) + 0.05 * act * flick(tt, 2.1, 1.5)) * SH.GAPE * Math.PI / 180;
        head.position.copy(P); head.quaternion.copy(Q); head.scale.set(S, S * (1 - 0.13 * out), S * (1 + 0.32 * out));
        jaw.quaternion.setFromAxisAngle(X, gapeNow);
        // the teeth fold inward in a ripple from the corners to the front
        for (const T of toothBones) {
          const f = g('bristle', 0.12 * T.k) * (T.lower ? 0.75 : 0.55);
          T.b.quaternion.copy(T.q).multiply(qa.setFromAxisAngle(X, f));
        }
        { const p = SH.at(0, 0, 1.05); v1.set(p[0], p[1], p[2]).applyQuaternion(qj.setFromAxisAngle(X, gapeNow)).multiply(head.scale).applyQuaternion(Q); jawTip.copy(P).add(v1); }

        for (const { rod, sd, rank, pts } of beard) {
          const len = 0.035 + out * (0.19 + 0.12 * Math.cos(rank * 1.9 + sd * 0.4));
          for (let i = 0; i < pts.length; i++) {
            const u = i / 5, drag = u * len;
            pts[i].set(sd * (0.144 - 0.011 * rank + drag * (0.20 + 0.39 * Math.sin(tt * 3 - u * 3 + rank) * act)),
              -0.057 - 0.015 * rank - drag, -0.028 - rank * 0.02 - drag * (0.38 + 0.48 * g('near') + 0.23 * act * Math.sin(tt * 2.5 - 4 * u + sd)));
            pts[i].multiply(head.scale).applyQuaternion(Q).add(P);
          }
          rod.set(pts, { girth: () => S });
        }

        // ---- the trunk: each point further back is turned as the head was a little earlier, and the whole
        // sculls; at the strike it bends hard aside so the tail stays in front of the calendar
        const spread = out * sstep(2.95, 3.44, ct) * (1 - sstep(6.35, 6.96, ct));
        const bend = g('bend'), seg = LTR * (1 + 0.21 * spread) / (NTP - 1);
        const swim = act * (0.55 + 0.45 * out);
        v1.set(0, -0.012, -0.11);
        for (let i = 0; i < NTP; i++) {
          const uu = i / (NTP - 1);
          if (i > 0) {
            const psi = -1.35 * bend * Math.pow(uu, 1.3) + 0.3 * swim * uu * Math.sin(TAU * 1.3 * tt - 3.6 * uu);
            const phi = 0.45 * bend * uu + 0.38 * spread * Math.sin(6.4 * uu + 0.7 * Math.sin(2.7 * tt));
            v1.set(Math.sin(psi) * Math.cos(phi), Math.sin(phi), -Math.cos(psi) * Math.cos(phi));
            // Lag the direction of each link, keeping the distance between vertebrae fixed.
            qb.copy(Q);
            if (!still) {
              pose(ct - 0.024 * i, tt - 0.024 * i, live, hpLate, false, 0);
              qb.slerp(hpLate.q, live);
            }
            TP[i].copy(TP[i - 1]).addScaledVector(v1.applyQuaternion(qb), seg * S);
          } else TP[0].copy(v1).multiplyScalar(S).applyQuaternion(Q).add(P);
          if (i > 1) kit.keepOut(TP[i], trunkR(uu) * S + 0.01, 0);
        }
        side.set(1, 0, 0).applyQuaternion(Q);
        const breathe = 1 + 0.035 * act * wave(tt, 1.45, 0);
        trunk.set(TP, { girth: (uu) => S * (uu < 0.5 ? breathe : 1), across: () => 0.84 - 0.18 * out });

        // ---- fins
        const fr = trunk.frameAt(1);
        tan.copy(fr.t); up.crossVectors(fr.x, fr.t).normalize();
        // the tail fan: carries the trunk's wave on past its end
        st4[0].copy(TP[NTP - 1]).addScaledVector(tan, -0.02 * S);
        for (let k = 0; k < 3; k++) {
          const a = 0.62 * swim * Math.sin(TAU * 1.3 * tt - 3.6 - 0.7 * (k + 1)) - 0.25 * bend * (k + 1) / 3 + 0.45 * act * flick(tt, 2.9, 0.7) * (k + 1) / 3;
          v2.copy(tan).multiplyScalar(Math.cos(a)).addScaledVector(fr.x, Math.sin(a)).normalize();
          st4[k + 1].copy(st4[k]).addScaledVector(v2, (caudal.length / 3) * S * (0.25 + 0.75 * spread));
          ac3[k].copy(up);
        }
        caudal.set(st4, ac3, () => S * (0.6 + 0.4 * out)); finTips.caudal.copy(st4[3]);
        const backFin = (bl, at, sgn, ph, tip, fl) => {
          const f = trunk.frameAt(at);
          up.crossVectors(f.x, f.t).normalize();
          st4[0].copy(f.p).addScaledVector(up, sgn * f.r * 0.7);
          for (let k = 0; k < 2; k++) {
            const sway = 0.6 * swim * Math.sin(TAU * 1.3 * tt - 3.6 * at - ph - 0.6 * k) + 0.55 * act * fl * (k + 1) / 2;
            v2.copy(up).multiplyScalar(sgn * 0.7).addScaledVector(f.t, 0.7).addScaledVector(f.x, sway).normalize();
            st4[k + 1].copy(st4[k]).addScaledVector(v2, (bl.length / 2) * S * (0.46 + 0.54 * out));
            ac3[k].copy(f.t);
          }
          bl.set(st4, ac3, () => S * (0.6 + 0.4 * out)); tip.copy(st4[2]);
        };
        backFin(dorsal, 0.6, 1, 0.4, finTips.dorsal, flick(tt, 1.9, 0.3));
        backFin(anal, 0.66, -1, 0.9, finTips.anal, -flick(tt, 2.3, 1.1));
        pecs.forEach((bl, i) => {
          const sd = i ? 1 : -1, f = trunk.frameAt(0.2);
          up.crossVectors(f.x, f.t).normalize();
          st4[0].copy(f.p).addScaledVector(f.x, sd * f.r * 0.8).addScaledVector(up, -f.r * 0.25);
          // sculling: each fin sweeps forward and back, the tip a beat behind the root, the two out of step
          for (let k = 0; k < 3; k++) {
            const sweep = 0.75 + (0.2 + 0.4 * swim) * Math.sin(TAU * 0.95 * tt + (i ? 2.1 : 0) - 0.55 * k) * act - 0.5 * g('near') - 0.5 * act * flick(tt, 1.7, i ? 0.95 : 0.2);
            const dip = -0.25 + 0.3 * swim * Math.sin(TAU * 0.95 * tt + (i ? 2.1 : 0) - 0.55 * k + 1.3);
            v2.copy(f.x).multiplyScalar(sd * Math.cos(sweep)).addScaledVector(f.t, Math.sin(sweep)).addScaledVector(up, dip).normalize();
            st4[k + 1].copy(st4[k]).addScaledVector(v2, (bl.length / 3) * S * (0.49 + 0.51 * out));
            ac3[k].copy(up).addScaledVector(f.t, 0.4);
          }
          bl.set(st4, ac3, () => S * (0.6 + 0.4 * out));
          (i ? finTips.pecR : finTips.pecL).copy(st4[3]); (i ? finTips.pecRm : finTips.pecLm).copy(st4[2]);
        });

        // ---- the stalk and the lure
        B.copy(BASE).multiply(head.scale).applyQuaternion(Q).add(P);
        nB.copy(BASE_N).applyQuaternion(Q);
        const reach = g('reach'), whip = g('whip'), carry = g('carry'), jig = g('jig');
        // at home: hung over the mouth; whipped back over the head at the strike
        v1.set(0.01, lerp(0.15, 0.36, whip) + 0.079 * Math.sin(Math.PI * whip), lerp(0.31, -0.2, whip)).multiplyScalar(S).applyQuaternion(Q);
        Eh.copy(P).add(v1);
        Eh.y += 0.012 * S * act * wave(tt, 1.6, 0.2); Eh.x += 0.01 * S * act * wave(tt, 2.2, 0.6);
        // out on its own: in front of the door, then carried towards the viewer above where the fish will hang
        IN.set(0.07, 0, -0.5); stage.route(FD, IN, OUT, PD);
        const SD = lerp(S0, SF, 0.56);
        toCam.subVectors(stage.cam.pos, PD).normalize();
        v2.copy(PD).addScaledVector(toCam, 0.78 * SD).addScaledVector(Y, 0.79 + 0.33 * SD);
        Ef.set(0.1, 0.06, 0.8).lerp(v2, carry);
        const bob = 0.6 + 0.4 * carry;
        Ef.x += 0.035 * bob * wave(tt, 1.9, 0.1) + 0.02 * jig; Ef.y += 0.05 * bob * wave(tt, 1.25, 0.4) + 0.1 * jig; Ef.z += 0.025 * bob * wave(tt, 2.3, 0.7) + 0.03 * jig;
        E.copy(Eh).lerp(Ef, reach);
        if (wl > 0) {                                      // woken: the lure lifts towards the pointer
          v2.set(Math.max(-0.3, Math.min(0.4, attention.p.x)), Math.max(-0.3, Math.min(0.36, attention.p.y)), -0.16);
          v2.x += 0.02 * wave(tt, 1.9, 0.1); v2.y += 0.03 * wave(tt, 1.25, 0.4);
          E.lerp(v2, 0.85 * wl);
        }
        // D232 alt: a short stalk, so the lure cannot leave the fish
        const maxLen = D232 ? 3.2 : 0.5 * S;
        v1.subVectors(E, B); if (v1.length() > maxLen) E.copy(B).addScaledVector(v1.normalize(), maxLen);
        Sl = lerp(S, Math.max(S, 1.7), sstep(0, 1, reach));
        if (E.z < 0.3) kit.keepOut(E, 0.05 * Sl, 0);
        const dBE = B.distanceTo(E);
        mid.copy(B).lerp(E, 0.55); mid.y += Math.min(0.22, 0.2 * dBE) + 0.04 * S; mid.addScaledVector(nB, 0.05 * S);
        goal[0] = mid.x; goal[1] = mid.y; goal[2] = mid.z;
        FIL.forEach((f, i) => { goal[3 + i * 3] = E.x + f[0] * Sl; goal[4 + i * 3] = E.y + f[1] * Sl; goal[5 + i * 3] = E.z + f[2] * Sl; });
        const hold = (tq, gg) => { for (let i = 0; i < goal.length; i++) gg[i] = goal[i]; };
        if (still && !woke) springs.rest(0, hold); else springs.advance(still ? woke.t : t + springOffset, hold);
        const sx = springs.x;
        if (s.settle > 0.5 && !still) {
          const drain = sstep(0.5, 1, s.settle);
          for (let k = 0; k < sx.length; k++) sx[k] = lerp(sx[k], goal[k], drain);
        }
        mid.set(sx[0], sx[1], sx[2]);
        // the middle of the stalk keeps off the head
        v1.subVectors(mid, P); { const l = v1.length(), m = 0.27 * S; if (l < m) mid.copy(P).addScaledVector(l > 1e-6 ? v1.divideScalar(l) : Y, m); }
        SP[0].copy(B).addScaledVector(nB, -0.01 * S);
        SP[1].copy(B).addScaledVector(nB, Math.min(0.09 * S, 0.3 * dBE));
        SP[2].copy(mid);
        v1.subVectors(mid, E).normalize();
        SP[3].copy(E).addScaledVector(Y, 0.075 * Sl).addScaledVector(v1, 0.05 * Sl);
        SP[4].copy(E).addScaledVector(Y, 0.028 * Sl);
        const SG = lerp(S, Math.max(S, 1.25), sstep(0, 1, reach));
        stalk.set(SP, { girth: () => SG });
        esca.position.copy(E); esca.scale.setScalar(Sl);
        fils.forEach((f, i) => {
          const a = FP[i], o = FIL[i];
          a[0].set(E.x + o[0] * 0.5 * Sl, E.y - 0.03 * Sl, E.z + o[2] * 0.5 * Sl);
          a[2].set(sx[3 + i * 3], sx[4 + i * 3], sx[5 + i * 3]);
          // a filament is only so long
          v1.subVectors(a[2], a[0]); { const l = v1.length(), m = 0.15 * Sl; if (l > m) a[2].copy(a[0]).addScaledVector(v1, m / l); }
          a[1].copy(a[0]).lerp(a[2], 0.5); a[1].y -= 0.012 * Sl; a[1].x += o[0] * 0.3 * Sl;
          f.set(a, { girth: () => Sl });
        });
        rig.update();

        // ---- light: the lure's own, on the fish (the shader) and lent to the room (D233)
        const lit = Math.max(0, g('lit')), ember = 0.1 + 0.9 * wl;
        const shimmer = 1 + 0.08 * wave(tt, 0.37, 0) * act + 0.05 * wave(tt, 0.13, 0.3) * act;
        uLit.value = (ember * (1 - live) + (0.1 + lit) * live) * shimmer;
        root.localToWorld(uLureW.value.copy(E));
        root.localToWorld(v1.set(0, 0, 0)); root.localToWorld(v2.set(1, 0, 0));
        uLureR.value = 0.34 * Math.max(1, Sl * 0.6) * v1.distanceTo(v2);
        uFace.value = (D233 ? 0.55 : 1.1) * (wl * 0.5 + lit * live) * shimmer;
        lent.k = D233 ? 3.2 * lit * live * shimmer * (0.6 + 0.4 * out) : 0;
        lent.at.copy(E); lent.distance = 3.2 * Math.max(1, 0.5 * Sl);
        root.userData.dim = 0.75 * g('dark');

        // ---- the eyes: small, on the viewer (or the pointer), shining a little in their own light
        for (const ey of eyes) {
          v1.copy(ey.p).multiply(head.scale).applyQuaternion(Q).add(P);
          ey.e.group.position.copy(v1); ey.e.group.quaternion.copy(Q).multiply(ey.q); ey.e.group.scale.setScalar(S);
          ey.e.group.updateMatrixWorld(true);
          camW.copy(stage.cam.pos).lerp(E, 0.5 * g('reach') * (1 - g('carry') * 0.5));
          if (s.pointerNow) camW.set(s.pointerNow.x, s.pointerNow.y, Math.max(1, P.z + 1));
          if (attention) camW.lerp(v2.set(attention.p.x, attention.p.y, 0.6), wl);
          ey.e.group.worldToLocal(root.localToWorld(camW));
          const yaw = Math.atan2(camW.x, Math.max(0.1, camW.z));
          const pitch = Math.atan2(camW.y, Math.hypot(camW.x, camW.z));
          ey.e.setGaze(lerp(-0.2 * ey.sd, yaw, act), lerp(0.05, pitch, act));
          ey.e.setPupil(lerp(0.75, 0.3, clamp01(lit)));
          ey.e.setShine(0.5 * clamp01(lit) * live + 0.3 * wl);
        }

        // ---- contact: the boards it lay on, the door's boards as it shoulders through, the frame at the strike
        if (presenting) {
          if (P.z < -0.1 && kit.interior) kit.interior.touch?.(P, 0.5, 0.2 * S);
          if (P.z > -0.45 && P.z < 0.25) { v1.set(-0.3, P.y, Math.min(-0.05, P.z)); kit.touch(v1, 0.55); }
          if (ct >= 5.3 && ct < 5.42 && kit.interior) kit.interior.touch?.(v1.set(0, -0.3, -0.3), 0.8, 0.4);
        }

        // ---- sound
        const sounding = !still && !woke && fs < 0.5 && (s.settle || 0) < 1;
        if (sounding && prevT >= 0) script.cues(clock(prevT), ct, say);
        if (!still && !woke) prevT = t;
        probe = { ct, S, SF, p: [P.x, P.y, P.z], e: [E.x, E.y, E.z], gape: gapeNow, out: [OUT.x, OUT.y, OUT.z], lit: uLit.value };
      },
      look(s) {
        const aim = follow.update(s.pointer.x, s.pointer.y, s);
        woke = { wake: s.wake, p: { x: aim.yaw, y: aim.pitch }, t: s.t || 0 };
        try { self.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { lastWake = woke; woke = null; }
      },
    };
    const hpLate = { P: V(), q: Qn(), S: S0 };

    /* ---- probes: body, jaw, tail, fins, lure and eyes each their own group (#80) ---- */
    let probe = {};
    root.userData.probe = () => probe;
    const pr = (v, r) => [v.x, v.y, v.z, r];
    const corner = (sd) => { const p = SH.at(0, sd * 1.0, 1.05); v3.set(p[0], p[1], p[2]).applyQuaternion(qj.setFromAxisAngle(X, gapeNow)).multiply(head.scale).applyQuaternion(Q).add(P); return pr(v3, 0.02 * S); };
    root.userData.parts = [
      { name: 'head', group: 'body', objects: [skin], probe: () => [pr(P, R * S)] },
      { name: 'jaw', group: 'jaw', objects: [skin], probe: () => [pr(jawTip, 0.03 * S), corner(-1), corner(1)] },
      { name: 'barbels', group: 'body', objects: [skin], probe: () => beard.map((b) => pr(b.pts[5], 0.003 * S)) },
      { name: 'trunk and tail', group: 'tail', objects: [skin], probe: () => [2, 3, 4, 5, 6].map((i) => pr(TP[i], trunkR(i / (NTP - 1)) * S)) },
      { name: 'tail fin', group: 'fins', objects: [skin], probe: () => [pr(finTips.caudal, 0.01 * S)] },
      { name: 'back fin', group: 'fins', objects: [skin], probe: () => [pr(finTips.dorsal, 0.01 * S)] },
      { name: 'belly fin', group: 'fins', objects: [skin], probe: () => [pr(finTips.anal, 0.01 * S)] },
      { name: 'left fin', group: 'fins', objects: [skin], probe: () => [pr(finTips.pecLm, 0.01 * S), pr(finTips.pecL, 0.01 * S)] },
      { name: 'right fin', group: 'fins', objects: [skin], probe: () => [pr(finTips.pecRm, 0.01 * S), pr(finTips.pecR, 0.01 * S)] },
      { name: 'stalk and lure', group: 'lure', objects: [skin, esca], probe: () => [...SP.map((v) => pr(v, 0.012 * S)), pr(E, 0.04 * Sl)] },
      ...eyes.map((ey) => ({ ...ey.e.parts(root, ey.sd < 0 ? 'left eye' : 'right eye')[0], group: 'eye' })),
    ];

    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
