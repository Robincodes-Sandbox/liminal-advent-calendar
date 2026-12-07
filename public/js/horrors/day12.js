/* Day 12: the bloom. Pale threads race out of the box, over the sill and down the front; then
 * nine mushrooms punch up through the doorway on long curving stems and fan out round it. Their
 * green caps start as closed eggs, open into wide domes with an upturned edge, and breathe: each
 * exhale squashes the cap and blows a puff of spores out from the glowing gills underneath.
 * Static form: a little cluster of short closed caps in the tray, threads curled on the floor.
 * Beats: four stems punch up in three jerks (a crack, then a knock as the last one lands), the
 * rest push up smoothly and knock as the cap clears the lip; the caps tear open; then each stem
 * takes a job for two seconds (one droops and snaps back, two pulse wetly, two nod, three sweep
 * after the pointer) while every cap leans towards it. Five of the stems are routed by
 * hand (BEND) so they clear the boards and the walls before they come out of the opening.
 * Replay starts from the clicked cluster: everything blends out of the held static pose. */
import { makeChains } from '../entities/chains.js';
import { chosen } from '../entities/decisions.js';

const N = 9;              // mushrooms
const S_ROWS = 65;
const RING_ROW = Math.round((S_ROWS - 1) * 0.72);        // points per stem
const PO = 13, PU = 10;   // cap rows: outer (apex to margin), underside (margin to stem)
const COLS = 64;
const GILLS = 16;
const WARTS = 7;          // per cap
const THREADS = 12, TH_ROWS = 26, TH_DENSE = 64;
const SPORES = 198, GLOWS = 72;

