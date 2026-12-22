/* The inside of each door. Every tray gets an interior when its horror is built (on open, or on a
 * hover prefetch), never at startup. Two families:
 *
 * Dressed: the box is a small room. Its walls, floor and ceiling take one procedural surface (tiles,
 * wet plaster, wallpaper over rust, ship's planking, two-tone paint) and it holds a few simple props
 * (a pipe, a bulb on a cord, a shelf of jars, a chair, a picture, standing water). The tray's own
 * iron is hidden behind the liner.
 *
 * Beyond: the back of the box is gone and the opening looks into a space far larger than the box. The
 * space is drawn on one card behind the tray, ray-traced in the card's shader from the camera through
 * the opening, so it has true parallax and costs one draw call. Each fragment is kept only if its ray
 * passes through the door's opening (maskNode), and its depth is pressed into the thin slice just
 * behind the tray's back plane (depthNode), so the tray walls, the folded door and the horror all
 * cover it, it never shows through anything else, and a neighbouring door's space cannot reach it.
 * No stencil: the scene pass's depth texture has none, and SSGI and TRAA read that pass.
 *
 * Contact: kit.interior.props lists the props a horror can reach, in horror units, and
 * kit.interior.touch(p, pressure) presses on whatever is near p (a bulb swings, jars rattle, water
 * rings). The director also forwards every kit.touch here. docs/HORROR-CONTRACT.md, Interior. */
import * as THREE from 'three/webgpu';
import { hasMRT } from '../render/pipeline.js';
import {
  float, vec2, vec3, vec4, color, uniform, mix, smoothstep, clamp, abs, min, max, fract, floor, sin, cos,
  length, normalize, dot, cross, exp, sign, atan, select, mx_noise_float, hash, time, fwidth, step, log2,
  attribute, positionLocal, normalLocal, positionWorld, positionView, cameraPosition, cameraNear, cameraFar, uv,
  viewZToPerspectiveDepth, normalViewGeometry, faceDirection, mrt, packNormalToRGB, mx_worley_noise_vec2,
} from 'three/tsl';
import { planarST } from '../world/weathered.js';
import { chosen } from '../entities/decisions.js';
import { bankColour, frame as fogFrame } from '../world/fogbank.js';
import { beamAz, glareU, place } from '../world/lighthouse.js';

/* ---------------------------------------------------------------- shared nodes */

/** A crisp step at edge, antialiased over about a pixel of x. */
const crisp = (edge, x) => { const w = fwidth(x).mul(0.75).max(1e-5); return smoothstep(float(edge).sub(w), float(edge).add(w), x); };
const noise = (p3) => mx_noise_float(p3);
// TSL's hash takes the integer part of a non-negative seed, so cells are shifted positive and chained
const hash2 = (c, salt = 0) => hash(hash(c.x.add(8192 + salt * 131)).mul(65536).add(c.y.add(8192)));
const hash3 = (c, salt = 0) => hash(hash2(c, salt).mul(65536).add(c.z.add(8192)));

/** A view-space normal bumped by the height field h (metres), from screen derivatives. */
function bump(h, k = 1) {
  const N = normalViewGeometry.mul(faceDirection).normalize();
  const dpx = positionView.dFdx(), dpy = positionView.dFdy();
  const hk = h.mul(k), hx = hk.dFdx(), hy = hk.dFdy();
  const r1 = cross(dpy, N), r2 = cross(N, dpx);
  const det = dot(dpx, r1);
  return abs(det).mul(N).sub(sign(det).mul(r1.mul(hx).add(r2.mul(hy)))).normalize();
}

const IRON = color('#3B3633'), IRON_DARK = color('#25211F');
const RUST_DEEP = color('#5C2E1E'), RUST = color('#86432A'), RUST_PALE = color('#B0703F');

/** Rust in three tones, for wherever a surface has come away from the iron behind it. */
const rustUnder = (st, seed) => {
  const b = noise(vec3(st.mul(9), seed)).add(noise(vec3(st.mul(23), seed + 3)).mul(0.4));
  return mix(mix(RUST_DEEP, RUST, crisp(0.0, b)), RUST_PALE, crisp(0.45, b).mul(0.7));
};

/* ---------------------------------------------------------------- surfaces
 * Each takes { st: face coordinates in metres, P: box-local position in metres (centre origin),
 * n: box-local normal, size: {w, h, d} in metres } and returns { col, rough, h, wet }. Faces: the
 * floor is n.y < -0.5 (a BackSide box), the ceiling n.y > 0.5, the back n.z < -0.5. */

const faces = (n) => ({
  floor: n.y.lessThan(-0.5).select(1, 0), ceil: n.y.greaterThan(0.5).select(1, 0),
  wall: abs(n.y).lessThan(0.5).select(1, 0),
});

const SURFACES = {
  /** Glazed tiles gone yellow, grout black with damp, rust bleeding from the joints, a few tiles
   * gone; a brown tidemark a hand above the standing water. opts: tile, waterY (metres above the
   * floor), tileHex, groutHex. */
  tiles({ st, P, n, size }, { tile = 0.085, waterY = 0.3, tileHex = '#C7C2AE', groutHex = '#34312B', seed = 1 } = {}) {
    const F = faces(n);
    const pitch = mix(float(tile), float(tile * 1.6), F.floor);
    const g = st.div(pitch).add(vec2(0, F.floor.mul(0.5)));
    const id = floor(g), f = fract(g);
    const e = min(min(f.x, float(1).sub(f.x)), min(f.y, float(1).sub(f.y)));
    const grout = float(1).sub(crisp(0.055, e));
    const hv = hash2(id, seed);
    const gone = hv.greaterThan(0.955).select(1, 0);
    const y0 = P.y.add(size.h / 2);
    let col = color(tileHex).mul(hv.mul(0.16).add(0.86));
    // crazing and grime, heavier low down
    const grime = noise(vec3(st.mul(3.2), seed + 2)).mul(0.5).add(0.5).mul(smoothstep(0.9, 0.0, y0.div(size.h)).mul(0.6).add(0.25));
    col = mix(col, color('#6E6450'), grime.mul(0.55));
    // rust running down from the joints
    const run = noise(vec3(st.x.mul(38), st.y.mul(1.4), seed + 5)).mul(0.5).add(0.5);
    const bleed = crisp(0.72, run).mul(F.wall);
    col = mix(col, RUST, bleed.mul(0.45));
    // the tidemark and the stain below it
    const mark = smoothstep(waterY + 0.17, waterY + 0.12, y0).mul(smoothstep(waterY + 0.02, waterY + 0.08, y0));
    col = mix(col, color('#4F3A26'), mark.mul(0.7).mul(F.wall));
    col = mix(col, color('#2E2A22'), smoothstep(waterY + 0.1, waterY - 0.02, y0).mul(F.wall).mul(0.6));
    col = mix(col, color(groutHex), grout);
    col = mix(col, rustUnder(st, seed), gone);
    col = mix(col, col.mul(0.55), F.floor.add(F.ceil.mul(0.4)));
    const h = float(1).sub(grout).sub(gone).max(0).mul(0.004);
    const rough = mix(mix(float(0.34), float(0.85), grout), float(0.9), gone);
    // pale glaze: a little less lamp glow than the other surfaces, so the tiles don't flare
    return { col, rough, h, glow: 1.0 };
  },

  /** Wet lime plaster in a cellar: rising damp in a darker tide with a salt bloom along its edge,
   * hairline cracks, a patch fallen away to the iron. Flagstones underfoot. */
  plaster({ st, P, n, size }, { baseHex = '#8A8170', dampHex = '#4F4A3F', seed = 2 } = {}) {
    const F = faces(n);
    const y0 = P.y.add(size.h / 2);
    const nb = noise(vec3(st.mul(1.7), seed)).add(noise(vec3(st.mul(5.3), seed + 1)).mul(0.35));
    let col = color(baseHex).mul(nb.mul(0.08).add(0.95));
    const dampLine = float(size.h * 0.42).add(nb.mul(size.h * 0.18));
    const damp = smoothstep(dampLine.add(0.03), dampLine.sub(0.05), y0).mul(F.wall);
    col = mix(col, color(dampHex), damp.mul(0.85));
    const bloom = crisp(0.0, y0.sub(dampLine).add(0.01)).mul(crisp(0.0, dampLine.add(0.045).sub(y0))).mul(F.wall);
    col = mix(col, color('#D6D0BD'), bloom.mul(noise(vec3(st.mul(40), seed + 4)).mul(0.3).add(0.6)));
    const cr = abs(noise(vec3(st.mul(2.4), seed + 7)));
    const crack = float(1).sub(crisp(0.018, cr)).mul(crisp(0.15, noise(vec3(st.mul(0.9), seed + 9)).mul(0.5).add(0.5)));
    col = mix(col, color('#2A2620'), crack.mul(0.8));
    const fall = crisp(0.62, noise(vec3(st.mul(1.1), seed + 11)).mul(0.5).add(0.5)).mul(F.wall);
    col = mix(col, rustUnder(st, seed), fall);
    // flags on the floor, black seams
    const fg = st.div(0.32), fid = floor(fg), ff = fract(fg);
    const seam = float(1).sub(crisp(0.03, min(min(ff.x, float(1).sub(ff.x)), min(ff.y, float(1).sub(ff.y)))));
    const flag = color('#4A463D').mul(hash2(fid, seed).mul(0.3).add(0.75));
    col = mix(col, mix(flag, color('#1E1C18'), seam), F.floor);
    col = mix(col, col.mul(0.6), F.ceil);
    const h = float(0.003).mul(float(1).sub(fall)).sub(crack.mul(0.002)).sub(seam.mul(F.floor).mul(0.004));
    const rough = mix(float(0.92), float(0.45), damp.add(F.floor.mul(0.5)).min(1));
    return { col, rough, h };
  },

  /** Wallpaper over iron: a faded trellis with a small flower in each diamond, torn and curling,
   * the rust showing where it has come away; a dark skirting; bare boards underfoot. */
  wallpaper({ st, P, n, size }, { paperHex = '#77847F', motifHex = '#A3AB9E', seed = 3, pitch = 0.1 } = {}) {
    const F = faces(n);
    const y0 = P.y.add(size.h / 2);
    const q = st.div(pitch);
    const dA = abs(fract(q.x.add(q.y)).sub(0.5)), dB = abs(fract(q.x.sub(q.y)).sub(0.5));
    const trellis = float(1).sub(crisp(0.035, min(dA, dB)));
    const cell = fract(q.add(0.5)).sub(0.5);
    const petal = crisp(0.0, float(0.15).sub(length(cell).add(cos(atan(cell.y, cell.x).mul(5)).mul(0.03))));
    const motif = max(trellis.mul(0.7), petal);
    let col = mix(color(paperHex), color(motifHex), motif);
    // sun-fade and water rings
    const blot = noise(vec3(st.mul(2.1), seed)).mul(0.5).add(0.5);
    col = mix(col, color('#8E7F62'), smoothstep(0.55, 0.85, blot).mul(0.35));
    // tears: more near the top and the corners
    const tearField = noise(vec3(st.mul(2.6), seed + 3)).mul(0.5).add(0.5).add(y0.div(size.h).mul(0.14));
    const torn = crisp(0.75, tearField).mul(F.wall);
    const curl = crisp(0.71, tearField).mul(float(1).sub(torn)).mul(F.wall);
    col = mix(col, color('#B5AC92'), curl.mul(0.8));              // the paper's pale back, curling
    col = mix(col, mix(rustUnder(st, seed), color('#3A332B'), 0.35), torn);
    // skirting
    const skirt = float(1).sub(crisp(0.075, y0)).mul(F.wall);
    col = mix(col, color('#2B2420'), skirt);
    // boards
    const bw = st.y.div(0.09), bid = floor(bw);
    const grain = noise(vec3(st.x.mul(1.2), bw.mul(6), seed + 6)).mul(0.5).add(0.5);
    const board = color('#3C3026').mul(hash(bid.add(8192 + seed * 7)).mul(0.35).add(0.7)).mul(grain.mul(0.3).add(0.8));
    const bseam = float(1).sub(crisp(0.05, abs(fract(bw).sub(0.5)).mul(-1).add(0.5)));
    col = mix(col, mix(board, color('#141110'), bseam), F.floor);
    col = mix(col, color('#5C5546'), F.ceil);
    const h = curl.mul(0.006).add(skirt.mul(0.01)).sub(torn.mul(0.001)).sub(bseam.mul(F.floor).mul(0.003));
    const rough = mix(float(0.8), float(0.9), torn);
    return { col, rough, h };
  },

  /** Ship's planking, tarred seams, salt in the grain, round nail heads. */
  planks({ st, P, n, size }, { woodHex = '#4D4237', seed = 4, board = 0.11 } = {}) {
    const F = faces(n);
    const bw = st.y.div(board), bid = floor(bw);
    const grain = noise(vec3(st.x.mul(0.9), bw.mul(9), bid.add(seed))).mul(0.5).add(0.5);
    let col = color(woodHex).mul(hash(bid.add(8192 + seed * 5)).mul(0.4).add(0.7)).mul(grain.mul(0.35).add(0.78));
    const salt = crisp(0.55, noise(vec3(st.x.mul(14), st.y.mul(60), seed + 2)).mul(0.5).add(0.5));
    col = mix(col, color('#B9B4A3'), salt.mul(0.25));
    const sd = abs(fract(bw).sub(0.5)).mul(-1).add(0.5);
    const seam = float(1).sub(crisp(0.04, sd));
    col = mix(col, color('#0F0D0B'), seam);
    const nails = fract(vec2(st.x.div(0.45).add(hash(bid.add(8192)).mul(0.3)), bw)).sub(vec2(0.5, 0.5));
    const nail = float(1).sub(crisp(0.0, length(nails.mul(vec2(0.45 / board, 1))).sub(0.08)));
    col = mix(col, RUST_DEEP, nail);
    col = mix(col, col.mul(0.6), F.ceil);
    const h = float(0.003).sub(seam.mul(0.003)).add(nail.mul(0.001));
    return { col, rough: mix(float(0.86), float(0.6), nail), h };
  },

  /** Institutional two-tone paint, a dark stripe at the dado, chipped to rust, grime low down. */
  paint({ st, P, n, size }, { lowHex = '#3D5A4F', highHex = '#ADA690', stripeHex = '#5E2620', dado = 0.45, seed = 5 } = {}) {
    const F = faces(n);
    const y0 = P.y.add(size.h / 2), d = float(size.h * dado);
    let col = mix(color(lowHex), color(highHex), crisp(0.0, y0.sub(d)));
    col = mix(col, color(stripeHex), crisp(0.0, y0.sub(d).add(0.012)).mul(crisp(0.0, d.add(0.012).sub(y0))));
    const chip = crisp(0.7, noise(vec3(st.mul(6), seed)).mul(0.5).add(0.5).add(noise(vec3(st.mul(19), seed + 1)).mul(0.12)));
    col = mix(col, color('#211E1A'), smoothstep(size.h * 0.5, 0.0, y0).mul(0.35).mul(F.wall));
    col = mix(col, rustUnder(st, seed), chip);
    col = mix(col, color('#2B2925'), F.floor);
    col = mix(col, color('#6B675A'), F.ceil);
    return { col, rough: mix(float(0.55), float(0.9), chip), h: float(0.002).mul(float(1).sub(chip)) };
  },
};

/* ---------------------------------------------------------------- materials */

/** The lamp's fall-off, as the tray has it: bright near the hidden lamp, a faint fill elsewhere. */
function lampGlow(ctx, P) {
  const fall = float(1).div(float(1).add(length(P.sub(ctx.lampWorld)).div(0.42).pow(2)));
  return ctx.lampColour.mul(ctx.lamp).mul(fall.mul(0.85).add(0.1));
}

/** A lit material for the interior: colour, roughness and bump from a surface, glowing in the lamp. */
function litMat(ctx, { col, rough, h = null, metal = 0, bumpK = 1, glow = 1.3, side = THREE.FrontSide }) {
  const m = new THREE.MeshStandardNodeMaterial({ side });
  m.colorNode = col;
  m.roughnessNode = rough;
  m.metalnessNode = float(metal);
  if (h) m.normalNode = bump(h, bumpK);
  m.emissiveNode = col.mul(lampGlow(ctx, positionWorld)).mul(glow);
  return m;
}

/** Plain prop materials. */
const ironMat = (ctx, seed = 1) => {
  const st = planarST().mul(4);
  const r = noise(vec3(st.mul(3), seed)).mul(0.5).add(0.5);
  return litMat(ctx, { col: mix(IRON, RUST_DEEP, crisp(0.5, r)), rough: float(0.7), metal: 0.3 });
};

/* ---------------------------------------------------------------- props
 * Built in metres in the interior's box frame (z = 0 at the panel front, the box from ctx.zf to
 * ctx.zb), then listed for the horror in horror units. A prop that moves when touched has a spring
 * with an axis; touch() adds to its speed. */

function addProp(ctx, name, obj, at, reach, spring = null) {
  ctx.w.add(obj);
  const prop = { name, p: new THREE.Vector3().copy(at).multiplyScalar(ctx.u), r: reach * ctx.u, obj, spring };
  ctx.props.push(prop);
  return prop;
}

/** A swinging spring on an object's rotation: a = angle, v = speed. */
const swing = (obj, axis, k = 9, damp = 1.2, gain = 1) => ({ obj, axis, k, damp, gain, a: 0, v: 0, base: obj.rotation[axis] });

/** Water held behind glass (props.water with `glass`; Robin, 2026-12-05, day 1: "maybe it's ... a glass
 * wall, and there's water kind of sloshing around behind it"). A pane in an iron frame stands across the
 * front of the room from the floor to `rise` above the water. Through it, the water's front face: murky,
 * darker with depth, motes hanging in it, light caught in the top few centimetres and a bright meniscus
 * where the surface meets the glass. The surface sloshes as three standing waves of the box (side to
 * side, its second harmonic, front to back) at their own periods (shallow-water dispersion for this
 * depth), lightly damped, kept stirring by a faint drift (`slosh`, metres) and kicked by whatever touches
 * the water (`kick`, metres a second per unit of pressure). The front face's top edge and the surface
 * both ride the same waves. prop.tank gives the pane to the horror in horror units ({ z, top }), so its
 * parts can keep off it; prop.wave (also tank.wave) holds the three heights (metres) for checks. */
