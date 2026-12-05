/* Day 7: the fingers. A skeletal hand lies on the waiting-room chair at the back of the box, its fingers
 * bent back up over it like a dead spider's legs, and on every fingertip two to four more fingers, short
 * stubs at rest. It twitches. It rises, creeps to the opening and comes out with its back to the viewer,
 * turned a little so it reads as a hand, and the stubs on its fingertips grow out in jerks into fingers of
 * their own, each a different length. Then it searches: it reaches over the face to the right and taps
 * along it, pulls back from the window, comes at it again, closer; flips over, palm out, and looks on the
 * left; then comes right up to the viewer, fingers splayed, and taps on the inside of the glass. It is
 * pulled back in, the grown fingers shrinking first, and lies down on the chair again.
 * Built as a hand is: a carpus of small round bones at the wrist, five metacarpals fanning out from it,
 * three phalanges to a finger (two in the thumb), each shorter than the one before, knobbed joints and
 * pointed tips; the forearm's two bones running back into the dark. Proportions are by eye from that
 * layout, not measured.
 * Motion: docs/MOTION.md. Keyed poses with holds (creep, lunge, a stepped flip), every finger feeling on
 * its own held-frame clock, taps down fast and lifted slowly.
 * Static form: on the chair, palm down, fingers bent back up over it, the grown fingers shrunk to stubs.
 * Woken by the pointer: the fingers loosen a little and the hand turns towards the pointer. */

const PRESENT = 7.0;
const SC = 1.35;   // overall size: the palm comes out about 1.5 times as wide as the hand it replaced

