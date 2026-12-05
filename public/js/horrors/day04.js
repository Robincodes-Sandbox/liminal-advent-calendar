/* Day 4: the present. The back wall of a faded papered room cracks low down by the skirting, and
 * something pushes from behind: the plaster gives in three frames and a small present wrapped in red
 * paper, a gold ribbon round it both ways and a bow on top, comes out of the hole, inching along the
 * floor. Then it comes the rest of the way at once and stops dead (jo-ha-kyu). It flies up and out of
 * the door at the viewer and is suddenly three times the size; the bow pulls through and the ribbon comes
 * loose and hangs. Then it opens, in jerks and the wrong way: the lid flips back, the walls splay out
 * behind it, the paper folded inside them flips up, the whole thing turns a quarter and every face jumps
 * the other way, and it settles into a crown of far more paper than a box could hold, with nothing inside
 * but eyes: a packed knot of them that swells as it opens, more on the inner faces, all turning on the
 * viewer at once. Fourteen feelers shoot out of the corners in three volleys, each with a three-pronged
 * hook, and slap onto everything round it: the doors either side (into them where they stand open), the
 * folded boards, the walls of its own room and the face of the calendar. They pull it back twice, then
 * tear free and reel in. It folds back up in jerks, shrinks, goes back into its room and hovers there
 * while the ribbon wraps round it again and the bow pulls tight.
 * Static form: the wrapped present hovering in the middle of its room, the hole in the wall behind it.
 * Woken by the pointer: it turns slowly as the pointer moves over it.
 * Motion: docs/MOTION.md. Neighbours: docs/HORROR-CONTRACT.md, "Neighbours". */

import { makeEyes } from './eye.js';

