/* Day 2: the bubbling mass. A dark green mass wells up from the back of the wide door under pressure,
 * not at a steady rate: it surges, stalls, surges again, each push of a different size, and a lobe of it
 * swells ahead of the rest on each push and then sags back under its own weight. The front lurches with
 * each push and slows as it spreads, and the lip over the sill thickens as the mass slumps into it.
 * Tongues run out from the lip, catch on the edge of the sill and swell there, then break over and run
 * down the front; two of them neck under the weight of their bulb and pinch off, the drop falls away and
 * the thread snaps back up. Bubbles rise under the skin, swell into thin domes and burst open in ragged
 * holes, the film collapsing a few frames later, and the crater left behind relaxes. Small bubbles come
 * quickly and often, big ones slowly and rarely. Small amber eyes open in it one by one, too many of them,
 * and none of them blinks. After the biggest push lands, everything stops dead for a moment.
 * Motion: docs/MOTION.md. The mass is one metaball surface (marching cubes over a compact-kernel field).
 * As it settles it draws back over the sill and sinks.
 * Static form: a low lumpy puddle on the cavity floor with three bubbles set in its skin and one eye
 * still open in it. Woken by the pointer: the open eye turns to it and widens, the puddle swells a little
 * on that side, and a second eye opens a crack beside the first. */
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { color, mix, vec3, float, uniform, dot, max, normalize, luminance, smoothstep, positionLocal, mx_noise_float } from 'three/tsl';

const RES = 46;            // marching cubes resolution across the field cube
const S = 1.42;            // half-size of the field cube, horror units
const ISO = 0.3;           // surface level of the kernel field
const KR = 1.74;           // influence radius over surface radius for one ball at ISO
const DRIPS = 5, TRAIL = 6;
const SLOTS = 4, HOLES = 5;  // bubble domes on screen at once, holes torn in each as it bursts
const EYES = 9;
const FR = 1 / 60;

