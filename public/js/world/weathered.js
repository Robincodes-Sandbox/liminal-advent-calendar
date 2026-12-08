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
 * any distance. Each surface also has a height field built from the same shapes (rust scabs in
 * layers with blisters and pits, rivet heads, raised grain, a paint skin that lifts where it
 * flakes, sunken seams). calendar/relief.js parallaxes it, lights it and lets it shadow itself, so
 * the relief adds light and shade and the colour stays flat. */
import * as THREE from 'three/webgpu';
import {
  color, float, vec2, vec3, uv, mix, smoothstep, abs, min, max, fract, floor, sin, fwidth, select,
  mx_noise_float, texture, length, positionLocal, normalLocal, uniform,
} from 'three/tsl';
import { makeRelief, linearField, cellDomes, ReliefMaterial } from '../calendar/relief.js';

/** A crisp step at edge, antialiased over one pixel of x. */
const crisp = (edge, x) => { const w = fwidth(x).mul(0.75).max(1e-5); return smoothstep(float(edge).sub(w), float(edge).add(w), x); };

/** Two-octave value-ish noise from MaterialX Perlin, -1..1, for blob shapes with clean outlines. */
const blob = (p, seed) => mx_noise_float(vec3(p, seed)).add(mx_noise_float(vec3(p.mul(2.3), float(seed).add(7))).mul(0.4));

/** A faint dot print, as on the diagram blocks: 1 inside a dot. */
const dots = (p, pitch, r) => { const f = fract(p.div(pitch)).sub(0.5); return float(1).sub(crisp(r, length(f))); };

/** Surface coordinates in metres from the dominant axis of the local normal: front and back faces
 * read x, y; side faces z, y; top and bottom x, z. One planar map per face, so relief runs true on
 * every face of a box. */
export const planarST = (P = positionLocal, n = normalLocal) => {
  const a = abs(n);
  return select(a.z.greaterThanEqual(max(a.x, a.y)), P.xy, select(a.x.greaterThanEqual(a.y), vec2(P.z, P.y), vec2(P.x, P.z)));
};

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
 * alpha is the painted day number, in numberHex; it is read at p / size + 0.5, as the door face's
 * uv. depth: relief depth in metres.
 */
