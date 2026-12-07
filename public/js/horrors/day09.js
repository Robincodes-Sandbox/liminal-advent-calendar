/* Day 9: the bell. docs/entities/day09.md is the spec; this is its rebuild on the entity system.
 *
 * A see-through jellyfish bell fills on the tray floor in held frames, and eight small eyes round its margin
 * open one at a time, out of order, every one on the viewer. It leaves the box in three contractions, each a
 * squeeze that arrives at full force and a slow even release, the bell lurching forward on each. Its fronds
 * drag over the sill and slip off it one by one, dropping to dangle down the calendar face. One never comes
 * free: it is tied to an iron ring at the back of the tray, and when the bell has drifted as far as it
 * allows it is pulled up short, tilted all at once, and holds there while the ring rattles. Then it bobs on
 * the tie, as if under water, five seconds longer than you'd expect. Inside the skin is a dark cavity of
 * purple gas with three sharp bands of light spiralling round it; when they light, the room dims and the
 * calendar round the bell takes on its purple.
 *
 * Static form: the bell deflated on the tray floor, eyes shut, fronds pooled round it, the tied one running
 * to the ring. Woken: one small pulse, two rim eyes open on the pointer, the fronds nearest it lift.
 *
 * Decision D41 (Robin, voice note 2026-12-06-162956), chosen; the above is its alternative. Half the size out
 * front. No eyes. Forty-four hair-fine fronds where there were sixteen, blown by a wind: one breeze across the
 * front of the calendar with gusts carried along on it, so a gust is seen to cross the curtain, each frond
 * answering from the root down and its tip last. Inside the gas a knot of spines turns slowly over and over,
 * glowing. And the tie no longer snaps the bell through a sideways roll between two frames (its 'snap' beat
 * was 0.034 s, under one frame): the bell is carried to the end of the line, stopped over a sixth of a
 * second, pitched crown-forward (its weight is above where the tie is fastened, at the back of the margin)
 * and drawn back, then swings on the line, each swing smaller. There is no dead stop now: the wind does not
 * stop with the bell. The three strokes gather speed over their squeeze rather than leaving at full speed on
 * its first frame.
 * D122.9 (Robin, 6 Dec, note 224128: "take away any of the freezes ... remove all of the attempted glitches"):
 * the bell fills in one ease where it filled in held frames, and the taut tie trembles continuously where it
 * trembled on held frames. ?decide=D122.9:alt brings back both.
 *
 * Built from:
 *  - the bell and the gas: one surface of revolution evaluated in the vertex shader from four numbers
 *    (radius, height, squeeze, wrinkle), so the CPU writes four uniforms a frame, not 1,700 vertices. The
 *    normal is the cross product of two finite differences of the same function, and last frame's four
 *    numbers give positionPrevious for TRAA (ENTITY-SYSTEM.md, "Skinning and motion vectors");
 *  - the skin: materials.js glass with refract() (day 2's backdrop) and a strong Fresnel rim;
 *  - the gas: three nested shells of the same surface drawn from inside (back faces) with emissive purple
 *    noise, the layered-shell volume the spec names;
 *  - the fronds: strands.js, each point on a critically damped spring (spring.js) behind its kinematic
 *    place, stiff at the root and slow at the tip, which is the drag of water; seek-safe, so a replay
 *    matches a play-through;
 *  - one beats script for the fill, the three contractions, the dim, the rings, the yank's dead stop and
 *    every sound cue;
 *  - the light: no light at run time (decision D3; its alternative borrows the startup lamp instead). The room dims through root.userData.dim; the bell, gas
 *    and rings glow (emissive, so bloom carries it); a purple wash is added to the calendar face round the
 *    bell with a point light's falloff on a plane; and a soft dark patch sits under it as its shadow. */
import { Fn, uniform, attribute, positionLocal, positionPrevious, normalLocal, float, vec2, vec3, vec4, cos, sin, abs, pow, max, smoothstep, cross, normalize, color, dot, normalView, positionView, uv, mx_noise_float } from 'three/tsl';
import { makeEyes } from './eye.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials, refract } from '../entities/materials.js';
import { makeSprings, followLeader } from '../entities/spring.js';
import { makeChains } from '../entities/chains.js';
import { makeStrands } from '../entities/strands.js';
import { chosen } from '../entities/decisions.js';
import { makeStage } from '../entities/stage.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TENDRILS = 16;
const T_ROWS = 30;        // points per tendril
const ARMS = 4;
const A_ROWS = 22;
const RIM_EYES = 8;
const COLS = 48;          // round the bell
const PROWS = 18;         // apex to margin, per surface
const PU = [0.8, 1.5, 2.15];  // the three contractions
const YANK_AT = 3.45;     // the tie goes taut
const YS = YANK_AT + 0.034;
const HOLD = 0.42;        // everything stops dead after the yank
const PRESENT = 9;        // it bobs on, held by the tie, five seconds longer than you'd expect
const BOB = 1.9;          // seconds between the soft pulses of the bob
const LONG = 0.22;        // the dome lengthens by this much of its height at full squeeze
const SHELLS = [0.86, 0.7, 0.54];   // the gas, as fractions of the bell's size about its middle
const TETHER = 5;
const PURPLE = '#9C5BFF';
const POSE_HZ = 120;      // the pose table the trailing fronds read
// out in front of the calendar it grows to about two and a half doors across (the spec: "pulses out of the box";
// the coordinator, 6 Dec: "grow it well out in front")
const R_OUT = 1.2, H_OUT = 1.0;
// D41: the fronds, the catch and the wind
const FINE = 44;          // hair-fine fronds round the margin, the tie among them
const CATCH = 0.16;       // the line stops the bell's way in this long
const SAG = 0.45;         // and draws it back in this long
const SWING = 0.6;        // each swing on the line after

