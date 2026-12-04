/* Day 2: the bubbling mass. A dark green mass heaves up in the wide door, rolls over the sill and
 * oozes down the front of the calendar in slow drips, bubbling all the while: blisters swell on
 * its skin and pop in little rings and droplets, and a few amber eyes surface, blink and sink.
 * The mass is one metaball surface (marching cubes over a compact-kernel field), so blobs merge,
 * neck and pull apart the way a thick liquid does. It slurps back over the sill as it settles.
 * Static form: a low lumpy puddle on the cavity floor with a few frozen bubbles. */
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { color, mix, vec3, luminance, smoothstep, positionLocal, mx_noise_float, float } from 'three/tsl';

const RES = 46;            // marching cubes resolution across the field cube
const S = 1.42;            // half-size of the field cube, horror units
const ISO = 0.3;           // surface level of the kernel field
const KR = 1.74;           // influence radius over surface radius for one ball at ISO
const DRIPS = 5, TRAIL = 3;
const BUB = 8;             // metaball bubbles that rise and pop
const SHELL = 6;           // glossy blisters that swell and pop
const SPLASH = BUB + SHELL;
const DROPS = 4;           // droplets per pop
const EYES = 3;

export default {
  name: 'The bubbling mass',
  presentFor: 4.8,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity, noise1 } = kit;
    const r = kit.rng(202);
    const root = new THREE.Group();
    const hw = cavity.w / 2, hh = cavity.h / 2, back = -cavity.d;
    const C = new THREE.Vector3(0, -0.42, -0.2);   // centre of the field cube

    // Colour: a dark green mass, mottled in the shader, with lighter green blisters.
    const dark = kit.blend(PALETTE.ink, PALETTE.greenDark, 0.42);
    const mid = kit.blend(PALETTE.ink, PALETTE.green, 0.72);
    const massMat = kit.mat(dark, { rough: 0.38 });
    {
      const n = mx_noise_float(positionLocal.mul(3.4).add(vec3(0, kit.uniforms.time.mul(-0.22), 0))).mul(0.5).add(0.5);
      const n2 = mx_noise_float(positionLocal.mul(11.0)).mul(0.5).add(0.5);
      const c = mix(color(dark), color(mid), smoothstep(0.5, 0.78, n).mul(0.85)).mul(float(0.92).add(n2.mul(0.16)));
      const l = luminance(c);
      massMat.colorNode = mix(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), kit.uniforms.grey);
    }
    const blisterMat = kit.mat(kit.tint(PALETTE.green, 0.12), { rough: 0.22 });
    const splashMat = kit.mat(kit.tint(PALETTE.green, 0.2), { rough: 0.3, transient: true });

    // The mass: marching cubes with its ball routine replaced by a compact polynomial kernel and a
    // mask that keeps the surface out of the panel and, when static, inside the cavity.
    const mc = new MarchingCubes(RES, massMat, false, false, 42000);
    mc.isolation = ISO;
    mc.position.copy(C); mc.scale.setScalar(S);
    mc.castShadow = true; mc.receiveShadow = true; mc.frustumCulled = false;
    root.add(mc);
    const size = mc.size, size2 = mc.size2, field = mc.field, ncache = mc.normal_cache;
    const toW = (i) => (i - size / 2) / (size / 2) * S;   // cell index to offset from C
    const maskLive = new Uint8Array(mc.size3), maskStatic = new Uint8Array(mc.size3);
    for (let k = 0; k < size; k++) for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const x = C.x + toW(i), y = C.y + toW(j), z = C.z + toW(k), q = k * size2 + j * size + i;
      const inHole = Math.abs(x) < hw - 0.005 && Math.abs(y) < hh - 0.005 && z > back + 0.01;
      maskLive[q] = (z >= 0 || inHole) && y > -1.42 ? 1 : 0;
      maskStatic[q] = Math.abs(x) < hw - 0.05 && y > -hh - 0.04 && y < hh - 0.05 && z > back + 0.04 && z < -0.1 ? 1 : 0;
    }
    let mask = maskLive;

    // Balls for this frame: x, y, z, surface radius. Body, lip and drips feed the surface queries;
    // bubble balls are added to the field only.
    const MAXB = 64, balls = new Float32Array(MAXB * 4);
    let nb = 0, nSolid = 0;
    const push = (p, R) => { if (R < 0.012 || nb >= MAXB) return; balls[nb * 4] = p.x; balls[nb * 4 + 1] = p.y; balls[nb * 4 + 2] = p.z; balls[nb * 4 + 3] = R; nb++; };

    function splat(bx, by, bz, R) {
      const Ri = R * KR, cs = (size / 2) / S;           // cells per unit
      const cx = (bx - C.x) * cs + size / 2, cy = (by - C.y) * cs + size / 2, cz = (bz - C.z) * cs + size / 2;
      const rc = Ri * cs, rc2 = rc * rc;
      const x0 = Math.max(1, Math.floor(cx - rc)), x1 = Math.min(size - 2, Math.ceil(cx + rc));
      const y0 = Math.max(1, Math.floor(cy - rc)), y1 = Math.min(size - 2, Math.ceil(cy + rc));
      const z0 = Math.max(1, Math.floor(cz - rc)), z1 = Math.min(size - 2, Math.ceil(cz + rc));
      for (let z = z0; z <= z1; z++) {
        const dz = z - cz, dz2 = dz * dz;
        for (let y = y0; y <= y1; y++) {
          const dy = y - cy, dyz = dz2 + dy * dy;
          if (dyz >= rc2) continue;
          const row = z * size2 + y * size;
          for (let x = x0; x <= x1; x++) {
            const dx = x - cx, d2 = (dyz + dx * dx) / rc2;
            if (d2 >= 1) continue;
            const q = row + x;
            if (!mask[q]) continue;
            const f = 1 - d2;
            field[q] += f * f * f;
          }
        }
      }
    }

    // The field at a point, from the solid balls only (for placing blisters and eyes on the skin).
    function fieldAt(x, y, z) {
      let v = 0;
      for (let b = 0; b < nSolid; b++) {
        const o = b * 4, Ri = balls[o + 3] * KR;
        const dx = x - balls[o], dy = y - balls[o + 1], dz = z - balls[o + 2];
        const d2 = (dx * dx + dy * dy + dz * dz) / (Ri * Ri);
        if (d2 < 1) { const f = 1 - d2; v += f * f * f; }
      }
      return v;
    }
    /** Walk out from p along dir to the surface; writes the hit into out. */
    function surface(p, dir, out, reach = 0.8) {
      let lo = 0, hi = reach;
      if (fieldAt(p.x, p.y, p.z) < ISO) { out.copy(p); return out; }
      for (let i = 0; i < 12; i++) {
        const m = (lo + hi) / 2;
        if (fieldAt(p.x + dir.x * m, p.y + dir.y * m, p.z + dir.z * m) >= ISO) lo = m; else hi = m;
      }
      return out.copy(p).addScaledVector(dir, lo);
    }

    function polygonize(staticPose) {
      field.fill(0); ncache.fill(0);
      for (let b = 0; b < nb; b++) splat(balls[b * 4], balls[b * 4 + 1], balls[b * 4 + 2], balls[b * 4 + 3]);
      mc.update();
      // MarchingCubes keeps its vertex count in .count, which WebGPU reads as an instance count.
      const n = mc.count; mc.count = 1;
      // Keep every vertex where it may be: out of the panel while live, inside the cavity when static.
      const pa = mc.positionArray;
      for (let v = 0; v < n; v++) {
        const o = v * 3;
        let x = C.x + pa[o] * S, y = C.y + pa[o + 1] * S, z = C.z + pa[o + 2] * S;
        if (staticPose) {
          x = Math.max(-hw + 0.04, Math.min(hw - 0.04, x));
          y = Math.max(-hh + 0.006, Math.min(hh - 0.04, y));
          z = Math.max(back + 0.03, Math.min(-0.08, z));
        } else if (z < 0 && (Math.abs(x) > hw || Math.abs(y) > hh)) z = 0.002;
        else if (z < 0) { y = Math.max(-hh + 0.004, y); z = Math.max(back + 0.004, z); }
        pa[o] = (x - C.x) / S; pa[o + 1] = (y - C.y) / S; pa[o + 2] = (z - C.z) / S;
      }
      const pos = mc.geometry.attributes.position, nor = mc.geometry.attributes.normal;
      pos.clearUpdateRanges(); pos.addUpdateRange(0, n * 3);
      nor.clearUpdateRanges(); nor.addUpdateRange(0, n * 3);
    }

    // ---- The body: a heap in the opening, plus a lip of balls lying over the sill.
    const body = [
      [0, -0.1, -0.02, 0.36], [-0.44, -0.18, -0.12, 0.3], [0.46, -0.16, -0.08, 0.31], [-0.82, -0.28, -0.3, 0.22],
      [0.84, -0.27, -0.26, 0.23], [-0.2, 0.16, -0.36, 0.24], [0.26, 0.13, -0.3, 0.25], [0, -0.08, -0.62, 0.3],
      [-0.74, -0.4, 0.1, 0.16], [-0.37, -0.41, 0.13, 0.17], [0.02, -0.4, 0.15, 0.18], [0.38, -0.41, 0.12, 0.17], [0.75, -0.4, 0.1, 0.16],
    ].map(([x, y, z, R], i) => ({
      live: new THREE.Vector3(x, y, z), R,
      // the puddle: spread over the back half of the floor, centres on the floor so only a dome shows
      stat: new THREE.Vector3(lerp(-0.78, 0.78, ((i * 5) % 13) / 12) + r.range(-0.05, 0.05), -hh - 0.02 + (i < 8 ? r.range(0.0, 0.07) : 0), r.range(-1.0, -0.4)),
      Rs: i < 8 ? r.range(0.17, 0.23) : r.range(0.12, 0.16),
      delay: i < 8 ? i * 0.035 : 0.32 + (i - 8) * 0.06,
      seed: r.range(0, 100), lip: i >= 8,
    }));

    // ---- Drips: each a lead blob and a short trail, running over the sill and down the front.
    const corner = 0.065;               // ball centre offset from the sill surfaces
    const inLen = 0.32, arcLen = Math.PI / 2 * corner;
    function pathAt(x, s, out) {
      if (s <= inLen) return out.set(x, -hh + corner, -inLen + s);
      if (s <= inLen + arcLen) { const a = (s - inLen) / corner; return out.set(x, -hh + Math.cos(a) * corner, Math.sin(a) * corner); }
      return out.set(x, -hh - (s - inLen - arcLen), corner);
    }
    const dripX = [-0.84, -0.47, -0.08, 0.33, 0.72];
    const order = [2, 0, 4, 1, 3];
    const drips = dripX.map((x, i) => ({
      x, t0: 0.55 + order[i] * 0.2 + r.range(0, 0.08), T: r.range(2.6, 3.4), D: r.range(0.55, 0.95),
      R: r.range(0.115, 0.14), seed: r.range(0, 100), sway: r.range(-0.05, 0.05),
      stat: new THREE.Vector3(x * 0.85, -hh - 0.02, r.range(-0.75, -0.35)),
    }));

    // ---- Bubbles: metaball bubbles and glossy blisters, both on a cycle, each pop throwing a ring.
    const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    const bub = Array.from({ length: BUB }, (_, i) => ({ P: r.range(0.85, 1.35), ph: r.range(0, 1), Rm: r.range(0.08, 0.13), on: 0.25 + i * 0.07 }));
    const shell = Array.from({ length: SHELL }, (_, i) => ({ P: r.range(1.0, 1.5), ph: r.range(0, 1), Rm: r.range(0.06, 0.1), on: 0.45 + i * 0.1 }));
    // frozen blisters on the puddle (indices into body)
    const frozen = [[1, 0.075], [6, 0.06], [2, 0.05], [4, 0.068]];

    const blister = kit.instanced(new THREE.SphereGeometry(1, 24, 16), blisterMat, SHELL);
    const ring = kit.instanced(new THREE.TorusGeometry(1, 0.16, 8, 28), splashMat, SPLASH);
    const drop = kit.instanced(new THREE.SphereGeometry(1, 10, 8), splashMat, SPLASH * DROPS);
    root.add(blister, ring, drop);
    const splash = Array.from({ length: SPLASH }, () => ({ at: -9, p: new THREE.Vector3(), n: new THREE.Vector3(0, 1, 0), size: 0.1, cyc: -1 }));

    // ---- Eyes: bone sclera, glowing amber iris, ink slit, lids in the mass's own colour.
    const ER = 0.075;
    const sclera = kit.instanced(new THREE.SphereGeometry(ER, 28, 20), kit.mat(PALETTE.bone, { rough: 0.32 }), EYES);
    const iris = kit.instanced(new THREE.SphereGeometry(ER * 0.56, 24, 12), kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.85 }), EYES);
    const pupil = kit.instanced(new THREE.SphereGeometry(1, 16, 10), kit.mat(PALETTE.ink, { rough: 0.25 }), EYES);
    const lidMat = kit.mat(kit.blend(dark, PALETTE.green, 0.15), { rough: 0.45, side: 'double' });
    const lids = kit.instanced(new THREE.SphereGeometry(ER * 1.1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), lidMat, EYES * 2);
    root.add(sclera, iris, pupil, lids);
    const eyes = [
      { b: 0, dir: new THREE.Vector3(0.25, 0.35, 1).normalize(), open: 0.9, close: 4.3 },
      { b: 1, dir: new THREE.Vector3(-0.5, 0.5, 0.8).normalize(), open: 1.5, close: 4.1 },
      { b: 6, dir: new THREE.Vector3(0.3, 0.7, 0.6).normalize(), open: 2.1, close: 4.5 },
    ].map((e) => ({ ...e, seed: r.range(0, 50) }));

    // scratch
    const P = new THREE.Vector3(), Q = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3();
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ZZ = new THREE.Vector3(0, 0, 1);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), sc = new THREE.Vector3();
    const basis = new THREE.Matrix4(), e1 = new THREE.Euler();
    const bodyPos = body.map(() => new THREE.Vector3()), bodyR = new Float32Array(body.length);
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

    const faceQuat = (dir, out) => {   // a frame whose z looks along dir, y as near world up as it can
      X.crossVectors(UP, dir); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize();
      Y.crossVectors(dir, X);
      basis.makeBasis(X, Y, dir);
      return out.setFromRotationMatrix(basis);
    };
    const dirFor = (seed, c, out) => {  // an outward direction, biased to the viewer and up
      const a = hash(seed, c) * Math.PI * 2, h = hash(c, seed + 3);
      return out.set(Math.cos(a) * 0.8, 0.35 + h * 0.6, 0.5 + Math.sin(a) * 0.35).normalize();
    };

    return {
      root,
      update(s) {
        const k = ease.inOutCubic(s.settle), live = 1 - k;
        const t = s.phase === 'static' ? 0 : s.t;
        const staticPose = s.settle >= 1;
        mask = staticPose ? maskStatic : maskLive;
        nb = 0;

        // heave: a slow ominous breath through the whole mass, strongest once it is out
        const out = ease.outBack(clamp01(t / 0.75), 1.3);
        const heave = Math.sin(t * 5.4) * 0.5 + 0.5;
        const surge = smooth(0.2, 1.1, t) * (1 - smooth(3.4, 4.8, t) * 0.4);

        // body
        for (let i = 0; i < body.length; i++) {
          const b = body[i], g = ease.outBack(clamp01((t - b.delay) / 0.6), 1.25);
          P.set(b.live.x * lerp(0.35, 1, g), lerp(-0.42, b.live.y, g), lerp(-0.95, b.live.z, g));
          P.z += surge * (b.lip ? 0.05 : 0.16 * (1 - Math.abs(b.live.x) * 0.6)) + heave * 0.035 * g;
          P.x += noise1(t * 1.3 + b.seed, 1) * 0.035 * g;
          P.y += noise1(t * 1.1 + b.seed, 2) * 0.03 * g + (b.lip ? 0 : heave * 0.02);
          let R = b.R * lerp(0.25, 1, clamp01(g)) * (1 + 0.07 * noise1(t * 2.2 + b.seed, 3) + 0.05 * heave);
          if (s.phase === 'static') R = b.R;
          bodyPos[i].copy(P).lerp(b.stat, k);
          bodyR[i] = lerp(R, b.Rs, k);
          push(bodyPos[i], bodyR[i]);
        }

        // drips
        const slurp = 1 - smooth(0, 0.55, k), sink = smooth(0.45, 1, k);
        for (const d of drips) {
          const u = clamp01((t - d.t0) / d.T);
          const prog = (1 - Math.pow(1 - u, 2.4)) * smooth(0, 0.12, t - d.t0);
          const lead = (0.06 + inLen * 0.9 * smooth(0, 0.35, t - d.t0 + 0.25) + (arcLen + d.D) * prog) * slurp;
          const wob = noise1(t * 3 + d.seed, 4) * 0.012;
          const Rl = (d.R + 0.03 * prog + wob) * smooth(-0.3, 0.1, t - d.t0 + 0.3);
          const x = d.x + d.sway * prog;
          pathAt(x, lead, P);
          Q.copy(P).lerp(d.stat, sink);
          push(Q, lerp(Rl, 0.1, k));
          // the trail necks as it stretches
          const stretch = clamp01((lead - inLen) / 0.9);
          for (let j = 1; j <= TRAIL; j++) {
            const sj = Math.max(0, lead - j * lerp(0.09, 0.2, stretch));
            pathAt(lerp(d.x, x, 1 - j / (TRAIL + 1)), sj, P);
            Q.copy(P).lerp(d.stat, sink);
            const Rj = lerp(d.R * 0.85, lerp(0.075, 0.05, j / TRAIL), stretch) * smooth(-0.3, 0.1, t - d.t0 + 0.3);
            push(Q, Rj * live);
          }
        }
        nSolid = nb;

        // metaball bubbles rising through the skin and popping
        for (let i = 0; i < BUB; i++) {
          const b = bub[i], tt = t - b.on;
          if (tt < 0 || live <= 0) continue;
          const c = Math.floor(tt / b.P + b.ph), f = tt / b.P + b.ph - c;
          const bi = Math.floor(hash(i, c) * 8);
          dirFor(i + 11, c, D);
          surface(bodyPos[bi], D, Q);
          const grow = smooth(0, 0.78, f), pop = 1 - smooth(0.78, 0.9, f);
          P.copy(Q).addScaledVector(D, lerp(-0.08, 0.02, grow));
          push(P, b.Rm * grow * pop * live);
          const sp = splash[i];
          if (f > 0.84 && sp.cyc !== c) { sp.cyc = c; sp.at = t; sp.p.copy(Q).addScaledVector(D, 0.03); sp.n.copy(D); sp.size = b.Rm * 1.1; }
        }

        polygonize(staticPose);

        // glossy blisters: swell, pop; when static, a few sit frozen on the puddle
        for (let i = 0; i < SHELL; i++) {
          const b = shell[i], tt = t - b.on;
          let sz = 0;
          if (tt >= 0 && live > 0) {
            const c = Math.floor(tt / b.P + b.ph), f = tt / b.P + b.ph - c;
            const bi = Math.floor(hash(i + 40, c) * 8);
            dirFor(i + 70, c, D);
            surface(bodyPos[bi], D, Q);
            sz = b.Rm * ease.outBack(clamp01(f / 0.8), 1.6) * (f < 0.86 ? 1 : 0);
            P.copy(Q).addScaledVector(D, -sz * 0.35);
            const sp = splash[BUB + i];
            if (f >= 0.86 && sp.cyc !== c) { sp.cyc = c; sp.at = t; sp.p.copy(Q); sp.n.copy(D); sp.size = b.Rm; }
          }
          if (i < frozen.length) {
            const [bi, fs] = frozen[i], bs = body[bi];
            Q.set(bs.stat.x, bs.stat.y + bs.Rs * 0.98, bs.stat.z);
            if (sz === 0) P.copy(Q);
            P.lerp(Q, k); sz = lerp(sz, fs, k);
          } else sz *= live;
          if (sz < 1e-4) { blister.setMatrixAt(i, ZERO); continue; }
          m4.compose(P, q.identity(), sc.set(sz, sz * 0.92, sz));
          blister.setMatrixAt(i, m4);
        }
        blister.instanceMatrix.needsUpdate = true;

        // splash rings and droplets, from the last pop in each slot
        const showSplash = s.settle < 1;
        ring.visible = drop.visible = showSplash;
        if (showSplash) {
          for (let i = 0; i < SPLASH; i++) {
            const sp = splash[i], a = t - sp.at;
            if (a < 0 || a > 0.42) {
              ring.setMatrixAt(i, ZERO);
              for (let j = 0; j < DROPS; j++) drop.setMatrixAt(i * DROPS + j, ZERO);
              continue;
            }
            const f = a / 0.42, rr = sp.size * (0.5 + 1.6 * ease.outCubic(f));
            q.setFromUnitVectors(ZZ, sp.n);
            m4.compose(sp.p, q, sc.set(rr, rr, rr * (1 - f) * 1.2 + 0.05));
            ring.setMatrixAt(i, m4);
            faceQuat(sp.n, q2);
            for (let j = 0; j < DROPS; j++) {
              const ang = (j / DROPS) * Math.PI * 2 + i, sp2 = 0.5 + hash(i, j) * 0.5;
              X.set(Math.cos(ang) * 0.35 * sp2, Math.sin(ang) * 0.35 * sp2, 0.9).applyQuaternion(q2);
              P.copy(sp.p).addScaledVector(X, a * 1.1 * sp2);
              P.y -= 2.4 * a * a;
              const ds = sp.size * 0.22 * (1 - f * 0.7);
              m4.compose(P, q.identity(), sc.setScalar(ds));
              drop.setMatrixAt(i * DROPS + j, m4);
            }
          }
          ring.instanceMatrix.needsUpdate = true; drop.instanceMatrix.needsUpdate = true;
        }

        // eyes surface, look about, blink, and sink back before the mass draws in
        const eyesOn = live > 0.001;
        sclera.visible = iris.visible = pupil.visible = lids.visible = eyesOn;
        if (eyesOn) for (let i = 0; i < EYES; i++) {
          const e = eyes[i];
          const up = smooth(e.open - 0.35, e.open + 0.2, t) * (1 - smooth(e.close, e.close + 0.35, t)) * live;
          if (up < 0.01) {
            sclera.setMatrixAt(i, ZERO); iris.setMatrixAt(i, ZERO); pupil.setMatrixAt(i, ZERO);
            lids.setMatrixAt(i * 2, ZERO); lids.setMatrixAt(i * 2 + 1, ZERO);
            continue;
          }
          surface(bodyPos[e.b], e.dir, Q);
          P.copy(Q).addScaledVector(e.dir, lerp(-ER * 1.4, -ER * 0.3, up));
          faceQuat(e.dir, q);
          // gaze darts
          const dart = Math.floor(t * 1.8 + e.seed);
          e1.set(Math.sin(dart * 12.99) * 0.35, Math.sin(dart * 78.23) * 0.45, 0);
          q2.setFromEuler(e1);
          const sz = 0.6 + 0.4 * up;
          m4.compose(P, q, sc.setScalar(sz)); sclera.setMatrixAt(i, m4);
          const look = q2.premultiply(q);
          D.set(0, 0, ER * 0.62 * sz).applyQuaternion(look);
          m4.compose(N.copy(P).add(D), look, sc.set(sz, sz, sz * 0.45)); iris.setMatrixAt(i, m4);
          D.set(0, 0, ER * 0.85 * sz).applyQuaternion(look);
          m4.compose(N.copy(P).add(D), look, sc.set(0.012 * sz, 0.042 * sz, 0.012 * sz)); pupil.setMatrixAt(i, m4);
          const blink = Math.abs(Math.sin(t * 1.3 + e.seed)) > 0.96 ? 1 : 0;
          const open = clamp01(up * 1.3) * (1 - blink * 0.95);
          for (let l = 0; l < 2; l++) {
            e1.set(l === 0 ? -open * 0.95 - 0.12 : Math.PI + open * 0.75 + 0.12, 0, 0);
            q2.setFromEuler(e1).premultiply(q);
            m4.compose(P, q2, sc.setScalar(sz));
            lids.setMatrixAt(i * 2 + l, m4);
          }
        }
        sclera.instanceMatrix.needsUpdate = iris.instanceMatrix.needsUpdate = true;
        pupil.instanceMatrix.needsUpdate = lids.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
