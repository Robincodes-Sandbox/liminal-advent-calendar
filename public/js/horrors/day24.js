/* Day 24: Cthulhu (Robin, 2026-12-22).
 *
 * 1. Behind the outer door is a damp room with a small plank door in its far wall, on a chain. The thing is
 *    behind that door and far too big for it: all that shows is one eye at the crack and hide. It leans on the
 *    door until the boards bow and throws itself at it three times. The door flies to the end of its chain and
 *    holds. Tentacles get out through the gap and grope about on the door, the wall and the lip. The camera
 *    goes right in for this (root.userData.pull above 1).
 * 2. It gives up. The tentacles go back in, the last one pulls the door to, and it slides away into the black.
 * 3. Three tentacles come round the calendar's top left corner, one at a time: down the corner post, along
 *    the top rail, and over the corner itself. Each takes half a second to come round and lands with a jolt.
 * 4. It hauls itself up by them in three pulls and the head comes round the corner from behind the calendar:
 *    only the head, bulbous and slowly pulsing, the calendar hiding the rest of it. Two more tentacles hang
 *    over the top and the left side. Each pull jolts the calendar (root.userData.quake, read by main.js:
 *    door 24's exception). It holds there, still but for the pulse and its eyes, looking at us.
 * 5. It is gone as fast as it came. At rest it is back behind the small door, eye at the crack, five
 *    tentacles out round the door's edge.
 *
 * Nothing passes through anything solid: every point of every tentacle goes through solid(), which keeps it
 * off the calendar's box (kit.calendar), this door's lip and boards, the wall with its doorway and the leaf of
 * the small door wherever that has swung to. The head stays behind the plane of the calendar's back and to
 * the outside of its corner.
 *
 * A tentacle never changes length. Each lies along a fixed path and slides out along it from a root that is
 * hidden (behind the small door, or behind the calendar), so what grows is how much of it has come out; its
 * thickness and suckers belong to places on the tentacle, counted from the tip. Weight comes from timing:
 * linear slides that stop dead, pulls that start at speed (motion.js ease.lunge), a snatch away
 * (ease.strike). No springs, no overshoot, no drawing back first. */