export function seaWood({ p, size = [1, 1], planks: plankCount = 0, paint = null, seed = 0, number = null, numberHex = '#1A1C24', edgeWear = 1, depth = 0.011 }) {
  const m = new ReliefMaterial({ roughness: 0.9, metalness: 0 });
  const [w, h] = size;
  const planks = plankCount || Math.max(1, Math.round(w / 0.36));
  const pw = w / planks;
  // Per-door values live in uniforms so all 24 doors share compiled shaders instead of compiling 72 variants.
  const sizeU = uniform(new THREE.Vector2(w, h));
  const halfU = uniform(new THREE.Vector2(w / 2, h / 2));
  const pwU = uniform(pw);
  const seedU = uniform(seed);
  const sdU = uniform(seed * 3.17);
  const edgeWearU = uniform(edgeWear);
  const depthU = uniform(depth);
  const pv = p.toVar();

  // the slow fields, once per pixel
  const L = {
    warp: linearField(mx_noise_float(vec3(pv.x.mul(1.6), pv.y.mul(0.28), sdU.add(floor(pv.x.add(halfU.x).div(pwU)).mul(3.7)))).mul(1.4), pv),
    cover: linearField(blob(pv.mul(vec2(2.6, 1.3)), sdU.add(5)), pv),
  };

  /** Everything at q, smooth (for height) and as the raw fields (for crisp colour edges). */
  const at = (q) => {
    const px = q.x.add(halfU.x).div(pwU);
    const id = floor(px), f = fract(px);
    const seamDist = min(f, float(1).sub(f)).mul(pwU);
    const warp = L.warp(q).add(sin(q.y.mul(2.1).add(id.mul(2.3))).mul(0.25));
    const gl = abs(fract(q.x.mul(11).add(warp).add(id.mul(0.41))).sub(0.5));
    const low = smoothstep(halfU.y, halfU.y.negate(), q.y);
    let cover = null, edge = null;
    if (paint) {
      const ex = min(q.x.add(halfU.x), halfU.x.sub(q.x)), ey = min(q.y.add(halfU.y), halfU.y.sub(q.y));
      edge = float(1).sub(smoothstep(0.0, 0.13, min(ex, ey))).mul(edgeWearU);
      const nearSeam = float(1).sub(smoothstep(0.0, 0.035, seamDist));
      cover = L.cover(q).sub(edge.mul(0.75)).sub(nearSeam.mul(0.3)).sub(low.mul(0.12));
    }
    return { id, seamDist, gl, low, cover };
  };

  const height = (q) => {
    const a = at(q);
    const seamH = smoothstep(0.003, 0.011, a.seamDist);
    // sea-blasted: the soft wood between the grain lines is worn away, the lines stand proud
    const ridge = float(1).sub(smoothstep(0.03, 0.24, a.gl));
    let hh = float(0.3).add(ridge.mul(0.22));
    if (paint) {
      const skin = smoothstep(-0.665, -0.575, a.cover);
      // the paint's torn edge curls up a little before it lets go
      const lip = smoothstep(-0.66, -0.62, a.cover).mul(smoothstep(-0.5, -0.6, a.cover));
      hh = hh.mul(float(1).sub(skin.mul(0.45))).add(skin.mul(0.4)).add(lip.mul(0.14));
      if (number) {
        const nm = texture(number, q.div(sizeU).add(0.5)).level(0).a.mul(smoothstep(-0.95, -0.85, a.cover));
        hh = hh.add(nm.mul(0.12));
      }
    }
    return hh.mul(seamH);
  };

  const relief = makeRelief({ p: pv, depth: depthU, height });
  m.relief = relief;
  const q = relief.q;
  const a = at(q);

  const seam = crisp(0.009, a.seamDist);                                   // 0 in the gap between boards
  const alt = fract(a.id.mul(0.5).add(seedU.mul(0.5))).greaterThan(0.25).select(1, 0);
  const grain = float(1).sub(crisp(0.06, a.gl));
  const wood = mix(mix(WOOD_A, WOOD_B, alt), WOOD_LINE, grain.mul(0.85));

  // salt: a few pale streaks running down, longer low on the face
  const sx = mx_noise_float(vec3(q.x.mul(9), sdU.add(9), 0)).mul(0.5).add(0.5);
  const sl = mx_noise_float(vec3(q.x.mul(9), q.y.mul(0.9), sdU.add(19)));
  const salt = crisp(0.8, sx).mul(crisp(0.15, sl.add(a.low.mul(0.5))));

  let col = wood;
  let paintMask = float(0);
  if (paint) {
    paintMask = crisp(-0.62, a.cover);
    const pc = uniform(faded(paint));
    // a second, darker field of the same paint where it has weathered thin
    const thin = crisp(-0.42, a.cover).oneMinus().mul(paintMask);
    const print = dots(q, 0.1, 0.017).mul(0.06);
    const paintCol = mix(pc, pc.mul(0.86), thin).mul(float(1).sub(print));
    col = mix(wood, paintCol, paintMask);
    if (number) {
      const nm = texture(number, q.div(sizeU).add(0.5)).a.mul(crisp(-0.9, a.cover)); // number paint holds better
      col = mix(col, uniform(faded(numberHex, 0.1)), nm);
    }
  }
  col = mix(col, SALT, salt.mul(paint ? 0.35 : 0.5));
  m.colorNode = mix(SEAM, col, seam);
  m.roughnessNode = mix(float(0.95), float(0.8), paintMask);
  m.normalNode = relief.normal;
  return m;
}

const IRON = color('#3A3A3E'), IRON_DARK = color('#2A292C'), IRON_HI = color('#5B5856');
const RUST_DEEP = color('#5C2E1E'), RUST = color('#86432A'), RUST_PALE = color('#B0703F');

/**
 * Rusted iron plate. st: vec2 node in surface units (metres), y up. rivetRows: rows ({y, a0, a1,
 * step}) or columns ({col: true, x, a0, a1, step}) of rivets, each with a rust streak running down
 * from it; front: 0..1 node, where rivets may be (1 on the face they belong to). edge: 0..1 node, 1
 * at an edge. streak: how much free streaking runs down the plate. depth: relief depth in metres.
 */
