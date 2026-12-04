/* Day 15: the nest. Threads spin themselves out of the dark and weave, over and under, into a
 * bowl that hangs in front of the door, held to the frame by a few taut guy lines. Inside it a
 * clutch of amber eggs pulses. The weave never sits still: threads slide through it like
 * something swallowing. Static form: everything wound into a tight small ball of thread at the
 * back of the box, the eggs hidden inside. */

const BLUE_THREADS = 11, BONE_THREADS = 10;
const RINGS = 150, RADIAL = 5;
const GUYS = 6, GUY_RINGS = 26;
const EGGS = 5, KNOTS = 44;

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
  name: 'The nest',
  presentFor: 4.4,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const r = kit.rng(1515);
    const root = new THREE.Group();

    const blueMat = kit.mat(PALETTE.blue, { rough: 0.7 });
    const boneMat = kit.mat(PALETTE.bone, { rough: 0.75 });
    const guyMat = kit.mat(kit.tint(PALETTE.bone, 0.2), { rough: 0.8, transient: true });
    const eggMat = kit.mat(PALETTE.amber, { rough: 0.45, emissive: 0.55, print: 'dots', printScale: 9 });
    const knotMat = kit.mat(kit.shade(PALETTE.blue, 0.25), { rough: 0.6 });

    const blue = makeStrands(kit, blueMat, BLUE_THREADS, RINGS, RADIAL);
    const bone = makeStrands(kit, boneMat, BONE_THREADS, RINGS, RADIAL);
    const guys = makeStrands(kit, guyMat, GUYS, GUY_RINGS, 4);
    root.add(blue, bone, guys);

    const eggGeo = new THREE.SphereGeometry(1, 24, 18); eggGeo.scale(0.8, 1.05, 0.8);
    const eggs = kit.instanced(eggGeo, eggMat, EGGS);
    const knots = kit.instanced(new THREE.IcosahedronGeometry(1, 1), knotMat, KNOTS);
    root.add(eggs, knots);

    // Each thread: its own weave (how often it goes over and under), its own start round the
    // bowl, its own moment to start spinning.
    const threads = [];
    for (let i = 0; i < BLUE_THREADS + BONE_THREADS; i++) {
      threads.push({
        mesh: i < BLUE_THREADS ? blue : bone,
        s: i < BLUE_THREADS ? i : i - BLUE_THREADS,
        m: 0,
        b0: r.range(0, Math.PI * 2),
        span: r.range(3.4, 4.6) * Math.PI,
        ph: r.range(0, 6.28),
        delay: r.range(0, 0.7),
        grow: r.range(1.0, 1.5),
        slide: r.range(0.35, 0.8) * r.sign(),
        thick: i < BLUE_THREADS ? r.range(0.012, 0.016) : r.range(0.009, 0.012),
        dir: r.sign(),
        lift: r.range(-0.05, 0.05),
        loose: i % 4 === 1 ? 0.7 : 0,
      });
    }
    // over-and-under counts: spread so the crossings fall all over the bowl
    threads.forEach((th, i) => { th.m = 2.15 + (i * 0.618 % 1) * 1.9; });

    const eggsAt = [];
    for (let i = 0; i < EGGS; i++) {
      const a = (i / EGGS) * Math.PI * 2 + r.range(-0.3, 0.3);
      eggsAt.push({ x: Math.cos(a) * 0.13 * (i ? 1 : 0), y: Math.sin(a) * 0.13 * (i ? 1 : 0) - 0.02, z: i ? -0.3 : -0.22, s: i ? r.range(0.075, 0.095) : 0.11, ph: r.range(0, 6.28), rate: r.range(4.5, 7) });
    }
    const knotAt = [];
    for (let i = 0; i < KNOTS; i++) knotAt.push({ th: Math.floor(r() * threads.length), u: r.range(0.08, 0.92), s: r.range(0.018, 0.03) });

    // where the guy lines hold on: round the inside of the door frame
    const anchors = [];
    for (let i = 0; i < GUYS; i++) {
      const a = (i / GUYS) * Math.PI * 2 + 0.4 + r.range(-0.2, 0.2);
      const k = 0.5 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      anchors.push({ p: new THREE.Vector3(Math.cos(a) * k * cavity.w * 0.98, Math.sin(a) * k * cavity.h * 0.98, -0.02), rim: (i / GUYS) * Math.PI * 2 + 0.3, delay: 0.15 + i * 0.07 });
    }

    const centre = new THREE.Vector3(), cLive = new THREE.Vector3(), cStatic = new THREE.Vector3(0, -0.04, -0.56);
    const q = new THREE.Quaternion(), qLive = new THREE.Quaternion(), qStatic = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0.4, 0.2));
    const eu = new THREE.Euler();
    const v = new THREE.Vector3(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), qi = new THREE.Quaternion();
    const rimP = new THREE.Vector3();

    // A point on the weave. th: angle round the bowl; the thread rises and falls over the bowl's
    // depth as it goes. live 1: an open bowl facing the viewer; live 0: a closed ball.
    function weave(th, w, out, R, live, t, tip, lash) {
      const a = th.b0 + w * th.dir + lash;
      const depthLive = 1.12 + 0.82 * Math.sin(w * th.m + th.ph);
      const depthStatic = Math.PI / 2 + 1.42 * Math.sin(w * th.m * 0.92 + th.ph);
      const al = lerp(depthStatic, depthLive, live);
      // the weave breathes, a ripple running round it
      const rr = R * (1 + live * (0.07 * Math.sin(2.3 * w - t * 5.2 + th.ph) + th.lift) + tip);
      const sa = Math.sin(al);
      out.set(sa * Math.cos(a) * rr, sa * Math.sin(a) * rr, -Math.cos(al) * rr * lerp(1, 0.82, live));
      return out;
    }

    return {
      root,
      update(s) {
        const live = 1 - ease.inOutCubic(s.settle);
        const t = s.phase === 'static' ? 0 : s.t;

        // the nest lunges forward out of the door, then hangs, turning a little
        const out = ease.outBack(clamp01(t / 0.55), 1.3);
        cLive.set(0.02 + Math.sin(t * 1.1) * 0.04, -0.02 + Math.sin(t * 1.7) * 0.03, lerp(-0.55, 0.78, out));
        centre.lerpVectors(cStatic, cLive, live);
        eu.set(-0.35 + Math.sin(t * 1.3) * 0.12, Math.sin(t * 0.9) * 0.22, t * 0.35, 'XYZ');
        qLive.setFromEuler(eu);
        q.slerpQuaternions(qStatic, qLive, live);
        const R = lerp(0.21, 0.7 * lerp(0.6, 1, out), live);

        for (const th of threads) {
          const st = th.mesh.strands[th.s];
          const g = lerp(1, smooth(th.delay, th.delay + th.grow, t), live);
          const len = th.span * Math.max(g, 0.002);
          const slide = th.slide * t * live;         // threads creep through the weave
          for (let i = 0; i < RINGS; i++) {
            const u = i / (RINGS - 1);
            const w = slide + u * len;
            // the growing end lifts off the bowl and wavers, like a needle mid-stitch
            // a few loose ends keep lashing after the weave is done
            const tipK = live * Math.max(1 - g, th.loose * smooth(1.2, 1.8, t)) * smooth(0.78, 1, u);
            const tip = tipK * (0.45 + 0.18 * Math.sin(t * 11 + th.ph));
            const lash = tipK * 0.5 * Math.sin(t * 8.5 + th.ph + u * 6);
            weave(th, w, st.pts[i], R, live, t, tip, lash).applyQuaternion(q).add(centre);
            const taper = Math.min(1, u * 14, (1 - u) * 10);
            st.rad[i] = th.thick * lerp(0.75, 1, live) * taper * smooth(0, 0.04, g);
          }
        }
        blue.update(); bone.update();

        // guy lines: from the frame to the bowl's rim, snapping taut one by one
        for (let i = 0; i < GUYS; i++) {
          const gy = anchors[i], st = guys.strands[i];
          const k = smooth(gy.delay, gy.delay + 0.35, t) * live;
          const sR = R * 1.02;
          rimP.set(Math.cos(gy.rim) * sR * 0.93, Math.sin(gy.rim) * sR * 0.93, sR * 0.3).applyQuaternion(q).add(centre);
          for (let j = 0; j < GUY_RINGS; j++) {
            const u = j / (GUY_RINGS - 1);
            const uu = u * k;
            st.pts[j].lerpVectors(rimP, gy.p, uu);
            // a sag that pulls taut, and a thrum along it
            const sag = Math.sin(Math.PI * u) * (0.12 * (1 - k) + 0.015 * Math.sin(t * 30 + i));
            st.pts[j].y -= sag;
            st.rad[j] = k > 0.01 ? 0.0095 * Math.min(1, u * 8 + 0.4, (1 - u) * 8 + 0.4) : 0;
          }
        }
        guys.update();
        guys.visible = live > 0.001;

        // eggs: a clutch in the bottom of the bowl, pulsing out of step; at rest, shut in the ball
        for (let i = 0; i < EGGS; i++) {
          const e = eggsAt[i];
          const beat = Math.pow(Math.max(0, Math.sin(t * e.rate + e.ph)), 6) * 0.12 * live;
          const show = smooth(0.35 + i * 0.08, 0.8 + i * 0.08, t);
          const sz = e.s * lerp(0.55, show * (1 + beat) * 1.2, live);
          v.set(e.x * lerp(0.4, 1, live), e.y * lerp(0.4, 1, live), lerp(-0.02, e.z, live) * R / 0.58).applyQuaternion(q).add(centre);
          qi.copy(q);
          m4.compose(v, qi, sc.set(sz, sz, sz));
          eggs.setMatrixAt(i, m4);
        }
        eggs.instanceMatrix.needsUpdate = true;

        // knots: small beads caught on the threads
        for (let i = 0; i < KNOTS; i++) {
          const k = knotAt[i], th = threads[k.th], st = th.mesh.strands[th.s];
          const p = st.pts[Math.round(k.u * (RINGS - 1))];
          const sz = k.s * lerp(0.6, 1, live) * smooth(0.05, 0.3, st.rad[Math.round(k.u * (RINGS - 1))] / th.thick);
          m4.compose(p, q, sc.set(sz, sz, sz));
          knots.setMatrixAt(i, m4);
        }
        knots.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
