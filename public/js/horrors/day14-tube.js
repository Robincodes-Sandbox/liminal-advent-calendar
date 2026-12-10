/* Day 14: the neck. A tall door. A small head with too many eyes is already at the top of the
 * cavity when the door opens, every eye on the viewer. It does not look anywhere else: the eyes
 * follow the pointer while it plays. Beats (seconds): 0.34 the bowed head jerks up, and 0.42 it
 * snaps its face square to the viewer; 0.4-1.9 it rises out past the folded boards, the frill
 * pressing them, the neck paying out of the shaft behind and lagging the head, the frill trailing
 * every turn and half raised; 1.95 it holds dead still. 2.3, between one frame and the next, the head is tipped on its
 * side and the frill flares; 2.35 the eyes along the neck are open too and the head jumps again. 2.4-3.9 it comes down, slowly,
 * with one more jolt of the head at 3.05, to hang in front of the viewer, head still on its side,
 * swaying, the frill rippling; 4.2 a blink runs round the head's eyes; 4.4 it jerks at the viewer.
 * Static form: the neck folded up the back wall like a swan's, the head hanging bowed, eyes shut
 * but one. Woken, the lids part a little and the eyes follow the pointer. */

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

const CUT = 2.3;         // the beat: head tipped, neck eyes open
const HOLD = 1.95;       // out over the calendar and dead still until the beat
const ARRIVE = 3.9;      // hanging in front of the viewer

