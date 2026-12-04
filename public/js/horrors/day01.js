/* Day 1: a knot of tentacles round an eye. The eye opens first, already looking at you. Then the
 * tentacles feel their way out of the opening, slowly, and lay themselves over the front of the
 * calendar. Everything stops for a beat; then, in a few frames, every tentacle is somewhere else.
 * They carry on as if nothing happened, and draw back in the way they came.
 * Static form: seven short coiled stubs round an eye that stays half open.
 * Woken by the pointer: the eye turns to it and opens a little further, and the stubs lean after it. */

const COUNT = 7;
const POINTS = 14;       // control points per tentacle
const SUCKERS = 9;       // per tentacle

// The tentacles' own clock: slow, then held still, then a jump, then slow again.
const HOLD_AT = 2.15, HOLD_FOR = 0.75, JUMP = 1.4, JUMP_TIME = 0.07;
function motionTime(t) {
  if (t < HOLD_AT) return t;
  if (t < HOLD_AT + HOLD_FOR) return HOLD_AT;
  const after = t - HOLD_AT - HOLD_FOR;
  // three or four frames of stepped movement, not an ease
  const jump = after < JUMP_TIME ? Math.floor((after / JUMP_TIME) * 3) / 3 : 1;
  return HOLD_AT + JUMP * jump + after * 0.6;
}

export default {
  name: 'The knot',
  presentFor: 4.8,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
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
        delay: r.range(0.35, 1.1),
        lift: r.range(0.18, 0.3),
        curl: r.sign() * r.range(0.5, 0.7),
        pts: Array.from({ length: POINTS }, () => new THREE.Vector3()),
        coil: Array.from({ length: POINTS }, () => new THREE.Vector3()),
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
    // swaying in the plane of the face, the tip lifting off it to feel the air.
    const inLen = (arm) => arm.base.distanceTo(arm.rim);
    function livePoint(arm, sAlong, mt, v) {
      const L1 = inLen(arm);
      if (sAlong <= L1) return v.lerpVectors(arm.base, arm.rim, sAlong / L1);
      const o = sAlong - L1, f = o / arm.out;
      const sway = Math.sin(mt * arm.speed - o * 3.2 + arm.phase) * 0.16 * f;
      const x = arm.rim.x + arm.c * o - arm.sn * sway;
      const y = arm.rim.y + arm.sn * o + arm.c * sway;
      const lift = arm.lift * smooth(0.55, 1, f) * (0.6 + 0.4 * Math.sin(mt * arm.speed * 0.7 + arm.phase));
      return v.set(x, y, arm.thick + 0.012 + lift);
    }

    // `back` draws the tentacle in along its own path (over the lip, then down its line to the root);
    // only once it is all inside does it curl into its stub, `live` going from 1 to 0.
    function poseArm(arm, t, mt, back, live) {
      const reach = ease.inOutCubic(clamp01((t - arm.delay) / 2.0)) * (1 - back);
      const total = (inLen(arm) + arm.out) * lerp(0.08, 1, reach);
      for (let k = 0; k < POINTS; k++) {
        livePoint(arm, (k / (POINTS - 1)) * total, mt, at);
        arm.pts[k].lerpVectors(arm.coil[k], at, live);
      }
      // never through the walls, the face or the door
      for (let k = 1; k < POINTS; k++) kit.keepOut(arm.pts[k], arm.radius(k / (POINTS - 1)) + 0.01);
      arm.m.setPoints(arm.pts);
      placeSuckers(arm);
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

    return {
      root,
      update(s) {
        const live = 1 - ease.inOutCubic(s.settle);
        const t = s.phase === 'static' ? 0 : s.t;
        const mt = motionTime(t);
        // draw back in over the first two thirds of the settle, curl up over the last third
        const back = ease.inOutCubic(clamp01(s.settle / 0.62));
        const uncurl = 1 - ease.inOutCubic(clamp01((s.settle - 0.6) / 0.4));
        for (const arm of arms) poseArm(arm, t, mt, back, uncurl);
        // The eye opens slowly before anything else moves, and looks straight out. When the
        // tentacles jump it is suddenly looking past you, over your left shoulder, for a moment.
        const opened = smooth(0.0, 0.9, t);
        const away = t > HOLD_AT + HOLD_FOR && t < HOLD_AT + HOLD_FOR + 0.9 ? 1 : 0;
        look.rotation.y = -0.38 * away * live;
        look.rotation.x = 0.12 * away * live;
        const open = lerp(0.5, lerp(0.15, 0.9, opened), live);
        lidTop.rotation.x = -open * 0.75;
        lidBot.rotation.x = Math.PI + open * 0.75;
        eye.scale.setScalar(lerp(0.85, 1, live));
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
            if (k > 0) kit.keepOut(arm.pts[k], arm.radius(k / (POINTS - 1)) + 0.01);
          }
          arm.m.setPoints(arm.pts);
          placeSuckers(arm);
        }
      },
    };
  },
};
