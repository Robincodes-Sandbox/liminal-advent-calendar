/* Day 15: the nest. A small net hangs low at the back of the attic, a clutch of amber eggs inside it,
 * tied by a rope to an iron ring in the floor. It crawls forward on its rope, breaks into speed with
 * the rope snapping taut, and its mouth stops dead in the doorway while its back end is still coming;
 * the rest of it slams in behind, and everything holds. It opens in three held cuts like a pot being turned out.
 * Guy lines shoot from its rim, one pinned to the face, one round the edge, and one from its collar hooks
 * the folded boards and keeps tugging them. The eggs have been facing away the whole time. All but one
 * turn round at once to look at you, through horizontal slits, and follow the pointer, each egg on its
 * own beat; the last turns a beat later. Settling,
 * the lines let go, the net closes in steps and is drawn back on its rope into the dark.
 * Beats (seconds): 0.3 the crawl starts; 1.69 the dash, the rope snapping taut; 2.05 the mouth stops dead,
 * the back end slams in; 2.4-3.0 the three cuts of the opening, creeping between; 2.72, 2.88, 3.06 the
 * guy lines; 3.34 the eggs turn, 3.92 the last one. A replay starts from the clicked form and eases out of it.
 * Motion: docs/MOTION.md. The body is smooth and its back end late (motion.mass); each thread's outer
 * length twitches on its own grid along its own shell, so the two families of threads, blue one way and
 * bone the other on separate shells, cross without ever touching. The eggs sit inside the inner shell.
 * Static form: the small net low at the back, eggs looking out, one still turned away.
 * Woken by the pointer: the eggs follow it a little. */

