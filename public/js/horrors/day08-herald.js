/* Day 8, D87: the herald. Beyond the door is the night sky, the aurora and the fog bank (interiors.js,
 * 'aurora'), and out of the fog, through the back of the room, comes one animal: an oarfish, a silver ribbon
 * of a body with no end to it that anyone sees, a crimson fin rippling down the whole of its back, a crest of
 * long rays on its head, two long oars under its chin and a round eye on each flank. It lies doubled back
 * across the wide room, tail in the fog, head to the right. Opened, the eye comes round to the viewer; the
 * head draws back and then comes out of the door, and the body pours after it across the whole view, round
 * a wide turn and back, until the head is side on in the middle of the screen. The crest goes up in three
 * cuts, the oars swing forward, the head comes round to face the viewer, thin as a blade, and the jaw drops.
 * Then it is hauled back the way it came, tail first, by whatever is out in the fog.
 *
 * One body, one path: the body is a jointed rod (entities/rig.js) whose joints sit at fixed distances down
 * one curve, so every part of it goes exactly where the head went and the whole pose is a pure function of
 * how far the head has got (follow the leader by arc length, as entities/swim.js does it). The curve stays
 * inside the room, leaves through the middle of the opening and stays in front of the face, so nothing is
 * pushed out of anything (no kit.keepOut, and so none of its single-frame jumps). Out of the door the body
 * grows (a scale that rises along the curve past the opening). The script is one list of beats.
 * Static form: doubled back across the room, crest and oars laid along it, jaw shut. */

import { uv, float, vec2, vec3, color, mix, smoothstep, sin, abs, fract, uniform, attribute, reflectVector, positionLocal, positionGeometry, mx_noise_float } from 'three/tsl';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeStage } from '../entities/stage.js';

const L = 11.5;            // the body from the snout back, in horror units at its size in the room; the tail is never seen
const NB = 115;            // bones down it
const SEGB = L / NB;
const R0 = 0.15;           // half its depth at the gill
const FLAT = 0.3, FLAT_HEAD = 0.4;   // its thickness as a share of its depth: a ribbon
const FINW = 0.042;        // half the height of the fin on its back
const RAYS = [0.3, 0.44, 0.55, 0.52, 0.44, 0.34, 0.25];          // the crest: the length of each ray, front to back
const FAN = [114, 101, 90, 80, 70, 60, 50].map((a) => a * Math.PI / 180);   // and the angle it stands at, from lying back
const OAR = 1.0;           // the two oars under the chin
const RED = '#C9382B';

const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Half the body's depth, b back from the snout: a blunt round face, deepest at the gill, a long slow taper. */
const depthAt = (b) => {
  const snout = 0.5 + 0.5 * Math.sqrt(1 - (1 - Math.min(1, Math.max(0, b) / 0.17)) ** 2);
  const head = 0.82 + 0.18 * sstep(0.12, 0.55, b);
  const taper = 1 - 0.72 * Math.pow(Math.min(1, Math.max(0, b) / L), 1.25);
  return R0 * snout * head * taper;
};
const flatAt = (b) => FLAT + (FLAT_HEAD - FLAT) * (1 - sstep(0.25, 0.8, b));

/** A monotone cubic through (xs, ys), xs evenly spaced (Fritsch and Butland's harmonic-mean slopes): the head's
 *  place on the curve as a smooth function of the script's `adv`, whatever the lengths between its stops. */