function waterTank(ctx, { level = 0.3, rise = 0.07, slosh = 0.006, kick = 0.06, inset = 0.02 } = {}) {
  const { W, H, zb, zf } = ctx;
  const zG = zf - inset, zF = zG - 0.012, Dw = zF - zb, zm = (zb + zF) / 2, y0 = -H / 2, top = level + rise;
  const S = uniform(new THREE.Vector3());
  const eta = (x, z) => S.x.mul(sin(x.mul(Math.PI / W))).add(S.y.mul(cos(x.mul(2 * Math.PI / W)))).add(S.z.mul(sin(float(z).sub(zm).mul(Math.PI / Dw))));
  const g = new THREE.Group();

  // the surface, from the back wall to the water's front face, riding the waves; rings where touched
  const rings = Array.from({ length: 4 }, () => uniform(new THREE.Vector4(0, 0, -100, 0)));
  const P = positionLocal.xy, sz = float(zm).sub(positionLocal.y);
  let h = noise(vec3(P.mul(6), time.mul(0.12))).mul(0.0006).add(eta(positionLocal.x, sz));
  for (const u of rings) {
    const age = time.sub(u.z), r = length(P.sub(u.xy));
    const front = age.mul(0.42);
    const live = smoothstep(front, front.sub(0.02), r).mul(exp(age.mul(-1.1))).mul(exp(r.mul(-4)));
    h = h.add(sin(r.mul(90).sub(age.mul(38))).mul(live).mul(u.w).mul(0.0022));
  }
  // lit from above by the lamp, it reads as water (Robin, 2026-12-05: "the water there needs to look like it
  // fills the whole place ... it's just too dark"): a murky teal, glossy, with the light it focuses moving on it
  const sx = positionLocal.x, sy = positionLocal.y;
  const caustics = (x, y, s) => {
    const w1 = noise(vec3(x.mul(7), y.mul(9), time.mul(0.3).add(s))).mul(5), w2 = noise(vec3(x.mul(6).add(3), y.mul(8), time.mul(0.27).add(s + 5))).mul(5);
    return sin(x.mul(29).add(y.mul(13)).add(time.mul(1.1)).add(w1)).abs().oneMinus().pow(8)
      .add(sin(x.mul(-21).add(y.mul(27)).sub(time.mul(0.8)).add(w2)).abs().oneMinus().pow(8)).mul(0.6);
  };
  const sCaust = caustics(sx, sy, 0);
  const sm = litMat(ctx, { col: mix(color('#21403A'), color('#5F8676'), sCaust.mul(0.6)), rough: float(0.05), h, bumpK: 1, glow: 1.1 });
  sm.positionNode = positionLocal.add(vec3(0, 0, eta(positionLocal.x, sz)));
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(W, Dw, 24, 12), sm);
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(0, y0 + level, zm);
  sheet.receiveShadow = true;
  sheet.frustumCulled = false;

  // the water's front face, seen through the pane
  const fx = positionLocal.x, fy = positionLocal.y, etaF = eta(fx, zF);
  const dd = float(1).sub(uv().y).mul(etaF.add(level));                    // metres below the surface
  const murk = noise(vec3(fx.mul(4), fy.mul(6), time.mul(0.06))).mul(0.5).add(0.5);
  let fc = mix(color('#6F9282'), color('#1C3230'), smoothstep(0, level * 0.9, dd)).mul(murk.mul(0.3).add(0.85));
  const mp = vec2(fx.mul(80), fy.mul(80).add(time.mul(0.35))), mc = floor(mp), mf = fract(mp).sub(0.5);
  const mote = hash2(mc, 7).greaterThan(0.94).select(1, 0).mul(smoothstep(0.24, 0.06, length(mf)));
  fc = mix(fc, color('#B5B095'), mote.mul(0.45).mul(float(1).sub(smoothstep(0, level, dd).mul(0.7))));
  // the lamp's light focused by the moving surface: bright crossing threads near the top, fading with depth
  const caust = caustics(fx, fy, 9);
  fc = fc.add(color('#B9D2B0').mul(caust.mul(smoothstep(0.22, 0, dd)).mul(0.55)));
  // the bright line where the surface meets the glass, and the lit band just under it
  fc = fc.add(color('#9FBFA8').mul(smoothstep(0.05, 0.004, dd).mul(0.25)));
  fc = mix(fc, color('#F2F6E2'), smoothstep(0.014, 0.002, dd));
  const fm = litMat(ctx, { col: fc, rough: float(0.25), glow: 1.5 });
  fm.positionNode = positionLocal.add(vec3(0, etaF.mul(uv().y), 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, level, 48, 1), fm);
  face.position.set(0, y0 + level / 2, zF);
  face.frustumCulled = false;

  // the pane: nearly clear, a film below the waterline, a crust of scum a little above it, streaks, and
  // two diagonal bands of the lamp's sheen (the oldest cue that a flat thing is glass)
  const gm = new THREE.MeshStandardNodeMaterial({ roughness: 0.06, metalness: 0 });
  gm.transparent = true; gm.depthWrite = false;
  const gx = positionLocal.x, gy = positionLocal.y.add(top / 2);
  const streak = noise(vec3(gx.mul(9), gy.mul(1.3), 11)).mul(0.5).add(0.5);
  const smear = noise(vec3(gx.mul(2.4), gy.mul(2.4), 13)).mul(0.5).add(0.5);
  const tide = smoothstep(0.016, 0.0, abs(gy.sub(level + 0.024))).mul(streak.mul(0.7).add(0.3));
  const film = smoothstep(level + 0.03, level + 0.004, gy).mul(smear);
  const dg = gx.add(gy.mul(0.8));
  const sheen = smoothstep(0.05, 0.0, abs(dg.add(0.55))).add(smoothstep(0.018, 0.0, abs(dg.add(0.42))).mul(0.6))
    .add(smoothstep(0.03, 0.0, abs(dg.sub(0.7))).mul(0.5));
  gm.colorNode = mix(color('#9DB5AA'), color('#6B6646'), tide.add(film.mul(0.4)).clamp(0, 1));
  gm.opacityNode = float(0.06).add(film.mul(0.16)).add(tide.mul(0.6)).add(sheen.mul(0.22)).add(smoothstep(0.03, 0, gy).mul(0.3)).clamp(0, 0.85);
  gm.emissiveNode = color('#E4EAD6').mul(sheen.mul(0.5)).mul(ctx.lamp.mul(0.6).add(0.15)).add(gm.colorNode.mul(lampGlow(ctx, positionWorld)).mul(0.3));
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(W, top), gm);
  pane.position.set(0, y0 + top / 2, zG);
  pane.renderOrder = 2;

  // its frame: a rail along the top, a post each side
  const iron = ironMat(ctx, 7);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(W, 0.022, 0.034), iron);
  rail.position.set(0, y0 + top + 0.011, zG);
  const posts = [-1, 1].map((sd) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, top, 0.034), iron); m.position.set(sd * (W / 2 - 0.015), y0 + top / 2, zG); return m; });
  for (const m of [rail, ...posts]) m.castShadow = m.receiveShadow = true;
  g.add(sheet, face, pane, rail, ...posts);

  const prop = addProp(ctx, 'water', g, new THREE.Vector3(0, y0 + level, zm), Math.max(W, Dw) / 2);
  prop.level = (y0 + level) * ctx.u;
  prop.tank = { z: zG * ctx.u, top: (y0 + top + 0.022) * ctx.u };
  // the three standing waves: wavenumber, angular frequency (deep-to-shallow dispersion), damping
  const G = 9.81, ks = [Math.PI / W, 2 * Math.PI / W, Math.PI / Dw];
  const om = ks.map((k) => Math.sqrt(G * k * Math.tanh(k * level)));
  const wave = [0, 0, 0], vel = [0, 0, 0], drive = [[1, 0.7, 0], [0.5, 0.63, 1], [0.8, 0.66, 2]];
  let clock = 0;
  prop.wave = prop.tank.wave = wave;
  prop.step = (dt) => {
    clock += dt;
    const n = Math.ceil(dt / 0.01), h1 = dt / n;
    for (let q = 0; q < n; q++) for (let i = 0; i < 3; i++) {
      const [amp, f, ph] = drive[i], target = slosh * amp * Math.sin(om[i] * f * clock + ph);
      vel[i] += (-om[i] * om[i] * (wave[i] - target) - 2 * 0.05 * om[i] * vel[i]) * h1;
      wave[i] += vel[i] * h1;
    }
    S.value.set(wave[0], wave[1], wave[2]);
  };
  let next = 0, last = -1;
  const at = new THREE.Vector3();
  // touches within a few cm of the surface start a ring (at most one every 0.25 s) and kick the waves
  prop.onTouch = (p, pressure, now, r = 0) => {
    at.copy(p).multiplyScalar(1 / ctx.u);
    if (Math.abs(at.y - (y0 + level)) > 0.06 + r / ctx.u || now - last < 0.25) return false;
    if (Math.abs(at.x) > W / 2 || at.z > zF || at.z < zb) return false;
    last = now;
    const u = rings[next++ % rings.length];
    u.value.set(at.x, -(at.z - zm), now, Math.min(1, pressure));
    const k = kick * Math.min(1, pressure);
    vel[0] -= k * Math.sin(Math.PI * at.x / W); vel[1] -= k * Math.cos(2 * Math.PI * at.x / W); vel[2] -= k * Math.sin(Math.PI * (at.z - zm) / Dw);
    return true;
  };
  return prop;
}

const PROPS = {
  /** A run of iron pipe: along the back wall under the ceiling, an elbow, down a side wall. */
  pipe(ctx, { side = 1, high = 0.12, r = 0.035, down = 0.7 } = {}) {
    const { W, H, zb } = ctx;
    const g = new THREE.Group();
    const mat = ironMat(ctx, 3);
    const run = new THREE.Mesh(new THREE.CylinderGeometry(r, r, W * 0.9, 12), mat);
    run.rotation.z = Math.PI / 2;
    run.position.set(0, H / 2 - high, zb + r + 0.02);
    const drop = new THREE.Mesh(new THREE.CylinderGeometry(r, r, H * down, 12), mat);
    drop.position.set(side * (W / 2 - r - 0.02), H / 2 - high - H * down / 2, zb + r + 0.02);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(r * 1.25, 12, 8), mat);
    elbow.position.set(side * (W / 2 - r - 0.02), H / 2 - high, zb + r + 0.02);
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.5, r * 1.5, 0.02, 12), mat);
    flange.rotation.z = Math.PI / 2;
    flange.position.set(-side * W * 0.15, H / 2 - high, zb + r + 0.02);
    for (const m of [run, drop, elbow, flange]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
    return addProp(ctx, 'pipe', g, new THREE.Vector3(0, H / 2 - high, zb + r), W / 2);
  },

  /** A bare bulb on a cord from the ceiling, faintly lit; it swings when touched. */
  bulb(ctx, { x = 0.3, z = 0.5, cord = 0.35 } = {}) {
    const { H, zb, zf } = ctx;
    const pivot = new THREE.Group();
    const zz = zf + (zb - zf) * z;
    pivot.position.set(x, H / 2, zz);
    const cordM = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, cord, 6), litMat(ctx, { col: color('#1A1816'), rough: float(0.6) }));
    cordM.position.y = -cord / 2;
    const bulbMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.25 });
    bulbMat.colorNode = color('#D9CBA0');
    // a filament barely alive, flickering with the lamp
    bulbMat.emissiveNode = color('#F1C77A').mul(ctx.lamp.mul(0.9).add(0.05)).mul(sin(time.mul(23)).mul(0.08).add(0.92));
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), bulbMat);
    glass.position.y = -cord - 0.03;
    glass.scale.y = 1.25;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.03, 10), ironMat(ctx, 5));
    cap.position.y = -cord - 0.002;
    pivot.add(cordM, cap, glass);
    for (const m of [cordM, cap, glass]) m.castShadow = true;
    return addProp(ctx, 'bulb', pivot, new THREE.Vector3(x, H / 2 - cord - 0.03, zz), 0.16, swing(pivot, 'z', 10, 0.6, 2.2));
  },

  /** Standing water: a black, still surface across the floor that rings where it is touched. With
   *  `glass`, the water is held behind a glass pane across the front of the room (waterTank below). */
  water(ctx, { level = 0.3, glass = false, ...tank } = {}) {
    if (glass) return waterTank(ctx, { level, ...tank });
    const { W, H, zb, zf } = ctx;
    const D = zf - zb;
    const rings = Array.from({ length: 4 }, () => uniform(new THREE.Vector4(0, 0, -100, 0)));
    const P = positionLocal.xy; // plane local: x across, y = -z of the box
    let h = noise(vec3(P.mul(6), time.mul(0.12))).mul(0.0006);
    for (const u of rings) {
      const age = time.sub(u.z), r = length(P.sub(u.xy));
      const front = age.mul(0.42);
      const live = smoothstep(front, front.sub(0.02), r).mul(exp(age.mul(-1.1))).mul(exp(r.mul(-4)));
      h = h.add(sin(r.mul(90).sub(age.mul(38))).mul(live).mul(u.w).mul(0.0022));
    }
    const m = litMat(ctx, { col: color('#090B0B'), rough: float(0.06), h, bumpK: 1, glow: 0.6 });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(W, D), m);
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.set(0, -H / 2 + level, (zb + zf) / 2);
    sheet.receiveShadow = true;
    let next = 0, last = -1;
    const at = new THREE.Vector3();
    const prop = addProp(ctx, 'water', sheet, new THREE.Vector3(0, -H / 2 + level, (zb + zf) / 2), Math.max(W, D) / 2);
    prop.level = (-H / 2 + level) * ctx.u;
    // touches within a few cm of the surface start a ring (at most one every 0.25 s)
    prop.onTouch = (p, pressure, now, r = 0) => {
      at.copy(p).multiplyScalar(1 / ctx.u);
      if (Math.abs(at.y - (-H / 2 + level)) > 0.06 + r / ctx.u || now - last < 0.25) return false;
      if (Math.abs(at.x) > W / 2 || at.z > zf || at.z < zb) return false;
      last = now;
      const u = rings[next++ % rings.length];
      u.value.set(at.x, -(at.z - (zb + zf) / 2), now, Math.min(1, pressure));
      return true;
    };
    return prop;
  },

  /** A wall shelf of specimen jars, dark glass with something pale in each; they rattle when touched. */
  jars(ctx, { x = 0.6, y = 0.0, count = 5, width = 0.5 } = {}) {
    const { zb } = ctx;
    const g = new THREE.Group();
    g.position.set(x, y, zb + 0.09);
    const board = new THREE.Mesh(new THREE.BoxGeometry(width, 0.022, 0.16), litMat(ctx, { col: color('#3A2F25'), rough: float(0.85) }));
    board.castShadow = board.receiveShadow = true;
    g.add(board);
    const glassMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.15, metalness: 0 });
    // dark green glass; a pale shape suspended in it
    const pale = smoothstep(0.35, 0.0, length(positionLocal.mul(vec3(1, 0.55, 1)).sub(vec3(0, 0.1, 0))));
    glassMat.colorNode = mix(color('#1C2A22'), color('#B9B49A'), pale.mul(0.7));
    glassMat.emissiveNode = mix(color('#1C2A22'), color('#C9C3A2'), pale).mul(lampGlow(ctx, positionWorld)).mul(1.1);
    const jar = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 2, 14), glassMat, count);
    jar.castShadow = true;
    const r = (i) => 0.03 + 0.012 * Math.sin(i * 2.7 + 1);
    const jarsAt = [];
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const px = -width / 2 + width * (i + 0.5) / count, rad = r(i), hh = rad * (1.5 + 0.4 * Math.cos(i * 1.9));
      jarsAt.push({ x: px, rad, hh, a: 0, v: 0 });
      m4.makeScale(rad, hh, rad).setPosition(px, 0.011 + hh, 0);
      jar.setMatrixAt(i, m4);
    }
    g.add(jar);
    const prop = addProp(ctx, 'jars', g, new THREE.Vector3(x, y + 0.05, zb + 0.09), width / 2 + 0.12);
    const q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3(), e = new THREE.Euler();
    prop.step = (dt) => {
      let moving = false;
      for (let i = 0; i < count; i++) {
        const j = jarsAt[i];
        if (j.a === 0 && j.v === 0) continue;
        j.v += (-60 * j.a - 4 * j.v) * dt; j.a += j.v * dt;
        if (Math.abs(j.a) < 1e-4 && Math.abs(j.v) < 1e-3) { j.a = j.v = 0; }
        q.setFromEuler(e.set(0, 0, j.a));
        jar.setMatrixAt(i, m4.compose(pos.set(j.x - Math.sin(j.a) * j.hh, 0.011 + j.hh, 0), q, s.set(j.rad, j.hh, j.rad)));
        moving = true;
      }
      if (moving) jar.instanceMatrix.needsUpdate = true;
    };
    prop.onTouch = (p, pressure) => {
      for (let i = 0; i < count; i++) jarsAt[i].v += (i % 2 ? 1 : -1) * pressure * (1.2 + 0.4 * Math.sin(i * 5.1));
    };
    return prop;
  },

  /** A small upright chair, doll's-house size against the room, a little off square. It rocks. */
  chair(ctx, { x = 0.3, z = 0.55, size = 0.36, turn = -0.5 } = {}) {
    const { H, zb, zf } = ctx;
    const pivot = new THREE.Group();
    const zz = zf + (zb - zf) * z;
    pivot.position.set(x, -H / 2, zz);
    pivot.rotation.y = turn;
    const mat = litMat(ctx, { col: color('#2E241D'), rough: float(0.7) });
    const parts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, 8);
    parts.castShadow = parts.receiveShadow = true;
    const s = size, leg = 0.022 * s / 0.36 * 1.4, seatY = s * 0.5, m4 = new THREE.Matrix4();
    const put = (i, px, py, pz, sx, sy, sz) => parts.setMatrixAt(i, m4.makeScale(sx, sy, sz).setPosition(px, py, pz));
    const w = s * 0.46;
    put(0, 0, seatY, 0, w, s * 0.05, w);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], i) => put(1 + i, a * (w / 2 - leg / 2), seatY / 2, b * (w / 2 - leg / 2), leg, seatY, leg));
    put(5, -(w / 2 - leg / 2), seatY + s * 0.28, -(w / 2 - leg / 2), leg, s * 0.56, leg);
    put(6, (w / 2 - leg / 2), seatY + s * 0.28, -(w / 2 - leg / 2), leg, s * 0.56, leg);
    put(7, 0, seatY + s * 0.47, -(w / 2 - leg / 2), w, s * 0.12, leg * 0.8);
    pivot.add(parts);
    return addProp(ctx, 'chair', pivot, new THREE.Vector3(x, -H / 2 + seatY, zz), s * 0.9, swing(pivot, 'x', 30, 3, 0.6));
  },

  /** A small picture hung askew on the back wall, its glass gone dark. It swings on its nail. */
  picture(ctx, { x = -0.2, y = 0.18, w = 0.22, h = 0.17, tilt = 0.12 } = {}) {
    const { zb } = ctx;
    const pivot = new THREE.Group();
    pivot.position.set(x, y + h / 2 + 0.03, zb + 0.012);
    pivot.rotation.z = tilt;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.016), litMat(ctx, { col: color('#2C2219'), rough: float(0.6) }));
    frame.position.y = -h / 2 - 0.03;
    const pm = new THREE.MeshStandardNodeMaterial({ roughness: 0.12 });
    // a portrait gone to a dark oval, a pale face-shape where the varnish has bloomed
    const pu = positionLocal.xy.div(vec2(w * 0.8, h * 0.8));
    const oval = smoothstep(0.42, 0.38, length(pu.mul(vec2(1.1, 0.85))));
    const face = smoothstep(0.16, 0.1, length(pu.sub(vec2(0, 0.06)).mul(vec2(1.25, 0.95))));
    pm.colorNode = mix(color('#14120F'), mix(color('#2B2A22'), color('#8F8873'), face), oval);
    pm.emissiveNode = pm.colorNode.mul(lampGlow(ctx, positionWorld)).mul(1.2);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, h * 0.8), pm);
    pic.position.set(0, -h / 2 - 0.03, 0.0085);
    frame.castShadow = true;
    pivot.add(frame, pic);
    return addProp(ctx, 'picture', pivot, new THREE.Vector3(x, y, zb + 0.02), Math.max(w, h) * 1.3, swing(pivot, 'z', 14, 0.8, 1.6));
  },

  /** An iron ring on a plate bolted to the floor, the kind a beast is tied to. It lies flat; pulled, it
   * jerks up and rattles back down on its staple. */
  ring(ctx, { x = -0.2, z = 0.9, r = 0.03 } = {}) {
    const { W, H, zb, zf } = ctx;
    const xx = W * x, zz = zf + (zb - zf) * z;
    const mat = ironMat(ctx, 9);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r * 1.3, 0.008, 10), mat);
    plate.position.set(xx, -H / 2 + 0.004, zz);
    const staple = new THREE.Mesh(new THREE.TorusGeometry(r * 0.35, r * 0.12, 6, 10, Math.PI), mat);
    staple.position.set(xx, -H / 2 + 0.008, zz);
    const pivot = new THREE.Group();
    pivot.position.set(xx, -H / 2 + 0.012, zz);
    pivot.rotation.x = -1.45;
    const loop = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 20), mat);
    loop.position.y = r;
    pivot.add(loop);
    for (const m of [plate, staple, loop]) { m.castShadow = true; m.receiveShadow = true; }
    ctx.w.add(plate, staple);
    const prop = addProp(ctx, 'ring', pivot, new THREE.Vector3(xx, -H / 2 + 0.014, zz + r), r * 3, swing(pivot, 'x', 26, 8, 0));
    // always lifted, never pushed into the floor; heavily damped so it drops back without bouncing through
    prop.onTouch = (p, k) => { prop.spring.v += 9 * k; };
    return prop;
  },
};

/* ---------------------------------------------------------------- beyond
 * The card: a plane behind the tray, larger than the opening's view of it. Its shader works in the
 * interior's metre frame: C the camera, Pp the fragment, both carried into that frame by one matrix. */

const EPS = 1.2e-4; // the depth slice behind the tray back that the whole space is pressed into

/* opts, for a space seen through part of the box rather than through its back: card false leaves the
 * card out, faces lists the liner's box faces (px nx py ny pz nz = 0..5), keep(Pp) masks further. */
