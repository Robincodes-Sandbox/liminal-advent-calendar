/* The kit every horror is built with. One kit per opened door: its materials share the door's
 * uniforms, so the lifecycle can grey a horror out and dissolve its transient parts without the
 * horror doing anything. See docs/HORROR-CONTRACT.md for the rules a horror module follows. */
import * as THREE from 'three/webgpu';
import {
  uniform, color, vec3, mix, float, luminance, smoothstep, positionLocal, mx_noise_float, uv, fract, step,
  max, length,
} from 'three/tsl';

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
 */
/** How far an open door swings (radians) and how thick it is, in horror units of a 1 x 1 door. */
export const OPEN_ANGLE = 1.95;
const DOOR_T = 0.1;

export function makeKit({ day, cavity }) {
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
   *  opacity (1: below 1 makes it transparent, e.g. a membrane).
   */
  function mat(hexColour, opts = {}) {
    const {
      rough = 0.88, metal = 0, emissive = 0, glow = hexColour, print = null, printScale = 8,
      transient = false, side = 'front', flat = false, opacity = 1,
    } = opts;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: rough, metalness: metal, flatShading: flat });
    let base = color(hexColour);
    if (print) {
      const dark = hex(hexColour).getHSL({}).l < 0.45;
      const k = printMask(print, printScale);
      base = dark ? mix(base, vec3(1), k.mul(0.16)) : mix(base, vec3(0), k.mul(0.085));
    }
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
  function tube(material, { segments = 40, radial = 10, radius = (s) => 0.06 * (1 - s) + 0.008 } = {}) {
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
    const m = mesh(g, material);
    m.frustumCulled = false;
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)], false, 'centripetal');
    const P = [], T = [], N = [], B = [], R = [];
    for (let i = 0; i < rows; i++) { P.push(new THREE.Vector3()); T.push(new THREE.Vector3()); N.push(new THREE.Vector3()); B.push(new THREE.Vector3()); R.push(radius(i / segments)); }
    const tmp = new THREE.Vector3(), q = new THREE.Quaternion();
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
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const ang = (j / radial) * Math.PI * 2, c = Math.cos(ang), s2 = Math.sin(ang), k = (i * cols + j) * 3;
        const nx = N[i].x * c + B[i].x * s2, ny = N[i].y * c + B[i].y * s2, nz = N[i].z * c + B[i].z * s2;
        pos[k] = P[i].x + nx * R[i]; pos[k + 1] = P[i].y + ny * R[i]; pos[k + 2] = P[i].z + nz * R[i];
        nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    };
    m.frameAt = (u) => {
      const i = Math.round(clamp01(u) * segments);
      return { p: P[i], t: T[i], n: N[i], b: B[i], r: R[i] };
    };
    return m;
  }


  /* Keep a point (a tube control point, a part's centre) of radius r off every solid surface: the
   * cavity walls and back, the calendar's front face outside the opening, and the open door leaf
   * (hinged on the left edge, swung out to OPEN_ANGLE). Moves v in place and returns it. Call it
   * on every point you pose while the horror can reach those surfaces. */
  const LEAF = { x: Math.cos(OPEN_ANGLE), z: Math.sin(OPEN_ANGLE) };   // along the open leaf
  const LEAF_N = { x: LEAF.z, z: -LEAF.x };                           // its normal, towards the opening
  function keepOut(v, r = 0) {
    const w2 = cavity.w / 2, h2 = cavity.h / 2;
    const fx = Math.max(0, w2 - r), fy = Math.max(0, h2 - r);
    const inFoot = Math.abs(v.x) <= fx && Math.abs(v.y) <= fy;
    if (v.z < 0) {
      // behind the face: only the cavity is open
      v.x = Math.max(-fx, Math.min(fx, v.x));
      v.y = Math.max(-fy, Math.min(fy, v.y));
      v.z = Math.max(v.z, -cavity.d + r);
    } else if (v.z < r && !inFoot) {
      v.z = r;                                    // rest on the front face, never sink into it
    }
    // the door leaf, a slab of thickness DOOR_T standing out from the hinge at x = -w/2
    const hx = v.x + w2, along = (hx * LEAF.x + v.z * LEAF.z) / cavity.w;
    if (Math.abs(v.y) <= h2 + r && along > -r / cavity.w && along < 1 + r / cavity.w) {
      const d = hx * LEAF_N.x + v.z * LEAF_N.z, clear = r + DOOR_T / 2;
      if (Math.abs(d) < clear) {
        const push = (d >= 0 ? clear : -clear) - d;
        v.x += LEAF_N.x * push; v.z += LEAF_N.z * push;
      }
    }
    return v;
  }

  function dispose(root) {
    root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    for (const m of materials) m.dispose();
  }

  return {
    THREE, PALETTE, tint, shade, blend, ease, smooth, clamp01, lerp, rng, noise1,
    day, cavity, uniforms: u, mat, mesh, instanced, tube, keepOut, dispose,
  };
}
