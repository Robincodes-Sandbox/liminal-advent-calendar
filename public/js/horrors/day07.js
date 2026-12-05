/* Day 7: the fingers. A hand rests on the waiting-room chair at the back of the box, too many fingers
 * folded into its palm. It twitches. Then the fingers come out of the palm one after another, far
 * longer than a hand's, each running forward through the opening, arching over the frame on its
 * knuckles and laying its tip on the next door along. The thin ones are quick, the thick ones slow.
 * They drum on the neighbouring doors, outer finger to inner, three rolls, the palm pressing the seat
 * at each one. Then all the tips lift at once and point at the viewer, and hold there. They go back
 * the way they came, each one gathering slowly and then pulled in the last of the way.
 * Motion: docs/MOTION.md.
 * Static form: the hand on the chair with its fingers shrunk and curled up over it like a dead
 * spider's legs.
 * Woken by the pointer: the curl loosens a little and the hand turns towards the pointer. */

export default {
  name: 'The fingers',
  presentFor: 5.3,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, blend, motion: M } = kit;
    const r = kit.rng(707);
    const root = new THREE.Group();
    const D = kit.cavity.d, w2 = kit.cavity.w / 2, h2 = kit.cavity.h / 2;
    const Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);

    // ---- The hand, on the chair's seat (or where a seat would be).
    const chair = kit.interior && kit.interior.prop ? kit.interior.prop('chair') : null;
    const PR = new THREE.Vector3(0.12, 0.045, 0.1);           // palm half-extents
    const palmC = new THREE.Vector3(0.04, -0.3, -0.74);
    if (chair) palmC.set(chair.p.x, chair.p.y + chair.r * 0.03 + PR.y, chair.p.z);
    palmC.x = Math.max(-w2 + 0.3, Math.min(w2 - 0.2, palmC.x));
    palmC.y = Math.max(-h2 + PR.y + 0.02, Math.min(0, palmC.y));
    palmC.z = Math.max(-D + 0.25, Math.min(-0.5, palmC.z));
    const skin = blend(PALETTE.bone, PALETTE.grey, 0.3);
    const palm = kit.mesh(new THREE.SphereGeometry(1, 18, 10), kit.mat(blend(skin, PALETTE.ink, 0.12), { rough: 0.85 }));
    palm.scale.copy(PR);
    root.add(palm);

    // ---- The fingers: five over the right edge, four over the bottom one.
    const SIDES = [
      { o: new THREE.Vector3(1, 0, 0), e: new THREE.Vector3(0, 1, 0), h: w2, cs: [-0.32, -0.15, 0.03, 0.2, 0.36] },
      { o: new THREE.Vector3(0, -1, 0), e: new THREE.Vector3(1, 0, 0), h: h2, cs: [-0.1, 0.07, 0.24, 0.39] },
    ];
    const NS = 5;                     // segments per finger
    const fing = [];
    for (const sd of SIDES) for (let j = 0; j < sd.cs.length; j++) {
      const c = sd.cs[j], b = r.range(0.8, 1.3);
      const at = (cc, u, z) => sd.e.clone().multiplyScalar(cc).addScaledVector(sd.o, sd.h + u).addScaledVector(Z, z);
      const rad = [0.027, 0.024, 0.021, 0.018, 0.015].map((x) => x * b);
      const J = [
        null,
        at(c * 0.85, -0.2, -0.32),
        at(c, -0.11, 0),
        at(c * 1.12 + r.range(-0.02, 0.02), 0.05 + r.range(-0.01, 0.01), r.range(0.24, 0.36)),
        at(c * 1.4 + r.range(-0.03, 0.03), r.range(0.25, 0.35), r.range(0.12, 0.2)),
        at(c * 1.62 + r.range(-0.04, 0.04), r.range(0.44, 0.56), rad[4] + 0.004),
      ];
      // where it leaves the palm: the palm's rim, on the side towards its way out
      const fl = new THREE.Vector3(J[1].x - palmC.x, 0, J[1].z - palmC.z).normalize();
      J[0] = palmC.clone().add(new THREE.Vector3(fl.x * PR.x * 0.7, 0.012, fl.z * PR.z * 0.7));
      const L = [], S = [0];
      for (let k = 0; k < NS; k++) { L.push(J[k].distanceTo(J[k + 1])); S.push(S[k] + L[k]); }
      fing.push({ sd, c, b, J, L, S, rad, phi: 0, fl });
    }
    const NF = fing.length;
    // the static fan: spread round the palm by the way each finger left it
    fing.forEach((f) => { f.phi = Math.atan2(f.fl.x, f.fl.z); });
    const phis = fing.map((f) => f.phi).sort((a, b2) => a - b2);
    fing.forEach((f) => { f.fan = lerp(-1.25, 1.35, phis.indexOf(f.phi) / (NF - 1)); });

    // timing: out in a shuffled order, the thick ones slower; back in another order
    const ordOut = [...Array(NF).keys()];
    for (let i = NF - 1; i > 0; i--) { const j = Math.floor(r.range(0, i + 1 - 1e-9)); [ordOut[i], ordOut[j]] = [ordOut[j], ordOut[i]]; }
    const ordIn = [...Array(NF).keys()].sort((a, b2) => fing[b2].b - fing[a].b);
    const A0 = 0.5;                    // how far a finger shows when it is in
    fing.forEach((f, i) => {
      f.out = 0.2 + ordOut.indexOf(i) * 0.1;
      f.dOut = 0.82 * f.b;
      f.held = i % 2 === 0;
      f.ret = 3.95 + ordIn.indexOf(i) * 0.05;
      f.dRet = 0.8 * f.b;
    });
    const ROLLS = [2.15, 2.6, 3.05], TAP = 0.065;
    const AIM = 3.45, DROP = 3.88;
    // drum order: outer finger to inner, on each side
    fing.forEach((f) => { f.rank = f.sd === SIDES[0] ? SIDES[0].cs.length - 1 - SIDES[0].cs.indexOf(f.c) : SIDES[1].cs.length - 1 - SIDES[1].cs.indexOf(f.c); });

    // ---- Geometry: tapered open tubes for the bones, balls for the knuckles, dark tips.
    const segGeo = new THREE.CylinderGeometry(0.82, 1, 1, 10, 1, true);
    const segs = kit.instanced(segGeo, kit.mat(skin, { rough: 0.8 }), NF * NS);
    const knuck = kit.instanced(new THREE.SphereGeometry(1, 10, 6), kit.mat(blend(skin, PALETTE.ink, 0.38), { rough: 0.9 }), NF * NS);
    const tips = kit.instanced(new THREE.SphereGeometry(1, 10, 6), kit.mat(blend(PALETTE.redDark, PALETTE.ink, 0.35), { rough: 0.6 }), NF);
    const parts = [segs, knuck, tips];
    for (const x of parts) { x.frustumCulled = false; root.add(x); }

    const camWorld = new THREE.Vector3(0, 0, 10), cam = new THREE.Vector3();
    palm.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) camera.getWorldPosition(camWorld); };

    // scratch
    const P = [...Array(NS + 1)].map(() => new THREE.Vector3());
    const Q = [...Array(NS + 1)].map(() => new THREE.Vector3());
    const v = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), qq = new THREE.Quaternion();
    const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

    /** A point at arc length a along finger f's path. */
    function along(f, a, out) {
      a = Math.max(0, Math.min(f.S[NS], a));
      let k = 0;
      while (k < NS - 1 && a > f.S[k + 1]) k++;
      return out.copy(f.J[k]).lerp(f.J[k + 1], f.L[k] > 0 ? (a - f.S[k]) / f.L[k] : 0);
    }
    /** The finger slid out along its path until the tip is at arc length a: the tip leads, the rest follows. */
    function slide(f, a, out) {
      for (let k = 0; k <= NS; k++) along(f, a - (f.S[NS] - f.S[k]), out[k]);
    }
    /** Turn the segment from p to q upward by ang in the plane of the segment and z; keeps its length. */
    function lift(p, q, ang, out) {
      d.subVectors(q, p); const len = d.length(); d.divideScalar(len || 1);
      n.copy(Z).addScaledVector(d, -Z.dot(d)); if (n.lengthSq() < 1e-8) n.copy(UP); n.normalize();
      return out.copy(p).addScaledVector(d, len * Math.cos(ang)).addScaledVector(n, len * Math.sin(ang));
    }
    /** Curled up and in on itself over the palm, shrunk: the static pose. */
    function curl(f, relax, turn, out) {
      const fx = Math.sin(f.fan + turn), fz = Math.cos(f.fan + turn);
      out[0].set(palmC.x + fx * PR.x * 0.72, palmC.y + 0.012, palmC.z + fz * PR.z * 0.72);
      let th = 0.45;
      const inc = [0.55, 0.75, 0.8, 0.8];
      for (let k = 0; k < NS; k++) {
        const len = 0.27 * f.L[k] * (k === 0 ? 0.55 : 1);
        out[k + 1].set(fx * Math.cos(th), Math.sin(th), fz * Math.cos(th)).multiplyScalar(len).add(out[k]);
        if (k < NS - 1) th += inc[k] * (1 - 0.3 * relax);
      }
    }
    function write(i, f, J, press) {
      for (let k = 0; k <= NS; k++) kit.keepOut(J[k], f.rad[Math.min(k, NS - 1)] * 1.25, press);
      for (let k = 0; k < NS; k++) {
        const id = i * NS + k;
        d.subVectors(J[k + 1], J[k]); const len = d.length();
        if (len < 1e-4) { segs.setMatrixAt(id, ZERO.makeScale(0, 0, 0).setPosition(J[k])); }
        else {
          qq.setFromUnitVectors(UP, d.divideScalar(len));
          v.addVectors(J[k], J[k + 1]).multiplyScalar(0.5);
          segs.setMatrixAt(id, m4.compose(v, qq, sc.set(f.rad[k], len, f.rad[k])));
        }
        // a knuckle at the start of each bone that is showing (the root one sits in the palm)
        const kr = len < 1e-4 ? 0 : f.rad[k] * 1.28;
        knuck.setMatrixAt(id, m4.makeScale(kr, kr, kr).setPosition(J[k]));
      }
      const tr = d.subVectors(J[NS], J[NS - 1]).length() < 1e-4 ? 0 : f.rad[NS - 1] * 1.05;
      tips.setMatrixAt(i, m4.makeScale(tr, tr * 1.25, tr).setPosition(J[NS]));
    }

    // ---- Waking, sound, probe.
    let woke = null;
    const aimF = kit.follow({ hold: 0.5, cut: 0.7, rate: 0.9 });
    const g = new THREE.Vector3();
    let prevT = -1, prevK = 0;
    let now = 0, lastName = '', lastAt = -1, lastTick = -1;
    function say(name, o) {
      if (name === lastName && now === lastAt) return;
      if (name === 'tick') { if (now - lastTick < 0.055 && now >= lastTick) return; lastTick = now; }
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
        const present = s.phase === 'present' && !woke;

        // the palm: a twitch at the start, a press on the seat at each roll, at rest after
        let hop = 0, pressing = false;
        if (!staticPose) {
          hop = (M.snap(t, 0.05, 0.05, 2) - M.snap(t, 0.16, 0.05, 2)) * 0.02;
          for (const R of ROLLS) if (t >= R - 0.02 && t < R + 0.12) { hop = -0.008; pressing = true; }
        }
        const turn = woke ? woke.yaw * 0.35 : 0;
        palm.position.set(palmC.x, palmC.y + hop, palmC.z);
        palm.rotation.set(staticPose ? -0.06 : 0, turn, staticPose ? 0.08 : (M.snap(t, 0.05, 0.05, 2) - M.snap(t, 0.16, 0.05, 2)) * 0.12);
        if (pressing && present && kit.interior && kit.interior.touch) kit.interior.touch(palm.position, 0.55, PR.x);

        let outN = 0;
        fing.forEach((f, i) => {
          if (staticPose) { curl(f, woke ? woke.wake : 0, turn, P); write(i, f, P, 0); return; }
          // the slide: out, then back
          const ft = f.held ? M.frames(t, 10) : t;
          const eo = M.ease.creep(clamp01((ft - f.out) / f.dOut));
          const er = M.ease.jhk(clamp01((t - f.ret) / f.dRet));
          const twitch = M.snap(t, 0.05, 0.05, 2) * 0.05;
          let a = lerp(A0 + twitch, f.S[NS], eo);
          a = lerp(a, A0, er);
          slide(f, a, P);
          // over the frame: a knuckle catches on the lip as the tip passes the top of the arch
          if (cue && f.prevA !== undefined && f.prevA < f.S[3] && a >= f.S[3] && eo < 1) cue('tick', { p: P[3], strength: 0.18, bulk: 0.2 * f.b });
          f.prevA = a;
          if (a > A0 + 0.06) outN++;

          // drumming: the tip (and a little the last knuckle) lifts, then comes down on the next door
          let up = 0;
          if (eo >= 1 && t < AIM) for (const R of ROLLS) {
            const at = R + f.rank * TAP + (f.sd === SIDES[1] ? 0.03 : 0);
            up = Math.max(up, M.snap(t, at - 0.16, 0.06, 2) - M.snap(t, at, 0.04, 2));
            if (cue && crossed(at) && f.sd === SIDES[0]) cue('tick', { p: P[NS], strength: 0.22 + 0.06 * f.b, bulk: 0.1 });
          }
          // attention: the tips rear up and point at the viewer, all at once, then drop for the pull back
          const aim = (M.snap(t, AIM, 0.08, 3) - M.snap(t, DROP, 0.06, 2)) * (er > 0 ? 0 : 1);
          if (up > 0 || aim > 0) {
            Q[3].copy(P[3]);
            lift(P[3], P[4], 0.5 * up, Q[4]);
            lift(Q[4], v.copy(P[5]).add(Q[4]).sub(P[4]), 1.0 * up, Q[5]);
            if (aim > 0) {
              d.subVectors(P[4], P[3]).normalize(); n.subVectors(cam, P[3]).normalize();
              d.lerp(n, 0.55).normalize();
              v.copy(P[3]).addScaledVector(d, f.L[3]);
              Q[4].lerp(v, aim);
              n.subVectors(cam, Q[4]).normalize();
              v.copy(Q[4]).addScaledVector(n, f.L[4]);
              Q[5].lerp(v, aim);
            }
            P[4].copy(Q[4]); P[5].copy(Q[5]);
          }

          // the settle: from the slid-in stub to the curl, each finger in its own time
          if (k > 0) {
            const kk = M.steps(clamp01((k - 0.04 * ordIn.indexOf(i)) / 0.62), 5);
            curl(f, 0, 0, Q);
            for (let j = 0; j <= NS; j++) P[j].lerp(Q[j], kk);
          }
          write(i, f, P, 0);

          if (cue) {
            if (crossed(f.out + 0.001) && ordOut.indexOf(i) % 3 === 0) cue('tick', { p: P[NS], strength: 0.2, bulk: 0.1 * f.b });
            if (crossed(f.out + f.dOut)) cue('tick', { p: P[NS], strength: 0.3, bulk: 0.15 * f.b });
            if (crossed(f.ret + f.dRet) && ordIn.indexOf(i) === NF - 1) cue('wet', { p: palm.position, strength: 0.35, bulk: 0.3 });
          }
        });

        if (cue) {
          if (crossed(0.05)) cue('tick', { p: palm.position, strength: 0.35, bulk: 0.45 });
          for (const R of ROLLS) if (crossed(R - 0.02)) cue('thud', { p: palm.position, strength: 0.3, bulk: 0.6 });
          if (crossed(AIM)) cue('snap', { p: palm.position, strength: 0.6, bulk: 0.4 });
          if (crossed(DROP)) cue('tick', { p: palm.position, strength: 0.4, bulk: 0.3 });
          if (k > 0 && prevK === 0) cue('creak', { p: palm.position, strength: 0.25, bulk: 0.3 });
        }

        for (const x of parts) x.instanceMatrix.needsUpdate = true;
        if (!staticPose && !woke) { prevT = t; prevK = k; }
        if (!woke) probe = { t, outN, live, palm: palm.position.toArray().map((x) => +x.toFixed(3)), chair: chair ? chair.p.toArray().map((x) => +x.toFixed(3)).concat(+chair.r.toFixed(3)) : null };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        g.copy(s.pointer).sub(palmC).normalize();
        const a = aimF.update(Math.max(-0.7, Math.min(0.7, Math.atan2(g.x, g.z))), 0, s);
        woke = { wake: s.wake, yaw: a.yaw };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
