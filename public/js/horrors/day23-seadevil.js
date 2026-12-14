/* Day 23, round 14 (D234): the lure. docs/entities/day23.md has the plan, the anatomy and its sources.
 *
 * A deep-sea seadevil, a composite: the body of a humpback (Melanocetus), a black globe that is mostly
 * head and jaw, the skin loose on it, with a fanfin's (Caulophryne) long free fin rays trailing off its
 * back, belly and tail, and a dwarf male fused to its belly. One beat script: an ember lights in the room;
 * the lure runs out of the door on its stalk and hangs alone in front of the calendar, twitching; the fish
 * turns in the dark, comes out under its lure and grows; it passes side-on across the calendar, drifting,
 * and over more than a second its jaw drops and the teeth stand; the lure goes out; in the dark only the
 * beads on its rays show, still drifting; the jaw shuts, unseen; the ember comes back and it has turned
 * away, and goes home head first. It never comes at the viewer.
 *
 * Built on the entity rig (entities/rig.js): head and body are one loft and the jaw and the two shells of
 * throat skin turn about the hinge inside one another (day23-seadevil-shape.js, checked part against part
 * in node by tools/d23-shape-check.mjs); every tooth is on its own bone and folds inward; the tail stalk,
 * the lure's stalk and the male are rods, the fins blades. The rays and the lure's filaments are strands
 * (entities/strands.js). Three draws: the skin, the strands, the lure.
 *
 * It is near black. What shows it is the lure's own light on whatever faces it (a term in the skin's
 * shader, and under D233 the one startup lamp borrowed through root.userData.glow, which also lights the
 * calendar it passes), a faint cold rim, and its shape against the lit face. */

import { float, color, mix, smoothstep, uniform, positionGeometry, positionWorld, positionView, normalView, normalWorld,
  mx_noise_float, attribute, dot, uv, vec3 } from 'three/tsl';
import { chosen } from '../entities/decisions.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeStage } from '../entities/stage.js';
import { makeSprings } from '../entities/spring.js';
import { makeStrands } from '../entities/strands.js';
import * as SH from './day23-seadevil-shape.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const sstep = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const lerp = (a, b, f) => a + (b - a) * f;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const S0 = 0.72;                             // its size in the room
const HOME = [0.1, -0.03, -0.62];            // the body's middle at rest
const YAW0 = 62 * DEG;                       // at rest: head to the right, turned a little to the door
const C0 = [0, 0.08, -0.2];                  // the body's middle in its own frame (the hinge is the origin)
const RB = 0.47;                             // the radius the stage sizes it by
const AJAR = 14;                             // the jaw at rest, degrees
const DARK = 5.9, HOLD = 0.45;               // D122.23 alt: the clock stands here in the dark
const END = 8.8;
const LURE = '#8FE9D8', RIM = '#3C444C', BEAD = '#A9B6C4';
const TAUL = 0.05, NLAG = 17;                // the wake it trails: a pose every 50 ms back
const NROW = 12;
// headings, as shares of the one full turn it makes: at rest, through the door, side-on, away (the way home), in again
const HD = { door: (62 + 25) / 360, quarter: (62 + 58) / 360, side: (62 + 86) / 360, away: (62 + 225) / 360, in: (62 + 255) / 360 };

