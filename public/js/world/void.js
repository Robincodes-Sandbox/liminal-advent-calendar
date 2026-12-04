/* The night sea the calendar hangs over, drawn as an illustration: flat fields of colour with clean
 * edges, the way the solarise.dev diagrams are drawn, only darker and slightly sick.
 *
 * A heavy, slow sea runs to a hazed horizon, its swell posterised into a few flat tones with pale
 * crests. A low cloud ceiling, bruised purple, closes the whole sky down to a thin band of greenish
 * afterglow at the horizon. Far out to the right a tall lighthouse stands on a rock, its top lost in
 * the cloud; its two beams turn slowly, lighting a wedge along the cloud's underside and coming down
 * out of it as they swing round. Everything fogs into the sky colour of its own pixel, so nothing
 * meets the backdrop at a line. */
import * as THREE from 'three/webgpu';
import {
  color, mix, smoothstep, float, vec2, vec3, positionWorld, positionLocal, fract, abs, max, Fn, normalize, cameraPosition,
  positionWorldDirection, length, exp, fwidth, fog, varying, sin, cos, dot, mx_noise_float, reflect,
} from 'three/tsl';
import { calDist } from './atmosphere.js';
import { SEA_Y, CLOUD_Y, LAMP, TOWER_H, lampU, lampTime, lampHalo, beamOnCloud, facing, updateLighthouse } from './lighthouse.js';

const crisp = (edge, x) => { const w = fwidth(x).mul(0.75).max(1e-5); return smoothstep(float(edge).sub(w), float(edge).add(w), x); };
const band = (edge, x) => { const w = fwidth(x).max(1e-5); return smoothstep(float(edge).sub(w), float(edge).add(w), x); };

// the sky in flat bands by elevation: a sickly afterglow at the horizon, bruised cloud above
const SEA_HAZE = color('#1F2528');
const GLOW_0 = color('#4E5843');
const GLOW_1 = color('#3A3F3B');
const GLOW_2 = color('#2C2934');
const SKY_TOP = color('#211E28');
const LAMP_COL = color('#E8E0A8');

const sky = Fn(([d]) => {
  const e = d.y;
  let c = mix(SEA_HAZE, GLOW_0, band(-0.0005, e));
  c = mix(c, GLOW_1, band(0.007, e));
  c = mix(c, GLOW_2, band(0.017, e));
  c = mix(c, SKY_TOP, band(0.04, e));
  return c.add(LAMP_COL.mul(lampHalo(cameraPosition, d)).mul(0.5));
});

