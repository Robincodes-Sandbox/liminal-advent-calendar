// Clip checker: does door N's horror pass through anything solid at any frame of its life?
//   node tools/clip.mjs N [--wake] [--dt 0.0167] [--verbose]
// Opens door N in a headless browser and steps the director by hand, one frame at a time, from the
// first frame of the fold to the static form. After every step it takes every vertex of the horror
// (tubes, instanced parts per instance, marching cubes) and tests:
//   - every triangle edge against each door board's oriented box (the board's body, shrunk by TOL_B),
//   - every vertex and edge midpoint against the cavity walls, the back and the panel's front face,
//     inside the calendar's outer box (kit.calendar; beyond its edges, top and back is open air), in horror units (docs/HORROR-CONTRACT.md, "Space and scale"); a hole the horror has broken through
//     the back (root.userData.through) and an open neighbour's opening (kit.neighbours) count as open space.
// --wake then wakes the static form with the pointer sweeping across the opening (doors.js wakeAt),
// checks every frame of that, and checks the static pose is restored exactly once it falls asleep.
// Prints each frame and part that penetrates, and a summary. Exit code 1 on any hit.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';

const args = process.argv.slice(2);
const day = +args[0];
if (!(day >= 1 && day <= 24)) { console.error('usage: node tools/clip.mjs N [--wake] [--dt s] [--verbose]'); process.exit(2); }
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const wake = args.includes('--wake'), verbose = args.includes('--verbose'), surface = !args.includes('--no-surface');
const dt = +opt('--dt', 1 / 60);
const base = opt('--url', 'https://liminal-advent-calendar.projects.localhost/');

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && /day \d+/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.goto(`${base}?reset&all&still${process.env.MOTION_QUERY ? '&' + process.env.MOTION_QUERY : ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });

// page.evaluate has no Playwright timeout. Close Chrome as well if a check stalls.
const watchdog = setTimeout(() => {
  console.error('Clip evaluation exceeded five minutes for day ' + day);
  browser.close().finally(() => process.exit(2));
}, 300000);
const out = await page.evaluate(async ({ day, dt, wake, surface }) => {
  const A = window.__advent, dir = A.director, d = A.doors.get(day);
  const V3 = A.camera.position.constructor, M4 = A.camera.matrixWorld.constructor;
  // take the clock away from the frame loop: the checker steps the director itself
  const step = dir.update;
  dir.update = () => {}; dir.gaze = () => null;
  const calendar = d.anchor.parent;
  await dir.open(day);
  const r = dir.runtimeFor(day), cav = r.kit.cavity;

  const TOL_B = 0.002;        // world units the boards' boxes are shrunk by (their edges are rounded)
  const TOL_W = 0.004;        // horror units of give at the walls and face
  // this door's boards, and every other door's: a closed neighbour stands proud of the face, and an arm
  // lying over the face has to ride over it, not through it
  const boardBox = (b, who) => {
    const body = b.children[0];
    body.geometry.computeBoundingBox();
    const bb = body.geometry.boundingBox;
    return { body, who, bounds: bb.clone(), inv: new M4(), lo: [bb.min.x + TOL_B, bb.min.y + TOL_B, bb.min.z + TOL_B], hi: [bb.max.x - TOL_B, bb.max.y - TOL_B, bb.max.z - TOL_B] };
  };
  const boards = d.door.boards.map((b, i) => boardBox(b, `board ${i}`));
  for (const [n, o] of A.doors) if (n !== day && o.door?.boards) o.door.boards.forEach((b, i) => boards.push(boardBox(b, `door ${n} board ${i}`)));

  // Everything solid on the calendar's face round the door (frame, dividers, rivets, hinges), for points
  // lying over the face: a ray from in front, along the door's axis, must reach the point before any of it.
  const THREE = await import('three');
  const solids = [];
  if (surface) {
    const skip = new Set();
    r.horror.root.traverse((o) => skip.add(o));
    d.door.boards.forEach((b) => b.traverse((o) => skip.add(o)));
    calendar.traverse((o) => {
      if (!o.isMesh || skip.has(o) || !o.visible || o.isInstancedMesh && !o.count) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || m.transparent || m.depthWrite === false || m.colorWrite === false) return;
      solids.push(o);
    });
    // only what is near the door: its own box in world, grown by a door's width all round
    const near = new THREE.Box3(), bb = new THREE.Box3(), c = new V3();
    d.anchor.updateMatrixWorld(true);
    for (const [x, y, z] of [[-1.6, -1.6, -0.2], [1.6, 1.6, 0.5], [-1.6, 1.6, 0.5], [1.6, -1.6, -0.2]]) near.expandByPoint(c.set(x * cav.w, y * cav.h, z).applyMatrix4(d.anchor.matrixWorld));
    for (let i = solids.length - 1; i >= 0; i--) { bb.setFromObject(solids[i]); if (!bb.intersectsBox(near)) solids.splice(i, 1); }
  }
  // The surface rays are parallel to the door axis. Bound each solid in that space,
  // recomputing every sampled frame to account for movement of the other doors.
  const extent = solids.map(() => new THREE.Box3()), candidates = [], toDoor = new M4();
  function prepareRays() {
    for (let i = 0; i < solids.length; i++) {
      const o = solids[i];
      toDoor.multiplyMatrices(toH, o.matrixWorld);
      if (o.isInstancedMesh || o.isSkinnedMesh) {
        o.computeBoundingBox();
        extent[i].copy(o.boundingBox);
      } else {
        o.geometry.computeBoundingBox();
        extent[i].copy(o.geometry.boundingBox);
      }
      extent[i].applyMatrix4(toDoor).expandByScalar(1e-5);
    }
  }
  let surfaceFrame = 0;
  const ray = surface ? new THREE.Raycaster() : null, RAY_L = 1.5;
  const oW = new V3(), dW = new V3(), vW = new V3();
  /** depth (horror units) a point over the face sits under the calendar's surface, or 0 */
  function under(x, y, z) {
    candidates.length = 0;
    for (let i = 0; i < solids.length; i++) {
      const { min, max } = extent[i];
      if (z > max.z || x < min.x || x > max.x || y < min.y || y > max.y) continue;
      candidates.push(solids[i]);
    }
    if (!candidates.length) return null;
    oW.set(x, y, z + RAY_L).applyMatrix4(d.anchor.matrixWorld);
    vW.set(x, y, z).applyMatrix4(d.anchor.matrixWorld);
    const L = oW.distanceTo(vW);
    dW.copy(vW).sub(oW).normalize();
    ray.set(oW, dW); ray.far = L;
    const h = ray.intersectObjects(candidates, false)[0];
    if (!h) return null;
    const depth = (L - h.distance) * (RAY_L / L);
    return depth > TOL_W ? { what: `surface ${h.object.name || h.object.geometry?.type || 'mesh'}`, depth } : null;
  }

  // name the horror's parts once, in traversal order
  const parts = [];
  r.horror.root.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position) parts.push(o); });
  const label = (o, i) => `${o.isInstancedMesh ? 'instanced ' : ''}${o.geometry.type}#${parts.indexOf(o)}${i >= 0 ? `[${i}]` : ''}`;

  const toH = new M4(), mw = new M4(), mi = new M4(), v = new V3();
  // slab test: does segment a-b pass through box lo..hi? returns entry parameter or -1
  function segBox(ax, ay, az, bx, by, bz, lo, hi) {
    let t0 = 0, t1 = 1;
    const a = [ax, ay, az], dd = [bx - ax, by - ay, bz - az];
    for (let k = 0; k < 3; k++) {
      if (Math.abs(dd[k]) < 1e-12) { if (a[k] < lo[k] || a[k] > hi[k]) return -1; continue; }
      let u0 = (lo[k] - a[k]) / dd[k], u1 = (hi[k] - a[k]) / dd[k];
      if (u0 > u1) { const s = u0; u0 = u1; u1 = s; }
      if (u0 > t0) t0 = u0; if (u1 < t1) t1 = u1;
      if (t0 > t1) return -1;
    }
    return t0;
  }
  // The solid round the opening, as box.js builds it: the hole and the tray are CLEAR wider than the
  // door on each side, and the panel's front edge round the hole is a quarter-round bevel of BEVEL.
  const CLEAR = 0.012 / d.scale, BEVEL = 0.035 / d.scale;
  /** How far the hole's edge stands back from the door's edge at depth -z below the front face. */
  const lipAt = (z) => { if (z <= -BEVEL) return CLEAR; const c = 1 + z / BEVEL; return CLEAR + BEVEL * (1 - Math.sqrt(Math.max(0, 1 - c * c))); };
  // how far a horror-space point is inside a solid (null if not): walls, back, front face
  // what this frame leaves open beyond the cavity: holes the horror has broken through the back wall
  // (root.userData.through(), [{x, y, r}] in horror units) and the openings of neighbouring doors that
  // stand open (kit.neighbours(), contract "Neighbours"); a point inside either is in open space
  let holesNow = [], openNow = [];
  // the calendar's outer box (kit.calendar): past its edges, top or back there is nothing solid
  const cal = r.kit.calendar?.() || null;
  function wallDepth(x, y, z) {
    const w2 = cav.w / 2, h2 = cav.h / 2;
    if (cal && (x < cal.x0 || x > cal.x1 || y < cal.y0 || y > cal.y1 || z < cal.z0)) return null;
    for (const n of openNow) {
      if (Math.abs(x - n.x) <= n.w / 2 + TOL_W && Math.abs(y - n.y) <= n.h / 2 + TOL_W && z < TOL_W) {
        if (z < -n.d - TOL_W) return { what: `back of door ${n.day}`, depth: -n.d - z };
        return null;
      }
    }
    if (z < -cav.d - TOL_W && holesNow.some((h) => Math.hypot(x - h.x, y - h.y) < h.r)) return null;
    if (z < -cav.d - TOL_W) return { what: 'back', depth: -cav.d - z };
    if (z < -TOL_W) {
      const e = lipAt(z) + TOL_W, ox = Math.abs(x) - w2 - e, oy = Math.abs(y) - h2 - e;
      if (ox > 0 || oy > 0) {
        const what = z > -BEVEL - 0.02 ? 'face/lip' : ox > oy ? (x < 0 ? 'left wall' : 'right wall') : (y < 0 ? 'floor' : 'ceiling');
        return { what, depth: Math.min(Math.max(ox, oy), -z) };
      }
    }
    return null;
  }

  let world = new Float32Array(0), hz = new Float32Array(0), loc = [];
  const bounds = new THREE.Box3(), nearby = [];
  function checkMesh(o, inst, hits) {
    const g = o.geometry, pos = g.attributes.position;
    const idx = g.index;
    let nTri = idx ? idx.count / 3 : pos.count / 3;
    if (!idx && g.drawRange.count !== Infinity) nTri = Math.min(nTri, g.drawRange.count / 3);
    const nv = idx ? pos.count : nTri * 3;
    if (nv === 0) return;
    mw.copy(o.matrixWorld);
    if (inst >= 0) { o.getMatrixAt(inst, mi); if (Math.abs(mi.determinant()) < 1e-12) return; mw.multiply(mi); }
    if (world.length < nv * 3) { world = new Float32Array(nv * 3); hz = new Float32Array(nv * 3); loc = []; }
    bounds.makeEmpty();
    for (let i = 0; i < nv; i++) {
      v.fromBufferAttribute(pos, i);
      if (o.isSkinnedMesh) o.applyBoneTransform(i, v);   // skinned on the GPU: pose it here the same way
      else if (o.userData.vertexAt) o.userData.vertexAt(i, v);   // posed in its vertex shader: asks the mesh (ENTITY-SYSTEM.md, "Shader-posed meshes")
      v.applyMatrix4(mw);
      world[i * 3] = v.x; world[i * 3 + 1] = v.y; world[i * 3 + 2] = v.z;
      bounds.expandByPoint(v);
      v.applyMatrix4(toH); hz[i * 3] = v.x; hz[i * 3 + 1] = v.y; hz[i * 3 + 2] = v.z;
    }
    // Use the posed vertices, including shader and skin deformation. A disjoint world box
    // rules out every edge. Keep scratch buffers only for boards near this instance.
    nearby.length = 0;
    for (const board of boards) {
      if (!bounds.intersectsBox(board.bounds)) continue;
      const slot = nearby.length;
      nearby.push(board);
      const L = loc[slot] ??= new Float32Array(world.length);
      for (let j = 0; j < nv * 3; j += 3) v.fromArray(world, j).applyMatrix4(board.inv).toArray(L, j);
    }
    const name = label(o, inst);
    const note = (what, depth) => {
      const h = hits.get(name + what);
      if (!h) hits.set(name + what, { part: name, what, depth, n: 1 }); else { h.n++; if (depth > h.depth) h.depth = depth; }
    };
    for (let i = 0; i < nv; i++) { const w = wallDepth(hz[i * 3], hz[i * 3 + 1], hz[i * 3 + 2]); if (w) note(w.what, w.depth); }
    // over the face, outside the opening and any open neighbour's: under the frame, a divider, a rivet?
    if (surface && surfaceFrame % 3 === 0) for (let i = 0; i < nv; i += 2) {
      const x = hz[i * 3], y = hz[i * 3 + 1], z = hz[i * 3 + 2];
      if (z < -TOL_W || z > 0.35) continue;
      if (Math.abs(x) < cav.w / 2 && Math.abs(y) < cav.h / 2) continue;
      if (openNow.some((n) => Math.abs(x - n.x) <= n.w / 2 && Math.abs(y - n.y) <= n.h / 2)) continue;
      const u = under(x, y, z); if (u) note(u.what, u.depth);
    }
    for (let t = 0; t < nTri; t++) {
      for (let e = 0; e < 3; e++) {
        const ia = idx ? idx.getX(t * 3 + e) : t * 3 + e, ib = idx ? idx.getX(t * 3 + (e + 1) % 3) : t * 3 + (e + 1) % 3;
        if (ia > ib) continue;                       // each shared edge once, near enough
        const w = wallDepth((hz[ia * 3] + hz[ib * 3]) / 2, (hz[ia * 3 + 1] + hz[ib * 3 + 1]) / 2, (hz[ia * 3 + 2] + hz[ib * 3 + 2]) / 2);
        if (w) note(w.what, w.depth);
        for (let b = 0; b < nearby.length; b++) {
          const L = loc[b], B = nearby[b];
          if (segBox(L[ia * 3], L[ia * 3 + 1], L[ia * 3 + 2], L[ib * 3], L[ib * 3 + 1], L[ib * 3 + 2], B.lo, B.hi) >= 0) {
            // depth: how far the edge's midpoint is inside the board, through its thickness
            const mz = (L[ia * 3 + 2] + L[ib * 3 + 2]) / 2;
            note(B.who, Math.max(0, Math.min(mz - B.lo[2], B.hi[2] - mz)));
          }
        }
      }
    }
  }

  function check() {
    surfaceFrame++;
    holesNow = r.horror.root.userData.through?.() || [];
    openNow = (r.kit.neighbours?.() || []).filter((n) => n.open);
    calendar.updateMatrixWorld(true);
    toH.copy(d.anchor.matrixWorld).invert();
    for (const b of boards) {
      b.inv.copy(b.body.matrixWorld).invert();
      // Unshrunk, with room for the float32 world coordinates used by the edge tests.
      b.bounds.copy(b.body.geometry.boundingBox).applyMatrix4(b.body.matrixWorld).expandByScalar(1e-5);
    }
    if (surface && surfaceFrame % 3 === 0) prepareRays();
    const hits = new Map();
    for (const o of parts) {
      if (!o.visible) continue;
      if (o.isSkinnedMesh) o.skeleton.update();
      if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) checkMesh(o, i, hits);
      else checkMesh(o, -1, hits);
    }
    return [...hits.values()];
  }
  function snapshot() {
    calendar.updateMatrixWorld(true);
    const all = [];
    for (const o of parts) {
      const g = o.geometry, p = g.attributes.position.array;
      all.push(Float32Array.from(g.drawRange.count === Infinity ? p : p.subarray(0, g.drawRange.count * 3)));
      if (o.isInstancedMesh) all.push(Float32Array.from(o.instanceMatrix.array));
      if (o.isSkinnedMesh) { o.skeleton.update(); all.push(Float32Array.from(o.skeleton.boneMatrices)); }
      all.push(Float32Array.from(o.matrixWorld.elements));
    }
    return all;
  }

  const frames = [];
  let n = 0;
  const record = (tag) => {
    const s = dir.state().find((x) => x.day === day);
    const hits = check();
    frames.push({ n, tag, t: s.t, phase: s.phase, door: s.door, wake: s.wake, hits });
  };
  // the performance: from the first frame of the fold to the static form
  while (!r.frozen && n < 4000) { step(dt); n++; record(r.t < 0 ? 'fold' : r.phase); }
  const result = { frames, cavity: cav, boards: boards.length, solids: solids.length, parts: parts.map((o) => label(o, -1)) };

  if (wake) {
    const before = snapshot();
    const P = new V3();
    // sweep the pointer round the opening: left, top, right, bottom, centre, then away
    const path = [[-0.45, 0.1], [-0.3, 0.42], [0.2, 0.45], [0.45, 0], [0.3, -0.45], [-0.2, -0.4], [0, 0]];
    const T = 6.0;
    for (let k = 0; k * dt < T; k++) {
      const f = (k * dt / T) * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), u = f - i;
      P.set((path[i][0] + (path[i + 1][0] - path[i][0]) * u) * cav.w, (path[i][1] + (path[i + 1][1] - path[i][1]) * u) * cav.h, 0);
      dir.wakeAt(day, P);
      step(dt); n++; record('awake');
    }
    dir.wakeAt(day, null);
    for (let k = 0; k < 200 && (r.wakeK > 0 || k < 2); k++) { step(dt); n++; record('asleep'); }
    const after = snapshot();
    let maxDiff = 0;
    for (let i = 0; i < before.length; i++) for (let j = 0; j < before[i].length; j++) maxDiff = Math.max(maxDiff, Math.abs(before[i][j] - after[i][j]));
    result.restore = { maxDiff, wake: r.wake, grey: r.kit.uniforms.grey.value, frozen: r.frozen };
  }
  return result;
}, { day, dt, wake, surface });
clearTimeout(watchdog);