/* Several tubes in one geometry, one draw call (same helper as days 9 to 11). */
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
      T[i].subVectors(b, a); if (T[i].lengthSq() < 1e-14) T[i].set(0, 1, 0); T[i].normalize();
    }
    N[0].copy(up).addScaledVector(T[0], -up.dot(T[0]));
    if (N[0].lengthSq() < 1e-8) N[0].set(1, 0, 0).addScaledVector(T[0], -T[0].x);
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
  name: 'The bloom',
  presentFor: 4.4,
  replayFrom: 0.2,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = kit.rng(1212);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2, halfW = cavity.w / 2, D = cavity.d;

    const capMat = kit.mat(kit.shade(PALETTE.green, 0.25), { rough: 0.55, print: 'dots', printScale: 22 });
    const gillMat = kit.mat(kit.tint(PALETTE.amber, 0.18), { rough: 0.6, emissive: 0.35, glow: PALETTE.amber });
    const stemMat = kit.mat(kit.shade(PALETTE.bone, 0.3), { rough: 0.7, print: 'rows', printScale: 34 });
    const wartMat = kit.mat(kit.shade(PALETTE.bone, 0.2), { rough: 0.5 });
    const threadMat = kit.mat(kit.shade(PALETTE.amber, 0.4), { rough: 0.75 });
    const lumpMat = kit.mat(kit.shade(PALETTE.amber, 0.45), { rough: 0.8, print: 'dots', printScale: 10 });
    const sporeMat = kit.mat(PALETTE.bone, { rough: 0.6, transient: true });
    const sporeGlowMat = kit.mat(PALETTE.amber, { rough: 0.4, emissive: 1.2, transient: true });

    // The nine: base in the tray, live tip out round the door, cap size, static tip.
    // what each does once it is up; screen neighbours never share one, and every other one punches up while
    // its neighbours push (left to right on screen: 6 2 4 1 8 9 5 3 7)
    const JOBS = ['droop', 'pulse', 'droop', 'nod', 'nod', 'sweep', 'sweep', 'sweep', 'pulse'];
    const PUNCH = [1, 1, 1, 0, 0, 0, 0, 0, 1];
    // control points [x1, y1 over the floor, z1, x2, y2, z2] for the stems that need routing: 2 grazes the end of
    // the board stack on its way out (it is the one that rubs them), 6 rises past that end and swings left above
    // the rest, 7 and 8 come straight out of the opening before they climb or reach right
    const BEND = { 1: [-0.17, 0.22, -0.45, -0.3, 0.47, 0.55], 2: [0.18, 0.17, -0.42, 0.22, 0.37, 0.55], 5: [-0.02, 0.42, -0.5, -0.2, 0.72, 0.75], 6: [0.42, 0.5, -0.8, 0.3, 0.62, 0.7], 7: [0.02, 0.27, -0.65, 0, 0.52, 0.5] };
    const SPEC = [
      [0.0, -0.62, -0.2, 0.72, 0.78, 0.29],
      [-0.2, -0.5, -0.62, 0.42, 0.86, 0.22],
      [0.22, -0.56, 0.66, 0.46, 0.7, 0.24],
      [-0.12, -0.44, -0.36, -0.08, 1.2, 0.16],
      [0.13, -0.3, 0.42, -0.04, 1.24, 0.16],
      [-0.21, -0.76, -1.06, 0.9, 0.42, 0.2],
      [0.31, -0.78, 1.06, 0.98, 0.38, 0.19],
      [0.02, -0.88, 0.0, 1.2, 0.32, 0.18],
      [0.06, -0.41, 0.1, -0.28, 1.48, 0.13],
    ];
    // D24: with the stems kept apart as chains, stem 4's foot stands a little right of and forward of where it
    // was, clear of stems 2's and 9's (a root does not give, so two bulbs grown into each other stay so)
    const CHAINS = chosen('D24');
    if (CHAINS) { SPEC[3][0] = -0.09; SPEC[3][1] = -0.36; }
    const M = SPEC.map(([bx, bz, lx, ly, lz, R], c) => {
      const B = V(bx, floorY, bz * D / 1.288), L = V(lx, ly, lz);
      // fanned the same way round as the feet, so no two cross; the ones reaching far out or high come straight
      // out of the opening first and only then turn, so nothing is pinned to a wall and let go with a jump
      const K = BEND[c];
      const C1 = K ? V(K[0], floorY + K[1], K[2]) : V(lerp(bx, lx, 0.14), floorY + (ly > 0.8 ? 0.42 : 0.24), B.z + 0.05);
      const C2 = K ? V(K[3], floorY + K[4], K[5]) : V(lerp(bx, lx, 0.3), lerp(floorY, ly, 0.42), 0.22);
      const sh = r.range(0.11, 0.25) * (R / 0.29) * 0.7 + 0.06;
      const S = V(bx + r.range(-0.04, 0.04), floorY + sh, B.z + r.range(-0.02, 0.03));
      return {
        B, C1, C2, L, S, R, sR: r.range(0.07, 0.095) * (0.75 + R),
        stemR: 0.022 + R * 0.1, delay: 0.04 + [0, 2, 3, 5, 6, 1, 7, 4, 8][c] * 0.065,
        job: JOBS[c], punch: !!PUNCH[c], jo: (0.04 + [0, 2, 3, 5, 6, 1, 7, 4, 8][c] * 0.065) * 0.5,
        ph: r.range(0, 6.28), sway: r.range(0.06, 0.1), period: r.range(0.78, 0.95),
        tw: r.range(0, 6.28), lo: [r.range(0, 6.28), r.range(0, 6.28)], seed: c * 7 + 3,
      };
    });

    // Stems, one draw.
    const stems = tubes(kit, stemMat, { count: N, segments: S_ROWS - 1, radial: 12 });
    root.add(stems);
    const SP = Array.from({ length: S_ROWS }, () => V(0, 0, 0)), SR = new Float32Array(S_ROWS);

    // Caps: outer and underside share one vertex buffer; two index lists, two materials.
    const cRows = PO + PU, cCols = COLS + 1, per = cRows * cCols;
    const cPos = new Float32Array(N * per * 3), cNor = new Float32Array(N * per * 3), cUv = new Float32Array(N * per * 2);
    const iOut = [], iUnder = [];
    for (let c = 0; c < N; c++) for (let i = 0; i < cRows; i++) for (let j = 0; j < cCols; j++) {
      const v = c * per + i * cCols + j;
      cUv[v * 2] = j / COLS; cUv[v * 2 + 1] = i / (cRows - 1);
      if (i < cRows - 1 && j < COLS) { const a = v, b = a + cCols; (i < PO - 1 ? iOut : iUnder).push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const aPos = new THREE.BufferAttribute(cPos, 3).setUsage(THREE.DynamicDrawUsage);
    const aNor = new THREE.BufferAttribute(cNor, 3).setUsage(THREE.DynamicDrawUsage);
    const aUv = new THREE.BufferAttribute(cUv, 2);
    const geoOf = (idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', aPos); g.setAttribute('normal', aNor); g.setAttribute('uv', aUv); g.setIndex(idx); return g; };
    const capTop = kit.mesh(geoOf(iOut), capMat), capUnder = kit.mesh(geoOf(iUnder), gillMat);
    capTop.frustumCulled = capUnder.frustumCulled = false;
    root.add(capTop, capUnder);
    const cosT = [], sinT = [];
    for (let j = 0; j < cCols; j++) { const th = (j / COLS) * Math.PI * 2; cosT.push(Math.cos(th)); sinT.push(Math.sin(th)); }
    const gill = [];
    for (let j = 0; j < cCols; j++) gill.push(Math.pow(Math.abs(Math.cos((j / COLS) * Math.PI * GILLS)), 6));

    // Warts on the caps, stem rings, lumps at the bases.
    const warts = kit.instanced(new THREE.SphereGeometry(1, 10, 7), wartMat, N * WARTS);
    const rings = kit.instanced(new THREE.TorusGeometry(1, 0.28, 6, 22), stemMat, N);
    const lumps = kit.instanced(new THREE.SphereGeometry(1, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2), lumpMat, N + 4);
    root.add(warts, rings, lumps);
    const wartAt = [];
    for (let c = 0; c < N; c++) for (let w = 0; w < WARTS; w++) wartAt.push({ phi: r.range(0.15, 0.75), j: Math.floor(r.range(0, COLS)), s: r.range(0.06, 0.11) });

    // Threads: dense paths across the floor, over the sill and down the front; static curls.
    const threads = tubes(kit, threadMat, { count: THREADS, segments: TH_ROWS - 1, radial: 5 });
    root.add(threads);
    const TP = Array.from({ length: TH_ROWS }, () => V(0, 0, 0)), TR = new Float32Array(TH_ROWS);
    const thLive = [], thStatic = [], thInfo = [];
    for (let n = 0; n < THREADS; n++) {
      const base = M[n % N].B, x1 = lerp(-halfW + 0.08, halfW - 0.08, (n + 0.5) / THREADS) + r.range(-0.04, 0.04);
      const x2 = x1 * 1.3 + r.range(-0.12, 0.12), drop = r.range(0.35, 0.8), z0 = base.z + r.range(-0.05, 0.05);
      const live = [], stat = [];
      for (let i = 0; i < TH_DENSE; i++) {
        const s = i / (TH_DENSE - 1);
        const p = V(0, 0, 0);
        if (s < 0.5) { const u = s / 0.5; p.set(lerp(base.x, x1, u) + Math.sin(u * 9 + n) * 0.025, floorY + 0.008, lerp(z0, 0.0, u)); }
        else if (s < 0.58) { const a = ((s - 0.5) / 0.08) * Math.PI * 0.5; p.set(x1, floorY - 0.035 + Math.cos(a) * 0.043, 0.01 + Math.sin(a) * 0.04); }
        else { const u = (s - 0.58) / 0.42; p.set(lerp(x1, x2, u) + Math.sin(u * 7 + n * 2) * 0.03, floorY - 0.035 - u * drop, 0.05); }
        live.push(p);
        const a = n * 0.7 + s * 5.5, rad = 0.05 + s * 0.11;
        const q = V(base.x + Math.cos(a) * rad, floorY + 0.006, base.z + Math.sin(a) * rad * 0.8);
        q.x = Math.max(-halfW + 0.03, Math.min(halfW - 0.03, q.x)); q.z = Math.max(-D + 0.04, Math.min(-0.08, q.z));
        stat.push(q);
      }
      thLive.push(live); thStatic.push(stat); thInfo.push({ w: r.range(0.006, 0.01), d: r.range(0, 0.12) });
    }

    // Spores: puffs from under the caps on each exhale.
    const sporeGeo = new THREE.IcosahedronGeometry(1, 1);
    const spores = kit.instanced(sporeGeo, sporeMat, SPORES), sGlow = kit.instanced(sporeGeo, sporeGlowMat, GLOWS);
    root.add(spores, sGlow);
    spores.frustumCulled = sGlow.frustumCulled = false;
    const sInfo = [];
    for (let i = 0; i < SPORES + GLOWS; i++) {
      const dir = V(r.range(-1, 1), r.range(-0.5, 0.4), r.range(0.1, 1)).normalize();
      sInfo.push({ c: i % N, n: Math.floor(i / N) % 4, jit: r.range(0, 0.16), dir, spd: r.range(0.18, 0.42), a: r.range(0, 6.28), rr: Math.sqrt(r.range(0.05, 1)), sz: r.range(0.008, 0.024), life: r.range(1.0, 1.5), rise: r.range(0.12, 0.3) });
    }
    const HIDE = V(0, floorY + 0.05, -D * 0.5);

    // Timing. Nothing moves until the boards are nearly down (WAIT); then each stem punches up in three
    // lunges with a slow creep between, the cap snaps half open, eases a little wider, and opens the rest of
    // the way at once. Breath draws in evenly, holds full while the stem sways, and lets go in one quick
    // drop, which is the puff.
    const MO = kit.motion;
    const WAIT = 0.1;
    // D122.12 (Robin, 6 Dec, note 224128: "take away any of the freezes ... remove all of the attempted glitches"):
    // the breath dies away and the settle runs in eases where both went in held steps. ?decide=D122.12:alt: the steps.
    const D122_12 = chosen('D122.12');
    const held3 = (x, n) => (D122_12 ? MO.ease.smooth(x) : MO.steps(x, n));
    const GROW = MO.track([[-0.6, 0], [0, 0.06, 'smooth'], [0.1, 0.4, 'lunge'], [0.24, 0.46, 'smooth'], [0.4, 0.72, 'smooth'], [0.48, 0.78, 'smooth'], [0.58, 1, 'lunge']]);
    const PUSH = MO.track([[-0.6, 0], [0, 0.06, 'smooth'], [0.62, 1, 'smooth']]);
    const OPEN = MO.track([[0.6, 0], [0.68, 0.45, 'lunge'], [0.9, 0.52, 'smooth'], [1.0, 1.08, 'lunge'], [1.2, 1, 'smooth']]);
    const JOB = MO.track([[1.25, 0], [1.6, 1, 'smooth'], [3.4, 1], [3.75, 0, 'smooth']]);
    // droop: sags over slowly, then is jerked upright and overshoots
    const SAG = MO.track([[1.4, 0], [2.4, 1, 'smooth'], [2.5, 1], [2.58, -0.35, 'lunge'], [2.9, 0, 'smooth'], [3.0, 0], [3.5, 0.6, 'smooth']]);
    // pulse: draws back down its stem and punches out again
    const PULSE = MO.track([[1.5, 0], [1.9, 1, 'smooth'], [1.98, -0.25, 'lunge'], [2.3, 0, 'smooth'], [2.7, 0.8, 'smooth'], [2.78, -0.2, 'lunge'], [3.1, 0, 'smooth']]);
    const growAt = (m, t) => (m.punch ? GROW : PUSH)(t - m.delay - WAIT);
    const openAt = (m, t) => OPEN(t - m.delay - WAIT);
    const breathStart = (m) => m.delay + WAIT + 1.2;
    const breathAt = (m, t) => {
      const x = t - breathStart(m); if (x <= 0) return 0;
      const f = (x / m.period) % 1;
      const v = f < 0.65 ? f / 0.65 : f < 0.8 ? 1 : f < 0.86 ? 1 - MO.ease.lunge((f - 0.8) / 0.06) : 0;
      return v * (1 - held3((t - 3.7) / 0.4, 3));
    };
    const puffTime = (m, n) => breathStart(m) + (n + 0.8) * m.period;
    const threadAt = (inf, t, n) => MO.ease.smooth(clamp01((t - inf.d) / 0.7));

    const b1 = V(0, 0, 0), b2 = V(0, 0, 0);
    // where the pointer is, eased, held a beat and then followed (the caps turn to it as it moves)
    const pAim = { x: 0, y: 0, tx: 0, ty: 0, at: -1 };
    /** Point u along stem m at time t (live path, swaying). */
    function stemPt(m, u, t, out) {
      const a = 1 - u;
      out.set(0, 0, 0).addScaledVector(m.B, a * a * a).addScaledVector(m.C1, 3 * a * a * u).addScaledVector(m.C2, 3 * a * u * u).addScaledVector(m.L, u * u * u);
      // the sway starts at the foot and reaches the cap late, so the head carries its weight
      const w = u * m.sway, c = m.seed, tl = t - u * 0.16;
      out.x += (MO.heave(tl, c, 1.6) - 0.5) * 2 * w;
      out.y += (MO.heave(tl, c + 40, 2.0) - 0.5) * w;
      out.z += (MO.heave(tl, c + 60, 1.8) - 0.5) * 0.8 * w;
      const tj = tl - m.jo, j = JOB(tj), u2 = u * u;
      if (j > 0) {
        if (m.job === 'nod') {
          // bursts of quick nodding, the cap bobbing across the stem
          const burst = Math.max(0, Math.sin(Math.PI * clamp01((tj - 1.5) / 0.9))) + Math.max(0, Math.sin(Math.PI * clamp01((tj - 2.7) / 0.6)));
          const n = Math.sin(2 * Math.PI * 3.2 * tl + m.ph) * burst * j;
          out.x += n * 0.05 * u2; out.y += n * 0.03 * u2;
        } else if (m.job === 'droop') {
          const g = SAG(tj) * j;
          out.y -= g * 0.32 * u2 * u; out.x -= Math.sign(m.L.x || 1) * g * 0.03 * u2;
        } else if (m.job === 'sweep') {
          out.x += (Math.sin(2 * Math.PI * (tj - 1.3) / 1.9 + m.ph) * 0.1 + pAim.x * 0.2) * u2 * j;
          out.y += pAim.y * 0.12 * u2 * j;
        }
      }
      // every cap leans a little towards the pointer
      out.x += pAim.x * 0.06 * u2 * j; out.y += pAim.y * 0.04 * u2 * j;
      return out;
    }
    function staticPt(m, u, out) {
      const a = 1 - u;
      b1.set(m.B.x, lerp(m.B.y, m.S.y, 0.6), m.B.z);
      return out.set(0, 0, 0).addScaledVector(m.B, a * a).addScaledVector(b1, 2 * a * u).addScaledVector(m.S, u * u);
    }

    /** Cap outer surface point in cap space: phi 0 apex to 1 margin. */
    const cap = { R: 0.2, H: 0.1, A: 2, sr: 0.03, lo0: 0, lo1: 0, o: 0 };
    function outer(phi, j, out) {
      const a = phi * cap.A;
      const wob = 1 + (0.045 * Math.sin(3 * (j / COLS) * 6.283 + cap.lo0) + 0.03 * Math.sin(7 * (j / COLS) * 6.283 + cap.lo1) * phi) * phi;
      const rr = cap.R * Math.sin(a) * wob, yy = cap.H * (Math.cos(a) - Math.cos(cap.A));
      return out.set(rr * cosT[j], yy, -rr * sinT[j]);
    }

    const tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), tip = V(0, 0, 0), T = V(0, 0, 0), capUp = V(0, 0, 0), X = V(0, 0, 0), Z = V(0, 0, 0);
    const WUP = V(0, 1, 0), FWD = V(0, 0, 1), YAX = V(0, 1, 0);
    const m4 = new THREE.Matrix4(), mi = new THREE.Matrix4(), sc = V(1, 1, 1), q = new THREE.Quaternion(), qt = new THREE.Quaternion();
    const pv = V(0, 0, 0), da = V(0, 0, 0), db = V(0, 0, 0), dn = V(0, 0, 0), nrm = new THREE.Matrix3();
    const capM = Array.from({ length: N }, () => new THREE.Matrix4());
    const capInfo = Array.from({ length: N }, () => ({ R: 0, open: 0 }));

    function buildCap(c, m, R, open, breath, M4) {
      const o = clamp01(open), over = Math.max(0, open - 1);
      cap.R = R * lerp(0.5, 1, o) * (1 + 0.07 * breath);
      cap.A = lerp(0.86 * Math.PI, 0.47 * Math.PI, o) - over * 0.9;
      cap.H = R * lerp(0.62, 0.5, o) * (1 - 0.16 * breath);
      cap.sr = m.stemR; cap.lo0 = m.lo[0]; cap.lo1 = m.lo[1];
      const base = c * per;
      // margin, for the underside
      for (let i = 0; i < cRows; i++) for (let j = 0; j < cCols; j++) {
        if (i < PO) outer(i / (PO - 1), j % COLS, pv);
        else {
          const f = (i - PO) / (PU - 1);
          outer(1, j % COLS, tmp);
          const rm = Math.hypot(tmp.x, tmp.z) * 0.975, ym = 0.012 * R;
          const rr = lerp(rm, cap.sr * 1.15, f);
          const yy = lerp(ym, cap.H * 0.32 * o + 0.01 * R, f * f) - gill[j] * 0.06 * R * o * Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.1)), 0.7);
          pv.set(rr * cosT[j], yy, -rr * sinT[j]);
        }
        pv.applyMatrix4(M4);
        const k = (base + i * cCols + j) * 3; cPos[k] = pv.x; cPos[k + 1] = pv.y; cPos[k + 2] = pv.z;
      }
      for (let i = 0; i < cRows; i++) for (let j = 0; j < cCols; j++) {
        const k = (base + i * cCols + j) * 3;
        if (i === 0) { cNor[k] = capUp.x; cNor[k + 1] = capUp.y; cNor[k + 2] = capUp.z; continue; }
        const i0 = i - 1, i1 = Math.min(cRows - 1, i + 1);
        const j0 = (j + COLS - 1) % COLS, j1 = (j + 1) % COLS;
        const k0 = (base + i0 * cCols + j) * 3, k1 = (base + i1 * cCols + j) * 3, l0 = (base + i * cCols + j0) * 3, l1 = (base + i * cCols + j1) * 3;
        da.set(cPos[k1] - cPos[k0], cPos[k1 + 1] - cPos[k0 + 1], cPos[k1 + 2] - cPos[k0 + 2]);
        db.set(cPos[l1] - cPos[l0], cPos[l1 + 1] - cPos[l0 + 1], cPos[l1 + 2] - cPos[l0 + 2]);
        dn.crossVectors(da, db);
        if (dn.lengthSq() < 1e-16) dn.copy(capUp);
        dn.normalize();
        cNor[k] = dn.x; cNor[k + 1] = dn.y; cNor[k + 2] = dn.z;
      }
      // warts on the top
      for (let w = 0; w < WARTS; w++) {
        const wi = c * WARTS + w, wa = wartAt[wi];
        outer(wa.phi, wa.j, tmp).applyMatrix4(M4);
        const kk = (base + Math.round(wa.phi * (PO - 1)) * cCols + wa.j) * 3;
        dn.set(cNor[kk], cNor[kk + 1], cNor[kk + 2]);
        qt.setFromUnitVectors(YAX, dn);
        const s = wa.s * cap.R * lerp(0.6, 1, o);
        sc.set(s, s * 0.45, s);
        mi.compose(tmp, qt, sc);
        warts.setMatrixAt(wi, mi);
      }
    }

    /** Cap frame at a tip: up blends the stem tangent with world up. */
    function capFrame(tipP, tan, twist, k, M4) {
      capUp.copy(tan).multiplyScalar(lerp(0.75, 0.25, k)).addScaledVector(WUP, lerp(0.55, 1, k)).normalize();
      q.setFromUnitVectors(YAX, capUp);
      qt.setFromAxisAngle(YAX, twist);
      q.multiply(qt);
      sc.set(1, 1, 1);
      M4.compose(tipP, q, sc);
    }

    // lumps at the bases (fixed)
    for (let c = 0; c < N + 4; c++) {
      const m = M[c % N], extra = c >= N;
      tmp.set(m.B.x + (extra ? r.range(-0.12, 0.12) : 0), floorY + 0.001, m.B.z + (extra ? r.range(-0.1, 0.1) : 0));
      tmp.x = Math.max(-halfW + 0.07, Math.min(halfW - 0.07, tmp.x)); tmp.z = Math.min(tmp.z, -0.38);
      const s = extra ? r.range(0.035, 0.055) : m.stemR * 2.4;
      sc.set(s, s * 0.55, s * 0.9); q.identity();
      mi.compose(tmp, q, sc); lumps.setMatrixAt(c, mi);
    }
    lumps.instanceMatrix.needsUpdate = true;

    const tipK = V(0, 0, 0), dTip = V(0, 0, 0), sq = V(0, 0, 0);
    let prevT = -1;
    // the form on screen when it was last posed static (woken or not), for a replay to blend out of
    const held = { on: false, wake: 0, yaw: 0, t: 0 };
    const scrapeAt = V(0, 0, 0);
    // cues, at most 7 in any second and 5 of those the minor ones
    const heard = [];
    const say = (t, name, o, minor = false) => {
      while (heard.length && (heard[0].t > t || heard[0].t < t - 1)) heard.shift();
      // the accents always get through (up to 7); the small sounds only fill a quiet second
      if (heard.length >= 7 || (minor && (heard.length >= (CHAINS ? 3 : 4) || heard.filter((h) => h.minor).length >= 2))) return;
      heard.push({ t, minor }); kit.cue(name, o);
    };

    // What the motion lab measures: each mushroom as a limb (foot to cap), and the thread tips.
    const PROBE_ROWS = [0, 24, 36, 46, 56, S_ROWS - 1];
    const stemProbe = M.map(() => PROBE_ROWS.map(() => [0, 0, 0, 0]));
    // the stems as drawn, every fourth row, and each cap as a head, for tools/chains.mjs
    const CH_ROWS = Array.from({ length: (S_ROWS - 1) / 4 + 1 }, (_, k) => k * 4);
    const chainPts = M.map(() => CH_ROWS.map(() => [0, 0, 0, 0]));
    root.userData.chains = () => M.map((m, c) => ({ name: `stem ${c + 1}`, pts: chainPts[c],
      head: CHAINS ? headProbe[c] : stemProbe[c][PROBE_ROWS.length - 1] }));
    const headProbe = M.map(() => [0, 0, 0, 0]);
    const Tc = M.map(() => V(0, 1, 0));
    // D24: the stems as chains through every fourth row, each cap a head on its tip (ENTITY-SYSTEM.md, "Chains
    // against each other")
    const chainSet = makeChains({ margin: 0.006, iterations: 12 });
    const ctl = M.map(() => CH_ROWS.map(() => V(0, 0, 0))), ctl0 = M.map(() => CH_ROWS.map(() => V(0, 0, 0)));
    const rowsC = M.map(() => Array.from({ length: S_ROWS }, () => V(0, 0, 0))), radC = M.map(() => new Float32Array(S_ROWS));
    const ST = M.map(() => ({ g: 0, open: 0, br: 0, R: 0, scraped: false, sa: V(0, 0, 0) }));
    const chs = M.map((m, c) => chainSet.add({ pts: ctl[c], radius: (j) => radC[c][CH_ROWS[j]],
      head: { radius: () => ST[c].R * 0.75, ahead: () => ST[c].R * 0.2 } }));
    const threadProbe = [0, 5, 10].map(() => [0, 0, 0, 0]);
    root.userData.parts = [
      ...M.map((m, c) => ({ name: `mushroom ${c + 1}`, objects: c === 0 ? [stems, capTop, capUnder, warts, rings] : [], probe: () => stemProbe[c] })),
      { name: 'threads', objects: [threads], probe: () => threadProbe },
    ];
    const aim = kit.follow({ hold: 0.35, cut: 0.7, rate: 1.4 });
    const woke = { on: false, wake: 0, yaw: 0, t: 0 };
    const self = {
      root,
      update(s) {
        const isStatic = s.phase === 'static';
        const t = isStatic ? 0 : s.t;
        // a replay starts from the form that was clicked and eases out of it over fromStatic
        const fs = isStatic ? 0 : (s.fromStatic || 0);
        if (isStatic) { held.on = woke.on; held.wake = woke.wake; held.yaw = woke.yaw; held.t = woke.t; }
        // settling, in three stages: the caps shut and shrink, the stems draw back down their own paths
        // through the opening, then the little closed cluster pushes up in the tray (eased, D122.12; stepped, alt)
        const k = isStatic ? 1 : s.phase === 'present' ? 0 : s.settle;
        // the pointer: sampled every 0.3 s and followed smoothly, so the caps turn to it a beat late
        if (!isStatic) {
          const dt = prevT >= 0 && t > prevT ? Math.min(0.1, t - prevT) : 0, pn = s.pointerNow;
          if (t - pAim.at > 0.3 || t < pAim.at) { pAim.at = t; pAim.tx = pn ? Math.max(-1, Math.min(1, pn.x * 1.6)) : 0; pAim.ty = pn ? Math.max(-0.6, Math.min(0.6, pn.y)) : 0; }
          const a = 1 - Math.exp(-dt * 3);
          pAim.x += (pAim.tx - pAim.x) * a; pAim.y += (pAim.ty - pAim.y) * a;
        } else { pAim.x = pAim.y = 0; pAim.at = -1; }
        // (eased, the caps' stage runs into the stems' so the settle never stands between them; the stems are
        // all the way down at 0.75, where the live form gives way to the static one)
        const kc = D122_12 ? MO.ease.smooth(k / 0.3) : MO.steps(k / 0.25, 3);
        const kr = D122_12 ? MO.ease.smooth((k - 0.2) / 0.55) : MO.steps((k - 0.25) / 0.5, 6);
        const ks = held3((k - 0.75) / 0.25, 3);
        const liveSide = k < 0.75;
        const passed = (at) => !isStatic && k === 0 && fs < 0.9 && prevT < at && t >= at;

        // threads: they creep out in one ease, then are drawn back the same way
        for (let n = 0; n < THREADS; n++) {
          const inf = thInfo[n];
          const g = liveSide ? threadAt(inf, t, n) * (1 - kr) : ks;
          const path = liveSide ? thLive[n] : thStatic[n];
          for (let i = 0; i < TH_ROWS; i++) {
            const f = i / (TH_ROWS - 1);
            const x = f * g * (TH_DENSE - 1), i0 = Math.min(TH_DENSE - 2, Math.floor(x)), fr = x - i0;
            const P = TP[i].copy(path[i0]).lerp(path[i0 + 1], fr);
            if (liveSide) {
              // the ends hanging down the front feel about, a wave running down each
              const hang = clamp01((x / (TH_DENSE - 1) - 0.56) / 0.44), tw = t - hang * 0.35;
              P.x += hang * hang * (0.05 * Math.sin(2 * Math.PI * tw / (0.9 + 0.1 * (n % 4)) + n * 1.7) + 0.02 * Math.sin(2 * Math.PI * tw * 1.7 + n));
              P.z += hang * hang * 0.03 * (0.5 + 0.5 * Math.sin(2 * Math.PI * tw / 1.3 + n * 2.3));
            }
            TR[i] = inf.w * (1 - 0.6 * f) * (liveSide ? 1 : 0.7) + 0.0025;
            if (liveSide && fs > 0) {
              const xs = f * (TH_DENSE - 1), j0 = Math.min(TH_DENSE - 2, Math.floor(xs));
              P.lerp(sq.copy(thStatic[n][j0]).lerp(thStatic[n][j0 + 1], xs - j0), fs);
              TR[i] = lerp(TR[i], inf.w * (1 - 0.6 * f) * 0.7 + 0.0025, fs);
            }
            kit.keepOut(P, TR[i] + 0.002);
          }
          // a row apart, a racing thread's straight segment can cut the corner of the folded stack:
          // where a segment's middle is held off, its two ends go with it
          for (let i = 0; i < TH_ROWS - 1; i++) {
            const r = Math.max(TR[i], TR[i + 1]) + 0.004;
            sq.copy(TP[i]).add(TP[i + 1]).multiplyScalar(0.5); dTip.copy(sq);
            kit.keepOut(sq, r);
            if (sq.distanceToSquared(dTip) > 1e-12) { sq.sub(dTip); TP[i].add(sq); TP[i + 1].add(sq); }
          }
          threads.set(n, TP, TR, WUP);
          const tpi = [0, 5, 10].indexOf(n);
          if (tpi >= 0) { const e = threadProbe[tpi], P = TP[TH_ROWS - 1]; e[0] = P.x; e[1] = P.y; e[2] = P.z; e[3] = TR[TH_ROWS - 1] + 0.004; }
          if (liveSide && g > 0 && g < 1 && kit.interior) kit.interior.touch(TP[TH_ROWS - 1], 0.25, TR[TH_ROWS - 1]);
        }
        threads.done();

        // stems and caps
        // one stem posed: its rows into SP and SR, the tangent at its tip into T, what the cap needs into st
        const poseStem = (c, st) => {
          const m = M[c];
          const g = liveSide ? growAt(m, t) * (1 - kr) : ks;
          const pulse = m.job === 'pulse' && liveSide ? PULSE(t - m.jo) * JOB(t - m.jo) : 0;
          for (let i = 0; i < S_ROWS; i++) {
            const f = i / (S_ROWS - 1);
            const P = SP[i];
            if (liveSide) {
              // the foot leads and the cap arrives a moment later, on the way up and when it pulls back in
              const gl = growAt(m, t - f * 0.05) * (1 - kr);
              stemPt(m, Math.max(0.0005, f * Math.max(0.02, gl) * (1 - 0.18 * pulse)), t, P);
            }
            else {
              staticPt(m, f * Math.max(0.02, g), P);
              // woken: the closed caps lean, a hitch at a time, towards whoever is at the glass
              if (woke.on) { P.x += woke.yaw * 0.05 * f * f * (0.6 + 0.4 * (c % 3) / 2); P.z += woke.wake * 0.02 * f * f; }
            }
            const bulb = 1 + 0.7 * Math.pow(1 - f, 6);
            SR[i] = (liveSide ? m.stemR * lerp(0.35, 1, clamp01(g * 1.5)) : m.stemR * 0.85 * lerp(0.35, 1, g)) * bulb * (1 - 0.18 * f);
            if (liveSide && fs > 0) {
              staticPt(m, f, sq);
              if (held.on) { sq.x += held.yaw * 0.05 * f * f * (0.6 + 0.4 * (c % 3) / 2); sq.z += held.wake * 0.02 * f * f; }
              P.lerp(sq, fs);
              SR[i] = lerp(SR[i], m.stemR * 0.85 * bulb * (1 - 0.18 * f), fs);
            }
          }
          T.subVectors(SP[S_ROWS - 1], SP[S_ROWS - 3]); if (T.lengthSq() < 1e-12) T.set(0, 1, 0); T.normalize();

          const W = liveSide ? held : woke;
          const openS = W.on ? W.wake * (0.14 + 0.06 * MO.boil(W.t, m.seed, 8, c)) : 0;
          const brS = W.on ? W.wake * MO.heave(W.t, m.seed, 1.4) : 0;
          const open = liveSide ? lerp(openAt(m, t) * (1 - kc), openS, fs) : openS;
          const br = liveSide ? lerp(breathAt(m, t) * (1 - kc), brS, fs) : brS;
          const R = liveSide ? lerp(m.R * clamp01(0.25 + g) * lerp(1, 0.3, kc), m.sR, fs) : m.sR * lerp(0.3, 1, g);
          // the cap is kept off the walls and boards as a whole; the top of the stem bends to follow it
          tipK.copy(SP[S_ROWS - 1]); kit.keepOut(tipK, R * 0.95 + 0.004); dTip.subVectors(tipK, SP[S_ROWS - 1]);
          if (dTip.lengthSq() > 0) for (let i = 1; i < S_ROWS; i++) { const f = i / (S_ROWS - 1); SP[i].addScaledVector(dTip, f * f); }
          let scraped = false;
          for (let i = 0; i < S_ROWS; i++) {
            sq.copy(SP[i]);
            kit.keepOut(SP[i], SR[i] * (Math.abs(i - RING_ROW) <= 2 ? 1.8 : 1) + 0.012, liveSide && fs < 0.5 ? 0.6 : 0);
            // dragged along the board stack on the way out
            if (!scraped && sq.x < -0.2 && sq.z > -0.4 && sq.z < 0.05 && sq.distanceToSquared(SP[i]) > 1e-6) { scraped = true; st.sa.copy(SP[i]); }
          }
          st.g = g; st.open = open; st.br = br; st.R = R; st.scraped = scraped;
        };
        // D24: all nine stems are posed first, then kept out of each other, caps included, as chains (the feet
        // stay where they grew, the tips give most); each row then follows the control points either side of
        // it. Alt: each stem is posed and drawn in turn, and may pass through another.
        if (CHAINS) {
          for (let c = 0; c < N; c++) {
            const st = ST[c];
            poseStem(c, st);
            Tc[c].copy(T);
            const rows = rowsC[c];
            for (let i = 0; i < S_ROWS; i++) { rows[i].copy(SP[i]); radC[c][i] = SR[i]; }
            for (let j = 0; j < CH_ROWS.length; j++) { ctl[c][j].copy(SP[CH_ROWS[j]]); ctl0[c][j].copy(SP[CH_ROWS[j]]); }
          }
          // (the static form unwoken is solved from nothing, so it is the same however it was reached; a
          // waking runs on its own clock)
          if (isStatic && !woke.on) chainSet.reset();
          chainSet.solve(isStatic ? (woke.on ? 1e4 + woke.t : 0) : t, (ch, j, p) => kit.keepOut(p, (j < CH_ROWS.length ? radC[ch.id][CH_ROWS[j]] : ST[ch.id].R * 0.75) + 0.012, 0));
          chainSet.heads();
        }
        for (let c = 0; c < N; c++) {
          const m = M[c], st = ST[c];
          if (CHAINS) {
            const rows = rowsC[c];
            for (let i = 0; i < S_ROWS; i++) {
              const j = Math.min(CH_ROWS.length - 2, i >> 2), f = (i - CH_ROWS[j]) / 4;
              const a = ctl[c][j], a0 = ctl0[c][j], b = ctl[c][j + 1], b0 = ctl0[c][j + 1];
              SP[i].set(rows[i].x + lerp(a.x - a0.x, b.x - b0.x, f), rows[i].y + lerp(a.y - a0.y, b.y - b0.y, f), rows[i].z + lerp(a.z - a0.z, b.z - b0.z, f));
              SR[i] = radC[c][i];
            }
            // the cap faces along the solved stem, taken before the walls bend its top (as poseStem does)
            // (a stem drawn right down has its top rows almost on each other; it keeps the posed direction)
            T.subVectors(SP[S_ROWS - 1], SP[S_ROWS - 3]); if (T.lengthSq() < 1.6e-5) T.copy(Tc[c]); else T.normalize();
            // then the cap is kept off the walls and boards as a whole again, and every row after it
            tipK.copy(SP[S_ROWS - 1]); kit.keepOut(tipK, st.R * 0.95 + 0.004); dTip.subVectors(tipK, SP[S_ROWS - 1]);
            if (dTip.lengthSq() > 0) for (let i = 1; i < S_ROWS; i++) { const f = i / (S_ROWS - 1); SP[i].addScaledVector(dTip, f * f); }
            for (let i = 0; i < S_ROWS; i++) kit.keepOut(SP[i], SR[i] * (Math.abs(i - RING_ROW) <= 2 ? 1.8 : 1) + 0.012, 0);
          } else poseStem(c, st);
          const { g, open, br, R, scraped } = st;
          if (scraped) scrapeAt.copy(st.sa);
          if (CHAINS) { const h = chs[c].hp, e = headProbe[c]; e[0] = h.x; e[1] = h.y; e[2] = h.z; e[3] = R * 0.75; }
          stems.set(c, SP, SR, FWD);
          for (let k = 0; k < CH_ROWS.length; k++) { const P = SP[CH_ROWS[k]], e = chainPts[c][k]; e[0] = P.x; e[1] = P.y; e[2] = P.z; e[3] = SR[CH_ROWS[k]]; }
          for (let q2 = 0; q2 < PROBE_ROWS.length; q2++) {
            const i = PROBE_ROWS[q2], e = stemProbe[c][q2], P = SP[i];
            e[0] = P.x; e[1] = P.y; e[2] = P.z; e[3] = SR[i];
          }
          tip.copy(SP[S_ROWS - 1]);
          capFrame(tip, T, m.tw, liveSide ? fs : 1, capM[c]);
          buildCap(c, m, R, open, br, capM[c]);
          capInfo[c].R = R; capInfo[c].open = open;
          { const e = stemProbe[c][PROBE_ROWS.length - 1]; e[0] = tip.x; e[1] = tip.y + R * 0.2; e[2] = tip.z; e[3] = R * 0.75; }

          // the ring, a third of the way down from the cap
          const ri = RING_ROW;
          tmp.copy(SP[ri]); tmp2.subVectors(SP[ri + 1], SP[ri - 1]).normalize();
          qt.setFromUnitVectors(FWD, tmp2);
          const rs = SR[ri] * 1.35 * (liveSide ? lerp(clamp01((g - 0.6) * 2.5), 0.9, fs) : 0.9 * g);
          sc.set(Math.max(1e-4, rs), Math.max(1e-4, rs), Math.max(1e-4, rs * 1.2));
          mi.compose(tmp, qt, sc); rings.setMatrixAt(c, mi);

          // the first lunge of every other stem creaks; the one by the chair heaves the floor under it
          const t0 = m.delay + WAIT;
          // each punch up is heard (the big ones crack), the cap tearing open is wet, and so are the jobs' jolts
          if (m.punch) {
            if (passed(t0 + 0.08)) say(t, 'snap', { p: tip, strength: 0.3 + m.R, bulk: 0.15 + m.R });
            if (passed(t0 + 0.53)) say(t, 'tick', { p: tip, strength: 0.35 + m.R, bulk: 0.2 + m.R });
            if (passed(t0 + 0.8)) say(t, 'wet', { p: tip, strength: 0.3 + m.R * 0.6, bulk: 0.2 }, true);
          } else if (passed(t0 + 0.1) && c === 3) say(t, 'creak', { p: tip, strength: 0.3 + m.R, bulk: 0.2 + m.R }, true);
          // the cap clears the lip of the opening with a knock
          if (liveSide && k === 0 && fs < 0.9) {
            const out = tip.z > 0.02 && t > 0.1;
            if (!m.punch && out && !m.wasOut && t - (m.outAt ?? -9) > 0.5 && t > t0) { m.outAt = t; say(t, 'tick', { p: tip, strength: 0.3 + m.R, bulk: 0.15 + m.R }); }
            m.wasOut = out;
          } else m.wasOut = isStatic || fs >= 0.9 ? true : m.wasOut;
          if (m.job === 'droop' && passed(2.6 + m.jo)) say(t, 'snap', { p: tip, strength: 0.55, bulk: 0.35 });
          if (m.job === 'pulse' && (passed(1.92 + m.jo) || passed(2.72 + m.jo))) say(t, 'wet', { p: tip, strength: 0.5, bulk: 0.35 });
          if (scraped && g < 1 && k === 0 && fs < 0.9 && !isStatic) kit.cue('scrape', { p: scrapeAt, strength: 0.3, bulk: 0.3 });
          // each lunge shoves the floor at the foot; the cap shoves whatever it passes on the way out
          if (kit.interior && k === 0) {
            if (passed(t0 + 0.1) || passed(t0 + 0.4)) kit.interior.touch(m.B, 0.8, m.stemR * 2.4);
            if (g > 0.05 && g < 1) kit.interior.touch(tip, 0.7, R * 0.8);
          }
          if (c % 3 === 0) for (let n = 0; n < 4; n++) if (passed(puffTime(m, n))) say(t, 'wet', { p: tip, strength: 0.25, bulk: 0.15 }, true);
        }
        stems.done();
        aPos.needsUpdate = true; aNor.needsUpdate = true;
        warts.instanceMatrix.needsUpdate = true; rings.instanceMatrix.needsUpdate = true;

        // spores
        for (let i = 0; i < SPORES + GLOWS; i++) {
          const glow = i >= SPORES, mesh = glow ? sGlow : spores, idx = glow ? i - SPORES : i;
          const inf = sInfo[i], m = M[inf.c];
          const te = puffTime(m, inf.n) + inf.jit, age = t - te;
          if (k > 0 || age < 0 || age > inf.life || te > 4.1) {
            sc.setScalar(1e-5); q.identity(); mi.compose(HIDE, q, sc); mesh.setMatrixAt(idx, mi); continue;
          }
          const x = age / inf.life;
          stemPt(m, Math.max(0.02, growAt(m, te)), te, tmp);
          const Rr = m.R * inf.rr * 0.8;
          tmp.x += Math.cos(inf.a) * Rr; tmp.z += Math.sin(inf.a) * Rr * 0.8; tmp.y -= 0.02;
          tmp.addScaledVector(inf.dir, inf.spd * ease.outCubic(Math.min(1, x * 1.6)));
          tmp.y += inf.rise * x * x + Math.sin(age * 5 + inf.a) * 0.015;
          tmp.x += Math.sin(age * 3 + inf.a * 2) * 0.03 * x;
          const sz = inf.sz * (glow ? 0.8 : 1) * Math.sqrt(Math.sin(Math.PI * x));
          kit.keepOut(tmp, sz);
          sc.setScalar(Math.max(1e-5, sz)); q.identity();
          mi.compose(tmp, q, sc); mesh.setMatrixAt(idx, mi);
        }
        spores.instanceMatrix.needsUpdate = true; sGlow.instanceMatrix.needsUpdate = true;
        prevT = isStatic ? -1 : t;
      },
      look(s) {
        const g = aim.update(Math.max(-1, Math.min(1, s.pointer.x)), 0, s);
        woke.on = true; woke.wake = s.wake; woke.yaw = g.yaw * s.wake; woke.t = s.t;
        try { self.update({ phase: 'static', settle: 1, t: 0 }); } finally { woke.on = false; }
      },
    };
    return self;
  },
};
