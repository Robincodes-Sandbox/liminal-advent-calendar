/* Day 16: the coral. A stump of red coral on the dry tiled floor. It grows, branch by branch, at an even,
 * dead speed, the way a thing grows in a film with frames missing; then the whole tree leans out of the
 * doorway at you, faster and faster, and stops dead with its tips past the face of the calendar; its
 * heavy base lands a beat after. It is covered in polyps, pale tubes with dark mouths, far too many of
 * them. They open in a wave up the tree, and then all of them, but one, turn at once to face you. The
 * last turns later. Runners shoot along the floor: one hooks the folded boards and tugs at them, one
 * climbs the dry pipe in the corner and grips it. Settling, the runners let go, the mouths shut, and the
 * tree draws back into its stump in held steps, tips first.
 * Motion: docs/MOTION.md. Every point of the tree is timed by its thickness (motion.mass): the trunk is
 * smooth and late, the thin tips lead on their own grids and twitch. One dead stop, at the end of the lean.
 * Static form: a short stump with three stubs, its polyps shut but one, which watches.
 * Woken by the pointer: that one follows it a little. */

const RINGS = 20, RADIAL = 8, MAX_LEVEL = 3;
const G_STATIC = [0.7, 0.35, 0, 0];             // how much of each level is left in the stump
const LAG = 0.15, R_TRUNK = 0.07;
const RUN_RINGS = 24, T_RUN = 0.011;
const P_LEN = 0.042, P_RAD = 0.012;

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
  replayFrom: 0.25,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, motion: M } = kit;
    const r = kit.rng(1616);
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    // The stack sinks when it is pressed and can swallow a branch behind it. kit.keepOut pushes each point
    // out by its nearest face, so two neighbouring rings can leave by different faces and the tube between
    // them cuts the corner. Before that, every point near the stack is shoved right, continuously: fully
    // level with the stack, fading out over CLEAR_M behind or in front of it.
    const CLEAR_M = 0.08;
    const clearStack = (v, r) => {
      const f = kit.fold;
      if (!f || f.x1 - f.x0 < 1e-4) return v;
      const xr = f.x1 + r;
      if (v.x >= xr) return v;
      const e = Math.max(f.z0 - r - v.z, v.z - (f.z1 + r));
      if (e >= CLEAR_M) return v;
      v.x += (xr - v.x) * (1 - Math.max(0, e) / CLEAR_M);
      return v;
    };

    // ---- the tree, in its own space with the trunk up +y; parents before children
    const UP = new THREE.Vector3(0, 1, 0);
    const branches = [];
    const tA = new THREE.Vector3(), tB = new THREE.Vector3();
    function grow(parent, level, forkU, dir, len, r0, t0) {
      const perp = tA.set(1, 0, 0);
      if (Math.abs(dir.x) > 0.9) perp.set(0, 0, 1);
      perp.crossVectors(dir, perp).normalize();
      const n = branches.length;
      const b = {
        parent, level, forkU, len, r0, r1: r0 * (level === MAX_LEVEL ? 0.45 : 0.7),
        dir: dir.clone(), perp: perp.clone(), side: new THREE.Vector3().crossVectors(dir, perp).normalize(),
        curl: r.range(0.1, 0.3) * (level >= 2 ? 3.2 : 1), t0, dur: level === 0 ? 0.55 : r.range(0.42, 0.6),
        n: 3, ph: 0, seed: 300 + n * 11,
        kids: [], g: 0, i: n, path: false,
      };
      branches.push(b);
      if (parent) parent.kids.push(b);
      if (level === MAX_LEVEL) return b;
      const nk = level === 0 ? 3 : 2;
      const az0 = r.range(0, Math.PI * 2);
      for (let k = 0; k < nk; k++) {
        const fu = level === 0 ? [0.62, 0.82, 1][k] : (k === nk - 1 ? 1 : r.range(0.55, 0.75));
        // a fan, like a sea fan: the branches spread in one plane, which the lean turns to face you
        const last = level === 0 && k === nk - 1;
        const spread = last ? r.range(0.12, 0.2) : r.range(0.5, 0.68);
        const side = tB.set(-b.dir.y, b.dir.x, 0).normalize().multiplyScalar((k % 2 ? -1 : 1) * (az0 > Math.PI ? -1 : 1));
        const d = new THREE.Vector3().copy(b.dir).multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.sin(spread));
        // never down towards the floor once the tree leans out (local -z ends up above)
        d.z = last ? -0.55 : b.dir.z - 0.06 - r.range(0, 0.05); d.normalize();
        grow(b, level + 1, fu, d, len * r.range(0.66, 0.76), b.r0 * lerp(1, 0.7, fu) * 0.8, t0 + b.dur * fu * 0.75);
      }
      return b;
    }
    grow(null, 0, 0, UP.clone(), 0.36, R_TRUNK, 0);
    const trunk = branches[0];
    // each reach and everything off it steps on its own third of the grid
    trunk.kids.forEach((b, k) => { const mark = (x) => { x.ph = k; x.kids.forEach(mark); }; mark(b); });
    // three reaches, root to tip, each following the last child out (the lab's limbs)
    const reaches = trunk.kids.map((b) => { const ch = [b]; while (ch.at(-1).kids.length) ch.push(ch.at(-1).kids.at(-1)); return ch; });

    const coral = makeStrands(kit, kit.mat(PALETTE.red, { rough: 0.6, print: 'dots', printScale: 26 }), branches.length, RINGS, RADIAL);
    const runners = makeStrands(kit, kit.mat(PALETTE.redDark, { rough: 0.62, transient: true }), 2, RUN_RINGS, 6);
    root.add(coral, runners);

    // ---- polyps: along every branch, far too many; pale tubes, dark mouths
    const polyps = [];
    for (const b of branches) {
      const us = b.level === 0 ? [0.3, 0.42, 0.55, 0.72] : b.level === 1 ? [0.2, 0.4, 0.6, 0.85] : b.level === 2 ? [0.3, 0.55, 0.8] : [0.35, 0.6, 0.8, 0.96];
      for (const u of us) polyps.push({ b, u, az: r.range(0, Math.PI * 2), wave: b.level / MAX_LEVEL * 0.6 + u * 0.25 + r.range(0, 0.08),
        s: (b.level === MAX_LEVEL ? 0.8 : 1) * r.range(0.85, 1.1), seed: 500 + polyps.length * 3,
        p: new THREE.Vector3(), d: new THREE.Vector3(), m: new THREE.Vector3(), out: new THREE.Vector3(), k: 0 });
    }
    const WATCH = polyps.findIndex((p) => p.b === trunk.kids[2] && p.u === 0.2);     // the one that watches, at rest
    const LATE = polyps.findIndex((p) => p.b === reaches[1].at(-1) && p.u === 0.96);    // the one that turns late
    const tubeGeo = new THREE.CylinderGeometry(1, 1.15, 1, 9, 1, true); tubeGeo.translate(0, 0.5, 0);
    const tubes = kit.instanced(tubeGeo, kit.mat(PALETTE.bone, { rough: 0.62, side: 'double' }), polyps.length);
    const mouths = kit.instanced(new THREE.SphereGeometry(1, 12, 8), kit.mat(PALETTE.ink, { rough: 0.35 }), polyps.length);
    root.add(tubes, mouths);

    // ---- one clock, one dead stop: at the end of the lean (real time runs HOLD on past it)
    const STOP = 1.85, HOLD = 0.45, fz = M.freeze([[STOP, HOLD, 0]]);
    const OPEN_AT = 2.0, TURN = 2.62, TURN_LATE = 3.2;
    const RUN_AT = [1.25, 0.8];
    const thT = M.track([[0, 0.1], [0.3, 0.1, 'cut'], [1.3, 0.42], [STOP, 1.0, 'jhk']]);
    const sT = M.track([[0, 1], [0.3, 1, 'cut'], [1.3, 1.08], [STOP, 1.3, 'jhk']]);
    const TH_STATIC = 0.06, S_STATIC = 0.92;
    const BASE = new THREE.Vector3(0.04, -h2, -0.7);
    // the pipe in the corner (interiors.js, day 16: side 1, high 0.1, r 0.03, down 0.6) and the jars
    const PIPE_PIN = new THREE.Vector3(w2 - 0.05, -0.12, -cavity.d + 0.05 + 0.03 + T_RUN + 0.004);
    const JARS_AT = new THREE.Vector3(-0.3, -0.15, -cavity.d + 0.09);

    const ORIGIN = new THREE.Vector3(), Zf = new THREE.Vector3(0, 0, 1), Xf = new THREE.Vector3(1, 0, 0);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), eul = new THREE.Euler();
    const v = new THREE.Vector3(), w = new THREE.Vector3(), sc = new THREE.Vector3(), oA = new THREE.Vector3(), oB = new THREE.Vector3();
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), start = new THREE.Vector3();
    const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), A = new THREE.Vector3();
    const camWorld = new THREE.Vector3(), camLocal = new THREE.Vector3();
    let camSeen = false;
    mouths.onBeforeRender = (rr, s, camera) => { if (camera.isPerspectiveCamera && kit.isView(camera)) { camera.getWorldPosition(camWorld); camSeen = true; } };
    const LOOK_STATIC = new THREE.Vector3(0.1, 0.15, 1).normalize();

    let hk = 0, k = 0, away = 0, release = 0, shut = 0;
    const wd = new Float32Array(MAX_LEVEL + 1);
    // how far a branch has grown at motion time tm (creeping at a dead even speed), drawn back on settling
    const grownAt = (b, tm) => lerp(G_STATIC[b.level] + (1 - G_STATIC[b.level]) * clamp01((tm - b.t0) / b.dur), G_STATIC[b.level], wd[b.level]);
    // the whole tree's lean and size at motion time tm
    function poseAt(tm, out) {
      const th = lerp(thT(tm) + (tm > STOP ? 0.06 * (M.heave(tm, 21, 2.6) - 0.5) * hk : 0), TH_STATIC, away);
      const yaw = (0.1 * (M.heave(tm, 22, 3.1) - 0.5) - 0.08) * hk;
      out.q.setFromEuler(eul.set(th, yaw, 0.04 * (M.heave(tm, 23, 2.2) - 0.5) * hk, 'YXZ'));
      out.s = lerp(sT(tm), S_STATIC, away);
      return out;
    }
    const pose = { q: new THREE.Quaternion(), s: 1 };
    // a point of branch b at u of its full length, relative to its start, at motion time tm
    function offAt(b, u, tm, out) {
      const g = grownAt(b, tm), sl = u * g * b.len;
      poseAt(tm, pose);
      const sw = (b.level ? 0.05 * b.level : 0.02) * hk;
      // after the dead stop each reach does its own thing: the first curls in, the second sweeps, the
      // third uncurls and reaches; stronger towards the tips
      let cu = b.curl, sd = 0;
      if (b.level) {
        const e = hk * (b.level / MAX_LEVEL) * M.ease.smooth((tm - STOP - 0.35 - 0.2 * b.ph) / 0.5);
        if (b.ph === 0) cu += 2.4 * e * M.heave(tm, 71, 1.9);
        else if (b.ph === 1) sd = 0.55 * e * (M.heave(tm, 72, 1.25) - 0.5) * 2;
        else cu -= 1.6 * e * M.heave(tm, 73, 2.3);
      }
      w.copy(b.dir).addScaledVector(b.perp, sw * (M.heave(tm, b.seed, 2.4) - 0.5)).addScaledVector(b.side, sw * (M.heave(tm, b.seed + 1, 3.0) - 0.5) + sd).normalize();
      return out.copy(w).multiplyScalar(sl).addScaledVector(UP, cu * sl * sl).applyQuaternion(pose.q).multiplyScalar(pose.s);
    }
    const radAt = (b, u) => lerp(b.r0, b.r1, u);
    // a point of branch b, in the root's space, with the whole tree posed at one motion time tm
    const stack = [0, 1, 2, 3, 4].map(() => new THREE.Vector3());
    function absAt(b, u, tm, out, depth = 0) {
      if (b.parent) absAt(b.parent, Math.min(b.forkU / Math.max(grownAt(b.parent, tm), 1e-4), 1), tm, out, depth + 1);
      else out.copy(BASE);
      return out.add(offAt(b, u, tm, stack[depth]));
    }

    // sound: a cue the frame a pose changes, never in the static pose or a wake
    let prevZ = -1, prevT = -1, prevK = -1, now = 0, lastName = '', lastAt = -1, lastTick = -1;
    const prevExt = new Float32Array(2), prevY = new Float32Array(2);
    const said = [];
    function say(name, o) {
      if (name === lastName && now === lastAt) return;
      while (said.length && (now - said[0] > 1 || now < said[0])) said.shift();
      if (said.length >= 7) return;
      said.push(now);
      if (name === 'tick') { if (now - lastTick < 0.1 && now >= lastTick) return; lastTick = now; }
      lastName = name; lastAt = now;
      kit.cue(name, o);
    }
    let woke = null, heldWoke = null;
    // the pointer during the performance: a held aim, re-aimed in a three-frame cut once it has moved and the
    // hold is up (as day 1); the turned polyps look at it, layered on their turn to the room
    const aimA = new THREE.Vector3(), aimB = new THREE.Vector3(), aimNow = new THREE.Vector3(), aimTo = new THREE.Vector3();
    const pAim = { at: -1e9, hold: 0, t: -1e9, n: 0, w0: 0, w1: 0 };
    function pointerAim(s, t) {
      const kk = Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3);
      if (t < pAim.t || s.phase === 'static') { pAim.at = -1e9; pAim.w0 = pAim.w1 = 0; aimA.copy(camLocal); aimB.copy(camLocal); }
      pAim.t = t;
      const p = s.pointerNow;
      if (p) aimTo.set(p.x, p.y, Math.max(p.z, 0) + 0.25); else aimTo.copy(aimB);
      const want = p ? 1 : 0;
      const far = (p ? aimTo.distanceTo(aimB) : 0) + Math.abs(want - pAim.w1);
      if (far > 0.05 && (t - pAim.at > pAim.hold || (!p && pAim.w1 > 0.5))) {
        aimA.lerpVectors(aimA, aimB, kk); pAim.w0 = lerp(pAim.w0, pAim.w1, kk);
        aimB.copy(aimTo); pAim.w1 = want; pAim.at = t; pAim.n++; pAim.hold = 0.28 + 0.3 * M.hash(pAim.n, 47);
        return { w: pAim.w0, p: aimNow.copy(aimA) };
      }
      const k2 = Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3);
      return { w: lerp(pAim.w0, pAim.w1, k2), p: aimNow.lerpVectors(aimA, aimB, k2) };
    }
    const aimF = kit.follow({ hold: 0.5, cut: 0.7, rate: 0.9 });
    const g3 = new THREE.Vector3();

    // ---- the lab's view of it
    const pt = (p, rad) => [p.x, p.y, p.z, rad];
    const ring = (b, u) => { const j = Math.round(u * (RINGS - 1)); return pt(coral.strands[b.i].pts[j], coral.strands[b.i].rad[j]); };
    const lowP = [0, 2, 3].map((i) => polyps.findIndex((p) => p.b === trunk && p.u === [0.3, 0.42, 0.55, 0.72][i]));
    const highP = [0, 2].map((i) => polyps.findIndex((p) => p.b === reaches[i].at(-1) && p.u === 0.96));
    highP.push(polyps.findIndex((p) => p.b === reaches[0].at(-1) && p.u === 0.35));
    const pp = (i) => pt(polyps[i].m, P_RAD * polyps[i].s * polyps[i].k);
    root.userData.parts = [
      { name: 'trunk', group: 'coral', objects: [coral], probe: () => [0.45, 0.7, 0.9].map((u) => ring(trunk, u)) },
      ...reaches.map((ch, i) => ({ name: `reach ${i + 1}`, group: 'coral', objects: [],
        probe: () => [ring(ch[0], 0.1), ring(ch[0], 0.5), ring(ch[0], 0.85), ring(ch[1], 0.6), ring(ch[2], 0.5), ring(ch[2], 0.85)] })),
      ...['runner to the boards', 'runner to the pipe'].map((name, i) => ({ name, group: 'coral', objects: i ? [] : [runners],
        probe: () => [8, 14, 20].map((j) => pt(runners.strands[i].pts[j], runners.strands[i].rad[j])) })),
      { name: 'polyps on the trunk', group: 'coral', objects: [tubes, mouths], probe: () => lowP.map(pp) },
      { name: 'polyps at the tips', group: 'coral', objects: [], probe: () => highP.map(pp) },
      { name: 'late polyp', group: 'coral', objects: [], probe: () => [pp(LATE)] },
    ];

    function update(s) {
      const staticPose = s.phase === 'static';
      const t = staticPose ? 0 : s.t;
      k = staticPose ? 1 : s.settle;
      // a replay eases out of the form that was clicked: every settle value starts at its static end
      const fs = staticPose ? 0 : (s.fromStatic || 0);
      if (staticPose) heldWoke = woke ? { yaw: woke.yaw, pitch: woke.pitch } : null;
      const perform = !staticPose && !woke;
      const cue = perform && k < 1 ? say : null;
      const tz = staticPose ? 0 : fz(t);
      now = t;
      if (t < prevT) { prevZ = -1; prevT = -1; prevK = -1; prevExt.fill(0); }
      const crossed = (at) => prevZ >= 0 && prevZ < at && tz >= at;
      const crossedK = (at) => prevK >= 0 && prevK < at && k >= at;
      const room = perform && kit.interior ? kit.interior : null;
      hk = (1 - k) * (1 - fs);
      // the settle: runners let go, mouths shut, the tree is drawn back in held steps, tips first
      release = M.snap(k, 0.02, 0.06, 2);
      shut = M.steps(clamp01(k / 0.2), 3);
      { const x = clamp01((k - 0.3) / 0.7); away = 0.8 * M.steps(x, 9) + 0.2 * x; }
      for (let L = 0; L <= MAX_LEVEL; L++) { const x = clamp01((k - 0.08 - (MAX_LEVEL - L) * 0.23) / 0.22); wd[L] = 0.8 * M.steps(x, 4) + 0.2 * x; }
      if (fs > 0) {
        release = lerp(release, 1, fs); shut = lerp(shut, 1, fs); away = lerp(away, 1, fs);
        for (let L = 0; L <= MAX_LEVEL; L++) wd[L] = lerp(wd[L], 1, fs);
      }

      // ---- the tree: each point on its own late time (thick late, thin first), thin points on their grids
      for (const b of branches) {
        const st = coral.strands[b.i];
        b.g = grownAt(b, tz);
        let d0 = null;
        if (b.parent) {
          const pg = Math.max(b.parent.g, 1e-4), f = Math.min(b.forkU / pg, 1) * (RINGS - 1);
          const i0 = Math.min(RINGS - 2, Math.floor(f)), P = coral.strands[b.parent.i].pts;
          start.lerpVectors(P[i0], P[i0 + 1], f - i0);
        } else start.copy(BASE);
        for (let i = 0; i < RINGS; i++) {
          const u = i / (RINGS - 1), rad = radAt(b, u * b.g);
          const ms = M.mass(clamp01(rad / R_TRUNK), { lag: LAG, from: 0.3, to: 0.6 });
          const ts = staticPose ? 0 : fz(t - ms.lag);
          const p = st.pts[i].copy(absAt(b, u, ts, oB));
          // the whole tree posed at this point's own time; the joint itself sits on the parent as drawn
          if (i === 0) d0 = v.subVectors(start, p).clone();
          else if (b.parent) p.addScaledVector(d0, 1 - M.ease.smooth(clamp01(u / 0.3)));
          if (i === 0) p.copy(start);
          // the thin tips feel about on their own slow beats, out of step with their neighbours
          if (!staticPose && b.level >= 2) {
            const tw = hk * u * u * b.len * pose.s * (b.level === MAX_LEVEL ? 0.22 : 0.12);
            p.addScaledVector(b.perp, tw * (M.heave(ts, b.seed + 5, 0.9 + 0.13 * (b.i % 5)) - 0.5));
            p.addScaledVector(b.side, tw * (M.heave(ts, b.seed + 7, 1.15 + 0.11 * (b.i % 4)) - 0.5));
          }
          const S = lerp(sT(tz), S_STATIC, away);
          const flare = b.level === 0 ? 1 + 0.3 * (1 - Math.min(1, u * b.g / 0.12)) : 1;
          const round = Math.sqrt(clamp01(((1 - u) * b.g * b.len) / (1.1 * rad)));
          st.rad[i] = rad * S * flare * round * (b.g > 0.01 ? 1 : 0);
          kit.keepOut(clearStack(p, Math.max(st.rad[i], 0.004)), Math.max(st.rad[i], 0.004));
        }
      }
      coral.update();

      // ---- runners: fired along the floor from the foot of the trunk in held cuts; one hooks the boards, one grips the pipe
      const foot = coral.strands[0].pts[1];
      for (let i = 0; i < 2; i++) {
        const st = runners.strands[i];
        const ext = M.snap(tz, RUN_AT[i], 0.12, 3) * (1 - release);
        const yk = ext >= 1 ? M.yank(tz, 60 + i, { every: 0.7, chance: 0.7, hit: 0.05, hold: 0.2, back: 0.45, from: RUN_AT[i] + 0.2 }) : 0;
        if (i === 0) {
          const f = kit.fold;
          if (f) A.set(f.x1 + T_RUN, -0.22, Math.max(f.z0 + 0.03, Math.min(f.z1 - 0.01, -0.2)));
          else A.set(-w2 + 0.12, -0.22, -0.2);
          A.x -= 0.02 * Math.abs(yk);
          const press = perform && ext >= 1 ? (0.35 + 0.4 * Math.abs(yk)) * (1 - release) : 0;
          kit.keepOut(A, T_RUN, press);
        } else {
          A.copy(PIPE_PIN); A.y += 0.015 * Math.abs(yk);
        }
        P0.set(foot.x + (A.x > foot.x ? 1 : -1) * 0.05, -h2 + T_RUN, foot.z + (A.z > foot.z ? 0.04 : -0.04));
        P1.set(lerp(P0.x, A.x, 0.5), -h2 + T_RUN, lerp(P0.z, A.z, 0.5));
        P2.set(A.x, -h2 + T_RUN, A.z);
        for (let j = 0; j < RUN_RINGS; j++) {
          const u = (ext * j) / (RUN_RINGS - 1), a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
          const p = st.pts[j].set(0, 0, 0).addScaledVector(P0, a).addScaledVector(P1, b).addScaledVector(P2, c).addScaledVector(A, d);
          // it creeps on its own grid when it is down: a nudge sideways at its middle
          // it crawls on its own grid: a ripple running along it, held between poses
          const rg = tz, env = Math.sin(Math.PI * j / (RUN_RINGS - 1)) * hk * ext;
          w.subVectors(A, P0).setY(0); w.set(-w.z, 0, w.x).normalize();
          p.addScaledVector(w, 0.012 * env * Math.sin(2 * Math.PI * (1.6 * j / (RUN_RINGS - 1) - rg / 0.55)));
          kit.keepOut(p, T_RUN);
          st.rad[j] = ext > 0 ? T_RUN * (1 - 0.4 * j / (RUN_RINGS - 1)) : 0;
        }
        if (cue && crossed(RUN_AT[i])) cue('tick', { p: P0, strength: 0.3, bulk: 0.15 });
        if (cue && ext >= 0.5 && prevExt[i] < 0.5) cue('snap', { p: A, strength: 0.45, bulk: 0.15 });
        if (cue && Math.abs(yk) > Math.abs(prevY[i]) + 0.25) cue('creak', { p: A, strength: 0.3, bulk: 0.2 });
        if (perform) { prevExt[i] = ext; prevY[i] = yk; }
        if (room && i === 1 && ext >= 1) room.touch(PIPE_PIN, 0.35 + 0.4 * Math.abs(yk), 0.03);
      }
      runners.update();

      // ---- polyps: grown in with their branch, open in a wave up the tree, then all but one turn to you at once
      if (camSeen) { camLocal.copy(camWorld); root.updateWorldMatrix(true, false); root.worldToLocal(camLocal); }
      else camLocal.set(0.4, 0.5, 7);
      const aim = staticPose ? { w: 0, p: camLocal } : pointerAim(s, tz);
      for (let n = 0; n < polyps.length; n++) {
        const po = polyps[n], b = po.b, st = coral.strands[b.i];
        const show = clamp01((b.g - po.u) / 0.05);
        const f = Math.min(1, po.u / Math.max(b.g, 1e-4)) * (RINGS - 1), i0 = Math.min(RINGS - 2, Math.floor(f)), fr = f - i0;
        po.p.lerpVectors(st.pts[i0], st.pts[i0 + 1], fr);
        T.subVectors(st.pts[i0 + 1], st.pts[i0]); if (T.lengthSq() < 1e-12) T.copy(UP); T.normalize();
        N.crossVectors(T, Math.abs(T.z) > 0.9 ? Xf : Zf).normalize(); B.crossVectors(T, N);
        po.out.copy(N).multiplyScalar(Math.cos(po.az)).addScaledVector(B, Math.sin(po.az));
        const rr = lerp(st.rad[i0], st.rad[i0 + 1], fr);
        po.p.addScaledVector(po.out, rr * 0.7);
        // each polyp shifts on its stalk on its own small grid, off the branch's
        if (!staticPose) po.p.addScaledVector(po.out, 0.008 * hk * (M.heave(tz, po.seed + 2, 0.7 + 0.05 * (n % 7)) - 0.5));
        // where it looks: out from the branch, then at you (never back into its own branch)
        const turn = M.snap(tz, n === LATE ? TURN_LATE : TURN, 0.1, 3);
        w.copy(camLocal).sub(po.p).normalize();
        if (aim.w > 0) w.lerp(g3.copy(aim.p).sub(po.p).normalize(), aim.w).normalize();
        w.x += 0.05 * M.fixate(tz, po.seed) * hk; w.y += 0.05 * M.fixate(tz, po.seed + 1) * hk; w.normalize();
        const dn = w.dot(po.out); if (dn < 0.2) w.addScaledVector(po.out, 0.2 - dn).normalize();
        po.d.copy(po.out).lerp(w, turn).normalize();
        if (n === WATCH) {
          v.copy(LOOK_STATIC);
          const wk = woke || (fs > 0 ? heldWoke : null);
          if (wk) v.applyEuler(eul.set(-wk.pitch, wk.yaw, 0, 'XYZ'));
          const dv = v.dot(po.out); if (dv < 0.2) v.addScaledVector(po.out, 0.2 - dv);
          po.d.lerp(v.normalize(), away).normalize();
        } else po.d.lerp(po.out, away).normalize();
        const open = (n === WATCH ? Math.max(M.steps(clamp01((k - 0.85) / 0.15), 2), 1 - shut) : 1 - shut) * M.snap(tz, OPEN_AT + po.wave, 0.08, 2);
        po.k = show;
        let len = P_LEN * po.s * po.k * lerp(1, 1.3, away > 0 ? 0 : 1 - shut) * (b.level === 0 ? 1.1 : 1);
        // off the walls, floor, face and boards: the stalk bends away from them rather than into them
        const pr = P_RAD * po.s * po.k * 1.2;
        if (pr > 1e-5) {
          kit.keepOut(clearStack(po.p, pr * 1.2), pr * 1.2);
          w.copy(po.p).addScaledVector(po.d, len + pr); kit.keepOut(clearStack(w, pr * 1.6), pr * 1.6);
          w.sub(po.p); const dl = w.length();
          if (dl > 1e-6) { len = Math.max(0, dl - pr); po.d.copy(w).divideScalar(dl); }
        }
        q.setFromUnitVectors(UP, po.d);
        po.m.copy(po.p).addScaledVector(po.d, len * 0.98);
        // a polyp too near another branch (a sibling's joint, mostly) shrinks into its own, never into that one
        for (let pass = 0; pass < 3 && po.k > 0; pass++) {
          let room2 = 1;
          const pk = P_RAD * po.s * po.k * 1.2;
          for (const o of branches) {
            if (o === b || o === b.parent || b.kids.includes(o)) continue;
            const S_ = coral.strands[o.i];
            for (let j = 0; j < RINGS; j++) if (S_.rad[j]) {
              const gap = Math.min(po.m.distanceTo(S_.pts[j]), po.p.distanceTo(S_.pts[j])) - S_.rad[j] - pk - 0.003;
              if (gap < 0) room2 = Math.min(room2, clamp01(1 + gap / Math.max(pk, 1e-4)));
            }
          }
          if (room2 >= 1) break;
          po.k *= room2; len *= room2; po.m.copy(po.p).addScaledVector(po.d, len * 0.98);
        }
        tubes.setMatrixAt(n, m4.compose(po.p, q, sc.set(P_RAD * po.s * po.k, len, P_RAD * po.s * po.k)));
        const mo = (0.35 + 0.55 * (n === WATCH ? (staticPose ? 1 : lerp(open, 1, fs)) : open)) * P_RAD * po.s * po.k;
        mouths.setMatrixAt(n, m4.compose(po.m, q, sc.set(mo, mo * 0.4, mo)));
      }
      tubes.instanceMatrix.needsUpdate = true; mouths.instanceMatrix.needsUpdate = true;

      // ---- contact in the room: the jars on the back wall rattle when the tree stops dead
      if (room && tz >= STOP && t < STOP + HOLD * 0.6) room.touch(JARS_AT, 0.7, 0);
      // ---- sound
      if (cue) {
        if (crossed(0.3)) cue('creak', { p: coral.strands[0].pts[10], strength: 0.25, bulk: 0.8 });
        if (prevT >= 0 && prevT < STOP && t >= STOP) cue('thud', { p: coral.strands[reaches[0].at(-1).i].pts[RINGS - 1], strength: 0.8, bulk: 0.6 });
        if (prevT >= 0 && prevT < STOP + LAG * 0.8 && t >= STOP + LAG * 0.8) cue('thud', { p: BASE, strength: 0.55, bulk: 0.9 });
        if (prevT >= 0 && prevT < STOP + HOLD + 0.03 && t >= STOP + HOLD + 0.03) cue('snap', { p: coral.strands[reaches[1].at(-1).i].pts[RINGS - 1], strength: 0.4, bulk: 0.3 });
        if (crossed(OPEN_AT + 0.02)) cue('wet', { p: coral.strands[0].pts[12], strength: 0.4, bulk: 0.1 });
        if (crossed(TURN)) cue('snap', { p: coral.strands[0].pts[18], strength: 0.6, bulk: 0.2 });
        if (crossed(TURN_LATE)) cue('wet', { p: polyps[LATE].m, strength: 0.35, bulk: 0.05 });
        if (crossedK(0.02)) cue('snap', { p: BASE, strength: 0.4, bulk: 0.2 });
        if (crossedK(0.07)) cue('wet', { p: coral.strands[0].pts[12], strength: 0.3, bulk: 0.1 });
        if (k > 0.3 && Math.floor(away * 9 + 1e-6) !== Math.floor((prevK < 0 ? 0 : 0.8 * M.steps(clamp01((prevK - 0.3) / 0.7), 9) + 0.2 * clamp01((prevK - 0.3) / 0.7)) * 9 + 1e-6)) cue('tick', { p: BASE, strength: 0.2, bulk: 0.6 });
      }
      if (perform) { prevZ = tz; prevT = t; prevK = k; }
    }

    // Own parts: branches that are not joined, polyps against other branches, runners against the tree
    const related = (a, b) => a === b || a.parent === b || b.parent === a || a.parent === b.parent;
    root.userData.selfCheck = () => {
      let pen = -1, info = '';
      const f3 = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
      const hit = (a, ra, b, rb, what) => { const d = ra + rb - a.distanceTo(b); if (d > pen) { pen = d; info = `${what} (${f3(a)}) (${f3(b)})`; } };
      for (let x = 0; x < branches.length; x++) for (let y = x + 1; y < branches.length; y++) {
        const a = branches[x], b = branches[y];
        const sib = a.parent && a.parent === b.parent, kin = related(a, b);
        if (kin && !sib) continue;
        const A_ = coral.strands[a.i], B_ = coral.strands[b.i];
        // siblings share a joint: only the parts of them further out than the joint's own thickness count
        const off = (x, i) => (i / (RINGS - 1)) * x.g * x.len * pose.s > 2.5 * x.r0;
        for (let i = 2; i < RINGS; i += 2) { if (!A_.rad[i] || (sib && !off(a, i))) continue;
          for (let j = 2; j < RINGS; j += 2) if (B_.rad[j] && !(sib && !off(b, j))) hit(A_.pts[i], A_.rad[i], B_.pts[j], B_.rad[j], `branch ${a.i} x ${b.i}`); }
      }
      for (let n = 0; n < polyps.length; n++) {
        const po = polyps[n]; if (po.k <= 0) continue;
        const pr = P_RAD * po.s * po.k;
        for (const b of branches) { if (b === po.b || b === po.b.parent || po.b.kids.includes(b)) continue;
          const S_ = coral.strands[b.i];
          for (let j = 0; j < RINGS; j += 2) if (S_.rad[j]) hit(po.m, pr, S_.pts[j], S_.rad[j], 'polyp x branch'); }
      }
      for (let i = 0; i < 2; i++) { const R_ = runners.strands[i];
        for (let j = 6; j < RUN_RINGS; j += 2) { if (!R_.rad[j]) continue;
          for (const b of branches) { if (b === trunk) continue; const S_ = coral.strands[b.i];
            for (let q2 = 0; q2 < RINGS; q2 += 2) if (S_.rad[q2]) hit(R_.pts[j], R_.rad[j], S_.pts[q2], S_.rad[q2], 'runner x branch'); } } }
      return { pen, info };
    };

    return {
      root,
      update,
      // the static form, re-posed with the pointer's pull: the watching polyp follows it a little
      look(s) {
        g3.copy(s.pointer).sub(BASE).normalize();
        const a = aimF.update(Math.max(-0.5, Math.min(0.5, Math.atan2(g3.x, g3.z))), Math.max(-0.35, Math.min(0.35, Math.asin(Math.max(-1, Math.min(1, g3.y))))), s);
        woke = { yaw: a.yaw, pitch: a.pitch };
        try { update({ phase: 'static', settle: 1, t: 0, dt: s.dt, cavity: s.cavity }); } finally { woke = null; }
      },
    };
  },
};
