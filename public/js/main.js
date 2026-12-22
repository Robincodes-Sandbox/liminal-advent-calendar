/* Boot: renderer, camera, lights, the void, the calendar, input and the frame loop.
 * URL switches: ?all opens every door regardless of date, ?reset forgets opened doors,
 * ?day=N opens door N on load, ?tier=high|medium|low fixes the quality tier (otherwise it follows
 * the frame time), ?still pauses drift, ?webgl forces the WebGL 2 backend. */
import * as THREE from 'three/webgpu';
import { buildBox } from './calendar/box.js';
import { makeDirector, loadOpened, LAMP_OLD } from './calendar/doors.js';
import { DOORS, BOX_W, BOX_H, PORTRAIT, PITCH, GAP, DEPTH } from './calendar/layout.js';
import { makeAdapter } from './render/adapt.js';
import { makePipeline } from './render/pipeline.js';
import { makePrecompiler } from './render/precompile.js';
import { buildVoid } from './world/void.js';
import { buildElders } from './world/elders.js';
import { beamLight } from './world/lighthouse.js';
import { buildEncrust } from './world/encrust.js';
import { updateAtmosphere } from './world/atmosphere.js';
import { PALETTE, tint } from './horrors/kit.js';
import { setReliefTier } from './calendar/relief.js';
import { hdrRendererOptions } from './render/hdr.js';
import { chosen } from './entities/decisions.js';
// (D96) the title top left and the opened count bottom left are off; the other choice puts them back
if (!chosen('D96')) document.body.classList.add('corner-text');
// (D130) "App by solarise.dev" bottom right; the other choice leaves it out
if (chosen('D130')) document.body.classList.add('credit'); else document.querySelector('#credit')?.remove();

const params = new URLSearchParams(location.search);
if (params.has('reset')) localStorage.removeItem('liminal-advent:opened');

const canvas = document.querySelector('canvas#scene');
const live = document.querySelector('#live');
const counter = document.querySelector('#count');
window.__progress?.(0.35); // the module graph has arrived

await document.fonts.load('600 100px "Inter Tight"').catch(() => {});

const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: params.has('webgl'), ...hdrRendererOptions() });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NoToneMapping; // the pipeline applies its own curve
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
try { await renderer.init(); } catch (e) { document.querySelector('#nogpu')?.classList.add('show'); throw e; }   // no WebGPU and no WebGL 2: say so
window.__progress?.(0.5);

const scene = new THREE.Scene();
// (D112) the framing is worked out from this; a horror's dolly zoom only borrows the field of view while it plays
const BASE_FOV = 26;
const camera = new THREE.PerspectiveCamera(BASE_FOV, innerWidth / innerHeight, 0.5, 3200);
// Nearly level with the calendar, so the horizon runs behind it a little above the middle and the
// sea shows below it; far enough out for the sea to reach the horizon.
const CAM_HOME = new THREE.Vector3(0, 1.0, 26);
const LOOK_HOME = new THREE.Vector3(0, -0.1, 0);
camera.position.copy(CAM_HOME);

// Light: a weak moon from the top left as the key, a cold dim fill from the cloud and a darker one
// off the sea, and the lighthouse behind to the right, which brightens the box's edge each time a
// beam comes round. Kept close to neutral: a strongly tinted key greys the blue and purple doors.
// Sky and key at 60% of what they were (Robin: "lower light level overall about 40%"), so the
// pointer lamp below carries the scene; the door lamps keep their own levels.
const DIM = 0.6;
const hemi = new THREE.HemisphereLight('#C9D3E0', '#3A3446', 0.95 * DIM);
scene.add(hemi);
const coarse = matchMedia('(pointer: coarse)').matches;
const isMobile = coarse || PORTRAIT;
const leanPipe = params.has('lean') ? params.get('lean') !== '0' : (isMobile || !renderer.backend.isWebGPUBackend);
const key = new THREE.DirectionalLight('#E6ECF2', 2.9 * DIM);
key.userData.reliefShadow = true; // the surface relief shadows itself from this light (calendar/relief.js)
key.position.set(-7, 9, 11);
key.castShadow = true;
const keyShadowRes = isMobile ? (renderer.backend.isWebGPUBackend ? 1024 : 512) : 2048;
key.shadow.mapSize.set(keyShadowRes, keyShadowRes);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 4;
// tight round the calendar and its horrors: the floor's shadow is computed, not read from here
Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: PORTRAIT ? 6.8 : 5.5, bottom: PORTRAIT ? -6.8 : -5.5, near: 6, far: 28 });
scene.add(key, key.target);
// the lighthouse beam's wash across the box as it passes, with shadows (lighthouse.js drives it)
scene.add(beamLight, beamLight.target);

// One real lamp, inside whichever door is performing: hidden behind the top lip of its opening,
// warm, no shadow. The other open doors glow from their tray material alone (box.js).
const LAMP_COLOUR = new THREE.Color('#F3DC92');
const lamp = new THREE.PointLight(LAMP_COLOUR, 0, 3.2, 1.6);
lamp.castShadow = false;

