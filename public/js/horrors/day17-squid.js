/* Day 17, the diver (Decision D170). docs/entities/day17.md has the list, the sources and the script.
 *
 * A standard-dress diving helmet, four light and twelve bolt (bonnet, neck ring, corselet with its studs,
 * wing nuts and brails, faceplate, two side lights and a brow light with grilles, air and telephone
 * goosenecks, exhaust valve, spitcock), hanging from its air hose. What wears it is a squid: the mantle
 * fills the bonnet, one eye is at the faceplate, and the arm crown hangs out under the corselet: eight
 * arms with two rows of suckers and two longer tentacles ending in clubs.
 *
 * Robin, 6 Dec: "some sort of ominous squid creature with tentacles hanging down limply". Nothing here is
 * a keyed limb. The ten limbs and the hose are particles in one XPBD solver (entities/xpbd.js) under
 * gravity with heavy damping, pinned at the crown and the hose fitting, so every sway, lag and settle is
 * the body's own movement reaching them late. The script (entities/beats.js) moves only the helmet, the
 * eye, how much hose is paid out and how far the tentacles are let down; the small life on top (a curl
 * travelling down one arm, a tip coiling, a club lifted towards the viewer) is added to the solved pose.
 * entities/chains.js keeps the limbs out of each other, kit.keepOut keeps them out of the calendar.
 *
 * The form: the helmet is one rigid mesh with a flat normal per turned face, worn at its edges and green
 * in its recesses (day 13's bronze method, D63: what the metal reflects is a function on its material,
 * not a lamp). The flesh is one skinned rig (entities/rig.js), the hose and the torn collar another.
 * Seven draws. No light at run time. */

import { uv, float, vec3, mix, smoothstep, fract, uniform, attribute, reflectVector, positionGeometry, mx_noise_float } from 'three/tsl';
import { makeEye } from './eye.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeXPBD } from '../entities/xpbd.js';
import { makeChains } from '../entities/chains.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2;
const R = 0.15;                       // the bonnet's radius, in helmet units
// the lights: axis from the bonnet's centre, the glass's radius, whether it has a grille
const PORTS = [
  { ax: [0, -0.06, 1], r: 0.062, grille: false },
  { ax: [1, 0.02, 0.22], r: 0.044, grille: true },
  { ax: [-1, 0.02, 0.22], r: 0.044, grille: true },
  { ax: [0, 0.8, 0.6], r: 0.035, grille: true },
];
const S0 = 1.12;                      // its size in the room
const REST = [0.03, 0.25, -0.62];     // the bonnet's centre at rest
const ANCHOR = [0.16, 0.44, -1.24];   // where the hose comes out of the dark
const RB = 0.5, BALL_Y = -0.3;        // the ball the stage keeps clear: radius and centre below the bonnet, helmet units
const CROWN_Y = -0.275, CROWN_R = 0.05;
const NA = 9, NT = 12, NH = 18;       // particles in an arm, a tentacle, the hose
const ARM_LEN = [0.34, 0.3, 0.37, 0.32, 0.36, 0.29, 0.35, 0.31];
const TEN_LEN = [0.36, 0.32], TEN_OUT = 2.15;   // contracted length; how far the stalk pays out
const EYE_R = 0.05;
// the script's times
const T_OUT = 0.7, T_GROW = 1.7, T_EXT = 2.4, T_TAUT = 4.8, T_YANK = 5.35, T_HOME = 6.4, T_IN = 8.0, T_END = 8.08;

