/* The post-processing chain: one scene pass writing colour, diffuse albedo, normals and velocity;
 * screen-space global illumination (SSGI, with its AO) composited over it; a soft bloom for the
 * glowing parts; temporal reprojection AA (TRAA) last, which also resolves SSGI's noise.
 * Quality tiers trade SSGI samples and resolution for frame time. */
import * as THREE from 'three/webgpu';
import {
  pass, mrt, output, diffuseColor, normalView, packNormalToRGB, unpackRGBToNormal, velocity, sample, vec4, vec3, add, uniform, mix, float,
  Fn, max, min, select, exp, smoothstep, perspectiveDepthToViewZ, getViewPosition, uv, normalize, length, dot, rtt,
  vec2, If, sin, cos, fract, floor, mod, step, screenSize, screenUV,
} from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import { makeShafts } from './shafts.js';
import { calDist } from '../world/atmosphere.js';
import { beamAir, SEA_Y } from '../world/lighthouse.js';
import { applyHDR, outputWhite } from './hdr.js';

export const TIERS = {
  // ultra is never chosen by the page for itself (render/adapt.js stops at high): full retina resolution, a third
  // more light samples and steps in the air. It is for a machine with room to spare, by choice (D56)
  ultra: { slices: 4, steps: 16, pixelRatio: 2, bloom: true, shaftSteps: 28 },
  high: { slices: 3, steps: 12, pixelRatio: 1.5, bloom: true, shaftSteps: 20 },
  medium: { slices: 2, steps: 8, pixelRatio: 1.25, bloom: true, shaftSteps: 14 },
  low: { slices: 1, steps: 8, pixelRatio: 1, bloom: false, shaftSteps: 9 },
};

/* Tone curve: a toe that takes the near blacks down, linear from there to 0.8, then the Khronos
 * PBR Neutral shoulder rolling off to the white point W: 1 in SDR, the display's headroom in HDR
 * (render/hdr.js), so lightning, the lantern's glare and the lamps go past paper white where the
 * screen can show it and everything below 0.8 is the same either way. Neutral's own toe (it
 * subtracts up to 0.04 from every channel) is left out: on flat palette colours it crushed slate to
 * ink and pushed purple and red darker and more saturated than their hex. This toe is a ratio on
 * luminance, l / (l + T), so it leaves hue alone: it halves 0.002, takes a third off 0.005 and a
 * few percent off anything over 0.03. */
const TOE = 0.0022;
const shoulder = Fn(([c, W]) => {
  const l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  const toed = c.mul(l.div(l.add(TOE)).mul(1 + TOE * 4).min(1));
  const start = float(0.8), d = W.sub(start);
  const peak = max(toed.r, max(toed.g, toed.b)).max(1e-5);
  const newPeak = W.sub(d.mul(d).div(peak.add(d).sub(start)));
  const g = float(1).sub(float(1).div(peak.sub(newPeak).mul(0.15).add(1)));
  const squeezed = mix(toed.mul(newPeak.div(peak)), vec3(newPeak), g);
  return select(peak.lessThan(start), toed, squeezed);
});

/* Grade: bruised purple in the shadows, a faint sickly green in the highlights, mids left alone so
 * the door colours hold. Weighted by luminance in linear light, after the shoulder. The highlight
 * tint was stronger and turned the lantern's glare in the fog khaki; light in fog should read as
 * light, not as a colour. */
const grade = Fn(([c, k]) => {
  const l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  const sh = float(1).sub(smoothstep(0.0, 0.06, l)).mul(k);
  const hi = smoothstep(0.3, 0.9, l).mul(k);
  const bruise = mix(vec3(1), vec3(1.07, 0.93, 1.12), sh);
  const sick = mix(vec3(1), vec3(0.99, 1.02, 0.96), hi);
  return c.mul(bruise).mul(sick);
});

export let hasMRT = true;

