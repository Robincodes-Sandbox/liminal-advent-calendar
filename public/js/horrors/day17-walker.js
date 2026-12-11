/* Day 17: the diver. A small brass-rimmed diving helmet stands far back in the dark, on six slate
 * tentacles where a suit should be, its air hose running back into the space behind the door. It comes
 * forward in two lurches and a long gathering walk, the walking feet always reaching to where the helmet
 * will be, and stops dead in the doorway. Its seven portholes are dark. Every one but one fills at once
 * with an eye pressed to the glass, all of them on you; the last fills later looking away, then turns.
 * The hose is yanked twice from behind and the helmet is pulled back and up against it, leaning on the
 * folded boards. Meanwhile each tentacle is doing something of its own: two walk, one reaches out over
 * the lip and grips it, one taps at the boards and recoils, one trails and flaps, one curls tip first,
 * uncurls, and snaps tight again on the yank. Settling, the eyes go back into the dark, the tentacles
 * go limp and the hose drags the helmet back in three pulls.
 * Motion: docs/MOTION.md, round 3: every frame a pose on an arc, snaps and the one dead stop as accents.
 * Static form: the small helmet slumped at the back on its tentacles, hose behind, one eye in the front
 * porthole. Woken by the pointer: that eye follows it. */

const LEGS = 6, RINGS = 26, RADIAL = 6, HOSE_R = 40, SUCK = 9;
const T_LEG = 0.017, T_HOSE = 0.019, LAG = 0.07;
// portholes in the helmet's frame (+z its face): direction and radius as a share of the helmet's
const PORTS = [[0, 0, 1, 0.42], [0.87, 0, 0.5, 0.3], [-0.87, 0, 0.5, 0.3], [0, 0.75, 0.66, 0.26],
  [0.45, -0.45, 0.77, 0.19], [-0.45, -0.45, 0.77, 0.19], [-0.6, 0.55, 0.58, 0.2]];
