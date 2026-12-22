/* Day 24: Cthulhu (Robin, 2026-12-22).
 *
 * 1. The door opens on black space. A head swells up out of it and presses at the opening, which is too small
 *    for it: one eye against the gap, the boards shoved, face tentacles out over the lip and flapping.
 * 2. It gives up and goes back into the black.
 * 3. A tentacle comes over the calendar's top edge by the top left corner, a second round the left side, a
 *    third over the top further along. Then the whole of it heaves round the corner: head, the rest of the
 *    face tentacles, two wings, a hand on the top edge and a hand on the left edge.
 * 4. It shakes the calendar (root.userData.quake, read by main.js: door 24's exception in the contract).
 * 5. It is snatched away as fast as it came. At rest the head sits small in the black behind the door.
 *
 * Outside the door nothing passes through the calendar: every point of every tentacle, finger and arm goes
 * through solid(), which keeps it off the calendar's box (kit.calendar) and off this door's lip and boards;
 * the head and body travel a path that swings round the box's back left edge. */
import * as THREE from 'three';
import { makeEye } from './eye.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FACE = 8, PTS = 24, SUCK = 12, RW = 6, SUB = 3;
const T_GONE = 3.95, T_HER = [4.4, 4.95, 5.5], T_FORM = 6.1, T_VAN = 8.0;
const KEYS = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 's', 'sq'];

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

    const hide = kit.blend(PALETTE.green, PALETTE.slate, 0.6);
    const skin = kit.mat(kit.shade(hide, 0.22), { rough: 0.6, print: 'dots', printScale: 22 });
    const armMat = kit.mat(kit.shade(hide, 0.3), { rough: 0.55, print: 'dots', printScale: 26, under: kit.blend(kit.tint(hide, 0.25), PALETTE.bone, 0.4) });
    const limbMat = kit.mat(kit.shade(hide, 0.36), { rough: 0.62, print: 'dots', printScale: 20 });
    const bulkMat = kit.mat(kit.shade(hide, 0.45), { rough: 0.7, print: 'dots', printScale: 14 });
    const boneMat = kit.mat(kit.tint(PALETTE.bone, 0.05), { rough: 0.7 });
    const wingMat = kit.mat(kit.shade(kit.blend(hide, PALETTE.purple, 0.3), 0.3), { rough: 0.8, print: 'hatch', printScale: 14, side: 'double' });

    /* ---- keeping off the calendar ---- */
    function keepOff(v, r) {
      const cx = Math.max(B.x0, Math.min(B.x1, v.x)), cy = Math.max(B.y0, Math.min(B.y1, v.y)), cz = Math.max(B.z0, Math.min(B.z1, v.z));
      const dx = v.x - cx, dy = v.y - cy, dz = v.z - cz, d = Math.hypot(dx, dy, dz);
      if (d >= r) return v;
      if (d > 1e-6) { const k = r / d; return v.set(cx + dx * k, cy + dy * k, cz + dz * k); }
      // inside it: out by the nearest of the front, the left side, the top and the back
      const f = B.z1 - v.z, l = v.x - B.x0, tp = B.y1 - v.y, bk = v.z - B.z0, m = Math.min(f, l, tp, bk);
      if (m === f) v.z = B.z1 + r; else if (m === l) v.x = B.x0 - r; else if (m === tp) v.y = B.y1 + r; else v.z = B.z0 - r;
      return v;
    }
    const inDoor = (v) => Math.abs(v.x) < w2 && Math.abs(v.y) < h2;
    /** off every solid: this door's lip, walls and boards inside its opening, the calendar's box everywhere else.
     * Once it is outside (beats 3 to 5) the opening counts as solid too: nothing of it goes back in that way */
    let outside = false;
    const solid = (v, r) => (!outside && inDoor(v) ? kit.keepOut(v, r) : keepOff(v, r));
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
    /** a direction to the point of the skull that way: a swollen mantle leaning back, a brow, two sockets, a pad the tentacles root in */
    function skullAt(d, out) {
      const { x, y, z } = d;
      const up = smooth(0, 0.9, y), front = smooth(-0.1, 0.5, z);
      let r = 1;
      r += Math.exp(-(((y - 0.1) / 0.1) ** 2)) * front * (0.07 + 0.07 * Math.abs(x)) * (1 - 0.7 * Math.exp(-((x / 0.14) ** 2)));
      r -= 0.15 * Math.exp(-(1 - d.dot(EYE_A)) / 0.022) + 0.12 * Math.exp(-(1 - d.dot(EYE_B)) / 0.014);
      r += 0.02 * Math.sin(y * 24 + 3 * Math.sin(x * 4 + z * 3)) * smooth(0.22, 0.6, y);
      r += 0.1 * Math.exp(-(((y + 0.52) / 0.26) ** 2)) * front;
      for (const l of LUMPS) r += l.a * Math.exp(-(1 - d.dot(l.d)) / l.w);
      const wide = 0.84 + 0.1 * up + (x > 0 ? 0.05 * x : 0);
      return out.set(x * wide * r, y * (0.9 + 0.4 * up) * r, z * (0.76 + 0.06 * up) * r - 0.16 * up * up);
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
    // two eyes, one much the larger
    const eyes = [[EYE_A, 0.2, 3], [EYE_B, 0.135, 11]].map(([d, R, seed], i) => {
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

    const pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, s: 1, sq: 0 };
    const zBack = -cavity.d + 0.03;
    const VOID = { x: 0.06, y: -0.04, z: zBack + 0.08, yaw: -0.15, pitch: 0, roll: 0.1, s: 0.07, sq: 0 };
    const REST = { x: 0.08, y: -0.06, z: Math.min(-0.3, zBack + 0.27), yaw: -0.4, pitch: 0.05, roll: 0.16, s: 0.26, sq: 0 };
    const PRESS = { x: 0.085, y: -0.075, z: zBack + 0.385, yaw: -0.34, pitch: 0.04, roll: 0.22, s: 0.38, sq: 0 };
    const mixPose = (o, a, b, k) => { for (const n of KEYS) o[n] = a[n] + (b[n] - a[n]) * k; return o; };
    function setHead(p) {
      H.position.set(p.x, p.y, p.z);
      H.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ');
      H.scale.set(p.s * (1 + 0.5 * p.sq), p.s * (1 + 0.4 * p.sq), p.s * (1 - p.sq));
      H.updateMatrix();
    }
    function stare(t) {
      const c = kit.camera();
      if (!c) { for (const e of eyes) e.setGaze(0.1, 0); return; }
      root.localToWorld(tv.fromArray(c.position));
      H.updateMatrixWorld(true);
      for (const e of eyes) e.aim(tv, t);
    }

    /* ---- the face tentacles ---- */
    const cupGeo = new THREE.LatheGeometry([[0, 0.02], [0.32, 0.05], [0.6, 0.2], [0.86, 0.5], [1, 0.42], [1.02, 0.12], [0.9, -0.2], [0.6, -0.3]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 12);
    const cups = kit.instanced(cupGeo, boneMat, FACE * SUCK);
    cups.frustumCulled = false;
    root.add(cups);
    const ten = [...Array(FACE)].map((_, i) => {
      const r0 = i < 3 ? 0.105 : 0.075, rad = (u) => r0 * Math.pow(1 - u, 0.85) + 0.007;
      const tube = kit.tube(armMat, { segments: i < 3 ? 44 : 32, radial: 8, radius: rad, under: true });
      tube.visible = false;
      root.add(tube);
      return { tube, rad, k: 1, kSet: 1, ph: 1.7 * i + 0.4, rate: 4.3 + 0.37 * ((i * 5) % 4),
        P: [...Array(PTS)].map(() => V()), snap: [...Array(PTS)].map(() => V()), W: [...Array(9)].map(() => V()), W2: [...Array(9)].map(() => V()), was: 0 };
    });
    function crAt(W, n, s, out) {
      const i = Math.max(0, Math.min(n - 2, Math.floor(s))), f = s - i, f2 = f * f, f3 = f2 * f;
      const a = W[Math.max(0, i - 1)], b = W[i], c = W[i + 1], d = W[Math.min(n - 1, i + 2)];
      const w = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 + (3 * p1 - p0 - 3 * p2 + p3) * f3);
      return out.set(w(a.x, b.x, c.x, d.x), w(a.y, b.y, c.y, d.y), w(a.z, b.z, c.z, d.z));
    }
    const nv = V(), sd = V(), dr = V();
    /** lay a tentacle along the first g of its n waypoints; the outer part lifts off the surface and sways */
    function lay(tn, n, g, t, lift, sway, from = 0.5) {
      const span = (n - 1) * g, P = tn.P;
      for (let k = 0; k < PTS; k++) {
        const u = k / (PTS - 1), p = crAt(tn.W, n, span * u, P[k]);
        if (!k) continue;
        const a = smooth(from, 1, u);
        if (a > 0) {
          outward(p, nv);
          sd.crossVectors(nv, dr.subVectors(p, P[k - 1]));
          const l = sd.length();
          p.addScaledVector(nv, lift * a * a);
          if (l > 1e-5) p.addScaledVector(sd, (sway * a * Math.sin(t * tn.rate * 0.6 + u * 5 + tn.ph)) / l);
        }
        solid(p, tn.rad(u) * tn.k * 1.1 + 0.008);
      }
      relax(P, (u) => tn.rad(u) * tn.k * 1.1 + 0.008);
      setTube(tn);
    }
    function setTube(tn) {
      if (Math.abs(tn.k - tn.kSet) > 0.002) { const k = tn.k; tn.tube.setRadius((u) => tn.rad(u) * k); tn.kSet = k; }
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

    // inside the door: the five that get out over the lip, and the way each goes (clear of the boards folded on the left)
    const IN = [2, 3, 1, 4, 7], IN_A = { 2: 0.14, 3: -0.7, 1: -1.31, 4: -1.71, 7: -2.06 };
    /** tentacle i inside: a short hook under the head (gk 0), out over the lip and along the face (gk 1) */
    function inWay(tn, i, gk, t, wk) {
      const a = IN_A[i], c = Math.cos(a), sn = Math.sin(a), W = tn.W, R = tn.W2, hs = pose.s / 0.26, side = c >= 0 ? 1 : -1;
      rootOf(i, W[0]);
      // the hook
      let ang = a - side * 0.3, x = W[0].x, y = W[0].y, z = W[0].z;
      for (let k = 1; k < 6; k++) {
        x += Math.cos(ang) * 0.04 * hs; y += Math.sin(ang) * 0.04 * hs; z -= 0.004 * hs;
        R[k].set(x, y, z);
        ang += side * (0.34 + 0.1 * wk * Math.sin(t * 1.4 + i + k * 0.5));
      }
      if (gk <= 0) { for (let k = 1; k < 6; k++) W[k].copy(R[k]); return 6; }
      const toRim = Math.min((w2 - 0.06) / Math.max(1e-3, Math.abs(c)), (h2 - 0.06) / Math.max(1e-3, Math.abs(sn)));
      const sw = 0.07 * Math.sin(t * 2.6 + tn.ph);
      W[1].copy(W[0]); W[1].x += c * 0.07; W[1].y += sn * 0.07; W[1].z += 0.06;
      W[2].set(c * toRim * 0.82, sn * toRim * 0.82, 0.07);
      W[3].set(c * (toRim + 0.2) - sn * sw * 0.4, sn * (toRim + 0.2) + c * sw * 0.4, ZF);
      W[4].set(c * (toRim + 0.42) - sn * sw, sn * (toRim + 0.42) + c * sw, ZF);
      W[5].set(c * (toRim + 0.6) + sn * sw * 1.4, sn * (toRim + 0.6) - c * sw * 1.4, ZF);
      for (let k = 1; k < 6; k++) W[k].lerpVectors(R[k], W[k], gk);
      return 6;
    }
    function insideTentacles(t, grow, flap, wk) {
      for (let o = 0; o < FACE; o++) if (!IN.includes(o)) ten[o].tube.visible = false;
      IN.forEach((i, o) => {
        const tn = ten[i], gk = grow(o);
        tn.k = pose.s / 0.72;
        const n = inWay(tn, i, gk, t, wk);
        const beat = Math.pow(Math.max(0, Math.sin(t * tn.rate + tn.ph)), 2) * flap * gk;
        lay(tn, n, 1, t, 0.015 * gk + 0.2 * beat, 0.05 * flap * gk, 0.45);
        tn.beat = beat;
      });
    }

    /* ---- the rest of it, which only the outside sees ---- */
    const titanMeshes = [];
    const show = (list, v) => { for (const m of list) m.visible = v; };
    const tg = new THREE.SphereGeometry(1, 30, 22);
    for (let i = 0, sp = tg.attributes.position; i < sp.count; i++) {
      tv.fromBufferAttribute(sp, i).normalize();
      let r = 1 + 0.05 * Math.sin(tv.x * 7 + tv.y * 5) * Math.sin(tv.z * 6 + tv.y * 3);
      r += 0.16 * Math.exp(-(1 - tv.dot(tv2.set(0.55, 0.62, 0.1).normalize())) / 0.08) + 0.13 * Math.exp(-(1 - tv.dot(tv2.set(-0.6, 0.6, -0.1).normalize())) / 0.08);
      sp.setXYZ(i, tv.x * 0.7 * r, tv.y * r, tv.z * 0.55 * r);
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
    const GRIP = [[0.11, -0.3], [0.13, -0.05], [0.07, 0.115], [-0.14, 0.125], [-0.32, 0.07]];
    const OPEN = [[0.55, -0.75], [0.7, -0.6], [0.84, -0.42], [0.93, -0.22], [0.97, 0.0]];
    const hands = [
      { E: V(X0 + 1.95, Y1, ZF), N: V(0, 1, 0), S: V(-1, 0, 0), sh: V(0.3, 0.7, -0.25), bend: 1.1, back: 0.35 },
      { E: V(X0, Y1 - 1.9, ZF), N: V(-1, 0, 0), S: V(0, -1, 0), sh: V(0.2, -0.45, -1.0), bend: 0.55, back: 0.5 },
    ].map((h, n) => {
      h.fing = [...Array(4)].map(() => kit.tube(limbMat, { segments: 12, radial: 7, radius: (u) => 0.052 - 0.018 * u }));
      h.F = h.fing.map(() => [...Array(5)].map(() => V()));
      h.palm = kit.mesh(palmGeo, limbMat);
      h.palm.quaternion.setFromRotationMatrix(m4.makeBasis(tv.copy(h.S).negate(), h.N, tv2.set(0, 0, 1)));
      h.palm.scale.set(0.22, 0.085, 0.2);
      h.arm = kit.tube(limbMat, { segments: 16, radial: 9, radius: (u) => 0.15 - 0.045 * u });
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
        const o = (j - 1.5) * 0.115, P = h.F[j];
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
      { sh: V(0.15, 0.8, -0.5), reach: V(0.9, 1.15, -0.5), ang: [1.08, 0.7, 0.32, -0.07], len: [2.3, 2.7, 2.6, 2.2], fold: 1.3, body: V(0.2, -0.6, -0.55), ph: 0 },
      { sh: V(-0.35, 0.75, -0.45), reach: V(-0.25, 1.0, -0.2), ang: [1.66, 2.1, 2.5, 2.95], len: [2.0, 2.3, 2.2, 1.8], fold: 1.85, body: V(-0.3, -0.6, -0.5), ph: 1.3 },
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
      w.arm = kit.tube(limbMat, { segments: 8, radial: 6, radius: (u) => 0.08 - 0.035 * u });
      w.fing = [...Array(4)].map(() => kit.tube(limbMat, { segments: 10, radial: 5, radius: (u) => 0.036 * (1 - u) + 0.008 }));
      w.A = [...Array(5)].map(() => [...Array(RW)].map(() => V()));
      w.armP = [V(), V(), V()];
      w.meshes = [w.mem, w.arm, ...w.fing];
      root.add(...w.meshes); titanMeshes.push(...w.meshes);
      return w;
    });
    const wr = V(), ws = V();
    function poseWing(w, un, t, torsoAt) {
      const on = un > 0.01;
      show(w.meshes, on);
      if (!on) return;
      ws.copy(torsoAt).add(w.sh);
      ws.z = Math.min(ws.z, Z0 - 0.25);            // wholly behind the calendar, whatever the body does
      wr.copy(ws).addScaledVector(w.reach, 0.25 + 0.75 * un);
      w.armP[0].copy(ws); w.armP[1].lerpVectors(ws, wr, 0.5); w.armP[1].y += 0.1; w.armP[2].copy(wr);
      w.arm.setPoints(w.armP);
      const beat = 0.07 * Math.sin(t * 2.4 + w.ph) * un;
      for (let i = 0; i < 4; i++) {
        const ang = lerp(w.fold + 0.05 * (i - 1.5), w.ang[i], un) + beat * (1 + 0.3 * i), L = w.len[i] * (0.2 + 0.8 * un);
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

    /** beats 3 to 5: outside. `extra` pulls everything back out of sight (the settle, if it is cut short) */
    function titan(t, s, extra, quiet) {
      outside = true;
      const v0 = clamp01((t - T_VAN) / 0.4), vk = Math.max(v0 * v0, extra), stay = 1 - vk;
      const arr = clamp01((t - T_FORM) / 0.65), Ein = Math.pow(arr, 2.4), E = Ein * stay, e1 = 1 - E;
      hp.set(e1 * e1 * PA.x + 2 * e1 * E * PB.x + E * E * PC.x, e1 * e1 * PA.y + 2 * e1 * E * PB.y + E * E * PC.y, e1 * e1 * PA.z + 2 * e1 * E * PB.z + E * E * PC.z);
      tp.set(hp.x - 0.55, hp.y - 1.2, hp.z - 0.95);
      // the shaking it gives the calendar once both hands are on
      const hold = smooth(6.78, 6.95, t) * (1 - smooth(7.55, 7.95, t)) * stay, heave = Math.abs(Math.sin((t - 6.9) * 8));
      const tau = t - (T_FORM + 0.65), land = tau > 0 ? Math.exp(-tau * 7) * Math.cos(tau * 16) * stay : 0;
      const loom = smooth(6.9, 7.6, t) * stay;
      pose.x = hp.x; pose.y = hp.y - 0.05 * land + 0.02 * hold * Math.sin(t * 16); pose.z = hp.z + 0.07 * land + 0.14 * loom;
      pose.yaw = 0.5; pose.pitch = 0.12 + 0.06 * loom; pose.roll = -0.18 * E + 0.04 * hold * Math.sin(t * 8); pose.s = 0.72; pose.sq = 0;
      setHead(pose);
      H.visible = E > 0.004;
      torso.visible = E > 0.004;
      torso.position.copy(tp);
      torso.rotation.set(0.1, 0.3, -0.12 + 0.03 * hold * Math.sin(t * 8));
      for (const e of eyes) { e.setLids(lerp(0.75, 1, pulse(tau, 2))); e.setPupil(0.2); }
      if (H.visible) stare(t);

      Q = 0;
      // the three round the corner
      const c = smooth(0.1, 0.9, E);
      for (let h = 0; h < 3; h++) {
        const tn = ten[h], d = HER[h], x = t - T_HER[h], g = easeOut(clamp01(x / 0.62)) * stay;
        if (g < 0.18) { tn.tube.visible = false; continue; }
        tn.k = 1;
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
        const down = smooth(0.34, 0.5, x);
        lay(tn, 9, g, t, 0.34 * (1 - down) + 0.012 * (1 + Math.sin(t * 2.3 + h)) + 0.03 * hold * heave, 0.03 + 0.06 * (1 - down), 0.5);
        if (once('land' + h, T_HER[h] + 0.5, t)) { cue(s, quiet, 'thud', tn.P[PTS - 4], 0.9, 1); cue(s, quiet, 'wet', tn.P[PTS - 2], 0.8, 0.8); }
        Q = Math.max(Q, 0.42 * pulse(x - 0.5) * stay);
      }
      // the rest of the face, with the head
      const gr = smooth(0, 1, (t - 6.55) / 0.45) * smooth(0.7, 1, stay);
      for (let i = 3; i < FACE; i++) {
        const tn = ten[i], W = tn.W;
        if (gr < 0.02) { tn.tube.visible = false; continue; }
        tn.k = 1;
        rootOf(i, W[0]);
        fanOf(i, 0.3, W[1]);
        if (DRAPE[i]) DRAPE[i].forEach((a, k) => W[k + 2].set(X0 + a[0], Y1 + a[1], a[2]));
        else {
          let ang = HANG[i][0], x = W[1].x, y = W[1].y;
          for (let k = 2; k < 7; k++) {
            x += Math.cos(ang) * 0.16; y += Math.sin(ang) * 0.16;
            W[k].set(x, y, W[1].z + 0.05 * (k - 1) + 0.03 * Math.sin(t * 1.7 + k + i));
            ang += 0.12 * Math.sin(t * 1.1 + tn.ph) + HANG[i][1];
          }
        }
        lay(tn, 7, gr, t, DRAPE[i] ? 0.012 + 0.03 * hold * heave : 0, DRAPE[i] ? 0.02 : 0.05, 0.5);
      }
      // the hands: the top edge, then the left
      const hk = [[6.3, 6.55, 6.72], [6.45, 6.68, 6.85]];
      hands.forEach((h, n) => {
        const [a, b, d] = hk[n], rise = smooth(a, b, t) * (1 - smooth(0, 0.6, vk)), gp = clamp01((t - b) / (d - b));
        poseHand(h, rise * smooth(0.25, 0.6, Ein), gp * gp * (1 - smooth(0, 0.35, vk)), tp);
        if (once('slam' + n, d, t)) { cue(s, quiet, 'thud', h.palm.position, 1.3, 1); cue(s, quiet, 'creak', h.E, 1, 1); }
        Q = Math.max(Q, (n ? 0.9 : 1) * pulse(t - d, 4) * stay);
      });
      claws.instanceMatrix.needsUpdate = true;
      const un = smooth(6.45, 7.1, t) * stay;
      for (const w of wings) poseWing(w, un, t, tp);
      Q = Math.max(Q, hold * (0.6 + 0.4 * heave), 0.55 * pulse(t - T_VAN - 0.05, 4) * (t < T_VAN + 0.05 ? 0 : 1));
      if (once('rumble', 6.68, t)) cue(s, quiet, 'rumble', hp, 1.2, 1);
      if (once('strain', 7.25, t)) cue(s, quiet, 'creak', hands[1].E, 1.1, 1);
      if (once('gone', T_VAN + 0.1, t)) cue(s, quiet, 'thud', hp, 0.8, 1);
    }
    function hideTitan() {
      show(titanMeshes, false);
      for (let j = 0; j < 8; j++) claws.setMatrixAt(j, ZERO);
      claws.instanceMatrix.needsUpdate = true;
    }

    /** beats 1 and 2: at its own door */
    function inside(t, s) {
      outside = false;
      hideTitan();
      const from = s.fromStatic || 0;
      const a = smooth(0.15, 0.95, t), x = clamp01((t - 3.2) / 0.7), back = x * x;
      mixPose(pose, mixPose(pose, VOID, REST, from), PRESS, a);
      mixPose(pose, pose, VOID, back);
      // three shoves at the opening
      let shove = 0, n = 0;
      for (const ts of [1.15, 1.85, 2.55]) {
        const d = t - ts;
        if (d > 0 && d < 0.55) shove = Math.max(shove, d < 0.1 ? d / 0.1 : 1 - smooth(0.1, 0.55, d));
        if (once('shove' + n++, ts + 0.1, t)) { cue(s, false, 'thud', H.position, 0.9, 1); cue(s, false, 'creak', H.position, 0.9, 0.9); }
      }
      shove *= a * (1 - back);
      const st = a * (1 - back);
      pose.z += 0.05 * shove; pose.sq = 0.1 * shove;
      pose.x += 0.012 * kit.noise1(t * 3, 5) * st; pose.y += 0.01 * kit.noise1(t * 2.6, 9) * st;
      pose.roll += 0.05 * Math.sin(t * 2.3) * st; pose.yaw += (0.06 * Math.sin(t * 1.7 + 1) + 0.08 * shove) * st;
      setHead(pose);
      H.visible = t < T_GONE - 0.03;
      if (shove > 0.05 && s.touch) s.touch(tv.set(-w2 + 0.1, 0, -0.08), 0.8 * shove);
      for (const e of eyes) { e.setLids(lerp(0.3 + 0.6 * a, 1, shove)); e.setPupil(0.25); }
      stare(t);
      insideTentacles(t, (o) => easeOut(clamp01((t - 0.75 - 0.16 * o) / 0.55)) * (1 - smooth(3.0, 3.55, t)), 1 - smooth(2.95, 3.3, t), 0);
      for (const i of IN) { const tn = ten[i]; if (tn.was > 0.1 && tn.beat <= 0.1 && t < 3.1) cue(s, false, 'wet', tn.P[PTS - 3], 0.7, 0.7); tn.was = tn.beat; }
      if (t > T_GONE - 0.03) for (const tn of ten) tn.tube.visible = false;
      Q = 0.2 * shove;
    }

    /** at rest (k 1) and on the way to it: small in the black behind the door, lids low, tentacles hooked under it */
    const snap = { mode: 'gone', t: 0, pose: { ...REST } };
    const look = { k: 0, yaw: 0, pitch: 0, t: 0 };
    function rest(k, s) {
      let b = smooth(0, 1, k);
      if (snap.mode === 'out' && k < 0.3) { titan(snap.t, s, Math.max(0.02, smooth(0, 0.28, k)), true); placeCups(); return; }
      hideTitan();
      outside = false;
      if (snap.mode === 'in') mixPose(pose, snap.pose, REST, b);
      else { b = smooth(snap.mode === 'out' ? 0.32 : 0.05, 1, k); mixPose(pose, VOID, REST, b); }
      pose.yaw += 0.3 * look.yaw; pose.pitch -= 0.22 * look.pitch;
      pose.z += 0.012 * look.k * Math.sin(look.t * 1.1);
      setHead(pose);
      H.visible = pose.s > 0.074;
      const lid = lerp(0.36, 0.92, look.k) * (snap.mode === 'in' ? 1 : smooth(0, 0.6, b));
      eyes.forEach((e, i) => { e.setLids(lid * (i ? 0.8 : 1)); e.setPupil(lerp(0.3, 0.55, look.k)); e.setGaze(0.12 + 0.8 * look.yaw, -0.05 + 0.7 * look.pitch); });
      insideTentacles(look.t, () => 0, 0, look.k);
      if (snap.mode === 'in' && b < 1) for (const i of IN) {
        const tn = ten[i];
        for (let n = 1; n < PTS; n++) solid(tn.P[n].lerpVectors(tn.snap[n], tn.P[n], b), tn.rad(n / (PTS - 1)) * tn.k + 0.005);
        setTube(tn);
      }
      if (!H.visible) for (const tn of ten) tn.tube.visible = false;
    }

    function update(s) {
      if (s.phase === 'present') {
        const t = s.t;
        if (t < lastT - 0.05) fired.clear();
        lastT = t;
        if (t < T_GONE) inside(t, s); else titan(t, s, 0, false);
        placeCups();
        snap.mode = t < T_GONE - 0.05 ? 'in' : t < T_VAN + 0.4 ? 'out' : 'gone';
        snap.t = t;
        Object.assign(snap.pose, pose);
        if (snap.mode === 'in') for (const i of IN) for (let n = 0; n < PTS; n++) ten[i].snap[n].copy(ten[i].P[n]);
        root.userData.quake = Q;
        root.userData.screen = t > 6.6 ? { shake: 0.5 * Q } : null;
        // the camera draws back for the corner, so there is room for it
        root.userData.pull = -0.45 * smooth(4.1, 4.8, t) * (1 - smooth(8.4, 9, t));
      } else {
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
      // woken: the lids lift, the eyes and a little of the head go to the pointer, the hooks stir
      const f = follow.update(Math.atan2(s.pointer.x - REST.x, 0.7), Math.atan2(s.pointer.y - REST.y, 0.7), s);
      look.k = s.wake; look.yaw = f.yaw; look.pitch = f.pitch; look.t = s.t;
      const m = snap.mode;
      snap.mode = 'gone';
      update(still);
      snap.mode = m;
      look.k = 0; look.yaw = 0; look.pitch = 0; look.t = 0;
    }

    // for the checks
    const chainOf = (name, tube, collar) => {
      const pts = [], seg = tube.under ? tube.under.length - 1 : 12;
      for (let i = 0; i <= seg; i += 2) { const fr = tube.frameAt(i / seg); pts.push([fr.p.x, fr.p.y, fr.p.z, fr.r]); }
      return { name, collar, pts };
    };
    root.userData.chains = () => {
      const list = [], hc = [H.position.x, H.position.y, H.position.z, 1.12 * pose.s];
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
      { name: 'head', objects: [skull], probe: () => [[H.position.x, H.position.y, H.position.z, 0.9 * pose.s]] },
      ...eyes.flatMap((e, i) => e.parts(root, i ? 'small eye' : 'large eye')),
      ...IN.map((i) => ({ name: `face tentacle ${i + 1}`, objects: [ten[i].tube], probe: () => ten[i].P.map((p, n) => [p.x, p.y, p.z, ten[i].rad(n / (PTS - 1)) * ten[i].k]).reverse() })),
    ];
    root.userData.quake = 0;
    hideTitan();
    update(still);

    return { root, update, look: lookAt };
  },
};
