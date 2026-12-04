/* Day 16: the coral. A red coral grows out of the door branch by branch, each branch shooting
 * out and overshooting a little before it settles, forking again and again until the tree fills
 * the space in front of the box. A few runners spill over the sill and creep across the front of
 * the calendar. Every tip carries a polyp, a crown of pale petals round an amber mouth; the
 * crowns snap shut and reopen in waves that run up the tree. On settling the branches draw back
 * tip first. Static form: a short stump of coral on the floor of the box, a few stubs on it. */

const RINGS = 22, RADIAL = 9;
const MAX_LEVEL = 3;
const CRAWL = 5, CRAWL_RINGS = 46, CRAWL_RADIAL = 6;
const PETALS = 10;
// how much of each level is left in the stump
const G_STATIC = [0.62, 0.42, 0, 0];

/* Many tubes in one geometry, so one draw call. Write each strand's points (`pts`, Vector3s)
 * and radii (`rad`), then call update(): positions and normals are rebuilt in place, with
 * rotation-minimising frames (the double reflection method) so nothing twists. */
function makeStrands(kit, material, count, rings, radial) {
  const { THREE } = kit;
  const cols = radial + 1, per = rings * cols, total = count * per;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uvs = new Float32Array(total * 2);
  const index = new (total > 65535 ? Uint32Array : Uint16Array)(count * (rings - 1) * radial * 6);
  let ii = 0;
  for (let s = 0; s < count; s++) for (let i = 0; i < rings; i++) for (let j = 0; j < cols; j++) {
    const v = s * per + i * cols + j;
    uvs[v * 2] = i / (rings - 1); uvs[v * 2 + 1] = j / radial;
    if (i < rings - 1 && j < radial) { const b = v + cols; index[ii++] = v; index[ii++] = v + 1; index[ii++] = b; index[ii++] = b; index[ii++] = v + 1; index[ii++] = b + 1; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = kit.mesh(g, material);
  mesh.frustumCulled = false;
  const strands = Array.from({ length: count }, () => ({ pts: Array.from({ length: rings }, () => new THREE.Vector3()), rad: new Float32Array(rings) }));
  const ca = new Float32Array(cols), sa = new Float32Array(cols);
  for (let j = 0; j < cols; j++) { ca[j] = Math.cos((j / radial) * Math.PI * 2); sa[j] = Math.sin((j / radial) * Math.PI * 2); }
  const T = new Float32Array(rings * 3), N = new Float32Array(rings * 3);
  mesh.strands = strands;
  mesh.update = () => {
    for (let s = 0; s < count; s++) {
      const P = strands[s].pts, R = strands[s].rad;
      for (let i = 0; i < rings; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(rings - 1, i + 1)];
        let tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z;
        const l = Math.hypot(tx, ty, tz);
        if (l < 1e-9) { if (i > 0) { tx = T[i * 3 - 3]; ty = T[i * 3 - 2]; tz = T[i * 3 - 1]; } else { tx = 0; ty = 1; tz = 0; } } else { tx /= l; ty /= l; tz /= l; }
        T[i * 3] = tx; T[i * 3 + 1] = ty; T[i * 3 + 2] = tz;
      }
      // first normal: anything perpendicular to the first tangent
      {
        let rx = 0, ry = 0, rz = 1;
        if (Math.abs(T[2]) > 0.9) { rx = 1; rz = 0; }
        let nx = T[1] * rz - T[2] * ry, ny = T[2] * rx - T[0] * rz, nz = T[0] * ry - T[1] * rx;
        const l = Math.hypot(nx, ny, nz); N[0] = nx / l; N[1] = ny / l; N[2] = nz / l;
      }
      for (let i = 1; i < rings; i++) {
        const k = i * 3, p = k - 3;
        const v1x = P[i].x - P[i - 1].x, v1y = P[i].y - P[i - 1].y, v1z = P[i].z - P[i - 1].z;
        const c1 = v1x * v1x + v1y * v1y + v1z * v1z;
        let nx = N[p], ny = N[p + 1], nz = N[p + 2];
        if (c1 > 1e-14) {
          const dn = (2 / c1) * (v1x * nx + v1y * ny + v1z * nz);
          nx -= dn * v1x; ny -= dn * v1y; nz -= dn * v1z;
          const dt = (2 / c1) * (v1x * T[p] + v1y * T[p + 1] + v1z * T[p + 2]);
          const v2x = T[k] - (T[p] - dt * v1x), v2y = T[k + 1] - (T[p + 1] - dt * v1y), v2z = T[k + 2] - (T[p + 2] - dt * v1z);
          const c2 = v2x * v2x + v2y * v2y + v2z * v2z;
          if (c2 > 1e-14) { const d2 = (2 / c2) * (v2x * nx + v2y * ny + v2z * nz); nx -= d2 * v2x; ny -= d2 * v2y; nz -= d2 * v2z; }
        }
        // keep it exactly perpendicular
        const d = nx * T[k] + ny * T[k + 1] + nz * T[k + 2];
        nx -= d * T[k]; ny -= d * T[k + 1]; nz -= d * T[k + 2];
        const l = Math.hypot(nx, ny, nz) || 1;
        N[k] = nx / l; N[k + 1] = ny / l; N[k + 2] = nz / l;
      }
      for (let i = 0; i < rings; i++) {
        const k = i * 3;
        const tx = T[k], ty = T[k + 1], tz = T[k + 2], nx = N[k], ny = N[k + 1], nz = N[k + 2];
        const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
        const px = P[i].x, py = P[i].y, pz = P[i].z, r = R[i];
        let o = (s * per + i * cols) * 3;
        for (let j = 0; j < cols; j++, o += 3) {
          const ox = nx * ca[j] + bx * sa[j], oy = ny * ca[j] + by * sa[j], oz = nz * ca[j] + bz * sa[j];
          pos[o] = px + ox * r; pos[o + 1] = py + oy * r; pos[o + 2] = pz + oz * r;
          nor[o] = ox; nor[o + 1] = oy; nor[o + 2] = oz;
        }
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  };
  return mesh;
}

export default {
  name: 'The coral',
  presentFor: 4.5,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const r = kit.rng(1616);
    const root = new THREE.Group();

    const coralMat = kit.mat(PALETTE.red, { rough: 0.58, print: 'dots', printScale: 26 });
    const runnerMat = kit.mat(PALETTE.redDark, { rough: 0.6, print: 'dots', printScale: 26, transient: true });
    const petalMat = kit.mat(PALETTE.bone, { rough: 0.55, side: 'double' });
    const mouthMat = kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.85 });

    // The tree, in its own space with the trunk up +y. Parents come before their children.
    const UP = new THREE.Vector3(0, 1, 0);
    const branches = [];
    const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
    function grow(parent, level, forkU, dir, len, r0, t0) {
      const perp = tmpA.set(1, 0, 0);
      if (Math.abs(dir.x) > 0.9) perp.set(0, 0, 1);
      perp.crossVectors(dir, perp).normalize();
      const b = {
        parent, level, forkU, len, r0, r1: r0 * (level === MAX_LEVEL ? 0.62 : 0.74),
        dir: dir.clone(), perp: perp.clone(), dt: new THREE.Vector3(),
        ph: r.range(0, 6.28), curl: r.range(0.18, 0.42), t0, dur: r.range(0.42, 0.55),
        kids: [], lp: Array.from({ length: RINGS }, () => new THREE.Vector3()), g: 0,
      };
      b.i = branches.length; branches.push(b);
      if (parent) parent.kids.push(b);
      if (level === MAX_LEVEL) return b;
      const n = level === 0 ? 3 : (r() < 0.3 ? 3 : 2);
      const az0 = r.range(0, Math.PI * 2);
      for (let k = 0; k < n; k++) {
        const fu = level === 0 ? [0.5, 0.78, 1][k] : (k === n - 1 ? 1 : r.range(0.6, 0.9));
        const az = az0 + (k / n) * Math.PI * 2 + r.range(-0.4, 0.4);
        const spread = level === 0 && k === n - 1 ? r.range(0.25, 0.4) : r.range(0.5, 0.8);
        // a direction off the parent: tilt away from it by `spread`, round it by `az`
        const side = tmpB.copy(b.perp).applyAxisAngle(b.dir, az);
        const d = new THREE.Vector3().copy(b.dir).multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.sin(spread));
        d.x *= 1.25; d.normalize();
        grow(b, level + 1, fu, d, len * r.range(0.62, 0.78), b.r0 * lerp(1, 0.74, fu) * 0.85, t0 + b.dur * fu * 0.8);
      }
      return b;
    }
    grow(null, 0, 0, new THREE.Vector3(0, 1, 0), 0.62, 0.115, 0.02);
    const coral = makeStrands(kit, coralMat, branches.length, RINGS, RADIAL);
    root.add(coral);

    // Runners: from inside the box, over the lip, across the face of the calendar.
    const rimAt = [
      [-0.22, -0.5, 0, -1], [0.18, -0.5, 0, -1], [0.5, -0.18, 1, 0], [0.5, 0.22, 1, 0], [0.08, 0.5, 0, 1],
    ];
    const runners = rimAt.slice(0, CRAWL).map(([x, y, nx, ny], i) => ({
      e: new THREE.Vector3(x * cavity.w, y * cavity.h, 0), n: new THREE.Vector2(nx, ny),
      inside: 0.38, face: r.range(0.32, 0.55), bend: r.range(-1.3, 1.3), amp: r.range(0.025, 0.045),
      freq: r.range(11, 16), ph: r.range(0, 6.28), t0: 0.55 + i * 0.13, dur: r.range(1.0, 1.3), rad: r.range(0.026, 0.032),
    }));
    const runnerMesh = makeStrands(kit, runnerMat, CRAWL, CRAWL_RINGS, CRAWL_RADIAL);
    root.add(runnerMesh);

    // Polyps: one on every branch with no children, and one at the end of every runner.
    const polyps = [];
    for (const b of branches) if (!b.kids.length) polyps.push({ b, size: 0.075 + b.r1 * 1.1, ph: b.level * 0.8 + r.range(0, 0.6) });
    for (const c of runners) polyps.push({ c, size: 0.045, ph: 3.2 + r.range(0, 0.6) });
    const petalGeo = new THREE.SphereGeometry(1, 10, 8);
    petalGeo.scale(0.27, 0.5, 0.08); petalGeo.translate(0, 0.5, 0);
    const petals = kit.instanced(petalGeo, petalMat, polyps.length * PETALS);
    const mouths = kit.instanced(new THREE.SphereGeometry(1, 14, 10), mouthMat, polyps.length);
    root.add(petals, mouths);
    const qAz = Array.from({ length: PETALS }, (_, k) => new THREE.Quaternion().setFromAxisAngle(UP, (k / PETALS) * Math.PI * 2));

    const baseLive = new THREE.Vector3(0.04, -0.4, -0.38), baseStatic = new THREE.Vector3(0.04, -0.47, -0.72);
    const base = new THREE.Vector3(), M = new THREE.Matrix4(), qG = new THREE.Quaternion(), eu = new THREE.Euler();
    const sv = new THREE.Vector3(), start = new THREE.Vector3(), tan = new THREE.Vector3(), tip = new THREE.Vector3();
    const qT = new THREE.Quaternion(), qP = new THREE.Quaternion(), qA = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    const Z = new THREE.Vector3(0, 0, 1);

    return {
      root,
      update(s) {
        const live = 1 - ease.inOutCubic(s.settle);
        const t = s.phase === 'static' ? 0 : s.t;

        // the whole tree: leaning out of the door at the viewer while alive, upright in the box at rest
        base.lerpVectors(baseStatic, baseLive, live);
        eu.set(lerp(0.06, 1.05 + Math.sin(t * 0.8) * 0.05, live), lerp(0.15, -0.12 + Math.sin(t * 0.6) * 0.06, live), 0, 'YXZ');
        qG.setFromEuler(eu);
        const S = lerp(0.46, 1.47, live);
        M.compose(base, qG, sv.set(S, S, S));

        for (const b of branches) {
          const L = b.level;
          // high branches draw back first as it settles
          const lk = smooth(L * 0.2, L * 0.2 + 0.4, live);
          const gl = t <= b.t0 ? 0 : ease.outBack(clamp01((t - b.t0) / b.dur), 1.7);
          const g = Math.max(lerp(G_STATIC[L], gl, lk), 1e-4);
          b.g = g;
          if (b.parent) {
            // the fork point on the parent as it is now, so nothing floats past a short parent
            const f = Math.min(b.forkU / b.parent.g, 1) * (RINGS - 1);
            const i0 = Math.floor(f), i1 = Math.min(i0 + 1, RINGS - 1);
            start.lerpVectors(b.parent.lp[i0], b.parent.lp[i1], f - i0);
          } else start.set(0, 0, 0);
          // a slow sway, more at the higher branches
          const sw = 0.09 * L * live;
          b.dt.copy(b.dir);
          b.dt.x += Math.sin(t * 1.35 + b.ph) * sw; b.dt.z += Math.cos(t * 1.05 + b.ph) * sw;
          b.dt.normalize();
          const st = coral.strands[b.i];
          for (let i = 0; i < RINGS; i++) {
            const u = i / (RINGS - 1), f = u * g, sl = f * b.len;
            const p = b.lp[i].copy(start).addScaledVector(b.dt, sl).addScaledVector(UP, b.curl * sl * sl)
              .addScaledVector(b.perp, 0.04 * b.len * Math.sin(f * 7 + b.ph) * f);
            st.pts[i].copy(p).applyMatrix4(M);
            const rHere = lerp(b.r0, b.r1, Math.min(f, 1)) * (1 + 0.13 * Math.sin(sl * 46 + b.ph));
            const flare = L === 0 ? 1 + 0.7 * (1 - smooth(0, 0.18, f)) : 1;
            const round = Math.sqrt(clamp01(((1 - u) * g * b.len) / (1.1 * rHere)));
            st.rad[i] = rHere * flare * round * S;
          }
        }
        coral.update();

        // runners: hug the floor or wall inside, round the lip, then wander across the front
        const rk = smooth(0.45, 1, live);
        for (let k = 0; k < CRAWL; k++) {
          const c = runners[k], st = runnerMesh.strands[k];
          const g = rk * (t <= c.t0 ? 0 : ease.outCubic(clamp01((t - c.t0) / c.dur)));
          const total = (c.inside + c.face) * Math.max(g, 1e-4);
          for (let i = 0; i < CRAWL_RINGS; i++) {
            const u = i / (CRAWL_RINGS - 1);
            const d = u * total - c.inside;
            const rr = c.rad;
            // a soft corner: inside the box the runner lies along the wall, outside on the face
            const sp = 0.03 * Math.log1p(Math.exp(d / 0.03)), sm = 0.03 * Math.log1p(Math.exp(-d / 0.03));
            const along = -rr + sp, z = rr + 0.012 - sm;
            const fd = Math.max(d, 0);
            const ang = c.bend * fd * 0.6;
            const ca = Math.cos(ang), sa = Math.sin(ang);
            const dx = c.n.x * ca - c.n.y * sa, dy = c.n.x * sa + c.n.y * ca;
            const wig = c.amp * Math.sin(fd * c.freq - t * 1.8 + c.ph) * smooth(0, 0.08, fd);
            st.pts[i].set(c.e.x + dx * along - dy * wig, c.e.y + dy * along + dx * wig, z);
            const round = Math.sqrt(clamp01(((1 - u) * total) / (1.2 * rr)));
            st.rad[i] = rr * (1 + 0.22 * Math.sin(u * total * 60 + c.ph)) * round * smooth(0, 0.02, total);
          }
        }
        runnerMesh.update();
        runnerMesh.visible = live > 0.001;

        // polyps: crowns open once their branch has grown, then snap shut in waves up the tree
        let pi = 0;
        for (let k = 0; k < polyps.length; k++) {
          const po = polyps[k];
          let P, tOpen;
          if (po.b) { P = coral.strands[po.b.i].pts; tOpen = po.b.t0 + po.b.dur * 0.85; }
          else { const c = po.c; P = runnerMesh.strands[runners.indexOf(c)].pts; tOpen = c.t0 + c.dur * 0.9; }
          const n = P.length;
          tip.copy(P[n - 1]);
          tan.subVectors(P[n - 1], P[n - 3]);
          if (tan.lengthSq() < 1e-12) tan.copy(Z); else tan.normalize();
          qT.setFromUnitVectors(UP, tan);
          const open = smooth(tOpen, tOpen + 0.35, t);
          const snap = Math.pow(Math.max(0, Math.sin(t * 2.7 - po.ph * 1.6)), 12) * smooth(tOpen + 0.5, tOpen + 0.8, t);
          const show = smooth(0, 0.12, live) * smooth(tOpen - 0.25, tOpen + 0.1, t);
          const sz = po.size * (po.b ? S : 1) * show;
          const ang = lerp(0.08, 1.25, open * (1 - 0.88 * snap));
          qA.setFromAxisAngle(Z, ang);
          for (let j = 0; j < PETALS; j++, pi++) {
            qP.copy(qT).multiply(qAz[j]).multiply(qA);
            const pl = sz * lerp(0.45, 1, open) * (1 + 0.08 * Math.sin(t * 9 + j + po.ph));
            m4.compose(tip, qP, sv.set(pl, pl, pl));
            petals.setMatrixAt(pi, m4);
          }
          const ms = sz * 0.3 * (1 + 0.5 * snap) * lerp(0.6, 1, open);
          m4.compose(tip, qT, sv.set(ms, ms, ms));
          mouths.setMatrixAt(k, m4);
        }
        petals.instanceMatrix.needsUpdate = true; mouths.instanceMatrix.needsUpdate = true;
        petals.visible = mouths.visible = live > 0.001;
      },
    };
  },
};