// Scene building hands the main thread back between its larger pieces; the loader draws in its own worker.
const breathe = (f) => { window.__progress?.(f); return new Promise((resolve) => setTimeout(resolve, 0)); };
const world = buildVoid(scene, { mobile: isMobile });
await breathe(0.58);
const elders = buildElders();
scene.add(elders.group);
await breathe(0.64);

// The calendar floats in a holder group: the holder drifts, the calendar turns to the pointer.
const holder = new THREE.Group();
scene.add(holder);
const { group: calendar, doors } = buildBox();
holder.add(calendar);
await breathe(0.72);
calendar.add(buildEncrust().group);
calendar.add(lamp);

// The pointer lamp: a weak hand-held lamp a short way out in front of the calendar's face, aimed
// where the pointer ray meets it. Warm, short falloff, a modest shadow map; the surface relief
// shadows itself from it too. It lives in the calendar's frame, so it rides with the box as it
// turns. Mouse: it fades in over the page and out when the pointer leaves. Touch: it stays on,
// at the centre until the first touch, then at the last one.
const torch = new THREE.SpotLight('#FFC27A', 0, 5, 1.3, 0.9, 2);
// On mobile keep the warm touch glow without paying for a third shadow map pass & shader compile.
torch.castShadow = !isMobile;
torch.shadow.mapSize.set(512, 512);
torch.shadow.radius = 3;
torch.shadow.autoUpdate = false; // redrawn in updateTorch, only while it is lit
torch.shadow.bias = -0.0006;
torch.shadow.normalBias = 0.02;
Object.assign(torch.shadow.camera, { near: 0.3, far: 3 });
torch.userData.reliefShadow = true;
calendar.add(torch, torch.target);
const TORCH = { power: 5, out: 1.1, margin: 0.7 };
const torchNdc = new THREE.Vector2(), torchAt = new THREE.Vector3(0, 0, TORCH.out), torchGoal = new THREE.Vector3(0, 0, TORCH.out);
const torchRay = new THREE.Raycaster(), torchPlane = new THREE.Plane(), torchHit = new THREE.Vector3(), _q = new THREE.Quaternion();
const torchTouch = coarse;
let pinching = false;
let torchWant = torchTouch ? 1 : 0, torchK = 0, torchTick = 0;
const torchShot = new THREE.Vector3(0, 0, -1);
const aimTorch = (ev) => {
  if (pinching) return;
  torchNdc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  if (ev.pointerType === 'mouse') torchWant = 1;
};
addEventListener('pointermove', aimTorch);
addEventListener('pointerdown', aimTorch);
addEventListener('pointerout', (ev) => { if (!ev.relatedTarget && ev.pointerType === 'mouse') torchWant = 0; });
addEventListener('blur', () => { if (!torchTouch) torchWant = 0; });
function updateTorch(dt) {
  calendar.updateWorldMatrix(true, false);
  calendar.getWorldQuaternion(_q);
  calendar.getWorldPosition(torchHit);
  torchPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1).applyQuaternion(_q), torchHit);
  torchRay.setFromCamera(torchNdc, camera);
  if (torchRay.ray.intersectPlane(torchPlane, torchHit)) {
    calendar.worldToLocal(torchHit);
    torchGoal.set(
      THREE.MathUtils.clamp(torchHit.x, -BOX_W / 2 - TORCH.margin, BOX_W / 2 + TORCH.margin),
      THREE.MathUtils.clamp(torchHit.y, -BOX_H / 2 - TORCH.margin, BOX_H / 2 + TORCH.margin), TORCH.out);
  }
  torchAt.lerp(torchGoal, 1 - Math.exp(-dt * 35));
  torch.position.copy(torchAt);
  torch.target.position.set(torchAt.x, torchAt.y, 0);
  torchK += (torchWant - torchK) * (1 - Math.exp(-dt * 10));
  torch.intensity = TORCH.power * torchK;
  // the shadow map is redrawn when the lamp has moved, and a few times a second for what moves
  // under it (doors, horrors); never while it is dark
  torchTick++;
  if (torch.castShadow && torchK > 0.01 && (torchAt.distanceToSquared(torchShot) > 4e-6 || torchTick % 3 === 0)) {
    torch.shadow.needsUpdate = true;
    torchShot.copy(torchAt);
  }
}

// Mobile portrait zooms in 20% less on each window (except Day 6's moth figure) and slowly retreats.
// Mobile pinch-to-zoom stays between a window's zoom-in distance and ~2x background area (sqrt(2) distance).
const MOBILE_ZOOM = 0.8;
const PINCH_MAX_SCALE = Math.SQRT2;
let PINCH_MIN_Z = 16;
const fit = () => {
  const aspect = innerWidth / innerHeight;
  // An upright phone is width-bound, so the box gets less margin there and fills the width.
  const needW = (BOX_W + (PORTRAIT ? 0.9 : 2.4)) / aspect, needH = BOX_H + 2.2;
  const h = Math.max(needW, needH);
  CAM_HOME.z = h / 2 / Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2));
  const winW = PITCH - GAP, winSpan = Math.max((winW + 2.4) / aspect, winW + 2.0);
  const winDist = winSpan / 2 / Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2));
  PINCH_MIN_Z = THREE.MathUtils.lerp(CAM_HOME.z, Math.min(CAM_HOME.z * 0.85, DEPTH / 2 + winDist), MOBILE_ZOOM);
};
fit();