export default {
  name: 'The fingers',
  presentFor: PRESENT,
  // a replay starts just before the twitch, so the hand jerks out of the curl it was clicked in
  replayFrom: 0.02,

  build(kit) {
    const { THREE, PALETTE, lerp, blend, motion: M } = kit;
    const r = kit.rng(707);
    const root = new THREE.Group();
    const D = kit.cavity.d, w2 = kit.cavity.w / 2, h2 = kit.cavity.h / 2;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const XL = V(1, 0, 0), YL = V(0, 1, 0), ZL = V(0, 0, 1);

    // ---- Where it rests: on the chair's seat, or where a seat would be.
    const chair = kit.interior && kit.interior.prop ? kit.interior.prop('chair') : null;
    const seat = V(0.04, -0.33, -0.74);
    if (chair) seat.set(chair.p.x, chair.p.y + chair.r * 0.03 + 0.05, chair.p.z);
    seat.x = Math.max(-w2 + 0.3, Math.min(w2 - 0.25, seat.x));
    seat.y = Math.max(-h2 + 0.06, Math.min(0, seat.y));
    seat.z = Math.max(-D + 0.45, Math.min(-0.45, seat.z));

    // ---- The skeleton, in the hand's frame: wrist at the origin, fingers along +y, the back of the
    // hand towards +z, the thumb on -x. Metacarpal base and head, then the phalanges; each phalanx
    // shorter than the one before, the middle finger longest, the little finger shortest.
    const FING = [
      { base: V(-0.06, 0.03, -0.01), head: V(-0.15, 0.17, -0.04), len: [0.12, 0.085], r: 0.018, fan: -0.32, w: [0.45, 0.8] },
      { base: V(-0.035, 0.065, 0), head: V(-0.115, 0.32, 0.004), len: [0.165, 0.1, 0.068], r: 0.0155, fan: -0.16, w: [0.6, 0.75, 0.55] },
      { base: V(-0.008, 0.07, 0.002), head: V(-0.038, 0.335, 0.008), len: [0.185, 0.115, 0.074], r: 0.0165, fan: 0, w: [0.6, 0.75, 0.55] },
      { base: V(0.02, 0.065, 0), head: V(0.04, 0.31, 0.004), len: [0.172, 0.105, 0.07], r: 0.015, fan: 0.13, w: [0.6, 0.75, 0.55] },
      { base: V(0.045, 0.055, -0.004), head: V(0.112, 0.27, -0.006), len: [0.135, 0.078, 0.062], r: 0.013, fan: 0.28, w: [0.6, 0.75, 0.55] },
    ];
    const THUMB = V(-0.5, 0.78, -0.36).normalize();
    const NFI = FING.length;
    const chains = [];
    FING.forEach((F, i) => {
      const md = F.head.clone().sub(F.base); md.normalize();
      const bones = [F.head.distanceTo(F.base), ...F.len], rad = [F.r, F.r * 0.92, F.r * 0.8, F.r * 0.7].slice(0, bones.length);
      chains.push({ kind: 'finger', i, F, md, bones, rad, n: bones.length, J: [...Array(bones.length + 1)].map(() => V(0, 0, 0)), tipD: V(0, 0, 0), tipA: V(0, 0, 0) });
    });
    // fingers grown from the fingertips: two to four on each, each its own length and angle
    const subs = [];
    for (let i = 0; i < NFI; i++) {
      const n = 2 + Math.floor(r() * 3);
      for (let j = 0; j < n; j++) {
        const total = r.range(0.09, 0.36), u = j / (n - 1) - 0.5;
        const sc = {
          kind: 'sub', parent: chains[i], i: chains.length,
          bones: [total * 0.46, total * 0.32, total * 0.22],
          rad: [0.0105, 0.0088, 0.0072].map((x) => x * lerp(0.85, 1.12, r())),
          fan: u * r.range(0.75, 1.15) + r.range(-0.1, 0.1), lift: r.range(-0.35, 0.35),
          grow0: r.range(1.75, 2.55), shrink0: r.range(6.0, 6.3), seed: 300 + chains.length,
          n: 3, J: [...Array(4)].map(() => V(0, 0, 0)),
        };
        sc.first = j === 0;
        chains.push(sc); subs.push(sc);
      }
    }
    const NB = chains.reduce((a, c) => a + c.n, 0);
    const CARP = [[-0.055, 0.012], [-0.02, 0.006], [0.015, 0.006], [0.048, 0.012], [-0.05, 0.045], [-0.017, 0.05], [0.017, 0.05], [0.046, 0.044]]
      .map(([x, y], k) => ({ p: V(x, y, 0), r: [0.019, 0.02, 0.019, 0.017, 0.017, 0.019, 0.019, 0.017][k] * SC }));

    // ---- Geometry: thin shafts, knobbed joints, pointed tips; the carpus; two forearm bones.
    const bone = blend(PALETTE.bone, PALETTE.grey, 0.25);
    const segs = kit.instanced(new THREE.CylinderGeometry(0.7, 0.78, 1, 8, 1, true), kit.mat(bone, { rough: 0.62 }), NB);
    const knuck = kit.instanced(new THREE.SphereGeometry(1, 10, 7), kit.mat(blend(bone, PALETTE.ink, 0.1), { rough: 0.66 }), NB);
    const tips = kit.instanced(new THREE.ConeGeometry(1, 1, 8, 1), kit.mat(blend(bone, PALETTE.ink, 0.42), { rough: 0.55 }), chains.length);
    const carp = kit.instanced(new THREE.SphereGeometry(1, 10, 7), kit.mat(blend(bone, PALETTE.ink, 0.16), { rough: 0.7 }), CARP.length);
    const armMat = kit.mat(blend(bone, PALETTE.ink, 0.08), { rough: 0.66 });
    const knob = (u) => (0.0135 + 0.009 * kit.smooth(0.82, 1, u) + 0.006 * (1 - kit.smooth(0, 0.08, u))) * SC;
    const arms = [kit.tube(armMat, { segments: 26, radial: 8, radius: knob }), kit.tube(armMat, { segments: 26, radial: 8, radius: (u) => knob(u) * 0.82 })];
    const meshes = [segs, knuck, tips, carp];
    for (const x of meshes) { x.frustumCulled = false; root.add(x); }
    for (const a of arms) { a.frustumCulled = false; root.add(a); }

    // ---- Poses: the wrist, the hand's orientation (finger direction, back of the hand), how far the
    // fingers curl (negative bends them back) and how far they spread.
    const quatOf = (y, z) => {
      const yy = y.clone().normalize(), xx = new THREE.Vector3().crossVectors(yy, z).normalize();
      const zz = new THREE.Vector3().crossVectors(xx, yy);
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, zz));
    };
    const yS = V(0.12, 0.05, 1).normalize(), zS = V(0, 1, -0.05);
    const STATIC = { W: seat.clone().addScaledVector(yS, -0.17 * SC), q: quatOf(yS, zS), curl: -0.72, spread: 0.55 };
    const KEYS = [
      [0, 'cut', STATIC.W.toArray(), yS.toArray(), zS.toArray(), -0.72, 0.55],
      [0.45, 'cut', STATIC.W.toArray(), yS.toArray(), zS.toArray(), -0.72, 0.55],
      // it rises off the seat and creeps to the opening
      [1.25, 'creep', [0.0, -0.17, -0.5], [0, 0.35, 1], [0, 1, -0.35], 0.1, 0.35],
      // out, back to the viewer, turned a little
      [1.7, 'lunge', [0.04, -0.12, 0.24], [0.26, 0.95, 0.12], [-0.22, -0.08, 1], 0.18, 1],
      // reaches over the face to the right and lays its fingers on it, then taps along it
      [2.3, 'creep', [0.46, 0.04, 0.3], [1, 0.1, -0.22], [0.2, 0.1, 1], 0.22, 0.8],
      [3.0, 'creep', [0.5, -0.02, 0.3], [1, 0.02, -0.2], [0.18, 0.05, 1], 0.25, 0.85],
      // back from the window
      [3.35, 'strike', [0.14, -0.06, 0.45], [0.6, 0.8, 0.1], [0, 0, 1], 0.3, 0.45],
      // and at it again, closer
      [3.75, 'lunge', [0.14, -0.06, 0.95], [0.1, 1, 0.06], [0.15, 0, 1], 0.06, 1],
      [4.08, 'creep', [0.11, -0.04, 1.0], [0.08, 1, 0.08], [0.14, 0, 1], 0.12, 1],
      // the flip, palm out, in two stepped halves
      [4.15, 'snap', [0.07, -0.04, 0.98], [0.04, 1, 0.06], [1, 0, -0.1], 0.2, 0.9],
      [4.22, 'snap', [0.03, -0.05, 0.96], [0, 1, 0.06], [-0.15, 0, -1], 0.24, 0.9],
      // and looks on the other side
      [4.78, 'creep', [-0.4, -0.02, 0.48], [-0.55, 0.82, 0.14], [-0.12, 0.08, -1], 0.3, 0.9],
      [5.35, 'creep', [-0.37, -0.06, 0.54], [-0.5, 0.86, 0.12], [-0.1, 0.06, -1], 0.34, 0.95],
      // then right up to the viewer, splayed, and taps on the glass
      [5.75, 'lunge', [0.0, -0.2, 1.3], [0, 1, 0.1], [0, 0.1, -1], 0.0, 1],
      [6.35, 'creep', [0.01, -0.18, 1.32], [0, 1, 0.1], [0, 0.1, -1], 0.08, 1],
      // pulled back in: gathers slowly, then is gone the last of the way
      [PRESENT, 'jhk', [0.02, -0.22, -0.5], [0.1, 0.25, 1], [0, 1, -0.25], -0.3, 0.4],
    ].map(([t, how, w, y, z, curl, spread]) => ({ t, how, W: V(...w), q: quatOf(V(...y), V(...z)), curl, spread }));
    for (let i = 1; i < KEYS.length; i++) if (KEYS[i].q.dot(KEYS[i - 1].q) < 0) { const q = KEYS[i].q; q.set(-q.x, -q.y, -q.z, -q.w); }
    const easeOf = (how) => (how === 'snap' ? M.ease.step3 : M.ease[how]);
    function keyed(t, out) {
      let i = 1;
      while (i < KEYS.length - 1 && t >= KEYS[i].t) i++;
      const a = KEYS[i - 1], b = KEYS[i];
      const f = t >= b.t ? 1 : t <= a.t ? 0 : easeOf(b.how)((t - a.t) / (b.t - a.t));
      out.W.lerpVectors(a.W, b.W, f); out.q.slerpQuaternions(a.q, b.q, f);
      out.curl = lerp(a.curl, b.curl, f); out.spread = lerp(a.spread, b.spread, f);
      return out;
    }

    // taps: [time, finger, how hard]; along the face on the right, then on the left, then on the glass
    const TAPS = [];
    [[2.42, 4], [2.58, 2], [2.9, 1], [3.1, 2]].forEach(([t, f]) => TAPS.push([t, f, 0.4]));
    [[4.92, 1], [5.22, 3]].forEach(([t, f]) => TAPS.push([t, f, 0.6]));
    [[5.88, 4], [6.02, 3], [6.16, 2], [6.3, 1]].forEach(([t, f]) => TAPS.push([t, f, 0.75]));
    function tapCurl(i, t) {
      let c = 0;
      for (const [at, f, k] of TAPS) {
        if (f !== i || t < at - 0.14 || t > at + 0.26) continue;
        // down fast, a beat on the surface, lifted slowly
        const p = t < at ? M.ease.strike((t - at + 0.14) / 0.14) : t < at + 0.05 ? 1 : 1 - M.ease.creep((t - at - 0.05) / 0.21);
        c = Math.max(c, k * p);
      }
      return c;
    }

    // ---- Kinematics.
    const P = { W: V(0, 0, 0), q: new THREE.Quaternion(), curl: 0, spread: 0 };
    const L0 = { W: V(0, 0, 0), q: new THREE.Quaternion(), curl: 0, spread: 0 }, handZ = V(0, 0, 0);
    let drag = 0;
    const L = { W: V(0, 0, 0), q: new THREE.Quaternion(), curl: 0, spread: 0 };
    const HELD = { W: STATIC.W.clone(), q: STATIC.q.clone(), curl: STATIC.curl, spread: STATIC.spread };
    const Mh = new THREE.Matrix4(), SCV = V(SC, SC, SC);
    const qa = new THREE.Quaternion(), d0 = V(0, 0, 0), dd = V(0, 0, 0), ax = V(0, 0, 0), nn = V(0, 0, 0), p = V(0, 0, 0);
    const curls = new Float32Array(NFI), grows = new Float32Array(chains.length), subCurl = new Float32Array(chains.length);
    const SUBW = [0.35, 0.6, 0.6];
    /** Every joint of every chain, in the hand's frame. */
    function skeleton() {
      for (const c of chains) {
        if (c.kind === 'finger') {
          const F = c.F, m = c.J;
          // the metacarpal is fixed in the palm; the finger fans from its head and curls about its knuckle
          m[0].copy(F.base); m[1].copy(F.head);
          d0.copy(F.i === 0 ? THUMB : c.md).applyAxisAngle(ZL, F.fan * (0.4 + 0.9 * P.spread));
          ax.crossVectors(d0, ZL).normalize();
          let cum = 0; p.copy(F.head);
          for (let b = 1; b < c.n; b++) {
            cum += curls[c.i] * F.w[b - 1] * Math.PI / 2;
            dd.copy(d0).applyQuaternion(qa.setFromAxisAngle(ax, -cum));
            p.addScaledVector(dd, c.bones[b]);
            m[b + 1].copy(p);
          }
          c.tipD.copy(dd); c.tipA.copy(ax);
        } else {
          const pc = c.parent, g = grows[c.i];
          nn.crossVectors(pc.tipA, pc.tipD).normalize();
          d0.copy(pc.tipD).applyAxisAngle(nn, c.fan * (0.55 + 0.45 * P.spread)).applyAxisAngle(pc.tipA, c.lift);
          ax.crossVectors(d0, nn).normalize();
          c.J[0].copy(pc.J[pc.n]); p.copy(c.J[0]);
          let cum = 0;
          for (let b = 0; b < c.n; b++) {
            cum += subCurl[c.i] * SUBW[b] * Math.PI / 2;
            dd.copy(d0).applyQuaternion(qa.setFromAxisAngle(ax, -cum));
            p.addScaledVector(dd, c.bones[b] * g);
            c.J[b + 1].copy(p);
          }
        }
      }
    }

    const v = V(0, 0, 0), dv = V(0, 0, 0), qq = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = V(0, 0, 0);
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
    const armPts = [[V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]];
    const A0 = V(Math.max(-w2 + 0.1, Math.min(w2 - 0.1, seat.x * 0.4 + 0.05)), Math.max(-h2 + 0.08, seat.y - 0.02), -D + 0.1);
    const O = V(0, 0, 0), wr = V(0, 0, 0), handX = V(0, 0, 0), handY = V(0, 0, 0), palmC = V(0, 0, 0);
    const probes = chains.map((c) => c.J.map(() => [0, 0, 0, 0]));
    const carpW = CARP.map(() => V(0, 0, 0));
    const radOf = (c, b) => c.rad[b] * SC * (c.kind === 'sub' ? Math.min(1, 0.45 + grows[c.i]) : 1);

    // a joint pressed past the face outside the opening lies on it (keepOut alone would pull it into the box)
    const rest = (q, rr) => { if ((Math.abs(q.x) > w2 || Math.abs(q.y) > h2) && q.z < rr) q.z = rr; };
    function place(press) {
      Mh.compose(P.W, P.q, SCV);
      handX.copy(XL).applyQuaternion(P.q); handY.copy(YL).applyQuaternion(P.q);
      palmC.set(0, 0.18, 0).applyMatrix4(Mh);
      CARP.forEach((k, j) => {
        carpW[j].copy(k.p).applyMatrix4(Mh); rest(carpW[j], k.r); kit.keepOut(carpW[j], k.r, press);
        carp.setMatrixAt(j, m4.makeScale(k.r, k.r * 0.85, k.r).setPosition(carpW[j]));
      });
      let id = 0;
      chains.forEach((c, ci) => {
        for (let k = 0; k <= c.n; k++) {
          const rr = radOf(c, Math.min(k, c.n - 1));
          c.J[k].applyMatrix4(Mh);
          rest(c.J[k], rr * 1.6);
          kit.keepOut(c.J[k], rr * 1.6, press);
        }
        // a bone from the face to over the opening stays above the lip rather than cutting its corner
        for (let k = 1; k <= c.n; k++) {
          const A = c.J[k - 1], B = c.J[k], rr = radOf(c, k - 1) * 1.6;
          const oA = Math.abs(A.x) > w2 || Math.abs(A.y) > h2, oB = Math.abs(B.x) > w2 || Math.abs(B.y) > h2;
          if (oA !== oB) { if (A.z < rr) A.z = rr; if (B.z < rr) B.z = rr; }
        }
        for (let k = 0; k <= c.n; k++) { const pr = probes[ci][k]; pr[0] = c.J[k].x; pr[1] = c.J[k].y; pr[2] = c.J[k].z; pr[3] = radOf(c, Math.min(k, c.n - 1)); }
        for (let b = 0; b < c.n; b++, id++) {
          const rr = radOf(c, b);
          dv.subVectors(c.J[b + 1], c.J[b]); const len = dv.length();
          if (len < 1e-4) segs.setMatrixAt(id, ZERO);
          else {
            qq.setFromUnitVectors(YL, dv.divideScalar(len));
            v.addVectors(c.J[b], c.J[b + 1]).multiplyScalar(0.5);
            segs.setMatrixAt(id, m4.compose(v, qq, sc.set(rr, len, rr)));
          }
          const kr = rr * (b === 0 && c.kind === 'finger' ? 1.35 : 1.6);
          knuck.setMatrixAt(id, m4.makeScale(kr, kr, kr).setPosition(c.J[b]));
        }
        // the pointed tip on the last bone, its point kept off the surfaces like the joints
        dv.subVectors(c.J[c.n], c.J[c.n - 1]); const tl = dv.length();
        if (tl < 1e-4) tips.setMatrixAt(ci, ZERO);
        else {
          const tr = radOf(c, c.n - 1) * 1.05;
          v.copy(c.J[c.n]).addScaledVector(dv, tr * 2.8 / tl);
          rest(v, 0.004); kit.keepOut(v, 0.004, 0);
          dv.subVectors(v, c.J[c.n]); const hl = Math.max(1e-4, dv.length());
          qq.setFromUnitVectors(YL, dv.divideScalar(hl));
          v.copy(c.J[c.n]).addScaledVector(dv, hl * 0.5);
          tips.setMatrixAt(ci, m4.compose(v, qq, sc.set(tr, hl, tr)));
        }
      });
      // the forearm: from the back of the box, through the opening when the hand is out, to the wrist
      wr.copy(P.W).addScaledVector(handY, -0.02 * SC);
      const out = kit.smooth(-0.2, 0.08, wr.z);
      O.set(Math.max(-0.28, Math.min(0.28, wr.x * 0.6)), Math.max(-0.28, Math.min(0.28, wr.y * 0.6)), -0.06);
      for (let a = 0; a < 2; a++) {
        const s = a === 0 ? -1 : 1, pts = armPts[a];
        pts[0].copy(A0); pts[0].x += s * 0.02;
        pts[2].lerpVectors(A0, wr, 0.7).lerp(O, out).addScaledVector(handX, s * 0.022 * out);
        pts[1].lerpVectors(pts[0], pts[2], 0.5);
        pts[3].copy(wr).addScaledVector(handX, s * 0.024 * SC);
        for (let k = 0; k < 4; k++) kit.keepOut(pts[k], 0.026 * SC, k > 1 ? press : 0);
        arms[a].setPoints(pts);
      }
      for (const x of meshes) x.instanceMatrix.needsUpdate = true;
    }

    // ---- Sound, waking, probe.
    let now = 0, lastName = '', lastAt = -1, lastTick = -1;
    function say(name, o) {
      if (name === lastName && now === lastAt) return;
      if (name === 'tick') { if (now - lastTick < 0.12 && now >= lastTick) return; lastTick = now; }
      lastName = name; lastAt = now;
      kit.cue(name, o);
    }
    let woke = null, prevT = -1, prevK = 0, probe = {};
    const aimF = kit.follow({ hold: 0.5, cut: 0.7, rate: 0.9 });
    const g = V(0, 0, 0), qy = new THREE.Quaternion(), aim = V(0, 0, 0), pc0 = V(0, 0, 0);
    root.userData.probe = () => probe;
    root.userData.parts = [
      { name: 'carpus', objects: [carp], probe: () => carpW.map((q, j) => [q.x, q.y, q.z, CARP[j].r]) },
      { name: 'forearm', objects: arms, probe: () => armPts.flat().map((q) => [q.x, q.y, q.z, 0.02]) },
      ...chains.slice(0, NFI).map((c, i) => ({ name: ['thumb', 'index', 'middle', 'ring', 'little'][i], objects: [segs, knuck, tips],
        probe: () => [i, ...subs.filter((s) => s.parent === c).map((s) => s.i)].flatMap((ci) => probes[ci]) })),
    ];

    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const t = staticPose ? 0 : s.t;
        const kk = staticPose ? 1 : M.steps(s.settle || 0, 14);
        const cue = !staticPose && !woke && (s.settle || 0) < 1 ? say : null;
        now = t;
        if (t < prevT) prevT = -1;
        const crossed = (at) => prevT >= 0 && prevT < at && t >= at;
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const press = staticPose || woke ? 0 : 0.6 * (1 - kk);

        drag = 0;
        if (staticPose) {
          P.W.copy(STATIC.W); P.q.copy(STATIC.q); P.curl = STATIC.curl; P.spread = STATIC.spread;
          if (woke) {
            // the fingers loosen and the hand turns about its palm towards the pointer
            pc0.set(0, 0.18 * SC, 0).applyQuaternion(P.q).add(P.W);
            qy.setFromAxisAngle(YL, woke.yaw * 0.35);
            P.W.sub(pc0).applyQuaternion(qy).add(pc0); P.q.premultiply(qy);
            P.curl += 0.3 * woke.wake;
          }
          HELD.W.copy(P.W); HELD.q.copy(P.q); HELD.curl = P.curl; HELD.spread = P.spread;
        } else {
          keyed(t, L);
          // searching between the keys: a slow wander on a held-frame clock, never quite still while out
          const out = kit.smooth(1.3, 1.7, t) * (1 - kit.smooth(6.3, 6.6, t));
          L.W.x += out * 0.035 * kit.noise1(t * 0.9, 71); L.W.y += out * 0.03 * kit.noise1(t * 0.8, 72); L.W.z += out * 0.04 * kit.noise1(t * 0.7, 73);
          // the fingers trail the hand: where the wrist was a moment ago against where it is, across the palm
          keyed(Math.max(0, t - 0.07), L0);
          drag = Math.max(-0.45, Math.min(0.45, 3.2 * dv.subVectors(L.W, L0.W).dot(handZ.copy(ZL).applyQuaternion(L.q))));
          // the twitch on the seat
          L.W.y += (M.snap(t, 0.05, 0.05, 2) - M.snap(t, 0.16, 0.05, 2)) * 0.025;
          // close to the glass it drifts towards the pointer
          if (s.pointerNow && t > 5.6 && t < 6.5) {
            const k = kit.smooth(5.6, 5.9, t) * (1 - kit.smooth(6.3, 6.5, t));
            aim.set(Math.max(-0.3, Math.min(0.3, s.pointerNow.x)), Math.max(-0.4, Math.min(0.1, s.pointerNow.y - 0.35)), 0);
            L.W.x += (aim.x - L.W.x) * 0.35 * k; L.W.y += (aim.y - L.W.y) * 0.35 * k;
          }
          // the settle: from where it was pulled to the seat; a replay: out of the form it was clicked in
          P.W.lerpVectors(L.W, STATIC.W, kk); P.q.slerpQuaternions(L.q, STATIC.q, kk);
          P.curl = lerp(L.curl, STATIC.curl, kk); P.spread = lerp(L.spread, STATIC.spread, kk);
          if (fs > 0) { P.W.lerp(HELD.W, fs); P.q.slerp(HELD.q, fs); P.curl = lerp(P.curl, HELD.curl, fs); P.spread = lerp(P.spread, HELD.spread, fs); }
        }

        // each finger feels on its own clock; taps on top
        const live = staticPose ? 0 : (1 - kk) * (1 - fs);
        for (let i = 0; i < NFI; i++) {
          const fe = live * kit.smooth(0.6, 1.0, t) * 0.2 * kit.noise1((t + i * 0.37) * (1.3 + 0.17 * i), 90 + i);
          curls[i] = P.curl + fe + live * (tapCurl(i, t) + drag * (0.8 + 0.1 * i));
          if (cue) for (const [at, f] of TAPS) if (f === i && crossed(at - 0.03)) cue('tick', { p: chains[i].J[chains[i].n], strength: 0.26, bulk: 0.1 });
        }
        // the grown fingers: out in jerks, each in its own time, back in before the hand is pulled
        for (const c of subs) {
          const gUp = M.steps((t - c.grow0) / 0.3, 3), gDn = M.steps((t - c.shrink0) / 0.28, 3);
          grows[c.i] = lerp(0.22, 1, staticPose ? 0 : gUp * (1 - gDn) * live);
          const rest = -0.5 + (woke ? 0.25 * woke.wake : 0);
          subCurl[c.i] = lerp(rest, 0.15, live) + live * gUp * 0.3 * kit.noise1(t * 2.2, c.seed) + 0.4 * live * tapCurl(c.parent.i, t);
        }
        skeleton();
        place(press);

        if (cue) {
          for (const c of subs) if (c.first && crossed(c.grow0 + 0.001)) cue('tick', { p: c.parent.J[c.parent.n], strength: 0.18, bulk: 0.05 });
          if (crossed(0.05)) cue('tick', { p: palmC, strength: 0.35, bulk: 0.45 });
          if (crossed(1.7) || crossed(3.75) || crossed(5.75)) cue('thud', { p: palmC, strength: 0.45, bulk: 0.6 });
          if (crossed(4.15) || crossed(4.22)) cue('snap', { p: palmC, strength: 0.5, bulk: 0.5 });
          if (crossed(6.4)) cue('creak', { p: palmC, strength: 0.25, bulk: 0.4 });
          // the starts of the lunges and the end of the pull-back are heard
          if (crossed(1.25) || crossed(3.44) || crossed(5.36)) cue('creak', { p: palmC, strength: 0.3, bulk: 0.5 });
          if (crossed(3.27)) cue('scrape', { p: palmC, strength: 0.3, bulk: 0.3 });
          if (crossed(6.86)) cue('thud', { p: palmC, strength: 0.35, bulk: 0.7 });
          if (kk > 0 && prevK === 0) cue('wet', { p: palmC, strength: 0.3, bulk: 0.3 });
        }
        if (!staticPose && !woke && kit.interior && kit.interior.touch && (t < 0.3 || kk > 0.85)) kit.interior.touch(palmC, 0.5, 0.12 * SC);
        if (!staticPose && !woke) { prevT = t; prevK = kk; }
        if (!woke) probe = { t, wrist: P.W.toArray().map((x) => +x.toFixed(3)), curl: +P.curl.toFixed(3), grown: +(subs.reduce((a, c) => a + grows[c.i], 0) / subs.length).toFixed(3) };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        g.copy(s.pointer).sub(STATIC.W).normalize();
        const a = aimF.update(Math.max(-0.7, Math.min(0.7, Math.atan2(g.x, g.z))), 0, s);
        woke = { wake: s.wake, yaw: a.yaw };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
