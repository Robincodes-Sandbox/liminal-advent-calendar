/* Day 2: the bubbling mass. A dark green mass wells up from the back of the wide door under pressure,
 * not at a steady rate: it surges, stalls, surges again, each push of a different size, and a lobe of it
 * swells ahead of the rest on each push and then sags back under its own weight. It is heavy: wider than
 * it is tall, its top slumps and spreads after every push instead of doming, and where it reaches the
 * sill it folds over the lip in a thick roll and sheets down the face of the doors below (18 and 11) as
 * a thin film with a thicker rim. The rim splits into fingers of different lengths; they catch on the top
 * edge of the door frames, swell there and break over, and the strip of panel between the two doors
 * has no edge to catch on, so the finger there runs on. Beads gather where a rim gathers: some swell
 * and hang, never falling; two neck into a long string that snaps, the bead running away down the door
 * and the string springing back up. Bubbles rise under the skin, swell into thin domes and burst open in
 * ragged holes, the film collapsing a few frames later, and the crater left behind relaxes. Small amber
 * eyes open in it one by one, bunched together, half sunk in the skin, and two more roll under it,
 * showing only as bulges. None of them blinks. The biggest push lands with a thud and the mass slumps on
 * without a pause (D122.2; its alt stops everything dead there for a quarter of a second).
 * Motion: docs/MOTION.md. The mass is one metaball surface (marching cubes over a compact-kernel field);
 * the sheet on the face is a height field over the panel, cut out by a signed distance.
 * As it settles it draws back over the sill and sinks.
 * Static form: a low lumpy puddle on the cavity floor with three bubbles set in its skin and one eye
 * still open in it. Woken by the pointer: the open eye turns to it and widens, the puddle swells a little
 * on that side, and a second eye opens a crack beside the first. */
import { MarchingCubes, edgeTable, triTable } from 'three/addons/objects/MarchingCubes.js';
import { color, mix, vec3, float, uniform, dot, max, normalize, luminance, smoothstep, positionLocal, mx_noise_float, attribute, normalView } from 'three/tsl';
import { makeEyes } from './eye.js';
import { makeBeats } from '../entities/beats.js';
import { refract } from '../entities/materials.js';
import { chosen } from '../entities/decisions.js';

const RES = 46;            // marching cubes resolution across the field cube
const S = 1.1;             // half-size of the field cube, horror units
const ISO = 0.3;           // surface level of the kernel field
const KR = 1.74;           // influence radius over surface radius for one ball at ISO
const DRIPS = 5, TRAIL = 7;
const SLOTS = 4, HOLES = 5;  // bubble domes on screen at once, holes torn in each as it bursts
const EYES = 7, BULGES = 2;
const FR = 1 / 60;
// ?marchall: let three's MarchingCubes march the whole cube, to check march() against it
const MARCH_ALL = typeof location !== 'undefined' && new URLSearchParams(location.search).has('marchall');

