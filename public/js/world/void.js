/* The void the calendar floats in: a pale lit haze with no edge to it. A tiled floor far below
 * carries the calendar's soft shadow and dissolves into the haze long before any horizon; rows of
 * tall columns stand further back, barely there; dust drifts through the light shafts and shows
 * only where the light reaches it. Everything fogs into exactly the colour of the sky behind it,
 * so nothing ever meets the backdrop at a line. Liminal: empty, lit, quiet, endless. */
import * as THREE from 'three/webgpu';
import {
  color, mix, mrt, vec4, packNormalToRGB, cameraViewMatrix, smoothstep, float, positionWorld, fract, abs, min, max, uniform, Fn, normalize,
  cameraPosition, positionWorldDirection, length, exp, fwidth, clamp, fog,
} from 'three/tsl';
import { PALETTE, tint, shade, rng } from '../horrors/kit.js';
import { softShadow, shaftMask, airShadow, toLight, FLOOR_Y, calDist } from './atmosphere.js';

/** The sky, by view direction: brightest in a band of haze at the horizon, a little deeper
 * overhead, the faintest glow towards the top left where the light comes from. */
const SKY_HAZE = color(tint(PALETTE.wash, 0.42));
const SKY_HIGH = color(shade(PALETTE.wash, 0.03));
const SKY_LOW = color(shade(PALETTE.wash, 0.07));
const sky = Fn(([d]) => {
  const e = d.y;
  const up = smoothstep(0.0, 0.42, e);
  const down = smoothstep(-0.02, -0.35, e);
  const base = mix(mix(SKY_HAZE, SKY_HIGH, up), SKY_LOW, down);
  const glow = smoothstep(-0.1, 0.9, d.x.negate().mul(0.9).add(d.y)).mul(0.07);
  return base.add(glow);
});

export function buildVoid(scene) {
  scene.backgroundNode = sky(positionWorldDirection);

  // Fog into the sky colour of the same pixel. Starts behind the calendar, thickest low down.
  const viewDir = normalize(positionWorld.sub(cameraPosition));
  const dist = length(positionWorld.sub(cameraPosition));
  const low = smoothstep(-3, FLOOR_Y, positionWorld.y);
  const fogK = float(1).sub(exp(max(dist.sub(calDist.add(4)), 0).mul(float(0.02).mul(low.mul(0.7).add(1))).negate()));
  scene.fogNode = fog(sky(viewDir), fogK);

  const group = new THREE.Group();
  group.name = 'void';

  // The floor: unlit maths, so its light and shadow are exactly what is asked of them. Lit by the
  // key through the soft shadow of the calendar, a faint tile grid that fades with distance.
  const FLOOR_LIT = color(tint(PALETTE.wash, 0.12));
  const FLOOR_SHADE = color(shade(PALETTE.laneFloor, 0.16));
  const floorMat = new THREE.MeshBasicNodeMaterial();
  const sh = softShadow(positionWorld, float(3.5));
  const ndl = clamp(toLight.y, 0, 1);
  const lit = sh.mul(ndl.mul(0.6).add(0.4));
  const g = positionWorld.xz.div(3.2);
  const fw = fwidth(g).max(1e-4);
  const cell = abs(fract(g.sub(0.5)).sub(0.5)).div(fw);
  const lineK = float(1).sub(min(min(cell.x, cell.y), 1));
  const gridFade = float(1).sub(smoothstep(20, 55, length(positionWorld.xz)));
  const base = mix(FLOOR_SHADE, FLOOR_LIT, lit);
  floorMat.colorNode = mix(base, base.mul(0.93), lineK.mul(gridFade).mul(0.55));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.name = 'floor';
  group.add(floor);

  // Columns: rows of tall square piers far back, as in an empty hall too big to see the walls of.
  const r = rng(1224);
  const spots = [];
  for (let z = -46; z > -170; z -= 19) for (let x = -95; x <= 95; x += 17) {
    if (r() < 0.22) continue;
    if (Math.abs(x) < 10 && z > -60) continue;
    spots.push([x + r.range(-1.5, 1.5), z + r.range(-2, 2)]);
  }
  const colMat = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0, color: tint(PALETTE.wash, 0.2) });
  const columns = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 80, 2.2), colMat, spots.length);
  const m = new THREE.Matrix4();
  spots.forEach(([x, z], i) => columns.setMatrixAt(i, m.makeTranslation(x, FLOOR_Y + 40, z)));
  columns.name = 'columns';
  group.add(columns);

  // Dust: flecks drifting slowly, which only show where the light falls on them.
  const COUNT = 520;
  const dustMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const inLight = shaftMask(positionWorld).mul(airShadow(positionWorld));
  dustMat.colorNode = color('#FFFBF2');
  dustMat.opacityNode = inLight.mul(0.75).add(0.06);
  // The extra render targets are written without blending, so a fleck's camera-facing normal
  // replaced the floor's and SSGI shaded it as a dark crease: grey specks. Give it the floor's normal.
  dustMat.mrtNode = mrt({ normal: packNormalToRGB(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz) });
  const dust = new THREE.InstancedMesh(new THREE.CircleGeometry(0.022, 6), dustMat, COUNT);
  const q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
  const seeds = [];
  for (let i = 0; i < COUNT; i++) {
    let x, y, z;
    do {
      x = (Math.random() - 0.5) * 44; y = FLOOR_Y + Math.random() * 20; z = -Math.random() * 30 + 8;
    } while (z > -2 && Math.abs(x) < 6 && Math.abs(y) < 5); // keep the air in front of the doors clear
    seeds.push({ x, y, z, sp: 0.04 + Math.random() * 0.1, ph: Math.random() * 6.28, sc: 0.6 + Math.random() * 1.8 });
  }
  dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dust.frustumCulled = false;
  dust.name = 'dust';
  group.add(dust);

  function update(t, camera) {
    for (let i = 0; i < COUNT; i++) {
      const d = seeds[i];
      pos.set(d.x + Math.sin(t * d.sp + d.ph) * 0.8, FLOOR_Y + ((d.y - FLOOR_Y + t * d.sp * 0.35) % 20), d.z + Math.cos(t * d.sp * 0.7 + d.ph) * 0.6);
      m.compose(pos, camera.quaternion, s.setScalar(d.sc));
      dust.setMatrixAt(i, m);
    }
    dust.instanceMatrix.needsUpdate = true;
  }

  scene.add(group);
  return { group, update };
}
