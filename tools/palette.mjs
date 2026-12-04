// Palette fidelity: sample the rendered colour of every closed door face and compare it with its hex.
// node tools/palette.mjs ["?query"] [waitMs] [js-to-eval]
// Samples four 7x7 patches per face (clear of the number), takes the median, prints sRGB, the hex,
// CIE76 delta E and the lightness ratio, then a mean per palette colour.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
const [, , query = '?all&reset&still', wait = '5000', js = ''] = process.argv;
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`https://liminal-advent-calendar.projects.localhost/${query}`, { waitUntil: 'load' });
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
if (js) await page.evaluate(js);
await page.waitForTimeout(+wait);
const pts = await page.evaluate(() => {
  const { doors, camera, scene } = window.__advent;
  const THREE = Object.getPrototypeOf(camera.position).constructor; // Vector3
  scene.updateMatrixWorld(true);
  const out = [];
  for (const [day, d] of doors) {
    const w = d.hole.w, h = d.hole.h, list = [];
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const v = new THREE(sx * (w / 2 - 0.16), sy * (h / 2 - 0.16), 0.002);
      d.face.localToWorld(v); v.project(camera);
      list.push([(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]);
    }
    out.push({ day, hex: d.hex, pts: list });
  }
  return out;
});
const png = (await page.screenshot()).toString('base64');
const res = await page.evaluate(async ({ png, pts }) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const med = (a) => { a = [...a].sort((x, y) => x - y); return a[a.length >> 1]; };
  return pts.map((p) => {
    const per = p.pts.map(([x, y]) => {
      const d = g.getImageData(Math.round(x) - 3, Math.round(y) - 3, 7, 7).data, r = [], gg = [], b = [];
      for (let i = 0; i < d.length; i += 4) { r.push(d[i]); gg.push(d[i + 1]); b.push(d[i + 2]); }
      return [med(r), med(gg), med(b)];
    });
    return { day: p.day, hex: p.hex, rgb: [0, 1, 2].map((k) => med(per.map((q) => q[k]))) };
  });
}, { png, pts });
const lab = (r, g, b) => {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
};
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const groups = {};
const rows = res.sort((a, b) => a.day - b.day).map(({ day, hex, rgb }) => {
  const A = lab(...rgb), B = lab(...hexRgb(hex));
  const dE = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
  (groups[hex] ||= []).push({ dE, L: A[0] / B[0], rgb });
  return `day ${String(day).padStart(2)} ${hex} got #${rgb.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}  dE ${dE.toFixed(1).padStart(5)}  L ${(A[0] / B[0]).toFixed(2)}`;
});
if (process.env.ALL) console.log(rows.join('\n'));
for (const [hex, g] of Object.entries(groups)) {
  const m = [0, 1, 2].map((k) => Math.round(g.reduce((s, q) => s + q.rgb[k], 0) / g.length));
  console.log(`${hex} mean #${m.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}  dE ${(g.reduce((s, q) => s + q.dE, 0) / g.length).toFixed(1).padStart(5)}  L ${(g.reduce((s, q) => s + q.L, 0) / g.length).toFixed(2)}  (${g.length} doors)`);
}
const all = Object.values(groups).flat();
console.log(`mean dE ${(all.reduce((s, q) => s + q.dE, 0) / all.length).toFixed(1)}`);
console.log(JSON.stringify(await page.evaluate(() => window.__advent.frames())));
await browser.close();
