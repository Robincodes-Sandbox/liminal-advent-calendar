/* Day 5: the maw-flower. Deep in the hold a red bud sits on a fleshy neck that grows out of the back
 * wall. Its tips part with a wet click. The neck crawls it out at once, then breaks into speed and shoots
 * it well out of the opening, stopping dead in front of the box. The petals peel back one at a time, tip
 * first, and grow as they open until they spread far past the window, round a throat lined with rings of
 * rounded bone ridges that ratchet round against each other, and an eye at its centre, slit-pupilled.
 * Then it searches (Robin, 5 Dec: "it's looking around like a menacing spotlight for maybe two additional
 * seconds"): for two seconds the whole mouth sweeps slowly across the room and snaps to a new bearing,
 * the eye darting ahead of it, the petals pulsing in a beat that runs round the ring, rippling along
 * their length and shimmering where the light runs out along them. It finds the viewer, the pupil
 * pinches, it holds dead still for a beat, swings on again, gulps once (the petals snap half shut one
 * after another, the rings jump, the eye blinks, then it opens again slowly), lurches a little closer and
 * stays there, drifting, each petal at its own job. As it settles, in smeared steps, the petals close and
 * shrink first and the neck draws it back into the dark. Motion: docs/MOTION.md.
 * Static form: a small closed bud on its neck, the tips just parted on the first ring of ridges, the eye
 * all but shut inside.
 * Woken by the pointer: the head turns a little after it, the tips part a crack wider and the eye opens a
 * little on the pointer.
 * Replay (HORROR-CONTRACT.md, "Replay"): from 0.75 s, the end of the crawl, where the live bud is about
 * where the static one sits; the clicked form opens out of the settle in reverse. */

import { makeEye } from './eye.js';
import { uv as uvNode, float, color, smoothstep, sin, abs, uniform, normalView } from 'three/tsl';

