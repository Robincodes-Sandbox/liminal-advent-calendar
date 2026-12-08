/* The world behind the calendar: a night sea under a low cloud ceiling, rolling fog, and far out
 * to the right an old lighthouse on a broken rocky island. The calendar is drawn in the flat
 * diagram style; this is not. Everything out here is continuous tone, faded and distant, so the
 * calendar reads as the one illustrated thing hanging in a real, cold place.
 *
 * The sea is a long, slow, heavy swell, near black in the troughs, the sky caught mainly on the
 * crests, with wind streaks and now and then a whitecap far off. Where a beam passes over it the
 * water is lit in a moving swathe that glints on the chop. A heavier haze than the air eats the
 * far water into the horizon. The cloud ceiling is soft noise, lit from below where a beam runs
 * along it.
 *
 * Fog: five banks of drifting 3D noise on depthless planes at different distances, speeds and
 * heights, thick at the water and thinning upward in slow tongues. The one just in front of the
 * island thickens and thins over a couple of minutes, so the lighthouse is swallowed and comes
 * back. The beams light the fog they pass through, and the glare lights the banks round the lamp.
 *
 * The island is stepped, ledged black rock with stacks and skerries round it, wet and dark at the
 * waterline with surf breaking pale round every rock, and a ruined landing stair down to the sea.
 * The tower leans a little; its courses are crumbling, stones missing, rust and salt run down from
 * the gallery and the slit windows, and the base is dark with weather. The gallery is heavy and
 * corbelled, its railing broken. The keeper's cottage has lost half its roof. The lantern still
 * works: dim, sickly, uneven, one pane dark.
 *
 * Shapes stand on the island: a few tall dark figures, blurred and low in contrast, each shuffling
 * a step now and then and otherwise standing still, sometimes for a long time. One of them moves
 * while the beam is round the back, so it is not where it was on the last sweep.
 *
 * Draws: sea, cloud, rock, stone (tower, dome, cottage, stair merged), iron, lantern, five fog
 * banks, five figures. Everything out here except the rock and stone is depthless, so SSGI never
 * traces it. */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  color, mix, smoothstep, float, vec2, vec3, positionWorld, positionLocal, abs, max, min, Fn, normalize, cameraPosition,
  positionWorldDirection, length, exp, fog, varying, sin, cos, dot, mx_noise_float, reflect, pow, atan, fract, floor,
  normalWorld, attribute, uv, uniform, step,
} from 'three/tsl';
import { calDist } from './atmosphere.js';
import { BOX_W } from '../calendar/layout.js';
import { eldersGlow, eldersAz } from './elders.js';
import {
  SEA_Y, CLOUD_Y, ISLAND, LEAN, place, lampU, lampTime, glareU, islandYaw, islandHaze, lampHalo, beamOnCloud, beamLit,
  facing, facingAt, updateLighthouse,
} from './lighthouse.js';

// The sky: near black. A trace of sickly afterglow on the horizon under a closed ceiling, enough
// to separate sea from air and no more; the light out here comes from the lantern, its beams and
// the elders' pulses, and the sky is what they light.
const SEA_HAZE = color('#0B0D0E');
const GLOW = color('#131612');
const SKY_MID = color('#0B0A0E');
const SKY_TOP = color('#060508');
const LAMP_COL = color('#E8E0A8');
// the lamp's light once it is in the fog: the same lamp, most of its yellow scattered out
const HALO_COL = color('#DCDAD0');

/** How much of the elders' light reaches direction d: a wide lobe toward the strongest pulse,
 * with a floor, so a pulse lights the whole sky a little and its own quarter a lot. */
const eldersToward = (d) => {
  const da = atan(d.x, d.z.negate()).sub(eldersAz);
  return exp(atan(sin(da), cos(da)).div(0.8).pow2().negate()).mul(0.75).add(0.25);
};
/** The elders' light as it reaches the sea and the fog: their glow, its peaks compressed, so a
 * stronger pulse still reads brighter without flattening everything out here into one grey. */
const eG = eldersGlow.div(dot(eldersGlow, vec3(0.3, 0.5, 0.2)).mul(0.35).add(1));
/** The direction the elders' light comes from: low on the horizon at their azimuth. */
const eldersDir = normalize(vec3(sin(eldersAz), 0.08, cos(eldersAz).negate()));

const sky = Fn(([d]) => {
  const e = d.y;
  let c = mix(GLOW, SKY_MID, smoothstep(0.0, 0.05, e));
  c = mix(c, SKY_TOP, smoothstep(0.03, 0.25, e));
  c = mix(c, SEA_HAZE, smoothstep(0.0, -0.03, e));
  // the glare lifts the haze for a moment, most along the horizon: light in fog, near white
  const band = exp(abs(e).mul(-14));
  c = c.add(HALO_COL.mul(glareU.mul(band.mul(0.03).add(0.004))));
  // the elders' pulses, far off in the storm, light the low sky toward them and, faintly, all of
  // it; carried by sky() into the haze, the fog banks and the sea's reflection
  const toward = eldersToward(d);
  c = c.add(eG.mul(exp(abs(e).mul(-6)).mul(0.022).add(exp(abs(e).mul(-1.5)).mul(0.0025)).mul(toward)));
  return c.add(HALO_COL.mul(lampHalo(cameraPosition, d)).mul(0.6));
});

/** Haze factor from the calendar on back, the same for everything out there. */
const hazeK = (dist, rate = 0.0032) => {
  const r = typeof rate === 'number' ? float(rate) : rate;
  return float(1).sub(exp(max(dist.sub(calDist.add(6)), 0).mul(r).negate()));
};
const hazed = (col, rate) => {
  const d = length(positionWorld.sub(cameraPosition));
  return mix(col, sky(normalize(positionWorld.sub(cameraPosition))), hazeK(d, rate));
};
const hash = (a, b) => fract(sin(a.mul(12.9898).add(b.mul(78.233))).mul(43758.5453));

// Gerstner swell: long, heavy, slow; the shorter waves fade out with distance before they shimmer
const WAVES = [
  { l: 96, a: 1.2, ang: 1.8, ph: 0.0 },
  { l: 61, a: 0.75, ang: 2.2, ph: 1.3 },
  { l: 37, a: 0.42, ang: 1.35, ph: 2.1 },
  { l: 21, a: 0.2, ang: 2.55, ph: 4.0 },
  { l: 11, a: 0.09, ang: 1.95, ph: 5.2 },
];

