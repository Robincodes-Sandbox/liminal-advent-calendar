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
 * 4. It hauls itself up by them in three pulls and the head comes round from behind the calendar: only the
 *    head, the calendar hiding the rest of it. The first pull brings it low round the left edge, face along
 *    the edge, so the eyes are the first of it to show; the next two lift it over the corner and turn it to
 *    us. The head is a heavy folded mantle, dark olive bruised to purple, sagging to one side, with seven
 *    small eyes sunk in it (bar pupils, no blink) and a beard of thirteen tentacles hanging below them that
 *    writhe each on its own clock and drag behind the head when it moves. Two more tentacles hang over the
 *    top and the left side. Each pull jolts the calendar (root.userData.quake, read by main.js: door 24's
 *    exception). It holds there looking at us: the mantle swells and throbs, the beard works, it leans in a
 *    little, the small eyes jump about and the two big ones stay on us.
 *    From the small door's clack to the end the room's lamp is borrowed low (root.userData.glow), with its
 *    reach stopping at the calendar's top, so nothing outside the box is lit from below.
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
import { uv, float, vec3, mix, smoothstep, cos, sin, color, attribute, positionGeometry, mx_noise_float } from 'three/tsl';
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
    // A bruise: deep olive that goes to purple-grey in slow clouds, fine mottling all over it and a few dark veins.
    // `tone` (0 to 1) takes it paler and fleshier, for what is underneath; `crease` darkens the folds and sockets
    const hide = '#4f5742', hideHex = kit.shade(hide, 0.36);
    const BRUISE = kit.shade(kit.blend(kit.blend(PALETTE.purple, PALETTE.slate, 0.6), PALETTE.red, 0.14), 0.42);
    const FLESH = kit.shade(kit.blend(kit.blend(PALETTE.red, PALETTE.bone, 0.55), BRUISE, 0.45), 0.12);
    const bruise = (P, tone = null, crease = null) => (base) => {
      const cloud = smoothstep(-0.35, 0.45, mx_noise_float(P.mul(1.7).add(vec3(3.1, 0, 7.7))));
      const fine = mx_noise_float(P.mul(19)).mul(0.6).add(mx_noise_float(P.mul(43)).mul(0.4));
      const vein = smoothstep(0, 0.05, mx_noise_float(P.mul(2.9).add(mx_noise_float(P.mul(6.1)).mul(0.5))).abs());
      let c = mix(base, color(BRUISE), cloud.mul(0.8));
      if (tone) c = mix(c, color(FLESH), tone);
      c = c.mul(mix(float(0.8), float(1.16), fine.mul(0.5).add(0.5))).mul(mix(float(0.66), float(1), vein));
      return crease ? c.mul(mix(float(1), float(0.4), crease)) : c;
    };
    // along a tube the pattern has to ride the surface, so it is built from the tube's own coordinates
    const along = (len, girth) => { const a = uv().y.mul(Math.PI * 2); return vec3(cos(a).mul(girth), sin(a).mul(girth), uv().x.mul(len)); };
    const WET = { rough: 0.86, rim: 0.26, rimPow: 2.4 };
    // the head and its beard carry where each point of skin was built (rest), so the pattern rides the skin
    const skin = MAT.make('skin', hideHex, { ...WET, paint: bruise(attribute('rest', 'vec3'), attribute('tone', 'float'), attribute('crease', 'float')) });
    const patchMat = MAT.make('skin', hideHex, { ...WET, paint: bruise(positionGeometry) });
    const armMat = MAT.make('skin', hideHex, { ...WET, under: kit.shade(FLESH, 0.2), paint: bruise(along(3.2, 0.16)) });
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
    const rnd = kit.rng(24);
    // Its eyes: small and sunk in the folds, no two the same size, most of them on one side of it.
    // [the way out of the head to each (x, y, z), its size, how its lids lie]
    const EYES = [[-0.36, 0.1, 0.93, 0.15, 0.12], [0.3, 0.18, 0.94, 0.115, -0.3], [-0.64, 0.32, 0.72, 0.09, 0.5], [-0.12, 0.38, 0.93, 0.072, -0.15],
      [0.56, 0, 0.84, 0.075, -0.55], [-0.78, -0.02, 0.64, 0.065, 0.75], [0.13, 0.5, 0.87, 0.055, 0.25]]
      .map(([x, y, z, R, tilt], i) => ({ d: V(x, y, z).normalize(), R, tilt, rate: 0.9 + 0.37 * i, c: V(), lid: V(), qs: new THREE.Quaternion(), ql: new THREE.Quaternion(), w: 0, ph: 0, T: null }));
    // big uneven swellings of the mantle; each also fills and empties on a slow clock of its own (THROB)
    const LOBES = Array.from({ length: 6 }, () => ({ d: V(rnd.range(-0.9, 0.9), rnd.range(0.3, 1), rnd.range(-0.8, 0.6)).normalize(), a: rnd.range(0.08, 0.17), w: rnd.range(0.05, 0.14), ph: rnd.range(0, 1), per: rnd.range(2.1, 3.1) }));
    const wob = (x, y, z, k) => Math.sin(2.1 * x + 3.3 * y + k) + Math.sin(3.7 * y - 2.9 * z + 2.7 * k) + Math.sin(4.3 * z + 1.7 * x + 5.1 * k);
    const fo = { h: 0, crest: 1, crease: 0 };
    /** the folds of the mantle that way: how far they stand out (h), where on a fold that is (crest: 1 on top of
     * one, 0 in the crease between two) and how dark the crease is */
    function folds(x, y, z) {
      const az = Math.atan2(x, z), mant = smooth(0.08, 0.45, y) * (1 - 0.8 * smooth(0.85, 0.99, y));
      // heavy folds that run up over it and wander, some deep and some hardly there, and small wrinkles between
      const a = Math.abs(Math.sin(4.5 * az + 0.7 * wob(x, y, z, 1.3) + 1.9 * y));
      const deep = 0.5 + 0.5 * (0.5 + wob(x, y, z, 4.4) / 6);
      const c = Math.abs(Math.sin(11.5 * az + 5 * y + 1.1 * wob(x, y, z, 3.1)));
      // short creases across the front of it, over the eyes
      const b = Math.abs(Math.sin(12 * y + 1.4 * Math.sin(2.3 * az + 0.7) + 0.4 * wob(x, y, z, 2.2)));
      const over = smooth(0.24, 0.36, y) * (1 - smooth(0.52, 0.7, y)) * smooth(0, 0.5, z);
      fo.h = 0.17 * mant * deep * (Math.pow(a, 0.55) - 0.6) + 0.03 * mant * (Math.pow(c, 0.7) - 0.6) + 0.028 * over * (Math.pow(b, 0.6) - 0.6);
      fo.crest = 1 - mant + mant * a;
      fo.crease = Math.max(mant * deep * Math.pow(1 - a, 2.5), 0.5 * mant * Math.pow(1 - c, 4), 0.7 * over * Math.pow(1 - b, 3));
      return fo;
    }
    /** a direction to the point of the head that way: a heavy mantle in folds that sags to one side, the face under
     * it sunk at each eye (pits), and under those the mass the beard grows out of. There is no brow */
    function skullAt(d, out, pits = true) {
      const { x, y, z } = d;
      const up = smooth(-0.05, 0.85, y), front = smooth(-0.1, 0.5, z);
      let r = 1 + 0.16 * Math.exp(-(((y + 0.42) / 0.34) ** 2)) * front - 0.04 * Math.exp(-(((y - 0.16) / 0.22) ** 2)) * front;
      if (pits) for (const e of EYES) r -= 1.5 * e.R * Math.exp(-(1 - d.dot(e.d)) / (0.85 * e.R * e.R));
      for (const l of LOBES) r += l.a * Math.exp(-(1 - d.dot(l.d)) / l.w);
      r += folds(x, y, z).h;
      const wide = 0.84 + 0.3 * up + 0.08 * x * up;
      out.set(x * wide * r, y * (0.9 + 0.2 * up) * r, z * (0.8 + 0.3 * up) * r - 0.4 * up * up);
      out.x += 0.18 * up * up; out.y -= 0.1 * up * Math.max(0, x);
      return out.multiplyScalar(1 + 0.16 * smooth(0.16, 0.75, y));
    }
    const tv = V(), tv2 = V(), tv3 = V();
    const sg = new THREE.SphereGeometry(1, 128, 88);
    sg.rotateY(-Math.PI / 2);                       // the seam to the back
    // The mantle is the part that pulses: a slow swell that climbs it, more on the crests of the folds than in
    // the creases, so the folds open and close; the lobes fill one after another; and a few places where
    // something under the skin beats twice as fast
    const THROB = [
      ...Array.from({ length: 7 }, () => ({ d: V(rnd.range(-0.8, 0.8), rnd.range(0.3, 1), rnd.range(-0.5, 0.9)).normalize(), a: rnd.range(0.025, 0.05), w: rnd.range(0.02, 0.05), ph: rnd.range(0, 1), per: 0.85 })),
      ...LOBES.map((l) => ({ d: l.d, a: 0.4 * l.a, w: l.w, ph: l.ph, per: l.per })),
    ];
    const NT = THROB.length;
    /** how much a place on the head takes part in the pulse: its share of the slow swell, how late it is, and
     * its share of each throb (written into T from o) */
    function pulseOf(d, T, o) {
      for (let j = 0; j < NT; j++) T[o + j] = THROB[j].a * Math.exp(-(1 - d.dot(THROB[j].d)) / THROB[j].w);
      return { w: smooth(0.25, 0.8, d.y) * (0.45 + 0.55 * folds(d.x, d.y, d.z).crest), ph: 0.2 * (1 - d.y) - 0.05 * d.z };
    }
    const beat = (ph) => Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * (ph - Math.floor(ph))), 1.4);
    const swell = (w, ph, T, o, t) => {
      let m = 0.085 * w * beat(t / 1.7 - ph);
      for (let j = 0; j < NT; j++) { const a = T[o + j]; if (a > 1e-4) m += a * beat(t / THROB[j].per - THROB[j].ph - ph); }
      return m;
    };
    const sp = sg.attributes.position, NV = sp.count;
    const skBase = new Float32Array(NV * 3), skW = new Float32Array(NV), skPh = new Float32Array(NV), skT = new Float32Array(NV * NT);
    const skTone = new Float32Array(NV), skCrease = new Float32Array(NV);
    for (let i = 0; i < NV; i++) {
      tv2.fromBufferAttribute(sp, i).normalize();
      const p = pulseOf(tv2, skT, i * NT);
      skW[i] = p.w; skPh[i] = p.ph;
      let pit = 0;
      for (const e of EYES) pit += Math.exp(-(1 - tv2.dot(e.d)) / (2.4 * e.R * e.R));
      // darker on top and in every crease and socket, paler and fleshier underneath
      skTone[i] = 0.75 * (1 - smooth(-0.75, 0.05, tv2.y));
      skCrease[i] = clamp01(0.9 * folds(tv2.x, tv2.y, tv2.z).crease + 1.1 * pit + 0.45 * smooth(0.3, 1, tv2.y));
      skullAt(tv2, tv);
      sp.setXYZ(i, tv.x, tv.y, tv.z);
      skBase[i * 3] = sp.getX(i); skBase[i * 3 + 1] = sp.getY(i); skBase[i * 3 + 2] = sp.getZ(i);
    }
    // the pattern is painted where the skin was built, so it rides the skin as that swells
    sg.setAttribute('rest', new THREE.BufferAttribute(skBase.slice(), 3));
    sg.setAttribute('tone', new THREE.BufferAttribute(skTone, 1));
    sg.setAttribute('crease', new THREE.BufferAttribute(skCrease, 1));
    sg.computeVertexNormals();
    /** the skin swelling and going down again at t; k 0 puts the skull back exactly as it was built */
    function pulseHead(t, k) {
      for (let i = 0; i < NV; i++) {
        const m = 1 + (k > 0 ? k * swell(skW[i], skPh[i], skT, i * NT, t) : 0);
        sp.setXYZ(i, skBase[i * 3] * m, skBase[i * 3 + 1] * m, skBase[i * 3 + 2] * m);
      }
      sp.needsUpdate = true;
      sg.computeVertexNormals();
    }
    const H = new THREE.Group();
    H.matrixAutoUpdate = false;
    const skull = kit.mesh(sg, skin);
    skull.frustumCulled = false;
    H.add(skull);
    root.add(H);
    const eyeSkin = kit.shade(hide, 0.3);

    // The eyes are two meshes for all seven: a dark wet ball with a pale iris and a bar of a pupil lying across
    // it, and a heavy ring of lid that leaves a slot to see it through. Nothing in them blinks
    const IRIS = kit.shade(kit.blend(PALETTE.bone, PALETTE.green, 0.32), 0.1), IRIS_RIM = kit.shade(kit.blend(PALETTE.green, PALETTE.slate, 0.5), 0.35);
    const eyeMat = MAT.make('wet', '#14111a', { rim: 0, paint: (base) => {
      const p = positionGeometry, fr = smoothstep(0, 0.2, p.z), rr = p.xy.length();
      const iris = smoothstep(0.6, 0.66, rr).oneMinus().mul(fr), rim = smoothstep(0.36, 0.62, rr);
      const bar = smoothstep(0.11, 0.16, p.y.abs()).oneMinus().mul(smoothstep(0.42, 0.5, p.x.abs()).oneMinus()).mul(fr);
      return mix(mix(base, mix(color(IRIS), color(IRIS_RIM), rim), iris), color('#040405'), bar);
    } });
    const lidMat = MAT.make('skin', kit.shade(kit.blend(hideHex, BRUISE, 0.5), 0.5), { rough: 0.9, rim: 0.1, rimPow: 2.4 });
    const balls = kit.instanced(new THREE.SphereGeometry(1, 20, 14), eyeMat, EYES.length), lids = kit.instanced(new THREE.TorusGeometry(1, 0.46, 8, 24), lidMat, EYES.length);
    balls.frustumCulled = lids.frustumCulled = false;
    H.add(balls, lids);
    {
      const bx = V(), by = V(), mb = new THREE.Matrix4(), qt = new THREE.Quaternion(), UP = V(0, 1, 0), ZA = V(0, 0, 1);
      for (const e of EYES) {
        // the way the skin faces there, from the skin without its socket
        const p0 = skullAt(e.d, V(), false);
        bx.crossVectors(UP, e.d).normalize(); by.crossVectors(e.d, bx);
        skullAt(tv.copy(e.d).addScaledVector(bx, 0.07).normalize(), tv2, false).sub(p0);
        skullAt(tv.copy(e.d).addScaledVector(by, 0.07).normalize(), tv3, false).sub(p0);
        const n = V().crossVectors(tv2, tv3).normalize();
        bx.crossVectors(UP, n).normalize(); by.crossVectors(n, bx);
        e.qs.setFromRotationMatrix(mb.makeBasis(bx, by, n));
        e.ql.copy(e.qs).multiply(qt.setFromAxisAngle(ZA, e.tilt));
        e.c.copy(p0).addScaledVector(n, -1.0 * e.R);
        e.lid.copy(p0).addScaledVector(n, -0.45 * e.R);
        e.T = new Float32Array(NT);
        const p = pulseOf(e.d, e.T, 0);
        e.w = p.w; e.ph = p.ph;
      }
    }
    const em = new THREE.Matrix4(), eq = new THREE.Quaternion(), es = V(), eg = V(), camL = V(), hInv = new THREE.Matrix4(), Z1 = V(0, 0, 1);
    /** the eyes at t: each rides the skin, and turns in its socket to whoever is looking, as far as the socket
     * lets it. The two large ones never leave you; the small ones look about, a jump and then a hold, each on its
     * own clock. k 0 puts them back exactly as they were built */
    function setEyes(t, k) {
      const c = k > 0 ? kit.camera() : null;
      if (c) camL.fromArray(c.position).applyMatrix4(hInv.copy(H.matrix).invert());
      EYES.forEach((e, i) => {
        const m = 1 + (k > 0 ? swell(e.w, e.ph, e.T, 0, t) : 0);
        tv.copy(e.c).multiplyScalar(m);
        if (c) eg.copy(camL).sub(tv).normalize().applyQuaternion(eq.copy(e.qs).invert()); else eg.set(0, 0, 1);
        if (k > 0 && i > 1) {
          const n = Math.floor(t * e.rate + 7 * e.ph);
          eg.x += 0.55 * kit.noise1(n * 3.7, 30 + i); eg.y += 0.3 * kit.noise1(n * 5.3, 50 + i);
          eg.normalize();
        }
        const h = Math.hypot(eg.x, eg.y), lim = 0.46;
        if (eg.z < 0 || h > lim) { const s = lim / Math.max(h, 1e-5); eg.set(eg.x * s, eg.y * s, Math.sqrt(1 - lim * lim)); }
        eq.setFromUnitVectors(Z1, eg).premultiply(e.qs);
        balls.setMatrixAt(i, em.compose(tv, eq, es.setScalar(e.R)));
        tv.copy(e.lid).multiplyScalar(m);
        lids.setMatrixAt(i, em.compose(tv, e.ql, es.set(e.R * 1.2, e.R * 0.72, e.R * 1.1)));
      });
      balls.instanceMatrix.needsUpdate = lids.instanceMatrix.needsUpdate = true;
    }
    setEyes(0, 0);

    /* ---- the beard: the tentacles of its face, thirteen of them in one mesh ---- */
    const BS = 14, BR = 6, BV = BS * BR + 1;       // rings along a strand, points round a ring, points in a strand
    // [where on the face it grows from (x, y), how long it is]: a row under the eyes, a longer row under that
    const BEARD = [[-0.7, -0.29, 0.5], [-0.46, -0.26, 0.62], [-0.2, -0.2, 0.46], [0.08, -0.27, 0.66], [0.34, -0.21, 0.5], [0.6, -0.25, 0.44],
      [-0.6, -0.5, 0.95], [-0.36, -0.6, 1.2], [-0.12, -0.52, 0.82], [0.12, -0.62, 1.08], [0.36, -0.52, 0.9], [0.56, -0.48, 0.7], [-0.02, -0.8, 1]]
      .map(([x, y, L]) => {
        const d = V(x, y, Math.sqrt(Math.max(0.05, 1 - x * x - y * y))).normalize();
        return { d, at: skullAt(d, V()).multiplyScalar(0.95), L, r0: 0.05 + 0.04 * L, rate: rnd.range(1.3, 2.4), ph: rnd.range(0, 6.3), amp: rnd.range(0.5, 0.9), sx: rnd.range(-0.2, 0.2) + 0.25 * x, curl: rnd.range(0.2, 0.9), P: [...Array(BS + 1)].map(() => V()) };
      });
    const BN = BEARD.length;
    const bg = new THREE.BufferGeometry(), bPos = new Float32Array(BN * BV * 3), bRest = new Float32Array(BN * BV * 3), bTone = new Float32Array(BN * BV);
    {
      const ix = [];
      BEARD.forEach((b, s) => {
        const o = s * BV;
        for (let i = 0; i < BS; i++) for (let j = 0; j < BR; j++) {
          const v = o + i * BR + j, a = (j / BR) * Math.PI * 2, u = i / BS;
          bRest[v * 3] = Math.cos(a) * 0.07 + s; bRest[v * 3 + 1] = Math.sin(a) * 0.07; bRest[v * 3 + 2] = u * b.L + 1.7 * s;
          bTone[v] = 0.05 + 0.25 * u;
          const v1 = o + i * BR + ((j + 1) % BR);
          if (i < BS - 1) ix.push(v, v1, v + BR, v1, v1 + BR, v + BR); else ix.push(v, v1, o + BV - 1);
        }
        bRest[(o + BV - 1) * 3] = s; bRest[(o + BV - 1) * 3 + 2] = b.L + 1.7 * s; bTone[o + BV - 1] = 0.3;
      });
      bg.setIndex(ix);
    }
    bg.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    bg.setAttribute('rest', new THREE.BufferAttribute(bRest, 3));
    bg.setAttribute('tone', new THREE.BufferAttribute(bTone, 1));
    bg.setAttribute('crease', new THREE.BufferAttribute(new Float32Array(BN * BV), 1));
    const beard = kit.mesh(bg, skin);
    beard.frustumCulled = false;
    root.add(beard);
    const bd = V(), bT = V(), bN = V(), bB = V();
    /** the beard at t, hanging from the head where setHead last put it. Each strand leaves the face the way the
     * skin faces, turns to hang, and writhes along its length at its own rate with the end curled up. It is
     * dragged the way the head has just come from (lagA, lagB: where the head was a moment ago, less where it
     * is), more towards its end, so the ends arrive after the head has stopped. No strand changes length, and
     * every point is kept off the calendar. live 0 lays it exactly as it was built */
    function layBeard(t, live, lagA, lagB) {
      BEARD.forEach((b, s) => {
        const P = b.P, o = s * BV, step = b.L / BS;
        tv2.copy(b.d).transformDirection(H.matrix);
        P[0].copy(b.at).applyMatrix4(H.matrix);
        for (let i = 1; i <= BS; i++) {
          const u = i / BS, w = smooth(0, 0.5, u), a = live * b.amp * (0.2 + 0.8 * u), ph = t * b.rate - 6.5 * u + b.ph;
          const hook = b.curl * smooth(0.55, 1, u) * (0.75 + 0.25 * live * Math.sin(0.7 * t + b.ph));
          bd.set(tv2.x * (1 - w) + b.sx * w + a * Math.sin(ph), tv2.y * (1 - w) - w + 1.1 * hook, tv2.z * (1 - w) + 0.1 * w + a * Math.cos(0.83 * ph + 1.3) + 0.3 * hook);
          if (live) bd.addScaledVector(lagA, 1.5 * u).addScaledVector(lagB, 0.9 * u * u);
          P[i].copy(P[i - 1]).addScaledVector(bd.normalize(), step);
        }
        for (let i = 1; i <= BS; i++) keepOff(P[i], b.r0 * (1 - 0.8 * (i / BS)) + 0.008);
        for (let i = 0; i < BS; i++) {
          bT.subVectors(P[i + 1], P[Math.max(0, i - 1)]).normalize();
          if (Math.abs(bT.z) > 0.95) bN.set(1, 0, 0); else bN.set(0, 0, 1);
          bN.addScaledVector(bT, -bN.dot(bT)).normalize();
          bB.crossVectors(bT, bN);
          const r = b.r0 * (1 - 0.8 * (i / BS));
          for (let j = 0; j < BR; j++) {
            const a = (j / BR) * Math.PI * 2, cs = Math.cos(a) * r, sn = Math.sin(a) * r, v = (o + i * BR + j) * 3;
            bPos[v] = P[i].x + bN.x * cs + bB.x * sn; bPos[v + 1] = P[i].y + bN.y * cs + bB.y * sn; bPos[v + 2] = P[i].z + bN.z * cs + bB.z * sn;
          }
        }
        const v = (o + BV - 1) * 3;
        bPos[v] = P[BS].x; bPos[v + 1] = P[BS].y; bPos[v + 2] = P[BS].z;
      });
      bg.attributes.position.needsUpdate = true;
      bg.computeVertexNormals();
    }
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
    const patch = kit.mesh(pg, patchMat);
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
    // where the head is kept, where the first pull leaves it (out round the side, low: the mantle is still behind
    // the calendar) and where it ends up, over the corner
    const HID = V(X0 + 1.5, Y1 - 1.5, Z0 - 0.92), SIDE = V(X0 - 0.6, Y1 - 1.45, Z0 - 0.92), PEEK = V(X0 - 0.95, Y1 + 0.02, Z0 - 0.92), hp = V(), lagA = V(), lagB = V();
    const E1 = HAUL[0][1];
    const headPos = (E, o) => (E < E1 ? o.lerpVectors(HID, SIDE, E / E1) : o.lerpVectors(SIDE, PEEK, (E - E1) / (1 - E1)));
    /** how far out the head is at t (0 hidden, 1 over the corner), for where it was a moment ago */
    const haulE = (t, extra) => { let E = 0; for (const [th, to] of HAUL) E = lerp(E, to, ease.lunge((t - th) / 0.3)); return E * (1 - Math.max(ease.strike((t - T_VAN) / 0.3), extra)); };
    let shown = true;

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
      headPos(E, hp);
      // It comes round the side first, low, its face turned along the edge so that the eyes are what shows; then
      // it rises over the corner and turns to us. Through the hold it leans out a little further, slowly
      const turn = clamp01((E - E1) / (1 - E1)), lean = ease.creep((t - 6.35) / 1.7) * (1 - van);
      pose.x = hp.x - 0.06 * lean; pose.y = hp.y - 0.02 * lean; pose.z = hp.z;
      pose.yaw = lerp(-0.55, 0.32, turn) + 0.04 * lean; pose.pitch = lerp(0.1, 0.05, turn); pose.roll = lerp(0.15, 0.1, turn) + 0.05 * lean; pose.s = HEAD_S; pose.sq = 0;
      if (E > 0.004) {
        setHead(pose);
        H.visible = skull.visible = balls.visible = lids.visible = beard.visible = true;
        shown = true;
        // the parts of it that move the way a living thing does: the skin, the beard, the small eyes. The rest holds
        pulseHead(t, 1);
        setEyes(t, 1);
        layBeard(t, 1, headPos(haulE(t - 0.1, extra), lagA).sub(hp).clampLength(0, 0.8), headPos(haulE(t - 0.26, extra), lagB).sub(hp).clampLength(0, 0.8));
      } else hideTitan();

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
    /** out of sight, and exactly as it was built */
    function hideTitan() {
      H.visible = skull.visible = balls.visible = lids.visible = beard.visible = false;
      if (!shown) return;
      pose.x = HID.x; pose.y = HID.y; pose.z = HID.z; pose.yaw = pose.pitch = pose.roll = pose.sq = 0; pose.s = HEAD_S;
      setHead(pose);
      pulseHead(0, 0); setEyes(0, 0); layBeard(0, 0);
      shown = false;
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

    // The one real lamp hangs just under this door's top board and casts no shadow, so it lit the pale undersides
    // of whatever lay on the top rail from below. While the thing is outside the lamp is borrowed
    // (root.userData.glow): the same light, lower in the room, its reach stopping at the top of the calendar
    const lampLow = { k: 3.4, colour: '#F3DC92', at: V(0.04, -0.14, -0.03), distance: Y1 + 0.14, decay: 1.6 };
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
        // from the clack of the small door the lamp is the borrowed one, low in the room (lampLow)
        root.userData.glow = t >= T_CLACK / T_IN ? lampLow : null;
        // the camera goes right in for the small door, then draws back and across for the corner
        root.userData.pull = 2 * (1 - smooth(T_GONE - 0.2, T_GONE - 0.03, t)) - 0.7 * smooth(T_GONE - 0.1, T_GONE + 0.25, t) * (1 - smooth(8.4, 9, t));
      } else {
        // asleep again, or settling: exactly the pose a reload shows, with nothing left over from being woken
        if (!waking) look.k = look.yaw = look.pitch = look.t = 0;
        rest(s.phase === 'static' ? 1 : s.settle, s);
        placeCups();
        root.userData.quake = null;
        root.userData.glow = null;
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
      { name: 'head eyes', objects: [balls, lids], probe: () => EYES.map((e) => V().copy(e.c).applyMatrix4(H.matrix).toArray().concat(e.R * pose.s)) },
      { name: 'beard', objects: [beard], probe: () => BEARD.flatMap((b) => [4, 8, 11, BS].map((i) => b.P[i].toArray().concat(b.r0 * (1 - 0.8 * (i / BS))))) },
      ...IN.map((i) => ({ name: `face tentacle ${i + 1}`, objects: [ten[i].tube], probe: () => ten[i].P.map((p, n) => [p.x, p.y, p.z, ten[i].rad((1 - n / (PTS - 1)) * ten[i].vis) * ten[i].k]).reverse() })),
    ];
    root.userData.quake = null;
    root.userData.glow = null;
    pose.x = HID.x; pose.y = HID.y; pose.z = HID.z; setHead(pose);
    hideTitan();
    update(still);

    return { root, update, look: lookAt };
  },
};
