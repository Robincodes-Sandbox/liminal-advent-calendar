/* The elders: far out past the lighthouse, a towering bank of storm cloud along the horizon, and
 * now and then a huge slow light deep inside it, like lightning that will not go out. It swells for
 * a second or two, lingers, and fades, and while it lasts the cloud is lit from inside, billow
 * behind billow, and things stand in it: a hunched colossus that watches the box, a thing on
 * stilts taller than the sky with its head hung underneath, a figure crowned with long tendrils, a
 * vast branching mass hanging out of the cloud. Dark, rimmed where the light wraps them, and moving, slowly.
 *
 * One draw: the inside of a cylinder round the camera, 2200 units out, transparent and depthless,
 * so the calendar, the lighthouse and the island stand in front of it and SSGI never sees it. All
 * of it is worked out in degrees of azimuth (u) and elevation (v) from the camera's home.
 *
 * The bank is a density field from a tiling noise texture: towers along a ragged top, billows
 * inside. Each light (two slots, so pulses can overlap) is marched in a few steps from the pixel
 * towards its centre through that density, so cloud between a billow and the light shadows it and
 * the light spreads through the bank rather than sitting behind it. Emitted in linear, the cores
 * well above 1; the pipeline's shoulder takes them to white (or to its HDR white point).
 *
 * The figures are a mask on 2D canvases: red the near forms, green the far ones (blurred more,
 * more cloud in front, weaker rims). Two canvases are cross-faded so the figures move continuously:
 * one is shown while the next state is drawn into the other, about once a second.
 *
 * For the sea and fog: `glow` (THREE.Color, linear, the summed light, up to about 4 a channel at a
 * peak), `strength` (0..1), `azimuth` (radians, atan2(x, -z) from the camera home, of the strongest
 * light), and the same as TSL uniforms, `eldersGlow` and `eldersAz`; void.js's sky() uses them.
 *
 * ?elders=off leaves it out, ?elders=pulse lights it at once and every 9 s after, ?elders=show
 * lights it steadily, ?elders=manual fires nothing by itself. prefers-reduced-motion: no pulses and
 * no movement, a slow steady low glow. Debug: window.__elders.pulse(site, colour), .freeze(level),
 * .draw() (the mask as a data URL). */
import * as THREE from 'three/webgpu';
import {
  uniform, vec2, vec3, float, max, min, smoothstep, exp, atan, length, mix, select, texture, positionWorld,
  color, clamp,
} from 'three/tsl';

const DEG = 180 / Math.PI;
const O = new THREE.Vector3(0, 1, 26);   // the camera's home; everything is placed in angles from here
const R = 2200;

// the mask canvases, in degrees
const U0 = -34, U1 = 34, V0 = -1.5, V1 = 16;   // canvas top row is V1
const CW = 1536, CH = 400;
const STEP = 1.1;                               // seconds between mask states

// palette: sickly, faded
const COLOURS = ['#A497C9', '#8C9A7A', '#D6CEB6'].map((h) => new THREE.Color(h));
const AMP = 5;                                // linear peak of a pulse's core

// where the light comes from: u, v, and the light's reach, in degrees; weight
const SITES = [
  { u: -17.5, v: 8, ru: 7, rv: 6, w: 3 },      // behind the colossus
  { u: 16.5, v: 7.5, ru: 6.5, rv: 6, w: 3 },    // between the thin one's legs, past the lighthouse
  { u: -2, v: 10.5, ru: 9, rv: 4.5, w: 2 },     // in the crown, over the box
  { u: 8, v: 10, ru: 8, rv: 4, w: 2 },          // over the reaching arm
  { u: -9, v: 11, ru: 7, rv: 5, w: 1 },         // in the branching mass
  { u: 28, v: 6, ru: 8, rv: 5, w: 0.5 },          // further out, for wide screens
  { u: -29, v: 6, ru: 8, rv: 5, w: 0.5 },
];

