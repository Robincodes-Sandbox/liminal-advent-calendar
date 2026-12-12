/* Day 14: the neck (decision D140; the 5 Dec module is behind its alt). Body and staging rebuilt in round 13.
 * Robin, 11 Dec: "build out entities 14-17 to the same high quality as 1-13"; 6 Dec, of the whole calendar:
 * "too many eyeballs" (D141); "take away any of the freezes" (D122.14). Spec: docs/entities/day14.md.
 *
 * A long narrow skull on a long neck that comes up out of the shaft behind the room. The room is a window
 * into the side of the shaft; the neck comes through the back of it low down, climbs the back wall like a
 * swan's folded neck and hangs its head bowed under the top of the opening, its frill folded back along the
 * neck like a cape. When the door opens it lifts, jerks its face square to you, and rises out of the room
 * past the lintel, up and across the face of the calendar (D143) while the neck pays out of the shaft, the
 * thick end late, and the part that is out grows. It hovers, never still, tips its head over on its side in
 * one quick move, and the frill stands open ray by ray with the jaw dropping (D144); it comes down at you
 * slowly, the neck takes its weight in a jolt, a blink runs round its eyes and it jerks at you. It goes
 * home the way it came.
 *
 * What it is made of (the sources are in the spec): a neck of 36 bones, one to a vertebra as in a swan's
 * neck, each carrying its own neural spine and side processes so the column shows under the skin and
 * articulates as the neck bends, thicker where it bends hardest, dark on the back with a pale belly; a skull
 * lofted from profiles with a braincase, a crest, orbits, temporal hollows, nostrils and a hooked snout, a
 * separate lower jaw on a hinge, and each eye in a hollow inside a ring of bone (the scleral ring of a
 * bird's eye); a frill as a frilled lizard's is built, bone rays from behind the skull with a membrane
 * between them, split at the nape and joined under the throat. The one thing wrong: where the left orbit
 * belongs a row of three eyes runs down the snout, and a fifth sits off-centre on the brow.
 *
 * Built on the system: one beat script (entities/beats.js); a rig for the neck (a rod, with the vertebrae as
 * solids on the rod's own bones), a rig for the skull and jaw, strands for the frill's rays, a surface for
 * its membrane, eye.js's instanced eyes. The neck is the last LEN of a path that runs from deep in the
 * shaft, out of the back wall through a declared opening (root.userData.through), up the back wall, out of
 * the mouth and on to the head, so its length never changes. The head, the path's middle points and the
 * back wall's point each ride a spring, stiff at the head and softer towards the root, so the head leads and
 * the thick end comes late (MOTION.md, mass). Each frill ray's tip rides its own spring at its own rate, so
 * the frill answers the head a few frames after it (S15). No light at run time. */

import { positionGeometry, attribute, uv, sin, fract, smoothstep as tslSmooth, mix, color, float } from 'three/tsl';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeEyes } from './eye.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSprings } from '../entities/spring.js';
import { makeStage } from '../entities/stage.js';
import { makeStrands } from '../entities/strands.js';
import { makeSurface } from '../entities/surface.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const PRESENT = 4.8, SETTLE = 1.6;
const NB = 36, NP = NB + 1;       // the neck's bones (one to a vertebra) and joints
const LEN = 8;                    // the neck's length, root (deep in the shaft) to the skull
const SEG = LEN / NB;
const SAMPLES = 300;              // the path is measured at this many points a frame
const HX = 0.1, HY = -0.74;       // where the neck comes through the back wall
const HOLE_R = 0.27;
const SOCK = [0, -0.012, -0.15];   // where the neck meets the skull (the occiput), in the head's frame
const NECK_IN = [0, 0.38, 1];      // the neck's way into the skull, in the head's frame
const HINGE = [0, -0.05, -0.085];  // the jaw's hinge
const GAPE = 0.52;                 // how far the jaw drops (radians)
const RAYS = 12, RAY_ROWS = 6;     // the frill's rays
const FRILL_U = 0.945;             // where on the neck the frill is rooted
const DIP = 0.34;                  // how far the face dips as it comes down (a blend towards straight down)
const ARCH = 0.95;                 // how high the neck arches over the lowered head (was 0.55)
const ROLL = 1.4;                  // how far it tips its head over (radians, about 80 degrees)
const SKULL = { z0: -0.17, z1: 0.4 };

const smoothAt = (u) => 0.052 + 0.066 * Math.pow(1 - u, 0.85);
// each vertebra swells a little at its middle and is waisted at its joints
const radiusAt = (u) => smoothAt(u) * (1 + 0.075 * Math.min(1, Math.max(0, (u - 0.3) / 0.1)) * -Math.cos(TAU * u * NB));

