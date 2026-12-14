/* Day 22: the fold beast. A folded paper packet creeps up to the lip of the door, shoved by the boards
 * as they fold, then is pulled out and stops dead in the air. Its corners snap open one at a time and on
 * the sheet a paper beast unfolds joint by joint from the spine outwards, growing as it goes. Its head
 * turns to you and stays there whatever the body does. It stretches chest down with its tail curling
 * up, then rears at you and is caught: a paper cord runs from its neck back into the door to an iron
 * ring on the floor, which goes taut, yanks it back and jerks the ring up. It strains there with its
 * neck drawn too long and its jaw open on the dark reverse of the paper, one foreleg reaching out to
 * you, the other curled tight, the tail wrapping round. Paper white outside, sea-dark blue on the
 * reverse; three ink eyes a side.
 * Settle: it folds back in tip first, the corners shut, and the cord reels the packet back into the box.
 * Static form: the packet folded shut, leaning against the back of the cavity, the cord to the ring. */

export default {
  name: 'The fold beast',
  presentFor: 4.6,
  // the static form is where the performance starts (the packet against the back), so a replay starts at 0
  // and eases out of the clicked form: the corner shut again and the head drawn back in
  replayFrom: 0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, shade } = kit;
    const M = kit.motion;
    const root = new THREE.Group();
    const packet = new THREE.Group();
    root.add(packet);

    // ---- the parts: each "bone" is a frame with a length; the sheet's base and corners are bones too
    const bones = [];
    const bone = (o) => { o.id = bones.length; o.depth = o.parent >= 0 ? bones[o.parent].depth + 1 : 0; bones.push(o); return o.id; };
    const SIDE = [-1, 1];

    // the sheet: base plus four corners hinged on its edges
    const B = 0.34;
    const baseBone = bone({ kind: 'sheet', parent: -1 });
    const petalBones = [0, 1, 2, 3].map((i) => bone({ kind: 'petal', parent: -1, i, closed: 2.83 + 0.035 * ((i * 3) % 4) }));

    // the beast, in its own frame: +z forward, +y up, the pelvis at the origin
    const B_ = (parent, off, L, prof, stand, extra = {}) => bone({ kind: 'beast', parent, off, L, prof, stand, bow: extra.bow || [0, 0, 0], rear: extra.rear || [0, 0, 0], fold: extra.fold || [stand[0] + 1.3, stand[1], stand[2]], capB: extra.capB ?? 0.025, capF: extra.capF ?? 0.02, tail: extra.tail || 0 });
    const pelvis = B_(-1, [0, 0, 0], 0.2, [0.075, 0.085, 0.095, 0.11, 0.09, 0.11], [-0.05, 0, 0], { bow: [0.32, 0, 0], rear: [-0.5, 0, 0], fold: [0, 0, 0], capB: 0.05 });
    const chest = B_(pelvis, [0, 0, 0.2], 0.22, [0.09, 0.11, 0.11, 0.15, 0.075, 0.11], [0.05, 0, 0], { bow: [0.28, 0, 0], rear: [-0.3, 0, 0], fold: [0.9, 0, 0] });
    const neck0 = B_(chest, [0, 0.05, 0.19], 0.12, [0.055, 0.07, 0.05, 0.06, 0.045, 0.05], [-0.95, 0, 0], { bow: [0.85, 0, 0], rear: [-0.15, 0.1, 0], fold: [1.6, 0, 0] });
    const neck1 = B_(neck0, [0, 0, 0.12], 0.12, [0.045, 0.05, 0.042, 0.048, 0.038, 0.042], [0.25, 0, 0], { bow: [0.25, 0, 0], rear: [0.12, 0.3, 0], fold: [1.6, 0, 0] });
    const neck2 = B_(neck1, [0, 0, 0.12], 0.1, [0.038, 0.042, 0.036, 0.04, 0.034, 0.038], [0.2, 0, 0], { rear: [0.1, 0.3, 0], fold: [1.6, 0, 0] });
    const head = B_(neck2, [0, 0, 0.1], 0.2, [0.06, 0.066, 0.055, 0.06, 0.014, 0.016], [0.62, 0, 0], { bow: [-0.35, 0, 0], rear: [0.35, 0.15, 0], capF: 0.03, capB: 0.03, fold: [1.8, 0, 0] });
    const jaw = B_(head, [0, -0.048, 0.014], 0.165, [0.038, 0.014, 0.034, 0.017, 0.009, 0.007], [0.12, 0, 0], { fold: [0, 0, 0], capB: 0.01, capF: 0.01 });
    const legs = [];
    for (const s of SIDE) {
      const up = B_(chest, [s * 0.08, -0.07, 0.13], 0.15, [0.035, 0.045, 0.03, 0.038, 0.025, 0.03], [1.62, 0, s * 0.05], { bow: [-1.15, 0, 0], rear: [-1.0, 0, -s * 0.15], fold: [0.1, 0, 0] });
      const lo = B_(up, [0, 0, 0.15], 0.14, [0.026, 0.028, 0.022, 0.024, 0.02, 0.02], [-0.12, 0, 0], { bow: [-0.25, 0, 0], rear: [1.1, 0, 0], fold: [2.6, 0, 0] });
      const paw = B_(lo, [0, 0, 0.14], 0.065, [0.026, 0.012, 0.03, 0.012, 0.012, 0.006], [-1.45, 0, 0], { bow: [0.2, 0, 0], rear: [0.6, 0, 0], fold: [-2.4, 0, 0], capB: 0.012, capF: 0.01 });
      const th = B_(pelvis, [s * 0.085, -0.02, 0.05], 0.16, [0.045, 0.06, 0.04, 0.05, 0.025, 0.03], [1.05, 0, 0], { bow: [-0.25, 0, 0], rear: [0.45, 0, 0], fold: [-0.2, 0, 0] });
      const sh = B_(th, [0, 0, 0.16], 0.15, [0.024, 0.028, 0.02, 0.024, 0.018, 0.02], [1.12, 0, 0], { bow: [-0.1, 0, 0], rear: [0.1, 0, 0], fold: [2.8, 0, 0] });
      const hp = B_(sh, [0, 0, 0.15], 0.065, [0.026, 0.012, 0.03, 0.012, 0.012, 0.006], [-2.12, 0, 0], { bow: [0.2, 0, 0], rear: [-0.5, 0, 0], fold: [-2.4, 0, 0], capB: 0.012, capF: 0.01 });
      legs.push({ s, chain: [up, lo, paw], fore: true }, { s, chain: [th, sh, hp], fore: false });
    }
    const tail = [];
    let tp = pelvis, toff = [0, 0.045, 0];
    [[0.12, 0.045, 0.05], [0.11, 0.036, 0.042], [0.1, 0.028, 0.034], [0.09, 0.02, 0.026], [0.08, 0.013, 0.018]].forEach(([L, w, h], i) => {
      const id = B_(tp, toff, L, [w, h, w * 0.95, h * 0.95, w * 0.75, h * 0.75], i === 0 ? [0.55, Math.PI, 0] : [-0.22, 0, 0], { bow: [i === 0 ? 0.2 : -0.05, 0, 0], rear: [i === 0 ? -0.45 : 0.12, 0, 0], fold: [i === 0 ? 0.55 : -1.4, i === 0 ? Math.PI : 0, 0], tail: i + 1, capB: 0.01, capF: i === 4 ? 0.03 : 0.01 });
      tail.push(id); tp = id; toff = [0, 0, L];
    });
    const beastBones = bones.filter((b) => b.kind === 'beast');
    const maxDepth = Math.max(...beastBones.map((b) => b.depth));

    // ---- the performance, in seconds
    const OUT0 = 0.5, OUT1 = 0.85;                        // pulled out of the door, dead stop
    const STILL = 1.1;                                     // hangs there dead still until then
    const PETAL = [1.1, 1.17, 1.27, 1.35];                // the corners snap open, one at a time
    const BODY = 1.45, LIMBS = 1.56;                       // the body unfolds, then each limb from its tip in
    const LOCK = 2.2;                                      // the head turns to you and stays
    const TAUT = 3.19, RT = 0.8;                           // the cord catches the rear
    // each limb's chain, root to tip; a joint moves a little after the one beyond it, so every limb
    // is led by its tip and the thick end follows (`late`, seconds)
    const chains = { neck: [neck0, neck1, neck2, head], tail, ...Object.fromEntries(legs.map((lg) => [`${lg.fore ? 'fore' : 'hind'}${lg.s}`, lg.chain])) };
    // the limbs unfold one after another, not together: the neck, then a foreleg, a hind leg, the other
    // foreleg, the other hind leg, the tail last
    const LIMB_AT = { neck: 0, 'fore-1': 0.1, 'hind-1': 0.2, fore1: 0.3, tail: 0.4, hind1: 0.52 };
    const TIP_GAP = 0.035;
    // and each leg answers the bow and the rear in its own measure, so no two go alike
    const LIMB_K = { 'fore-1': [0.4, 0.55], fore1: [0.45, -0.5], 'hind-1': [0.8, 0.5], hind1: [0.5, 0.3] };
    for (const bb of beastBones) { bb.late = 0.11; bb.k = [1, 1]; }
    // each bone unfolds on its own beat, a lunge that brakes into the pose: the body first, then each
    // limb in turn from its tip inwards, so claws and the snout flick out of a still-folded lump
    bones[pelvis].at = BODY; bones[chest].at = BODY + 0.05;
    for (const [name, ids] of Object.entries(chains)) ids.forEach((id, k) => {
      const fromTip = ids.length - 1 - k;
      Object.assign(bones[id], { limb: name, late: 0.035 * fromTip, at: LIMBS + LIMB_AT[name] + TIP_GAP * fromTip, k: LIMB_K[name] || [1, 1] });
    });
    bones[jaw].late = 0; bones[jaw].at = bones[head].at;
    bones[chest].late = 0.13; bones[pelvis].late = 0.15;
    const UNF = 0.18;
    // as each leg comes out of the fold it does its own thing before the beast has its footing: the left
    // foreleg sweeps wide, the left hind leg clenches and lets go, the right foreleg flaps, the right
    // hind leg feels out behind it
    const env = (t, a, b) => { const x = clamp01((t - a) / (b - a)); return Math.sin(Math.PI * x) ** 2; };
    const sweepT = M.track([[1.66, 0], [1.98, 1, 'smooth'], [2.34, 0, 'smooth']]);
    const clenchT = M.track([[1.78, 0], [1.98, 1, 'smooth'], [2.4, 0, 'smooth']]);
    const feelT = M.track([[2.1, 0], [2.3, 1, 'smooth'], [2.55, 0, 'smooth']]);
    // and when it settles, the limbs fold away in their own order, the tail first, the reaching foreleg last
    const SET_AT = { tail: 0, 'hind1': 0.05, fore1: 0.1, 'hind-1': 0.15, neck: 0.2, 'fore-1': 0.26 };
    const bowT = M.track([[2.25, 0], [2.8, 1, 'smooth'], [3.02, 1.06, 'smooth'], [TAUT, 0, 'strike']]);
    const rearT = M.track([[3.0, 0], [TAUT, RT, 'strike'], [TAUT + 0.05, RT - 0.24, 'lunge'], [3.95, RT - 0.07, 'smooth'], [4.55, 0, 'smooth']]);
    const stretchT = M.track([[TAUT, 0], [TAUT + 0.04, 1, 'lunge'], [3.62, 0.55, 'smooth'], [4.1, 0.62, 'smooth'], [4.6, 0, 'smooth']]);
    const tautT = M.track([[TAUT - 0.03, 0], [TAUT, 1, 'strike'], [4.05, 1], [4.25, 0, 'smooth']]);
    const jawT = M.track([[3.3, 0], [3.42, 0.55, 'lunge'], [3.62, 0.62, 'smooth'], [3.7, 1, 'lunge'], [4.05, 1.03, 'smooth'], [4.5, 0, 'smooth']]);
    // before it locks on, the head searches round slowly from one side
    const searchT = M.track([[1.75, 0], [2.05, -1, 'smooth']]);
    // the tail: curls up as it bows, is snapped straight by the yank, wraps round while it strains
    const curlT = M.track([[1.95, 0], [2.8, 1, 'smooth'], [3.05, 1.08, 'smooth'], [TAUT + 0.04, -0.35, 'strike'], [3.5, -0.3, 'smooth'], [4.4, 0.55, 'smooth']]);
    const wrapT = M.track([[3.3, 0], [4.05, 1, 'smooth'], [4.6, 0.35, 'smooth']]);
    // the forelegs do different things: the left reaches out at you, tip first; the right curls up tight
    const reachT = M.track([[3.28, 0], [3.9, 1, 'smooth'], [4.1, 1.05, 'smooth'], [4.55, 0, 'smooth']]);
    const curlLegT = M.track([[2.3, 0], [2.85, 0.5, 'smooth'], [TAUT, 0.42, 'smooth'], [TAUT + 0.06, 1, 'lunge'], [4.15, 1.04, 'smooth'], [4.6, 0, 'smooth']]);
    // the hind legs: the left skids back as it is yanked; the right lifts and sets down, testing the sheet
    const skidT = M.track([[TAUT, 0], [TAUT + 0.06, 1, 'lunge'], [3.6, 0.92, 'smooth'], [4.3, 0, 'smooth']]);
    // the paper limbs telescope: a leg slides out of itself to reach, or folds back into itself.
    // While it bows, the left foreleg draws in and the left hind leg pushes out behind; while it
    // strains, the left foreleg reaches for you and the right hind leg folds away
    const LEG_LEN = {
      'fore-1': M.track([[2.3, 0], [2.85, -0.3, 'smooth'], [3.15, -0.05, 'smooth'], [3.28, 0, 'smooth'], [3.9, 0.65, 'smooth'], [4.1, 0.68, 'smooth'], [4.55, 0, 'smooth']]),
      'hind-1': M.track([[2.3, 0], [2.9, 0.3, 'smooth'], [3.25, 0.27, 'smooth'], [3.65, 0, 'smooth']]),
      hind1: M.track([[3.25, 0], [3.75, -0.35, 'smooth'], [4.35, 0, 'smooth']]),
      fore1: () => 0,
    };
    const testT = M.track([[2.35, 0], [2.62, 1, 'smooth'], [2.74, 1.04, 'smooth'], [2.82, 0, 'strike'], [3.7, 0], [3.95, 0.8, 'smooth'], [4.05, 0, 'strike']]);

    // the packet: against the back (the static pose), at the lip, out in the air with the sheet to you
    const PK = [
      { p: [-0.06, -0.285, -0.76], r: [1.15, 0.12, 0.05], s: 0.6 },
      { p: [-0.12, -0.3, -0.4], r: [0.8, 0.3, 0.02], s: 0.6 },
      { p: [0.06, -0.5, 0.95], r: [0.42, 0.12, 0], s: 1.4 },
    ];
    const pkLerp = (a, b, k, o) => {
      for (let j = 0; j < 3; j++) { o.p[j] = lerp(a.p[j], b.p[j], k); o.r[j] = lerp(a.r[j], b.r[j], k); }
      o.s = lerp(a.s, b.s, k);
      return o;
    };
    const pkA = { p: [0, 0, 0], r: [0, 0, 0], s: 1 }, pkB = { p: [0, 0, 0], r: [0, 0, 0], s: 1 };

    // ---- triangles: [bone, mesh (0 paper, 1 reverse, 2 ink), 9 rest coords, flap index or -1]
    const tris = [];
    const flaps = [];
    const tri = (b, m, a, c, d, flap = -1) => tris.push({ b, m, v: [...a, ...c, ...d], flap });
    const ridge = (bb, z) => { const [, h0, , hm, , h1] = bb.prof; const zm = bb.L * 0.45; return z < zm ? lerp(h0, hm, z / zm) : lerp(hm, h1, (z - zm) / (bb.L - zm)); };
    const width = (bb, z) => { const [w0, , wm, , w1] = bb.prof; const zm = bb.L * 0.45; return z < zm ? lerp(w0, wm, z / zm) : lerp(wm, w1, (z - zm) / (bb.L - zm)); };

    // a diamond-section spindle for each beast bone, its back facets paper and its belly the reverse
    for (const bb of beastBones) {
      const [w0, h0, wm, hm, w1, h1] = bb.prof, L = bb.L;
      const rings = [[w0, h0, 0], [wm, hm, L * 0.45], [w1, h1, L]].map(([w, h, z]) => [[0, h, z], [w, 0, z], [0, -h, z], [-w, 0, z]]);
      const back = [0, 0, -bb.capB], front = [0, 0, L + bb.capF];
      const add = (a, c, d, zc) => {
        const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const cx = (a[0] + c[0] + d[0]) / 3, cy = (a[1] + c[1] + d[1]) / 3, cz = (a[2] + c[2] + d[2]) / 3 - zc;
        const out = nx * cx + ny * cy + nz * cz > 0;
        tri(bb.id, cy > 0.0001 ? 0 : 1, a, out ? c : d, out ? d : c);
      };
      for (let k = 0; k < 2; k++) for (let j = 0; j < 4; j++) {
        const a = rings[k][j], b2 = rings[k][(j + 1) % 4], c = rings[k + 1][(j + 1) % 4], d = rings[k + 1][j];
        const zc = (a[2] + c[2]) / 2;
        add(a, b2, c, zc); add(a, c, d, zc);
      }
      for (let j = 0; j < 4; j++) {
        add(back, rings[0][j], rings[0][(j + 1) % 4], 0.02 * L);
        add(front, rings[2][j], rings[2][(j + 1) % 4], L - 0.02 * L);
      }
    }

    const sheetTri = (b, a, c, d, flap = -1, front = 0, backM = 1) => { tri(b, front, a, c, d, flap); tri(b, backM, a, d, c, flap); };
    const fin = (b, a, c, tip, fold, flare = 0.35) => { const f = flaps.length; flaps.push({ b, a, c, fold, flare }); sheetTri(b, a, c, tip, f); };

    // the sheet's base and corners (rest pose: lying open and flat)
    sheetTri(baseBone, [-B, 0, -B], [-B, 0, B], [B, 0, B]);
    sheetTri(baseBone, [-B, 0, -B], [B, 0, B], [B, 0, -B]);
    petalBones.forEach((pb, i) => {
      const a = (i * Math.PI) / 2, dx = Math.cos(a), dz = Math.sin(a), ex = -dz, ez = dx;
      const m = [dx * B, 0, dz * B], e1 = [m[0] - ex * B, 0, m[2] - ez * B], e2 = [m[0] + ex * B, 0, m[2] + ez * B], apex = [dx * 2 * B, 0, dz * 2 * B];
      const mid = [dx * B * 1.45, 0.028, dz * B * 1.45];
      const w1 = (p, q, s) => { const ux = q[0] - p[0], uz = q[2] - p[2], vx = s[0] - p[0], vz = s[2] - p[2]; return uz * vx - ux * vz > 0; };
      for (const [p, q, s] of [[e1, m, mid], [m, e2, mid], [e2, apex, mid], [apex, e1, mid]]) {
        if (w1(p, q, s)) sheetTri(pb, p, q, s); else sheetTri(pb, p, s, q);
      }
      bones[pb].hinge = { m, e: [ex, 0, ez] };
      bones[pb].apex = apex;
    });

    // crest fins along the back and tail, the eyes, claws
    const crest = [[pelvis, 0.03, 0.12, 0.07], [pelvis, 0.12, 0.2, 0.06], [chest, 0.02, 0.1, 0.075], [chest, 0.1, 0.18, 0.06], [neck0, 0.02, 0.1, 0.05], [neck1, 0.02, 0.1, 0.045], [neck2, 0.01, 0.08, 0.04]];
    tail.slice(0, 4).forEach((tb, i) => crest.push([tb, 0.015, bones[tb].L - 0.01, 0.05 - i * 0.008]));
    crest.forEach(([b, z0, z1, h], k) => {
      const bb = bones[b];
      const a = [0, ridge(bb, z1), z1], c = [0, ridge(bb, z0), z0], tip = [0, Math.max(ridge(bb, z0), ridge(bb, z1)) + h, z0 - h * 0.55];
      fin(b, a, c, tip, (k % 2 ? 1 : -1) * 1.5);
    });
    // the tail ends in a three-point fan
    const tl = bones[tail[4]];
    for (const s of [-1, 0, 1]) fin(tl.id, [s * 0.004, 0.004, tl.L - 0.01], [s * 0.004 - 0.004, -0.004, tl.L - 0.03], [s * 0.05, 0.012, tl.L + 0.07], s ? -s * 1.3 : 1.4, 0.5);
    // a low ridge fin swept back along the skull, where ears would be
    const hb = bones[head];
    fin(head, [0, ridge(hb, 0.12) * 0.9, 0.12], [0, ridge(hb, 0.03), 0.03], [0, ridge(hb, 0.03) + 0.05, -0.04], 1.6, 0.25);
    // three ink eyes a side, in a row down the head, all the same, none with a highlight
    for (const s of SIDE) {
      const wind = (p, q, w) => (s > 0 ? [p, q, w] : [p, w, q]);
      for (let k = 0; k < 3; k++) {
        const z = 0.045 + k * 0.042, x = s * (width(hb, z) * 0.62 + 0.002), y = 0.03 - k * 0.006, h = 0.013 - k * 0.002, l = 0.018 - k * 0.002;
        const eye = [[x, y + h, z], [x + s * 0.004, y, z + l], [x, y - h * 0.8, z], [x + s * 0.004, y, z - l]];
        tri(head, 2, ...wind(eye[0], eye[3], eye[1])); tri(head, 2, ...wind(eye[2], eye[1], eye[3]));
      }
    }
    // the inside of the mouth: a dark fold across the jaw, no teeth
    const jb = bones[jaw];
    sheetTri(jaw, [-width(jb, 0.02) * 0.7, ridge(jb, 0.02) + 0.001, 0.02], [width(jb, 0.02) * 0.7, ridge(jb, 0.02) + 0.001, 0.02], [0, ridge(jb, 0.13) + 0.001, 0.13], -1, 2, 2);
    // claws, three per paw
    for (const lg of legs) {
      const pw = lg.chain[2], pb = bones[pw];
      for (const k of [-1, 0, 1]) sheetTri(pw, [k * 0.014 - 0.005, -0.004, pb.L - 0.005], [k * 0.014 + 0.005, -0.004, pb.L - 0.005], [k * 0.016, -0.012, pb.L + 0.022], -1, 2, 2);
    }

    // ---- buffers: one non-indexed geometry per colour
    const groups = [[], [], []];
    tris.forEach((t2) => groups[t2.m].push(t2));
    const mats = [
      kit.mat(PALETTE.bone, { rough: 0.7, flat: true }),
      kit.mat(shade(PALETTE.blue, 0.45), { rough: 0.75, flat: true }),
      kit.mat(PALETTE.ink, { rough: 0.4, flat: true }),
    ];
    const meshes = groups.map((g, m) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(g.length * 9), 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(g.length * 9), 3).setUsage(THREE.DynamicDrawUsage));
      const me = kit.mesh(geo, mats[m]);
      me.frustumCulled = false;
      packet.add(me);
      return me;
    });

    // the cord: twisted paper, dark with handling, from the beast's neck back to the ring in the box
    const CORD = 9, CR = 0.007;
    const cordPts = Array.from({ length: CORD }, () => new THREE.Vector3());
    const cord = kit.tube(kit.mat(shade(PALETTE.slate, 0.2), { rough: 0.9 }), { segments: 36, radial: 6, radius: () => CR });
    root.add(cord);
    const RING_AT = new THREE.Vector3(0.082, -0.468, -0.605);  // where the ring is when the door has none
    const RING_UP = new THREE.Vector3(0, 0.03, -0.01);
    const ringP = new THREE.Vector3(), lip = new THREE.Vector3(), OV = new THREE.Vector3();
    const ringAt = () => {
      const r = kit.interior && kit.interior.prop && kit.interior.prop('ring');
      return r ? ringP.copy(r.p).add(RING_UP) : ringP.copy(RING_AT);
    };

    // ---- per-frame state, allocated once
    const Mx = bones.map(() => new THREE.Matrix4());      // joint frames
    const D = bones.map(() => new THREE.Matrix4());       // draw frames (with each bone's scale)
    const S = new Float32Array(bones.length), LEN = new Float32Array(bones.length);
    const kB = new Float32Array(bones.length);
    const flapOpen = new Float32Array(flaps.length);
    const C = new THREE.Matrix4(), T = new THREE.Matrix4(), Rm = new THREE.Matrix4(), Sm = new THREE.Matrix4(), PI = new THREE.Matrix4();
    const eu = new THREE.Euler(), q = new THREE.Quaternion(), qL = new THREE.Quaternion(), v = new THREE.Vector3(), e = new THREE.Vector3();
    const hp = new THREE.Vector3(), sc = new THREE.Vector3(), aim = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), Lm = new THREE.Matrix4();
    const VIEW = new THREE.Vector3(0, 0.25, 4.5);         // where it stares: out of the door, at you
    const AIMV = VIEW.clone();                            // and where it stares this frame: at you, by the pointer
    const tmp = new Float32Array(9);
    const legOf = new Map();
    legs.forEach((lg) => lg.chain.forEach((id, k) => legOf.set(id, { lg, k })));
    const A = { bow: 0, rear: 0, stretch: 0, jaw: 0, lock: 0 };

    // a limb's action read with the tip leading: the joint k of n (0 at the root) is `lag` seconds late
    const led = (track, t, k, n, lag) => track(t - lag * (n - 1 - k));
    // mass: every joint of a limb points a little towards where its end was a moment ago, so when the
    // body swings, sinks or is yanked the limbs trail after it, out from the root to the tip.
    // A short record of each joint's end, by time; cleared when time runs back (a replay) or stands still
    const chainK = new Map();
    for (const ids of Object.values(chains)) ids.forEach((id, k) => chainK.set(id, k));
    const DRAG = 0.05, HIST = 48, PULL = 0.75, BEND = 0.6;
    const hist = new Map([...chainK.keys()].map((id) => [id, { t: new Float64Array(HIST), p: new Float32Array(3 * HIST), n: 0, at: 0 }]));
    const eOld = new THREE.Vector3(), eA = new THREE.Vector3(), eB = new THREE.Vector3(), dNow = new THREE.Vector3(), qF = new THREE.Quaternion(), q1 = new THREE.Quaternion();
    const endAgo = (i, t, end, D) => {
      const h = hist.get(i);
      h.at = (h.at + 1) % HIST; h.t[h.at] = t; end.toArray(h.p, 3 * h.at); h.n = Math.min(HIST, h.n + 1);
      const want = t - D;
      for (let b = 0; b < h.n - 1; b++) {
        const j = (h.at - b - 1 + HIST) % HIST, jn = (j + 1) % HIST;
        if (h.t[j] <= want) {
          eA.fromArray(h.p, 3 * j); eB.fromArray(h.p, 3 * jn);
          const span = h.t[jn] - h.t[j];
          return eOld.lerpVectors(eA, eB, span > 1e-6 ? (want - h.t[j]) / span : 1);
        }
      }
      return eOld.fromArray(h.p, 3 * ((h.at - h.n + 1 + HIST) % HIST));
    };
    let histT = -1, trailOn = false;
    const trail = (i, t, qNow, D) => {
      const h = hist.get(i);
      h.at = (h.at + 1) % HIST; h.t[h.at] = t; qNow.toArray(h.q, 4 * h.at); h.n = Math.min(HIST, h.n + 1);
      const want = t - D;
      for (let b = 0; b < h.n - 1; b++) {
        const j = (h.at - b - 1 + HIST) % HIST, jn = (j + 1) % HIST;
        if (h.t[j] <= want) {
          qD.fromArray(h.q, 4 * j); qE.fromArray(h.q, 4 * jn);
          const span = h.t[jn] - h.t[j];
          return qNow.copy(qD).slerp(qE, span > 1e-6 ? (want - h.t[j]) / span : 1);
        }
      }
      return qNow.fromArray(h.q, 4 * ((h.at - h.n + 1 + HIST) % HIST));
    };

    // pose the beast in its own frame; fills Mx (joints), D (draw), S, LEN for beast bones
    const poseBeast = (t, live, out) => {
      for (const bb of beastBones) {
        const i = bb.id, kk = kB[i], on = live * kk;
        const tb = t - bb.late;                               // this joint's own clock, behind the tip
        const bow = bowT(tb) * live * bb.k[0], rear = rearT(tb) * live * bb.k[1];
        let rx = lerp(bb.fold[0], bb.stand[0] + bow * bb.bow[0] + rear * bb.rear[0], kk);
        let ry = lerp(bb.fold[1], bb.stand[1] + bow * bb.bow[1] + rear * bb.rear[1], kk);
        let rz = lerp(bb.fold[2], bb.stand[2] + bow * bb.bow[2] + rear * bb.rear[2], kk);
        if (bb.tail) {
          // a real progressive curl, more at every joint towards the tip, the tip moving first
          const n = bb.tail, f = n / 5;
          rx += (-0.12 - 0.2 * f) * led(curlT, t, n - 1, 5, 0.035) * on;
          ry += 0.36 * f * led(wrapT, t, n - 1, 5, 0.05) * on;
        }
        if (i === neck1 || i === neck2) ry += 0.2 * searchT(tb) * on;
        if (i === chest) rx += 0.03 * (M.heave(t, 231, 2.6) - 0.5) * on;   // breath, on the smooth layer
        if (i === jaw) rx += 0.75 * A.jaw * kk;
        const lgk = legOf.get(i);
        if (lgk) {
          const { lg, k } = lgk;
          if (lg.fore && lg.s < 0) rz += [0.45, 0.35, 0.3][k] * led(sweepT, t, k, 3, 0.04) * on;
          else if (lg.fore) rx += [0.1, 0.3, 0.45][k] * Math.sin(2 * Math.PI * (t - 1.88 + 0.03 * k) / 0.2) * env(t, 1.88, 2.4) * on;
          else if (lg.s < 0) rx += [0.3, 0.75, 0.6][k] * led(clenchT, t, k, 3, 0.04) * on;
          else rz -= [0.2, 0.3, 0.2][k] * led(feelT, t, k, 3, 0.05) * on;
          if (lg.fore && lg.s < 0) {
            // reaching out at you: raised from the shoulder, the forearm and paw straightened, tip first
            const r = led(reachT, t, k, 3, 0.06) * on;
            rx += [-0.6, -0.3, 0.5][k] * r;
          } else if (lg.fore) {
            // curled up under the chest, bending more at each joint
            const c = led(curlLegT, t, k, 3, 0.05) * on;
            rx += [-0.55, 1.5, 1.25][k] * c;
          } else if (lg.s < 0) {
            // skids back on the sheet as it is yanked
            rx += [0.35, -0.2, -0.1][k] * led(skidT, t, k, 3, 0.03) * on;
          } else {
            // lifts its paw and sets it down, testing the sheet
            rx += [-0.4, 0.6, 0.4][k] * led(testT, t, k, 3, 0.04) * on;
          }
        }
        S[i] = lerp(0.14, 1, kk);
        LEN[i] = 1 + (i === neck0 || i === neck1 || i === neck2 ? 0.2 * bow + 0.28 * rear + 0.3 * stretchT(tb) * live : 0) + (bb.tail ? 0.15 * bow : 0);
        if (lgk) LEN[i] += LEG_LEN[`${lgk.lg.fore ? 'fore' : 'hind'}${lgk.lg.s}`](tb) * on;
        eu.set(rx, ry, rz);
        q.setFromEuler(eu);
        if (bb.parent < 0) Mx[i].copy(out);
        else {
          const p = bb.parent;
          v.set(bb.off[0] * S[p], bb.off[1] * S[p], bb.off[2] * S[p] * LEN[p]);
          Mx[i].copy(Mx[p]).multiply(T.makeTranslation(v.x, v.y, v.z));
        }
        Mx[i].multiply(Rm.makeRotationFromQuaternion(q));
        const ck = chainK.get(i);
        if (trailOn && ck !== undefined) {
          const w = live * (0.35 + 0.65 * kk);   // a limb still folded on the body trails a little as it grows
          // where this joint's end would be now, and where it was DRAG ago: turn part of the way back to it
          Mx[i].decompose(hp, q, sc);
          eB.set(0, 0, bones[i].L * LEN[i]).applyMatrix4(Mx[i]);
          dNow.subVectors(eB, hp).normalize();
          endAgo(i, t, eB, bb.tail ? 0.6 * DRAG : DRAG);
          eOld.sub(hp).normalize();
          qF.setFromUnitVectors(dNow, eOld);
          const ang = 2 * Math.acos(Math.min(1, Math.abs(qF.w)));
          q1.identity().slerp(qF, PULL * w * Math.min(1, BEND / Math.max(1e-6, ang)));
          q.premultiply(q1);
          Mx[i].compose(hp, q, sc);
        }
        if (i === head && A.lock > 0) {
          // the head keeps its aim on the viewer whatever the body does: fixed attention
          Mx[i].decompose(hp, q, sc);
          aim.copy(AIMV).applyMatrix4(PI);
          Lm.lookAt(aim, hp, up);
          qL.setFromRotationMatrix(Lm);
          q.slerp(qL, A.lock);
          Mx[i].compose(hp, q, sc);
        }
        D[i].copy(Mx[i]).multiply(Sm.makeScale(S[i], S[i], S[i] * LEN[i]));
      }
    };

    // find how high the pelvis stands so the paws meet the sheet
    kB.fill(1);
    poseBeast(0, 0, new THREE.Matrix4());
    let minY = 0;
    for (const t2 of tris) {
      const bb = bones[t2.b];
      if (bb.kind !== 'beast') continue;
      for (let j = 0; j < 3; j++) { v.fromArray(t2.v, j * 3).applyMatrix4(D[t2.b]); minY = Math.min(minY, v.y); }
    }
    const HIP = -minY;

    const hingeRot = (out, pivot, axis, angle) => {
      T.makeTranslation(pivot[0], pivot[1], pivot[2]);
      Rm.makeRotationAxis(e.set(axis[0], axis[1], axis[2]), angle);
      out.copy(T).multiply(Rm).multiply(Sm.makeTranslation(-pivot[0], -pivot[1], -pivot[2]));
    };

    // ---- the parts, for the motion lab and tools/motion/: probes in horror units with their thickness
    const pr = new THREE.Vector3();
    const cur = { k: 1, beast: 0 };
    const at = (i, z, r) => { pr.set(0, 0, z).applyMatrix4(D[i]).applyMatrix4(packet.matrix); return [pr.x, pr.y, pr.z, r]; };
    const rad = (i, r) => r * cur.beast * kB[i];   // a bone still folded flat in the sheet has no thickness
    const chain = (ids) => [...ids.flatMap((i) => [at(i, 0, rad(i, bones[i].prof[1])), at(i, bones[i].L * 0.5, rad(i, bones[i].prof[3]))]), at(ids[ids.length - 1], bones[ids[ids.length - 1]].L, rad(ids[ids.length - 1], 0.008))];
    let probe = {};
    root.userData.probe = () => probe;
    root.userData.parts = [
      { name: 'sheet', objects: meshes, probe: () => [at(baseBone, 0, 0.12 * cur.k), ...[0, 2].map((k) => { const pb = bones[petalBones[k]]; pr.fromArray(pb.apex).applyMatrix4(D[pb.id]).applyMatrix4(packet.matrix); return [pr.x, pr.y, pr.z, 0.03 * cur.k]; })] },
      { name: 'body', group: 'beast', objects: [meshes[0], meshes[1]], probe: () => [at(pelvis, 0.1, rad(pelvis, 0.1)), at(chest, 0.11, rad(chest, 0.12))] },
      { name: 'neck', group: 'beast', objects: [meshes[0], meshes[1], meshes[2]], probe: () => chain([neck0, neck1, neck2, head]) },
      { name: 'tail', group: 'beast', objects: [meshes[0], meshes[1]], probe: () => chain(tail) },
      ...legs.map((lg) => ({ name: `${lg.fore ? 'fore' : 'hind'} ${lg.s < 0 ? 'left' : 'right'}`, group: 'beast', objects: [meshes[0], meshes[1]], probe: () => chain(lg.chain) })),
      { name: 'cord', objects: [cord], probe: () => [0, 4, 8].map((k) => [cordPts[k].x, cordPts[k].y, cordPts[k].z, CR]) },
    ];

    // It watches you (s.pointerNow): once the head has locked on, it stares out at you on the side of the
    // pointer, holds, and re-aims in a three-frame cut when the pointer has moved far enough and the hold
    // is up; without a pointer it stares straight out.
    const pAim = { x0: 0, y0: 0, x1: 0, y1: 0, at: -1e9, hold: 0, t: -1e9, n: 0 };
    const pAimAt = (t) => { const k = Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3); return [lerp(pAim.x0, pAim.x1, k), lerp(pAim.y0, pAim.y1, k)]; };
    const pointerAim = (s, t) => {
      if (t < pAim.t) { pAim.x0 = pAim.y0 = pAim.x1 = pAim.y1 = 0; pAim.at = -1e9; }
      pAim.t = t;
      const pt = s.pointerNow;
      const wx = pt ? Math.max(-1.8, Math.min(1.8, pt.x * 3.2)) : 0, wy = pt ? Math.max(-1.4, Math.min(1.4, pt.y * 3.2)) : 0;
      const far = Math.abs(wx - pAim.x1) + Math.abs(wy - pAim.y1);
      if (t > LOCK && far > 0.15 && (t - pAim.at > pAim.hold || (!pt && far > 0.5))) {
        [pAim.x0, pAim.y0] = pAimAt(t);
        pAim.x1 = wx; pAim.y1 = wy; pAim.at = t; pAim.n++;
        pAim.hold = 0.28 + 0.3 * M.hash(pAim.n, 53);
      }
      return pAimAt(t);
    };

    // woken (look): the packet leans a few degrees to the pointer, its top corner lifts a crack and the
    // head looks out from under it at the pointer. W is set by look; H is what was on screen at the
    // last static frame, which a replay eases out of.
    const PEEK_PETAL = 3, PEEK_AT = [0.0, 0.09, -0.24], PEEK_S = 1.0;
    const W = { yaw: 0, pitch: 0, lid: 0, peek: 0, ay: 0, ap: 0, jaw: 0 };
    const H = { ...W };
    const E = { ...W };
    const aimW = kit.follow({ hold: 0.5, cut: 0.7, rate: 0.9 });
    const hq = new THREE.Quaternion(), hs = new THREE.Vector3(), hq2 = new THREE.Quaternion(), hp2 = new THREE.Vector3(), hs2 = new THREE.Vector3();
    const peekHead = (k) => {
      // the head out under the lifted corner, at its own size, turned towards where it looks
      hp2.fromArray(PEEK_AT);
      v.copy(hp2).applyMatrix4(packet.matrix);
      const cy = Math.cos(E.ap);
      aim.set(v.x + Math.sin(E.ay) * cy, v.y + Math.sin(E.ap), v.z + Math.cos(E.ay) * cy).applyMatrix4(PI);
      Lm.lookAt(aim, hp2, up);
      hq2.setFromRotationMatrix(Lm);
      hs2.setScalar(PEEK_S);
      Mx[head].decompose(hp, hq, hs);
      hp.lerp(hp2, k); hq.slerp(hq2, k); hs.lerp(hs2, k);
      Mx[head].compose(hp, hq, hs);
      S[head] = lerp(S[head], 1, k); LEN[head] = lerp(LEN[head], 1, k);
      D[head].copy(Mx[head]).multiply(Sm.makeScale(S[head], S[head], S[head] * LEN[head]));
      const jb = bones[jaw];
      v.set(jb.off[0] * S[head], jb.off[1] * S[head], jb.off[2] * S[head] * LEN[head]);
      Mx[jaw].copy(Mx[head]).multiply(T.makeTranslation(v.x, v.y, v.z)).multiply(Rm.makeRotationX(lerp(jb.stand[0] + 0.75 * A.jaw, jb.stand[0] + 0.5 * E.jaw, k)));
      S[jaw] = lerp(S[jaw], 1, k);
      D[jaw].copy(Mx[jaw]).multiply(Sm.makeScale(S[jaw], S[jaw], S[jaw]));
      kB[head] = Math.max(kB[head], k); kB[jaw] = Math.max(kB[jaw], k);
    };

    const pose = (s) => {
      const stat = s.settle >= 1 || s.phase === 'static';
      const t = stat ? 0 : s.t;
      const st = stat ? 1 : s.settle;
      // the woken offsets: set by look in the static form; on a replay, what was on screen, easing out
      const fs = stat ? 0 : (s.fromStatic || 0);
      for (const key in E) E[key] = stat ? W[key] : H[key] * fs;
      const fold = (a, b, how = 'smooth') => M.ease[how]((st - a) / (b - a));
      const kC = 1 - fold(0.28, 0.6, 'smooth');                        // the beast shrinks back in
      for (const bb of beastBones) {
        const o = 0.025 * (maxDepth - bb.depth) + (SET_AT[bb.limb] || 0);  // tips fold first, limb by limb
        const slow = bb.limb === 'tail' || bb.limb === 'hind-1';          // these two uncoil, the rest spring out
        kB[bb.id] = (slow ? M.ease.smooth((t - bb.at + 0.1) / 0.45) : M.ease.lunge((t - bb.at) / UNF)) * (1 - fold(o, o + 0.12, 'strike'));
      }
      const reel = fold(0.45, 1, 'creep');                                // the cord reels the packet back in
      const live = 1 - fold(0, 0.22, 'smooth');

      // the packet: creeping to the lip at an even speed, then pulled out and stopped dead
      const a1 = M.ease.creep(t / OUT0);
      const a2 = M.ease.strike((t - OUT0) / (OUT1 - OUT0));
      const P = a2 > 0 ? pkLerp(PK[1], PK[2], a2, pkA) : pkLerp(PK[0], PK[1], a1, pkA);
      // hanging in the air, on the smooth layer
      const hov = clamp01((t - STILL) / 0.4) * live;
      for (let i = 0; i < 4; i++) {
        const k = clamp01((t - PETAL[i]) / 0.3), j = Math.sin(Math.PI * Math.sqrt(k)) * (1 - k) * live;
        P.p[1] -= 0.012 * j; P.r[i % 2 ? 2 : 0] += (i < 2 ? 0.03 : -0.03) * j;
      }
      P.p[1] += 0.016 * (M.heave(t, 250, 3.1) - 0.5) * hov;
      P.r[0] += 0.03 * (M.heave(t, 251, 3.7) - 0.5) * hov;
      P.r[2] += 0.025 * (M.heave(t, 252, 2.9) - 0.5) * hov;
      // reeled in: back past the lip first, then to the back wall
      if (reel > 0) {
        if (reel < 0.6) pkLerp(P, PK[1], reel / 0.6, pkB); else pkLerp(PK[1], PK[0], (reel - 0.6) / 0.4, pkB);
        pkLerp(pkB, pkB, 0, P);
      }
      packet.position.fromArray(P.p);
      packet.rotation.set(P.r[0] - E.pitch, P.r[1] + E.yaw, P.r[2]);
      packet.scale.setScalar(P.s);
      // in the box, the folded packet is shoved by the boards as they fold, and leans on them
      let press = 0;
      // (the static form is the same reeled-in packet, so it is kept out the same way: no jump either side)
      if (kit.fold && (stat || (t < 0.75 && a2 < 0.5) || reel > 0)) {
        const r = 0.3 * P.s / 0.6;
        v.copy(packet.position);
        kit.keepOut(v, r, 0);
        press = Math.min(1, v.distanceTo(packet.position) / 0.03);
        if (press > 0) {
          packet.position.copy(v);
          pr.set(kit.fold.x1, v.y, Math.min(kit.fold.z1, Math.max(kit.fold.z0, v.z)));
          if (s.dt > 0) kit.touch(pr, 0.25 + 0.6 * press);
        }
      }
      packet.updateMatrix();
      PI.copy(packet.matrix).invert();

      // the sheet: base, and corners snapped open one at a time
      Mx[baseBone].identity(); D[baseBone].identity();
      for (const pi of petalBones) {
        const pb = bones[pi];
        const o = M.snap(t, PETAL[pb.i], 0.04, 2) * (1 - fold(0.3 + 0.04 * pb.i, 0.38 + 0.04 * pb.i, 'strike'));
        hingeRot(D[pi], pb.hinge.m, pb.hinge.e, lerp(pb.closed, 0.2 + 0.06 * (pb.i % 2), o) + 0.05 * (M.heave(t, 260 + pb.i, 2.2) - 0.5) * o * hov - (pb.i === PEEK_PETAL ? E.lid * (1 - o) : 0));
      }

      // the beast: unfolds and grows, bows, rears, is caught by the cord, strains
      // the body's own clock is the latest: the head and the tips have already gone
      const tB = t - bones[pelvis].late;
      A.bow = bowT(tB) * live; A.rear = rearT(tB) * live; A.stretch = stretchT(tB) * live; A.jaw = jawT(t) * live;
      A.lock = M.ease.lunge((t - LOCK) / 0.07) * kC;
      const [ox, oy] = stat ? [0, 0] : pointerAim(s, t);
      AIMV.set(VIEW.x + ox, VIEW.y + oy, VIEW.z);
      const grow = M.ease.jhk((t - 1.3) / 0.45) * kC;
      const cs = lerp(0.18, 1.0, grow);
      const yaw = -Math.PI / 2 + 0.38 + A.rear * 0.35 - A.bow * 0.1;
      C.makeTranslation(0.02, 0.003 + HIP * cs * (1 - 0.2 * A.bow), -0.04);
      C.multiply(Rm.makeRotationY(yaw)).multiply(Sm.makeScale(cs, cs, cs)).multiply(T.makeTranslation(0, 0, -0.2));
      // the trail runs only while the performance runs forward; anything else starts it afresh
      if (stat || t < histT || t - histT > 0.25) for (const h of hist.values()) h.n = 0;
      trailOn = !stat && live > 0;
      if (trailOn) histT = t;
      poseBeast(t, live, C);
      if (E.peek > 0) peekHead(E.peek);
      cur.k = P.s; cur.beast = cs * P.s;

      // fins flip up on their creases with their bone, and flare as it rears and strains
      for (let f = 0; f < flaps.length; f++) {
        const fl = flaps[f];
        flapOpen[f] = kB[fl.b] - A.rear * fl.flare * 0.5 - A.stretch * fl.flare * 0.4;
      }

      // the cord: from the ring to the neck, slack until the rear takes it up, then dead straight
      ringAt();
      v.set(0, 0, 0).applyMatrix4(Mx[neck0]).applyMatrix4(packet.matrix);
      const d = v.distanceTo(ringP), taut = tautT(t) * live;
      // on a replay it starts from the static form's sag, so the cord does not drop on the first frame
      const sag = stat ? 0.04 : lerp((0.05 + 0.13 * Math.min(1, d)) * (1 - taut) * (1 - 0.6 * reel), 0.04, fs);
      // where the straight run would cut the lower lip of the opening, the cord drags over it instead:
      // ring to the lip along the floor, then the lip to the neck, each run with its own sag
      const fz = ringP.z / Math.min(-1e-6, ringP.z - v.z), lipY = -kit.cavity.h / 2 + 2 * CR;
      // the two runs blend over a band above the lip, so the cord never jumps from one to the other
      const clear = lerp(ringP.y, v.y, fz) - sag * 4 * fz * (1 - fz) - (lipY + 0.02);
      const over = v.z > 0 ? M.ease.smooth(1 - clear / 0.24) * clamp01(v.z / 0.15) : 0;
      lip.set(lerp(ringP.x, v.x, Math.min(1, fz)), lipY, 1.5 * CR);
      const m = 3;                                                       // points on the floor run
      for (let k = 0; k < CORD; k++) {
        const u = k / (CORD - 1);
        cordPts[k].lerpVectors(ringP, v, u);
        cordPts[k].y -= sag * 4 * u * (1 - u);
        if (over > 0) {
          if (k <= m) OV.lerpVectors(ringP, lip, k / m);
          else { const w = (k - m) / (CORD - 1 - m); OV.lerpVectors(lip, v, w); OV.y -= sag * 4 * w * (1 - w); }
          cordPts[k].lerp(OV, over);
        }
        if (k > 0 && k < CORD - 1) kit.keepOut(cordPts[k], 1.5 * CR);
      }
      cord.setPoints(cordPts);

      if (stat) Object.assign(H, W);
      return { t, st, stat, live, a1, a2, reel, press, taut };
    };

    const writeTris = () => {
      for (let m = 0; m < 3; m++) {
        const pos = meshes[m].geometry.attributes.position.array, nor = meshes[m].geometry.attributes.normal.array;
        let w = 0;
        for (const t2 of groups[m]) {
          const src = t2.v;
          for (let j = 0; j < 9; j++) tmp[j] = src[j];
          if (t2.flap >= 0) {
            // rotate the tip about the hinge line a→c by the fold still left
            const fl = flaps[t2.flap], ang = fl.fold * (1 - flapOpen[t2.flap]);
            if (ang !== 0) {
              const ax = fl.c[0] - fl.a[0], ay = fl.c[1] - fl.a[1], az = fl.c[2] - fl.a[2], il = 1 / Math.hypot(ax, ay, az);
              const kx = ax * il, ky = ay * il, kz = az * il, co = Math.cos(ang), si = Math.sin(ang);
              for (let j = 0; j < 9; j += 3) {
                const px = tmp[j] - fl.a[0], py = tmp[j + 1] - fl.a[1], pz = tmp[j + 2] - fl.a[2];
                const dot = kx * px + ky * py + kz * pz;
                tmp[j] = fl.a[0] + px * co + (ky * pz - kz * py) * si + kx * dot * (1 - co);
                tmp[j + 1] = fl.a[1] + py * co + (kz * px - kx * pz) * si + ky * dot * (1 - co);
                tmp[j + 2] = fl.a[2] + pz * co + (kx * py - ky * px) * si + kz * dot * (1 - co);
              }
            }
          }
          const me = D[t2.b].elements;
          for (let j = 0; j < 9; j += 3) {
            const x = tmp[j], y = tmp[j + 1], z = tmp[j + 2];
            pos[w + j] = me[0] * x + me[4] * y + me[8] * z + me[12];
            pos[w + j + 1] = me[1] * x + me[5] * y + me[9] * z + me[13];
            pos[w + j + 2] = me[2] * x + me[6] * y + me[10] * z + me[14];
          }
          const ux = pos[w + 3] - pos[w], uy = pos[w + 4] - pos[w + 1], uz = pos[w + 5] - pos[w + 2];
          const vx = pos[w + 6] - pos[w], vy = pos[w + 7] - pos[w + 1], vz = pos[w + 8] - pos[w + 2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
          for (let j = 0; j < 9; j += 3) { nor[w + j] = nx; nor[w + j + 1] = ny; nor[w + j + 2] = nz; }
          w += 9;
        }
        meshes[m].geometry.attributes.position.needsUpdate = true;
        meshes[m].geometry.attributes.normal.needsUpdate = true;
      }
    };

    const woke = { lid: 0, jaw: 0 };
    const heard = { aimN: 0, minor: -1, t: -1, st: 0, win: [], last: -1e9, prev: {}, step: {}, ema: {}, lastP: {}, reel: 0 };
    const BULK = [0.5, 0.7, 0.3, 0.2, 0.15, 0.15, 0.15, 0.15, 0.2];   // sheet, body, neck, tail, legs, cord

    const api = {
      root,
      update(s) {
        const P = pose(s);
        writeTris();
        const { t, st, stat } = P;
        probe = { a1: P.a1, a2: P.a2, reel: P.reel, press: P.press, taut: P.taut, bow: A.bow, rear: A.rear, lock: A.lock };

        // the ring in the box answers the cord: jerked up when it goes taut, rattled while it strains
        if (!stat && kit.interior && P.taut > 0 && s.dt > 0) kit.interior.touch(ringP, t < TAUT + 0.12 ? 1 : 0.4, 0.02);

        // Sound: once per change, on the frame it happens; never from the static pose or a replay
        if (t < heard.t) Object.assign(heard, { win: [], last: -1e9, prev: {}, step: {}, ema: {}, lastP: {}, reel: 0, st: 0 });
        const sound = !stat && st < 1 && s.dt > 0 && t > heard.t;
        const parts = root.userData.parts;
        // how far each part moved this frame, against its recent pace
        if (!stat) {
          parts.forEach((pt, n) => {
            const pts = pt.probe().map((x) => x.slice()), o = heard.prev[n];
            let d = 0;
            if (o) for (let j = 0; j < pts.length; j++) d = Math.max(d, Math.hypot(pts[j][0] - o[j][0], pts[j][1] - o[j][1], pts[j][2] - o[j][2]));
            heard.ema[n] = heard.step[n] === undefined ? d : lerp(heard.ema[n], heard.step[n], 0.25);
            heard.step[n] = d; heard.prev[n] = pts;
          });
        }
        if (sound) {
          const crossed = (x) => heard.t < x && t >= x;
          if (t < heard.t) heard.minor = -1;   // a replay: time ran back
          heard.win = heard.win.filter((x) => t - x < 1);
          const say = (name, o) => { if (name !== 'scrape') { if (heard.win.length >= 6) return; heard.win.push(t); heard.last = t; } kit.cue(name, o); };
          const pc = packet.position;
          if (st === 0 && P.a1 > 0 && P.a2 === 0 && pc.z < 0) say('scrape', { p: pc, strength: 0.1, bulk: 0.6 });
          // the head's stepped turns after you: a dry click of paper, not more than four a second
          if (pAim.n !== heard.aimN && t - heard.minor > 0.25) { heard.minor = t; say('tick', { p: pc, strength: 0.18, bulk: 0.05 }); }
          if (crossed(0.74)) say('snap', { p: pc, strength: 0.45, bulk: 0.7 });   // torn off the lip
          if (crossed(OUT1)) say('thud', { p: pc, strength: 0.55, bulk: 0.8 });
          PETAL.forEach((x, i) => { if (crossed(x)) say('snap', { p: pc, strength: 0.4 - 0.04 * i, bulk: 0.4 }); });
          if (crossed(BODY)) say('snap', { p: pc, strength: 0.55, bulk: 0.6 });
          for (const [name, ids] of Object.entries(chains)) {
            const r = bones[ids[0]];
            if (name !== 'tail' && name !== 'hind-1' && crossed(r.at)) say('tick', { p: pc, strength: 0.25 + 0.1 * (ids.length > 3), bulk: name === 'tail' || name === 'neck' ? 0.3 : 0.2 });
          }
          if (crossed(2.9)) say('tick', { p: pc, strength: 0.25, bulk: 0.2 });   // the hind foot set back down
          if (crossed(LOCK)) say('snap', { p: pc, strength: 0.5, bulk: 0.3 });
          if (crossed(2.25)) say('creak', { p: pc, strength: 0.3, bulk: 0.6 });
          if (crossed(TAUT)) { say('snap', { p: pc, strength: 1, bulk: 0.8 }); say('creak', { p: ringP, strength: 0.6, bulk: 0.3 }); }
          if (crossed(3.3) || crossed(3.62)) say('tick', { p: pc, strength: 0.3, bulk: 0.2 });
          if (crossed(4.05)) say('creak', { p: ringP, strength: 0.3, bulk: 0.3 });
          // any part that jumps against its own recent pace is heard on that frame, scaled by its bulk
          parts.forEach((pt, n) => {
            const d = heard.step[n] || 0, ema = heard.ema[n] ?? d;
            if (t > 0.1 && d > 0.012 && d > 4 * ema && t - (heard.lastP[n] ?? -1) > 0.15 && t - heard.last > 0.05) {
              heard.last = heard.lastP[n] = t;
              const q0 = heard.prev[n][heard.prev[n].length - 1];
              say(BULK[n] > 0.4 ? 'snap' : 'tick', { p: { x: q0[0], y: q0[1], z: q0[2] }, strength: Math.min(0.6, 0.15 + d * 4), bulk: BULK[n] });
            }
          });
          // folding back in, and reeled across the floor of the box
          if (st > 0 && heard.st === 0) say('tick', { p: pc, strength: 0.3, bulk: 0.3 });
          if (st >= 0.3 && heard.st < 0.3) say('snap', { p: pc, strength: 0.3, bulk: 0.4 });
          if (P.reel > heard.reel && P.reel < 1 && pc.z < 0) say('scrape', { p: pc, strength: 0.12, bulk: 0.6 });
          if (P.reel >= 0.6 && heard.reel < 0.6) say('thud', { p: pc, strength: 0.25, bulk: 0.6 });
        }
        if (!stat) {
          heard.t = t; heard.st = st; heard.reel = P.reel; heard.aimN = pAim.n;
        }
      },
      look(s) {
        // woken: the packet leans to the pointer, the top corner lifts a crack and the head looks out at it
        const pt = s.pointer, c = PK[0].p;
        const g = aimW.update(Math.max(-0.6, Math.min(0.6, Math.atan2(pt.x - c[0], 1.1))), Math.max(-0.45, Math.min(0.45, Math.atan2(pt.y - c[1], 1.1))), s);
        W.yaw = g.yaw * 0.12; W.pitch = g.pitch * 0.1;
        W.lid = 1.5 * M.ease.smooth(s.wake / 0.7);
        W.peek = M.ease.smooth((s.wake - 0.25) / 0.6);
        W.ay = g.yaw * 1.3; W.ap = g.pitch * 1.3;
        W.jaw = M.ease.smooth((s.wake - 0.6) / 0.4);
        api.update({ ...s, phase: 'static', settle: 1, t: 0, dt: 0 });
        // heard once each waking: the corner unsticks, then the jaw parts
        const cue = s.cue || kit.cue;
        if (W.lid > 0.1 && woke.lid <= 0.1) cue('creak', { p: packet.position, strength: 0.35, bulk: 0.3 });
        if (W.jaw > 0.3 && woke.jaw <= 0.3) cue('snap', { p: packet.position, strength: 0.4, bulk: 0.15 });
        woke.lid = W.lid; woke.jaw = W.jaw;
        for (const key in W) W[key] = 0;
      },
    };
    return api;
  },
};
