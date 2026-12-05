/* Day 1: a knot of tentacles round an eye. The eye cracks open first, already looking at you. Then the
 * tentacles creep out at an even, dead speed; each tip finds the lip of the opening, stops on it, and
 * flops over it in a few frames. The two by the hinge drag along the folded door, which gives. Everything
 * stops for a beat; then, in a few frames, every tentacle is somewhere else and the eye is looking past
 * you. Their sway runs from the tip back to the root, as if something outside is moving them, and now and
 * then one is pulled sideways by nothing. Then one hinge-side tentacle gathers itself and shoves the door
 * in (jo-ha-kyu), and they all draw back in the way they came. Motion: docs/MOTION.md.
 * Static form: seven short coiled stubs round an eye that stays half open.
 * Woken by the pointer: the eye turns to it and opens a little further, and the stubs lean after it. */
import { makeEye } from './eye.js';

const COUNT = 7;
const POINTS = 14;       // control points per tentacle
const SUCKERS = 16;      // per tentacle, in two alternating rows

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
    // two flat colours: dark on top, paler beneath where the suckers are (kit.tube's `under`)
    const body = kit.mat(kit.blend(PALETTE.purple, PALETTE.slate, 0.3), { rough: 0.55, print: 'dots', printScale: 26, under: kit.tint(PALETTE.purple, 0.42) });
    const sucker = kit.mat(kit.tint(PALETTE.bone, 0.1), { rough: 0.7 });
    // a sucker: a raised rim round a cup (a lathe profile, opening along +y)
    const cupGeo = new THREE.LatheGeometry([[0, 0.02], [0.32, 0.05], [0.6, 0.2], [0.86, 0.5], [1, 0.42], [1.02, 0.12], [0.9, -0.2], [0.6, -0.3]]
      .reverse().map(([x, y]) => new THREE.Vector2(x, y)), 14);

    // The eye (eye.js): a goat's slit under a wet cornea, in thick lids of the knot's own skin. It does
    // not blink.
    const theEye = makeEye(kit, { radius: 0.14, pupil: 'slit', seed: 11 });
    const eye = theEye.group;
    eye.position.set(0, 0, backZ + 0.08);
    root.add(eye);

    // Tentacles: rooted on a ring round the eye, leaving the opening on every side but the hinge
    // side, where the open door stands.
    const arms = [];
    for (let i = 0; i < COUNT; i++) {
      const a = -2.2 + (i / (COUNT - 1)) * 4.4 + r.range(-0.12, 0.12);
      const thick = r.range(0.042, 0.056);
      const radius = (s) => thick * Math.pow(1 - s, 1.1) + 0.004;
      const m = kit.tube(body, { segments: 64, radial: 12, radius, crease: 0.35, under: true });
      const suckers = kit.instanced(cupGeo, sucker, SUCKERS);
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
        // round 3: its own action clock (keys every D seconds, offset), the side its suckers and its
        // main curl face, the flap and tip clocks, how thick it is now and how high each point is off the face
        D: 0.58, t0: -0.58 * ((i * 0.37) % 1),
        side: 1,
        fw: 0.32 + 0.16 * M.hash(i, 55), fF: 1.3 + 0.9 * M.hash(i, 57),
        ph3: 6.28 * M.hash(i, 59), ph4: 6.28 * M.hash(i, 61), ph5: 6.28 * M.hash(i, 63),
        gir: 1, hgt: new Float32Array(POINTS), grip: new Float32Array(SUCKERS),
        // its reach (Gutfreund et al. 1996): how long it takes, how wide the bend is, how hard it rolls
        gT: 1.2 + 0.4 * M.hash(i, 81), gW: 0.15 + 0.1 * M.hash(i, 83), gK: 2.6 + 1.2 * M.hash(i, 85),
        // [start, strength]: arms 2, 4 and 7 come out rolled up hard and unroll as they clear the lip
        gAt: i === 1 || i === 3 || i === 6 ? [[0.05 + 0.15 * M.hash(i, 87), 2.4]] : [],
      });
      // the side it curls to and carries its suckers on: the arms either side of the middle curl the same
      // way round as their neighbours, never towards them
      arms[i].side = i < 3 ? -1 : 1;
      // the three that roll up wait in the dark, then come after the others: two waves, not one
      if (arms[i].gAt.length) { arms[i].delay += 0.45; arms[i].gAt[0][0] += 0.45; }
    }

    // The web between the roots: skin from each arm's root to the next, its free edge scalloped back
    // between them, deepest at the arms and shallowest halfway. It only shows while they are out, so the
    // static stub is untouched; it stretches as they spread and slackens, sagging back, as they close.
    const WR = 6, WC = 10;
    const webMat = kit.mat(kit.blend(PALETTE.purple, PALETTE.slate, 0.3), { rough: 0.62, print: 'dots', printScale: 26, side: 'double' });
    const webs = [];
    for (let i = 0; i < COUNT - 1; i++) {
      const geo = new THREE.BufferGeometry(), idx = [];
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((WR + 1) * (WC + 1) * 3), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: (WR + 1) * (WC + 1) * 2 }, (_, n) => (n % 2 ? Math.floor(n / 2 / (WC + 1)) / WR : ((n / 2) % (WC + 1)) / WC)), 2));
      for (let rr = 0; rr < WR; rr++) for (let cc = 0; cc < WC; cc++) {
        const n = rr * (WC + 1) + cc;
        idx.push(n, n + 1, n + WC + 1, n + 1, n + WC + 2, n + WC + 1);
      }
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, webMat);
      mesh.frustumCulled = false; mesh.visible = false;
      root.add(mesh);
      webs.push({ a: arms[i], b: arms[i + 1], mesh, depth: 0.2 + 0.08 * M.hash(i, 93), slack: M.hash(i, 95) });
    }
    const wA = new THREE.Vector3(), wB = new THREE.Vector3();
    const alongArm = (arm, f, o) => {
      const x = Math.min(POINTS - 1.001, f * (POINTS - 1)), k = Math.floor(x);
      return o.lerpVectors(arm.pts[k], arm.pts[k + 1], x - k);
    };
    function setWebs(live) {
      for (const w of webs) {
        w.mesh.visible = live > 0.001;
        if (!w.mesh.visible) continue;
        const pos = w.mesh.geometry.attributes.position;
        // how far apart the two roots' runs have spread, against how far apart they start: a taut web
        // sags less
        const spread = alongArm(w.a, w.depth, wA).distanceTo(alongArm(w.b, w.depth, wB));
        const sag = (0.035 + 0.02 * w.slack) * Math.max(0.3, 1 - spread / 0.5);
        for (let rr = 0; rr <= WR; rr++) for (let cc = 0; cc <= WC; cc++) {
          const v = cc / WC, bow = Math.sin(Math.PI * v), d = rr / WR;
          const u = d * w.depth * live * (1 - 0.6 * bow);
          alongArm(w.a, u, wA); alongArm(w.b, u, wB);
          wA.lerp(wB, v);
          wA.z -= sag * bow * d;
          pos.setXYZ(rr * (WC + 1) + cc, wA.x * (1 - 0.06 * bow * d), wA.y * (1 - 0.06 * bow * d), wA.z);
        }
        pos.needsUpdate = true;
        w.mesh.geometry.computeVertexNormals();
      }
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

    // The live pose. Inside the cavity a straight run from the root to the lip (a hinge-side arm's run is
    // drawn sideways onto the folded boards, kit.fold.x1). Outside, the arm is drawn by its curvature,
    // integrated from the lip to the point: a muscular hydrostat (docs/REFERENCE.md, the skill's
    // "Tentacles"), so the shape is what its muscles do, all of it on smooth time:
    //   curl    a coil rolling in from the tip, the bend growing along the arm (progressive, a spiral)
    //   wave    a slow bend travelling from the base to the tip, the reach's stiffening wave
    //   flap    the loose end swinging and reversing, driven from behind, damped
    //   elbow   a temporary joint part way along, the fetching posture
    //   tip     the tip's own small clock: it tests, curls a little, hesitates
    //   sweep   the whole outer length swinging round
    // with its length (ext) and its height off the face (lift). Volume is kept: as it lengthens it thins.
    const inLen = (arm) => arm.base.distanceTo(arm.rim);
    // the repertoire, as targets: [ext, curl, sweep, lift, flap, elbow]
    const ACTS = {
      reach: [1.22, 0.04, 0, 0.24, 0, 0], withdraw: [0.7, 0.62, 0, 0.05, 0, 0], curl: [0.95, 1.0, 0, 0.14, 0, 0],
      uncurl: [1.05, -0.32, 0, 0.12, 0, 0], flap: [1.0, 0.18, 0, 0.26, 1, 0], sweep: [1.0, 0.32, 1, 0.1, 0, 0],
      fetch: [0.9, 0.06, 0, 0.18, 0, 1], hold: [0.98, 0.14, 0, 0, 0, 0],
    };
    const ORDER = ['reach', 'curl', 'flap', 'hold', 'uncurl', 'sweep', 'withdraw', 'fetch'];
    // an arm's key j: its action (neighbours, i and i+1, are 5 apart in the order, so never the same
    // when their keys line up) and its seeded variation
    const keyOf = (arm, i, j, o) => {
      const A = ACTS[ORDER[(((3 * j + 5 * i) % 8) + 8) % 8]], h = M.hash(i * 31 + j, 71) - 0.5;
      o[0] = A[0] * (1 + 0.1 * h); o[1] = A[1] * (1 + 0.3 * h); o[2] = A[2] * (M.hash(i, j + 90) < 0.3 ? 0.12 : -0.24) * arm.side;   // mostly away from the way it curls
      o[3] = A[3] * (1 + 0.4 * h); o[4] = A[4]; o[5] = A[5];
      return o;
    };
    const K0 = [0, 0, 0, 0, 0, 0], K1 = [0, 0, 0, 0, 0, 0], K2 = [0, 0, 0, 0, 0, 0], K3 = [0, 0, 0, 0, 0, 0];
    // where the arm is in its repertoire at time tau: a Catmull-Rom through its keys, so every value has a
    // continuous speed and every frame lies on an arc
    function actsAt(arm, i, tau, o) {
      const x = (tau - arm.t0) / arm.D, j = Math.floor(x), f = x - j;
      keyOf(arm, i, j - 1, K0); keyOf(arm, i, j, K1); keyOf(arm, i, j + 1, K2); keyOf(arm, i, j + 2, K3);
      for (let n = 0; n < 6; n++) {
        const a = K0[n], b = K1[n], c = K2[n], d = K3[n];
        o[n] = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
      }
      o[3] = Math.max(0, o[3]); o[4] = Math.max(0, o[4]); o[5] = Math.max(0, o[5]);
      return o;
    }
    function curvature(arm, sN, OUT, tau, A) {
      const c = A[1], front = 1 - 0.75 * Math.min(1, Math.abs(c));
      let k = c * (11 / OUT) * smooth(front, 1, sN);
      k += (1.3 / OUT) * (0.3 + sN) * Math.sin(6.283 * (1.2 * sN - arm.fw * tau) + arm.ph3);
      k += A[4] * (5 / OUT) * smooth(0.35, 1, sN) * Math.sin(6.283 * (arm.fF * tau - 0.8 * sN) + arm.ph4);
      k += A[5] * (2.0 / (0.115 * OUT)) * Math.exp(-(((sN - 0.42) / 0.065) ** 2));
      const tq = 0.6 * Math.sin(6.283 * 1.1 * tau + arm.ph5) + 0.4 * Math.sin(6.283 * 1.7 * tau + arm.ph3);
      k += (1.8 / OUT) * tq * smooth(0.78, 1, sN);
      return arm.side * (k + reachBend(arm, sN, OUT, tau));
    }
    // The octopus reach (Gutfreund et al. 1996): the arm rolls up, then a bend travels from the base to the
    // tip and unrolls it, the bend's speed bell-shaped (slow, fast, slow). One stereotyped move; each arm
    // has its own duration, bend width and strength. Ahead of the bend the arm is rolled, behind it straight.
    function reachBend(arm, sN, OUT, tau) {
      let k = 0;
      for (const [at, hard] of arm.gAt) {
        const x = (tau - at) / arm.gT;
        if (x <= 0 || x >= 1) continue;
        const roll = smooth(0, 0.45, x), w = arm.gW;
        const front = -w + (1 + 2 * w) * M.ease.smooth((x - 0.45) / 0.55);
        k += (hard * arm.gK / OUT) * roll * smooth(front - w, front + w, sN);
      }
      return k;
    }
    // returns the point's height off the face as well, for the suckers
    function livePoint(arm, i, sAlong, total, tau, A, v, hug = 0, jerk = 0, turn = 0) {
      const L1 = inLen(arm);
      if (sAlong <= L1) {
        const u = sAlong / L1;
        v.lerpVectors(arm.base, arm.rim, u);
        if (hug > 0 && kit.fold) {
          const onBoards = kit.fold.x1 + arm.thick + 0.022;
          v.x = lerp(v.x, onBoards, Math.min(1, hug) * Math.sin(Math.PI * Math.min(1, u * 1.15)));
        }
        return 0;
      }
      const ext = A[0], OUT = arm.out * ext, vis = Math.max(1e-4, (total - L1) * ext), o = (sAlong - L1) * ext;
      // out so far: while it crawls, its tip is coiled and unrolls as it comes (a reach led by the tip)
      const g = clamp01((total - L1) / arm.out), cOut = A[1];
      A[1] = lerp(0.9, cOut, smooth(0.3, 1, g));
      let th = (turn ? arm.a - turn : arm.a) + A[2], x = arm.rim.x, y = arm.rim.y;
      const n = Math.max(2, Math.ceil(o / 0.02)), ds = o / n;
      for (let q = 0; q < n; q++) {
        const sN = (o * (q + 0.5) / n + OUT - vis) / OUT;
        th += curvature(arm, sN, OUT, tau, A) * ds * 0.5;
        x += Math.cos(th) * ds; y += Math.sin(th) * ds;
        th += curvature(arm, sN, OUT, tau, A) * ds * 0.5;
      }
      // pulled sideways by nothing now and then, hardest at the tip
      const f = o / OUT, side = jerk * f * f;
      x += -arm.sn * side; y += arm.c * side;
      const sN = (o + OUT - vis) / OUT, front = 1 - 0.75 * Math.min(1, Math.abs(A[1]));
      const h = A[3] * arm.lift * 4 * smooth(0.4, 1, sN) + 0.025 * A[5] * Math.exp(-(((sN - 0.42) / 0.09) ** 2))
        + 0.02 * Math.abs(A[1]) * smooth(front, 1, sN);
      A[1] = cOut;
      v.set(x, y, arm.thick * arm.gir + 0.012 + h);
      return h;
    }

    // Length crawled: an even speed (no ease), stopped at the lip for a beat, then over it in a snap.
    function reachOf(arm, mt) {
      const L = inLen(arm) + arm.out;
      return M.caught(freeOf(arm, mt), inLen(arm) + 0.03, (L / REACH) * 0.1);
    }
    // it comes in surges and slips back a little between them, each arm out of step with the next
    function freeOf(arm, mt) {
      const L = inLen(arm) + arm.out, p = M.ease.creep((mt - arm.delay) / REACH);
      return L * (p + 0.05 * Math.sin(6.283 * 2 * p + arm.seed * 0.7) * 4 * p * (1 - p));
    }
    // A yank, smeared: the pull lands over eight frames, fastest on the first and easing off (the last
    // fifth of the move drawn out, docs/REFERENCE.md), so it reads as a fast pull, not a cut.
    const YW = [8, 7, 6, 5, 4, 3, 2, 1], YS = 36;
    const yankSmear = (t, seed) => { let v = 0; for (let k = 0; k < 8; k++) v += YW[k] * M.yank(t - k / 60, seed, { every: 1.3, chance: 0.18, from: HOLD_AT + HOLD_FOR + 0.2 }); return v / YS; };
    // An arm's gross state at one moment: how far it has crawled, how hard it hugs or shoves the boards,
    // its turn and its yank. `back` draws it in along its own path (over the lip, then down its line to
    // the root); only once it is all inside does it curl into its stub, `live` going from 1 to 0.
    function stateAt(arm, t, mt, back, live) {
      const L = inLen(arm) + arm.out;
      // stirring from the first frame: it edges forward before the crawl proper
      const L0 = L * (0.08 + 0.06 * clamp01((mt - (arm.gAt.length ? arm.delay - 0.3 : 0)) / 0.6) * (1 - back));
      const total = lerp(L * 0.08, Math.max(L0, reachOf(arm, mt)), 1 - back);
      const shoving = arm.hinge && arm.sn < 0 ? shove(t) * (1 - back) : 0;
      const hug = arm.hinge && live > 0 ? clamp01((total - inLen(arm) * 0.6) / 0.25) * (1 - back) : 0;
      const turn = live > 0 ? -0.5 * shoving : 0;
      const jerk = live > 0 ? yankSmear(t, arm.seed) * 0.08 : 0;
      return { total, shoving, hug, turn, jerk };
    }
    // where along the arm control point u sits: once it is out, a third of the points stay inside and the
    // rest go to the outer length, where the curls are
    const along = (arm, u, total) => {
      const q = clamp01((total - inLen(arm)) / 0.3), rho = Math.min(1, inLen(arm) / total);
      const pw = u <= 0.3 ? (u / 0.3) * rho : rho + ((u - 0.3) / 0.7) * (1 - rho);
      return total * lerp(u, pw, q);
    };
    const Acur = [0, 0, 0, 0, 0, 0], Aroot = [0, 0, 0, 0, 0, 0];
    // Each point on its own late time (motion.mass): the thick root slow and late, the tip leading. The
    // body heaves under it all.
    function poseArm(arm, i, t, mt, back, live) {
      const nx = -arm.sn, ny = arm.c;
      // how thick it is now: volume kept, so 1/sqrt of its stretch, on the root's time
      actsAt(arm, i, live < 1 ? mt - LAG : motionTime(t - LAG), Aroot);
      arm.gir = lerp(1, 1 / Math.sqrt(Math.max(0.6, Aroot[0])), live);
      for (let k = 0; k < POINTS; k++) {
        const u = k / (POINTS - 1), w = Math.pow(1 - u, 1.1), ms = M.mass(w, { lag: LAG, from: 0.35, to: 0.7 });
        const ts = t - ms.lag, mts = live < 1 ? mt - ms.lag : motionTime(ts);
        const hv = M.heave(mts, arm.seed, 2.2) - 0.5, hv2 = M.heave(mts, arm.seed + 11, 3.1) - 0.5;
        const S = stateAt(arm, ts, mts, back, live);
        actsAt(arm, i, mts, Acur);
        arm.hgt[k] = livePoint(arm, i, along(arm, u, S.total), S.total, mts, Acur, at, S.hug, S.jerk, S.turn);
        // the body's weight: a slow heave at the root, stirring from the first frame
        const hw = 0.4 + 0.6 * w * w;
        at.x += arm.c * 0.02 * hw * hv + nx * 0.012 * hw * hv2;
        at.y += arm.sn * 0.02 * hw * hv + ny * 0.012 * hw * hv2;
        at.z += 0.012 * hw * hv2;
        // the bulk answers what the outer length does, late (its own late time) and smaller
        if (u < 0.45) {
          const lat = arm.side * (0.6 * Aroot[2] + 0.35 * Math.sin(6.283 * (1.2 - arm.fw * (mts - 0.05)) + arm.ph3) + 0.4 * Aroot[1]) + S.jerk * 4;
          at.x += nx * 0.045 * w * lat; at.y += ny * 0.045 * w * lat;
        }
        arm.pts[k].lerpVectors(arm.coil[k], at, live);
      }
      const S = stateAt(arm, t, mt, back, live);
      // never through the walls, the face or the door
      for (let k = 1; k < POINTS; k++) kit.keepOut(arm.pts[k], radAt(arm, k) + 0.01);
      // dragged through the room's standing water or past its props, they answer (kit.interior)
      // (with each point's thickness, so a body brushing past the hanging bulb catches it and sets it swinging)
      if (live > 0 && kit.interior) for (let k = 2; k < POINTS; k++) kit.interior.touch(arm.pts[k], 0.6 * live, radAt(arm, k));
      // lying on the boards it presses on them, a brush as it drags, a shove at the jo-ha-kyu; they give
      if (S.hug > 0.05 && live > 0 && kit.fold) {
        let best = -1, bz = 1e9;
        const zMid = (kit.fold.z0 + kit.fold.z1) / 2;
        for (let k = 1; k < POINTS; k++) { const dz = Math.abs(arm.pts[k].z - zMid); if (dz < bz && arm.pts[k].x < kit.fold.x1 + 0.12) { bz = dz; best = k; } }
        if (best > 0) kit.touch(at.set(kit.fold.x1, arm.pts[best].y, arm.pts[best].z), S.hug * live * (0.3 + 0.7 * S.shoving));
      }
      return S;
    }
    // Neighbours keep apart as the camera sees them (near enough the face's plane). The arms sit in order
    // round the eye, so each pair has a side: the next arm is always further round (anticlockwise). Where a
    // stretch of one comes within reach of the next at about the same distance from the eye, both are
    // eased apart round the eye, the push growing steeply as the gap closes, and harder still if one has
    // got past the other, always the same way, so it never flips from one frame to the next.
    const sepB = new THREE.Vector2(), tan = new THREE.Vector2();
    function separate(live) {
      if (live <= 0) return;
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i + 1 < arms.length; i++) {
        const A = arms[i], B = arms[i + 1];
        for (let ka = 3; ka < POINTS; ka++) for (let kb = 3; kb < POINTS - 1; kb++) {
          const p = A.pts[ka], b0 = B.pts[kb], b1 = B.pts[kb + 1];
          sepB.set(b1.x - b0.x, b1.y - b0.y);
          const L2 = sepB.lengthSq(), f = L2 > 1e-9 ? clamp01(((p.x - b0.x) * sepB.x + (p.y - b0.y) * sepB.y) / L2) : 0;
          const cx = b0.x + sepB.x * f, cy = b0.y + sepB.y * f, rc = Math.hypot(cx, cy);
          if (rc < 0.05) continue;
          tan.set(-cy / rc, cx / rc);                                   // anticlockwise round the eye, at B
          const need = radAt(A, ka) + radAt(B, kb) + 0.09;
          const radial = Math.abs(((p.x - cx) * cx + (p.y - cy) * cy) / rc);
          const near = 1 - smooth(0.7 * need, 1.4 * need, radial);
          if (near <= 0) continue;
          const g = (cx - p.x) * tan.x + (cy - p.y) * tan.y;            // how far B is round from A here
          if (g >= need) continue;
          const x = Math.min(2, (need - g) / need), push = 0.5 * need * x * x * (1.6 - 0.6 * Math.min(1, x)) * 0.5 * near * live;
          p.x -= tan.x * push; p.y -= tan.y * push;
          b0.x += tan.x * push * (1 - f); b0.y += tan.y * push * (1 - f); b1.x += tan.x * push * f; b1.y += tan.y * push * f;
        }
      }
    }
    const mts0 = (t, live, mt) => (live < 1 ? mt : motionTime(t));
    const radAt = (arm, k) => arm.radius(k / (POINTS - 1)) * (k / (POINTS - 1) > 0.25 ? arm.gir : 1);
    function setArm(arm, live, tau) {
      const g = arm.gir;
      arm.m.setRadius((s) => arm.radius(s) * lerp(1, g, smooth(0.15, 0.45, s)));
      arm.m.setPoints(arm.pts);
      placeSuckers(arm, tau, live);
    }
    // The underside: towards the side the arm curls to, and down towards the face.
    const underOf = (arm) => (T, s, U) => U.set(-T.y * arm.side, T.x * arm.side, 0).normalize().multiplyScalar(0.75).add(sc.set(0, 0, -0.66)).normalize();
    const uT = new THREE.Vector3(), uU = new THREE.Vector3(), uR = new THREE.Vector3();
    // Suckers in two alternating rows down the underside, large near the root and tiny at the tip. Each is a
    // rim round a cup. On a free arm they pulse, out of step; as a point comes down to the face its
    // suckers flare, then attach one by one from the root (the rim flattening, the cup drawn in, turned to
    // face the boards); lifted off, they let go in the same order.
    function placeSuckers(arm, tau = 0, live = 0) {
      const U = arm.m.underFn;
      for (let j = 0; j < SUCKERS; j++) {
        const pair = j >> 1, row = j & 1, u = 0.12 + ((pair + 0.5 * row) / (SUCKERS / 2)) * 0.78;
        const fr = arm.m.frameAt(u);
        U(fr.t, u, uU);
        // turned round the arm a little either way, for the two rows
        uR.crossVectors(fr.t, uU).normalize();
        out.copy(uU).multiplyScalar(Math.cos(0.42)).addScaledVector(uR, row ? Math.sin(0.42) : -Math.sin(0.42)).normalize();
        // how close this stretch is to the face: 1 down on it, 0 well off it
        const kf = u * (POINTS - 1), k0 = Math.min(POINTS - 2, Math.floor(kf));
        const hh = lerp(arm.hgt[k0], arm.hgt[k0 + 1], kf - k0), near = live * (1 - smooth(0.004, 0.05, hh));
        // attached one by one from the root as it comes down; flared just before
        const th = 0.25 + 0.6 * (pair / (SUCKERS / 2)) + 0.06 * row;
        const grip = smooth(th - 0.08, th + 0.08, near), flare = Math.max(0, 1 - Math.abs(near - (th - 0.18)) / 0.18) * (1 - grip);
        arm.grip[j] = grip;
        const pulse = live * Math.sin(6.283 * (0.9 * tau - 0.31 * j) + arm.ph4);
        out.lerp(sc.set(0, 0, -1), 0.6 * grip).normalize();
        const size = fr.r * 0.4;
        q.setFromUnitVectors(up, out);
        m4.compose(at.copy(fr.p).addScaledVector(out, fr.r * (0.86 - 0.1 * grip)), q,
          sc.set(size * (1 + 0.28 * flare + 0.06 * pulse - 0.1 * grip), size * (0.55 + 0.12 * pulse - 0.25 * grip), size * (1 + 0.28 * flare + 0.06 * pulse - 0.1 * grip)));
        arm.suckers.setMatrixAt(j, m4);
      }
      arm.suckers.instanceMatrix.needsUpdate = true;
    }
    for (const arm of arms) arm.m.underFn = underOf(arm);
    for (const arm of arms) coilPose(arm);

    // Woken: the eye's stare, then the stubs' slower lean after it.
    const eyeAim = kit.follow({ hold: 0.5, cut: 0.75, rate: 1.0 });
    const armAim = kit.follow({ hold: 0.9, cut: 0.5, rate: 0.7 });
    const eyeAt = new THREE.Vector3(0, 0, backZ + 0.08), tip = new THREE.Vector3(), lagged = new THREE.Vector3();

    const JUMPED = HOLD_AT + HOLD_FOR;

    // The back wall gives (Robin, 2026-12-05: "I need to see holes in the plaster crumbling down"). Three
    // times the knot is driven back into the tiles: as the arms first take its weight (a crack and a small
    // hole), at the dead stop (the whole knot slams back) and as the shove lands (pushing off the door, it
    // is pushed into the wall). The cracks run out ahead of each; the hole punches through in three frames
    // and opens a little further; tile shards, plaster flakes and grit fall into the water. The damage
    // stays. All of it is a function of t, so it replays and scrubs, and the static form shows every hole.
    // The holes are drawn in the room's own wall shader (interiors.js, damaged).
    const wallZ = -cavity.d;
    const BREAKS = [
      { at: 0.95, x: 0.3, y: 0.29, r: 0.05, crack: 0.2, slam: 0.012, hold: 0.95, n: [6, 8, 10] },
      { at: HOLD_AT, x: -0.33, y: 0.1, r: 0.11, crack: 0.3, slam: 0.02, hold: JUMPED, n: [10, 12, 18] },
      { at: SHOVE_AT + 0.9, x: 0.3, y: -0.13, r: 0.14, crack: 0.34, slam: 0.022, hold: SHOVE_AT + 1.15, n: [12, 14, 22] },
    ];
    const holeR = (b, t) => b.r * (0.55 * smooth(b.at, b.at + 3 / 60, t) + 0.45 * smooth(b.at + 3 / 60, b.at + 0.4, t));
    const crackL = (b, t) => b.crack * (0.5 * smooth(b.at - 0.3, b.at, t) + 0.5 * smooth(b.at, b.at + 0.5, t));
    // pressed back slowly, then the last of it in two frames as the wall goes; let go once it holds
    const slamOf = (b, t) => b.slam * lerp(0.45 * smooth(b.at - 0.3, b.at - 2 / 60, t), 1, smooth(b.at - 2 / 60, b.at, t))
      * (1 - smooth(b.hold, b.hold + 0.5, t));
    const SLAM = 0.022;
    const slamAt = (t) => { let v = 0; for (const b of BREAKS) v += slamOf(b, t); return SLAM * Math.tanh(v / SLAM); };
    function setDamage(t) {
      const dmg = kit.interior?.damage;
      if (!dmg) return;
      for (let i = 0; i < BREAKS.length && i < dmg.count; i++) { const b = BREAKS[i]; dmg.set(i, b.x, b.y, holeR(b, t), crackL(b, t)); }
    }

    // The debris: shards of tile (glazed, they sink into the shallow water up to their edges), flakes of
    // plaster and grit (they float). Each piece leaves the rim of its hole on its own delay, falls (grit
    // against the air, slowly), lands, drifts a little and stops, its rest a fixed function of its seed.
    const wl = kit.interior?.waterLevel ?? -cavity.h / 2;
    const shardMat = kit.mat('#9C9886', { rough: 0.35 }), plasterMat = kit.mat('#A09684', { rough: 0.95 });
    const nShard = BREAKS.reduce((n, b) => n + b.n[0], 0), nGrit = BREAKS.reduce((n, b) => n + b.n[1] + b.n[2], 0);
    const shards = kit.instanced(new THREE.BoxGeometry(1, 0.8, 0.3), shardMat, nShard);
    const grit = kit.instanced(new THREE.IcosahedronGeometry(0.6, 0).scale(1, 1, 0.4), plasterMat, nGrit);
    shards.frustumCulled = grit.frustumCulled = false;
    root.add(shards, grit);
    const G = 3.2, DRAG = 0.12, FALL = 0.3, DRIFT = 0.15;
    const dr = kit.rng(211), debris = [];
    BREAKS.forEach((b) => b.n.forEach((count, kind) => {
      for (let j = 0; j < count; j++) {
        const size = kind === 0 ? dr.range(0.014, 0.032) : kind === 1 ? dr.range(0.006, 0.013) : dr.range(0.0022, 0.004);
        const th = dr.range(0, 1) < 0.72 ? -Math.PI / 2 + dr.range(-0.6, 0.6) * Math.PI : dr.range(0, 6.283);
        const rho = b.r * (kind === 2 ? dr.range(0.2, 1.15) : dr.range(0.55, 1.0));
        const h = dr.range(0, 1);
        const c = {
          b, kind, size, mesh: kind === 0 ? shards : grit,
          dl: kind === 0 ? 0.02 + 0.32 * h * h : kind === 1 ? 0.03 + 0.5 * h * h : 0.6 * h,
          p0: new THREE.Vector3(b.x + Math.cos(th) * rho, b.y + Math.sin(th) * rho, wallZ + size * 0.9 + 0.006),
          v: new THREE.Vector3(Math.cos(th) * dr.range(0.04, 0.18), 0.6 * Math.sin(th) * dr.range(0.04, 0.18) + dr.range(0, 0.14),
            kind === 0 ? dr.range(0.08, 0.3) : kind === 1 ? dr.range(0.04, 0.2) : dr.range(0.05, 0.16)),
          sc: kind === 0 ? new THREE.Vector3(size, size * dr.range(0.6, 1.1), size) : new THREE.Vector3(size, size * dr.range(0.6, 1), size),
          axis: new THREE.Vector3(dr.range(-1, 1), dr.range(-1, 1), dr.range(-1, 1)).normalize(),
          spin: dr.sign() * (kind === 0 ? dr.range(6, 14) : dr.range(3, 9)),
          q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(dr.range(-0.4, 0.4), dr.range(-0.4, 0.4), dr.range(0, 6.283))),
          // flakes and grit lie flat on the water at last
          qF: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + dr.range(-0.15, 0.15), 0, dr.range(0, 6.283))),
          rest: kind === 0 ? wl - size * dr.range(0.05, 0.3) : wl + size * 0.15 + 0.001,
          tL: 0, i: 0,
        };
        // when it reaches the water: bisection on its own fall
        let lo = 0, hi = 4;
        for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; if (fallY(c, m) > c.rest + (kind === 0 ? size * 0.3 : 0)) lo = m; else hi = m; }
        c.tL = hi;
        c.i = kind === 0 ? debris.filter((x) => x.kind === 0).length : debris.filter((x) => x.kind !== 0).length;
        debris.push(c);
      }
    }));
    function fallY(c, tau) {
      if (c.kind === 2) { const f = DRAG * (1 - Math.exp(-tau / DRAG)); return c.p0.y + c.v.y * f - FALL * (tau - f); }
      return c.p0.y + c.v.y * tau - 0.5 * G * tau * tau;
    }
    const dP = new THREE.Vector3(), dQ = new THREE.Quaternion(), dQ2 = new THREE.Quaternion(), dS = new THREE.Vector3(), dM = new THREE.Matrix4();
    // where piece c is, tau seconds after it left the wall (Infinity: at rest)
    function placePiece(c, tau) {
      // a piece not yet thrown, or settled, is written once (static always writes)
      const done = tau < 0 ? 1 : tau > c.tL + 0.6 && tau !== Infinity ? 2 : 0;
      if (done && done === c.done) return;
      c.done = done;
      if (tau < 0) { dM.compose(c.p0, c.q0, dS.set(0, 0, 0)); c.mesh.setMatrixAt(c.i, dM); return; }
      const tf = Math.min(tau, c.tL), after = Math.max(0, tau - c.tL);
      const f = c.kind === 2 ? DRAG * (1 - Math.exp(-tf / DRAG)) : tf;
      const glide = DRIFT * (1 - Math.exp(-after / DRIFT));
      dP.set(c.p0.x + c.v.x * (f + glide), fallY(c, tf), c.p0.z + c.v.z * (f + glide));
      if (after > 0) dP.y = lerp(dP.y, c.rest, smooth(0, 0.3, after));
      dQ.setFromAxisAngle(c.axis, c.spin * tf).multiply(c.q0);
      if (c.kind !== 0 && after > 0) dQ.slerp(c.qF, smooth(0, 0.5, after));
      kit.keepOut(dP, c.size * 0.9);
      dM.compose(dP, dQ, c.kind === 2 ? dS.setScalar(c.size) : c.sc);
      c.mesh.setMatrixAt(c.i, dM);
    }
    function setDebris(t, rest) {
      for (const c of debris) placePiece(c, rest ? Infinity : t - c.b.at - c.dl);
      shards.instanceMatrix.needsUpdate = grit.instanceMatrix.needsUpdate = true;
    }
    const holeP = new THREE.Vector3();
    // where a tentacle's crawl is against the lip: 0 before it, 1 stopped on it, 2 over it
    const lipState = (arm, mt) => {
      const L = inLen(arm) + arm.out, free = freeOf(arm, mt), at0 = inLen(arm) + 0.03;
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
    const heard = { t: -1e9, last: null, minor: -1e9, yank: -1e9, big: -1e9, wall: -1e9 };
    let probe = {};
    root.userData.probe = () => probe;
    // the parts, for the motion lab and tools/motion/: each one's probes in horror units, with the
    // thickness there (a tentacle's control points; the pupil; the lids' front edges)
    root.userData.parts = [
      ...arms.map((arm, i) => ({ name: `tentacle ${i + 1}${arm.hinge ? ' (hinge)' : ''}`, objects: [arm.m, arm.suckers],
        probe: () => arm.pts.map((p, k) => [p.x, p.y, p.z, radAt(arm, k)]) })),
      ...theEye.parts(root),
    ];
    return {
      root,
      update(s) {
        const live = 1 - M.ease.creep(s.settle);
        const t = s.phase === 'static' ? 0 : s.t;
        const mt = motionTime(t);
        // draw back in over the first two thirds of the settle, at an even speed, then curl up over the last third
        const back = M.ease.creep(s.settle / 0.62);
        const uncurl = 1 - M.ease.creep((s.settle - 0.6) / 0.4);
        const states = arms.map((arm, i) => poseArm(arm, i, t, mt, back, uncurl));
        // driven back into the wall at each break: the eye and the roots, most at the root
        const slam = slamAt(t) * live;
        if (slam > 0) for (const arm of arms) for (let k = 0; k < POINTS; k++) {
          const w = Math.max(0, 1 - k / (POINTS - 1) / 0.45);
          arm.pts[k].z -= slam * w * w;
        }
        setDamage(s.phase === 'static' ? Infinity : t);
        setDebris(t, s.phase === 'static');
        separate(uncurl);
        for (const arm of arms) setArm(arm, uncurl, mts0(t, uncurl, mt));
        setWebs(s.phase === 'static' ? 0 : uncurl);
        // The eye cracks open before anything else moves, and stares straight out, never quite still:
        // it drifts and makes tiny jumps (motion.fixate). It does not follow the tentacles. When they
        // jump it is suddenly looking past you, over your left shoulder; after that it fixes, jumps,
        // fixes, on small seeded glances, and comes back to you in a snap.
        const [yaw, pitch] = gaze(t);
        const roving = t >= JUMPED + 0.6 && t < 4.55;
        theEye.setGaze(yaw * live, -pitch * live);
        // the slit pupil narrows in one cut when they jump, and stays narrow
        theEye.setPupil(lerp(0.22, lerp(0.22, 0.05, M.snap(t, JUMPED, 0.05, 2)), live));
        const lids = lidOpen(t), open = lerp(0.5, lids, live);
        theEye.setLids(open);
        eye.scale.setScalar(lerp(0.85, 1, live));
        // the eye rides the body's heave, on smooth time
        const mb = motionTime(t - LAG), hv = M.heave(mb, 3, 1.9) - 0.5, hv2 = M.heave(mb, 4, 2.7) - 0.5;
        eye.position.set(0.014 * hv2 * live, 0.018 * hv * live, backZ + 0.08 + 0.02 * hv * live - slam);
        const a0 = arms.find((a) => a.hinge && a.sn < 0), a3 = arms[3];
        const es = theEye.state();
        probe = { mt, eyeYaw: es.yaw, lid: es.upper, pupil: es.pupil, shove: shove(t),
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
          // the wall going: a thud as it breaks (the dead stop's and the shove's are above), then the plaster
          // trickling down; each shard that reaches the water rings it
          for (let i = 0; i < BREAKS.length; i++) {
            const b = BREAKS[i];
            holeP.set(b.x, b.y, wallZ);
            if (i === 0 && crossed(b.at)) cue('thud', { p: holeP, strength: 0.3, bulk: 0.9 });
            if (crossed(b.at)) heard.wall = t;   // the thud covers whatever else lands on that frame
            if (crossed(b.at + 0.08)) cue('crumble', { p: holeP, strength: 0.25 + 0.15 * i, bulk: 0.4 + 0.2 * i });
          }
          for (const c of debris) {
            if (c.kind !== 0 || !crossed(c.b.at + c.dl + c.tL)) continue;
            kit.interior?.touch(holeP.set(c.p0.x + c.v.x * c.tL, wl, c.p0.z + c.v.z * c.tL), 0.25 + 6 * c.size, c.size);
          }
          if (Math.floor(back * 6) > Math.floor(L.back * 6)) cue('tick', { p: eye.position, strength: 0.12, bulk: 0.3 });
          arms.forEach((arm, i) => {
            const a = now.arms[i], b = L.arms[i], tipP = arm.pts[POINTS - 1];
            // a yank: the value jumps from rest
            if (Math.abs(a.jerk) - Math.abs(b.jerk) > 0.02 && !b.yanking && t - heard.yank > 0.3) { cue('snap', { p: tipP, strength: 0.25 + 2.5 * Math.abs(a.jerk), bulk: 0.3 }); a.cued = t; heard.yank = t; }
            a.yanking = Math.abs(a.jerk) - Math.abs(b.jerk) > 0.005;
            // a big jump of the arm as the camera sees it (the flop over the lip, the jump, the shove's
            // release, a fast whip): heard once, as it starts. Measured across the face (the camera looks
            // straight in) against the arm's own usual step, a slow average of its moving frames.
            let jump = 0;
            for (let k = 1; k < POINTS; k++) jump = Math.max(jump, Math.hypot(arm.pts[k].x - arm.last[k].x, arm.pts[k].y - arm.last[k].y));
            a.cued ??= b.cued;
            a.usual = b.usual === undefined ? 0.008 : jump > 0.002 ? b.usual + (jump - b.usual) * 0.02 : b.usual;
            if (a.lip === 2 && b.lip !== 2) arm.overAt = t;
            // two ways to be heard: a step far over the arm's usual (a jolt), or a smooth swing that gets
            // fast enough to read as a smear (a wet swish as it passes the speed, not a knock)
            a.fast = jump > Math.max(0.034, 5.5 * b.usual);
            a.swing = jump > 0.052;
            const jolt = a.fast && !b.fast, swish = a.swing && !b.swing;
            if (s.settle === 0 && (jolt || swish) && !(t - (a.cued ?? -1) < 0.1) && t - heard.big > 4 / 60 && t - heard.wall > 0.1) {
              const landed = t - (arm.overAt ?? -1) < 0.25;   // just over the lip: the wet slap of landing
              if (jolt) cue(landed ? 'wet' : 'tick', { p: tipP, strength: Math.min(0.5, 0.15 + jump * 4), bulk: landed ? 0.4 : 0.35 }, true);
              else cue('wet', { p: tipP, strength: 0.18, bulk: 0.25 }, true);
              a.cued = t; heard.big = heard.minor = t;
            }
            // dragged along the boards
            if (arm.hinge && states[i].hug > 0.05 && Math.abs(a.total - b.total) > 1e-4) cue('scrape', { p: arm.pts[6], strength: 0.12 + 0.3 * states[i].shoving, bulk: 0.5 });
          });
        }
        if (t < heard.t) heard.minor = heard.yank = heard.big = heard.wall = -1e9;   // replayed from the start
        heard.t = t; heard.last = now;
        for (const arm of arms) for (let k = 0; k < POINTS; k++) arm.last[k].copy(arm.pts[k]);
      },

      // Posed from the static form every frame, so it settles back to it exactly.
      look(s) {
        const p = s.pointer;
        const yaw = Math.max(-0.55, Math.min(0.55, Math.atan2(p.x - eyeAt.x, p.z - eyeAt.z)));
        const pitch = Math.max(-0.45, Math.min(0.45, Math.atan2(p.y - eyeAt.y, Math.hypot(p.x - eyeAt.x, p.z - eyeAt.z))));
        const g = eyeAim.update(yaw, pitch, s);
        theEye.setGaze(g.yaw, g.pitch);
        // it opens a little further and the pupil widens as it fixes on you
        theEye.setLids(0.5 + 0.2 * s.wake);
        theEye.setPupil(0.22 + 0.2 * s.wake);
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
          arm.gir = 1;
          setArm(arm, 0, 0);
        }
        setWebs(0);
      },
    };
  },
};