export function makePipeline(renderer, scene, camera, tierName = 'high', { lean = false } = {}) {
  hasMRT = !lean;
  applyHDR(renderer);
  const pipeline = new THREE.RenderPipeline(renderer);

  // ?off=shafts,bloom,denoise,beam,grade,traa switches a stage off, for measuring what it costs
  const params = new URLSearchParams(location.search);
  const off = new Set((params.get('off') || '').split(','));

  const scenePass = pass(scene, camera);
  let gi = null, giTex = null, aoTex = null;
  const giAmount = uniform(1);
  const aoAmount = uniform(1);
  const colourTex = scenePass.getTextureNode('output');
  const depthTex = scenePass.getTextureNode('depth');
  let surf = colourTex.rgb;
  let velocityTex = null;

  if (!lean) {
    scenePass.setMRT(mrt({ output, diffuseColor, normal: packNormalToRGB(normalView), velocity }));
    const diffuseTex = scenePass.getTextureNode('diffuseColor');
    const normalTex = scenePass.getTextureNode('normal');
    velocityTex = scenePass.getTextureNode('velocity');
    // bandwidth: albedo and normals are fine at 8 bits
    scenePass.getTexture('diffuseColor').type = THREE.UnsignedByteType;
    scenePass.getTexture('normal').type = THREE.UnsignedByteType;

    const sceneNormal = sample((uv) => unpackRGBToNormal(normalTex.sample(uv)));
    gi = ssgi(colourTex, depthTex, sceneNormal, camera);
    // SSGI at half resolution: at 1512x945 DSF 2, tier high, mean frame 34.9 ms to 20.8 ms, p95
    // 52.7 to 36.3 (3 interleaved rounds), mean pixel difference 0.5/255. ?ssgi=1 restores full.
    const giScale = params.has('ssgi') ? +params.get('ssgi') : 0.5;
    gi.resolutionScale = giScale;
    gi.radius.value = 6;
    gi.giIntensity.value = 4;
    gi.aoIntensity.value = 1.1;
    gi.thickness.value = 0.6;
    gi.useLinearThickness.value = true;

    // the node itself samples to the AO texture; the bounce light is a separate texture
    aoTex = gi.getAONode();
    // TRAA alone left a fine grain on cavity walls lit only by bounce; a depth- and normal-aware
    // Poisson denoise on the GI texture clears it before the composite.
    const giDenoise = off.has('denoise') ? null : denoise(gi.getGINode(), depthTex, sceneNormal, camera);
    if (giDenoise) { giDenoise.radius.value = 6; giDenoise.lumaPhi.value = 8; }
    // Denoised once into a texture at the GI's own resolution: inline, it ran at full resolution in
    // the composite and again in bloom's bright pass, 48 fetches a pixel each time. ?dn=inline restores it.
    giTex = !giDenoise ? gi.getGINode() : params.get('dn') === 'inline' ? giDenoise
      : rtt(giDenoise, null, null, { type: THREE.HalfFloatType, resolutionScale: giScale });
    // GI and AO fade out behind the calendar: on the far floor and columns they only add noise at the
    // point where everything should be dissolving into the haze.
    const viewZ = perspectiveDepthToViewZ(depthTex.r, uniform(camera.near), uniform(camera.far)).negate();
    const near = float(1).sub(smoothstep(calDist.add(4), calDist.add(19), viewZ));
    const ao = mix(float(1), aoTex.r, aoAmount.mul(near));
    const bounce = diffuseTex.rgb.mul(giTex.rgb).mul(giAmount.mul(near));
    surf = add(colourTex.rgb.mul(ao), bounce);
  }

  const viewZ = perspectiveDepthToViewZ(depthTex.r, uniform(camera.near), uniform(camera.far)).negate();

  // The haze behind the calendar: dimmed by its optical depth, lit where the shafts cross it.
  // The window shafts belong to the old room; ?on=shafts brings them back for comparison.
  const on = new Set((params.get('on') || '').split(','));
  const shafts = !lean && on.has('shafts') ? makeShafts(depthTex, camera) : null;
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
  const glow = lean || off.has('bloom') ? null : bloom(bloomIn, 0.3, 0.4, 1.2);
  const bloomAmount = uniform(1);
  // the low tier sets bloomAmount to 0; skip its eleven passes then rather than draw and discard them
  if (glow) { const draw = glow.updateBefore.bind(glow); glow.updateBefore = (frame) => { if (bloomAmount.value > 0) draw(frame); }; }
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
      // the sea writes no depth, so where the depth says sky the ray may still end on the water
      const v = normalize(ray);
      const toSea = select(v.y.lessThan(-1e-4), float(SEA_Y).sub(o.y).div(min(v.y, -1e-4)), float(5000));
      const tMax = select(d.greaterThanEqual(0.99999), min(toSea, 5000), length(ray));
      return beamAir(o, v, tMax);
    })();
    beamAmount = uniform(0.022);
    composed = vec4(composed.rgb.add(vec3(0.92, 0.89, 0.66).mul(beam.mul(beamAmount))), composed.a);
  }

  const exposure = uniform(1);
  const gradeAmount = uniform(off.has('grade') ? 0 : 1);
  const mapped = vec4(grade(shoulder(composed.rgb.mul(exposure), outputWhite), gradeAmount), 1);

  // TRAA resolves in display space, where its variance clip sees what the eye sees.
  // In lean mobile/WebGL2 mode, skip TRAA and sample mapped through a single 8-bit RTT only so Day 6's FX still work.
  const aa = lean || off.has('traa') ? null : traa(mapped, depthTex, velocityTex, camera);
  const fxBase = aa || (lean ? rtt(mapped, null, null, { type: THREE.UnsignedByteType }) : null);
  pipeline.outputNode = aa || mapped;

  // (D113) the screen under a horror's hold (root.userData.screen: day 6's stare, set from main.js), taken off the
  // TRAA output so the history never sees it: a fisheye, the edges swirled and blurred in towards the middle, static
  // over it, a shake, the corners darkened. All inside one branch on fx.k, so while no door asks for it the pass is a
  // uniform test per pixel. Without TRAA (?off=traa) there is no texture to bend and it does nothing.
  // (D127) and last, tunnel vision: black closing in on an oval round tc (his place on the screen, from the top left)
  // until only a soft-edged window of tw (in screen heights) is left
  const fx = { k: uniform(0), blur: uniform(0), swirl: uniform(0), noise: uniform(0), fish: uniform(0), shake: uniform(new THREE.Vector2()), time: uniform(0),
    tunnel: uniform(0), tc: uniform(new THREE.Vector2(0.5, 0.5)), tw: uniform(0.3) };
  if (fxBase) {
    const src = aa ? aa.getTextureNode() : fxBase;
    pipeline.outputNode = Fn(() => {
      const c = vec4(fxBase).toVar();
      If(fx.k.greaterThan(0), () => {
        const box = vec2(screenSize.x.div(screenSize.y), 1);
        const p = uv().sub(0.5).mul(box);                          // from the middle, in screen heights
        const rn = length(p).div(length(box.mul(0.5)));            // 0 in the middle, 1 in the corners
        const edge = smoothstep(0.25, 1, rn);
        // the fisheye: the middle magnified (by up to 1.28), the corners where they were
        const a = fx.fish.mul(0.22);
        const q = p.mul(float(1).sub(a).add(a.mul(rn).mul(rn))).toVar();
        // the swirl, turning the edges more than the middle, and breathing a little
        const th = fx.swirl.mul(0.45).mul(smoothstep(0.15, 1, rn)).mul(sin(fx.time.mul(1.3)).mul(0.2).add(0.8));
        const cs = cos(th), sn = sin(th);
        q.assign(vec2(q.x.mul(cs).sub(q.y.mul(sn)), q.x.mul(sn).add(q.y.mul(cs))));
        // the shake, scaled in a touch so the edge of the picture never shows
        q.assign(q.add(fx.shake).mul(float(1).sub(length(fx.shake).mul(1.5))));
        const m = q.div(box);
        // the blur: eight taps along the line to the middle, reaching further towards the edges
        const reach = fx.blur.mul(0.09).mul(edge);
        const sum = vec3(0).toVar();
        for (let i = 0; i < 8; i++) sum.addAssign(src.sample(m.mul(float(1).sub(reach.mul(i / 7))).add(0.5)).level(0).rgb);
        const col = sum.mul(1 / 8).toVar();
        // static: grey grain in cells of three pixels, new 30 times a second, heavier at the edges; and torn lines
        const fr = mod(floor(fx.time.mul(30)), 64);
        const cell = floor(uv().mul(screenSize).div(3));
        const grain = fract(sin(dot(cell.add(vec2(fr.mul(7.13), fr.mul(3.71))), vec2(12.9898, 78.233))).mul(43758.5453));
        const row = floor(uv().y.mul(screenSize.y).div(2));
        const torn = step(0.985, fract(sin(row.mul(91.7).add(fr.mul(13.1))).mul(43758.5453)));
        col.assign(mix(col, vec3(grain), fx.noise.mul(0.55).mul(edge.mul(0.7).add(0.3))));
        col.assign(mix(col, vec3(grain.mul(0.5).add(0.45)), torn.mul(fx.noise).mul(0.5)));
        // the corners darken as it closes in
        col.mulAssign(float(1).sub(fx.blur.mul(0.5).mul(smoothstep(0.45, 1.1, rn))));
        // (D127) the oval starts at the screen's own shape, reaching in from the corners, and narrows to a little taller
        // than wide round him; the static goes under the black with the rest of the picture
        const tk = fx.tunnel, dq = screenUV.sub(fx.tc).mul(box);
        const td = length(vec2(dq.x.div(mix(box.x, 0.75, tk)), dq.y));
        const tW = mix(0.72, fx.tw, tk);
        col.mulAssign(float(1).sub(smoothstep(tW, tW.add(mix(0.45, fx.tw.mul(0.6), tk)), td).mul(smoothstep(0, 0.25, tk))));
        c.assign(vec4(col, 1));
      });
      return c;
    })();
  }
  // ?debug=shafts|gi|ao shows one buffer on its own
  const dbg = params.get('debug');
  if (dbg === 'shafts') pipeline.outputNode = vec4(air.r.mul(0.05), air.g.mul(0.01), 0, 1);
  if (dbg === 'gi' && giTex) pipeline.outputNode = vec4(giTex.rgb, 1);
  if (dbg === 'ao' && aoTex) pipeline.outputNode = vec4(vec3(aoTex.r), 1);

  let tier = null;
  function setTier(name) {
    const t = TIERS[name] || TIERS.high;
    tier = name;
    if (gi) {
      gi.sliceCount.value = t.slices;
      gi.stepCount.value = t.steps;
    }
    bloomAmount.value = !lean && t.bloom ? 1 : 0;
    if (shafts) shafts.stepCount.value = t.shaftSteps;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.pixelRatio));
  }
  setTier(tierName);

  return {
    pipeline, scenePass, gi, giAmount, aoAmount, bloomAmount, exposure, gradeAmount, shafts, shaftAmount, beamAmount, fx, lean,
    get tier() { return tier; },
    setTier,
    render() { shafts?.tick(); pipeline.render(); },
  };
}
