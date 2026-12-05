/* Day 6: moths. A moth is pinned to the back wall with its wings shut. They open in one cut and
 * show two eyes, the dull eye-spots on its hindwings, which fix on the viewer. The floor of the box
 * is open onto a night sky (interiors.js, 'sky'), and moths come up out of it one after another, far
 * more than could have been there, each flicking its wings on held frames and gliding between, and
 * circle in front of the door with their backs, and so their eyes, always turned to the viewer. The
 * wings are dusty grey-brown with veins and a scale texture, lit through at the edges. The big ones
 * are slower in everything. All at once they stop dead in the air, turn square to the viewer
 * together and open their wings flat: forty eyes. The wings shut together and they go back down,
 * one at a time, each pulled the last of the way, and the pinned one's wings jerk at every one that
 * leaves or comes back. Motion: docs/MOTION.md.
 * Static form: the pinned moth alone, wings open and a little uneven, its eyes looking down and away.
 * Woken by the pointer: the wings lift a crack against the pin, and the eyes hold, then turn to the
 * pointer in one cut. */

import { attribute, float, vec2, vec3, color, mix, smoothstep, abs, length, fract, sin, fwidth, luminance, mx_noise_float, dot, select, normalViewGeometry, positionView } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export default {
  name: 'Moths',
  presentFor: 4.25,
  // a replay starts once the pinned one's wings are open, as they are at rest, so it comes out of the static
  // form (s.fromStatic) and the others rise round it
  replayFrom: 0.12,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, motion: M } = kit;
    const r = kit.rng(606);
    const root = new THREE.Group();
    const D = kit.cavity.d, FLOOR = -kit.cavity.h / 2;

    const N = 21;                     // the pinned one, then the rest
    const MS = 1.25;                  // the pinned one's size
    const HX = 0.006;                 // wing hinge offset from the body's axis
    const E = new THREE.Vector2(0.05, -0.037);    // the eye-spot, on the hindwing
    const P0 = new THREE.Vector3(0.04, 0.2, -D + 0.024);
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.14));
    const STOP = 2.6, TURN = 2.62, RET = 3.02;
    const U = kit.uniforms;

    // ---- Parts. Moth space: the body along +y (head up), wings out along x, the back (and the eyes) +z.
    // A wing is a fan from its root out to the outline, so the shader knows how far out (f) and how
    // far round (u) each point is: veins run along u, the bands and the margin follow f.
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.012);
    wingShape.bezierCurveTo(0.02, 0.05, 0.07, 0.062, 0.104, 0.046);
    wingShape.bezierCurveTo(0.11, 0.03, 0.095, 0.012, 0.072, 0.002);
    wingShape.bezierCurveTo(0.095, -0.02, 0.09, -0.06, 0.06, -0.068);
    wingShape.bezierCurveTo(0.03, -0.074, 0.008, -0.05, 0, -0.022);
    const rim = new THREE.CurvePath();
    for (const c of wingShape.curves) rim.add(c);
    const NU = 48, NF = 7, O = new THREE.Vector2(0, -0.005);
    const edge = rim.getSpacedPoints(NU - 1);
    const wpos = [], wfan = [], wc = [], wnrm = [], widx = [];
    for (let j = 0; j < NU; j++) for (let k = 0; k < NF; k++) {
      const f = Math.pow(k / (NF - 1), 0.8);
      const x = O.x + (edge[j].x - O.x) * f, y = O.y + (edge[j].y - O.y) * f;
      wpos.push(x, y, 0); wnrm.push(0, 0, 1); wc.push(x, y); wfan.push(j / (NU - 1), k / (NF - 1));
    }
    for (let j = 0; j < NU - 1; j++) for (let k = 0; k < NF - 1; k++) {
      const a = j * NF + k, b = a + NF;
      widx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3));
    wingGeo.setAttribute('normal', new THREE.Float32BufferAttribute(wnrm, 3));
    wingGeo.setAttribute('wc', new THREE.Float32BufferAttribute(wc, 2));
    wingGeo.setAttribute('fan', new THREE.Float32BufferAttribute(wfan, 2));
    wingGeo.setIndex(widx);
    // per wing: the pupil's offset in wing space (x, y), how far the eye is shown (z), a seed whose
    // fraction is how pale (w: the pinned one has been in the dark longest)
    const waArr = new Float32Array(2 * N * 4);
    const wa = new THREE.InstancedBufferAttribute(waArr, 4);
    wa.setUsage(THREE.DynamicDrawUsage);
    wingGeo.setAttribute('wa', wa);

    const wingMat = kit.mat(PALETTE.grey, { rough: 0.97, side: 'double' });
    {
      const p = attribute('wc', 'vec2'), fan = attribute('fan', 'vec2'), A = attribute('wa', 'vec4');
      const u = fan.x, f = fan.y;
      const aa = (w, x) => { const d = fwidth(x).mul(0.8).max(1e-5); return smoothstep(float(w).add(d), float(w).sub(d), x); };
      // forewing above the line from the root to the notch, hindwing below
      const fore = smoothstep(-0.003, 0.003, p.y.sub(p.x.mul(0.097)).add(0.005));
      const n1 = mx_noise_float(vec3(p.mul(90), A.w)), n2 = mx_noise_float(vec3(p.mul(420), A.w.add(5)));
      let c = mix(color('#5C4737'), color('#53493F'), fore);
      c = mix(color('#2A231F'), c, smoothstep(0.04, 0.42, f.add(n1.mul(0.05))));
      c = mix(c, color('#6C6359'), smoothstep(0.8, 0.93, f).mul(0.55));
      // the line across both wings, wavy, dark with a pale edge outside it
      const pm = f.sub(0.66).sub(sin(u.mul(52)).mul(0.016)).sub(n1.mul(0.025));
      c = mix(c, color('#231D1A'), aa(0.016, abs(pm.add(0.008))).mul(0.8));
      c = mix(c, color('#7D7366'), aa(0.012, abs(pm.sub(0.016))).mul(0.45));
      // a dark smudge at the forewing's leading edge and a faint discal mark
      c = mix(c, color('#2C2522'), smoothstep(0.12, 0.0, u).mul(smoothstep(0.2, 0.6, f)).mul(0.5));
      c = mix(c, color('#2C2522'), aa(0.006, length(p.sub(vec2(0.052, 0.03)).mul(vec2(1, 1.6)))).mul(0.5));
      // veins from the root, darker than the scales between them
      const vx = u.mul(15), dv = abs(fract(vx).sub(0.5)).oneMinus().sub(0.5);
      const vein = smoothstep(fwidth(vx).add(0.07), 0.07, dv).mul(smoothstep(0.12, 0.3, f)).mul(smoothstep(0.97, 0.85, f));
      c = c.mul(float(1).sub(vein.mul(0.3)));
      // scales: soft mottling, and a fine grain that fades out before it can shimmer
      const fine = smoothstep(1.2, 0.4, fwidth(p.x.mul(420)));
      c = c.mul(n1.mul(0.12).add(1)).mul(n2.mul(0.16).mul(fine).add(1));
      // the eye: one per wing, small and dull, not round, the ring a little uneven
      const w = vec2(mx_noise_float(vec3(p.mul(240), A.w.add(9))), mx_noise_float(vec3(p.mul(240), A.w.add(13)))).mul(0.0014);
      const q = p.sub(vec2(E.x, E.y)).add(w).mul(vec2(1, 1.18));
      const rr = length(q);
      // the eye is half hidden in the scales until it is shown, as a real one is under the forewing
      const hind = float(1).sub(fore).mul(A.z.mul(0.7).add(0.3)), tone = fract(A.w).mul(2);
      c = mix(c, color('#6F6458'), aa(0.0175, rr).mul(0.6).mul(hind));
      c = mix(c, color('#1C1714'), aa(0.0148, rr).mul(hind));
      c = mix(c, mix(color('#86643A'), color('#5B4127'), smoothstep(0.004, 0.0115, rr)), aa(0.0116, rr).mul(hind));
      const pq = p.sub(vec2(E.x, E.y)).sub(A.xy).add(w.mul(0.5));
      c = mix(c, color('#14110E'), aa(0.0056, length(pq.mul(vec2(1, 1.1)))).mul(hind));
      c = mix(c, color('#A79D8C'), aa(0.0015, length(pq.sub(vec2(-0.0018, 0.0019)))).mul(0.75).mul(hind));
      // the pinned one, paler; and the fringe, lit through from behind
      c = mix(c, color('#8C8173'), tone.mul(0.18));
      const fringe = smoothstep(0.9, 0.99, f);
      c = mix(c, color('#857A6B'), fringe.mul(0.5));
      const l = luminance(c);
      wingMat.colorNode = mix(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), U.grey);
      wingMat.emissiveNode = color('#B88A52').mul(fringe.mul(0.09).add(smoothstep(0.75, 0.99, f).mul(0.03))).mul(float(1).sub(U.grey));
      // a worn margin: the edge bitten in a little here and there
      const bite = mx_noise_float(vec3(u.mul(38), A.w, 2)).max(0).mul(0.05);
      // a thin sheet lit on whichever side faces the eye; the left wings are mirrored, which turns their
      // winding over, so the usual front/back flip would light them from behind
      const nv = normalViewGeometry.normalize();
      wingMat.normalNode = select(dot(nv, positionView).lessThan(0), nv, nv.negate());
      wingMat.maskNode = f.lessThan(float(0.995).sub(bite));
    }
    const wings = kit.instanced(wingGeo, wingMat, 2 * N);

    // a thin body: furred thorax, an abdomen tapering back, two feathered antennae
    const prof = [[0, -0.044], [0.0028, -0.04], [0.0048, -0.024], [0.0058, -0.006], [0.0078, 0.004], [0.0076, 0.018], [0.0048, 0.025], [0.0042, 0.03], [0, 0.034]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const bodyParts = [new THREE.LatheGeometry(prof, 10)];
    const fea = new THREE.Shape();
    fea.moveTo(0, 0); fea.quadraticCurveTo(0.0046, 0.014, 0, 0.03); fea.quadraticCurveTo(-0.0046, 0.014, 0, 0);
    for (const sd of [-1, 1]) {
      const a = new THREE.ShapeGeometry(fea, 4);
      a.rotateZ(-sd * 0.5); a.translate(sd * 0.002, 0.03, 0.003);
      bodyParts.push(a);
    }
    const bodyGeo = mergeGeometries(bodyParts.map((g) => { g.deleteAttribute('uv'); return g; }));
    const body = kit.instanced(bodyGeo, kit.mat('#3A312B', { rough: 0.95, side: 'double' }), N);
    const parts = [wings, body];
    for (const x of parts) { x.frustumCulled = false; root.add(x); }

    // the pin, through the pinned one's back into the wall (and not past it)
    const PIN = 0.042;
    const shaft = kit.mesh(new THREE.CylinderGeometry(0.0018, 0.0018, P0.z + PIN - (-D + 0.002), 6),
      kit.mat(PALETTE.slate, { rough: 0.4, metal: 0.6 }));
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(P0.x, P0.y, (P0.z + PIN + (-D + 0.002)) / 2);
    const pinHead = kit.mesh(new THREE.SphereGeometry(0.0065, 12, 8), kit.mat(PALETTE.redDark, { rough: 0.5 }));
    pinHead.position.set(P0.x, P0.y, P0.z + PIN);
    root.add(shaft, pinHead);

    // the camera, in root space, for the eyes and for which way the backs face
    const camWorld = new THREE.Vector3(0, 0, 10), cam = new THREE.Vector3();
    body.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera) camera.getWorldPosition(camWorld); };

    // ---- How a wing beats: a few quick flicks, each a held frame, then a glide held for several.
    function flutter(b) {
      const seq = [];
      while (seq.length < 30) {
        const beats = 2 + Math.floor(r() * 3), up = r.range(1.2, 1.45), dn = r.range(0.0, 0.18);
        for (let k = 0; k < beats; k++) seq.push(up + r.range(-0.07, 0.07), dn + r.range(0, 0.06));
        const glide = r.range(0.32, 0.6), hold = 2 + Math.floor(r() * 4 * b);
        for (let k = 0; k < hold; k++) seq.push(glide);
      }
      return seq;
    }

    // ---- The others: each its own size, and the size sets its pace. They come up through the open floor.
    const GOLD = 2.39996;
    const fl = [];
    for (let i = 1; i < N; i++) {
      const sz = r.range(0.95, 1.6), b = sz / 1.25;
      const e = 0.3 + (i - 1) * 0.045 + r.range(0, 0.02);
      const phi = i * GOLD + r.range(-0.25, 0.25), R = r.range(0.5, 0.85);
      fl.push({
        i, sz, b, e, dOut: 0.75 * b, a: e + 0.75 * b, phi, R, z: r.range(0.28, 0.6), w: r.range(1.9, 2.5) / b,
        held: r() < 0.5, rate: b > 1.08 ? 6 : 12, seq: flutter(b), off: Math.floor(r() * 30), seed: 30 + i, ret: 0, dRet: 0.55 * b,
        c: new THREE.Vector2(Math.cos(phi), Math.sin(phi)),
        up: new THREE.Vector3(r.range(-0.12, 0.38), FLOOR + 0.05, r.range(-D + 0.3, -0.35)),
        dn: new THREE.Vector3(r.range(-0.12, 0.38), FLOOR + 0.05, r.range(-D + 0.3, -0.35)),
        tone: r.range(0, 0.25),
      });
    }
    // How each one beats, on smooth time (Robin, 5 Dec: smooth, every 1/30th a chosen pose): bursts of
    // strokes, a quick downstroke and a slower lift, between glides with the wings held half up. The big
    // ones beat slower and deeper. Its own rate, phase and burst rhythm per moth, so none beat together.
    // (flutter() above still runs, so the seeded layout is the one Robin signed off.)
    const r2 = kit.rng(616);
    for (const m of fl) {
      m.e -= 0.15; m.a -= 0.15; m.q = new THREE.Quaternion(); m.qt = -1;
      m.fq = r2.range(3.4, 4.4) / Math.sqrt(m.b); m.ph = r2(); m.bs = r2.range(0, 50);
      m.amp = r2.range(0.95, 1.15); m.gl = r2.range(0.4, 0.62);
    }
    // they go back in an order of their own
    const order = fl.map((m, j) => j);
    for (let j = order.length - 1; j > 0; j--) { const x = Math.floor(r() * (j + 1)); [order[j], order[x]] = [order[x], order[j]]; }
    order.forEach((j, rank) => { fl[j].ret = RET + 0.06 + rank * 0.03; fl[j].end = fl[j].ret + fl[j].dRet; });

    const B0 = new THREE.Vector3(), B1 = new THREE.Vector3(), B2 = new THREE.Vector3(), B3 = new THREE.Vector3();
    function bez(out, u) {
      const a = 1 - u;
      return out.set(0, 0, 0).addScaledVector(B0, a * a * a).addScaledVector(B1, 3 * a * a * u)
        .addScaledVector(B2, 3 * a * u * u).addScaledVector(B3, u * u * u);
    }
    function bezd(out, u) {
      const a = 1 - u;
      return out.set(0, 0, 0).addScaledVector(B0, -3 * a * a).addScaledVector(B1, 3 * a * a - 6 * a * u)
        .addScaledVector(B2, 6 * a * u - 3 * u * u).addScaledVector(B3, 3 * u * u);
    }

    // the back to the camera, the head along the way it is going (or up, when it comes straight on)
    const UP = new THREE.Vector3(0, 1, 0), bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3();
    const B = new THREE.Matrix4();
    function orient(q, p, vel) {
      bz.copy(cam).sub(p).normalize();
      by.copy(vel).addScaledVector(bz, -bz.dot(vel));
      const sp = by.length(), vl = vel.length();
      const up = Math.max(0, 0.35 * vl - sp) + 1e-4;
      by.addScaledVector(UP, up).addScaledVector(bz, -bz.dot(UP) * up).normalize();
      bx.crossVectors(by, bz).normalize();
      by.crossVectors(bz, bx);
      return q.setFromRotationMatrix(B.makeBasis(bx, by, bz));
    }

    // ---- Posing one moth into the instance buffers.
    const Mm = new THREE.Matrix4(), Wm = new THREE.Matrix4(), Rm = new THREE.Matrix4();
    const inv = new THREE.Matrix4(), lp = new THREE.Vector3(), scV = new THREE.Vector3();
    const MIR = new THREE.Matrix4().makeScale(-1, 1, 1), HING = new THREE.Matrix4().makeTranslation(HX, 0, 0);
    const ZERO = new THREE.Matrix4();
    const G = 0.03, PMAX = 0.0042;
    function hide(i) {
      ZERO.makeScale(0, 0, 0).setPosition(P0);
      body.setMatrixAt(i, ZERO);
      for (let s = 0; s < 2; s++) wings.setMatrixAt(2 * i + s, ZERO);
    }
    // th: [right, left] wing angles, 0 flat open; look: a point the eyes turn to, lk how far; fx, fy their resting offset
    function pose(i, p, q, sc, thR, thL, look, lk, tone, show, fx = 0, fy = 0) {
      Mm.compose(p, q, scV.setScalar(sc));
      body.setMatrixAt(i, Mm);
      for (let s = 0; s < 2; s++) {
        const th = s ? thL : thR, j = 2 * i + s;
        Wm.copy(Mm).multiply(Rm.makeRotationY(s ? th : -th));
        if (s) Wm.multiply(MIR);
        Wm.multiply(HING);
        wings.setMatrixAt(j, Wm);
        let ox = fx, oy = fy;
        if (look && lk > 0) {
          // woken, the eyes read the pointer off the wing as if it lay flat: the lift against the pin
          // tilts each wing a few tenths, enough to hold both eyes to one side of the box
          if (woke && i === 0) { inv.copy(Mm); if (s) inv.multiply(MIR); inv.multiply(HING); } else inv.copy(Wm);
          lp.copy(look).applyMatrix4(inv.invert());
          const dz = Math.max(0.05, lp.z);
          let gx = ((lp.x - E.x) / dz) * G, gy = ((lp.y - E.y) / dz) * G;
          const l = Math.hypot(gx, gy);
          if (l > PMAX) { gx *= PMAX / l; gy *= PMAX / l; }
          ox = lerp(fx, gx, lk); oy = lerp(fy, gy, lk);
        }
        waArr[4 * j] = ox; waArr[4 * j + 1] = oy; waArr[4 * j + 2] = show; waArr[4 * j + 3] = i * 7 + s * 3 + tone * 0.5;
      }
    }

    // ---- One of the others at time t. Returns false while it is not out.
    const P = new THREE.Vector3(), V = new THREE.Vector3(), F = new THREE.Vector3(), Q = new THREE.Quaternion();
    const Qf = new THREE.Quaternion(), qa = new THREE.Quaternion(), Vr = new THREE.Vector3();
    const st = { sc: 0, th: 0, press: 0, show: 0, lift: 0 };
    function circle(m, tc, out, vel) {
      const tt = tc;
      const ph = m.phi + m.w * (tt - m.a);
      const yk = M.yank(tt, m.seed, { every: 1.3, chance: 0.4, hit: 0.03, hold: 0.2, back: 0.5, from: m.a });
      if (vel) m.yk = yk;
      const rr = m.R + 0.14 * yk;
      out.set(rr * Math.cos(ph), rr * Math.sin(ph), m.z);
      if (vel) vel.set(-Math.sin(ph), Math.cos(ph), 0);
      return out;
    }
    const wave = (x) => (x < 0.36 ? 0.5 + 0.5 * Math.cos(Math.PI * x / 0.36) : 0.5 - 0.5 * Math.cos(Math.PI * (x - 0.36) / 0.64));
    const burst = (m, t) => kit.smooth(-0.25, 0.35, kit.noise1(t * 1.3 + m.bs, m.seed));
    // the wing angle (0 flat, 1.4 shut over the back) and, from the same stroke, how far the body lifts
    function flap(m, t) {
      t = Math.min(t, STOP);
      const env = Math.max(burst(m, t), 1 - kit.smooth(0.3, 0.8, t - m.e));
      const w = wave(((t - m.e) * m.fq + m.ph) % 1);
      st.lift = env * (0.5 - w) * 0.014 * m.b;
      return lerp(m.gl, lerp(0.08, 1.32 * m.amp, w), env);
    }
    function flier(m, t) {
      const tt = t;
      if (t < m.e || t >= m.end) return false;
      st.press = 0; st.show = M.snap(t, TURN, 0.1, 3);
      if (tt < m.a) {
        // up out of the sky under the floor, through the opening, to its place on the ring
        // out at speed through the middle of the opening, and over the last of the way it merges into its
        // place on the ring as that place moves on, so it is already circling when it gets there
        const x = clamp01((tt - m.e) / m.dOut), u = M.ease.lunge(x), j = kit.smooth(0.55, 1, x);
        B0.copy(m.up); B1.set(m.up.x, m.up.y + 0.45, m.up.z * 0.7);
        B2.set(0.12 * m.c.x, 0.12 * m.c.y, 0.3); circle(m, m.a, B3, null);
        bez(P, u); bezd(V, Math.max(u, 0.02)).normalize();
        circle(m, tt, F, Vr);
        P.lerp(F, j); V.lerp(Vr, j); orient(Q, P, V);
        st.sc = m.sz * lerp(0.25, 1, clamp01(u / 0.3));
        st.th = flap(m, t);
        st.press = 0.3;
      } else if (t < m.ret) {
        // round and round, then dead still where it is; then square to the viewer, wings flat; then shut
        circle(m, Math.min(tt, STOP), P, V); orient(Q, P, V);
        st.sc = m.sz;
        st.th = flap(m, t);
        P.y += st.lift;
        if (t >= STOP) {
          const turn = M.snap(t, TURN, 0.1, 3);
          Qf.copy(Q); orient(qa, P, UP); Q.slerpQuaternions(Qf, qa, turn);
          st.th = lerp(st.th, 0, turn);
          st.th = lerp(st.th, 1.4, M.snap(t, RET, 0.06, 2));
        }
      } else {
        // back down, slowly at first, then all at once, through the floor
        const x = clamp01((tt - m.ret) / m.dRet), u = x < 0.4 ? 0.12 * x / 0.4 : 0.12 + 0.88 * ((x - 0.4) / 0.6) ** 2;
        circle(m, STOP, F, null);
        B0.copy(F); B1.set(F.x * 0.45, F.y * 0.45 + 0.12, Math.max(F.z, 0.3));
        B2.set(m.dn.x, m.dn.y + 0.4, m.dn.z * 0.6); B3.copy(m.dn);
        bez(P, u); bezd(V, Math.min(u, 0.98)); orient(Q, P, V);
        st.sc = m.sz * lerp(1, 0.25, clamp01((u - 0.7) / 0.3));
        st.th = 1.4;
      }
      // the body turns to its heading over a few frames, never in one (heading straight at the viewer, the
      // way it is going can swing round at once); the turn to the viewer at the stop stays a cut
      const dq = t - m.qt;
      if (dq > 0 && dq < 0.1 && !(t >= STOP && t < m.ret)) { m.q.slerp(Q, 1 - Math.exp(-dq * 14)); Q.copy(m.q); }
      else m.q.copy(Q);
      m.qt = t;
      return true;
    }
    const JERK_OUT = new Set([1, 6, 13]);
    const byEnd = [...fl].sort((a, b) => a.end - b.end), firstBack = byEnd[0], lastBack = byEnd[byEnd.length - 1];
    const jerk = (j) => (j < 0 || j > 0.36 ? 0 : j < 0.034 ? 1 : 1 - (j - 0.034) / 0.326);
    // ---- Waking, sound, probe.
    let woke = null;
    const eyeAim = kit.follow({ hold: 0.5, cut: 0.8, rate: 0.9 });
    const g = new THREE.Vector3(), aim = new THREE.Vector3();
    let prevT = -1, prevK = 0;
    let now = 0, lastName = '', lastAt = -1, lastTick = -1;
    function say(name, o) {
      if (name === lastName && now === lastAt) return;
      if (name === 'tick') { if (now - lastTick < 0.1 && now >= lastTick) return; lastTick = now; }
      lastName = name; lastAt = now;
      kit.cue(name, o);
    }
    let probe = {};
    root.userData.probe = () => probe;

    // It watches you as it plays (s.pointerNow): every eye fixes where the pointer is, holds there, and
    // re-aims in a three-frame cut when the pointer has moved far enough and the hold is up; back to the
    // viewer in one more cut when the pointer leaves. The aim point stands out in front of the opening,
    // so the moths in front of the door look out towards it, not back at the plane.
    const pA = { a: new THREE.Vector3(), b: new THREE.Vector3(), on0: 0, on1: 0, at: -1e9, hold: 0, t: -1e9, n: 0 };
    const pAt = new THREE.Vector3(), pWant = new THREE.Vector3();
    function pointerAim(s, t) {
      if (t < pA.t) { pA.on0 = pA.on1 = 0; pA.at = -1e9; }
      pA.t = t;
      const p = s.pointerNow;
      if (p) pWant.set(p.x, p.y, 1.4);
      const far = p ? (pA.on1 ? pWant.distanceTo(pA.b) : 1) : (pA.on1 ? 1 : 0);
      if (far > 0.12 && (t - pA.at > pA.hold || (!p && pA.on1))) {
        const k = Math.min(1, Math.floor(Math.max(0, t - pA.at) * 60 + 1e-6) / 3);
        pA.a.lerpVectors(pA.a, pA.b, k); pA.on0 = lerp(pA.on0, pA.on1, k);
        if (p) pA.b.copy(pWant);
        pA.on1 = p ? 1 : 0; pA.at = t; pA.n++;
        pA.hold = 0.3 + 0.3 * M.hash(pA.n, 61);
        if (pA.on0 === 0) pA.a.copy(pA.b);
      }
      const k = Math.min(1, Math.floor(Math.max(0, t - pA.at) * 60 + 1e-6) / 3);
      return { k: lerp(pA.on0, pA.on1, k), p: pAt.lerpVectors(pA.a, pA.b, k), cut: k > 0 && k < 1 };
    }
    const lookAt = new THREE.Vector3();
    // The form a replay starts from: the pinned one's wings and eyes as last drawn at rest (static or woken).
    const held = { thR: 0.3, thL: 0.1, ox: [0, 0], oy: [0, 0] };
    function hold(thR, thL) {
      held.thR = thR; held.thL = thL;
      for (let s2 = 0; s2 < 2; s2++) { held.ox[s2] = waArr[4 * s2]; held.oy[s2] = waArr[4 * s2 + 1]; }
    }
    // the parts, for the motion lab and tools/motion/: each moth's body and its wing tips, from the instances
    const TIPS = [new THREE.Vector3(0.104, 0.046, 0)];
    const pm4 = new THREE.Matrix4(), pv = new THREE.Vector3();
    const mothProbe = (i) => () => {
      const out = [];
      body.getMatrixAt(i, pm4);
      const sc = Math.hypot(pm4.elements[0], pm4.elements[1], pm4.elements[2]);
      const hidden = i >= body.count || sc < 1e-3;
      pv.setFromMatrixPosition(pm4); out.push([pv.x, pv.y, pv.z, hidden ? 0 : Math.max(0.005, 0.008 * sc)]);
      for (let w = 0; w < 2; w++) {
        wings.getMatrixAt(2 * i + w, pm4);
        for (const tp of TIPS) { pv.copy(tp).applyMatrix4(pm4); out.push([pv.x, pv.y, pv.z, hidden ? 0 : Math.max(0.005, 0.012 * sc)]); }
      }
      return out;
    };
    root.userData.parts = [{ name: 'pinned moth', objects: [wings, body], probe: mothProbe(0) },
      ...fl.map((m) => ({ name: `moth ${m.i}`, objects: [wings, body], probe: mothProbe(m.i) }))];

    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const live = 1 - M.steps(s.settle, 14), k = 1 - live;
        const t = staticPose ? 0 : s.t;
        const cue = !staticPose && !woke && s.settle < 1 ? say : null;
        now = t;
        if (t < prevT) prevT = -1;
        const crossed = (at) => prevT >= 0 && prevT < at && t >= at;
        cam.copy(camWorld); root.worldToLocal(cam);
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        // where the eyes look: the viewer, or the pointer while it is on the door
        const pn = pA.n, pa = !staticPose && !woke ? pointerAim(s, t) : null;
        lookAt.copy(cam);
        if (pa && pa.k > 0) lookAt.lerp(pa.p, pa.k);

        // the others
        let out = 0, twR = 0, twL = 0;
        for (const m of fl) {
          if (!staticPose && flier(m, t)) {
            out++;
            P.copy(kit.keepOut(P, 0.115 * st.sc, s.phase === 'present' && !woke ? st.press : 0));
            pose(m.i, P, Q, st.sc, st.th, st.th, lookAt, 1, m.tone, st.show);
          } else hide(m.i);
          if (staticPose) continue;
          // the pinned one's wings jerk against the pin as the first few come out and the first and last go
          // back: in two frames, then easing back down over a third of a second
          const jo = JERK_OUT.has(m.i), jb = m === firstBack || m === lastBack;
          if (jo) { const j = jerk(t - m.e) * (m.i === 1 ? 1.15 : 0.75); if (m.i % 2) twR = Math.max(twR, j); else twL = Math.max(twL, j); }
          if (jb) { const j = jerk(t - m.end) * 0.3; twR = Math.max(twR, j); twL = Math.max(twL, j); }
          // and when the last is in, it beats against the pin three times, each weaker, then gives up
          if (m === lastBack) {
            const a = t - m.end;
            if (a > 0 && a < 0.5) { const b = (1 - a / 0.5) * Math.abs(Math.sin(a * Math.PI * 6.2)); twR = Math.max(twR, 0.42 * b); twL = Math.max(twL, 0.34 * b); }
          }
          if (cue) {
            if (jo && crossed(m.e)) cue('snap', { p: P0, strength: m.i === 1 ? 0.35 : 0.22, bulk: 0.2 });
            // a yank off its ring
            if ((m.yk || 0) - (m.ykPrev || 0) > 0.3) cue('tick', { p: P, strength: 0.14, bulk: 0.08 });
            if (jb && crossed(m.end)) cue('snap', { p: P0, strength: m === lastBack ? 0.4 : 0.25, bulk: 0.2 });
          }
          m.ykPrev = m.yk || 0;
        }

        // the pinned one: wings shut, open in one cut; eyes on the viewer; at rest, open and uneven
        const open = M.snap(t, 0.02, 0.08, 3);
        const base = lerp(1.3, 0.08, open);
        const wk = clamp01(k / 0.6), lk = (t >= 0.3 ? 1 : 0) * (1 - clamp01((k - 0.35) / 0.65));
        // and pinned, it still breathes against the pin, a few hundredths of a radian, on smooth time
        const br = staticPose ? 0 : live * open * (1 - kit.smooth(STOP - 0.2, STOP, t) + kit.smooth(RET, RET + 0.3, t));
        let thR = lerp(base + twR + 0.07 * br * Math.sin(t * 3.3), 0.3, wk), thL = lerp(base + twL + 0.06 * br * Math.sin(t * 2.7 + 1.2), 0.1, wk);
        let look = lookAt, lookK = staticPose ? 0 : lk;
        if (woke) {
          thR += 0.2 * woke.wake; thL += 0.24 * woke.wake;
          aim.set(Math.sin(woke.yaw), Math.sin(woke.pitch), Math.cos(woke.yaw)).multiplyScalar(10).add(P0);
          look = aim; lookK = woke.wake;
        }
        // a replay: out of the form it was clicked in, into the live pose
        if (fs > 0) { thR = lerp(thR, held.thR, fs); thL = lerp(thL, held.thL, fs); }
        pose(0, P0, q0, MS, thR, thL, look, lookK, 0.99, staticPose ? 1 : open, -0.0026, -0.003);
        if (fs > 0) for (let w = 0; w < 2; w++) { waArr[4 * w] = lerp(waArr[4 * w], held.ox[w], fs); waArr[4 * w + 1] = lerp(waArr[4 * w + 1], held.oy[w], fs); }
        if (staticPose) hold(thR, thL);

        if (cue) {
          if (crossed(0.02)) cue('tick', { p: P0, strength: 0.35, bulk: 0.2 });
          if (crossed(0.3)) cue('tick', { p: P0, strength: 0.2, bulk: 0.1 });
          if (crossed(TURN + 0.034)) cue('snap', { p: P0, strength: 0.6, bulk: 0.5 });
          if (crossed(RET)) cue('tick', { p: P0, strength: 0.5, bulk: 0.3 });
          if (k > 0 && prevK === 0) cue('creak', { p: P0, strength: 0.25, bulk: 0.2 });
          if (pA.n !== pn && t > 0.3) cue('tick', { p: P0, strength: 0.1, bulk: 0.03 });
        }

        // nothing out: draw the pinned one alone
        const n = out > 0 ? N : 1;
        body.count = n;
        wings.count = 2 * n;
        for (const x of parts) x.instanceMatrix.needsUpdate = true;
        wa.needsUpdate = true;
        if (!staticPose && !woke) { prevT = t; prevK = k; }
        if (!woke) probe = { t, out, thR: +thR.toFixed(2), thL: +thL.toFixed(2), lookK, live };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        g.copy(s.pointer).sub(P0).normalize();
        const a = eyeAim.update(Math.max(-0.7, Math.min(0.7, Math.atan2(g.x, g.z))), Math.max(-0.5, Math.min(0.5, Math.asin(Math.max(-1, Math.min(1, g.y))))), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
