/* The world behind the calendar: a night sea under a low cloud ceiling, and far out to the right an
 * old lighthouse on a rocky island. The calendar is drawn in the flat diagram style; this is not.
 * Everything out here is continuous tone, faded and distant, so the calendar reads as the one
 * illustrated thing hanging in a real, cold place.
 *
 * The sea is a slow Gerstner swell with a finer chop near the camera. Its colour is a dark body
 * under a Fresnel reflection of the sky above it, so the lamp's halo lies on the water as a broken
 * path. A heavier haze than the rest of the scene eats the far water into the horizon. The cloud
 * ceiling is soft noise, lit from below where a beam runs along it.
 *
 * The lighthouse is a heavy stone tower, streaked and stained, with a dark lantern room and a
 * keeper's cottage at its foot, on a crag of black rock with surf breaking round it. It keeps its
 * own lighter haze so it stays a presence rather than vanishing, about half lost.
 *
 * Draws: sea, cloud, rock, stone (tower, dome and cottage merged), lantern. */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  color, mix, smoothstep, float, vec2, vec3, positionWorld, positionLocal, abs, max, Fn, normalize, cameraPosition,
  positionWorldDirection, length, exp, fog, varying, sin, cos, dot, mx_noise_float, reflect, pow, atan, fract,
  normalWorld, attribute,
} from 'three/tsl';
import { calDist } from './atmosphere.js';
import { SEA_Y, CLOUD_Y, LAMP, ISLAND, lampU, lampTime, lampHalo, beamOnCloud, facing, updateLighthouse } from './lighthouse.js';

// the sky: a faint sickly afterglow along the horizon under a bruised, closed ceiling
const SEA_HAZE = color('#1C2124');
const GLOW = color('#434A3E');
const SKY_MID = color('#2A2832');
const SKY_TOP = color('#1C1A22');
const LAMP_COL = color('#E8E0A8');

const sky = Fn(([d]) => {
  const e = d.y;
  let c = mix(GLOW, SKY_MID, smoothstep(0.0, 0.05, e));
  c = mix(c, SKY_TOP, smoothstep(0.03, 0.25, e));
  c = mix(c, SEA_HAZE, smoothstep(0.0, -0.03, e));
  return c.add(LAMP_COL.mul(lampHalo(cameraPosition, d)).mul(0.6));
});

/** Haze factor from the calendar on back, the same for everything out there. */
const hazeK = (dist, rate = 0.0032) => float(1).sub(exp(max(dist.sub(calDist.add(6)), 0).mul(-rate)));
const hazed = (col, rate) => {
  const d = length(positionWorld.sub(cameraPosition));
  return mix(col, sky(normalize(positionWorld.sub(cameraPosition))), hazeK(d, rate));
};

// Gerstner swell: long, heavy, slow; short waves fade out with distance before they can shimmer
const WAVES = [
  { l: 42, a: 0.85, ang: 1.75, ph: 0.0 },
  { l: 27, a: 0.55, ang: 2.25, ph: 1.3 },
  { l: 17, a: 0.34, ang: 1.25, ph: 2.1 },
  { l: 10.5, a: 0.2, ang: 2.6, ph: 4.0 },
  { l: 6.4, a: 0.11, ang: 1.95, ph: 5.2 },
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
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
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

/** A crag: an icosphere pushed out and in by a few seeded lumps, faceted, its top cut flat. */
function crag(r, { sx, sy, sz, top = Infinity, lumps = 9, detail = 2 }) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const dirs = Array.from({ length: lumps }, () => new THREE.Vector3(r() * 2 - 1, r() * 1.4 - 0.4, r() * 2 - 1).normalize());
  const amps = dirs.map(() => (r() - 0.35) * 0.75);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let k = 1;
    dirs.forEach((d, j) => { k += amps[j] * Math.max(0, v.dot(d)) ** 3; });
    k += Math.sin(v.x * 7.1 + v.z * 3.3) * 0.04 + Math.sin(v.y * 9.7 - v.x * 4.1) * 0.035 + Math.sin(v.x * 17.3 - v.z * 11.9 + v.y * 5.1) * 0.025;
    v.multiplyScalar(k);
    p.setXYZ(i, v.x * sx, Math.min(v.y * sy, top), v.z * sz);
  }
  const flat = g.index ? g.toNonIndexed() : g;
  flat.deleteAttribute('uv');
  flat.computeVertexNormals();
  return flat;
}

