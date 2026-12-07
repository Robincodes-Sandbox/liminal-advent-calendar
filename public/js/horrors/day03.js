/* Day 3: the bouquet, rebuilt on the entity system (docs/ENTITY-SYSTEM.md). A red flower sits at the back of
 * the box, its outer petals parted into a loose rosette that turns slowly while it rests, one eye already
 * open in its mouth, watching. It crawls forward on its stem, then comes the rest of the way at once and
 * stops dead (jo-ha-kyu); the outer petals spring open hard in quick succession, throwing a puff of pollen
 * out of its heart, and the inner ring follows. Eleven green stalks unroll out of its heart, tip first,
 * each carrying an eye, some with a branchlet or two; the hinge side catches on the folded door, leans on
 * it, creeping (D122.3; its alt holds), and slips past. Once out, every stalk goes about its own business, no two neighbours at the same
 * thing, and the whole head looks about the room: the eyes go to the hinge side, across to the far wall,
 * up, and back to the viewer, each move rippling across the bouquet with the heads following their eyes a
 * beat late, while the flower itself jerks left and right on its stem. Then every head tilts to the same
 * wrong angle in one quick cut, the bud's eye draws its third lid across once, and it holds the angle while
 * the stalks go on about their business (D122.3; its alt stops everything dead for a quarter of a second
 * first). As it settles, the stalks coil and draw back in, the petals close to the rosette and the bud
 * withdraws.
 *
 * Robin's notes on round 6 (2026-12-05, voice notes 223307 and 233423, docs/TOMORROW-2026-12-06.md): "it needs
 * to kind of be looking around more", "the flower itself needs to be jerking left and right a bit", "a
 * little puff of pollen comes out as it opens ... more forceful ... it shoots out more", "a few little
 * branchlets", "in its inactive state, I want to see a few more petals and kind of rotating", "more
 * movement ... more realistic ... a bit too random", "much more luminous", "harder opening". What changed
 * for each: the look-about and the head's jerks are one written script of beats (entities/beats.js), so
 * they read as intent, and the sounds are keyed to them; the stalks' keyed actions and their yanks are
 * authored tables, not hashes; eight outer petals and six inner, on springs about twice as stiff as before;
 * a pollen burst at the first petal and a second shaken off at the dead stop; six branchlets; a glow from
 * each petal's heart and rim.
 *
 * Built from: one skinned rig for the petals (fourteen blades), one for the stalks and branchlets (rods),
 * one for the stem (a rod), the thorns and the pollen instanced, the eyes in makeEyes' two draws plus the
 * bud's own eye. Every surface is posed by moving bones; nothing is rewritten on the CPU but bone matrices.
 *
 * Static form: a half-open rosette of red petals on a short stem, a half-lidded eye in its mouth; the
 * rosette turns slowly on its axis (in the shader, so the posed form never changes).
 * Woken by the pointer: the bud leans after it and the outer petals part further; the eye holds its stare,
 * then in one cut turns to the pointer at the same wrong angle, lid a little wider. */
import { makeEye, makeEyes } from './eye.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSprings } from '../entities/spring.js';
import { makeChains } from '../entities/chains.js';
import { chosen } from '../entities/decisions.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Fn, uniform, positionLocal, positionPrevious, normalLocal, cos, sin, vec3, float, uv, color, dot, normalView, positionView, normalize, abs } from 'three/tsl';
import { time as tslTime, attribute as tAttr, fract as tFract, mix as tMix, smoothstep as tSmooth, mx_noise_float as tNoise, max as tMax, length as tLen, clamp as tClamp, step as tStep } from 'three/tsl';

const STALKS = 11;
const OUTER = 8, INNER = 6;
const CP = 12;             // control points per stalk
const SB = 16;             // bones down each stalk
const PB = 5;              // bones up each petal
const SU = 25;             // steps integrating a petal's midline (five a bone)
const THORNS = 7;
const POLLEN = 64;
const LAG = 0.08;          // how late the bud is behind the performance's clock, in seconds
const SLAG = 0.1;          // how late a stalk's thick end is behind its tip
const SPIN = 0.14;         // the resting rosette's turn, radians a second
const REST = 0.34;         // how far the outer petals stand open at rest (0 closed, 1 open)

