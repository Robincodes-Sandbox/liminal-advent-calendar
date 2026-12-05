/* Day 11: the shell. A coiled shell knocks against the boards inside the door, then against the
 * back wall, and spins out, growing as it comes; red ribs flick up along its whorls from the centre
 * outwards and spines pop out along the keel. The thing that lives in it looks out: seven soft arms
 * unroll from the glowing aperture one after another (never two neighbours together), each with its
 * own job (reaching, flapping, sweeping, coiling), and a slit-pupil eye peeks, opens and follows the
 * pointer. It lurches at the viewer, ducks shyly half into its shell and peeks back out, taps the air
 * at you twice with its reaching arm, preens a wave up its ribs, then snatches its arms back in (every other one whipping into a
 * coil) and is yanked home, rocking to rest. Static form: a small, tight shell standing on its edge
 * on the tray floor, spines short, the aperture closed. Replay blends from the held pose. */

import { color, mix, vec3, float, uv, sin, cos, smoothstep, luminance, normalView, positionLocal, mx_noise_float, viewportSharedTexture, screenUV,
  normalViewGeometry, faceDirection, positionView, cross, dot, abs, sign } from 'three/tsl';

const TWO_PI = Math.PI * 2;
const EXPAND = 2.0;                  // each whorl is this much bigger than the one inside it
const B_RATE = Math.log(EXPAND) / (Math.PI * 2);
const K_TUBE = 0.33;                 // tube radius as a share of the spiral radius
const WHORLS = 3.2;
const ROWS = 210, RADIAL = 24;
const RIBS_PER_WHORL = 14;
const RIB_WHORLS = 2.6;
const ARMS = 7, A_ROWS = 22;
const FLAT = 0.8;                    // the tube's cross-section is squashed side to side

