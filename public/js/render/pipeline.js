/* The post-processing chain: one scene pass writing colour, diffuse albedo, normals and velocity;
 * screen-space global illumination (SSGI, with its AO) composited over it; a soft bloom for the
 * glowing parts; temporal reprojection AA (TRAA) last, which also resolves SSGI's noise.
 * Quality tiers trade SSGI samples and resolution for frame time. */
import * as THREE from 'three/webgpu';
import {
  pass, mrt, output, diffuseColor, normalView, packNormalToRGB, unpackRGBToNormal, velocity, sample, vec4, vec3, add, uniform, mix, float,
  Fn, max, min, select, exp, smoothstep, perspectiveDepthToViewZ, getViewPosition, uv, normalize, length,
} from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { makeShafts } from './shafts.js';
import { calDist } from '../world/atmosphere.js';
import { beamAir } from '../world/lighthouse.js';

export const TIERS = {
  high: { slices: 3, steps: 12, pixelRatio: 1.5, bloom: true, shaftSteps: 20 },
  medium: { slices: 2, steps: 8, pixelRatio: 1.25, bloom: true, shaftSteps: 14 },
  low: { slices: 1, steps: 8, pixelRatio: 1, bloom: false, shaftSteps: 9 },
};

/* Tone curve: linear up to 0.8, then the Khronos PBR Neutral shoulder. Neutral's toe (it subtracts
 * up to 0.04 from every channel) is left out: on flat palette colours it crushed slate to ink and
 * pushed purple and red darker and more saturated than their hex. */
const shoulder = Fn(([c]) => {
  const start = float(0.8), d = float(0.2);
  const peak = max(c.r, max(c.g, c.b)).max(1e-5);
  const newPeak = float(1).sub(d.mul(d).div(peak.add(d).sub(start)));
  const g = float(1).sub(float(1).div(peak.sub(newPeak).mul(0.15).add(1)));
  const squeezed = mix(c.mul(newPeak.div(peak)), vec3(newPeak), g);
  return select(peak.lessThan(start), c, squeezed);
});

