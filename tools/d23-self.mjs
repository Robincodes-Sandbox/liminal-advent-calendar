// Door 23 (the seadevil), part against part in the running page: does anything the module poses each frame
// (fin rays, the lure's filaments, the stalk, the lure, the male, the tail, the breast fins) pass through the
// head and body, the jaw and the throat's shells, a tooth, or the tail stalk?
//   node tools/d23-self.mjs [--wake] [--dt 0.0167] [--url BASE] [--query "decide=D231:alt"]
// Steps the director by hand as tools/clip.mjs does, from the fold to the static form (and with --wake through
// a pointer sweep of the static form). Each frame the module hands over its points in the body's own frame
// (root.userData.self) and they are tested against the shape module the mesh is built from
// (day23-seadevil-shape.js): insideBody for the loft, the shells' own surfaces turned by the gape, every tooth
// at its fold, and the tail's line. The jaw, shells and teeth against the body and one another are a matter
// of numbers alone: tools/d23-shape-check.mjs. Not tested: ray against ray.
// Also counts pops: a step of any of those points, in the body's own frame, that stands alone among the
// steps either side of it (over 0.015 of a body length and five times both). Prints one line of JSON. Exit code 1 on any point through or any pop.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const wake = args.includes('--wake'), dt = +opt('--dt', 1 / 60), q = opt('--query', '');
const base = opt('--url', 'https://liminal-advent-calendar.projects.localhost/');

