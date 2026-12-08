/* Day 8, D87 and D88: the maw. Robin, voice note 2026-12-06-224600: "loads of tentacles slapping out almost
 * like it's trying to escape, and you see this massive kind of it's like it's too big to get out the window
 * and you see its like jaws snap ... three or four times or five times, and it's like all tongue and saliva
 * pouring out, and it snaps snaps snaps and then it disappears and splashes away into the ocean like its
 * tentacles kind of slither back in".
 *
 * Beyond the door is the night sea (interiors.js, 'aurora'), and something in it that is wider than the
 * window. Eight arms come through the back of the room and out of the door, four and then four: six rear up
 * and slap down flat on the calendar's face, two lash about in the air. Then the head is rammed into the
 * window from behind: a wide flat snout with an eye on each side, as wide as the room lets it be, its jaws
 * out through the door. The jaws open, the tongue comes out over the teeth and hangs, spit strings between
 * the teeth and runs off the lip; it snaps, four times, each with a shove at the frame, gapes once more while every arm comes down, snaps
 * a fifth time, and lets go: the head drops back out of the room, the sea goes up behind it, and the arms are
 * dragged in after it over the lip of the door.
 *
 * One arm, one path: each arm is a jointed rod (entities/rig.js) whose joints sit at fixed distances down its
 * own curve, measured from the root, so it goes over the lip by its length and never through anything (no
 * kit.keepOut, and so none of its single-frame jumps). A slap moves only the control points beyond the lip
 * between a reared pose and one lying on the face. In the room each arm keeps to a lane in a corner, beside
 * the head; outside it swells. The jaws are rigid shells on one hinge. The script is one list of beats.
 * Static form: the head gone, the eight tips lying on the floor of the room. Woken, the snout slides in from
 * the sea at the back and the eyes find the pointer. */

import { uv, float, vec2, vec3, vec4, color, mix, smoothstep, sin, cos, abs, fract, max, exp, uniform, reflectVector, positionLocal, positionGeometry, positionWorld,
  mx_noise_float, time, output, diffuseColor, mrt, instanceColor } from 'three/tsl';
import { hasMRT } from '../render/pipeline.js';
import { chosen } from '../entities/decisions.js';
import { bankBehind } from '../world/fogbank.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeStage } from '../entities/stage.js';

const sstep = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const lerp = (a, b, f) => a + (b - a) * f;

const AU = 0.78, BU = 0.3, CU = 1.3;      // the upper jaw: half width, height, length from the hinge
const AL = 0.74, BL = 0.26, CL = 1.22;    // the lower jaw
const PD = 0.13;                          // how deep the roof and the floor of the mouth are
const HXC = 0.14;                         // the head's middle: the folded boards take the left of the opening
const ZH1 = -0.42;                        // the hinge, rammed into the window
const RAM = 0.14;                         // the shove forward on each snap
const NBT = 22, LT = 3.4, SEGT = LT / NBT;   // an arm: bones, length
const NSM = 65;                           // samples down an arm's curve (eight spans of eight)
const FLOOR = -0.435;                     // where an arm lies on the floor of the room
const SPLASH = 6.52;                      // when the sea goes up

/* The arms. e: its lane through the opening; b: where it comes through the back; r2, r3: (x, z) of its two
 * last points on the floor at rest; crest and tip: where it goes over the lip and where its tip lands on the
 * face; air: it never lands (the sign is the side it lashes to). Even ones are group A, odd ones B. */
const ARMS = [
  { e: [0.965, 0.37], b: [0.8, 0.28], r2: [0.9, -0.95], r3: [0.66, -0.62], crest: [1.157, 0.34], tip: [2.35, 0.25] },
  { e: [0.965, -0.37], b: [0.8, -0.28], r2: [0.93, -0.9], r3: [0.72, -0.56], crest: [1.157, -0.38], tip: [2.15, -1.0] },
  { e: [0.7, -0.415], b: [0.55, -0.3], r2: [0.55, -0.75], r3: [0.38, -0.56], crest: [0.72, -0.58], tip: [0.95, -1.8] },
  { e: [-0.45, -0.415], b: [-0.35, -0.3], r2: [-0.3, -0.75], r3: [-0.12, -0.54], crest: [-0.47, -0.58], tip: [-0.75, -1.85] },
  { e: [-0.74, -0.37], b: [-0.6, -0.28], r2: [-0.7, -0.88], r3: [-0.5, -0.54], crest: [-1.157, -0.38], tip: [-2.1, -1.05] },
  { e: [-0.74, 0.37], b: [-0.6, 0.28], r2: [-0.68, -0.98], r3: [-0.42, -0.7], crest: [-1.157, 0.34], tip: [-2.4, 0.2] },
  { e: [-0.52, 0.415], b: [-0.4, 0.3], r2: [-0.1, -0.95], r3: [0.12, -0.66], air: -1 },
  { e: [0.78, 0.415], b: [0.6, 0.3], r2: [0.42, -0.98], r3: [0.3, -0.75], air: 1 },
];
const DEL = [0, 0.05, 0.1, 0.03, 0.08, 0.02, 0.07, 0.12];   // each arm reads the script this much late

/* The performance. ta, tb: how far out each group of arms is (0 the tips on the floor of the room, 1 all the
 * way out). sa, sb: 0 reared in the air, 1 slapped down on the face. head: 0 away in the sea, 1 rammed into
 * the window. ram: the shove. gape, tongue, drool: 0 to 1. slith: the writhing as they are dragged in.
 * Cues: `at` says where the sound is (arm, jaw or back) and is not passed on. */
