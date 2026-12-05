/* Day 4: the fold. A small blue box waits at the back of the corridor with its lid ajar and an eye
 * looking out through the gap. It creeps forward, then comes the rest of the way at once and stops
 * dead in the opening (jo-ha-kyu). The lid snaps back in held cuts, and then it keeps opening: face
 * after face unfolds out of it on held frames, the heavy faces late and slow, the small ones quick,
 * far more than a box could hold. Most inner faces it shows have an eye on them, slitted, opening in
 * cuts. The sheet is jerked at moments of its own and turns to new angles in single cuts. Then it
 * stops dead, every eye on the sheet turns to the viewer at once, and it folds itself back up the
 * wrong way, edges first: an inside-out box with its eyes on the outside and fins it cannot close.
 * As it settles, in held steps, the fins fold flat, the walls swing back the right way round and
 * the box withdraws. Motion: docs/MOTION.md.
 * Static form: the little box again, deep in the corridor, lid ajar, the eye looking out of the gap.
 * Woken by the pointer: the box turns a little after it and the lid lifts a crack; the eye holds
 * its stare, then turns to the pointer in one cut. */

export default {
  name: 'The fold',
  presentFor: 4.6,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, motion: M } = kit;
    const r = kit.rng(404);
    const root = new THREE.Group();

    const A = 0.25;           // panel side
    const TH = 0.016;         // panel thickness
    const HALF = Math.PI / 2;

    // ---- The net: a tree of hinged panels. Panel space: x across, y from the hinge (0) to the far
    // edge (A), z from the outer face (0) to the inner face (TH). Children hinge on the parent's inner
    // face and fold towards it as the angle rises; a negative angle folds them the wrong way.
    const EDGES = {
      far: [0, A, 0], near: [0, 0, Math.PI], left: [-A / 2, A / 2, Math.PI / 2], right: [A / 2, A / 2, -Math.PI / 2],
    };
    const nodes = [];
    function add(parent, edge, closed, kind) {
      const n = { parent, edge: EDGES[edge], closed, kind, depth: parent ? parent.depth + 1 : 0, m: new THREE.Matrix4(), kids: [], a: closed };
      if (parent) parent.kids.push(n);
      nodes.push(n);
      return n;
    }
    const base = add(null, null, 0, 'base');
    const top = add(base, 'far', HALF, 'wall'), bottom = add(base, 'near', HALF, 'wall');
    const left = add(base, 'left', HALF, 'wall'), right = add(base, 'right', HALF, 'wall');
    const lid = add(top, 'far', HALF, 'lid');
    // more inside than out: panels folded flat against the inside of the box, each with its own
    const F = Math.PI - 0.035;
    for (const [s, e] of [[top, 'left'], [bottom, 'right'], [left, 'left'], [right, 'right']]) {
      const x = add(s, e, F, 'extra'); add(x, 'far', F, 'extra');
    }
    for (const s of [bottom, left, right]) { const x = add(s, 'far', F, 'extra'); add(x, r() < 0.5 ? 'left' : 'right', F, 'extra'); }
    { const x = add(lid, 'far', F, 'extra'); add(x, 'left', F, 'extra'); add(x, 'right', F, 'extra'); }

    // breadth-first, so it opens from the box outwards; weight is how much hangs off a face
    const order = []; { const q = [base]; while (q.length) { const n = q.shift(); order.push(n); q.push(...n.kids); } }
    const weigh = (n) => 1 + n.kids.reduce((a, k) => a + weigh(k), 0);
    const maxDepth = Math.max(...nodes.map((n) => n.depth));

    // Each face's plan. The unfold: a creep on held frames part of the way, then the rest in a cut,
    // later and slower the more hangs off it. The wrong fold: the walls and lid go the other way round
    // (an inside-out box), the extras stand out as fins.
    const UNFOLD = 1.9, REFOLD = 3.45;
    order.forEach((n, i) => {
      n.o = i;
      n.w = weigh(n);
      n.seed = 41 + i * 13;
      n.t0 = n === lid ? 0.62 : UNFOLD + (n.depth - 1) * 0.24 + r.range(0, 0.14) + (n.kind === 'wall' ? 0.06 * i : 0);
      n.dur = 0.32 + 0.07 * n.w;
      n.open = n === lid ? -0.15 : n.kind === 'wall' ? r.range(0.16, 0.3) : r.range(0.05, 0.5) * (r() < 0.3 ? -1 : 1);
      n.wrong = n.kind === 'wall' || n.kind === 'lid' ? -HALF : n.depth === 2 ? r.pick([0, 0.35, -0.3]) : r.pick([0.5, -0.45, 0.2, HALF]);
      // the wrong fold comes edges first: the deepest faces snap round before the faces they hang on
      n.w0 = REFOLD + (maxDepth - n.depth) * 0.1 + r.range(0, 0.05);
      n.wdur = 0.06 + 0.025 * n.w;
      n.stat = n === lid ? HALF - 0.42 : n.closed;
      n.amp = 0.22 / Math.sqrt(n.w);        // how far a jerk moves it: the heavy faces barely
    });

    // ---- Geometry: a blue outer slab with a grid print, a bone inner slab, amber hinge pins.
    const slab = (z0, z1) => { const g = new THREE.BoxGeometry(A * 0.97, A * 0.97, z1 - z0); g.translate(0, A / 2, (z0 + z1) / 2); return g; };
    const outer = kit.instanced(slab(0, TH * 0.68), kit.mat(PALETTE.blue, { rough: 0.7, print: 'grid', printScale: 5 }), nodes.length);
    const inner = kit.instanced(slab(TH * 0.68, TH), kit.mat(PALETTE.bone, { rough: 0.8, print: 'dots', printScale: 9 }), nodes.length);
    const pinGeo = new THREE.CylinderGeometry(TH * 0.42, TH * 0.42, A * 0.34, 10); pinGeo.rotateZ(HALF);
    const pins = kit.instanced(pinGeo, kit.mat(PALETTE.amber, { rough: 0.5, emissive: 0.3 }), nodes.length - 1);
    for (const x of [outer, inner, pins]) { x.frustumCulled = false; root.add(x); }

    // ---- Eyes on the inner faces: the base's large one, and one on most of the extras. Each is a
    // flat dome on the face that opens as a slit (scaled across its height in cuts), a dull amber iris
    // and a goat's slit that turn inside it. No highlights, no lids, no blinking.
    const EYES = [base, ...order.filter((n) => n.kind === 'extra' && M.hash(n.o, 7) < 0.8)];
    for (const [i, n] of EYES.entries()) {
      n.eye = i; n.R = n === base ? 0.068 : r.range(0.04, 0.05);
      n.eyeAt = [n === base ? 0 : r.range(-0.03, 0.03), A / 2 + (n === base ? 0 : r.range(-0.03, 0.03))];
    }
    const NE = EYES.length;
    const dome = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, HALF); dome.rotateX(HALF);
    const capGeo = (k, z, sx = 1, sy = 1) => {
      const g = new THREE.SphereGeometry(1, 20, 5, 0, Math.PI * 2, 0, k); g.rotateX(HALF);
      const p = g.attributes.position, w = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { w.fromBufferAttribute(p, i); w.x *= sx; w.y *= sy; w.setLength(1 + z); p.setXYZ(i, w.x, w.y, w.z); }
      g.computeVertexNormals();
      return g;
    };
    const sclera = kit.instanced(dome, kit.mat(kit.blend(PALETTE.slate, PALETTE.bone, 0.35), { rough: 0.75 }), NE);
    const iris = kit.instanced(capGeo(0.5, 0.004), kit.mat(PALETTE.amber, { rough: 0.65, emissive: 0.4 }), NE);
    const pupil = kit.instanced(capGeo(0.3, 0.009, 1.5, 0.22), kit.mat(PALETTE.ink, { rough: 0.6 }), NE);
    for (const x of [sclera, iris, pupil]) { x.frustumCulled = false; root.add(x); }

    // Where the camera is, in root space, caught as the eyes are drawn (never in the static pose).
    const camWorld = new THREE.Vector3(0, 0, 10), camLocal = new THREE.Vector3();
    sclera.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) camera.getWorldPosition(camWorld); };

    // ---- The body's path: the one smooth clock, frozen once before the wrong fold.
    const clock = M.freeze([[3.05, 0.35, 0]]);
    const pz = M.track([[0, -0.82], [0.4, -0.82, 'cut'], [1.85, 0.4, 'jhk']]);
    const px = M.track([[0, 0.12], [1.85, 0.03], [REFOLD, 0.03], [REFOLD + 0.12, 0.1, 'snap']]);
    const py = M.track([[0, -0.14], [1.85, 0.02], [REFOLD, 0.02], [REFOLD + 0.12, -0.03, 'snap']]);
    const rx = M.track([[0, -0.3], [1.85, -0.12], [2.35, -0.12], [2.42, 0.14, 'snap'], [REFOLD, 0.14], [REFOLD + 0.15, -0.32, 'snap']]);
    const ry = M.track([[0, 0.38], [1.85, 0.14], [2.75, 0.14], [2.82, -0.26, 'snap'], [REFOLD, -0.26], [REFOLD + 0.15, 0.5, 'snap']]);
    const rz = M.track([[0, 0.1], [1.85, 0.02], [REFOLD, 0.02], [REFOLD + 0.15, 0.24, 'snap']]);
    const STAT = { x: 0.12, y: -0.14, z: -0.82, rx: -0.3, ry: 0.38, rz: 0.1 };
    const LOCK = 3.4;          // every eye turns on the viewer, the moment the freeze ends
    const GAP_PITCH = 0.58;    // the static eye looks up out of the gap under the lid

    const Mb = new THREE.Matrix4(), R = new THREE.Matrix4(), T = new THREE.Matrix4(), P = new THREE.Matrix4();
    const q = new THREE.Quaternion(), qs = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), w = new THREE.Vector3();
    const body = new THREE.Vector3(), shift = new THREE.Vector3(), lo = new THREE.Vector3(), hi = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1), ZM = new THREE.Matrix4().makeScale(0, 0, 0);

    function hinge(out, parentM, edge, angle) {
      // parent * T(hinge on the inner face) * Rz(edge) * Rx(angle) * T(0, 0, -TH)
      out.copy(parentM);
      out.multiply(T.makeTranslation(edge[0], edge[1], TH));
      out.multiply(R.makeRotationZ(edge[2]));
      out.multiply(R.makeRotationX(angle));
      out.multiply(T.makeTranslation(0, 0, -TH));
      return out;
    }
    function poseNet() {
      Mb.compose(w.copy(body).add(shift), q, one);
      base.m.copy(Mb).multiply(T.makeTranslation(0, -A / 2, -A / 2));
      for (const n of order) if (n !== base) hinge(n.m, n.parent.m, n.edge, n.a);
    }
    // Where each face can touch: corners, edge middles and centre, at mid-thickness.
    const SAMPLES = [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1], [0, 0.5], [0, 0], [0, 1], [-0.5, 0.5], [0.5, 0.5]];
    const RS = TH / 2 + 0.012, W2 = kit.cavity.w / 2, H2 = kit.cavity.h / 2;
    let eyesOpen = false;
    /** Moves the whole solid, rigidly, off the walls, the lip and the boards: every sample is kept out,
     * and the largest push each way along each axis moves the body. Returns how hard it pressed. */
    function solve(press) {
      shift.set(0, 0, 0);
      let pressed = 0;
      const front = body.z > 0;
      for (let it = 0; it < 4; it++) {
        poseNet();
        lo.set(0, 0, 0); hi.set(0, 0, 0);
        for (const n of nodes) {
          for (const [sx, sy] of SAMPLES) {
            v.set(sx * A, sy * A, TH / 2).applyMatrix4(n.m); w.copy(v);
            // out in front of the door, a face swinging back past the face of the calendar is stopped
            // on it, not drawn into the opening
            if (front && v.z < RS && (Math.abs(v.x) > W2 - RS || Math.abs(v.y) > H2 - RS)) v.z = RS;
            kit.keepOut(v, RS, it === 0 ? press : 0);
            v.sub(w); lo.min(v); hi.max(v);
          }
          if (n === base || (eyesOpen && n.eye !== undefined)) {
            v.set(n.eyeAt[0], n.eyeAt[1], TH + n.R * 0.5).applyMatrix4(n.m); w.copy(v);
            kit.keepOut(v, n.R * 0.7, 0); v.sub(w); lo.min(v); hi.max(v);
          }
        }
        v.copy(lo).add(hi);
        if (it === 0) pressed = Math.max(-lo.x, hi.x, -lo.z, hi.z);
        if (v.lengthSq() < 1e-10) break;
        shift.add(v);
      }
      poseNet();
      return pressed;
    }

    // Waking (look): set while the static form is re-posed with the pointer's pull added.
    let woke = null;
    const eyeAim = kit.follow({ hold: 0.55, cut: 0.8, rate: 0.9 });
    const g = new THREE.Vector3(), eyeP = new THREE.Vector3();
    const Zf = new THREE.Vector3(0, 0, 1), inv = new THREE.Matrix3();

    // Sound: a cue the frame a pose changes, never in a static or replayed static pose.
    let prevT = -1;
    const crossed = (x, at) => prevT >= 0 && prevT < at && x >= at;
    const yanked = new Float32Array(nodes.length);
    // one cue of a kind a frame, and ticks no closer than a tenth of a second: hold more than you cue
    let now = 0, lastName = '', lastAt = -1, lastTick = -1;
    function say(name, o) {
      if (name === lastName && now === lastAt) return;
      if (name === 'tick') { if (now - lastTick < 0.1 && now >= lastTick) return; lastTick = now; }
      lastName = name; lastAt = now;
      kit.cue(name, o);
    }

    let probe = {};
    root.userData.probe = () => probe;
    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const live = 1 - M.steps(s.settle, 14);
        const t = staticPose ? 0 : s.t, ct = clock(t), ft = M.frames(ct, 8);
        const cue = !staticPose && !woke && s.settle < 1 ? say : null;
        now = t;
        if (t < prevT) prevT = -1;
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const crossedC = (at) => pct >= 0 && pct < at && ct >= at;

        // the settle comes in three overlapping parts: the fins fold flat, the walls swing back the
        // right way round, the box withdraws
        const k = 1 - live;
        const finIn = clamp01(k / 0.35), wallsIn = clamp01((k - 0.3) / 0.4), away = clamp01((k - 0.5) / 0.5);

        // the body: crawls out, comes the rest of the way at once, stops dead; turns in single cuts
        body.set(lerp(px(ct), STAT.x, away), lerp(py(ct), STAT.y, away), lerp(pz(ct), STAT.z, away));
        e.set(lerp(rx(ct), STAT.rx, away), lerp(ry(ct), STAT.ry, away), lerp(rz(ct), STAT.rz, away));
        q.setFromEuler(e);
        if (woke) {
          // a small turn after the pointer, held still otherwise
          e.set(STAT.rx - 0.12 * woke.pitch, STAT.ry + 0.18 * woke.yaw, STAT.rz); qs.setFromEuler(e); q.slerp(qs, woke.wake);
          body.z += 0.02 * woke.wake;
        }

        // the faces
        for (const n of order) {
          if (n === base) continue;
          let a;
          if (n === lid) {
            // ajar; at 0.62 it snaps back in three cuts, and again at 1.05, the rest of the way
            const o = 0.5 * M.snap(ct, n.t0, 0.12) + 0.5 * M.snap(ct, n.t0 + 0.43, 0.1);
            a = lerp(n.stat, n.open, o);
            a = lerp(a, n.wrong, M.snap(ct, n.w0, n.wdur, 2));
            a = lerp(n.stat, a, 1 - wallsIn);
            if (woke) a -= 0.22 * woke.wake;
          } else {
            const u = (ft - n.t0) / n.dur;
            const o = 0.55 * M.ease.creep(u / 0.7) + 0.45 * M.snap(ct, n.t0 + n.dur * 0.75, 0.06 + 0.012 * n.w, n.w > 3 ? 3 : 2);
            const yk = ct < REFOLD ? n.amp * M.yank(ct, n.seed, { every: 0.8, chance: 0.55, hold: 0.22, back: 0.5, from: n.t0 + n.dur + 0.1 }) : 0;
            a = lerp(n.closed, n.open, o) + yk;
            a = lerp(a, n.wrong, M.snap(ct, n.w0, n.wdur, 2));
            if (cue && Math.abs(yk) - Math.abs(yanked[n.o]) > 0.05) cue('tick', { p: v.setFromMatrixPosition(n.m), strength: 0.2 + 0.05 * n.w, bulk: 0.1 });
            yanked[n.o] = yk;
            a = lerp(n.stat, a, 1 - (n.kind === 'wall' ? wallsIn : finIn));
          }
          n.a = a;
        }
        eyesOpen = ct > UNFOLD + 0.2 && finIn < 1;
        const pressed = solve(staticPose || woke ? 0 : 0.7 * live);

        // sound for the big moments: the lid, the dead stop, each face giving, the turns, the wrong fold
        if (cue) {
          v.setFromMatrixPosition(base.m);
          if (crossed(t, 0.3)) cue('tick', { p: v, strength: 0.3, bulk: 0.05 });
          if (crossedC(lid.t0) || crossedC(lid.t0 + 0.43)) cue('wet', { p: v, strength: 0.35, bulk: 0.2 });
          if (crossedC(1.85)) cue('thud', { p: v, strength: 0.8, bulk: 0.9 });
          if (crossedC(2.35) || crossedC(2.75)) cue('snap', { p: v, strength: 0.45, bulk: 0.7 });
          if (crossedC(LOCK)) cue('snap', { p: v, strength: 0.6, bulk: 0.3 });
          for (const n of order) {
            if (n === base || n === lid) continue;
            const at = n.t0 + n.dur * 0.75;
            if (n.w > 2 && crossedC(at)) cue('thud', { p: v.setFromMatrixPosition(n.m), strength: 0.25 + 0.05 * n.w, bulk: Math.min(1, 0.15 * n.w) });
            else if (n.w <= 2 && M.hash(n.o, 3) < 0.3 && crossedC(at)) cue('tick', { p: v.setFromMatrixPosition(n.m), strength: 0.25, bulk: 0.1 });
            if (n.kind !== 'extra' && crossedC(n.w0)) cue('snap', { p: v.setFromMatrixPosition(n.m), strength: 0.5, bulk: Math.min(1, 0.2 * n.w) });
          }
          if (pressed > 0.004 && crossed(t, Math.ceil(prevT * 3) / 3)) cue('creak', { p: v.setFromMatrixPosition(base.m), strength: 0.3, bulk: 0.8 });
        }

        // the panels and pins
        for (const n of nodes) { outer.setMatrixAt(n.o, n.m); inner.setMatrixAt(n.o, n.m); }
        let pi = 0;
        for (const n of order) {
          if (n === base) continue;
          P.copy(n.parent.m).multiply(T.makeTranslation(n.edge[0], n.edge[1], TH)).multiply(R.makeRotationZ(n.edge[2]));
          pins.setMatrixAt(pi++, P);
        }

        // the eyes
        camLocal.copy(camWorld); root.worldToLocal(camLocal);
        const lock = M.snap(ct, LOCK, 0.08);
        for (const n of EYES) {
          let open;
          if (n === base) open = lerp(0.55, 1, live);
          // an eye opens in three cuts once its face has turned out, and shuts as the fins fold in
          else open = eyesOpen && n.closed - n.a > 0.9 ? M.steps((ft - n.t0 - n.dur * 0.6) / 0.25, 3) * (1 - M.steps(finIn * 2, 2)) : 0;
          if (open < 1e-3) { sclera.setMatrixAt(n.eye, ZM); iris.setMatrixAt(n.eye, ZM); pupil.setMatrixAt(n.eye, ZM); continue; }
          // gaze in the face's own frame (its inner normal is +z)
          eyeP.set(n.eyeAt[0], n.eyeAt[1], TH).applyMatrix4(n.m);
          inv.setFromMatrix4(n.m).invert();
          if (n === base && woke) {
            g.set(Math.sin(woke.yaw), Math.sin(GAP_PITCH + woke.pitch), Math.cos(woke.yaw)).normalize();
          } else {
            g.copy(camLocal).sub(eyeP).applyMatrix3(inv).normalize();
            if (n === base) {
              // on to the viewer in one cut, early; back to the gap as it settles
              const look = M.snap(t, 0.3, 0.06, 2) * live;
              v.set(0, Math.sin(GAP_PITCH), Math.cos(GAP_PITCH)); g.lerp(v, 1 - look).normalize();
            } else {
              // glancing about until the lock, then every one on the viewer
              const free = 1 - lock;
              g.x += free * 0.7 * M.glance(ct, n.seed, { every: 0.7 }); g.y += free * 0.5 * M.glance(ct, n.seed + 3, { every: 0.7 });
              g.normalize();
            }
          }
          if (g.z < 0.5) { g.z = 0.5; g.normalize(); }
          qs.setFromUnitVectors(Zf, g);
          // the dome stays on the face, opened as a slit; the iris and pupil turn inside it
          P.copy(n.m).multiply(T.makeTranslation(n.eyeAt[0], n.eyeAt[1], TH)).multiply(R.makeScale(n.R, n.R * open, n.R * 0.8));
          sclera.setMatrixAt(n.eye, P);
          P.multiply(R.makeRotationFromQuaternion(qs));
          iris.setMatrixAt(n.eye, P); pupil.setMatrixAt(n.eye, P);
        }
        for (const x of [outer, inner, pins, sclera, iris, pupil]) x.instanceMatrix.needsUpdate = true;
        if (!staticPose && !woke) prevT = t;
        if (!woke) probe = { ct, z: +body.z.toFixed(3), shift: shift.toArray().map((x) => +x.toFixed(3)), lid: +lid.a.toFixed(2), top: +top.a.toFixed(2), live, pressed: +pressed.toFixed(3) };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        v.setFromMatrixPosition(base.m);
        g.copy(s.pointer).sub(v).normalize();
        const a = eyeAim.update(Math.max(-0.6, Math.min(0.6, Math.atan2(g.x, g.z))), Math.max(-0.4, Math.min(0.4, Math.asin(Math.max(-1, Math.min(1, g.y))))), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
