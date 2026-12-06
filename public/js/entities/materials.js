/* Surfaces for entities. docs/ENTITY-SYSTEM.md, "Materials".
 *
 * Every surface is a kit.mat (flat colour, matte by default, greyed as the horror settles, dissolving if
 * transient) with two things added: a preset of roughness, metalness, sidedness and print per kind, and a
 * rim, a Fresnel term that lifts the colour where the surface turns away from the eye (Schlick's
 * approximation shape, (1 - n.v)^p). The rim is what reads as thin skin over bone, a wet sheen, the
 * lacquer edge of chitin or the light through a petal, and it costs one dot product per pixel. It
 * multiplies kit.mat's greyed colour, so the static form still goes grey and nothing glows.
 *
 *   const M = makeMaterials(kit);
 *   M.make('bone')                         // the kind's own colour
 *   M.make('wet', '#6B2F2A', { rim: 0.8 })  // any kit.mat option, plus rim and rimPow
 * Kinds: bone, skin, wet, chitin, glass, metal, petal, fur, feather.
 *
 * refract(kit, m, { bend }) makes any of them see-through jelly (day 2's mass and sheet): the frame drawn
 * so far, read a little off where the surface's normal points, tinted and mixed in by how square-on the
 * skin faces you. One shared copy of the colour target a frame, no transmission pass, no second render.
 */
import { normalView, positionView, dot, float, vec3, smoothstep, viewportSharedTexture, screenUV } from 'three/tsl';

/** See-through with cheap refraction. The rim stays the material's own colour; the middle shows what is
 *  behind, bent by `bend` (screen units per unit of normal), tinted, and a little less clear as it greys. */
export function refract(kit, m, { bend = 0.05, tint = [0.62, 0.95, 0.66], alpha = 0.8, greyClear = 0.35 } = {}) {
  const facing = normalView.z.abs();
  m.backdropNode = viewportSharedTexture(screenUV.add(normalView.xy.mul(-bend))).rgb.mul(vec3(...tint));
  m.backdropAlphaNode = smoothstep(0.15, 0.85, facing).mul(alpha).mul(float(1).sub(kit.uniforms.grey.mul(greyClear)));
  return m;
}

const KINDS = {
  bone:    { hex: 'bone', rough: 0.62, rim: 0.22, rimPow: 3 },
  skin:    { hex: 'skin', rough: 0.74, rim: 0.32, rimPow: 2.4 },
  wet:     { hex: 'flesh', rough: 0.22, rim: 0.55, rimPow: 4 },
  chitin:  { hex: 'chitin', rough: 0.36, metal: 0.12, rim: 0.6, rimPow: 5 },
  glass:   { hex: 'wash', rough: 0.06, opacity: 0.4, side: 'double', rim: 1.1, rimPow: 2 },
  metal:   { hex: 'slate', rough: 0.32, metal: 0.85, rim: 0.12, rimPow: 3 },
  petal:   { hex: 'red', rough: 0.82, side: 'double', rim: 0.6, rimPow: 1.5 },
  fur:     { hex: 'grey', rough: 1, print: 'rows', printScale: 40, rim: 0.7, rimPow: 1.2 },
  feather: { hex: 'ink', rough: 0.9, print: 'hatch', printScale: 24, rim: 0.4, rimPow: 1.8 },
};

export function makeMaterials(kit) {
  const { PALETTE, blend } = kit;
  const named = {
    bone: blend(PALETTE.bone, PALETTE.grey, 0.22), skin: blend(PALETTE.bone, PALETTE.laneFloor, 0.55),
    flesh: blend(PALETTE.red, PALETTE.ink, 0.35), chitin: blend(PALETTE.ink, PALETTE.green, 0.25),
  };
  const facing = () => dot(normalView, positionView.normalize().negate()).clamp(0, 1);
  function make(kind, hex = null, opts = {}) {
    const k = KINDS[kind];
    if (!k) throw new Error(`entities/materials: no kind "${kind}"; there are ${Object.keys(KINDS).join(', ')}`);
    const { hex: kh, rim, rimPow, ...preset } = k;
    const { rim: r = rim, rimPow: rp = rimPow, ...rest } = opts;
    const colour = hex || named[kh] || PALETTE[kh];
    const m = kit.mat(colour, { ...preset, ...rest });
    if (r > 0) m.colorNode = m.colorNode.mul(float(1).add(float(1).sub(facing()).pow(rp).mul(r)));
    return m;
  }
  return { make, kinds: Object.keys(KINDS) };
}
