/* Day 10, Decision D30: the galleon. Robin, 2026-12-06: "10 at the bottom all you should see is choppy
 * ocean, should be a broken looking haunted galleon that moves forward, sticking prow and front of hull out of
 * window. light screaming and drowning sounds".
 *
 * The room is the choppy sea (interiors.js, sea with `choppy`) and the cavity holds the near water: one
 * Gerstner surface, short steep seas, its front edge folded down to the sill. On it a wreck: a lofted hull,
 * its planking stove in (the holes show the ribs and a sickly glow inside), three masts snapped to stumps, a
 * broken bowsprit and a yard hanging off the main stump with two torn sails. The rigging that is left hangs
 * off the stumps and the bowsprit, some stays still made fast at both ends, some parted and trailing.
 *
 * Static: lying across the cavity, low in the swell and listing, still. The performance (one beat script):
 * it rights itself with a crack, swings its bow round to the window and rides forward over the seas, drops
 * into a trough, then drives its prow and the fore part of the hull out through the opening, bow up and
 * shedding water, slams down on the sill and stops dead; it heaves there, a timber parts, it pitches again,
 * and eases back a little. Woken, it lifts and noses towards the pointer, its rigging stirring.
 *
 * Techniques, with sources:
 * - The swell: Gerstner waves (entities/surface.js; Tessendorf, "Simulating Ocean Water", 2001, sec. 3.2;
 *   Finch, GPU Gems ch. 1, eq. 9 for Q).
 * - The ship riding it: heave, pitch and roll as low-frequency sinusoids under the script's beats, the
 *   standard seakeeping decomposition into the six rigid-body motions (Lewis, ed., "Principles of Naval
 *   Architecture", vol. III, SNAME 1989, ch. 8), at periods long against the short sea, so the hull rides
 *   the swell and the chop runs past it.
 * - The rigging and sails: XPBD distance chains (entities/xpbd.js; Macklin, Muller and Chentanez 2016), roots
 *   driven by the hull, gravity on, kept out of the calendar (kit.keepOut).
 * - The lines and rags' own motion: each strand gets four gusts (a sin^2 envelope, its own direction and time)
 *   and a kick on the struck beats (the crack, the slam, the thud, the roll's snap, the bow dropping), added to
 *   the solver's velocities once per fixed step, so the performance replays exactly; the sails flutter along
 *   their chord. Follow-through and overlapping action as Lasseter describes them ("Principles of Traditional
 *   Animation Applied to 3D Computer Animation", SIGGRAPH 1987): the parts that hang keep moving after the
 *   ship stops, each at its own time.
 * - The hull's planking: lofted stations (half-breadth, keel and sheer curves, a raked stem), the way a ship's
 *   lines plan is drawn from a table of offsets (Gillmer and Johnson, "Introduction to Naval Architecture",
 *   1982, ch. 2).
 * - Water shed off the bow: ballistic drops born on the forefoot as it rises, each a pure function of its
 *   birth time, so the drops replay exactly.
 * - The glow: emissive only, faded by kit.uniforms.grey (kit.mat); no light is added at run time.
 */
