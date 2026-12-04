/* The elders: far out past the lighthouse, a towering bank of storm cloud along the horizon, and
 * now and then a huge slow light deep inside it, like lightning that will not go out. It swells for
 * a second or two, lingers, and fades. Against it, for as long as it lasts, things stand in the
 * cloud: a hunched colossus with too small a head, a figure crowned with long tendrils, a tall thin
 * one with too many joints, a vast branching shape over everything. Dark, soft, still. Between one
 * light and the next they have moved, a little.
 *
 * One draw: the inside of a cylinder round the camera, 2200 units out, transparent, depthless, so
 * the calendar, the lighthouse and the island stand in front of it and SSGI never sees it. All of
 * it is worked out in degrees of azimuth (u) and elevation (v) from the camera's home: the bank's
 * top edge and billows are noise, the light is two soft lobes (two pulses can overlap), and the
 * figures are a blurred mask drawn on a 2D canvas, redrawn only while the sky is dark, warped by
 * the cloud noise and half hidden by the front layer of cloud. Below the horizon the same light
 * lies on the far sea as a faint broken reflection.
 *
 * For the sea and fog: `glow` (THREE.Color, the light's colour times its strength this frame),
 * `strength` (0..1), `azimuth` (radians, atan2(x, -z) from the camera home, of the strongest
 * light), and the same as TSL uniforms, `eldersGlow` and `eldersAz`.
 *
 * ?elders=off leaves it out, ?elders=pulse lights it at once and every 9 s after, ?elders=show
 * lights the whole bank steadily (for placing the figures). prefers-reduced-motion: no pulses, a
 * slow steady glow. Debug: window.__elders.pulse(site, colour), .freeze(level), .draw(). */
import * as THREE from 'three/webgpu';
import {
  uniform, Fn, vec2, vec3, float, max, abs, smoothstep, exp, atan, length, mix, select, texture, positionWorld,
  mx_noise_float, color, clamp,
} from 'three/tsl';
import { SEA_Y } from './lighthouse.js';

const DEG = 180 / Math.PI;
const O = new THREE.Vector3(0, 1, 26);   // the camera's home; the figures are placed in angles from here
const R = 2200;

// the mask canvas, in degrees
const U0 = -32, U1 = 32, V0 = -1.5, V1 = 14.5;   // canvas top row is V1
const CW = 1536, CH = 384;

// palette: sickly, faded, within the scene's own range
const COLOURS = ['#A497C9', '#8C9A7A', '#D6CEB6'].map((h) => new THREE.Color(h));

// where the light comes from: u, v, and the lobe's half-sizes, in degrees; weight
const SITES = [
  { u: -14.8, v: 4.6, ru: 4.5, rv: 3.6, w: 3 }, // the colossus
  { u: 14.9, v: 5.6, ru: 3.2, rv: 4.2, w: 2 },  // the thin one, right of the calendar
  { u: 19.4, v: 6.2, ru: 4.2, rv: 4.2, w: 2 },  // the crowned one, beyond the lighthouse
  { u: -1.5, v: 7.4, ru: 13, rv: 3.5, w: 2 },   // the branching shape, over the calendar
  { u: 27, v: 3.2, ru: 8, rv: 4, w: 1 },        // further out, for wide screens
  { u: -30, v: 3.2, ru: 8, rv: 4, w: 1 },
];

export const eldersGlow = uniform(new THREE.Color(0, 0, 0));
export const eldersAz = uniform(0);

/** Small seeded PRNG. */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- the figures, on a canvas

/** A limb through joints [[u, v], ...], tapering from w0 to w1, knotted at each joint. */
function limb(ctx, pts, w0, w1, knot = 1.25) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    const w = w0 + (w1 - w0) * (i / Math.max(1, pts.length - 2));
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[i][0], pts[i][1]);
    ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
    ctx.stroke();
    if (i > 0 && knot > 1) { ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], (w * knot) / 2, 0, Math.PI * 2); ctx.fill(); }
  }
}

function blob(ctx, u, v, ru, rv, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(u, v, ru, rv, rot, 0, Math.PI * 2);
  ctx.fill();
}

