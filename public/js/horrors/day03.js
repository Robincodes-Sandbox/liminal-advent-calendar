/* Day 3: the bouquet. A closed red bud sits at the back of the box with one eye already open at
 * its tip, watching. It crawls forward on its stem, then comes the rest of the way at once and stops
 * dead (jo-ha-kyu). The petals peel back on held frames, part-way, and each one later snaps the rest
 * of the way open on its own beat. Eleven green stalks reach out of its heart tip first, as if drawn
 * out by the eye, each carrying an eye that is already open; the ones on the hinge side catch on the
 * folded door and lean on it before slipping past. Stalks are jerked sideways at moments of their own.
 * Heavy lids, a flat goat's slit, no blinking; most eyes are on the viewer, a few dart about. Then
 * everything stops dead; every head tilts to the same wrong angle in one cut, every eye is on the
 * viewer, and it holds. Curious, then territorial. As it settles, in held steps, the stalks draw
 * back, the petals close and the bud withdraws. Motion: docs/MOTION.md.
 * Static form: a closed bud on a short stem with one half-lidded eye peering out of its tip.
 * Woken by the pointer: the bud leans after it and the outer petals part a crack; the eye holds its
 * stare, then in one cut turns to the pointer at the same wrong angle, lid a little wider. */

const STALKS = 11;
const OUTER = 6, INNER = 5;
const CP = 7;              // control points per stalk