let total = 0, framesHit = 0;
const worst = new Map();
for (const f of out.frames) {
  if (!f.hits.length) continue;
  framesHit++;
  for (const h of f.hits) {
    total++;
    const k = h.part + ' ' + h.what, w = worst.get(k);
    if (!w || h.depth > w.depth) worst.set(k, { ...h, t: f.t, tag: f.tag, frames: (w?.frames || 0) + 1 }); else w.frames++;
  }
  if (verbose || framesHit <= 40) {
    console.log(`frame ${String(f.n).padStart(4)} ${f.tag.padEnd(7)} t=${f.t.toFixed(3).padStart(7)} door=${f.door.toFixed(3)}${f.tag.startsWith('a') ? ` wake=${f.wake.toFixed(2)}` : ''}  ` +
      f.hits.map((h) => `${h.part} through ${h.what} (${h.n} edges/verts, ${h.depth.toFixed(4)} deep)`).join('; '));
  }
}
if (framesHit > 40 && !verbose) console.log(`... ${framesHit - 40} more frames with hits (--verbose for all)`);
console.log(`\nday ${day}: ${out.frames.length} frames checked, cavity ${JSON.stringify(out.cavity)}, ${out.boards} boards, ${out.solids} solids near, ${out.parts.length} parts`);
if (worst.size) {
  console.log('worst per part:');
  for (const w of worst.values()) console.log(`  ${w.part} through ${w.what}: ${w.frames} frames, deepest ${w.depth.toFixed(4)} at t=${w.t.toFixed(3)} (${w.tag})`);
}
if (out.restore) console.log(`static pose after waking and sleeping: max difference ${out.restore.maxDiff.toExponential(2)}, grey ${out.restore.grey}, frozen ${out.restore.frozen}`);
console.log(`${framesHit} frames with hits, ${total} part hits`);
if (errors.length) console.log('errors:\n' + [...new Set(errors)].slice(0, 10).join('\n'));
await browser.close();
// below 1e-6 is float noise from the wake blend, not a pose that failed to come back
process.exit(framesHit || (out.restore && out.restore.maxDiff > 1e-6) ? 1 : 0);