export const eldersGlow = uniform(new THREE.Color(0, 0, 0));
export const eldersAz = uniform(0);

/** Small seeded PRNG. */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A slow wander in -1..1: two sines of long, unrelated periods. */
const slow = (t, seed, p1, p2) => 0.6 * Math.sin((t / p1) * 6.283 + seed) + 0.4 * Math.sin((t / p2) * 6.283 + seed * 1.7);
const lerp = (a, b, k) => a + (b - a) * k;
const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

// ---------------------------------------------------------------- noise, once, on the CPU

/** 256² tiling value-noise fbm, an independent field in each channel. */
function noiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  const r = rng(4242);
  for (let c = 0; c < 4; c++) {
    const acc = new Float32Array(N * N);
    let amp = 0.5, total = 0;
    for (let o = 0, f = 4; o < 5; o++, f *= 2, amp *= 0.5) {
      const lat = new Float32Array(f * f).map(() => r());
      for (let y = 0; y < N; y++) {
        const fy = (y / N) * f, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
        for (let x = 0; x < N; x++) {
          const fx = (x / N) * f, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
          const x1 = (x0 + 1) % f, y1 = (y0 + 1) % f;
          const a = lat[y0 * f + x0], b = lat[y0 * f + x1], cc = lat[y1 * f + x0], d = lat[y1 * f + x1];
          acc[y * N + x] += amp * ((a + (b - a) * sx) * (1 - sy) + (cc + (d - cc) * sx) * sy);
        }
      }
      total += amp;
    }
    for (let i = 0; i < N * N; i++) data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(((acc[i] / total - 0.5) * 1.8 + 0.5) * 255)));
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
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

/** The hunched colossus, near, on the left: a great back, a head too small on a neck that juts
 * towards the box, one long arm hanging clear of the body into the sea. Its head lifts and bows
 * and turns to us; now and then the arm comes up. */
function colossus(ctx, t) {
  const turn = slow(t, 1, 61, 37);                            // -1 bowed, +1 raised
  const look = 0.5 + 0.5 * slow(t, 4, 89, 53);                // 0 in profile, 1 turned to us
  const lift = Math.max(0, slow(t, 2, 97, 71)) ** 1.5;        // the arm coming up
  blob(ctx, -18.8, 5.6, 3.3, 4.7, -0.35);                     // the back, the hump high
  blob(ctx, -21.4, 2.6, 2.4, 3.0, 0);                         // haunch
  blob(ctx, -16.0, 6.6, 1.9, 1.45, 0.35);                     // shoulders, forward
  const neck = [-13.8, 6.9 + turn * 0.45];
  const head = [-13.25 - look * 0.15, 6.75 + turn * 0.8];
  limb(ctx, [[-15.2, 7.2], neck, head], 0.62, 0.36, 1);
  blob(ctx, head[0], head[1], 0.42 - look * 0.1, 0.32 + look * 0.06, -turn * 0.5);
  // the near arm, hanging forward and clear of the body, knuckles in the sea
  const elbow = lerpP([-13.6, 4.3], [-12.8, 5.6], lift);
  const wrist = lerpP([-14.0, 1.7], [-12.2, 4.0], lift);
  const hand = lerpP([-13.5, -0.9], [-11.0, 5.0], lift);
  limb(ctx, [[-15.3, 6.3], elbow, wrist, hand], 0.78, 0.5, 1.25);
  for (const d of [-0.5, 0, 0.45]) {
    const a = Math.atan2(hand[0] - wrist[0], hand[1] - wrist[1]) + d * 0.6;
    limb(ctx, [hand, [hand[0] + Math.sin(a) * 1.1, hand[1] + Math.cos(a) * 1.1]], 0.2, 0.1, 1);
  }
  // the far arm, behind, like a third leg; and the leg under the haunch
  limb(ctx, [[-17.6, 4.0], [-16.9, 1.4], [-17.3, -1.5]], 0.62, 0.45, 1.2);
  limb(ctx, [[-21.2, 1.2], [-20.5, -1.5]], 0.9, 0.7, 1);
}

