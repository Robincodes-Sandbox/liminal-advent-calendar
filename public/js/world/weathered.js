/* Weathered surfaces for the calendar, procedural TSL, drawn in the solarise.dev diagram
 * language: flat colour fields with crisp edges, faint dot prints, weathering as shapes of flat
 * colour rather than grime. An illustration of an old thing, slightly sick, not a photograph.
 *
 * seaWood: boards in two flat tones with clean grain lines and dark seams; the door's paint
 * faded to a chalky version of its colour, flaking off in crisp-edged patches (most at the edges
 * and seams) to show the wood; a few pale salt streaks; the day number painted on top.
 *
 * rustIron: a flat iron plate with a dot print; rust as blotches of three flat tones, streaks
 * running down from the rivets round the frame as clean tapering stripes, a darker band at the
 * edges.
 *
 * Every edge between fields is antialiased from its own screen derivative, so it stays clean at
 * any distance. A little relief from the same shapes bends the normal, so flakes and rivets catch
 * the light as the box turns. */
import * as THREE from 'three/webgpu';
import {
  Fn, color, float, vec2, vec3, uv, mix, smoothstep, abs, min, max, fract, floor, sin, fwidth,
  mx_noise_float, positionView, normalView, texture, dot, length,
} from 'three/tsl';

/** View-space normal bent by a height field h (screen-space surface gradient, Mikkelsen). */
export const bumped = Fn(([h, scale]) => {
  const sx = positionView.dFdx(), sy = positionView.dFdy();
  const n = normalView;
  const r1 = sy.cross(n), r2 = n.cross(sx);
  const det = dot(sx, r1);
  const dh = vec2(h.dFdx(), h.dFdy()).mul(scale);
  const grad = r1.mul(dh.x).add(r2.mul(dh.y)).mul(det.sign());
  return n.mul(det.abs()).sub(grad).normalize();
});

/** A crisp step at edge, antialiased over one pixel of x. */
const crisp = (edge, x) => { const w = fwidth(x).mul(0.75).max(1e-5); return smoothstep(float(edge).sub(w), float(edge).add(w), x); };

/** Two-octave value-ish noise from MaterialX Perlin, -1..1, for blob shapes with clean outlines. */
const blob = (p, seed) => mx_noise_float(vec3(p, seed)).add(mx_noise_float(vec3(p.mul(2.3), float(seed).add(7))).mul(0.4));

/** A faint dot print, as on the diagram blocks: 1 inside a dot. */
const dots = (p, pitch, r) => { const f = fract(p.div(pitch)).sub(0.5); return float(1).sub(crisp(r, length(f))); };

/** Mix toward a chalky grey of the same lightness in sRGB: old paint, sun- and salt-faded. */
export function faded(hex, k = 0.26) {
  const c = new THREE.Color(hex), o = {};
  c.getRGB(o, THREE.SRGBColorSpace);
  const l = 0.3 * o.r + 0.55 * o.g + 0.15 * o.b;
  const g = Math.min(1, l * 1.06 + 0.05);
  const f = (v) => v + (g - v) * k;
  return new THREE.Color().setRGB(f(o.r), f(o.g), f(o.b), THREE.SRGBColorSpace);
}

const WOOD_A = color('#9C927F'), WOOD_B = color('#8A806F'), WOOD_LINE = color('#6A6152'), SEAM = color('#3E3830');
const SALT = color('#D9D6C6');

/**
 * Sea-blasted boards. p: vec2 node in surface units (x across, y up the boards). size: [w, h] of
 * the face, for edge wear. paint: hex or null for bare wood. number: optional canvas texture whose
 * alpha is the painted day number, in numberHex.
 */
