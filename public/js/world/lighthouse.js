/* The lighthouse far out past the calendar, and its light: where the island sits, which way the
 * beams point, how the light turns, and the places it shows.
 *
 * Placement: the island is put where it can be seen whole beside the calendar for the window's
 * shape (further off when the gap is narrow), or for a portrait screen behind the calendar with
 * the top of the tower showing over it. The beams dip by exactly the angle down to the camera, so
 * each one sweeps through the viewer.
 *
 * Timing: two opposite beams, a turn every 18 s, so one comes round every 9 s. Every fourth pass
 * the turn hesitates (it slows to a stop for a couple of seconds, then hurries) and still arrives
 * on the 9 s beat. As a beam points at the camera the lantern glares for most of a second.
 *
 * beamAir: the beams as lit air, per pixel in closed form from the view ray and scene depth.
 * beamLit: how far a world point sits inside a beam, for the sea and the fog it lights.
 * beamOnCloud: the soft lit wedge where a beam runs along the underside of the cloud.
 * beamLight: a spot light that stands in for the beam on the calendar, timed to the beam passing
 * the camera. The real beam would cross the box in a few hundredths of a second, from behind; the
 * stand-in is 60 units off in front, so its wash slides over the box in about a second, with
 * shadows.
 *
 * Reduced motion: the turn runs at a third of the speed, without the hesitation or the glare. */
import * as THREE from 'three/webgpu';
import { uniform, Fn, vec3, float, max, min, smoothstep, exp, cos, sin, length, normalize, dot, abs } from 'three/tsl';
import { BOX_W, BOX_H } from '../calendar/layout.js';

export const SEA_Y = -7.5;
export const CLOUD_Y = 68;
export const TOWER_H = 48.75;       // island top to the middle of the lantern
export const PASS = 9;              // seconds between one beam and the next
export const ISLAND_HALF = 42;      // half the island's width, outlying rocks included
export const LEAN = -0.026;         // the tower leans about a degree and a half, away from the calendar
export const ISLAND = new THREE.Vector3();
export const LAMP = new THREE.Vector3();
const FOV = 26, CAM_Y = 1;

export const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const lampU = uniform(new THREE.Vector3());
export const beamAz = uniform(0);       // radians about +y; 0 points at -z
export const dipU = uniform(0.05);      // how far the beams point down
export const lampTime = uniform(0);
export const glareU = uniform(0);       // 0..1, the lantern glaring at the viewer
export const islandYaw = uniform(0);    // the island's local +z turned to face the camera
export const islandHaze = uniform(0.001);
export const beamFall = uniform(0.0028);
export const place = { dist: 800, camZ: 20, faceAz: 0, yaw: 0 };

const camZFor = (aspect) => {
  const needW = (BOX_W + 2.4) / aspect, needH = BOX_H + 2.2;
  return Math.max(needW, needH) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
};

/** Put the island where it reads whole for this window shape. Mutates ISLAND and LAMP in place. */
export function placeIsland(aspect = innerWidth / innerHeight) {
  const camZ = camZFor(aspect);
  const th = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * aspect;
  let tx, d;
  if (aspect >= 1.1) {
    const left = (BOX_W / 2) / camZ + 0.014, right = th - 0.012;
    const span = right - left;
    d = THREE.MathUtils.clamp((2 * ISLAND_HALF) / Math.max(span, 1e-3), 460, 1150);
    tx = span * d >= 2 * ISLAND_HALF ? (left + right) / 2 : right - ISLAND_HALF / d;
  } else {
    d = 430; tx = 0.03;
  }
  ISLAND.set(tx * d, SEA_Y + 9, camZ - d);
  // the island's local +z faces the camera; the tower leans in its local x
  const yaw = Math.atan2(-ISLAND.x, camZ - ISLAND.z);
  place.yaw = islandYaw.value = yaw;
  const lx = -TOWER_H * Math.sin(LEAN);
  LAMP.set(ISLAND.x + lx * Math.cos(yaw), ISLAND.y + TOWER_H * Math.cos(LEAN), ISLAND.z - lx * Math.sin(yaw));
  lampU.value.copy(LAMP);
  const dx = -LAMP.x, dz = camZ - LAMP.z;
  place.faceAz = Math.atan2(dx, -dz);
  dipU.value = Math.atan2(LAMP.y - CAM_Y, Math.hypot(dx, dz));
  islandHaze.value = 0.5 / d;
  beamFall.value = 1.2 / d;
  place.dist = d; place.camZ = camZ;
}
placeIsland(typeof innerWidth === 'number' ? innerWidth / innerHeight : 1.6);
if (typeof addEventListener === 'function') addEventListener('resize', () => placeIsland());

/** Unit direction of beam i (0 or 1). */
export const beamDir = (i) => {
  const a = beamAz.add(i * Math.PI);
  return normalize(vec3(sin(a), dipU.negate(), cos(a).negate()));
};

