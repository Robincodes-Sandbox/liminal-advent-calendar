// Prop contact check. node tools/interiors/contact.mjs DAY
// Opens the door and plays the performance, wrapping kit.interior.touch to record every call, how close
// the horror came to each prop (in reaches, after the part's radius) and how many touches each prop
// answered (kit.interior.hits). Then presses each prop directly and reports how far its objects moved.
import { chromium } from '/Users/robin/Projects/node_modules/playwright/index.mjs';
const day = +process.argv[2];
const b = await chromium.launch({ headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(`https://liminal-advent-calendar.projects.localhost/?reset&all&still`);
await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 }); await p.waitForTimeout(1500);
await p.evaluate((d) => { window.__hits = { calls: 0, near: {}, minDist: {} }; __advent.open(d);
  const iv = setInterval(() => { const r = __advent.scene.getObjectByName('interior-' + d); if (!r) return; clearInterval(iv);
    const api = r.userData.interior, orig = api.touch.bind(api);
    api.touch = (q, pr, rr = 0) => { __hits.calls++; for (const x of api.props) { const dd = Math.hypot(q.x - x.p.x, q.y - x.p.y, q.z - x.p.z) - rr; if (dd / x.r < (__hits.minDist[x.name]?.[0] ?? 99)) __hits.minDist[x.name] = [+(dd / x.r).toFixed(2), +q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2), +rr.toFixed(2)]; if (dd < x.r) __hits.near[x.name] = (__hits.near[x.name] || 0) + 1; } return orig(q, pr, rr); }; __hits.propsAt = api.props.map(x => [x.name, +x.p.x.toFixed(2), +x.p.y.toFixed(2), +x.p.z.toFixed(2), +x.r.toFixed(2)]); }, 5); }, day);
await p.waitForTimeout(14000);
console.log('performance:', JSON.stringify(await p.evaluate((d) => ({ ...__hits, answered: { ...__advent.scene.getObjectByName('interior-' + d).userData.interior.hits } }), day)));
// press each prop directly and watch rotations of its object tree
const out = await p.evaluate(async (d) => { const r = __advent.scene.getObjectByName('interior-' + d), api = r.userData.interior, res = {};
  const sample = () => { const v = []; r.traverse(o => { if (o.isObject3D) v.push(o.rotation.x + o.rotation.y + o.rotation.z + o.position.y); }); return v; };
  for (const pr of api.props) { const before = sample(); api.touch(pr.p.clone ? pr.p.clone().setY(pr.name === 'water' ? api.waterLevel : pr.p.y) : pr.p, 1); let maxd = 0;
    for (let i = 0; i < 30; i++) { await new Promise(q => requestAnimationFrame(q)); const now = sample(); maxd = Math.max(maxd, ...now.map((x, k) => Math.abs(x - before[k]))); }
    res[pr.name] = +maxd.toFixed(4); }
  return { props: api.props.map(x => [x.name, +x.r.toFixed(3)]), moved: res }; }, day);
console.log('direct press:', JSON.stringify(out), 'errors', errs.length);
await b.close();
