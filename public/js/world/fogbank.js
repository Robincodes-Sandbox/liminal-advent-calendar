/* Day 8's fog bank (decision D124). One colour for every ray into the box: the space beyond the opening
 * (calendar/interiors.js, 'fogbank') is drawn with it, and so is the fog over every surface of the maw
 * (horrors/day08-maw.js), so where the head goes back past the room's back into the card the two are the
 * same colour on the same ray and there is no edge.
 *
 * The ray is put in the window's terms the way the other spaces do it (aurora's convention): X and Y are
 * how far off the line of sight it runs, slid by how far the eye has moved (C - C0) times a layer's depth,
 * so the far layers slide less than the near ones. A dark bank with a paler light somewhere deep in it,
 * lighter above than below, and four layers drifting across each other, broad and slow at the back, finer
 * and quicker at the front. The frame (F, C0, the window's inverse matrix, the lamp) is copied in by the
 * space each frame; until then it is the straight-on view. */
import * as THREE from 'three/webgpu';
import { float, vec2, vec3, vec4, color, uniform, mix, smoothstep, normalize, dot, cross, time, cameraPosition, mx_noise_float } from 'three/tsl';

export const frame = {
  F: uniform(new THREE.Vector3(0, 0, -1)), C0: uniform(new THREE.Vector3(0, 0, 26)),
  toLocal: uniform(new THREE.Matrix4()), lamp: uniform(1),
};

const DEEP = '#1E2727', MID = '#56645F', PALE = '#A7B4AD';

/** The bank's colour along ray R (unit, the window's frame) from the eye at C. */
export function bankColour({ R, C, C0 = frame.C0, F = frame.F }) {
  const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F);
  const zf = dot(R, F).max(0.05);
  const X = dot(R, Rt).div(zf).div(0.02), Y = dot(R, Up).div(zf).div(0.02);
  const dC = C.sub(C0), sh = vec2(dot(dC, Rt), dot(dC, Up));
  const at = (k) => vec2(X, Y).add(sh.mul(k));
  const q = at(0);
  // the light deep in it: a broad pale glow a little above the line of sight
  const glow = smoothstep(9, 0, vec2(q.x.mul(0.55), q.y.sub(1.5)).length());
  let col = mix(mix(color(DEEP), color(MID), smoothstep(-6, 6, q.y).mul(0.7)), color(MID), glow.mul(0.6));
  for (let i = 0; i < 4; i++) {
    const a = at(0.008 + 0.022 * i), dir = i % 2 ? -1 : 1;
    const n = mx_noise_float(vec3(
      a.x.mul(0.3 + 0.18 * i).add(time.mul(dir * (0.05 + 0.03 * i))),
      a.y.mul(0.6 + 0.3 * i).sub(time.mul(0.02 + 0.01 * i)),
      time.mul(0.035).add(i * 3.7)));
    const dens = smoothstep(-0.1, 0.45, n).mul(0.6 - 0.07 * i);
    // each layer lit by the glow behind it, so the far ones are the darker and the near ones paler
    col = mix(col, mix(color(MID), color(PALE), glow.mul(0.6).add(smoothstep(-6, 6, a.y).mul(0.3)).add(0.06 * i)), dens);
  }
  return col.mul(frame.lamp.mul(0.15).add(0.85));
}

/** The bank's colour behind world point Pw, seen from the camera. */
export function bankBehind(Pw) {
  const C = frame.toLocal.mul(vec4(cameraPosition, 1)).xyz, P = frame.toLocal.mul(vec4(Pw, 1)).xyz;
  return bankColour({ R: normalize(P.sub(C)), C });
}
