/* Day 4: the fold. A small blue box slides out of the door and opens its lid, and then keeps
 * opening: face after face unfolds out of it, far more than a box could hold, into a billowing
 * sheet of hinged panels with an amber eye in the middle. Then it folds back up the wrong way,
 * into a solid that cannot close, before it settles.
 * Static form: the little box again, one face ajar, the eye looking out through the gap. */

export default {
  name: 'The fold',
  presentFor: 4.6,

  build(kit) {
    const { THREE, PALETTE, ease, smooth, clamp01, lerp } = kit;
    const r = kit.rng(404);
    const root = new THREE.Group();

    const A = 0.3;            // panel side
    const TH = 0.016;         // panel thickness
    const HALF = Math.PI / 2;

    // ---- The net: a tree of hinged panels. Panel space: x across, y from the hinge (0) to the
    // far edge (A), z from the outer face (0) to the inner face (TH). Children hinge on the
    // parent's inner face and fold towards it as the angle rises.
    const EDGES = {
      far: [0, A, 0], near: [0, 0, Math.PI], left: [-A / 2, A / 2, Math.PI / 2], right: [A / 2, A / 2, -Math.PI / 2],
    };
    const nodes = [];
    function add(parent, edge, closed, extra = false) {
      const n = { parent, edge: EDGES[edge], closed, extra, depth: parent ? parent.depth + 1 : 0, m: new THREE.Matrix4(), kids: [] };
      if (parent) parent.kids.push(n);
      nodes.push(n);
      return n;
    }
    const base = add(null, null, 0);
    const top = add(base, 'far', HALF), bottom = add(base, 'near', HALF), left = add(base, 'left', HALF), right = add(base, 'right', HALF);
    const lid = add(top, 'far', HALF);
    // more inside than out: panels folded flat against the inside of the box, each with its own
    const F = Math.PI - 0.035;
    for (const [s, e] of [[top, 'left'], [bottom, 'right'], [left, 'left'], [right, 'right']]) {
      const x = add(s, e, F, true); add(x, 'far', F, true);
    }
    for (const s of [bottom, left, right]) { const x = add(s, 'far', F, true); add(x, r() < 0.5 ? 'left' : 'right', F, true); }
    { const x = add(lid, 'far', F, true); add(x, 'left', F, true); add(x, 'right', F, true); }

    // Each panel's plan: when it unfolds, how far, and the wrong way it refolds.
    const WRONG = [HALF, 2.1, -0.9, Math.PI * 0.92, 1.1, -HALF * 0.8, 2.6];
    // breadth-first order, so it opens from the box outwards
    const order = []; { const q = [base]; while (q.length) { const n = q.shift(); order.push(n); q.push(...n.kids); } }
    order.forEach((n, i) => {
      n.o = i;
      n.t0 = n === lid ? 0.12 : 0.35 + i * 0.075 + r.range(0, 0.05);
      n.open = n === lid ? 0.25 : n.extra ? r.range(0.05, 0.55) : r.range(0.12, 0.3);
      n.wrong = n === base ? 0 : WRONG[Math.floor(r() * WRONG.length)] + r.range(-0.15, 0.15);
      n.w0 = 2.55 + (order.length - i) * 0.04;
      n.seed = r.range(0, 6.28);
      n.stat = n === lid ? HALF - 0.85 : n.closed;
    });

    // ---- Geometry: a blue outer slab with a grid print, a bone inner slab, amber hinge pins.
    const slab = (z0, z1) => { const g = new THREE.BoxGeometry(A * 0.97, A * 0.97, z1 - z0); g.translate(0, A / 2, (z0 + z1) / 2); return g; };
    const outer = kit.instanced(slab(0, TH * 0.68), kit.mat(PALETTE.blue, { rough: 0.7, print: 'grid', printScale: 5 }), nodes.length);
    const inner = kit.instanced(slab(TH * 0.68, TH), kit.mat(PALETTE.bone, { rough: 0.78, print: 'dots', printScale: 9 }), nodes.length);
    const pinGeo = new THREE.CylinderGeometry(TH * 0.42, TH * 0.42, A * 0.34, 10); pinGeo.rotateZ(HALF);
    const pins = kit.instanced(pinGeo, kit.mat(PALETTE.amber, { rough: 0.45, emissive: 0.35 }), nodes.length - 1);
    for (const x of [outer, inner, pins]) { x.frustumCulled = false; root.add(x); }

    // ---- The eye in the middle of the base's inner face.
    const eyeMats = [kit.mat(PALETTE.bone, { rough: 0.3 }), kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.85 }), kit.mat(PALETTE.ink, { rough: 0.25 })];
    const dome = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, HALF); dome.rotateX(HALF);
    const cap = (k, z) => { const g = new THREE.SphereGeometry(1 + z, 24, 6, 0, Math.PI * 2, 0, k); g.rotateX(HALF); return g; };
    const eye = new THREE.Group(); eye.matrixAutoUpdate = false;
    const ball = new THREE.Group();
    const sclera = kit.mesh(dome, eyeMats[0]);
    const iris = kit.mesh(cap(0.5, 0.003), eyeMats[1]);
    const pupil = kit.mesh(cap(0.2, 0.007), eyeMats[2]);
    pupil.scale.set(0.45, 1, 1);
    ball.add(iris, pupil);
    eye.add(sclera, ball);
    root.add(eye);
    const ER = 0.072;

    const M = new THREE.Matrix4(), R = new THREE.Matrix4(), T = new THREE.Matrix4(), P = new THREE.Matrix4();
    const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
    const angles = new Float32Array(nodes.length);

    function hinge(out, parentM, edge, angle) {
      // parent * T(hinge on the inner face) * Rz(edge) * Rx(angle) * T(0, 0, -TH)
      out.copy(parentM);
      out.multiply(T.makeTranslation(edge[0], edge[1], TH));
      out.multiply(R.makeRotationZ(edge[2]));
      out.multiply(R.makeRotationX(angle));
      out.multiply(T.makeTranslation(0, 0, -TH));
      return out;
    }

    return {
      root,
      update(s) {
        const live = 1 - ease.inOutCubic(s.settle);
        const t = s.phase === 'static' ? 0 : s.t;

        // the box slides out of the door and tumbles slowly as it unfolds and refolds
        const push = ease.outBack(clamp01(t / 0.55), 1.5);
        const refold = smooth(2.5, 3.9, t);
        v.set(0, lerp(0, 0.04, live), lerp(-0.9, lerp(-0.6, 0.32, push), live));
        e.set(
          lerp(-0.22, -0.22 + Math.sin(t * 0.9) * 0.18 - 0.5 * refold, live),
          lerp(0.38, 0.38 + Math.sin(t * 0.7 + 1) * 0.25 + 0.9 * refold, live),
          lerp(0.06, 0.06 + t * 0.12, live),
        );
        q.setFromEuler(e);
        const grow = lerp(1, 1 + 0.12 * smooth(0.3, 1.8, t) * (1 - refold), live);
        M.compose(v, q, s3.setScalar(grow));
        // the base is centred on the box: shift so its middle sits on the pivot
        base.m.copy(M).multiply(T.makeTranslation(0, -A / 2, -A / 2));

        for (const n of order) {
          if (n === base) continue;
          const k = n === lid ? ease.outBack(clamp01((t - n.t0) / 0.35), 1.6) : ease.outBack(clamp01((t - n.t0) / 0.5), 1.25);
          const w = n === lid ? 0 : ease.inOutCubic(clamp01((t - n.w0) / 0.9));
          const billow = Math.sin(t * 2.4 - n.depth * 0.9 + n.seed) * 0.2 * k * (1 - w);
          // before the lid lifts the box is shut; the lid comes open first, then everything else
          const startA = n === lid ? HALF : n.closed;
          let a = lerp(lerp(startA, n.open, k), n.wrong, w) + billow;
          a = lerp(n.stat, a, live);
          angles[n.o] = a;
          hinge(n.m, n.parent.m, n.edge, a);
        }

        nodes.forEach((n, i) => {
          outer.setMatrixAt(i, n.m); inner.setMatrixAt(i, n.m);
        });
        let p = 0;
        for (const n of nodes) {
          if (!n.parent) continue;
          // pin along the hinge line, on the parent's inner face
          P.copy(n.parent.m).multiply(T.makeTranslation(n.edge[0], n.edge[1], TH)).multiply(R.makeRotationZ(n.edge[2]));
          pins.setMatrixAt(p++, P);
        }
        outer.instanceMatrix.needsUpdate = inner.instanceMatrix.needsUpdate = pins.instanceMatrix.needsUpdate = true;

        // the eye: centred on the base's inner face, darting while alive, looking out through the gap when still
        eye.matrix.copy(base.m).multiply(T.makeTranslation(0, A / 2, TH)).multiply(R.makeScale(ER, ER, ER * 0.85));
        eye.matrixWorldNeedsUpdate = true;
        const dart = Math.floor(t * 2.6);
        const lx = lerp(-0.45, Math.sin(dart * 12.9898) * 0.5, live), ly = lerp(0.1, Math.sin(dart * 78.233) * 0.5, live);
        ball.rotation.set(lx, ly, 0);
        const blink = live * (((t * 0.8 + 0.3) % 1) > 0.94 ? 1 : 0);
        ball.scale.set(1, 1 - blink * 0.85, 1);
        const wake = lerp(1, smooth(0.2, 0.6, t), live);
        eye.matrix.multiply(R.makeScale(wake, wake, wake));
      },
    };
  },
};