const today = new Date();
const allowAll = params.has('all') || today.getMonth() !== 11 || /(^|\.)localhost$/.test(location.hostname);
const LAST_READY = 23; // (D128) doors open on the visitor's own date, faking it is fine; 24 stays shut until Robin says (Robin, 14 Dec 2026)
const allowed = (day) => allowAll || (day <= today.getDate() && day <= LAST_READY);

let precompile = null;
let markDrawn;
const drawn = new Promise((resolve) => { markDrawn = resolve; });
let sound = null; // audio/sound.js, loaded once the scene is up
const director = makeDirector({
  doors,
  camera, // in each door's horror units through kit.camera(), for an entity that leaves its room
  allowed, // only a door that can open is fetched ahead of its press
  preloadFew: isMobile, // a phone builds ahead only today's door and the lowest one shut (doors.js preloadStep)
  // A horror's pipelines are built before its first draw (render/precompile.js); ?nocompile to compare.
  // Before the precompiler exists (doors restored open, which the loader's warm-up builds) it is skipped;
  // after, a compile asked for before the first frames (?day) waits for them rather than being skipped.
  compile: params.has('nocompile') ? null : (root, anchor) => (precompile ? drawn.then(() => precompile(root, anchor)) : undefined),
  onCue: (day, name, o) => sound?.cue(day, name, o),
  onKnock: (day, kind, prm, k, delays) => sound?.knock(day, kind, prm, k, delays),
  onContact: (day, pressure) => sound?.contact(day, pressure),
  onEvent(e) {
    if (e.type === 'open') live.textContent = `Day ${e.day}: ${e.name}.`;
    updateCount();
  },
});

function updateCount() {
  counter.textContent = `${director.opened.size} of 24 opened`;
}

// The doors opened on an earlier visit, put back before the loader lifts (below, before the warm pass).
const savedDays = [...loadOpened()];
updateCount();

const tierParam = params.get('tier');
// D56 (Robin, 2026-12-06): the choice is kept in this browser. Auto starts at high on desktop WebGPU,
// and low on mobile / WebGL2 so phones don't stall on medium POM+bloom before stepping down.
const QUALITY = ['auto', 'low', 'medium', 'high', 'ultra'], QUALITY_KEY = 'liminal-advent:quality';
const autoTier = () => (leanPipe ? 'low' : 'high');
const kept = chosen('D56') ? localStorage.getItem(QUALITY_KEY) : null;
let quality = tierParam || (QUALITY.includes(kept) ? kept : 'auto');
const pipe = makePipeline(renderer, scene, camera, quality === 'auto' ? autoTier() : quality, { lean: leanPipe });
setReliefTier(pipe.tier);
precompile = makePrecompiler(renderer, { scenePass: pipe.scenePass, scene, camera });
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
// Two fingers on mobile pinch to zoom in/out and slowly glide back to normal view on release.
let downAt = null, downType = null;
const touches = new Map();
let wasPinch = false, pinchStartDist = 0, pinchStartScale = 1;
let pinchGoal = 1, pinchScale = 1;
if (isMobile) canvas.addEventListener('gesturestart', (e) => e.preventDefault());
const pinchSpan = () => {
  const pts = [...touches.values()];
  return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
};
canvas.addEventListener('pointerdown', (ev) => {
  if (isMobile && ev.pointerType === 'touch') {
    touches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (touches.size === 1) wasPinch = false;
    else if (touches.size === 2) {
      pinching = true; wasPinch = true;
      pinchStartDist = Math.max(10, pinchSpan());
      pinchStartScale = pinchScale;
      target.set(0, 0);
      poke();
      return;
    }
  }
  downAt = [ev.clientX, ev.clientY]; downType = ev.pointerType;
  // a mouse opens on the press, not the release, so the door answers at once
  if (ev.pointerType === 'mouse' && ev.button === 0) { const day = pick(ev) ?? director.gaze(ray.ray); if (day) tryOpen(day); }
  else if (ev.pointerType !== 'mouse') director.prefetch(pick(ev), true); // a finger down on a door: load it before the tap lands
});
const endTouch = (ev) => {
  if (isMobile && touches.delete(ev.pointerId)) {
    if (touches.size < 2 && pinching) {
      pinching = false;
      pinchGoal = 1;
      poke();
    }
    if (touches.size === 0) target.set(0, 0);
    return;
  }
  if (ev.pointerType !== 'mouse') target.set(0, 0);
};
addEventListener('pointerup', endTouch);
addEventListener('pointercancel', endTouch);
addEventListener('pointermove', (ev) => {
  if (isMobile && ev.pointerType === 'touch' && touches.has(ev.pointerId)) {
    touches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinching && touches.size >= 2) {
      const d = Math.max(10, pinchSpan());
      const minScale = PINCH_MIN_Z / CAM_HOME.z;
      pinchGoal = THREE.MathUtils.clamp(pinchStartScale * (pinchStartDist / d), minScale, PINCH_MAX_SCALE);
      poke();
      return;
    }
  }
  target.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  if (ev.pointerType !== 'mouse') return;
  mouseOver = true;
  const day = pick(ev);
  const r = day && director.runtimeFor(day);
  hoverDay = r && r.phase === 'closed' ? day : null;
  director.hover(hoverDay);
  canvas.style.cursor = hoverDay || (r && r.frozen) || director.gaze(ray.ray) ? 'pointer' : 'default';
});
canvas.addEventListener('pointerleave', () => { mouseOver = false; });
canvas.addEventListener('click', (ev) => {
  // handled on pointerdown. Read the press, not the click: Safari gives a tap's click pointerType 'mouse', so taps
  // never opened a door on an iPhone (Robin, 2026-12-07: "clicks dont work on mobile")
  if (downType === 'mouse' || wasPinch) return;
  if (downAt && Math.hypot(ev.clientX - downAt[0], ev.clientY - downAt[1]) > 12) return;
  // an open door's horror sits in front of its folded boards, so find it by the opening as well
  const day = pick(ev) ?? director.gaze(ray.ray);
  if (day) tryOpen(day);
});