/* Several tubes in one geometry, one draw call (same helper as days 9 and 10). */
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
  name: 'The shell',
  presentFor: 7.4,
  replayFrom: 0.46,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = kit.rng(1111);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;

    const shellMat = kit.mat(kit.shade(PALETTE.bone, 0.3), { rough: 0.3, side: 'double' });
    {
      // A nacre shell (Robin, 2026-12-05: "more shell textured ... a proper shimmering translucent kind of
      // shell"). Growth lines across the tube, fine and in bands, with brown flame bands between them and
      // faint spiral cords round it; a mother-of-pearl film over that whose hue turns with the angle you
      // see it from and drifts slowly, brightest towards the rim; and the room behind seen through it,
      // bent a little (day 2's cheap way: the frame drawn so far, read off where the normal points).
      const greyOf = (c) => { const l = luminance(c); return mix(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), kit.uniforms.grey); };
      const v = uv().y, w = uv().x, P = positionLocal, tm = kit.uniforms.time;
      const fine = sin(v.mul(700)).mul(0.5).add(0.5).pow(8);
      const band = sin(v.mul(130)).mul(0.5).add(0.5).pow(12);
      // flame stripes across the whorl, wavering, fading out towards the aperture as a nautilus's do
      const zig = sin(v.mul(95).add(sin(w.mul(TWO_PI)).mul(1.1)).add(mx_noise_float(vec3(v.mul(20), w.mul(2), 3.1)).mul(1.4)));
      const flame = smoothstep(0.2, 0.55, zig).mul(smoothstep(1.16, 1.0, v));
      const cord = sin(w.mul(TWO_PI * 9)).mul(0.5).add(0.5).pow(4);
      let c = mix(color('#F1E9D8'), color('#9A6236'), flame.mul(0.8));
      c = mix(c, color('#6E4C30'), band.mul(0.45)).mul(fine.mul(-0.3).add(1)).mul(cord.mul(0.08).add(0.96));
      const facing = normalView.z.abs(), graze = facing.oneMinus();
      const ph = graze.mul(2.2).add(mx_noise_float(P.mul(5)).mul(0.8)).add(v.mul(4)).add(tm.mul(0.12));
      const irid = vec3(cos(ph.mul(TWO_PI)), cos(ph.add(0.33).mul(TWO_PI)), cos(ph.add(0.67).mul(TWO_PI))).mul(0.5).add(0.5);
      c = mix(c, irid.mul(0.55).add(0.5), graze.pow(1.5).mul(0.5).add(0.1).mul(flame.mul(-0.6).add(1)));
      shellMat.colorNode = greyOf(c);
      shellMat.roughnessNode = float(0.22).add(fine.mul(0.14)).add(band.mul(0.25)).add(flame.mul(0.1)).add(kit.uniforms.grey.mul(0.35));
      // the growth lines raised a little, so the light catches every one
      {
        const Ng = normalViewGeometry.mul(faceDirection).normalize();
        const dpx = positionView.dFdx(), dpy = positionView.dFdy();
        const h = fine.add(band.mul(2.5)).mul(0.004), hx = h.dFdx(), hy = h.dFdy();
        const r1 = cross(dpy, Ng), r2 = cross(Ng, dpx), det = dot(dpx, r1);
        shellMat.normalNode = abs(det).mul(Ng).sub(sign(det).mul(r1.mul(hx).add(r2.mul(hy)))).normalize();
      }
      shellMat.emissiveNode = irid.mul(graze.pow(3).mul(0.3)).mul(float(1).sub(kit.uniforms.grey));
      shellMat.backdropNode = viewportSharedTexture(screenUV.add(normalView.xy.mul(-0.035))).rgb.mul(vec3(1.0, 0.92, 0.82));
      shellMat.backdropAlphaNode = smoothstep(0.2, 0.9, facing).mul(0.34).mul(float(1).sub(band.mul(0.6)).sub(flame.mul(0.6)).max(0)).mul(float(1).sub(kit.uniforms.grey.mul(0.6)));
    }
    const ribMat = kit.mat(PALETTE.red, { rough: 0.6 });
    const spineMat = kit.mat(PALETTE.redDark, { rough: 0.6 });
    const glowMat = kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.9 });
    const armMat = kit.mat(kit.tint(PALETTE.amber, 0.22), { rough: 0.6 });
    const bodyMat = kit.mat(kit.tint(PALETTE.amber, 0.22), { rough: 0.6, print: 'dots', printScale: 10 });
    const scleraMat = kit.mat(PALETTE.bone, { rough: 0.35 });
    const irisMat = kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.7 });
    const pupilMat = kit.mat(PALETTE.ink, { rough: 0.3 });
    const lidMat = kit.mat(kit.tint(PALETTE.red, 0.2), { rough: 0.6, side: 'double' });

    // Shell space: the spiral lies in the xy plane, the aperture at theta 0 (radius 1, pointing +y).
    const spiral = (th, p) => { const e = Math.exp(B_RATE * th); return p.set(e * Math.cos(th), e * Math.sin(th), 0); };
    const frame = (th, T, N) => {
      const c = Math.cos(th), s = Math.sin(th);
      T.set(B_RATE * c - s, B_RATE * s + c, 0).normalize();
      N.set(T.y, -T.x, 0);
    };
    const shell = new THREE.Group();
    root.add(shell);

    // The tube, built once.
    let tubeMesh = null;
    {
      const cols = RADIAL + 1, rows = ROWS + 1;
      const pos = new Float32Array(rows * cols * 3), nor = new Float32Array(rows * cols * 3), uvs = new Float32Array(rows * cols * 2);
      const idx = [];
      const C = V(0, 0, 0), T = V(0, 0, 0), N = V(0, 0, 0), n = V(0, 0, 0);
      for (let i = 0; i < rows; i++) {
        const u = i / ROWS, th = -WHORLS * Math.PI * 2 * (1 - u);
        spiral(th, C); frame(th, T, N);
        const e = Math.exp(B_RATE * th);
        const rr = K_TUBE * e * (1 + 0.02 * Math.sin(th * 46));
        for (let j = 0; j < cols; j++) {
          const ph = (j / RADIAL) * Math.PI * 2, cp = Math.cos(ph), sp = Math.sin(ph);
          const k = (i * cols + j) * 3;
          pos[k] = C.x + N.x * rr * cp; pos[k + 1] = C.y + N.y * rr * cp; pos[k + 2] = rr * sp * FLAT;
          n.set(N.x * cp, N.y * cp, sp / FLAT).normalize();
          nor[k] = n.x; nor[k + 1] = n.y; nor[k + 2] = n.z;
          uvs[(i * cols + j) * 2] = j / RADIAL; uvs[(i * cols + j) * 2 + 1] = u * WHORLS * 0.35 + (1 - e) * 0.2;
          if (i < ROWS && j < RADIAL) { const a = i * cols + j, b = a + cols; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex(idx);
      tubeMesh = kit.mesh(g, shellMat); shell.add(tubeMesh);
    }

    // Ribs (red collars round the tube) and spines on the keel of every other rib.
    const NRIB = Math.floor(RIBS_PER_WHORL * RIB_WHORLS);
    const ribs = kit.instanced(new THREE.TorusGeometry(1, 0.17, 8, 30), ribMat, NRIB);
    const spineGeo = new THREE.ConeGeometry(0.22, 1, 10, 1);
    spineGeo.translate(0, 0.5, 0);
    const NSP = Math.ceil(NRIB / 2);
    const spines = kit.instanced(spineGeo, spineMat, NSP);
    shell.add(ribs, spines);
    const ribTh = [];
    for (let i = 0; i < NRIB; i++) ribTh.push(-((i + 0.6) / RIBS_PER_WHORL) * Math.PI * 2);   // i = 0 nearest the aperture

    // The aperture: a flared lip, an amber glow inside, and the animal.
    const C0 = spiral(0, V(0, 0, 0)), T0 = V(0, 0, 0), N0 = V(0, 0, 0);
    frame(0, T0, N0);
    const lip = kit.mesh(new THREE.TorusGeometry(K_TUBE * 1.02, 0.03, 8, 36), ribMat);
    const glow = kit.mesh(new THREE.CircleGeometry(K_TUBE * 0.92, 32), glowMat);
    {
      const m = new THREE.Matrix4().makeBasis(N0, V(0, 0, 1), T0);
      lip.quaternion.setFromRotationMatrix(m); lip.position.copy(C0); lip.scale.set(1, FLAT, 1);
      glow.quaternion.setFromRotationMatrix(m); glow.position.copy(C0).addScaledVector(T0, -0.05); glow.scale.set(1, FLAT, 1);
    }
    shell.add(lip, glow);

    const arms = tubes(kit, armMat, { count: ARMS, segments: A_ROWS - 1, radial: 8 });
    shell.add(arms);
    const soft = kit.mesh(new THREE.SphereGeometry(1, 28, 18), bodyMat);
    shell.add(soft);
    const AP = Array.from({ length: A_ROWS }, () => V(0, 0, 0)), AR = new Float32Array(A_ROWS);
    const armInfo = [];
    for (let a = 0; a < ARMS; a++) {
      const ang = (a / ARMS) * Math.PI * 2 + 0.2;
      armInfo.push({ ang, len: r.range(0.65, 0.9), curl: r.range(2.6, 3.6) * (Math.cos(ang) > 0 ? 1 : -1), ph: r.range(0, 6.28), sp: r.range(2.2, 3.4) });
    }

    // The eye sits on the near flank of the body, just out of the aperture.
    const eye = new THREE.Group();
    const look = new THREE.Group();
    const sclera = kit.mesh(new THREE.SphereGeometry(0.1, 28, 20), scleraMat);
    const iris = kit.mesh(new THREE.CircleGeometry(0.062, 28), irisMat); iris.position.z = 0.0995;
    const pupil = kit.mesh(new THREE.CircleGeometry(0.05, 24), pupilMat); pupil.position.z = 0.1002; pupil.scale.set(1, 0.22, 1);
    look.add(sclera, iris, pupil);
    const lidGeo = new THREE.SphereGeometry(0.108, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const lidTop = kit.mesh(lidGeo, lidMat), lidBot = kit.mesh(lidGeo, lidMat);
    lidBot.rotation.x = Math.PI;
    eye.add(look, lidTop, lidBot);
    shell.add(eye);
    const EYE_AT = V(0, 0, 0).copy(C0).addScaledVector(T0, 0.1).addScaledVector(N0, -0.02);
    EYE_AT.z = K_TUBE * FLAT * 0.7;


    // Poses.
    const M = kit.motion;
    const LIVE_POS = V(0.05, 0.12, 1.25), L_SCALE = 0.66;
    const S_POS = V(0.06, floorY + 0.302, -cavity.d * 0.55), S_SCALE = 0.25;
    const S_ROT = new THREE.Euler(0.08, 0.32, 0.55);
    const qS = new THREE.Quaternion().setFromEuler(S_ROT), qL = new THREE.Quaternion(), eu = new THREE.Euler();
    const VIEW = V(0, 0.3, 8);
    const TAU = Math.PI * 2;

    // Inside first, while the boards fold across: it rolls left into the folded boards, recoils, rolls back
    // into the back wall, recoils, then lunges out, growing as it comes, the spin it carries stopped in one cut.
    // It hangs out front, alive (heave, sway and roll on their own periods) and lurches at you once. The
    // arms are snatched in, it is yanked back and lands home, rocking, on its edge.
    const KNOCK_L = 0.16, KNOCK_J = 0.36, SPIN_CUT = 0.72, LURCH = 2.4, SNATCH = 6.2, YANK = 6.38, HOME = 6.98;
    const MID = V(0.06, 0.04, 0.85);
    const PX = M.track([[0, S_POS.x], [KNOCK_L, S_POS.x - 0.1, 'strike'], [0.26, S_POS.x - 0.06, 'smooth'], [KNOCK_J, S_POS.x + 0.08, 'strike'],
      [0.46, S_POS.x + 0.04, 'smooth'], [0.86, LIVE_POS.x, 'lunge'], [YANK, LIVE_POS.x], [YANK + 0.14, MID.x, 'lunge'], [HOME, S_POS.x, 'smooth']]);
    const PY = M.track([[0, S_POS.y], [KNOCK_L, S_POS.y + 0.03, 'strike'], [0.46, S_POS.y + 0.02, 'smooth'], [0.86, LIVE_POS.y, 'lunge'], [YANK, LIVE_POS.y],
      [YANK + 0.14, MID.y, 'lunge'], [HOME, S_POS.y + 0.03, 'smooth'], [7.12, S_POS.y, 'smooth'], [7.26, S_POS.y + 0.008, 'smooth'], [7.4, S_POS.y, 'smooth']]);
    const PZ = M.track([[0, S_POS.z], [KNOCK_L, S_POS.z + 0.42, 'strike'], [0.26, S_POS.z + 0.18, 'smooth'], [KNOCK_J, S_POS.z - 0.24, 'strike'],
      [0.46, S_POS.z - 0.16, 'smooth'], [0.86, LIVE_POS.z, 'lunge'], [YANK, LIVE_POS.z], [YANK + 0.14, MID.z, 'lunge'], [HOME, S_POS.z + 0.12, 'smooth'], [7.16, S_POS.z, 'smooth']]);
    const SZ = M.track([[0, S_SCALE], [0.46, S_SCALE], [0.86, L_SCALE, 'lunge'], [YANK, L_SCALE], [YANK + 0.14, 0.56, 'lunge'],
      [6.72, 0.31, 'smooth'], [HOME, 0.3, 'smooth'], [7.2, S_SCALE, 'smooth']]);
    const SPIN = M.track([[0, S_ROT.z], [KNOCK_L, S_ROT.z + 1.0, 'strike'], [0.26, S_ROT.z + 0.8, 'smooth'], [KNOCK_J, S_ROT.z + 1.9, 'strike'],
      [0.46, S_ROT.z + 1.6, 'smooth'], [SPIN_CUT, -1.0, 'lunge'], [SPIN_CUT + 0.05, -0.55, 'snap'], [0.98, -0.3, 'smooth'], [YANK, -0.3],
      [YANK + 0.14, 0.4, 'lunge'], [HOME, S_ROT.z + TAU + 0.25, 'smooth'], [7.12, S_ROT.z + TAU - 0.12, 'smooth'], [7.26, S_ROT.z + TAU + 0.05, 'smooth'], [7.4, S_ROT.z + TAU, 'smooth']]);
    const YAW = M.track([[0, S_ROT.y], [0.46, S_ROT.y], [0.86, -0.38, 'lunge'], [YANK, -0.38], [HOME, S_ROT.y, 'smooth']]);
    const PITCH = M.track([[0, S_ROT.x], [0.46, S_ROT.x], [0.86, 0.06, 'lunge'], [YANK, 0.06], [HOME, S_ROT.x, 'smooth']]);
    // how much it is hanging out front, alive: the sway, heave and roll ride on this
    const HANG = M.track([[0.8, 0], [1.1, 1, 'smooth'], [SNATCH, 1], [YANK, 0, 'smooth']]);
    const LUNGE_AT = M.track([[LURCH, 0], [LURCH + 0.12, 1, 'lunge'], [LURCH + 0.6, 0, 'smooth']]);
    // the animal: out of the aperture from 1.0, snatched in at SNATCH; each arm a little after the last
    const BODY = M.track([[0.98, 0], [1.62, 1, 'smooth'], [SNATCH, 1], [SNATCH + 0.14, 0, 'strike']]);
    const EYE = M.track([[1.42, 0], [1.5, 0.4, 'lunge'], [1.58, 0.4], [1.72, 1, 'lunge'], [6.1, 1], [6.18, 0, 'strike']]);
    const BLINKS = [2.05, 2.78, 4.3, 4.48, 5.85];
    // Three more seconds of it out front, with a little character (Robin, 2026-12-05: "give it a few more
    // little personality things"). Shy: after the lurch it ducks half into its shell and turns away, the eye
    // narrowed, then peeks back out and blinks twice. Then the reaching arm stretches out at you and taps
    // the air twice, as though at glass. Then it preens: a wave runs up the ribs from the centre out, and it
    // rolls a little on the swell before it is snatched in.
    const SHY = M.track([[3.0, 0], [3.2, 1, 'lunge'], [3.72, 1], [4.12, 0, 'smooth']]);
    const TAPK = M.track([[4.55, 0], [4.85, 1, 'smooth'], [5.3, 1], [5.6, 0, 'smooth']]);
    const JAB = M.track([[4.86, 0], [4.94, 1, 'strike'], [5.03, 0, 'smooth'], [5.1, 1, 'strike'], [5.22, 0, 'smooth']]);
    const PREEN = M.track([[5.35, 0], [5.72, 1, 'smooth'], [6.05, 0.3, 'smooth']]);
    const WAVE0 = 5.4, WAVE_SPAN = 0.45;
    // ribs flick up from the centre outwards, overshoot a little and settle; spines pop after them
    const RIB = [], SPN = [];
    for (let i = 0; i < NRIB; i++) {
      const o = (NRIB - 1 - i) / NRIB, at = 0.62 + o * 0.7;
      RIB.push(M.track([[0, 1], [0.12 + o * 0.12, 0.62, 'smooth'], [at, 0.62], [at + 0.08, 1.18, 'lunge'], [at + 0.2, 1.08, 'smooth'],
        [6.36 + o * 0.25, 1.08], [6.56 + o * 0.25, 1, 'smooth']]));
      const sa = 1.0 + o * 0.6;
      SPN.push(M.track([[0, 0.45], [sa, 0.45], [sa + 0.07, 1.08, 'lunge'], [sa + 0.18, 1, 'smooth'], [6.4, 1], [6.75, 0.45, 'smooth']]));
    }
    // what each arm does while it is out, one job each, neighbours never the same
    const JOBS = ['reach', 'flap', 'sweep', 'coil', 'reach', 'sweep', 'flap'];
    // the order they come out and are snatched back in: never two neighbours together
    const ORDER = [0, 4, 1, 5, 2, 6, 3];

    // The body's outline in shell space, sampled on the rim of the tube and the spine tips, so the whole
    // shell (not just its centre) is kept off the boards, the lip and the walls.
    const OUTLINE = [];
    for (let th = -WHORLS * Math.PI * 2 + 2.5; th <= 0.001; th += 0.2) {
      const c = spiral(th, V(0, 0, 0)), t1 = V(0, 0, 0), n1 = V(0, 0, 0);
      frame(th, t1, n1);
      const rr = K_TUBE * Math.exp(B_RATE * th);
      // the ribs' collar all the way round (their torus reaches 1.17 of the tube), and the spine tips
      for (let a = 0; a < 8; a++) {
        const ca = Math.cos(a * Math.PI / 4), sa = Math.sin(a * Math.PI / 4);
        OUTLINE.push(c.clone().addScaledVector(n1, rr * 1.2 * ca).add(V(0, 0, rr * 1.2 * FLAT * sa)));
      }
      OUTLINE.push(c.clone().addScaledVector(n1, rr * 2.12));
    }
    const ow = V(0, 0, 0), op = V(0, 0, 0), mS = new THREE.Matrix4();
    const keepShell = (press) => {
      for (let pass = 0; pass < 5; pass++) {
        mS.compose(shell.position, shell.quaternion, shell.scale);
        let best = 0; op.set(0, 0, 0);
        for (const o of OUTLINE) {
          ow.copy(o).applyMatrix4(mS); const x = ow.x, y = ow.y, z = ow.z;
          kit.keepOut(ow, 0.016, pass === 0 ? press : 0);
          const d2 = (ow.x - x) ** 2 + (ow.y - y) ** 2 + (ow.z - z) ** 2;
          if (d2 > best) { best = d2; op.set(ow.x - x, ow.y - y, ow.z - z); }
        }
        if (best < 1e-10) break;
        shell.position.add(op);
      }
      mS.compose(shell.position, shell.quaternion, shell.scale);
    };

    // The eye watches you while it plays (s.pointerNow, day 1's way): it fixes where the pointer is, holds,
    // and re-aims in a three-frame cut once the pointer has moved far enough and the hold is up.
    const eyeRoot = V(0, 0, 0);
    const pAim = { y0: 0, p0: 0, y1: 0, p1: 0, at: -1e9, hold: 0, t: -1e9, n: 0, w0: 0, w1: 0 };
    const cutK = (t) => Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3);
    function pointerAim(s, t, ownY, ownP) {
      if (t < pAim.t || s.phase === 'static') { pAim.y0 = pAim.y1 = ownY; pAim.p0 = pAim.p1 = ownP; pAim.w0 = pAim.w1 = 0; pAim.at = -1e9; }
      pAim.t = t;
      const p = s.pointerNow;
      let wy = ownY, wp = ownP, ww = 0;
      if (p) {
        wy = Math.max(-0.7, Math.min(0.7, Math.atan2(p.x - eyeRoot.x, p.z - eyeRoot.z)));
        wp = Math.max(-0.5, Math.min(0.5, Math.atan2(p.y - eyeRoot.y, Math.hypot(p.x - eyeRoot.x, p.z - eyeRoot.z))));
        ww = 1;
      }
      const far = Math.abs(wy - pAim.y1) + Math.abs(wp - pAim.p1) + Math.abs(ww - pAim.w1);
      if (far > 0.05 && (t - pAim.at > pAim.hold || ww !== pAim.w1)) {
        const k = cutK(t);
        pAim.y0 = lerp(pAim.y0, pAim.y1, k); pAim.p0 = lerp(pAim.p0, pAim.p1, k); pAim.w0 = lerp(pAim.w0, pAim.w1, k);
        pAim.y1 = wy; pAim.p1 = wp; pAim.w1 = ww; pAim.at = t; pAim.n++;
        pAim.hold = 0.28 + 0.3 * M.hash(pAim.n, 47);
      }
      const k = cutK(t);
      return [lerp(pAim.y0, pAim.y1, k), lerp(pAim.p0, pAim.p1, k), lerp(pAim.w0, pAim.w1, k)];
    }

    // The form a replay starts from (s.fromStatic): whatever was last on screen at rest, the static form or
    // the woken one look() posed, kept as drawn, so the replay blends out of it without a jump.
    const held = { pos: S_POS.clone(), quat: qS.clone(), scale: S_SCALE, eo: 0, lookQ: new THREE.Quaternion(), lidA: 0 };
    const hold = (lidA) => {
      held.pos.copy(shell.position); held.quat.copy(shell.quaternion); held.scale = shell.scale.x;
      held.eo = eyeState.eo; held.lookQ.copy(look.quaternion); held.lidA = lidA;
    };
    const eyeState = { eo: 0 };

    // Sound: snaps and contacts, at most seven cues in any second (five of them minor).
    const heard = { t: -1, log: [] };
    const say = (t, name, o, minor = false) => {
      while (heard.log.length && heard.log[0].t <= t - 1) heard.log.shift();
      if (heard.log.length >= 7 || (minor && heard.log.filter((x) => x.minor).length >= 5)) return;
      heard.log.push({ t, minor });
      kit.cue(name, o);
    };

    const m4 = new THREE.Matrix4(), sc = V(1, 1, 1), C = V(0, 0, 0), T = V(0, 0, 0), N = V(0, 0, 0), Bz = V(0, 0, 1);
    const tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), dir = V(0, 0, 0), side = V(0, 0, 0), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), invS = new THREE.Matrix4();
    const HIDE = V(0, 0, 0).copy(C0).addScaledVector(T0, -0.12);
    const woke = { on: false, wake: 0, yaw: 0, pitch: 0 };
    const eyeAim = kit.follow({ hold: 0.3, cut: 0.8, rate: 1.4 });
    const toV = V(0, 0, 1), qi = new THREE.Quaternion();

    // Parts for the motion lab and the clip check, in root space: the shell, each arm, the eye.
    const SHELL_PTS = [C0.clone(), V(0, 0, 0), spiral(-Math.PI, V(0, 0, 0))];
    const armProbe = Array.from({ length: ARMS }, () => []);
    const PICK = [0, 4, 8, 12, 16, A_ROWS - 1];
    const probeOf = (p, r) => { tmp.copy(p).applyMatrix4(mS); return [tmp.x, tmp.y, tmp.z, r]; };
    root.userData.parts = [
      { name: 'shell', objects: [tubeMesh, ribs, spines, lip, glow, soft], probe: () => SHELL_PTS.map((p, k) => probeOf(p, (k === 1 ? 0.25 : 0.35) * shell.scale.x)) },
      ...armInfo.map((A, a) => ({ name: `arm ${a + 1}`, objects: a === 0 ? [arms] : [], probe: () => armProbe[a] })),
      { name: 'eye', group: 'shell', objects: [eye], probe: () => [probeOf(eye.position, 0.1 * eye.scale.x * shell.scale.x)] },
    ];

    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const t = staticPose ? 0 : s.t;
        const live = staticPose ? 0 : 1 - M.ease.smooth(s.settle), k = 1 - live;
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        if (t < heard.t) heard.log.length = 0;
        const crossed = (at) => heard.t < at && t >= at;

        // the shell: designed curves, and while it hangs out front its own heave, sway and roll
        const hang = HANG(t), lz = LUNGE_AT(t), shy = SHY(t), tap = TAPK(t), preen = PREEN(t);
        tmp.set(PX(t) + 0.03 * Math.sin(TAU * t / 1.7) * hang + 0.05 * shy,
          PY(t) + 0.035 * Math.sin(TAU * t / 1.15 + 1) * hang + 0.06 * lz - 0.04 * shy + 0.03 * preen,
          PZ(t) + 0.26 * lz - 0.14 * shy + 0.06 * tap);
        eu.set(PITCH(t) + 0.06 * Math.sin(TAU * t / 1.3) * hang - 0.18 * lz + 0.12 * shy,
          YAW(t) + 0.12 * Math.sin(TAU * t / 2.1 + 0.5) * hang + 0.5 * shy,
          SPIN(t) + 0.08 * Math.sin(TAU * t / 0.95 + 2) * hang - 0.2 * shy + 0.35 * preen * Math.sin(TAU * (t - 5.35) / 0.8));
        qL.setFromEuler(eu);
        shell.position.copy(tmp).lerp(S_POS, k).lerp(held.pos, fs);
        shell.quaternion.copy(qL).slerp(qS, k).slerp(held.quat, fs);
        shell.scale.setScalar(lerp(lerp(S_SCALE, SZ(t) * (1 + 0.1 * lz), live), held.scale, fs));
        // it shoves the folded boards on its way about, inside and on the way out
        keepShell(!staticPose && t < 1.0 ? 0.8 : 0);

        for (let i = 0; i < NRIB; i++) {
          const th = ribTh[i];
          spiral(th, C); frame(th, T, N);
          const e = Math.exp(B_RATE * th), rr = K_TUBE * e;
          const wv = clamp01(1 - Math.abs((t - WAVE0 - ((NRIB - 1 - i) / NRIB) * WAVE_SPAN) / 0.1));
          const g = lerp(lerp(1, RIB[i](t) + 0.24 * wv * wv * (3 - 2 * wv), live), 1, fs);
          m4.makeBasis(N, Bz, T);
          m4.scale(sc.set(rr * g, rr * FLAT * g, rr));
          m4.setPosition(C);
          ribs.setMatrixAt(i, m4);
          if (i % 2 === 0) {
            const sg = lerp(lerp(0.45, SPN[i](t), live), 0.45, fs);
            tmp.copy(C).addScaledVector(N, rr * 0.92);
            m4.makeBasis(T, N, Bz);
            m4.scale(sc.set(rr * 0.9, rr * 1.1 * sg, rr * 0.9));
            m4.setPosition(tmp);
            spines.setMatrixAt(i / 2, m4);
          }
        }
        ribs.instanceMatrix.needsUpdate = true; spines.instanceMatrix.needsUpdate = true;

        // the arms: unroll from a tight coil, then each does its own job, the tip trailing the root
        const shyIn = 1 - 0.55 * shy;
        const bodyAll = live * (1 - fs) * BODY(t) * shyIn;
        // which way the viewer is, in shell space, for the reaching arm's taps
        toV.copy(VIEW).sub(shell.position).applyQuaternion(qi.copy(shell.quaternion).invert()).normalize();
        const jab = JAB(t);
        for (let a = 0; a < ARMS; a++) {
          const A = armInfo[a], job = JOBS[a];
          const out = BODY(t - ORDER[a] * (t < 2.5 ? 0.06 : 0.03));
          // shy: the arms go in one after another in their own order, the even ones drawn half in,
          // the odd ones mostly left out but wound up into coils
          const shyA = SHY(t - ORDER[a] * 0.07), coy = a % 2;
          const body = live * (1 - fs) * M.ease.smooth(Math.min(out, 1)) * (1 - (coy ? 0.2 : 0.6) * shyA);
          const tp = a === 0 ? tap : 0;
          // snatched in, every other arm whips into a coil as it goes; the rest pull straight in
          const whip = t > SNATCH && a % 2 ? 1 + 1.6 * (1 - out) : 1;
          if (body <= 0.001) {
            for (let i = 0; i < A_ROWS; i++) AP[i].copy(C0).addScaledVector(T0, -0.08 - i * 1e-3);
            AR.fill(1e-4);
            arms.set(a, AP, AR, Bz);
            armProbe[a] = PICK.map((i) => probeOf(AP[i], 1e-4));
            continue;
          }
          const ph = A.ph, w = (x) => Math.sin(x);
          let ang0 = A.ang, len = A.len * (1 + 0.45 * tp + 0.22 * jab * tp), curl = A.curl * (2.2 - 1.2 * body) * whip * (1 - 0.75 * tp) * (1 + (coy ? 0.9 : 0.1) * shyA), flap = 0;
          if (job === 'sweep') ang0 += 0.22 * w(TAU * t / 1.3 + ph) * body;
                    const ca = Math.cos(ang0), sa = Math.sin(ang0);
          side.copy(N0).multiplyScalar(-sa).addScaledVector(Bz, ca);
          tmp.copy(C0).addScaledVector(N0, ca * K_TUBE * 0.45).add(tmp2.set(0, 0, sa * K_TUBE * 0.45 * FLAT)).addScaledVector(T0, -0.04);
          const seg0 = (len * body) / (A_ROWS - 1);
          for (let i = 0; i < A_ROWS; i++) {
            const f = i / (A_ROWS - 1);
            if (i > 0) {
              // a slow wave down every arm (the tip a beat behind the root), and the arm's own job on top
              // (phase lags here put the tip about four frames behind the thick of the arm)
              const wp = 4.5 / A.sp, ta = TAU * t / wp + ph - f * 0.42 * 1.6 / wp;
              let c = curl * f * f * (0.75 + 0.25 * w(ta));
              if (job === 'coil') c *= 1 + 0.45 * w(TAU * t / 1.1 + ph - f * 0.62);
              if (job === 'flap') flap = 0.8 * f * f * w(TAU * t * 1.6 + ph - f * 1.08) * body;
              else if (job === 'sweep') flap = -0.25 * f * f * w(TAU * t / 1.3 + ph - f * 0.55) * body;
              else flap = 0.1 * f * w(ta);
              const seg = job === 'reach' ? seg0 * (1 + 0.3 * w(TAU * t / 0.9 + ph - f * 0.75)) : seg0;
              const ang = c * body;
              dir.copy(T0).multiplyScalar(Math.cos(ang)).addScaledVector(N0, ca * Math.sin(ang)).add(tmp2.set(0, 0, sa * Math.sin(ang)));
              dir.addScaledVector(N0, ca * 0.7).add(tmp2.set(0, 0, sa * 0.7)).addScaledVector(side, flap).normalize();
              if (tp > 0) dir.lerp(toV, tp * Math.min(1, f * 1.6) * 0.85).normalize();
              tmp.addScaledVector(dir, seg);
            }
            AP[i].copy(tmp);
            AR[i] = (0.1 * (1 - 0.8 * f) + 0.008) * (0.4 + 0.6 * body);
          }
          arms.set(a, AP, AR, Bz);
          armProbe[a] = PICK.map((i) => probeOf(AP[i], AR[i] * shell.scale.x));
        }
        arms.done();
        if (bodyAll > 0.001) {
          m4.makeBasis(N0, Bz, T0); m4.scale(sc.set(K_TUBE * 0.85, K_TUBE * FLAT * 0.85, K_TUBE * (0.4 + 0.5 * bodyAll)));
          m4.setPosition(tmp.copy(C0).addScaledVector(T0, -0.06 + 0.05 * bodyAll));
          soft.matrix.copy(m4); soft.matrix.decompose(soft.position, soft.quaternion, soft.scale);
        } else { soft.position.copy(C0).addScaledVector(T0, -0.15); soft.scale.setScalar(1e-4); }

        // the eye: opens once the arms are out, watches the viewer, and the pointer when there is one
        let eo = woke.on ? 0.6 * woke.wake : live * EYE(t) * (1 - 0.5 * shy);
        eo = lerp(eo, held.eo, fs);
        eyeState.eo = eo;
        eye.position.copy(HIDE).lerp(EYE_AT, M.ease.smooth(eo / 0.15));
        eye.scale.setScalar(lerp(0.3, 1.5, eo));
        let blink = 0;
        for (const b of BLINKS) blink = Math.max(blink, Math.sin(Math.PI * clamp01((t - b) / 0.16)));
        const open = eo * (1 - blink * live);
        eyeRoot.copy(eye.position).applyMatrix4(mS);
        if (woke.on) tmp.set(Math.sin(woke.yaw) * Math.cos(woke.pitch), Math.sin(woke.pitch), Math.cos(woke.yaw) * Math.cos(woke.pitch)).multiplyScalar(8).add(eyeRoot);
        else {
          tmp.copy(VIEW); tmp.x += M.fixate(t, 8) * 0.25; tmp.y += M.fixate(t, 9) * 0.2;
          const oy = Math.atan2(tmp.x - eyeRoot.x, tmp.z - eyeRoot.z), op2 = Math.atan2(tmp.y - eyeRoot.y, Math.hypot(tmp.x - eyeRoot.x, tmp.z - eyeRoot.z));
          const [py, pp, pw] = pointerAim(s, t, oy, op2);
          const ww = pw * live * 0.85, gy = lerp(oy, py, ww), gp = lerp(op2, pp, ww);
          tmp.set(Math.sin(gy) * Math.cos(gp), Math.sin(gp), Math.cos(gy) * Math.cos(gp)).multiplyScalar(8).add(eyeRoot);
        }
        invS.copy(mS).invert();
        tmp.applyMatrix4(invS).sub(eye.position).normalize();
        q.setFromUnitVectors(Bz, tmp);
        look.quaternion.identity().slerp(q, eo).slerp(held.lookQ, fs);
        const lidA = lerp(lerp(0, 1.25, open), held.lidA, fs);
        lidTop.quaternion.copy(look.quaternion).multiply(qa.setFromEuler(eu.set(-lidA, 0, 0)));
        lidBot.quaternion.copy(look.quaternion).multiply(qa.setFromEuler(eu.set(Math.PI + lidA, 0, 0)));

        if (staticPose) { hold(lidA); heard.t = -1; return; }
        if (!woke.on && t > heard.t && fs < 0.9) cues(t);
        heard.t = t;

        function cues(t) {
          const at = shell.position, big = shell.scale.x / L_SCALE;
          if (crossed(KNOCK_L - 0.03)) say(t, 'thud', { p: at, strength: 0.4, bulk: 0.25 });
          if (crossed(KNOCK_J - 0.03)) {
            say(t, 'thud', { p: at, strength: 0.5, bulk: 0.3 });
            if (kit.interior) { const j = kit.interior.prop?.('jars'); kit.interior.touch(j ? j.p : at, 0.9, 0.1); }
          }
          if (crossed(0.46)) say(t, 'scrape', { p: at, strength: 0.4, bulk: 0.4 });
          if (crossed(0.5)) say(t, 'tick', { p: at, strength: 0.35, bulk: 0.2 }, true);
          if (crossed(SPIN_CUT)) say(t, 'snap', { p: at, strength: 0.6, bulk: 0.6 });
          for (let i = 0; i < NRIB; i += 12) if (crossed(0.62 + ((NRIB - 1 - i) / NRIB) * 0.7 + 0.04)) say(t, 'tick', { p: at, strength: 0.3, bulk: 0.15 }, true);
          if (crossed(1.0)) say(t, 'wet', { p: at, strength: 0.45, bulk: 0.4 });
          if (crossed(1.42)) say(t, 'wet', { p: at, strength: 0.7, bulk: 0.35 });
          if (crossed(6.16)) say(t, 'tick', { p: at, strength: 0.4, bulk: 0.2 });
          if (crossed(LURCH)) { say(t, 'snap', { p: at, strength: 0.75, bulk: 0.7 }); say(t, 'wet', { p: at, strength: 0.85, bulk: 0.6 }); }
          if (crossed(3.03)) say(t, 'wet', { p: at, strength: 0.5, bulk: 0.35 });
          if (crossed(3.9)) say(t, 'wet', { p: at, strength: 0.35, bulk: 0.25 }, true);
          if (crossed(4.94)) say(t, 'tick', { p: at, strength: 0.55, bulk: 0.15 });
          if (crossed(5.1)) say(t, 'tick', { p: at, strength: 0.6, bulk: 0.15 });
          if (crossed(WAVE0 + 0.05)) say(t, 'tick', { p: at, strength: 0.3, bulk: 0.2 }, true);
          if (crossed(WAVE0 + WAVE_SPAN)) say(t, 'tick', { p: at, strength: 0.35, bulk: 0.25 }, true);
          if (crossed(SNATCH + 0.11)) say(t, 'wet', { p: at, strength: 0.6, bulk: 0.4 });
          if (crossed(6.49)) say(t, 'wet', { p: at, strength: 0.5, bulk: 0.3 }, true);
          if (crossed(6.57)) say(t, 'scrape', { p: at, strength: 0.45, bulk: 0.4 });
          if (crossed(YANK)) say(t, 'snap', { p: at, strength: 0.75, bulk: 0.6 * big });
          if (crossed(HOME - 0.02)) say(t, 'thud', { p: at, strength: 0.55, bulk: 0.4 });
          if (crossed(7.12)) say(t, 'tick', { p: at, strength: 0.3, bulk: 0.2 }, true);
          if (crossed(7.26)) say(t, 'tick', { p: at, strength: 0.2, bulk: 0.15 }, true);
        }
      },
      look(s) {
        // at the pointer, from where the eye sits in the static shell (the last pose drawn)
        const p = s.pointer, dx = p.x - eyeRoot.x, dy = p.y - eyeRoot.y, dz = Math.max(0.3, p.z + 0.6 - eyeRoot.z);
        const g = eyeAim.update(Math.max(-0.8, Math.min(0.8, Math.atan2(dx, dz))), Math.max(-0.6, Math.min(0.6, Math.atan2(dy, Math.hypot(dx, dz)))), s);
        woke.on = true; woke.wake = s.wake; woke.yaw = g.yaw; woke.pitch = g.pitch;
        try { self.update({ phase: 'static', settle: 1, t: 0 }); } finally { woke.on = false; }
      },
    };
    return self;
  },
};
