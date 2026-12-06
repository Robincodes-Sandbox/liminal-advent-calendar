/* The motion lab: one door's horror on its own, frame by frame (docs/MOTION.md, "The motion lab").
 *   /lab/motion.html?day=1
 * A neutral, evenly lit backdrop and a fixed camera at the scene's angle; no post, grain or fog. The
 * horror is posed straight from its clock (update is a pure function of t), so the timeline can be
 * scrubbed to any frame and stepped one at a time. The folded door's box and the cavity come from the
 * real scene (tools/motion/measure.mjs writes days.json).
 * Parts come from the horror's root.userData.parts: [{ name, objects, probe() -> [[x, y, z, radius], ...] }].
 * window.__lab is the handle tools/motion/ drives. */
import * as THREE from 'three/webgpu';
import { makeKit } from '../js/horrors/kit.js';

const FPS = 60;
const SETTLE = 1.6;           // doors.js SETTLE_TIME
const STILL_PX = 0.02;        // under this a part has not moved this frame (pixels at the scene's framing)
const SCENE_H = 800;          // the scene's framing: a 1280 x 800 window

const params = new URLSearchParams(location.search);
const days = await (await fetch('./days.json')).json();
const day = +(params.get('day') || 1);
const D = days[day];
const $ = (id) => document.getElementById(id);
for (const k of Object.keys(days)) $('day').add(new Option(`${k}: ${days[k].name}`, k, false, +k === day));
$('day').onchange = () => { location.search = `?day=${$('day').value}`; };
$('scene').href = `../?reset&all&still&day=${day}`;
$('title').textContent = `Day ${day}: ${D.name}`;

const total = D.presentFor + SETTLE;
const N = Math.round(total * FPS) + 1;          // frame N-1 is the static form

/* ---- The horror, with the scene's door box and stubs for its contact and sound ---- */
const fold = { x0: 0, x1: 0, z0: 0, z1: 0 };
function foldAt(t) {
  const F = D.fold;
  let k = 0;
  while (k + 1 < F.length && F[k + 1][0] <= t + 1e-6) k++;
  [, fold.x0, fold.x1, fold.z0, fold.z1] = F[k];
}
const rec = { on: false, touches: [], interior: 0, cues: [] };
const kit = makeKit({
  day, cavity: D.cavity, fold,
  touch: (p, pressure) => { if (rec.on) rec.touches.push([p.x, p.y, p.z, pressure]); },
  cue: (name, o) => { if (rec.on) rec.cues.push([name, o.strength ?? 0.5, o.bulk ?? 0.3, o.p ? o.p.x : 0, o.p ? o.p.y : 0, o.p ? o.p.z : 0]); },
  camera: () => ({ ...D.camera, aspect: 1280 / 800 }),
  calendar: () => D.calendar || null,   // the calendar's outer box, where measure.mjs recorded it
});
kit.interior = { touch: (p, a) => { if (rec.on && a > 0) rec.interior++; }, prop: () => null };
const mod = (await import(`../js/horrors/day${String(day).padStart(2, '0')}.js`)).default;
const h = mod.build(kit);

function pose(i) {
  const t = Math.min(total, i / FPS);
  const phase = i >= N - 1 ? 'static' : t < D.presentFor ? 'present' : 'settle';
  const settle = phase === 'static' ? 1 : phase === 'settle' ? Math.min(1, (t - D.presentFor) / SETTLE) : 0;
  const tt = phase === 'static' ? D.presentFor + SETTLE : t;
  foldAt(tt);
  kit.uniforms.time.value = tt;
  kit.uniforms.grey.value = kit.smooth(0.12, 1, settle);
  kit.uniforms.dissolve.value = kit.smooth(0, 0.85, settle);
  h.update({ t: tt, dt: phase === 'static' ? 0 : 1 / FPS, phase, settle, presentFor: D.presentFor, cavity: kit.cavity, touch: kit.touch, cue: kit.cue });
  return { t: tt, phase, settle };
}

const parts = (h.root.userData.parts || h.root.children.map((o, k) => ({ name: `part ${k + 1}`, objects: [o], probe: null })))
  .map((p) => ({ ...p, probe: p.probe || (() => { const v = new THREE.Vector3(); p.objects[0].getWorldPosition(v); h.root.worldToLocal(v); return [[v.x, v.y, v.z, 0.05]]; }) }));