export default {
  name: 'The bouquet',
  presentFor: 4.4,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity, motion: M } = kit;
    // the whole bouquet stops dead just before the tilt
    const TILT = 3.3, clock = M.freeze([[2.85, 0.45, 0]]);
    const r = kit.rng(303);
    const root = new THREE.Group();
    const back = -cavity.d;

    // ---- Materials: red petals, green stalks and lids, bone eyes with amber irises.
    const petalOut = kit.mat(PALETTE.red, { rough: 0.7, print: 'rows', printScale: 18, side: 'double' });
    const petalIn = kit.mat(kit.blend(PALETTE.red, PALETTE.bone, 0.38), { rough: 0.72, print: 'rows', printScale: 18, side: 'double' });
    const stalkMat = kit.mat(PALETTE.green, { rough: 0.6, print: 'dots', printScale: 26 });
    const stemMat = kit.mat(PALETTE.greenDark, { rough: 0.66, print: 'rows', printScale: 30 });
    const lidMat = kit.mat(kit.shade(PALETTE.green, 0.08), { rough: 0.55, side: 'double' });
    const scleraMat = kit.mat(kit.blend(PALETTE.greenDark, PALETTE.ink, 0.55), { rough: 0.62 });
    const irisMat = kit.mat(PALETTE.amber, { rough: 0.6, emissive: 0.45 });
    const pupilMat = kit.mat(PALETTE.ink, { rough: 0.6 });

    // ---- A petal: a cupped, pointed blade growing along +y, inner face towards +z, bending back.
    function petalGeometry(L, W, cup, bend) {
      const SU = 16, SV = 10;
      const pos = [], idx = [], uvs = [];
      for (let i = 0; i <= SU; i++) {
        const u = i / SU;
        const w = W * Math.sin(Math.PI * Math.pow(u, 0.72)) * (1 - 0.18 * u) + 0.004;
        for (let j = 0; j <= SV; j++) {
          const v = j / SV * 2 - 1;
          pos.push(v * w, u * L, -v * v * w * cup - bend * L * u * u);
          uvs.push(j / SV, u);
          if (i < SU && j < SV) { const a = i * (SV + 1) + j, b = a + SV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    }
    const outerLen = 0.4, innerLen = 0.32;
    const outer = kit.instanced(petalGeometry(outerLen, 0.15, 0.9, 0.22), petalOut, OUTER);
    const inner = kit.instanced(petalGeometry(innerLen, 0.12, 1.1, 0.12), petalIn, INNER);
    outer.frustumCulled = inner.frustumCulled = false;
    root.add(outer, inner);
    const petals = [
      ...Array.from({ length: OUTER }, (_, i) => ({ mesh: outer, k: i, a: (i / OUTER) * Math.PI * 2 + 0.2, ring: 0.075, closed: -0.27, open: r.range(1.3, 1.4), delay: 1.2 + r.range(0, 0.25), wob: r.range(0, 6) })),
      ...Array.from({ length: INNER }, (_, i) => ({ mesh: inner, k: i, a: ((i + 0.5) / INNER) * Math.PI * 2 + 0.2, ring: 0.05, closed: -0.32, open: r.range(0.95, 1.1), delay: 1.5 + r.range(0, 0.2), wob: r.range(0, 6) })),
    ];

    // kit.tube winds its triangles inside out (front faces point into the tube), so turn them round.
    const outward = (m) => { const ix = m.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const k = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = k; } return m; };

    // ---- The stem from the back wall to the bud.
    const stem = outward(kit.tube(stemMat, { segments: 24, radial: 12, radius: (s) => lerp(0.06, 0.042, s) }));
    root.add(stem);
    const stemPts = Array.from({ length: 5 }, () => new THREE.Vector3());

    // ---- Stalks, each ending in an eye.
    const stalks = [];
    for (let i = 0; i < STALKS; i++) {
      const a = (i / STALKS) * Math.PI * 2 + r.range(-0.15, 0.15);
      const thick = r.range(0.016, 0.021);
      const m = outward(kit.tube(stalkMat, { segments: 36, radial: 9, radius: (s) => thick * (1 - 0.45 * s) + 0.004 }));
      root.add(m);
      stalks.push({
        m, a, thick,
        len: i === 0 ? 0.95 : r.range(0.8, 1.3), seed: 31 + i * 7,
        catches: i !== 0 && Math.cos(a) < -0.55,       // the hinge side meets the folded boards
        darts: i % 4 === 2,                           // these eyes look about before the tilt
        spread: i === 0 ? 0.3 : r.range(0.55, 1.05),
        delay: i === 0 ? 1.5 : 1.7 + r.range(0, 0.6),
        phase: r.range(0, 6.28),
        R: i === 0 ? 0.088 : r.range(0.062, 0.082),
        pts: Array.from({ length: CP }, () => new THREE.Vector3()),
        pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1),
      });
    }

    // the hinge side reaches early, while the bud is still crawling, so it is inside the box when
    // the bud lunges and drags across the folded boards
    for (const k of stalks) if (k.catches) k.delay -= 0.95;

    // ---- Eyes, all instanced: sclera, iris cap, pupil cap, two lids each.
    const sclera = kit.instanced(new THREE.SphereGeometry(1, 28, 20), scleraMat, STALKS);
    const capGeo = (k, z) => { const g = new THREE.SphereGeometry(1.004 + z, 24, 6, 0, Math.PI * 2, 0, k); g.rotateX(Math.PI / 2); return g; };
    const iris = kit.instanced(capGeo(0.52, 0.002), irisMat, STALKS);
    const pupil = kit.instanced(new THREE.SphereGeometry(1, 16, 10), pupilMat, STALKS);
    const lids = kit.instanced(new THREE.SphereGeometry(1.1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), lidMat, STALKS * 2);
    for (const x of [sclera, iris, pupil, lids]) { x.frustumCulled = false; root.add(x); }

    // Where the camera is, in root space, caught as the eyes are drawn (never in the static pose).
    const camWorld = new THREE.Vector3(0, 0, 10), camLocal = new THREE.Vector3();
    sclera.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) camera.getWorldPosition(camWorld); };

    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qg = null;
    const v = new THREE.Vector3(), d = new THREE.Vector3(), sc = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
    const X = new THREE.Vector3(1, 0, 0), bud = new THREE.Vector3(), rad = new THREE.Vector3(), tang = new THREE.Vector3();
    const STILL_BUD = new THREE.Vector3(0.0, -0.06, -0.62);
    const ZM = new THREE.Matrix4().makeScale(0, 0, 0), by = new THREE.Vector3(), bz = new THREE.Vector3(), g = new THREE.Vector3();

    function placePetal(p, theta) {
      rad.set(Math.cos(p.a), Math.sin(p.a), 0);
      tang.set(Math.sin(p.a), -Math.cos(p.a), 0);           // -t, so (x, y, z) stays right-handed
      by.copy(Z).multiplyScalar(Math.cos(theta)).addScaledVector(rad, Math.sin(theta));
      bz.copy(Z).multiplyScalar(Math.sin(theta)).addScaledVector(rad, -Math.cos(theta));
      m4.makeBasis(tang, by, bz);
      m4.setPosition(v.copy(bud).addScaledVector(rad, p.ring));
      p.mesh.setMatrixAt(p.k, m4);
    }

    // The whole eye swivels on its stalk tip to face its gaze; lids keep their slit level.
    const O = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const up2 = new THREE.Vector3(), pp = new THREE.Vector3();
    function eyeMatrices(i, pos, gaze, R, open, roll) {
      up2.set(Math.sin(roll), Math.cos(roll), 0);
      m4.lookAt(gaze, O, up2); q.setFromRotationMatrix(m4);
      sc.setScalar(R);
      m4.compose(pos, q, sc); sclera.setMatrixAt(i, m4); iris.setMatrixAt(i, m4);
      // a flat, wide slit across the iris
      pp.set(0, 0, R * 0.995).applyQuaternion(q).add(pos);
      m4.compose(pp, q, sc.set(R * 0.36, R * 0.085, R * 0.05)); pupil.setMatrixAt(i, m4);
      sc.setScalar(R);
      q2.setFromAxisAngle(X, -open * 0.82); q2.premultiply(q);
      m4.compose(pos, q2, sc); lids.setMatrixAt(i * 2, m4);
      q2.setFromAxisAngle(X, Math.PI + open * 0.82); q2.premultiply(q);
      m4.compose(pos, q2, sc); lids.setMatrixAt(i * 2 + 1, m4);
    }

    // Waking (look): set while the static form is re-posed with the pointer's pull added.
    let woke = null;
    const eyeAim = kit.follow({ hold: 0.6, cut: 0.8, rate: 0.9 });
    const lagged = new THREE.Vector3(), T = new THREE.Vector3();
    const yawOf = (u) => Math.atan2(u.x, u.z), pitchOf = (u) => Math.asin(Math.max(-1, Math.min(1, u.y)));
    const fromAngles = (yaw, pitch, out) => out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

    let probe = {};
    root.userData.probe = () => probe;
    return {
      root,
      update(s) {
        // the settle: an even withdrawal in held steps, ending exactly on the static form
        const live = 1 - M.steps(s.settle, 14);
        const t = s.phase === 'static' ? 0 : s.t, ct = clock(t), staticPose = s.phase === 'static';
        // every head tilts to the same wrong angle at once, in three held steps
        const tilt = M.snap(t, TILT, 0.1) * live;

        // The bud crawls forward from the back of the box, then comes the rest at once and stops dead.
        const out = M.ease.jhk(ct / 2.1);
        bud.set(0.05, -0.04, lerp(-0.82, 0.3, out));
        bud.lerp(STILL_BUD, 1 - live);
        if (woke) {
          // the bud leans a little towards the pointer
          T.set(woke.at.x - bud.x, woke.at.y - bud.y, 0);
          const l = T.length();
          if (l > 1e-4) bud.addScaledVector(T, (Math.min(l, 0.5) / l) * 0.06 * woke.lean);
          bud.z += 0.025 * woke.wake;
        }
        stemPts[0].set(0, -0.12, back + 0.03);
        stemPts[1].set(0.03, -0.14, lerp(back + 0.18, back + 0.3, live));
        stemPts[2].set(0.0, lerp(-0.1, -0.12, live), lerp(back + 0.32, -0.45, live * out));
        stemPts[3].set(bud.x * 0.6, bud.y - 0.03, bud.z - 0.14);
        stemPts[4].copy(bud).z += 0.02;
        for (const p of stemPts) kit.keepOut(p, 0.06, staticPose ? 0 : 0.5 * live);
        if (!staticPose && kit.interior) for (const p of stemPts) kit.interior.touch(p, 0.5 * live, 0.06);
        stem.setPoints(stemPts);

        // Petals peel back part-way on held frames, then each snaps open on its own beat, then do not move.
        const pt = M.frames(ct, 8);
        for (const p of petals) {
          const o = 0.45 * M.ease.creep((pt - p.delay) / 0.7) + 0.55 * M.snap(ct, p.delay + 0.95 + 0.5 * M.hash(p.k, p.wob), 0.08);
          placePetal(p, lerp(p.closed, p.open, o * live) + (woke && p.mesh === outer ? 0.2 * woke.wake : 0));
        }
        outer.instanceMatrix.needsUpdate = true; inner.instanceMatrix.needsUpdate = true;

        camLocal.copy(camWorld); root.worldToLocal(camLocal);

        for (let i = 0; i < STALKS; i++) {
          const k = stalks[i];
          // even reach; the hinge side catches on the boards half-way, leans, then slips past
          let reach = M.ease.creep((ct - k.delay) / (k.catches ? 1.1 : 1.6));
          if (k.catches) reach = M.caught(reach, 0.42, 0.3);
          const held = k.catches && reach === 0.42 && live > 0;
          const yk = M.yank(ct, k.seed, { every: 1.2, chance: 0.6, hold: 0.3, back: 0.8, from: k.delay + 0.9 });
          // the static stalk: the first one a short stub to the bud tip, the rest folded inside
          const sLen = i === 0 ? 0.33 : 0.08;
          rad.set(Math.cos(k.a), Math.sin(k.a), 0);
          tang.set(-Math.sin(k.a), Math.cos(k.a), 0);
          k.pts[0].copy(bud).addScaledVector(rad, i === 0 ? 0 : 0.02);
          for (let c = 1; c < CP; c++) {
            const f = c / (CP - 1);
            // tip first: the outer segments are further on than the root, as if drawn out by the eye
            // (the catching stalks keep one reach, so the catch holds the whole stalk)
            const rc = i === 0 || k.catches ? reach : M.ease.creep((ct - k.delay + 0.35 - M.lead(f, 0.35, 'tip')) / 1.6);
            // while the bud is still crawling, the hinge side feels sideways along the inside of the box
            const feel = k.catches ? 1 - clamp01((out - 0.15) / 0.5) : 0;
            const len = lerp(sLen, lerp(i === 0 ? 0.33 : 0.08, k.len * (1 + 0.25 * feel), rc), live) * (woke && i === 0 ? 1 + 0.07 * woke.wake : 1);
            const spread = lerp(i === 0 ? 0.0 : 0.2, lerp(lerp(0.2, k.spread, rc), 1.2, feel * Math.min(1, rc * 4)) + 0.1 * tilt, live);
            const ang = spread * (0.35 + f * 0.9);
            d.copy(Z).multiplyScalar(Math.cos(ang)).addScaledVector(rad, Math.sin(ang));
            d.addScaledVector(tang, yk * 0.12 * f * live);
            d.y -= 0.1 * f * f * live * rc;
            d.normalize();
            k.pts[c].copy(k.pts[c - 1]).addScaledVector(d, len / (CP - 1));
            // leaning on the boards while it is caught; brushing them otherwise
            kit.keepOut(k.pts[c], k.thick + 0.012 + (c === CP - 1 ? k.R * 1.12 : 0), staticPose ? 0 : (held ? 1 : 0.4) * live);
          }
          k.m.setPoints(k.pts);
          const fr = k.m.frameAt(1);
          k.dir.copy(fr.t);

          // eye: open from the start, half-lidded, on the viewer and never blinking
          // eyes swell into being in three held cuts
          const R = i === 0 ? lerp(k.R * 0.8, k.R, live) : k.R * M.steps((ct - k.delay + 0.2) / 0.6, 3) * live;
          k.pos.copy(fr.p).addScaledVector(fr.t, R * 0.82);
          kit.keepOut(k.pos, R * 1.12, staticPose ? 0 : 0.6 * live);
          // feeling about the room it knocks what it passes (kit.interior): the chair rocks, the picture swings
          if (!staticPose && kit.interior) kit.interior.touch(k.pos, 0.6 * live, R);
          let open = i === 0 ? lerp(0.42, 0.62, live) : 0.62, roll = 0.62 * tilt;
          g.copy(camLocal).sub(k.pos).normalize();
          // the bud's eye turns on to the viewer in one cut; a few dart about until the tilt locks them on
          const look = (i === 0 ? M.snap(t, 0.3, 0.06, 2) : 1) * live;
          if (k.darts && !woke && t > k.delay + 0.6 && t < TILT) {
            g.addScaledVector(tang, 0.55 * M.glance(t, k.seed, { every: 0.8 })).addScaledVector(UP, 0.3 * M.glance(t, k.seed + 50, { every: 0.8 })).normalize();
          }
          const cos = g.dot(k.dir);
          if (cos < -0.2) g.addScaledVector(k.dir, -0.2 - cos).normalize();
          g.lerp(k.dir, 1 - look).normalize();
          if (woke && i === 0) {
            fromAngles(yawOf(k.dir) + woke.yaw, pitchOf(k.dir) + woke.pitch, g);
            open += 0.14 * woke.wake;
            roll = woke.roll;
          }
          if (R < 1e-4) { sclera.setMatrixAt(i, ZM); iris.setMatrixAt(i, ZM); pupil.setMatrixAt(i, ZM); lids.setMatrixAt(i * 2, ZM); lids.setMatrixAt(i * 2 + 1, ZM); }
          else eyeMatrices(i, k.pos, g, R, open, roll);
        }
        for (const x of [sclera, iris, pupil, lids]) x.instanceMatrix.needsUpdate = true;
        if (!woke) probe = { ct, out, budZ: bud.z, tilt, live, catchTip: stalks.find((k) => k.catches).pts[CP - 1].x, petal0: lerp(petals[0].closed, petals[0].open, 0.45 * M.ease.creep((pt - petals[0].delay) / 0.7) + 0.55 * M.snap(ct, petals[0].delay + 0.95 + 0.5 * M.hash(petals[0].k, petals[0].wob), 0.08)),
          tip1: stalks[1].pts[CP - 1].x, cat: stalks.filter((k) => k.catches).map((k) => k.pts.map((p) => [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)])), tip2y: stalks[2].pts[CP - 1].y, eye2: stalks[2].pos.x };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        if (s.t <= s.dt + 1e-6) lagged.copy(s.pointer); else lagged.lerp(s.pointer, 1 - Math.exp(-s.dt * 0.6));
        const k0 = stalks[0];
        T.copy(s.pointer).sub(k0.pos).normalize();
        const gy = Math.max(-0.7, Math.min(0.7, yawOf(T) - yawOf(k0.dir)));
        const gp = Math.max(-0.5, Math.min(0.5, pitchOf(T) - pitchOf(k0.dir)));
        const a = eyeAim.update(gy, gp, s);
        // the head rolls to the performance's wrong angle in the same cut that re-aims it
        const amp = clamp01(s.wake / 0.35);
        const rolled = Math.min(1, Math.floor(clamp01((s.t - 0.6) / 0.1) * 3 + 1e-6) / 3);
        woke = { wake: s.wake, lean: smooth(0.15, 1, s.wake), at: lagged, yaw: a.yaw, pitch: a.pitch, roll: 0.5 * rolled * amp };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
