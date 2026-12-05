/* Day 10: the tide, now a sea, in the bottom long door. Storm-grey water heaves up in the cavity in
 * crossing swells with sharp crests, pours over the sill and runs down the face of the calendar to
 * its bottom edge in a lobed sheet. Three silver fish, half see-through, ride the flow out of the box
 * and down the falls, wriggling hard against it, a row of pale lights down each flank; halfway through
 * a great charcoal tail fluke rises out of the falling water, lifts towards the viewer and slaps back
 * down in a burst of spray. Then the tide goes out, back up over the sill. Everything in black and
 * white (Robin, 5 Dec). Static form: a still, shallow pool across the tray floor with one fin in it. */

const NU = 64;          // columns across the sheet
const NV = 96;          // rows along the flow
const BACKS = 3;
const LIGHTS = 6;       // per back
const DROPS = 72;

/* Several tubes in one geometry, one draw call. Same as day 9's. */
function tubes(kit, material, { count, segments, radial }) {
  const { THREE } = kit;
  const rows = segments + 1, cols = radial + 1, per = rows * cols;
  const pos = new Float32Array(count * per * 3), nor = new Float32Array(count * per * 3), uvs = new Float32Array(count * per * 2);
  const index = [];
  for (let c = 0; c < count; c++) for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const v = c * per + i * cols + j;
    uvs[v * 2] = j / radial; uvs[v * 2 + 1] = i / segments;
    if (i < segments && j < radial) { const a = v, b = a + cols; index.push(a, b, a + 1, b, b + 1, a + 1); }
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
  m.set = (c, P, R, up) => {
    for (let i = 0; i < rows; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(segments, i + 1)];
      T[i].subVectors(b, a); if (T[i].lengthSq() < 1e-14) T[i].set(1, 0, 0); T[i].normalize();
    }
    N[0].copy(up).addScaledVector(T[0], -up.dot(T[0]));
    if (N[0].lengthSq() < 1e-8) N[0].set(0, 0, 1).addScaledVector(T[0], -T[0].z);
    N[0].normalize(); B[0].crossVectors(T[0], N[0]);
    for (let i = 1; i < rows; i++) {
      q.setFromUnitVectors(T[i - 1], T[i]);
      N[i].copy(N[i - 1]).applyQuaternion(q).addScaledVector(T[i], -N[i].dot(T[i])).normalize();
      B[i].crossVectors(T[i], N[i]);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const k = (c * per + i * cols + j) * 3, cc = cs[j], s = sn[j];
      const nx = N[i].x * cc + B[i].x * s, ny = N[i].y * cc + B[i].y * s, nz = N[i].z * cc + B[i].z * s;
      pos[k] = P[i].x + nx * R[i]; pos[k + 1] = P[i].y + ny * R[i]; pos[k + 2] = P[i].z + nz * R[i];
      nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
    }
  };
  m.done = () => { g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; };
  return m;
}