/** A curling tendril from (u, v) at angle a (radians from +v, clockwise), length len. */
function tendril(ctx, u, v, a, len, curl, w0) {
  const pts = [[u, v]];
  const n = 14;
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    a += curl * (0.4 + k * 1.6) / n;
    u += Math.sin(a) * len / n;
    v += Math.cos(a) * len / n;
    pts.push([u, v]);
  }
  limb(ctx, pts, w0, w0 * 0.12, 1);
}

/** The hunched colossus, in profile, facing out along the horizon: a great back, a head too small
 * on a neck that juts forward, one long arm hanging clear of the body into the sea. Its head turns
 * between pulses. */
function colossus(ctx, t, still) {
  const u0 = -15.2;
  const pose = still || !Number.isFinite(t) ? 0 : ((Math.floor(t / 23) % 4) + 4) % 4;
  blob(ctx, u0 + 0.7, 4.3, 2.2, 2.5, 0.35);           // the back, the hump high and behind
  blob(ctx, u0 + 1.7, 2.6, 1.7, 2.1, 0.3);           // haunch
  blob(ctx, u0 - 0.9, 4.4, 1.2, 1.0, -0.3);           // shoulders, forward
  const heads = [
    { neck: [u0 - 2.6, 4.3], head: [u0 - 3.05, 4.05], r: [0.34, 0.26], rot: 0.35 },   // looking out along the horizon
    { neck: [u0 - 2.5, 4.5], head: [u0 - 2.85, 4.6], r: [0.27, 0.31], rot: 0 },       // turned towards us
    { neck: [u0 - 2.6, 4.7], head: [u0 - 3.05, 5.15], r: [0.32, 0.26], rot: -0.6 },   // raised, listening
    { neck: [u0 - 2.5, 4.1], head: [u0 - 2.85, 3.6], r: [0.3, 0.26], rot: 0.8 },      // bowed
  ][pose];
  limb(ctx, [[u0 - 1.6, 4.7], heads.neck, heads.head], 0.5, 0.3, 1);
  blob(ctx, heads.head[0], heads.head[1], heads.r[0], heads.r[1], heads.rot);
  // the near arm, hanging forward and clear of the body, knuckles in the sea
  limb(ctx, [[u0 - 1.2, 4.2], [u0 - 2.3, 2.6], [u0 - 2.0, 0.9], [u0 - 2.45, -1.2]], 0.62, 0.42, 1.25);
  limb(ctx, [[u0 - 2.45, -0.2], [u0 - 2.8, -1.4]], 0.22, 0.12, 1);
  // the far arm, behind, like a third leg
  limb(ctx, [[u0 + 0.1, 3.0], [u0 - 0.7, 1.2], [u0 - 0.4, -1.4]], 0.5, 0.36, 1.2);
}

/** The crowned one: a narrow cowled body beyond the lighthouse, and a crown of long slow tendrils
 * that rise, arc outward and fall away, reaching a little further each time. */
function crowned(ctx, t, still) {
  const u0 = 19.3;
  ctx.beginPath();
  ctx.moveTo(u0 - 1.5, -1.5);
  ctx.bezierCurveTo(u0 - 1.3, 1.5, u0 - 1.0, 3.8, u0 - 0.75, 5.0);
  ctx.quadraticCurveTo(u0, 5.35, u0 + 0.75, 5.0);
  ctx.bezierCurveTo(u0 + 1.0, 3.8, u0 + 1.3, 1.5, u0 + 1.5, -1.5);
  ctx.closePath();
  ctx.fill();
  blob(ctx, u0, 5.45, 0.5, 0.38, 0);
  const r = rng(77);
  const grow = still ? 1 : 1 + 0.2 * (1 - Math.exp(-t / 240));
  for (let i = 0; i < 11; i++) {
    const side = i / 10 - 0.5;
    const a = side * 1.9 + (r() - 0.5) * 0.3;                 // from upright, spreading
    const len = (3.2 + r() * 3.6) * grow;
    // each rises, then arcs outward and droops: curl away from the middle
    const curl = side * 3.6 + (side >= 0 ? 0.7 : -0.7) * (0.6 + r()) + (still ? 0 : Math.sin(t * 0.005 + i * 1.7) * 0.35);
    tendril(ctx, u0 + side * 0.8, 5.6 + Math.cos(side * 2.5) * 0.15, a, len, curl, 0.2 + r() * 0.07);
  }
}