export default {
  name: 'The bubbling mass',
  presentFor: 4.8,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, cavity, motion: M } = kit;
    const sm = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
    // One clock for the whole creature with one dead stop in it: the biggest push lands, the slump
    // after it thuds, and everything (mass, tongues, bubbles, eyes) holds dead for 0.3 s.
    const HOLD_AT = 2.66, HOLD_FOR = 0.3;
    const motionTime = M.freeze([[HOLD_AT, HOLD_FOR, 0]]);

    // ---- Growth: pushes from behind. Each feeds a share of the volume on a jo-ha-kyu curve (slow to
    // start, fastest late, ending sharply), swells one lobe ahead of the rest and shoves the front.
    // [start, duration, share of the volume, lobe ball, front shove]
    const PUSH = [[0.1, 0.52, 0.17, 7, 0.10], [0.92, 0.52, 0.31, 0, 0.22], [1.70, 0.30, 0.10, 2, 0.06], [2.18, 0.46, 0.27, 1, 0.16], [3.40, 0.34, 0.12, 4, 0.08]];
    const SHOVE = PUSH.reduce((a, p) => a + p[4], 0);
    const jhk = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (4 - 3 * x));            // Beta(3,2): late peak, sharp end
    const lurch = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 5 - 5 * x * (1 - x) ** 4); // Beta(2,4): early peak, long slowing
    const grown = (t) => 0.03 * sm(t / 3.9) + PUSH.reduce((a, p) => a + p[2] * jhk((t - p[0]) / p[1]), 0);
    // the front: each shove goes fast and slows as it spreads (a gravity current), a little after its push starts
    const front = (t) => PUSH.reduce((a, p) => a + p[4] * lurch((t - p[0] - 0.35 * p[1]) / 0.7), 0) / SHOVE;
    // the lobe of each push: swells ahead of the push, then sags back over 0.7 s
    const lobe = (p, t) => Math.max(0, jhk((t - p[0] + 0.05) / p[1]) - sm((t - p[0] - p[1]) / 0.7));
    // the slump after each push: weight settling, down and out, never quite done
    const slump = (t) => PUSH.reduce((a, p) => a + p[2] * sm((t - p[0] - p[1] * 0.8) / 0.9), 0);
    // stretch of the skin while a push is filling it (it shines), for the shader
    const stretch = (t) => PUSH.reduce((a, p) => Math.max(a, Math.sin(Math.PI * clamp01((t - p[0]) / (p[1] + 0.25))) * Math.min(1, p[2] / 0.25)), 0);

    const r = kit.rng(202);
    const root = new THREE.Group();
    const hw = cavity.w / 2, hh = cavity.h / 2, back = -cavity.d;
    const C = new THREE.Vector3(0, -0.42, -0.2);   // centre of the field cube

    // Colour: a dark green mass, mottled in the shader, with lighter green blisters. Where a push
    // stretches the skin it shines; where it slumps it creases across.
    const dark = kit.blend(PALETTE.ink, PALETTE.greenDark, 0.42);
    const mid = kit.blend(PALETTE.ink, PALETTE.green, 0.72);
    const uStretch = uniform(0), uSlump = uniform(0);
    const greyOf = (c) => { const l = luminance(c); return mix(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), kit.uniforms.grey); };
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
    }

    // The mass: marching cubes with its ball routine replaced by a compact polynomial kernel and a
    // mask that keeps the surface out of the panel and, when static, inside the cavity.
    const mc = new MarchingCubes(RES, massMat, false, false, 42000);
    mc.isolation = ISO;
    mc.position.copy(C); mc.scale.setScalar(S);
    mc.castShadow = true; mc.receiveShadow = true; mc.frustumCulled = false;
    root.add(mc);
    const size = mc.size, size2 = mc.size2, field = mc.field, ncache = mc.normal_cache;
    const toW = (i) => (i - size / 2) / (size / 2) * S;   // cell index to offset from C
    const maskLive = new Uint8Array(mc.size3), maskStatic = new Uint8Array(mc.size3);
    for (let k = 0; k < size; k++) for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const x = C.x + toW(i), y = C.y + toW(j), z = C.z + toW(k), q = k * size2 + j * size + i;
      const inHole = Math.abs(x) < hw - 0.012 && Math.abs(y) < hh - 0.008 && z > back + 0.01;
      maskLive[q] = (z >= 0 || inHole) && y > -1.42 ? 1 : 0;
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
    const MAXB = 80, balls = new Float32Array(MAXB * 5);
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
      const fc = foldCells;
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

    const KV = new THREE.Vector3();
    function polygonize(staticPose) {
      field.fill(0); ncache.fill(0);
      updateFoldCells();
      for (let b = 0; b < nb; b++) { const o = b * 5; splat(balls[o], balls[o + 1], balls[o + 2], balls[o + 3], balls[o + 4]); }
      mc.update();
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

    // ---- The body: a heap in the opening, plus a thick lip of balls pooling over the sill.
    const body = [
      [0, -0.1, -0.02, 0.36], [-0.44, -0.18, -0.12, 0.3], [0.46, -0.16, -0.08, 0.31], [-0.82, -0.28, -0.3, 0.22],
      [0.84, -0.27, -0.26, 0.23], [-0.2, 0.16, -0.36, 0.24], [0.26, 0.13, -0.3, 0.25], [0, -0.08, -0.62, 0.3],
      [-0.74, -0.39, 0.0, 0.18], [-0.37, -0.39, 0.04, 0.2], [0.02, -0.38, 0.06, 0.21], [0.38, -0.39, 0.04, 0.2], [0.75, -0.39, 0.0, 0.18],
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
    const START = new THREE.Vector3();
    // one ball's pose at a mass time; writes the centre to out and returns its radius
    function ballAt(b, tm, out) {
      const tb = tm - b.lag, g = grown(tb), adv = Math.pow(g, 0.6);
      START.set(b.live.x * 0.4, -0.42, -0.98);
      out.lerpVectors(START, b.live, adv);
      if (b.lip) {
        // the lip rides the front: fast shoves that slow as they spread, each part of it its own distance
        const f = front(tm), fz = 1 - (1 - f) ** 2.2;
        out.z = lerp(START.z, b.live.z, lerp(fz, Math.min(1, fz * b.gain), 0.5 * (1 - f)));
        out.y = lerp(-0.42, b.live.y, Math.min(1, adv * 1.3));
      }
      let R = b.R * Math.cbrt(0.04 + 0.96 * g);
      // each push's lobe swells ahead and leans forward and up, then sags back
      let lb = 0;
      for (let p = 0; p < PUSH.length; p++) lb += b.lobeW[p] * lobe(PUSH[p], tb);
      R *= 1 + 0.16 * lb;
      out.z += 0.06 * lb; out.y += 0.035 * lb;
      // the side by the hinge shoulders into the folded boards while a push fills it
      if (b.live.x < -0.6) out.x -= 0.07 * stretch(tm);
      // the slump: weight settling down and out after each push; the top thins, the lip thickens
      const sl = slump(tb);
      out.y -= (b.lip ? 0.012 : 0.05) * sl * adv;
      out.x *= 1 + 0.05 * sl;
      if (b.top) R *= 1 - 0.07 * sl;
      if (b.lip) R *= 1 + 0.08 * sl;
      // the heave, slow and continuous
      const h = b.hv, a = 0.45 + 0.55 * Math.min(1, adv * 1.5);
      out.x += 0.012 * a * Math.sin(2 * Math.PI * (tm / h[0][0] + h[0][1]));
      out.y += 0.014 * a * Math.sin(2 * Math.PI * (tm / h[1][0] + h[1][1]));
      out.z += 0.012 * a * Math.sin(2 * Math.PI * (tm / h[2][0] + h[2][1]));
      return R;
    }

    // ---- Tongues: each a bulb and a trail, running out of the lip, catching on the edge of the sill and
    // swelling there, then breaking over and running down the front under gravity, quickly and then
    // slower. Two of them neck under the bulb's weight and pinch off: the drop falls, the thread snaps back.
    const corner = 0.065;               // ball centre offset from the sill surfaces
    const inLen = 0.32, arcLen = Math.PI / 2 * corner;
    function pathAt(x, s, out) {
      if (s <= inLen) return out.set(x, -hh + corner, -inLen + s);
      if (s <= inLen + arcLen) { const a = (s - inLen) / corner; return out.set(x, -hh + Math.cos(a) * corner, Math.sin(a) * corner); }
      return out.set(x, -hh - (s - inLen - arcLen), corner);
    }
    const S0 = inLen - 0.1, EDGE = inLen + 0.6 * arcLen, ROOT = inLen - 0.1, SAG = 0.05;
    // [x, appears, creep to the edge, caught for, run, pinches after breaking (0: never)]
    const drips = [
      [-0.06, 1.42, 0.34, 0.2, 0.5, 0.92], [0.34, 1.62, 0.36, 0.3, 0.44, 1.12], [-0.45, 1.8, 0.4, 0.5, 0.48, 0],
      [0.74, 2.75, 0.34, 0.28, 0.46, 0.75], [-0.8, 3.1, 0.42, 0.42, 0.4, 0],
    ].map(([x, t0, Ta, c, D, pin], i) => ({ x, t0, Ta, tr: t0 + Ta + c, D, tp: pin ? t0 + Ta + c + pin : 1e9,
      R: 0.1 + 0.02 * M.hash(i, 71), tau: 0.024 + 0.005 * M.hash(i, 72), sway: [1.7 + M.hash(i, 73), M.hash(i, 74)],
      stat: new THREE.Vector3(x * 0.85, -hh - 0.02, r.range(-0.75, -0.35)),
    }));
    const G_DROP = 5.5;
    // where the lead is along the path at a mass time (before any pinch)
    function leadS(d, tm) {
      if (tm < d.tr) {
        const x = Math.max(0, tm - d.t0);
        return S0 + (EDGE - S0) * (1 - Math.exp(-3 * x / d.Ta)) + SAG * x;
      }
      const tau = tm - d.tr, x = tau / d.tau;
      return S0 + (EDGE - S0) * (1 - Math.exp(-3 * (d.tr - d.t0) / d.Ta)) + SAG * (d.tr - d.t0) + d.D * (1 - (1 + x) * Math.exp(-x)) + 0.035 * tau;
    }
    const dripOut = { s: 0, Rl: 0, neck: 0, tip: 0, a: 0 };
    function dripAt(d, tm) {
      const a = sm((tm - d.t0) / 0.35);
      dripOut.a = a;
      // the bulb swells while it is caught on the edge, and stays heavy as it runs
      const caught = sm((tm - d.t0 - d.Ta * 0.5) / (d.tr - d.t0 - d.Ta * 0.5));
      dripOut.Rl = d.R * (0.72 + 0.38 * caught) * a;
      // necking: slowly, then fast, in the 0.7 s before it pinches
      dripOut.neck = d.tp < 1e8 ? clamp01((tm - (d.tp - 0.7)) / 0.7) ** 3 : 0;
      if (tm < d.tp) { dripOut.s = leadS(d, tm); dripOut.tip = dripOut.s; return dripOut; }
      // pinched: the thread's end springs back up, overshoots a little, then hangs and creeps on
      const tp = tm - d.tp, sp = leadS(d, d.tp) - 0.1;
      const back = 0.17 * (1 - Math.exp(-tp / 0.022) * Math.cos(tp * 22)) - 0.025 * tp;
      dripOut.s = sp; dripOut.tip = Math.max(ROOT + 0.12, sp - back);
      return dripOut;
    }

    // ---- Bubbles: they rise under the skin as a swelling, break the surface as a thin dome that swells,
    // then burst: three to five ragged holes tear open within two frames and widen, the film collapses a
    // few frames later and the crater left in the skin relaxes. Small ones quick and often, big ones slow
    // and rare, on no beat. [bursts at (mass time), big, body ball, angle round it, lift]
    const BUBBLES = [
      [0.98, 0, 6, 0.4, 0.75], [1.36, 0, 4, 0.2, 0.6], [1.9, 1, 2, 0.9, 0.5], [2.08, 0, 6, -0.4, 0.6],
      [2.41, 0, 12, 0.3, 0.65], [3.22, 1, 2, -0.3, 0.7], [3.5, 0, 6, -0.2, 0.8], [3.86, 0, 0, 0.9, 0.4],
      [4.32, 1, 1, 0.3, 0.6], [4.6, 0, 5, 0.5, 0.7], [4.72, 0, 4, -0.3, 0.6],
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

    // ---- Eyes: too many, small, flat amber with an ink slit, set in a rim of the mass's own skin.
    // They open where they surface and stay on the viewer. None of them blink.
    const ER = 0.054;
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
      // the eye sinks into flesh that swells over it, but only so far, and never floats proud of the skin
      const rad = out.dot(D), cap = rad > 0 ? 0.85 * ER * Math.tanh(rad / (0.85 * ER)) : -0.25 * ER * Math.tanh(-rad / (0.25 * ER));
      return out.addScaledVector(D, cap - rad);
    }
    const DRAG = new THREE.Vector3();
    const POP = new Set([1, 4, 6]);
    const irisMat = kit.mat(PALETTE.amber, { rough: 0.6, emissive: 0.35 });
    const iris = kit.instanced(new THREE.SphereGeometry(1, 24, 14), irisMat, EYES);
    const slit = kit.instanced(new THREE.SphereGeometry(1, 16, 10), kit.mat(PALETTE.ink, { rough: 0.6 }), EYES);
    const rim = kit.instanced(new THREE.TorusGeometry(1, 0.26, 10, 32), kit.mat(kit.blend(dark, PALETTE.green, 0.2), { rough: 0.7 }), EYES);
    for (const m of [iris, slit, rim]) { m.frustumCulled = false; root.add(m); }
    // where each surfaces: a body ball and a direction out of it
    const eyes = [
      { b: 0, dir: [0.05, 0.6, 0.8], open: 1.56 }, { b: 2, dir: [0.1, 0.4, 0.9], open: 0.68 },
      { b: 1, dir: [-0.3, 0.45, 0.85], open: 3.02 }, { b: 6, dir: [0.2, 0.8, 0.5], open: 1.6 },
      { b: 5, dir: [-0.25, 0.8, 0.5], open: 2.04 }, { b: 3, dir: [0.35, 0.55, 0.75], open: 3.2 },
      { b: 4, dir: [0.55, 0.3, 0.8], open: 3.84 }, { b: 10, dir: [0.15, 0.35, 1], open: 3.08 },
      { b: 11, dir: [-0.1, 0.4, 1], open: 3.94 },
    ].map((e, i) => ({ ...e, dir: new THREE.Vector3(...e.dir).normalize(), drift: [1.7 + 0.9 * M.hash(i, 140), M.hash(i, 141), 2.1 + 0.9 * M.hash(i, 142), M.hash(i, 143)] }));

    // scratch
    const P = new THREE.Vector3(), Q = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3();
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    const basis = new THREE.Matrix4();
    const bodyPos = body.map(() => new THREE.Vector3()), bodyR = new Float32Array(body.length);
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
    const STARE = new THREE.Vector3(0.1, 0.35, 1).normalize();
    const camWorld = new THREE.Vector3(0, 0.4, 8), camLocal = new THREE.Vector3();
    iris.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) camera.getWorldPosition(camWorld); };

    const faceQuat = (dir, out) => {   // a frame whose z looks along dir, y as near world up as it can
      X.crossVectors(UP, dir); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize();
      Y.crossVectors(dir, X);
      basis.makeBasis(X, Y, dir);
      return out.setFromRotationMatrix(basis);
    };

    // Waking (look): set while the static form is re-posed with the pointer's pull added.
    let woke = null;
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
    const eyeAt = eyes.map(() => [new THREE.Vector3(), new THREE.Vector3(), 0]);
    const byBulk = body.map((b, i) => i).sort((a, b) => body[b].R - body[a].R);
    const dripTip = drips.map(() => new THREE.Vector3()), dripMid = drips.map(() => new THREE.Vector3()), dripRoot = drips.map(() => new THREE.Vector3());
    const dripRs = drips.map(() => [0, 0, 0]), dropAt = drips.map(() => new THREE.Vector3());
    root.userData.parts = [
      { name: 'mass', objects: [mc], probe: () => byBulk.map((i) => [bodyPos[i].x, bodyPos[i].y, bodyPos[i].z, bodyR[i]]) },
      ...drips.map((d, i) => ({ name: `tongue ${i + 1}`, group: 'drips', objects: [mc], probe: () => [
        [dripTip[i].x, dripTip[i].y, dripTip[i].z, dripRs[i][0]], [dripMid[i].x, dripMid[i].y, dripMid[i].z, dripRs[i][1]], [dripRoot[i].x, dripRoot[i].y, dripRoot[i].z, dripRs[i][2]]] })),
      ...slots.map((sl, i) => ({ name: `bubble ${i + 1}`, group: 'bubbles', objects: [sl.mesh], probe: () => [
        [sl.probe[0].x, sl.probe[0].y, sl.probe[0].z, sl.probe[2]], [sl.probe[1].x, sl.probe[1].y, sl.probe[1].z, sl.probe[2] * 0.5]] })),
      ...eyes.map((e, i) => ({ name: `eye ${i + 1}`, group: 'eyes', objects: [iris, slit, rim], probe: () => [
        [eyeAt[i][0].x, eyeAt[i][0].y, eyeAt[i][0].z, eyeAt[i][2]], [eyeAt[i][1].x, eyeAt[i][1].y, eyeAt[i][1].z, eyeAt[i][2] * 0.3]] })),
    ];
    return {
      root,
      update(s) {
        // the settle: an eased withdrawal ending exactly on the static form
        const k = s.settle <= 0 ? 0 : s.settle >= 1 ? 1 : sm(s.settle), live = 1 - k;
        const t = s.phase === 'static' ? 0 : s.t;
        const staticPose = s.settle >= 1;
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
          if (woke && i < 8) {
            // the side of the puddle nearest the pointer swells a few percent and leans towards it
            const near = Math.exp(-((b.stat.x - woke.at.x) ** 2) / 0.18);
            bodyR[i] *= 1 + 0.06 * woke.wake * near;
            bodyPos[i].y += 0.025 * woke.wake * near;
            bodyPos[i].z += 0.03 * woke.wake * near;
          }
          push(bodyPos[i], bodyR[i]);
          // shouldering past the room's props (kit.interior): jars rattle as it wells up beside them
          if (!staticPose && kit.interior) kit.interior.touch(bodyPos[i], 0.6 * live, bodyR[i]);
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

        // tongues
        const slurp = 1 - sm(k / 0.6), sink = sm((k - 0.45) / 0.55);
        for (let di = 0; di < DRIPS; di++) {
          const d = drips[di], o = dripAt(d, mt);
          const sway = 0.008 * Math.sin(2 * Math.PI * (mt / d.sway[0] + d.sway[1]));
          const sTip = ROOT + (o.tip - ROOT) * slurp, Rl = o.Rl;
          const pinched = mt >= d.tp;
          // the bulb (before the pinch), or the thread's end (after)
          pathAt(d.x + sway, sTip, P); P.lerp(d.stat, sink);
          const Rt = pinched ? 0.055 * o.a : Rl;
          dripTip[di].copy(P); dripRs[di][0] = lerp(Rt, 0.1, k);
          push(P, dripRs[di][0]);
          // the trail from the root under the lip to the bulb, thinning as it stretches and necking
          // just above the bulb before a pinch
          const len = sTip - ROOT;
          for (let j = 0; j < TRAIL; j++) {
            const u = j / TRAIL;
            pathAt(d.x + sway * u, ROOT + len * u, P); P.lerp(d.stat, sink);
            const thin = clamp01((len - 0.2) / 0.5);
            let Rj = lerp(d.R * 0.8, lerp(0.075, 0.05, u), thin) * o.a;
            if (!pinched && j >= TRAIL - 2) Rj *= 1 - 0.8 * o.neck * (j === TRAIL - 1 ? 1 : 0.4);
            Rj *= live;
            push(P, Rj);
            if (j === TRAIL >> 1) { dripMid[di].copy(P); dripRs[di][1] = Rj; }
            if (j === 0) { dripRoot[di].copy(P); dripRs[di][2] = Rj; }
          }
        }
        nSolid = nb;
        // the drops that pinched off, falling away (field only)
        for (let di = 0; di < DRIPS; di++) {
          const d = drips[di];
          if (mt < d.tp || live <= 0) continue;
          const tp = mt - d.tp;
          pathAt(d.x, leadS(d, d.tp), P);
          P.y -= 0.5 * G_DROP * tp * tp + 0.12 * tp;
          dropAt[di].copy(P);
          const R = d.R * 1.08 * (1 - sm((-1.12 - P.y) / 0.26)) * live;
          push(P, R);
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

        polygonize(staticPose);

        // eyes: surface, open, then stay on the viewer
        // the first eye never closes: it stays open in the puddle, grey, still looking out
        for (let i = 0; i < EYES; i++) {
          const e = eyes[i], keep = i === 0, second = woke && i === 1;
          const rise = sm((mt - e.open + 0.12) / 0.42);
          let up = keep ? lerp(rise, 1, k) : rise * (1 - sm(k / 0.35));
          if (second) up = 0.85 * kit.smooth(0.45, 1, woke.wake);
          // each eye drifts slowly over the skin as the mass under it heaves
          D.copy(e.dir);
          if (!woke) {
            const dr = keep ? 1 - k : 1, f = e.drift;
            D.x += 0.1 * dr * Math.sin(2 * Math.PI * (mt / f[0] + f[1])); D.y += 0.07 * dr * Math.sin(2 * Math.PI * (mt / f[2] + f[3])); D.normalize();
          }
          surface(bodyPos[e.b], D, Q);
          if (up < 0.01) { iris.setMatrixAt(i, ZERO); slit.setMatrixAt(i, ZERO); rim.setMatrixAt(i, ZERO); eyeAt[i][0].copy(Q); eyeAt[i][1].copy(Q); eyeAt[i][2] = 0; continue; }
          // look at the viewer, but never back into its own body
          N.copy(camLocal).sub(Q).normalize();
          const fd = N.dot(D); if (fd < 0.35) N.addScaledVector(D, 0.35 - fd).normalize();
          // fixed on the viewer, but alive: a slow drift of its own
          if (!woke) { const f = e.drift; N.x += 0.03 * live * Math.sin(2 * Math.PI * (mt / (f[0] * 1.3) + f[3])); N.y += 0.025 * live * Math.sin(2 * Math.PI * (mt / (f[2] * 1.4) + f[1])); N.normalize(); }
          if (keep) N.lerp(STARE, k).normalize();
          if (woke && (keep || second)) fromAngles(yawOf(STARE) + woke.yaw, pitchOf(STARE) + woke.pitch, N);
          faceQuat(N, q);
          // three of them push out through the skin as they open, over four frames, and settle back a little
          const pt = mt - e.open;
          const pop = POP.has(i) && !woke ? ER * (0.55 * sm(pt / (4 * FR)) - 0.25 * sm((pt - 0.1) / 0.4) - 0.3) * (1 - k) : 0;
          P.copy(Q).addScaledVector(D, lerp(-ER * 1.6, -ER * 0.35, up) + pop + (keep ? k * ER * 0.25 : 0));
          if (!woke && live > 0) P.addScaledVector(dragOf(body[e.b], mt, D, DRAG), -0.9 * live);
          // the lid parts to a slit, then opens the rest more slowly
          const opened = 0.35 * sm(pt / 0.12) + 0.65 * sm((pt - 0.2) / 0.6);
          let lid = keep ? lerp(opened, 0.7, k) : opened * (1 - sm(k / 0.3));
          let es = keep ? lerp(1, 1.35, k) : 1;
          if (woke && keep) { lid += 0.22 * woke.wake; es *= 1 + 0.04 * woke.wake; }
          if (second) { lid = 0.3 * kit.smooth(0.6, 1, woke.wake); es = 1.1; }
          // never into the folded door
          kit.keepOut(Q.copy(P), ER * es * 1.42 + 0.006); P.copy(Q);
          if (keep) keptAt.copy(P);
          eyeAt[i][0].copy(P); eyeAt[i][1].copy(P).addScaledVector(N, 0.12); eyeAt[i][2] = ER * es;
          m4.compose(P, q, sc.set(ER * es, ER * es * lerp(0.08, 0.92, lid * lid * (3 - 2 * lid)), ER * 0.42)); iris.setMatrixAt(i, m4);
          P.addScaledVector(N, ER * 0.3); m4.compose(P, q, sc.set(ER * es * 0.16, ER * es * 0.7 * lid, ER * es * 0.2)); slit.setMatrixAt(i, m4);
          P.addScaledVector(N, -ER * 0.3);
          m4.compose(P, q, sc.set(ER * es * 1.12, ER * es * 1.12, ER * es * 0.9)); rim.setMatrixAt(i, m4);
        }
        iris.instanceMatrix.needsUpdate = slit.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = true;

        // sound (docs/HORROR-CONTRACT.md, "Sound"): a wet pop for each bubble bursting (the big ones
        // louder), a wet slap for each tongue breaking over the edge, a snap as a drop pinches off and its
        // thread springs back, one thud as the biggest push lands and slumps. Small sounds share one
        // budget so it never chatters.
        const sound = !woke && s.phase !== 'static' && s.settle < 1 && s.dt > 0 && t > heard.t;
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
          for (let di = 0; di < DRIPS; di++) {
            const d = drips[di];
            if (crossed(d.tr + d.tau)) cue('wet', { p: dripTip[di], strength: 0.36, bulk: 0.2 });
            if (crossed(d.tp)) cue('snap', { p: dripTip[di], strength: 0.45, bulk: 0.15 });
          }
          if (crossed(HOLD_AT - 1e-6)) cue('thud', { p: bodyPos[0], strength: 0.85, bulk: 1 });
        }
        if (!woke) {
          if (t < heard.t) { heard.minor = -1e9; heard.recent.length = 0; }   // replayed from the start
          heard.t = s.phase === 'static' || s.settle >= 1 ? -1e9 : t;
        }
        if (!woke) probe = { bt: mt, grown: grown(mt), front: front(mt), stretch: st, slump: slump(mt), k,
          b0z: bodyPos[0].z, lipz: bodyPos[10].z, tip0: dripTip[0].y, tip1: dripTip[1].y };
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
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
