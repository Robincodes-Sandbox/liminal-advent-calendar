/* Day 20: the egg. A speckled egg sits on the floor of the box, rocking a little, and knocks against
 * the boards and the bulb from inside. It is drawn out of the opening at an even, unnatural pace,
 * growing as it comes, and knocks twice more. A glowing crack crawls round its waist, slowly, then all
 * at once, and the top bursts into shards that fly and stop dead in the air. A green thing rises out
 * of the cup head first, already facing you, five amber eyes fixed on you; one of them is looking
 * somewhere else. Its two pairs of ribbed fans open in held steps, one after the other, and beat
 * out of time: lifted evenly, dropped in a cut. Everything stops for a beat. Then the head tips over
 * in one cut and the eyes stay level. Motion: docs/MOTION.md.
 * Static form: the broken bottom half of the shell back in the cavity, the creature sunk inside it,
 * one folded wing poking over the jagged rim.
 * Woken by the pointer: the head lifts out of the cup a little and turns to it; the odd eye keeps
 * looking elsewhere. */

const NC = 48;          // columns round the egg
const RB = 14;          // rows in the cup
const RT = 7;           // rows in each side shard
const RC = 6;           // rows in the cap
const PP = 6;           // points per wing spar
const MS = 6, MM = 10;  // membrane grid across and along each panel

const BURST = 2.75;                 // the lid goes
const CRACK_AT = 1.9;               // the crack starts to crawl (jo-ha-kyu up to BURST)
const HOLD_AT = 4.05, HOLD_FOR = 0.36, JUMP = 0.3;   // the one dead stop
const TILT_AT = 4.55;               // the head tips over
const KNOCKS = [[0.12, 0.06, -0.05], [1.95, -0.09, 0.03], [2.3, 0.12, 0.05]];   // time, roll, pitch