import * as THREE from 'three';
import { uv, float, vec3, mix, smoothstep, cos, sin, positionGeometry, mx_noise_float } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeEye } from './eye.js';
import { makeMaterials } from '../entities/materials.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FACE = 8, PTS = 24, SUCK = 12, LINKS = 14, NP = 5, ARC = 40;
// The small door's beats are written in their own seconds and played T_IN times as fast; everything from T_GONE on
// is in the door's seconds: the three tentacles (T_HER), the three hauls that bring the head (when, how far round)
// and the going (T_VAN)
const T_IN = 1.2, T_GONE = 3.7 / T_IN, T_HER = [3.2, 3.8, 4.4], HAUL = [[5.1, 0.42], [5.55, 0.75], [6.0, 1]], T_VAN = 8.1, HEAD_S = 0.78;
// the three goes it has at the small door (when, how hard), then giving up, pulling it to, and the clack
const BANG = [[0.78, 0.8], [1.5, 1], [2.22, 1.25]], T_QUIT = 2.95, T_PULL = 3.3, T_CLACK = 3.6;
const TH_SHUT = 0.025, TH_DIP = 0.19, TH_AJAR = 0.44, TH_LOAD = 0.33, TH_MAX = 0.5;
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

    /* ---- surfaces: one matte hide for all of it ---- */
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
    const WET = { rough: 0.86, rim: 0.26, rimPow: 2.4 };
    const skin = MAT.make('skin', hideHex, { ...WET, paint: blotch(positionGeometry) });
    const armMat = MAT.make('skin', hideHex, { ...WET, under: kit.blend(kit.tint(hide, 0.25), PALETTE.bone, 0.4), paint: blotch(along(3.2, 0.16)) });
    /** kit.tube winds its triangles so that the wall facing the eye is culled and the far wall shows, lit from the
     * wrong side (dark where it should be lit, the underside's colour on top). These tubes are wound the other way */
    const tubeOf = (m, o) => {
      const t = kit.tube(m, o), ix = t.geometry.index;
      for (let i = 0; i < ix.count; i += 3) { const b = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, b); }
      ix.needsUpdate = true;
      return t;
    };
    const boneMat = kit.mat(kit.tint(PALETTE.bone, 0.05), { rough: 0.7 });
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
    const RO = 0.3;
    function outward(v, o) {
      if (inDoor(v)) return o.set(0, 0, 1);
      // measured from a box drawn in by RO, so the way out turns gradually round an edge. From the box itself it
      // turns a quarter circle in no distance at all there, and a tentacle lifted along it jumped as it came round
      const dx = v.x - Math.max(B.x0 + RO, Math.min(B.x1 - RO, v.x)), dy = v.y - Math.max(B.y0 + RO, Math.min(B.y1 - RO, v.y)), dz = v.z - Math.max(B.z0 + RO, Math.min(B.z1 - RO, v.z));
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
    // The mantle is swollen well past the skull under it, and it is the part that pulses: a slow swell that
    // climbs from the brow to the crown, and a few places (THROB) where something under the skin beats twice as fast
    const THROB = Array.from({ length: 7 }, () => ({ d: V(rnd.range(-0.8, 0.8), rnd.range(0.3, 1), rnd.range(-0.5, 0.9)).normalize(), a: rnd.range(0.03, 0.055), w: rnd.range(0.03, 0.07), ph: rnd.range(0, 1) }));
    const sp = sg.attributes.position, NV = sp.count, NT = THROB.length;
    const skBase = new Float32Array(NV * 3), skW = new Float32Array(NV), skPh = new Float32Array(NV), skT = new Float32Array(NV * NT);
    for (let i = 0; i < NV; i++) {
      tv2.fromBufferAttribute(sp, i).normalize();
      const up = smooth(0.16, 0.75, tv2.y);
      skW[i] = up; skPh[i] = 0.2 * (1 - tv2.y) - 0.05 * tv2.z;
      for (let j = 0; j < NT; j++) skT[i * NT + j] = THROB[j].a * Math.exp(-(1 - tv2.dot(THROB[j].d)) / THROB[j].w);
      skullAt(tv2, tv).multiplyScalar(1 + 0.2 * up);
      sp.setXYZ(i, tv.x, tv.y, tv.z);
      skBase[i * 3] = sp.getX(i); skBase[i * 3 + 1] = sp.getY(i); skBase[i * 3 + 2] = sp.getZ(i);
    }
    sg.computeVertexNormals();
    const beat = (ph) => Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * (ph - Math.floor(ph))), 1.4);
    let pulsed = false;
    /** the skin swelling and going down again at t; k 0 puts the skull back exactly as it was built */
    function pulseHead(t, k) {
      for (let i = 0; i < NV; i++) {
        let m = 0;
        if (k > 0) {
          m = 0.07 * skW[i] * beat(t / 1.7 - skPh[i]);
          for (let j = 0; j < NT; j++) { const w = skT[i * NT + j]; if (w > 1e-4) m += w * beat(t / 0.85 - THROB[j].ph - skPh[i]); }
        }
        m = 1 + m * k;
        sp.setXYZ(i, skBase[i * 3] * m, skBase[i * 3 + 1] * m, skBase[i * 3 + 2] * m);
      }
      sp.needsUpdate = true;
      sg.computeVertexNormals();
      pulsed = k > 0;
    }
    const H = new THREE.Group();
    H.matrixAutoUpdate = false;
    const skull = kit.mesh(sg, skin);
    skull.frustumCulled = false;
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
    const pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, s: HEAD_S, sq: 0 };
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
      // The radius belongs to the place on the tentacle (tau: 0 at the tip, 1 at the far end of its whole length
      // L), so one that slides out of hiding gets thicker where it comes from and nothing of it changes size. The
      // end is blunt and closed
      const r0 = i < 3 ? 0.105 : 0.075, rad = (tau) => r0 * (0.5 + 0.5 * Math.pow(tau, 0.8)) * Math.sqrt(1 - (1 - Math.min(1, tau / 0.05)) ** 2) + 0.004;
      const tube = tubeOf(armMat, { segments: i < 3 ? 44 : 32, radial: i < 3 ? 12 : 8, radius: (u) => rad(1 - u), under: true });
      tube.visible = false;
      root.add(tube);
      const pts = () => [...Array(PTS)].map(() => V());
      return { tube, rad, k: 1, key: -1, L: 1.3, vis: 1, ph: 1.7 * i + 0.4, rate: 4.3 + 0.37 * ((i * 5) % 4), P: pts(), W: [...Array(9)].map(() => V()), was: 0, g: 0 };
    });
    const hideTen = (tn) => { tn.tube.visible = false; };
    function crAt(W, n, s, out) {
      const i = Math.max(0, Math.min(n - 2, Math.floor(s))), f = s - i, f2 = f * f, f3 = f2 * f;
      const a = W[Math.max(0, i - 1)], b = W[i], c = W[i + 1], d = W[Math.min(n - 1, i + 2)];
      const w = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 + (3 * p1 - p0 - 3 * p2 + p3) * f3);
      return out.set(w(a.x, b.x, c.x, d.x), w(a.y, b.y, c.y, d.y), w(a.z, b.z, c.z, d.z));
    }
    const nv = V(), sd = V(), dr = V();
    const arcS = new Float32Array(ARC + 1), arcP = [...Array(ARC + 1)].map(() => V());
    /** Lay a tentacle along its n waypoints, out as far as g of the way. It has one length (tn.L) and it slides:
     * what is not out yet is behind its first waypoint, out of sight, and nothing of it stretches or shrinks. The
     * outer part lifts off the surface and wanders */
    function lay(tn, n, g, t, lift, sway, from = 0.5) {
      const P = tn.P;
      arcP[0].copy(tn.W[0]); arcS[0] = 0;
      for (let j = 1; j <= ARC; j++) { crAt(tn.W, n, ((n - 1) * j) / ARC, arcP[j]); arcS[j] = arcS[j - 1] + arcP[j].distanceTo(arcP[j - 1]); }
      const a = Math.min(g * arcS[ARC], tn.L);
      tn.g = g; tn.vis = a / tn.L;
      const rOf = (u) => tn.rad((1 - u) * tn.vis) * tn.k * 1.1 + 0.008;
      for (let k = 0, j = 1; k < PTS; k++) {
        const u = k / (PTS - 1), at = a * u;
        while (j < ARC && arcS[j] < at) j++;
        const d = arcS[j] - arcS[j - 1], p = P[k].lerpVectors(arcP[j - 1], arcP[j], d > 1e-9 ? (at - arcS[j - 1]) / d : 0);
        if (!k) continue;
        const o = smooth(from, 1, u);
        if (o > 0) {
          outward(p, nv);
          sd.crossVectors(nv, dr.subVectors(p, P[k - 1]));
          // across the limb and along the surface. Where the limb points straight off the surface there is no such
          // way, and dividing by the cross product's own length made the tip flick from side to side there
          const l = dr.length();
          p.addScaledVector(nv, lift * o * o);
          if (l > 1e-5) p.addScaledVector(sd, (sway * o * kit.noise1(t * tn.rate * 0.32 + u * 1.7, 30 + tn.ph)) / l);
        }
      }
      for (let k = 1; k < PTS; k++) solid(P[k], rOf(k / (PTS - 1)));
      relax(P, rOf);
      for (let k = 1; k < PTS; k++) solid(P[k], rOf(k / (PTS - 1)));
      setTube(tn);
    }
    function setTube(tn) {
      const key = tn.k + 10 * tn.vis;
      if (Math.abs(key - tn.key) > 0.0005) { const k = tn.k, vis = tn.vis; tn.tube.setRadius((u) => tn.rad((1 - u) * vis) * k); tn.key = key; }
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
        // each has its place on the tentacle, counted from the tip, and is out when that place is
        const pair = j >> 1, row = j & 1, u = 1 - (0.035 + ((pair + 0.5 * row) / (SUCK / 2)) * 0.5) / tn.vis;
        if (!tn.tube.visible || u < 0.03) { cups.setMatrixAt(n, ZERO); continue; }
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
    const IN_FIRST = [0, 1, 2, 0, 1], REST_G = [0.6, 0.62, 0.56, 0.66, 0.64];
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

    /* ---- outside: tentacles round the top left corner, then the head ---- */
    const { ease } = kit.motion;
    const pulse = (x, k = 5.5) => (x < 0 ? 0 : Math.exp(-x * k));
    const easeOut = (x) => 1 - Math.pow(1 - x, 3);
    const clack = (c) => (c > 0 ? 0.03 * Math.exp(-11 * c) * Math.abs(Math.sin(24 * c)) : 0);
    const fired = new Set();
    let lastT = 0, Q = 0;
    const once = (key, when, t) => { if (t >= when && !fired.has(key)) { fired.add(key); return t - when < 0.3; } return false; };
    const cue = (s, quiet, name, p, strength, bulk = 1) => { if (!quiet && s.cue) s.cue(name, { p, strength, bulk }); };

    // Each has its own way round the corner, as offsets from it (x from the left edge, y from the top edge, z as it
    // is): flat against the back of the box where nobody sees it, over an edge, and on to the front. It slides out
    // along that from behind, tip first, and goes back the same way. The first three take hold: down the corner
    // post, along the rail over this door, and over the corner itself. Two more come with the head and hang.
    const zb = Z0 - 0.13, zm = (Z0 + ZF) / 2, ze = ZF - 0.01;
    const WAYS = [
      { at: T_HER[0], dur: 0.5, L: 2.55, grip: 1, w: [[0.55, -1.15, zb], [0.25, -0.72, zb], [-0.1, -0.52, Z0 - 0.02], [-0.12, -0.5, zm], [-0.1, -0.5, ze], [0.1, -0.58, ZF + 0.04], [0.13, -0.85, ZF + 0.03], [0.11, -1.15, ZF + 0.03]] },
      { at: T_HER[1], dur: 0.5, L: 2.45, grip: 1, w: [[1.1, -0.45, zb], [0.7, -0.18, zb], [0.6, 0.1, Z0 - 0.02], [0.6, 0.12, zm], [0.6, 0.1, ze], [0.66, -0.1, ZF + 0.04], [0.92, -0.13, ZF + 0.03], [1.22, -0.11, ZF + 0.03]] },
      { at: T_HER[2], dur: 0.5, L: 2.85, grip: 1, w: [[0.75, -0.68, zb], [0.32, -0.3, zb], [-0.07, 0.07, Z0 - 0.02], [-0.09, 0.09, zm], [-0.06, 0.06, ze], [0.12, -0.12, ZF + 0.05], [0.3, -0.34, ZF + 0.06], [0.4, -0.6, ZF + 0.08]] },
      { at: HAUL[1][0], dur: 0.42, L: 2.1, grip: 0, w: [[1.5, -0.7, zb], [1.5, -0.25, zb], [1.5, 0.09, Z0 - 0.02], [1.5, 0.1, zm], [1.5, 0.09, ze], [1.52, -0.1, ZF + 0.04], [1.55, -0.34, ZF + 0.05]] },
      { at: HAUL[2][0], dur: 0.42, L: 2.05, grip: 0, w: [[0.6, -1.6, zb], [0.25, -1.5, zb], [-0.1, -1.45, Z0 - 0.02], [-0.11, -1.45, zm], [-0.1, -1.45, ze], [0.1, -1.47, ZF + 0.04], [0.36, -1.52, ZF + 0.05]] },
    ];
    const G0 = 0.22;   // this much of the way out, a tentacle is still wholly behind the calendar
    // the head: behind the calendar's plane the whole time, from wholly hidden behind the corner to peering round it
    const HID = V(X0 + 1.5, Y1 - 1.5, Z0 - 0.92), PEEK = V(X0 - 0.3, Y1 + 0.3, Z0 - 0.92), hp = V();

    /** Every blow the calendar takes (when, how hard, which way it goes in x and y, the twist it gets), in the
     * door's own seconds: the three goes at the small door, each tentacle landing, each haul, and the letting go.
     * A blow is one lurch that swings back once or twice and dies, with a short rattle on top. Returns how hard
     * the calendar is being shaken at t (0 to 1), and fills q with where that puts it */
    const HITS = [
      ...BANG.map(([tb, a]) => [(tb + 0.05) / T_IN, 0.2 * a, 0.5, 0.2, 0.3]),
      [T_HER[0] + 0.5, 0.3, 0.8, -0.2, -0.4], [T_HER[1] + 0.5, 0.3, -0.2, -0.8, 0.4], [T_HER[2] + 0.5, 0.35, 0.5, -0.5, 0.3],
      [HAUL[0][0], 0.85, -0.7, 0.7, -1], [HAUL[1][0], 0.85, -0.75, 0.6, -0.8], [HAUL[2][0], 1, -0.65, 0.75, -1],
      [T_VAN + 0.04, 0.6, 0.6, -0.6, 0.8],
    ];
    const quake = { x: 0, y: 0, rz: 0, rx: 0 };
    function quakeAt(t, q) {
      let env = 0;
      q.x = q.y = q.rz = q.rx = 0;
      for (const [t0, a, dx, dy, tw] of HITS) {
        const x = t - t0;
        if (x <= 0 || x > 2.5) continue;
        const sw = a * Math.exp(-4.5 * x) * Math.sin(16.3 * x), rt = 0.08 * a * Math.exp(-13 * x) * Math.sin(88 * x);
        q.x += 0.08 * dx * (sw + rt); q.y += 0.08 * dy * (sw + rt);
        q.rz += 0.011 * tw * sw; q.rx += 0.006 * tw * sw;
        env = Math.max(env, a * Math.exp(-5 * x));
      }
      return Math.min(1, env);
    }

    /** beats 3 to 5: outside. `extra` takes everything back out of sight (the settle, if it is cut short) */
    function titan(t, s, extra, quiet) {
      outside = true;
      behind.visible = patch.visible = false;
      // going: all of it at once, faster and faster, then nothing
      const van = Math.max(ease.strike((t - T_VAN) / 0.3), extra);
      // It comes in three hauls on the tentacles that have hold of the corner. Each starts at full speed and stops
      // heavily, and the calendar takes the other end of it (HITS)
      let E = 0, strain = 0;
      for (const [th, to] of HAUL) { E = lerp(E, to, ease.lunge((t - th) / 0.3)); strain = Math.max(strain, pulse(t - th, 5)); }
      E *= 1 - van; strain *= 1 - van;
      hp.lerpVectors(HID, PEEK, E);
      pose.x = hp.x; pose.y = hp.y; pose.z = hp.z;
      pose.yaw = 0.4; pose.pitch = 0.1; pose.roll = lerp(0.3, 0.62, E); pose.s = HEAD_S; pose.sq = 0;
      setHead(pose);
      H.visible = skull.visible = E > 0.004;
      if (H.visible) {
        // the one part of it that moves the way a living thing does; everything else holds
        pulseHead(t, 1);
        for (const e of eyes) { e.setLids(lerp(0.82, 1, Math.min(1, strain)) * (1 - 0.3 * van)); e.setPupil(lerp(0.26, 0.15, clamp01((t - HAUL[2][0] - 0.3) / 1.6))); }
        stare(eyes, H, t);
      } else if (pulsed) pulseHead(0, 0);

      WAYS.forEach((wy, h) => {
        const tn = ten[h], x = t - wy.at, back = Math.max(ease.creep((t - T_VAN - 0.02 * h) / 0.27), extra);
        const g = lerp(G0, 1, ease.creep(x / wy.dur) * (1 - back));
        if (x <= 0 || g <= G0 + 1e-4) { hideTen(tn); return; }
        // it bunches where it takes hold, and thins when the weight comes on it
        tn.k = wy.grip ? 1 + 0.08 * ease.creep((x - wy.dur) / 0.15) - 0.1 * strain : 1;
        tn.L = wy.L;
        wy.w.forEach((a, k) => tn.W[k].set(X0 + a[0], Y1 + a[1], a[2]));
        // the end reaches over clear of the box and comes down on it in a tenth of a second; the two that only
        // hang keep their ends off it, and those stir on their own slow clock
        const down = ease.strike((x - wy.dur + 0.1) / 0.1) * (1 - back);
        if (wy.grip) lay(tn, wy.w.length, g, t, 0.2 * (1 - down) + (h === 2 ? 0.03 : 0.006), 0.03 * (1 - down), 0.55);
        else lay(tn, wy.w.length, g, kit.motion.frames(t, 8), 0.11, 0.05, 0.5);
        if (wy.grip && once('land' + h, wy.at + wy.dur, t)) { cue(s, quiet, 'thud', tn.P[PTS - 4], 0.9, 1); cue(s, quiet, 'wet', tn.P[PTS - 2], 0.8, 0.8); }
      });
      for (let i = WAYS.length; i < FACE; i++) hideTen(ten[i]);
      HAUL.forEach(([th], n) => { if (once('haul' + n, th, t)) { cue(s, quiet, 'creak', hp, 1, 1); cue(s, quiet, 'thud', hp, 0.8 + 0.2 * n, 1); } });
      if (once('rumble', HAUL[0][0], t)) cue(s, quiet, 'rumble', hp, 1.2, 1);
      if (once('gone', T_VAN + 0.1, t)) cue(s, quiet, 'thud', hp, 0.8, 1);
      // the small door, pulled to, rattles with the rest
      setDoor(TH_SHUT + 0.02 + clack(t * T_IN - T_CLACK) + 0.03 * Q * (0.5 + 0.5 * kit.noise1(t * 21, 3)), 0, 0, t, Q * kit.noise1(t * 9, 4));
    }
    function hideTitan() {
      H.visible = skull.visible = false;
      if (pulsed) pulseHead(0, 0);
    }

    /** the small door's angle through beats 1 and 2 (returned), and how it is being loaded (door.strain, door.rack):
     * drawn to, leant on, then three times thrown to the end of its chain, where it jars against the chain, is held hard, and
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
      doorEye.setLids(lerp(0.5 + 0.36 * smooth(0.1, 0.45, t), 1, Math.min(1, 1.3 * door.strain)) * (1 - 0.5 * x));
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
      for (let o = 0; o < FACE; o++) if (!IN.includes(o)) hideTen(ten[o]);
      IN.forEach((i, o) => {
        const tn = ten[i], since = t - BANG[IN_FIRST[o]][0] - 0.04 * o;
        let g = REST_G[o] * from * (1 - smooth(0.04, 0.4, t)), air = 0;
        if (since > 0) {
          g = Math.max(g, easeOut(clamp01(since / 0.42)));
          const da = Math.min(since, d) - 0.02;
          if (da > 0) air = Math.exp(-5 * da) * (1 - Math.exp(-40 * da));
        }
        if (o) g *= 1 - smooth(T_QUIT + 0.04 * o, T_QUIT + 0.4 + 0.03 * o, t);
        else g = lerp(g, 0.52, smooth(T_QUIT, T_PULL, t)) * (1 - smooth(T_CLACK - 0.25, T_CLACK - 0.1, t));   // the last one pulls the door to
        if (g < 0.07 || pr < 0.9) { hideTen(tn); tn.was = 0; return; }
        tn.k = i < 3 ? 0.5 : 0.62; tn.L = 1.3;
        const low = o === 4 ? 0.35 : 1;   // the one on the floor has the least room over it
        lay(tn, inWay(tn, o), g, t, 0.01 + 0.2 * air * door.a * low, 0.012 + 0.07 * air * low, 0.4);
        if (tn.was > 0.22 && air <= 0.22 && t < T_QUIT) cue(s, false, 'wet', tn.P[PTS - 3], 0.7, 0.7);
        tn.was = air;
      });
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
        tn.k = i < 3 ? 0.5 : 0.62; tn.L = 1.3;
        lay(tn, inWay(tn, o), g, look.t, 0.004 + 0.012 * wk, 0.012 * wk, 0.4);
      });
    }

    function update(s) {
      if (s.phase === 'present') {
        const t = s.t;
        if (t < lastT - 0.05) fired.clear();
        lastT = t;
        Q = quakeAt(t, quake);
        if (t < T_GONE) inside(t * T_IN, s); else titan(t, s, 0, false);
        placeCups();
        snap.mode = t < T_GONE - 0.02 ? 'in' : t < T_VAN + 0.32 ? 'out' : 'gone';
        snap.t = t; snap.th = door.th; snap.pr = door.pr;
        for (const i of IN) ten[i].gSnap = ten[i].tube.visible ? ten[i].g : 0;
        root.userData.quake = quake;
        // the camera goes right in for the small door, then draws back and across for the corner
        root.userData.pull = 2 * (1 - smooth(T_GONE - 0.2, T_GONE - 0.03, t)) - 0.7 * smooth(T_GONE - 0.1, T_GONE + 0.25, t) * (1 - smooth(8.4, 9, t));
      } else {
        // asleep again, or settling: exactly the pose a reload shows, with nothing left over from being woken
        if (!waking) look.k = look.yaw = look.pitch = look.t = 0;
        rest(s.phase === 'static' ? 1 : s.settle, s);
        placeCups();
        root.userData.quake = null;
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
      // where the tentacles start, out of sight: behind the calendar's corner outside, behind the right jamb inside
      const list = [], hc = outside ? [X0 + 0.7, Y1 - 0.7, Z0 - 0.3, 0.3] : [0.4, -0.1, -0.45, 0.42];
      ten.forEach((tn, i) => { if (tn.tube.visible) list.push(chainOf(`face tentacle ${i + 1}`, tn.tube, hc)); });
      return list;
    };
    root.userData.parts = [
      { name: 'inner door', objects: leafObjects, probe: () => [leafPt(V(), LW, LY1, 0).toArray().concat(0.02), leafPt(V(), LW, LY0 + 0.1, 0).toArray().concat(0.02)] },
      { name: 'door chain', objects: [links], probe: () => [leafPt(V(), CH_S, CH_Y, 0.012).toArray().concat(0.012)] },
      { name: 'hide', objects: [patch], probe: () => [[EYE_D.x, EYE_D.y, PIV.z + 0.1, 0.05]] },
      ...doorEye.parts(root, 'door eye'),
      { name: 'head', objects: [skull], probe: () => [[H.position.x, H.position.y, H.position.z, 0.9 * pose.s]] },
      ...eyes.flatMap((e, i) => e.parts(root, i ? 'small eye' : 'large eye')),
      ...IN.map((i) => ({ name: `face tentacle ${i + 1}`, objects: [ten[i].tube], probe: () => ten[i].P.map((p, n) => [p.x, p.y, p.z, ten[i].rad((1 - n / (PTS - 1)) * ten[i].vis) * ten[i].k]).reverse() })),
    ];
    root.userData.quake = null;
    pose.x = HID.x; pose.y = HID.y; pose.z = HID.z; setHead(pose);
    hideTitan();
    update(still);

    return { root, update, look: lookAt };
  },
};