const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && /day \d+/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.goto(`${base}?reset&all&still${q ? '&' + q : ''}`, { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
const watchdog = setTimeout(() => { console.error('d23-self: over five minutes'); browser.close().finally(() => process.exit(2)); }, 300000);

const out = await page.evaluate(async ({ dt, wake }) => {
  const day = 23, A = window.__advent, dir = A.director;
  const SH = await import(new URL('js/horrors/day23-seadevil-shape.js', location.href).href);
  const step = dir.update;
  dir.update = () => {}; dir.gaze = () => null;
  await dir.open(day);
  const r = dir.runtimeFor(day), self = r.horror.root.userData.self;
  if (!self) return { error: 'this build of day 23 has no root.userData.self (not the seadevil?)' };
  const V3 = A.camera.position.constructor;

  // the shells' outer and inner faces, sampled once in their own frames
  const shells = Object.keys(SH.SHELLS).map((name) => {
    const pts = [], p = [0, 0, 0];
    for (const which of ['outer', 'inner']) for (let i = 0; i <= 28; i++) for (let j = 0; j <= 40; j++) { SH.shellAt(name, (j / 40 - 0.5) * Math.PI, i / 28, which, p); pts.push(p[0], p[1], p[2]); }
    return { name, share: SH.SHELLS[name].share, pts };
  });
  const SPACING = 0.012;                      // about the widest gap between two samples of a shell
  const teeth = SH.teeth();
  const turn = (x, y, z, g) => { const c = Math.cos(g), s = Math.sin(g); return [x, y * c - z * s, y * s + z * c]; };
  const segPoint = (p, a, b) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    const u = l2 > 1e-12 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / l2)) : 0;
    const c = [a[0] + ab[0] * u, a[1] + ab[1] * u, a[2] + ab[2] * u];
    return { d: Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), u, c };
  };
  const LADDER = [0.002, 0.004, 0.008, 0.016, 0.032];
  const tally = {}, worst = {}, least = { body: 9, shells: 9, teeth: 9, tail: 9 };
  const hit = (kind, what, frame) => { const k = `${kind} through ${what}`; tally[k] = (tally[k] || 0) + 1; if (!worst[k]) worst[k] = frame; };
  const sizes = [];
  let frames = 0, bad = 0, points = 0;
  // pops: one frame's step of a point, in the body's own frame (so the whole fish darting is not counted),
  // that stands alone: over POP_MIN of a body length and POP_X times the step before it and the step after
  // (a part that runs up to speed and stops dead, or darts for two frames, is a chosen snap and not counted)
  const POP_MIN = 0.015, POP_X = 5;
  const hist = []; let pops = 0; const popList = [];

  function check(tag) {
    const s = dir.state().find((x) => x.day === day), d = self();
    frames++;
    const where = { tag, t: +s.t.toFixed(3), gape: +(d.gape * 180 / Math.PI).toFixed(1) };
    if (frames % 30 === 1) sizes.push({ tag, t: +s.t.toFixed(2), S: +d.S.toFixed(3), SF: +d.SF.toFixed(3), c: d.c.map((v) => +v.toFixed(2)) });
    // the teeth as they stand this frame, in the body's frame: two segments each
    const tseg = teeth.map((t, i) => {
      const f = d.fold[i] || 0, pts = [0, 0.5, 1].map((u) => { const p = SH.toothAt(t, u, f, [0, 0, 0]); return t.lower ? turn(p[0], p[1], p[2], d.gape) : p; });
      return { pts, r: t.r };
    });
    hist.push({ where, pts: d.pts.map((p) => [p[0], p[1], p[2], p[4]]) });
    if (hist.length > 5) hist.shift();
    if (hist.length === 5 && hist.every((h) => h.pts.length === d.pts.length)) {
      for (let i = 0; i < d.pts.length; i++) {
        const st = [];
        for (let j = 0; j < 4; j++) { const a = hist[j].pts[i], b = hist[j + 1].pts[i]; st.push(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
        const e = st[2], rest = Math.max(st[1], st[3]);
        if (e > POP_MIN && e > POP_X * Math.max(rest, 0.001)) { pops++; popList.push({ ...hist[3].where, i, kind: d.pts[i][4], step: +e.toFixed(3), round: +rest.toFixed(4) }); }
      }
    }
    for (const [x, y, z, rad, kind] of d.pts) {
      points++;
      if (!(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))) { bad++; continue; }
      // the loft
      if (SH.insideBody(x, y, z, 0)) hit(kind, 'the body', { ...where, at: [x, y, z].map((v) => +v.toFixed(3)) });
      else { let c = 0; for (const m of LADDER) { if (SH.insideBody(x, y, z, m)) break; c = m; } least.body = Math.min(least.body, c); }
      // the jaw and the throat's shells (only what could reach them)
      if (kind !== 'ray' && kind !== 'tail' && Math.hypot(y, z) < 0.32 + rad) {
        for (const sh of shells) {
          const [, yy, zz] = turn(x, y, z, -d.gape * sh.share);
          let m = 9;
          for (let i = 0; i < sh.pts.length; i += 3) { const e = Math.hypot(sh.pts[i] - x, sh.pts[i + 1] - yy, sh.pts[i + 2] - zz); if (e < m) m = e; }
          least.shells = Math.min(least.shells, m - rad);
          if (m < Math.max(rad * 0.5, SPACING * 0.5)) hit(kind, sh.name, { ...where, at: [x, y, z].map((v) => +v.toFixed(3)), d: +m.toFixed(4) });
        }
      }
      // the teeth
      if (kind === 'lure' || kind === 'filament' || kind === 'stalk') {
        for (const t of tseg) for (let k = 0; k < 2; k++) {
          const e = segPoint([x, y, z], t.pts[k], t.pts[k + 1]).d - rad - t.r * (1 - 0.5 * k);
          least.teeth = Math.min(least.teeth, e);
          if (e < -0.25 * rad) hit(kind, 'a tooth', { ...where, at: [x, y, z].map((v) => +v.toFixed(3)), d: +e.toFixed(4) });
        }
      }
      // the tail stalk: flattened side to side, so an ellipse about its line
      if (kind === 'ray' || kind === 'male' || kind === 'filament') {
        for (let k = 0; k + 1 < d.tail.length; k++) {
          const sp = segPoint([x, y, z], d.tail[k], d.tail[k + 1]), u = (k + sp.u) / (d.tail.length - 1), R = 0.044 + (0.026 - 0.044) * u;
          if (sp.u <= 0 || sp.u >= 1) continue;                    // past an end of this length: the next one's, or rooted on its end
          // the rod's own section: its flat side is the body's x made square to the chord
          const A = d.tail[k], Bq = d.tail[k + 1], ch = [Bq[0] - A[0], Bq[1] - A[1], Bq[2] - A[2]], cl = Math.hypot(...ch) || 1;
          ch[0] /= cl; ch[1] /= cl; ch[2] /= cl;
          let sx = [1 - ch[0] * ch[0], -ch[0] * ch[1], -ch[0] * ch[2]]; const sl = Math.hypot(...sx);
          if (sl < 1e-4) continue;
          sx = sx.map((v) => v / sl);
          const sy = [ch[1] * sx[2] - ch[2] * sx[1], ch[2] * sx[0] - ch[0] * sx[2], ch[0] * sx[1] - ch[1] * sx[0]];
          const off = [x - sp.c[0], y - sp.c[1], z - sp.c[2]];
          const ax = (0.62 - 0.2 * u) * R, e = Math.hypot((off[0] * sx[0] + off[1] * sx[1] + off[2] * sx[2]) / ax, (off[0] * sy[0] + off[1] * sy[1] + off[2] * sy[2]) / R);
          least.tail = Math.min(least.tail, (e - 1) * ax);
          if (e < 1) hit(kind, 'the tail', { ...where, at: [x, y, z].map((v) => +v.toFixed(3)) });
        }
      }
    }
  }

  let n = 0;
  while (!r.frozen && n < 4000) { step(dt); n++; if (r.t >= 0) check(r.phase); }
  const performance = frames;
  if (wake) {
    const P = new V3(), cav = r.kit.cavity;
    const path = [[-0.45, 0.1], [-0.3, 0.42], [0.2, 0.45], [0.45, 0], [0.3, -0.45], [-0.2, -0.4], [0, 0]];
    const T = 6.0;
    for (let k = 0; k * dt < T; k++) {
      const f = (k * dt / T) * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), u = f - i;
      P.set((path[i][0] + (path[i + 1][0] - path[i][0]) * u) * cav.w, (path[i][1] + (path[i + 1][1] - path[i][1]) * u) * cav.h, 0);
      dir.wakeAt(day, P);
      step(dt); check('awake');
    }
    dir.wakeAt(day, null);
    for (let k = 0; k < 200 && (r.wakeK > 0 || k < 2); k++) { step(dt); check('asleep'); }
  }
  const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v * 1000).toFixed(1)]));
  // what it costs: every mesh under the horror's root is one draw; triangles from the index or the positions
  const budget = { meshes: 0, triangles: 0, lights: 0 };
  r.horror.root.traverse((o) => {
    if (o.isLight) budget.lights++;
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry, c = g.index ? g.index.count : g.attributes.position.count, dr = g.drawRange;
    budget.meshes++; budget.triangles += Math.round(Math.min(c, dr.count === Infinity ? c : dr.count) / 3) * (o.isInstancedMesh ? o.count : 1);
  });
  popList.sort((a, b) => b.step - a.step);
  return { budget, pops, worstPops: popList.slice(0, 8), frames, performance, points, bad, through: Object.values(tally).reduce((a, b) => a + b, 0), tally, first: worst, leastPerMille: round(least), sizes };
}, { dt, wake });
clearTimeout(watchdog);
await browser.close();
console.log(JSON.stringify({ ...out, errors }));
process.exit(out.error || out.through || out.bad || out.pops || errors.length ? 1 : 0);