/* How each space answers the eye (D50). Robin, 6 Dec: "all the backgrounds move in parallax at the same rate
 * ... make it so that the parallax is different in each one." Every space used to turn to face the viewer in
 * the same six seconds, so a lean swung them all as one. By day: lag, the seconds a space takes to answer a
 * small move of the eye; turn, how far it turns to face the viewer (1 is all the way; less leaves it standing
 * off to one side, as something truly far away does); depth, a scale on how far its layers slide over each
 * other. Day 10 keeps turn 1: only water may show from above. A day not listed has the old 6, 1, 1. */
const LEAN = chosen('D50') ? {
  6: { lag: 11 }, 8: { lag: 3.2, turn: 0.86, depth: 1.7 }, 10: { lag: 2.4 }, 11: { lag: 8, turn: 0.7, depth: 1.3 },
  12: { lag: 4.4, turn: 0.82, depth: 2.2 }, 14: { lag: 5, turn: 0.92, depth: 1.4 }, 17: { lag: 14, turn: 0.75, depth: 0.6 },
  21: { lag: 4, turn: 0.9, depth: 1.5 }, 24: { lag: 7.5 },
} : {};
const STRAIGHT = new THREE.Vector3(0, 0, -1);

/* D57 (Robin, 2026-12-06, note 162956: "work on the lighting, because that looks very dim. That desert looks really
 * dim. That should be like a really bright light shining out. Same for all of them."): how much brighter each space
 * beyond is drawn than its own colours say. Over 1 it runs into the picture's shoulder and blooms, which is the point.
 * D58 ("The internal world should have light. It should illuminate slightly"): the colour and strength of the light
 * it throws on the bars and boards round its opening. The spaces past day 13 are dark on purpose and have no entry. */
const SHINE = {
  6: { gain: 1.3, spill: ['#BCD0E4', 0.34] },     // the sky
  8: chosen('D124') ? { gain: 1, spill: ['#A9BDB8', 0.26] } : { gain: 1.35, spill: ['#74DDB4', 0.32] },   // the fog bank (D124), or the aurora
  10: { gain: 1.3, spill: ['#A9BECB', 0.3] },   // the sea
  11: { gain: 1.9, spill: ['#FFE0AE', 0.7] },   // the desert
  12: { gain: 1.15 },                            // the wood: its shafts are its light out (D22)
};

/* The light out of an opening (D58): one flat sheet just in front of the calendar's face, a little larger than the
 * opening, adding the space's colour to whatever is behind it and fading within a third of the opening's size. Nothing
 * inside the opening itself. Light only: no depth written, no shadow, nothing in the passes the post effects read. */
function spillSheet(ctx, [hex, k]) {
  const { holeW, holeH } = ctx;
  // no further than the bar between two openings (layout GAP, 0.16): any wider and it lay over the room next door as a haze
  const reach = 0.15;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor;
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  m.fog = false;
  if (hasMRT) m.mrtNode = mrt({ diffuseColor: vec4(0), normal: vec4(0), velocity: vec4(0) });
  const P = positionLocal;
  const out = vec2(abs(P.x).sub(holeW / 2), abs(P.y).sub(holeH / 2));
  const d = length(max(out, 0));
  const outside = step(0.0005, max(out.x, out.y));
  const fall = exp(d.div(reach * 0.5).negate()).mul(smoothstep(reach, reach * 0.55, d));
  // as the space itself dims a little once its door has been open a while, so does what it throws out
  const on = smoothstep(0, 0.15, ctx.lamp).mul(ctx.lamp.mul(0.25).add(0.75));
  m.outputNode = vec4(color(hex).mul(fall).mul(outside).mul(on).mul(k), 1);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(holeW + 2 * reach, holeH + 2 * reach), m);
  mesh.name = 'spill';
  mesh.position.z = 0.02;   // the face is at 0; zf is the back of the panel
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.renderOrder = 2;
  mesh.raycast = () => {};
  ctx.w.add(mesh);
  return mesh;
}

function portalCard(ctx, shade, { card: withCard = true, faces = null, keep = null } = {}) {
  const { W, H, zb, holeW, holeH } = ctx;
  const { lag = 6, turn = 1, depth = 1 } = LEAN[ctx.day] ?? {};
  const quick = 0.6 * (lag / 6) ** 0.75;   // the catch-up after a large move keeps the space's own pace (0.6 s at lag 6)
  const toLocal = uniform(new THREE.Matrix4());
  // F: the line of sight through the opening, following the eye slowly (about six seconds), so a
  // quick lean shows parallax and the space then turns, unhurried, to face whoever is looking
  const F = uniform(new THREE.Vector3(0, 0, -1)), C0 = uniform(new THREE.Vector3(0, 0, 26));
  const cam = new THREE.Vector3(), aim = new THREE.Vector3();
  ctx.lean = { F: F.value, C0: C0.value, aim, lag, turn, depth };   // read by tools (root.userData.lean)
  let last = -1;
  toLocal.onRenderUpdate(({ camera }) => {
    toLocal.value.copy(ctx.w.matrixWorld).invert();
    if (!camera) return;
    cam.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(toLocal.value);
    aim.set(0, 0, zb).sub(cam).normalize();
    if (turn < 1) aim.lerp(STRAIGHT, 1 - turn).normalize();
    // a slow lag (6 s) for the camera's small drifts, so the space keeps some parallax; a large move,
    // such as the camera going to a door just opened, is caught up within a second or so
    const off = F.value.angleTo(aim), tau = Math.max(quick, lag / (1 + (off / 0.012) ** 2));
    const now = performance.now() / 1000, k = last < 0 ? 1 : 1 - Math.exp(-Math.min(0.1, now - last) / tau);
    last = now;
    F.value.lerp(aim, k).normalize();
    C0.value.lerp(cam, k);
  });
  const C = toLocal.mul(vec4(cameraPosition, 1)).xyz;
  const Pp = toLocal.mul(vec4(positionWorld, 1)).xyz;
  const D = Pp.sub(C);
  // where the ray crosses the panel's front face: inside the opening, or nothing
  const t0 = C.z.div(C.z.sub(Pp.z));
  const Q = C.add(D.mul(t0));
  const m = new THREE.MeshBasicNodeMaterial();
  m.fog = false;
  m.maskNode = C.z.greaterThan(0).and(abs(Q.x).lessThan(holeW / 2)).and(abs(Q.y).lessThan(holeH / 2));
  if (keep) m.maskNode = m.maskNode.and(keep(Pp));
  // depth: the layers' slide is C - C0 in every space, so the eye's lagged place is moved to scale it
  const { col, far } = shade({ C, D, R: D.normalize(), F, C0: depth === 1 ? C0 : C.sub(C.sub(C0).mul(depth)) });
  const shine = SHINE[ctx.day];
  m.colorNode = vec4(shine && chosen('D57') ? col.mul(shine.gain) : col, 1);
  if (shine?.spill && chosen('D58')) spillSheet(ctx, shine.spill);
  // pressed into the slice just behind the tray back: s is how far along the ray the back plane lies
  // The liner's walls keep their own depth, so they cover the neighbouring trays as the iron did.
  const back = Pp.z.lessThan(zb - 0.01);
  const s = select(back, float(zb - 0.004).sub(C.z).div(Pp.z.sub(C.z)), float(1));
  m.depthNode = viewZToPerspectiveDepth(positionView.z.mul(s), cameraNear, cameraFar).add(far.clamp(0, 1).mul(EPS));
  // a flat, camera-facing normal for SSGI and no colour to bounce: the space is not in the room
  if (hasMRT) m.mrtNode = mrt({ normal: packNormalToRGB(vec3(0, 0, 1)), diffuseColor: vec4(0, 0, 0, 1) });
  // just behind the tray's back and only a little larger: every ray that passes both the front
  // opening and the open back lands on it, and with depth written per fragment nothing is culled early,
  // so every pixel it covers runs the space
  let card = null;
  if (withCard) {
    card = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.15 + 0.02, H * 1.15 + 0.02), m);
    card.position.set(0, 0, zb - 0.05);
    card.castShadow = card.receiveShadow = false;
    card.frustumCulled = false;
    card.userData.portal = true;
    ctx.w.add(card);
  }
  // The space carries on over the tray's walls, floor and ceiling (the tray itself is hidden), so
  // from a steep angle the opening still reads as a way through rather than an empty box. Same
  // material, so the same ray: the walls show what lies beyond them.
  m.side = THREE.DoubleSide;
  const box = new THREE.BoxGeometry(W - 0.004, H - 0.004, ctx.D, 1, 1, 1);
  if (faces) { const ix = box.index.array; box.setIndex(faces.flatMap((f) => Array.from(ix.slice(f * 6, f * 6 + 6)))); }
  else box.setDrawRange(0, 24); // px, nx, py, ny: the four walls, no front or back
  const liner = new THREE.Mesh(box, m);
  liner.position.z = zb + ctx.D / 2 - 0.002;
  liner.frustumCulled = false;
  liner.userData.portal = true;
  ctx.w.add(liner);
  return card ?? liner;
}

/* Day 12's shafts out of the window (D22): the wood's white light, seen through the trunks, also comes out of
 * the opening as a few thin beams fanning from a point just behind it, reaching out over the calendar's face
 * and fading in the air. Light only: added to what is behind, no depth written, no shadow, nothing to hit. */
// D25: Robin, 6 Dec (note 181946), pointer on the wood door: "the god rays coming out, just get rid of that a bit".
// Four beams at a little over half the strength; the alt is the six at full strength as landed with D22.
const SHAFTS = chosen('D25') ? { count: 4, gain: 0.15 } : { count: 6, gain: 0.28 };
function woodShafts(ctx, { count = SHAFTS.count, gain = SHAFTS.gain, seed = 12 } = {}) {
  const { holeW, holeH, zf } = ctx;
  const s = Math.min(holeW, holeH);
  const apex = new THREE.Vector3(0.05 * holeW, 0.12 * holeH, zf - 1.3 * s);
  const rnd = ((a) => () => { a = (a * 16807) % 2147483647; return a / 2147483647; })(seed * 7919 + 1);
  const pos = [], uvs = [], seeds = [], idx = [];
  const o = new THREE.Vector3(), dir = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  for (let b = 0; b < count; b++) {
    // where it leaves the opening: spread over the hole, kept off its edges
    const ang = (b / count) * Math.PI * 2 + rnd() * 0.7;
    const rr = 0.18 + rnd() * 0.22;
    o.set(Math.cos(ang) * rr * holeW, Math.sin(ang) * rr * holeH, zf);
    dir.copy(o).sub(apex).normalize();
    const len = s * (0.55 + rnd() * 0.45), w0 = s * (0.05 + rnd() * 0.04), w1 = s * (0.16 + rnd() * 0.1);
    a1.crossVectors(dir, Y).normalize(); a2.crossVectors(dir, a1).normalize();
    for (const a of [a1, a2]) {
      const k = pos.length / 3;
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const w = v ? w1 : w0;
        pos.push(o.x + dir.x * len * v + a.x * w * (u - 0.5), o.y + dir.y * len * v + a.y * w * (u - 0.5), o.z + dir.z * len * v + a.z * w * (u - 0.5));
        uvs.push(u, v); seeds.push(b / count);
      }
      idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1));
  g.setIndex(idx);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor;
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  m.fog = false;
  // added to the colour only: nothing goes into the albedo, normal or motion the post passes read
  if (hasMRT) m.mrtNode = mrt({ diffuseColor: vec4(0), normal: vec4(0), velocity: vec4(0) });
  const sd = attribute('seed', 'float'), U = uv();
  const across = float(1).sub(U.x.mul(2).sub(1).pow(2)).max(0).pow(1.6);
  const along = smoothstep(0, 0.12, U.y).mul(float(1).sub(U.y).pow(1.7));
  const breathe = sin(time.mul(0.6).add(sd.mul(23))).mul(0.18).add(sin(time.mul(1.7).add(sd.mul(9))).mul(0.07)).add(0.82);
  const motes = noise(vec3(U.x.mul(3), U.y.mul(5).sub(time.mul(0.25)), sd.mul(40))).mul(0.35).add(0.85);
  m.outputNode = vec4(color('#E8EEF2').mul(across.mul(along).mul(breathe).mul(motes).mul(gain)), 1);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'wood-shafts';
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.renderOrder = 2;
  mesh.raycast = () => {};
  ctx.w.add(mesh);
  return mesh;
}

