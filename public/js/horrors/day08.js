/* Day 8: the long one. A long segmented eel lies coiled small on the floor of the top wide door, head resting
 * on its coil, ten red eyes shut. They crack open in series, front to back. It slides out over the sill at a
 * dead even speed, like a thing drawn on a line, its head yanked sideways now and then by something else and
 * its bends brushing the folded boards; out in front of the calendar it swirls round a wide loop and then a
 * tighter one, the body following its own track, rears into a tall curve and stops dead, the tip of its tail
 * lifting to point the same way. Six eyes search in quick jumps while the last pair stay on the viewer, and
 * they blink in series. Its neck is suddenly longer and its head tilted; it draws back along its own track in
 * jerks, still watching, and coils up again. Dark and wet under a green luminous film that runs head to tail,
 * a strong green rim, a row of pale green lights down each flank.
 *
 * Robin's notes (docs/entities/day08.md):
 * - 2026-12-05-223307: "swirl around and swirl around": two loops out in front, wide then tight, on one path
 *   the whole body follows (follow-the-leader: every point of the spine is the head's own track a fixed
 *   distance back, so the body draws the loops the head drew). "five red eyes on each side of its head that
 *   kind of blink in series": makeEyes, five a flank down a wedge head, lids opening and blinking with a
 *   delay front to back. "glisten ... luminescent, poisonous material": a wet dark skin with a green film
 *   (a fresnel rim, emissive) and a slow pulse that travels head to tail.
 * - 2026-12-05-233423: "The snake as well isn't terribly clear ... I need to rework it": the read rests on
 *   the silhouette. The body is about twice as thick out in front of the calendar as in the box (it comes
 *   towards the viewer), the head is a wedge wider than the neck with a jaw, the skin is one plain tone with
 *   shallow segment grooves and no markings, and the film is a rim, not a pattern.
 *
 * Technique:
 * - The spine is a path (one centripetal Catmull-Rom curve, Yuksel, Schaefer and Keyser, "Parameterization
 *   and applications of Catmull-Rom curves", CAD 43, 2011: no cusps or self-loops between control points) read
 *   by arc length; point i of the body sits at s_head - i * spacing.
 * - The coil is an Archimedean spiral (r = c * theta) stretched across the door, laid so the body fills it.
 * - The swim out front is anguilliform: a lateral wave of near-constant amplitude, growing a little to the
 *   tail, travelling from head to tail (Gillis, "Undulatory locomotion in elongate aquatic vertebrates:
 *   anguilliform swimming since Sir James Gray", Am. Zool. 36, 1996). Its wavelength puts neighbouring
 *   stretches about 0.6 of a half-wave apart, so they bend out of step but never turn on the same frame.
 * - The skin is entities/rig.js's rod: one SkinnedMesh on 48 bones, posed through the body points.
 */
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeStage } from '../entities/stage.js';
import { makeEyes } from './eye.js';
import { chosen } from '../entities/decisions.js';
import { float, color, uv, sin, dot, normalView, positionView } from 'three/tsl';

const N = 48;               // bones down the body; N + 1 body points, head (0) to tail tip (N)
const LEN = 3.6;            // body length
const R0 = 0.07;            // body radius at its widest, in the box
const GROW = 2.2;           // how much thicker the body is out in front (scaled down to fit a narrow screen)
const LIGHTS = 22;          // lights down each flank
const EYE_PAIRS = 5;

