/* Day 18: the antlers. A blue mound heaves up out of the box onto the sill of the door, shoving off the
 * back wall, and a pair of pale antlers jerk out of it, forking and forking again, each fork a snap and
 * then a creep, a brow tine thrust forward on each. When a tip stops growing an eye opens on it. The eyes
 * look about on their own, in quick snaps; everything stops dead; then all of them turn on you at once,
 * the mound tosses, and they blink down the tree. After that they follow the pointer.
 * Motion: docs/MOTION.md. Smooth by default (the mound breathes, the antlers sway, tips first), a snap
 * at each fork, one dead stop before the stare.
 * Static form: the mound sunk low in the box, short forked antler stubs on it, a closed eye bud
 * on each stub. Woken by the pointer: the buds part a crack and look at it, the antlers lean to it. */

const RINGS = 20, RADIAL = 9;
// how much of each level is left in the stubs
const G_STATIC = [0.52, 0.38, 0, 0];

/* Five instanced meshes make every eye: sclera, iris cap, slit pupil, two lids. Each eye is
 * placed by a base frame (z out of the eye), a look rotation for the iris and pupil, and the two
 * lid angles (0 shut, about 1 wide open). */
function makeEyes(kit, n, { lid, iris, glow = 0.7, slit = 0.42 }) {
  const { THREE, PALETTE } = kit;
  const irisGeo = new THREE.SphereGeometry(1.012, 28, 4, 0, Math.PI * 2, 0, 0.6); irisGeo.rotateX(Math.PI / 2);
  const pupGeo = new THREE.SphereGeometry(1.03, 20, 3, 0, Math.PI * 2, 0, 0.36); pupGeo.rotateX(Math.PI / 2); pupGeo.scale(slit, 1, 1);
  const lidGeo = new THREE.SphereGeometry(1.08, 26, 9, 0, Math.PI * 2, 0, Math.PI / 2);
  const lidMat = kit.mat(lid, { rough: 0.7, side: 'double' });
  const parts = {
    sclera: kit.instanced(new THREE.SphereGeometry(1, 22, 16), kit.mat(PALETTE.bone, { rough: 0.32 }), n),
    iris: kit.instanced(irisGeo, kit.mat(iris, { rough: 0.4, emissive: glow }), n),
    pupil: kit.instanced(pupGeo, kit.mat(PALETTE.ink, { rough: 0.25 }), n),
    top: kit.instanced(lidGeo, lidMat, n),
    bot: kit.instanced(lidGeo, lidMat, n),
  };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ql = new THREE.Quaternion(), sc = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);
  return {
    meshes: Object.values(parts),
    /** pos, base quaternion, radius, look quaternion (eye-local), lid openness 0..1 */
    set(i, pos, qBase, r, qLook, open) {
      sc.setScalar(Math.max(r, 1e-5));
      m4.compose(pos, qBase, sc); parts.sclera.setMatrixAt(i, m4);
      q.copy(qBase).multiply(qLook);
      m4.compose(pos, q, sc); parts.iris.setMatrixAt(i, m4); parts.pupil.setMatrixAt(i, m4);
      const a = open * 1.0;
      q.copy(qBase).multiply(ql.setFromAxisAngle(X, -a)); m4.compose(pos, q, sc); parts.top.setMatrixAt(i, m4);
      q.copy(qBase).multiply(ql.setFromAxisAngle(X, Math.PI + a * 0.8)); m4.compose(pos, q, sc); parts.bot.setMatrixAt(i, m4);
    },
    commit() { for (const p of Object.values(parts)) p.instanceMatrix.needsUpdate = true; },
  };
}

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
  name: 'The antlers',
  presentFor: 4.6,
  replayFrom: 1.3,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, noise1, motion: M } = kit;
    const r = kit.rng(1818);
    const root = new THREE.Group();

    const antlerMat = kit.mat(PALETTE.bone, { rough: 0.62, print: 'rows', printScale: 34 });
    const moundMat = kit.mat(PALETTE.blue, { rough: 0.72, print: 'dots', printScale: 18 });

    // ---- timing, on one motion clock with one dead stop just before the stare
    const STOP = 2.72, HOLD = 0.32, fz = M.freeze([[STOP, HOLD, 0]]);
    const STARE = STOP + 0.04;                       // motion time: the first frame after the stop
    const RISE = 0.42, RISE0 = 0.3, GROW0 = 0.42, GROW_STEP = 0.42, SIDE_LAG = 0.21;   // the right antler forks between the left's forks

    // One antler, built for the left; the right is its mirror image. Each branch forks in two at
    // its end; the trunk also throws a brow tine forward.
    const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const LEN = [0.38, 0.3, 0.23, 0.17], SPREAD = [0.5, 0.46, 0.42];
    const proto = [];
    function fork(parent, level, forkU, dir, len, r0, t0, tine) {
      const perp = new THREE.Vector3().crossVectors(dir, Math.abs(dir.z) > 0.9 ? UP : Z).normalize();
      const b = { parent, level, forkU, dir: dir.clone(), perp, len, r0, r1: r0 * (tine ? 0.4 : 0.74), t0, dur: 0.42, curl: tine ? 0.9 : r.range(0.2, 0.5), ph: r.range(0, 6.28), tine, kids: [] };
      b.i = proto.length; proto.push(b);
      if (parent) parent.kids.push(b);
      if (tine || level === 3) return b;
      const plane = new THREE.Vector3().copy(perp).applyAxisAngle(dir, level === 1 ? 0.9 : r.range(-0.25, 0.25));
      for (const sgn of [-1, 1]) {
        const d = dir.clone().applyAxisAngle(plane, sgn * SPREAD[level] * r.range(0.85, 1.15));
        d.y += 0.12; d.normalize();
        fork(b, level + 1, 1, d, LEN[level + 1] * r.range(0.9, 1.1), b.r0 * 0.74 * 0.95, t0 + 0.5, false);
      }
      if (level === 0) fork(b, 1, 0.42, new THREE.Vector3(0.15, 0.55, 1).normalize(), 0.2, r0 * 0.7, t0 + 0.3, true);
      return b;
    }
    fork(null, 0, 0, new THREE.Vector3(-0.55, 1, 0.12).normalize(), LEN[0], 0.074, 0.06, false);
    const branches = [];
    for (const side of [-1, 1]) {
      for (const p of proto) {
        const b = { ...p, side, kids: [], dt: new THREE.Vector3(), lp: Array.from({ length: RINGS }, () => new THREE.Vector3()), g: 0 };
        b.dir = p.dir.clone(); b.perp = p.perp.clone();
        if (side > 0) { b.dir.x *= -1; b.perp.x *= -1; b.ph += 1.3; }
        // each level snaps out on its own beat, the right antler a little after the left
        b.t0 = GROW0 + (p.tine ? 0.6 : p.level) * GROW_STEP + (side > 0 ? SIDE_LAG : 0);
        b.i = branches.length;
        branches.push(b);
      }
    }
    const per = proto.length;
    for (const b of branches) {
      const p = proto[b.i % per];
      b.parent = p.parent ? branches[(b.side > 0 ? per : 0) + p.parent.i] : null;
      if (b.parent) b.parent.kids.push(b);
    }
    const antlers = makeStrands(kit, antlerMat, branches.length, RINGS, RADIAL);
    root.add(antlers);

    // the mound: a lumpy squashed sphere
    const mg = new THREE.SphereGeometry(1, 56, 36);
    { const P = mg.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i);
        const k = 1 + 0.09 * Math.sin(v.x * 3.3 + 1) * Math.sin(v.z * 2.9 + 2) + 0.05 * Math.sin(v.x * 5.1 - v.z * 4.3 + v.y * 2);
        P.setXYZ(i, v.x * k, (v.y < -0.3 ? -0.3 - (v.y + 0.3) * 0.15 : v.y) * k, v.z * k);
      }
      mg.computeVertexNormals(); }
    const mound = kit.mesh(mg, moundMat);
    const body = new THREE.Group();
    body.add(mound);
    root.add(body);

    // an eye on every tip
    const tips = branches.filter((b) => !b.kids.length);
    const eyes = makeEyes(kit, tips.length, { lid: kit.shade(PALETTE.bone, 0.18), iris: PALETTE.green, glow: 0.8, slit: 0.38 });
    root.add(...eyes.meshes);
    const camWorld = new THREE.Vector3(0, 0, 9);
    let camSeen = false;
    eyes.meshes[0].onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera && kit.isView(camera)) { camera.getWorldPosition(camWorld); camSeen = true; } };
    // at rest, one closed bud on each stub: the first tip under each first-level branch
    const budFor = new Set();
    for (const b of branches) if (b.level === 1 && !b.tine) { let c = b; while (c.kids.length) c = c.kids[0]; budFor.add(c); }
    const eyeData = tips.map((b, k) => ({
      b, bud: budFor.has(b), ph: r.range(0, 10), seed: r.range(0, 100), rate: r.range(1.8, 2.6), blink: r.range(0, 6.28),
      rEye: b.tine ? 0.064 : 0.052 + 0.008 * r(), order: k, depth: b.tine ? 1 : b.level,
    }));

    const posLive = new THREE.Vector3(), posStatic = new THREE.Vector3(0, -0.4, -0.66), pos = new THREE.Vector3();
    const qG = new THREE.Quaternion(), eu = new THREE.Euler(), Mx = new THREE.Matrix4(), sv = new THREE.Vector3();
    const start = new THREE.Vector3(), tan = new THREE.Vector3(), qB = new THREE.Quaternion(), qBi = new THREE.Quaternion(), qL = new THREE.Quaternion();
    const view = new THREE.Vector3(0.4, 0.2, 7), look = new THREE.Vector3(), wand = new THREE.Vector3(), tmp = new THREE.Vector3(), q2 = new THREE.Vector3();
    const baseL = new THREE.Vector3(-0.13, 0.13, 0.02), baseR = new THREE.Vector3(0.13, 0.13, 0.02);
    const WALL = new THREE.Vector3(0.02, -0.14, -kit.cavity.d + 0.05);

    // how far a branch has grown: a snap out (a quarter of its length in four frames), then an even creep
    const growth = (tz, t0) => 0.45 * M.ease.lunge((tz - t0) / 0.05) + 0.55 * M.ease.smooth((tz - t0 - 0.04) / 0.4);
    // the mound's jolt as each level snaps out
    const LEVEL_AT = [0, 1, 2, 3].flatMap((L) => [GROW0 + L * GROW_STEP, GROW0 + L * GROW_STEP + SIDE_LAG]);
    const joltAt = (tz) => LEVEL_AT.reduce((a, at) => a + 0.7 * Math.exp(-Math.pow((tz - at - 0.04) / 0.05, 2)), 0);
    const tipTangent = (b, out) => {
      let c = b;
      while (c) {
        const P = antlers.strands[c.i].pts;
        out.subVectors(P[RINGS - 1], P[RINGS - 3]);
        if (out.lengthSq() > 1e-10) return out.normalize();
        c = c.parent;
      }
      return out.set(0, 1, 0);
    };

    // the pointer while it performs: a held aim point, re-aimed in a three-frame cut once it has moved and
    // the hold is up (as day 1); before the stare it only pulls the eyes part of the way
    const aimA = new THREE.Vector3(), aimB = new THREE.Vector3(), aimTo = new THREE.Vector3(), aimNow = new THREE.Vector3();
    const pAim = { at: -1e9, hold: 0, t: -1e9, n: 0, w0: 0, w1: 0 };
    function pointerAim(s, t) {
      if (t < pAim.t) { pAim.at = -1e9; pAim.w0 = pAim.w1 = 0; }
      pAim.t = t;
      const p = s.pointerNow;
      if (p) aimTo.set(p.x, p.y, Math.max(p.z, 0) + 0.3); else aimTo.copy(aimB);
      const want = p ? 1 : 0;
      const kk = Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3);
      const far = (p ? aimTo.distanceTo(aimB) : 0) + Math.abs(want - pAim.w1);
      if (far > 0.05 && (t - pAim.at > pAim.hold || (!p && pAim.w1 > 0.5))) {
        aimA.lerpVectors(aimA, aimB, kk); pAim.w0 = lerp(pAim.w0, pAim.w1, kk);
        aimB.copy(aimTo); pAim.w1 = want; pAim.at = t; pAim.n++; pAim.hold = 0.28 + 0.3 * M.hash(pAim.n, 47);
      }
      const k2 = Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3);
      return { w: lerp(pAim.w0, pAim.w1, k2), p: aimNow.lerpVectors(aimA, aimB, k2) };
    }

    // woken: how far the buds part, where they look, and the lean of the whole rig towards the pointer
    const woke = { open: 0, yaw: 0, pitch: 0, rise: 0 };
    const held = { open: 0, yaw: 0, pitch: 0, rise: 0 };
    const aimF = kit.follow({ hold: 0.45, cut: 0.7, rate: 1 });

    // sound: once per change, on the frame it happens; at most seven a second
    const heard = { t: -1e9, k: 0, said: [] };
    const say = (name, o) => {
      const now = heard.now;
      while (heard.said.length && now - heard.said[0] > 1) heard.said.shift();
      if (heard.said.length >= 7) return;
      heard.said.push(now); kit.cue(name, o);
    };

    // ---- the lab's view of it: each antler root to tip, along the last fork, and the mound
    const pt = (p, rad) => [p.x, p.y, p.z, rad];
    const ring = (b, u) => { const j = Math.round(u * (RINGS - 1)); return pt(antlers.strands[b.i].pts[j], antlers.strands[b.i].rad[j]); };
    const chainOf = (b0, pick) => { const ch = [b0]; while (ch.at(-1).kids.filter((k) => !k.tine).length) ch.push(pick(ch.at(-1).kids.filter((k) => !k.tine))); return ch; };
    const roots = branches.filter((b) => !b.parent);
    const limbs = [];
    for (const rb of roots) { limbs.push(chainOf(rb, (ks) => ks[0])); limbs.push(chainOf(rb, (ks) => ks.at(-1))); }
    const tinesL = branches.filter((b) => b.tine);
    root.userData.parts = [
      { name: 'mound', objects: [mound], probe: () => [pt(body.position, 0.1 * body.scale.x)] },
      ...limbs.map((ch, i) => ({ name: `antler ${i < 2 ? 'left' : 'right'} ${i % 2 ? 'outer' : 'inner'}`, group: 'antlers', objects: i ? [] : [antlers, ...eyes.meshes],
        probe: () => [ring(ch[0], 0.5), ring(ch[0], 0.95), ring(ch[1], 0.9), ring(ch[2], 0.9), ring(ch[3], 0.95)] })),
      ...tinesL.map((b, i) => ({ name: `brow tine ${i ? 'right' : 'left'}`, group: 'antlers', objects: [], probe: () => [ring(b, 0.5), ring(b, 0.95)] })),
    ];

    function update(s) {
      const stat = s.phase === 'static';
      const t = stat ? 0 : s.t;
      const tz = stat ? 0 : fz(t);
      const fs = stat ? 0 : (s.fromStatic || 0);
      heard.now = t;
      const settle = stat ? 1 : Math.max(s.settle, fs);
      // a replay runs the settle backwards out of the clicked form, the woken offsets fading with it
      const W = stat ? woke : { open: held.open * fs, yaw: held.yaw * fs, pitch: held.pitch * fs, rise: held.rise * fs };
      if (stat) Object.assign(held, woke);
      const live = 1 - ease.inOutCubic(settle);

      // the mound heaves up out of the box onto the sill; each fork jolts it; it breathes
      const up = ease.outBack(clamp01((tz - RISE0) / RISE), 1.5);   // once the boards are stacked away
      const o = live * clamp01(up);
      const jolt = joltAt(tz) * live;
      const br = (M.heave(tz, 3, 1.9) - 0.5) * live, br2 = (M.heave(tz, 4, 2.6) - 0.5) * live;
      posLive.set(0.03 * br2, lerp(-0.4, -0.28, up) - jolt * 0.025 + 0.012 * br, lerp(-0.6, 0.42, up));
      pos.lerpVectors(posStatic, posLive, o);
      // before it rises it shoves about at the back of the box while the boards stack away
      const pre = live * (1 - clamp01(up));
      pos.x += pre * 0.05 * (M.heave(tz, 11, 0.5) - 0.5);
      pos.y += pre * (0.04 * M.ease.creep(tz / RISE0) + 0.02 * (M.heave(tz, 12, 0.37) - 0.5));
      pos.z += pre * 0.08 * M.ease.creep(tz / RISE0);
      pos.y += 0.02 * W.rise;
      const toss = M.ease.lunge((tz - STARE) / 0.06) - 0.6 * M.ease.smooth((tz - STARE - 0.1) / 0.6);
      eu.set(lerp(0.0, 0.55 - 0.2 * toss * live + jolt * 0.06 + br * 0.06, o) - 0.25 * W.pitch,
        lerp(0.25, -0.1 + br2 * 0.16 + 0.12 * toss, o) + 0.35 * W.yaw, lerp(0.1, br * 0.1, o), 'YXZ');
      qG.setFromEuler(eu);
      const S = lerp(0.5, 1.38, o);
      Mx.compose(pos, qG, sv.set(S, S, S));
      body.position.copy(pos); body.quaternion.copy(qG);
      body.scale.set(S * 0.3 * (1 + 0.04 * br), S * lerp(0.1, 0.2, o) * (1 - 0.05 * br), S * 0.28);

      // ---- the antlers: each level snaps out and creeps on, the stubs left when it settles; they sway,
      // the tips ahead of the thick end
      for (const b of branches) {
        const L = b.tine ? 2 : b.level;
        const lk = smooth(L * 0.2, L * 0.2 + 0.4, live);
        const g0 = b.tine ? 0 : G_STATIC[b.level];
        const g = Math.max(lerp(g0, g0 + (1 - g0) * growth(tz, b.t0), lk), 1e-4);
        b.g = g;
        if (b.parent) {
          const f = Math.min(b.forkU / b.parent.g, 1) * (RINGS - 1);
          const i0 = Math.floor(f), i1 = Math.min(i0 + 1, RINGS - 1);
          start.lerpVectors(b.parent.lp[i0], b.parent.lp[i1], f - i0);
        } else start.copy(b.side < 0 ? baseL : baseR);
        const tb = tz - 0.1 * (3 - L);
        const sw = (0.03 + 0.09 * L) * live;
        b.dt.copy(b.dir);
        b.dt.x += (M.heave(tb, 40 + b.i, 1.4 + 0.1 * (b.i % 5)) - 0.5) * sw * 2;
        b.dt.z += (M.heave(tb, 80 + b.i, 1.7 + 0.1 * (b.i % 3)) - 0.5) * sw * 2;
        b.dt.normalize();
        const st = antlers.strands[b.i];
        for (let i = 0; i < RINGS; i++) {
          const u = i / (RINGS - 1), f = u * g, sl = f * b.len;
          const p = b.lp[i].copy(start).addScaledVector(b.dt, sl).addScaledVector(UP, b.curl * sl * sl)
            .addScaledVector(b.perp, 0.05 * b.len * Math.sin(f * 5 + b.ph) * f);
          st.pts[i].copy(p).applyMatrix4(Mx);
          let rHere = lerp(b.r0, b.r1, Math.min(f, 1));
          if (!b.parent) rHere *= 1 + 0.45 * Math.exp(-Math.pow((f - 0.07) / 0.035, 2)) * (1 + 0.3 * Math.sin(i * 2.7));
          const round = Math.sqrt(clamp01(((1 - u) * g * b.len) / (1.0 * rHere)));
          st.rad[i] = rHere * round * S;
          if (!stat) kit.keepOut(st.pts[i], Math.max(st.rad[i], i === RINGS - 1 && !b.kids.length ? (b.tine ? 0.07 : 0.062) * S : 0.006), 0.5 * live);
        }
      }
      antlers.update();

      root.updateWorldMatrix(true, false);
      if (camSeen) root.worldToLocal(view.copy(camWorld)); else view.set(0.4, 0.2, 7);
      const aim = stat ? { w: 0, p: view } : pointerAim(s, tz);
      // ---- eyes: open when their tip is done, look about in snaps, then all stare at once and blink in a wave
      const stare = M.snap(tz, STARE, 0.05, 2) * live;
      for (let k = 0; k < eyeData.length; k++) {
        const e = eyeData[k], b = e.b;
        const P = antlers.strands[b.i].pts;
        tipTangent(b, tan);
        qB.setFromUnitVectors(Z, tan);
        const tOpen = b.t0 + 0.42;
        const grown = smooth(b.t0 + 0.15, b.t0 + 0.45, tz) * live;
        let open = M.ease.smooth((tz - tOpen) / 0.12);
        open *= 1 - Math.pow(Math.max(0, Math.sin(tz * e.rate + e.blink)), 60) * (1 - stare);
        open *= 1 - Math.exp(-Math.pow((tz - STARE - 0.22 - e.depth * 0.06 - e.order * 0.008) / 0.05, 2));
        open = Math.max(open * live, W.open * (e.bud ? 1 : 0));
        // look: snaps between random targets (and part way to the pointer), then you, or the pointer
        const fq = tz * 2.4 + e.ph, step = Math.floor(fq), k2 = ease.outCubic(clamp01((fq - step) / 0.2));
        const ax = lerp(noise1(step * 1.3 + e.seed), noise1((step + 1) * 1.3 + e.seed), k2);
        const ay = lerp(noise1(step * 1.7 + e.seed + 40), noise1((step + 1) * 1.7 + e.seed + 40), k2);
        wand.set(ax * 0.9, ay * 0.9, 1).normalize();
        qBi.copy(qB).invert();
        look.subVectors(view, P[RINGS - 1]).normalize();
        if (aim.w > 0) look.lerp(q2.subVectors(aim.p, P[RINGS - 1]).normalize(), aim.w).normalize();
        look.applyQuaternion(qBi);
        if (look.z < 0.2) { look.z = 0.2; look.normalize(); }
        tmp.copy(wand).lerp(look, Math.max(stare, 0.45 * aim.w * live)).normalize();
        if (W.open > 0) { q2.set(Math.sin(W.yaw), Math.sin(W.pitch), 1).normalize().applyQuaternion(qBi); if (q2.z < 0.2) { q2.z = 0.2; q2.normalize(); } tmp.lerp(q2, 1 - live).normalize(); }
        qL.setFromUnitVectors(Z, tmp);
        const restR = e.bud ? e.rEye * 0.9 : 0;
        const rr = lerp(restR, e.rEye, e.bud ? Math.max(grown, 0) : grown) * S;
        eyes.set(k, P[RINGS - 1], qB, rr, qL, open * 1.05);
      }
      eyes.commit();

      // ---- contact and sound, only while it performs
      const perform = !stat && settle < 1 && s.dt > 0 && fs === 0;
      if (t < heard.t) { heard.said.length = 0; }
      if (perform) {
        const crossed = (x) => heard.t < x && tz >= x;
        // the heave shoves off the back wall (the picture on its nail swings)
        if (kit.interior && tz > RISE0 && tz < RISE0 + 0.2) kit.interior.touch(WALL, 0.8, 0.05);
        if (crossed(RISE0 + 0.03)) say('wet', { p: body.position, strength: 0.6, bulk: 0.9, id: 1 });
        if (crossed(RISE0 + RISE * 0.8)) say('thud', { p: body.position, strength: 0.7, bulk: 0.9, id: 2 });
        // one snap per fork level and side, on the frame it jumps out (the twigs a tick)
        for (const b of branches) if (!b.tine && (b.level === 0 || b === b.parent.kids[0]) && crossed(b.t0))
          say(b.level === 3 ? 'tick' : 'snap', { p: antlers.strands[b.i].pts[RINGS - 1], strength: 0.75 - 0.15 * b.level, bulk: 0.4 - 0.1 * b.level, id: 3 + (b.side > 0 ? 1 : 0) });
        if (crossed(LEVEL_AT[7] + 0.42)) say('wet', { p: body.position, strength: 0.35, bulk: 0.2, id: 5 });
        if (crossed(STARE)) say('snap', { p: body.position, strength: 1, bulk: 0.5, id: 6 });
        if (crossed(STARE + 0.03)) say('wet', { p: body.position, strength: 0.7, bulk: 0.6, id: 7 });
        if (crossed(STARE + 0.24)) say('tick', { p: body.position, strength: 0.4, bulk: 0.1, id: 8 });
      }
      if (!stat && s.dt > 0 && settle > 0 && settle < 1 && fs === 0) {
        if (heard.k === 0) say('creak', { p: body.position, strength: 0.4, bulk: 0.6, id: 9 });
        if (heard.k < 0.75 && settle >= 0.75) say('thud', { p: body.position, strength: 0.4, bulk: 0.9, id: 10 });
      }
      if (!stat) { heard.t = tz; heard.k = settle; }
    }

    return {
      root,
      update,
      // the static form, woken: the buds part a crack and look at the pointer; the rig leans to it
      look(s) {
        const p = s.pointer;
        const yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(p.x - posStatic.x, p.z - posStatic.z)));
        const pitch = Math.max(-0.4, Math.min(0.4, Math.atan2(p.y - posStatic.y, Math.max(0.3, p.z - posStatic.z))));
        const a = aimF.update(yaw, pitch, s);
        woke.open = 0.45 * (s.wake ?? 1); woke.yaw = a.yaw; woke.pitch = a.pitch; woke.rise = s.wake ?? 1;
        try { update({ phase: 'static', settle: 1, t: 0, dt: s.dt, cavity: s.cavity }); } finally { woke.open = woke.yaw = woke.pitch = woke.rise = 0; }
      },
    };
  },
};