const FRONT = 0, LATE = 6;
// what each tentacle does, round the collar from front right
const ROLE = ['walk', 'reach', 'probe', 'walk', 'flap', 'curl'];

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
  name: 'The diver',
  presentFor: 4.4,
  // a replay starts from the clicked form: the hose's three pulls run backwards and it is crawling by the reach
  replayFrom: 1.0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, motion: M } = kit;
    const E = M.ease;
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2, D = cavity.d, FLOOR = -h2;

    // ---- the helmet: everything in it is in units of its radius, posed by one transform
    const body = new THREE.Group();
    const shell = kit.mesh(new THREE.SphereGeometry(1, 40, 28), kit.mat(PALETTE.greenDark, { rough: 0.5 }));
    const collarGeo = new THREE.CylinderGeometry(0.62, 0.9, 0.5, 30); collarGeo.translate(0, -0.95, 0);
    const collar = kit.mesh(collarGeo, kit.mat(kit.shade(PALETTE.amber, 0.45), { rough: 0.45, metal: 0.2 }));
    const P = PORTS.length;
    const rims = kit.instanced(new THREE.TorusGeometry(1, 0.13, 8, 32), kit.mat(PALETTE.amber, { rough: 0.38, metal: 0.25 }), P);
    const glass = kit.instanced(new THREE.SphereGeometry(1, 24, 12), kit.mat(PALETTE.ink, { rough: 0.12 }), P);
    const eyes = kit.instanced(new THREE.SphereGeometry(1, 24, 18), kit.mat(PALETTE.bone, { rough: 0.35 }), P);
    const irises = kit.instanced(new THREE.SphereGeometry(1, 22, 10), kit.mat(PALETTE.amber, { rough: 0.25, emissive: 0.25 }), P);
    const pupils = kit.instanced(new THREE.SphereGeometry(1, 16, 8), kit.mat(PALETTE.ink, { rough: 0.2 }), P);
    body.add(shell, collar, rims, glass, eyes, irises, pupils);
    const legs = makeStrands(kit, kit.mat(PALETTE.slate, { rough: 0.62 }), LEGS, RINGS, RADIAL);
    const suckerGeo = new THREE.CylinderGeometry(1, 0.8, 1, 10); suckerGeo.rotateX(Math.PI / 2);
    const suckers = kit.instanced(suckerGeo, kit.mat(kit.tint(PALETTE.slate, 0.3), { rough: 0.7 }), LEGS * SUCK);
    const hose = makeStrands(kit, kit.mat(PALETTE.redDark, { rough: 0.66 }), 1, HOSE_R, 8);
    root.add(body, legs, suckers, hose);

    // ---- the clock: one dead stop on arrival, in motion time; real time is 0.4 s on after it
    const STOP = 2.05, HOLD = 0.4, fz = M.freeze([[STOP, HOLD, 0]]);
    const L1 = 0.33, L2 = 0.88;                          // the two lurches
    const EYES = 2.3, LATE_IN = 2.82, LATE_TURN = 3.34;
    const YANK = [2.62, 3.12];
    const PROBE0 = 1.1, REACH0 = 0.95, REACH1 = 1.5;

    // the path, motion time: creeping, lurching, then gathering into the doorway
    const Rt = M.track([[0, 0.115], [L1, 0.12], [L1 + 0.12, 0.15, 'lunge'], [L2, 0.155], [L2 + 0.12, 0.178, 'lunge'], [STOP, 0.212, 'jhk']]);
    const Xt = M.track([[0, 0.1], [L1, 0.08], [L1 + 0.12, -0.03, 'lunge'], [L2, -0.02], [L2 + 0.12, 0.07, 'lunge'], [STOP, 0.035, 'jhk'], [2.55, 0.03], [3.5, -0.16, 'smooth']]);
    const Zt = M.track([[0, -0.86], [L1, -0.82], [L1 + 0.12, -0.66, 'lunge'], [L2, -0.6], [L2 + 0.12, -0.47, 'lunge'], [STOP, -0.13, 'jhk']]);
    const LIFT = M.track([[0, 0.08], [L1, 0.085], [L1 + 0.12, 0.15, 'lunge'], [L2, 0.16], [L2 + 0.12, 0.2, 'lunge'], [STOP, 0.265, 'jhk']]);
    const FACE = M.track([[0, 0], [L2, 0.12], [L2 + 0.1, 1, 'lunge']]);   // the head turns to you on the second lurch
    const yankAt = (tm) => {
      let y = 0;
      for (const Y of YANK) if (tm >= Y) y += E.lunge((tm - Y) / 0.08) * (1 - 0.6 * E.smooth((tm - Y - 0.08) / 0.7));
      return y;
    };
    const C_STATIC = new THREE.Vector3(0.12, 0, -0.84), R_STATIC = 0.1;
    const S_YAW = 0.3, S_PITCH = -0.32, S_ROLL = 0.42;
    // the hose drags it home in three pulls
    const awayK = (k) => { const x = clamp01((k - 0.12) / 0.8); let a = 0; for (let i = 0; i < 3; i++) a += E.lunge((x - i / 3) / 0.24) / 3; return a; };

    const UP = new THREE.Vector3(0, 1, 0), ORIGIN = new THREE.Vector3();
    const m4 = new THREE.Matrix4();
    const lookQ = (dir, out) => out.setFromRotationMatrix(m4.lookAt(dir, ORIGIN, UP));
    const camWorld = new THREE.Vector3(), camLocal = new THREE.Vector3();
    let camSeen = false;
    shell.onBeforeRender = (r, s, camera) => { if (camera.isPerspectiveCamera && kit.isView(camera)) { camera.getWorldPosition(camWorld); camSeen = true; } };

    // A pose of the helmet: centre, radius, orientation. Pure in (tm, k).
    const eul = new THREE.Euler(0, 0, 0, 'YXZ'), qT = new THREE.Quaternion(), vT = new THREE.Vector3();
    const ring = Array.from({ length: 16 }, (_, j) => new THREE.Vector3(Math.cos(j / 16 * Math.PI * 2) * 0.9, -1.2, Math.sin(j / 16 * Math.PI * 2) * 0.9));
    function pose(tm, k, o) {
      const hk = 1 - k, a = awayK(k), yk = yankAt(tm);
      const R = Rt(tm);
      let x = Xt(tm), z = Zt(tm) - 0.065 * yk;
      const aimYaw = Math.max(-0.5, Math.min(0.5, Math.atan2(camLocal.x - x, camLocal.z - z)));
      const yaw = lerp(-0.55, aimYaw, FACE(tm)) + 0.06 * (M.heave(tm, 3, 2.7) - 0.5);
      const pitch = lerp(0.1, -0.08, FACE(tm)) - 0.22 * yk + 0.05 * (M.heave(tm, 4, 2.2) - 0.5);
      const roll = 0.07 * (M.heave(tm, 5, 3.1) - 0.5) - 0.05 * yk;
      let y = FLOOR + 1.2 * R + LIFT(tm) + 0.012 * (M.heave(tm, 6, 1.9) - 0.5);
      o.R = lerp(R, R_STATIC, a);
      o.c.set(lerp(x, C_STATIC.x, a), lerp(y, FLOOR + 1.2 * R_STATIC + 0.02, a), lerp(z, C_STATIC.z, a));
      o.yaw = lerp(yaw, S_YAW, a); o.pitch = lerp(pitch, S_PITCH, a); o.roll = lerp(roll, S_ROLL, a);
      o.q.setFromEuler(eul.set(o.pitch, o.yaw, o.roll));
      // stand clear of the floor: the shell's bottom and the collar's rim
      let low = o.c.y - o.R;
      for (const p of ring) low = Math.min(low, o.c.y + vT.copy(p).applyQuaternion(o.q).y * o.R);
      if (low < FLOOR + 0.006) o.c.y += FLOOR + 0.006 - low;
      o.yk = yk * hk;
      return o;
    }
    const mkPose = () => ({ c: new THREE.Vector3(), q: new THREE.Quaternion(), R: 0.1, yaw: 0, pitch: 0, roll: 0, yk: 0 });
    const H = mkPose(), Hh = mkPose();

    // ---- tentacles
    const AZ = Array.from({ length: LEGS }, (_, i) => (i / LEGS) * Math.PI * 2 + Math.PI / 6);
    const rootLocal = AZ.map((a) => new THREE.Vector3(Math.cos(a) * 0.8, -1.2, Math.sin(a) * 0.8));
    const outLocal = AZ.map((a) => new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    const GAIT = [[0.44, 0.07], [0.5, 0.31], [0, 0], [0.52, 0.2], [0, 0], [0, 0]];   // walkers: period, phase
    const LEAD = 0.22, SWING = 0.2;
    const legLen = (R) => 0.17 + 0.85 * R;
    const outOf = (i, o, out) => out.copy(outLocal[i]).applyQuaternion(o.q).setY(0).normalize();
    const rootOf = (i, o, out) => out.copy(rootLocal[i]).multiplyScalar(o.R).applyQuaternion(o.q).add(o.c);
    const homeOf = (i, o, out) => {
      outOf(i, o, vT); const reach = 0.9 * o.R + 0.15;
      out.set(o.c.x + vT.x * reach, FLOOR + T_LEG * 0.5, Math.min(-0.04, o.c.z + vT.z * reach));
      return kit.keepOut(out, T_LEG * 0.5);
    };
    const tip = (u) => T_LEG * (1 - 0.68 * u);
    const PA = new THREE.Vector3(), PB = new THREE.Vector3(), PC = new THREE.Vector3(), PD = new THREE.Vector3();
    const bez = (st, a, b, c, d) => {
      for (let j = 0; j < RINGS; j++) {
        const u = j / (RINGS - 1), s = 1 - u;
        st.pts[j].set(0, 0, 0).addScaledVector(a, s * s * s).addScaledVector(b, 3 * s * s * u).addScaledVector(c, 3 * s * u * u).addScaledVector(d, u * u * u);
      }
    };
    // a free tentacle: from the root along dir, bending by bend(u) radians per unit length about the
    // horizontal axis across it (positive curls up and outward) and by side(u) about the vertical
    const dirV = new THREE.Vector3(), axV = new THREE.Vector3(), qq = new THREE.Quaternion();
    const free = (pts, p0, d0, len, bend, side) => {
      const ds = len / (RINGS - 1), du = 1 / (RINGS - 1);
      pts[0].copy(p0); dirV.copy(d0).normalize();
      for (let j = 1; j < RINGS; j++) {
        const u = (j - 0.5) / (RINGS - 1);
        axV.crossVectors(dirV, UP); if (axV.lengthSq() < 1e-8) axV.set(1, 0, 0); axV.normalize();
        dirV.applyQuaternion(qq.setFromAxisAngle(axV, bend(u) * du)).applyQuaternion(qq.setFromAxisAngle(UP, side(u) * du)).normalize();
        pts[j].copy(pts[j - 1]).addScaledVector(dirV, ds);
      }
    };
    const tmpPts = Array.from({ length: RINGS }, () => new THREE.Vector3());
    const mixInto = (pts, w) => { if (w <= 0) return; for (let j = 0; j < RINGS; j++) pts[j].lerp(tmpPts[j], w); };
    // the boards' near face, or a stand-in before the measure exists
    const boardAt = (y, z, r, out) => {
      const f = kit.fold;
      if (f && f.x1 - f.x0 > 1e-4) return out.set(f.x1 + r, y, Math.max(f.z0 + 0.03, Math.min(f.z1 - 0.03, z)));
      return out.set(-w2 + 0.15 + r, y, Math.min(-0.05, z));
    };
    // keep tubes clear of the stack without folding them round its corner (it sinks when pressed)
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
    // over the lip and down the face, gripping and easing as the helmet breathes
    const reachPose = (tm, st) => {
      const grip = 0.5 + 0.5 * Math.sin(tm * 2.1 + 1);
      const lipX = Math.max(-w2 + 0.1, Math.min(w2 - 0.1, H.c.x + 0.06));
      PB.copy(r0).add(v.set(0, -0.02, 0.16 * legLen(H.R))); PC.set(lipX, FLOOR + 0.07, 0.03 + 0.01 * grip); PD.set(lipX + 0.02, FLOOR - 0.05 - 0.03 * grip, 0.03 + 0.012 * grip);
      bez(st, r0, PB, PC, PD);
    };
    const limpArr = Array.from({ length: LEGS }, () => Array.from({ length: RINGS }, () => new THREE.Vector3()));
    const curlT = M.track([[0, 0.05], [0.3, 0.05], [1.75, 1, 'jhk'], [STOP, 0.95], [2.2, 0.9], [2.58, 0.15, 'creep'], [YANK[0], 0.15], [YANK[0] + 0.1, 0.95, 'lunge'], [YANK[1], 0.55, 'smooth'], [YANK[1] + 0.1, 1, 'lunge'], [3.9, 0.35, 'creep']]);
    const TIPLEAD = 0.12, DRAG = 0.3;
    const lagPts = Array.from({ length: RINGS }, () => new THREE.Vector3());
    const dD = new THREE.Vector3(), F1 = new THREE.Vector3();
    const LIMP = [0.25, -0.35, 0.45, -0.3, 0.2, -0.4];   // the side curl each lies in when it is still

    // ---- eyes
    const portDir = PORTS.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
    const portQ = portDir.map((d) => lookQ(d, new THREE.Quaternion()));
    const portS0 = PORTS.map(([, , , f]) => Math.sqrt(1 - f * f));
    const portR = PORTS.map(([, , , f]) => f);
    const AWAY_L = new THREE.Vector3(-0.9, 0.7, -0.3);
    const LOOK_STATIC = new THREE.Vector3(0.12, 0.28, 1).normalize();
    const eyeC = Array.from({ length: P }, () => new THREE.Vector3());    // root space, for probes and checks
    const pupilW = Array.from({ length: P }, () => new THREE.Vector3());
    const eyeOpen = new Float32Array(P), eyeR = new Float32Array(P);
    const sc = new THREE.Vector3(), ql = new THREE.Quaternion(), qi = new THREE.Quaternion(), qx = new THREE.Quaternion(), qc = new THREE.Quaternion();
    const lv = new THREE.Vector3(), lw = new THREE.Vector3(), ec = new THREE.Vector3();
    const clampTo = (axis, d, max) => {
      const a = axis.angleTo(d);
      if (a <= max) return d;
      qx.setFromUnitVectors(axis, d);
      return d.copy(axis).applyQuaternion(qc.identity().slerp(qx, max / a));
    };
    // rims and glass never move in the helmet's frame
    for (let i = 0; i < P; i++) {
      const r = portR[i], s0 = portS0[i];
      rims.setMatrixAt(i, m4.compose(lv.copy(portDir[i]).multiplyScalar(s0), portQ[i], sc.set(r, r, r)));
    }
    rims.instanceMatrix.needsUpdate = true;

    // ---- sound: a cue the frame a pose changes, never in the static pose or a wake
    let prevZ = -1, prevT = -1, prevK = -1, now = 0, lastName = '', lastAt = -1, lastTick = -1;
    const prevTap = new Float32Array(LEGS);
    const said = [];   // cue times in the last second: at most 7, snaps always heard
    function say(name, o) {
      if (name !== 'scrape' && name === lastName && now === lastAt) return;
      if (name === 'tick') { if (now - lastTick < 0.14 && now >= lastTick) return; lastTick = now; }
      if (name !== 'scrape') {
        while (said.length && (said[0] > now || now - said[0] >= 1)) said.shift();
        if (said.length >= (name === 'snap' ? 7 : 6)) return;
        said.push(now);
      }
      lastName = name; lastAt = now;
      kit.cue(name, o);
    }

    let woke = null, heldWoke = null;
    // the pointer while it performs: a held aim point, re-aimed in a three-frame cut once it has moved and the
    // hold is up (as day 1); the eyes look at it instead of you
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
    const lwS = new THREE.Vector3();
    const aimF = kit.follow({ hold: 0.5, cut: 0.7, rate: 0.9 });
    const g = new THREE.Vector3();
    const ANCHOR = new THREE.Vector3(0.2, 0.2, -D + T_HOSE + 0.006);
    const v = new THREE.Vector3(), w = new THREE.Vector3(), r0 = new THREE.Vector3(), o0 = new THREE.Vector3(), F = new THREE.Vector3(), F0 = new THREE.Vector3();
    const nrm = new THREE.Vector3(), side = new THREE.Vector3(), tg = new THREE.Vector3();

    const pt = (p, r) => [p.x, p.y, p.z, r];
    const legProbe = (i) => () => [0.1, 0.25, 0.4, 0.7, 1].map((u) => { const j = Math.round(u * (RINGS - 1)); return pt(legs.strands[i].pts[j], legs.strands[i].rad[j]); });
    root.userData.parts = [
      { name: 'helmet', group: 'helmet', objects: [shell, collar, rims, glass], probe: () => [pt(H.c, H.R)] },
      { name: 'hose', group: 'hose', objects: [hose], probe: () => [4, 12, 20, 28, 36].map((j) => pt(hose.strands[0].pts[j], T_HOSE)) },
      ...ROLE.map((role, i) => ({ name: `${role} ${i + 1}`, group: `leg ${i + 1}`, objects: i ? [] : [legs, suckers], probe: legProbe(i) })),
      { name: 'front eye', group: 'eyes', objects: [eyes, irises, pupils], probe: () => [pt(pupilW[FRONT], eyeOpen[FRONT] > 0 ? eyeR[FRONT] * 0.3 : 0)] },
      { name: 'ring eyes', group: 'eyes', objects: [], probe: () => [1, 3, 4].map((i) => pt(pupilW[i], eyeOpen[i] > 0 ? eyeR[i] * 0.3 : 0)) },
      { name: 'late eye', group: 'eyes', objects: [], probe: () => [pt(pupilW[LATE], eyeOpen[LATE] > 0 ? eyeR[LATE] * 0.3 : 0)] },
    ];

    function update(s) {
      const staticPose = s.phase === 'static';
      const t = staticPose ? 0 : s.t;
      // a replay runs the settle backwards out of the clicked form, the woken look fading with it
      const fs = staticPose ? 0 : (s.fromStatic || 0);
      const k = staticPose ? 1 : Math.max(s.settle, fs);
      if (staticPose) heldWoke = woke ? { yaw: woke.yaw, pitch: woke.pitch } : null;
      const hk = 1 - k;
      const perform = !staticPose && !woke;
      const cue = perform && k < 1 ? say : null;
      const tz = fz(t), th = staticPose ? 0 : fz(t - LAG);
      const aim = perform ? pointerAim(s, tz) : null;
      now = t;
      if (t < prevT) { prevZ = -1; prevT = -1; prevK = -1; prevTap.fill(0); }
      const crossed = (at) => prevZ >= 0 && prevZ < at && tz >= at;
      const crossedK = (at) => prevK >= 0 && prevK < at && k >= at;
      const room = perform && kit.interior ? kit.interior : null;
      if (camSeen) { camLocal.copy(camWorld); root.updateWorldMatrix(true, false); root.worldToLocal(camLocal); }
      else camLocal.set(0.4, 0.5, 7);

      // ---- the helmet, thick and late; the yank and the lean push it on the boards
      pose(th, k, H);
      const lean = clamp01((tz - 2.6) / 0.6) * hk;
      kit.keepOut(H.c, H.R * 1.12, perform ? 0.3 + 0.5 * H.yk + 0.3 * lean : 0);
      body.position.copy(H.c); body.quaternion.copy(H.q); body.scale.setScalar(H.R);
      const limp = E.smooth(clamp01((k - 0.04) / 0.55));
      const L = legLen(H.R);

      // ---- tentacles, each on its own business. Each is posed twice, now and a moment ago, and the two
      // blended down its length: the tip is on the present and the thick of it follows
      for (let i = 0; i < LEGS; i++) {
        const st = legs.strands[i], role = ROLE[i];
        rootOf(i, H, r0); outOf(i, H, o0);
        const dDown = dD.copy(o0).multiplyScalar(0.55).add(v.set(0, -1, 0)).normalize();
        // the limp pose everything goes to: out along the floor, lying in a side curl
        const limpPts = limpArr[i];
        free(limpPts, r0, v.copy(o0).multiplyScalar(0.6).add(nrm.set(0, -0.8, 0)), L, (u) => (u < 0.3 ? 3.3 : 0), () => LIMP[i] * 2.5);
        let tapK = 0, footDown = false;
        for (let pass = 0; pass < 2; pass++) {
          const tm = pass ? tz : Math.max(0, tz - TIPLEAD), pts = pass ? st.pts : lagPts, sp = { pts };
          if (role === 'walk' || (role === 'reach' && tm < REACH1)) {
            // a step reaches for where the body will be, along a lifted arc; standing, the foot drags after it
            const [per, ph] = GAIT[i];
            const n = Math.floor((tm - ph) / per), tA = n * per + ph;
            homeOf(i, pose(tA + LEAD, k, Hh), F);
            homeOf(i, pose(tA - per + LEAD, k, Hh), F0);
            homeOf(i, pose(tA, k, Hh), F1);
            F0.lerp(F1, DRAG);
            const u = clamp01((tm - tA) / SWING), e = E.smooth(u), span = F0.distanceTo(F);
            homeOf(i, pose(tm, k, Hh), F1);
            F.lerp(F1, DRAG * E.smooth(clamp01((tm - tA - SWING) / (per - SWING))));
            F.lerpVectors(F0, F, e); F.y += 0.06 * Math.sin(Math.PI * e) * Math.max(0.35, Math.min(1, span * 12));
            kit.keepOut(clearStack(F, tip(1)), tip(1), perform && pass ? 0.4 : 0);
            if (pass) footDown = u >= 1 && prevZ >= 0 && prevZ < tA + SWING;
            PA.copy(r0); PB.copy(r0).addScaledVector(o0, 0.38 * L).addScaledVector(UP, 0.05);
            PC.copy(F).addScaledVector(UP, 0.56 * L).addScaledVector(o0, 0.1 * L); PD.copy(F);
            bez(sp, PA, PB, PC, PD);
            if (role === 'reach') {
              // it lifts out of its stride and goes over the lip
              const rk = E.smooth(clamp01((tm - REACH0) / (REACH1 - REACH0)));
              if (rk > 0) { reachPose(tm, { pts: tmpPts }); mixInto(pts, rk); }
            } else if (i === 0) {
              // the front one leaves off walking and reaches out at you, the tip feeling the air
              const rk = E.smooth(clamp01((tm - 2.3) / 0.6)) * (1 - E.smooth(clamp01((tm - 3.55) / 0.5)));
              if (rk > 0) {
                w.copy(camLocal).sub(r0).setY(0).normalize().lerp(o0, 0.35).normalize().addScaledVector(UP, 0.25);
                free(tmpPts, r0, w, L * 1.05, (u) => -0.9 + 3.2 * u * Math.sin(tm * 2.7 + 0.8), (u) => 1.6 * u * Math.sin(tm * 1.9 + 2));
                mixInto(pts, rk);
              }
            }
          } else if (role === 'reach') {
            reachPose(tm, sp);
          } else if (role === 'probe') {
            // hangs and swings, then taps the boards: a strike, a held press, a slow recoil
            const sw = Math.sin(tm * 2.4) * 0.6;
            free(pts, r0, dDown, L, (u) => 1.6 + 1.4 * sw * u, (u) => sw * 1.5 * u);
            if (tm >= PROBE0 - 0.25) {
              const on = E.smooth(clamp01((tm - PROBE0 + 0.25) / 0.3));
              const tk = Math.abs(M.yank(tm, 23, { every: 0.62, chance: 0.85, hit: 0.07, hold: 0.12, back: 0.38, from: PROBE0 }));
              if (pass) tapK = tk;
              boardAt(H.c.y - 0.6 * H.R, H.c.z + 0.04, tip(1), F);
              F0.copy(r0).addScaledVector(o0, 0.55 * L).addScaledVector(UP, -0.25 * L);
              F.x -= 0.012;                                              // presses a little into the give
              v.lerpVectors(F0, F, tk);
              PB.copy(r0).addScaledVector(o0, 0.3 * L).addScaledVector(UP, -0.12 * L);
              PC.copy(v).addScaledVector(w.copy(r0).sub(v).setY(0).normalize(), 0.24 * L).addScaledVector(UP, -0.1 * L);
              bez({ pts: tmpPts }, r0, PB, PC, v);
              mixInto(pts, on);
            }
          } else if (role === 'flap') {
            // trails behind, beating slowly, the tip ahead of the rest
            const ph = tm * 2 * Math.PI * 0.62;
            free(pts, r0, w.copy(o0).multiplyScalar(0.85).add(v.set(0, -0.5, 0)), L,
              (u) => 1.4 + 4.2 * u * Math.sin(ph + 0.6 * u), (u) => 2.6 * u * Math.sin(ph * 0.8 + 0.5 * u + 1.3));
          } else {
            // curls from the tip in, uncurls, and snaps tight again when the hose is yanked
            const c = curlT(tm);
            free(pts, r0, dDown, L, (u) => 0.6 + c * 9 * clamp01((u - (1 - 0.62 * c)) / 0.14), (u) => 0.5 * Math.sin(tm * 1.7) * u);
          }
        }
        const pts = st.pts;
        for (let j = 1; j < RINGS; j++) { const u = j / (RINGS - 1); pts[j].lerpVectors(lagPts[j], pts[j], u * u); }
        // and limp as it settles
        for (let j = 0; j < RINGS; j++) pts[j].lerp(limpPts[j], limp);
        for (let j = 0; j < RINGS; j++) {
          const u = j / (RINGS - 1);
          st.rad[j] = tip(u) * (H.R / 0.2 * 0.35 + 0.65);
          if (j > 0) kit.keepOut(clearStack(pts[j], st.rad[j]), st.rad[j], role === 'probe' && perform ? 0.6 * tapK : 0);
        }
        // contact: the feet land, the probe raps, the trailing tip drags
        if (footDown) { cue?.('tick', { p: pts[RINGS - 1], strength: 0.14, bulk: 0.2 }); room?.touch(pts[RINGS - 1], 0.4, st.rad[RINGS - 1]); }
        if (role === 'probe') {
          if (tapK > 0.5 && prevTap[i] <= 0.5) cue?.('thud', { p: pts[RINGS - 1], strength: 0.3, bulk: 0.1 });
          if (perform) prevTap[i] = tapK;
        }
        if (role === 'flap' && room && pts[RINGS - 1].y < FLOOR + st.rad[RINGS - 1] + 0.004) room.touch(pts[RINGS - 1], 0.25, st.rad[RINGS - 1]);
        // suckers down the inside of the curl, from a third of the way out
        side.copy(o0).cross(UP).normalize();
        for (let m = 0; m < SUCK; m++) {
          const j = Math.round((0.32 + 0.62 * m / (SUCK - 1)) * (RINGS - 1));
          tg.copy(pts[Math.min(RINGS - 1, j + 1)]).sub(pts[j - 1]).normalize();
          nrm.crossVectors(tg, side).normalize();
          if (nrm.dot(v.copy(H.c).sub(pts[j])) < 0) nrm.negate();
          const rr = st.rad[j];
          w.copy(pts[j]).addScaledVector(nrm, rr * 0.82);
          suckers.setMatrixAt(i * SUCK + m, m4.compose(w, lookQ(nrm, ql), sc.set(rr * 0.5, rr * 0.5, rr * 0.36)));
        }
      }
      // neighbours never pass through one another: the later one gives way
      for (let a = 0; a < LEGS; a++) {
        const A = legs.strands[a], B = legs.strands[(a + 1) % LEGS];
        for (let jb = 3; jb < RINGS; jb++) for (let ja = 3; ja < RINGS; ja++) {
          const need = A.rad[ja] + B.rad[jb] + 0.003, d = B.pts[jb].distanceTo(A.pts[ja]);
          if (d < need && d > 1e-6) { B.pts[jb].sub(A.pts[ja]).multiplyScalar(need / d).add(A.pts[ja]); kit.keepOut(B.pts[jb], B.rad[jb]); }
        }
      }
      legs.update(); suckers.instanceMatrix.needsUpdate = true;

      // ---- the hose: from the back of the helmet into the dark behind the door; taut when yanked
      {
        const st = hose.strands[0];
        const h0 = PA.set(0, 0.35, -0.94).multiplyScalar(H.R * 0.97).applyQuaternion(H.q).add(H.c);
        const back = v.set(0, 0.25, -1).normalize().applyQuaternion(H.q);
        PB.copy(h0).addScaledVector(back, 0.18);
        PC.copy(ANCHOR).add(w.set(0, -0.04, 0.22));
        for (let j = 0; j < HOSE_R; j++) {
          const u = j / (HOSE_R - 1), a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, cc = 3 * (1 - u) * u * u, d = u ** 3;
          const p = st.pts[j].set(0, 0, 0).addScaledVector(h0, a).addScaledVector(PB, b).addScaledVector(PC, cc).addScaledVector(ANCHOR, d);
          // what moves it comes from the dark end: each ring a little later than the one behind it
          const tr = staticPose ? 0 : tz - 0.3 * (1 - u);
          const taut = clamp01(yankAt(tr) * hk * 1.6);
          const sag = 0.13 * (1 - taut) * hk + 0.04 * k;
          const bump = Math.sin(Math.PI * u);
          p.y -= (sag + 0.03 * (M.heave(tr, 8, 1.7) - 0.5) * hk) * bump; p.x += 0.05 * (M.heave(tr, 9, 2.3) - 0.5) * hk * bump;
          if (j > 2) kit.keepOut(clearStack(p, T_HOSE), T_HOSE);
          st.rad[j] = T_HOSE * Math.min(1, 0.7 + u * 6);
        }
        hose.update();
      }

      // ---- eyes: dark glass until they all press up to it at once; the last comes late, looking away
      const close = M.snap(k, 0.03, 0.06, 2);
      qi.copy(H.q).invert();
      for (let i = 0; i < P; i++) {
        const r = portR[i], s0 = portS0[i], dir = portDir[i];
        let open = staticPose ? 0 : M.snap(tz, i === LATE ? LATE_IN : EYES, 0.1, 3);
        if (i === FRONT) open = Math.max(open, close);          // the front eye stays
        else open *= 1 - close;
        eyeOpen[i] = open;
        const re = 0.92 * r;
        eyeR[i] = re * H.R;
        ec.copy(dir).multiplyScalar(s0 - lerp(1.6, 0.62, open) * r);
        eyes.setMatrixAt(i, m4.compose(ec, portQ[i], sc.setScalar(open > 0 ? re : 0)));
        glass.setMatrixAt(i, m4.compose(lv.copy(dir).multiplyScalar(s0), portQ[i], sc.set(r * 0.96, r * 0.96, open > 0.6 ? 0 : r * 0.22)));
        eyeC[i].copy(ec).multiplyScalar(H.R).applyQuaternion(H.q).add(H.c);
        // where it looks, in the helmet's frame, never further than the glass allows
        const wk = woke || (fs > 0 ? heldWoke : null);
        if (staticPose || woke || fs > 0) {
          lwS.copy(LOOK_STATIC);
          if (wk) lwS.applyEuler(eul.set(-wk.pitch * (woke ? 1 : fs), wk.yaw * (woke ? 1 : fs), 0, 'YXZ'));
          lwS.applyQuaternion(qi);
        }
        if (staticPose || woke) lw.copy(lwS);
        else {
          lw.copy(camLocal).sub(eyeC[i]).normalize();
          if (aim && aim.w > 0) lw.lerp(lv.copy(aim.p).sub(eyeC[i]).normalize(), aim.w).normalize();
          lw.applyQuaternion(qi);
          if (i === LATE) { lv.copy(AWAY_L).normalize(); lw.lerp(lv, 1 - M.snap(tz, LATE_TURN, 0.08, 3)).normalize(); }
          if (fs > 0) lw.lerp(lwS, fs).normalize();
        }
        clampTo(dir, lw, 0.42);
        lookQ(lw, ql);
        const on = open > 0 ? 1 : 0;
        lv.copy(ec).addScaledVector(lw, re * 0.9);
        irises.setMatrixAt(i, m4.compose(lv, ql, sc.set(re * 0.52 * on, re * 0.52 * on, re * 0.2 * on)));
        lv.copy(ec).addScaledVector(lw, re * 0.985);
        pupils.setMatrixAt(i, m4.compose(lv, ql, sc.set(re * 0.42 * on, re * 0.07 * on, re * 0.08 * on)));
        pupilW[i].copy(lv).multiplyScalar(H.R).applyQuaternion(H.q).add(H.c);
      }
      eyes.instanceMatrix.needsUpdate = true; glass.instanceMatrix.needsUpdate = true;
      irises.instanceMatrix.needsUpdate = true; pupils.instanceMatrix.needsUpdate = true;

      // ---- the room: the hose hauls on the dark behind; sound
      if (room) for (const Y of YANK) if (tz >= Y && tz < Y + 0.12) room.touch(ANCHOR, 0.7, T_HOSE);
      if (cue) {
        if (crossed(L1 + LAG) || crossed(L2 + LAG)) cue('creak', { p: H.c, strength: 0.4, bulk: 0.6 });
        if (crossed(L1 + 0.12 + LAG) || crossed(L2 + 0.12 + LAG)) cue('thud', { p: H.c, strength: 0.45, bulk: 0.6 });
        if (crossed(STOP)) cue('thud', { p: H.c, strength: 0.8, bulk: 0.85 });
        if (crossed(REACH1)) cue('creak', { p: legs.strands[1].pts[RINGS - 1], strength: 0.3, bulk: 0.2 });
        if (crossed(EYES)) cue('wet', { p: H.c, strength: 0.55, bulk: 0.25 });
        if (crossed(LATE_IN)) cue('wet', { p: eyeC[LATE], strength: 0.3, bulk: 0.08 });
        if (crossed(LATE_TURN)) cue('tick', { p: eyeC[LATE], strength: 0.28, bulk: 0.05 });
        for (const Y of YANK) if (crossed(Y)) { cue('snap', { p: hose.strands[0].pts[20], strength: 0.5, bulk: 0.35 }); cue('creak', { p: H.c, strength: 0.4, bulk: 0.6 }); }
        // the yank reaches the near end of the hose a moment later
        for (const Y of YANK) if (crossed(Y + 0.15)) cue('tick', { p: hose.strands[0].pts[8], strength: 0.3, bulk: 0.3 });
        if (crossedK(0.03)) cue('wet', { p: H.c, strength: 0.3, bulk: 0.15 });
        for (let i = 0; i < 3; i++) if (crossedK(0.12 + 0.8 * i / 3)) cue('creak', { p: hose.strands[0].pts[30], strength: 0.3, bulk: 0.5 });
        if (fs === 0 && k > 0.12 && k < 0.94) cue('scrape', { p: H.c, strength: 0.2, bulk: 0.5 });
      }
      if (perform) { prevZ = tz; prevT = t; prevK = k; }
    }

    // Own parts: tentacle against tentacle, hose and tentacles against the helmet, hose against tentacles.
    root.userData.selfCheck = () => {
      let pen = -1, info = '';
      const f3 = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
      const hit = (a, ra, b, rb, what) => { const d = ra + rb - a.distanceTo(b); if (d > pen) { pen = d; info = `${what} (${f3(a)}) (${f3(b)})`; } };
      const S = legs.strands, hs = hose.strands[0];
      for (let a = 0; a < LEGS; a++) for (let b = a + 1; b < LEGS; b++) for (let i = 2; i < RINGS; i++) for (let j = 2; j < RINGS; j++)
        hit(S[a].pts[i], S[a].rad[i], S[b].pts[j], S[b].rad[j], `leg ${a + 1} x leg ${b + 1}`);
      for (let a = 0; a < LEGS; a++) for (let i = 3; i < RINGS; i++) {
        hit(S[a].pts[i], S[a].rad[i], H.c, H.R, `leg ${a + 1} x helmet`);
        for (let j = 0; j < HOSE_R; j += 2) hit(S[a].pts[i], S[a].rad[i], hs.pts[j], hs.rad[j], `leg ${a + 1} x hose`);
      }
      for (let j = 6; j < HOSE_R; j++) hit(hs.pts[j], hs.rad[j], H.c, H.R, 'hose x helmet');
      return { pen, info };
    };

    return {
      root,
      update,
      // the static form, re-posed with the pointer's pull: the front eye follows it
      look(s) {
        g.copy(s.pointer).sub(C_STATIC).normalize();
        const a = aimF.update(Math.max(-0.5, Math.min(0.5, Math.atan2(g.x, g.z))), Math.max(-0.35, Math.min(0.35, Math.asin(Math.max(-1, Math.min(1, g.y))))), s);
        woke = { yaw: a.yaw, pitch: a.pitch };
        try { update({ phase: 'static', settle: 1, t: 0, dt: s.dt, cavity: s.cavity }); } finally { woke = null; }
      },
    };
  },
};