export default {
  name: 'The egg',
  presentFor: 5.0,
  // a replay picks up with the thing already out of its shell, the settle run backwards out of the clicked form
  replayFrom: 3.0,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, smooth, motion: M } = kit;
    const r = kit.rng(2020);
    const root = new THREE.Group();
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
    // kit.tube winds its triangles inside out (front faces point into the tube), so turn them round
    const outward = (m) => { const ix = m.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const k = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = k; } return m; };
    const motionTime = M.freeze([[HOLD_AT, HOLD_FOR, JUMP]]);

    // ---------------------------------------------------------------- the shell
    const R = 0.2, H = 0.56, TH = 0.013;
    const eggPoint = (th, v, inner, out) => {
      const s = inner ? 1 - TH / R : 1;
      const ph = v * Math.PI;
      const rr = R * Math.sin(ph) * (1 + 0.1 * Math.cos(ph)) * s;
      return out.set(rr * Math.cos(th), -Math.cos(ph) * (H / 2) * (inner ? 1 - TH / (H / 2) : 1), rr * Math.sin(th));
    };
    const thetaOf = (j) => (j / NC) * Math.PI * 2;
    // the crack round the waist and the cap line, both jagged
    const crack = [], capLine = [];
    for (let j = 0; j < NC; j++) {
      crack.push(0.6 + (j % 2 ? 1 : -1) * r.range(0.012, 0.055) + Math.sin(j * 0.4) * 0.02);
      capLine.push(0.86 + (j % 2 ? 1 : -1) * r.range(0.01, 0.03));
    }
    const lineAt = (line, th) => {
      const f = ((th / (Math.PI * 2)) * NC % NC + NC) % NC, i = Math.floor(f), k = f - i;
      return lerp(line[i], line[(i + 1) % NC], k);
    };

    // A piece of shell: an outer grid, an inner grid and rim strips round its open edges, with
    // a piece id per vertex so the shards can be moved one by one.
    function piece(acc, id, rows, cols, param, { wrap = false, rimLow = true, rimHigh = true } = {}) {
      const p = V(), q = V();
      const start = acc.pos.length / 3;
      const nCols = wrap ? cols : cols + 1;
      const at = (i, j) => param(i, wrap ? j % cols : j);
      // outer then inner
      for (const inner of [false, true]) {
        const base = acc.pos.length / 3;
        for (let i = 0; i <= rows; i++) for (let j = 0; j < nCols; j++) {
          const [th, v] = at(i, j);
          eggPoint(th, v, inner, p);
          acc.pos.push(p.x, p.y, p.z); acc.uv.push(th / Math.PI, v * 1.4); acc.id.push(id);
        }
        const idx = inner ? acc.inner : acc.outer;
        const cc = wrap ? cols : cols;
        for (let i = 0; i < rows; i++) for (let j = 0; j < cc; j++) {
          const j1 = wrap ? (j + 1) % cols : j + 1;
          const a = base + i * nCols + j, b = base + (i + 1) * nCols + j, c = base + i * nCols + j1, d = base + (i + 1) * nCols + j1;
          idx.push(a, c, b, b, c, d);
        }
      }
      // rims: along a list of (i, j) on the boundary, a strip from outer to inner
      const strip = (list) => {
        const base = acc.pos.length / 3;
        for (const [i, j] of list) {
          const [th, v] = at(i, j);
          eggPoint(th, v, false, p); eggPoint(th, v, true, q);
          acc.pos.push(p.x, p.y, p.z, q.x, q.y, q.z); acc.uv.push(0, 0, 0, 0.1); acc.id.push(id, id);
        }
        for (let k = 0; k < list.length - 1; k++) {
          const a = base + k * 2;
          acc.outer.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      };
      const row = (i) => { const l = []; for (let j = 0; j <= cols; j++) l.push([i, wrap ? j % cols : j]); return l; };
      const col = (j) => { const l = []; for (let i = 0; i <= rows; i++) l.push([i, j]); return l; };
      if (rimLow) strip(row(0));
      if (rimHigh) strip(row(rows));
      if (!wrap) { strip(col(0)); strip(col(cols)); }
      return start;
    }
    const newAcc = () => ({ pos: [], uv: [], id: [], outer: [], inner: [] });
    const finish = (acc) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uv, 2));
      g.setIndex([...acc.outer, ...acc.inner]);
      g.addGroup(0, acc.outer.length, 0);
      g.addGroup(acc.outer.length, acc.inner.length, 1);
      g.computeVertexNormals();
      return g;
    };

    // the cup: from the bottom pole up to the crack
    const cupAcc = newAcc();
    piece(cupAcc, 0, RB, NC, (i, j) => [thetaOf(j), crack[j] * Math.pow(i / RB, 0.85)], { wrap: true, rimLow: false });
    const cupGeo = finish(cupAcc);

    // the lid: four side shards between the crack and the cap line, then the cap
    const bounds = [0, 11, 25, 36, 48];
    const zig = bounds.map(() => Array.from({ length: RT + 1 }, (_, i) => (i === 0 || i === RT ? 0 : (i % 2 ? 1 : -1) * r.range(0.04, 0.1))));
    zig[zig.length - 1] = zig[0];
    const shardAcc = newAcc();
    const SH = 5;
    for (let k = 0; k < 4; k++) {
      const a = bounds[k], b = bounds[k + 1], n = b - a;
      piece(shardAcc, k, RT, n, (i, jj) => {
        const tl = thetaOf(a) + zig[k][i], tr = thetaOf(b) + zig[k + 1][i];
        const th = i === 0 ? thetaOf(a + jj) : lerp(tl, tr, jj / n);
        return [th, lerp(lineAt(crack, th), lineAt(capLine, th), i / RT)];
      });
    }
    piece(shardAcc, 4, RC, NC, (i, j) => [thetaOf(j), lerp(capLine[j], 1, i / RC)], { wrap: true, rimHigh: false });
    const shardGeo = finish(shardAcc);
    shardGeo.attributes.position.setUsage(THREE.DynamicDrawUsage);
    shardGeo.attributes.normal.setUsage(THREE.DynamicDrawUsage);
    const restPos = Float32Array.from(shardGeo.attributes.position.array);
    const restNor = Float32Array.from(shardGeo.attributes.normal.array);
    const shardId = shardAcc.id;

    const shellOut = kit.mat(kit.blend(PALETTE.bone, PALETTE.green, 0.06), { rough: 0.55, print: 'dots', printScale: 9, side: 'double' });
    const shellIn = kit.mat(kit.tint(PALETTE.green, 0.45), { rough: 0.8, side: 'double' });
    const shardOut = kit.mat(kit.blend(PALETTE.bone, PALETTE.green, 0.06), { rough: 0.55, print: 'dots', printScale: 9, side: 'double', transient: true });
    const shardIn = kit.mat(kit.tint(PALETTE.green, 0.45), { rough: 0.8, side: 'double', transient: true });

    const egg = new THREE.Group();
    root.add(egg);
    const cup = kit.mesh(cupGeo, [shellOut, shellIn]);
    const shards = kit.mesh(shardGeo, [shardOut, shardIn]);
    shards.frustumCulled = false;
    egg.add(cup, shards);

    // each shard's centre, flight and spin, all fixed at build time
    const flights = [];
    for (let k = 0; k < SH; k++) {
      const c = V(); let n = 0;
      for (let v = 0; v < shardId.length; v++) if (shardId[v] === k) { c.x += restPos[v * 3]; c.y += restPos[v * 3 + 1]; c.z += restPos[v * 3 + 2]; n++; }
      c.divideScalar(n);
      const out = c.clone().setY(0).normalize();
      const vel = k === 4 ? V(r.range(-0.15, 0.15), 1.1, 0.35) : out.multiplyScalar(r.range(0.75, 1.0)).add(V(0, r.range(0.35, 0.6), 0.3));
      flights.push({
        c, vel, axis: V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(),
        spin: r.range(2.5, 5) * r.sign(), drift: r.range(0.25, 0.5) * r.sign(), m: new THREE.Matrix4(), q: new THREE.Quaternion(),
      });
    }

    // the glowing crack, which runs round the waist before the burst
    const crackMat = kit.mat(PALETTE.amber, { emissive: 1.6, rough: 0.4, transient: true });
    const crackTube = outward(kit.tube(crackMat, { segments: 150, radial: 5, radius: () => 0.0055 }));
    egg.add(crackTube);
    const crackLoop = [];
    for (let j = 0; j <= NC; j++) crackLoop.push(eggPoint(thetaOf(j), crack[j % NC], false, V()).multiplyScalar(1.012));
    const CRACK_PTS = 60;
    const crackPts = Array.from({ length: CRACK_PTS }, () => V());

    // ---------------------------------------------------------------- the creature
    const greenMat = kit.mat(PALETTE.green, { rough: 0.6, print: 'dots', printScale: 26 });
    const membraneMat = kit.mat(PALETTE.greenDark, { rough: 0.75, side: 'double', print: 'rows', printScale: 9 });
    const boneMat = kit.mat(PALETTE.bone, { rough: 0.5 });
    const creature = new THREE.Group();
    egg.add(creature);

    const body = outward(kit.tube(greenMat, { segments: 36, radial: 12, radius: (s) => 0.022 + 0.05 * Math.sin(Math.PI * Math.pow(s, 0.8)) * (1 - 0.45 * s) }));
    creature.add(body);
    const bodyPts = Array.from({ length: 6 }, () => V()), bodySm = Array.from({ length: 6 }, () => V());
    const bodyLive = [V(0.05, -0.17, -0.02), V(-0.06, -0.1, 0.03), V(0, 0.0, 0.04), V(0.01, 0.12, 0.03), V(-0.01, 0.24, 0.06), V(0, 0.33, 0.12)];
    const bodyStatic = [V(0.05, -0.17, -0.03), V(-0.07, -0.15, 0.02), V(-0.05, -0.08, 0.07), V(0.04, -0.06, 0.06), V(0.06, -0.02, -0.02), V(0.0, 0.0, -0.06)];

    // the head: a long green dome, a crest of bone spines, five eyes
    const head = new THREE.Group();
    creature.add(head);
    const skull = kit.mesh(new THREE.SphereGeometry(0.07, 28, 20), greenMat);
    skull.scale.set(1, 0.82, 1.18);
    head.add(skull);
    const spineGeo = new THREE.ConeGeometry(0.012, 0.07, 8);
    spineGeo.translate(0, 0.035, 0);
    const crest = kit.instanced(spineGeo, boneMat, 5);
    head.add(crest);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qq = new THREE.Quaternion(), sc = V(), tv = V(), tv2 = V(), e3 = new THREE.Euler();
    for (let i = 0; i < 5; i++) {
      const a = -0.8 + i * 0.4;
      e3.set(-0.9 + Math.abs(a) * 0.2, 0, a * 0.9);
      q.setFromEuler(e3);
      tv.set(0, 0.055, -0.03 - Math.abs(a) * 0.02).applyAxisAngle(V(0, 0, 1), a * 0.6);
      m4.compose(tv, q, sc.set(1, 1 - Math.abs(a) * 0.3, 1));
      crest.setMatrixAt(i, m4);
    }
    const EYES = 5;
    const eyeDirs = [V(0, 0.05, 1), V(-0.55, 0.3, 0.8), V(0.55, 0.3, 0.8), V(-0.45, -0.35, 0.85), V(0.45, -0.35, 0.85)].map((v) => v.normalize());
    const eyeSize = [0.03, 0.019, 0.019, 0.015, 0.015];
    const eyeBlink = [0.3, 1.7, 0.9, 2.3, 1.2];
    const sclera = kit.instanced(new THREE.SphereGeometry(1, 16, 12), boneMat, EYES);
    const irisGeo = new THREE.CircleGeometry(0.62, 20); irisGeo.translate(0, 0, 1.002);
    const iris = kit.instanced(irisGeo, kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.7 }), EYES);
    const pupilGeo = new THREE.CircleGeometry(0.3, 16); pupilGeo.scale(0.55, 1, 1); pupilGeo.translate(0, 0, 1.006);
    const pupil = kit.instanced(pupilGeo, kit.mat(PALETTE.ink, { rough: 0.3 }), EYES);
    head.add(sclera, iris, pupil);

    // wings: two pairs of ribbed fans, each spar a row of bone segments with knuckles
    const wings = [];
    // at: when it starts to open; n, ph: its pose grid (frames held, phase); seed: its own clocks
    const wingDefs = [
      { side: 1, u: 0.66, k: 5, len: 0.62, folded: 0.55, open: [1.15, -0.45], closed: -1.45, amp: 0.55, at: BURST + 0.6, dur: 0.55, n: 3, ph: 0, seed: 31 },
      { side: -1, u: 0.66, k: 5, len: 0.62, folded: 1.0, lean: 0.5, spread: 0.7, open: [1.15, -0.45], closed: 1.25, amp: 0.55, at: BURST + 0.75, dur: 0.55, n: 3, ph: 1, seed: 47 },
      { side: 1, u: 0.42, off: 1.75, k: 4, len: 0.4, folded: 0.55, open: [-0.1, -1.0], closed: -1.5, amp: 0.4, at: BURST + 0.9, dur: 0.45, n: 3, ph: 2, seed: 59 },
      { side: -1, u: 0.42, off: 1.75, k: 4, len: 0.4, folded: 0.55, open: [-0.1, -1.0], closed: -1.5, amp: 0.4, at: BURST + 1.0, dur: 0.4, n: 2, ph: 1, seed: 71 },
    ];
    let spars = 0, panels = 0;
    for (const w of wingDefs) {
      w.lens = Array.from({ length: w.k }, (_, i) => w.len * (0.72 + 0.28 * Math.sin(Math.PI * (i + 0.6) / (w.k + 0.2))) * r.range(0.94, 1.06));
      w.pts = Array.from({ length: w.k }, () => Array.from({ length: PP }, () => V()));
      w.shoulder = V();
      w.spar0 = spars; spars += w.k; w.panel0 = panels; panels += w.k - 1;
      wings.push(w);
    }
    const segGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); segGeo.translate(0, 0.5, 0);
    const segs = kit.instanced(segGeo, boneMat, spars * (PP - 1));
    const knuckles = kit.instanced(new THREE.IcosahedronGeometry(1, 1), boneMat, spars * PP);
    segs.frustumCulled = false; knuckles.frustumCulled = false;
    creature.add(segs, knuckles);

    // the membranes: one grid per panel, rewritten every frame
    const PV = (MS + 1) * (MM + 1);
    const mPos = new Float32Array(panels * PV * 3), mNor = new Float32Array(panels * PV * 3), mUv = new Float32Array(panels * PV * 2);
    const mIdx = [];
    for (let p = 0; p < panels; p++) for (let s = 0; s <= MS; s++) for (let m = 0; m <= MM; m++) {
      const v = p * PV + s * (MM + 1) + m;
      mUv[v * 2] = s / MS; mUv[v * 2 + 1] = m / MM;
      if (s < MS && m < MM) mIdx.push(v, v + 1, v + MM + 1, v + 1, v + MM + 2, v + MM + 1);
    }
    const memGeo = new THREE.BufferGeometry();
    memGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3).setUsage(THREE.DynamicDrawUsage));
    memGeo.setAttribute('normal', new THREE.BufferAttribute(mNor, 3).setUsage(THREE.DynamicDrawUsage));
    memGeo.setAttribute('uv', new THREE.BufferAttribute(mUv, 2));
    memGeo.setIndex(mIdx);
    const membrane = kit.mesh(memGeo, membraneMat);
    membrane.frustumCulled = false;
    creature.add(membrane);

    const sampleSpar = (pts, m, out) => {
      const f = m * (PP - 1), i = Math.min(PP - 2, Math.floor(f)), k = f - i;
      return out.lerpVectors(pts[i], pts[i + 1], k);
    };

    const A = V(), B = V(), up = V(0, 1, 0), dx = V(), dz = V(), nn = V(), V0 = V();
    const toDoor = new THREE.Matrix4(), fromDoor = new THREE.Matrix4();
    let scaleNow = 1;

    // A wing at time tt: how far its spar k has opened, its beat, and its yank. The leading spar opens
    // first; the beat is lifted evenly and dropped in a cut (motion.breath); the yank comes from outside.
    const beatOf = (w, tt) => (M.breath(tt, w.seed, 1.45) - 0.5) * w.amp * 0.5 * clamp01((tt - w.at - w.dur) / 0.15);
    const jerkOf = (w, tt) => M.yank(tt, w.seed + 3, { every: 0.9, chance: 0.75, hold: 0.18, back: 0.45, from: HOLD_AT + HOLD_FOR + 0.2 }) * 0.3;
    const openOf = (w, tt, f) => M.ease.creep((tt - w.at - f * 0.12) / w.dur);

    const E = (tt) => M.ease.creep((tt - BURST - 0.1) / 0.85);
    let sinkNow = 1, grownNow = 1;
    const cM2 = new THREE.Matrix4();
    // a spar's point i relative to the shoulder, with every joint out to it posed at time tt
    function sparAt(w, k, f, i, tt, live, closedA, openA, out) {
      const U = openOf(w, tt, f) * live, beat = beatOf(w, tt) * live, jerk = jerkOf(w, tt) * live;
      const L = w.lens[k] * lerp(lerp(w.folded, 0.55, live), 1, U), step = L / (PP - 1);
      let x = 0, y = 0;
      for (let j = 1; j <= i; j++) {
        const p = j / (PP - 1);
        const ang = lerp(closedA, openA, U) + beat + jerk * p - lerp(0.35, 0.12, U) * p * p;
        x += Math.cos(ang) * step; y += Math.sin(ang) * step;
      }
      const p = i / (PP - 1);
      return out.set(x, y, -lerp(0.06, 0.18, U) * L * p * p - (1 - U) * 0.04 * f + (w.lean || 0) * (1 - live) * L * p * p);
    }

    // Each point along a spar is timed by its thickness (motion.mass): the shoulder late and smooth,
    // the tip leading on the wing's own pose grid, twitching a little.
    function poseWing(w, mt, live) {
      const fr = body.frameAt(w.u);
      // the wing's root rides the body's smooth layer (its own steps are the wing's, not the body's)
      const fb = w.u * 5, ib = Math.min(4, Math.floor(fb)), kb = fb - ib;
      A.lerpVectors(bodySm[ib], bodySm[ib + 1], kb).sub(B.lerpVectors(bodyPts[ib], bodyPts[ib + 1], kb));
      w.shoulder.copy(fr.p).add(A).addScaledVector(V0.set(w.side, 0, 0), fr.r * (w.off || 1.3));
      for (let k = 0; k < w.k; k++) {
        const f = w.k === 1 ? 0 : k / (w.k - 1);
        const openA = lerp(w.open[0], w.open[1], f);
        const closedA = w.closed + (f - 0.5) * lerp(w.spread || 0.08, 0.05, live);
        const pts = w.pts[k];
        pts[0].copy(w.shoulder);
        for (let i = 1; i < PP; i++) {
          // the whole spar out to this point, posed at this point's own time (smooth and on the grid)
          const p = i / (PP - 1), ms = M.mass(1 - p, { lag: 0.09, from: 0.45, to: 0.9 });
          const ts = mt - ms.lag;
          sparAt(w, k, f, i, ts, live, closedA, openA, A);
          A.set(w.shoulder.x + w.side * A.x, w.shoulder.y + A.y, w.shoulder.z + A.z).applyMatrix4(relAt(ts));
          const tw = ms.twitch * (M.heave(ts, w.seed * 5 + k * 7 + i, 0.6 + 0.1 * k) - 0.5) * 0.012 * openOf(w, ts, f) * live;
          pts[i].set(A.x - w.side * tw, A.y + tw, A.z);
          // off the cavity walls, the front face and the boards, in the door's frame
          pts[i].applyMatrix4(toDoor); kit.keepOut(pts[i], 0.02 * scaleNow); pts[i].applyMatrix4(fromDoor);
        }
      }
      // spars and knuckles
      for (let k = 0; k < w.k; k++) {
        const pts = w.pts[k], si = w.spar0 + k;
        for (let i = 0; i < PP - 1; i++) {
          dx.subVectors(pts[i + 1], pts[i]);
          const len = dx.length();
          q.setFromUnitVectors(up, dx.divideScalar(len || 1));
          const rad = 0.0085 * (1 - 0.6 * i / (PP - 1)) * lerp(1.7, 1, live);
          m4.compose(pts[i], q, sc.set(rad, len, rad));
          segs.setMatrixAt(si * (PP - 1) + i, m4);
        }
        for (let i = 0; i < PP; i++) {
          const rad = 0.013 * (1 - 0.55 * i / (PP - 1)) * (i === PP - 1 ? 0.8 : 1) * lerp(1.5, 1, live);
          m4.compose(pts[i], qq.identity(), sc.set(rad, rad, rad));
          knuckles.setMatrixAt(si * PP + i, m4);
        }
      }
      // membranes between neighbouring spars, scalloped at the trailing edge; they belly as the beat drops
      const bel = beatOf(w, mt) * live;
      for (let k = 0; k < w.k - 1; k++) {
        const p0 = (w.panel0 + k) * PV;
        for (let s = 0; s <= MS; s++) {
          const fs = s / MS, scallop = 1 - 0.24 * Math.sin(Math.PI * fs);
          for (let m = 0; m <= MM; m++) {
            const fm = (m / MM) * scallop;
            sampleSpar(w.pts[k], fm, A); sampleSpar(w.pts[k + 1], fm, B);
            A.lerp(B, fs);
            const bil = Math.sin(Math.PI * fs) * Math.sin(Math.PI * m / MM) * (0.012 - 0.04 * bel) * w.side
              + (k % 2 ? 1 : -1) * Math.sin(Math.PI * fs) * (m / MM) * 0.035 * (1 - live);   // a folded fan's pleats
            const v = (p0 + s * (MM + 1) + m) * 3;
            mPos[v] = A.x; mPos[v + 1] = A.y; mPos[v + 2] = A.z - bil;
          }
        }
      }
    }

    function membraneNormals() {
      for (let p = 0; p < panels; p++) for (let s = 0; s <= MS; s++) for (let m = 0; m <= MM; m++) {
        const at = (ss, mm) => (p * PV + Math.min(MS, Math.max(0, ss)) * (MM + 1) + Math.min(MM, Math.max(0, mm))) * 3;
        const a = at(s + 1, m), b = at(s - 1, m), c = at(s, m + 1), d = at(s, m - 1);
        dx.set(mPos[a] - mPos[b], mPos[a + 1] - mPos[b + 1], mPos[a + 2] - mPos[b + 2]);
        dz.set(mPos[c] - mPos[d], mPos[c + 1] - mPos[d + 1], mPos[c + 2] - mPos[d + 2]);
        nn.crossVectors(dz, dx).normalize();
        const v = at(s, m);
        mNor[v] = nn.x; mNor[v + 1] = nn.y; mNor[v + 2] = nn.z;
      }
      memGeo.attributes.position.needsUpdate = true; memGeo.attributes.normal.needsUpdate = true;
    }

    // ---------------------------------------------------------------- posing
    const SS = 0.9;   // the static shell's scale
    const eggIn = V(-0.1, -0.5 + 0.86 * H / 2 + 0.006, -0.64), eggLive = V(0.12, 0.0, 1.05);
    const eggStatic = V(0, -0.5 + SS * H / 2 + 0.02, -0.68);
    const RX = R * 1.06;   // the egg's widest half-width at scale 1
    const sPos = shardGeo.attributes.position.array, sNor = shardGeo.attributes.normal.array;
    const ctr = V(), off = V(), ax = V(0, 1, 0), faceQ = new THREE.Quaternion(), rollQ = new THREE.Quaternion(), oddQ = new THREE.Quaternion(), zAx = V(0, 0, 1);
    const eggC = V(), top = V(), bot = V();
    const knockAt = (t, j) => KNOCKS.reduce((a, kn) => a + kn[j] * M.snap(t, kn[0], 0.07, 2), 0);
    const knockX = [-0.07, 0.02, 0.03];
    // The egg and creature's smooth layer at motion time tt, so a stepped part can be posed whole at its
    // own time and hold still in the door between steps instead of riding the egg's sway.
    const cP = V(), cS = V(), cQ = new THREE.Quaternion(), cE = new THREE.Euler(), cM = new THREE.Matrix4();
    function chainAt(tt, back, sink, out) {
      const tE = tt - 0.06, slide = M.ease.smooth((tE - 0.3) / 1.6);
      const hv = M.heave(tE, 3, 1.7) - 0.5, hv2 = M.heave(tE, 5, 2.3) - 0.5;
      const push = lerp(1, 1.6, clamp01((tE - 1.5) / 1.2)) * lerp(1, 0.75, clamp01((tE - BURST) / 0.5));
      const lean = 0.1 * M.ease.creep((tE - BURST) / 1.6), rk = lerp(1, 0.25, clamp01((tE - BURST) / 0.4));
      cP.lerpVectors(eggIn, eggLive, slide);
      cP.x += 0.018 * hv2 * push; cP.y += 0.014 * hv * push; cP.z += 0.02 * hv2 * push;
      cP.lerp(eggStatic, back);
      const scale = lerp(lerp(0.86, 1.3, slide), SS, back);
      cE.set(lerp(slide * 0.08 - lean + 0.05 * hv * push * rk, 0.22, back), lerp(-0.25 * slide + 0.06 * hv2 * push * rk, 0, back), lerp(0.07 * hv2 * push * rk, 0, back));
      out.compose(cP, cQ.setFromEuler(cE), cS.setScalar(scale));
      cP.set(0, lerp(-0.02, 0.06, E(tt) * (1 - sink)), 0);
      cM.compose(cP, cQ.identity(), cS.setScalar(lerp(0.62, 1.5, E(tt - 0.04) * (1 - sink))));
      return out.multiply(cM);
    }
    // R(tt) = chain(now)^-1 chain(tt): takes a creature-space point posed at tt to where it sits now
    const chainNowInv = new THREE.Matrix4(), rCache = new Map(), rPool = [];
    let rBack = 0, rSink = 0;
    function relAt(tt) {
      let m = rCache.get(tt);
      if (!m) { m = rPool[rCache.size] || (rPool[rCache.size] = new THREE.Matrix4()); chainAt(tt, rBack, rSink, m).premultiply(chainNowInv); rCache.set(tt, m); }
      return m;
    }
    const nudge = (t) => KNOCKS.reduce((a, kn, i) => a + knockX[i] * M.snap(t, kn[0], 0.07, 2), 0);

    // the shards fly at full speed and brake hard into a hang (motion.lunge), each on its own grid, then
    // drift on at a dead even crawl; in the settle they drop away
    function poseShards(mt, drop) {
      for (let k = 0; k < SH; k++) {
        const f = flights[k];
        const tau = mt - BURST;
        if (tau <= 0) { f.m.identity(); continue; }
        const d = 0.25 * M.ease.lunge(tau / 0.3) + 0.08 * M.ease.creep((tau - 0.3) / 2.2);
        off.copy(f.vel).multiplyScalar(d);
        off.y -= drop * 1.4;
        ctr.copy(f.c).add(off).applyAxisAngle(ax, f.drift * d * 0.6);
        f.q.setFromAxisAngle(f.axis, Math.sign(f.spin) * (d * 1.7 + drop * 2));
        f.m.makeRotationFromQuaternion(f.q);
        tv.copy(f.c).applyQuaternion(f.q);
        f.m.setPosition(ctr.x - tv.x, ctr.y - tv.y, ctr.z - tv.z);
      }
      for (let v = 0; v < shardId.length; v++) {
        const f = flights[shardId[v]], el = f.m.elements, i = v * 3;
        const x = restPos[i], y = restPos[i + 1], z = restPos[i + 2];
        sPos[i] = el[0] * x + el[4] * y + el[8] * z + el[12];
        sPos[i + 1] = el[1] * x + el[5] * y + el[9] * z + el[13];
        sPos[i + 2] = el[2] * x + el[6] * y + el[10] * z + el[14];
        const nx = restNor[i], ny = restNor[i + 1], nz = restNor[i + 2];
        sNor[i] = el[0] * nx + el[4] * ny + el[8] * nz;
        sNor[i + 1] = el[1] * nx + el[5] * ny + el[9] * nz;
        sNor[i + 2] = el[2] * nx + el[6] * ny + el[10] * nz;
      }
      shardGeo.attributes.position.needsUpdate = true; shardGeo.attributes.normal.needsUpdate = true;
    }

    // rising out of the cup: an even crawl, head first
    
    const woken = { yaw: 0, pitch: 0, lift: 0 };
    const headAim = kit.follow({ hold: 0.6, cut: 0.6, rate: 0.8 });
    const heard = { t: -1e9, minor: -1e9, snap: -1e9, tip: new Array(wingDefs.length * 3).fill(1e9), win: [], prev: {}, beat: wingDefs.map(() => 0), jerk: wingDefs.map(() => 0), live: 1, settle: 0, back: 0 };
    let probe = {};
    // the pointer while it performs: a held aim, re-aimed in a three-frame cut once it has moved and the hold
    // is up (as day 1), layered on the head's own stare; yaw and pitch in the head's frame, roughly
    const pAim = { y0: 0, p0: 0, y1: 0, p1: 0, at: -1e9, hold: 0, t: -1e9, n: 0 };
    const pAimAt = (t) => { const k = Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3); return [lerp(pAim.y0, pAim.y1, k), lerp(pAim.p0, pAim.p1, k)]; };
    const pAt = V(), clampA = (x, m) => Math.max(-m, Math.min(m, x));
    function pointerAim(s, t, at) {
      if (t < pAim.t) { pAim.y0 = pAim.p0 = pAim.y1 = pAim.p1 = 0; pAim.at = -1e9; }
      pAim.t = t;
      const p = s.pointerNow;
      let wy = 0, wp = 0;
      if (p) {
        pAt.copy(at).applyMatrix4(toDoor);
        const dx = p.x - pAt.x, dy = p.y - pAt.y, dz = Math.max(0.3, p.z + 1.2 - pAt.z);
        wy = clampA(Math.atan2(dx, dz), 0.5); wp = clampA(Math.atan2(dy, Math.hypot(dx, dz)), 0.4);
      }
      const far = Math.abs(wy - pAim.y1) + Math.abs(wp - pAim.p1);
      if (far > 0.05 && (t - pAim.at > pAim.hold || (!p && far > 0.2))) {
        [pAim.y0, pAim.p0] = pAimAt(t); pAim.y1 = wy; pAim.p1 = wp; pAim.at = t; pAim.n++;
        pAim.hold = 0.28 + 0.3 * M.hash(pAim.n, 47);
      }
      return pAimAt(t);
    }
    let replaying = false;
    const heldW = { yaw: 0, pitch: 0, lift: 0 };

    function pose(s) {
      const stat = s.phase === 'static' || s.settle >= 1;
      const t = stat ? 0 : s.t;
      const mt = motionTime(t);
      const st = stat ? 1 : s.settle;
      // the settle: the wings fold in held steps and the eyes go still, the creature sinks, the shards
      // drop away, then the egg is drawn back into the box at an even pace
      const live = 1 - M.steps(st / 0.42, 7);
      const sink = M.steps((st - 0.1) / 0.4, 6);
      const back = M.ease.creep((st - 0.42) / 0.56);
      const drop = M.ease.strike(st / 0.28);

      // ---- the egg: the bulk, on smooth time and a little late; its slide is the one natural move
      const tE = mt - 0.06;
      const slide = M.ease.smooth((tE - 0.3) / 1.6);
      const hv = M.heave(tE, 3, 1.7) - 0.5, hv2 = M.heave(tE, 5, 2.3) - 0.5;
      // after it stops, the thing inside shifts its weight: a slow push from within, swelling to the burst
      const push = lerp(1, 1.6, clamp01((tE - 1.5) / 1.2)) * lerp(1, 0.75, clamp01((tE - BURST) / 0.5));
      // as it cracks, the shell shudders on twos from the push inside
      const shudder = (M.heave(t, 7, 0.22) - 0.5) * 0.06 * clamp01((t - CRACK_AT + 0.25) / 0.4) * (t < BURST ? 1 : 0);
      const lean = 0.1 * M.ease.creep((tE - BURST) / 1.6), rk = lerp(1, 0.25, clamp01((tE - BURST) / 0.4));
      eggC.lerpVectors(eggIn, eggLive, slide);
      eggC.x += nudge(t) * (1 - slide) + 0.018 * hv2 * push;
      eggC.y += 0.014 * hv * push;
      eggC.z += 0.02 * hv2 * push;
      eggC.lerp(eggStatic, back);
      const scale = lerp(lerp(0.86, 1.3, slide), SS, back);
      // a rigid body: kept off the boards and walls by its widest girth, and pressing on the boards when it knocks
      const knocking = t > KNOCKS[0][0] && t < KNOCKS[0][0] + 0.3;
      if (!stat) kit.keepOut(eggC, RX * scale + 0.004, knocking ? 0.8 : 0.25);
      egg.position.copy(eggC);
      egg.scale.setScalar(scale);
      egg.rotation.set(
        lerp(knockAt(t, 2) + slide * 0.08 - lean + 0.05 * hv * push * rk, 0.22, back),
        lerp(-0.25 * slide + 0.06 * hv2 * push * rk, 0, back),
        lerp(knockAt(t, 1) + 0.07 * hv2 * push * rk + shudder, 0, back));
      egg.updateMatrix();
      top.set(0, H / 2, 0).applyMatrix4(egg.matrix);
      bot.set(0, -H / 2, 0).applyMatrix4(egg.matrix);

      // ---- the crack: jo-ha-kyu round the waist, on twos, then the burst
      const grow = M.ease.jhk((M.onGrid(t, 2) - CRACK_AT) / (BURST - CRACK_AT));
      crackTube.visible = !stat && st < 0.2 && t > CRACK_AT && t < BURST + 0.12 && grow > 0.005;
      if (crackTube.visible) {
        const span = grow * NC;
        for (let i = 0; i < CRACK_PTS; i++) {
          const f = (i / (CRACK_PTS - 1)) * span, j = Math.min(NC - 1, Math.floor(f)), k = f - j;
          crackPts[i].lerpVectors(crackLoop[j], crackLoop[j + 1], k);
        }
        crackTube.setPoints(crackPts);
      }
      shards.visible = !stat && st < 0.28 && !replaying;
      if (shards.visible) poseShards(mt, drop);

      // ---- the creature
      const eG = E(mt - 0.04) * (1 - sink);
      creature.visible = stat || t > BURST || st > 0;
      const grown = lerp(0.62, 1.5, eG);
      creature.scale.setScalar(grown);
      sinkNow = 1 - sink; grownNow = grown;
      creature.position.set(0, lerp(-0.02, 0.06, E(mt) * (1 - sink)), 0);
      creature.updateMatrix();
      toDoor.multiplyMatrices(egg.matrix, creature.matrix); fromDoor.copy(toDoor).invert();
      rCache.clear(); rBack = back; rSink = sink;
      chainNowInv.copy(chainAt(mt, back, sink, cM2)).invert();
      scaleNow = scale * grown;
      for (let i = 0; i < 6; i++) {
        const u = i / 5, ms = M.mass(1 - u, { lag: 0.1, from: 0.45, to: 0.75 });
        const ts = mt - ms.lag, tq = ts;
        const e = E(ts) * (1 - sink);
        // the point posed whole at its own time (size, the egg's sway and all), the thick end late
        bodyPts[i].lerpVectors(bodyStatic[i], bodyLive[i], E(tq) * (1 - sink)).applyMatrix4(relAt(tq));
        if (ms.smooth > 0) bodyPts[i].lerp(B.lerpVectors(bodyStatic[i], bodyLive[i], E(ts) * (1 - sink)).applyMatrix4(relAt(ts)), ms.smooth);
        const es = E(ts) * (1 - sink);
        bodySm[i].lerpVectors(bodyStatic[i], bodyLive[i], es).multiplyScalar(lerp(0.62, 1.5, es) / grown);
        bodySm[i].x += (M.heave(ts, 11, 2.6) - 0.5) * 0.025 * u * es * live;
        const sw = (M.heave(ts, 11, 2.6) - 0.5) * 0.025 * u + ms.twitch * (M.heave(ts, 13 + i, 0.9) - 0.5) * 0.008;
        bodyPts[i].x += sw * e * live;
        bodyPts[i].z += woken.lift * u * 0.06;
        bodyPts[i].y += woken.lift * u * 0.03;
      }
      body.setPoints(bodyPts);

      // the head leads, on threes; it comes up already facing you and holds you, drifting a hair; late on
      // it tips over in one cut and the eyes stay level
      const eh = E(mt) * (1 - sink);
      const tip = body.frameAt(1);
      head.position.copy(tip.p);
      const tilt = M.snap(t, TILT_AT, 0.07, 2) * live;
      const mh = mt, fy = 0.05 * M.fixate(mh, 21) * eh * live, fp = 0.04 * M.fixate(mh, 22) * eh * live;
      const pa = stat ? null : pointerAim(s, t, tip.p), py = pa ? pa[0] * eh * live : 0, pp = pa ? pa[1] * eh * live : 0;
      head.rotation.set(lerp(1.2, -0.12, eh) + fp - woken.pitch - pp, lerp(0, 0.42, eh) + fy + woken.yaw + py, lerp(0.3, 0, eh) + 0.62 * tilt);
      head.scale.setScalar(lerp(0.7, 1, eh));
      const eyesOn = stat || eh > 0.02 || st > 0;
      sclera.visible = iris.visible = pupil.visible = eyesOn;
      if (eyesOn) {
        rollQ.setFromAxisAngle(zAx, -0.62 * tilt);
        // the odd one: the lowest right eye looks about on its own, held, jumping; never at you
        const oy = 0.5 + 0.35 * M.glance(mt, 91, { every: 0.55 }) * live, op = -0.25 + 0.3 * M.glance(mt, 92, { every: 0.55 }) * live;
        oddQ.setFromEuler(e3.set(op, oy, 0));
        for (let i = 0; i < EYES; i++) {
          const sz = eyeSize[i] * (stat || st > 0 ? 1 : smooth(0, 0.6, eh));
          tv.copy(eyeDirs[i]).multiplyScalar(0.062);
          tv.z *= 1.15; tv.y *= 0.82;
          q.setFromUnitVectors(V0.set(0, 0, 1), eyeDirs[i]);
          m4.compose(tv, q, sc.set(sz, sz, sz));
          sclera.setMatrixAt(i, m4);
          faceQ.copy(rollQ);
          if (i === 4) faceQ.multiply(oddQ);
          m4.compose(tv, faceQ, sc.set(sz, sz, sz));
          iris.setMatrixAt(i, m4); pupil.setMatrixAt(i, m4);
        }
        sclera.instanceMatrix.needsUpdate = iris.instanceMatrix.needsUpdate = pupil.instanceMatrix.needsUpdate = true;
      }

      for (const w of wings) poseWing(w, mt, live);
      segs.instanceMatrix.needsUpdate = true; knuckles.instanceMatrix.needsUpdate = true;
      membraneNormals();
      return { t, mt, st, stat, live, back, slide, grow };
    }

    // the parts, for the motion lab and tools/motion/: probes in horror units with their thickness
    const pr = V(), snout = V();
    const inDoor = (p, r) => { pr.copy(p).applyMatrix4(toDoor); return [pr.x, pr.y, pr.z, r]; };
    root.userData.probe = () => probe;
    root.userData.parts = [
      { name: 'egg', group: 'egg', objects: [cup], probe: () => [[egg.position.x, egg.position.y, egg.position.z, RX * egg.scale.x], [top.x, top.y, top.z, 0.05]] },
      { name: 'lid', group: 'egg', objects: [shards], probe: () => [0, 2, 4].map((k) => { const f = flights[k]; pr.copy(f.c).applyMatrix4(f.m).applyMatrix4(egg.matrix); return [pr.x, pr.y, pr.z, shards.visible ? 0.05 * egg.scale.x : 0]; }) },
      { name: 'body', objects: [body], probe: () => bodyPts.map((p, i) => inDoor(p, creature.visible ? (0.06 - 0.035 * i / 5) * scaleNow : 0)) },
      { name: 'head', objects: [head], probe: () => [inDoor(snout.set(0, 0.02, 0.09).applyEuler(head.rotation).multiplyScalar(head.scale.x).add(head.position), creature.visible ? 0.07 * scaleNow : 0)] },
      ...wings.map((w, j) => ({ name: `wing ${j + 1}`, group: 'wings', objects: [segs, knuckles, membrane],
        probe: () => [0, 1, 2, PP - 1].map((i) => inDoor(w.pts[0][i], creature.visible ? 0.013 * (1 - 0.55 * i / (PP - 1)) * scaleNow : 0)) })),
    ];

    return {
      root,
      update(s) {
        const fs = s.phase === 'static' ? 0 : (s.fromStatic || 0);
        if (fs > 0) replaying = true; else if (s.phase === 'static' || s.t < 0.5) replaying = false;
        if (s.phase === 'static') heldW.yaw = heldW.pitch = heldW.lift = 0;
        if (fs > 0) {
          s = { ...s, settle: Math.max(s.settle, fs) };
          woken.yaw = heldW.yaw * fs; woken.pitch = heldW.pitch * fs; woken.lift = heldW.lift * fs;
        }
        let P;
        try { P = pose(s); } finally { if (fs > 0) woken.yaw = woken.pitch = woken.lift = 0; }
        const { t, mt, st, live, back } = P;
        // contact: the first knock puts the top of the egg into the hanging bulb; dragged out under it, it
        // brushes it again (kit.interior answers at most every 0.3 s)
        if (!P.stat && kit.interior && egg.position.z < -0.1) kit.interior.touch(top, t > KNOCKS[0][0] && t < KNOCKS[0][0] + 0.2 ? 1 : 0.5, 0.06 * egg.scale.x);
        // knocking against the folded boards, and dragged out along them, it presses on them
        if (!P.stat && kit.fold && egg.position.z < 0.1) {
          const gap = egg.position.x - RX * egg.scale.x - kit.fold.x1;
          const k1 = M.snap(t, KNOCKS[0][0], 0.07, 2) * (1 - M.snap(t, KNOCKS[0][0] + 0.25, 0.1, 2));
          const press = Math.max(k1 * 0.8, clamp01(1 - gap / 0.06) * 0.35) * (1 - back);
          if (press > 0.02) kit.touch(pr.set(kit.fold.x1, egg.position.y, egg.position.z), press);
        }
        probe = { slide: P.slide, grow: P.grow, live, back, eggX: egg.position.x, eggZ: egg.position.z };

        // Sound: once per change, on the frame it happens; never from the static pose or a replay
        const sound = !P.stat && st < 1 && s.dt > 0 && t > heard.t;
        if (sound) {
          const crossed = (x) => heard.t < x && t >= x;
          heard.win = heard.win.filter((x) => t - x < 1);
          const say = (name, o) => { if (name !== 'scrape') { if (heard.win.length >= (name === 'snap' || name === 'thud' ? 8 : name === 'wet' ? 7 : 5)) return; heard.win.push(t); } kit.cue(name, o); };
          const minor = (name, o) => { if (t - heard.minor < 0.3) return; heard.minor = t; say(name, o); };
          KNOCKS.forEach(([kt], i) => { if (crossed(kt)) say('thud', { p: egg.position, strength: [0.45, 0.6, 0.75][i], bulk: 0.85 }); });
          // drawn along the floor of the box
          if (st === 0 && P.slide > 0 && P.slide < 1 && egg.position.z < 0) say('scrape', { p: bot, strength: 0.14, bulk: 0.7 });
          if (crossed(CRACK_AT)) say('creak', { p: egg.position, strength: 0.3, bulk: 0.6 });
          if (crossed(CRACK_AT + 0.55 * (BURST - CRACK_AT))) say('creak', { p: egg.position, strength: 0.5, bulk: 0.6 });
          if (crossed(BURST)) say('snap', { p: top, strength: 1, bulk: 0.6 });
          if (crossed(BURST + 0.3)) say('tick', { p: top, strength: 0.4, bulk: 0.2 });
          if (crossed(BURST + 0.12)) say('wet', { p: top, strength: 0.4, bulk: 0.4 });
          if (crossed(HOLD_AT + HOLD_FOR)) say('snap', { p: top, strength: 0.5, bulk: 0.5 });
          // the body's thin end and the snout jump on their own grids: a big jump is a snap
          if (t > BURST + 0.1) ['body', 'head'].forEach((n) => {
            const q = n === 'body' ? root.userData.parts[2].probe()[5] : root.userData.parts[3].probe()[0], o = heard.prev[n];
            if (o && Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) > 0.06 && t - heard.snap > 0.08) { heard.snap = t; say('snap', { p: { x: q[0], y: q[1], z: q[2] }, strength: 0.4, bulk: n === 'body' ? 0.5 : 0.3 }); }
          });
          if (crossed(TILT_AT)) say('snap', { p: head.position, strength: 0.55, bulk: 0.3 });
          if (t > BURST + 0.1) wings.forEach((w, j) => {
            const tipP = inDoor(w.pts[0][PP - 1], 0);
            const at = { x: tipP[0], y: tipP[1], z: tipP[2] };
            // a tip that jumps is heard: a snap for a big one, a tick for a beat dropping
            const jump = Math.hypot(at.x - heard.tip[j * 3], at.y - heard.tip[j * 3 + 1], at.z - heard.tip[j * 3 + 2]);
            if (heard.tip[j * 3] !== 1e9 && jump > 0.06 && t - heard.snap > 0.08) { heard.snap = t; say('snap', { p: at, strength: Math.min(1, 0.25 + jump * 5), bulk: 0.25 }); }
            else if (heard.tip[j * 3] !== 1e9 && jump > 0.025 && heard.win.length < 4) minor('tick', { p: at, strength: 0.2, bulk: 0.25 });
          });
          if (st > 0 && heard.settle === 0) minor('tick', { p: top, strength: 0.35, bulk: 0.2 });   // the shards fall
          if (st > 0.1 && heard.settle <= 0.1) say('wet', { p: top, strength: 0.3, bulk: 0.4 });
          if (back > heard.back && egg.position.z < 0 && back < 1) say('scrape', { p: bot, strength: 0.12, bulk: 0.7 });
          if (back >= 0.97 && heard.back < 0.97) say('thud', { p: egg.position, strength: 0.35, bulk: 0.8 });
        }
        if (t < heard.t) { heard.minor = heard.snap = -1e9; heard.tip.fill(1e9); heard.win = []; heard.prev = {}; }
        wings.forEach((w, j) => { const q = inDoor(w.pts[0][PP - 1], 0); heard.tip[j * 3] = q[0]; heard.tip[j * 3 + 1] = q[1]; heard.tip[j * 3 + 2] = q[2]; });
        heard.prev.body = root.userData.parts[2].probe()[5]; heard.prev.head = root.userData.parts[3].probe()[0];
        heard.t = t; heard.live = live; heard.settle = st; heard.back = back;
      },

      // Woken: the head lifts out of the cup a little and turns towards the pointer, held, a step, then slow.
      look(s) {
        const p = s.pointer;
        const yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(p.x - egg.position.x, p.z - egg.position.z)));
        const pitch = Math.max(-0.4, Math.min(0.4, Math.atan2(p.y - egg.position.y, 1)));
        const g = headAim.update(yaw, pitch, s);
        woken.yaw = g.yaw * 0.8; woken.pitch = 0.35 * s.wake + g.pitch * 0.5; woken.lift = 0.5 * s.wake;
        heldW.yaw = woken.yaw; heldW.pitch = woken.pitch; heldW.lift = woken.lift;
        pose({ phase: 'static', settle: 1, t: 0, dt: 0 });
        woken.yaw = woken.pitch = woken.lift = 0;
      },
    };
  },
};
