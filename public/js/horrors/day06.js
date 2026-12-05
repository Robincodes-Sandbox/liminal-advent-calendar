/* Day 6: moths. A pale moth is pinned to the back wall with its wings shut. They open in one cut
 * and show two eyes, which fix on the viewer. Then moths come out from under it, one after another,
 * far more than could have been there, each flicking its wings on held frames, and circle in front
 * of the door with their backs, and so their eyes, always turned to the viewer. The big ones are
 * slower in everything. All at once they stop dead in the air, turn square to the viewer together
 * and open their wings flat: dozens of eyes. The wings shut together and they go back in, one at a
 * time, each pulled the last of the way, under the pinned one, whose wings jerk at every one that
 * leaves or comes back. Motion: docs/MOTION.md.
 * Static form: the pinned moth alone, wings open and a little uneven, its eyes looking down and away.
 * Woken by the pointer: the wings lift a crack against the pin, and the eyes hold, then turn to the
 * pointer in one cut. */

export default {
  name: 'Moths',
  presentFor: 4.6,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, blend, motion: M } = kit;
    const r = kit.rng(606);
    const root = new THREE.Group();
    const D = kit.cavity.d;

    const N = 32;                     // the pinned one, then the rest
    const MS = 1.25;                  // the pinned one's size
    const HX = 0.006;                 // wing hinge offset from the body's axis
    const E = new THREE.Vector2(0.056, -0.036);   // the eye-spot, on the hindwing
    const P0 = new THREE.Vector3(0.04, 0.2, -D + 0.024);
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.14));
    const STOP = 2.6, TURN = 2.66, RET = 3.02;

    // ---- Parts. Moth space: the body along +y (head up), wings out along x, the back (and the eyes) +z.
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.012);
    wingShape.bezierCurveTo(0.02, 0.05, 0.07, 0.062, 0.104, 0.046);
    wingShape.bezierCurveTo(0.11, 0.03, 0.095, 0.012, 0.072, 0.002);
    wingShape.bezierCurveTo(0.095, -0.02, 0.09, -0.06, 0.06, -0.068);
    wingShape.bezierCurveTo(0.03, -0.074, 0.008, -0.05, 0, -0.022);
    wingShape.lineTo(0, 0.012);
    const wingGeo = new THREE.ShapeGeometry(wingShape, 6);
    const wings = kit.instanced(wingGeo, kit.mat(blend(PALETTE.bone, PALETTE.grey, 0.32), { rough: 0.95, side: 'double' }), 2 * N);
    // the pinned one is paler than the rest: it has been in the dark longest
    const wingsM = kit.instanced(wingGeo, kit.mat(PALETTE.bone, { rough: 0.85, side: 'double' }), 2);
    const body = kit.instanced(new THREE.CapsuleGeometry(0.011, 0.04, 4, 8),
      kit.mat(blend(PALETTE.grey, PALETTE.ink, 0.5), { rough: 0.9 }), N);
    const ring = kit.instanced(new THREE.CircleGeometry(0.025, 20), kit.mat(PALETTE.ink, { rough: 0.8, side: 'double' }), 2 * N);
    const iris = kit.instanced(new THREE.CircleGeometry(0.0175, 18),
      kit.mat(blend(PALETTE.amber, PALETTE.bone, 0.2), { rough: 0.7, side: 'double' }), 2 * N);
    const pupil = kit.instanced(new THREE.CircleGeometry(0.0085, 14), kit.mat(PALETTE.ink, { rough: 0.6, side: 'double' }), 2 * N);
    const parts = [wings, wingsM, body, ring, iris, pupil];
    for (const x of parts) { x.frustumCulled = false; root.add(x); }

    // the pin, through the pinned one's back into the wall (and not past it)
    const PIN = 0.042;
    const shaft = kit.mesh(new THREE.CylinderGeometry(0.0022, 0.0022, P0.z + PIN - (-D + 0.002), 6),
      kit.mat(PALETTE.slate, { rough: 0.4, metal: 0.6 }));
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(P0.x, P0.y, (P0.z + PIN + (-D + 0.002)) / 2);
    const pinHead = kit.mesh(new THREE.SphereGeometry(0.0075, 12, 8), kit.mat(PALETTE.red, { rough: 0.5 }));
    pinHead.position.set(P0.x, P0.y, P0.z + PIN);
    root.add(shaft, pinHead);

    // the camera, in root space, for the eyes and for which way the backs face
    const camWorld = new THREE.Vector3(0, 0, 10), cam = new THREE.Vector3();
    body.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) camera.getWorldPosition(camWorld); };

    // ---- The others: each its own size, and the size sets its pace.
    const GOLD = 2.39996;
    const fl = [];
    for (let i = 1; i < N; i++) {
      const sz = r.range(0.95, 1.6), b = sz / 1.25;
      const e = 0.3 + (i - 1) * 0.03 + r.range(0, 0.02);
      const phi = i * GOLD + r.range(-0.25, 0.25), R = r.range(0.5, 0.85);
      fl.push({
        i, sz, b, e, dOut: 0.7 * b, a: e + 0.7 * b, phi, R, z: r.range(0.28, 0.6), w: r.range(1.9, 2.5) / b,
        held: r() < 0.5, rate: 13 / b, off: r.range(0, 4), seed: 30 + i, ret: 0, dRet: 0.5 * b,
        c: new THREE.Vector2(Math.cos(phi), Math.sin(phi)),
      });
    }
    // they go back in an order of their own
    const order = fl.map((m, j) => j);
    for (let j = order.length - 1; j > 0; j--) { const x = Math.floor(r() * (j + 1)); [order[j], order[x]] = [order[x], order[j]]; }
    order.forEach((j, rank) => { fl[j].ret = RET + 0.06 + rank * 0.02; fl[j].end = fl[j].ret + fl[j].dRet; });

    const FLAP = [0.12, 0.7, 1.3, 0.7];
    const B0 = new THREE.Vector3(), B1 = new THREE.Vector3(), B2 = new THREE.Vector3(), B3 = new THREE.Vector3();
    function bez(out, u) {
      const a = 1 - u;
      return out.set(0, 0, 0).addScaledVector(B0, a * a * a).addScaledVector(B1, 3 * a * a * u)
        .addScaledVector(B2, 3 * a * u * u).addScaledVector(B3, u * u * u);
    }
    function bezd(out, u) {
      const a = 1 - u;
      return out.set(0, 0, 0).addScaledVector(B0, -3 * a * a).addScaledVector(B1, 3 * a * a - 6 * a * u)
        .addScaledVector(B2, 6 * a * u - 3 * u * u).addScaledVector(B3, 3 * u * u);
    }

    // the back to the camera, the head along the way it is going (or up, when it comes straight on)
    const UP = new THREE.Vector3(0, 1, 0), bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3();
    const B = new THREE.Matrix4();
    function orient(q, p, vel) {
      bz.copy(cam).sub(p).normalize();
      by.copy(vel).addScaledVector(bz, -bz.dot(vel));
      const sp = by.length(), vl = vel.length();
      const up = Math.max(0, 0.35 * vl - sp) + 1e-4;
      by.addScaledVector(UP, up).addScaledVector(bz, -bz.dot(UP) * up).normalize();
      bx.crossVectors(by, bz).normalize();
      by.crossVectors(bz, bx);
      return q.setFromRotationMatrix(B.makeBasis(bx, by, bz));
    }

    // ---- Posing one moth into the instance buffers.
    const Mm = new THREE.Matrix4(), Wm = new THREE.Matrix4(), Tm = new THREE.Matrix4(), Rm = new THREE.Matrix4();
    const inv = new THREE.Matrix4(), lp = new THREE.Vector3(), scV = new THREE.Vector3();
    const MIR = new THREE.Matrix4().makeScale(-1, 1, 1), HING = new THREE.Matrix4().makeTranslation(HX, 0, 0);
    const ZERO = new THREE.Matrix4();
    const G = 0.05, PMAX = 0.0085;
    function hide(i) {
      ZERO.makeScale(0, 0, 0).setPosition(P0);
      body.setMatrixAt(i, ZERO);
      for (let s = 0; s < 2; s++) for (const x of [wings, ring, iris, pupil]) x.setMatrixAt(2 * i + s, ZERO);
    }
    // th: [right, left] wing angles, 0 flat open; look: a point the eyes turn to, lk how far; fx, fy their resting offset
    function pose(i, p, q, sc, thR, thL, look, lk, fx = 0, fy = 0) {
      Mm.compose(p, q, scV.setScalar(sc));
      body.setMatrixAt(i, Mm);
      for (let s = 0; s < 2; s++) {
        const th = s ? thL : thR, j = 2 * i + s;
        Wm.copy(Mm).multiply(Rm.makeRotationY(s ? th : -th));
        if (s) Wm.multiply(MIR);
        Wm.multiply(HING);
        if (i === 0) { wingsM.setMatrixAt(s, Wm); wings.setMatrixAt(j, ZERO.makeScale(0, 0, 0).setPosition(P0)); } else wings.setMatrixAt(j, Wm);
        ring.setMatrixAt(j, Tm.makeTranslation(E.x, E.y, 0.0015).premultiply(Wm));
        iris.setMatrixAt(j, Tm.makeTranslation(E.x, E.y, 0.003).premultiply(Wm));
        let ox = fx, oy = fy;
        if (look && lk > 0) {
          lp.copy(look).applyMatrix4(inv.copy(Wm).invert());
          const dz = Math.max(0.05, lp.z);
          let gx = ((lp.x - E.x) / dz) * G, gy = ((lp.y - E.y) / dz) * G;
          const l = Math.hypot(gx, gy);
          if (l > PMAX) { gx *= PMAX / l; gy *= PMAX / l; }
          ox = lerp(fx, gx, lk); oy = lerp(fy, gy, lk);
        }
        pupil.setMatrixAt(j, Tm.makeTranslation(E.x + ox, E.y + oy, 0.0045).premultiply(Wm));
      }
    }

    // ---- One of the others at time t. Returns false while it is not out.
    const P = new THREE.Vector3(), V = new THREE.Vector3(), F = new THREE.Vector3(), Q = new THREE.Quaternion();
    const Qf = new THREE.Quaternion(), qa = new THREE.Quaternion();
    const st = { sc: 0, th: 0, press: 0 };
    function circle(m, tc, out, vel) {
      const tt = Math.max(tc, m.a);
      const ph = m.phi + m.w * (tt - m.a);
      const rr = m.R + 0.05 * M.yank(tt, m.seed, { every: 0.9, chance: 0.6, hit: 0.05, hold: 0.2, back: 0.5, from: m.a });
      out.set(rr * Math.cos(ph), rr * Math.sin(ph), m.z + 0.035 * M.yank(tt, m.seed + 100, { every: 1.1, chance: 0.5, from: m.a }));
      if (vel) vel.set(-Math.sin(ph), Math.cos(ph), 0);
      return out;
    }
    const flap = (m, tt) => FLAP[Math.floor((Math.min(tt, STOP) - m.e) * m.rate + m.off) % 4];
    function flier(m, t) {
      const tt = m.held ? M.frames(t, 12) : t;
      if (t < m.e || t >= m.end) return false;
      st.press = 0;
      if (tt < m.a) {
        // out from under the pinned one, through the opening, to its place on the ring
        const u = M.ease.lunge((tt - m.e) / m.dOut);
        B0.set(P0.x, P0.y, P0.z + 0.03); B1.set(P0.x, P0.y, -0.55);
        B2.set(0.12 * m.c.x, 0.12 * m.c.y, 0.3); circle(m, m.a, B3, null);
        bez(P, u); bezd(V, Math.max(u, 0.02)); orient(Q, P, V);
        st.sc = m.sz * lerp(0.2, 1, clamp01(u / 0.25));
        st.th = u < 0.12 ? 1.4 : flap(m, tt);
        st.press = 0.3;
      } else if (t < m.ret) {
        // round and round, then dead still where it is; then square to the viewer, wings flat; then shut
        circle(m, Math.min(tt, STOP), P, V); orient(Q, P, V);
        st.sc = m.sz;
        st.th = flap(m, tt);
        if (t >= STOP) {
          const turn = M.snap(t, TURN, 0.1, 3);
          Qf.copy(Q); orient(qa, P, UP); Q.slerpQuaternions(Qf, qa, turn);
          st.th = lerp(st.th, 0, turn);
          st.th = lerp(st.th, 1.4, M.snap(t, RET, 0.06, 2));
        }
      } else {
        // back in, slowly at first, then all at once, and under the pinned one
        const u = M.ease.jhk((tt - m.ret) / m.dRet);
        circle(m, STOP, F, null);
        B0.copy(F); B1.set(F.x * 0.35, F.y * 0.35, Math.max(F.z, 0.3));
        B2.set(P0.x, P0.y, -0.5); B3.set(P0.x, P0.y, P0.z + 0.03);
        bez(P, u); bezd(V, Math.min(u, 0.98)); orient(Q, P, V);
        st.sc = m.sz * lerp(1, 0.2, clamp01((u - 0.75) / 0.25));
        st.th = 1.4;
      }
      return true;
    }

    // ---- Waking, sound, probe.
    let woke = null;
    const eyeAim = kit.follow({ hold: 0.5, cut: 0.8, rate: 0.9 });
    const g = new THREE.Vector3(), aim = new THREE.Vector3();
    let prevT = -1, prevK = 0;
    let now = 0, lastName = '', lastAt = -1, lastTick = -1;
    function say(name, o) {
      if (name === lastName && now === lastAt) return;
      if (name === 'tick') { if (now - lastTick < 0.1 && now >= lastTick) return; lastTick = now; }
      lastName = name; lastAt = now;
      kit.cue(name, o);
    }
    let probe = {};
    root.userData.probe = () => probe;

    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const live = 1 - M.steps(s.settle, 14), k = 1 - live;
        const t = staticPose ? 0 : s.t;
        const cue = !staticPose && !woke && s.settle < 1 ? say : null;
        now = t;
        if (t < prevT) prevT = -1;
        const crossed = (at) => prevT >= 0 && prevT < at && t >= at;
        cam.copy(camWorld); root.worldToLocal(cam);

        // the others
        let out = 0, twR = 0, twL = 0;
        for (const m of fl) {
          if (!staticPose && flier(m, t)) {
            out++;
            P.copy(kit.keepOut(P, 0.115 * st.sc, s.phase === 'present' && !woke ? st.press : 0));
            pose(m.i, P, Q, st.sc, st.th, st.th, cam, 1);
          } else hide(m.i);
          if (staticPose) continue;
          // the pinned one jerks as each one leaves and comes back
          if (t >= m.e && t - m.e < 0.05) { if (m.i % 2) twR = 0.4; else twL = 0.4; }
          if (t >= m.end && t - m.end < 0.05) { twR = Math.max(twR, 0.25); twL = Math.max(twL, 0.25); }
          if (cue) {
            if (crossed(m.e) && m.i === 1) cue('wet', { p: P0, strength: 0.3, bulk: 0.2 });
            else if (crossed(m.e) && m.i % 5 === 0) cue('tick', { p: P0, strength: 0.18, bulk: 0.1 });
            if (crossed(m.end) && (m === fl[order[order.length - 1]] || m.i % 6 === 0)) cue('wet', { p: P0, strength: m === fl[order[order.length - 1]] ? 0.4 : 0.18, bulk: 0.15 });
          }
        }

        // the pinned one: wings shut, open in one cut; eyes on the viewer; at rest, open and uneven
        const open = M.snap(t, 0.12, 0.08, 3);
        const base = lerp(1.3, 0.08, open);
        const wk = clamp01(k / 0.6), lk = (t >= 0.3 ? 1 : 0) * (1 - clamp01((k - 0.35) / 0.65));
        let thR = lerp(base + twR, 0.3, wk), thL = lerp(base + twL, 0.1, wk);
        let look = cam, lookK = staticPose ? 0 : lk;
        if (woke) {
          thR += 0.2 * woke.wake; thL += 0.24 * woke.wake;
          aim.set(Math.sin(woke.yaw), Math.sin(woke.pitch), Math.cos(woke.yaw)).multiplyScalar(10).add(P0);
          look = aim; lookK = woke.wake;
        }
        pose(0, P0, q0, MS, thR, thL, look, lookK, -0.004, -0.005);

        if (cue) {
          if (crossed(0.12)) cue('tick', { p: P0, strength: 0.35, bulk: 0.2 });
          if (crossed(0.3)) cue('tick', { p: P0, strength: 0.2, bulk: 0.1 });
          if (crossed(TURN)) cue('snap', { p: P0, strength: 0.6, bulk: 0.5 });
          if (crossed(RET)) cue('tick', { p: P0, strength: 0.5, bulk: 0.3 });
          if (k > 0 && prevK === 0) cue('creak', { p: P0, strength: 0.25, bulk: 0.2 });
        }

        // nothing out: draw the pinned one alone
        const n = out > 0 ? N : 1;
        body.count = n;
        for (const x of [wings, ring, iris, pupil]) x.count = 2 * n;
        for (const x of parts) x.instanceMatrix.needsUpdate = true;
        if (!staticPose && !woke) { prevT = t; prevK = k; }
        if (!woke) probe = { t, out, thR: +thR.toFixed(2), thL: +thL.toFixed(2), lookK, live };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        g.copy(s.pointer).sub(P0).normalize();
        const a = eyeAim.update(Math.max(-0.7, Math.min(0.7, Math.atan2(g.x, g.z))), Math.max(-0.5, Math.min(0.5, Math.asin(Math.max(-1, Math.min(1, g.y))))), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