/* ---- The scene's camera, for pixels and depth order; the lab's camera looks from the same place ---- */
const sceneCam = new THREE.PerspectiveCamera(D.camera.fov, 1280 / SCENE_H, 0.01, 100);
sceneCam.position.fromArray(D.camera.position);
sceneCam.lookAt(new THREE.Vector3().fromArray(D.camera.target));
sceneCam.updateMatrixWorld(); sceneCam.updateProjectionMatrix();
const toPx = (x, y, z, v) => { v.set(x, y, z).project(sceneCam); return [v.x * SCENE_H / 2 * sceneCam.aspect, v.y * SCENE_H / 2]; };

/* ---- Sweep: every frame once, every part's probes; what the strip and tools/motion/ read ---- */
function sweep() {
  const probes = parts.map(() => []), cues = [], touches = [], interior = [], meta = [];
  // a part riding on something that turns (a finger on its palm) may give its root's frame, a quaternion [x, y, z, w]
  // in the probes' space whose +z is the limb's back (the side it curls away from); the lag (S12) and variety (V2,
  // V3) checks then judge its own movement in that frame, not the turning it rides
  const frames = parts.map((p) => (p.frame ? [] : null));
  rec.on = true;
  for (let i = 0; i < N; i++) {
    rec.touches = []; rec.cues = []; rec.interior = 0;
    const m = pose(i);
    h.root.updateMatrixWorld(true);
    meta.push([+m.t.toFixed(5), m.phase, +m.settle.toFixed(4)]);
    parts.forEach((p, k) => probes[k].push(p.probe().map((q) => q.map((x) => +x.toFixed(5)))));
    parts.forEach((p, k) => frames[k] && frames[k].push(p.frame().map((x) => +x.toFixed(6))));
    cues.push(rec.cues); touches.push(rec.touches.map((q) => q.map((x) => +x.toFixed(4)))); interior.push(rec.interior);
  }
  rec.on = false;
  return { day, name: D.name, fps: FPS, frames: N, presentFor: D.presentFor, settle: SETTLE, cavity: D.cavity, camera: D.camera,
    parts: parts.map((p) => p.name), groups: parts.map((p) => p.group || p.name), wake: h.root.userData.wake || null, contact: h.root.userData.contact || null, meta, probes, cues, touches, interior,
    ...(frames.some(Boolean) ? { rootFrames: frames } : {}) };
}
const data = sweep();
// per part per frame: the furthest any of its probes moved, in pixels at the scene's framing
const v3 = new THREE.Vector3();
const motion = parts.map((_, k) => {
  const m = new Float32Array(N);
  for (let i = 1; i < N; i++) {
    let best = 0;
    data.probes[k][i].forEach((q, j) => {
      const a = toPx(q[0], q[1], q[2], v3), b = toPx(...data.probes[k][i - 1][j].slice(0, 3), v3);
      best = Math.max(best, Math.hypot(a[0] - b[0], a[1] - b[1]));
    });
    m[i] = best;
  }
  return m;
});

/* ---- Drawing ---- */
const glc = document.createElement('canvas');
glc.width = glc.height = 900;
const renderer = new THREE.WebGPURenderer({ canvas: glc, antialias: true, alpha: true });
await renderer.init();
renderer.setClearColor(0x000000, 0);
renderer.setSize(900, 900, false);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x9a958c, 1.9));
const key = new THREE.DirectionalLight(0xffffff, 1.1);
scene.add(key, key.target);
scene.add(h.root);

// the lab camera: the scene's position, aimed at the middle of everything the horror does, framed to fit it
const cam = new THREE.PerspectiveCamera(20, 1, 0.01, 100);
cam.position.copy(sceneCam.position);
{
  const box = new THREE.Box3();
  box.expandByPoint(v3.set(-D.cavity.w / 2, -D.cavity.h / 2, 0)).expandByPoint(v3.set(D.cavity.w / 2, D.cavity.h / 2, 0));
  for (const P of data.probes) for (const f of P) for (const q of f) box.expandByPoint(v3.set(q[0], q[1], q[2]));
  const c = box.getCenter(new THREE.Vector3());
  cam.lookAt(c); cam.updateMatrixWorld();
  let m = 0;
  const inv = cam.matrixWorldInverse;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    v3.set(x, y, z).applyMatrix4(inv);
    m = Math.max(m, Math.abs(v3.x / v3.z), Math.abs(v3.y / v3.z));
  }
  cam.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(m * 1.06));
  cam.updateProjectionMatrix();
  key.position.copy(cam.position).add(v3.set(-2, 3, 0)); key.target.position.copy(c);
}