/** The thin one, far and taller than the sky, on the right behind the lighthouse. What shows is
 * mostly legs: two stilts and a thinner third between them, each knee bent the wrong way twice,
 * going up out of the frame to a narrow lump of hip; above that a body that leans towards the box
 * and goes on up into the cloud. Its head hangs underneath, on a neck as long as a leg, a flat
 * disc that swings. An arm with eight joints comes down over the top of the box, slowly, fingers
 * trailing; another hangs from high up between the legs to the sea. It comes closer over a minute
 * or two. */
function thin(ctx, t, still) {
  const near = still ? 1 : 1 + 0.1 * (1 - Math.exp(-t / 90));
  const sway = slow(t, 5, 47, 29);
  const reach = 0.5 + 0.5 * slow(t, 6, 83, 51);               // 0 drawn in, 1 out over the box
  const j = (n) => slow(t, n, 23 + n * 3, 17 + n * 2) * 0.15;
  ctx.save();
  ctx.translate(16.8, -1.5);
  ctx.scale(near, near);
  ctx.translate(-16.8, 1.5);
  // at 16:10 only u 13.7 to 20 shows between the box and the edge, up to v 9; the hip sits just
  // under the top of the frame and the rest goes on up out of it
  const hip = [16.7 + sway * 0.12, 8.4];
  // the legs, foot to hip, thickening upward, the knees bent back and back again
  limb(ctx, [[14.3, -1.5], [14.0, 2.2], [15.2, 4.4 + j(1)], [14.5, 6.4], [15.6, 7.7], hip], 0.4, 0.72, 1.5);
  limb(ctx, [[19.3, -1.5], [19.6, 2.0], [18.5, 4.2 + j(2)], [19.4, 6.2], [17.9, 7.6], hip], 0.4, 0.72, 1.5);
  limb(ctx, [[16.9, -1.5], [17.2, 2.8], [16.4, 4.8 + j(3)], [17.1, 6.8], hip], 0.24, 0.42, 1.5);   // behind the lighthouse
  blob(ctx, hip[0], hip[1] + 0.25, 1.35, 0.6, -0.15);         // the hip, a narrow lump
  // the body, on up out of the light, leaning in towards the box
  limb(ctx, [hip, [16.2, 10.8], [16.6, 13.0], [15.8, 17.2]], 1.2, 0.9, 1.3);
  // the head, underneath and the wrong way up: a flat disc swinging on a neck as long as a leg
  const hd = [15.2 + sway * 0.6, 4.5 + j(4)];
  limb(ctx, [[16.3, 8.0], [15.6 + sway * 0.3, 6.3], hd], 0.24, 0.17, 1.3);
  blob(ctx, hd[0], hd[1], 0.72, 0.22, sway * 0.25);
  // a small arm folded under the hip, held like a mantis's
  limb(ctx, [[15.9, 8.3], [15.0, 7.2], [15.5, 6.3 + j(5)], [14.9, 5.9]], 0.22, 0.14, 1.4);
  // the arm over the top of the box towards the middle, eight joints, the hand hanging
  const inArm = [[16.3, 10.4], [15.2, 9.0], [14.0, 9.6], [13.1, 8.4], [11.9, 8.9], [10.9, 7.9], [9.8, 8.4], [8.9, 7.7]];
  const outArm = [[16.3, 10.4], [14.9, 9.2], [13.0, 9.0], [11.7, 9.6], [10.0, 8.5], [8.4, 8.9], [6.7, 7.9], [5.1, 8.2]];
  const a = inArm.map((p, i) => lerpP(p, outArm[i], reach));
  for (let i = 1; i < a.length; i++) a[i][1] += j(i + 5);
  limb(ctx, a, 0.44, 0.24, 1.6);
  const h = a[a.length - 1];
  for (const d of [-0.5, -0.15, 0.2, 0.5]) {
    const k = [h[0] + d * 0.5, h[1] - 0.7 - Math.abs(d) * 0.2];
    limb(ctx, [h, k, [k[0] + d * 0.3 - 0.15, k[1] - 0.8 + j(d * 7 + 20)]], 0.07, 0.04, 1.3);
  }
  // the arm hanging from high up, between the legs, down to the sea
  const arm = [[17.6, 10.6], [18.6, 9.0 + j(1)], [18.0, 7.6], [18.9, 6.2 + j(2)], [18.2, 4.7], [18.9, 3.2 + j(3)], [18.3, 1.8], [18.7, 0.4 + j(4)], [18.4, -0.6]];
  limb(ctx, arm, 0.36, 0.2, 1.6);
  for (const d of [-0.45, -0.1, 0.3]) limb(ctx, [arm[8], [18.4 + d * 0.6, -1.0], [18.3 + d, -1.6]], 0.06, 0.04, 1.2);
  ctx.restore();
}

