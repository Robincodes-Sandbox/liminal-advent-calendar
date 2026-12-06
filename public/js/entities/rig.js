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
 *   const skin = rig.build(material);  root.add(skin);
 *   ...pose bone.quaternion / position / scale each frame, then rig.update();
 */

const V = (T, a) => new T.Vector3(a[0], a[1], a[2]);

export function makeRig(kit, { radial = 10 } = {}) {
  const { THREE } = kit;
  const top = new THREE.Bone(); top.name = 'rig';
  const bones = [top], helpers = [];
  const P = [], N = [], SI = [], SW = [], UND = [], IDX = [];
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

  function addVert(p, n, inf, und = 0) {
    P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); UND.push(und);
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
      for (let j = 0; j < side; j++) {
        const a = (j / side) * Math.PI * 2;
        dir.copy(R.n).multiplyScalar(Math.cos(a)).addScaledVector(R.b, Math.sin(a));
        pos.copy(R.p).addScaledVector(dir, R.r);
        let und = 0;
        if (under) { inRigDir(chain[R.k], dir, local); und = under(R.u, local); }
        addVert(pos, dir, R.inf.slice(), und);
      }
    }
    for (let i = 0; i + 1 < rowStart.length; i++) for (let j = 0; j < side; j++) {
      const a = rowStart[i] + j, b = rowStart[i] + (j + 1) % side, c = rowStart[i + 1] + j, d = rowStart[i + 1] + (j + 1) % side;
      IDX.push(a, c, b, b, c, d);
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
        const tip = addVert(pos.copy(last.p).addScaledVector(last.t, along), last.t, lastInf.slice(), under ? under(1, local.set(0, 1, 0)) : 0);
        for (let j = 0; j < side; j++) IDX.push(prev + j, tip, prev + (j + 1) % side);
      } else {
        const row = P.length / 3;
        for (let j = 0; j < side; j++) {
          const a = (j / side) * Math.PI * 2;
          dir.copy(last.n).multiplyScalar(Math.cos(a)).addScaledVector(last.b, Math.sin(a));
          const nrm = dir.clone().multiplyScalar(Math.cos(k * 1.2)).addScaledVector(last.t, Math.sin(k * 1.2)).normalize();
          let und = 0; if (under) { inRigDir(chain[n - 1], dir, local); und = under(1, local); }
          addVert(pos.copy(last.p).addScaledVector(last.t, along).addScaledVector(dir, rr), nrm, lastInf.slice(), und);
        }
        for (let j = 0; j < side; j++) {
          const a = prev + j, b = prev + (j + 1) % side, c = row + j, d = row + (j + 1) % side;
          IDX.push(a, c, b, b, c, d);
        }
        prev = row;
      }
    }
    const first = ringList[0], back = addVert(first.p, first.t.clone().negate(), first.inf.slice());
    for (let j = 0; j < side; j++) IDX.push(rowStart[0] + (j + 1) % side, back, rowStart[0] + j);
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
          row.push(addVert(p, d, inf, under ? under(u, v, sgn) : 0));
        }
        grid[side].push(row);
      }
    }
    for (let side = 0; side < 2; side++) for (let i = 0; i < rows; i++) for (let j = 0; j < across; j++) {
      const g = grid[side], a = g[i][j], b = g[i][j + 1], c = g[i + 1][j], e = g[i + 1][j + 1];
      if (side === 0) IDX.push(a, b, c, b, e, c); else IDX.push(a, c, b, b, c, e);
    }
  }

  /** Build the skin. Call once, after every bone, limb and sheet. */
  function build(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
    g.setAttribute('under', new THREE.Float32BufferAttribute(UND, 1));
    g.setIndex(IDX);
    g.computeVertexNormals();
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

  return { THREE, top, bones, helpers, bone, limb, sheet, build, update, pt, get skin() { return built; } };
}