// guides: the opening, the back of the cavity, and the folded door's box
const C = D.cavity, gMat = new THREE.LineBasicMaterial({ color: 0x45424a, transparent: true, opacity: 0.55 });
const rect = (z) => [[-C.w / 2, -C.h / 2, z], [C.w / 2, -C.h / 2, z], [C.w / 2, C.h / 2, z], [-C.w / 2, C.h / 2, z]];
const seg = [];
for (const z of [0, -C.d]) { const r = rect(z); for (let k = 0; k < 4; k++) seg.push(r[k], r[(k + 1) % 4]); }
for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) seg.push([x * C.w / 2, y * C.h / 2, 0], [x * C.w / 2, y * C.h / 2, -C.d]);
const guides = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg.map((p) => new THREE.Vector3(...p))), gMat);
const doorGeo = new THREE.BufferGeometry();
doorGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
const door = new THREE.LineSegments(doorGeo, new THREE.LineBasicMaterial({ color: 0x7a4a2a }));
guides.add(door);
scene.add(guides);
function drawDoor() {
  const a = doorGeo.attributes.position.array, H = C.h / 2;
  const c = [[fold.x0, fold.z0], [fold.x1, fold.z0], [fold.x1, fold.z1], [fold.x0, fold.z1]];
  let o = 0;
  const put = (x, y, z) => { a[o++] = x; a[o++] = y; a[o++] = z; };
  for (let k = 0; k < 4; k++) {
    const p = c[k], q = c[(k + 1) % 4];
    put(p[0], -H, p[1]); put(q[0], -H, q[1]); put(p[0], H, p[1]); put(q[0], H, q[1]); put(p[0], -H, p[1]); put(p[0], H, p[1]);
  }
  doorGeo.attributes.position.needsUpdate = true;
}

const view = $('view'), ctx = view.getContext('2d');
const tmp = document.createElement('canvas'); tmp.width = tmp.height = 900;
const tctx = tmp.getContext('2d');
const GHOST = ['#d8433a', '#3a7bd8', '#3aa860'];
const state = { frame: 0, playing: false, speed: 1, onion: 0, solo: -1, hidden: new Set(), loop: true };

function visibility() {
  parts.forEach((p, k) => { const on = state.solo >= 0 ? k === state.solo : !state.hidden.has(k); for (const o of p.objects) o.visible = on; });
}
function renderFrame(i) {
  const m = pose(i);
  drawDoor();
  renderer.render(scene, cam);
  return m;
}
function show(i) {
  i = Math.max(0, Math.min(N - 1, i));
  state.frame = i;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#9a9893';
  ctx.fillRect(0, 0, 900, 900);
  for (let k = state.onion; k >= 1; k--) {
    if (i - k < 0) continue;
    renderFrame(i - k);
    tctx.globalCompositeOperation = 'copy'; tctx.drawImage(glc, 0, 0);
    tctx.globalCompositeOperation = 'source-atop'; tctx.fillStyle = GHOST[k - 1]; tctx.globalAlpha = 0.5; tctx.fillRect(0, 0, 900, 900);
    tctx.globalAlpha = 1;
    ctx.globalAlpha = 0.55; ctx.drawImage(tmp, 0, 0);
  }
  const m = renderFrame(i);
  ctx.globalAlpha = 1; ctx.drawImage(glc, 0, 0);
  $('scrub').value = i;
  $('time').textContent = `${m.t.toFixed(3)} s, frame ${i} of ${N - 1}, ${m.phase}${m.phase === 'settle' ? ` ${m.settle.toFixed(2)}` : ''}`;
  drawStrip();
}

/* ---- The strip: motion per part per frame ---- */
const strip = $('strip'), sctx = strip.getContext('2d'), LEFT = 92, TOP = 16;
const stripBg = document.createElement('canvas'); stripBg.width = strip.width; stripBg.height = strip.height;
{
  const g = stripBg.getContext('2d'), W = strip.width - LEFT, rowH = (strip.height - TOP) / parts.length;
  g.fillStyle = '#fff'; g.fillRect(0, 0, strip.width, strip.height);
  g.font = '11px system-ui'; g.textBaseline = 'middle';
  const dead = (i) => motion.every((m) => m[i] < STILL_PX);
  parts.forEach((p, k) => {
    const y = TOP + k * rowH;
    g.fillStyle = '#222'; g.fillText(p.name, 4, y + rowH / 2);
    for (let i = 1; i < N; i++) {
      const x = LEFT + (i / (N - 1)) * W, w = Math.max(1, W / (N - 1) + 0.5), v = motion[k][i];
      if (v < STILL_PX) g.fillStyle = dead(i) ? '#000' : '#5a5860';
      else { const l = Math.min(1, Math.log10(1 + v * 4) / 1.4); g.fillStyle = `hsl(${40 - 40 * l} 85% ${40 + 35 * l}%)`; }
      g.fillRect(x, y + 1, w, rowH - 2);
    }
  });
  // phase line and cues
  const xp = LEFT + (D.presentFor * FPS / (N - 1)) * W;
  g.fillStyle = '#6b3fa0'; g.fillRect(xp, 0, 2, strip.height);
  data.cues.forEach((list, i) => list.forEach((c) => {
    const x = LEFT + (i / (N - 1)) * W;
    g.fillStyle = c[0] === 'snap' ? '#c00' : c[0] === 'thud' ? '#000' : '#666';
    g.fillRect(x, 2, 2, 4 + 8 * c[1]);
  }));
}
function drawStrip() {
  sctx.drawImage(stripBg, 0, 0);
  const x = LEFT + (state.frame / (N - 1)) * (strip.width - LEFT);
  sctx.fillStyle = '#e00'; sctx.fillRect(x - 1, 0, 2, strip.height);
}
strip.onclick = (e) => {
  const r = strip.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * strip.width;
  if (x > LEFT) { state.playing = false; syncPlay(); show(Math.round(((x - LEFT) / (strip.width - LEFT)) * (N - 1))); }
};