export function seaWood({ p, size = [1, 1], planks: plankCount = 0, paint = null, seed = 0, number = null, numberHex = '#1A1C24', edgeWear = 1 }) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  const [w, h] = size;
  const planks = plankCount || Math.max(1, Math.round(w / 0.36));
  const pw = w / planks;
  const sd = seed * 3.17;

  const px = p.x.add(w / 2).div(pw);
  const id = floor(px);
  const f = fract(px);
  const seamDist = min(f, float(1).sub(f)).mul(pw);
  const seam = crisp(0.009, seamDist);                                   // 0 in the gap between boards
  const alt = fract(id.mul(0.5).add(seed * 0.5)).greaterThan(0.25).select(1, 0);

  // grain: clean iso-lines of a gently warped field running up the board
  const warp = mx_noise_float(vec3(p.x.mul(1.6), p.y.mul(0.28), float(sd).add(id.mul(3.7)))).mul(1.4)
    .add(sin(p.y.mul(2.1).add(id.mul(2.3))).mul(0.25));
  const gf = p.x.mul(11).add(warp).add(id.mul(0.41));
  const gl = abs(fract(gf).sub(0.5));
  const grain = float(1).sub(crisp(0.06, gl));
  const wood = mix(mix(WOOD_A, WOOD_B, alt), WOOD_LINE, grain.mul(0.85));

  // salt: a few pale streaks running down, longer low on the face
  const low = smoothstep(h / 2, -h / 2, p.y);
  const sx = mx_noise_float(vec3(p.x.mul(9), float(sd).add(9), 0)).mul(0.5).add(0.5);
  const sl = mx_noise_float(vec3(p.x.mul(9), p.y.mul(0.9), float(sd).add(19)));
  const salt = crisp(0.8, sx).mul(crisp(0.15, sl.add(low.mul(0.5))));

  let col = wood, height = seam.mul(0.6).sub(grain.mul(0.15));
  let paintMask = float(0);
  if (paint) {
    const ex = min(p.x.add(w / 2), float(w / 2).sub(p.x)), ey = min(p.y.add(h / 2), float(h / 2).sub(p.y));
    const edge = float(1).sub(smoothstep(0.0, 0.13, min(ex, ey))).mul(edgeWear);
    const nearSeam = float(1).sub(smoothstep(0.0, 0.035, seamDist));
    const cover = blob(p.mul(vec2(2.6, 1.3)), float(sd).add(5)).sub(edge.mul(0.75)).sub(nearSeam.mul(0.3)).sub(low.mul(0.12));
    paintMask = crisp(-0.62, cover);
    const pc = color(faded(paint));
    // a second, darker field of the same paint where it has weathered thin
    const thin = crisp(-0.42, cover).oneMinus().mul(paintMask);
    const print = dots(p, 0.1, 0.017).mul(0.06);
    const paintCol = mix(pc, pc.mul(0.86), thin).mul(float(1).sub(print));
    col = mix(wood, paintCol, paintMask);
    height = height.add(paintMask.mul(0.45));
    if (number) {
      const a = texture(number, uv()).a;
      const nm = a.mul(crisp(-0.9, cover));                              // number paint holds better
      col = mix(col, color(faded(numberHex, 0.1)), nm);
      height = height.add(nm.mul(0.3));
    }
  }
  col = mix(col, SALT, salt.mul(paint ? 0.35 : 0.5));
  m.colorNode = mix(SEAM, col, seam);
  m.roughnessNode = mix(float(0.95), float(0.8), paintMask);
  m.normalNode = bumped(height, float(0.03));
  return m;
}

const IRON = color('#3A3A3E'), IRON_DARK = color('#2A292C'), IRON_HI = color('#5B5856');
const RUST_DEEP = color('#5C2E1E'), RUST = color('#86432A'), RUST_PALE = color('#B0703F');

/**
 * Rusted iron plate. st: vec2 node in surface units, y up. rivetRows: rows ({y, a0, a1, step}) or
 * columns ({col: true, x, a0, a1, step}) of rivets, each with a rust streak running down from it.
 * edge: 0..1 node, 1 at an edge. streak: how much free streaking runs down the plate.
 */
export function rustIron({ st, seed = 0, rivetRows = [], edge = float(0), streak = 1, darken = 0 }) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0.3 });
  const sd = seed * 5.3;

  let rivet = float(0), rivRing = float(0), rivStreak = float(0);
  for (const r of rivetRows) {
    const along = r.col ? st.y : st.x, across = r.col ? st.x.sub(r.x) : st.y.sub(r.y);
    const la = along.sub(r.a0).div(r.step);
    const ca = fract(la.add(0.5)).sub(0.5).mul(r.step);
    const inside = crisp(-0.01, along.sub(r.a0)).mul(crisp(-0.01, float(r.a1).sub(along)));
    const dx = r.col ? across : ca, dy = r.col ? ca : across;
    const d = length(vec2(dx, dy));
    rivet = max(rivet, crisp(-0.04, d.negate()).mul(inside));
    rivRing = max(rivRing, crisp(-0.058, d.negate()).mul(inside));
    // a clean stripe, tapering as it runs down, its length varying per rivet
    const below = dy.negate();
    const len = mx_noise_float(vec3(floor(la.add(0.5)).mul(1.7), (r.y ?? r.x) * 3.1, sd)).mul(0.5).add(0.5)
      .mul(r.col ? 0.3 : 1.3).add(r.col ? 0.06 : 0.2);
    const half = float(0.022).mul(float(1).sub(below.div(len)).max(0));
    rivStreak = max(rivStreak, crisp(0.0, below).mul(crisp(0.0, half.sub(abs(dx)))).mul(inside));
  }

  // rust: blotches in three flat tones, more at the edges, plus stripes running down the plate
  const b = blob(st.mul(1.5), float(sd).add(4));
  const sv = mx_noise_float(vec3(st.x.mul(7), st.y.mul(0.22), float(sd).add(8)));
  const freeStreak = crisp(0.42, sv).mul(streak);
  const r = b.add(edge.mul(0.45)).add(freeStreak.mul(0.5));
  const r1 = max(crisp(0.3, r), max(rivStreak, rivRing));
  const r2 = crisp(0.52, r).add(rivStreak.mul(0.5)).min(1);
  const r3 = crisp(0.78, r.add(mx_noise_float(vec3(st.mul(4), float(sd).add(2))).mul(0.15)));

  const print = dots(st, 0.12, 0.02).mul(0.07);
  let col = mix(IRON, IRON_DARK, crisp(0.5, edge)).mul(float(1).sub(print));
  col = mix(col, RUST_DEEP, r1);
  col = mix(col, RUST, r2.mul(0.85));
  col = mix(col, RUST_PALE, r3.mul(0.8));
  col = mix(col, IRON_HI, rivet);
  m.colorNode = col.mul(1 - darken);
  m.metalnessNode = mix(float(0.45), float(0.0), r1).add(rivet.mul(0.3));
  m.roughnessNode = mix(float(0.6), float(0.95), r1);
  m.normalNode = bumped(rivet.mul(1.4).add(r1.mul(0.25)).add(r3.mul(0.15)), float(0.04));
  return m;
}