export default {
  name: 'The long one',
  presentFor: 5,
  replayFrom: 0.02,

  build(kit) {
    const { THREE, PALETTE, smooth, lerp, cavity, motion: M } = kit;
    const W2 = cavity.w / 2, H2 = cavity.h / 2;
    const root = new THREE.Group();
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const Y = V(0, 1, 0);
    const stage = makeStage(kit);
    const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7 + 74.7) * 43758.5453; return s - Math.floor(s); };

    // ---- The body's radius down its length (u 0 head, 1 tail tip) with a shallow groove between segments
    const SEGS = 22;
    const taper = (u) => (0.82 + 0.18 * smooth(0, 0.12, u)) * (1 - 0.72 * smooth(0.55, 1, u));
    const groove = (u) => { const f = (u * SEGS) % 1; return 1 - 0.07 * Math.exp(-((f - 0.5) ** 2) / 0.006); };
    const radius = (u) => R0 * taper(u) * groove(u);
    const SP = LEN / N;
    const rAt = (i) => R0 * taper(i / N);

    // ---- The path, head first: the coil (inner end to outer), round past the boards, over the lip, down
    // the face, two loops out in front, the rear. Out in front it is scaled about the lip for a narrow screen.
    const FLOOR = -H2 + R0 + 0.004;
    const COIL = { x: 0.12, z: -0.8, c: 0.025, sx: 1.8, end: 5 * Math.PI };
    const coilAt = (th, out) => { const r = COIL.c * th; return out.set(COIL.x + COIL.sx * r * Math.cos(th), FLOOR, COIL.z - r * Math.sin(th)); };
    // start far enough in that the whole body lies on the coil at rest
    let th0 = COIL.end;
    {
      const a = V(0, 0, 0), b = V(0, 0, 0);
      let len = 0;
      coilAt(th0, a);
      while (len < LEN + 0.06) { th0 -= 0.01; coilAt(th0, b); len += a.distanceTo(b); a.copy(b); }
    }
    const E = V(-0.6, -H2, 0);   // the lip, where the path leaves the box
    const LOOP = { x: -1.02, y: -0.95, r0: 0.44, r1: 0.28, z0: 0.24, z1: 0.95, turns: 1.75 };
    const tags = {};
    function pathPoints(k) {
      const P = [];
      for (let th = th0; th < COIL.end - 1e-6; th += Math.PI / 8) P.push(coilAt(th, V(0, 0, 0)));
      P.push(coilAt(COIL.end, V(0, 0, 0))); tags.coil = P.length - 1;
      P.push(V(-0.6, FLOOR, -0.62), V(-0.7, FLOOR, -0.45), V(-0.782, FLOOR, -0.3), V(-0.77, FLOOR, -0.17));
      P.push(V(-0.7, FLOOR, -0.075), V(-0.63, FLOOR + 0.004, -0.02));
      const rho = R0 + 0.018;
      for (const a of [80, 55, 30, 0]) { const r = (a * Math.PI) / 180; P.push(V(-0.6, -H2 + rho * Math.sin(r), rho * Math.cos(r))); }
      const out = [V(-0.6, -0.62, 0.1), V(-0.59, -0.78, 0.15)];
      const steps = Math.round(LOOP.turns * 16);
      tags.loop = P.length + out.length;
      for (let j = 0; j <= steps; j++) {
        const f = j / steps, ph = -f * LOOP.turns * 2 * Math.PI, rr = lerp(LOOP.r0, LOOP.r1, f);
        out.push(V(LOOP.x + rr * Math.cos(ph), LOOP.y + rr * Math.sin(ph), lerp(LOOP.z0, LOOP.z1, f)));
      }
      // the top of the tight loop, heading right (clockwise); the rear curls up off it and back over the loop,
      // towards the viewer, so on screen the whole swirl stays left of the neck that hangs from the lip
      const b = out[out.length - 1].clone();
      tags.rear0 = P.length + out.length - 1;
      out.push(V(b.x + 0.16, b.y + 0.06, b.z + 0.06), V(b.x + 0.24, b.y + 0.24, b.z + 0.16), V(b.x + 0.16, b.y + 0.46, b.z + 0.3), V(b.x + 0.02, b.y + 0.62, b.z + 0.45));
      tags.rear = P.length + out.length - 1;
      out.push(V(b.x - 0.08, b.y + 0.82, b.z + 0.62));
      for (const p of out) P.push(p.sub(E).multiplyScalar(k).add(E));
      return P;
    }
    const path = { curve: null, L: 0, at: {}, k: -1, t0: V(0, 0, 0), t1: V(0, 0, 0), p0: V(0, 0, 0), p1: V(0, 0, 0), rearDir: V(0, 0, 0) };
    function buildPath(k) {
      const P = pathPoints(k);
      const curve = new THREE.CatmullRomCurve3(P, false, 'centripetal');
      curve.arcLengthDivisions = 1600;
      const lens = curve.getLengths(1600);
      path.curve = curve; path.L = lens[1600]; path.k = k;
      // the arc length at each tagged control point: the nearest sample to it
      const pt = V(0, 0, 0);
      for (const [name, idx] of Object.entries(tags)) {
        let best = 1e9, at = 0;
        for (let j = 0; j <= 1600; j++) { curve.getPoint(j / 1600, pt); const d = pt.distanceToSquared(P[idx]); if (d < best) { best = d; at = lens[j]; } }
        path.at[name] = at;
      }
      curve.getPointAt(0, path.p0); curve.getTangentAt(0, path.t0);
      curve.getPointAt(1, path.p1); curve.getTangentAt(1, path.t1);
      curve.getTangentAt(path.at.rear / path.L, path.rearDir);
    }
    const sample = (s, out) => {
      if (s <= 0) return out.copy(path.p0).addScaledVector(path.t0, s);
      if (s >= path.L) return out.copy(path.p1).addScaledVector(path.t1, s - path.L);
      return path.curve.getPointAt(s / path.L, out);
    };
    const loopMid = V(LOOP.x, LOOP.y + 0.1, 0.7);
    const fitK = () => { stage.view(); return Math.round(stage.fitView(loopMid, 0.95) * 50) / 50; };
    buildPath(fitK());

    // ---- The script, on the performance's clock (ct). Present ends at ct 4.7 (5.0 with the dead stop).
    const HOLD_AT = 3.0, HOLD = 0.3, CUT = 3.7;
    const YANKS = [[0.28, 1], [0.52, 1], [1.18, 1]];   // two in the box (away from the stack of boards, never into it), one on the face, never on the lip
    const script = makeBeats({
      init: { rest: 1, tail: 0, cut: 0, search: 0 },
      beats: [
        { at: 0.02, cue: ['wet', { strength: 0.35, bulk: 0.15, at: 'head' }] },
        { at: 0.1, dur: 0.25, how: 'creep', set: { rest: 0 } },
        { at: 0.1, cue: ['scrape', { strength: 0.7, bulk: 0.6, at: 'lip' }] },
        ...YANKS.map(([at]) => ({ at, cue: ['tick', { strength: 0.5, bulk: 0.2, at: 'head' }] })),
        { at: 1.42, cue: ['wet', { strength: 0.3, bulk: 0.3, at: 'head' }] },
        { at: 2.8, dur: 0.2, how: 'lunge', set: { tail: 1 } },
        { at: HOLD_AT, cue: ['thud', { strength: 0.85, bulk: 0.8, at: 'head' }] },
        { at: HOLD_AT, hold: HOLD },
        { at: 3.02, dur: 0.05, how: 'creep', set: { search: 1 } },
        { at: 3.6, dur: 0.3, how: 'creep', set: { tail: 0 } },
        { at: CUT, dur: 0.02, how: 'cut', set: { cut: 1 } },
        { at: CUT, cue: ['snap', { strength: 0.8, bulk: 0.4, at: 'head' }] },
        { at: CUT, dur: 0.05, how: 'creep', set: { search: 0 } },
      ],
    });
    const clock = M.freeze(script.holds.map(([at, f]) => [at, f, 0]));
    // the head's place on the path: an even slide, the swirl, the rear and dead stop, then back in jerks
    // (a speed that pulses between a crawl and a lurch, never quite stopping)
    function headAt(ct) {
      const A = path.at;
      if (ct <= 0.1) return A.coil;
      if (ct <= 1.35) return lerp(A.coil, A.loop, (ct - 0.1) / 1.25);
      if (ct <= 2.7) { const x = (ct - 1.35) / 1.35; return lerp(A.loop, A.rear0, x + 0.06 * Math.sin(Math.PI * x) * (1 - x)); }
      // the rear: up the curve, then the last of it in one frame as the clock stops dead
      if (ct < HOLD_AT) return lerp(A.rear0, A.rear - 0.16, (ct - 2.7) / 0.3);
      if (ct <= CUT + 0.02) return A.rear;
      const x = Math.min(1, (ct - CUT - 0.02) / 0.98), n = 5;
      return A.rear - 1.6 * (x - (0.85 * Math.sin(2 * Math.PI * n * x)) / (2 * Math.PI * n));
    }
    // the yanks: the head thrown sideways in one frame, drawn back over 0.3 s
    function yankAt(ct) {
      let y = 0;
      for (const [at, d] of YANKS) { const x = ct - at; if (x >= 0 && x < 0.3) y += d * (x < 0.017 ? 1 : 1 - smooth(0.017, 0.3, x)); }
      return y;
    }

    // ---- Materials: one dark wet tone with a green film on its rim, pulsing slowly head to tail
    const MAT = makeMaterials(kit);
    const lit = float(1).sub(kit.uniforms.grey);
    const green = kit.blend(PALETTE.green, PALETTE.paper, 0.2);
    const facing = dot(normalView, positionView.normalize().negate()).clamp(0, 1);
    const film = (pulse) => {
      const m = MAT.make('wet', kit.blend(PALETTE.ink, PALETTE.greenDark, 0.32), { rough: 0.18, rim: 0.4, rimPow: 3 });
      const edge = float(1).sub(facing).pow(2.2);
      const wave = pulse ? sin(uv().x.mul(9).sub(kit.uniforms.time.mul(2.4))).mul(0.5).add(0.5) : float(0.6);
      m.emissiveNode = color(green).mul(edge.mul(wave.mul(0.55).add(0.35)).mul(0.9)).mul(lit);
      return m;
    };
    const skinMat = film(true);
    const headMat = film(false);
    const lightMat = kit.mat(kit.blend(PALETTE.green, PALETTE.paper, 0.55), { emissive: 1.2, glow: kit.blend(PALETTE.green, PALETTE.paper, 0.45), rough: 0.4 });

    // ---- The body
    const rig = makeRig(kit, { radial: 12 });
    const UPS = Array.from({ length: N + 1 }, () => V(0, 1, 0));
    const LAT = Array.from({ length: N + 1 }, () => V(1, 0, 0));
    const body = rig.rod(N, {
      radius, rings: 3, side: 12, cap: 'point', capLen: 0.25,   // in the rod's rest length of 1: stretched by LEN, about 0.9
      toward: (T, u, out) => out.crossVectors(UPS[Math.min(N, Math.round(u * N))], T),
    });
    const skin = rig.build(skinMat);
    skin.frustumCulled = false;
    root.add(skin);
    const lightMesh = kit.instanced(new THREE.SphereGeometry(1, 6, 4), lightMat, LIGHTS * 2);
    lightMesh.castShadow = false;
    lightMesh.frustumCulled = false;
    root.add(lightMesh);

    // ---- The head: a wedge wider than the neck, a jaw hinged at its back, ten eyes. Head space: +z forward
    // (the snout), +y up (its back), +x across; the body's front end sits at the origin.
    const head = new THREE.Group();
    root.add(head);
    const halfWidth = (f) => 0.105 * (1 - 0.62 * f * f) * (1 - 0.15 * (1 - f) ** 4);
    const wedge = (lower) => {
      const g = new THREE.SphereGeometry(1, 18, 12);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const f = (z + 1) / 2;                              // 0 back, 1 snout
        const h = (lower ? 0.032 : 0.05) * (1 - 0.55 * f);
        x *= halfWidth(f); z = -0.11 + 0.32 * f;
        y = lower ? Math.min(0, y) * h * 1.4 - 0.004 : (y > 0 ? y * h * (1 - 0.35 * (x / 0.105) ** 2) : y * h * 0.45);
        p.setXYZ(i, x, y, z);
      }
      g.computeVertexNormals();
      if (lower) g.translate(0, 0, 0.09);   // hinged at the back: the mesh's origin is the hinge
      return g;
    };
    const skull = kit.mesh(wedge(false), headMat);
    const jaw = kit.mesh(wedge(true), headMat);
    jaw.position.set(0, -0.012, -0.09);
    head.add(skull, jaw);
    const eyes = makeEyes(kit, EYE_PAIRS * 2, {
      pupil: 'slit', seed: 88, lidOpen: 0.8,
      palette: { iris: PALETTE.red, inner: kit.tint(PALETTE.red, 0.2), deep: PALETTE.redDark, sclera: kit.blend(PALETTE.redDark, PALETTE.ink, 0.55), skin: kit.blend(PALETTE.ink, PALETTE.greenDark, 0.32), wet: kit.blend(PALETTE.redDark, PALETTE.ink, 0.3) },
    });
    head.add(eyes.group);
    {
      const q = new THREE.Quaternion(), m = new THREE.Matrix4(), out = V(0, 0, 0), upv = V(0, 0, 0), xv = V(0, 0, 0);
      for (let j = 0; j < EYE_PAIRS; j++) {
        const z = 0.12 - 0.05 * j, w = halfWidth((z + 0.11) / 0.32);
        for (const sd of [-1, 1]) {
          out.set(sd, 0.5, 0.15).normalize();
          upv.set(0, 1, 0).addScaledVector(out, -out.y).normalize();
          xv.crossVectors(upv, out);
          q.setFromRotationMatrix(m.makeBasis(xv, upv, out));
          eyes.at(j * 2 + (sd > 0 ? 1 : 0)).place(V(sd * w * 0.86, 0.022, z), q, 0.017 - 0.0012 * j);
        }
      }
    }

    // ---- The parts, for the motion lab and tools/motion/: the head and five stretches of the body, all one
    // animal (the loops lie over the body's own track, which is not a collision)
    const P = Array.from({ length: N + 1 }, () => V(0, 0, 0));   // the posed body points
    const G = new Float32Array(N + 1).fill(1);
    const LIMBS = [['neck', 2], ['fore', 11], ['mid', 20], ['hind', 29], ['tail', 44]];
    const headProbe = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    // Decision D20: each stretch gives the frame of the track it rides (its first point on the unwaved path: x to
    // the side, y on towards the tail, z its back), so the motion checks judge its own bending, not the bends
    // of the path the whole body slides along
    const D20 = chosen('D20');
    const fq = new THREE.Quaternion(), fm = new THREE.Matrix4(), fy = V(0, 0, 0);
    const frameAt = (a) => {
      fy.copy(T[a]).negate();
      fm.makeBasis(LAT[a], fy, UPS[a]);
      fq.setFromRotationMatrix(fm);
      return [fq.x, fq.y, fq.z, fq.w];
    };
    let probe = {};
    const PROBE = {};
    root.userData.probe = () => probe;
    root.userData.parts = [
      { name: 'head', group: 'eel', objects: [skull, jaw, eyes.globes, eyes.lids], probe: () => headProbe },
      ...LIMBS.map(([name, a]) => ({ name, group: 'eel', ...(D20 ? { frame: () => frameAt(a) } : {}), objects: [skin], probe: () => [0, 1, 2, 3, 4].map((j) => { const p = P[a + j]; return [p.x, p.y, p.z, rAt(a + j) * G[a + j]]; }) })),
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
    const lipP = V(-0.6, -H2, 0.02);
    const scriptCue = (name, o) => cue(name, { p: o.at === 'lip' ? lipP : P[0], strength: o.strength, bulk: o.bulk }, false, true);

    // ---- Posing
    const B = Array.from({ length: N + 1 }, () => V(0, 0, 0));   // the path points before the offsets
    const T = Array.from({ length: N + 1 }, () => V(0, 0, 0));
    const tmp2 = V(0, 0, 0), camDir = V(0, 0, 0), at = V(0, 0, 0), dp = V(0, 0, 0), sc = V(0, 0, 0);
    const qI = new THREE.Quaternion(), mtx = new THREE.Matrix4(), hq = new THREE.Quaternion(), hm = new THREE.Matrix4();
    const hx = V(0, 0, 0), hy = V(0, 0, 0), hz = V(0, 0, 0), target = V(0, 0, 0), camW = V(0, 0, 0);
    const hd = V(0, 0, 0), hc = V(0, 0, 0), hk = V(0, 0, 0);
    const HEAD_BALLS = [[0.16, 0.08], [0.05, 0.15], [-0.07, 0.135]];
    // the boards it presses spring back a frame after the fold box this frame's keepOut sees, by up to
    // about 0.03 (clip, t 0.55-0.58): the head and the neck keep that much further off them
    const BOUNCE = 0.03;
    const NECK_CARRY = [1, 0.85, 0.7, 0.55, 0.4, 0.27, 0.15, 0.06];   // [along the head from its root, radius]
    const girth = (u) => G[Math.min(N, Math.round(u * N))];
    const across = () => 1.12;
    let woke = null, lastPull = null, pull = null;
    const replayPull = { wake: 0, lift: 0, px: 0, py: 0, tb: 0 };
    const LAMBDA = 0.52, OMEGA = 2 * Math.PI * 2.2;

    // the lids, front pair first: crack open in series, blink once in series after the rear, shut at rest
    function lidsAt(j, ct) {
      const open = smooth(0.02 + 0.06 * j, 0.12 + 0.06 * j, ct);
      const b = ct - (3.42 + 0.06 * j);
      const blink = b > 0 && b < 0.16 ? Math.sin((Math.PI * b) / 0.16) : 0;
      return open * (1 - blink);
    }
    // woken: the front pairs open on the pointer, then all blink in series
    function wakeLids(j, w) {
      if (!w) return 0;
      const open = (j < 2 ? 0.85 : 0.25 * Math.max(0, 1 - j / 4)) * smooth(0.15, 0.8, w.wake);
      const b = w.tb - (1.1 + 0.07 * j);
      const blink = b > 0 && b < 0.18 ? Math.sin((Math.PI * b) / 0.18) : 0;
      return open * (1 - blink);
    }

    function pose(ct, live, staticPose) {
      const gMax = Math.max(1, GROW * path.k);
      const sHead = lerp(path.at.coil, headAt(ct), live);
      const cutX = script.get('cut', ct) * live;
      const ext = 0.28 * cutX;
      for (let i = 0; i <= N; i++) sample(sHead + ext * (1 - smooth(0, 7, i)) - i * SP, B[i]);
      // which way is up: in the box, up; out in front its back turns to the viewer
      const cam = stage.cam;
      for (let i = 0; i <= N; i++) {
        const a = B[Math.max(0, i - 1)], b = B[Math.min(N, i + 1)];
        T[i].subVectors(a, b);
        if (T[i].lengthSq() < 1e-12) T[i].copy(i ? T[i - 1] : Y); else T[i].normalize();
        const z = B[i].z, inBox = smooth(0.05, -0.12, z);
        camDir.subVectors(cam.pos, B[i]).normalize();
        UPS[i].copy(Y).multiplyScalar(inBox + 0.35).addScaledVector(camDir, 1 - inBox);
        UPS[i].addScaledVector(T[i], -UPS[i].dot(T[i]));
        if (UPS[i].lengthSq() < 1e-4) UPS[i].copy(i ? UPS[i - 1] : Y);
        UPS[i].normalize();
        LAT[i].crossVectors(UPS[i], T[i]).normalize();
        G[i] = 1 + (gMax - 1) * smooth(0.1, 0.6, z);
      }
      // offsets: the swim wave, the yanks, the rest on the coil, the hover's lift, the tail's echo of the rear
      const rest = lerp(1, script.get('rest', ct), live);
      const yank = 0.2 * yankAt(ct) * live;
      const tailUp = 0.32 * script.get('tail', ct) * live;
      const lift = pull ? pull.lift : 0;
      const swim = live * (ct > HOLD_AT + 0.001 && ct < CUT ? 0.55 : 1);
      for (let i = 0; i <= N; i++) {
        const p = P[i].copy(B[i]), d = i * SP, front = 1 - smooth(0, 5, i);
        // on the floor the thinner parts lie lower, on it
        if (B[i].z < 0) p.y += (rAt(i) - R0) * smooth(FLOOR + 0.05, FLOOR, B[i].y);
        const outFront = smooth(-0.05, 0.4, B[i].z);
        const amp = 0.04 * (0.25 + 0.75 * outFront) * (0.55 + (0.45 * i) / N) * G[i] * swim * smooth(0, 3, i);
        p.addScaledVector(LAT[i], amp * Math.sin((2 * Math.PI * d) / LAMBDA - OMEGA * ct) + yank * front);
        p.y += (rest * R0 * 1.25 + lift) * front;
        p.x += rest * 0.1 * front;
        if (tailUp > 0) p.addScaledVector(path.rearDir, tailUp * smooth(N - 7, N, i));
        kit.keepOut(p, rAt(i) * G[i] * 1.12 + 0.012 + BOUNCE * smooth(6, 2, i), staticPose ? 0 : 0.6 * live);
      }
      // the head is wider than the neck it sits on: keep its three widths (snout, eyes, back of the head) off
      // the walls, the lip and the folded boards too, and carry the neck with it
      hz.subVectors(P[0], P[2]).normalize();
      hd.set(0, 0, 0);
      for (const [zz, rr] of HEAD_BALLS) {
        hc.copy(P[0]).addScaledVector(hz, zz * G[0]); hk.copy(hc);
        kit.keepOut(hk, rr * G[0] + BOUNCE, staticPose ? 0 : 0.6 * live);
        hk.sub(hc); if (hk.lengthSq() > hd.lengthSq()) hd.copy(hk);
      }
      if (hd.lengthSq() > 0) {
        // (down the neck, fading, so no stretch of it is drawn out into a chord that cuts a corner of the stack)
        for (let i = 0; i < NECK_CARRY.length; i++) {
          P[i].addScaledVector(hd, NECK_CARRY[i]);
          kit.keepOut(P[i], rAt(i) * G[i] * 1.12 + 0.012 + BOUNCE, staticPose ? 0 : 0.6 * live);
        }
      }
      body.set(P, { girth, across });
      rig.update();

      // the flank lights, on the upper flank either side
      let li = 0;
      for (let kk = 0; kk < LIGHTS; kk++) {
        const fr = body.frameAt(0.08 + (0.8 * kk) / (LIGHTS - 1));
        tmp2.crossVectors(fr.t, fr.x);   // the back
        for (const sd of [-1, 1]) {
          dp.copy(fr.p).addScaledVector(fr.x, sd * fr.r * 0.82).addScaledVector(tmp2, fr.r * 0.38);
          mtx.compose(dp, qI, sc.setScalar(fr.r * 0.11));
          lightMesh.setMatrixAt(li++, mtx);
        }
      }
      lightMesh.instanceMatrix.needsUpdate = true;

      // the head on the body's front end: forward, its back up, tilted at the cut
      hz.subVectors(P[0], P[2]).normalize();
      hy.copy(UPS[0]).addScaledVector(hz, -UPS[0].dot(hz)).normalize();
      if (cutX > 0) hy.applyAxisAngle(hz, -0.38 * cutX);
      hx.crossVectors(hy, hz).normalize();
      hq.setFromRotationMatrix(hm.makeBasis(hx, hy, hz));
      head.position.copy(P[0]);
      head.quaternion.copy(hq);
      head.scale.setScalar(G[0]);
      // the jaw parts at the rear and the cut, and a little when woken
      const gape = live * (0.32 * smooth(2.85, 3.0, ct) * (1 - smooth(3.3, 3.6, ct)) + 0.42 * cutX * (1 - smooth(CUT + 0.1, CUT + 0.5, ct))) + (pull ? 0.12 * pull.wake : 0);
      jaw.rotation.x = gape;
      head.updateMatrixWorld(true);
      // probes: snout, head, back of head
      const hp = (row, zz) => { at.set(0, 0, zz).applyQuaternion(hq).multiplyScalar(G[0]).add(P[0]); row[0] = at.x; row[1] = at.y; row[2] = at.z; row[3] = 0.06 * G[0]; };
      hp(headProbe[0], 0.18); hp(headProbe[1], 0.06); hp(headProbe[2], -0.06);

      // the eyes: open in series, the back pairs always on the viewer; the front three search in quick jumps
      root.localToWorld(camW.copy(cam.pos));
      const search = script.get('search', ct) * live;
      if (pull) root.localToWorld(target.set(pull.px, pull.py, 1.4));
      for (let j = 0; j < EYE_PAIRS; j++) {
        for (let sd = 0; sd < 2; sd++) {
          const e = eyes.at(j * 2 + sd);
          e.setLids(Math.max(lidsAt(j, ct) * live, wakeLids(j, pull) * (1 - live)));
          let { yaw, pitch } = e.aim(camW, ct, { micro: live });
          if (pull && pull.wake > 0) {
            const w = e.aim(target, 0, { micro: 0 }), f = 1 - live;
            yaw = lerp(yaw, w.yaw, f); pitch = lerp(pitch, w.pitch, f);
          }
          if (j < 3 && search > 0) {
            const n = Math.floor((ct - 3.0) / 0.13 + j * 0.37 + sd * 0.5), id = j * 2 + sd;
            yaw = lerp(yaw, (hash(n, id) - 0.5) * 1.1, search);
            pitch = lerp(pitch, (hash(n, id + 20) - 0.5) * 0.7, search);
          }
          e.setGaze(yaw, pitch);
        }
      }
    }

    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const live = staticPose ? 0 : Math.min(1 - M.ease.creep(s.settle), 1 - fs);
        if (staticPose && !woke) lastPull = null;
        pull = woke;
        if (!woke && fs > 0 && lastPull && s.fromWake > 0) {
          const R = replayPull; pull = R;
          R.wake = s.fromWake * fs; R.lift = lastPull.lift * fs;
          R.px = lastPull.px; R.py = lastPull.py; R.tb = lastPull.tb;
        }
        const t = staticPose ? 0 : s.t, ct = clock(t);
        nowT = t;
        // the loops out in front are scaled to the screen; changed only while the body is all in the box
        if (staticPose || ct < 0.1 || live <= 0) {
          const k = fitK();
          if (Math.abs(k - path.k) > 0.015) buildPath(k);
        } else stage.view();

        pose(ct, live, staticPose);

        // it brushes the boards and drags on the floor of the room while it slides
        if (!staticPose && live > 0 && ct > 0.1 && ct < 1.8) {
          let bi = -1, bx = 1e9;
          for (let i = 0; i <= N; i += 2) if (P[i].z < 0 && P[i].x < bx) { bx = P[i].x; bi = i; }
          if (bi >= 0 && kit.fold) kit.touch(at.set(kit.fold.x1, P[bi].y, Math.max(kit.fold.z0, Math.min(kit.fold.z1, P[bi].z))), 0.35 * live * smooth(-0.68, -0.76, bx));
          let fi = -1;
          for (let i = N; i >= 0; i -= 3) if (P[i].z < -0.1) { fi = i; break; }
          if (fi >= 0 && kit.interior) kit.interior.touch(at.set(P[fi].x, -H2, P[fi].z), 0.45 * live, 0.18);
        }

        // sound: the script's beats
        const sound = !woke && !staticPose && s.settle < 1 && s.dt > 0 && t > heard.t;
        if (sound && heard.t > -1e8) script.cues(heard.ct, ct, scriptCue);
        if (!woke) {
          if (t < heard.t || (heard.t <= -1e8 && !staticPose)) { heard.minor = -1e9; heard.last = {}; heard.recent.length = 0; }
          heard.t = staticPose || s.settle >= 1 ? -1e9 : t;
          heard.ct = ct;
          probe = PROBE; PROBE.ct = ct; PROBE.live = live; PROBE.k = path.k; PROBE.G = G[0];
        }
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there:
      // the head lifts off its coil, the front eyes open on the pointer and blink in series.
      look(s) {
        const px = Math.max(-W2 - 1, Math.min(W2 + 1, s.pointer.x)), py = Math.max(-H2 - 1, Math.min(H2 + 1, s.pointer.y));
        woke = { wake: s.wake, lift: 0.09 * smooth(0.05, 0.9, s.wake), px, py, tb: s.t };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { lastPull = woke; woke = null; }
      },
    };
  },
};