/* ---- Controls ---- */
$('scrub').max = N - 1;
$('scrub').oninput = () => { state.playing = false; syncPlay(); show(+$('scrub').value); };
const syncPlay = () => { $('play').textContent = state.playing ? 'Pause' : 'Play'; $('play').setAttribute('aria-pressed', state.playing); };
$('play').onclick = () => { if (!state.playing && state.frame >= N - 1) state.frame = 0; state.playing = !state.playing; acc = 0; syncPlay(); };
$('back').onclick = () => { state.playing = false; syncPlay(); show(state.frame - 1); };
$('fwd').onclick = () => { state.playing = false; syncPlay(); show(state.frame + 1); };
$('speed').onchange = () => { state.speed = +$('speed').value; };
$('onion').onchange = () => { state.onion = +$('onion').value; show(state.frame); };
$('loop').onchange = () => { state.loop = $('loop').checked; };
$('guides').onchange = () => { guides.visible = $('guides').checked; show(state.frame); };
$('all').onclick = () => { state.hidden.clear(); state.solo = -1; buildParts(); visibility(); show(state.frame); };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  if (e.key === ' ') { e.preventDefault(); $('play').click(); }
  else if (e.key === ',') $('back').click();
  else if (e.key === '.') $('fwd').click();
});
function buildParts() {
  const tb = $('parts');
  tb.replaceChildren();
  parts.forEach((p, k) => {
    const tr = tb.insertRow();
    const c0 = tr.insertCell(), c1 = tr.insertCell(), c2 = tr.insertCell();
    c0.className = 'name'; c0.textContent = p.name;
    const box = document.createElement('input');
    box.type = 'checkbox'; box.checked = !state.hidden.has(k); box.setAttribute('aria-label', `Show ${p.name}`);
    box.onchange = () => { if (box.checked) state.hidden.delete(k); else state.hidden.add(k); visibility(); show(state.frame); };
    const lab = document.createElement('label'); lab.append(box, 'Show'); c1.append(lab);
    const solo = document.createElement('button');
    solo.type = 'button'; solo.textContent = 'Solo'; solo.setAttribute('aria-pressed', state.solo === k);
    solo.onclick = () => { state.solo = state.solo === k ? -1 : k; buildParts(); visibility(); show(state.frame); };
    c2.append(solo);
  });
}
buildParts();
$('sub').textContent = `${parts.length} parts, ${(N - 1) / FPS} s: ${D.presentFor} s performing, ${SETTLE} s settling into the static form. Pixels are measured at the scene's framing.`;

let acc = 0, last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (state.playing) {
    acc += dt * state.speed * FPS;
    const n = Math.floor(acc);
    if (n > 0) {
      acc -= n;
      let f = state.frame + n;
      if (f >= N - 1) { if (state.loop) f = 0; else { f = N - 1; state.playing = false; syncPlay(); } }
      show(f);
    }
  }
  requestAnimationFrame(loop);
}
show(+(params.get('frame') || 0));
requestAnimationFrame(loop);

window.__lab = {
  day, frames: N, fps: FPS, data, motion: motion.map((m) => Array.from(m, (x) => +x.toFixed(3))),
  show: (i, o = {}) => { if (o.onion !== undefined) state.onion = o.onion; if (o.guides !== undefined) guides.visible = o.guides; state.playing = false; syncPlay(); show(i); },
  png: () => view.toDataURL('image/png'),
  solo: (k) => { state.solo = k; visibility(); },
  // for timing a horror's own work per frame (its update, posed straight from the clock)
  pose, horror: h, root: h.root,
};
document.body.classList.add('ready');