const BEYOND = {
  /** The same box again behind its own back, and again, without end: the tray's walls run on, each
   * box's rim a dark frame, each with its lamp at the top. The lamps go out one after another down
   * the line and come back. A long way down, two small amber lights, sometimes. */
  corridor(ctx, { eyesAt = 34, wide = 1.35, tall = 1.3 } = {}) {
    const { W, H, zb, D: L0 } = ctx;
    const hw = W / 2 * wide, hh = H / 2 * tall, L = L0 * 1.4, yb = hh * 0.78;
    return portalCard(ctx, ({ C: Cw, D: Dw, F }) => {
      // the run of boxes lies along F, the line of sight held from the first frame, so the eye looks
      // straight down it; in this frame z still falls away from the back of the tray
      const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F), O = vec3(0, 0, zb);
      const Co = Cw.sub(O);
      const C = vec3(dot(Co, Rt), dot(Co, Up), float(zb).sub(dot(Co, F)));
      const D = vec3(dot(Dw, Rt), dot(Dw, Up), dot(Dw, F).negate());
      const dx = select(abs(D.x).lessThan(1e-5), float(1e-5), D.x), dy = select(abs(D.y).lessThan(1e-5), float(1e-5), D.y);
      const tx = sign(dx).mul(hw).sub(C.x).div(dx), ty = sign(dy).mul(hh).sub(C.y).div(dy);
      const t = min(tx, ty), Hp = C.add(D.mul(t));
      const side = tx.lessThan(ty).select(1, 0);
      const along = float(zb).sub(Hp.z).max(0);
      const across = mix(Hp.x, Hp.y, side);
      const k = along.div(L), seg = floor(k), f = fract(k);
      // rust on iron, and at each join a raised rib whose front edge catches the light
      const st = vec2(across, along);
      const b = noise(vec3(st.mul(2.1), seg.mul(1.7))).add(noise(vec3(st.mul(6.5), seg)).mul(0.35));
      // cold grey iron, rust only in patches
      let col = mix(mix(color('#5C646B'), color('#3A3634'), crisp(0.05, b)), RUST, crisp(0.62, b).mul(0.45));
      col = mix(col, IRON_DARK, crisp(0.93, f));
      col = mix(col, color('#9AA6AE'), crisp(0.93, f).sub(crisp(0.955, f)).mul(0.8));
      const wet = side.oneMinus().mul(Hp.y.lessThan(0).select(1, 0));
      col = mix(col, col.mul(0.45), wet);
      // each box has a tube light at its ceiling. Every 17 s the lamps go out one by one from far
      // down the line towards the viewer, each with a stutter first, a box every third of a second;
      // the dark stays about four seconds and they come back all together.
      const lampOf = (sg) => {
        const ph = fract(time.div(17)).sub(0.42).add(sg.mul(0.02));
        const out = smoothstep(0.0, 0.006, ph).mul(smoothstep(0.0, 0.006, float(0.24).sub(ph.sub(sg.mul(0.02)))));
        const stutter = smoothstep(-0.03, -0.004, ph).mul(smoothstep(0.004, -0.004, ph)).mul(step(0.5, fract(time.mul(23).add(hash(sg.add(5))))));
        const dead = hash(sg.add(17)).greaterThan(0.86).select(0.03, 1);
        const flick = sin(time.mul(hash(sg.add(3)).mul(30).add(9))).mul(0.04).add(0.96);
        return float(1).sub(out).sub(stutter.mul(0.85)).max(0).mul(dead).mul(flick);
      };
      const bulbAt = (sg) => vec3(0, yb, float(zb).sub(sg.add(0.5).mul(L)));
      const fallTo = (p) => float(1).div(float(1).add(length(Hp.sub(p)).div(0.75).pow(2)));
      const light = fallTo(bulbAt(seg)).mul(lampOf(seg)).add(fallTo(bulbAt(seg.add(1))).mul(lampOf(seg.add(1))))
        .add(fallTo(bulbAt(seg.sub(1))).mul(lampOf(seg.sub(1))).mul(seg.greaterThan(0).select(1, 0))).mul(4.2).add(0.03);
      const base = ctx.lamp.mul(0.3).add(0.7);
      const Rn = D.normalize();
      const dist = t.mul(length(D));
      // a cold blue-grey haze that thickens down the line, so the far boxes sink into it
      const fogAt = (z) => exp(float(zb).sub(z).max(0).mul(-0.06));
      const TUBE = color('#CFE2EC');
      let lit = col.mul(TUBE.mul(base).mul(light)).mul(fogAt(Hp.z));
      lit = lit.add(color('#1B2A33').mul(float(1).sub(fogAt(Hp.z))).mul(base));
      // the bulbs themselves: the one nearest where the ray passes their line, and its neighbours
      const tl = C.x.mul(Rn.x).add(C.y.sub(yb).mul(Rn.y)).negate().div(Rn.x.mul(Rn.x).add(Rn.y.mul(Rn.y)).max(1e-8));
      const zl = C.z.add(Rn.z.mul(tl));
      const i0 = floor(float(zb).sub(zl).div(L));
      const glowOf = (sg) => {
        const p = bulbAt(sg), v = p.sub(C), tp = dot(v, Rn);
        const r = length(v.sub(Rn.mul(tp)));
        const g = smoothstep(0.035, 0.012, r).mul(3).add(exp(r.div(0.09).pow(2).negate()).mul(0.4));
        return g.mul(lampOf(sg)).mul(tp.lessThan(dist).select(1, 0)).mul(sg.greaterThanEqual(0).select(1, 0)).mul(fogAt(p.z));
      };
      const glow = glowOf(i0).add(glowOf(i0.sub(1))).add(glowOf(i0.add(1)));
      lit = lit.add(color('#E4F2FA').mul(glow).mul(base));
      // at the end of the light, two small points, a hand apart: something down there looking back
      const E = vec3(0, hh * -0.25, float(zb).sub(eyesAt * L));
      const eye = (o) => { const v = E.add(vec3(o, 0, 0)).sub(C); const te = dot(v, Rn); return smoothstep(0.035, 0.015, length(v.sub(Rn.mul(te)))).mul(te.lessThan(dist).select(1, 0)); };
      const open = smoothstep(0.0, 0.03, fract(time.div(29)).sub(0.5)).mul(smoothstep(0.0, 0.03, float(0.82).sub(fract(time.div(29)))));
      lit = lit.add(color('#E0A040').mul(eye(-0.09).add(eye(0.09)).mul(open).mul(1.6)));
      return { col: lit, far: along.div(60 * L) };
    });
  },

  /** Another world's night, seen from its ground. The horizon curves up at both ends, as if the land
   * were the inside of a bowl, and is pricked with lights to the edge. Over it stands an arch too big
   * to be anything, its ribs creeping along it, and grey pillars whose tops are lost in the haze. The
   * stars go out all at once, for a breath, every few seconds. Low on the right a lamp turns, and its
   * two beams sweep this sky in time with the lighthouse outside the calendar. All of it laid out in
   * the direction of the line of sight, so it sits at infinity. */
  universe(ctx) {
    const rel = uniform(0).onRenderUpdate(() => beamAz.value - place.faceAz);
    return portalCard(ctx, ({ R, F }) => {
      // window coordinates: from across the room the opening spans about -1..1 in x and y
      const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F);
      const zf = dot(R, F).max(0.05);
      const x = dot(R, Rt).div(zf).div(0.02), y = dot(R, Up).div(zf).div(0.02);
      const px = fwidth(x).add(fwidth(y)).max(0.004);
      const yh = x.mul(x).mul(0.3).sub(0.45);
      const g = y.sub(yh);
      const sky = g.greaterThan(0).select(1, 0);
      // a dark teal sky, a little lighter just above the land, with slow banks of haze
      const haze = noise(vec3(x.mul(0.7).add(time.mul(0.006)), y.mul(1.8), 3.1)).mul(0.5).add(0.5);
      let col = mix(color('#1C3A37'), color('#050B0C'), smoothstep(0.0, 1.4, g)).mul(haze.mul(0.6).add(0.7));
      // the stars, all blinking together: out for about a third of a second every 7.3 s
      const sc = vec2(x, y).mul(14), cell = floor(sc), sf = fract(sc).sub(0.5);
      const sh = hash2(cell, 3);
      const sj = vec2(hash2(cell, 4), hash2(cell, 5)).sub(0.5).mul(0.6);
      const sd = length(sf.sub(sj)).div(14);
      const blink = float(1).sub(smoothstep(0.0, 0.006, fract(time.div(7.3))).mul(smoothstep(0.05, 0.044, fract(time.div(7.3)))));
      const stars = smoothstep(px.mul(0.9), px.mul(0.2), sd).mul(sh.greaterThan(0.93).select(1, 0)).mul(sh.sub(0.93).mul(12).add(0.3));
      col = col.add(color('#D2E2DE').mul(stars).mul(blink).mul(smoothstep(0.05, 0.4, g)).mul(1.3));
      // the arch: part of a ring centred far below, its ribs creeping along it very slowly
      const ac = vec2(x.sub(0.25), y.add(4.2)), ar = length(ac), ath = atan(ac.y, ac.x);
      const band = smoothstep(0.12, 0.1, abs(ar.sub(4.85)));
      const ribs = smoothstep(0.35, 0.5, abs(fract(ath.mul(70).add(time.mul(0.012))).sub(0.5)));
      const edge = smoothstep(0.08, 0.1, ar.sub(4.85)).mul(smoothstep(0.125, 0.105, ar.sub(4.85)));
      const arch = band.mul(ribs.mul(0.4).add(0.6)).mul(smoothstep(-0.05, 0.5, g));
      const archCol = color('#6F837D').mul(0.55).add(color('#C3D3CC').mul(edge).mul(0.5));
      col = mix(col, archCol.mul(haze.mul(0.4).add(0.8)), arch.mul(sky));
      // a second, thinner arch beyond the first, fainter, tilted the other way
      const bc = vec2(x.add(1.4), y.add(6.5)), br = length(bc);
      const arch2 = smoothstep(0.03, 0.018, abs(br.sub(7.35))).mul(smoothstep(0.0, 0.8, g)).mul(sky);
      col = mix(col, color('#4C5E5A').mul(0.5), arch2.mul(0.7));
      // pillars, standing beyond the land and fading up into the haze
      const pillar = (cx, w, h) => smoothstep(w, w * 0.6, abs(x.sub(cx))).mul(smoothstep(h, 0.0, g)).mul(sky);
      const pil = pillar(-1.05, 0.07, 2.6).add(pillar(-0.42, 0.035, 1.8)).add(pillar(1.2, 0.1, 3.2)).clamp(0, 1);
      col = mix(col, color('#62736E').mul(0.42), pil.mul(0.9));
      // the lamp low on the right, and its two beams; it turns with the lighthouse outside
      const L = vec2(0.62, -0.325), v = vec2(x, y).sub(L);
      const beam = (sgn) => {
        const dir = vec2(sin(rel), cos(rel).mul(-0.3)).mul(sgn);
        const tp = dot(v, dir).div(dot(dir, dir).max(1e-4));
        const perp = length(v.sub(dir.mul(tp)));
        const wdt = float(0.012).add(tp.mul(length(dir)).mul(0.07));
        return exp(perp.div(wdt).pow(2).negate()).mul(exp(tp.mul(-0.45))).mul(tp.greaterThan(0).select(1, 0));
      };
      const beams = beam(1).add(beam(-1)).mul(sky.mul(0.8).add(0.2));
      col = col.add(color('#D8E6DA').mul(beams).mul(0.3));
      const lampDot = exp(length(v).div(0.018).pow(2).negate());
      col = col.add(color('#E9F2E4').mul(lampDot).mul(glareU.mul(1.6).add(0.35)));
      col = col.add(color('#9FB3A9').mul(exp(length(v).div(0.25).pow(2).negate())).mul(glareU).mul(0.25));
      // the land: near black, a pale line along its rim, and lights to the edge, closer together as
      // they near the horizon
      const q = g.negate().max(1e-3);
      const row = log2(q).mul(-5);
      const lc = vec2(x.mul(9).div(q.mul(1.6).add(0.25)), row);
      const lcell = floor(lc), lf = fract(lc).sub(0.5);
      const lh = hash2(lcell, 9);
      const ld = length(lf.mul(vec2(1, 1.6)));
      const cw = q.mul(1.6).add(0.25).div(9), rh = q.mul(0.139);
      const ldw = length(lf.mul(vec2(cw, rh)));
      const lightOn = lh.greaterThan(0.8).select(1, 0).mul(smoothstep(px.mul(1.1), px.mul(0.3), ldw)).mul(smoothstep(0.45, 0.25, ld));
      const lightCol = mix(color('#E8D6A8'), color('#9FC6C0'), hash2(lcell, 10));
      let land = mix(color('#132422'), color('#040707'), smoothstep(0.0, 0.7, q)).add(lightCol.mul(lightOn).mul(smoothstep(0.0, 0.04, q)).mul(1.1));
      land = land.add(color('#9DB2AA').mul(exp(q.div(0.01).pow(2).negate())).mul(0.6));
      col = mix(land, col, sky);
      col = col.add(color('#4E6460').mul(exp(abs(g).div(0.12).negate())).mul(0.25));
      return { col, far: float(1) };
    });
  },

  /** Day 8, the long one's cavern, seen from a little above its lake. Rock overhead and to the
   * sides, hung with points of stone that sit nearer than the rest and slide across as you lean; a
   * cold light very far off, low; the lake a black mirror of all of it. Now and then the whole cave is
   * lit, twice in quick succession, as by lightning. In the lake are humps: more of the eel, or another,
   * rising and sinking on held frames, and over the nearest, sometimes, two small amber eyes. Laid out
   * in window coordinates round the line of sight (as the universe is), so it sits far away, with each
   * layer shifted by its own depth as the eye moves. */
  cavern(ctx) {
    return portalCard(ctx, ({ C, R, F, C0 }) => {
      const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F);
      const zf = dot(R, F).max(0.05);
      const X = dot(R, Rt).div(zf).div(0.02), Y = dot(R, Up).div(zf).div(0.02);
      const px = fwidth(X).add(fwidth(Y)).max(0.004);
      // parallax: a layer at depth k moves k window units for each metre the eye moves off the line
      const dC = C.sub(C0), sh = vec2(dot(dC, Rt), dot(dC, Up));
      const at = (k) => vec2(X, Y).add(sh.mul(k));
      const st = floor(time.mul(6)).div(6);          // the lake's things move on held frames
      const ph = fract(time.div(13)), ph2 = fract(time.div(31).add(0.37));
      const flash = smoothstep(0.0, 0.003, ph).mul(smoothstep(0.016, 0.008, ph))
        .add(smoothstep(0.026, 0.029, ph).mul(smoothstep(0.05, 0.034, ph)).mul(0.7))
        .add(smoothstep(0.0, 0.002, ph2).mul(smoothstep(0.009, 0.004, ph2)).mul(0.45));
      const LT = vec2(0.18, -0.16), HZ = -0.2;        // the far light; the lake's far shore
      const FOG = color('#070C0E'), ROCK = color('#2A2925'), PALE = color('#8E9890'), COLD = color('#BCD0D6');
      // bioluminescence (Robin, 5 Dec: "I need to see more of that cave inside ... glowing ... very creepy"):
      // a slow tide of glow through the colonies on the rock, and glow-worm threads hanging from the roof
      const GLOW = color('#3FF2C4'), SICK = color('#9BFF5A'), breathe = sin(time.mul(0.45)).mul(0.5).add(0.5);
      // everything above the water, at window point q (the lake reflects this at the mirrored point)
      const above = (q) => {
        const d = length(q.sub(LT));
        let col = FOG.add(COLD.mul(exp(d.div(0.035).pow(2).negate()).mul(0.9).add(exp(d.div(0.5).negate()).mul(0.07))));
        // the roof and walls: a rough arch, strata across it, its edge lit from the far light
        const p = q.add(sh.mul(0.06 - 0.0));
        const n = noise(vec3(p.x.mul(2.6), p.y.mul(2.6), 1.7));
        const edge = p.y.sub(p.x.mul(p.x).mul(0.32).add(0.38).add(n.mul(0.1)));
        const rock = smoothstep(px.negate(), px, edge);
        const strata = fract(p.y.mul(9).add(noise(vec3(p.x.mul(4), p.y.mul(3), 4.2)).mul(1.4)));
        const rc = mix(ROCK, ROCK.mul(0.55), smoothstep(0.3, 0.7, strata)).add(PALE.mul(smoothstep(0.92, 0.97, strata)).mul(0.25));
        const rim = exp(edge.div(0.05).negate()).mul(exp(length(p.sub(LT)).div(0.9).negate()));
        const rl = rim.mul(0.9).add(flash.mul(2.4)).add(0.05);
        // colonies: patches of glowing spots on the rock that brighten and fade in slow waves
        const cn = noise(vec3(p.x.mul(3.2), p.y.mul(3.2), 9.1)).mul(0.5).add(0.5);
        const sp = noise(vec3(p.x.mul(38), p.y.mul(38), 2.3));
        const wave = sin(time.mul(0.9).sub(p.x.mul(4)).add(cn.mul(6))).mul(0.5).add(0.5);
        const spots = smoothstep(0.25, 0.5, sp).mul(smoothstep(0.35, 0.65, cn)).mul(wave.mul(0.7).add(0.3));
        const tint = mix(GLOW, SICK, smoothstep(0.4, 0.8, noise(vec3(p.x.mul(1.3), p.y.mul(1.3), 5.5)).mul(0.5).add(0.5)));
        const wash = smoothstep(0.25, 0.75, cn).mul(0.3).mul(breathe.mul(0.5).add(0.5));
        col = mix(col, rc.mul(rl.add(wash.mul(1.5))).add(tint.mul(wash.mul(0.5).add(spots.mul(1.8)))).add(COLD.mul(rim).mul(0.08)), rock);
        // hanging points of stone, nearer than the roof
        const v = at(0.22), cw = 0.21, cell = floor(v.x.div(cw)), fx = fract(v.x.div(cw)).sub(0.5);
        const len = hash2(vec2(cell, 3), 31).mul(0.55).add(0.15), wid = hash2(vec2(cell, 5), 32).mul(0.25).add(0.12);
        const top = v.x.mul(v.x).mul(0.32).add(0.42);
        const tip = top.sub(len);
        const inSt = smoothstep(px, px.negate(), abs(fx).sub(wid.mul(v.y.sub(tip)).div(len).max(0))).mul(v.y.greaterThan(tip).select(1, 0));
        const lit = flash.mul(2).add(exp(length(v.sub(LT)).div(0.6).negate()).mul(0.2)).add(0.03);
        col = mix(col, ROCK.mul(lit).add(GLOW.mul(0.05).mul(breathe)), inSt.mul(hash2(vec2(cell, 7), 33).greaterThan(0.35).select(1, 0)));
        // glow-worm threads, a curtain of them under the roof, each beaded with drops of light
        const g = at(0.12), gw = 0.028, gc = floor(g.x.div(gw)), gx = fract(g.x.div(gw)).sub(0.5).sub(hash2(vec2(gc, 1), 41).sub(0.5).mul(0.6));
        const gTop = g.x.mul(g.x).mul(0.32).add(0.42).add(noise(vec3(g.x.mul(2.6), 0.5, 1.7)).mul(0.1)), gLen = hash2(vec2(gc, 2), 42).pow(3).mul(0.6).add(0.06);
        const below = gTop.sub(g.y), onT = below.greaterThan(0).select(1, 0).mul(smoothstep(gLen, gLen.mul(0.7), below));
        const thread = smoothstep(px.mul(0.35), 0, abs(gx).mul(gw)).mul(onT).mul(0.12);
        const bead = smoothstep(0.2, 0.05, abs(fract(below.mul(30).add(hash2(vec2(gc, 3), 43))).sub(0.5))).mul(smoothstep(px.mul(0.9), 0, abs(gx).mul(gw)));
        const tipD = length(vec2(gx.mul(gw), below.sub(gLen.mul(0.86))));
        const tipG = exp(tipD.div(0.008).negate()).mul(sin(time.mul(1.3).add(gc.mul(2.1))).mul(0.35).add(0.65));
        col = col.add(GLOW.mul(thread.add(bead.mul(onT).mul(0.5)).add(tipG.mul(1.4))).mul(hash2(vec2(gc, 4), 44).greaterThan(0.6).select(1, 0)));
        return col;
      };
      // the humps on the water: nearest first, each a half-ellipse standing on its own waterline
      const humps = (q, mirror) => {
        let col = vec4(0, 0, 0, 0);
        for (let i = 0; i < 6; i++) {
          const dist = 1 + i * 0.9, k = 0.05 / dist;
          const v = q.add(sh.mul(k));
          const cx = Math.sin(i * 2.3 + 0.6) * 0.75 / Math.sqrt(dist);
          const base = float(HZ - 0.32 / dist).add(sin(st.mul(0.4).add(i * 1.7)).mul(0.012 / dist));
          const rx = 0.2 / dist, ry = 0.12 / dist;
          const e = vec2(v.x.sub(cx).div(rx), v.y.sub(base).div(ry));
          const r = length(e);
          const up = mirror ? v.y.lessThan(base).select(1, 0) : v.y.greaterThan(base).select(1, 0);
          const inH = smoothstep(1, float(1).sub(px.div(ry).mul(1.5)), r).mul(up);
          const crest = smoothstep(0.75, 0.95, r).mul(e.y.greaterThan(0.2).select(1, 0));
          const dots = smoothstep(0.35, 0.15, abs(fract(e.x.mul(2.5)).sub(0.5))).mul(smoothstep(0.55, 0.7, r)).mul(smoothstep(0.85, 0.72, r));
          const lit = flash.mul(1.8).add(exp(length(v.sub(LT)).div(0.7).negate()).mul(0.35)).add(0.03);
          const hc = color('#1B2630').mul(lit).add(COLD.mul(crest).mul(lit).mul(0.35)).add(color('#C08030').mul(dots).mul(0.18));
          col = select(inH.greaterThan(col.w), vec4(hc, inH), col);
        }
        return col;
      };
      const q = vec2(X, Y);
      const water = q.y.lessThan(HZ);
      // the lake: the mirrored point, broken by slow ripples that widen towards you
      const depthW = float(HZ).sub(q.y).max(0);
      const rip = noise(vec3(q.x.mul(3).div(depthW.add(0.05)), float(1).div(depthW.mul(14).add(0.02)), st.mul(0.2))).mul(depthW.mul(0.08));
      const qm = vec2(q.x.add(rip), float(2 * HZ).sub(q.y));
      let col = select(water, above(qm).mul(0.38).add(FOG.mul(0.5)), above(q));
      col = col.add(COLD.mul(exp(abs(q.y.sub(HZ)).div(0.004).negate())).mul(exp(abs(q.x.sub(LT.x)).div(0.25).negate())).mul(0.25));
      col = col.add(GLOW.mul(exp(abs(q.y.sub(HZ)).div(0.12).negate())).mul(breathe.mul(0.04).add(0.035)));
      // and on the lake, drifting specks of the same light, thicker towards you
      const lk = vec2(q.x.div(depthW.add(0.08)), float(1).div(depthW.add(0.02))).add(vec2(time.mul(0.05), 0));
      const speck = smoothstep(0.55, 0.75, noise(vec3(lk.x.mul(9), lk.y.mul(2.2), time.mul(0.15)))).mul(water.select(1, 0)).mul(smoothstep(0.0, 0.05, depthW));
      col = col.add(mix(GLOW, SICK, 0.3).mul(speck).mul(1.6));
      const hu = humps(q, false), hm = humps(vec2(q.x.add(rip), q.y), true);
      col = mix(col, hu.xyz, hu.w);
      col = mix(col, hm.xyz.mul(0.4), hm.w.mul(water.select(1, 0)));
      // two eyes over the nearest hump, open for a while every 23 s
      const E = vec2(Math.sin(0.6) * 0.75, HZ - 0.32 + 0.1);
      const v0 = q.add(sh.mul(0.05));
      const eye = (o) => smoothstep(0.022, 0.01, length(v0.sub(E.add(vec2(o, 0)))));
      const open = smoothstep(0.0, 0.02, fract(time.div(23)).sub(0.35)).mul(smoothstep(0.0, 0.02, float(0.8).sub(fract(time.div(23)))));
      col = col.add(color('#FF3A22').mul(eye(-0.035).add(eye(0.035))).mul(open).mul(1.5));
      return { col: col.mul(ctx.lamp.mul(0.3).add(0.7)), far: float(1) };
    });
  },

  /** Day 8 under D20 (Robin, 6 Dec, note 162956: "Change the background as well into an aurora borealis
   * ... have something in the distance ... loads of tentacles, kind of emerging from a ... foggy bank ...
   * have a sort of building emerging from the fog and this is kind of reaching at the fog and smashing it
   * to pieces"). A night sky with an aurora over a fog bank that flows slowly sideways. Out of the fog stands
   * a tall dark building, a few windows lit. On a 36 s cycle vast tentacles, far off, rise out of the fog,
   * hook round it and squeeze; its top shears off in blocks that fall back into the fog, the tentacles
   * sink, the fog surges over the stump and the building stands up out of it whole again. The aurora is
   * the light: it greens the fog's top, the tentacles' near edges and the building's flank. No eyes.
   * Window coordinates round the line of sight, as the cavern; each layer shifted by its own depth. */
  aurora(ctx) {
    return portalCard(ctx, ({ C, R, F, C0 }) => {
      const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F);
      const zf = dot(R, F).max(0.05);
      const X = dot(R, Rt).div(zf).div(0.02), Y = dot(R, Up).div(zf).div(0.02);
      const px = fwidth(X).add(fwidth(Y)).max(0.004);
      const dC = C.sub(C0), sh = vec2(dot(dC, Rt), dot(dC, Up));
      const at = (k) => vec2(X, Y).add(sh.mul(k));
      const HZ = -0.12, S = 0.55;                               // HZ: the fog bank's mean top; S: the far things drawn 1/S larger round it
      const big = (k) => at(k).sub(vec2(0, HZ)).mul(S).add(vec2(0, HZ)), pxS = px.mul(S);
      const NIGHT = color('#03060D'), HIGH = color('#0B1630'), GRN = color('#4DFFA6'), VIO = color('#9C5BFF');
      const FOGC = color('#6C7E86'), INK = color('#0A0D12'), WARM = color('#E8B060'), TEAL = color('#1E6A6A');
      // the aurora: three curtains, each a wavy hem with rays hanging up from it, drifting slowly
      const q = at(0.0);
      let col = mix(NIGHT, HIGH, smoothstep(-0.2, 0.9, q.y));
      const sc = floor(q.mul(90)), sf = fract(q.mul(90)).sub(0.5);
      col = col.add(vec3(0.8).mul(smoothstep(0.08, 0.0, length(sf))).mul(hash2(sc, 3).greaterThan(0.985).select(1, 0)).mul(sin(time.mul(1.7).add(hash2(sc, 5).mul(40))).mul(0.3).add(0.7)));
      // the sky over the fog holds the aurora's light, so what stands against it reads as a silhouette
      col = col.add(TEAL.mul(exp(q.y.sub(HZ).max(0).div(0.45).negate())).mul(0.6)).add(GRN.mul(exp(q.y.sub(HZ).max(0).div(0.07).negate())).mul(0.12));
      let glow = float(0);
      for (let i = 0; i < 3; i++) {
        const a = at(0.004 * (i + 1));
        const hem = float(0.02 + 0.2 * i).add(sin(a.x.mul(1.6 + 0.5 * i).add(time.mul(0.07 + 0.03 * i)).add(i * 2.1)).mul(0.09))
          .add(noise(vec3(a.x.mul(1.3), time.mul(0.05), i * 3.7)).mul(0.08));
        const above = a.y.sub(hem);
        const rays = noise(vec3(a.x.mul(26 + 9 * i).add(time.mul(0.12)), above.mul(1.5), i * 5.1 + 0.4)).mul(0.5).add(0.5);
        const body = smoothstep(-0.015, 0.012, above).mul(exp(above.max(0).div(0.42 + 0.12 * i).negate()));
        const k = body.mul(rays.mul(rays).mul(1.6).add(0.15)).mul(0.62 - 0.14 * i).mul(sin(time.mul(0.21).add(i * 1.9)).mul(0.25).add(0.75));
        col = col.add(mix(GRN, VIO, smoothstep(0.05, 0.6, above)).mul(k));
        glow = glow.add(k);
      }
      // the light the aurora puts on everything below it: green, slowly breathing
      const lit = glow.mul(0.2).add(sin(time.mul(0.21)).mul(0.06).add(0.34));
      // the cycle: rise 0-0.22, hook 0.22-0.4, squeeze 0.4-0.5, break 0.5, fall 0.5-0.72, sink 0.66-0.86, fog over 0.84-1
      const ph = fract(time.div(36).add(0.2));
      const rise = smoothstep(0.02, 0.22, ph).mul(smoothstep(0.86, 0.66, ph));
      const hook = smoothstep(0.22, 0.4, ph).mul(smoothstep(0.7, 0.55, ph));
      const squeeze = smoothstep(0.4, 0.5, ph).mul(smoothstep(0.62, 0.5, ph));
      const broken = step(0.5, ph);
      const fall = ph.sub(0.5).max(0);
      // the building: a tall block with a stepped crown, lit windows, the aurora on its right flank
      const b = big(0.03), BX = 0.12, BW = 0.1, TOP = 0.36, CUT = 0.07;
      const shake = squeeze.mul(sin(time.mul(53)).mul(0.004));
      const bx = b.x.sub(BX).sub(shake);
      const crown = float(TOP).add(step(abs(bx), BW * 0.45).mul(0.05)).add(step(abs(bx), BW * 0.15).mul(0.07));
      const roof = mix(crown, float(CUT).add(bx.mul(0.6)), broken);
      const inB = smoothstep(pxS, pxS.negate(), abs(bx).sub(BW)).mul(smoothstep(pxS.negate(), pxS, roof.sub(b.y)));
      const win = step(0.55, hash2(floor(vec2(bx.div(0.018), b.y.div(0.026))), 7)).mul(step(abs(fract(bx.div(0.018)).sub(0.5)), 0.22)).mul(step(abs(fract(b.y.div(0.026)).sub(0.5)), 0.2));
      const flank = smoothstep(BW * 0.55, BW, bx).mul(lit).mul(1.6).add(smoothstep(-BW * 0.2, BW, bx).mul(lit).mul(0.3));
      const bcol = INK.add(TEAL.mul(lit).mul(0.12)).add(GRN.mul(flank).mul(0.5)).add(WARM.mul(win).mul(0.5).mul(squeeze.mul(sin(time.mul(31)).mul(0.5)).add(1)));
      col = mix(col, bcol, inB);
      // the pieces: eight blocks of the crown, thrown out a little and falling into the fog, turning
      for (let i = 0; i < 8; i++) {
        const sx = (i % 4 - 1.5) * BW * 0.5, sy = CUT + 0.04 + Math.floor(i / 4) * 0.08 + 0.02 * Math.sin(i * 7.1);
        const vx = Math.sin(i * 3.3) * 0.05, g = 1.5 + 0.4 * Math.cos(i * 1.7);
        const pc = vec2(BX + sx, sy).add(vec2(fall.mul(vx), fall.mul(fall).mul(-g)));
        const ang = fall.mul(4 * Math.sin(i * 2.9 + 1));
        const d = b.sub(pc), ca = cos(ang), sa = sin(ang);
        const r = vec2(d.x.mul(ca).add(d.y.mul(sa)), d.y.mul(ca).sub(d.x.mul(sa)));
        const s = 0.012 + 0.008 * ((i * 5) % 3);
        const inP = smoothstep(pxS, pxS.negate(), max(abs(r.x), abs(r.y)).sub(s)).mul(broken).mul(smoothstep(0.75, 0.6, ph));
        col = mix(col, INK.add(GRN.mul(lit).mul(0.12)), inP);
      }
      // the tentacles: five, vast and far, each a tapering chain rising from the fog and curling in to the
      // building, the hook tightening as it squeezes; a darker underside, the aurora on the top edge
      const t = big(0.02);
      let tm = float(0), tl = float(0);
      const roots = [-0.95, -0.5, 0.65, 1.05, -0.25], heights = [0.66, 0.5, 0.62, 0.46, 0.34], sides = [1, 1, -1, -1, 1];
      for (let i = 0; i < 5; i++) {
        const sway = sin(time.mul(0.35 + 0.07 * i).add(i * 1.3)).mul(0.03);
        const r0 = vec2(roots[i], HZ - 0.08);
        const top = vec2(mix(float(roots[i] * 0.7), float(BX - sides[i] * 0.02), hook.mul(0.8)).add(sway), float(HZ - 0.1).add(rise.mul(heights[i] + 0.12)));
        let prev = r0, dmin = float(9), wAt = float(0);
        const N = 7;
        for (let j = 1; j <= N; j++) {
          const u = j / N;
          // a bow out, then the hook curling over at the tip (in towards the building, closing with the squeeze)
          const bow = vec2(sides[i] * -0.18 * Math.sin(Math.PI * u), 0).mul(rise);
          const curl = hook.mul(squeeze.mul(0.6).add(1)).mul(u > 0.6 ? (u - 0.6) * 2.5 : 0);
          const p = mix(r0, top, u).add(bow).add(vec2(curl.mul(sides[i] * 0.07), curl.mul(-0.1)));
          const pa = t.sub(prev), ba = p.sub(prev);
          const h = clamp(dot(pa, ba).div(dot(ba, ba).max(1e-6)), 0, 1);
          const dd = length(pa.sub(ba.mul(h)));
          const w = float(1).sub(float(u).sub(float(1).sub(h).div(N)).mul(0.85)).mul(0.075 - 0.008 * i);
          const sd = dd.sub(w);
          wAt = select(sd.lessThan(dmin), pa.sub(ba.mul(h)).y.div(w), wAt);
          dmin = min(dmin, sd);
          prev = p;
        }
        const inT = smoothstep(pxS, pxS.negate(), dmin).mul(rise.greaterThan(0.01).select(1, 0));
        tm = max(tm, inT);
        tl = max(tl, inT.mul(smoothstep(0.1, 0.9, wAt)));
      }
      col = mix(col, INK.mul(1.6).add(TEAL.mul(lit).mul(0.15)).add(GRN.mul(tl).mul(lit).mul(1.4)), tm);
      // the fog bank: flowing sideways in two layers, its top lit green from above, thickening at the surge
      const surge = smoothstep(0.84, 0.92, ph).mul(smoothstep(1.0, 0.95, ph)).mul(0.14);
      for (let i = 0; i < 2; i++) {
        const f = at(0.04 + 0.05 * i);
        const ft = float(HZ + 0.05 * i - 0.04).add(noise(vec3(f.x.mul(2.2).sub(time.mul(0.03 + 0.02 * i)), 0.3, i * 4.0)).mul(0.07)).add(surge);
        const dens = smoothstep(0.03, -0.08, f.y.sub(ft));
        const fl = noise(vec3(f.x.mul(5).sub(time.mul(0.06 + 0.03 * i)), f.y.mul(9), time.mul(0.03).add(i))).mul(0.5).add(0.5);
        const fc = FOGC.mul(fl.mul(0.6).add(0.45)).mul(smoothstep(-0.35, 0.0, f.y.sub(ft)).mul(0.6).add(0.4)).add(GRN.mul(lit).mul(smoothstep(-0.1, 0.02, f.y.sub(ft))).mul(0.5));
        col = mix(col, fc, dens.mul(0.85 - 0.2 * i));
      }
      return { col: col.mul(ctx.lamp.mul(0.2).add(0.8)), far: float(1) };
    });
  },

  /** Day 8 under D124 (Robin, 7 Dec, notes 115051: "it should be coming out like a sort of foggy bank ... make a
   * kind of sort of liminal fog layer", and 133727: "have it like the whole box is just full of fog, and you can't see
   * like the plane that is clipping through"). Nothing but fog: a bank with no far side, darker low down and paler
   * high up where some light comes down into it, and four layers of it drifting across each other, the far ones
   * slow and broad, the near ones quicker and finer, each slid by its own depth as the eye moves so it reads as
   * depth and not a picture. No sky, no horizon, nothing in it but what comes out of it. The maw fogs its own
   * surfaces by how deep in the room they are, to the colour this card has on the same ray (world/fogbank.js), so
   * where the head runs back past the room's back into the card there is no edge. */
  fogbank(ctx) {
    const lamp = ctx.lamp;
    return portalCard(ctx, ({ R, C, C0, F }) => {
      // the frame shared with the maw's fog (world/fogbank.js), so both draw the same colour on the same ray
      fogFrame.lamp.onRenderUpdate(() => {
        fogFrame.toLocal.value.copy(ctx.w.matrixWorld).invert();
        fogFrame.F.value.copy(ctx.lean.F); fogFrame.C0.value.copy(ctx.lean.C0);
        fogFrame.lamp.value = lamp.value ?? 1;
      });
      return { col: bankColour({ R, C, C0, F }), far: float(1) };
    });
  },

  /** Day 10, the tide's sea: open water at night from just above it, the horizon low, cloud over all
   * of it. Swells roll in towards the window on held frames; far out, lightning goes off inside the
   * cloud and now and then a bolt comes down to the water, and the sea answers it with a long glint.
   * Between flashes it is almost black. A row of fins crosses far out, slower than the swell.
   * With `choppy` (Decision D30, Robin, 2026-12-06: "at the bottom all you should see is choppy ocean")
   * the eye drops into the troughs and the horizon goes above the opening, so the window holds nothing
   * but water: short steep seas on faster held frames, broken white on the crests, the flash on the wet. */
  sea(ctx, { choppy = false } = {}) {
    return portalCard(ctx, ({ C, R, F, C0 }) => {
      const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F);
      const zf = dot(R, F).max(0.05);
      const X = dot(R, Rt).div(zf).div(0.03), Y = dot(R, Up).div(zf).div(0.03);
      const dC = C.sub(C0), sh = vec2(dot(dC, Rt), dot(dC, Up));
      const st = choppy ? floor(time.mul(8)).div(8) : floor(time.mul(6)).div(6);
      const ph = fract(time.div(9)), ph2 = fract(time.div(23).add(0.4));
      const flash = smoothstep(0.0, 0.003, ph).mul(smoothstep(0.02, 0.008, ph))
        .add(smoothstep(0.032, 0.035, ph).mul(smoothstep(0.06, 0.04, ph)).mul(0.7));
      const bolt = smoothstep(0.0, 0.002, ph2).mul(smoothstep(0.03, 0.012, ph2));
      const HZ = choppy ? 0.46 : -0.12, EYE = choppy ? 0.035 : 0.06;                      // the horizon in window units; eye height over the swell
      // grey and lit all the time, not only in the flash (Robin, 5 Dec: "a full stormy grey ocean ... properly lit so it can be seen")
      const SKY = color('#2A2E31'), CLOUD = color('#6A7176'), COLD = color('#D8DEE0'), SEA = color('#15191B');
      const q = vec2(X, Y).add(sh.mul(0.02));
      // the sky: two layers of cloud, lit from inside by the flash, brightest over where it struck
      const LX = float(0.55);
      const c1 = noise(vec3(q.x.mul(1.6).add(st.mul(0.01)), q.y.mul(3.2), 3.0)).mul(0.5).add(0.5);
      const c2 = noise(vec3(q.x.mul(4.0).sub(st.mul(0.02)), q.y.mul(7.0), 7.0)).mul(0.5).add(0.5);
      const cl = smoothstep(0.35, 0.75, c1.mul(0.7).add(c2.mul(0.3)));
      const near = exp(abs(q.x.sub(LX)).div(0.6).negate());
      const skyLit = flash.mul(near.mul(1.6).add(0.25)).add(bolt.mul(near).mul(2.2));
      let sky = mix(SKY, CLOUD.mul(skyLit.mul(1.6).add(0.62)), cl).add(COLD.mul(skyLit).mul(0.05));
      // the bolt: a jagged line from the cloud base to the water, its kinks held for its whole life
      const by = clamp(q.y.sub(HZ).div(0.9), 0, 1);
      const kink = noise(vec3(by.mul(9), floor(time.div(23)), 2.0)).mul(0.06).add(noise(vec3(by.mul(31), floor(time.div(23)), 5.0)).mul(0.015));
      const onBolt = smoothstep(0.012, 0.0, abs(q.x.sub(LX).sub(kink))).mul(step(HZ, q.y)).mul(step(q.y, HZ + 0.55));
      sky = sky.add(COLD.mul(onBolt.mul(bolt).mul(6)));
      // the sea: a plane below the eye; its swells come in towards the window on held frames
      const dy = float(HZ).sub(q.y).max(1e-3);
      const depth = float(EYE).div(dy);                  // how far out, in eye heights
      const wx = q.x.mul(depth), wz = depth;
      let sw = noise(vec3(wx.mul(0.35), wz.mul(0.5).add(st.mul(0.6)), 1.0)).mul(0.6)
        .add(noise(vec3(wx.mul(1.1), wz.mul(1.4).add(st.mul(1.1)), 4.0)).mul(0.3));
      // choppy: a short steep sea over the swell, running faster, its crests folded sharp (1 - |n|)
      if (choppy) sw = sw.mul(0.7).add(float(1).sub(abs(noise(vec3(wx.mul(2.6).add(st.mul(0.4)), wz.mul(3.2).add(st.mul(2.2)), 6.0)))).mul(0.45))
        .add(noise(vec3(wx.mul(6.5), wz.mul(7.5).add(st.mul(3.1)), 8.0)).mul(0.1)).sub(0.12);
      const slope = fwidth(sw).div(fwidth(q.y).max(1e-5)).mul(0.002);
      const crest = smoothstep(0.35, 0.6, sw);
      // the flash and the bolt lie on the water as a long glint under where they are
      const glint = exp(abs(q.x.sub(LX)).div(depth.mul(0.004).add(0.08)).negate()).mul(crest.mul(0.6).add(0.2));
      const seaLit = flash.mul(0.35).add(bolt.mul(1.2)).mul(glint).add(flash.mul(0.04).mul(crest));
      let sea = SEA.add(CLOUD.mul(crest.mul(0.55).add(slope.clamp(0, 0.12)).add(0.08)).mul(exp(depth.div(25).negate()))).add(COLD.mul(seaLit));
      if (choppy) {
        // broken white where the short seas crest, torn into streaks along the wind, and darker troughs
        const tear = noise(vec3(wx.mul(9), wz.mul(3).add(st.mul(2.5)), 11.0)).mul(0.5).add(0.5);
        const white = smoothstep(0.62, 0.8, sw).mul(smoothstep(0.35, 0.7, tear)).mul(exp(depth.div(30).negate()));
        sea = mix(sea.mul(smoothstep(0.1, 0.45, sw).mul(0.6).add(0.55)), COLD.mul(0.55), white.mul(0.8));
      }
      sea = mix(sea, sky.mul(0.35).add(SEA), exp(depth.div(40).negate()).oneMinus().mul(0.7));
      const isSea = q.y.lessThan(HZ);
      let col = select(isSea, sea, sky);
      // the fins: a row of four crossing far out, slower than the swell, on their own held frames
      const fx = q.x.sub(fract(floor(time.mul(4)).div(4).div(70)).mul(5).sub(2.5));
      const fcell = fx.div(0.11).floor(), fu = fract(fx.div(0.11));
      const fh = smoothstep(0.0, 0.35, fu).mul(smoothstep(0.75, 0.5, fu)).mul(0.035).mul(step(fcell, 3)).mul(step(0, fcell));
      const onFin = step(HZ + 0.005, q.y).mul(step(q.y, fh.add(HZ + 0.005)));
      col = mix(col, SEA.add(COLD.mul(flash.mul(0.12))), onFin);
      col = col.add(COLD.mul(exp(abs(q.y.sub(HZ)).div(0.006).negate())).mul(flash.mul(0.3).add(0.06)));
      return { col: col.mul(ctx.lamp.mul(0.3).add(0.7)), far: float(1) };
    });
  },

  /** Day 11, the shell's desert: a vast dry desert under a low, hazy sun. Cracked hardpan close by,
   * ridged dunes behind it with their slip faces in shadow, two bands of far dunes on the horizon and
   * the heat shimmering over them. A furrow, the shell's own track, winds in from the far distance to
   * the window. Dust runs low over the ground on held frames. */
  desert(ctx) {
    return portalCard(ctx, ({ C, R, F, C0 }) => {
      const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F);
      const zf = dot(R, F).max(0.05);
      const X = dot(R, Rt).div(zf).div(0.03), Y = dot(R, Up).div(zf).div(0.03);
      const dC = C.sub(C0), sh = vec2(dot(dC, Rt), dot(dC, Up));
      const st = floor(time.mul(8)).div(8);
      const HZ = -0.02, EYE = 0.05;
      // a narrower view than the sea's: the window spans about one unit up and down from close by
      const q0 = vec2(X, Y).add(sh.mul(0.02)).mul(0.25);
      // the heat: a shimmer just over the horizon
      const nearH = exp(abs(q0.y.sub(HZ)).div(0.045).negate());
      const q = vec2(q0.x, q0.y.add(noise(vec3(q0.x.mul(60), st.mul(4), 9.0)).mul(0.0035).mul(nearH)));
      const HAZE = color('#D6BE97'), HIGH = color('#6E7C8C'), SUN = color('#FFF0CF');
      const FAR1 = color('#B99B78'), FAR2 = color('#A57C55');
      const LIT = color('#C88B52'), SHADE = color('#6E4329'), PAN = color('#B49778'), CRACK = color('#4E3424');
      // the sky: haze low, a dusty blue high, the sun low on the left inside a wide glare
      const up = clamp(q.y.sub(HZ).div(0.75), 0, 1);
      const sd = length(q.sub(vec2(-0.34, HZ + 0.17)));
      let sky = mix(HAZE, HIGH, up.mul(up.mul(-0.6).add(1.6)).clamp(0, 1));
      sky = sky.add(SUN.mul(exp(sd.div(0.05).negate()).mul(0.5).add(exp(sd.div(0.3).negate()).mul(0.22))));
      sky = mix(sky, SUN.mul(1.15), smoothstep(0.034, 0.03, sd));
      // far dunes: two bands of soft crests on the horizon, the further one paler
      const r1 = noise(vec3(q.x.mul(2.4), 1.0, 3.0)).mul(0.5).add(0.5).mul(0.045).add(noise(vec3(q.x.mul(9), 1.0, 5.0)).mul(0.006));
      const r2 = noise(vec3(q.x.mul(5.2).add(3), 2.0, 4.0)).mul(0.5).add(0.5).mul(0.022);
      const lean = smoothstep(-0.02, 0.02, noise(vec3(q.x.mul(2.4).add(0.08), 1.0, 3.0)).sub(noise(vec3(q.x.mul(2.4), 1.0, 3.0))).mul(10));
      let col = sky;
      col = mix(col, mix(FAR1, HAZE, 0.35).mul(lean.mul(0.18).add(0.9)), crisp(0, float(HZ).add(r1).sub(q.y)));
      col = mix(col, FAR2.mul(lean.mul(0.2).add(0.85)), crisp(0, float(HZ).add(r2).sub(q.y)));
      // the ground: a plane below the eye, depth in eye heights
      const dy = float(HZ).sub(q.y).max(1e-3);
      const depth = float(EYE).div(dy);
      const wx = q.x.mul(depth), wz = depth;
      // the plain: pale sand, darker and redder where it lies further off
      let ground = mix(PAN, mix(LIT, SHADE, 0.25), smoothstep(0.3, 2.5, depth).mul(0.6));
      // the hardpan close by: dried mud split into plates
      const cell = mx_worley_noise_vec2(vec2(wx, wz).mul(110));
      const edge = cell.y.sub(cell.x);
      const cdet = smoothstep(0.6, 0.15, fwidth(wx.mul(110)));
      ground = mix(ground, CRACK, smoothstep(0.07, 0.015, edge).mul(cdet).mul(smoothstep(0.9, 0.3, depth)));
      ground = ground.mul(noise(vec3(wx.mul(9), wz.mul(9), 2.0)).mul(0.08).add(1)).mul(noise(vec3(wx.mul(40), wz.mul(40), 4.0)).mul(0.06).add(1));
      // the furrow: the shell's track, winding in from far off to the window
      const path = sin(wz.mul(2.3)).mul(0.07).add(sin(wz.mul(5.1).add(1.3)).mul(0.03)).add(wz.mul(0.04)).sub(0.02);
      const off = abs(wx.sub(path)), fw = float(0.016);
      const fdet = smoothstep(0.9, 0.3, fwidth(wx).div(fw));
      const groove = smoothstep(fw, fw.mul(0.3), off).mul(fdet);
      const rim = smoothstep(fw.mul(1.8), fw.mul(1.05), off).mul(smoothstep(fw.mul(0.8), fw.mul(1.05), off)).mul(fdet);
      ground = mix(ground, SHADE.mul(0.75), groove.mul(0.8)).add(LIT.mul(rim.mul(0.18)));
      // dust running low across the ground
      const dust = smoothstep(0.1, 0.7, noise(vec3(wx.mul(1.5).sub(st.mul(0.5)), wz.mul(0.6), 7.0)).mul(0.5).add(0.5));
      ground = mix(ground, HAZE, dust.mul(0.22).mul(exp(depth.div(6).negate())));
      // haze with distance, into the horizon
      ground = mix(ground, mix(HAZE, FAR1, 0.3), exp(depth.div(9).negate()).oneMinus().mul(0.85));
      col = select(q.y.lessThan(HZ), ground, col);
      // dunes standing on the plain, in rows from far to near: each a crest line above where it meets
      // the ground (an eye height over its depth below the horizon), the face towards the low sun lit,
      // the slip face beyond the crest in shadow, and the further rows paler in the haze
      for (const [Dk, hk, fk, sk] of [[6, 0.08, 3, 21], [3.6, 0.11, 2.2, 22], [2.2, 0.14, 1.6, 23], [1.4, 0.17, 1.1, 24]]) {
        const base = float(HZ - EYE / Dk), xs = q.x.mul(Dk).mul(fk);
        // a dune's cross-section: a long windward rise facing the sun, then the short steep slip face
        const g = xs.add(noise(vec3(xs.mul(0.45), sk, 1.0)).mul(0.9)), f = fract(g), cellN = floor(g);
        const amp = hash(cellN.add(8192 + sk * 131)).mul(0.55).add(0.45);
        const prof = select(f.lessThan(0.74), smoothstep(0, 0.74, f).pow(1.3), float(1).sub(smoothstep(0.74, 1, f).pow(0.75)));
        const ridge = prof.mul(amp).mul(hk / Dk).add(noise(vec3(xs.mul(5), sk, 2.0)).mul(0.04 * hk / Dk));
        const top = base.add(ridge), inD = crisp(0, top.sub(q.y)).mul(crisp(0, q.y.sub(base).add(0.002)));
        const lit = smoothstep(0.77, 0.73, f);
        const down = clamp(top.sub(q.y).div(ridge.max(1e-4)), 0, 1);
        const rip = sin(q.y.mul(Dk * 900).add(xs.mul(7))).mul(0.5).add(0.5).mul(smoothstep(0.7, 0.2, fwidth(q.y.mul(Dk * 900))));
        let dc = mix(SHADE.mul(down.mul(0.15).add(0.95)), LIT.mul(f.mul(0.25).add(0.85)).mul(down.mul(-0.12).add(1.04)), lit).mul(rip.mul(0.07).add(0.96));
        dc = mix(dc, mix(HAZE, FAR1, 0.3), float(1 - Math.exp(-Dk / 6)).mul(0.7));
        col = mix(col, dc, inD);
      }
      return { col: col.mul(ctx.lamp.mul(0.25).add(0.75)), far: float(1) };
    });
  },

  /** Day 12, the wood (D22). Robin, 6 Dec: "make that a forest or a dark wood, a dark sort of damp wood. So
   * you see lots of tree trunks in the distance and just a bright white light and it's shining and you see
   * kind of god shafts shining through and shining out of that." Rows of trunks stand on wet black ground,
   * nearer rows darker and mossier, further rows lost in fog. One white light burns far back among them,
   * and its shafts come through the gaps between the trunks. A few small shafts also leave the window and
   * reach out over the calendar's face (woodShafts below); no other door has them. Each row slides at its
   * own rate as the eye moves. Traced, so it moves as you lean. */
  wood(ctx) {
    const out = portalCard(ctx, ({ C, R, F, C0 }) => {
      const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F);
      const zf = dot(R, F).max(0.05);
      const X = dot(R, Rt).div(zf).div(0.03), Y = dot(R, Up).div(zf).div(0.03);
      const dC = C.sub(C0), sh = vec2(dot(dC, Rt), dot(dC, Up));
      // A wood has no horizon to stand off by: the view is centred on the window as the lagged eye sees
      // it, keeping a fifth of the space's stand-off (D50), so the light is always in sight
      const R0 = normalize(vec3(0, 0, ctx.zb).sub(C0)), z0 = dot(R0, F).max(0.05);
      const qc = vec2(dot(R0, Rt).div(z0), dot(R0, Up).div(z0)).div(0.03).mul(0.25);
      const HZ = -0.1, EYE = 0.15;
      const q = vec2(X, Y).mul(0.25).sub(qc.mul(0.8)).add(sh.mul(0.0025));
      const L = vec2(0.03, 0.045);
      const DARK = color('#070908'), BARK = color('#111310'), MOSS = color('#26331E'), FOG = color('#3E4842');
      const FOGLIT = color('#A7B2AA'), WHITE = color('#F4F6FF'), MUD = color('#0E110E');
      const t = time;
      // the fog behind everything: dark, brightening towards the light
      const dl = length(q.sub(L).mul(vec2(1, 1.25)));
      const glow = exp(dl.div(0.2).negate()).mul(1.1).add(exp(dl.div(0.04).negate()).mul(2));
      const pulse = sin(t.mul(0.7)).mul(0.04).add(sin(t.mul(1.9).add(1)).mul(0.025)).add(1);
      let bg = mix(DARK, FOG, smoothstep(0.45, 0.0, dl).mul(0.8)).add(FOGLIT.mul(glow.mul(pulse)));
      bg = mix(bg, WHITE.mul(1.6), smoothstep(0.018, 0.011, dl));
      // the trunks, row by row: [depth, columns per unit, salt, how many cells hold a trunk]
      const ROWS = [[13, 1.8, 31, 0.8], [8, 2, 32, 0.75], [5, 2.1, 33, 0.7], [3.2, 2.2, 34, 0.62], [2, 2.3, 35, 0.55], [1.25, 2.3, 36, 0.5]];
      const row = (p, [Dk, fk, sk, keep]) => {
        const base = float(HZ - EYE / Dk);
        const xs = p.x.add(sh.x.mul(0.012 / Dk)).mul(Dk * fk), cellN = floor(xs), f = fract(xs);
        const has = hash(cellN.add(8192 + sk * 131)).lessThan(keep);
        const h1 = hash(cellN.add(8192 + sk * 131 + 17)), h2 = hash(cellN.add(8192 + sk * 131 + 41));
        const up = p.y.sub(base).max(0).mul(Dk * fk);
        // a slight lean and a wavering line, a little wider at the foot where the roots flare
        const cx = h1.mul(0.5).add(0.25).add(h2.sub(0.5).mul(0.12).mul(up)).add(noise(vec3(up.mul(0.8), cellN, sk)).mul(0.03));
        const hw = h2.mul(0.1).add(0.08).add(exp(up.mul(-9)).mul(0.07));
        const dx = f.sub(cx);
        const inT = crisp(0, hw.sub(abs(dx))).mul(crisp(0, p.y.sub(base))).mul(has.select(1, 0));
        return { inT, dx, hw, up, cellN, base };
      };
      // the shafts: from each point, how much of the way to the light is clear of the further trunks
      let clear = float(0);
      const N = 10;
      for (let i = 1; i <= N; i++) {
        const p = mix(q, L, i / (N + 1));
        let occ = float(0);
        for (const r of ROWS.slice(0, 4)) {
          const { dx, hw, base, cellN } = row(p, r);
          occ = max(occ, smoothstep(0.004, -0.004, abs(dx).sub(hw)).mul(step(base, p.y)).mul(hash(cellN.add(8192 + r[2] * 131)).lessThan(r[3]).select(1, 0)));
        }
        clear = clear.add(occ.oneMinus());
      }
      const drift = noise(vec3(q.x.mul(6).sub(t.mul(0.05)), q.y.mul(6), t.mul(0.07))).mul(0.25).add(0.85);
      const rays = smoothstep(0.3, 0.9, clear.div(N)).mul(exp(dl.div(0.32).negate())).mul(drift);
      // the ground: black wet earth, a long smear of the light on the puddles towards it
      const dy = float(HZ).sub(q.y).max(1e-3), depth = float(EYE).div(dy), wx = q.x.mul(depth);
      const wet = smoothstep(0.1, 0.6, noise(vec3(wx.mul(4), depth.mul(1.5), 6.0)));
      const smear = exp(abs(q.x.sub(L.x)).div(depth.mul(0.008).add(0.012)).negate()).mul(wet).mul(exp(depth.div(10).negate()).oneMinus().mul(0.6).add(0.2));
      let ground = mix(MUD, MOSS.mul(0.6), smoothstep(-0.3, 0.6, noise(vec3(wx.mul(2), depth.mul(0.8), 8.0))).mul(0.5));
      ground = ground.add(FOGLIT.mul(smear.mul(0.55)));
      ground = mix(ground, mix(FOG, FOGLIT, glow.mul(0.6)), exp(depth.div(7).negate()).oneMinus().mul(0.85));
      let col = select(q.y.lessThan(HZ), ground, bg);
      // the rows, far to near: dark bark, mossy where near, the side towards the light rimmed white,
      // and each row sunk in as much fog as its depth puts in front of it
      for (const r of ROWS) {
        const [Dk] = r;
        const { inT, dx, hw, up, cellN } = row(q, r);
        const streak = noise(vec3(dx.div(hw).mul(3), up.mul(0.6), cellN.add(r[2]))).mul(0.5).add(0.5);
        const mossy = smoothstep(0.2, 0.8, noise(vec3(dx.div(hw).mul(1.5), up.mul(0.9), cellN.add(r[2] + 50)))).mul(exp(up.mul(-1.2)).mul(0.6).add(0.4));
        let tc = mix(BARK, MOSS, mossy.mul(Math.min(1, 2.2 / Dk))).mul(streak.mul(0.45).add(0.7));
        const toward = sign(L.x.sub(q.x)).mul(dx.div(hw));
        const rim = smoothstep(0.55, 0.95, toward).mul(exp(dl.div(0.2).negate())).mul(1.3 / Math.sqrt(Dk));
        tc = tc.add(FOGLIT.mul(rim.mul(0.5)));
        const haze = 1 - Math.exp(-Dk / 6);
        tc = mix(tc, mix(FOG, FOGLIT, glow.mul(0.7)), float(haze).mul(0.85));
        col = mix(col, tc, inT);
      }
      // the shafts lie in the air in front of all but the nearest trunks; mist low on the ground
      col = col.add(FOGLIT.mul(rays.mul(0.9)));
      const mist = smoothstep(0.25, 0.75, noise(vec3(q.x.mul(3).add(t.mul(0.03)), q.y.mul(9), t.mul(0.05)))).mul(exp(abs(q.y.sub(HZ).add(0.03)).div(0.05).negate()));
      col = mix(col, mix(FOG, FOGLIT, glow), mist.mul(0.35));
      return { col: col.mul(ctx.lamp.mul(0.2).add(0.8)), far: float(1) };
    });
    // D82: Robin, 6 Dec (note 214832): "Remove those shafts that come out of the door on 12. The light shafts."
    if (!chosen('D82')) woodShafts(ctx);
    return out;
  },

  /** Day 14, the neck's shaft: the window opens high in the side of a square brick shaft, looking
   * across it, up and down at once. It drops far down and climbs far up, banded with iron rings that close
   * up with distance into haze, to a small square of night at the top and a dull amber glow at the
   * bottom. Light comes only from far below, falling off as it climbs, and from the open top when the
   * lightning goes. A chain
   * hangs down the middle on held frames, and deep down the walls a few eyes open and shut, out of step.
   * Traced, so it moves as you lean. */
  shaft(ctx) {
    return portalCard(ctx, ({ C, R, F, C0 }) => {
      const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F);
      // X and Y counted from where the back of the box really is, so the view is centred on it
      // while the eye catches up; nearer than an open door's view the scale grows, so a close look
      // does not smear
      const Pc = vec3(0, 0, ctx.zb), Rc = normalize(Pc.sub(C));
      const zf = dot(R, F).max(0.05), zq = dot(Rc, F), K = max(float(0.07), float(1.2).div(length(Pc.sub(C))));
      const X = dot(R, Rt).div(zf).sub(dot(Rc, Rt).div(zq)).div(K);
      const Y = dot(R, Up).div(zf).sub(dot(Rc, Up).div(zq)).div(K);
      const dC = C.sub(C0), o = vec3(dot(dC, Rt), dot(dC, Up), 0).mul(0.15);
      const st = floor(time.mul(6)).div(6);
      const ph = fract(time.div(11)), ph2 = fract(time.div(29).add(0.6));
      const flash = smoothstep(0.0, 0.003, ph).mul(smoothstep(0.018, 0.008, ph))
        .add(smoothstep(0.03, 0.033, ph).mul(smoothstep(0.055, 0.038, ph)).mul(0.6))
        .add(smoothstep(0.0, 0.002, ph2).mul(smoothstep(0.01, 0.004, ph2)).mul(0.5));
      // the ray in the shaft's frame: y up the shaft, z across it, tipped down by 0.6 rad, so the
      // rings below close up towards the glow at the bottom
      const ca = Math.cos(0.6), sa = Math.sin(0.6);
      const d = vec3(X, Y.mul(ca).sub(sa), Y.mul(sa).add(ca));
      const A = 0.75, DF = 1.7, BN = 0.25;              // half-width; the far wall; the near wall behind
      const HT = 6, HB = 8;                             // the open top above the window, the bottom below
      const BRICK = color('#4A3428'), MORTAR = color('#100C0A'), IRON = color('#23272A');
      const AMBER = color('#C8742C'), COLD = color('#B8CCD4'), DARK = color('#030405');
      const tZ = select(d.z.greaterThan(0), float(DF).div(d.z.max(1e-4)), float(BN).div(d.z.negate().max(1e-4)));
      const tX = float(A).sub(o.x.mul(sign(d.x))).div(abs(d.x).max(1e-4));
      const side = tX.lessThan(tZ);
      const tt = min(tZ, tX);
      const P = o.add(d.mul(tt));
      const u = select(side, P.z.add(sign(d.x).mul(3.1)), P.x), v = P.y;
      const px = fwidth(u).add(fwidth(v)).max(0.002);
      // bricks: stretcher bond, a little uneven, mortar sunk
      const bh = 0.09, bw = 0.24;
      const row = floor(v.div(bh));
      const uu = u.div(bw).add(row.mul(0.5)).add(hash2(vec2(row, 1), 41).mul(0.12));
      const cell = vec2(floor(uu), row);
      const gu = fract(uu).sub(0.5).abs().mul(bw), gv = fract(v.div(bh)).sub(0.5).abs().mul(bh);
      const mw = float(bw / 2 - 0.008), mh = float(bh / 2 - 0.008);
      const mortar = smoothstep(mw.sub(px), mw.add(px), gu).max(smoothstep(mh.sub(px), mh.add(px), gv));
      const tone = hash2(cell, 43).mul(0.5).add(0.6).mul(noise(vec3(u.mul(9), v.mul(9), 2.0)).mul(0.25).add(0.85));
      let wall = mix(BRICK.mul(tone), MORTAR, mortar);
      // iron rings round the shaft every 1.1 m, riveted
      const rv = fract(v.div(1.1).add(0.5)).sub(0.5).abs().mul(1.1);
      const band = smoothstep(px.add(0.07), float(0.07).sub(px), rv);
      const rivet = smoothstep(0.018, 0.01, length(vec2(fract(u.div(0.16)).sub(0.5).mul(0.16), rv.sub(0.035)))).mul(band);
      wall = mix(wall, IRON.add(COLD.mul(rivet).mul(0.3)).add(AMBER.mul(1.5).mul(smoothstep(0.045, 0.07, rv)).mul(select(fract(v.div(1.1).add(0.5)).lessThan(0.5), float(1), float(0)))), band);
      // a ladder of iron staples down the far wall, each lit on its underside from below
      const sv = fract(v.div(0.3)).sub(0.5).mul(0.3);
      const rung = smoothstep(px.add(0.012), float(0.012).sub(px), abs(sv)).mul(smoothstep(px.add(0.13), float(0.13).sub(px), abs(u.add(0.22)))).mul(select(side, float(0), float(1)));
      wall = mix(wall, IRON.add(AMBER.mul(0.5).mul(smoothstep(0.0, -0.012, sv))), rung);
      // light: amber from far below, rising up the walls; the lightning from the open top, falling off downwards
      const glow = exp(v.negate().max(0).div(2.5).negate()).oneMinus().mul(1.5).add(0.22);
      const topl = exp(float(3).sub(v).max(0).div(2.5).negate()).mul(flash).mul(3.5);
      const lit = AMBER.mul(glow).add(COLD.mul(topl)).add(0.02);
      let col = wall.mul(lit).mul(select(side, float(0.7), float(1)));
      // eyes deep down the walls: a few bricks are eyes, opening and shutting on their own held clocks
      const eyeCell = vec2(floor(u.div(0.48)), floor(v.div(0.36)));
      const isEye = hash2(eyeCell, 47).lessThan(0.1).and(v.lessThan(-1.2)).and(v.greaterThan(-9));
      const ec = vec2(fract(u.div(0.48)).sub(0.5).mul(0.48), fract(v.div(0.36)).sub(0.5).mul(0.36));
      const open = step(0.6, fract(st.mul(0.11).add(hash2(eyeCell, 49))));
      const eye = smoothstep(0.02, 0.011, length(vec2(abs(ec.x).sub(0.04), ec.y.mul(2.2)))).mul(open);
      col = col.add(color('#F0B050').mul(eye).mul(select(isEye, float(1), float(0))).mul(1.6));
      // the shaft goes on: down it turns to the amber dark, up to black, lit by the flash
      const dn = normalize(d).y;
      const fogC = mix(DARK, AMBER.mul(0.22), smoothstep(-0.3, -0.9, dn)).add(COLD.mul(flash).mul(smoothstep(0.2, 0.9, dn)).mul(0.6));
      const fade = exp(abs(v).div(6).negate()).mul(exp(tt.div(14).negate()));
      col = mix(fogC, col, fade);
      // the far ends, where a ray leaves the shaft before it meets a wall: the open top, a small square
      // of night that whitens with the lightning, and the bottom, a dull amber floor
      const tTop = float(HT).sub(o.y).div(d.y.max(1e-4)), tBot = float(-HB).sub(o.y).div(d.y.min(-1e-4));
      const outTop = d.y.greaterThan(0).and(tTop.lessThan(tt)), outBot = d.y.lessThan(0).and(tBot.lessThan(tt));
      const eTop = o.add(d.mul(tTop)), eBot = o.add(d.mul(tBot));
      const sq = (e) => smoothstep(0.75, 0.3, max(abs(e.x), abs(e.z.sub(0.72)).mul(0.77)));
      col = select(outTop, mix(fogC, color('#0B0E12').add(COLD.mul(flash).mul(1.4)), sq(eTop).mul(0.6).add(0.4)), col);
      col = select(outBot, mix(fogC, AMBER.mul(0.34), sq(eBot).mul(0.7).add(0.3)), col);
      // the chain down the middle, swinging a little on held frames, nearer than the far wall
      const zc = 0.9, xc = sin(st.mul(0.7)).mul(0.04).add(0.16);
      const tc = float(zc).sub(o.z).div(d.z.max(1e-4));
      const cyy = o.y.add(d.y.mul(tc));
      const cxp = o.x.add(d.x.mul(tc)).sub(xc.add(sin(st.mul(0.7).add(1.3)).mul(cyy).mul(0.01)));
      const link = fract(cyy.mul(9)), wch = select(link.lessThan(0.5), float(0.035), float(0.018));
      const onChain = smoothstep(wch.add(0.004), wch.sub(0.004), abs(cxp)).mul(select(tc.lessThan(tt).and(d.z.greaterThan(0)), float(1), float(0)));
      const clit = AMBER.mul(exp(cyy.negate().max(0).div(4).negate()).oneMinus().mul(1.0).add(0.1))
        .add(COLD.mul(exp(float(3).sub(cyy).max(0).div(2.5).negate()).mul(flash).mul(3.5)));
      const cfade = exp(abs(cyy).div(7).negate());
      col = mix(col, mix(fogC, IRON.mul(clit).mul(0.6), cfade), onChain);
      return { col: col.mul(ctx.lamp.mul(0.3).add(0.7)), far: float(1) };
    });
  },

  /** Day 6, the sky below: the bottom of the box is gone, floor and the lower third of its walls, cut
   * clean, and the box hangs over a night sky seen from above, the horizon just under the cut. Three
   * decks of cloud one under another, their tops lit cold by a moon high and ahead, their ragged edges
   * showing the dark undersides; each deeper one smaller, hazier, flatter and darker, the lower ones in
   * the shadows of those above, faint shafts falling through the gaps between, and under the last a
   * fall into black.
   * Through one gap in all three, very far down, the ground and a single lit window, the light the
   * moths come up from, warming the undersides round it. The room above the cut is still painted and
   * lit, the pinned moth on its back wall. Two draws: the room above the cut, the sky below it. Traced,
   * so it moves as you lean. */
  sky(ctx, { cut = 0.3, tip = 0.03 } = {}) {
    const { W, H, D } = ctx, cy = -H / 2 + H * cut;
    const P = positionLocal, n = normalLocal;
    const s = SURFACES.paint({ st: planarST(P, n), P, n, size: { w: W, h: H, d: D } },
      { lowHex: '#1E1F25', highHex: '#2E2F36', stripeHex: '#3A1E1A', seed: 6 });
    // the cut edge, a narrow pale band where the wall stops
    const edge = crisp(0, float(cy + H * 0.012).sub(P.y));
    const room = new THREE.Mesh(new THREE.BoxGeometry(W - 0.004, H - 0.004, D, 1, 1, 1),
      litMat(ctx, { col: mix(s.col, color('#77736A'), edge), rough: s.rough, h: s.h, glow: 1.3, side: THREE.BackSide }));
    room.material.maskNode = P.y.greaterThan(cy);
    room.position.z = ctx.zb + D / 2 - 0.002;
    room.receiveShadow = true;
    ctx.w.add(room);
    const ca = Math.cos(tip), sa = Math.sin(tip);
    // the sky is drawn wider than the opening really is (A, radians of view per unit of X and Y,
    // against the box's own 0.07), so the cut sits near the horizon and the bottom of the opening
    // looks steeply down: clouds near the cut are far off and small, those at the bottom close.
    // Nearer than an open door's view, A grows with the opening, so a close look does not smear
    const A0 = 0.03, AK = 0.57 * ctx.holeW;
    // the gap and the window under it lie on one fixed line of sight from the eye, low in the
    // opening, so the window is always seen through the holes in every deck
    const w0 = new THREE.Vector3(-0.4, -0.45 * ca - sa, -0.45 * sa + ca).normalize();
    const GR = 16;                                         // the ground, a long way under the last deck
    return portalCard(ctx, ({ C, R, C0 }) => {
      // the frame is set on the line from the (lagged) eye to the middle of the cut's back edge, and
      // X and Y are counted from where that point really is now, so the horizon stays just under the
      // edge and the window low in the opening; the lag shows only as the eye's drift, O
      const Pc = vec3(0, cy, ctx.zb), F = normalize(Pc.sub(C0));
      const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F);
      const Rc = normalize(Pc.sub(C)), zf = dot(R, F).max(0.05), zc = dot(Rc, F);
      const A = max(float(A0), float(AK).div(length(Pc.sub(C))));
      const X = dot(R, Rt).div(zf).sub(dot(Rc, Rt).div(zc)).div(A);
      const Y = dot(R, Up).div(zf).sub(dot(Rc, Up).div(zc)).div(A);
      const dC = C.sub(C0), O = vec3(dot(dC, Rt), dot(dC, Up), 0).mul(0.15);
      const st = floor(time.mul(6)).div(6);
      const d = normalize(vec3(X, Y.mul(ca).sub(sa), Y.mul(sa).add(ca)));
      const down = d.y.negate().max(0.015), dh = vec2(d.x, d.z), oh = vec2(O.x, O.z);
      // where the line to the window crosses depth h
      const gapAt = (h) => oh.add(vec2(w0.x / -w0.y, w0.z / -w0.y).mul(float(h).add(O.y)));
      // the moon, high and ahead to the left: its direction across the decks, and how far its light
      // travels sideways per unit dropped. Each cloud's far slope is lit, the slope facing you in shade
      const Lh = vec2(-0.45, 0.3), Ls = Lh.div(1.05);
      const TOP = color('#B4BCC8'), SHADE = color('#3A4150'), UNDER = color('#161A22'), WARM = color('#5A3418');
      const DEEP = color('#010102');
      // the haze: grey-blue toward the horizon, black straight down
      const haze = mix(DEEP, color('#3A4250'), exp(down.mul(-7)));
      const fbm = (q, seed, oct) => {
        let n = noise(vec3(q, seed)).mul(0.6);
        if (oct > 1) n = n.add(noise(vec3(q.mul(2.3), seed + 1)).mul(0.28));
        if (oct > 2) n = n.add(noise(vec3(q.mul(4.7), seed + 2)).mul(0.08));
        return n;
      };
      // a deck at depth h: where the ray meets it (t), its density there (k) and a step toward the
      // moon (kl; lower there means the slope faces the light). thin raises the gaps between clouds
      const deck = (h, f, oct, drift, seed, hole, thin) => {
        const t = float(h).add(O.y).div(down);
        const p = oh.add(dh.mul(t));
        const q = p.add(vec2(st.mul(drift), 0)).mul(f);
        const g = p.sub(gapAt(h)), gap = exp(dot(g, g).div(hole).negate()).mul(1.2);
        const k = fbm(q, seed, oct).sub(gap).sub(thin);
        const kl = fbm(q.add(Lh.mul(0.12)), seed, Math.max(1, oct - 1)).sub(gap).sub(thin);
        return { t, p, g, k, kl };
      };
      // how much moon reaches point p at depth h through the deck above at depth h0
      const moonAt = (p, h, h0, f, drift, seed, hole, thin) => {
        const pa = p.add(Ls.mul(h - h0)), g = pa.sub(gapAt(h0));
        const k = fbm(pa.add(vec2(st.mul(drift), 0)).mul(f), seed, 1)
          .sub(exp(dot(g, g).div(hole).negate()).mul(1.2)).sub(thin);
        return float(1).sub(smoothstep(-0.05, 0.2, k).mul(0.85));
      };
      // a deck's colour and cover: the thick middles are tops, lit on the side toward the moon; the
      // thin margins fade to the shadowed underside seen past the rim, warmed near the window's gap
      const tone = (D, soft, moon, warmR) => {
        const cover = smoothstep(float(0).sub(soft), soft.mul(1.5), D.k);
        const thick = smoothstep(0.0, 0.3, D.k);
        const lit = clamp(D.k.sub(D.kl).mul(8).add(0.45), 0, 1);
        const warm = exp(dot(D.g, D.g).div(warmR).negate());
        const under = UNDER.add(WARM.mul(warm));
        return { cover, col: mix(under, mix(SHADE, TOP, lit), thick).mul(moon) };
      };
      // three decks, nearest first, at 1, 2.6 and 6.5 under the cut; nearer ones broken, deeper ones
      // closer to solid
      const P1 = [1.0, 0.65, 0.004, 6, 0.15, 0.1], P2 = [2.6, 1.0, 0.003, 9, 0.8, 0.03];
      const D1 = deck(P1[0], P1[1], 3, P1[2], P1[3], P1[4], P1[5]);
      const D2 = deck(P2[0], P2[1], 2, P2[2], P2[3], P2[4], P2[5]);
      const D3 = deck(6.5, 1.0, 2, 0.002, 12, 4, -0.05);
      const m2 = moonAt(D2.p, P2[0], ...P1);
      const m3 = moonAt(D3.p, 6.5, ...P2);
      const T1 = tone(D1, float(0.07), float(1.25), 0.6);
      const T2 = tone(D2, float(0.08), m2.mul(0.6), 3);
      const T3 = tone(D3, float(0.12), m3.mul(m2.mul(0.5).add(0.5)).mul(0.3), 16);
      // under everything the ground, black, one lit window in the gap and its glow
      const tg = float(GR).add(O.y).div(down), gp = oh.add(dh.mul(tg)).sub(gapAt(GR));
      const win = crisp(0, float(0.5).sub(abs(gp.x))).mul(crisp(0, float(0.32).sub(abs(gp.y))));
      const ground = DEEP.add(WARM.mul(exp(dot(gp, gp).div(12).negate()))).add(color('#F0B060').mul(win).mul(4));
      // each deck seen through the haze of its distance, so the farther, the flatter
      const fogged = (col, t, k) => mix(haze, col, exp(t.div(k).negate()));
      let col = fogged(ground, tg, 120);
      col = mix(col, fogged(T3.col, D3.t, 16), T3.cover);
      // shafts: the air between the first deck and the second, lit where the moon comes through the
      // first, sampled at three points down the ray
      let shaft = float(0);
      for (const a of [0.2, 0.5, 0.8]) {
        const h = P1[0] + (P2[0] - P1[0]) * a, pt = oh.add(dh.mul(float(h).add(O.y).div(down)));
        shaft = shaft.add(moonAt(pt, h, ...P1).sub(0.15).max(0));
      }
      col = col.add(TOP.mul(shaft.mul(0.035)).mul(D2.t.sub(D1.t).div(3).min(1)).mul(exp(down.mul(-1.5))));
      col = mix(col, fogged(T2.col, D2.t, 11), T2.cover);
      col = mix(col, fogged(T1.col, D1.t, 7), T1.cover);
      return { col: col.mul(ctx.lamp.mul(0.3).add(0.7)), far: float(1) };
    }, { card: false, faces: [0, 1, 3, 5], keep: (Pp) => Pp.y.lessThan(cy) });
  },

  /** Day 21, the choir's church, flooded to the bases of its columns. A nave running away from the
   * opening, bay after bay of pale stone arches standing in black water; far down it a rose window,
   * cold and dim, one petal dark, and under it a low lit doorway. In the water before the doorway
   * something hooded stands to its chest, facing out. Everything else is mirrored in the water; it is
   * not. The water moves on held frames, six a second. Window coordinates round the line of sight,
   * each bay shifted by its own depth as the eye moves. */
  drowned(ctx) {
    return portalCard(ctx, ({ C, R, F, C0 }) => {
      const Rt = normalize(cross(F, vec3(0, 1, 0))), Up = cross(Rt, F);
      const zf = dot(R, F).max(0.05);
      const x0 = dot(R, Rt).div(zf).div(0.02), y0 = dot(R, Up).div(zf).div(0.02);
      const dC = C.sub(C0), O = vec2(dot(dC, Rt), dot(dC, Up)).mul(4);
      const st = floor(time.mul(6)).div(6);
      const EYE = 1.1, HALF = 2.3, TOP = 2.9;
      // the water, below the horizon, z the distance down the nave; its ripple bends the reflections
      const below = crisp(0, y0.negate());
      const zw = float(EYE).div(y0.negate().max(0.004));
      const rip = noise(vec3(x0.mul(5), zw.mul(2.5), st.mul(1.7))).mul(0.05).div(zw.max(1)).mul(below);
      const glint = crisp(0.62, noise(vec3(x0.mul(9).mul(zw.max(1)), zw.mul(6), st.mul(2.3)))).mul(below).mul(exp(zw.div(4).negate()));
      // the dark of the nave, and the water
      let col = mix(color('#070B0C'), color('#030505'), smoothstep(0, 2.5, y0));
      col = mix(col, mix(color('#0B1516'), color('#040708'), smoothstep(0, 1.2, y0.negate())), below);
      col = col.add(color('#5E7C76').mul(glint).mul(0.25));
      const fogAt = (z) => float(1 - Math.exp(-z / 7));
      // one stone shape seen at depth z: where it is, and its mirror under the water line yb
      const layer = (z, shape, tone) => {
        const X = x0.sub(O.x.div(z)), Y = y0.sub(O.y.div(z)), yb = -EYE / z;
        const up = shape(X, Y, z).mul(crisp(0, Y.sub(yb)));
        const down = shape(X.add(rip), float(2 * yb).sub(Y), z).mul(crisp(0, float(yb).sub(Y)));
        const c = mix(tone(X, Y, z), color('#070B0C'), fogAt(z));
        col = mix(col, c, up);
        col = mix(col, c.mul(0.42), down);
      };
      // a bay: two columns, the arch across the nave between them
      const bay = (X, Y, z) => {
        const w = 0.24 / z, xs = HALF / z, yt = TOP / z;
        const cols = crisp(0, float(w).sub(abs(abs(X).sub(xs)))).mul(crisp(0, float(yt).sub(Y)));
        const rr = length(vec2(X, Y.sub(yt)));
        const arch = crisp(0, float(0.17 / z).sub(abs(rr.sub(xs)))).mul(crisp(0, Y.sub(yt)));
        return cols.add(arch).clamp(0, 1);
      };
      // flat stone, lit from the left: two tones cut clean
      const stone = (X, Y, z) => mix(color('#7B8A84'), color('#34403D'), crisp(0, X.sub(sign(X).mul(HALF / z))));
      // the far wall, its rose window and the low doorway
      const ZW = 9;
      layer(ZW, (X, Y, z) => crisp(0, float(HALF / z).sub(abs(X))).mul(crisp(0, float((TOP + HALF) / z).sub(length(vec2(X, Y.sub(TOP / z).max(0)))))), () => color('#1A2220'));
      {
        const X = x0.sub(O.x.div(ZW)), Y = y0.sub(O.y.div(ZW));
        const S = 2.2, rc = vec2(X, Y.sub(0.5)).div(S), rl = length(rc), ra = atan(rc.y, rc.x);
        const petal = fract(ra.div(Math.PI * 2).mul(12).add(0.25));
        const pidx = floor(ra.div(Math.PI * 2).mul(12).add(12.25)).mod(12);
        const lit = crisp(0, float(0.085).sub(rl)).mul(crisp(0, rl.sub(0.018))).mul(crisp(0, float(0.38).sub(abs(petal.sub(0.5))))).mul(pidx.equal(4).select(0.08, 1));
        const hub = crisp(0, float(0.014).sub(rl));
        col = col.add(color('#6E8F86').mul(lit.add(hub).mul(0.55)).mul(st.mul(0.9).sin().mul(0.04).add(0.96)));
        // the doorway, warm and low, and its reflection
        const yb = -EYE / ZW, door = (yy) => crisp(0, float(0.022 * S).sub(abs(X))).mul(crisp(0, float(yb + 0.075 * S).sub(yy)));
        const dw = door(Y).mul(crisp(0, Y.sub(yb))), dr = door(float(2 * yb).sub(Y)).mul(crisp(0, float(yb).sub(Y))).mul(crisp(0, float(0.022 * S).sub(abs(X.add(rip)))));
        col = col.add(color('#B07A45').mul(dw.mul(0.55).add(dr.mul(0.22))));
      }
      for (const z of [7.4, 5.4]) layer(z, bay, stone);
      {
        // in the water between two bays, in line with the doorway: something hooded, to its chest,
        // facing out. The doorway's light shows round it. It has no reflection.
        const ZF = 4.6, X = x0.sub(O.x.div(ZF)), Y = y0.sub(O.y.div(ZF));
        const fy = Y.sub(-EYE / ZF).mul(ZF), hx = abs(X.sub(0.003)).mul(ZF);
        const body = crisp(0, float(0.21).sub(hx.add(fy.mul(0.12)))).mul(crisp(0, fy)).mul(crisp(0, float(0.5).sub(fy)));
        const hood = crisp(0, float(0.62).sub(fy).sub(hx.mul(1.9))).mul(crisp(0, fy.sub(0.3)));
        const rim = crisp(0, float(0.62).sub(fy).sub(hx.mul(1.9))).sub(crisp(0, float(0.59).sub(fy).sub(hx.mul(1.9)))).mul(crisp(0, fy.sub(0.42)));
        col = mix(col, color('#040606'), body.add(hood).clamp(0, 1));
        col = col.add(color('#B07A45').mul(rim.clamp(0, 1)).mul(0.35));
      }
      for (const z of [3.9, 2.8, 2.0]) layer(z, bay, stone);
      return { col: col.mul(ctx.lamp.mul(0.3).add(0.7)), far: float(1) };
    });
  },

  /** Day 24, the last door: a small room, and across it a wall with a doorway in it (the horror hangs
   * its door there), and beyond the doorway nothing but black space. Far off in it, centred behind
   * the doorway, thin rings of light turn on held frames, each its own way, their notches ticking
   * round; specks hang in the black, and a dim warm haze lies at the centre where something is.
   * opts.door: the doorway in horror units (x0, x1, top; the floor is the bottom), and the wall's
   * front and back.
   * opts.wall false leaves the room and the wall out: the black space fills the whole box (day 24's Cthulhu). */
  void(ctx, { door = { x0: -0.17, x1: 0.27, top: 0.3, front: -0.26, back: -0.29 }, eye = [0.05, -0.1, -0.445], wall = true } = {}) {
    const { W, H, u } = ctx, m = 1 / u;           // horror units to metres
    const zF = door.front * m, zB = door.back * m;
    if (wall) {
    // the room in front of the wall and the wall itself: plaster gone dark with damp, flags underfoot
    const surf = (size) => SURFACES.plaster({ st: planarST(positionLocal, normalLocal), P: positionLocal, n: normalLocal, size },
      { baseHex: '#5F584C', dampHex: '#2E2A24', seed: 24 });
    const size = { w: W, h: H, d: -zF };
    const s = surf(size);
    const room = new THREE.BoxGeometry(W - 0.006, H - 0.006, -zF, 1, 1, 1);
    room.translate(0, 0, zF / 2);
    room.setDrawRange(0, 24);
    const inMat = litMat(ctx, { col: s.col, rough: s.rough, h: s.h, side: THREE.BackSide });
    const vest = new THREE.Mesh(room, inMat);
    vest.receiveShadow = true;
    ctx.w.add(vest);
    // the wall: two jambs and a lintel, so the doorway runs down to the floor
    const x0 = door.x0 * m, x1 = door.x1 * m, top = door.top * m, hw = W / 2 - 0.003, hh = H / 2 - 0.003;
    const parts = [[-hw, x0, -hh, hh], [x1, hw, -hh, hh], [x0, x1, top, hh]].map(([a, b, c, d]) => {
      const g = new THREE.BoxGeometry(b - a, d - c, zF - zB, 1, 1, 1);
      g.translate((a + b) / 2, (c + d) / 2, (zF + zB) / 2);
      return g;
    });
    const wallMat = litMat(ctx, { col: s.col, rough: s.rough, h: s.h });
    for (const g of parts) { const w = new THREE.Mesh(g, wallMat); w.castShadow = w.receiveShadow = true; ctx.w.add(w); }
    // an iron frame round the doorway
    const fr = 0.012 * m, fd = 0.012 * m, iron = ironMat(ctx, 24);
    for (const [a, b, c, d] of [[x0 - fr, x0, -hh, top + fr], [x1, x1 + fr, -hh, top + fr], [x0 - fr, x1 + fr, top, top + fr]]) {
      const g = new THREE.BoxGeometry(b - a, d - c, fd, 1, 1, 1);
      g.translate((a + b) / 2, (c + d) / 2, zF + fd / 2);
      const f = new THREE.Mesh(g, iron); f.castShadow = f.receiveShadow = true; ctx.w.add(f);
    }
    }
    // the space: everything laid out round the line from the (slowly following) eye to the eye behind
    // the doorway, so it sits at infinity and stays centred on it
    const E = new THREE.Vector3(eye[0] * m, eye[1] * m, eye[2] * m);
    return portalCard(ctx, ({ R, C0 }) => {
      const Fe = normalize(vec3(E.x, E.y, E.z).sub(C0));
      const Rt = normalize(cross(Fe, vec3(0, 1, 0))), Up = cross(Rt, Fe);
      const zf = dot(R, Fe).max(0.05);
      const x = dot(R, Rt).div(zf).div(0.02), y = dot(R, Up).div(zf).div(0.02);
      const r = length(vec2(x, y)), a = atan(y, x);
      const px = fwidth(r).max(0.002);
      // blue-black, a shade lighter towards the middle, where a dim warm haze lies
      let col = mix(color('#0B1020'), color('#03050A'), smoothstep(0.0, 1.6, r));
      col = col.add(color('#5A3A1E').mul(exp(r.div(0.32).pow(2).negate()).mul(0.35)));
      // specks, a few of them drifting a cell over every few seconds
      const g = vec2(x, y).mul(22), id = floor(g), f = fract(g).sub(0.5);
      const h = hash2(id, 24);
      const speck = smoothstep(0.09, 0.0, length(f.sub(vec2(hash2(id, 25), hash2(id, 26)).sub(0.5).mul(0.6)))).mul(step(0.86, h));
      col = col.add(color('#8A93A8').mul(speck).mul(h.sub(0.86).mul(4)).mul(smoothstep(0.2, 0.6, r)));
      // the rings: far off, thin, each turning its own way on held frames, a notch every 15 degrees,
      // one notch lit; brighter and thinner further out, fading into the black at the edges
      const RING = [[0.46, 1, 2, 0.8], [0.68, -1, 3, 0.65], [0.95, 1, 5, 0.5], [1.32, -1, 4, 0.36], [1.8, 1, 7, 0.24]];
      for (const [ri, dir, fps, k] of RING) {
        const w = float(0.006 * ri + 0.004).add(px);
        const band = smoothstep(w, w.mul(0.4), abs(r.sub(ri)));
        const turn = floor(time.mul(fps / 3)).mul(dir * (2 * Math.PI) / 24 / 2);
        const n = fract(a.add(turn).div(2 * Math.PI).mul(24));
        const notch = smoothstep(0.12, 0.06, abs(n.sub(0.5)));
        const tick = smoothstep(w.mul(4), w, abs(r.sub(ri))).mul(notch);
        const lit = smoothstep(0.03, 0.0, abs(fract(a.add(turn).div(2 * Math.PI)).sub(0.25)));
        const line = band.mul(float(1).sub(notch.mul(0.7))).add(tick.mul(0.6));
        col = col.add(color('#B9A27A').mul(line).mul(k).mul(0.55));
        col = col.add(color('#C2452E').mul(lit.mul(band.add(tick)).mul(k)));
      }
      return { col: col.mul(ctx.lamp.mul(0.2).add(0.8)), far: float(1) };
    });
  },
};