/** The sea grid, built round the camera: rows spaced so each spans about the same angle, wider
 * with distance, so detail sits where it can be seen and the far rows run on to the horizon. */
function seaGeometry({ rows = 170, cols = 200, near = 8, far = 2600, camZ = 64 } = {}) {
  const pos = new Float32Array((rows + 1) * (cols + 1) * 3);
  const idx = [];
  const ratio = Math.pow(far / near, 1 / rows);
  let k = 0;
  for (let i = 0; i <= rows; i++) {
    const d = near * Math.pow(ratio, i);
    const half = d * 0.85 + 14;
    for (let j = 0; j <= cols; j++) {
      pos[k++] = (j / cols * 2 - 1) * half;
      pos[k++] = 0;
      pos[k++] = camZ - d;
    }
  }
  // far rows first: the sea writes no depth, so drawn near to far a far row painted over the near
  // swell that should hide it, leaving a straight seam where a crest stood in front of a trough
  for (let i = rows - 1; i >= 0; i--) for (let j = 0; j < cols; j++) {
    const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, e = c + 1;
    idx.push(a, b, c, b, e, c);   // counter-clockwise seen from above
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** Small seeded PRNG, so the island is the same rock every load. */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A crag: an icosphere pushed out and in by a few seeded lumps, faceted, its top cut flat. With
 * step, the height is quantised into ledges with steep risers between, each ledge pulled in or out
 * a little, so the rock reads as layered and broken. */
function crag(r, { sx, sy, sz, top = Infinity, lumps = 9, detail = 2, step = 0 }) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const dirs = Array.from({ length: lumps }, () => new THREE.Vector3(r() * 2 - 1, r() * 1.4 - 0.4, r() * 2 - 1).normalize());
  const amps = dirs.map(() => (r() - 0.35) * 0.75);
  const seed = r() * 100;
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let k = 1;
    dirs.forEach((d, j) => { k += amps[j] * Math.max(0, v.dot(d)) ** 3; });
    k += Math.sin(v.x * 7.1 + v.z * 3.3) * 0.04 + Math.sin(v.y * 9.7 - v.x * 4.1) * 0.035 + Math.sin(v.x * 17.3 - v.z * 11.9 + v.y * 5.1) * 0.025;
    v.multiplyScalar(k);
    let x = v.x * sx, y = Math.min(v.y * sy, top), z = v.z * sz;
    if (step) {
      const q = (y + 40) / step, id = Math.floor(q), f = q - id;
      const rise = Math.min(1, Math.max(0, (f - 0.62) / 0.38));
      y = (id + rise * rise * (3 - 2 * rise)) * step - 40;
      const h = Math.abs(Math.sin(id * 12.9898 + seed) * 43758.5453) % 1;
      const pull = 0.93 + h * 0.12;
      x *= pull; z *= pull;
    }
    p.setXYZ(i, x, y, z);
  }
  const flat = g.index ? g.toNonIndexed() : g;
  flat.deleteAttribute('uv');
  flat.computeVertexNormals();
  return flat;
}

/** A per-vertex tint (rgb, and w = 1 for iron rather than stone), so merged parts keep their own colour. */
function tinted(g, hex, iron = 0) {
  if (g.index) g = g.toNonIndexed();
  if (g.attributes.uv) g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count;
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 4] = c.r; a[i * 4 + 1] = c.g; a[i * 4 + 2] = c.b; a[i * 4 + 3] = iron; }
  g.setAttribute('tint', new THREE.BufferAttribute(a, 4));
  return g;
}

/** One bank of rolling fog on a depthless plane facing the camera.
 *  Per-bank values live in uniforms so all banks share a single compiled shader. */
function fogBank({ height, speed, dens, feat, seed, swallow = 0 }) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const p = positionWorld;
  const t = lampTime;
  const h = p.y.sub(SEA_Y);
  const fU = uniform(1 / feat);
  const speedU = uniform(speed);
  const heightU = uniform(height);
  const densU = uniform(dens);
  const seedU = uniform(seed);
  const swallowU = uniform(swallow);
  const q = vec3(p.x.sub(t.mul(speedU)).mul(fU), h.mul(fU.mul(1.8)), t.mul(0.03).add(seedU));
  const n = mx_noise_float(q).add(mx_noise_float(q.mul(2.3).add(vec3(t.mul(0.05), 0, 3.1))).mul(0.5));
  // the top of the bank rises and falls along it in slow tongues
  const tongue = mx_noise_float(vec3(p.x.sub(t.mul(speedU.mul(0.6))).mul(fU.mul(0.3)), seedU.add(5), t.mul(0.015)));
  const top = heightU.mul(tongue.mul(0.6).add(0.75));
  const prof = smoothstep(top, top.mul(0.1), h).mul(smoothstep(-0.6, 1.6, h));
  let k = smoothstep(-0.3, 0.6, n.add(prof.mul(0.9)).sub(0.4)).mul(prof).mul(densU);
  // over a couple of minutes the swallowing bank thickens until the island is gone, then thins again
  const thick = mx_noise_float(vec3(t.mul(0.016), seedU, 1.7)).mul(0.5).add(0.5);
  const swMul = mix(float(0.3), float(1).add(swallowU), smoothstep(0.3, 0.7, thick));
  k = k.mul(mix(float(1), swMul, step(0.001, swallowU)));
  const wd = p.sub(cameraPosition), dist = length(wd), v = wd.div(dist);
  let col = sky(v).mul(1.1).add(color('#040506'));
  // lit where a beam passes through it, and round the lamp at the glare
  col = col.add(HALO_COL.mul(beamLit(p).mul(0.16)));
  const toL = normalize(lampU.sub(cameraPosition));
  const ang = float(1).sub(dot(v, toL)).mul(2).max(0).sqrt();
  col = col.add(HALO_COL.mul(glareU.mul(exp(ang.mul(-10)).mul(0.22).add(0.006))));
  // a pulse lights the banks from behind, the thin tops most, the side toward it more
  col = col.add(eG.mul(eldersToward(v).mul(0.022).add(0.003)).mul(float(1).sub(k.mul(0.5))));
  m.colorNode = col;
  m.opacityNode = k.min(0.88);
  return m;
}

