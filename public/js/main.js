/* Boot: renderer, camera, lights, the void, the calendar, input and the frame loop.
 * URL switches: ?all opens every door regardless of date, ?reset forgets opened doors,
 * ?day=N opens door N on load, ?tier=high|medium|low fixes the quality tier (otherwise it follows
 * the frame time), ?still pauses drift, ?webgl forces the WebGL 2 backend. */
import * as THREE from 'three/webgpu';
import { buildBox } from './calendar/box.js';
import { makeDirector, loadOpened, LAMP_OLD } from './calendar/doors.js';
import { DOORS, BOX_W, BOX_H } from './calendar/layout.js';
import { makeAdapter } from './render/adapt.js';
import { makePipeline } from './render/pipeline.js';
import { buildVoid } from './world/void.js';
import { buildElders } from './world/elders.js';
import { LAMP, facingAt } from './world/lighthouse.js';
import { buildEncrust } from './world/encrust.js';
import { updateAtmosphere } from './world/atmosphere.js';
import { PALETTE, tint } from './horrors/kit.js';

const params = new URLSearchParams(location.search);
if (params.has('reset')) localStorage.removeItem('liminal-advent:opened');

const canvas = document.querySelector('canvas#scene');
const live = document.querySelector('#live');
const counter = document.querySelector('#count');
window.__progress?.(0.35); // the module graph has arrived

await document.fonts.load('600 100px "Inter Tight"').catch(() => {});

const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: params.has('webgl') });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NoToneMapping; // the pipeline applies its own curve
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
await renderer.init();
window.__progress?.(0.5);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.5, 3200);
// Nearly level with the calendar, so the horizon runs behind it a little above the middle and the
// sea shows below it; far enough out for the sea to reach the horizon.
const CAM_HOME = new THREE.Vector3(0, 1.0, 26);
const LOOK_HOME = new THREE.Vector3(0, -0.1, 0);
camera.position.copy(CAM_HOME);

// Light: a weak moon from the top left as the key, a cold dim fill from the cloud and a darker one
// off the sea, and the lighthouse behind to the right, which brightens the box's edge each time a
// beam comes round. Kept close to neutral: a strongly tinted key greys the blue and purple doors.
const hemi = new THREE.HemisphereLight('#C9D3E0', '#3A3446', 0.95);
scene.add(hemi);
const key = new THREE.DirectionalLight('#E6ECF2', 2.9);
key.position.set(-7, 9, 11);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 4;
// tight round the calendar and its horrors: the floor's shadow is computed, not read from here
Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 5.5, bottom: -5.5, near: 6, far: 28 });
scene.add(key, key.target);
const rim = new THREE.DirectionalLight('#EDE3A6', 0.1);
rim.position.copy(LAMP).normalize().multiplyScalar(20);
scene.add(rim);

// One real lamp, inside whichever door is performing: hidden behind the top lip of its opening,
// warm, no shadow. The other open doors glow from their tray material alone (box.js).
const lamp = new THREE.PointLight('#F3DC92', 0, 3.2, 1.6);
lamp.castShadow = false;

const world = buildVoid(scene);
const elders = buildElders();
scene.add(elders.group);

// The calendar floats in a holder group: the holder drifts, the calendar turns to the pointer.
const holder = new THREE.Group();
scene.add(holder);
const { group: calendar, doors } = buildBox();
holder.add(calendar);
calendar.add(buildEncrust().group);
calendar.add(lamp);

const fit = () => {
  const aspect = innerWidth / innerHeight;
  const needW = (BOX_W + 2.4) / aspect, needH = BOX_H + 2.2;
  const h = Math.max(needW, needH);
  CAM_HOME.z = h / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
};
fit();

const today = new Date();
const allowAll = params.has('all') || today.getMonth() !== 11;
const allowed = (day) => allowAll || day <= today.getDate();

