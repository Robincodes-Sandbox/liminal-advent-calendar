/* Day 14: the neck. A tall door. A small head with too many eyes is already at the top of the
 * cavity when the door opens, every eye on the viewer. It does not look anywhere else. The long
 * green neck carries it slowly out over the calendar, where it holds still; then, between one
 * frame and the next, the head is tipped on its side, and the eyes along the neck are open too.
 * It comes down, slowly, to hang in front of the viewer, head still on its side.
 * Static form: the neck folded up the back wall like a swan's, the head hanging bowed, eyes shut
 * but one. */

const HEAD_EYES = 13;
const HA = 0.165, HB = 0.148, HC = 0.2;   // the head's half-sizes
const NECK_EYES = 6;
const RIDGES = 20;
const FINS = 9;
const CTRL = 8;          // neck control points

/* Five instanced meshes make every eye: sclera, iris cap, slit pupil, two lids. Each eye is
 * placed by a base frame (z out of the eye), a look rotation for the iris and pupil, and the two
 * lid angles (0 shut, about 1 wide open). */
function makeEyes(kit, n, { lid, iris, glow = 0.7, slit = 0.42 }) {
  const { THREE, PALETTE } = kit;
  const irisGeo = new THREE.SphereGeometry(1.012, 28, 4, 0, Math.PI * 2, 0, 0.6); irisGeo.rotateX(Math.PI / 2);
  const pupGeo = new THREE.SphereGeometry(1.03, 20, 3, 0, Math.PI * 2, 0, 0.36); pupGeo.rotateX(Math.PI / 2); pupGeo.scale(slit, 1, 1);
  const lidGeo = new THREE.SphereGeometry(1.08, 26, 9, 0, Math.PI * 2, 0, Math.PI / 2);
  const lidMat = kit.mat(lid, { rough: 0.7, side: 'double' });
  const parts = {
    sclera: kit.instanced(new THREE.SphereGeometry(1, 22, 16), kit.mat(PALETTE.bone, { rough: 0.62 }), n),
    iris: kit.instanced(irisGeo, kit.mat(iris, { rough: 0.4, emissive: glow }), n),
    pupil: kit.instanced(pupGeo, kit.mat(PALETTE.ink, { rough: 0.25 }), n),
    top: kit.instanced(lidGeo, lidMat, n),
    bot: kit.instanced(lidGeo, lidMat, n),
  };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ql = new THREE.Quaternion(), sc = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);
  return {
    meshes: Object.values(parts),
    /** pos, base quaternion, radius, look quaternion (eye-local), lid openness 0..1 */
    set(i, pos, qBase, r, qLook, open) {
      sc.setScalar(Math.max(r, 1e-5));
      m4.compose(pos, qBase, sc); parts.sclera.setMatrixAt(i, m4);
      q.copy(qBase).multiply(qLook);
      m4.compose(pos, q, sc); parts.iris.setMatrixAt(i, m4); parts.pupil.setMatrixAt(i, m4);
      const a = open * 1.0;
      q.copy(qBase).multiply(ql.setFromAxisAngle(X, -a)); m4.compose(pos, q, sc); parts.top.setMatrixAt(i, m4);
      q.copy(qBase).multiply(ql.setFromAxisAngle(X, Math.PI + a * 0.8)); m4.compose(pos, q, sc); parts.bot.setMatrixAt(i, m4);
    },
    commit() { for (const p of Object.values(parts)) p.instanceMatrix.needsUpdate = true; },
  };
}

/* The head's path while present: time, position, roll. The head always faces the viewer; only
 * its roll and place change. Segments ease evenly ('e'), hold, or cut ('c': a stepped jump over
 * three frames, the one jarring beat). */
const KEYS = [
  [0.00, [0.00, -0.62, -0.62], 0.00, 'e'],
  [1.05, [0.04, 0.62, -0.42], 0.00, 'e'],
  [2.05, [0.28, 1.05, 0.92], 0.00, 'e'],
  [2.65, [0.28, 1.05, 0.92], 0.00, 'c'],
  [2.72, [0.33, 1.0, 0.98], 1.15, 'e'],
  [3.30, [0.33, 1.0, 0.98], 1.15, 'e'],
  [4.40, [0.46, 0.46, 2.05], 1.25, 'e'],
  [4.80, [0.46, 0.46, 2.05], 1.25, 'e'],
];
const CUT = 2.65;        // the beat: head tipped, neck eyes open