const arm = (strength, bulk) => ({ strength, bulk, at: 'arm' });
const jaw = (strength, bulk) => ({ strength, bulk, at: 'jaw' });
const snapAt = (T, next) => [
  { at: T - 0.04, dur: 0.1, how: 'strike', set: { ram: 1 } },
  { at: T, dur: 0.05, how: 'cut', set: { gape: 0 }, cue: ['snap', jaw(1, 1)], cueAt: 0.05 },
  { at: T + 0.08, dur: 0.22, how: 'smooth', set: { ram: 0 } },
  ...(next > 0 ? [{ at: T + 0.12, dur: 0.22, how: 'smooth', set: { gape: next } }] : []),
];
const script = makeBeats({
  init: { ta: 0, tb: 0, sa: 0, sb: 0, head: 0, ram: 0, gape: 0, tongue: 0, drool: 0, slith: 0, look: 0 },
  beats: [
    // the tips stir on the floor, once the boards have folded away past them
    { at: 0.38, dur: 0.12, how: 'lunge', set: { ta: 0.05, tb: 0.03 }, cue: ['tick', arm(0.3, 0.2)] },
    // four come out of the window, reared, and slap down on the face
    { at: 0.5, dur: 0.42, how: 'strike', set: { ta: 1 }, cue: ['wet', arm(0.6, 0.6)], cueAt: 0.3 },
    { at: 1.0, dur: 0.11, how: 'strike', set: { sa: 1 }, cue: ['thud', arm(0.8, 0.6)], cueAt: 0.11 },
    // the other four
    { at: 0.95, dur: 0.42, how: 'strike', set: { tb: 1 }, cue: ['wet', arm(0.6, 0.6)], cueAt: 0.3 },
    { at: 1.45, dur: 0.11, how: 'strike', set: { sb: 1 }, cue: ['thud', arm(0.8, 0.6)], cueAt: 0.11 },
    // they beat on it: up slowly, down hard
    { at: 1.6, dur: 0.3, how: 'smooth', set: { sa: 0 } },
    { at: 1.95, dur: 0.1, how: 'strike', set: { sa: 1 }, cue: ['thud', arm(0.9, 0.6)], cueAt: 0.1 },
    { at: 2.05, dur: 0.34, how: 'smooth', set: { sb: 0.1 } },
    // the head: rammed into the window from behind, and the second four come down as it hits
    { at: 2.2, dur: 0.4, how: 'strike', set: { head: 1 }, cue: ['thud', jaw(1, 1)], cueAt: 0.4 },
    { at: 2.47, dur: 0.1, how: 'strike', set: { sb: 1 }, cue: ['thud', arm(0.9, 0.6)], cueAt: 0.1 },
    { at: 2.68, dur: 0.06, how: 'cut', set: { look: 1 }, cue: ['tick', jaw(0.4, 0.3)], cueAt: 0.06 },
    // the jaws open: tongue and spit
    { at: 3.0, dur: 0.55, how: 'smooth', set: { gape: 1 }, cue: ['creak', jaw(0.6, 1)] },
    { at: 3.08, dur: 0.5, how: 'smooth', set: { tongue: 1, drool: 1 }, cue: ['wet', jaw(0.7, 0.8)], cueAt: 0.2 },
    // it snaps, four times, quicker each time, shoving at the frame
    ...snapAt(3.75, 0.9), ...snapAt(4.2, 0.8), ...snapAt(4.6, 0.7), ...snapAt(4.98, 1),
    // both groups rear and come down together while it gapes
    { at: 5.0, dur: 0.4, how: 'smooth', set: { sa: 0, sb: 0 } },
    { at: 5.45, dur: 0.1, how: 'strike', set: { sa: 1, sb: 1 }, cue: ['thud', arm(1, 0.8)], cueAt: 0.1 },
    { at: 5.62, cue: ['wet', jaw(0.6, 0.8)] },
    // the tongue goes in, the fifth snap, and it lets go: back out of the room and down into the sea
    { at: 5.76, dur: 0.22, how: 'smooth', set: { tongue: 0.1 } },
    ...snapAt(6.03, 0),
    { at: 6.05, dur: 0.1, how: 'creep', set: { drool: 0 } },
    { at: 6.2, dur: 0.42, how: 'strike', set: { head: 0 }, cue: ['scrape', jaw(0.8, 1)], cueAt: 0.1 },
    { at: 6.25, dur: 0.35, how: 'smooth', set: { sa: 0.4, sb: 0.4, tongue: 0 } },
    { at: SPLASH, cue: ['wet', { strength: 1, bulk: 1, at: 'back' }] },
    { at: SPLASH + 0.06, cue: ['thud', { strength: 0.8, bulk: 1, at: 'back' }] },
    // the arms are dragged in after it, writhing
    { at: 6.45, dur: 0.3, how: 'smooth', set: { slith: 1 } },
    { at: 6.5, dur: 1.3, how: 'smooth', set: { ta: 0 }, cue: ['scrape', arm(0.6, 0.6)], cueAt: 0.1 },
    { at: 6.68, dur: 1.3, how: 'smooth', set: { tb: 0 }, cue: ['scrape', arm(0.6, 0.6)], cueAt: 0.1 },
    { at: 7.35, cue: ['wet', arm(0.4, 0.5)] },
    { at: 7.5, dur: 0.5, how: 'creep', set: { slith: 0 } },
    { at: 8.05, dur: 0.02, how: 'cut', set: { sa: 0, sb: 0, look: 0 } },
  ],
});

