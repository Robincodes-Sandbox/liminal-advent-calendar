/* Day 17: the hole. A black sphere swells out of the door and hangs in front of the box. Specks of
 * light lift off the face of the calendar and are pulled into an accretion disc round it, hot amber
 * at the inner edge, red further out, spiralling in faster as they fall. A thin ring of light
 * circles the sphere where the disc's far side would bend round it, and two faint jets stream from
 * its poles. The dust is moved on the GPU: every speck's orbit is a closed-form function of time in
 * the vertex shader, so the CPU only sets three uniforms a frame. Static form: a small dark marble
 * hanging in the box inside a thin dull ring. */
import { attribute, uniform, float, vec3, sin, cos, fract, mix, smoothstep, clamp, abs, inverseSqrt, luminance, color } from 'three/tsl';

const DISC = 2200, HALO = 520, JETS = 320;
const R_IN = 0.36, R_OUT = 1.02;
const INFLOW = 0.15;   // disc phase per second: how fast specks fall inwards
const KEPLER = 1.35;   // angular speed is KEPLER / r^1.5
const TILT = 0.3;      // the disc is seen nearly edge on, a little from above

export default {
  name: 'The hole',
  presentFor: 4.4,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp } = kit;
    const r = kit.rng(1717);
    const root = new THREE.Group();
    const U = kit.uniforms;

    // the sphere and its ring
    const holeMat = kit.mat(PALETTE.ink, { rough: 0.95 });
    const hole = kit.mesh(new THREE.SphereGeometry(1, 56, 36), holeMat);
    const ringMat = kit.mat(PALETTE.amber, { rough: 0.5 });
    const uGlow = uniform(0);
    ringMat.emissiveNode = color(PALETTE.amber).mul(uGlow).mul(float(1).sub(U.grey));
    const ring = kit.mesh(new THREE.TorusGeometry(1, 0.032, 10, 128), ringMat);
    ring.castShadow = false;
    const halo = new THREE.Group();
    halo.add(ring);
    root.add(hole, halo);

    // The dust: one geometry, a small tetrahedron per speck. Each corner carries the speck's seeds;
    // the vertex shader places the speck from them and the time.
    const N = DISC + HALO + JETS;
    const tet = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]];
    const faces = [[0, 1, 2], [0, 3, 1], [0, 2, 3], [1, 3, 2]];
    const off = new Float32Array(N * 12 * 3), seed = new Float32Array(N * 12 * 4), aux = new Float32Array(N * 12 * 4);
    const scat = new Float32Array(N * 12 * 3), col = new Float32Array(N * 12 * 3);
    const cIn = new THREE.Color(PALETTE.bone), cMid = new THREE.Color(PALETTE.amber), cOut = new THREE.Color(PALETTE.red), cJet = new THREE.Color(PALETTE.blue);
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const kind = i < DISC ? 0 : i < DISC + HALO ? 1 : 2;
      const f0 = r(), a0 = r.range(0, Math.PI * 2);
      const sz = kind === 0 ? r.range(0.008, 0.017) : kind === 1 ? r.range(0.009, 0.015) : r.range(0.006, 0.012);
      const jit = r.range(-1, 1), delay = r.range(0.12, 1.5);
      // where it starts: a speck on the face of the calendar round the door
      const sx = r.range(-1.5, 1.5), sy = r.range(-1.4, 1.4), sz0 = r.range(-0.8, -0.72);
      if (kind === 0) {
        // hot near the hole, cooler out; a few bone specks all through
        const t = r();
        if (r() < 0.15) c.copy(cIn); else if (t < 0.45) c.copy(cMid); else c.copy(cOut);
      } else if (kind === 1) c.copy(r() < 0.6 ? cMid : cIn);
      else c.copy(r() < 0.5 ? cJet : cIn);
      const bone = kind === 0 && c.equals(cIn) ? 1 : 0, sp = r.sign();
      for (let f = 0; f < 4; f++) for (let v = 0; v < 3; v++) {
        const o = i * 12 + f * 3 + v, corner = tet[faces[f][v]];
        off.set(corner.map((x) => x * 0.6), o * 3);
        seed.set([f0, a0, kind, sz], o * 4);
        aux.set([jit, delay, bone, sp], o * 4);
        scat.set([sx, sy, sz0], o * 3);
        col.set([c.r, c.g, c.b], o * 3);
      }
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(off, 3));
    dg.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    dg.setAttribute('aux', new THREE.BufferAttribute(aux, 4));
    dg.setAttribute('scat', new THREE.BufferAttribute(scat, 3));
    dg.setAttribute('dcol', new THREE.BufferAttribute(col, 3));

    const uT = uniform(0), uLive = uniform(1), uR = uniform(0.3);
    const S = attribute('seed', 'vec4'), A = attribute('aux', 'vec4');
    const P0 = attribute('position', 'vec3'), SC = attribute('scat', 'vec3'), C = attribute('dcol', 'vec3');
    const w0 = clamp(float(1).sub(S.z), 0, 1), w1 = clamp(float(1).sub(abs(S.z.sub(1))), 0, 1), w2 = clamp(S.z.sub(1), 0, 1);
    // disc: falls from R_OUT to R_IN over its life; the angle is the closed-form integral of a
    // Kepler orbit for that fall, so it spirals in, faster near the hole
    const phi = fract(S.x.sub(uT.mul(INFLOW)));
    const rho = mix(float(R_IN), float(R_OUT), phi);
    const th = S.y.add(inverseSqrt(rho).mul((2 * KEPLER) / (INFLOW * (R_OUT - R_IN))));
    const dy = A.x.mul(mix(float(0.012), float(0.07), phi));
    const disc = vec3(cos(th).mul(rho), dy, sin(th).mul(rho));
    const ct = Math.cos(TILT), st = Math.sin(TILT);
    const tilt = (p) => vec3(p.x, p.y.mul(ct).sub(p.z.mul(st)), p.y.mul(st).add(p.z.mul(ct)));
    // halo: the far side of the disc, bent round the sphere into a ring facing the viewer
    const hth = S.y.add(uT.mul(2.2));
    const hr = uR.mul(A.x.mul(0.12).add(1.42));
    const haloP = vec3(cos(hth).mul(hr), sin(hth).mul(hr).mul(0.92), float(0.02));
    // jets: out of the poles along the disc's axis, widening
    const jphi = fract(S.x.add(uT.mul(0.55)));
    const jy = A.w.mul(uR.mul(0.9).add(jphi.mul(1.0)));
    const jet = vec3(cos(S.y).mul(jphi).mul(0.09).mul(A.x.add(1.2)), jy, sin(S.y).mul(jphi).mul(0.09));
    const orbit = tilt(disc).mul(w0).add(haloP.mul(w1)).add(tilt(jet).mul(w2));
    // lifted off the calendar face and pulled in, one by one; swallowed as it settles
    const gather = smoothstep(A.y, A.y.add(0.75), uT);
    const p = mix(SC, orbit, gather.mul(gather)).mul(uLive);
    const edge = mix(float(1), smoothstep(0, 0.08, phi).mul(smoothstep(1, 0.9, phi)), w0).mul(mix(float(1), smoothstep(1, 0.7, jphi), w2));
    const appear = smoothstep(A.y.sub(0.3), A.y, uT);
    const size = S.w.mul(edge).mul(appear).mul(uLive).mul(mix(float(1), float(1.6), w0.mul(float(1).sub(phi))));
    const dustMat = kit.mat(PALETTE.amber, { rough: 0.6, flat: true });
    dustMat.positionNode = p.add(P0.mul(size));
    // the disc is banded by how far in a speck has fallen: amber inside, red out; bone specks stay bone
    const band = mix(color(PALETTE.amber), color(PALETTE.red), smoothstep(0.2, 0.75, phi));
    const dc = mix(C, band, w0.mul(float(1).sub(A.z)));
    const l = luminance(dc);
    dustMat.colorNode = mix(dc, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), U.grey);
    const heat = mix(float(1.2), float(0.3).add(float(1.4).mul(float(1).sub(phi))), w0);
    dustMat.emissiveNode = dc.mul(heat).mul(float(1).sub(U.grey)).mul(uLive);
    const dust = new THREE.Mesh(dg, dustMat);
    dust.frustumCulled = false; dust.castShadow = false; dust.receiveShadow = false;
    const disk = new THREE.Group();
    disk.add(dust);
    root.add(disk);

    const cLive = new THREE.Vector3(), cStatic = new THREE.Vector3(0.02, 0.02, -0.64), centre = new THREE.Vector3();
    const qStatic = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, 0.35, 0));
    const qLive = new THREE.Quaternion(), qRing = new THREE.Quaternion(), eu = new THREE.Euler();
    const look = new THREE.Vector3(), mL = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);

    return {
      root,
      update(s) {
        const live = 1 - ease.inOutCubic(s.settle);
        const t = s.phase === 'static' ? 0 : s.t;

        // swells and lunges out of the door in half a second, then hangs, drifting
        const out = ease.outBack(clamp01(t / 0.5), 1.4);
        cLive.set(0.04 + Math.sin(t * 0.9) * 0.04, 0.06 + Math.sin(t * 1.3) * 0.03, lerp(-0.6, 0.78, out));
        centre.lerpVectors(cStatic, cLive, live);
        // hungrier as it goes: a slow swell, a gulp near the end
        const gulp = Math.exp(-Math.pow((t - 3.7) / 0.12, 2));
        const R = lerp(0.12, 0.3 * out * (1 + 0.06 * smooth(1, 3.5, t) + 0.08 * gulp), live);
        hole.position.copy(centre);
        hole.scale.setScalar(R);

        // the ring faces the viewer while alive; tipped over in the box at rest
        look.set(0.4, 0.2, 7).sub(centre).normalize();
        mL.lookAt(look.set(0, 0, 0), look.set(0.4, 0.2, 7).sub(centre), Y);
        qLive.setFromRotationMatrix(mL);
        // lookAt points -z at the target; turn round so the ring's +z faces it
        qLive.multiply(qRing.setFromAxisAngle(Y, Math.PI));
        halo.quaternion.slerpQuaternions(qStatic, qLive, live);
        halo.position.copy(centre);
        const rr = R * lerp(1.45, 1.3 + 0.03 * Math.sin(t * 6), live);
        ring.scale.setScalar(rr);
        uGlow.value = live * (smooth(0.1, 0.6, t) * (1.6 + 0.5 * Math.sin(t * 7)) + 3 * gulp + 2.5 * Math.exp(-Math.pow((t - 0.45) / 0.1, 2)));

        disk.position.copy(centre);
        eu.set(0, -0.15 + Math.sin(t * 0.5) * 0.05, Math.sin(t * 0.7) * 0.04);
        disk.quaternion.setFromEuler(eu);
        uT.value = t; uLive.value = live; uR.value = R;
        disk.visible = live > 0.001;
      },
    };
  },
};