/** The tall thin one, too many joints; it has come a little closer every time you look. */
function thin(ctx, t, still) {
  const u0 = 14.75;
  const near = still ? 1 : 1 + 0.18 * (1 - Math.exp(-t / 300));
  const j = (n) => (still ? 0 : Math.sin(t * 0.004 + n) * 0.07);
  ctx.save();
  ctx.translate(u0, -1.3);
  ctx.scale(near, near);
  ctx.translate(-u0, 1.3);
  const hip = [u0, 4.3], neck = [u0 - 0.2, 7.9];
  limb(ctx, [hip, [u0 + 0.12, 5.5], [u0 - 0.05, 6.8], neck], 0.34, 0.24, 1.3);
  blob(ctx, u0 - 0.32, 8.4, 0.2, 0.36, 0.3);
  // legs, each bent four times
  limb(ctx, [hip, [u0 - 0.6 + j(1), 3.3], [u0 - 0.2, 2.2 + j(2)], [u0 - 0.8, 1.1], [u0 - 0.45, 0.0], [u0 - 0.7, -1.4]], 0.24, 0.16, 1.6);
  limb(ctx, [hip, [u0 + 0.5, 3.45 + j(3)], [u0 + 0.15, 2.4], [u0 + 0.7 + j(4), 1.35], [u0 + 0.35, 0.2], [u0 + 0.6, -1.4]], 0.24, 0.16, 1.6);
  // one arm hanging nearly to the sea, jointed five times, long fingers
  const arm = [[u0 - 0.15, 7.6], [u0 + 0.6, 6.8 + j(5)], [u0 + 0.35, 5.6], [u0 + 0.95 + j(6), 4.6], [u0 + 0.7, 3.4], [u0 + 1.15, 2.3]];
  limb(ctx, arm, 0.19, 0.12, 1.7);
  for (const d of [-0.35, 0, 0.3]) limb(ctx, [[u0 + 1.15, 2.3], [u0 + 1.15 + d * 0.5, 1.5], [u0 + 1.1 + d, 0.6]], 0.07, 0.04, 1);
  // the other raised, folded back over the head
  limb(ctx, [[u0 - 0.25, 7.6], [u0 - 0.9, 8.3 + j(7)], [u0 - 1.15, 7.4], [u0 - 1.75 + j(8), 8.1], [u0 - 2.0, 7.0], [u0 - 2.6, 7.5]], 0.18, 0.11, 1.7);
  ctx.restore();
}

/** The branching shape: it hangs out of the cloud over the calendar and divides as it comes down,
 * in straight knotted lengths at wrong angles, the long thin ends dropping towards the sea, a few
 * turning back up. Only the upper part shows above the box; its ends come out at either side. */
function branching(ctx, t, still) {
  const r = rng(90210);
  const creep = still ? 0 : t;
  const grow = (x, y, a, len, w, depth) => {
    a += Math.sin(creep * 0.003 + depth * 1.3 + x) * 0.05;
    // the thinner it gets, the more it hangs
    const hang = (1 - Math.min(1, w / 0.5)) * (Math.PI - a) * 0.3;
    const mid = [x + Math.sin(a) * len * 0.55, y + Math.cos(a) * len * 0.55];
    const a2 = a + hang + (r() - 0.5) * 0.4;
    const end = [mid[0] + Math.sin(a2) * len * 0.45, mid[1] + Math.cos(a2) * len * 0.45];
    limb(ctx, [[x, y], mid, end], w, w * 0.72, 1.5);
    if (depth === 0 || w < 0.04 || end[1] < -1.5) return;
    const n = r() < 0.4 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      let da = (i - (n - 1) / 2) * (0.8 + r() * 0.9) + (r() - 0.5) * 0.5;
      if (r() < 0.12) da += (da < 0 ? -1 : 1) * 1.4;   // a limb that turns back up: wrong
      grow(end[0], end[1], a2 + da, len * (0.66 + r() * 0.24), w * (0.56 + r() * 0.14), depth - 1);
    }
  };
  grow(-1.2, 16, Math.PI - 0.08, 3.6, 1.3, 7);
}