/* ---------------------------------------------------------------- damage
 * Holes broken through the back wall by a horror, drawn in the liner's own shader (no geometry per
 * hole). Each hole is one vec4 uniform, box-local metres: centre x, y, radius, crack length. Cracks
 * run out ahead of the hole; round it the tiles have come off to the plaster; inside, the plaster's
 * broken edge, then the lath, then the dark behind it, each at its depth for the camera (a parallax
 * offset per layer). A hole of radius 0 and crack 0 draws nothing. Set through api.damage.
 * Options from spec.damage, for one broken hole with lesser ones round it (a chipped edge, say):
 *   cracked  only holes 0 .. cracked-1 grow cracks (Infinity: every hole); the rest are clean punches
 *   up       cracks run this much further upwards than down (0: the same every way; 1: twice as far up)
 *   rings    broken rings of crack round each cracked hole, concentric, further out each, in pieces */
function damaged(s, { P, n }, holes, { tile = 0.085, plasterHex = '#C2B8A2', lathHex = '#5A4430', cracked = Infinity, up = 0, rings = 0 } = {}) {
  const back = n.z.lessThan(-0.5).select(1, 0);
  // to the camera; the room's axes are the world's near enough (the calendar faces the camera)
  const V = cameraPosition.sub(positionWorld).normalize();
  const at = (depth) => P.xy.sub(V.xy.mul(float(depth).div(V.z.max(0.2))));
  const id = floor(P.xy.div(tile)), cellC = id.add(0.5).mul(tile);
  let bare = float(0), hole = float(0), crack = float(0), dust = float(0), edge = float(0), lath = float(0), deep = float(0);
  holes.forEach((U, i) => {
    const sd = 31 + i * 17;
    const c = U.xy, R = U.z.max(1e-4), live = U.z.greaterThan(1e-4).select(1, 0);
    const q = P.xy.sub(c), d = length(q), ang = atan(q.y, q.x);
    const ring = vec3(cos(ang).mul(1.7), sin(ang).mul(1.7), sd);
    const Rr = R.mul(float(1).add(noise(ring).mul(0.32)).add(noise(vec3(P.xy.mul(55), sd + 1)).mul(0.08)));
    // tiles knocked off round it, one whole tile at a time, more of them as it grows
    const dc = length(cellC.sub(c)).div(R);
    const off = hash2(id, sd).mul(0.75).add(0.85).greaterThan(dc).select(1, 0).mul(live);
    bare = max(bare, max(crisp(0, Rr.sub(d)).mul(live), off));
    const inner = Rr.mul(0.74);
    const in_ = crisp(0, inner.sub(d)).mul(live);   // each layer only inside its own hole
    hole = max(hole, in_);
    // through the plaster's thickness: where the ray is still inside the plaster, its broken edge
    edge = max(edge, crisp(0, length(at(0.012).sub(c)).sub(inner.mul(0.97))).mul(in_));
    // the lath, 2.5 cm back: horizontal slats, snapped short of the middle
    const L = at(0.025), dl = length(L.sub(c));
    const slat = crisp(0.58, fract(L.y.div(0.062).add(i * 0.31)));
    const snapped = crisp(0, dl.sub(R.mul(noise(vec3(L.y.mul(28), 0, sd + 2)).mul(0.3).add(0.6))));
    lath = max(lath, slat.mul(snapped).mul(in_));
    deep = max(deep, smoothstep(inner.mul(0.15), inner, d).mul(in_));
    // cracks: rays out from the hole, each its own length, wandering, thinning to their ends (only the
    // first `cracked` holes have any; `up` runs the upward ones longer, as a wall cracks above a load)
    const C = U.w;
    if (i < cracked) for (const [K, k0, w0] of [[9, 0.25, 0.016], [17, 0.55, 0.009]]) {
      const a = ang.add(noise(vec3(P.xy.mul(9), sd + K)).mul(0.22)).mul(K / 6.2832);
      const ray = hash(floor(a).add(8192 + sd * K));
      let len = C.mul(ray.mul(1 - k0).add(k0));
      if (up > 0) len = len.mul(sin(ang).max(0).mul(up).add(1));
      const along = d.sub(R.mul(0.6)).div(len.max(1e-4)).clamp(0, 1);
      const w = float(w0).mul(float(1).sub(along)).mul(ray.greaterThan(0.18).select(1, 0));
      const line = abs(fract(a).sub(0.5)).mul(6.2832 / K).mul(d);
      crack = max(crack, crisp(0, w.sub(line)).mul(d.lessThan(R.mul(0.6).add(len)).select(1, 0)).mul(C.greaterThan(1e-4).select(1, 0)));
    }
    // `rings`: broken arcs round the hole, a spider's web between the rays; ring j sits at a fixed
    // distance and only shows where the cracks have run past it, so it spreads as they do, never slides
    if (i < cracked) for (let j = 1; j <= rings; j++) {
      const rj = R.mul(1 + 0.62 * j).mul(noise(vec3(cos(ang).mul(2.3), sin(ang).mul(2.3), sd + 40 + j)).mul(0.14).add(1));
      const seg = hash(floor(ang.add(j * 0.9).mul(7 / 6.2832)).add(8192 + sd * 7 + j * 101));
      const reach = rj.sub(R.mul(0.6)).mul(seg.mul(0.8).add(0.6)).div(sin(ang).max(0).mul(up).add(1));
      const w = float(0.0075 - 0.0012 * j).mul(seg.greaterThan(0.38).select(1, 0)).mul(crisp(0, C.sub(reach)));
      crack = max(crack, crisp(0, w.sub(abs(d.sub(rj)))));
    }
    dust = max(dust, smoothstep(R.mul(2.4), R.mul(0.8), d).mul(live));
  });
  const nb = noise(vec3(P.xy.mul(70), 5)).mul(0.5).add(0.5);
  const plaster = color(plasterHex).mul(nb.mul(0.25).add(0.8));
  const inside = mix(mix(color('#070605'), color(lathHex).mul(nb.mul(0.4).add(0.5)), lath.mul(0.85)).mul(mix(float(1), float(0.45), deep)),
    color(plasterHex).mul(0.42), edge);
  let col = mix(s.col, color('#CFC7B4'), dust.mul(0.3).mul(back));
  col = mix(col, color('#1A1712'), crack.mul(0.9).mul(back));
  col = mix(col, plaster, bare.mul(back));
  col = mix(col, inside, hole.mul(back));
  const h = s.h.sub(bare.mul(back).mul(0.006)).sub(hole.mul(back).mul(0.02)).sub(crack.mul(back).mul(0.002));
  const rough = mix(s.rough, float(0.97), bare.mul(back));
  return { ...s, col, h, rough };
}