export default {
  name: 'The neck',
  presentFor: 4.8,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp } = kit;
    const TWO_PI = Math.PI * 2;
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
    eyes.meshes[0].onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera && kit.isView(camera)) camera.getWorldPosition(camWorld); };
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
    const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), qLook = new THREE.Quaternion(), qRoll = new THREE.Quaternion(), qNod = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    const bx = V(), by = V(), bz = V(), sc = V(), Z = V(0, 0, 1), XV = V(1, 0, 0), UPV = V(0, 1, 0);
    const push = V(), finM = Array.from({ length: FINS }, () => new THREE.Matrix4());
    // points that must stay clear: each fin's tip and middle (fin-local), the skull's sides, top, chin and back
    const probes = [];
    for (let i = 0; i < FINS; i++) probes.push({ fin: i, p: V(0, 0.21, -0.07), r: 0.016 }, { fin: i, p: V(0, 0.11, -0.02), r: 0.02 });
    for (const [x, y, z] of [[HA, 0, 0], [-HA, 0, 0], [0, HB, 0], [0, -HB, 0], [0, 0, -HC], [0, 0, HC]]) probes.push({ fin: -1, p: V(x, y, z), r: 0.015 });
    const eLook = new THREE.Euler(0, 0, 0, 'YXZ');

    // static neck: up the back wall, arching over, down to the bowed head
    const STATIC_PTS = [[0, -0.8, -0.9], [0, -0.4, -0.96], [0.02, 0.05, -0.96], [0.03, 0.45, -0.86], [0.05, 0.66, -0.7], [0.05, 0.6, -0.56]];

    // The head's path while present: place, roll (onto its side) and nod (bowed forward). Its face is
    // always turned to the viewer; only these change.
    const MO = kit.motion;
    const HX = MO.track([[0, 0.04], [0.3, 0.06, 'creep'], [0.34, 0.02, 'snap'], [0.9, -0.13, 'smooth'], [HOLD, 0.28, 'smooth'],
      [CUT + 0.05, 0.28], [CUT + 0.1, 0.33, 'snap'], [ARRIVE, 0.46, 'smooth']]);
    // (it stays under the lintel until it is out of the door: y is still low when z passes the lip)
    const HY = MO.track([[0, 0.47], [0.3, 0.52, 'creep'], [0.34, 0.68, 'snap'], [HOLD, 1.05, 'strike'],
      [CUT + 0.05, 1.05], [CUT + 0.1, 0.98, 'snap'], [ARRIVE, 0.46, 'creep']]);
    const HZ = MO.track([[0, -0.62], [0.3, -0.6, 'creep'], [0.34, -0.48, 'snap'], [HOLD, 0.92, 'smooth'],
      [CUT + 0.05, 0.92], [CUT + 0.1, 0.99, 'snap'], [ARRIVE, 2.05, 'smooth'], [4.4, 2.05], [4.46, 2.22, 'snap'], [4.8, 2.12, 'smooth']]);
    const ROLL = MO.track([[0, 0], [0.9, -0.1, 'smooth'], [1.5, 0.06, 'smooth'], [HOLD, 0, 'smooth'], [CUT, 0], [CUT + 0.05, 1.15, 'snap'],
      [3.0, 1.15], [3.05, 1.42, 'snap'], [ARRIVE, 1.28, 'smooth']]);
    const JOLT = MO.track([[0, 0], [3.0, 0], [3.05, 1, 'snap'], [3.6, 0, 'smooth']]);   // the jolt drops it a little
    const NOD = MO.track([[0, 0.56], [0.3, 0.48, 'creep'], [0.37, 0.48], [0.42, -0.1, 'snap'], [1.0, 0.05, 'smooth'], [HOLD, 0, 'smooth']]);
    // the frill: folded back along the neck, half raised on the way out, flared at the beat
    const FLARE = MO.track([[0, 0], [1.3, 0], [1.85, 0.35, 'smooth'], [CUT + 0.03, 0.35], [CUT + 0.09, 1, 'snap']]);
    // the neck's reach: drawn up behind the head, then out of the door
    const REACH = MO.track([[0, 0], [0.4, 0.05, 'smooth'], [HOLD, 1, 'smooth']]);
    // how much it sways once it hangs, and the blink that runs round the head
    const SWAY = MO.track([[0, 0], [2.4, 0], [ARRIVE, 1, 'smooth']]);
    const BLINK = 4.2;

    // where the head is and how it is turned at time t, facing a viewer at `from`
    function headPose(t, outP, outQ, press = 0) {
      outP.set(HX(t), HY(t) - 0.07 * JOLT(t), HZ(t));
      const sw = SWAY(t);
      if (sw > 0) {
        const a = TWO_PI * (t - 2.4) / 1.9;
        outP.x += 0.07 * sw * Math.sin(a); outP.y += 0.03 * sw * Math.sin(2 * a + 0.6); outP.z += 0.03 * sw * Math.sin(a + 1.3);
      }
      kit.keepOut(outP, 0.3, press);
      tmp.subVectors(viewer, outP).normalize();
      m4.lookAt(tmp, bx.set(0, 0, 0), UPV);   // z axis of the head towards the viewer
      const rl = ROLL(t) + (sw > 0 ? -0.1 * sw * Math.sin(TWO_PI * (t - 2.4) / 1.9 - 0.7) : 0);
      outQ.setFromRotationMatrix(m4).multiply(qRoll.setFromAxisAngle(Z, rl)).multiply(qNod.setFromAxisAngle(XV, NOD(t)));
      return outP;
    }

    function bez(p0, p1, p2, p3, u, out) {
      const v = 1 - u;
      return out.set(0, 0, 0).addScaledVector(p0, v * v * v).addScaledVector(p1, 3 * v * v * u).addScaledVector(p2, 3 * v * u * u).addScaledVector(p3, u * u * u);
    }
    const b0 = V(), b1 = V(), b2 = V(), b3 = V(), lagP = V(), lagQ = new THREE.Quaternion();

    // The eyes watch the pointer while it plays (s.pointerNow): a point out in front of the head moved
    // with the pointer, re-aimed in a cut every quarter second or so. The camera when it is off the door.
    const pAim = { p: V(0, 0.2, 7), at: -1e9 };
    const pointerAt = (s, t, hold) => {
      if (t < pAim.at) pAim.at = -1e9;
      if (!hold && t - pAim.at > 0.22 + 0.1 * MO.hash(Math.floor(t * 4), 5)) {
        pAim.at = t;
        const P = s.pointerNow;
        if (P) pAim.p.set(P.x * 1.8, P.y * 1.8, Math.max(1.8, hpLive.z + 1.8)); else pAim.p.copy(viewer);
      }
      return pAim.p;
    };
    // woken: the stare and the pointer, held so a replay starts from what was on screen
    const aim = kit.follow({ hold: 0.3, cut: 0.8, rate: 1.3 });
    const woke = { on: false, wake: 0, yaw: 0, pitch: 0 };
    const held = { wake: 0, yaw: 0, pitch: 0 };
    const tgt = V(), tgtW = V();
    let prevT = -1;

    // Sound: snaps and contacts, never more than seven cues in a second.
    const heard = [];
    const say = (t, name, o) => {
      while (heard.length && (heard[0] > t || heard[0] <= t - 1)) heard.shift();
      if (heard.length >= 7) return;
      heard.push(t); kit.cue(name, o);
    };
    let scraped = false;

    // Parts for the motion lab and the clip check, in root space.
    const pp = V();
    const NECK_U = [0.12, 0.3, 0.48, 0.66, 0.84];
    root.userData.parts = [
      { name: 'neck', objects: [neck, ridges], probe: () => NECK_U.map((u) => { const fr = neck.frameAt(u); return [fr.p.x, fr.p.y, fr.p.z, fr.r]; }) },
      { name: 'head', objects: [head], probe: () => [[0, 0, 0], [0, HB, 0], [0, -HB, 0]].map(([x, y, z]) => { pp.set(x, y, z).applyMatrix4(head.matrix); return [pp.x, pp.y, pp.z, 0.07]; }) },
      { name: 'frill', objects: [fins], probe: () => [0, 4, 8].map((i) => { pp.set(0, 0.21, -0.07).applyMatrix4(finM[i]).applyMatrix4(fins.matrix).applyMatrix4(head.matrix); return [pp.x, pp.y, pp.z, 0.016]; }) },
    ];

    const self = {
      root,
      update(s) {
        const isStatic = s.phase === 'static';
        const present = s.phase === 'present';
        const live = isStatic ? 0 : 1 - ease.inOutCubic(s.settle);
        const t = isStatic ? 0 : s.t;
        const fs = present ? (s.fromStatic || 0) : 0;
        const k = live * (1 - fs);              // static (with any wake) to live
        const passed = (at) => present && prevT >= 0 && prevT < at && t >= at;
        if (isStatic && !woke.on) held.wake = 0;
        if (present && (prevT < 0 || t < prevT)) { heard.length = 0; pAim.at = -1e9; scraped = false; }
        const wk = woke.on ? woke : held;       // the woken offsets the static form carries
        root.updateWorldMatrix(true, false);
        root.worldToLocal(viewer.copy(camWorld));

        // head: live path blended from the bowed static pose
        headPose(t, hpLive, hqLive, present ? 0.5 * k : 0);
        hp.lerpVectors(hpStatic, hpLive, k);
        hq.slerpQuaternions(hqStatic, hqLive, k);
        const flare = k * FLARE(t);
        const sw = SWAY(t) * k;
        for (let i = 0; i < FINS; i++) {
          const f = finDirs[i];
          const ripple = sw * 0.1 * Math.sin(TWO_PI * t / 1.1 - i * 0.55);
          const spread = lerp(0.22, 1.0, flare) + ripple;
          by.set(Math.sin(f.th) * spread, Math.cos(f.th) * spread * 0.9 + 0.08, lerp(-1, -0.28, flare)).normalize();
          bz.set(0, 0, -1).addScaledVector(by, by.z).normalize();
          bx.crossVectors(by, bz).normalize(); bz.crossVectors(bx, by);
          m4.makeBasis(bx, by, bz);
          m4.scale(sc.setScalar(f.len * lerp(1.0, 1.4, k)));
          m4.setPosition(tmp.set(Math.sin(f.th) * 0.075, Math.cos(f.th) * 0.065 + 0.03, -0.1));
          fins.setMatrixAt(i, m4); finM[i].copy(m4);
        }
        fins.instanceMatrix.needsUpdate = true;
        // the frill trails the head: it lags its jumps and turns by a few frames, then catches up
        if (k > 0) {
          const d1 = Math.max(0, t - 0.1);
          fins.rotation.set(k * (0.6 * (NOD(t) - NOD(d1)) - 1.6 * (HY(t) - HY(d1))), k * 1.2 * (HX(t) - HX(d1)), -k * 0.6 * (ROLL(t) - ROLL(d1)));
        } else fins.rotation.set(0, 0, 0);
        fins.updateMatrix();
        head.position.copy(hp); head.quaternion.copy(hq);
        // keep the head and its frill off the walls, the lip and the folded boards (#7): the whole head
        // gives way to the deepest press among the frill tips and the skull's edges; pressing the boards
        // makes them give
        let pressed = 0;
        for (let pass = 0; pass < 4; pass++) {
          head.updateMatrix();
          push.set(0, 0, 0);
          for (let j = 0; j < probes.length; j++) {
            const pr = probes[j];
            tmp.copy(pr.p);
            if (pr.fin >= 0) tmp.applyMatrix4(finM[pr.fin]).applyMatrix4(fins.matrix);
            tmp.applyMatrix4(head.matrix);
            tmp2.copy(tmp);
            kit.keepOut(tmp, pr.r, present ? 0.5 * k : 0);
            tmp.sub(tmp2);
            if (tmp.lengthSq() > push.lengthSq()) push.copy(tmp);
          }
          if (push.lengthSq() < 1e-12) break;
          pressed = Math.max(pressed, push.length());
          hp.add(push); head.position.copy(hp);
        }
        head.updateMatrix();
        attach.copy(attachLocal).applyQuaternion(hq).add(hp);
        back.set(0, -0.55, -1).normalize().applyQuaternion(hq);

        // live neck: a cubic from the root, up and out, into the back of the head. Its middle follows
        // the head late, so the head leads and the thick of the neck catches up.
        const reach = REACH(t - 0.12);
        headPose(Math.max(0, t - 0.1), lagP, lagQ);
        b0.copy(base);
        b1.set(0, -0.3 + 0.1 * reach, lerp(-0.9, 0.0, reach));
        b1.x += 0.03 * (MO.heave(t < HOLD ? t : Math.max(HOLD, t - (CUT - HOLD)), 3, 1.7) - 0.5) + 0.05 * sw * Math.sin(TWO_PI * (t - 2.4) / 1.9 - 1.3);
        b3.copy(attachLocal).applyQuaternion(hqLive).add(hpLive);
        down.set(0, -0.55, -1).normalize().applyQuaternion(lagQ);
        b2.copy(attachLocal).applyQuaternion(lagQ).add(lagP).addScaledVector(down, 0.3).add(tmp.set(0, -0.3 * reach, 0));
        b2.x += 0.04 * sw * Math.sin(TWO_PI * (t - 2.4) / 1.9 - 0.7);
        for (let i = 0; i < CTRL; i++) {
          const u = i / (CTRL - 1);
          bez(b0, b1, b2, b3, u, ctrlLive[i]);
          const fu = u * (STATIC_PTS.length - 1), k0 = Math.floor(fu), k1 = Math.min(STATIC_PTS.length - 1, k0 + 1), ff = fu - k0;
          ctrlStatic[i].set(lerp(STATIC_PTS[k0][0], STATIC_PTS[k1][0], ff), lerp(STATIC_PTS[k0][1], STATIC_PTS[k1][1], ff), lerp(STATIC_PTS[k0][2], STATIC_PTS[k1][2], ff));
          ctrl[i].lerpVectors(ctrlStatic[i], ctrlLive[i], k);
        }
        // the last two points always meet the head where it is
        ctrl[CTRL - 1].copy(attach);
        ctrl[CTRL - 2].copy(attach).addScaledVector(back, 0.14);
        for (let i = 0; i < CTRL; i++) kit.keepOut(ctrl[i], neckR(i / (CTRL - 1)) + 0.012, present ? 0.4 * k : 0);
        neck.setPoints(ctrl);
        // the neck pays out of the shaft behind: its root drags on the shaft's mouth while it does
        if (present && kit.interior && t > 0.34 && t < HOLD) kit.interior.touch(ctrl[1], 0.3 * k, neckR(1 / (CTRL - 1)));

        // spine ridges, leaning back towards the root, rising one after another on the way out
        for (let i = 0; i < RIDGES; i++) {
          const u = 0.06 + (i / (RIDGES - 1)) * 0.84;
          const fr = neck.frameAt(u);
          dorsal.copy(refBack).addScaledVector(fr.t, -refBack.dot(fr.t)).normalize();
          by.copy(dorsal).addScaledVector(fr.t, -0.55).normalize();
          bz.copy(fr.t); bx.crossVectors(by, bz).normalize(); bz.crossVectors(bx, by);
          m4.makeBasis(bx, by, bz);
          const grow = lerp(0.55, smooth(0.3 + u * 0.7, 0.8 + u * 0.95, t), k);
          const h = (0.075 - 0.035 * u) * grow;
          m4.scale(sc.set(fr.r * 0.16, h, fr.r * 0.55));
          tmp.copy(fr.p).addScaledVector(dorsal, fr.r * 0.82);
          m4.setPosition(tmp);
          ridges.setMatrixAt(i, m4);
        }
        ridges.instanceMatrix.needsUpdate = true;

        // where the eyes look: live, the pointer (or the viewer), held still through the stop; static,
        // the woken stare, out in front of the bowed head
        const still = t >= HOLD && t < CUT;
        tgt.copy(present ? pointerAt(s, t, still) : viewer);
        tgtW.set(hpStatic.x + wk.yaw * 2.2, hpStatic.y + wk.pitch * 2.2 + 0.3, hpStatic.z + 2);
        tgt.lerpVectors(tgtW, tgt, k);
        const lookAmt = lerp(clamp01(wk.wake / 0.35), 1, k);
        const jit = present && !still ? 1 : 0;

        // eyes on the head: open as the door opens, on the pointer, never blinking but once
        qi.copy(hq).invert();
        const blink = present ? 1 - MO.snap(t, BLINK, 0.05, 2) + MO.snap(t, BLINK + 0.12, 0.05, 2) : 1;
        for (let i = 0; i < headEyes.length; i++) {
          const e = headEyes[i];
          tmp.copy(e.pos).applyQuaternion(hq).add(hp);
          q.copy(hq).multiply(e.base);
          tmp2.subVectors(tgt, tmp).applyQuaternion(qi).applyQuaternion(e.baseInv);
          const vy = Math.atan2(tmp2.x, tmp2.z) + jit * 0.03 * MO.fixate(t, i * 2), vp = -Math.atan2(tmp2.y, Math.hypot(tmp2.x, tmp2.z)) + jit * 0.03 * MO.fixate(t, i * 2 + 1);
          eLook.set(Math.max(-0.7, Math.min(0.7, vp)) * lookAmt, Math.max(-0.8, Math.min(0.8, vy)) * lookAmt, 0, 'YXZ'); qLook.setFromEuler(eLook);
          const rest = (i === 0 ? 0.22 + 0.3 * wk.wake : 0.14 * wk.wake * (0.5 + MO.hash(i, 6)));
          const bl = i % 2 ? Math.min(1, blink + MO.snap(t, BLINK + 0.08, 0.04, 2)) : blink;
          const opened = MO.steps((t - e.delay * 0.5) / 0.2, 3) * 0.62 * bl;
          eyes.set(i, tmp, q, e.r * lerp(0.92, 1, k), qLook, lerp(rest, opened, k));
        }

        // eyes along the neck, half sunk in its sides: shut until the beat, then open and on the pointer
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
          qi.copy(q).invert();
          bx.subVectors(tgt, tmp2).applyQuaternion(qi);
          const vy = Math.atan2(bx.x, bx.z), vp = -Math.atan2(bx.y, Math.hypot(bx.x, bx.z));
          eLook.set(Math.max(-0.7, Math.min(0.7, vp)) * k, Math.max(-0.8, Math.min(0.8, vy)) * k, 0, 'YXZ'); qLook.setFromEuler(eLook);
          eyes.set(headEyes.length + i, tmp2, q, e.r * lerp(0.75, 1, k), qLook, beat * k * 0.62);
        }
        eyes.commit();

        // sound: the lift, the frill on the boards, the stop, the beat (where it finds its voice), the
        // jolt on the way down, the blink and the lunge
        if (present) {
          const hpos = head.position;
          if (passed(0.3)) say(t, 'snap', { p: hpos, strength: 0.4, bulk: 0.35 });
          if (passed(0.34)) say(t, 'tick', { p: hpos, strength: 0.25, bulk: 0.1 });
          if (passed(0.42)) say(t, 'tick', { p: hpos, strength: 0.3, bulk: 0.15 });
          if (pressed > 0.002 && !scraped && t < 1.4) { scraped = true; say(t, 'creak', { p: hpos, strength: 0.4, bulk: 0.6 }); }
          if (passed(1.0)) say(t, 'creak', { p: neck.frameAt(0.3).p, strength: 0.3, bulk: 0.8 });
          if (passed(1.5)) say(t, 'tick', { p: hpos, strength: 0.2, bulk: 0.15 });
          if (passed(HOLD)) say(t, 'tick', { p: hpos, strength: 0.3, bulk: 0.2 });
          if (passed(CUT)) say(t, 'snap', { p: hpos, strength: 0.9, bulk: 0.35 });
          if (passed(CUT + 0.04)) say(t, 'wet', { p: neck.frameAt(0.5).p, strength: 0.5, bulk: 0.2 });
          if (passed(CUT + 0.1)) say(t, 'tick', { p: hpos, strength: 0.35, bulk: 0.15 });
          if (passed(2.7)) say(t, 'creak', { p: neck.frameAt(0.4).p, strength: 0.3, bulk: 0.8 });
          if (passed(3.05)) say(t, 'snap', { p: hpos, strength: 0.4, bulk: 0.3 });
          if (passed(3.5)) say(t, 'creak', { p: neck.frameAt(0.6).p, strength: 0.25, bulk: 0.7 });
          if (passed(BLINK)) say(t, 'wet', { p: hpos, strength: 0.3, bulk: 0.1 });
          if (passed(4.4)) say(t, 'thud', { p: hpos, strength: 0.4, bulk: 0.5 });
        }
        prevT = present ? t : -1;
      },
      look(s) {
        const g = aim.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        woke.on = true; woke.wake = s.wake; woke.yaw = g.yaw; woke.pitch = g.pitch;
        held.wake = s.wake; held.yaw = g.yaw; held.pitch = g.pitch;
        try { self.update({ phase: 'static', settle: 1, t: 0 }); } finally { woke.on = false; }
      },
    };
    self.update({ phase: 'static', settle: 1, t: 0 });
    return self;
  },
};