export default {
  name: 'The tide',
  presentFor: 4.6,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const M = kit.motion;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = kit.rng(1010);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2, halfW = cavity.w / 2 - 0.03;
    const zBack = -cavity.d + 0.04;

    // A grey sea in black and white (Robin, 5 Dec): storm-grey water lit from within enough to read
    // in the dark, white foam, silver fish you can half see through, a charcoal tail.
    const waterMat = kit.mat('#6B6D70', { rough: 0.2, metal: 0.2, print: 'rows', printScale: 40, side: 'double', emissive: 0.14, glow: '#8C9096' });
    const foamMat = kit.mat('#F1F1EC', { rough: 0.45, emissive: 0.25, glow: '#FFFFFF' });
    const finMat = kit.mat('#B7BCC2', { rough: 0.22, metal: 0.6, print: 'hatch', printScale: 30 });
    const backMat = kit.mat('#2B2C2F', { rough: 0.45, print: 'dots', printScale: 14 });
    const fishMat = kit.mat('#CDD3D9', { rough: 0.15, metal: 0.65, opacity: 0.6, side: 'double', print: 'dots', printScale: 26, emissive: 0.12, glow: '#E4EAF0' });
    const lightMat = kit.mat('#EEF3F6', { rough: 0.4, emissive: 1.0 });
    const sprayMat = kit.mat('#D2D4D6', { rough: 0.5, transient: true });

    // The water: one sheet laid along a profile (pool surface, over the sill, down the face).
    const cols = NU + 1, rows = NV + 1;
    const wPos = new Float32Array(rows * cols * 3), wNor = new Float32Array(rows * cols * 3), wUv = new Float32Array(rows * cols * 2);
    const wIdx = [];
    for (let i = 0; i < NV; i++) for (let j = 0; j < NU; j++) { const a = i * cols + j, b = a + cols; wIdx.push(a, b, a + 1, b, b + 1, a + 1); }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3).setUsage(THREE.DynamicDrawUsage));
    wGeo.setAttribute('normal', new THREE.BufferAttribute(wNor, 3).setUsage(THREE.DynamicDrawUsage));
    wGeo.setAttribute('uv', new THREE.BufferAttribute(wUv, 2).setUsage(THREE.DynamicDrawUsage));
    wGeo.setIndex(wIdx);
    const water = kit.mesh(wGeo, waterMat);
    water.frustumCulled = false;
    root.add(water);

    // Profile state, written each frame. s runs from the back of the pool to the tip of the fall.
    const pf = { level: 0, zEnd: 0, rl: 0, L: 0 };
    const segA = () => pf.zEnd - zBack, segB = () => pf.rl * Math.PI * 0.5;
    /** Point and normal on the profile at distance s (with a fall of length Lx): writes p, n, tg. */
    function profile(s, Lx, p, n, tg) {
      const a = segA(), b = segB();
      if (s <= a || b <= 1e-6 && Lx <= 1e-6) {
        p.set(0, pf.level, zBack + Math.min(s, a)); n.set(0, 1, 0); tg.set(0, 0, 1);
        return 0;
      }
      if (s <= a + b) {
        const f = (s - a) / pf.rl;
        p.set(0, pf.level - pf.rl + pf.rl * Math.cos(f), pf.zEnd + pf.rl * Math.sin(f));
        n.set(0, Math.cos(f), Math.sin(f)); tg.set(0, -Math.sin(f), Math.cos(f));
        return 1;
      }
      const d = Math.min(s - a - b, Lx);
      p.set(0, pf.level - pf.rl - d, pf.zEnd + pf.rl); n.set(0, 0, 1); tg.set(0, -1, 0);
      return 2;
    }

    // Foam along the leading edge.
    const bead = tubes(kit, foamMat, { count: 1, segments: NU, radial: 6 });
    root.add(bead);
    const BP = Array.from({ length: cols }, () => V(0, 0, 0)), BR = new Float32Array(cols);

    // Backs: a long low hump each, with a fin and lights, riding the flow.
    const humpGeo = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const humps = kit.instanced(humpGeo, backMat, BACKS + 1);   // the last is the pool creature's back
    const finShape = new THREE.Shape();
    finShape.moveTo(0.05, 0);
    finShape.bezierCurveTo(0.05, 0.07, 0.0, 0.13, -0.09, 0.17);
    finShape.bezierCurveTo(-0.06, 0.11, -0.09, 0.04, -0.15, 0);
    finShape.lineTo(0.05, 0);
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 2, curveSegments: 14 });
    finGeo.translate(0, 0, -0.006);
    const fins = kit.instanced(finGeo, finMat, BACKS + 1);   // the last one is the pool fin, kept in the static
    const lights = kit.instanced(new THREE.SphereGeometry(1, 10, 8), lightMat, BACKS * LIGHTS);
    // the backs are fish now: a tapering body that wriggles from side to side as it rides the flow
    const FSEG = 14;
    const fish = tubes(kit, fishMat, { count: BACKS, segments: FSEG, radial: 10 });
    const FP = Array.from({ length: FSEG + 1 }, () => V(0, 0, 0)), FRad = new Float32Array(FSEG + 1);
    root.add(humps, fins, lights, fish);
    const backs = [];
    for (let b = 0; b < BACKS; b++) backs.push({ x: [-0.55, 0.15, 0.6][b], t0: [0.3, 0.85, 1.4][b], s0: cavity.d * 0.55, speed: r.range(0.72, 0.8), len: r.range(0.28, 0.34), wob: r.range(0, 6.28) });

    // The tail: a stock rising out of the fall and a two-lobed fluke on the end.
    const flukeShape = new THREE.Shape();
    flukeShape.moveTo(0, -0.03);
    flukeShape.bezierCurveTo(0.09, -0.01, 0.22, 0.04, 0.36, 0.2);
    flukeShape.bezierCurveTo(0.27, 0.21, 0.12, 0.15, 0, 0.1);
    flukeShape.bezierCurveTo(-0.12, 0.15, -0.27, 0.21, -0.36, 0.2);
    flukeShape.bezierCurveTo(-0.22, 0.04, -0.09, -0.01, 0, -0.03);
    const flukeGeo = new THREE.ExtrudeGeometry(flukeShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 20 });
    flukeGeo.translate(0, 0, -0.01);
    const fluke = kit.mesh(flukeGeo, finMat);
    const stock = tubes(kit, backMat, { count: 1, segments: 17, radial: 12 });
    root.add(fluke, stock);
    const SP = Array.from({ length: 18 }, () => V(0, 0, 0)), SR = new Float32Array(18);
    const TAIL_X = 0.28;

    // Spray: a burst at the sill as the tide comes over, and one where the fluke slaps down.
    const drops = kit.instanced(new THREE.IcosahedronGeometry(1, 1), sprayMat, DROPS);
    root.add(drops);
    const dropInfo = [];
    for (let i = 0; i < DROPS; i++) {
      const surge = i < 32;
      dropInfo.push({
        surge, t0: surge ? r.range(0.12, 0.45) : r.range(3.05, 3.2),
        x: surge ? r.range(-halfW * 0.9, halfW * 0.9) : r.range(-0.25, 0.25),
        v: surge ? V(r.range(-0.2, 0.2), r.range(0.6, 1.2), r.range(0.4, 0.9)) : V(r.range(-0.9, 0.9), r.range(0.5, 1.6), r.range(0.3, 1.0)),
        size: r.range(0.012, 0.026),
      });
    }

    // Live timing.
    // The water is the bulk: it moves on smooth time, but in surges (a lunge, a short hold, a creep),
    // never an even ease. The fall's front comes down the face in three pushes and goes back up in jerks.
    const LEVEL = M.track([[0, 0.03], [0.18, 0.15, 'lunge'], [0.3, 0.16], [0.55, 0.21, 'lunge'], [3.7, 0.2, 'creep'], [4.6, 0.07, 'creep']]);
    const levelAt = (t) => floorY + LEVEL(t);
    const FALL = M.track([[0.1, 0], [0.32, 0.34, 'lunge'], [0.48, 0.36], [0.68, 0.62, 'lunge'], [0.86, 0.64], [1.1, 0.84, 'lunge'],
      [3.35, 0.86, 'creep'], [3.42, 0.6, 'snap'], [3.7, 0.56, 'creep'], [3.78, 0.3, 'snap'], [4.1, 0.26, 'creep'], [4.5, 0, 'lunge']]);
    // the bottom door: the fall pours off the bottom edge of the box towards the sea below
    const fallAt = (t) => FALL(t);
    const PUSHES = [0.1, 0.48, 0.86];                 // where each push of the fall starts (a wet cue)
    const SWELL = M.track([[0, 0], [0.2, 0.26, 'lunge'], [0.5, 0.2, 'creep'], [0.95, 0, 'smooth'], [2.95, 0], [3.1, 0.06, 'lunge'], [3.55, 0, 'creep']]);
    const swellAt = (t) => SWELL(t);
    const TAIL_UP = 1.95, SLAP = 2.92, SLAP_DUR = 0.11;
    const tailOut = (t) => M.ease.lunge((t - TAIL_UP) / 0.45) * (1 - smooth(SLAP + SLAP_DUR + 0.04, 3.62, t));
    // the tail lifts heavily, hangs dead still at the top, then slaps down in one strike
    const LIFT = M.track([[TAIL_UP, 0.1], [TAIL_UP + 0.5, 0.9, 'creep'], [TAIL_UP + 0.62, 0.95], [SLAP - 0.12, 1.35, 'lunge'], [SLAP, 1.38]]);
    // after the slap the tail rebounds off the water and wags down as it sinks
    const recoil = (u) => (u > 0 ? 0.32 * Math.sin(u * 13) * Math.exp(-u * 4.5) : 0);
    const tailAngle = (t) => (t < SLAP ? LIFT(t) : lerp(1.38, -0.55, M.ease.strike((t - SLAP) / SLAP_DUR)) + recoil(t - SLAP - SLAP_DUR));
    /* The one dead stop: with the fluke at the top, everything (water, backs, tail) stops for 0.3 s; the
     * rest of the performance then runs a little quicker to end on time. Everything runs on this clock. */
    const H0 = SLAP - 0.12, HL = 0.3, TE = 4.6, HA = 0.08;            // the clock eases into and out of the stop over HA
    const HK = (TE - H0 + HA / 2) / (TE - H0 - HL - HA / 2), HC = H0 - HA / 2;
    const ramp = (x) => HA * (x * x * x - (x * x * x * x) / 2);   // integral of a smoothstep over HA, x in 0..1
    const clock = (t) => {
      if (t < H0 - HA) return t;
      if (t < H0) { const x = (t - H0 + HA) / HA; return H0 - HA + HA * x - ramp(x); }
      if (t < H0 + HL) return HC;
      if (t < H0 + HL + HA) return HC + HK * ramp((t - H0 - HL) / HA);
      return HC + HK * (HA / 2 + t - H0 - HL - HA);
    };

    // Static state.
    const S_LEVEL = floorY + 0.1, S_ZEND = -0.11;
    const HIDE = V(0, floorY + 0.01, -cavity.d * 0.6);
    const poolFinStatic = { x: 0.3, z: -cavity.d * 0.42, yaw: 1.2 };

    const p = V(0, 0, 0), n = V(0, 0, 0), tg = V(0, 0, 0), X = V(0, 0, 0), e3 = V(0, 0, 0), tmp = V(0, 0, 0);
    const da = V(0, 0, 0), db = V(0, 0, 0), dn = V(0, 0, 0), up = V(0, 0, 1);
    const m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), sc = V(1, 1, 1), qq = new THREE.Quaternion();
    const Lcol = new Float32Array(cols);

    const FM = 0.05, FR = 0.12;   // FR: the run-in behind the stack, so the edge eases round it as the boards sink
    let fb = null, z0 = 0, x1 = 0, stillZ0 = NaN, stillX1 = NaN, fsrNow = 0;   // a replay starts on the stack where the still pool last saw it
    function rebuildWater(t, live) {
      fb = kit.fold || null;
      if (fb) { const k = stillZ0 === stillZ0 ? fsrNow : 0; z0 = k ? lerp(fb.z0, stillZ0, k) : fb.z0; x1 = k ? lerp(fb.x1, stillX1, k) : fb.x1; }
      for (let j = 0; j < cols; j++) {
        const u = j / NU, xn = u * 2 - 1;
        Lcol[j] = pf.L * (1 - 0.22 * xn * xn) * (1 + 0.07 * Math.sin(u * Math.PI * 7 + t * 1.3) + 0.04 * Math.sin(u * 19 - t * 2));
      }
      for (let i = 0; i < rows; i++) {
        const v = i / NV;
        for (let j = 0; j < cols; j++) {
          const u = j / NU, xn = u * 2 - 1;
          const total = segA() + segB() + Lcol[j];
          const s = v * total;
          const seg = profile(s, Lcol[j], p, n, tg);
          let x = xn * halfW;
          let h = 0;
          if (live > 0) {
            // a storm: long rolling swells crossing each other, chop on top, and the crests pinched sharp
            if (seg === 0) {
              const w1 = Math.sin(5.2 * s - 3.9 * t + 2.3 * x), w2 = Math.sin(7.7 * s - 5.6 * t - 3.4 * x + 1.3);
              const crest = 1 - Math.abs(Math.sin(4.1 * s - 3.2 * t + 1.7 * x + 0.6));
              // as deep as the water allows: a shallow pool can't trough through the floor
              const deep = smooth(0.02, 0.17, pf.level - floorY);
              h = deep * (0.04 * w1 + 0.024 * w2 + 0.03 * crest * crest * crest - 0.012 + 0.008 * Math.sin(19 * s - 12 * t + 7 * x));
            } else h = 0.011 * (0.6 * Math.sin(9 * s - 7 * t + 3 * x) + 0.4 * Math.sin(14 * s - 10 * t - 5 * x + 1.3));
            if (seg === 0) h += swellAt(t) * Math.exp(-(x * x) / 0.45) * Math.exp(-((p.z + 0.4) ** 2) / 0.12);
            if (seg === 2) {
              const d = s - segA() - segB();
              x *= 1 - 0.1 * smooth(0, 1, d);
              h -= 0.05 * smooth(0.75, 1, Math.abs(xn));
              h += 0.025 * smooth(Lcol[j] - 0.12, Lcol[j], d);   // the leading lip thickens
            }
            h *= live;
          }
          const k = (i * cols + j) * 3;
          let wx = x + n.x * h, wz = p.z + n.z * h;
          // the folded boards stand in the front corner: the water runs round them, not through; while
          // they still span the opening (the first frames of the fold) it stays behind them
          let wy = p.y + n.y * h;
          if (fb && fb.x1 + FM >= halfW - 0.02) { if (wz > fb.z0 - FM) { wz = fb.z0 - FM; wy = Math.max(wy, floorY + 0.03); } }
          else if (fb && wz < fb.z1 + FM && wx < x1 + FM) wx = lerp(wx, x1 + FM, smooth(z0 - FM - FR, z0 - FM, wz));
          wPos[k] = wx; wPos[k + 1] = wy; wPos[k + 2] = wz;
          const ku = (i * cols + j) * 2;
          wUv[ku] = u; wUv[ku + 1] = (s - t * 0.55) * 7;
        }
      }
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const i0 = Math.max(0, i - 1), i1 = Math.min(rows - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(cols - 1, j + 1);
        const a0 = (i0 * cols + j) * 3, a1 = (i1 * cols + j) * 3, b0 = (i * cols + j0) * 3, b1 = (i * cols + j1) * 3;
        da.set(wPos[a1] - wPos[a0], wPos[a1 + 1] - wPos[a0 + 1], wPos[a1 + 2] - wPos[a0 + 2]);
        db.set(wPos[b1] - wPos[b0], wPos[b1 + 1] - wPos[b0 + 1], wPos[b1 + 2] - wPos[b0 + 2]);
        dn.crossVectors(da, db);
        if (dn.lengthSq() < 1e-16) dn.set(0, 1, 0);
        dn.normalize();
        const k = (i * cols + j) * 3; wNor[k] = dn.x; wNor[k + 1] = dn.y; wNor[k + 2] = dn.z;
      }
      wGeo.attributes.position.needsUpdate = true; wGeo.attributes.normal.needsUpdate = true; wGeo.attributes.uv.needsUpdate = true;
      // foam bead along the last row
      for (let j = 0; j < cols; j++) {
        const k = (NV * cols + j) * 3;
        BP[j].set(wPos[k] - wNor[k] * 0.004, wPos[k + 1], wPos[k + 2]);
        const xn = (j / NU) * 2 - 1;
        BR[j] = (0.018 + 0.006 * Math.sin(j * 1.7 + t * 3) * live) * (1 - 0.6 * xn ** 8);
      }
      bead.set(0, BP, BR, up);
      bead.done();
    }

    /** Basis for something riding the sheet at (x, s): up = normal, forward = tangent. */
    function rideAt(x, s, Lx) {
      profile(s, Lx, p, n, tg);
      p.x = x;
      X.crossVectors(n, tg).normalize();
    }


    // Sound, at the moments that carry weight.
    const cp = V(0, 0, 0);
    let prevT = -1;
    function cues(t, live) {
      const prev = prevT; prevT = t;
      if (live <= 0 || !(t > prev)) return;
      const passed = (at) => prev < at && t >= at;
      if (passed(0.02)) kit.cue('wet', { p: cp.set(0, levelAt(0.2), -0.35), strength: 0.6, bulk: 0.9 });
      for (const at of PUSHES) if (passed(at + 0.03)) kit.cue('wet', { p: cp.set(0, levelAt(at), 0.06), strength: 0.45, bulk: 0.7 });
      for (const B of backs) if (passed(B.t0 + 0.08)) kit.cue('tick', { p: cp.set(B.x, levelAt(B.t0), -0.3), strength: 0.2, bulk: 0.25 });
      if (passed(TAIL_UP + 0.05)) kit.cue('creak', { p: cp.set(TAIL_X, levelAt(2) - 0.4, 0.1), strength: 0.4, bulk: 0.7 });
      if (passed(SLAP + SLAP_DUR)) {
        kit.cue('snap', { p: cp.set(TAIL_X, levelAt(3) - 0.2, 0.3), strength: 0.9, bulk: 0.8 });
        kit.cue('wet', { p: cp, strength: 0.8, bulk: 0.9 });
      }
      if (passed(3.42) || passed(3.78)) kit.cue('wet', { p: cp.set(0, levelAt(3.5) - 0.3, 0.07), strength: 0.3, bulk: 0.6 });
    }

    // woken: the fin turns on the spot to face the pointer and the pool lifts a little round it
    const finAim = kit.follow({ hold: 0.4, cut: 0.8, rate: 1.2 });
    const woke = { on: false, wake: 0, yaw: 0 }, held = { wake: 0, yaw: 0 };
    let aimX = 0, prevAim = -1;
    let stillLevel = NaN, stillFold = null;

    // For the motion lab: the water's leading edge, each back, the tail with its fluke as one limb, and the pool fin.
    const backStore = new Float32Array(BACKS * 8), finStore = new Float32Array(4), flukeStore = new Float32Array(12);
    const at4 = (A, i) => [A[i * 4], A[i * 4 + 1], A[i * 4 + 2], A[i * 4 + 3]];
    root.userData.parts = [
      { name: 'water', objects: [water, bead], probe: () => [10, 32, 54].map((j) => [BP[j].x, BP[j].y, BP[j].z, BR[j]]) },
      ...Array.from({ length: BACKS }, (_, b) => ({ name: 'back' + b, group: 'backs', objects: [fish, fins, lights], probe: () => [at4(backStore, b * 2), at4(backStore, b * 2 + 1)] })),
      // the fluke is the tail's tip: one limb, so its tips are the last probes
      { name: 'tail', objects: [stock, fluke], probe: () => [...[0, 4, 8, 12, 17].map((i) => [SP[i].x, SP[i].y, SP[i].z, SR[i]]), at4(flukeStore, 0), at4(flukeStore, 1)] },
      { name: 'poolfin', objects: [fins, humps], probe: () => [at4(finStore, 0)] },
    ];
    const hideStore = (A, i) => { A[i * 4] = HIDE.x; A[i * 4 + 1] = HIDE.y; A[i * 4 + 2] = HIDE.z; A[i * 4 + 3] = 0; };
    const putStore = (A, i, v, rad) => { A[i * 4] = v.x; A[i * 4 + 1] = v.y; A[i * 4 + 2] = v.z; A[i * 4 + 3] = rad; };

    const self = {
      root,
      update(s) {
        const isStatic = s.phase === 'static';
        const t = isStatic ? 0 : clock(s.t);
        // the settle drains the water back to the still pool; a replay rises out of the pool it was
        const fsr = isStatic ? 0 : (s.fromStatic || 0);
        const live = 1 - Math.max(smooth(0, 1, s.settle), fsr), k = 1 - live;
        fsrNow = fsr; if (isStatic && kit.fold) { stillZ0 = kit.fold.z0; stillX1 = kit.fold.x1; }
        if (isStatic) { held.wake = woke.on ? woke.wake : 0; held.yaw = woke.on ? woke.yaw : 0; }
        const wk = woke.on ? woke.wake : held.wake * fsr, wy = woke.on ? woke.yaw : held.yaw * fsr;

        // the tail leans its fluke towards the pointer
        const ax = s.pointerNow ? Math.max(-0.3, Math.min(0.3, s.pointerNow.x - TAIL_X)) : 0;
        if (isStatic || prevAim < 0 || s.t < prevAim) aimX = ax; else aimX += (ax - aimX) * (1 - Math.exp(-(s.t - prevAim) * 6));
        prevAim = isStatic ? -1 : s.t;

        pf.level = lerp(S_LEVEL, levelAt(t), live) + 0.008 * wk;
        pf.zEnd = lerp(S_ZEND, 0, live);
        pf.rl = 0.07 * live * (1 - 0.6 * smooth(3.8, 4.6, t));
        pf.L = fallAt(t) * live;
        // the bulk (level, fall) on smooth time; the surface's ripples on twos
        // the still pool only needs building again when the wake lifts it
        if (!(live <= 0 && pf.level === stillLevel && kit.fold === stillFold)) rebuildWater(t, live);
        stillLevel = live <= 0 ? pf.level : NaN; stillFold = kit.fold;
        cues(t, live);

        // backs
        for (let b = 0; b < BACKS; b++) {
          const B = backs[b];
          const tb = t;
          const age = tb - B.t0, dur = 1.9;
          const e = live > 0 ? Math.sin(Math.PI * clamp01(age / dur)) : 0;
          m4.compose(HIDE, qq.identity(), sc.set(1e-5, 1e-5, 1e-5));
          humps.setMatrixAt(b, m4);
          if (e <= 0.001) {
            fins.setMatrixAt(b, m4);
            for (let l = 0; l < LIGHTS; l++) lights.setMatrixAt(b * LIGHTS + l, m4);
            for (let i = 0; i <= FSEG; i++) { FP[i].copy(HIDE); FP[i].x += i * 1e-3; FRad[i] = 0.0005; }
            fish.set(b, FP, FRad, up);
            hideStore(backStore, b * 2); hideStore(backStore, b * 2 + 1);
            continue;
          }
          const sAlong = B.s0 + Math.max(0, age) * B.speed;
          const Lx = pf.L * (1 - 0.22 * (B.x / halfW) ** 2);
          rideAt(B.x + Math.sin(age * 2.2 + B.wob) * 0.05 + Math.sin(t * 7.3 + b * 2.1) * 0.003, Math.min(sAlong, segA() + segB() + Lx - 0.2), Lx);
          const rad = 0.058 * e, rise = lerp(-0.06, 0.012, e), FL = B.len * 1.9 * (0.7 + 0.3 * e);
          p.addScaledVector(n, rise);
          // the wave runs head to tail and grows towards the tail, quick, like a fish holding station in a current
          for (let i = 0; i <= FSEG; i++) {
            const f = i / FSEG, w = Math.sin(f * 7.5 - t * 11 - B.wob) * (0.012 + 0.075 * f * f) * (0.4 + 0.6 * e);
            FP[i].copy(p).addScaledVector(tg, (0.42 - f) * FL).addScaledVector(X, w);
            FRad[i] = rad * (f < 0.22 ? Math.pow(Math.sin((f / 0.22) * Math.PI / 2), 0.6) : 1 - 0.9 * Math.pow((f - 0.22) / 0.78, 1.3)) + 0.0004;
          }
          fish.set(b, FP, FRad, up);
          const hgt = rad;
          putStore(backStore, b * 2, p, 0.07 * e);
          // fin on the crown, swept back: shape x runs against the flow
          e3.crossVectors(tg, n).negate();
          tmp.copy(tg).negate();
          m5.makeBasis(tmp, n, e3.crossVectors(tmp, n));
          m5.scale(sc.set(1.35 * e, 1.35 * e, 1));
          m5.setPosition(tmp.copy(FP[5]).addScaledVector(n, hgt * 0.8));
          fins.setMatrixAt(b, m5);
          putStore(backStore, b * 2 + 1, tmp.set(0.09, 0.17, 0).applyMatrix4(m5), 0.03 * e);
          for (let l = 0; l < LIGHTS; l++) {
            const side = l % 2 ? 1 : -1, fi = 3 + Math.floor(l / 2) * 3;
            const ls = 0.011 * e * (0.8 + 0.15 * (1 + Math.sin(t * 5.1 + l * 1.9 + b * 3)));
            tmp.copy(FP[fi]).addScaledVector(X, side * FRad[fi] * 0.85).addScaledVector(n, FRad[fi] * 0.35);
            m4.compose(tmp, qq.identity(), sc.set(ls, ls, ls));
            lights.setMatrixAt(b * LIGHTS + l, m4);
          }
        }

        // the pool fin: circles the pool while live, stands still in the static
        {
          const ang = t * 1.6;
          const lx = lerp(poolFinStatic.x, Math.cos(ang) * 0.55, live);
          const lz = lerp(poolFinStatic.z, -cavity.d * 0.55 + Math.sin(ang) * 0.25, live);
          const yaw = lerp(poolFinStatic.yaw + wy, -ang, live);
          const vis = lerp(1, smooth(0.0, 0.3, t) * (1 - smooth(1.0, 1.4, t)) + smooth(3.4, 4.2, t), live);
          tg.set(Math.sin(yaw), 0, Math.cos(yaw)); n.set(0, 1, 0);
          tmp.copy(tg).negate();
          m5.makeBasis(tmp, n, e3.crossVectors(tmp, n));
          const fs = lerp(1.5, 1.4, live) * Math.max(1e-5, clamp01(vis));
          m5.scale(sc.set(fs, fs, 1));
          m5.setPosition(tmp.set(lx, pf.level + 0.025 * fs, lz));
          fins.setMatrixAt(BACKS, m5);
          putStore(finStore, 0, tmp.set(-0.09, 0.17, 0).applyMatrix4(m5), 0.05 * fs);
          X.crossVectors(n, tg);
          m4.makeBasis(X, n, tg); m4.scale(sc.set(0.1 * fs, 0.04 * fs, 0.22 * fs)); m4.setPosition(tmp.set(lx, pf.level - 0.01, lz));
          humps.setMatrixAt(BACKS, m4);
        }
        fish.done();
        humps.instanceMatrix.needsUpdate = true; fins.instanceMatrix.needsUpdate = true; lights.instanceMatrix.needsUpdate = true;

        // the tail
        const out = live > 0 ? tailOut(t) : 0;
        if (out <= 0.001) {
          for (let i = 0; i < 18; i++) { SP[i].copy(HIDE); SP[i].x += i * 1e-3; SR[i] = 0.0005; }
          stock.set(0, SP, SR, up);
          fluke.position.copy(HIDE); fluke.scale.setScalar(1e-5);
          for (let i = 0; i < 3; i++) hideStore(flukeStore, i);
        } else {
          const base = V(TAIL_X, pf.level - pf.rl - 0.42, pf.zEnd + pf.rl - 0.02);
          const len = 0.62 * out;
          tmp.copy(base);
          for (let i = 0; i < 18; i++) {
            // the thick root is late; the fluke end leads (motion.mass)
            const f = i / 17, ms = M.mass(1 - f, { lag: 0.06 }), a = tailAngle(t - ms.lag) * f * f * 1.1;
            if (i > 0) tmp.add(e3.set(Math.sin(t * 3 + f * 2) * 0.004 + aimX * 0.09 * f * f, Math.sin(a), Math.cos(a)).multiplyScalar(len / 17));
            SP[i].copy(tmp);
            SR[i] = (0.055 - 0.03 * f) * (0.4 + 0.6 * out) * smooth(0, 0.08, out);   // to nothing as it goes, no bead left at the base
          }
          stock.set(0, SP, SR, up);
          tg.subVectors(SP[17], SP[15]).normalize();
          X.set(1, 0, 0).addScaledVector(tg, -tg.x).normalize();
          e3.crossVectors(X, tg);
          m4.makeBasis(X, tg, e3);
          fluke.quaternion.setFromRotationMatrix(m4);
          fluke.position.copy(SP[17]).addScaledVector(tg, -0.02);
          fluke.scale.setScalar(1.25 * out);
          fluke.updateMatrix();
          for (let i = 0; i < 3; i++) putStore(flukeStore, i, tmp.set([0, 0.36, -0.36][i], [0.06, 0.2, 0.2][i], 0).applyMatrix4(fluke.matrix), 0.05 * out);
        }
        stock.done();

        // spray
        for (let i = 0; i < DROPS; i++) {
          const d = dropInfo[i], age = t - d.t0, life = d.surge ? 0.75 : 0.85;
          if (live <= 0 || age <= 0 || age > life) { m4.compose(HIDE, qq.identity(), sc.set(1e-5, 1e-5, 1e-5)); drops.setMatrixAt(i, m4); continue; }
          if (d.surge) tmp.set(d.x, levelAt(d.t0) + 0.02, 0.04);
          else tmp.set(TAIL_X + d.x, levelAt(3.1) - 0.07 - 0.42 + 0.35, 0.3);
          tmp.addScaledVector(d.v, age); tmp.y -= 2.6 * age * age;
          const sz = d.size * Math.sin(Math.PI * clamp01(age / life)) * 1.4;
          m4.compose(tmp, qq.identity(), sc.set(sz, sz, sz));
          drops.setMatrixAt(i, m4);
        }
        drops.instanceMatrix.needsUpdate = true;
      },
      look(s) {
        const g = finAim.update(Math.max(-0.9, Math.min(0.9, (s.pointer.x - poolFinStatic.x) * 0.9)), 0, s);
        woke.on = true; woke.wake = s.wake; woke.yaw = -g.yaw;
        try { self.update({ phase: 'static', settle: 1, t: 0 }); } finally { woke.on = false; }
      },
    };
    return self;
  },
};
