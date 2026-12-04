/* Day 21: the choir. A rose window of small red hoods rises out of the door, three rings of them
 * round a taller one in the middle, every hood facing out with its tip pointing away from the
 * centre. The hoods part, featureless dark faces show, and round mouths open on an amber glow and
 * sing in waves that run round each ring, the rings turning against each other while rings of
 * sound spread out from the middle.
 * Static form: the rose shrunk back into the cavity, every hood drawn shut and bowed. */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RINGS = [
  { n: 12, r: 0.66, size: 0.135, z: 0.0, spin: 0.22, beat: 5.0, wave: 2 },
  { n: 9, r: 0.44, size: 0.12, z: 0.09, spin: -0.3, beat: 6.3, wave: -1 },
  { n: 6, r: 0.24, size: 0.105, z: 0.17, spin: 0.42, beat: 7.6, wave: 1 },
];
const WAVES = 6;

export default {
  name: 'The choir',
  presentFor: 4.4,

  build(kit) {
    const { THREE, PALETTE, ease, clamp01, lerp, smooth } = kit;
    const r = kit.rng(2121);
    const root = new THREE.Group();
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

    // one figure, in its own units: hood rim at y = 0, the face at y = 0.55, tip at y = 1.45
    const OPEN = 0.86;   // half the hood's front opening, radians
    const hoodProfile = [[0.5, -0.02], [0.58, 0.22], [0.61, 0.52], [0.57, 0.84], [0.45, 1.06], [0.28, 1.2], [0.12, 1.31], [0.0, 1.4]].map(([x, y]) => new THREE.Vector2(x, y));
    const hoodGeo = new THREE.LatheGeometry(hoodProfile, 22, OPEN, Math.PI * 2 - 2 * OPEN);
    const flapGeo = new THREE.LatheGeometry(hoodProfile.map((p) => p.clone().multiplyScalar(0.975)), 6, OPEN, OPEN);
    const robeGeo = new THREE.LatheGeometry([[0.0, -0.75], [0.62, -0.72], [0.66, -0.55], [0.56, -0.3], [0.45, -0.05], [0.42, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
    const faceGeo = new THREE.SphereGeometry(0.44, 18, 14); faceGeo.scale(1, 1.05, 0.74); faceGeo.translate(0, 0.56, 0);
    const lipGeo = new THREE.TorusGeometry(0.17, 0.045, 8, 22);
    const glowGeo = new THREE.CircleGeometry(0.17, 22);
    const beadGeo = new THREE.IcosahedronGeometry(0.07, 1); beadGeo.translate(0, 1.5, 0);

    const redDark = kit.mat(PALETTE.redDark, { rough: 0.8, side: 'double' });
    const hoodIn = kit.mat(PALETTE.red, { rough: 0.78, side: 'double', print: 'rows', printScale: 14 });
    const ink = kit.mat(PALETTE.ink, { rough: 0.55 });
    const bone = kit.mat(PALETTE.bone, { rough: 0.45 });
    const glow = kit.mat(PALETTE.amber, { rough: 0.5, emissive: 1.6 });
    const waveMat = kit.mat(PALETTE.amber, { rough: 0.6, emissive: 0.2, transient: true });

    // every singer, in ring order, then the conductor in the middle
    const singers = [];
    RINGS.forEach((ring, k) => {
      for (let i = 0; i < ring.n; i++) singers.push({ k, i, a0: (i / ring.n) * Math.PI * 2 + k * 0.4, size: ring.size * r.range(0.93, 1.07), jitter: r.range(-0.15, 0.15), delay: 0.12 + k * 0.1 + (i / ring.n) * 0.25 });
    });
    singers.push({ k: 3, i: 0, a0: Math.PI / 2, size: 0.2, jitter: 0, delay: 0.05 });
    const N = singers.length;

    const formation = new THREE.Group();
    root.add(formation);
    const hoods = kit.instanced(hoodGeo, hoodIn, N);
    const flaps = kit.instanced(flapGeo, redDark, N * 2);
    const robes = kit.instanced(robeGeo, redDark, N);
    const faces = kit.instanced(faceGeo, ink, N);
    const lips = kit.instanced(lipGeo, bone, N);
    const glows = kit.instanced(glowGeo, glow, N);
    const beads = kit.instanced(beadGeo, bone, N);
    for (const m of [hoods, flaps, robes, faces, lips, glows, beads]) { m.frustumCulled = false; formation.add(m); }

    // the hoops the rings stand on, merged into one mesh; they turn with nothing so they never need moving
    const hoopGeos = RINGS.map((ring) => { const g = new THREE.TorusGeometry(ring.r - ring.size * 0.95, 0.011, 6, 96); g.translate(0, 0, ring.z - 0.01); return g; });
    const beadRing = [];
    RINGS.forEach((ring) => {
      for (let i = 0; i < ring.n * 2; i++) {
        const a = (i / (ring.n * 2)) * Math.PI * 2, rr = ring.r - ring.size * 0.95;
        const g = new THREE.SphereGeometry(i % 2 ? 0.012 : 0.02, 8, 6); g.translate(Math.cos(a) * rr, Math.sin(a) * rr, ring.z - 0.01);
        beadRing.push(g);
      }
    });
    const hoops = kit.mesh(mergeGeometries([...hoopGeos, ...beadRing]), bone);
    formation.add(hoops);

    // rings of sound spreading out from the middle
    const waves = kit.instanced(new THREE.TorusGeometry(1, 0.0055, 6, 96), waveMat, WAVES);
    waves.frustumCulled = false;
    root.add(waves);

    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qb = new THREE.Quaternion(), sc = V(), p = V(), off = V();
    const zAxis = V(0, 0, 1), xAxis = V(1, 0, 0), yAxis = V(0, 1, 0);
    const local = new THREE.Matrix4(), part = new THREE.Matrix4();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);

    // place one part of a figure: the figure's matrix times a local offset, rotation and scale
    const put = (mesh, idx, fig, x, y, z, sx, sy, sz, ry = 0) => {
      q.setFromAxisAngle(yAxis, ry);
      part.compose(p.set(x, y, z), q, sc.set(sx, sy, sz));
      mesh.setMatrixAt(idx, local.multiplyMatrices(fig, part));
    };
    const fig = new THREE.Matrix4();

    return {
      root,
      update(s) {
        const live = 1 - ease.inOutCubic(s.settle);
        const stat = s.settle >= 1;
        const t = stat ? 0 : s.t;

        // the rose rises out of the door and opens; it shrinks back into the cavity to settle
        const rise = ease.outBack(clamp01(t / 0.6), 1.25);
        formation.position.set(
          Math.sin(t * 0.9) * 0.05 * live,
          lerp(-0.03, 0.08 + Math.sin(t * 1.4) * 0.03, live),
          lerp(-0.62, lerp(-0.4, 0.95, rise), live),
        );
        formation.rotation.set(lerp(0.0, -0.12 + Math.sin(t * 0.7) * 0.08, live), lerp(0.0, 0.22 + Math.sin(t * 0.5) * 0.12, live), 0);
        formation.scale.setScalar(lerp(0.6, lerp(0.35, 1, rise), live));

        let idx = 0;
        for (const f of singers) {
          const ring = RINGS[f.k] || { r: 0, size: f.size, z: 0.24, spin: 0, beat: 2.2, wave: 0 };
          const appear = ease.outBack(clamp01((t - f.delay) / 0.45), 1.6);
          const openR = lerp(0.72, appear, live);                   // how far the ring has spread
          const a = f.a0 + ring.spin * t * live + (f.k < 3 ? 0.12 * (1 - openR) : 0);
          const rad = ring.r * openR;
          // singing: a wave running round the ring, plus a slower breath
          const ph = t * ring.beat - ring.wave * f.a0 + f.jitter;
          const sing = smooth(0.35, 0.9, t - f.delay) * live;
          const mouth = f.k === 3
            ? lerp(0.15, 0.55 + 0.6 * Math.max(0, Math.sin(t * 2.2)), sing)
            : lerp(0.15, 0.35 + 0.75 * Math.max(0, Math.sin(ph)), sing);
          const hoodOpen = clamp01((t - f.delay - 0.15) / 0.3) * live;
          const bow = lerp(0.85, 0.18 * (1 - Math.max(0, Math.sin(ph))) - 0.1, live);
          const sway = Math.sin(ph * 0.5) * 0.12 * sing;
          const size = f.size * lerp(1, appear, live);

          // figure frame: tip pointing out from the centre, facing the viewer, bowed and swaying
          q.setFromAxisAngle(zAxis, (f.k === 3 ? 0 : a - Math.PI / 2) + sway);
          qb.setFromAxisAngle(xAxis, bow);
          q.multiply(qb);
          off.set(Math.cos(a) * rad, Math.sin(a) * rad, ring.z + mouth * 0.012);
          fig.compose(off, q, sc.set(size, size * (f.k === 3 ? 1.25 : 1), size));

          put(hoods, idx, fig, 0, 0, 0, 1, 1, 1);
          put(robes, idx, fig, 0, 0, 0, 1, 1, 1);
          const shut = OPEN * (1 - hoodOpen);
          put(flaps, idx * 2, fig, 0, 0, 0, 1, 1, 1, -shut);
          put(flaps, idx * 2 + 1, fig, 0, 0, 0, -1, 1, 1, shut);
          const faceIn = lerp(-0.08, 0, hoodOpen);
          put(faces, idx, fig, 0, 0, faceIn, 1, 1, 1);
          if (mouth > 0.16 || hoodOpen > 0.02) {
            put(lips, idx, fig, 0, 0.5, 0.34 + faceIn, 1, mouth, 1);
            put(glows, idx, fig, 0, 0.5, 0.336 + faceIn, 0.95, mouth * 0.95, 1);
          } else { lips.setMatrixAt(idx, zero); glows.setMatrixAt(idx, zero); }
          put(beads, idx, fig, 0, 0, 0, 1, 1, 1);
          idx++;
        }
        for (const m of [hoods, flaps, robes, faces, lips, glows, beads]) m.instanceMatrix.needsUpdate = true;
        hoops.scale.setScalar(lerp(0.72, rise, live));

        // sound: a ring leaves the middle on every beat and spreads past the choir
        waves.visible = !stat;
        if (waves.visible) {
          for (let i = 0; i < WAVES; i++) {
            const age = ((t - 0.7 - i * 0.55) % (WAVES * 0.55) + WAVES * 0.55) % (WAVES * 0.55);
            const born = t - 0.7 - i * 0.55 >= 0;
            if (!born || age > 1.6) { waves.setMatrixAt(i, zero); continue; }
            const k = age / 1.6, rr = lerp(0.15, 1.45, ease.outCubic(k)) * (1 - 0.6 * s.settle);
            q.setFromAxisAngle(xAxis, Math.sin(i * 1.7) * 0.15);
            m4.compose(p.set(formation.position.x, formation.position.y, formation.position.z + 0.3 + k * 0.25), q, sc.set(rr, rr, rr * (1 - k) * 2 + 0.2));
            waves.setMatrixAt(i, m4);
          }
          waves.instanceMatrix.needsUpdate = true;
        }
      },
    };
  },
};
