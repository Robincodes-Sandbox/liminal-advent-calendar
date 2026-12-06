/* A surface written on the CPU: a grid of cols x rows quads whose every vertex the caller places each frame
 * (water, a pouring sheet, a membrane), with normals from central differences across the grid. For a body
 * that bends, use rig.js (bones, skinned on the GPU); this is for a surface whose shape is a field, where
 * every point moves on its own. docs/ENTITY-SYSTEM.md, "Surfaces".
 *
 *   const sea = makeSurface(kit, material, { cols: 48, rows: 80 });
 *   sea.write((i, j, u, v, out) => out.set(x, y, z));   // u across 0..1 (j), v along 0..1 (i)
 *   sea.done();                                          // normals, and the GPU upload
 *   sea.at(i, j, out)                                    // a written point, for probes and riders
 *
 * The grid is built once, at build time, so the first frame costs a write and nothing else. A row of the
 * index is cached, so `write` runs a plain loop over Float32Arrays.
 *
 * gerstner(waves) gives a Gerstner (trochoidal) wave sum, the standard sharp-crested ocean surface
 * (Tessendorf, "Simulating Ocean Water", SIGGRAPH course notes 2001, section 3; Finch, "Effective Water
 * Simulation from Physical Models", GPU Gems 1, ch. 1, 2004, eq. 9): each wave moves points in a circle,
 * forwards on the crest and back in the trough, so crests pinch sharp and troughs flatten. A wave is
 * { dir: [dx, dz], len, amp, speed, steep, phase }: wavelength, height, phase speed (units a second),
 * steepness 0..1 (Finch's Q; 1 is a cusp, never more, or the surface loops over itself). */

export function makeSurface(kit, material, { cols = 32, rows = 32, uvScale = [1, 1] } = {}) {
  const { THREE } = kit;
  const C = cols + 1, R = rows + 1, n = C * R;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uvs = new Float32Array(n * 2);
  const idx = new (n > 65535 ? Uint32Array : Uint16Array)(cols * rows * 6);
  let q = 0;
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    const k = i * C + j;
    uvs[k * 2] = (j / cols) * uvScale[0]; uvs[k * 2 + 1] = (i / rows) * uvScale[1];
    nor[k * 3 + 1] = 1;
    if (i < rows && j < cols) { const a = k, b = k + C; idx[q++] = a; idx[q++] = b; idx[q++] = a + 1; idx[q++] = b; idx[q++] = b + 1; idx[q++] = a + 1; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const mesh = kit.mesh(g, material);
  mesh.frustumCulled = false;
  const out = new THREE.Vector3();

  function write(fn) {
    for (let i = 0; i < R; i++) {
      const v = i / rows;
      for (let j = 0; j < C; j++) {
        fn(i, j, j / cols, v, out);
        const k = (i * C + j) * 3;
        pos[k] = out.x; pos[k + 1] = out.y; pos[k + 2] = out.z;
      }
    }
  }
  /** Normals by central differences (one-sided at the edges), then flag the upload. `flip` turns them over. */
  function done(flip = false) {
    const s = flip ? -1 : 1;
    for (let i = 0; i < R; i++) {
      const i0 = i ? i - 1 : 0, i1 = i < rows ? i + 1 : rows;
      for (let j = 0; j < C; j++) {
        const j0 = j ? j - 1 : 0, j1 = j < cols ? j + 1 : cols;
        const a0 = (i0 * C + j) * 3, a1 = (i1 * C + j) * 3, b0 = (i * C + j0) * 3, b1 = (i * C + j1) * 3;
        const ax = pos[a1] - pos[a0], ay = pos[a1 + 1] - pos[a0 + 1], az = pos[a1 + 2] - pos[a0 + 2];
        const bx = pos[b1] - pos[b0], by = pos[b1 + 1] - pos[b0 + 1], bz = pos[b1 + 2] - pos[b0 + 2];
        let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
        const l = Math.hypot(x, y, z);
        const k = (i * C + j) * 3;
        if (l < 1e-12) { nor[k] = 0; nor[k + 1] = s; nor[k + 2] = 0; continue; }
        nor[k] = (s * x) / l; nor[k + 1] = (s * y) / l; nor[k + 2] = (s * z) / l;
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  }
  const at = (i, j, o) => { const k = (i * C + j) * 3; return o.set(pos[k], pos[k + 1], pos[k + 2]); };
  const normalAt = (i, j, o) => { const k = (i * C + j) * 3; return o.set(nor[k], nor[k + 1], nor[k + 2]); };
  return { mesh, write, done, at, normalAt, cols, rows, pos, nor };
}

/** A Gerstner wave sum. Returns sample(x, z, t, out, gain = 1): out is the displacement {x, y, z} of the
 *  point that rests at (x, 0, z), each wave's height and steepness scaled by gain (0 is a flat sea). */
export function gerstner(waves) {
  const W = waves.map((w) => {
    const l = Math.hypot(w.dir[0], w.dir[1]) || 1, k = (2 * Math.PI) / w.len;
    // Q per wave as Finch's eq. 9 writes it, Q_i = steep / (k_i A_i N), so the sum never loops
    return { dx: w.dir[0] / l, dz: w.dir[1] / l, k, a: w.amp, c: w.speed * k, ph: w.phase || 0, q: (w.steep ?? 0.6) / (k * w.amp * waves.length) };
  });
  return function sample(x, z, t, out, gain = 1) {
    let ox = 0, oy = 0, oz = 0;
    for (const w of W) {
      const th = w.k * (w.dx * x + w.dz * z) - w.c * t + w.ph, c = Math.cos(th), s = Math.sin(th);
      const qa = w.q * w.a * gain;
      ox += qa * w.dx * c; oz += qa * w.dz * c; oy += w.a * gain * s;
    }
    out.x = ox; out.y = oy; out.z = oz;
    return out;
  };
}