export default {
  name: 'The diver',
  presentFor: T_END,
  replayFrom: 0.12,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, blend } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const wave = (t, per, ph) => Math.sin(TAU * (t / per + ph));
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;
    const D122 = chosen('D122.17');   // nothing holds still: no stop of the clock before the yank
    const D171 = chosen('D171');      // grows to about 2.6 once out
    const D172 = chosen('D172');      // the hose yanks it
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);
    const uOut = uniform(0);

    /* ---- materials ---- */
    // copper, brass where `under` is 1; uv.y is the wear (0 a recess, 0.5 a face, 1 an edge rubbed bright)
    const verdigris = blend(PALETTE.green, PALETTE.bone, 0.3);
    const metal = MAT.make('metal', blend(PALETTE.amber, PALETTE.red, 0.42), { rough: 0.36, under: blend(PALETTE.amber, PALETTE.bone, 0.3),
      paint: (base) => {
        const wear = uv().y;
        const blot = mx_noise_float(positionGeometry.mul(34)).mul(0.5).add(0.5);
        const run = mx_noise_float(positionGeometry.mul(vec3(60, 9, 60))).mul(0.5).add(0.5);   // streaks running down
        const green = float(1).sub(smoothstep(0.1, 0.46, wear)).mul(0.85)
          .add(smoothstep(0.55, 0.8, blot.mul(0.6).add(run.mul(0.4))).mul(float(1).sub(smoothstep(0.5, 0.8, wear))).mul(0.5)).clamp(0, 1);
        return mix(base, vec3(...new THREE.Color(verdigris).toArray()), green);
      } });
    {
      const wear = uv().y, und = attribute('under', 'float');
      const blot = mx_noise_float(positionGeometry.mul(26)).mul(0.5).add(0.5);
      const lo = smoothstep(0, 0.5, wear), hi = smoothstep(0.5, 1, wear);
      const tone = mix(float(0.34), float(1), lo).mul(mix(float(0.78), float(1.08), blot));
      const open = mix(float(0.3), float(1), lo);
      const base = metal.colorNode;
      metal.colorNode = mix(base.mul(tone), base.mul(vec3(1.32, 1.22, 1.06)), hi.mul(0.8));
      metal.roughnessNode = mix(float(0.78), float(0.4), lo).sub(hi.mul(0.16)).add(blot.sub(0.5).mul(0.16)).sub(und.mul(0.06)).clamp(0.12, 0.95);
      metal.metalnessNode = mix(float(0.15), float(0.85), lo);
      const Rv = reflectVector, up = Rv.y;
      const lobe = (x, y, z, p) => Rv.dot(vec3(x, y, z).normalize()).max(0).pow(p);
      const room = vec3(0.5, 0.42, 0.6).mul(smoothstep(0.1, 0.95, up).mul(0.9))
        .add(vec3(0.16, 0.14, 0.16).mul(smoothstep(-0.6, 0.3, up)))
        .add(vec3(0.5, 0.52, 0.62).mul(lobe(-0.3, 0.25, 1, 5).mul(0.7)));
      const night = vec3(0.34, 0.3, 0.5).mul(smoothstep(-0.05, 0.7, up).mul(0.7))
        .add(vec3(0.6, 0.62, 0.8).mul(up.mul(up).mul(-49).exp().mul(0.4)))
        .add(vec3(0.03, 0.07, 0.08).mul(smoothstep(0, 0.5, up.negate())))
        .add(vec3(0.95, 0.9, 1.0).mul(lobe(-0.35, 0.5, 0.8, 3).mul(0.5).add(lobe(-0.25, 0.3, 0.92, 40).mul(1.4))))
        .add(vec3(0.9, 0.55, 0.22).mul(smoothstep(0.15, 0.9, Rv.z.negate()).mul(0.5)));
      metal.envNode = mix(room, night, uOut).mul(open);
    }
    const glassMat = MAT.make('glass', blend(PALETTE.green, PALETTE.wash, 0.55), { opacity: 0.3 });
    // the flesh: dark wine above, pale beneath, freckled with chromatophores
    const fleshHex = blend(PALETTE.red, PALETTE.ink, 0.5), paleHex = blend(PALETTE.bone, PALETTE.red, 0.16);
    const flesh = MAT.make('wet', fleshHex, { under: paleHex,
      paint: (base) => {
        const p = positionGeometry.mul(vec3(110, 36, 110));
        const dots = smoothstep(0.18, 0.42, mx_noise_float(p));
        const cloud = mx_noise_float(positionGeometry.mul(vec3(22, 7, 22))).mul(0.5).add(0.5);
        return base.mul(mix(float(1.12), float(0.5), dots)).mul(mix(float(0.82), float(1.12), cloud));
      } });
    const rubber = kit.mat(blend(PALETTE.ink, PALETTE.slate, 0.6), { rough: 0.85 });
    {
      const ribs = smoothstep(0.3, 0.46, fract(positionGeometry.y.mul(64)).sub(0.5).abs());
      rubber.colorNode = rubber.colorNode.mul(mix(float(1.3), float(0.62), ribs));
    }

    /* ---- geometry tools: one list of vertices; every piece is given its wear and whether it is brass ---- */
    const t1 = V(), t2 = V(), t3 = V(), t4 = V();
    function makeGeo() {
      const P = [], N = [], U = [], D = [], I = [];
      const nm = new THREE.Matrix3();
      /** a three.js geometry, placed by a matrix; `flat` gives every face its own normal */
      function add(g, m = null, wear = 0.5, under = 0, flat = false) {
        if (flat) { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); }
        const pos = g.attributes.position, nor = g.attributes.normal, base = P.length / 3, w = g.userData.wear, ud = g.userData.under;
        if (m) nm.getNormalMatrix(m);
        for (let i = 0; i < pos.count; i++) {
          t1.fromBufferAttribute(pos, i); t2.fromBufferAttribute(nor, i);
          if (m) { t1.applyMatrix4(m); t2.applyMatrix3(nm).normalize(); }
          P.push(t1.x, t1.y, t1.z); N.push(t2.x, t2.y, t2.z); U.push(0.5, w ? w[i] : wear); D.push(ud ? ud[i] : under);
        }
        if (g.index) for (let i = 0; i < g.index.count; i++) I.push(base + g.index.getX(i));
        else for (let i = 0; i < pos.count; i++) I.push(base + i);
      }
      /** a surface f(u, v, out), u and v 0..1; its normal is du x dv */
      function surf(f, nu, nv, { wear = 0.5, under = 0, flip = false, skip = null, normal = null } = {}) {
        const base = P.length / 3, e = 1e-3, row = nu + 1;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
          const u = i / nu, v = j / nv, du = u + e > 1 ? -e : e, dv = v + e > 1 ? -e : e;
          f(u, v, t1); f(u + du, v, t2); f(u, v + dv, t3);
          t2.sub(t1); t3.sub(t1); t4.crossVectors(t2, t3).multiplyScalar(Math.sign(du) * Math.sign(dv));
          if (t4.lengthSq() < 1e-16) { if (normal) normal(t1, t4); else t4.set(0, 1, 0); }
          t4.normalize(); if (flip) t4.negate();
          P.push(t1.x, t1.y, t1.z); N.push(t4.x, t4.y, t4.z);
          U.push(0.5, typeof wear === 'function' ? wear(u, v) : wear); D.push(under);
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
          const a = base + j * row + i, b = a + 1, d = a + row, c = d + 1;
          if (skip) { t1.set((P[3 * a] + P[3 * c]) / 2, (P[3 * a + 1] + P[3 * c + 1]) / 2, (P[3 * a + 2] + P[3 * c + 2]) / 2); if (skip(t1)) continue; }
          if (flip) I.push(a, d, b, b, d, c); else I.push(a, b, d, b, d, c);
        }
      }
      function build() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        g.setAttribute('under', new THREE.Float32BufferAttribute(D, 1));
        g.setIndex(I);
        return g;
      }
      return { add, surf, build, get count() { return I.length / 3; } };
    }
    /** A solid of revolution about y from a profile [[r, y, wear, under]], a flat normal per face. The
     *  profile runs anticlockwise in (r, y): up the outside, in across the top, down the inside. */
    function lathe(prof, seg = 28) {
      const p = [], n = [], w = [], ud = [], idx = [];
      for (let k = 0; k < prof.length - 1; k++) {
        const a = prof[k], b = prof[k + 1];
        let nr = b[1] - a[1], ny = -(b[0] - a[0]);
        const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
        const base = p.length / 3;
        for (let i = 0; i <= seg; i++) {
          const th = (i / seg) * TAU, c = Math.cos(th), s = Math.sin(th);
          for (const q of [a, b]) { p.push(q[0] * c, q[1], q[0] * s); n.push(nr * c, ny, nr * s); w.push(q[2] ?? 0.5); ud.push(q[3] ?? 0); }
        }
        for (let i = 0; i < seg; i++) { const a0 = base + 2 * i, b0 = a0 + 1, d0 = a0 + 2, c0 = a0 + 3; idx.push(a0, b0, d0, b0, c0, d0); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setIndex(idx);
      g.userData.wear = w; g.userData.under = ud;
      return g;
    }
    const Y = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1);
    const Qn = () => new THREE.Quaternion();
    /** a matrix that stands local +y along `dir` at `at`, turned `spin` about it */
    const stand = (at, dir, spin = 0, scale = 1) => {
      const q = Qn().setFromUnitVectors(Y, t4.copy(dir).normalize()).multiply(Qn().setFromAxisAngle(Y, spin));
      return new THREE.Matrix4().compose(at.clone ? at.clone() : V(...at), q, V(scale, scale, scale));
    };

    /* ---- the helmet ---- */
    const H = makeGeo();
    const ports = PORTS.map((p) => ({ ...p, a: V(...p.ax).normalize() }));
    const inPort = (c, k) => { const l = c.length(); for (const p of ports) if (c.dot(p.a) / l > Math.cos(Math.asin((k * p.r) / R))) return true; return false; };
    const PHI = Math.acos(-0.115 / R);
    const dome = (rad) => (u, v, out) => { const th = u * TAU, ph = v * PHI; out.set(rad * Math.sin(ph) * Math.cos(th), rad * Math.cos(ph), rad * Math.sin(ph) * Math.sin(th)); };
    // the bonnet, spun copper, cut open at each light; a seam round it where the two halves were brazed
    H.surf(dome(R), 84, 44, { skip: (c) => inPort(c, 1.12), normal: (p, o) => o.copy(p).normalize(),
      wear: (u, v) => { const y = Math.cos(v * PHI); return Math.abs(y - 0.28) < 0.02 ? 0.24 : 0.5 + 0.12 * Math.sin(u * TAU * 3 + v * 5); } });
    H.surf(dome(R - 0.005), 60, 30, { flip: true, skip: (c) => inPort(c, 0.9), normal: (p, o) => o.copy(p).normalize(), wear: 0.04 });
    const hs = (rho) => Math.sqrt(R * R - rho * rho);
    const G = makeGeo();              // the glass
    for (const p of ports) {
      const r = p.r, hT = hs(0.84 * r) + 0.005, m = stand([0, 0, 0], p.a, p.a.y > 0.5 ? 0 : Math.atan2(p.a.x, p.a.z));
      // a flange brazed to the bonnet, the brass frame standing on it, its inner wall down to the glass
      H.add(lathe([[1.5 * r, hs(1.5 * r) - 0.006, 0.2], [1.5 * r, hT - 0.009, 0.85], [1.22 * r, hT - 0.009, 0.3], [1.22 * r, hT + 0.009, 0.9, 1],
        [1.08 * r, hT + 0.012, 0.75, 1], [0.84 * r, hT + 0.012, 0.9, 1], [0.84 * r, hT - 0.02, 0.1, 1]], 40), m);
      G.add(lathe([[0.84 * r, hT - 0.002], [0.5 * r, hT + 0.003], [0, hT + 0.005]], 28), m);
      // the frame's bolts
      const nb = p.grille ? 6 : 8;
      for (let k = 0; k < nb; k++) {
        const a = ((k + 0.5) / nb) * TAU;
        H.add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.007, 6), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(1.37 * r * Math.cos(a), hT - 0.006, 1.37 * r * Math.sin(a))), 0.9, 1, true);
      }
      if (p.grille) {
        // guard bars across the glass, and one across them
        for (const o of [-0.45, 0, 0.45]) {
          const len = 2 * Math.sqrt(1.1 * 1.1 - o * o) * r;
          H.add(new THREE.BoxGeometry(len, 0.005, 0.0055), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(0, hT + 0.0145, o * r)), 0.85, 1);
        }
        H.add(new THREE.BoxGeometry(0.0055, 0.005, 2.2 * r), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(0, hT + 0.0185, 0)), 0.85, 1);
      } else {
        // the faceplate unscrews: two lugs to turn it by, a hinge of sorts would be on a later pattern
        for (const sx of [-1, 1]) H.add(new THREE.BoxGeometry(0.014, 0.012, 0.022), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(sx * 1.2 * r, hT + 0.004, 0)), 0.88, 1);
      }
    }
    // the neck: the bonnet's ring and the corselet's, the joint dark between them, four lugs of the interrupted thread
    H.add(lathe([[0.1, -0.131, 0.15, 1], [0.119, -0.131, 0.85, 1], [0.119, -0.11, 0.9, 1], [0.103, -0.106, 0.5, 1], [0.093, -0.1, 0.3, 1]], 56));
    H.add(lathe([[0.1, -0.156, 0.15, 1], [0.124, -0.156, 0.85, 1], [0.124, -0.135, 0.9, 1], [0.1, -0.135, 0.12, 1]], 56));
    for (let k = 0; k < 4; k++) {
      const a = (k + 0.5) * (TAU / 4);
      H.add(new THREE.BoxGeometry(0.03, 0.03, 0.012), stand([0.124 * Math.cos(a), -0.133, 0.124 * Math.sin(a)], Y, -a + Math.PI / 2), 0.9, 1);
    }
    // the safety lock at the back: a catch that drops across the joint
    H.add(new THREE.BoxGeometry(0.012, 0.04, 0.01), new THREE.Matrix4().makeTranslation(0.03, -0.132, -0.127), 0.8, 1);

    // the corselet: an oval shell over the shoulders, longer at the breast and the back
    const prof = new THREE.SplineCurve([[0.1, -0.15], [0.121, -0.16], [0.166, -0.184], [0.203, -0.224], [0.214, -0.262]].map(([x, y]) => new THREE.Vector2(x, y)));
    const p2 = new THREE.Vector2(), sa = V(), sb = V(), sc = V();
    const shell0 = (th, s, out) => {
      prof.getPoint(Math.max(0, Math.min(1, s)), p2);
      const sn = Math.sin(th), zs = lerp(1, 0.78, sm(s));
      return out.set(p2.x * Math.cos(th), p2.y - 0.05 * s * s * sn * sn, p2.x * sn * zs);
    };
    /** a point on the shell, `off` out along its normal; returns the normal (in sc) */
    const shell = (th, s, off, out) => {
      const e = 1e-3, ds = s + e > 1 ? -e : e;
      shell0(th, s, sa); shell0(th + e, s, sb); shell0(th, s + ds, sc);
      sb.sub(sa); sc.sub(sa); sc.crossVectors(sb, sc).multiplyScalar(Math.sign(ds)).normalize();
      out.copy(sa).addScaledVector(sc, off);
      return sc;
    };
    H.surf((u, v, o) => shell(u * TAU, v, 0, o), 72, 14, { wear: (u, v) => (v > 0.94 ? 0.85 : 0.5 + 0.1 * Math.sin(u * TAU * 2 + 1)) });
    H.surf((u, v, o) => shell(u * TAU, v, -0.005, o), 72, 8, { flip: true, wear: 0.06 });
    H.surf((u, v, o) => shell(u * TAU, 1, -0.005 * v, o), 72, 1, { wear: 0.85 });
    // four brails clamp the suit's collar to the rim, over twelve studs, under twelve wing nuts
    const wing = new THREE.BoxGeometry(0.026, 0.0035, 0.01);
    for (let b = 0; b < 4; b++) {
      const a0 = (b * TAU) / 4 + 0.045, a1 = ((b + 1) * TAU) / 4 - 0.045, th = (u) => lerp(a0, a1, u);
      H.surf((u, v, o) => shell(th(u), 0.8, 0.005 * v, o), 16, 1, { under: 1, flip: true, wear: 0.8 });
      H.surf((u, v, o) => shell(th(u), lerp(0.8, 0.95, v), 0.005, o), 16, 1, { under: 1, wear: 0.62 });
      H.surf((u, v, o) => shell(th(u), 0.95, 0.005 * (1 - v), o), 16, 1, { under: 1, wear: 0.8 });
      for (let k = 0; k < 3; k++) {
        const a = th((k + 0.5) / 3), nrm = shell(a, 0.875, 0.005, t3).clone(), at = t3.clone();
        H.add(lathe([[0.0042, 0, 0.5, 1], [0.0042, 0.016, 0.9, 1], [0, 0.017, 0.9, 1]], 8), stand(at, nrm));
        H.add(lathe([[0.0075, 0.004, 0.5, 1], [0.0075, 0.011, 0.9, 1], [0.004, 0.011, 0.7, 1]], 6), stand(at, nrm));
        const spin = 1.3 * Math.sin(b * 5.1 + k * 2.3);
        const mw = stand(at.clone().addScaledVector(nrm, 0.0085), nrm, spin);
        H.add(wing, mw, 0.92, 1, true);
        H.add(wing, new THREE.Matrix4().multiplyMatrices(mw, new THREE.Matrix4().makeRotationZ(0.5)), 0.92, 1, true);
      }
    }
    // the two studs the chest weights hang from
    for (const sx of [-1, 1]) {
      const nrm = shell(Math.PI / 2 + sx * 0.42, 0.6, 0, t3).clone();
      H.add(lathe([[0.006, -0.002, 0.3, 1], [0.006, 0.012, 0.6, 1], [0.012, 0.014, 0.9, 1], [0.012, 0.02, 0.9, 1], [0, 0.023, 0.8, 1]], 12), stand(t3.clone(), nrm));
    }
    // the goosenecks at the back: the air inlet (the hose screws on here) and the smaller telephone elbow, plugged
    const elbow = (x, rad, rise, back, seg) => {
      const a = V(x, 0.035, -hs(Math.hypot(x, 0.035)) + 0.004), c = V(x * 1.2, 0.035 + rise, a.z - back);
      const curve = new THREE.QuadraticBezierCurve3(a, V(x * 1.1, 0.03, a.z - back), c);
      H.add(new THREE.TubeGeometry(curve, 10, rad, seg, false), null, 0.5, 1);
      H.add(lathe([[rad * 1.7, -0.004, 0.3, 1], [rad * 1.7, 0.006, 0.85, 1], [rad, 0.006, 0.4, 1]], 16), stand(a, V(0, 0, -1)));
      const tan = curve.getTangent(1).normalize();
      H.add(lathe([[rad * 1.5, -0.008, 0.4, 1], [rad * 1.5, 0.01, 0.9, 1], [rad * 0.6, 0.01, 0.3, 1]], 6), stand(c, tan));
      return { c, tan };
    };
    const air = elbow(0.036, 0.0135, 0.06, 0.062, 10);
    elbow(-0.05, 0.0095, 0.03, 0.04, 8);
    const HOSE_AT = air.c.clone().addScaledVector(air.tan, 0.012);
    // the exhaust valve, low on the right behind the side light: a drum with a knurled cap
    {
      const d = V(0.74, -0.42, -0.52).normalize(), at = d.clone().multiplyScalar(R - 0.006);
      H.add(lathe([[0.021, 0, 0.3, 1], [0.021, 0.022, 0.8, 1], [0.026, 0.022, 0.5, 1], [0.026, 0.031, 0.95, 1], [0.01, 0.031, 0.5, 1], [0.01, 0.037, 0.9, 1], [0, 0.037, 0.7, 1]], 10), stand(at, d));
    }
    // the spitcock, low on the left of the faceplate: a small tap and its lever
    {
      const d = V(-0.56, -0.5, 0.66).normalize(), at = d.clone().multiplyScalar(R - 0.004);
      H.add(lathe([[0.0085, 0, 0.3, 1], [0.0085, 0.016, 0.8, 1], [0.0045, 0.016, 0.4, 1], [0.0045, 0.024, 0.9, 1], [0, 0.024, 0.7, 1]], 10), stand(at, d));
      H.add(new THREE.BoxGeometry(0.03, 0.004, 0.006), stand(at.clone().addScaledVector(d, 0.019), d, 0.6), 0.9, 1, true);
    }
    const helmG = new THREE.Group();
    const helm = kit.mesh(H.build(), metal); helm.frustumCulled = false;
    const glass = kit.mesh(G.build(), glassMat); glass.frustumCulled = false; glass.renderOrder = 2;
    helmG.add(helm, glass);
    root.add(helmG);

    /* ---- the flesh: mantle in the bonnet, the head and funnel under the neck, ten limbs ---- */
    const rig = makeRig(kit, { radial: 10 });
    const lump = (rx, ry, rz, amp, seed, cy = 0) => {
      const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        t1.fromBufferAttribute(p, i);
        const k = 1 + amp * (Math.sin(t1.x * 5.1 + seed) * Math.sin(t1.y * 4.3 + seed * 2.1) + 0.6 * Math.sin(t1.z * 7.7 + seed * 0.7 + t1.x * 3));
        p.setXYZ(i, t1.x * rx * k, t1.y * ry * k + cy, t1.z * rz * k);
      }
      g.computeVertexNormals();
      return g;
    };
    const bMantle = rig.bone('mantle', null, [0, 0, 0]), bHead = rig.bone('head', null, [0, 0, 0]);
    const FUN = [0, -0.262, 0.058];
    const bFunnel = rig.bone('funnel', null, FUN);
    rig.solid(bMantle, lump(0.124, 0.128, 0.124, 0.03, 1.7));
    rig.solid(bHead, lump(0.086, 0.105, 0.078, 0.05, 4.2, -0.2), { under: (p) => clamp01((-0.2 - p.y) / 0.08) * 0.6 });
    {
      const g = new THREE.CylinderGeometry(0.011, 0.02, 0.06, 12, 1, true);
      g.applyMatrix4(new THREE.Matrix4().makeRotationX(1.9).setPosition(0, -0.012, 0.02));
      rig.solid(bFunnel, g, { under: () => 0.5 });
    }
    const armR = (u) => lerp(0.024, 0.0038, Math.pow(u, 0.85));
    const tenR = (u) => 0.0085 + 0.0115 * sm(clamp01((u - 0.72) / 0.1)) * (1 - 0.7 * sm(clamp01((u - 0.92) / 0.08)));
    const pale = (u, d) => clamp01((d.x - 0.05) / 0.45);
    const limbs = [];
    let cur = null;                   // the limb whose rod is being set (for `toward`)
    const crownW = V(), downW = V();
    const toward = (T, u, out) => {
      const l = cur, i = Math.min(l.n - 1, Math.round(u * (l.n - 1)));
      out.copy(crownW).addScaledVector(downW, u * l.len * body.S + 0.05).sub(l.pts[i]);
    };
    let off = 0;
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
      limbs.push({ name: `arm ${k + 1}`, group: 'arms', n: NA, o: off, len: ARM_LEN[k], rad: armR, tent: false,
        base: V(CROWN_R * c, CROWN_Y, CROWN_R * 0.9 * s), dir: V(0.6 * c, -0.8, 0.6 * s).normalize(),
        rod: rig.rod(NA - 1, { radius: armR, rings: 3, side: 10, cap: 'point', capLen: 0.4, under: pale, toward }) });
      off += NA;
    }
    for (let k = 0; k < 2; k++) {
      const a = Math.PI / 2 + (k ? -1 : 1) * 0.95, c = Math.cos(a), s = Math.sin(a);
      limbs.push({ name: `tentacle ${k + 1}`, group: 'tentacles', n: NT, o: off, len: TEN_LEN[k], rad: tenR, tent: true,
        base: V(0.03 * c, CROWN_Y - 0.012, 0.03 * s), dir: V(0.12 * c, -1, 0.12 * s).normalize(),
        rod: rig.rod(14, { radius: tenR, rings: 3, side: 8, cap: 'point', capLen: 0.3, under: pale, toward }) });
      off += NT;
    }
    const HO = off, NP = off + NH;
    for (const l of limbs) { l.pts = Array.from({ length: l.n }, () => V()); l.seg = l.len / (l.n - 1); l.stretch = 1; }
    const skin = rig.build(flesh);
    root.add(skin);

    // the hose and what is left of the suit's collar
    const rub = makeRig(kit, { radial: 8 });
    const hoseRod = rub.rod(26, { radius: () => 0.0165, rings: 2, side: 8, cap: 'point', capLen: 0.05 });
    const hosePts = Array.from({ length: NH }, () => V());
    const bSkirt = rub.bone('skirt', null, [0, 0, 0]);
    {
      const K = makeGeo();
      const rag = (th) => 0.045 + 0.04 * (0.5 + 0.5 * Math.sin(th * 5 + 1)) * (0.5 + 0.5 * Math.sin(th * 13 + 2)) + 0.02 * Math.sin(th * 2 + 0.5);
      const f = (u, v, o) => { shell(u * TAU, 0.97, -0.012, o); o.y -= v * rag(u * TAU); o.x *= 1 - 0.1 * v; o.z *= 1 - 0.1 * v; };
      K.surf(f, 72, 3); K.surf(f, 72, 3, { flip: true });
      rub.solid(bSkirt, K.build());
    }
    const hoseSkin = rub.build(rubber);
    root.add(hoseSkin);

    // suckers: two rows down each arm, alternating; a cluster on each club
    const SA = 14, SC = 10, NSUCK = 8 * SA + 2 * SC;
    const cupGeo = new THREE.LatheGeometry([[0, 0.02], [0.32, 0.05], [0.6, 0.2], [0.86, 0.5], [1, 0.42], [1.02, 0.12], [0.9, -0.2], [0.6, -0.3]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 12);
    const cups = kit.instanced(cupGeo, kit.mat(kit.tint(PALETTE.bone, 0.08), { rough: 0.7 }), NSUCK);
    cups.frustumCulled = false;
    root.add(cups);

    // the eye at the faceplate: lidless, pale, a slit
    const eye = makeEye(kit, { radius: EYE_R, pupil: 'slit', seed: 17, lids: false, membrane: false,
      palette: { iris: blend(PALETTE.bone, PALETTE.amber, 0.3), sclera: blend(fleshHex, PALETTE.bone, 0.25), skin: fleshHex } });
    eye.group.matrixAutoUpdate = false;
    root.add(eye.group);
    const qPort = Qn().setFromUnitVectors(Z, ports[0].a);

    /* ---- the script ---- */
    const E0 = 0.25, SL0 = 0.22;      // at rest: how far the eye is pressed to the glass, the hose's slack
    const yank = (o) => (D172 ? [o] : []);
    const script = makeBeats({
      init: { fly: 0, grow: 0, face: 0, tip: 0, press: E0, dil: 0.2, slack: SL0, ext: 0, curl: 0, coil: 0, reach: 0 },
      beats: [
        // the eye comes up to the glass
        { at: 0.15, dur: 0.45, how: 'smooth', set: { press: 1, dil: 0.7 }, cue: ['wet', { strength: 0.4, bulk: 0.4 }], cueAt: 0.3 },
        // it drifts out through the door on its hose, leaning into the move, and turns to the viewer
        { at: T_OUT, dur: 2.0, how: 'smooth', set: { fly: 1 }, cue: ['creak', { strength: 0.5, bulk: 0.8 }], cueAt: 0.1 },
        { at: T_OUT, dur: 0.8, how: 'smooth', set: { tip: 1 } },
        { at: T_OUT, dur: 1.5, how: 'smooth', set: { slack: 0.12 } },
        { at: 1.25, cue: ['scrape', { strength: 0.4, bulk: 0.7 }] },
        { at: 1.6, dur: 1.4, how: 'smooth', set: { face: 1 } },
        { at: T_GROW, dur: 1.5, how: 'smooth', set: { grow: 1 } },
        { at: 2.2, dur: 1.0, how: 'smooth', set: { tip: 0 } },
        // the tentacles are let down
        { at: T_EXT, dur: 1.6, how: 'smooth', set: { ext: 1 }, cue: ['wet', { strength: 0.5, bulk: 0.6 }], cueAt: 0.4 },
        // it hangs: a curl runs down one arm, a tip coils, a club lifts towards the viewer
        { at: 3.3, dur: 1.6, how: 'creep', set: { curl: 1 }, cue: ['tick', { strength: 0.3, bulk: 0.3, minor: true }], cueAt: 0.5 },
        { at: 3.6, dur: 0.5, how: 'smooth', set: { coil: 1 } },
        { at: 4.5, dur: 0.6, how: 'smooth', set: { coil: 0 } },
        { at: 3.9, dur: 0.9, how: 'smooth', set: { reach: 1 }, cue: ['wet', { strength: 0.3, bulk: 0.3, minor: true }], cueAt: 0.6 },
        { at: 5.0, dur: 0.3, how: 'smooth', set: { reach: 0 } },
        // the hose draws taut and yanks it back and up; the limbs are left behind and follow
        ...yank({ at: T_TAUT, dur: 0.5, how: 'smooth', set: { slack: 0.05 }, cue: ['creak', { strength: 0.7, bulk: 0.9 }], cueAt: 0.3 }),
        ...(D122 ? [] : [{ at: 5.0, hold: 0.35 }]),
        ...yank({ at: T_YANK, dur: 0.14, how: 'smooth', set: { press: 0.3, dil: 0.1 }, cue: ['snap', { strength: 0.9, bulk: 0.9 }], cueAt: 0.06 }),
        ...yank({ at: T_YANK + 0.17, cue: ['thud', { strength: 0.6, bulk: 0.8 }] }),
        ...yank({ at: T_YANK + 0.15, dur: 0.5, how: 'smooth', set: { slack: 0.3 } }),
        { at: 5.9, dur: 0.4, how: 'smooth', set: { press: 1, dil: 0.9 } },
        // hauled home in two pulls, shrinking, drawing its tentacles up
        { at: 6.3, dur: 0.7, how: 'smooth', set: { grow: 0, ext: 0 } },
        { at: 6.3, dur: 0.3, how: 'smooth', set: { slack: 0.04 } },
        { at: T_HOME, dur: 0.5, how: 'smooth', set: { fly: 0.5 }, cue: ['creak', { strength: 0.6, bulk: 0.8 }], cueAt: 0.02 },
        { at: 6.6, dur: 1.0, how: 'smooth', set: { face: 0 } },
        { at: 6.63, cue: ['wet', { strength: 0.5, bulk: 0.6 }] },
        { at: 6.86, cue: ['creak', { strength: 0.5, bulk: 0.7 }] },
        { at: 7.05, dur: T_IN - 7.05, how: 'smooth', set: { fly: 0 } },
        { at: 7.02, cue: ['scrape', { strength: 0.45, bulk: 0.7 }] },
        // the limbs are dragged in over the sill after it
        { at: 7.57, cue: ['wet', { strength: 0.35, bulk: 0.4, minor: true }] },
        { at: 7.7, cue: ['tick', { strength: 0.3, bulk: 0.3, minor: true }] },
        { at: 7.5, dur: 0.6, how: 'smooth', set: { press: E0, dil: 0.2, slack: SL0 } },
        { at: T_IN - 0.05, cue: ['thud', { strength: 0.4, bulk: 0.6 }] },
      ],
    });
    const clock = script.holds.length ? M.freeze(script.holds.map(([at, f]) => [at, f, 0])) : (t) => t;

    /* ---- where the helmet is: a pure function of time ---- */
    const IN = V(...REST), OUT = V(0, 0, 2), HOUT = V(0, 0, 2), ANC = V(...ANCHOR), toCam = V(), pull = V();
    const qa = Qn();
    let SF = S0;
    const body = { P: V(...REST), q: Qn(), S: S0, hang: 0 }, simB = { P: V(...REST), q: Qn(), S: S0, hang: 0 };
    function place(tt, B, press) {
      const ct = clock(tt), g = (ch) => script.get(ch, ct);
      const fly = g('fly');
      stage.route(fly, IN, HOUT, B.P);
      const hang = sm(clamp01((B.P.z - 0.3) / 0.8));
      B.hang = hang;
      B.S = lerp(S0, SF, g('grow') * hang);
      // through the opening it goes by the folded boards, close enough for the corselet's rim to brush them
      if (fly > 0 && fly < 1) { const dz = (B.P.z - 0.05) / 0.3; B.P.x -= 0.2 * Math.exp(-dz * dz) * Math.sin(Math.PI * fly) ** 0.5; }
      // before it sets off it is already stirring on its hose
      const stir = sm(clamp01(ct / 0.12)) * (1 - sm(clamp01((ct - T_OUT) / 0.6)));
      if (stir > 0) { B.P.y += 0.02 * stir * Math.sin((TAU * ct) / 1.1); B.P.x += 0.012 * stir * Math.sin((TAU * ct) / 1.7); }
      // it never hangs dead still: a slow bob and drift on real time (D122.17; the alternative runs it on the script's clock)
      const bt = D122 ? tt : ct;
      B.P.x += 0.05 * hang * wave(bt, 5.3, 0.1); B.P.y += 0.06 * hang * wave(bt, 4.1, 0.4); B.P.z += 0.03 * hang * wave(bt, 6.1, 0.2);
      // the yank: along the hose, in about 0.12 s, then it swings back under it and the swing dies
      let yk = 0;
      const ty = ct - T_YANK;
      if (D172 && ty > 0) yk = sm(clamp01(ty / 0.13)) * Math.exp(-2.1 * ty) * Math.cos((TAU * ty) / 2.1) * (1 - sm(clamp01((ct - 6.2) / 0.9)));
      if (yk !== 0) { pull.subVectors(ANC, B.P).normalize(); pull.y += 0.35; B.P.addScaledVector(pull, 0.3 * B.S * yk * hang); }
      if (B.P.z < 0.5 && fly > 0) kit.keepOut(B.P, 0.25 * B.S, press);
      toCam.subVectors(stage.cam.pos, B.P).normalize();
      const face = g('face') * hang;
      const yaw = face * Math.atan2(toCam.x, toCam.z) + 0.2 * hang * wave(bt, 7.3, 0);
      const pitch = 0.16 * g('tip') - 0.5 * face * Math.asin(Math.max(-1, Math.min(1, toCam.y))) + 0.05 * hang * wave(bt, 4.7, 0.3) - 0.55 * yk * hang;
      const roll = 0.07 * hang * wave(bt, 5.9, 0.6) + 0.22 * yk * hang;
      B.q.setFromAxisAngle(Y, yaw).multiply(qa.setFromAxisAngle(X, pitch)).multiply(qa.setFromAxisAngle(Z, roll));
      return ct;
    }

    /* ---- the limbs and the hose: one XPBD solver ---- */
    const RAD = new Float64Array(NP);
    for (const l of limbs) for (let i = 0; i < l.n; i++) RAD[l.o + i] = l.rad(i / (l.n - 1));
    for (let i = 0; i < NH; i++) RAD[HO + i] = 0.0165;
    function rigSim(warm) {
      const sim = makeXPBD(NP, { step: 1 / 120, sub: 2, warm, damping: 0.012, gravity: [0, -3, 0] });
      const cons = [];
      for (const l of limbs) {
        for (let i = 0; i < l.n - 1; i++) cons.push({ c: sim.distance(l.o + i, l.o + i + 1, l.seg, 0), base: l.seg, tent: l.tent });
        for (let i = 0; i < l.n - 2; i++) cons.push({ c: sim.bend(l.o + i, l.o + i + 2, 2 * l.seg * 0.99, lerp(l.tent ? 1.5e-3 : 2e-4, 8e-3, Math.pow(i / (l.n - 3), 0.7))), base: 2 * l.seg * 0.99, tent: l.tent });
        sim.w[l.o] = 0; sim.w[l.o + 1] = 0;
      }
      const hose = [], hbend = [];
      for (let i = 0; i < NH - 1; i++) hose.push(sim.distance(HO + i, HO + i + 1, 0.1, 0));
      for (let i = 0; i < NH - 2; i++) hbend.push(sim.bend(HO + i, HO + i + 2, 0.2, 4e-3));
      sim.w[HO] = 0; sim.w[HO + NH - 1] = 0;
      /** rest lengths for a body of size S, tentacles paid out by `ext`, the hose from `from` with `slack` */
      sim.fit = (S, ext, from, slack) => {
        const kt = lerp(1, TEN_OUT, ext);
        for (const k of cons) k.c.rest = k.base * S * (k.tent ? kt : 1);
        const seg = (from.distanceTo(ANC) * (1 + slack)) / (NH - 1);
        for (const c of hose) c.rest = seg;
        for (const c of hbend) c.rest = 2 * seg * 0.98;
      };
      return sim;
    }
    const hoseAt = (B, out) => out.copy(HOSE_AT).multiplyScalar(B.S).applyQuaternion(B.q).add(B.P);
    // the rest: found once, by letting the limbs hang from the helmet at home until they are still
    const RL = Array.from({ length: NP }, () => V());   // limbs: helmet units, in the helmet's frame; hose: door space, less the straight line
    {
      const home = { P: V(...REST), q: Qn(), S: S0 }, ha = hoseAt(home, V());
      const guess = (tt, Xo) => {
        for (const l of limbs) for (let i = 0; i < l.n; i++) {
          t1.copy(l.base).addScaledVector(l.dir, i * l.seg).multiplyScalar(S0).add(home.P);
          Xo[3 * (l.o + i)] = t1.x; Xo[3 * (l.o + i) + 1] = t1.y; Xo[3 * (l.o + i) + 2] = t1.z;
        }
        for (let i = 0; i < NH; i++) { t1.copy(ha).lerp(ANC, i / (NH - 1)); Xo[3 * (HO + i)] = t1.x; Xo[3 * (HO + i) + 1] = t1.y; Xo[3 * (HO + i) + 2] = t1.z; }
      };
      const sim = rigSim(9);
      sim.advance(9, guess, () => sim.fit(S0, 0, ha, SL0), (i, v) => { const r = RAD[i] * (i < HO ? S0 : 1); if (v.y < floorY + r) v.y = floorY + r; if (v.y > -floorY - r) v.y = -floorY - r; });
      for (let i = 0; i < HO; i++) RL[i].set(sim.x[3 * i], sim.x[3 * i + 1], sim.x[3 * i + 2]).sub(home.P).divideScalar(S0);
      for (let i = 0; i < NH; i++) RL[HO + i].set(sim.x[3 * (HO + i)], sim.x[3 * (HO + i) + 1], sim.x[3 * (HO + i) + 2]).sub(t1.copy(ha).lerp(ANC, i / (NH - 1)));
    }
    /** the rest pose carried by a body at B: limbs rigid with the helmet, the hose its resting sag on the line to the anchor */
    const restAt = (B, i, out) => {
      if (i < HO) return out.copy(RL[i]).multiplyScalar(B.S).applyQuaternion(B.q).add(B.P);
      return hoseAt(B, out).lerp(ANC, (i - HO) / (NH - 1)).add(RL[i]);
    };
    const sim = rigSim(0.8);
    const pose = (tt, Xo) => {
      place(tt, simB, 0);
      for (let i = 0; i < NP; i++) { restAt(simB, i, t1); Xo[3 * i] = t1.x; Xo[3 * i + 1] = t1.y; Xo[3 * i + 2] = t1.z; }
    };
    const hc = V();
    const drive = (tt) => {
      const ct = clock(tt);
      sim.fit(simB.S, script.get('ext', ct), hoseAt(simB, t1), script.get('slack', ct));
    };
    const collide = (i, v) => {
      if (sim.w[i] === 0) return;
      const hoseP = i >= HO, r = RAD[i] * (hoseP ? lerp(simB.S, S0, (i - HO) / (NH - 1)) : simB.S);
      kit.keepOut(v, r, 0);
      if (hoseP) return;
      // out of the bonnet and the corselet (two balls)
      for (let k = 0; k < 2; k++) {
        hc.set(0, k ? -0.13 : 0, 0).multiplyScalar(simB.S).applyQuaternion(simB.q).add(simB.P);
        const rr = (k ? 0.185 : 0.17) * simB.S + r, dx = v.x - hc.x, dy = v.y - hc.y, dz = v.z - hc.z, d = Math.hypot(dx, dy, dz);
        if (d < rr && d > 1e-6) { const s = rr / d; v.x = hc.x + dx * s; v.y = hc.y + dy * s; v.z = hc.z + dz * s; }
      }
    };

    // the limbs keep out of each other
    const collar = { c: crownW, r: 0.08 };
    const chains = makeChains({ margin: 0.008, iterations: 12, tip: 0.5, collar, ramp: 0.03, carry: 0.1 });
    for (const l of limbs) l.chain = chains.add({ pts: l.pts, radius: (c) => RAD[l.o + c] * body.S / Math.sqrt(l.stretch), give: (c) => clamp01((c - 1) / (l.n - 2)) });

    /* ---- sound: at most 7 cues in any second, 5 for the minor ones ---- */
    const heard = [];
    let now = 0, prevT = -1;
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: body.P });
    }

    /* ---- state ---- */
    const follow = kit.follow({ hold: 0.4, cut: 0.8, rate: 1.1 });
    let woke = null, lastWoke = null;
    const v1 = V(), v2 = V(), v3 = V(), camW = V(), side = V(), eyeP = V(), qE = Qn(), mI = new THREE.Matrix4(), one = V(1, 1, 1);
    const HP = [[0, 0.15, 0], [0.15, 0, 0.03], [-0.15, 0, 0.03]];
    root.userData.parts = [
      { name: 'helmet', objects: [helm, glass, eye.group], probe: () => HP.map((p) => { v1.set(...p).multiplyScalar(body.S).applyQuaternion(body.q).add(body.P); return [v1.x, v1.y, v1.z, 0.02 * body.S]; }) },
      ...limbs.map((l) => ({ name: l.name, group: l.group, objects: [skin], probe: () => l.pts.map((p, c) => [p.x, p.y, p.z, RAD[l.o + c] * body.S]) })),
      { name: 'hose', objects: [hoseSkin], probe: () => hosePts.map((p) => [p.x, p.y, p.z, 0.0165 * S0]) },
    ];
    root.userData.chains = () => limbs.map((l) => ({ name: l.name, collar: [crownW.x, crownW.y, crownW.z, crownW.x, crownW.y, crownW.z, collar.r],
      pts: l.rod.points.map((p, c, a) => [p.x, p.y, p.z, l.rod.frameAt(c / (a.length - 1)).r]) }));
    let probe = {};
    root.userData.probe = () => probe;

    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const K = staticPose ? 1 : Math.max(sm(clamp01(s.settle || 0)), fs), live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) : 0;
        const t = staticPose ? 0 : s.t, wt = s.t || 0;
        const sounding = !staticPose && !woke && fs < 0.5 && (s.settle || 0) < 1;
        const presenting = s.phase === 'present' && !woke && fs === 0;
        now = t;
        if (t < prevT) prevT = -1;
        stage.view();

        // ---- where it may hang and how large (D171)
        const SBIG = D171 ? 2.6 : 1.5;
        stage.toward(stage.cam.pos.length() - (RB * SBIG + 0.3), OUT);
        stage.safe(OUT, RB * SBIG, OUT);
        SF = Math.max(S0, Math.min(SBIG, stage.maxScale(OUT, RB)) * stage.fitView(OUT, RB));
        HOUT.set(OUT.x, OUT.y - BALL_Y * SF, OUT.z);

        // ---- the helmet
        const ct = place(t, body, presenting ? 0.7 : 0);
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const g = (ch) => script.get(ch, ct);
        const B = body;
        if (Wk) {
          // woken: it turns a little towards the pointer and lifts on its hose
          B.q.multiply(qa.setFromAxisAngle(Y, 0.3 * Wk.yaw * wl)).multiply(qa.setFromAxisAngle(X, -0.2 * Wk.pitch * wl));
          B.P.y += 0.012 * wl * (1 + wave(wt, 3.7, 0));
        }
        uOut.value = B.hang;
        helmG.position.copy(B.P); helmG.quaternion.copy(B.q); helmG.scale.setScalar(B.S);
        crownW.set(0, CROWN_Y, 0).multiplyScalar(B.S).applyQuaternion(B.q).add(B.P);
        downW.set(0, -1, 0);
        collar.r = 0.11 * B.S;   // the crown, where the arm bases are joined: to just past each arm's first free point

        // ---- limbs and hose: the solver while it performs, eased into the rest it carries as it settles
        const Xs = live > 0 ? sim.advance(t, pose, drive, collide) : null;
        const life = Math.max(live, wl);
        for (const l of limbs) {
          for (let i = 0; i < l.n; i++) {
            const p = restAt(B, l.o + i, l.pts[i]);
            if (Xs) { const q = 3 * (l.o + i); p.set(lerp(p.x, Xs[q], live), lerp(p.y, Xs[q + 1], live), lerp(p.z, Xs[q + 2], live)); }
            if (wl > 0 && i > 1) {
              // woken: a slow sway, each limb a little after the last, larger towards the tip
              const u = i / (l.n - 1), a = 0.02 * B.S * wl * u * u;
              p.x += a * Math.sin(TAU * (wt / 3.3) - 2.4 * u + l.o * 0.37); p.z += 0.6 * a * Math.sin(TAU * (wt / 4.1) - 2 * u + l.o * 0.23);
            }
          }
        }
        for (let i = 0; i < NH; i++) {
          const p = restAt(B, HO + i, hosePts[i]);
          if (Xs) { const q = 3 * (HO + i); p.set(lerp(p.x, Xs[q], live), lerp(p.y, Xs[q + 1], live), lerp(p.z, Xs[q + 2], live)); }
        }
        // ---- the small life on top of the hang
        if (life > 0) {
          toCam.subVectors(stage.cam.pos, B.P).normalize();
          // a curl travels down one arm (woken: over and over, slowly)
          const cu = Wk ? (wt / 2.6) % 1 : g('curl');
          const ca = 0.05 * B.S * Math.sin(Math.PI * cu) * (Wk ? wl : live), A = limbs[2];
          if (ca > 0) for (let i = 2; i < A.n; i++) { const d = (i / (A.n - 1) - cu) / 0.2; A.pts[i].addScaledVector(toCam, ca * Math.exp(-d * d)); A.pts[i].y += 0.5 * ca * Math.exp(-d * d); }
          // the tip of another coils up
          const co = (Wk ? 0.5 + 0.5 * wave(wt, 4.4, 0.2) : g('coil')) * (Wk ? wl : live), C = limbs[5];
          if (co > 0) {
            side.crossVectors(toCam, Y).normalize();
            for (let i = C.n - 4; i < C.n; i++) {
              const k = i - (C.n - 5);
              v1.subVectors(C.pts[i], C.pts[i - 1]).applyAxisAngle(toCam, 0.75 * co * k);
              v2.copy(C.pts[i - 1]).add(v1);
              for (let j = C.n - 1; j >= i; j--) C.pts[j].add(v3.subVectors(v2, C.pts[i]));
            }
          }
          // one club lifts towards the viewer
          const re = (Wk ? 0 : g('reach')) * live, Tn = limbs[8];
          if (re > 0) for (let i = 2; i < Tn.n; i++) { const u = i / (Tn.n - 1); Tn.pts[i].addScaledVector(toCam, 0.3 * B.S * re * u * u); Tn.pts[i].y += 0.22 * B.S * re * u * u * u; }
        }
        if (live > 0.02 || wl > 0.02) chains.solve(t, (ch, c, p) => { if (c > 1) kit.keepOut(p, ch.radius(c), 0); });
        // last word to the calendar: no limb is left in a board by the push of another
        if (live > 0.02) for (const l of limbs) for (let i = 2; i < l.n; i++) kit.keepOut(l.pts[i], l.chain.radius(i) * 1.2 + 0.004, 0);
        // the hose lies over the lip of the opening, never through it, and under the room's ceiling
        if (live > 0.02) for (let pass = 0; pass < 3; pass++) for (let i = 1; i < NH - 1; i++) {
          const p = hosePts[i], r = 0.0165 * lerp(B.S, S0, i / (NH - 1)) * 1.5 + 0.02;
          kit.keepOut(p, r, 0);
          if (p.z < 0 && p.y > -floorY - r) p.y = -floorY - r;
          // and out of the bonnet and the corselet it leads from
          if (i > 1) for (let k = 0; k < 2; k++) {
            hc.set(0, k ? -0.13 : 0, 0).multiplyScalar(B.S).applyQuaternion(B.q).add(B.P);
            const rr = (k ? 0.185 : 0.165) * B.S + r, dx = p.x - hc.x, dy = p.y - hc.y, dz = p.z - hc.z, d = Math.hypot(dx, dy, dz);
            if (d < rr && d > 1e-6) p.set(hc.x + (dx * rr) / d, hc.y + (dy * rr) / d, hc.z + (dz * rr) / d);
          }
        }
        // the tips brush what they pass on the way through the door
        if (presenting && B.P.z < 0.9 && g('fly') > 0) for (let k = 0; k < limbs.length; k += 3) { const l = limbs[k]; v1.copy(l.pts[l.n - 2]); kit.keepOut(v1, 0.03 * B.S, 0.5); }

        // ---- the skins
        for (const l of limbs) {
          let len = 0;
          for (let i = 1; i < l.n; i++) len += l.pts[i].distanceTo(l.pts[i - 1]);
          l.stretch = Math.max(0.6, len / (l.len * B.S));
          const girth = B.S / Math.sqrt(l.tent ? l.stretch : Math.max(1, l.stretch));
          cur = l;
          l.rod.set(l.pts, { girth: () => girth });
        }
        const breath = 1 + 0.035 * life * wave(D122 ? (Wk ? wt : t) : ct, 3.4, 0);
        bMantle.position.copy(B.P); bMantle.quaternion.copy(B.q); bMantle.scale.setScalar(B.S * breath);
        bHead.position.copy(B.P); bHead.quaternion.copy(B.q); bHead.scale.setScalar(B.S);
        bFunnel.position.set(...FUN).multiplyScalar(B.S).applyQuaternion(B.q).add(B.P); bFunnel.quaternion.copy(B.q);
        bFunnel.scale.setScalar(B.S * (1 + 0.25 * life * Math.max(0, -wave(D122 ? (Wk ? wt : t) : ct, 3.4, 0.2))));
        rig.update();
        hoseRod.set(hosePts, { girth: (u) => lerp(B.S, S0, sm(u)) });
        bSkirt.position.copy(B.P); bSkirt.quaternion.copy(B.q); bSkirt.scale.setScalar(B.S);
        rub.update();

        // ---- suckers
        let j = 0;
        for (const l of limbs) {
          const n = l.tent ? SC : SA;
          for (let k = 0; k < n; k++, j++) {
            const rowN = k & 1, pair = k >> 1;
            const u = l.tent ? 0.76 + ((pair + 0.5 * rowN) / (n / 2)) * 0.2 : 0.14 + ((pair + 0.5 * rowN) / (n / 2)) * 0.78;
            const fr = l.rod.frameAt(u);
            v1.copy(fr.x).applyAxisAngle(fr.t, rowN ? 0.45 : -0.45);
            const sz = fr.r * (l.tent ? 0.36 : 0.42);
            v2.copy(fr.p).addScaledVector(v1, fr.r * 0.84);
            qE.setFromUnitVectors(Y, v1);
            mI.compose(v2, qE, v3.set(sz, sz * 0.55, sz));
            cups.setMatrixAt(j, mI);
          }
        }
        cups.instanceMatrix.needsUpdate = true;

        // ---- the eye: back in the flesh at rest, up against the glass when it looks
        {
          const press = Math.max(g('press'), wl), d = lerp(0.064, 0.09, press);
          eyeP.copy(ports[0].a).multiplyScalar(d * B.S).applyQuaternion(B.q).add(B.P);
          qE.copy(B.q).multiply(qPort);
          eye.group.matrix.compose(eyeP, qE, v3.setScalar(B.S));
          eye.group.matrixWorldNeedsUpdate = true; eye.group.updateMatrixWorld(true);
          eye.setPupil(Math.max(g('dil'), 0.8 * wl));
          if (Wk) eye.aim(root.localToWorld(camW.set(Wk.yaw * 2, Wk.pitch * 2, 1.5).add(B.P)), wt, { micro: wl });
          else eye.aim(root.localToWorld(camW.copy(stage.cam.pos)), D122 ? t : ct, { micro: live });
        }

        // ---- contact with the room and sound
        if (presenting && kit.interior) {
          const fly = g('fly');
          if (fly > 0 && fly < 1 && B.P.z < -0.05) kit.interior.touch(B.P, 0.5, 0.25 * B.S);
          if (ct >= T_YANK && ct < T_YANK + 0.12 && D172) kit.interior.touch(hosePts[NH - 3], 1, 0.2);
          if (ct >= T_IN - 0.05 && ct < T_IN + 0.05) kit.interior.touch(B.P, 0.8, 0.25 * B.S);
        }
        if (sounding && pct >= 0) script.cues(pct, ct, say);
        if (!staticPose && !woke) prevT = t;
        probe = { ct, SF, S: B.S, p: [B.P.x, B.P.y, B.P.z], out: [OUT.x, OUT.y, OUT.z], hang: B.hang };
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
