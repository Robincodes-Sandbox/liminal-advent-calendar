/* The post-processing chain: one scene pass writing colour, diffuse albedo, normals and velocity;
 * screen-space global illumination (SSGI, with its AO) composited over it; a soft bloom for the
 * glowing parts; temporal reprojection AA (TRAA) last, which also resolves SSGI's noise.
 * Quality tiers trade SSGI samples and resolution for frame time. */
import * as THREE from 'three/webgpu';
import {
  pass, mrt, output, diffuseColor, normalView, packNormalToRGB, unpackRGBToNormal, velocity, sample, vec4, vec3, add, uniform, mix, float,
  Fn, max, select,
} from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export const TIERS = {
  high: { slices: 3, steps: 12, pixelRatio: 1.5, bloom: true },
  medium: { slices: 2, steps: 8, pixelRatio: 1.25, bloom: true },
  low: { slices: 1, steps: 8, pixelRatio: 1, bloom: false },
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

  const sceneNormal = sample((uv) => unpackRGBToNormal(normalTex.sample(uv)));
  const gi = ssgi(colourTex, depthTex, sceneNormal, camera);
  gi.radius.value = 6;
  gi.giIntensity.value = 4;
  gi.aoIntensity.value = 1.1;
  gi.thickness.value = 0.6;
  gi.useLinearThickness.value = true;

  // the node itself samples to the AO texture; the bounce light is a separate texture
  const aoTex = gi.getAONode();
  const giTex = gi.getGINode();
  const giAmount = uniform(1);
  const aoAmount = uniform(1);
  const ao = mix(float(1), aoTex.r, aoAmount);
  const lit = vec4(add(colourTex.rgb.mul(ao), diffuseTex.rgb.mul(giTex.rgb).mul(giAmount)), colourTex.a);

  const glow = bloom(lit, 0.3, 0.4, 1.0);
  const bloomAmount = uniform(1);
  const composed = lit.add(glow.mul(bloomAmount));

  const exposure = uniform(1);
  const mapped = vec4(shoulder(composed.rgb.mul(exposure)), 1);

  // TRAA resolves in display space, where its variance clip sees what the eye sees.
  const aa = traa(mapped, depthTex, velocityTex, camera);
  pipeline.outputNode = aa;

  let tier = null;
  function setTier(name) {
    const t = TIERS[name] || TIERS.high;
    tier = name;
    gi.sliceCount.value = t.slices;
    gi.stepCount.value = t.steps;
    bloomAmount.value = t.bloom ? 1 : 0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.pixelRatio));
  }
  setTier(tierName);

  return {
    pipeline, gi, giAmount, aoAmount, bloomAmount, exposure,
    get tier() { return tier; },
    setTier,
    render() { pipeline.render(); },
  };
}
