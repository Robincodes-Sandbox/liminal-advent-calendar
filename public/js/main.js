/* Boot: renderer, camera, lights, the void, the calendar, input and the frame loop.
 * URL switches: ?all opens every door regardless of date, ?reset forgets opened doors,
 * ?day=N opens door N on load, ?tier=high|medium|low fixes the quality tier (otherwise it follows
 * the frame time), ?still pauses drift, ?webgl forces the WebGL 2 backend. */
import * as THREE from 'three/webgpu';
import { buildBox } from './calendar/box.js';
import { makeDirector, loadOpened } from './calendar/doors.js';
import { DOORS, BOX_W, BOX_H } from './calendar/layout.js';
import { makePipeline } from './render/pipeline.js';
import { buildVoid } from './world/void.js';
import { updateAtmosphere } from './world/atmosphere.js';
import { PALETTE, tint } from './horrors/kit.js';

const params = new URLSearchParams(location.search);
if (params.has('reset')) localStorage.removeItem('liminal-advent:opened');

const canvas = document.querySelector('canvas#scene');
const live = document.querySelector('#live');
const counter = document.querySelector('#count');

await document.fonts.load('600 100px "Inter Tight"').catch(() => {});

const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: params.has('webgl') });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NoToneMapping; // the pipeline applies its own curve
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
await renderer.init();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.5, 400);
// A little above the calendar, looking slightly down, so the floor far below shows its shadow.
const CAM_HOME = new THREE.Vector3(0, 2.6, 26);
const LOOK_HOME = new THREE.Vector3(0, -0.35, 0);
camera.position.copy(CAM_HOME);

// Light: a key from the top left as in the diagrams, a sky and ground fill, and a faint warm rim.
// Near-white on purpose: a warm key and a brown ground fill greyed the blue and purple doors.
// Balanced so a door face square to the key reads at its palette hex (tools/palette.mjs).
const hemi = new THREE.HemisphereLight('#FFFFFF', '#9E9C98', 1.45);
scene.add(hemi);
const key = new THREE.DirectionalLight('#FFFDF9', 3.35);
key.position.set(-7, 9, 11);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 4;
// tight round the calendar and its horrors: the floor's shadow is computed, not read from here
Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 5.5, bottom: -5.5, near: 6, far: 28 });
scene.add(key, key.target);
const rim = new THREE.DirectionalLight('#F2C79A', 0.6);
rim.position.set(8, -3, -6);
scene.add(rim);

const world = buildVoid(scene);

// The calendar floats in a holder group: the holder drifts, the calendar turns to the pointer.
const holder = new THREE.Group();
scene.add(holder);
const { group: calendar, doors } = buildBox();
holder.add(calendar);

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

// Pointer: turn the box, hover and click doors.
const pointer = new THREE.Vector2(), target = new THREE.Vector2(), smoothP = new THREE.Vector2();
const ray = new THREE.Raycaster();
const pickables = [...doors.values()].flatMap((d) => d.pickables);
let hoverDay = null;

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
  const day = pick(ev);
  const r = day && director.runtimeFor(day);
  hoverDay = r && r.phase === 'closed' ? day : null;
  director.hover(hoverDay);
  canvas.style.cursor = hoverDay ? 'pointer' : 'default';
});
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