const NA = 5, NB = 5, RINGS = 90, RADIAL = 6, K = 9;
const T_A = 0.012, T_B = 0.0105, T_HOOP = 0.016, T_TETHER = 0.013, T_GUY = 0.0065;
const GAP = (T_A + T_B) * 1.75;          // shell B sits this far outside shell A
const AL_MIN = 0.44, TWIST = 1.25 * Math.PI, LAG = 0.08;
const EGGS = 7, LATE = 4, GUYS = 3, EGG_LEVEL = 1;
const R_STATIC = 0.24, AL_STATIC = 2.45, R_OPEN = 0.6, AL_OPEN = 1.8;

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
  name: 'The nest',
  presentFor: 4.6,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, motion: M } = kit;
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2;

    const blue = makeStrands(kit, kit.mat(PALETTE.blue, { rough: 0.62 }), NA, RINGS, RADIAL);
    const bone = makeStrands(kit, kit.mat(PALETTE.bone, { rough: 0.7 }), NB, RINGS, RADIAL);
    const frame = makeStrands(kit, kit.mat(PALETTE.slate, { rough: 0.55 }), 3, 64, 7);   // hoop, collar, rope
    const guys = makeStrands(kit, kit.mat(kit.tint(PALETTE.bone, 0.15), { rough: 0.8, transient: true }), GUYS, 18, 4);
    const eggGeo = new THREE.SphereGeometry(1, 22, 16); eggGeo.scale(0.8, 1.05, 0.8);
    const eggs = kit.instanced(eggGeo, kit.mat(PALETTE.amber, { rough: 0.42, emissive: 0.4 }), EGGS);
    const slits = kit.instanced(new THREE.SphereGeometry(1, 14, 8), kit.mat(PALETTE.ink, { rough: 0.3 }), EGGS);
    const tackGeo = new THREE.CylinderGeometry(1, 1, 1, 10); tackGeo.rotateX(Math.PI / 2);
    const tacks = kit.instanced(tackGeo, kit.mat(PALETTE.slate, { rough: 0.5, transient: true }), 2);
    root.add(blue, bone, frame, guys, eggs, slits, tacks);
    const [hoop, collar, rope] = frame.strands;

    // the threads: two families winding opposite ways, each on its own shell, each thread on its own grid
    const threads = [];
    for (let f = 0; f < 2; f++) for (let i = 0; i < 5; i++) {
      const n = f * 5 + i;
      threads.push({ st: (f ? bone : blue).strands[i], f, b0: (i / 5) * Math.PI * 2 + f * Math.PI / 5, dir: f ? -1 : 1, T: f ? T_B : T_A,
        n: f ? 2 : 3, ph: Math.floor(M.hash(n, 17) * (f ? 2 : 3)), seed: 100 + n * 7 });
    }
    // the clutch, in the net's frame (units of its radius): one in the middle, six round it
    const EGG = [new THREE.Vector3(0, 0, -0.52)];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26; EGG.push(new THREE.Vector3(Math.cos(a) * 0.34, Math.sin(a) * 0.34, -0.4)); }
    const S_EGG = 0.14;
    const AWAY = EGG.map((p, i) => new THREE.Vector3(p.x * 2.2 + 0.35 * (M.hash(i, 3) - 0.5), p.y * 2.2 - 0.25, -1).normalize());

    // Everything runs on one clock with one dead stop in it, on arrival (motion time; real time is 0.28 s on after it)
    const STOP = 2.05, HOLD = 0.34, fz = M.freeze([[STOP, HOLD, 0]]);
    const DASH = 1.69;                                  // where the crawl breaks into speed and the rope goes taut
    const OPEN0 = 2.07, OPEN1 = 2.67;                   // three held cuts, at 2.27, 2.47, 2.67
    const GUY_AT = [2.72, 2.88, 3.06];
    const TURN = 3.34, TURN_LATE = 3.92;
    // guy lines: two from the rim to the face (top, right), one from the collar to the boards
    const FACE = [[0.12, h2 + 0.2], [w2 + 0.22, -0.08]];
    const GUY_AZ = [Math.PI / 2, 0];
    const PULL = [new THREE.Vector3(0.1, 0.7, -0.5), new THREE.Vector3(0.7, -0.1, -0.5), new THREE.Vector3(-0.8, 0.1, -0.6)].map((x) => x.normalize());

    // the path: low at the back, where the static form rests, out to the doorway
    const C_STATIC = new THREE.Vector3(0.06, -0.17, -0.8);
    const cxT = M.track([[0, C_STATIC.x], [0.3, C_STATIC.x, 'cut'], [STOP, 0.0, 'jhk']]);
    const cyT = M.track([[0, C_STATIC.y], [0.3, C_STATIC.y, 'cut'], [STOP, 0.03, 'jhk']]);
    const czT = M.track([[0, C_STATIC.z], [0.3, C_STATIC.z, 'cut'], [STOP, 0.5, 'jhk']]);
    const aimT = M.track([[0, 0], [0.3, 0, 'cut'], [STOP, 1, 'jhk']]);
    const openT = (tm) => { const x = clamp01((tm - OPEN0) / (OPEN1 - OPEN0)); return 0.7 * M.steps(x, 3) + 0.3 * x; };   // cuts, still creeping between

    const UP = new THREE.Vector3(0, 1, 0), ORIGIN = new THREE.Vector3(), Zf = new THREE.Vector3(0, 0, 1);
    const m4 = new THREE.Matrix4();
    const lookQ = (dir, out) => out.setFromRotationMatrix(m4.lookAt(dir, ORIGIN, UP));
    const Q_LIVE = lookQ(new THREE.Vector3(0.03, 0.06, 1).normalize(), new THREE.Quaternion());
    const Q_STATIC = lookQ(new THREE.Vector3(0, 0.5, 0.87).normalize(), new THREE.Quaternion());
    const LOOK_STATIC = new THREE.Vector3(0, 0.25, 1).normalize();
    const RING_AT = new THREE.Vector3(-0.225, -0.49, -1.066), JARS_AT = new THREE.Vector3(-0.24, 0.28, -1.2);

    const v = new THREE.Vector3(), w = new THREE.Vector3(), sc = new THREE.Vector3(), axisW = new THREE.Vector3();
    const qs = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qe = new THREE.Quaternion();
    const ringP = new THREE.Vector3(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3();
    const H = new THREE.Vector3(), A = new THREE.Vector3(), eul = new THREE.Euler(), sA = new THREE.Vector3(), sB = new THREE.Vector3(), nrm = new THREE.Vector3();
    const camWorld = new THREE.Vector3(), camLocal = new THREE.Vector3();
    let camSeen = false;
    eggs.onBeforeRender = (r, s, camera) => { if (camera.isPerspectiveCamera && kit.isView(camera)) { camera.getWorldPosition(camWorld); camSeen = true; } };
    const eggAt = Array.from({ length: EGGS }, () => ({ p: new THREE.Vector3(), s: 0, q: new THREE.Quaternion() }));
    const slitAt = Array.from({ length: EGGS }, () => new THREE.Vector3());

    // The body at K points along it, collar (0) to rim (K-1): each on its own late time, so the rim leads
    // and the back end follows (motion.mass). All smooth; the stepping is in the threads, on top.
    const lv = Array.from({ length: K }, () => ({ c: new THREE.Vector3(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(), R: R_STATIC, al: AL_STATIC }));
    const EL = { c: new THREE.Vector3(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(), R: R_STATIC, al: AL_STATIC };
    let release = 0, close = 0, away = 0, hk = 0, shapeT = 0;
    function bodyAt(tm, L, loose = false) {
      v.set(cxT(tm), cyT(tm), czT(tm));
      for (let i = 0; i < GUYS; i++) {
        const ext = M.snap(tm, GUY_AT[i], 0.1, 3) * (1 - release);
        if (ext >= 1) v.addScaledVector(PULL[i], 0.012 * Math.abs(M.yank(tm, 40 + i, { every: 0.85, chance: 0.6, hit: 0.05, hold: 0.22, back: 0.55, from: GUY_AT[i] + 0.25 })) * (1 - release));
      }
      v.x += 0.04 * (M.heave(tm, 11, 2.1) - 0.5) * hk;
      v.y += 0.05 * (M.heave(tm, 12, 2.6) - 0.5) * hk;
      v.z += 0.03 * (M.heave(tm, 13, 1.7) - 0.5) * hk;
      L.c.lerpVectors(v, C_STATIC, away);
      // (the shape is one for the whole net, on the rim's time, so the shell never kinks between body points)
      const openK = (loose ? M.ease.smooth(clamp01((tm - OPEN0) / (OPEN1 - OPEN0 + 0.15))) : openT(shapeT)) * (1 - close);
      L.R = lerp(R_STATIC, R_OPEN, openK) * (1 + 0.03 * (M.heave(loose ? tm : shapeT, 7, 2.3) - 0.5) * hk);
      L.al = lerp(AL_STATIC, AL_OPEN, openK);
      kit.keepOut(L.c, L.R + GAP + T_B + 0.006);
      L.q.slerpQuaternions(Q_STATIC, Q_LIVE, aimT(tm) * (1 - away));
      L.q.multiply(qs.setFromEuler(eul.set(0.07 * (M.heave(tm, 14, 2.4) - 0.5) * hk, 0.09 * (M.heave(tm, 15, 3.0) - 0.5) * hk, 0)));
      L.qi.copy(L.q).invert();
    }
    const onShell = (L, al, az, rad, out) => {
      const sa = Math.sin(al);
      return out.set(sa * Math.cos(az) * rad, sa * Math.sin(az) * rad, -Math.cos(al) * rad).applyQuaternion(L.q).add(L.c);
    };
    // a point of the net at u along it (0 collar, 1 rim): the two body points either side, mixed
    function netPt(u, dal, az, dr, out) {
      const f = u * (K - 1), i0 = Math.min(K - 2, Math.floor(f)), fr = f - i0, L0 = lv[i0], L1 = lv[i0 + 1];
      onShell(L0, lerp(AL_MIN, L0.al, u) + dal, az, L0.R + dr, sA);
      onShell(L1, lerp(AL_MIN, L1.al, u) + dal, az, L1.R + dr, sB);
      return out.lerpVectors(sA, sB, fr);
    }
    // keep a line's point out of the net's shells (lines that pass close to it go round it)
    function offNet(p, r) {
      for (const L of [lv[0], lv[K >> 1], lv[K - 1]]) {
        v.copy(p).sub(L.c);
        const d = v.length(), out = L.R + GAP + T_B + r + 0.004;
        if (d >= out || d < 1e-6) continue;
        v.applyQuaternion(L.qi);
        const al = Math.acos(Math.max(-1, Math.min(1, -v.z / d)));
        if (al < AL_MIN - 0.1 || al > L.al + 0.3) continue;
        p.sub(L.c).multiplyScalar(out / d).add(L.c);
      }
      return p;
    }

    // sound: a cue the frame a pose changes, never in the static pose or a wake
    let prevZ = -1, prevT = -1, prevK = -1, now = 0, lastName = '', lastAt = -1, lastTick = -1;
    const prevY = new Float32Array(GUYS), prevExt = new Float32Array(GUYS);
    let prevOpen = 0;
    function say(name, o) {
      if (name !== 'scrape' && name === lastName && now === lastAt) return;
      if (name === 'tick') { if (now - lastTick < 0.09 && now >= lastTick) return; lastTick = now; }
      lastName = name; lastAt = now;
      kit.cue(name, o);
    }

    let woke = null, heldWoke = null;
    // where each egg looks while it plays: the pointer (or the viewer when it is off the door), each egg
    // re-aiming on its own beat so the clutch never moves as one
    const aimAt = Array.from({ length: EGGS }, () => ({ at: -1e9, p: new THREE.Vector3() }));
    const eggAim = (s, i, tm, from) => {
      const a = aimAt[i];
      if (tm < a.at) a.at = -1e9;
      if (tm - a.at > 0.2 + 0.18 * M.hash(i, Math.floor(tm * 5))) {
        a.at = tm;
        const P = s.pointerNow;
        if (P) a.p.set(P.x * 1.8, P.y * 1.8, Math.max(1.8, from.z + 1.8)); else a.p.copy(camLocal);
      }
      return a.p;
    };
    const aimF = kit.follow({ hold: 0.5, cut: 0.7, rate: 0.9 });
    const g = new THREE.Vector3();

    const pt = (p, r) => [p.x, p.y, p.z, r];
    const along = (st, k) => { const j = Math.round((k / 5) * (RINGS - 1)); return pt(st.pts[j], st.rad[j]); };
    root.userData.parts = [
      { name: 'blue thread', group: 'net', objects: [blue], probe: () => [0, 1, 2, 3, 4, 5].map((k) => along(blue.strands[0], k)) },
      { name: 'bone thread', group: 'net', objects: [bone], probe: () => [0, 1, 2, 3, 4, 5].map((k) => along(bone.strands[2], k)) },
      { name: 'hoop', group: 'net', objects: [frame], probe: () => [pt(hoop.pts[16], T_HOOP)] },
      { name: 'rope', group: 'net', objects: [], probe: () => [14, 26, 38].map((j) => pt(rope.pts[j], rope.rad[j])) },
      ...guys.strands.map((st, i) => ({ name: `guy line ${i + 1}`, group: 'net', objects: i ? [] : [guys, tacks], probe: () => [pt(st.pts[6], st.rad[6]), pt(st.pts[12], st.rad[12])] })),
      { name: 'middle egg', group: 'eggs', objects: [eggs, slits], probe: () => [pt(slitAt[0], eggAt[0].s * 0.2)] },
      { name: 'ring eggs', group: 'eggs', objects: [], probe: () => [1, 3, 5].map((i) => pt(slitAt[i], eggAt[i].s * 0.2)) },
      { name: 'late egg', group: 'eggs', objects: [], probe: () => [pt(slitAt[LATE], eggAt[LATE].s * 0.2)] },
    ];

    function update(s) {
      const staticPose = s.phase === 'static';
      const t = staticPose ? 0 : s.t;
      const k = staticPose ? 1 : s.settle;
      const fs = staticPose ? 0 : (s.fromStatic || 0);   // a replay: 1 is the form that was clicked
      if (staticPose && !woke) heldWoke = null;
      const wk = woke || (fs > 0 ? heldWoke : null);
      const perform = !staticPose && !woke;
      const cue = perform && k < 1 ? say : null;
      const tz = fz(t);
      now = t;
      if (t < prevT) { prevZ = -1; prevT = -1; prevK = -1; prevOpen = 0; prevExt.fill(0); }
      const crossed = (at) => prevZ >= 0 && prevZ < at && tz >= at;
      const crossedK = (at) => prevK >= 0 && prevK < at && k >= at;
      const room = perform && kit.interior ? kit.interior : null;
      const ringProp = kit.interior?.prop?.('ring') ?? null, jarsProp = kit.interior?.prop?.('jars') ?? null;

      // the settle: the lines let go, the net closes in cuts, then it is drawn back on its rope in held steps
      release = Math.max(fs, M.snap(k, 0.02, 0.06, 2));
      { const x = clamp01(k / 0.38); close = Math.max(fs, 0.65 * M.steps(x, 6) + 0.35 * x); }
      { const x = clamp01((k - 0.32) / 0.68); away = Math.max(fs, 0.65 * M.steps(x, 10) + 0.35 * x); }   // hauled in held pulls, never quite still
      hk = (1 - k) * (1 - fs);

      // ---- the body, collar to rim, each point on its own late time
      // (late in real time, then frozen: the rim stops dead and the back end slams in behind it, five frames on;
      // the thinner it is, the more of its time is on the grid)
      shapeT = staticPose ? 0 : tz;
      for (let i = 0; i < K; i++) {
        const ms = M.mass(1 - i / (K - 1), { lag: LAG }), ts = staticPose ? 0 : fz(t - ms.lag);
        bodyAt(ts, lv[i]);
      }
      // the eggs ride the body loose and smooth, off its grid: they lurch on their own, not with the threads
      // (in the dash they are jostled out of step with the rim, on the off frames of its grid)
      { const ms = M.mass(1 - EGG_LEVEL / (K - 1), { lag: LAG }), te = staticPose ? 0 : fz(t - ms.lag);
        bodyAt(te > DASH - 0.1 && te < STOP ? lerp(te, Math.min(STOP, M.onGrid(te, 3, 1) + 2 / 60), 0.6) : te, EL, true); }
      const RIM = lv[K - 1], BACK = lv[0];
      axisW.copy(Zf).applyQuaternion(BACK.q);

      // ---- threads: laid on their shells; the outer length twitches along the shell on the thread's own grid
      for (const th of threads) {
        const gt = M.onGrid(tz, th.n, th.ph);
        const gAz = M.glance(gt, th.seed, { every: 0.23, jitter: 0.8, hit: 1 / 60 }), gAl = M.glance(gt, th.seed + 1, { every: 0.31, jitter: 0.8, hit: 1 / 60 });
        const bA = M.boil(tz, th.seed + 2, th.n, th.ph), bB = M.boil(tz, th.seed + 3, th.n, th.ph);
        const rad = th.f ? GAP : 0;
        for (let j = 0; j < RINGS; j++) {
          const u = j / (RINGS - 1), out = clamp01((u - 0.25) / 0.75), tw = out * out * hk;   // the thick root takes none
          const daz = tw * (0.025 * gAz + 0.003 * bA), dal = Math.sin(Math.PI * u) * out * hk * (0.018 * gAl + 0.0025 * bB);
          netPt(u, dal, th.b0 + th.dir * TWIST * u + daz, rad, th.st.pts[j]);
          kit.keepOut(th.st.pts[j], th.T);
          th.st.rad[j] = th.T * (1 - 0.4 * u) * Math.min(1, 0.3 + u * 12, 0.25 + (1 - u) * 14);
        }
      }
      blue.update(); bone.update();

      // ---- hoop round the rim, collar round the base
      const dH = (T_HOOP + T_A + 0.008) / RIM.R, dC = (T_HOOP + T_A + 0.008) / BACK.R;
      for (let j = 0; j < 64; j++) {
        const az = (j / 63) * Math.PI * 2;
        kit.keepOut(onShell(RIM, RIM.al + dH, az, RIM.R + GAP / 2, hoop.pts[j]), T_HOOP); hoop.rad[j] = T_HOOP;
        kit.keepOut(onShell(BACK, AL_MIN - dC, az, BACK.R + GAP / 2, collar.pts[j]), T_HOOP); collar.rad[j] = T_HOOP * 0.85;
      }

      // ---- the rope: from the bottom of the collar, back, and down to the ring in the floor
      ringP.copy(ringProp ? ringProp.p : RING_AT);
      kit.keepOut(ringP, T_TETHER + 0.004);
      onShell(BACK, AL_MIN - dC, -Math.PI / 2, BACK.R + GAP / 2, P0);
      P1.copy(P0).addScaledVector(axisW, -0.2);
      const dist = P1.distanceTo(ringP), taut = clamp01((dist - 0.6) / 0.6) * hk;
      P2.copy(P1).lerp(ringP, 0.5); P2.y -= 0.18 * clamp01(1 - dist / 1.4);
      for (let j = 0; j < 64; j++) {
        const u = j / 63, a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, cc = 3 * (1 - u) * u * u, d = u ** 3;
        const p = rope.pts[j].set(0, 0, 0).addScaledVector(P0, a).addScaledVector(P1, b).addScaledVector(P2, cc).addScaledVector(ringP, d);
        if (j > 0) offNet(p, T_TETHER);
        kit.keepOut(p, T_TETHER + 0.004);
        rope.rad[j] = T_TETHER * Math.min(1, 0.6 + (1 - u) * 20);
      }
      frame.update();

      // ---- guy lines: fired from the rim in three held cuts, pinned to the face; the last hooks the boards
      for (let i = 0; i < GUYS; i++) {
        const st = guys.strands[i];
        const ext = M.snap(tz, GUY_AT[i], 0.1, 3) * (1 - release);
        const yk = ext >= 1 ? M.yank(tz, 40 + i, { every: 0.85, chance: 0.6, hit: 0.05, hold: 0.22, back: 0.55, from: GUY_AT[i] + 0.25 }) : 0;
        if (i < 2) {
          onShell(RIM, RIM.al + dH, GUY_AZ[i], RIM.R + GAP / 2, H);
          A.set(FACE[i][0], FACE[i][1], 0); kit.keepOut(A, T_GUY);
        } else {
          onShell(BACK, AL_MIN - dC, Math.PI, BACK.R + GAP / 2, H);
          const f = kit.fold;
          if (f) A.set(f.x1 - 0.004, 0.16, Math.max(f.z0 + 0.03, Math.min(f.z1 - 0.004, H.z)));
          else A.set(-w2 + 0.1, 0.16, -0.15);
          const press = perform && ext >= 1 ? (0.32 + 0.35 * Math.abs(yk)) * (1 - release) : 0;
          kit.keepOut(A, T_GUY, press);
        }
        // the line hums on its own grid, sideways at its middle
        nrm.copy(A).sub(H).cross(Zf); if (nrm.lengthSq() < 1e-8) nrm.set(0, 1, 0); nrm.normalize();
        const hum = 0.012 * hk * M.glance(M.onGrid(tz, 2, i), 70 + i, { every: 0.21, jitter: 0.8, hit: 1 / 60 });
        for (let j = 0; j < 18; j++) {
          const u = (ext * j) / 17;
          const p = st.pts[j].lerpVectors(H, A, u).addScaledVector(nrm, hum * Math.sin(Math.PI * j / 17) * ext);
          if (j > 0) offNet(p, T_GUY);
          kit.keepOut(p, T_GUY);
          st.rad[j] = ext > 0 ? T_GUY * (1.5 - 0.6 * j / 17) : 0;
        }
        if (i < 2) {
          const on = ext >= 1 ? 1 : 0;
          tacks.setMatrixAt(i, m4.compose(v.set(A.x, A.y, 0.0045), qa.identity(), sc.set(0.013 * on, 0.013 * on, 0.008 * on)));
        }
        if (cue && crossed(GUY_AT[i])) cue('tick', { p: H, strength: 0.25, bulk: 0.15 });
        if (cue && ext >= 1 && prevExt[i] < 1) cue('snap', { p: A, strength: 0.4, bulk: 0.15 });   // pinned
        if (perform) prevExt[i] = ext;
        if (cue && Math.abs(yk) > Math.abs(prevY[i]) + 0.25) {
          cue('tick', { p: H, strength: 0.22, bulk: 0.3 });
          if (room) room.touch(ringP, 0.35 * Math.abs(yk), 0.03);
        }
        prevY[i] = yk;
      }
      guys.update(); tacks.instanceMatrix.needsUpdate = true;

      // ---- eggs: facing away into the net; all but one turn round at once to look out, the last later
      if (camSeen) { camLocal.copy(camWorld); root.updateWorldMatrix(true, false); root.worldToLocal(camLocal); }
      else camLocal.set(0.4, 0.5, 7);
      for (let i = 0; i < EGGS; i++) {
        const E = eggAt[i];
        E.p.copy(EGG[i]).multiplyScalar(EL.R).applyQuaternion(EL.q).add(EL.c);
        E.s = S_EGG * EL.R;
        kit.keepOut(E.p, E.s * 1.1);
        lookQ(w.copy(AWAY[i]).applyQuaternion(EL.q), qa);
        const turn = M.snap(tz, i === LATE ? TURN_LATE : TURN, 0.1, 3);
        w.copy(perform ? eggAim(s, i, tz, E.p) : camLocal).sub(E.p).normalize();
        w.x += 0.03 * M.fixate(tz, 60 + i * 2) * hk; w.y += 0.03 * M.fixate(tz, 61 + i * 2) * hk;
        lookQ(w, qb);
        qe.slerpQuaternions(qa, qb, turn);
        if (i === LATE) qb.copy(qa);
        else {
          w.copy(LOOK_STATIC);
          if (wk) w.applyEuler(eul.set(-wk.pitch, wk.yaw, 0));
          lookQ(w, qb);
        }
        E.q.slerpQuaternions(qe, qb, away);
        eggs.setMatrixAt(i, m4.compose(E.p, E.q, sc.setScalar(E.s)));
        slitAt[i].set(0, 0, 0.76 * E.s).applyQuaternion(E.q).add(E.p);
        slits.setMatrixAt(i, m4.compose(slitAt[i], E.q, sc.set(0.38 * E.s, 0.075 * E.s, 0.1 * E.s)));
      }
      eggs.instanceMatrix.needsUpdate = true; slits.instanceMatrix.needsUpdate = true;

      // ---- contact: the rope hauls on its ring while it is taut; the jars on the back wall rattle as the eggs turn
      if (room) {
        if (taut > 0.25) room.touch(ringP, 0.5 + 0.4 * taut, 0.03);
        if (tz >= TURN && tz < TURN + 0.15) room.touch(jarsProp ? jarsProp.p : JARS_AT, 0.6, 0);
        if (tz >= TURN_LATE && tz < TURN_LATE + 0.1) room.touch(jarsProp ? jarsProp.p : JARS_AT, 0.3, 0);
      }
      // ---- sound
      if (cue) {
        if ((tz > 1.3 && tz < STOP) || (k > 0.32 && k < 0.97)) cue('scrape', { p: rope.pts[48], strength: tz < STOP ? 0.15 + 0.35 * clamp01((tz - 1.3) / 0.75) : 0.18, bulk: 0.35 });
        if (crossed(DASH)) cue('snap', { p: rope.pts[40], strength: 0.45, bulk: 0.3 });
        if (crossed(STOP)) cue('thud', { p: RIM.c, strength: 0.8, bulk: 0.85 });
        if (prevT >= 0 && prevT < STOP + LAG && t >= STOP + LAG) cue('thud', { p: BACK.c, strength: 0.45, bulk: 0.7 });
        const op = M.steps(clamp01((shapeT - OPEN0) / (OPEN1 - OPEN0)), 3);   // a cue on each cut
        if (op > prevOpen) cue(op < 0.5 ? 'creak' : 'tick', { p: hoop.pts[16], strength: 0.3, bulk: 0.45 });
        prevOpen = op;
        if (crossed(TURN)) cue('wet', { p: EL.c, strength: 0.55, bulk: 0.25 });
        if (crossed(TURN_LATE)) cue('wet', { p: eggAt[LATE].p, strength: 0.3, bulk: 0.06 });
        if (crossedK(0.02)) cue('snap', { p: RIM.c, strength: 0.4, bulk: 0.2 });
        if (crossedK(0.05)) cue('creak', { p: RIM.c, strength: 0.3, bulk: 0.55 });
      }
      if (perform) { prevZ = tz; prevT = t; prevK = k; }
    }

    // Own parts: thread against thread, eggs against everything, rope and lines against the net.
    root.userData.selfCheck = () => {
      let pen = -1, info = '';
      const f3 = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
      const hit = (a, ra, b, rb, what) => { const d = ra + rb - a.distanceTo(b); if (d > pen) { pen = d; info = `${what} (${f3(a)}) (${f3(b)})`; } };
      const A_ = threads.filter((x) => x.f === 0), B_ = threads.filter((x) => x.f === 1);
      for (const a of A_) for (const b of B_) for (let i = 0; i < RINGS; i += 2) {
        if (!a.st.rad[i]) continue;
        for (let j = 0; j < RINGS; j += 2) if (b.st.rad[j]) hit(a.st.pts[i], a.st.rad[i], b.st.pts[j], b.st.rad[j], 'blue x bone');
      }
      const lists = [...threads.map((x) => [x.st, 'thread']), [hoop, 'hoop'], [collar, 'collar'], [rope, 'rope'], ...guys.strands.map((x) => [x, 'guy'])];
      for (let i = 0; i < EGGS; i++) {
        const E = eggAt[i];
        for (let j = i + 1; j < EGGS; j++) hit(E.p, E.s * 1.1, eggAt[j].p, eggAt[j].s * 1.1, 'egg x egg');
        for (const [st, nm] of lists) for (let j = 0; j < st.pts.length; j++) if (st.rad[j]) hit(E.p, E.s * 1.1, st.pts[j], st.rad[j], 'egg x ' + nm);
      }
      for (const [st, nm] of [[rope, 'rope'], ...guys.strands.map((x) => [x, 'guy'])]) for (let j = 3; j < st.pts.length; j++) {
        if (!st.rad[j]) continue;
        for (const th of threads) for (let i = 0; i < RINGS; i += 2) if (th.st.rad[i]) hit(st.pts[j], st.rad[j], th.st.pts[i], th.st.rad[i], nm + ' x thread');
      }
      return { pen, info };
    };

    return {
      root,
      update,
      // the static form, re-posed with the pointer's pull: the eggs follow it a little, the turned one never
      look(s) {
        g.copy(s.pointer).sub(C_STATIC).normalize();
        const a = aimF.update(Math.max(-0.5, Math.min(0.5, Math.atan2(g.x, g.z))), Math.max(-0.35, Math.min(0.35, Math.asin(Math.max(-1, Math.min(1, g.y))))), s);
        woke = { yaw: a.yaw, pitch: a.pitch }; heldWoke = woke;
        try { update({ phase: 'static', settle: 1, t: 0, dt: s.dt, cavity: s.cavity }); } finally { woke = null; }
      },
    };
  },
};
