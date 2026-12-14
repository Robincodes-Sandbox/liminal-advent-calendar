// Door 22 by hand: step it to chosen times, print state, optionally screenshot each; --self and --room check part against part and against the room.
//   node tools/d22-self.mjs [--url base] [--q extraQuery] [--times 0.5,1.2] [--shots dir] [--wake x,y] [--size 1440x900] [--self]
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const base = opt('--url', 'https://liminal-advent-calendar.projects.localhost/');
const times = opt('--times', '').split(',').filter(Boolean).map(Number);
const shots = opt('--shots', '');
const q = opt('--q', '');
const [W, H] = opt('--size', '1440x900').split('x').map(Number);
const self = args.includes('--self');
const room = args.includes('--room');
const wake = opt('--wake', '');
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: Number(opt('--dsf', '1')) });
page.on('pageerror', (e) => console.log('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('console: ' + m.text().slice(0, 300)); });
await page.goto(`${base}?reset&all&still${q ? '&' + q : ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
await page.evaluate(async () => {
  const A = window.__advent, dir = A.director; window.__step = dir.update.bind(dir); dir.update = () => {}; dir.gaze = () => null;
  await dir.open(22);
  window.__r = dir.runtimeFor(22);
});
await page.evaluate(() => {
  // triangle against triangle over the paper: an edge of one through the face of the other, joints left out
  const segTri = (P, a, b, t, out) => {
    const ax = P[t], ay = P[t + 1], az = P[t + 2], e1x = P[t + 3] - ax, e1y = P[t + 4] - ay, e1z = P[t + 5] - az, e2x = P[t + 6] - ax, e2y = P[t + 7] - ay, e2z = P[t + 8] - az;
    const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-14) return false;
    const inv = 1 / det, tx = P[a] - ax, ty = P[a + 1] - ay, tz = P[a + 2] - az;
    const u = (tx * px + ty * py + tz * pz) * inv; if (u < 0.02 || u > 0.98) return false;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0.02 || u + v > 0.98) return false;
    const w = (e2x * qx + e2y * qy + e2z * qz) * inv; if (w < 0.03 || w > 0.97) return false;
    out[0] = P[a] + dx * w; out[1] = P[a + 1] + dy * w; out[2] = P[a + 2] + dz * w; return true;
  };
  // the paper's vertices against the room: walls, floor, ceiling, back, the panel's own thickness and the folded boards
  window.__roomCheck = () => {
    const r = window.__r, ud = r.horror.root.userData; if (!ud.paper) return {};
    const pp = ud.paper(), P = pp.pos, part = pp.part, names = pp.names, cav = r.kit.cavity, f = r.kit.fold;
    const w2 = cav.w / 2, h2 = cav.h / 2, out = {};
    const put = (k, d, x, y, z) => { const q = out[k]; if (!q || d > q.d) out[k] = { d: +d.toFixed(4), n: (q ? q.n : 0) + 1, at: [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)] }; else q.n++; };
    const test = (x, y, z, nm) => {
      if (z < -0.004) {
        const ex = Math.abs(x) - w2 - 0.012, ey = Math.abs(y) - h2 - 0.012, eb = -cav.d - z;
        const e = Math.max(ex, ey, eb);
        if (e > 0.004) { const dep = Math.min(e, -z); const what = dep === -z && e > -z ? 'face' : e === eb ? 'back' : e === ex ? (x < 0 ? 'left wall' : 'right wall') : (y < 0 ? 'floor' : 'ceiling'); put(nm + ' > ' + what, dep, x, y, z); }
      }
      if (f && x > f.x0 + 0.002 && x < f.x1 - 0.002 && z > f.z0 + 0.002 && z < f.z1 - 0.002 && Math.abs(y) < h2) put(nm + ' > boards', Math.min(x - f.x0, f.x1 - x, z - f.z0, f.z1 - z), x, y, z);
    };
    for (let i = 0; i < part.length; i++) for (let k = 0; k < 9; k += 3) {
      const o = i * 9, k2 = (k + 3) % 9, nm = names[part[i]];
      const x = P[o + k], y = P[o + k + 1], z = P[o + k + 2], X = P[o + k2], Y = P[o + k2 + 1], Z = P[o + k2 + 2];
      const len = Math.hypot(X - x, Y - y, Z - z), n = Math.max(1, Math.min(24, Math.ceil(len / 0.04)));
      for (let q = 0; q < n; q++) { const u = q / n; test(x + (X - x) * u, y + (Y - y) * u, z + (Z - z) * u, nm); }
    }
    // the other meshes (cord, eyes): their vertices, posed the way clip.mjs poses them
    const root = r.horror.root, v = root.position.clone(), paperMesh = (() => { let m0 = null; root.traverse((m) => { if (m.isMesh && !m0) m0 = m; }); return m0; })();
    let mi = 0;
    root.traverse((m) => {
      if (!m.isMesh) return; const k = mi++; if (m === paperMesh || m.isInstancedMesh) return;
      const pa = m.geometry.attributes.position; if (!pa) return;
      const nv = Math.min(pa.count, m.geometry.drawRange.count === Infinity ? pa.count : (m.geometry.index ? pa.count : m.geometry.drawRange.count));
      for (let i = 0; i < nv; i++) {
        v.fromBufferAttribute(pa, i);
        if (m.isSkinnedMesh) m.applyBoneTransform(i, v); else if (m.userData.vertexAt) m.userData.vertexAt(i, v);
        v.applyMatrix4(m.matrixWorld); root.worldToLocal(v);
        test(v.x, v.y, v.z, 'mesh' + k);
      }
    });
    return out;
  };
  let C = null, R = null; const hit = [0, 0, 0];
  window.__selfCheck = () => {
    const ud = window.__r.horror.root.userData; if (!ud.paper) return { hits: [] };
    const pp = ud.paper(), P = pp.pos, part = pp.part, seg = pp.seg, nt = part.length, names = pp.names;
    if (!C) { C = new Float64Array(nt * 3); R = new Float64Array(nt); }
    for (let i = 0; i < nt; i++) {
      const o = i * 9, cx = (P[o] + P[o + 3] + P[o + 6]) / 3, cy = (P[o + 1] + P[o + 4] + P[o + 7]) / 3, cz = (P[o + 2] + P[o + 5] + P[o + 8]) / 3;
      C[i * 3] = cx; C[i * 3 + 1] = cy; C[i * 3 + 2] = cz;
      let r = 0; for (let k = 0; k < 9; k += 3) r = Math.max(r, Math.hypot(P[o + k] - cx, P[o + k + 1] - cy, P[o + k + 2] - cz)); R[i] = r;
    }
    const joints = {}; for (const [a, b, sph] of pp.joints) { joints[a + '|' + b] = sph; joints[b + '|' + a] = sph; }
    const count = {}, sep = {};
    for (let i = 0; i < nt; i++) for (let j = i + 1; j < nt; j++) {
      const pi = part[i], pj = part[j];
      if (pi === pj) { if (!((names[pi] === 'neck' || names[pi] === 'tail') && Math.abs(seg[i] - seg[j]) >= 4)) continue; }
      const dx = C[i * 3] - C[j * 3], dy = C[i * 3 + 1] - C[j * 3 + 1], dz = C[i * 3 + 2] - C[j * 3 + 2], rr = R[i] + R[j];
      if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
      const a = i * 9, b = j * 9;
      const h = segTri(P, a, a + 3, b, hit) || segTri(P, a + 3, a + 6, b, hit) || segTri(P, a + 6, a, b, hit) || segTri(P, b, b + 3, a, hit) || segTri(P, b + 3, b + 6, a, hit) || segTri(P, b + 6, b, a, hit);
      if (!h) continue;
      const key = names[pi] + '|' + names[pj];
      if (key in joints) { const sp = joints[key]; if (!sp) continue; if (Math.hypot(hit[0] - sp[0], hit[1] - sp[1], hit[2] - sp[2]) < sp[3]) continue; }
      count[key] = (count[key] || 0) + 1;
      if (pi === pj) { const dsg = Math.abs(seg[i] - seg[j]); const q = sep[key] || (sep[key] = [1e9, 0]); q[0] = Math.min(q[0], dsg); q[1] = Math.max(q[1], dsg); }
    }
    return { hits: Object.entries(count).map(([k, n]) => ({ a: k.split('|')[0], b: k.split('|')[1], n, ...(sep[k] ? { sep: sep[k] } : {}) })) };
  };
});
const info = await page.evaluate(() => {
  const r = window.__r, k = r.kit, f = k.fold, ring = k.interior && k.interior.prop && k.interior.prop('ring');
  const V = r.horror.root.position.constructor;
  let cam = null; try { const c = k.camera && k.camera(); cam = c && c.position ? c.position.toArray() : c; } catch (e) { cam = String(e); }
  return { cavity: k.cavity, fold: f && { x0: f.x0, x1: f.x1, z0: f.z0, z1: f.z1 }, ring: ring && ring.p.toArray(), ringR: ring && ring.r,
    rootWorld: r.horror.root.getWorldPosition(new V()).toArray(), cam, scale: r.horror.root.getWorldScale(new V()).toArray() };
});
console.log('info', JSON.stringify(info));
const snap = (tag) => page.evaluate(({ tag, self }) => {
  const r = window.__r, ud = r.horror.root.userData, f = r.kit.fold;
  const o = { tag, t: +r.t.toFixed(3), phase: r.phase, fold: f && [f.x0, f.x1, f.z0, f.z1].map((v) => +v.toFixed(3)) };
  const pr = ud.probe && ud.probe(); if (pr) o.probe = Object.fromEntries(Object.entries(pr).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]));
  if (self) o.self = window.__selfCheck();
  if (window.__roomCheck) { o.room = window.__roomCheck(); const pp = ud.paper(), mz = {}; for (let i = 0; i < pp.part.length; i++) for (let k = 0; k < 9; k += 3) { const nm = pp.names[pp.part[i]], z = pp.pos[i * 9 + k + 2]; const q = mz[nm] || (mz[nm] = [1e9, -1e9, 0]); if (z < q[0]) q[0] = +z.toFixed(2); if (z > q[1]) q[1] = +z.toFixed(2); q[2]++; } o.zr = mz; o.meshes = []; r.horror.root.traverse((m) => { if (m.isMesh) o.meshes.push((m.name || '?') + ':' + m.geometry.type + ':' + (m.geometry.attributes.position ? m.geometry.attributes.position.count : 0)); }); }
  return o;
}, { tag, self });
const settleFrames = async () => { await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(res))))); };
let ti = 0, n = 0;
const worst = {};
const roomWorst = {};
while (n < 4000) {
  const st = await page.evaluate(({ self, room }) => { const r = window.__r; if (r.frozen) return { done: true }; window.__step(1 / 60); const ud = r.horror.root.userData; return { t: r.t, phase: r.phase, self: self && window.__selfCheck ? window.__selfCheck() : null, room: room ? window.__roomCheck() : null }; }, { self, room });
  if (st.room) for (const [key, h] of Object.entries(st.room)) { const w = roomWorst[key] || (roomWorst[key] = { steps: 0, deep: 0, at: [] }); w.steps++; const tt = st.t; if (h.d > w.deep) { w.deep = h.d; w.t = +tt.toFixed(2); w.p = h.at; w.n = h.n; } const sec = Math.floor(tt * 5) / 5; if (!w.at.includes(sec)) w.at.push(sec); }
  if (st.done) break; n++;
  if (st.self) for (const h of st.self.hits || []) { const key = h.a + ' x ' + h.b; if (!worst[key]) worst[key] = { steps: 0, most: 0, first: +st.t.toFixed(2), phase: st.phase }; worst[key].steps++; worst[key].most = Math.max(worst[key].most, h.n); if (h.sep) { const q = worst[key].sep || (worst[key].sep = [1e9, 0]); q[0] = Math.min(q[0], h.sep[0]); q[1] = Math.max(q[1], h.sep[1]); } worst[key].last = +st.t.toFixed(2); (worst[key].at = worst[key].at || []); const sec = Math.floor(st.t * 5) / 5; if (!worst[key].at.includes(sec)) worst[key].at.push(sec); }
  if (ti < times.length && st.t >= times[ti]) {
    console.log(JSON.stringify(await snap('t' + times[ti])));
    if (shots) { await settleFrames(); await page.screenshot({ path: `${shots}/t${String(times[ti]).replace('.', '_')}.png` }); }
    ti++;
  }
}
console.log(JSON.stringify(await snap('static')));
if (shots) { await settleFrames(); await page.screenshot({ path: `${shots}/static.png` }); }
if (wake) {
  const [x, y] = wake.split(',').map(Number);
  await page.evaluate(({ x, y }) => { const r = window.__r; const h = r.horror; for (let i = 0; i < 90; i++) h.look({ t: i / 60, dt: 1 / 60, wake: Math.min(1, i / 30), pointer: { x, y }, pointerNow: { x, y } }); }, { x, y });
  console.log(JSON.stringify(await snap('wake')));
  if (shots) { await settleFrames(); await page.screenshot({ path: `${shots}/wake.png` }); }
}
if (self) console.log('self', JSON.stringify(worst));
if (room) console.log('room', JSON.stringify(roomWorst));
console.log('steps', n);
await browser.close();
