/* Day 5: the maw-flower. Deep in the hold a red bud sits on a fleshy neck that grows out of the back
 * wall. Its tips part with a wet click. The neck crawls it out at once, then breaks into speed and brings
 * it the rest of the way, stopping dead at the opening. The petals peel back one at a time, tip first,
 * each over its own time, on a throat lined with rings of rounded bone ridges that ratchet round against
 * each other down to a dull amber glow. The mouth swings round on the viewer, holds dead still for a
 * beat, swings again, gulps once (the petals snap half shut one after another, the rings jump, then it
 * opens again slowly), lurches a little closer and stays there, drifting, the mouth wheeling slowly, each petal at
 * its own job (a flap at the tip, a slow reach, a swaying cupped base). As it settles, in smeared steps,
 * the petals close first and the neck draws it back into the dark. Motion: docs/MOTION.md.
 * Static form: a small closed bud on its neck, the tips just parted on the first ring of ridges.
 * Woken by the pointer: the head turns a little after it and the tips part a crack wider.
 * Replay (HORROR-CONTRACT.md, "Replay"): from 0.75 s, the end of the crawl, where the live bud is about
 * where the static one sits; the clicked form opens out of the settle in reverse. */

export default {
  name: 'The maw-flower',
  presentFor: 4.4,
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
    const NP = 9, NU = 9, NV = 16, R0 = 0.2, W = 0.12;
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
    const petals = kit.mesh(petalGeo, kit.mat(blend(PALETTE.redDark, PALETTE.ink, 0.45), { rough: 0.9, side: 'double' }));
    petals.frustumCulled = false;
    root.add(petals);

    // shapes as [base angle, curl]: closed (tips meet over the mouth), parted, still (static), open
    const CLOSED = [0.05, -1.3], PARTED = [0.09, -0.95], STILL = [0.13, -0.62], OPEN = [0.5, 2.25];
    const order = Array.from({ length: NP }, (_, i) => i).sort(() => r() - 0.5);
    const pet = Array.from({ length: NP }, (_, p) => ({
      at: 0.95 + order.indexOf(p) * 0.13 + r.range(0, 0.05),    // when it peels
      part: 0.12 + order.indexOf(p) * 0.025,                     // when its tip first parts
      seed: 70 + p * 11, a: 0, b: 0, cup: 0, L: r.range(0.34, 0.5),
      open: [OPEN[0] + r.range(-0.06, 0.06), OPEN[1] + r.range(-0.2, 0.1)],
    }));
    const crow = new Float32Array(NV * 2), cth = new Float32Array(NV), wv = new Float32Array(NV);
    // long and narrow, drawn to a point
    for (let j = 0; j < NV; j++) { const v = j / (NV - 1); wv[j] = W * Math.pow(Math.sin(Math.PI * Math.min(v * 0.8 + 0.08, 1)), 0.7) * (1 - 0.6 * v); }

    const Mh = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3();
    let pressPetals = 0, pushedMax = 0;
    const shift = new THREE.Vector3();
    function shapePetal(p) {
      const { a, b, cup, L } = pet[p];
      const phi = (p / NP) * Math.PI * 2 + 0.2;
      const cx = Math.cos(phi), cy = Math.sin(phi), tx = -cy, ty = cx;
      const r0 = R0 + (p % 2) * 0.012;
      let rad = 0, z = 0;
      const ds = L / (NV - 1);
      for (let j = 0; j < NV; j++) {
        const th = a + b * (j / (NV - 1));
        cth[j] = th;
        if (j > 0) { const m = (th + cth[j - 1]) * 0.5; rad += Math.sin(m) * ds; z += Math.cos(m) * ds; }
        crow[j * 2] = rad; crow[j * 2 + 1] = z;
      }
      const base = p * vpp * 3;
      for (let j = 0; j < NV; j++) {
        const th = cth[j], nr = -Math.cos(th), nz = Math.sin(th);
        for (let i = 0; i < NU; i++) {
          const u = (i / (NU - 1)) * 2 - 1;
          const ww = wv[j] * u, c = cup * u * u * wv[j];
          const R = r0 + crow[j * 2] + nr * c;
          v.set(cx * R + tx * ww, cy * R + ty * ww, crow[j * 2 + 1] + nz * c).applyMatrix4(Mh);
          w.copy(v);
          kit.keepOut(v, 0.035, j === NV - 1 && i === (NU >> 1) ? pressPetals : 0);
          pushedMax = Math.max(pushedMax, v.distanceToSquared(w));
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
    const clock = M.freeze([[2.2, 0.3, 0]]);
    const ARRIVE = 1.2, BREAK = 0.62, CRAWL = 0.28, AIM = [1.35, 2.6, 3.55], GULP = 3.0, LURCH = 3.75;
    // (the last tenth is a hard brake over a tenth of a second, taken at the speed it arrives with)
    const RHO = 0.099, BRK = ARRIVE - 0.1, KA = (CRAWL / BREAK) * (BRK - BREAK) / (1 - CRAWL - RHO);
    const reach = (t) => {
      if (t <= 0) return 0;
      if (t >= ARRIVE) return 1;
      if (t < BREAK) return CRAWL * t / BREAK;
      if (t < BRK) { const k = (t - BREAK) / (BRK - BREAK); return CRAWL + (1 - CRAWL - RHO) * (KA * k + (1 - KA) * k * k * k); }
      return 1 - RHO * Math.pow(1 - (t - BRK) / (ARRIVE - BRK), 3);
    };
    const FROM = { x: 0.18, y: -0.2, z: -0.98, s: 0.62 }, AT = { x: 0.05, y: 0.03, z: 0.12, s: 1 };
    const STAT = { x: 0.12, y: -0.16, z: -0.62, s: 0.55 };
    const Q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, -0.3, 0.1));
    const QS = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, -0.25, 0.15));
    const qAim = new THREE.Quaternion(), q = new THREE.Quaternion(), qw = new THREE.Quaternion(), qr = new THREE.Quaternion(), ew = new THREE.Euler();
    const Zf = new THREE.Vector3(0, 0, 1), hp = new THREE.Vector3(), axis = new THREE.Vector3();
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
        const lx = lerp(FROM.x, AT.x, Math.pow(u, 0.8)) - 0.07 * side + on * 0.022 * wave(ct, 2.7, 0.1);
        const ly = lerp(FROM.y, AT.y, Math.pow(u, 1.4)) + on * 0.016 * wave(ct, 1.9, 0.6);
        const lz = lerp(FROM.z, AT.z, u) + 0.05 * lurch - 0.04 * gulpHead + on * 0.02 * wave(ct, 2.3, 0.35);
        hp.set(lerp(lx, STAT.x, away), lerp(ly, STAT.y, away), lerp(lz, STAT.z, away));
        const sc = lerp(lerp(FROM.s, AT.s, Math.pow(u, 1.6)), STAT.s, away);
        // the mouth turns on the viewer in two quick turns and a last cut, and slowly wheels about its own axis
        camLocal.copy(camWorld); root.worldToLocal(camLocal);
        qAim.setFromUnitVectors(Zf, g.copy(camLocal).sub(hp).normalize());
        const aim = (0.5 * sm((ct - AIM[0]) / 0.22) + 0.35 * sm((ct - AIM[1]) / 0.2) + 0.15 * M.snap(ct, AIM[2], 0.06)) * (1 - away);
        q.copy(Q0).slerp(qAim, aim).slerp(QS, away);
        q.multiply(qr.setFromAxisAngle(Zf, (0.35 * u + 0.08 * on * wave(ct, 3.1, 0.2)) * live));
        if (W) q.premultiply(qw.setFromEuler(ew.set(-0.5 * W.pitch, 0.6 * W.yaw, 0)));
        // the head is kept off the walls as a whole, by its rim
        kit.keepOut(hp, 0.23 * sc, 0);
        head.quaternion.copy(q); head.scale.setScalar(sc);

        // ---- the petals: parted early, then each peels, tip first, and keeps its own job once open
        pressPetals = s.phase === 'present' && !woke && fs === 0 ? 0.6 : 0;
        const wk = W ? 0.35 * W.wake : 0;
        for (let p = 0; p < NP; p++) {
          const e = pet[p];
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
          e.a = lerp(a, STILL[0], shut) + wk * 0.08;
          e.b = lerp(b, STILL[1], shut) + wk;
          e.cup = lerp(lerp(0.55, 0.22, baseO) + dc * alive, 0.55, shut);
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
        glow.scale.setScalar(lerp(0.6, 0.8 + 0.25 * open + 0.4 * gulp, live));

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
          if (crossedC(AIM[0]) || crossedC(AIM[1]) || crossedC(AIM[2])) cue('snap', { p: hp, strength: 0.45, bulk: 0.6 });
          if (crossedC(GULP)) cue('wet', { p: hp, strength: 0.5, bulk: 0.4 });
          if (crossedC(GULP + 0.07)) cue('thud', { p: hp, strength: 0.6, bulk: 0.6 });
          if (crossedC(LURCH)) cue('thud', { p: hp, strength: 0.5, bulk: 0.8 });
          if (ring0 !== lastRing && ct > 1.4) cue('tick', { p: hp, strength: 0.22, bulk: 0.1 });
          if (prevT >= 0 && prevT < 2.2 && t >= 2.2) cue('creak', { p: hp, strength: 0.3, bulk: 0.4 });
        }
        lastRing = ring0;
        if (!staticPose && !woke) prevT = t;
        if (!woke) probe = { ct, z: +hp.z.toFixed(3), sc: +sc.toFixed(2), aim: +aim.toFixed(2), gulp: +gulp.toFixed(2), live, fs, pushed: +Math.sqrt(pushedMax).toFixed(3) };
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
