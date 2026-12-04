/* Day 8: the long one. A segmented eel lies in an S along the floor of the tray. It lunges out of
 * the door, swims a loop in front of the box that passes over its own neck, rears up to look at
 * the viewer with eight eyes, then reverses along its own track back into the box.
 * Static form: coiled small on the tray floor, head resting on the coil, eyes sunk shut. */

const ROWS = 161;          // body samples, head to tail
const LEN = 5.0;           // body length while present
const RAD = 0.1;           // body radius at its widest
const LIGHTS = 22;         // glowing dots down each flank
const EYES = 8;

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

export default {
  name: 'The long one',
  presentFor: 5,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;

    const skin = kit.mat(kit.tint(PALETTE.blue, 0.06), { rough: 0.6, print: 'rows', printScale: 46 });
    const lightMat = kit.mat(kit.tint(PALETTE.amber, 0.2), { rough: 0.4, emissive: 0.55 });
    const finMat = kit.mat(kit.tint(PALETTE.blue, 0.5), { rough: 0.7, side: 'double', print: 'hatch', printScale: 14 });
    const headMat = kit.mat(kit.tint(PALETTE.blue, 0.08), { rough: 0.55, print: 'dots', printScale: 18 });
    const scleraMat = kit.mat(PALETTE.bone, { rough: 0.35 });
    const irisMat = kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.7 });
    const pupilMat = kit.mat(PALETTE.ink, { rough: 0.3 });

    // The track it swims: an S on the tray floor, out through the opening, a loop that passes over
    // its own neck, then a wide arc. Arc-length parameterised so the body slides along it.
    const fy = floorY + RAD + 0.012;
    const loop = [];
    for (let k = 0; k <= 8; k++) {
      const th = -Math.PI / 2 + (k / 8) * Math.PI * 2;
      loop.push(V(0.3 + 0.78 * Math.cos(th), 0.7 + 0.78 * Math.sin(th), 0.85 + 0.9 * (k / 8)));
    }
    const track = new THREE.CatmullRomCurve3([
      V(0.85, fy, -1.12), V(-0.8, fy, -1.12), V(-0.97, fy, -0.95), V(-0.8, fy, -0.78),
      V(0.8, fy, -0.78), V(0.97, fy, -0.61), V(0.8, fy + 0.01, -0.44), V(0.0, fy + 0.03, -0.42),
      V(-0.5, fy + 0.06, -0.28), V(-0.3, -0.24, 0.12), V(-0.15, -0.12, 0.5),
      ...loop,
      V(1.0, 0.0, 1.95), V(1.3, 0.45, 2.15), V(1.05, 0.95, 2.25), V(0.5, 1.2, 2.1), V(0.0, 1.3, 1.8),
    ], false, 'centripetal');
    track.arcLengthDivisions = 1200;
    const trackLen = track.getLength();
    // where the opening is along the track: the head starts just inside it
    let sDoor = 0;
    { const p = new THREE.Vector3(); for (let k = 0; k <= 400; k++) { track.getPointAt(k / 400, p); if (p.z > -0.08) { sDoor = (k / 400) * trackLen; break; } } }
    const s0 = sDoor - 0.12;
    const reach = Math.min(7.6, trackLen - s0 - 0.05);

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
      const z = 0.19 - pair * 0.05;
      const size = 0.024 - pair * 0.0035;
      const phi = side * (0.62 + pair * 0.08);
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
    const inv = new THREE.Matrix4(), Z = V(0, 0, 1), Y = V(0, 1, 0), lookL = V(0, 0, 0);
    const e1 = new THREE.Euler();

    function headTravel(t) {
      // lunge out, swim the loop, hold and rear, reverse back in
      if (t < 2.9) return reach * ease.outCubic(t / 2.9);
      if (t < 3.4) return reach;
      return reach * (1 - ease.inOutCubic(clamp01((t - 3.4) / 1.55)));
    }

    return {
      root,
      update(s) {
        const t = s.phase === 'static' ? 0 : s.t;
        const live = 1 - ease.inOutCubic(s.settle);
        const k = 1 - live;
        const sh = s0 + headTravel(t) * live;
        const speed = live > 0 ? Math.abs(headTravel(t + 0.02) - headTravel(t)) / 0.02 : 0;
        const wig = live * (0.35 + Math.min(1, speed / 3)) ;
        const rear = live * smooth(2.75, 3.15, t) * (1 - smooth(3.35, 3.7, t));

        for (let i = 0; i < ROWS; i++) {
          const sig = (i / (ROWS - 1)) * LEN;
          const ss = Math.max(0, Math.min(trackLen, sh - sig));
          track.getPointAt(ss / trackLen, P[i]);
          if (live > 0) {
            track.getTangentAt(ss / trackLen, tmp);
            tmp2.crossVectors(tmp, up).normalize();
            const outside = smooth(-0.05, 0.45, P[i].z);
            const amp = 0.09 * smooth(0.1, 0.9, sig) * outside * wig;
            P[i].addScaledVector(tmp2, Math.sin(sig * 5.2 - t * 9.5) * amp);
            P[i].y += Math.sin(sig * 2.6 - t * 6.0) * 0.025 * outside * wig;
            P[i].y += rear * 0.32 * Math.exp(-sig / 0.4);
            P[i].z += rear * 0.12 * Math.exp(-sig / 0.4);
          }
          if (k > 0) P[i].lerp(coil[Math.min(ROWS - 1, Math.round((i / (ROWS - 1)) * (ROWS - 1)))], k);
          R[i] = R0[i] * lerp(sRad, 1, live);
        }
        body.set(P, R, up);

        // flank lights, one per segment, on both sides, pulsing down the body
        for (let c = 0; c < LIGHTS; c++) {
          const u = (c + 0.5) / SEGS + 0.06;
          const i = Math.round(u * (ROWS - 1));
          const pulse = 0.75 + 0.25 * live * Math.sin(t * 7 - c * 0.6);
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
          const sway = Math.sin(u * 34 - t * 11) * 0.018 * live * smooth(0.1, 0.5, u);
          const bx = P[i].x + N.x * R[i] * 0.8, by = P[i].y + N.y * R[i] * 0.8, bz = P[i].z + N.z * R[i] * 0.8;
          const o = i * 6;
          finPos[o] = bx; finPos[o + 1] = by; finPos[o + 2] = bz;
          finPos[o + 3] = bx + N.x * h + Bn.x * sway; finPos[o + 4] = by + N.y * h + Bn.y * sway; finPos[o + 5] = bz + N.z * h + Bn.z * sway;
          finNor[o] = finNor[o + 3] = Bn.x; finNor[o + 1] = finNor[o + 4] = Bn.y; finNor[o + 2] = finNor[o + 5] = Bn.z;
        }
        finGeo.attributes.position.needsUpdate = true; finGeo.attributes.normal.needsUpdate = true;

        // the head: along the body, then up and round to face the viewer when it rears
        head.position.copy(P[0]);
        fwd.copy(body.T[0]).negate();
        if (rear > 0) { tmp.copy(view).sub(P[0]).normalize(); fwd.lerp(tmp, rear * 0.85).normalize(); }
        m4.lookAt(fwd, ZERO, up);
        head.quaternion.setFromRotationMatrix(m4);
        head.scale.setScalar((RAD / 0.075) * lerp(0.95, 1.3, live));
        head.updateMatrix();

        // eyes: roll towards the viewer, blink out of step, sink shut at rest
        inv.copy(head.matrix).invert();
        lookL.copy(view).applyMatrix4(inv);
        for (let e = 0; e < EYES; e++) {
          const ey = eyes[e];
          let blink = 0;
          if (live > 0) { const ph = (t - ey.blinkAt) % 1.9; blink = ph > 0 && ph < 0.16 ? Math.sin((ph / 0.16) * Math.PI) : 0; }
          const shut = Math.max(k, blink * 0.8);
          tmp.copy(ey.base).addScaledVector(ey.out, -ey.size * (0.35 + 1.05 * shut));
          sc.setScalar(ey.size);
          m4.compose(tmp, q.identity(), sc);
          sclera.setMatrixAt(e, m4);
          // look direction: between the eye's own outward normal and the viewer
          tmp2.copy(lookL).sub(tmp).normalize();
          const look = live * (0.35 + 0.6 * rear);
          tmp2.lerp(ey.out, 1 - look).normalize();
          q.setFromUnitVectors(Z, tmp2);
          tmp.addScaledVector(tmp2, ey.size * 1.002);
          m4.compose(tmp, q, sc.set(ey.size * 0.62, ey.size * 0.62, 1));
          iris.setMatrixAt(e, m4);
          tmp.addScaledVector(tmp2, ey.size * 0.004);
          m4.compose(tmp, q, sc.set(ey.size * 0.26, ey.size * 0.62 * 0.9, 1));
          pupil.setMatrixAt(e, m4);
        }
        sclera.instanceMatrix.needsUpdate = true; iris.instanceMatrix.needsUpdate = true; pupil.instanceMatrix.needsUpdate = true;

        // side fins paddle while it swims, fold flat at rest
        for (let f = 0; f < 2; f++) {
          const side = f ? 1 : -1;
          const flap = live * Math.sin(t * 13 + f * 1.3) * 0.5;
          e1.set(0, side * (Math.PI / 2 + 0.5 + flap - k * 0.9), side * 0.25);
          q.setFromEuler(e1);
          m4.compose(tmp.set(side * 0.075, -0.01, 0.03), q, sc.set(side, 1, 1));
          pecs.setMatrixAt(f, m4);
        }
        pecs.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
