/* Day 22: the fold beast. A folded paper packet slides out of the door and its four corners fall
 * open into a flat sheet. On it a paper beast unfolds, joint by joint from the spine outwards:
 * diamond-section body and legs snapping straight, a crest of fins and two ears flipping up on
 * their creases. It stretches like a dog, chest down and tail high, then rears with its neck drawn
 * long towards you and its jaw open on a dark inside. Paper white outside, purple on the reverse.
 * Static form: the packet folded shut again, leaning against the back of the cavity. */

export default {
  name: 'The fold beast',
  presentFor: 4.6,

  build(kit) {
    const { THREE, PALETTE, ease, clamp01, lerp, smooth } = kit;
    const r = kit.rng(2222);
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
    const jaw = B_(head, [0, -0.048, 0.014], 0.165, [0.038, 0.014, 0.034, 0.017, 0.009, 0.007], [0.12, 0, 0], { rear: [0.62, 0, 0], fold: [0, 0, 0], capB: 0.01, capF: 0.01 });
    const legs = [];
    for (const s of SIDE) {
      const up = B_(chest, [s * 0.08, -0.07, 0.13], 0.15, [0.035, 0.045, 0.03, 0.038, 0.025, 0.03], [1.62, 0, s * 0.05], { bow: [-1.15, 0, 0], rear: [-1.0, 0, -s * 0.15], fold: [0.1, 0, 0] });
      const lo = B_(up, [0, 0, 0.15], 0.14, [0.026, 0.028, 0.022, 0.024, 0.02, 0.02], [-0.12, 0, 0], { bow: [-0.25, 0, 0], rear: [1.1, 0, 0], fold: [2.6, 0, 0] });
      const paw = B_(lo, [0, 0, 0.14], 0.065, [0.026, 0.012, 0.03, 0.012, 0.012, 0.006], [-1.45, 0, 0], { bow: [0.2, 0, 0], rear: [0.6, 0, 0], fold: [-2.4, 0, 0], capB: 0.012, capF: 0.01 });
      const th = B_(pelvis, [s * 0.085, -0.02, 0.05], 0.16, [0.045, 0.06, 0.04, 0.05, 0.025, 0.03], [1.05, 0, 0], { bow: [-0.25, 0, 0], rear: [0.45, 0, 0], fold: [-0.2, 0, 0] });
      const sh = B_(th, [0, 0, 0.16], 0.15, [0.024, 0.028, 0.02, 0.024, 0.018, 0.02], [1.12, 0, 0], { bow: [-0.1, 0, 0], rear: [0.1, 0, 0], fold: [2.8, 0, 0] });
      const hp = B_(sh, [0, 0, 0.15], 0.065, [0.026, 0.012, 0.03, 0.012, 0.012, 0.006], [-2.12, 0, 0], { bow: [0.2, 0, 0], rear: [-0.5, 0, 0], fold: [-2.4, 0, 0], capB: 0.012, capF: 0.01 });
      legs.push(paw, hp);
    }
    const tail = [];
    let tp = pelvis, toff = [0, 0.045, 0];
    [[0.12, 0.045, 0.05], [0.11, 0.036, 0.042], [0.1, 0.028, 0.034], [0.09, 0.02, 0.026], [0.08, 0.013, 0.018]].forEach(([L, w, h], i) => {
      const id = B_(tp, toff, L, [w, h, w * 0.95, h * 0.95, w * 0.75, h * 0.75], i === 0 ? [0.55, Math.PI, 0] : [-0.22, 0, 0], { bow: [i === 0 ? 0.55 : -0.1, 0, 0], rear: [i === 0 ? -0.45 : 0.12, 0, 0], fold: [i === 0 ? 0.55 : -1.4, i === 0 ? Math.PI : 0, 0], tail: i + 1, capB: 0.01, capF: i === 4 ? 0.03 : 0.01 });
      tail.push(id); tp = id; toff = [0, 0, L];
    });
    const beastBones = bones.filter((b) => b.kind === 'beast');
    const maxDepth = Math.max(...beastBones.map((b) => b.depth));

    // ---- triangles: [bone, mesh (0 paper, 1 purple, 2 ink), 9 rest coords, flap index or -1]
    const tris = [];
    const flaps = [];
    const tri = (b, m, a, c, d, flap = -1) => tris.push({ b, m, v: [...a, ...c, ...d], flap });
    const ridge = (bb, z) => { const [, h0, , hm, , h1] = bb.prof; const zm = bb.L * 0.45; return z < zm ? lerp(h0, hm, z / zm) : lerp(hm, h1, (z - zm) / (bb.L - zm)); };
    const width = (bb, z) => { const [w0, , wm, , w1] = bb.prof; const zm = bb.L * 0.45; return z < zm ? lerp(w0, wm, z / zm) : lerp(wm, w1, (z - zm) / (bb.L - zm)); };

    // a diamond-section spindle for each beast bone, its back facets paper and its belly purple
    for (const bb of beastBones) {
      const [w0, h0, wm, hm, w1, h1] = bb.prof, L = bb.L;
      const rings = [[w0, h0, 0], [wm, hm, L * 0.45], [w1, h1, L]].map(([w, h, z]) => [[0, h, z], [w, 0, z], [0, -h, z], [-w, 0, z]]);
      const back = [0, 0, -bb.capB], front = [0, 0, L + bb.capF];
      const add = (a, c, d, zc) => {
        // outward winding: flip if the normal points at the bone's axis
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

    // two-sided flat pieces: paper on the side the normal faces, purple behind
    const sheetTri = (b, a, c, d, flap = -1, front = 0, backM = 1) => { tri(b, front, a, c, d, flap); tri(b, backM, a, d, c, flap); };
    // a fin hinged on two points, its tip folding about the hinge
    const fin = (b, a, c, tip, fold, delay, flare = 0.35) => { const f = flaps.length; flaps.push({ b, a, c, fold, delay, flare }); sheetTri(b, a, c, tip, f); };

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
    });

    // crest fins along the back and tail, ears, teeth, eyes, claws
    const crest = [[pelvis, 0.03, 0.12, 0.07], [pelvis, 0.12, 0.2, 0.06], [chest, 0.02, 0.1, 0.075], [chest, 0.1, 0.18, 0.06], [neck0, 0.02, 0.1, 0.05], [neck1, 0.02, 0.1, 0.045], [neck2, 0.01, 0.08, 0.04]];
    tail.slice(0, 4).forEach((tb, i) => crest.push([tb, 0.015, bones[tb].L - 0.01, 0.05 - i * 0.008]));
    crest.forEach(([b, z0, z1, h], k) => {
      const bb = bones[b], back = bb.tail ? 1 : 1;
      const a = [0, ridge(bb, z1), z1], c = [0, ridge(bb, z0), z0], tip = [0, Math.max(ridge(bb, z0), ridge(bb, z1)) + h, z0 - h * 0.55 * back];
      fin(b, a, c, tip, (k % 2 ? 1 : -1) * 1.5, 0.05 + 0.03 * (k % 3));
    });
    // the tail ends in a three-point fan
    const tl = bones[tail[4]];
    for (const s of [-1, 0, 1]) fin(tl.id, [s * 0.004, 0.004, tl.L - 0.01], [s * 0.004 - 0.004, -0.004, tl.L - 0.03], [s * 0.05, 0.012, tl.L + 0.07], s ? -s * 1.3 : 1.4, 0.1 + Math.abs(s) * 0.05, 0.5);
    const hb = bones[head];
    for (const s of SIDE) {
      // ears
      fin(head, [s * 0.012, ridge(hb, 0.02) * 0.92, 0.02], [s * 0.034, ridge(hb, 0.02) * 0.45, 0.05], [s * 0.06, 0.12, -0.03], s * 1.7, 0.12, 0.25);
      // eyes: an ink diamond on each side of the head, with a paper glint
      const z = 0.075, x = s * (width(hb, z) * (1 - 0.0) + 0.002) * 0.62, y = 0.026;
      const eye = [[x, y + 0.02, z], [x + s * 0.005, y, z + 0.032], [x, y - 0.015, z], [x + s * 0.005, y, z - 0.03]];
      const wind = (p, q, w) => (s > 0 ? [p, q, w] : [p, w, q]);
      tri(head, 2, ...wind(eye[0], eye[3], eye[1])); tri(head, 2, ...wind(eye[2], eye[1], eye[3]));
      // upper teeth along the head's underside and lower teeth along the jaw
      for (let k = 0; k < 4; k++) {
        const tz = 0.05 + k * 0.028, tx = s * width(hb, tz) * 0.62;
        sheetTri(head, [tx, -ridge(hb, tz) * 0.55, tz - 0.01], [tx, -ridge(hb, tz) * 0.55, tz + 0.01], [tx * 0.9, -ridge(hb, tz) * 0.55 - 0.025, tz], -1, 0, 0);
        const jb = bones[jaw], jz = 0.03 + k * 0.026, jx = s * width(jb, jz) * 0.7;
        sheetTri(jaw, [jx, ridge(jb, jz), jz - 0.009], [jx, ridge(jb, jz), jz + 0.009], [jx * 0.9, ridge(jb, jz) + 0.022, jz], -1, 0, 0);
      }
    }
    // claws, three per paw
    for (const pw of legs) {
      const pb = bones[pw];
      for (const k of [-1, 0, 1]) sheetTri(pw, [k * 0.014 - 0.005, -0.004, pb.L - 0.005], [k * 0.014 + 0.005, -0.004, pb.L - 0.005], [k * 0.016, -0.012, pb.L + 0.022], -1, 2, 2);
    }

    // ---- buffers: one non-indexed geometry per colour
    const groups = [[], [], []];
    tris.forEach((t2) => groups[t2.m].push(t2));
    const mats = [
      kit.mat(PALETTE.bone, { rough: 0.7, flat: true }),
      kit.mat(PALETTE.purple, { rough: 0.75, flat: true }),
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

    // paper scraps flicked off as the sheet falls open
    const SCRAPS = 22;
    const scrapGeo = new THREE.BufferGeometry();
    scrapGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.35, 0.5, 0, -0.35, 0, 0, 0.6], 3));
    scrapGeo.computeVertexNormals();
    const scraps = kit.instanced(scrapGeo, kit.mat(PALETTE.bone, { rough: 0.7, side: 'double', transient: true }), SCRAPS);
    scraps.frustumCulled = false;
    packet.add(scraps);
    const scrapDefs = Array.from({ length: SCRAPS }, (_, i) => {
      const a = (i / SCRAPS) * Math.PI * 2 + r.range(-0.2, 0.2);
      return { a, v: r.range(0.45, 0.9), up: r.range(0.6, 1.3), born: 0.45 + r.range(0, 0.35), size: r.range(0.025, 0.05), spin: [r.range(-9, 9), r.range(-9, 9), r.range(-9, 9)] };
    });

    // ---- per-frame state, allocated once
    const M = bones.map(() => new THREE.Matrix4());       // joint frames
    const D = bones.map(() => new THREE.Matrix4());       // draw frames (with each bone's scale)
    const S = new Float32Array(bones.length), LEN = new Float32Array(bones.length);
    const flapOpen = new Float32Array(flaps.length);
    const C = new THREE.Matrix4(), T = new THREE.Matrix4(), Rm = new THREE.Matrix4(), Sm = new THREE.Matrix4();
    const eu = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), e = new THREE.Vector3();
    const tmp = new Float32Array(9);

    // bump: 0 before a, up to 1 by b, holds, back to 0 between c and d
    const bump = (x, a, b, c, d) => smooth(a, b, x) * (1 - smooth(c, d, x));

    // pose the beast in its own frame; fills M (joints), D (draw), S, LEN for beast bones
    const poseBeast = (t, live, kB, bowE, rearE, out) => {
      for (const bb of beastBones) {
        const i = bb.id;
        const kk = kB[i];
        const u = clamp01((t - 0.75 - 0.1 * bb.depth) / 0.42);
        const un = (u >= 1 ? 1 : ease.outBack(u, 1.8)) * kk;        // joint unfold, with a snap
        const us = ease.outCubic(u) * kk;                            // scale unfold
        const idle = live;
        let rx = lerp(bb.fold[0], bb.stand[0] + bowE * bb.bow[0] + rearE * bb.rear[0], un);
        let ry = lerp(bb.fold[1], bb.stand[1] + bowE * bb.bow[1] + rearE * bb.rear[1], un);
        const rz = lerp(bb.fold[2], bb.stand[2] + bowE * bb.bow[2] + rearE * bb.rear[2], un);
        if (bb.tail) { ry += Math.sin(t * 3.1 - bb.tail * 0.7) * 0.16 * idle * un; rx += Math.sin(t * 1.7 - bb.tail * 0.5) * 0.05 * idle * un; }
        if (i === neck1 || i === neck2) ry += Math.sin(t * 1.3) * 0.12 * idle * un * (1 - rearE);
        if (i === jaw) rx += Math.max(0, Math.sin(t * 2.4)) * 0.12 * idle * un * (1 - rearE);
        if (i === chest) rx += Math.sin(t * 2.6) * 0.025 * idle * un;
        S[i] = lerp(0.14, 1, us);
        LEN[i] = 1 + (i === neck0 || i === neck1 || i === neck2 ? 0.28 * rearE : 0) + (bb.tail ? 0.15 * bowE : 0);
        eu.set(rx, ry, rz);
        q.setFromEuler(eu);
        if (bb.parent < 0) M[i].copy(out);
        else {
          const p = bb.parent;
          v.set(bb.off[0] * S[p], bb.off[1] * S[p], bb.off[2] * S[p] * LEN[p]);
          M[i].copy(M[p]).multiply(T.makeTranslation(v.x, v.y, v.z));
        }
        M[i].multiply(Rm.makeRotationFromQuaternion(q));
        D[i].copy(M[i]).multiply(Sm.makeScale(S[i], S[i], S[i] * LEN[i]));
      }
    };

    // find how high the pelvis stands so the paws meet the sheet
    const kOne = new Float32Array(bones.length).fill(1);
    const I = new THREE.Matrix4();
    poseBeast(5, 0, kOne, 0, 0, I);
    let minY = 0;
    for (const t2 of tris) {
      const bb = bones[t2.b];
      if (bb.kind !== 'beast') continue;
      for (let j = 0; j < 3; j++) { v.fromArray(t2.v, j * 3).applyMatrix4(D[t2.b]); minY = Math.min(minY, v.y); }
    }
    const HIP = -minY;

    const kB = new Float32Array(bones.length);
    const hingeRot = (out, pivot, axis, angle) => {
      T.makeTranslation(pivot[0], pivot[1], pivot[2]);
      Rm.makeRotationAxis(e.set(axis[0], axis[1], axis[2]), angle);
      out.copy(T).multiply(Rm).multiply(Sm.makeTranslation(-pivot[0], -pivot[1], -pivot[2]));
    };

    return {
      root,
      update(s) {
        const stat = s.settle >= 1;
        const t = stat ? 0 : s.t;
        const st = s.settle;
        const kM = 1 - ease.inOutCubic(smooth(0.42, 1, st));    // packet back into the cavity
        const kP = 1 - smooth(0.28, 0.62, st);                   // corners fold shut
        const kC = 1 - smooth(0.12, 0.5, st);                    // beast shrinks into the packet
        for (const bb of beastBones) {
          const o = 0.035 * (maxDepth - bb.depth);              // tips fold first
          kB[bb.id] = 1 - smooth(o, o + 0.25, st);
        }

        // the packet slides out of the door, tilted so the sheet faces you
        const sl = ease.outCubic(clamp01(t / 0.5));
        const lx = lerp(0.0, 0.06, sl), ly = lerp(-0.3, -0.5, sl), lz = lerp(-0.5, 1.05, sl);
        packet.position.set(lerp(-0.06, lx + Math.sin(t * 0.8) * 0.02, kM), lerp(-0.285, ly + Math.sin(t * 1.1) * 0.015, kM), lerp(-0.76, lz, kM));
        packet.rotation.set(lerp(1.15, lerp(1.1, 0.42, sl), kM), lerp(0.12, lerp(0.6, 0.12, sl) + Math.sin(t * 0.6) * 0.05, kM), lerp(0.05, 0, kM));
        packet.scale.setScalar(lerp(0.6, lerp(0.6, 1.55, sl), kM));

        // the sheet: base, and corners hinged open
        M[baseBone].identity(); D[baseBone].identity();
        for (const pi of petalBones) {
          const pb = bones[pi];
          const o = ease.outBack(clamp01((t - 0.32 - 0.07 * pb.i) / 0.42), 1.3) * kP;
          hingeRot(D[pi], pb.hinge.m, pb.hinge.e, lerp(pb.closed, 0.2 + 0.06 * pb.i % 2, o) + (stat ? 0 : Math.sin(t * 2 + pb.i) * 0.03 * o * kP));
        }

        // the beast unfolds on the sheet, stretches like a dog, then rears up with its neck drawn long
        const bowE = bump(t, 2.0, 2.45, 2.85, 3.15) * kC;
        const rearE = bump(t, 3.0, 3.45, 4.15, 4.55) * kC;
        const grow = ease.outCubic(clamp01((t - 0.6) / 0.7)) * kC;
        const cs = lerp(0.18, 1.0, grow);
        const yaw = -Math.PI / 2 + 0.38 + rearE * 0.35 - bowE * 0.1;
        C.makeTranslation(0.02, 0.003 + HIP * cs * (1 - 0.2 * bowE), -0.04);
        C.multiply(Rm.makeRotationY(yaw)).multiply(Sm.makeScale(cs, cs, cs)).multiply(T.makeTranslation(0, 0, -0.2));
        poseBeast(t, kC, kB, bowE, rearE, C);

        // fins and ears flip up on their creases after their bone has unfolded
        for (let f = 0; f < flaps.length; f++) {
          const fl = flaps[f], bb = bones[fl.b];
          const u = clamp01((t - 0.95 - 0.1 * bb.depth - fl.delay) / 0.3);
          flapOpen[f] = (u >= 1 ? 1 : ease.outBack(u, 2.2)) * kB[fl.b] - rearE * fl.flare * 0.5;
        }

        // write every triangle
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

        // scraps
        scraps.visible = !stat && t > 0.4 && t < 3.4;
        if (scraps.visible) {
          for (let i = 0; i < SCRAPS; i++) {
            const d = scrapDefs[i], a = t - d.born;
            if (a < 0) { scraps.setMatrixAt(i, Sm.makeScale(0, 0, 0)); continue; }
            const rr = B * 1.2 + d.v * a * 0.8;
            v.set(Math.cos(d.a) * rr, d.up * a - 0.9 * a * a + 0.02, Math.sin(d.a) * rr);
            eu.set(d.spin[0] * a, d.spin[1] * a, d.spin[2] * a);
            q.setFromEuler(eu);
            const k = d.size * (1 - smooth(1.6, 2.6, a)) * kC;
            scraps.setMatrixAt(i, C.compose(v, q, sc.set(k, k, k)));
          }
          scraps.instanceMatrix.needsUpdate = true;
        }
      },
    };
  },
};