const pow09 = (seg) => float(0.9).pow(seg);

/* ---------------------------------------------------------------- the 24 doors
 * kind 'dressed': surface + options, props in order. kind 'beyond': the space. kind 'plain': the
 * tray as it is, for a space specified in docs/HORROR-CONTRACT.md but not built yet. */

export const INTERIORS = {
  1: { kind: 'dressed', surface: ['tiles', { waterY: 0.36, tileHex: '#9C9886' }], props: [['water', { level: 0.36, glass: true, inset: 0.3 }], ['pipe', { side: 1, high: 0.16, r: 0.045, down: 0.75 }], ['bulb', { x: 0.62, z: 0.55, cord: 0.55 }]] },
  2: { kind: 'dressed', surface: ['plaster', {}], props: [['jars', { x: 0.5, y: -0.24, count: 6, width: 0.62 }], ['pipe', { side: -1, high: 0.08, r: 0.028, down: 0.6 }]] },
  3: { kind: 'dressed', surface: ['wallpaper', {}], props: [['picture', { x: -0.12, y: 0.06 }], ['chair', { x: 0.21, z: 0.42, size: 0.34, turn: -0.6 }]] },
  4: { kind: 'dressed', surface: ['wallpaper', { paperHex: '#5D3A36', motifHex: '#7F6A55', seed: 4 }], damage: { holes: 1 }, props: [['picture', { x: 0.24, y: 0.14, tilt: 0.06 }]] },
  5: { kind: 'dressed', surface: ['paint', { lowHex: '#24443A', highHex: '#B3A684', stripeHex: '#7A2620', dado: 0.42, seed: 5 }], props: [['bulb', { x: -0.12, z: 0.4, cord: 0.42 }], ['picture', { x: -0.24, y: 0.17, w: 0.2, h: 0.24, tilt: 0.07 }], ['jars', { x: 0.27, y: 0.1, count: 4, width: 0.3 }], ['chair', { x: -0.3, z: 0.86, size: 0.3, turn: 0.65 }]] },
  6: { kind: 'beyond', space: ['sky', {}] },
  7: { kind: 'dressed', surface: ['paint', { lowHex: '#2C2723', highHex: '#5E584C', stripeHex: '#3B2420', seed: 7 }], ...(chosen('D66') ? { damage: { holes: 1, tile: 10, plasterHex: '#9C927C' } } : {}), props: [['chair', { x: 0.03, z: 0.6, size: 0.4, turn: -0.12 }], ['picture', { x: -0.22, y: chosen('D66') ? 0.25 : 0.12, tilt: -0.09 }]] },   // D66: painted plaster breaks in no squares (a tile wider than the wall knocks none off); the picture hangs clear above the hole
  8: { kind: 'beyond', space: chosen('D124') ? ['fogbank', {}] : chosen('D20') ? ['aurora', {}] : ['cavern', {}] },
  9: { kind: 'dressed', surface: ['planks', { woodHex: '#3F3830', seed: 9, board: 0.14 }], props: [['ring', { x: -0.2, z: 0.9 }]] },
  10: { kind: 'beyond', space: ['sea', { choppy: chosen('D30') }] },
  11: { kind: 'beyond', space: ['desert', {}] },
  // D22: Robin, 6 Dec, "change the room of 12 and make that a forest or a dark wood"; alt, the papered room
  12: chosen('D22') ? { kind: 'beyond', space: ['wood', {}] }
    : { kind: 'dressed', surface: ['wallpaper', { paperHex: '#6E5F58', motifHex: '#94857A', seed: 12, pitch: 0.08 }], props: [['chair', { x: 0.33, z: 0.82, size: 0.3, turn: -0.4 }], ['bulb', { x: 0.26, z: 0.31, cord: 0.5 }]] },
  13: { kind: 'dressed', surface: ['paint', { lowHex: '#33474F', highHex: '#A9A48F', seed: 13 }], props: [['chair', { x: 0.36, z: 0.88, size: 0.3, turn: 0.5 }], ['bulb', { x: -0.2, z: 0.75, cord: 0.22 }]] },
  14: { kind: 'beyond', space: ['shaft', {}] },
  15: { kind: 'dressed', surface: ['planks', { woodHex: '#54483A', seed: 15, board: 0.09 }], props: [['ring', { x: -0.22, z: 0.8 }], ['jars', { x: -0.25, y: 0.24, count: 4, width: 0.34 }]] },
  16: { kind: 'dressed', surface: ['tiles', { waterY: 10, tileHex: '#9FB0A8', seed: 16 }], props: [['pipe', { side: 1, high: 0.1, r: 0.03, down: 0.6 }], ['jars', { x: -0.3, y: -0.15, count: 4, width: 0.4 }]] },
  17: { kind: 'beyond', space: ['universe', {}] },
  18: { kind: 'dressed', surface: ['wallpaper', { paperHex: '#5D6650', motifHex: '#7F8770', seed: 18 }], props: [] },
  19: { kind: 'dressed', surface: ['tiles', { waterY: 0.12, seed: 19 }], props: [] },
  20: { kind: 'dressed', surface: ['plaster', { baseHex: '#9A9080', seed: 20 }], props: [['bulb', { x: -0.08, z: 0.5, cord: 0.4 }], ['pipe', { side: 1, high: 0.1, r: 0.03, down: 0.65 }]] },
  21: { kind: 'beyond', space: ['drowned', {}] },
  22: { kind: 'dressed', surface: ['paint', { lowHex: '#4B3B36', highHex: '#A39C88', seed: 22 }], props: [['ring', { x: 0.08, z: 0.4 }]] },
  23: { kind: 'dressed', surface: ['planks', { woodHex: '#2F2A25', seed: 23 }], props: [] },
  24: { kind: 'beyond', space: ['void', { wall: false }] },
};