// a curve through [z, value] keys (Catmull-Rom on uneven keys)
function profile(keys) {
  const n = keys.length;
  const m = keys.map((k, i) => { const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (z) => {
    if (z <= keys[0][0]) return keys[0][1];
    if (z >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (z > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], t = (z - keys[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
// the skull's half-width, its height above the jaw line's axis and its depth below it, along its length
const SW = profile([[-0.17, 0.03], [-0.145, 0.07], [-0.07, 0.09], [0.0, 0.104], [0.06, 0.097], [0.13, 0.064], [0.22, 0.045], [0.32, 0.031], [0.385, 0.017], [0.4, 0.005]]);
const ST = profile([[-0.17, 0.028], [-0.145, 0.066], [-0.075, 0.09], [0.02, 0.087], [0.08, 0.074], [0.14, 0.05], [0.24, 0.035], [0.34, 0.025], [0.385, 0.014], [0.4, 0.004]]);
const SB = profile([[-0.17, 0.028], [-0.145, 0.048], [-0.05, 0.05], [0.03, 0.04], [0.12, 0.028], [0.3, 0.02], [0.385, 0.013], [0.4, 0.004]]);
const hookAt = (z) => (z > 0.27 ? -0.04 * ((z - 0.27) / 0.13) ** 2 : 0);   // the snout's tip hooks down
const pw = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);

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
    const D122 = chosen('D122.14'), FEW = chosen('D141'), OUTSIDE = chosen('D142'), ACROSS = chosen('D143') && OUTSIDE, JAW = chosen('D144');
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);
    const rnd = kit.rng(14);
    const smoothstep = (a, b, x) => sm(clamp01((x - a) / (b - a)));

    /* ---- the neck: a rod of one bone to a vertebra, dark on the back, pale on the belly; each vertebra's
     * neural spine and side processes are solids on the rod's own bones, so they turn with their vertebra ---- */
    const rig = makeRig(kit, { radial: 16 });
    const dorsal = V(0, 0, 1), headUp = V(0, 1, 0);
    /* Each vertebra's back. Where the neck runs nearly along the direction its back should face (the bowed
     * head's up, over the top of the resting arch) that direction says nothing about the roll, and a small turn
     * of the head would spin the spines and the frill round the neck: there the back is carried on from the
     * vertebra before, turned only as the neck bends. */
    const refX = Array.from({ length: NB }, () => V(1, 0, 0)), refT = V(), refT0 = V(), refC = V(), refQ = new THREE.Quaternion();
    function backs(N) {
      for (let k = 0; k < NB; k++) {
        refT.subVectors(N[k + 1], N[k]);
        if (refT.lengthSq() < 1e-12) { if (k) refX[k].copy(refX[k - 1]); continue; }
        refT.normalize();
        refC.copy(dorsal).lerp(headUp, smoothstep(0.45, 0.95, (k + 0.5) / NB));
        refC.addScaledVector(refT, -refC.dot(refT));
        const len = refC.length();
        if (k === 0) { if (len > 1e-3) refX[0].copy(refC).divideScalar(len); else { refX[0].set(1, 0, 0); refX[0].addScaledVector(refT, -refT.x).normalize(); } }
        else {
          refQ.setFromUnitVectors(refT0, refT);
          refX[k].copy(refX[k - 1]).applyQuaternion(refQ);
          refX[k].addScaledVector(refT, -refX[k].dot(refT)).normalize();
          if (len > 1e-3) refX[k].lerp(refC.divideScalar(len), smoothstep(0.2, 0.55, len)).addScaledVector(refT, -refX[k].dot(refT)).normalize();
        }
        refT0.copy(refT);
      }
    }
    const rod = rig.rod(NB, {
      radius: radiusAt, rings: 4, cap: 'point', capLen: 0.3,
      // the rod's x is the neck's back: away from the back wall low down, the head's up towards the skull
      toward: (T, u, out) => out.copy(refX[Math.min(NB - 1, Math.floor(u * NB))]),
      under: (u, d) => smoothstep(-0.05, -0.55, d.x),
    });
    {
      // a flat-faced piece from triangles given in true units along the bone; the bone stretches its y by LEN
      const piece = (k, tris, under) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3));
        g.computeVertexNormals();
        const p = g.attributes.position, n = g.attributes.normal;
        for (let i = 0; i < p.count; i++) { p.setY(i, p.getY(i) / LEN); n.setY(i, n.getY(i) / LEN); }
        rig.solid(rod.bones[k], g, { under: () => under });
      };
      const pyramid = (b, apex) => {   // b: four base corners in order, seen from outside
        const t = [];
        for (let i = 0; i < 4; i++) t.push([b[i], b[(i + 1) % 4], apex]);
        return t;
      };
      for (let k = 12; k < NB - 1; k++) {
        const u = (k + 0.5) / NB, r = smoothAt(u);
        const fade = smoothstep(0.3, 0.42, u) * (1 - 0.75 * smoothstep(0.8, 0.95, u));
        const hgt = r * (0.75 + 0.2 * Math.sin(k * 2.4)) * fade, w = 0.3 * r, xb = 0.72 * r;
        // the neural spine: a blade along the back, its point swept towards the tail
        piece(k, pyramid([[xb, 0.1 * SEG, -w], [xb, 0.1 * SEG, w], [xb, 0.97 * SEG, 0.55 * w], [xb, 0.97 * SEG, -0.55 * w]], [xb + 0.3 * r + hgt, 0.16 * SEG, 0]), 1);
        // the side processes, under the skin
        for (const s of [-1, 1]) {
          const zb = 0.74 * r * s, a = [0.1 * r, 0.42 * SEG, (r * 1.08 + 0.3 * r * fade) * s];
          const b = [[-0.34 * r, 0.22 * SEG, zb], [0.42 * r, 0.22 * SEG, zb], [0.42 * r, 0.85 * SEG, zb], [-0.34 * r, 0.85 * SEG, zb]];
          piece(k, pyramid(s > 0 ? b : b.reverse(), a), 0.45);
        }
      }
    }
    const SADDLE = '#1B2523';
    const hide = MAT.make('skin', '#45625A', {
      under: '#CFC3AA', rough: 0.7,
      // a dark saddle across the back every second vertebra, fading out before the belly
      paint: (base) => {
        const band = tslSmooth(0.35, 0.9, sin(positionGeometry.y.mul(Math.PI * NB)).mul(0.5).add(0.5));
        return mix(base, color(SADDLE), band.mul(0.8).mul(float(1).sub(attribute('under', 'float'))));
      },
    });
    const skin = rig.build(hide);
    root.add(skin);

    /* ---- the skull: a loft along its length from the profiles above, hollowed and darkened at the orbits,
     * the temporal openings and the nostrils; the lower jaw is a second loft on its own hinged bone ---- */
    const st2 = V();
    // the skull's surface without its hollows, at angle th round it (0 the top, towards +x) and z along it
    function shell(th, z, out) {
      const s = Math.sin(th), c = Math.cos(th);
      const w = SW(z), x = w * pw(s, 0.62);
      let y = c >= 0 ? ST(z) * Math.pow(c, 0.52) : -SB(z) * Math.pow(-c, 0.5);
      // the crest down the back of the roof, running into a ridge along the snout
      const mid = Math.exp(-((x / (0.3 * w + 0.004)) ** 2));
      if (c > 0) y += mid * (0.024 * Math.exp(-(((z + 0.08) / 0.07) ** 2)) + 0.005 * smoothstep(0.1, 0.2, z) * (1 - smoothstep(0.33, 0.39, z)));
      // the cheek bar under the orbit and the brow over it stand out; the snout is waisted between them
      const ta = th % TAU > Math.PI ? TAU - (th % TAU) : th % TAU;
      const cheek = Math.exp(-(((ta - 1.95) / 0.3) ** 2) - (((z - 0.03) / 0.1) ** 2));
      const brow = Math.exp(-(((ta - 0.85) / 0.22) ** 2) - (((z - 0.045) / 0.06) ** 2));
      return out.set(x * (1 + 0.13 * cheek + 0.1 * brow), y + 0.012 * brow + hookAt(z), z);
    }
    const shellNormal = (th, z, out) => {
      const a = shell(th - 0.02, z, V()), b = shell(th + 0.02, z, V()), c = shell(th, z - 0.004, V()), d = shell(th, z + 0.004, V());
      return out.crossVectors(d.sub(c), b.sub(a)).normalize();
    };
    // hollows: the eye sockets (set below), then the temporal openings and the nostrils
    const hollows = [];
    const hollow = (th, z, R, depth, rim) => {
      const c = shell(th, z, V()), n = shellNormal(th, z, V());
      if (n.dot(st2.set(c.x, c.y, 0)) < 0) n.negate();
      const h = { c, n, R, depth, rim };
      hollows.push(h);
      return h;
    };

    /* ---- the eyes: five on the skull (D141), or thirteen and six down the neck ---- */
    const deg = Math.PI / 180;
    const eyeSpec = [];   // [angle round the skull, z along it, radius]
    if (FEW) {
      // the right orbit where it belongs; on the left a row of three down the snout; one off-centre on the brow
      eyeSpec.push([-76 * deg, 0.04, 0.046], [78 * deg, 0.042, 0.05], [-68 * deg, 0.128, 0.033], [-60 * deg, 0.196, 0.024], [20 * deg, -0.04, 0.027]);
    } else {
      eyeSpec.push([-74 * deg, 0.05, 0.034]);
      let tries = 0;
      while (eyeSpec.length < 13 && tries++ < 4000) {
        const th = rnd.range(-2, 2), z = rnd.range(-0.1, 0.2), r = rnd.range(0.015, 0.028) * (z > 0.12 ? 0.75 : 1);
        const p = shell(th, z, V());
        if (eyeSpec.every(([a, b, rr]) => shell(a, b, st2).distanceTo(p) > (r + rr) * 1.5)) eyeSpec.push([th, z, r]);
      }
    }
    const NECK_EYES = FEW ? [] : [0.76, 0.8, 0.84, 0.87, 0.9, 0.93].map((u, i) => ({ u, side: i % 2 ? 1 : -1, r: 0.019 + 0.004 * (i % 3) }));
    const NE = eyeSpec.length + NECK_EYES.length;
    const eyes = makeEyes(kit, NE, { pupil: 'slit', seed: 14, palette: { skin: '#8F8672' } });
    // each skull eye's socket in the head's frame: a hollow in the skull with the eye sunk in it
    const socket = eyeSpec.map(([th, z, r]) => {
      const h = hollow(th, z, r * 1.28, r * 0.62, r * 0.2);
      const p = h.c.clone().addScaledVector(h.n, -0.55 * r);
      const x = V(0, 1, 0).cross(h.n).normalize(), y = V().crossVectors(h.n, x);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, h.n));
      return { p, q, r, n: h.n, c: h.c };
    });
    const eyeHollows = hollows.length;
    for (const s of [-1, 1]) { hollow(s * 72 * deg, -0.095, 0.03, 0.018, 0.004); hollow(s * 50 * deg, 0.3, 0.011, 0.005, 0.001); }
    if (FEW) hollow(56 * deg, 0.155, 0.024, 0.012, 0.003);   // the opening in front of the right orbit, where the left side has eyes

    function loft(NZ, NT, z0, z1, fn) {
      const pos = [], idx = [], p = V();
      for (let i = 0; i <= NZ; i++) {
        const z = lerp(z0, z1, i / NZ);
        for (let j = 0; j < NT; j++) { fn((j / NT) * TAU, z, p); pos.push(p.x, p.y, p.z); }
      }
      for (const i of [0, NZ]) {   // the two ends close on a point at their middle
        let x = 0, y = 0; for (let j = 0; j < NT; j++) { x += pos[(i * NT + j) * 3]; y += pos[(i * NT + j) * 3 + 1]; }
        pos.push(x / NT, y / NT, lerp(z0, z1, i / NZ) + (i ? 0.004 : -0.004));
      }
      const e0 = (NZ + 1) * NT, e1 = e0 + 1;
      for (let i = 0; i < NZ; i++) for (let j = 0; j < NT; j++) {
        const a = i * NT + j, b = i * NT + ((j + 1) % NT), c = a + NT, d = b + NT;
        idx.push(a, c, b, b, c, d);
      }
      for (let j = 0; j < NT; j++) { idx.push(e0, j, (j + 1) % NT); idx.push(e1, NZ * NT + ((j + 1) % NT), NZ * NT + j); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      return toCreasedNormals(g, 0.7);
    }
    const dv = V();
    const skullAt = (th, z, out) => {
      shell(th, z, out);
      for (const h of hollows) {
        const dist = dv.subVectors(out, h.c).length();
        if (dist > h.R * 2.2) continue;
        const inn = 1 - smoothstep(0.55 * h.R, 1.05 * h.R, dist);
        const rim = Math.exp(-(((dist - 1.18 * h.R) / (0.3 * h.R)) ** 2));
        out.addScaledVector(h.n, -h.depth * inn + h.rim * rim);
      }
      return out;
    };
    // how dark a point of the skull is: inside a hollow, or on the roof of the mouth
    const darkAt = (p, n) => {
      let k = 0;
      for (const h of hollows) {
        const dist = dv.subVectors(p, h.c).addScaledVector(h.n, h.depth * 0.6).length();
        k = Math.max(k, 1 - smoothstep(0.62 * h.R, 0.98 * h.R, dist));
      }
      if (n.y < -0.75 && p.z > -0.07 && p.z < 0.37 && Math.abs(p.x) < SW(p.z) * 0.8) k = 1;
      return k;
    };
    const rigH = makeRig(kit);
    const headBone = rigH.bone('head', null, [0, 0, 0]);
    const jawBone = rigH.bone('jaw', headBone, HINGE);
    rigH.solid(headBone, loft(76, 56, SKULL.z0, SKULL.z1, skullAt), { under: darkAt });
    // the ring of bone round each eye, standing a little proud of its socket
    socket.forEach((so, i) => {
      const ring = new THREE.TorusGeometry(so.r * 1.1, so.r * (i < eyeHollows ? 0.2 : 0.2), 6, 22);
      ring.applyQuaternion(so.q); ring.translate(so.c.x - so.n.x * so.r * 0.12, so.c.y - so.n.y * so.r * 0.12, so.c.z - so.n.z * so.r * 0.12);
      rigH.solid(headBone, ring, { under: () => 0.12 });
    });
    {
      // the lower jaw: flat on top where it shuts against the roof of the mouth, a keel beneath, deepest at
      // the angle behind the hinge, its tip turned up under the hook
      const JD = profile([[-0.12, 0.012], [-0.09, 0.04], [-0.03, 0.046], [0.06, 0.028], [0.2, 0.02], [0.33, 0.013], [0.362, 0.004]]);
      const jaw = loft(40, 28, -0.12, 0.362, (th, z, out) => {
        const s = Math.sin(th), c = Math.cos(th);
        const w = SW(Math.min(z, 0.34)) * (z > 0.34 ? 1 - 0.7 * (z - 0.34) / 0.022 : 1) * 0.9 * (z < -0.06 ? 0.8 + 0.2 * (z + 0.12) / 0.06 : 1);
        const top = -SB(z) + hookAt(z) * 0.55 - 0.004;
        const y = c >= 0 ? top + 0.004 * Math.pow(c, 0.3) : top - JD(z) * Math.pow(-c, 0.8);
        return out.set(w * pw(s, c >= 0 ? 0.5 : 0.9) - HINGE[0], y - HINGE[1], z - HINGE[2]);
      });
      rigH.solid(jawBone, jaw, { under: (p, n) => (n.y > 0.7 ? 1 : 0) });
    }
    const bone = MAT.make('bone', '#E4DAC4', { under: '#2A1216', rough: 0.58 });
    const skinH = rigH.build(bone);
    root.add(skinH);
    root.add(eyes.group);

    /* ---- the frill: bone rays rooted in a ring behind the skull, a membrane between them; split at the
     * nape, joined under the throat. Folded, the rays lie back along the neck; open, they stand out from it ---- */
    const rayMat = MAT.make('bone', '#D8CDB4', { rough: 0.6 });
    const strands = makeStrands(kit, rayMat, { count: RAYS, rows: RAY_ROWS, radial: 5 });
    root.add(strands.mesh);
    const SUB = 4, MROWS = 7;
    const webMat = MAT.make('petal', '#B5432F', {
      rough: 0.78,
      // dark at the root and along each ray, banded across, a pale edge
      paint: (base) => {
        const p = uv(), f = fract(p.x.mul(RAYS - 1)), ray = tslSmooth(0.16, 0.0, f.min(float(1).sub(f)));
        const band = tslSmooth(0.55, 0.95, sin(p.y.mul(TAU * 3.5).add(1.2)).mul(0.5).add(0.5));
        let c = mix(color('#3A1418'), base, tslSmooth(0.02, 0.45, p.y));
        c = mix(c, color('#5E1D1E'), band.mul(0.55));
        c = mix(c, color('#D9963A'), tslSmooth(0.86, 1.0, p.y).mul(0.75));
        return mix(c, color('#3A1418'), ray.mul(0.55));
      },
    });
    const web = makeSurface(kit, webMat, { cols: (RAYS - 1) * SUB, rows: MROWS });
    root.add(web.mesh);
    const rayPhi = Array.from({ length: RAYS }, (_, k) => lerp(30, 330, k / (RAYS - 1)) * deg);
    const rayLen = rayPhi.map((phi, k) => 0.43 - 0.1 * (0.5 - 0.5 * Math.cos(phi)) ** 2 + 0.025 * Math.sin(k * 2.2));
    // the order they open in: from the nape round to the throat, the two sides a little apart
    const rayLate = rayPhi.map((phi, k) => (1 - Math.abs(Math.cos(phi / 2))) * 0.8 + (k % 2) * 0.12 + (phi > Math.PI ? 0.1 : 0));

/* ---- the script: every move and every cue ---- */
    const quick = D122 ? 'lunge' : 'cut';
    const script = makeBeats({
      init: { lift: 0, face: 0, out: 0, hov: 0, roll: 0, down: 0, jolt: 0, sway: 0, jab: 0, open: 0, blink: 0, flare: 0, yaw: 0, neyes: 0, jaw: 0 },
      beats: [
        // jo: the open eye rolls to you and the head comes up off its bow, slowly
        { at: 0, dur: 0.34, how: 'smooth', set: { lift: 0.5 } },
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
        { at: 2.37, dur: 0.16, how: 'lunge', set: { jaw: 1 } },
        { at: 2.35, dur: 0.4, how: 'smooth', set: { hov: 0 } },
        { at: 2.36, dur: 0.18, how: 'smooth', set: { neyes: 1 } },
        // kyu: down at you, slowly; the neck takes its weight in a jolt
        { at: 2.42, dur: 1.5, how: 'smooth', set: { down: 1 }, cue: ['creak', { strength: 0.35, bulk: 0.5, minor: true }], cueAt: 0.3 },
        { at: 3.05, dur: 0.08, how: 'lunge', set: { jolt: 1 }, cue: ['thud', { strength: 0.6, bulk: 0.7 }], cueAt: 0 },
        { at: 3.13, dur: 0.45, how: 'smooth', set: { jolt: 0 } },
        { at: 3.35, dur: 0.9, how: 'smooth', set: { sway: 1 } },
        // off its side as it comes down, so the skull faces you (Robin, 12 Dec: it sat on its side throughout),
        // and cocked a little the other way on the jerk
        { at: 2.7, dur: 1.0, how: 'smooth', set: { roll: 0.24 } },
        { at: 4.4, dur: 0.09, how: 'lunge', set: { roll: -0.2 } },
        // the jaw closes to a slit and the frill sinks a little as it hangs there
        { at: 3.0, dur: 1.1, how: 'smooth', set: { jaw: 0.22 } },
        { at: 3.2, dur: 0.9, how: 'smooth', set: { flare: 0.72 } },
        // the blink round the eyes, and the jerk at you
        { at: 4.2, dur: 0.07, how: 'lunge', set: { blink: 1 }, cue: ['wet', { strength: 0.4, bulk: 0.2, minor: true }], cueAt: 0 },
        { at: 4.27, dur: 0.16, how: 'smooth', set: { blink: 0 } },
        { at: 4.4, dur: 0.08, how: 'lunge', set: { jab: 1 }, cue: ['snap', { strength: 0.6, bulk: 0.45 }], cueAt: 0 },
        { at: 4.48, dur: 0.3, how: 'smooth', set: { jab: 0.35 } },
        // the jaw snaps wide on the jerk, and the frill a few frames after it
        { at: 4.41, dur: 0.07, how: 'lunge', set: { jaw: 1 } },
        { at: 4.47, dur: 0.12, how: 'lunge', set: { flare: 1 } },
        { at: 4.5, dur: 0.3, how: 'smooth', set: { jaw: 0.6 } },
      ],
    });
    const clock = D122 ? (t) => t : M.freeze(script.holds.map(([at, f]) => [at, f, 0]));
    const PFc = clock(PRESENT);
    // how live the performance is at clock time tt: 1 while it plays, easing to 0 over the settle, so every
    // channel goes back the way it came (the route out reversed) and lands on the static pose
    const liveAt = (tt) => (tt <= PFc ? 1 : 1 - sm(clamp01((tt - PFc) / SETTLE)));
    const g = (ch, tt) => script.get(ch, tt) * liveAt(tt);

    /* ---- where things are ---- */
    const REST_FWD = 0.12;
    const IN = V(0.02, 0.62, -0.46);                // the bowed head's centre at rest
    const BOW = V(0, -0.88, 0.47).normalize();      // its face, bowed
    // D143: up and to the right over the face of the calendar, then down in front of the doors beside its own
    const TOP = ACROSS ? V(1.6, 2.0, 1.5) : V(0.12, OUTSIDE ? 1.55 : 0.72, OUTSIDE ? 0.72 : 0.32);
    const LOW = ACROSS ? V(2.7, 0.55, 2.9) : V(0.04, OUTSIDE ? 0.78 : 0.5, OUTSIDE ? 1.22 : 0.36);
    const RH = ACROSS ? 0.42 : 0.3;                   // the head and its open frill, at its own size
    const LINTEL = V(0.06, h2 - 0.04, 0.03);
    const As = V(0.0, 0.28, -D + 0.17), Ao = V(-0.03, 0.18, -D + 0.42);
    const Bs = V(0.0, 0.66, -D + 0.26), Fs = V(0.0, 0.74, -0.72);
    const P0 = V(HX, HY, -D - 8.2), P1 = V(HX, HY, -D - 0.25), P2 = V(HX, HY + 0.03, -D + 0.15), P3 = V(HX - 0.03, HY + 0.32, -D + 0.17);
    const OT = V(), OL = V(), toCam = V(), tmp = V(), tmp2 = V(), look = V(), ptrAim = V();
    // out in front it grows (the head and the upper neck), as large as the stage allows (D142)
    const GROW = ACROSS ? 3.6 : OUTSIDE ? 2.4 : 1.3;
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
      // while the boards fold in (the first 0.2 s) it hangs back out of their way; after that, and at rest
      // (tt -1), it is that much nearer the opening, where the folded frill has room behind it off the back wall
      const fwd = REST_FWD * (tt < -0.5 ? 1 : smoothstep(0.2, 0.45, tt)) * (1 - sm(o));
      goalP.z += fwd;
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
      // coming down it dips its head, so the neck shows arching over behind it and not hidden by the skull
      if (dn) goalF.lerp(tmp.set(0, -1, 0.1), DIP * sm(dn) * f).normalize();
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
      goalC.z += fwd * 1.15 * (1 - smoothstep(0.05, 0.35, o));
      tmp2.addVectors(goalB, goalP).multiplyScalar(0.5); tmp2.y += ACROSS ? ARCH : 0.32;
      goalC.lerp(tmp2, sm(dn));
    }
    const head = makeSprings(15, { omega: [15, 15, 15, 20, 20, 20, 5, 5, 5, 7, 7, 7, 10, 10, 10] });
    const headGoalFn = (tt, out) => {
      headGoal(tt, null);
      const src = [goalP, goalF, goalA, goalB, goalC];
      for (let i = 0; i < 5; i++) { out[3 * i] = src[i].x; out[3 * i + 1] = src[i].y; out[3 * i + 2] = src[i].z; }
    };


    // the frill's ray tips, each on its own spring (in the world: the tip's goal is a point, so it trails)
    const frillOmega = [];
    for (let k = 0; k < RAYS; k++) { const w = [11, 8.5, 13, 9.5, 12, 8, 14, 10, 12.5, 9, 13.5, 10.5][k]; frillOmega.push(w, w, w); }
    const rays = makeSprings(RAYS * 3, { omega: frillOmega });
    const rayGoal = new Float64Array(RAYS * 3);
    let flareNow = 0;

    /* ---- the path and the neck ---- */
    const curve = new THREE.CatmullRomCurve3([P0, P1, P2, P3, V(), V(), V(), V(), V()], false, 'centripetal');
    const CP = curve.points;
    const S = Array.from({ length: SAMPLES + 1 }, () => V()), cum = new Float64Array(SAMPLES + 1);
    const N = Array.from({ length: NP }, () => V()), before = Array.from({ length: NP }, () => V());
    // the neck keeps out by its radius and a margin (the skin between the joints bows a little), more where the
    // folded frill lies along it
    const rad = (i) => { const u = i / NB; return radiusAt(u) * 1.16 + 0.03; };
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
    const hx = V(), hy = V(), hz = V(), sockW = V(), inW = V(), v1 = V(), v2 = V(), v3 = V(), gazeAt = V(), camW = V();
    const st = { P: V(), F: V(), A: V(), B: V(), C: V() };   // the static (or woken) pose's points
    const live = { P: V(), F: V(), A: V(), B: V(), C: V() };
    const fin = Array.from({ length: RAYS }, () => ({ base: V(), tip: V(), e: V() }));
    const rayPts = Array.from({ length: RAY_ROWS }, () => V());
    const girthOf = new Float64Array(NB).fill(1);
    const hzH = V(0, 0, 1);
    const pin = V(), was = V(), fT = V(), fX = V(), fY = V(), fP = V();
    let probe = {}, gNow = 1, lintel = 0, wasLintel = 0;
    const lin = V();
    root.userData.through = () => [{ x: HX, y: HY, r: HOLE_R }];
    root.userData.probe = () => probe;
    const wp = (v, r) => [v.x, v.y, v.z, r];
    const neckU = [0.45, 0.6, 0.72, 0.84, 0.95];
    root.userData.parts = [
      { name: 'head', group: 'head', objects: [skinH, eyes.group], probe: () => [wp(HP, 0.1 * gNow), wp(v1.copy(hz).multiplyScalar(0.36 * gNow).add(HP), 0.03), wp(v2.copy(hy).multiplyScalar(0.09 * gNow).add(HP), 0.03)] },
      { name: 'neck', group: 'neck', objects: [skin], probe: () => neckU.map((u) => { const f = rod.frameAt(u); return wp(f.p, f.r); }) },
      { name: 'frill', group: 'frill', objects: [strands.mesh, web.mesh], probe: () => [1, 5, 9].map((k) => wp(fin[k].tip, 0.01)) },
    ];
    const gz = (z) => 1 + (gMax - 1) * smoothstep(0.15, 1.15, z);
    /* The body as capsules, for tools/chains.mjs (docs/ENTITY-SYSTEM.md, "Chains against each other"): the neck as
     * drawn, each frill ray, the skull along its axis and the lower jaw. The collar is the stretch where the
     * frill's roots and the skull sit on the neck. `self()` gives the neck alone with each neural spine's tip,
     * for measuring the neck against itself. */
    const SK = [-0.1, 0.02, 0.14, 0.26, 0.36];
    const skullR = (z) => Math.min(SW(z), (ST(z) + SB(z)) / 2) * 0.9;
    let neckFrom = 0, frillG = 1, frillR = 0.07;
    const neckPts = () => { const o = []; for (let i = neckFrom; i < NP; i++) o.push([N[i].x, N[i].y, N[i].z, radiusAt(Math.min(1, i / NB)) * girthOf[Math.min(NB - 1, i)] * 1.16]); return o; };
    root.userData.chains = () => {
      const collar = [fP.x, fP.y, fP.z, HP.x, HP.y, HP.z, Math.max(frillR * 1.5, 0.13 * gNow)];
      const out = [{ name: 'neck', pts: neckPts(), collar }];
      for (let k = 0; k < RAYS; k++) { const f = fin[k]; out.push({ name: 'ray ' + k, pts: [[f.base.x, f.base.y, f.base.z, 0.011 * frillG], [f.tip.x, f.tip.y, f.tip.z, 0.004 * frillG]], collar }); }
      out.push({ name: 'skull', collar, pts: SK.map((z) => { v3.copy(hzH).multiplyScalar(z * gNow).add(HP); return [v3.x, v3.y, v3.z, skullR(z) * gNow]; }) });
      if (JAW) {
        jawBone.updateWorldMatrix(true, false);
        const m = jawBone.matrixWorld, pt = (z) => { v3.set(0, -0.012, z).applyMatrix4(m); root.worldToLocal(v3); return [v3.x, v3.y, v3.z, 0.016 * gNow]; };
        out.push({ name: 'jaw', collar, pts: [pt(0.06), pt(0.2), pt(0.42)] });
      }
      return out;
    };
    root.userData.self = () => {
      const spines = [];
      for (let k = 12; k < NB - 1; k++) {
        const u = (k + 0.5) / NB, f = rod.frameAt((k + 0.16) / NB), r = smoothAt(u), fade = smoothstep(0.985, 0.9, u) * smoothstep(0.3, 0.42, u);
        const h = (r * 1.02 + r * (0.75 + 0.2 * Math.sin(k * 2.4)) * fade) * girthOf[k];
        spines.push([k, f.p.x + f.x.x * h * 1.16, f.p.y + f.x.y * h * 1.16, f.p.z + f.x.z * h * 1.16]);
      }
      return { from: neckFrom, neck: neckPts(), spines, G: gNow };
    };

    /* ---- the body kept out of itself (Robin, 11 Dec: "I think 14 is clipping through itself quite a lot").
     * The neck is a tube of the radius it is drawn at, so each frame, after the path is laid: no joint bends
     * tighter than the tube allows (tighter still where the neural spines are on the inside of the bend), and
     * no two stretches of it lie closer than their two radii and the spines between them. Both move the
     * vertebrae themselves, so the route gives way; nothing is hidden. The frill's rays are turned off the
     * neck in the same way further down. */
    const wallR = new Float64Array(NP);
    const nR = new Float64Array(NP), nH = new Float64Array(NP), nW = new Float64Array(NP);
    const nD = Array.from({ length: NP }, () => V());
    const ua = V(), ub = V(), uc = V(), ud2 = V(), un = V();
    const near = { s: 0, t: 0, d: 0 };
    function segSeg(p0, p1, q0, q1) {
      ua.subVectors(p1, p0); ub.subVectors(q1, q0); uc.subVectors(p0, q0);
      const a = ua.lengthSq(), e = ub.lengthSq(), f = ub.dot(uc);
      let s = 0, t = 0;
      if (a > 1e-12 && e > 1e-12) {
        const c = ua.dot(uc), b = ua.dot(ub), den = a * e - b * b;
        s = den > 1e-12 ? clamp01((b * f - c * e) / den) : 0;
        t = (b * s + f) / e;
        if (t < 0) { t = 0; s = clamp01(-c / a); } else if (t > 1) { t = 1; s = clamp01((b - c) / a); }
      }
      un.copy(uc).addScaledVector(ua, s).addScaledVector(ub, -t);
      near.s = s; near.t = t; near.d = un.length();
      return near;
    }
    const spineH = (k) => { if (k < 12 || k > NB - 2) return 0; const u = (k + 0.5) / NB, r = smoothAt(u); return (0.02 * r + r * 0.95 * smoothstep(0.985, 0.9, u) * smoothstep(0.3, 0.42, u)) * 1.16; };
    function untangle(lo, hi) {
      backs(N);
      for (let i = 0; i < NP; i++) {
        const k = Math.min(NB - 1, i), u = Math.min(1, i / NB);
        nR[i] = radiusAt(u) * girthOf[k] * 1.16;        // its widest: the section is that much broader than deep
        nH[i] = spineH(k) * girthOf[k];
        // how free it is to move: not at all behind the back wall, fully a little way into the room, with no step between
        nW[i] = i < lo || i >= hi ? 0 : smoothstep(-D + 0.1, -D + 0.3, N[i].z);
      }
      nW[NP - 1] = 0;
      for (let it = 0; it < 12; it++) {
        // the spines' side of each vertebra, as the rod will turn it
        for (let i = 1; i < NP - 1; i++) {
          ua.subVectors(N[i + 1], N[i - 1]).normalize();
          nD[i].copy(refX[Math.min(NB - 1, i)]);
          nD[i].addScaledVector(ua, -nD[i].dot(ua)).normalize();
        }
        for (let i = Math.max(1, lo); i < hi; i++) {
          ua.subVectors(N[i], N[i - 1]); ub.subVectors(N[i + 1], N[i]);
          const la = ua.length(), lb = ub.length();
          if (la < 1e-6 || lb < 1e-6) continue;
          const th = Math.acos(Math.max(-1, Math.min(1, ua.dot(ub) / (la * lb))));
          if (th < 0.02) continue;
          uc.addVectors(N[i - 1], N[i + 1]).multiplyScalar(0.5);
          ud2.subVectors(uc, N[i]).normalize();
          const minR = nR[i] * 1.2 + (0.3 * nR[i] + 1.5 * nH[i]) * Math.max(0, nD[i].dot(ud2));
          const maxTh = Math.min(1.2, (la + lb) / 2 / minR);
          if (th > maxTh) N[i].lerp(uc, nW[i] * Math.min(0.9, 1 - Math.tan(maxTh / 2) / Math.tan(th / 2)));
        }
        if (it === 11) break;                               // the last pass only eases the bends
        for (let i = Math.max(0, lo - 1); i < NP - 1; i++) for (let j = i + 2; j < NP - 1; j++) {
          const rs = Math.max(nR[i], nR[i + 1]) + Math.max(nR[j], nR[j + 1]), arc = (j - i - 1) * SEG;
          if (arc < Math.PI * rs / 2) continue;
          if (N[i].distanceToSquared(N[j]) > (rs + 0.012 + Math.max(nH[i], nH[i + 1]) + Math.max(nH[j], nH[j + 1]) + 2 * SEG) ** 2) continue;
          const c = segSeg(N[i], N[i + 1], N[j], N[j + 1]);
          if (c.d < 1e-6) continue;
          un.multiplyScalar(1 / c.d);                       // from j's stretch to i's
          const far = smoothstep(Math.PI * rs / 2, Math.PI * rs, arc);
          const need = (lerp(nR[i], nR[i + 1], c.s) + lerp(nR[j], nR[j + 1], c.t) + 0.012)
            + far * (Math.max(nH[i], nH[i + 1]) * Math.max(0, -nD[Math.max(1, i)].dot(un)) + Math.max(nH[j], nH[j + 1]) * Math.max(0, nD[Math.max(1, j)].dot(un)));
          if (c.d >= need) continue;
          const wi = Math.min(nW[i], nW[i + 1]), wj = Math.min(nW[j], nW[j + 1]);
          if (wi + wj < 1e-4) continue;
          const push = (need - c.d) / Math.max(1, wi + wj);
          N[i].addScaledVector(un, push * nW[i]); N[i + 1].addScaledVector(un, push * nW[i + 1]);
          N[j].addScaledVector(un, -push * nW[j]); N[j + 1].addScaledVector(un, -push * nW[j + 1]);
        }
      }
    }
    // a ray's sample point kept off the neck below the frill (the stretch from `lo` to the frill's root)
    const FR_K = Math.floor(FRILL_U * NB) - 1;
    // A ray hinges at its root in one plane (the neck's axis and its own way out), so two rays can never cross.
    // Its angle from lying back along the neck is the spring's, unless the neck, the face, the lip, a wall or a
    // board is in the way there: then it is the nearest angle that is clear.
    const rdir = V(), rside = V();
    const rayS = new Float32Array(RAYS), rayShort = new Float32Array(RAYS).fill(1);
    const rayAng = new Float32Array(RAYS), raySide = new Int8Array(RAYS);
    const A_MIN = 0.12, A_MAX = 1.82;
    let rayPrev = null, rayLive = false, flicked = false, lastFlick = -1;
    function rayAt(fk, ang, L) { fk.tip.copy(fT).multiplyScalar(-Math.cos(ang)).addScaledVector(fk.e, Math.sin(ang)).multiplyScalar(L).add(fk.base); }
    function rayLack(fk, r0, r1, L, rr, Gf) {
      let lack = 0;
      const s0 = Math.min(0.9, 0.06 * Gf / L);              // its first part is the frill's own root, in the hide
      rdir.lerpVectors(fk.base, fk.tip, s0);
      for (let i = neckFrom; i <= FR_K; i++) {
        if (N[i].distanceToSquared(fk.base) > (L + 0.6) ** 2) continue;
        const c = segSeg(rdir, fk.tip, N[i], N[i + 1]);
        const l = lerp(nR[i], nR[i + 1], c.t) + lerp(r0, r1, s0 + (1 - s0) * c.s) + 0.005 - c.d;
        if (l > lack) lack = l;
      }
      for (let q = 6; q >= 1; q--) {
        v1.lerpVectors(fk.base, fk.tip, q / 6); was.copy(v1);
        kit.keepOut(v1, rr, 0);
        const l = was.distanceTo(v1);
        if (l > lack) lack = l;
      }
      // and the membrane's edge to the ray before it, so no board or jamb stands between the two
      if (rayPrev) for (let q = 1; q <= 2; q++) {
        v1.lerpVectors(fk.tip, rayPrev.tip, q / 3); was.copy(v1);
        kit.keepOut(v1, 0.02, 0);
        const l = was.distanceTo(v1);
        if (l > lack) lack = l;
      }
      return lack;
    }
    // sticky: performing, the side it was turned to last frame is tried a little further first. Not sticky: the
    // static pose, no memory, it opens the same way every time.
    function clearRay(k, fk, angS, L, r0, r1, rr, Gf, sticky, dt) {
      rayAt(fk, angS, L);
      let best = angS, bestLack = rayLack(fk, r0, r1, L, rr, Gf);
      if (bestLack <= 0) { raySide[k] = 0; rayShort[k] = sticky ? Math.min(1, rayShort[k] + 2.5 * dt) : 1; if (rayShort[k] < 1) rayAt(fk, angS, L * rayShort[k]); return angS; }
      const side = sticky ? raySide[k] : 0, STEP = 0.05, lag = sticky ? 3 : 14;
      // outward from the spring's angle, the side it was turned to last frame tried a little further first
      for (let n = 1; n <= 39 && bestLack > 0; n++) for (let pass = 0; pass < 2; pass++) {
        const m = pass ? (side || !sticky ? n - lag : n) : n;
        if (m < 1) continue;
        const a = angS + (pass ? -1 : 1) * (side || 1) * STEP * m;
        if (a < A_MIN || a > A_MAX) continue;
        rayAt(fk, a, L);
        const l = rayLack(fk, r0, r1, L, rr, Gf);
        if (l < bestLack) { best = a; bestLack = l; }
        if (l <= 0) {
          // and back toward the spring's angle as far as stays clear, so it turns no further than it must
          let no = a - (pass ? -1 : 1) * (side || 1) * STEP;
          for (let q = 0; q < 9; q++) {
            const mid = (no + best) / 2;
            rayAt(fk, mid, L);
            if (rayLack(fk, r0, r1, L, rr, Gf) > 0) no = mid; else best = mid;
          }
          break;
        }
      }
      raySide[k] = best > angS ? 1 : -1;
      rayAt(fk, best, L);
      if (bestLack > 0) {
        // caught between the neck and a wall with no angle clear (squeezing past a jamb): the last resort is
        // that it is drawn in toward its root until it is
        let lo = 0.2, hi = 1;
        for (let q = 0; q < 5; q++) {
          const m = (lo + hi) / 2;
          rayAt(fk, best, L * m);
          if (rayLack(fk, r0, r1, L * m, rr, Gf) > 0) hi = m; else lo = m;
        }
        rayShort[k] = Math.min(lo, sticky ? rayShort[k] + 2.5 * dt : 1);
      } else rayShort[k] = sticky ? Math.min(1, rayShort[k] + 2.5 * dt) : 1;
      // drawn in at once, let out again over a few frames
      if (rayShort[k] < 1) rayAt(fk, best, L * rayShort[k]);
      return best;
    }

    root.userData.rayDbg = () => `G ${gNow.toFixed(2)} Gf ${frillG.toFixed(2)} fP ${fP.x.toFixed(2)},${fP.y.toFixed(2)},${fP.z.toFixed(2)} from ${neckFrom} ` + Array.from(rayAng, (a, k) => `${k}:${rayS[k].toFixed(2)}>${a.toFixed(2)}${rayShort[k] < 1 ? '!' + rayShort[k].toFixed(2) : ''}`).join(' ');
    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const wl = Wk ? sm(clamp01(Wk.wake)) : 0;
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
        // out in front it grows with its distance from the face, so it is its own size again by the lintel
        const G = staticPose ? 1 : gz(P.z);
        gNow = G;
        // the quick moves ride on top of the springs, so they land on their cues: the jerk up off the bow, the
        // jolt as the neck takes the weight, the jab at you
        if (!staticPose) {
          const q = 1 - K, o = g('out', ct);
          P.y += q * (0.09 * g('lift', ct) * (1 - o) - 0.11 * G * g('jolt', ct));
          toCam.subVectors(stage.cam.pos, P).normalize();
          P.addScaledVector(toCam, q * 0.2 * G * g('jab', ct));
        }
        HP.copy(P);
        // the head keeps out of the boards and walls as a whole, and bears on them as it passes
        if (!staticPose && P.z > -0.3 && P.z < 0.5) { was.copy(P); kit.keepOut(P, 0.15 * G, presenting ? 0.6 : 0); if (presenting && was.distanceToSquared(P) > 1e-6 && kit.interior) kit.interior.touch(P, 0.5, 0.18); }

        // ---- the head's frame: its face along F, upright, then tipped over on its side
        const roll = ROLL * (staticPose ? 0 : g('roll', ct) * (1 - K));
        hz.copy(F);
        hx.crossVectors(v1.set(0, 1, 0), hz);
        if (hx.lengthSq() < 1e-6) hx.set(1, 0, 0);
        hx.normalize(); hy.crossVectors(hz, hx);
        if (roll) { hx.applyAxisAngle(hz, roll); hy.applyAxisAngle(hz, roll); }
        Q.setFromRotationMatrix(Mm.makeBasis(hx, hy, hz));
        headBone.position.copy(P); headBone.quaternion.copy(Q); headBone.scale.setScalar(G);
        // the jaw: shut at rest, dropped with the frill, never quite still while it is open
        const jw = staticPose || !JAW ? 0 : g('jaw', ct) * (1 - K);
        jawBone.rotation.x = GAPE * jw * (1 + 0.06 * Math.sin(TAU * t * 2.3)) + 0.05 * wl;
        headUp.copy(hy);
        sockW.set(SOCK[0], SOCK[1], SOCK[2]).multiplyScalar(G).applyQuaternion(Q).add(P);
        inW.set(NECK_IN[0], NECK_IN[1], NECK_IN[2]).normalize().applyQuaternion(Q);
        rigH.update();

        // ---- the neck: the last LEN of the path from the shaft, through the back wall, to the skull
        CP[4].copy(A); CP[5].copy(B); CP[6].copy(C);
        CP[7].copy(sockW).addScaledVector(inW, -0.16 * G); CP[8].copy(sockW);
        // a middle point that would fold the path back on itself is let go
        CP[6].lerp(CP[5], 0.5 * (1 - smoothstep(0.05, 0.2, CP[6].distanceTo(CP[7]))));
        layNeck();
        let from = 0;
        while (from < NP && N[from].z < -D + 0.12) from++;
        let pushed = 0;
        // each vertebra's girth: its own size behind the face, grown in front of it, the skull's at the skull;
        // and fuller where the neck bends hardest (the muscle bunching on the bend)
        for (let k = 0; k < NB; k++) {
          const u = (k + 0.5) / NB;
          let gk = staticPose ? 1 : lerp(gz((N[k].z + N[k + 1].z) / 2), G, smoothstep(0.95, 1, u));
          if (k > 0 && k < NB - 1) {
            v1.subVectors(N[k], N[k - 1]).normalize(); v2.subVectors(N[k + 2], N[k + 1]).normalize();
            gk *= 1 + 0.1 * clamp01((1 - v1.dot(v2)) / 0.25);
          }
          girthOf[k] = gk;
        }
        for (let k = 1; k < NB - 1; k++) girthOf[k] = (girthOf[k - 1] + 2 * girthOf[k] + girthOf[k + 1]) / 4;
        const girth = (u) => girthOf[Math.max(0, Math.min(NB - 1, Math.floor(u * NB)))];
        untangle(Math.max(1, from), NP - 1);
        // kept out of the boards and walls in the static pose too, so the settle lands on it exactly
        for (let i = 0; i < NP; i++) before[i].copy(N[i]);
        // (where it comes out of the hole in the back wall it is no wider, to the wall, than its distance from it:
        // the wall has a hole there, and a point is not thrown forward the frame it counts as in the room)
        for (let i = 0; i < NP; i++) wallR[i] = Math.min(rad(i) * girth(i / NB), N[i].z + D);
        kit.keepOutChain(N, wallR, NP - 2, { from: Math.max(1, from), press: presenting ? 0.5 : 0 });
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
        backs(N);
        rod.set(N, { girth, across: () => 1.16 });
        hz.copy(F); hzH.copy(F);
        neckFrom = Math.max(1, from);
        rig.update();

        // ---- the frill: each ray's tip on its own spring, folded back along the neck at rest, standing open
        // ray by ray as it flares
        flareNow = staticPose ? 0.2 * wl : lerp(g('flare', ct), 0.2 * wl, K);
        {
          const f = rod.frameAt(FRILL_U);
          fT.copy(f.t); fX.copy(f.x); fY.crossVectors(fT, fX).normalize(); fP.copy(f.p);
          const fr = f.r, Gf = staticPose ? 1 : Math.min(G, gz(fP.z - 0.2)), rr = 0.012 * Gf + 0.03;
          frillG = Gf; frillR = fr;
          // near the lintel the frill folds flat, so it slides under it
          const nearL = (Math.abs(fP.z) < 0.6 && fP.y > h2 - 0.6) ? 1 - smoothstep(0.15, 0.5, Math.hypot(fP.y - h2, fP.z)) : 0;
          for (let k = 0; k < RAYS; k++) {
            const fk = fin[k], phi = rayPhi[k];
            fk.e.copy(fX).multiplyScalar(Math.cos(phi) * 1.16).addScaledVector(fY, Math.sin(phi));
            fk.base.copy(fP).addScaledVector(fk.e, fr * 0.9);
            fk.e.normalize();
            const fl = clamp01(flareNow * (1 + rayLate[k]) - rayLate[k] * (flareNow < 1 ? 1 : 0) * (1 - flareNow)) * (1 - nearL);
            const ang = lerp(0.16, 1.32, fl) + 0.1 * fl * Math.sin(TAU * (t * 1.1 - k * 0.19)) + 0.02 * Math.sin(TAU * (t * 0.45 + k * 0.31));
            v1.copy(fT).multiplyScalar(-Math.cos(ang)).addScaledVector(fk.e, Math.sin(ang)).multiplyScalar(rayLen[k] * Gf).add(fk.base);
            rayGoal[3 * k] = v1.x; rayGoal[3 * k + 1] = v1.y; rayGoal[3 * k + 2] = v1.z;
          }
          if (!staticPose) rays.advance(ct, (tt, out) => { for (let i = 0; i < out.length; i++) out[i] = rayGoal[i]; });
          strands.begin();
          for (let k = 0; k < RAYS; k++) {
            const fk = fin[k], L = rayLen[k] * Gf;
            if (staticPose) fk.tip.set(rayGoal[3 * k], rayGoal[3 * k + 1], rayGoal[3 * k + 2]);
            else fk.tip.set(lerp(rays.x[3 * k], rayGoal[3 * k], K), lerp(rays.x[3 * k + 1], rayGoal[3 * k + 1], K), lerp(rays.x[3 * k + 2], rayGoal[3 * k + 2], K));
            // a ray is bone: its length is its own, and it hinges in one plane, from lying back along the neck
            // to a little forward of square
            fk.tip.sub(fk.base);
            const angS = Math.max(A_MIN, Math.min(A_MAX, Math.atan2(fk.tip.dot(fk.e), -fk.tip.dot(fT))));
            rayPrev = k > 0 && fP.z < 0.3 + 0.5 * Gf ? fin[k - 1] : null;
            // (the static and woken pose has no memory; as the performance settles the remembered angle is let go into it)
            const rdt = Math.min(0.1, s.dt || 0.016);
            const shWas = rayShort[k];
            let ang = clearRay(k, fk, angS, L, 0.011 * Gf, 0.004 * Gf, rr, Gf, !staticPose && K < 1, rdt);
            if (!staticPose && K > 0 && K < 1 && rayShort[k] >= 1) {
              const side = raySide[k], a0 = clearRay(k, fk, angS, L, 0.011 * Gf, 0.004 * Gf, rr, Gf, false, 0), mix = lerp(ang, a0, K);
              if (K < 0.5) raySide[k] = side;
              if (rayShort[k] >= 1) { rayAt(fk, mix, L); if (rayLack(fk, 0.011 * Gf, 0.004 * Gf, L, rr, Gf) <= 0) ang = mix; else rayAt(fk, ang, L); }
              else { rayShort[k] = 1; rayAt(fk, ang, L); }
            }
            // performing, a ray turns only so fast: where the clear angle has leapt (something came onto the ray),
            // it follows at that rate and is drawn in just as far as it must be to stay clear on the way
            if (rayLive && !staticPose && K < 1) {
              const lim = Math.abs(angS - rayS[k]) + 5 * rdt, d = ang - rayAng[k];
              if (Math.abs(d) > lim) {
                const a = rayAng[k] + Math.sign(d) * lim, r0 = 0.011 * Gf, r1 = 0.004 * Gf;
                let lo = 0.2, hi = Math.min(1, rayShort[k]);
                rayAt(fk, a, L * lo);
                if (rayLack(fk, r0, r1, L * lo, rr, Gf) <= 0) {
                  rayAt(fk, a, L * hi);
                  if (rayLack(fk, r0, r1, L * hi, rr, Gf) > 0) {
                    for (let q = 0; q < 6; q++) { const m = (lo + hi) / 2; rayAt(fk, a, L * m); if (rayLack(fk, r0, r1, L * m, rr, Gf) > 0) hi = m; else lo = m; }
                  } else lo = hi;
                  ang = a; rayShort[k] = lo; rayAt(fk, a, L * lo);
                } else rayAt(fk, ang, L * Math.min(1, rayShort[k]));
              }
            }
            if (presenting && ang !== angS && kit.interior) {
              // where a wall or a board turned it, the ray bears on it
              rdir.copy(fT).multiplyScalar(-Math.cos(angS)).addScaledVector(fk.e, Math.sin(angS)).multiplyScalar(L).add(fk.base);
              was.copy(rdir); kit.keepOut(rdir, rr, 0.3);
              if (was.distanceToSquared(rdir) > 1e-8) kit.interior.touch(rdir, 0.3, 0.08);
            }
            // a ray that flicks free (its angle leaps, or it is drawn in at once) is heard
            if (rayLive && !staticPose && (Math.abs(ang - rayAng[k]) - Math.abs(angS - rayS[k]) > 0.25 || shWas - rayShort[k] > 0.25)) flicked = true;
            rayAng[k] = ang; rayS[k] = angS;
          }
          rayLive = !staticPose;
          for (let k = 0; k < RAYS; k++) {
            const fk = fin[k];
            for (let i = 0; i < RAY_ROWS; i++) rayPts[i].lerpVectors(fk.base, fk.tip, i / (RAY_ROWS - 1));
            strands.set(k, rayPts, (u) => (0.011 - 0.007 * u) * Gf);
          }
          strands.done();
          // the membrane: stretched between neighbouring rays, stopping short of their tips, its edge drawn in
          // between them
          const webNear = fP.z < 0.3 + 0.5 * Gf;
          web.write((i, j, u, v, out) => {
            const kf = u * (RAYS - 1), k0 = Math.min(RAYS - 2, Math.floor(kf)), f = kf - k0;
            const a = fin[k0], b = fin[k0 + 1], sag = Math.sin(Math.PI * f);
            const sv = v * 0.94 * (1 - 0.13 * sag * v);
            v1.lerpVectors(a.base, a.tip, sv); v2.lerpVectors(b.base, b.tip, sv);
            out.lerpVectors(v1, v2, f);
            out.addScaledVector(fT, 0.012 * Gf * sag * v * flareNow * Math.sin(TAU * t * 1.7 + k0 * 1.9));
            // the membrane is skin: where it spans a jamb, the lip or a board between two rays it lies against it
            if (webNear && v > 0.2) kit.keepOut(out, 0.014, 0);
          });
          web.done();
        }

        // ---- the eyes: placed in their sockets, lids from the script, fixed on the pointer or the viewer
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
        hx.crossVectors(v1.set(0, 1, 0), hz).normalize(); hy.crossVectors(hz, hx);
        if (roll) { hx.applyAxisAngle(hz, roll); hy.applyAxisAngle(hz, roll); }

        // ---- sound: the script's cues; a scrape as the neck or the frill bears on the lintel; the settle's
        // creak as it goes back over the lintel and thud as the head comes to rest
        if (sounding && pct >= 0) {
          script.cues(pct, ct, say);
          if (lintel > 0 && wasLintel === 0 && t - lastScrape > 0.3) { say('scrape', { strength: 0.3 + 0.2 * lintel, bulk: 0.4, minor: true }); lastScrape = t; }
          if (flicked && (t < lastFlick || t - lastFlick > 0.25)) { say('tick', { strength: 0.28, bulk: 0.12, minor: true }); lastFlick = t; }
          if (prevSettle < 0.08 && settle >= 0.08) say('creak', { strength: 0.4, bulk: 0.6, minor: true });
          if (prevSettle < 0.9 && settle >= 0.9) say('thud', { strength: 0.4, bulk: 0.5 });
        }
        flicked = false;
        if (presenting && pushed > 0.004 && kit.interior) kit.interior.touch(pin, Math.min(1, pushed * 40), 0.12);
        if (!staticPose && !woke) { prevT = t; prevSettle = settle; wasLintel = lintel; }
        probe = { ct, out: g('out', ct), from, pushed, G, lintel, head: [P.x, P.y, P.z], cavity: [cavity.w, cavity.h, cavity.d], flare: flareNow };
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