/** Haze factor from the calendar on back, the same for everything out there. */
const hazeK = (dist, rate = 0.0032) => float(1).sub(exp(max(dist.sub(calDist.add(6)), 0).mul(-rate)));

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
    idx.push(a, c, b, b, c, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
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

  // ---- the sea ----
  const seaMat = new THREE.MeshBasicNodeMaterial();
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

  const SEA_DEEP = color('#13131F');
  const SEA_MID = color('#182528');
  const SEA_LIT = color('#223A33');
  const SEA_HI = color('#3B5642');
  const FOAM = color('#7D8A6A');
  const n = normalize(vN);
  const moon = normalize(vec3(-0.45, 0.55, 0.7));
  const wd = positionWorld.sub(cameraPosition);
  const wdist = length(wd);
  const v = wd.div(wdist);
  const ndl = dot(n, moon);
  // posterised: three flat tones by how much a facet faces the moon, a fourth on the steep fronts
  let sea = mix(SEA_DEEP, SEA_MID, crisp(0.5, ndl));
  sea = mix(sea, SEA_LIT, crisp(0.62, ndl));
  sea = mix(sea, SEA_HI, crisp(0.74, ndl).mul(0.8));
  // crests: broken flat caps of foam on the highest water, near only
  const near = float(1).sub(smoothstep(60, 220, wdist));
  const brk = mx_noise_float(vec3(positionWorld.xz.mul(vec2(0.35, 0.6)), time.mul(0.05)));
  const cap = crisp(0.95, vH.add(brk.mul(0.35)));
  sea = mix(sea, FOAM, cap.mul(near).mul(0.75));
  // a faint dot print on the near water, as on the diagram blocks
  const g = fract(positionWorld.xz.div(1.1)).sub(0.5);
  const dotK = float(1).sub(crisp(0.06, length(g))).mul(float(1).sub(smoothstep(30, 70, wdist)));
  sea = sea.mul(float(1).sub(dotK.mul(0.18)));
  // the lamp on the water: flecks where a facet mirrors it, brightest as a beam swings round
  const toLamp = normalize(lampU.sub(positionWorld));
  const r = reflect(v, n);
  const glint = crisp(0.9965, dot(r, toLamp));
  const lampLane = float(1).sub(smoothstep(0.02, 0.08, abs(v.x.sub(toLamp.x))));
  sea = sea.add(color('#C9C28E').mul(glint.mul(lampLane).mul(facing(cameraPosition).mul(0.8).add(0.12))));
  seaMat.colorNode = sea;
  const seaMesh = new THREE.Mesh(seaGeometry(), seaMat);
  seaMesh.position.y = SEA_Y;
  seaMesh.frustumCulled = false;
  seaMesh.name = 'sea';
  group.add(seaMesh);

  // ---- the cloud ceiling ----
  const cloudMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const cp = positionWorld.xz.add(vec2(time.mul(0.6), 0));
  const cn = mx_noise_float(vec3(cp.mul(vec2(0.006, 0.02)), 1.0)).add(mx_noise_float(vec3(cp.mul(vec2(0.016, 0.05)), 3.0)).mul(0.45));
  const CLOUD = color('#26222D');
  const CLOUD_D = color('#1D1A24');
  const CLOUD_L = color('#302C37');
  let cloud = mix(CLOUD_D, CLOUD, crisp(-0.15, cn));
  cloud = mix(cloud, CLOUD_L, crisp(0.28, cn));
  // the beam running along the underside, and the glow round the lamp where the tower goes in
  const lit = beamOnCloud(positionWorld);
  cloud = mix(cloud, color('#5B5A45'), lit.mul(0.85));
  const ld = length(positionWorld.xz.sub(vec2(LAMP.x, LAMP.z)));
  const ring = float(1).sub(crisp(14, ld)).mul(0.5).add(float(1).sub(crisp(34, ld)).mul(0.25)).add(float(1).sub(crisp(70, ld)).mul(0.12));
  cloud = cloud.add(color('#8A8460').mul(ring));
  // a faint row print across the cloud, the diagrams' lined fields
  const rowK = float(1).sub(crisp(0.08, abs(fract(positionWorld.z.div(9)).sub(0.5)))).mul(float(1).sub(smoothstep(150, 420, length(positionWorld.sub(cameraPosition)))));
  cloudMat.colorNode = cloud.mul(float(1).sub(rowK.mul(0.12)));
  const cloudMesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000, 1, 1), cloudMat);
  cloudMesh.rotation.x = Math.PI / 2;
  cloudMesh.position.y = CLOUD_Y;
  cloudMesh.name = 'cloud';
  group.add(cloudMesh);

  // ---- the lighthouse: a rock, a tapering tower in two flat tones, a lantern ----
  // Its own lighter haze, so it stays a silhouette at a distance the fog would otherwise swallow.
  const lh = new THREE.Group();
  lh.position.set(LAMP.x, SEA_Y, LAMP.z);
  const towerMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  const tn = normalize(positionWorld.sub(vec3(LAMP.x, positionWorld.y, LAMP.z)));
  const side = crisp(0.1, dot(tn, normalize(vec3(-1, 0, 0.6))));
  const stripe = crisp(0.5, fract(positionWorld.y.sub(SEA_Y).div(11)));
  let tower = mix(color('#0C0C12'), color('#17171F'), side);
  tower = mix(tower, tower.mul(1.6), stripe.mul(0.5));
  const tDist = length(positionWorld.sub(cameraPosition));
  towerMat.colorNode = mix(tower, sky(normalize(positionWorld.sub(cameraPosition))), hazeK(tDist, 0.0016));
  const prof = [[0, 9], [3, 8.2], [3, 4.6], [TOWER_H - 6, 2.9], [TOWER_H - 5, 3.6], [TOWER_H - 4.4, 3.6], [TOWER_H - 4.4, 2.4], [TOWER_H, 2.4]];
  const towerMesh = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([y, r]) => new THREE.Vector2(r, y)), 18), towerMat);
  lh.add(towerMesh);
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(12, 22, 6, 9, 1), towerMat);
  rock.position.y = -1;
  rock.scale.z = 0.6;
  lh.add(rock);
  const lampMat = new THREE.MeshBasicNodeMaterial({ fog: false });
  lampMat.colorNode = LAMP_COL.mul(facing(cameraPosition).mul(1.2).add(0.8));
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 3.2, 12), lampMat);
  lamp.position.y = TOWER_H - 2.6;
  lh.add(lamp);
  lh.name = 'lighthouse';
  group.add(lh);

  function update(t) { updateLighthouse(t); }

  scene.add(group);
  return { group, update };
}
