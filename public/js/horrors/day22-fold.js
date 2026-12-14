/* Day 22, the fold beast, round 13 (docs/entities/day22.md has the plan, the sources and the beat script).
 *
 * A paper beast folded small on the floor of the maroon office, tied by one leg to the iron ring. It leaves
 * the door like a dart, unfolds crease by crease out in front of the calendar, snaps two pleated fans open
 * across the face, beats them, throws itself at the viewer and is brought up short on the cord.
 *
 * Paper, as the sources in the plan have it:
 *  - every piece is a rigid flat panel and all motion is at creases (Lechenault, Thiria and Adda-Bedia 2014):
 *    rig.solid panels on bones that sit on the crease lines; nothing bends;
 *  - a released crease opens fast and then creeps on a logarithm of the time since (Thiria and Adda-Bedia
 *    2011): `creep()` below, on every joint;
 *  - a crease keeps a rest angle (Jules, Lechenault and Adda-Bedia 2020): the fans stay a zigzag when open,
 *    and going home every crease closes on the line it opened on;
 *  - the folds are origami's: a pleated fan (alternating mountain and valley, equal sectors, so it folds flat
 *    to one blade), crimps down the neck, tail and legs, ridged flaps.
 *
 * Everything is a function of the clock: the beat script gives each channel, each joint reads its channel a
 * little later than the joint before it, and the static form is the script at 0. The cord is a curve worked
 * out from its two ends and its length (a coil by the ring that pays out, over the door's lip, to the ankle).
 * Decisions D220 to D225 and D122.22. */
import { uv, mix, vec3, smoothstep, float } from 'three/tsl';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeStage } from '../entities/stage.js';
import { makeEyes } from './eye.js';
import { chosen } from '../entities/decisions.js';

const PRESENT = 6.0;
const T_TAUT = 4.06;
const D2R = Math.PI / 180;
const NP = 7;                           // pleats (sectors) a wing
const ALPHA = 15 * D2R;                 // a sector
const RAY = [1.3, 1.415, 1.18, 1.35, 1.01, 1.18, 0.83, 0.94];
const RHO_SHUT = 3.03, RHO_OPEN = 0.52; // a pleat's fold angle folded flat and at rest open
const NECK = [0.31, 0.29, 0.24], HS = 1.6, HEAD = 0.38 * HS;
const TAIL = [0.26, 0.24, 0.22, 0.2, 0.18], SPADE = 0.24;
const THIGH = 0.24, SHANK = 0.26, TOE = 0.15;
const CORD_N = 64, CORD_R = 0.013, COIL_R = 0.07;
const LUNGE = 0.85;                     // how far the throw goes, in body lengths

