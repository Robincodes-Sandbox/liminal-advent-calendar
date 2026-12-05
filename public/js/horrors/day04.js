/* Day 4: the present. The back wall of a faded papered room cracks low down by the skirting, and
 * something pushes from behind: the plaster gives in three frames and a small present wrapped in red
 * paper, a gold ribbon round it both ways and a bow on top, comes out of the hole, inching along the floor on a cord of flesh that
 * runs back into the dark. Then it comes the rest of the way at once and stops dead (jo-ha-kyu). The
 * bow's loops pull through in two cuts, the knot slips and the ribbon slides off to the floor. The lid
 * flips back, the walls drop open in cuts, and the paper keeps unfolding into a hard crown of planes,
 * far more paper than the box could hold. Inside there is nothing but eyes: a packed knot of them that
 * swells as the walls fall, more on the inner faces, opening in a cascade and glancing about until they
 * all turn on the viewer at once. Tendrils come out from between them, each with an eye at its tip, and
 * snake out over the lip and across the face of the calendar towards the doors round it. Where a
 * neighbouring door stands open, the tendril goes in; where it is shut, its tip feels along the boards
 * and taps. One climbs the wall inside; the cord to the hole stays. As it settles, the tendrils draw back
 * along their paths in held steps and curl up short, and the eyes half close.
 * Static form: the unfolded present on the floor of the room in its crown of paper, the knot of eyes
 * half-lidded inside it, short curled tendrils, the cord of flesh running back into the hole, the gold
 * cord lying loose on the floor and the broken wall.
 * Woken by the pointer: the knot of eyes turns after it and opens wider; the tendrils lift.
 * Motion: docs/MOTION.md. Neighbours: docs/HORROR-CONTRACT.md, "Neighbours". */

import { makeEyes } from './eye.js';

