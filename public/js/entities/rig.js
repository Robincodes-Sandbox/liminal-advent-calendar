/* A skinned rig: bones, a skin generated round them, and corrective joints that keep the volume at every
 * bend. docs/ENTITY-SYSTEM.md has the method and the sources.
 *
 * The skin is one three.js SkinnedMesh, so it is skinned on the GPU (linear blend skinning, LBS), and the
 * WebGPU velocity pass reads last frame's bone matrices (three r187, nodes/accessors/Skinning.js,
 * previousBoneMatrices), so TRAA sees a moving limb as moving. Nothing is rewritten on the CPU per frame
 * except about a hundred bone matrices.
 *
 * LBS blends the positions two bones give a vertex. Across a joint bent by theta, a ring weighted half
 * and half lands at cos(theta/2) of its radius: at 90 degrees the joint is 0.71 as thick as it should be,
 * the "collapsing elbow". Each joint here gets a helper bone that turns half as far as the joint (a
 * half-angle joint, the usual game-rig corrective) and carries the rings round the bend, so each blend
 * spans only theta/2 and the worst ring keeps cos(theta/4) (0.92 at 90 degrees). The helper then widens
 * across the bend to the mitre a real bent tube has there (1/cos(theta/2)), and a small push to the outside
 * of the bend gives the knuckle its bone.
 *
 * Use:
 *   const rig = makeRig(kit);
 *   const wrist = rig.bone('wrist', null, [0, 0, 0]);
 *   const a = rig.bone('a', wrist, [0, 0.1, 0], { len: 0.08 });   // a bone points along its local +y
 *   rig.limb([a, b, c], { radius: (u) => ..., from: 0.85 });
 *   rig.sheet([[wrist, mc0], [wrist, mc1], ...], { thickness });
 *   rig.solid(lidBone, new THREE.BoxGeometry(...));                 // a rigid piece on one bone
 *   const skin = rig.build(material);  root.add(skin);
 *   ...pose bone.quaternion / position / scale each frame, then rig.update();
 */

const V = (T, a) => new T.Vector3(a[0], a[1], a[2]);

