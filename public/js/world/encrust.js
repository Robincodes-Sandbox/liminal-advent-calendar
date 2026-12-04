/* What the sea has left on the box: barnacles, limpets and mussels, kelp hanging from the bottom
 * edge and swaying slowly, and water dripping off the underside. Drawn like the rest, in flat tones
 * with clean edges. Five instanced draws in all.
 *
 * Growth is seeded, so it is the same on every load. Most of it is low down: the underside, the
 * lower front margin, the bottom of the side walls. Nothing grows on a door, inside a hole, or
 * within CLEAR_HOLE of one, so no door or horror ever meets a shell. */
import * as THREE from 'three/webgpu';
import {
  color, float, vec3, mix, smoothstep, fwidth, positionLocal, attribute, uv, abs, sin, fract, atan, hash, instanceIndex,
} from 'three/tsl';
import { BOX_W, BOX_H, DEPTH, GRID_W, GRID_H } from '../calendar/layout.js';
import { lampTime as time } from './lighthouse.js';

const CLEAR_HOLE = 0.16; // shells keep this far outside the grid of holes on the front
const W2 = BOX_W / 2, H2 = BOX_H / 2;

// In three 0.187 positionLocal is already through the instance matrix when a node material reads it,
// so the shells' patterns and the kelp's bend read the untransformed shape from a copy, basePos.
const base = attribute('basePos', 'vec3');
const keepBase = (g) => { g.setAttribute('basePos', g.attributes.position.clone()); return g; };

const crisp = (edge, x) => { const w = fwidth(x).mul(0.75).max(1e-5); return smoothstep(float(edge).sub(w), float(edge).add(w), x); };

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A point on the box's outside and its normal, chosen with weight towards the bottom. */
function spot(r) {
  const u = r();
  if (u < 0.42) {                       // underside
    return { p: new THREE.Vector3((r() * 2 - 1) * (W2 - 0.2), -H2, -0.08 - r() * (DEPTH - 0.2)), n: new THREE.Vector3(0, -1, 0) };
  }
  if (u < 0.74) {                       // front margin, mostly the lower band
    for (let i = 0; i < 40; i++) {
      const x = (r() * 2 - 1) * (W2 - 0.07);
      const y = -H2 + 0.07 + Math.pow(r(), 2.2) * (BOX_H - 0.14);
      const inGrid = Math.abs(x) < GRID_W / 2 + CLEAR_HOLE && Math.abs(y) < GRID_H / 2 + CLEAR_HOLE;
      const corner = Math.abs(x) > W2 - 0.2 && Math.abs(y) > H2 - 0.2;
      if (!inGrid && !corner) return { p: new THREE.Vector3(x, y, 0.002), n: new THREE.Vector3(0, 0, 1) };
    }
  }
  if (u < 0.95) {                       // side walls, low
    const s = r() < 0.5 ? -1 : 1;
    return { p: new THREE.Vector3(s * W2, -H2 + 0.08 + Math.pow(r(), 2) * (BOX_H - 0.3), -0.08 - r() * (DEPTH - 0.2)), n: new THREE.Vector3(s, 0, 0) };
  }
  return { p: new THREE.Vector3((r() * 2 - 1) * (W2 - 0.25), H2, -0.1 - r() * (DEPTH - 0.25)), n: new THREE.Vector3(0, 1, 0) };
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
function place(mesh, i, p, n, scale, spin, tilt = 0) {
  _q.setFromUnitVectors(UP, n);
  _q2.setFromAxisAngle(UP, spin);
  _q.multiply(_q2);
  if (tilt) _q.multiply(_q2.setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt));
  mesh.setMatrixAt(i, _m.compose(p, _q, _s.copy(scale)));
}

