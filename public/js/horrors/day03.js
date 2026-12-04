/* Day 3: the bouquet. A red bud pushes out of the door on a thick stem and peels open; from its
 * heart nine green stalks bloom outwards, each carrying a closed eye. The eyes open together, all
 * turn to look at you, and keep looking, blinking out of step. Then the stalks pull back in, the
 * petals close and the bud sinks into the box.
 * Static form: a closed bud on a short stem with one half-lidded eye peering out of its tip. */

const STALKS = 9;
const OUTER = 6, INNER = 5;
const CP = 7;              // control points per stalk

export default {
  name: 'The bouquet',
  presentFor: 4.4,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const r = kit.rng(303);
    const root = new THREE.Group();
    const back = -cavity.d;

    // ---- Materials: red petals, green stalks and lids, bone eyes with amber irises.
    const petalOut = kit.mat(PALETTE.red, { rough: 0.7, print: 'rows', printScale: 18, side: 'double' });
    const petalIn = kit.mat(kit.blend(PALETTE.red, PALETTE.bone, 0.38), { rough: 0.72, print: 'rows', printScale: 18, side: 'double' });
    const stalkMat = kit.mat(PALETTE.green, { rough: 0.6, print: 'dots', printScale: 26 });
    const stemMat = kit.mat(PALETTE.greenDark, { rough: 0.66, print: 'rows', printScale: 30 });
    const lidMat = kit.mat(kit.shade(PALETTE.green, 0.08), { rough: 0.55, side: 'double' });
    const scleraMat = kit.mat(PALETTE.bone, { rough: 0.32 });
    const irisMat = kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.8 });
    const pupilMat = kit.mat(PALETTE.ink, { rough: 0.25 });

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
    const outerLen = 0.46, innerLen = 0.36;
    const outer = kit.instanced(petalGeometry(outerLen, 0.15, 0.9, 0.22), petalOut, OUTER);
    const inner = kit.instanced(petalGeometry(innerLen, 0.12, 1.1, 0.12), petalIn, INNER);
    outer.frustumCulled = inner.frustumCulled = false;
    root.add(outer, inner);
    const petals = [
      ...Array.from({ length: OUTER }, (_, i) => ({ mesh: outer, k: i, a: (i / OUTER) * Math.PI * 2 + 0.2, ring: 0.075, closed: -0.27, open: r.range(1.5, 1.64), delay: r.range(0.08, 0.2), wob: r.range(0, 6) })),
      ...Array.from({ length: INNER }, (_, i) => ({ mesh: inner, k: i, a: ((i + 0.5) / INNER) * Math.PI * 2 + 0.2, ring: 0.05, closed: -0.32, open: r.range(1.05, 1.25), delay: r.range(0.22, 0.34), wob: r.range(0, 6) })),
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
      const a = (i / STALKS) * Math.PI * 2 + r.range(-0.25, 0.25);
      const thick = r.range(0.018, 0.024);
      const m = outward(kit.tube(stalkMat, { segments: 36, radial: 9, radius: (s) => thick * (1 - 0.45 * s) + 0.004 }));
      root.add(m);
      stalks.push({
        m, a, thick,
        len: i === 0 ? 1.05 : r.range(0.85, 1.45),
        spread: i === 0 ? 0.32 : r.range(0.55, 1.15),
        delay: 0.3 + r.range(0, 0.25),
        sway: r.range(1.6, 2.6), phase: r.range(0, 6.28),
        R: i === 0 ? 0.1 : r.range(0.078, 0.108),
        openAt: 1.25 + r.range(0, 0.12),
        blinkP: r.range(1.1, 2.3), blinkPh: r.range(0, 1),
        pts: Array.from({ length: CP }, () => new THREE.Vector3()),
        pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1),
      });
    }

    // ---- Eyes, all instanced: sclera, iris cap, pupil cap, two lids each.
    const sclera = kit.instanced(new THREE.SphereGeometry(1, 28, 20), scleraMat, STALKS);
    const capGeo = (k, z) => { const g = new THREE.SphereGeometry(1.004 + z, 24, 6, 0, Math.PI * 2, 0, k); g.rotateX(Math.PI / 2); return g; };
    const iris = kit.instanced(capGeo(0.52, 0.002), irisMat, STALKS);
    const pupil = kit.instanced(capGeo(0.24, 0.006), pupilMat, STALKS);
    const lids = kit.instanced(new THREE.SphereGeometry(1.1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), lidMat, STALKS * 2);
    for (const x of [sclera, iris, pupil, lids]) { x.frustumCulled = false; root.add(x); }

    // Where the camera is, in root space, caught as the eyes are drawn (never in the static pose).
    const camWorld = new THREE.Vector3(0, 0, 10), camLocal = new THREE.Vector3();
    sclera.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) camera.getWorldPosition(camWorld); };

    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qg = null;
    const v = new THREE.Vector3(), d = new THREE.Vector3(), sc = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
    const X = new THREE.Vector3(1, 0, 0), bud = new THREE.Vector3(), rad = new THREE.Vector3(), tang = new THREE.Vector3();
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
    function eyeMatrices(i, pos, gaze, R, open) {
      m4.lookAt(gaze, O, UP); q.setFromRotationMatrix(m4);
      sc.setScalar(R);
      m4.compose(pos, q, sc); sclera.setMatrixAt(i, m4); iris.setMatrixAt(i, m4); pupil.setMatrixAt(i, m4);
      q2.setFromAxisAngle(X, -open * 0.82); q2.premultiply(q);
      m4.compose(pos, q2, sc); lids.setMatrixAt(i * 2, m4);
      q2.setFromAxisAngle(X, Math.PI + open * 0.82); q2.premultiply(q);
      m4.compose(pos, q2, sc); lids.setMatrixAt(i * 2 + 1, m4);
    }

    return {
      root,
      update(s) {
        const live = 1 - ease.inOutCubic(s.settle);
        const t = s.phase === 'static' ? 0 : s.t;

        // The bud pushes out of the door, then sinks back in.
        const push = ease.outBack(clamp01(t / 0.6), 1.3);
        bud.set(0, lerp(-0.06, 0.02, live), lerp(-0.82, lerp(-0.7, 0.24, push), live));
        bud.x += Math.sin(t * 1.9) * 0.02 * live; bud.y += Math.cos(t * 1.4) * 0.015 * live;
        stemPts[0].set(0, -0.12, back + 0.02);
        stemPts[1].set(0.03, -0.14, lerp(back + 0.18, back + 0.3, live));
        stemPts[2].set(-0.02, lerp(-0.1, -0.12, live), lerp(back + 0.32, -0.45, live));
        stemPts[3].set(bud.x * 0.6, bud.y - 0.03, bud.z - 0.14);
        stemPts[4].copy(bud).z += 0.02;
        stem.setPoints(stemPts);

        // Petals peel open from the outside in, breathing a little while open.
        for (const p of petals) {
          const o = ease.outCubic(clamp01((t - p.delay) / 0.7));
          const th = lerp(p.closed, p.open + Math.sin(t * 2.3 + p.wob) * 0.06, o * live);
          placePetal(p, th);
        }
        outer.instanceMatrix.needsUpdate = true; inner.instanceMatrix.needsUpdate = true;

        camLocal.copy(camWorld); root.worldToLocal(camLocal);

        for (let i = 0; i < STALKS; i++) {
          const k = stalks[i];
          const bloom = ease.outBack(clamp01((t - k.delay) / 0.95), 1.2);
          // the static stalk: the first one a short stub to the bud tip, the rest folded inside
          const sLen = i === 0 ? 0.37 : 0.1;
          const len = lerp(sLen, k.len * Math.max(0.05, bloom), live);
          const spread = lerp(i === 0 ? 0.0 : 0.25, k.spread * bloom, live);
          rad.set(Math.cos(k.a), Math.sin(k.a), 0);
          tang.set(-Math.sin(k.a), Math.cos(k.a), 0);
          k.pts[0].copy(bud).addScaledVector(rad, i === 0 ? 0 : 0.02);
          const step = len / (CP - 1);
          for (let c = 1; c < CP; c++) {
            const f = c / (CP - 1);
            const ang = spread * (0.35 + f * 0.9);
            d.copy(Z).multiplyScalar(Math.cos(ang)).addScaledVector(rad, Math.sin(ang));
            const sw = Math.sin(t * k.sway - c * 0.7 + k.phase) * 0.22 * f * live;
            d.addScaledVector(tang, sw);
            d.y -= 0.12 * f * f * live;
            d.normalize();
            k.pts[c].copy(k.pts[c - 1]).addScaledVector(d, step);
          }
          k.m.setPoints(k.pts);
          const fr = k.m.frameAt(1);
          k.dir.copy(fr.t);

          // eye: rides the tip, closed until it opens with the rest, then looks at the camera
          const grow = smooth(0.15, 0.7, bloom);
          const R = i === 0 ? lerp(k.R * 0.78, k.R * grow, live) : k.R * grow * live;
          k.pos.copy(fr.p).addScaledVector(fr.t, R * 0.82);
          const wake = ease.outBack(clamp01((t - k.openAt) / 0.3), 2.2);
          const bf = (t / k.blinkP + k.blinkPh) % 1;
          const blink = t > k.openAt + 0.5 ? 1 - smooth(0, 0.06, bf) * (1 - smooth(0.06, 0.13, bf)) : 1;
          const open = i === 0 ? lerp(0.45, 1.22 * wake * blink, live) : 1.22 * wake * blink;
          g.copy(camLocal).sub(k.pos).normalize();
          const look = smooth(0, 1, (t - k.openAt) / 0.35) * live;
          // turn a long way on the stalk (about 110 degrees), never right round through it
          const cos = g.dot(k.dir);
          if (cos < -0.34) { g.addScaledVector(k.dir, -0.34 - cos).normalize(); }
          g.x += Math.sin(t * 7.3 + k.phase) * 0.03 * look; g.y += Math.sin(t * 5.1 + k.phase * 2) * 0.03 * look;
          g.lerp(k.dir, 1 - look).normalize();
          if (R < 1e-4) { sclera.setMatrixAt(i, ZM); iris.setMatrixAt(i, ZM); pupil.setMatrixAt(i, ZM); lids.setMatrixAt(i * 2, ZM); lids.setMatrixAt(i * 2 + 1, ZM); }
          else eyeMatrices(i, k.pos, g.normalize(), R, open);
        }
        for (const x of [sclera, iris, pupil, lids]) x.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
