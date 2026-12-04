/* The void the calendar floats in: a warm pale wash that darkens to the edges, a floor far below
 * that fades into the haze, and dust drifting through the light. Liminal: empty, lit, quiet. */
import * as THREE from 'three/webgpu';
import {
  color, mix, screenUV, smoothstep, length, vec2, float, positionWorld, fract, abs, min, max, step, uniform,
  instanceIndex, hash, time, sin, cos, vec3, positionLocal,
} from 'three/tsl';
import { PALETTE, tint, shade } from '../horrors/kit.js';

export function buildVoid(scene) {
  const top = color(tint(PALETTE.wash, 0.35));
  const bottom = color(shade(PALETTE.wash, 0.1));
  const edge = color(shade(PALETTE.wash, 0.22));
  const g = mix(bottom, top, smoothstep(0.0, 1.0, screenUV.y));
  const v = smoothstep(0.35, 1.05, length(screenUV.sub(vec2(0.5, 0.52)).mul(vec2(1.25, 1))));
  scene.backgroundNode = mix(g, edge, v.mul(0.8));

  scene.fog = new THREE.Fog(shade(PALETTE.wash, 0.06), 26, 70);

  const group = new THREE.Group();
  group.name = 'void';

  // A floor far below, its grid fading into the haze: the empty room the box hangs in.
  const floorMat = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  const p = positionWorld.xz.mul(0.25);
  const f = fract(p);
  const line = max(step(f.x, 0.012), step(f.y, 0.012));
  floorMat.colorNode = mix(color(shade(PALETTE.wash, 0.04)), color(shade(PALETTE.wash, 0.16)), line.mul(0.6));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -11;
  floor.receiveShadow = true;
  group.add(floor);

  // Dust: small flat flecks drifting slowly, catching the key light.
  const COUNT = 420;
  const dustMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  dustMat.colorNode = color(tint(PALETTE.wash, 0.6));
  dustMat.opacityNode = float(0.55);
  const dust = new THREE.InstancedMesh(new THREE.CircleGeometry(0.018, 6), dustMat, COUNT);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const seeds = [];
  for (let i = 0; i < COUNT; i++) {
    const x = (Math.random() - 0.5) * 30, y = (Math.random() - 0.5) * 18, z = (Math.random() - 0.5) * 20 - 2;
    seeds.push({ x, y, z, sp: 0.05 + Math.random() * 0.12, ph: Math.random() * 6.28, sc: 0.5 + Math.random() * 1.6 });
    m.compose(new THREE.Vector3(x, y, z), q, s.setScalar(1));
    dust.setMatrixAt(i, m);
  }
  dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dust.frustumCulled = false;
  group.add(dust);

  const pos = new THREE.Vector3();
  function update(t, camera) {
    for (let i = 0; i < COUNT; i++) {
      const d = seeds[i];
      pos.set(d.x + Math.sin(t * d.sp + d.ph) * 0.6, ((d.y + t * d.sp * 0.4 + 9) % 18) - 9, d.z + Math.cos(t * d.sp * 0.7 + d.ph) * 0.5);
      q.copy(camera.quaternion);
      m.compose(pos, q, s.setScalar(d.sc));
      dust.setMatrixAt(i, m);
    }
    dust.instanceMatrix.needsUpdate = true;
  }

  scene.add(group);
  return { group, update };
}