/** Clusters: a few centres, each with shells scattered tightly round it on the same face. */
function clusters(r, count, perCluster, spread) {
  const out = [];
  while (out.length < count) {
    const c = spot(r);
    const k = 1 + Math.floor(r() * perCluster);
    for (let j = 0; j < k && out.length < count; j++) {
      const t1 = new THREE.Vector3().crossVectors(c.n, Math.abs(c.n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
      const t2 = new THREE.Vector3().crossVectors(c.n, t1);
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * spread;
      const p = c.p.clone().addScaledVector(t1, Math.cos(a) * d).addScaledVector(t2, Math.sin(a) * d);
      // keep on the face and off the holes
      if (c.n.z > 0.5) {
        if (Math.abs(p.x) < GRID_W / 2 + CLEAR_HOLE && Math.abs(p.y) < GRID_H / 2 + CLEAR_HOLE) continue;
        if (Math.abs(p.x) > W2 - 0.06 || Math.abs(p.y) > H2 - 0.06) continue;
      } else if (Math.abs(p.x) > W2 + 0.01 || Math.abs(p.y) > H2 + 0.01 || p.z > -0.05 || p.z < -DEPTH + 0.08) continue;
      out.push({ p, n: c.n });
    }
  }
  return out;
}

export function buildEncrust() {
  const group = new THREE.Group();
  group.name = 'encrust';
  const r = rng(1203);

  // Barnacles: squat cones, chalky, a dark slot on top.
  const barnGeo = new THREE.CylinderGeometry(0.4, 1, 1, 7, 1);
  barnGeo.translate(0, 0.5, 0);
  keepBase(barnGeo);
  const barnMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  const top = crisp(0.97, base.y);
  const plate = crisp(0.5, fract(atan(base.z, base.x).mul(7 / (2 * Math.PI))));
  barnMat.colorNode = mix(mix(color('#B5B096'), color('#9A967E'), plate), color('#2A2630'), top);
  const barnList = clusters(r, 300, 9, 0.18);
  const barn = new THREE.InstancedMesh(barnGeo, barnMat, barnList.length);
  barnList.forEach(({ p, n }, i) => {
    const s = 0.022 + r() * r() * 0.05;
    place(barn, i, p, n, new THREE.Vector3(s, s * (0.7 + r() * 0.5), s), r() * 6.3, (r() - 0.5) * 0.4);
    barn.setColorAt(i, new THREE.Color().setScalar(0.8 + r() * 0.25));
  });

  // Limpets: low ribbed cones in two flat tones.
  const limpGeo = new THREE.ConeGeometry(1, 1, 14, 1);
  limpGeo.translate(0, 0.5, 0);
  keepBase(limpGeo);
  const limpMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
  const rib = crisp(0.5, fract(atan(base.z, base.x).mul(14 / (2 * Math.PI))));
  const ring = crisp(0.5, fract(base.y.mul(3)));
  limpMat.colorNode = mix(mix(color('#8C8366'), color('#6E6852'), rib), color('#A39A75'), ring.mul(0.5));
  const limpList = clusters(r, 90, 3, 0.25);
  const limp = new THREE.InstancedMesh(limpGeo, limpMat, limpList.length);
  limpList.forEach(({ p, n }, i) => {
    const s = 0.04 + r() * 0.06;
    place(limp, i, p, n, new THREE.Vector3(s, s * 0.45, s * (0.8 + r() * 0.2)), r() * 6.3);
    limp.setColorAt(i, new THREE.Color().setScalar(0.85 + r() * 0.25));
  });

  // Mussels: long dark shells in clumps, mostly underneath, a pale line along the lip.
  const musGeo = new THREE.SphereGeometry(1, 10, 6);
  musGeo.translate(0, 0.3, 0);
  keepBase(musGeo);
  const musMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.45, metalness: 0.1 });
  const lip = float(1).sub(crisp(0.08, abs(base.z)));
  musMat.colorNode = mix(color('#24202F'), color('#5A5A6E'), lip.mul(0.7));
  const r2 = rng(77);
  const musList = [];
  while (musList.length < 80) {
    const c = spot(r2);
    if (c.n.y > -0.5 && r2() < 0.75) continue;            // mostly the underside
    for (let j = 0; j < 6 && musList.length < 80; j++) {
      const p = c.p.clone().add(new THREE.Vector3((r2() - 0.5) * 0.3, 0, (r2() - 0.5) * 0.3).applyQuaternion(_q.setFromUnitVectors(UP, c.n)));
      if (c.n.z > 0.5 && Math.abs(p.x) < GRID_W / 2 + CLEAR_HOLE && Math.abs(p.y) < GRID_H / 2 + CLEAR_HOLE) continue;
      if (p.z > -0.05 && c.n.z < 0.5) continue;
      musList.push({ p, n: c.n });
    }
  }
  const mus = new THREE.InstancedMesh(musGeo, musMat, musList.length);
  musList.forEach(({ p, n }, i) => {
    const s = 0.045 + r2() * 0.035;
    place(mus, i, p, n, new THREE.Vector3(s * 0.5, s * 0.55, s * 1.25), r2() * 6.3, (r2() - 0.5) * 0.9);
  });

  // Kelp: tapering ribbons from the bottom edges, swaying slowly, each on its own phase.
  const kelpGeo = new THREE.PlaneGeometry(1, 1, 1, 16);
  kelpGeo.translate(0, -0.5, 0);
  { // taper and a slight wave in the edge, baked into the shared shape
    const a = kelpGeo.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const t = -a.getY(i);
      a.setX(i, a.getX(i) * (1 - t * 0.65) * (1 + Math.sin(t * 9) * 0.18));
    }
  }
  keepBase(kelpGeo);
  const kelpMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
  const along = base.y.negate();                           // 0 at the root, 1 at the tip
  const ph = hash(instanceIndex).mul(6.283);
  // the bend is added in the calendar's frame, after the instance matrix
  const swayZ = sin(time.mul(0.45).add(ph).add(along.mul(1.7))).mul(along.mul(along)).mul(0.2);
  const swayX = sin(time.mul(0.23).add(ph.mul(1.3))).mul(along.mul(along)).mul(0.08);
  kelpMat.positionNode = positionLocal.add(vec3(swayX, 0, swayZ));
  const mid = float(1).sub(crisp(0.07, abs(uv().x.sub(0.5))));
  kelpMat.colorNode = mix(color('#4C4A25'), color('#6F6B33'), mid.mul(0.8));
  const kelpN = 54;
  const kelp = new THREE.InstancedMesh(kelpGeo, kelpMat, kelpN);
  const rk = rng(4242);
  for (let i = 0; i < kelpN; i++) {
    let p;
    const u = rk();
    if (u < 0.5) p = new THREE.Vector3((rk() * 2 - 1) * (W2 - 0.3), -H2 - 0.01, -0.06 - rk() * 0.25);    // front bottom edge
    else if (u < 0.8) p = new THREE.Vector3((rk() * 2 - 1) * (W2 - 0.3), -H2 - 0.01, -0.3 - rk() * (DEPTH - 0.5)); // underside
    else p = new THREE.Vector3((rk() < 0.5 ? -1 : 1) * (W2 + 0.01), -H2 + 0.05, -0.15 - rk() * (DEPTH - 0.3));    // side bottoms
    const len = 0.35 + Math.pow(rk(), 1.6) * 1.7;
    const w = 0.09 + rk() * 0.14;
    _q.setFromAxisAngle(UP, (rk() - 0.5) * 0.9);
    kelp.setMatrixAt(i, _m.compose(p, _q, _s.set(w, len, 1)));
    kelp.setColorAt(i, new THREE.Color().setScalar(0.7 + rk() * 0.4));
  }

  // Drips: beads that gather under the box, stretch, and fall towards the sea.
  const dripGeo = keepBase(new THREE.SphereGeometry(1, 8, 6));
  const dripMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.15, metalness: 0, color: '#56656A' });
  const DR = 0.028;
  const dph = hash(instanceIndex.add(17));
  const cyc = fract(time.mul(float(0.08).add(dph.mul(0.05))).add(dph));
  const grow = smoothstep(0, 0.7, cyc);
  const fall = smoothstep(0.7, 1, cyc);
  const anchor = positionLocal.sub(base.mul(DR));
  const shape = base.mul(DR).mul(vec3(grow, grow.mul(fall.mul(1.5).add(1)), grow));
  dripMat.positionNode = anchor.add(shape).add(vec3(0, grow.mul(-0.025).sub(fall.mul(fall).mul(3.6)), 0));
  const dripN = 12;
  const drips = new THREE.InstancedMesh(dripGeo, dripMat, dripN);
  const rd = rng(9);
  for (let i = 0; i < dripN; i++) {
    const p = new THREE.Vector3((rd() * 2 - 1) * (W2 - 0.4), -H2, -0.2 - rd() * (DEPTH - 0.4));
    drips.setMatrixAt(i, _m.compose(p, _q.identity(), _s.setScalar(DR)));
  }

  for (const m of [barn, limp, mus, kelp, drips]) { m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; group.add(m); }
  return { group };
}