renderer.setAnimationLoop((ms) => {
  clock.update(ms);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.getElapsed();

  smoothP.lerp(target, 1 - Math.exp(-dt * 2.2));
  const drift = still ? 0 : 1;
  holder.position.y = Math.sin(t * 0.45) * 0.12 * drift;
  holder.rotation.z = Math.sin(t * 0.31) * 0.012 * drift;
  calendar.rotation.y = REST_YAW + smoothP.x * 0.42 + Math.sin(t * 0.13) * 0.05 * drift;
  calendar.rotation.x = REST_PITCH - smoothP.y * 0.2 + Math.sin(t * 0.17) * 0.02 * drift;

  // The key light leans against the pointer a little, so light sweeps across the faces.
  key.position.set(-7 - smoothP.x * 3, 9 + smoothP.y * 2, 11);

  director.update(dt);

  // While a horror is present the camera leans in towards its door, then eases home.
  const a = director.activeDay();
  const want = a && a.phase !== 'static' ? (a.phase === 'settle' ? 1 - (a.t - a.presentFor) / 1.6 : 1) : 0;
  focusK += (Math.max(0, want) - focusK) * (1 - Math.exp(-dt * 2.5));
  if (a) doors.get(a.day).anchor.getWorldPosition(focusTarget);
  focus.lerp(focusTarget, 1 - Math.exp(-dt * 4));
  camera.position.copy(CAM_HOME).lerp(focus.clone().setZ(focus.z + CAM_HOME.z * 0.62), focusK * 0.28);
  lookAt.copy(LOOK_HOME).lerp(focus, focusK * 0.35);
  camera.lookAt(lookAt);

  updateAtmosphere(key, calendar, t, camera);
  world.update(t, camera);
  pipe.render();

  frames.push(dt);
  if (frames.length > 600) frames.shift();
  adapt(ms);
});

function stats(series) {
  const s = [...series].sort((a, b) => a - b);
  const q = (p) => +(1000 * (s[Math.floor(p * (s.length - 1))] || 0)).toFixed(2);
  return { n: s.length, p50: q(0.5), p95: q(0.95), max: q(1) };
}

// Quality follows the frame time unless ?tier fixes it. Every two seconds the 95th percentile of
// that window's frame intervals is checked against the display's own refresh interval. Well over
// it steps a tier down; at refresh for ten seconds steps one up, but a tier that was dropped from
// waits twice as long each time before it is tried again, so it settles instead of flapping.
const ORDER = ['low', 'medium', 'high'];
const tierLog = [];
const adapt = (() => {
  let win = [], last = 0, good = 0, holdUntil = 0, backoff = 15000, refresh = 1000 / 60, prev = 0;
  return (now) => {
    const dt = prev ? now - prev : 0;
    prev = now;
    if (tierParam || !dt || dt > 250 || now < 3000) return; // a hidden tab or a stall is no measure
    win.push(dt);
    if (now - last < 2000) return;
    last = now;
    const s = win.sort((a, b) => a - b);
    win = [];
    if (s.length < 20) return;
    refresh = Math.min(refresh, s[Math.floor(s.length * 0.1)]);
    const p95 = s[Math.floor(0.95 * (s.length - 1))];
    const i = ORDER.indexOf(pipe.tier);
    if (p95 > Math.max(refresh * 1.6, 22) && i > 0) {
      pipe.setTier(ORDER[i - 1]);
      tierLog.push({ at: Math.round(now), to: pipe.tier, p95: +p95.toFixed(1) });
      good = 0; holdUntil = now + backoff; backoff *= 2;
    } else if (p95 < refresh * 1.25) {
      good += 2;
      if (good >= 10 && i < ORDER.length - 1 && now > holdUntil) {
        pipe.setTier(ORDER[i + 1]);
        tierLog.push({ at: Math.round(now), to: pipe.tier, p95: +p95.toFixed(1) });
        good = 0;
      }
    } else good = 0;
  };
})();

// The debug API: open doors, read state, read frame times.
window.__advent = {
  open: (day) => director.open(day),
  state: () => director.state(),
  tier: (n) => (n ? pipe.setTier(n) : pipe.tier),
  tierLog: () => tierLog,
  frames: () => stats(frames),
  backend: () => (renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2'),
  pipe, scene, camera, doors, director, lights: { key, hemi, rim }, camHome: CAM_HOME, lookHome: LOOK_HOME,
};

if (params.has('day')) {
  const n = +params.get('day');
  if (n >= 1 && n <= 24) director.open(n);
}
document.body.classList.add('ready');
