/* Day 1: a knot of tentacles behind the door. They shoot out of the opening, flail and slap the
 * air for a few seconds, then draw back in and curl up around the small eye they grow from.
 * Static form: seven short coiled stubs around a closed-ish eye, all inside the cavity. */

const COUNT = 7;
const POINTS = 14;       // control points per tentacle
const SUCKERS = 9;       // per tentacle

export default {
  name: 'The knot',
  presentFor: 4.2,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp, cavity } = kit;
    const r = kit.rng(101);
    const root = new THREE.Group();

    const backZ = -cavity.d * 0.82;
    const body = kit.mat(PALETTE.purple, { rough: 0.62, print: 'dots', printScale: 22 });
    const sucker = kit.mat(PALETTE.bone, { rough: 0.7 });
    const tip = kit.mat(kit.tint(PALETTE.purple, 0.25), { rough: 0.6 });

    // The eye the tentacles grow from: bone sclera, amber iris that glows, ink pupil, two lids.
    const eye = new THREE.Group();
    eye.position.set(0, 0, backZ + 0.08);
    const sclera = kit.mesh(new THREE.SphereGeometry(0.15, 32, 24), kit.mat(PALETTE.bone, { rough: 0.35 }));
    const iris = kit.mesh(new THREE.CircleGeometry(0.085, 32), kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.9 }));
    iris.position.z = 0.1485;
    const pupil = kit.mesh(new THREE.CircleGeometry(0.038, 24), kit.mat(PALETTE.ink, { rough: 0.3 }));
    pupil.position.z = 0.1495;
    const look = new THREE.Group();
    look.add(sclera, iris, pupil);
    const lidMat = kit.mat(kit.shade(PALETTE.purple, 0.15), { rough: 0.7, side: 'double' });
    const lidGeo = new THREE.SphereGeometry(0.162, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const lidTop = kit.mesh(lidGeo, lidMat), lidBot = kit.mesh(lidGeo, lidMat);
    lidBot.rotation.x = Math.PI;
    eye.add(look, lidTop, lidBot);
    root.add(eye);

    // Tentacles: each with its own root on a ring round the eye, its own rhythm and side.
    const arms = [];
    for (let i = 0; i < COUNT; i++) {
      const a = (i / COUNT) * Math.PI * 2 + r.range(-0.2, 0.2);
      const thick = r.range(0.055, 0.075);
      const m = kit.tube(i % 3 === 0 ? tip : body, { segments: 48, radial: 12, radius: (s) => thick * Math.pow(1 - s, 0.8) + 0.006 });
      const suckers = kit.instanced(new THREE.CylinderGeometry(1, 0.8, 0.5, 12), sucker, SUCKERS);
      root.add(m, suckers);
      arms.push({
        m, suckers, a,
        base: new THREE.Vector3(Math.cos(a) * 0.17, Math.sin(a) * 0.17, backZ + 0.04),
        len: r.range(2.0, 2.8),
        stub: r.range(0.42, 0.55),
        speed: r.range(5.5, 8.5),
        phase: r.range(0, 6.28),
        delay: r.range(0, 0.25),
        curl: r.sign() * r.range(0.5, 0.7),
        thick,
        pts: Array.from({ length: POINTS }, () => new THREE.Vector3()),
      });
    }

    const dir = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0), out = new THREE.Vector3();

    function poseArm(arm, t, live) {
      // live: 1 while present, 0 at the static form. Everything time-driven is scaled by it.
      const shoot = ease.outBack(clamp01((t - arm.delay) / 0.55), 1.4);
      const length = lerp(arm.stub, arm.len * shoot, live);
      const step = length / (POINTS - 1);
      // heading: out of the door and away from the eye, drooping as it reaches
      let yaw = Math.cos(arm.a) * lerp(0.4, 0.75, live);
      let pitch = Math.sin(arm.a) * lerp(0.4, 0.6, live);
      arm.pts[0].copy(arm.base);
      for (let k = 1; k < POINTS; k++) {
        const f = k / (POINTS - 1);
        const wave = Math.sin(t * arm.speed - k * 0.55 + arm.phase) * 0.32 * f * live;
        const wave2 = Math.cos(t * arm.speed * 0.7 - k * 0.4 + arm.phase * 1.3) * 0.22 * f * live;
        // the coil: strong when static, a lazy curl at the tip when alive
        const coil = arm.curl * (lerp(0.75, 0.12, live) * (0.3 + f));
        yaw += (wave + coil * Math.sin(arm.a + 1.2));
        pitch += (wave2 + coil * Math.cos(arm.a + 1.2)) - 0.035 * f * live;
        dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
        arm.pts[k].copy(arm.pts[k - 1]).addScaledVector(dir, step);
      }
      // keep the static stubs inside the box: pull points back behind the opening
      if (live < 1) for (const v of arm.pts) {
        const lim = lerp(-0.06, 3, live);
        if (v.z > lim) v.z = lim;
        const w = lerp(cavity.w * 0.46, 3, live), h = lerp(cavity.h * 0.46, 3, live);
        v.x = Math.max(-w, Math.min(w, v.x)); v.y = Math.max(-h, Math.min(h, v.y));
      }
      arm.m.setPoints(arm.pts);
      // suckers along the inside of the curl
      for (let s = 0; s < SUCKERS; s++) {
        const u = 0.14 + (s / (SUCKERS - 1)) * 0.66;
        const fr = arm.m.frameAt(u);
        out.copy(fr.n).negate();
        const size = fr.r * 0.42;
        q.setFromUnitVectors(up, out);
        m4.compose(dir.copy(fr.p).addScaledVector(out, fr.r * 0.92), q, sc.set(size, size * 0.6, size));
        arm.suckers.setMatrixAt(s, m4);
      }
      arm.suckers.instanceMatrix.needsUpdate = true;
    }

    return {
      root,
      update(s) {
        const live = 1 - ease.inOutCubic(s.settle);
        const t = s.phase === 'static' ? 0 : s.t;
        for (const arm of arms) poseArm(arm, t, live);
        // the eye darts about while alive and settles half shut
        const dart = live > 0 ? Math.floor(t * 2.2) : 0;
        look.rotation.y = (Math.sin(dart * 12.9898) * 0.45) * live;
        look.rotation.x = (Math.sin(dart * 78.233) * 0.3) * live;
        const blink = live * (Math.abs(Math.sin(t * 1.7)) > 0.97 ? 1 : 0);
        const open = lerp(0.55, 1.05, live) - blink * 0.9;
        lidTop.rotation.x = -open * 0.75;
        lidBot.rotation.x = Math.PI + open * 0.75;
        eye.scale.setScalar(lerp(0.85, 1.15, live) + Math.sin(t * 9) * 0.03 * live);
      },
    };
  },
};