import { makeBeats } from '../entities/beats.js';
import { chosen } from '../entities/decisions.js';
import { makeXPBD } from '../entities/xpbd.js';
import { makeStrands } from '../entities/strands.js';
import { makeSprings, followLeader } from '../entities/spring.js';
import { makeSpiritPaths, makeClearance, SPIRITS, HEAD, DECK } from './day10-spirits.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSurface, gerstner } from '../entities/surface.js';
import { float, color, attribute, vec3, vec4, luminance, smoothstep, fract, hash, fwidth, mx_noise_float, uv as texUV, mix as blendN, abs as absN, floor as floorN, uniform, dot as dotN, normalView, positionView } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export default {
  name: 'The galleon',
  // D121 (Robin, note 2026-12-07-090010: "give it one or two more seconds"): 1.5 s longer, spent out front
  presentFor: chosen('D85') && chosen('D121') ? 7.8 : 6.3,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, smooth, clamp01, lerp, cavity, motion: M } = kit;
    const W2 = cavity.w / 2, H2 = cavity.h / 2, D = cavity.d;
    const root = new THREE.Group();
    const r = kit.rng(1030);
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const SEA = -0.3;                              // the sea's mean level in the cavity, low: the window's foot is all water
    const K = 1.15;                                // the ship's size (its table below is in its own units)
    // Growth in front of the calendar: whatever comes out through the window swells as it comes (x and y about
    // the window's middle at the water, s = 1 + GROW * smoothstep(0, GZ, z)). z is left alone and nothing
    // behind the face (z <= 0) moves, so whatever keepOut cleared stays clear: the section in the window's
    // plane is the ship's own size and fits the opening, and only what is already out grows.
    const GROW = 2.4, GZ = 1.1, AY = SEA - 0.05;
    const warp = (v) => {
      if (v.z <= 0) return 1;
      const g = 1 + GROW * smooth(0, GZ, v.z);
      v.x *= g; v.y = AY + (v.y - AY) * g;
      return g;
    };

    // ---- The script, on the performance's clock (ct). The ship's place: x, y (its waterline), z (its middle),
    // yaw (0: bow to the viewer), roll (+ to starboard), pitch (+ bow up); sea: how much the swell moves it.
    // D86: nothing of the ship stands where the door's boards swing. Folding, the boards sweep the whole width of
    // the opening back to z -0.42; at the old rest pose the fore yard's port arm stood at z -0.18 and the port
    // side at -0.44, so the keep-out shoved the whole ship back by up to 0.11 while the door opened and let her
    // go in one frame as the boards passed (the clip, and the first jerk). She now lies 0.10 deeper and 0.02 to
    // the left (the bowsprit's end was 0.02 off the right wall), with the yard braced round (below).
    const D86 = chosen('D86');
    const S0 = { x: D86 ? -0.11 : -0.09, y: SEA - 0.015, z: D86 ? -0.74 : -0.64, yaw: 1.47, roll: -0.24, pitch: -0.05 };
    // D85: the same performance carried with weight. Every move eases in and out: no linear creep that starts and
    // stops in one frame, no lunge that leaves at full speed (0.10 of a unit on its first frame), the righting
    // takes 0.7 s and the surge 0.8 s. And the ship comes home on the script, through the settle: astern through
    // the opening first, then the turn, then the heel, where before every channel was blended in a straight
    // line to the rest pose from the first frame of the settle, which dragged her sideways through the opening.
    const D85 = chosen('D85');
    // D121: the extra 1.5 s is spent out front, where the spirits circle her (D118): she heels and pitches on the
    // swell for longer (a channel holds between beats, but the swell under her never stops), and every beat
    // that brings her home is 1.5 s later
    const D121 = D85 && chosen('D121'), HX = D121 ? 1.5 : 0;
    const script = makeBeats(D85 ? {
      init: { ...S0, sea: 0, gain: 0.55 },
      beats: [
        { at: 0.02, dur: 0.7, how: 'smooth', set: { roll: 0.05 }, cue: ['snap', { at: 'mid', strength: 0.8 }] },
        { at: 0.0, dur: 1.1, how: 'smooth', set: { sea: 1, gain: 1 } },
        { at: 0.32, dur: 1.25, how: 'smooth', set: { yaw: 0.3, z: -0.32, x: -0.02 }, cue: ['creak', { at: 'stern', strength: 0.7 }], cueAt: 0.2 },
        { at: 0.4, dur: 0.5, how: 'smooth', set: { y: SEA + 0.01 } },   // D86: she lifts 0.025 as she gathers way, so the figurehead clears the sill as the bow swings through the opening (the keep-out lifted her 0.008 there, over five frames)
        { at: 0.74, dur: 0.84, how: 'smooth', set: { roll: -0.07 } },
        { at: 1.2, dur: 0.45, how: 'smooth', set: { pitch: -0.1, y: SEA - 0.03 }, cue: ['wet', { at: 'bow', strength: 0.9 }], cueAt: 0.06 },
        { at: 1.6, dur: 0.85, how: 'smooth', set: { z: -0.02, roll: -0.05 } },
        { at: 1.65, dur: 0.6, how: 'smooth', set: { pitch: 0.03, y: SEA } },
        { at: 2.45, dur: 0.8, how: 'smooth', set: { z: 0.68, x: -0.12, yaw: 0.45 }, cue: ['creak', { at: 'bow', strength: 1 }], cueAt: 0.1 },
        { at: 2.45, dur: 0.48, how: 'smooth', set: { y: SEA + 0.07, pitch: 0.1 } },
        { at: 2.93, dur: 0.4, how: 'smooth', set: { pitch: 0.02, y: SEA + 0.02 }, cue: ['thud', { at: 'bow', strength: 1 }], cueAt: 0.33 },
        { at: 3.33, dur: 0.85, how: 'smooth', set: { pitch: 0.1, y: SEA + 0.06 } },
        { at: 3.05, dur: 0.85, how: 'smooth', set: { roll: 0.02 } },
        { at: 3.9, dur: 0.5, how: 'smooth', set: { roll: -0.1 }, cue: ['snap', { at: 'mid', strength: 0.9 }], cueAt: 0.4 },
        { at: 4.4, dur: 0.7, how: 'smooth', set: { roll: 0.03 } },
        { at: 4.5, dur: 0.45, how: 'smooth', set: { pitch: 0.02, y: SEA + 0.015 }, cue: ['wet', { at: 'bow', strength: 0.8 }], cueAt: 0.14 },
        { at: 4.95, dur: 0.7, how: 'smooth', set: { pitch: 0.09, y: SEA + 0.05 } },
        ...(D121 ? [
          { at: 5.4, dur: 0.95, how: 'smooth', set: { roll: -0.06 } },
          { at: 5.75, dur: 0.85, how: 'smooth', set: { pitch: 0.035, y: SEA + 0.025 } },
          { at: 6.45, dur: 0.9, how: 'smooth', set: { roll: 0.025 } },
          { at: 6.7, dur: 0.85, how: 'smooth', set: { pitch: 0.075, y: SEA + 0.045 } },
        ] : []),
        // home: astern from 5.3 s (she is still half out when the settle begins at 6.3), the turn from 6.55, the heel last
        // (D121: each 1.5 s later)
        { at: 5.3 + HX, dur: 2.56, how: 'smooth', set: { z: S0.z, x: S0.x } },
        { at: 6.3 + HX, dur: 1.5, how: 'smooth', set: { pitch: S0.pitch, y: S0.y } },
        { at: 6.3 + HX, dur: 1.56, how: 'smooth', set: { sea: 0 } },
        { at: 6.55 + HX, dur: 1.3, how: 'smooth', set: { yaw: S0.yaw } },
        { at: 7.0 + HX, dur: 0.86, how: 'smooth', set: { roll: S0.roll } },
      ],
    } : {
      init: { ...S0, sea: 0, gain: 0.55 },
      beats: [
        { at: 0.02, dur: 0.3, how: 'smooth', set: { roll: 0.07 }, cue: ['snap', { at: 'mid', strength: 0.8 }] },
        { at: 0.0, dur: 0.9, how: 'creep', set: { sea: 1, gain: 1 } },
        // the turn: the bow swings off the right wall and round to the window (round the right, where the
        // door's boards are not; they stack at the left of the opening)
        { at: 0.32, dur: 1.25, how: 'smooth', set: { yaw: 0.3, z: -0.32, x: -0.02, roll: -0.07 }, cue: ['creak', { at: 'stern', strength: 0.7 }], cueAt: 0.2 },
        { at: 1.2, dur: 0.45, how: 'smooth', set: { pitch: -0.1, y: SEA - 0.03 }, cue: ['wet', { at: 'bow', strength: 0.9 }], cueAt: 0.06 },
        { at: 1.6, dur: 0.85, how: 'creep', set: { z: -0.02, roll: -0.05 } },
        { at: 1.65, dur: 0.6, how: 'smooth', set: { pitch: 0.03, y: SEA } },
        { at: 2.45, dur: 0.48, how: 'lunge', set: { z: 0.68, x: -0.12, yaw: 0.45, y: SEA + 0.07, pitch: 0.1 }, cue: ['creak', { at: 'bow', strength: 1 }], cueAt: 0.1 },
        { at: 2.93, dur: 0.4, how: 'smooth', set: { pitch: 0.02, y: SEA + 0.02 }, cue: ['thud', { at: 'bow', strength: 1 }], cueAt: 0.33 },
        { at: 3.33, dur: 0.85, how: 'smooth', set: { pitch: 0.1, y: SEA + 0.06 } },
        { at: 3.05, dur: 0.85, how: 'smooth', set: { roll: 0.02 } },
        { at: 3.9, dur: 0.5, how: 'smooth', set: { roll: -0.1 }, cue: ['snap', { at: 'mid', strength: 0.9 }], cueAt: 0.4 },
        { at: 4.4, dur: 0.7, how: 'smooth', set: { roll: 0.03 } },
        { at: 4.5, dur: 0.45, how: 'smooth', set: { pitch: 0.02, y: SEA + 0.015 }, cue: ['wet', { at: 'bow', strength: 0.8 }], cueAt: 0.14 },
        { at: 4.95, dur: 0.7, how: 'smooth', set: { pitch: 0.09, y: SEA + 0.05 } },
        { at: 5.3, dur: 0.55, how: 'creep', set: { z: 0.55, x: -0.16 } },
      ],
    });
    const clock = M.freeze(script.holds.map(([at, f]) => [at, f, 0]));

    // ---- Materials. Rotten dark wood; the glow inside is a sick green, emissive, so it fades as the door greys
    // and lights nothing round it.
    const MAT = makeMaterials(kit);
    const lit = float(1).sub(kit.uniforms.grey);
    const WOOD = kit.blend(PALETTE.ink, PALETTE.slate, 0.55), WOOD2 = kit.blend(PALETTE.ink, PALETTE.greenDark, 0.22);
    const GLOW = kit.blend(PALETTE.green, PALETTE.paper, 0.45);
    const hullMat = kit.mat(WOOD, { print: 'rows', printScale: 22, rough: 0.8, side: 'double' });
    const deckMat = kit.mat(WOOD2, { print: 'rows', printScale: 30, rough: 0.85, side: 'double' });
    const innerMat = kit.mat(kit.blend(PALETTE.ink, PALETTE.green, 0.25), { emissive: 0.55, glow: GLOW, rough: 0.9, side: 'double' });
    const ribMat = kit.mat(kit.blend(PALETTE.ink, PALETTE.bone, 0.18), { rough: 0.85 });
    const sparMat = kit.mat(kit.blend(PALETTE.ink, PALETTE.slate, 0.35), { print: 'rows', printScale: 6, rough: 0.85 });
    const D73 = chosen('D73');
    // D73: the glow sits in a dark pane and is graded across it (uv), brightest low in the middle, so a port
    // reads as an opening with light inside and not as a bright card
    const portMat = D73 ? kit.mat(kit.blend(PALETTE.ink, PALETTE.green, 0.3), { emissive: 1, glow: GLOW, rough: 0.6 }) : kit.mat(GLOW, { emissive: 1.4, glow: GLOW, rough: 0.5 });
    if (D73) {
      const dx = absN(fract(texUV().x).sub(0.5)).mul(2), y = texUV().y;   // (the lantern's panes are one whole number of uv.x each)
      const grade = smoothstep(1.0, 0.15, dx).mul(smoothstep(1.0, 0.25, y)).mul(smoothstep(-0.25, 0.3, y));
      // (a deeper green than the inner skin's and under full strength: at 1.5 of GLOW a pane burnt out to a white card)
      portMat.emissiveNode = color(kit.blend(PALETTE.green, PALETTE.paper, 0.22)).mul(grade.mul(1.05).add(0.03)).mul(lit);
    }
    if (D73) {
      // The inner skin shows wherever planking is stove in. At one flat strength of the pale glow a breach read
      // as a white card laid on the hull. Now it is the hold seen through the breach: dark frames every second
      // station with the light in the bays between them, strongest down in the bilge, uneven, and a deeper green.
      // (At half strength of a paler green the patch at the stern still came out as one flat mint band between
      // the ribs, so it is under a third now, in the dark green, and the ceiling planks' seams cross it.)
      const f = absN(fract(texUV().x.mul(20)).sub(0.5)).mul(2);   // 0 in the middle of a bay, 1 on a frame
      const bay = smoothstep(1.0, 0.5, f), bilge = smoothstep(0.1, -0.09, attribute('wl', 'float'));
      const n = mx_noise_float(vec3(texUV().x.mul(90), texUV().y.mul(40), 2.7)).mul(0.5).add(0.5);
      const seam = smoothstep(1.0, 0.72, absN(fract(texUV().y.mul(32)).sub(0.5)).mul(2));   // 1 on a plank, 0 in the seam
      innerMat.emissiveNode = color(kit.blend(PALETTE.greenDark, PALETTE.green, 0.6)).mul(bay.mul(bilge.mul(0.26).add(0.07)).mul(n.mul(0.9).add(0.3)).mul(seam.mul(0.7).add(0.3)).add(0.012)).mul(lit);
    }
    const frameMat = D73 ? kit.mat('#3A3128', { rough: 0.85 }) : null, ironMat = D73 ? kit.mat('#1B1B1E', { rough: 0.55, metal: 0.5 }) : null;
    const ropeMat = kit.mat(kit.blend(PALETTE.ink, PALETTE.grey, 0.35), { rough: 0.95 });
    const sailMat = kit.mat(kit.blend(PALETTE.grey, PALETTE.greenDark, 0.25), { print: 'hatch', printScale: 9, rough: 0.95, side: 'double' });
    // D84: the furled main course, and the shrouds: one flat panel from the masthead to the rail each side of each
    // mast with the net drawn in it (five shrouds fanning from the head, ratlines across), no line thinner than a
    // pixel and a half, so the rigging still reads as rigging when the whole ship is 230 px long
    const D84 = chosen('D84');
    const furlMat = D84 ? kit.mat(kit.blend(PALETTE.grey, PALETTE.greenDark, 0.25), { rough: 0.95 }) : null;
    const shroudMat = D84 ? kit.mat(kit.blend(PALETTE.ink, PALETTE.grey, 0.3), { rough: 0.95, side: 'double' }) : null;
    if (shroudMat) {
      const net = (x, half) => absN(fract(x.add(0.5)).sub(0.5)).sub(fwidth(x).mul(0.75).max(half));   // below 0 on a line at each whole number of x
      shroudMat.maskNode = net(texUV().x.mul(4), 0.055).min(net(texUV().y.mul(9), 0.075)).lessThan(0);
    }
    // deep green-black water; the foam is a pale emissive on the crests and where it spills at the sill
    const seaMat = MAT.make('wet', kit.blend(PALETTE.ink, PALETTE.greenDark, 0.4), { side: 'double', rough: 0.32, rim: 0.14, rimPow: 3 });
    seaMat.emissiveNode = color(PALETTE.paper).mul(attribute('under', 'float').mul(0.34)).mul(lit)
      .add(color(kit.blend(PALETTE.greenDark, PALETTE.paper, 0.35)).mul(lit.mul(0.1).add(0.06)));
    const D72 = chosen('D72');
    const dropMat = D72 ? kit.mat(kit.blend(PALETTE.greenDark, PALETTE.paper, 0.5), { emissive: 0.1, glow: PALETTE.paper, rough: 0.2, opacity: 0.75 })
      : kit.mat(PALETTE.paper, { emissive: 0.5, glow: PALETTE.paper, rough: 0.3 });
    // D72: what the ship is made of, drawn from each mesh's own uv so it rides the ship through the growth.
    // Each colour is greyed by the door exactly as kit.mat greys its own (the same mix, the same uniform).
    if (D72) {
      const greyed = (c) => { const l = luminance(c); return blendN(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), kit.uniforms.grey); };
      const nz = (x, y, z) => mx_noise_float(vec3(x, y, z)).mul(0.5).add(0.5);
      const crisp = (edge, x) => { const w = fwidth(x).mul(0.75).max(1e-5); return smoothstep(float(edge).sub(w), float(edge).add(w), x); };
      const line = (f, half) => float(1).sub(crisp(half, absN(fract(f).sub(0.5)).mul(-1).add(0.5)));   // 1 on the line between whole numbers of f
      const TAR = color('#100E0C'), SALT = color('#B9B4A3'), WEED = color('#2C4636'), RUST = color('#4A2A1C');
      {   // the hull: uv (stern to bow, port sheer through the keel to starboard sheer); wl is the height above the waterline
        const U = texUV().x, up = absN(texUV().y.mul(2).sub(1)), wl = attribute('wl', 'float');
        const pw = up.mul(22), pid = floorN(pw);                                   // 22 strakes from keel to sheer
        const run = U.mul(5).add(hash(pid.add(8192)).mul(3)), plank = floorN(run);   // each strake's planks butt at their own places
        const tone = hash(pid.mul(37).add(plank).add(8192)).mul(0.4).add(0.72);
        const grain = nz(U.mul(6), pw.mul(8), pid.add(3));
        let col = color('#4D4237').mul(tone).mul(grain.mul(0.4).add(0.76));
        const above = smoothstep(0.0, 0.035, wl.add(nz(U.mul(11), 0.5, 2).sub(0.5).mul(0.03)));   // the waterline, uneven
        // topsides: bleached towards the sheer, what is left of a red strake under it, salt in the grain
        const top = smoothstep(0.74, 0.95, up);
        col = blendN(col, color('#877E6C').mul(grain.mul(0.3).add(0.8)), top.mul(0.5));
        const paint = smoothstep(0.80, 0.82, up).mul(smoothstep(0.915, 0.895, up)).mul(crisp(0.5, nz(U.mul(34), pw.mul(4), 8)));
        col = blendN(col, color('#7A382B'), paint.mul(0.75));
        col = blendN(col, SALT, crisp(0.62, nz(U.mul(70), pw.mul(6), 5)).mul(0.22).mul(above));
        // the wale: two heavy strakes, black with tar; below it the tar thins towards the water
        const wale = smoothstep(0.70, 0.71, up).mul(smoothstep(0.80, 0.79, up));
        col = blendN(col, color('#1B1815').mul(grain.mul(0.5).add(0.75)), wale.mul(0.85));
        col = blendN(col, col.mul(0.55), smoothstep(0.7, 0.3, up).mul(above).mul(0.8));
        // rust weeping down from the sheer and the ports: narrow runs at their own places, each from its own height
        const sx = U.mul(70), sid = floorN(sx), h0 = hash(sid.add(9000)).mul(0.4).add(0.58);
        const weep = smoothstep(0.62, 0.9, hash(sid.add(8200))).mul(smoothstep(0.5, 0.2, absN(fract(sx).sub(0.5)))).mul(smoothstep(h0, h0.sub(0.03), up)).mul(smoothstep(h0.sub(0.42), h0.sub(0.05), up));
        col = blendN(col, RUST, weep.mul(0.6));
        // below the water: weed and slime, barnacles in drifts
        const wet = float(1).sub(above);
        col = blendN(col, WEED.mul(nz(U.mul(30), pw.mul(2.2), 4).mul(0.7).add(0.6)), wet.mul(0.82));
        const barn = crisp(0.66, nz(U.mul(150), pw.mul(13), 6)).mul(smoothstep(0.35, 0.6, nz(U.mul(9), pw.mul(0.8), 7)));
        col = blendN(col, SALT.mul(0.8), barn.mul(wet).mul(0.55));
        col = blendN(col, SALT, smoothstep(0.012, 0.0, absN(wl.sub(0.03))).mul(nz(U.mul(40), 1.5, 9)).mul(0.3));   // the tide line
        // seams between strakes and the butts in each, payed with tar
        const butt = line(run, float(0.014)).mul(float(1).sub(line(pw, float(0.02))));
        col = blendN(col, TAR, line(pw, float(0.07)).mul(0.9).max(butt.mul(0.8)));
        hullMat.colorNode = greyed(col);
        hullMat.roughnessNode = blendN(float(0.42), float(0.86), above);
      }
      {   // the deck: planks fore and aft, grey with weather, green where the wet lies
        const f = texUV().x, u = texUV().y;
        const bw = f.mul(13), bid = floorN(bw);
        let col = color('#5F584B').mul(hash(bid.add(8192)).mul(0.36).add(0.74)).mul(nz(bw.mul(7), u.mul(5), bid).mul(0.36).add(0.78));
        col = blendN(col, WEED, smoothstep(0.5, 0.78, nz(f.mul(5), u.mul(4), 12)).mul(0.6));
        col = blendN(col, TAR, line(bw, float(0.06)).mul(0.85).max(line(u.mul(3).add(hash(bid.add(8300)).mul(2)), float(0.012)).mul(0.7)));
        deckMat.colorNode = greyed(col);
      }
      {   // masts, bowsprit and yard: uv (round, foot to snapped end)
        const a = texUV().x, y = texUV().y;
        const grain = nz(a.mul(26), y.mul(2.2), 15);
        let col = color('#43392E').mul(grain.mul(0.5).add(0.68));
        col = blendN(col, TAR, crisp(0.7, nz(a.mul(15), y.mul(1.1), 17)).mul(0.7));                      // long checks
        const raw = smoothstep(0.82, 0.97, y.add(nz(a.mul(9), 0.5, 19).sub(0.5).mul(0.16)));           // the snapped end, torn pale
        col = blendN(col, color('#9A8B70').mul(nz(a.mul(40), y.mul(3), 21).mul(0.5).add(0.65)), raw.mul(0.9));
        const band = (at) => smoothstep(0.02, 0.016, absN(y.sub(at)));
        const iron = band(0.2).max(band(0.56));
        col = blendN(col, color('#17171A').mul(nz(a.mul(12), y.mul(60), 23).mul(0.4).add(0.8)), iron);
        col = blendN(col, RUST, smoothstep(0.07, 0.0, absN(y.sub(0.15))).max(smoothstep(0.07, 0.0, absN(y.sub(0.51)))).mul(float(1).sub(iron)).mul(nz(a.mul(20), y.mul(4), 25)).mul(0.7));
        sparMat.colorNode = greyed(col);
        sparMat.roughnessNode = blendN(float(0.9), float(0.55), iron);
      }
      {   // the sails: uv (across the yard, head to foot); `sail` is which rag, so no two tear alike
        const x = texUV().x, y = texUV().y, o = attribute('sail', 'float').mul(13.7);
        const px = x.mul(4), pid = floorN(px);
        let col = color('#8F8A78').mul(hash(pid.add(o).add(8192)).mul(0.14).add(0.9));
        // stains: mildew from the foot up, brown runs down from the yard
        const mildew = smoothstep(0.38, 0.72, nz(x.mul(5).add(o), y.mul(6), 31).mul(0.75).add(y.mul(0.35)));
        col = blendN(col, color('#49523F'), mildew.mul(0.6));
        const runs = smoothstep(0.55, 0.85, nz(x.mul(28).add(o), y.mul(1.4), 33)).mul(smoothstep(0.75, 0.0, y));
        col = blendN(col, color('#6B573C'), runs.mul(0.5));
        // the cloths sewn edge to edge, the reef band and its points, a doubled hem at the head
        const reef = smoothstep(0.3, 0.31, y).mul(smoothstep(0.37, 0.36, y));
        col = blendN(col, col.mul(0.8), reef.max(smoothstep(0.05, 0.04, y)));
        const point = smoothstep(0.37, 0.375, y).mul(smoothstep(0.47, 0.44, y)).mul(line(x.mul(8).add(0.5), float(0.06)));
        col = blendN(col, color('#37332A'), line(px, float(0.035)).mul(0.7).max(point.mul(0.85)));
        // torn: the foot in tongues, holes, the sides frayed; darker and wet along every tear
        const tear = nz(x.mul(4.2).add(o), 0.5, 41).pow(1.6).mul(0.5).add(nz(x.mul(19).add(o), 2.5, 43).mul(0.08)).add(0.02);
        const foot = y.sub(float(1).sub(tear));                                // above 0: torn away
        const holeN = nz(x.mul(5).add(o), y.mul(4.2), 45).sub(0.7).mul(smoothstep(0.15, 0.3, y));   // above 0: a hole
        const fray = nz(y.mul(26).add(o), 9.1, 47).mul(0.04).mul(smoothstep(0.05, 0.4, y));
        const sideD = absN(x.sub(0.5)).sub(float(0.5).sub(fray));              // above 0: frayed off
        const gone = foot.max(holeN.mul(0.5)).max(sideD);
        col = blendN(col, col.mul(0.5), smoothstep(-0.05, 0.0, gone));
        sailMat.colorNode = greyed(col);
        sailMat.maskNode = gone.lessThan(0);
        if (furlMat) furlMat.colorNode = greyed(color('#8F8A78').mul(nz(texUV().x.mul(4), texUV().y.mul(22), 53).mul(0.35).add(0.7)));
      }
    }

    // ---- The hull, in the ship's own frame (bow +z, up +y, waterline y 0). A table of offsets: per station u
    // (0 stern, 1 bow) the half-breadth, keel and sheer; the section between them a rounded vee with a little
    // tumblehome, the stem raked forward at its head.
    const LEN = 1.5, Z0 = -0.75;
    // D84: a galleon's lines. The sheer is stepped: a poop and a quarterdeck aft, a low waist, a forecastle; the
    // stern is narrow and tall, the bow bluff, the topsides fall in more. Before, one fair curve: a boat's sheer.
    const half = D84 ? (u) => 0.2 * (u < 0.45 ? 0.64 + 0.36 * Math.sin((u / 0.45) * Math.PI / 2) : Math.pow(Math.max(0, Math.cos(((u - 0.45) / 0.55) * Math.PI / 2)), 0.6)) : (u) => 0.2 * (u < 0.5 ? 0.78 + 0.22 * Math.sin((u / 0.5) * Math.PI / 2) : Math.pow(Math.max(0, Math.cos(((u - 0.5) / 0.5) * Math.PI / 2)), 0.75));
    const keel = (u) => -0.1 * (u < 0.1 ? 0.6 + 4 * u : u > 0.85 ? Math.max(0.05, (1 - u) / 0.15) : 1);
    const sheer = D84 ? (u) => 0.075 + 0.07 * smooth(0.37, 0.33, u) + 0.07 * smooth(0.17, 0.13, u) + 0.035 * smooth(0.08, 0.0, u) + 0.065 * smooth(0.75, 0.79, u) : (u) => 0.07 + 0.13 * smooth(0.18, 0.0, u) + 0.07 * smooth(0.78, 1.0, u);
    const NU = 40, NV = 16;
    const hullPt = (u, v, out, inset = 0) => {
      // v from -1 (port sheer) through 0 (keel) to 1 (starboard sheer)
      const b = half(u) * (1 - inset), yk = keel(u) * (1 - inset), yd = sheer(u) - inset * 0.02;
      const a = Math.abs(v), ph = a * Math.PI / 2;
      const th = 1 - (D84 ? 0.2 : 0.1) * smooth(0.75, 1, a);   // tumblehome
      const x = Math.sign(v) * b * Math.pow(Math.sin(ph), 0.8) * th;
      const y = yk + (yd - yk) * (1 - Math.cos(ph));
      const z = Z0 + LEN * u + 0.12 * Math.pow(u, 6) * clamp01((y - yk) / (yd - yk + 1e-6));
      return out.set(x, y, z);
    };
    // the holes: patches of planking stove in, on both flanks (centre u, v, radius in grid cells)
    const HOLES = [[0.34, 0.62, 3.2], [0.55, -0.7, 2.6], [0.22, -0.55, 2.2], [0.7, 0.55, 2.0], [0.46, 0.84, 1.8], [0.62, -0.42, 1.6]];
    const holeAt = (i, j) => {
      const u = (i + 0.5) / NU, v = ((j + 0.5) / NV) * 2 - 1;
      for (const [hu, hv, hr] of HOLES) {
        const du = (u - hu) * NU, dv = (v - hv) * NV / 2;
        const ragged = hr * (0.75 + 0.5 * Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453 % 1));
        if (du * du + dv * dv * 2.2 < ragged * ragged) return true;
      }
      return false;
    };
    const hullGeo = (inset, skipHoles) => {
      const pos = [], uv = [], idx = [], wl = [], p = V(0, 0, 0);   // wl: each vertex's height above the waterline (D72's surface reads it)
      for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
        hullPt(i / NU, (j / NV) * 2 - 1, p, inset);
        pos.push(p.x, p.y, p.z); uv.push(i / NU, j / NV); wl.push(p.y);
      }
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
        if (skipHoles && holeAt(i, j)) continue;
        const a = i * (NV + 1) + j, b = a + NV + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      // the transom: a flat stern from sheer to keel
      const base = pos.length / 3;
      for (let j = 0; j <= NV; j++) { hullPt(0, (j / NV) * 2 - 1, p, inset); pos.push(p.x, p.y, p.z); uv.push(0.5 + p.x, j / NV); wl.push(p.y); }
      hullPt(0, 0, p, inset); pos.push(0, sheer(0), p.z); uv.push(0.5, 1); wl.push(sheer(0));
      const top = base + NV + 1;
      for (let j = 0; j < NV; j++) idx.push(base + j, top, base + j + 1);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('wl', new THREE.Float32BufferAttribute(wl, 1));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    const ship = new THREE.Group();
    root.add(ship);
    const hull = kit.mesh(hullGeo(0, true), hullMat); ship.add(hull);
    const inner = kit.mesh(hullGeo(0.07, false), innerMat); ship.add(inner);
    // the deck: planked across the sheer, broken through in the waist
    {
      const pos = [], uv = [], idx = [], a = V(0, 0, 0), b = V(0, 0, 0), NX = 6;
      for (let i = 0; i <= NU; i++) {
        const u = i / NU; hullPt(u, -1, a); hullPt(u, 1, b);
        for (let k = 0; k <= NX; k++) { const f = k / NX; pos.push(lerp(a.x, b.x, f) * 0.97, a.y - 0.004, a.z); uv.push(f, u * 4); }
      }
      for (let i = 0; i < NU; i++) for (let k = 0; k < NX; k++) {
        const u = (i + 0.5) / NU;
        if (u > 0.36 && u < 0.52 && k > 1 && k < 5 && (i + k) % 3 !== 0) continue;   // the stove-in waist
        const p0 = i * (NX + 1) + k, p1 = p0 + NX + 1;
        idx.push(p0, p0 + 1, p1, p1, p0 + 1, p1 + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      ship.add(kit.mesh(g, deckMat));
    }
    // the ribs: frames between the planking and the glow, seen only through the holes
    {
      const geos = [];
      for (let i = 2; i < NU - 1; i += 2) {
        const pts = [];
        for (let j = 1; j < NV; j++) pts.push(hullPt(i / NU, (j / NV) * 2 - 1, V(0, 0, 0), 0.035));
        geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.007, 4, false));
      }
      ship.add(kit.mesh(mergeGeometries(geos), ribMat));
    }
    // masts snapped to stumps (each a jagged top), the broken bowsprit, the yard hanging off the main
    const spar = (a, b, r0, r1, jag = 0) => {
      const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 7, 3, false);
      if (jag) {   // the snapped end: the top ring torn into splinters
        const P = g.attributes.position;
        for (let k = 0; k < P.count; k++) if (P.getY(k) > a.distanceTo(b) / 2 - 1e-6) P.setY(k, P.getY(k) + jag * (0.3 + Math.abs(Math.sin(k * 7.13)) * 1.2) * (k % 2 ? 1 : -0.6));
        g.computeVertexNormals();
      }
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      SPARS.push(g);
    };
    const SPARS = [];
    const MASTS = [
      { base: V(0, 0.02, 0.42), top: V(0.012, 0.3, 0.44) },     // fore
      { base: V(0, 0.02, -0.06), top: V(-0.01, 0.33, -0.08) },  // main
      { base: V(0, 0.08, -0.55), top: V(0.008, 0.28, -0.56) },  // mizzen
    ];
    // D84: the lower masts stand, snapped above their tops; where the stumps ended is now where the lines are made fast
    if (D84) [1.5, 1.55, 1.6].forEach((f, k) => { MASTS[k].head = MASTS[k].base.clone().lerp(MASTS[k].top, f); });
    for (const m of MASTS) { if (m.head) spar(m.base, m.head, 0.024, 0.013, 0.02); else spar(m.base, m.top, 0.024, 0.018, 0.03); }
    const SPRIT = { a: V(0, sheer(1) - 0.01, LEN + Z0 + 0.06), b: V(0, sheer(1) + 0.15, LEN + Z0 + 0.36) };
    spar(SPRIT.a, SPRIT.b, 0.018, 0.012, 0.025);
    // a yard on a mast: its middle, half its length, its cant, and how far it is braced round from square
    const yardAt = (c, h, cant, ang) => { const d = V(Math.cos(ang) * h, -cant, Math.sin(ang) * h); return { a: c.clone().sub(d), b: c.clone().add(d) }; };
    // the fore yard, canted on the fore stump (D86: braced 62 degrees round and a little shorter, so that at rest,
    // broadside in the room, no arm reaches towards the door; out in front it lies across the view)
    const YARD = D86 ? yardAt(V(-0.01, 0.24, 0.43), 0.36, 0.035, 1.08) : { a: V(-0.42, 0.28, 0.4), b: V(0.4, 0.2, 0.46) };
    spar(YARD.a, YARD.b, 0.011, 0.009, 0.015);
    // D84: what makes her a ship in outline: tops on the fore and main, the main yard with its course furled, the
    // mizzen's lateen yard, shrouds each side of each mast, stays and backstays. All rigid, part of the body, so
    // the lines and rags that are simulated and measured are the same seven as before.
    const MAINYARD = D84 ? yardAt(MASTS[1].base.clone().lerp(MASTS[1].top, 1.08).add(V(0, 0, 0.022)), 0.35, -0.03, 1.08) : null;
    const LATEEN = D84 ? { a: V(0.028, 0.2, -0.33), b: V(0.028, 0.45, -0.73) } : null;
    const STAYS = [], SHROUDS = [];
    if (D84) {
      const up = (k, f) => MASTS[k].base.clone().lerp(MASTS[k].top, f);
      const turnTo = (g, a, b, dy = 0) => { g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2 + dy, (a.z + b.z) / 2); return g; };
      spar(MAINYARD.a, MAINYARD.b, 0.011, 0.009);
      spar(LATEEN.a, LATEEN.b, 0.01, 0.006);
      for (const [k, f] of [[0, 1.2], [1, 1.24]]) { const c = up(k, f); SPARS.push(new THREE.CylinderGeometry(0.052, 0.04, 0.014, 10, 3, false).translate(c.x, c.y, c.z)); }   // the tops
      {   // the main course furled on its yard: a roll of canvas pinched by its gaskets, thickest in the bunt
        const a = MAINYARD.a.clone().lerp(MAINYARD.b, 0.08), b = MAINYARD.a.clone().lerp(MAINYARD.b, 0.92), L = a.distanceTo(b);
        const g = new THREE.CylinderGeometry(1, 1, L, 8, 14, false), P = g.attributes.position;
        for (let k = 0; k < P.count; k++) {
          const f = P.getY(k) / L + 0.5, rr = 0.024 * (0.45 + 0.55 * Math.sqrt(Math.max(0, Math.sin(Math.PI * f)))) * (0.78 + 0.22 * Math.abs(Math.sin(f * Math.PI * 7)));
          P.setXYZ(k, P.getX(k) * rr, P.getY(k), P.getZ(k) * rr * 1.25);
        }
        g.computeVertexNormals();
        ship.add(kit.mesh(turnTo(g, a, b, -0.02), furlMat));
      }
      const panel = (apex, u0, u1, side) => {
        const R = 6, Cn = 4, pos = [], uvs = [], idx = [], p = V(0, 0, 0), q = V(0, 0, 0);
        for (let i = 0; i <= R; i++) for (let j = 0; j <= Cn; j++) {
          hullPt(lerp(u0, u1, j / Cn), side, q); p.copy(apex).lerp(q, i / R);
          pos.push(p.x, p.y, p.z); uvs.push(j / Cn, i / R);
        }
        for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) { const a = i * (Cn + 1) + j, b = a + Cn + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.setIndex(idx); g.computeVertexNormals(); SHROUDS.push(g);
      };
      for (const sd of [-1, 1]) { panel(up(0, 1.2), 0.62, 0.75, sd); panel(up(1, 1.24), 0.37, 0.47, sd); panel(up(2, 1.45), 0.05, 0.13, sd); }
      const stay = (a, b, r = 0.005) => STAYS.push(turnTo(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 4, 1, false), a, b));
      stay(up(1, 1.24), V(0, 0.1, 0.4));                         // the main stay, to the foot of the fore mast
      stay(up(2, 1.45), V(0, 0.1, -0.12));                       // the mizzen stay, to the deck abaft the main
      stay(up(0, 1.45), SPRIT.a.clone().lerp(SPRIT.b, 0.55));    // the fore stay
      for (const sd of [-1, 1]) { stay(up(1, 1.5), hullPtC(0.27, sd)); stay(up(0, 1.45), hullPtC(0.6, sd)); }   // backstays
      stay(MASTS[2].head, LATEEN.b, 0.004); stay(LATEEN.a, V(0.1, sheer(0.3), -0.3), 0.004);   // the lateen's lift and its tack
    }
    // the gunports and the stern lantern, glowing from inside
    const PORTS = [];
    for (const side of [-1, 1]) for (let k = 0; k < 6; k++) { const u = 0.2 + 0.1 * k; if (k === 2 && side === 1) continue; PORTS.push([u, side * 0.84]); }
    // Before D73 the ports and the lantern are instances of one box, grown about their centres. Under D73
    // panes, frames, lids and lantern are part of the body, so they grow with the planking vertex by vertex.
    const portMesh = D73 ? null : kit.instanced(new THREE.BoxGeometry(0.03, 0.022, 0.012), portMat, PORTS.length + 1);
    {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0), n = V(0, 0, 0), e = V(0, 0, 0);
      const FR = [], PANE = [];   // D73: frames and lids, and the glowing panes, in the ship's frame
      const box = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) { g.translate(0, -h / 2, 0); g.rotateX(rx); g.translate(0, h / 2, 0); } g.translate(x, y, z); return g; };
      PORTS.forEach(([u, v], k) => {
        hullPt(u, v, p); hullPt(u, v + 0.02 * Math.sign(v), n); hullPt(u + 0.01, v, e);
        const out = V(Math.sign(v), 0, 0);
        q.setFromUnitVectors(V(0, 0, 1), out);
        if (D73) {
          // local: x along the hull, y up, z outboard. The pane sits back in the planking; the frame stands proud
          m.compose(p, q, V(1, 1, 1));
          const parts = [box(0.042, 0.005, 0.02, 0, 0.0135, 0), box(0.042, 0.006, 0.022, 0, -0.014, 0.001), box(0.005, 0.022, 0.02, -0.0175, 0, 0), box(0.005, 0.022, 0.02, 0.0175, 0, 0)];
          // the lid: a plank door hinged on the frame's head, lifted to its own angle (0 hangs shut); two straps
          const lift = [1.75, 1.15, 0.28, 2.05, -1, 1.5, 1.9, 0.9, 1.6, -1, 2.1][k % 11];
          if (lift >= 0) {
            const lid = mergeGeometries([box(0.034, 0.026, 0.004, 0, -0.013, 0), box(0.004, 0.027, 0.0055, -0.009, -0.0135, 0), box(0.004, 0.027, 0.0055, 0.009, -0.0135, 0)]);
            lid.rotateX(-lift); lid.rotateZ(0.12 * Math.sin(k * 5.3)); lid.translate(0, 0.016, 0.011);
            parts.push(lid);
          }
          for (const g of parts) FR.push(g.applyMatrix4(m));
          PANE.push(new THREE.PlaneGeometry(0.031, 0.023).applyMatrix4(m.compose(p.addScaledVector(out, 0.005), q, V(1, 1, 1))));
        } else {
          m.compose(p.addScaledVector(out, 0.002), q, V(1, 1, 1));
          portMesh.setMatrixAt(k, m);
        }
      });
      if (D73) {
        ship.add(kit.mesh(mergeGeometries(FR), frameMat));
        // the stern lantern on its post: six tapered panes with the ports' glow, in an iron cage
        const L = V(0, sheer(0) + 0.062, Z0 - 0.02), at = (g, y) => g.translate(L.x, L.y + y, L.z);
        const glass = new THREE.CylinderGeometry(0.0125, 0.0165, 0.036, 6, 1, true);
        for (let k = 0, U = glass.attributes.uv; k < U.count; k++) U.setX(k, U.getX(k) * 6);
        PANE.push(at(glass, 0));
        ship.add(kit.mesh(mergeGeometries(PANE), portMat));
        const iron = [at(new THREE.CylinderGeometry(0.0185, 0.0185, 0.004, 6), -0.02), at(new THREE.CylinderGeometry(0.006, 0.014, 0.007, 6), -0.0255),
          at(new THREE.CylinderGeometry(0.0145, 0.0145, 0.003, 6), 0.0195), at(new THREE.ConeGeometry(0.019, 0.02, 6), 0.031), at(new THREE.SphereGeometry(0.004, 6, 4), 0.043)];
        for (let c = 0; c < 6; c++) {   // the cage's bars, on the corners between the panes
          const a = (c / 6) * 2 * Math.PI, bar = new THREE.CylinderGeometry(0.0012, 0.0012, 0.037, 4);
          bar.rotateX(-0.11); bar.translate(0, 0, 0.0148); bar.rotateY(a);
          iron.push(at(bar, 0));
        }
        ship.add(kit.mesh(mergeGeometries(iron), ironMat));
      } else {
        m.compose(V(0, sheer(0) + 0.06, Z0 - 0.02), q.identity(), V(1.1, 1.8, 2.4));
        portMesh.setMatrixAt(PORTS.length, m);
        portMesh.instanceMatrix.needsUpdate = true;
      }
    }
    if (portMesh) ship.add(portMesh);
    spar(V(0, sheer(0), Z0 - 0.02), V(0, sheer(0) + 0.05, Z0 - 0.02), 0.004, 0.004);   // the lantern's post
    ship.add(kit.mesh(mergeGeometries(SPARS), sparMat));
    if (D84) { ship.add(kit.mesh(mergeGeometries(STAYS), kit.mat(kit.blend(PALETTE.ink, PALETTE.grey, 0.35), { rough: 0.95 })));   /* not ropeMat: that reads a 'strand' attribute only the simulated lines carry */ const sh = kit.mesh(mergeGeometries(SHROUDS), shroudMat); sh.castShadow = false; ship.add(sh); }
    // the figurehead under the bowsprit: a bone-pale figure leaning out off the stem head, its face gone.
    // D71: carved, one lofted form on a spine that leaves the stem a third of the way up it and lifts its head
    // under the bowsprit: a robe in folds swept back, folded arms, a hood, and a hollow where the face was.
    // Sections are laid across the spine (x to the sides, `front` ahead and down); uv is (round, along) and
    // `under` is how deep a point lies in a fold or in the hollow, which the material darkens.
    const FIG = chosen('D71') ? [V(0, 0.045, 0.782), V(0, 0.088, 0.82), V(0, 0.118, 0.925), V(0, 0.176, 0.945)] : null;
    const figAt = (s, out) => {   // the spine, a cubic through FIG's four control points
      const a = 1 - s;
      return out.set(0, 0, 0).addScaledVector(FIG[0], a * a * a).addScaledVector(FIG[1], 3 * a * a * s).addScaledVector(FIG[2], 3 * a * s * s).addScaledVector(FIG[3], s * s * s);
    };
    if (FIG) {
      const NS = 44, NT = 32, pos = [], uv = [], under = [], idx = [];
      const tab = (s, T) => { let k = 0; while (k < T.length - 2 && s > T[k + 1][0]) k++; const [s0, v0] = T[k], [s1, v1] = T[k + 1]; return lerp(v0, v1, smooth(s0, s1, s)); };
      const WX = [[0, 0.009], [0.1, 0.019], [0.32, 0.026], [0.5, 0.027], [0.63, 0.035], [0.72, 0.03], [0.8, 0.027], [0.9, 0.025], [0.97, 0.015], [1, 0.002]];
      const WF = [[0, 0.011], [0.1, 0.02], [0.32, 0.024], [0.46, 0.025], [0.55, 0.033], [0.64, 0.027], [0.73, 0.023], [0.8, 0.031], [0.92, 0.032], [0.98, 0.017], [1, 0.002]];
      const WB = [[0, 0.011], [0.3, 0.02], [0.63, 0.025], [0.76, 0.027], [0.9, 0.027], [0.97, 0.016], [1, 0.002]];
      const c = V(0, 0, 0), c2 = V(0, 0, 0), tan = V(0, 0, 0), front = V(0, 0, 0);
      const SLIM = 0.8;   // (at full width it stood as wide as the stem's cheeks and read as a sack hung on the bow)
      for (let i = 0; i <= NS; i++) {
        const s = i / NS;
        figAt(s, c); figAt(Math.min(1, s + 0.01), c2); tan.copy(c2).sub(figAt(Math.max(0, s - 0.01), front)).normalize();
        front.set(0, -tan.z, tan.y);
        const wx = tab(s, WX) * SLIM, wf = tab(s, WF) * SLIM, wb = tab(s, WB) * SLIM;
        const robe = smooth(0.62, 0.3, s) * smooth(0.0, 0.12, s);          // where the cloth hangs in folds
        const hood = smooth(0.74, 0.8, s) * smooth(0.96, 0.9, s);          // where the hood stands open
        const arms = smooth(0.44, 0.52, s) * smooth(0.64, 0.57, s);        // the forearms crossed on the chest
        for (let j = 0; j <= NT; j++) {
          const th = (j / NT) * 2 * Math.PI, cs = Math.cos(th), sn = Math.sin(th), a = Math.abs(th > Math.PI ? th - 2 * Math.PI : th);
          const fold = Math.cos(8 * th + 2.6 * s + 0.9 * Math.sin(3 * th));   // eight folds, swept round as they fall
          const hollow = hood * smooth(0.95, 0.35, a);
          const sleeve = arms * smooth(1.5, 0.5, a) * (0.5 + 0.5 * Math.cos(2.2 * (a - 0.4) + 9 * (s - 0.54)));
          const m = (1 + robe * (0.11 * fold - 0.03) + 0.2 * sleeve) * (1 - 0.62 * hollow);
          const rz = (cs > 0 ? wf : wb) * cs * m, rx = wx * sn * m;
          pos.push(c.x + rx, c.y + front.y * rz, c.z + front.z * rz);
          uv.push(j / NT, s);
          under.push(clamp01(Math.max(hollow * 1.6, robe * (0.5 - 0.5 * fold) * 0.75, 0.55 * smooth(0.16, 0.0, s), 0.3 * arms * smooth(0.25, 0.9, a) * smooth(1.6, 1.1, a))));
        }
      }
      for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const a = i * (NT + 1) + j, b = a + NT + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('under', new THREE.Float32BufferAttribute(under, 1));
      g.setIndex(idx); g.computeVertexNormals();
      // the seam's two columns share a place: give them one normal
      { const N = g.attributes.normal; for (let i = 0; i <= NS; i++) { const a = i * (NT + 1), b = a + NT, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } }
      /* It is carved out of the ship's own oak and has weathered with it: dark timber with the grain running
       * down the figure, bleached by salt where the carving stands proud, black and weedy in the folds and in
       * the hollow of the hood. (Bone-pale, as first built, it read as a grey sack.) uv is (round, along) and
       * the grain is drawn on a ring round the spine, so there is no seam. */
      const figMat = kit.mat('#46392D', { under: '#12110E', rough: 0.9 });
      {
        const greyedF = (c) => { const l = luminance(c); return blendN(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), kit.uniforms.grey); };
        const nzF = (x, y, z) => mx_noise_float(vec3(x, y, z)).mul(0.5).add(0.5);
        const ang = texUV().x.mul(Math.PI * 2), cx = ang.cos(), sx = ang.sin(), along = texUV().y, deep = attribute('under', 'float');
        const grain = nzF(cx.mul(9), sx.mul(9), along.mul(1.6));
        let col = color('#4C3F31').mul(grain.mul(0.55).add(0.66));
        col = blendN(col, color('#8C8472'), smoothstep(0.45, 0.85, nzF(cx.mul(2.2), sx.mul(2.2), along.mul(5).add(3))).mul(float(1).sub(deep)).mul(0.5));   // salt
        col = blendN(col, color('#2C4636'), smoothstep(0.35, 0.7, nzF(cx.mul(3), sx.mul(3), along.mul(7).add(11))).mul(smoothstep(0.7, 0.2, along)).mul(0.55));   // weed, low on the robe
        col = blendN(col, color('#0D0C0A'), smoothstep(0.2, 0.85, deep));
        figMat.colorNode = greyedF(col);
      }
      ship.add(kit.mesh(g, figMat));
    } else {
      const st = hullPt(1, 0.0, V(0, 0, 0)), head = V(0, st.y - 0.02, st.z + 0.03);
      const body = new THREE.CapsuleGeometry(0.022, 0.1, 3, 7);
      body.rotateX(-1.05); body.translate(head.x, head.y - 0.05, head.z + 0.02);
      const skull = new THREE.SphereGeometry(0.024, 8, 6);
      skull.scale(1, 1.15, 1); skull.translate(head.x, head.y + 0.005, head.z + 0.07);
      const arm = new THREE.CapsuleGeometry(0.008, 0.07, 2, 5);
      arm.rotateX(-0.5); arm.rotateZ(0.5); arm.translate(head.x + 0.03, head.y - 0.03, head.z + 0.05);
      ship.add(kit.mesh(mergeGeometries([body, skull, arm]), ribMat));
    }

    // The body is written into the root's frame on the CPU every frame (placed, then grown by warp), so what is
    // drawn, what clip.mjs reads and what is kept out of the calendar are the same vertices. Each mesh's own
    // place is baked into its geometry once; the ports keep their instance matrices and are grown at their centre.
    ship.matrixAutoUpdate = false;
    const BODY = [];
    for (const m of ship.children) {
      if (m.isInstancedMesh) continue;
      m.updateMatrix(); m.geometry.applyMatrix4(m.matrix);
      m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.updateMatrix();
      const P = m.geometry.attributes.position, N = m.geometry.attributes.normal;
      P.setUsage(THREE.DynamicDrawUsage); N.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      BODY.push({ m, P, N, p0: P.array.slice(), n0: N.array.slice(), renorm: [hullMat, innerMat, deckMat].includes(m.material) });
    }
    const PORT0 = portMesh ? Array.from({ length: PORTS.length + 1 }, (_, k) => { const m = new THREE.Matrix4(); portMesh.getMatrixAt(k, m); return m; }) : [];
    if (portMesh) portMesh.frustumCulled = false;
    const NM = new THREE.Matrix3(), wq = V(0, 0, 0), wm = new THREE.Matrix4();
    function writeBody(Mx) {
      NM.getNormalMatrix(Mx);
      const e = Mx.elements, n = NM.elements;
      for (const b of BODY) {
        const A = b.P.array, p0 = b.p0, NA = b.N.array, n0 = b.n0;
        for (let k = 0; k < p0.length; k += 3) {
          const x = p0[k], y = p0[k + 1], z = p0[k + 2];
          wq.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
          warp(wq);
          A[k] = wq.x; A[k + 1] = wq.y; A[k + 2] = wq.z;
        }
        if (b.renorm) b.m.geometry.computeVertexNormals();
        else for (let k = 0; k < n0.length; k += 3) {
          const x = n0[k], y = n0[k + 1], z = n0[k + 2];
          const nx = n[0] * x + n[3] * y + n[6] * z, ny = n[1] * x + n[4] * y + n[7] * z, nz = n[2] * x + n[5] * y + n[8] * z, l = Math.hypot(nx, ny, nz) || 1;
          NA[k] = nx / l; NA[k + 1] = ny / l; NA[k + 2] = nz / l;
        }
        b.P.needsUpdate = true; b.N.needsUpdate = true;
      }
      PORT0.forEach((m0, k) => {
        wm.multiplyMatrices(Mx, m0);
        const E = wm.elements;
        wq.set(E[12], E[13], E[14]);
        const g = warp(wq);
        for (let c = 0; c < 11; c++) if (c % 4 !== 3) E[c] *= g;
        E[12] = wq.x; E[13] = wq.y; E[14] = wq.z;
        portMesh.setMatrixAt(k, wm);
      });
      if (portMesh) portMesh.instanceMatrix.needsUpdate = true;
    }

    // ---- The ship's place at ct, as a matrix (ship frame to root). Every pose is lerp(static, live, live) per
    // channel, plus the swell under it and the pointer's pull, then pushed whole out of anything solid.
    const PIV = -0.35;                                   // pitch and roll turn about here, near the window
    const SH = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, pitch: 0 };
    const swell = (ct, out) => {
      const w = 2 * Math.PI;
      out.heave = 0.03 * Math.sin(w * 0.55 * ct) + 0.012 * Math.sin(w * 1.1 * ct + 1.1);
      out.pitch = 0.075 * Math.sin(w * 0.55 * ct + 0.9) + 0.025 * Math.sin(w * 1.1 * ct + 2.0);
      out.roll = 0.055 * Math.sin(w * 0.38 * ct + 2.0) + 0.015 * Math.sin(w * 0.9 * ct + 0.4);
      out.yaw = 0.02 * Math.sin(w * 0.27 * ct + 0.7);
      return out;
    };
    const SW = {};
    const qY = new THREE.Quaternion(), qP = new THREE.Quaternion(), qR = new THREE.Quaternion(), qq = new THREE.Quaternion();
    const tP = V(0, 0, 0), Ax = V(1, 0, 0), Ay = V(0, 1, 0), Az = V(0, 0, 1);
    const tA = new THREE.Matrix4(), tB = new THREE.Matrix4(), SK = new THREE.Matrix4().makeScale(K, K, K);
    function placeAt(ct, live, pull, out) {
      // (D85: through the settle the script itself brings her home, so the pose is not blended towards rest as well)
      const lv = D85 ? (live > 0 ? 1 - fsNow : 0) : live;
      const g = (ch) => lerp(S0[ch], script.get(ch, ct), lv);
      const sea = lv * script.get('sea', ct);
      swell(ct, SW);
      SH.x = g('x'); SH.z = g('z');
      SH.y = g('y') + SW.heave * sea + (pull ? pull.lift : 0);
      SH.yaw = g('yaw') + SW.yaw * sea + (pull ? pull.yaw : 0);
      SH.pitch = g('pitch') + SW.pitch * sea + (pull ? pull.pitch : 0);
      SH.roll = g('roll') + SW.roll * sea;
      qY.setFromAxisAngle(Ay, SH.yaw); qP.setFromAxisAngle(Ax, -SH.pitch); qR.setFromAxisAngle(Az, SH.roll);
      qq.copy(qY).multiply(qP).multiply(qR);
      // x, y, z place the ship's middle and yaw turns it there; pitch and roll turn about the pivot:
      // T(place) . Ry . T(piv) . Rpr . T(-piv)
      qq.copy(qP).multiply(qR);
      tA.makeRotationFromQuaternion(qq);
      tB.makeTranslation(0, 0, -PIV); tA.multiply(tB);
      tB.makeTranslation(0, 0, PIV); tA.premultiply(tB);
      tB.makeRotationFromQuaternion(qY); tA.premultiply(tB);
      tB.makeTranslation(SH.x, SH.y, SH.z); tA.premultiply(tB);
      // it fills the room at rest; it grows to K only once it has turned for the window, and shrinks back as it settles
      const k = lerp(1, K, lv * smooth(0.3, 1.4, ct) * (D85 ? 1 - smooth(6.4 + HX, 7.8 + HX, ct) : 1));
      return out.copy(tA).multiply(SK.makeScale(k, k, k));
    }
    // the hull's outline for keeping it out of the calendar: points on the sheer, the bilge and the keel,
    // the stumps' tops and the bowsprit's end, each with a radius
    const KEEP = [];
    for (let i = 0; i <= 24; i++) for (const v of [-1, -0.75, -0.4, 0, 0.4, 0.75, 1]) KEEP.push([hullPt(i / 24, v, V(0, 0, 0)), 0.008]);
    const along = (a, b, n, rr) => { for (let k = 0; k <= n; k++) KEEP.push([a.clone().lerp(b, k / n), rr]); };
    for (const m of MASTS) { if (m.head) along(m.base, m.head, 9, 0.035); else along(m.base, m.top, 6, 0.035); }
    if (D84) { along(MAINYARD.a, MAINYARD.b, 6, 0.03); along(LATEEN.a, LATEEN.b, 6, 0.016); for (const [k, f] of [[0, 1.2], [1, 1.24]]) KEEP.push([MASTS[k].base.clone().lerp(MASTS[k].top, f), 0.052]); }
    along(SPRIT.a, SPRIT.b, 5, 0.025); along(YARD.a, YARD.b, 6, 0.016);
    KEEP.push([V(0, sheer(0) + 0.1, Z0 - 0.02), 0.03]);
    { const st = hullPt(1, 0, V(0, 0, 0)); KEEP.push([V(0, st.y - 0.07, st.z + 0.06), 0.04], [V(0, st.y - 0.01, st.z + 0.1), 0.03]); }   // the figurehead
    // (D71: the carved figure's own outline as well; the two points above stay so the ship's path is as it was)
    if (FIG) for (let k = 1; k <= 5; k++) KEEP.push([figAt(k / 5, V(0, 0, 0)), 0.03]);
    const kp = V(0, 0, 0), kq = V(0, 0, 0);
    const MSH = new THREE.Matrix4();
    // the keel and the cavity floor: the ship rides up off the floor smoothly before the hard keepOut has to act.
    // The hard push alone stepped the hull (7 to 10 mm in a frame) whenever the lowest keel point crossed out of
    // the window and stopped counting, which read as a jerky bob. Points out past the face fade from the test.
    const KEELS = []; for (let i = 0; i <= 24; i++) KEELS.push(hullPt(i / 24, 0, V(0, 0, 0)));
    const FLOOR = -H2 + 0.04, SOFT = 0.05;
    const PUSH = [0, 0, 0, -1];   // how far the rigid keepOut moved the ship on the last call (0 where its path is clear), and which point asked for most
    let fsNow = 0;
    function place(ct, live, pull, MS) {
      placeAt(ct, live, pull, MS);
      PUSH[0] = PUSH[1] = PUSH[2] = 0; PUSH[3] = -1;
      let d = -1;
      for (const p of KEELS) { kp.copy(p).applyMatrix4(MS); d = Math.max(d, FLOOR - kp.y - 0.4 * smooth(0.0, 0.4, kp.z)); }
      MS.elements[13] += 0.5 * (d + Math.sqrt(d * d + SOFT * SOFT));
      // a rigid keepOut: the whole ship moves by the largest push any of its points needs, twice over
      for (let pass = 0; pass < 2; pass++) {
        let x0 = 0, x1 = 0, y0 = 0, y1 = 0, z0 = 0, z1 = 0, far = 1e-7;
        for (let n = 0; n < KEEP.length; n++) {
          const p = KEEP[n][0], rr = KEEP[n][1];
          kp.copy(p).applyMatrix4(MS); kq.copy(kp);
          kit.keepOut(kq, rr * K + 0.012);
          const dx = kq.x - kp.x, dy = kq.y - kp.y, dz = kq.z - kp.z;
          if (pass === 0 && Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > far) { far = Math.abs(dx) + Math.abs(dy) + Math.abs(dz); PUSH[3] = n; }
          x0 = Math.min(x0, dx); x1 = Math.max(x1, dx); y0 = Math.min(y0, dy); y1 = Math.max(y1, dy); z0 = Math.min(z0, dz); z1 = Math.max(z1, dz);
        }
        const sx = x0 + x1, sy = y0 + y1, sz = z0 + z1;
        if (Math.abs(sx) + Math.abs(sy) + Math.abs(sz) < 1e-7) break;
        MS.elements[12] += sx; MS.elements[13] += sy; MS.elements[14] += sz;
        PUSH[0] += sx; PUSH[1] += sy; PUSH[2] += sz;
      }
      return MS;
    }

    // ---- The near water: one surface across the cavity, its front row folded down to the sill
    const COLS = 28, ROWS = 20;
    const sea = makeSurface(kit, seaMat, { cols: COLS, rows: ROWS });
    const C = COLS + 1;
    const foam = new Float32Array(C * (ROWS + 1));
    const foamAttr = new THREE.BufferAttribute(foam, 1).setUsage(THREE.DynamicDrawUsage);
    sea.mesh.geometry.setAttribute('under', foamAttr);
    sea.mesh.castShadow = false;
    root.add(sea.mesh);
    const WAVES = [
      { dir: [0.25, 1], len: 0.42, amp: 0.026, speed: 0.75, steep: 0.8 },
      { dir: [-0.9, 0.5], len: 0.23, amp: 0.016, speed: 0.6, steep: 0.75, phase: 1.3 },
      { dir: [1, 0.3], len: 0.14, amp: 0.009, speed: 0.55, steep: 0.6, phase: 2.1 },
      { dir: [-0.3, 1], len: 0.09, amp: 0.005, speed: 0.5, steep: 0.5, phase: 0.7 },
    ];
    const wave = gerstner(WAVES);
    const wv = { x: 0, y: 0, z: 0 };
    const MI = new THREE.Matrix4(), lp = V(0, 0, 0);
    const XL = -W2 + 0.012, XR = W2 - 0.012, ZB = -D + 0.012, ZF = -0.012, LIP = 0.22;
    // the far water banks up towards the back wall (a raked stage: the view looks down onto the sea, and the sea
    // fills the opening to its top, so no wall or sky shows behind it)
    const RAKE0 = -0.45, RISE = 0.82;
    // the folded boards stand at the left of the opening; the water keeps off them, as the tide's did
    const pinch = (z, f) => (f ? smooth(f.z0 - 0.17, f.z0 - 0.05, z) * (1 - smooth(f.z1 + 0.05, f.z1 + 0.12, z)) : 0);
    // Once folded the stack keeps settling by a millimetre or two (the touches on it relaxing), so the water's
    // edge there is fixed a little outside its rest (x1 about -0.83, z -0.40 to -0.01): the static form must
    // not drift with it after a wake.
    const REST = { x0: XL, x1: -0.79, z0: -0.44, z1: -0.005 };
    const xminAt = (z, f) => Math.max(Math.min(XR - 0.03, lerp(XL, (f ? f.x1 : XL) + 0.03, pinch(z, f))), lerp(XL, REST.x1, pinch(z, REST)));
    function writeSea(ct, gain, M0, live) {
      MI.copy(M0).invert();
      sea.write((i, j, u, v, out) => {
        // while the boards still stand across the whole opening the water's front waits behind them
        const f = kit.fold, zf = f ? lerp(ZF, Math.min(ZF, f.z0 - 0.015), smooth(XR - 0.12, XR - 0.06, f.x1)) : ZF;
        const z = lerp(ZB, zf, i / ROWS);
        const xm = xminAt(z, f), x = lerp(xm, XR, u);
        wave(x, z, ct, wv, gain);
        // the waves fade at the walls so the surface keeps inside them; at the front the water runs down to
        // the sill as more chop (no face: the last LIP of it slopes from the sea's level to the sill, waves
        // and all, so from the room it reads as water spilling over the lip)
        const edge = smooth(0, 0.06, Math.min(x - xm, XR - x, z - ZB));
        const ramp = smooth(zf - LIP, zf, z), fz = i === ROWS ? 0 : 1 - ramp;
        const r = smooth(RAKE0, ZB, z);
        out.set(x + wv.x * edge, Math.min(H2 - 0.015, Math.max(-H2 + 0.012, lerp(SEA, -H2 + 0.02, ramp) + RISE * r * r + wv.y * (1 - 0.35 * ramp))), z + wv.z * edge * fz);
        // foam: on the crests, and round the hull at the waterline, more as it drives
        lp.set(out.x, 0, out.z).applyMatrix4(MI);
        const e = Math.hypot(lp.x / 0.24, (lp.z + 0.02) / 0.86);
        // (white only where a crest breaks: the tops of the steepest, highest waves, so troughs stay dark)
        const crest = smooth(0.012, 0.03, wv.y), spill = smooth(0.25, 1, ramp) * smooth(-0.01, 0.02, wv.y);
        foam[i * C + j] = clamp01((crest * 0.85 + spill * 0.7) * gain + smooth(1.45, 0.95, e) * (0.35 + 0.65 * live));
      });
      sea.done();
      foamAttr.needsUpdate = true;
    }

    // ---- Rigging: strands off the stumps, the bowsprit and the yard. Each is [from, to | null, length,
    // radius]; a stay with `to` is made fast at both ends, a parted one hangs free.
    const RP = 7;
    const RIG = [
      { a: MASTS[0].top, b: SPRIT.b, len: 0.52, rad: 0.0045 },                 // the forestay, still fast
      { a: MASTS[1].top, b: null, len: 0.42, rad: 0.004, out: V(0.3, 0, 0.1) },  // a parted shroud, starboard
      { a: MASTS[1].top, b: hullPtC(0.3, -1), len: 0.5, rad: 0.004 },          // a shroud to the port rail
      { a: SPRIT.b, b: null, len: 0.38, rad: 0.0035, out: V(0, -0.2, 0.3) },     // trailing off the bowsprit
      { a: MASTS[2].top, b: null, len: 0.34, rad: 0.0035, out: V(-0.25, 0, -0.1) }, // off the mizzen
    ];
    function hullPtC(u, v) { return hullPt(u, v, V(0, 0, 0)); }
    const SAILS = [
      { a: D86 ? YARD.a.clone().lerp(YARD.b, 0.2) : V(-0.256, 0.264, 0.412), len: 0.26, w: 0.2 },
      { a: D86 ? YARD.a.clone().lerp(YARD.b, 0.7) : V(0.154, 0.225, 0.441), len: 0.3, w: 0.24 },
    ];
    const SP = 6;
    for (const s of RIG) { s.len *= K; s.rad *= K; }
    for (const s of SAILS) { s.len *= K; s.w *= K; }
    const NP = RIG.length * RP + SAILS.length * SP;
    const sim = makeXPBD(NP, { step: 1 / 120, warm: 0.8, damping: 0.03, gravity: [0, -3.2, 0] });
    RIG.forEach((s, k) => {
      const o = k * RP; s.o = o;
      for (let i = 0; i < RP - 1; i++) sim.distance(o + i, o + i + 1, s.len / (RP - 1));
      for (let i = 0; i < RP - 2; i++) sim.bend(o + i, o + i + 2, (2 * s.len) / (RP - 1) * 0.98, 2e-3);
      sim.w[o] = 0; if (s.b) sim.w[o + RP - 1] = 0;
    });
    SAILS.forEach((s, k) => {
      const o = RIG.length * RP + k * SP; s.o = o;
      for (let i = 0; i < SP - 1; i++) sim.distance(o + i, o + i + 1, s.len / (SP - 1));
      for (let i = 0; i < SP - 2; i++) sim.bend(o + i, o + i + 2, (2 * s.len) / (SP - 1) * 0.97, 5e-3);
      sim.w[o] = 0;
    });
    // the kinematic hang: a sagging line between a stay's ends, a free line hanging and drifting off the side
    const wa = V(0, 0, 0), wb = V(0, 0, 0), wo = V(0, 0, 0);
    function hang(Mx, X, stir) {
      for (const s of RIG) {
        wa.copy(s.a).applyMatrix4(Mx);
        if (s.b) wb.copy(s.b).applyMatrix4(Mx);
        else wb.copy(s.a).add(s.out).applyMatrix4(Mx).sub(wa).setY(0).normalize().multiplyScalar(s.len * 0.35).add(wa).setY(wa.y - s.len * 0.9);
        const chord = wa.distanceTo(wb), sag = s.b ? 0.35 * Math.sqrt(Math.max(0, s.len * s.len - chord * chord)) : 0;
        for (let i = 0; i < RP; i++) {
          const f = i / (RP - 1), q = 3 * (s.o + i);
          X[q] = lerp(wa.x, wb.x, f); X[q + 1] = lerp(wa.y, wb.y, f) - sag * 4 * f * (1 - f); X[q + 2] = lerp(wa.z, wb.z, f);
          if (stir) { X[q] += stir * f * Math.sin(stirT * 2.1 + s.o + f * 3); X[q + 2] += stir * f * Math.cos(stirT * 1.7 + s.o * 0.7 + f * 2); }
        }
      }
      for (const s of SAILS) {
        wa.copy(s.a).applyMatrix4(Mx);
        for (let i = 0; i < SP; i++) {
          const f = i / (SP - 1), q = 3 * (s.o + i);
          X[q] = wa.x; X[q + 1] = wa.y - s.len * f; X[q + 2] = wa.z + 0.02 * f;
          if (stir) { X[q] += 0.7 * stir * f * Math.sin(stirT * 2.6 + s.o + f * 4); X[q + 2] += 0.7 * stir * f * Math.cos(stirT * 2.2 + s.o + f * 3); }
        }
      }
      return X;
    }
    let stirT = 0;
    const KIN = new Float64Array(3 * NP), MT = new THREE.Matrix4();
    let simLive = 1, simPull = null;
    // the solver's pinned ends ride the ship where it is put, after it has been kept out of the calendar
    const posePinned = (tt, X) => { place(tt, simLive, simPull, MT); return hang(MT, X, 0); };
    const collide = (i, v) => kit.keepOut(v, 0.006);
    // Each line and sail has a wind of its own: a few gusts at its own times, from its own quarter of the ship,
    // so no two stream alike; and on the script's cued strikes one of them is snapped out by the jolt, a different
    // one each time (the parted shroud on the crack, the bowsprit's line on the slam, a sail on the thud...).
    // Velocities added in the solver's drive, on its own fixed step, so a replay gives the same frames.
    const FREE = [...RIG.map((s, k) => ({ o: s.o, n: RP, pinnedEnd: !!s.b })), ...SAILS.map((s) => ({ o: s.o, n: SP, pinnedEnd: false }))];
    FREE.forEach((f, k) => {
      f.gusts = Array.from({ length: 4 }, (_, g) => ({ at: 0.35 + 1.3 * g + 1.1 * r() + 0.27 * k, len: 0.35 + 0.4 * r(), amp: 1.4 + 1.6 * r() }));
      const a = 2 * Math.PI * r();
      f.dir = V(Math.cos(a), 0.35 * (r() - 0.3), Math.sin(a)).normalize();
    });
    const KICKS = [
      { at: 0.02, k: 1, v: V(0.9, 0.5, 0.2), sp: 8.5 },                  // the crack: the parted shroud whips out
      { at: 1.25, k: 3, v: V(0.1, 0.9, 0.5), sp: 8 },                   // the slam: the line off the bowsprit flies up
      { at: 2.93, k: RIG.length + 1, v: V(-0.3, 0.4, 0.9), sp: 11 },    // the thud: the main's rag bellies forward
      { at: 3.9, k: 4, v: V(-0.9, 0.4, -0.2), sp: 8.5 },                // the roll's snap: the mizzen line lashes out
      { at: 4.65, k: RIG.length, v: V(0.5, 0.6, 0.6), sp: 10.5 },       // the bow drops: the fore rag jumps
    ].map((o) => ({ ...o, v: o.v.normalize() }));
    const gd = V(0, 0, 0), FLUT = V(0, 0, 0).subVectors(YARD.b, YARD.a).normalize().add(V(0, 0, 0.6)).normalize();
    const drive = (tt) => {
      if (simLive <= 0) return;
      const h = 1 / 120, vv = sim.v;
      FREE.forEach((f) => {
        let g = 0;
        for (const u of f.gusts) { const x = (tt - u.at) / u.len; if (x > 0 && x < 1) g += u.amp * Math.sin(Math.PI * x) ** 2; }
        if (!g) return;
        gd.copy(f.dir).transformDirection(MT).multiplyScalar(g * h * simLive);
        for (let i = 1; i < f.n; i++) { const q = 3 * (f.o + i), e = f.pinnedEnd ? Math.sin(Math.PI * i / (f.n - 1)) : i / (f.n - 1); vv[q] += gd.x * e; vv[q + 1] += gd.y * e; vv[q + 2] += gd.z * e; }
      });
      // the rags flutter across the yard, each at its own rate (a torn sail luffing): a few millimetres
      SAILS.forEach((sl, k) => {
        const f = FREE[RIG.length + k], w = 2 * Math.PI * (3.4 + 0.7 * k), A = 0.006 * w * w * Math.sin(w * tt + 1.9 * k);
        gd.copy(FLUT).transformDirection(MT).multiplyScalar(A * h * simLive);
        for (let i = 1; i < f.n; i++) { const q = 3 * (f.o + i), e = i / (f.n - 1); vv[q] += gd.x * e; vv[q + 1] += gd.y * e; vv[q + 2] += gd.z * e; }
      });
      for (const o of KICKS) {
        if (tt < o.at || tt >= o.at + h) continue;
        const f = FREE[o.k];
        gd.copy(o.v).transformDirection(MT).multiplyScalar(o.sp * simLive);
        for (let i = 1; i < f.n; i++) { const q = 3 * (f.o + i), e = (f.pinnedEnd ? Math.sin(Math.PI * i / (f.n - 1)) : i / (f.n - 1)) ** 1.3; vv[q] += gd.x * e; vv[q + 1] += gd.y * e; vv[q + 2] += gd.z * e; }
      }
    };

    const ropes = makeStrands(kit, ropeMat, { count: RIG.length, rows: RP, radial: 4 });
    root.add(ropes.mesh);
    const RPTS = RIG.map(() => Array.from({ length: RP }, () => V(0, 0, 0)));
    const RRAD = RIG.map((s) => Array.from({ length: RP }, (_, i) => s.rad * (1 - 0.3 * (i / (RP - 1)) * (s.b ? 0 : 1))));
    const GP = RIG.map(() => Array.from({ length: RP }, () => V(0, 0, 0))), GRAD = RIG.map(() => new Array(RP).fill(0));
    // the sails: a ribbon each, its width laid along the yard, its foot torn
    const sailGeo = new THREE.BufferGeometry();
    const NC = D72 ? 5 : 2;   // vertices across the yard (D72: five, so the cloth bellies)
    const sailPos = new Float32Array(SAILS.length * SP * NC * 3), sailUV = [], sailIdx = [], sailNo = [];
    SAILS.forEach((s, k) => {
      const o = k * SP * NC;
      for (let i = 0; i < SP; i++) for (let c = 0; c < NC; c++) { sailUV.push(c / (NC - 1), i / (SP - 1)); sailNo.push(k); }
      for (let i = 0; i < SP - 1; i++) for (let c = 0; c < NC - 1; c++) { const a = o + NC * i + c; sailIdx.push(a, a + NC, a + 1, a + 1, a + NC, a + NC + 1); }
    });
    sailGeo.setAttribute('position', new THREE.BufferAttribute(sailPos, 3).setUsage(THREE.DynamicDrawUsage));
    sailGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sailUV, 2));
    sailGeo.setAttribute('sail', new THREE.Float32BufferAttribute(sailNo, 1));
    sailGeo.setIndex(sailIdx);
    const sailMesh = kit.mesh(sailGeo, sailMat);
    sailMesh.frustumCulled = false;
    root.add(sailMesh);
    const SPTS = SAILS.map(() => Array.from({ length: SP }, () => V(0, 0, 0)));
    const yardDir = V(0, 0, 0), sv = V(0, 0, 0), belly = V(0, 0, 0);

    // ---- Water shed off the bow as it rises: drops born on the forefoot over the lunge and the jolts
    const dropGeo = new THREE.SphereGeometry(1, D72 ? 8 : 6, D72 ? 6 : 4);
    if (D72) { const P = dropGeo.attributes.position; for (let k = 0; k < P.count; k++) { const y = P.getY(k), n = y > 0 ? 1 - 0.8 * y ** 1.5 : 1; P.setXYZ(k, P.getX(k) * n, y > 0 ? y * 1.5 : y, P.getZ(k) * n); } dropGeo.computeVertexNormals(); }   // a tail above, round below
    const ND = 36, dropMesh = kit.instanced(dropGeo, dropMat, ND);
    root.add(dropMesh);
    const DROPS = Array.from({ length: ND }, (_, k) => ({
      tb: k < 22 ? 2.5 + 0.5 * (k / 22) + 0.02 * r() : k < 30 ? 2.93 + 0.12 * r() : 4.65 + 0.15 * r(),
      u: 0.78 + 0.2 * r(), v: (r() < 0.5 ? -1 : 1) * (0.2 + 0.7 * r()), vy: 0.15 + 0.35 * r(), vs: 0.1 + 0.25 * r(), s: K * (0.004 + 0.005 * r()),
    }));
    const MD = new THREE.Matrix4(), dp = V(0, 0, 0), dn = V(0, 0, 0), dmx = new THREE.Matrix4(), qI = new THREE.Quaternion(), dsc = V(0, 0, 0);
    const PARK = new THREE.Matrix4().compose(V(0, SEA - 0.1, -0.6), qI, V(0, 0, 0));
    function writeDrops(ct, live) {
      for (let k = 0; k < ND; k++) {
        const o = DROPS[k], age = ct - o.tb;
        if (live <= 0 || age < 0 || age > 0.9) { dropMesh.setMatrixAt(k, PARK); continue; }
        placeAt(o.tb, live, null, MD);
        hullPt(o.u, o.v, dp).applyMatrix4(MD);
        dn.set(Math.sign(o.v) * o.vs, 0, 0).transformDirection(MD).multiplyScalar(o.vs);
        dp.x += dn.x * age; dp.z += dn.z * age; dp.y += o.vy * age - 0.5 * 3.2 * age * age;
        const gone = (dp.z < 0.02 && dp.y < SEA) || (dp.z >= 0.02 && dp.y < -H2 - 0.05) || (dp.z < 0.12 && dp.y < -H2 + 0.02);
        if (gone) { dropMesh.setMatrixAt(k, PARK); continue; }
        kit.keepOut(dp, o.s);
        const g = o.s * (0.65 + 0.35 * warp(dp));
        dmx.compose(dp, qI, dsc.set(g, g * (D72 ? 1.1 + 0.7 * clamp01(age * 3) : 1.4 + 2 * clamp01(age * 3)), g));
        dropMesh.setMatrixAt(k, dmx);
      }
      dropMesh.instanceMatrix.needsUpdate = true;
    }

    // ---- D118: the spirits. Seven small green ghosts that live on her deck (day10-spirits.js has their paths).
    // From the moment she comes out they leave the deck one by one and circle under her keel, each on its own
    // orbit, until she turns for home; then they climb back aboard and fade as she goes in. A head and a tail
    // each, all seven in one strand mesh. The tail is springs chasing the head's own path a moment behind, so it
    // trails through the turns and the climb, thinning to a wisp. Each is a small hot core (emissive, paler where
    // it faces the eye) inside a glow twice its size: a second strand mesh over the same points, added to what is
    // behind it, bright where its surface faces the eye and nothing at its edge, so it has no outline, and fading
    // down the tail. Their green is their own: constant, not greyed with the door, and it lights nothing.
    const D118 = D85 && chosen('D118'), D119 = D118 && chosen('D119');
    const SPN = SPIRITS.length, SNT = 8, LAG = 0.025, DROOP = 0.0035;
    const spirit = { mesh: null, at: null, cues: [] };
    let writeSpirits = () => {};
    if (D118) {
      // (the palette's green #3E8A6C came out mint, hue 153, and read as shards: a greener green of their own)
      const GREEN = '#28D45C', HOT = '#C4FFD0';
      const facing = dotN(normalView, positionView.normalize().negate()).abs().clamp(0, 1);
      const spGlow = uniform(1);   // DECK.glow on her deck, hovered (D119)
      const spMat = kit.mat('#000000', { rough: 1 });
      spMat.colorNode = color('#000000');
      spMat.emissiveNode = blendN(color(GREEN), color(HOT), facing.pow(2)).mul(spGlow.mul(1.4));
      const strands = makeStrands(kit, spMat, { count: SPN, rows: SNT, radial: 6 });
      strands.mesh.castShadow = false; strands.mesh.receiveShadow = false;
      root.add(strands.mesh);
      spirit.mesh = strands.mesh;
      const glowMat = kit.mat('#000000', { rough: 1, opacity: 0.999, side: 'double' });
      glowMat.blending = THREE.AdditiveBlending;
      glowMat.outputNode = vec4(color(GREEN).mul(facing.pow(2.5).mul(float(1).sub(smoothstep(0.25, 1, texUV().y).mul(0.55))).mul(spGlow.mul(0.85))), 1);
      const glow = makeStrands(kit, glowMat, { count: SPN, rows: SNT + 1, radial: 8 });
      glow.mesh.castShadow = false; glow.mesh.receiveShadow = false;
      root.add(glow.mesh);
      spirit.glow = glow.mesh;
      const paths = makeSpiritPaths({ sheer, Z0, LEN, HX });
      if (chosen('D120')) spirit.cues = paths.cues;
      // what they must keep clear of, in the ship's frame: the hull's table, the spars, tops, stays, lantern and
      // figurehead as capsules, the shroud panels as triangles (for the probe; the paths were laid out against it)
      const A3 = (v) => [v.x, v.y, v.z], upAt = (k, f) => A3(MASTS[k].base.clone().lerp(MASTS[k].top, f));
      const caps = [], cap = (a, b, rr) => caps.push({ a, b, r: rr }), tris = [];
      for (const m of MASTS) cap(A3(m.base), A3(m.head || m.top), 0.026);
      cap(A3(SPRIT.a), A3(SPRIT.b), 0.02); cap(A3(YARD.a), A3(YARD.b), 0.013);
      if (D84) {
        cap(A3(MAINYARD.a), A3(MAINYARD.b), 0.04); cap(A3(LATEEN.a), A3(LATEEN.b), 0.012);
        for (const [k, f] of [[0, 1.2], [1, 1.24]]) { const c = upAt(k, f); cap([c[0], c[1] - 0.007, c[2]], [c[0], c[1] + 0.007, c[2]], 0.053); }
        cap(upAt(1, 1.24), [0, 0.1, 0.4], 0.006); cap(upAt(2, 1.45), [0, 0.1, -0.12], 0.006); cap(upAt(0, 1.45), A3(SPRIT.a.clone().lerp(SPRIT.b, 0.55)), 0.006);
        for (const sd of [-1, 1]) { cap(upAt(1, 1.5), A3(hullPtC(0.27, sd)), 0.006); cap(upAt(0, 1.45), A3(hullPtC(0.6, sd)), 0.006); }
        cap(A3(MASTS[2].head), A3(LATEEN.b), 0.005); cap(A3(LATEEN.a), [0.1, sheer(0.3), -0.3], 0.005);
        for (const sd of [-1, 1]) for (const [ap, u0, u1] of [[upAt(0, 1.2), 0.62, 0.75], [upAt(1, 1.24), 0.37, 0.47], [upAt(2, 1.45), 0.05, 0.13]]) tris.push([ap, A3(hullPtC(u0, sd)), A3(hullPtC(u1, sd))]);
      }
      cap([0, sheer(0), Z0 - 0.02], [0, sheer(0) + 0.105, Z0 - 0.02], 0.022);   // the lantern and its post
      if (FIG) cap(A3(FIG[0]), A3(FIG[3]), 0.035);
      const clear = makeClearance({ half, keel, sheer, Z0, LEN, capsules: caps, tris });
      // the tail: row 0 caps the head, row 1 is the head, rows 2 on thin quickly to a wisp; each row's goal is the
      // head's path LAG later per row, hanging a little lower each row. That is the body, which the probes carry;
      // the core is drawn CORE of its radius, the glow a ball GHEAD of the head's radius (two more rows round its
      // front, away from the tail) and GTAIL of the tail's
      const taper = (rw) => (rw === 0 ? 0.15 : rw === 1 ? 1 : Math.pow(1 - (rw - 1) / (SNT - 1), 1.6) * 0.75);
      const CORE = 0.5, GHEAD = 1.7, GTAIL = 1.45;
      const OM = [];
      for (let i = 0; i < SPN; i++) for (let rw = 0; rw < SNT; rw++) for (let c = 0; c < 3; c++) OM.push(rw <= 1 ? 60 : lerp(30, 14, (rw - 2) / (SNT - 3)));
      const springs = makeSprings(SPN * SNT * 3, { omega: OM });
      const hq = { x: 0, y: 0, z: 0, phase: 0 };
      const rowY = (rw, cap = 1, droop = 1) => (rw === 0 ? 0.6 * HEAD * cap : -Math.max(0, rw - 1) * DROOP * droop);
      const goal = (tt, g) => {
        const c = clock(tt);
        for (let i = 0; i < SPN; i++) for (let rw = 0; rw < SNT; rw++) {
          paths.head(i, c - Math.max(0, rw - 1) * LAG, hq);
          const o = (i * SNT + rw) * 3;
          g[o] = hq.x; g[o + 1] = hq.y + rowY(rw); g[o + 2] = hq.z;
        }
      };
      const link = (rw) => (rw === 1 ? 0.6 * HEAD : 1.3 * HEAD), deckLink = (rw) => link(rw) * DECK.size;
      // on deck, hovered (D119), analytic: the rows on the deck spot's own drift a moment behind, DECK.size bigger,
      // the head risen over the rail with the wake (w) and bobbing more, the tail hanging DECK.droop longer
      const deckRows = (i, T, out, w) => {
        for (let rw = 0; rw < SNT; rw++) {
          paths.deck(i, T - Math.max(0, rw - 1) * LAG, hq, 0, w);
          out[rw].set(hq.x, hq.y + rowY(rw, DECK.size, DECK.droop), hq.z);
        }
        followLeader(out, deckLink, SNT, 1);
      };
      const PA = Array.from({ length: SNT }, () => V(0, 0, 0)), PB = Array.from({ length: SNT }, () => V(0, 0, 0)), PG = Array.from({ length: SNT }, () => V(0, 0, 0));
      const RG = new Float32Array(SNT), RC = new Float32Array(SNT), RW = new Float32Array(SNT + 1);
      const PC = Array.from({ length: SNT }, () => V(0, 0, 0)), PW = Array.from({ length: SNT + 1 }, () => V(0, 0, 0)), ax = V(0, 0, 0);
      // the probes: head and three points down the tail, root frame [x, y, z, r]; and every row kept for the
      // clearance probe, ship frame and root frame, with its radius in each
      const PROBE_ROWS = [1, 3, 5, 7];
      const spP = Array.from({ length: SPN }, () => PROBE_ROWS.map(() => [0, 0, 0, 0]));
      const shipRows = Array.from({ length: SPN * SNT }, () => [0, 0, 0, 0]), rootP = Array.from({ length: SPN * SNT }, () => [0, 0, 0, 0]);
      const seen = { ct: 0, gain: 0, on: false };
      spirit.at = (i) => spP[i];
      // D119: at rest they are seen only while the door is hovered, on deck, bobbing, coming up with the wake (wk)
      let stamp = NaN;
      writeSpirits = (t, ct, staticPose, fs, from, Mx, scale, gain, wokeNow) => {
        let X = null, wk = 0;
        if (staticPose) wk = D119 && wokeNow ? wokeNow.w : 0;
        else X = springs.advance(ct, goal);
        seen.ct = ct; seen.gain = gain; seen.on = !staticPose || wk > 0;
        strands.mesh.visible = glow.mesh.visible = seen.on;
        // how far into the deck's look (size and glow): all of it at rest, eased out of it on a replay from there
        const dk = staticPose ? 1 : from ? fs : 0, sz = lerp(1, DECK.size, dk);
        spGlow.value = lerp(1, DECK.glow, dk);
        // last frame's points become the velocity pass's "previous" once a frame (strands.js), so TRAA sees them move
        const now = staticPose ? (wokeNow ? wokeNow.t : 0) : t;
        if (seen.on && now !== stamp) { strands.begin(); glow.begin(); stamp = now; }
        for (let i = 0; i < SPN; i++) {
          let k;
          if (staticPose) { k = wk; deckRows(i, wokeNow ? wokeNow.t : 0, PA, wk); }
          else {
            for (let q = 0; q < SNT; q++) { const o = (i * SNT + q) * 3; PA[q].set(X[o], X[o + 1], X[o + 2]); }
            followLeader(PA, link, SNT, 1);
            k = paths.show(i, ct);
            // a replay from a woken door starts from the deck it showed, and eases out of it with the ship
            if (from) { deckRows(i, from.t + t, PB, from.w || 0); for (let q = 0; q < SNT; q++) PA[q].lerp(PB[q], fs); k = lerp(k, from.w || 0, fs); }
          }
          for (let q = 0; q < SNT; q++) {
            const g = warp(PG[q].copy(PA[q]).applyMatrix4(Mx)), rad = HEAD * taper(q) * k * sz;
            RG[q] = rad * scale * g;
            const a = shipRows[i * SNT + q], b = rootP[i * SNT + q];
            a[0] = PA[q].x; a[1] = PA[q].y; a[2] = PA[q].z; a[3] = rad;
            b[0] = PG[q].x; b[1] = PG[q].y; b[2] = PG[q].z; b[3] = RG[q];
          }
          if (seen.on) {
            // the front of the head: away from the tail (up, on her deck, where the tail hangs)
            ax.subVectors(PG[1], PG[2]); if (ax.lengthSq() < 1e-12) ax.subVectors(PG[0], PG[1]); ax.normalize();
            const rc = RG[1] * CORE, R = RG[1] * lerp(GHEAD, DECK.halo, dk);
            PC[0].copy(PG[1]).addScaledVector(ax, 0.8 * rc); RC[0] = 0.3 * rc;
            PW[0].copy(PG[1]).addScaledVector(ax, 0.966 * R); RW[0] = 0.26 * R;
            PW[1].copy(PG[1]).addScaledVector(ax, 0.64 * R); RW[1] = 0.77 * R;
            for (let q = 1; q < SNT; q++) { PC[q].copy(PG[q]); RC[q] = RG[q] * CORE; PW[q + 1].copy(PG[q]); RW[q + 1] = q === 1 ? R : RG[q] * GTAIL; }
            strands.set(i, PC, RC); glow.set(i, PW, RW);
          }
          PROBE_ROWS.forEach((q, j) => { const p = spP[i][j]; p[0] = PG[q].x; p[1] = PG[q].y; p[2] = PG[q].z; p[3] = RG[q]; });
        }
        if (seen.on) { strands.done(); glow.done(); }
      };
      // for the checks (day10-tmp, by hand): the least clearance of any row of any spirit that is there, from the
      // hull and rig (ship frame, less its radius), from the calendar's face (z1 0.096) where it is outside the
      // opening, and from the water's surface while it is behind the face (the highest wave within reach)
      const wq = { x: 0, y: 0, z: 0 };
      spirit.clearance = () => {
        if (!seen.on) return null;
        let hull = 1e9, face = 1e9, sea = 1e9;
        for (let j = 0; j < SPN * SNT; j++) {
          if (j % SNT === 0) continue;
          const a = shipRows[j], b = rootP[j];
          if (a[3] < 0.0003) continue;
          hull = Math.min(hull, clear(a[0], a[1], a[2]) - a[3]);
          const R = b[3];
          if (Math.abs(b[0]) > W2 - R || b[1] < -H2 + R || b[1] > H2 - R) face = Math.min(face, b[2] - R - 0.096);
          if (b[2] < 0.12) {
            const ramp = smooth(ZF - LIP, ZF, b[2]), rr = smooth(RAKE0, ZB, b[2]);
            let top = -1;
            for (const dx of [-0.08, -0.04, 0, 0.04, 0.08]) for (const dz of [-0.07, -0.035, 0, 0.035, 0.07]) { wave(b[0] + dx, b[2] + dz, seen.ct, wq, seen.gain); top = Math.max(top, wq.y); }
            sea = Math.min(sea, b[1] - R - (lerp(SEA, -H2 + 0.02, ramp) + RISE * rr * rr + top * (1 - 0.35 * ramp)));
          }
        }
        return { hull: +hull.toFixed(4), face: +face.toFixed(4), sea: +sea.toFixed(4) };
      };
    }

    // ---- The parts, for the motion lab: the hull (stern, middle, bow), the bowsprit, the stumps, each line of
    // rigging root to end, each sail head to foot
    const D31 = chosen('D31');
    const PR = [], qShip = new THREE.Quaternion(), pShip = V(0, 0, 0), sShip = V(0, 0, 0);
    const shipQ = () => [qShip.x, qShip.y, qShip.z, qShip.w];
    const keelP = [hullPtC(0.02, 0), hullPtC(0.5, 0), hullPtC(0.98, 0.0)];
    const hp = keelP.map(() => [0, 0, 0, 0.12 * K]);
    const sprP = [[0, 0, 0, 0.018], [0, 0, 0, 0.012]], mastP = MASTS.map(() => [0, 0, 0, 0.03]);
    const ropeP = RIG.map(() => Array.from({ length: RP }, () => [0, 0, 0, 0.005]));
    const sailP = SAILS.map((s) => Array.from({ length: SP }, () => [0, 0, 0, s.w / 2]));
    root.userData.parts = [
      { name: 'hull', group: 'ship', objects: [hull, inner], probe: () => hp },
      { name: 'bowsprit', group: 'ship', objects: [hull], probe: () => sprP },
      { name: 'stumps', group: 'ship', objects: [hull], probe: () => mastP },
      // (the lines and sails are measured in the ship's frame: they hang from it, so its turning is not theirs)
      ...RIG.map((s, k) => ({ name: `rigging ${k + 1}`, group: 'rigging', objects: [ropes.mesh], ...(D31 ? { frame: shipQ } : {}), probe: () => ropeP[k] })),
      ...SAILS.map((s, k) => ({ name: `sail ${k + 1}`, group: 'rigging', objects: [sailMesh], ...(D31 ? { frame: shipQ } : {}), probe: () => sailP[k] })),
      // D118: each spirit, head and tail
      ...(D118 ? SPIRITS.map((_, i) => ({ name: `spirit ${i + 1}`, group: 'spirits', objects: [spirit.mesh], probe: () => spirit.at(i) })) : []),
    ];
    // D31: the lines and rags hang from the ship; over its three lurches they move as its wake (scene seconds)
    if (D31) root.userData.wake = { groups: ['rigging'], at: [[0.3, 1.95], [2.4, 3.2], [4.35, 4.9]] };
    let probe = {};
    root.userData.probe = () => probe;

    // ---- Sound: the script's cues, one budget, as day 3
    const heard = { t: -1e9, ct: -1e9, last: {}, recent: [] };
    let nowT = 0;
    const cueAt = { bow: V(0, 0, 0), mid: V(0, 0, 0), stern: V(0, 0, 0) };
    function cue(name, o) {
      const last = heard.last[name];
      if (last !== undefined && nowT - last < 4 / 60 && nowT >= last) return;
      heard.last[name] = nowT;
      while (heard.recent.length && heard.recent[0] < nowT - 1) heard.recent.shift();
      if (heard.recent.length >= 7) return;
      heard.recent.push(nowT);
      kit.cue(name, o);
    }
    const scriptCue = (name, o) => cue(name, { p: cueAt[o.at] || cueAt.mid, strength: o.strength, bulk: 1 });

    // ---- Waking: it lifts and noses round towards the pointer
    const aim = kit.follow({ hold: 0.35, cut: 0.7, rate: 1.0 });
    let woke = null, lastPull = null;
    const replayPull = { lift: 0, yaw: 0, pitch: 0, stir: 0 };
    const at = V(0, 0, 0), at2 = V(0, 0, 0), gq = V(0, 0, 0);
    const bob = { p: 0, v: 0, at: -1 };

    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const live = staticPose ? 0 : Math.min(1 - M.ease.creep(s.settle), 1 - fs);
        fsNow = fs;
        if (staticPose && !woke) lastPull = null;
        let pull = woke;
        if (!woke && fs > 0 && lastPull && s.fromWake > 0) {
          pull = replayPull;
          pull.lift = lastPull.lift * fs; pull.yaw = lastPull.yaw * fs; pull.pitch = lastPull.pitch * fs; pull.stir = lastPull.stir * fs;
          stirT = lastPull.t;
        }
        const t = staticPose ? 0 : s.t, ct = clock(t);
        nowT = t;

        const Mx = place(ct, live, pull, MSH);
        const pushed = Math.hypot(PUSH[0], PUSH[1], PUSH[2]);
        writeBody(Mx);
        Mx.decompose(pShip, qShip, sShip);
        const gain = lerp(0.55, script.get('gain', ct), live);
        writeSea(staticPose ? 0 : ct, gain, Mx, live);

        // rigging and sails: the solver while live, blended into the kinematic hang as it settles
        hang(Mx, KIN, pull ? pull.stir : 0);
        let X = KIN;
        if (live > 0) {
          simLive = live; simPull = pull;
          X = sim.advance(ct, posePinned, drive, collide);
        }
        const mix = live;
        for (let k = 0; k < RIG.length; k++) {
          const P = RPTS[k], o = RIG[k].o;
          for (let i = 0; i < RP; i++) { const q = 3 * (o + i); P[i].set(lerp(KIN[q], X[q], mix), lerp(KIN[q + 1], X[q + 1], mix), lerp(KIN[q + 2], X[q + 2], mix)); }
          kit.keepOutChain(P, RRAD[k][0] + 0.016, RP, { from: 1, passes: 4 });
          const G = GP[k], GR = GRAD[k];
          for (let i = 0; i < RP; i++) { GR[i] = RRAD[k][i] * warp(G[i].copy(P[i])); const pp = ropeP[k][i]; pp[0] = G[i].x; pp[1] = G[i].y; pp[2] = G[i].z; }
          ropes.set(k, G, GR);
        }
        ropes.done();
        yardDir.copy(YARD.b).sub(YARD.a).transformDirection(Mx);
        SAILS.forEach((sl, k) => {
          const P = SPTS[k];
          for (let i = 0; i < SP; i++) { const q = 3 * (sl.o + i); P[i].set(lerp(KIN[q], X[q], mix), lerp(KIN[q + 1], X[q + 1], mix), lerp(KIN[q + 2], X[q + 2], mix)); }
          for (let i = 0; i < SP; i++) {
            const f = i / (SP - 1), w = sl.w * (1 - 0.45 * f) * (i === SP - 1 ? 0.6 + 0.4 * Math.sin(k * 3.1) : 1);
            // (D72) the cloth bellies off the plane of the yard and the fall, most in its middle, and creases
            if (NC > 2) belly.copy(P[Math.min(SP - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).cross(yardDir).normalize();
            for (let c = 0; c < NC; c++) {
              const side = c / (NC - 1);
              sv.copy(P[i]).addScaledVector(yardDir, (side - 0.5) * w + (i === SP - 1 ? -0.02 * side : 0));
              if (NC > 2) sv.addScaledVector(belly, w * (0.2 * Math.sin(Math.PI * side) * Math.sin(Math.PI * Math.min(1, 1.2 * f)) ** 0.7 + 0.03 * f * Math.sin(9 * side + 2.1 * i + 1.7 * k)));
              kit.keepOut(sv, 0.004);
              warp(sv);
              const q = ((k * SP + i) * NC + c) * 3;
              sailPos[q] = sv.x; sailPos[q + 1] = sv.y; sailPos[q + 2] = sv.z;
            }
            warp(at.copy(P[i]));
            const pp = sailP[k][i]; pp[0] = at.x; pp[1] = at.y; pp[2] = at.z;
          }
        });
        sailGeo.attributes.position.needsUpdate = true;
        sailGeo.computeVertexNormals();
        writeDrops(ct, live);
        writeSpirits(t, ct, staticPose, fs, !woke && fs > 0 && lastPull && s.fromWake > 0 ? lastPull : null, Mx, sShip.x, gain, woke);

        // probes and the cue points
        keelP.forEach((p, k) => { warp(at.copy(p).applyMatrix4(Mx)); hp[k][0] = at.x; hp[k][1] = at.y; hp[k][2] = at.z; });
        warp(at.copy(SPRIT.a).applyMatrix4(Mx)); sprP[0][0] = at.x; sprP[0][1] = at.y; sprP[0][2] = at.z;
        warp(at.copy(SPRIT.b).applyMatrix4(Mx)); sprP[1][0] = at.x; sprP[1][1] = at.y; sprP[1][2] = at.z;
        MASTS.forEach((m, k) => { warp(at.copy(m.top).applyMatrix4(Mx)); mastP[k][0] = at.x; mastP[k][1] = at.y; mastP[k][2] = at.z; });
        cueAt.bow.copy(keelP[2]).applyMatrix4(Mx); cueAt.mid.copy(keelP[1]).applyMatrix4(Mx); cueAt.stern.copy(keelP[0]).applyMatrix4(Mx);

        // the seas it throws slop over the folded boards; the hull grinds on the room's water as it drives
        if (!staticPose && live > 0) {
          const f = kit.fold, rough = live * script.get('sea', ct);
          if (f) kit.touch(at.set(f.x1, SEA + 0.03, 0.5 * (f.z0 + f.z1)), 0.35 * rough);
          if (kit.interior) kit.interior.touch(at2.copy(cueAt.stern), 0.5 * rough, 0.1);
        }

        const sound = !woke && !staticPose && s.settle < 1 && s.dt > 0 && t > heard.t;
        if (sound && heard.t > -1e8) script.cues(heard.ct, ct, scriptCue);
        // a splash each time the bow comes down onto a wave: at the bottom of each pitch, harder the faster it fell
        const pv = s.dt > 0 ? (SH.pitch - bob.p) / s.dt : 0;
        if (ct < bob.at) bob.at = -1;
        if (sound && heard.t > -1e8 && bob.v < -0.02 && pv >= 0 && live > 0.3 && ct - bob.at > 0.18 && (bob.at = ct)) cue('wet', { p: cueAt.bow, strength: Math.min(1, 0.45 + 2.5 * -bob.v), bulk: 1 });
        bob.p = SH.pitch; bob.v = pv;
        // D120: the spirits' moans and whistles, at the times their paths give, from where each one is (straight to
        // the kit: they are few and fixed, and must not use up the script's budget)
        if (sound && heard.t > -1e8) for (const e of spirit.cues) if (e.ct > heard.ct && e.ct <= ct) {
          const h = spirit.at(e.i)[0];
          kit.cue(e.name, { p: gq.set(h[0], h[1], h[2]), strength: e.s, bulk: 0.2 });
        }
        if (!woke) {
          if (t < heard.t || (heard.t <= -1e8 && !staticPose)) { heard.last = {}; heard.recent.length = 0; }
          heard.t = staticPose || s.settle >= 1 ? -1e9 : t;
          heard.ct = ct;
          probe = { ct, live, pushed, pushedBy: PUSH[3], pushV: [PUSH[0], PUSH[1], PUSH[2]], get spirits() { return spirit.clearance ? spirit.clearance() : null; } };
        }
      },

      // The static form re-posed with the pointer's pull: a lift, the bow lifting and turning to the pointer,
      // the rigging stirring.
      look(s) {
        const cx = S0.x, cz = S0.z;
        const px = Math.max(-W2, Math.min(W2, s.pointer.x)), pz = Math.max(-D, Math.min(0.4, -0.2 + s.pointer.y * 0.4));
        let yaw = Math.atan2(px - cx, pz - cz) - S0.yaw;
        while (yaw > Math.PI) yaw -= 2 * Math.PI;
        while (yaw < -Math.PI) yaw += 2 * Math.PI;
        const a = aim.update(Math.max(-0.16, Math.min(0.16, yaw * 0.25)), 0, s);
        const w = smooth(0.05, 1, s.wake);
        stirT = s.t;
        woke = { lift: 0.025 * w, yaw: a.yaw * w, pitch: 0.04 * w, stir: 0.03 * w, t: s.t, w: D119 ? w : 0 };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { lastPull = woke; woke = null; }
      },
    };
  },
};