export default {
  name: 'The neck',
  presentFor: 4.8,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp } = kit;
    const r = kit.rng(1414);
    const root = new THREE.Group();

    const green = PALETTE.green;
    const neckMat = kit.mat(green, { rough: 0.6, print: 'dots', printScale: 26 });
    const headMat = kit.mat(kit.tint(green, 0.08), { rough: 0.55, print: 'dots', printScale: 10 });
    const boneMat = kit.mat(PALETTE.bone, { rough: 0.62 });
    const finMat = kit.mat(PALETTE.bone, { rough: 0.7, side: 'double', print: 'rows', printScale: 7 });

    // The neck: thick at the root, thinning to the head.
    const neckR = (u) => lerp(0.15, 0.074, Math.pow(u, 0.8));
    const neck = kit.tube(neckMat, { segments: 80, radial: 16, radius: neckR });
    // kit.tube winds its triangles inside out (front faces point into the tube), so turn them round
    { const ix = neck.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const k = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = k; } }
    root.add(neck);

    // Spine ridges: thin blades along the back of the neck.
    const ridgeGeo = new THREE.ConeGeometry(1, 1, 6, 1); ridgeGeo.translate(0, 0.5, 0);
    const ridges = kit.instanced(ridgeGeo, boneMat, RIDGES);
    root.add(ridges);

    // The head: a small ellipsoid, with a frill of ribbed fins round the back.
    const headGeo = new THREE.SphereGeometry(1, 36, 26); headGeo.scale(HA, HB, HC);
    const head = kit.mesh(headGeo, headMat);
    root.add(head);
    const finGeo = new THREE.PlaneGeometry(1, 1, 4, 12);
    {
      const p = finGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), v = p.getY(i) + 0.5;
        const w = 0.042 * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.08)), 0.7);
        p.setXYZ(i, x * 2 * w, v * 0.21, -0.07 * v * v + Math.abs(x) * 0.012);
      }
      finGeo.computeVertexNormals();
    }
    const fins = kit.instanced(finGeo, finMat, FINS);
    head.add(fins);
    const finDirs = [];
    for (let i = 0; i < FINS; i++) {
      const th = lerp(-1.75, 1.75, i / (FINS - 1));
      finDirs.push({ th, len: 0.8 + 0.35 * Math.cos(th * 0.9) + r.range(-0.08, 0.08) });
    }

    // Eyes: thirteen on the head, scattered over its face and no two touching; six along the neck.
    const eyes = makeEyes(kit, HEAD_EYES + NECK_EYES, { lid: kit.shade(green, 0.22), iris: PALETTE.amber });
    for (const m of eyes.meshes) root.add(m);
    // where the camera is, caught as the eyes are drawn; the static pose never uses it
    const camWorld = new THREE.Vector3(0, 0, 10);
    eyes.meshes[0].onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) camera.getWorldPosition(camWorld); };
    const headEyes = [];
    const tries = [[0, 0.1, 1, 0.064]];
    while (tries.length < 400 && headEyes.length < HEAD_EYES) {
      const cand = tries.length === 1 && headEyes.length === 0 ? tries[0] : (() => {
        const a = r.range(0, Math.PI * 2), c = r.range(0.0, 0.92);
        return [Math.cos(a) * c, Math.sin(a) * c * 0.9 + 0.05, Math.sqrt(Math.max(0.05, 1 - c * c)), r.range(0.026, 0.046)];
      })();
      tries.push(cand);
      const d = new THREE.Vector3(cand[0], cand[1], cand[2]).normalize();
      const a = HA, b = HB, c = HC;
      const k = 1 / Math.sqrt((d.x * d.x) / (a * a) + (d.y * d.y) / (b * b) + (d.z * d.z) / (c * c));
      const pos = d.clone().multiplyScalar(k);
      const nrm = new THREE.Vector3(pos.x / (a * a), pos.y / (b * b), pos.z / (c * c)).normalize();
      const rad = cand[3];
      if (headEyes.some((e) => e.pos.distanceTo(pos) < (e.r + rad) * 1.25)) continue;
      pos.addScaledVector(nrm, -rad * 0.45);
      const base = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm);
      headEyes.push({ pos, base, baseInv: base.clone().invert(), r: rad, delay: 0.04 * headEyes.length });
    }
    for (const m of eyes.meshes) m.count = headEyes.length + NECK_EYES;
    const neckEyes = [];
    for (let i = 0; i < NECK_EYES; i++) {
      neckEyes.push({ u: 0.28 + Math.floor(i / 2) * 0.15 + r.range(-0.03, 0.03), side: i % 2 ? 1 : -1, r: r.range(0.036, 0.046) });
    }

    // Scratch objects, made once.
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const ctrlLive = Array.from({ length: CTRL }, () => V()), ctrlStatic = Array.from({ length: CTRL }, () => V());
    const ctrl = Array.from({ length: CTRL }, () => V());
    const base = V(0, -0.8, -0.9);
    const viewer = V(0.4, 0.2, 7);
    const hp = V(), hpLive = V(), hpStatic = V(0.05, 0.15, -0.47);
    const hq = new THREE.Quaternion(), hqLive = new THREE.Quaternion(), hqStatic = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.25, 0.22, 0.12, 'YXZ'));
    const attach = V(), attachLocal = V(0, -0.065, -0.14), back = V(), down = V();
    const tmp = V(), tmp2 = V(), dorsal = V(), side = V(), refBack = V(0, 0.6, -1).normalize();
    const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), qLook = new THREE.Quaternion(), qRoll = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    const bx = V(), by = V(), bz = V(), sc = V(), Z = V(0, 0, 1), UPV = V(0, 1, 0);
    let roll = 0, prevT = -1;
    const push = V(), finM = Array.from({ length: FINS }, () => new THREE.Matrix4());
    // points that must stay clear: each fin's tip and middle (fin-local), the skull's sides, top, chin and back
    const probes = [];
    for (let i = 0; i < FINS; i++) probes.push({ fin: i, p: V(0, 0.21, -0.07), r: 0.016 }, { fin: i, p: V(0, 0.11, -0.02), r: 0.02 });
    for (const [x, y, z] of [[HA, 0, 0], [-HA, 0, 0], [0, HB, 0], [0, -HB, 0], [0, 0, -HC], [0, 0, HC]]) probes.push({ fin: -1, p: V(x, y, z), r: 0.015 });
    const eLook = new THREE.Euler(0, 0, 0, 'YXZ');

    // static neck: up the back wall, arching over, down to the bowed head
    const STATIC_PTS = [[0, -0.8, -0.9], [0, -0.4, -0.96], [0.02, 0.05, -0.96], [0.03, 0.45, -0.86], [0.05, 0.66, -0.7], [0.05, 0.6, -0.56]];

    // the head's place and roll at time t, then a rotation that keeps its face on the viewer
    function headPose(t) {
      let i = 0;
      while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
      const a = KEYS[i], b = KEYS[i + 1];
      const f = clamp01((t - a[0]) / (b[0] - a[0]));
      const k = a[3] === 'c' ? Math.floor(f * 3) / 3 : ease.inOutCubic(f);
      hpLive.set(lerp(a[1][0], b[1][0], k), lerp(a[1][1], b[1][1], k), lerp(a[1][2], b[1][2], k));
      kit.keepOut(hpLive, 0.3);
      roll = lerp(a[2], b[2], k);
      tmp.subVectors(viewer, hpLive).normalize();
      m4.lookAt(tmp, bx.set(0, 0, 0), UPV);   // z axis of the head towards the viewer
      hqLive.setFromRotationMatrix(m4).multiply(qRoll.setFromAxisAngle(Z, roll));
    }

    function bez(p0, p1, p2, p3, u, out) {
      const v = 1 - u;
      return out.set(0, 0, 0).addScaledVector(p0, v * v * v).addScaledVector(p1, 3 * v * v * u).addScaledVector(p2, 3 * v * u * u).addScaledVector(p3, u * u * u);
    }
    const b0 = V(), b1 = V(), b2 = V(), b3 = V();

    return {
      root,
      update(s) {
        const live = 1 - ease.inOutCubic(s.settle);
        const t = s.phase === 'static' ? 0 : s.t;
        root.updateWorldMatrix(true, false);
        root.worldToLocal(viewer.copy(camWorld));

        // head: live path blended to the bowed static pose
        headPose(t);
        hp.lerpVectors(hpStatic, hpLive, live);
        hq.slerpQuaternions(hqStatic, hqLive, live);
        // frill: folded back along the neck, raised slowly once it is out and still
        const flare = live * (smooth(1.6, 2.6, t) * 0.6 + smooth(3.4, 4.4, t) * 0.4);
        for (let i = 0; i < FINS; i++) {
          const f = finDirs[i];
          const spread = lerp(0.22, 1.0, flare);
          by.set(Math.sin(f.th) * spread, Math.cos(f.th) * spread * 0.9 + 0.08, lerp(-1, -0.28, flare)).normalize();
          bz.set(0, 0, -1).addScaledVector(by, by.z).normalize();
          bx.crossVectors(by, bz).normalize(); bz.crossVectors(bx, by);
          m4.makeBasis(bx, by, bz);
          m4.scale(sc.setScalar(f.len * lerp(1.0, 1.4, live)));
          m4.setPosition(tmp.set(Math.sin(f.th) * 0.075, Math.cos(f.th) * 0.065 + 0.03, -0.1));
          fins.setMatrixAt(i, m4); finM[i].copy(m4);
        }
        fins.instanceMatrix.needsUpdate = true;
        head.position.copy(hp); head.quaternion.copy(hq);
        // keep the head and its frill off the walls, the lip and the folded boards (#7): the whole head
        // gives way to the deepest press among the frill tips and the skull's edges
        for (let pass = 0; pass < 2; pass++) {
          head.updateMatrix();
          push.set(0, 0, 0);
          for (let k = 0; k < probes.length; k++) {
            const pr = probes[k];
            tmp.copy(pr.p);
            if (pr.fin >= 0) tmp.applyMatrix4(finM[pr.fin]);
            tmp.applyMatrix4(head.matrix);
            tmp2.copy(tmp);
            kit.keepOut(tmp, pr.r, s.phase === 'present' ? 0.4 * live : 0);
            tmp.sub(tmp2);
            if (tmp.lengthSq() > push.lengthSq()) push.copy(tmp);
          }
          if (push.lengthSq() < 1e-12) break;
          hp.add(push); head.position.copy(hp);
        }
        attach.copy(attachLocal).applyQuaternion(hq).add(hp);
        back.set(0, -0.55, -1).normalize().applyQuaternion(hq);

        // live neck: a cubic from the root, up and out, into the back of the head
        const reach = smooth(0.6, 2.0, t);
        b0.copy(base);
        b1.set(0, -0.3 + 0.1 * reach, lerp(-0.9, 0.0, reach));
        b3.copy(attachLocal).applyQuaternion(hqLive).add(hpLive);
        down.set(0, -0.55, -1).normalize().applyQuaternion(hqLive);
        b2.copy(b3).addScaledVector(down, 0.3).add(tmp.set(0, -0.3 * reach, 0));
        for (let i = 0; i < CTRL; i++) {
          const u = i / (CTRL - 1);
          bez(b0, b1, b2, b3, u, ctrlLive[i]);
          const fu = u * (STATIC_PTS.length - 1), k0 = Math.floor(fu), k1 = Math.min(STATIC_PTS.length - 1, k0 + 1), ff = fu - k0;
          ctrlStatic[i].set(lerp(STATIC_PTS[k0][0], STATIC_PTS[k1][0], ff), lerp(STATIC_PTS[k0][1], STATIC_PTS[k1][1], ff), lerp(STATIC_PTS[k0][2], STATIC_PTS[k1][2], ff));
          ctrl[i].lerpVectors(ctrlStatic[i], ctrlLive[i], live);
        }
        // the last two points always meet the head where it is
        ctrl[CTRL - 1].copy(attach);
        ctrl[CTRL - 2].copy(attach).addScaledVector(back, 0.14);
        for (let i = 0; i < CTRL; i++) kit.keepOut(ctrl[i], neckR(i / (CTRL - 1)) + 0.012);
        neck.setPoints(ctrl);

        // spine ridges, leaning back towards the root
        for (let i = 0; i < RIDGES; i++) {
          const u = 0.06 + (i / (RIDGES - 1)) * 0.84;
          const fr = neck.frameAt(u);
          dorsal.copy(refBack).addScaledVector(fr.t, -refBack.dot(fr.t)).normalize();
          by.copy(dorsal).addScaledVector(fr.t, -0.55).normalize();
          bz.copy(fr.t); bx.crossVectors(by, bz).normalize(); bz.crossVectors(bx, by);
          m4.makeBasis(bx, by, bz);
          const grow = lerp(0.55, smooth(0.3 + u * 0.8, 0.9 + u * 1.0, t), live);
          const h = (0.075 - 0.035 * u) * grow;
          m4.scale(sc.set(fr.r * 0.16, h, fr.r * 0.55));
          tmp.copy(fr.p).addScaledVector(dorsal, fr.r * 0.82);
          m4.setPosition(tmp);
          ridges.setMatrixAt(i, m4);
        }
        ridges.instanceMatrix.needsUpdate = true;


        // eyes on the head: open from the first frame, on the viewer, never blinking; narrowed
        qi.copy(hq).invert();
        for (let i = 0; i < headEyes.length; i++) {
          const e = headEyes[i];
          tmp.copy(e.pos).applyQuaternion(hq).add(hp);
          q.copy(hq).multiply(e.base);
          tmp2.subVectors(viewer, tmp).applyQuaternion(qi).applyQuaternion(e.baseInv);
          const vy = Math.atan2(tmp2.x, tmp2.z), vp = -Math.atan2(tmp2.y, Math.hypot(tmp2.x, tmp2.z));
          eLook.set(Math.max(-0.7, Math.min(0.7, vp)) * live, Math.max(-0.8, Math.min(0.8, vy)) * live, 0, 'YXZ'); qLook.setFromEuler(eLook);
          const open = lerp(i === 0 ? 0.22 : 0, smooth(e.delay, e.delay + 0.35, t) * 0.62, live);
          eyes.set(i, tmp, q, e.r * lerp(0.92, 1, live), qLook, open);
        }

        // eyes along the neck, half sunk in its sides: shut until the beat, then open and on the viewer
        const beat = t >= CUT + 0.04 ? 1 : 0;
        for (let i = 0; i < neckEyes.length; i++) {
          const e = neckEyes[i];
          const fr = neck.frameAt(e.u);
          dorsal.copy(refBack).addScaledVector(fr.t, -refBack.dot(fr.t)).normalize();
          side.crossVectors(fr.t, dorsal).multiplyScalar(e.side);
          bz.copy(side).add(tmp.set(0, 0, 0.6)).addScaledVector(fr.t, -0.2).normalize();
          by.copy(dorsal).addScaledVector(bz, -dorsal.dot(bz)).normalize();
          bx.crossVectors(by, bz);
          m4.makeBasis(bx, by, bz); q.setFromRotationMatrix(m4);
          tmp2.copy(fr.p).addScaledVector(side, fr.r * 0.72);
          // look at the viewer from the eye's own frame
          qi.copy(q).invert();
          bx.subVectors(viewer, tmp2).applyQuaternion(qi);
          const vy = Math.atan2(bx.x, bx.z), vp = -Math.atan2(bx.y, Math.hypot(bx.x, bx.z));
          eLook.set(Math.max(-0.7, Math.min(0.7, vp)) * live, Math.max(-0.8, Math.min(0.8, vy)) * live, 0, 'YXZ'); qLook.setFromEuler(eLook);
          eyes.set(headEyes.length + i, tmp2, q, e.r * lerp(0.75, 1, live), qLook, beat * live * 0.62);
        }
        eyes.commit();

        // sound: the slow rise creaks, the beat snaps, the neck's eyes open wet, it settles with a creak
        const cueing = s.phase === 'present';
        const passed = (at) => cueing && prevT >= 0 && prevT < at && t >= at;
        if (passed(0.6)) kit.cue('creak', { p: head.position, strength: 0.35, bulk: 0.8 });
        if (passed(CUT)) kit.cue('snap', { p: head.position, strength: 0.85, bulk: 0.35 });
        if (passed(CUT + 0.04)) kit.cue('wet', { p: neck.frameAt(0.5).p, strength: 0.45, bulk: 0.2 });
        if (passed(3.3)) kit.cue('creak', { p: head.position, strength: 0.3, bulk: 0.7 });
        if (cueing && t > 1.0 && t < 1.9) kit.cue('scrape', { p: neck.frameAt(0.1).p, strength: 0.18, bulk: 0.9 });
        prevT = cueing ? t : -1;
      },
    };
  },
};