/** The crowned one, far, behind the box, too big to be there: only its crown shows over the top,
 * a dome and a ring of long tendrils that rise, arc outward and fall away, swaying. */
function crowned(ctx, t) {
  const u0 = -2.5, v0 = 7.2;
  const rise = slow(t, 9, 113, 67) * 0.25;
  blob(ctx, u0, v0 - 2.5 + rise, 2.3, 3.2, 0);                  // the dome, mostly behind the box
  const r = rng(77);
  for (let i = 0; i < 13; i++) {
    const side = i / 12 - 0.5;
    const a = side * 2.2 + (r() - 0.5) * 0.3;
    const len = 4.5 + r() * 5.5;
    const curl = side * 2.8 + (side >= 0 ? 0.6 : -0.6) * (0.6 + r()) + slow(t, i * 1.3, 31 + i * 2, 19 + i) * 0.45;
    tendril(ctx, u0 + side * 3.6, v0 + rise + Math.cos(side * 2.5) * 0.4 - 0.4, a, len, curl, 0.46 + r() * 0.12);
  }
}

/** The branching mass, far, on the left over the colossus: it hangs out of the cloud and divides
 * as it comes down, in straight knotted lengths at wrong angles, the long thin ends dropping, a
 * few turning back up. Its ends creep. */
function branching(ctx, t) {
  const r = rng(90210);
  const grow = (x, y, a, len, w, depth) => {
    a += slow(t, depth * 1.3 + x, 37, 23) * 0.06;
    const hang = (1 - Math.min(1, w / 0.5)) * (Math.PI - a) * 0.3;   // the thinner, the more it hangs
    const mid = [x + Math.sin(a) * len * 0.55, y + Math.cos(a) * len * 0.55];
    const a2 = a + hang + (r() - 0.5) * 0.4;
    const end = [mid[0] + Math.sin(a2) * len * 0.45, mid[1] + Math.cos(a2) * len * 0.45];
    limb(ctx, [[x, y], mid, end], w, w * 0.72, 1.5);
    if (depth === 0 || w < 0.05 || end[1] < -1.5) return;
    const n = r() < 0.4 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      let da = (i - (n - 1) / 2) * (0.8 + r() * 0.9) + (r() - 0.5) * 0.5;
      if (r() < 0.12) da += (da < 0 ? -1 : 1) * 1.4;                    // a limb that turns back up
      grow(end[0], end[1], a2 + da, len * (0.66 + r() * 0.24), w * (0.56 + r() * 0.14), depth - 1);
    }
  };
  grow(-9.5, 16, Math.PI + 0.15, 3.6, 1.3, 6);
}

