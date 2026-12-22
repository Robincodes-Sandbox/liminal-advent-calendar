/* Day 24: Cthulhu (Robin, 2026-12-22).
 *
 * 1. Behind the outer door is a damp room with a small plank door in its far wall, on a chain. The thing is
 *    behind that door and far too big for it: all that shows is one eye at the crack and wet hide. It draws the
 *    door to, leans on it until the boards bow, and throws itself at it three times. The door flies to the end
 *    of its chain and holds. Tentacles get out through the gap and flap about on the door, the wall and the lip.
 * 2. It gives up. The tentacles go back in, the last one pulls the door to, and it slides away into the black.
 * 3. A tentacle comes over the calendar's top edge by the top left corner, a second round the left side, a
 *    third over the top further along. Then the whole of it heaves round the corner: head, the rest of the
 *    face tentacles, two wings, a hand on the top edge and a hand on the left edge.
 * 4. It hauls on the calendar three times (root.userData.quake, read by main.js: door 24's exception).
 * 5. It is snatched away as fast as it came. At rest it is back behind the small door, eye at the crack.
 *
 * Nothing passes through anything solid: every point of every tentacle, finger and arm goes through solid(),
 * which keeps it off the calendar's box (kit.calendar), this door's lip and boards, the wall with its doorway
 * and the leaf of the small door wherever that has swung to; the head and body travel a path that swings
 * round the box's back left edge.
 *
 * Weight: the tentacles are sprung to their pose (drag), looser towards the tip, so the ends trail what the
 * root does and swing past it when it stops. Shoves and heaves draw back before they go. */
import * as THREE from 'three';
import { uv, float, vec3, mix, smoothstep, cos, sin, fract, positionGeometry, mx_noise_float } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeEye } from './eye.js';
import { makeMaterials } from '../entities/materials.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FACE = 8, PTS = 24, SUCK = 12, RW = 6, SUB = 3, LINKS = 14, NP = 5;
// Beats 3 to 5 keep their own clock (titan time), and T_HER, T_FORM and T_VAN are in it. warp() maps the door's
// clock onto it: the swing round the corner takes 0.91 s of the door's time, not 0.65
const T_GONE = 3.7, T_HER = [4.4, 4.95, 5.5], T_FORM = 6.1, T_VAN = 8.0;
const warp = (t) => (t < 5.85 ? t + 0.25 : t < 6.76 ? 6.1 + (t - 5.85) / 1.4 : t - 0.01);
// the three goes it has at the small door (when, how hard), then giving up, pulling it to, and the clack
const BANG = [[0.78, 0.8], [1.5, 1], [2.22, 1.25]], T_QUIT = 2.95, T_PULL = 3.3, T_CLACK = 3.6;
const TH_SHUT = 0.025, TH_DIP = 0.19, TH_AJAR = 0.38, TH_LOAD = 0.33, TH_MAX = 0.5;
// the three hauls it gives the calendar (titan time, how hard)
const HEAVE = [[6.98, 1], [7.27, 0.75], [7.52, 1.15]];