export function rustIron({ st, seed = 0, rivetRows = [], front = float(1), edge = float(0), streak = 1, darken = 0, depth = 0.03 }) {
  const m = new ReliefMaterial({ roughness: 0.8, metalness: 0.3 });
  const seedU = uniform(seed);
  const sdU = uniform(seed * 5.3);
  const streakU = uniform(streak);
  const brightU = uniform(1 - darken);
  const depthU = uniform(depth);
  const sv0 = st.toVar();

  const L = {
    b: linearField(blob(sv0.mul(1.5), sdU.add(4)), sv0),
    sv: linearField(mx_noise_float(vec3(sv0.x.mul(7), sv0.y.mul(0.22), sdU.add(8))), sv0),
    n4: linearField(mx_noise_float(vec3(sv0.mul(4), sdU.add(2))), sv0),
  };

  /** Distance to the nearest rivet centre, and the streak under it, at q. */
  const rivets = (q, sharp) => {
    let d = float(1e3), rivStreak = float(0);
    for (const r of rivetRows) {
      const along = r.col ? q.y : q.x, across = r.col ? q.x.sub(r.x) : q.y.sub(r.y);
      const la = along.sub(r.a0).div(r.step);
      const ca = fract(la.add(0.5)).sub(0.5).mul(r.step);
      const inside = smoothstep(-0.02, 0.0, along.sub(r.a0)).mul(smoothstep(-0.02, 0.0, float(r.a1).sub(along)));
      const dx = r.col ? across : ca, dy = r.col ? ca : across;
      d = min(d, length(vec2(dx, dy)).add(float(1).sub(inside)));
      if (sharp) {
        // a clean stripe, tapering as it runs down, its length varying per rivet
        const below = dy.negate();
        const len = mx_noise_float(vec3(floor(la.add(0.5)).mul(1.7), (r.y ?? r.x) * 3.1, sdU)).mul(0.5).add(0.5)
          .mul(r.col ? 0.3 : 1.3).add(r.col ? 0.06 : 0.2);
        const half = float(0.022).mul(float(1).sub(below.div(len)).max(0));
        rivStreak = max(rivStreak, crisp(0.0, below).mul(crisp(0.0, half.sub(abs(dx)))).mul(inside));
      }
    }
    return { d: d.add(float(1).sub(front).mul(10)), rivStreak: rivStreak.mul(front) };
  };

  const fields = (q) => {
    const b = L.b(q), sv = L.sv(q), n4 = L.n4(q);
    return { b, sv, n4 };
  };

  const height = (q) => {
    const { b, sv, n4 } = fields(q);
    const r = b.add(edge.mul(0.45)).add(smoothstep(0.37, 0.47, sv).mul(streakU.mul(0.5)));
    // scabs in layers, each a step up at the edge of its colour field
    const t1 = smoothstep(0.28, 0.31, r), t2 = smoothstep(0.505, 0.535, r), t3 = smoothstep(0.765, 0.795, r.add(n4.mul(0.15)));
    const blister = cellDomes(q, 0.075, 0.014, 0.027, 0.6, seedU.mul(8).add(1)).mul(t2);
    const pit = cellDomes(q, 0.032, 0.004, 0.009, 0.55, seedU.mul(8).add(5)).mul(t1.mul(0.7).add(0.3));
    let hh = float(0.1).add(t1.mul(0.24)).add(t2.mul(0.15)).add(t3.mul(0.15)).add(blister.mul(0.22)).sub(pit.mul(0.1));
    if (rivetRows.length) {
      const rd = rivets(q, false).d.div(0.04);
      const dome = float(1).sub(rd.mul(rd)).max(0).sqrt();
      hh = max(hh, dome.mul(0.78).add(0.18).mul(rd.lessThan(1).select(1, 0)));
    }
    return hh.max(0);
  };

  const relief = makeRelief({ p: sv0, depth: depthU, height });
  m.relief = relief;
  const q = relief.q;

  let rivet = float(0), rivRing = float(0), rivStreak = float(0);
  if (rivetRows.length) {
    const rv = rivets(q, true);
    rivet = crisp(-0.04, rv.d.negate());
    rivRing = crisp(-0.058, rv.d.negate());
    rivStreak = rv.rivStreak;
  }

  // rust: blotches in three flat tones, more at the edges, plus stripes running down the plate
  const { b, sv, n4 } = fields(q);
  const freeStreak = crisp(0.42, sv).mul(streakU);
  const r = b.add(edge.mul(0.45)).add(freeStreak.mul(0.5));
  const r1 = max(crisp(0.3, r), max(rivStreak, rivRing));
  const r2 = crisp(0.52, r).add(rivStreak.mul(0.5)).min(1);
  const r3 = crisp(0.78, r.add(n4.mul(0.15)));
  const blister = cellDomes(q, 0.075, 0.014, 0.027, 0.6, seedU.mul(8).add(1)).mul(r2);
  const pit = cellDomes(q, 0.032, 0.004, 0.009, 0.55, seedU.mul(8).add(5)).mul(r1.mul(0.7).add(0.3));

  const print = dots(q, 0.12, 0.02).mul(0.07);
  let col = mix(IRON, IRON_DARK, crisp(0.5, edge)).mul(float(1).sub(print));
  col = mix(col, RUST_DEEP, r1);
  col = mix(col, RUST, r2.mul(0.85));
  col = mix(col, RUST_PALE, r3.mul(0.8));
  col = mix(col, RUST_PALE, crisp(0.55, blister).mul(0.45));             // blister caps, a paler flat tone
  col = mix(col, IRON_DARK, crisp(0.4, pit).mul(0.7));                   // pits, dark dots
  col = mix(col, IRON_HI, rivet);
  m.colorNode = col.mul(brightU);
  m.metalnessNode = mix(float(0.45), float(0.0), r1).add(rivet.mul(0.3));
  m.roughnessNode = mix(float(0.6), float(0.95), r1);
  m.normalNode = relief.normal;
  return m;
}