/** Draw the mask for time t: far forms into green, blurred more; near forms into red. */
function drawFigures(work, out, t, still) {
  const ctx = work.getContext('2d');
  const sx = CW / (U1 - U0), sy = CH / (V1 - V0);
  const o = out.getContext('2d');
  o.globalCompositeOperation = 'source-over';
  o.filter = 'none';
  o.fillStyle = '#000';
  o.fillRect(0, 0, CW, CH);
  const pass = (ink, blur, draw) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, CW, CH);
    ctx.setTransform(sx, 0, 0, -sy, -U0 * sx, V1 * sy);   // degrees, v up
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    draw();
    o.globalCompositeOperation = 'lighter';
    o.filter = `blur(${Math.max(1, Math.round(sx * blur))}px)`;
    o.drawImage(work, 0, 0);
    o.filter = 'none';
  };
  const tt = still ? 0 : t;
  pass('#0f0', 0.12, () => { branching(ctx, tt); thin(ctx, tt, still); crowned(ctx, tt); });
  pass('#f00', 0.08, () => colossus(ctx, tt));
  o.globalCompositeOperation = 'source-over';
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
  const pre = p.pre ? 0.3 * Math.exp(-(((x - 0.25) / 0.12) ** 2)) : 0;
  return Math.max(e * breathe, pre * (x < p.rise * 0.6 ? 1 : 0));
}

// ---------------------------------------------------------------- the material

function makeMaterial(masks, wB, noise, slots, time, quality) {
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.BackSide });
  mat.premultipliedAlpha = true;

  const rel = positionWorld.sub(vec3(O.x, O.y, O.z));
  const u = atan(rel.x, rel.z.negate()).mul(DEG);
  const v = atan(rel.y, length(rel.xz)).mul(DEG);
  const T = time;

  // the bank's density at (uu, vv): a ragged top with towers, billows inside, thinning to the
  // haze at the horizon. `oct` drops the finest layer for the march.
  const drift = vec2(T.mul(0.0012), T.mul(0.0004));
  const towers = texture(noise, vec2(u.mul(0.011), 0.37).add(drift.mul(0.3))).a;
  const top = towers.mul(towers).mul(11).add(7.5);
  const density = (uu, vv, oct) => {
    const q = vec2(uu.mul(0.03), vv.mul(0.042));
    let n = texture(noise, q.add(drift)).r.mul(0.62);
    n = n.add(texture(noise, q.mul(2.6).add(drift.mul(1.8)).add(0.31)).g.mul(0.28));
    if (oct > 2) n = n.add(texture(noise, q.mul(6.3).add(drift.mul(3.1)).add(0.67)).b.mul(0.14));
    const d = top.sub(vv).mul(0.06).add(n.sub(0.5).mul(3.2)).add(0.4);
    return clamp(d, 0, 1).mul(smoothstep(-0.4, 1.4, vv));
  };
  const D = density(u, v, quality > 1 ? 3 : 2);

  // the figures, warped a little by the cloud
  const wob = texture(noise, vec2(u.mul(0.09), v.mul(0.09)).add(drift.mul(4))).rg.sub(0.5).mul(0.18);
  const maskAt = (uu, vv) => {
    const suv = vec2(uu.add(wob.x).sub(U0).div(U1 - U0), float(V1).sub(vv.add(wob.y)).div(V1 - V0));
    return mix(texture(masks[0], suv).rg, texture(masks[1], suv).rg, wB);
  };
  const mk = maskAt(u, v);
  const near = mk.x, far = mk.y;

  // each light, marched from the pixel towards its centre: a few short steps through the
  // billows next to it (their self-shadowing, the lit side facing the light) and a couple of long
  // ones through the bank between (the light spreading through it, dimmed by what's in the way)
  const near3 = quality > 1 ? [0.4, 1.0, 2.0] : quality > 0 ? [0.6, 1.6] : [1.0];
  const far2 = quality > 1 ? [0.45, 0.8] : quality > 0 ? [0.6] : [];
  let em = vec3(0), rim = vec3(0), air = vec3(0);
  for (const s of slots) {
    const P = s.pos;
    const to = vec2(P.x.sub(u), P.y.sub(v));
    const span = length(to).max(1e-3);
    const dir = to.div(span);
    const e = length(to.div(vec2(P.z, P.w)));
    const reach = exp(e.mul(e).mul(-0.9)).mul(0.85).add(exp(e.mul(-1.1)).mul(0.15));
    let tauL = float(0), prev = float(0);
    for (const st of near3) {
      const d = min(float(st), span);
      tauL = tauL.add(density(u.add(dir.x.mul(d)), v.add(dir.y.mul(d)), 2).mul(d.sub(prev)));
      prev = d;
    }
    let tauG = float(0), pf = 0;
    for (const f of far2) {
      tauG = tauG.add(density(u.add(to.x.mul(f)), v.add(to.y.mul(f)), 2).mul(f - pf));
      pf = f;
    }
    const trans = exp(tauL.mul(-0.95).sub(tauG.mul(span).mul(0.1)));
    const I = s.col.mul(reach);
    em = em.add(I.mul(trans));
    air = air.add(I.mul(reach));
    if (quality > 0) {
      // the edge of a form facing the light catches it
      const o = dir.mul(0.13);
      const off = maskAt(u.add(o.x), v.add(o.y));
      const lip = near.mul(float(1).sub(off.x)).mul(1.8).add(far.mul(float(1).sub(off.y)).mul(0.45));
      rim = rim.add(I.mul(trans.mul(0.6).add(0.4)).mul(lip));
    }
  }

  // the cloud scatters what reaches it, and the whole bank glows a little from within
  const cloudLit = em.mul(D.mul(0.75).add(0.25)).add(air.mul(D).mul(0.06));
  // near forms stand in front of the cloud, far ones in it, with a little lit cloud before them
  const occ = max(near.mul(0.985), far.mul(0.93));
  const front = em.mul(D).mul(near.mul(0.015).add(far.mul(0.06))).add(air.mul(far).mul(0.02));
  const lit = cloudLit.mul(float(1).sub(occ)).add(front).add(rim);

  const BANK = color('#060609');
  const A = clamp(max(D.mul(0.94), occ.mul(0.9)), 0, 1);
  const under = v.lessThan(-0.2);
  mat.colorNode = select(under, vec3(0), BANK.mul(A).add(lit));
  mat.opacityNode = select(under, float(0), A);
  return mat;
}