function pchip(xs, ys) {
  const n = xs.length, h = [], dl = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); dl.push((ys[i + 1] - ys[i]) / h[i]); }
  m[0] = dl[0]; m[n - 1] = dl[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = dl[i - 1] * dl[i] <= 0 ? 0 : (2 * dl[i - 1] * dl[i]) / (dl[i - 1] + dl[i]);
  return (x) => {
    if (x <= xs[0]) return ys[0] + (x - xs[0]) * m[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

const BACK_AT = 0.3;       // where the haul back leaves the head: in the mouth of the door

/* The performance. `adv` is how far the head has got: 0 at rest in the room, 1 out of the door, 2 side on in
 * the middle of the view, 3 turned to face the viewer, a little past 3 nearer still. `back` hauls it from wherever that is to BACK_AT, by distance along the curve. */
const script = makeBeats({
  init: { adv: 0, back: 0, crest: 0, gape: 0, oar: 0, look: 0 },
  beats: [
    // it notices: the eye comes round, the head draws back, the crest flicks
    { at: 0.2, dur: 0.08, how: 'cut', set: { look: 1 }, cue: ['tick', { strength: 0.3, bulk: 0.1 }], cueAt: 0.08 },
    { at: 0.38, dur: 0.45, how: 'lunge', set: { adv: -0.08 } },
    { at: 0.5, dur: 0.1, how: 'lunge', set: { crest: 0.16 } },
    { at: 0.7, dur: 0.2, how: 'creep', set: { crest: 0 } },
    // one move: it gathers speed out of the door, crosses the view at its fastest, goes round the turn and
    // glides to a stop side on in the middle
    { at: 0.95, dur: 0.42, how: 'strike', set: { adv: 1 }, cue: ['wet', { strength: 0.6, bulk: 0.7 }], cueAt: 0.2 },
    { at: 1.37, dur: 2.85, how: 'lunge', set: { adv: 2 }, cue: ['scrape', { strength: 0.5, bulk: 0.9 }] },
    { at: 2.0, dur: 0.12, how: 'lunge', set: { crest: 0.3 }, cue: ['tick', { strength: 0.3, bulk: 0.15 }] },
    { at: 2.3, dur: 0.6, how: 'creep', set: { crest: 0.05 }, cue: ['creak', { strength: 0.4, bulk: 0.9 }] },
    { at: 3.1, cue: ['scrape', { strength: 0.35, bulk: 0.8 }] },
    // side on: the crest goes up in three cuts, the oars swing forward
    { at: 4.2, dur: 0.36, how: 'snap', set: { crest: 1 }, cue: ['tick', { strength: 0.5, bulk: 0.2 }], cueAt: 0.12 },
    { at: 4.44, cue: ['tick', { strength: 0.6, bulk: 0.2 }] },
    { at: 4.56, cue: ['snap', { strength: 0.8, bulk: 0.4 }] },
    { at: 4.45, dur: 0.45, how: 'lunge', set: { oar: 1 }, cue: ['creak', { strength: 0.45, bulk: 0.5 }] },
    // it comes round and at the viewer, gathering speed, and the jaw drops as it arrives
    { at: 5.0, dur: 0.85, how: 'strike', set: { adv: 2.8 }, cue: ['scrape', { strength: 0.5, bulk: 1 }], cueAt: 0.4 },
    { at: 5.85, dur: 1.1, how: 'lunge', set: { adv: 3.2 } },
    { at: 5.9, dur: 0.1, how: 'strike', set: { gape: 1 }, cue: ['thud', { strength: 1, bulk: 1 }], cueAt: 0.09 },
    { at: 6.4, cue: ['creak', { strength: 0.45, bulk: 1 }] },
    // the jaw shuts, and it is hauled back the way it came, tail first
    { at: 7.0, dur: 0.07, how: 'cut', set: { gape: 0 }, cue: ['snap', { strength: 0.9, bulk: 0.6 }], cueAt: 0.07 },
    { at: 7.08, dur: 0.24, how: 'lunge', set: { crest: 0, oar: 0 } },
    { at: 7.12, dur: 1.36, how: 'smooth', set: { back: 1 }, cue: ['scrape', { strength: 0.7, bulk: 1 }], cueAt: 0.3 },
    { at: 8.1, cue: ['wet', { strength: 0.55, bulk: 0.7 }] },
    { at: 8.46, cue: ['thud', { strength: 0.5, bulk: 0.8 }] },
    // with `back` at 1 the head is at BACK_AT whatever adv says, so adv changes hands unseen
    { at: 8.49, dur: 0.02, how: 'cut', set: { adv: BACK_AT } },
    { at: 8.53, dur: 0.02, how: 'cut', set: { back: 0 } },
  ],
});

export default {
  name: 'The herald',
  presentFor: 8.6,
  replayFrom: 0,

  build(kit) {
    const { THREE, clamp01, cavity } = kit;
    const root = new THREE.Group();
    const stage = makeStage(kit);
    const W2 = cavity.w / 2, D = cavity.d;
    const V = () => new THREE.Vector3();
    const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const G = kit.uniforms.grey;
    const inv = (a, b, x) => float(1).sub(smoothstep(a, b, x));

    /* ---- surfaces ------------------------------------------------------------------------------- */
    // What the silver reflects (material.envNode: it goes through the same BRDF as a lamp and lights nothing
    // else; the armillary's D63 is the pattern). In the room: the aurora overhead and behind, its violet edge,
    // the fog, the pale opening. Out in front: the same sky, the horizon, a cold key and the calendar's face.
    const envOf = (out) => {
      const R = reflectVector, up = R.y;
      const lobe = (x, y, z, p) => R.dot(vec3(x, y, z).normalize()).max(0).pow(p);
      const room = vec3(0.3, 0.95, 0.66).mul(smoothstep(-0.1, 0.8, up).mul(0.6))
        .add(vec3(0.55, 0.4, 0.85).mul(lobe(-0.4, 0.5, -0.7, 4).mul(0.4)))
        .add(vec3(0.5, 0.62, 0.66).mul(up.mul(up).mul(-30).exp().mul(0.3)))
        .add(vec3(0.75, 0.8, 0.9).mul(lobe(-0.3, 0.3, 1, 6).mul(0.55)));
      const night = vec3(0.26, 0.62, 0.5).mul(smoothstep(-0.05, 0.75, up).mul(0.6))
        .add(vec3(0.6, 0.66, 0.8).mul(up.mul(up).mul(-49).exp().mul(0.5)))
        .add(vec3(0.03, 0.06, 0.08).mul(smoothstep(0, 0.5, up.negate())))
        .add(vec3(0.95, 0.95, 1.0).mul(lobe(-0.35, 0.5, 0.8, 3).mul(0.5).add(lobe(-0.25, 0.3, 0.92, 40).mul(1.4))))
        .add(vec3(0.9, 0.55, 0.22).mul(smoothstep(0.15, 0.9, R.z.negate()).mul(0.4)));
      return mix(room, night, out).mul(float(1).sub(G.mul(0.8)));
    };

    // The hide, drawn from the body's own uv so it rides the animal: x runs from the tail (0) to the snout (1),
    // y round it (0.25 the back, 0.75 the belly). Silver, darker along the back and over the head, with the
    // oblique dark dashes and the spots an oarfish carries, the gill cover, the lateral line, old pale scars,
    // and the red of the fin's root along the ridge.
    const U = uv(), bu = float(1).sub(U.x).mul(L), hh = sin(U.y.mul(Math.PI * 2));
    const nz = (fx, fy, s) => mx_noise_float(vec3(bu.mul(fx), hh.mul(fy), s)).mul(0.5).add(0.5);
    const slow = nz(2.2, 1.3, 0.7), fine = nz(19, 7, 4.1);
    const flank = inv(0.45, 0.92, abs(hh));
    const bars = smoothstep(0.5, 0.86, sin(bu.mul(17).add(hh.mul(2.6)).add(slow.mul(5)))).mul(smoothstep(0.38, 0.62, fine)).mul(flank).mul(smoothstep(0.35, 0.7, bu));
    const spots = smoothstep(0.7, 0.78, nz(34, 11, 9.3)).mul(smoothstep(0.1, 0.75, hh)).mul(smoothstep(0.3, 0.6, bu));
    const back = smoothstep(0.35, 0.97, hh), belly = smoothstep(0.25, 0.95, hh.negate());
    const cap = inv(0.12, 0.62, bu).mul(smoothstep(-0.25, 0.55, hh));
    const gd = vec2(bu.sub(0.36).div(0.17), hh.add(0.08).div(0.8)).length();
    const gill = inv(0.05, 0.13, abs(gd.sub(1))).mul(smoothstep(0.36, 0.42, bu));
    const line = inv(0.015, 0.045, abs(hh.add(0.16).add(sin(bu.mul(1.7)).mul(0.03)))).mul(smoothstep(0.5, 0.8, bu));
    const scar = inv(0.004, 0.014, abs(mx_noise_float(vec3(bu.mul(0.9).add(hh.mul(0.8)), hh.mul(0.55).sub(bu.mul(0.25)), 12.5)))).mul(smoothstep(0.55, 0.75, nz(0.8, 0.6, 21))).mul(flank);
    const ridge = smoothstep(0.9, 0.995, hh);
    const silver = kit.mat('#C4CBD1', { rough: 0.3, metal: 0.9, paint: (base) => {
      let c = mix(base, color('#E9ECEB'), belly.mul(0.6));
      c = mix(c, color('#1D2733'), back.mul(0.8));
      c = mix(c, color('#18212B'), bars.mul(0.82));
      c = mix(c, color('#141B24'), spots.mul(0.7));
      c = mix(c, color('#101820'), cap.mul(0.85));
      c = mix(c, color('#0E141B'), gill.mul(0.8));
      c = mix(c, color('#5F6B78'), line.mul(0.5));
      c = mix(c, color('#F2F3EE'), scar.mul(0.7));
      c = mix(c, color(RED), ridge.mul(0.7));
      return c.mul(mix(float(0.86), float(1.06), fine));
    } });
    // at rest it is as matt and pale as every other settled entity: the metal goes with the grey
    silver.roughnessNode = mix(float(0.26).add(bars.mul(0.3)).add(back.mul(0.2)).add(scar.mul(0.35)).add(fine.sub(0.5).mul(0.14)).clamp(0.12, 0.9), float(0.85), G);
    silver.metalnessNode = float(0.92).sub(bars.mul(0.35)).sub(cap.mul(0.3)).mul(float(1).sub(G.mul(0.9)));
    silver.envNode = envOf(smoothstep(-0.15, 0.45, positionLocal.z));

    // the fin, the crest and the oars: one crimson. On the fin (`under` 1) the rays are drawn, close-set, darker
    // at the root and thin and pale at the edge.
    const red = kit.mat(RED, { rough: 0.55, side: 'double', emissive: 0.14, paint: (base) => {
      const F = uv(), ray = smoothstep(0.3, 0.5, abs(fract(F.y.mul(190)).sub(0.5)));
      let f = mix(base, color('#6E1410'), ray.mul(0.55));
      f = mix(f, color('#7A1712'), inv(0.0, 0.3, F.x).mul(0.6));
      f = mix(f, color('#F0876A'), smoothstep(0.78, 1, F.x).mul(0.6));
      return mix(base, f, attribute('under', 'float'));
    } });

    // the eye: a silver iris and a wide black pupil, drawn round the ball's own z so turning the ball turns the gaze
    const ez = positionGeometry.z, iris = smoothstep(0.2, 0.3, ez), pupil = smoothstep(0.78, 0.82, ez);
    const eyeMat = kit.mat('#0B0E12', { rough: 0.16, paint: (base) => {
      let c = mix(base, color('#D9D4BC'), iris);
      c = mix(c, color('#7E7A66'), iris.mul(inv(0.3, 0.46, ez)).mul(0.7));
      return mix(c, color('#040506'), pupil);
    } });
    eyeMat.emissiveNode = color('#D9D4BC').mul(iris.mul(float(1).sub(pupil)).mul(0.2)).mul(float(1).sub(G));
    const uHeadOut = uniform(0);
    const jawMat = kit.mat('#8D969E', { rough: 0.36, metal: 0.9 });
    jawMat.metalnessNode = float(0.9).mul(float(1).sub(G.mul(0.9)));
    jawMat.envNode = envOf(uHeadOut);
    const mouthMat = kit.mat('#3A0A08', { rough: 0.6, emissive: 0.1, glow: '#B3261C' });

    /* ---- the body ------------------------------------------------------------------------------- */
    const up = V();
    const rigB = makeRig(kit, { radial: 14 });
    const body = rigB.rod(NB, {
      radius: (u) => depthAt((1 - u) * L), rings: 2, cap: 'point', capLen: 0.25 / L, jointed: true,
      // its back is up, always: bone x is its flank, so bone z is its back
      toward: (T, u, out) => { up.copy(Y).addScaledVector(T, -T.y); if (up.lengthSq() < 1e-6) up.set(0, 0, 1); out.crossVectors(T, up.normalize()); },
    });
    const bodySkin = rigB.build(silver);
    root.add(bodySkin);
    // The rod is built one unit long and round, and its bones scale it to the body's length and flatness.
    // three's skinning turns a normal by the bone's matrix M, where a surface normal wants M's inverse
    // transpose; with a scale S of (flat, L, 1) on every bone, storing S^-2 n makes M give the true normal.
    {
      const nn = bodySkin.geometry.attributes.normal, uu = bodySkin.geometry.attributes.uv, v = V();
      for (let i = 0; i < nn.count; i++) {
        const a = flatAt((1 - uu.getX(i)) * L);
        v.set(nn.getX(i) / (a * a), nn.getY(i) / (L * L), nn.getZ(i)).normalize();
        nn.setXYZ(i, v.x, v.y, v.z);
      }
      nn.needsUpdate = true;
    }

    /* ---- the fin, the crest and the oars: one rig, one crimson ----------------------------------- */
    const rigR = makeRig(kit, { radial: 6 });
    const F0 = 2, NF = NB - 5 - F0;          // the fin runs from near the tail to just behind the crest
    const fin = rigR.blade(NF, { length: 1, width: () => FINW, rows: NF * 2, across: 3, under: () => 1 });
    const HL = V(), HT = V();                // the head's flank and its heading, for the rays' flat sides
    let oarK = 0;
    const bump = (u, a, b, c, d) => sstep(a, b, u) * (1 - sstep(c, d, u));
    const rays = RAYS.map(() => rigR.rod(4, { radius: (u) => 0.017 - 0.009 * u + 0.03 * bump(u, 0.62, 0.84, 0.92, 1), rings: 3, cap: 'point', capLen: 0.3, jointed: true, toward: (T, u, out) => out.copy(HL) }));
    const oars = [-1, 1].map(() => rigR.rod(7, { radius: (u) => 0.018 - 0.008 * u + 0.05 * bump(u, 0.62, 0.84, 0.94, 1), rings: 2, cap: 'point', capLen: 0.3, jointed: true, toward: (T, u, out) => out.copy(HL).lerp(HT, oarK) }));
    const redSkin = rigR.build(red);
    root.add(redSkin);

    /* ---- the eyes, the jaw and the mouth: rigid, placed on the head each frame -------------------- */
    const eyeGeo = new THREE.SphereGeometry(1, 22, 16);
    const eyes = [-1, 1].map(() => { const m = kit.mesh(eyeGeo, eyeMat); root.add(m); return m; });
    const jaw = kit.mesh(new THREE.SphereGeometry(1, 16, 10).scale(0.04, 0.04, 0.16).translate(0, 0, 0.14), jawMat);
    const mouth = kit.mesh(new THREE.SphereGeometry(1, 14, 10), mouthMat);
    root.add(jaw, mouth);

    /* ---- the curve ------------------------------------------------------------------------------ */
    const HX = Math.min(0.66, W2 - 0.36), HY = -0.24;       // where it comes through the back, down in the fog
    const XM = Math.min(0.78, W2 - 0.27);                    // where it leaves the opening
    const XL = -W2 + 0.44;                                   // how far left it goes: clear of the folded boards
    const ZB = -D + 0.4, ZF = -0.3;                         // the far run and the near run
    const NW = 23, SEG = 14, NS = (NW - 1) * SEG + 1;
    const WP = Array.from({ length: NW }, V);
    const I_REST = 9, I_MOUTH = 11, I_OUT = 13, I_SIDE = 18, I_FACE = 21, I_END = 22;
    [[HX, HY, -D - 0.45], [HX, HY, -D - 0.05], [HX - 0.07, HY + 0.01, -D + 0.22], [HX - 0.42, HY + 0.03, ZB], [-0.2, -0.2, ZB],
      [XL + 0.22, -0.17, ZB + 0.04], [XL, -0.11, (ZB + ZF) / 2 + 0.02], [XL + 0.22, -0.05, ZF - 0.01], [-0.1, 0.0, ZF], [0.5, 0.02, ZF],
      [XM - 0.07, 0.02, -0.2], [XM + 0.03, 0.02, 0.08], [XM + 0.05, 0.01, 0.5]].forEach((p, i) => WP[i].set(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(WP, false, 'centripetal');
    const PP = Array.from({ length: NS }, V);
    const CS = new Float32Array(NS), SG = new Float32Array(NS), SLm = new Float32Array(NS), PH = new Float32Array(NS);
    const T0 = V();
    let pathKey = '', sigOut = 1, stretch = 1, advMap = (x) => x, dirX = -1, sBack = 0;
    const ray = V(), dd = V(), hF = V();
    const viewAt = (fx, fy, z, out) => {
      const c = stage.cam;
      ray.copy(c.fwd).addScaledVector(c.right, fx * c.tanV * c.aspect).addScaledVector(c.up, fy * c.tanV);
      return out.copy(c.pos).addScaledVector(ray, Math.max(0, (z - c.pos.z) / Math.min(-1e-3, ray.z)));
    };
    function buildPath() {
      const c = stage.view();
      const key = [c.pos.x, c.pos.y, c.pos.z, c.fwd.x, c.fwd.y, c.tanV, c.aspect].map((x) => x.toFixed(3)).join();
      if (key === pathKey) return;
      pathKey = key;
      // out of the door it crosses to the far side of the view, turns towards the viewer and comes back
      // nearer and lower, to the middle; every stop is a place on the screen, on a plane in front of the face
      viewAt(0, 0, 1.3, dd);
      dirX = dd.x < XM ? -1 : 1;
      WP[13].set(XM + 0.05 + dirX * 0.1, 0.0, 0.98);
      dd.subVectors(WP[13], c.pos);
      const dist = dd.dot(c.fwd), fxm = dd.dot(c.right) / (dist * c.tanV * c.aspect), fym = dd.dot(c.up) / (dist * c.tanV);
      viewAt(fxm + (dirX * 0.62 - fxm) * 0.5, fym + (0.16 - fym) * 0.6, 1.3, WP[14]);
      viewAt(dirX * 0.62, 0.16, 1.35, WP[15]);
      viewAt(dirX * 0.82, -0.08, 2.3, WP[16]);
      viewAt(dirX * 0.62, -0.32, 3.25, WP[17]);
      viewAt(dirX * 0.42, -0.34, 3.3, WP[18]);
      // then round towards the viewer and at them: the last stretch is straight and longer than its head, three
      // quarters on, so one eye, the open mouth and the fan of the crest all show
      viewAt(-dirX * 0.24, -0.28, 6.6, WP[21]);
      dd.subVectors(c.pos, WP[21]); dd.y = 0; dd.normalize();
      hF.set(c.right.x, 0, c.right.z).normalize().multiplyScalar(-dirX * 0.42).addScaledVector(dd, 0.906).normalize();
      WP[20].copy(WP[21]).addScaledVector(hF, -2.6);
      WP[19].lerpVectors(WP[18], WP[20], 0.5).addScaledVector(dd, -0.3);
      WP[22].copy(WP[21]).addScaledVector(hF, 1.5);
      curve.points = WP;
      for (let i = 0; i < NS; i++) curve.getPoint(i / (NS - 1), PP[i]);
      CS[0] = 0;
      for (let i = 1; i < NS; i++) CS[i] = CS[i - 1] + PP[i].distanceTo(PP[i - 1]);
      T0.subVectors(PP[1], PP[0]).normalize();
      // its size out there: a band of the view's height, less on a narrow screen
      const hv = (c.pos.z - 3.3) * c.tanV;
      sigOut = Math.max(1.2, Math.min(3.2, Math.min(0.17 * 2 * hv, 0.105 * 2 * hv * c.aspect) / (2 * R0)));
      // the body is as long as it is: if the way out asks for more of it than there is, each length out there
      // is stretched a little, so the tail stays behind the back of the room
      const sM = CS[I_MOUTH * SEG], grow = (s) => sstep(0, 1.5, s - sM);
      stretch = 1;
      for (let pass = 0; pass < 3; pass++) {
        PH[0] = 0;
        for (let i = 0; i < NS; i++) SG[i] = 1 + (sigOut - 1) * grow(CS[i]);
        for (let i = 0; i < NS - 1; i++) {
          SLm[i] = 1 + (sigOut * stretch - 1) * grow((CS[i] + CS[i + 1]) / 2);
          PH[i + 1] = PH[i] + (CS[i + 1] - CS[i]) / SLm[i];
        }
        const need = PH[NS - 1] - sM, have = L - 0.7 - sM;
        if (need <= have) break;
        stretch *= need / have;
      }
      SLm[NS - 1] = SLm[NS - 2];
      const at = (i) => CS[i * SEG];
      advMap = pchip([-1, 0, 1, 2, 3, 4], [at(I_REST) - 1, at(I_REST), at(I_OUT), at(I_SIDE), at(I_FACE), at(I_END)]);
      sBack = advMap(BACK_AT);
    }
    const idxOf = (s) => { let a = 0, b = NS - 2; while (a < b) { const m = (a + b + 1) >> 1; if (CS[m] <= s) a = m; else b = m - 1; } return a; };

    /* ---- the body on the curve ------------------------------------------------------------------- */
    const J = Array.from({ length: NB + 1 }, V), DJ = Array.from({ length: NB + 1 }, V), LJ = Array.from({ length: NB + 1 }, V);
    const SJ = new Float32Array(NB + 1);
    const tj = V();
    function place(sHead) {
      const sH = Math.min(CS[NS - 1], sHead);
      let i = sH <= 0 ? 0 : idxOf(sH);
      const phH = sH <= 0 ? sH : PH[i] + (sH - CS[i]) / SLm[i];
      for (let j = NB; j >= 0; j--) {
        const ph = phH - (NB - j) * SEGB;
        if (ph <= 0) { J[j].copy(PP[0]).addScaledVector(T0, ph); SJ[j] = 1; continue; }
        while (i > 0 && PH[i] > ph) i--;
        const f = ((ph - PH[i]) * SLm[i]) / Math.max(1e-6, CS[i + 1] - CS[i]);
        J[j].lerpVectors(PP[i], PP[i + 1], f);
        SJ[j] = SG[i] + (SG[i + 1] - SG[i]) * f;
      }
      for (let j = 0; j <= NB; j++) {
        tj.subVectors(J[Math.min(NB, j + 1)], J[Math.max(0, j - 1)]).normalize();
        DJ[j].copy(Y).addScaledVector(tj, -tj.y).normalize();
        LJ[j].crossVectors(tj, DJ[j]);
      }
    }
    /** The body's frame b back from the snout (body units): p its middle, t its heading, d its back, l its
     *  flank, s its scale there, r half its depth. */
    const mk = () => ({ p: V(), t: V(), d: V(), l: V(), s: 1, r: 0 });
    function at(b, o) {
      const x = Math.max(0, Math.min(NB, NB - b / SEGB)), i = Math.min(NB - 1, Math.floor(x)), f = x - i;
      o.p.lerpVectors(J[i], J[i + 1], f);
      o.d.lerpVectors(DJ[i], DJ[i + 1], f).normalize();
      o.l.lerpVectors(LJ[i], LJ[i + 1], f).normalize();
      o.t.crossVectors(o.d, o.l);
      o.s = SJ[i] + (SJ[i + 1] - SJ[i]) * f;
      o.r = depthAt(b) * o.s;
      if (b < 0) o.p.addScaledVector(o.t, -b * o.s);
      return o;
    }

    const fa = mk(), fb = mk(), H = mk();
    const ST = Array.from({ length: NF + 1 }, V), UPS = Array.from({ length: NF + 1 }, V), AC = Array.from({ length: NF }, V), FW = new Float32Array(NF + 1);
    const RP = RAYS.map(() => Array.from({ length: 5 }, V)), OP = [0, 1].map(() => Array.from({ length: 8 }, V));
    const a1 = V(), a2 = V(), a3 = V(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    const girthB = (u) => { const k = Math.min(NB - 1, Math.floor(u * NB)); return 0.5 * (SJ[k] + SJ[k + 1]); };
    const flatB = (u) => flatAt((1 - u) * L);

    // the cues, never more than seven in any second
    const said = [];
    let now = 0;
    const say = (name, o) => {
      while (said.length && (said[0] < now - 1 || said[0] > now)) said.shift();
      if (said.length >= 7) return;
      said.push(now);
      kit.cue(name, { ...o, p: H.p });
    };

    let woke = null, prevT = -1, probe = {};
    const PB = [0, 0.35, 0.8, 1.4, 2.1, 2.9, 3.8, 4.8, 5.9];
    root.userData.through = () => [{ x: HX, y: HY, r: 0.27 }];
    root.userData.parts = [
      { name: 'body', objects: [bodySkin, jaw, mouth, ...eyes], probe: () => PB.map((b) => { at(b, fa); return [fa.p.x, fa.p.y, fa.p.z, fa.r]; }) },
      { name: 'crest', objects: [redSkin], probe: () => [1, 3, 5].map((i) => { const p = RP[i][4]; return [p.x, p.y, p.z, 0.03 * H.s]; }) },
      { name: 'oars', objects: [redSkin], probe: () => [0, 1].map((k) => { const p = OP[k][7]; return [p.x, p.y, p.z, 0.04 * H.s]; }) },
    ];
    root.userData.probe = () => probe;

    const self = {
      root,
      update(s) {
        const still = s.phase === 'static';
        const fs = still ? 0 : (s.fromStatic || 0);
        const K = still ? 1 : Math.max(sstep(0, 1, clamp01(s.settle || 0)), fs), live = 1 - K;
        const wl = woke ? sstep(0, 1, clamp01(woke.wake)) : 0;
        const t = still ? 0 : s.t;
        const tt = still ? (woke ? woke.t : 0) : s.t;          // the fin's own time
        const run = Math.max(live, wl);                        // how much of the fin's ripple is running
        now = t;
        if (t < prevT) prevT = -1;
        buildPath();
        const g = (ch) => script.get(ch, t) * live;
        const adv = g('adv') + 0.1 * wl, crest = Math.min(1, g('crest') + 0.22 * wl), gape = Math.min(1, g('gape') + 0.12 * wl), oar = g('oar');
        const look = Math.max(g('look'), wl);

        // ---- the body: every joint at its own distance down the curve from the head
        const back = g('back'), sHead = advMap(adv) + (sBack - advMap(adv)) * back;
        place(sHead);
        body.set(J, { girth: girthB, across: flatB });
        rigB.update();
        at(0, H);
        HL.copy(H.l); HT.copy(H.t); oarK = oar;

        // ---- the fin: a wave runs down it from the head, in its lean and in its height
        for (let k = 0; k <= NF; k++) {
          const j = F0 + k, b = (NB - j) * SEGB;
          const ph = b * 6.6, w0 = Math.sin(ph), w1 = Math.sin(ph - tt * 9.5);
          const lean = 0.42 * (w0 + (w1 - w0) * run);
          const tall = 1 + 0.16 * (Math.cos(ph) + (Math.cos(ph - tt * 9.5) - Math.cos(ph)) * run);
          const prof = (0.35 + 0.65 * sstep(0.45, 1.1, b)) * (1 - 0.6 * sstep(L * 0.6, L, b));
          FW[k] = FINW * SJ[j] * prof * tall;
          UPS[k].copy(DJ[j]).multiplyScalar(Math.cos(lean)).addScaledVector(LJ[j], Math.sin(lean));
          ST[k].copy(J[j]).addScaledVector(DJ[j], depthAt(b) * SJ[j] * 0.94).addScaledVector(UPS[k], FW[k]);
        }
        for (let k = 0; k < NF; k++) AC[k].addVectors(UPS[k], UPS[k + 1]).normalize();
        fin.set(ST, AC, (k) => (0.5 * (FW[k] + FW[k + 1])) / FINW);

        // ---- the crest: each ray laid back along the body, or standing in its place in the fan
        for (let i = 0; i < RAYS.length; i++) {
          const b0 = 0.03 + i * 0.075, len = RAYS[i], e = clamp01(crest * 1.25 - i * 0.04);
          const sway = 0.07 * Math.sin(tt * 2.6 + i * 1.3) * e * run;
          at(b0, fa);
          a1.copy(fa.p).addScaledVector(fa.d, fa.r - 0.012 * fa.s);            // its foot, on the ridge
          for (let j = 0; j <= 4; j++) {
            const f = j / 4;
            at(b0 + len * f, fb);
            a2.copy(fb.p).addScaledVector(fb.d, fb.r + (0.014 + 0.007 * i) * fb.s * f).addScaledVector(fb.l, ((i % 2) * 2 - 1) * 0.016 * fb.s * f);
            if (j === 0) a2.copy(a1);
            const ang = FAN[i] + sway - 0.35 * f;                             // the tip sweeps back a little
            a3.copy(a1).addScaledVector(H.t, -Math.cos(ang) * len * f * H.s).addScaledVector(H.d, Math.sin(ang) * len * f * H.s);
            const la = a2.distanceTo(a1), lb = a3.distanceTo(a1);
            RP[i][j].lerpVectors(a2, a3, e).sub(a1);
            const ln = RP[i][j].length();
            if (ln > 1e-6) RP[i][j].multiplyScalar((la + (lb - la) * e) / ln);
            RP[i][j].add(a1);
          }
          rays[i].set(RP[i], { girth: () => H.s, across: () => 0.32 });
        }

        // ---- the oars: trailing under the body, or swung forward and out, towards whoever it faces
        for (let k = 0; k < 2; k++) {
          const side = k ? 1 : -1;
          at(0.52, fa);
          a1.copy(fa.p).addScaledVector(fa.d, -fa.r * 0.9).addScaledVector(fa.l, side * 0.02 * fa.s);
          for (let j = 0; j <= 7; j++) {
            const f = j / 7;
            at(0.52 + OAR * f, fb);
            a2.copy(fb.p).addScaledVector(fb.d, -(depthAt(0.52 + OAR * f) * 0.9 + 0.03 + 0.05 * Math.sin(Math.PI * f)) * fb.s).addScaledVector(fb.l, side * (0.02 + 0.03 * f) * fb.s);
            if (j === 0) a2.copy(a1);
            const wave = 0.05 * Math.sin(tt * 3.1 - f * 3 + k * 1.7) * f * run;
            a3.copy(a1).addScaledVector(H.t, (0.5 + wave) * OAR * f * H.s).addScaledVector(H.d, (-0.62 - 0.25 * f) * OAR * f * H.s).addScaledVector(H.l, side * (0.6 + wave) * OAR * f * H.s);
            OP[k][j].lerpVectors(a2, a3, oar);
          }
          oars[k].set(OP[k], { girth: () => H.s, across: () => 0.3 });
        }
        rigR.update();

        // ---- the eyes: a ball on each flank, its pupil turned to the viewer (or the pointer, woken)
        const tgt = woke && woke.p ? a3.copy(woke.p) : a3.copy(stage.cam.pos);
        at(0.24, fa);
        for (let k = 0; k < 2; k++) {
          const side = k ? 1 : -1, e = eyes[k], re = 0.36 * R0 * fa.s;
          e.position.copy(fa.p).addScaledVector(fa.d, 0.24 * fa.r).addScaledVector(fa.l, side * flatAt(0.24) * fa.r * 0.78);
          a1.copy(fa.l).multiplyScalar(side);                                   // straight out of the flank
          a2.subVectors(tgt, e.position).normalize().addScaledVector(a1, 1.1).normalize();
          a1.addScaledVector(fa.t, 0.12).normalize().lerp(a2, look).normalize();
          e.quaternion.setFromUnitVectors(Z, a1);
          e.scale.setScalar(re);
        }

        // ---- the jaw: hinged under the gill, dropping away from the snout; the mouth is the red between them
        at(0.3, fa);
        const ga = -0.06 + 0.95 * gape;
        a1.copy(fa.t).multiplyScalar(Math.cos(ga)).addScaledVector(fa.d, -Math.sin(ga));      // along the jaw
        a2.copy(fa.d).multiplyScalar(Math.cos(ga)).addScaledVector(fa.t, Math.sin(ga));       // its upper side
        a3.copy(fa.l).negate();
        jaw.position.copy(fa.p).addScaledVector(fa.d, -0.55 * fa.r);
        jaw.quaternion.setFromRotationMatrix(m4.makeBasis(a3, a2, a1));
        jaw.scale.setScalar(fa.s);
        mouth.visible = gape > 0.03;
        if (mouth.visible) {
          at(0.02, fb);
          a2.copy(fb.p).addScaledVector(fb.d, -0.2 * fb.r);                                   // under the snout
          a3.copy(jaw.position).addScaledVector(a1, 0.28 * fa.s);                              // the tip of the jaw
          const gap = a2.distanceTo(a3);
          mouth.position.addVectors(a2, a3).multiplyScalar(0.5).addScaledVector(fa.t, -0.05 * fa.s);
          a3.sub(a2).normalize();
          a2.crossVectors(fa.l, a3).normalize();
          mouth.quaternion.setFromRotationMatrix(m4.makeBasis(fa.l, a3, a2));
          mouth.scale.set(0.03 * fa.s, gap * 0.5, 0.11 * fa.s * Math.min(1, gape * 1.5));
        }
        uHeadOut.value = sstep(-0.15, 0.45, H.p.z);

        // ---- sound and contact: the script's cues, at the head
        const sounding = !still && !woke && fs < 0.5 && (s.settle || 0) < 1;
        if (sounding && prevT >= 0) script.cues(prevT, t, say);
        if (s.phase === 'present' && !woke && fs === 0 && kit.interior && t > 0.95 && t < 1.2) kit.interior.touch?.(H.p, 0.5, H.r);
        if (!still && !woke) prevT = t;
        let bend = 0, bendAt = 0;
        for (let j = 1; j < NB; j++) if (J[j].z > -D) { a1.subVectors(J[j], J[j - 1]).normalize(); a2.subVectors(J[j + 1], J[j]).normalize(); const bj = Math.acos(Math.min(1, a1.dot(a2))); if (bj > bend) { bend = bj; bendAt = +J[j].z.toFixed(2); } }
        probe = { t: +t.toFixed(3), adv: +adv.toFixed(3), s: +sHead.toFixed(3), bendAt: bendAt, head: [+H.p.x.toFixed(3), +H.p.y.toFixed(3), +H.p.z.toFixed(3)], sig: +sigOut.toFixed(2), stretch: +stretch.toFixed(3), bend: +(bend * 180 / Math.PI).toFixed(1), tail: +J[0].z.toFixed(2), dir: dirX };
      },

      look(s) {
        woke = { wake: s.wake, p: s.pointer, t: s.t || 0 };
        try { self.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
