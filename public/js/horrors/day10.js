/* Day 10: the tide. A storm-grey sea heaves up in the bottom long door in crossing swells with sharp crests,
 * rolls over the sill and pours down the face of the calendar to its bottom edge in a racing, lobed sheet.
 * Three silver fish, half see-through, a row of pale lights down each flank, ride it out of the box: over the
 * lip, down the falls, round at the bottom and back up against the flow, each swimming in its own way. A
 * charcoal tail rises out of the top of the calendar, lifts towards the viewer and slaps the face in a burst
 * of spray (Decision D1); everything stops dead; then the tide goes out, back over the sill, the fish with it.
 * Black and white throughout, silver on the fish. Static form: a still, shallow pool with one fin in it.
 *
 * Robin's notes (docs/entities/day10.md):
 * - 2026-12-05-223307: "a full ocean", "undulating ... stormy", "grey stormy sea ... black and white": the sea is
 *   a sum of three Gerstner waves (sharp crests, flat troughs), slate and ink, white foam, no colour but silver.
 * - "those are quite regular shapes, I want them to wriggle like fish": each fish is a carangiform body wave
 *   (amplitude growing towards the tail; Lighthill 1960, Videler 1993, as in entities/swim.js) laid along its
 *   path segment by segment, so the body keeps its length however hard it bends. One beats fast and steady,
 *   one slow and hard with two C-start startles (Domenici and Blake, "The kinematics and performance of fish
 *   fast-start swimming", J Exp Biol 200, 1997: a C bend in a few hundredths of a second, then the tail flicks
 *   back), one glides with one startle.
 * - "silvery and translucent": a silver skin with a strong rim, see-through by day 2's refraction backdrop.
 * - 2026-12-05-233423: "turbulent racing": foam streaks and ripples racing down the falls, the lobed front
 *   edge shifting. "Get rid of that tail, actually" then "Have that tail coming out at the top": D1, the tail
 *   now rises out of the top of the calendar (alt: no tail, the slam comes from the foot of the falls).
 * - "Still takes a little bit to load": every grid is built once at build time; a frame only writes it.
 * - The ocean to the horizon and the crashing sound are the room and the sound, both frozen this round.
 *
 * The script is one list of beats on the performance's own clock (ct), and the sounds are keyed to it: wet as
 * it rolls over the sill and at each startle, thud at the slap. Every pose is a function of ct, so the dead
 * stop holds the sea, the fish and the spray together. The settle and a replay blend everything by `live`
 * towards the static pose, which is the same function at live 0. */
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials, refract } from '../entities/materials.js';
import { makeSurface, gerstner } from '../entities/surface.js';
import { chosen } from '../entities/decisions.js';
import { float, color, attribute } from 'three/tsl';

/* Fritsch-Carlson monotone cubic through (xs, ys): never overshoots, so a fish never swims backwards between
 * two keys (Fritsch and Carlson, "Monotone piecewise cubic interpolation", SIAM J. Numer. Anal. 17, 1980). */