function tryOpen(day) {
  if (!allowed(day)) {
    director.rattle(day);
    live.textContent = day > LAST_READY && day <= today.getDate() ? `Day ${day} stays shut for now.` : `Day ${day} stays shut until ${day} December.`;
    return;
  }
  if (!director.replay(day)) director.open(day);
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
  // The doors are laid out once for the screen's shape; a phone turned on its side gets the other layout.
  if (!params.has('portrait') && !params.has('landscape') && matchMedia('(orientation: portrait)').matches !== PORTRAIT) location.reload();
});

// Frame loop, with a frame-time series kept for verification.
// At rest the box sits turned a little, so its side and top show.
const REST_YAW = -0.3, REST_PITCH = 0.03;
const clock = new THREE.Timer();
const frames = [];
const still = params.has('still');
const focus = new THREE.Vector3(), focusTarget = new THREE.Vector3(), lookAt = new THREE.Vector3();
let focusK = 0;
let pullK = 0;
const quake = { x: 0, y: 0, rz: 0, rx: 0 };   // door 24 shaking the whole calendar (root.userData.quake)
// (D112) the dolly zoom a horror asks for (root.userData.dolly, 0 to 1, on a point root.userData.focus in its own units)
let dollyK = 0;
const dollyAt = new THREE.Vector3();
// (D113) the screen a horror asks for (root.userData.screen, each 0 to 1), handed to the pipeline's last pass. No swirl,
// shake or fisheye for anyone who asks the browser for reduced motion (#147)
const scr = { blur: 0, swirl: 0, noise: 0, fish: 0, shake: 0, tunnel: 0 };
// (D127) where the tunnel's window sits, projected from the horror's .focus, and how big, from its .focusR
const tunAt = new THREE.Vector3();
let tunR = 0;
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lean = { day: 0, at: 0, out: null, from: 0 };
const smoother = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };

// A return visit opens with the doors it left open, at rest, from the first frame (Robin, 10 Dec 2026: "I just
// wanted to remember the state it was in before ... just have them automatically open, it shouldn't be running
// people through a sort of lengthy jumpy sequence each time"). Built here behind the loader and compiled by
// the warm pass below with the rest of the scene; restored after the first frames, each one popped open in turn
// and compiled while the page ran, which stalled phones.
for (const [i, day] of savedDays.entries()) {
  try { await director.open(day, { instant: true, precompile: false }); } catch (e) { console.error(`day ${day} restore:`, e); }
  updateCount();
  await new Promise((resolve) => setTimeout(resolve, 0));
  window.__progress?.(0.8 + 0.05 * (i + 1) / savedDays.length);
}

// The pipelines the first frames draw are built before the loop starts, in slices that leave the main
// thread free in between (render/precompile.js); ?nocompile to compare.
if (!params.has('nocompile')) await precompile.warm(() => pipe.render(), (f) => window.__progress?.((savedDays.length ? 0.85 : 0.8) + (savedDays.length ? 0.1 : 0.15) * f));