export default {
  name: 'The maw',
  presentFor: 8.2,
  replayFrom: 0,

  build(kit) {
    const { THREE, clamp01, cavity } = kit;
    const root = new THREE.Group();
    const stage = makeStage(kit);
    const W2 = cavity.w / 2, H2 = cavity.h / 2, D = cavity.d;
    const ZH0 = -D - 0.12 - CU;            // the hinge with the whole head behind the back of the room
    const V = () => new THREE.Vector3();
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const G = kit.uniforms.grey;
    const inv = (a, b, x) => float(1).sub(smoothstep(a, b, x));

    /* ---- surfaces ------------------------------------------------------------------------------- */
    // What the wet hide reflects (material.envNode: no light is added; the armillary's D63 is the pattern):
    // in the room the aurora and the fog, out in front the night sky, a cold key and the calendar's face.
    const envOf = (out) => {
      const R = reflectVector, up = R.y;
      const lobe = (x, y, z, p) => R.dot(vec3(x, y, z).normalize()).max(0).pow(p);
      const room = vec3(0.3, 0.95, 0.66).mul(smoothstep(-0.1, 0.8, up).mul(0.6))
        .add(vec3(0.5, 0.62, 0.66).mul(up.mul(up).mul(-30).exp().mul(0.3)))
        .add(vec3(0.75, 0.8, 0.9).mul(lobe(-0.3, 0.3, 1, 6).mul(0.55)));
      const night = vec3(0.26, 0.62, 0.5).mul(smoothstep(-0.05, 0.75, up).mul(0.6))
        .add(vec3(0.6, 0.66, 0.8).mul(up.mul(up).mul(-49).exp().mul(0.5)))
        .add(vec3(0.95, 0.95, 1.0).mul(lobe(-0.35, 0.5, 0.8, 3).mul(0.5).add(lobe(-0.25, 0.3, 0.92, 40).mul(1.4))))
        .add(vec3(0.9, 0.55, 0.22).mul(smoothstep(0.15, 0.9, R.z.negate()).mul(0.3)));
      return mix(room, night, out).mul(float(1).sub(G.mul(0.85)));
    };
    const uOut = uniform(0);

    // The fog (D124). The room is full of it (interiors.js, 'fogbank'), and every surface here is drawn through
    // as much of it as lies between the opening and that point: thin near the front, thickening with depth, so
    // that at the room's back a surface is the fog's own colour and runs into the card behind it without an
    // edge. Patchy (one noise, drifting), and for a while round the opening as the head comes and goes (wreath),
    // the fog it drags out with it. Its colour is the bank's own on the same ray (world/fogbank.js). No light:
    // the fog only covers what is there.
    const fogOn = chosen('D124'), flesh = chosen('D125');
    const toRoot = uniform(new THREE.Matrix4());
    toRoot.onRenderUpdate(() => { toRoot.value.copy(root.matrixWorld).invert(); });
    const uWreath = uniform(0), uHeadC = uniform(new THREE.Vector3(0, 0, -9)), uHeadR = uniform(new THREE.Vector3(1, 1, 1));
    const PR = toRoot.mul(vec4(positionWorld, 1)).xyz;
    const fogN = mx_noise_float(PR.mul(vec3(1.3, 1.9, 1.1)).add(vec3(time.mul(0.06), time.mul(-0.015), time.mul(0.03)))).mul(0.5).add(0.5);
    const deep = float(0.04).sub(PR.z).max(0).div(D);                    // 0 at the opening, 1 at the room's back
    const offHole = max(abs(PR.x).sub(W2), abs(PR.y).sub(H2)).max(0);
    const wreath = uWreath.mul(exp(PR.z.sub(0.04).max(0).div(0.3).negate())).mul(smoothstep(0.4, 0.0, offHole)).mul(fogN.mul(2).sub(0.85).max(0));
    const fogF = float(1).sub(exp(deep.pow(2.8).mul(6.5).mul(fogN.mul(0.9).add(0.55)).add(wreath).negate())).min(0.99);
    const fogC = bankBehind(positionWorld);
    /** m drawn through the fog; k < 1 lets something (the eyes) show through more than it should. */
    const fogged = (m, k = 1) => {
      if (!fogOn) return m;
      const f = k === 1 ? fogF : fogF.mul(k);
      m.outputNode = vec4(mix(output.rgb, fogC, f), output.a);
      // and none of its colour bounced into the room from under the fog (pipeline.js, the SSGI's diffuse)
      if (hasMRT) m.mrtNode = mrt({ diffuseColor: vec4(diffuseColor.rgb.mul(float(1).sub(f)), diffuseColor.a) });
      return m;
    };

    // The head's hide, drawn in the shell's own space: dark slate, blotched, warty, pale underneath, and
    // (lips) a pale raw edge where the teeth stand.
    const hide = (lips) => {
      const p = positionGeometry, n1 = mx_noise_float(p.mul(3.3)).mul(0.5).add(0.5), n2 = mx_noise_float(p.mul(15)).mul(0.5).add(0.5);
      const blotch = smoothstep(0.48, 0.7, n1), wart = smoothstep(0.7, 0.8, n2), under = smoothstep(0.03, 0.24, p.y.negate());
      const m = kit.mat('#34474C', { rough: 0.3, metal: 0.3, paint: (base) => {
        let c = mix(base, color('#121B1F'), blotch.mul(0.85));
        c = mix(c, color('#B9B49E'), under.mul(0.8));
        c = mix(c, color('#7F8E88'), wart.mul(0.5));
        if (lips && !flesh) c = mix(c, color('#A98A80'), smoothstep(0.84, 0.99, uv().y).mul(0.85));
        return c.mul(mix(float(0.85), float(1.08), n2));
      } });
      m.roughnessNode = mix(flesh ? float(0.13).add(blotch.mul(0.12)).add(wart.mul(0.3)).add(smoothstep(0.55, 0.75, n2).mul(0.12)) : float(0.2).add(blotch.mul(0.2)).add(wart.mul(0.25)), float(0.85), G);
      m.metalnessNode = float(0.35).mul(float(1).sub(G.mul(0.9)));
      m.envNode = envOf(uOut);
      return m;
    };
    const hideLips = hide(true), hideBulk = hide(false);
    // the inside of the mouth: ridged across, dark at the back
    const mouthMat = kit.mat('#7A1C1A', { rough: 0.3, emissive: 0.1, glow: '#C4352A', side: 'double', paint: (base) => {
      const p = positionGeometry, ridge = smoothstep(0.2, 0.8, sin(p.z.mul(46).add(abs(p.x).mul(9))).mul(0.5).add(0.5));
      let c = mix(base, color('#3D0B0B'), ridge.mul(0.45));
      c = mix(c, color('#1C0506'), inv(0.25, 0.75, p.z));
      return mix(c, color('#C98F86'), smoothstep(0.9, 1, uv().y).mul(0.6));
    } });
    if (flesh) mouthMat.roughnessNode = mix(float(0.12), float(0.85), G);
    // D125: the teeth stained from the root (uv.y 0) to a cleaner point, and cracked
    const toothMat = flesh
      ? kit.mat('#E2D9BE', { rough: 0.22, emissive: 0.05, glow: '#FFF4D0', paint: (base) => {
        const v = uv().y, crack = smoothstep(0.82, 0.9, mx_noise_float(positionGeometry.mul(vec3(40, 6, 40))).mul(0.5).add(0.5));
        let c = mix(base, color('#8C7A4E'), inv(0.0, 0.45, v).mul(0.75));
        c = mix(c, color('#5B2A22'), inv(0.0, 0.1, v).mul(0.6));
        return mix(c, color('#5E5440'), crack.mul(0.5));
      } })
      : kit.mat('#E6DEC6', { rough: 0.25, emissive: 0.06, glow: '#FFF4D0' });
    // D125: the gums, swollen and raw, darker where they pull back from a tooth; uv.x along, uv.y round
    const gumMat = kit.mat('#8E3A3A', { rough: 0.16, emissive: 0.06, glow: '#B8433C', paint: (base) => {
      const p = positionGeometry, n = mx_noise_float(p.mul(14)).mul(0.5).add(0.5), v = mx_noise_float(p.mul(48)).mul(0.5).add(0.5);
      let c = mix(base, color('#B5675E'), smoothstep(0.5, 0.8, n).mul(0.7));
      c = mix(c, color('#3E0D10'), inv(0.25, 0.42, n).mul(0.8));
      return c.mul(mix(float(0.8), float(1.12), v));
    } });
    gumMat.roughnessNode = mix(float(0.1).add(mx_noise_float(positionGeometry.mul(20)).mul(0.08).add(0.08)), float(0.85), G);
    // D125: the throat, ringed, going down from the colour of the mouth to black
    const throatMat = kit.mat('#4A0F12', { rough: 0.14, side: 'double', paint: (base) => {
      const z = positionGeometry.z;
      return mix(mix(base, color('#1A0405'), inv(0.2, -0.05, z)), color('#020000'), inv(-0.05, -0.55, z));
    } });
    const tongueMat = kit.mat('#B5524F', { rough: 0.25, emissive: 0.1, glow: '#D0605A', paint: (base) => {
      const U = uv(), bud = mx_noise_float(vec3(U.x.mul(60), U.y.mul(26), 3)).mul(0.5).add(0.5);
      let c = mix(base, color('#7C2B30'), inv(0.0, 0.5, U.x).mul(0.5));
      c = mix(c, color('#5E1F26'), inv(0.02, 0.05, abs(U.y.sub(0.25))).mul(0.5));     // the groove down its middle
      return c.mul(mix(float(0.85), float(1.1), bud));
    } });
    const spitMat = kit.mat('#D2E6DC', { rough: 0.06, emissive: 0.3, glow: '#DFFFF0' });
    // D125: a goat's slit across the iris instead of a round pupil
    const ez = positionGeometry.z, iris = smoothstep(0.25, 0.35, ez), pupil = flesh ? smoothstep(0.5, 0.56, ez).mul(inv(0.06, 0.1, abs(positionGeometry.y))) : smoothstep(0.8, 0.84, ez);
    const eyeMat = kit.mat('#0B0E12', { rough: 0.14, paint: (base) => {
      let c = mix(base, color('#D9C36A'), iris);
      c = mix(c, color('#7A5F1E'), iris.mul(inv(0.35, 0.55, ez)).mul(0.7));
      return mix(c, color('#040506'), pupil);
    } });
    eyeMat.emissiveNode = color('#D9C36A').mul(iris.mul(float(1).sub(pupil)).mul(0.25)).mul(float(1).sub(G));

    // The arms' hide, drawn from the rod's uv so it rides the arm: x from the root (0) to the tip (1), y round
    // it (0.25 the back, 0.75 the underside). Dark and blotched above, pale below, with two rows of suckers.
    const U = uv(), hh = sin(U.y.mul(Math.PI * 2)), cc = cos(U.y.mul(Math.PI * 2));
    const an = mx_noise_float(vec3(U.x.mul(9), hh.mul(1.4), cc.mul(1.4))).mul(0.5).add(0.5);
    const af = mx_noise_float(vec3(U.x.mul(60), hh.mul(6), cc.mul(6))).mul(0.5).add(0.5);
    const below = smoothstep(0.15, 0.7, hh.negate());
    const sd = vec2(fract(U.x.mul(40)).sub(0.5).mul(1.7), abs(cc).sub(0.4).div(0.3)).length();
    const sucker = inv(0.38, 0.5, sd).mul(smoothstep(0.45, 0.6, hh.negate())), cup = inv(0.12, 0.22, sd);
    const armMat = kit.mat('#2A3B40', { rough: 0.3, metal: 0.3, paint: (base) => {
      let c = mix(base, color('#0F181B'), smoothstep(0.45, 0.7, an).mul(0.85));
      c = mix(c, color('#BDB29D'), below.mul(0.9));
      c = mix(c, color('#E6DCC8'), sucker);
      c = mix(c, color('#6A4540'), sucker.mul(cup));
      return c.mul(mix(float(0.85), float(1.08), af));
    } });
    armMat.roughnessNode = mix(float(0.18).add(an.mul(0.2)).add(sucker.mul(0.3)), float(0.85), G);
    armMat.metalnessNode = float(0.35).mul(float(1).sub(below.mul(0.6))).mul(float(1).sub(G.mul(0.9)));
    armMat.envNode = envOf(smoothstep(-0.1, 0.3, positionLocal.z));
    for (const m of [hideLips, hideBulk, mouthMat, toothMat, tongueMat, spitMat, armMat, gumMat, throatMat]) fogged(m);
    fogged(eyeMat, 0.8);

    /* ---- the head: two shells on one hinge, the bulk behind them ----------------------------------- */
    // A shell over the half disc of a jaw seen from above (x across, z forward from the hinge): the outside
    // is a dome, the inside the shallow roof (or floor) of the mouth; they meet at the lip. uv.y is 0 at
    // the hinge's middle and 1 at the lip.
    function shell(A, B, C, sgn, prof, outward) {
      const NA = flesh ? (prof === dome ? 76 : 60) : 40, NR = flesh ? (prof === dome ? 32 : 22) : 12, pos = [], uvs = [], idx = [];
      for (let j = 0; j <= NR; j++) {
        const r = Math.sin((j / NR) * Math.PI / 2);
        for (let i = 0; i <= NA; i++) { const a = (i / NA) * Math.PI; pos.push(A * r * Math.cos(a), sgn * B * prof(r), C * r * Math.sin(a)); uvs.push(i / NA, r); }
      }
      for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      // the winding that makes the normal at the middle point the way it should (outward: away from the mouth)
      const mid = (NR >> 1) * (NA + 1) + (NA >> 1), want = outward ? sgn : -sgn;
      if (g.attributes.normal.getY(mid) * want < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
      return g;
    }
    const dome = (r) => Math.sqrt(Math.max(0, 1 - r * r)), roof = (r) => 1 - r * r;
    function merged(list) {
      let n = 0, m = 0;
      for (const g of list) { n += g.attributes.position.count; m += g.index.count; }
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2), I = new Uint16Array(m);
      let o = 0, q = 0;
      for (const g of list) {
        P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); T.set(g.attributes.uv.array, o * 2);
        for (let k = 0; k < g.index.count; k++) I[q++] = g.index.getX(k) + o;
        o += g.attributes.position.count;
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(T, 2));
      out.setIndex(new THREE.BufferAttribute(I, 1));
      return out;
    }
    // needle teeth round a lip, longest at the front, long and short by turns, leaning out a little
    function teeth(A, C, sgn, count, rho, long) {
      const list = [];
      for (let i = 0; i < count; i++) {
        const a = (0.07 + 0.86 * (i + (sgn > 0 ? 0.5 : 0)) / count) * Math.PI, sa = Math.sin(a);
        const len = (0.07 + long * sa * sa) * (i % 2 ? 0.55 : 1), g = new THREE.ConeGeometry(len * 0.19, len, 6);
        g.translate(0, len / 2 - 0.015, 0);
        if (sgn > 0) g.rotateX(Math.PI);                        // the upper ones hang
        g.rotateX(-sgn * 0.16 * sa); g.rotateZ(-sgn * 0.16 * Math.cos(a));
        g.translate(A * rho * Math.cos(a), 0, C * rho * sa);
        list.push(g);
      }
      return merged(list);
    }
    /* ---- D125: the flesh. Every irregularity is fixed at build from one seeded noise, so the head is the
     * same head every time and costs nothing per frame. ---- */
    let fs = 125;
    const frnd = () => { fs = (fs * 16807) % 2147483647; return fs / 2147483647; };
    const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
    const vn = (x, y, z) => {     // value noise, -1 to 1
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
      const L = (a, b, f) => a + (b - a) * f, H = (i, j, k) => hash(xi + i, yi + j, zi + k);
      return 2 * L(L(L(H(0, 0, 0), H(1, 0, 0), u), L(H(0, 1, 0), H(1, 1, 0), u), v), L(L(H(0, 0, 1), H(1, 0, 1), u), L(H(0, 1, 1), H(1, 1, 1), u), v), w) - 1;
    };
    /** g pushed along its normals by d(x, y, z, u, v), normals made again. */
    function swell(g, d) {
      const P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = d(x, y, z, T.getX(i), T.getY(i));
        P.setXYZ(i, x + N.getX(i) * k, y + N.getY(i) * k, z + N.getZ(i) * k);
      }
      g.computeVertexNormals();
      return g;
    }
    // the hide over a jaw: lumps, creases running round from the hinge like growth lines, and folds running
    // out to the lip that are deepest at the corners of the mouth; nothing at the lip itself, where the gums are
    const hideOf = (A, B, C, sgn) => swell(shell(A, B, C, sgn, dome, true), (x, y, z, u, r) => {
      const w = Math.pow(Math.max(0, 1 - sstep(0.8, 0.98, r)), 1.5);
      const lump = 0.03 * vn(x * 3.2 + 5 * sgn, y * 3.2, z * 3.2) + 0.012 * vn(x * 9, y * 9 + 2, z * 9);
      const crease = Math.pow(1 - Math.abs(Math.sin(r * Math.PI * 5.5 + 1.8 * vn(x * 2, y * 2, z * 2 + 7))), 4);
      const corner = Math.exp(-Math.pow(Math.min(u, 1 - u) / 0.16, 2));
      const fold = Math.pow(1 - Math.abs(Math.sin(u * Math.PI * 9 + 1.4 * vn(x * 2.5 + 3, y * 2, z * 2.5))), 5) * (0.4 + 0.6 * corner);
      return w * (lump - 0.024 * crease + 0.022 * fold);
    });
    // the roof (or floor) of the mouth: ridged across like a palate, lumpy, flat at the lip
    const palateOf = (A, C, sgn) => swell(shell(A, PD, C, sgn, roof, false), (x, y, z, u, r) => {
      const w = 1 - sstep(0.85, 0.99, r);
      return w * (0.011 * Math.pow(0.5 + 0.5 * Math.sin(z * 46 + Math.abs(x) * 9 + 1.2 * vn(x * 3, 1, z * 3)), 2) + 0.008 * vn(x * 7, sgn, z * 7));
    });
    // the gum along a lip: a raw roll the teeth come out of, swollen round each root, thinning to the corners
    function gumOf(A, C, sgn, rho, count, off) {
      const NS = 110, NT = 9, pos = [], uvs = [], idx = [], c = V(), t = V(), n = V();
      for (let i = 0; i <= NS; i++) {
        const f = i / NS, a = (0.02 + 0.96 * f) * Math.PI;
        c.set(A * rho * Math.cos(a), sgn * 0.012, C * rho * Math.sin(a));
        t.set(-A * Math.sin(a), 0, C * Math.cos(a)).normalize(); n.set(t.z, 0, -t.x);     // n: out of the mouth
        const ft = (a / Math.PI - 0.07) / 0.86 * count - off, collar = 0.5 + 0.5 * Math.cos(2 * Math.PI * ft);
        const R = 0.03 * (1 + 0.35 * vn(f * 14, sgn * 3, 1) + 0.3 * collar) * Math.sqrt(Math.min(1, Math.min(f, 1 - f) / 0.06));
        for (let j = 0; j <= NT; j++) {
          const th = (j / NT) * Math.PI * 2, k = R * (1 + 0.15 * vn(f * 40, j * 0.7, sgn));
          pos.push(c.x + n.x * Math.cos(th) * k * 1.2, c.y + Math.sin(th) * k * 0.85, c.z + n.z * Math.cos(th) * k * 1.2);
          uvs.push(f, j / NT);
        }
      }
      for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const a = i * (NT + 1) + j, b = a + 1, d = a + NT + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    }
    // the teeth: uneven in length and lean, hooked back into the mouth, a few snapped off short and jagged,
    // and some with a second, smaller one crowding in behind
    function fangs(A, C, sgn, count, rho, long) {
      const list = [];
      const one = (a, rh, len, broken) => {
        const sa = Math.sin(a), r0 = len * lerp(0.15, 0.23, frnd());
        let g;
        if (broken) {
          const h = len * lerp(0.38, 0.6, frnd());
          g = new THREE.CylinderGeometry(r0 * (1 - h / len) * 1.1, r0, h, 6, 1);
          const P = g.attributes.position;
          for (let k = 0; k < P.count; k++) if (P.getY(k) > 0) P.setY(k, P.getY(k) - h * 0.35 * frnd());
          g.translate(0, h / 2 - 0.02, 0);
        } else {
          g = new THREE.ConeGeometry(r0, len, 6, 3);
          g.translate(0, len / 2 - 0.02, 0);
        }
        if (sgn > 0) g.rotateX(Math.PI);                        // the upper ones hang
        // hooked back towards the inside of the mouth, more towards the point
        const ix = -Math.cos(a) / A, iz = -Math.sin(a) / C, il = Math.hypot(ix, iz), hook = lerp(0.05, 0.4, frnd()) * len;
        const P = g.attributes.position;
        for (let k = 0; k < P.count; k++) { const q = Math.min(1, Math.abs(P.getY(k)) / len) ** 2; P.setX(k, P.getX(k) + ix / il * hook * q); P.setZ(k, P.getZ(k) + iz / il * hook * q); }
        g.rotateX(-sgn * (0.16 * sa + lerp(-0.25, 0.25, frnd()))); g.rotateZ(-sgn * 0.16 * Math.cos(a) + lerp(-0.28, 0.28, frnd()));
        g.translate(A * rh * Math.cos(a), 0, C * rh * sa);
        g.computeVertexNormals();
        list.push(g);
      };
      for (let i = 0; i < count; i++) {
        const a = (0.07 + 0.86 * (i + (sgn > 0 ? 0.5 : 0) + lerp(-0.25, 0.25, frnd())) / count) * Math.PI, sa = Math.sin(a);
        const len = (0.06 + long * sa * sa) * lerp(0.5, 1.25, frnd()) * (i % 3 === 1 ? 0.7 : 1);
        one(a, rho, len, len > 0.08 && frnd() < 0.2);
        if (frnd() < 0.3) one(a + lerp(-0.06, 0.06, frnd()), rho - 0.07, len * lerp(0.4, 0.7, frnd()), false);
      }
      return merged(list);
    }
    function throatOf() {
      const pts = [];
      for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(new THREE.Vector2((1 - 0.9 * Math.pow(t, 0.65)) * (1 + 0.08 * Math.sin(t * Math.PI * 11)), -0.95 * t)); }
      return new THREE.LatheGeometry(pts, 24).rotateX(Math.PI / 2).scale(0.72, 0.22, 1).translate(0, 0, 0.2);
    }

    const head = new THREE.Group(), upper = new THREE.Group(), lower = new THREE.Group();
    if (flesh) {
      upper.add(kit.mesh(hideOf(AU, BU, CU, 1), hideLips), kit.mesh(palateOf(AU, CU, 1), mouthMat), kit.mesh(fangs(AU, CU, 1, 15, 0.95, 0.17), toothMat), kit.mesh(gumOf(AU, CU, 1, 0.955, 15, 0.5), gumMat));
      lower.add(kit.mesh(hideOf(AL, BL, CL, -1), hideLips), kit.mesh(palateOf(AL, CL, -1), mouthMat), kit.mesh(fangs(AL, CL, -1, 13, 0.89, 0.11), toothMat), kit.mesh(gumOf(AL, CL, -1, 0.9, 13, 0), gumMat));
    } else {
      upper.add(kit.mesh(shell(AU, BU, CU, 1, dome, true), hideLips), kit.mesh(shell(AU, PD, CU, 1, roof, false), mouthMat), kit.mesh(teeth(AU, CU, 1, 15, 0.97, 0.16), toothMat));
      lower.add(kit.mesh(shell(AL, BL, CL, -1, dome, true), hideLips), kit.mesh(shell(AL, PD, CL, -1, roof, false), mouthMat), kit.mesh(teeth(AL, CL, -1, 13, 0.9, 0.1), toothMat));
    }
    const bulkGeo = new THREE.SphereGeometry(1, flesh ? 44 : 30, flesh ? 26 : 18).scale(0.8, 0.42, 0.85).translate(0, 0, -0.55);
    const bulk = kit.mesh(flesh ? swell(bulkGeo, (x, y, z) => 0.035 * vn(x * 3, y * 3 + 9, z * 3) + 0.012 * vn(x * 8, y * 8, z * 8)) : bulkGeo, hideBulk);
    const throat = flesh ? kit.mesh(throatOf(), throatMat) : kit.mesh(new THREE.SphereGeometry(1, 20, 12).scale(0.74, 0.3, 0.25).translate(0, 0, 0.05), mouthMat);
    head.add(upper, lower, bulk, throat);
    root.add(head);
    const eyeGeo = new THREE.SphereGeometry(1, 22, 16);
    const eyes = [-1, 1].map(() => { const m = kit.mesh(eyeGeo, eyeMat); root.add(m); return m; });
    const EX = 0.56, ED = 0.62, EY = BU * Math.sqrt(1 - (EX / AU) ** 2 - (ED / CU) ** 2) + 0.02, ER = 0.085;

    /* ---- the tongue ------------------------------------------------------------------------------ */
    const rigG = makeRig(kit, { radial: 10 });
    const NTG = 8;
    const tongueRod = rigG.rod(NTG, { radius: (u) => 0.07 * (1 - 0.5 * u * u) + 0.012, rings: 3, cap: 'point', capLen: 0.3, jointed: true, toward: (T, u, out) => out.copy(X) });
    const tongueSkin = rigG.build(tongueMat);
    root.add(tongueSkin);
    const TG = Array.from({ length: NTG + 1 }, V);

    /* ---- the arms -------------------------------------------------------------------------------- */
    const rigA = makeRig(kit, { radial: 8 });
    const backRef = V();
    const rads = (u) => 0.05 * (1 - 0.62 * Math.pow(u, 1.5)) + 0.004;
    const rods = ARMS.map(() => rigA.rod(NBT, { radius: rads, rings: 2, cap: 'point', capLen: 0.35, jointed: true,
      // its underside to the wall in the room and to the face outside
      toward: (T, u, out) => { up.copy(backRef).addScaledVector(T, -T.dot(backRef)); if (up.lengthSq() < 1e-6) up.copy(Y); out.crossVectors(T, up.normalize()); } }));
    const up = V();
    const armSkin = rigA.build(armMat);
    root.add(armSkin);
    const CT = ARMS.map(() => Array.from({ length: 9 }, V));
    const PP = ARMS.map(() => Array.from({ length: NSM }, V)), CS = ARMS.map(() => new Float32Array(NSM));
    const J = ARMS.map(() => Array.from({ length: NBT + 1 }, V)), SG = ARMS.map(() => new Float32Array(NBT + 1));
    const curves = CT.map((c) => new THREE.CatmullRomCurve3(c, false, 'centripetal'));
    const REF = ARMS.map((a) => V().set(-Math.sign(a.e[0]) * 0.42, -Math.sign(a.e[1]) * 0.42, 1).normalize());
    const sFull = new Float32Array(ARMS.length);

    /** Arm k's nine control points: through the back, down its lane (or, at rest, across the floor), out of
     *  the opening, and then reared in the air or lying on the face. */
    function ctl(k, adv, slap, tt, run, slith) {
      const a = ARMS[k], C = CT[k], hb = 1 - sstep(0.04, 0.4, adv);
      C[0].set(a.b[0], a.b[1], -D - 0.7); C[1].set(a.b[0], a.b[1], -D + 0.05);
      C[2].set(lerp(a.e[0], a.r2[0], hb), lerp(a.e[1], FLOOR, hb), lerp(-0.8, a.r2[1], hb));
      C[3].set(lerp(a.e[0], a.r3[0], hb), lerp(a.e[1], FLOOR, hb), lerp(-0.25, a.r3[1], hb));
      C[4].set(a.e[0], a.e[1], 0.14);
      const s1 = 0.07 * run * Math.sin(tt * 2.9 + k * 1.7), s2 = 0.07 * run * Math.cos(tt * 2.3 + k * 2.3);
      if (a.air) {
        const sx = a.air, ex = a.e[0], ey = a.e[1], f = slap;
        C[5].set(ex + sx * 0.1 * f, ey + 0.08 * (1 - f), 0.5);
        C[6].set(lerp(ex * 0.9, ex + sx * 0.5, f) + s1, lerp(0.72, 0.15, f) + s2, lerp(0.95, 0.85, f));
        C[7].set(lerp(ex * 0.7, ex + sx * 0.85, f) + 1.6 * s2, lerp(0.8, -0.35, f) + 1.6 * s1, lerp(1.4, 0.9, f));
        C[8].set(lerp(ex * 0.45, ex + sx * 0.95, f) + 2.2 * s1, lerp(0.5, -0.85, f) + 2.2 * s2, lerp(1.8, 0.72, f));
        return;
      }
      const cx = a.crest[0], cy = a.crest[1], dx = a.tip[0] - cx, dy = a.tip[1] - cy, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const sg = k % 2 ? -1 : 1, air = 1 - slap;
      const w = (i) => sg * [0, 0.13, -0.11, 0.04][i] + 0.035 * run * Math.sin(tt * 1.9 + k + i * 1.3) + 0.12 * slith * Math.sin(tt * 11 + k * 1.3 - i * 1.5);
      // lying on the face (x, y, z) and reared in the air, for each of the last four points
      const on = (i, f, z) => { const wi = w(i); C[5 + i].set(cx + ux * len * f - uy * wi, cy + uy * len * f + ux * wi, z); };
      on(0, 0, 0.27); on(1, 0.36, 0.2); on(2, 0.7, 0.18); on(3, 1, 0.16);
      if (air > 0) {
        const R = [[0, 0.45], [0.2, 0.9], [0.1, 1.35], [-0.2, 1.7]];
        for (let i = 0; i < 4; i++) {
          const sw = i * 0.6;
          up.set(cx + ux * R[i][0] + s1 * sw, cy + uy * R[i][0] + s2 * sw, R[i][1]);
          C[5 + i].lerp(up, air);
        }
      }
    }
    function sample(k) {
      const P = PP[k], S = CS[k], c = curves[k];
      for (let i = 0; i < NSM; i++) { c.getPoint(i / (NSM - 1), P[i]); S[i] = i ? S[i - 1] + P[i].distanceTo(P[i - 1]) : 0; }
    }
    /** The joints of arm k with its tip sTip down its curve from the root, and how swollen each is. */
    function place(k, sTip) {
      const P = PP[k], S = CS[k], Jk = J[k];
      let i = NSM - 2;
      for (let j = NBT; j >= 0; j--) {
        const s = Math.min(S[NSM - 1], sTip) - (NBT - j) * SEGT;
        if (s <= 0) Jk[j].copy(P[0]).addScaledVector(Z, s);
        else { while (i > 0 && S[i] > s) i--; Jk[j].lerpVectors(P[i], P[i + 1], (s - S[i]) / Math.max(1e-6, S[i + 1] - S[i])); }
        SG[k][j] = 1 + 1.1 * sstep(0.08, 0.3, Jk[j].z);
      }
    }
    // how far out an arm's tip can be: the shorter of its two poses, so a slap never slides it along
    for (let k = 0; k < ARMS.length; k++) {
      let m = 1e9;
      for (const sl of [0, 1]) { ctl(k, 1, sl, 0, 0, 0); sample(k); m = Math.min(m, CS[k][NSM - 1]); }
      sFull[k] = Math.min(m - 0.03, LT + 0.6);
    }

    /* ---- spit: strings between the teeth, what runs off the lip, and the sea going up ---------------- */
    const NSTR = 6, NRUN = 4, PER = 10, NSEA = 60, NSP = NSTR + NRUN * PER + NSEA;
    const spit = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), spitMat, NSP);
    spit.frustumCulled = false; spit.castShadow = false;
    spit.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(spit);
    let seed = 8;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const SEA = Array.from({ length: NSEA }, () => ({ x: lerp(-0.6, 0.85, rnd()), late: 0.14 * rnd(), vx: lerp(-0.9, 0.9, rnd()), vy: lerp(1.2, 2.6, rnd()), vz: lerp(1.2, 4.2, rnd()), r: 0.016 + 0.03 * rnd() * rnd() }));
    const m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), sc = V(), a1 = V(), a2 = V(), a3 = V();
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

    /* ---- wisps (D124): fog pushed out over the lip as the head comes in, and closing round it as it goes ---- */
    // Soft flat puffs facing the room's front, a little out from the face (never down among the boards), each
    // one living a second or two. Seen through, never lit, and thinned out where they meet the head (an
    // ellipsoid round the jaws, uHeadC and uHeadR), so a puff never shows the line where it cuts the head.
    const NW = fogOn ? 10 : 0;
    const WISP = Array.from({ length: NW }, (_, i) => ({ leave: i >= 5, x: lerp(-0.7, 0.7, rnd()), y: lerp(-0.35, 0.3, rnd()), vx: lerp(-0.45, 0.45, rnd()),
      vy: lerp(0.05, 0.3, rnd()), late: 0.4 * rnd(), life: lerp(1.4, 2.2, rnd()), s: lerp(0.3, 0.55, rnd()), z: lerp(0.42, 0.66, rnd()), seed: rnd() }));
    let wisps = null;
    if (NW) {
      const wm = kit.mat('#000000', { rough: 1, opacity: 0.999 });
      const W = uv().sub(0.5).mul(2), seedW = instanceColor.g, aW = instanceColor.r;
      const nW = mx_noise_float(vec3(W.x.mul(1.3).add(seedW.mul(17)), W.y.mul(1.8).sub(time.mul(0.22)), time.mul(0.12).add(seedW.mul(9)))).mul(0.5).add(0.5);
      const body = smoothstep(1.0, 0.1, W.length().add(nW.sub(0.5).mul(0.8)));
      const clear = smoothstep(0.95, 1.45, PR.sub(uHeadC).div(uHeadR).length());
      wm.outputNode = vec4(fogC.mul(nW.mul(0.3).add(0.95)), body.mul(smoothstep(0.3, 0.75, nW)).mul(aW).mul(clear));
      if (hasMRT) wm.mrtNode = mrt({ diffuseColor: vec4(0), normal: vec4(0), velocity: vec4(0) });
      wisps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), wm, NW);
      wisps.frustumCulled = false; wisps.castShadow = false; wisps.receiveShadow = false; wisps.renderOrder = 3;
      wisps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      wisps.raycast = () => {};
      for (let i = 0; i < NW; i++) { wisps.setMatrixAt(i, ZERO); wisps.setColorAt(i, new THREE.Color(0, WISP[i].seed, 0)); }
      wisps.visible = false;
      root.add(wisps);
    }
    const wc = new THREE.Color();
    /** Is a ball here in open space: in the room clear of its walls and the folded boards, or in front of the face? */
    const free = (p, r) => p.z > 0.12 + r || (p.z > -D + r + 0.01 && Math.abs(p.x) < W2 - r - 0.012 && Math.abs(p.y) < H2 - r - 0.012 && !(p.x < -0.83 + r + 0.015 && p.z > -0.4 - r - 0.015));
    /** Instance i as a spindle from a to b, r thick; hidden if either end is not in open space. */
    function strand(i, a, b, r) {
      const len = a.distanceTo(b);
      if (r < 1e-4 || !free(a, r) || !free(b, r)) { spit.setMatrixAt(i, ZERO); return; }
      a3.subVectors(b, a);
      if (len > 1e-5) q1.setFromUnitVectors(Y, a3.multiplyScalar(1 / len)); else q1.identity();
      a3.addVectors(a, b).multiplyScalar(0.5);
      spit.setMatrixAt(i, m4.compose(a3, q1, sc.set(r, Math.max(r, len / 2), r)));
    }

    /* ---- the pose ---------------------------------------------------------------------------------- */
    let hz = ZH0, thU = 0.03, thL = 0.03;
    /** A point of a jaw (x across, y up, d forward of the hinge, turned by a) in the horror's space. */
    const rot = (x, y, d, a, out) => out.set(HXC + x, y * Math.cos(a) + d * Math.sin(a), hz + d * Math.cos(a) - y * Math.sin(a));
    const jawTip = V(), armTip = V(), backP = V().set(HXC, -0.3, -D + 0.1);
    const said = [];
    let now = 0;
    const say = (name, o) => {
      while (said.length && (said[0] < now - 1 || said[0] > now)) said.shift();
      if (said.length >= 7) return;
      said.push(now);
      kit.cue(name, { strength: o.strength, bulk: o.bulk, p: o.at === 'jaw' ? jawTip : o.at === 'back' ? backP : armTip });
    };
    let woke = null, prevT = -1, probe = {};
    const slapWas = [0, 0];
    root.userData.through = () => [{ x: HXC - 0.52, y: 0, r: 0.5 }, { x: HXC, y: 0, r: 0.5 }, { x: HXC + 0.52, y: 0, r: 0.5 }];
    root.userData.parts = [
      { name: 'jaws', objects: [head, ...eyes], probe: () => [[jawTip.x, jawTip.y, jawTip.z, 0.2], (() => { rot(0, 0, CL, -thL, a1); return [a1.x, a1.y, a1.z, 0.2]; })()] },
      { name: 'arms', objects: [armSkin], probe: () => J.map((j) => [j[NBT].x, j[NBT].y, j[NBT].z, 0.04]) },
      { name: 'tongue', objects: [tongueSkin], probe: () => [[TG[NTG].x, TG[NTG].y, TG[NTG].z, 0.05]] },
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
        const tt = still ? (woke ? woke.t : 0) : s.t;
        const run = Math.max(live, wl);
        now = t;
        if (t < prevT) prevT = -1;
        stage.view();
        const g = (ch, late = 0) => script.get(ch, Math.max(0, t - late)) * live;

        // ---- the head: along the room's axis, and the two jaws about the hinge
        const h = Math.min(1, g('head') + 0.42 * wl), inWindow = sstep(0.85, 1, h);
        const gape = g('gape') * inWindow, tongue = g('tongue') * inWindow, drool = g('drool') * inWindow, look = Math.max(g('look'), wl);
        hz = ZH0 + (ZH1 - ZH0) * h + RAM * g('ram') * inWindow;
        thU = 0.03 + 0.4 * gape + 0.05 * wl; thL = 0.03 + 0.46 * gape + 0.06 * wl;
        // shown from the start of the performance, behind the back of the room, so that its surfaces are made
        // ready while nothing is moving and not on the frame it arrives
        head.visible = h > 0.002 || (!still && live > 0.5 && t < 6.7);
        head.position.set(HXC, 0, hz);
        const shown = h > 0.002 ? 1 : 0.001;         // until it comes it is a speck behind the room
        head.scale.setScalar(shown);
        upper.rotation.x = -thU; lower.rotation.x = thL;
        uOut.value = sstep(-1.2, -0.3, hz);
        rot(0, 0, CU, thU, jawTip);
        uHeadC.value.set(HXC, 0.1 * (thU - thL), hz + 0.5); uHeadR.value.set(0.95, 0.42 + 0.9 * Math.max(thU, thL), 1.05).multiplyScalar(shown);

        // ---- the eyes: on the snout, turned to the viewer (or the pointer, woken)
        const tgt = woke && woke.p ? a3.copy(woke.p) : a3.copy(stage.cam.pos);
        for (let k = 0; k < 2; k++) {
          const side = k ? 1 : -1, e = eyes[k];
          e.visible = head.visible;
          rot(side * EX, EY, ED, thU, e.position);
          a1.set(side * 0.55, 0.6 * Math.cos(thU), 0.6).normalize();                 // straight out of the snout
          a2.subVectors(tgt, e.position).normalize().addScaledVector(a1, 0.7).normalize();
          a1.lerp(a2, look).normalize();
          e.quaternion.setFromUnitVectors(Z, a1);
          e.scale.setScalar(ER * shown);
        }

        // ---- the tongue: along the floor of the mouth, over the front teeth, and hanging
        {
          const Ltg = 0.72 + 0.8 * tongue, sLip = 0.92, R = 0.12, cl = Math.cos(thL), sl = Math.sin(thL);
          rot(0, 0.11, 0.3 + sLip, -thL, a1);                                       // where it goes over the lip
          for (let i = 0; i <= NTG; i++) {
            const si = (i / NTG) * Ltg;
            if (si <= sLip) { const d = 0.3 + si, fl = -PD * (1 - (d / CL) ** 2) + 0.085; rot(0, lerp(fl, 0.11, sstep(sLip - 0.3, sLip, si)), d, -thL, TG[i]); continue; }
            const o = si - sLip, ph = Math.min(1.4, o / R), ex = Math.max(0, o - 1.4 * R);
            const f = R * Math.sin(ph) + ex * Math.cos(1.4), dn = R * (1 - Math.cos(ph)) + ex * Math.sin(1.4);
            TG[i].set(a1.x + 0.1 * run * o * Math.sin(tt * 3.1 + o * 5), a1.y - sl * f - dn, a1.z + cl * f);
          }
          tongueRod.set(TG, { across: () => 2.3 });
          rigG.update();
          tongueSkin.visible = h > 0.002;
        }

        // ---- the arms
        const slith = g('slith');
        let bend = 0;
        for (let k = 0; k < ARMS.length; k++) {
          const B = k % 2, adv = clamp01(g(B ? 'tb' : 'ta', DEL[k]) + 0.07 * wl), slap = g(B ? 'sb' : 'sa', DEL[k] * 0.5);
          ctl(k, adv, slap, tt, run, slith);
          sample(k);
          place(k, lerp(CS[k][24], sFull[k], adv));
          const Sk = SG[k], Jk = J[k];
          backRef.copy(REF[k]);
          rods[k].set(Jk, { girth: (u) => { const i = Math.min(NBT - 1, Math.floor(u * NBT)); return 0.5 * (Sk[i] + Sk[i + 1]); } });
          for (let j = 1; j < NBT; j++) if (Jk[j].z > -D) { a1.subVectors(Jk[j], Jk[j - 1]).normalize(); a2.subVectors(Jk[j + 1], Jk[j]).normalize(); bend = Math.max(bend, Math.acos(Math.min(1, a1.dot(a2)))); }
        }
        rigA.update();
        armTip.copy(J[0][NBT]);
        // a slap lands: the boards under it give
        if (!still && !woke && fs === 0) for (let B = 0; B < 2; B++) {
          const v = g(B ? 'sb' : 'sa');
          if (slapWas[B] < 0.97 && v >= 0.97 && s.phase === 'present') { kit.touch(J[B ? 1 : 2][NBT - 3], 0.7); kit.touch(J[B ? 3 : 4][NBT - 3], 0.7); }
          slapWas[B] = v;
        }

        // ---- spit
        let n = 0;
        for (let i = 0; i < NSTR; i++, n++) {
          const a = (0.2 + 0.6 * i / (NSTR - 1)) * Math.PI, brk = 0.55 + 0.4 * ((i * 0.37) % 1);
          rot(0.9 * AU * Math.cos(a), -0.05, 0.9 * CU * Math.sin(a), thU, a1);
          rot(0.9 * AL * Math.cos(a), 0.04, 0.9 * CL * Math.sin(a), -thL, a2);
          strand(n, a1, a2, gape < brk ? 0.016 * (1 - 0.7 * gape) * sstep(0.04, 0.14, gape) : 0);
        }
        for (let r = 0; r < NRUN; r++) {
          if (r < 3) rot(0.97 * AL * Math.cos((0.36 + 0.14 * r) * Math.PI), 0, 0.97 * CL * Math.sin((0.36 + 0.14 * r) * Math.PI), -thL, a1); else a1.copy(TG[NTG]);
          for (let i = 0; i < PER; i++, n++) {
            const ph = (tt * 1.3 + i / PER + r * 0.31) % 1, age = ph * 0.62, rr = 0.026 * (1 - 0.55 * ph) * drool * (r < 3 ? 1 : tongue);
            a2.set(a1.x, a1.y - 3.5 * age * age - 0.03, a1.z + 0.03 + 0.2 * age);
            if (rr < 1e-4 || !free(a2, rr * 4)) { spit.setMatrixAt(n, ZERO); continue; }
            spit.setMatrixAt(n, m4.compose(a2, q1.identity(), sc.set(rr, rr * (2.2 + 3 * age), rr)));
          }
        }
        for (let i = 0; i < NSEA; i++, n++) {
          const d = SEA[i], age = t - SPLASH - d.late, rr = d.r * live * (1 - sstep(1.0, 1.4, age));
          if (still || age <= 0 || age > 1.4) { spit.setMatrixAt(n, ZERO); continue; }
          a2.set(HXC + d.x + d.vx * age, -0.4 + d.vy * age - 3.5 * age * age, -D + 0.1 + d.vz * age);
          if (!free(a2, rr * 2)) { spit.setMatrixAt(n, ZERO); continue; }
          a1.set(d.vx, d.vy - 7 * age, d.vz).normalize();
          spit.setMatrixAt(n, m4.compose(a2, q1.setFromUnitVectors(Y, a1), sc.set(rr, rr * 1.9, rr)));
        }
        spit.instanceMatrix.needsUpdate = true;

        // ---- the fog round the opening: dragged out as the head comes in and closing over it as it goes
        if (fogOn) {
          const env = (T, up, down) => sstep(T, T + up, t) * (1 - sstep(T + up, T + up + down, t));
          uWreath.value = still ? 0 : live * (0.6 * env(2.2, 0.3, 1.2) + 1.1 * env(6.15, 0.35, 1.5));
          let any = false;
          for (let i = 0; i < NW; i++) {
            const w = WISP[i], ph = (t - (w.leave ? 6.2 : 2.3) - w.late) / w.life;
            if (still || ph <= 0 || ph >= 1) { wisps.setMatrixAt(i, ZERO); continue; }
            const e = 1 - (1 - ph) * (1 - ph), a = Math.pow(Math.sin(Math.PI * ph), 1.3) * 0.55 * live;
            // in: thrown out and up ahead of the snout; out: drawn in towards the middle of the opening and down over the lip
            if (!w.leave) a1.set(HXC + w.x + w.vx * e, w.y + w.vy * e, w.z + 0.28 * e);
            else a1.set(HXC + w.x * (1 - 0.45 * e) + 0.25 * w.vx * e, w.y * (1 - 0.3 * e) - 0.22 * e, w.z + 0.1 * e);
            const sz = w.s * (0.75 + 0.6 * e);
            wisps.setMatrixAt(i, m4.compose(a1, q1.identity(), sc.set(sz * 1.7, sz, 1)));
            wisps.setColorAt(i, wc.setRGB(a, w.seed, 0));
            any = any || a > 0.004;
          }
          wisps.visible = any;
          wisps.instanceMatrix.needsUpdate = true;
          if (wisps.instanceColor) wisps.instanceColor.needsUpdate = true;
        }

        // ---- sound and contact
        const sounding = !still && !woke && fs < 0.5 && (s.settle || 0) < 1;
        if (sounding && prevT >= 0) script.cues(prevT, t, say);
        if (s.phase === 'present' && !woke && fs === 0 && kit.interior && t > 2.5 && t < 2.7) kit.interior.touch?.(jawTip, 0.8, 0.5);
        if (!still && !woke) prevT = t;
        probe = { t: +t.toFixed(3), adv: +h.toFixed(3), s: +gape.toFixed(3), bendAt: 0, head: [+jawTip.x.toFixed(3), +jawTip.y.toFixed(3), +jawTip.z.toFixed(3)], sig: 2.1, stretch: 1, bend: +(bend * 180 / Math.PI).toFixed(1), tail: +J[0][NBT].z.toFixed(2), dir: 0 };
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