function monotone(xs, ys) {
  const n = xs.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) { const k = 3 / Math.sqrt(h); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export default {
  name: 'The tide',
  presentFor: 4.6,
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, smooth, clamp01, lerp, cavity, motion: M } = kit;
    const TAIL = chosen('D1');
    const W2 = cavity.w / 2, D = cavity.d;
    const root = new THREE.Group();
    const r = kit.rng(1010);
    const V = (x, y, z) => new THREE.Vector3(x, y, z);

    // ---- Where the calendar is, for the tail: its outer box in this door's units, and where on the face the
    // fluke lands, a little above the middle of the view (day constants where the lab has no calendar)
    const cb = kit.calendar();
    const cal = cb ? { ...cb } : { x0: -3.96, x1: 5.12, y0: -1.077, y1: 5.69, z0: -1.71, z1: 0.096 };
    const XT = 0.675;
    // Ys: where the fluke lands, 0.6 of the way from the middle of the view to its top edge, on the face. Read
    // from the live camera before each tail beat (aimTail below), not at build: a door is built before the
    // camera has framed it, and on a narrow screen that put the slap off the top of the view.
    const aimAt = () => {
      let y = 2.7;
      const c = kit.camera();
      if (c) {
        const pos = V(...c.position), fwd = V(...c.target).sub(pos).normalize();
        const right = fwd.clone().cross(V(0, 1, 0)).normalize(), up = right.clone().cross(fwd).normalize();
        const ray = fwd.clone().addScaledVector(up, Math.tan((c.fov * Math.PI) / 360) * 0.6);
        if (Math.abs(ray.z) > 1e-4) {
          const k = (cal.z1 - pos.z) / ray.z;
          if (k > 0) y = pos.y + ray.y * k;
        }
      }
      return Math.max(0.9, Math.min(cal.y1 - 1.6, y));
    };
    let Ys = aimAt();
    const FLOOR = cal.y0 + 0.02;   // the falls stop at the calendar's bottom edge

    // ---- The script, on the performance's clock (ct). Present ends at ct 4.3 (4.6 with the dead stop).
    const T1 = cal.y1, Z0 = cal.z0, Z1 = cal.z1;
    const P = (x, y, z) => [x, y, z];
    // the tail's control points, root to tip: hidden behind the top, risen behind it, over, down the face
    // (the camera sits below the calendar's top, so the tail is seen coming over the top of the frame)
    const HID = { b: P(XT - 0.1, T1 - 0.7, Z0 - 0.42), c: P(XT, T1 - 0.45, Z0 - 0.45), d: P(XT + 0.05, T1 - 0.3, Z0 - 0.55), tip: P(XT + 0.1, T1 - 0.2, Z0 - 0.65) };
    const UPB = { b: P(XT - 0.1, T1 + 0.3, Z0 - 0.42), c: P(XT, T1 + 0.7, Z0 - 0.3), d: P(XT + 0.05, T1 + 1.1, Z0 - 0.2), tip: P(XT + 0.1, T1 + 1.5, Z0 + 0.2) };
    const OVER = { b: P(XT - 0.1, T1 + 0.45, Z0 - 0.38), c: P(XT, T1 + 0.55, Z1 - 0.2), d: P(XT + 0.05, T1 + 0.3, Z1 + 0.7), tip: P(XT + 0.1, T1 - 0.2, Z1 + 1.0) };
    const DOWN = { b: P(XT - 0.1, T1 + 0.45, Z0 - 0.35), c: P(XT, T1 + 0.5, Z1 - 0.05), d: P(XT + 0.05, T1 - 0.4, Z1 + 0.65), tip: P(XT + 0.1, Ys + 0.6, Z1 + 0.8) };
    const LIFT = { b: P(XT - 0.1, T1 + 0.48, Z0 - 0.32), c: P(XT, T1 + 0.58, Z1 - 0.05), d: P(XT + 0.05, T1 - 0.6, Z1 + 0.9), tip: P(XT + 0.1, Ys + 1.2, Z1 + 1.7) };
    const SLAP = { b: P(XT - 0.1, T1 + 0.45, Z0 - 0.35), c: P(XT, T1 + 0.5, Z1 - 0.15), d: P(XT + 0.05, T1 - 0.45, Z1 + 0.7), tip: P(XT + 0.1, Ys, Z1 + 0.25) };
    // The tail's path is one curve in time through its poses, not a beat per pose: a heavy muscular limb
    // carries its speed from one pose into the next (cubic Hermite, Catmull-Rom tangents), and each point
    // passes a pose a little after the one nearer the root, so the bend travels out along the tail. It hits
    // the face at speed (the last tangent carries the approach) and peels off from rest after the hold.
    const TAIL_LAG = 0.035;
    const TAIL_IN = [[2.15, HID], [2.33, UPB], [2.5, OVER], [2.68, DOWN], [2.8, LIFT], [2.89, SLAP]];
    const TAIL_OUT = [[2.94, SLAP], [3.16, OVER], [3.4, UPB], [3.62, HID]];
    const hermite = (keys, carry) => {
      const n = keys.length, m = keys.map((k, i) => {
        const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)];
        if (i === 0 || (i === n - 1 && !carry)) return [0, 0, 0];
        return k[1].map((_, c) => (b[1][c] - a[1][c]) / (b[0] - a[0]));
      });
      return (t, out) => {
        if (t <= keys[0][0]) { for (let c = 0; c < 3; c++) out[c] = keys[0][1][c]; return out; }
        if (t >= keys[n - 1][0]) { for (let c = 0; c < 3; c++) out[c] = keys[n - 1][1][c]; return out; }
        let i = 0; while (keys[i + 1][0] < t) i++;
        const [t0, p0] = keys[i], [t1, p1] = keys[i + 1], h = t1 - t0, x = (t - t0) / h, x2 = x * x, x3 = x2 * x;
        for (let c = 0; c < 3; c++) out[c] = (2 * x3 - 3 * x2 + 1) * p0[c] + (x3 - 2 * x2 + x) * h * m[i][c] + (-2 * x3 + 3 * x2) * p1[c] + (x3 - x2) * h * m[i + 1][c];
        return out;
      };
    };
    const makeTailPath = () => ['b', 'c', 'd', 'tip'].map((k, i) => {
      const keyed = (list) => list.filter(([, pose]) => pose[k]).map(([t, pose]) => [t - (3 - i) * TAIL_LAG, pose[k]]);
      const kin = keyed(TAIL_IN), split = TAIL_OUT[0][0] - (3 - i) * TAIL_LAG;
      // out of the hold from wherever this point stopped
      const into = hermite(kin, true), out = hermite([[split, kin.at(-1)[1]], ...keyed(TAIL_OUT).filter(([t]) => t > split)], false);
      return (t, o) => (t < split ? into(t, o) : out(t, o));
    });
    let tailPath = makeTailPath();
    const SLAP_AT = 2.9, HOLD_AT = 2.94, HOLD = 0.3;
    const CSTART = [[1, 0.45, -1], [1, 2.1, 1], [2, 1.7, 1]];   // [fish, ct, which way]
    const script = makeBeats({
      init: { level: -0.36, gain: 0.15, front: 0, roll: 0, pour: 0 },
      beats: [
        // the heave: the water rises and the swell gets up, and its front edge comes forward to the lip
        { at: 0, dur: 0.78, how: 'smooth', set: { level: -0.22, gain: 1 } },
        { at: 0.1, dur: 0.68, how: 'creep', set: { front: 1 } },
        // it rolls over the sill in a surge, then pours down the face to the bottom edge
        { at: 0.78, dur: 0.05, how: 'strike', set: { roll: 1 } },
        { at: 0.8, cue: ['wet', { strength: 0.7, bulk: 0.9, at: 'lip' }] },
        { at: 0.84, dur: 0.8, how: 'lunge', set: { pour: 1 } },
        // the fish's startles
        ...CSTART.map(([f, at]) => ({ at: at + 0.02, cue: ['wet', { strength: 0.22, bulk: 0.08, at: f }] })),
        // the flick back out of the C, a smaller slap
        ...CSTART.map(([f, at]) => ({ at: at + 0.1, cue: ['wet', { strength: 0.12, bulk: 0.05, at: f }] })),
        ...(TAIL ? [{ at: 2.62, cue: ['wet', { strength: 0.45, bulk: 0.5, at: 'tail' }] }] : []),
        { at: SLAP_AT, cue: ['thud', { strength: 0.9, bulk: 1, at: TAIL ? 'slap' : 'foot' }] },
        { at: HOLD_AT, hold: HOLD },
        // the tide goes out: the sheet draws back up, over the sill, and the pool settles
        { at: 3.1, dur: 0.8, how: 'creep', set: { pour: 0 } },
        { at: 3.1, dur: 1.2, how: 'smooth', set: { level: -0.36 } },
        { at: 3.4, dur: 0.9, how: 'creep', set: { gain: 0.15 } },
        { at: 3.9, dur: 0.15, how: 'creep', set: { roll: 0 } },
        { at: 4.0, dur: 0.3, how: 'creep', set: { front: 0 } },
      ],
    });
    const clock = M.freeze(script.holds.map(([at, f]) => [at, f, 0]));
    const TAIL_ON = [2.15, 3.7];

    // ---- Materials. Black and white, silver on the fish; the foam and the fish lights are emissive white that
    // fades as it greys, so nothing lights its neighbours.
    const MAT = makeMaterials(kit);
    const lit = float(1).sub(kit.uniforms.grey);
    const seaMat = MAT.make('wet', kit.blend(PALETTE.ink, PALETTE.slate, 0.4), { side: 'double', under: kit.blend(PALETTE.paper, PALETTE.grey, 0.25), rough: 0.42, rim: 0.12, rimPow: 3 });
    seaMat.emissiveNode = color(PALETTE.paper).mul(attribute('under', 'float').mul(0.3)).mul(lit);
    const silver = kit.blend(PALETTE.paper, PALETTE.grey, 0.4);
    const fishMat = refract(kit, MAT.make('metal', silver, { metal: 0.35, rough: 0.2, rim: 1.1, rimPow: 2, side: 'double' }), { bend: 0.035, tint: [0.88, 0.9, 0.94], alpha: 0.6 });
    const lightMat = kit.mat(PALETTE.paper, { emissive: 1.3, glow: PALETTE.paper, rough: 0.4 });
    const sprayMat = kit.mat(PALETTE.paper, { emissive: 0.55, glow: PALETTE.paper, rough: 0.3 });

    // ---- The sea: one surface. Rows 0..IP are the pool, back to front; then the roll over the lip; then the
    // falls down the face. Columns run across the door.
    const COLS = 40, ROWS = 64, IP = 34, NR = 8, NF = ROWS - IP - NR;
    const sea = makeSurface(kit, seaMat, { cols: COLS, rows: ROWS });
    const C = COLS + 1;
    const foam = new Float32Array(C * (ROWS + 1));
    const foamAttr = new THREE.BufferAttribute(foam, 1).setUsage(THREE.DynamicDrawUsage);
    sea.mesh.geometry.setAttribute('under', foamAttr);
    sea.mesh.castShadow = false;
    root.add(sea.mesh);
    const WAVES = [
      { dir: [0.3, 1], len: 0.55, amp: 0.035, speed: 0.7, steep: 0.7 },
      { dir: [-0.8, 0.6], len: 0.33, amp: 0.02, speed: 0.55, steep: 0.6, phase: 1.3 },
      { dir: [1, 0.2], len: 0.21, amp: 0.012, speed: 0.45, steep: 0.5, phase: 2.1 },
    ];
    const wave = gerstner(WAVES);
    // under the surface a wave's orbits shrink as exp(-k d) (Airy, deep water: Lamb, "Hydrodynamics", 1932,
    // art. 229), so a fish a few centimetres down rides the long swell and hardly feels the short chop
    const FISH_D = 0.06;
    const waveDeep = gerstner(WAVES.map((w) => ({ ...w, amp: w.amp * Math.exp((-2 * Math.PI / w.len) * FISH_D) })));
    const wA = { x: 0, y: 0, z: 0 }, wB = { x: 0, y: 0, z: 0 };
    const RR = 0.12;                               // the roll's radius over the lip
    const frontX = new Float32Array(C), frontY = new Float32Array(C);
    const pinch = (z, f) => (f ? smooth(f.z0 - 0.17, f.z0 - 0.05, z) * (1 - smooth(f.z1 + 0.05, f.z1 + 0.12, z)) : 0);
    // early in the door's fold the stack still spans most of the opening; the sea keeps a sliver at the right wall
    const xminAt = (z, f) => Math.min(W2 - 0.03, lerp(-W2 + 0.01, (f ? f.x1 : -W2) + 0.05, pinch(z, f)));
    // the woken ripple, about a point in the pool under the pointer
    const rip = { a: 0, x: 0, z: 0, t: 0 };
    const surfY = (x, z, L, gain, live, ct, o, fn = wave) => {
      // the still sea (t 0) and the running one, blended by live; at either end only one is needed
      if (live >= 1) { fn(x, z, ct, wB, gain); o.x = wB.x; o.y = L + wB.y; o.z = wB.z; }
      else if (live <= 0) { fn(x, z, 0, wA, gain); o.x = wA.x; o.y = L + wA.y; o.z = wA.z; }
      else {
        fn(x, z, 0, wA, gain); fn(x, z, ct, wB, gain);
        o.x = lerp(wA.x, wB.x, live); o.y = L + lerp(wA.y, wB.y, live); o.z = lerp(wA.z, wB.z, live);
      }
      if (rip.a > 0) { const d = Math.hypot(x - rip.x, z - rip.z); o.y += rip.a * Math.sin(d * 38 - rip.t * 7) * Math.exp(-3 * d) * smooth(0, 0.05, rip.t * 0.6 - d * 0.5 + 0.05); }
      return o;
    };
    const lobe = (x, ct) => 0.5 + 0.25 * Math.sin(x * 7.3 + ct * 2.1) + 0.25 * Math.sin(x * 3.1 - ct * 1.3 + 0.7);
    const SW = { level: 0, gain: 0, front: 0, roll: 0, pour: 0, live: 0, ct: 0 };
    const sw = { x: 0, y: 0, z: 0 };
    function writeSea() {
      const { level: L, gain, front, roll, pour, live, ct } = SW, f = kit.fold;
      const zf = lerp(-0.11, 0.02, front);
      const zb = -D + 0.04;
      const ra = roll * Math.PI / 2, zfa = zf + RR * Math.sin(ra);
      const tr = live * ct;
      sea.write((i, j, u, v, out) => {
        const k = i * C + j;
        if (i <= IP) {
          const z0 = lerp(zb, zf, i / IP), xm = xminAt(z0, f), x0 = lerp(xm, W2 - 0.01, u);
          surfY(x0, z0, L, gain, live, ct, sw);
          // the sideways and fore-and-aft drift fades out at the walls, so the sea never leaves the box
          const e = smooth(0, 0.1, Math.min(x0 - xm, W2 - 0.01 - x0, z0 - zb, zf - z0));
          out.set(x0 + sw.x * e, sw.y, z0 + sw.z * e);
          // foam on the crests, more as the swell gets up, and a line along the front edge
          const crest = clamp01((sw.y - L) / (0.06 * Math.max(gain, 0.15)) - 0.35);
          foam[k] = clamp01(crest * crest * 1.6 * smooth(0.2, 1, gain) + smooth(IP - 3, IP, i) * 0.35 * front);
          if (i === IP) { frontX[j] = x0; frontY[j] = sw.y; }
          return;
        }
        const x = frontX[j], y0 = frontY[j];
        if (i <= IP + NR) {
          // the roll: a quarter circle over the lip, as far round as `roll`
          const a = ((i - IP) / NR) * ra;
          out.set(x, y0 - RR + RR * Math.cos(a), zf + RR * Math.sin(a));
          foam[k] = clamp01(0.5 * roll * (0.6 + 0.4 * Math.sin(x * 23 + tr * 5)));
          return;
        }
        // the falls: straight down the face from the end of the roll to the lobed front edge, rippled and racing
        const q = (i - IP - NR) / NF;
        const ya = y0 - RR + RR * Math.cos(ra);
        const yEnd = lerp(-0.49, FLOOR + 0.07 * lobe(x, tr), pour);
        const y = lerp(ya, Math.min(ya, yEnd), q);
        const race = (ya - y) * 9 - tr * 7.5;
        const rr = (ya - y) * 9 - tr * 3.2;   // the ripples on the face roll slower than the foam races
        const zr = pour * (0.012 * Math.sin(rr * 2.2 + x * 9) + 0.006 * Math.sin(rr * 3.1 - x * 14 + 1.1)) * smooth(0, 0.3, q);
        out.set(x + 0.006 * pour * Math.sin(rr * 1.3 + x * 5), y, zfa + zr + 0.025 * pour * q * q);
        const streak = Math.pow(0.5 + 0.5 * Math.sin(x * 29 + 2.5 * Math.sin(x * 9)), 3);
        const run = 0.5 + 0.5 * Math.sin(race * 0.5 + x * 5);
        foam[k] = clamp01(pour * (0.85 * streak * run + 0.5 * smooth(0.8, 1, q)));
      });
      sea.done();
      foamAttr.needsUpdate = true;
    }

    // ---- The fish's path: a closed loop through the pool, over the lip, down the falls, round and back.
    // Pool points take their height from the water (level + wave + a depth under it); the falls points are
    // fixed on the face. Lane cx sets where across the door each fish swims.
    const LANES = [-0.45, 0.15, 0.75];
    const POOL = 9;   // a y meaning "in the pool"
    const loop = (cx) => [
      [cx + 0.1, POOL, -0.55], [cx - 0.05, POOL, -0.3], [cx - 0.1, -0.25, 0.04], [cx - 0.1, -0.47, 0.2], [cx - 0.08, -0.74, 0.21],
      [cx + 0.04, -0.94, 0.21], [cx + 0.15, -0.76, 0.21], [cx + 0.14, -0.48, 0.2], [cx + 0.12, -0.25, 0.04], [cx + 0.16, POOL, -0.32],
      [cx + 0.2, POOL, -0.78], [cx + 0.05, POOL, -1.05], [cx - 0.12, POOL, -0.92],
    ];
    const NP = 8, FLEN = 0.56, SEG = FLEN / (NP - 1), FR = 0.066;
    // radius along the body, u from the tail (0) to the snout (1)
    const fishR = (u) => FR * (u < 0.68 ? 0.15 + 0.85 * Math.pow(Math.sin((Math.PI / 2) * (u / 0.68)), 0.8) : 1 - 0.45 * ((u - 0.68) / 0.32) ** 2);
    // [tail-beat Hz, tail amplitude, phase, static depth, static fin]
    const CHAR = [[3.2, 0.032, 0, -0.05, 0.075], [1.7, 0.05, 1.9, -0.075, 0.008], [1.25, 0.024, 4.1, -0.075, 0.008]];
    // burst and coast: a fish beats its tail in bursts and glides straight between them (Videler and Weihs,
    // "Energetic advantages of burst-and-coast swimming of fish at high speeds", J. Exp. Biol. 97, 1982).
    // [from, to, depth] glides a fish, staggered so no two beat and glide together; every fish glides home at the end.
    const COAST = [[[3.55, 4.1, 0.95], [4.35, 99, 1]], [[-1, 0.45, 0.95], [2.95, 3.6, 0.95], [4.2, 99, 1]], [[0.45, 0.95, 0.95], [4.0, 99, 1]]];
    // a wriggle (Robin: "wriggle like fish"): the whole body bows into a slow C and straightens, head and tail
    // swinging together, half a second each, between the beats; [ct, which way]
    const WRIGGLE = [[], [[1.15, -1]], [[1.05, 1], [1.55, -1], [2.1, 1], [2.55, -1]]];
    const KEYS = [   // [ct, distance past the start (under 1) or control point (1 and up, fractions between)]; 13 is a lap
      [[0, 0], [0.3, 0.07], [0.9, 2], [1.8, 5], [2.7, 8], [2.95, 9], [3.3, 10], [3.55, 11], [4.1, 11], [4.5, 13]],
      [[0, 0], [0.45, 0], [1.0, 2], [1.8, 5], [2.6, 8], [2.95, 10], [3.6, 10], [4.6, 13]],
      [[0, 0], [0.3, 0.05], [0.5, 0.06], [0.95, 0.06], [1.5, 2], [2.45, 5], [3.2, 8], [3.45, 9], [4.4, 13]],
    ];
    const rig = makeRig(kit, { radial: 10 });
    const fish = LANES.map((cx, f) => {
      const pts = loop(cx).map(([x, y, z]) => V(x, y === POOL ? -0.3 : y, z));
      const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
      curve.arcLengthDivisions = 1200;
      const Lp = curve.getLength(), K = pts.length, STEP = 60;
      // arc length at each control point (the curve's parameter puts point k at k / K), scaled to the curve's own
      const at = [0], q0 = V(0, 0, 0), q1 = V(0, 0, 0);
      curve.getPoint(0, q0);
      let acc = 0;
      for (let k = 0; k < K; k++) {
        for (let n = 1; n <= STEP; n++) { curve.getPoint((k + n / STEP) / K, q1); acc += q1.distanceTo(q0); q0.copy(q1); }
        at.push(acc);
      }
      for (let k = 0; k <= K; k++) at[k] *= Lp / acc;
      const keys = KEYS[f];
      const go = monotone(keys.map((x) => x[0]), keys.map(([, k]) => (k < 1 ? k : lerp(at[Math.floor(k)], at[Math.ceil(k)], k % 1))));
      const c = CHAR[f];
      const o = {
        f, curve, Lp, go, c, hz: c[0], amp: c[1], ph: c[2],
        base: Array.from({ length: NP }, () => V(0, 0, 0)), p: Array.from({ length: NP }, () => V(0, 0, 0)),
        nrm: Array.from({ length: NP }, () => V(0, 1, 0)), rodPts: Array.from({ length: NP }, () => V(0, 0, 0)),
        dSt: [V(0, 0, 0), V(0, 0, 0)], dAc: [V(1, 0, 0)], cSt: [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], cAc: [V(1, 0, 0), V(1, 0, 0)],
        coast: COAST[f], wriggle: WRIGGLE[f], fin: 0, cstart: CSTART.filter(([g]) => g === f).map(([, t, d]) => [t, d]),
      };
      o.body = rig.rod(10, { radius: fishR, rings: 2, side: 10, cap: 'round', capLen: 0.5,
        toward: (T, u, out) => out.crossVectors(o.nrm[Math.min(NP - 1, Math.round((1 - u) * (NP - 1)))], T) });
      o.dorsal = rig.blade(1, { length: 0.06, width: (u) => 0.028 * (1 - u) + 0.002, rows: 3, across: 4 });
      o.caudal = rig.blade(2, { length: 0.09, width: (u) => 0.01 + 0.055 * Math.pow(u, 1.3), rows: 4, across: 4 });
      return o;
    });
    const fishSkin = rig.build(fishMat);
    fishSkin.castShadow = false;
    root.add(fishSkin);
    // the lights down each flank: five a side a fish
    const LIGHTS = 5;
    const lightMesh = kit.instanced(new THREE.SphereGeometry(1, 6, 4), lightMat, fish.length * LIGHTS * 2);
    lightMesh.castShadow = false; lightMesh.frustumCulled = false;
    root.add(lightMesh);

    // ---- The tail (D1): a thick charcoal rod out of the top of the calendar with a broad fluke at its end
    let tail = null;
    if (TAIL) {
      const trig = makeRig(kit, { radial: 12 });
      const tailMat = MAT.make('wet', kit.blend(PALETTE.ink, PALETTE.slate, 0.65), { rim: 0.9, rimPow: 2.5, rough: 0.3, side: 'double' });
      const A = V(XT - 0.15, T1 - 1.2, Z0 - 0.48);   // behind the calendar, a rod's radius clear of its back
      tail = {
        pts: [A, V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)],
        rod: trig.rod(16, { radius: (u) => 0.09 + 0.25 * Math.pow(1 - u, 0.9), rings: 2, cap: 'round', capLen: 0.3 }),
        // a whale's fluke: two lobes swept back from the tip, broad at the root and pointed, with the notch
        // between them, so it reads as a tail and not a paddle
        lobes: [-1, 1].map((side) => ({ side, blade: trig.blade(2, { length: 0.62, width: (u) => 0.17 * Math.pow(1 - u, 0.75) + 0.006, rows: 8, across: 6 }),
          stations: [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], across: [V(1, 0, 0), V(1, 0, 0)] })),
        probe: Array.from({ length: 7 }, () => [0, 0, 0, 0]), rig: trig,
      };
      tail.skin = trig.build(tailMat);
      tail.skin.visible = false;
      tail.skin.frustumCulled = false;
      root.add(tail.skin);
    }

    // ---- Spray: a burst where the fluke lands (at the foot of the falls without it), and drops thrown up
    // where the falls break at the bottom
    const BURST = 45, FOOT = 25, DROPS = BURST + FOOT;
    const sprayMesh = kit.instanced(new THREE.SphereGeometry(1, 6, 4), sprayMat, DROPS);
    sprayMesh.castShadow = false; sprayMesh.frustumCulled = false;
    root.add(sprayMesh);
    const SPRAY_AT = TAIL ? V(XT + 0.1, Ys - 0.3, Z1 + 0.25) : V(0.2, FLOOR + 0.05, 0.2);
    const drops = Array.from({ length: DROPS }, (_, i) => ({
      burst: i < BURST, v: V(r.range(-1.6, 1.6), r.range(0.4, 2.4), r.range(0.6, 2)), size: r.range(0.012, 0.03),
      x: r.range(-0.7, 1.0), ph: r.range(0, 0.5), life: r.range(0.4, 0.65),
    }));
    // the slap's drops are thrown out of a tail as wide as a door, so they are bigger and last a little longer
    for (const d of drops) if (d.burst) { d.size *= 1.7; d.life *= 1.3; }
    const mtx = new THREE.Matrix4(), qI = new THREE.Quaternion(), sc = V(1, 1, 1), dp = V(0, 0, 0);
    // the slam, for the motion lab: the burst read as a limb, from where it lands out to three of its own drops,
    // slower to fastest, so the fast drops lead and the slow ones follow
    const byRise = drops.slice(0, BURST).map((d, i) => [d.v.y, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
    const SLAM = [0, ...[0.4, 0.7, 1].map((k) => byRise[Math.round(k * (BURST - 1))])];
    const slamProbe = SLAM.map(() => [SPRAY_AT.x, SPRAY_AT.y, SPRAY_AT.z, 0]);
    function writeSpray(ct, live, on) {
      for (let i = 0; i < DROPS; i++) {
        const d = drops[i];
        let age = -1;
        if (on && d.burst) age = ct - SLAP_AT;
        else if (on && ct > 1.6 + d.ph && ct < 3.4) age = (ct - 1.6 - d.ph) % 0.5;
        const k = d.burst ? SLAM.indexOf(i, 1) : -1;
        if (age < 0 || age > d.life || live <= 0) {
          mtx.compose(SPRAY_AT, qI, sc.setScalar(1e-5)); sprayMesh.setMatrixAt(i, mtx);
          if (k > 0) slamProbe[k][3] = 0;   // gone: hidden where it was, so the probe never jumps
          continue;
        }
        if (d.burst) dp.copy(SPRAY_AT).addScaledVector(d.v, age);
        else dp.set(d.x, FLOOR + 0.06, 0.18).addScaledVector(d.v, age * 0.45);
        dp.y -= 4.5 * age * age;
        if (dp.z < 0.02) dp.z = 0.02;
        mtx.compose(dp, qI, sc.setScalar(d.size * live * (1 - age / d.life)));
        sprayMesh.setMatrixAt(i, mtx);
        if (k > 0) { const q = slamProbe[k]; q[0] = dp.x; q[1] = dp.y; q[2] = dp.z; q[3] = d.size * live * (1 - age / d.life); }
      }
      slamProbe[0][3] = slamProbe.some((q, k) => k > 0 && q[3] > 0) ? 0.03 : 0;
      sprayMesh.instanceMatrix.needsUpdate = true;
    }

    // ---- Posing a fish: its head at arc length s on its path, the body laid back along the path one segment
    // at a time, each segment turned off the path by the body wave's slope (and a startle's bend), so the
    // body keeps its length however hard it bends.
    const tA = V(0, 0, 0), tB = V(0, 0, 0), lat = V(0, 0, 0), dir = V(0, 0, 0), up = V(0, 1, 0), Zv = V(0, 0, 1);
    const tmp = V(0, 0, 0), wv = { x: 0, y: 0, z: 0 };
    const poolW = (z) => smooth(0.08, -0.1, z);
    // in the pool a fish rides the water at its own depth; the whole body heaves with the water at its middle,
    // since a stiff body averages the orbits along it rather than bending to each one
    function onPath(o, s, out, heave, depth) {
      o.curve.getPointAt((((s % o.Lp) + o.Lp) % o.Lp) / o.Lp, out);
      const w = poolW(out.z);
      if (w > 0) out.y = lerp(out.y, heave + depth, w);
      return out;
    }
    // a C-start: the body snaps into a C in two hundredths of a second, then straightens and the tail flicks back
    function cBend(o, ct) {
      let b = 0;
      for (const [at, d] of o.cstart) {
        const x = ct - at;
        if (x < 0) continue;
        b += d * (x < 0.034 ? x / 0.034 : 1 - 1.25 * smooth(0.034, 0.16, x) + 0.25 * smooth(0.16, 0.3, x));
      }
      return b;
    }
    function bow(o, ct) { let b = 0; for (const [at, d] of o.wriggle) { const u = (ct - at) / 0.6; if (u > 0 && u < 1) b += d * 64 * (u * (1 - u)) ** 3; } return b; }
    function cSurge(o, ct) { let s = 0; for (const [at] of o.cstart) s += 0.09 * smooth(0, 0.3, ct - at); return s; }
    function beating(o, ct) {
      let g = 1;
      for (const [a, b, d] of o.coast) g = Math.min(g, 1 - d * smooth(a, a + 0.15, ct) * (1 - smooth(b, b + 0.2, ct)));
      return g;
    }
    function poseFish(o, s, ct, live, L, gain, depth) {
      o.curve.getPointAt((((s - 0.5 * FLEN) % o.Lp + o.Lp) % o.Lp) / o.Lp, tB);
      const heave = surfY(tB.x, tB.z, L, gain, live, ct, wv, waveDeep).y;
      for (let i = 0; i < NP; i++) {
        onPath(o, s - i * SEG, o.base[i], heave, depth);
        o.nrm[i].copy(Zv).lerp(up, poolW(o.base[i].z)).normalize();
      }
      const bend = 2.6 * live;
      const om = 2 * Math.PI * o.hz, k = 2 * Math.PI, g = beating(o, ct);
      const bw = 1.4 * live * bow(o, ct);
      o.p[0].copy(o.base[0]);
      for (let i = 1; i < NP; i++) {
        tA.subVectors(o.base[i - 1], o.base[i]);
        if (tA.lengthSq() < 1e-10) tA.set(0, 0, 1);
        tA.normalize();
        const x = (i - 0.5) / (NP - 1);
        const Ax = g * o.amp * (0.1 + 0.9 * x * x), dA = g * o.amp * 1.8 * x;
        const slope = (Ax * k * Math.cos(k * x - om * ct + o.ph) + dA * Math.sin(k * x - om * ct + o.ph)) / FLEN;
        // the C travels from the head down the body, so the tail curls last and flicks back last
        const phi = live * Math.atan(slope) + bend * x * cBend(o, ct - 0.06 * x) + bw * (x - 0.5);
        lat.crossVectors(o.nrm[i], tA);
        dir.copy(tA).multiplyScalar(Math.cos(phi)).addScaledVector(lat, Math.sin(phi));
        o.p[i].copy(o.p[i - 1]).addScaledVector(dir, -SEG);
      }
    }

    // ---- The parts, for the motion lab and tools/motion/: each fish head to tail, the tail root to tip, the
    // falls (its lip, middle and foot) and a point on the swell.
    let probe = {};
    const PROBE = {};
    root.userData.probe = () => probe;
    const JP = 26, falls = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], swell = V(0, 0, 0);
    root.userData.parts = [
      ...fish.map((o, f) => ({ name: `fish ${f + 1}`, group: 'fish', objects: [fishSkin],
        probe: () => o.p.map((p, i) => [p.x, p.y, p.z, fishR(1 - i / (NP - 1))]) })),
      ...(tail ? [{ name: 'tail', objects: [tail.skin], probe: () => tail.probe }] : []),
      { name: 'slam', objects: [sprayMesh], probe: () => slamProbe },
      { name: 'falls', objects: [sea.mesh], probe: () => falls.map((p) => [p.x, p.y, p.z, 0.02]) },
      { name: 'swell', objects: [sea.mesh], probe: () => [[swell.x, swell.y, swell.z, 0.02]] },
    ];

    // ---- Sound: the script's cues, one budget, so it never chatters (as day 3)
    const heard = { t: -1e9, ct: -1e9, minor: -1e9, last: {}, recent: [] };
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
    const slapP = V(XT + 0.1, Ys - 0.3, Z1 + 0.25);
    // the slap's height follows the camera (see aimAt); moved only while the tail is hidden, before its beat
    const aimTail = () => {
      const y = aimAt();
      if (Math.abs(y - Ys) < 1e-3) return;
      Ys = y; DOWN.tip[1] = Ys + 0.6; LIFT.tip[1] = Ys + 1.2; SLAP.tip[1] = Ys;
      tailPath = makeTailPath();
      slapP.y = Ys - 0.3; if (TAIL) SPRAY_AT.y = Ys - 0.3;
    };
    const scriptCue = (name, o) => {
      const p = o.at === 'lip' ? falls[0] : o.at === 'foot' ? falls[2] : o.at === 'slap' ? slapP : o.at === 'tail' ? (tail ? tail.pts[4] : slapP) : fish[o.at].p[0];
      cue(name, { p, strength: o.strength, bulk: o.bulk }, !!o.minor, !o.minor);
    };

    // ---- Waking: the pool ripples out from under the pointer, and the finned fish turns and cuts across
    const finAim = kit.follow({ hold: 0.3, cut: 0.75, rate: 1.4 });
    const head0 = V(0, 0, 0), fwd0 = V(0, 0, 0);
    fish[0].curve.getPointAt(0, head0);
    fish[0].curve.getTangentAt(0, fwd0);
    let woke = null, lastPull = null, pull = null;
    const replayPull = { wake: 0, yaw: 0, ds: 0, rx: 0, rz: 0, rt: 0 };
    const q = new THREE.Quaternion(), at = V(0, 0, 0), at2 = V(0, 0, 0);
    const LK = [0, 0, 0];

    function poseTail(ct, live, staticPose) {
      const on = !staticPose && live > 0 && ct >= TAIL_ON[0] && ct <= TAIL_ON[1];
      tail.skin.visible = on;
      // hidden, the probes still follow the hidden pose (radius 0), so nothing jumps when it shows; parked, it
      // is posed once and left
      if (!on && tail.parked) return;
      tail.parked = !on;
      for (let i = 0; i < 4; i++) tail.pts[i + 1].fromArray(tailPath[i](ct, LK));
      tail.rod.set(tail.pts);
      // the fluke: each lobe out from the tip, swept back at 50 degrees and curving out to 70 at its point,
      // in the plane across the tail
      const fr = tail.rod.frameAt(1);
      dir.copy(fr.t);
      lat.crossVectors(dir, Zv);
      if (lat.lengthSq() < 1e-6) lat.set(1, 0, 0);
      lat.normalize();
      tmp.crossVectors(dir, lat);   // the fluke plane's normal
      for (const lb of tail.lobes) {
        lb.stations[0].copy(fr.p).addScaledVector(dir, -0.04);
        for (let k = 0; k < 2; k++) {
          const a = (k ? 70 : 50) * Math.PI / 180;
          at2.copy(dir).multiplyScalar(Math.cos(a)).addScaledVector(lat, lb.side * Math.sin(a));
          lb.stations[k + 1].copy(lb.stations[k]).addScaledVector(at2, 0.31);
          lb.across[k].crossVectors(tmp, at2).normalize();
        }
        lb.blade.set(lb.stations, lb.across);
      }
      tail.rig.update();
      for (let i = 0; i < 7; i++) { const g = tail.rod.frameAt(i / 6), p = tail.probe[i]; p[0] = g.p.x; p[1] = g.p.y; p[2] = g.p.z; p[3] = on ? g.r : 0; }
    }

    return {
      root,
      update(s) {
        // the settle: an even withdrawal, ending exactly on the static form. A replay runs it the other way:
        // it starts on the form that was on screen at the click (fromStatic 1) and comes out of it.
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const live = staticPose ? 0 : Math.min(1 - M.ease.creep(s.settle), 1 - fs);
        if (staticPose && !woke) lastPull = null;
        pull = woke;
        if (!woke && fs > 0 && lastPull && s.fromWake > 0) {
          const R = replayPull; pull = R;
          R.wake = s.fromWake * fs; R.yaw = lastPull.yaw * fs; R.ds = lastPull.ds * fs;
          R.rx = lastPull.rx; R.rz = lastPull.rz; R.rt = lastPull.rt;
        }
        const t = staticPose ? 0 : s.t, ct = clock(t);
        nowT = t;
        if (TAIL && !staticPose && ct > TAIL_IN[0][0] - 0.35 && ct < TAIL_IN[0][0]) aimTail();

        // the sea
        const st = (ch, v0) => lerp(v0, script.get(ch, ct), live);
        SW.level = st('level', -0.36); SW.gain = st('gain', 0.15); SW.front = st('front', 0);
        SW.roll = st('roll', 0); SW.pour = st('pour', 0); SW.live = live; SW.ct = ct;
        rip.a = pull ? 0.012 * pull.wake : 0;
        if (pull) { rip.x = pull.rx; rip.z = pull.rz; rip.t = pull.rt; }
        writeSea();
        sea.at(IP + NR, JP, falls[0]); sea.at(IP + NR + (NF >> 1), JP, falls[1]); sea.at(ROWS, JP, falls[2]);
        sea.at(18, 18, swell);

        // the fish
        const L = SW.level, gain = SW.gain;
        for (const o of fish) {
          const sl = o.go(ct) + cSurge(o, ct);
          const d = ((-sl % o.Lp) + 1.5 * o.Lp) % o.Lp - 0.5 * o.Lp;   // the short way home to the start
          poseFish(o, sl + (1 - live) * d, ct, live, L, gain, lerp(o.c[3], -0.035, live));
          o.fin = lerp(o.c[4], 0.06, live);
          if (o.f === 0 && pull) {
            // turn about the head and cut forward across the pool
            q.setFromAxisAngle(up, pull.yaw);
            for (let i = 1; i < NP; i++) o.p[i].sub(o.p[0]).applyQuaternion(q).add(o.p[0]);
            tmp.subVectors(o.p[0], o.p[1]).setY(0).normalize();
            for (let i = 0; i < NP; i++) o.p[i].addScaledVector(tmp, pull.ds);
            o.fin += 0.03 * pull.wake;
          }
          for (let i = 0; i < NP; i++) kit.keepOut(o.p[i], fishR(1 - i / (NP - 1)) + 0.004, 0);
          // the rod runs tail to head
          for (let i = 0; i < NP; i++) o.rodPts[i].copy(o.p[NP - 1 - i]);
          o.body.set(o.rodPts, { across: () => 0.9 });
          // the dorsal fin: up out of the back, swept towards the tail
          const fd = o.body.frameAt(0.6), n = o.nrm[3];
          o.dAc[0].copy(fd.x);
          o.dSt[0].copy(fd.p).addScaledVector(n, fd.r * 0.8);
          o.dSt[1].copy(o.dSt[0]).addScaledVector(n, Math.max(0.004, o.fin)).addScaledVector(fd.t, -0.5 * o.fin);
          o.dorsal.set(o.dSt, o.dAc);
          // the tail fin: on past the last point, spread mostly across the body so it reads from above
          dir.subVectors(o.p[NP - 1], o.p[NP - 2]).normalize();
          lat.crossVectors(o.nrm[NP - 1], dir).normalize().addScaledVector(o.nrm[NP - 1], 0.5).normalize();
          o.cSt[0].copy(o.p[NP - 1]); o.cSt[1].copy(o.p[NP - 1]).addScaledVector(dir, 0.045); o.cSt[2].copy(o.p[NP - 1]).addScaledVector(dir, 0.09);
          o.cAc[0].copy(lat); o.cAc[1].copy(lat);
          o.caudal.set(o.cSt, o.cAc);
        }
        rig.update();
        // the lights down each flank
        let li = 0;
        for (const o of fish) {
          for (let k = 0; k < LIGHTS; k++) {
            const fr = o.body.frameAt(0.25 + 0.13 * k);
            for (const sd of [-1, 1]) {
              dp.copy(fr.p).addScaledVector(fr.x, sd * fr.r * 0.74);
              mtx.compose(dp, qI, sc.setScalar(0.0065 + 0.0015 * Math.sin(k)));
              lightMesh.setMatrixAt(li++, mtx);
            }
          }
        }
        lightMesh.instanceMatrix.needsUpdate = true;

        if (tail) poseTail(ct, live, staticPose);
        writeSpray(ct, live, !staticPose);

        // the water presses on the folded boards and the back wall while it heaves
        if (!staticPose && live > 0) {
          const f = kit.fold;
          if (f) kit.touch(at.set(f.x1, L, 0.5 * (f.z0 + f.z1)), 0.4 * live * gain);
          if (kit.interior) kit.interior.touch(at2.set(0.2, L, -D + 0.02), 0.5 * live * gain, 0.3);
        }

        // sound: the script's beats
        const sound = !woke && !staticPose && s.settle < 1 && s.dt > 0 && t > heard.t;
        if (sound && heard.t > -1e8) script.cues(heard.ct, ct, scriptCue);
        if (!woke) {
          if (t < heard.t || (heard.t <= -1e8 && !staticPose)) { heard.minor = -1e9; heard.last = {}; heard.recent.length = 0; }
          heard.t = staticPose || s.settle >= 1 ? -1e9 : t;
          heard.ct = ct;
          probe = PROBE; PROBE.ct = ct; PROBE.live = live; PROBE.level = L; PROBE.pour = SW.pour; PROBE.roll = SW.roll; PROBE.Ys = Ys;
        }
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        const rx = Math.max(-W2 + 0.1, Math.min(W2 - 0.1, s.pointer.x));
        const rz = Math.max(-D + 0.1, Math.min(-0.05, -0.35 + s.pointer.y * 0.6));
        let yaw = Math.atan2(rx - head0.x, rz - head0.z) - Math.atan2(fwd0.x, fwd0.z);
        while (yaw > Math.PI) yaw -= 2 * Math.PI;
        while (yaw < -Math.PI) yaw += 2 * Math.PI;
        const a = finAim.update(Math.max(-1.3, Math.min(1.3, yaw)), 0, s);
        woke = { wake: s.wake, yaw: a.yaw, ds: 0.12 * smooth(0.1, 1, s.wake), rx, rz, rt: s.t };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { lastPull = woke; woke = null; }
      },
    };
  },
};