const director = makeDirector({
  doors,
  // Off by default: compiling against the scene pass made invalid pipelines (colour target without output). ?precompile to experiment.
  compile: !params.has('precompile') ? null : async (obj) => {
    const sp = pipe.scenePass, prevT = renderer.getRenderTarget(), prevM = renderer.getMRT();
    renderer.setRenderTarget(sp.renderTarget); renderer.setMRT(sp.getMRT());
    try { await renderer.compileAsync(obj, camera, scene); } finally { renderer.setRenderTarget(prevT); renderer.setMRT(prevM); }
  },
  onEvent(e) {
    if (e.type === 'open') live.textContent = `Day ${e.day}: ${e.name}.`;
    updateCount();
  },
});

function updateCount() {
  counter.textContent = `${director.opened.size} of 24 opened`;
}

// Restore what was opened before, straight into static form.
for (const day of loadOpened()) await director.open(day, { instant: true });
updateCount();

const tierParam = params.get('tier');
const coarse = matchMedia('(pointer: coarse)').matches;
const pipe = makePipeline(renderer, scene, camera, tierParam || (coarse ? 'medium' : 'high'));
window.__progress?.(0.8);

// Pointer: turn the box, hover and click doors.
const pointer = new THREE.Vector2(), target = new THREE.Vector2(), smoothP = new THREE.Vector2(), lagP = new THREE.Vector2();
const ray = new THREE.Raycaster();
const pickables = [...doors.values()].flatMap((d) => d.pickables);
let hoverDay = null, mouseOver = false;

function pick(ev) {
  pointer.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(pointer, camera);
  const hit = ray.intersectObjects(pickables, false)[0];
  return hit ? hit.object.userData.day : null;
}
// Touch: dragging turns the box and it eases back when let go; a tap opens a door, a drag does not.
let downAt = null;
canvas.addEventListener('pointerdown', (ev) => { downAt = [ev.clientX, ev.clientY]; });
addEventListener('pointerup', (ev) => { if (ev.pointerType !== 'mouse') target.set(0, 0); });
addEventListener('pointermove', (ev) => {
  target.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  if (ev.pointerType !== 'mouse') return;
  mouseOver = true;
  const day = pick(ev);
  const r = day && director.runtimeFor(day);
  hoverDay = r && r.phase === 'closed' ? day : null;
  director.hover(hoverDay);
  canvas.style.cursor = hoverDay ? 'pointer' : 'default';
});
canvas.addEventListener('pointerleave', () => { mouseOver = false; });
canvas.addEventListener('click', (ev) => {
  if (downAt && Math.hypot(ev.clientX - downAt[0], ev.clientY - downAt[1]) > 12) return;
  const day = pick(ev);
  if (day) tryOpen(day);
});

function tryOpen(day) {
  if (!allowed(day)) {
    director.rattle(day);
    live.textContent = `Day ${day} stays shut until ${day} December.`;
    return;
  }
  director.open(day);
}

// Keyboard and screen readers: a button per door.
const nav = document.querySelector('#doors');
for (const d of [...DOORS].sort((a, b) => a.day - b.day)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = `Open day ${d.day}`;
  b.addEventListener('click', () => tryOpen(d.day));
  nav.append(b);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  fit();
});

// Frame loop, with a frame-time series kept for verification.
// At rest the box sits turned a little, so its side and top show.
const REST_YAW = -0.3, REST_PITCH = 0.03;
const clock = new THREE.Timer();
const frames = [];
const still = params.has('still');
const focus = new THREE.Vector3(), focusTarget = new THREE.Vector3(), lookAt = new THREE.Vector3();
let focusK = 0;
const lean = { day: 0, at: 0, out: null, from: 0 };
const smoother = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };

renderer.setAnimationLoop((ms) => {
  clock.update(ms);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.getElapsed();

  // Heavy, not springy: two slow first-order lags in series start gently and never overshoot.
  lagP.lerp(target, 1 - Math.exp(-dt * 1.4));
  smoothP.lerp(lagP, 1 - Math.exp(-dt * 1.4));
  // Drift so slow and small it is hard to be sure it is happening.
  const drift = still ? 0 : 1;
  holder.position.y = Math.sin(t * 0.11) * 0.05 * drift;
  holder.rotation.z = Math.sin(t * 0.07 + 1.3) * 0.005 * drift;
  calendar.rotation.y = REST_YAW + smoothP.x * 0.3 + Math.sin(t * 0.05) * 0.025 * drift;
  calendar.rotation.x = REST_PITCH - smoothP.y * 0.14 + Math.sin(t * 0.083 + 0.6) * 0.01 * drift;

  // The key light leans against the pointer a little, so light sweeps across the faces.
  key.position.set(-7 - smoothP.x * 3, 9 + smoothP.y * 2, 11);

  // an open door's static horror under the pointer wakes a little and looks at it (doors.js gaze)
  if (mouseOver) { ray.setFromCamera(pointer, camera); director.gaze(ray.ray); } else director.gaze(null);
  director.update(dt);
  const lit = director.litDay();
  if (lit) { lamp.position.copy(doors.get(lit.day).lampAt); lamp.intensity = 7 * Math.max(0, (lit.lamp - LAMP_OLD) / (1 - LAMP_OLD)) * doors.get(lit.day).scale; }
  else lamp.intensity = 0;

  // The camera leans in towards an opening door: it starts in the door's held beat, before the
  // swing, comes in slowly and evenly over 3 s, holds while the horror performs and for a beat
  // after, then withdraws more slowly still.
  let a = null;
  for (const r of director.state()) if (!r.frozen && r.phase !== 'closed' && r.t >= -1.5 && r.t < 1e3 && (!a || r.t < a.t)) a = r;
  const live = a && (a.phase === 'opening' || a.phase === 'present');
  if (live && a.day !== lean.day) {
    lean.day = a.day; lean.from = focusK; lean.at = t; lean.out = null;
    doors.get(a.day).anchor.getWorldPosition(focusTarget);
    if (focusK < 0.02) focus.copy(focusTarget);
  }
  if (!live && lean.day && lean.out === null) { lean.out = t; lean.from = focusK; }
  if (lean.day) {
    if (lean.out === null) focusK = lean.from + (1 - lean.from) * smoother((t - lean.at) / 3);
    else {
      focusK = lean.from * (1 - smoother((t - lean.out - 0.7) / 3.4));
      if (focusK === 0 && t - lean.out > 4.1) lean.day = 0;
    }
    doors.get(lean.day || a?.day || 1).anchor.getWorldPosition(focusTarget);
  }
  focus.lerp(focusTarget, 1 - Math.exp(-dt * 1.5));
  camera.position.copy(CAM_HOME).lerp(focus.clone().setZ(focus.z + CAM_HOME.z * 0.62), focusK * 0.28);
  lookAt.copy(LOOK_HOME).lerp(focus, focusK * 0.35);
  camera.lookAt(lookAt);

  updateAtmosphere(key, calendar, t, camera);
  world.update(t, camera);
  elders.update(t, dt, pipe.tier);
  rim.intensity = 0.1 + 1.6 * facingAt(camera.position);
  pipe.render();

  frames.push(dt);
  if (frames.length < 3) window.__progress?.(0.8 + 0.06 * frames.length);
  if (frames.length === 3) window.__loaded?.();
  if (frames.length > 600) frames.shift();
  adapt(ms);
});

function stats(series) {
  const s = [...series].sort((a, b) => a - b);
  const q = (p) => +(1000 * (s[Math.floor(p * (s.length - 1))] || 0)).toFixed(2);
  return { n: s.length, p50: q(0.5), p95: q(0.95), max: q(1) };
}

// Quality follows the frame time unless ?tier fixes it (render/adapt.js).
const adapt = tierParam ? () => {} : makeAdapter(() => pipe.tier, (t) => pipe.setTier(t));

// The debug API: open doors, read state, read frame times.
window.__advent = {
  open: (day) => director.open(day),
  state: () => director.state(),
  tier: (n) => (n ? pipe.setTier(n) : pipe.tier),
  tierLog: () => adapt.probe?.() ?? null,
  frames: () => stats(frames),
  backend: () => (renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2'),
  pipe, scene, camera, doors, director, lights: { key, hemi, rim, lamp }, camHome: CAM_HOME, lookHome: LOOK_HOME,
};

if (params.has('day')) {
  const n = +params.get('day');
  if (n >= 1 && n <= 24) director.open(n);
}
document.body.classList.add('ready');
