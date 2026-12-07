/* The kit every horror is built with. One kit per opened door: its materials share the door's
 * uniforms, so the lifecycle can grey a horror out and dissolve its transient parts without the
 * horror doing anything. See docs/HORROR-CONTRACT.md for the rules a horror module follows. */
import * as THREE from 'three/webgpu';
import {
  uniform, color, vec3, mix, float, luminance, smoothstep, positionLocal, mx_noise_float, uv, fract, step,
  max, length, attribute,
} from 'three/tsl';
import * as motion from './motion.js';
import { chosen } from '../entities/decisions.js';

/* The house motion language (docs/MOTION.md): every horror and the doors move with it. */
export { motion };

/* The solarise.dev diagram palette (sol-sep-26/lib/diagrams/theme.mjs), plus purple from sol.css. */
export const PALETTE = {
  ink: '#1A1C24', slate: '#3A3D49', red: '#C4513A', redDark: '#A93F2C', blue: '#2E5C8A',
  green: '#3E8A6C', greenDark: '#357D61', amber: '#D9963A', purple: '#6855A8', wash: '#E7E0D2',
  laneFloor: '#D9D0BD', grid: '#DCD3C2', grey: '#A3A09A', paper: '#FFFFFF', bone: '#EFE8DA',
};

const hex = (h) => new THREE.Color(h);
/** A lighter tint of a palette colour, k from 0 (as is) to 1 (white). */
export const tint = (h, k) => '#' + hex(h).lerp(new THREE.Color('#ffffff'), k).getHexString();
/** A darker shade, k from 0 (as is) to 1 (black). */
export const shade = (h, k) => '#' + hex(h).lerp(new THREE.Color('#000000'), k).getHexString();
/** Mix two palette colours. */
export const blend = (a, b, k) => '#' + hex(a).lerp(hex(b), k).getHexString();

/* Easing and small maths, all pure. */
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = {
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  outBack: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
};

/** A seeded random source (mulberry32), so a horror looks the same every time it is opened. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  return next;
}

/** Smooth 1D value noise for CPU-side motion (wobble, drift). Deterministic in x. */
export function noise1(x, seed = 0) {
  const h = (n) => { const s = Math.sin((n + seed * 57.13) * 127.1) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u) * 2 - 1;
}

/* Prints: a faint pattern on a surface, the diagrams' way of giving a face a texture
 * (rows, dots, grid, hatch). Drawn in UV space, scaled by `scale` repeats across the UV range. */
function printMask(kind, scale) {
  const p = uv().mul(scale);
  const f = fract(p);
  if (kind === 'dots') return float(1).sub(smoothstep(0.16, 0.2, length(f.sub(0.5))));
  if (kind === 'rows') return step(0.35, f.y).mul(step(f.y, 0.62));
  if (kind === 'grid') return max(step(f.x, 0.07), step(f.y, 0.07));
  if (kind === 'hatch') { const d = fract(p.x.add(p.y)); return step(d, 0.18); }
  throw new Error(`no print called "${kind}"; there are dots, rows, grid, hatch`);
}

/**
 * Make the kit for one door.
 * @param {object} o
 * @param {number} o.day       the door's day, 1 to 24
 * @param {{w:number,h:number,d:number}} o.cavity  the cavity in horror units (see the contract)
 * @param {{x0:number,x1:number,z0:number,z1:number}} [o.fold]  the door's boards, live (doors.js)
 * @param {(p:{x:number,y:number,z:number}, pressure:number) => void} [o.touch]  the director's handler for
 *        a horror pressing on the boards (docs/HORROR-CONTRACT.md, "Touching the door")
 * @param {(name:string, o:object) => void} [o.cue]  the director's handler for a sound cue (contract, "Sound")
 * @param {() => object[]} [o.neighbours]  the doors round this one, in its horror units (contract, "Neighbours")
 * @param {() => object} [o.face]  the calendar's front face as this door sees it, in its horror units:
 *        {x0, x1, y0, y1, r} (docs/ENTITY-SYSTEM.md, "The face"); null in the motion lab
 * @param {() => object} [o.camera]  the camera as this door sees it, in its horror units: {position, target,
 *        fov, aspect} (docs/ENTITY-SYSTEM.md, "Staging"); null outside the calendar and the lab
 * @param {() => object} [o.calendar]  the calendar's whole box in this door's horror units: {x0, x1, y0, y1, z0, z1}
 *        (docs/ENTITY-SYSTEM.md, "Staging"); null outside the calendar
 */