export function buildVoid(scene, { mobile = false } = {}) {
  scene.backgroundNode = sky(positionWorldDirection);

  // Fog into the sky colour of the same pixel, starting just behind the calendar.
  const viewDir = normalize(positionWorld.sub(cameraPosition));
  const dist = length(positionWorld.sub(cameraPosition));
  scene.fogNode = fog(sky(viewDir), hazeK(dist));

  const group = new THREE.Group();
  group.name = 'void';
  const time = lampTime;
  const moon = normalize(vec3(-0.45, 0.55, 0.7));   // the diffuse light through the cloud, from the left
  // the island turns to face the camera: world xz relative to the island, into island space
  const cy = cos(islandYaw), sy = sin(islandYaw);
  const toIsland = (w) => { const rel = w.sub(lampU.xz); return vec2(rel.x.mul(cy).sub(rel.y.mul(sy)), rel.x.mul(sy).add(rel.y.mul(cy))); };

  const islandG = new THREE.Group();
  islandG.name = 'islandG';
  group.add(islandG);

  // ---- the island: a stepped main crag, outcrops, stacks and skerries; footprints known to the sea for surf ----
  const r = rng(1931);
  const rocks = [
    { x: 2, z: 0, sx: 25, sy: 15, sz: 19, top: 10, lumps: 11, y: -9, detail: 3, step: 2.6 },
    { x: -23, z: -7, sx: 12, sy: 20, sz: 11, lumps: 9, y: -9, detail: 3, step: 3.1 },
    { x: 24, z: -6, sx: 13, sy: 14, sz: 11, lumps: 9, y: -9.5, detail: 3, step: 2.4 },
    { x: 37, z: 3, sx: 7, sy: 10, sz: 6, lumps: 6, y: -9.5, step: 2.2 },
    { x: -36, z: 9, sx: 5, sy: 7, sz: 5, lumps: 5, y: -10 },
    { x: 10, z: 19, sx: 8, sy: 5, sz: 6, lumps: 6, y: -10.5, step: 1.6 },
    // stacks
    { x: 44, z: 10, sx: 3.2, sy: 12, sz: 3.2, lumps: 4, y: -10, step: 2.8 },
    { x: -41, z: 17, sx: 2.6, sy: 9, sz: 2.8, lumps: 4, y: -10, step: 2.5 },
    // skerries, barely out of the water
    { x: -16, z: 25, sx: 5.5, sy: 2.4, sz: 3.5, lumps: 4, y: -9.8 },
    { x: 27, z: 21, sx: 4.5, sy: 2, sz: 3, lumps: 4, y: -9.6 },
    { x: -38, z: -2, sx: 4, sy: 1.8, sz: 3, lumps: 3, y: -9.5 },
    { x: 40, z: 22, sx: 3, sy: 1.5, sz: 2.4, lumps: 3, y: -9.4 },
  ];
  const rockGeo = mergeGeometries(rocks.map((k) => crag(r, k).translate(k.x, k.y, k.z)));
  const rockMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  {
    const n = normalWorld;
    const lightK = max(dot(n, moon), 0).mul(0.6).add(n.y.max(0).mul(0.3)).add(0.12);
    const h = positionWorld.y.sub(SEA_Y);
    const grain = mx_noise_float(positionLocal.mul(0.35)).mul(0.5).add(0.5);
    let rc = mix(color('#24252A'), color('#3B3A37'), grain.mul(0.55).add(n.y.max(0).mul(0.45)));
    // wet and weed-dark low down, a pale salt line above the wash
    rc = mix(color('#0E1211'), rc, smoothstep(1.0, 4.8, h));
    rc = mix(rc, color('#57594F'), smoothstep(4.8, 5.4, h).mul(float(1).sub(smoothstep(5.4, 6.6, h))).mul(0.35));
    // the swell breaking on the rock: white water thrown up the low faces in slow surges
    const rel = positionLocal.xz;
    const surge = sin(time.mul(0.6).add(atan(rel.y, rel.x).mul(5)).add(length(rel).mul(0.12))).mul(0.5).add(0.5);
    const spray = mx_noise_float(vec3(positionLocal.mul(vec3(0.25, 0.6, 0.25)).add(vec3(0, time.mul(0.4), 0)))).mul(0.5).add(0.5);
    const reach = surge.mul(surge).mul(3.5).add(0.6);
    const wash = float(1).sub(smoothstep(reach.mul(0.4), reach, h)).mul(smoothstep(0.3, 0.75, spray)).mul(max(n.y, 0.25));
    const lit = HALO_COL.mul(beamLit(positionWorld).mul(0.06));
    // an elder's pulse behind the island catches the tops and the edges turned toward it
    const rim = eG.mul(max(dot(n, eldersDir), 0).pow(2).mul(0.05).add(n.y.max(0).mul(0.008)));
    rockMat.colorNode = hazed(mix(rc.mul(lightK).mul(0.55), color('#6E726C'), wash.mul(0.8)).add(lit).add(rim), islandHaze.mul(1.08));
  }
  const rockMesh = new THREE.Mesh(rockGeo, rockMat);
  rockMesh.name = 'island';
  islandG.add(rockMesh);

  // ---- the sea ----
  const seaMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  const xz = positionLocal.xz;
  const camD = length(xz.sub(vec2(0, 26)));
  let dx = float(0), dz = float(0), dy = float(0), nx = float(0), nz = float(0), ny = float(0);
  for (const w of WAVES) {
    const k = (2 * Math.PI) / w.l;
    const om = Math.sqrt(9.8 * k) * 0.42;
    const q = 0.5 / (k * w.a * WAVES.length);
    const D = [Math.cos(w.ang), Math.sin(w.ang)];
    const fade = float(1).sub(smoothstep(w.l * 5, w.l * 14, camD));
    const f = xz.x.mul(D[0] * k).add(xz.y.mul(D[1] * k)).sub(time.mul(om)).add(w.ph);
    const A = fade.mul(w.a);
    const c = cos(f), s = sin(f);
    dx = dx.add(A.mul(q * D[0]).mul(c));
    dz = dz.add(A.mul(q * D[1]).mul(c));
    dy = dy.add(A.mul(s));
    nx = nx.add(A.mul(D[0] * k).mul(c));
    nz = nz.add(A.mul(D[1] * k).mul(c));
    ny = ny.add(A.mul(q * k).mul(s));
  }
  seaMat.positionNode = vec3(positionLocal.x.add(dx), dy, positionLocal.z.add(dz));
  const vH = varying(dy, 'vSeaH');
  const vN = varying(vec3(nx.negate(), float(1).sub(ny), nz.negate()), 'vSeaN');

  const wd = positionWorld.sub(cameraPosition);
  const wdist = length(wd);
  const v = wd.div(wdist);
  // chop: short waves on the swell as an irregular tilt from drifting noise (two lookups, one per
  // axis), plus a little crossed sine; regular sines alone read as zebra stripes at a grazing angle
  const chopP = positionWorld.xz;
  const chopK = float(1).sub(smoothstep(30, 140, wdist)).mul(0.17).add(0.035);
  const tx = mx_noise_float(vec3(chopP.mul(vec2(0.3, 0.5)), time.mul(0.12)));
  const tz = mx_noise_float(vec3(chopP.mul(vec2(0.5, 0.3)).add(17.3), time.mul(0.1)));
  const tw = sin(chopP.x.mul(1.4).sub(chopP.y.mul(2.4)).add(time.mul(0.5))).mul(0.22);
  const n = normalize(vN.add(vec3(tx.add(tw), 0, tz.sub(tw)).mul(chopK)));

  // ---- the water: deep, cold and near black. Light that gets in (a beam's swathe, the lantern
  // round the island, an elder's pulse) scatters just under the surface, emerald where the water is
  // clear and violet where it is churned, and dies within a metre or two; what comes back from
  // below that is nothing. On top, a true Fresnel reflection of the dark sky and sharp glints. ----
  const crest = smoothstep(-0.9, 1.3, vH);
  const cosV = max(dot(n, v.negate()), 0);
  const rd = reflect(v, n);
  const rdUp = normalize(vec3(rd.x, rd.y.max(0.002), rd.z));
  // Schlick with water's 2% at normal incidence: dark close to, a mirror toward the horizon
  const fres = float(1).sub(cosV).pow(5).mul(0.98).add(0.02);
  // where the water is held in shadow: under the calendar, and in the lee at the foot of every rock
  const rel = toIsland(positionWorld.xz);
  let surfK = float(0), line = float(0), lee = float(0);
  for (const k of rocks) {
    const e = length(rel.sub(vec2(k.x, k.z)).div(vec2(k.sx * 1.04, k.sz * 1.04)));
    surfK = max(surfK, float(1).sub(smoothstep(0.82, 1.45, e)));
    const de = e.sub(0.97).div(0.09);
    line = max(line, exp(de.mul(de).negate()));
    lee = max(lee, float(1).sub(smoothstep(0.9, 1.7, e)));
  }
  const calFoot = length(positionWorld.xz.sub(vec2(0, 0.6)).div(vec2(BOX_W * 0.62, 3.2)));
  const shade = float(1).sub(float(1).sub(smoothstep(0.35, 1.0, calFoot)).mul(0.85)).mul(float(1).sub(lee.mul(0.7)));

  // the body: what deep water sends back is almost nothing; a little more through the crests
  let body = mix(color('#010203'), color('#03070A'), crest).mul(max(dot(n, moon), 0).mul(0.5).add(0.5));
  // light going into the water here
  const swathe = beamOnCloud(positionWorld);
  const lampD = length(positionWorld.xz.sub(lampU.xz));
  const lampNear = exp(lampD.mul(-0.011)).mul(facing(cameraPosition).mul(0.7).add(0.2).add(glareU.mul(2.5)));
  const eLum = dot(eG, vec3(0.3, 0.5, 0.2));
  const inL = swathe.add(lampNear.mul(0.6)).add(eLum.mul(eldersToward(v)).mul(0.1)).mul(shade);
  // scattered back from just under the surface: strongest in the thin water at a crest's top, more
  // when seen through it at a slant; emerald through the thin crests, violet lower on the swell and
  // where the water is churned
  const hue = mx_noise_float(vec3(chopP.mul(vec2(0.05, 0.08)), time.mul(0.03))).mul(0.5).add(0.5);
  const sssCol = mix(color('#12A57A'), color('#7038B8'), smoothstep(0.3, 0.75, hue.add(float(1).sub(crest).mul(0.35)).sub(0.12)));
  const slant = float(1).sub(cosV);
  const thin = crest.mul(crest).mul(slant.mul(slant).mul(1.6).add(0.05));
  // a trace of it is always there close in, as if something in the water gave off a little light
  // what gets in is compressed: the glare floods the surface but only so much reaches under it
  const inW = inL.div(inL.add(1));
  let lum = sssCol.mul(inW.add(float(1).sub(smoothstep(10, 70, wdist)).mul(0.05)).mul(thin.mul(0.9).add(0.008)));
  // a little way down the same light, broken into slow patches; offset along the view ray so it sits
  // under the surface rather than on it, and much fainter, then gone
  const nearK = float(1).sub(smoothstep(30, 120, wdist));
  const sink = v.xz.div(v.y.negate().max(0.12));
  const deepP = positionWorld.xz.add(sink.mul(1.8));
  const deepN = mx_noise_float(vec3(deepP.mul(0.22), time.mul(0.05))).mul(0.5).add(0.5);
  lum = lum.add(sssCol.mul(inW.mul(smoothstep(0.45, 0.85, deepN)).mul(0.04).mul(nearK.mul(0.7).add(0.3))));
  // motes: a few points of light hanging in the dark further down, near the calendar only
  const moteP = positionWorld.xz.add(sink.mul(3.5)).mul(0.9);
  const mCell = floor(moteP), mFr = fract(moteP).sub(0.5);
  const mh = hash(mCell.x, mCell.y);
  const mote = float(1).sub(smoothstep(0.0, 0.12, length(mFr.sub(vec2(hash(mCell.y, mCell.x), mh).sub(0.5).mul(0.6)))))
    .mul(smoothstep(0.955, 0.985, mh)).mul(sin(time.mul(0.4).add(mh.mul(40))).mul(0.5).add(0.5));
  lum = lum.add(sssCol.mul(mote.mul(float(1).sub(smoothstep(8, 40, wdist))).mul(inW.mul(0.5).add(0.02)).mul(0.25)));

  // the reflection: the sky (near black, until the glare or a pulse lights it) by Fresnel
  let sea = mix(body, sky(rdUp), fres.mul(shade.mul(0.6).add(0.4)));
  // wind streaks: long faint lines of sheen down the wind, mid distance
  const W = [Math.cos(1.9), Math.sin(1.9)];
  const along = chopP.x.mul(W[0]).add(chopP.y.mul(W[1])), across = chopP.y.mul(W[0]).sub(chopP.x.mul(W[1]));
  const sN = mx_noise_float(vec3(along.mul(0.008), across.mul(0.2), time.mul(0.015)));
  const streak = smoothstep(0.3, 0.7, sN).mul(smoothstep(25, 90, wdist)).mul(float(1).sub(smoothstep(350, 900, wdist)));
  sea = sea.add(color('#0A0E0E').mul(streak.mul(0.4)));
  // the beam: a moving lit swathe on the water under it, and the lamp glinting sharp on the crests
  const toLamp = normalize(lampU.sub(positionWorld));
  const gl = max(dot(rd, toLamp), 0);
  sea = sea.add(HALO_COL.mul(swathe.mul(pow(gl, 14).mul(0.4).add(0.01))));
  const glint = pow(gl, 1400).mul(facing(cameraPosition).mul(2.4).add(0.3).add(glareU.mul(5))).mul(crest.mul(0.8).add(0.2));
  sea = sea.add(LAMP_COL.mul(glint.mul(0.6)));
  // an elder's pulse glints on the crests toward it, broken up by the chop
  const eg = pow(max(dot(rd, eldersDir), 0), 320).mul(crest.mul(0.85).add(0.15));
  sea = sea.add(eG.mul(eg.mul(0.35)));
  // white water: near, on the swell's peaks; far off, a cap now and then that breaks and goes
  const near = float(1).sub(smoothstep(50, 200, wdist));
  const brk = mx_noise_float(vec3(positionWorld.xz.mul(vec2(0.25, 0.45)), time.mul(0.04)));
  const cap = smoothstep(1.5, 2.1, vH.add(brk.mul(0.5)));
  const foamLit = inL.mul(0.6).add(0.25);
  sea = mix(sea, color('#3A3F3A').mul(foamLit), cap.mul(near).mul(0.45));
  const wc = mx_noise_float(vec3(chopP.mul(vec2(0.05, 0.11)), time.mul(0.2)));
  const farBand = smoothstep(110, 240, wdist).mul(float(1).sub(smoothstep(700, 1500, wdist)));
  sea = mix(sea, color('#4A4F4A').mul(foamLit), smoothstep(0.6, 0.74, wc.add(vH.mul(0.12))).mul(farBand).mul(0.5));
  // heavier haze on the water than in the air, so the far sea goes into the horizon
  // the light from under the surface comes through where the surface does not reflect, and is seen
  // through the air's haze rather than the sea's heavier one, so it carries to the island
  const seaHazed = mix(sea, sky(v), hazeK(wdist, 0.0052))
    .add(lum.mul(float(1).sub(fres)).mul(float(1).sub(hazeK(wdist, islandHaze.mul(1.2)))));
  // surf round the island, in island space, kept clearer than the water by the island's own haze:
  // a pale line breaking where each rock meets the water, and white water thrown out round it
  const ang = atan(rel.y, rel.x);
  const surge = sin(time.mul(0.6).add(ang.mul(5)).add(length(rel).mul(0.12))).mul(0.5).add(0.5);
  const torn = mx_noise_float(vec3(rel.mul(0.12), time.mul(0.12))).mul(0.5).add(0.5);
  const surf = smoothstep(0.35, 0.8, surfK.mul(surge.mul(0.5).add(0.6)).mul(torn.mul(0.7).add(0.5)))
    .max(line.mul(smoothstep(0.35, 0.6, torn)).mul(0.9));
  const surfCol = mix(color('#6A6F68').mul(lampNear.mul(0.5).add(swathe).add(eLum.mul(0.1)).add(0.35)), sky(v), hazeK(wdist, islandHaze.mul(1.15)));
  seaMat.colorNode = mix(seaHazed, surfCol, surf.mul(0.75));
  const seaMesh = new THREE.Mesh(seaGeometry(mobile ? { rows: 72, cols: 88 } : {}), seaMat);
  seaMesh.position.y = SEA_Y;
  // The sea writes no depth and draws after the other opaques, so it is still hidden behind the
  // calendar and the rock. With no depth the SSGI pass treats it as sky and skips it: traced, the
  // sea's half of the screen doubled the frame time for bounce light nobody could see.
  seaMat.depthWrite = false;
  seaMesh.renderOrder = 10;
  seaMesh.frustumCulled = false;
  seaMesh.name = 'sea';
  group.add(seaMesh);

  // ---- the cloud ceiling ----
  const cloudMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const cp = positionWorld.xz.add(vec2(time.mul(0.6), 0));
  const cn = mx_noise_float(vec3(cp.mul(vec2(0.005, 0.016)), 1.0)).add(mx_noise_float(vec3(cp.mul(vec2(0.014, 0.04)), 3.0)).mul(0.45));
  let cloud = mix(color('#09080C'), color('#121017'), smoothstep(-0.7, 0.7, cn));
  // the beam running along the underside, and the lamp's glow where it lights the cloud base
  const lit = beamOnCloud(positionWorld);
  cloud = cloud.add(color('#4E4C3C').mul(lit.mul(cn.mul(0.3).add(0.85))));
  const ld = length(positionWorld.xz.sub(lampU.xz));
  cloud = cloud.add(color('#6E6C5C').mul(exp(ld.mul(-0.025)).mul(0.6).add(exp(ld.mul(-0.006)).mul(0.06)))
    .mul(facing(cameraPosition).mul(0.6).add(0.4).add(glareU.mul(1.2))));
  // a pulse lights the underside of the whole ceiling, most toward it and out over the far water,
  // the thinner cloud more than the thick
  const cv = normalize(positionWorld.sub(cameraPosition));
  cloud = cloud.add(eG.mul(eldersToward(cv).mul(smoothstep(0.6, 0.05, cv.y)).mul(0.03).add(0.002)).mul(float(1.15).sub(smoothstep(-0.7, 0.7, cn).mul(0.5))));
  cloudMat.colorNode = cloud;
  const cloudMesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000, 1, 1), cloudMat);
  cloudMesh.rotation.x = Math.PI / 2;
  cloudMesh.position.y = CLOUD_Y;
  // depthless like the sea, for the same reason: traced by SSGI the ceiling cost a frame in twenty
  cloudMat.depthWrite = false;
  cloudMesh.renderOrder = 10;
  cloudMesh.name = 'cloud';
  group.add(cloudMesh);

  // ---- the lighthouse: stone tower, corbelled gallery, lantern, dome; a cottage at its foot ----
  const lh = new THREE.Group();
  lh.rotation.z = LEAN;
  const GALLERY = 44.2, LANT0 = 46, LANT1 = 51.5;
  const prof = [[10.6, -3], [10.6, 1.4], [9.6, 2.2], [8.8, 8]];
  for (let y = 10; y <= 38; y += 2) prof.push([8.8 - ((y - 8) / 32) * 1.6, y]);
  prof.push([7.2, 39.6], [7.7, 40.5], [8.5, 41.5], [9.4, 42.4], [10.2, 43.2], [10.2, GALLERY], [5.4, GALLERY], [5.4, LANT0]);
  const lathe = new THREE.LatheGeometry(prof.map(([rr, y]) => new THREE.Vector2(rr, y)), 44);
  {
    // chipped: stone gone from the face here and there, more under the gallery's lip
    const p = lathe.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rr = Math.hypot(x, z);
      if (y < 3 || y > GALLERY - 0.01 || rr < 6) continue;
      const a = Math.atan2(z, x);
      const chip = Math.max(0, Math.sin(a * 5.3 + y * 0.37) * Math.sin(y * 1.7 - a * 3.1) - 0.45) * (y > 40 ? 1.6 : 1);
      const k = 1 - chip * 0.1;
      p.setXYZ(i, x * k, y, z * k);
    }
    lathe.computeVertexNormals();
  }
  const towerGeo = tinted(lathe, '#3F3C36');
  // heavy corbels under the gallery, a few fallen
  const corbels = [];
  for (let i = 0; i < 22; i++) {
    if (i === 6 || i === 15) continue;
    const a = (i / 22) * Math.PI * 2;
    corbels.push(new THREE.BoxGeometry(1.6, 2.4, 1.0).translate(8.2, 41.6, 0).rotateY(-a));
  }
  const corbelGeo = tinted(mergeGeometries(corbels.map((g) => g.toNonIndexed())), '#3A3732');
  const domeProf = [[5.0, LANT1], [5.0, LANT1 + 0.5], [4.2, LANT1 + 2.3], [2.6, LANT1 + 4], [0.9, LANT1 + 5.2], [0.5, LANT1 + 6.6], [0, LANT1 + 6.8]]
    .map(([rr, y]) => new THREE.Vector2(rr, y));
  const domeGeo = tinted(new THREE.LatheGeometry(domeProf, 20), '#1E1E1F', 1);
  // the gallery railing: posts with gaps, one bent out; the rails broken into arcs
  const iron = [];
  for (let i = 0; i < 30; i++) {
    if ([3, 4, 11, 17, 18, 19, 25].includes(i)) continue;
    const a = (i / 30) * Math.PI * 2;
    const post = new THREE.BoxGeometry(0.32, 2.6, 0.32).translate(0, 1.3, 0);
    if (i === 10) post.rotateZ(-0.45);
    if (i === 23) post.rotateX(0.3);
    iron.push(post.translate(9.8, GALLERY, 0).rotateY(-a));
  }
  for (const [a0, a1, y] of [[0.2, 2.75, 2.5], [3.5, 5.6, 2.5], [0.2, 1.4, 1.3], [2.2, 4.9, 1.3]]) {
    iron.push(new THREE.TorusGeometry(9.8, 0.16, 3, 36, a1 - a0).rotateX(Math.PI / 2).rotateY(-a0).translate(0, GALLERY + y, 0));
  }
  const ironGeo = tinted(mergeGeometries(iron.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { if (g.attributes.uv) g.deleteAttribute('uv'); return g; })), '#1E1D1D', 1);

  // the keeper's cottage, low, on the rock to the right of the tower, half its roof gone to the
  // rafters, and a wall along the edge
  const house = tinted(new THREE.BoxGeometry(11, 6, 7).translate(16, 1.2, 3), '#3B3832');
  const slope = (x0, x1) => [1, -1].map((sgn) => new THREE.BoxGeometry(x1 - x0, 0.35, 5.2).rotateX(sgn * 0.687).translate((x0 + x1) / 2, 5.9, 3 + sgn * 1.95));
  const roof = tinted(mergeGeometries([...slope(10.2, 16.4)].map((g) => g.toNonIndexed())), '#1D1E20', 1);
  const rafters = [];
  for (const x of [17.3, 18.7, 21.0]) for (const sgn of [1, -1]) {
    rafters.push(new THREE.BoxGeometry(0.3, 0.3, 5.1).rotateX(sgn * 0.687).translate(x, 5.9, 3 + sgn * 1.95));
  }
  rafters.push(new THREE.BoxGeometry(0.3, 0.3, 5.1).rotateX(0.2).rotateZ(0.5).translate(19.8, 4.9, 4.2));   // one fallen
  rafters.push(new THREE.BoxGeometry(5.4, 0.3, 0.3).translate(18.6, 7.4, 3));                               // the ridge beam, short
  const rafterGeo = tinted(mergeGeometries(rafters.map((g) => g.toNonIndexed())), '#24221F', 1);
  const gable = tinted(new THREE.BoxGeometry(0.7, 2.4, 4.2).translate(21.2, 5.2, 2.6), '#3B3832');
  const chim = tinted(new THREE.BoxGeometry(1.4, 3.6, 1.4).translate(20, 7.2, 3), '#33312C');
  const wall = tinted(new THREE.BoxGeometry(20, 2.2, 0.8).translate(8, -0.3, 11.5), '#3E3C36');
  // the landing stair, down the front of the rock to the water, two steps gone and one slumped
  const stair = [];
  for (let i = 0; i < 10; i++) {
    if (i === 5 || i === 6) continue;
    const top = 0.6 - i * 1.02 - (i === 7 ? 0.5 : 0), z = 12.5 + i * 1.6;
    const s = new THREE.BoxGeometry(3.6, top + 10, 1.7).translate(-10, (top - 10) / 2, z);
    if (i === 7) s.rotateZ(0.04);
    stair.push(s);
  }
  stair.push(new THREE.BoxGeometry(6.5, 1.2, 4).translate(-10, -8.9, 29));
  const stairGeo = tinted(mergeGeometries(stair.map((g) => g.toNonIndexed())), '#4A4740');

  const stoneMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  {
    const tint = attribute('tint', 'vec4');
    const nW = normalWorld;
    const lightK = max(dot(nW, moon), 0).mul(0.75).add(nW.y.max(0).mul(0.15)).add(0.14);
    const lp = positionLocal;
    const ang = atan(lp.z, lp.x);
    const R = length(lp.xz);
    const isStone = float(1).sub(tint.w);
    // courses of dressed stone, staggered, each block a little different; some gone, more low down
    // and under the gallery
    const row = lp.y.div(1.3);
    const rowId = floor(row);
    const per = ang.mul(R).div(2.2).add(rowId.mul(0.5));
    const colId = floor(per);
    const cell = hash(rowId, colId);
    const fy = fract(row), fx = fract(per);
    const joint = max(smoothstep(0.14, 0.0, min(fy, float(1).sub(fy))), smoothstep(0.08, 0.0, min(fx, float(1).sub(fx))));
    const gapK = smoothstep(14, 2, lp.y).add(smoothstep(34, 42, lp.y)).mul(0.04).add(0.035);
    const gone = smoothstep(float(1).sub(gapK), float(1).sub(gapK).add(0.004), hash(colId.add(3.1), rowId.add(7.7)));
    // rust from the gallery's iron and salt from the lantern, running down the tower in streaks
    const sN = mx_noise_float(vec3(ang.mul(9), lp.y.mul(0.04), 2.0)).mul(0.5).add(0.5);
    const rust = smoothstep(0.58, 0.82, sN).mul(smoothstep(GALLERY - 24, GALLERY - 1, lp.y));
    const saltN = mx_noise_float(vec3(ang.mul(14), lp.y.mul(0.03), 9.0)).mul(0.5).add(0.5);
    const salt = smoothstep(0.66, 0.85, saltN).mul(smoothstep(GALLERY - 16, GALLERY - 2, lp.y));
    const blot = mx_noise_float(vec3(ang.mul(4), lp.y.mul(0.12), 5.0)).mul(0.5).add(0.5);
    // the base, dark with weather and weed
    const baseBand = smoothstep(7, 1.5, lp.y);
    // slit windows on a slow spiral up the tower, and the door at its foot; one window faintly
    // lit; rust run down from each sill
    let slit = float(0), litW = float(0), sill = float(0);
    for (const [y0, a0, on] of [[3.2, 1.8, 0], [13, 1.4, 0], [22, 1.85, 1], [31, 1.3, 0], [38, 1.65, 0]]) {
      const hgt = y0 < 5 ? 4.2 : 2.6, wid = y0 < 5 ? 0.13 : 0.06;
      const da = abs(ang.sub(a0));
      const m = smoothstep(wid, wid * 0.6, da).mul(smoothstep(0, 0.2, lp.y.sub(y0))).mul(smoothstep(0, 0.2, float(y0 + hgt).sub(lp.y)));
      slit = max(slit, m);
      if (on) litW = max(litW, m);
      if (y0 > 5) sill = max(sill, smoothstep(wid * 2.4, wid * 0.7, da).mul(smoothstep(y0 - 9, y0 - 0.2, lp.y)).mul(smoothstep(y0 + 0.1, y0 - 0.3, lp.y)));
    }
    const isTower = smoothstep(10.9, 10.4, R).mul(isStone).mul(smoothstep(GALLERY + 0.5, GALLERY - 0.5, lp.y).max(0.0));
    slit = slit.mul(isTower); litW = litW.mul(isTower);
    const t = isTower;
    let base = tint.xyz.mul(cell.mul(0.18).add(0.91).mul(t).add(float(1).sub(t)));
    base = base.mul(float(1).sub(joint.mul(0.22).mul(t)));
    base = base.mul(float(1).sub(blot.mul(0.25).mul(isStone)));
    base = mix(base, color('#4B3020'), rust.max(sill).mul(0.55).mul(t));
    base = mix(base, color('#6A6B63'), salt.mul(0.35).mul(t));
    base = mix(base, color('#151815'), baseBand.mul(0.72).mul(isStone));
    base = mix(base, color('#0B0C0D'), gone.mul(t));
    // the gallery and dome catch a little of the lamp
    const lampSpill = smoothstep(GALLERY - 3, GALLERY + 1, lp.y).mul(float(1).sub(smoothstep(LANT1 + 2, LANT1 + 7, lp.y)))
      .mul(facing(cameraPosition).mul(0.5).add(0.12).add(glareU));
    const beam = HALO_COL.mul(beamLit(positionWorld).mul(0.06));
    const rim = eG.mul(max(dot(nW, eldersDir), 0).pow(2).mul(0.05));
    const shade = mix(base.mul(lightK).mul(0.6), color('#040505'), slit).add(rim).add(color('#7A6A3A').mul(litW.mul(0.3))).add(beam);
    stoneMat.colorNode = hazed(shade.add(LAMP_COL.mul(lampSpill.mul(0.12))), islandHaze);
  }
  const stone = new THREE.Mesh(mergeGeometries([towerGeo, corbelGeo, domeGeo, ironGeo]), stoneMat);
  stone.name = 'tower';
  lh.add(stone);
  const outbuild = new THREE.Mesh(mergeGeometries([house, roof, rafterGeo, gable, chim, wall, stairGeo]), stoneMat);
  outbuild.name = 'cottage';
  islandG.add(outbuild);

  // the lantern room: dark glass between iron astragals, the lamp behind it showing pane by pane,
  // dim and uneven and sickly, one pane dark; brightest as a beam swings toward the viewer
  const glassMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  {
    const a = atan(positionLocal.z, positionLocal.x).mul(12 / (2 * Math.PI)).add(6);
    const pane = floor(a);
    const bar = smoothstep(0.1, 0.04, abs(fract(a).sub(0.5)).sub(0.4).abs());
    const ph = hash(pane, float(4.2));
    const yy = positionLocal.y.add(ph.sub(0.5).mul(0.9)).div(1.5);
    const core = exp(yy.mul(yy).negate());
    const dark = abs(pane.sub(8)).lessThan(0.5).select(0.04, 1);     // the pane just right of the viewer's line
    const level = ph.mul(0.6).add(0.4).mul(dark);
    const sick = mix(LAMP_COL, color('#BFCB86'), hash(pane, float(9.1)).mul(0.7));
    const glow = facing(cameraPosition).mul(2.4).add(0.35).add(glareU.mul(6));
    const glass = color('#111315').add(sick.mul(core.mul(glow).mul(level).mul(0.7)));
    glassMat.colorNode = hazed(mix(glass, color('#0C0C0D'), bar), islandHaze.mul(0.9));
  }
  const glassMesh = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, LANT1 - LANT0, 24, 1, true), glassMat);
  glassMesh.position.y = (LANT0 + LANT1) / 2;
  lh.add(glassMesh);
  lh.name = 'lighthouse';
  islandG.add(lh);

  // ---- fog ----
  const ALL_FOGS = [
    { name: 'fog-near', d: () => 150, height: 15, speed: 1.6, dens: 0.45, feat: 16, seed: 1.3 },
    { name: 'fog-mid', d: () => 320, height: 24, speed: 1.2, dens: 0.55, feat: 30, seed: 2.7 },
    { name: 'fog-island', d: () => place.dist - 46, height: 64, speed: 0.9, dens: 0.75, feat: 20, seed: 3.9, swallow: 0.5 },
    { name: 'fog-behind', d: () => place.dist + 70, height: 55, speed: 0.7, dens: 0.8, feat: 36, seed: 5.1 },
    { name: 'fog-far', d: () => place.dist + 420, height: 90, speed: 0.5, dens: 0.55, feat: 75, seed: 6.6 },
  ];
  // Mobile skips two intermediate banks to cut transparent 3D-noise fragment overdraw by 40%.
  const FOGS = mobile ? [ALL_FOGS[0], ALL_FOGS[2], ALL_FOGS[4]] : ALL_FOGS;
  const fogGeo = new THREE.PlaneGeometry(2, 1, 1, 1).translate(0, 0.5, 0);
  const fogs = FOGS.map((f) => {
    const m = new THREE.Mesh(fogGeo, fogBank(f));
    m.name = f.name;
    m.renderOrder = 12;          // over the elders' far sky, sorted with the figures by distance
    m.frustumCulled = false;
    group.add(m);
    return { mesh: m, f };
  });

  // ---- the figures ----
  const figMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  {
    const u = uv();
    const x = u.x.sub(0.5).mul(2).abs(), y = u.y;
    const wob = mx_noise_float(vec3(positionWorld.x.mul(0.5), y.mul(4), time.mul(0.3))).mul(0.14);
    // tall, narrowing to the shoulders, a small head, the feet lost in the rock
    const body = mix(float(0.62), float(0.38), y).mul(smoothstep(0.87, 0.8, y));
    const head = float(0.24).mul(smoothstep(0.99, 0.92, y)).mul(smoothstep(0.8, 0.87, y));
    const w = max(body, head);
    const a = smoothstep(w.add(0.2), w.sub(0.25), x.add(wob)).mul(smoothstep(0.0, 0.2, y));
    const p = positionWorld, fd = length(p.sub(cameraPosition));
    const col = color('#040506').add(HALO_COL.mul(beamLit(p).mul(0.05)));
    figMat.colorNode = mix(col, sky(normalize(p.sub(cameraPosition))), hazeK(fd, islandHaze).mul(0.6));
    figMat.opacityNode = a.mul(0.85);
  }
  const figGeo = new THREE.PlaneGeometry(2.6, 8.4).translate(0, 3.9, 0);
  // where they stand, found by dropping a ray onto the rock
  const probe = new THREE.Mesh(rockGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
  const ground = (x, z) => {
    ray.set(from.set(x, 60, z), down);
    const hit = ray.intersectObject(probe, false)[0];
    return hit && hit.point.y > -8.5 ? hit.point.y : null;
  };
  const fr = rng(77);
  const SPOTS = [
    [[-4, 13], [9, 12.5], [-16, 9], [3, 16]],   // the one that moves between sweeps
    [[14, 8.6]],                                   // by the cottage
    [[-21, 2]],
    [[27, 5]],
    [[-8, 14.5]],                                  // at the head of the stair
  ];
  const figs = SPOTS.map((spots, i) => {
    const m = new THREE.Mesh(figGeo, figMat);
    m.name = `figure-${i}`;
    m.renderOrder = 12;
    m.frustumCulled = false;
    const [x, z] = spots[0];
    const y = ground(x, z) ?? 0;
    m.position.set(x, y, z);
    m.scale.setScalar(0.9 + fr() * 0.35);
    islandG.add(m);
    return { m, spots, spot: 0, x, z, y, fx: x, fz: z, fy: y, t0: 0, moving: false, next: 2 + fr() * 12 };
  });
  const pause = () => (fr() < 0.3 ? 18 + fr() * 30 : 2.5 + fr() * 9);
  let lastHop = 0, wasAway = true;

  function updateFigures(t, camera) {
    for (const f of figs) {
      if (f.moving) {
        const k = Math.min(1, (t - f.t0) / 1.6), e = k * k * (3 - 2 * k);
        f.m.position.set(f.fx + (f.x - f.fx) * e, f.fy + (f.y - f.fy) * e + Math.sin(k * Math.PI * 2) * 0.08, f.fz + (f.z - f.fz) * e);
        if (k >= 1) { f.moving = false; f.next = t + pause(); }
      } else if (t >= f.next) {
        const [hx, hz] = f.spots[f.spot];
        const a = fr() * Math.PI * 2, d = 0.5 + fr() * 0.5;
        const nx = THREE.MathUtils.clamp(f.x + Math.cos(a) * d, hx - 1.8, hx + 1.8);
        const nz = THREE.MathUtils.clamp(f.z + Math.sin(a) * d, hz - 1.8, hz + 1.8);
        const ny = ground(nx, nz);
        if (ny === null) { f.next = t + 1; continue; }
        f.fx = f.x; f.fy = f.y; f.fz = f.z; f.x = nx; f.y = ny; f.z = nz; f.t0 = t; f.moving = true;
      }
    }
    // the mover: once the beam has gone round the back, it is somewhere else
    const away = facingAt(camera ? camera.position : new THREE.Vector3(0, 1, place.camZ)) === 0 && glareU.value < 0.01;
    if (away && !wasAway && t - lastHop > 14 && fr() < 0.6) {
      const f = figs[0];
      f.spot = (f.spot + 1 + Math.floor(fr() * (f.spots.length - 1))) % f.spots.length;
      const [x, z] = f.spots[f.spot];
      const y = ground(x, z);
      if (y !== null) { f.moving = false; f.x = x; f.y = y; f.z = z; f.m.position.set(x, y, z); f.next = t + pause(); lastHop = t; }
    }
    wasAway = away;
  }

  function update(t, camera) {
    updateLighthouse(t, camera);
    islandG.position.copy(ISLAND);
    islandG.rotation.y = place.yaw;
    for (const { mesh, f } of fogs) {
      const d = f.d();
      mesh.position.set(0, SEA_Y - 1.5, place.camZ - d);
      mesh.scale.set(d * 0.8, f.height * 1.9 + 4, 1);
    }
    updateFigures(t, camera);
  }
  update(0);

  scene.add(group);
  return { group, update };
}