// ---------------------------------------------------------------- the module

export function buildElders() {
  const params = new URLSearchParams(location.search);
  const mode = params.get('elders') || '';
  const group = new THREE.Group();
  group.name = 'elders';
  const glow = new THREE.Color(0, 0, 0);
  const api = { group, glow, strength: 0, azimuth: 0, update() {}, setTier() {} };
  if (mode === 'off') return api;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const work = document.createElement('canvas');
  work.width = CW; work.height = CH;
  const outs = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return c; });
  const masks = outs.map((c) => {
    const tex = new THREE.CanvasTexture(c);
    tex.flipY = false;
    tex.generateMipmaps = false;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  });
  const noise = noiseTexture();

  const time = uniform(0);
  const wB = uniform(0);
  const slots = [0, 1].map(() => ({ pos: uniform(new THREE.Vector4(0, 6, 8, 6)), col: uniform(new THREE.Color(0, 0, 0)), p: null }));
  const mats = [0, 1, 2].map((q) => makeMaterial(masks, wB, noise, slots, time, q));

  const top = R * Math.tan(THREE.MathUtils.degToRad(32)), bottom = R * Math.tan(THREE.MathUtils.degToRad(-1));
  const geo = new THREE.CylinderGeometry(R, R, top - bottom, 64, 1, true, Math.PI - 1.35, 2.7);
  const mesh = new THREE.Mesh(geo, mats[2]);
  mesh.position.set(O.x, O.y + (top + bottom) / 2, O.z);
  mesh.renderOrder = 11;
  mesh.frustumCulled = false;
  mesh.name = 'elder-bank';
  group.add(mesh);

  const rand = Math.random;
  let next = mode === 'pulse' ? 0.6 : mode === 'manual' ? Infinity : 4 + rand() * 6;
  let lastSite = -1, frozen = null;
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
      site, u: s.u + (rand() - 0.5) * 3, v: s.v + (rand() - 0.5) * 1.5, ru: s.ru * (0.85 + rand() * 0.35), rv: s.rv * (0.9 + rand() * 0.25),
      col: COLOURS[colour], amp: AMP * (0.8 + rand() * 0.35), drift: (rand() - 0.5) * 0.25,
      t0: at, rise: 1 + rand(), hold: 2 + rand() * 2, fade: 3.5 + rand() * 2.5, pre: rand() < 0.5, seed: rand() * 10,
    };
    // into the free slot, or the one nearest its end
    const slot = slots.reduce((a, b) => ((a.p ? envelope(a.p, at) : -1) <= (b.p ? envelope(b.p, at) : -1) ? a : b));
    slot.p = p;
    return p;
  }

  const tierQ = { ultra: 2, high: 2, medium: 1, low: 0 };
  api.setTier = (name) => { const m = mats[tierQ[name] ?? 2]; if (mesh.material !== m) mesh.material = m; };

  const steady = (t, show) => {
    // reduced motion, or ?elders=show: no pulses, a slow steady glow
    const [a, b] = slots;
    const k = 0.5 + 0.5 * Math.sin(t * 0.017);
    a.pos.value.set(-17, 7.5, show ? 8 : 7, show ? 6 : 5);
    a.col.value.copy(COLOURS[0]).lerp(COLOURS[1], k).multiplyScalar(show ? AMP : 0.35 + 0.05 * Math.sin(t * 0.05));
    b.pos.value.set(15, 8.5, show ? 10 : 8, show ? 6.5 : 5);
    b.col.value.copy(COLOURS[2]).multiplyScalar(show ? AMP * 0.8 : 0.25 + 0.04 * Math.sin(t * 0.04 + 2));
  };

  // the mask: B fades in over STEP while the next state is drawn into A, and so on
  let maskT0 = -1, shown = 0;
  const drawInto = (i, t, still) => {
    const t0 = performance.now();
    drawFigures(work, outs[i], t, still);
    masks[i].needsUpdate = true;
    api.drawMs = performance.now() - t0;
  };

  api.update = (t, dt, tier) => {
    time.value = t;
    if (tier) api.setTier(tier);
    const show = mode === 'show';
    const calm = reduce.matches || show;
    if (calm) steady(t, show);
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
    // the figures: still under reduced motion, otherwise always moving, slowly
    const still = reduce.matches;
    if (maskT0 < 0) { drawInto(0, t, still); drawInto(1, t + STEP, still); maskT0 = t; shown = 0; }
    else if (!still && t - maskT0 >= STEP) {
      maskT0 += STEP;
      if (t - maskT0 > STEP) maskT0 = t;                    // after a stall, don't race to catch up
      shown = 1 - shown;                                     // the one faded in is now the base
      drawInto(1 - shown, maskT0 + STEP, still);             // the next state into the other
    }
    const k = still ? 0 : Math.min(1, (t - maskT0) / STEP);
    wB.value = shown === 0 ? k : 1 - k;

    // what the sea and fog use: the summed colour, the strongest light and where it is
    glow.setRGB(0, 0, 0);
    let best = 0, bestU = 0;
    for (const s of slots) {
      glow.add(s.col.value);
      const l = Math.max(s.col.value.r, s.col.value.g, s.col.value.b);
      if (l > best) { best = l; bestU = s.pos.value.x; }
    }
    api.strength = Math.min(1, best / AMP);
    api.azimuth = THREE.MathUtils.degToRad(bestU);
    eldersGlow.value.copy(glow);
    eldersAz.value = api.azimuth;
  };

  api.pulse = (site, colour) => pulse(site, colour);
  api.freeze = (level) => { frozen = level ?? null; };
  api.draw = () => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; drawFigures(work, c, time.value, false); return c.toDataURL(); };
  window.__elders = api;
  return api;
}
