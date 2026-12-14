/* Day 19. Two fronts fed by the same drops. The heavy one rolls over the sill.
 * The capillary one gets into the joints and climbs. */
import { color, float, mix, normalView, positionView, dot } from 'three/tsl';
import { makeBeats } from '../entities/beats.js';
import { makeSurface } from '../entities/surface.js';
import { makeStrands } from '../entities/strands.js';
import { makeMaterials } from '../entities/materials.js';

const { sin, cos, PI, exp, sqrt, max, min } = Math;
const bell = x => exp(-x * x);
const step = (a, b, t) => {
  const u = min(1, max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
// x, depth, length at rest, width, first break, interval, time the leak becomes a stream
const FEEDS = [
  [-0.21, -0.52, 0.25, 0.042, 0.94, 1.41, 8],
  [-0.085, -0.76, 0.47, 0.074, 0.47, 1.07, 2.1],
  [0.043, -0.42, 0.13, 0.029, 1.32, 1.32, 8],
  [0.16, -0.55, 0.35, 0.082, 0.73, 1.59, 3.02],
  [0.305, -0.85, 0.17, 0.061, 1.16, 1.28, 8],
  [0.38, -0.48, 0.32, 0.034, 1.68, 1.73, 8],
];
const ROWS = 32, COLS = 80, DEPTH = 60;

export default {
  name: 'The seep',
  presentFor: 7.8,
  replayFrom: 0,
  build(kit) {
    const { THREE, cavity, lerp } = kit;
    const V = () => new THREE.Vector3();
    const root = new THREE.Group(), h = cavity.h / 2, floor = -h + 0.009;
    const mat = makeMaterials(kit);
    // A thin petrol film. The colour shift follows the normal, including on the neck of a drop.
    const tar = () => {
      const m = mat.make('wet', '#100f19', { rough: 0.18, rim: 0.5, side: 'double' });
      const edge = float(1).sub(dot(normalView, positionView.normalize().negate()).abs().clamp(0, 1));
      const sheen = mix(color('#824939'), color('#7caa93'), edge.pow(2.2));
      m.emissiveNode = sheen.mul(edge.pow(2.2)).mul(0.72).mul(float(1).sub(kit.uniforms.grey));
      return m;
    };
    const film = makeSurface(kit, tar(), { cols: COLS, rows: DEPTH });
    const feeds = makeStrands(kit, tar(), { count: FEEDS.length, rows: ROWS, radial: 14 });
    const drops = kit.instanced(new THREE.SphereGeometry(1, 12, 8), tar(), 224);
    drops.frustumCulled = false;
    root.add(film.mesh, feeds.mesh, drops);
    const mat4 = new THREE.Matrix4();
    let count = 0;
    function bead(x, y, z, a, b = a, c = a) {
      if (a <= 0.0001) return;
      mat4.makeScale(a, b, c).setPosition(x, y, z);
      drops.setMatrixAt(count++, mat4);
    }

    // Distances on the face, measured down from the lip. Both layouts share the joint on the left
    // and the one above door 5. Only the small tributaries run over the boards.
    const paths = [];
    function run(start, dur, r, ...xy) {
      const pts = xy.map(([x, y]) => new THREE.Vector3(x, floor - y, 0.114 + r));
      const curve = new THREE.CatmullRomCurve3(pts);
      paths.push({ start, dur, r, curve, end: V() });
    }
    run(3.54, 1.98, 0.062, [-0.08,0.074], [-0.58,0.08], [-1.17,0.07], [-1.72,0.08], [-2.65,0.07]);
    run(4.26, 2.3, 0.045, [-0.58,0.07], [-0.575,-0.25], [-0.58,-1.04], [-0.58,-1.78]);
    run(4.91, 1.56, 0.031, [-1.72,0.08], [-1.74,0.41], [-1.72,0.97], [-1.73,1.51]);
    run(5.65, 1.3, 0.026, [-0.58,-1.07], [-0.97,-1.08], [-1.28,-1.05], [-1.77,-1.08]);
    run(3.85, 2.01, 0.048, [0.21,0.09], [0.56,0.08], [0.58,0.47], [0.575,1.38], [0.56,2.32]);
    run(4.61, 1.6, 0.032, [0.57,0.08], [0.59,-0.25], [0.56,-0.74], [0.58,-1.27]);
    // Secondary runs leave the joints. Their children inherit the point where
    // the parent has already arrived, including while the stain is draining.
    const rnd = kit.rng(1919);
    function branch(parent, at, length, angle, width, levels) {
      const source = paths[parent], start = source.start + source.dur * at + 0.13;
      const p = source.curve.getPoint(at);
      const xy = [[p.x, floor - p.y]];
      let x = p.x, y = floor - p.y;
      const bend = rnd.range(-0.82, 0.82);
      for (let j = 1; j < 6; j++) {
        const theta = angle + bend * (j / 5 - 0.35) + rnd.range(-0.26, 0.26);
        x += sin(theta) * length / 5;
        y += cos(theta) * length / 5;
        xy.push([x, y]);
      }
      const index = paths.length;
      run(start, 0.34 + length * 0.78, width, ...xy);
      if (levels > 0) for (const sd of [-1, 1]) {
        branch(index, rnd.range(0.38, 0.78), length * rnd.range(0.38, 0.68),
          angle + sd * rnd.range(0.51, 1.14), width * 0.52, levels - 1);
      }
    }
    branch(0, 0.28, 1.65, -0.47, 0.076, 2);
    branch(0, 0.57, 0.69, 0.23, 0.051, 1);
    branch(0, 0.86, 0.92, -0.98, 0.056, 2);
    branch(1, 0.43, 0.88, -2.09, 0.047, 2);
    branch(2, 0.48, 1.04, -0.37, 0.041, 1);
    branch(3, 0.54, 0.65, -2.37, 0.042, 1);
    branch(4, 0.56, 1.16, -0.32, 0.056, 1);
    // Islands of oil spread from the veins. Each lip has a broad, slow wave
    // and finer fingers which advance at different rates as the pressure rises.
    const lobes = [
      [0, 0.14, 0.59, 0.58], [0, 0.45, 0.75, 0.46], [0, 0.8, 0.64, 0.43],
      [1, 0.38, 0.42, 0.68], [2, 0.52, 0.65, 0.74], [3, 0.48, 0.61, 0.38],
      [4, 0.42, 0.35, 0.54], [6, 0.67, 0.37, 0.63],
    ].map(([index, at, w, h], i) => {
      const path = paths[index];
      return { p: path.curve.getPoint(at), start: path.start + path.dur * at + 0.19,
        w, h, phase: i * 1.87, dur: 0.85 + 0.67 * h };
    });
    const radial = 112, rings = 18;
    const stain = makeSurface(kit, tar(), { cols: radial, rows: rings * lobes.length });
    root.add(stain.mesh);
    const seep = makeStrands(kit, tar(), { count: paths.length, rows: ROWS, radial: 9 });
    root.add(seep.mesh);
    const pts = Array.from({ length: ROWS }, V), radii = new Float32Array(ROWS);
    const impacts = [];
    for (const [i, f] of FEEDS.entries()) {
      for (let t = f[4]; t < min(f[6], 6.6); t += f[5]) {
        if (f[3] > 0.07) impacts.push({ at: t, cue: ['wet', { strength: 0.18, bulk: 0.1, i }] });
        impacts.push({ at: t + 0.42, cue: ['wet', { strength: 0.21 + 3 * f[3], bulk: 0.33, i }] });
      }
    }
    const script = makeBeats({
      init: { pool: 0, spill: 0, flood: 0 },
      beats: [
        ...impacts,
        { at: 0.89, dur: 0.42, how: 'lunge', set: { pool: 0.37 } },
        { at: 1.56, dur: 0.31, how: 'smooth', set: { pool: 0.68 } },
        { at: 2.25, dur: 0.52, how: 'smooth', set: { pool: 1 }, cue: ['thud', { strength: 0.47, bulk: 0.68 }] },
        { at: 2.8, dur: 1.05, how: 'smooth', set: { spill: 1 }, cue: ['creak', { strength: 0.41, bulk: 0.65 }] },
        { at: 3.2, dur: 0.84, how: 'smooth', set: { flood: 0.21 }, cue: ['thud', { strength: 0.72, bulk: 0.85 }] },
        { at: 4.18, dur: 1.27, how: 'smooth', set: { flood: 0.63 }, cue: ['wet', { strength: 0.65, bulk: 0.55 }] },
        { at: 5.73, dur: 0.94, how: 'smooth', set: { flood: 1 }, cue: ['thud', { strength: 0.8, bulk: 1 }] },
        { at: 6.97, cue: ['wet', { strength: 0.5, bulk: 0.4 }] },
        { at: 7.86, cue: ['creak', { strength: 0.4, bulk: 0.55 }] },
        { at: 8.65, cue: ['wet', { strength: 0.67, bulk: 0.6 }] },
      ],
    });
    const strike = V(), point = V(), tips = FEEDS.map(V), runs = new Float32Array(COLS + 1);
    const follow = kit.follow({ hold: 0.08, cut: 0.24, rate: 2.6 });
    let prev = -1, lookX = 0;
    function sound(name, o) {
      const f = FEEDS[o.i];
      strike.set(f ? f[0] : 0, f && o.bulk < 0.2 ? 0.37 : floor, f ? f[1] : 0.1);
      kit.cue(name, { p: strike, strength: o.strength, bulk: o.bulk });
      if (f && o.bulk > 0.2) kit.interior?.touch(strike, o.strength, 0.18);
    }

    function pose(s, wake) {
      const still = s.phase === 'static', fs = s.fromStatic || 0;
      const t = still ? 0 : s.t, settle = still ? 1 : s.settle;
      const live = (1 - fs) * (1 - step(0.06, 1, settle));
      const w = wake || fs * (s.fromWake || 0), time = t;
      const pool = script.get('pool', t) * live, spill = script.get('spill', t) * (1 - step(0.52, 0.98, settle)) * (1 - fs);
      const flood = script.get('flood', t) * (1 - step(0.18, 0.76, settle)) * (1 - fs);
      count = 0;
      feeds.begin();
      for (let i = 0; i < FEEDS.length; i++) {
        const [x, z, len, R, first, period, pour] = FEEDS[i];
        const age = t < first ? t - first : (t - first) % period;
        const flow = step(pour, pour + 0.49, t) * live;
        const tension = a => a < 0 ? step(-first, 0, a) : 1 - step(0, 0.18, a % period) + step(0.27, period, a % period);
        const pull = tension(t - first);
        // A tug at the pinning point reaches the bulb later.
        const lag = (0.11 + 0.17 * len) * (1 + 0.38 * flow);
        const length = lerp(len + 0.49 * pull * live + 0.078 * w, 2 * h - 0.055, flow);
        const released = age < 0 || t - age >= min(pour, 6.6) ? 0 : 1 - step(0, 0.23, age);
        const endR = R * (0.6 + 0.47 * pull * live) * (1 - flow) * (1 - 0.76 * released * live);
        bead(x, h - 0.064, z, 1.87 * R, 0.063, 2.52 * R);
        for (let k = 0; k < ROWS; k++) {
          const u = k / (ROWS - 1);
          // The neck starts to recoil before the falling bulb tears free.
          const ahead = (1 - u) * lag;
          const d = u * (length + 0.49 * (tension(t + ahead - first) - pull) * (1 - flow) * live);
          const phase = (9 + i * 1.74) * d - (7 + i * 0.82) * time;
          const beadWave = 0.5 + 0.5 * sin(phase + 1.6 * sin(phase * 0.56 + i));
          const neck = (0.38 - 0.26 * pull * live) / sqrt(1 + d);
          const width = lerp(neck, 0.54 + 0.77 * beadWave ** 3 + 0.29 * cos(phase * 0.37), flow);
          radii[k] = R * (width + 0.9 * exp(-d * 10) + 0.36 * bell((length - d) / (R * 1.5)));
          const clock = time - u * lag;
          const sway = (0.021 * sin((3.3 + 0.35 * i) * clock + i) + 0.022 * sin(2.3 * clock - i)) * live;
          pts[k].set(x + sway * (0.29 + 0.71 * u) + 0.065 * w * lookX * u + 0.022 * flow * sin(d * 6 - time * 4 + i), h - 0.042 - d, z + 0.025 * sin(PI * u + i));
        }
        feeds.set(i, pts, radii);
        const tip = tips[i].copy(pts[ROWS - 1]);
        bead(tip.x, tip.y, tip.z, endR, endR * 1.3, endR);
        if (age >= 0 && age < 0.43 && t - age < min(pour, 6.6)) {
          const f = age / 0.42, r = R * live * (1 - step(0.91, 1, f));
          bead(tip.x, lerp(h - len - 0.54, floor + 0.06, f * f), tip.z, r, 1.38 * r, r);
        }
        if (flow > 0.2) kit.interior?.touch(tip, 0.25 * flow, 0.12);
      }
      feeds.done();

      // One continuous height field from the rear tiles round the lip to the face. The material
      // coordinate turns a quarter circle. Each tongue has a different length and pressure lag.
      for (let j = 0; j <= COLS; j++) {
        const u = j / COLS;
        runs[j] = 0.22 + 0.86 * bell((u - 0.12) / 0.063) + 1.96 * bell((u - 0.36) / 0.092)
          + 0.56 * bell((u - 0.54) / 0.04) + 1.39 * bell((u - 0.715) / 0.11) + 0.77 * bell((u - 0.94) / 0.045);
      }
      film.write((i, j, u, v, out) => {
        let x = 0.079 + (u - 0.5) * (0.64 + 0.092 * pool)
          + 0.018 * flood * sin(14 * v + 8 * u + 0.77 * time);
        const y = sin(31 * u + time * 2.6) + cos(17 * u - time * 1.8);
        const end = -0.31 + 0.29 * pool + 0.32 * spill + runs[j] * flood + 0.027 * y * live;
        const d = lerp(-1.05 + 0.09 * cos(9 * u), end, v);
        // The pool backs up against the folded boards just inside the lip.
        if (u < 0.3) x -= 0.089 * pool * bell((d + 0.16) / 0.19) * (1 - u / 0.3);
        const a = min(PI / 2, max(0, d / 0.119)), lip = 0.119 * PI / 2;
        const wave = sin(29 * d - 8 * time + 3 * u) * live;
        const thick = (0.04 + 0.084 * pool + 0.015 * y * live + 0.012 * wave) * (1 - 0.5 * step(0.2, 0.6, d))
          + 0.055 * bell((end - d - 0.05) / 0.07) + 0.033 * pool * bell((u - 0.62) / 0.1);
        const rim = Math.pow(max(0, 16 * u * (1 - u) * v * (1 - v)), 0.29);
        const r = 0.119 + rim * thick;
        out.set(x, floor + cos(a) * r - max(0, d - lip), min(0, d) + sin(a) * r);
        if (d < 0) out.y -= 0.119;
        else if (d < lip) out.y -= 0.119 * cos(a);
        if (out.z < 0.11) kit.keepOut(out, 0.006, j === 0 && !still ? 0.25 * pool : 0);
      });
      film.done();
      // Surface tension fattens the leading edge. The five drops travel with the grid,
      // emerging only as their respective tongues roll clear of the boards.
      for (const j of [10, 29, 43, 57, 75]) {
        film.at(DEPTH, j, point);
        const r = (0.024 + 0.011 * runs[j]) * step(0, 0.26, floor - point.y);
        bead(point.x, point.y + r, point.z + 0.021, r, r * (1.41 + 0.22 * sin(time * 5 + j)), r);
      }

      seep.begin();
      const wick = t * (1 - step(0, 0.77, settle)) * (1 - fs);
      stain.mesh.visible = wick > lobes[0].start;
      if (stain.mesh.visible) {
        // Each island returns to a point before the next begins. Two degenerate
        // rows separate them, so neighbouring fronts have no connecting faces.
        stain.write((i, j, u, v, out) => {
          const idx = min(lobes.length - 1, Math.floor(i / rings));
          const { p, start, w, h, phase, dur } = lobes[idx];
          const row = i - rings * idx;
          const a = 2 * PI * u;
          const f = step(start, start + dur, wick);
          const q = min(row, 16) / 16;
          const cap = row > 16 ? 0 : q;
          const axis = a + phase;
          const pulse = 0.52 * time + phase;
          const run = 0.5 + 0.5 * sin(7 * a + 1.9 * sin(3 * axis) + pulse);
          const reach = 0.89 + 0.13 * cos(3 * axis) + 0.14 * sin(5 * a - phase)
            + 0.076 * sin(11 * axis + 0.42 * time) + 0.13 * run;
          // A lengthening wave under the skin, ahead of the smaller hanging drops.
          const r = f * cap * reach;
          const fall = max(0, -sin(a)) * cap * f;
          const lip = bell((cap - 0.89) * 8);
          const bulge = 0.07 * (1 - cap * cap) + 0.033 * lip * (1 + run)
            + 0.024 * cos(13 * r - 3 * time + phase) * cap * (1 - cap);
          out.set(p.x + cos(a) * r * w, p.y + sin(a) * r * h - fall * (0.05 + 0.26 * run ** 3),
            0.117 + (row > 16 ? 0 : f * bulge));
        });
        stain.done();
        for (let n = 0; n < lobes.length; n++) {
          const { start, dur, phase } = lobes[n];
          const f = step(start, start + dur, wick);
          for (let j = 0; j < 6; j++) {
            const col = 66 + j * 6 + Math.round(3 * sin(j + phase));
            const size = f * (0.024 + 0.014 * sin(7 * j + phase));
            stain.at(n * rings + 15, col, point);
            bead(point.x, point.y, point.z, size, size * (1.5 + 0.55 * sin(4 * time + phase + j)), size);
          }
        }
      }
      seep.mesh.visible = wick > 3.54;
      if (seep.mesh.visible) for (let i = 0; i < paths.length; i++) {
        const { start, dur, r, curve, end } = paths[i];
        const f = step(start, start + dur, wick);
        const size = r * step(0, 0.06, f);
        for (let k = 0; k < ROWS; k++) {
          const u = k / (ROWS - 1), q = f * u;
          curve.getPoint(q, pts[k]);
          const b = sin(31 * q + i + 0.47 * sin(4 * time)) + 0.6 * cos(18 * q - 4 * time);
          if (i < 6) {
            pts[k].y += 0.022 * b * sin(PI * q);
            pts[k].x += 0.016 * sin(17 * q + i - time) * sin(PI * q);
          }
          radii[k] = size * (1.03 - u * 0.55 + 0.18 * b + 0.55 * bell((u - 0.96) * 13));
          if (k % 11 === 3 && i < 30) {
            const p = pts[k];
            bead(p.x - r * b, p.y + 0.8 * r * b, p.z, size * (1 - 0.5 * u));
          }
        }
        seep.set(i, pts, radii);
        end.copy(pts[ROWS - 1]);
        bead(end.x, end.y, end.z, size * 1.13, size * 1.51, size);
      }
      seep.done();
      drops.count = count;
      drops.instanceMatrix.needsUpdate = true;
      if (!still && fs < 0.5 && prev >= 0) script.cues(prev, t, sound);
      prev = still ? -1 : t;
    }
    root.userData.parts = FEEDS.map((f, i) => ({ name: 'feed ' + i, objects: [feeds.mesh], probe: () =>
      [0, 8, 16, 24, ROWS - 1].map(k => { const { p, r } = feeds.at(i, k); return [p.x, p.y, p.z, r]; }) }));
    root.userData.parts.push({ name: 'front', objects: [film.mesh], probe: () =>
      [10, 29, 43, 57, 75].map(j => [...film.at(DEPTH, j, V()).toArray(), 0.04]) });
    pose({ phase: 'static' }, 0);
    return { root, update(s) { pose(s, 0); }, look(s) {
      lookX = follow.update(Math.max(-1, Math.min(1, s.pointer.x * 2)), 0, s).yaw;
      pose({ phase: 'static' }, s.wake);
    } };
  },
};