export default {
  name: 'The bell',
  presentFor: PRESENT,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, smooth, clamp01, lerp, cavity } = kit;
    const M = kit.motion;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = kit.rng(909);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2, halfW = cavity.w / 2;
    const lit = float(1).sub(kit.uniforms.grey);
    const rimOf = (p) => float(1).sub(abs(dot(normalView, normalize(positionView.negate())))).pow(p);
    // Decision D41 (see the head of this file): half the size out front, no eyes, the wind, the core, the catch
    const NEW = chosen('D41'), D122_9 = chosen('D122.9');
    const NTEN = NEW ? FINE : TENDRILS, ROUT = NEW ? R_OUT / 2 : R_OUT, HOUT = NEW ? H_OUT / 2 : H_OUT;
    // Decision D8: on a narrow screen the grown bell is scaled to keep it in view (stage.fitView). Read at
    // build and again on the first frames of a presentation, once the camera has leant in, before it is out.
    const stage = makeStage(kit);
    // On an upright screen the camera comes in close on the door, so out in front the bell moves onto the
    // line from the door to the camera (as far as the screen is narrower than a desktop), then is sized to fit.
    const OUTP = V(1.05, 0.55, 2.05), fit = { G: 1 }, shift = V(0, 0, 0), onLine = V(0, 0, 0), outAt = V(0, 0, 0);
    const fitNow = () => {
      stage.view();
      const c = stage.cam, a = Math.max(0, Math.min(1, (1.25 - c.aspect) / 0.6));
      stage.toward(onLine.subVectors(OUTP, c.pos).dot(c.fwd), onLine);
      outAt.copy(OUTP).lerp(onLine, a); outAt.z = OUTP.z;
      shift.subVectors(outAt, OUTP);
      return stage.fitView(outAt, ROUT * 1.1 + 0.5);
    };
    fit.G = fitNow();

    /* ---- The script ---- */
    // (D41: it starts where it lay, SB's x. At 0.12 the filled bell was inside the right wall, held off it by
    // the keep-out, and the first squeeze let it go: 0.05 sideways in one frame)
    const Q0 = [NEW ? 0.06 : 0.12, floorY + 0.02, -0.7], Q1 = [-0.02, -0.2, -0.42], Q2 = [0.02, 0, 0.1], Q3 = [0.75, 0.42, 1.7], Q4 = [1.05, 0.55, 2.05];
    const add = (a, b) => a.map((v, i) => v + b[i]), mixA = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const Q5 = add(Q4, [-0.05, -0.1, -0.2]), Q6 = add(Q5, [0.03, 0.03, 0.06]);
    // between contractions it drifts on a little way, so it is never quite still
    const Q4d = add(Q4, [0.02, 0.015, 0.03]), Q0d = add(Q0, [0.01, 0.015, 0.03]), Q1d = mixA(Q1, Q2, 0.03), Q2d = mixA(Q2, Q3, 0.02);
    const wet = ['wet', { strength: 0.7, bulk: 0.8, at: 'bell' }];
    // D41's catch. The bell strains on away from the box, faster and faster ('strike'), to the end of the line;
    // the line stops its way in CATCH ('lunge' from the speed it arrived at, so no frame jumps), it is drawn
    // back as the line gives up its stretch, and swings forward on it again. Its weight is above where the tie
    // is fastened, at the back of the margin, so being stopped pitches its crown forward (rotation about x),
    // and as the tie runs nearly straight back it has no cause to roll sideways.
    const DRIFT = YANK_AT - PU[2] - 0.62, OUT = [0.03, 0.02, 0.12];
    const Q4n = add(Q4, OUT), Q4c = add(Q4n, OUT.map((d) => ((3 * d) / DRIFT) * (CATCH / 4)));
    const Q5n = add(Q4c, [-0.035, -0.06, -0.14]), Q5s = add(Q5n, [0.012, 0.015, 0.05]), Q6n = add(Q5s, [0.02, 0.02, 0.04]);
    const T1 = YANK_AT + CATCH, T2 = T1 + SAG, T3 = T2 + SWING;
    const P0 = -0.2, P1 = -0.08, P2 = P1 + ((3 * (P1 - P0)) / CATCH) * (0.3 / 4);   // pitch: on, through the catch, crown forward
    const creak = ['creak', { strength: 0.6, bulk: 0.5, at: 'ring' }], creak2 = ['creak', { strength: 0.35, bulk: 0.3, at: 'ring' }];
    const tail = NEW ? [
      { at: PU[2] + 0.62, dur: DRIFT, how: 'strike', set: { pos: Q4n } },
      { at: PU[2] + 0.62, dur: DRIFT, how: 'creep', set: { rot: [P0, 0.06] } },
      { at: YANK_AT, dur: CATCH, how: 'lunge', set: { pos: Q4c }, cue: creak },
      { at: YANK_AT, dur: CATCH, how: 'strike', set: { rot: [P1, 0.05] } },
      { at: T1, dur: 0.3, how: 'lunge', set: { rot: [P2, 0.04] } },
      { at: YANK_AT, dur: 0.1, how: 'lunge', set: { c: 0.45 } },
      { at: YANK_AT + 0.22, dur: 0.5, how: 'smooth', set: { c: 0 } },
      { at: T1, dur: SAG, how: 'smooth', set: { pos: Q5n } },
      { at: T1 + 0.3, dur: 0.55, how: 'smooth', set: { rot: [-0.05, 0.05] } },
      { at: T2, dur: SWING, how: 'smooth', set: { pos: Q5s } },
      { at: T1 + 0.85, dur: 0.6, how: 'smooth', set: { rot: [0.03, 0.04] } },
      { at: T1 + 1.45, dur: PRESENT - T1 - 1.45, how: 'creep', set: { rot: [0, 0.03] } },
      // the line takes its weight again at the end of the swing
      { at: T3, dur: PRESENT - T3, how: 'creep', set: { pos: Q6n }, cue: creak2 },
    ] : [
      { at: PU[2] + 0.62, dur: YANK_AT - PU[2] - 0.62, how: 'creep', set: { pos: Q4d, rot: [-0.18, 0.08] } },
      // pulled up short: tilted all at once, a spasm through the bell, and a dead stop
      { at: YANK_AT, dur: YS - YANK_AT, how: 'snap', set: { pos: Q5, rot: [0.16, -0.4] } },
      { at: YS, hold: HOLD, cue: creak },
      { at: YS, dur: 0.03, how: 'lunge', set: { c: 0.55 } },
      { at: YS + HOLD, dur: 0.4, how: 'smooth', set: { c: 0 }, cue: creak2 },
      { at: YS + HOLD, dur: PRESENT - YS - HOLD, how: 'creep', set: { pos: Q6, rot: [0.2, -0.47] } },
    ];
    // the bob begins once the bell is back on the line
    const BOB0 = NEW ? T2 : YS + HOLD;
    // A stroke: D41 gives the bell its way as it squeezes (JET, the squeeze's own length), faster and faster
    // ('strike'), then lets it coast off that speed ('lunge'). The share a of the way taken in the squeeze
    // matches the two speeds where they meet (3a/JET = 4(1 - a)/(dur - JET)). It used to leave at full speed
    // on the frame the squeeze began: 0.2 to 15 a second in one frame on the stroke out of the room.
    const JET = 0.07;
    const stroke = (at, dur, from, fromRot, pos, rot) => {
      if (!NEW) return [{ at, dur, how: 'lunge', set: { pos, rot } }];
      const a = (4 * JET) / (3 * dur + JET);
      return [
        { at, dur: JET, how: 'strike', set: { pos: mixA(from, pos, a), rot: mixA(fromRot, rot, a) } },
        { at: at + JET, dur: dur - JET, how: 'lunge', set: { pos, rot } },
      ];
    };
    const script = makeBeats({
      init: { fill: 0, grow: 0, c: 0, dim: 0, rings: 0, pos: Q0, rot: [0.05, 0] },
      beats: [
        { at: 0, dur: 0.75, how: 'smooth', set: { fill: 1 } },
        // each squeeze arrives at full force, holds a moment and lets go evenly, done before the next
        { at: PU[0], dur: 0.07, how: 'lunge', set: { c: 1 }, cue: wet },
        { at: PU[0] + 0.15, dur: 0.5, how: 'smooth', set: { c: 0 } },
        { at: PU[1], dur: 0.07, how: 'lunge', set: { c: 1 }, cue: wet },
        { at: PU[1] + 0.15, dur: 0.48, how: 'smooth', set: { c: 0 } },
        { at: PU[2], dur: 0.07, how: 'lunge', set: { c: 1 }, cue: wet },
        { at: PU[2] + 0.15, dur: 0.55, how: 'smooth', set: { c: 0 } },
        { at: PU[2], dur: 0.62, how: 'smooth', set: { grow: 1 } },
        // the rings light and the room dims (Robin: "the ambient light dims"); they go out as it settles
        { at: 1.5, dur: 0.3, how: 'lunge', set: { rings: 1 } },
        { at: 1.5, dur: 0.6, how: 'smooth', set: { dim: 1 } },
        { at: 8.4, dur: 0.6, how: 'step3', set: { rings: 0 } },
        { at: 8.4, dur: 0.6, how: 'smooth', set: { dim: 0.45 } },
        // the lurches: each contraction throws it forward, and it drifts on a little between
        { at: 0, dur: PU[0], how: 'creep', set: { pos: Q0d, rot: [0.08, 0] } },
        ...stroke(PU[0], 0.42, Q0d, [0.08, 0], Q1, [0.18, 0]),
        { at: PU[0] + 0.42, dur: PU[1] - PU[0] - 0.42, how: 'creep', set: { pos: Q1d, rot: [0.21, 0] } },
        ...stroke(PU[1], 0.42, Q1d, [0.21, 0], Q2, [0.3, 0]),
        { at: PU[1] + 0.42, dur: PU[2] - PU[1] - 0.42, how: 'creep', set: { pos: Q2d, rot: [0.26, 0] } },
        ...stroke(PU[2], 0.62, Q2d, [0.26, 0], Q4, [-0.15, 0.07]),
        ...tail,
      ],
    });
    const still = M.freeze(script.holds.map(([at, dur]) => [at, dur, 0]));
    // and back: the springs run on the stopped clock, so in the dead stop the fronds stop with the bell
    const unstill = (tc) => { let r = tc; for (const [at, dur] of script.holds) if (r > at) r += dur; return r; };

    /* ---- The bell's surface: one function on the CPU, the same in the shader ---- */
    /** A point on a bell of shape sh: phi 0 apex to 1 margin, column j round, the inner surface if inner. */
    const surf = (sh, phi, j, inner, out) => surfAt(sh, phi, (j / COLS) * Math.PI * 2, inner, out);
    function surfAt(sh, phi, th, inner, out) {
      const { R, H, c, wr } = sh;
      const lobe = 1 + 0.05 * Math.cos(th * 8) * phi * phi * phi + wr * 0.13 * Math.sin(th * 5 + phi * 4) * phi;
      // eight radial canals stand proud of the dome
      const canal = 0.022 * Math.pow(Math.abs(Math.cos(th * 4)), 14) * Math.sin(phi * Math.PI) * (1 - wr * 0.6);
      const flare = (1 - c) * 0.09 * smooth(0.7, 1, phi);
      const sp = Math.sin(phi * Math.PI * 0.5);
      const th2 = inner ? 0.055 * (1 - phi) + 0.01 : 0;
      const rr = R * sp * (1 - c * 0.3 * phi * phi) * lobe + flare * R + canal * sp - th2 * 0.55;
      const yy = (H * Math.pow(Math.max(1e-5, Math.cos(phi * Math.PI * 0.5)), 0.8) - flare * 0.4 * H + wr * 0.03 * Math.sin(th * 7) * phi + canal * Math.cos(phi * 1.4) - th2) * (1 + LONG * c);
      return out.set(rr * Math.cos(th), yy, -rr * Math.sin(th));
    }
    const shapeU = () => ({ R: uniform(0.27), H: uniform(0.075), c: uniform(0), wr: uniform(1) });
    const U = shapeU(), Up = shapeU();
    const surfT = (u, phi, th, inner) => {
      const lobe = float(1).add(cos(th.mul(8)).mul(phi.mul(phi).mul(phi)).mul(0.05)).add(u.wr.mul(0.13).mul(sin(th.mul(5).add(phi.mul(4)))).mul(phi));
      const canal = pow(max(abs(cos(th.mul(4))), 1e-4), 14).mul(sin(phi.mul(Math.PI))).mul(float(1).sub(u.wr.mul(0.6))).mul(0.022);
      const flare = float(1).sub(u.c).mul(smoothstep(0.7, 1, phi)).mul(0.09);
      const sp = sin(phi.mul(Math.PI / 2));
      const th2 = float(1).sub(phi).mul(0.055).add(0.01).mul(inner);
      const rr = u.R.mul(sp).mul(float(1).sub(u.c.mul(0.3).mul(phi).mul(phi))).mul(lobe).add(flare.mul(u.R)).add(canal.mul(sp)).sub(th2.mul(0.55));
      const yy = u.H.mul(pow(max(cos(phi.mul(Math.PI / 2)), 1e-5), 0.8)).sub(flare.mul(u.H).mul(0.4)).add(u.wr.mul(0.03).mul(sin(th.mul(7))).mul(phi))
        .add(canal.mul(cos(phi.mul(1.4)))).sub(th2).mul(float(1).add(u.c.mul(LONG)));
      return vec3(rr.mul(cos(th)), yy, rr.mul(sin(th)).negate());
    };
    /** The vertex: its place on the surface, scaled about the bell's middle for a gas shell, its normal from
     *  two finite differences, and where it was last frame. */
    const domeNode = () => Fn(() => {
      const d = attribute('dome', 'vec4');
      const phi = d.x, th = d.y, inner = d.z, k = d.w;
      const mid = (u) => vec3(0, u.H.mul(0.42), 0);
      const at = (u) => mid(u).add(surfT(u, phi, th, inner).sub(mid(u)).mul(k));
      const pn = max(phi, 0.02), e = 0.012;
      const p0 = surfT(U, pn, th, inner);
      const n = normalize(cross(surfT(U, pn.add(e), th, inner).sub(p0), surfT(U, pn, th.add(e), inner).sub(p0))).mul(float(1).sub(inner.mul(2)));
      normalLocal.assign(n);
      positionPrevious.assign(at(Up));
      return at(U);
    })();
    /** A grid over the surface: outer rows apex to margin, then (if inner) inner rows margin to apex, once per
     *  shell scale. */
    function domeGeometry(shells, inner) {
      const rows = inner ? PROWS * 2 : PROWS, cols = COLS + 1, per = rows * cols;
      const dome = new Float32Array(shells.length * per * 4), uvs = new Float32Array(shells.length * per * 2), idx = [];
      shells.forEach((k, s) => {
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
          const isIn = i >= PROWS, phi = isIn ? 1 - (i - PROWS) / (PROWS - 1) : i / (PROWS - 1), v = s * per + i * cols + j;
          dome.set([phi, (j / COLS) * Math.PI * 2, isIn ? 1 : 0, k], v * 4);
          uvs[v * 2] = j / COLS; uvs[v * 2 + 1] = i / (rows - 1);
          if (i < rows - 1 && j < COLS) { const a = v, b = a + cols; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(shells.length * per * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(shells.length * per * 3), 3));
      g.setAttribute('dome', new THREE.BufferAttribute(dome, 4));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex(idx);
      return g;
    }

    /* ---- Materials ---- */
    const MAT = makeMaterials(kit);
    const dimU = uniform(0), gasU = uniform(0), ringU = uniform(0);
    // the skin: much more translucent (Robin), the frame behind bent through it, a strong rim that glows
    // purple as the room dims
    // (a lit mass, coordinator 6 Dec: the frame behind shows through the middle, bent and tinted, while a
    // pale body glow and a bright rim give the dome its silhouette)
    const skinMat = MAT.make('glass', '#E4D8F6', { rough: 0.12, opacity: 0.4, rim: 2.2, rimPow: 2.2 });
    refract(kit, skinMat, { bend: 0.07, tint: [0.78, 0.7, 1.0], alpha: 0.6, greyClear: 0.5 });
    skinMat.emissiveNode = color('#8F66D9').mul(0.1).add(color('#EBDDFF').mul(rimOf(2.6).mul(dimU.mul(0.8).add(0.45)))).mul(lit);
    skinMat.positionNode = domeNode();
    // the gas: dark, churning purple, seen from inside each shell
    const gasMat = kit.mat('#1A0C2E', { rough: 0.95, opacity: 0.72 });
    gasMat.side = THREE.BackSide;
    {
      const T = kit.uniforms.time;
      const churn = mx_noise_float(positionLocal.mul(7).add(vec3(0, T.mul(0.35), T.mul(-0.2)))).mul(0.5).add(0.5);
      const swirl = mx_noise_float(positionLocal.mul(3.1).add(vec3(T.mul(0.17), 0, 0))).mul(0.5).add(0.5);
      gasMat.emissiveNode = color('#7B3FD6').mul(churn.mul(swirl).pow(1.4).mul(3.0).add(0.3)).mul(gasU).mul(lit);
    }
    gasMat.positionNode = domeNode();
    // the rings: blade-bright at both edges of a thin band (Robin: "look sharp ... might damage you")
    const ringMat = kit.mat('#F4ECFF', { rough: 0.3, side: 'double' });
    ringMat.emissiveNode = color('#D9BEFF').mul(pow(abs(uv().y.mul(2).sub(1)), 5).mul(5).add(1.4)).mul(ringU).mul(lit);
    // the fronds pale and lit from within, so they read against the doors at any size
    const tendrilMat = MAT.make('glass', '#E6DAF8', { rough: 0.3, opacity: 0.88, rim: 1.2, rimPow: 2 });
    tendrilMat.emissiveNode = color('#C4A6F4').mul(rimOf(2).mul(0.7).add(0.32)).mul(gasU.mul(0.6).add(0.4)).mul(lit);
    const armMat = MAT.make('glass', '#F1DDF4', { rough: 0.3, opacity: 0.85, rim: 1.2, rimPow: 2 });
    armMat.emissiveNode = color('#D9AEE8').mul(rimOf(2).mul(0.6).add(0.28)).mul(gasU.mul(0.6).add(0.4)).mul(lit);

    /* ---- Meshes ---- */
    const bell = new THREE.Group();
    root.add(bell);
    const skin = kit.mesh(domeGeometry([1], true), skinMat);
    const gas = new THREE.Mesh(domeGeometry(SHELLS, false), gasMat);
    // the clip check's copy of domeNode (ENTITY-SYSTEM.md, "Shader-posed meshes"): this frame's shape
    const ush = { R: 0, H: 0, c: 0, wr: 0 };
    for (const m of [skin, gas]) {
      m.frustumCulled = false;
      const d = m.geometry.attributes.dome.array;
      m.userData.vertexAt = (i, v) => {
        ush.R = U.R.value; ush.H = U.H.value; ush.c = U.c.value; ush.wr = U.wr.value;
        const k = d[i * 4 + 3], my = ush.H * 0.42;
        surfAt(ush, d[i * 4], d[i * 4 + 1], d[i * 4 + 2], v);
        return v.set(v.x * k, my + (v.y - my) * k, v.z * k);
      };
    }
    // drawn after the skin, whose backdrop (the frame behind, bent) is read before it: the gas lies over it
    gas.renderOrder = 1;
    const RINGS = 3;
    const rings = kit.instanced(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true), ringMat, RINGS);
    rings.castShadow = false;
    rings.frustumCulled = false;
    bell.add(gas, skin, rings);
    const eyes = NEW ? null : makeEyes(kit, RIM_EYES, { pupil: 'slit', seed: 909, palette: { skin: '#CDBFE6' } });
    if (eyes) { eyes.group.traverse((o) => { o.frustumCulled = false; }); bell.add(eyes.group); }
    // D41's fronds are hair: four sides round is round enough at a hundredth of a unit
    const tend = makeStrands(kit, tendrilMat, { count: NTEN, rows: T_ROWS, radial: NEW ? 4 : 5 });
    const arms = makeStrands(kit, armMat, { count: ARMS, rows: A_ROWS, radial: 8 });
    root.add(tend.mesh, arms.mesh);

    // D41's core: a knot of spines floating in the gas, turning over and over. A small icosahedron with a
    // spine out of each of its twelve corners and its twenty faces (the corners' spines the longer), merged
    // into one mesh a unit across at the longest spine. Emissive only, white-hot at the heart and violet at
    // the points, on a pulse of its own; it lights nothing (no light at run time, decision D3).
    const coreU = uniform(0);
    let core = null;
    if (NEW) {
      const parts = [new THREE.IcosahedronGeometry(0.3, 0)];
      const ico = new THREE.IcosahedronGeometry(1, 0).getAttribute('position'), dirs = [];
      const seen = new Set(), add3 = (x, y, z, long) => {
        const key = [x, y, z].map((v) => v.toFixed(3)).join();
        if (!seen.has(key)) { seen.add(key); dirs.push([x, y, z, long]); }
      };
      for (let i = 0; i < ico.count; i++) add3(ico.getX(i), ico.getY(i), ico.getZ(i), true);
      for (let i = 0; i < ico.count; i += 3) {
        const cx = (ico.getX(i) + ico.getX(i + 1) + ico.getX(i + 2)) / 3, cy = (ico.getY(i) + ico.getY(i + 1) + ico.getY(i + 2)) / 3, cz = (ico.getZ(i) + ico.getZ(i + 1) + ico.getZ(i + 2)) / 3;
        const l = Math.hypot(cx, cy, cz);
        add3(cx / l, cy / l, cz / l, false);
      }
      const up = V(0, 1, 0), dq = new THREE.Quaternion(), cr = kit.rng(9041);
      for (const [x, y, z, long] of dirs) {
        const len = long ? cr.range(0.78, 1) : cr.range(0.45, 0.68), base = long ? 0.085 : 0.06;
        const g = new THREE.ConeGeometry(base, len - 0.22, 5, 1);
        g.translate(0, 0.22 + (len - 0.22) / 2, 0);
        g.applyQuaternion(dq.setFromUnitVectors(up, V(x, y, z)));
        parts.push(g.toNonIndexed());
      }
      const geo = mergeGeometries(parts);
      const coreMat = kit.mat('#1A0A2E', { rough: 0.6 });
      const len = positionLocal.length();
      const heat = color('#FFF1FF').mul(3.2).mix(color('#B57BFF').mul(1.6), smoothstep(0.3, 0.85, len)).mix(color('#7A3CE0').mul(1.1), smoothstep(0.85, 1, len));
      coreMat.emissiveNode = heat.mul(coreU).mul(lit);
      core = new THREE.Mesh(geo, coreMat);
      core.castShadow = false; core.receiveShadow = false;
      core.visible = false;
      bell.add(core);
    }

    // The light it casts, faked. A purple wash added to the calendar face round the bell, falling off as a
    // point light's does on a plane (Lambert's cosine over the square of the distance, z^3 / (d^2 + z^2)^1.5),
    // and a soft dark patch under it. Both keep off the opening itself, and are drawn only while it is out.
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const lightAt = uniform(new THREE.Vector3(0, 0, 1)), lightK = uniform(0), shadeK = uniform(0), shadeAt = uniform(new THREE.Vector2());
    const FACE = 4.5;
    const faceXY = positionLocal.xy;
    const offOpening = float(1).sub(smoothstep(-0.015, 0.015, float(w2).sub(abs(faceXY.x))).mul(smoothstep(-0.015, 0.015, float(h2).sub(abs(faceXY.y)))));
    // only on the panel (kit.face): a rounded rectangle, softened over a few hundredths; in the lab, anywhere
    // the disc below allows
    const FC = kit.face();
    const onFace = FC
      ? (() => {
        const c = vec2((FC.x0 + FC.x1) / 2, (FC.y0 + FC.y1) / 2), hs = vec2((FC.x1 - FC.x0) / 2 - FC.r, (FC.y1 - FC.y0) / 2 - FC.r);
        const q = max(abs(faceXY.sub(c)).sub(hs), vec2(0, 0));
        return float(1).sub(smoothstep(FC.r - 0.03, FC.r, q.length()));
      })()
      : float(1);
    // and gone before the quad's edge, wherever the panel runs on past it
    const mask = offOpening.mul(onFace).mul(float(1).sub(smoothstep(FACE * 0.3, FACE * 0.49, faceXY.length())));
    const washMat = kit.mat('#000000', { rough: 1, opacity: 0.999 });
    washMat.blending = THREE.AdditiveBlending;
    {
      const d = faceXY.sub(lightAt.xy), z = max(lightAt.z, 0.12);
      const fall = z.mul(z).mul(z).div(pow(dot(d, d).add(z.mul(z)), 1.5));
      // added as it is, with none of the room's lighting on the quad itself
      washMat.outputNode = vec4(color(PURPLE).mul(fall.mul(lightK).mul(mask)).mul(lit), 1);
    }
    const shadeMat = kit.mat('#05030A', { rough: 1, opacity: 0.999 });
    {
      const d = faceXY.sub(shadeAt).mul(vec2(1, 1.8));
      shadeMat.opacityNode = float(1).sub(smoothstep(0, 0.55, d.length().div(max(lightAt.z.mul(0.4).add(0.2), 0.2)))).mul(shadeK).mul(mask).mul(lit);
    }
    const quad = (m, z) => {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(FACE, FACE, 1, 1), m);
      q.position.z = z; q.castShadow = false; q.receiveShadow = false; q.frustumCulled = false; q.visible = false;
      q.raycast = () => {};
      root.add(q);
      return q;
    };
    const shade = quad(shadeMat, 0.004), wash = quad(washMat, 0.006);
    // Decision D3. Chosen: the light is faked as above. Alternative: the wash and shadow stay hidden and the
    // bell borrows the one shadowless lamp made at startup (root.userData.glow, ENTITY-SYSTEM.md "Light").
    const fakeLight = chosen('D3');
    const lent = { k: 0, colour: PURPLE, at: new THREE.Vector3(), distance: 4, decay: 1.6 };
    if (!fakeLight) root.userData.glow = lent;

    /* ---- The ropes ---- */
    const ropes = [];
    // D41: the tie is the frond that leaves the margin nearest the back (column 13.6 of 48, 102 degrees round)
    const TIE = NEW ? 12 : TETHER;
    if (NEW) {
      // forty-four hairs, a little uneven round the margin, each with its own length, weight in the wind
      // (blow) and flutter (fl, in hertz)
      for (let k = 0; k < FINE; k++) {
        const j = ((k + 0.5 + (k === TIE ? 0 : r.range(-0.3, 0.3))) / FINE) * COLS;
        ropes.push({ kind: 'tendril', k, j, rows: T_ROWS, L: k === TIE ? 1.6 : r.range(1.1, 1.9), rad: k === TIE ? 0.012 : r.range(0.006, 0.0095), ph: r.range(0, 6.28), curl: r.sign() * r.range(0.6, 1.1), spread: r.range(-0.7, 0.7), yank: false, blow: r.range(0.35, 0.6), fl: r.range(1.1, 1.6) });
      }
      for (let k = 0; k < ARMS; k++) ropes.push({ kind: 'arm', k, a: (k / ARMS) * Math.PI * 2 + 0.4, rows: A_ROWS, L: r.range(0.8, 1.05), rad: r.range(0.026, 0.032), ph: r.range(0, 6.28), curl: r.sign() * 0.7, spread: r.range(-0.4, 0.4), yank: false, blow: r.range(0.15, 0.25), fl: r.range(0.7, 0.9) });
    } else {
      for (let k = 0; k < TENDRILS; k++) {
        const j = k === TETHER ? 14 : Math.round(((k + 0.5) / TENDRILS) * COLS) % COLS;
        ropes.push({ kind: 'tendril', k, j, rows: T_ROWS, L: r.range(1.35, 1.9), rad: r.range(0.022, 0.03), ph: r.range(0, 6.28), curl: r.sign() * r.range(0.6, 1.1), spread: r.range(-0.7, 0.7), yank: r() < 0.3 });
      }
      for (let k = 0; k < ARMS; k++) ropes.push({ kind: 'arm', k, a: (k / ARMS) * Math.PI * 2 + 0.4, rows: A_ROWS, L: r.range(0.8, 1.05), rad: 0.07, ph: r.range(0, 6.28), curl: r.sign() * 0.7, spread: r.range(-0.4, 0.4), yank: false });
    }
    const tieRope = ropes[TIE];
    // Each frond and arm keeps its own time out front, underwater, no two alike: its own lag behind the bell,
    // and gestures of its own while the bell is still (between the third lurch and the yank, and between the
    // soft pulses of the bob), so that the bell and its fronds take turns. A gesture goes out and comes back:
    // a sideways sweep, a curl of the lower length up on itself, or a contraction towards the margin.
    const KINDS = ['sweep', 'curl', 'shrink'];
    const toTc = (x) => (x > YS ? x - HOLD : x);
    // the bell is still in these slots: between the bob's soft pulses (at about 4.1, 6.0, 7.9 s), each window
    // halved. The fronds go round the ring in fours of three (by n): each four takes its own slot in the
    // first two windows and one half of the last, so a frond and the ones beside it never gesture together
    const SLOTS = [[4.45, 5.1], [5.1, 5.75], [6.35, 7.0], [7.0, 7.65], [8.25, 8.6], [8.6, 8.95]];
    // how late each trails the bell, low and high side by side, so neighbours never swing back as one
    const LAGK = [0.45, 1.9, 1.2, 0.45, 1.9, 0, 1.2, 0.45, 1.9, 1.2, 0.45, 0.45, 1.2, 1.9, 1.9, 0.6, 1.9, 0.6, 1.2, 0.45];
    ropes.forEach((rope, n) => {
      // (D41: low and high side by side still, each its own)
      rope.lagK = NEW ? (n % 2 ? r.range(1.2, 1.9) : r.range(0.3, 0.75)) : LAGK[n];
      const third = Math.floor((n + 1) / 3);
      rope.draws = rope.kind !== 'arm' && rope !== tieRope && third % 2 === 1;
      const a = r.range(0, Math.PI * 2);
      rope.fd = [Math.cos(a), Math.abs(Math.sin(a)) * 0.6];
      rope.gs = [];
      // D41: no gestures; the wind moves them
      if (rope === tieRope || NEW) return;
      const c = third % 4;
      [c, 4 + (c % 2)].forEach((si, k) => {
        const [w0, w1] = SLOTS[si], dur = (w1 - w0) * r.range(0.85, 0.95);
        const at = w0 + r() * (w1 - w0 - dur);
        rope.gs.push({ at: toTc(at), dur, kind: KINDS[(c + k + (n % 2)) % 3], A: r.range(0.85, 1.1) * dur * 1.1 });
      });
    });
    // how far round the bell towards the viewer a rope hangs (0 behind, 1 in front; the arms in between)
    for (const rope of ropes) rope.front = rope.kind === 'arm' ? 0.5 : (1 - Math.sin((rope.j / COLS) * Math.PI * 2)) / 2;
    let off = 0;
    for (const rope of ropes) { rope.off = off; off += rope.rows * 3; }
    const DIMS = off;
    // the drag of water: the root follows at once, the tip slowly (a time constant near a fifth of a second);
    // the tie, fast along its length (a fiftieth of a second), so a jerk at the bell travels down it to the ring
    const omega = new Array(DIMS);
    for (const rope of ropes) for (let i = 0; i < rope.rows; i++) {
      const f = i / (rope.rows - 1), isArm = rope.kind === 'arm';
      // the fronds on the viewer's side of the bell answer a little sooner than those behind (the front leads)
      const front = rope.front;
      const w = i === 0 || (rope === tieRope && i === rope.rows - 1) ? 400 : rope === tieRope ? 45 : lerp(isArm ? 24 : 30, isArm ? 8 : rope.draws ? 7 : 5, Math.sqrt(f)) * lerp(0.8, 1.2, front);
      for (let d = 0; d < 3; d++) omega[rope.off + i * 3 + d] = w;
    }
    const springs = makeSprings(DIMS, { omega, step: 1 / 60, warm: 0.8 });

    /* ---- The performance as pure functions of t ---- */
    const sv = [0, 0, 0], rv = [0, 0];
    const eu = new THREE.Euler();
    function poseAt(t, p, q) {
      script.get('pos', t, sv); script.get('rot', t, rv);
      p.set(sv[0], sv[1], sv[2]).addScaledVector(shift, smooth(0.3, 1.7, sv[2]));
      q.setFromEuler(eu.set(rv[0], 0, rv[1]));
    }
    // the trailing fronds look up where the bell was hundreds of times a frame; they read a table
    const NT = Math.ceil(PRESENT * POSE_HZ) + 2, PT = new Float32Array(NT * 3);
    const fillTable = () => { for (let f = 0; f < NT; f++) { poseAt(f / POSE_HZ, tmpT, qT0); PT[f * 3] = tmpT.x; PT[f * 3 + 1] = tmpT.y; PT[f * 3 + 2] = tmpT.z; } };
    const tmpT = V(0, 0, 0), qT0 = new THREE.Quaternion();
    const posFast = (t, out) => {
      const x = Math.max(0, Math.min(NT - 1.001, t * POSE_HZ)), f = Math.floor(x), u = x - f, a = f * 3;
      return out.set(PT[a] + (PT[a + 3] - PT[a]) * u, PT[a + 1] + (PT[a + 4] - PT[a + 1]) * u, PT[a + 2] + (PT[a + 5] - PT[a + 2]) * u);
    };
    /** The bell's shape at t: it fills, fast then slower (in one ease, D122.9; on held frames, alt), and grows once more as it rises. */
    function shapeAt(t, sh) {
      const fill = script.get('fill', t < 0.8 && !D122_9 ? Math.floor(t * 12) / 12 : t), grow = script.get('grow', t);
      sh.R = 0.2 + 0.13 * fill + Math.max(0, ROUT * fit.G - 0.33) * grow;
      sh.H = 0.05 + 0.23 * fill + Math.max(0, HOUT * fit.G - 0.28) * grow;
      sh.c = script.get('c', t);
      sh.wr = 0;
      return sh;
    }

    // The tray: the sill a rope passes over, and the ring the tie is fastened to.
    const ANCHOR0 = V(-0.2, floorY + 0.022, -cavity.d + 0.12);
    const anchor = () => (kit.interior?.prop ? kit.interior.prop('ring')?.p : null) ?? ANCHOR0;
    const fy = (rad) => floorY + rad + 0.004;
    const stackX = () => (kit.fold ? kit.fold.x1 : -0.35);
    const K = Array.from({ length: 8 }, () => V(0, 0, 0));
    const C1 = V(0, 0, 0), C2 = V(0, 0, 0), F = V(0, 0, 0);
    function sillPoints(Rt, rad) {
      const cx = Math.max(stackX() + rad + 0.03, Math.min(halfW - rad - 0.03, Rt.x));
      C1.set(cx, fy(rad), rad * 1.3 + 0.004);
      C2.set(cx, fy(rad), -0.03);
    }
    /* Three keys along the floor, kept in a patch clear of the face and the boards: deep in the tray while the
     * bell is inside, or up to the sill right of the boards once it hangs over it. */
    function floorRun(n, from, a, curl, rem, rad, sill) {
      let x = from.x, z = from.z, h = a;
      const x0 = (sill ? Math.max(-halfW, stackX()) : -halfW) + rad + 0.03, x1 = halfW - rad - 0.03;
      const z0 = -cavity.d + rad + 0.03, z1 = sill ? -0.03 : -0.36;
      for (let i = 0; i < 3; i++) {
        const l = rem * [0.4, 0.35, 0.25][i];
        x += Math.cos(h) * l; z += Math.sin(h) * l; h += curl;
        x = Math.max(x0, Math.min(x1, x)); z = Math.max(z0, Math.min(z1, z));
        K[n++].set(x, from.y, z);
      }
      return n;
    }
    function overRem(Rt, rope, L) {
      sillPoints(Rt, rope.rad);
      return L - Rt.distanceTo(C1) - C1.distanceTo(C2);
    }
    /** In the box a rope falls to the floor and trails; out of it, it runs back over the sill and trails on
     *  the floor inside until its tail is drawn out. -1 once it hangs free. */
    function ropeKeys(Rt, rope, L, centre, free) {
      let n = 0;
      K[n++].copy(Rt);
      if (Rt.z < 0) {
        const y = fy(rope.rad);
        let rem = L;
        if (Rt.y > y) { F.set(Rt.x, y, Rt.z); rem -= Rt.y - y; K[n++].copy(F); } else F.copy(Rt);
        const a = Math.atan2(Rt.z - centre.z, Rt.x - centre.x) * 0.6 - Math.PI / 2 * 0.4 + rope.spread * 0.3;
        return floorRun(n, F, a, rope.curl * 0.5, Math.max(0, rem), rope.rad, false);
      }
      if (!free) {
        const rem = overRem(Rt, rope, L);
        if (rem > 0) { K[n++].copy(C1); K[n++].copy(C2); return floorRun(n, C2, -Math.PI / 2 + rope.spread, rope.curl * 0.4, rem, rope.rad, true); }
      }
      return -1;
    }
    /** n points at even arc length along keys K[0..m), out to length L. */
    function sampleKeys(m, L, P, n) {
      let total = 0;
      for (let i = 0; i < m - 1; i++) total += K[i].distanceTo(K[i + 1]);
      L = Math.min(L, total);
      let seg = 0, segStart = 0, segLen = K[1].distanceTo(K[0]);
      for (let i = 0; i < n; i++) {
        const s = (L * i) / (n - 1);
        while (seg < m - 2 && s > segStart + segLen) { segStart += segLen; seg++; segLen = K[seg + 1].distanceTo(K[seg]); }
        const u = segLen > 1e-9 ? (s - segStart) / segLen : 0;
        P[i].copy(K[seg]).lerp(K[seg + 1], Math.min(1, u));
      }
    }
    const rootAt = (rope, sh, mat, out) => (rope.kind === 'arm'
      ? out.set(Math.cos(rope.a) * 0.2 * sh.R, sh.H * 0.15, -Math.sin(rope.a) * 0.2 * sh.R).applyMatrix4(mat)
      : surf(sh, 0.98, rope.j, false, out).applyMatrix4(mat));

    // When does each rope slip off the sill? Found once from the bare performance at 60 a second. The tie is
    // exactly as long as the way from the bell, over the sill, to the ring at the moment it goes taut.
    const tieLen = { L: 0 };
    function ropeTimes() {
      fillTable();
      const shT = { R: 0, H: 0, c: 0, wr: 0 }, pT = V(0, 0, 0), qT = new THREE.Quaternion(), mT = new THREE.Matrix4(), one = V(1, 1, 1), Rt = V(0, 0, 0);
      for (const rope of ropes) rope.slipAt = Infinity;
      for (let f = 0; f <= PRESENT * 60; f++) {
        const t = f / 60;
        poseAt(t, pT, qT); shapeAt(t, shT); mT.compose(pT, qT, one);
        for (const rope of ropes) {
          if (rope === tieRope || rope.slipAt < Infinity) continue;
          rootAt(rope, shT, mT, Rt);
          if (Rt.z >= 0 && overRem(Rt, rope, rope.L) <= 0) rope.slipAt = t;
        }
      }
      poseAt(YANK_AT, pT, qT); shapeAt(YANK_AT, shT); mT.compose(pT, qT, one);
      surf(shT, 0.98, tieRope.j, false, Rt).applyMatrix4(mT);
      sillPoints(Rt, tieRope.rad);
      tieLen.L = Rt.distanceTo(C1) + C1.distanceTo(C2) + C2.distanceTo(ANCHOR0);
    }
    ropeTimes();

    /* ---- The static form ---- */
    const SB = V(0.06, floorY + 0.073, -cavity.d * 0.55);
    const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.3, -0.05));
    const SHAPE0 = { R: 0.27, H: 0.075, c: 0, wr: 1 };
    const staticP = ropes.map((rope) => {
      const pts = [];
      if (rope.kind === 'arm') {
        for (let i = 0; i < rope.rows; i++) {
          const f = i / (rope.rows - 1), a = rope.a + f * 1.6;
          pts.push(V(SB.x + Math.cos(a) * f * 0.2, floorY + 0.03 - f * 0.012, SB.z - Math.sin(a) * f * 0.2));
        }
        return pts;
      }
      const a0 = (rope.j / COLS) * Math.PI * 2;
      for (let i = 0; i < rope.rows; i++) {
        const f = i / (rope.rows - 1);
        let p;
        if (rope === tieRope) {
          const m = V(SB.x + Math.cos(a0) * 0.27, floorY + 0.012, SB.z - Math.sin(a0) * 0.27 * 0.9);
          p = m.lerp(ANCHOR0, f); p.x += Math.sin(Math.PI * f) * 0.04; p.y = floorY + 0.012;
        } else {
          const a = a0 + rope.curl * f * 2.5, rad = 0.2 + f * 0.22;
          p = V(SB.x + Math.cos(a) * rad, floorY + 0.012, SB.z - Math.sin(a) * rad * 0.9);
        }
        p.x = Math.max(-halfW + 0.05, Math.min(halfW - 0.05, p.x));
        p.z = Math.max(-cavity.d + 0.06, Math.min(-0.46, p.z));
        pts.push(p);
      }
      return pts;
    });
    const staticRopes = new Float64Array(DIMS);
    ropes.forEach((rope, n) => { for (let i = 0; i < rope.rows; i++) staticRopes.set(staticP[n][i].toArray(), rope.off + i * 3); });

    /* ---- The bell at a moment: pose and shape, with the settle, the strain, the bob and the walls ---- */
    // (D41: through the middle of the opening; at 0.1 to the right the margin caught the frame's right edge and was
    // thrown 0.04 back out of the face, then dragged along the right wall all the way in)
    const retract = NEW ? [V(0, 0, 0), V(0.05, 0.0, 0.08), V(0.07, -0.28, -0.6)] : [V(0, 0, 0), V(0.1, 0.0, 0.08), V(0.12, -0.28, -0.6)];
    // (D41: the way back is walked at an even pace, the corner at the face rounded. Halfway through the
    // settle for each leg, as before, the bell came in at 0.13 a frame and left the face at 0.02: it all but
    // stopped dead in the opening, the ropes jolting with it)
    const rA = V(0, 0, 0), rC = V(0, 0, 0);
    function alongRetract(u, out) {
      const [r0, r1, r2] = retract, L1 = r0.distanceTo(r1), L2 = r1.distanceTo(r2), d = Math.min(0.25 * L1, 0.4 * L2, 0.2);
      const at = u * (L1 + L2);
      if (at <= L1 - d) return out.copy(r0).lerp(r1, at / L1);
      if (at >= L1 + d) return out.copy(r1).lerp(r2, Math.min(1, (at - L1) / L2));
      rA.copy(r0).lerp(r1, (L1 - d) / L1); rC.copy(r1).lerp(r2, d / L2);
      const w = (at - (L1 - d)) / (2 * d);
      return out.copy(rA).multiplyScalar((1 - w) * (1 - w)).addScaledVector(r1, 2 * w * (1 - w)).addScaledVector(rC, w * w);
    }
    const qe = new THREE.Quaternion(), tmp = V(0, 0, 0), push = V(0, 0, 0), best = V(0, 0, 0), one = V(1, 1, 1);
    const bellPts = [];
    for (let e = 0; e < 12; e++) bellPts.push({ j: Math.round((e / 12) * COLS) % COLS, phi: 0.98, eye: 0, at: V(0, 0, 0) });
    bellPts.push({ j: 0, phi: 0, eye: 0, at: V(0, 0, 0) });
    const BELL_HULL = bellPts.length;
    // the rim eyes' sockets, which stand about 0.02 proud of the skin once the eyes open (from 0.42 s)
    if (eyes) for (let e = 0; e < RIM_EYES; e++) bellPts.push({ j: Math.round(((e + 0.5) / RIM_EYES) * COLS) % COLS, phi: 0.9, eye: 0.02, at: V(0, 0, 0) });
    /** st: { t, sK (settle), live, down, isStatic, breath, pulse }. Writes p, q, sh and the matrix m. */
    function bellAt(st, p, q, sh, m) {
      const { t, sK, live, down } = st;
      poseAt(t, p, q);
      shapeAt(t, sh);
      // settle: drawn back into the box along the way it came, then deflated
      const back = smooth(0.25, 0.8, sK);
      if (back > 0) {
        retract[0].copy(p);
        if (NEW) alongRetract(back, p);
        else {
          const f = back * 2, i = Math.min(1, Math.floor(f)), u = f - i;
          p.copy(retract[i]).lerp(retract[Math.min(2, i + 1)], back >= 1 ? 1 : u);
        }
        q.slerp(qe.identity(), back);
        // shrunk back to the box's size before it reaches the face, not as it passes through
        const g = 1 - Math.min(1, back * 2.8);
        sh.R = lerp(0.33, sh.R, g); sh.H = lerp(0.28, sh.H, g); sh.c *= g;
      }
      if (down > 0) {
        p.lerp(SB, down); q.slerp(sq, down);
        sh.R = lerp(sh.R, SHAPE0.R, down); sh.H = lerp(sh.H, SHAPE0.H, down); sh.c = lerp(sh.c, 0, down); sh.wr = down;
      }
      // after the dead stop it strains against the tie a moment, then gives up and bobs, as if under water:
      // a slow rise on each soft pulse, a sink between, a lean that lags behind
      if (t >= BOB0) {
        const u = t - BOB0, amp = 0.005 * Math.min(1, u * 6) * (1 - smooth(0.6, 1.8, u)) * live;
        p.x += Math.sin(u * 31) * Math.sin(u * 4.3 + 1) * amp; p.y += Math.cos(u * 23) * amp * 0.8;
        const b = smooth(0.4, 1.8, u) * live, ph = (u * Math.PI * 2) / BOB;
        // a quick rise on each soft pulse and a long slow sink between
        const x = (u + BOB - 0.12 * BOB / 2.7) % BOB, rise = x < 0.4 ? M.ease.smooth(x / 0.4) : 1 - M.ease.smooth((x - 0.4) / (BOB - 0.45));
        p.y += 0.045 * b * (rise - 0.5); p.x += 0.045 * b * Math.sin(ph * 0.43 + 1.1); p.z += 0.03 * b * Math.sin(ph * 0.31);
        sh.c = Math.max(sh.c, 0.15 * b * Math.pow(Math.max(0, Math.sin(ph + 0.9)), 3));
        q.multiply(qe.setFromEuler(eu.set(0.035 * b * (rise - 0.5), 0, 0.02 * b * Math.sin(ph * 0.63 + 0.2))));
      }
      if (st.isStatic) { p.copy(SB); q.copy(sq); Object.assign(sh, SHAPE0); }
      sh.H += st.breath; sh.c = Math.max(sh.c, st.pulse);
      // no larger than the opening lets it be until it is clear of the face (ENTITY-SYSTEM.md, "Staging")
      const room = 0.36 + Math.max(0, p.z - 0.05) * 0.85;
      if (sh.R > room) { const k = room / sh.R; sh.R = room; sh.H *= k; }
      // the margin and crown stay off the walls, the lip and the folded boards: the whole bell gives way to
      // the deepest press
      for (let pass = 0; pass < 2; pass++) {
        m.compose(p, q, one);
        best.set(0, 0, 0);
        // most of the show it is well out in front: one broad test then skips the points (kit.clear)
        // (the margin and crown bound it; the eyes sit inside that, 0.02 proud, and are only posed when needed)
        let reach = 0;
        for (let k = 0; k < BELL_HULL; k++) {
          const b = bellPts[k];
          surf(sh, b.phi, b.j, false, b.at).applyMatrix4(m);
          reach = Math.max(reach, b.at.distanceToSquared(p));
        }
        if (kit.clear(p, Math.sqrt(reach) + 0.1)) break;
        for (let k = BELL_HULL; k < bellPts.length; k++) surf(sh, bellPts[k].phi, bellPts[k].j, false, bellPts[k].at).applyMatrix4(m);
        for (const b of bellPts) {
          push.copy(b.at);
          kit.keepOut(push, 0.045 + b.eye * smooth(0.42, 0.7, t), st.press || 0);
          push.sub(b.at);
          if (push.lengthSq() > best.lengthSq()) best.copy(push);
        }
        if (best.lengthSq() < 1e-12) break;
        p.add(best);
      }
      m.compose(p, q, one);
    }

    /* ---- D41's wind ---- */
    // One breeze across the front of the calendar from the right (WD, along the face and a little out of it),
    // its strength a gust field carried along on it at WU a second: value noise in three octaves (1.6, 0.7 and
    // 0.33 long), so a gust is seen to cross the curtain of fronds from one side to the other. A frond hears
    // the gust at its root and its lower length later (WLAG), and is bent along the wind: out by a share of
    // its length that grows towards the tip (f^1.6, as a cantilever under even drag bends), raised by as much
    // as keeps it near its length (for x = A f^p the length gained is A^2 p^2 / (2(2p - 1)) by f, so 0.58 A^2
    // f^2.2), and fluttering in the stream (a wave down from the root, the faster the gustier). Seek-safe: all
    // of it is a function of the time and the frond's root.
    // Under the gust, each frond is in eddies of its own (wind past a fringe is turbulent at the scale of the
    // gaps between hairs, far finer than a gust): its push swells and slackens and swings off the wind's line
    // at its own two slow rates, each change running down it root to tip. So the curtain leans as one in a
    // gust and every hair in it goes its own way.
    const WD = V(-0.97, 0, 0.24).normalize(), WC = V(WD.z, 0, -WD.x), WU = 1.0, WLAG = 0.35, ELAG = 0.3;
    const hashW = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const vnoise = (x) => { const i = Math.floor(x), u = x - i; return lerp(hashW(i), hashW(i + 1), u * u * (3 - 2 * u)) * 2 - 1; };
    const gustAt = (s) => Math.max(0.12, Math.min(1, 0.5 + 0.55 * (0.65 * vnoise(s / 1.6) + 0.35 * vnoise(s / 0.8 + 17.3))));
    const eddyOf = (n) => Array.from({ length: 4 }, (_, k) => [2 * Math.PI * (0.3 + 0.6 * hashW(n * 13.7 + k * 3.1)), 6.283 * hashW(n * 5.3 + k * 11.9 + 2)]);
    const eddy = (e, a, b, x) => 0.6 * Math.sin(e[a][0] * x + e[a][1]) + 0.4 * Math.sin(e[b][0] * x + e[b][1]);
    if (NEW) ropes.forEach((rope, n) => { rope.eddy = eddyOf(n); });
    function blowAt(p, rope, Lh, f, tc, sW, wz) {
      if (wz <= 0 || f <= 0) return;
      const x = tc - ELAG * f, push = eddy(rope.eddy, 0, 1, x), veer = 0.5 * eddy(rope.eddy, 2, 3, x);
      const G = gustAt(sW - WU * (tc - WLAG * f)), A = rope.blow * wz * Math.max(0.05, G * (1 + 0.4 * push) + 0.1 * push);
      const h = Lh * A * Math.pow(f, 1.6), lift = Lh * 0.58 * A * A * Math.pow(f, 2.2);
      const fl = Math.sin(2 * Math.PI * rope.fl * tc + rope.ph - 3 * f) * (0.3 + 0.7 * G) * 0.035 * f * f * wz;
      const cv = Math.cos(veer), sv = Math.sin(veer);
      p.x += (WD.x * cv + WC.x * sv) * h + WD.x * fl + WC.x * fl * 0.5;
      p.z += (WD.z * cv + WC.z * sv) * h + WD.z * fl + WC.z * fl * 0.5;
      p.y += lift;
    }

    /* ---- The ropes at a moment, written into out (the springs' goal) ---- */
    const PB = Array.from({ length: T_ROWS }, () => V(0, 0, 0)), PS = Array.from({ length: T_ROWS }, () => V(0, 0, 0));
    const Rt = V(0, 0, 0), lagP = V(0, 0, 0), perp = V(0, 0, 0), dv = V(0, 0, 0), perfP = V(0, 0, 0), trailFrom = V(0, 0, 0);
    const tie = { len: 0 };
    function ropesAt(st, bp, sh, mat, out) {
      const { t, sK, live, down } = st;
      const tc = still(t), shorten = smooth(0, 0.35, sK), A = anchor();
      for (let n = 0; n < ropes.length; n++) {
        const rope = ropes[n], isArm = rope.kind === 'arm', P = PB, rowsN = rope.rows;
        const L = rope.L * (1 - 0.7 * shorten);
        rootAt(rope, sh, mat, Rt);
        if (down >= 1) {
          for (let i = 0; i < rowsN; i++) P[i].copy(staticP[n][i]);
        } else if (rope === tieRope) {
          // from the margin (over the sill when out) to the ring; its slack lies on the floor in an S
          let m = 0;
          K[m++].copy(Rt);
          if (Rt.z >= 0) { sillPoints(Rt, rope.rad); K[m++].copy(C1); K[m++].copy(C2); } else K[m++].set(Rt.x, fy(rope.rad), Rt.z);
          K[m++].copy(A);
          let len = 0;
          for (let i = 0; i < m - 1; i++) len += K[i].distanceTo(K[i + 1]);
          sampleKeys(m, len, P, rowsN);
          tie.len = len;
          const slack = Math.max(0, tieLen.L - len), lastFloor = m - 2;
          if (slack > 0) {
            const run = K[lastFloor].distanceTo(A), amp = Math.min(0.12, Math.sqrt(slack * run) * 0.35), s0 = len - run;
            for (let i = 0; i < rowsN; i++) {
              const sAt = (len * i) / (rowsN - 1);
              if (sAt <= s0) continue;
              const u = (sAt - s0) / (len - s0);
              P[i].x += Math.sin(u * Math.PI * 2) * Math.sin(u * Math.PI) * amp;
            }
          } else {
            // taut: it trembles between the bell and the sill (continuously, D122.9; on held frames, alt)
            const tq = D122_9 ? tc : Math.floor(tc * 24) / 24;
            for (let i = 1; i < rowsN - 1; i++) { const u = i / (rowsN - 1); P[i].y += Math.sin(tq * 29 + i * 0.7) * 0.004 * Math.sin(u * Math.PI) * live; }
          }
          if (down > 0) for (let i = 0; i < rowsN; i++) P[i].lerp(staticP[n][i], down);
        } else {
          const free = t >= rope.slipAt || (sK > 0 && overRem(Rt, rope, L) <= 0);
          // while the bell fills, the fronds that draw up lie gathered under it and run out across the floor,
          // where the rest already trail into the corner and are swept by its growth
          const Lf = rope.draws ? L * (0.4 + 0.6 * smooth(0.15, PU[0] + 0.1, t)) : L;
          const m = ropeKeys(Rt, rope, Lf, bp, free);
          if (m > 0) {
            sampleKeys(m, Lf, P, rowsN);
            // what lies on the floor writhes, a little more towards the tip
            const wa = 0.022 * live * smooth(0, 0.4, t);
            if (wa > 0) for (let i = 1; i < rowsN - 1; i++) {
              if (P[i].y > fy(rope.rad) + 0.01) continue;
              const f = i / (rowsN - 1);
              perp.set(P[i - 1].z - P[i + 1].z, 0, P[i + 1].x - P[i - 1].x);
              const l = perp.length(); if (l < 1e-6) continue;
              P[i].addScaledVector(perp, (wa * f * Math.sin(tc * (isArm ? 3.1 : 4.3) + rope.ph + f * 5)) / l);
            }
          } else {
            // hanging: down from the root, trailing where the bell was a moment ago, the tip latest; a frond
            // that has slipped off pays out, dropping on down the face of the calendar (Robin: "dangle down")
            const Lh = isArm ? L : L * (1 + 0.8 * (rope.slipAt < Infinity ? smooth(rope.slipAt, rope.slipAt + (rope.draws ? 1.7 : 2.0), tc) : 1) * (1 - shorten));
            const swing = rope.slipAt < Infinity ? M.ease.smooth(clamp01((tc - rope.slipAt) / 0.5)) : 1;
            sillPoints(Rt, rope.rad);
            let ge = 0, gk = '', gA = 0;
            for (const g of rope.gs) { const x = (tc - g.at) / g.dur; if (x > 0 && x < 1) { ge = (0.5 - 0.5 * Math.cos(2 * Math.PI * x)) * live; gk = g.kind; gA = g.A; } }
            const yk = rope.yank ? M.yank(tc, 300 + n, { every: 1.2, chance: 0.6, hit: 0.034, hold: 0.25, back: 0.6, from: 2.4 }) * 0.18 : 0;
            // D41: where along the wind this frond hangs, and how far out of the calendar's shelter it is
            const sW = Rt.x * WD.x + Rt.z * WD.z, wz = smooth(0, 0.6, Rt.z) * live;
            // (D41: as it settles, the trail is measured from where the bell is in the performance, so it
            // comes back in with the bell; measured from the bell as it is drawn back, the trail stretched
            // out front, and when the margin passed behind the face the rope's goal switched to the path
            // over the sill and every rope was pulled in by up to 0.8 in one frame)
            trailFrom.copy(bp);
            if (NEW && sK > 0) trailFrom.lerp(posFast(tc, perfP), smooth(0, 0.25, sK));
            for (let i = 0; i < rowsN; i++) {
              const f = i / (rowsN - 1);
              const lag = M.lead(1 - f, 0.25, 'tip', n) + f * (0.08 + 0.22 * rope.lagK * (1.2 - 0.4 * rope.front));
              posFast(Math.max(0, tc - lag), lagP);
              P[i].copy(Rt).add(dv.copy(lagP).sub(trailFrom).multiplyScalar(f * (rope.draws ? 0.5 : 0.8) * (1 - sK)));
              P[i].y -= Lh * f;
              // every other three fronds draw up as the bell squeezes, where the rest stream out behind it,
              // so neighbours answer a lurch differently
              if (isArm) P[i].y += sh.c * live * 0.12 * f * f;
              if (rope.draws) { const w = Math.max(0, sh.c - 0.3) / 0.7 * live * 0.24 * Math.pow(f, 2); P[i].y += w; P[i].x -= (Rt.x - bp.x) * w * 0.6; P[i].z -= (Rt.z - bp.z) * w * 0.6; }
              // splayed like a skirt, each frond out from where it leaves the margin, so they fan rather than cross,
              // and each sways at its own rate, so neighbours do not move as one
              // (D41: a frond is moved by the wind alone; an oral arm, heavier and muscled, still sways on its own
              // and is pushed less)
              if (NEW && !isArm) {
                P[i].x += (Rt.x - bp.x) * 0.5 * f * (1 - sK);
                blowAt(P[i], rope, Lh, f, tc, sW, wz);
                continue;
              }
              if (NEW) blowAt(P[i], rope, Lh, f, tc, sW, wz);
              const sw = 0.75 + 0.5 * ((rope.ph * 0.159) % 1);
              P[i].x += (Rt.x - bp.x) * 0.5 * f * (1 - sK) + (Math.sin(tc * 1.7 * sw + rope.ph + f * 2) * 0.05 + yk) * f;
              P[i].z += Math.cos(tc * 1.3 / sw + rope.ph + f * 1.6) * 0.03 * f;
              if (ge > 0) {
                const k = ge * gA;
                if (gk === 'sweep') { const w = k * 0.55 * Math.pow(f, 1.3); P[i].x += rope.fd[0] * w; P[i].z += rope.fd[1] * w; }
                else if (gk === 'curl') { const w = k * Math.pow(f, 2.2); P[i].y += w * 0.7; P[i].x += rope.fd[0] * w * 0.15; P[i].z += (0.1 + rope.fd[1]) * w * 0.25; }
                else P[i].lerp(Rt, k * 0.24 * f);
              }
            }
            // below the sill or beside the opening it hangs in front of the calendar, never back through it
            // (the trail behind a bell coming out of the room would otherwise point the tip into the floor)
            for (let i = 1; i < rowsN; i++) if (P[i].y < floorY || Math.abs(P[i].x) > halfW) P[i].z = Math.max(P[i].z, rope.rad + 0.03);
            if (swing < 1) {
              // slipping off: it swings from where it lay over the sill down to hanging
              K[0].copy(Rt); K[1].copy(C1); K[2].copy(C2); K[3].copy(C2).add(dv.copy(C2).sub(C1));
              sampleKeys(4, L, PS, rowsN);
              for (let i = 0; i < rowsN; i++) P[i].lerp(PS[i], 1 - swing);
            }
          }
          if (down > 0) for (let i = 0; i < rowsN; i++) P[i].lerp(staticP[n][i], down);
        }
        for (let i = 0, o = rope.off; i < rowsN; i++, o += 3) { out[o] = P[i].x; out[o + 1] = P[i].y; out[o + 2] = P[i].z; }
      }
    }

    /* ---- The springs' goal at any time: the whole performance re-posed at tt ---- */
    const frame = { fs: 0, settleFor: 1.6 };
    const gst = { t: 0, sK: 0, live: 1, down: 0, isStatic: false, breath: 0, pulse: 0 };
    const gp = V(0, 0, 0), gq = new THREE.Quaternion(), gsh = { R: 0, H: 0, c: 0, wr: 0 }, gm = new THREE.Matrix4();
    const goal = (tt, g) => {
      gst.t = Math.min(Math.max(0, tt), PRESENT);
      gst.sK = tt <= PRESENT ? 0 : clamp01((tt - PRESENT) / frame.settleFor);
      gst.live = 1 - Math.max(gst.sK, frame.fs);
      gst.down = Math.max(frame.fs, smooth(0.78, 1, gst.sK));
      bellAt(gst, gp, gq, gsh, gm);
      ropesAt(gst, gp, gsh, gm, g);
    };
    const springGoal = (tc, g) => goal(unstill(tc), g);

    /* ---- Per-frame state ---- */
    const bp = V(0, 0, 0), bq = new THREE.Quaternion(), sh = { R: 0, H: 0, c: 0, wr: 0 };
    const VIEW = V(0, 0.3, 8), Z = V(0, 0, 1), sock = V(0, 0, 0), rest = V(0, 0, 0), rimLocal = V(0, 0, 0), aimW = V(0, 0, 0), want = V(0, 0, 0);
    const OPEN_ORDER = [3, 6, 0, 5, 1, 7, 2, 4], ODD = 5;
    const eyeJ = Array.from({ length: RIM_EYES }, (_, e) => Math.round(((e + 0.5) / RIM_EYES) * COLS) % COLS);
    const eyeAim = kit.follow({ hold: 0.35, cut: 0.75, rate: 1.4 });
    const woke = { on: false, wake: 0, at: V(0, 0, 0) }, held = { wake: 0, at: V(0, 0, 0) };
    const heldOpen = new Float32Array(RIM_EYES), heldLook = new Float32Array(RIM_EYES);
    const P = Array.from({ length: T_ROWS }, () => V(0, 0, 0)), RB = new Float32Array(T_ROWS), RK = new Float32Array(T_ROWS);
    const bmin = V(0, 0, 0), bmax = V(0, 0, 0), bc = V(0, 0, 0);
    const Q = Array.from({ length: T_ROWS }, () => V(0, 0, 0)), G = springs.g;
    // D41: the four oral arms keep out of each other (makeChains, docs/ENTITY-SYSTEM.md "Chains against each
    // other"): each frame they are posed by their springs and the wind, then bent round one another where
    // they meet, the freer end giving way. They leave the bell together, so contacts inside the ring their
    // roots sit on are left alone. The alt keeps day 9's arms as they were, passing through each other.
    const WRAP = NEW, armC = V(0, 0, 0), armCollar = { c: armC, r: 0.1 };
    const armSet = WRAP ? makeChains({ margin: 0.006, iterations: 10, tip: 0.5, collar: armCollar, ramp: 0.04, carry: 0.1 }) : null;
    const armP = Array.from({ length: ARMS }, () => Array.from({ length: A_ROWS }, () => V(0, 0, 0)));
    const armR = Array.from({ length: ARMS }, () => new Float32Array(A_ROWS));
    if (WRAP) for (let k = 0; k < ARMS; k++) armSet.add({ pts: armP[k], radius: (c) => armR[k][c], curved: false });
    let linkOff = 0;
    const linkMax = (i) => { const o = linkOff + i * 3; return Math.hypot(G[o] - G[o - 3], G[o + 1] - G[o - 2], G[o + 2] - G[o - 1]) * 1.15 + 0.004; };
    const wokeRopes = new Float64Array(DIMS);
    const m4 = new THREE.Matrix4(), sc = V(1, 1, 1), qr = new THREE.Quaternion();
    const st = { t: 0, sK: 0, live: 1, down: 0, isStatic: false, breath: 0, pulse: 0 };
    const SH = ['R', 'H', 'c', 'wr'];
    let prevT = -1, lastStamp = NaN, tieDrawn = 0;

    // For the motion lab: the bell, three rim eyes, five fronds, the tie and two arms.
    const store = ropes.map((rope) => new Float32Array(rope.rows * 4));
    const bellStore = new Float32Array(3 * 4);
    const writeRope = (n, P, RB) => {
      const S = store[n], rope = ropes[n], isArm = rope.kind === 'arm';
      for (let i = 0; i < rope.rows; i++) { S[i * 4] = P[i].x; S[i * 4 + 1] = P[i].y; S[i * 4 + 2] = P[i].z; S[i * 4 + 3] = RB[i]; }
      (isArm ? arms : tend).set(isArm ? n - NTEN : n, P, RB);
    };
    const ropeProbe = (n, rows) => () => rows.map((i) => [store[n][i * 4], store[n][i * 4 + 1], store[n][i * 4 + 2], store[n][i * 4 + 3]]);
    // each rope measured from just past where it leaves the bell (that point is the bell's margin, which the
    // bell's own probes measure), as days 4 and 17 measure their limbs from past the root
    const TR = [2, 8, 14, 20, 25, 29], AR = [2, 7, 12, 17, 21];
    // the rim eyes ride the bell's margin: one organ with it, as day 4's paper eyes are with the present and
    // day 5's eye with the head. Decision D16: the oral arms hang inside the curtain of fronds and are
    // measured with it as one hanging mass ('alt': measured as limbs of their own)
    const armGroup = chosen('D16') ? 'tendrils' : 'arms';
    // D41: no eyes; the core is measured with the bell it floats in (its heart and two spine points), and six
    // fronds evenly spaced round the margin (every 44/6th) stand for the forty-three
    const coreStore = new Float32Array(3 * 4);
    root.userData.parts = [
      { name: 'bell', group: 'bell', objects: [skin, gas, rings], probe: () => [0, 1, 2].map((i) => [bellStore[i * 4], bellStore[i * 4 + 1], bellStore[i * 4 + 2], bellStore[i * 4 + 3]]) },
      ...(eyes ? [0, 3, 6].flatMap((e) => eyes.at(e).parts(root, `eye ${e + 1}`).map((pt) => ({ ...pt, group: 'bell' }))) : []),
      ...(core ? [{ name: 'core', group: 'bell', objects: [core], probe: () => [0, 1, 2].map((i) => [coreStore[i * 4], coreStore[i * 4 + 1], coreStore[i * 4 + 2], coreStore[i * 4 + 3]]) }] : []),
      ...(NEW ? [0, 1, 2, 3, 4, 5].map((i) => Math.round((i * FINE) / 6)) : [0, 3, 8, 11, 14]).map((n) => ({ name: 'tendril' + n, group: 'tendrils', objects: [tend.mesh], probe: ropeProbe(n, TR) })),
      { name: 'tie', group: 'tendrils', objects: [tend.mesh], probe: ropeProbe(TIE, TR) },
      ...[0, 2].map((k) => ({ name: 'arm' + k, group: armGroup, objects: [arms.mesh], probe: ropeProbe(NTEN + k, AR) })),
    ];
    // The four oral arms as chains, for tools/chains.mjs (the fronds are hair, and hair crossing hair is not
    // one limb inside another). They leave the bell together, so the ring their roots sit on is the collar
    // (the same one the solver leaves alone under D41).
    const armPts = (n) => Array.from({ length: ropes[n].rows }, (_, i) => [store[n][i * 4], store[n][i * 4 + 1], store[n][i * 4 + 2], store[n][i * 4 + 3]]);
    root.userData.chains = () => {
      const roots = Array.from({ length: ARMS }, (_, k) => armPts(NTEN + k)[0]);
      const c = [0, 1, 2].map((a) => roots.reduce((m, p) => m + p[a], 0) / ARMS);
      const r = Math.max(0.04, ...roots.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + p[3] + 0.02));
      return Array.from({ length: ARMS }, (_, k) => {
        const pts = armPts(NTEN + k), tip = pts[pts.length - 1];
        return { name: 'arm' + k, collar: [...c, ...c, r], pts, head: [tip[0], tip[1], tip[2], tip[3]] };
      });
    };
    root.userData.dim = 0;
    // Decision D15: the fronds and arms hang from the bell, so the lurches carry them and they stream back
    // together until they settle. That wake is declared: from the first lurch to the yank, and from the release
    // through the bell's 0.4 s let-go and three time constants of a frond tip's spring (omega 5, so 0.2 s each),
    // 3.7 s of the 9 in all. Counterpoint and neighbour variety are measured over the rest ('alt': every frame)
    // (D41: the catch and the sag stand for the release and its let-go: the bell's way is stopped and it is drawn
    // back on the line over CATCH + SAG, then the same three time constants)
    if (chosen('D15')) root.userData.wake = { groups: ['tendrils', 'arms'], at: NEW ? [[PU[0] - 0.05, YANK_AT], [YANK_AT, YANK_AT + CATCH + SAG + 0.6]] : [[PU[0] - 0.05, YANK_AT], [YS + HOLD, YS + HOLD + 0.4 + 0.6]] };

    const self = {
      root,
      update(s) {
        const isStatic = s.phase === 'static' || s.settle >= 1;
        const sK = isStatic ? 1 : s.settle;
        const t = isStatic ? 0 : Math.min(s.t, PRESENT);
        const fs = isStatic ? 0 : (s.fromStatic || 0);
        if (s.phase === 'settle' && s.settle > 0.02 && s.settle < 1) frame.settleFor = Math.max(0.2, (s.t - PRESENT) / s.settle);
        frame.fs = fs;
        const live = 1 - Math.max(sK, fs);
        const tc = still(t);
        const cueing = !isStatic && s.phase === 'present';
        const newFrame = isStatic || s.t !== lastStamp;
        if (!isStatic && s.phase === 'present' && t < PU[0]) {
          const g = fitNow();
          if (Math.abs(g - fit.G) > 0.01) { fit.G = g; ropeTimes(); }
        }
        lastStamp = s.t;

        // the bell
        if (isStatic) { held.wake = woke.on ? woke.wake : 0; if (woke.on) held.at.copy(woke.at); }
        const wk = woke.on ? woke.wake : held.wake * fs;
        st.t = t; st.sK = sK; st.live = live; st.isStatic = isStatic; st.press = isStatic ? 0 : 0.5;
        st.down = isStatic ? 1 : Math.max(fs, smooth(0.78, 1, sK));
        // woken: one small pulse as it wakes, and a breath held under the pointer
        st.breath = 0.025 * wk; st.pulse = woke.on ? 0.3 * Math.sin(Math.PI * clamp01(woke.wake)) : 0;
        bellAt(st, bp, bq, sh, m4);
        bell.position.copy(bp); bell.quaternion.copy(bq);
        bell.updateMatrix(); bell.updateMatrixWorld(true);
        for (const k of SH) {
          if (newFrame) Up[k].value = U[k].value;
          U[k].value = sh[k];
          if (isStatic && !woke.on) Up[k].value = sh[k];
        }
        for (let i = 0; i < 3; i++) {
          surf(sh, i ? 0.98 : 0, i === 2 ? COLS / 2 : 0, false, tmp).applyMatrix4(bell.matrix);
          bellStore[i * 4] = tmp.x; bellStore[i * 4 + 1] = tmp.y; bellStore[i * 4 + 2] = tmp.z; bellStore[i * 4 + 3] = i ? 0.05 : sh.R * 0.5;
        }
        // D41's core: in the gas at the bell's middle, as big as the bell has room for (its spines clear of the
        // skin above, 0.58 of the height, and the sides), wandering a little and turning over and over on two
        // axes at once; it comes as the bell fills and goes as it deflates
        if (core) {
          const hh = sh.H * (1 + LONG * sh.c), reach = Math.min(0.4 * hh, 0.45 * sh.R) * smooth(0.1, 0.25, sh.H);
          core.visible = reach > 0.004;
          if (core.visible) {
            const tt = isStatic ? 0 : s.t;
            core.position.set(0.05 * sh.R * Math.sin(tt * 0.9 + 0.4), hh * (0.44 + 0.04 * Math.sin(tt * 1.3 + 1)), 0.05 * sh.R * Math.sin(tt * 0.7 + 2.1));
            core.rotation.set(tt * 1.1 + 0.3, tt * 0.67, tt * 0.43 + 0.9);
            core.scale.setScalar(reach);
            core.updateMatrix(); core.updateMatrixWorld(true);
            for (let i = 0; i < 3; i++) {
              tmp.set(0, i ? (i === 1 ? 1 : -1) * 0.95 : 0, 0).applyMatrix4(core.matrix).applyMatrix4(bell.matrix);
              coreStore[i * 4] = tmp.x; coreStore[i * 4 + 1] = tmp.y; coreStore[i * 4 + 2] = tmp.z; coreStore[i * 4 + 3] = i ? 0.02 : reach * 0.3;
            }
          }
          // a pulse of its own, uneven (two rates that never line up), brighter as the room dims
          const tt = isStatic ? 0 : s.t, beat = 0.5 + 0.5 * (0.6 * Math.sin(tt * 8.2) + 0.4 * Math.sin(tt * 13.1 + 1.3));
          coreU.value = live * (0.55 + 0.45 * beat * beat) * (0.7 + 0.6 * script.get('dim', t)) * (1 + 0.5 * sh.c);
        }

        // the light: the dim, the gas, the rings, the wash on the face; all gone as it settles
        const fade = live * (1 - smooth(0, 0.4, sK));
        const dim = script.get('dim', t) * fade, ringsOn = script.get('rings', t) * fade;
        const outK = smooth(-0.35, 0.35, bp.z) * fade;
        root.userData.dim = dim;
        dimU.value = dim;
        gasU.value = (0.35 + 0.65 * dim) * Math.max(fade, 0.25 * wk) * (1 + 0.3 * sh.c);
        ringU.value = ringsOn;
        lightAt.value.set(bp.x, bp.y + sh.H * 0.4, Math.max(0, bp.z));
        lightK.value = 0.85 * outK * (0.35 + 0.65 * dim) * (1 + 0.25 * sh.c);
        shadeK.value = 0.5 * outK * dim;
        shadeAt.value.set(bp.x + 0.04, bp.y - sh.H - 0.18 - 0.25 * Math.max(0, bp.z));
        wash.visible = fakeLight && lightK.value > 1e-3;
        shade.visible = fakeLight && shadeK.value > 1e-3;
        lent.k = fakeLight ? 0 : 5 * lightK.value;
        lent.at.set(bp.x, bp.y + sh.H * 0.4, bp.z + 0.1);

        // the rings: each spirals down from the crown to the margin on an axis that wanders round, gone at
        // the margin before it starts again at the crown
        const tr = isStatic ? 0 : still(s.t);
        for (let g = 0; g < RINGS; g++) {
          const u = (((tr * 0.32 + g / RINGS) % 1) + 1) % 1, show = Math.sqrt(Math.max(0, Math.sin(Math.PI * u))) * ringsOn * smooth(0.1, 0.2, sh.H);
          const yr = sh.H * (1 + LONG * sh.c) * (0.78 - 0.62 * u);
          const rr = 1.05 * sh.R * Math.sqrt(Math.max(0, 1 - (yr / Math.max(1e-3, sh.H * (1 + LONG * sh.c))) ** 2)) * (1 - 0.25 * sh.c);
          const spin = tr * (2.0 + 0.5 * g) + (g * Math.PI * 2) / RINGS, tilt = 0.16 * smooth(0.12, 0.26, sh.H);
          qr.setFromEuler(eu.set(tilt * Math.cos(spin), spin * 0.5, tilt * Math.sin(spin)));
          const gs = Math.max(1e-5, rr * show);
          m4.compose(tmp.set(0.04 * Math.cos(spin) * sh.R, yr, 0.04 * Math.sin(spin) * sh.R), qr, sc.set(gs, Math.max(1e-5, 0.024 * Math.max(1, sh.R / 0.45) * show), gs));
          rings.setMatrixAt(g, m4);
        }
        rings.instanceMatrix.needsUpdate = true;

        // rim eyes: open one at a time out of order, each onto the viewer (where the pointer meets the
        // opening, seen from the front); then quick small jumps, and the odd one keeps looking back into the
        // box at the ring until the yank snaps it round
        if (s.pointerNow) want.subVectors(s.pointerNow, VIEW).multiplyScalar(4 / Math.max(0.5, VIEW.z - s.pointerNow.z)).add(VIEW);
        else want.copy(VIEW);
        const target = woke.on ? woke.at : fs > 0 && held.wake > 0 ? aimW.copy(want).lerp(held.at, fs) : want;
        for (let e = 0; eyes && e < RIM_EYES; e++) {
          const h = eyes.at(e);
          surf(sh, 0.9, eyeJ[e], false, rimLocal);
          rest.set(rimLocal.x, -0.25, rimLocal.z).normalize();
          const order = OPEN_ORDER.indexOf(e), openAt = 0.42 + order * 0.05;
          let open, look;
          if (isStatic) {
            open = woke.on && (e === 1 || e === 2) ? 0.55 * woke.wake : 0; look = woke.on ? woke.wake : 0;
            heldOpen[e] = open; heldLook[e] = look;
          } else {
            open = M.snap(t, openAt, 0.06, 2) * (1 - st.down); look = M.snap(t, openAt + 0.04, 0.05, 2) * (1 - st.down);
            if (fs > 0) { open = Math.max(open, heldOpen[e] * fs); look = Math.max(look, heldLook[e] * fs); }
          }
          const es = lerp(0.04, 0.085, smooth(0.4, 1.1, sh.R)) * lerp(0.6, 1, Math.min(1, live + 0.3 * wk));
          sock.copy(rimLocal).addScaledVector(rest, es * 0.3);
          qr.setFromUnitVectors(Z, rest);
          h.place(sock, qr, es);
          const odd = !isStatic && e === ODD && t < YS && t > openAt + 0.3;
          root.localToWorld(aimW.copy(odd ? anchor() : target));
          const g = h.aim(aimW, tc, { micro: isStatic ? 0 : 1 });
          const gl = !isStatic && !odd ? 0.12 * smooth(1.0, 1.3, t) : 0;
          h.setGaze(g.yaw * look + gl * M.glance(tc, 60 + e, { every: 1.3, jitter: 0.6 }), g.pitch * look + 0.6 * gl * M.glance(tc, 80 + e, { every: 1.3, jitter: 0.6 }));
          h.setLids(open); h.setPupil(lerp(0.5, 0.25, dim));
        }

        // the fronds: their kinematic places, each point on a spring behind its place
        let x;
        if (isStatic) {
          x = springs.rest(0, (tt, g) => g.set(staticRopes));
          if (woke.on) {
            // the fronds nearest the pointer lift a little towards it
            wokeRopes.set(staticRopes);
            const px = SB.x + Math.max(-0.5, Math.min(0.5, (woke.at.x - SB.x) * 0.1));
            for (const rope of ropes) {
              if (rope.kind !== 'tendril' || rope === tieRope) continue;
              const o = rope.off + (rope.rows - 1) * 3, near = 1 - smooth(0.06, 0.3, Math.abs(staticRopes[o] - px));
              if (near <= 0) continue;
              for (let i = 1; i < rope.rows; i++) wokeRopes[rope.off + i * 3 + 1] += 0.07 * woke.wake * near * smooth(0.3, 1, i / (rope.rows - 1));
            }
            x = wokeRopes;
          }
        } else x = springs.advance(still(s.t), springGoal);

        // (D41: over the last of the settle each rope is drawn onto its goal, which is the static form by the
        // end, so the cut to the static form moves nothing; the springs alone still lagged it by up to 0.64)
        const meet = NEW && !isStatic ? smooth(0.7, 1, sK) : 0;
        if (newFrame) { tend.begin(); arms.begin(); }
        for (let n = 0; n < ropes.length; n++) {
          const rope = ropes[n], isArm = rope.kind === 'arm', rowsN = rope.rows;
          for (let i = 0, o = rope.off; i < rowsN; i++, o += 3) {
            const f = i / (rowsN - 1);
            RB[i] = isArm ? (rope.rad * (1 - 0.55 * f) + 0.006) * lerp(0.45, 1, live)
              : NEW ? (rope.rad * (1 - 0.75 * f) + 0.0016) * lerp(0.8, 1, live) : (rope.rad * (1 - 0.6 * f) + 0.003) * lerp(0.5, 1, live);
            P[i].set(x[o], x[o + 1], x[o + 2]);
            if (meet > 0) P[i].lerp(dv.set(G[o], G[o + 1], G[o + 2]), meet);
            RK[i] = RB[i] + 0.009;
          }
          if (!isStatic) rootAt(rope, sh, bell.matrix, P[0]); else kit.keepOut(P[0], RK[0]);
          if (meet > 0) P[0].lerp(dv.set(G[rope.off], G[rope.off + 1], G[rope.off + 2]), meet);
          // no link longer than its goal's (a slow tip dragged over the sill would otherwise stretch a link
          // across the room), then each point and each link off the walls, the sill and the face
          if (!isStatic) { linkOff = rope.off; followLeader(P, linkMax, rowsN); }
          for (let i = 0; i < rowsN; i++) Q[i].copy(P[i]);
          // the rope in runs of eight links, each run's box as a ball for kit.clear: hanging from the bell out
          // front, most are nowhere near the calendar, and then keepOutChain would leave every point where it is
          let near = false;
          for (let i0 = 0; i0 < rowsN - 1 && !near; i0 += 8) {
            const i1 = Math.min(rowsN - 1, i0 + 8);
            bmin.copy(P[i0]); bmax.copy(P[i0]); let rk = RK[i0];
            for (let i = i0 + 1; i <= i1; i++) { bmin.min(P[i]); bmax.max(P[i]); rk = Math.max(rk, RK[i]); }
            near = !kit.clear(bc.addVectors(bmin, bmax).multiplyScalar(0.5), bmin.distanceTo(bmax) / 2 + rk);
          }
          if (near) kit.keepOutChain(P, RK, rowsN, { press: isStatic ? 0 : 0.4 });
          // what moved is written back into the spring; what the walls and floor hold back is held at rest,
          // so a tip dragged over the sill drops from the lip when it clears it instead of from under the floor
          if (!isStatic) for (let i = 1, o = rope.off + 3; i < rowsN; i++, o += 3) {
            if (P[i].x === x[o] && P[i].y === x[o + 1] && P[i].z === x[o + 2]) continue;
            springs.x[o] = P[i].x; springs.x[o + 1] = P[i].y; springs.x[o + 2] = P[i].z;
            if (!P[i].equals(Q[i])) springs.v[o] = springs.v[o + 1] = springs.v[o + 2] = 0;
          }
          if (WRAP && isArm && !isStatic) {
            const k = n - NTEN;
            for (let i = 0; i < rowsN; i++) { armP[k][i].copy(P[i]); armR[k][i] = RB[i]; }
            continue;
          }
          writeRope(n, P, RB);
        }
        if (WRAP && !isStatic) {
          armC.set(0, 0, 0);
          for (let k = 0; k < ARMS; k++) armC.add(armP[k][0]);
          armC.divideScalar(ARMS);
          armCollar.r = 0.04;
          for (let k = 0; k < ARMS; k++) armCollar.r = Math.max(armCollar.r, armP[k][0].distanceTo(armC) + armR[k][0] + 0.02);
          armSet.solve(s.t, (ch, c, p) => kit.keepOut(p, armR[ch.id][c] + 0.009, 0));
          // the static form has no solver, and the arms lie clear of each other in it, so the solver's say
          // fades out with the rest over the end of the settle
          if (meet > 0) for (let k = 0; k < ARMS; k++) for (let i = 0, o = ropes[NTEN + k].off; i < A_ROWS; i++, o += 3) armP[k][i].lerp(dv.set(G[o], G[o + 1], G[o + 2]), meet);
          for (let k = 0; k < ARMS; k++) writeRope(NTEN + k, armP[k], armR[k]);
        }
        tend.done(); arms.done();

        // sound: the script's cues (a wet beat on each contraction, the creak of the yank), and the ring
        // rattling as the tie is drawn out over the floor and wrenched when it goes taut
        if (cueing && prevT >= 0) {
          script.cues(prevT, s.t, (name, o) => {
            const p = o.at === 'ring' ? anchor() : bell.position;
            kit.cue(name, { p, strength: o.strength, bulk: o.bulk });
            if (o.at === 'ring' && kit.interior) kit.interior.touch(p, 1, 0.05);
          });
          if (kit.interior) {
            const A = anchor();
            if (t >= YANK_AT && t < YANK_AT + 0.6) kit.interior.touch(A, 0.6, 0.03);
            else if (tie.len - tieDrawn > 0.004) kit.interior.touch(A, 0.2, 0.03);
          }
        }
        tieDrawn = tie.len;
        if (cueing) prevT = s.t; else if (isStatic) prevT = -1;
      },

      // Woken: one small pulse, two eyes open on the pointer (on the house attention), the near fronds lift.
      look(s) {
        const g = eyeAim.update(Math.max(-0.7, Math.min(0.7, s.pointer.x * 0.8)), Math.max(-0.5, Math.min(0.5, s.pointer.y * 0.8)), s);
        woke.on = true; woke.wake = s.wake;
        woke.at.set(SB.x + Math.sin(g.yaw) * 4, SB.y + Math.sin(g.pitch) * 4 + 0.3, SB.z + Math.cos(g.yaw) * 4);
        try { self.update({ phase: 'static', settle: 1, t: 0 }); } finally { woke.on = false; }
      },
    };
    return self;
  },
};