function drawFigures(canvas, blurred, t, still) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, CW, CH);
  // degrees, v up
  const sx = CW / (U1 - U0), sy = CH / (V1 - V0);
  ctx.setTransform(sx, 0, 0, -sy, -U0 * sx, V1 * sy);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  branching(ctx, t, still);
  colossus(ctx, t, still);
  thin(ctx, t, still);
  crowned(ctx, t, still);
  // soften: the cloud diffuses every edge
  const b = blurred.getContext('2d');
  b.filter = `blur(${Math.max(1, Math.round(sx * 0.11))}px)`;
  b.fillStyle = '#000';
  b.fillRect(0, 0, CW, CH);
  b.drawImage(canvas, 0, 0);
  b.filter = 'none';
}

// ---------------------------------------------------------------- the pulses

/** Envelope of one pulse at time since its start: an optional dim flicker first, a swell over
 * rise, a lingering hold that breathes, then a slow fade. */
function envelope(p, t) {
  const x = t - p.t0;
  if (x < 0) return 0;
  let e;
  if (x < p.rise) { const k = x / p.rise; e = k * k * (3 - 2 * k); }
  else if (x < p.rise + p.hold) e = 1;
  else e = Math.exp(-(x - p.rise - p.hold) * (3 / p.fade));
  const breathe = 0.86 + 0.08 * Math.sin(x * 2.1 + p.seed) + 0.06 * Math.sin(x * 4.7 + p.seed * 2);
  const pre = p.pre ? 0.35 * Math.exp(-(((x - 0.25) / 0.12) ** 2)) : 0;
  return Math.max(e * breathe, pre * (x < p.rise * 0.6 ? 1 : 0));
}

function makeMaterial(sil, slots, time, quality) {
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.BackSide });
  mat.premultipliedAlpha = true;

  const rel = positionWorld.sub(vec3(O.x, O.y, O.z));
  const u = atan(rel.x, rel.z.negate()).mul(DEG);
  const v = atan(rel.y, length(rel.xz)).mul(DEG);
  const va = abs(v);

  // the bank: a ragged top edge, towers along it, billows inside
  const T = time;
  let topN = mx_noise_float(vec3(u.mul(0.085), 3.1, T.mul(0.004))).mul(2.8);
  if (quality > 0) topN = topN.add(mx_noise_float(vec3(u.mul(0.31), 8.7, T.mul(0.006))).mul(1.1));
  const top = topN.add(5.6);
  const p = vec3(u.mul(0.22).add(T.mul(0.03)), va.mul(0.42), T.mul(0.012));
  const n1 = mx_noise_float(p);
  const n2 = mx_noise_float(p.mul(2.3).add(5.1));
  const n3 = quality > 1 ? mx_noise_float(p.mul(5.3).add(11.3)) : n1.mul(-0.6);
  const billow = n1.mul(0.6).add(n2.mul(0.3)).add(n3.mul(0.15));
  const edge = top.add(billow.mul(2.4));
  const cover = smoothstep(edge.add(0.7), edge.sub(1.6), v);
  const baseK = smoothstep(-0.3, 1.1, v);
  const A = cover.mul(baseK).mul(0.72);

  // the light: two soft lobes, and a wide lift of the haze along the horizon; at |v| so that below
  // the horizon it is the reflection
  const lobe = (pos, col) => {
    const du = u.sub(pos.x).div(pos.z), dv = va.sub(pos.y).div(pos.w);
    const core = exp(du.mul(du).add(dv.mul(dv)).negate());
    const dw = u.sub(pos.x).div(pos.z.mul(3.2));
    const wide = exp(dw.mul(dw).negate()).mul(exp(max(va.sub(1), 0).mul(-0.16)));
    return col.mul(core.add(wide.mul(0.22)));
  };
  const L = lobe(slots[0].pos, slots[0].col).add(lobe(slots[1].pos, slots[1].col));

  // the figures: the mask warped by the cloud, its feet lost in the haze at the horizon
  const warp = vec2(n2, n3).mul(0.16);
  const suv = vec2(u.add(warp.x).sub(U0).div(U1 - U0), float(V1).sub(v.add(warp.y)).div(V1 - V0));
  const inside = suv.x.greaterThan(0).and(suv.x.lessThan(1)).and(suv.y.greaterThan(0)).select(1, 0);
  const m = texture(sil, suv).r.mul(inside).mul(smoothstep(-0.4, 1.3, v)).mul(0.95);

  // lit from inside: the thin parts of the cloud glow, the edges more; above the bank the air glows
  const dens = clamp(billow.mul(0.8).add(0.55).add(top.sub(v).mul(0.05)), 0, 1.4);
  const thinK = exp(dens.mul(-2.2));
  const rim = smoothstep(edge.sub(2.2), edge, v).mul(0.55);
  const lit = mix(L.mul(0.32), L.mul(thinK.mul(0.95).add(0.25).add(rim)), cover);
  const behind = lit.mul(float(1).sub(m));
  // a front layer of cloud, thicker low down, in front of the figures and only dimly lit
  const front = smoothstep(0.05, 0.75, n1.mul(0.7).sub(n2.mul(0.45)).add(float(2.6).sub(v).mul(0.13))).mul(cover);
  const glow = mix(behind, L.mul(0.12), front.mul(0.4));

  const BANK = color('#15151B');
  const above = BANK.mul(A).add(glow);

  // below the horizon: the light on the far sea, broken into streaks by the swell
  const streak = mx_noise_float(vec3(u.mul(0.55), v.mul(9), T.mul(0.35))).mul(0.5).add(0.5);
  const refl = L.mul(smoothstep(0.35, 0.85, streak).mul(0.7).add(0.15)).mul(exp(v.mul(1.5))).mul(0.16);
  const under = v.lessThan(-0.15);

  mat.colorNode = select(under, refl, above);
  mat.opacityNode = select(under, float(0), A);
  return mat;
}

