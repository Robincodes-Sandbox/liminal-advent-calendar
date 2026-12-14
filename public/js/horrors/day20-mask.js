/* Day 20. The shell stays the same size after it breaks. Something much too large
 * for it draws one wet hand out after the other, opens them and hangs by the wrists. */
import { color, mix, smoothstep, uv, sin as sine, mx_noise_float, vec3 } from 'three/tsl';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeRig } from '../entities/rig.js';
import { makeSurface } from '../entities/surface.js';
import { makeStrands } from '../entities/strands.js';
import { makeStage } from '../entities/stage.js';
import { makeEyes } from './eye.js';
import { makeShell } from './day20-shell.js';

const { PI, sin, cos, exp, max, min } = Math;
const CHIPS = [1.55, 1.78, 1.95, 2.07, 2.16, 2.23], CAP = 2.35;
const KNOCK = [0.06, 0.83, 1.29, ...CHIPS];
const step = (a, b, t) => {
  const u = min(1, max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const square = x => x * x;
const bump = x => exp(-square(x));
const span = [0.99, 1.02, 0.97, 0.86, 0.68];
const angle = [0.03, -0.39, -0.87, -1.34, -1.87];
const N = 10;

export default {
  name: 'The hatchling',
  presentFor: 8.5,
  replayFrom: 2.48,

  build(kit) {
    const { THREE, PALETTE, lerp } = kit;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const points = n => Array.from({ length: n }, () => V());
    const root = new THREE.Group(), animal = new THREE.Group();
    const stage = makeStage(kit, { maxFrac: 0.72 }), M = makeMaterials(kit);
    const { shellSkin, srig, bCup, bCap, CAP_C, chips, lowY } = makeShell(kit, root, M);
    const script = makeBeats({
      init: { fly: 0, grow: 0, rise: 0, left: 0, right: 0, lean: 0, bow: 0, scan: 0, stare: 0, fold: 0 },
      beats: [
        ...KNOCK.slice(0, 3).map((at, i) => ({ at, cue: ['thud', { strength: 0.4 + i * 0.16, bulk: 0.55 }] })),
        { at: 0.12, dur: 1.4, how: 'smooth', set: { fly: 1 }, cue: ['scrape', { strength: 0.41, bulk: 0.48 }], cueAt: 0.55 },
        { at: 0.77, dur: 0.83, how: 'smooth', set: { grow: 1 } },
        ...CHIPS.map((at, i) => ({ at, cue: [i ? 'tick' : 'crumble', { strength: 0.34 + 0.05 * i, bulk: 0.24 }] })),
        { at: CAP, cue: ['snap', { strength: 0.86, bulk: 0.68 }] },
        { at: 2.48, dur: 0.46, how: 'smooth', set: { rise: 0.42 }, cue: ['wet', { strength: 0.41, bulk: 0.5 }] },
        { at: 2.96, dur: 0.91, how: 'smooth', set: { rise: 1 }, cue: ['creak', { strength: 0.55, bulk: 0.76 }] },
        { at: 3.13, dur: 0.73, how: 'smooth', set: { left: 0.55 } },
        { at: 3.38, dur: 0.82, how: 'smooth', set: { right: 0.62 }, cue: ['creak', { strength: 0.41, bulk: 0.49 }] },
        { at: 3.87, dur: 0.19, how: 'smooth', set: { left: 1 }, cue: ['snap', { strength: 0.55, bulk: 0.44 }], cueAt: 0.14 },
        { at: 4.22, dur: 0.29, how: 'smooth', set: { right: 1 }, cue: ['snap', { strength: 0.62, bulk: 0.48 }], cueAt: 0.24 },
        { at: 3.3, dur: 0.91, how: 'smooth', set: { scan: -1.13, lean: -0.19 } },
        { at: 4.27, dur: 0.86, how: 'smooth', set: { scan: 0.91, lean: 0.09 } },
        { at: 5.18, dur: 0.23, how: 'smooth', set: { stare: 1, scan: 0 }, cue: ['wet', { strength: 0.42, bulk: 0.23 }] },
        { at: 5.44, dur: 0.85, how: 'smooth', set: { fold: 1, lean: 0 } },
        { at: 5.8, dur: 0.54, how: 'smooth', set: { bow: 1 }, cue: ['creak', { strength: 0.69, bulk: 0.8 }] },
        { at: 6.34, dur: 0.21, how: 'smooth', set: { fold: 0 }, cue: ['snap', { strength: 0.91, bulk: 0.85 }], cueAt: 0.15 },
        { at: 6.73, dur: 0.68, how: 'smooth', set: { bow: 0, stare: 0 } },
        { at: 6.96, dur: 0.75, how: 'smooth', set: { left: 0 }, cue: ['wet', { strength: 0.37, bulk: 0.34 }] },
        { at: 7.12, dur: 0.69, how: 'smooth', set: { right: 0 } },
        { at: 7.58, dur: 0.86, how: 'smooth', set: { rise: 0 }, cue: ['wet', { strength: 0.56, bulk: 0.6 }], cueAt: 0.28 },
        { at: 7.7, dur: 0.78, how: 'smooth', set: { grow: 0 } },
        { at: 8.1, dur: 1.5, how: 'smooth', set: { fly: 0 }, cue: ['scrape', { strength: 0.37, bulk: 0.39 }], cueAt: 0.91 },
        { at: 9.62, cue: ['thud', { strength: 0.46, bulk: 0.55 }] },
      ],
    });

    // Breast, skull and finger bones share a skin. The pale parts are exposed horn.
    const rig = makeRig(kit, { radial: 12 });
    const hide = M.make('wet', '#151a22', { under: '#cbbb91', rim: 0.8, rough: 0.36,
      paint: base => base.mul(mx_noise_float(vec3(48, 26, 51).mul(uv().xyx)).mul(0.16).add(0.96)) });
    const breastR = u => 0.039 + 0.103 * bump((u - 0.54) / 0.175) + 0.009 * square(cos(34 * u)) + 0.018 * bump((u - 0.1) / 0.13);
    const body = rig.rod(12, { rings: 4, side: 24, radius: breastR, cap: 'round',
      under: (u, d) => 0.03 + 0.64 * (square(cos(u * 34 + 0.9 * d.z)) ** 3) * bump((u - 0.55) / 0.27) });
    const spine = points(13);
    const skull = rig.bone('mask', null, [0, 0, 0]);
    const dark = { under: () => 0.02 };
    // The profile is a single long sheath. The dark seam runs all the way from
    // the nape to the point. The eyes sit far back, under an overhanging shelf.
    const hood = new THREE.SphereGeometry(1, 64, 42);
    const p = hood.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const snout = step(-0.29, 1, z);
      const crown = bump((z + 0.23) / 0.51);
      const socket = bump((z + 0.1) / 0.22) * bump((y - 0.01) / 0.28);
      const crest = bump(x / 0.16) * max(0, y);
      p.setXYZ(i, x * (0.154 - 0.116 * snout - 0.039 * socket + 0.01 * cos(22 * z) * crown),
        y * (0.108 + 0.045 * crown - 0.065 * snout) + 0.044 * crest - 0.136 * snout ** 2,
        0.285 * z + 0.123 * snout + 0.044);
    }
    hood.computeVertexNormals();
    rig.solid(skull, hood, { under: a => {
      const seam = a.y + 0.017 + 0.136 * step(0.05, 0.45, a.z) ** 2;
      return (0.38 + 0.57 * step(-0.02, 0.014, seam)) * step(0, 0.011, Math.abs(seam));
    } });
    // Paired plates behind the orbits turn down like the barbs of a broken feather.
    for (const sd of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const plate = new THREE.SphereGeometry(1, 14, 10);
        const a = plate.attributes.position;
        for (let k = 0; k < a.count; k++) {
          const x = a.getX(k), y = a.getY(k), z = a.getZ(k), u = (1 - y) / 2;
          a.setXYZ(k, sd * (0.092 + 0.012 * j + 0.041 * u) + x * (0.025 - 0.021 * u),
            0.104 - 0.017 * j - u * (0.18 + 0.036 * j),
            -0.15 + 0.028 * j - u * (0.23 - 0.024 * j) + z * (0.057 - 0.049 * u));
        }
        plate.computeVertexNormals();
        rig.solid(skull, plate, j % 3 === 1 ? dark : { under: a => 0.12 + 0.69 * step(-0.26, 0.08, a.y) });
      }
      for (let j = 0; j < 4; j++) {
        const pore = new THREE.SphereGeometry(1, 12, 8);
        pore.scale(0.013 - 0.001 * j, 0.012, 0.021);
        const z = 0.2 + 0.145 * j, snout = step(-0.29, 1, z);
        const radius = Math.sqrt(1 - z * z - 0.36 ** 2);
        pore.translate(sd * radius * (0.153 - 0.116 * snout), 0.038 - 0.02 * snout - 0.136 * snout ** 2,
          0.285 * z + 0.123 * snout + 0.044);
        rig.solid(skull, pore, dark);
      }
    }
    const eyes = makeEyes(kit, 2, { pupil: 'slit', seed: 20, lidOpen: 0.82, palette: {
      shine: '#ffc36b', skin: '#18161c', sclera: '#92622d', iris: '#d8ae54', wet: '#682d38', deep: PALETTE.ink } });
    const sockets = [[-0.132,0.026,0.062,0.053], [0.132,0.026,0.062,0.053]];
    const web = M.make('wet', '#77543f', { side: 'double', rough: 0.56, rim: 0.42,
      paint(base) {
        const u = uv().x.mul(5), v = uv().y;
        const grain = mx_noise_float(uv().xyx.mul(vec3(37, 9, 3)));
        const vein = sine(u.mul(12.56).add(sine(v.mul(7).add(u.mul(4))).mul(0.63)).add(grain.mul(0.81))).abs();
        const threads = smoothstep(0.956, 1, vein).mul(smoothstep(0.18, 0.74, v));
        const edge = smoothstep(0.68, 0.99, v.add(grain.mul(0.17)));
        const parchment = mix(base, color('#bea775'), edge.mul(0.8).add(grain.mul(0.44)));
        return mix(parchment, color('#241820'), threads.mul(0.73).max(smoothstep(0.944, 1, v)));
      } });
    const wings = [-1, 1].map(sd => {
      const arm = rig.rod(4, { radius: u => 0.034 - u * 0.016 + 0.01 * bump((u - 0.5) / 0.09), under: () => 0.66 });
      const hook = rig.rod(3, { radius: u => 0.021 * (1 - u) + 0.001, under: () => 1 });
      const fingers = span.map(() => ({
        pts: points(N + 1),
        rod: rig.rod(N, { radius: u => 0.013 - 0.009 * u + 0.004 * bump((u - 0.5) / 0.06), side: 8, under: () => 0.91 }),
      }));
      const skin = makeSurface(kit, web, { cols: 80, rows: 30 });
      animal.add(skin.mesh);
      return { sd, arm, hook, fingers, skin, a: points(5), thumb: points(4), size: 0 };
    });
    // The last filaments of albumen draw out between the forearms and the broken cup.
    const threads = makeStrands(kit, M.make('wet', '#a08959', { rim: 0.52, rough: 0.23 }),
      { count: 6, rows: 20, radial: 7 });
    const strand = points(20), widths = new Float32Array(20);
    animal.add(threads.mesh);
    const skin = rig.build(hide);
    animal.add(skin, eyes.group);
    root.add(animal);

    const rest = V(0.14, 0, -0.62), destination = V(), pos = V(), target = V(), axis = V(), rot = new THREE.Euler();
    const q = new THREE.Quaternion(), qa = q.clone(), centre = V(), point = V(), along = V(), across = V();
    const extension = new Float32Array(N + 1);
    const follow = kit.follow({ hold: 0.24, cut: 0.41, rate: 2 });
    let prev = -1, replay = false, aimX = 0, aimY = 0;
    const say = (name, o) => kit.cue(name, { ...o, p: pos });

    function pose(s, wake = 0) {
      const still = s.phase === 'static', fs = s.fromStatic || 0;
      const t = still ? 0 : s.t, w = wake || fs * (s.fromWake || 0);
      if (still) replay = false;
      else if (fs > 0) replay = true;
      const g = (ch, lag = 0) => still ? 0 : script.get(ch, t - lag) * (1 - fs);
      const fly = g('fly'), grow = g('grow'), rise = g('rise'), bow = g('bow');
      const press = s.phase === 'present' ? 0.6 : 0;
      stage.view();
      const radius = 1.47;
      stage.toward(stage.cam.pos.length() - 3.4, destination);
      stage.safe(destination, 3.1, destination);
      const big = min(2.22, stage.maxScale(destination, radius), 2.22 * stage.fitView(destination, radius * 2.22));
      destination.y -= 0.41 * big;
      let rock = 0;
      if (!still && !replay) for (let k = 0; k < KNOCK.length; k++) {
        const d = t - KNOCK[k];
        if (d > 0) rock += (k % 2 ? -1 : 1) * 0.18 * sin(21 * d) * exp(-4.1 * d);
      }
      rest.y = -0.49 - lowY(-0.23 + rock) * 0.9;
      stage.route(fly, rest, destination, pos);
      const out = step(0.42, 1.4, pos.z);
      const S = lerp(0.9, max(1, big), out * grow);
      pos.y += 0.12 * step(0, 0.22, fly) * (1 - out) + 0.052 * sin(3.8 * t) * out;
      pos.x += 0.07 * sin(1.75 * t) * out - 0.34 * bump((pos.z + 0.1) / 0.23) * step(0, 0.16, fly);
      if (pos.z < 0.46) kit.keepOut(pos, 0.229 * S, press);
      target.subVectors(stage.cam.pos, pos);
      q.setFromEuler(rot.set(-Math.atan2(target.y, target.z) * out + 0.09 * bow, out * Math.atan2(target.x, target.z),
        -0.23 * (1 - out) + rock + g('lean') + 0.045 * out * sin(3.9 * t), 'YXZ'));
      animal.position.copy(pos); animal.quaternion.copy(q); animal.scale.setScalar(S);
      bCup.position.copy(pos); bCup.quaternion.copy(q); bCup.scale.setScalar(S);
      for (let i = 0; i <= chips.length; i++) {
        const cap = i === chips.length, c = chips[i], b = cap ? bCap : c.b;
        const d = t - (cap ? CAP : CHIPS[i]);
        const shown = !still && !replay && d < 1.95;
        b.scale.setScalar(shown ? S * (1 - step(1.52, 1.95, d)) : 0.00001);
        b.position.copy(cap ? CAP_C : c.c).multiplyScalar(S).applyQuaternion(q).add(pos);
        b.quaternion.copy(q);
        if (!shown || d <= 0) continue;
        const drag = (1 - exp(-1.2 * d)) / 1.2;
        if (cap) point.set(-2.4, 3.2, 2.4);
        else {
          point.copy(c.out).applyQuaternion(q).multiplyScalar(1.5 * c.kick);
          point.y += c.up; point.z += 0.5;
        }
        b.position.addScaledVector(point, drag); b.position.y -= 5.8 * (d - drag);
        b.quaternion.premultiply(qa.setFromAxisAngle(cap ? axis.set(0.5, 0, 0.85).normalize() : c.axis, d * (cap ? 6.5 : c.spin)));
      }
      srig.update();
      const visible = still || replay || t >= CAP;
      animal.visible = visible;
      const face = 0.38 + 0.62 * step(0.08, 0.71, rise);
      const open = visible ? (replay || still ? 1 : step(CAP, CAP + 0.24, t)) : 0;
      const neckY = 0.03 + 0.15 * open + 0.64 * rise + 0.043 * w;
      const sweep = rise * (0.17 * g('scan', 0.19) + 0.039 * sin(2.1 * t));
      for (let k = 0; k < spine.length; k++) {
        const u = k / 12, free = step(0.13, 0.51, lerp(-0.15, neckY, u));
        const craning = step(0.63, 1, u) * rise;
        spine[k].set(free * sweep * u, lerp(-0.15, neckY, u) - craning * (0.09 + 0.22 * bow),
          free * (0.066 - 0.105 * rise) + craning * (0.22 + 0.35 * bow));
      }
      body.set(spine, { girth: u => (0.78 + 0.22 * rise) * (1 + 0.027 * rise * sin(t * 5 - 3 * u)), across: () => 0.82 });
      centre.copy(spine[12]); centre.y += 0.059 * face;
      const yaw = g('scan') + 0.5 * aimX * w + 0.12 * sin(4 * t) * rise;
      skull.position.copy(centre);
      skull.quaternion.setFromEuler(rot.set(0.11 + 0.22 * g('stare') + 0.15 * bow - w * 0.35 * aimY, yaw, (0.12 * sin(2 * t) - 0.51 * g('stare')) * rise, 'YXZ'));
      skull.scale.setScalar(face);
      for (let i = 0; i < sockets.length; i++) {
        const a = sockets[i], eye = eyes.at(i);
        point.set(a[0], a[1], a[2]).multiplyScalar(face).applyQuaternion(skull.quaternion).add(centre);
        qa.setFromAxisAngle(axis.set(0, 1, 0), i ? 1.11 : -1.11).premultiply(skull.quaternion);
        eye.place(point, qa, a[3] * face);
        eye.setLids(0.27 + 0.74 * rise + 0.54 * w - 0.59 * bump((t - 4.59 - 0.062 * i) / 0.079));
        eye.setShine(0.23 + 0.76 * g('stare') + 0.67 * w);
        eye.setPupil(0.43 - 0.26 * g('stare'));
        eye.setGaze((i ? -0.33 : 0.33) - yaw * 0.38 + w * aimX + (s.pointerNow ? s.pointerNow.x * 0.32 * rise : 0),
          0.13 * rise + w * aimY + (s.pointerNow ? s.pointerNow.y * 0.28 * rise : 0));
      }

      // The humerus and forearm form the steep leading edge. Fingers unfurl from
      // one wrist. Each lags its neighbour, with the loose skin between them bowed by the stroke.
      threads.begin();
      for (const wing of wings) {
        const { sd, a, thumb, fingers } = wing;
        const hand = sd < 0 ? 'left' : 'right';
        const f = g(hand) * step(0.4, 0.82, rise);
        const delay = sd < 0 ? 0 : 0.13;
        const gather = g('fold', delay);
        const phase = (min(4.8, t - 3) * step(0, 0.45, rise) - delay) * (sd < 0 ? 2.11 : 2.68);
        const lift = 0.15 * sin(phase) + 0.11 * sd + 0.22 * gather;
        const size = wing.size = 0.033 + 0.967 * f;
        const yaw = 0.24 * sin(phase - 0.4) + 1.18 * gather;
        const sx = sd * size * cos(yaw), sz = size * sin(yaw);
        a[0].copy(spine[8]); a[0].x += sd * (0.066 + 0.034 * rise);
        a[2].copy(a[0]).add(point.set(0.18 * sx, (0.08 + 0.5 * lift) * size, (0.1 * sz - 0.105 * size)));
        a[1].lerpVectors(a[0], a[2], 0.5); a[1].y += 0.02 * size;
        a[4].copy(a[0]).add(point.set(0.41 * sx, (0.42 + lift) * size, 0.41 * sz));
        a[3].lerpVectors(a[2], a[4], 0.5); a[3].x -= 0.018 * sx;
        wing.arm.set(a, { girth: () => size });
        for (let k = 0; k <= 3; k++) thumb[k].copy(a[4]).add(point.set(0.013 * sx * k, size * (0.1 * k - 0.022 * k * k), size * 0.015 * k * k));
        wing.hook.set(thumb, { girth: () => size });
        // A fold travels outwards from the wrist. All five fingers keep the same local scale.
        for (let k = 0; k <= N; k++) extension[k] = g(hand, 0.17 * k / N) * step(0.4, 0.82, rise);
        const girth = u => min(size, 0.033 + 0.967 * extension[Math.floor(u * N)]);
        for (let j = 0; j < fingers.length; j++) {
          const { pts, rod } = fingers[j];
          pts[0].copy(a[4]);
          for (let k = 1; k <= N; k++) {
            const u = (k - 0.5) / N;
            const fan = (extension[k] + extension[k - 1]) * 0.5;
            const open = step(0.14 + 0.028 * j, 0.91 + 0.018 * j, fan);
            const curl = (1 - open) * 1.14 * u;
            const arc = 0.25 - 0.28 * step(0.32, 0.52, u) - 0.24 * step(0.75, 0.9, u);
            const theta = lerp(-0.98 + (2 - j) * 0.21, angle[j], open) + arc - curl * 0.2 - 0.45 * gather - 0.14 * sin(phase - 1.5 * u);
            const sweep = 0.24 * sin(phase - u * 1.27 - j * 0.12) + 0.96 * g('fold', 0.17 * u + delay) + curl;
            const len = span[j] * (0.033 + 0.967 * fan) / N;
            pts[k].copy(pts[k - 1]).add(point.set(sd * cos(theta) * cos(sweep), sin(theta), cos(theta) * sin(sweep)).multiplyScalar(len));
          }
          rod.set(pts, { girth });
        }
        const billow = 0.065 + 0.036 * sin(phase - 0.65);
        wing.skin.write((i, j, u, v, out) => {
          const idx = min(4, Math.floor(5 * u)), w = 5 * u - idx, belly = sin(PI * w);
          const l = fingers[idx].pts;
          // Pull the trailing edge in between fingertips. Leave the bone edges exactly pinned.
          const s = v * N * (1 - 0.078 * belly * v ** 3 + 0.018 * belly * sin(19 * w + idx) * v ** 5), k = min(N - 1, Math.floor(s));
          along.lerpVectors(l[k], l[k + 1], s - k);
          if (idx < 4) {
            const r = fingers[idx + 1].pts;
            across.lerpVectors(r[k], r[k + 1], s - k);
          } else {
            // The inner panel runs back along the forearm, around the elbow to the shoulder.
            const d = 4 * s / N, joint = min(3, Math.floor(d));
            across.lerpVectors(a[4 - joint], a[3 - joint], d - joint);
          }
          out.lerpVectors(along, across, w);
          const wrinkle = (0.018 - 0.014 * f) * sin(PI * 6 * w + 2 * v);
          const depth = size * belly * v * (billow * sin(PI * v * 0.85) + wrinkle);
          out.z += depth * cos(yaw); out.x -= sd * depth * sin(yaw);
        });
        wing.skin.done();
        for (let j = 0; j < 3; j++) {
          const index = (sd < 0 ? 0 : 3) + j;
          const r = step(0.09, 0.56, f);
          along.lerpVectors(a[2], a[4], 0.17 + j * 0.36);
          across.set(sd * (0.184 - 0.013 * j), 0.037, 0.04 + 0.029 * j);
          for (let k = 0; k < strand.length; k++) {
            const u = k / (strand.length - 1);
            strand[k].lerpVectors(along, across, u);
            strand[k].x -= sd * sin(PI * u) * (0.029 + j * 0.018 + 0.021 * sin(phase - u * 2));
            strand[k].y -= 0.093 * sin(PI * u);
            strand[k].z += (0.056 + 0.021 * sin(t * 3 + j)) * sin(PI * u);
            widths[k] = r * (0.0031 + 0.014 * (1 - sin(PI * u)) ** 4 + 0.006 * bump((u - 0.56 - 0.29 * sin(phase + j)) / 0.066));
          }
          threads.set(index, strand, widths);
        }
      }
      threads.done();
      threads.mesh.visible = rise > 0.4;
      rig.update();
      if (press && pos.z < 0) kit.interior?.touch(pos, 0.5, 0.24);
      if (!still && prev >= 0 && fs < 0.5) script.cues(prev, t, say);
      prev = still ? -1 : t;
    }
    const at = (v, r) => {
      point.copy(v).multiplyScalar(animal.scale.x).applyQuaternion(animal.quaternion).add(pos);
      return [point.x, point.y, point.z, r * animal.scale.x];
    };
    const origin = V(0, 0, 0);
    root.userData.parts = [
      { name: 'cup', objects: [shellSkin], probe: () => [at(origin, 0.2)] },
      { name: 'mask', objects: [skin, eyes.group], probe: () => [at(centre, 0.18 * skull.scale.x)] },
      ...wings.map(l => ({ name: l.sd < 0 ? 'left hand' : 'right hand', objects: [skin, l.skin.mesh], frame: () => animal.quaternion.toArray(),
        probe: () => [...l.a, ...l.fingers[0].pts.slice(1)].map(v => at(v, 0.013 * l.size)) })),
    ];
    root.userData.chains = () => wings.flatMap(l => {
      const collar = at(l.a[4], 0.15 * l.size);
      return l.fingers.map((d, i) => ({ name: l.sd + ' finger ' + i, collar,
        pts: d.pts.map((v, k) => at(v, d.rod.frameAt(k / N).r)) }));
    });
    pose({ phase: 'static' });
    return { root, update(s) { pose(s); }, look(s) {
      const a = follow.update(s.pointer.x, s.pointer.y, s);
      aimX = a.yaw; aimY = a.pitch;
      pose({ phase: 'static' }, s.wake);
    } };
  },
};