export function makeRig(kit, { radial = 10 } = {}) {
  const { THREE } = kit;
  const top = new THREE.Bone(); top.name = 'rig';
  const bones = [top], helpers = [];
  const P = [], N = [], UV = [], SI = [], SW = [], UND = [], IDX = [], TWIN = [];
  let built = null;

  /** A bone. parent null hangs it off the rig's root; pos is its origin in the parent's frame; it points
   *  along its own +y, `len` long (the skin needs the length; a bone with children uses its first child). */
  function bone(name, parent, pos = [0, 0, 0], { len = 0, quat = null } = {}) {
    const b = new THREE.Bone(); b.name = name;
    b.position.set(pos[0], pos[1], pos[2]);
    if (quat) b.quaternion.copy(quat);
    b.userData.len = len;
    (parent || top).add(b);
    bones.push(b);
    return b;
  }

  const index = (b) => bones.indexOf(b);
  const tmpM = new THREE.Matrix4(), inv = new THREE.Matrix4();
  /** A point in a bone's frame, in the rig's (bind) space. */
  const inRig = (b, x, y, z, out) => {
    top.updateMatrixWorld(true);
    inv.copy(top.matrixWorld).invert();
    return out.set(x, y, z).applyMatrix4(tmpM.multiplyMatrices(inv, b.matrixWorld));
  };

  /** A half-angle helper at the joint between bone a and its child b. */
  function helper(a, b, r) {
    const h = new THREE.Bone(); h.name = `${a.name}~${b.name}`;
    h.position.copy(b.position);
    a.add(h); bones.push(h);
    h.userData = { a, b, r, rest: b.quaternion.clone() };
    helpers.push(h);
    return h;
  }

  function addVert(p, n, inf, und = 0, u = 0, v = 0) {
    P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); UND.push(und); UV.push(u, v);
    inf.sort((x, y) => y[1] - x[1]);
    let s = 0; for (let k = 0; k < 4 && k < inf.length; k++) s += inf[k][1];
    for (let k = 0; k < 4; k++) {
      SI.push(k < inf.length ? index(inf[k][0]) : 0);
      SW.push(k < inf.length ? inf[k][1] / s : 0);
    }
    return P.length / 3 - 1;
  }

  /**
   * A limb: a closed tube round a chain of bones, from `from` (0..1 along the first bone) to the tip of the
   * last, ending in a point or a round cap. radius(u, k) gives the radius at u (0..1 down the limb; k the
   * bone it is on), so shafts can be thin and joints knobbed. Joints where a bone is its predecessor's
   * child get a corrective helper unless `helpers` is false (small limbs do without). `under(u, dir)`
   * returns 0..1 for a second colour (kit.mat's `under`), dir the ring direction in the bone's frame.
   */
  function limb(chain, { radius, from = 0, rings = 6, cap = 'point', capLen = 0.4, helpers: withHelpers = true, under = null, side = radial } = {}) {
    const n = chain.length;
    // joints in bind space: the origin of each bone and the tip of the last
    const J = chain.map((b) => inRig(b, 0, 0, 0, new THREE.Vector3()));
    const lastLen = chain[n - 1].userData.len;
    J.push(inRig(chain[n - 1], 0, lastLen, 0, new THREE.Vector3()));
    const L = []; for (let k = 0; k < n; k++) L.push(J[k].distanceTo(J[k + 1]));
    const total = L.reduce((a, b) => a + b, 0) - L[0] * from;
    function sumTo(k) { let s = -L[0] * from; for (let i = 0; i < k; i++) s += L[i]; return s; }
    const H = [null];
    for (let k = 1; k < n; k++) {
      const nested = chain[k].parent === chain[k - 1];
      H.push(withHelpers && nested ? helper(chain[k - 1], chain[k], radius(sumTo(k) / total, k)) : null);
    }
    // rings: on each bone, `rings` of them, plus the cap
    const ringList = [];
    const T = new THREE.Vector3(), Nn = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion();
    let prevT = null;
    for (let k = 0; k < n; k++) {
      const f0 = k === 0 ? from : 0;
      const cnt = Math.max(2, Math.round(rings * (1 - f0)));
      for (let i = 0; i < cnt + (k === n - 1 ? 1 : 0); i++) {
        const f = f0 + (1 - f0) * (i / cnt);
        const p = J[k].clone().lerp(J[k + 1], f);
        T.subVectors(J[k + 1], J[k]).normalize();
        const u = (sumTo(k) + L[k] * f) / total;
        // weights: blend with the helper at each end within a band of the joint
        const band = 0.3;
        let inf;
        if (f < band && H[k]) { const w = 1 - f / band; inf = [[H[k], w * 0.999 + 0.001], [chain[k], 1 - w]]; }
        else if (f > 1 - band && k + 1 < n && H[k + 1]) { const w = 1 - (1 - f) / band; inf = [[H[k + 1], w * 0.999 + 0.001], [chain[k], 1 - w]]; }
        else if (f < band && k > 0 && !H[k]) { const w = 0.5 - 0.5 * f / band; inf = [[chain[k - 1], w], [chain[k], 1 - w]]; }
        else if (f > 1 - band && k + 1 < n && !H[k + 1]) { const w = 0.5 * (f - (1 - band)) / band; inf = [[chain[k + 1], w], [chain[k], 1 - w]]; }
        else inf = [[chain[k], 1]];
        ringList.push({ p, t: T.clone(), u, k, r: radius(u, k), inf });
      }
    }
    // frames: parallel transport down the limb
    const start = P.length / 3;
    const refUp = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < ringList.length; i++) {
      const R = ringList[i];
      if (!prevT) { Nn.copy(refUp).cross(R.t); if (Nn.lengthSq() < 1e-6) Nn.set(1, 0, 0).cross(R.t); Nn.normalize(); }
      else { Q.setFromUnitVectors(prevT, R.t); Nn.applyQuaternion(Q).normalize(); }
      B.crossVectors(R.t, Nn).normalize();
      prevT = R.t;
      R.n = Nn.clone(); R.b = B.clone();
    }
    const dir = new THREE.Vector3(), pos = new THREE.Vector3(), local = new THREE.Vector3();
    const rowStart = [];
    for (const R of ringList) {
      rowStart.push(P.length / 3);
      // side + 1 columns: the last repeats the first so uv runs 0..1 round the ring (a print has no seam)
      for (let j = 0; j <= side; j++) {
        const a = (j / side) * Math.PI * 2;
        dir.copy(R.n).multiplyScalar(Math.cos(a)).addScaledVector(R.b, Math.sin(a));
        pos.copy(R.p).addScaledVector(dir, R.r);
        let und = 0;
        if (under) { inRigDir(chain[R.k], dir, local); und = under(R.u, local); }
        addVert(pos, dir, R.inf.slice(), und, R.u, j / side);
      }
      TWIN.push([rowStart[rowStart.length - 1], rowStart[rowStart.length - 1] + side]);
    }
    for (let i = 0; i + 1 < rowStart.length; i++) for (let j = 0; j < side; j++) {
      const a = rowStart[i] + j, b = rowStart[i] + j + 1, c = rowStart[i + 1] + j, d = rowStart[i + 1] + j + 1;
      IDX.push(a, b, c, b, d, c);   // counter-clockwise seen from outside, so the normals point out
    }
    // the far end: a point (a cone of rings closing in) or a round cap; the near end: a flat disc
    const last = ringList[ringList.length - 1], lastInf = [[chain[n - 1], 1]];
    const capRows = cap === 'point' ? 3 : 4;
    let prev = rowStart[rowStart.length - 1];
    for (let s = 1; s <= capRows; s++) {
      const k = s / capRows;
      const along = cap === 'point' ? k * capLen * last.r * 3 : Math.sin(k * Math.PI / 2) * last.r;
      const rr = cap === 'point' ? last.r * (1 - k) * (1 - 0.25 * k) : last.r * Math.cos(k * Math.PI / 2);
      if (s === capRows) {
        const tip = addVert(pos.copy(last.p).addScaledVector(last.t, along), last.t, lastInf.slice(), under ? under(1, local.set(0, 1, 0)) : 0, 1, 0.5);
        for (let j = 0; j < side; j++) IDX.push(prev + j, prev + j + 1, tip);
      } else {
        const row = P.length / 3;
        for (let j = 0; j <= side; j++) {
          const a = (j / side) * Math.PI * 2;
          dir.copy(last.n).multiplyScalar(Math.cos(a)).addScaledVector(last.b, Math.sin(a));
          const nrm = dir.clone().multiplyScalar(Math.cos(k * 1.2)).addScaledVector(last.t, Math.sin(k * 1.2)).normalize();
          let und = 0; if (under) { inRigDir(chain[n - 1], dir, local); und = under(1, local); }
          addVert(pos.copy(last.p).addScaledVector(last.t, along).addScaledVector(dir, rr), nrm, lastInf.slice(), und, 1, j / side);
        }
        TWIN.push([row, row + side]);
        for (let j = 0; j < side; j++) {
          const a = prev + j, b = prev + j + 1, c = row + j, d = row + j + 1;
          IDX.push(a, b, c, b, d, c);
        }
        prev = row;
      }
    }
    const first = ringList[0], back = addVert(first.p, first.t.clone().negate(), first.inf.slice(), 0, 0, 0.5);
    for (let j = 0; j < side; j++) IDX.push(rowStart[0] + j + 1, rowStart[0] + j, back);
    return { start, end: P.length / 3, helpers: H.filter(Boolean) };
  }

  const qInv = new THREE.Quaternion();
  function inRigDir(b, dirRig, out) {
    top.updateMatrixWorld(true);
    b.getWorldQuaternion(qInv); const qt = top.getWorldQuaternion(new THREE.Quaternion());
    qInv.premultiply(qt.invert()).invert();
    return out.copy(dirRig).applyQuaternion(qInv);
  }

  /**
   * A sheet: a lens-shaped slab spanning several columns, each column a pair [from, to] of bones (the
   * column runs from `from`'s origin to `to`'s origin plus its length), weighted across neighbouring columns
   * so it fans and cups as the columns move. A palm, a web, a fin, a membrane between ribs.
   * thickness(u, v) is the half thickness at u along the columns and v across (0..1); ridge adds a bump
   * over each column (metacarpals under thin skin).
   */
  function sheet(columns, { rows = 10, across = 14, thickness, normal = [0, 0, 1], ridge = 0, under = null } = {}) {
    const C = columns.length;
    const A = columns.map(([f]) => inRig(f, 0, 0, 0, new THREE.Vector3()));
    const Bp = columns.map(([, t]) => inRig(t, 0, t.userData.len, 0, new THREE.Vector3()));
    const nrm = new THREE.Vector3(...normal).normalize();
    const p = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3();
    const grid = [[], []];
    for (let side = 0; side < 2; side++) {
      const sgn = side === 0 ? 1 : -1;
      for (let i = 0; i <= rows; i++) {
        const u = i / rows, row = [];
        for (let j = 0; j <= across; j++) {
          const v = j / across, x = v * (C - 1), a = Math.min(C - 2, Math.floor(x)), f = x - a;
          p.copy(A[a]).lerp(Bp[a], u); q.copy(A[a + 1]).lerp(Bp[a + 1], u); p.lerp(q, f);
          const colBump = ridge * Math.pow(Math.cos(Math.PI * (x - Math.round(x))), 6);
          const lens = Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)) * Math.pow(Math.max(0, 1 - (2 * u - 1) ** 2), 0.25);
          const th = thickness(u, v) * lens * (1 + (side === 0 ? colBump : 0));
          p.addScaledVector(nrm, sgn * th);
          const fa = columns[a][1], fb = columns[a + 1][1], wrist = columns[a][0];
          const inf = [[fa, (1 - f) * Math.min(1, u * 3)], [fb, f * Math.min(1, u * 3)], [wrist, Math.max(0, 1 - u * 3)]].filter((e) => e[1] > 1e-4);
          d.copy(nrm).multiplyScalar(sgn);
          row.push(addVert(p, d, inf, under ? under(u, v, sgn) : 0, u, v));
        }
        grid[side].push(row);
      }
    }
    for (let side = 0; side < 2; side++) for (let i = 0; i < rows; i++) for (let j = 0; j < across; j++) {
      const g = grid[side], a = g[i][j], b = g[i][j + 1], c = g[i + 1][j], e = g[i + 1][j + 1];
      if (side === 0) IDX.push(a, b, c, b, e, c); else IDX.push(a, c, b, b, c, e);
    }
  }

  /**
   * A rod: a soft limb with no joints of its own (a tentacle, a stalk, a tail, a neck), drawn each frame
   * through a few control points. It is n free bones hung off the rig's root, skinned as one tapered tube;
   * set() runs a centripetal Catmull-Rom curve through the points (as kit.tube does), stands a bone on
   * each of n chords of it, aims it down the chord and stretches it to the chord's length, so the skin
   * follows the curve on its axis and the GPU does the rest. Only the n bone matrices change per frame.
   * `radius(u)` is the radius at rest, u 0 at the root and 1 at the tip; set()'s `girth(u)` scales it
   * across (an arm thinning as it stretches) and `across(u)` scales its local x alone, flattening the tube
   * (a fish's flank, an eel's body: x is the side `toward` turns it to). Each bone's local x is turned towards `toward(T, u, out)`
   * (a direction, made square to the chord; carried on from the bone before where there is none), so a
   * pale underside (`under(u, dirLocal)`, kit.mat's `under`) stays where the caller wants it.
   * frameAt(u) gives {p, t, x, r} on the posed rod, for hanging suckers, eyes or buds on it.
   */
  let rods = 0;
  function rod(n, { radius, rings = 2, side = radial, cap = 'point', capLen = 0.4, under = null, toward = null, jointed = false } = {}) {
    const id = rods++, l = 1 / n, chain = [];
    for (let k = 0; k < n; k++) chain.push(bone(`rod${id}.${k}`, null, [0, k * l, 0], { len: l }));
    limb(chain, { radius: (u) => radius(u), rings, side, cap, capLen, helpers: false, under });
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)], false, 'centripetal');
    const S = Array.from({ length: n + 1 }, () => new THREE.Vector3());
    const T = Array.from({ length: n }, () => new THREE.Vector3()), X = Array.from({ length: n }, () => new THREE.Vector3());
    const len = new Float32Array(n), G = new Float32Array(n).fill(1);
    const Zt = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Quaternion();
    function set(points, { girth = null, across = null } = {}) {
      // (jointed: the n + 1 points are the joints themselves, a bone straight between each two, as a skeleton's
      // are; otherwise a curve through them)
      if (jointed) for (let i = 0; i <= n; i++) S[i].copy(points[i]);
      else { curve.points = points; for (let i = 0; i <= n; i++) curve.getPoint(i / n, S[i]); }
      for (let k = 0; k < n; k++) {
        T[k].subVectors(S[k + 1], S[k]); len[k] = T[k].length();
        if (len[k] < 1e-7) { if (k) T[k].copy(T[k - 1]); else T[k].set(0, 1, 0); } else T[k].divideScalar(len[k]);
        let ok = false;
        if (toward) { toward(T[k], (k + 0.5) / n, X[k]); X[k].addScaledVector(T[k], -X[k].dot(T[k])); ok = X[k].lengthSq() > 1e-6; }
        if (!ok) {
          if (k) { q.setFromUnitVectors(T[k - 1], T[k]); X[k].copy(X[k - 1]).applyQuaternion(q); }
          else { X[k].set(1, 0, 0); if (Math.abs(T[k].x) > 0.9) X[k].set(0, 0, 1); }
          X[k].addScaledVector(T[k], -X[k].dot(T[k]));
        }
        X[k].normalize();
        Zt.crossVectors(X[k], T[k]);
        const b = chain[k];
        b.position.copy(S[k]);
        b.quaternion.setFromRotationMatrix(M.makeBasis(X[k], T[k], Zt));
        G[k] = girth ? girth((k + 0.5) / n) : 1;
        b.scale.set(G[k] * (across ? across((k + 0.5) / n) : 1), Math.max(1e-4, len[k]) / l, G[k]);
      }
    }
    const fr = { p: new THREE.Vector3(), t: new THREE.Vector3(), x: new THREE.Vector3(), r: 0 };
    function frameAt(u) {
      const x = Math.min(n - 1e-4, Math.max(0, u) * n), k = Math.floor(x), f = x - k;
      fr.p.copy(S[k]).addScaledVector(T[k], len[k] * f);
      fr.t.copy(T[k]); fr.x.copy(X[k]); fr.r = radius(u) * G[k];
      return fr;
    }
    return { bones: chain, set, frameAt, points: S };
  }

  /**
   * A blade: a thin sheet along a chain of n free bones, for a petal, a leaf, a fin or a frill. The sheet
   * is a grid `length` long (u 0..1) and `width(u)` either side of its midline (v 0..1 edge to edge), lifted
   * off its plane by `shape(u, v)` (the cup, a keel, the veins); its front faces +z, so give the material
   * side 'double' if both faces show. Each frame set(stations, across, scale) stands bone k on stations[k],
   * aims it at stations[k + 1] and turns its x to across[k]; `scale(k)` (optional) widens it across, so a
   * closed petal can be narrower than an open one. A vertex is blended between the two bones nearest it,
   * so the sheet bends smoothly through any curve the stations make. Only n bone matrices change a frame.
   */
  let blades = 0;
  function blade(n, { length, width, shape = () => 0, rows = 16, across = 8, under = null } = {}) {
    const id = blades++, l = length / n, chain = [];
    for (let k = 0; k < n; k++) chain.push(bone(`blade${id}.${k}`, null, [0, k * l, 0], { len: l }));
    const p = new THREE.Vector3(), nz = new THREE.Vector3(0, 0, 1), start = P.length / 3;
    for (let i = 0; i <= rows; i++) {
      const u = i / rows, w = width(u), x = u * n - 0.5, c = Math.max(0, Math.min(n - 2, Math.floor(x))), f = Math.max(0, Math.min(1, x - c));
      for (let j = 0; j <= across; j++) {
        const v = j / across;
        p.set((2 * v - 1) * w, u * length, shape(u, v));
        const inf = n === 1 ? [[chain[0], 1]] : [[chain[c], 1 - f + 1e-4], [chain[c + 1], f + 1e-4]];
        addVert(p, nz, inf, under ? under(u, v) : 0, v, u);
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < across; j++) {
      const a = start + i * (across + 1) + j, b = a + 1, c = a + across + 1, d = c + 1;
      IDX.push(a, b, c, b, d, c);
    }
    const T = new THREE.Vector3(), X = new THREE.Vector3(), Zt = new THREE.Vector3(), M = new THREE.Matrix4();
    function set(stations, acrossDirs, scale = null) {
      for (let k = 0; k < n; k++) {
        T.subVectors(stations[k + 1], stations[k]);
        const len = T.length();
        if (len < 1e-7) T.set(0, 1, 0); else T.divideScalar(len);
        X.copy(acrossDirs[k]).addScaledVector(T, -acrossDirs[k].dot(T));
        if (X.lengthSq() < 1e-8) X.set(1, 0, 0).addScaledVector(T, -T.x);
        X.normalize();
        Zt.crossVectors(X, T);
        const b = chain[k];
        b.position.copy(stations[k]);
        b.quaternion.setFromRotationMatrix(M.makeBasis(X, T, Zt));
        const s = scale ? scale(k) : 1;
        b.scale.set(s, Math.max(1e-4, len) / l, 1);
      }
    }
    return { bones: chain, set, length };
  }

  /**
   * A solid: a rigid piece carried wholly by one bone (a panel of a box, a plate, a shell, a blade that does
   * not bend). `geometry` is any three.js BufferGeometry in the bone's own frame (indexed or not; its normals
   * and uv are kept, computed if missing); every vertex is weighted 1 to `bone`, so moving the bone moves the
   * piece and nothing deforms. `under(p, n)` gives 0..1 for the second colour from the vertex's position and
   * normal in the bone's frame (the inner face of a panel). A hinged net of solids is bones parented to each
   * other at their hinge lines; posing it is setting each bone's quaternion. The geometry is copied, not kept,
   * and its normals are kept as given, so hard edges stay hard.
   */
  const KEEP = [];
  function solid(b, geometry, { under = null } = {}) {
    const g = geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    top.updateMatrixWorld(true);
    tmpM.multiplyMatrices(inv.copy(top.matrixWorld).invert(), b.matrixWorld);
    const nm = new THREE.Matrix3().getNormalMatrix(tmpM);
    const p = new THREE.Vector3(), n = new THREE.Vector3(), pb = new THREE.Vector3(), nb = new THREE.Vector3();
    const base = P.length / 3;
    for (let i = 0; i < pos.count; i++) {
      pb.fromBufferAttribute(pos, i); nb.fromBufferAttribute(nor, i);
      p.copy(pb).applyMatrix4(tmpM); n.copy(nb).applyMatrix3(nm).normalize();
      addVert(p, n, [[b, 1]], under ? under(pb, nb) : 0, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) IDX.push(base + g.index.getX(i));
    else for (let i = 0; i < pos.count; i++) IDX.push(base + i);
    KEEP.push([base, P.length / 3]);
    return { start: base, end: P.length / 3 };
  }

  /** Build the skin. Call once, after every bone, limb and sheet. */
  function build(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
    g.setAttribute('under', new THREE.Float32BufferAttribute(UND, 1));
    g.setIndex(IDX);
    g.computeVertexNormals();
    // a solid's normals are its own (flat faces, hard edges): put them back
    for (const [a, z] of KEEP) for (let i = a * 3; i < z * 3; i++) g.attributes.normal.array[i] = N[i];
    // the seam column's twins each saw only their own side's faces: give both the shared normal
    const nn = g.attributes.normal.array;
    for (const [a, b] of TWIN) {
      const x = nn[a * 3] + nn[b * 3], y = nn[a * 3 + 1] + nn[b * 3 + 1], z = nn[a * 3 + 2] + nn[b * 3 + 2];
      const l = Math.hypot(x, y, z) || 1;
      for (const i of [a, b]) { nn[i * 3] = x / l; nn[i * 3 + 1] = y / l; nn[i * 3 + 2] = z / l; }
    }
    const skin = new THREE.SkinnedMesh(g, material);
    skin.castShadow = true; skin.receiveShadow = true;
    skin.frustumCulled = false;
    skin.add(top);
    skin.updateMatrixWorld(true);
    for (const b of bones) { b.userData.restQ = b.quaternion.clone(); b.userData.restP = b.position.clone(); }
    // three picks a uniform buffer or, past its size limit, a bone texture (TSL getBoneMatricesNode)
    const skeleton = new THREE.Skeleton(bones);
    skin.bind(skeleton);
    built = skin;
    return skin;
  }

  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), yb = new THREE.Vector3(), off = new THREE.Vector3();
  /** After posing: turn every helper half as far as its joint, scale it to keep the joint's thickness,
   *  and push it to the outside of the bend by `knuckle` of its radius. */
  function update(knuckle = 0.35) {
    for (const h of helpers) {
      const { b, rest, r } = h.userData;
      qa.copy(rest).invert().multiply(b.quaternion);           // the joint's turn from its rest
      const theta = 2 * Math.acos(Math.min(1, Math.abs(qa.w)));
      qb.identity().slerp(qa, 0.5);
      h.quaternion.copy(rest).multiply(qb);
      // a bent tube cut at the bisector is an ellipse r / cos(theta/2) across the bend (a mitre); the helper
      // stands on the bisector, so its axis across the bend is the one to widen. That axis is
      // perpendicular to the turn's own axis; bones turn mostly about x (flexion) or z (spread).
      const mitre = Math.min(1.6, 1 / Math.max(0.3, Math.cos(theta / 2)));
      const s = Math.sin(theta / 2), ax = s > 1e-5 ? Math.abs(qa.x) / s : 0, az = s > 1e-5 ? Math.abs(qa.z) / s : 0;
      h.scale.set(1 + (mitre - 1) * az, 1, 1 + (mitre - 1) * ax);
      // the outside of the bend, in the parent's frame: away from where the child's axis now leans
      yb.set(0, 1, 0).applyQuaternion(b.quaternion);
      off.set(-yb.x, 0, -yb.z);
      const l = off.length();
      h.position.copy(b.position);
      if (l > 1e-5) h.position.addScaledVector(off, (knuckle * r * Math.sin(theta / 2)) / l);
    }
    if (built) built.updateMatrixWorld(true);
  }

  /** A bone's origin (or a point along it) in the rig's current space. */
  const pt = (b, y = 0, out = new THREE.Vector3()) => inRig(b, 0, y, 0, out);

  return { THREE, top, bones, helpers, bone, limb, sheet, rod, blade, solid, build, update, pt, get skin() { return built; } };
}