export default {
  name: 'The bubbling mass',
  presentFor: 4.8,
  // a replay picks up once the mass is out of the dark at the back, blending from the puddle into it
  replayFrom: 0.7,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, motion: M } = kit;
    const sm = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
    // One clock for the whole creature. D122.2 alt: one dead stop in it, the biggest push lands, the slump
    // after it thuds, and everything (mass, tongues, bubbles, eyes) holds dead for a quarter of a second.
    const HOLD_AT = 2.0, HOLD_FOR = 0.24;
    // The written moments (docs/ENTITY-SYSTEM.md, "Beats"): the dead stop as the biggest push lands, and its
    // thud. The pushes themselves (PUSH below) overlap and feed one volume, so they stay curves.
    const script = makeBeats({
      beats: [{ at: HOLD_AT, hold: HOLD_FOR, cue: ['thud', { strength: 0.85, bulk: 1 }] }],
    });
    // D122.2 (Robin, 6 Dec, note 224128: "take away any of the freezes"): the dead stop is gone and the clock runs
    // on through the landing; the thud still lands at HOLD_AT, so everything after it comes HOLD_FOR sooner
    const motionTime = chosen('D122.2') ? (t) => t : M.freeze(script.holds.map(([at, dur]) => [at, dur, 0]));

    // ---- Growth: pushes from behind. Each feeds a share of the volume on a jo-ha-kyu curve (slow to
    // start, fastest late, ending sharply), swells one lobe ahead of the rest and shoves the front.
    // [start, duration, share of the volume, lobe ball, front shove]
    const PUSH = [[0.05, 0.42, 0.18, 7, 0.12], [0.6, 0.44, 0.32, 0, 0.24], [1.2, 0.26, 0.10, 2, 0.07], [1.58, 0.4, 0.24, 1, 0.17], [2.5, 0.3, 0.08, 4, 0.07], [3.3, 0.3, 0.05, 3, 0.04]];
    const SHOVE = PUSH.reduce((a, p) => a + p[4], 0);
    const jhk = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (4 - 3 * x));            // Beta(3,2): late peak, sharp end
    const lurch = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 5 - 5 * x * (1 - x) ** 4); // Beta(2,4): early peak, long slowing
    const grown = (t) => 0.03 * sm(t / 2.6) + PUSH.reduce((a, p) => a + p[2] * jhk((t - p[0]) / p[1]), 0);
    // the front: each shove goes fast and slows as it spreads (a gravity current), a little after its push starts
    const front = (t) => PUSH.reduce((a, p) => a + p[4] * lurch((t - p[0] - 0.3 * p[1]) / 0.5), 0) / SHOVE;
    // the lobe of each push: swells ahead of the push, then sags back over 0.55 s
    const lobe = (p, t) => Math.max(0, jhk((t - p[0] + 0.05) / p[1]) - sm((t - p[0] - p[1]) / 0.55));
    // the slump after each push: weight settling, down and out, never quite done
    const slump = (t) => PUSH.reduce((a, p) => a + p[2] * sm((t - p[0] - p[1] * 0.8) / 0.7), 0);
    // stretch of the skin while a push is filling it (it shines), for the shader
    const stretch = (t) => PUSH.reduce((a, p) => Math.max(a, Math.sin(Math.PI * clamp01((t - p[0]) / (p[1] + 0.25))) * Math.min(1, p[2] / 0.25)), 0);

    const r = kit.rng(202);
    const root = new THREE.Group();
    // Decision D11 (docs/entities/DECISIONS.md): day 2 is the bar and stays as Robin approved it. Reverted
    // ('alt'), his 233423 asks are applied: a written look script for the eyes (more looking around, less
    // random) and a glowing jelly (more luminous).
    const FROZEN = chosen('D11');
    const hw = cavity.w / 2, hh = cavity.h / 2, back = -cavity.d;
    const C = new THREE.Vector3(0, -0.8, -0.2);    // centre of the field cube: the cavity and the face below it

    // Colour: a dark green mass, mottled in the shader, with lighter green blisters. Where a push
    // stretches the skin it shines; where it slumps it creases across.
    const dark = kit.blend(PALETTE.ink, PALETTE.greenDark, 0.42);
    const mid = kit.blend(PALETTE.ink, PALETTE.green, 0.72);
    const uStretch = uniform(0), uSlump = uniform(0);
    const greyOf = (c) => { const l = luminance(c); return mix(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), kit.uniforms.grey); };
    // See-through, with refraction (Robin, 2026-12-05: "make it transparent with even refraction effects
    // relatively cheaply"): entities/materials.js refract, tinted green. The rim stays the dark skin; the
    // middle shows the room and the eyes in it bent behind.
    const jelly = (m, bend) => refract(kit, m, { bend });
    const massMat = kit.mat(dark, { rough: 0.72 });
    {
      const n = mx_noise_float(positionLocal.mul(2.6).add(vec3(0, kit.uniforms.time.mul(-0.06), 0))).mul(0.5).add(0.5);
      let c = mix(color(dark), color(mid), smoothstep(0.55, 0.62, n).mul(0.55));
      // creases running across the slumped skin
      const w = mx_noise_float(positionLocal.mul(vec3(3.2, 15, 3.2)));
      const crease = smoothstep(0.62, 0.9, float(1).sub(w.abs())).mul(uSlump);
      c = mix(c, color(PALETTE.ink), crease.mul(0.32));
      massMat.colorNode = greyOf(c);
      const sheen = smoothstep(0.35, 0.75, mx_noise_float(positionLocal.mul(1.7)).mul(0.5).add(0.5));
      massMat.roughnessNode = float(0.72).sub(uStretch.mul(sheen.mul(0.2).add(0.1)));
      jelly(massMat, 0.07);
      // Decision D11 reverted (Robin, 233423: "It's still not luminous enough"): the jelly glows from
      // within, most where the skin turns away from you (a rim, as entities/materials.js) and where a push
      // stretches it, and goes grey with the rest as it settles. Emissive only: no light is added.
      if (!FROZEN) {
        const rim = float(1).sub(normalView.z.abs()).pow(1.6);
        const glow = rim.mul(0.5).add(0.07).add(uStretch.mul(0.2)).mul(float(1).sub(kit.uniforms.grey));
        massMat.emissiveNode = color(kit.blend(PALETTE.green, PALETTE.bone, 0.2)).mul(glow);
      }
    }

    // The mass: marching cubes with its ball routine replaced by a compact polynomial kernel and a
    // mask that keeps the surface out of the panel and, when static, inside the cavity.
    const mc = new MarchingCubes(RES, massMat, false, false, 42000);
    mc.isolation = ISO;
    mc.position.copy(C); mc.scale.setScalar(S);
    mc.castShadow = true; mc.receiveShadow = true; mc.frustumCulled = false;
    // three re-uploads a dynamic attribute whole on every render call (the scene and each shadow pass), and
    // these are 1.5 MB each. Every frame that changes them flags them (polygonize, updateSheet), so static
    // usage sends each change once, only the part in use, and nothing on a frame that changes nothing.
    for (const a of ['position', 'normal']) mc.geometry.attributes[a].setUsage(THREE.StaticDrawUsage);
    root.add(mc);
    const size = mc.size, size2 = mc.size2, field = mc.field, ncache = mc.normal_cache;
    const toW = (i) => (i - size / 2) / (size / 2) * S;   // cell index to offset from C
    const maskLive = new Uint8Array(mc.size3), maskStatic = new Uint8Array(mc.size3);
    for (let k = 0; k < size; k++) for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const x = C.x + toW(i), y = C.y + toW(j), z = C.z + toW(k), q = k * size2 + j * size + i;
      const inHole = Math.abs(x) < hw - 0.012 && Math.abs(y) < hh - 0.008 && z > back + 0.01;
      maskLive[q] = (z >= 0 || inHole) && y > -1.8 ? 1 : 0;
      maskStatic[q] = Math.abs(x) < hw - 0.05 && y > -hh - 0.04 && y < hh - 0.05 && z > back + 0.04 && z < -0.1 ? 1 : 0;
    }
    let mask = maskLive;
    // The folded door's boards, as a range of cells kept empty (a cell wider than the boards, so the
    // surface, which can sit a cell into the empty region, still stays clear of them).
    const FOLD_PAD = S / (size / 2) + 0.024;
    const cellOf = (v, c) => (v - c) * ((size / 2) / S) + size / 2;
    const foldCells = { x0: 1, x1: 0, z0: 1, z1: 0 };
    function updateFoldCells() {
      const f = kit.fold;
      if (!f || f.x1 <= f.x0) { foldCells.x0 = 1; foldCells.x1 = 0; return; }
      foldCells.x0 = Math.ceil(cellOf(f.x0 - FOLD_PAD, C.x)); foldCells.x1 = Math.floor(cellOf(f.x1 + FOLD_PAD, C.x));
      foldCells.z0 = Math.ceil(cellOf(f.z0 - FOLD_PAD, C.z)); foldCells.z1 = Math.floor(cellOf(f.z1 + FOLD_PAD, C.z));
    }
    const inFold = (x, z) => {
      const f = kit.fold;
      return f && f.x1 > f.x0 && x > f.x0 - FOLD_PAD && x < f.x1 + FOLD_PAD && z > f.z0 - FOLD_PAD && z < f.z1 + FOLD_PAD;
    };

    // Balls for this frame: x, y, z, surface radius, weight. Body and tongues are solid and feed the
    // surface queries; bubbles, craters and falling drops are added to the field only. A crater has a
    // negative weight: it dents the skin where a bubble burst.
    const MAXB = 100, balls = new Float32Array(MAXB * 5);
    let nb = 0, nSolid = 0;
    const push = (p, R, w = 1) => {
      if (R < 0.012 || nb >= MAXB) return;
      const o = nb * 5; balls[o] = p.x; balls[o + 1] = p.y; balls[o + 2] = p.z; balls[o + 3] = R; balls[o + 4] = w; nb++;
    };

    function splat(bx, by, bz, R, w) {
      const Ri = R * KR, cs = (size / 2) / S;           // cells per unit
      const cx = (bx - C.x) * cs + size / 2, cy = (by - C.y) * cs + size / 2, cz = (bz - C.z) * cs + size / 2;
      const rc = Ri * cs, rc2 = rc * rc;
      const x0 = Math.max(1, Math.floor(cx - rc)), x1 = Math.min(size - 2, Math.ceil(cx + rc));
      const y0 = Math.max(1, Math.floor(cy - rc)), y1 = Math.min(size - 2, Math.ceil(cy + rc));
      const z0 = Math.max(1, Math.floor(cz - rc)), z1 = Math.min(size - 2, Math.ceil(cz + rc));
      const fc = foldCells, bb = reach;
      if (x0 < bb.x0) bb.x0 = x0; if (x1 > bb.x1) bb.x1 = x1;
      if (y0 < bb.y0) bb.y0 = y0; if (y1 > bb.y1) bb.y1 = y1;
      if (z0 < bb.z0) bb.z0 = z0; if (z1 > bb.z1) bb.z1 = z1;
      for (let z = z0; z <= z1; z++) {
        const dz = z - cz, dz2 = dz * dz, zf = z >= fc.z0 && z <= fc.z1;
        for (let y = y0; y <= y1; y++) {
          const dy = y - cy, dyz = dz2 + dy * dy;
          if (dyz >= rc2) continue;
          const row = z * size2 + y * size;
          for (let x = x0; x <= x1; x++) {
            const dx = x - cx, d2 = (dyz + dx * dx) / rc2;
            if (d2 >= 1) continue;
            const q = row + x;
            if (!mask[q] || (zf && x >= fc.x0 && x <= fc.x1)) continue;
            const f = 1 - d2;
            field[q] += w * f * f * f;
          }
        }
      }
    }

    // The field at a point, from the solid balls only (for placing bubbles and eyes on the skin).
    function fieldAt(x, y, z) {
      if (inFold(x, z)) return 0;
      let v = 0;
      for (let b = 0; b < nSolid; b++) {
        const o = b * 5, Ri = balls[o + 3] * KR;
        const dx = x - balls[o], dy = y - balls[o + 1], dz = z - balls[o + 2];
        const d2 = (dx * dx + dy * dy + dz * dz) / (Ri * Ri);
        if (d2 < 1) { const f = 1 - d2; v += f * f * f; }
      }
      return v;
    }
    /** Walk out from p along dir to the surface; writes the hit into out. */
    function surface(p, dir, out, reach = 0.8) {
      let lo = 0, hi = reach;
      if (fieldAt(p.x, p.y, p.z) < ISO) { out.copy(p); return out; }
      for (let i = 0; i < 12; i++) {
        const m = (lo + hi) / 2;
        if (fieldAt(p.x + dir.x * m, p.y + dir.y * m, p.z + dir.z * m) >= ISO) lo = m; else hi = m;
      }
      return out.copy(p).addScaledVector(dir, lo);
    }

    /* mc.update() marches every cell of the cube, though only the cells the balls reached can hold any
     * surface (`reach`, the cells splat wrote to). march() is three's own march (MarchingCubes.js
     * polygonize, smooth normals, no uvs or colours), the same cells in the same order and the same
     * arithmetic, over that box only: the triangles come out identical, bit for bit, for about a third
     * of the time. */
    const reach = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 };
    const vl = new Float32Array(36), nl = new Float32Array(36), mpa = mc.positionArray, mna = mc.normalArray;
    const delta = mc.delta, half = mc.halfsize, yd = size, zd = size2;
    function norm(q) {
      const q3 = q * 3;
      if (ncache[q3] === 0.0) {
        ncache[q3] = field[q - 1] - field[q + 1];
        ncache[q3 + 1] = field[q - yd] - field[q + yd];
        ncache[q3 + 2] = field[q - zd] - field[q + zd];
      }
    }
    // an edge's crossing: along axis a (0 x, 1 y, 2 z) from cell q, whose neighbour is `step` cells on
    function vint(q, off, a, step, x, y, z, v1, v2) {
      const mu = (ISO - v1) / (v2 - v1), q3 = q * 3, q2 = q3 + step * 3;
      vl[off] = a === 0 ? x + mu * delta : x; vl[off + 1] = a === 1 ? y + mu * delta : y; vl[off + 2] = a === 2 ? z + mu * delta : z;
      nl[off] = ncache[q3] + (ncache[q2] - ncache[q3]) * mu;
      nl[off + 1] = ncache[q3 + 1] + (ncache[q2 + 1] - ncache[q3 + 1]) * mu;
      nl[off + 2] = ncache[q3 + 2] + (ncache[q2 + 2] - ncache[q3 + 2]) * mu;
    }
    function march() {
      let count = 0;
      const last = size - 3;
      const z0 = Math.max(1, reach.z0 - 1), z1 = Math.min(last, reach.z1), y0 = Math.max(1, reach.y0 - 1), y1 = Math.min(last, reach.y1);
      const x0 = Math.max(1, reach.x0 - 1), x1 = Math.min(last, reach.x1);
      for (let z = z0; z <= z1; z++) {
        const fz = (z - half) / half;
        for (let y = y0; y <= y1; y++) {
          const fy = (y - half) / half, row = size2 * z + size * y;
          for (let x = x0; x <= x1; x++) {
            const q = row + x, q1 = q + 1, qy = q + yd, q1y = q1 + yd, qz = q + zd, q1z = q1 + zd, qyz = q + yd + zd, q1yz = q1 + yd + zd;
            const f0 = field[q], f1 = field[q1], f2 = field[qy], f3 = field[q1y], f4 = field[qz], f5 = field[q1z], f6 = field[qyz], f7 = field[q1yz];
            let ci = 0;
            if (f0 < ISO) ci |= 1; if (f1 < ISO) ci |= 2; if (f2 < ISO) ci |= 8; if (f3 < ISO) ci |= 4;
            if (f4 < ISO) ci |= 16; if (f5 < ISO) ci |= 32; if (f6 < ISO) ci |= 128; if (f7 < ISO) ci |= 64;
            const bits = edgeTable[ci];
            if (bits === 0) continue;
            const fx = (x - half) / half, fx2 = fx + delta, fy2 = fy + delta, fz2 = fz + delta;
            if (bits & 1) { norm(q); norm(q1); vint(q, 0, 0, 1, fx, fy, fz, f0, f1); }
            if (bits & 2) { norm(q1); norm(q1y); vint(q1, 3, 1, yd, fx2, fy, fz, f1, f3); }
            if (bits & 4) { norm(qy); norm(q1y); vint(qy, 6, 0, 1, fx, fy2, fz, f2, f3); }
            if (bits & 8) { norm(q); norm(qy); vint(q, 9, 1, yd, fx, fy, fz, f0, f2); }
            if (bits & 16) { norm(qz); norm(q1z); vint(qz, 12, 0, 1, fx, fy, fz2, f4, f5); }
            if (bits & 32) { norm(q1z); norm(q1yz); vint(q1z, 15, 1, yd, fx2, fy, fz2, f5, f7); }
            if (bits & 64) { norm(qyz); norm(q1yz); vint(qyz, 18, 0, 1, fx, fy2, fz2, f6, f7); }
            if (bits & 128) { norm(qz); norm(qyz); vint(qz, 21, 1, yd, fx, fy, fz2, f4, f6); }
            if (bits & 256) { norm(q); norm(qz); vint(q, 24, 2, zd, fx, fy, fz, f0, f4); }
            if (bits & 512) { norm(q1); norm(q1z); vint(q1, 27, 2, zd, fx2, fy, fz, f1, f5); }
            if (bits & 1024) { norm(q1y); norm(q1yz); vint(q1y, 30, 2, zd, fx2, fy2, fz, f3, f7); }
            if (bits & 2048) { norm(qy); norm(qyz); vint(qy, 33, 2, zd, fx, fy2, fz, f2, f6); }
            const t0 = ci << 4;
            for (let i = 0; triTable[t0 + i] != -1; i += 3) {
              const c = count * 3;
              for (let k = 0; k < 3; k++) {
                const o = 3 * triTable[t0 + i + k], ck = c + k * 3;
                mpa[ck] = vl[o]; mpa[ck + 1] = vl[o + 1]; mpa[ck + 2] = vl[o + 2];
                mna[ck] = nl[o]; mna[ck + 1] = nl[o + 1]; mna[ck + 2] = nl[o + 2];
              }
              count += 3;
            }
          }
        }
      }
      mc.count = count;
      mc.geometry.setDrawRange(0, count);
      mc.geometry.attributes.position.needsUpdate = true;
      mc.geometry.attributes.normal.needsUpdate = true;
    }

    const KV = new THREE.Vector3();
    function polygonize(staticPose) {
      field.fill(0); ncache.fill(0);
      updateFoldCells();
      reach.x0 = reach.y0 = reach.z0 = size; reach.x1 = reach.y1 = reach.z1 = -1;
      for (let b = 0; b < nb; b++) { const o = b * 5; splat(balls[o], balls[o + 1], balls[o + 2], balls[o + 3], balls[o + 4]); }
      if (MARCH_ALL) mc.update(); else march();
      // MarchingCubes keeps its vertex count in .count, which WebGPU reads as an instance count.
      const n = mc.count; mc.count = 1;
      // Keep every vertex where it may be: out of the panel while live, inside the cavity when static.
      const pa = mc.positionArray;
      for (let v = 0; v < n; v++) {
        const o = v * 3;
        let x = C.x + pa[o] * S, y = C.y + pa[o + 1] * S, z = C.z + pa[o + 2] * S;
        if (staticPose) {
          x = Math.max(-hw + 0.04, Math.min(hw - 0.04, x));
          y = Math.max(-hh + 0.006, Math.min(hh - 0.04, y));
          z = Math.max(back + 0.03, Math.min(-0.08, z));
        } else if (z < 0) {
          // on the front face it rests on the face; inside it stays off the walls
          if ((Math.abs(x) > hw - 0.012 || Math.abs(y) > hh - 0.012) && z > -0.06) z = 0.006;
        }
        kit.keepOut(KV.set(x, y, z), 0.01); x = KV.x; y = KV.y; z = KV.z;
        pa[o] = (x - C.x) / S; pa[o + 1] = (y - C.y) / S; pa[o + 2] = (z - C.z) / S;
      }
      const pos = mc.geometry.attributes.position, nor = mc.geometry.attributes.normal;
      pos.clearUpdateRanges(); pos.addUpdateRange(0, n * 3);
      nor.clearUpdateRanges(); nor.addUpdateRange(0, n * 3);
    }

    // ---- The body: a low heap spread over the floor of the opening, wider than it is tall (its top about
    // halfway up the cavity, highest a little behind the middle and falling steeply at its edges, as a
    // viscous current's does), and a thick roll of balls folded over the sill and sagging down its face.
    const body = [
      [0, -0.27, 0.03, 0.36], [-0.5, -0.3, -0.04, 0.31], [0.5, -0.29, -0.02, 0.32], [-0.86, -0.36, -0.32, 0.22],
      [0.86, -0.35, -0.28, 0.23], [-0.22, -0.21, -0.46, 0.27], [0.3, -0.22, -0.44, 0.27], [0, -0.25, -0.84, 0.27],
      [-0.72, -0.61, 0.16, 0.11], [-0.36, -0.635, 0.2, 0.13], [0.02, -0.625, 0.22, 0.138], [0.38, -0.64, 0.2, 0.126], [0.74, -0.61, 0.16, 0.105],
    ].map(([x, y, z, R], i) => ({
      live: new THREE.Vector3(x, y, z), R,
      // the puddle: spread over the back half of the floor, centres on the floor so only a dome shows
      // (balls 0 and 1 trade places, so the eye that stays open sits in the middle, clear of the folded door)
      stat: new THREE.Vector3(lerp(-0.78, 0.78, ((i < 2 ? 1 - i : i) * 5 % 13) / 12) + r.range(-0.05, 0.05), -hh - 0.02 + (i < 8 ? r.range(0.0, 0.07) : 0), r.range(-1.0, -0.4)),
      Rs: i < 8 ? r.range(0.17, 0.23) : r.range(0.12, 0.16),
      lip: i >= 8, top: i === 5 || i === 6,
      // the thick core lags the thin edge by up to four frames
      lag: 0.065 * clamp01((R - 0.16) / 0.2),
      // slow heave on three axes, each its own period (2 to 3.6 s), so it is never at rest
      hv: [0, 1, 2].map((a) => [2.0 + 1.6 * M.hash(i, 31 + a), M.hash(i, 41 + a)]),
      gain: 0.7 + 0.6 * M.hash(i, 61),    // how far this part of the lip goes on each shove
    }));
    // how much of each push's lobe each ball takes: the lobe ball itself and its neighbours
    for (const b of body) b.lobeW = PUSH.map((p) => { const L = body[p[3]].live; return Math.exp(-b.live.distanceToSquared(L) / 0.09); });
    const START = new THREE.Vector3(), ROLL = [0.96, 0.84, 1.0, 0.88], BRIDGE = [3, 1, 0, 2, 4];
    // one ball's pose at a mass time; writes the centre to out and returns its radius
    function ballAt(b, tm, out) {
      const tb = tm - b.lag, g = grown(tb), adv = Math.pow(g, 0.4);
      START.set(b.live.x * 0.4, -0.4, b.lip ? -0.5 : -0.98);
      out.lerpVectors(START, b.live, adv);
      if (b.lip) {
        // the lip rides the front: fast shoves that slow as they spread, each part of it its own distance
        const f = front(tm), fz = 1 - (1 - f) ** 2.2;
        out.z = lerp(START.z, b.live.z, lerp(fz, Math.min(1, fz * b.gain), 0.5 * (1 - f)));
        out.y = lerp(-0.4, b.live.y, Math.min(1, adv * 1.3));
      }
      let R = b.R * Math.cbrt(0.04 + 0.96 * g);
      // each push's lobe swells ahead and leans forward, barely up, then sags back
      let lb = 0;
      for (let p = 0; p < PUSH.length; p++) lb += b.lobeW[p] * lobe(PUSH[p], tb);
      R *= 1 + 0.16 * lb;
      out.z += 0.05 * lb; out.y += (b.lip ? -0.02 : 0.012) * lb;
      // the side by the hinge shoulders into the folded boards while a push fills it
      if (b.live.x < -0.6) out.x -= 0.07 * stretch(tm);
      // the slump: weight settling down and out after each push; the top thins, the lip thickens
      const sl = slump(tb);
      out.y -= (b.lip ? 0.03 : 0.06) * sl * adv;
      out.x *= 1 + 0.06 * sl;
      if (b.top) R *= 1 - 0.1 * sl;
      if (b.lip) R *= 1 + 0.1 * sl;
      // the heave, slow and continuous
      const h = b.hv, a = 0.45 + 0.55 * Math.min(1, adv * 1.5);
      out.x += 0.012 * a * Math.sin(2 * Math.PI * (tm / h[0][0] + h[0][1]));
      out.y += 0.014 * a * Math.sin(2 * Math.PI * (tm / h[1][0] + h[1][1]));
      out.z += 0.012 * a * Math.sin(2 * Math.PI * (tm / h[2][0] + h[2][1]));
      return R;
    }

    // ---- The sheet: past the sill the mass runs down the face below as a thin film. It is a height field
    // over the panel (z = 0 is the face; it only ever lies on it), cut out by a signed distance: a band
    // under the roll with a lumpy lower edge, and fingers. The film is thicker near the roll, and its rim
    // thickens, most where a finger's tip gathers. In this door's units the frames of doors 18 and 11
    // start FRAME below the sill, and the strip of panel between them (|x| < STRIP) has no edge.
    const FRAME = 0.154, STRIP = 0.077;
    const NX = 88, NY = 52, SX0 = -1.1, SX1 = 1.1, SY0 = -hh, SY1 = -1.82;
    const sheetGeo = new THREE.BufferGeometry();
    const nv = (NX + 1) * (NY + 1);
    const sPos = new Float32Array(nv * 3), sNor = new Float32Array(nv * 3), sCov = new Float32Array(nv), sH = new Float32Array(nv);
    const sIdx = new Uint32Array(NX * NY * 6);
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const v = j * (NX + 1) + i;
      sPos[v * 3] = lerp(SX0, SX1, i / NX); sPos[v * 3 + 1] = lerp(SY0, SY1, j / NY); sPos[v * 3 + 2] = 0.0008; sNor[v * 3 + 2] = 1;
    }
    sheetGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sheetGeo.setAttribute('normal', new THREE.BufferAttribute(sNor, 3));
    sheetGeo.setAttribute('cover', new THREE.BufferAttribute(sCov, 1));
    sheetGeo.setIndex(new THREE.BufferAttribute(sIdx, 1));
    sheetGeo.setDrawRange(0, 0);
    const sheetMat = kit.mat(dark, { rough: 0.6 });
    {
      const pl = positionLocal.sub(vec3(C.x, C.y, C.z)).div(S);   // the mass's own texture space
      const n = mx_noise_float(pl.mul(2.6).add(vec3(0, kit.uniforms.time.mul(-0.06), 0))).mul(0.5).add(0.5);
      sheetMat.colorNode = greyOf(mix(color(dark), color(mid), smoothstep(0.5, 0.62, n).mul(0.6)));
      sheetMat.roughnessNode = float(0.42);
      sheetMat.maskNode = attribute('cover', 'float').greaterThan(0);
      jelly(sheetMat, 0.03);
    }
    const sheet = kit.mesh(sheetGeo, sheetMat);
    sheet.frustumCulled = false;
    root.add(sheet);

    // Fingers: [x at the root, the board seam its tip is drawn into, half-width, appears, breaks over the
    // frame (0: never; a wide lobe seeps over it instead), run on breaking, creep after]. Each creeps out
    // from under the roll, slowing as it nears the frame's edge, and is caught there, its rim swelling;
    // then it breaks over and runs, quickly and then slower, its tip drawn into the seam between boards.
    // A long run takes longer: quickly at first, then slower, most of it inside a second.
    const L_UNDER = 0.11, L_EDGE = FRAME + 0.014;
    const fingers = [
      [-0.6, -0.577, 0.058, 0.95, 1.42, 0.74, 0.06], [0.0, 0.0, 0.05, 0.9, 1.12, 0.6, 0.07],
      [-0.3, -0.327, 0.044, 1.2, 2.3, 0.44, 0.04], [0.36, 0.327, 0.066, 1.02, 1.6, 0.86, 0.05],
      [0.64, 0.577, 0.038, 1.55, 2.85, 0.4, 0.04], [-0.87, -0.827, 0.032, 2.4, 0, 0, 0.02],
      [-0.45, -0.45, 0.1, 1.1, 0, 0, 0.06], [0.84, 0.84, 0.085, 1.35, 0, 0, 0.05],
    ].map(([x, seam, w, t0, tb, D, creep], i) => ({ x, seam, w, t0, tb, D, creep, seep: !tb && w > 0.07,
      hr: 0.03 + 0.012 * M.hash(i, 151), sway: [1.9 + M.hash(i, 152), M.hash(i, 153)],
      tip: { x: 0, y: 0, r: 0, a: 0, amp: 0, L: 0 } }));
    const NF = fingers.length;
    function fingerLen(f, tm) {
      const x = Math.max(0, tm - f.t0);
      if (f.seep) return L_UNDER + 0.06 * (1 - Math.exp(-x / 0.4)) + f.creep * x;
      const tc = f.tb > 0 ? Math.max(0, Math.min(tm, f.tb) - f.t0) : x;
      let L = L_UNDER + (L_EDGE - L_UNDER) * (1 - Math.exp(-tc / 0.3)) + 0.02 * tc;
      if (f.tb > 0 && tm > f.tb) {
        // it gives way all at once (a lurch of about a third of the run in a frame), then runs on
        const J = Math.min(0.11, f.D * (f.D >= 0.24 ? 0.36 : 0.2)), u = (tm - f.tb) / (0.05 + 0.2 * f.D);
        L += J * sm((tm - f.tb) / 0.02) + (f.D - J) * (1 - (1 + u) * Math.exp(-u)) + f.creep * (tm - f.tb);
      }
      return L;
    }
    /** Pose finger f at mass time tm (retracting by `back`, 1 = fully out): writes f.tip. */
    function poseFinger(f, tm, out, fade) {
      const t = f.tip;
      t.a = sm((tm - f.t0) / 0.3) * fade;
      t.L = L_UNDER + (fingerLen(f, tm) - L_UNDER) * out;
      const run = f.tb > 0 ? sm((tm - f.tb) / 0.5) : 0;
      t.x = lerp(f.x, f.seam, run) + 0.008 * Math.sin(2 * Math.PI * (tm / f.sway[0] + f.sway[1])) + 0.004 * Math.sin(2 * Math.PI * (tm / (0.61 * f.sway[0]) + 0.3));
      // caught at the edge it swells; breaking over it thins, then gathers again as it slows
      const caught = f.tb > 0 ? sm((tm - f.t0 - 0.15) / Math.max(0.3, f.tb - f.t0 - 0.15)) * (1 - 0.7 * sm((tm - f.tb) / 0.15)) : sm((tm - f.t0) / 1.2) * 0.5;
      const regather = f.tb > 0 ? 0.5 * sm((tm - f.tb - 0.25) / 1.0) : 0;
      t.r = f.w * (0.8 + 0.3 * caught + 0.15 * regather);
      t.amp = f.hr * (1 + 0.8 * caught + 0.4 * regather) * t.a;
      t.y = -hh - t.L;
    }
    const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
    const SK = new THREE.Vector3();
    /** The film's height over the face at each grid vertex, and its outline; rebuilds the index. */
    function updateSheet(tm, out, fade) {
      if (fade <= 0) { sheetGeo.setDrawRange(0, 0); sheet.visible = false; return; }
      const aB = sm((tm - 0.85) / 0.35) * fade;
      const LB = L_UNDER - 0.01 + out * (0.12 * (1 - Math.exp(-Math.max(0, tm - 0.85) / 0.45))
        + (tm > HOLD_AT ? 0.12 * sm((tm - HOLD_AT) / 0.4) + 0.06 * (tm - HOLD_AT) : 0));
      const dx = (SX1 - SX0) / NX, dy = (SY1 - SY0) / NY;
      // each finger's reach on the grid, so the rest of it is skipped
      let low = -hh - aB * (LB + 0.06) - 0.06;
      for (const f of fingers) {
        const t = f.tip, m = Math.max(0.07, 3.5 * t.r);
        f.bx0 = Math.min(f.x, t.x) - f.w * 1.35 - m; f.bx1 = Math.max(f.x, t.x) + f.w * 1.35 + m; f.by0 = t.y - m;
        if (tm > f.t0 && t.a > 0.001) low = Math.min(low, f.by0);
      }
      for (let j = 0; j <= NY; j++) {
        const y = SY0 + dy * j, s = -hh - y;
        if (y < low) { for (let i = 0, v = j * (NX + 1); i <= NX; i++, v++) { sCov[v] = -1; sH[v] = 0; } continue; }
        const film = 0.016 + 0.026 * Math.exp(-s / 0.22);
        for (let i = 0; i <= NX; i++) {
          const x = SX0 + dx * i, v = j * (NX + 1) + i;
          // the band under the roll, its lower edge lumpy
          const yb = -hh - aB * (LB + (0.02 + 0.12 * (LB - 0.1)) * Math.sin(6.3 * x + 1.1) + (0.012 + 0.08 * (LB - 0.1)) * Math.sin(13.7 * x + 0.4));
          let d = aB > 0.01 ? Math.max(yb - y, -0.84 - x, x - 0.8) : 1;
          let gather = 0;
          for (let k = 0; k < NF; k++) {
            const f = fingers[k], t = f.tip;
            if (tm <= f.t0 || t.a <= 0.001 || x < f.bx0 || x > f.bx1 || y < f.by0) continue;
            // a tapered capsule from under the roll to the tip
            const ax = f.x, ay = -hh + 0.02, bx = t.x, by = t.y + t.r;
            const bax = bx - ax, bay = by - ay, pax = x - ax, pay = y - ay;
            const hq = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
            const rr = lerp(f.w * 1.35, t.r, hq) * (0.4 + 0.6 * t.a);
            const df = Math.hypot(pax - bax * hq, pay - bay * hq) - rr;
            d = smin(d, df, 0.045);
            // the rim gathers just behind the tip
            const gx = (x - t.x) / t.r, gy = (y - (t.y + t.r * 0.9)) / (t.r * 1.15);
            const e = gx * gx + gy * gy;
            if (e < 9) gather += t.amp * Math.exp(-e);
          }
          // fading (settling, or coming back on a replay) the film draws in from its edges rather than blinking
          const u = -d - (1 - fade) * 0.16;
          sCov[v] = u;
          let h = 0;
          if (u > 0) {
            const rim = 0.016 * Math.exp(-(((u - 0.03) / 0.028) ** 2));
            h = Math.sqrt(Math.min(1, u / 0.022)) * (film * Math.max(aB, 0.6 * fade) + rim * fade + gather);
          }
          sH[v] = h;
        }
      }
      // positions on the face (kept on it), normals across the height field, and the triangles that show
      // keepOut leaves a point alone when it is on or in front of the face (z >= r) and below the opening's
      // reach (|y| > h/2 + r): it neither clamps nor meets the boards. Those are most of the grid, so they
      // skip the call; what keepOut would return for them is the point as given.
      let n = 0;
      const clear = kit.cavity.h / 2 + 0.0008;
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
        const v = j * (NX + 1) + i, o = v * 3, z = 0.0008 + sH[v];
        if (z >= 0.0008 && Math.abs(sPos[o + 1]) > clear) sPos[o + 2] = z;
        else { kit.keepOut(SK.set(sPos[o], sPos[o + 1], z), 0.0008); sPos[o + 2] = SK.z; }
        const hl = sH[j * (NX + 1) + Math.max(0, i - 1)], hr = sH[j * (NX + 1) + Math.min(NX, i + 1)];
        const hu = sH[Math.max(0, j - 1) * (NX + 1) + i], hd = sH[Math.min(NY, j + 1) * (NX + 1) + i];
        const gx = -(hr - hl) / (2 * dx), gy = (hd - hu) / (2 * dy), il = 1 / Math.hypot(gx, gy, 1);
        sNor[o] = gx * il; sNor[o + 1] = gy * il; sNor[o + 2] = il;
        if (i < NX && j < NY) {
          const a = v, b = v + 1, c = v + NX + 1, e = v + NX + 2;
          if (Math.max(sCov[a], sCov[b], sCov[c], sCov[e]) > -0.002) {
            sIdx[n++] = a; sIdx[n++] = c; sIdx[n++] = b; sIdx[n++] = b; sIdx[n++] = c; sIdx[n++] = e;
          }
        }
      }
      sheetGeo.setDrawRange(0, n); sheet.visible = n > 0;
      const g = sheetGeo.attributes;
      g.position.needsUpdate = g.normal.needsUpdate = g.cover.needsUpdate = true;
      sheetGeo.index.clearUpdateRanges(); sheetGeo.index.addUpdateRange(0, Math.max(1, n)); sheetGeo.index.needsUpdate = true;
    }

    // ---- Beads: where a finger's rim gathers, a bead swells at its tip. Some just hang there, swollen,
    // and never fall; two slide ahead of their finger on a lengthening string that necks, slowly and then
    // fast, and snaps: the bead runs away down the door and the string springs back up into the tip.
    // Placed along the path a tongue takes from the floor of the cavity round the sill and down the face.
    const corner = 0.065;               // ball centre offset from the sill surfaces
    const inLen = 0.32, arcLen = Math.PI / 2 * corner;
    function pathAt(x, s, out) {
      if (s <= inLen) return out.set(x, -hh + corner, -inLen + s);
      if (s <= inLen + arcLen) { const a = (s - inLen) / corner; return out.set(x, -hh + Math.cos(a) * corner, Math.sin(a) * corner); }
      return out.set(x, -hh - (s - inLen - arcLen), corner);
    }
    const ROOT = inLen - 0.1, DOWN0 = inLen + arcLen;
    // [finger, appears, size, string to (0: it hangs), pinches at]; the static puddle keeps a ball for each
    const drips = [
      [1, 1.3, 0.085, 0, 0], [3, 2.55, 0.07, 0.14, 3.3], [0, 1.6, 0.078, 0.22, 2.6], [4, 3.05, 0.046, 0, 0], [2, 2.5, 0.056, 0, 0],
    ].map(([fi, t0, R, str, tp], i) => ({ f: fingers[fi], t0, R, str, tp: tp || 1e9, ts: tp ? tp - 1.0 : 1e9,
      wob: [0.9 + 0.5 * M.hash(i, 161), M.hash(i, 162)],
      stat: new THREE.Vector3([-0.06, 0.34, -0.45, 0.74, -0.8][i] * 0.85, -hh - 0.02, r.range(-0.75, -0.35)),
    }));
    const G_RUN = 3.2;
    const dripOut = { down: 0, Rb: 0, tip: 0, neck: 0, rth: 0, a: 0, x: 0 };
    /** Bead d at mass time tm: how far down the face the bead and the string's end are (from the sill). */
    function dripAt(d, tm) {
      const f = d.f, t = f.tip, o = dripOut;
      o.a = sm((tm - d.t0) / 0.4);
      o.Rb = d.R * (0.45 + 0.55 * sm((tm - d.t0) / 1.0)) * o.a;
      o.x = t.x;
      const at = t.L - t.r * 0.2;                         // the finger's tip, where the string starts
      o.neck = d.tp < 1e8 ? clamp01((tm - (d.tp - 0.6)) / 0.6) ** 3 : 0;
      o.rth = 0.035 * o.a;
      if (tm < d.tp) {
        // hanging: a slow sag and a slight wobble; a string slides ahead slowly and then faster
        const sag = 0.02 + 0.03 * sm((tm - d.t0) / 1.5) + 0.006 * Math.sin(2 * Math.PI * (tm / d.wob[0] + d.wob[1]));
        const str = d.ts < 1e8 ? d.str * clamp01((tm - d.ts) / (d.tp - d.ts)) ** 2.2 : 0;
        o.down = at + o.Rb * 0.5 + sag + str; o.tip = at;
        return o;
      }
      // snapped: the string's end springs back up into the tip; the bead is gone (see the falling drops)
      const tq = tm - d.tp;
      o.tip = at; o.down = lerp(d.endP, at, 1 - Math.exp(-tq / 0.03) * Math.cos(20 * tq));
      o.rth = 0.035 * o.a * (1 - 0.5 * sm(tq / 0.6));
      return o;
    }
    // where the string's end and the bead were when it snapped (from the clock, once)
    for (const d of drips) {
      if (d.tp > 1e8) continue;
      poseFinger(d.f, d.tp - 1e-6, 1, 1);
      const o = dripAt(d, d.tp - 1e-6);
      d.beadP = o.down; d.endP = o.down - o.Rb * 0.8; d.px = o.x;
    }

    // ---- Bubbles: they rise under the skin as a swelling, break the surface as a thin dome that swells,
    // then burst: three to five ragged holes tear open within two frames and widen, the film collapses a
    // few frames later and the crater left in the skin relaxes. Small ones quick and often, big ones slow
    // and rare, on no beat. [bursts at (mass time), big, body ball, angle round it, lift]
    const BUBBLES = [
      [0.72, 0, 6, 0.4, 0.75], [1.08, 0, 4, 0.2, 0.6], [1.62, 1, 2, 0.9, 0.5], [1.8, 0, 6, -0.4, 0.6],
      [2.3, 0, 12, 0.3, 1.3], [2.86, 1, 2, -0.3, 0.7], [3.1, 0, 6, -0.2, 0.8], [3.5, 0, 0, 0.9, 0.4],
      [3.95, 1, 1, 0.3, 0.6], [4.25, 0, 5, 0.5, 0.7], [4.45, 0, 4, -0.3, 0.6],
    ].map(([tb, big, ball, ang, lift], i) => {
      const rise = big ? 0.55 : 0.26, swell = big ? 0.95 : 0.36;
      return { tb, big, ball, start: tb - swell - rise, rise, swell, rm: big ? 0.098 + 0.012 * M.hash(i, 81) : 0.038 + 0.012 * M.hash(i, 81),
        dir: new THREE.Vector3(Math.sin(ang) * 0.8, lift, Math.cos(ang) * 0.8).normalize(),
        holes: Array.from({ length: big ? 5 : 3 }, (_, h) => ({ at: Math.floor(M.hash(i, 90 + h) * 3) * FR, grow: (3 + Math.floor(M.hash(i, 100 + h) * 4)) * FR, rho: 0.9 + 0.6 * M.hash(i, 110 + h),
          d: new THREE.Vector3(Math.cos(h * 2.39 + i) * 0.7, 0.45 + 0.5 * M.hash(i, 120 + h), Math.sin(h * 2.39 + i) * 0.7).normalize() })),
        slot: -1 };
    });
    // a slot for each, never two on one slot at once
    {
      const free = new Array(SLOTS).fill(-1e9);
      for (const b of BUBBLES) { const s = free.findIndex((f) => f < b.start); b.slot = s; if (s >= 0) free[s] = b.tb + 0.2; }
    }
    // three bubbles set in the puddle's skin in the static form: [stat ball, direction, radius]
    const DOMES = [[0, [0.1, 1, 0.35], 0.052], [2, [-0.3, 1, 0.3], 0.034], [5, [0.25, 1, 0.2], 0.064]]
      .map(([ball, d, rm]) => ({ ball, dir: new THREE.Vector3(...d).normalize(), rm }));
    const film = kit.blend(mid, PALETTE.green, 0.35), thinFilm = kit.blend(film, PALETTE.wash, 0.3);
    const domeGeo = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const slots = Array.from({ length: SLOTS }, () => {
      const m = kit.mat(film, { rough: 0.42, side: 'double' });
      const thin = uniform(0);
      m.colorNode = greyOf(mix(color(film), color(thinFilm), thin));
      m.roughnessNode = float(0.42).sub(thin.mul(0.16));
      const holes = Array.from({ length: HOLES }, () => uniform(new THREE.Vector4(0, 1, 0, 2)));
      const pl = normalize(positionLocal), rag = mx_noise_float(positionLocal.mul(7.0)).mul(0.08);
      let worst = float(-1);
      for (const h of holes) worst = max(worst, dot(pl, h.xyz).sub(h.w).add(rag));
      m.maskNode = worst.lessThan(0);
      const mesh = kit.mesh(domeGeo, m);
      mesh.visible = false; mesh.frustumCulled = false;
      root.add(mesh);
      return { mesh, thin, holes, probe: [new THREE.Vector3(), new THREE.Vector3(), 0] };
    });
    const UPY = new THREE.Vector3(0, 1, 0);
    function placeDome(sl, Q, D, rad, hgt) {
      const m = sl.mesh;
      m.visible = true;
      m.quaternion.setFromUnitVectors(UPY, D);
      m.position.copy(Q).addScaledVector(D, -rad * 0.3);
      m.scale.set(rad, rad * hgt, rad);
      sl.probe[0].copy(Q).addScaledVector(D, rad * hgt * 0.35); sl.probe[1].copy(Q).addScaledVector(D, rad * hgt * 0.7); sl.probe[2] = rad;
    }

    // ---- Eyes: too many, small, amber with an ink slit, each a wet globe in lids of the mass's own skin,
    // standing proud of it on a mound that swells up round it. They open where they surface and stay on
    // the viewer. None of them blink.
    const ER = 0.072;
    // Drag: an eye is carried by the skin but lags it. When the flesh under it lurches, the flesh swells up
    // round the eye and slides past it, and the eye works its way back out after (a critically damped lag
    // of the ball under it, taken as a weighted look back over the last half second, so it stays a pure
    // function of the clock and holds dead with everything else).
    const LAG_T = 0.11, LAG_N = 16, LAG_DT = 1 / 30;
    const lagW = Array.from({ length: LAG_N }, (_, j) => { const tau = (j + 0.5) * LAG_DT; return tau * Math.exp(-tau / LAG_T); });
    const lagSum = lagW.reduce((a, b) => a + b, 0);
    const LC = new THREE.Vector3(), LT = new THREE.Vector3(), LN = new THREE.Vector3();
    function dragOf(b, tm, D, out) {   // how far the skin under an eye has run ahead of the eye
      const R = ballAt(b, tm, LN);
      LC.set(0, 0, 0); let Rl = 0;
      for (let j = 0; j < LAG_N; j++) { Rl += lagW[j] * ballAt(b, tm - (j + 0.5) * LAG_DT, LT); LC.addScaledVector(LT, lagW[j]); }
      LC.multiplyScalar(1 / lagSum); Rl /= lagSum;
      out.subVectors(LN, LC).addScaledVector(D, R - Rl);
      // the eye sinks into flesh that swells over it, but only so far, and floats only a little further out
      const rad = out.dot(D), cap = rad > 0 ? 0.85 * ER * Math.tanh(rad / (0.85 * ER)) : -0.25 * ER * Math.tanh(-rad / (0.25 * ER));
      return out.addScaledVector(D, cap - rad);
    }
    const DRAG = new THREE.Vector3();
    const POP = new Set([1, 4, 6]);
    // D11 reverted: where each eye looks, written down, on the creature's clock. Each channel is an eye's
    // turn away from you, [yaw, pitch] in radians; 0 is on you. Glances go out in a snap and hold; scans
    // sweep over 0.12 s or more. They look up at the lip as it pours, down at the doors below as the
    // fingers run, and come back to you as the biggest push lands, so the dead stop is a stare.
    const look = makeBeats({
      init: Object.fromEntries(Array.from({ length: EYES }, (_, i) => [`e${i}`, [0, 0]])),
      beats: FROZEN ? [] : [
        { at: 0.95, dur: 0.06, how: 'snap', set: { e1: [-0.45, 0.25] }, cue: ['tick', { strength: 0.18, bulk: 0.05 }] },
        { at: 1.3, dur: 0.18, how: 'lunge', set: { e0: [0.15, -0.5], e2: [-0.2, -0.55], e4: [0.1, -0.45] } },
        { at: 1.62, dur: 0.07, how: 'snap', set: { e1: [0, 0] } },
        { at: 1.85, dur: 0.12, how: 'lunge', set: { e0: [0, 0], e2: [0, 0], e4: [0, 0] }, cue: ['tick', { strength: 0.2, bulk: 0.05 }] },
        { at: 2.35, dur: 0.07, how: 'snap', set: { e5: [0.5, 0.15], e3: [-0.35, -0.3] }, cue: ['tick', { strength: 0.16, bulk: 0.05 }] },
        { at: 2.6, dur: 0.45, how: 'creep', set: { e0: [-0.5, 0.05], e1: [-0.45, 0.1] } },
        { at: 2.95, dur: 0.07, how: 'snap', set: { e5: [0, 0], e3: [0, 0] } },
        { at: 3.45, dur: 0.06, how: 'snap', set: { e0: [0, 0], e1: [0, 0], e6: [0.4, -0.35] }, cue: ['tick', { strength: 0.22, bulk: 0.05 }] },
        { at: 3.7, dur: 0.3, how: 'creep', set: { e2: [0.45, 0.2], e4: [-0.4, 0.25] } },
        { at: 4.15, dur: 0.06, how: 'snap', set: { e2: [0, 0], e4: [0, 0], e6: [0, 0] }, cue: ['tick', { strength: 0.2, bulk: 0.05 }] },
      ],
    });
    const lookAt = [0, 0];
    const eyeSet = makeEyes(kit, EYES, { pupil: 'slit', seed: 23, palette: {
      skin: kit.blend(dark, PALETTE.green, 0.3), wet: kit.blend(PALETTE.greenDark, PALETTE.redDark, 0.35) } });
    eyeSet.group.traverse((o) => { o.frustumCulled = false; });
    root.add(eyeSet.group);
    // where each surfaces: a body ball, a direction out of it, and how far the globe's centre stands out of
    // the skin (in its radii) once open. They come up bunched on the front of the heap, on mounds.
    const eyes = [
      { b: 0, dir: [0.05, 0.6, 0.8], open: 1.15, proud: 0.8, sz: 1 }, { b: 2, dir: [0.1, 0.4, 0.9], open: 0.5, proud: 0.62, sz: 0.86 },
      { b: 0, dir: [-0.3, 0.88, 0.36], open: 2.6, proud: 0.55, sz: 0.72 }, { b: 0, dir: [0.42, 0.3, 0.86], open: 1.25, proud: 0.7, sz: 1.1 },
      { b: 2, dir: [-0.38, 0.8, 0.46], open: 1.6, proud: 0.5, sz: 0.78 }, { b: 0, dir: [0.18, 0.95, 0.25], open: 2.3, proud: 0.6, sz: 0.9 },
      { b: 2, dir: [0.42, 0.62, 0.66], open: 3.2, proud: 0.55, sz: 0.68 },
    ].map((e, i) => ({ ...e, dir: new THREE.Vector3(...e.dir).normalize(), drift: [1.7 + 0.9 * M.hash(i, 140), M.hash(i, 141), 2.1 + 0.9 * M.hash(i, 142), M.hash(i, 143)] }));
    // and two that never surface: a ball under the skin, rolling slowly about
    const bulges = [{ b: 1, dir: [-0.25, 0.7, 0.6], open: 1.2 }, { b: 6, dir: [0.15, 0.85, 0.45], open: 2.4 }]
      .map((e, i) => ({ ...e, dir: new THREE.Vector3(...e.dir).normalize(), drift: [2.6 + 0.8 * M.hash(i, 170), M.hash(i, 171), 3.1 + 0.7 * M.hash(i, 172), M.hash(i, 173)] }));
    const bulgeAt = bulges.map(() => [new THREE.Vector3(), 0]);

    // scratch
    const P = new THREE.Vector3(), Q = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3();
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion(), qi = new THREE.Quaternion();
    const basis = new THREE.Matrix4();
    const bodyPos = body.map(() => new THREE.Vector3()), bodyR = new Float32Array(body.length);
    const SD = new THREE.Vector3(), GZ = new THREE.Vector3();
    const STARE = new THREE.Vector3(0.1, 0.35, 1).normalize();
    const camWorld = new THREE.Vector3(0, 0.4, 8), camLocal = new THREE.Vector3();
    eyeSet.globes.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera && kit.isView(camera)) camera.getWorldPosition(camWorld); };

    const faceQuat = (dir, out) => {   // a frame whose z looks along dir, y as near world up as it can
      X.crossVectors(UP, dir); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize();
      Y.crossVectors(dir, X);
      basis.makeBasis(X, Y, dir);
      return out.setFromRotationMatrix(basis);
    };

    // Waking (look): set while the static form is re-posed with the pointer's pull added.
    let woke = null, lastWoke = null;   // lastWoke: the woken form as it was last on screen, for a replay
    const eyeAim = kit.follow({ hold: 0.55, cut: 0.7, rate: 0.9 });
    const lagged = new THREE.Vector3(), keptAt = new THREE.Vector3(0, -0.3, -0.45);
    const yawOf = (v) => Math.atan2(v.x, v.z), pitchOf = (v) => Math.asin(Math.max(-1, Math.min(1, v.y)));
    const fromAngles = (yaw, pitch, out) => out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

    let probe = {};
    root.userData.probe = () => probe;
    const heard = { t: -1e9, minor: -1e9, recent: [] };
    // the parts, for the motion lab and tools/motion/: the mass as its balls from the thickest to the
    // thinnest (so the thick core is the root and the thin lip the tip), each tongue as its tip, the middle
    // of its trail and its root (a tongue is not a limb), each bubble as its dome, and each eye as where
    // it sits and where it looks
    const byBulk = body.map((b, i) => i).sort((a, b) => body[b].R - body[a].R);
    const dripTip = drips.map(() => new THREE.Vector3()), dripMid = drips.map(() => new THREE.Vector3()), dripRoot = drips.map(() => new THREE.Vector3());
    const dripRs = drips.map(() => [0, 0, 0]), dropAt = drips.map(() => new THREE.Vector3());
    const fingerProbe = (f) => { const t = f.tip, a = t.a > 0 && t.L > 0 ? 1 : 0;
      return [[t.x, t.y + t.r * 0.3, t.amp * 0.5, t.amp * a], [(f.x + t.x) / 2, (-hh + t.y) / 2, 0.02, f.w * 0.3 * t.a * a]]; };
    root.userData.parts = [
      { name: 'mass', objects: [mc], probe: () => byBulk.map((i) => [bodyPos[i].x, bodyPos[i].y, bodyPos[i].z, bodyR[i]]) },
      ...fingers.map((f, i) => ({ name: `finger ${i + 1}`, group: 'sheet', objects: [sheet], probe: () => fingerProbe(f) })),
      ...drips.map((d, i) => ({ name: `bead ${i + 1}`, group: 'drips', objects: [mc], probe: () => [
        [dripTip[i].x, dripTip[i].y, dripTip[i].z, dripRs[i][0]], [dripMid[i].x, dripMid[i].y, dripMid[i].z, dripRs[i][1]], [dripRoot[i].x, dripRoot[i].y, dripRoot[i].z, dripRs[i][2]]] })),
      ...slots.map((sl, i) => ({ name: `bubble ${i + 1}`, group: 'bubbles', objects: [sl.mesh], probe: () => [
        [sl.probe[0].x, sl.probe[0].y, sl.probe[0].z, sl.probe[2]], [sl.probe[1].x, sl.probe[1].y, sl.probe[1].z, sl.probe[2] * 0.5]] })),
      ...eyes.flatMap((e, i) => eyeSet.at(i).parts(root, `eye ${i + 1}`).map((p) => ({ ...p, group: 'eyes' }))),
      ...bulges.map((e, i) => ({ name: `eye ${EYES + i + 1} (under the skin)`, group: 'eyes', objects: [mc], probe: () => [
        [bulgeAt[i][0].x, bulgeAt[i][0].y, bulgeAt[i][0].z, bulgeAt[i][1]]] })),
    ];
    return {
      root,
      update(s) {
        // the settle: an eased withdrawal ending exactly on the static form. A replay runs it the other way:
        // it starts on the form that was on screen (fromStatic 1, already eased) and comes out of it.
        const fs = s.phase === 'static' ? 0 : (s.fromStatic || 0);
        const k = Math.max(s.settle <= 0 ? 0 : s.settle >= 1 ? 1 : sm(s.settle), fs), live = 1 - k;
        const t = s.phase === 'static' ? 0 : s.t;
        const staticPose = s.settle >= 1 || fs >= 1;
        // the pointer's pull: while woken (look), or as it was at the click while a replay comes out of it
        if (s.phase === 'static' && !woke) lastWoke = null;
        const W = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { ...lastWoke, wake: s.fromWake } : null);
        mask = staticPose ? maskStatic : maskLive;
        nb = 0;
        camLocal.copy(camWorld); root.worldToLocal(camLocal);
        const mt = motionTime(t);
        const st = stretch(mt) * live;
        uStretch.value = st;
        uSlump.value = lerp(Math.min(1, slump(mt)) * 0.7, 0.6, k);

        for (let i = 0; i < body.length; i++) {
          const b = body[i];
          const R = ballAt(b, mt, P);
          bodyPos[i].copy(P).lerp(b.stat, k);
          bodyR[i] = lerp(R, b.Rs, k);
          if (W && i < 8) {
            // the side of the puddle nearest the pointer swells a few percent and leans towards it
            const near = Math.exp(-((b.stat.x - W.at.x) ** 2) / 0.18) * W.wake * k;
            bodyR[i] *= 1 + 0.06 * near;
            bodyPos[i].y += 0.025 * near;
            bodyPos[i].z += 0.03 * near;
          }
          push(bodyPos[i], bodyR[i]);
          // shouldering past the room's props (kit.interior): jars rattle as it wells up beside them
          if (!staticPose && kit.interior) kit.interior.touch(bodyPos[i], 0.6 * live, bodyR[i]);
        }
        // the roll: between each pair of lip balls one more, lower and a little forward, of uneven size, so
        // the edge is one heavy sagging roll and never a row of lumps (gone in the static puddle)
        if (live > 0) for (let i = 8; i < 12; i++) {
          P.lerpVectors(bodyPos[i], bodyPos[i + 1], 0.5); P.y -= 0.014; P.z += 0.006;
          push(P, 0.5 * (bodyR[i] + bodyR[i + 1]) * ROLL[i - 8] * live);
        }
        // and the mass runs into it over the sill, one body (no gutter between the heap and the roll)
        if (live > 0) for (let i = 8; i < 13; i++) {
          const j = BRIDGE[i - 8];
          P.lerpVectors(bodyPos[j], bodyPos[i], 0.55); P.y = Math.min(P.y, -hh + 0.08);
          push(P, lerp(bodyR[j], bodyR[i], 0.6) * 1.05 * live);
        }
        // pressing on the boards: the further a body ball's skin reaches into them, the harder (they
        // give; the field is cut flat against them, so the mass shows the contact too)
        if (!staticPose && !woke && kit.fold && kit.fold.x1 > kit.fold.x0) {
          const f = kit.fold;
          let best = 0;
          for (let i = 0; i < body.length; i++) {
            const c = bodyPos[i], cx = Math.max(f.x0, Math.min(f.x1, c.x)), cz = Math.max(f.z0, Math.min(f.z1, c.z));
            const into = bodyR[i] - Math.hypot(c.x - cx, c.z - cz);
            if (into > 0 && into / bodyR[i] > best) { best = into / bodyR[i]; D.set(cx, c.y, cz); }
          }
          // a shove while a push fills it, then the dead weight leaning
          if (best > 0) kit.touch(D, Math.min(1, best * (0.25 + 0.7 * st)) * live);
        }

        // the sheet down the face, its fingers, and the beads gathering at their tips
        const slurp = 1 - sm(k / 0.6), sink = sm((k - 0.45) / 0.55), fade = 1 - sm(k / 0.5);
        for (const f of fingers) poseFinger(f, mt, slurp, fade);
        for (let di = 0; di < DRIPS; di++) {
          const d = drips[di], o = dripAt(d, mt), pinched = mt >= d.tp;
          // the bead (before the pinch), or the string's end springing back (after)
          pathAt(o.x, ROOT + (DOWN0 + o.down - ROOT) * slurp, P); P.lerp(d.stat, sink);
          const Rt = pinched ? o.rth * 1.1 : o.Rb;
          dripTip[di].copy(P); dripRs[di][0] = lerp(Rt, 0.1, k);
          push(P, dripRs[di][0]);
          // the string from the finger's tip to the bead, necking just above the bead before it snaps
          const s0 = DOWN0 + o.tip - 0.02, len = o.down - o.tip + 0.02;
          const show = sm((len - o.Rb * 0.5) / 0.05) * live;
          for (let j = 0; j < TRAIL; j++) {
            const u = (j + 0.5) / TRAIL;
            pathAt(o.x, ROOT + (s0 + len * u - ROOT) * slurp, P); P.lerp(d.stat, sink);
            let Rj = o.rth * lerp(1, 0.78, u);
            if (!pinched) Rj *= 1 - 0.8 * o.neck * sm((u - 0.35) / 0.55);
            Rj *= show;
            push(P, Rj);
            if (j === TRAIL >> 1) { dripMid[di].copy(P); dripRs[di][1] = Rj; }
            if (j === 0) { dripRoot[di].copy(P); dripRs[di][2] = Rj; }
          }
        }
        nSolid = nb;
        // the beads that snapped off, running away down the door (field only)
        for (let di = 0; di < DRIPS; di++) {
          const d = drips[di];
          if (mt < d.tp || live <= 0) continue;
          const tq = mt - d.tp;
          pathAt(d.px, DOWN0 + d.beadP + 0.5 * G_RUN * tq * tq + 0.2 * tq, P);
          dropAt[di].copy(P);
          push(P, d.R * (1 - sm((-1.68 - P.y) / 0.1)) * live);
        }
        // two eyes still under the skin, showing only as bulges that roll slowly about
        for (let i = 0; i < BULGES; i++) {
          const e = bulges[i], up = sm((mt - e.open) / 0.6) * (1 - sm(k / 0.35));
          D.copy(e.dir);
          D.x += 0.2 * Math.sin(2 * Math.PI * (mt / e.drift[0] + e.drift[1])); D.z += 0.12 * Math.sin(2 * Math.PI * (mt / e.drift[2] + e.drift[3])); D.normalize();
          surface(bodyPos[e.b], D, Q);
          bulgeAt[i][0].copy(Q); bulgeAt[i][1] = ER * up;
          if (up < 0.01 || woke) continue;
          P.copy(Q).addScaledVector(D, -ER * 0.75);
          push(P, ER * 1.4 * up);
        }

        // bubbles: rise as a swelling, break the skin as a dome, swell, burst, leave a crater
        for (const sl of slots) { sl.mesh.visible = false; sl.probe[2] = 0; }
        if (k < 0.35) {
          const shrink = 1 - sm(k / 0.3);
          for (const b of BUBBLES) {
            if (b.slot < 0 || mt < b.start || mt > b.tb + 1.2) continue;
            const sl = slots[b.slot], tt = mt - b.start;
            surface(bodyPos[b.ball], b.dir, Q);
            if (tt < b.rise) {
              // a swelling drawing up under the skin
              const u = tt / b.rise;
              P.copy(Q).addScaledVector(b.dir, -lerp(0.16, 0.03, sm(u)));
              push(P, b.rm * 1.1 * Math.sqrt(u) * shrink);
              continue;
            }
            const tb = mt - b.tb;
            if (tb < 0) {
              // the dome: swells fast, then strains; it thins and shines as it goes
              const v = (tt - b.rise) / b.swell, sv = Math.sin(Math.PI / 2 * v);
              P.copy(Q).addScaledVector(b.dir, -0.03);
              push(P, b.rm * 1.1 * shrink);
              const wob = 1 + 0.025 * Math.sin(2 * Math.PI * (v * (b.big ? 2.2 : 1.3)));
              placeDome(sl, Q, b.dir, b.rm * (0.4 + 0.6 * sv) * wob * shrink, 0.35 + 0.55 * sv);
              sl.thin.value = 0.8 * v * v;
              for (const h of sl.holes) h.value.set(0, 1, 0, 2);
              continue;
            }
            // burst: holes tear open within two frames and widen; the film drops a few frames later
            // and is gone by about the eighth frame; the crater relaxes over a second
            const crater = 1 - sm(tb / (b.big ? 1.1 : 0.6));
            P.copy(Q).addScaledVector(b.dir, 0.01);
            push(P, b.rm * 1.35, -0.9 * crater * shrink);
            P.copy(Q).addScaledVector(b.dir, -0.03);
            push(P, b.rm * 1.1 * (1 - sm(tb / (4 * FR))) * shrink);
            const drop = sm((tb - 2 * FR) / (5 * FR));
            if (drop >= 1) continue;
            placeDome(sl, Q, b.dir, b.rm * (1 + 0.15 * drop) * shrink, 0.9 * (1 - drop) + 0.02);
            sl.probe[2] = 0;   // a bursting film is an accent, not a part moving
            sl.thin.value = 0.8;
            for (let h = 0; h < HOLES; h++) {
              const hole = b.holes[h], hv = sl.holes[h].value;
              if (!hole) { hv.set(0, 1, 0, 2); continue; }
              const g = sm((tb - hole.at) / hole.grow);
              hv.set(hole.d.x, hole.d.y, hole.d.z, tb < hole.at ? 2 : Math.cos(0.05 + hole.rho * g));
            }
          }
        }
        if (k > 0.5) {
          // the bubbles set in the static puddle, coming up as it settles
          const up = sm((k - 0.55) / 0.45);
          for (let i = 0; i < DOMES.length; i++) {
            const dm = DOMES[i], sl = slots[i];
            surface(bodyPos[dm.ball], dm.dir, Q);
            if (up <= 0) continue;
            placeDome(sl, Q, dm.dir, dm.rm * up, 0.7);
            sl.thin.value = 0.3;
            for (const h of sl.holes) h.value.set(0, 1, 0, 2);
          }
        }

        // eyes: surface, open, then stay on the viewer. Each stands out of the skin on a mound of it (a ball in
        // the field round its socket), its globe more than half clear. The first eye never closes: it stays
        // open in the puddle, grey, still looking out; woken, the second opens a crack beside it.
        for (let i = 0; i < EYES; i++) {
          const e = eyes[i], h = eyeSet.at(i), keep = i === 0, second = i === 1 && W;
          const rise = sm((mt - e.open + 0.12) / 0.42);
          const up = keep ? lerp(rise, 1, k) : rise * (1 - sm(k / 0.35)) + (second ? k * 0.85 * kit.smooth(0.45, 1, W.wake) : 0);
          // each eye drifts slowly over the skin as the mass under it heaves
          D.copy(e.dir);
          const dr = 1 - k, f = e.drift;
          D.x += 0.1 * dr * Math.sin(2 * Math.PI * (mt / f[0] + f[1])); D.y += 0.07 * dr * Math.sin(2 * Math.PI * (mt / f[2] + f[3]));
          D.z += 0.05 * dr * Math.sin(2 * Math.PI * (mt / 1.27 + 0.37 * i)); D.normalize();
          surface(bodyPos[e.b], D, Q);
          if (up < 0.01) { h.hide(); continue; }
          // the lid parts to a slit, then opens the rest more slowly
          const pt = mt - e.open;
          const opened = 0.35 * sm(pt / 0.12) + 0.65 * sm((pt - 0.2) / 0.6);
          let lid = keep ? lerp(opened, 0.62, k) : opened * (1 - sm(k / 0.3)) + (second ? k * 0.3 * kit.smooth(0.6, 1, W.wake) : 0);
          let es = keep ? lerp(e.sz, 1.3, k) : second ? lerp(e.sz, 1.1, k) : e.sz;
          if (W && keep) { lid += 0.25 * W.wake * k; es *= 1 + 0.04 * W.wake * k; }
          const r = ER * es;
          // three of them push out through the skin as they open, over four frames, and settle back a little
          const pop = POP.has(i) ? r * (0.6 * sm(pt / (4 * FR)) - 0.25 * sm((pt - 0.1) / 0.4) - 0.35) * live : 0;
          P.copy(Q).addScaledVector(D, lerp(-r * 1.5, r * e.proud, up) + pop);
          if (live > 0) P.addScaledVector(dragOf(body[e.b], mt, D, DRAG), -0.9 * live);
          // never into the folded door
          kit.keepOut(Q.copy(P), r * 1.1 + 0.006); P.copy(Q);
          if (keep) keptAt.copy(P);
          // the mound: the skin drawn up round the socket, so the globe stands on it rather than in it
          Q.copy(P).addScaledVector(D, -r * 0.75);
          push(Q, r * 1.25 * Math.min(1, up * 1.4));
          // look at the viewer, but never back into its own body; fixed on it, but alive: a slow drift
          N.copy(camLocal).sub(P).normalize();
          const fd = N.dot(D); if (fd < 0.35) N.addScaledVector(D, 0.35 - fd).normalize();
          if (!FROZEN) { look.get(`e${i}`, mt, lookAt); fromAngles(yawOf(N) + lookAt[0] * live, pitchOf(N) + lookAt[1] * live, N); }
          if (FROZEN) { N.x += 0.03 * live * Math.sin(2 * Math.PI * (mt / (f[0] * 1.3) + f[3])); N.y += 0.025 * live * Math.sin(2 * Math.PI * (mt / (f[2] * 1.4) + f[1])); N.normalize(); }
          if (keep || second) {
            if (W) fromAngles(yawOf(STARE) + W.yaw * k, pitchOf(STARE) + W.pitch * k, X); else X.copy(STARE);
            N.lerp(X, k).normalize();
          }
          // the socket turns most of the way to the viewer; the globe turns the rest in it
          SD.copy(D).lerp(N, 0.65).normalize();
          faceQuat(SD, q);
          GZ.copy(N).applyQuaternion(qi.copy(q).invert());
          h.place(P, q, r * up ** 0.5);
          h.setGaze(Math.atan2(GZ.x, Math.hypot(GZ.y, GZ.z)), Math.atan2(GZ.y, GZ.z));
          h.setLids(Math.max(0, lid));
          h.setPupil(0.32 - 0.14 * (W && keep ? W.wake * k : 0));
        }

        polygonize(staticPose);
        updateSheet(mt, slurp, fade);


        // sound (docs/HORROR-CONTRACT.md, "Sound"): a wet pop for each bubble bursting (the big ones
        // louder), a wet slap for each tongue breaking over the edge, a snap as a drop pinches off and its
        // thread springs back, one thud as the biggest push lands and slumps. Small sounds share one
        // budget so it never chatters.
        const sound = !woke && s.phase !== 'static' && s.settle < 1 && fs < 0.5 && s.dt > 0 && t > heard.t;
        if (sound && heard.t > -1e8) {
          const was = motionTime(heard.t), crossed = (x) => was < x && mt >= x;
          const cue = (name, o, minor = false) => {
            while (heard.recent.length && heard.recent[0] < t - 1) heard.recent.shift();
            const n = heard.recent.length;
            if (minor && (t - heard.minor < 9 / 60 || n >= 5)) return;
            if (n >= 7) return;
            if (minor) heard.minor = t;
            heard.recent.push(t);
            kit.cue(name, o);
          };
          for (const b of BUBBLES) if (b.slot >= 0 && crossed(b.tb) && k < 0.3) {
            surface(bodyPos[b.ball], b.dir, Q);
            cue('wet', { p: Q, strength: b.big ? 0.42 : 0.16 + b.rm, bulk: b.big ? 0.35 : 0.1 }, !b.big);
          }
          for (const f of fingers) if (f.tb > 0 && crossed(f.tb + 0.01)) cue('wet', { p: SK.set(f.tip.x, f.tip.y, 0.04), strength: 0.3 + f.w * 2, bulk: 0.15 });
          for (let di = 0; di < DRIPS; di++) if (crossed(drips[di].tp)) cue('snap', { p: dripTip[di], strength: 0.45, bulk: 0.15 });
          script.cues(was, mt, (name, o) => cue(name, { ...o, p: bodyPos[0] }));
          look.cues(was, mt, (name, o) => cue(name, { ...o, p: keptAt }));
        }
        if (!woke) {
          if (t < heard.t) { heard.minor = -1e9; heard.recent.length = 0; }   // replayed from the start
          heard.t = s.phase === 'static' || s.settle >= 1 ? -1e9 : t;
        }
        if (!woke) probe = { bt: mt, grown: grown(mt), front: front(mt), stretch: st, slump: slump(mt), k,
          b0z: bodyPos[0].z, lipz: bodyPos[10].z, finger1: fingers[0].tip.y, bead3: dripTip[2].y };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        if (s.t <= s.dt + 1e-6) lagged.copy(s.pointer); else lagged.lerp(s.pointer, 1 - Math.exp(-s.dt * 0.7));
        // the kept eye sits low on the puddle's front: aim from there
        N.copy(s.pointer).sub(keptAt).normalize();
        const dy = Math.max(-0.6, Math.min(0.6, yawOf(N) - yawOf(STARE)));
        const dp = Math.max(-0.35, Math.min(0.45, pitchOf(N) - pitchOf(STARE)));
        const g = eyeAim.update(dy, dp, s);
        woke = { wake: s.wake, at: lagged, yaw: g.yaw, pitch: g.pitch };
        lastWoke = { wake: s.wake, at: lagged.clone(), yaw: g.yaw, pitch: g.pitch };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