export default {
  name: 'Cthulhu',
  presentFor: 9,
  replayFrom: 0.3,

  build(kit) {
    const { PALETTE, cavity, smooth, lerp, clamp01 } = kit;
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const c0 = kit.calendar();
    // the calendar's box in this door's units; door 24 is its top left corner
    const B = c0 ? { ...c0 } : { x0: -0.73, x1: 3.48, y0: -2.41, y1: 0.73, z0: -0.79, z1: 0.045 };
    const X0 = B.x0, Y1 = B.y1, Z0 = B.z0, ZF = B.z1 + 0.006;
    // a little air all round it, so nothing rests exactly on the surface
    B.x0 -= 0.012; B.x1 += 0.012; B.y0 -= 0.012; B.y1 += 0.012; B.z0 -= 0.012; B.z1 += 0.006;
    B.out = ['z1', 'x0', 'y1', 'z0'];

    /* ---- surfaces: one wet hide for all of it ---- */
    const MAT = makeMaterials(kit);
    const hide = kit.blend(PALETTE.green, PALETTE.slate, 0.6), hideHex = kit.shade(hide, 0.3);
    // slow clouds of lighter and darker, and small dark blotches, from noise; no printed dots
    const blotch = (P) => (base) => {
      const dark = smoothstep(0.08, 0.5, mx_noise_float(P.mul(vec3(7, 11, 7))));
      const cloud = mx_noise_float(P.mul(2.3)).mul(0.5).add(0.5);
      return base.mul(mix(float(1.12), float(0.6), dark)).mul(mix(float(0.78), float(1.16), cloud));
    };
    // along a tube the pattern has to ride the surface, so it is built from the tube's own coordinates
    const along = (len, girth) => { const a = uv().y.mul(Math.PI * 2); return vec3(cos(a).mul(girth), sin(a).mul(girth), uv().x.mul(len)); };
    const WET = { rough: 0.36, rim: 0.5, rimPow: 3 };
    const skin = MAT.make('wet', hideHex, { ...WET, paint: blotch(positionGeometry) });
    const armMat = MAT.make('wet', hideHex, { ...WET, under: kit.blend(kit.tint(hide, 0.25), PALETTE.bone, 0.4), paint: blotch(along(3.2, 0.16)) });
    const limbMat = MAT.make('wet', hideHex, { ...WET, paint: blotch(along(2.2, 0.2)) });
    const bulkMat = MAT.make('wet', kit.shade(hideHex, 0.1), { ...WET, rough: 0.5, paint: blotch(positionGeometry) });
    /** kit.tube winds its triangles so that the wall facing the eye is culled and the far wall shows, lit from the
     * wrong side (dark where it should be lit, the underside's colour on top). These tubes are wound the other way */
    const tubeOf = (m, o) => {
      const t = kit.tube(m, o), ix = t.geometry.index;
      for (let i = 0; i < ix.count; i += 3) { const b = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, b); }
      ix.needsUpdate = true;
      return t;
    };
    const boneMat = kit.mat(kit.tint(PALETTE.bone, 0.05), { rough: 0.7 });
    // the wing's skin: thin and lighter in the middle of each span, darker along the spars
    const wingMat = MAT.make('skin', kit.blend(hideHex, PALETTE.purple, 0.35), { side: 'double', rough: 0.6, rim: 0.6, rimPow: 2, paint: (base) => {
      const n = mx_noise_float(vec3(uv().x.mul(9), uv().y.mul(4), 3));
      const spar = smoothstep(0.3, 0.5, fract(uv().x.mul(4).add(n.mul(0.05))).sub(0.5).abs());
      return base.mul(mix(float(1.3), float(0.7), spar)).mul(n.mul(0.2).add(1));
    } });
    const plankMat = kit.mat(kit.shade(PALETTE.amber, 0.18), { rough: 0.78, print: 'rows', printScale: 46 });
    const ironMat = kit.mat(kit.shade(PALETTE.slate, 0.45), { rough: 0.5, metal: 0.45 });
    const inkMat = kit.mat(PALETTE.ink, { rough: 0.9 });

    /* ---- keeping off what is solid ---- */
    /** keep a ball (v, r) off a box; from inside it, out by the nearest of the faces the box names in `out` */
    function offBox(v, r, b) {
      const cx = Math.max(b.x0, Math.min(b.x1, v.x)), cy = Math.max(b.y0, Math.min(b.y1, v.y)), cz = Math.max(b.z0, Math.min(b.z1, v.z));
      const dx = v.x - cx, dy = v.y - cy, dz = v.z - cz, d = Math.hypot(dx, dy, dz);
      if (d >= r) return v;
      if (d > 1e-6) { const k = r / d; return v.set(cx + dx * k, cy + dy * k, cz + dz * k); }
      let m = Infinity, f = b.out[0];
      for (const n of b.out) { const e = n[1] === '1' ? b[n] - v[n[0]] : v[n[0]] - b[n]; if (e < m) { m = e; f = n; } }
      v[f[0]] = f[1] === '1' ? b[f] + r : b[f] - r;
      return v;
    }
    const keepOff = (v, r) => offBox(v, r, B);
    const inDoor = (v) => Math.abs(v.x) < w2 && Math.abs(v.y) < h2;

    // the small door in the wall (the room and the wall are the interior's: calendar/interiors.js, 'void')
    const DW = { x0: -0.17, x1: 0.27, top: 0.3, front: -0.26, back: -0.29 };
    const LW = DW.x1 - DW.x0 - 0.01, LT = 0.018, LY0 = -0.494, LY1 = DW.top - 0.006, LH = LY1 - LY0, BW = LW / NP;
    const WZ = { z0: DW.back, z1: DW.front + 0.012, y0: -h2, y1: h2 };
    const WALL = [
      { ...WZ, x0: -w2, x1: DW.x0, out: ['z1', 'z0', 'x1'] }, { ...WZ, x0: DW.x1, x1: w2, out: ['z1', 'z0', 'x0'] },
      { ...WZ, x0: DW.x0, x1: DW.x1, y0: DW.top, out: ['z1', 'z0', 'y0'] },
    ];
    const LEAF = { x0: 0, x1: LW, y0: LY0, y1: LY1, z0: -LT, z1: 0.006, out: ['z1', 'z0', 'x1'] };
    const hingeAt = V(DW.x0 + 0.004, 0, DW.front), ex = V(1, 0, 0), ez = V(0, 0, 1), lp = V();
    /** off the leaf, wherever it has swung to */
    function leafOff(v, r) {
      const ax = v.x - hingeAt.x, az = v.z - hingeAt.z;
      lp.set(ax * ex.x + az * ex.z, v.y, ax * ez.x + az * ez.z);
      const x = lp.x, y = lp.y, z = lp.z;
      offBox(lp, r, LEAF);
      if (lp.x !== x || lp.y !== y || lp.z !== z) v.set(hingeAt.x + ex.x * lp.x + ez.x * lp.z, lp.y, hingeAt.z + ex.z * lp.x + ez.z * lp.z);
    }
    /** off every solid. Inside its own door: the leaf, the wall round the doorway, then the lip, walls and boards.
     * Everywhere else, and everywhere once it is outside (beats 3 to 5), the calendar's box: nothing goes back in */
    let outside = false;
    function solid(v, r) {
      if (outside || !inDoor(v)) return keepOff(v, r);
      // the curve between two points can pass a little beyond both, so the room's back is kept at more than arm's width
      v.z = Math.max(v.z, -cavity.d + r + 0.014);
      if (v.z < DW.front + 0.32) { leafOff(v, r); for (const b of WALL) offBox(v, r, b); }
      return kit.keepOut(v, r);
    }
    /** the stretch between two points of a limb cuts the corner the points went round: push each pair off by its middle */
    const mid = V(), was = V();
    function relax(P, rOf, from = 1) {
      for (let it = 0; it < 2; it++) for (let k = from; k < P.length - 1; k++) {
        was.copy(mid.addVectors(P[k], P[k + 1]).multiplyScalar(0.5));
        solid(mid, rOf((k + 0.5) / (P.length - 1)));
        if (mid.distanceToSquared(was) < 1e-10) continue;
        mid.sub(was);
        P[k].add(mid); P[k + 1].add(mid);
      }
    }
    /** the way out from the nearest surface */
    function outward(v, o) {
      if (inDoor(v)) return o.set(0, 0, 1);
      const dx = v.x - Math.max(B.x0, Math.min(B.x1, v.x)), dy = v.y - Math.max(B.y0, Math.min(B.y1, v.y)), dz = v.z - Math.max(B.z0, Math.min(B.z1, v.z));
      const d = Math.hypot(dx, dy, dz);
      return d > 1e-5 ? o.set(dx / d, dy / d, dz / d) : o.set(0, 0, 1);
    }

    /* ---- the head ---- */
    const EYE_A = V(0.44, -0.04, 0.9).normalize(), EYE_B = V(-0.5, 0.02, 0.86).normalize();
    const rnd = kit.rng(24);
    const LUMPS = Array.from({ length: 10 }, () => ({ d: V(rnd.range(-1, 1), rnd.range(-0.5, 1), rnd.range(-0.7, 1)).normalize(), a: rnd.range(0.025, 0.065), w: rnd.range(0.02, 0.05) }));
    /** a direction to the point of the skull that way: a tall mantle swept back, a heavy brow over two deep
     * sockets, and under them the mass the tentacles grow out of */
    function skullAt(d, out) {
      const { x, y, z } = d;
      const up = smooth(0, 0.9, y), front = smooth(-0.1, 0.5, z), back = 1 - smooth(-0.5, 0.2, z);
      let r = 1;
      r += Math.exp(-(((y - 0.13) / 0.1) ** 2)) * front * (0.15 + 0.1 * Math.abs(x)) * (1 - 0.4 * Math.exp(-((x / 0.14) ** 2)));
      r -= 0.07 * Math.exp(-(((y - 0.36) / 0.11) ** 2)) * front;
      r -= 0.16 * Math.exp(-(1 - d.dot(EYE_A)) / 0.03) + 0.15 * Math.exp(-(1 - d.dot(EYE_B)) / 0.025);
      r += 0.2 * Math.exp(-(((y + 0.5) / 0.3) ** 2)) * front;
      // folds down the back of the mantle, and a few low swellings
      r += 0.022 * Math.sin(Math.atan2(x, -z) * 7 + 2.5 * y) * smooth(0.1, 0.6, y) * back;
      for (const l of LUMPS) r += 0.45 * l.a * Math.exp(-(1 - d.dot(l.d)) / (l.w * 2));
      const wide = 0.8 + 0.3 * up + (x > 0 ? 0.05 * x : 0);
      return out.set(x * wide * r, y * (0.92 + 0.42 * up) * r, z * (0.76 + 0.34 * up) * r - 0.36 * up * up);
    }
    const tv = V(), tv2 = V();
    const sg = new THREE.SphereGeometry(1, 56, 40);
    sg.rotateY(-Math.PI / 2);                       // the seam to the back
    for (let i = 0, sp = sg.attributes.position; i < sp.count; i++) { skullAt(tv.fromBufferAttribute(sp, i).normalize(), tv); sp.setXYZ(i, tv.x, tv.y, tv.z); }
    sg.computeVertexNormals();
    const H = new THREE.Group();
    H.matrixAutoUpdate = false;
    const skull = kit.mesh(sg, skin);
    H.add(skull);
    root.add(H);
    const eyeSkin = kit.shade(hide, 0.3);
    // two eyes, one the larger
    const eyes = [[EYE_A, 0.235, 3], [EYE_B, 0.195, 11]].map(([d, R, seed], i) => {
      const e = makeEye(kit, { radius: R, pupil: 'keyhole', seed, inner: i ? 1 : -1, palette: { skin: eyeSkin } });
      skullAt(d, tv);
      e.group.position.copy(tv).addScaledVector(d, -R * 0.42);
      e.group.quaternion.setFromUnitVectors(V(0, 0, 1), d);
      H.add(e.group);
      return e;
    });
    // where the face tentacles root, under the eyes: 0, 1, 2 are the three that come round the corner first
    const ROOT = [[0.28, -0.4, 0.87], [0.12, -0.7, 0.7], [0.56, -0.4, 0.73], [0.42, -0.7, 0.58], [-0.18, -0.7, 0.69], [-0.02, -0.4, 0.92], [-0.34, -0.4, 0.85], [-0.42, -0.78, 0.46]]
      .map((d) => skullAt(tv.set(...d).normalize(), V()).multiplyScalar(0.86));
    const rootOf = (i, out) => out.copy(ROOT[i]).applyMatrix4(H.matrix);
    /** a little way straight out of the face from tentacle i's root, so they part before each goes its own way */
    const fanOf = (i, len, out) => out.copy(ROOT[i]).multiplyScalar(1 + len / (ROOT[i].length() * pose.s)).applyMatrix4(H.matrix);

    const pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, s: 0.72, sq: 0 };
    function setHead(p) {
      H.position.set(p.x, p.y, p.z);
      H.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ');
      H.scale.set(p.s * (1 + 0.5 * p.sq), p.s * (1 + 0.4 * p.sq), p.s * (1 - p.sq));
      H.updateMatrix();
    }
    function stare(list, holder, t) {
      const c = kit.camera();
      if (!c) { for (const e of list) e.setGaze(0.1, 0); return; }
      root.localToWorld(tv.fromArray(c.position));
      holder.updateMatrixWorld(true);
      for (const e of list) e.aim(tv, t);
    }

    /* ---- the face tentacles ---- */
    const cupGeo = new THREE.LatheGeometry([[0, 0.02], [0.32, 0.05], [0.6, 0.2], [0.86, 0.5], [1, 0.42], [1.02, 0.12], [0.9, -0.2], [0.6, -0.3]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 12);
    const cups = kit.instanced(cupGeo, boneMat, FACE * SUCK);
    cups.frustumCulled = false;
    root.add(cups);
    const ten = [...Array(FACE)].map((_, i) => {
      // fl: the swelling where it grows out of the face (outside only; behind the small door the roots are out of sight)
      const r0 = i < 3 ? 0.105 : 0.075, rad = (u, fl = 0) => r0 * Math.pow(1 - u, 0.85) + 0.007 + fl * r0 * 0.35 * Math.exp(-u / 0.07);
      const tube = tubeOf(armMat, { segments: i < 3 ? 44 : 32, radial: i < 3 ? 12 : 8, radius: rad, under: true });
      tube.visible = false;
      root.add(tube);
      const pts = () => [...Array(PTS)].map(() => V());
      return { tube, rad, k: 1, fl: 0, key: 1, ph: 1.7 * i + 0.4, rate: 4.3 + 0.37 * ((i * 5) % 4), P: pts(), S: pts(), Vv: pts(), W: [...Array(9)].map(() => V()), was: 0, live: false, g: 0 };
    });
    const hideTen = (tn) => { tn.tube.visible = false; tn.live = false; };
    function crAt(W, n, s, out) {
      const i = Math.max(0, Math.min(n - 2, Math.floor(s))), f = s - i, f2 = f * f, f3 = f2 * f;
      const a = W[Math.max(0, i - 1)], b = W[i], c = W[i + 1], d = W[Math.min(n - 1, i + 2)];
      const w = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 + (3 * p1 - p0 - 3 * p2 + p3) * f3);
      return out.set(w(a.x, b.x, c.x, d.x), w(a.y, b.y, c.y, d.y), w(a.z, b.z, c.z, d.z));
    }
    const nv = V(), sd = V(), dr = V();
    /** Follow-through. Each point is on a spring to where the pose puts it, stiff at the root and loose at the tip,
     * a little under-damped: the end trails what the root does, and swings on past it when the root stops. It is
     * never more than `slack` behind. DT is the frame's time; with none (at rest) the tentacle is its pose */
    let DT = 0;
    function drag(tn, slack) {
      const P = tn.P, S = tn.S, Vv = tn.Vv;
      if (!tn.live || !(DT > 0) || DT > 0.12) {
        for (let k = 0; k < PTS; k++) { S[k].copy(P[k]); Vv[k].set(0, 0, 0); }
        tn.live = DT > 0;
        return;
      }
      const steps = Math.ceil(DT / 0.012), h = DT / steps;
      for (let k = 1; k < PTS; k++) {
        const a = smooth(0.12, 0.8, k / (PTS - 1)), s = S[k], v = Vv[k], p = P[k];
        if (a <= 0) { s.copy(p); continue; }
        const w = lerp(46, 15, a), c = 0.84 * w;
        for (let n = 0; n < steps; n++) {
          v.x += ((p.x - s.x) * w * w - c * v.x) * h; v.y += ((p.y - s.y) * w * w - c * v.y) * h; v.z += ((p.z - s.z) * w * w - c * v.z) * h;
          s.addScaledVector(v, h);
        }
        const lim = slack * a, d = s.distanceTo(p);
        if (d > lim) { s.lerp(p, 1 - lim / d); v.multiplyScalar(0.7); }
        p.copy(s);
      }
    }
    /** lay a tentacle along the first g of its n waypoints; the outer part lifts off the surface and wanders */
    function lay(tn, n, g, t, lift, sway, from = 0.5, slack = 0.12) {
      const span = (n - 1) * g, P = tn.P, rOf = (u) => tn.rad(u) * tn.k * 1.1 + 0.008;
      tn.g = g;
      for (let k = 0; k < PTS; k++) {
        const u = k / (PTS - 1), p = crAt(tn.W, n, span * u, P[k]);
        if (!k) continue;
        const a = smooth(from, 1, u);
        if (a > 0) {
          outward(p, nv);
          sd.crossVectors(nv, dr.subVectors(p, P[k - 1]));
          // across the limb and along the surface. Where the limb points straight off the surface there is no such
          // way, and dividing by the cross product's own length made the tip flick from side to side there
          const l = dr.length();
          p.addScaledVector(nv, lift * a * a);
          if (l > 1e-5) p.addScaledVector(sd, (sway * a * kit.noise1(t * tn.rate * 0.32 + u * 1.7, 30 + tn.ph)) / l);
        }
      }
      drag(tn, slack);
      for (let k = 1; k < PTS; k++) solid(P[k], rOf(k / (PTS - 1)));
      relax(P, rOf);
      for (let k = 1; k < PTS; k++) solid(P[k], rOf(k / (PTS - 1)));
      setTube(tn);
    }
    function setTube(tn) {
      const key = tn.k + 10 * tn.fl;
      if (Math.abs(key - tn.key) > 0.002) { const k = tn.k, fl = tn.fl; tn.tube.setRadius((u) => tn.rad(u, fl) * k); tn.key = key; }
      tn.tube.visible = true;
      tn.tube.setPoints(tn.P);
      // pale and suckered on the side that faces the calendar
      const U = tn.tube.under, seg = U.length - 1;
      for (let i = 0; i <= seg; i++) U[i].copy(outward(tn.tube.frameAt(i / seg).p, nv)).negate();
    }
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), sc = V(), at = V(), uR = V(), out3 = V(), UP = V(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
    function placeCups() {
      let n = 0;
      for (const tn of ten) for (let j = 0; j < SUCK; j++, n++) {
        if (!tn.tube.visible) { cups.setMatrixAt(n, ZERO); continue; }
        const pair = j >> 1, row = j & 1, u = 0.26 + ((pair + 0.5 * row) / (SUCK / 2)) * 0.64;
        const fr = tn.tube.frameAt(u), i = Math.round(u * (tn.tube.under.length - 1)), uU = tn.tube.under[i];
        uR.crossVectors(fr.t, uU);
        if (uR.lengthSq() < 1e-8) { cups.setMatrixAt(n, ZERO); continue; }
        uR.normalize();
        out3.copy(uU).multiplyScalar(Math.cos(0.5)).addScaledVector(uR, row ? Math.sin(0.5) : -Math.sin(0.5)).normalize();
        const size = fr.r * 0.4;
        q4.setFromUnitVectors(UP, out3);
        cups.setMatrixAt(n, m4.compose(at.copy(fr.p).addScaledVector(out3, fr.r * 0.84), q4, sc.set(size, size * 0.55, size)));
      }
      cups.instanceMatrix.needsUpdate = true;
    }

    /* ---- the small door: five planks on two iron straps, a lock, and a chain to the wall ---- */
    const leaf = new THREE.Group();
    leaf.position.copy(hingeAt);
    root.add(leaf);
    const leafObjects = [];
    const CH_Y = 0.01, CH_S = LW - 0.03, STAPLE = V(DW.x1 + 0.055, CH_Y, DW.front + 0.016);
    const at3 = (g, x, y, z) => { g.translate(x, y, z); return g; };
    const planks = [...Array(NP)].map((_, i) => {
      const g = new THREE.Group(), h = LH - 0.006 * ((i * 7) % 3), last = i === NP - 1;
      const wood = at3(new THREE.BoxGeometry(BW - 0.004, h, LT), 0, LY0 + h / 2, -LT / 2);
      const iron = [LY0 + 0.14, LY1 - 0.14].map((y) => at3(new THREE.BoxGeometry(last ? BW * 0.6 : BW, 0.032, 0.005), last ? -BW * 0.2 : 0, y, 0.0025));
      if (!i) for (const y of [LY0 + 0.14, LY1 - 0.14]) iron.push(at3(new THREE.CylinderGeometry(0.011, 0.011, 0.07, 10), -BW / 2, y, -LT / 2));
      if (last) {
        const lx = LW - 0.06 - BW * (i + 0.5), cx = CH_S - BW * (i + 0.5);
        iron.push(at3(new THREE.BoxGeometry(0.05, 0.085, 0.005), lx, -0.07, 0.0025), at3(new THREE.TorusGeometry(0.024, 0.0055, 6, 16), lx, -0.14, 0.008));
        // where the chain is made fast
        iron.push(at3(new THREE.BoxGeometry(0.026, 0.03, 0.005), cx, CH_Y, 0.0025), at3(new THREE.TorusGeometry(0.009, 0.003, 5, 10).rotateX(Math.PI / 2), cx, CH_Y, 0.011));
        const key = kit.mesh(at3(new THREE.BoxGeometry(0.009, 0.026, 0.002), lx, -0.064, 0.0058), inkMat);
        g.add(key); leafObjects.push(key);
      }
      const pm = kit.mesh(wood, plankMat), im = kit.mesh(mergeGeometries(iron.map((q) => q.toNonIndexed())), ironMat);
      g.add(pm, im); leafObjects.push(pm, im);
      leaf.add(g);
      return g;
    });
    const fix = kit.mesh(mergeGeometries([at3(new THREE.BoxGeometry(0.03, 0.045, 0.006), STAPLE.x, CH_Y, DW.front + 0.003), at3(new THREE.TorusGeometry(0.011, 0.003, 5, 10).rotateX(Math.PI / 2), STAPLE.x, CH_Y, STAPLE.z - 0.004)].map((q) => q.toNonIndexed())), ironMat);
    root.add(fix);
    const door = { th: TH_AJAR, strain: 0, rack: 0, d: -1, n: -1, a: 0, pr: 1 };
    const leafPt = (out, s, y, zz) => out.copy(hingeAt).addScaledVector(ex, s).addScaledVector(ez, zz).setY(y);
    /** the leaf at angle th. strain: how hard it is being leant on from behind (the planks bow, part and shudder);
     * rack: twisted on its hinges */
    function setLeaf(th, strain = 0, rack = 0, t = 0) {
      door.th = th;
      leaf.rotation.set(0, -th, 0.02 * rack);
      ex.set(Math.cos(th), 0, Math.sin(th)); ez.set(-Math.sin(th), 0, Math.cos(th));
      planks.forEach((g, i) => {
        const c = Math.PI * (i + 0.5) / NP, sh = strain * kit.noise1(t * 23 + i * 7.3, 40 + i);
        g.position.set(BW * (i + 0.5) + 0.0025 * strain * (i - 2), 0, strain * (0.011 * Math.sin(c) + 0.003 * sh));
        g.rotation.set(0.012 * strain * ((i % 2) - 0.5), -0.05 * strain * Math.cos(c), 0.006 * sh);
      });
    }
    // the chain: as long as the gap at TH_MAX, so that is as far as the door goes
    const linkGeo = new THREE.TorusGeometry(0.0105, 0.0028, 5, 10); linkGeo.scale(1.45, 1, 1);
    const links = kit.instanced(linkGeo, ironMat, LINKS);
    links.frustumCulled = false;
    root.add(links);
    const chA = V(), cp = V(), cq = V(), cX = V(), cY = V(), cZ = V();
    setLeaf(TH_MAX);
    const CH_LEN = leafPt(chA, CH_S, CH_Y, 0.012).distanceTo(STAPLE) + 0.004;
    /** hung between the staple and the leaf: straight when the door is at its limit, sagging (and swinging) when not */
    function setChain(swing) {
      leafPt(chA, CH_S, CH_Y, 0.012);
      const d = chA.distanceTo(STAPLE), sag = Math.sqrt(Math.max(0, 0.375 * d * (CH_LEN - d)));
      const on = (s, o) => { const b = 4 * s * (1 - s) * sag; o.lerpVectors(STAPLE, chA, s); o.y -= b; o.z += 0.7 * b * swing; return o; };
      for (let i = 0; i < LINKS; i++) {
        const s = (i + 0.5) / LINKS;
        on(s, cp); cX.subVectors(on(s + 0.02, cq), on(s - 0.02, cZ)).normalize();
        cY.copy(UP).addScaledVector(cX, -cX.y).normalize();
        cZ.crossVectors(cX, cY);
        if (i & 1) m4.makeBasis(cX, cZ, cY.negate()); else m4.makeBasis(cX, cY, cZ);
        links.setMatrixAt(i, m4.setPosition(cp));
      }
      links.instanceMatrix.needsUpdate = true;
    }
    function setDoor(th, strain, rack, t, swing) { setLeaf(th, strain, rack, t); setChain(swing); }

    /* ---- what is behind the small door: hide filling the room, and one eye where the crack is ---- */
    const behind = new THREE.Group();
    root.add(behind);
    const EYE_D = V(0.06, -0.03, -0.445), PIV = V(-0.46, -0.05, -cavity.d + 0.008);
    const pg = new THREE.PlaneGeometry(0.95, 0.95, 30, 30);
    for (let i = 0, pp = pg.attributes.position; i < pp.count; i++) {
      let x = pp.getX(i), y = pp.getY(i);
      const rr = Math.hypot(x, y);
      if (rr > 0.6) { x *= 0.6 / rr; y *= 0.6 / rr; }
      const ax = x - EYE_D.x, ay = y - EYE_D.y, d = Math.hypot(ax, ay);
      // swollen up round the eye, sunk at the socket, creased round it
      let z = 0.2 * Math.exp(-((d / 0.36) ** 2)) - 0.07 * Math.exp(-((d / 0.085) ** 2));
      z += 0.012 * Math.sin(d * 46 + 2 * Math.sin(Math.atan2(ay, ax) * 3)) * Math.exp(-(((d - 0.2) / 0.1) ** 2));
      z += 0.02 * Math.abs(kit.noise1(x * 6 + 3, 3) * kit.noise1(y * 6 + 1, 4));
      pp.setXYZ(i, x, y, PIV.z + Math.max(0, z));
    }
    pg.computeVertexNormals();
    const patch = kit.mesh(pg, skin);
    const doorEye = makeEye(kit, { radius: 0.125, pupil: 'keyhole', seed: 3, inner: -1, palette: { skin: eyeSkin } });
    doorEye.group.position.copy(EYE_D);
    doorEye.group.quaternion.setFromUnitVectors(V(0, 0, 1), V(0.3, 0.04, 1).normalize());
    behind.add(patch, doorEye.group);
    /** pr: how much of it is there (it comes and goes off to the left, into the black); press: leaning on the door */
    function setBehind(pr, press, t, wob) {
      const s = lerp(0.1, 1, pr), sz = s * (1 + 0.12 * press);
      behind.visible = patch.visible = pr > 0.1;
      behind.scale.set(s, s, sz);
      behind.position.set(PIV.x * (1 - s) + 0.008 * wob * kit.noise1(t * 2.1, 5), PIV.y * (1 - s) + 0.007 * wob * kit.noise1(t * 1.7, 9), PIV.z * (1 - sz));
      behind.updateMatrixWorld(true);
    }

    // The five that get out through the gap between the leaf's free edge and the jamb, one above another: two
    // take hold of the door, one gropes up the wall, one goes out over the lip to the right, one along the floor
    const IN = [2, 1, 3, 4, 7], IN_KIND = ['door', 'wall', 'door', 'out', 'floor'], IN_Y = [0.225, 0.105, -0.3, -0.12, -0.45], IN_DY = [-0.08, 0, 0.1, 0, 0];
    const IN_FIRST = [0, 1, 2, 0, 1], REST_G = [0.56, 0, 0.52, 0, 0];
    const gA = V(), gB = V(), gN = V();
    function inWay(tn, o) {
      const W = tn.W, y = IN_Y[o], kind = IN_KIND[o];
      W[0].set(0.43, y * 0.6, -0.5); W[1].set(0.27, y, -0.4); W[2].set(0.225, y, -0.28);
      leafPt(gA, LW, y, -LT); gB.set(DW.x1, y, DW.front + 0.012);
      W[3].lerpVectors(gA, gB, 0.5);
      gN.set(gA.z - gB.z, 0, gB.x - gA.x);
      if (gN.x <= 0.002) gN.set(0.5, 0, 0.86); else gN.normalize();
      if (kind === 'door') {
        const dy = IN_DY[o];
        leafPt(W[4], LW + 0.03, y + dy * 0.1, -0.006); leafPt(W[5], LW + 0.004, y + dy * 0.3, 0.036);
        leafPt(W[6], LW - 0.09, y + dy * 0.6, 0.03); leafPt(W[7], LW - 0.18, y + dy * 0.9, 0.03); leafPt(W[8], LW - 0.26, y + dy * 1.1, 0.03);
      } else if (kind === 'wall') {
        W[4].copy(W[3]).addScaledVector(gN, 0.06);
        W[5].set(0.345, y + 0.02, -0.2); W[6].set(0.41, y + 0.08, -0.21); W[7].set(0.445, y + 0.19, -0.21); W[8].set(0.41, y + 0.3, -0.21);
      } else if (kind === 'out') {
        W[4].copy(W[3]).addScaledVector(gN, 0.07);
        W[5].set(0.4, y, -0.12); W[6].set(0.455, y + 0.01, -0.01); W[7].set(0.57, y, ZF + 0.04); W[8].set(0.8, y - 0.07, ZF + 0.012);
      } else {
        W[4].copy(W[3]).addScaledVector(gN, 0.05); W[4].y = -0.455;
        W[5].set(0.33, -0.462, -0.13); W[6].set(0.31, -0.462, -0.03); W[7].set(0.3, -0.5, 0.09); W[8].set(0.34, -0.68, ZF + 0.02);
      }
      return 9;
    }

    /* ---- the rest of it, which only the outside sees ---- */
    const titanMeshes = [];
    const show = (list, v) => { for (const m of list) m.visible = v; };
    const tg = new THREE.SphereGeometry(1, 30, 22);
    for (let i = 0, sp = tg.attributes.position; i < sp.count; i++) {
      tv.fromBufferAttribute(sp, i).normalize();
      let r = 1 + 0.05 * Math.sin(tv.x * 7 + tv.y * 5) * Math.sin(tv.z * 6 + tv.y * 3);
      r += 0.16 * Math.exp(-(1 - tv.dot(tv2.set(0.55, 0.62, 0.1).normalize())) / 0.08) + 0.13 * Math.exp(-(1 - tv.dot(tv2.set(-0.6, 0.6, -0.1).normalize())) / 0.08);
      sp.setXYZ(i, tv.x * 0.82 * r, tv.y * r, tv.z * 0.66 * r);
    }
    tg.computeVertexNormals();
    const torso = kit.mesh(tg, bulkMat);
    root.add(torso); titanMeshes.push(torso);

    // hands: the edge each takes hold of, the way out from the surface behind that edge, and the way the fingers spread
    const clawGeo = new THREE.ConeGeometry(0.036, 0.17, 7); clawGeo.translate(0, 0.085, 0);
    const claws = kit.instanced(clawGeo, boneMat, 8);
    claws.frustumCulled = false;
    root.add(claws); titanMeshes.push(claws);
    const palmGeo = new THREE.SphereGeometry(1, 14, 10);
    const FJ = [-0.008, 0, 0.004, 0.012];   // no two fingers quite evenly set
    const GRIP = [[0.11, -0.3], [0.13, -0.05], [0.07, 0.115], [-0.14, 0.125], [-0.32, 0.07]];
    const OPEN = [[0.55, -0.75], [0.7, -0.6], [0.84, -0.42], [0.93, -0.22], [0.97, 0.0]];
    const hands = [
      { E: V(X0 + 1.95, Y1, ZF), N: V(0, 1, 0), S: V(-1, 0, 0), sh: V(0.3, 0.7, -0.25), bend: 1.1, back: 0.35 },
      { E: V(X0, Y1 - 1.9, ZF), N: V(-1, 0, 0), S: V(0, -1, 0), sh: V(0.2, -0.45, -1.0), bend: 0.55, back: 0.5 },
    ].map((h, n) => {
      h.fing = [...Array(4)].map(() => tubeOf(limbMat, { segments: 12, radial: 7, radius: (u) => 0.052 - 0.018 * u + 0.004 * Math.sin(u * 9.4) ** 2 }));
      h.F = h.fing.map(() => [...Array(5)].map(() => V()));
      h.palm = kit.mesh(palmGeo, limbMat);
      h.palm.quaternion.setFromRotationMatrix(m4.makeBasis(tv.copy(h.S).negate(), h.N, tv2.set(0, 0, 1)));
      h.palm.scale.set(0.22, 0.085, 0.2);
      h.arm = tubeOf(limbMat, { segments: 16, radial: 9, radius: (u) => 0.15 - 0.045 * u });
      h.A = [...Array(11)].map(() => V());
      h.meshes = [...h.fing, h.palm, h.arm];
      h.c0 = n * 4; h.on = false;
      root.add(...h.meshes); titanMeshes.push(...h.meshes);
      return h;
    });
    const shp = V(), elb = V(), wrs = V();
    function poseHand(h, rise, grip, torsoAt) {
      h.on = rise > 0.01;
      show(h.meshes, h.on);
      if (!h.on) { for (let j = 0; j < 4; j++) claws.setMatrixAt(h.c0 + j, ZERO); return; }
      // it comes up from behind the calendar (rise), then down onto the edge (grip)
      const dn = (rise - 1) * 1.0, df = (rise - 1) * 0.9;
      for (let j = 0; j < 4; j++) {
        const o = (j - 1.5) * 0.115 + FJ[j], P = h.F[j];
        for (let k = 0; k < 5; k++) {
          const sp = o * (1.4 - 0.35 * grip) * (1 + 0.04 * k);
          P[k].copy(h.E).addScaledVector(h.S, sp).addScaledVector(h.N, lerp(OPEN[k][0], GRIP[k][0], grip) + dn);
          P[k].z += lerp(OPEN[k][1], GRIP[k][1], grip) + df;
          keepOff(P[k], 0.062);
        }
        relax(P, () => 0.062, 0);
        h.fing[j].setPoints(P);
        dr.subVectors(P[4], P[3]).normalize();
        claws.setMatrixAt(h.c0 + j, m4.compose(P[4], q4.setFromUnitVectors(UP, dr), sc.set(1, 1, 1)));
      }
      h.palm.position.copy(h.E).addScaledVector(h.N, lerp(0.5, 0.1, grip) + dn);
      h.palm.position.z += lerp(-0.92, -0.45, grip) + df;
      keepOff(h.palm.position, 0.095);
      // the arm: from the shoulder, bent away from the calendar, to the wrist
      shp.copy(torsoAt).add(h.sh);
      wrs.copy(h.palm.position); wrs.z -= 0.2;
      elb.lerpVectors(shp, wrs, 0.5).addScaledVector(h.N, h.bend); elb.z -= h.back;
      for (let k = 0; k < 11; k++) {
        const u = k / 10, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
        h.A[k].set(a * shp.x + b * elb.x + c * wrs.x, a * shp.y + b * elb.y + c * wrs.y, a * shp.z + b * elb.z + c * wrs.z);
        if (k) keepOff(h.A[k], 0.17 - 0.045 * u);
      }
      relax(h.A, (u) => 0.17 - 0.045 * u);
      h.arm.setPoints(h.A);
    }

    // wings: an arm to a wrist, four fingers fanned from it, a membrane across them and down to the body.
    // The near one spreads behind the calendar and above its top edge, the far one up and away to the left
    const COLS = 4 * SUB + 1;
    const wings = [
      { sh: V(0.15, 0.8, -0.5), reach: V(0.75, 0.8, -0.5), ang: [1.0, 0.66, 0.32, 0.0], len: [2.0, 2.4, 2.4, 2.0], fold: 1.3, body: V(0.2, -0.6, -0.55), ph: 0 },
      { sh: V(-0.35, 0.75, -0.45), reach: V(-0.35, 0.75, -0.2), ang: [1.72, 2.12, 2.52, 2.95], len: [1.8, 2.1, 2.1, 1.8], fold: 1.85, body: V(-0.3, -0.6, -0.5), ph: 1.3 },
    ].map((w) => {
      const g = new THREE.BufferGeometry(), idx = [], uv = new Float32Array(COLS * RW * 2);
      for (let c = 0; c < COLS; c++) for (let r = 0; r < RW; r++) {
        uv[(c * RW + r) * 2] = c / (COLS - 1); uv[(c * RW + r) * 2 + 1] = r / (RW - 1);
        if (c < COLS - 1 && r < RW - 1) { const a = c * RW + r, b = a + RW; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COLS * RW * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(COLS * RW * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx);
      w.mem = kit.mesh(g, wingMat);
      w.mem.frustumCulled = false;
      w.arm = tubeOf(limbMat, { segments: 8, radial: 6, radius: (u) => 0.08 - 0.035 * u });
      w.fing = [...Array(4)].map(() => tubeOf(limbMat, { segments: 10, radial: 5, radius: (u) => 0.036 * (1 - u) + 0.008 }));
      w.A = [...Array(5)].map(() => [...Array(RW)].map(() => V()));
      w.armP = [V(), V(), V()];
      w.meshes = [w.mem, w.arm, ...w.fing];
      root.add(...w.meshes); titanMeshes.push(...w.meshes);
      return w;
    });
    const wr = V(), ws = V();
    /** un: the arm reaching out; uf(i): finger i opening, each a little after the last and a little too far before it settles */
    function poseWing(w, un, uf, t, torsoAt) {
      const on = un > 0.01;
      show(w.meshes, on);
      if (!on) return;
      ws.copy(torsoAt).add(w.sh);
      ws.z = Math.min(ws.z, Z0 - 0.25);            // wholly behind the calendar, whatever the body does
      wr.copy(ws).addScaledVector(w.reach, 0.25 + 0.75 * un);
      w.armP[0].copy(ws); w.armP[1].lerpVectors(ws, wr, 0.5); w.armP[1].y += 0.1; w.armP[2].copy(wr);
      w.arm.setPoints(w.armP);
      for (let i = 0; i < 4; i++) {
        const o = uf(i), ang = lerp(w.fold + 0.05 * (i - 1.5), w.ang[i], o) + 0.06 * un * kit.noise1(t * 0.8 + i * 0.35, 90 + w.ph) * (1 + 0.3 * i), L = w.len[i] * (0.2 + 0.8 * o);
        for (let r = 0; r < RW; r++) { const u = r / (RW - 1); w.A[i][r].set(wr.x + Math.cos(ang) * L * u, wr.y + Math.sin(ang) * L * u - 0.05 * u * u * L, wr.z - 0.12 * u * L); }
        w.fing[i].setPoints(w.A[i]);
      }
      tv.copy(torsoAt).add(w.body);
      tv.z = Math.min(tv.z, Z0 - 0.25);
      for (let r = 0; r < RW; r++) w.A[4][r].lerpVectors(ws, tv, r / (RW - 1));
      // the membrane: between each pair of spars, drawn in towards the wrist at its free edge
      const pos = w.mem.geometry.attributes.position;
      for (let c = 0; c < COLS; c++) {
        const i = Math.min(3, Math.floor(c / SUB)), f = (c - i * SUB) / SUB;
        for (let r = 0; r < RW; r++) {
          tv.lerpVectors(w.A[i][r], w.A[i + 1][r], f);
          const pull = 1 - 0.2 * Math.sin(Math.PI * f) * (r / (RW - 1));
          pos.setXYZ(c * RW + r, wr.x + (tv.x - wr.x) * pull, wr.y + (tv.y - wr.y) * pull, wr.z + (tv.z - wr.z) * pull);
        }
      }
      pos.needsUpdate = true;
      w.mem.geometry.computeVertexNormals();
    }

    // the three that come round the corner first, as offsets from the corner (x from the left edge, y from the top
    // edge, z as it is): behind the calendar while the body hides there (hid), from the face once it is out (out),
    // and where each ends up lying (end). Each leaves the face straight out first (fanOf)
    const ARCH = [1, 0.5, 0.2, 0];
    const HER = [
      { // over the top edge above its own door, the end hanging down in front of the opening
        hid: [[0.85, 0.0, Z0 - 0.3], [0.82, 0.16, Z0 - 0.06], [0.8, 0.14, -0.38], [0.8, 0.15, 0.1]],
        out: [[0.35, -0.3, 1.25], [0.6, 0.1, 0.8], [0.78, 0.22, 0.4], [0.8, 0.22, 0.2]],
        end: [[0.8, -0.1, ZF], [0.8, -0.34, 0.1], [0.84, -0.62, 0.12]], arch: [-0.8, 1] },
      { // round the left side and flat across the door below
        hid: [[-0.05, -1.5, Z0 - 0.42], [-0.16, -1.52, Z0 - 0.06], [-0.15, -1.53, -0.4], [-0.15, -1.53, 0.1]],
        out: [[-0.2, -1.3, 1.0], [-0.4, -1.45, 0.55], [-0.38, -1.52, 0.3], [-0.24, -1.53, 0.14]],
        end: [[0.12, -1.5, ZF], [0.55, -1.56, ZF], [0.95, -1.42, ZF]], arch: [-1, 0] },
      { // over the top further along, down across two doors
        hid: [[1.5, 0.0, Z0 - 0.32], [1.52, 0.16, Z0 - 0.06], [1.53, 0.15, -0.38], [1.53, 0.16, 0.1]],
        out: [[0.75, -0.55, 1.05], [1.2, 0.1, 0.8], [1.47, 0.5, 0.45], [1.5, 0.34, 0.17]],
        end: [[1.5, -0.15, ZF], [1.42, -0.6, ZF], [1.6, -0.98, ZF]], arch: [-1.4, 1.2] },
    ];
    // one of the rest lies along the frame under its own door; four hang in the air in front of the corner
    const DRAPE = { 3: [[0.3, -1.2, 0.75], [0.34, -1.27, 0.4], [0.4, -1.27, ZF], [0.6, -1.27, ZF], [0.85, -1.22, ZF]] };
    const HANG = { 4: [-1.62, 0.02], 5: [-1.85, -0.1], 6: [-2.5, -0.22], 7: [-2.0, -0.08] };
    // the body's way out: from behind the calendar, swung wide round its back left edge, to beside the corner
    const PA = V(X0 - 0.3, Y1 - 0.75, -1.64), PB = V(X0 - 2.0, Y1 - 0.4, -2.0), PC = V(X0 - 0.45, Y1 - 0.35, 0.72);
    const hp = V(), tp = V();
    // The two over the top leave the face the same way wherever the head is: their first stretch is fixed to the
    // head (where the finished pose puts it), so the head can swing round the corner without crossing them.
    const ONE = V(1, 1, 1), rigM = new THREE.Matrix4();
    const RIG = (() => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.5, -0.18, 'YXZ'));
      const inv = new THREE.Matrix4().compose(V(PC.x, PC.y, PC.z + 0.14), q, ONE).invert();
      return HER.map((d) => d.out.slice(0, 2).map((a) => V(X0 + a[0], Y1 + a[1], a[2]).applyMatrix4(inv)));
    })();
    const pulse = (x, k = 5.5) => (x < 0 ? 0 : Math.exp(-x * k));
    const easeOut = (x) => 1 - Math.pow(1 - x, 3);

    const fired = new Set();
    let lastT = 0, Q = 0;
    const once = (key, when, t) => { if (t >= when && !fired.has(key)) { fired.add(key); return t - when < 0.3; } return false; };
    const cue = (s, quiet, name, p, strength, bulk = 1) => { if (!quiet && s.cue) s.cue(name, { p, strength, bulk }); };

    const headAt = (E, out) => { const e1 = 1 - E; return out.set(e1 * e1 * PA.x + 2 * e1 * E * PB.x + E * E * PC.x, e1 * e1 * PA.y + 2 * e1 * E * PB.y + E * E * PC.y, e1 * e1 * PA.z + 2 * e1 * E * PB.z + E * E * PC.z); };
    /** how far round the corner it is at titan time t: slow away, fast through the middle, slow in */
    const arrive = (t) => { const a = clamp01((t - T_FORM) / 0.65); return Math.pow(a * a * (3 - 2 * a), 1.35); };
    /** a haul on the calendar: it draws back, then goes, and rocks to a stop */
    function heave(t) {
      let j = 0;
      for (const [th, a] of HEAVE) {
        const d = t - th;
        if (d < -0.16 || d > 0.7) continue;
        j += d < 0 ? -0.5 * a * smooth(-0.16, -0.02, d) : a * Math.exp(-6 * d) * Math.cos(12 * d) * (1 - 1.5 * Math.exp(-50 * d));
      }
      return j;
    }
    const back = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
    const clack = (c) => (c > 0 ? 0.03 * Math.exp(-11 * c) * Math.abs(Math.sin(24 * c)) : 0);

    /** beats 3 to 5: outside, at titan time t. `extra` pulls everything back out of sight (the settle, if it is cut short) */
    function titan(t, s, extra, quiet) {
      outside = true;
      behind.visible = patch.visible = false;
      const gone = (tt) => 1 - Math.max(clamp01((tt - T_VAN) / 0.4) ** 2, extra);
      const stay = gone(t), vk = 1 - stay, Ein = arrive(t), E = Ein * stay;
      headAt(E, hp);
      // the body is a moment behind the head coming, and a moment ahead of it going
      headAt(arrive(t - 0.06) * gone(t + 0.05), tp);
      tp.x -= 0.72; tp.y -= 1.2; tp.z -= 0.95;
      // it has hold of the calendar, and hauls on it
      const hold = smooth(6.78, 6.95, t) * (1 - smooth(7.7, 7.95, t)) * stay;
      const jerk = heave(t) * hold, jerkB = heave(t - 0.07) * hold;
      // it comes to rest past where it stops, and rocks back; the body after the head
      const tau = t - (T_FORM + 0.65), rock = (x) => (x > 0 ? Math.exp(-x * 4.5) * Math.sin(x * 10) * stay : 0), land = rock(tau), landB = rock(tau - 0.09);
      const loom = smooth(6.9, 7.6, t) * stay, wind = smooth(7.72, 8, t) * stay;
      pose.x = hp.x - 0.05 * jerk; pose.y = hp.y - 0.06 * land + 0.03 * jerk; pose.z = hp.z + 0.1 * land + 0.14 * loom + 0.09 * jerk;
      pose.yaw = 0.5; pose.pitch = 0.12 + 0.06 * loom + 0.07 * land - 0.05 * jerk;
      pose.roll = -0.18 * E + 0.05 * jerk + 0.015 * kit.noise1(t * 1.3, 21) * stay; pose.s = 0.72; pose.sq = 0;
      setHead(pose);
      H.visible = skull.visible = torso.visible = E > 0.004;
      torso.position.set(tp.x - 0.04 * jerkB, tp.y - 0.08 * landB + 0.03 * jerkB - 0.07 * wind, tp.z + 0.08 * landB + 0.1 * jerkB - 0.05 * wind);
      torso.rotation.set(0.1 + 0.05 * jerkB + 0.06 * landB, 0.3, -0.12 + 0.05 * jerkB);
      for (const e of eyes) { e.setLids(lerp(0.75, 1, Math.min(1, Math.max(pulse(tau, 2), Math.abs(jerk)))) * (1 - 0.35 * wind)); e.setPupil(0.2); }
      if (H.visible) stare(eyes, H, t);

      Q = 0;
      // the three round the corner
      const c = smooth(0.1, 0.9, E);
      // the third lets go while the body swings (where it holds is in the way of the first) and takes hold again after
      const rel = 1 - 0.7 * smooth(0.02, 0.22, E) * (1 - smooth(0.95, 1, E));
      // each starts slowly over the back edge, gathers speed over the top and slows as it runs out of length
      for (let h = 0; h < 3; h++) {
        const tn = ten[h], d = HER[h], x = t - T_HER[h], g = easeOut(Math.pow(clamp01(x / 0.9), 1.6)) * stay * (h === 2 ? rel : 1);
        if (g < 0.18) { hideTen(tn); continue; }
        tn.k = 1; tn.fl = 1;
        rootOf(h, tn.W[0]);
        fanOf(h, 0.34, tn.W[1]);
        const arch = 0.7 * Math.sin(Math.PI * c);   // clear of the calendar while the root swings round it
        if (h === 1) for (let k = 0; k < 4; k++) {
          const a = d.hid[k], b = d.out[k], ar = arch * ARCH[k];
          tn.W[k + 2].set(X0 + lerp(a[0], b[0], c) + d.arch[0] * ar, Y1 + lerp(a[1], b[1], c) + d.arch[1] * ar, lerp(a[2], b[2], c));
        } else {
          rigM.compose(H.position, H.quaternion, ONE);
          for (let k = 0; k < 2; k++) {
            tn.W[k + 2].copy(RIG[h][k]).applyMatrix4(rigM);
            // lifted up and out past the corner while the head swings round it, both by the same amount, and held
            // until the stretch is in front of the face (c 0.965): the line between the two points has to pass
            // outside the box's top left edge by more than the tube is thick
            const up = 0.42 * Math.min(1, Math.sin(Math.PI * c) / 0.11);
            tn.W[k + 2].x -= up; tn.W[k + 2].y += up;
            // from the back edge of the top (hidden) forward to its front edge (out)
            const a = d.hid[k ? 3 : 1], b = d.out[k + 2];
            tn.W[k + 4].set(X0 + lerp(a[0], b[0], c), Y1 + lerp(a[1], b[1], c), lerp(a[2], b[2], c));
          }
        }
        for (let k = 0; k < 3; k++) { const a = d.end[k]; tn.W[k + 6].set(X0 + a[0], Y1 + a[1], a[2]); }
        // it reaches over, hangs, and comes down faster and faster
        const dn = clamp01((x - 0.42) / 0.27), down = dn * dn;
        lay(tn, 9, g, t, 0.34 * (1 - down) + 0.014 + 0.008 * kit.noise1(t * 0.9, 60 + h) + 0.035 * Math.max(0, jerk), 0.02 + 0.06 * (1 - down), 0.5, 0.1);
        if (once('land' + h, T_HER[h] + 0.69, t)) { cue(s, quiet, 'thud', tn.P[PTS - 4], 0.9, 1); cue(s, quiet, 'wet', tn.P[PTS - 2], 0.8, 0.8); }
        Q = Math.max(Q, 0.42 * pulse(x - 0.69) * stay);
      }
      // the rest of the face, with the head
      const gr = smooth(0, 1, (t - 6.55) / 0.45) * smooth(0.7, 1, stay);
      for (let i = 3; i < FACE; i++) {
        const tn = ten[i], W = tn.W;
        if (gr < 0.02) { hideTen(tn); continue; }
        tn.k = 1; tn.fl = 1;
        rootOf(i, W[0]);
        fanOf(i, 0.3, W[1]);
        if (DRAPE[i]) DRAPE[i].forEach((a, k) => W[k + 2].set(X0 + a[0], Y1 + a[1], a[2]));
        else {
          let ang = HANG[i][0], x = W[1].x, y = W[1].y;
          for (let k = 2; k < 7; k++) {
            x += Math.cos(ang) * 0.16; y += Math.sin(ang) * 0.16;
            W[k].set(x, y, W[1].z + 0.05 * (k - 1) + 0.03 * kit.noise1(t * 0.6 + k * 0.4, 70 + i));
            ang += 0.1 * kit.noise1(t * 0.45, 80 + i) + HANG[i][1];
          }
        }
        lay(tn, 7, gr, t, DRAPE[i] ? 0.012 + 0.035 * Math.max(0, jerk) : 0, DRAPE[i] ? 0.02 : 0.04, 0.5, DRAPE[i] ? 0.08 : 0.14);
      }
      // the hands: the top edge, then the left
      const hk = [[6.3, 6.55, 6.72], [6.45, 6.68, 6.85]];
      hands.forEach((h, n) => {
        const [a, b, d] = hk[n], rise = smooth(a, b, t) * (1 - smooth(0, 0.6, vk)), gp = clamp01((t - b) / (d - b));
        poseHand(h, rise * smooth(0.25, 0.6, Ein), gp * gp * (1 - smooth(0, 0.35, vk)), torso.position);
        if (once('slam' + n, d, t)) { cue(s, quiet, 'thud', h.palm.position, 1.3, 1); cue(s, quiet, 'creak', h.E, 1, 1); }
        Q = Math.max(Q, (n ? 0.9 : 1) * pulse(t - d, 4) * stay);
      });
      claws.instanceMatrix.needsUpdate = true;
      const un = smooth(6.45, 7.1, t) * stay;
      for (const w of wings) poseWing(w, un, (i) => back(clamp01((t - 6.45 - 0.07 * i) / 0.6)) * stay, t, torso.position);
      let hq = 0;
      HEAVE.forEach(([th, a], n) => {
        hq = Math.max(hq, a * pulse(t - th, 5));
        if (once('heave' + n, th, t)) { cue(s, quiet, 'creak', hands[1].E, 0.9 * a, 1); cue(s, quiet, 'thud', hands[0].E, 0.7 * a, 1); }
      });
      Q = Math.min(1, Math.max(Q, hold * (0.28 + 0.72 * Math.min(1, hq)), 0.55 * pulse(t - T_VAN - 0.05, 4) * (t < T_VAN + 0.05 ? 0 : 1)));
      if (once('rumble', 6.68, t)) cue(s, quiet, 'rumble', hp, 1.2, 1);
      if (once('gone', T_VAN + 0.1, t)) cue(s, quiet, 'thud', hp, 0.8, 1);
      // the small door, pulled to, rattles with the rest
      setDoor(TH_SHUT + 0.02 + clack(t - 0.25 - T_CLACK) + 0.03 * Q * (0.5 + 0.5 * kit.noise1(t * 21, 3)), 0, 0, t, Q * kit.noise1(t * 9, 4));
    }
    function hideTitan() {
      show(titanMeshes, false);
      H.visible = skull.visible = false;
      for (let j = 0; j < 8; j++) claws.setMatrixAt(j, ZERO);
      claws.instanceMatrix.needsUpdate = true;
    }

    /** the small door's angle through beats 1 and 2 (returned), and how it is being loaded (door.strain, door.rack):
     * drawn to, leant on, then three times thrown to the end of its chain, where it bounces, is held hard, and
     * falls back as the thing behind gathers itself; after the third it is let go and pulled to */
    function doorAt(t, from) {
      let th = lerp(lerp(TH_SHUT, TH_AJAR, from), TH_SHUT, smooth(0.1, 0.5, t)), n = -1;
      for (let i = 0; i < 3; i++) if (t >= BANG[i][0]) n = i;
      const d = n < 0 ? -1 : t - BANG[n][0], a = n < 0 ? 0 : BANG[n][1];
      if (n >= 0) {
        const k = Math.min(1, d / 0.05), dd = Math.max(0, d - 0.05);
        th = lerp(n ? TH_DIP : TH_SHUT, TH_MAX, k * k) - a * 0.1 * Math.exp(-8 * dd) * Math.abs(Math.sin(20 * dd));
        if (n < 2) th = lerp(lerp(th, TH_LOAD, smooth(0.3, 0.5, d)), TH_DIP, smooth(0.52, 0.72, d));
        else {
          th = lerp(th, 0.21, smooth(T_QUIT, T_PULL, t));
          const p = clamp01((t - T_PULL) / (T_CLACK - T_PULL));
          th = lerp(th, TH_SHUT + 0.02, p * p) + clack(t - T_CLACK);
        }
      }
      const taut = smooth(TH_MAX - 0.07, TH_MAX - 0.01, th);
      door.strain = Math.max(0.55 * smooth(0.5, 0.74, t) * (1 - smooth(0.74, 0.8, t)), taut * a * (0.65 + 0.35 * Math.exp(-5 * Math.max(0, d))));
      door.rack = n === 2 ? taut * (0.5 + 0.5 * Math.exp(-3 * d)) : n === 1 ? 0.35 * taut * Math.exp(-4 * d) : 0;
      door.d = d; door.n = n; door.a = a;
      return th;
    }

    /** beats 1 and 2: behind the small door */
    function inside(t, s) {
      outside = false;
      hideTitan();
      const from = s.fromStatic || 0, th = doorAt(t, from), d = door.d;
      const x = clamp01((t - 3.42) / 0.26), pr = Math.max(from, smooth(0.05, 0.5, t)) * (1 - x * x);
      door.pr = pr;
      const hit = d > 0.05 ? pulse(d - 0.05, 9) : 0;
      setDoor(th, door.strain, door.rack, t, (d > 0 ? Math.exp(-2.5 * d) * Math.sin(13 * d) : 0) + (t > T_CLACK ? Math.sin(14 * (t - T_CLACK)) : 0));
      setBehind(pr, door.strain, t, 1);
      doorEye.setLids(lerp(0.34 + 0.3 * smooth(0.15, 0.6, t), 1, Math.min(1, 1.3 * door.strain)) * (1 - 0.5 * x));
      doorEye.setPupil(lerp(0.3, 0.16, Math.min(1, door.strain)));
      stare([doorEye], behind, t);
      if (once('load', 0.56, t)) cue(s, false, 'creak', hingeAt, 0.6, 0.8);
      BANG.forEach(([tb, a], n) => {
        if (!once('bang' + n, tb + 0.05, t)) return;
        leafPt(tv, LW, 0, 0);
        cue(s, false, 'thud', tv, 0.85 * a, 1); cue(s, false, 'snap', STAPLE, 0.8 * a, 0.8); cue(s, false, 'creak', hingeAt, 0.8 * a, 0.9);
      });
      if (once('clack', T_CLACK, t)) { cue(s, false, 'thud', leafPt(tv, LW, 0, 0), 0.45, 0.6); cue(s, false, 'tick', STAPLE, 0.8, 0.5); }
      if (hit > 0.05 && s.touch) s.touch(tv.set(-w2 + 0.1, 0, -0.08), 0.8 * hit);
      // the tentacles are drawn back as it gathers for the next go, and flung out again by it
      const draw = (door.n >= 0 && door.n < 2 ? smooth(0.5, 0.7, d) : 0) + (door.n > 0 ? 1 - smooth(0, 0.14, d) : 0);
      for (let o = 0; o < FACE; o++) if (!IN.includes(o)) hideTen(ten[o]);
      IN.forEach((i, o) => {
        const tn = ten[i], since = t - BANG[IN_FIRST[o]][0] - 0.04 * o;
        let g = REST_G[o] * from * (1 - smooth(0.04, 0.4, t)), air = 0;
        if (since > 0) {
          g = Math.max(g, easeOut(clamp01(since / 0.42)) * (1 - 0.3 * draw));
          const da = Math.min(since, d) - 0.02;
          if (da > 0) air = Math.exp(-5 * da) * (1 - Math.exp(-40 * da));
        }
        if (o) g *= 1 - smooth(T_QUIT + 0.04 * o, T_QUIT + 0.4 + 0.03 * o, t);
        else g = lerp(g, 0.52, smooth(T_QUIT, T_PULL, t)) * (1 - smooth(T_CLACK - 0.25, T_CLACK - 0.1, t));   // the last one pulls the door to
        if (g < 0.07 || pr < 0.9) { hideTen(tn); tn.was = 0; return; }
        tn.k = i < 3 ? 0.5 : 0.62; tn.fl = 0;
        const low = o === 4 ? 0.35 : 1;   // the one on the floor has the least room over it
        lay(tn, inWay(tn, o), g, t, 0.01 + 0.2 * air * door.a * low, 0.012 + 0.07 * air * low, 0.4, 0.1);
        if (tn.was > 0.22 && air <= 0.22 && t < T_QUIT) cue(s, false, 'wet', tn.P[PTS - 3], 0.7, 0.7);
        tn.was = air;
      });
      Q = 0.3 * door.a * hit;
    }

    /** at rest (k 1) and on the way to it: back behind the small door, which stands ajar on a slack chain, the eye
     * at the crack with its lids low, two tentacle tips round the door's edge */
    const snap = { mode: 'gone', t: 0, th: TH_AJAR, pr: 1 };
    const look = { k: 0, yaw: 0, pitch: 0, t: 0 };
    let waking = false;
    function rest(k, s) {
      if (snap.mode === 'out' && k < 0.3) { titan(snap.t, s, Math.max(0.02, smooth(0, 0.28, k)), true); placeCups(); return; }
      hideTitan();
      outside = false;
      let pr, th, grip;
      if (snap.mode === 'in') { const b = smooth(0, 1, k); pr = lerp(snap.pr, 1, b); th = lerp(snap.th, TH_AJAR, b); grip = b; }
      else { pr = smooth(snap.mode === 'out' ? 0.32 : 0.05, 0.7, k); th = lerp(TH_SHUT + 0.02, TH_AJAR, smooth(0.6, 1, k)); grip = smooth(0.75, 1, k); }
      const wk = look.k;
      setDoor(th + wk * (0.05 + 0.012 * Math.sin(look.t * 1.3)), 0.15 * wk, 0, look.t, 0.3 * wk * Math.sin(look.t * 2.2));
      setBehind(pr, 0.2 * wk, look.t, wk);
      const lid = lerp(0.34, 0.95, wk) * smooth(0.3, 1, pr);
      // the eye skips a change of lid under 1e-5 and of pitch under 1e-4, which leaves the lids a hair off the rest
      // pose when it falls asleep: at rest they are set from scratch
      if (k === 1 && !waking) { doorEye.setGaze(0, 1); doorEye.setLids(lid + 0.5); }
      doorEye.setGaze(0.1 + 0.8 * look.yaw, -0.03 + 0.7 * look.pitch);
      doorEye.setLids(lid); doorEye.setPupil(lerp(0.3, 0.5, wk));
      for (let o = 0; o < FACE; o++) if (!IN.includes(o)) hideTen(ten[o]);
      IN.forEach((i, o) => {
        const tn = ten[i], g = (snap.mode === 'in' ? lerp(tn.gSnap || 0, REST_G[o], grip) : REST_G[o] * grip) * (1 + 0.08 * wk * kit.noise1(look.t * 0.7, 50 + o));
        if (g < 0.07 || pr < 0.9) { hideTen(tn); return; }
        tn.k = i < 3 ? 0.5 : 0.62; tn.fl = 0;
        lay(tn, inWay(tn, o), g, look.t, 0.004 + 0.012 * wk, 0.012 * wk, 0.4, 0.1);
      });
    }

    function update(s) {
      if (s.phase === 'present') {
        const t = s.t;
        if (t < lastT - 0.05) { fired.clear(); for (const tn of ten) tn.live = false; }
        lastT = t;
        DT = s.dt || 0;
        if (t < T_GONE) inside(t, s); else titan(warp(t), s, 0, false);
        DT = 0;
        placeCups();
        snap.mode = t < T_GONE - 0.02 ? 'in' : warp(t) < T_VAN + 0.4 ? 'out' : 'gone';
        snap.t = warp(t); snap.th = door.th; snap.pr = door.pr;
        for (const i of IN) ten[i].gSnap = ten[i].tube.visible ? ten[i].g : 0;
        root.userData.quake = Q;
        root.userData.screen = t > 6.5 ? { shake: 0.5 * Q } : null;
        // the camera draws back for the corner, so there is room for it
        root.userData.pull = -0.7 * smooth(3.75, 4.5, t) * (1 - smooth(8.4, 9, t));
      } else {
        // asleep again, or settling: exactly the pose a reload shows, with nothing left over from being woken
        if (!waking) look.k = look.yaw = look.pitch = look.t = 0;
        rest(s.phase === 'static' ? 1 : s.settle, s);
        placeCups();
        root.userData.quake = 0;
        root.userData.screen = null;
        root.userData.pull = 0;
      }
    }

    const follow = kit.follow();
    const still = { phase: 'static', settle: 1, t: 0, dt: 0 };
    function lookAt(s) {
      // woken: the lids lift, the eye goes to the pointer, the door is eased a little wider and the tips stir
      const f = follow.update(Math.atan2(s.pointer.x - EYE_D.x, 0.7), Math.atan2(s.pointer.y - EYE_D.y, 0.7), s);
      look.k = s.wake; look.yaw = f.yaw; look.pitch = f.pitch; look.t = s.t;
      const m = snap.mode;
      snap.mode = 'gone'; waking = true;
      update(still);
      snap.mode = m; waking = false;
      look.k = 0; look.yaw = 0; look.pitch = 0; look.t = 0;
    }

    // for the checks
    const chainOf = (name, tube, collar) => {
      const pts = [], seg = tube.under ? tube.under.length - 1 : 12;
      for (let i = 0; i <= seg; i += 2) { const fr = tube.frameAt(i / seg); pts.push([fr.p.x, fr.p.y, fr.p.z, fr.r]); }
      return { name, collar, pts };
    };
    root.userData.chains = () => {
      // where the tentacles share a root: the face outside, the mass behind the right jamb inside
      const list = [], hc = outside ? [H.position.x, H.position.y, H.position.z, 1.12 * pose.s] : [0.4, -0.1, -0.45, 0.42];
      ten.forEach((tn, i) => { if (tn.tube.visible) list.push(chainOf(`face tentacle ${i + 1}`, tn.tube, hc)); });
      hands.forEach((h, n) => {
        if (!h.on) return;
        const p = h.palm.position, pc = [p.x, p.y, p.z, p.x, p.y, p.z - 0.2, 0.3];   // the palm and the wrist
        h.fing.forEach((f, j) => list.push(chainOf(`${n ? 'left' : 'top'} hand finger ${j + 1}`, f, pc)));
        list.push(chainOf(`${n ? 'left' : 'top'} arm`, h.arm, pc));
      });
      return list;
    };
    root.userData.parts = [
      { name: 'inner door', objects: leafObjects, probe: () => [leafPt(V(), LW, LY1, 0).toArray().concat(0.02), leafPt(V(), LW, LY0 + 0.1, 0).toArray().concat(0.02)] },
      { name: 'door chain', objects: [links], probe: () => [leafPt(V(), CH_S, CH_Y, 0.012).toArray().concat(0.012)] },
      { name: 'hide', objects: [patch], probe: () => [[EYE_D.x, EYE_D.y, PIV.z + 0.1, 0.05]] },
      ...doorEye.parts(root, 'door eye'),
      { name: 'head', objects: [skull], probe: () => [[H.position.x, H.position.y, H.position.z, 0.9 * pose.s]] },
      ...eyes.flatMap((e, i) => e.parts(root, i ? 'small eye' : 'large eye')),
      ...IN.map((i) => ({ name: `face tentacle ${i + 1}`, objects: [ten[i].tube], probe: () => ten[i].P.map((p, n) => [p.x, p.y, p.z, ten[i].rad(n / (PTS - 1)) * ten[i].k]).reverse() })),
    ];
    root.userData.quake = 0;
    headAt(0, hp); pose.x = hp.x; pose.y = hp.y; pose.z = hp.z; setHead(pose);
    hideTitan();
    update(still);

    return { root, update, look: lookAt };
  },
};