/** How squarely the nearer beam points at world point p: 1 dead on, falling to 0 by ~25 degrees. */
export const facing = Fn(([p]) => {
  const to = normalize(p.sub(lampU).mul(vec3(1, 0, 1)));
  const f0 = dot(to, normalize(beamDir(0).mul(vec3(1, 0, 1))));
  const f1 = dot(to, normalize(beamDir(1).mul(vec3(1, 0, 1))));
  return smoothstep(0.9, 1.0, max(f0, f1));
});

/** In-scattered beam light along a view ray from o, unit direction v, to distance tMax. */
export const beamAir = Fn(([o, v, tMax]) => {
  const total = float(0).toVar();
  for (const i of [0, 1]) {
    const b = beamDir(i);
    const w0 = o.sub(lampU);
    const bb = dot(v, b), d = dot(v, w0), e = dot(b, w0);
    const den = max(float(1).sub(bb.mul(bb)), 1e-4);
    const t = bb.mul(e).sub(d).div(den);
    const s = e.sub(bb.mul(d)).div(den);
    const sc = max(s, 1);
    const gap = length(w0.add(v.mul(t)).sub(b.mul(s)));
    const r = sc.mul(0.045).add(2.2);                   // the beam widens as it goes
    const q2 = gap.div(r).pow(2);
    const shape = exp(q2.mul(-9)).mul(0.6).add(exp(q2.mul(-2.2)).mul(0.4));
    // path length through the beam grows as the ray runs along it; capped at the glare
    const along = min(float(1).div(max(den.sqrt(), 0.05)), 14);
    const vis = smoothstep(0, 4, t).mul(float(1).sub(smoothstep(tMax.sub(2), tMax, t)));
    const fall = exp(sc.mul(beamFall).negate()).mul(smoothstep(0, 30, s));
    // the part inside the cloud is hidden: it fades as the beam rises into the cloud base
    const y = o.y.add(v.y.mul(t));
    const below = float(1).sub(smoothstep(CLOUD_Y - 6, CLOUD_Y, y));
    total.addAssign(shape.mul(along).mul(vis).mul(fall).mul(below).mul(s.greaterThan(0).select(1, 0)));
  }
  return total;
});

/** How much beam light reaches world point p: 0 outside both beams. */
export const beamLit = Fn(([p]) => {
  const total = float(0).toVar();
  for (const i of [0, 1]) {
    const b = beamDir(i);
    const w = p.sub(lampU);
    const s = dot(w, b);
    const gap = length(w.sub(b.mul(s)));
    const r = max(s, 1).mul(0.06).add(3);
    const q2 = gap.div(r).pow(2);
    const fall = exp(max(s, 0).mul(beamFall).negate()).mul(smoothstep(0, 30, s));
    total.addAssign(exp(q2.mul(-2.5)).mul(fall));
  }
  return total;
});

/** Lit wedge on the cloud underside at world point p, 0..1. */
export const beamOnCloud = Fn(([p]) => {
  const rel = p.sub(lampU).mul(vec3(1, 0, 1));
  const dist = length(rel).max(1e-3);
  const dir = rel.div(dist);
  const lit = float(0).toVar();
  for (const i of [0, 1]) {
    const b = normalize(beamDir(i).mul(vec3(1, 0, 1)));
    const c = dot(dir, b);
    const halfW = float(3).add(dist.mul(0.05)).div(dist);   // angular half width, from the beam radius
    const off = float(1).sub(c).mul(2).max(0).sqrt();       // chord, ~ angle; c rounds past 1 dead on the beam
    const x = off.div(halfW);
    const core = exp(x.mul(x).mul(-6));
    const sheath = exp(x.mul(x).mul(-1.5));
    const reach = exp(dist.mul(beamFall).mul(-1.25));
    lit.assign(max(lit, core.mul(0.6).add(sheath.mul(0.4)).mul(reach).mul(c.greaterThan(0).select(1, 0))));
  }
  return lit;
});

/** Glow round the lamp by angular distance from it, for the sky and anything hazed: a tight
 * bright core in a wide dim bloom of wet air, swelling as a beam comes round, and at the glare a
 * hot core, a wide bloom and a faint level streak. */
export const lampHalo = Fn(([o, v]) => {
  const to = normalize(lampU.sub(o));
  const a = float(1).sub(dot(v, to)).mul(2).max(0).sqrt();  // angle, radians
  const pulse = facing(o).mul(1.1).add(0.3);
  const base = exp(a.mul(-260)).mul(0.9).add(exp(a.mul(-45)).mul(0.14)).add(exp(a.mul(-12)).mul(0.03)).mul(pulse);
  const dy = abs(v.y.sub(to.y));
  // the glare: a hot core (past white on an HDR screen), a tight bloom in the fog round it, a faint
  // wide lift and a horizontal streak; the wide terms kept low so it reads as light, not as a wash
  const glare = exp(a.mul(-90)).mul(4.5).add(exp(a.mul(-14)).mul(0.18)).add(exp(a.mul(-3)).mul(0.012))
    .add(exp(dy.mul(-500)).mul(exp(a.mul(-4))).mul(0.45));
  return base.add(glare.mul(glareU));
});

