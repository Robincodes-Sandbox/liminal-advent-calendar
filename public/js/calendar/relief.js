/* Surface relief for the calendar: parallax occlusion mapping over a procedural height field, the
 * normal taken from the same field, and the field's own shadows cast towards the key light and the
 * pointer lamp, so a raised rust scab shades the plate beside it and the shade swings as the lamp
 * moves.
 *
 * Surface coordinates are in metres, so the tangent frame comes from screen derivatives (no
 * tangents in the geometry). The height field is cheap to evaluate many times because its slow
 * parts, the noise that shapes rust and paint, are evaluated once per pixel and carried to nearby
 * points by their gradient (linearField); only the fine detail (rivets, blisters, pits, grain
 * lines, seams) is worked out at every step.
 *
 * The shadows are applied per light inside the lighting model, so they dim only the direct light
 * of a light tagged `userData.reliefShadow`; ambient and the other lights are left alone. */
import * as THREE from 'three/webgpu';
import {
  Fn, Loop, If, Break, float, vec2, vec3, dot, max, min, abs, length, cross, mix, smoothstep, clamp, select,
  positionView, normalViewGeometry, faceDirection, uniform, hash, floor, fract, ceil,
  interleavedGradientNoise, screenCoordinate, frameId,
} from 'three/tsl';

/** Steps per tier. Low keeps the normal from the height field but neither marches. */
const STEPS = { ultra: [20, 14], high: [14, 10], medium: [8, 6], low: [0, 0] };
const pomSteps = uniform(14), shadowSteps = uniform(10);
let tierNow = 'high';
/** The step counts, for measuring and debugging from the console. */
export const reliefSteps = { pom: pomSteps, shadow: shadowSteps };
export function setReliefTier(name) {
  if (name === tierNow || !STEPS[name]) return;
  tierNow = name;
  [pomSteps.value, shadowSteps.value] = STEPS[name];
}

/** Guard a divisor away from zero, keeping its sign. */
const safe = (x, e) => select(x.lessThan(0), min(x, -e), max(x, e));

/** Clamp a vec2's length. */
const clampLen = (v, m) => v.mul(min(float(1), float(m).div(length(v).max(1e-6))));

/**
 * A slow scalar field f, evaluated once at p (vec2, surface metres) and extended to nearby points
 * by its gradient, solved from the screen derivatives of f and p. Returns q => value at q.
 */
export function linearField(f, p) {
  const f0 = f.toVar();
  const fx = f0.dFdx(), fy = f0.dFdy();
  const ux = p.x.dFdx(), uy = p.x.dFdy(), vx = p.y.dFdx(), vy = p.y.dFdy();
  const det = safe(ux.mul(vy).sub(vx.mul(uy)), 1e-12);
  const g = clampLen(vec2(fx.mul(vy).sub(vx.mul(fy)), ux.mul(fy).sub(uy.mul(fx))).div(det), 40).toVar();
  return (q) => f0.add(dot(g, q.sub(p)));
}

/** A hash per cell of a grid, 0..1. Cells are offset so their ids stay positive. */
export const cellHash = (cell, salt) => hash(cell.x.add(512).mul(1024).add(cell.y.add(512)).add(float(salt).mul(1048576)));

/**
 * Round bumps on a jittered grid: one per cell at most, so one cell is read per evaluation.
 * Returns the dome height 0..1 at q. pitch in metres, r0..r1 radius range, keep: the share of
 * cells that have one.
 */
export function cellDomes(q, pitch, r0, r1, keep, salt) {
  const g = q.div(pitch), cell = floor(g), f = fract(g).sub(0.5);
  const s = float(salt);
  const h1 = cellHash(cell, s), h2 = cellHash(cell, s.add(1)), h3 = cellHash(cell, s.add(2));
  const rad = mix(float(r0), float(r1), h3);
  const room = float(0.5).sub(rad.div(pitch)).max(0);
  const c = vec2(h1, h2).sub(0.5).mul(2).mul(room);
  const d = length(f.sub(c)).mul(pitch).div(rad);
  const dome = float(1).sub(d.mul(d)).max(0).sqrt();
  return dome.mul(select(cellHash(cell, s.add(3)).lessThan(keep), float(1), float(0)));
}

/**
 * Build the relief for one material.
 *   p: vec2 node, the surface position in metres (it must vary across the surface in both axes)
 *   depth: relief depth in metres (float or node)
 *   height: q => 0..1 at q, 1 the top of the relief
 * Returns { q (the parallaxed position), depth01, normal, shadow(L), valid }.
 */