export default {
  name: 'The present',
  presentFor: 4.4,
  // a replay starts with the paper falling open and the gold ribbon on the floor
  replayFrom: 2.55,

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
    const PULL = STOP + STOP_T;       // the bow's loops pull through
    const SLIP = PULL + 0.16;         // the knot slips, the cord slides off
    const LID = SLIP + 0.3;           // the lid flips back
    const WALLS = LID + 0.12;         // the walls drop open
    const LOCK = 2.95;                // every eye on the viewer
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
    order.forEach((n, i) => {
      n.seed = 41 + i * 13;
      // the crown creeps open on held frames, the deeper faces later
      n.t0 = n.kind === 'extra' ? WALLS + 0.1 + (n.depth - 2) * 0.12 + r.range(0, 0.1) : 0;
      n.dur = r.range(0.32, 0.45);
      n.stat = n.kind === 'extra' ? n.open * 0.85 : n.open;   // the static crown, a little drawn in
      n.br = r.range(0.015, 0.03);   // how far it breathes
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
          const f = lerp(flat[k0], flat[k0 + 1], kf);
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
      m.frameAt = (u) => ({ p: P[Math.round(clamp01(u) * segs)], r: width / 2 });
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
    // where it lies once it has slid off: loose curves on the floor, clear of the crown (cavity space)
    const restCurve = (n, x0, z0, x1, z1, wig, ph) => Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1);
      return new THREE.Vector3(lerp(x0, x1, u) + wig * 0.5 * Math.sin(u * 5.1 + ph), FLOOR + CR + 0.001, lerp(z0, z1, u) + wig * Math.cos(u * 4.3 + ph));
    });
    const restBands = [restCurve(NB, -0.33, -0.3, -0.15, -0.12, 0.05, 0.4), restCurve(NB, 0.42, -0.98, 0.43, -0.36, 0.05, 2.1)];
    const restBow = restCurve(NW, -0.1, -0.1, 0.3, -0.14, 0.05, 4.0);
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

    /* ---- Eyes: a knot of them on the base, more on the inner faces, one at each tendril's tip ---- */
    const NC = 16, NT = 6;
    const PANEL_EYES = [...WALL, ...crown.slice(0, 4), crown[6], crown[4]];
    const NE = NC + PANEL_EYES.length + NT;
    const EYES = makeEyes(kit, NE, { pupil: 'slit', seed: 4, palette: { skin: kit.blend(PALETTE.redDark, PALETTE.purple, 0.45) } });
    root.add(EYES.group);
    const knot = [];   // the knot's eyes: direction from its centre, radius
    for (let i = 0; i < NC; i++) {
      const y = 1 - (i + 0.5) / NC * 1.35, rr = Math.sqrt(Math.max(0, 1 - y * y)), ph = i * 2.39996;
      knot.push({ dir: new THREE.Vector3(Math.cos(ph) * rr, y, Math.sin(ph) * rr).normalize(), R: r.range(0.026, 0.036), seed: 100 + i * 7, at: 0 });
    }
    // they open in a cascade from the top
    knot.forEach((k, i) => { k.at = WALLS + 0.04 + i * 0.022 + r.range(0, 0.03); });
    PANEL_EYES.forEach((n, i) => { n.eye = NC + i; n.eyeR = n.kind === 'wall' ? 0.042 : r.range(0.03, 0.036); n.eyeSeed = 300 + i * 11; });

    /* ---- Tendrils: six tubes from the knot, each with an eye at its tip ---- */
    const NP = 14;   // control points
    const skin = kit.mat(kit.blend(PALETTE.redDark, PALETTE.purple, 0.35), { rough: 0.55, print: 'rows', printScale: 34, under: kit.blend(PALETTE.bone, PALETTE.red, 0.35) });
    const radAt = (u) => lerp(0.022, 0.0075, u);
    // where each goes. door: the neighbour it heads for (its rectangle when the calendar gives none, as in
    // the motion lab, where every door counts as shut); lane: across its path; L: reach along the path
    // over time (0 to 1), curl: the hook at its tip
    const PLAN = [
      { door: 11, side: 'left', def: { x: -1.154, y: 0, w: 1, h: 1 }, lane: 0.02, exit: [-0.3, -0.13, -0.1], lip: [-0.4, -0.04, 0.08], from: 2.42,
        root: [-0.7, 0.5, 0.3], L: [[0, 0], [0.5, 0.42], [0.62, 0.48], [1.0, 0.78], [1.12, 0.72, 'snap'], [1.5, 1]], curl: [[0, 0.7], [0.5, 0.2], [0.9, 0.55], [1.3, 0.1], [1.7, 0.6]] },
      { door: 22, side: 'up', def: { x: 0, y: 1.154, w: 1, h: 1 }, lane: 0.06, exit: [0.08, 0, -0.4], lip: [0.06, 0.46, 0.05], from: 2.86,
        root: [0.1, 0.9, 0.2], L: [[0, 0], [0.35, 0.2], [0.9, 0.66], [1.05, 0.66], [1.45, 1]], curl: [[0, 0.2], [0.4, 0.75], [0.8, 0.15], [1.2, 0.5], [1.6, 0.2]] },
      { door: 1, side: 'right', def: { x: 1.732, y: 0.578, w: 2.156, h: 2.156 }, lane: -0.22, exit: [0.36, -0.32, -0.32], lip: [0.47, -0.26, 0.05], from: 2.58,
        root: [0.85, -0.2, 0.3], L: [[0, 0], [0.7, 0.62], [0.82, 0.5, 'snap'], [1.2, 0.86], [1.6, 1]], curl: [[0, 0.45], [0.6, 0.1], [0.75, 0.7], [1.1, 0.3], [1.6, 0.65]] },
      { door: 16, side: 'down', def: { x: 0, y: -1.154, w: 1, h: 1 }, lane: 0.26, exit: [0.24, -0.45, -0.3], lip: [0.26, -0.53, 0.05], from: 2.3,
        root: [0.5, -0.6, 0.5], L: [[0, 0], [0.45, 0.5], [0.95, 0.74], [1.3, 1], [1.5, 0.9, 'snap'], [1.8, 1]], curl: [[0, 0.6], [0.35, 0.3], [0.85, 0.75], [1.25, 0.2], [1.7, 0.5]] },
      { door: 0, side: 'wall', from: 2.72, root: [0.45, 0.7, -0.55],
        L: [[0, 0], [0.6, 0.5], [0.72, 0.5], [1.3, 0.9], [1.7, 1]], curl: [[0, 0.3], [0.5, 0.65], [1.0, 0.15], [1.5, 0.6]] },
      { door: -1, side: 'hole', from: -10, root: [0.05, 0.2, -1] },
    ];
    const tendrils = PLAN.map((p, j) => {
      const m = outward(kit.tube(skin, { segments: 44, radial: 9, radius: radAt, crease: 0.25, under: true }));
      root.add(m);
      return {
        ...p, j, mesh: m, pts: Array.from({ length: NP }, () => new THREE.Vector3()), route: [], C: [], len: 0,
        Lk: p.L ? M.track(p.L.map(([a, val, how]) => [p.from + a, val, how || 'creep'])) : null,
        snaps: (p.L || []).filter((k) => k[2] === 'snap').map((k) => { const q = p.L[p.L.indexOf(k) - 1][0]; return p.from + q + (k[0] - q) / 3; }),
        curlK: p.curl ? M.track(p.curl.map(([a, val]) => [p.from + a, val, 'creep'])) : null,
        rootDir: new THREE.Vector3().fromArray(p.root).normalize(), seed: 500 + j * 37, eye: NC + PANEL_EYES.length + j,
        g: 0, shown: false,
      };
    });

    /* ---- Scratch ---- */
    const Mb = new THREE.Matrix4(), R4 = new THREE.Matrix4(), T4 = new THREE.Matrix4(), P4 = new THREE.Matrix4();
    const qb = new THREE.Quaternion(), qk = new THREE.Quaternion(), qe = new THREE.Quaternion(), eul = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    const v = new THREE.Vector3(), w = new THREE.Vector3(), u3 = new THREE.Vector3(), body = new THREE.Vector3(), shift = new THREE.Vector3(), shiftS = new THREE.Vector3();
    const lo = new THREE.Vector3(), hi = new THREE.Vector3(), C = new THREE.Vector3(), side = new THREE.Vector3(), nrm = new THREE.Vector3(), perp = new THREE.Vector3();
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), ZM = new THREE.Matrix4().makeScale(0, 0, 0);
    const bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3(), basis = new THREE.Matrix4();
    const VIEW = new THREE.Vector3(0, 0.2, 6);   // the viewer, near enough, in horror units
    const rootP = new THREE.Vector3(), tipP = new THREE.Vector3(), target = new THREE.Vector3();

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
      Mb.compose(w.copy(body).add(shift), qb, one);
      base.m.copy(Mb).multiply(BASE);
      for (const n of order) if (n !== base) hinge(n.m, n.parent.m, n.edge, n.a);
    }
    const SAMPLES = [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1], [0, 0.5], [0, 1]];
    const RS = TH / 2 + 0.008;
    /** Moves the whole paper, rigidly, off the walls, the floor and the lip. */
    function solve() {
      shift.set(0, 0, 0);
      for (let it = 0; it < 4; it++) {
        poseNet();
        lo.set(0, 0, 0); hi.set(0, 0, 0);
        for (const n of nodes) for (const [sx, sy] of SAMPLES) {
          v.set(sx * A, sy * A, TH / 2).applyMatrix4(n.m); w.copy(v);
          kit.keepOut(v, RS, 0);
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

    /* ---- Routes: a polyline per tendril, sampled by arc length ---- */
    const RP = Array.from({ length: 10 }, () => new THREE.Vector3());
    function setRoute(t, pts, n) {
      t.route.length = 0; t.C.length = 0;
      let acc = 0;
      for (let i = 0; i < n; i++) {
        if (i) acc += pts[i].distanceTo(pts[i - 1]);
        t.route.push(pts[i]); t.C.push(acc);
      }
      t.len = acc;
    }
    function routeAt(t, s, out) {
      const R = t.route, Cc = t.C;
      if (s <= 0) return out.copy(R[0]);
      for (let i = 1; i < R.length; i++) if (s <= Cc[i]) return out.copy(R[i - 1]).lerp(R[i], (s - Cc[i - 1]) / Math.max(1e-6, Cc[i] - Cc[i - 1]));
      return out.copy(R[R.length - 1]);
    }
    function dirAt(t, s, out) {
      const R = t.route, Cc = t.C;
      let i = 1;
      while (i < R.length - 1 && s > Cc[i]) i++;
      return out.copy(R[i]).sub(R[i - 1]).normalize();
    }
    const near = new Map();
    function neighbour(day, def) {
      for (const n of kit.neighbours()) if (n.day === day) return n;
      if (!near.has(day)) near.set(day, { day, ...def, d: 1.29, open: false, fold: null });
      return near.get(day);
    }
    /** the live route for tendril t from p: out over the lip, along the face, into the door or onto it */
    function liveRoute(t, p) {
      let k = 0;
      const P = (x, y, z) => RP[k++].set(x, y, z);
      RP[k++].copy(p);
      let n = null;
      if (t.side === 'hole') {
        P(lerp(p.x, HOLE.x, 0.5), lerp(p.y, HOLE.y - 0.08, 0.6), lerp(p.z, -D, 0.55));
        P(HOLE.x - 0.02, HOLE.y - 0.08, -D + 0.04);
        P(HOLE.x - 0.03, HOLE.y - 0.06, -D - 0.25);
      } else if (t.side === 'wall') {
        P(0.22, -0.08, -0.9); P(0.34, 0.1, -1.2); P(0.38, 0.32, -1.24); P(0.35, 0.44, -1.0); P(0.4, 0.44, -0.62);
      } else {
        n = neighbour(t.door, t.def);
        const L = t.lane;
        P(...t.exit); P(...t.lip);
        if (t.side === 'left') {
          const e = n.x + n.w / 2;
          P(e + 0.07, L + 0.02, 0.05);
          if (n.open) { P(e - 0.08, L - 0.02, 0.02); P(e - 0.2, L - 0.1, -0.3); P(e - 0.28, L - 0.26, -0.5); }
          else { P(e - 0.16, L + 0.06, 0.04); P(e - 0.32, L + 0.02, 0.04); }
        } else if (t.side === 'right') {
          const e = n.x - n.w / 2, f = n.open && n.fold ? Math.max(e + 0.1, n.fold.x1 + 0.08) : e + 0.1;
          P(e - 0.06, L - 0.02, 0.05);
          if (n.open) { P(f, L - 0.04, 0.03); P(f + 0.1, L - 0.12, -0.22); P(f + 0.16, L - 0.24, -0.42); }
          else { P(e + 0.18, L + 0.05, 0.04); P(e + 0.34, L, 0.04); }
        } else if (t.side === 'up') {
          const e = n.y - n.h / 2;
          P(L - 0.03, e - 0.06, 0.05);
          if (n.open) { P(L - 0.05, e + 0.1, 0.02); P(L - 0.1, e + 0.24, -0.3); P(L - 0.18, e + 0.34, -0.5); }
          else { P(L - 0.08, e + 0.18, 0.04); P(L - 0.04, e + 0.34, 0.04); }
        } else {
          const e = n.y + n.h / 2;
          P(L, e + 0.06, 0.05);
          if (n.open) { P(L - 0.03, e - 0.1, 0.02); P(L - 0.08, e - 0.24, -0.3); P(L - 0.14, e - 0.36, -0.48); }
          else { P(L + 0.05, e - 0.18, 0.04); P(L + 0.02, e - 0.34, 0.04); }
        }
      }
      setRoute(t, RP, k);
      return n;
    }
    // the static form's short curled tendrils: out of the knot, then up and over (the cord of flesh
    // keeps its way to the hole)
    const SR = Array.from({ length: 4 }, () => new THREE.Vector3());
    const still = { route: [], C: [], len: 0 };
    function stillRoute(t, p, lift) {
      SR[0].copy(p);
      if (t.side === 'hole') {
        SR[1].set(lerp(p.x, HOLE.x, 0.5), lerp(p.y, HOLE.y - 0.08, 0.6), lerp(p.z, -D, 0.55));
        SR[2].set(HOLE.x - 0.02, HOLE.y - 0.08, -D + 0.04);
        SR[3].set(HOLE.x - 0.03, HOLE.y - 0.06, -D - 0.25);
      } else {
        const d = u3.copy(t.rootDir).applyQuaternion(qb);
        SR[1].copy(p).addScaledVector(d, 0.12).addScaledVector(Y, 0.02 + lift * 0.05);
        SR[2].copy(SR[1]).addScaledVector(d, 0.08).addScaledVector(Y, 0.07 + lift * 0.08);
        SR[3].copy(SR[2]).addScaledVector(d, -0.03).addScaledVector(Y, 0.05 + lift * 0.06);
      }
      setRoute(still, SR, 4);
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
    const tapped = new Uint8Array(NT), yankAt = [];
    let wetAt = -9;

    let probe = {};
    root.userData.probe = () => probe;

    const panelProbe = (n) => () => {
      const a = v.set(0, A * 0.5, TH / 2).applyMatrix4(n.m), b = w.set(0, A, TH / 2).applyMatrix4(n.m);
      return [[a.x, a.y, a.z, 0.03], [b.x, b.y, b.z, 0.012]];
    };
    let cordShown = true;
    const cordProbe = (c) => () => [0, 0.5, 1].map((u) => { const f = c.m.frameAt(u).p; return [f.x, f.y, f.z, cordShown ? RW / 2 : 0]; });
    const tProbe = (t) => () => {
      const out = [];
      for (let k = 1; k < NP; k += 2) out.push([t.pts[k].x, t.pts[k].y, t.pts[k].z, t.shown ? radAt(k / (NP - 1)) * t.g : 0]);
      out.push([t.pts[NP - 1].x, t.pts[NP - 1].y, t.pts[NP - 1].z, t.shown ? radAt(1) * t.g : 0]);
      return out;
    };
    root.userData.parts = [
      { name: 'base', group: 'present', objects: [outer], probe: panelProbe(base) },
      { name: 'lid', group: 'present', objects: [outer], probe: panelProbe(lid) },
      ...WALL.map((n, i) => ({ name: ['front', 'back', 'left', 'right'][i] + ' wall', group: 'present', objects: [outer], probe: panelProbe(n) })),
      ...cords.map((c, i) => ({ name: ['band 1', 'band 2', 'bow'][i], group: 'cord', objects: [c.m], probe: cordProbe(c) })),
      ...knot.flatMap((k, i) => EYES.at(i).parts(root, `knot eye ${i + 1}`).map((pt) => ({ ...pt, group: 'present' }))),
      ...PANEL_EYES.flatMap((n, i) => EYES.at(n.eye).parts(root, `paper eye ${i + 1}`).map((pt) => ({ ...pt, group: 'present' }))),
      ...tendrils.map((t) => ({ name: t.side === 'hole' ? 'cord of flesh' : `tendril ${t.j + 1} (${t.side})`, group: `tendril ${t.j + 1}`, objects: [t.mesh], probe: tProbe(t) })),
      ...tendrils.flatMap((t) => EYES.at(t.eye).parts(root, `tip eye ${t.j + 1}`).map((pt) => ({ ...pt, group: `tendril ${t.j + 1}` }))),
    ];

    /* ---- The body's path (cavity space): out of the hole, inching, then the rest at once ---- */
    const Z0 = -D - A / 2 - 0.1, Z1 = -D + 0.05, ZS = -0.6, XS = 0.1, YS = FLOOR + 0.009, RYS = -0.14;
    const pz = M.track([[0, Z0], [PUNCH, Z0 + 0.05], [DASH, Z1], [DASH + DASH_T, ZS, 'snap']]);
    const px = M.track([[0, HOLE.x], [DASH, HOLE.x + 0.02], [DASH + DASH_T, XS, 'snap']]);
    const ry = M.track([[0, 0.05], [PUNCH, 0.05], [DASH, 0.22], [DASH + DASH_T, RYS, 'snap']]);

    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const t = staticPose ? 0 : s.t;
        const settle = staticPose ? 1 : s.settle || 0;
        const fs = staticPose ? 0 : s.fromStatic || 0;   // a replay: 1 at the click, falling to 0
        const ct = staticPose ? 99 : clock(t), ft = M.frames(ct, 12);
        const cue = !staticPose && !woke && settle < 1 && fs < 0.5 ? say : null;
        now = t;
        if (t < prevT) prevT = -1;
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const crossed = (at) => pct >= 0 && pct < at && ct >= at;
        // how far each value sits towards the static form: the settle in held steps, or the replay's blend
        const toStatic = staticPose ? 1 : Math.max(M.steps(settle, 10), fs);
        const wk = woke || (fs > 0 && lastLook ? { wake: (s.fromWake ?? lastLook.wake) * fs, yaw: lastLook.yaw, pitch: lastLook.pitch } : null);

        // the wall
        kit.interior?.damage?.set(0, HOLE.x, HOLE.y, holeR(staticPose ? 99 : t), crackL(staticPose ? 99 : t));
        if (cue && crossed(PUNCH)) cue('crumble', { p: v.set(HOLE.x, HOLE.y, -D), strength: 0.75, bulk: 0.8 });

        // the body: behind the wall, inching out, the dash, then breathing where it stopped
        const breath = ct > STOP ? hv(ct, 7, 2.2) : 0;
        const rock = ct < DASH ? 0.035 * Math.sin(ct * 9) * smooth(0.1, 0.4, ct) : 0;
        // it never quite stops: a slow sway on the floor, and a shuffle as it inches out
        const sway = ct > STOP ? 1 : smooth(0, 0.3, ct);
        body.set(lerp(px(ct) + sway * 0.02 * hv(ct, 21, 1.9), XS, toStatic), YS, lerp(pz(ct) + sway * 0.016 * hv(ct, 23, 2.7), ZS, toStatic));
        eul.set(lerp(rock, 0, toStatic), lerp(ry(ct) + 0.09 * breath, RYS, toStatic), 0);
        qb.setFromEuler(eul);
        if (cue && crossed(DASH)) cue('scrape', { p: body, strength: 0.6, bulk: 0.7 });
        if (cue && crossed(DASH + 0.03)) cue('thud', { p: body, strength: 0.85, bulk: 0.9 });
        if (!staticPose && settle < 1 && kit.interior?.touch && ct > PUNCH && ct < DASH + DASH_T) kit.interior.touch(v.set(body.x, FLOOR, body.z + A / 2), 0.35, 0.12);

        // the paper
        for (const n of order) {
          if (n === base) continue;
          let a;
          if (n === lid) a = lerp(n.closed, n.open, M.snap(ct, LID, 0.06, 3)) + (ct > LID ? 0.06 * hv(ct, n.seed, 1.7) : 0);
          else if (n.kind === 'wall') {
            const at = WALLS + (n === front || n === back ? 0 : 0.04);
            a = lerp(n.closed, n.open, M.snap(ct, at, 0.06, 3)) + (ct > at ? n.br * hv(ct, n.seed, 2.1) : 0);
          } else {
            const k = 0.6 * M.ease.creep(clamp01((ct - n.t0) / n.dur)) + 0.4 * M.ease.creep(clamp01((ct - n.t0 - n.dur) / 0.25));
            a = lerp(n.closed, n.open, k) + (ct > n.t0 ? n.br * 2 * hv(ct, n.seed, 1.6) : 0);
          }
          n.a = lerp(a, n.stat, toStatic);
          if (wk && n.kind === 'extra') n.a -= 0.05 * wk.wake;
        }
        if (cue && crossed(LID)) cue('snap', { p: v.set(body.x, body.y + A, body.z - A / 2), strength: 0.5, bulk: 0.35 });
        if (cue && crossed(WALLS)) cue('thud', { p: body, strength: 0.55, bulk: 0.6 });
        for (const n of crown.slice(0, 1)) if (cue && crossed(n.t0 + 0.05)) cue('creak', { p: v.copy(body), strength: 0.2, bulk: 0.3 });
        // the paper is kept off the room once it is out of the hole
        if (ct > DASH || toStatic > 0) solve(); else { shift.set(0, 0, 0); poseNet(); }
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

        // the gold ribbon: on the box until the knot slips, then it slides off to the floor, tail first
        const pull = 0.55 * M.snap(ct, PULL, 0.06, 2) + 0.45 * M.snap(ct, SLIP, 0.05, 2);
        const fling = M.snap(ct, SLIP, 0.05, 2);
        for (const c of cords) {
          const n = c.wrap.length;
          for (let i = 0; i < n; i++) {
            v.copy(c.wrap[i]);
            if (c.isBow) {
              // the loops pull through to the knot, the tails fling out
              if (isLoop(i)) { v.x *= 1 - 0.8 * pull; v.y = lerp(v.y, TOP + 0.004, pull); }
              else if (i === 0 || i === n - 1) v.x *= 1 + 0.9 * fling;
            }
            v.applyMatrix4(Mb);
            const f = Math.max(M.ease.creep(clamp01((ct - SLIP - 0.06 - (1 - i / (n - 1)) * 0.12) / 0.3)), toStatic);
            c.pts[i].copy(v).lerp(c.rest[i], f);
            c.pts[i].y += 0.09 * Math.sin(Math.PI * f) * (1 - toStatic);
            kit.keepOut(c.pts[i], CR, 0);
            c.hint[i].copy(c.across[i]).transformDirection(Mb); c.flat[i] = f;
          }
          c.m.setPoints(c.pts, c.hint, c.flat);
        }
        cordShown = !staticPose && ct < SLIP + 0.5 && toStatic < 0.5;
        if (cue && crossed(PULL)) cue('snap', { p: v.set(body.x, body.y + TOP, body.z), strength: 0.4, bulk: 0.1 });
        if (cue && crossed(SLIP)) cue('snap', { p: v.set(body.x, body.y + TOP, body.z), strength: 0.5, bulk: 0.15 });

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

        // the knot of eyes: small and shut in the box, swelling as the walls fall
        const grow = lerp(lerp(0.72, 1, M.ease.creep(clamp01((ct - WALLS) / 0.4))), 1, toStatic) + 0.04 * breath * (1 - toStatic);
        C.set(0, lerp(lerp(0.075, 0.11, clamp01((ct - WALLS) / 0.4)), 0.11, toStatic), 0).applyMatrix4(Mb);
        const rc = 0.072 * grow;
        const lockK = smooth(LOCK - 0.05, LOCK + 0.2, ct) * (1 - toStatic);
        const free = (1 - smooth(LOCK - 0.05, LOCK + 0.2, ct)) * (1 - toStatic);
        const drift = (seed) => 0.6 * Math.sin(ct * 1.9 + seed * 2.3) + 0.4 * Math.sin(ct * 3.3 + seed * 5.1);
        // where they look when woken: the pointer, through the attention that follows it
        const wakeAt = wk ? target.set(C.x + Math.sin(wk.yaw) * 3, C.y + Math.sin(wk.pitch) * 3, C.z + Math.cos(wk.yaw) * 3).lerp(VIEW, 1 - clamp01(wk.wake / 0.35)) : null;
        // the knot churns, slowly, as one mass
        eul.set(0.3 * hv(ct, 31, 3.1) * (1 - toStatic), 0.4 * hv(ct, 35, 2.7) * (1 - toStatic), 0.22 * hv(ct, 33, 2.3) * (1 - toStatic)); qk.setFromEuler(eul).premultiply(qb);
        for (let i = 0; i < NC; i++) {
          const k = knot[i], h = EYES.at(i);
          v.copy(k.dir).applyQuaternion(qk);
          const p = w.copy(C).addScaledVector(v, rc);
          socket(v, qe);
          h.place(p, qe, k.R * grow);
          h.setLids(Math.min(1, lerp(M.ease.creep(clamp01((ct - k.at) / 0.22)) * 0.95, 0.42, toStatic) + (wk ? 0.45 * wk.wake : 0)));
          h.setPupil(lerp(0.3, 0.85, lockK) * (1 - toStatic) + 0.5 * toStatic);
          gazeAt(h, p, qe, wk ? wakeAt : VIEW, free * 0.7 * drift(k.seed), free * 0.45 * drift(k.seed + 3), 1 - free * 0.6);
        }
        if (cue && crossed(LOCK)) cue('wet', { p: C, strength: 0.6, bulk: 0.3 });
        // the eyes on the paper: open once their face has turned out
        for (const n of PANEL_EYES) {
          const h = EYES.at(n.eye);
          const turned = n.kind === 'wall' ? WALLS + 0.12 : n.t0 + n.dur * 0.7;
          const show = Math.max(ct > turned - 0.15 ? 1 : 0, toStatic);
          const p = v.set(0, A * 0.5, TH + n.eyeR * 0.15).applyMatrix4(n.m);
          qe.setFromRotationMatrix(R4.extractRotation(n.m));
          h.place(p, qe, n.eyeR * show);
          h.setLids(Math.min(1, lerp(M.ease.creep(clamp01((ct - turned) / 0.3)) * 0.9, 0.38, toStatic) + (wk ? 0.3 * wk.wake : 0)));
          gazeAt(h, p, qe, wk ? wakeAt : VIEW, free * 0.6 * drift(n.eyeSeed), free * 0.4 * drift(n.eyeSeed + 5), 1 - free * 0.6);
        }

        // the tendrils
        const openList = kit.neighbours().filter((n) => n.open);
        const back6 = M.steps(clamp01(settle / 0.6), 6);
        for (const t of tendrils) {
          if (t.side === 'hole') rootP.set(-A * 0.3, A * 0.3, -A / 2 - 0.005).applyMatrix4(Mb);
          else rootP.copy(t.rootDir).applyQuaternion(qb).multiplyScalar(rc * 0.55).add(C);
          const n = liveRoute(t, rootP);
          // the settle: drawn back along the path in held steps
          const Lf = (tc) => (t.side === 'hole' ? 1 : (t.Lk ? t.Lk(tc) : 1) * (1 - back6));
          const L = t.len * Lf(ct);
          stillRoute(t, rootP, wk ? wk.wake : 0);
          const mix = t.side === 'hole' ? toStatic : Math.max(fs, M.steps(clamp01((settle - 0.35) / 0.55), 5), staticPose ? 1 : 0);
          const tap = n && !n.open ? smooth(t.from + 1.0, t.from + 1.35, ct) * (1 - mix) : 0;
          const amp = (t.side === 'hole' ? 0.02 : 0.032) * (1 - mix);
          const yk = (tc) => (t.side === 'hole' ? 0 : 0.08 * M.yank(tc, t.seed, { every: 0.8, chance: 0.5, hold: 0.18, back: 0.35, from: t.from + 0.4 }));
          const ph = ct * (t.side === 'hole' ? 5 : 8.5) + t.j * 1.7;
          // mass: the tip leads on some, the root on others, so the motion travels down each one
          const order = t.j % 2 ? 'root' : 'tip';
          for (let k = 0; k < NP; k++) {
            const u = k / (NP - 1), tc = ct - M.lead(u, 0.13, order, t.seed);
            const Lk = t.len * Lf(tc), sL = Lk * u;
            const p = routeAt(t, sL, t.pts[k]);
            dirAt(t, sL, v);
            side.copy(v).cross(Math.abs(v.z) < 0.7 ? Z : Y).normalize();
            nrm.copy(side).cross(v).normalize();
            const env = smooth(0, 0.12, sL) * clamp01(Lk / 0.2);
            p.addScaledVector(side, amp * env * Math.sin(ph - sL * 18));
            p.addScaledVector(side, yk(tc) * (1 - mix) * u * u * env);
            const curl = (t.curlK ? t.curlK(tc) : 0.3) * (1 - mix), ang = t.seed + 1.3 * M.glance(tc, t.seed + 1, { every: 0.6 });
            const hook = curl * Math.max(0, (u - 0.45) / 0.55) ** 2 * 0.24 * clamp01(Lk / 0.3);
            p.addScaledVector(side, hook * Math.cos(ang)).addScaledVector(nrm, hook * Math.sin(ang)).addScaledVector(v, -hook * 0.6);
            if (tap && k > NP - 4) p.z += 0.025 * tap * Math.abs(Math.sin(ct * 12 + t.j)) * ((k - NP + 4) / 3);
            // the static, short and curled, and the blend to it
            if (mix > 0) {
              const sp = routeAt(still, still.len * u, w);
              if (t.side !== 'hole') { const sh = 0.035 * u * u; sp.addScaledVector(Y, sh * Math.sin(t.seed + u * 4)).addScaledVector(X, sh * Math.cos(t.seed + u * 3)); }
              p.lerp(sp, mix);
            }
            if (t.side === 'hole' && p.z < -D + 0.1) continue;   // going into the hole: the wall is open there
            // the tip carries its eye; between points the tube cuts corners, more so mid-settle
            const rk = (k >= NP - 2 && t.side !== 'hole' ? Math.max(radAt(u), 0.024 * t.g) : radAt(u)) + (t.j === 0 ? 0.011 : 0.006) + 0.02 * Math.min(mix, 1 - mix) * 2;
            kit.keepOut(p, rk, !staticPose && settle < 1 && t.j === 0 ? 0.8 : 0, openList);
          }
          t.mesh.setPoints(t.pts);
          t.g = t.side === 'hole' ? 1 : clamp01(Math.max(L, still.len * mix) / 0.12);
          t.shown = t.g > 0.02;
          t.mesh.visible = t.shown;
          const g = Math.max(0.05, t.g);
          t.mesh.setRadius((x) => radAt(x) * g);
          // the tip's eye looks along the tendril, and at the viewer once they all do
          const h = EYES.at(t.eye);
          if (t.shown && t.side !== 'hole') {
            const fr = t.mesh.frameAt(1);
            socket(fr.t, qe, Z);
            tipP.copy(fr.p).addScaledVector(fr.t, 0.012 * t.g);
            kit.keepOut(tipP, 0.022 * t.g + 0.002, 0, openList);
            h.place(tipP, qe, 0.022 * t.g);
            h.setLids(Math.min(1, lerp(M.steps((ct - t.from - 0.2) / 0.15, 3), 0.5, toStatic) + (wk ? 0.3 * wk.wake : 0)));
            gazeAt(h, tipP, qe, wk ? wakeAt : VIEW, free * 0.5 * M.glance(ct, t.seed + 9, { every: 0.4 }), 0, 1 - free * 0.6);
          } else h.hide();
          // contact and sound
          if (!staticPose && settle < 1 && kit.interior?.touch && t.side === 'wall' && L > 0.3) kit.interior.touch(t.pts[NP - 1], 0.4, radAt(1));
          if (cue && tap) {
            const hit = Math.abs(Math.sin(ct * 12 + t.j)) < 0.15 ? 1 : 0;
            if (hit && !tapped[t.j] && Math.abs(ct - wetAt) > 0.2) cue('tick', { p: t.pts[NP - 1], strength: 0.25, bulk: 0.05 });
            tapped[t.j] = hit;
          }
          // a jump of the tip is heard once, as it starts
          const tipNow = t.pts[NP - 1], step = t.was && s.dt ? tipNow.distanceTo(t.was) / (s.dt * 60) : 0;
          (t.was ||= new THREE.Vector3()).copy(tipNow);
          if (cue && settle === 0 && t.side !== 'hole' && pct >= 0 && L > 0.12) {
            // a jolt: the tip's step jumps well past the last one (a yank arriving, the hook turning, a lurch)
            const jolt = step > 0.045 && step > 4 * (t.step0 ?? 1);
            if (jolt && Math.abs(ct - (yankAt[t.j] ?? -9)) > 0.12) { yankAt[t.j] = wetAt = ct; cue('wet', { p: t.pts[NP - 1], strength: 0.25, bulk: 0.1 }); }
          }
          t.step0 = step;
        }
        if (cue && settle > 0 && s.dt && Math.round(back6 * 6) % 2 === 1 && back6 !== M.steps(clamp01((settle - s.dt / 1.6) / 0.6), 6)) cue('wet', { p: C, strength: 0.2, bulk: 0.2 });

        for (const x of [outer, inner, pins, chunks]) x.instanceMatrix.needsUpdate = true;
        if (!staticPose && !woke) prevT = t;
        if (!woke) probe = { ct: +ct.toFixed(3), body: body.toArray().map((x) => +x.toFixed(3)), shift: shift.toArray().map((x) => +x.toFixed(3)),
          toStatic: +toStatic.toFixed(2), len: tendrils.map((t) => +t.len.toFixed(2)), open: openList.map((n) => n.day) };
      },

      look(s) {
        w.copy(s.pointer).sub(C).normalize();
        const a = aim.update(Math.max(-0.7, Math.min(0.7, Math.atan2(w.x, w.z))), Math.max(-0.5, Math.min(0.5, Math.asin(Math.max(-1, Math.min(1, w.y))))), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        lastLook = { ...woke };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
