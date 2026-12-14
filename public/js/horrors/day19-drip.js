/* Day 19: the drip. A tall door. Tar hangs from the ceiling of the box, a black mass that swells in
 * three pulses, and long strands sag out of it, each with a drop on the end. Each strand stretches,
 * slowly and then faster, until its neck lets go: the drop falls to the floor and splats, and the
 * strand snaps back up and starts again. One strand swings over and leans on the folded door. The
 * thickest strand comes down the middle on a slow gather; everything stops dead, even the drops in
 * the air; then an eye opens in its drop and finds you, and it drops all the way to the floor, holds
 * there, and climbs back. After the eye opens it follows the pointer.
 * Motion: docs/MOTION.md. Strands stretch smooth and accelerating, the tip ahead of the thick end; a snap
 * at every break; one dead stop.
 * Static form: a hanging stalactite of tar with a drop on its tip, the eye in the drop shut. Woken by
 * the pointer: the drop sags a little and the eye opens a crack and looks at it. */
import { makeEye } from './eye.js';

const RINGS = 22, RADIAL = 9;
const STOP = 2.2, HOLD = 0.32;          // the dead stop; the eye opens as it ends
const OPEN = STOP + 0.02;               // in frozen time
const DROP = 2.85, LAND = 3.0;          // the long strand's plunge to the floor
const G = 6.5;                          // the fall, horror units a second squared


/* Many tubes in one geometry, so one draw call. Write each strand's points (`pts`, Vector3s)
 * and radii (`rad`), then call update(): positions and normals are rebuilt in place, with
 * rotation-minimising frames (the double reflection method) so nothing twists. */
