/* Day 2: the bubbling mass. A dark green mass wells up from the back of the wide door in stages, on
 * held frames: it rises, stops dead, and is suddenly further on. It gathers, then surges at the opening
 * in one jo-ha-kyu and stops without slowing, shouldering the folded door, which gives. Drips creep over
 * the sill at a dead even speed, each one catching on the edge for a beat before it slips over. Swellings
 * draw up under its skin, hold, and drop away in two frames, each on its own rhythm. Small amber eyes
 * cut open in it one by one, too many of them, every one fixed on the viewer, and none of them blinks;
 * the last opens on the middle drip just after it drops a hand's width in one cut. Patient and hungry.
 * Motion: docs/MOTION.md. The mass is one metaball surface (marching
 * cubes over a compact-kernel field). As it settles it draws back over the sill and sinks.
 * Static form: a low lumpy puddle on the cavity floor, one eye still open in it.
 * Woken by the pointer: the open eye turns to it and widens, the puddle swells a little on that
 * side, and a second eye opens a crack beside the first. */
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { color, mix, vec3, luminance, smoothstep, positionLocal, mx_noise_float } from 'three/tsl';

const RES = 46;            // marching cubes resolution across the field cube
const S = 1.42;            // half-size of the field cube, horror units
const ISO = 0.3;           // surface level of the kernel field
const KR = 1.74;           // influence radius over surface radius for one ball at ISO
const DRIPS = 5, TRAIL = 6;
const BUB = 5;             // swellings that rise under the skin and subside
const EYES = 9;