// At rest the page draws at IDLE_FPS (?idlefps=N, 0 for every frame): no door or horror moving, no input for
// IDLE_AFTER seconds, the box and torch settled on the pointer, no camera lean and the beam's wash round the
// back. The sea, fog and beam still move, on a whole number of display frames so the pacing stays even. Any
// input draws the very next display frame; the clock carries the skipped time, so nothing jumps.
// The key light's shadow is redrawn KEY_SHADOW_EVERY idle frames: only the drift moves under it then, about
// a fifth of a shadow texel between redraws.
const IDLE_FPS = params.has('idlefps') ? Math.max(0, +params.get('idlefps') || 0) : 30;
const IDLE_AFTER = 1.5, KEY_SHADOW_EVERY = 8;
let inputAt = performance.now(), drawnAt = 0, idleNow = false, idleSince = 0, idleDrawn = 0, idleSkipped = 0;
const poke = () => { inputAt = performance.now(); };
for (const e of ['pointermove', 'pointerdown', 'pointerup', 'keydown', 'wheel', 'resize', 'focus']) addEventListener(e, poke, { passive: true });
function resting(now) {
  return IDLE_FPS > 0 && now - inputAt > IDLE_AFTER * 1000 && !director.isActive() && lean.day === 0
    && !pinching && pinchScale === 1
    && lagP.distanceToSquared(target) < 1e-8 && smoothP.distanceToSquared(target) < 1e-8
    && Math.abs(torchWant - torchK) < 1e-3 && beamLight.intensity === 0 && dollyK === 0 && !(pipe.fx?.k.value > 0);
}

// Shadow redraws. Each shadow map redraws every caster in it (about 400 with every door open), and on a
// phone the CPU cost of those draws is most of the frame (docs/PERFORMANCE.md, round 6). Below the
// high tier, and on any touch screen, the key light's and the beam's maps take turns, each redrawn every
// other frame, so a frame never pays for both; what moves under them is a frame late in its shadow.
let shadowFrame = 0;
const SHADOWS_FOLLOW = chosen('D51');
function shadowCadence() {
  // D51: not while a door is presenting or awake. A thing drawing back from the light fell behind its own
  // shadow of the frame before, so it went dark on every other frame (day 11's shell at its shy duck and
  // its yank home; Robin, 2026-12-06: "the colours and texture on it flash and flicker a lot").
  const split = (coarse || (pipe.tier !== 'high' && pipe.tier !== 'ultra')) && !(SHADOWS_FOLLOW && director.isActive());
  const every = idleNow ? KEY_SHADOW_EVERY : split ? 2 : 1;
  key.shadow.autoUpdate = false;
  if (idleNow ? idleDrawn++ % every === 0 : shadowFrame % every === 0) key.shadow.needsUpdate = true;
  // lighthouse.js turns the beam's map on only while the beam is round the front
  if (split && beamLight.shadow.autoUpdate) { beamLight.shadow.autoUpdate = false; if (shadowFrame % 2 === 1) beamLight.shadow.needsUpdate = true; }
  shadowFrame++;
}