export default {
  name: 'The fold beast',
  presentFor: PRESENT,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, blend } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const ss = (a, b, x) => sm(clamp01((x - a) / (b - a)));
    const root = new THREE.Group();
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const D122 = chosen('D122.22'), D221 = chosen('D221'), D222 = chosen('D222'), D223 = chosen('D223'), D224 = chosen('D224'), D225 = chosen('D225');
    const stage = makeStage(kit);
    const MAT = makeMaterials(kit);
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const Q = () => new THREE.Quaternion();
    const AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1);
    const SIZE = D221 ? 1.3 : 0.78, S0 = 0.36;
    const frozen = D122 ? null : M.freeze([[T_TAUT, 0.3, 0]]);

    // ------------------------------------------------------------------ the paper: panels on bones
    const rig = makeRig(kit);
    const store = new Map(), prints = new Map();
    const pa = V(), pb = V(), pc = V(), nn = V();
    /** A flat panel on a bone: a fan of triangles through pts, white on the side `hint` points to, the
     *  paper's reverse on the other. */
    function panel(bone, pts, hint) {
      if (!store.has(bone)) store.set(bone, { p: [], n: [], u: [] });
      const st = store.get(bone);
      for (let i = 1; i + 1 < pts.length; i++) {
        pa.fromArray(pts[0]); pb.fromArray(pts[i]); pc.fromArray(pts[i + 1]);
        nn.subVectors(pb, pa).cross(pc.clone().sub(pa)).normalize();
        const flip = nn.x * hint[0] + nn.y * hint[1] + nn.z * hint[2] < 0;
        if (flip) nn.negate();
        const [a, b, c] = flip ? [pa, pc, pb] : [pa, pb, pc];
        st.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); for (let k = 0; k < 3; k++) { st.n.push(nn.x, nn.y, nn.z); st.u.push(0); }
        st.p.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z); for (let k = 0; k < 3; k++) { st.n.push(-nn.x, -nn.y, -nn.z); st.u.push(1); }
      }
    }
    /** A ridged flap along a bone's y: two faces meeting at a ridge on +z (zs -1: on -z), edges at x = +-w. */
    function tent(bone, y0, y1, wa, wb, ha, hb, zs = 1) {
      panel(bone, [[0, y0, ha * zs], [-wa, y0, 0], [-wb, y1, 0], [0, y1, hb * zs]], [-1, 0, zs]);
      panel(bone, [[0, y0, ha * zs], [wa, y0, 0], [wb, y1, 0], [0, y1, hb * zs]], [1, 0, zs]);
    }
    const basis = (x, y, z) => Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z)));

    const body = rig.bone('body', null, [0, 0, 0]);
    // the body: a bird base's body, back ridge and hump, chest, open belly
    {
      const H = [0, 0.22, 0], Sh = [0, 0.1, 0.32], R = [0, 0.02, -0.5], C = [0, -0.14, 0.3], IN = [0, -0.02, -0.1];
      for (const sx of [-1, 1]) {
        const Ef = [0.17 * sx, -0.1, 0.22], Em = [0.2 * sx, -0.12, -0.05], Eb = [0.1 * sx, -0.08, -0.4];
        for (let i = 0; i < 5; i++) {
          const z = 0.27 - i * 0.11;
          const keel = [0, -0.225, z], tuck = [0.156 * sx, -0.095, z - 0.02];
          const tip = [sx * (0.26 - 0.015 * i), -0.17, z - 0.20];
          panel(body, [keel, tuck, tip], [sx, -1, 0]);
          panel(body, [keel, [0, -0.225, z - 0.11], tip], [sx, -1, 0]);
        }
        const out = (a, b, c) => [(a[0] + b[0] + c[0]) / 3 - IN[0], (a[1] + b[1] + c[1]) / 3 - IN[1], (a[2] + b[2] + c[2]) / 3 - IN[2]];
        for (const tri of [[H, Sh, Ef], [H, Ef, Em], [H, Em, Eb], [H, Eb, R], [Sh, Ef, C]]) panel(body, tri, out(...tri));
      }
    }
    // the neck and head. A neck bone points along its y, its ridge (the nape) on +z.
    const qNeck0 = Q().setFromAxisAngle(AY, Math.PI);
    const neck = [];
    {
      let parent = body, at = [0, 0.1, 0.33];
      const w = [0.085, 0.072, 0.06, 0.05], h = [0.07, 0.06, 0.05, 0.045];
      for (let k = 0; k < 3; k++) {
        const b = rig.bone(`neck${k}`, parent, at, { quat: k ? null : qNeck0 });
        tent(b, 0, NECK[k], w[k], w[k + 1], h[k], h[k + 1]);
        // Reverse folds open down the throat. Keep the tips free of the next joint.
        for (const sx of [-1, 1]) {
          const a = [w[k] * sx, 0, 0], c = [w[k + 1] * sx, NECK[k], 0];
          const d = [0, 0.48 * NECK[k], -h[k]], tip = [sx * w[k] * 1.92, 0.09, -0.115];
          panel(b, [a, c, tip], [sx, 0, 0]);
          panel(b, [a, tip, d], [sx, 0, -1]);
          panel(b, [d, tip, c], [sx, 0, -1]);
        }
        neck.push(b); parent = b; at = [0, NECK[k], 0];
      }
    }
    const head = rig.bone('head', neck[2], [0, NECK[2], 0]);
    const jaw = rig.bone('jaw', head, [0, 0.03 * HS, -0.012 * HS]);
    const EYE_R = 0.042 * HS, eyeSeat = [];
    {
      const k = HS;
      const P = (x, y, z) => [x * k, y * k, z * k];
      tent(head, 0, 0.14 * k, 0.08 * k, 0.1 * k, 0.07 * k, 0.135 * k);
      tent(head, 0.17 * k, 0.38 * k, 0.07 * k, 0.02 * k, 0.055 * k, 0.02 * k);
      for (const sx of [-1, 1]) {
        // the brow: the step from the skull's ridge down to the snout's, where the eye sits
        const Bt = P(0, 0.14, 0.135), Eb = P(0.1 * sx, 0.14, 0), Es = P(0.07 * sx, 0.17, 0), Sr = P(0, 0.17, 0.055);
        panel(head, [Bt, Eb, Es, Sr], [0.4 * sx, 1, 0.3]);
        const c = V((Bt[0] + Eb[0] + Es[0] + Sr[0]) / 4 + 0.008 * k * sx, (Bt[1] + Eb[1] + Es[1] + Sr[1]) / 4, (Bt[2] + Eb[2] + Es[2] + Sr[2]) / 4 + 0.004 * k);
        const n = V().subVectors(V(...Eb), V(...Bt)).cross(V().subVectors(V(...Sr), V(...Bt))); if (n.y < 0) n.negate(); n.normalize();
        const up = V(0, 0, 1).addScaledVector(n, -n.z).normalize(), x = V().crossVectors(up, n);
        eyeSeat.push({ p: c.addScaledVector(n, -0.35 * EYE_R), q: Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, n)) });
        // a horn: a rabbit ear swept back off the skull
        const a = P(0.02 * sx, 0.03, 0.09), b = P(0.08 * sx, 0.07, 0.035), c2 = P(0.082 * sx, 0, 0.012), T = P(0.15 * sx, -0.34, 0.24);
        panel(head, [a, b, T], [0.3 * sx, 0.2, 1]); panel(head, [b, c2, T], [sx, 0, 0.2]);
        if (D225) for (let i = 0; i < 5; i++) {
          const ya = 0.185 + i * 0.038, yb = ya + 0.034, xe = (y) => (0.07 + (0.02 - 0.07) * (y - 0.17) / 0.21) * sx;
          panel(head, [P(xe(ya), ya, 0), P(xe(yb), yb, 0), P(xe((ya + yb) / 2) * 0.96, (ya + yb) / 2, -0.042 + 0.004 * i)], [sx, 0, 0]);
          const ja = 0.07 + i * 0.04, jb = ja + 0.034, xj = (y) => (0.062 + (0.016 - 0.062) * y / 0.3) * sx;
          panel(jaw, [P(xj(ja), ja, 0), P(xj(jb), jb, 0), P(xj((ja + jb) / 2) * 0.94, (ja + jb) / 2, 0.034 - 0.003 * i)], [sx, 0, 0]);
        }
      }
      tent(jaw, 0, 0.3 * k, 0.062 * k, 0.016 * k, 0.05 * k, 0.014 * k, -1);
    }
    // the wings: a fan of NP sectors each; a pleat bone's x runs along its leading crease, its sector in xy
    const wingBase = [basis([1, 0, 0], [0, 0, -1], [0, 1, 0]), basis([-1, 0, 0], [0, 0, -1], [0, -1, 0])];   // right, left
    const wings = [0, 1].map((wi) => {
      const sx = wi ? -1 : 1, up = wi ? -1 : 1;
      const rootB = rig.bone(`wing${wi}`, body, [0.07 * sx, 0.215, 0.04], { quat: wingBase[wi] });
      const pl = [];
      let parent = rootB;
      for (let i = 0; i < NP; i++) {
        const b = rig.bone(`pleat${wi}.${i}`, parent, [0, 0, 0], { quat: i ? Q().setFromAxisAngle(AZ, ALPHA) : null });
        // An inset fold down the middle of each bay takes a deep bite out of the hem.
        // Both edges still share their straight crease with the neighbouring sector.
        const A = [0, 0, 0], B = [RAY[i], 0, 0], C = [RAY[i + 1] * Math.cos(ALPHA), RAY[i + 1] * Math.sin(ALPHA), 0];
        const inset = (r, z) => [(B[0] + C[0]) * r / 2, C[1] * r / 2, z * up];
        const D = inset(0.48, 0.026), E = inset(i % 2 ? 0.76 : 0.83, -0.027);
        for (const tri of [[A, B, D], [A, D, C], [D, B, E], [D, E, C]]) panel(b, tri, [0, 0, -up]);
        const tex = [], pos = store.get(b).p;
        for (let j = 0; j < pos.length; j += 3) {
          const x = pos[j], y = pos[j + 1], t = y / C[1], r = t + (x - t * C[0]) / B[0];
          tex.push(i + (r > 0 ? t / r : 0.5), r);
        }
        prints.set(b, tex);
        pl.push(b); parent = b;
      }
      return { root: rootB, pl, sx, up, tips: Array.from({ length: NP + 2 }, () => V()) };
    });
    // the tail: y runs back, ridge up
    const qTail0 = basis([1, 0, 0], [0, 0, -1], [0, 1, 0]);
    const tail = [];
    {
      let parent = body, at = [0, 0.02, -0.5];
      const w = [0.075, 0.064, 0.053, 0.042, 0.032, 0.024];
      for (let k = 0; k < 5; k++) {
        const b = rig.bone(`tail${k}`, parent, at, { quat: k ? null : qTail0 });
        tent(b, 0, TAIL[k], w[k], w[k + 1], w[k] * 0.8, w[k + 1] * 0.8);
        tail.push(b); parent = b; at = [0, TAIL[k], 0];
      }
      const sp = rig.bone('spade', parent, at);
      tent(sp, 0, SPADE * 0.4, 0.024, 0.1, 0.02, 0.035); tent(sp, SPADE * 0.4, SPADE, 0.1, 0.004, 0.035, 0.004);
      tail.push(sp);
    }
    // the legs: y runs down, ridge to the front. Leg 0 is the beast's right, the tied one.
    const qLeg0 = basis([-1, 0, 0], [0, -1, 0], [0, 0, 1]);
    const HIP = [V(0.1, -0.1, -0.2), V(-0.1, -0.1, -0.2)];
    const legs = [0, 1].map((li) => {
      const th = rig.bone(`thigh${li}`, body, HIP[li].toArray(), { quat: qLeg0 });
      const sh = rig.bone(`shank${li}`, th, [0, THIGH, 0]);
      const ft = rig.bone(`foot${li}`, sh, [0, SHANK, 0]);
      tent(th, 0, THIGH, 0.06, 0.042, 0.05, 0.036); tent(sh, 0, SHANK, 0.042, 0.026, 0.036, 0.022);
      for (const a of [-0.6, 0, 0.6]) {
        const c = Math.cos(a), s = Math.sin(a), R = (x, y, z) => [x * c - y * s, x * s + y * c, z];
        panel(ft, [R(-0.016, 0, 0), R(0, 0, 0.02), R(0, TOE, 0)], [-c, -s, 1]);
        panel(ft, [R(0.016, 0, 0), R(0, 0, 0.02), R(0, TOE, 0)], [c, s, 1]);
      }
      return { th, sh, ft, pts: [V(), V(), V(), V()] };
    });
    for (const [bone, st] of store) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(st.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(st.n, 3));
      let i = 0;
      if (prints.has(bone)) g.setAttribute('uv', new THREE.Float32BufferAttribute(prints.get(bone), 2));
      rig.solid(bone, g, { under: () => st.u[i++] });
    }
    const reverse = D224 ? blend(PALETTE.blue, PALETTE.ink, 0.38) : PALETTE.redDark;
    // A double rule and a chain of hollow lozenges cross the pleats.
    const paperMat = MAT.make('skin', PALETTE.paper, { rough: 0.92, rim: 0.1, under: reverse,
      paint(base) {
        const u = uv().x.fract().sub(0.5).abs(), v = uv().y;
        const line = (a, w) => float(1).sub(smoothstep(w, w + 0.006, a.abs()));
        const diamond = u.mul(0.33).add(v.sub(0.625).abs());
        const band = line(v.sub(0.395), 0.01).max(line(v.sub(0.36), 0.004)).max(line(diamond.sub(0.128), 0.007));
        const gold = vec3(...new THREE.Color(PALETTE.amber).toArray());
        const blood = vec3(...new THREE.Color(PALETTE.redDark).toArray());
        const ink = smoothstep(0.755, 0.767, v).max(line(diamond, 0.085));
        return mix(mix(base, blood, ink), gold, band.max(line(diamond, 0.028)).max(line(v.sub(0.80), 0.01)));
      } });
    const paper = rig.build(paperMat);
    root.add(paper);

    // ------------------------------------------------------------------ the cord
    const cordRig = D223 ? makeRig(kit, { radial: 6 }) : null;
    const cord = cordRig ? cordRig.rod(CORD_N, { radius: () => CORD_R, rings: 1, side: 6, cap: 'round', jointed: true }) : null;
    const cordMesh = cordRig ? cordRig.build(MAT.make('skin', PALETTE.red, { rough: 0.95, rim: 0.2 })) : null;
    if (cordMesh) root.add(cordMesh);
    const cordPts = Array.from({ length: CORD_N + 1 }, () => V());

    // ------------------------------------------------------------------ the eyes
    const eyes = D222 ? makeEyes(kit, 2, { pupil: 'slit', seed: 22, lidOpen: 0.8, palette: { skin: PALETTE.paper, sclera: PALETTE.ink, wet: reverse, deep: PALETTE.ink } }) : null;
    if (eyes) root.add(eyes.group);

    // ------------------------------------------------------------------ the beat script
    const INIT = { hop: 0, out: 0, grow: 0, rear: 0, dive: 0, legs: 0, tail: 0, n1: 0, n2: 0, lid: 0.14, wopen: 0, pleat: 0, flap: 0, lunge: 0, taut: 0, jaw: 0, turn: 0 };
    const beatFlap = [];
    const fl = (at, dur, v, how, cue, cueAt = dur - 0.02) => beatFlap.push({ at, dur, how, set: { flap: v }, ...(cue ? { cue, cueAt } : {}) });
    fl(2.38, 0.16, 0.6, 'smooth'); fl(2.55, 0.13, -0.35, 'strike'); fl(2.72, 0.36, 1, 'smooth');
    fl(3.08, 0.26, -1, 'smooth', ['creak', { at: 'wingL', strength: 0.4, bulk: 0.5 }], 0.12); fl(3.35, 0.31, 1, 'smooth');
    fl(3.66, 0.2, -1, 'smooth', ['creak', { at: 'wingR', strength: 0.4, bulk: 0.5 }], 0.1); fl(3.86, 0.16, 0.55, 'smooth');
    fl(4.04, 0.12, -0.6, 'strike', ['creak', { at: 'wingL', strength: 0.5, bulk: 0.4 }]); fl(4.2, 0.24, 1, 'smooth');
    for (const a of [4.46, 4.84, 5.22]) { fl(a, 0.14, -1, 'strike', ['snap', { at: a === 4.84 ? 'wingR' : 'wingL', strength: 0.7, bulk: 0.45 }], 0.12); fl(a + 0.15, 0.22, 1, 'smooth'); }
    fl(5.62, 0.2, -0.7, 'strike'); fl(5.83, 0.3, 0.3, 'smooth');
    const pulse = (ch, lo) => [4.46, 4.84, 5.22].flatMap((a) => [{ at: a, dur: 0.14, how: 'strike', set: { [ch]: 1 } }, { at: a + 0.15, dur: 0.2, how: 'smooth', set: { [ch]: lo } }]);
    const script = makeBeats({
      init: INIT,
      beats: [
        { at: 0.02, dur: 0.1, how: 'strike', set: { hop: 1, legs: 0.25 }, cue: ['snap', { at: 'body', strength: 0.6, bulk: 0.3 }], cueAt: 0.08 },
        { at: 0.13, dur: 0.22, how: 'smooth', set: { hop: 0 } },
        { at: 0.2, dur: 1.05, how: 'smooth', set: { out: 1 }, cue: ['scrape', { at: 'body', strength: 0.4, bulk: 0.3 }], cueAt: 0.25 },
        { at: 0.6, dur: 0.6, how: 'smooth', set: { legs: 1 } },
        { at: 0.95, dur: 0.9, how: 'smooth', set: { grow: 1 } },
        { at: 1.0, dur: 0.75, how: 'smooth', set: { rear: 1 } },
        ...[0, 1, 2, 3].map((k) => ({ at: 0.96 + 0.2 * k, dur: 0.18, how: 'smooth', set: { tail: 0.22 * (k + 1) }, cue: ['tick', { at: 'tail', strength: 0.35, bulk: 0.2, minor: true }], cueAt: 0.16 })),
        { at: 1.25, dur: 0.15, how: 'strike', set: { n1: 0.86 }, cue: ['snap', { at: 'head', strength: 0.7, bulk: 0.35 }], cueAt: 0.17 },
        { at: 1.6, dur: 0.13, how: 'strike', set: { n2: 0.86 }, cue: ['tick', { at: 'head', strength: 0.6, bulk: 0.25 }], cueAt: 0.15 },
        { at: 1.76, dur: 0.16, how: 'smooth', set: { lid: 1 } },
        { at: 1.12, dur: 0.6, how: 'smooth', set: { wopen: 1 } },
        { at: 1.9, dur: 0.6, how: 'creep', set: { pleat: 0.3 } },
        ...[0, 1, 2, 3].map((k) => ({ at: 1.95 + 0.14 * k, cue: ['tick', { at: k % 2 ? 'wingR' : 'wingL', strength: 0.3 + 0.05 * k, bulk: 0.15, minor: true }] })),
        { at: 2.55, dur: 0.13, how: 'strike', set: { pleat: 1.12 }, cue: ['snap', { at: 'body', strength: 1, bulk: 0.6 }], cueAt: 0.16 },
        { at: 2.69, dur: 0.3, how: 'smooth', set: { pleat: 1 }, cue: ['creak', { at: 'wingL', strength: 0.29, bulk: 0.24 }], cueAt: 0.1 },
        { at: 2.9, dur: 0.5, how: 'smooth', set: { turn: 1 } },
        ...beatFlap,
        { at: 3.88, dur: 0.18, how: 'strike', set: { lunge: 1, dive: 1 } },
        { at: 4.08, dur: 0.3, how: 'smooth', set: { lunge: 0.8, dive: 0.4 } },
        ...pulse('lunge', 0.82),
        { at: 5.6, dur: 0.4, how: 'smooth', set: { lunge: 0.25, dive: 0 } },
        { at: 4.0, dur: 0.06, how: 'strike', set: { taut: 1 }, cue: ['thud', { at: 'ring', strength: 0.9, bulk: 0.6 }], cueAt: 0.05 },
                { at: 4.1, dur: 0.28, how: 'smooth', set: { taut: 0.45 } },
        ...pulse('taut', 0.45),
        { at: 5.6, dur: 0.3, how: 'smooth', set: { taut: 0 } },
        { at: 3.92, dur: 0.12, how: 'strike', set: { jaw: 1 }, cue: ['snap', { at: 'head', strength: 0.6, bulk: 0.4 }], cueAt: 0.06 },
        { at: 5.6, dur: 0.4, how: 'smooth', set: { jaw: 0.3 } },
      ],
    });
    // a released crease keeps opening, slowly, on the logarithm of the time since it let go
    const creep = (t, t0) => (t > t0 ? Math.min(1, Math.log1p(3 * (t - t0)) / Math.log1p(15)) : 0);

    // ------------------------------------------------------------------ sound
    const heard = [];
    let now = 0;
    const cueAt = { body: V(), head: V(), tail: V(), wingL: V(), wingR: V(), ring: V() };
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      kit.cue(name, { p: cueAt[o.at] || cueAt.body, strength: o.strength, bulk: o.bulk });
    }

    // ------------------------------------------------------------------ state
    const follow = kit.follow({ hold: 0.45, cut: 0.75, rate: 1.1 });
    let woke = null, lastWoke = null, prevT = -1, prevSettle = -1, probe = {}, pushHeld = 0;
    const q = Q(), q2 = Q(), qB = Q(), qBi = Q(), qLng = Q();
    const v = V(), w = V(), P = V(), P0 = V(), M1 = V(), C1 = V(), H = V(), cam = V(), dirL = V(), tgt = V(), tb = V();
    const ringP = V(), coilC = V(), E = V(), Mp = V(), A = V(), hipW = V(), dL = V();
    const RING_AT = V(0.082, -0.468, -0.605);
    const rootInv = new THREE.Matrix4(), m4 = new THREE.Matrix4();
    const neckPts = Array.from({ length: 5 }, () => V()), tailPts = Array.from({ length: 7 }, () => V()), bodyPts = [V(), V(), V()];
    const guard = [];
    for (const p of neckPts) guard.push(p); for (const p of tailPts) guard.push(p);
    for (const wg of wings) for (const p of wg.tips) guard.push(p);
    for (const lg of legs) for (const p of lg.pts) guard.push(p);
    for (const p of bodyPts) guard.push(p);
    const extra = Array.from({ length: 6 }, () => V());   // horn tips, the spade's corners, the body's widest edges
    for (const p of extra) guard.push(p);
    const at = (bone, x, y, z, out) => out.set(x, y, z).applyMatrix4(m4.multiplyMatrices(rootInv, bone.matrixWorld));
    const bend = (bone, a, yaw = 0, base = null) => {
      q.setFromAxisAngle(AX, -a);
      if (yaw) q.premultiply(q2.setFromAxisAngle(AZ, yaw));
      if (base) q.premultiply(base);
      bone.quaternion.copy(q);
    };
    /** Where a cord from a (in the room) to b crosses the door's mouth, kept off its lip and the boards. */
    function lip(a, b, out) {
      const u = b.z > a.z + 1e-4 ? clamp01((0.02 - a.z) / (b.z - a.z)) : 1;
      out.lerpVectors(a, b, u);
      const f = kit.fold, xl = Math.max(-w2 + 0.08, f && f.x1 - f.x0 > 1e-4 ? f.x1 + 0.06 : -w2);
      out.x = Math.max(xl, Math.min(w2 - 0.08, out.x)); out.y = Math.max(-h2 + 0.05, Math.min(h2 - 0.08, out.y));
      return out;
    }
    const ch = (name, t, k) => lerp(script.get(name, t), INIT[name], k);
    const LEG_STRAIGHT = THIGH + SHANK;
    const PITCH_UP = 0.85, PITCH_DIVE = 0.6;

    function update(s) {
      const staticPose = s.phase === 'static';
      const fs = staticPose ? 0 : (s.fromStatic || 0);
      const settle = staticPose ? 1 : (s.settle || 0);
      if (staticPose && !woke) lastWoke = null;
      const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs, t: lastWoke.t } : null);
      const wl = Wk ? sm(clamp01(Wk.wake / 0.7)) : 0;
      const wkYaw = Wk ? Wk.yaw * wl : 0, wkPitch = Wk ? Wk.pitch * wl : 0, wt = Wk ? Wk.t || 0 : 0;
      const t = staticPose ? 0 : s.t;
      const ct = frozen ? frozen(t) : t;
      const perform = !staticPose && !woke;
      now = t;
      if (t < prevT) { prevT = -1; prevSettle = -1; pushHeld = 0; }
      // going home: the creases close in the reverse of the order they opened
      const kS = (a, b) => (staticPose ? 1 : Math.max(fs, ss(a, b, settle)));
      const kJ = kS(0, 0.2), kW = kS(0, 0.3), kG = kS(0.04, 0.42), kL = kS(0.12, 0.42), kT = kS(0.16, 0.46), kWo = kS(0.22, 0.52), kN = kS(0.26, 0.56), kOut = kS(0.42, 0.96);
      const live = 1 - kOut;

      // ---- where it goes and how large
      stage.view();
      cam.copy(stage.cam.pos);
      const cal = kit.calendar ? kit.calendar() : null;
      const hx = cal ? Math.max(-0.55, Math.min(0.55, (cal.x0 + cal.x1) / 4)) : 0.3;
      H.set(hx, 1.05, 1.55);
      const S = Math.max(0.35, SIZE * stage.fitView(H, 1.45 * SIZE));
      P0.set(-0.06, -h2 + 0.3 * S0 + 0.022, -0.71);
      M1.set(-0.02, -0.1, 0.78);
      C1.subVectors(M1, P0).normalize();
      const yawPath = Math.atan2(C1.x, C1.z), pitchPath = Math.asin(C1.y);
      C1.multiplyScalar(0.45).add(M1);
      dirL.subVectors(cam, H).normalize(); dirL.y -= 0.12; dirL.normalize();
      const yawOut = Math.atan2(cam.x - H.x, cam.z - H.z) + (hx >= 0 ? -0.15 : 0.15);

      // ---- the cord's length: what reaches the ankle at the far end of the throw with the leg straight
      const rp = kit.interior && kit.interior.prop && kit.interior.prop('ring');
      if (rp) ringP.copy(rp.p); else ringP.copy(RING_AT);
      coilC.set(ringP.x + 0.15, -h2, ringP.z + 0.02);
      E.set(coilC.x, -h2 + CORD_R, coilC.z + COIL_R);
      const cordLen = (yawO, dir, size) => {
        qLng.setFromAxisAngle(AY, yawO).multiply(q.setFromAxisAngle(AX, -(PITCH_UP - PITCH_DIVE)));
        hipW.copy(HIP[0]).multiplyScalar(size).applyQuaternion(qLng).add(H).addScaledVector(dir, LUNGE * size);
        lip(E, hipW, Mp);
        return E.distanceTo(Mp) + Mp.distanceTo(hipW) - LEG_STRAIGHT * size;
      };
      // at rest the length is the one a viewer square on to the door would give, so the coil does not turn with the camera
      w.set(0, 0, 4).sub(H).normalize(); w.y -= 0.12; w.normalize();
      const LCrest = cordLen(Math.atan2(-H.x, 4 - H.z) + (hx >= 0 ? -0.15 : 0.15), w, SIZE);
      const LC = kOut >= 1 ? LCrest : lerp(cordLen(yawOut, dirL, S), LCrest, kOut);

      // ---- the body
      const o = ch('out', ct, kOut), grow = ch('grow', ct, kG), rear = ch('rear', ct, kG), dive = ch('dive', ct, kJ);
      const lunge = ch('lunge', ct, kJ), taut = D223 ? ch('taut', ct, kJ) : 0, hop = ch('hop', ct, kJ);
      const flap = ch('flap', ct, kW), wopen = ch('wopen', ct, kWo);
      const Sg = lerp(S0, S, grow);
      if (o < 0.45) P.lerpVectors(P0, M1, o / 0.45);
      else { const k = (o - 0.45) / 0.55, k1 = 1 - k; P.set(0, 0, 0).addScaledVector(M1, k1 * k1).addScaledVector(C1, 2 * k1 * k).addScaledVector(H, k * k); }
      const air = ss(0.5, 1, o);
      const brush = staticPose ? 0 : ss(-0.52, -0.34, P.z) * (1 - ss(-0.06, 0.12, P.z));
      P.x -= 0.15 * brush;
      { const lu = ch('legs', ct, kL); P.y += 0.14 * S0 * 4 * lu * (1 - lu) * (1 - air); }
      P.y += 0.05 * hop + air * Sg * (-0.035 * ch('flap', ct - 0.05, kW) + 0.02 * Math.sin(1.7 * ct));
      P.x += air * Sg * 0.03 * Math.sin(1.1 * ct + 1);
      P.addScaledVector(dirL, LUNGE * S * lunge * (D223 ? 1 : 1.25));
      // Bank across the board before the turn. The bound foot drags the body sideways.
      const bank = air * wopen * (1 - 0.76 * lunge);
      const yaw = lerp(lerp(0.3, yawPath, ss(0, 0.14, o)), yawOut, air) - 0.87 * bank + 0.09 * air * Math.sin(0.9 * ct);
      const pitch = lerp(lerp(0, pitchPath, ss(0, 0.14, o)), PITCH_UP + 0.1 * creep(ct, 1.75), rear) - PITCH_DIVE * dive + 0.05 * hop;
      qB.setFromAxisAngle(AY, yaw).multiply(q.setFromAxisAngle(AX, -pitch)).multiply(q.setFromAxisAngle(AZ, 0.18 * bank + 0.27 * lunge + 0.07 * air * Math.sin(1.3 * ct)));
      qBi.copy(qB).invert();

      // ---- what the head looks at
      const pn = perform ? s.pointerNow : null;
      const turn = ch('turn', ct, kJ);
      if (pn) tgt.set(pn.x, pn.y, Math.max(pn.z, 0) + 0.4).lerp(cam, 0.6); else tgt.copy(cam);
      if (Wk) tgt.set(cam.x * 0.2 + wkYaw * 2.2, wkPitch * 1.6, 3);
      tb.copy(tgt).sub(P).applyQuaternion(qBi);
      const aimYaw = Math.max(-0.8, Math.min(0.8, Math.atan2(tb.x, Math.max(0.2, tb.z)))) * (Wk ? wl : turn * air);
      const aimPitch = Math.max(-0.4, Math.min(0.5, Math.atan2(tb.y - 0.5 * Sg, Math.hypot(tb.x, tb.z)))) * (Wk ? wl : turn * air);

      // ---- the neck: a pleat of three sections and the head, each opening a little after the one before
      {
        const NA = (d) => ch('n1', ct - d, kN) + 0.14 * creep(ct - d, 1.4) * (1 - kN);
        const NB = (d) => ch('n2', ct - d, kN) + 0.14 * creep(ct - d, 1.73) * (1 - kN);
        const lg = (d) => ch('lunge', ct - d, kJ);
        const sway = air * (1 - 0.6 * lunge);
        const a0 = lerp(lerp(100, 13, NA(0)), 72, lg(0)) + 5 * sway * Math.sin(1.9 * ct);
        const a1 = lerp(lerp(-118, 34, NA(0.07)), 8, lg(0.05)) + 6 * sway * Math.sin(1.9 * ct - 0.9);
        const a2 = lerp(lerp(118, 49, NB(0.03)), -4, lg(0.1)) - 34 * wl + 5 * sway * Math.sin(1.9 * ct - 1.8);
        const ah = lerp(lerp(-40, 69, NB(0.06)), 53, lg(0.15)) - 20 * wl - aimPitch * 40 + 4 * sway * Math.sin(2.3 * ct - 2.6);
        q2.setFromAxisAngle(AX, a0 * D2R); neck[0].quaternion.copy(q2).multiply(qNeck0);
        bend(neck[1], a1 * D2R, aimYaw * 0.25);
        bend(neck[2], a2 * D2R, aimYaw * 0.3);
        bend(head, ah * D2R, aimYaw * 0.45);
        const jw = ch('jaw', ct - 0.05, kJ);
        bend(jaw, (5 + 36 * jw + 5 * wl + 3 * jw * Math.sin(9 * ct)) * D2R);
      }
      // ---- the tail: folded it is a ladder of crimps over the rump; let go it hangs and counters the wings
      {
        const sway = air;
        for (let k = 0; k < 6; k++) {
          const d = 0.035 * k;
          const un = clamp01((ch('tail', ct - d, kT) * 5.2 - k * 0.8)) * (1 - kT) + 0;
          const u = Math.min(1.12, un + 0.12 * creep(ct - d, 1.8) * (1 - kT) * (un > 0 ? 1 : 0));
          const folded = k === 0 ? -5 : (k % 2 ? -118 : 118);
          const open = (k === 0 ? 30 : 11) - 14 * ch('lunge', ct - 0.05 - d, kJ) + 5 * ch('flap', ct - 0.12 - d, kW) * sway;
          const yw = sway * (0.16 * Math.sin(1.5 * ct - 0.7 * k) + (k === 0 ? 0.61 : -0.08) * bank) * u;
          bend(tail[k], lerp(folded, open, u) * D2R, yw, k === 0 ? qTail0 : null);
        }
      }
      // ---- the wings
      for (const wg of wings) {
        const wi = wg.sx > 0 ? 0 : 1;
        const fd = wi ? 0.03 : 0;             // the left wing two frames behind the right
        const fv = ch('flap', ct - fd, kW);
        const wo = wi ? wopen : ch('wopen', ct - 0.06, kWo);
        const wakeEl = wi ? 0.16 * wl * (0.7 + 0.3 * Math.sin(1.4 * wt)) : 0.05 * wl;
        const el = lerp(0.32 + wakeEl, 0.02 + fv * (wi ? 0.49 : 0.37) - 0.2 * dive + (wi ? -0.43 : 0.25) * lunge, wo);
        const sw = lerp(78 * D2R, (-30 + 26 * ch('lunge', ct - fd, kJ) * (0.8 + 0.2 * fv)) * D2R, wo);
        const tw = lerp(72 * D2R, 0, wo);
        const p0 = ch('pleat', ct - fd, kW);
        // the mean plane of a zigzag leans by half its fold; turn the root back by that once it is open
        const rho0 = lerp(RHO_SHUT, RHO_OPEN, Math.min(1.12, p0));
        q.setFromAxisAngle(AY, wg.sx * sw).multiply(q2.setFromAxisAngle(AZ, wg.sx * el)).multiply(wingBase[wi])
          .multiply(q2.setFromAxisAngle(AX, wg.up * tw + wg.up * 0.5 * rho0 * clamp01(p0)));
        wg.root.quaternion.copy(q);
        for (let i = 1; i < NP; i++) {
          const d = fd + 0.03 * i;
          // going home the trailing pleats shut first
          const kPl = staticPose ? 1 : ss(0.04 * (NP - 1 - i), 0.2 + 0.04 * (NP - 1 - i), settle / 0.34);
          let pl = lerp(script.get('pleat', ct - d), 0, Math.max(fs, kPl));
          { const f1 = 0.5 + 0.5 * ch('flap', ct - d, kW); pl -= 0.3 * f1 * f1 * clamp01(pl) * (1 - 0.4 * i / NP); }
          pl -= (wi ? 0.66 : 0.16) * taut * clamp01(pl) * (i / NP);
          pl += (wi ? 0.05 * wl * (0.6 + 0.4 * Math.sin(1.4 * wt + i)) : 0);
          pl += 0.03 * creep(ct, 2.7) * clamp01(pl);
          const rho = lerp(RHO_SHUT, RHO_OPEN, Math.min(1.15, pl));
          wg.pl[i].quaternion.setFromAxisAngle(AZ, ALPHA).multiply(q2.setFromAxisAngle(AX, (i % 2 ? -1 : 1) * wg.up * rho));
        }
      }
      // ---- the legs: folded under, then hanging; the tied one is the cord's when it comes taut
      body.position.copy(P); body.quaternion.copy(qB); body.scale.setScalar(Sg);
      hipW.copy(HIP[0]).multiplyScalar(Sg).applyQuaternion(qB).add(P);
      lip(E, hipW, Mp);
      for (let li = 0; li < 2; li++) {
        const lg = legs[li], d = li ? 0.05 : 0;
        const u = ch('legs', ct - d, kL);
        const pad = air * (li ? 1 : 1 - taut);
        const f = li ? 1.7 : 3.4, u1 = ch('legs', ct - d - 0.07, kL), u2 = ch('legs', ct - d - 0.14, kL);
        const a0 = lerp(78, -34 + 16 * pad * Math.sin(f * ct + li * 2) + 30 * ch('lunge', ct - 0.04 - d, kJ), u);
        const a1 = lerp(-150, 78 + 24 * pad * Math.sin(f * ct - 0.9 + li * 2) - 30 * ch('lunge', ct - 0.1 - d, kJ), u1);
        const a2 = lerp(150, -62 + 22 * pad * Math.sin(f * ct - 1.8 + li * 2) + 20 * ch('lunge', ct - 0.16 - d, kJ), u2);
        bend(lg.th, a0 * D2R, 0, qLeg0);
        if (!li && taut > 0) {
          dL.subVectors(Mp, hipW).normalize().applyQuaternion(qBi);
          q.setFromUnitVectors(v.set(0, -1, 0), dL).multiply(qLeg0);
          lg.th.quaternion.slerp(q, taut);
        }
        const tk = li ? 0 : taut;
        bend(lg.sh, a1 * (1 - tk) * D2R); bend(lg.ft, lerp(a2, -95, tk) * D2R);   // the foot turned square to the cord, the toes spread off it
      }

      // ---- measure: every joint in the root's space; keep all of it in front of the face
      rig.update(0);
      root.updateWorldMatrix(true, false);
      paper.updateMatrixWorld(true);
      rootInv.copy(root.matrixWorld).invert();
      for (let k = 0; k < 3; k++) at(neck[k], 0, 0, 0, neckPts[k]);
      at(head, 0, 0, 0, neckPts[3]); at(head, 0, HEAD, 0.02, neckPts[4]);
      for (let k = 0; k < 6; k++) at(tail[k], 0, 0, 0, tailPts[k]);
      at(tail[5], 0, SPADE, 0, tailPts[6]);
      for (const wg of wings) {
        at(wg.root, 0, 0, 0, wg.tips[0]);
        for (let i = 0; i < NP; i++) at(wg.pl[i], RAY[i], 0, 0, wg.tips[i + 1]);
        at(wg.pl[NP - 1], RAY[NP] * Math.cos(ALPHA), RAY[NP] * Math.sin(ALPHA), 0, wg.tips[NP + 1]);
      }
      for (const lg of legs) { at(lg.th, 0, 0, 0, lg.pts[0]); at(lg.sh, 0, 0, 0, lg.pts[1]); at(lg.ft, 0, 0, 0, lg.pts[2]); at(lg.ft, 0, TOE, 0, lg.pts[3]); }
      at(head, 0.15 * HS, -0.34 * HS, 0.24 * HS, extra[0]); at(head, -0.15 * HS, -0.34 * HS, 0.24 * HS, extra[1]);
      at(tail[5], 0.1, SPADE * 0.4, 0, extra[2]); at(tail[5], -0.1, SPADE * 0.4, 0, extra[3]);
      at(body, 0.2, -0.12, -0.05, extra[4]); at(body, -0.2, -0.12, -0.05, extra[5]);
      at(body, 0, 0.1, 0.3, bodyPts[0]); at(body, 0, 0.12, 0, bodyPts[1]); at(body, 0, 0, -0.45, bodyPts[2]);
      let push = 0;
      if (!staticPose) for (const p of guard) {
        // a point beside the opening has to be in front of the face; one inside the opening or deep in the room need not
        const ex = Math.max(Math.abs(p.x) - (w2 - 0.1), Math.abs(p.y) - (h2 - 0.1));
        if (ex > 0 && (air > 0 || p.z > -0.2)) push = Math.max(push, (0.1 - p.z) * clamp01(ex / 0.08) * lerp(clamp01((p.z + 0.2) / 0.1), 1, air));
      }
      if (staticPose) pushHeld = 0; else { pushHeld = Math.max(push, pushHeld - 0.5 * Math.min(0.05, s.dt || 0)); push = pushHeld; }
      if (push > 0) { body.position.z += push; P.z += push; for (const p of guard) p.z += push; }
      // leaving, the folded blades brush the boards
      if (perform && brush > 0.3) { v.copy(wings[1].tips[3]); kit.keepOut(v, 0.17, 0.6); }
      rig.update(0);

      // ---- the eyes
      if (eyes) for (let n = 0; n < 2; n++) {
        const e = eyes.at(n), seat = eyeSeat[n];
        m4.multiplyMatrices(rootInv, head.matrixWorld);
        v.copy(seat.p).applyMatrix4(m4); v.z += push;
        head.getWorldQuaternion(q); root.getWorldQuaternion(q2); q.premultiply(q2.invert()).multiply(seat.q);
        e.place(v, q, EYE_R * Sg);
        const lid = lerp(ch('lid', ct - 0.04 * n, kJ), 1, wl) * (1 - 0.25 * dive);
        e.setLids(lid);
        e.setPupil(lerp(0.5 - 0.3 * lunge, 0.4 - 0.1 * wl, kOut));
        if (staticPose || kOut === 1) {
          // woken, the eyes lead the head by the same angles; nothing at rest, and no wrap when the socket faces away
          e.setGaze(Math.max(-0.5, Math.min(0.5, wkYaw * 0.9)) + 0.012 * wl * M.fixate(wt, 22 + n), Math.max(-0.4, Math.min(0.4, wkPitch * 0.9)) + 0.009 * wl * M.fixate(wt, 25 + n));
        } else {
          const gaze = e.aim(root.localToWorld(w.copy(tgt)), ct, { micro: 0.5 * live });
          e.setGaze(lerp(gaze.yaw, wkYaw * 0.9, kOut), lerp(gaze.pitch, wkPitch * 0.9, kOut));
        }
      }

      // ---- the cord: ring, coil, the door's lip, the ankle
      A.copy(legs[0].pts[2]);
      if (cord) {
        lip(E, A, Mp);
        const span = E.distanceTo(Mp) + Mp.distanceTo(A), l1 = E.distanceTo(Mp);
        const slack = Math.max(0, LC - span), allow = Math.min(slack, 0.02 + 0.05 * span);
        const coil = slack - allow, turns = coil / (2 * Math.PI * COIL_R);
        E.y = -h2 + CORD_R + turns * 2.3 * CORD_R;
        const droop = Math.sqrt(3 * span * allow / 8) * 0.8;
        const total = coil + span;
        const quiver = 0.012 * S * taut * Math.sin(24 * ct);
        for (let k = 0; k <= CORD_N; k++) {
          const sA = (k / CORD_N) * total, p = cordPts[k];
          if (k === 0) { p.copy(ringP); continue; }
          if (sA < coil) {
            const th = (coil - sA) / COIL_R;
            p.set(coilC.x + Math.sin(th) * COIL_R, -h2 + CORD_R + (sA / (2 * Math.PI * COIL_R)) * 2.3 * CORD_R, coilC.z + Math.cos(th) * COIL_R);
          } else {
            const d = sA - coil, u = span > 1e-6 ? d / span : 0;
            if (d < l1) p.lerpVectors(E, Mp, l1 > 1e-6 ? d / l1 : 0); else p.lerpVectors(Mp, A, (d - l1) / Math.max(1e-6, span - l1));
            p.y -= droop * 4 * u * (1 - u);
            p.x += quiver * Math.sin(Math.PI * u);
            if (k < CORD_N) kit.keepOut(p, CORD_R * 1.5, 0);
          }
        }
        cord.set(cordPts);
        cordRig.update(0);
        // the ring answers the cord: jerked up as it comes taut, rattled while the beast strains
        if (perform && kit.interior && taut > 0.5 && s.dt > 0) kit.interior.touch(ringP, ct < T_TAUT + 0.15 ? 1 : 0.4, 0.02);
      }

      // ---- sound
      cueAt.body.copy(P); cueAt.head.copy(neckPts[3]); cueAt.tail.copy(tailPts[3]); cueAt.ring.copy(ringP);
      cueAt.wingL.copy(wings[1].tips[3]); cueAt.wingR.copy(wings[0].tips[3]);
      if (perform && fs < 0.5) {
        if (prevT >= 0 && settle <= 0) script.cues(frozen ? frozen(prevT) : prevT, ct, say);
        const xK = (a) => prevSettle >= 0 && prevSettle < a && settle >= a;
        if (xK(0.04)) say('creak', { at: 'wingL', strength: 0.35, bulk: 0.4 });
        if (xK(0.2)) say('tick', { at: 'wingR', strength: 0.4, bulk: 0.2 });
        if (xK(0.55)) say('tick', { at: 'head', strength: 0.4, bulk: 0.25 });
        if (xK(0.7)) say('scrape', { at: 'body', strength: 0.3, bulk: 0.3 });
        if (xK(0.95)) say('thud', { at: 'body', strength: 0.3, bulk: 0.3 });
      }
      if (perform) { prevT = t; prevSettle = settle; }
      probe = { ct, S, Sg, o, push, taut, LC, low: Math.min(...guard.map((p) => p.z)), lowAt: guard.indexOf(guard.reduce((a, b) => (b.z < a.z ? b : a))) };
    }

    const pt = (p, r) => [p.x, p.y, p.z, r];
    const qFrame = () => qB.toArray();   // limbs are measured in the body's frame
    const part = (name, pts, r, objects = []) => ({ name, group: 'beast', objects, ...(name === 'body' ? {} : { frame: qFrame }), probe: () => pts.map((p, i) => pt(p, (typeof r === 'function' ? r(i) : r) * body.scale.x)) });
    root.userData.parts = [
      part('body', bodyPts, 0.12, [paper]),
      part('neck', neckPts, 0.06), part('tail', tailPts, (i) => 0.06 - 0.006 * i),
      part('wing right', [0, 1, 3, 5, NP + 1].map((i) => wings[0].tips[i]), 0.03), part('wing left', [0, 1, 3, 5, NP + 1].map((i) => wings[1].tips[i]), 0.03),
      part('leg tied', legs[0].pts, 0.035), part('leg free', legs[1].pts, 0.035),
      ...(cord ? [{ name: 'cord', group: 'beast', objects: [cordMesh], probe: () => [8, 24, 40, 52, 62].map((k) => pt(cordPts[k], CORD_R)) }] : []),
      ...(eyes ? [0, 1].flatMap((n) => eyes.at(n).parts(root, `eye ${n + 1}`).map((p) => ({ ...p, group: 'beast' }))) : []),
    ];
    // for tools/chains.mjs: each limb as capsules down its creases
    root.userData.chains = () => {
      const k = body.scale.x, collar = [bodyPts[1].x, bodyPts[1].y, bodyPts[1].z, 0.34 * k];
      return [
        { name: 'neck', pts: neckPts.map((p, i) => pt(p, (0.05 - 0.006 * i) * k)) },
        { name: 'tail', pts: tailPts.map((p, i) => pt(p, (0.045 - 0.005 * i) * k)) },
        { name: 'leg tied', pts: legs[0].pts.map((p) => pt(p, 0.03 * k)) },
        { name: 'leg free', pts: legs[1].pts.map((p) => pt(p, 0.03 * k)) },
        { name: 'wing right, leading edge', pts: [wings[0].tips[0], wings[0].tips[1]].map((p) => pt(p, 0.012 * k)) },
        { name: 'wing left, leading edge', pts: [wings[1].tips[0], wings[1].tips[1]].map((p) => pt(p, 0.012 * k)) },
        { name: 'wing right, trailing edge', pts: [wings[0].tips[0], wings[0].tips[NP + 1]].map((p) => pt(p, 0.012 * k)) },
        { name: 'wing left, trailing edge', pts: [wings[1].tips[0], wings[1].tips[NP + 1]].map((p) => pt(p, 0.012 * k)) },
      ].map((c) => ({ ...c, collar })).concat([
        ...(cord ? [{ name: 'cord', from: 0, pts: [34, 40, 46, 52, 57, 61].map((i) => pt(cordPts[i], CORD_R)) }] : []),
      ]);
    };
    root.userData.probe = () => probe;

    const self = {
      root,
      update,
      look(s) {
        const a = follow.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch, t: s.t };
        try { update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
    update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
