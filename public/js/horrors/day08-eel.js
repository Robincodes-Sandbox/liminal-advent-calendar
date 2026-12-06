/* Day 8: the long one. A segmented eel lies in an S on the floor of the tray, and its eight eyes
 * crack open a pair at a time. Its body slides out over the sill at a dead even speed, like a thing
 * drawn on a line, while its head is yanked sideways now and then by something else. Out in front
 * of the box it gathers, then rears into a tall curve and stops dead, and back in the box the tip of
 * its tail lifts in a few frames to point the same way. Six of its eyes search the room in quick
 * jumps; the last pair never leave the viewer. Its neck is suddenly longer and its head tilted, and
 * it draws back along its own track on held frames, still watching. Its bends brush the folded door
 * as they pass. Static form: coiled small on the tray floor, head resting on the coil, eyes sunk shut. */

const ROWS = 161;          // body samples, head to tail
const LEN = 4.15;          // body length while present
const RAD = 0.1;           // body radius at its widest
const LIGHTS = 22;         // glowing dots down each flank
const EYES = 10;           // five a side, red, blinking down the head in series

/* A tube swept through given points (not control points) with a radius per row, oriented by an
 * up hint so the back stays the back. Normals follow the taper. Writes in place, no allocation. */
function sweep(kit, material, { segments, radial, vScale = 1 }) {
  const { THREE } = kit;
  const rows = segments + 1, cols = radial + 1;
  const pos = new Float32Array(rows * cols * 3), nor = new Float32Array(rows * cols * 3), uvs = new Float32Array(rows * cols * 2);
  const index = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    uvs[(i * cols + j) * 2] = j / radial; uvs[(i * cols + j) * 2 + 1] = (i / segments) * vScale;
    if (i < segments && j < radial) { const a = i * cols + j, b = a + cols; index.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(index);
  const m = kit.mesh(g, material);
  m.frustumCulled = false;
  const T = [], N = [], B = [], q = new THREE.Quaternion();
  for (let i = 0; i < rows; i++) { T.push(new THREE.Vector3()); N.push(new THREE.Vector3()); B.push(new THREE.Vector3()); }
  const cs = [], sn = [];
  for (let j = 0; j < cols; j++) { cs.push(Math.cos((j / radial) * Math.PI * 2)); sn.push(Math.sin((j / radial) * Math.PI * 2)); }
  m.T = T; m.N = N; m.B = B;
  /** P: rows Vector3s; R: rows radii; up: a hint for N. */
  m.set = (P, R, up) => {
    for (let i = 0; i < rows; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(segments, i + 1)];
      T[i].subVectors(b, a); if (T[i].lengthSq() < 1e-14) T[i].set(0, 0, 1); T[i].normalize();
    }
    // the first normal from the up hint, then carried along so a loop keeps its back outward
    N[0].copy(up).addScaledVector(T[0], -up.dot(T[0]));
    if (N[0].lengthSq() < 1e-8) N[0].set(1, 0, 0).addScaledVector(T[0], -T[0].x);
    N[0].normalize(); B[0].crossVectors(T[0], N[0]);
    for (let i = 1; i < rows; i++) {
      q.setFromUnitVectors(T[i - 1], T[i]);
      N[i].copy(N[i - 1]).applyQuaternion(q).addScaledVector(T[i], -N[i].dot(T[i])).normalize();
      B[i].crossVectors(T[i], N[i]);
    }
    for (let i = 0; i < rows; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(segments, i + 1);
      const slope = (R[i1] - R[i0]) / Math.max(1e-6, P[i1].distanceTo(P[i0]));
      for (let j = 0; j < cols; j++) {
        const k = (i * cols + j) * 3, c = cs[j], s = sn[j];
        const nx = N[i].x * c + B[i].x * s, ny = N[i].y * c + B[i].y * s, nz = N[i].z * c + B[i].z * s;
        pos[k] = P[i].x + nx * R[i]; pos[k + 1] = P[i].y + ny * R[i]; pos[k + 2] = P[i].z + nz * R[i];
        let ox = nx - T[i].x * slope, oy = ny - T[i].y * slope, oz = nz - T[i].z * slope;
        const l = Math.hypot(ox, oy, oz) || 1;
        nor[k] = ox / l; nor[k + 1] = oy / l; nor[k + 2] = oz / l;
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  };
  return m;
}

// The performance, in seconds of s.t (docs/MOTION.md):
const OUT_AT = 0.3;        // starts to slide, as the last of its eyes crack open
const OUT_END = 2.05;      // even slide out ends here...
const REAR_AT = 2.4;       // ...and the last of it is a strike up into the arc, a dead stop
const TAIL_AT = 2.68;      // the stop breaks: back in the box the tip of its tail lifts
const GLITCH_AT = 2.85;    // the neck is suddenly longer and the head tilted
const BACK_AT = 3.0;       // draws back
const BACK_END = 4.75;     // in the box again

export default {
  name: 'The long one',
  presentFor: 5,
  // a replay starts as the eyes crack open, out of the coil it was clicked in (s.fromStatic)
  replayFrom: 0.02,

  build(kit) {
    const { THREE, PALETTE, smooth, clamp01, lerp, cavity, motion: M } = kit;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;

    // Wet all over, as if coated in something luminous and poisonous (Robin, 5 Dec): a glossy dark skin
    // with a sickly green glow coming off it, green-yellow photophores, a fin that glows at its edge.
    const skin = kit.mat('#142529', { rough: 0.1, metal: 0.45, print: 'rows', printScale: 46, emissive: 0.07, glow: '#6CF26A' });
    const lightMat = kit.mat('#D6FF6A', { rough: 0.3, emissive: 1.6, glow: '#B8FF4A' });
    const finMat = kit.mat('#2C5A55', { rough: 0.2, metal: 0.2, side: 'double', print: 'hatch', printScale: 14, emissive: 0.14, glow: '#7DFFB0' });
    const headMat = kit.mat('#1C3238', { rough: 0.12, metal: 0.35, print: 'dots', printScale: 18, emissive: 0.06, glow: '#6CF26A' });
    const scleraMat = kit.mat('#2A0806', { rough: 0.15 });
    const irisMat = kit.mat('#FF2A1A', { rough: 0.2, emissive: 1.8, glow: '#FF3020' });
    const pupilMat = kit.mat(PALETTE.ink, { rough: 0.3 });

    // The track it slides along: an S on the tray floor whose left bend lies against the folded
    // boards, out through the right of the opening (clear of the boards as they sweep across), then a
    // wide arc that rises in front of the box. Arc-length parameterised so the body slides along it.
    const fy = floorY + RAD + 0.012;
    const track = new THREE.CatmullRomCurve3([
      V(0.85, fy, -1.12), V(-0.8, fy, -1.12), V(-0.97, fy, -0.92), V(-0.88, fy, -0.47),
      V(0.75, fy, -0.62), V(0.95, fy, -0.45), V(0.6, fy, -0.28), V(0.22, fy + 0.01, -0.06),
      V(0.05, fy + 0.02, 0.22), V(0.12, fy + 0.03, 0.6),
      V(0.42, -0.24, 0.95), V(0.5, 0.18, 1.18), V(0.32, 0.6, 1.26), V(0.06, 0.88, 1.2), V(-0.12, 0.98, 1.3),
    ], false, 'centripetal');
    track.arcLengthDivisions = 1200;
    const trackLen = track.getLength();
    // where the opening is along the track
    let sDoor = 0;
    { const p = new THREE.Vector3(); for (let k = 0; k <= 400; k++) { track.getPointAt(k / 400, p); if (p.z > -0.08) { sDoor = (k / 400) * trackLen; break; } } }
    const sill = track.getPointAt(sDoor / trackLen, new THREE.Vector3());
    const s0 = sDoor - 0.95;                 // the head starts well inside, on the right
    const reach = trackLen - s0 - 0.02;
    const travel = M.track([[OUT_AT, 0], [OUT_END, reach * 0.84, 'creep'], [REAR_AT, reach, 'strike'],
      [BACK_AT, reach], [BACK_END, 0, 'creep']]);
    // the dead stop: nothing of its own moves from just before the strike lands until the tail lifts
    const gate = (t) => 1 - smooth(REAR_AT - 0.16, REAR_AT - 0.02, t) * (1 - smooth(TAIL_AT, TAIL_AT + 0.2, t));
    // its swimming wave runs on a clock that stops for the dead stop
    const waveT = (t) => t - Math.max(0, Math.min(TAIL_AT - REAR_AT + 0.02, t - REAR_AT + 0.02));
    const off = new Float32Array(ROWS * 2), swy = new Float32Array(ROWS * 3);
    // as its eyes open it lifts its head off the floor of the tray, then lowers it to slide
    const lift = M.track([[0, 0], [0.24, 1, 'smooth'], [0.34, 1], [0.8, 0, 'smooth']]);
    // its head comes round to face you as it rears, keeps watching as it is drawn back, and turns
    // to the track as it gets home
    const rearK = M.track([[OUT_END, 0], [REAR_AT, 1, 'strike'], [BACK_AT + 1.0, 1], [BACK_END - 0.25, 0, 'smooth']]);
    const stretch = M.track([[GLITCH_AT, 0], [GLITCH_AT + 0.034, 1, 'snap'], [BACK_AT + 0.3, 1], [BACK_END - 0.4, 0, 'creep']]);
    const tilt = M.track([[GLITCH_AT, 0], [GLITCH_AT + 0.034, 1, 'snap'], [BACK_AT + 0.6, 1], [BACK_AT + 1.3, 0, 'smooth']]);
    const tailUp = M.track([[TAIL_AT, 0], [TAIL_AT + 0.034, 1, 'snap'], [BACK_AT + 0.15, 1], [BACK_AT + 0.9, 0, 'smooth']]);

    // The static coil: an Archimedean spiral on the tray floor, head at the middle, raised on it.
    const coilC = V(0.05, floorY, -cavity.d * 0.53);
    const sLen = LEN * 0.78, sRad = 0.72;   // shorter and thinner when static
    const coil = [];
    {
      const b = (RAD * sRad * 2.25) / (Math.PI * 2), r0 = 0.1;
      let th = 0, acc = 0, prev = null;
      const pts = [];
      while (acc < sLen + 0.02) {
        const r = r0 + b * th;
        const p = V(coilC.x + Math.cos(th) * r, 0, coilC.z + Math.sin(th) * r);
        if (prev) acc += p.distanceTo(prev);
        pts.push({ p, acc }); prev = p; th += 0.01;
      }
      let k = 0;
      for (let i = 0; i < ROWS; i++) {
        const s = (i / (ROWS - 1)) * sLen;
        while (k < pts.length - 2 && pts[k + 1].acc < s) k++;
        const a = pts[k], c = pts[k + 1], f = clamp01((s - a.acc) / Math.max(1e-6, c.acc - a.acc));
        const v = a.p.clone().lerp(c.p, f);
        v.y = floorY + RAD * sRad * 1.16 + 0.004 + 0.11 * Math.pow(1 - smooth(0, 0.55, s), 1.5);
        coil.push(v);
      }
    }
    // Body radius along it: a neck, the full girth, a long taper to a fine tail.
    const SEGS = 34;
    const radAt = (u) => {
      const girth = RAD * (0.82 + 0.18 * smooth(0, 0.1, u)) * (1 - 0.92 * Math.pow(smooth(0.25, 1, u), 1.2)) + 0.004;
      const seg = Math.pow(Math.abs(Math.sin(u * SEGS * Math.PI)), 0.6);
      return girth * (0.9 + 0.1 * seg);
    };
    const body = sweep(kit, skin, { segments: ROWS - 1, radial: 14 });
    const P = [], R = new Float32Array(ROWS), R0 = new Float32Array(ROWS);
    for (let i = 0; i < ROWS; i++) { P.push(new THREE.Vector3()); R0[i] = radAt(i / (ROWS - 1)); }
    root.add(body);

    // Photophores: a row of small lit dots down each flank.
    const lights = kit.instanced(new THREE.SphereGeometry(1, 10, 8), lightMat, LIGHTS * 2);
    root.add(lights);

    // The fin: one ribbon along the back that grows into a tail fan, scalloped and rippling.
    const finRows = ROWS;
    const finPos = new Float32Array(finRows * 2 * 3), finNor = new Float32Array(finRows * 2 * 3), finUv = new Float32Array(finRows * 2 * 2);
    const finIdx = [];
    for (let i = 0; i < finRows; i++) {
      finUv[i * 4] = i / (finRows - 1); finUv[i * 4 + 1] = 0; finUv[i * 4 + 2] = i / (finRows - 1); finUv[i * 4 + 3] = 1;
      if (i < finRows - 1) { const a = i * 2; finIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const finGeo = new THREE.BufferGeometry();
    finGeo.setAttribute('position', new THREE.BufferAttribute(finPos, 3).setUsage(THREE.DynamicDrawUsage));
    finGeo.setAttribute('normal', new THREE.BufferAttribute(finNor, 3).setUsage(THREE.DynamicDrawUsage));
    finGeo.setAttribute('uv', new THREE.BufferAttribute(finUv, 2));
    finGeo.setIndex(finIdx);
    const fin = kit.mesh(finGeo, finMat);
    fin.frustumCulled = false;
    root.add(fin);
    const finH = (u) => {
      const back = 0.05 * smooth(0.06, 0.2, u) * (1 - smooth(0.7, 0.8, u) * 0.5);
      const tail = 0.17 * smooth(0.78, 1.0, u);
      const scallop = 0.86 + 0.14 * Math.abs(Math.sin(u * Math.PI * 22));
      return (back + tail) * scallop;
    };

    // The head: a flattened lathe, rounded snout, eight eyes in pairs down its top.
    const prof = [];
    const headR = (z) => {
      // z from 0 (neck) to 0.27 (snout)
      const k = z / 0.27;
      return 0.074 + 0.022 * Math.sin(Math.min(1, k * 2.2) * Math.PI * 0.5) * (1 - k) - 0.07 * Math.pow(k, 2.6);
    };
    for (let k = 0; k <= 24; k++) { const z = (k / 24) * 0.27; prof.push(new THREE.Vector2(Math.max(0.0005, k === 24 ? 0 : headR(z)), z)); }
    const headGeo = new THREE.LatheGeometry(prof, 28);
    headGeo.rotateX(Math.PI / 2);
    headGeo.scale(1.12, 0.82, 1);
    const head = new THREE.Group();
    head.add(kit.mesh(headGeo, headMat));
    root.add(head);

    const eyeGeo = new THREE.SphereGeometry(1, 16, 12);
    const discGeo = new THREE.CircleGeometry(1, 20);
    const sclera = kit.instanced(eyeGeo, scleraMat, EYES);
    const iris = kit.instanced(discGeo, irisMat, EYES);
    const pupil = kit.instanced(discGeo, pupilMat, EYES);
    head.add(sclera, iris, pupil);
    const eyes = [];
    for (let e = 0; e < EYES; e++) {
      const pair = e >> 1, side = e & 1 ? 1 : -1;
      const z = 0.2 - pair * 0.038;
      const size = 0.019 - pair * 0.0015;
      const phi = side * (0.78 + pair * 0.1);
      const r = headR(z);
      const out = V(Math.sin(phi) * 1.12, Math.cos(phi) * 0.82, 0.25 - pair * 0.05).normalize();
      eyes.push({ base: V(Math.sin(phi) * r * 1.12, Math.cos(phi) * r * 0.82, z), out, size, blinkAt: 1.1 + e * 0.37 });
    }

    // Two small side fins behind the head.
    const fs = new THREE.Shape();
    fs.moveTo(0, 0); fs.bezierCurveTo(0.05, 0.02, 0.11, 0.0, 0.13, -0.04); fs.bezierCurveTo(0.09, -0.04, 0.05, -0.06, 0, -0.03); fs.lineTo(0, 0);
    const pecGeo = new THREE.ShapeGeometry(fs, 10);
    const pecs = kit.instanced(pecGeo, finMat, 2);
    head.add(pecs);

    // scratch
    const up = V(0, 1, 0), tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), fwd = V(0, 0, 1), view = V(0, 0.4, 7);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), sc = V(1, 1, 1), ZERO = V(0, 0, 0);
    const inv = new THREE.Matrix4(), Z = V(0, 0, 1), lookL = V(0, 0, 0), neckDir = V(0, 0, 0);
    const e1 = new THREE.Euler(), heldQ = new THREE.Quaternion(), probe = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], shove = V(0, 0, 0);
    const cueP = V(0, 0, 0);
    let prevStep = 0, heldFrame = -1, prevT = -1, prevYank = 0, prevGlance = 0, prevGlance2 = 0;
    const woke = { on: false, wake: 0, yaw: 0, pitch: 0 };
    const headAim = kit.follow({ hold: 0.4, cut: 0.7, rate: 1.0 });
    // the form a replay starts from: the head turn and eye openings of the last static or woken call
    const prevHeldQ = new THREE.Quaternion(), fwdT = V(0, 0, 1), fwdS = V(0, 0, 1); let headT = -1;
    const held = { yaw: 0, pitch: 0, wake: 0 }, heldOpen = new Float32Array(EYES);
    // where it looks while it plays: the pointer when it is on the door, else the viewer; followed
    // quickly, so the front pair track the pointer and the head rears towards it
    const aimAt = view.clone(), want = V(0, 0, 0);
    let aimT = -1, staticBuilt = false;

    const rowsP = (list) => () => list.map((i) => [P[i].x, P[i].y, P[i].z, R[i]]);
    root.userData.parts = [
      { name: 'head', objects: [head], probe: () => { tmp2.set(0, 0, 0.2).applyQuaternion(head.quaternion).multiplyScalar(head.scale.x).add(head.position);
        return [[head.position.x, head.position.y, head.position.z, 0.08 * head.scale.x], [tmp2.x, tmp2.y, tmp2.z, 0.04 * head.scale.x]]; } },
      { name: 'neck', objects: [body], probe: rowsP([4, 12, 20, 28]) },
      { name: 'body', objects: [body], probe: rowsP([45, 60, 75, 90]) },
      { name: 'tail', objects: [body, fin], probe: rowsP([115, 130, 145, 160]) },
    ];

    const self = {
      root,
      update(s) {
        const isStatic = s.phase === 'static' || s.settle >= 1;
        const t = s.phase === 'static' ? 0 : s.t;
        // the settle is a withdrawal in held steps into the coil, ending exactly on it
        const kSet = s.phase === 'static' ? 1 : M.steps(s.settle, 10);
        // a replay blends out of the held coil as it starts to move (eyes aside: they still crack open)
        const fs = isStatic ? 0 : (s.fromStatic || 0);
        const k = Math.max(kSet, fs);
        const live = 1 - k, liveE = 1 - kSet;
        const passed = (at) => !isStatic && prevT >= 0 && prevT < at && t >= at;
        const sh = s0 + travel(t) * live;

        // the head is yanked sideways now and then by something that is not the eel
        const gt = gate(t), lf = lift(t) * live;
        const yk = gt * live * M.yank(t, 7, { every: 0.8, chance: 0.75, hit: 0.012, hold: 0.2, back: 0.5, from: OUT_AT + 0.1 });
        const st = stretch(t) * live, up1 = tailUp(t) * live;
        const tailFlick = gt * live * M.yank(t, 23, { every: 1.1, chance: 0.6, hit: 0.04, hold: 0.15, back: 0.4, from: 0.7 });

        const rebuild = !(isStatic && staticBuilt);
        staticBuilt = isStatic;
        if (rebuild) {
        for (let i = 0; i < ROWS; i++) {
          const u = i / (ROWS - 1), sig = u * LEN;
          const ss = Math.max(0, Math.min(trackLen, sh - sig));
          track.getPointAt(ss / trackLen, P[i]);
          // the tip of its tail lifts in a few frames, and flicks
          const f = smooth(0.8, 1, u);
          if (f > 0) { P[i].y += up1 * 0.3 * f * f; P[i].z += up1 * 0.06 * f * f; P[i].x += tailFlick * 0.06 * f * f; }
          if (i < 12) P[i].x += yk * 0.07 * (1 - i / 12) * (1 - i / 12);
          if (i < 24) P[i].y += lf * 0.12 * (1 - i / 24) * (1 - i / 24);
        }
        // a swimming wave runs down it, head to tail, side to side across its track: small at the head
        // and in the box, larger towards the tail
        const wt = waveT(t), wa = live * 0.032 * (0.35 + 0.65 * smooth(0, 0.3, t));
        for (let i = 0; i < ROWS; i++) {
          const u = i / (ROWS - 1);
          off[i * 2] = off[i * 2 + 1] = 0;
          if (wa <= 0) continue;
          const a = P[Math.max(0, i - 1)], b = P[Math.min(ROWS - 1, i + 1)];
          const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
          if (l < 1e-5) continue;
          // (none where it lies in the corner between the folded boards and the wall)
          const w = wa * smooth(-0.75, -0.45, P[i].x) * (0.25 + 0.75 * smooth(0.04, 0.5, u)) * Math.min(1, l / Math.hypot(dx, b.y - a.y, dz) * 1.5) * Math.sin(u * 15 - wt * 6.5);
          off[i * 2] = -dz / l * w; off[i * 2 + 1] = dx / l * w;
        }
        // out of the box it swirls: a corkscrew runs down the body round its own track, wider the further
        // it is from the box, turning on the wave's clock so it holds through the dead stop
        const sw = live * smooth(OUT_AT, OUT_AT + 0.8, t);
        swy.fill(0);
        if (sw > 0) for (let i = 0; i < ROWS; i++) {
          const out = smooth(0.12, 0.55, P[i].z);
          if (out <= 0) continue;
          const a = P[Math.max(0, i - 1)], b = P[Math.min(ROWS - 1, i + 1)];
          tmp.subVectors(b, a); if (tmp.lengthSq() < 1e-10) continue; tmp.normalize();
          tmp2.crossVectors(tmp, up); if (tmp2.lengthSq() < 1e-6) tmp2.set(1, 0, 0); tmp2.normalize();
          const u = i / (ROWS - 1), ph = u * 26 - wt * 7.5, amp = 0.085 * sw * out * (0.5 + 0.5 * smooth(0, 0.15, u));
          const cx = Math.cos(ph) * amp, sy = Math.sin(ph) * amp;
          off[i * 2] += tmp2.x * cx; off[i * 2 + 1] += tmp2.z * cx;
          // the vertical part of the swirl goes straight onto the point
          shove.crossVectors(tmp2, tmp);
          swy[i * 3] = shove.x * sy; swy[i * 3 + 1] = shove.y * sy; swy[i * 3 + 2] = shove.z * sy;
        }
        for (let i = 0; i < ROWS; i++) {
          P[i].x += off[i * 2] + swy[i * 3]; P[i].y += swy[i * 3 + 1]; P[i].z += off[i * 2 + 1] + swy[i * 3 + 2];
          if (k > 0) P[i].lerp(coil[i], k);
          R[i] = R0[i] * lerp(sRad, 1, live);
        }
        // the stretch: the neck is suddenly longer, along the way it already points
        if (st > 0) {
          neckDir.subVectors(P[0], P[14]).normalize();
          for (let i = 0; i < 14; i++) P[i].addScaledVector(neckDir, 0.11 * st * (1 - i / 14));
        }
        // off the boards, the tray and the face; the bend that lies against the folded door presses
        // on it as each length of body passes, and the door gives
        for (let i = 0; i < ROWS; i++) kit.keepOut(P[i], R[i] + 0.012 + finH(i / (ROWS - 1)) * (isStatic ? 0.6 : lerp(0.6, 1, live)), isStatic ? 0 : 0.45 * live);   // the swirl rolls the fin over: keep its full height clear
        body.set(P, R, up);

        // flank lights, two per segment, each on its own slow breath (the one smooth thing about it)
        for (let c = 0; c < LIGHTS; c++) {
          const u = (c + 0.5) / SEGS + 0.06;
          const i = Math.round(u * (ROWS - 1));
          const pulse = 0.8 + 0.2 * live * M.breath(t, c + 1, 2.2);
          const r = R[i] * 0.17 * pulse;
          for (let side = 0; side < 2; side++) {
            const sg = side ? 1 : -1;
            tmp.copy(P[i]).addScaledVector(body.B[i], sg * R[i] * 0.84).addScaledVector(body.N[i], R[i] * 0.42);
            m4.compose(tmp, q.identity(), sc.set(r, r, r));
            lights.setMatrixAt(c * 2 + side, m4);
          }
        }
        lights.instanceMatrix.needsUpdate = true;

        // the fin ribbon
        for (let i = 0; i < ROWS; i++) {
          const u = i / (ROWS - 1);
          const h = finH(u) * lerp(0.55, 1, live);
          const N = body.N[i], Bn = body.B[i];
          const bx = P[i].x + N.x * R[i] * 0.8, by = P[i].y + N.y * R[i] * 0.8, bz = P[i].z + N.z * R[i] * 0.8;
          const o = i * 6;
          finPos[o] = bx; finPos[o + 1] = by; finPos[o + 2] = bz;
          tmp.set(bx + N.x * h, by + N.y * h, bz + N.z * h);
          kit.keepOut(tmp, 0.004);
          finPos[o + 3] = tmp.x; finPos[o + 4] = tmp.y; finPos[o + 5] = tmp.z;
          finNor[o] = finNor[o + 3] = Bn.x; finNor[o + 1] = finNor[o + 4] = Bn.y; finNor[o + 2] = finNor[o + 5] = Bn.z;
        }
        finGeo.attributes.position.needsUpdate = true; finGeo.attributes.normal.needsUpdate = true;
        }

        // the aim point follows the pointer (or the viewer) quickly, reset on a new performance
        if (!isStatic) {
          const p = s.pointerNow;
          // a point on the line from the viewer through the pointer, out in front of the box
          if (p) want.subVectors(p, view).multiplyScalar(4 / Math.max(0.5, view.z - p.z)).add(view); else want.copy(view);
          if (aimT < 0 || t < aimT) aimAt.copy(want); else aimAt.lerp(want, 1 - Math.exp(-(t - aimT) * 10));
          aimT = t;
        } else { aimAt.copy(view); aimT = -1; }

        // The head follows the body a beat behind its own neck; coming back it turns on held frames,
        // 8 a second, still watching.
        // the heading it turns to: along the neck, followed at a limited rate so it comes round the tight
        // bend in the box over several frames, a beat behind its neck
        fwdT.subVectors(P[0], P[6]); if (fwdT.lengthSq() < 1e-10) fwdT.copy(body.T[0]).negate(); fwdT.normalize();
        if (isStatic || headT < 0 || t < headT) fwdS.copy(fwdT);
        else { fwdS.lerp(fwdT, 1 - Math.exp(-(waveT(t) - waveT(headT)) * 16)); if (fwdS.lengthSq() < 1e-6) fwdS.copy(fwdT); fwdS.normalize(); }
        headT = isStatic ? -1 : t;
        const hf = isStatic ? -2 : t < BACK_AT + 0.3 ? -1 : 1000 + Math.floor(t * 8);
        if (hf !== heldFrame || hf < 0 || fs > 0) {
          if (hf >= 1000 && heldFrame >= 1000) prevHeldQ.copy(heldQ);
          fwd.copy(fwdS);
          const rk = rearK(t) * live;
          if (rk > 0) { tmp.copy(aimAt).sub(P[0]).normalize(); fwd.lerp(tmp, rk * 0.85).normalize(); }
          if (woke.on) { held.yaw = woke.yaw; held.pitch = woke.pitch; held.wake = woke.wake; }
          else if (isStatic) held.wake = 0;
          // woken, and a replay out of the woken form: the head turned a little to the pointer
          const wk = woke.on ? woke.wake : held.wake * fs;
          if (wk > 0) { tmp.set(Math.sin(held.yaw), Math.max(0, held.pitch) + 0.3, Math.cos(held.yaw)).normalize(); fwd.lerp(tmp, 0.4 * wk).normalize(); }
          m4.lookAt(fwd, ZERO, up);
          heldQ.setFromRotationMatrix(m4);
          e1.set(0, yk * 0.45, 0); heldQ.multiply(q2.setFromEuler(e1));
          // a held frame that turns it far enough to see is a click
          if (hf >= 1000 && heldFrame >= 1000 && hf !== heldFrame && kSet < 0.05 && heldQ.angleTo(prevHeldQ) > 0.4) kit.cue('tick', { p: head.position, strength: 0.18, bulk: 0.1 });
          heldFrame = hf;
        }
        head.quaternion.copy(heldQ);
        const tl = tilt(t) * live;
        if (tl > 0) { e1.set(0.12 * tl, 0, 0.42 * tl); head.quaternion.multiply(q2.setFromEuler(e1)); }
        const hs = (RAD / 0.075) * lerp(0.95, 1.3, live);
        head.scale.setScalar(hs);
        head.position.copy(P[0]);
        // the head is wider than the neck: keep its length off the boards and walls too, by sliding
        // the whole head the furthest any of three points along it had to move
        fwd.set(0, 0, 1).applyQuaternion(head.quaternion);
        shove.set(0, 0, 0);
        for (let j = 0; j < 3; j++) {
          tmp.copy(P[0]).addScaledVector(fwd, (0.03 + j * 0.1) * hs);
          probe[j].copy(tmp);
          kit.keepOut(probe[j], 0.09 * hs, isStatic ? 0 : 0.4 * live);
          tmp2.subVectors(probe[j], tmp);
          if (tmp2.lengthSq() > shove.lengthSq()) shove.copy(tmp2);
        }
        head.position.add(shove);
        head.updateMatrix();

        // Eyes: crack open a pair at a time, back pair first. The front pair never leave the viewer;
        // the other six search in quick jumps, together, one pair a beat late. Sunk shut at rest.
        inv.copy(head.matrix).invert();
        lookL.copy(aimAt).applyMatrix4(inv);
        const gy = M.glance(t, 11, { every: 0.7, jitter: 0.4 }), gp = M.glance(t, 12, { every: 0.7, jitter: 0.4 });
        const gyL = M.glance(t - 0.09, 11, { every: 0.7, jitter: 0.4 }), gpL = M.glance(t - 0.09, 12, { every: 0.7, jitter: 0.4 });
        for (let e = 0; e < EYES; e++) {
          const ey = eyes[e], pair = e >> 1;
          const openAt = 0.04 + (4 - pair) * 0.065;
          let open = isStatic ? (woke.on && pair === 0 ? 0.55 * woke.wake : 0) : M.snap(t, openAt, 0.07, 2) * liveE;
          // blinks run down each side in series, front to back, the far side a beat behind
          if (!isStatic && t > 0.6) {
            const bt = (waveT(t) - 0.6 - pair * 0.07 - (e & 1) * 0.035) % 1.45;
            if (bt >= 0 && bt < 0.13) open *= 1 - Math.sin((bt / 0.13) * Math.PI);
          }
          if (isStatic) heldOpen[e] = open; else if (fs > 0) open = Math.max(open, heldOpen[e] * fs);
          const shut = 1 - open;
          tmp.copy(ey.base).addScaledVector(ey.out, -ey.size * (0.35 + 1.05 * shut));
          sc.setScalar(ey.size);
          m4.compose(tmp, q.identity(), sc);
          sclera.setMatrixAt(e, m4);
          tmp2.copy(lookL).sub(tmp).normalize();
          if (pair > 0 && !isStatic) {
            const a = pair & 1 ? gy : gyL, b = pair & 1 ? gp : gpL;
            tmp2.x += a * 0.9 * live * gt; tmp2.y += b * 0.45 * live * gt; tmp2.normalize();
          }
          tmp2.lerp(ey.out, 1 - open).normalize();
          q.setFromUnitVectors(Z, tmp2);
          tmp.addScaledVector(tmp2, ey.size * 1.002);
          m4.compose(tmp, q, sc.set(ey.size * 0.62, ey.size * 0.62, 1));
          iris.setMatrixAt(e, m4);
          tmp.addScaledVector(tmp2, ey.size * 0.004);
          m4.compose(tmp, q, sc.set(ey.size * 0.26, ey.size * 0.62 * 0.9, 1));
          pupil.setMatrixAt(e, m4);
          if (passed(openAt) && !(e & 1) && pair % 2 === 0) kit.cue('wet', { p: head.position, strength: 0.2 + 0.05 * (3 - pair), bulk: 0.1 });
        }
        sclera.instanceMatrix.needsUpdate = true; iris.instanceMatrix.needsUpdate = true; pupil.instanceMatrix.needsUpdate = true;

        // side fins held flat, yanked open now and then; folded at rest
        for (let f = 0; f < 2; f++) {
          const side = f ? 1 : -1;
          const flap = live * (0.2 + 0.4 * gt * Math.abs(M.yank(t, 40 + f, { every: 0.7, chance: 0.6, hit: 0.04, hold: 0.12, back: 0.3 })));
          e1.set(0, side * (Math.PI / 2 + 0.5 + flap - k * 0.9), side * 0.25);
          q.setFromEuler(e1);
          m4.compose(tmp.set(side * 0.075, -0.01, 0.03), q, sc.set(side, 1, 1));
          pecs.setMatrixAt(f, m4);
        }
        pecs.instanceMatrix.needsUpdate = true;

        // Sound: the moves that change something, and the drag over the sill while it slides.
        if (!isStatic && prevT >= 0 && t > prevT) {
          const speed = Math.abs(travel(t) - travel(prevT)) / (t - prevT);
          if (speed > 0.05 && live > 0.5) kit.cue('scrape', { p: sill, strength: Math.min(0.45, 0.1 + speed * 0.12), bulk: 0.6 });
          if (Math.abs(prevYank) < 0.05 && Math.abs(yk) > 0.15 && kSet < 0.05) kit.cue('tick', { p: head.position, strength: 0.3, bulk: 0.25 });
          if (Math.abs(gy - prevGlance) > 0.2 && Math.abs(prevGlance - prevGlance2) < 0.01 && t > 0.5 && gt > 0.5 && kSet < 0.05) kit.cue('tick', { p: head.position, strength: 0.12, bulk: 0.05 });
          if (passed(REAR_AT)) kit.cue('thud', { p: head.position, strength: 0.8, bulk: 0.9 });
          if (passed(TAIL_AT)) { cueP.copy(P[ROWS - 1]); kit.cue('tick', { p: cueP, strength: 0.3, bulk: 0.15 }); }
          if (passed(GLITCH_AT)) kit.cue('snap', { p: head.position, strength: 0.65, bulk: 0.45 });
          if (passed(BACK_AT)) kit.cue('creak', { p: head.position, strength: 0.4, bulk: 0.7 });
        }
        // the withdrawal's held steps land on every other one with a tick (t has stopped, so not above)
        const step = Math.round(kSet * 10);
        if (s.phase === 'settle' && fs < 0.5 && step > prevStep && step % 2 === 1) kit.cue('tick', { p: head.position, strength: 0.16, bulk: 0.12 });
        prevStep = isStatic ? 0 : step;
        if (!isStatic) { prevT = t; prevYank = yk; prevGlance2 = prevGlance; prevGlance = gy; } else { prevT = -1; heldFrame = -1; }
      },

      // Woken: posed from the static form, the front pair of eyes half open on the pointer and the
      // head lifted and turned a little towards it, on the house attention (held, a step, a slow lag).
      look(s) {
        const p = s.pointer, h = coil[0];
        const yaw = Math.max(-0.6, Math.min(0.6, Math.atan2(p.x - h.x, p.z - h.z)));
        const pitch = Math.max(-0.4, Math.min(0.4, Math.atan2(p.y - h.y, Math.hypot(p.x - h.x, p.z - h.z))));
        const g = headAim.update(yaw, pitch, s);
        woke.on = true; woke.wake = s.wake; woke.yaw = g.yaw; woke.pitch = g.pitch;
        self.update({ phase: 'static', settle: 1, t: 0 });
        woke.on = false;
      },
    };
    return self;
  },
};