export default {
  name: 'The lure',
  presentFor: chosen('D122.23') ? END : END + HOLD,
  replayFrom: 0,

  build(kit) {
    const { THREE, clamp01 } = kit;
    const W2 = kit.cavity.w / 2, H2 = kit.cavity.h / 2;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const Qn = () => new THREE.Quaternion();
    const root = new THREE.Group();
    const D231 = chosen('D231'), D232 = chosen('D232'), D233 = chosen('D233'), D122 = chosen('D122.23');
    const SBIG = D231 ? 3.4 : 1.5;
    const stage = makeStage(kit);
    const u = kit.uniforms;
    const alive = float(1).sub(u.grey);

    /* ---- the skin: near black and wet. `under` says what a vertex is: 0 hide, 0.3 fin and lip, 0.5 the
     * mouth's lining, 0.75 an eye, 1 a tooth. The rim and the lure's light are emissive, gone when it greys. */
    const uLit = uniform(0), uFace = uniform(0), uLureR = uniform(1), uLureW = uniform(new THREE.Vector3()), uBead = uniform(0.3);
    const und = attribute('under', 'float');
    const tooth = smoothstep(0.9, 0.98, und), eye = smoothstep(0.66, 0.72, und).mul(float(1).sub(smoothstep(0.8, 0.86, und)));
    const lining = smoothstep(0.4, 0.5, und).mul(float(1).sub(smoothstep(0.56, 0.64, und)));
    const pale = smoothstep(0.1, 0.28, und).mul(float(1).sub(smoothstep(0.36, 0.46, und)));
    const blot = mx_noise_float(positionGeometry.mul(21)).mul(0.5).add(0.5), grain = mx_noise_float(positionGeometry.mul(95)).mul(0.5).add(0.5);
    const skinMat = kit.mat('#090A0C', { rough: 0.7, side: 'double', paint: (base) => {
      const hide = mix(base, color('#121417'), blot.mul(0.7)).add(color('#191C20').mul(smoothstep(0.62, 0.85, grain).mul(0.35)));
      return mix(mix(mix(mix(hide, color('#1A1D21'), pale), color('#0D0709'), lining), color('#020304'), eye), color('#AEB7AD'), tooth);
    } });
    // matte, as velvet is: the hide of these fish reflects next to nothing. Only teeth and eyes are wet.
    skinMat.roughnessNode = mix(float(0.62).add(blot.mul(0.2)).add(grain.mul(0.1)), float(0.88), u.grey).sub(tooth.mul(0.5)).sub(eye.mul(0.5)).clamp(0.2, 1);
    const facing = dot(normalView, positionView.normalize().negate()).abs().clamp(0, 1);
    const rim = color(RIM).mul(float(1).sub(facing).pow(3).mul(0.42));
    const lureOn = (nrm) => {
      const toLure = uLureW.sub(positionWorld), d2 = dot(toLure, toLure);
      const wrap = dot(nrm, toLure.normalize()).mul(0.5).add(0.5);
      return color(LURE).mul(uFace).mul(wrap.mul(wrap)).div(float(1).add(d2.div(uLureR.mul(uLureR))));
    };
    skinMat.emissiveNode = rim.mul(float(1).sub(lining)).add(lureOn(normalWorld).mul(mix(float(0.5), float(1.7), tooth).sub(lining.mul(0.25))))
      .add(color('#8FA39C').mul(tooth.mul(0.1))).mul(alive);

    /* ---- the rig ---- */
    const rig = makeRig(kit, { radial: 8 });
    const body = rig.bone('body', null, [0, 0, 0]);
    const jaw = rig.bone('jaw', body, [0, 0, 0]);
    const gul1 = rig.bone('gular1', body, [0, 0, 0]), gul2 = rig.bone('gular2', body, [0, 0, 0]);
    const geo = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    // make a geometry's faces look the way `out(p)` says is outward at its vertices
    const facingOut = (g, out) => {
      const p = g.attributes.position, n = g.attributes.normal, a = V(), b = V(); let sum = 0;
      for (let i = 0; i < p.count; i += 7) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(n, i); sum += b.dot(out(a, b)); }
      if (sum < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
      return g;
    };
    { // head and body: one loft
      const bg = SH.bodyGeo(96), g = geo(bg.pos, bg.idx), mid = V();
      facingOut(g, (p) => mid.set(p.x, p.y - 0.1, 0));
      let i = 0;
      rig.solid(body, g, { under: () => bg.kind[i++] });
    }
    // the jaw and the two shells of throat skin: an outer and an inner face each, closed by a lip at each edge
    const shell = (bone, name, nt, kOut, kIn) => {
      const NL = 52, p = [0, 0, 0], ax = V();
      const face = (which) => {
        const pos = [], idx = [];
        for (let i = 0; i <= nt; i++) for (let j = 0; j <= NL; j++) { SH.shellAt(name, (j / NL - 0.5) * Math.PI, i / nt, which, p); pos.push(p[0], p[1], p[2]); }
        for (let i = 0; i < nt; i++) for (let j = 0; j < NL; j++) { const a = i * (NL + 1) + j, b = a + NL + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        return facingOut(geo(pos, idx), (q) => ax.set(0, q.y, q.z).multiplyScalar(which === 'outer' ? 1 : -1));
      };
      const lip = (t) => {
        const pos = [], idx = [];
        for (const which of ['outer', 'inner']) for (let j = 0; j <= NL; j++) { SH.shellAt(name, (j / NL - 0.5) * Math.PI, t, which, p); pos.push(p[0], p[1], p[2]); }
        for (let j = 0; j < NL; j++) { const a = j, b = j + NL + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        // a lip faces the way its edge does: up the shell at its front, down it at its back
        return facingOut(geo(pos, idx), (q) => ax.set(0, -q.z, q.y).multiplyScalar(t ? -1 : 1));
      };
      rig.solid(bone, face('outer'), { under: () => kOut });
      rig.solid(bone, face('inner'), { under: () => kIn });
      rig.solid(bone, lip(0), { under: () => 0.3 });
      rig.solid(bone, lip(1), { under: () => 0.3 });
    };
    shell(jaw, 'jaw', 34, 0, 0.5);
    shell(gul1, 'gular1', 14, 0.06, 0.2);
    shell(gul2, 'gular2', 12, 0.1, 0.2);

    // the teeth: a curved needle each on its own bone, y up the tooth and z into the mouth, so turning the
    // bone about x folds it inward
    const toothBones = [];
    for (const t of SH.teeth()) {
      const y = V(...t.a), z = V(...t.w), x = V().crossVectors(y, z);
      const q = Qn().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      const b = rig.bone(`tooth${toothBones.length}`, t.lower ? jaw : body, t.p, { quat: q });
      const g = new THREE.ConeGeometry(t.r, t.len, 6, 6);
      g.translate(0, t.len / 2, 0);
      const pa = g.attributes.position;
      for (let v = 0; v < pa.count; v++) { const f = pa.getY(v) / t.len; pa.setZ(v, pa.getZ(v) + t.curl * t.len * f * f); }
      g.deleteAttribute('normal'); g.computeVertexNormals();
      rig.solid(b, g, { under: () => 1 });
      toothBones.push({ b, q, lower: t.lower, xi: t.xi });
    }
    // what is planted on the skin: bead eyes, the skull's spines
    const side = (at, sd) => SH.plant(at[0], sd > 0 ? at[1] : TAU - at[1]);
    for (const sd of [-1, 1]) {
      const e = side(SH.AT.eye, sd), bead = new THREE.SphereGeometry(0.0085, 10, 8);
      bead.translate(e.p[0] - e.n[0] * 0.003, e.p[1] - e.n[1] * 0.003, e.p[2] - e.n[2] * 0.003);
      rig.solid(body, bead, { under: () => 0.75 });
      for (const [at, len, r, back] of [[SH.AT.sphenotic, 0.046, 0.0085, 0.55], [SH.AT.preopercle, 0.03, 0.007, 0.9]]) {
        const pl = side(at, sd), sp = new THREE.ConeGeometry(r, len, 6, 2);
        sp.translate(0, len / 2 - 0.004, 0);
        const d = V(...pl.n).add(V(0, 0.15, -back)).normalize();
        sp.applyQuaternion(Qn().setFromUnitVectors(V(0, 1, 0), d)); sp.translate(...pl.p);
        rig.solid(body, sp, { under: () => 0 });
      }
    }

    // the tail stalk, the lure's stalk, the male; the fins
    const NT = 5, NS = 12;
    const sideW = V(1, 0, 0);
    const tail = rig.rod(NT, { radius: (uu) => lerp(0.044, 0.026, uu), rings: 3, side: 10, cap: 'round', capLen: 0.3, toward: (T, uu, out) => out.copy(sideW) });
    const stalk = rig.rod(NS, { radius: (uu) => 0.0078 - 0.0034 * uu, rings: 2, side: 6, cap: 'round' });
    const male = rig.rod(4, { radius: (uu) => 0.004 + 0.011 * Math.sin(Math.PI * Math.pow(Math.min(1, uu * 1.15), 0.6)) * (1 - 0.55 * uu), rings: 3, side: 8, cap: 'point', capLen: 0.5 });
    const FIN = (uu, vv) => 0.2 + 0.1 * uu + 0.05 * Math.cos(14 * Math.PI * vv);
    const ribs = (n, k) => (uu, vv) => k * uu * Math.sin(vv * Math.PI * n);
    const caudal = rig.blade(3, { length: 0.13, width: (uu) => 0.022 + 0.06 * Math.pow(uu, 0.75) * (1 - 0.2 * uu * uu), shape: ribs(9, 0.004), rows: 12, across: 18, under: FIN });
    const pecs = [-1, 1].map(() => rig.blade(2, { length: 0.085, width: (uu) => 0.008 + 0.032 * Math.sin(Math.PI * Math.pow(uu, 0.7)), shape: ribs(9, 0.003), rows: 10, across: 18, under: FIN }));
    const skin = rig.build(skinMat);
    root.add(skin);

    /* ---- the rays and the lure's filaments: strands ---- */
    const RAYS = [];
    {
      const [d0, d1, dn] = SH.AT.dorsal, [a0, a1, an] = SH.AT.anal;
      for (let i = 0; i < dn; i++) {
        const f = i / (dn - 1), z = lerp(d0, d1, f);
        RAYS.push({ kind: 0, root: V(0, SH.top(z) + 0.004, z), up: 1, sd: i % 2 ? 1 : -1, splay: 0.1 + 0.2 * Math.abs(Math.sin(i * 2.4)), back: 0.25 + 0.75 * f,
          len: 0.3 + 0.13 * Math.sin(Math.PI * Math.pow(f, 0.7)) + 0.03 * Math.sin(i * 5.1), ph: i * 0.71, lag: 1 });
      }
      for (let i = 0; i < an; i++) {
        const f = i / (an - 1), z = lerp(a0, a1, f);
        RAYS.push({ kind: 1, root: V(0, SH.bottom(z) - 0.004, z), up: -1, sd: i % 2 ? -1 : 1, splay: 0.1 + 0.2 * Math.abs(Math.sin(i * 1.9 + 1)), back: 0.45 + 0.6 * f,
          len: 0.24 + 0.1 * Math.sin(Math.PI * Math.pow(f, 0.7)) + 0.025 * Math.sin(i * 4.3), ph: 2 + i * 0.83, lag: 2 });
      }
      for (let i = 0; i < 8; i++) {
        const f = i / 7 - 0.5;
        RAYS.push({ kind: 2, root: V(0, 0.105 + f * 0.05, -0.69), up: f * 1.5, sd: i % 2 ? 1 : -1, splay: 0.06, back: 1.6,
          len: 0.3 + 0.08 * Math.cos(f * 5) + 0.03 * Math.sin(i * 3.3), ph: 4 + i * 0.6, lag: 3 });
      }
    }
    const NRAY = RAYS.length, NFIL = 3, NSTR = NRAY + NFIL;
    const sAt = attribute('strand', 'vec3'), isFil = smoothstep(NRAY - 0.6, NRAY - 0.4, sAt.x), vv = uv().y;
    const strandMat = kit.mat('#101216', { rough: 0.4, paint: (base) => mix(base, color('#2A3136'), isFil.mul(0.7)) });
    const beadOn = smoothstep(0.8, 0.9, vv).mul(float(1).sub(isFil));
    strandMat.emissiveNode = rim.mul(0.5).add(lureOn(normalWorld).mul(0.6)).add(color(BEAD).mul(beadOn).mul(uBead))
      .add(color(LURE).mul(isFil).mul(uLit).mul(float(1).sub(vv).mul(0.5))).mul(alive);
    const strands = makeStrands(kit, strandMat, { count: NSTR, rows: NROW, radial: 5 });
    root.add(strands.mesh);
    const RP = Array.from({ length: NSTR }, () => Array.from({ length: NROW }, () => V()));

    // the esca: a bulb with a crest along its top and a papilla at its front, lit from inside
    const escaMat = kit.mat('#34474A', { rough: 0.3, paint: (base) => mix(base, color('#141C1F'), smoothstep(0.45, 0.7, mx_noise_float(positionGeometry.mul(70)).mul(0.5).add(0.5))) });
    const veins = smoothstep(0.35, 0.75, mx_noise_float(positionGeometry.mul(vec3(46, 100, 46))).mul(0.5).add(0.5));
    escaMat.emissiveNode = color(LURE).mul(uLit.mul(mix(float(2.4), float(0.7), veins)).mul(facing.mul(facing).mul(0.8).add(0.2))).mul(alive);
    const escaGeo = new THREE.SphereGeometry(0.034, 22, 16);
    {
      const pa = escaGeo.attributes.position, p = V();
      for (let v = 0; v < pa.count; v++) {
        p.fromBufferAttribute(pa, v);
        const n = p.clone().normalize(), up = Math.max(0, n.y);
        let r = 1 + 0.42 * Math.exp(-((n.x / 0.3) ** 2)) * up * up * (0.6 + 0.4 * Math.cos(n.z * 9));    // the crest, notched
        r += 0.55 * Math.exp(-((1 - n.z) / 0.06));                                                    // the papilla
        r *= n.y < 0 ? 1 + 0.25 * n.y * n.y : 1;
        pa.setXYZ(v, p.x * r * 0.86, p.y * r, p.z * r * 1.06);
      }
      escaGeo.computeVertexNormals();
    }
    const esca = kit.mesh(escaGeo, escaMat);
    esca.castShadow = false; esca.frustumCulled = false;
    root.add(esca);
    const lent = { k: 0, colour: LURE, at: V(), distance: 3.2, decay: 1.6 };
    if (D233) root.userData.glow = lent;

    /* ---- the script ---- */
    const cue = (at, name, strength, bulk, where = 'head') => ({ at, cue: [name, { strength, bulk, where }] });
    const script = makeBeats({
      init: { lit: 0, reach: 0, jig: 0, ready: 0, hd: 0, fly: 0, glide: 0, grow: 0, pitch: 0, roll: 0, gape: AJAR, fold: 0, dark: 0, surge: 0, carry: 0 },
      beats: [
        // the room dims; an ember lights in it
        { at: 0.0, dur: 0.3, how: 'smooth', set: { dark: 0.72 } },
        { at: 0.15, dur: 0.12, how: 'snap', set: { lit: 0.8 }, cue: ['tick', { strength: 0.5, bulk: 0.1, where: 'lure' }], cueAt: 0.04 },
        // the stalk pays out through the door; the lure hangs alone in front of the calendar and twitches twice
        { at: 0.3, dur: 0.9, how: 'jhk', set: { reach: 1 }, cue: ['creak', { strength: 0.45, bulk: 0.2, where: 'lure' }] },
        { at: 0.5, dur: 0.6, how: 'smooth', set: { lit: 1 } },
        { at: 1.52, dur: 0.07, how: 'lunge', set: { jig: 1 }, cue: ['tick', { strength: 0.4, bulk: 0.1, where: 'lure' }] },
        { at: 1.62, dur: 0.2, how: 'smooth', set: { jig: 0 } },
        { at: 2.18, dur: 0.07, how: 'lunge', set: { jig: -0.8 }, cue: ['tick', { strength: 0.45, bulk: 0.1, where: 'lure' }] },
        { at: 2.28, dur: 0.24, how: 'smooth', set: { jig: 0 } },
        // meanwhile the fish turns in the dark and comes to the door, its jaw drawn up
        { at: 1.2, dur: 1.3, how: 'smooth', set: { hd: HD.door, ready: 1 } },
        { at: 1.4, dur: 0.9, how: 'smooth', set: { gape: 6, fold: 1 } },
        { at: 2.55, dur: 0.55, how: 'smooth', set: { fly: 0.2 } },
        cue(2.62, 'scrape', 0.5, 0.6),
        // out under its lure, three-quarters on, growing
        { at: 3.0, dur: 1.3, how: 'smooth', set: { reach: 0, carry: 1 } },
        { at: 3.3, dur: 1.0, how: 'smooth', set: { dark: 0.6 } },
        { at: 3.15, dur: 1.15, how: 'smooth', set: { fly: 1, hd: HD.quarter }, cue: ['wet', { strength: 0.55, bulk: 0.7, where: 'head' }] },
        { at: 3.25, dur: 1.0, how: 'smooth', set: { grow: 0.8, pitch: 9 } },
        { at: 3.4, dur: 0.6, how: 'smooth', set: { roll: -7 } },
        // side-on across the calendar, drifting; the jaw drops over more than a second and the teeth stand
        { at: 4.25, dur: 2.25, how: 'creep', set: { glide: 1 } },
        { at: 4.35, dur: 0.9, how: 'smooth', set: { hd: HD.side, grow: 1, pitch: 2, roll: 0 } },
        { at: 4.35, dur: 1.2, how: 'creep', set: { gape: 72 }, cue: ['creak', { strength: 0.5, bulk: 0.5, where: 'jaw' }], cueAt: 0.1 },
        { at: 4.95, dur: 0.3, how: 'smooth', set: { fold: 0 }, cue: ['tick', { strength: 0.4, bulk: 0.15, where: 'jaw' }], cueAt: 0.12 },
        cue(5.22, 'tick', 0.3, 0.1, 'jaw'),
        // the lure goes out
        { at: 5.6, dur: 0.06, how: 'cut', set: { lit: 0, dark: 0.92 }, cue: ['tick', { strength: 0.6, bulk: 0.1, where: 'lure' }], cueAt: 0.03 },
        // in the dark the jaw shuts, with a short surge along its own heading
        { at: 6.2, dur: 0.1, how: 'strike', set: { surge: 1 } },
        { at: 6.25, dur: 0.09, how: 'snap', set: { gape: 3 }, cue: ['snap', { strength: 1, bulk: 0.9, where: 'jaw' }], cueAt: 0.03 },
        cue(6.36, 'thud', 0.8, 1, 'jaw'),
        { at: 6.34, dur: 0.6, how: 'smooth', set: { surge: 0 } },
        // the ember comes back; it has turned away
        { at: 6.3, dur: 1.15, how: 'smooth', set: { hd: HD.away } },
        { at: 6.45, dur: 0.5, how: 'smooth', set: { lit: 0.55, dark: 0.5 } },
        { at: 6.5, dur: 1.05, how: 'smooth', set: { grow: 0.2, pitch: -6, roll: 8 }, cue: ['wet', { strength: 0.45, bulk: 0.7, where: 'head' }], cueAt: 0.2 },
        { at: 6.55, dur: 1.0, how: 'smooth', set: { glide: 0, fly: 0.3 } },
        { at: 6.7, dur: 0.5, how: 'smooth', set: { gape: 9 } },
        // home, head first, the lure last to dim
        { at: 7.6, dur: 0.95, how: 'smooth', set: { fly: 0, grow: 0, pitch: 0, roll: 0, carry: 0 } },
        { at: 7.5, dur: 0.55, how: 'smooth', set: { hd: HD.in } },
        cue(7.62, 'scrape', 0.45, 0.6),
        { at: 8.1, dur: 0.65, how: 'smooth', set: { hd: 1, ready: 0, gape: AJAR } },
        { at: 8.2, dur: 0.55, how: 'smooth', set: { lit: 0, dark: 0 }, cue: ['tick', { strength: 0.3, bulk: 0.1, where: 'lure' }], cueAt: 0.4 },
      ],
    });
    // D122.23 alt: the clock holds in the dark before the jaw shuts
    const clock = (t) => (D122 ? t : t < DARK ? t : t < DARK + HOLD ? DARK : t - HOLD);

    /* ---- state ---- */
    const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
    const IN = V(), A = V(), G0 = V(0, 0, 2), P = V(), C = V(), Q = Qn(), Qi = Qn(), qa = Qn();
    const LAG = Array.from({ length: NLAG }, () => ({ P: V(), C: V(), q: Qn(), S: S0 }));
    const TP = Array.from({ length: NT + 1 }, () => V()), SP = Array.from({ length: 5 }, () => V()), MP = Array.from({ length: 5 }, () => V());
    const st4 = Array.from({ length: 4 }, () => V()), ac3 = Array.from({ length: 3 }, () => V());
    const B = V(), E = V(), Eh = V(), Ef = V(), nB = V(), mid = V(), v1 = V(), v2 = V(), v3 = V(), rest = V(), dir = V(), upW = V(), fwd = V(), jawTip = V(), c0 = V(), tx = V(), ty = V();
    const pecTip = [V(), V()], tailTip = V();
    const springs = makeSprings(6 + NFIL * 3, { omega: [13, 13, 13, 10, 10, 10, ...Array(NFIL * 3).fill(9)] });
    const goal = new Float64Array(6 + NFIL * 3);
    const stalkAt = SH.plant(...SH.AT.stalk), maleAt = SH.plant(...SH.AT.male);
    const pecAt = [-1, 1].map((sd) => side(SH.AT.pectoral, sd));
    const FIL = [[0.03, -0.11, 0.02], [-0.035, -0.09, -0.01], [0.004, -0.13, -0.03]];
    let woke = null, lastWake = null, now = 0, prevT = -1, S = S0, Sl = S0, gapeNow = AJAR * DEG, SF = SBIG, GL = 1, RISE = 0.2, wlNow = 0, aimX = 0, aimY = 0, actNow = 0;
    const said = [];
    const where = { head: C, lure: E, jaw: jawTip };
    function say(name, o) {
      while (said.length && (said[0] > now || now - said[0] >= 1)) said.shift();
      if (said.length >= 7) return;
      said.push(now);
      kit.cue(name, { strength: o.strength, bulk: o.bulk, p: where[o.where] || C });
    }
    const wave = (t, per, ph) => Math.sin(TAU * (t / per + ph));
    const flick = (t, per, off) => { const a = (((t - off) % per) + per) % per; return a < 0.14 ? sstep(0, 0.14, a) : a < 0.59 ? 1 - sstep(0.14, 0.59, a) : 0; };

    /** Where the body is, how it is turned and how large, at script time ct. `main`: this frame's own pose
     *  (kept off the room's walls and the boards); everything that trails asks for earlier ones. */
    function pose(ct, tt, live, o, main, press) {
      const tc = Math.max(0, ct), g = (ch) => script.get(ch, tc) * live;
      const hd = script.get('hd', tc), rdy = g('ready'), fly = g('fly'), gl = g('glide');
      let yaw = YAW0 - TAU * (hd > 0.5 ? hd - 1 : hd) * live;
      IN.set(lerp(HOME[0], 0.06, rdy), lerp(HOME[1], 0, rdy), lerp(HOME[2], -0.52, rdy));
      stage.route(fly, IN, G0, o.C);
      o.C.x -= GL * gl; o.C.y += RISE * gl;
      const out = sstep(0.3, 1.1, o.C.z) * live, idle = actNow * (0.35 + 0.65 * out);
      // no larger than the door lets it be until every part of it is in front of the face
      const cap = (o.C.z - 0.1) / (0.5 * Math.abs(Math.cos(yaw)) + 0.27);
      o.S = Math.max(S0, Math.min(lerp(S0, SF, g('grow')), cap));
      yaw += 0.035 * idle * wave(tt, 3.7, 0.25) + 0.2 * wlNow * clamp(aimX - o.C.x, -1, 1);
      o.C.x += 0.014 * o.S * idle * wave(tt, 4.3, 0.1); o.C.y += 0.02 * o.S * idle * wave(tt, 2.9, 0.4) + 0.02 * wlNow;
      o.C.x += Math.sin(yaw) * 0.1 * o.S * g('surge'); o.C.z += Math.cos(yaw) * 0.1 * o.S * g('surge');
      if (main && o.C.z < 0.45) kit.keepOut(o.C, 0.2 * o.S, press);
      const pitch = -(g('pitch') + 2.2 * idle * wave(tt, 2.9, 0.15) + 5 * wlNow * clamp(aimY * 3, -1, 1)) * DEG;
      o.q.setFromAxisAngle(Y, yaw).multiply(qa.setFromAxisAngle(X, pitch)).multiply(qa.setFromAxisAngle(Z, g('roll') * DEG));
      o.P.set(C0[0], C0[1], C0[2]).multiplyScalar(-o.S).applyQuaternion(o.q).add(o.C);
      return o;
    }
    /** A point of the body's own frame (b, in its units), as the body was `k` steps back. */
    // (about the body's middle as it was, at the size it is now: its size changing does not shear what trails)
    const C0v = V(...C0);
    const lagged = (k, b, out) => { const L = LAG[Math.min(NLAG - 1, k)]; return out.copy(b).sub(C0v).multiplyScalar(S).applyQuaternion(L.q).add(L.C); };
    /** The next point of a chain: `len` from `prev` towards `target`. */
    const link = (prev, target, len, out) => { v3.subVectors(target, prev); const l = v3.length(); return l > 1e-7 ? out.copy(prev).addScaledVector(v3, len / l) : out.copy(prev).addScaledVector(Y, -len); };
    /** Out of the fish: a point is taken to the body's frame and pushed clear, by `m` of its units, of the
     *  loft itself (the same test tools/d23-self.mjs makes) and, with `mouth`, of the hull that holds the
     *  jaw through its whole swing and every tooth. */
    const MOUTH = SH.MOUTH;
    function offBody(p, m = 0.006, mouth = false) {
      v3.copy(p).sub(P).divideScalar(S).applyQuaternion(Qi);
      let moved = false;
      if (mouth) {
        const ex = (v3.x - MOUTH[0]) / (MOUTH[3] + m), ey = (v3.y - MOUTH[1]) / (MOUTH[4] + m), ez = (v3.z - MOUTH[2]) / (MOUTH[5] + m), d = Math.hypot(ex, ey, ez);
        if (d < 1) {
          if (d > 1e-6) v3.set(MOUTH[0] + (ex / d) * (MOUTH[3] + m), MOUTH[1] + (ey / d) * (MOUTH[4] + m), MOUTH[2] + (ez / d) * (MOUTH[5] + m)); else v3.z = MOUTH[2] + MOUTH[5] + m;
          moved = true;
        }
      }
      if (v3.z < SH.Z0 + m && v3.z > SH.Z1 - m && SH.insideBody(v3.x, v3.y, v3.z, m)) {
        const zc = clamp(v3.z, SH.Z1, -0.02), yc = (SH.top(zc) + SH.bottom(zc)) / 2;
        let dx = v3.x, dy = v3.y - yc, dz = v3.z - zc; const l = Math.hypot(dx, dy, dz);
        if (l < 1e-5) { dx = 0; dy = 1; dz = 0; } else { dx /= l; dy /= l; dz /= l; }
        for (let i = 0; i < 60 && SH.insideBody(v3.x, v3.y, v3.z, m); i++) { v3.x += dx * 0.004; v3.y += dy * 0.004; v3.z += dz * 0.004; }
        moved = true;
      }
      if (moved) p.copy(v3).multiplyScalar(S).applyQuaternion(Q).add(P);
      return v3.z;
    }
    /** Out of the tail stalk, which is flattened from side to side: an ellipse about its line. */
    function offTail(p) {
      for (let k = 0; k < 3 * NT; k++) {                               // three times along it: a push off one length can land in the next
        const a = TP[k % NT], b = TP[k % NT + 1];
        v2.subVectors(b, a); const l2 = v2.lengthSq(); if (l2 < 1e-10) continue;
        const uu = clamp(v3.subVectors(p, a).dot(v2) / l2, 0, 1);
        if ((k % NT === 0 && uu <= 0) || (k % NT === NT - 1 && uu >= 1)) continue;        // past either end of it
        v3.copy(a).addScaledVector(v2, uu).sub(p).negate();          // from the tail's line to the point
        const f = (k % NT + uu) / NT, R = lerp(0.044, 0.026, f) * S * 1.25, ax = R * (0.62 - 0.2 * f);
        tx.copy(sideW).addScaledVector(v2, -sideW.dot(v2) / l2);        // the rod's own section: its flat side made square to the chord
        if (tx.lengthSq() < 1e-8) continue;
        tx.normalize(); ty.crossVectors(v2, tx).normalize();
        const dx = v3.dot(tx), dy = v3.dot(ty), e = Math.hypot(dx / ax, dy / R);
        if (e >= 1 || v3.lengthSq() > R * R) continue;
        if (e < 1e-3) p.addScaledVector(ty, R); else p.addScaledVector(tx, dx * (1 / e - 1)).addScaledVector(ty, dy * (1 / e - 1));
      }
    }
    let Sr = S0;
    const rayR = (uu) => Sr * (uu > 0.96 ? 0.0004 : uu > 0.86 ? 0.0068 : 0.0042 - 0.0021 * uu);
    const filR = (uu) => Sr * (0.0042 - 0.0034 * uu);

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
        if (fs && (t < prevT || prevT < 0)) { thisReplay = t; springOffset = attention ? springs.clock - t : 0; }
        const tt = attention ? lerp(t, attention.t + (woke ? 0 : t - thisReplay), woke ? 1 : fs) : t;
        const act = Math.max(live, wl);                    // how much it moves of its own accord
        const presenting = s.phase === 'present' && !woke && fs === 0;
        now = t;
        if (t < prevT) prevT = -1;
        const g = (ch, late = 0) => script.get(ch, Math.max(0, ct - late)) * live;
        stage.view();
        wlNow = wl; actNow = act; aimX = attention ? attention.p.x : 0; aimY = attention ? attention.p.y : 0;

        // ---- where it passes and how large (D231): a line across the calendar up and to the left of its door
        {
          const k = SBIG / 3.4;
          A.set(-0.5 * k, 0.95 * k, 0.36 * SBIG + 0.12);
          let Sm = Math.min(SBIG, stage.maxScale(A, RB));
          stage.safe(A, RB * Sm, A);
          Sm = Math.min(SBIG, stage.maxScale(A, RB));
          GL = 0.42 * Sm;
          v1.copy(A); v1.x += GL / 2; v2.copy(A); v2.x -= GL / 2;
          SF = Math.max(S0, Sm * Math.min(stage.fitView(v1, RB * Sm), stage.fitView(v2, RB * Sm)));
          GL = 0.42 * SF; RISE = 0.1 * SF;
          G0.set(A.x + GL / 2, A.y, 0.36 * SF + 0.12);
        }

        // ---- the body, now and as it was: everything behind it trails through these
        for (let k = 0; k < NLAG; k++) pose(ct - TAUL * k, tt - TAUL * k, live, LAG[k], k === 0, presenting ? 0.6 : 0);
        P.copy(LAG[0].P); C.copy(LAG[0].C); Q.copy(LAG[0].q); Qi.copy(Q).invert(); S = LAG[0].S;
        const out = sstep(0.3, 1.1, C.z) * live;
        body.position.copy(P); body.quaternion.copy(Q); body.scale.setScalar(S);
        sideW.set(1, 0, 0).applyQuaternion(Q); upW.set(0, 1, 0).applyQuaternion(Q); fwd.set(0, 0, 1).applyQuaternion(Q);

        // ---- the jaw, the throat's skin sliding inside it, the teeth
        const gp = AJAR + (script.get('gape', Math.max(0, ct)) - AJAR) * live + 9 * wl + 1.3 * act * wave(tt, 2.6, 0.2) + 2.5 * act * flick(tt, 3.3, 1.7) * (1 - out);
        gapeNow = clamp(gp, 3, 72) * DEG;
        jaw.quaternion.setFromAxisAngle(X, gapeNow);
        gul1.quaternion.setFromAxisAngle(X, gapeNow * SH.SHELLS.gular1.share);
        gul2.quaternion.setFromAxisAngle(X, gapeNow * SH.SHELLS.gular2.share);
        const lf = SH.lowerFold(gapeNow);
        // the teeth lie back, and stand in a ripple from the corners of the mouth to the front
        for (const T of toothBones) {
          const b = g('fold', 0.24 * (1 - T.xi));
          T.f = T.lower ? 0.5 * b * lf : 0.6 * b;
          T.b.quaternion.copy(T.q).multiply(qa.setFromAxisAngle(X, T.f));
        }
        v1.set(0, SH.LJ * Math.sin(SH.ELEV - gapeNow), SH.LJ * Math.cos(SH.ELEV - gapeNow));
        lagged(0, v1, jawTip);

        // ---- the tail stalk and its fin: each point is where the body carried it a little earlier, and it sculls
        const swim = act * (0.5 + 0.5 * out), segT = 0.045 * S;
        for (let i = 0; i <= NT; i++) {
          const f = i / NT;
          rest.set(0.036 * swim * Math.pow(f, 1.3) * Math.sin(TAU * 0.8 * tt - 1.1 * i), 0.105, -0.44 - 0.045 * i);
          lagged(i >> 1, rest, v1);                            // a stiff stalk: its end is a tenth of a second behind
          if (i < 2) TP[i].copy(v1); else link(TP[i - 1], v1, segT, TP[i]);
        }
        tail.set(TP, { girth: () => S, across: (uu) => 0.62 - 0.2 * uu });
        st4[0].copy(TP[NT]);
        for (let k = 1; k <= 3; k++) {
          rest.set(0.036 * swim * Math.sin(TAU * 0.8 * tt - 1.1 * (NT + k)) * (1 + 0.5 * k) + 0.03 * act * flick(tt, 2.9, 0.7) * k, 0.105, -0.665 - (caudal.length / 3) * k);
          lagged(2 + k, rest, v1);
          link(st4[k - 1], v1, (caudal.length / 3) * S, st4[k]);
          ac3[k - 1].copy(upW);
        }
        caudal.set(st4, ac3, () => S); tailTip.copy(st4[3]);
        // the breast fins scull, out of step
        pecs.forEach((bl, i) => {
          const sd = i ? 1 : -1, at = pecAt[i];
          rest.set(at.p[0], at.p[1], at.p[2]); lagged(0, rest, st4[0]);
          for (let k = 1; k <= 2; k++) {
            const sweep = 0.75 + (0.25 + 0.3 * swim) * Math.sin(TAU * 0.7 * tt + (i ? 2.1 : 0) - 0.6 * k) * act - 0.4 * act * flick(tt, 2.3, i ? 1.1 : 0.2);
            dir.set(sd * Math.cos(sweep), -0.25, -Math.sin(sweep)).normalize().applyQuaternion(Q);
            st4[k].copy(st4[k - 1]).addScaledVector(dir, (bl.length / 2) * S);
            ac3[k - 1].copy(upW).addScaledVector(fwd, 0.4);
          }
          bl.set(st4, ac3, () => S); pecTip[i].copy(st4[2]);
        });
        // the male: fused by his mouth to her belly, trailing, his tail flicking now and then
        for (let k = 0; k < 5; k++) {
          rest.set(maleAt.p[0] + 0.004 * k * act * Math.sin(TAU * 2.1 * tt - 0.9 * k) * (0.4 + flick(tt, 2.7, 0.9)), maleAt.p[1] + 0.004 - 0.011 * k, maleAt.p[2] - 0.016 * k);
          lagged(k, rest, v1);
          if (k < 2) MP[k].copy(v1); else { link(MP[k - 1], v1, 0.019 * S, MP[k]); offBody(MP[k], 0.016); }
        }
        male.set(MP, { girth: () => S });

        // ---- the rays: fans that lie back along it in the room and open in front of the calendar
        strands.begin();
        const open = out, near = C.z < RB * S + 1.6 * S;
        Sr = S;
        for (let j = 0; j < NRAY; j++) {
          const r = RAYS[j], pts = RP[j], seg = (r.len / (NROW - 1));
          if (r.kind === 2) { rest.copy(r.root); lagged(r.lag - 1, rest, v1); pts[0].copy(TP[NT]).addScaledVector(upW, (r.root.y - 0.105) * S); rest.copy(r.root); }
          else { rest.copy(r.root); lagged(0, rest, pts[0]); }
          for (let k = 1; k < NROW; k++) {
            const uu = k / (NROW - 1);
            const curl = Math.sin(TAU * 0.33 * tt - 2.6 * uu + r.ph) * act;
            dir.set(r.sd * (r.splay * (0.4 + 0.6 * open) * (0.5 + uu) + 0.2 * uu * curl),
              r.up * (1 - 0.5 * uu) * (0.35 + 0.65 * open) + 0.1 * uu * Math.sin(TAU * 0.21 * tt + r.ph * 1.7) * act,
              -(r.back * (0.6 + 0.9 * uu) + 1.6 * (1 - open))).normalize();
            rest.addScaledVector(dir, seg);
            lagged(r.lag + k, rest, v1);
            link(pts[k - 1], v1, seg * S, pts[k]);
            if (offBody(pts[k], 0.007) < -0.36) offTail(pts[k]);
          }
          if (near) {
            v1.copy(pts[0]).add(pts[NROW - 1]).multiplyScalar(0.5);
            if (!kit.clear(v1, 0.5 * r.len * S + 0.02)) {
              // Out in front, a ray whose place is behind the calendar's face lies on the face, and over the
              // opening it dips in only as far as it is from the lip. The kit keeps anything behind the face
              // inside the room, so without this a tip sliding over the face jumped to the room's wall and back.
              const rr = 0.016 * S, lift = sstep(0, 0.3, pts[0].z);
              if (lift > 0) for (let k = 1; k < NROW; k++) {
                const q = pts[k], fl = rr - Math.max(0, Math.min(W2 - Math.abs(q.x), H2 - Math.abs(q.y)));
                if (q.z < fl) q.z += (fl - q.z) * lift;
              }
              kit.keepOutChain(pts, rr, NROW, { from: 1, passes: 3, press: presenting && j % 6 === 0 ? 0.25 : 0 });
            }
          }
          strands.set(j, pts, rayR);
        }

        // ---- the stalk and the lure
        v1.set(stalkAt.p[0], stalkAt.p[1], stalkAt.p[2]); lagged(0, v1, B);
        nB.set(0, 0.75, 0.66).applyQuaternion(Q);
        const reach = g('reach'), carry = g('carry'), jig = g('jig');
        // at home: hung in front of the mouth, low at rest, lifted clear when it is carried out
        v1.set(0, lerp(0.15, 0.2, carry), lerp(0.36, 0.4, carry)); lagged(0, v1, Eh);
        Eh.y += 0.014 * S * act * wave(tt, 1.6, 0.2); Eh.x += 0.01 * S * act * wave(tt, 2.2, 0.6);
        // out on its own, in front of the door
        // (up and over the boards of the door beside its own, where its light has something to fall on)
        Ef.set(-0.62, 0.66, 0.5);
        Ef.x += 0.06 * wave(tt, 1.9, 0.1) + 0.03 * jig; Ef.y += 0.07 * wave(tt, 1.25, 0.4) + 0.15 * jig; Ef.z += 0.03 * wave(tt, 2.3, 0.7) + 0.04 * jig;
        if (wl > 0) {                                      // woken: the lure lifts towards the pointer
          v2.set(clamp(attention.p.x, -0.25, 0.38), clamp(attention.p.y, -0.3, 0.34), -0.2);
          v2.x += 0.02 * wave(tt, 1.9, 0.1); v2.y += 0.03 * wave(tt, 1.25, 0.4);
          Eh.lerp(v2, 0.8 * wl);
        }
        mid.copy(B).lerp(Eh, 0.5).addScaledVector(nB, 0.11 * S);
        goal[0] = mid.x; goal[1] = mid.y; goal[2] = mid.z; goal[3] = Eh.x; goal[4] = Eh.y; goal[5] = Eh.z;
        const sx = springs.x;
        // (the filaments' goals hang from where the lure was last; set after E below, used next frame)
        const hold = (tq, gg) => { for (let i = 0; i < goal.length; i++) gg[i] = goal[i]; };
        if (still && !woke) springs.rest(0, hold); else springs.advance(still ? woke.t : t + springOffset, hold);
        if (s.settle > 0.5 && !still) { const drain = sstep(0.5, 1, s.settle); for (let k = 0; k < sx.length; k++) sx[k] = lerp(sx[k], goal[k], drain); }
        E.set(sx[3], sx[4], sx[5]).lerp(Ef, reach);
        // D232 alt: a short stalk, so the lure cannot leave the fish
        const maxLen = D232 ? lerp(0.42 * S, 3.2, sstep(0, 0.3, reach)) : 0.42 * S;
        v1.subVectors(E, B); { const l = v1.length(); if (l > maxLen) E.copy(B).addScaledVector(v1, maxLen / l); }
        Sl = lerp(S, Math.max(S, 2.4), sstep(0, 1, reach));
        offBody(E, 0.05 * Sl / S, true);
        if (E.z < 0.3) kit.keepOut(E, 0.05 * Sl, 0);
        const dBE = B.distanceTo(E);
        // paid out, it runs through the middle of the opening and then over the face to the lure
        mid.set(sx[0], sx[1], sx[2]).lerp(v1.set(clamp(lerp(B.x, E.x, 0.4), -0.12, 0.3), clamp(lerp(B.y, E.y, 0.4), -0.2, 0.3), Math.max(0.14, lerp(B.z, E.z, 0.45))), sstep(0, 0.6, reach));
        offBody(mid, 0.016, true);
        SP[0].copy(B).addScaledVector(nB, -0.012 * S);
        SP[1].copy(B).addScaledVector(nB, Math.min(0.07 * S, 0.3 * dBE));
        SP[2].copy(mid);
        v1.subVectors(mid, E).normalize();
        SP[3].copy(E).addScaledVector(Y, 0.06 * Sl).addScaledVector(v1, 0.045 * Sl);
        offBody(SP[3], 0.014, true);
        SP[4].copy(E).addScaledVector(Y, 0.026 * Sl);
        if (SP[2].z < 0.3) kit.keepOut(SP[2], 0.02 * S, 0);
        const SG = lerp(S, Math.max(S, 1.2), sstep(0, 1, reach));
        stalk.set(SP, { girth: () => SG });
        esca.position.copy(E); esca.scale.setScalar(Sl); esca.quaternion.copy(Q);
        Sr = Sl;
        for (let i = 0; i < NFIL; i++) {
          const o = FIL[i], pts = RP[NRAY + i], k0 = 6 + i * 3;
          goal[k0] = E.x + o[0] * Sl; goal[k0 + 1] = E.y + o[1] * Sl; goal[k0 + 2] = E.z + o[2] * Sl;
          v1.set(E.x + o[0] * 0.4 * Sl, E.y - 0.026 * Sl, E.z + o[2] * 0.4 * Sl);
          v2.set(sx[k0], sx[k0 + 1], sx[k0 + 2]);
          if (still && !woke) v2.set(goal[k0], goal[k0 + 1], goal[k0 + 2]);
          v3.subVectors(v2, v1); { const l = v3.length(), m = 0.15 * Sl; if (l > m) v2.copy(v1).addScaledVector(v3, m / l); }
          mid.copy(v1).lerp(v2, 0.5); mid.y -= 0.014 * Sl; mid.x += o[0] * 0.3 * Sl;
          for (let k = 0; k < NROW; k++) {
            const f = k / (NROW - 1), a = (1 - f) * (1 - f), b = 2 * f * (1 - f), c = f * f;
            pts[k].set(a * v1.x + b * mid.x + c * v2.x, a * v1.y + b * mid.y + c * v2.y, a * v1.z + b * mid.z + c * v2.z);
            if (k) offBody(pts[k], 0.008, true);
          }
          strands.set(NRAY + i, pts, filR);
        }
        strands.done();
        rig.update();

        // ---- light: the lure's own, on the fish (the shader) and lent to the calendar (D233)
        const lit = Math.max(0, g('lit')), ember = 0.12 + 0.75 * wl;
        const shimmer = 1 + 0.08 * wave(tt, 0.37, 0) * act + 0.05 * wave(tt, 0.13, 0.3) * act;
        uLit.value = (ember * (1 - live) + lit * live) * shimmer;
        root.localToWorld(uLureW.value.copy(E));
        root.localToWorld(v1.set(0, 0, 0)); root.localToWorld(v2.set(1, 0, 0));
        const unit = v1.distanceTo(v2);
        uLureR.value = 0.3 * Math.max(1, Sl * 0.7) * unit;
        uFace.value = (D233 ? 0.7 : 1.3) * (wl * 0.5 + lit * live) * shimmer;
        uBead.value = 0.22 + 0.5 * g('dark');
        lent.k = D233 ? 3.2 * lit * live * shimmer * (0.6 + 0.4 * out + 0.9 * reach) : 0;
        lent.at.copy(E); lent.distance = lerp(3.2 * Math.max(1, 0.5 * Sl), 2.6, reach);
        root.userData.dim = g('dark');

        // ---- contact: the room it lies in, the door's boards as it passes them
        if (presenting) {
          if (C.z < -0.1 && kit.interior) kit.interior.touch?.(C, 0.5, 0.2 * S);
          if (C.z > -0.45 && C.z < 0.25) { v1.set(-0.3, C.y, Math.min(-0.05, C.z)); kit.touch(v1, 0.55); }
        }

        // ---- sound
        const sounding = !still && !woke && fs < 0.5 && (s.settle || 0) < 1;
        if (sounding && prevT >= 0) script.cues(clock(prevT), ct, say);
        if (!still && !woke) prevT = t;
        probe = { ct, S, SF, c: [C.x, C.y, C.z], e: [E.x, E.y, E.z], gape: gapeNow / DEG, lit: uLit.value, yaw: Math.atan2(fwd.x, fwd.z) / DEG };
      },
      look(s) {
        const aim = follow.update(s.pointer.x, s.pointer.y, s);
        woke = { wake: s.wake, p: { x: aim.yaw, y: aim.pitch }, t: s.t || 0 };
        try { self.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { lastWake = woke; woke = null; }
      },
    };

    /* ---- probes: body, jaw, tail, fins, rays, lure and the male each their own group (#80) ---- */
    let probe = {};
    root.userData.probe = () => probe;
    const pr = (v, r) => [v.x, v.y, v.z, r];
    const bodyAt = (x, y, z, r) => { c0.set(x, y, z); lagged(0, c0, c0); return pr(c0, r * S); };
    root.userData.parts = [
      { name: 'head and body', group: 'body', objects: [skin], probe: () => [bodyAt(0, 0.13, 0.02, 0.16), bodyAt(0, 0.1, -0.2, 0.2), bodyAt(0, 0.13, -0.38, 0.1)] },
      { name: 'jaw', group: 'jaw', objects: [skin], probe: () => [pr(jawTip, 0.03 * S)] },
      { name: 'tail', group: 'tail', objects: [skin], probe: () => [pr(TP[2], 0.03 * S), pr(TP[NT], 0.025 * S), pr(tailTip, 0.01 * S)] },
      { name: 'left fin', group: 'fins', objects: [skin], probe: () => [pr(pecTip[0], 0.01 * S)] },
      { name: 'right fin', group: 'fins', objects: [skin], probe: () => [pr(pecTip[1], 0.01 * S)] },
      { name: 'rays', group: 'rays', objects: [strands.mesh], probe: () => [0, 4, 8, 12, 16, 20, 24, 28, 31, 33, 36, 39].map((j) => pr(RP[j][NROW - 1], 0.007 * S)) },
      { name: 'stalk and lure', group: 'lure', objects: [skin, esca, strands.mesh], probe: () => [...SP.map((v) => pr(v, 0.008 * S)), pr(E, 0.035 * Sl)] },
      { name: 'male', group: 'male', objects: [skin], probe: () => [pr(MP[2], 0.012 * S), pr(MP[4], 0.004 * S)] },
    ];

    // for tools/d23-self.mjs: this frame's points in the body's own frame, to test against the shape
    const toBody = (p, r, kind) => { c0.copy(p).sub(P).divideScalar(S).applyQuaternion(Qi); return [c0.x, c0.y, c0.z, r / S, kind, p.x, p.y, p.z]; };
    root.userData.self = () => {
      const pts = [];
      for (let j = 0; j < NSTR; j++) for (let k = 1; k < NROW; k++) pts.push(toBody(RP[j][k], (j < NRAY ? 0.0042 * S : 0.004 * Sl) * (1 - k / NROW), j < NRAY ? 'ray' : 'filament'));
      for (let k = 2; k < 5; k++) pts.push(toBody(SP[k], 0.006 * S, 'stalk'));
      pts.push(toBody(E, 0.036 * Sl, 'lure'));
      for (let k = 2; k < 5; k++) pts.push(toBody(MP[k], 0.012 * S, 'male'));
      for (const v of pecTip) pts.push(toBody(v, 0.004 * S, 'fin'));
      return { pts, tail: TP.map((v) => toBody(v, 0, 'tail').slice(0, 3)), gape: gapeNow, fold: toothBones.map((T) => T.f || 0), S, SF, c: [C.x, C.y, C.z] };
    };

    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