export function makePipeline(renderer, scene, camera, tierName = 'high') {
  const pipeline = new THREE.RenderPipeline(renderer);

  const scenePass = pass(scene, camera);
  scenePass.setMRT(mrt({ output, diffuseColor, normal: packNormalToRGB(normalView), velocity }));

  const colourTex = scenePass.getTextureNode('output');
  const diffuseTex = scenePass.getTextureNode('diffuseColor');
  const depthTex = scenePass.getTextureNode('depth');
  const normalTex = scenePass.getTextureNode('normal');
  const velocityTex = scenePass.getTextureNode('velocity');
  // bandwidth: albedo and normals are fine at 8 bits
  scenePass.getTexture('diffuseColor').type = THREE.UnsignedByteType;
  scenePass.getTexture('normal').type = THREE.UnsignedByteType;

  // ?off=shafts,bloom,denoise switches a stage off, for measuring what it costs
  const params = new URLSearchParams(location.search);
  const off = new Set((params.get('off') || '').split(','));

  const sceneNormal = sample((uv) => unpackRGBToNormal(normalTex.sample(uv)));
  const gi = ssgi(colourTex, depthTex, sceneNormal, camera);
  gi.radius.value = 6;
  gi.giIntensity.value = 4;
  gi.aoIntensity.value = 1.1;
  gi.thickness.value = 0.6;
  gi.useLinearThickness.value = true;

  // the node itself samples to the AO texture; the bounce light is a separate texture
  const aoTex = gi.getAONode();
  // TRAA alone left a fine grain on cavity walls lit only by bounce; a depth- and normal-aware
  // Poisson denoise on the GI texture clears it before the composite.
  const giDenoise = off.has('denoise') ? null : denoise(gi.getGINode(), depthTex, sceneNormal, camera);
  if (giDenoise) { giDenoise.radius.value = 6; giDenoise.lumaPhi.value = 8; }
  const giTex = giDenoise || gi.getGINode();
  const giAmount = uniform(1);
  const aoAmount = uniform(1);
  // GI and AO fade out behind the calendar: on the far floor and columns they only add noise at the
  // point where everything should be dissolving into the haze.
  const viewZ = perspectiveDepthToViewZ(depthTex.r, uniform(camera.near), uniform(camera.far)).negate();
  const near = float(1).sub(smoothstep(calDist.add(4), calDist.add(19), viewZ));
  const ao = mix(float(1), aoTex.r, aoAmount.mul(near));
  const bounce = diffuseTex.rgb.mul(giTex.rgb).mul(giAmount.mul(near));
  const surf = add(colourTex.rgb.mul(ao), bounce);

  // The haze behind the calendar: dimmed by its optical depth, lit where the shafts cross it.
  // The window shafts belong to the old room; ?on=shafts brings them back for comparison.
  const on = new Set((params.get('on') || '').split(','));
  const shafts = on.has('shafts') ? makeShafts(depthTex, camera) : null;
  const air = shafts ? shafts.tex : vec4(0);
  const shaftAmount = uniform(1);
  const SHAFT_COL = vec3(1.0, 0.975, 0.93);
  let beamAmount = null;
  const lit = shafts ? vec4(
    surf.mul(exp(air.g.mul(-0.012).mul(shaftAmount))).add(SHAFT_COL.mul(air.r.mul(0.03).mul(shaftAmount))),
    colourTex.a,
  ) : vec4(surf, colourTex.a);

  // Bloom takes only what is near the calendar: the pale sky and the lit haze sit close to 1 and
  // their glow spread over the doors, lifting every colour off its hex.
  const bloomIn = vec4(surf.mul(float(1).sub(smoothstep(calDist.add(5), calDist.add(7), viewZ))), 1);
  const glow = off.has('bloom') ? null : bloom(bloomIn, 0.3, 0.4, 1.2);
  const bloomAmount = uniform(1);
  let composed = glow ? lit.add(glow.mul(bloomAmount)) : lit;

  // The lighthouse beams as lit air, in closed form from the view ray and the depth (lighthouse.js).
  if (!off.has('beam')) {
    const projInv = uniform(camera.projectionMatrixInverse);
    const camWorld = uniform(camera.matrixWorld);
    const beam = Fn(() => {
      const d = depthTex.r;
      const vp = getViewPosition(uv(), d, projInv);
      const o = camWorld.mul(vec4(0, 0, 0, 1)).xyz;
      const wp = camWorld.mul(vec4(vp, 1)).xyz;
      const ray = wp.sub(o);
      const tMax = select(d.greaterThanEqual(0.99999), float(5000), length(ray));
      return beamAir(o, normalize(ray), tMax);
    })();
    beamAmount = uniform(0.022);
    composed = vec4(composed.rgb.add(vec3(0.92, 0.89, 0.66).mul(beam.mul(beamAmount))), composed.a);
  }

  const exposure = uniform(1);
  const mapped = vec4(shoulder(composed.rgb.mul(exposure)), 1);

  // TRAA resolves in display space, where its variance clip sees what the eye sees.
  const aa = traa(mapped, depthTex, velocityTex, camera);
  pipeline.outputNode = aa;
  // ?debug=shafts|gi|ao shows one buffer on its own
  const dbg = params.get('debug');
  if (dbg === 'shafts') pipeline.outputNode = vec4(air.r.mul(0.05), air.g.mul(0.01), 0, 1);
  if (dbg === 'gi') pipeline.outputNode = vec4(giTex.rgb, 1);
  if (dbg === 'ao') pipeline.outputNode = vec4(vec3(aoTex.r), 1);

  let tier = null;
  function setTier(name) {
    const t = TIERS[name] || TIERS.high;
    tier = name;
    gi.sliceCount.value = t.slices;
    gi.stepCount.value = t.steps;
    bloomAmount.value = t.bloom ? 1 : 0;
    if (shafts) shafts.stepCount.value = t.shaftSteps;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.pixelRatio));
  }
  setTier(tierName);

  return {
    pipeline, gi, giAmount, aoAmount, bloomAmount, exposure, shafts, shaftAmount, beamAmount,
    get tier() { return tier; },
    setTier,
    render() { shafts?.tick(); pipeline.render(); },
  };
}
