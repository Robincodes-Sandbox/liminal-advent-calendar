/* Day 1: a knot of tentacles round an eye. The eye cracks open first, already looking at you. Then the
 * tentacles creep out at an even, dead speed; each tip finds the lip of the opening, stops on it, and
 * flops over it in a few frames. The two by the hinge drag along the folded door, which gives. Everything
 * stops for a beat; then, in a few frames, every tentacle is somewhere else and the eye is looking past
 * you. Their sway runs from the tip back to the root, as if something outside is moving them, and now and
 * then one is pulled sideways by nothing. Then one hinge-side tentacle gathers itself and shoves the door
 * in (jo-ha-kyu), and they all draw back in the way they came. Motion: docs/MOTION.md.
 * Static form: seven short coiled stubs round an eye that stays half open.
 * Woken by the pointer: the eye turns to it and opens a little further, and the stubs lean after it. */

const COUNT = 7;
const POINTS = 14;       // control points per tentacle
const SUCKERS = 9;       // per tentacle

// The creature's own clock: running, then one dead stop, then a jump of 1 s of motion in three frames.
const HOLD_AT = 2.15, HOLD_FOR = 0.4, JUMP = 1.0;
const LAG = 0.08;        // how late a tentacle's root is behind its tip, in seconds (motion.mass)
const REACH = 2.0;       // seconds of clock to crawl from the root to full length, at an even speed
const SHOVE_AT = 3.35;   // the hinge-side tentacle's one big move