export default {
  name: 'The bubbling mass',
  presentFor: 4.8,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity, noise1, motion: M } = kit;
    // the mass's own clock: welling, dead still, then 0.4 s further on in three frames; and again
    const bodyTime = M.freeze([[1.05, 0.45, 0.4], [2.05, 0.35, 0.3]]);
    const r = kit.rng(202);
    const root = new THREE.Group();
    const hw = cavity.w / 2, hh = cavity.h / 2, back = -cavity.d;
    const C = new THREE.Vector3(0, -0.42, -0.2);   // centre of the field cube

    // Colour: a dark green mass, mottled in the shader, with lighter green blisters.
    const dark = kit.blend(PALETTE.ink, PALETTE.greenDark, 0.42);
    const mid = kit.blend(PALETTE.ink, PALETTE.green, 0.72);
    const massMat = kit.mat(dark, { rough: 0.7 });
    {
      const n = mx_noise_float(positionLocal.mul(2.6).add(vec3(0, kit.uniforms.time.mul(-0.06), 0))).mul(0.5).add(0.5);
      const c = mix(color(dark), color(mid), smoothstep(0.55, 0.62, n).mul(0.55));
      const l = luminance(c);
      massMat.colorNode = mix(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), kit.uniforms.grey);
    }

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
      const inHole = Math.abs(x) < hw - 0.012 && Math.abs(y) < hh - 0.008 && z > back + 0.01;
      maskLive[q] = (z >= 0 || inHole) && y > -1.42 ? 1 : 0;
      maskStatic[q] = Math.abs(x) < hw - 0.05 && y > -hh - 0.04 && y < hh - 0.05 && z > back + 0.04 && z < -0.1 ? 1 : 0;
    }
    let mask = maskLive;
    // The folded door's boards, as a range of cells kept empty (a cell wider than the boards, so the
    // surface, which can sit a cell into the empty region, still stays clear of them).
    const FOLD_PAD = S / (size / 2) + 0.024;
    const cellOf = (v, c) => (v - c) * ((size / 2) / S) + size / 2;
    const foldCells = { x0: 1, x1: 0, z0: 1, z1: 0 };
    function updateFoldCells() {
      const f = kit.fold;
      if (!f || f.x1 <= f.x0) { foldCells.x0 = 1; foldCells.x1 = 0; return; }
      foldCells.x0 = Math.ceil(cellOf(f.x0 - FOLD_PAD, C.x)); foldCells.x1 = Math.floor(cellOf(f.x1 + FOLD_PAD, C.x));
      foldCells.z0 = Math.ceil(cellOf(f.z0 - FOLD_PAD, C.z)); foldCells.z1 = Math.floor(cellOf(f.z1 + FOLD_PAD, C.z));
    }
    const inFold = (x, z) => {
      const f = kit.fold;
      return f && f.x1 > f.x0 && x > f.x0 - FOLD_PAD && x < f.x1 + FOLD_PAD && z > f.z0 - FOLD_PAD && z < f.z1 + FOLD_PAD;
    };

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
      const fc = foldCells;
      for (let z = z0; z <= z1; z++) {
        const dz = z - cz, dz2 = dz * dz, zf = z >= fc.z0 && z <= fc.z1;
        for (let y = y0; y <= y1; y++) {
          const dy = y - cy, dyz = dz2 + dy * dy;
          if (dyz >= rc2) continue;
          const row = z * size2 + y * size;
          for (let x = x0; x <= x1; x++) {
            const dx = x - cx, d2 = (dyz + dx * dx) / rc2;
            if (d2 >= 1) continue;
            const q = row + x;
            if (!mask[q] || (zf && x >= fc.x0 && x <= fc.x1)) continue;
            const f = 1 - d2;
            field[q] += f * f * f;
          }
        }
      }
    }

    // The field at a point, from the solid balls only (for placing blisters and eyes on the skin).
    function fieldAt(x, y, z) {
      if (inFold(x, z)) return 0;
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

    const KV = new THREE.Vector3();
    function polygonize(staticPose) {
      field.fill(0); ncache.fill(0);
      updateFoldCells();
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
        } else if (z < 0) {
          // on the front face it rests on the face; inside it stays off the walls
          if ((Math.abs(x) > hw - 0.012 || Math.abs(y) > hh - 0.012) && z > -0.06) z = 0.006;
        }
        kit.keepOut(KV.set(x, y, z), 0.01); x = KV.x; y = KV.y; z = KV.z;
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
      // (balls 0 and 1 trade places, so the eye that stays open sits in the middle, clear of the folded door)
      stat: new THREE.Vector3(lerp(-0.78, 0.78, ((i < 2 ? 1 - i : i) * 5 % 13) / 12) + r.range(-0.05, 0.05), -hh - 0.02 + (i < 8 ? r.range(0.0, 0.07) : 0), r.range(-1.0, -0.4)),
      Rs: i < 8 ? r.range(0.17, 0.23) : r.range(0.12, 0.16),
      delay: i < 8 ? i * 0.035 : 0.32 + (i - 8) * 0.06,
      seed: r.range(0, 100), lip: i >= 8,
      held: i % 3 === 1,          // a third of it on stop-motion time, 10 frames a second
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

    // ---- Bubbles: metaball swellings that rise under the skin and subside again, slowly.
    const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    const bub = Array.from({ length: BUB }, (_, i) => ({ P: r.range(2.2, 3.0), ph: r.range(0, 1), Rm: r.range(0.08, 0.12), on: 0.6 + i * 0.3 }));

    // ---- Eyes: too many, small, flat amber with an ink slit, set in a rim of the mass's own skin.
    // They open where they surface and stay fixed on the viewer. None of them blink.
    const ER = 0.054;
    const irisMat = kit.mat(PALETTE.amber, { rough: 0.6, emissive: 0.35 });
    const iris = kit.instanced(new THREE.SphereGeometry(1, 24, 14), irisMat, EYES);
    const slit = kit.instanced(new THREE.SphereGeometry(1, 16, 10), kit.mat(PALETTE.ink, { rough: 0.6 }), EYES);
    const rim = kit.instanced(new THREE.TorusGeometry(1, 0.26, 10, 32), kit.mat(kit.blend(dark, PALETTE.green, 0.2), { rough: 0.7 }), EYES);
    for (const m of [iris, slit, rim]) { m.frustumCulled = false; root.add(m); }
    // where each surfaces: a body ball and a direction out of it, or a drip (d) it rides down
    const eyes = [
      { b: 0, dir: [0.05, 0.6, 0.8], open: 0.25 }, { b: 2, dir: [0.1, 0.4, 0.9], open: 1.0 },
      { b: 1, dir: [-0.3, 0.45, 0.85], open: 1.35 }, { b: 6, dir: [0.2, 0.8, 0.5], open: 1.7 },
      { b: 5, dir: [-0.25, 0.8, 0.5], open: 1.85 }, { b: 3, dir: [-0.5, 0.3, 0.8], open: 2.2 },
      { b: 4, dir: [0.55, 0.3, 0.8], open: 2.35 }, { b: 10, dir: [0, 0.2, 1], open: 2.0 },
      { d: 2, dir: [0, 0, 1], open: 3.15 },
    ].map((e) => ({ ...e, dir: new THREE.Vector3(...e.dir).normalize() }));

    // scratch
    const P = new THREE.Vector3(), Q = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3();
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    const basis = new THREE.Matrix4();
    const bodyPos = body.map(() => new THREE.Vector3()), bodyR = new Float32Array(body.length);
    const dripLead = drips.map(() => new THREE.Vector3()), dripR = new Float32Array(DRIPS);
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
    const STARE = new THREE.Vector3(0.1, 0.35, 1).normalize();
    const camWorld = new THREE.Vector3(0, 0.4, 8), camLocal = new THREE.Vector3();
    iris.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) camera.getWorldPosition(camWorld); };

    const faceQuat = (dir, out) => {   // a frame whose z looks along dir, y as near world up as it can
      X.crossVectors(UP, dir); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize();
      Y.crossVectors(dir, X);
      basis.makeBasis(X, Y, dir);
      return out.setFromRotationMatrix(basis);
    };
    const slow = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };

    // Waking (look): set while the static form is re-posed with the pointer's pull added.
    let woke = null;
    const eyeAim = kit.follow({ hold: 0.55, cut: 0.7, rate: 0.9 });
    const lagged = new THREE.Vector3(), keptAt = new THREE.Vector3(0, -0.3, -0.45);
    const yawOf = (v) => Math.atan2(v.x, v.z), pitchOf = (v) => Math.asin(Math.max(-1, Math.min(1, v.y)));
    const fromAngles = (yaw, pitch, out) => out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

    let probe = {};
    root.userData.probe = () => probe;
    return {
      root,
      update(s) {
        // the settle: an even withdrawal on held frames, ending exactly on the static form
        const k = M.steps(s.settle, 16), live = 1 - k;
        const t = s.phase === 'static' ? 0 : s.t;
        const staticPose = s.settle >= 1;
        mask = staticPose ? maskStatic : maskLive;
        nb = 0;
        camLocal.copy(camWorld); root.worldToLocal(camLocal);

        // it wells up from the back of the cavity at an even speed, on a clock that stops and jumps;
        // it gathers, then surges at the opening (jo-ha-kyu) and stops dead; it breathes unevenly
        const bt = bodyTime(t);
        const surge = M.ease.jhk((t - 0.6) / 2.1) * (1 - 0.35 * M.ease.creep((t - 3.6) / 1.2));

        for (let i = 0; i < body.length; i++) {
          const b = body[i], bti = b.held ? M.frames(bt, 10) : bt;
          const g = M.ease.creep((bti - b.delay * 2.2) / 1.5);
          const breath = M.breath(t, b.seed, 2.4);
          P.set(b.live.x * lerp(0.4, 1, g), lerp(-0.42, b.live.y, g), lerp(-0.98, b.live.z, g));
          P.z += surge * (b.lip ? 0.04 : 0.13 * (1 - Math.abs(b.live.x) * 0.6)) + breath * 0.02 * g;
          P.y += b.lip ? 0 : breath * 0.015 * g;
          // the side by the hinge shoulders into the folded boards as it surges
          if (b.live.x < -0.6) P.x -= 0.07 * surge;
          let R = b.R * lerp(0.3, 1, g) * (1 + 0.03 * breath * g);
          if (s.phase === 'static') R = b.R;
          bodyPos[i].copy(P).lerp(b.stat, k);
          bodyR[i] = lerp(R, b.Rs, k);
          if (woke && i < 8) {
            // the side of the puddle nearest the pointer swells a few percent and leans towards it
            const near = Math.exp(-((b.stat.x - woke.at.x) ** 2) / 0.18);
            bodyR[i] *= 1 + 0.06 * woke.wake * near;
            bodyPos[i].y += 0.025 * woke.wake * near;
            bodyPos[i].z += 0.03 * woke.wake * near;
          }
          push(bodyPos[i], bodyR[i]);
          // shouldering past the room's props (kit.interior): jars rattle as it wells up beside them
          if (!staticPose && kit.interior) kit.interior.touch(bodyPos[i], 0.6 * live, bodyR[i]);
        }
        // pressing on the boards: the further a body ball's skin reaches into them, the harder (they
        // give; the field is cut flat against them, so the mass shows the contact too)
        if (!staticPose && !woke && kit.fold && kit.fold.x1 > kit.fold.x0) {
          const f = kit.fold;
          let best = 0, who = 0;
          for (let i = 0; i < body.length; i++) {
            const c = bodyPos[i], cx = Math.max(f.x0, Math.min(f.x1, c.x)), cz = Math.max(f.z0, Math.min(f.z1, c.z));
            const into = bodyR[i] - Math.hypot(c.x - cx, c.z - cz);
            if (into > 0 && into / bodyR[i] > best) { best = into / bodyR[i]; who = i; D.set(cx, c.y, cz); }
          }
          // a shove on the surge, then a lean that swells and slackens with that swelling's breath
          if (best > 0) kit.touch(D, Math.min(1, best * (0.15 + 0.75 * surge) * (0.7 + 0.3 * M.breath(t, body[who].seed, 2.4))) * live);
        }

        // drips: even and slow over the sill and down the front. The middle one holds, then drops
        // a hand's width in one cut, then carries on.
        const slurp = 1 - slow(0, 0.6, k), sink = slow(0.45, 1, k);
        for (let di = 0; di < DRIPS; di++) {
          const d = drips[di];
          // even, dead speed; the middle one on held frames, holding, then dropping in one cut
          let prog = M.ease.creep((t - d.t0) / d.T);
          if (di === 2) prog = 0.5 * M.ease.creep((M.frames(t, 8) - d.t0) / (2.8 - d.t0)) + 0.25 * M.snap(t, 3.1, 0.1) + 0.25 * M.ease.creep((M.frames(t, 8) - 3.25) / 1.55);
          // it catches on the edge of the sill for a beat, then slips over in a snap
          const free = inLen * 0.9 * M.ease.creep((t - d.t0 + 0.6) / 0.9) + (arcLen + d.D) * prog;
          const lead = (0.06 + M.caught(free, inLen + 0.01, 0.07 + 0.03 * (di % 2))) * slurp;
          const Rl = (d.R + 0.025 * prog) * slow(d.t0 - 0.9, d.t0, t);
          pathAt(d.x, lead, P);
          Q.copy(P).lerp(d.stat, sink);
          dripLead[di].copy(Q); dripR[di] = lerp(Rl, 0.1, k);
          push(Q, dripR[di]);
          // the trail necks as it stretches
          const stretch = clamp01((lead - inLen) / 0.9);
          for (let j = 1; j <= TRAIL; j++) {
            const sj = Math.max(0, lead - j * lerp(0.07, 0.12, stretch));
            pathAt(d.x, sj, P);
            Q.copy(P).lerp(d.stat, sink);
            const Rj = lerp(d.R * 0.85, lerp(0.088, 0.07, j / TRAIL), stretch) * slow(d.t0 - 0.9, d.t0, t);
            push(Q, Rj * live);
          }
        }
        nSolid = nb;

        // swellings under the skin: rise, hold, subside
        for (let i = 0; i < BUB; i++) {
          const b = bub[i], tt = t - b.on;
          if (tt < 0 || live <= 0) continue;
          const c = Math.floor(tt / b.P + b.ph), f = tt / b.P + b.ph - c;
          const bi = Math.floor(hash(i, c) * 8);
          const a = hash(i + 11, c) * Math.PI * 2;
          D.set(Math.cos(a) * 0.7, 0.45 + hash(c, i) * 0.4, 0.6).normalize();
          surface(bodyPos[bi], D, Q);
          // draws up evenly, holds, drops away in two frames, holds empty
          const sw = f < 0.4 ? f / 0.4 : f < 0.62 ? 1 : 1 - M.steps((f - 0.62) / 0.05, 2);
          P.copy(Q).addScaledVector(D, lerp(-0.1, 0.0, sw));
          push(P, b.Rm * sw * live);
        }

        polygonize(staticPose);

        // eyes: surface, open as a slit, then stay on the viewer
        // the first eye never closes: it stays open in the puddle, grey, still looking out
        for (let i = 0; i < EYES; i++) {
          const e = eyes[i], keep = i === 0, second = woke && i === 1;
          const rise = M.ease.creep((t - e.open + 0.3) / 0.7);
          let up = keep ? lerp(rise, 1, k) : rise * (1 - M.steps(k / 0.35, 4));
          if (second) up = 0.85 * smooth(0.45, 1, woke.wake);
          if (up < 0.01) { iris.setMatrixAt(i, ZERO); slit.setMatrixAt(i, ZERO); rim.setMatrixAt(i, ZERO); continue; }
          if (e.d !== undefined) { D.copy(e.dir); Q.copy(dripLead[e.d]).addScaledVector(D, dripR[e.d] * 0.92); }
          else { D.copy(e.dir); surface(bodyPos[e.b], D, Q); }
          // look at the viewer, but never back into its own body
          N.copy(camLocal).sub(Q).normalize();
          const fd = N.dot(D); if (fd < 0.35) N.addScaledVector(D, 0.35 - fd).normalize();
          if (keep) N.lerp(STARE, k).normalize();
          if (woke && (keep || second)) fromAngles(yawOf(STARE) + woke.yaw, pitchOf(STARE) + woke.pitch, N);
          faceQuat(N, q);
          P.copy(Q).addScaledVector(D, lerp(-ER * 1.6, -ER * 0.35, up) + (keep ? k * ER * 0.25 : 0));
          // a lid cuts open to a slit, holds, then opens the rest in held steps
          const opened = 0.35 * M.snap(t, e.open, 0.06, 2) + 0.65 * M.ease.step6((t - e.open - 0.3) / 0.5);
          let lid = keep ? lerp(opened, 0.7, k) : opened * (1 - M.steps(k / 0.3, 4));
          let es = keep ? lerp(1, 1.35, k) : 1;
          if (woke && keep) { lid += 0.22 * woke.wake; es *= 1 + 0.04 * woke.wake; }
          if (second) { lid = 0.3 * smooth(0.6, 1, woke.wake); es = 1.1; }
          // never into the folded door
          kit.keepOut(Q.copy(P), ER * es * 1.42 + 0.006); P.copy(Q);
          if (keep) keptAt.copy(P);
          m4.compose(P, q, sc.set(ER * es, ER * es * lerp(0.08, 0.92, lid * lid * (3 - 2 * lid)), ER * 0.42)); iris.setMatrixAt(i, m4);
          P.addScaledVector(N, ER * 0.3); m4.compose(P, q, sc.set(ER * es * 0.16, ER * es * 0.7 * lid, ER * es * 0.2)); slit.setMatrixAt(i, m4);
          P.addScaledVector(N, -ER * 0.3);
          m4.compose(P, q, sc.set(ER * es * 1.12, ER * es * 1.12, ER * es * 0.9)); rim.setMatrixAt(i, m4);
        }
        iris.instanceMatrix.needsUpdate = slit.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = true;
        if (!woke) probe = { bt, surge, g0: M.ease.creep(((body[1].held ? M.frames(bt, 10) : bt) - body[1].delay * 2.2) / 1.5),
          b3x: bodyPos[3].x, b0z: bodyPos[0].z, drip0: dripLead[0].y, drip0z: dripLead[0].z, drip2: dripLead[2].y, k };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        if (s.t <= s.dt + 1e-6) lagged.copy(s.pointer); else lagged.lerp(s.pointer, 1 - Math.exp(-s.dt * 0.7));
        // the kept eye sits low on the puddle's front: aim from there
        N.copy(s.pointer).sub(keptAt).normalize();
        const dy = Math.max(-0.6, Math.min(0.6, yawOf(N) - yawOf(STARE)));
        const dp = Math.max(-0.35, Math.min(0.45, pitchOf(N) - pitchOf(STARE)));
        const g = eyeAim.update(dy, dp, s);
        woke = { wake: s.wake, at: lagged, yaw: g.yaw, pitch: g.pitch };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
