/* Day 20: the egg. A speckled egg slides out of the door and knocks against something inside it; a
 * glowing crack runs round its waist, the top bursts into shards that hang in the air, and a small
 * green thing climbs out and unfurls two pairs of ribbed membrane wings, fanning them open like
 * folding fans and beating them out of step, five amber eyes on its head looking about.
 * Static form: the broken bottom half of the shell back in the cavity, the creature sunk inside it,
 * one folded wing poking over the jagged rim. */

const NC = 48;          // columns round the egg
const RB = 14;          // rows in the cup
const RT = 7;           // rows in each side shard
const RC = 6;           // rows in the cap
const PP = 6;           // points per wing spar
const MS = 6, MM = 10;  // membrane grid across and along each panel

export default {
  name: 'The egg',
  presentFor: 4.6,

  build(kit) {
    const { THREE, PALETTE, ease, clamp01, lerp, smooth } = kit;
    const r = kit.rng(2020);
    const root = new THREE.Group();
    const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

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
    const crackTube = kit.tube(crackMat, { segments: 150, radial: 5, radius: () => 0.0055 });
    egg.add(crackTube);
    const crackLoop = [];
    for (let j = 0; j <= NC; j++) crackLoop.push(eggPoint(thetaOf(j), crack[j % NC], false, V()).multiplyScalar(1.012));
    const CRACK_PTS = 60;
    const crackPts = Array.from({ length: CRACK_PTS }, () => V());

    // flecks of shell thrown out at the burst
    const FLECKS = 28;
    const flecks = kit.instanced(new THREE.TetrahedronGeometry(1, 0), shardOut, FLECKS);
    flecks.frustumCulled = false;
    egg.add(flecks);
    const fleckData = Array.from({ length: FLECKS }, () => ({
      dir: V(r.range(-1, 1), r.range(-0.2, 1), r.range(-0.3, 1)).normalize(), speed: r.range(0.6, 1.3),
      size: r.range(0.008, 0.018), spin: V(r.range(-6, 6), r.range(-6, 6), r.range(-6, 6)),
    }));

    // ---------------------------------------------------------------- the creature
    const greenMat = kit.mat(PALETTE.green, { rough: 0.6, print: 'dots', printScale: 26 });
    const membraneMat = kit.mat(PALETTE.greenDark, { rough: 0.75, side: 'double', print: 'rows', printScale: 9 });
    const boneMat = kit.mat(PALETTE.bone, { rough: 0.5 });
    const creature = new THREE.Group();
    egg.add(creature);

    const body = kit.tube(greenMat, { segments: 36, radial: 12, radius: (s) => 0.022 + 0.05 * Math.sin(Math.PI * Math.pow(s, 0.8)) * (1 - 0.45 * s) });
    creature.add(body);
    const bodyPts = Array.from({ length: 6 }, () => V());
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
    const wingDefs = [
      { side: 1, u: 0.66, k: 5, len: 0.62, folded: 0.55, open: [1.15, -0.45], closed: -1.45, phase: 0, amp: 0.55, delay: 0.0 },
      { side: -1, u: 0.66, k: 5, len: 0.62, folded: 1.0, lean: 0.5, spread: 0.7, open: [1.15, -0.45], closed: 1.25, phase: 0.25, amp: 0.55, delay: 0.08 },
      { side: 1, u: 0.42, k: 4, len: 0.4, folded: 0.55, open: [-0.1, -1.0], closed: -1.5, phase: 1.9, amp: 0.4, delay: 0.22 },
      { side: -1, u: 0.42, k: 4, len: 0.4, folded: 0.55, open: [-0.1, -1.0], closed: -1.5, phase: 2.2, amp: 0.4, delay: 0.3 },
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
    const A = V(), B = V(), up = V(0, 1, 0), dx = V(), dz = V(), nn = V();

    function poseWing(w, t, live, unfold) {
      const fr = body.frameAt(w.u);
      w.shoulder.copy(fr.p).addScaledVector(V0.set(w.side, 0, 0), fr.r * 0.8);
      const flapT = (tt) => Math.sin(tt * 5.2 + w.phase) * w.amp * smooth(0, 0.5, unfold - 0.5);
      for (let k = 0; k < w.k; k++) {
        const f = w.k === 1 ? 0 : k / (w.k - 1);
        const openA = lerp(w.open[0], w.open[1], f);
        const closedA = w.closed + (f - 0.5) * lerp(w.spread || 0.08, 0.05, live);
        const alpha = lerp(closedA, openA, unfold);
        const L = w.lens[k] * lerp(lerp(w.folded, 0.55, live), 1, unfold);
        const pts = w.pts[k];
        pts[0].copy(w.shoulder);
        let x = 0, y = 0;
        for (let i = 1; i < PP; i++) {
          const p = i / (PP - 1);
          const ang = alpha + flapT(t - 0.11 * p - w.delay) * live - lerp(0.35, 0.12, unfold) * p * p;
          const step = L / (PP - 1);
          x += Math.cos(ang) * step; y += Math.sin(ang) * step;
          const zz = -lerp(0.06, 0.18, unfold) * L * p * p - (1 - unfold) * 0.04 * f + (w.lean || 0) * (1 - live) * L * p * p;
          pts[i].set(w.shoulder.x + w.side * x, w.shoulder.y + y, w.shoulder.z + zz);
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
      // membranes between neighbouring spars, scalloped at the trailing edge, billowing as they beat
      const vel = Math.cos(t * 5.2 + w.phase) * live * smooth(0, 0.5, unfold - 0.5);
      for (let k = 0; k < w.k - 1; k++) {
        const p0 = (w.panel0 + k) * PV;
        for (let s = 0; s <= MS; s++) {
          const fs = s / MS, scallop = 1 - 0.24 * Math.sin(Math.PI * fs);
          for (let m = 0; m <= MM; m++) {
            const fm = (m / MM) * scallop;
            sampleSpar(w.pts[k], fm, A); sampleSpar(w.pts[k + 1], fm, B);
            A.lerp(B, fs);
            const bil = Math.sin(Math.PI * fs) * Math.sin(Math.PI * m / MM) * (0.012 + 0.03 * vel) * w.side
              + (k % 2 ? 1 : -1) * Math.sin(Math.PI * fs) * (m / MM) * 0.035 * (1 - live);   // a folded fan's pleats
            const v = (p0 + s * (MM + 1) + m) * 3;
            mPos[v] = A.x; mPos[v + 1] = A.y; mPos[v + 2] = A.z - bil;
          }
        }
      }
    }
    const V0 = V();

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
    const knocks = [0.5, 0.78, 1.0, 1.16];
    const BURST = 1.3;
    const SS = 0.9;   // the static shell's scale
    const eggLive = V(0, 0.02, 0.78), eggStatic = V(0, -0.5 + SS * H / 2 + 0.02, -0.68);
    const sPos = shardGeo.attributes.position.array, sNor = shardGeo.attributes.normal.array;
    const ctr = V(), off = V(), ax = V(0, 1, 0);

    function poseShards(t, live) {
      const tau = t - BURST;
      for (let k = 0; k < SH; k++) {
        const f = flights[k];
        if (tau <= 0) {
          // jostled by the knocks before the burst
          let j = 0;
          for (const kt of knocks) if (t > kt) j += Math.exp(-(t - kt) * 14) * 0.012;
          f.m.makeTranslation(f.c.x * j * 3, f.c.y * j * 2, f.c.z * j * 3);
          continue;
        }
        const d = (1 - Math.exp(-tau * 3.2)) / 3.2;
        off.copy(f.vel).multiplyScalar(d);
        off.y -= 0.05 * tau * tau * 0.5;
        ctr.copy(f.c).add(off).applyAxisAngle(ax, f.drift * tau * 0.5);
        f.q.setFromAxisAngle(f.axis, f.spin * d + 0.4 * tau);
        f.m.makeRotationFromQuaternion(f.q);
        tv.copy(f.c).applyQuaternion(f.q);
        f.m.setPosition(ctr.x - tv.x, ctr.y - tv.y, ctr.z - tv.z);
      }
      const e = 0;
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
      return e;
    }

    return {
      root,
      update(s) {
        const live = 1 - ease.inOutCubic(s.settle);
        const stat = s.settle >= 1;
        const t = stat ? 0 : s.t;

        // the egg slides out, knocks, and floats; back into the cavity as it settles
        const slide = ease.outBack(clamp01(t / 0.5), 1.3);
        let tiltX = 0, tiltZ = 0;
        for (let i = 0; i < knocks.length; i++) {
          const dt = t - knocks[i];
          if (dt > 0) { const a = Math.exp(-dt * 7) * Math.sin(dt * 34); tiltZ += a * 0.16 * (i % 2 ? -1 : 1); tiltX += a * 0.07; }
        }
        const bob = Math.sin(t * 2.2) * 0.02;
        egg.position.set(
          lerp(eggStatic.x, eggLive.x, live),
          lerp(eggStatic.y, lerp(-0.12, eggLive.y + bob, slide), live),
          lerp(eggStatic.z, lerp(-0.66, eggLive.z, slide), live),
        );
        egg.scale.setScalar(lerp(SS, lerp(0.9, 1.3, slide), live));
        const lean = smooth(BURST, BURST + 0.5, t) * 0.18;
        egg.rotation.set(lerp(0.22, tiltX - lean + slide * 0.08, live), Math.sin(t * 0.9) * 0.25 * live, tiltZ * live);

        // the crack runs round, then the shell bursts
        const grow = smooth(0.45, 1.25, t);
        crackTube.visible = !stat && t < BURST && grow > 0.01;
        if (crackTube.visible) {
          const span = grow * NC;
          for (let i = 0; i < CRACK_PTS; i++) {
            const f = (i / (CRACK_PTS - 1)) * span, j = Math.min(NC - 1, Math.floor(f)), k = f - j;
            crackPts[i].lerpVectors(crackLoop[j], crackLoop[j + 1], k);
          }
          crackTube.setPoints(crackPts);
        }
        shards.visible = !stat;
        if (!stat) poseShards(t, live);
        flecks.visible = !stat && t > BURST;
        if (flecks.visible) {
          const tau = t - BURST, d = (1 - Math.exp(-tau * 2.6)) / 2.6;
          for (let i = 0; i < FLECKS; i++) {
            const f = fleckData[i];
            tv.copy(f.dir).multiplyScalar(0.18 + f.speed * d); tv.y += 0.12 - 0.12 * tau * tau;
            e3.set(f.spin.x * tau, f.spin.y * tau, f.spin.z * tau);
            q.setFromEuler(e3);
            const sz = f.size * (1 - smooth(1.8, 3.2, tau));
            m4.compose(tv, q, sc.set(sz, sz * 0.4, sz));
            flecks.setMatrixAt(i, m4);
          }
          flecks.instanceMatrix.needsUpdate = true;
        }

        // the creature climbs out and unfurls
        const emerge = ease.outBack(clamp01((t - BURST - 0.05) / 0.6), 1.2) * live;
        const unfold = clamp01(ease.outBack(clamp01((t - BURST - 0.3) / 0.85), 1.5)) * live;
        creature.visible = stat || s.settle > 0 || t > BURST;
        const grown = lerp(0.62, 1.5, smooth(0, 1, emerge));
        creature.scale.setScalar(grown);
        creature.position.set(0, lerp(-0.02, 0.06, emerge), 0);
        for (let i = 0; i < 6; i++) {
          const a = bodyStatic[i], b = bodyLive[i], f = i / 5;
          bodyPts[i].lerpVectors(a, b, emerge);
          bodyPts[i].x += Math.sin(t * 2.6 - f * 2) * 0.03 * f * emerge;
          bodyPts[i].z += Math.sin(t * 1.9 - f * 1.5) * 0.02 * f * emerge;
        }
        body.setPoints(bodyPts);

        // head at the end of the neck, bowed when static, looking about when alive
        const tip = body.frameAt(1);
        head.position.copy(tip.p);
        const look = Math.floor(t * 1.6);
        head.rotation.set(
          lerp(1.2, -0.15 + Math.sin(look * 4.1) * 0.25 + Math.sin(t * 3) * 0.05, emerge),
          lerp(0, Math.sin(look * 7.3) * 0.5, emerge),
          lerp(0.3, Math.sin(t * 1.3) * 0.15, emerge),
        );
        head.scale.setScalar(lerp(0.7, 1, emerge));
        const eyesOn = emerge > 0.02;
        sclera.visible = iris.visible = pupil.visible = eyesOn;
        if (eyesOn) {
          for (let i = 0; i < EYES; i++) {
            const ph = (t + eyeBlink[i]) % 2.4;
            const lid = ph < 0.14 ? 1 - Math.sin((ph / 0.14) * Math.PI) * 0.92 : 1;
            const sz = eyeSize[i] * smooth(0, 0.6, emerge);
            tv.copy(eyeDirs[i]).multiplyScalar(0.062);
            tv.z *= 1.15; tv.y *= 0.82;
            q.setFromUnitVectors(V0.set(0, 0, 1), eyeDirs[i]);
            m4.compose(tv, q, sc.set(sz, sz, sz));
            sclera.setMatrixAt(i, m4);
            e3.set(-0.15 + Math.sin(look * 3.3 + i) * 0.3, Math.sin(look * 5.1 + i * 2) * 0.4, 0);
            qq.setFromEuler(e3).premultiply(q);
            m4.compose(tv, qq, sc.set(sz, sz * lid, sz));
            iris.setMatrixAt(i, m4); pupil.setMatrixAt(i, m4);
          }
          sclera.instanceMatrix.needsUpdate = iris.instanceMatrix.needsUpdate = pupil.instanceMatrix.needsUpdate = true;
        }

        for (const w of wings) poseWing(w, t, live, clamp01(unfold - w.delay * (1 - unfold)));
        segs.instanceMatrix.needsUpdate = true; knuckles.instanceMatrix.needsUpdate = true;
        membraneNormals();
      },
    };
  },
};