export function makeKit({ day, cavity, fold = null, touch = null, cue = null, neighbours = null, camera = null, isView = null, face = null, calendar = null }) {
  const u = {
    grey: uniform(0),      // 0 alive, 1 greyed static form; the lifecycle drives it
    dissolve: uniform(0),  // 0 to 1: transient parts are eaten away; the lifecycle drives it
    time: uniform(0),      // seconds since the door opened, for shader-side motion
  };
  const materials = [];

  /** Grey a colour node by the door's grey uniform: desaturate, lift towards a cool mid grey. */
  const greyed = (c) => {
    const l = luminance(c);
    const g = vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39));
    return mix(c, g, u.grey);
  };

  /**
   * A material. Flat colour, matte, lit by the scene. Options:
   *  rough (0.88), metal (0), emissive (0: a glow strength, lit in the door's own colour or `glow`),
   *  glow (colour of the emission), print ('dots'|'rows'|'grid'|'hatch'), printScale (8),
   *  transient (false: true means it dissolves away as the horror settles into its static form),
   *  side ('front'|'double'), flat (false: true for faceted flat shading),
   *  opacity (1: below 1 makes it transparent, e.g. a membrane),
   *  paint (null: a function from the flat colour node to the surface's own colour node, for veins, mottling
   *  or a second face; it is applied before the grey, so the static form greys like any other).
   */
  function mat(hexColour, opts = {}) {
    const {
      rough = 0.88, metal = 0, emissive = 0, glow = hexColour, print = null, printScale = 8,
      transient = false, side = 'front', flat = false, opacity = 1, under = null, paint = null,
    } = opts;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: rough, metalness: metal, flatShading: flat });
    let base = color(hexColour);
    if (print) {
      const dark = hex(hexColour).getHSL({}).l < 0.45;
      const k = printMask(print, printScale);
      base = dark ? mix(base, vec3(1), k.mul(0.16)) : mix(base, vec3(0), k.mul(0.085));
    }
    // a second flat colour for the side a tube marks as its underside (tube option `under`)
    if (under) base = mix(base, color(under), attribute('under', 'float'));
    if (paint) base = paint(base);
    m.colorNode = greyed(base);
    if (emissive > 0) {
      // Glow fades as the horror greys, so a static form never lights its neighbours.
      m.emissiveNode = color(glow).mul(float(emissive).mul(float(1).sub(u.grey)));
    }
    if (transient) {
      // Eaten away by noise as `dissolve` rises, with a thin hot rim at the edge.
      const n = mx_noise_float(positionLocal.mul(6.0)).mul(0.5).add(0.5);
      const cut = u.dissolve.mul(1.08);
      m.maskNode = n.greaterThan(cut);
      const rim = float(1).sub(smoothstep(0.0, 0.06, n.sub(cut))).mul(step(0.001, u.dissolve));
      const prev = m.emissiveNode || vec3(0);
      m.emissiveNode = prev.add(color(PALETTE.amber).mul(rim.mul(2.4)));
    }
    if (side === 'double') m.side = THREE.DoubleSide;
    if (opacity < 1) { m.transparent = true; m.opacity = opacity; m.depthWrite = false; }
    materials.push(m);
    return m;
  }

  /** A mesh that casts and receives shadows. */
  function mesh(geometry, material) {
    const x = new THREE.Mesh(geometry, material);
    x.castShadow = true; x.receiveShadow = true;
    return x;
  }

  /** An instanced mesh that casts and receives shadows; set matrices with setMatrixAt. */
  function instanced(geometry, material, count) {
    const x = new THREE.InstancedMesh(geometry, material, count);
    x.castShadow = true; x.receiveShadow = true;
    x.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return x;
  }


  /**
   * A tube that bends: tentacles, drips, tendrils, roots. Build it once, then call
   * `setPoints(points)` every frame with a few control points (Vector3s, root first); it runs a
   * Catmull-Rom curve through them and rewrites the vertices in place, with parallel-transport
   * frames so it never twists. `radius(u)` gives the radius along it, u = 0 at the root, 1 at the tip.
   * After setPoints, `frameAt(u)` returns {p, t, n, b, r}: point, tangent, normal, binormal, radius,
   * for hanging suckers, spines or eyes on the surface.
   */
  function tube(material, { segments = 40, radial = 10, radius = (s) => 0.06 * (1 - s) + 0.008, crease = 0, under = false } = {}) {
    const rows = segments + 1, cols = radial + 1;
    const pos = new Float32Array(rows * cols * 3), nor = new Float32Array(rows * cols * 3), uvs = new Float32Array(rows * cols * 2);
    const index = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      uvs[(i * cols + j) * 2] = i / segments; uvs[(i * cols + j) * 2 + 1] = j / radial;
      if (i < segments && j < radial) {
        const a = i * cols + j, b = a + cols;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex(index);
    // `under`: a 0..1 per vertex, 1 on the side facing m.under[ring] (a direction per ring the caller sets),
    // read by a material made with the `under` option, so an arm can be pale beneath and dark on top
    const und = under ? new Float32Array(rows * cols) : null;
    if (und) g.setAttribute('under', new THREE.BufferAttribute(und, 1).setUsage(THREE.DynamicDrawUsage));
    const m = mesh(g, material);
    m.frustumCulled = false;
    if (und) m.under = Array.from({ length: rows }, () => new THREE.Vector3(0, 0, -1));
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)], false, 'centripetal');
    const P = [], T = [], N = [], B = [], R = [];
    for (let i = 0; i < rows; i++) { P.push(new THREE.Vector3()); T.push(new THREE.Vector3()); N.push(new THREE.Vector3()); B.push(new THREE.Vector3()); R.push(radius(i / segments)); }
    const tmp = new THREE.Vector3(), q = new THREE.Quaternion(), K = new THREE.Vector3();
    // the radius down the tube can change every frame (an arm thinning as it stretches)
    m.setRadius = (fn) => { for (let i = 0; i < rows; i++) R[i] = fn(i / segments); };
    m.setPoints = (points) => {
      curve.points = points;
      for (let i = 0; i < rows; i++) curve.getPoint(i / segments, P[i]);
      for (let i = 0; i < rows; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(segments, i + 1)];
        T[i].subVectors(b, a); if (T[i].lengthSq() < 1e-12) T[i].set(0, 0, 1); T[i].normalize();
      }
      // first normal: anything perpendicular to the first tangent, then carried along
      tmp.set(0, 1, 0); if (Math.abs(T[0].dot(tmp)) > 0.9) tmp.set(1, 0, 0);
      N[0].crossVectors(T[0], tmp).normalize(); B[0].crossVectors(T[0], N[0]);
      for (let i = 1; i < rows; i++) {
        q.setFromUnitVectors(T[i - 1], T[i]);
        N[i].copy(N[i - 1]).applyQuaternion(q); B[i].crossVectors(T[i], N[i]).normalize();
      }
      for (let i = 0; i < rows; i++) {
        // `crease`: skin bunches into rings on the inside of a bend and stretches thinner on the outside
        let bend = 0;
        if (crease > 0) {
          K.subVectors(T[Math.min(segments, i + 1)], T[Math.max(0, i - 1)]);
          bend = Math.min(1, K.length() / 0.3); if (bend > 1e-4) K.normalize();
        }
        const ring = 0.5 + 0.5 * Math.cos(i * 1.9), dring = -Math.sin(i * 1.9);
        for (let j = 0; j < cols; j++) {
          const ang = (j / radial) * Math.PI * 2, c = Math.cos(ang), s2 = Math.sin(ang), k = (i * cols + j) * 3;
          let nx = N[i].x * c + B[i].x * s2, ny = N[i].y * c + B[i].y * s2, nz = N[i].z * c + B[i].z * s2;
          let r = R[i], tilt = 0;
          if (bend > 1e-4) {
            const d = nx * K.x + ny * K.y + nz * K.z, inside = Math.max(0, d) * bend;
            r *= 1 + crease * (inside * ring - 0.5 * Math.max(0, -d) * bend);
            tilt = crease * inside * dring * 1.5;
          }
          pos[k] = P[i].x + nx * r; pos[k + 1] = P[i].y + ny * r; pos[k + 2] = P[i].z + nz * r;
          nx -= T[i].x * tilt; ny -= T[i].y * tilt; nz -= T[i].z * tilt;
          const nl = Math.hypot(nx, ny, nz) || 1;
          nor[k] = nx / nl; nor[k + 1] = ny / nl; nor[k + 2] = nz / nl;
          if (und) { const U = m.underFn ? m.underFn(T[i], i / segments, m.under[i]) : m.under[i], dd = (nx * U.x + ny * U.y + nz * U.z) / nl; und[i * cols + j] = dd > 0.25 ? 1 : dd > 0.05 ? (dd - 0.05) / 0.2 : 0; }
        }
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
      if (und) g.attributes.under.needsUpdate = true;
    };
    m.frameAt = (u) => {
      const i = Math.round(clamp01(u) * segments);
      return { p: P[i], t: T[i], n: N[i], b: B[i], r: R[i] };
    };
    return m;
  }


  /* Keep a point (a tube control point, a part's centre) of radius r off every solid surface: the
   * cavity walls and back, the calendar's front face outside the opening, the lip of the opening, and
   * the door's boards where they are right now (they fold inward and stack against the left of the
   * opening; `fold` is their bounding box in horror units, kept current by the director). Edges and
   * corners are kept at a rounded distance r, so a tube whose control points all pass through here
   * bends round the lip and the stack instead of cutting the corner. Moves v in place and returns it.
   * Call it on every point you pose while the horror can reach those surfaces.
   * `through`: open neighbouring doors (kit.neighbours() entries with open true) whose openings a point
   * may go into; inside one's opening it is kept in that door's cavity and off its folded boards instead. */
  function keepOut(v, r = 0, press = 0, through = null) {
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    if (through && v.z < r) for (const n of through) if (Math.abs(v.x - n.x) < n.w / 2 && Math.abs(v.y - n.y) < n.h / 2) return keepIn(v, r, n);
    let pushed = 0;
    for (let pass = 0; pass < 2; pass++) {
      if (v.z < 0) {
        // behind the face: only the cavity is open
        const fx = Math.max(0, w2 - r), fy = Math.max(0, h2 - r);
        v.x = Math.max(-fx, Math.min(fx, v.x));
        v.y = Math.max(-fy, Math.min(fy, v.y));
        v.z = Math.max(v.z, -cavity.d + r);
      } else if (v.z < r) {
        const ex = Math.abs(v.x) - w2, ey = Math.abs(v.y) - h2;
        if (ex >= 0 || ey >= 0) v.z = r;          // over the face: rest on it, never sink into it
        else {
          // just in front of the opening: keep r from the lip's edge, round it rather than through it
          const e = Math.max(ex, ey), dist = Math.hypot(e, v.z);
          if (dist < r) {
            const k = dist > 1e-6 ? r / dist : 0, ne = dist > 1e-6 ? e * k : -r, nz = v.z * k;
            if (ex >= ey) v.x = Math.sign(v.x || 1) * (w2 + ne); else v.y = Math.sign(v.y || 1) * (h2 + ne);
            v.z = nz;
          }
        }
      }
      // the folded boards: out of their box, rounding its edges, never into the left wall
      if (fold && Math.abs(v.y) <= h2 + r) {
        const cx = Math.max(fold.x0, Math.min(fold.x1, v.x)), cz = Math.max(fold.z0, Math.min(fold.z1, v.z));
        const dx = v.x - cx, dz = v.z - cz, dd = Math.hypot(dx, dz);
        if (dd >= 1e-6 && dd < r) { pushed = Math.max(pushed, r - dd); v.x = cx + (dx / dd) * r; v.z = cz + (dz / dd) * r; }
        else if (dd < 1e-6) {
          const right = fold.x1 + r - v.x, deeper = v.z - (fold.z0 - r), front = fold.z1 + r - v.z;
          if (right <= deeper && right <= front) { pushed = Math.max(pushed, right); v.x = fold.x1 + r; }
          else if (deeper <= front && fold.z0 - r > -cavity.d + r) { pushed = Math.max(pushed, deeper); v.z = fold.z0 - r; }
          else { pushed = Math.max(pushed, front); v.z = fold.z1 + r; }
        }
      }
    }
    // pressing on the boards: they give (kit.touch), harder the further the part was pushed back
    if (press > 0 && pushed > 0) kitApi.touch(v, Math.min(1, press * (0.35 + pushed / Math.max(0.01, r))));
    return v;
  }

  /* True when nothing inside a ball (centre c, radius R) can touch a solid: keepOut would leave every point
   * of radius r in it where it is, provided R covers the point's own r as well (R = reach + r). Wholly in
   * front of the face, or wholly inside the opening's prism; and clear of the folded boards either way. A
   * broad test only, conservative: false does not mean anything touches. It lets a caller skip keepOut and
   * keepOutChain for a frame in which the part is well away from the calendar. */
  function clear(c, R) {
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const front = c.z - R >= 0;
    if (!front && !(Math.abs(c.x) + R <= w2 && Math.abs(c.y) + R <= h2 && c.z - R >= -cavity.d)) return false;
    if (!fold || Math.abs(c.y) - R > h2) return true;
    const dx = Math.max(fold.x0 - c.x, 0, c.x - fold.x1), dz = Math.max(fold.z0 - c.z, 0, c.z - fold.z1);
    return dx * dx + dz * dz >= R * R;
  }

  /* keepOut for a chain of points (a strand, a rope's rows): each point, then the middle of each link, so a
   * chain whose points are all clear still cannot cut the sill's corner between two of them. A link whose
   * middle is inside a solid moves both its ends by the middle's push (twice it when one end is pinned) and
   * keeps them out again; a few passes settle links that are short against the corner. Points before
   * `from` are pinned (a root on the body) and never moved. r: a number, an array, or a function of i.
   * Moves P in place and returns it; compare against your own copy to write what moved back into springs.
   * `through`: open neighbours, passed on to keepOut, for a chain that reaches into another door's room. */
  const chainMid = new THREE.Vector3(), chainWas = new THREE.Vector3();
  function keepOutChain(P, r = 0, n = P.length, { from = 1, passes = 3, press = 0, through = null } = {}) {
    const rad = typeof r === 'function' ? r : Array.isArray(r) || ArrayBuffer.isView(r) ? (i) => r[i] : () => r;
    for (let i = from; i < n; i++) keepOut(P[i], rad(i), press, through);
    for (let pass = 0; pass < passes; pass++) {
      let moved = false;
      for (let i = Math.max(1, from); i < n; i++) {
        chainMid.addVectors(P[i - 1], P[i]).multiplyScalar(0.5);
        chainWas.copy(chainMid);
        keepOut(chainMid, (rad(i - 1) + rad(i)) / 2, 0, through);
        chainMid.sub(chainWas);
        if (chainMid.lengthSq() < 1e-12) continue;
        moved = true;
        if (i - 1 >= from) keepOut(P[i - 1].add(chainMid), rad(i - 1), 0, through); else chainMid.multiplyScalar(2);
        keepOut(P[i].add(chainMid), rad(i), 0, through);
      }
      if (!moved) break;
    }
    return P;
  }

  /** keepOut inside a neighbouring door's opening n: its walls and back, its folded boards. */
  function keepIn(v, r, n) {
    for (let pass = 0; pass < 2; pass++) {
      const fx = Math.max(0, n.w / 2 - r), fy = Math.max(0, n.h / 2 - r);
      v.x = n.x + Math.max(-fx, Math.min(fx, v.x - n.x));
      v.y = n.y + Math.max(-fy, Math.min(fy, v.y - n.y));
      v.z = Math.max(v.z, -n.d + r);
      const f = n.fold;
      if (f && f.x1 > f.x0) {
        const cx = Math.max(f.x0, Math.min(f.x1, v.x)), cz = Math.max(f.z0, Math.min(f.z1, v.z));
        const dx = v.x - cx, dz = v.z - cz, dd = Math.hypot(dx, dz);
        if (dd >= 1e-6 && dd < r) { v.x = cx + (dx / dd) * r; v.z = cz + (dz / dd) * r; }
        else if (dd < 1e-6) v.x = f.x1 + r;
      }
    }
    return v;
  }

  /**
   * Attention that follows a target the way the contract asks: on waking it holds its stare for
   * `hold` seconds, then re-aims most of the way in one quick eased move (D122.follow; the alternative is a cut in a few held steps), then follows
   * slowly and evenly, never overshooting. `update(yaw, pitch, s)` takes the wanted angles and the
   * look state ({wake, dt, t}); returns {yaw, pitch}, scaled to nothing as wake falls back to 0.
   */
  function follow({ hold = 0.45, cut = 0.7, rate = 1.1, steps = 3, stepTime = 0.1 } = {}) {
    const st = { yaw: 0, pitch: 0, cutFrom: null, out: { yaw: 0, pitch: 0 } };
    const smoothAim = chosen('D122.follow');
    st.update = (yaw, pitch, s) => {
      if (s.t <= s.dt + 1e-6 || s.t < hold) { st.yaw = 0; st.pitch = 0; st.cutFrom = null; }
      if (s.t >= hold && st.cutFrom === null) st.cutFrom = { t: s.t, yaw: st.yaw, pitch: st.pitch };
      if (st.cutFrom) {
        /* D122.follow: the re-aim is one eased move over the same time; the alternative is the cut in held steps. */
        const u = clamp01((s.t - st.cutFrom.t) / stepTime);
        const k = smoothAim ? u * u * (3 - 2 * u) : Math.min(1, Math.floor(u * steps + 1e-6) / steps);
        if (k < 1) {
          st.yaw = st.cutFrom.yaw + (yaw - st.cutFrom.yaw) * cut * k;
          st.pitch = st.cutFrom.pitch + (pitch - st.cutFrom.pitch) * cut * k;
        } else {
          const a = 1 - Math.exp(-s.dt * rate);
          st.yaw += (yaw - st.yaw) * a; st.pitch += (pitch - st.pitch) * a;
        }
      }
      const amp = clamp01(s.wake / 0.35);
      st.out.yaw = st.yaw * amp; st.out.pitch = st.pitch * amp;
      return st.out;
    };
    return st;
  }

  function dispose(root) {
    root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    for (const m of materials) m.dispose();
  }

  /* A part pressing on the door's boards this frame (docs/HORROR-CONTRACT.md, "Touching the door"). The
   * director supplies the handler; until it does, or for a door without boards, it does nothing. Call it as
   * kit.touch(...) at the time, not destructured at build, so a handler set later is used. */
  const kitApi = {
    THREE, PALETTE, tint, shade, blend, ease, smooth, clamp01, lerp, rng, noise1, motion,
    day, cavity, fold, uniforms: u, mat, mesh, instanced, tube, keepOut, keepOutChain, clear, follow, dispose,
    /* The doors round this one (docs/HORROR-CONTRACT.md, "Neighbours"): [{day, x, y, w, h, d, open, fold}],
     * the opening's centre and size and the cavity's depth in this door's horror units, whether it stands
     * open now, and its folded boards' box (or null). Empty outside the calendar (the motion lab). */
    neighbours: () => (neighbours ? neighbours() : []),
    /* The camera in this door's horror units, read now ({position, target, fov, aspect}), or null. For an
     * entity that leaves its room (docs/ENTITY-SYSTEM.md, "Staging"); the object is reused, copy what you keep. */
    camera: () => (camera ? camera() : null),
    /* Is this the camera the viewer looks through? A mesh's onBeforeRender also runs for every shadow pass,
     * and a spot light's shadow camera is a perspective camera too: anything that reads the viewer's position
     * there must ask this first, or it aims at the lighthouse beam on the frames its shadow map is redrawn. */
    isView: (c) => (isView ? isView(c) : true),
    /* The calendar's front face in this door's horror units ({x0, x1, y0, y1, r}: the panel's outline, z = 0,
     * r its corner radius), or null outside the calendar. For anything drawn on the face round the opening
     * (docs/ENTITY-SYSTEM.md, "The face"), so it stops at the panel's edge. */
    face: () => (face ? face() : null),
    /* The calendar's outer box in this door's horror units ({x0, x1, y0, y1, z0, z1}: its sides, top and bottom
     * edges, back and the front of its face), or null outside the calendar. Beyond it there is nothing solid:
     * an entity may rise past the top edge or behind the back (docs/ENTITY-SYSTEM.md, "Staging"). */
    calendar: () => (calendar ? calendar() : null),
    touch: (p, pressure) => { if (kitApi.onTouch && pressure > 0) kitApi.onTouch(p, Math.min(1, pressure)); },
    onTouch: touch,
    /* A sound cue at a moment of motion (docs/HORROR-CONTRACT.md, "Sound"): kit.cue('tick', {p, strength, bulk}).
     * A no-op while sound is off; o.p is read at once and never kept. */
    cue: (name, o) => { if (kitApi.onCue) kitApi.onCue(name, o || {}); },
    onCue: cue,
  };
  return kitApi;
}