/** A per-vertex tint (rgb, and w = 1 for iron rather than stone), so merged parts keep their own colour. */
function tinted(g, hex, iron = 0) {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count;
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 4] = c.r; a[i * 4 + 1] = c.g; a[i * 4 + 2] = c.b; a[i * 4 + 3] = iron; }
  g.setAttribute('tint', new THREE.BufferAttribute(a, 4));
  return g;
}

export function buildVoid(scene) {
  scene.backgroundNode = sky(positionWorldDirection);

  // Fog into the sky colour of the same pixel, starting just behind the calendar.
  const viewDir = normalize(positionWorld.sub(cameraPosition));
  const dist = length(positionWorld.sub(cameraPosition));
  scene.fogNode = fog(sky(viewDir), hazeK(dist));

  const group = new THREE.Group();
  group.name = 'void';
  const time = lampTime;
  const moon = normalize(vec3(-0.45, 0.55, 0.7));   // the diffuse light through the cloud, from the left
  const islandXZ = vec2(ISLAND.x, ISLAND.z);

  // ---- the island: one main crag and a few outcrops, their footprints known to the sea for surf ----
  const r = rng(1931);
  const rocks = [
    { x: 2, z: 0, sx: 25, sy: 15, sz: 19, top: 10, lumps: 11, y: -9 },
    { x: -23, z: -7, sx: 12, sy: 20, sz: 11, lumps: 9, y: -9 },
    { x: 24, z: -6, sx: 13, sy: 14, sz: 11, lumps: 9, y: -9.5 },
    { x: 37, z: 3, sx: 7, sy: 10, sz: 6, lumps: 6, y: -9.5 },
    { x: -36, z: 9, sx: 5, sy: 7, sz: 5, lumps: 5, y: -10 },
    { x: 10, z: 19, sx: 8, sy: 5, sz: 6, lumps: 6, y: -10.5 },
    { x: 48, z: 9, sx: 3.5, sy: 11, sz: 3.5, lumps: 4, y: -10 },
  ];
  const rockGeo = mergeGeometries(rocks.map((k) => crag(r, k).translate(k.x, k.y, k.z)));
  const rockMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  {
    const n = normalWorld;
    const lightK = max(dot(n, moon), 0).mul(0.6).add(n.y.max(0).mul(0.25)).add(0.12);
    const h = positionWorld.y.sub(SEA_Y);
    const grain = mx_noise_float(positionWorld.mul(0.35)).mul(0.5).add(0.5);
    let rc = mix(color('#26262A'), color('#3A3936'), grain.mul(0.6).add(n.y.max(0).mul(0.4)));
    // wet and weed-dark low down, a pale salt line above the wash
    rc = mix(color('#161A18'), rc, smoothstep(1.2, 4.5, h));
    rc = mix(rc, color('#55574F'), smoothstep(4.5, 5.2, h).mul(float(1).sub(smoothstep(5.2, 6.4, h))).mul(0.35));
    // the swell breaking on the rock: white water thrown up the low faces in slow surges
    const rel = positionWorld.xz.sub(vec2(ISLAND.x, ISLAND.z));
    const surge = sin(time.mul(0.9).add(atan(rel.y, rel.x).mul(5)).add(length(rel).mul(0.12))).mul(0.5).add(0.5);
    const spray = mx_noise_float(vec3(positionWorld.mul(vec3(0.25, 0.6, 0.25)).add(vec3(0, time.mul(0.4), 0)))).mul(0.5).add(0.5);
    const reach = surge.mul(surge).mul(3.5).add(0.6);
    const wash = float(1).sub(smoothstep(reach.mul(0.4), reach, h)).mul(smoothstep(0.3, 0.75, spray)).mul(max(n.y, 0.25));
    rockMat.colorNode = hazed(mix(rc.mul(lightK), color('#9A9F98'), wash.mul(0.8)), 0.0014);
  }
  const rockMesh = new THREE.Mesh(rockGeo, rockMat);
  rockMesh.position.copy(ISLAND);
  rockMesh.name = 'island';
  group.add(rockMesh);

  // ---- the sea ----
  const seaMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  const xz = positionLocal.xz;
  const camD = length(xz.sub(vec2(0, 26)));
  let dx = float(0), dz = float(0), dy = float(0), nx = float(0), nz = float(0), ny = float(0);
  for (const w of WAVES) {
    const k = (2 * Math.PI) / w.l;
    const om = Math.sqrt(9.8 * k) * 0.55;
    const q = 0.55 / (k * w.a * WAVES.length);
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
  // chop: short waves on the swell, as a tilt from crossed sines, fading before it can shimmer
  // chop: short waves on the swell as an irregular tilt from drifting noise (two lookups, one per
  // axis), plus a little crossed sine; regular sines alone read as zebra stripes at a grazing angle
  const chopP = positionWorld.xz;
  const chopK = float(1).sub(smoothstep(30, 140, wdist)).mul(0.2).add(0.04);
  const tx = mx_noise_float(vec3(chopP.mul(vec2(0.35, 0.6)), time.mul(0.18)));
  const tz = mx_noise_float(vec3(chopP.mul(vec2(0.6, 0.35)).add(17.3), time.mul(0.15)));
  const tw = sin(chopP.x.mul(1.7).sub(chopP.y.mul(2.9)).add(time.mul(0.7))).mul(0.25);
  const n = normalize(vN.add(vec3(tx.add(tw), 0, tz.sub(tw)).mul(chopK)));

  // a dark body, a little lifted where a facet faces the light through the cloud
  const body = mix(color('#0B0F12'), color('#18221F'), max(dot(n, moon), 0).pow(2));
  // Fresnel reflection of the sky; the lamp's halo in it is the light's broken path on the water
  const rd = reflect(v, n);
  const rdUp = normalize(vec3(rd.x, rd.y.max(0.002), rd.z));
  const fres = float(1).sub(max(dot(n, v.negate()), 0)).pow(5).mul(0.7).add(0.03);
  let sea = mix(body, sky(rdUp), fres);
  // the beam's glare on the water as it comes round: a sharper glint toward the lamp
  const toLamp = normalize(lampU.sub(positionWorld));
  const glint = pow(max(dot(rd, toLamp), 0), 900).mul(facing(cameraPosition).mul(1.6).add(0.25));
  sea = sea.add(LAMP_COL.mul(glint.mul(0.5)));
  // foam where the swell peaks, near only, soft and torn
  const near = float(1).sub(smoothstep(50, 200, wdist));
  const brk = mx_noise_float(vec3(positionWorld.xz.mul(vec2(0.3, 0.55)), time.mul(0.05)));
  const cap = smoothstep(1.05, 1.6, vH.add(brk.mul(0.4)));
  sea = mix(sea, color('#4A5048'), cap.mul(near).mul(0.5));
  // heavier haze on the water than in the air, so the far sea goes into the horizon
  const seaHazed = mix(sea, sky(v), hazeK(wdist, 0.0052));
  // surf round the island, kept clearer than the water by the island's own haze
  const rel = positionWorld.xz.sub(islandXZ);
  let surfK = float(0);
  for (const k of rocks) {
    const e = length(rel.sub(vec2(k.x, k.z)).div(vec2(k.sx * 1.08, k.sz * 1.08)));
    surfK = max(surfK, float(1).sub(smoothstep(0.82, 1.45, e)));
  }
  const ang = atan(rel.y, rel.x);
  const surge = sin(time.mul(0.9).add(ang.mul(5)).add(length(rel).mul(0.12))).mul(0.5).add(0.5);
  const torn = mx_noise_float(vec3(rel.mul(0.12), time.mul(0.15))).mul(0.5).add(0.5);
  const surf = smoothstep(0.35, 0.8, surfK.mul(surge.mul(0.5).add(0.6)).mul(torn.mul(0.7).add(0.5)));
  const surfCol = mix(color('#8C918A'), sky(v), hazeK(wdist, 0.0021));
  seaMat.colorNode = mix(seaHazed, surfCol, surf.mul(0.75));
  const seaMesh = new THREE.Mesh(seaGeometry(), seaMat);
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
  let cloud = mix(color('#1B1922'), color('#2C2833'), smoothstep(-0.7, 0.7, cn));
  // the beam running along the underside, and the lamp's glow where it lights the cloud base
  const lit = beamOnCloud(positionWorld);
  cloud = cloud.add(color('#4E4C3C').mul(lit.mul(cn.mul(0.3).add(0.85))));
  const ld = length(positionWorld.xz.sub(vec2(LAMP.x, LAMP.z)));
  cloud = cloud.add(color('#6E6A50').mul(exp(ld.mul(-0.025)).mul(0.6).add(exp(ld.mul(-0.006)).mul(0.12))).mul(facing(cameraPosition).mul(0.6).add(0.4)));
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
  lh.position.copy(ISLAND);
  const GALLERY = 44.2, LANT0 = 46, LANT1 = 51.5;
  const prof = [
    [10.6, -3], [10.6, 1.4], [9.6, 2.2], [8.8, 8], [7.2, 40], [7.5, 41], [8.2, 42.2], [9.0, 43.2], [9.0, GALLERY], [5.4, GALLERY],
    [5.4, LANT0],
  ].map(([rr, y]) => new THREE.Vector2(rr, y));
  const towerGeo = tinted(new THREE.LatheGeometry(prof, 32), '#3F3C36');
  const domeProf = [[5.0, LANT1], [5.0, LANT1 + 0.5], [4.2, LANT1 + 2.3], [2.6, LANT1 + 4], [0.9, LANT1 + 5.2], [0.5, LANT1 + 6.6], [0, LANT1 + 6.8]]
    .map(([rr, y]) => new THREE.Vector2(rr, y));
  const domeGeo = tinted(new THREE.LatheGeometry(domeProf, 20), '#1E1E1F', 1);
  // the keeper's cottage, low, on the rock to the right of the tower, and a wall along the edge
  const house = tinted(new THREE.BoxGeometry(11, 6, 7).translate(16, 1.2, 3), '#3B3832');
  const roof = tinted(new THREE.CylinderGeometry(4.6, 4.6, 11.6, 3, 1).rotateZ(Math.PI / 2).scale(1, 0.62, 1).translate(16, 5.6, 3), '#1D1E20', 1);
  const chim = tinted(new THREE.BoxGeometry(1.4, 3.6, 1.4).translate(20, 7.2, 3), '#33312C');
  const wall = tinted(new THREE.BoxGeometry(20, 2.2, 0.8).translate(8, -0.3, 11.5), '#3E3C36');
  const stoneMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  {
    const tint = attribute('tint', 'vec4');
    const nW = normalWorld;
    const lightK = max(dot(nW, moon), 0).mul(0.75).add(nW.y.max(0).mul(0.15)).add(0.14);
    const lp = positionLocal;
    const around = atan(lp.z, lp.x).mul(7);
    // courses of stone, faint; streaks running down from the gallery; a dark stain low down
    const course = smoothstep(0.08, 0.0, abs(fract(lp.y.div(1.6)).sub(0.5)).sub(0.42)).mul(0.1);
    const streakN = mx_noise_float(vec3(around.mul(1.5), lp.y.mul(0.045), 2.0)).mul(0.5).add(0.5);
    const streak = smoothstep(0.55, 0.85, streakN).mul(smoothstep(GALLERY + 1, 18, lp.y)).mul(0.45);
    const blot = mx_noise_float(vec3(around.mul(0.6), lp.y.mul(0.12), 5.0)).mul(0.5).add(0.5);
    const low = smoothstep(9, 0, lp.y).mul(0.55);
    const isStone = float(1).sub(tint.w);
    const dirt = streak.add(low).add(blot.mul(0.3)).add(course).mul(isStone).min(0.85);
    // slit windows on a slow spiral up the tower, and the door at its foot; one window faintly lit
    const ang = atan(lp.z, lp.x);
    let slit = float(0), lit = float(0);
    for (const [y0, a0, on] of [[3.2, 2.1, 0], [13, 1.7, 0], [22, 2.15, 1], [31, 1.6, 0], [38, 1.95, 0]]) {
      const hgt = y0 < 5 ? 4.2 : 2.6, wid = y0 < 5 ? 0.13 : 0.06;
      const m = smoothstep(wid, wid * 0.6, abs(ang.sub(a0))).mul(smoothstep(0, 0.2, lp.y.sub(y0))).mul(smoothstep(0, 0.2, float(y0 + hgt).sub(lp.y)));
      slit = max(slit, m);
      if (on) lit = max(lit, m);
    }
    const isTower = smoothstep(10.4, 10.0, length(lp.xz)).mul(isStone);
    slit = slit.mul(isTower); lit = lit.mul(isTower);
    const base = tint.xyz.mul(float(1).sub(dirt)).mul(mix(vec3(1), vec3(0.88, 0.96, 0.86), low.mul(isStone)));
    // the gallery and dome catch a little of the lamp
    const lampSpill = smoothstep(GALLERY - 3, GALLERY + 1, lp.y).mul(float(1).sub(smoothstep(LANT1 + 2, LANT1 + 7, lp.y)))
      .mul(facing(cameraPosition).mul(0.5).add(0.12));
    const shade = mix(base.mul(lightK), color('#08090A'), slit).add(color('#7A6A3A').mul(lit.mul(0.35)));
    stoneMat.colorNode = hazed(shade.add(LAMP_COL.mul(lampSpill.mul(0.12))), 0.0013);
  }
  const stone = new THREE.Mesh(mergeGeometries([towerGeo, domeGeo, house, roof, chim, wall]), stoneMat);
  stone.name = 'tower';
  lh.add(stone);
  // the lantern room: dark glass between iron astragals, a band of light across it from the lamp
  // inside, brightest as a beam swings toward the viewer
  const glassMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  {
    const a = atan(positionLocal.z, positionLocal.x).mul(12 / (2 * Math.PI));
    const bar = smoothstep(0.1, 0.04, abs(fract(a).sub(0.5)).sub(0.4).abs());
    const yy = positionLocal.y.div(1.5);
    const core = exp(yy.mul(yy).negate());
    const glow = facing(cameraPosition).mul(1.8).add(0.35);
    const glass = color('#121417').add(LAMP_COL.mul(core.mul(glow).mul(0.7)));
    glassMat.colorNode = hazed(mix(glass, color('#0C0C0D'), bar), 0.0012);
  }
  const glassMesh = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, LANT1 - LANT0, 24, 1, true), glassMat);
  glassMesh.position.y = (LANT0 + LANT1) / 2;
  lh.add(glassMesh);
  lh.name = 'lighthouse';
  group.add(lh);

  function update(t) { updateLighthouse(t); }

  scene.add(group);
  return { group, update };
}