function makeStrands(kit, material, count, rings, radial) {
  const { THREE } = kit;
  const cols = radial + 1, per = rings * cols, total = count * per;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uvs = new Float32Array(total * 2);
  const index = new (total > 65535 ? Uint32Array : Uint16Array)(count * (rings - 1) * radial * 6);
  let ii = 0;
  for (let s = 0; s < count; s++) for (let i = 0; i < rings; i++) for (let j = 0; j < cols; j++) {
    const v = s * per + i * cols + j;
    uvs[v * 2] = i / (rings - 1); uvs[v * 2 + 1] = j / radial;
    if (i < rings - 1 && j < radial) { const b = v + cols; index[ii++] = v; index[ii++] = v + 1; index[ii++] = b; index[ii++] = b; index[ii++] = v + 1; index[ii++] = b + 1; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = kit.mesh(g, material);
  mesh.frustumCulled = false;
  const strands = Array.from({ length: count }, () => ({ pts: Array.from({ length: rings }, () => new THREE.Vector3()), rad: new Float32Array(rings) }));
  const ca = new Float32Array(cols), sa = new Float32Array(cols);
  for (let j = 0; j < cols; j++) { ca[j] = Math.cos((j / radial) * Math.PI * 2); sa[j] = Math.sin((j / radial) * Math.PI * 2); }
  const T = new Float32Array(rings * 3), N = new Float32Array(rings * 3);
  mesh.strands = strands;
  mesh.update = () => {
    for (let s = 0; s < count; s++) {
      const P = strands[s].pts, R = strands[s].rad;
      for (let i = 0; i < rings; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(rings - 1, i + 1)];
        let tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z;
        const l = Math.hypot(tx, ty, tz);
        if (l < 1e-9) { if (i > 0) { tx = T[i * 3 - 3]; ty = T[i * 3 - 2]; tz = T[i * 3 - 1]; } else { tx = 0; ty = 1; tz = 0; } } else { tx /= l; ty /= l; tz /= l; }
        T[i * 3] = tx; T[i * 3 + 1] = ty; T[i * 3 + 2] = tz;
      }
      // first normal: anything perpendicular to the first tangent
      {
        let rx = 0, ry = 0, rz = 1;
        if (Math.abs(T[2]) > 0.9) { rx = 1; rz = 0; }
        let nx = T[1] * rz - T[2] * ry, ny = T[2] * rx - T[0] * rz, nz = T[0] * ry - T[1] * rx;
        const l = Math.hypot(nx, ny, nz); N[0] = nx / l; N[1] = ny / l; N[2] = nz / l;
      }
      for (let i = 1; i < rings; i++) {
        const k = i * 3, p = k - 3;
        const v1x = P[i].x - P[i - 1].x, v1y = P[i].y - P[i - 1].y, v1z = P[i].z - P[i - 1].z;
        const c1 = v1x * v1x + v1y * v1y + v1z * v1z;
        let nx = N[p], ny = N[p + 1], nz = N[p + 2];
        if (c1 > 1e-14) {
          const dn = (2 / c1) * (v1x * nx + v1y * ny + v1z * nz);
          nx -= dn * v1x; ny -= dn * v1y; nz -= dn * v1z;
          const dt = (2 / c1) * (v1x * T[p] + v1y * T[p + 1] + v1z * T[p + 2]);
          const v2x = T[k] - (T[p] - dt * v1x), v2y = T[k + 1] - (T[p + 1] - dt * v1y), v2z = T[k + 2] - (T[p + 2] - dt * v1z);
          const c2 = v2x * v2x + v2y * v2y + v2z * v2z;
          if (c2 > 1e-14) { const d2 = (2 / c2) * (v2x * nx + v2y * ny + v2z * nz); nx -= d2 * v2x; ny -= d2 * v2y; nz -= d2 * v2z; }
        }
        // keep it exactly perpendicular
        const d = nx * T[k] + ny * T[k + 1] + nz * T[k + 2];
        nx -= d * T[k]; ny -= d * T[k + 1]; nz -= d * T[k + 2];
        const l = Math.hypot(nx, ny, nz) || 1;
        N[k] = nx / l; N[k + 1] = ny / l; N[k + 2] = nz / l;
      }
      for (let i = 0; i < rings; i++) {
        const k = i * 3;
        const tx = T[k], ty = T[k + 1], tz = T[k + 2], nx = N[k], ny = N[k + 1], nz = N[k + 2];
        const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
        const px = P[i].x, py = P[i].y, pz = P[i].z, r = R[i];
        let o = (s * per + i * cols) * 3;
        for (let j = 0; j < cols; j++, o += 3) {
          const ox = nx * ca[j] + bx * sa[j], oy = ny * ca[j] + by * sa[j], oz = nz * ca[j] + bz * sa[j];
          pos[o] = px + ox * r; pos[o + 1] = py + oy * r; pos[o + 2] = pz + oz * r;
          nor[o] = ox; nor[o + 1] = oy; nor[o + 2] = oz;
        }
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  };
  return mesh;
}

export default {
  name: 'The drip',
  presentFor: 4.6,
  replayFrom: 0.2,

  build(kit) {
    const { THREE, PALETTE, ease, clamp01, lerp, motion: M } = kit;
    const root = new THREE.Group();
    const C = kit.cavity;
    const TOP = C.h / 2, FLOOR = -C.h / 2;

    const tarHex = kit.blend(PALETTE.ink, PALETTE.purple, 0.12);
    const tar = kit.mat(tarHex, { rough: 0.16 });
    const tarWet = kit.mat(tarHex, { rough: 0.1, transient: true });

    // ---- the mass: three lobes clinging under the ceiling
    const LOBES = [
      { x: 0.0, z: -0.44, r: 0.16, sy: 0.72, seed: 1 },
      { x: -0.2, z: -0.5, r: 0.12, sy: 0.8, seed: 2 },
      { x: 0.17, z: -0.53, r: 0.125, sy: 0.78, seed: 3 },
    ];
    const lobeGeo = new THREE.SphereGeometry(1, 28, 18);
    const lobes = LOBES.map(() => { const m = kit.mesh(lobeGeo, tar); root.add(m); return m; });

    // ---- the strands: one geometry. Each hangs from a lobe; `L` how far its drop hangs below the root.
    // Cycles: [start stretching, the neck lets go, length at the break]
    const S = [
      { name: 'main', lobe: 0, dx: 0.0, dz: 0.03, r0: 0.05, drop: 0.085, Ls: 0.36, L0: 0.36, seed: 11, cyc: [] },
      { name: 'back', lobe: 2, dx: 0.02, dz: -0.02, r0: 0.03, drop: 0.05, Ls: 0.1, L0: 0.14, seed: 12, cyc: [[0.5, 1.5, 0.95], [1.62, 2.95, 1.1]] },
      { name: 'left', lobe: 1, dx: -0.02, dz: 0.1, r0: 0.032, drop: 0.055, Ls: 0.03, L0: 0.12, seed: 13, cyc: [[0.42, 2.62, 0.78], [2.75, 3.95, 0.6]] },
      { name: 'front', lobe: 0, dx: 0.19, dz: 0.13, r0: 0.026, drop: 0.045, Ls: 0.03, L0: 0.1, seed: 14, cyc: [[0.32, 1.05, 0.55], [1.15, 2.0, 0.72], [2.62, 3.45, 0.6]] },
    ];
    const strands = makeStrands(kit, tar, S.length, RINGS, RADIAL);
    root.add(strands);
    const drops = kit.instanced(new THREE.SphereGeometry(1, 22, 14), tar, S.length);
    root.add(drops);

    // every break: a falling drop and, once it lands, a puddle
    const FALLS = [];
    S.forEach((st, j) => st.cyc.forEach(([a, b, Lm]) => FALLS.push({ j, a, b, Lm })));
    FALLS.sort((p, q) => p.b - q.b);
    const falling = kit.instanced(new THREE.SphereGeometry(1, 16, 10), tar, FALLS.length);
    const puddles = kit.instanced(new THREE.SphereGeometry(1, 20, 8), tarWet, FALLS.length);
    root.add(falling, puddles);

    // the eye, in the main drop
    const ER = 0.052;
    const eye = makeEye(kit, { radius: ER, pupil: 'slit', seed: 19, palette: { skin: tarHex, wet: kit.blend(tarHex, PALETTE.redDark, 0.35) } });
    root.add(eye.group);

    const fz = M.freeze([[STOP, HOLD, 0]]);
    const w0 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), sv = new THREE.Vector3(), v = new THREE.Vector3();
    const rootP = S.map(() => new THREE.Vector3()), tipP = S.map(() => new THREE.Vector3()), lobeC = LOBES.map(() => new THREE.Vector3());
    const view = new THREE.Vector3(0.0, 0.0, 6);

    // a lobe at frozen time tz: centre and radii
    const LB = { c: new THREE.Vector3(), sx: 0, sy: 0, sz: 0 };
    function lobeAt(i, tz, live) {
      const lb = LOBES[i];
      const swell = lerp(0.62, 1, M.snap(tz, 0.05, 0.42, 3) * 0.7 + 0.3 * M.ease.creep(tz / 0.55));
      let jolt = 0;
      for (const f of FALLS) jolt += Math.exp(-Math.pow((tz - f.b - 0.03) / 0.05, 2));
      jolt *= live;
      const br = M.heave(tz, lb.seed, 2.1) - 0.5;
      const sc = lerp(0.62, swell * (1 + 0.1 * br), live) * lb.r;
      LB.sy = sc * lb.sy * (1 - 0.06 * jolt); LB.sx = LB.sz = sc * (1 + 0.03 * jolt);
      LB.c.set(lb.x * lerp(0.8, 1, live), TOP - 0.03 - LB.sy, lb.z);
      // a slow wobble in each lobe, out of step with the others
      LB.c.x += 0.006 * live * Math.sin(tz * 2.3 + lb.seed * 2.1);
      LB.c.z += 0.005 * live * Math.sin(tz * 1.7 + lb.seed * 1.3);
      return LB;
    }
    const rootAt = (j, lob, out) => out.set(lob.c.x + S[j].dx, lob.c.y - lob.sy * 0.55, lob.c.z + S[j].dz);

    // how far a strand hangs at frozen time tz, and where its last break was
    function hang(st, tz) {
      let L = st.L0, base = st.L0, brk = -1;
      for (const [a, b, Lm] of st.cyc) {
        if (tz < a) break;
        if (tz < b) { const x = (tz - a) / (b - a); L = lerp(base, Lm, 0.45 * M.ease.creep(x) + 0.55 * M.ease.strike(x)); brk = -1; break; }
        // the neck lets go: the strand snaps back up in four frames and creeps on from there
        base = Lm * 0.3; brk = b;
        L = lerp(Lm - st.drop, base, M.ease.lunge((tz - b) / 0.07));
      }
      return { L, brk };
    }
    // the long strand: a slow gather that ends at once (the one jo-ha-kyu), a plunge to the floor, a climb
    function hangMain(st, tz) {
      let L = lerp(st.L0, 1.05, M.ease.jhk((tz - 0.35) / (STOP - 0.35)));
      const reach = TOP - 0.2 - (FLOOR + st.drop * 0.8);
      L = lerp(L, reach, M.ease.lunge((tz - DROP) / (LAND - DROP)));
      L = lerp(L, 0.95, M.ease.creep((tz - 3.75) / 0.85));
      return { L, brk: -1 };
    }
    // the lateral sway of a strand's tip: a slow drift, a flick to the side when it breaks, the left
    // strand's lean on the door
    function sway(j, st, tz, out) {
      out.set(0.05 * (M.heave(tz, st.seed, 2.3) - 0.5), 0, 0.04 * (M.heave(tz, st.seed + 5, 2.9) - 0.5));
      const side = j % 2 ? 1 : -1;
      for (const [, b] of st.cyc) if (tz > b) out.x += side * 0.05 * (M.ease.lunge((tz - b) / 0.08) - M.ease.creep((tz - b - 0.08) / 0.7));
      if (st.name === 'left') {
        const lean = M.ease.strike((tz - 1.35) / 0.3) - M.ease.creep((tz - 2.0) / 0.5);
        out.x -= 0.22 * clamp01(lean); out.z += 0.26 * clamp01(lean);
      }
      if (st.name === 'main') {
        out.x += 0.025 * Math.sin(tz * 1.7);
        out.z += 0.04 * M.ease.lunge((tz - DROP) / (LAND - DROP)) - 0.04 * M.ease.creep((tz - 3.75) / 0.85);
      }
      return out;
    }

    // the pointer while it performs: a held aim point, re-aimed in a three-frame cut once it has moved
    // and the hold is up (as day 1)
    const aimA = new THREE.Vector3(), aimB = new THREE.Vector3(), aimTo = new THREE.Vector3(), aimNow = new THREE.Vector3();
    const pAim = { at: -1e9, hold: 0, t: -1e9, n: 0, w0: 0, w1: 0 };
    function pointerAim(s, t) {
      if (t < pAim.t) { pAim.at = -1e9; pAim.w0 = pAim.w1 = 0; aimA.copy(view); aimB.copy(view); }
      pAim.t = t;
      const p = s.pointerNow;
      if (p) aimTo.set(p.x, p.y, Math.max(p.z, 0) + 0.3); else aimTo.copy(aimB);
      const want = p ? 1 : 0;
      const kk = Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3);
      const far = (p ? aimTo.distanceTo(aimB) : 0) + Math.abs(want - pAim.w1);
      if (far > 0.05 && (t - pAim.at > pAim.hold || (!p && pAim.w1 > 0.5))) {
        aimA.lerpVectors(aimA, aimB, kk); pAim.w0 = lerp(pAim.w0, pAim.w1, kk);
        aimB.copy(aimTo); pAim.w1 = want; pAim.at = t; pAim.n++; pAim.hold = 0.28 + 0.3 * M.hash(pAim.n, 47);
      }
      const k2 = Math.min(1, Math.floor(Math.max(0, t - pAim.at) * 60 + 1e-6) / 3);
      return { w: lerp(pAim.w0, pAim.w1, k2), p: aimNow.lerpVectors(aimA, aimB, k2) };
    }
    const gazeTo = (from, to) => {
      const dx = to.x - from.x, dy = to.y - from.y, dz = Math.max(0.2, to.z - from.z);
      return { yaw: Math.max(-0.6, Math.min(0.6, Math.atan2(dx, dz))), pitch: Math.max(-0.45, Math.min(0.45, Math.atan2(dy, Math.hypot(dx, dz)))) };
    };

    // woken: how far the eye opens, where it looks, how far the drop sags
    const woke = { open: 0, yaw: 0, pitch: 0, rise: 0 };
    const held = { open: 0, yaw: 0, pitch: 0, rise: 0 };
    const aimF = kit.follow({ hold: 0.45, cut: 0.7, rate: 1 });

    // sound: once per change, on the frame it happens; at most seven a second
    const heard = { t: -1e9, k: 0, now: 0, said: [] };
    const say = (name, o) => {
      const now = heard.now;
      while (heard.said.length && (now - heard.said[0] > 1 || now < heard.said[0])) heard.said.shift();
      if (heard.said.length >= 7) return;
      heard.said.push(now); kit.cue(name, o);
    };

    // ---- the lab's view: each strand thick end to drop, and the mass
    const pt = (p, rad) => [p.x, p.y, p.z, rad];
    const ring = (j, u) => { const i = Math.round(u * (RINGS - 1)); return pt(strands.strands[j].pts[i], strands.strands[j].rad[i]); };
    root.userData.parts = [
      { name: 'mass', objects: lobes, probe: () => lobes.map((m) => pt(m.position, m.scale.x)) },
      ...S.map((st, j) => ({ name: `strand ${st.name}`, group: 'strands', objects: j ? [] : [strands, drops, falling, puddles],
        probe: () => [ring(j, 0.35), ring(j, 0.7), pt(tipP[j], st.drop)] })),
      ...eye.parts(root),
    ];

    function update(s) {
      const stat = s.phase === 'static';
      const t = stat ? 0 : s.t;
      const tz = stat ? 0 : fz(t);
      const fs = stat ? 0 : (s.fromStatic || 0);
      heard.now = t;
      if (t < heard.t) heard.said.length = 0;
      const settle = stat ? 1 : Math.max(s.settle, fs);
      // a replay runs the settle backwards out of the clicked form, the woken offsets fading with it
      const W = stat ? woke : { open: held.open * fs, yaw: held.yaw * fs, pitch: held.pitch * fs, rise: held.rise * fs };
      if (stat) Object.assign(held, woke);
      const live = 1 - settle;   // the settle withdraws at an even speed
      const perform = !stat && fs === 0 && s.settle === 0;
      const press = stat ? 0 : 0.6 * live;

      // ---- the mass: swells in three pulses, breathes, and jolts up as each drop lets go
      for (let i = 0; i < LOBES.length; i++) {
        const L = lobeAt(i, tz, live);
        lobeC[i].copy(L.c);
        lobes[i].position.copy(L.c);
        lobes[i].scale.set(L.sx, L.sy, L.sz);
      }

      // ---- the strands
      for (let j = 0; j < S.length; j++) {
        const st = S[j];
        const R0 = rootAt(j, { c: lobeC[st.lobe], sy: lobes[st.lobe].scale.y }, rootP[j]);
        const h = j === 0 ? hangMain(st, tz) : hang(st, tz);
        const Lst = st.Ls + (j === 0 ? 0.045 * W.rise : 0);
        const L = lerp(h.L, Lst, settle);
        // the neck thins as it nears its break, and the drop swells into it
        let neck = 0;
        if (j > 0) for (const [a, b] of st.cyc) if (tz >= a && tz < b) neck = M.ease.strike((tz - a) / (b - a));
        neck *= live;
        const dr = lerp(st.drop * (j === 0 ? 0.62 : 0.4), st.drop * (1 + 0.25 * neck) * (h.brk >= 0 ? M.ease.creep((tz - h.brk) / 0.5) : 1), live);
        const P = strands.strands[j].pts, Rr = strands.strands[j].rad;
        for (let i = 0; i < RINGS; i++) {
          const u = i / (RINGS - 1);
          // the tip leads the sway and the thick end follows
          sway(j, st, tz - 0.16 * (1 - u), v).multiplyScalar(live * Math.pow(u, 1.3));
          P[i].set(R0.x + v.x, R0.y - L * u + dr * 0.55 * u, R0.z + v.z);
          const base = lerp(st.r0, st.r0 * 0.32, Math.pow(u, 0.7));
          const thin = 1 - 0.55 * neck * Math.exp(-Math.pow((u - 0.9) / 0.08, 2));
          Rr[i] = Math.max(0.004, base * thin * lerp(j === 0 ? 1 : 0.5, 1, live));
          if (i > 1 && !stat) kit.keepOut(P[i], Rr[i], press);
        }
        sway(j, st, tz, v).multiplyScalar(live);
        tipP[j].set(R0.x + v.x, R0.y - L, R0.z + v.z);
        if (!stat) kit.keepOut(tipP[j], dr, press);
        // the left strand's drop leans on the folded boards
        if (st.name === 'left' && !stat && kit.fold && live > 0) {
          const F = kit.fold, gap = tipP[j].x - dr - F.x1;
          if (gap < 0.03 && tipP[j].z > F.z0 && tipP[j].z < F.z1) kit.touch(w0.set(F.x1, tipP[j].y, tipP[j].z), 0.5 * live * clamp01(1 - gap / 0.03));
        }
        P[RINGS - 1].copy(tipP[j]).y += dr * 0.5;
        const stretch = j > 0 ? 1 + 0.18 * neck : 1 + 0.12 * live * M.ease.lunge((tz - DROP) / (LAND - DROP)) * (1 - M.ease.creep((tz - LAND) / 0.3));
        m4.compose(tipP[j], q0, sv.set(dr / Math.sqrt(stretch), dr * stretch, dr / Math.sqrt(stretch)));
        drops.setMatrixAt(j, m4);
      }
      strands.update(); drops.instanceMatrix.needsUpdate = true;

      // ---- the falls: each drop from the frame its neck breaks, fast, splat on the floor; frozen in the stop
      for (let n = 0; n < FALLS.length; n++) {
        const f = FALLS[n], st = S[f.j];
        let shown = false;
        if (!stat && tz >= f.b && live > 0) {
          // from where its tip was on the frame the neck broke
          const R0 = rootAt(f.j, lobeAt(st.lobe, f.b - 1e-4, 1), w0);
          sway(f.j, st, f.b, v);
          const x0 = R0.x + v.x, z0 = R0.z + v.z;
          const y0 = R0.y - f.Lm;
          const r = st.drop * 1.2;
          const tf = Math.sqrt(2 * Math.max(0, y0 - (FLOOR + r)) / G);
          const dt = tz - f.b;
          f.land = f.b + tf; f.x = x0; f.z = z0;
          if (dt < tf) {
            const sp = G * dt, ry = r * (1 + 0.12 * sp);
            m4.compose(v.set(x0, Math.max(FLOOR + ry + 0.002, y0 - 0.5 * G * dt * dt), z0), q0, sv.set(r / (1 + 0.06 * sp), ry, r / (1 + 0.06 * sp)));
            falling.setMatrixAt(n, m4); shown = true;
          }
          const k = M.ease.lunge((dt - tf) / 0.06) * 0.7 + 0.3 * M.ease.creep((dt - tf - 0.06) / 0.6);
          const pr = dt >= tf ? r * lerp(1.1, 2.1, k) * lerp(0.5, 1, live) : 0;
          m4.compose(v.set(x0, FLOOR + 0.012, z0), q0, sv.set(Math.max(pr, 1e-5), pr > 0 ? 0.01 : 1e-5, Math.max(pr, 1e-5)));
          puddles.setMatrixAt(n, m4);
        } else {
          m4.compose(v.set(0, FLOOR + 0.02, -0.5), q0, sv.set(1e-5, 1e-5, 1e-5)); puddles.setMatrixAt(n, m4);
        }
        if (!shown) { m4.compose(v.set(0, FLOOR + 0.02, -0.5), q0, sv.set(1e-5, 1e-5, 1e-5)); falling.setMatrixAt(n, m4); }
      }
      falling.instanceMatrix.needsUpdate = true; puddles.instanceMatrix.needsUpdate = true;

      // ---- the eye: in the main drop's face. It snaps open as the dead stop ends, stares, then follows
      // the pointer; before the stop the drop is blind
      const md = S[0];
      const ePos = v.copy(tipP[0]);
      const sc0 = lerp(0.7, 1, live);
      eye.group.position.set(ePos.x, ePos.y - 0.004, ePos.z + md.drop * sc0 * 0.62);
      eye.group.scale.setScalar(sc0);
      const opened = M.snap(tz, OPEN, 0.05, 2) * (1 - M.ease.creep((tz - 4.1) / 0.5) * 0.4);
      let gy = 0, gp = 0;
      if (!stat) {
        const aim = pointerAim(s, tz);
        const toView = gazeTo(eye.group.position, view);
        const toAim = gazeTo(eye.group.position, aim.p);
        gy = lerp(toView.yaw, toAim.yaw, aim.w * clamp01((tz - OPEN - 0.25) / 0.01)) + 0.012 * M.fixate(tz, 7);
        gp = lerp(toView.pitch, toAim.pitch, aim.w * clamp01((tz - OPEN - 0.25) / 0.01)) + 0.009 * M.fixate(tz, 9);
      }
      eye.setGaze(gy * live + W.yaw, gp * live + W.pitch);
      eye.setLids(0.85 * opened * live + W.open);
      eye.setPupil(lerp(0.2, 0.08, M.snap(tz, OPEN + 0.2, 0.05, 2)) * live + 0.24 * (1 - live));

      // ---- sound and contact
      if (!stat) {
        const crossed = (x) => heard.t < x && tz >= x;
        if (perform) {
          if (crossed(0.05)) say('wet', { p: lobeC[0], strength: 0.45, bulk: 0.8 });
          if (crossed(0.33)) say('creak', { p: lobeC[0], strength: 0.35, bulk: 0.7 });
          if (crossed(0.47)) say('thud', { p: lobeC[0], strength: 0.5, bulk: 0.9 });
          for (const f of FALLS) {
            if (crossed(f.b)) say('snap', { p: tipP[f.j], strength: 0.45, bulk: 0.15 });
            if (f.land !== undefined && crossed(f.land)) say('wet', { p: v.set(f.x, FLOOR, f.z), strength: 0.5, bulk: 0.35 });
            if (f.land !== undefined && tz >= f.land && tz < f.land + 0.05 && kit.interior) kit.interior.touch(v.set(f.x, FLOOR + 0.01, f.z), 0.5, 0.05);
          }
          if (crossed(1.5)) say('creak', { p: tipP[2], strength: 0.4, bulk: 0.3 });
          if (crossed(STOP - 0.01)) say('thud', { p: tipP[0], strength: 0.6, bulk: 0.6 });
          if (crossed(OPEN)) { say('snap', { p: eye.group.position, strength: 0.9, bulk: 0.3 }); say('wet', { p: eye.group.position, strength: 0.6, bulk: 0.1 }); }
          if (crossed(LAND)) say('thud', { p: tipP[0], strength: 0.9, bulk: 0.8 });
          if (tz >= LAND && tz < LAND + 0.4 && kit.interior) kit.interior.touch(tipP[0], 0.7, S[0].drop);
          if (crossed(3.75)) say('creak', { p: tipP[0], strength: 0.4, bulk: 0.6 });
        }
        if (s.dt > 0 && s.settle > 0 && s.settle < 1 && fs === 0) {
          if (heard.k === 0) say('creak', { p: lobeC[0], strength: 0.35, bulk: 0.7 });
          if (heard.k < 0.9 && s.settle >= 0.9) say('tick', { p: tipP[0], strength: 0.3, bulk: 0.2 });
        }
        heard.t = tz; heard.k = s.settle;
      }
    }

    return {
      root,
      update,
      // the static form, woken: the drop sags a little and the eye opens a crack to look at the pointer
      look(s) {
        const p = s.pointer;
        const g = gazeTo(eye.group.position, v.set(p.x, p.y, Math.max(p.z, 0) + 0.3));
        const a = aimF.update(g.yaw, g.pitch, s);
        woke.open = 0.38 * (s.wake ?? 1); woke.yaw = a.yaw; woke.pitch = a.pitch; woke.rise = s.wake ?? 1;
        try { update({ phase: 'static', settle: 1, t: 0, dt: s.dt, cavity: s.cavity }); } finally { woke.open = woke.yaw = woke.pitch = woke.rise = 0; }
      },
    };
  },
};