export default {
  name: 'The knot',
  presentFor: 4.8,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity, motion: M } = kit;
    const motionTime = M.freeze([[HOLD_AT, HOLD_FOR, JUMP]]);
    // the eye's lids: a crack at once, held, then open in held frames; half shut as it withdraws
    const lidOpen = M.track([[0.05, 0.15], [0.13, 0.42, 'snap'], [0.75, 0.42], [1.35, 0.9, 'step6']]);
    // the shove: gathers slowly against the boards, breaks, ends at once; holds; lets go in a snap
    const shove = M.track([[SHOVE_AT, 0], [SHOVE_AT + 0.9, 1, 'jhk'], [SHOVE_AT + 1.15, 1], [SHOVE_AT + 1.22, 0.35, 'snap']]);
    const r = kit.rng(101);
    const root = new THREE.Group();

    const backZ = -cavity.d * 0.82;
    const body = kit.mat(kit.blend(PALETTE.purple, PALETTE.slate, 0.25), { rough: 0.55, print: 'dots', printScale: 26 });
    const underside = kit.mat(kit.tint(PALETTE.purple, 0.35), { rough: 0.6 });
    const sucker = kit.mat(PALETTE.bone, { rough: 0.7 });

    // The eye: a bone ball, a thin amber ring, and a long horizontal slit for a pupil. It does not blink.
    const eye = new THREE.Group();
    eye.position.set(0, 0, backZ + 0.08);
    const sclera = kit.mesh(new THREE.SphereGeometry(0.14, 40, 28), kit.mat(PALETTE.bone, { rough: 0.3 }));
    const iris = kit.mesh(new THREE.RingGeometry(0.05, 0.078, 48), kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.35 }));
    iris.position.z = 0.1395;
    const irisDisc = kit.mesh(new THREE.CircleGeometry(0.05, 40), kit.mat(kit.shade(PALETTE.amber, 0.35), { rough: 0.5 }));
    irisDisc.position.z = 0.1392;
    const pupil = kit.mesh(new THREE.CircleGeometry(0.05, 32), kit.mat(PALETTE.ink, { rough: 0.25 }));
    pupil.scale.set(1.15, 0.16, 1);
    pupil.position.z = 0.1398;
    const look = new THREE.Group();
    look.add(sclera, irisDisc, iris, pupil);
    const lidMat = kit.mat(kit.shade(PALETTE.purple, 0.2), { rough: 0.6, side: 'double' });
    const lidGeo = new THREE.SphereGeometry(0.152, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const lidTop = kit.mesh(lidGeo, lidMat), lidBot = kit.mesh(lidGeo, lidMat);
    lidBot.rotation.x = Math.PI;
    eye.add(look, lidTop, lidBot);
    root.add(eye);

    // Tentacles: rooted on a ring round the eye, leaving the opening on every side but the hinge
    // side, where the open door stands.
    const arms = [];
    for (let i = 0; i < COUNT; i++) {
      const a = -2.2 + (i / (COUNT - 1)) * 4.4 + r.range(-0.12, 0.12);
      const thick = r.range(0.042, 0.056);
      const radius = (s) => thick * Math.pow(1 - s, 1.1) + 0.004;
      const m = kit.tube(i % 3 === 0 ? underside : body, { segments: 64, radial: 12, radius });
      const suckers = kit.instanced(new THREE.CylinderGeometry(1, 0.8, 0.5, 12), sucker, SUCKERS);
      root.add(m, suckers);
      const c = Math.cos(a), sn = Math.sin(a);
      // where it crosses the lip of the opening
      const toRim = Math.min((cavity.w / 2 - 0.07) / Math.max(1e-3, Math.abs(c)), (cavity.h / 2 - 0.07) / Math.max(1e-3, Math.abs(sn)));
      arms.push({
        m, suckers, a, c, sn, radius, thick,
        base: new THREE.Vector3(c * 0.2, sn * 0.2, backZ + 0.04),
        rim: new THREE.Vector3(c * toRim, sn * toRim, 0.02),
        out: r.range(0.75, 1.0),          // how far it crawls over the face
        stub: r.range(0.42, 0.55),
        speed: r.range(0.55, 0.85),
        phase: r.range(0, 6.28),
        delay: 0.05 + (r.range(0.35, 1.1) - 0.35) * 0.6,
        lift: r.range(0.18, 0.3),
        curl: r.sign() * r.range(0.5, 0.7),
        // the two by the hinge run their inside length along the folded boards
        hinge: c < -0.4,
        seed: 17 + i * 13,
        // the outer length on its own pose grid (twos or threes, shifted), so no two step together;
        // the root on smooth time (motion.mass)
        n: i % 2 === 0 ? 2 : 3,
        ph: Math.floor(M.hash(i, 41) * 3),
        ph2: Math.floor(M.hash(i, 43) * 2),
        pts: Array.from({ length: POINTS }, () => new THREE.Vector3()),
        coil: Array.from({ length: POINTS }, () => new THREE.Vector3()),
        last: Array.from({ length: POINTS }, () => new THREE.Vector3()),   // last frame's pose, for sound
      });
    }

    const dir = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0), out = new THREE.Vector3(), at = new THREE.Vector3();

    // The static pose: a short coiled stub inside the cavity.
    function coilPose(arm) {
      const step = arm.stub / (POINTS - 1);
      let yaw = arm.c * 0.4, pitch = arm.sn * 0.4;
      arm.coil[0].copy(arm.base);
      for (let k = 1; k < POINTS; k++) {
        const f = k / (POINTS - 1), coil = arm.curl * 0.75 * (0.3 + f);
        yaw += coil * Math.sin(arm.a + 1.2);
        pitch += coil * Math.cos(arm.a + 1.2);
        dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
        arm.coil[k].copy(arm.coil[k - 1]).addScaledVector(dir, step);
        if (arm.coil[k].z > -0.06) arm.coil[k].z = -0.06;
      }
    }

    // The live pose: from the root, forward to the lip, over it, and out across the face,
    // swaying in the plane of the face, the tip lifting off it to feel the air. The sway travels from
    // the tip back to the root (the reverse of drag) and the tip is yanked sideways now and then.
    const inLen = (arm) => arm.base.distanceTo(arm.rim);
    // A hinge-side tentacle's inside length is drawn sideways onto the folded boards' open face (kit.fold.x1),
    // lying against it; `turn` swings its outside length towards the hinge.
    function livePoint(arm, sAlong, mt, v, hug = 0, jerk = 0, turn = 0) {
      const L1 = inLen(arm);
      if (sAlong <= L1) {
        const u = sAlong / L1;
        v.lerpVectors(arm.base, arm.rim, u);
        if (hug > 0 && kit.fold) {
          const onBoards = kit.fold.x1 + arm.thick + 0.022;
          v.x = lerp(v.x, onBoards, Math.min(1, hug) * Math.sin(Math.PI * Math.min(1, u * 1.15)));
        }
        return v;
      }
      const o = sAlong - L1, f = o / arm.out;
      const sway = Math.sin(mt * arm.speed + o * 3.2 + arm.phase) * 0.16 * f + jerk * f * f;
      const ca = turn ? Math.cos(arm.a - turn) : arm.c, sa = turn ? Math.sin(arm.a - turn) : arm.sn;
      const x = arm.rim.x + ca * o - sa * sway;
      const y = arm.rim.y + sa * o + ca * sway;
      const lift = arm.lift * smooth(0.55, 1, f) * (0.6 + 0.4 * Math.sin(mt * arm.speed * 0.7 + arm.phase));
      return v.set(x, y, arm.thick + 0.012 + lift);
    }

    // Length crawled: an even speed (no ease), stopped at the lip for a beat, then over it in a snap.
    function reachOf(arm, mt) {
      const L = inLen(arm) + arm.out, free = L * M.ease.creep((mt - arm.delay) / REACH);
      return M.caught(free, inLen(arm) + 0.03, (L / REACH) * 0.1);
    }
    // An arm's gross state at one moment: how far it has crawled, how hard it hugs or shoves the boards,
    // its turn and its yank. `back` draws it in along its own path (over the lip, then down its line to
    // the root); only once it is all inside does it curl into its stub, `live` going from 1 to 0.
    function stateAt(arm, t, mt, back, live) {
      const L = inLen(arm) + arm.out;
      const total = lerp(L * 0.08, Math.max(L * 0.08, reachOf(arm, mt)), 1 - back);
      const shoving = arm.hinge && arm.sn < 0 ? shove(t) * (1 - back) : 0;
      const hug = arm.hinge && live > 0 ? clamp01((total - inLen(arm) * 0.6) / 0.25) * (1 - back) : 0;
      const turn = live > 0 ? -0.5 * shoving : 0;
      const jerk = live > 0 ? M.yank(t, arm.seed, { every: 1.3, chance: 0.55, from: HOLD_AT + HOLD_FOR + 0.2 }) * 0.13 : 0;
      return { total, shoving, hug, turn, jerk };
    }
    const pA = new THREE.Vector3(), pB = new THREE.Vector3();
    // Each point is timed by its thickness (motion.mass): the thick root on smooth time and late, the
    // outer length on the arm's pose grid, the tip leading and twitching in small quick steps. The body
    // heaves under it all on smooth time; the outer length boils a little from pose to pose.
    function poseArm(arm, t, mt, back, live) {
      const nx = -arm.sn, ny = arm.c;
      // two heaves at different periods, so the body never comes to rest at a turning point
      const tw = M.glance(M.onGrid(mt, 2, arm.ph2), arm.seed + 5, { every: 0.2, jitter: 0.8, hit: 1 / 60 });
      const twz = M.glance(M.onGrid(mt, 2, arm.ph2), arm.seed + 7, { every: 0.27, jitter: 0.8, hit: 1 / 60 });
      for (let k = 0; k < POINTS; k++) {
        const u = k / (POINTS - 1), w = Math.pow(1 - u, 1.1), ms = M.mass(w, { lag: LAG, from: 0.35, to: 0.7 });
        // late time for this point: the thick end stops after the tip and jumps after it (motionTime holds
        // and jumps on the point's own clock, so the dead stop starts and ends at the tip first)
        const ts = t - ms.lag, mts = live < 1 ? mt - ms.lag : motionTime(ts);
        // the body's own heave and seldom corrections run on its own late time, like everything else at this point
        const hv = M.heave(mts, arm.seed, 2.2) - 0.5, hv2 = M.heave(mts, arm.seed + 11, 3.1) - 0.5;
        const corr = M.glance(mts, arm.seed + 3, { every: 0.8, jitter: 0.6, hit: 2 / 60 });
        // on twos while it crawls out, its own grid (twos or threes) from the jump on
        const n = ts < JUMPED ? 2 : arm.n;
        const tq = M.onGrid(ts, n, arm.ph), mtq = M.onGrid(mts, n, arm.ph);
        const Ss = stateAt(arm, ts, mts, back, live), Sq = stateAt(arm, tq, mtq, back, live);
        livePoint(arm, u * Ss.total, mts, pA, Ss.hug, Ss.jerk, Ss.turn);
        livePoint(arm, u * Sq.total, mtq, pB, Sq.hug, Sq.jerk, Sq.turn);
        at.lerpVectors(pB, pA, ms.smooth);
        // the body's weight: a slow heave at the root, and now and then a small stepped correction
        const cw = 0.006 * w * (1 - ms.smooth) * corr;   // the stepped length's seldom corrections
        at.x += arm.c * 0.02 * w * w * hv + nx * (0.012 * w * w * hv2 + cw);
        at.y += arm.sn * 0.02 * w * w * hv + ny * (0.012 * w * w * hv2 + cw);
        at.z += 0.012 * w * w * hv2;
        // the bulk answers the tip, late and smaller: the tip's sideways swing and yank, felt at this point's time
        const tipSway = Math.sin(mts * arm.speed + arm.out * 3.2 + arm.phase) * 0.16 + Ss.jerk;
        at.x += nx * 0.12 * w * tipSway;
        at.y += ny * 0.12 * w * tipSway;
        // the tip's twitch, and boil on the stepped length
        // (not while this point is held in the dead stop: nothing moves then)
        const fl = live >= 1 && !(ts > HOLD_AT && ts < JUMPED) ? flinch(tq) * 0.6 * (1 - w) * (1 - w) * (1 - ms.smooth) : 0;   // the bulk does not flinch
        at.x += nx * fl; at.y += ny * fl;
        const bo = M.boil(mtq, arm.seed * 7 + k, n, arm.ph) * 0.0025 * (1 - ms.smooth);
        at.x += nx * (0.012 * ms.twitch * tw + bo);
        at.y += ny * (0.012 * ms.twitch * tw + bo);
        at.z += 0.01 * ms.twitch * twz + bo * 0.5;
        arm.pts[k].lerpVectors(arm.coil[k], at, live);
      }
      const S = stateAt(arm, t, mt, back, live);
      // never through the walls, the face or the door
      for (let k = 1; k < POINTS; k++) kit.keepOut(arm.pts[k], arm.radius(k / (POINTS - 1)) + 0.01);
      // dragged through the room's standing water or past its props, they answer (kit.interior)
      // (with each point's thickness, so a body brushing past the hanging bulb catches it and sets it swinging)
      if (live > 0 && kit.interior) for (let k = 2; k < POINTS; k++) kit.interior.touch(arm.pts[k], 0.6 * live, arm.radius(k / (POINTS - 1)));
      // lying on the boards it presses on them, a brush as it drags, a shove at the jo-ha-kyu; they give
      if (S.hug > 0.05 && live > 0 && kit.fold) {
        let best = -1, bz = 1e9;
        const zMid = (kit.fold.z0 + kit.fold.z1) / 2;
        for (let k = 1; k < POINTS; k++) { const dz = Math.abs(arm.pts[k].z - zMid); if (dz < bz && arm.pts[k].x < kit.fold.x1 + 0.12) { bz = dz; best = k; } }
        if (best > 0) kit.touch(at.set(kit.fold.x1, arm.pts[best].y, arm.pts[best].z), S.hug * live * (0.3 + 0.7 * S.shoving));
      }
      arm.m.setPoints(arm.pts);
      placeSuckers(arm);
      return S;
    }
    function placeSuckers(arm) {
      // suckers along the underside
      for (let s = 0; s < SUCKERS; s++) {
        const u = 0.14 + (s / (SUCKERS - 1)) * 0.66;
        const fr = arm.m.frameAt(u);
        out.copy(fr.n).negate();
        const size = fr.r * 0.42;
        q.setFromUnitVectors(up, out);
        m4.compose(at.copy(fr.p).addScaledVector(out, fr.r * 0.92), q, sc.set(size, size * 0.6, size));
        arm.suckers.setMatrixAt(s, m4);
      }
      arm.suckers.instanceMatrix.needsUpdate = true;
    }
    for (const arm of arms) coilPose(arm);

    // Woken: the eye's stare, then the stubs' slower lean after it.
    const eyeAim = kit.follow({ hold: 0.5, cut: 0.75, rate: 1.0 });
    const armAim = kit.follow({ hold: 0.9, cut: 0.5, rate: 0.7 });
    const eyeAt = new THREE.Vector3(0, 0, backZ + 0.08), tip = new THREE.Vector3(), lagged = new THREE.Vector3();

    const JUMPED = HOLD_AT + HOLD_FOR;
    // where a tentacle's crawl is against the lip: 0 before it, 1 stopped on it, 2 over it
    const lipState = (arm, mt) => {
      const L = inLen(arm) + arm.out, free = L * M.ease.creep((mt - arm.delay) / REACH), at0 = inLen(arm) + 0.03;
      return free <= at0 ? 0 : free <= at0 + (L / REACH) * 0.1 ? 1 : 2;
    };
    // where the eye looks at time t (before the settle draws it back)
    function gaze(t) {
      const mt = motionTime(t - LAG);   // the eye sits in the bulk: its drift stops and starts with the roots
      let yaw = 0.07 * M.fixate(mt, 5), pitch = 0.05 * M.fixate(mt, 6);
      const away = t > JUMPED && t < JUMPED + 0.6, roving = t >= JUMPED + 0.6 && t < 4.55;
      if (away) { yaw += -0.38; pitch += 0.12; }
      else if (roving) { yaw += 0.16 * M.glance(t, 5, { every: 0.55 }); pitch += 0.08 * M.glance(t, 6, { every: 0.55 }); }
      return [yaw, pitch];
    }
    // The eye is in front: when it cuts, the tentacles behind it flinch a few frames later, each point on
    // its own late time, and come back. Returns the flinch (0 when the eye has been still for a while).
    const flinch = (t) => { const a = gaze(t - 3 / 60), b = gaze(t - 9 / 60); const f = a[0] - b[0] + 0.5 * (a[1] - b[1]);
      return Math.sign(f) * Math.min(0.06, Math.max(0, Math.abs(f) - 0.005)); };   // its cuts, not its drift
    const heard = { t: -1e9, last: null, minor: -1e9, yank: -1e9, big: -1e9 };
    let probe = {};
    root.userData.probe = () => probe;
    // the parts, for the motion lab and tools/motion/: each one's probes in horror units, with the
    // thickness there (a tentacle's control points; the pupil; the lids' front edges)
    const wp = (o, x, y, z, r) => { o.localToWorld(at.set(x, y, z)); root.worldToLocal(at); return [at.x, at.y, at.z, r]; };
    root.userData.parts = [
      ...arms.map((arm, i) => ({ name: `tentacle ${i + 1}${arm.hinge ? ' (hinge)' : ''}`, objects: [arm.m, arm.suckers],
        probe: () => arm.pts.map((p, k) => [p.x, p.y, p.z, arm.radius(k / (POINTS - 1))]) })),
      { name: 'eye', group: 'eye', objects: [look], probe: () => [wp(pupil, 0, 0, 0, 0.14)] },
      { name: 'lids', group: 'eye', objects: [lidTop, lidBot], probe: () => [wp(lidTop, 0, 0, 0.152, 0.012), wp(lidBot, 0, 0, 0.152, 0.012)] },
    ];
    return {
      root,
      update(s) {
        const live = 1 - M.ease.creep(s.settle);
        const t = s.phase === 'static' ? 0 : s.t;
        const mt = motionTime(t);
        // draw back in over the first two thirds of the settle, at an even speed on held frames,
        // then curl up over the last third
        const back = M.steps(s.settle / 0.62, 12);
        const uncurl = 1 - M.ease.creep((s.settle - 0.6) / 0.4);
        const states = arms.map((arm) => poseArm(arm, t, mt, back, uncurl));
        // The eye cracks open before anything else moves, and stares straight out, never quite still:
        // it drifts and makes tiny jumps (motion.fixate). It does not follow the tentacles. When they
        // jump it is suddenly looking past you, over your left shoulder; after that it fixes, jumps,
        // fixes, on small seeded glances, and comes back to you in a snap.
        const [yaw, pitch] = gaze(t);
        const roving = t >= JUMPED + 0.6 && t < 4.55;
        look.rotation.y = yaw * live;
        look.rotation.x = pitch * live;
        // the slit pupil narrows in one cut when they jump, and stays narrow
        pupil.scale.y = lerp(0.16, lerp(0.16, 0.09, M.snap(t, JUMPED, 0.05, 2)), live);
        const lids = lidOpen(t), open = lerp(0.5, lids, live);
        lidTop.rotation.x = -open * 0.75;
        lidBot.rotation.x = Math.PI + open * 0.75;
        eye.scale.setScalar(lerp(0.85, 1, live));
        // the eye rides the body's heave, on smooth time
        const mb = motionTime(t - LAG), hv = M.heave(mb, 3, 1.9) - 0.5, hv2 = M.heave(mb, 4, 2.7) - 0.5;
        eye.position.set(0.014 * hv2 * live, 0.018 * hv * live, backZ + 0.08 + 0.02 * hv * live);
        const a0 = arms.find((a) => a.hinge && a.sn < 0), a3 = arms[3];
        probe = { mt, eyeYaw: look.rotation.y, lid: lidTop.rotation.x, pupil: pupil.scale.y, shove: shove(t),
          reach0: reachOf(a0, mt), reach3: reachOf(a3, mt),
          tip3: [a3.pts[POINTS - 1].x, a3.pts[POINTS - 1].y, a3.pts[POINTS - 1].z], mid0: [a0.pts[6].x, a0.pts[6].y, a0.pts[6].z] };

        // Sound (docs/HORROR-CONTRACT.md, "Sound"): once per change, on the frame it happens, compared
        // with last frame; never from the static pose or a replay that runs backwards.
        const sound = s.phase !== 'static' && s.settle < 1 && s.dt > 0 && t > heard.t;
        const now = { lids, glance: roving ? Math.round(M.glance(t, 5, { every: 0.55 }) * 1e4) : 0, back,
          arms: arms.map((arm, i) => ({ jerk: states[i].jerk, lip: lipState(arm, mt), total: states[i].total })) };
        if (sound && heard.last) {
          const L = heard.last;
          // the small sounds share a budget, so the busiest second never crowds: one every 8 frames at most
          const MINOR = new Set(['tick']);
          const cue = (name, o, force = false) => {
            if (!force && MINOR.has(name) && t - heard.minor < 10 / 60) return false;
            if (MINOR.has(name)) heard.minor = t;
            kit.cue(name, o); return true;
          };
          const crossed = (x) => heard.t < x && t >= x;
          if (crossed(0.05)) cue('wet', { p: eye.position, strength: 0.3, bulk: 0.1 });
          if (crossed(0.75)) cue('wet', { p: eye.position, strength: 0.15, bulk: 0.1 });
          if (crossed(HOLD_AT)) cue('thud', { p: eye.position, strength: 0.4, bulk: 1 });
          if (crossed(JUMPED)) cue('snap', { p: eye.position, strength: 0.8, bulk: 0.9 });
          if (crossed(JUMPED + 0.6)) cue('tick', { p: eye.position, strength: 0.25, bulk: 0.05 }, true);
          if (roving && L.glance && now.glance !== L.glance) cue('tick', { p: eye.position, strength: 0.15, bulk: 0.05 });
          if (crossed(SHOVE_AT)) cue('creak', { p: a0.pts[6], strength: 0.4, bulk: 0.7 });
          if (crossed(SHOVE_AT + 0.9)) cue('thud', { p: a0.pts[6], strength: 0.7, bulk: 0.8 });
          if (crossed(SHOVE_AT + 1.15)) cue('snap', { p: a0.pts[6], strength: 0.5, bulk: 0.6 });
          if (back > L.back && Math.round(back * 12) % 2 === 0) cue('tick', { p: eye.position, strength: 0.12, bulk: 0.3 });
          arms.forEach((arm, i) => {
            const a = now.arms[i], b = L.arms[i], tipP = arm.pts[POINTS - 1];
            // a yank: the value jumps from rest
            if (Math.abs(a.jerk) - Math.abs(b.jerk) > 0.02 && !b.yanking && t - heard.yank > 0.3) { cue('snap', { p: tipP, strength: 0.25 + 2.5 * Math.abs(a.jerk), bulk: 0.3 }); a.cued = t; heard.yank = t; }
            a.yanking = Math.abs(a.jerk) - Math.abs(b.jerk) > 0.005;
            // a big jump of the arm on its grid (the flop over the lip, the kyu of the shove, a fast step on
            // threes): always heard, the small sounds wait for it
            let jump = 0;
            for (let k = 1; k < POINTS; k++) jump = Math.max(jump, arm.pts[k].distanceTo(arm.last[k]));
            a.cued ??= b.cued;
            // against its own recent steps: a crawl on twos is not a jump, a step four times its usual size is
            a.usual = b.usual === undefined ? jump : b.usual + (jump - b.usual) * 0.08;
            if (s.settle === 0 && jump > Math.max(0.03, 4 * b.usual) && !(t - (a.cued ?? -1) < 0.05) && t - heard.big > 4 / 60) { cue('tick', { p: tipP, strength: Math.min(0.5, 0.15 + jump * 4), bulk: 0.35 }, true); a.cued = t; heard.big = heard.minor = t; }
            // dragged along the boards
            if (arm.hinge && states[i].hug > 0.05 && Math.abs(a.total - b.total) > 1e-4) cue('scrape', { p: arm.pts[6], strength: 0.12 + 0.3 * states[i].shoving, bulk: 0.5 });
          });
        }
        if (t < heard.t) heard.minor = heard.yank = heard.big = -1e9;   // replayed from the start
        heard.t = t; heard.last = now;
        for (const arm of arms) for (let k = 0; k < POINTS; k++) arm.last[k].copy(arm.pts[k]);
      },

      // Posed from the static form every frame, so it settles back to it exactly.
      look(s) {
        const p = s.pointer;
        const yaw = Math.max(-0.55, Math.min(0.55, Math.atan2(p.x - eyeAt.x, p.z - eyeAt.z)));
        const pitch = Math.max(-0.45, Math.min(0.45, Math.atan2(p.y - eyeAt.y, Math.hypot(p.x - eyeAt.x, p.z - eyeAt.z))));
        const g = eyeAim.update(yaw, pitch, s);
        look.rotation.set(-g.pitch, g.yaw, 0);
        const open = 0.5 + 0.2 * s.wake;
        lidTop.rotation.x = -open * 0.75;
        lidBot.rotation.x = Math.PI + open * 0.75;
        eye.scale.setScalar(0.85 * (1 + 0.03 * s.wake));
        // the stubs lean their tips towards the pointer and reach a few percent further
        const lean = armAim.update(1, 0, s).yaw;   // held, a step, then slowly all the way
        if (s.t <= s.dt + 1e-6) lagged.copy(p); else lagged.lerp(p, 1 - Math.exp(-s.dt * 0.8));
        for (const arm of arms) {
          for (let k = 0; k < POINTS; k++) {
            const f = Math.pow(k / (POINTS - 1), 1.5);
            const c = arm.coil[k];
            tip.set(lagged.x - c.x, lagged.y - c.y, 0);
            const len = tip.length();
            if (len > 1e-4) tip.multiplyScalar((Math.min(len, 0.07) / len) * lean);
            arm.pts[k].copy(c).addScaledVector(tip, f).addScaledVector(at.subVectors(c, arm.base), 0.05 * s.wake);
            // now and then one is pulled sideways, hard, and creeps back
            arm.pts[k].x += M.yank(s.t, arm.seed, { every: 0.9, chance: 0.5, hold: 0.25, back: 0.6 }) * 0.045 * f * s.wake;
            if (k > 0) kit.keepOut(arm.pts[k], arm.radius(k / (POINTS - 1)) + 0.01, 0.5 * s.wake);
          }
          arm.m.setPoints(arm.pts);
          placeSuckers(arm);
        }
      },
    };
  },
};