export default {
  name: 'The bouquet',
  presentFor: 6.0,
  // a replay starts where the crawling bud passes the static form's place, so it carries on from there
  replayFrom: 0.55,

  build(kit) {
    const { THREE, PALETTE, smooth, clamp01, lerp, cavity, motion: M } = kit;
    const LUNGE = 1.3;      // the bud's crawl and lunge end here, with its dead stop and thud
    const OPEN = 0.78;      // the first outer petal springs
    const r = kit.rng(303);
    const root = new THREE.Group();
    const back = -cavity.d;
    // (Decision D40, Robin, voice note 2026-12-06-162956: "get rid of the eyes actually, just make them kind of
    // thin tentacles and pointy ends. Add maybe lots of variety in length and how they kind of flap around.
    // Maybe have a few glowing lights on the end that kind of pulse ... Really kind of thin and unnerving."
    // In force: no eye anywhere, the stalks are thin tentacles tapering to a point, each its own length and
    // its own way of moving, four of them carrying a small light on the tip that pulses on its own slow clock.
    // ?decide=D40:alt is day 3 as landed before, every stalk ending in an eye.)
    const TENT = chosen('D40');
    // (Decision D42, Robin, voice note 2026-12-06-175940: "this one, the green, I think it's really good, only
    // three times as big". In force: once the bud has stopped dead in the door, the whole head, petals,
    // receptacle, tentacles and their lights, swells to three times its size about the bud on a stiff spring,
    // and the bud is carried further out as it does, so the bouquet opens in front of the calendar and lies
    // over its face, never into it. In the settle it shrinks back before the bud goes in, so the static form is
    // as it was. ?decide=D42:alt is day 3 at its old size.)
    const BIG = chosen('D42');
    const GROW_TO = 3, GROW_OUT = 0.25;   // the size it swells to, and how far out the bud goes for each size
    // (Decision D43, same note: "a snowy scene inside ... a brighter way to put it". In force: the papered room is
    // drifted with snow, banked against the walls and half burying the chair, snow falling through it, and one
    // bare white bulb near the ceiling. No light is added: the bulb is its own glow, and what it casts is baked
    // into the snow's emission, falling off with distance and facing. The snow falls in its vertex shader on the
    // renderer's clock, and the frost creeps out to the door once the boards have folded past it, so the CPU sets
    // one uniform a frame and nothing more. ?decide=D43:alt is the room as it was.)
    const SNOW = chosen('D43');
    // (Decision D44, Robin, typed 6 Dec: "getting the appearance of the entities for 1-13 finalised", seen close up
    // with D40's "thin tentacles ... Really kind of thin and unnerving" at D42's three times the size. In force:
    // grown, the head is drawn three times as big but its tentacles only half again as thick, their roots twice,
    // so they stay thin, and the lights on their points grow by half again; the receptacle's face is pale flesh and
    // unprinted, so the closed bud's mouth no longer shows a dark pupil with a glint in it; the tentacles lose the
    // printed dots that grew into a grid; and at rest the outer petals' tips curl in less, so the rosette's edge is
    // their round ends, not eight straight folds. ?decide=D44:alt is day 3 as D42 and D43 left it.)
    const NEAR = chosen('D44');
    // Each tentacle: its length (against the eyed stalk's), how much its weight hangs it, how far and how fast
    // its two travelling bends swing (the stiff ones barely, the loose ones a lot), how hard and how fast its
    // thin end lashes (a wave run out along it, so the point trails the root), and whether it carries a light.
    //   len   droop  wave  rate  whip  wrate glow
    const TENTS = [
      [1.25, 0.12, 0.7, 0.8, 0.7, 0.55, 1],     // out of the bud's mouth, where its eye was
      [0.7, 0.3, 0.55, 0.7, 0.4, 0.8, 0],      // stiff, slow
      [1.0, 0.42, 1.5, 1.25, 1.2, 0.95, 0],    // loose, quick
      [1.45, 0.38, 0.9, 0.85, 0.85, 0.6, 1],   // the reacher, longest
      [0.45, 0.15, 1.25, 1.45, 1.35, 1.1, 0],  // short and twitchy
      [0.9, 0.1, 0.75, 0.95, 0.55, 0.7, 0],    // up and out at the viewer, held off the stem
      [0.26, 0.05, 1.5, 1.5, 0.35, 0.9, 1],    // a stub low in the cup with a light on it
      [0.5, 0.2, 1.0, 1.1, 1.0, 1.0, 0],
      [0.85, 0.95, 0.8, 0.6, 1.3, 0.5, 1],     // hangs over the sill, its light dangling
      [1.1, 0.8, 1.3, 0.75, 0.9, 0.65, 0],     // hangs further, swings wide
      [1.2, 0.3, 0.7, 0.9, 0.6, 0.75, 0],      // the hinge side, long enough to drag across the folded boards
    ];
    const BEAD = 0.016;   // the light on a tentacle's point, its radius

    // ---- Where everything is looked at from, in the horror's frame (fixed: the scene camera with this door open)
    const VIEW = new THREE.Vector3(5.8157, 0.3681, 16.1149);
    // (the targets are well out in the room, so a look swept from one to the next passes in front of the eyes,
    // never through them)
    const HINGE = [-4, 0.3, 2.0], RIGHT = [4.5, -0.3, 2.2], UP = [0.6, 4, 1.6], V = VIEW.toArray();

    // ---- The script: every beat of the head's looking about, its jerks, the yanks, the dead stop and the
    // tilt, on the performance's own clock (ct), with the sounds keyed to them.
    // (each yank: a stalk pulled sideways by nothing, [stalk, at, which way])
    const YANKS = [[3, 2.62, 1], [8, 3.28, -1], [5, 3.82, 1], [1, 4.38, -1]];
    const HOLD_AT = 4.7, HOLD = 0.25, TILT = HOLD_AT + 0.02;
    const script = makeBeats({
      init: { look: V, head: V, yaw: 0, tilt: 0 },
      beats: [
        { at: 0.16, cue: ['snap', { strength: 0.3, bulk: 0.3, at: 'eye' }] },
        { at: OPEN, cue: ['wet', { strength: 0.35, bulk: 0.2, at: 'bud' }] },
        { at: LUNGE + LAG, cue: ['thud', { strength: 0.85, bulk: 1, at: 'bud' }] },
        // the look about: to the hinge side, across, up, and back to the viewer (quick, smoothed saccades)
        // (the first two land with the head's jerks: the eyes are LAG behind their targets)
        { at: 2.45 - LAG, dur: 0.09, how: 'smooth', set: { look: HINGE } },
        { at: 3.12 - LAG, dur: 0.09, how: 'smooth', set: { look: RIGHT } },
        { at: 3.66, dur: 0.09, how: 'smooth', set: { look: UP } },
        { at: 4.18, dur: 0.09, how: 'smooth', set: { look: V } },
        // the heads follow their eyes a beat late, and turn rather than jump
        { at: 2.55, dur: 0.3, how: 'smooth', set: { head: HINGE } },
        { at: 3.22, dur: 0.3, how: 'smooth', set: { head: RIGHT } },
        { at: 3.76, dur: 0.3, how: 'smooth', set: { head: UP } },
        { at: 4.28, dur: 0.3, how: 'smooth', set: { head: V } },
        // the flower jerks its whole head left to the hinge side and then right, hard in and held, with the
        // first two looks; the eyes' own darts up and back are heard as they land
        { at: 2.45, dur: 0.08, how: 'strike', set: { yaw: -0.2 }, cue: ['snap', { strength: 0.45, bulk: 0.6, at: 'bud' }] },
        { at: 3.12, dur: 0.08, how: 'strike', set: { yaw: 0.17 }, cue: ['snap', { strength: 0.45, bulk: 0.6, at: 'bud' }] },
        { at: 3.66 + LAG, cue: ['tick', { strength: 0.3, bulk: 0.1, at: 'eye' }] },
        { at: 4.18, dur: 0.4, how: 'smooth', set: { yaw: 0 } },
        { at: 4.18 + LAG, cue: ['tick', { strength: 0.3, bulk: 0.1, at: 'eye' }] },
        ...YANKS.map(([i, at]) => ({ at, cue: ['snap', { strength: 0.35, bulk: 0.3, at: i }] })),
        { at: HOLD_AT, hold: HOLD },
        { at: TILT, dur: 0.035, how: 'smooth', set: { tilt: 1 }, cue: ['snap', { strength: 0.6, bulk: 0.5, at: 'eye' }] },
        { at: TILT + 0.12, cue: ['wet', { strength: 0.25, bulk: 0.05, at: 'eye', minor: true }] },
      ],
    });
    // D122.3 (Robin, 6 Dec, note 224128: "take away any of the freezes"): the clock runs on through the tilt, so
    // the stalks, the petals and the pollen never stop dead; everything after HOLD_AT comes HOLD sooner.
    // D122.3 alt: the clock stands for HOLD at HOLD_AT and everything holds dead still together
    const D122_3 = chosen('D122.3');
    const clock = D122_3 ? (t) => t : M.freeze(script.holds.map(([at, f]) => [at, f, 0]));
    const LK = [0, 0, 0];

    // ---- Materials. The petals glow from the heart and the rim (Robin: "much more luminous"); the glow is
    // emissive and fades as it greys, so it lights nothing. The inner petals are paler (`under`).
    // (D42: the head is drawn GS times as big about the bud; everything in it is posed at its own size)
    const head = new THREE.Group();
    root.add(head);
    const MAT = makeMaterials(kit);
    const petalMat = MAT.make('petal', PALETTE.red, { rough: 0.7, print: NEAR ? null : 'rows', printScale: 18, under: kit.blend(PALETTE.red, PALETTE.bone, 0.38), rim: 0.5 });
    // (D44: the outer petals' printed rows, kit.mat's own, fade out as the head grows: at three times they were
    // bold stripes. Not on the inner petals, as before.)
    const rowsK = uniform(1);
    if (NEAR) {
      const fy = tFract(uv().y.mul(18));
      petalMat.colorNode = tMix(petalMat.colorNode, vec3(1), tStep(0.35, fy).mul(tStep(fy, 0.62)).mul(0.16).mul(float(1).sub(tAttr('under', 'float'))).mul(rowsK));
    }
    const stalkMat = kit.mat(PALETTE.green, { rough: 0.6, print: NEAR && TENT ? null : 'dots', printScale: 26, under: kit.blend(PALETTE.green, PALETTE.bone, 0.3) });
    const stemMat = kit.mat(PALETTE.greenDark, { rough: 0.66, print: 'rows', printScale: 30, under: kit.blend(PALETTE.greenDark, PALETTE.green, 0.55) });
    const thornMat = kit.mat(PALETTE.green, { rough: 0.6 });
    // (D44: the receptacle's face, seen through the closed bud's mouth, is pale flesh; its sides and sepals dark)
    const budMat = NEAR ? kit.mat(kit.blend(PALETTE.greenDark, PALETTE.redDark, 0.3), { rough: 0.62, side: 'double', under: kit.blend(PALETTE.red, PALETTE.bone, 0.52) })
      : kit.mat(kit.blend(PALETTE.greenDark, PALETTE.redDark, 0.3), { rough: 0.62, print: 'dots', printScale: 34, side: 'double' });
    const lit = float(1).sub(kit.uniforms.grey);
    const rimOf = (p) => float(1).sub(abs(dot(normalView, normalize(positionView.negate())))).pow(p);
    // (blade uv: y runs from the petal's base to its tip)
    const heart = float(1).sub(uv().y).pow(1.5);
    petalMat.emissiveNode = color(kit.blend(PALETTE.red, PALETTE.amber, 0.45)).mul(heart.mul(0.55).add(rimOf(2).mul(0.5))).mul(lit);
    stalkMat.emissiveNode = color(kit.blend(PALETTE.green, PALETTE.bone, 0.35)).mul(rimOf(3).mul(0.3)).mul(lit);
    // (D44: the receptacle's face glows a little, as the petals' hearts do, so what shows between the closed
    // inner petals' tips is warm, not a black hole)
    if (NEAR) budMat.emissiveNode = color(kit.blend(PALETTE.red, PALETTE.amber, 0.45)).mul(tAttr('under', 'float').mul(0.35)).mul(lit);

    // ---- The petals: fourteen blades on one rig. A petal is a rose petal's outline, a narrow claw at the base,
    // widest past the middle, a broad round end, cupped towards its inner face with a fleshy keel at the base;
    // the cup is fixed and closing narrows it (the bones' scale across).
    const petalRig = makeRig(kit);
    const outline = (W) => (u) => { const PK = 0.6; return W * (u < PK ? 0.22 + 0.78 * Math.sin(0.5 * Math.PI * u / PK) : Math.sqrt(Math.max(0, 1 - ((u - PK) / (1 - PK)) ** 2))) + 0.004; };
    const cupZ = (W, cup, keel) => (u, v) => { const x = 2 * v - 1, w = outline(W)(u); return cup * w * x * x - keel * Math.pow(1 - u, 2.2) * Math.exp(-((x * w / (0.5 * W)) ** 2)); };
    const ORDER8 = [0, 4, 2, 6, 1, 5, 3, 7], ORDER6 = [0, 3, 1, 4, 2, 5];
    const petals = [];
    for (let i = 0; i < OUTER + INNER; i++) {
      const out = i < OUTER, j = out ? i : i - OUTER, n = out ? OUTER : INNER;
      const L = out ? 0.4 : 0.32, W = out ? 0.128 : 0.105, cup = out ? 0.42 : 0.5, keel = out ? 0.018 : 0.014;
      const width = outline(W);
      const bl = petalRig.blade(PB, { length: L, width, shape: cupZ(W, cup, keel), rows: 15, across: 8, under: () => (out ? 0 : 1) });
      const p = {
        bl, out, k: j, L, W, width, cup, a: ((j + (out ? 0 : 0.5)) / n) * Math.PI * 2 + 0.2,
        ring: out ? 0.075 : 0.05, bend: out ? 0.44 : 0.24, closedT: out ? 0.34 : 0.2, mouth: out ? 0.04 : NEAR ? 0.012 : 0.03,
        layer: out ? (j % 2 ? 0.016 : 0) : (j % 2 ? 0.01 : 0), wfC: out ? 0.7 : 0.74,
        open: out ? r.range(1.3, 1.4) : r.range(0.95, 1.1), curl: out ? r.range(0.75, 0.95) : r.range(0.5, 0.62),
        // (each springs on its own beat, the outer ring in quick succession through the lunge, then the inner)
        at: out ? OPEN + 0.062 * ORDER8[j] : LUNGE - 0.1 + 0.075 * ORDER6[j], seed: 80 + i,
        st: Array.from({ length: PB + 1 }, () => new THREE.Vector3()), base: new THREE.Vector3(), tip: new THREE.Vector3(), wf: 1,
      };
      p.scale = () => p.wf;
      // the closed petal's inward turn: the tip curl that brings its tip to the mouth (bisection, once)
      const reach = (c) => { let x = p.ring + p.layer; const dl = p.L / SU; for (let q = 0; q < SU; q++) { const um = (q + 0.5) / SU; x += dl * Math.sin(p.closedT + p.bend * um + c * Math.pow(um, 1.6)); } return x; };
      let lo = -4, hi = 0;
      for (let q = 0; q < 40; q++) { const mid = (lo + hi) / 2; if (reach(mid) > p.mouth + p.layer) hi = mid; else lo = mid; }
      p.closedC = (lo + hi) / 2;
      petals.push(p);
    }
    const petalSkin = petalRig.build(petalMat);
    petalSkin.name = 'petals';
    head.add(petalSkin);

    // The resting rosette turns (Robin: "a few more petals and kind of rotating"). A static form is posed once
    // and never again, so the turn is the shader's: after skinning, the petals rotate about the bud's axis by
    // `spinU`, which only runs while the bouquet rests. When it plays again the angle it stopped at is handed
    // to the bones (each petal's place round the bud), so nothing jumps; when it settles the bones go back to
    // their own and the shader carries on from there. Skinning has already written last frame's skinned
    // position into positionPrevious, so last frame's turn is applied to that, and TRAA sees the motion.
    const spinning = { on: false, at: 0 };
    const spinPrev = uniform(0), spinAt = uniform(new THREE.Vector3()), spinOn = uniform(0);
    const spinU = uniform(0).onFrameUpdate(function () {
      const now = performance.now() / 1000, dt = spinning.at ? Math.min(0.1, now - spinning.at) : 0;
      spinning.at = now;
      spinPrev.value = this.value;
      return spinning.on ? (this.value + dt * SPIN) % (2 * Math.PI) : this.value;
    });
    let spinOff = 0;
    const turned = (p, a) => { const c = cos(a), sn = sin(a), q = p.sub(spinAt); return vec3(q.x.mul(c).sub(q.y.mul(sn)), q.x.mul(sn).add(q.y.mul(c)), q.z).add(spinAt); };
    petalMat.positionNode = Fn(() => {
      const a = spinU.mul(spinOn), c = cos(a), sn = sin(a), n = normalLocal;
      normalLocal.assign(vec3(n.x.mul(c).sub(n.y.mul(sn)), n.x.mul(sn).add(n.y.mul(c)), n.z));
      positionPrevious.assign(turned(positionPrevious, spinPrev.mul(spinOn)));
      return turned(positionLocal, a);
    })();

    // ---- The receptacle: the fleshy swelling the petals grow from, with five sepals reflexed back down the
    // stem. One mesh, carried (and turned) by the bud.
    let budBase;
    {
      const rec = new THREE.SphereGeometry(1, 22, 14);
      const rp = rec.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), ph = Math.atan2(y, x);
        const lump = 1 + 0.07 * Math.cos(5 * ph + 0.2) * (1 - z * z) + 0.03 * Math.sin(11 * ph + 3 * z);
        rp.setXYZ(i, x * 0.09 * lump, y * 0.09 * lump, z * 0.07 - 0.035);
      }
      rec.computeVertexNormals();
      if (NEAR) rec.setAttribute('under', new THREE.Float32BufferAttribute(Array.from({ length: rp.count }, (_, i) => smooth(-0.35, 0.75, (rp.getZ(i) + 0.035) / 0.07)), 1));
      const parts = [rec];
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2 + 0.2 + Math.PI / OUTER, ra = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), ta = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
        const pos = [], idx = [], uvs = [], N = 10, Wd = 6;
        for (let i = 0; i <= N; i++) {
          const u = i / N, ang = 0.5 + 2.1 * Math.pow(u, 1.3);       // out from the receptacle, then curling back down the stem
          const w = 0.026 * Math.sin(Math.PI * Math.pow(u, 0.6)) * (1 - 0.6 * u) + 0.002;
          let cx = 0, cz = 0;
          for (let q = 0; q < i; q++) { const aa = 0.5 + 2.1 * Math.pow((q + 0.5) / N, 1.3); cx += Math.cos(aa - 0.5 + 0.2) * 0.012; cz += -Math.sin(aa - 0.5 + 0.2) * 0.012 * 0.9; }
          for (let j = 0; j <= Wd; j++) {
            const v = j / Wd * 2 - 1;
            const p = new THREE.Vector3().copy(ra).multiplyScalar(0.07 + cx).addScaledVector(ta, v * w);
            p.z = -0.035 + cz - v * v * w * 0.5 + 0.004 * Math.sin(ang);
            pos.push(p.x, p.y, p.z); uvs.push(j / Wd, u);
            if (i < N && j < Wd) { const a0 = i * (Wd + 1) + j, b0 = a0 + Wd + 1; idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.setIndex(idx); g.computeVertexNormals();
        if (NEAR) g.setAttribute('under', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1));
        parts.push(g);
      }
      budBase = kit.mesh(mergeGeometries(parts), budMat);
      budBase.frustumCulled = false;
      head.add(budBase);
    }

    // the paler underside, baked on a rod's skin as the side its bones' x is turned to (`toward`)
    const pale = (u, dd) => (dd.x > 0.25 ? 1 : dd.x > 0.05 ? (dd.x - 0.05) / 0.2 : 0);

    // ---- The stem from the back wall to the bud, paler underneath, and a few thorns.
    const stemR = (s) => lerp(0.06, 0.042, s);
    const stemRig = makeRig(kit, { radial: 12 });
    const stemRod = stemRig.rod(10, { radius: stemR, rings: 3, side: 12, cap: 'round', under: pale, toward: (T, u, o) => o.set(0, -1, 0.15) });
    const stemSkin = stemRig.build(stemMat);
    root.add(stemSkin);
    const stemPts = Array.from({ length: 5 }, () => new THREE.Vector3());
    const thornGeo = new THREE.ConeGeometry(0.011, 0.034, 6, 1); thornGeo.translate(0, 0.017, 0);
    const thornMesh = kit.instanced(thornGeo, thornMat, THORNS);
    thornMesh.frustumCulled = false;
    root.add(thornMesh);
    const thorns = Array.from({ length: THORNS }, (_, j) => ({ u: 0.22 + 0.6 * (j / (THORNS - 1)) + r.range(-0.03, 0.03), a: j * 2.4 + r.range(-0.3, 0.3), s: r.range(0.8, 1.2) }));

    // ---- Stalks, each ending in an eye. A bouquet held in a hand, not a burst: each stalk has a part in it.
    // Seen from the viewer: the screen angle it leans to (0 right, 90 up), how far it leans off the line
    // towards the viewer, its length, how hard the eye's weight bends it down, how far it splays from that
    // lean, how big its moves are, and how much of them go across the screen.
    //   az   off   len   droop splay amp  side
    const ROLE = [
      [90, 16, 0.95, 0.10, 0.5, 0.6, 0.5],     // the bud's own eye, up out of its tip
      [58, 44, 0.92, 0.22, 0.3, 1, 0.35],      // the sheaf, up and to the right, towards the viewer,
      [76, 36, 0.8, 0.18, 0.25, 1, 0.35],      // bunched nearly parallel where they leave the bud
      [30, 50, 1.1, 0.28, 0.4, 1, 0.45],       // the one that reaches out past the door
      [100, 42, 0.72, 0.22, 0.3, 1, 0.35],
      [44, 24, 0.66, 0.16, 0.25, 0.8, 0.35],   // nearly straight at the viewer
      [204, 20, 0.32, 0.04, 0.3, 0.5, 1],      // two short ones, low in the cup
      [330, 24, 0.28, 0.04, 0.3, 0.5, 1],
      [252, 48, 0.62, 0.75, 0.35, 0.7, 0.6],   // two that droop over the sill under the eye's weight
      [286, 40, 0.52, 0.6, 0.3, 0.7, 0.6],
      [172, 36, 0.72, 0.3, 0.6, 1, 0.6],       // the hinge side: catches on the folded boards
    ];
    const SLOT = ROLE.map((_, i) => i).sort((x, y) => ROLE[x][0] - ROLE[y][0]).reduce((o, i, q) => { o[i] = q; return o; }, []);
    // when each comes out, after the petals have opened: the stalks whose eyes end up side by side come out
    // most of a second apart, so the sheaf unrolls in two waves that interleave
    const DELAY = [1.15, 1.3, 1.7, 1.45, 1.6, 1.9, 1.4, 1.8, 1.5, 2.0, 1.75];
    // the branchlets: [stalk, where along it, which way round it, length]
    const BRANCH = [[1, 0.5, 0.8, 0.095], [3, 0.42, -1.3, 0.11], [4, 0.58, 2.3, 0.085], [5, 0.47, -0.5, 0.075], [8, 0.4, 1.7, 0.09], [2, 0.62, 3.0, 0.08]];

    const stalkRig = makeRig(kit, { radial: 8 });
    const stalks = [];
    for (let i = 0; i < STALKS; i++) {
      const a = (i / STALKS) * Math.PI * 2 + 0.3 * r.range(-0.15, 0.15);
      const thick = r.range(0.022, 0.028);
      const R0 = i === 0 ? 0.088 : r.range(0.062, 0.082);
      // (a tentacle has no eye: R is the light on its point where it has one, and nothing where it has not)
      const R = TENT ? (TENTS[i][6] ? BEAD : 0) : R0;
      // flesh: thick at the bud, tapering, then swelling into a socket the eye sits in (scaled with the eye
      // as it grows), so the eye is held, not stuck on a pin. The skin is built at full size; `girth` scales
      // each bone to the radius it has now.
      // (a tentacle: thin, its root a little flared, narrowing all the way to a point; a long one a little
      // thicker at the root, as it has more to carry)
      const th0 = TENT ? 0.0115 + 0.0062 * TENTS[i][0] : 0;
      const taper = TENT ? (s) => th0 * Math.pow(1 - s, 0.8) * (1 + 0.35 * Math.pow(1 - s, 5)) + 0.0011 : (s) => thick * (1.45 - 0.95 * s) + 0.003;
      const sock = TENT ? (s) => taper(s) : (s, rr) => { const w = smooth(0.8, 1, s); return taper(s) + (0.6 * rr - taper(s)) * w * Math.sqrt(w); };
      const k = {
        a, thick, R, taper, sock,
        seed: 31 + i * 7,
        catches: i === 10,
        delay: DELAY[i],
        T: r.range(0.95, 1.3),
        D: r.range(0.55, 0.8), t0: -r.range(0, 0.8),
        twist: r.range(-0.9, 0.9),
        fw: 0.3 + 0.2 * M.hash(i, 55), fw2: 0.25 + 0.2 * M.hash(i, 56), fF: 1.2 + 0.5 * M.hash(i, 57),
        ph3: 6.28 * M.hash(i, 59), ph4: 6.28 * M.hash(i, 61), ph5: 6.28 * M.hash(i, 63), ph6: 6.28 * M.hash(i, 65),
        pts: Array.from({ length: CP }, () => new THREE.Vector3()),
        pos: new THREE.Vector3(), face: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1),
        hid: false, held: false, gs: 1, gir: 1, yk: 0, grow: 0, g: 0,
        yanks: YANKS.filter(([s]) => s === i).map(([, at, dir]) => [at, dir]),
      };
      k.radius = (s) => sock(s, k.R * k.grow);
      const Ro = ROLE[i];
      k.az = Ro[0] * Math.PI / 180; k.off = Ro[1] * Math.PI / 180; k.len = Ro[2]; k.droop = Ro[3]; k.spread = Ro[4]; k.amp = Ro[5]; k.side = Ro[6];
      k.wa = 1; k.wf = 1; k.wh = 0; k.whF = 0; k.glow = false;
      if (TENT) { const Tn = TENTS[i]; k.len = Tn[0]; k.droop = Tn[1]; k.wa = Tn[2]; k.wf = Tn[3]; k.wh = Tn[4]; k.whF = Tn[5]; k.glow = !!Tn[6]; }
      k.twist = (SLOT[i] % 2 ? 1 : -1) * Math.max(0.4, Math.abs(k.twist)) * Ro[6];   // neighbours curl their tips in opposite planes
      k.rad0 = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      k.ax = new THREE.Vector3(0, 0, 1); k.rad = k.rad0.clone(); k.tang = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0); k.yd = k.tang.clone();
      k.axL = new THREE.Vector3(); k.radL = new THREE.Vector3();
      k.sS = (M.hash(i, 81) < 0.5 ? -1 : 1) * (1.2 + 0.8 * M.hash(i, 83)); k.sTw = 1.2 * (M.hash(i, 85) - 0.5);
      // the hinge side unrolls early, while the bud is still crawling, so it is inside the box when the bud
      // lunges and drags across the folded boards
      if (k.catches) { k.delay -= 1.2; k.T = 1.1; }
      k.start = k.delay - 0.2;
      // underside: towards the bouquet's axis and down
      k.rod = stalkRig.rod(SB, { radius: (s) => sock(s, R), rings: 2, side: 8, cap: TENT ? 'point' : 'round', under: pale,
        toward: (T, u, o) => o.set(-k.rad.x * 0.6, -k.rad.y * 0.6 - 0.8, 0) });
      k.girth = (u) => (k.hid ? 1e-3 : k.radius(u) / sock(u, R) * lerp(1, k.gir, smooth(0.15, 0.45, u)) * thinAt(u));
      stalks.push(k);
    }
    const branches = BRANCH.map(([i, u, a, len], j) => {
      const b = { i, u, a, len, ph: 1.3 * j + 0.4, f: 0.7 + 0.13 * j, grow: 0,
        pts: Array.from({ length: 4 }, () => new THREE.Vector3()),
        rod: stalkRig.rod(3, { radius: TENT ? (s) => 0.0052 * (1 - 0.85 * s) + 0.001 : (s) => 0.0095 * (1 - 0.7 * s) + 0.002, rings: 2, side: 6, cap: 'point', capLen: 0.6, under: () => 0 }) };
      b.girth = () => Math.max(1e-3, b.grow * thinAt(1));
      return b;
    });
    const stalkSkin = stalkRig.build(stalkMat);
    stalkSkin.name = 'stalks';
    head.add(stalkSkin);

    // each petal flinches with the stalk nearest it round the bud
    for (const p of petals) {
      let best = 9;
      for (let i = 1; i < STALKS; i++) { const dd = Math.abs(Math.atan2(Math.sin(p.a - stalks[i].az), Math.cos(p.a - stalks[i].az))); if (dd < best) { best = dd; p.near = i; } }
    }

    // ---- Eyes: the bud's own at full detail with its third lid (eye.js makeEye), the rest in makeEyes' two
    // draws. Lids of the stalks' own green skin.
    const skin = kit.shade(PALETTE.green, 0.08);
    const budEye = TENT ? null : makeEye(kit, { radius: stalks[0].R, pupil: 'slit', seed: 40, detail: 1, membrane: true, inner: 1, palette: { skin } });
    if (budEye) head.add(budEye.group);
    const crowd = TENT ? null : makeEyes(kit, STALKS - 1, { pupil: 'slit', seed: 43, palette: { skin } });
    if (crowd) { crowd.group.traverse((o) => { o.frustumCulled = false; }); head.add(crowd.group); }

    // ---- The lights on the tentacles' points (D40): a small bead each, emissive only (no light is added at run
    // time), pulsing on its own slow clock, never in step with another: a slow swell and a quicker fall, the
    // bead swelling a little with it. A brighter, quicker pulse while woken.
    const beadGeo = new THREE.IcosahedronGeometry(1, 2);
    const GLOWC = '#CFF7D6';
    const beads = stalks.filter((k) => k.glow).map((k, n) => {
      const pu = uniform(0);
      const m = kit.mat(kit.blend(PALETTE.green, PALETTE.bone, 0.55), { rough: 0.4 });
      m.emissiveNode = color(GLOWC).mul(pu.mul(1.5).add(0.12)).mul(lit);
      m.positionNode = positionLocal.mul(pu.mul(0.28).add(0.86));
      const mesh = new THREE.Mesh(beadGeo, m);
      mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.visible = false;
      head.add(mesh);
      return { k, pu, mesh, per: [2.6, 1.9, 3.1, 2.25][n], ph: [0.2, 2.3, 4.1, 1.2][n] };
    });
    let glowT = 0;
    const pulseOf = (b, x) => { const f = ((x / b.per + b.ph / 6.283) % 1 + 1) % 1; return f < 0.62 ? smooth(0, 0.62, f) ** 1.5 : 1 - smooth(0.62, 1, f); };

    const v = new THREE.Vector3(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Yax = new THREE.Vector3(0, 1, 0);
    const bud = new THREE.Vector3(), budIn = new THREE.Vector3(), rad = new THREE.Vector3(), tang = new THREE.Vector3(), zA = new THREE.Vector3();
    const by = new THREE.Vector3(), bz = new THREE.Vector3(), g = new THREE.Vector3(), m4 = new THREE.Matrix4(), qY = new THREE.Quaternion();
    const STILL_BUD = new THREE.Vector3(0.0, -0.06, -0.62);
    const ACROSS = Array.from({ length: PB }, () => tang);
    // (D42: the head's points are posed at the bouquet's own size and drawn GS times as big about the bud, so
    // each is kept out of the calendar where it is drawn, with its clearance drawn as big; `drawn` is where a
    // head point is drawn)
    let GS = 1;
    const kq = new THREE.Vector3(), kd = new THREE.Vector3();
    const keepH = (p, rr, press) => {
      if (GS === 1) return kit.keepOut(p, rr, press);
      kq.copy(p).sub(bud).multiplyScalar(GS).add(bud);
      // (swelling carries a point that trails the bud back past the face; beside the opening it is still in
      // front of the calendar, so it rests on the face: keepOut alone takes anything behind the face to be in
      // the box and threw a tentacle's point in from 0.8 to the lip, 37 to 120 px in a frame)
      if (kq.z < 0 && (Math.abs(kq.x) > cavity.w / 2 || Math.abs(kq.y) > cavity.h / 2)) kq.z = 0;
      kit.keepOut(kq, rr * GS, press);
      return p.copy(kq).sub(bud).divideScalar(GS).add(bud);
    };
    const drawn = (p, o) => (GS === 1 ? o.copy(p) : o.copy(p).sub(bud).multiplyScalar(GS).add(bud));
    const DP = (p, rr) => (GS === 1 ? [p.x, p.y, p.z, rr] : [bud.x + GS * (p.x - bud.x), bud.y + GS * (p.y - bud.y), bud.z + GS * (p.z - bud.z), rr * GS]);
    // the stem near the bud thickens with the head, so a bouquet three times the size is not on a thread
    const stemGirth = (u) => 1 + (GS - 1) * 0.55 * u * u;
    // (D44: how much of the head's size a tentacle's girth takes, along it: at three times, twice at the root and
    // half again from a third of the way out; the lights on the points half again)
    const THIN = NEAR && TENT;
    const thinAt = (u) => (!THIN || GS === 1 ? 1 : (1 + (GS - 1) * lerp(0.5, 0.25, smooth(0, 0.3, u))) / GS);

    // Pose one petal: its hinge angle at the base (theta), how far its tip has peeled back (curl, radians at the
    // tip, growing along it) and how closed it is (cl: narrower, alternate petals a layer further out), turned
    // with the head's yaw (qY). Its bones stand on stations along the integrated midline.
    function placePetal(p, theta, curl, at, cl) {
      const pa = p.a + spinOff;
      rad.set(Math.cos(pa), Math.sin(pa), 0).applyQuaternion(qY);
      tang.set(Math.sin(pa), -Math.cos(pa), 0).applyQuaternion(qY);           // -t, so (x, y, z) stays right-handed
      zA.copy(Z).applyQuaternion(qY);
      by.copy(zA).multiplyScalar(Math.cos(theta)).addScaledVector(rad, Math.sin(theta));
      bz.copy(zA).multiplyScalar(Math.sin(theta)).addScaledVector(rad, -Math.cos(theta));
      v.copy(at).addScaledVector(rad, p.ring + cl * p.layer);
      p.base.copy(v);
      p.wf = lerp(1, p.wfC, cl);
      const dl = p.L / SU, per = SU / PB;
      let cy = 0, cz = 0;
      for (let i = 0; i <= SU; i++) {
        if (i % per === 0) p.st[i / per].copy(v).addScaledVector(by, cy).addScaledVector(bz, cz);
        if (i < SU) { const um = (i + 0.5) / SU, am = p.bend * um + curl * Math.pow(um, 1.6); cy += dl * Math.cos(am); cz -= dl * Math.sin(am); }
      }
      p.bl.set(p.st, ACROSS, p.scale);
      p.tip.copy(p.st[PB]);
    }
    // How far the petal's outer part (its edges and midline, cup included) is into the boards, as kit.keepOut
    // would push it.
    const PS = [-1, -0.5, 0, 0.5, 1], PR = 0.008, pq = new THREE.Vector3(), pT = new THREE.Vector3(), pN = new THREE.Vector3();
    function petalInto(p) {
      let worst = 0;
      // (every third of a bone, not only at the bones: towards the tip the edge swells out between them)
      for (let n = 3 * 2; n <= 3 * PB; n++) {
        const i = Math.min(PB - 1, n / 3 | 0), f = n / 3 - i, u = n / (3 * PB);
        const w = p.width(u) * p.wf, ez = p.cup * p.width(u);
        pT.copy(p.st[i + 1]).sub(p.st[i]).normalize();
        pN.crossVectors(tang, pT);
        for (const s of PS) {   // (across the blade as well as its edges: a board's corner can poke through between them)
          pq.lerpVectors(p.st[i], p.st[i + 1], f).addScaledVector(tang, s * w).addScaledVector(pN, s * s * ez);
          const x = pq.x, y = pq.y, z = pq.z;
          keepH(pq, PR, 0);
          worst = Math.max(worst, Math.hypot(pq.x - x, pq.y - y, pq.z - z));
        }
      }
      return worst;
    }
    // how open the resting rosette can stand and still clear the boards at every angle of its turn (and with
    // the waking's lift): found once, the first time the static form is posed
    let restK = -1;
    // (how far the resting petals' tips have uncurled, for how far they stand open; D44: further, so the
    // rosette's edge is the petals' round ends)
    const RC = NEAR ? 1.7 : 0.8;
    function fitRest() {
      const fits = (f) => {
        for (let n = 0; n < 24; n++) {
          spinOff = (n / 24) * Math.PI * 2;
          for (const p of petals) if (p.out) {
            placePetal(p, lerp(p.closedT, p.open, f) + 0.2, lerp(p.closedC, p.curl, Math.min(1, RC * f)) + 0.08, STILL_BUD, 1 - smooth(0, 0.6, f));
            if (petalInto(p) > 1e-4) return false;
          }
        }
        return true;
      };
      qY.identity();
      if (fits(REST)) restK = REST;
      else { let lo = 0, hi = REST; for (let n = 0; n < 8; n++) { const f = 0.5 * (lo + hi); if (fits(f)) lo = f; else hi = f; } restK = lo; }
      spinOff = 0;
    }

    // ---- Pollen (Robin: "a little puff of pollen comes out as it opens ... more forceful ... it shoots out
    // more"): a burst blown out of the bud's heart as the first petals spring, and a smaller one shaken off at
    // the dead stop. Each grain flies out fast, slows in the air, sinks a little and shrinks away. A pure
    // function of the bud's time. Too small to cast a shadow.
    const pollen = kit.instanced(new THREE.IcosahedronGeometry(0.0085, 0), kit.mat('#F0CF58', { rough: 0.9, emissive: 0.9, glow: '#FFE07A' }), POLLEN);
    pollen.castShadow = false; pollen.receiveShadow = false; pollen.frustumCulled = false; pollen.visible = false;
    root.add(pollen);
    const grains = Array.from({ length: POLLEN }, (_, j) => {
      const late = j >= 46;
      return { t0: late ? LUNGE + r.range(0, 0.05) : OPEN + r.range(0, 0.1), sp: r.range(0.7, 1.5) * (late ? 0.55 : 1), life: r.range(1.1, 1.9),
        late, sz: r.range(0.55, 1.3), ph: r.range(0, 6.28), dir: new THREE.Vector3(r.range(-1, 1), r.range(-0.4, 0.95), r.range(0.7, 1.2)).normalize() };
    });
    const pAt = new THREE.Vector3(), pS = new THREE.Vector3(), pQ = new THREE.Quaternion();
    function writePollen(tb, live, staticPose) {
      let any = false;
      for (let j = 0; j < POLLEN; j++) {
        const gr = grains[j], age = tb - gr.t0;
        let sz = 0;
        if (!staticPose && live > 0 && age > 0 && age < gr.life) {
          budAt(gr.t0, 1, pAt); pAt.z += 0.06;
          pAt.addScaledVector(gr.dir, gr.sp * 0.42 * (1 - Math.exp(-age * 7)) * (gr.late ? GS : 1));
          pAt.x += 0.02 * Math.sin(gr.ph + age * 2.3) * age;
          pAt.y += -0.06 * age * age + 0.012 * Math.sin(gr.ph * 1.7 + age * 3.1);
          kit.keepOut(pAt, GS === 1 ? 0.01 : Math.max(0.01, 0.0085 * gr.sz * GS), 0);
          sz = gr.sz * GS * smooth(0, 0.02, age) * (1 - smooth(gr.life * 0.45, gr.life, age)) * live;
        }
        if (sz > 1e-3) any = true; else pAt.copy(bud);
        pS.setScalar(Math.max(sz, 1e-4));
        m4.compose(pAt, pQ, pS);
        pollen.setMatrixAt(j, m4);
      }
      pollen.visible = any;
      pollen.instanceMatrix.needsUpdate = true;
    }

    // Waking (look): set while the static form is re-posed with the pointer's pull added.
    let woke = null;
    let pull = null, lastPull = null;
    const replayPull = { wake: 0, lean: 0, at: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, w: 0 };
    const eyeAim = kit.follow({ hold: 0.6, cut: 0.8, rate: 0.9 });
    const lagged = new THREE.Vector3(), T = new THREE.Vector3();
    const yawOf = (u) => Math.atan2(u.x, u.z), pitchOf = (u) => Math.asin(Math.max(-1, Math.min(1, u.y)));

    // ---- Motion (docs/MOTION.md). The bud is the body: it crawls, lunges and stops dead, late, with a slow
    // heave under it. Each stalk point is on its own late time (the thick end later than the tip), and each
    // stalk's shape is drawn by integrating its curvature from the bud, a hydrostat: a coil rolling in from the
    // tip, two slow travelling bends, the loose end flapping, a temporary elbow, the tip's own small clock, a
    // sweep round, and its length; radius goes as 1/sqrt(stretch).
    //            ext   curl  sweep lift  flap fetch
    const ACTS = {
      reach: [1.18, 0.05, 0, 0.25, 0, 0], withdraw: [0.74, 0.62, 0, -0.1, 0, 0], curl: [0.95, 1.0, 0, 0.1, 0, 0],
      uncurl: [1.05, -0.3, 0, 0.15, 0, 0], flap: [1.0, 0.15, 0, 0.2, 1, 0], sweep: [1.0, 0.3, 1, 0.05, 0, 0],
      fetch: [0.92, 0.05, 0, 0.12, 0, 1], hold: [0.98, 0.12, 0, 0, 0, 0],
    };
    const NEUTRAL = [1, 0, 0, 0, 0, 0];
    const ORDER = ['reach', 'curl', 'flap', 'hold', 'uncurl', 'sweep', 'withdraw', 'fetch'];
    // A stalk's key j is written, not drawn: neighbours round the bouquet (slots q and q + 1) are 5 apart in the
    // order, so never the same when their keys line up; a sweep goes the way its slot says, alternating.
    const keyOf = (q, j, o) => {
      const A = ACTS[ORDER[(((3 * j + 5 * q) % 8) + 8) % 8]];
      o[0] = A[0]; o[1] = A[1]; o[2] = A[2] * (((q + j) & 1) ? 0.35 : -0.35); o[3] = A[3]; o[4] = A[4]; o[5] = A[5];
      return o;
    };
    const K0 = [0, 0, 0, 0, 0, 0], K1 = [0, 0, 0, 0, 0, 0], K2 = [0, 0, 0, 0, 0, 0], K3 = [0, 0, 0, 0, 0, 0];
    function actsAt(k, i, tau, o) {
      const x = (tau - k.t0) / k.D, j = Math.floor(x), f = x - j;
      const q = SLOT[i]; keyOf(q, j - 1, K0); keyOf(q, j, K1); keyOf(q, j + 1, K2); keyOf(q, j + 2, K3);
      for (let n = 0; n < 6; n++) {
        const a = K0[n], b = K1[n], c = K2[n], dd = K3[n];
        o[n] = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - dd) * f * f + (3 * b - a - 3 * c + dd) * f * f * f);
      }
      o[4] = Math.max(0, o[4]); o[5] = Math.max(0, o[5]);
      return o;
    }
    const KAP = [0, 0];
    function curvature(k, sN, OUT, tau, A) {
      const c = A[1], front = 1 - 0.75 * Math.min(1, Math.abs(c)), curl = c * (9 / OUT) * smooth(front, 1, sN);
      const cw = Math.cos(k.twist), sw = Math.sin(k.twist);
      let kt = curl * cw, kp = curl * sw;
      kt += k.wa * (1.1 / OUT) * (0.3 + sN) * Math.sin(6.283 * (1.2 * sN - k.wf * k.fw * tau) + k.ph3);
      kp += k.wa * (0.8 / OUT) * (0.3 + sN) * Math.sin(6.283 * (1.0 * sN - k.wf * k.fw2 * tau) + k.ph6);
      kp += A[4] * (6 / OUT) * smooth(0.35, 1, sN) * Math.sin(6.283 * (k.wf * k.fF * tau - 0.8 * sN) + k.ph4);
      kt -= A[5] * (2.0 / (0.115 * OUT)) * Math.exp(-(((sN - 0.42) / 0.065) ** 2));
      if (TENT) {
        // the thin end lashes: a bend run out along the outer half towards the point, so the point is always
        // behind the root's move, in its own plane, on its own clock; and at the tilt every point hooks the
        // same way at once
        const wv = (2.6 / OUT) * k.wh * smooth(0.45, 1, sN);
        kp += wv * Math.sin(6.283 * (k.whF * tau - 1.3 * sN) + k.ph5);
        kt += 0.45 * wv * Math.sin(6.283 * (0.61 * k.whF * tau - 1.1 * sN) + k.ph3);
        kt += ST.tilt * (3.2 / OUT) * smooth(0.7, 1, sN);
      } else {
        const tq = 0.6 * Math.sin(6.283 * 1.1 * tau + k.ph5) + 0.4 * Math.sin(6.283 * 1.7 * tau + k.ph3);
        kp += (1.6 / OUT) * tq * smooth(0.78, 1, sN);
      }
      // a gentle S: bent one way near the bud and back the other way further out
      const sc = (k.sS / OUT) * Math.cos(Math.PI * sN);
      kt += sc * Math.cos(k.sTw); kp += sc * Math.sin(k.sTw);
      KAP[0] = kt; KAP[1] = kp;
    }

    // the bud at time tb: crawl, lunge and dead stop (jo-ha-kyu, the crawl carried on under the break so it
    // never sags to a halt before it lunges), with the body's heave on top
    const jhk = (x) => { x = clamp01(x); if (x < 0.55) return 0.2 * (x / 0.55); const k = (x - 0.55) / 0.45; return 0.2 + 0.1636 * k + 0.6364 * k * k * k; };
    // the bouquet's size (D42): its own until the bud has stopped dead in the door, then three times it on a
    // stiff spring (starting from rest, so nothing jumps), and its own again in the first half of the settle,
    // before the bud goes back in
    const rise = (x) => { if (x <= 0) return 0; const w = 6.5, z = 0.7, wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * x); return 1 - e * (Math.cos(wd * x) + (z * w / wd) * Math.sin(wd * x)); };
    const sizeAt = (tb, live) => (BIG ? 1 + (GROW_TO - 1) * rise(tb - LUNGE - 0.04) * smooth(0.5, 0.92, live) : 1);
    function budAt(tb, live, o) {
      const u = tb <= 0 ? 0 : jhk(tb / LUNGE);
      o.set(0.05, -0.04, lerp(-0.82, 0.42, u));
      // (and carried further out as it swells, so the bigger head is in front of the calendar)
      if (BIG) o.z += GROW_OUT * (sizeAt(tb, live) - 1);
      o.x += live * 0.03 * (M.heave(tb, 5, 2.3) - 0.5);
      o.y += live * 0.026 * (M.heave(tb, 6, 3.1) - 0.5);
      o.z += live * 0.024 * (M.heave(tb, 7, 2.7) - 0.5);
      o.lerp(STILL_BUD, 1 - live);
      if (pull) {
        // the bud leans a little towards the pointer
        T.set(pull.at.x - o.x, pull.at.y - o.y, 0);
        const l = T.length();
        if (l > 1e-4) o.addScaledVector(T, (Math.min(l, 0.5) / l) * 0.06 * pull.lean);
        o.z += 0.025 * pull.wake;
      }
      return u;
    }

    // The hinge side's unrolling, caught on the boards: it slows into them from 0.36 and creeps on at an eighth
    // of its pace while the length behind it piles up, then slips past quickly, with its scrape and snap, and
    // runs on at its own pace from 0.84 (D122.3). Its alt reaches 0.42, holds there and slips past in a few frames.
    const C0 = 0.36, C1 = 0.46, CR = 0.12, CS = 0.72, CE = 0.84;
    const CL = CS - (C1 - 0.44 * (C1 - C0) + CR * (CS - C1)), CM = -(1 - CR) * (CE - CS) / CL;
    const catchAt = D122_3 ? (s) => {
      if (s <= C0 || s >= CE) return s;
      if (s <= C1) { const u = (s - C0) / (C1 - C0); return s - (1 - CR) * (C1 - C0) * (u * u * u - u * u * u * u / 2); }
      if (s <= CS) return C1 - 0.44 * (C1 - C0) + CR * (s - C1);
      const w = (s - CS) / (CE - CS);
      return s - CL * (1 - (3 * w * w - 2 * w * w * w) - CM * (w * w * w - 2 * w * w + w));
    } : (s) => (s <= 0.42 ? s : s <= 0.72 ? 0.42 : s - 0.3 * (1 - smooth(0, 1, (s - 0.72) / 0.1)));
    // how hard the boards hold it (1 at the catch, 0.4 off it): eased in and out with the creep (D122.3), a flag (alt)
    const catchPress = (s) => (D122_3 ? smooth(0, 1, (s - C0) / (C1 - C0)) * (1 - smooth(0, 1, (s - CS) / (CE - CS))) : s >= 0.42 && s <= 0.72 ? 1 : 0);
    // A yank from the script, smeared: the pull lands over eight frames, most of it on the first two, holds,
    // and eases back.
    const YW = [14, 8, 5, 3, 2, 2, 1, 1];
    const yankOne = (dt) => (dt < 0 ? 0 : dt < 0.05 ? M.steps(dt / 0.05, 2) : dt < 0.19 ? 1 : 1 - clamp01((dt - 0.19) / 0.8));
    const yankS = (k, t) => {
      let s = 0;
      for (const [at, dir] of k.yanks) for (let j = 0; j < 8; j++) s += YW[j] * dir * 0.85 * yankOne(t - j / 60 - at);
      return s / 36;
    };

    // Each stalk's own character, laid over the keyed actions once it is out, so no two move alike: the bud's
    // eye bobs, one scans left and right with its eye going ahead of it, the reacher pushes out much further,
    // holds, recoils and pushes again, two coil and uncoil their tips, the one straight at the viewer nods and
    // cocks its head, the two low ones rise to peer over the cup, the two drooping ones swing like pendulums;
    // the hinge side keeps to its feeling along the boards. [ext, curl, sweep, lift]; NaN leaves the key's.
    const CHAR = ['bob', 'scan', 'coil', 'push', 'coil', 'cock', 'peer', 'peer', 'sway', 'sway', null];
    const CW = [0.5, 0.85, 0.7, 0.9, 0.7, 0.75, 0.8, 0.8, 0.8, 0.8, 0];
    // (the scanner sweeps through the middle of the sheaf, across three others and the stem: while the stalks
    // wrap round each other, D13, it rides over the one it meets and lies across it, and the stem, on screen,
    // so it sweeps half as far; as approved it passes through them and sweeps the full 0.62)
    const SCAN = chosen('D13') ? 0.31 : 0.62;
    const dwell = (x) => { const y = Math.sin(x); return y * (1.5 - 0.5 * y * y); };
    const PUSH = [[0, 0], [0.55, 1], [1.3, 0.92], [1.48, -0.3], [2.0, -0.2], [2.5, 1], [9, 1]];
    const RECOIL = 3;
    let pushSide = 0;
    const pushAt = (x) => {
      pushSide = 0;
      if (x <= 0) return 0;
      for (let j = 1; j < PUSH.length; j++) if (x < PUSH[j][0]) {
        const [a, va] = PUSH[j - 1], [b, vb] = PUSH[j], f = (x - a) / (b - a);
        if (j === RECOIL) pushSide = M.ease.lunge(f);
        else if (j === RECOIL + 1) pushSide = 1 - f * f * (3 - 2 * f);
        return lerp(va, vb, j === RECOIL ? M.ease.lunge(f) : f * f * (3 - 2 * f));
      }
      return 1;
    };
    const CH = [0, 0, 0, 0];
    function character(k, i, tau) {
      const kind = CHAR[i], x = Math.max(0, tau - k.delay - 0.5 * k.T), ph = k.ph4;
      CH[0] = NaN; CH[1] = NaN; CH[2] = NaN; CH[3] = NaN;
      if (kind === 'bob') CH[3] = 0.25 * Math.sin(6.283 * 0.55 * x + ph);
      else if (kind === 'scan') { CH[2] = (SCAN / k.side) * dwell(6.283 * 0.4 * x + ph); CH[0] = 1.05; }
      else if (kind === 'push') { const pv = pushAt(x); CH[0] = 1 + 0.42 * pv; CH[1] = 0.05 - 0.6 * Math.min(0, pv); CH[3] = 0.2 * pv; CH[2] = (-0.6 / k.side) * pushSide; }
      else if (kind === 'coil') { const c = Math.sin(6.283 * 0.42 * x + ph); CH[1] = 0.6 + 0.95 * c; CH[0] = 1 - 0.1 * c; }
      else if (kind === 'cock') { CH[0] = 1.08 + 0.2 * Math.sin(6.283 * 0.3 * x + ph); CH[3] = 0.1 * Math.sin(6.283 * 0.62 * x + ph); CH[2] = 0; }
      else if (kind === 'peer') { const rr = 0.5 + 0.5 * Math.sin(6.283 * 0.36 * x + ph - 1.57); CH[3] = 0.55 * rr; CH[0] = 1 + 0.25 * rr; CH[1] = 1.3 * rr - 0.2; }
      else if (kind === 'sway') { const w = Math.sin(6.283 * (i % 2 ? 0.27 : 0.34) * x + ph); CH[2] = (0.5 / k.side) * w; CH[3] = 0.35 * w * w; CH[1] = 0.9 * w * w - 0.1; }
      return kind ? CW[i] * smooth(0, 0.6, x) : 0;
    }
    // where its eye looks while it does it, on top of the script's target: [yaw, roll, how much of the head
    // stays on its stalk rather than turning to the target]
    const CG = [0, 0, 0];
    const COCK = [0.35, -0.75, 0.6, -0.55], COCK_T = 0.8;
    const cockN = (k, tau) => Math.floor(Math.max(0, tau - k.delay - 0.5 * k.T) / COCK_T);
    function charGaze(k, i, tau) {
      const kind = CHAR[i], x = Math.max(0, tau - k.delay - 0.5 * k.T), ph = k.ph4, w = smooth(0, 0.6, x);
      CG[0] = 0; CG[1] = 0; CG[2] = 0;
      if (kind === 'scan') { CG[0] = 0.35 * dwell(6.283 * 0.4 * (x + 0.15) + ph) * w; CG[2] = 0.45 * w; }
      else if (kind === 'cock') CG[1] = COCK[Math.floor(x / COCK_T) % 4] * w;
      else if (kind === 'sway') { CG[0] = -0.2 * Math.sin(6.283 * (i % 2 ? 0.27 : 0.34) * x + ph) * w; CG[2] = 0.3 * w; }
      return CG;
    }

    // One stalk point c, into out. Each point is on its own late time. The head's jerk turns each stalk's root
    // with the bud and bends it; the tip, held up by its eye's weight, does not swing with it.
    const A = [0, 0, 0, 0, 0, 0], Bp = new THREE.Vector3(), dv = new THREE.Vector3();
    const ST = { g: 0, Lv: 0, Lfull: 1, spread: 0, ext: 1, tilt: 0 };
    function stalkState(k, i, ct, live) {
      let gr = clamp01((ct - k.delay) / k.T);
      ST.s = gr;
      if (k.catches) gr = catchAt(gr);
      ST.g = gr;
      const ub = jhk(ct / LUNGE), feel = k.catches ? 1 - clamp01((ub - 0.15) / 0.5) : 0;
      actsAt(k, i, ct, A);
      const cw = character(k, i, ct);
      if (cw > 0) for (let n = 0; n < 4; n++) if (CH[n] === CH[n]) A[n] = lerp(A[n], CH[n], cw);
      const act = smooth(0.55, 1, gr) * live * k.amp;
      for (let n = 0; n < 6; n++) A[n] = lerp(NEUTRAL[n], A[n], act);
      // still unrolling: the tip is coiled and uncoils as it comes
      A[1] = lerp(0.9, A[1], smooth(0.3, 1, gr));
      ST.ext = A[0];
      ST.Lfull = k.len * A[0] * (1 + 0.25 * feel);
      const sL = i === 0 ? 0.33 : 0.08;
      ST.Lv = lerp(sL, lerp(sL, ST.Lfull, gr), live) * (pull && i === 0 ? 1 + 0.07 * pull.wake : 1);
      const tl = script.get('tilt', ct) * live;
      ST.tilt = tl;
      ST.spread = lerp(i === 0 ? 0 : 0.2, lerp(lerp(0.2, k.spread, smooth(0, 0.3, gr)), 1.2, feel * Math.min(1, gr * 4)) + 0.1 * tl, live);
    }
    function stalkPoint(k, i, c, ctNow, live, out) {
      const u = c / (CP - 1), w = Math.pow(1 - u, 1.1) * smooth(0, 0.5, k.g || 0);
      const ct = ctNow - SLAG * w;
      budAt(ct, live, Bp);
      stalkState(k, i, ct, live);
      const Lv = ST.Lv, OUT = Math.max(ST.Lfull, Lv), sc = u * Lv;
      const k0 = (lerp(0.9, 0.15, live) * ST.spread) / Math.max(0.05, Lv);
      let th = lerp(0.35 * ST.spread, 0.3 * ST.spread + 0.4 * A[3], live), ph = live * A[2] * k.side;
      const dro = live * k.droop * ST.g;
      const n = Math.max(2, Math.ceil(sc / 0.025)), ds = sc / n;
      out.copy(Bp).addScaledVector(k.rad, i === 0 ? 0.015 * live : 0.02);
      for (let s = 0; s < n; s++) {
        const sN = ((s + 0.5) * ds + OUT - Lv) / OUT;
        curvature(k, sN, OUT, ct, A);
        th += (k0 + live * KAP[0]) * ds * 0.5; ph += live * KAP[1] * k.side * ds * 0.5;
        const cp = Math.cos(ph);
        dv.copy(k.ax).multiplyScalar(Math.cos(th) * cp).addScaledVector(k.rad, Math.sin(th) * cp).addScaledVector(k.tang, Math.sin(ph));
        if (dro > 0) {
          const f = Math.min(1, ((s + 0.5) * ds) / Math.max(1e-3, Lv)), cA = Math.max(-1, Math.min(1, -dv.y)), al = Math.acos(cA);
          const al2 = Math.max(0, al - dro * f * (2 - f));
          if (al > 1e-4) { const k1 = Math.sin(al2) / Math.sin(al); dv.y += cA; dv.multiplyScalar(k1); dv.y -= Math.cos(al2); }
        }
        out.addScaledVector(dv, ds);
        th += (k0 + live * KAP[0]) * ds * 0.5; ph += live * KAP[1] * k.side * ds * 0.5;
      }
      const yk = live > 0 ? yankS(k, ct) : 0;
      out.addScaledVector(k.yd, yk * 0.15 * u * u * live);
      out.y -= 0.07 * u * u * live * ST.g * Lv;
      // the head's jerk left or right drags the sheaf round after it: softened over a tenth of a second (the
      // stalks have weight), each point on its own late time, the tips turning a little less than the roots
      const yw = live * 0.8 * (script.get('yaw', ct) + script.get('yaw', ct - 0.05) + script.get('yaw', ct - 0.1)) / 3 * (1 - 0.5 * u);
      if (yw !== 0) { const cy = Math.cos(yw), sy = Math.sin(yw), x = out.x - Bp.x, z = out.z - Bp.z; out.x = Bp.x + x * cy + z * sy; out.z = Bp.z - x * sy + z * cy; }
      if (c === CP - 1) { k.yk = yk; k.g = ST.g; k.gs = ST.s; k.gir = lerp(1, 1 / Math.sqrt(Math.max(0.6, ST.ext)), live); }
      return out;
    }

    // Silhouette (docs/MOTION.md): two stalks whose edges run alongside each other on screen read as one
    // shape. Where the gap between their outlines falls inside a few pixels, both are eased apart sideways just
    // past it. Measured as the camera sees it, from the stalks' outer halves and against the stem below the bud.
    const PX = Math.tan(13 * Math.PI / 180) / 400, BAND = 5.6 * PX, EPS = 2.5 * PX;
    const vF = new THREE.Vector3(), vR = new THREE.Vector3(), vU = new THREE.Vector3(), vT = new THREE.Vector3();
    const scr = (p, o) => { if (GS === 1) vT.copy(p).sub(VIEW); else vT.copy(p).sub(bud).multiplyScalar(GS).add(bud).sub(VIEW); const z = Math.max(1e-3, vT.dot(vF)); o[0] = vT.dot(vR) / z; o[1] = vT.dot(vU) / z; o[2] = z; return o; };
    const sA = [0, 0, 0], sB = [0, 0, 0], sC = [0, 0, 0], sD = [0, 0, 0];
    function segGap(a0, a1, b0, b1, out) {
      const ux = a1[0] - a0[0], uy = a1[1] - a0[1], vx = b1[0] - b0[0], vy = b1[1] - b0[1], wx = a0[0] - b0[0], wy = a0[1] - b0[1];
      const Aa = ux * ux + uy * uy, Bq = ux * vx + uy * vy, C = vx * vx + vy * vy, D = ux * wx + uy * wy, E = vx * wx + vy * wy, den = Aa * C - Bq * Bq;
      let sc = den > 1e-14 ? clamp01((Bq * E - C * D) / den) : 0, tc = C > 1e-14 ? (Bq * sc + E) / C : 0;
      if (tc < 0) { tc = 0; sc = Aa > 1e-14 ? clamp01(-D / Aa) : 0; } else if (tc > 1) { tc = 1; sc = Aa > 1e-14 ? clamp01((Bq - D) / Aa) : 0; }
      const dx = wx + sc * ux - tc * vx, dy = wy + sc * uy - tc * vy, dd = Math.hypot(dx, dy);
      out[0] = dd; out[1] = sc; out[2] = tc; out[3] = dd > 1e-12 ? dx / dd : 1; out[4] = dd > 1e-12 ? dy / dd : 0;
      return out;
    }
    const gapOut = [0, 0, 0, 0, 0], sideW = new THREE.Vector3(), hv = new THREE.Vector3();
    const rStalk = (k, c) => k.radius(c / (CP - 1)) * (c / (CP - 1) > 0.25 ? k.gir : 1);
    // (a stalk is eased aside by bending it from the bud: the point that touched moves the whole way, the tip
    // with it, the root not at all, so the push never kinks it and moves smoothly as the touching point slides)
    // (the bend is a swell: the root still, the touching point the whole way, the tip only a third of it, so
    // easing two stalks apart parts them where they met and barely swings the heads)
    const easeW = (at, q) => { at = Math.min(at, CP - 1.5); return smooth(0, at, q) * (1 - 0.65 * smooth(at, CP - 1, q)); };
    function push(k, c, s, nx, ny, z, amt) {
      sideW.copy(vR).multiplyScalar(nx * z * amt).addScaledVector(vU, ny * z * amt).divideScalar(GS);
      const at = c + s;
      for (let q = 1; q < CP; q++) k.pts[q].addScaledVector(sideW, easeW(at, q));
      k.eW += amt; k.eA += amt * at;
    }
    const orient = (p, qq, rr) => Math.sign((qq[0] - p[0]) * (rr[1] - p[1]) - (qq[1] - p[1]) * (rr[0] - p[0]));
    function crossing(a, b) {
      const H = CP >> 1;
      for (let x = H; x < CP - 1; x++) for (let y = H; y < CP - 1; y++) {
        scr(a.pts[x], sA); scr(a.pts[x + 1], sB); scr(b.pts[y], sC); scr(b.pts[y + 1], sD);
        if (orient(sA, sB, sC) * orient(sA, sB, sD) < 0 && orient(sC, sD, sA) * orient(sC, sD, sB) < 0) return true;
      }
      return false;
    }
    vF.set(4.3775, 0.0328, 11.5397).sub(VIEW).normalize(); vR.crossVectors(vF, Yax).normalize(); vU.crossVectors(vR, vF);
    for (const k of stalks) {
      const sx = Math.cos(k.az), sy = Math.sin(k.az);
      hv.copy(vR).multiplyScalar(sx).addScaledVector(vU, sy);
      k.axL.copy(vF).negate().multiplyScalar(Math.cos(k.off)).addScaledVector(hv, Math.sin(k.off)).normalize();
      k.radL.copy(hv).addScaledVector(k.axL, -hv.dot(k.axL)).normalize();
    }
    const was = stalks.map(() => stalks.map(() => false)), kept = stalks.map(() => Array.from({ length: CP }, () => new THREE.Vector3()));
    // (the easing is a goal, and each stalk follows it on one critically damped spring: its tip's offset and
    // where along it the push bends from, so a stalk slides aside over a few frames, never in one)
    const easeSp = makeSprings(STALKS * 4, { omega: 22 }), easeG = new Float64Array(STALKS * 4);
    const easeGoal = (tt, g) => g.set(easeG);
    function apart(t, live) {
      for (let i = 0; i < STALKS; i++) { stalks[i].eW = 0; stalks[i].eA = 0; for (let c = 0; c < CP; c++) kept[i][c].copy(stalks[i].pts[c]); for (let j = i + 1; j < STALKS; j++) was[i][j] = crossing(stalks[i], stalks[j]); }
      easeApart(live);
      for (let i = 0; i < STALKS; i++) for (let j = i + 1; j < STALKS; j++) {
        if (stalks[i].hid || stalks[j].hid || was[i][j] || !crossing(stalks[i], stalks[j])) continue;
        for (let c = 0; c < CP; c++) { stalks[i].pts[c].copy(kept[i][c]); stalks[j].pts[c].copy(kept[j][c]); }
        stalks[i].eW = stalks[j].eW = 0;
      }
      for (let i = 0; i < STALKS; i++) {
        const k = stalks[i], o = 4 * i;
        if (k.eW > 0) { hv.copy(k.pts[CP - 1]).sub(kept[i][CP - 1]); easeG[o] = hv.x; easeG[o + 1] = hv.y; easeG[o + 2] = hv.z; easeG[o + 3] = k.eA / k.eW; }
        else { easeG[o] = easeG[o + 1] = easeG[o + 2] = 0; }
        for (let c = 0; c < CP; c++) k.pts[c].copy(kept[i][c]);
      }
      const x = easeSp.advance(t, easeGoal);
      for (let i = 0; i < STALKS; i++) {
        const k = stalks[i], o = 4 * i, at = Math.max(1, x[o + 3]);
        if (k.hid) continue;
        for (let q = 1; q < CP; q++) { const w = easeW(at, q); k.pts[q].x += x[o] * w; k.pts[q].y += x[o + 1] * w; k.pts[q].z += x[o + 2] * w; }
      }
    }
    // The stalks in three dimensions (Robin, voice note 2026-12-06-112246: "the stalks overlap ... they kind of
    // clip through each other ... they can kind of be curving around each other"): each stalk is a chain of its
    // control points and its eye (a sphere on the tip), the stem an obstacle, and makeChains bends whichever is
    // freer at the contact round the other. They leave the bud's heart together, so contacts within the heart
    // are left to it: a capsule from the roots' middle to the bud, 0.13 round (the first eye, R 0.088, sits in
    // it, with room for a root) and never narrower than the roots are spread. The margin, the iterations and
    // the carry are what tools/chains.mjs needed to read no stalk inside another at any frame, at every frame
    // step from 1/20 to 1/120 s, with no stalk jumping when the contacts let go after the hold (a carry of 0.08
    // let the offsets drop 19% a frame there and stalk 3 jumped 13 px at 5.0 s).
    // (Decision D13: in force, Robin's 112246 ask; ?decide=D13:alt is day 3 as he approved it on 6 Dec, the
    // stalks passing through each other where their paths meet)
    const WRAP = chosen('D13');
    const MARGIN = 0.010;
    const budHeart = new THREE.Vector3(), HEART = 0.13, budCollar = { c: budHeart, c2: bud, r: HEART };
    const chainSet = makeChains({ margin: MARGIN, iterations: 12, tip: 0.5, collar: budCollar, ramp: 0.04, carry: 0.12 });
    for (const k of stalks) {
      k.chain = chainSet.add({ pts: k.pts, radius: (c) => rStalk(k, c), give: (c) => smooth(0, CP, c),
        head: TENT && !k.glow ? null : { radius: () => k.R * k.grow, ahead: () => k.R * k.grow * (TENT ? 0.35 : 0.72) } });
      k.chain.k = k;
    }
    // (the stem as the head sees it, D42: where it is drawn, brought to the head's own size)
    const stemH = stemPts.map(() => new THREE.Vector3());
    chainSet.add({ pts: stemH, radius: (c) => stemR(c / (stemH.length - 1)) * stemGirth(c / (stemH.length - 1)) / GS, give: () => 0 });
    const dsE = new THREE.Vector3(), dsQ = new THREE.Vector3();
    const distSeg = (p, a, b) => { dsE.subVectors(b, a); const L = dsE.lengthSq(), u = L > 1e-12 ? clamp01(dsQ.subVectors(p, a).dot(dsE) / L) : 0; return dsQ.copy(a).addScaledVector(dsE, u).distanceTo(p); };
    function untangle(t) {
      // (the heart is where the stalks' roots are: behind the bud while it lunges, as they lag it)
      let nOn = 0;
      budHeart.set(0, 0, 0);
      for (const k of stalks) if (!k.hid) { budHeart.add(k.pts[0]); nOn++; }
      if (nOn) budHeart.divideScalar(nOn); else budHeart.copy(bud);
      // (and as wide as they are spread: a root is never outside it)
      budCollar.r = HEART;
      for (const k of stalks) if (!k.hid) budCollar.r = Math.max(budCollar.r, distSeg(k.pts[0], budHeart, bud) + rStalk(k, 0) + 0.02);
      for (const k of stalks) k.chain.on = !k.hid;
      chainSet.solve(t, (ch, c, p) => { if (ch.k) keepH(p, rStalk(ch.k, c) + 0.03, 0); });
    }
    function easeApart(live) {
      const H = CP / 3 | 0;   // (from a third of the way out: past where the stalks leave the bud bunched)
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i < STALKS; i++) for (let j = -1; j < STALKS; j++) {
        if (j >= 0 && j <= i) continue;
        const a = stalks[i], b = j < 0 ? null : stalks[j];
        if (a.hid || (b && b.hid)) continue;
        const bp = b ? b.pts : stemH, y0 = b ? H : 1, y1 = b ? CP - 1 : stemPts.length - 1 - (stemPts.length - 1 >> 1);
        let best = Infinity, bx = 0, byy = 0, bs = 0, bt = 0, bnx = 0, bny = 0, bzz = 1;
        for (let x = H; x < CP - 1; x++) for (let y = y0; y < y1; y++) {
          scr(a.pts[x], sA); scr(a.pts[x + 1], sB); scr(bp[y], sC); scr(bp[y + 1], sD);
          segGap(sA, sB, sC, sD, gapOut);
          const rr = rStalk(a, x) * GS / sA[2] + (b ? rStalk(b, y) * GS : stemR(y / (stemPts.length - 1)) * stemGirth(y / (stemPts.length - 1))) / sC[2];
          const gg = gapOut[0] - rr;
          if (gg < best) { best = gg; bx = x; byy = y; bs = gapOut[1]; bt = gapOut[2]; bnx = gapOut[3]; bny = gapOut[4]; bzz = sA[2]; }
        }
        if (best >= BAND || best <= -EPS) continue;
        const extra = (BAND + 0.2 * PX - best) * smooth(-EPS, 0, best) * live * smooth(0.12, 0.45, Math.min(a.g, b ? b.g : 1));
        if (extra <= 0) continue;
        if (b) { push(a, bx, bs, bnx, bny, bzz, extra / 2); push(b, byy, bt, -bnx, -bny, bzz, extra / 2); }
        else push(a, bx, bs, bnx, bny, bzz, extra);
      }
    }

    // ---- Posing the skins: the stalks' rods (a stalk not yet out collapses to a point in the bud), the
    // branchlets off them, the stem's rod and its thorns.
    const tw = new THREE.Vector3(), mid = new THREE.Vector3(), od = new THREE.Vector3(), bt2 = new THREE.Vector3(), fP = new THREE.Vector3(), fT = new THREE.Vector3(), fX = new THREE.Vector3();
    function poseStalks(ct, live, staticPose) {
      for (const k of stalks) {
        if (k.hid) for (let c = 0; c < CP; c++) k.pts[c].copy(bud).addScaledVector(Z, -0.03 + c * 1e-4);
        k.rod.set(k.pts, { girth: k.girth });
      }
      // a branchlet: out from its stalk a fixed way round it, raked towards the tip, growing with the stalk
      // and swaying a little on its own slow clock
      for (const b of branches) {
        const k = stalks[b.i];
        b.grow = k.hid ? 0 : smooth(0.45, 0.9, k.g) * live;
        const fr = k.rod.frameAt(b.u);
        fP.copy(fr.p); fT.copy(fr.t); fX.copy(fr.x);
        const rr = fr.r;
        bt2.crossVectors(fT, fX);
        const sw = 0.25 * Math.sin(b.f * 6.283 * ct + b.ph) * live;
        od.copy(fX).multiplyScalar(Math.cos(b.a + sw)).addScaledVector(bt2, Math.sin(b.a + sw)).normalize();
        d.copy(od).multiplyScalar(0.78).addScaledVector(fT, 0.62).normalize();
        const L = b.len * Math.max(1e-3, b.grow);
        for (let c = 0; c < 4; c++) {
          const f = c / 3;
          b.pts[c].copy(fP).addScaledVector(od, rr * 0.3).addScaledVector(d, L * f).addScaledVector(fT, 0.25 * L * f * f);
          if (c > 0 && !staticPose && b.grow > 0.01) keepH(b.pts[c], 0.012, 0);
        }
        b.rod.set(b.pts, { girth: b.girth });
      }
    }
    const TQ = new THREE.Quaternion(), TS = new THREE.Vector3();
    // (D42: the stem's girth near the bud, and how far it is kept from the boards: its own radius at least)
    const stemKeep = (c) => Math.max(0.06, stemR(c / (stemPts.length - 1)) * stemGirth(c / (stemPts.length - 1)));
    function poseStem() {
      stemRod.set(stemPts, GS === 1 ? undefined : { girth: stemGirth });
      for (let j = 0; j < THORNS; j++) {
        const th = thorns[j], fr = stemRod.frameAt(th.u);
        od.set(Math.cos(th.a), Math.sin(th.a), 0.2);
        od.addScaledVector(fr.t, -od.dot(fr.t)).normalize();
        g.copy(od).addScaledVector(fr.t, 0.55).normalize();
        TQ.setFromUnitVectors(Yax, g);
        // a thorn against the boards folds flat rather than through them
        v.copy(g).multiplyScalar(0.034 * th.s).add(fr.p).addScaledVector(od, fr.r * 0.8);
        tw.copy(v); kit.keepOut(tw, 0.006, 0);
        const sc = th.s * clamp01(1 - tw.distanceTo(v) / 0.02);
        v.copy(fr.p).addScaledVector(od, fr.r * 0.8);
        TS.setScalar(Math.max(1e-4, sc));
        m4.compose(v, TQ, TS);
        thornMesh.setMatrixAt(j, m4);
      }
      thornMesh.instanceMatrix.needsUpdate = true;
    }

    // An eye on its stalk tip: the head (the eye and its lids) turns between the stalk's own direction and the
    // script's target, rolled by `roll`; the globe does the rest of the looking.
    const fx = new THREE.Vector3(), fy = new THREE.Vector3(), fz = new THREE.Vector3(), up2 = new THREE.Vector3(), qi = new THREE.Quaternion(), hq = new THREE.Quaternion();
    function headTowards(face, roll, out) {
      fz.copy(face).normalize();
      up2.set(Math.sin(roll), Math.cos(roll), 0);
      fx.crossVectors(up2, fz); if (fx.lengthSq() < 1e-8) fx.set(1, 0, 0); fx.normalize();
      fy.crossVectors(fz, fx);
      m4.makeBasis(fx, fy, fz);
      return out.setFromRotationMatrix(m4);
    }
    const gazeOf = (quat, dirWorld, out) => { qi.copy(quat).invert(); g.copy(dirWorld).applyQuaternion(qi); out[0] = Math.atan2(g.x, g.z); out[1] = Math.atan2(g.y, Math.hypot(g.x, g.z)); return out; };
    const GZ = [0, 0];
    const lookP = new THREE.Vector3(), headP = new THREE.Vector3(), gE = new THREE.Vector3();

    let probe = {};
    const PROBE = {};
    root.userData.probe = () => probe;
    // the stalks as chains, for tools/chains.mjs: each rod as drawn (its chords' ends and radii) and its eye
    // (the heart, where they leave the bud together, is the solver's collar) (D42: all where they are drawn)
    const collarD = () => [...DP(budHeart, 0).slice(0, 3), bud.x, bud.y, bud.z, budCollar.r * GS];
    root.userData.chains = () => [
      ...stalks.filter((k) => !k.hid).map((k) => ({
        name: `stalk ${stalks.indexOf(k) + 1}`, collar: collarD(),
        pts: k.rod.points.map((p, c) => DP(p, k.rod.frameAt(c / SB).r)),
        ...(k.R > 0 ? { head: DP(k.pos, k.R * k.grow) } : {}) })),
      { name: 'stem', collar: collarD(), pts: stemRod.points.map((p, c, a) => [p.x, p.y, p.z, stemR(c / (a.length - 1)) * stemGirth(c / (a.length - 1))]) },
    ];
    const eyeParts = (i) => (TENT ? [] : i === 0 ? budEye.parts(root, 'eye 1') : crowd.at(i - 1).parts(root, `eye ${i + 1}`));
    // the parts, for the motion lab and tools/motion/: the stem, each petal as its base and tip, each stalk from
    // the bud to the eye (thick to thin), and each eye, one organ with its stalk
    // (Decision D19: while the stalks wrap round each other, D13, they are one organ on screen, scored as
    // a group as day 7's fingers are, D14, and each gives the bud's turn as its frame)
    const SHEAF = WRAP && chosen('D19');
    // (and two stalks pressed together move each other: a shared action while their skins are within the
    // solver's margin is the push, not two choices, and is not scored for variety, V2)
    root.userData.contact = SHEAF ? { groups: ['stalks'], band: MARGIN * (BIG ? GROW_TO : 1) } : null;
    root.userData.parts = [
      { name: 'stem', objects: [stemSkin], probe: () => stemPts.map((p, c) => [p.x, p.y, p.z, stemR(c / (stemPts.length - 1)) * stemGirth(c / (stemPts.length - 1))]) },
      ...petals.map((p, i) => ({ name: i < OUTER ? `petal ${i + 1}` : `inner petal ${i - OUTER + 1}`, group: 'petals', objects: [petalSkin],
        probe: () => [DP(p.base, 0.06), DP(p.tip, 0.03)] })),
      ...stalks.map((k, i) => ({ name: `stalk ${i + 1}${k.catches ? ' (hinge)' : ''}`, group: SHEAF ? 'stalks' : `stalk ${i + 1}`, objects: [stalkSkin],
        ...(SHEAF ? { frame: () => [qY.x, qY.y, qY.z, qY.w] } : {}),
        probe: () => k.pts.map((p, c) => DP(p, k.hid ? 0 : rStalk(k, c))) })),
      ...stalks.flatMap((k, i) => eyeParts(i).map((pt) => ({ ...pt, group: SHEAF ? 'stalks' : `stalk ${i + 1}`,
        probe: () => { const x = pt.probe(); if (k.grow < 0.05 || k.hid) for (const y of x) y[3] = 0; return x; } }))),
    ];

    // sound (docs/HORROR-CONTRACT.md, "Sound"): the script's cues, the petals springing, the catch and the slip,
    // the eyes arriving, and any other big jump of a stalk's tip or head. One budget, so it never chatters.
    const heard = { t: -1e9, ct: -1e9, minor: -1e9, cock: -1, last: {}, recent: [], peel: petals.map(() => 0), grow: stalks.map(() => 0),
      held: stalks.map(() => false), tip: stalks.map(() => new THREE.Vector3()), usual: stalks.map(() => -1),
      face: stalks.map(() => new THREE.Vector3()), fusual: stalks.map(() => -1) };
    let nowT = 0;
    function cue(name, o, minor = false, must = false) {
      const last = heard.last[name];
      if (!must && last !== undefined && nowT - last < 4 / 60 && nowT >= last) return;
      heard.last[name] = nowT;
      if (name === 'scrape') { kit.cue(name, o); return; }
      while (heard.recent.length && heard.recent[0] < nowT - 1) heard.recent.shift();
      const n = heard.recent.length, big = must || name === 'thud' || name === 'snap' || name === 'creak';
      if (minor && (nowT - heard.minor < 9 / 60 || n >= 4)) return;
      if (!big && n >= 7) return;
      if (big && !must && n >= 8) return;
      if (minor) heard.minor = nowT;
      heard.recent.push(nowT);
      kit.cue(name, o);
    }
    const scriptCue = (name, o) => {
      const p = o.at === 'bud' ? bud : o.at === 'eye' ? stalks[0].pos : stalks[o.at].pts[CP - 1];
      cue(name, { p, strength: o.strength, bulk: o.bulk }, !!o.minor, !o.minor);
    };
    const spring = (x, w, z) => { if (x <= 0) return 0; const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * x); return 1 - e * (Math.cos(wd * x) + (z * w / wd) * Math.sin(wd * x)); };
    const peels = new Float32Array(petals.length);

    // D43: the snow room. Horror units, every mesh but the light's untransformed, so positionLocal is the room.
    // The door's boards fold into the front of the box (to 0.36 deep, the full height) and stack against the
    // left of the opening (to x -0.35), so nothing is ever where the stack lies (NX, ZC), and everything in
    // front of ZC is drawn back behind it, in its vertex shader, until the boards are stacked: then the frost
    // creeps out to the door (snowFront, the one uniform the CPU sets).
    const snowFront = SNOW ? uniform(0) : null;
    const NX = -0.31, ZC = -0.39;
    if (SNOW) root.add(snowRoom());
    function snowRoom() {
      const g = new THREE.Group();
      g.name = 'snow-room';
      const w2 = cavity.w / 2, h2 = cavity.h / 2, IN = 0.008, zB = -cavity.d + IN, zF = -0.004;
      const w = w2 - IN, h = h2 - IN;
      const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      const LIGHT = new THREE.Vector3(-0.2, h2 - 0.13, -0.62), L = vec3(LIGHT.x, LIGHT.y, LIGHT.z);
      const drawBack = (P) => { const dz = tMax(P.z.sub(ZC), 0); return vec3(P.x, P.y, P.z.sub(dz.mul(float(1).sub(snowFront)))); };
      const drawBackCPU = (i, v) => { const dz = Math.max(v.z - ZC, 0); v.z -= dz * (1 - snowFront.value); return v; };
      // what the light casts: a fill falling off with distance, more on the faces turned to it
      const cast = (P, n) => {
        const toL = L.sub(P), dist = tLen(toL);
        const fall = float(1).div(float(1).add(dist.div(0.42).pow(2)));
        return float(0.17).add(fall.mul(tMax(dot(n, toL.div(dist)), 0).mul(1.9).add(0.45)));
      };
      const snowMat = (grain) => {
        const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
        m.positionNode = drawBack(positionLocal);
        const k = cast(positionLocal, normalLocal), v = tNoise(positionLocal.mul(grain)).mul(0.5).add(0.5);
        const col = tMix(color('#AEBBCB'), color('#FFFFFF'), tClamp(k.mul(0.9).add(v.mul(0.12)), 0, 1));
        m.colorNode = col;
        m.emissiveNode = col.mul(k).mul(0.85);
        return m;
      };
      // a sheet of nu x nv cells, (u, v) in 0..1 to a point, facing n; cells touching the stack's place dropped
      const sheet = (nu, nv, at, n, height = null) => {
        const P = [], I = [];
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
          const p = at(i / nu, j / nv);
          if (height) p[1] += height(p[0], p[2]);
          P.push(...p);
        }
        const out = (k) => P[k * 3] < NX && P[k * 3 + 2] > ZC;
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
          const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
          if ([a, b, c, d].some(out)) continue;
          I.push(a, c, b, b, c, d);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        // wound to face n
        const t = new THREE.Triangle(), tn = new THREE.Vector3(), pa = geo.attributes.position;
        t.setFromAttributeAndIndices(pa, I[0], I[1], I[2]).getNormal(tn);
        if (tn.dot(n) < 0) for (let k = 0; k < I.length; k += 3) { const x = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = x; }
        geo.setIndex(I);
        geo.computeVertexNormals();
        return geo;
      };
      const mesh = (geo, grain) => {
        const m = new THREE.Mesh(geo, snowMat(grain));
        m.receiveShadow = true;
        m.userData.vertexAt = drawBackCPU;   // for tools/clip.mjs (ENTITY-SYSTEM.md, "Shader-posed meshes")
        return m;
      };
      const V = (x, y, z) => new THREE.Vector3(x, y, z);
      // rime over the back, the side walls (the left only behind the stack) and the ceiling; the paper, the
      // picture and the chair still stand proud of it
      const back = mesh(sheet(1, 1, (u, v) => [-w + 2 * w * u, -h + 2 * h * v, zB], V(0, 0, 1)), 9);
      const right = mesh(sheet(1, 1, (u, v) => [w, -h + 2 * h * v, zB + (zF - zB) * u], V(-1, 0, 0)), 9);
      const left = mesh(sheet(1, 1, (u, v) => [-w, -h + 2 * h * v, zB + (ZC - zB) * u], V(1, 0, 0)), 9);
      const ceil = mesh(sheet(50, 64, (u, v) => [-w + 2 * w * u, h, zB + (zF - zB) * v], V(0, -1, 0)), 9);
      // the drift: banked against the side and back walls, mounded round the chair to half its seat, thinning
      // to a crust at the door
      const chair = kit.interior?.prop('chair')?.p;
      const cx = chair ? chair.x : 0.15, cz = chair ? chair.z : zB + 0.42 * (zF - zB);
      const seat = chair ? Math.max(0.05, chair.y + h2) : 0.24;
      const drift = mesh(sheet(56, 64, (u, v) => [-w + 2 * w * u, -h, zB + (zF - zB) * v], V(0, 1, 0), (x, z) => {
        const d = 0.03 + 0.008 * Math.sin(x * 23 + 1.3) * Math.sin(z * 13 + 0.4) + 0.006 * Math.sin(x * 41 - z * 29)
          + 0.15 * Math.exp(-(w - Math.abs(x)) / 0.085) + 0.19 * Math.exp(-(z - zB) / 0.11)
          + seat * 0.55 * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * 0.085 * 0.085));
        return 0.012 + (Math.min(d, 0.45) - 0.012) * ss(zF, zF - 0.16, z);
      }), 14);
      // the light: a bare bulb on a short flex, far brighter than the bloom's threshold
      const bulbMat = new THREE.MeshBasicNodeMaterial();
      bulbMat.colorNode = vec3(9, 9, 8.6);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 20, 14), bulbMat);
      bulb.position.copy(LIGHT);
      const flexLen = h2 - IN - (LIGHT.y + 0.03);
      const flex = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, flexLen, 6), new THREE.MeshStandardNodeMaterial({ color: 0x24211E, roughness: 0.8 }));
      flex.position.set(LIGHT.x, LIGHT.y + 0.03 + flexLen / 2, LIGHT.z);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.026, 12), flex.material);
      cap.position.set(LIGHT.x, LIGHT.y + 0.036, LIGHT.z);
      // falling snow: one mesh of small octahedra, each placed by its vertex shader on the renderer's clock
      // (x, z, phase, fall speed; sway rate), wrapping from the ceiling into the drift, grown in and out. It
      // falls behind the resting bouquet (from ZS back), so the flakes never stand in front of it; any put in
      // front of ZC would wait behind it, unseen, until the frost had crept forward. Only those near the bulb
      // are bright enough to bloom.
      const fr = kit.rng(343), N = 180, SW = 0.018, yTop = h2 - 0.03, yBot = -h2 + 0.02, span = yTop - yBot, ZS = STILL_BUD.z - 0.12;
      const ZW = ZC - 0.035;
      const oct = new THREE.OctahedronGeometry(1, 0).attributes.position, nv = oct.count;
      const pos = new Float32Array(N * nv * 3), fa = new Float32Array(N * nv * 4), fb = new Float32Array(N * nv);
      for (let k = 0; k < N; k++) {
        const z0 = fr.range(zB + 0.04, ZS), x0 = fr.range(z0 > ZC - 0.06 ? NX + 0.04 : -(w2 - 0.05), w2 - 0.05);
        const ph = fr.range(0, 1), sp = fr.range(0.06, 0.13), size = fr.range(0.008, 0.016), sw = fr.range(0.6, 1.4);
        for (let j = 0; j < nv; j++) {
          const i = k * nv + j;
          pos[i * 3] = oct.getX(j) * size; pos[i * 3 + 1] = oct.getY(j) * size; pos[i * 3 + 2] = oct.getZ(j) * size;
          fa.set([x0, z0, ph, sp], i * 4); fb[i] = sw;
        }
      }
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      fg.setAttribute('flakeA', new THREE.BufferAttribute(fa, 4));
      fg.setAttribute('flakeB', new THREE.BufferAttribute(fb, 1));
      const A = tAttr('flakeA', 'vec4'), B = tAttr('flakeB', 'float');
      const f = tFract(A.z.add(tslTime.mul(A.w).div(span)));
      const front = A.y.greaterThan(ZW).select(snowFront, float(1));
      const grow = tSmooth(0, 0.05, f).mul(float(1).sub(tSmooth(0.93, 1, f))).mul(front);
      const zs = A.y.add(cos(tslTime.mul(B.mul(0.8)).add(A.z.mul(9.1))).mul(SW * 0.7));
      const centre = vec3(A.x.add(sin(tslTime.mul(B).add(A.z.mul(6.283))).mul(SW)), float(yTop).sub(f.mul(span)),
        A.y.greaterThan(ZW).select(zs.sub(ZW).mul(snowFront).add(ZW), zs));
      const fm = new THREE.MeshBasicNodeMaterial();
      fm.positionNode = centre.add(positionLocal.mul(grow));
      // the nearer the light, the more a flake glints
      fm.colorNode = vec3(1, 1, 1).mul(float(0.9).add(float(2.4).div(float(1).add(tLen(centre.sub(L)).div(0.25).pow(2)))));
      const flakes = new THREE.Mesh(fg, fm);
      flakes.frustumCulled = false;
      // for tools/clip.mjs: the same placement on the CPU
      flakes.userData.vertexAt = (i, v) => {
        const t = tslTime.value ?? 0, x0 = fa[i * 4], z0 = fa[i * 4 + 1], ph = fa[i * 4 + 2], sp = fa[i * 4 + 3], sw = fb[i];
        const F = z0 > ZW ? snowFront.value : 1;
        const u = ph + t * sp / span, fu = u - Math.floor(u), gr = ss(0, 0.05, fu) * (1 - ss(0.93, 1, fu)) * F;
        const zs = z0 + Math.cos(t * sw * 0.8 + ph * 9.1) * SW * 0.7;
        v.set(x0 + Math.sin(t * sw + ph * 6.283) * SW + pos[i * 3] * gr, yTop - fu * span + pos[i * 3 + 1] * gr,
          (z0 > ZW ? ZW + (zs - ZW) * F : zs) + pos[i * 3 + 2] * gr);
        return v;
      };
      g.add(back, right, left, ceil, drift, flex, cap, bulb, flakes);
      return g;
    }
    return {
      root,
      update(s) {
        // D43: the frost creeps out to the door once the boards are stacked, and is drawn back the moment they move
        if (snowFront) {
          const f = kit.fold, stacked = !f || (f.x1 < NX - 0.004 && f.z0 > ZC + 0.02);
          snowFront.value = !stacked ? 0 : s.phase === 'static' ? 1 : Math.min(1, snowFront.value + (s.dt || 0) / 0.4);
        }
        // the settle: an even withdrawal, ending exactly on the static form. A replay runs it the other way: it
        // starts on the form that was on screen at the click (fromStatic 1, already eased) and comes out of it.
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const live = staticPose ? 0 : Math.min(1 - M.ease.creep(s.settle), 1 - fs);
        if (staticPose && !woke) lastPull = null;
        pull = woke;
        if (!woke && fs > 0 && lastPull && s.fromWake > 0) {
          const P = replayPull; pull = P;
          P.wake = s.fromWake * fs; P.lean = smooth(0.15, 1, s.fromWake) * fs; P.w = fs;
          P.at.copy(lastPull.at); P.yaw = lastPull.yaw; P.pitch = lastPull.pitch; P.roll = lastPull.roll;
        }
        if (restK < 0) fitRest();
        const t = staticPose ? 0 : s.t, ct = clock(t);
        nowT = t;
        // the rosette turns only at rest; while it plays, the bones hold the angle it stopped at
        spinning.on = staticPose; spinOn.value = staticPose ? 1 : 0; spinOff = staticPose ? 0 : spinU.value;
        // every head tilts to the same wrong angle at once, in a few quick frames
        const tilt = script.get('tilt', ct) * live;

        // The bud, late: it crawls forward from the back of the box, then comes the rest at once and stops dead.
        const tb = ct - LAG, out = budAt(tb, live, bud);
        // (D42: the head at its size, about the bud)
        GS = sizeAt(tb, live);
        head.position.copy(bud).multiplyScalar(1 - GS); head.scale.setScalar(GS);
        rowsK.value = clamp01(1 - (GS - 1) / 1.2);
        budAt(tb - 1 / 60, live, budIn);
        const yaw = live * script.get('yaw', tb);
        qY.setFromAxisAngle(Yax, yaw);
        budBase.position.copy(bud); budBase.quaternion.copy(qY);
        spinAt.value.copy(bud);
        writePollen(tb, live, staticPose);
        // the stem, later still towards its root
        const s3 = tb - 0.03, s2 = tb - 0.06, s1 = tb - 0.09;
        stemPts[0].set(0, -0.12, back + 0.03);
        stemPts[1].set(0.03, -0.14, lerp(back + 0.18, back + 0.3, live));
        stemPts[1].x += live * 0.03 * (M.heave(s1, 8, 2.9) - 0.5);
        stemPts[1].y += live * 0.025 * (M.heave(s1, 9, 2.1) - 0.5);
        const u2 = budAt(s2, live, v);
        stemPts[2].set(0.0, lerp(-0.1, -0.12, live), lerp(back + 0.32, -0.45, live * u2));
        stemPts[2].x += live * 0.018 * (M.heave(s2, 10, 2.5) - 0.5);
        stemPts[2].y += live * 0.015 * (M.heave(s2, 11, 3.4) - 0.5);
        budAt(s3, live, v);
        stemPts[3].set(v.x * 0.6, v.y - 0.03, v.z - 0.14);
        stemPts[4].copy(bud).z += 0.02;
        for (let c = 0; c < stemPts.length; c++) kit.keepOut(stemPts[c], stemKeep(c), staticPose ? 0 : 0.5 * live);
        if (!staticPose && kit.interior) for (let c = 0; c < stemPts.length; c++) kit.interior.touch(stemPts[c], 0.5 * live, stemKeep(c));
        poseStem();
        for (let c = 0; c < stemPts.length; c++) stemH[c].copy(stemPts[c]).sub(bud).divideScalar(GS).add(bud);

        // Petals: each on its own beat, hard: the tip peels back and the petal swings open from its base on a
        // stiff spring, overshooting and settling. The outer ring opens from the rosette, the inner from closed.
        // Once open each breathes on its own slow heave, and flinches a few frames after the stalk beside it is
        // yanked. In the settle every one folds back to the rosette.
        for (let j = 0; j < petals.length; j++) {
          const p = petals[j], tp = p.out ? tb : tb - 1 / 60;
          const h = spring(tp - p.at - 0.03, 8.5, 0.42);
          const c = spring(tp - p.at, 10, 0.45);
          const br = 0.035 * (M.heave(tp, p.seed, 2.2) - 0.5) * (0.4 + 0.6 * clamp01(h * 2));
          const fl = live > 0 ? Math.abs(yankS(stalks[p.near], tp - 4 / 60)) * 0.16 : 0;
          const wk = pull && p.out ? 0.2 * pull.wake : 0;
          const lv = p.out ? live : Math.min(1, live * 1.25);
          const f0 = p.out ? restK : 0, c0 = Math.min(1, RC * f0), fo = lerp(f0, f0 + (1 - f0) * h, lv), fc = lerp(c0, c0 + (1 - c0) * c, lv);
          const th = lerp(p.closedT, p.open, fo) + (br + fl) * lv + wk, cu = lerp(p.closedC, p.curl, fc) + 0.4 * wk;
          const at = p.out ? bud : budIn, cl = 1 - smooth(0, 0.6, Math.max(fo, wk));
          placePetal(p, th, cu, at, cl);
          // (a petal opening against a board, as the bud comes past the open door, opens only as far as it lets it)
          if (live > 0 && petalInto(p) > 1e-4) {
            let lo = 0, hi = 1;
            for (let n = 0; n < 8; n++) { const f = 0.5 * (lo + hi); placePetal(p, lerp(p.closedT, th, f), lerp(p.closedC, cu, f), at, cl); if (petalInto(p) > 1e-4) hi = f; else lo = f; }
            placePetal(p, lerp(p.closedT, th, lo), lerp(p.closedC, cu, lo), at, cl);
          }
          peels[j] = h * lv;
        }

        // Stalks: each point on its own late time.
        for (let i = 0; i < STALKS; i++) {
          const k = stalks[i];
          k.ax.copy(Z).lerp(k.axL, live).normalize();
          k.rad.copy(k.rad0).lerp(k.radL, live); k.rad.addScaledVector(k.ax, -k.rad.dot(k.ax)).normalize();
          k.tang.crossVectors(k.ax, k.rad);
          // (a yank is across the line of sight, so it reads as one)
          k.yd.copy(k.tang).addScaledVector(vF, -k.tang.dot(vF)); if (k.yd.lengthSq() > 1e-6) k.yd.normalize(); else k.yd.copy(k.tang);
          for (let c = 0; c < CP; c++) stalkPoint(k, i, c, ct, live, k.pts[c]);
          k.held = k.catches && live > 0 && (D122_3 ? k.gs >= 0.42 && k.gs < CS : k.g > 0.4199 && k.g < 0.4201);
          const press = k.catches ? 0.4 + 0.6 * catchPress(k.gs) : 0.4;
          for (let c = 1; c < CP; c++) keepH(k.pts[c], rStalk(k, c) + 0.012 + (c === CP - 1 ? k.R * 1.25 : 0), staticPose ? 0 : (D122_3 ? press : k.held ? 1 : 0.4) * live);
          // the eye swells into being as the stalk starts to unroll, overshooting a little
          const x = clamp01((ct - k.delay + 0.2) / 0.45);
          k.grow = i === 0 ? lerp(0.8, 1, live) : live * (1 - Math.pow(1 - x, 3) + 0.15 * Math.sin(Math.PI * x));
          k.hid = !staticPose && live >= 1 && i > 0 && ct < k.start;
        }
        if (live > 0) apart(ct, live);   // (on the performance's clock, so the freeze holds the springs too)
        // (the chains' own clock: the performance's, or the waking's while woken, so each runs on from its last
        // frame; the static form unwoken is always solved from nothing, so it is the same form however it was
        // reached, a reload, the end of the settle or the end of a waking)
        if (WRAP && staticPose && !woke) chainSet.reset();
        if (WRAP) untangle(woke ? 1e4 + woke.t : ct);
        if (live > 0) {
          // (the easing round the fan can turn a stalk back into the boards: they win; and a chord round a
          // board's edge cuts the corner, so the midpoints are kept off too)
          for (let i = 0; i < STALKS; i++) {
            const k = stalks[i]; if (k.hid) continue;
            for (let pass = 0; pass < 2; pass++) {
              for (let c = 1; c < CP; c++) keepH(k.pts[c], rStalk(k, c) + 0.03, 0);
              for (let c = 1; c < CP - 1; c++) {
                tw.copy(k.pts[c]).add(k.pts[c + 1]).multiplyScalar(0.5); mid.copy(tw);
                keepH(tw, rStalk(k, c + 0.5) + 0.03, 0);
                tw.sub(mid); if (tw.lengthSq() > 0) { k.pts[c].add(tw); k.pts[c + 1].add(tw); }
              }
            }
            for (let c = 1; c < CP; c++) keepH(k.pts[c], rStalk(k, c) + 0.03, 0);
          }
        }
        if (WRAP) chainSet.heads();
        poseStalks(ct, live, staticPose);

        for (let i = 0; i < STALKS; i++) {
          const k = stalks[i], R = k.R * k.grow;
          const fr = k.rod.frameAt(1);
          // (the head faces along the last quarter of the stalk, not its last step, which on a short or pressed
          // stalk is too small to give a steady direction)
          k.dir.copy(k.pts[CP - 1]).sub(k.pts[CP - 4]).addScaledVector(fr.t, 0.03).normalize();
          // (the eye where the chains put it, keeping out of its neighbours: R * 0.72 on along the last quarter)
          if (k.hid || !WRAP || !k.chain.hp) k.pos.copy(fr.p).addScaledVector(k.dir, R * (TENT ? 0.35 : 0.72)); else k.pos.copy(k.chain.hp);
          keepH(k.pos, R * 1.25, staticPose ? 0 : 0.6 * live);
          if (!staticPose && kit.interior && R > 1e-3) kit.interior.touch(drawn(k.pos, kd), 0.6 * live, R * GS);
          const shown = !k.hid && R > 1e-4;
          if (TENT) { k.face.copy(k.pos); continue; }
          // the script's target, reaching this eye a little after its neighbour on one side (a ripple across the
          // bouquet), and its head following its eye a beat late
          const rip = 0.02 * SLOT[i];
          lookP.fromArray(script.get('look', ct - LAG - rip, LK));
          headP.fromArray(script.get('head', ct - LAG - rip, LK));
          gE.copy(lookP).sub(k.pos).normalize();
          g.copy(headP).sub(k.pos).normalize();
          charGaze(k, i, ct);
          // (the bud's own eye turns on to the viewer early, in one quick move)
          const lw = (i === 0 ? smooth(0, 1, (t - 0.12) / 0.14) : 1) * live * (1 - CG[2]);
          d.copy(k.dir).multiplyScalar(1 - 0.7 * lw).addScaledVector(g, 0.7 * lw);
          if (d.lengthSq() < 1e-6) d.copy(g);
          let roll = 0.62 * tilt + CG[1] * live;
          if (pull && i === 0) roll = lerp(roll, pull.roll, pull.w);
          headTowards(d, roll, hq);
          k.face.copy(d).normalize().multiplyScalar(R).add(k.pos);
          gazeOf(hq, gE, GZ);
          // (a target behind the head keeps the eye hard over on the side it was already turned to)
          if (Math.abs(GZ[0]) > 2.4) GZ[0] = k.gs * Math.abs(GZ[0]); else k.gs = GZ[0] < 0 ? -1 : 1;
          let yawE = Math.max(-0.6, Math.min(0.6, GZ[0])) * lw, pitch = Math.max(-0.45, Math.min(0.45, GZ[1])) * lw;
          const mt = ct - LAG;
          yawE += CG[0] * live;
          yawE += 0.02 * M.fixate(mt, k.seed) * live; pitch += 0.015 * M.fixate(mt, k.seed + 3) * live;
          if (pull && i === 0) { yawE = lerp(yawE, pull.yaw, pull.w); pitch = lerp(pitch, pull.pitch, pull.w); }
          let open = i === 0 ? lerp(0.34, 0.5, live) : 0.5;
          if (pull && i === 0) open += 0.15 * pull.wake;
          const pupil = lerp(0.28, 0.1, tilt);
          if (i === 0) {
            const e = budEye;
            e.group.visible = shown;
            e.group.position.copy(k.pos); e.group.quaternion.copy(hq); e.group.scale.setScalar(Math.max(1e-4, k.grow));
            e.setGaze(yawE, pitch); e.setLids(open); e.setPupil(pupil);
            // the bud's eye draws its third lid across once, just after the tilt
            const x = clamp01((ct - TILT - 0.12) / 0.5); e.setMembrane(live * 0.8 * Math.sin(Math.PI * x) ** 2);
          } else {
            const e = crowd.at(i - 1);
            if (shown) e.place(k.pos, hq, R); else e.hide();
            e.setGaze(yawE, pitch); e.setLids(open); e.setPupil(pupil);
          }
        }

        // the lights on the points (D40), each on its own clock; quicker and brighter while woken
        if (beads.length) {
          glowT += staticPose ? (woke ? s.dt * (1 + 0.8 * woke.wake) : 0) : s.dt;
          for (const b of beads) {
            const k = b.k, R = k.R * k.grow;
            b.mesh.visible = !k.hid && R > 1e-4;
            if (!b.mesh.visible) continue;
            b.mesh.position.copy(k.pos); b.mesh.scale.setScalar(R * thinAt(1));
            b.pu.value = pulseOf(b, glowT) * (pull ? 1 + 0.4 * pull.wake : 1);
          }
        }

        // sound: the script's beats, the petals springing, the catch and the slip, the eyes arriving, and any
        // other big jump of a stalk's tip or head
        const sound = !woke && !staticPose && s.settle < 1 && s.dt > 0 && t > heard.t;
        if (sound && heard.t > -1e8) {
          script.cues(heard.ct, ct, scriptCue);
          for (let j = 0; j < petals.length; j++) if (peels[j] > 0.02 && heard.peel[j] <= 0.02) cue('creak', { p: petals[j].tip, strength: 0.18, bulk: 0.1 }, true);
          for (let i = 0; i < STALKS; i++) {
            const k = stalks[i];
            if (CHAR[i] === 'push' && heard.ct < k.delay + 0.5 * k.T + PUSH[RECOIL - 1][0] && ct >= k.delay + 0.5 * k.T + PUSH[RECOIL - 1][0]) cue('snap', { p: k.pos, strength: 0.45, bulk: 0.4 }, false, true);
            if (CHAR[i] === 'cock' && cockN(k, ct) !== heard.cock && heard.cock >= 0) cue('snap', { p: k.face, strength: 0.3, bulk: 0.2 });
            if (k.catches && heard.g < 0.62 && k.g >= 0.62) cue('snap', { p: k.pts[CP - 1], strength: 0.4, bulk: 0.3 }, false, true);
            if (k.held && !heard.held[i]) cue('creak', { p: k.pts[CP - 1], strength: 0.35, bulk: 0.3 });
            if (!k.held && heard.held[i]) { cue('scrape', { p: k.pts[CP - 1], strength: 0.4, bulk: 0.3 }); cue('snap', { p: k.pts[CP - 1], strength: 0.35, bulk: 0.3 }); }
            if (k.grow > 0.05 && heard.grow[i] <= 0.05 && i > 0) cue('wet', { p: k.pos, strength: 0.2 + 0.02 * i, bulk: 0.05 }, true);
            const jump = k.pts[CP - 1].distanceTo(heard.tip[i]);
            if (heard.usual[i] >= 0 && jump > 0.09 && jump > 6 * heard.usual[i]) cue('snap', { p: k.pts[CP - 1], strength: Math.min(0.5, 0.2 + jump), bulk: k.thick * 10 });
            else if (heard.usual[i] >= 0 && jump > Math.max(0.03, 5 * heard.usual[i])) cue('tick', { p: k.pts[CP - 1], strength: Math.min(0.45, 0.1 + jump * 4), bulk: 0.1 }, true);
            heard.usual[i] = heard.usual[i] < 0 ? jump : heard.usual[i] + (jump - heard.usual[i]) * 0.08;
            const fj = k.grow > 0.02 ? k.face.distanceTo(heard.face[i]) : 0;
            if (heard.fusual[i] >= 0 && fj > Math.max(0.04, 6 * heard.fusual[i])) cue('snap', { p: k.face, strength: Math.min(0.45, 0.2 + fj * 2), bulk: 0.2 });
            else if (heard.fusual[i] >= 0 && fj > Math.max(0.012, 4 * heard.fusual[i])) cue('tick', { p: k.face, strength: Math.min(0.4, 0.1 + fj * 4), bulk: 0.05 }, true);
            heard.fusual[i] = k.grow <= 0.02 ? -1 : heard.fusual[i] < 0 ? 0.004 : heard.fusual[i] + (fj - heard.fusual[i]) * 0.08;
          }
        }
        if (!woke) {
          if (t < heard.t || (heard.t <= -1e8 && !staticPose)) { heard.minor = -1e9; heard.last = {}; heard.usual.fill(-1); heard.fusual.fill(-1); heard.recent.length = 0; heard.cock = -1; }
          heard.t = staticPose || s.settle >= 1 ? -1e9 : t;
          heard.ct = ct; heard.g = stalks[10].g;
          for (let j = 0; j < petals.length; j++) heard.peel[j] = peels[j];
          heard.cock = cockN(stalks[CHAR.indexOf('cock')], ct);
          for (let i = 0; i < STALKS; i++) { const k = stalks[i]; heard.held[i] = k.held; heard.grow[i] = k.grow; heard.tip[i].copy(k.pts[CP - 1]); heard.face[i].copy(k.face); }
          probe = PROBE; PROBE.ct = ct; PROBE.out = out; PROBE.live = live; PROBE.tilt = tilt; PROBE.budZ = bud.z; PROBE.yaw = yaw; PROBE.rest = restK;
        }
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        if (s.t <= s.dt + 1e-6) lagged.copy(s.pointer); else lagged.lerp(s.pointer, 1 - Math.exp(-s.dt * 0.6));
        const k0 = stalks[0];
        T.copy(s.pointer).sub(k0.pos).normalize();
        const gy = Math.max(-0.6, Math.min(0.6, yawOf(T) - yawOf(k0.dir)));
        const gp = Math.max(-0.45, Math.min(0.45, pitchOf(T) - pitchOf(k0.dir)));
        const a = eyeAim.update(gy, gp, s);
        // the head rolls to the performance's wrong angle in the same cut that re-aims it
        const amp = clamp01(s.wake / 0.35);
        const rolled = Math.min(1, Math.floor(clamp01((s.t - 0.6) / 0.1) * 3 + 1e-6) / 3);
        woke = { wake: s.wake, lean: smooth(0.15, 1, s.wake), at: lagged, yaw: a.yaw, pitch: a.pitch, roll: 0.5 * rolled * amp, w: 1, t: s.t };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { lastPull = woke; lastPull.at = lagged.clone(); woke = null; }
      },
    };
  },
};