/* ---------------------------------------------------------------- building */

/**
 * Build door d's interior. Returns { root, api, mount } or null for a plain tray. root goes under
 * the door's anchor (horror units); mount() adds it and hides or opens the tray. Nothing is drawn
 * until mount().
 */
export function buildInterior(day, d, spec = INTERIORS[day]) {
  if (!spec || spec.kind === 'plain' || !d.tray) return null;
  const tray = d.tray, prm = tray.geometry.parameters;
  const u = 1 / d.scale;
  const root = new THREE.Group();
  root.name = `interior-${day}`;
  const w = new THREE.Group();          // metres, anchor-relative
  w.scale.setScalar(u);
  root.add(w);
  const zc = tray.position.z;           // the tray's centre in the calendar frame; the anchor sits at z = 0
  const lampWorld = uniform(new THREE.Vector3());
  const ctx = {
    day, w, u, W: prm.width, H: prm.height, D: prm.depth, zb: zc - prm.depth / 2, zf: zc + prm.depth / 2,
    holeW: d.hole.w, holeH: d.hole.h, lamp: d.lamp, lampColour: d.lampColour, lampWorld, props: [],
  };
  lampWorld.onRenderUpdate(() => { lampWorld.value.copy(d.lampAt); if (tray.parent) tray.parent.localToWorld(lampWorld.value); });

  if (spec.kind === 'dressed') {
    const [name, opts] = spec.surface;
    const box = new THREE.BoxGeometry(ctx.W - 0.004, ctx.H - 0.004, ctx.D, 1, 1, 1);
    const P = positionLocal, n = normalLocal;
    let s = SURFACES[name]({ st: planarST(P, n), P, n, size: { w: ctx.W, h: ctx.H, d: ctx.D } }, opts);
    if (spec.damage) {
      ctx.holes = Array.from({ length: spec.damage.holes ?? 3 }, () => uniform(new THREE.Vector4()));
      s = damaged(s, { P, n }, ctx.holes, { tile: opts.tile, ...spec.damage });
    }
    const liner = new THREE.Mesh(box, litMat(ctx, { col: s.col, rough: s.rough, h: s.h, glow: s.glow ?? 1.3, side: THREE.BackSide }));
    liner.position.z = zc - 0.002;
    liner.receiveShadow = true;
    w.add(liner);
    for (const [p, o] of spec.props) PROPS[p](ctx, o);
  } else {
    const [name, opts] = spec.space;
    BEYOND[name](ctx, opts);
    root.userData.lean = ctx.lean ?? null;
  }

  // contact: springs and per-prop handlers, stepped once a frame from the first draw that sees them
  let lastT = -1;
  const t0 = performance.now();
  const props = ctx.props;
  const step = () => {
    const now = (performance.now() - t0) / 1000;
    if (lastT < 0) { lastT = now; return; }
    const dt = Math.min(0.05, now - lastT);
    if (dt < 0.004) return;
    lastT = now;
    for (const p of props) {
      const s = p.spring;
      if (s && (s.a !== 0 || s.v !== 0)) {
        s.v += (-s.k * s.a - s.damp * s.v) * dt; s.a += s.v * dt;
        if (Math.abs(s.a) < 1e-4 && Math.abs(s.v) < 1e-3) s.a = s.v = 0;
        s.obj.rotation[s.axis] = s.base + s.a;
      }
      if (p.step) p.step(dt);
    }
  };
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  if (meshes.length) meshes[0].onBeforeRender = step;

  const tmp = new THREE.Vector3();
  const hits = {};
  const api = {
    kind: spec.kind,
    /** The props a horror can reach: { name, p (horror units, the prop's centre), r (reach) }. */
    props: props.map(({ name, p, r }) => ({ name, p, r })),
    /**
     * Press on whatever is near p (horror units) this frame. pressure 0..1; r is the pressing part's
     * radius, so a part's centre can be passed. Call it every frame the contact lasts: each prop answers
     * at most every 0.3 s (water every 0.25 s), so held contact reads as knocks, not a buzz.
     */
    touch(p, pressure = 1, r = 0) {
      if (!(pressure > 0)) return;
      const now = time.value ?? performance.now() / 1000;
      for (const pr of props) {
        const dist = Math.max(0, tmp.copy(p).distanceTo(pr.p) - r);
        if (pr.name === 'water') {
          if (pr.onTouch(p, pressure, now, r) !== false) hits.water = (hits.water || 0) + 1;
          continue;
        }
        const wall = performance.now() / 1000;
        if (dist >= pr.r || wall - (pr.last ?? -1) < 0.3) continue;
        pr.last = wall;
        hits[pr.name] = (hits[pr.name] || 0) + 1;
        const k = pressure * (1 - dist / pr.r);
        if (pr.onTouch) pr.onTouch(p, k, now);
        if (pr.spring) pr.spring.v += k * pr.spring.gain * (p.x < pr.p.x ? 1 : -1);
      }
    },
    /** How many touches each prop has answered so far, by name (for checks). */
    hits,
    /** The prop called name, or null. */
    prop(name) { return api.props.find((x) => x.name === name) || null; },
    /** Water level in horror units (y), or null if the room is dry. */
    waterLevel: props.find((x) => x.name === 'water')?.level ?? null,
    /** Water held behind glass (props.water `glass`): the pane's z and the top of its frame, horror units; else null. */
    tank: props.find((x) => x.name === 'water')?.tank ?? null,
    /**
     * The back wall broken through (spec.damage), or null. set(i, x, y, r, crack) in horror units:
     * hole i's centre on the back wall, its radius (0 for none) and how far its cracks run beyond it.
     * The horror sets every hole every frame from its own clock, so the damage replays with it.
     */
    damage: ctx.holes ? {
      count: ctx.holes.length,
      set(i, x, y, r, crack) { ctx.holes[i]?.value.set(x * d.scale, y * d.scale, r * d.scale, crack * d.scale); },
    } : null,
  };

  root.userData.interior = api; // for checks: scene.getObjectByName('interior-N').userData.interior

  function mount() {
    if (root.parent !== d.anchor) d.anchor.add(root);
    // dressed: the liner is the room; beyond: the space is drawn over the walls and through the back
    tray.visible = false;
  }
  return { root, api, mount };
}