// The turn, as progress in seconds: linear, except every fourth pass, which slows to a stop a
// second after the last beam went by, holds, and then hurries to arrive on the beat.
const N = 900;
const WARP = (() => {
  const du = PASS / N, w = new Float32Array(N + 1);
  const ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const hold = (u) => ss((u - 1.0) / 0.6) * ss((3.6 - u) / 0.6);
  const hurry = (u) => (u > 3.8 && u < 8.4 ? Math.sin(Math.PI * (u - 3.8) / 4.6) ** 2 : 0);
  let H = 0, C = 0;
  for (let i = 0; i < N; i++) { const u = (i + 0.5) * du; H += hold(u) * du; C += hurry(u) * du; }
  let p = 0;
  for (let i = 0; i < N; i++) { const u = (i + 0.5) * du; p += (1 - hold(u) + (H / C) * hurry(u)) * du; w[i + 1] = p; }
  for (let i = 0; i <= N; i++) w[i] *= PASS / p;
  return w;
})();
// The passes are centred on the camera: u=0 is a beam pointing at the viewer.
function progress(t) {
  const k = Math.floor(t / PASS), u = t - k * PASS;
  if (reduceMotion || ((k % 4) + 4) % 4 !== 3) return t;
  const f = (u / PASS) * N, i = Math.min(N - 1, Math.floor(f));
  return k * PASS + WARP[i] + (WARP[i + 1] - WARP[i]) * (f - i);
}

/** Nearer beam's horizontal angle from the direction lamp to p, wrapped to -pi/2..pi/2. */
function offAz(p) {
  const to = Math.atan2(p.x - LAMP.x, -(p.z - LAMP.z));
  let d = (beamAz.value - to) % Math.PI;
  if (d > Math.PI / 2) d -= Math.PI;
  if (d < -Math.PI / 2) d += Math.PI;
  return { d, to };
}

// The stand-in for the beam on the calendar.
export const beamLight = new THREE.SpotLight('#EFE8C2', 0, 0, 0.12, 0.8, 0);
beamLight.name = 'beamLight';
beamLight.castShadow = true;
beamLight.shadow.mapSize.set(1024, 1024);
beamLight.shadow.bias = -0.0006;
beamLight.shadow.normalBias = 0.02;
beamLight.shadow.camera.near = 40;
beamLight.shadow.camera.far = 80;
export const beamLightOpts = { intensity: 3, pivot: 60 };
const _o = new THREE.Vector3(), _dir = new THREE.Vector3();

function updateBeamLight() {
  const { d } = offAz(_o.set(0, 0, 0));
  // The lamp is behind the calendar, so a true beam would light its back. The stand-in stands in
  // front, high on the lamp's side, and its wash moves across the box the way the beam moves
  // across the screen (right to left), at half the beam's speed so it reads.
  const R = beamLightOpts.pivot;
  beamLight.position.copy(_dir.set(Math.sign(LAMP.x || 1) * 0.5, 0.45, 1).normalize()).multiplyScalar(R);
  beamLight.target.position.set(-d * 30, -0.1, 0);
  beamLight.target.updateMatrixWorld();
  const on = Math.abs(d) < 0.45;
  beamLight.intensity = on ? beamLightOpts.intensity * (reduceMotion ? 0.6 : 1) : 0;
  beamLight.shadow.autoUpdate = on;   // no shadow pass while the beam is round the back
}

// Debug: window.__lighthouse.at(s) holds the turn at s seconds (0, 9, 18... a beam at the viewer);
// .at(null) lets it run.
const dbg = { at: null };
if (typeof window !== 'undefined') window.__lighthouse = { at: (s) => { dbg.at = s; }, place, glare: () => glareU.value, light: () => beamLight.intensity };

export function updateLighthouse(t, camera) {
  lampTime.value = t;
  const tb = dbg.at ?? t;
  beamAz.value = place.faceAz + (Math.PI * progress(reduceMotion ? tb / 3 : tb)) / PASS;
  const cam = camera ? camera.position : _o.set(0, CAM_Y, place.camZ);
  const { d } = offAz(cam);
  glareU.value = reduceMotion ? 0 : Math.exp(-((d / 0.1) ** 2));
  updateBeamLight();
}

/** CPU twin of facing(), for anything lit on the CPU side. */
export function facingAt(p) {
  const { d } = offAz(p);
  const x = Math.min(1, Math.max(0, (Math.cos(d) - 0.9) / 0.1));
  return x * x * (3 - 2 * x);
}
