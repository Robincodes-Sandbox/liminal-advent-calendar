/* Day 20, the brood (Decision D204). docs/entities/day20.md has the list and the script.
 *
 * The egg and its hatching are kept (day20-shell.js): a speckled egg, blunt end up, drawn out of its door,
 * knocked from inside, six chips of the girdle popped out one after another, the cap struck off. What comes
 * out is a naked hatchling that never fitted in the shell. Its head, too heavy for its neck, flops out over
 * the rim and its weight pulls the cup over; then it keeps coming, in creeps and slips: neck and more neck,
 * a chest with two stub wings stuck to its flanks, a pot belly twice as wide as the shell, then the hips and
 * two big folded legs whose feet keep hold of the rim, until the whole animal hangs head down from a shell
 * the size of a fist, swinging. Its eyeballs are dark bulges under
 * sealed lids. Once it throws its head up at the viewer and gapes (D207), and there is an eye in the back
 * of its throat (D205); it cannot hold the head up, and it falls. Then it is drawn back into the cup.
 * Static: the cup lying on its side in the room, the head lolled out of its mouth on the floor.
 *
 * Everything is a pure function of time. The spine is one curve paid out of the cup's mouth by arc length:
 * its direction turns from the cup's axis to straight down, swings as a pendulum after each slip (the swing
 * arriving later down the neck), and curls up in a J towards the viewer for the beg. A wing is laid out
 * flat (humerus, forearm, three fingers in a fixed order of angle) in its own half plane and bent as one
 * sheet, so it cannot pass through itself; the J curls square to that plane.
 *
 * The shell is one skinned rig, the flesh another (spine rod, head, jaw, leg, arm and finger rods, palms,
 * thumb claws, the yolk strand); each wing's skin is a surface written every frame. The throat eye is eye.js's. Six draws. No light. */

import { float, vec3, vec2, mix, smoothstep, attribute, positionGeometry, mx_noise_float, uv, sin } from 'three/tsl';
import { makeEyes } from './eye.js';
import { makeShell } from './day20-shell.js';
import { makeRig } from '../entities/rig.js';
import { makeSurface } from '../entities/surface.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const R = 0.2, H = 0.56;                            // the egg (day20-shell.js): largest radius, height
const S0 = 0.9, SHELL = 1.4;                        // the shell's size in the room, and the most it grows to out front
const C0 = 0.8;                                     // the animal's size in the room
const MOUTH = 0.165;                                // what passes the cup's mouth, egg units
const BASE_Y = -0.2;                                // where the tail is rooted in the cup
const TILT_PRE = 0.25, TILT_ST = 1.36;              // how the whole egg leans before it hatches; how the cup lies afterwards
const RB = 1.35, TOP = 1.0;                         // the ball the stage keeps in view, and how far above its centre the egg hangs
const T_CAP = 2.35, T_END = 9.56;
const T_CHIP = [1.55, 1.78, 1.95, 2.07, 2.16, 2.23];
const KNOCKS = [[0.06, 0.16], [0.83, -0.12], [1.29, 0.14], [1.55, -0.1], [1.78, 0.11], [1.95, -0.1], [2.07, 0.1], [2.16, -0.1], [2.23, 0.11]];   // time, how far it is rocked
const SLIPS = [[3.25, 0.6], [4.1, 0.75], [4.9, 1]]; // when a length of it slips out at once, and how hard the shell is pulled
// what sets the head swinging: time, how far, which way round
const SWINGS = [[2.5, 0.3, 0.3], [3.3, 0.3, 2.0], [4.17, 0.3, 3.6], [4.98, 0.4, 0.9], [7.4, 0.5, 2.6]];
// the spine, tail to skull, in the animal's own units: its length, how much of it ever leaves the cup, where
// the shoulders and hips are along it, how far past the rim it takes to fill out
const LEN = 2.0, PAYMAX = 1.9, USH = 0.44, UHIP = 0.24, TAPER = 0.3, NSP = 18, NBODY = 22;
const UB = 0.25, HEAD = 1.22;                       // where the belly hangs off the spine; the head's size against the body's
const TIP = 2.2;                                    // how far over its weight pulls the cup, radians
const JL = 0.85, PSI = 2.45;                        // the beg: how much neck curls up, and how far round
const NL = 0.95, SBEND = 1.0;                       // the S the limp neck hangs in: over how much of it, and how far it leans (radians)
// a wing, flat: bone lengths, and each angle in its plane folded and open (degrees; 0 is straight out from
// the flank, 90 is towards the head)
const LH = 0.17, LF = 0.23, FL = [0.44, 0.38, 0.3], NF = 3;
const FR0 = 0.017, FR1 = 0.006, PALM = 0.038, WRIST = 0.08;   // a finger's radius at its root and tip; how far apart the three are rooted across the palm, away from the forearm; the wrist they share
const HUM = [70, 24], FOR = [-58, 10];
// (folded, the fingers lie side by side from the palm, the outer one hooked most; open, they fan)
const FIN = [[62, -40], [75, 6], [88, 52]], CURL = [[-32, -8], [-25, -12], [-18, -18]];
const AMAX = 0.9, NT = 12;                          // the bend table: how far out it runs, and its steps
const WINGS = [
  { name: 'wing left', sx: -1, ch: 'wl', per: 1.31, ph: 0.1 },
  { name: 'wing right', sx: 1, ch: 'wr', per: 1.9, ph: 0.55 },
];
const MC = 12, MR = 8;                              // a wing's skin: columns (four a panel) and rows
// what every channel is in the static form
const ST = { fly: 0, grow: 0, swell: 0, pay: 0.25, lie: 1, lift: 0, gape: 0, wl: 0, wr: 0 };