export function makeRelief({ p, depth, height }) {
  const pv = p.toVar();
  const Ng = normalViewGeometry.mul(faceDirection).normalize().toVar();
  const P = positionView;
  const sx = P.dFdx(), sy = P.dFdy();
  const r1 = sy.cross(Ng), r2 = Ng.cross(sx);
  const det = safe(dot(sx, r1), 1e-14);
  const gradU = r1.mul(pv.x.dFdx()).add(r2.mul(pv.x.dFdy())).div(det).toVar();
  const gradV = r1.mul(pv.y.dFdx()).add(r2.mul(pv.y.dFdy())).div(det).toVar();
  // 1 where the mapping spans the surface in metres, falling to 0 where it degenerates (a face
  // the coordinates run along edge-on), so relief never smears there
  const span = length(cross(gradU, gradV));
  const valid = smoothstep(0.3, 0.7, span).mul(float(1).sub(smoothstep(2.5, 5, span))).toVar();
  const D = float(depth).mul(valid).toVar();
  const V = P.negate().normalize();
  // metres per pixel here: the marches take about one step per pixel the ray crosses, so the relief
  // costs little at a distance and spends its steps up close
  const px = max(length(sx), length(sy)).max(1e-5).toVar();
  const stepsFor = (metres, lo, hi) => clamp(ceil(metres.div(px).mul(0.8)), float(lo).min(hi), hi);

  const hit = Fn(() => {
    const vn = max(dot(V, Ng), 0.22);
    // surface metres moved per unit of depth (0 top to 1 bottom) along the view ray
    const shift = clampLen(vec2(dot(gradU, V), dot(gradV, V)).negate().div(vn).mul(D), 0.12);
    const n = stepsFor(length(shift), 3, pomSteps).toVar();
    const stepF = float(1).div(n.max(1));
    const q = pv.toVar(), cur = float(0).toVar(), dm = float(1).sub(height(pv)).toVar();
    const pq = pv.toVar(), pc = float(0).toVar(), pd = dm.toVar();
    Loop(n.toInt(), () => {
      If(cur.greaterThanEqual(dm), () => { Break(); });
      pq.assign(q); pc.assign(cur); pd.assign(dm);
      cur.addAssign(stepF);
      q.assign(pv.add(shift.mul(cur)));
      dm.assign(float(1).sub(height(q)));
    });
    // secant between the last step above the surface and the first below it
    const a = dm.sub(cur), b = pd.sub(pc);
    const w = clamp(a.div(safe(a.sub(b), 1e-5)), 0, 1);
    const crossed = cur.greaterThanEqual(dm).and(pomSteps.greaterThan(0));
    const qf = select(crossed, mix(q, pq, w), q);
    const cf = select(crossed, mix(cur, pc, w), cur);
    return vec3(qf, cf);
  })().toVar();

  const q = hit.xy;
  const e = 0.0025;
  const h0 = height(q), hx = height(q.add(vec2(e, 0))), hy = height(q.add(vec2(0, e)));
  const dhu = hx.sub(h0).div(e).mul(D), dhv = hy.sub(h0).div(e).mul(D);
  const normal = Ng.sub(gradU.mul(dhu)).sub(gradV.mul(dhv)).normalize();

  /** Visibility of light direction L (view space, unit) from the parallaxed point: 0 shadowed.
   *  `on` (bool node) skips the march where the light contributes nothing. */
  function shadow(L, on = null) {
    return Fn(() => {
      const ln = dot(L, Ng);
      const shiftL = clampLen(vec2(dot(gradU, L), dot(gradV, L)).div(ln.max(0.1)).mul(D), 0.14);
      const d0 = hit.z;
      const occ = float(0).toVar();
      const n = stepsFor(length(shiftL).mul(d0), 2, shadowSteps).toVar();
      const go = ln.greaterThan(0).and(d0.greaterThan(0.01));
      If(on ? go.and(on) : go, () => {
        const inv = float(1).div(n.max(1));
        // a per-pixel, per-frame offset along the ray; the temporal AA averages the steps away
        const j = interleavedGradientNoise(screenCoordinate.xy.add(float(frameId.mod(16)).mul(5.588)));
        Loop(n.toInt(), ({ i }) => {
          const s = float(i).add(j).mul(inv);
          const rise = d0.mul(s);
          const surf = float(1).sub(height(q.add(shiftL.mul(rise))));
          // how far the surface stands above the ray, the near occluders counting most
          occ.assign(max(occ, d0.sub(rise).sub(surf).mul(float(1).sub(s.mul(0.5)))));
        });
      });
      const vis = float(1).sub(smoothstep(0.0, 0.09, occ));
      return mix(float(1), vis, valid.mul(smoothstep(0.0, 0.05, ln)));
    })();
  }

  return { q, depth01: hit.z, normal, shadow, valid };
}

/** The physical lighting model, with each tagged light's direct light dimmed by the relief shadow. */
class ReliefLightingModel extends THREE.PhysicalLightingModel {
  constructor(relief) { super(); this.relief = relief; }
  direct(data, builder) {
    const light = data.lightNode && data.lightNode.light;
    if (light && light.userData.reliefShadow && this.relief) {
      const c = data.lightColor, lit = max(c.r, max(c.g, c.b)).greaterThan(0.002);
      data = { ...data, lightColor: c.mul(this.relief.shadow(data.lightDirection, lit)) };
    }
    super.direct(data, builder);
  }
}

/** A standard node material whose lighting knows about its relief (set `.relief` before use). */
export class ReliefMaterial extends THREE.MeshStandardNodeMaterial {
  constructor(params) { super(params); this.relief = null; }
  setupLightingModel() { return new ReliefLightingModel(this.relief); }
}
