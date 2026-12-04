/* Light shafts: the key light falling through tall windows somewhere off to the top left and on
 * through the haze behind the calendar, with the calendar's own shadow cut out of it. A short
 * raymarch per pixel at half resolution, jittered per frame so TRAA turns the steps into a smooth
 * integral. The haze only starts behind the calendar, so it never washes the door colours.
 * Returns a texture: rg = in-scattered light and optical depth, used by the composite. */
import * as THREE from 'three/webgpu';
import {
  Fn, uniform, uv, vec2, vec4, float, getViewPosition, interleavedGradientNoise, screenCoordinate, normalize, length,
  min, max, smoothstep, exp, Loop, rtt, If,
} from 'three/tsl';
import { shaftMask, airShadow, FLOOR_Y, calDist } from '../world/atmosphere.js';

export function makeShafts(depthTex, camera, { steps = 20 } = {}) {
  const near = calDist.add(2), far = calDist.add(130);
  const projInv = uniform(camera.projectionMatrixInverse);
  const camWorld = uniform(camera.matrixWorld);
  const frame = uniform(0);
  const stepCount = uniform(steps, 'int');

  const node = Fn(() => {
    const st = uv();
    const depth = depthTex.sample(st).r;
    const vp = getViewPosition(st, depth, projInv);
    const ro = camWorld.mul(vec4(0, 0, 0, 1)).xyz;
    const wp = camWorld.mul(vec4(vp, 1)).xyz;
    const rd = normalize(wp.sub(ro));
    const dist = min(length(wp.sub(ro)), far);
    const scatter = float(0).toVar();
    const tau = float(0).toVar();
    If(dist.greaterThan(near), () => {
      const n = float(stepCount);
      const dt = dist.sub(near).div(n);
      const j = interleavedGradientNoise(screenCoordinate.xy.add(vec2(frame.mul(5.588), frame.mul(3.27))));
      Loop(stepCount, ({ i }) => {
        const t = near.add(float(i).add(j).mul(dt));
        const p = ro.add(rd.mul(t));
        // denser low down and further back, nothing in front of the calendar
        const rho = smoothstep(near, near.add(9), t).mul(exp(max(p.y.sub(FLOOR_Y), 0).mul(-0.075)));
        scatter.addAssign(rho.mul(shaftMask(p)).mul(airShadow(p)).mul(dt));
        tau.addAssign(rho.mul(dt));
      });
    });
    return vec4(scatter, tau, 0, 1);
  })();

  const tex = rtt(node, null, null, { type: THREE.HalfFloatType, resolutionScale: 0.5 });
  return {
    tex, frame, stepCount,
    setScale(s) { tex.setResolutionScale(s); },
    tick() { frame.value = (frame.value + 1) % 64; },
  };
}