export function buildElders() {
  const params = new URLSearchParams(location.search);
  const mode = params.get('elders') || '';
  const group = new THREE.Group();
  group.name = 'elders';
  const glow = new THREE.Color(0, 0, 0);
  const api = { group, glow, strength: 0, azimuth: 0, update() {}, setTier() {} };
  if (mode === 'off') return api;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.width = CW; canvas.height = CH;
  const blurred = document.createElement('canvas');
  blurred.width = CW; blurred.height = CH;
  const sil = new THREE.CanvasTexture(blurred);
  sil.flipY = false;
  sil.generateMipmaps = false;
  sil.minFilter = THREE.LinearFilter;
  sil.wrapS = sil.wrapT = THREE.ClampToEdgeWrapping;

  const time = uniform(0);
  const slots = [0, 1].map(() => ({ pos: uniform(new THREE.Vector4(0, 4, 6, 4)), col: uniform(new THREE.Color(0, 0, 0)), p: null }));
  const mats = { 2: makeMaterial(sil, slots, time, 2), 1: makeMaterial(sil, slots, time, 1), 0: makeMaterial(sil, slots, time, 0) };

  const top = R * Math.tan(THREE.MathUtils.degToRad(30)), bottom = R * Math.tan(THREE.MathUtils.degToRad(-5));
  const geo = new THREE.CylinderGeometry(R, R, top - bottom, 64, 1, true, Math.PI - 1.35, 2.7);
  const mesh = new THREE.Mesh(geo, mats[2]);
  mesh.position.set(O.x, O.y + (top + bottom) / 2, O.z);
  mesh.renderOrder = 11;
  mesh.frustumCulled = false;
  mesh.name = 'elder-bank';
  group.add(mesh);

  const rand = Math.random;
  let next = mode === 'pulse' ? 0.6 : mode === 'manual' ? Infinity : 4 + rand() * 6;
  let lastSite = -1, drawnAt = -1e9, frozen = null;
  const pick = () => {
    const pool = SITES.map((s, i) => ({ s, i })).filter((x) => x.i !== lastSite);
    let k = rand() * pool.reduce((a, x) => a + x.s.w, 0);
    for (const x of pool) { k -= x.s.w; if (k <= 0) return x.i; }
    return pool[0].i;
  };
  function pulse(site = pick(), colour = Math.floor(rand() * COLOURS.length), at = time.value) {
    const s = SITES[site];
    lastSite = site;
    const p = {
      site, u: s.u + (rand() - 0.5) * 3, v: s.v + (rand() - 0.5) * 1.2, ru: s.ru * (0.85 + rand() * 0.3), rv: s.rv,
      col: COLOURS[colour], amp: 1.3 * (0.8 + rand() * 0.35), drift: (rand() - 0.5) * 0.25,
      t0: at, rise: 1 + rand(), hold: 2 + rand() * 2, fade: 3.5 + rand() * 2.5, pre: rand() < 0.5, seed: rand() * 10,
    };
    // into the free slot, or the one nearest its end
    const slot = slots.reduce((a, b) => ((a.p ? envelope(a.p, at) : -1) <= (b.p ? envelope(b.p, at) : -1) ? a : b));
    slot.p = p;
    return p;
  }

  const tierQ = { high: 2, medium: 1, low: 0 };
  api.setTier = (name) => { const m = mats[tierQ[name] ?? 2]; if (mesh.material !== m) mesh.material = m; };

  const steady = (t) => {
    // reduced motion, or ?elders=show: no pulses, a slow steady glow
    const show = mode === 'show';
    const a = slots[0], b = slots[1];
    const k = 0.5 + 0.5 * Math.sin(t * 0.017);
    a.pos.value.set(-14.8, 4.6, show ? 5 : 6, show ? 4 : 4.5);
    a.col.value.copy(COLOURS[0]).lerp(COLOURS[1], k).multiplyScalar(show ? 1.3 : 0.3 + 0.05 * Math.sin(t * 0.05));
    b.pos.value.set(17.2, 6, show ? 5 : 6, show ? 4.5 : 5);
    b.col.value.copy(COLOURS[2]).multiplyScalar(show ? 1.1 : 0.22 + 0.04 * Math.sin(t * 0.04 + 2));
  };

  api.update = (t, dt, tier) => {
    time.value = t;
    if (tier) api.setTier(tier);
    const calm = reduce.matches || mode === 'show';
    if (calm) steady(t);
    else {
      if (t >= next) { pulse(); next = t + (mode === 'pulse' ? 9 : 8 + rand() * 12); }
      for (const s of slots) {
        if (!s.p) { s.col.value.setRGB(0, 0, 0); continue; }
        const e = frozen ?? envelope(s.p, t);
        const x = t - s.p.t0;
        s.pos.value.set(s.p.u + s.p.drift * x, s.p.v, s.p.ru, s.p.rv);
        s.col.value.copy(s.p.col).multiplyScalar(e * s.p.amp);
        if (!frozen && x > s.p.rise + s.p.hold + s.p.fade * 2.5) s.p = null;
      }
    }
    // what the sea and fog can use: the summed colour, the strongest light and where it is
    glow.setRGB(0, 0, 0);
    let best = 0, bestU = 0;
    for (const s of slots) {
      glow.add(s.col.value);
      const l = Math.max(s.col.value.r, s.col.value.g, s.col.value.b);
      if (l > best) { best = l; bestU = s.pos.value.x; }
    }
    api.strength = Math.min(1, best / 1.0);
    api.azimuth = THREE.MathUtils.degToRad(bestU);
    eldersGlow.value.copy(glow);
    eldersAz.value = api.azimuth;
    // the figures move only while nobody can see them
    if ((api.strength < 0.01 && t - drawnAt > 1.5 && !calm) || drawnAt < -1e8) {
      drawFigures(canvas, blurred, t, calm);
      sil.needsUpdate = true;
      drawnAt = t;
    }
  };

  api.pulse = (site, colour) => pulse(site, colour);
  api.freeze = (level) => { frozen = level ?? null; };
  api.draw = () => { drawFigures(canvas, blurred, time.value, false); sil.needsUpdate = true; return blurred.toDataURL(); };
  window.__elders = api;
  return api;
}
