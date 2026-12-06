/* Strands: many thin tubes posed on the GPU from a handful of numbers each. docs/ENTITY-SYSTEM.md, "Strands".
 *
 * A rod (rig.js) is the tool for a limb you see up close: a tentacle, a stalk, a neck. It costs a bone per
 * chord, and every bone is a matrix the CPU composes and multiplies each frame. A jellyfish's sixteen
 * fronds at a dozen bones each is two hundred bones before the bell has moved, more than the whole frame
 * budget of a horror. Strands are for that case: a crowd of thin tubes (fronds, hair, roots, threads).
 *
 * The caller hands each strand a list of points and a radius per point, as the old kit.tube did. The CPU
 * carries a parallel-transport frame down each strand (a few multiplies a point; no curve, no vertices)
 * and writes point, radius and frame into a float texture, one texel each. The vertex shader reads its
 * strand, row and angle from an attribute, loads three texels and places itself on the ring; nothing else
 * is uploaded. Last frame's texture is kept beside this frame's and the shader hands the velocity pass
 * where the vertex was, so TRAA sees a swinging frond as moving (as day 1's prevPos, ENTITY-SYSTEM.md
 * "Skinning and motion vectors"). The shadow pass uses the same position node (three r187 Renderer,
 * _getShadowNodes), so the strands cast their own shadows.
 *
 *   const fr = makeStrands(kit, material, { count: 16, rows: 30, radial: 6 });
 *   root.add(fr.mesh);
 *   fr.set(c, points, radii);   // per strand: Vector3s root first, a radius each (rows of them)
 *   fr.done();                  // once a frame, after the last set
 *   fr.at(c, i)                 // {p, r} as last set, for probes and keepOut
 *
 * WebGL2: textureLoad is texelFetch; the texture is RGBA32F, which WebGL2 reads in a vertex shader.
 */
import { Fn, attribute, textureLoad, ivec2, int, cos, sin, positionPrevious, normalLocal } from 'three/tsl';

export function makeStrands(kit, material, { count, rows, radial = 6 }) {
  const { THREE } = kit;
  const W = rows, H = count * 3;
  const tex = () => {
    const t = new THREE.DataTexture(new Float32Array(W * H * 4), W, H, THREE.RGBAFormat, THREE.FloatType);
    t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  };
  const cur = tex(), prev = tex();
  const A = cur.image.data, B = prev.image.data;

  // the geometry: only which strand, row and angle each vertex is; the shader does the rest
  const cols = radial + 1, per = rows * cols;
  const sp = new Float32Array(count * per * 3), uvs = new Float32Array(count * per * 2), index = [];
  for (let c = 0; c < count; c++) for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const v = c * per + i * cols + j;
    sp[v * 3] = c; sp[v * 3 + 1] = i; sp[v * 3 + 2] = (j / radial) * Math.PI * 2;
    uvs[v * 2] = j / radial; uvs[v * 2 + 1] = i / (rows - 1);
    if (i < rows - 1 && j < radial) { const a = v, b = a + cols; index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * per * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * per * 3), 3));
  g.setAttribute('strand', new THREE.BufferAttribute(sp, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(index);

  const at = (t, x, y) => textureLoad(t, ivec2(x, y));
  material.positionNode = Fn(() => {
    const s = attribute('strand', 'vec3');
    const row = int(s.y), base = int(s.x).mul(3), a = s.z, ca = cos(a), sa = sin(a);
    const p = at(cur, row, base), n = at(cur, row, base.add(1)).xyz, b = at(cur, row, base.add(2)).xyz;
    const d = n.mul(ca).add(b.mul(sa));
    normalLocal.assign(d);
    const pp = at(prev, row, base), np = at(prev, row, base.add(1)).xyz, bp = at(prev, row, base.add(2)).xyz;
    positionPrevious.assign(pp.xyz.add(np.mul(ca).add(bp.mul(sa)).mul(pp.w)));
    return p.xyz.add(d.mul(p.w));
  })();
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const T = new THREE.Vector3(), N = new THREE.Vector3(), Bn = new THREE.Vector3(), Tp = new THREE.Vector3(), q = new THREE.Quaternion();
  const P = Array.from({ length: count * rows }, () => new THREE.Vector3()), R = new Float32Array(count * rows);
  let fresh = false;
  const tangent = (pts, i, out) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(rows - 1, i + 1)];
    out.subVectors(b, a); if (out.lengthSq() < 1e-14) out.set(0, -1, 0); return out.normalize();
  };
  /** Strand c through rows points (root first), radius per point (a number array or a function of u). */
  function set(c, pts, rad) {
    tangent(pts, 0, T);
    N.set(0, 0, 1); if (Math.abs(T.z) > 0.9) N.set(1, 0, 0);
    N.addScaledVector(T, -N.dot(T)).normalize();
    for (let i = 0; i < rows; i++) {
      if (i) { Tp.copy(T); tangent(pts, i, T); q.setFromUnitVectors(Tp, T); N.applyQuaternion(q).addScaledVector(T, -N.dot(T)).normalize(); }
      Bn.crossVectors(T, N);
      const r = typeof rad === 'function' ? rad(i / (rows - 1)) : rad[i], k = ((c * 3) * W + i) * 4, w = W * 4;
      A[k] = pts[i].x; A[k + 1] = pts[i].y; A[k + 2] = pts[i].z; A[k + 3] = r;
      A[k + w] = N.x; A[k + w + 1] = N.y; A[k + w + 2] = N.z;
      A[k + 2 * w] = Bn.x; A[k + 2 * w + 1] = Bn.y; A[k + 2 * w + 2] = Bn.z;
      P[c * rows + i].copy(pts[i]); R[c * rows + i] = r;
    }
  }
  /** After the frame's last set: upload, and keep this frame as the next one's "previous". The first frame
   *  is its own previous, so nothing streaks in from the origin. */
  function done() {
    if (!fresh) { B.set(A); fresh = true; }
    cur.needsUpdate = true; prev.needsUpdate = true;
  }
  /** Call before the frame's first set: this frame's texture becomes last frame's. */
  function begin() { B.set(A); }
  // the checkers' copy of the vertex shader (ENTITY-SYSTEM.md, "Shader-posed meshes"): vertex i as last set
  mesh.userData.vertexAt = (i, v) => {
    const a = sp[i * 3 + 2], k = ((sp[i * 3] * 3) * W + sp[i * 3 + 1]) * 4, w = W * 4, ca = Math.cos(a), sa = Math.sin(a), r = A[k + 3];
    return v.set(A[k] + (A[k + w] * ca + A[k + 2 * w] * sa) * r, A[k + 1] + (A[k + w + 1] * ca + A[k + 2 * w + 1] * sa) * r, A[k + 2] + (A[k + w + 2] * ca + A[k + 2 * w + 2] * sa) * r);
  };
  const out = { p: new THREE.Vector3(), r: 0 };
  return { mesh, set, begin, done, at: (c, i) => { out.p.copy(P[c * rows + i]); out.r = R[c * rows + i]; return out; } };
}