renderer.setAnimationLoop((ms) => {
  if (idleNow && inputAt < drawnAt && ms - drawnAt < 1000 / IDLE_FPS - 4) { idleSkipped++; adapt.pause?.(); return; }
  drawnAt = ms;
  clock.update(ms);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.getElapsed();

  // Two first-order lags in series: no overshoot, but quick (Robin, 2026-12-04: "feels laggy"; was 1.4/s each).
  lagP.lerp(target, 1 - Math.exp(-dt * 7));
  smoothP.lerp(lagP, 1 - Math.exp(-dt * 7));
  // Drift so slow and small it is hard to be sure it is happening.
  const drift = still ? 0 : 1;
  holder.position.y = Math.sin(t * 0.11) * 0.05 * drift;
  holder.rotation.z = Math.sin(t * 0.07 + 1.3) * 0.005 * drift;
  // Door 24 only (HORROR-CONTRACT.md, "Door 24"): the horror takes hold of the calendar and shakes all of it.
  holder.position.x = 0; holder.rotation.x = 0;
  if (quake.x || quake.y || quake.rz || quake.rx) {
    holder.position.x = quake.x; holder.position.y += quake.y;
    holder.rotation.z += quake.rz; holder.rotation.x = quake.rx;
  }
  // Upright on a phone the box squares up to the door it zooms to, so the room is seen straight on.
  // (D133) the turn to the pointer at 30% of what it was: 0.09 rad yaw and 0.042 pitch at the screen's edge, from 0.3 and 0.14
  const TURN = chosen('D133') ? 0.3 : 1;
  calendar.rotation.y = (REST_YAW + smoothP.x * 0.3 * TURN) * (PORTRAIT ? 1 - focusK * 0.85 : 1) + Math.sin(t * 0.05) * 0.025 * drift;
  calendar.rotation.x = REST_PITCH - smoothP.y * 0.14 * TURN + Math.sin(t * 0.083 + 0.6) * 0.01 * drift;

  // The key light leans against the pointer a little, so light sweeps across the faces.
  key.position.set(-7 - smoothP.x * 3, 9 + smoothP.y * 2, 11);

  // an open door's static horror under the pointer wakes a little and looks at it (doors.js gaze)
  if (mouseOver) { ray.setFromCamera(pointer, camera); director.gaze(ray.ray); } else director.gaze(null);
  director.update(dt);
  updateTorch(dt);
  setReliefTier(pipe.tier);
  // a horror can darken the room round it (day 9's bell, whose own purple light then carries the scene)
  const dark = 1 - 0.75 * director.dim();
  hemi.intensity = 0.95 * DIM * dark; key.intensity = 2.9 * DIM * dark;
  const lit = director.litDay(), lent = director.glow();
  if (lent) {
    // a horror borrowing the lamp (root.userData.glow): moved and recoloured, never a new light
    const g = lent.g, sc = doors.get(lent.day).scale;
    lamp.position.copy(g.at); lent.root.localToWorld(lamp.position); calendar.worldToLocal(lamp.position);
    lamp.color.set(g.colour); lamp.intensity = g.k * sc; lamp.distance = (g.distance ?? 3.2) * sc; lamp.decay = g.decay ?? 1.6;
  } else {
    lamp.color.set(LAMP_COLOUR); lamp.distance = 3.2; lamp.decay = 1.6;
    if (lit) { lamp.position.copy(doors.get(lit.day).lampAt); lamp.intensity = 7 * Math.max(0, (lit.lamp - LAMP_OLD) / (1 - LAMP_OLD)) * doors.get(lit.day).scale; }
    else lamp.intensity = 0;
  }

  // The camera leans in towards an opening door: it starts in the door's held beat, before the
  // swing, comes in evenly over 1.6 s, holds while the horror performs and for a beat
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
    // On mobile portrait, every window except Day 6 (moth/butterfly figure) zooms in 20% less and
    // slowly retreats back while the horror plays. Day 6 keeps its full zoom and hold.
    const mobileGentle = PORTRAIT && lean.day !== 6;
    const peak = mobileGentle ? MOBILE_ZOOM : 1;
    if (lean.out === null) {
      const elapsed = t - lean.at;
      if (elapsed < 1.6) {
        focusK = lean.from + (peak - lean.from) * smoother(elapsed / 1.6);
      } else if (mobileGentle) {
        focusK = peak * (1 - smoother((elapsed - 1.6) / 5.5));
      } else {
        focusK = peak;
      }
    } else if (lean.from <= 1e-4) {
      focusK = 0;
      lean.day = 0;
    } else {
      const wait = mobileGentle ? 0 : 0.4;
      const dur = mobileGentle ? Math.max(0.6, 2.4 * (lean.from / MOBILE_ZOOM)) : 2.4;
      focusK = lean.from * (1 - smoother((t - lean.out - wait) / dur));
      if (focusK === 0 && t - lean.out > wait + dur) lean.day = 0;
    }
    if (lean.day) doors.get(lean.day || a?.day || 1).anchor.getWorldPosition(focusTarget);
  }
  focus.lerp(focusTarget, 1 - Math.exp(-dt * 4));
  // (D101) a horror may draw the camera further in while it performs (root.userData.pull, 0 to 1): day 6's figure.
  // It follows the horror in, and eases back out in about half a second when the horror lets go
  const pullTo = live ? director.runtimeFor(a.day)?.horror?.root.userData.pull || 0 : 0;
  pullK += (pullTo - pullK) * (1 - Math.exp(-dt * (pullTo > pullK ? 8 : 5)));
  // door 24's shake, applied to the holder above. The horror says where each blow puts the calendar (x and y in
  // its door's widths, rz and rx in radians), so the blows are its own and land with what it does. None under
  // reduced motion; once the horror stops being the live door what is left dies away in a fraction of a second
  const quakeTo = live && !REDUCE ? director.runtimeFor(a.day)?.horror?.root.userData.quake : null;
  if (quakeTo) {
    const u = doors.get(a.day).hole.w;
    quake.x = quakeTo.x * u; quake.y = quakeTo.y * u; quake.rz = quakeTo.rz; quake.rx = quakeTo.rx;
  } else for (const k in quake) quake[k] = Math.abs(quake[k]) < 1e-5 ? 0 : quake[k] * Math.exp(-dt * 12);
  // (D112) day 6's stare: the horror shapes it on its own clock; once it stops being the live door (cut by another,
  // frozen, settled) the camera is back in about 0.2 s of real time
  const hold = live ? director.runtimeFor(a.day)?.horror?.root : null;
  // No dolly zoom (and, below, no fisheye) for anyone who asks the browser for reduced motion (#147)
  if (hold?.userData.focus) {
    hold.localToWorld(dollyAt.copy(hold.userData.focus));
    tunR = (hold.userData.focusR || 0) * hold.getWorldScale(tunAt).y;
  }
  if (hold && typeof hold.userData.dolly === 'number') dollyK = REDUCE ? 0 : hold.userData.dolly;
  else dollyK = dollyK < 1e-4 ? 0 : dollyK * Math.exp(-dt * 25);
  // (D113) the screen follows the horror while it is the live door, and is gone in 0.2 s of real time once it is not
  const want = hold?.userData.screen;
  let fxOn = false;
  for (const n in scr) {
    scr[n] = want ? want[n] || 0 : scr[n] < 1e-3 ? 0 : scr[n] * Math.exp(-dt * 30);
    if (REDUCE && (n === 'swirl' || n === 'shake' || n === 'fish')) scr[n] = 0;
    if (scr[n] > 0) fxOn = true;
  }
  if (pipe.fx) {
    const f = pipe.fx, w = performance.now() / 1000;
    f.k.value = fxOn ? 1 : 0;
    f.blur.value = scr.blur; f.swirl.value = scr.swirl; f.noise.value = scr.noise; f.fish.value = scr.fish; f.tunnel.value = scr.tunnel;
    f.time.value = w % 100;
    // a shake of up to about 2% of the screen's height, on two unrelated beats a side
    const sh = 0.012 * scr.shake;
    f.shake.value.set(sh * (Math.sin(w * 37) + 0.6 * Math.sin(w * 61 + 1)), sh * (Math.sin(w * 43 + 2) + 0.6 * Math.sin(w * 71)));
  }
  if (PORTRAIT && lean.day) {
    // On an upright phone a door is a tenth of the screen, so the camera comes right in: close
    // enough that the door, with room round it for anything that reaches out, fills the width.
    const { w, h } = doors.get(lean.day).hole;
    // room for a horror that reaches past its door: day 20 goes 1.1 beyond the edge
    const span = Math.max((w + 2.4) / camera.aspect, h + 2.0);
    const dist = span / 2 / Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2));
    camera.position.copy(CAM_HOME).lerp(focus.clone().setZ(focus.z + dist * (1 - 0.22 * pullK)), focusK);
    lookAt.copy(LOOK_HOME).lerp(focus, focusK);
  } else {
    const pk = Math.min(1, pullK);
    camera.position.copy(CAM_HOME).lerp(focus.clone().setZ(focus.z + CAM_HOME.z * 0.62), focusK * (0.28 + 0.44 * pk));
    lookAt.copy(LOOK_HOME).lerp(focus, focusK * (0.35 + 0.5 * pk));
    // Door 24 only (the one horror that pulls past 1): what it has behind its outer door is a second, smaller door,
    // too small to read from where a pull of 1 leaves the camera, so the part above 1 takes it on in, square to it
    if (pullK > 1 && lean.day) {
      const k = Math.min(1, pullK - 1) * focusK;
      camera.position.lerp(focus.clone().setZ(focus.z + CAM_HOME.z * 0.42), k);
      lookAt.lerp(focus, k);
    }
  }
  // Door 24 only (the one horror with a negative pull): on an upright phone the calendar fills the width, and what
  // comes round its top left corner would be off the screen, so the view slides across to that corner and back a little.
  // On a desk screen the calendar sits mid-frame with less room to its left than the thing is wide, so the view
  // slides the same way, by less. The head stands above the top edge as well, so the view goes up and back too.
  if (pullK < 0 && lean.day) {
    const k = Math.min(1, -pullK * 2.2), dx = (focus.x - lookAt.x) * (PORTRAIT ? 1.15 : 0.42) * k;
    const dy = doors.get(lean.day).hole.h * (PORTRAIT ? 0.45 : 0.55) * k;
    camera.position.x += dx; lookAt.x += dx;
    camera.position.y += dy; lookAt.y += dy;
    camera.position.z *= 1 + (PORTRAIT ? 0.4 : 0.15) * k;
  }
  if (isMobile) {
    const rate = pinching ? 18 : 0.5;
    pinchScale += (pinchGoal - pinchScale) * (1 - Math.exp(-dt * rate));
    if (!pinching && Math.abs(pinchScale - 1) < 1e-3) pinchScale = 1;
    if (pinching || pinchScale !== 1) {
      const off = camera.position.clone().sub(lookAt).multiplyScalar(pinchScale);
      const minOffZ = Math.max(2, PINCH_MIN_Z - lookAt.z);
      const maxOffZ = Math.max(minOffZ, CAM_HOME.z * PINCH_MAX_SCALE - lookAt.z);
      if (off.z < minOffZ && off.z > 1e-4) off.multiplyScalar(minOffZ / off.z);
      else if (off.z > maxOffZ) off.multiplyScalar(maxOffZ / off.z);
      camera.position.copy(lookAt).add(off);
    }
  }
  // (D112) the dolly zoom: the camera moves most of the way in on him while the field of view widens, so he grows a
  // little (the plain zoom in it, 1.8 times at the full) and the room behind him stretches away
  let fov = BASE_FOV;
  if (dollyK > 0) {
    const d0 = camera.position.distanceTo(dollyAt);
    camera.position.lerp(dollyAt, 0.78 * dollyK);
    lookAt.lerp(dollyAt, dollyK);
    const d1 = Math.max(0.3, camera.position.distanceTo(dollyAt));
    fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) * d0 / (d1 * (1 + 0.8 * dollyK))));
  }
  if (fov !== camera.fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.lookAt(lookAt);
  if (pipe.fx && scr.tunnel > 0) {
    // (D127) the window on his place on the screen, a little bigger than he is there: from the middle of him to his
    // head is a third of the window's height
    camera.updateMatrixWorld();
    const dist = Math.max(0.3, tunAt.copy(dollyAt).applyMatrix4(camera.matrixWorldInverse).z * -1);
    tunAt.copy(dollyAt).project(camera);
    pipe.fx.tc.value.set(tunAt.x * 0.5 + 0.5, 0.5 - tunAt.y * 0.5);
    pipe.fx.tw.value = Math.min(0.5, Math.max(0.1, 1.5 * tunR / (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))));
  }

  updateAtmosphere(key, calendar, t, camera);
  world.update(t, camera);
  elders.update(t, dt, pipe.tier);
  const was = idleNow;
  idleNow = resting(performance.now());
  if (idleNow !== was) idleSince = t;
  shadowCadence();
  pipe.render();
  sound?.update(t, dt);

  frames.push(dt);
  if (frames.length < 3) window.__progress?.(0.95 + 0.02 * frames.length);
  if (frames.length === 3) { window.__loaded?.(); markDrawn(); }
  if (frames.length > 600) frames.shift();
  // idle frames are slow on purpose and are no measure of what the machine can do
  if (idleNow) adapt.pause?.(); else adapt(ms);
});

