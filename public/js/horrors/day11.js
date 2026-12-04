/* Day 11: the shell. A coiled shell spins out of the door, growing as it comes; red ribs flick up
 * along its whorls from the centre outwards and spines pop out along the keel. Then the thing that
 * lives in it looks out: a fringe of soft arms unrolls from the glowing aperture and one slit-pupil
 * eye opens and watches the viewer. It draws back in and the shell rolls home. Static form: a
 * small, tight shell standing on its edge on the tray floor, spines short, the aperture closed. */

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
  presentFor: 4.4,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = kit.rng(1111);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;

    const shellMat = kit.mat(PALETTE.bone, { rough: 0.55, print: 'rows', printScale: 150, side: 'double' });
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
      shell.add(kit.mesh(g, shellMat));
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
    const LIVE_POS = V(0.05, 0.12, 1.25), START_POS = V(0, -0.1, -0.55);
    const S_POS = V(0.06, floorY + 0.302, -cavity.d * 0.55), S_SCALE = 0.25;
    const S_ROT = new THREE.Euler(0.08, 0.32, 0.55);
    const qS = new THREE.Quaternion().setFromEuler(S_ROT), qL = new THREE.Quaternion(), eu = new THREE.Euler();
    const VIEW = V(0, 0.3, 8);

    const m4 = new THREE.Matrix4(), sc = V(1, 1, 1), C = V(0, 0, 0), T = V(0, 0, 0), N = V(0, 0, 0), Bz = V(0, 0, 1);
    const tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), dir = V(0, 0, 0), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), inv = new THREE.Matrix4();
    const HIDE = V(0.3, 0, 0);

    return {
      root,
      update(s) {
        const t = s.phase === 'static' ? 0 : s.t;
        const live = 1 - ease.inOutCubic(s.settle), k = 1 - live;

        // flight: out of the box spinning, hover and rock, then back towards the mouth
        const out = ease.outBack(clamp01(t / 1.0)) * (1 - ease.inOutCubic(clamp01((t - 3.6) / 0.9)) * 0.75);
        tmp.lerpVectors(START_POS, LIVE_POS, out);
        tmp.y += Math.sin(t * 1.7) * 0.04 * smooth(0.8, 1.4, t);
        const sz = lerp(0.18, 0.66, clamp01(out)) * (1 + 0.03 * Math.sin(t * 2.3));
        const spin = 5.2 * (1 - ease.outCubic(clamp01(t / 1.3))) - 0.3 + Math.sin(t * 1.3) * 0.06 + 2.2 * ease.inCubic(clamp01((t - 3.7) / 0.8));
        eu.set(0.06 + Math.sin(t * 1.1) * 0.08, -0.38 + Math.sin(t * 0.8) * 0.1, spin);
        qL.setFromEuler(eu);
        shell.position.copy(tmp).lerp(S_POS, k);
        shell.quaternion.copy(qL).slerp(qS, k);
        shell.scale.setScalar(lerp(S_SCALE, sz, live));

        // ribs flick up from the centre outwards
        for (let i = 0; i < NRIB; i++) {
          const th = ribTh[i];
          spiral(th, C); frame(th, T, N);
          const e = Math.exp(B_RATE * th), rr = K_TUBE * e * 1.0;
          const order = (NRIB - 1 - i) / NRIB;
          const g = lerp(1, ease.outBack(clamp01((t - 0.12 - order * 0.9) / 0.28)), live);
          m4.makeBasis(N, Bz, T);
          m4.scale(sc.set(rr * Math.max(1e-4, g), rr * FLAT * Math.max(1e-4, g), rr));
          m4.setPosition(C);
          ribs.setMatrixAt(i, m4);
          if (i % 2 === 0) {
            const sg = lerp(0.45, ease.outBack(clamp01((t - 0.9 - order * 0.7) / 0.3)), live);
            const len = rr * 1.1 * Math.max(1e-4, sg);
            tmp.copy(C).addScaledVector(N, rr * 0.92);
            m4.makeBasis(T, N, Bz);
            m4.scale(sc.set(rr * 0.9, len, rr * 0.9));
            m4.setPosition(tmp);
            spines.setMatrixAt(i / 2, m4);
          }
        }
        ribs.instanceMatrix.needsUpdate = true; spines.instanceMatrix.needsUpdate = true;

        // the animal: arms unroll from the aperture, curl and wave
        const body = live * smooth(1.05, 1.7, t) * (1 - smooth(3.35, 3.95, t));
        for (let a = 0; a < ARMS; a++) {
          const A = armInfo[a];
          if (body <= 0.001) {
            for (let i = 0; i < A_ROWS; i++) AP[i].copy(C0).addScaledVector(T0, -0.08 - i * 1e-3);
            AR.fill(1e-4);
            arms.set(a, AP, AR, Bz);
            continue;
          }
          const ca = Math.cos(A.ang), sa = Math.sin(A.ang);
          tmp.copy(C0).addScaledVector(N0, ca * K_TUBE * 0.45).add(tmp2.set(0, 0, sa * K_TUBE * 0.45 * FLAT)).addScaledVector(T0, -0.04);
          const seg = (A.len * body) / (A_ROWS - 1);
          let ang = 0;
          for (let i = 0; i < A_ROWS; i++) {
            const f = i / (A_ROWS - 1);
            if (i > 0) {
              ang = A.curl * f * f * (0.6 + 0.4 * Math.sin(t * A.sp + A.ph)) * body;
              // grow out along the aperture direction, splaying and curling in the plane of its root
              dir.copy(T0).multiplyScalar(Math.cos(ang)).addScaledVector(N0, ca * Math.sin(ang)).add(tmp2.set(0, 0, sa * Math.sin(ang)));
              dir.addScaledVector(N0, ca * 0.5).add(tmp2.set(0, 0, sa * 0.5)).normalize();
              tmp.addScaledVector(dir, seg);
            }
            AP[i].copy(tmp);
            AR[i] = (0.1 * (1 - 0.8 * f) + 0.008) * (0.4 + 0.6 * body);
          }
          arms.set(a, AP, AR, Bz);
        }
        arms.done();
        if (body > 0.001) {
          m4.makeBasis(N0, Bz, T0); m4.scale(sc.set(K_TUBE * 0.85, K_TUBE * FLAT * 0.85, K_TUBE * (0.4 + 0.5 * body)));
          m4.setPosition(tmp.copy(C0).addScaledVector(T0, -0.06 + 0.05 * body));
          soft.matrix.copy(m4); soft.matrix.decompose(soft.position, soft.quaternion, soft.scale);
        } else { soft.position.copy(C0).addScaledVector(T0, -0.15); soft.scale.setScalar(1e-4); }

        // the eye opens once the arms are out and follows the viewer
        const eo = live * smooth(1.5, 1.9, t) * (1 - smooth(3.2, 3.6, t));
        eye.position.copy(EYE_AT);
        eye.scale.setScalar(Math.max(1e-4, lerp(0.5, 1.5, eo)) * (eo > 0 ? 1 : 0.6));
        if (eo <= 0.001) eye.position.copy(C0).addScaledVector(T0, -0.12);
        let blink = 0;
        { const ph = (Math.max(0, t - 2.1) % 1.15) / 1.15; if (t > 2.1) blink = ph < 0.12 ? Math.sin((ph / 0.12) * Math.PI) : 0; }
        const open = eo * (1 - blink);
        // aim the eye at the viewer, through the shell's transform
        root.updateMatrixWorld(true);
        inv.copy(shell.matrixWorld).invert();
        tmp.copy(VIEW);
        root.localToWorld(tmp);
        tmp.applyMatrix4(inv).sub(EYE_AT).normalize();
        q.setFromUnitVectors(Bz, tmp);
        look.quaternion.identity().slerp(q, eo);
        const lidA = lerp(0, 1.25, open);
        lidTop.quaternion.copy(look.quaternion).multiply(qa.setFromEuler(eu.set(-lidA, 0, 0)));
        lidBot.quaternion.copy(look.quaternion).multiply(qa.setFromEuler(eu.set(Math.PI + lidA, 0, 0)));
      },
    };
  },
};