export default {
  name: 'The maw-flower',
  presentFor: 6.4,
  replayFrom: 0.75,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, blend, motion: M } = kit;
    const r = kit.rng(505);
    const root = new THREE.Group();
    const head = new THREE.Group();
    root.add(head);
    const outward = (m) => { const ix = m.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const k = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = k; } return m; };

    // ---- Throat: a short lathe from the mouth (head z 0) back into the head. A dark red outside with
    // rows printed round it, ink inside, a dull amber glow at the bottom.
    const DEPTH = 0.34;
    const throatR = (d) => 0.05 + 0.15 * Math.exp(-d * 6);
    const prof = [], profIn = [];
    for (let i = 0; i <= 20; i++) {
      const d = (i / 20) * DEPTH;
      prof.push(new THREE.Vector2(throatR(d) + 0.014, -d));
      profIn.push(new THREE.Vector2(throatR(d), -d));
    }
    const lathe = (pts) => { const g = new THREE.LatheGeometry(pts, 40); g.rotateX(Math.PI / 2); return g; };
    const neckHead = kit.mesh(lathe(prof), kit.mat(PALETTE.redDark, { rough: 0.62, print: 'rows', printScale: 14 }));
    const gullet = kit.mesh(lathe(profIn), kit.mat(PALETTE.ink, { rough: 0.5 }));
    gullet.material.side = THREE.BackSide;
    const rim = kit.mesh(new THREE.TorusGeometry(0.207, 0.02, 10, 48), kit.mat(PALETTE.redDark, { rough: 0.5 }));
    const glow = kit.mesh(new THREE.SphereGeometry(0.045, 18, 10), kit.mat(PALETTE.amber, { rough: 0.5, emissive: 0.8 }));
    glow.position.z = -DEPTH * 0.85;
    head.add(neckHead, gullet, rim, glow);

    // ---- The eye at the centre of the mouth (eye.js), a slit in lids of the petals' own skin, sat in the
    // throat inside the first ring of ridges (the lids reach about 1.36 radii, inside the throat's 0.16)
    const EYE_Z = -0.05;
    const theEye = makeEye(kit, { radius: 0.1, pupil: 'slit', seed: 55, palette: { skin: blend(PALETTE.redDark, PALETTE.ink, 0.35) } });
    theEye.group.position.z = EYE_Z;
    head.add(theEye.group);

    // ---- The neck: a tube out of the back wall, thick at the root.
    const neck = outward(kit.tube(kit.mat(blend(PALETTE.redDark, PALETTE.ink, 0.2), { rough: 0.66, print: 'rows', printScale: 22 }), {
      segments: 30, radial: 12, radius: (s) => lerp(0.078, 0.05, s),
    }));
    root.add(neck);
    const ROOT = new THREE.Vector3(0.1, -0.3, -1.288 + 0.085);
    const NN = 10, neckPts = Array.from({ length: NN }, () => new THREE.Vector3()), knot = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const curve = new THREE.CatmullRomCurve3(knot, false, 'centripetal');
    const prevNeck = neckPts.map(() => new THREE.Vector3()), prevHead = new THREE.Vector3();

    // ---- Ridges: rings of bone capsules on the throat wall, leaning in and round the ring so the
    // rings read as a spiral going down. Each ring ratchets round on its own clock, against the next.
    const RINGS = [20, 18, 15, 12];
    const NR = RINGS.reduce((a, b) => a + b, 0);
    const ridges = kit.instanced(new THREE.CapsuleGeometry(0.016, 0.05, 4, 10), kit.mat(PALETTE.bone, { rough: 0.45 }), NR);
    ridges.frustumCulled = false;
    head.add(ridges);
    const ring = RINGS.map((n, i) => {
      const d = 0.025 + i * 0.07;
      return { n, d, r: throatR(d), s: 1 - i * 0.12, dir: i % 2 ? -1 : 1, off: i * 0.42, rate: 0.55 + 0.17 * i, start: 1.2 + 0.09 * i };
    });

    // ---- Petals: one mesh in root space, deformed on the CPU. Each petal's centreline bends in its own
    // radial plane; its angle runs along the petal (a at the base, a + b at the tip), so it can close
    // over the mouth or peel right back. Every vertex is kept off the walls, the face and the boards.
    const NP = 9, NU = 9, NV = 18, R0 = 0.2, W = 0.145;
    const vpp = NU * NV;
    const pos = new Float32Array(NP * vpp * 3), nor = new Float32Array(NP * vpp * 3), uv = new Float32Array(NP * vpp * 2);
    const idx = [];
    for (let p = 0; p < NP; p++) {
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
        const k = p * vpp + j * NU + i;
        uv[k * 2] = i / (NU - 1); uv[k * 2 + 1] = j / (NV - 1);
        if (i < NU - 1 && j < NV - 1) { const a = k, b = k + 1, c = k + NU, d = k + NU + 1; idx.push(a, c, b, b, c, d); }
      }
    }
    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    petalGeo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
    petalGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    petalGeo.setIndex(idx);
    petalGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -0.5), 2);
    const petalMat = kit.mat(blend(PALETTE.redDark, PALETTE.ink, 0.45), { rough: 0.5, side: 'double' });
    // the shimmer: light that runs out along the petals in bands, brightest at their edges and where they
    // are seen edge on, on the beat of the pulse (uPulse); it fades with the grey like any glow
    const uPulse = uniform(0), uRun = uniform(0);
    {
      const pv = uvNode(), across = abs(pv.x.mul(2).sub(1));
      const band = smoothstep(0.55, 1, sin(pv.y.mul(9).sub(uRun).add(across.mul(1.5))).mul(0.5).add(0.5)).mul(pv.y.mul(0.8).add(0.2));
      const edge = smoothstep(0.78, 1, across).mul(0.6);
      const grazing = float(1).sub(normalView.z.abs()).pow(2).mul(0.5);
      petalMat.emissiveNode = color('#D8452E').mul(band.add(edge).add(grazing).mul(uPulse)).mul(float(1).sub(kit.uniforms.grey));
    }
    const petals = kit.mesh(petalGeo, petalMat);
    petals.frustumCulled = false;
    root.add(petals);

    // shapes as [base angle, curl]: closed (tips meet over the mouth), parted, still (static), open (spread
    // out flat and wide round the mouth, the tips just turning back: Robin, 5 Dec, "I want it to grow so the
    // petals kind of expand outwards more")
    const CLOSED = [0.05, -1.3], PARTED = [0.09, -0.95], STILL = [0.13, -0.62], OPEN = [0.8, 1.0];
    const order = Array.from({ length: NP }, (_, i) => i).sort(() => r() - 0.5);
    const pet = Array.from({ length: NP }, (_, p) => ({
      at: 0.95 + order.indexOf(p) * 0.13 + r.range(0, 0.05),    // when it peels
      part: 0.12 + order.indexOf(p) * 0.025,                     // when its tip first parts
      seed: 70 + p * 11, a: 0, b: 0, cup: 0, L: r.range(0.34, 0.5), rip: 0, shim: 0,
      open: [OPEN[0] + r.range(-0.06, 0.06), OPEN[1] + r.range(-0.2, 0.1)],
    }));
    const crow = new Float32Array(NV * 2), cth = new Float32Array(NV), wv = new Float32Array(NV);
    // long and narrow, drawn to a point
    for (let j = 0; j < NV; j++) { const v = j / (NV - 1); wv[j] = W * Math.pow(Math.sin(Math.PI * Math.min(v * 0.8 + 0.08, 1)), 0.7) * (1 - 0.6 * v); }

    const Mh = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3();
    let pressPetals = 0, pushedMax = 0;
    const shift = new THREE.Vector3();
    let runT = 0;   // the ripple's clock
    const LIM = 1.47;
    function shapePetal(p) {
      const { a, b, cup, rip, shim, rph } = pet[p], L = pet[p].Lnow;
      const phi = (p / NP) * Math.PI * 2 + 0.2;
      const cx = Math.cos(phi), cy = Math.sin(phi), tx = -cy, ty = cx;
      const r0 = R0 + (p % 2) * 0.012;
      let rad = 0, z = 0;
      const ds = L / (NV - 1);
      for (let j = 0; j < NV; j++) {
        const vj = j / (NV - 1);
        // the ripple: a wave running out along the petal, growing towards the tip
        const th = a + b * vj + rip * vj * Math.sin(2 * Math.PI * (1.4 * vj - runT) + rph);
        cth[j] = th;
        if (j > 0) { const m = (th + cth[j - 1]) * 0.5; rad += Math.sin(m) * ds; z += Math.cos(m) * ds; }
        crow[j * 2] = rad; crow[j * 2 + 1] = z;
      }
      const base = p * vpp * 3;
      for (let j = 0; j < NV; j++) {
        const th = cth[j], nr = -Math.cos(th), nz = Math.sin(th);
        for (let i = 0; i < NU; i++) {
          const u = (i / (NU - 1)) * 2 - 1;
          // the shimmer: a fine wave across it, running out with the ripple
          const ww = wv[j] * u, c = cup * u * u * wv[j] + shim * wv[j] * Math.sin(2 * Math.PI * (1.2 * u + 2.6 * j / (NV - 1) - 1.7 * runT) + rph);
          const R = r0 + crow[j * 2] + nr * c;
          v.set(cx * R + tx * ww, cy * R + ty * ww, crow[j * 2 + 1] + nz * c).applyMatrix4(Mh);
          w.copy(v);
          kit.keepOut(v, 0.05, pressPetals);
          pushedMax = Math.max(pushedMax, v.distanceToSquared(w));
          // and never past the space a horror may use (HORROR-CONTRACT.md: x, y within 1.5)
          v.x = Math.max(-LIM, Math.min(LIM, v.x)); v.y = Math.max(-LIM, Math.min(LIM, v.y));
          const o = base + (j * NU + i) * 3;
          pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
        }
      }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
        const o = base + (j * NU + i) * 3;
        const oi0 = base + (j * NU + Math.max(i - 1, 0)) * 3, oi1 = base + (j * NU + Math.min(i + 1, NU - 1)) * 3;
        const oj0 = base + (Math.max(j - 1, 0) * NU + i) * 3, oj1 = base + (Math.min(j + 1, NV - 1) * NU + i) * 3;
        const ax = pos[oi1] - pos[oi0], ay = pos[oi1 + 1] - pos[oi0 + 1], az = pos[oi1 + 2] - pos[oi0 + 2];
        const bx = pos[oj1] - pos[oj0], by = pos[oj1 + 1] - pos[oj0 + 1], bz = pos[oj1 + 2] - pos[oj0 + 2];
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const l = Math.hypot(nx, ny, nz) || 1;
        nor[o] = nx / l; nor[o + 1] = ny / l; nor[o + 2] = nz / l;
      }
    }

    // Where the camera is, in root space, caught as the head is drawn (never in the static pose).
    const camWorld = new THREE.Vector3(0, 0, 10), camLocal = new THREE.Vector3();
    rim.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) camera.getWorldPosition(camWorld); };

    // ---- The head's path, on one clock that stops once (the dead stop, after the bloom). The bud crawls
    // out from the back at once, then breaks into speed and stops dead at the opening (jo-ha-kyu, the
    // crawl's speed carried into the break so it never hesitates). x and y take the same path on their
    // own powers of it, so the head travels an arc, lifting late.
    const HOLD = 4.2;
    const clock = M.freeze([[HOLD, 0.45, 0]]);
    const ARRIVE = 1.2, BREAK = 0.62, CRAWL = 0.28, AIM = [3.35, 4.6, 5.55], GULP = 5.0, LURCH = 5.75;
    // The search: bearings off the line to the viewer [yaw, pitch], each reached by `at` over `dur`, either
    // a slow sweep across (a searchlight's), a snap to a new bearing, or a strike (gathering speed into a dead
    // stop, so the tips set off before the root does; its sixth entry is when the move reads as a snap, for
    // its cue); then found (AIM[0]), the swing on
    // (AIM[1]) and the last cut (AIM[2]).
    const SEARCH = [
      [1.45, -0.55, -0.22, 0.3, 'snap'],
      [1.95, -0.2, -0.38, 0.5, 'sweep'],
      [2.13, 0.5, 0.02, 0.2, 'strike', 2.0],
      [2.62, 0.6, 0.36, 0.45, 'sweep'],
      [2.77, -0.12, 0.45, 0.2, 'strike', 2.715],
      [3.2, -0.58, 0.24, 0.4, 'sweep'],
      [AIM[0], 0.13, 0.07, 0.12, 'snap'],
      [AIM[1] + 0.2, 0, 0, 0.2, 'sweep'],
      [AIM[2] + 0.06, 0.04, -0.03, 0.06, 'snap'],
    ];
    const bearing = (ct, out) => {
      let y = SEARCH[0][1], p = SEARCH[0][2];
      for (let i = 1; i < SEARCH.length; i++) {
        const [at, ky, kp, dur, how] = SEARCH[i], k = (how === 'snap' ? M.ease.lunge : how === 'strike' ? M.ease.strike : sm)((ct - at + dur) / dur);
        if (k <= 0) break;
        y = lerp(y, ky, k); p = lerp(p, kp, k);
      }
      out.y = y; out.p = p; return out;
    };
    // the eye is where the mouth will be this long from now
    const LEAD = 0.2, ahead = { y: 0, p: 0 };
    // the pulse: a flare and a slower fall, every 0.58 s, starting round the ring from one petal
    const beat = (x) => { x = ((x % 0.58) + 0.58) % 0.58 / 0.58; return x < 0.34 ? sm(x / 0.34) : 1 - sm((x - 0.34) / 0.66); };
    // (the last tenth is a hard brake over a tenth of a second, taken at the speed it arrives with)
    const RHO = 0.099, BRK = ARRIVE - 0.1, KA = (CRAWL / BREAK) * (BRK - BREAK) / (1 - CRAWL - RHO);
    const reach = (t) => {
      if (t <= 0) return 0;
      if (t >= ARRIVE) return 1;
      if (t < BREAK) return CRAWL * t / BREAK;
      if (t < BRK) { const k = (t - BREAK) / (BRK - BREAK); return CRAWL + (1 - CRAWL - RHO) * (KA * k + (1 - KA) * k * k * k); }
      return 1 - RHO * Math.pow(1 - (t - BRK) / (ARRIVE - BRK), 3);
    };
    const FROM = { x: 0.18, y: -0.2, z: -0.98, s: 0.62 }, AT = { x: 0.05, y: 0.03, z: 0.68, s: 1.25 };
    const STAT = { x: 0.12, y: -0.16, z: -0.62, s: 0.55 };
    const Q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, -0.3, 0.1));
    const QS = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, -0.25, 0.15));
    const qAim = new THREE.Quaternion(), q = new THREE.Quaternion(), qw = new THREE.Quaternion(), qr = new THREE.Quaternion(), ew = new THREE.Euler();
    const Zf = new THREE.Vector3(0, 0, 1), hp = new THREE.Vector3(), axis = new THREE.Vector3(), brg = { y: 0, p: 0 };
    const Mi = new THREE.Matrix4();
    const P = new THREE.Vector3(), S = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
    const Mr = new THREE.Matrix4(), Qr = new THREE.Quaternion();
    const sm = M.ease.smooth;
    const wave = (t, per, ph) => Math.sin(2 * Math.PI * (t / per + ph));
    // a held step smeared into the next over its last 40%: the settle comes back in steps without stopping
    const smeared = (x, n) => { if (x <= 0) return 0; if (x >= 1) return 1; const f = x * n, i = Math.floor(f); return Math.min(1, (i + sm((f - i - 0.6) / 0.4)) / n); };
    // a ring's ratchet: always turning a little, then each click taken quickly, never held
    const ratchet = (x) => { const i = Math.floor(x), f = x - i; return i + 0.4 * f + 0.6 * sm((f - 0.5) / 0.5); };

    // Each petal peels on its own: the tip curls first and the base follows, over its own time, some
    // lunging out and braking, some gathering speed into the open pose. Then each keeps a job of its own
    // while it is open: a quick flap at the tip, a slow reach out and back, or a base that sways and cups.
    pet.forEach((e, p) => {
      const n = order.indexOf(p);
      e.at = 0.92 + n * 0.11 + M.hash(p, 3) * 0.05;
      e.dur = n === 0 ? 0.16 : 0.26 + 0.2 * M.hash(p, 4);
      e.lagB = 0.06 + 0.06 * M.hash(p, 5);
      e.snap = n % 3 === 0;
      e.ease = n === 3 ? M.ease.strike : e.snap ? M.ease.lunge : n % 3 === 1 ? sm : (x) => Math.sin(clamp01(x) * Math.PI / 2);
      e.gulp = GULP + 0.012 * ((n * 4) % 9);
      e.job = n % 3;
      e.per = (e.job === 0 ? 0.95 : e.job === 1 ? 2.1 : 1.5) * (0.85 + 0.3 * M.hash(p, 6));
      e.ph = M.hash(p, 7); e.ph2 = M.hash(p, 8);
      e.L1 = 0.68 + 0.17 * M.hash(p, 9);                         // how long it grows, open
      e.rph = 2 * Math.PI * M.hash(p, 10);                      // where its ripple starts
      e.Lnow = e.L;
    });

    let woke = null, lastWoke = null;   // lastWoke: the woken form as it was last on screen, for a replay
    const aimF = kit.follow({ hold: 0.5, cut: 0.75, rate: 0.9 });
    const g = new THREE.Vector3();

    // Sound: a cue the frame a pose changes, never in a static or replayed static pose; at most 7 in a
    // second, and the minor ones (tick, creak) give way first.
    let prevT = -1, now = 0, lastName = '', lastAt = -1, lastTick = -1, lastRing = 0;
    const heard = [];
    function say(name, o) {
      if (name === lastName && now === lastAt) return;
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      const minor = name === 'tick' || name === 'creak';
      if (heard.length >= (minor ? 5 : 7)) return;
      if (name === 'tick') { if (now - lastTick < 0.12 && now >= lastTick) return; lastTick = now; }
      lastName = name; lastAt = now; heard.push(now);
      kit.cue(name, o);
    }

    let probe = {};
    root.userData.probe = () => probe;
    // the parts, for the motion lab and tools/motion/: the neck from its root in the wall to the head (a
    // limb), and the head on its end: its mouth, each ring of ridges as one ridge on it, each petal as
    // base, middle and tip. All one organ, as day 3's stalks and the eyes on their ends are: the neck's
    // end is the back of the head, so the two always move together there.
    const ringRot = new Float32Array(RINGS.length);
    const pp = (p, j) => { const o = (p * vpp + j * NU + (NU >> 1)) * 3; return [pos[o], pos[o + 1], pos[o + 2], Math.max(0.012, wv[j] * 0.5)]; };
    const rp = new THREE.Vector3();
    root.userData.parts = [
      { name: 'neck', group: 'head', objects: [neck], probe: () => neckPts.map((v, i) => [v.x, v.y, v.z, lerp(0.078, 0.05, i / (NN - 1))]) },
      { name: 'head', group: 'head', objects: [neckHead, gullet, rim, glow], probe: () => [[head.position.x, head.position.y, head.position.z, 0.207 * head.scale.x]] },
      ...ring.map((R, i) => ({ name: `ring ${i + 1}`, group: 'head', objects: [ridges], probe: () => {
        rp.set(Math.cos(ringRot[i]) * R.r, Math.sin(ringRot[i]) * R.r, -R.d).applyMatrix4(head.matrix);
        return [[rp.x, rp.y, rp.z, 0.02 * R.s * head.scale.x]];
      } })),
      ...pet.map((e, p) => ({ name: `petal ${p + 1}`, group: 'head', objects: [petals], probe: () => [pp(p, 0), pp(p, NV >> 1), pp(p, NV - 1)] })),
      ...theEye.parts(root, 'eye').map((x) => ({ ...x, group: 'head' })),
    ];
    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        // the settle in smeared steps; a replay runs it the other way, starting on the form that was on
        // screen at the click (fromStatic 1, already eased) and coming out of it
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const K = staticPose ? 1 : Math.max(smeared(s.settle, 10), fs), live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const W = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const t = staticPose ? 0 : s.t, ct = clock(t);
        const cue = !staticPose && !woke && fs < 0.5 && s.settle < 1 ? say : null;
        now = t;
        if (t < prevT) prevT = -1;
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const crossedC = (at) => pct >= 0 && pct < at && ct >= at;

        // the settle in two overlapping parts: the petals close, then the neck draws it back
        const shut = clamp01(K / 0.5), away = clamp01((K - 0.3) / 0.7);

        // ---- the head: out along its arc, then alive where it stops, drifting, rolling, never still but
        // in the one dead stop
        const u = reach(ct), on = sm((ct - ARRIVE) / 0.6) * live;
        const gulpIn = M.snap(ct, GULP, 0.06, 2), gulpOut = clamp01((ct - GULP - 0.3) / 0.55);
        const gulp = gulpIn * (1 - gulpOut), gulpHead = sm((ct - GULP - 0.05) / 0.14) * (1 - gulpOut);
        const lurch = M.snap(ct, LURCH, 0.08), side = sm((ct - AIM[1]) / 0.3);
        // the search: the head leans the way the mouth is turned while it hunts
        bearing(ct, brg);
        const hunt = sm((ct - 1.25) / 0.3) * (1 - sm((ct - AIM[0]) / 0.25));
        // on its way out it swerves left and drags along the stacked boards, then swings clear
        const brush = Math.sin(Math.PI * clamp01((u - 0.2) / 0.55));
        const lx = lerp(FROM.x, AT.x, Math.pow(u, 0.8)) - 0.28 * brush - 0.07 * side + on * 0.022 * wave(ct, 2.7, 0.1) + 0.16 * brg.y * hunt * live;
        const ly = lerp(FROM.y, AT.y, Math.pow(u, 1.4)) + on * 0.016 * wave(ct, 1.9, 0.6) + 0.12 * brg.p * hunt * live;
        const lz = lerp(FROM.z, AT.z, u) + 0.05 * lurch - 0.04 * gulpHead + on * 0.02 * wave(ct, 2.3, 0.35);
        hp.set(lerp(lx, STAT.x, away), lerp(ly, STAT.y, away), lerp(lz, STAT.z, away));
        const sc = lerp(lerp(FROM.s, AT.s, Math.pow(u, 1.6)), STAT.s, away);
        // the mouth turns from bearing to bearing off the line to the viewer, finds it, and slowly wheels
        // about its own axis
        camLocal.copy(camWorld); root.worldToLocal(camLocal);
        qAim.setFromUnitVectors(Zf, g.copy(camLocal).sub(hp).normalize());
        qAim.multiply(qw.setFromEuler(ew.set(-brg.p, brg.y, 0, 'YXZ')));
        const aim = sm((ct - 1.1) / 0.35) * (1 - away);
        q.copy(Q0).slerp(qAim, aim).slerp(QS, away);
        q.multiply(qr.setFromAxisAngle(Zf, (0.35 * u + 0.08 * on * wave(ct, 3.1, 0.2)) * live));
        if (W) q.premultiply(qw.setFromEuler(ew.set(-0.5 * W.pitch, 0.6 * W.yaw, 0, 'XYZ')));
        // the head is kept off the walls as a whole, by its rim
        kit.keepOut(hp, 0.23 * sc, s.phase === 'present' && !woke && fs === 0 ? 0.6 : 0);
        head.quaternion.copy(q); head.scale.setScalar(sc);

        // ---- the petals: parted early, then each peels, tip first, and keeps its own job once open
        pressPetals = s.phase === 'present' && !woke && fs === 0 ? 0.6 : 0;
        const wk = W ? 0.35 * W.wake : 0;
        // the pulse is strongest while it hunts and keeps on, lower, once it has found the viewer; the ripple
        // and shimmer come in as the petals open
        const throb = sm((ct - 1.2) / 0.3) * (0.45 + 0.55 * (1 - sm((ct - AIM[0] - 0.2) / 0.4))) * live;
        const ripK = sm((ct - 1.0) / 0.6) * live;
        runT = ct * 1.15;
        for (let p = 0; p < NP; p++) {
          const e = pet[p];
          // round the ring from the petal nearest the top, a quarter beat across all nine
          const pls = beat(ct - ((p + 2) % NP) * 0.04) * throb;
          const parted = M.ease.lunge((ct - e.part) / 0.14);
          const curl = e.ease(clamp01((ct - e.at) / e.dur));
          const baseO = e.ease(clamp01((ct - e.at - e.lagB) / (e.dur + 0.06)));
          const alive = sm((ct - e.at - e.dur) / 0.5) * live;
          let da = 0, db = 0, dc = 0;
          if (e.job === 0) { db = 0.16 * wave(ct, e.per, e.ph); }
          else if (e.job === 1) { db = -0.45 * (0.5 - 0.5 * Math.cos(2 * Math.PI * (ct - e.at) / e.per)); da = 0.04 * wave(ct, e.per * 1.3, e.ph); }
          else { da = 0.07 * wave(ct, e.per, e.ph); dc = 0.12 * (0.5 + 0.5 * wave(ct, e.per * 0.7, e.ph2)); db = 0.06 * wave(ct, e.per * 0.6, e.ph2); }
          let a = lerp(lerp(CLOSED[0], PARTED[0], parted), e.open[0], baseO) + da * alive;
          let b = lerp(lerp(CLOSED[1], PARTED[1], parted), e.open[1], curl) + db * alive;
          // the gulp: half shut in one cut, open again slowly
          const gp = M.snap(ct, e.gulp, 0.05, 2) * (1 - gulpOut);
          a = lerp(a, CLOSED[0], 0.55 * gp); b = lerp(b, CLOSED[1], 0.6 * gp);
          // the pulse flares it out and flattens it, reaching
          a += 0.16 * pls; b -= 0.42 * pls;
          e.a = lerp(a, STILL[0], shut) + wk * 0.08;
          e.b = lerp(b, STILL[1], shut) + wk;
          e.cup = lerp(lerp(0.55, 0.22, baseO) + dc * alive, 0.55, shut);
          // it grows as it peels and shrinks back as it shuts; the gulp draws it in
          e.Lnow = lerp(e.L, e.L1 * (1 + 0.05 * pls), baseO * (1 - shut) * (1 - 0.35 * gp));
          e.rip = (0.2 + 0.12 * pls) * ripK * (1 - shut);
          e.shim = (0.35 + 0.3 * pls) * ripK * (1 - shut);
          if (cue && e.snap && crossedC(e.ease === M.ease.strike ? e.at + e.dur * 0.85 : e.at + 0.01)) cue(p === order[0] ? 'wet' : 'tick', { p: hp, strength: 0.35, bulk: 0.15 });
        }
        // the petals are posed with the head and the whole head moved forward, rigidly, until they are
        // clear of whatever they would go through (the folded boards, the lip)
        shift.set(0, 0, 0);
        for (let it = 0; it < 4; it++) {
          head.position.copy(hp).add(shift); head.updateMatrix(); Mh.copy(head.matrix);
          pushedMax = 0;
          for (let p = 0; p < NP; p++) shapePetal(p);
          // forward only: out of the opening, away from the boards and the lip
          if (it === 3 || pushedMax < 1e-8) break;
          shift.z += Math.sqrt(pushedMax);
        }
        hp.copy(head.position);
        petalGeo.attributes.position.needsUpdate = true;
        petalGeo.attributes.normal.needsUpdate = true;

        // ---- the rings ratchet round against each other, each click quick, and jump in the gulp
        let n = 0, ring0 = 0;
        for (let i = 0; i < ring.length; i++) {
          const R = ring[i];
          const click = ratchet(Math.max(0, ct - R.start + 0.5) * R.rate * 3) / 3;
          if (i === 0) ring0 = Math.floor(click * 3);
          const rot = R.off + R.dir * (0.4 * click + 0.5 * M.snap(ct, GULP + 0.07 + 0.03 * i, 0.05, 2)) * (1 - away);
          ringRot[i] = rot;
          for (let j = 0; j < R.n; j++) {
            const phi = (j / R.n) * Math.PI * 2 + rot;
            const cx = Math.cos(phi), cy = Math.sin(phi);
            Y.set(-cx - cy * 0.55, -cy + cx * 0.55, -0.4).normalize();
            X.set(-cy, cx, 0);
            Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
            Mr.makeBasis(X, Y, Z);
            Qr.setFromRotationMatrix(Mr);
            const rr = 0.032 * R.s;
            P.set(cx * (R.r - 0.004) + Y.x * rr, cy * (R.r - 0.004) + Y.y * rr, -R.d + Y.z * rr);
            S.setScalar(R.s);
            Mr.compose(P, Qr, S);
            ridges.setMatrixAt(n++, Mr);
          }
        }
        ridges.instanceMatrix.needsUpdate = true;
        // the glow comes up as it opens, flares in the gulp
        const open = sm((ct - 0.9) / 1.3);
        const thump = beat(ct - 0.05) * throb;
        glow.scale.setScalar(lerp(0.6, 0.8 + 0.25 * open + 0.4 * gulp + 0.3 * thump, live));
        uPulse.value = 0.06 + (0.25 * ripK + 0.9 * thump + 0.5 * gulp) * (1 - shut);
        uRun.value = runT * 2 * Math.PI;

        // ---- the eye: opens as the petals peel, darts ahead of the mouth to each new bearing while it
        // hunts, then holds on the viewer, the slit pinched, and blinks in the gulp. All but shut when
        // static; woken, it opens a little on the pointer.
        let ey = 0, ep = 0;
        if (live > 0) {
          if (ct < AIM[0] - 0.12) {
            // scanning: a new point every 0.21 s, each reached in a quick flick, on top of looking where the
            // mouth is going to be in 0.2 s (so it darts ahead of each snap)
            const k = Math.floor(ct / 0.21), f = M.ease.lunge((ct - k * 0.21) / 0.05);
            ey = lerp(0.2 * (M.hash(k - 1, 41) - 0.5), 0.2 * (M.hash(k, 41) - 0.5), f);
            ep = lerp(0.16 * (M.hash(k - 1, 42) - 0.5), 0.16 * (M.hash(k, 42) - 0.5), f);
            bearing(ct + LEAD, ahead);
            ey += 0.9 * (ahead.y - brg.y); ep += 0.9 * (ahead.p - brg.p);
          } else {
            // on the viewer, wherever the mouth points: the camera in the head's own space
            g.copy(camLocal).applyMatrix4(Mi.copy(head.matrix).invert());
            ey = Math.atan2(g.x, g.z - EYE_Z); ep = Math.atan2(g.y, Math.hypot(g.x, g.z - EYE_Z));
          }
          ey = Math.max(-0.55, Math.min(0.55, ey)) * live; ep = Math.max(-0.4, Math.min(0.4, ep)) * live;
        }
        if (W) { ey += 0.4 * W.yaw * (1 - live); ep += 0.4 * W.pitch * (1 - live); }
        theEye.setGaze(ey, ep);
        const blink = M.snap(ct, GULP + 0.02, 0.05, 2) * (1 - gulpOut);
        const lidsLive = sm((ct - 0.95) / 0.3) * lerp(1, 0.72, sm((ct - AIM[0]) / 0.15)) * (1 - 0.9 * blink);
        theEye.setLids(lerp(0.1 + (W ? 0.25 * W.wake : 0), lidsLive, live));
        theEye.setPupil(lerp(0.3, lerp(0.55 + 0.15 * thump, 0.06, M.snap(ct, AIM[0], 0.06)), live));

        // ---- the neck: out of the back wall, sagging and swaying on its own slow clock, into the back of the head
        axis.set(0, 0, 1).applyQuaternion(q);
        // a sagging curve through five knots, resampled at ten points that are each kept off the walls
        knot[0].copy(ROOT);
        knot[1].copy(ROOT).add(v.set(0, 0.02, 0.16));
        knot[4].copy(hp).addScaledVector(axis, -DEPTH * 0.92 * sc);
        knot[3].copy(knot[4]).addScaledVector(g.copy(axis).add(Zf).normalize(), -0.2 * sc);
        knot[2].copy(knot[1]).lerp(knot[3], 0.5); knot[2].y -= 0.08 * clamp01((knot[3].z - ROOT.z) / 0.8);
        knot[2].x += 0.03 * wave(ct, 2.9, 0.15) * live; knot[2].y += 0.025 * wave(ct, 2.1, 0.7) * live;
        const pressNeck = staticPose || woke || fs > 0 ? 0 : 0.5 * live;
        for (let i = 0; i < NN; i++) {
          curve.getPoint(i / (NN - 1), neckPts[i]);
          if (i > 0) kit.keepOut(neckPts[i], lerp(0.078, 0.05, i / (NN - 1)) + 0.03, i === 3 ? pressNeck : 0);
        }
        neck.setPoints(neckPts);
        // the props in the hold answer only to parts on the move: the head swinging past, the neck jolting
        if (!staticPose && !woke && kit.interior && s.dt > 0) {
          const fast = (a, b, r) => { const sp = prevT >= 0 ? a.distanceTo(b) / s.dt : 0; b.copy(a); return sp > 0.25 ? clamp01(sp / 1.2) * r : 0; };
          for (let i = 1; i < NN; i++) { const k = fast(neckPts[i], prevNeck[i], 0.5 * live); if (k > 0) kit.interior.touch(neckPts[i], k, 0.08); }
          const kh = fast(hp, prevHead, 0.7 * live);
          if (kh > 0) kit.interior.touch(hp, kh, 0.2 * sc);
        }

        // ---- sound for the big moments
        if (cue) {
          if (crossedC(pet[order[0]].part)) cue('wet', { p: hp, strength: 0.3, bulk: 0.15 });
          if (crossedC(ARRIVE)) cue('thud', { p: hp, strength: 0.8, bulk: 0.9 });
          if (crossedC(AIM[1]) || crossedC(AIM[2])) cue('snap', { p: hp, strength: 0.45, bulk: 0.6 });
          if (crossedC(GULP)) cue('wet', { p: hp, strength: 0.5, bulk: 0.4 });
          if (crossedC(GULP + 0.07)) cue('thud', { p: hp, strength: 0.6, bulk: 0.6 });
          if (crossedC(LURCH)) cue('thud', { p: hp, strength: 0.5, bulk: 0.8 });
          if (ring0 !== lastRing && ct > 1.4) cue('tick', { p: hp, strength: 0.22, bulk: 0.1 });
          if (prevT >= 0 && prevT < HOLD && t >= HOLD) cue('creak', { p: hp, strength: 0.3, bulk: 0.4 });
          // the hunt: each snap to a new bearing a snap (the last, finding the viewer, the loudest), each slow
          // sweep a low creak as it starts, and the eye's darts ahead of it a tick
          for (let i = 1; i < 7; i++) {
            const [at, , , dur, how] = SEARCH[i];
            if (crossedC(how === 'strike' ? SEARCH[i][5] : at - dur)) cue(how === 'sweep' ? 'creak' : 'snap', { p: hp, strength: how === 'sweep' ? 0.18 : i === 6 ? 0.45 : 0.28, bulk: how === 'sweep' ? 0.3 : 0.5 });
          }
          for (let i = 1; i < 7; i++) if (SEARCH[i][4] === 'snap' && crossedC(SEARCH[i][0] - SEARCH[i][3] - LEAD)) cue('tick', { p: hp, strength: 0.15, bulk: 0.05 });
        }
        lastRing = ring0;
        if (!staticPose && !woke) prevT = t;
        if (!woke) probe = { ct, z: +hp.z.toFixed(3), sc: +sc.toFixed(2), aim: +aim.toFixed(2), brg: [+brg.y.toFixed(2), +brg.p.toFixed(2)], eye: [+ey.toFixed(2), +ep.toFixed(2)], throb: +throb.toFixed(2), gulp: +gulp.toFixed(2), live, fs, pushed: +Math.sqrt(pushedMax).toFixed(3) };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        g.copy(s.pointer).sub(head.position).normalize();
        const a = aimF.update(Math.max(-0.6, Math.min(0.6, Math.atan2(g.x, g.z))), Math.max(-0.4, Math.min(0.4, Math.asin(Math.max(-1, Math.min(1, g.y))))), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
  },
};