function stats(series) {
  const s = [...series].sort((a, b) => a - b);
  const q = (p) => +(1000 * (s[Math.floor(p * (s.length - 1))] || 0)).toFixed(2);
  return { n: s.length, p50: q(0.5), p95: q(0.95), max: q(1) };
}

// Quality follows the frame time unless ?tier fixes it (render/adapt.js).
const showQuality = () => {
  const b = document.querySelector('#quality');
  if (b) b.textContent = `Quality: ${quality === 'auto' ? `auto (${pipe.tier})` : quality}`;
};
const adapter = makeAdapter(() => pipe.tier, (t) => { pipe.setTier(t); showQuality(); });
const adapt = (ms) => { if (quality === 'auto' && !leanPipe) adapter(ms); };
adapt.pause = adapter.pause;
function setQuality(q) {
  if (!QUALITY.includes(q)) return quality;
  quality = q;
  pipe.setTier(q === 'auto' ? autoTier() : q);
  if (q === 'auto') { localStorage.removeItem(QUALITY_KEY); adapter.pause(); } else localStorage.setItem(QUALITY_KEY, q);
  showQuality();
  return quality;
}

// The debug API: open doors, read state, read frame times.
window.__advent = {
  open: (day) => director.open(day),
  state: () => director.state(),
  tier: (n) => (n ? pipe.setTier(n) : pipe.tier),
  tierLog: () => (quality === 'auto' ? adapter.probe() : null),
  quality: (q) => (q ? setQuality(q) : quality),
  frames: () => stats(frames),
  idle: () => ({ idle: idleNow, fps: IDLE_FPS, since: +idleSince.toFixed(2), skipped: idleSkipped }),
  backend: () => (renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2'),
  // (D112, D113) what a horror is doing to the camera and the screen this frame
  fx: () => ({ k: pipe.fx?.k.value ?? 0, ...scr, dolly: +dollyK.toFixed(4), fov: +camera.fov.toFixed(2) }),
  zoom: () => ({
    mobile: isMobile, portrait: PORTRAIT, leanDay: lean.day, focusK: +focusK.toFixed(4),
    pinching, pinchScale: +pinchScale.toFixed(4), camZ: +camera.position.z.toFixed(3),
    homeZ: +CAM_HOME.z.toFixed(3), minZ: +PINCH_MIN_Z.toFixed(3), maxZ: +(CAM_HOME.z * PINCH_MAX_SCALE).toFixed(3),
  }),
  pipe, scene, camera, doors, director, lights: { key, hemi, beam: beamLight, lamp }, camHome: CAM_HOME, lookHome: LOOK_HOME,
};

Object.assign(window.__advent.lights, { torch });
window.__advent.torchParams = TORCH;

if (params.has('day')) {
  const n = +params.get('day');
  if (n >= 1 && n <= 24) director.open(n);
}
// Open all: every door that can open, straight into its static form, nothing animated. Reset: close them all.
{
  const bar = document.querySelector('#state');
  document.querySelector('#openall').addEventListener('click', async () => {
    for (let d = 1; d <= 24; d++) if (allowed(d) && !director.opened.has(d)) await director.open(d, { instant: true });
    updateCount();
  });
  document.querySelector('#reset').addEventListener('click', () => {
    localStorage.removeItem('liminal-advent:opened');
    const u = new URL(location.href);
    for (const k of ['reset', 'day']) u.searchParams.delete(k);
    location.replace(u);
  });
  const qb = document.querySelector('#quality');
  if (chosen('D56') && !tierParam) {
    qb.hidden = false;
    showQuality();
    qb.addEventListener('click', () => setQuality(QUALITY[(QUALITY.indexOf(quality) + 1) % QUALITY.length]));
  }
  bar.hidden = false;
}
document.body.classList.add('ready');

// Sound, after the scene: it starts on the first press (audio/sound.js, docs/SOUND.md).
import('./audio/sound.js').then((m) => {
  sound = m.makeSound({ director, doors, camera, elders, params, button: document.querySelector('#sound') });
  window.__advent.sound = sound;
}).catch((e) => console.warn('sound not loaded', e));
