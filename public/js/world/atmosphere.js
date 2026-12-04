/* The light in the void, shared by the floor, the dust and the light shafts: where the key light
 * comes from, which parts of the air it reaches through the tall windows off to the top left, and
 * the calendar's shadow, worked out against a rounded box in the calendar's own frame. No shadow
 * map is read here: the box is one rounded box, so its shadow is a few lines of maths, soft for
 * the far floor and exact for the air. */
import * as THREE from 'three/webgpu';
import {
  uniform, Fn, vec3, vec4, float, max, min, abs, length, clamp, smoothstep, sin, fract, exp, Loop, If, Break,
  dot,
} from 'three/tsl';
import { BOX_W, BOX_H, DEPTH } from '../calendar/layout.js';

export const FLOOR_Y = -9;

const HALF = new THREE.Vector3(BOX_W / 2, BOX_H / 2, DEPTH / 2 + 0.05);
const CENTRE_Z = -DEPTH / 2 + 0.05;
const ROUND = 0.22;

export const toLight = uniform(new THREE.Vector3(-0.44, 0.57, 0.69)); // world, unit, towards the light
const lightU = uniform(new THREE.Vector3(1, 0, 0));                     // a basis across the beam
const lightV = uniform(new THREE.Vector3(0, 1, 0));
const calInv = uniform(new THREE.Matrix4());                             // world to calendar space
const toLightLocal = uniform(new THREE.Vector3(0, 0, 1));                // toLight in calendar space
export const airTime = uniform(0);
// Distance from the camera to the calendar. Fog, haze and the GI fade are measured from it, so a
// portrait phone, which stands the camera much further back, sees the same depth of clear air.
export const calDist = uniform(26);

const half = vec3(HALF.x, HALF.y, HALF.z);

/** Signed distance to the calendar's rounded box, p in calendar space. */
const sdBox = Fn(([p]) => {
  const q = abs(p.sub(vec3(0, 0, CENTRE_Z))).sub(half).add(ROUND);
  return length(max(q, 0)).add(min(max(q.x, max(q.y, q.z)), 0)).sub(ROUND);
});

const toLocal = (pw) => calInv.mul(vec4(pw, 1)).xyz;

/** Soft shadow of the calendar at a world point: 1 lit, 0 in full shadow. The penumbra widens with
 * distance from the box (iq's sphere-traced soft shadow), so the shadow on the far floor is soft. */
export const softShadow = Fn(([pw, k]) => {
  const p = toLocal(pw).toVar();
  const res = float(1).toVar();
  const t = float(0.15).toVar();
  Loop(14, () => {
    const h = sdBox(p.add(toLightLocal.mul(t)));
    res.assign(min(res, k.mul(h).div(t)));
    t.addAssign(clamp(h, 0.25, 3));
    If(res.lessThan(0.002), () => { Break(); });
  });
  return smoothstep(0, 1, clamp(res, 0, 1));
});

/** Hard shadow for the air: does a ray to the light hit the box (slab test, rounding ignored)? */
export const airShadow = Fn(([pw]) => {
  const p = toLocal(pw).sub(vec3(0, 0, CENTRE_Z));
  const inv = vec3(1).div(toLightLocal);
  const t1 = half.negate().sub(p).mul(inv), t2 = half.sub(p).mul(inv);
  const tn = max(min(t1.x, t2.x), max(min(t1.y, t2.y), min(t1.z, t2.z)));
  const tf = min(max(t1.x, t2.x), min(max(t1.y, t2.y), max(t1.z, t2.z)));
  return float(1).sub(tf.greaterThan(max(tn, 0)).select(1, 0));
});

/** The windows: soft vertical bands across the beam, uneven in width and strength, drifting
 * slowly sideways as if cloud were passing outside. 0 dark, about 1 in a shaft. */
export const shaftMask = Fn(([pw]) => {
  const u = dot(pw, lightU).add(airTime.mul(0.06));
  const v = dot(pw, lightV);
  const a = fract(u.mul(1 / 6.5));
  const band = smoothstep(0.08, 0.2, a).mul(smoothstep(0.62, 0.48, a));
  const b = fract(u.mul(1 / 6.5).add(0.5));
  const thin = smoothstep(0.44, 0.48, b).mul(smoothstep(0.56, 0.52, b)).mul(0.55);
  const swell = sin(u.mul(0.23).add(1.7)).mul(0.25).add(0.75);
  const along = sin(v.mul(0.11).add(0.4)).mul(0.2).add(0.8); // uneven along the beam
  return max(band, thin).mul(swell).mul(along);
});

/** Per frame: follow the key light and the calendar. */
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();
export function updateAtmosphere(key, calendar, t, camera) {
  toLight.value.copy(key.position).sub(key.target.position).normalize();
  const L = toLight.value;
  // The windows make sheets of light that contain the light direction and the view axis, so a
  // view ray runs along a sheet instead of across many: that is what makes a shaft read.
  lightU.value.copy(L).cross(_v.set(0, 0, 1)).normalize();
  lightV.value.copy(L).cross(lightU.value).normalize();
  calendar.updateWorldMatrix(true, false);
  calInv.value.copy(calendar.matrixWorld).invert();
  _m.extractRotation(calInv.value);
  toLightLocal.value.copy(L).applyMatrix4(_m).normalize();
  // keep every component away from zero for the slab test's division
  for (const k of ['x', 'y', 'z']) if (Math.abs(toLightLocal.value[k]) < 1e-4) toLightLocal.value[k] = 1e-4;
  airTime.value = t;
  calendar.getWorldPosition(_v);
  calDist.value = camera.position.distanceTo(_v);
}

