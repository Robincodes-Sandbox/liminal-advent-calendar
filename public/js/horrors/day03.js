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
      ...Array.from({ length: OUTER }, (_, i) => ({ mesh: outer, k: i, a: (i / OUTER) * Math.PI * 2 + 0.2, ring: 0.075, base: new THREE.Vector3(), tip: new THREE.Vector3(), closed: -0.27, open: r.range(1.3, 1.4), delay: 1.2 + r.range(0, 0.25), wob: r.range(0, 6) })),
      ...Array.from({ length: INNER }, (_, i) => ({ mesh: inner, k: i, a: ((i + 0.5) / INNER) * Math.PI * 2 + 0.2, ring: 0.05, base: new THREE.Vector3(), tip: new THREE.Vector3(), closed: -0.32, open: r.range(0.95, 1.1), delay: 1.5 + r.range(0, 0.2), wob: r.range(0, 6) })),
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

    function placePetal(p, theta, bud) {
      rad.set(Math.cos(p.a), Math.sin(p.a), 0);
      tang.set(Math.sin(p.a), -Math.cos(p.a), 0);           // -t, so (x, y, z) stays right-handed
      by.copy(Z).multiplyScalar(Math.cos(theta)).addScaledVector(rad, Math.sin(theta));
      bz.copy(Z).multiplyScalar(Math.sin(theta)).addScaledVector(rad, -Math.cos(theta));
      m4.makeBasis(tang, by, bz);
      m4.setPosition(v.copy(bud).addScaledVector(rad, p.ring));
      p.mesh.setMatrixAt(p.k, m4);
      const L = p.mesh === outer ? outerLen : innerLen, bend = p.mesh === outer ? 0.22 : 0.12;
      p.base.copy(v); p.tip.copy(v).addScaledVector(by, L).addScaledVector(bz, -bend * L);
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
    // the parts, for the motion lab and tools/motion/: the stem from the back wall to the bud, each petal
    // as its base and tip, each stalk from the bud to the eye (thick to thin), and each eye as where it
    // sits and where it looks (one organ with its stalk)
    const eyeR = stalks.map(() => 0), eyeLook = stalks.map(() => new THREE.Vector3());
    const stemR = (s) => lerp(0.06, 0.042, s);
    root.userData.parts = [
      { name: 'stem', objects: [stem], probe: () => stemPts.map((p, c) => [p.x, p.y, p.z, stemR(c / (stemPts.length - 1))]) },
      ...petals.map((p, i) => ({ name: i < OUTER ? `petal ${i + 1}` : `inner petal ${i - OUTER + 1}`, group: 'petals', objects: [p.mesh],
        probe: () => [[p.base.x, p.base.y, p.base.z, 0.06], [p.tip.x, p.tip.y, p.tip.z, 0.03]] })),
      ...stalks.map((k, i) => ({ name: `stalk ${i + 1}${k.catches ? ' (hinge)' : ''}`, group: `stalk ${i + 1}`, objects: [k.m],
        probe: () => k.pts.map((p, c) => [p.x, p.y, p.z, k.hid ? 0 : k.thick * (1 - 0.45 * c / (CP - 1)) + 0.004]) })),
      ...stalks.map((k, i) => ({ name: `eye ${i + 1}`, group: `stalk ${i + 1}`, objects: [sclera, iris, pupil, lids],
        probe: () => [[k.pos.x, k.pos.y, k.pos.z, eyeR[i]], [eyeLook[i].x, eyeLook[i].y, eyeLook[i].z, eyeR[i] * 0.3]] })),
    ];
    // ---- Motion (docs/MOTION.md, "Stop-motion in CG"). The bud is the body: it moves on smooth time,
    // late, with a slow heave under everything. Each stalk point is timed by its thickness: the thick end
    // at the bud late and smooth, the thin end on the stalk's own pose grid (twos or threes), leading,
    // twitching and boiling from pose to pose. The petals keep a grid of their own, quiver once open and
    // flinch a few frames after the stalk in front of them is yanked. Everything runs on the one clock,
    // so the dead stop stops it all; the thick end stops last and starts last.
    const LAG = 0.08;
    const YANK = (k) => ({ every: 1.2, chance: 0.6, hold: 0.3, back: 0.8, from: k.delay + 0.9 });
    stalks.forEach((k, i) => {
      k.n = M.hash(i, 61) < 0.5 ? 2 : 3; k.ph = Math.floor(M.hash(i, 62) * k.n);
      k.cs = Array.from({ length: CP }, () => new THREE.Vector3()); k.cq = Array.from({ length: CP }, () => new THREE.Vector3());
      k.start = Math.min(k.delay - (k.catches ? 0 : 0.35), k.delay - 0.2); k.hid = false;
    });
    petals.forEach((p, j) => {
      p.n = j < OUTER ? 3 : 4; p.ph = Math.floor(M.hash(j, 71) * p.n);
      let best = 0, bd = 9;
      stalks.forEach((k, i) => { const dd = Math.abs(Math.atan2(Math.sin(k.a - p.a), Math.cos(k.a - p.a))); if (dd < bd) { bd = dd; best = i; } });
      p.near = stalks[best];
    });
    const B = new THREE.Vector3(), B2 = new THREE.Vector3(), budIn = new THREE.Vector3();

    // the bud at time tb: crawl, lunge and dead stop (jo-ha-kyu), with the body's heave on top
    // (jo-ha-kyu with the crawl carried on under the break, so the bud never sags to a halt before it lunges)
    const jhk = (x) => { x = clamp01(x); if (x < 0.55) return 0.15 * (x / 0.55); const k = (x - 0.55) / 0.45; return 0.15 + 0.1227 * k + 0.7273 * k * k * k; };
    function budAt(tb, live, o) {
      const cb = clock(tb), u = tb <= 0 ? 0 : jhk(cb / 2.1);
      o.set(0.05, -0.04, lerp(-0.82, 0.3, u));
      o.x += live * 0.03 * (M.heave(cb, 5, 2.3) - 0.5);
      o.y += live * 0.026 * (M.heave(cb, 6, 3.1) - 0.5);
      o.z += live * 0.024 * (M.heave(cb, 7, 2.7) - 0.5);
      o.lerp(STILL_BUD, 1 - live);
      if (woke) {
        // the bud leans a little towards the pointer
        T.set(woke.at.x - o.x, woke.at.y - o.y, 0);
        const l = T.length();
        if (l > 1e-4) o.addScaledVector(T, (Math.min(l, 0.5) / l) * 0.06 * woke.lean);
        o.z += 0.025 * woke.wake;
      }
      return u;
    }

    // one stalk posed whole at time tt, into P
    function chain(k, i, tt, live, P) {
      const ctt = clock(tt), u = budAt(tt, live, B);
      // even reach; the hinge side catches on the boards half-way, leans, then slips past
      let reach = M.ease.creep((ctt - k.delay) / (k.catches ? 1.1 : 1.6));
      if (k.catches) reach = M.caught(reach, 0.42, 0.3);
      const yk = M.yank(ctt, k.seed, YANK(k));
      const tl = M.snap(tt, TILT, 0.1) * live;
      // the static stalk: the first one a short stub to the bud tip, the rest folded inside
      const sLen = i === 0 ? 0.33 : 0.08;
      rad.set(Math.cos(k.a), Math.sin(k.a), 0);
      tang.set(-Math.sin(k.a), Math.cos(k.a), 0);
      P[0].copy(B).addScaledVector(rad, i === 0 ? 0 : 0.02);
      // while the bud is still crawling, the hinge side feels sideways along the inside of the box
      const feel = k.catches ? 1 - clamp01((u - 0.15) / 0.5) : 0;
      for (let c = 1; c < CP; c++) {
        const f = c / (CP - 1);
        // tip first: the outer segments are further on than the root, as if drawn out by the eye
        // (the catching stalks keep one reach, so the catch holds the whole stalk)
        const rc = i === 0 || k.catches ? reach : M.ease.creep((ctt - k.delay + 0.35 - M.lead(f, 0.35, 'tip')) / 1.6);
        const len = lerp(sLen, lerp(i === 0 ? 0.33 : 0.08, k.len * (1 + 0.25 * feel), rc), live) * (woke && i === 0 ? 1 + 0.07 * woke.wake : 1);
        const spread = lerp(i === 0 ? 0.0 : 0.2, lerp(lerp(0.2, k.spread, rc), 1.2, feel * Math.min(1, rc * 4)) + 0.1 * tl, live);
        const ang = spread * (0.35 + f * 0.9);
        d.copy(Z).multiplyScalar(Math.cos(ang)).addScaledVector(rad, Math.sin(ang));
        d.addScaledVector(tang, yk * 0.12 * f * live);
        d.y -= 0.1 * f * f * live * rc;
        d.normalize();
        P[c].copy(P[c - 1]).addScaledVector(d, len / (CP - 1));
        kit.keepOut(P[c], k.thick + 0.012 + (c === CP - 1 ? k.R * 1.12 : 0), 0);
      }
      return { reach, yk };
    }

    // Silhouette (docs/MOTION.md): two stalks whose edges run alongside each other on screen read as one
    // shape. Where the gap between their outlines falls inside a few pixels, both are eased apart
    // sideways just past it; the push rises steeply from the touching point, so the passage from in
    // front to clear takes a frame. Measured as the camera sees it, from the stalks' outer halves (the inner
    // halves meet at the bud by construction) and against the stem below the bud.
    // (the viewer is where the scene's camera stands when this door is open, in the horror's own frame:
    // fixed, so the motion is the same whether or not a frame has been drawn yet)
    const VIEW = new THREE.Vector3(5.8157, 0.3681, 16.1149);
    const Rs = stalks.map(() => 0), /* a pixel of the scene camera's 800-high frame */ PX = Math.tan(13 * Math.PI / 180) / 400, BAND = 3.6 * PX, EPS = 0.4 * PX;
    const vF = new THREE.Vector3(), vR = new THREE.Vector3(), vU = new THREE.Vector3(), vT = new THREE.Vector3();
    const scr = (p, o) => { vT.copy(p).sub(VIEW); const z = Math.max(1e-3, vT.dot(vF)); o[0] = vT.dot(vR) / z; o[1] = vT.dot(vU) / z; o[2] = z; return o; };
    const sA = [0, 0, 0], sB = [0, 0, 0], sC = [0, 0, 0], sD = [0, 0, 0];
    function segGap(a0, a1, b0, b1, out) {
      // closest points of two screen segments (x, y), as [distance, s, t, nx, ny] with n from b to a
      const ux = a1[0] - a0[0], uy = a1[1] - a0[1], vx = b1[0] - b0[0], vy = b1[1] - b0[1], wx = a0[0] - b0[0], wy = a0[1] - b0[1];
      const A = ux * ux + uy * uy, Bq = ux * vx + uy * vy, C = vx * vx + vy * vy, D = ux * wx + uy * wy, E = vx * wx + vy * wy, den = A * C - Bq * Bq;
      let sc = den > 1e-14 ? clamp01((Bq * E - C * D) / den) : 0, tc = C > 1e-14 ? (Bq * sc + E) / C : 0;
      if (tc < 0) { tc = 0; sc = A > 1e-14 ? clamp01(-D / A) : 0; } else if (tc > 1) { tc = 1; sc = A > 1e-14 ? clamp01((Bq - D) / A) : 0; }
      const dx = wx + sc * ux - tc * vx, dy = wy + sc * uy - tc * vy, dd = Math.hypot(dx, dy);
      out[0] = dd; out[1] = sc; out[2] = tc; out[3] = dd > 1e-12 ? dx / dd : 1; out[4] = dd > 1e-12 ? dy / dd : 0;
      return out;
    }
    const gapOut = [0, 0, 0, 0, 0], sideW = new THREE.Vector3();
    const rStalk = (k, c) => k.thick * (1 - 0.45 * c / (CP - 1)) + 0.004;
    function push(pts, c, s, nx, ny, z, amt) {
      // a screen-space nudge on a segment's two ends, as world offsets at that depth
      // (weighted so the nearest point itself moves the full amount)
      amt /= (1 - s) * (1 - s) + s * s;
      sideW.copy(vR).multiplyScalar(nx * z * amt).addScaledVector(vU, ny * z * amt);
      pts[c].addScaledVector(sideW, 1 - s); pts[c + 1].addScaledVector(sideW, s);
    }
    const orient = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    // whether the outer halves of two stalks cross on screen
    function crossing(a, b) {
      const H = CP >> 1;
      for (let x = H; x < CP - 1; x++) for (let y = H; y < CP - 1; y++) {
        scr(a.pts[x], sA); scr(a.pts[x + 1], sB); scr(b.pts[y], sC); scr(b.pts[y + 1], sD);
        if (orient(sA, sB, sC) * orient(sA, sB, sD) < 0 && orient(sC, sD, sA) * orient(sC, sD, sB) < 0) return true;
      }
      return false;
    }
    const was = stalks.map(() => stalks.map(() => false)), kept = stalks.map(() => Array.from({ length: CP }, () => new THREE.Vector3()));
    function apart(live) {
      vF.set(4.3775, 0.0328, 11.5397).sub(VIEW).normalize(); vR.crossVectors(vF, UP).normalize(); vU.crossVectors(vR, vF);
      // (two stalks lying along one line on screen, one behind the other, must not be eased through each
      // other: any that the easing makes cross go back as they were)
      for (let i = 0; i < STALKS; i++) { kept[i].forEach((v, c) => v.copy(stalks[i].pts[c])); for (let j = i + 1; j < STALKS; j++) was[i][j] = crossing(stalks[i], stalks[j]); }
      easeApart(live);
      for (let i = 0; i < STALKS; i++) for (let j = i + 1; j < STALKS; j++) {
        if (stalks[i].hid || stalks[j].hid || was[i][j] || !crossing(stalks[i], stalks[j])) continue;
        for (const n of [i, j]) stalks[n].pts.forEach((v, c) => v.copy(kept[n][c]));
      }
    }
    function easeApart(live) {
      const H = CP >> 1;
      // (a few passes, as easing one pair apart can close another)
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i < STALKS; i++) for (let j = -1; j < STALKS; j++) {
        if (j >= 0 && j <= i) continue;
        const a = stalks[i], b = j < 0 ? null : stalks[j];
        if (a.hid || (b && b.hid)) continue;
        const bp = b ? b.pts : stemPts, y0 = b ? H : 1, y1 = b ? CP - 1 : stemPts.length - 1 - (stemPts.length - 1 >> 1);
        let best = Infinity, bx = 0, by = 0, bs = 0, bt = 0, bnx = 0, bny = 0, bz = 1;
        for (let x = H; x < CP - 1; x++) for (let y = y0; y < y1; y++) {
          scr(a.pts[x], sA); scr(a.pts[x + 1], sB); scr(bp[y], sC); scr(bp[y + 1], sD);
          segGap(sA, sB, sC, sD, gapOut);
          const rr = rStalk(a, x) / sA[2] + (b ? rStalk(b, y) : stemR(y / (stemPts.length - 1))) / sC[2];
          const g = gapOut[0] - rr;
          if (g < best) { best = g; bx = x; by = y; bs = gapOut[1]; bt = gapOut[2]; bnx = gapOut[3]; bny = gapOut[4]; bz = sA[2]; }
        }
        if (best >= BAND || best <= -EPS) continue;
        const extra = (BAND + 0.2 * PX - best) * smooth(-EPS, 0, best) * live;
        if (extra <= 0) continue;
        if (b) { push(a.pts, bx, bs, bnx, bny, bz, extra / 2); push(b.pts, by, bt, -bnx, -bny, bz, extra / 2); }
        else push(a.pts, bx, bs, bnx, bny, bz, extra);
      }
    }

    // sound (docs/HORROR-CONTRACT.md, "Sound"): what was heard last frame, to cue each change once
    const heard = { t: -1e9, minor: -1e9, petal: -1e9, last: {}, recent: [], snap: petals.map(() => 0), yk: stalks.map(() => 0), R: stalks.map(() => 0),
      held: stalks.map(() => false), tip: stalks.map(() => new THREE.Vector3()), usual: [] };

    return {
      root,
      update(s) {
        // the settle: an even withdrawal in held steps, ending exactly on the static form
        const live = 1 - M.steps(s.settle, 14);
        const t = s.phase === 'static' ? 0 : s.t, ct = clock(t), staticPose = s.phase === 'static';
        // every head tilts to the same wrong angle at once, in three held steps
        const tilt = M.snap(t, TILT, 0.1) * live;

        // Through the lunge the bud and its petals are shot on twos, in front of a stem and stalks that
        // stay on ones, so the head lurches forward in held steps while the body behind it pours after.
        // The inner ring steps on the frames between the outer ring's, a frame behind it.
        const lunging = !staticPose && clock(t - LAG) > 1.25 && clock(t - LAG) < 2.2;
        const shot = (lag) => (lunging ? M.onGrid(t - lag / 60, 2, 0) : t);
        // The bud, late: it crawls forward from the back of the box, then comes the rest at once and stops dead.
        const tb = shot(0) - LAG, out = budAt(tb, live, bud), tbi = shot(1) - LAG;
        budAt(tbi, live, budIn);
        // the stem, later still towards its root, all on smooth time
        const tk = t, s3 = tk - LAG - 0.03, s2 = tk - LAG - 0.06, s1 = tk - LAG - 0.09;
        stemPts[0].set(0, -0.12, back + 0.03);
        stemPts[1].set(0.03, -0.14, lerp(back + 0.18, back + 0.3, live));
        stemPts[1].x += live * 0.03 * (M.heave(clock(s1), 8, 2.9) - 0.5);
        stemPts[1].y += live * 0.025 * (M.heave(clock(s1), 9, 2.1) - 0.5);
        const u2 = budAt(s2, live, B2);
        stemPts[2].set(0.0, lerp(-0.1, -0.12, live), lerp(back + 0.32, -0.45, live * u2));
        stemPts[2].x += live * 0.018 * (M.heave(clock(s2), 10, 2.5) - 0.5);
        stemPts[2].y += live * 0.015 * (M.heave(clock(s2), 11, 3.4) - 0.5);
        budAt(s3, live, B2);
        stemPts[3].set(B2.x * 0.6, B2.y - 0.03, B2.z - 0.14);
        budAt(tk - LAG, live, B2); stemPts[4].copy(B2).z += 0.02;
        for (const p of stemPts) kit.keepOut(p, 0.06, staticPose ? 0 : 0.5 * live);
        if (!staticPose && kit.interior) for (const p of stemPts) kit.interior.touch(p, 0.5 * live, 0.06);
        stem.setPoints(stemPts);

        // Petals peel back part-way on their own held frames, then snap open in volleys: the outer ring in
        // two, the inner ring in one, each petal landing on its own grid a frame or two from the rest.
        // Once open they quiver from pose to pose, and flinch back a few frames after the stalk beside
        // them is yanked.
        const opened = [];
        for (const p of petals) {
          const pb = p.mesh === outer ? tb : tbi, tp = staticPose || lunging ? pb : M.onGrid(tb, p.n, p.ph), cp = clock(tp);
          const sn = M.snap(cp, p.mesh === outer ? (M.hash(p.k, p.wob) < 0.5 ? 2.45 : 2.75) : 3.05, 0.08);
          const o = 0.45 * M.ease.creep((cp - p.delay) / 0.7) + 0.55 * sn;
          const qv = (M.hash(Math.round(cp * 60 / p.n), p.k * 13 + (p.mesh === outer ? 0 : 7)) * 2 - 1) * 0.05 * clamp01(o * 2);
          const fl = Math.abs(M.yank(clock(tp - 4 / 60), p.near.seed, YANK(p.near))) * 0.16;
          placePetal(p, lerp(p.closed, p.open, o * live) + (qv + fl) * live + (woke && p.mesh === outer ? 0.2 * woke.wake : 0), p.mesh === outer ? bud : budIn);
          opened.push(sn);
        }
        outer.instanceMatrix.needsUpdate = true; inner.instanceMatrix.needsUpdate = true;

        camLocal.copy(camWorld); root.worldToLocal(camLocal);

        const yks = [], helds = [];
        for (let i = 0; i < STALKS; i++) {
          const k = stalks[i];
          // two whole poses of the stalk: the body's, smooth and late, and the thin end's, on the stalk's
          // own grid of twos or threes and leading. Each point is weighted between them by its thickness,
          // so the thick end drags behind the tip it carries and the bend passes along it in one piece
          const ts = t - LAG, tq = staticPose ? ts : M.onGrid(t, k.n, k.ph);
          chain(k, i, ts, live, k.cs);
          const now = chain(k, i, tq, live, k.cq);
          for (let c = 0; c < CP; c++) {
            const f = c / (CP - 1), w = 1 - f, ms = M.mass(w, { lag: LAG, from: 0.35, to: 0.7 });
            if (staticPose || ms.smooth >= 1) k.pts[c].copy(k.cs[c]); else if (ms.smooth <= 0) k.pts[c].copy(k.cq[c]); else k.pts[c].lerpVectors(k.cq[c], k.cs[c], ms.smooth);
            if (staticPose) continue;
            if (c > 0) {
              // the thin end twitches in small quick steps and boils from pose to pose
              const cq = clock(tq), pose = Math.round(cq * 60 / k.n);
              const bo = (M.hash(pose, k.seed * 7 + c) * 2 - 1) * 0.003 * (1 - ms.smooth);
              const tw = M.glance(cq, k.seed + 5, { every: 0.22, jitter: 0.8, hit: 1 / 60 }) * 0.014 * ms.twitch;
              const tz = M.glance(cq, k.seed + 6, { every: 0.29, jitter: 0.8, hit: 1 / 60 }) * 0.01 * ms.twitch;
              // in the stalk's own radial plane, so on screen it never twitches across its neighbours
              rad.set(Math.cos(k.a), Math.sin(k.a), 0);
              k.pts[c].addScaledVector(rad, (bo + tw) * live);
              k.pts[c].z += (0.5 * bo + tz) * live;
            }
          }
          const held = k.catches && now.reach === 0.42 && live > 0;
          // leaning on the boards while it is caught; brushing them otherwise
          for (let c = 1; c < CP; c++) kit.keepOut(k.pts[c], k.thick + 0.012 + (c === CP - 1 ? k.R * 1.12 : 0), staticPose ? 0 : (held ? 1 : 0.4) * live);
          yks.push(now.yk); helds.push(held);
          // eyes swell into being in three held cuts
          Rs[i] = i === 0 ? lerp(k.R * 0.8, k.R, live) : k.R * M.steps((ct - k.delay + 0.2) / 0.6, 3) * live;
          // a stalk still folded inside the closed bud, its eye not yet there, is not drawn
          k.hid = !staticPose && live >= 1 && i > 0 && ct < k.start && Rs[i] < 1e-4;
        }
        if (!staticPose) apart(live);

        for (let i = 0; i < STALKS; i++) {
          const k = stalks[i], R = Rs[i];
          k.m.setPoints(k.pts);
          const fr = k.m.frameAt(1);
          k.dir.copy(fr.t);
          // eye: open from the start, half-lidded, on the viewer and never blinking
          k.m.scale.setScalar(k.hid ? 1e-6 : 1);
          k.pos.copy(fr.p).addScaledVector(fr.t, R * 0.82);
          kit.keepOut(k.pos, R * 1.12, staticPose ? 0 : 0.6 * live);
          // feeling about the room it knocks what it passes (kit.interior): the chair rocks, the picture swings
          if (!staticPose && kit.interior) kit.interior.touch(k.pos, 0.6 * live, R);
          let open = i === 0 ? lerp(0.42, 0.62, live) : 0.62, roll = 0.62 * tilt;
          g.copy(camLocal).sub(k.pos).normalize();
          // the bud's eye turns on to the viewer in one cut; a few dart about, on their stalk's grid,
          // until the tilt locks them on
          const look = (i === 0 ? M.snap(t, 0.3, 0.06, 2) : 1) * live;
          if (k.darts && !woke && t > k.delay + 0.6 && t < TILT) {
            const cq = clock(M.onGrid(t, k.n, k.ph));
            tang.set(-Math.sin(k.a), Math.cos(k.a), 0);
            g.addScaledVector(tang, 0.55 * M.glance(cq, k.seed, { every: 0.8 })).addScaledVector(UP, 0.3 * M.glance(cq, k.seed + 50, { every: 0.8 })).normalize();
          }
          const cos = g.dot(k.dir);
          if (cos < -0.2) g.addScaledVector(k.dir, -0.2 - cos).normalize();
          g.lerp(k.dir, 1 - look).normalize();
          if (woke && i === 0) {
            fromAngles(yawOf(k.dir) + woke.yaw, pitchOf(k.dir) + woke.pitch, g);
            open += 0.14 * woke.wake;
            roll = woke.roll;
          }
          eyeR[i] = R < 1e-4 ? 0 : R; eyeLook[i].copy(k.pos).addScaledVector(g, R);
          if (R < 1e-4) { sclera.setMatrixAt(i, ZM); iris.setMatrixAt(i, ZM); pupil.setMatrixAt(i, ZM); lids.setMatrixAt(i * 2, ZM); lids.setMatrixAt(i * 2 + 1, ZM); }
          else eyeMatrices(i, k.pos, g, R, open, roll);
        }
        for (const x of [sclera, iris, pupil, lids]) x.instanceMatrix.needsUpdate = true;

        // sound: the petals' snaps, the yanks, the catch and the slip, the eyes arriving, the bud's dead
        // stop, the tilt, and any other big jump of a stalk's tip. One budget, so it never chatters.
        const sound = !woke && !staticPose && s.settle < 1 && s.dt > 0 && t > heard.t;
        if (sound && heard.t > -1e8) {
          const crossed = (x, at = heard.t, now = t) => at < x && now >= x;
          const cue = (name, o, minor = false, must = false) => {
            // (one sound covers a cluster: the same cue again within a few frames is the same event; and
            // the scrape, sounded for as long as a part drags, is not counted against the rest)
            if (!must && heard.last[name] !== undefined && t - heard.last[name] < 4 / 60 && t >= heard.last[name]) return;
            heard.last[name] = t;
            if (name === 'scrape') { kit.cue(name, o); return; }
            while (heard.recent.length && heard.recent[0] < t - 1) heard.recent.shift();
            const n = heard.recent.length, big = must || name === 'thud' || name === 'snap' || name === 'creak';
            if (minor && (t - heard.minor < 9 / 60 || n >= 4)) return;
            if (!big && n >= 7) return;
            if (big && !must && n >= 8) return;
            if (minor) heard.minor = t;
            heard.recent.push(t);
            kit.cue(name, o);
          };
          if (crossed(2.1, clock(heard.t - LAG), clock(tb))) cue('thud', { p: bud, strength: 0.85, bulk: 1 }, false, true);
          if (crossed(TILT)) cue('snap', { p: stalks[0].pos, strength: 0.6, bulk: 0.5 }, false, true);
          // one cue for a volley of petals, at the first of them
          const burst = petals.filter((p, j) => opened[j] > 0 && heard.snap[j] === 0);
          if (burst.length && t - heard.petal > 6 / 60) { heard.petal = t; cue('snap', { p: burst[0].tip, strength: Math.min(0.5, 0.25 + 0.06 * burst.length), bulk: 0.15 }); }
          for (let i = 0; i < STALKS; i++) {
            const k = stalks[i];
            if (Math.abs(yks[i]) - Math.abs(heard.yk[i]) > 0.25) cue('snap', { p: k.pos, strength: 0.35, bulk: k.thick * 10 });
            if (helds[i] && !heard.held[i]) cue('creak', { p: k.pts[CP - 1], strength: 0.35, bulk: 0.3 });
            if (!helds[i] && heard.held[i]) cue('scrape', { p: k.pts[CP - 1], strength: 0.4, bulk: 0.3 });
            if (eyeR[i] > 0 && heard.R[i] === 0 && i > 0) cue('wet', { p: k.pos, strength: 0.2 + 0.02 * i, bulk: 0.05 }, true);
            const jump = k.pts[CP - 1].distanceTo(heard.tip[i]);
            // a tip thrown far in one frame (slipping off the boards, yanked) snaps; a smaller jump ticks
            if (jump > 0.09 && jump > 6 * (heard.usual[i] ?? jump)) cue('snap', { p: k.pts[CP - 1], strength: Math.min(0.5, 0.2 + jump), bulk: k.thick * 10 });
            else if (jump > Math.max(0.03, 5 * (heard.usual[i] ?? jump))) cue('tick', { p: k.pts[CP - 1], strength: Math.min(0.45, 0.1 + jump * 4), bulk: 0.1 }, true);
            heard.usual[i] = heard.usual[i] === undefined ? jump : heard.usual[i] + (jump - heard.usual[i]) * 0.08;
          }
        }
        if (!woke) {
          if (t < heard.t) { heard.minor = -1e9; heard.petal = -1e9; heard.last = {}; heard.usual.length = 0; heard.recent.length = 0; }   // replayed from the start
          heard.t = staticPose || s.settle >= 1 ? -1e9 : t;
          petals.forEach((p, j) => { heard.snap[j] = opened[j]; });
          for (let i = 0; i < STALKS; i++) { heard.yk[i] = yks[i]; heard.held[i] = helds[i]; heard.R[i] = eyeR[i]; heard.tip[i].copy(stalks[i].pts[CP - 1]); }
        }
        if (!woke) probe = { ct, out, budZ: bud.z, tilt, live, catchTip: stalks.find((k) => k.catches).pts[CP - 1].x,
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