export default {
  name: 'The hatchling',
  presentFor: T_END,
  // a replay picks up with the cap off and the head just out
  replayFrom: 2.6,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, blend, shade } = kit;
    const M = kit.motion, sm = M.ease.smooth;
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    const Qn = () => new THREE.Quaternion();
    const Y = V(0, 1, 0), DOWN = V(0, -1, 0);
    const wave = (t, per, ph) => Math.sin(TAU * (t / per + ph));
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;
    const D205 = chosen('D205');      // the eye in its throat
    const D206 = chosen('D206');      // swells to 2.2 times its room size
    const D207 = chosen('D207');      // it begs at the viewer
    const SBIG = D206 ? 2.2 : 1.4;
    const stage = makeStage(kit, { maxFrac: 0.66 });
    const MAT = makeMaterials(kit);
    const { shellSkin, srig, bCup, bCap, CAP_C, chips, lowY, RIM_Y } = makeShell(kit, root, MAT);

    /* ---- materials ---- */
    const col = (hex) => vec3(...new THREE.Color(hex).toArray());
    // naked skin: sallow, blotched with bruise, veined. `under` marks the rest. Below zero it darkens: bruised
    // skin towards the ends of it (hands, feet, round the bill), and at -1 the dark of an eyeball under its lid.
    // 0.036 a feather tract, a dark band stippled with pins; 0.16 pale skin stretched over bone; 0.2 the belly,
    // pale with the gut showing through; 0.218 the liver and 0.237 the yolk under it; 0.3 bone close under the
    // skin; 0.4 horn; 0.6 the flanges; 0.8 the mouth's lining; 1 the dark of the throat; 1.2 yolk itself
    const bruise = blend(PALETTE.slate, PALETTE.purple, 0.4), skinHex = blend(blend(blend(PALETTE.bone, PALETTE.amber, 0.5), PALETTE.slate, 0.3), bruise, 0.45);
    const bellyHex = blend(PALETTE.bone, PALETTE.amber, 0.22), gutHex = blend(PALETTE.ink, PALETTE.purple, 0.35);
    const hornHex = blend(PALETTE.ink, PALETTE.slate, 0.55), flangeHex = blend(PALETTE.bone, PALETTE.amber, 0.42);
    const liningHex = shade(blend(blend(PALETTE.amber, PALETTE.redDark, 0.6), PALETTE.ink, 0.3), 0.6), liverHex = shade(blend(PALETTE.redDark, PALETTE.slate, 0.5), 0.5), darkHex = blend(bruise, PALETTE.ink, 0.5), yolkHex = shade(blend(PALETTE.amber, PALETTE.bone, 0.2), 0.3), throatHex = shade(PALETTE.ink, 0.35), ballHex = blend(PALETTE.ink, PALETTE.blue, 0.22);
    const flesh = MAT.make('wet', skinHex, { side: 'double', rough: 0.4,
      paint: (base) => {
        const und = attribute('under', 'float'), p = positionGeometry;
        const mott = mx_noise_float(p.mul(11)).mul(0.5).add(0.5);
        const vein = float(1).sub(smoothstep(0.0, 0.035, mx_noise_float(p.mul(vec3(13, 6, 13)).add(3)).abs()));
        let c = mix(base.mul(mix(float(1.06), float(0.86), smoothstep(0.3, 0.7, mott))), col(bruise), smoothstep(0.5, 0.85, mott).mul(0.42).add(vein.mul(0.22)).clamp(0, 0.6));
        // (the belly: thin pale skin, veined, with the dark of the gut showing through it)
        const belly = smoothstep(0.06, 0.18, und);
        c = mix(c, col(bellyHex).mul(mix(float(0.9), float(1.04), mott)), belly.mul(0.85));
        c = mix(c, col(gutHex), smoothstep(0.185, 0.2, und).mul(float(1).sub(smoothstep(0.22, 0.27, und))).mul(smoothstep(0.42, 0.75, mx_noise_float(p.mul(vec3(5, 4, 5)).add(11)).mul(0.5).add(0.5)).mul(0.55).add(vein.mul(0.35))));
        // (the organs under the belly's skin, flat and dark through it: the liver, and what is left of the yolk
        // with a dark edge round it; fine vessels run over both)
        const liver = smoothstep(0.204, 0.214, und).mul(float(1).sub(smoothstep(0.222, 0.23, und)));
        const yolk = smoothstep(0.226, 0.234, und).mul(float(1).sub(smoothstep(0.241, 0.25, und)));
        c = mix(c, col(liverHex).mul(mix(float(0.8), float(1.1), mott)), liver.mul(0.8));
        c = mix(c, col(blend(yolkHex, PALETTE.ink, 0.45)).mul(mix(float(0.8), float(1.05), mott)), yolk.mul(0.85));
        const vessel = float(1).sub(smoothstep(0.0, 0.05, mx_noise_float(p.mul(vec3(21, 12, 21)).add(17)).abs()));
        c = mix(c, col(gutHex), liver.max(yolk).mul(vessel).mul(0.7));
        // (the feather tracts: bands of darker skin down the back and the flanks, stippled with the pins under it)
        const tract = smoothstep(0.012, 0.03, und).mul(float(1).sub(smoothstep(0.045, 0.06, und)));
        c = mix(c, col(darkHex), tract.mul(0.5));
        c = mix(c, col(hornHex).mul(0.55), tract.mul(smoothstep(0.05, 0.4, mx_noise_float(p.mul(vec3(70, 110, 70))))).mul(0.85));
        c = mix(c, col(PALETTE.bone), smoothstep(0.24, 0.3, und).mul(0.8));
        c = mix(c, col(hornHex), smoothstep(0.34, 0.4, und));
        c = mix(c, col(flangeHex), smoothstep(0.5, 0.58, und));
        c = mix(c, col(liningHex), smoothstep(0.7, 0.78, und));
        c = mix(c, col(throatHex), smoothstep(0.86, 0.98, und).mul(float(1).sub(smoothstep(1.05, 1.15, und))));
        c = mix(c, col(yolkHex).mul(mix(float(0.75), float(1.2), mott)), smoothstep(1.05, 1.15, und));
        const neg = und.negate().clamp(0, 1);
        return mix(c, mix(col(darkHex), col(ballHex), smoothstep(0.62, 0.95, neg)), neg.mul(0.92));
      } });
    // the wings' skin: thin, much darker than the body, darker again along the fingers, veined, a little paler at its free edge.
    // uv: x across the three panels (the first finger to the flank), y from the wrist out
    const webHex = blend(blend(PALETTE.slate, PALETTE.purple, 0.35), PALETTE.ink, 0.42);
    const web = MAT.make('petal', webHex, { side: 'double', rough: 0.5,
      paint: (base) => {
        const U = uv().x.mul(3), ul = U.fract(), v = uv().y;
        const nearBone = float(1).sub(smoothstep(0.0, 0.2, ul.min(float(1).sub(ul))));
        const vein = float(1).sub(smoothstep(0.0, 0.05, mx_noise_float(vec2(U.mul(2.6), v.mul(7))).abs()));
        let c = base.mul(mix(float(0.84), float(1.1), mx_noise_float(vec2(U.mul(1.3), v.mul(3)).add(5)).mul(0.5).add(0.5)));
        c = mix(c, col(darkHex), nearBone.mul(0.4));
        c = mix(c, col(gutHex), vein.mul(0.5));
        return mix(c, col(skinHex), smoothstep(0.92, 0.99, v).mul(0.35));
      } });

    /* ---- the flesh: spine, head, jaw, wings ---- */
    const rig = makeRig(kit);
    // radius along the spine: tail, hips, a ribbed chest, and a neck that goes on. The pot belly is its own
    // bag, hung off the front of the hips
    const RK = [[0, 0.03], [0.05, 0.07], [0.14, 0.12], [0.25, 0.135], [0.34, 0.128], [0.42, 0.105], [0.48, 0.074], [0.56, 0.058], [0.7, 0.046], [0.86, 0.035], [0.95, 0.029], [1, 0.034]];
    const bodyR = (u) => {
      for (let i = 0; i < RK.length - 1; i++) if (u <= RK[i + 1][0]) return lerp(RK[i][1], RK[i + 1][1], sm((u - RK[i][0]) / (RK[i + 1][0] - RK[i][0])));
      return 0.05;
    };
    // (the neck is a plain tapering tube of skin: thin under the skull, widening to the crop. What shows on it is
    // put on it below: the crop, the folds of loose skin down the throat, the bones along the back of each bend)
    const KNOB = [0.5, 1.2, 0.35, 0.9, 1.35, 0.3, 1.0, 0.6, 1.3, 0.45, 1.1, 0.8];
    const beadR = (u) => bodyR(u) * (1 + 0.1 * Math.exp(-(((u - 0.56) / 0.04) ** 2)));
    const wide = (u) => 1 + 0.22 * sm(clamp01((u - 0.06) / 0.1)) * (1 - sm(clamp01((u - 0.4) / 0.1)));   // hips and chest wider than deep
    const bodyX = V(1, 0, 0);          // the animal's left-to-right, which the spine's bones are turned to: its belly is x cross the spine
    const bodyRod = rig.rod(NBODY, { radius: beadR, rings: 4, cap: 'round', toward: (T, u, out) => out.copy(bodyX),
      // (pale over the belly; a feather tract down the whole of the back, and one down each flank of the trunk)
      under: (u, d) => {
        const trunk = sm(clamp01((u - 0.05) / 0.1)) * (1 - sm(clamp01((u - 0.43) / 0.08)));
        const tract = d.z < -0.5 ? sm(clamp01((u - 0.04) / 0.08)) : (Math.abs(d.x) > 0.8 && d.z <= 0.2 ? trunk : 0);
        return Math.max(0.2 * clamp01((d.z - 0.2) * 2) * trunk, 0.036 * tract);
      } });
    // (a solid on one of the rod's bones: its y is in lengths of the whole spine, so it is squashed by 1 / LEN
    // to keep its shape)
    const onBone = (u, g, o) => {
      const k = Math.min(NBODY - 1, Math.floor(u * NBODY));
      g.scale(1, 1 / LEN, 1); g.translate(0, u - k / NBODY, 0);
      rig.solid(bodyRod.bones[k], g, o);
    };
    // knobs of the backbone under the skin
    for (let k = Math.ceil(0.12 * NBODY); k < 0.5 * NBODY; k++) {
      const u = (k + 0.5) / NBODY, r = bodyR(u), g = new THREE.SphereGeometry(0.026, 8, 6);
      g.scale(1, 1.25, 0.8); g.translate(0, 0, -0.95 * r);
      onBone(u, g, { under: () => 0.27 });
    }
    // the neck's bones show only along the back of its two bends: where it leaves the shoulders, and the first
    // turn of the S it hangs in. Two to a bone, no two the same size
    for (let i = 0; i < 9; i++) {
      const u = 0.505 + 0.0235 * i + 0.004 * (KNOB[i] - 0.8), r = bodyR(u), kn = KNOB[(i * 5 + 2) % KNOB.length];
      const edge = sm(clamp01(i / 2)) * sm(clamp01((8 - i) / 2));
      const g = new THREE.SphereGeometry(0.0125 * (0.7 + 0.45 * kn) * (0.6 + 0.4 * edge), 7, 5);
      g.scale(0.85, 1.5, 1); g.translate(0.004 * (kn - 0.8), 0, -(0.9 + 0.12 * kn * edge) * r);
      onBone(u, g, { under: () => 0.27 });
    }
    // the crop, a soft lump low on the front of the neck, to one side as a crop sits
    {
      const g = new THREE.SphereGeometry(1, 12, 9);
      g.scale(0.05, 0.075, 0.046); g.translate(0.014, 0, 0.52 * bodyR(0.565));
      onBone(0.565, g);
    }
    // loose skin down the throat: slack folds on the inside of the first bend, and a sag under the second
    for (const [u, len, deep, thick, x] of [[0.615, 0.05, 0.024, 0.014, -0.006], [0.655, 0.04, 0.017, 0.011, 0.007], [0.7, 0.044, 0.014, 0.012, -0.004],
      [0.835, 0.05, 0.02, 0.013, 0.004], [0.885, 0.058, 0.03, 0.015, -0.003], [0.935, 0.04, 0.02, 0.012, 0.004]]) {
      const g = new THREE.SphereGeometry(1, 10, 7);
      g.scale(thick, len, deep); g.translate(x, 0, bodyR(u) * 0.78);
      onBone(u, g);
    }
    // the ribs, each a ridge under the skin from the back round to the breastbone, slanted to the tail; and
    // the keel of the breastbone between them
    for (let i = 0; i < 6; i++) {
      const u = 0.285 + 0.027 * i, r = bodyR(u) * (1 - 0.02 * i);
      for (const sx of [-1, 1]) {
        const g = new THREE.TorusGeometry(r * 0.955, 0.012, 5, 12, 1.95);
        g.rotateZ(sx > 0 ? -0.7 : Math.PI - 1.25); g.rotateX(Math.PI / 2);
        onBone(u, g, { under: () => 0.1 });
      }
    }
    {
      const g = new THREE.SphereGeometry(1, 10, 8);
      g.scale(0.016, 0.085, 0.02); g.translate(0, 0, 0.128 * 0.99);
      onBone(0.36, g, { under: () => 0.27 });
    }
    // the two shoulders the wings leave from
    for (const sx of [-1, 1]) {
      const g = new THREE.SphereGeometry(0.044, 10, 8);
      g.translate(sx * 0.8 * bodyR(USH), 0, 0);
      onBone(USH, g);
    }
    // the pot belly: a bag of gut in thin skin, with the navel's scar on it
    const bBelly = rig.bone('belly', null, [0, 0, 0]);
    {
      // (one taut pear, heavy at the end that hangs lowest, which is towards the head. Nothing stands proud of
      // it: the liver, in two lobes at the head end, and what is left of the yolk by the navel are flat dark
      // shapes under the skin, painted)
      const g = new THREE.SphereGeometry(1, 48, 34), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i), k = 1 + 0.26 * y - 0.1 * y * y;
        P.setXYZ(i, 0.175 * k * P.getX(i), 0.255 * y, 0.17 * k * P.getZ(i) * (P.getZ(i) < 0 ? 0.6 : 1));
      }
      g.computeVertexNormals();
      const und = (p, n) => {
        const front = sm(clamp01((n.z - 0.02) / 0.3));
        const patch = (cx, cy, rx, ry, tilt) => {
          const c = Math.cos(tilt), s = Math.sin(tilt), dx = p.x - cx, dy = p.y - cy;
          return front * (1 - sm(clamp01((Math.hypot((c * dx + s * dy) / rx, (c * dy - s * dx) / ry) - 0.78) / 0.24)));
        };
        const liver = Math.max(patch(-0.058, 0.118, 0.082, 0.105, 0.35), patch(0.07, 0.14, 0.06, 0.08, -0.3));
        const yolk = patch(0.03, -0.055, 0.072, 0.064, 0.5);
        return lerp(lerp(0.2 * clamp01(0.8 + 1.3 * n.z), 0.218, liver), 0.237, yolk);
      };
      rig.solid(bBelly, g, { under: und });
      // (the navel: a puckered slit)
      const nv = new THREE.SphereGeometry(1, 8, 6);
      nv.scale(0.008, 0.035, 0.01); nv.translate(0.012, -0.16, 0.128);
      rig.solid(bBelly, nv, { under: () => -0.6 });
    }
    // its feet: three toes of each hooked over the rim of the cup, which is all that holds it (egg units)
    const RIM_R = 0.192;
    const PHI0 = Math.atan2(-0.84, -0.55), PHI_S = PHI0 - 0.06;   // round the rim: the side the belly leaves by; where the yolk strand is rooted
    const FOOT_OFF = [-1.0, 0.9], ANK_R = 0.151, ANK_Y = RIM_Y - 0.027;   // where round the rim each foot holds; its ankle, just inside the mouth
    const feet = FOOT_OFF.map((off, fi) => {
      const b = rig.bone(`foot${fi}`, null, [0, 0, 0]);
      const phi0 = PHI0 + off;
      for (let k = -1; k <= 1; k++) {
        const phi = phi0 + 0.25 * k, rr = 0.037 + (k === 0 ? 0.007 : 0) + 0.002 * fi, tube = 0.0135;
        const g = new THREE.TorusGeometry(rr, tube, 6, 14, 3.7);
        g.rotateZ(-0.45);
        // (a claw on the end of it, down the outside of the shell)
        const c = new THREE.ConeGeometry(tube * 0.95, 0.056, 6);
        c.rotateZ(Math.PI); c.translate(0, -0.028, 0); c.rotateZ(-0.45 + 0.25); c.translate(rr * Math.cos(-0.45), rr * Math.sin(-0.45), 0);
        for (const [q, und] of [[g, -0.5], [c, 0.4]]) {
          q.translate(RIM_R - 0.034 + rr, RIM_Y - rr * 0.55, 0); q.rotateY(-phi);
          rig.solid(b, q, { under: () => und });
        }
      }
      // (the pad the three toes and the leg meet in)
      const pad = new THREE.SphereGeometry(0.024, 9, 7);
      pad.translate(ANK_R, ANK_Y, 0); pad.rotateY(-phi0);
      rig.solid(b, pad, { under: () => -0.5 });
      return b;
    });
    // its legs: large, as a hatchling's are. A fat thigh off each hip, a shank, and a long bare tarsus down to
    // the foot on the rim; the knees stand out to either side of the rump and the hocks are swollen
    const LT = 0.16, LS = 0.21, LA = 0.15, UHP = 0.22;   // thigh, shank and tarsus (animal units); where along the spine the hips are
    const bumpAt = (u, c, w) => Math.exp(-(((u - c) / w) ** 2));
    const legR = (u) => (u < 1 / 3 ? lerp(0.066, 0.042, u * 3) : u < 2 / 3 ? lerp(0.04, 0.021, sm((u - 1 / 3) * 3)) : 0.0165)
      + 0.006 * bumpAt(u, 1 / 3, 0.035) + 0.013 * bumpAt(u, 2 / 3, 0.04);
    const LEG_R = [0.066, 0.048, 0.034, 0.0165];
    const legs = FOOT_OFF.map((off, i) => ({ i, off, g: 0, ext: 0, pts: [V(), V(), V(), V()],
      rod: rig.rod(3, { radius: legR, rings: 4, side: 8, jointed: true, cap: 'round', under: (u) => -0.6 * sm(clamp01((u - 0.3) / 0.4)) }) }));
    const hipP = V(), hipX = V(), hipZ = V(), lv1 = V(), lv2 = V(), lv3 = V(), lv4 = V(), lv5 = V();
    const bodyPts = Array.from({ length: NSP + 1 }, () => V());
    const bodyP = new Float32Array(NSP + 1);   // how far each is out of the cup, along the body

    /** a surface turned about z from a profile [z, r], squashed in y by sy(z) and bent down by hook(z) */
    function latheZ(profile, seg, sy, hook) {
      const P = [], I = [];
      for (let i = 0; i < profile.length; i++) for (let k = 0; k < seg; k++) {
        const [z, r] = profile[i], a = (k / seg) * TAU;
        P.push(r * Math.cos(a), r * Math.sin(a) * sy(z) + hook(z), z);
      }
      for (let i = 0; i < profile.length - 1; i++) for (let k = 0; k < seg; k++) {
        const a = i * seg + k, b = i * seg + ((k + 1) % seg), c = a + seg, d = b + seg;
        I.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    }
    // the head: a small cranium between two great eyeballs, and a short, wide, soft bill, flattened and a
    // little hooked at its tip
    const bHead = rig.bone('head', null, [0, 0, 0]);
    const billSy = (z) => lerp(1, 0.4, sm(clamp01((z - 0.05) / 0.08)));
    const billHook = (z) => 0.02 * sm(clamp01((z - 0.06) / 0.06)) - (z > 0.17 ? 2.2 * (z - 0.17) ** 2 : 0);
    rig.solid(bHead, latheZ([[-0.15, 0], [-0.142, 0.05], [-0.115, 0.098], [-0.065, 0.13], [-0.005, 0.14], [0.045, 0.132], [0.085, 0.118], [0.12, 0.102], [0.16, 0.084], [0.2, 0.064], [0.235, 0.044], [0.262, 0.024], [0.28, 0]], 24, billSy, billHook),
      { under: (p, n) => (p.z > 0.07
        ? (n.y < -0.25 ? 0.8 + 0.2 * clamp01((0.13 - p.z) / 0.05) : 0.4 * clamp01((p.z - 0.07) / 0.035))
        : (n.y < -0.5 && p.z > -0.03 ? 1 : (p.z < -0.04 ? (n.y > -0.1 ? 0.16 : 0) : -0.55 * sm(clamp01((p.z + 0.04) / 0.07))))) });
    {
      // the egg tooth, white on top of the bill near its tip; the flanges, swollen along the corners of the
      // mouth; the eyeballs, dark under their sealed lids, and the seam of each lid
      const g = new THREE.ConeGeometry(0.013, 0.032, 5);
      g.translate(0, billHook(0.232) + 0.046 * 0.4 + 0.012, 0.232);
      rig.solid(bHead, g, { under: () => 0.3 });
      for (const sx of [-1, 1]) {
        const f = new THREE.SphereGeometry(1, 12, 9);
        f.scale(0.026, 0.024, 0.07); f.rotateY(-sx * 0.42); f.translate(sx * 0.097, -0.012, 0.118);
        rig.solid(bHead, f, { under: () => 0.6 });
        const e = new THREE.SphereGeometry(0.097, 18, 14);
        e.scale(0.8, 1, 1.06); e.translate(sx * 0.098, 0.03, 0.012);
        rig.solid(bHead, e, { under: (p) => -sm(clamp01((Math.abs(p.x) - 0.112) / 0.03)) });
        const l = new THREE.SphereGeometry(1, 8, 6);
        l.scale(0.009, 0.008, 0.078); l.rotateX(-0.2); l.translate(sx * 0.1735, 0.022, 0.012);
        rig.solid(bHead, l, { under: () => 0.12 });
      }
    }
    const JAW = V(0, -0.052, 0.05);
    const bJaw = rig.bone('jaw', null, [0, 0, 0]);
    rig.solid(bJaw, latheZ([[-0.02, 0], [0, 0.06], [0.04, 0.09], [0.1, 0.082], [0.16, 0.056], [0.2, 0.028], [0.218, 0]], 16, () => 0.42, () => 0),
      { under: (p, n) => (n.y > 0.15 ? 0.8 + 0.2 * clamp01((0.1 - p.z) / 0.06) : 0.4 * clamp01((p.z - 0.05) / 0.07)) });
    for (const sx of [-1, 1]) {
      const f = new THREE.SphereGeometry(1, 10, 8);
      f.scale(0.02, 0.018, 0.06); f.rotateY(-sx * 0.36); f.translate(sx * 0.078, 0.014, 0.075);
      rig.solid(bJaw, f, { under: () => 0.6 });
    }

    const wings = WINGS.map((w, wi) => {
      const arm = rig.rod(2, { radius: (u) => lerp(0.03, 0.018, u), rings: 2, side: 7, jointed: true, cap: 'round', under: (u) => -(0.2 + 0.35 * u) });
      const fingers = FL.map((len, i) => ({ len, i, rod: rig.rod(NF, { radius: (u) => lerp(FR0, FR1, u) * (1 + 0.22 * Math.exp(-(((u - 1 / NF) / 0.05) ** 2)) + 0.2 * Math.exp(-(((u - 2 / NF) / 0.05) ** 2))), rings: 3, side: 5, under: () => -0.55 }), pts: Array.from({ length: NF + 1 }, () => V()) }));
      const bThumb = rig.bone(`thumb${wi}`, null, [0, 0, 0]);
      const cg = new THREE.ConeGeometry(0.012, 0.07, 6); cg.translate(0, 0.035, 0);
      rig.solid(bThumb, cg, { under: () => 0.4 });
      // (the wrist, a knob; and the palm the hand's bones leave from side by side: a flat pad, its long way
      // across the hand, on its own bone)
      const kg = new THREE.SphereGeometry(0.03, 8, 6);
      kg.scale(1, 1, 0.7);
      rig.solid(bThumb, kg, { under: () => -0.5 });
      const bPalm = rig.bone(`palm${wi}`, null, [0, 0, 0]);
      const pg = new THREE.SphereGeometry(1, 12, 8);
      pg.scale(0.064, 0.04, 0.021);
      rig.solid(bPalm, pg, { under: () => -0.5 });
      return { ...w, wi, arm, armPts: [V(), V(), V()], fingers, bThumb, bPalm, flank: Array.from({ length: 5 }, () => V()),
        O: V(), ex: V(), tx: new Float32Array(NT + 1), tz: new Float32Array(NT + 1), sc: 0, f: 0, skin: makeSurface(kit, web, { cols: MC, rows: MR }) };
    });
    // what it still drags from the shell: a strap of the shell's wet membrane stuck down its rump, off to one
    // side, and a strand of yolk from inside the cup to its navel
    const NM = 5, MSIDE = [0.6, -0.8];              // the strap: its points, and where round the rump it lies (across, towards the belly)
    const membrane = rig.rod(NM - 1, { radius: (u) => 0.0065 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.95 * u)) ** 0.5, rings: 3, side: 6, under: () => -0.5,
      toward: (T, u, out) => out.copy(memX) });
    const memPts = Array.from({ length: NM }, () => V()), memX = V(1, 0, 0);
    const strand = rig.rod(3, { radius: (u) => 0.015 * (1 + 0.7 * Math.exp(-(((u - 0.64) / 0.09) ** 2)) - 0.4 * Math.sin(Math.PI * u)), rings: 3, side: 5, under: () => 1.2 });
    const strPts = Array.from({ length: 4 }, () => V());
    const skin = rig.build(flesh);
    root.add(skin);
    for (const w of wings) root.add(w.skin.mesh);

    // the one open eye, in its throat: small, set deep between the jaws and looking out along the open mouth.
    // Mostly iris, what white there is stained by the lining; the throat's own tissue lids it, half shut and
    // askew
    const eyes = makeEyes(kit, 1, { pupil: 'round', seed: 20, iris: 0.76,
      palette: { skin: liningHex, sclera: blend(PALETTE.bone, liningHex, 0.62), wet: blend(liningHex, PALETTE.ink, 0.3) } });
    root.add(eyes.group);
    const THROAT = V(0, -0.076, 0.064), EYE_R = 0.052, EYE_LID = 0.74;
    const throatQ = (() => { const d = V(0, -0.45, 0.89).normalize(), ex = V(1, 0, 0), ey = V().crossVectors(d, ex); return Qn().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, d)).multiply(Qn().setFromAxisAngle(V(0, 0, 1), 0.5)); })();

    /* ---- the script ---- */
    const beg = D207 ? [
      { at: 5.8, dur: 0.5, how: 'creep', set: { lift: 0.3 } },
      { at: 6.3, dur: 0.12, how: 'strike', set: { lift: 1, gape: 1 }, cue: ['snap', { strength: 0.9, bulk: 0.8 }], cueAt: 0.06 },
      { at: 6.33, dur: 0.12, how: 'lunge', set: { wl: 1 } },
      { at: 6.38, dur: 0.2, how: 'lunge', set: { wr: 0.5 } },
      { at: 6.45, dur: 0.63, how: 'creep', set: { lift: 0.8 }, cue: ['creak', { strength: 0.45, bulk: 0.5 }], cueAt: 0.2 },
      { at: 7.08, dur: 0.06, how: 'snap', set: { gape: 0 }, cue: ['tick', { strength: 0.55, bulk: 0.4 }], cueAt: 0.04 },
      { at: 7.14, dur: 0.3, how: 'strike', set: { lift: 0 }, cue: ['wet', { strength: 0.6, bulk: 0.7 }], cueAt: 0.24 },
      { at: 7.16, dur: 0.4, how: 'smooth', set: { wl: 0.2 } },
      { at: 7.2, dur: 0.45, how: 'smooth', set: { wr: 0.06 } },
    ] : [];
    const script = makeBeats({
      init: { fly: 0, grow: 0, swell: 0, pay: 0, lie: 0, lift: 0, gape: 0, wl: 0, wr: 0 },
      beats: [
        { at: KNOCKS[0][0], cue: ['thud', { strength: 0.5, bulk: 0.5 }] },
        // drawn out of the door and up
        { at: 0.1, dur: 1.45, how: 'smooth', set: { fly: 1 }, cue: ['creak', { strength: 0.5, bulk: 0.7 }], cueAt: 0.1 },
        { at: 0.7, cue: ['scrape', { strength: 0.4, bulk: 0.6 }] },
        { at: 0.8, dur: 1.0, how: 'smooth', set: { grow: 1 } },
        { at: KNOCKS[1][0], cue: ['thud', { strength: 0.6, bulk: 0.6 }] },
        { at: KNOCKS[2][0], cue: ['thud', { strength: 0.7, bulk: 0.7 }] },
        // the girdle goes, chip by chip
        ...T_CHIP.map((at, i) => ({ at, cue: [i ? 'tick' : 'crumble', { strength: 0.4 + 0.06 * i, bulk: 0.3, minor: i > 0 }] })),
        // the cap is struck off; the head squeezes out and flops over the rim
        { at: T_CAP - 0.03, dur: 0.2, how: 'strike', set: { pay: 0.1 }, cue: ['snap', { strength: 0.9, bulk: 0.7 }], cueAt: 0.03 },
        { at: 2.5, cue: ['wet', { strength: 0.5, bulk: 0.5 }] },
        // it keeps coming: creeps, and three slips
        { at: 2.55, dur: 0.65, how: 'creep', set: { pay: 0.24 } },
        { at: 2.6, dur: 2.4, how: 'smooth', set: { swell: 1 } },
        { at: SLIPS[0][0], dur: 0.12, how: 'lunge', set: { pay: 0.36 }, cue: ['wet', { strength: 0.55, bulk: 0.5 }], cueAt: 0.03 },
        { at: 3.37, dur: 0.73, how: 'creep', set: { pay: 0.55 }, cue: ['creak', { strength: 0.4, bulk: 0.5, minor: true }], cueAt: 0.3 },
        { at: 3.7, dur: 0.09, how: 'snap', set: { wl: 0.22 }, cue: ['tick', { strength: 0.45, bulk: 0.3 }], cueAt: 0.03 },
        { at: SLIPS[1][0], dur: 0.14, how: 'lunge', set: { pay: 0.68 }, cue: ['snap', { strength: 0.6, bulk: 0.6 }], cueAt: 0.03 },
        { at: 4.24, dur: 0.66, how: 'creep', set: { pay: 0.86 }, cue: ['creak', { strength: 0.5, bulk: 0.7, minor: true }], cueAt: 0.3 },
        { at: 4.6, dur: 0.5, how: 'smooth', set: { wr: 0.1 } },
        { at: SLIPS[2][0], dur: 0.16, how: 'lunge', set: { pay: 1 }, cue: ['thud', { strength: 0.75, bulk: 0.9 }], cueAt: 0.05 },
        // a small blind gape
        { at: 5.2, dur: 0.35, how: 'smooth', set: { gape: 0.3 }, cue: ['wet', { strength: 0.4, bulk: 0.4, minor: true }], cueAt: 0.1 },
        { at: 5.58, dur: 0.2, how: 'smooth', set: { gape: 0.04 } },
        ...beg,
        // drawn back into the cup, and home
        { at: 7.62, dur: 0.28, how: 'smooth', set: { wl: 0 } },
        { at: 7.7, dur: 0.3, how: 'smooth', set: { wr: 0 } },
        { at: 7.7, dur: 1.0, how: 'creep', set: { pay: ST.pay }, cue: ['wet', { strength: 0.45, bulk: 0.6 }], cueAt: 0.08 },
        { at: 7.7, dur: 1.0, how: 'smooth', set: { swell: 0 } },
        { at: 8.35, dur: 0.95, how: 'smooth', set: { fly: 0 }, cue: ['scrape', { strength: 0.4, bulk: 0.6 }], cueAt: 0.5 },
        { at: 8.35, dur: 0.7, how: 'smooth', set: { grow: 0 } },
        { at: 8.45, cue: ['creak', { strength: 0.4, bulk: 0.6, minor: true }] },
        // (the shell knocks the folded boards on its way in)
        { at: 9.08, cue: ['tick', { strength: 0.5, bulk: 0.5 }] },
        { at: 8.85, dur: 0.45, how: 'smooth', set: { lie: 1 } },
        { at: 9.32, cue: ['thud', { strength: 0.45, bulk: 0.6 }] },
      ],
    });

    /* ---- state ---- */
    const IN = V(-0.2, 0, -0.78), OUT = V(0, 0, 2), HOUT = V(0, 0, 2), toCam = V();
    const LW = V(0.55, 0, 0.84).normalize(), AW = V().crossVectors(Y, LW).normalize();   // the way the cup tips, and the axis it tips about
    const F = V(0, 0, 1), SIDE = V(1, 0, 0);          // towards the viewer, level and a little off the line; and across that
    const qa = Qn(), qb = Qn(), qHead = Qn(), qWake = Qn(), qS = Qn(), qi = Qn();
    const B = { P: V(), q: Qn(), S: S0, hang: 0 }, B2 = { P: V(), q: Qn(), S: S0, hang: 0 };
    let SF = 1.4, K = 1, rep = false, prevT = -1, now = 0, C = C0, hs = C0, born = 1, pe = 0, cupGap = 9, selfGap = 9, sBelly = C0;
    const v1 = V(), v2 = V(), v3 = V(), nAx = V(), rimC = V(), cur = V(), dir = V(), headC = V(), neck = V(), capP = V();
    const shP = V(), ut = V(), fz = V(), bill = V(), hint = V(), hx = V(), hy = V(), sv = V();
    const mB = new THREE.Matrix4();
    const g0 = (ch, ct) => lerp(script.get(ch, ct), ST[ch], K);
    /** how hard something tugs, d seconds after it starts: up at once, then let go */
    const tug = (d) => (d > 0 ? (1 - Math.exp(-25 * d)) * Math.exp(-2.2 * d) : 0);

    /** where the shell is and how it is turned: a pure function of time (and K) */
    function place(ct, press, o) {
      const fly = g0('fly', ct), pay = g0('pay', ct), live = 1 - K;
      // the knocks rock it; each slip jerks it
      let rock = 0, jolt = 0;
      for (const [at, a] of KNOCKS) { const d = ct - at; if (d > 0) rock += a * Math.exp(-3.2 * d) * Math.sin(19 * d) * live; }
      const jEnv = 0.2 * sm(clamp01((ct - KNOCKS[2][0]) / 0.3)) * (1 - sm(clamp01((ct - 2.6) / 0.8))) * live;
      jolt = jEnv * Math.sin(5.2 * (ct - KNOCKS[2][0])); const jolt2 = jEnv * Math.cos(5.2 * (ct - KNOCKS[2][0]));
      for (const [at, a] of SLIPS) { const d = ct - at; if (d > 0) rock += 0.12 * a * Math.exp(-2.6 * d) * Math.sin(11 * d) * live; }
      const air = sm(clamp01(fly / 0.3));
      // (it is tipped by what hangs out of it: over by the time the belly comes)
      const tipped = 0.12 + (TIP - 0.12) * sm(clamp01((pay - 0.01) / 0.15));
      const tilt = lerp(lerp(TILT_PRE, TILT_ST, g0('lie', ct)), tipped, air) + rock + 0.04 * live * air * wave(ct, 3.1, 0.2);
      IN.y = floorY - lowY(tilt) * S0 + 0.006;
      stage.route(fly, IN, HOUT, o.P);
      const hang = sm(clamp01((o.P.z - 0.3) / 0.8));
      o.hang = hang;
      o.S = lerp(S0, S0 + (SHELL - S0) * clamp01((SF - 1) / 1.2), g0('grow', ct) * hang);
      // over the sill (its own line out is close enough to the folded boards to brush them)
      o.P.y += 0.12 * sm(clamp01(fly / 0.12)) * (1 - hang);
      // its weight: the shell sinks as more hangs from it, drops with each slip, and is tugged by the beg
      let drop = 0.1 * sm(clamp01(pay)) + 0.03 * wave(ct, 4.1, 0.4) * live;
      for (const [at, a] of SLIPS) drop += 0.09 * a * tug(ct - at) * live;
      drop -= 0.07 * tug(ct - 6.36) * live * (D207 ? 1 : 0);
      o.P.y -= drop * SF * hang;
      o.P.x += 0.04 * SF * hang * live * wave(ct, 5.3, 0.1); o.P.z += 0.03 * SF * hang * live * wave(ct, 6.1, 0.2);
      // (what is inside it kicks: from the third knock the whole shell swings, slowly, as a weight does, until the head is out)
      o.P.addScaledVector(LW, 0.55 * jolt * SF * hang).addScaledVector(AW, 0.3 * jolt2 * SF * hang);
      if (o.P.z < 0.6 && fly > 0) kit.keepOut(o.P, 0.275 * o.S, press);
      o.q.setFromAxisAngle(AW, tilt).multiply(qa.setFromAxisAngle(LW, 0.5 * rock + 0.03 * hang * live * wave(ct, 4.7, 0.3)));
      return o;
    }
    /** a point of the egg's frame (in the shell's units) in the door's */
    const toDoor = (o, x, y, z, out) => out.set(x, y, z).multiplyScalar(o.S).applyQuaternion(o.q).add(o.P);

    /* ---- sound: at most 7 cues in any second, 5 for the minor ones ---- */
    const heard = [];
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: B.P });
    }

    const follow = kit.follow({ hold: 0.4, cut: 0.8, rate: 1.1 });
    let riseFrom = 0;
    let woke = null, lastWoke = null;
    const CP = [[0, -0.2, 0], [0.17, -0.05, 0], [-0.17, -0.05, 0]];
    const bodyFrame = () => [B.q.x, B.q.y, B.q.z, B.q.w];
    /** how far down the cup the part of the spine still `-p` short of the rim is folded (a fraction of the cup's
     * depth: it is all packed in the wide half), and the girth it is squeezed to there, inside the shell */
    const packed = (p) => Math.min(0.55, (-0.6 * p) / LEN);
    const squeezed = (u, p) => { const f = packed(Math.min(0, p)) / 0.95; return Math.min(C, (MOUTH * B.S * Math.sqrt(1 - f * f)) / (bodyR(u) * wide(u))); };
    const girthOf = (u, p) => born * lerp(squeezed(u, p), C, sm(clamp01(p / TAPER)));
    const girthAt = (u) => girthOf(u, bodyP[Math.min(NSP, Math.round(u * NSP))]);
    const rodPts = (pts, r0, r1, sc) => pts.map((p, c) => [p.x, p.y, p.z, sc * lerp(r0, r1, c / (pts.length - 1))]);
    const armPts = (w) => rodPts(w.armPts, 0.03, 0.018, w.sc);
    const spinePts = (from, to = NSP) => bodyPts.slice(from, to + 1).map((p, c) => [p.x, p.y, p.z, bodyR((from + c) / NSP) * girthAt((from + c) / NSP)]);
    const NECK0 = Math.round(0.52 * NSP);
    // the collar: the wrist, where the three fingers leave the arm together
    const collarOf = (w) => { const p = w.armPts[2]; return [p.x, p.y, p.z, Math.max(0.01, WRIST * w.sc)]; };
    root.userData.parts = [
      { name: 'shell', objects: [shellSkin], probe: () => CP.map((p) => { toDoor(B, p[0], p[1], p[2], v1); return [v1.x, v1.y, v1.z, 0.02 * B.S]; }) },
      { name: 'body', group: 'thing', objects: [skin], probe: () => spinePts(2, NECK0 - 1).filter((_, i) => i % 2 === 0) },
      { name: 'belly', group: 'thing', objects: [skin], probe: () => [[bBelly.position.x, bBelly.position.y, bBelly.position.z, 0.2 * sBelly]] },
      { name: 'neck', group: 'neck', objects: [skin], probe: () => spinePts(NECK0) },
      { name: 'head', group: 'thing', objects: [skin, eyes.group], probe: () => [[headC.x, headC.y, headC.z, 0.16 * hs]] },
      { name: 'legs', group: 'thing', objects: [skin], probe: () => legs.flatMap((lg) => [1, 2].map((c) => { const q = lg.pts[c]; return [q.x, q.y, q.z, LEG_R[c] * C * (lg.g > 0.5 ? 1 : 0)]; })) },
      ...wings.map((w) => ({ name: w.name, group: w.name, objects: [skin, w.skin.mesh], frame: bodyFrame,
        probe: () => { const s = w.sc > 0.1 * C ? 1 : 0; return [...armPts(w), ...[1, 2, 3].map((c) => { const p = w.fingers[1].pts[c]; return [p.x, p.y, p.z, 0.008 * w.sc]; })].map((p) => (p[3] *= s, p)); } })),
    ];
    root.userData.chains = () => [
      // (the neck from below the shoulders, with the head as a ball at its end)
      { name: 'neck', pts: spinePts(NECK0), head: [headC.x, headC.y, headC.z, 0.16 * hs] },
      ...legs.filter((lg) => lg.g > 0.5).map((lg) => ({ name: `leg ${lg.i}`, pts: lg.pts.map((q, c) => [q.x, q.y, q.z, LEG_R[c] * C]) })),
      // (a wing is a speck inside the chest until its shoulder is out of the shell)
      ...wings.filter((w) => w.sc > 0.1 * C).flatMap((w) => [
        { name: `${w.name} arm`, collar: collarOf(w), pts: armPts(w) },
        ...w.fingers.map((fg) => ({ name: `${w.name} finger ${fg.i + 2}`, collar: collarOf(w), pts: rodPts(fg.pts, FR0, FR1, w.sc) })),
      ]),
    ];
    let probe = {};
    root.userData.probe = () => probe;

    const hide = (b) => { b.position.copy(B.P); b.scale.setScalar(1e-4); };
    /** a loose piece under gravity and drag, `d` seconds after it let go: offset in door units */
    const fall = (d, vx, vy, vz, out) => {
      const k = 1.2, e = (1 - Math.exp(-k * d)) / k, vt = 5.8;
      return out.set(vx * e, vy * e - vt * (d - e), vz * e);
    };
    /** a point of a wing's flat plan (a out from the shoulder, b towards the head) on the bent sheet, in the door's frame */
    const onWing = (w, a, b, out) => {
      let x = a, z = 0;
      if (a > 0) { const q = Math.min(NT - 1e-4, (a / AMAX) * NT), i = Math.floor(q), f = q - i; x = lerp(w.tx[i], w.tx[i + 1], f); z = lerp(w.tz[i], w.tz[i + 1], f); }
      return out.copy(w.O).addScaledVector(w.ex, x * w.sc).addScaledVector(fz, z * w.sc).addScaledVector(ut, b * w.sc);
    };
    const railA = V(), railB = V(), palmX = V(), palmY = V(), palmZ = V(), palmM = new THREE.Matrix4();
    /** a point `s` (0..1) along one of a wing's four rails: the three fingers from the wrist, then the flank from the shoulder to the hip */
    const rail = (w, r, s, out) => {
      const pts = r < 3 ? w.fingers[r].pts : w.flank, n = pts.length - 1, q = Math.min(n - 1e-4, Math.max(0, s) * n), i = Math.floor(q);
      return out.copy(pts[i]).lerp(pts[i + 1], q - i);
    };
    /** how far a ball is from the wall of the cup, from outside it or from inside (door units; rough, for the probe) */
    const offCup = (p, r) => {
      v3.copy(p).sub(B.P).applyQuaternion(qi.copy(B.q).invert()).divideScalar(B.S);
      if (v3.y > RIM_Y) return 9;
      const ph = Math.acos(Math.max(-1, Math.min(1, -v3.y / (H / 2)))), rr = v3.y < -H / 2 ? 0 : R * Math.sin(ph) * (1 - 0.14 * Math.cos(ph));
      return Math.abs(Math.hypot(v3.x, v3.z, Math.min(0, v3.y + H / 2)) - rr) * B.S - r;
    };

    const self = {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        K = staticPose ? 1 : Math.max(sm(clamp01(s.settle || 0)), fs);
        const live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs, rise: lastWoke.rise } : null);
        const wl = Wk ? sm(clamp01(Wk.wake / 0.35)) * Wk.rise : 0;
        const t = staticPose ? 0 : s.t, wt = s.t || 0;
        const sounding = !staticPose && !woke && fs < 0.5 && (s.settle || 0) < 1;
        const presenting = s.phase === 'present' && !woke && fs === 0;
        if (!staticPose) { if (fs > 0) rep = true; else if (t < 1) rep = false; }
        now = t;
        if (t < prevT) prevT = -1;
        stage.view();

        // ---- where it may hang and how large (D206)
        stage.toward(stage.cam.pos.length() - (RB * SBIG + 0.3), OUT);
        stage.safe(OUT, RB * SBIG, OUT);
        SF = Math.max(1.0, Math.min(SBIG, stage.maxScale(OUT, RB)) * stage.fitView(OUT, RB));
        HOUT.set(OUT.x, OUT.y + TOP * SF, OUT.z);

        // ---- the shell
        const ct = t;
        place(ct, presenting ? 0.7 : 0, B);
        const g = (ch) => g0(ch, ct);
        const S = B.S, hang = B.hang;
        bCup.position.copy(B.P); bCup.quaternion.copy(B.q); bCup.scale.setScalar(S);
        toCam.subVectors(stage.cam.pos, B.P);
        F.set(toCam.x, 0, toCam.z).normalize().applyAxisAngle(Y, -0.42);
        SIDE.crossVectors(Y, F);

        // ---- the loose shell: on the egg until its time, then falling from where it let go; gone from the static
        // form and a replay
        const loose = !staticPose && !rep && K < 1;
        for (let i = 0; i < 6; i++) {
          const c = chips[i], d = ct - T_CHIP[i];
          if (!loose || d > 2.2) { hide(c.b); continue; }
          const o = d > 0 ? place(T_CHIP[i], 0, B2) : B;
          toDoor(o, c.c.x, c.c.y, c.c.z, c.b.position); c.b.quaternion.copy(o.q); c.b.scale.setScalar(o.S);
          if (d > 0) {
            v1.copy(c.out).applyQuaternion(o.q);
            c.b.position.add(fall(d, v1.x * 1.5 * c.kick, c.up, v1.z * 1.5 * c.kick + 0.5, v2));
            c.b.quaternion.premultiply(qa.setFromAxisAngle(c.axis, c.spin * d));
          }
        }
        {
          const d = ct - T_CAP;
          if (!loose || d > 2.2) hide(bCap);
          else {
            const o = d > 0 ? place(T_CAP, 0, B2) : B;
            toDoor(o, CAP_C.x, CAP_C.y, CAP_C.z, bCap.position); bCap.quaternion.copy(o.q); bCap.scale.setScalar(o.S);
            if (d > 0) {
              bCap.position.add(fall(d, -2.4, 3.2, 2.4, v2));
              bCap.quaternion.premultiply(qa.setFromAxisAngle(v1.set(0.5, 0, 0.85).normalize(), 6.5 * d));
            }
          }
          capP.copy(bCap.position);
        }

        // ---- the animal's size, and how much of it is out
        born = loose ? Math.max(1e-3, sm(clamp01((ct - (T_CAP - 0.03)) / 0.15))) : 1;
        C = lerp(C0, SF, g('swell') * hang);
        const life = Math.max(live, wl), lt = Wk ? wt : ct;
        const pay = Math.min(g('pay'), ST.pay + (1 - ST.pay) * hang);
        pe = PAYMAX * pay - 0.25 * (1 - born) + 0.02 * life * hang * pay * wave(lt, 2.3, 0.15);
        const lift = g('lift') * hang;
        const liftT = lift * (1 + 0.035 * live * wave(ct, 0.23, 0) * clamp01(lift * 2 - 1));
        nAx.copy(Y).applyQuaternion(B.q);
        rimC.copy(nAx).multiplyScalar(RIM_Y * S).add(B.P);
        const DEPTH = (RIM_Y - BASE_Y) * S;
        // (it turns slowly as it hangs, as a thing on a string does)
        const turn = 0.5 + hang * life * (0.45 * wave(lt, 7.9, 0.1) + 0.12 * wave(lt, 3.3, 0.4));
        v1.copy(F).applyAxisAngle(Y, turn);
        bodyX.set(-v1.z, 0, v1.x);
        // (the S the neck hangs in is the animal's own: out to its right and back, then across and forward)
        sv.copy(bodyX).multiplyScalar(0.82).addScaledVector(v1, -0.57);
        const sKeep = hang * (1 - 0.8 * sm(clamp01(lift)));

        // ---- the spine: paid out of the mouth of the cup along one curve. Its direction turns from the cup's
        // axis (over the rim while the cup is still upright) to straight down; it swings; the last of it curls up
        // towards the viewer when it begs, and lifts off the floor when it is woken
        const bend = Math.min(0.45, 0.6 * pe + 0.05);
        const over = clamp01(nAx.y + 0.3), curl = 1 - hang;
        const dirAt = (a, out) => {
          const w = sm(clamp01(a / bend)), ws = sm(clamp01(a / 0.6)) * live * hang;
          out.copy(nAx).multiplyScalar(1 - w).addScaledVector(DOWN, w).addScaledVector(LW, 3.6 * w * (1 - w) * over);
          sway(ct, a);
          out.addScaledVector(LW, ws * swx).addScaledVector(AW, ws * swz);
          const e = pe - a;
          if (e < NL && sKeep > 0) { const x = Math.max(0, e) / NL; out.addScaledVector(sv, SBEND * Math.sin(Math.PI * x) * Math.cos(TAU * x) * w * sKeep); }
          // (lying in the room, what is out of the shell lies along the floor in a curl)
          if (curl > 0) { v3.copy(nAx); v3.y = 0; v3.normalize().applyAxisAngle(Y, 1.0 * a); v3.y = -0.4 * w; out.lerp(v3, curl); }
          if (wl > 0) out.addScaledVector(Y, 0.75 * wl * w).addScaledVector(SIDE, 0.5 * wl * w * Wk.yaw);
          out.normalize();
          if (liftT > 0 && e < JL) {
            const psi = liftT * PSI * sm(clamp01(1 - e / JL));
            v3.copy(F).addScaledVector(out, -F.dot(out)).normalize();
            out.multiplyScalar(Math.cos(psi)).addScaledVector(v3, Math.sin(psi));
          }
          return out;
        };
        let swx = 0, swz = 0;
        /** how far the hanging length is swung at `a` along it: a slow drift, and a pendulum after each slip that reaches the far end later */
        function sway(tt, a) {
          swx = 0.07 * wave(tt - 0.3 * a, 3.7, 0.1); swz = 0.05 * wave(tt - 0.3 * a, 4.9, 0.6);
          for (let i = 0; i < SWINGS.length; i++) { const d = tt - SWINGS[i][0] - 0.2 * a; if (d > 0) { const e = SWINGS[i][1] * Math.exp(-1.3 * d) * Math.sin(4.2 * d); swx += e * Math.cos(SWINGS[i][2]); swz += e * Math.sin(SWINGS[i][2]); } }
        }
        let done = 0; cur.copy(rimC);
        for (let k = 0; k <= NSP; k++) {
          const p = pe - (1 - k / NSP) * LEN;
          bodyP[k] = p;
          if (p <= 0) { bodyPts[k].copy(rimC).addScaledVector(nAx, -packed(p) * DEPTH); continue; }
          while (done < p - 1e-6) {
            const h = Math.min(0.04, p - done);
            cur.addScaledVector(dirAt(done + h / 2, dir), h * C);
            done += h;
          }
          bodyPts[k].copy(cur);
        }
        dirAt(Math.max(0, pe), dir);
        // (in the room, and over the sill, it lies on the floor)
        const onFloor = (p, r) => {
          const wf = 1 - sm(clamp01((p.z - 0.25) / 0.3)), yMin = floorY + r + 0.004;
          if (wf > 0 && p.y < yMin) p.y = lerp(p.y, yMin, wf);
          const xMax = cavity.w / 2 - r - 0.006;
          if (wf > 0 && Math.abs(p.x) > xMax) p.x = lerp(p.x, Math.sign(p.x) * xMax, wf);
        };
        for (let k = 0; k <= NSP; k++) if (bodyP[k] > 0) onFloor(bodyPts[k], bodyR(k / NSP) * girthAt(k / NSP));
        // (lying, the end of the neck points the way it lies, not down)
        if (curl > 0) { v3.copy(bodyPts[NSP]).sub(bodyPts[NSP - 1]); v3.y = Math.max(v3.y, 0); if (v3.lengthSq() > 1e-8) dir.lerp(v3.normalize(), curl).normalize(); }
        const breath = 1 + 0.04 * life * wave(lt, 2.7, 0);
        bodyRod.set(bodyPts, { girth: (u) => {
          const p = pe - (1 - u) * LEN;
          return girthOf(u, p) * lerp(1, u > 0.08 && u < 0.46 ? breath : 1, sm(clamp01(p / TAPER)));
        }, across: wide });

        // ---- the belly: hung off the front of the hips. Squeezed small in the cup, it drops out and fills; it
        // slumps towards the ground, and swings later than the spine it hangs from
        {
          const fr = bodyRod.frameAt(UB), pB = pe - (1 - UB) * LEN, outK = sm(clamp01((pB - 0.02) / 0.3));
          sBelly = born * lerp(0.42 * Math.min(C, S), C, outK);
          v3.crossVectors(fr.x, fr.t).normalize();
          sway(ct, Math.max(0, pB)); const x0 = swx, z0 = swz; sway(ct - 0.17, Math.max(0, pB));
          const lag = 0.9 * sBelly * live * hang * outK;
          bBelly.position.copy(fr.p).addScaledVector(v3, 0.1 * sBelly).addScaledVector(DOWN, 0.08 * sBelly * outK * hang)
            .addScaledVector(LW, lag * (swx - x0)).addScaledVector(AW, lag * (swz - z0));
          bBelly.quaternion.setFromRotationMatrix(mB.makeBasis(fr.x, fr.t, v3));
          const br = 1 + 0.05 * life * wave(lt, 2.7, 0.08);
          bBelly.scale.set(sBelly * br, sBelly * (1 + 0.1 * outK * hang), sBelly * br);
        }
        // ---- what it drags: the strap of membrane down its rump, and the yolk strand from the cup to its navel
        {
          const pHip = pe - (1 - 0.2) * LEN, gM = born * hang * sm(clamp01((pHip - 0.02) / 0.2));
          for (let i = 0; i < NM; i++) {
            const u = lerp(0.03, 0.225, i / (NM - 1)), fr = bodyRod.frameAt(u), rw = fr.r * wide(u);
            v3.crossVectors(fr.x, fr.t).normalize();
            const off = 1 / Math.hypot(MSIDE[0] / Math.max(1e-5, rw), MSIDE[1] / Math.max(1e-5, fr.r)) + 0.022 * C * gM;
            memPts[i].copy(fr.p).addScaledVector(fr.x, MSIDE[0] * off).addScaledVector(v3, MSIDE[1] * off);
            if (i === 2) memX.copy(fr.x).multiplyScalar(-MSIDE[1]).addScaledVector(v3, MSIDE[0]);
          }
          membrane.set(memPts, { girth: () => Math.max(1e-4, C * gM), across: (u) => 5 + 4 * Math.sin(Math.PI * u) });
          // (the strand: taut, from just inside the mouth on the belly's side to the navel, bowed a little outward)
          const gS = born * hang * sm(clamp01((pe - 1.74) / 0.12));
          toDoor(B, 0.125 * Math.cos(PHI_S), RIM_Y - 0.03, 0.125 * Math.sin(PHI_S), strPts[0]);
          strPts[3].set(0.012, -0.158, 0.127).multiply(bBelly.scale).applyQuaternion(bBelly.quaternion).add(bBelly.position);
          v1.set(0, 0, 1).applyQuaternion(bBelly.quaternion);
          for (let i = 1; i < 3; i++) strPts[i].copy(strPts[0]).lerp(strPts[3], i / 3).addScaledVector(v1, 0.02 * C * (1 + 0.5 * life * wave(lt, 1.7, 0.3 * i))).addScaledVector(nAx, 0.03 * S * (2 - i));
          strand.set(strPts, { girth: () => Math.max(1e-4, C * gS) });
        }
        // ---- its feet: the toes come over the rim as each slip takes its weight
        for (let i = 0; i < 2; i++) {
          const b = feet[i], gF = born * sm(clamp01((pay - (i ? 0.57 : 0.26)) / 0.08));
          let grip = 1;
          for (const [at, a] of SLIPS) grip += 0.07 * a * tug(ct - at - 0.03 * i) * live;
          b.position.copy(B.P); b.quaternion.copy(B.q); b.scale.setScalar(Math.max(1e-4, S * gF * grip));
        }
        // ---- its legs: from each foot on the rim the tarsus stands out of the mouth to the hock; the shank and
        // the thigh fold between there and the hip, the knee out to that side. They show once the hips are out
        {
          const fr = bodyRod.frameAt(UHP), hr0 = fr.r, hw = hr0 * wide(UHP);
          hipP.copy(fr.p); hipX.copy(fr.x); hipZ.crossVectors(fr.x, fr.t).normalize();
          const pHip = pe - (1 - UHP) * LEN, gL = born * hang * sm(clamp01((pHip - 0.06) / 0.14));
          lv1.set(-Math.sin(PHI0), 0, Math.cos(PHI0)).applyQuaternion(B.q);
          const sgn = lv1.dot(hipX) < 0 ? -1 : 1;
          // (the hocks stand wider while the rump and the belly pass between them)
          const splay = 1 - sm(clamp01((pHip - 0.2) / 0.14));
          for (const lg of legs) {
            const side = sgn * (lg.off > 0 ? 1 : -1), phi = PHI0 + lg.off, [Hp, Kn, Hk, A] = lg.pts;
            let kick = 0;
            for (const [at, a] of SLIPS) kick += a * tug(ct - at - 0.03 * lg.i) * live;
            toDoor(B, ANK_R * Math.cos(phi), ANK_Y, ANK_R * Math.sin(phi), A);
            Hp.copy(hipP).addScaledVector(hipX, side * 0.78 * hw).addScaledVector(hipZ, -0.1 * hr0);
            lv1.set(Math.cos(phi), 0, Math.sin(phi)).applyQuaternion(B.q);
            lv2.copy(nAx).addScaledVector(lv1, 0.13).addScaledVector(hipX, side * (0.36 + 0.3 * splay + 0.2 * kick + 0.03 * life * wave(lt, 1.3, 0.4 * lg.i))).normalize();
            Hk.copy(A).addScaledVector(lv2, LA * C);
            lv3.copy(Hp).sub(Hk);
            const d = Math.max(1e-4, lv3.length()), reach = 0.985 * (LT + LS) * C, k = d > reach ? d / reach : 1, a1 = LT * C * k, a2 = LS * C * k;
            lv3.divideScalar(d);
            const x = (a1 * a1 - a2 * a2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a1 * a1 - x * x));
            lv4.copy(hipX).multiplyScalar(side).addScaledVector(hipZ, -0.3);
            lv4.addScaledVector(lv3, -lv4.dot(lv3)).normalize();
            Kn.copy(Hp).addScaledVector(lv3, -Math.min(x, a1)).addScaledVector(lv4, h);
            // (the knee gives way to the belly: as the bag swings near, the knee turns about the hip and the hock away from it)
            for (let pass = 0; pass < 2; pass++) {
              lv5.copy(Kn).sub(bBelly.position).applyQuaternion(qi.copy(bBelly.quaternion).invert()).divide(bBelly.scale);
              const yy = Math.max(-1, Math.min(1, lv5.y / 0.255)), kk = 1 + 0.26 * yy - 0.1 * yy * yy;
              const e = Math.hypot(lv5.x / (0.175 * kk), lv5.y / 0.255, lv5.z / ((lv5.z < 0 ? 0.102 : 0.17) * kk));
              const wB = clamp01((0.09 - ((e - 1) * 0.1 * sBelly - LEG_R[1] * C)) / 0.09);
              if (wB <= 0) break;
              lv5.copy(Kn).sub(bBelly.position); lv5.addScaledVector(lv3, -lv5.dot(lv3)).normalize();
              lv4.addScaledVector(lv5, 1.5 * wB); lv4.addScaledVector(lv3, -lv4.dot(lv3)).normalize();
              Kn.copy(Hp).addScaledVector(lv3, -Math.min(x, a1)).addScaledVector(lv4, h);
            }
            lg.g = gL; lg.ext = d / ((LT + LS) * C);
            lg.rod.set(lg.pts, { girth: () => Math.max(1e-4, C * gL) });
          }
        }
        neck.copy(bodyPts[NSP]);

        // ---- the head: limp, it hangs off the end of the neck, lolled over and rolling; begging, the bill is up
        // and at the viewer; woken, it turns its blind face to the pointer
        hs = HEAD * C * born;
        const beg = sm(clamp01(lift));
        bill.copy(dir).addScaledVector(SIDE, 0.4 * Math.cos(0.8 * lt + 1) * (1 - beg)).addScaledVector(F, 0.3 * Math.sin(0.8 * lt + 1) * (1 - beg) + 0.18);
        hint.copy(F).multiplyScalar(0.45).addScaledVector(SIDE, 0.9 + 0.4 * life * wave(lt, 5.1, 0.3)).addScaledVector(Y, 0.2);
        if (beg > 0) { bill.lerp(v1.copy(F).multiplyScalar(0.82).addScaledVector(Y, 0.5).addScaledVector(SIDE, 0.12 + 0.03 * wave(ct, 0.19, 0)), beg); hint.lerp(Y, beg); }
        if (curl > 0) bill.y = Math.max(bill.y, lerp(bill.y, 0.05, curl));
        bill.normalize();
        hx.crossVectors(hint, bill).normalize(); hy.crossVectors(bill, hx);
        qHead.setFromRotationMatrix(mB.makeBasis(hx, hy, bill));
        if (wl > 0) {
          // (woken, the head is turned from where it lay to the pointer at an even rate, not through a lerp of
          // two directions that whips as they pass)
          v1.copy(F).addScaledVector(SIDE, 0.9 * Wk.yaw).addScaledVector(Y, 0.3 + 0.5 * Wk.pitch).normalize();
          v2.crossVectors(Y, v1).normalize(); v3.crossVectors(v1, v2);
          qHead.slerp(qWake.setFromRotationMatrix(mB.makeBasis(v2, v3, v1)), wl);
          hx.set(1, 0, 0).applyQuaternion(qHead); hy.set(0, 1, 0).applyQuaternion(qHead); bill.set(0, 0, 1).applyQuaternion(qHead);
        }
        // (in the mouth of the shell the head sits on the spine's line; clear of it, it hangs off the end)
        headC.copy(neck).addScaledVector(bill, 0.1 * hs * sm(clamp01(pe / 0.3))).addScaledVector(hy, 0.02 * hs);
        onFloor(headC, (0.19 + 0.035 * clamp01(40 * g('fly'))) * hs);
        if (headC.z < 0.5 && hang < 1 && g('fly') > 0) kit.keepOut(headC, 0.2 * hs, 0);
        bHead.position.copy(headC); bHead.quaternion.copy(qHead); bHead.scale.setScalar(hs);
        const gape = g('gape') + 0.04 * life * Math.max(0, wave(lt, 2.7, 0.3)) + 0.3 * wl;
        bJaw.position.copy(JAW).multiplyScalar(hs).applyQuaternion(qHead).add(headC);
        bJaw.quaternion.copy(qHead).multiply(qa.setFromAxisAngle(v1.set(1, 0, 0), 0.02 + 1.12 * gape));
        bJaw.scale.setScalar(hs);

        // ---- the wings
        // (their frame is the chest's: along the spine at the shoulders, and square to it)
        const sh = bodyRod.frameAt(USH);
        shP.copy(sh.p); ut.copy(sh.t); v2.copy(sh.x);
        const shR = sh.r, pSh = pe - (1 - USH) * LEN;
        fz.crossVectors(v2, ut).normalize();
        const gate = Math.min(hang, sm(clamp01((pSh - 0.05) / 0.2)));
        for (const w of wings) {
          const f = Math.min(g(w.ch), gate);
          w.f = f;
          const left = w.wi === 0;
          w.ex.copy(v2).multiplyScalar(w.sx);
          w.O.copy(shP).addScaledVector(w.ex, 0.8 * shR);
          w.sc = C * Math.max(0.02, gate * lerp(0.75, 1, sm(f)));
          const eh = sm(clamp01(f / 0.6)), ef = sm(clamp01((f - 0.1) / 0.65)), eg = sm(clamp01((f - 0.3) / 0.7));
          // each wing its own work: the left, once it has peeled off the flank, dangles and paddles; the right is
          // stuck, and gropes with its elbow
          const loose1 = sm(clamp01(f / 0.2)) * live;
          const dangle = left ? loose1 * (0.16 * wave(ct, w.per, w.ph) + 0.06 * wave(ct, w.per * 0.37, 0.3)) : 0;
          const grope = left ? 0 : (1 - eg) * sm(clamp01(f / 0.08)) * live * (0.5 + 0.5 * wave(ct, 0.83, 0.2));
          const shiver = beg * live * 0.07 * wave(ct, 0.13 + 0.02 * w.wi, w.ph);
          const ah = lerp(HUM[0], HUM[1], eh) * DEG - dangle - 0.3 * grope + shiver;
          const af = lerp(FOR[0], FOR[1], ef) * DEG - 0.7 * dangle + 0.6 * grope;
          // the bend of the sheet at each distance out: cupped a little, thrown forward to beg, the paddle arriving
          // late towards the tip
          w.tx[0] = 0; w.tz[0] = 0;
          for (let i = 0; i < NT; i++) {
            const a = ((i + 0.5) / NT) * AMAX, dl = ct - 0.4 * a;
            let b = 0.12 * eg + 0.5 * g0('lift', ct - 0.04 - 0.03 * w.wi) * hang * f
              + loose1 * (left ? 0.22 * wave(dl, w.per, w.ph + 0.25) : 0.3 * wave(dl, w.per, w.ph)) + shiver * (0.5 + 2 * a)
              + (Wk ? 0 : 0);
            b = Math.max(-1.2, Math.min(1.2, b * sm(clamp01(a / 0.08))));
            w.tx[i + 1] = w.tx[i] + Math.cos(b) * (AMAX / NT); w.tz[i + 1] = w.tz[i] + Math.sin(b) * (AMAX / NT);
          }
          const ex = LH * Math.cos(ah), ey = LH * Math.sin(ah), wx = ex + LF * Math.cos(af), wy = ey + LF * Math.sin(af);
          w.armPts[0].copy(w.O); onWing(w, ex, ey, w.armPts[1]); onWing(w, wx, wy, w.armPts[2]);
          w.arm.set(w.armPts, { girth: () => w.sc });
          // the fingers: fanned in a fixed order, each hooked more than the one before it
          const curlW = left ? 0.3 * loose1 * (0.5 + 0.5 * wave(ct, w.per * 0.8, w.ph + 0.3)) : 0.4 * grope;
          const across = lerp(FIN[1][0], FIN[1][1], eg) * DEG - 0.6 * dangle + 0.25 * grope - Math.PI / 2;
          for (const fg of w.fingers) {
            const i = fg.i, a0 = lerp(FIN[i][0], FIN[i][1], eg) * DEG - 0.6 * dangle + 0.25 * grope;
            const cu = lerp(CURL[i][0], CURL[i][1], eg) * DEG - curlW * (0.7 + 0.06 * i);
            let px = wx + (2 - i) * PALM * Math.cos(across), py = wy + (2 - i) * PALM * Math.sin(across);
            onWing(w, px, py, fg.pts[0]);
            for (let k = 0; k < NF; k++) {
              const a = a0 + cu * Math.pow((k + 0.5) / NF, 1.4);
              px += (fg.len / NF) * Math.cos(a); py += (fg.len / NF) * Math.sin(a);
              onWing(w, px, py, fg.pts[k + 1]);
            }
            fg.rod.set(fg.pts, { girth: () => w.sc });
          }
          // the palm: under the three roots, its long way from the first finger's to the last's
          {
            const f0 = w.fingers[0].pts, f1 = w.fingers[1].pts, f2 = w.fingers[2].pts;
            palmX.subVectors(f0[0], f2[0]).normalize();
            palmY.subVectors(f1[1], f1[0]); palmY.addScaledVector(palmX, -palmY.dot(palmX)).normalize();
            palmZ.crossVectors(palmX, palmY);
            w.bPalm.position.copy(f1[0]).addScaledVector(palmY, 0.012 * w.sc);
            w.bPalm.quaternion.setFromRotationMatrix(palmM.makeBasis(palmX, palmY, palmZ));
            w.bPalm.scale.setScalar(w.sc);
          }
          // the thumb: a claw at the wrist, towards the tail
          onWing(w, wx + 0.05 * Math.cos(af - 1.1), wy + 0.05 * Math.sin(af - 1.1), v1);
          w.bThumb.position.copy(w.armPts[2]);
          w.bThumb.quaternion.setFromUnitVectors(Y, v1.sub(w.armPts[2]).normalize());
          w.bThumb.scale.setScalar(w.sc);
          // the flank, from the shoulder to the hip
          for (let q = 0; q < 5; q++) {
            const fr = bodyRod.frameAt(lerp(USH, UHIP, q / 4));
            w.flank[q].copy(fr.p).addScaledVector(w.ex, 0.85 * fr.r * (w.sc / Math.max(1e-6, C)) / Math.max(0.02, lerp(0.75, 1, sm(f))));
          }
          w.flank[0].copy(w.O);
        }
        rig.update();
        srig.update();

        // ---- the wings' skin: three panels, finger to finger and the last finger to the flank; scalloped along
        // the free edge, bellied off the bones, wrinkled while it is slack
        for (const w of wings) {
          const slack = 1 - sm(w.f), sc = w.sc;
          w.skin.write((i, j, u, v, out) => {
            const pn = Math.min(2, Math.floor(u * 3)), ul = u * 3 - pn, sn = Math.sin(Math.PI * ul);
            const ve = v * (1 - (pn < 2 ? 0.3 : 0.2) * sn);
            rail(w, pn, ve, railA); rail(w, pn + 1, ve, railB);
            const belly = -0.03 * sn * Math.sin(Math.PI * Math.min(1, 1.3 * v)) * (0.4 + 0.6 * (1 - slack)) * (1 + 0.4 * live * wave(ct - 0.6 * v, w.per * 0.7, w.ph + 0.2 * pn))
              + 0.012 * slack * Math.sin(ul * Math.PI * 5 + v * 5) * sn;
            out.copy(railA).lerp(railB, ul).addScaledVector(fz, belly * sc);
          });
          w.skin.done(w.sx < 0);
        }

        // ---- the eye in its throat: seen only while the jaw is open; on the viewer, or the pointer
        {
          const e = eyes.at(0), r = D205 ? EYE_R * hs * sm(clamp01((gape - 0.12) / 0.25)) : 0;
          if (r < 1e-4) e.hide();
          else {
            v1.copy(THROAT).multiplyScalar(hs).applyQuaternion(qHead).add(headC);
            qS.copy(qHead).multiply(qa.setFromAxisAngle(v2.set(1, 0, 0), 0.5 * gape)).multiply(throatQ);
            e.place(v1, qS, r); e.setLids(EYE_LID); e.setPupil(0.3 + 0.35 * beg);
            if (Wk) v2.set(Wk.yaw * 2, Wk.pitch * 2, 1.5).add(headC); else v2.copy(stage.cam.pos);
            v2.sub(v1).applyQuaternion(qb.copy(qS).invert());
            const aim = Math.max(live, wl);
            const yaw = Math.max(-0.6, Math.min(0.6, Math.atan2(v2.x, v2.z))), pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(v2.y, Math.hypot(v2.x, v2.z))));
            e.setGaze(yaw * aim + 0.012 * aim * M.fixate(lt, 20), pitch * aim + 0.01 * aim * M.fixate(lt, 31));
          }
        }

        // ---- contact with the room and sound
        if (presenting && kit.interior) {
          for (const [at] of KNOCKS) if (ct >= at && ct < at + 0.08 && B.P.z < 0) kit.interior.touch(B.P, 0.8, 0.25 * S);
          const fly = g('fly');
          if (fly > 0 && fly < 1 && B.P.z < -0.05) kit.interior.touch(B.P, 0.5, 0.25 * S);
          if (ct >= 9.3 && ct < 9.4) kit.interior.touch(B.P, 0.8, 0.25 * S);
        }
        if (sounding && prevT >= 0) script.cues(prevT, ct, say);
        if (!staticPose && !woke) prevT = t;
        cupGap = 9;
        // (part against part, where tools/chains.mjs does not reach: the head and the neck against the trunk and
        // the belly, and the wings' hands against the neck and the head. Balls; what is still in the shell is left out)
        selfGap = 9; let legGap = 9, legCup = 9;
        {
          const hr = 0.19 * hs, br = 0.23 * sBelly, bellyOut = pe - (1 - UB) * LEN > 0.3, N0 = NECK0 + 2;
          const ball = (a, ra, b, rb) => { selfGap = Math.min(selfGap, a.distanceTo(b) - ra - rb); };
          const rAt = (k) => bodyR(k / NSP) * girthAt(k / NSP) * wide(k / NSP);
          for (let k = 2; k <= NECK0 - 2; k++) {
            if (bodyP[k] <= 0.05) continue;
            ball(headC, hr, bodyPts[k], rAt(k));
            for (let j = N0; j <= NSP; j++) ball(bodyPts[j], rAt(j), bodyPts[k], rAt(k));
          }
          if (bellyOut) {
            ball(headC, hr, bBelly.position, br);
            for (let j = N0; j <= NSP; j++) ball(bodyPts[j], rAt(j), bBelly.position, br);
          }
          // (the legs: knee, shank and hock against the trunk, the belly and the head)
          for (const lg of legs) {
            if (lg.g < 0.5) continue;
            const [, Kn, Hk] = lg.pts;
            lv1.copy(Kn).lerp(Hk, 0.5);
            for (const [q, rq] of [[Kn, LEG_R[1] * C], [lv1, 0.028 * C], [Hk, LEG_R[2] * C]]) {
              const g0 = selfGap; selfGap = 9;
              for (let k = 0; k <= NSP; k++) if (bodyP[k] > 0.05) ball(q, rq, bodyPts[k], rAt(k));
              ball(q, rq, headC, hr);
              if (bellyOut) {
                lv2.copy(q).sub(bBelly.position).applyQuaternion(qi.copy(bBelly.quaternion).invert()).divide(bBelly.scale);
                const yy = Math.max(-1, Math.min(1, lv2.y / 0.255)), kk = 1 + 0.26 * yy - 0.1 * yy * yy;
                const e = Math.hypot(lv2.x / (0.175 * kk), lv2.y / 0.255, lv2.z / ((lv2.z < 0 ? 0.102 : 0.17) * kk));
                selfGap = Math.min(selfGap, (e - 1) * 0.1 * sBelly - rq);
              }
              legGap = Math.min(legGap, selfGap); selfGap = Math.min(g0, selfGap);
              legCup = Math.min(legCup, offCup(q, rq));
            }
            // (the tarsus where it passes the rim, inside the mouth)
            lv1.copy(lg.pts[3]).lerp(Hk, 0.92 * 0.027 * S / (LA * C));
            legCup = Math.min(legCup, offCup(lv1, 0.0165 * C));
          }
          for (const w of wings) {
            if (w.sc <= 0.1 * C) continue;
            for (const fg of w.fingers) for (let c = 1; c <= NF; c++) {
              ball(fg.pts[c], 0.014 * w.sc, headC, hr);
              for (let j = N0; j <= NSP; j++) ball(fg.pts[c], 0.014 * w.sc, bodyPts[j], rAt(j));
            }
          }
        }
        for (let k = 0; k <= NSP; k++) if (bodyP[k] > 0.05) cupGap = Math.min(cupGap, offCup(bodyPts[k], bodyR(k / NSP) * girthAt(k / NSP)));
        cupGap = Math.min(cupGap, offCup(headC, 0.16 * hs));
        if (pe - (1 - UB) * LEN > 0.3) cupGap = Math.min(cupGap, offCup(bBelly.position, 0.2 * sBelly));
        let lowS = 9; for (let k = 0; k <= NSP; k++) if (bodyP[k] > 0) lowS = Math.min(lowS, bodyPts[k].y - bodyR(k / NSP) * girthAt(k / NSP) - floorY);
        probe = { low: [lowS, headC.y - 0.185 * hs - floorY, bBelly.position.y - 0.2 * sBelly - floorY, bill.y, B.P.y - floorY], ct, SF, S, C, hs, K, pay, pe, lift, hang, cupGap, selfGap, legGap, legCup, p: [B.P.x, B.P.y, B.P.z], out: [OUT.x, OUT.y, OUT.z], head: [headC.x, headC.y, headC.z],
          wings: wings.map((w) => w.f), cap: [capP.x, capP.y, capP.z], cav: [cavity.w, cavity.h, cavity.d] };
      },
      look(s) {
        const a = follow.update(Math.max(-1, Math.min(1, s.pointer.x)), Math.max(-0.8, Math.min(0.8, s.pointer.y)), s);
        // (the head comes up over 0.7 s however fast the wake level rises; woken again on its way down it carries on
        // from where it was)
        if ((s.t || 0) <= (s.dt || 0) + 1e-6) riseFrom = lastWoke && s.wake > 0.05 ? lastWoke.rise : 0;
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch, rise: Math.max(riseFrom, sm(clamp01((s.t || 0) / 0.7))) };
        try { self.update({ phase: 'static', settle: 1, t: s.t, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
    self.update({ phase: 'static', settle: 1, t: 0, dt: 0 });
    return self;
  },
};