export default {
  name: 'The present',
  presentFor: 6.6,
  // a replay starts on the floor of the room, just before it flies
  replayFrom: 1.58,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, smooth, motion: M } = kit;
    const r = kit.rng(404);
    const root = new THREE.Group();
    const cav = kit.cavity, D = cav.d, W2 = cav.w / 2, H2 = cav.h / 2, FLOOR = -H2;
    const hv = (t, seed, p) => 2 * M.heave(t, seed, p) - 1;   // -1..1

    /* ---- Timing (seconds of s.t) ---- */
    const PUNCH = 0.35;               // the wall gives
    const DASH = 1.25, DASH_T = 0.07; // the rest of the way at once, in four frames
    const STOP = DASH + DASH_T;       // the dead stop starts
    const STOP_T = 0.32;              // and lasts
    const LAUNCH = 1.64;              // it flies out of the door
    const POP = 1.9;                  // and is suddenly three times the size
    const PULL = POP + 0.06;          // the bow's loops pull through
    const SLIP = PULL + 0.12;         // the knot slips, the ribbon comes loose
    const U1 = 2.15, U2 = 2.3, U3 = 2.48, U4 = 2.7, U5 = 2.92;   // it unfolds, wrongly, in five jerks
    const LOCK = 3.05;                // every eye on the viewer
    const VOLLEY = [3.2, 3.38, 3.56]; // the feelers shoot out in three volleys
    const YANK = [3.92, 4.26];        // and pull
    const RIP = [4.55, 4.68, 4.8];    // and tear free
    const FOLD = 5.0;                 // it folds back up: crown, walls, lid
    const SHRINK = 5.4, BACK = 5.5, HOME = 5.85;   // shrinks, and goes back in
    const TIE = 5.9, BOW = 6.25;      // the ribbon wraps round it again and the bow pulls tight
    // one clock for the creature, frozen for the dead stop
    const clock = M.freeze([[STOP, STOP_T, 0]]);

    /* ---- The hole: low on the back wall, at the skirting ---- */
    const HOLE = { x: 0.08, y: FLOOR + 0.16, R: 0.27 };
    const holeR = (t) => HOLE.R * (0.55 * smooth(PUNCH, PUNCH + 3 / 60, t) + 0.45 * smooth(PUNCH + 3 / 60, PUNCH + 0.45, t));
    const crackL = (t) => 0.42 * (0.5 * smooth(0, PUNCH, t) + 0.5 * smooth(PUNCH, PUNCH + 0.6, t));
    // what is open behind the wall, for tools/clip.mjs: the dark inside the hole
    root.userData.through = () => [{ x: HOLE.x, y: HOLE.y, r: HOLE.R * 0.8 }];

    /* ---- The box: a net of hinged panels (the paper). Panel space: x across, y from the hinge (0) to
     * the far edge (A), z from the outer face (0) to the inner face (TH). Children hinge on the parent's
     * inner face and fold towards it as the angle rises. The base lies on the floor, inner face up, its
     * far edge to the back. */
    const A = 0.24, TH = 0.014, HALF = Math.PI / 2;
    const EDGES = { far: [0, A, 0], near: [0, 0, Math.PI], left: [-A / 2, A / 2, Math.PI / 2], right: [A / 2, A / 2, -Math.PI / 2] };
    const nodes = [];
    function add(parent, edge, closed, kind, open) {
      const n = { parent, edge: EDGES[edge], closed, kind, open, depth: parent ? parent.depth + 1 : 0, m: new THREE.Matrix4(), kids: [], a: closed, o: nodes.length };
      if (parent) parent.kids.push(n);
      nodes.push(n);
      return n;
    }
    const F = Math.PI - 0.035;    // folded flat inside, against the face it hangs from
    const base = add(null, null, 0, 'base', 0);
    const front = add(base, 'near', HALF, 'wall', 0.74), back = add(base, 'far', HALF, 'wall', 0.98);
    const left = add(base, 'left', HALF, 'wall', 0.84), right = add(base, 'right', HALF, 'wall', 0.8);
    const WALL = [front, back, left, right];
    const lid = add(back, 'far', HALF, 'lid', -0.62);
    // more inside than out: paper folded flat against the inner faces, which stands up as a crown
    const crown = [
      add(front, 'far', F, 'extra', 0.62), add(back, 'far', F, 'extra', 0.4), add(left, 'far', F, 'extra', 0.55), add(right, 'far', F, 'extra', 0.7),
      add(front, 'left', F, 'extra', 1.05), add(back, 'right', F, 'extra', 0.95),
      add(lid, 'left', F, 'extra', 0.5), add(lid, 'right', F, 'extra', -0.35),
    ];
    crown.push(add(crown[0], 'far', F, 'extra', -0.45), add(crown[3], 'far', F, 'extra', 0.5));
    const order = []; { const q = [base]; while (q.length) { const n = q.shift(); order.push(n); q.push(...n.kids); } }
    // each face's angle over the performance: out in jerks, the wrong way first, then folded shut again.
    // Every face keeps its own few frames of delay so they never all jump on the same frame
    order.forEach((n, i) => {
      n.seed = 41 + i * 13;
      n.br = r.range(0.015, 0.03);   // how far it breathes
      const d = r.range(0, 0.05), c = n.closed;
      let keys;
      if (n === base) keys = [[0, 0]];
      else if (n === lid) keys = [[0, c], [U1 + d, c], [U1 + d + 0.07, -0.62, 'snap'], [FOLD + 0.24 + d, -0.62], [FOLD + 0.31 + d, c, 'snap']];
      else if (n.kind === 'wall') keys = [[0, c], [U2 + d, c], [U2 + d + 0.07, -0.25, 'snap'], [U4 + d, -0.25], [U4 + d + 0.07, 1.1, 'snap'],
        [U5 + d, 1.1], [U5 + d + 0.08, 0.6 * n.open, 'snap'], [FOLD + 0.12 + d, 0.6 * n.open], [FOLD + 0.19 + d, c, 'snap']];
      else if (n.depth === 2) keys = [[0, c], [U3 + d, c], [U3 + d + 0.07, 1.35, 'snap'], [U4 + d, 1.35], [U4 + d + 0.07, -0.35, 'snap'],
        [U5 + d, -0.35], [U5 + d + 0.1, n.open + 0.3, 'snap'], [FOLD + d, n.open + 0.3], [FOLD + d + 0.07, c, 'snap']];
      else keys = [[0, c], [U4 + d, c], [U4 + d + 0.07, 0.7, 'snap'], [U5 + d, 0.7], [U5 + d + 0.1, n.open, 'snap'], [FOLD + d, n.open], [FOLD + d + 0.07, c, 'snap']];
      n.ang = M.track(keys);
      n.wide = n === base ? 0 : keys.reduce((m, k) => Math.max(m, Math.abs(k[1] - c)), 0);
    });

    const slab = (z0, z1) => { const g = new THREE.BoxGeometry(A * 0.98, A * 0.98, z1 - z0); g.translate(0, A / 2, (z0 + z1) / 2); return g; };
    const outer = kit.instanced(slab(0, TH * 0.6), kit.mat(PALETTE.red, { rough: 0.62, print: 'dots', printScale: 7 }), nodes.length);
    const inner = kit.instanced(slab(TH * 0.6, TH), kit.mat(PALETTE.bone, { rough: 0.85, print: 'hatch', printScale: 14 }), nodes.length);
    const pinGeo = new THREE.CylinderGeometry(TH * 0.4, TH * 0.4, A * 0.3, 8); pinGeo.rotateZ(HALF);
    const pins = kit.instanced(pinGeo, kit.mat(PALETTE.amber, { rough: 0.45, metal: 0.3 }), nodes.length - 1);
    for (const x of [outer, inner, pins]) { x.frustumCulled = false; root.add(x); }

    /* ---- The gold ribbon: two flat bands round the box both ways and a bow of two loops on its lid ---- */
    const cordMat = kit.mat(kit.blend(PALETTE.amber, PALETTE.bone, 0.18), { rough: 0.3, metal: 0.35 });
    // a kit tube's faces wind inward; turned round so its outside is the side drawn
    const outward = (m) => { const ix = m.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const k = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = k; } return m; };
    const CR = 0.0025;   // how far the ribbon stands off the paper
    // a flat strip through the points, both faces. Its width lies across `hint` (per point), turning to
    // lie flat on the floor as `flat` (per point, 0..1) rises; each row's normal follows the last one's
    // so the strip never folds through itself
    const ribbon = (material, segs, width) => {
      const rows = segs + 1, nv = rows * 4, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uvs = new Float32Array(nv * 2), idx = [];
      for (let i = 0; i < rows; i++) for (let j = 0; j < 4; j++) { uvs[(i * 4 + j) * 2] = i / segs; uvs[(i * 4 + j) * 2 + 1] = j & 1; }
      for (let i = 0; i < segs; i++) { const a = i * 4, b = a + 4; idx.push(a, b, a + 1, a + 1, b, b + 1, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, material); m.frustumCulled = false;
      const curve = new THREE.CatmullRomCurve3([], false, 'centripetal');
      const P = Array.from({ length: rows }, () => new THREE.Vector3()), T = new THREE.Vector3(), H = new THREE.Vector3(), Nw = new THREE.Vector3(), Nf = new THREE.Vector3(), N = new THREE.Vector3(), Np = new THREE.Vector3(), Wd = new THREE.Vector3();
      m.setPoints = (points, hints, flat) => {
        curve.points = points;
        for (let i = 0; i < rows; i++) curve.getPoint(i / segs, P[i]);
        const n = points.length;
        for (let i = 0; i < rows; i++) {
          T.subVectors(P[Math.min(segs, i + 1)], P[Math.max(0, i - 1)]); if (T.lengthSq() < 1e-12) T.set(1, 0, 0); T.normalize();
          const k = i / segs * (n - 1), k0 = Math.min(n - 2, Math.floor(k)), kf = k - k0;
          H.copy(hints[k0]).lerp(hints[k0 + 1], kf);
          const f = lerp(flat[k0], flat[k0 + 1], kf), width = m.w;
          Nw.crossVectors(T, H); if (Nw.lengthSq() < 1e-8) Nw.copy(Np); Nw.normalize();
          Nf.set(0, 1, 0).addScaledVector(T, -T.y); if (Nf.lengthSq() < 1e-6) Nf.copy(Nw); Nf.normalize();
          if (Nw.dot(Nf) < 0) Nw.negate();
          N.copy(Nw).lerp(Nf, f); if (i > 0 && N.dot(Np) < 0) N.negate();
          Wd.crossVectors(N, T).normalize(); N.crossVectors(T, Wd).normalize(); Np.copy(N);
          for (let j = 0; j < 4; j++) {
            const q = (i * 4 + j) * 3, sw = (j & 1 ? 0.5 : -0.5) * width, sn = j < 2 ? 1 : -1;
            pos[q] = P[i].x + Wd.x * sw; pos[q + 1] = P[i].y + Wd.y * sw; pos[q + 2] = P[i].z + Wd.z * sw;
            nor[q] = N.x * sn; nor[q + 1] = N.y * sn; nor[q + 2] = N.z * sn;
          }
        }
        g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
      };
      m.w = width;
      m.frameAt = (u) => ({ p: P[Math.round(clamp01(u) * segs)], r: m.w / 2 });
      return m;
    };
    const RW = 0.03;
    const bands = [0, 1].map(() => ribbon(cordMat, 48, RW));
    const bow = ribbon(cordMat, 96, RW * 0.85);
    for (const x of [...bands, bow]) root.add(x);
    const NB = 9;
    // wrapped, in the box's own space (origin on the floor under its centre, +y up, +z to the front)
    // the outer faces: the walls stand on the base's inner face, the lid lies on the walls' top edges
    const E = A / 2 + TH + CR, TOP = A + 2 * TH + CR;
    const wrapBand = (k) => Array.from({ length: NB }, (_, i) => {
      // from the floor on one side, up, over the lid, down the other side
      const s = -1 + 2 * i / (NB - 1);
      const a = Math.abs(s) > 0.5 ? Math.sign(s) * E : s * 2 * E, y = Math.abs(s) > 0.5 ? lerp(0.004, TOP, (1 - Math.abs(s)) / 0.5) : TOP;
      return k === 0 ? new THREE.Vector3(a, y, 0.02) : new THREE.Vector3(-0.02, y, a);
    });
    const wrapBands = [wrapBand(0), wrapBand(1)];
    // the bow: a tail, a loop standing up to the left, the knot, a loop to the right, a tail ([x, height, z])
    const BOWKEY = [[-0.1, 0, 0.085], [-0.045, 0, 0.045], [-0.008, 0.008, 0.006], [-0.045, 0.044, -0.012], [-0.098, 0.066, -0.024], [-0.13, 0.032, -0.016], [-0.075, 0.007, -0.004],
      [0, 0.014, 0], [0.075, 0.007, -0.004], [0.13, 0.032, -0.016], [0.098, 0.066, -0.024], [0.045, 0.044, -0.012], [0.008, 0.008, 0.006], [0.045, 0, 0.045], [0.1, 0, 0.08]];
    const NW = BOWKEY.length;
    const isLoop = (i) => (i >= 3 && i <= 6) || (i >= 8 && i <= 11);
    const wrapBow = BOWKEY.map(([x, y, z]) => new THREE.Vector3(x, TOP + y, z + 0.02));
    // which way each ribbon's width lies: the bands across the faces they wrap; the bow's loops turned
    // out to the sides and up, so their broad faces show from the front and above instead of edge-on
    const ACROSS_Z = new THREE.Vector3(0, 0, 1), ACROSS_X = new THREE.Vector3(1, 0, 0);
    const bowAcross = BOWKEY.map(([x], i) => isLoop(i) ? new THREE.Vector3(0.6 * Math.sign(x), 0.5, 1).normalize() : ACROSS_Z);
    // untied, each hangs loose from the back of the base, swaying (offsets from where it hangs, world units)
    const hang = (n, dx, len, ph) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return new THREE.Vector3(dx * u + 0.06 * Math.sin(u * 4 + ph), -len * u, -0.05 * u); });
    const restBands = [hang(NB, -0.35, 0.62, 0.4), hang(NB, 0.3, 0.7, 2.1)];
    const restBow = hang(NW, 0.05, 0.8, 4.0);
    const HANG_AT = [[-0.06, -0.05], [0.07, -0.02], [0, 0.03]];   // where each hangs from, on the base (box space x, z)
    const cords = [[bands[0], wrapBands[0], restBands[0], false], [bands[1], wrapBands[1], restBands[1], false], [bow, wrapBow, restBow, true]]
      .map(([m, wrap, rest, isBow], k) => ({ m, wrap, rest, isBow, across: wrap.map((_, i) => isBow ? bowAcross[i] : k === 1 ? ACROSS_X : ACROSS_Z), pts: wrap.map(() => new THREE.Vector3()), hint: wrap.map(() => new THREE.Vector3()), flat: wrap.map(() => 0) }));

    /* ---- Debris: plaster off the rim of the hole, falling to the floor ---- */
    const NDB = 14, dr = kit.rng(211), debris = [];
    for (let j = 0; j < NDB; j++) {
      const th = dr.range(0.15, Math.PI - 0.15) * (dr() < 0.8 ? 1 : -1), size = dr.range(0.008, 0.022);
      debris.push({
        p0: new THREE.Vector3(HOLE.x + Math.cos(th) * HOLE.R * 0.8, HOLE.y + Math.sin(th) * HOLE.R * 0.8, -D + 0.01),
        v: new THREE.Vector3(Math.cos(th) * dr.range(0.15, 0.45), dr.range(0, 0.3), dr.range(0.15, 0.5)),
        at: PUNCH + dr.range(0, 0.12), size, spin: new THREE.Vector3(dr.range(-9, 9), dr.range(-9, 9), dr.range(-9, 9)),
      });
    }
    const chunks = kit.instanced(new THREE.IcosahedronGeometry(1, 0).scale(1, 0.55, 0.8), kit.mat('#B9AE98', { rough: 0.95 }), NDB);
    chunks.frustumCulled = false; root.add(chunks);
    const G = 3.2;

    /* ---- Eyes: a knot of them on the base and more on the inner faces of the paper ---- */
    const NC = 12;
    const PANEL_EYES = [...WALL, ...crown.slice(0, 4), crown[6], crown[4]];
    const NE = NC + PANEL_EYES.length;
    const EYES = makeEyes(kit, NE, { pupil: 'slit', seed: 4, palette: { skin: kit.blend(PALETTE.redDark, PALETTE.purple, 0.45) } });
    root.add(EYES.group);
    const knot = [];   // the knot's eyes: direction from its centre, radius
    for (let i = 0; i < NC; i++) {
      const y = 1 - (i + 0.5) / NC * 1.35, rr = Math.sqrt(Math.max(0, 1 - y * y)), ph = i * 2.39996;
      knot.push({ dir: new THREE.Vector3(Math.cos(ph) * rr, y, Math.sin(ph) * rr).normalize(), R: r.range(0.026, 0.036), seed: 100 + i * 7, at: 0 });
    }
    // they open in a cascade from the top
    knot.forEach((k, i) => { k.at = U2 + 0.04 + i * 0.03 + r.range(0, 0.03); });
    PANEL_EYES.forEach((n, i) => { n.eye = NC + i; n.eyeR = n.kind === 'wall' ? 0.042 : r.range(0.03, 0.036); n.eyeSeed = 300 + i * 11; });

    /* ---- Feelers: fourteen grappling tubes that shoot out of the corners of the open box, each with a
     * three-pronged hook, and slap onto whatever is round it: the doors either side (into them where they
     * stand open), the folded boards, the walls of its own room and the face of the calendar ---- */
    const NPF = 16;
    const skin = kit.mat(kit.blend(PALETTE.redDark, PALETTE.purple, 0.35), { rough: 0.55, print: 'rows', printScale: 34, under: kit.blend(PALETTE.bone, PALETTE.red, 0.35) });
    const radAt = (u) => lerp(0.03, 0.011, u);
    const FEEL = [
      { door: 11, side: 'left', def: { x: -1.154, y: 0, w: 1, h: 1 }, lane: 0.05 },
      { door: 22, side: 'up', def: { x: 0, y: 1.154, w: 1, h: 1 }, lane: -0.1 },
      { door: 1, side: 'right', def: { x: 1.732, y: 0.578, w: 2.156, h: 2.156 }, lane: -0.2 },
      { door: 16, side: 'down', def: { x: 0, y: -1.154, w: 1, h: 1 }, lane: 0.18 },
      { side: 'boards', at: [-W2 + 0.1, 0.06, -0.14] },
      { side: 'room', at: [0.28 * W2 * 2, 0.22 * H2 * 2, -D + 0.035] },
      { side: 'room', at: [-0.2 * W2 * 2, -0.28 * H2 * 2, -D + 0.035] },
      { side: 'room', at: [0.1, H2 - 0.035, -0.55] },
      { side: 'room', at: [-0.05, -H2 + 0.035, -0.75] },
      { side: 'room', at: [W2 - 0.035, -0.12, -0.8] },
      { side: 'face', at: [1.3, 1.15] }, { side: 'face', at: [-1.25, -1.2] }, { side: 'face', at: [1.35, -0.95] }, { side: 'face', at: [-0.95, 1.35] },
    ];
    const VOL = [[0, 5, 10, 2, 12], [1, 6, 11, 4, 8], [3, 7, 9, 13]];
    const prongGeo = new THREE.ConeGeometry(0.009, 0.06, 6); prongGeo.translate(0, 0.03, 0);
    const prongs = kit.instanced(prongGeo, kit.mat(kit.blend(PALETTE.bone, PALETTE.ink, 0.25), { rough: 0.5 }), FEEL.length * 3);
    prongs.frustumCulled = false; root.add(prongs);
    const feelers = FEEL.map((f, j) => {
      const m = outward(kit.tube(skin, { segments: 48, radial: 9, radius: radAt, crease: 0.25, under: true }));
      root.add(m);
      const v0 = VOL.findIndex((g) => g.includes(j)), k0 = VOL[v0].indexOf(j);
      const at = VOLLEY[v0] + k0 * 0.012, off = RIP[v0] + k0 * 0.015;
      return {
        ...f, j, mesh: m, pts: Array.from({ length: NPF }, () => new THREE.Vector3()), anchor: new THREE.Vector3(), seed: 500 + j * 37,
        shoot: at, off, vol: v0,
        L: M.track([[at, 0], [at + 0.07, 1.06, 'lunge'], [at + 0.16, 1, 'creep'], [off, 1], [off + 0.05, 0.82, 'lunge'], [off + 0.3, 0, 'step6']]),
        shown: false, g: 0,
      };
    });

    /* ---- Scratch ---- */
    const Mb = new THREE.Matrix4(), R4 = new THREE.Matrix4(), T4 = new THREE.Matrix4(), P4 = new THREE.Matrix4();
    const qb = new THREE.Quaternion(), qL = new THREE.Quaternion(), qk = new THREE.Quaternion(), qe = new THREE.Quaternion(), qa = new THREE.Quaternion(), eul = new THREE.Euler(), SC = new THREE.Vector3(1, 1, 1);
    const v = new THREE.Vector3(), w = new THREE.Vector3(), u3 = new THREE.Vector3(), body = new THREE.Vector3(), shift = new THREE.Vector3(), shiftS = new THREE.Vector3();
    const C = new THREE.Vector3(), side = new THREE.Vector3(), cen = new THREE.Vector3();
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), ZM = new THREE.Matrix4().makeScale(0, 0, 0);
    const bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3(), basis = new THREE.Matrix4();
    const VIEW = new THREE.Vector3(0, 0.2, 6);   // the viewer, near enough, in horror units
    const target = new THREE.Vector3();
    const B0 = new THREE.Vector3(), B1 = new THREE.Vector3(), B2 = new THREE.Vector3(), B3 = new THREE.Vector3();

    function hinge(out, parentM, edge, angle) {
      out.copy(parentM);
      out.multiply(T4.makeTranslation(edge[0], edge[1], TH));
      out.multiply(R4.makeRotationZ(edge[2]));
      out.multiply(R4.makeRotationX(angle));
      out.multiply(T4.makeTranslation(0, 0, -TH));
      return out;
    }
    const BASE = new THREE.Matrix4().makeRotationX(-HALF).multiply(new THREE.Matrix4().makeTranslation(0, -A / 2, 0));
    function poseNet() {
      Mb.compose(w.copy(body).add(shift), qb, SC);
      base.m.copy(Mb).multiply(BASE);
      for (const n of order) if (n !== base) hinge(n.m, n.parent.m, n.edge, n.a);
    }
    const SAMPLES = [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1], [0, 0.5], [0, 1]];
    const lo = new THREE.Vector3(), hi = new THREE.Vector3();
    /** Moves the whole paper, rigidly, off the walls, the floor, the lip and the face. */
    function solve() {
      shift.set(0, 0, 0);
      const RS = (TH / 2 + 0.008) * SC.x;
      for (let it = 0; it < 4; it++) {
        poseNet();
        lo.set(0, 0, 0); hi.set(0, 0, 0);
        for (const n of nodes) for (const [sx, sy] of SAMPLES) {
          v.set(sx * A, sy * A, TH / 2).applyMatrix4(n.m); w.copy(v);
          kit.keepOut(v, RS, 0);
          v.x = Math.max(-1.47, Math.min(1.47, v.x)); v.y = Math.max(-1.47, Math.min(1.47, v.y)); v.z = Math.min(2.45, v.z);
          v.sub(w); lo.min(v); hi.max(v);
        }
        v.copy(lo).add(hi);
        if (v.lengthSq() < 1e-10) break;
        shift.add(v);
      }
      poseNet();
    }

    /** an eye socket's orientation with +z along dir and +y as near up as it can be */
    function socket(dir, out, up = Y) {
      bz.copy(dir).normalize();
      bx.copy(Math.abs(bz.dot(up)) > 0.95 ? Z : up).cross(bz).normalize();
      by.copy(bz).cross(bx);
      basis.makeBasis(bx, by, bz);
      return out.setFromRotationMatrix(basis);
    }
    const qi = new THREE.Quaternion(), gz = new THREE.Vector3();
    /** yaw and pitch for an eye at p, turned q, to look at tgt, within its socket's reach, plus extra */
    function gazeAt(h, p, q, tgt, extraYaw = 0, extraPitch = 0, k = 1) {
      gz.copy(tgt).sub(p).applyQuaternion(qi.copy(q).invert());
      const yaw = Math.max(-0.75, Math.min(0.75, Math.atan2(gz.x, gz.z))) * k + extraYaw;
      const pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(gz.y, Math.hypot(gz.x, gz.z)))) * k + extraPitch;
      h.setGaze(yaw, pitch);
    }
    const near = new Map();
    function neighbour(day, def) {
      for (const n of kit.neighbours()) if (n.day === day) return n;
      if (!near.has(day)) near.set(day, { day, ...def, d: 1.29, open: false, fold: null });
      return near.get(day);
    }
    /** where feeler f takes hold, and the point it bends through on the way (cubic: B0 root, B1 corner, B2, B3) */
    function aimFeeler(f) {
      const a = f.anchor;
      let inside = false;
      if (f.side === 'room' || f.side === 'boards') { a.fromArray(f.at); inside = true; }
      else if (f.side === 'face') a.set(f.at[0], f.at[1], radAt(1) + 0.006);
      else {
        const n = neighbour(f.door, f.def), L = f.lane, deep = n.open ? -0.35 : radAt(1) + 0.006;
        if (f.side === 'left') a.set(n.x + n.w / 2 - 0.26, n.y + L, deep);
        else if (f.side === 'right') a.set(n.x - n.w / 2 + 0.3, n.y + L, deep);
        else if (f.side === 'up') a.set(n.x + L, n.y - n.h / 2 + 0.26, deep);
        else a.set(n.x + L, n.y + n.h / 2 - 0.26, deep);
        inside = n.open;
      }
      return inside;
    }

    /* ---- Waking and replay ---- */
    let woke = null, lastLook = null;
    const aim = kit.follow({ hold: 0.45, cut: 0.8, rate: 1.0 });

    /* ---- Sound: a cue the frame a pose changes; never in a static, woken or replayed-static pose ---- */
    let prevT = -1, now = 0, lastName = '', lastAt = -1, lastTick = -1;
    function say(name, o) {
      if (name === lastName && now === lastAt) return;
      if (name === 'tick') { if (now - lastTick < 0.4 && now >= lastTick) return; lastTick = now; }
      lastName = name; lastAt = now;
      kit.cue(name, o);
    }

    let probe = {};
    root.userData.probe = () => probe;

    const panelProbe = (n) => () => {
      const a = v.set(0, A * 0.5, TH / 2).applyMatrix4(n.m), b = w.set(0, A, TH / 2).applyMatrix4(n.m);
      return [[a.x, a.y, a.z, 0.03 * SC.x], [b.x, b.y, b.z, 0.012 * SC.x]];
    };
    const cordProbe = (c) => () => [0, 0.5, 1].map((u) => { const f = c.m.frameAt(u).p; return [f.x, f.y, f.z, c.m.w / 2]; });
    const fProbe = (f) => () => {
      const out = [];
      for (let k = 1; k < NPF; k += 2) out.push([f.pts[k].x, f.pts[k].y, f.pts[k].z, f.shown ? radAt(k / (NPF - 1)) * f.g : 0]);
      out.push([f.pts[NPF - 1].x, f.pts[NPF - 1].y, f.pts[NPF - 1].z, f.shown ? radAt(1) * f.g : 0]);
      return out;
    };
    root.userData.parts = [
      { name: 'base', group: 'present', objects: [outer], probe: panelProbe(base) },
      { name: 'lid', group: 'present', objects: [outer], probe: panelProbe(lid) },
      ...WALL.map((n, i) => ({ name: ['front', 'back', 'left', 'right'][i] + ' wall', group: 'present', objects: [outer], probe: panelProbe(n) })),
      ...cords.map((c, i) => ({ name: ['band 1', 'band 2', 'bow'][i], group: 'cord', objects: [c.m], probe: cordProbe(c) })),
      ...knot.flatMap((k, i) => EYES.at(i).parts(root, `knot eye ${i + 1}`).map((pt) => ({ ...pt, group: 'present' }))),
      ...PANEL_EYES.flatMap((n, i) => EYES.at(n.eye).parts(root, `paper eye ${i + 1}`).map((pt) => ({ ...pt, group: 'present' }))),
      ...feelers.map((f) => ({ name: `feeler ${f.j + 1} (${f.side})`, group: `feeler ${f.j + 1}`, objects: [f.mesh, prongs], probe: fProbe(f) })),
    ];

    /* ---- The body's path (cavity space). On the floor: out of the hole, inching, then the rest at once.
     * Then the box's centre: up and out of the door, three times the size, held out in front; back in to
     * hover in the middle of the room ---- */
    const Z0 = -D - A / 2 - 0.1, Z1 = -D + 0.05, ZS = -0.6, XS = 0.1, YS = FLOOR + 0.009, RYS = -0.14;
    const pz = M.track([[0, Z0], [PUNCH, Z0 + 0.05], [DASH, Z1], [DASH + DASH_T, ZS, 'snap']]);
    const px = M.track([[0, HOLE.x], [DASH, HOLE.x + 0.02], [DASH + DASH_T, XS, 'snap']]);
    const ry = M.track([[0, 0.05], [PUNCH, 0.05], [DASH, 0.22], [DASH + DASH_T, RYS, 'snap']]);
    const HOV = { x: 0.04, y: -0.1, z: -0.62, s: 1.25 };
    const OUT = { x: 0, y: 0.04, z: 1.12 };
    const cx = M.track([[LAUNCH, XS], [LAUNCH + 0.26, 0.03, 'lunge'], [POP + 0.2, OUT.x, 'smooth'], [SHRINK + 0.1, OUT.x], [BACK, 0.02], [HOME, HOV.x, 'lunge']]);
    const cy = M.track([[LAUNCH, YS + A / 2], [LAUNCH + 0.26, -0.04, 'lunge'], [POP + 0.2, OUT.y, 'smooth'], [SHRINK + 0.1, OUT.y], [BACK, 0.0], [HOME, HOV.y, 'lunge']]);
    const cz = M.track([[LAUNCH, ZS], [LAUNCH + 0.26, 0.5, 'lunge'], [POP + 0.2, OUT.z, 'smooth'], [SHRINK, OUT.z], [SHRINK + 0.1, 0.9, 'snap'], [BACK, 0.9], [HOME, HOV.z, 'lunge']]);
    const sc = M.track([[LAUNCH, 1], [LAUNCH + 0.26, 1.2, 'lunge'], [POP, 1.2], [POP + 0.1, 3.15, 'snap'], [POP + 0.25, 3, 'creep'], [SHRINK, 3], [SHRINK + 0.1, 1.4, 'snap'], [HOME, HOV.s, 'creep']]);
    // turning: from lying on the floor to lid-to-the-viewer, a quarter turn at the fourth jerk, then upright to hover
    const turn = M.track([[LAUNCH, 0], [LAUNCH + 0.12, 0.35, 'snap'], [LAUNCH + 0.26, 1, 'lunge']]);
    const roll = M.track([[U4 + 0.02, 0], [U4 + 0.09, HALF, 'snap'], [SHRINK + 0.1, HALF]]);
    const home = M.track([[SHRINK + 0.1, 0], [HOME, 1, 'smooth']]);
    const qFloor = new THREE.Quaternion(), qFly = new THREE.Quaternion().setFromEuler(new THREE.Euler(HALF - 0.14, 0.16, 0.1)), qRoll = new THREE.Quaternion();
    const qHov = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, -0.42, 0.06));
    // pulled by its feelers: two yanks towards the calendar, and a shudder while they hold
    const tug = M.track([[YANK[0], 0], [YANK[0] + 0.06, 1, 'snap'], [YANK[0] + 0.3, 0.3, 'creep'], [YANK[1], 0.3], [YANK[1] + 0.06, 1.2, 'snap'], [YANK[1] + 0.35, 0.2, 'creep'], [RIP[0], 0.2], [RIP[0] + 0.1, 0, 'lunge']]);

    /** the static box: whole, wrapped, hovering */
    function staticBody(wk) {
      qb.copy(qHov);
      if (wk) qb.premultiply(qa.setFromEuler(eul.set(wk.tilt, wk.spin, 0)));
      SC.setScalar(HOV.s);
      cen.set(HOV.x, HOV.y, HOV.z);
    }

    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const t = staticPose ? 0 : s.t;
        const settle = staticPose ? 1 : s.settle || 0;
        const fs = staticPose ? 0 : s.fromStatic || 0;   // a replay: 1 at the click, falling to 0
        const ct = staticPose ? 99 : clock(t);
        const cue = !staticPose && !woke && settle < 1 && fs < 0.5 ? say : null;
        const live = !staticPose && settle < 1;
        now = t;
        if (t < prevT) prevT = -1;
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const crossed = (at) => pct >= 0 && pct < at && ct >= at;
        // how far each value sits towards the static form: the settle in held steps, or the replay's blend
        const toStatic = staticPose ? 1 : Math.max(M.steps(settle, 10), fs);
        const wk = woke || (fs > 0 && lastLook ? { wake: (s.fromWake ?? lastLook.wake) * fs, spin: lastLook.spin * fs, tilt: lastLook.tilt * fs } : null);

        // the wall
        kit.interior?.damage?.set(0, HOLE.x, HOLE.y, holeR(staticPose ? 99 : t), crackL(staticPose ? 99 : t));
        if (cue && crossed(PUNCH)) cue('crumble', { p: v.set(HOLE.x, HOLE.y, -D), strength: 0.75, bulk: 0.8 });

        // the body, live
        const breath = ct > STOP ? hv(ct, 7, 2.2) : 0;
        if (ct < LAUNCH) {
          const rock = ct < DASH ? 0.035 * Math.sin(ct * 9) * smooth(0.1, 0.4, ct) : 0;
          const sway = ct > STOP ? 1 : smooth(0, 0.3, ct);
          body.set(px(ct) + sway * 0.02 * hv(ct, 21, 1.9), YS, pz(ct) + sway * 0.016 * hv(ct, 23, 2.7));
          qb.setFromEuler(eul.set(rock, ry(ct) + 0.09 * breath, 0));
          SC.setScalar(1);
          cen.copy(body).add(v.set(0, A / 2, 0).applyQuaternion(qb));
        } else {
          qFloor.setFromEuler(eul.set(0, RYS, 0));
          qb.slerpQuaternions(qFloor, qFly, turn(ct));
          qb.premultiply(qRoll.setFromAxisAngle(Z, roll(ct)));
          qb.slerp(qHov, home(ct));
          SC.setScalar(sc(ct));
          const out = ct > POP && ct < SHRINK + 0.1 ? 1 : 0;
          cen.set(cx(ct) + out * 0.03 * hv(ct, 21, 1.7), cy(ct) + out * 0.04 * hv(ct, 25, 2.3) + (1 - out) * home(ct) * 0.012 * Math.sin(ct * 3.1), cz(ct) - 0.09 * tug(ct));
          if (ct > YANK[0] && ct < RIP[0] + 0.1) cen.x += 0.012 * tug(ct) * Math.sin(ct * 23);
        }
        // and blended to the static box
        if (toStatic > 0) {
          const q0 = qL.copy(qb), s0 = SC.x, c0 = v.copy(cen);
          staticBody(wk);
          qb.slerpQuaternions(q0, qb, toStatic);
          SC.setScalar(lerp(s0, SC.x, toStatic));
          cen.lerpVectors(c0, w.copy(cen), toStatic);
        }
        body.copy(cen).sub(v.set(0, SC.x * A / 2, 0).applyQuaternion(qb));
        if (cue && crossed(DASH)) cue('scrape', { p: body, strength: 0.6, bulk: 0.7 });
        if (cue && crossed(DASH + 0.03)) cue('thud', { p: body, strength: 0.85, bulk: 0.9 });
        if (cue && crossed(LAUNCH + 0.02)) cue('scrape', { p: cen, strength: 0.5, bulk: 0.5 });
        if (cue && crossed(POP + 0.02)) cue('snap', { p: cen, strength: 0.8, bulk: 0.9 });
        if (cue && crossed(SHRINK + 0.02)) cue('snap', { p: cen, strength: 0.6, bulk: 0.6 });
        if (cue && crossed(HOME - 0.25)) cue('creak', { p: cen, strength: 0.3, bulk: 0.4 });
        for (const y of YANK) if (cue && crossed(y + 0.02)) cue('creak', { p: cen, strength: 0.55, bulk: 0.7 });
        if (live && kit.interior?.touch && ct > PUNCH && ct < DASH + DASH_T) kit.interior.touch(v.set(body.x, FLOOR, body.z + A / 2), 0.35, 0.12);

        // the paper
        for (const n of order) {
          if (n === base) continue;
          const a = n.ang(ct), op = n.wide ? Math.abs(a - n.closed) / n.wide : 0;
          n.op = lerp(op, 0, toStatic);
          n.a = lerp(a + n.br * 2 * hv(ct, n.seed, 1.6) * op, n.closed, toStatic);
        }
        if (cue && crossed(U1 + 0.02)) cue('snap', { p: cen, strength: 0.5, bulk: 0.35 });
        if (cue && crossed(U2 + 0.02)) cue('thud', { p: cen, strength: 0.55, bulk: 0.6 });
        if (cue && crossed(U3 + 0.02)) cue('snap', { p: cen, strength: 0.45, bulk: 0.3 });
        if (cue && crossed(U4 + 0.02)) cue('snap', { p: cen, strength: 0.6, bulk: 0.5 });
        if (cue && crossed(U5 + 0.02)) cue('thud', { p: cen, strength: 0.5, bulk: 0.5 });
        if (cue && crossed(FOLD + 0.02)) cue('snap', { p: cen, strength: 0.45, bulk: 0.3 });
        if (cue && crossed(FOLD + 0.14)) cue('thud', { p: cen, strength: 0.5, bulk: 0.5 });
        if (cue && crossed(FOLD + 0.26)) cue('snap', { p: cen, strength: 0.5, bulk: 0.3 });
        solve();
        // the push off the floor and the walls is felt as weight, eased in over a few frames, not as a jolt
        if (toStatic < 1 && s.dt && ct > DASH + 0.2) { shiftS.lerp(shift, 1 - Math.exp(-s.dt * 14)); shiftS.y = Math.max(shiftS.y, shift.y - 0.004); shift.copy(shiftS); poseNet(); }
        else shiftS.copy(shift);
        for (const n of nodes) { outer.setMatrixAt(n.o, n.m); inner.setMatrixAt(n.o, n.m); }
        let pi = 0;
        for (const n of order) {
          if (n === base) continue;
          P4.copy(n.parent.m).multiply(T4.makeTranslation(n.edge[0], n.edge[1], TH)).multiply(R4.makeRotationZ(n.edge[2]));
          pins.setMatrixAt(pi++, P4);
        }

        // the gold ribbon: the bow pulls through and the ribbon comes loose and hangs; at the end it wraps
        // round again and the bow pulls out tight
        const pull = lerp((0.55 * M.snap(ct, PULL, 0.06, 2) + 0.45 * M.snap(ct, SLIP, 0.05, 2)) * (1 - M.snap(ct, BOW, 0.07, 3)), 0, toStatic);
        const loose = lerp(M.ease.creep(clamp01((ct - SLIP) / 0.25)) * (1 - M.steps((ct - TIE) / 0.3, 6)), 0, toStatic);
        for (const [k, c] of cords.entries()) {
          const n = c.wrap.length;
          c.m.w = RW * (c.isBow ? 0.85 : 1) * SC.x;
          const hang0 = w.set(HANG_AT[k][0], -0.004, HANG_AT[k][1]).applyMatrix4(Mb);
          for (let i = 0; i < n; i++) {
            v.copy(c.wrap[i]);
            if (c.isBow) {
              if (isLoop(i)) { v.x *= 1 - 0.8 * pull; v.y = lerp(v.y, TOP + 0.004, pull); }
              else if (i === 0 || i === n - 1) v.x *= 1 + 0.9 * pull;
            }
            v.applyMatrix4(Mb);
            const f = M.ease.smooth(clamp01(loose * 1.25 - (1 - i / (n - 1)) * 0.25));
            const sw = 0.05 * Math.sin(ct * 2.3 + i * 0.5 + k) * (i / (n - 1));
            u3.copy(c.rest[i]).add(hang0); u3.x += sw;
            c.pts[i].copy(v).lerp(u3, f);
            // lifted off the paper on its way, not dragged through it
            c.pts[i].addScaledVector(side.copy(v).sub(cen).normalize(), 0.08 * SC.x * Math.sin(Math.PI * f));
            kit.keepOut(c.pts[i], CR + c.m.w * 0.3, 0);
            c.hint[i].copy(c.across[i]).transformDirection(Mb).lerp(Z, f).normalize(); c.flat[i] = 0;
          }
          c.m.setPoints(c.pts, c.hint, c.flat);
        }
        if (cue && crossed(PULL)) cue('snap', { p: cen, strength: 0.4, bulk: 0.1 });
        if (cue && crossed(TIE + 0.02)) cue('creak', { p: cen, strength: 0.25, bulk: 0.1 });
        if (cue && crossed(BOW + 0.02)) cue('snap', { p: cen, strength: 0.55, bulk: 0.15 });

        // the plaster
        for (let j = 0; j < NDB; j++) {
          const c = debris[j], tt = ct - c.at;
          if (tt < 0) { chunks.setMatrixAt(j, ZM); continue; }
          const y0 = c.p0.y - (FLOOR + c.size * 0.55), tl = (c.v.y + Math.sqrt(c.v.y * c.v.y + 2 * G * y0)) / G, k = Math.min(tt, tl);
          v.set(c.p0.x + c.v.x * k, c.p0.y + c.v.y * k - 0.5 * G * k * k, c.p0.z + c.v.z * k);
          v.x = Math.max(-W2 + c.size, Math.min(W2 - c.size, v.x));
          eul.set(c.spin.x * k, c.spin.y * k, c.spin.z * k); qe.setFromEuler(eul);
          chunks.setMatrixAt(j, P4.compose(v, qe, u3.setScalar(c.size)));
          if (cue && j % 4 === 0 && crossed(c.at + tl)) cue('tick', { p: v, strength: 0.15, bulk: 0.05 });
        }

        // the knot of eyes: small and shut in the box, swelling as it opens, shrinking shut as it folds
        const openK = clamp01((ct - U2) / 0.4) * (1 - clamp01((ct - FOLD) / 0.3));
        const grow = lerp(lerp(0.72, 1, M.ease.creep(openK)), 0.72, toStatic) + 0.04 * breath * (1 - toStatic);
        C.set(0, lerp(lerp(0.075, 0.11, openK), 0.075, toStatic), 0).applyMatrix4(Mb);
        const rc = 0.072 * grow * SC.x;
        const lockK = smooth(LOCK - 0.05, LOCK + 0.2, ct) * (1 - smooth(RIP[2], RIP[2] + 0.3, ct)) * (1 - toStatic);
        const free = 1 - lockK;
        const drift = (seed) => 0.6 * Math.sin(ct * 1.9 + seed * 2.3) + 0.4 * Math.sin(ct * 3.3 + seed * 5.1);
        eul.set(0.3 * hv(ct, 31, 3.1) * (1 - toStatic), 0.4 * hv(ct, 35, 2.7) * (1 - toStatic), 0.22 * hv(ct, 33, 2.3) * (1 - toStatic)); qk.setFromEuler(eul).premultiply(qb);
        for (let i = 0; i < NC; i++) {
          const k = knot[i], h = EYES.at(i);
          v.copy(k.dir).applyQuaternion(qk);
          const p = w.copy(C).addScaledVector(v, rc);
          socket(v, qe);
          h.place(p, qe, k.R * grow * SC.x);
          const opn = M.ease.creep(clamp01((ct - k.at) / 0.22)) * (1 - M.steps((ct - FOLD + 0.1) / 0.2, 3));
          h.setLids(Math.min(1, lerp(opn * 0.95, 0, toStatic)));
          h.setPupil(lerp(0.3, 0.85, lockK) * (1 - toStatic) + 0.5 * toStatic);
          gazeAt(h, p, qe, VIEW, free * 0.7 * drift(k.seed), free * 0.45 * drift(k.seed + 3), 1 - free * 0.6);
        }
        if (cue && crossed(LOCK)) cue('wet', { p: C, strength: 0.6, bulk: 0.3 });
        // the eyes on the paper: open once their face has turned out
        for (const n of PANEL_EYES) {
          const h = EYES.at(n.eye), show = M.steps(clamp01((n.op - 0.25) / 0.5), 3);
          if (show <= 0) { h.hide(); continue; }
          const p = v.set(0, A * 0.5, TH + n.eyeR * 0.15).applyMatrix4(n.m);
          qe.setFromRotationMatrix(R4.extractRotation(n.m));
          h.place(p, qe, n.eyeR * show * SC.x);
          h.setLids(Math.min(1, show * 0.9));
          gazeAt(h, p, qe, VIEW, free * 0.6 * drift(n.eyeSeed), free * 0.4 * drift(n.eyeSeed + 5), 1 - free * 0.6);
        }

        // the feelers
        const openList = kit.neighbours().filter((n) => n.open);
        let pk = 0;
        for (const f of feelers) {
          const Lr = staticPose ? 0 : f.L(ct) * (1 - toStatic);
          f.g = clamp01(Lr / 0.15);
          f.shown = Lr > 0.01;
          f.mesh.visible = f.shown;
          if (!f.shown) { for (let i = 0; i < 3; i++) prongs.setMatrixAt(pk++, ZM); for (const q of f.pts) q.copy(C); continue; }
          const inside = aimFeeler(f);
          // out of the knot, through the corner of the box nearest where it is going, then to its hold
          B3.copy(f.anchor);
          v.copy(B3).sub(C); w.copy(v).applyQuaternion(qi.copy(qb).invert());
          B1.set(Math.sign(w.x || 1) * A * 0.62, A * 0.18, Math.sign(w.z || 1) * A * 0.62).applyMatrix4(Mb);
          B0.copy(C).addScaledVector(u3.copy(B1).sub(C).normalize(), rc * 0.5);
          if (inside) B2.set(B3.x * 0.4 + B1.x * 0.2, B3.y * 0.4 + B1.y * 0.2, 0.4);
          else B2.copy(B1).lerp(B3, 0.5).add(v.set(0, 0, 0.35));
          const whip = 0.16 * (1 - smooth(f.shoot, f.shoot + 0.4, ct)) * Math.cos((ct - f.shoot) * 32) + 0.1 * (1 - smooth(f.off, f.off + 0.3, ct)) * (ct > f.off ? Math.sin((ct - f.off) * 26) : 0);
          const held = ct > f.shoot + 0.07 && ct < f.off;
          const quiver = held ? 0.006 * Math.sin(ct * 19 + f.j) * (0.4 + tug(ct)) : 0;
          const press = live && f.side === 'boards' && held ? 0.9 : 0;
          for (let k = 0; k < NPF; k++) {
            const u = k / (NPF - 1), sB = Lr * u, a1 = 1 - sB;
            const p = f.pts[k].set(0, 0, 0).addScaledVector(B0, a1 * a1 * a1).addScaledVector(B1, 3 * a1 * a1 * sB).addScaledVector(B2, 3 * a1 * sB * sB).addScaledVector(B3, sB * sB * sB);
            v.copy(B3).sub(B0); side.crossVectors(v, Z).normalize(); if (side.lengthSq() < 0.5) side.copy(X);
            p.addScaledVector(side, (whip + quiver) * Math.sin(Math.PI * u) * Lr);
            p.x = Math.max(-1.47, Math.min(1.47, p.x)); p.y = Math.max(-1.47, Math.min(1.47, p.y)); p.z = Math.min(2.45, p.z);
            kit.keepOut(p, radAt(u) + 0.004, k >= NPF - 2 ? press : 0, openList);
          }
          f.mesh.setPoints(f.pts);
          f.mesh.setRadius((x) => radAt(x) * Math.max(0.05, f.g));
          // the hook: three prongs, shut in flight, spread flat on whatever it has hit
          const fr = f.mesh.frameAt(1), spread = held ? lerp(0.35, 1.25, clamp01((ct - f.shoot - 0.07) / 0.05)) : 0.35;
          for (let i = 0; i < 3; i++) {
            const th = i * 2.094 + f.j;
            v.copy(fr.t).multiplyScalar(Math.cos(spread)).addScaledVector(fr.n, Math.sin(spread) * Math.cos(th)).addScaledVector(fr.b, Math.sin(spread) * Math.sin(th)).normalize();
            qe.setFromUnitVectors(Y, v);
            prongs.setMatrixAt(pk++, P4.compose(fr.p, qe, u3.setScalar(f.g)));
          }
          if (live && held && f.side === 'room' && kit.interior?.touch) kit.interior.touch(f.pts[NPF - 1], 0.5, radAt(1));
        }
        for (let vi = 0; vi < 3; vi++) {
          if (cue && crossed(VOLLEY[vi] + 0.03)) cue('snap', { p: C, strength: 0.7, bulk: 0.25 });
          if (cue && crossed(RIP[vi] + 0.02)) cue('wet', { p: C, strength: 0.55, bulk: 0.25 });
        }

        for (const x of [outer, inner, pins, chunks, prongs]) x.instanceMatrix.needsUpdate = true;
        if (!staticPose && !woke) prevT = t;
        if (!woke) probe = { ct: +ct.toFixed(3), cen: cen.toArray().map((x) => +x.toFixed(3)), sc: +SC.x.toFixed(2), shift: shift.toArray().map((x) => +x.toFixed(3)), toStatic: +toStatic.toFixed(2), open: openList.map((n) => n.day) };
      },

      look(s) {
        // it turns, slowly, as the pointer moves over it
        w.copy(s.pointer).sub(cen).normalize();
        const a = aim.update(Math.max(-0.7, Math.min(0.7, Math.atan2(w.x, w.z))), Math.max(-0.5, Math.min(0.5, Math.asin(Math.max(-1, Math.min(1, w.y))))), s);
        woke = { wake: s.wake, spin: 1.6 * a.yaw + 0.7 * s.wake * Math.sin(0.45 * s.t), tilt: -0.3 * a.pitch };
        lastLook = { ...woke };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
