/* Day 3: the bouquet. A closed red bud sits at the back of the box with one eye already open at
 * its tip, watching. It crawls forward on its stem, then comes the rest of the way at once and stops
 * dead (jo-ha-kyu). The petals peel back one at a time, each on its own beat: the tip curls back first,
 * the petal swings open from its fleshy base, overshoots a little and settles, part-way, then later the
 * rest of the way. Eleven green stalks unroll out of its heart, tip first, each carrying an eye; the
 * ones on the hinge side catch on the folded door, lean on it, and slip past. Once out, every stalk
 * goes about its own business: reaching, curling its tip into a coil, flapping, sweeping round,
 * kinking at an elbow, holding; no two neighbours at the same thing. Heavy lids, a goat's slit, no
 * blinking; the eyes stay on the viewer while the stalks carry them about, a few look elsewhere. Then
 * everything stops dead; every head tilts to the same wrong angle in one quick cut, the bud's eye
 * draws its third lid across once, and it holds. Curious, then territorial. As it settles, the stalks
 * coil and draw back in, the petals close and the bud withdraws. Motion: docs/MOTION.md, round 3.
 * Round 6 (Robin, 2026-12-05): "it needs to kind of be looking around more", "The flower itself needs to be
 * jerking left and right a bit", "a little puff of pollen comes out as it opens, and it needs to be a bit more
 * forceful as it opens ... it shoots out more", "a few little branchlets", and at rest "a few more petals and
 * kind of rotating". So: eight outer petals and six inner that spring open hard, a puff of pollen as they
 * go and another shaken off at the dead stop, a lunge that overshoots and snaps back, then the whole flower
 * snapping left and right on held beats while every eye scans the room together, a beat apart, before the
 * dead stop and again after the tilt; short branchlets off six stalks.
 * Static form: a bud on a short stem, its outer petals parted into a loose rosette that turns slowly (in the
 * shader, so nothing is posed while it rests), with one half-lidded eye peering out of its tip.
 * Woken by the pointer: the bud leans after it and the outer petals part a crack; the eye holds its
 * stare, then in one cut turns to the pointer at the same wrong angle, lid a little wider. */
import { makeEye } from './eye.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Fn, uniform, positionLocal, normalLocal, positionPrevious, normalView, positionView, vec3, color, float, cos, sin, abs, dot, normalize } from 'three/tsl';

const STALKS = 11;
const OUTER = 8, INNER = 6;
const CP = 12;             // control points per stalk
const SEG = 40, RAD = 8;   // each stalk's tube
const SU = 26, SV = 20;    // a petal's grid, base to tip and edge to edge
const THORNS = 7;
const LAG = 0.08;          // how late a stalk's thick end is behind its tip, in seconds
const POLLEN = 56;         // grains in the puffs
const SPIN = 0.2;          // how fast the resting rosette turns, radians a second

export default {
  name: 'The bouquet',
  presentFor: 6.0,
  // a replay starts where the crawling bud passes the static form's place, so it carries on from there
  replayFrom: 0.55,

  build(kit) {
    const { THREE, PALETTE, smooth, clamp01, lerp, cavity, motion: M } = kit;
    // the whole bouquet stops dead just before the tilt
    const TILT = 3.2, clock = M.freeze([[2.96, 0.22, 0]]);
    const LUNGE = 1.3;   // the bud's crawl and lunge end here, with its dead stop and thud
    const r = kit.rng(303);
    const root = new THREE.Group();
    const back = -cavity.d;

    // ---- Materials: red petals, green stalks with a paler underside, a dark green stem with a skin.
    const petalOut = kit.mat(PALETTE.red, { rough: 0.7, print: 'rows', printScale: 18, side: 'double' });
    const petalIn = kit.mat(kit.blend(PALETTE.red, PALETTE.bone, 0.38), { rough: 0.72, print: 'rows', printScale: 18, side: 'double' });
    const stalkMat = kit.mat(PALETTE.green, { rough: 0.6, print: 'dots', printScale: 26, under: kit.blend(PALETTE.green, PALETTE.bone, 0.3) });
    const stemMat = kit.mat(PALETTE.greenDark, { rough: 0.66, print: 'rows', printScale: 30, under: kit.blend(PALETTE.greenDark, PALETTE.green, 0.55) });
    const budMat = kit.mat(kit.blend(PALETTE.greenDark, PALETTE.redDark, 0.3), { rough: 0.62, print: 'dots', printScale: 34, side: 'double' });
    // The green light in the fog behind it (calendar/interiors.js, greenfog) catches every edge: a rim that
    // stays, dimmer, once the bouquet greys, since the light is the room's, not the creature's.
    const rimGlow = (k) => {
      const f = float(1).sub(abs(dot(normalView, normalize(positionView.negate())))).pow(3);
      return color('#6CF08A').mul(f.mul(k).mul(float(1).sub(kit.uniforms.grey.mul(0.55))));
    };
    for (const [m, k] of [[petalOut, 0.55], [petalIn, 0.4], [stalkMat, 0.6], [stemMat, 0.7], [budMat, 0.6]]) m.emissiveNode = m.emissiveNode ? m.emissiveNode.add(rimGlow(k)) : rimGlow(k);

    // ---- A petal: a cupped, round-ended blade along +y, its inner face towards +z. Its base is fleshy, a
    // swollen keel down the middle; a midrib runs up it and lateral veins branch off towards the tip and
    // the edge. Built flat once; each frame every row is bent back by its own angle (the tip peels first).
    const PV = (SU + 1) * (SV + 1);
    function petalTemplate(L, W, cup, keel) {
      const pos = [], idx = [], uvs = [], rw = new Float32Array(SU + 1);
      for (let i = 0; i <= SU; i++) {
        // (a rose petal: a narrow claw at the base, widest past the middle, a broad rounded end)
        const u = i / SU, PK = 0.6, w = W * (u < PK ? 0.22 + 0.78 * Math.sin(0.5 * Math.PI * u / PK) : Math.sqrt(Math.max(0, 1 - ((u - PK) / (1 - PK)) ** 2))) + 0.004;
        rw[i] = w;
        for (let j = 0; j <= SV; j++) {
          const v = j / SV * 2 - 1, x = v * w, ax = Math.abs(x);
          let z = -v * v * w * cup;
          z -= keel * Math.pow(1 - u, 2.2) * Math.exp(-((x / (0.5 * W)) ** 2));
          z -= 0.005 * (1 - 0.6 * u) * Math.exp(-((x / 0.011) ** 2));
          for (let n = 0; n < 5; n++) {
            const d = u * L - (0.08 + 0.15 * n) * L - 0.9 * ax;
            z -= 0.003 * Math.exp(-((d / 0.01) ** 2)) * smooth(0.006, 0.02, ax) * (1 - Math.pow(Math.abs(v), 4));
          }
          pos.push(x, u * L, z); uvs.push(j / SV, u);
          if (i < SU && j < SV) { const a = i * (SV + 1) + j, b = a + SV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      return { pos: Float32Array.from(pos), nor: Float32Array.from(g.attributes.normal.array), uv: uvs, idx, rw, cup };
    }
    // a ring of petals as one mesh, posed on the CPU
    function ringMesh(tpl, n, mat) {
      const g = new THREE.BufferGeometry(), uv = [], idx = [];
      for (let k = 0; k < n; k++) { uv.push(...tpl.uv); for (const x of tpl.idx) idx.push(x + k * PV); }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PV * n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(PV * n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      const m = kit.mesh(g, mat); m.frustumCulled = false;
      return m;
    }
    const outerLen = 0.4, innerLen = 0.32;
    const outerT = petalTemplate(outerLen, 0.15, 0.9, 0.018), innerT = petalTemplate(innerLen, 0.12, 1.1, 0.014);
    const outer = ringMesh(outerT, OUTER, petalOut), inner = ringMesh(innerT, INNER, petalIn);
    root.add(outer, inner);
    // The resting rosette turns (Robin, 2026-12-05: "In its inactive state, I want to see a few more petals and
    // kind of rotating"). A static form is posed once and never again, so the turn is the shader's: both rings
    // rotate about the bud's axis by `spin`, which only runs while the bouquet rests (spinning.on, set by
    // update). When it plays again the angle it stopped at is handed to the CPU pose (each petal's place round
    // the bud), so nothing jumps; when it settles the CPU pose goes back to its own and the shader carries on
    // from there. Last frame's angle goes to positionPrevious, so TRAA sees the motion.
    const spinning = { on: false, at: 0 };
    const spinU = uniform(0).onFrameUpdate(function () {
      const now = performance.now() / 1000, dt = spinning.at ? Math.min(0.1, now - spinning.at) : 0;
      spinning.at = now;
      spinPrev.value = this.value;
      return spinning.on ? (this.value + dt * SPIN) % (2 * Math.PI) : this.value;
    });
    // (while it plays the shader's turn is off and the CPU pose carries the angle instead)
    const spinPrev = uniform(0), spinAt = uniform(new THREE.Vector3()), spinOn = uniform(0);
    let spinOff = 0;
    const turned = (p, a) => { const c = cos(a), sn = sin(a), q = p.sub(spinAt); return vec3(q.x.mul(c).sub(q.y.mul(sn)), q.x.mul(sn).add(q.y.mul(c)), q.z).add(spinAt); };
    for (const m of [petalOut, petalIn]) {
      m.positionNode = Fn(() => {
        const a = spinU.mul(spinOn), c = cos(a), sn = sin(a), n = normalLocal;
        normalLocal.assign(vec3(n.x.mul(c).sub(n.y.mul(sn)), n.x.mul(sn).add(n.y.mul(c)), n.z));
        positionPrevious.assign(turned(positionLocal, spinPrev.mul(spinOn)));
        return turned(positionLocal, a);
      })();
    }
    // Each petal opens on its own beat, in one move from the closed bud: the wrap round the bud lets go
    // first, the tip peels back, then the petal swings open from its fleshy base.
    // Closed, the petals make a bud with some form: each swells out from its base and turns in towards
    // the tip, wrapped round the bud (its edges follow the bud's curve, so the ring reads as one rounded
    // body, not a star of blades), narrower than open, alternate petals a layer further out so they
    // overlap like scales, the tips leaving a small mouth at the top for the bud's own eye.
    // (opening on a quick ripple round the ring, every other petal, then the ones between; springing open
    // harder and further than before, round 6: "a bit more forceful as it opens")
    const order = [0, 4, 1, 5, 2, 6, 3, 7], orderIn = [0, 3, 1, 4, 2, 5];
    const petals = [
      ...Array.from({ length: OUTER }, (_, i) => ({ mesh: outer, tpl: outerT, k: i, a: (i / OUTER) * Math.PI * 2 + 0.2, ring: 0.075, L: outerLen, bend: 0.44,
        closedT: 0.34, mouth: 0.04, layer: i % 2 ? 0.016 : 0, wfC: 0.72, Rb: 0.115,
        open: r.range(1.4, 1.5), curl: r.range(0.8, 1.0), at: 0.3 + 0.075 * order[i] + r.range(0, 0.04), dur: r.range(0.6, 0.7), seed: 80 + i,
        // at rest: parted into a loose rosette, every petal alike so the ring can turn
        thS: 0.8, cS: 0.5, clS: 0.3 })),
      ...Array.from({ length: INNER }, (_, i) => ({ mesh: inner, tpl: innerT, k: i, a: ((i + 0.5) / INNER) * Math.PI * 2 + 0.2, ring: 0.05, L: innerLen, bend: 0.24,
        closedT: 0.2, mouth: 0.03, layer: i % 2 ? 0.01 : 0, wfC: 0.75, Rb: 0.085,
        open: r.range(1.0, 1.15), curl: r.range(0.5, 0.62), at: 0.62 + 0.09 * orderIn[i] + r.range(0, 0.04), dur: r.range(0.55, 0.65), seed: 90 + i,
        thS: 0.42, cS: 0.25, clS: 0.65 })),
    ];
    for (const p of petals) {
      p.base = new THREE.Vector3(); p.tip = new THREE.Vector3();
      // the closed petal's inward turn: the tip curl that brings its tip to the mouth (bisection, once)
      const reach = (c) => { let x = p.ring + p.layer; const dl = p.L / SU; for (let i = 0; i < SU; i++) { const um = (i + 0.5) / SU; x += dl * Math.sin(p.closedT + p.bend * um + c * Math.pow(um, 1.6)); } return x; };
      let lo = -4, hi = 0;
      for (let n = 0; n < 40; n++) { const mid = (lo + hi) / 2; if (reach(mid) > p.mouth + p.layer) hi = mid; else lo = mid; }
      p.closedC = (lo + hi) / 2;
    }

    // ---- The receptacle: the fleshy swelling the petals grow from, with five sepals reflexed back down
    // the stem. One mesh, carried by the bud.
    {
      var budBase;
      const rec = new THREE.SphereGeometry(1, 22, 14);
      const rp = rec.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), ph = Math.atan2(y, x);
        const lump = 1 + 0.07 * Math.cos(5 * ph + 0.2) * (1 - z * z) + 0.03 * Math.sin(11 * ph + 3 * z);
        rp.setXYZ(i, x * 0.09 * lump, y * 0.09 * lump, z * 0.07 - 0.035);
      }
      rec.computeVertexNormals();
      const parts = [rec];
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2 + 0.2 + Math.PI / OUTER, ra = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), ta = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
        const pos = [], idx = [], uvs = [], N = 10, Wd = 6;
        for (let i = 0; i <= N; i++) {
          const u = i / N, ang = 0.5 + 2.1 * Math.pow(u, 1.3);       // out from the receptacle, then curling back down the stem
          const w = 0.026 * Math.sin(Math.PI * Math.pow(u, 0.6)) * (1 - 0.6 * u) + 0.002;
          // the centreline, integrated
          let cx = 0, cz = 0;
          for (let q = 0; q < i; q++) { const aa = 0.5 + 2.1 * Math.pow((q + 0.5) / N, 1.3); cx += Math.cos(aa - 0.5 + 0.2) * 0.012; cz += -Math.sin(aa - 0.5 + 0.2) * 0.012 * 0.9; }
          for (let j = 0; j <= Wd; j++) {
            const v = j / Wd * 2 - 1;
            const p = new THREE.Vector3().copy(ra).multiplyScalar(0.07 + cx).addScaledVector(ta, v * w);
            p.z = -0.035 + cz - v * v * w * 0.5 + 0.004 * Math.sin(ang);
            pos.push(p.x, p.y, p.z); uvs.push(j / Wd, u);
            if (i < N && j < Wd) { const a0 = i * (Wd + 1) + j, b0 = a0 + Wd + 1; idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.setIndex(idx); g.computeVertexNormals();
        parts.push(g);
      }
      budBase = kit.mesh(mergeGeometries(parts), budMat);
      budBase.frustumCulled = false;
      root.add(budBase);
    }

    // kit.tube winds its triangles inside out (front faces point into the tube), so turn them round.
    const outward = (m) => { const ix = m.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const k = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = k; } return m; };

    // ---- The stem from the back wall to the bud: skin that creases on the inside of a bend, paler
    // underneath, and a few thorns.
    const stemR = (s) => lerp(0.06, 0.042, s);
    const stem = outward(kit.tube(stemMat, { segments: 28, radial: 12, radius: stemR, crease: 0.3, under: true }));
    stem.underFn = (Tg, s, U) => U.set(0, -1, 0.15).normalize();
    root.add(stem);
    const stemPts = Array.from({ length: 5 }, () => new THREE.Vector3());

    // ---- Stalks, each ending in an eye. Each has its own action clock (keys every D seconds), its own
    // waves, the way its tip curls (mostly outward, twisted to one side) and its own yanks.
    // A bouquet held in a hand, not a burst: each stalk has a part in it. Seen from the viewer: the screen
    // angle it leans to (0 right, 90 up), how far it leans off the line towards the viewer (so most come
    // at you and overlap in depth, short on screen), its length, how hard the eye's weight bends it down,
    // how far it splays from that lean, and how big its moves are.
    // The sheaf's stalks move mostly in their own plane (towards and away from the viewer and along their
    // lean), not across the screen into their neighbours: the last column scales their sideways moves.
    //   az   off   len   droop splay amp  side
    const ROLE = [
      [90, 16, 0.95, 0.10, 0.5, 0.6, 0.5],     // the bud's own eye, up out of its tip
      [58, 44, 0.92, 0.22, 0.3, 1, 0.35],      // the sheaf, up and to the right, towards the viewer,
      [76, 36, 0.8, 0.18, 0.25, 1, 0.35],      // bunched nearly parallel where they leave the bud
      [30, 50, 1.1, 0.28, 0.4, 1, 0.45],       // the one that reaches out past the door
      [100, 42, 0.72, 0.22, 0.3, 1, 0.35],
      [44, 24, 0.66, 0.16, 0.25, 0.8, 0.35],   // nearly straight at the viewer
      [204, 20, 0.32, 0.04, 0.3, 0.5, 1],      // two short ones, low in the cup
      [330, 24, 0.28, 0.04, 0.3, 0.5, 1],
      [252, 48, 0.62, 0.75, 0.35, 0.7, 0.6],   // two that droop over the sill under the eye's weight
      [286, 40, 0.52, 0.6, 0.3, 0.7, 0.6],
      [172, 36, 0.72, 0.3, 0.6, 1, 0.6],       // the hinge side: catches on the folded boards
    ];
    // each stalk's slot round the bouquet, as the viewer sees it
    const SLOT = ROLE.map((_, i) => i).sort((x, y) => ROLE[x][0] - ROLE[y][0]).reduce((o, i, q) => { o[i] = q; return o; }, []);
    // when each comes out: the stalks whose eyes end up side by side come out most of a second apart, so
    // the sheaf unrolls in two waves that interleave rather than as one movement
    const DELAY = [0.85, 1.0, 1.4, 1.15, 1.3, 1.1, 1.6, 1.5, 1.2, 1.7, 1.45];
    const stalks = [];
    for (let i = 0; i < STALKS; i++) {
      const a = (i / STALKS) * Math.PI * 2 + 0.3 * r.range(-0.15, 0.15);
      const thick = r.range(0.022, 0.028);
      // flesh: thick at the bud, tapering, then swelling into a socket the eye sits in (scaled with the
      // eye as it grows), so the eye is held, not stuck on a pin
      const taper = (s) => thick * (1.45 - 0.95 * s) + 0.003;
      let k = null;
      const radius = (s) => { const w = smooth(0.8, 1, s); return taper(s) + ((k ? 0.6 * k.R * k.grow : 0) - taper(s)) * w * Math.sqrt(w); };
      const m = outward(kit.tube(stalkMat, { segments: SEG, radial: RAD, radius, crease: 0.3, under: true }));
      k = {
        m, a, thick, radius, girth: (sv) => radius(sv) * lerp(1, k.gir, smooth(0.15, 0.45, sv)),
        len: i === 0 ? 0.95 : r.range(0.8, 1.3), seed: 31 + i * 7,
        catches: i !== 0 && Math.cos(a) < -0.55,       // the hinge side meets the folded boards
        darts: i % 2 === 0,                           // these keep their slit pupils wide
        spread: i === 0 ? 0.62 : r.range(0.55, 1.0),
        delay: DELAY[i] + (i ? 0.12 * M.hash(i, 17) : 0),   // stalks whose eyes end up side by side come out apart
        T: r.range(0.95, 1.3),                         // how long it takes to unroll
        R: i === 0 ? 0.088 : r.range(0.062, 0.082),
        D: r.range(0.55, 0.8), t0: -r.range(0, 0.8),
        twist: r.range(-0.9, 0.9),                    // the plane its tip curls in: 0 straight out, +-1 sideways
        amp: i === 0 ? 0.6 : 1,
        fw: 0.3 + 0.2 * M.hash(i, 55), fw2: 0.25 + 0.2 * M.hash(i, 56), fF: 1.2 + 0.5 * M.hash(i, 57),
        ph3: 6.28 * M.hash(i, 59), ph4: 6.28 * M.hash(i, 61), ph5: 6.28 * M.hash(i, 63), ph6: 6.28 * M.hash(i, 65),
        pts: Array.from({ length: CP }, () => new THREE.Vector3()),
        pos: new THREE.Vector3(), face: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1),
        hid: false, held: false, gir: 1, yk: 0, ykRaw: 0, grow: 0,
      };
      const Ro = ROLE[i];
      k.az = Ro[0] * Math.PI / 180; k.off = Ro[1] * Math.PI / 180; k.len = Ro[2]; k.droop = Ro[3]; k.spread = Ro[4]; k.amp = Ro[5]; k.side = Ro[6]; k.twist = (SLOT[i] % 2 ? 1 : -1) * Math.max(0.4, Math.abs(k.twist)) * Ro[6];   // neighbours curl their tips in opposite planes
      k.catches = i === 10;
      // (the static form: straight out of the bud along its axis, round it at angle a, as it always was)
      k.rad0 = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      k.ax = new THREE.Vector3(0, 0, 1); k.rad = k.rad0.clone(); k.tang = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0); k.yd = k.tang.clone();
      k.axL = new THREE.Vector3(); k.radL = new THREE.Vector3();
      k.sS = (M.hash(i, 81) < 0.5 ? -1 : 1) * (1.2 + 0.8 * M.hash(i, 83)); k.sTw = 1.2 * (M.hash(i, 85) - 0.5);
      // underside: towards the bouquet's axis and down
      k.m.underFn = (Tg, s, U) => U.set(-k.rad.x * 0.6, -k.rad.y * 0.6 - 0.8, 0).normalize();
      // the hinge side unrolls early, while the bud is still crawling, so it is inside the box when the
      // bud lunges and drags across the folded boards
      if (k.catches) { k.delay -= 0.95; k.T = 1.1; }
      k.start = k.delay - 0.2;
      k.yopt = { every: 1.1, chance: 0.35, hold: 0.14, back: 0.8, from: k.delay + k.T * 0.5 };
      stalks.push(k);
    }

    // each petal flinches with the stalk nearest it round the bud
    for (const p of petals) {
      let best = 9;
      for (let i = 1; i < STALKS; i++) { const dd = Math.abs(Math.atan2(Math.sin(p.a - stalks[i].az), Math.cos(p.a - stalks[i].az))); if (dd < best) { best = dd; p.near = i; } }
    }

    // ---- The stalks and the thorns as one mesh: each stalk's tube is posed by kit.tube and copied in.
    const VS = (SEG + 1) * (RAD + 1);
    const thornGeo = new THREE.ConeGeometry(0.011, 0.034, 6, 1); thornGeo.translate(0, 0.017, 0);
    const TV = thornGeo.attributes.position.count;
    // Branchlets (Robin, 2026-12-05: "a few little branchlets"): short twigs off five of the stalks, each
    // curving towards its stalk's tip and ending in a small knot, in the same mesh. [stalk, along it, round it]
    const branchGeo = (() => {
      const H = 0.07, twig = new THREE.ConeGeometry(0.008, H, 6, 5, true);
      const bend = (y) => 0.2 * H * (y / H) ** 2;
      twig.translate(0, H / 2, 0);
      const tp = twig.attributes.position;
      for (let x = 0; x < tp.count; x++) tp.setX(x, tp.getX(x) * (1 - 0.55 * tp.getY(x) / H) + bend(tp.getY(x)));
      const nub = new THREE.SphereGeometry(0.0065, 7, 5); nub.translate(bend(H), H, 0);
      const m = mergeGeometries([twig, nub]); m.computeVertexNormals();
      return m;
    })();
    const BV = branchGeo.attributes.position.count;
    const branches = [[1, 0.5, 0.8], [3, 0.42, -1.3], [4, 0.58, 2.3], [5, 0.47, -0.5], [8, 0.4, 1.7], [2, 0.62, 3.0]]
      .map(([i, u, a], j) => ({ i, u, a, sc: r.range(0.85, 1.2), ph: r.range(0, 6.28), w: 1.6 + 0.5 * j % 3, p0: new THREE.Vector3(), p1: new THREE.Vector3(), k: 0 }));
    const NV = STALKS * VS + THORNS * TV + branches.length * BV;
    const mg = new THREE.BufferGeometry();
    const mpos = new Float32Array(NV * 3), mnor = new Float32Array(NV * 3), muv = new Float32Array(NV * 2), mund = new Float32Array(NV);
    {
      const idx = [], tIdx = stalks[0].m.geometry.index.array, tuv = stalks[0].m.geometry.attributes.uv.array;
      for (let s = 0; s < STALKS; s++) { for (const x of tIdx) idx.push(x + s * VS); muv.set(tuv, s * VS * 2); }
      const ci = thornGeo.index.array, cuv = thornGeo.attributes.uv.array;
      for (let s = 0; s < THORNS; s++) { const o = STALKS * VS + s * TV; for (const x of ci) idx.push(x + o); muv.set(cuv, o * 2); }
      const bi = branchGeo.index.array, buv = branchGeo.attributes.uv.array;
      for (let s = 0; s < branches.length; s++) { const o = STALKS * VS + THORNS * TV + s * BV; for (const x of bi) idx.push(x + o); muv.set(buv, o * 2); }
      mg.setIndex(idx);
    }
    mg.setAttribute('position', new THREE.BufferAttribute(mpos, 3).setUsage(THREE.DynamicDrawUsage));
    mg.setAttribute('normal', new THREE.BufferAttribute(mnor, 3).setUsage(THREE.DynamicDrawUsage));
    mg.setAttribute('uv', new THREE.BufferAttribute(muv, 2));
    mg.setAttribute('under', new THREE.BufferAttribute(mund, 1).setUsage(THREE.DynamicDrawUsage));
    const stalkMesh = kit.mesh(mg, stalkMat);
    stalkMesh.frustumCulled = false;
    root.add(stalkMesh);
    const thorns = Array.from({ length: THORNS }, (_, j) => ({ u: 0.22 + 0.6 * (j / (THORNS - 1)) + r.range(-0.03, 0.03), a: j * 2.4 + r.range(-0.3, 0.3), s: r.range(0.8, 1.2) }));

    // ---- Pollen (Robin, 2026-12-05: "a little puff of pollen comes out as it opens"): a puff blown out of
    // the bud's mouth as the first petals spring, and a smaller one shaken off at the dead stop. Each grain
    // flies out fast, slows in the air, sinks a little and shrinks away. Too small to cast a shadow.
    const PUFF = 0.34;
    const pollen = kit.instanced(new THREE.IcosahedronGeometry(0.0085, 0), kit.mat('#F0CF58', { rough: 0.9, emissive: 0.9, glow: '#FFE07A' }), POLLEN);
    pollen.castShadow = false; pollen.receiveShadow = false; pollen.frustumCulled = false; pollen.visible = false;
    root.add(pollen);
    const grains = Array.from({ length: POLLEN }, (_, j) => {
      const late = j >= 40;
      return { t0: late ? LUNGE + r.range(0, 0.05) : PUFF + r.range(0, 0.14), sp: r.range(0.45, 1.25) * (late ? 0.6 : 1), life: r.range(1.0, 1.8),
        sz: r.range(0.55, 1.3), ph: r.range(0, 6.28), dir: new THREE.Vector3(r.range(-0.9, 0.9), r.range(-0.45, 0.85), 1).normalize(),
        o: null, p: new THREE.Vector3() };
    });

    // ---- Eyes (eye.js): the bud's own at full detail with its third lid, the rest lighter. Lids of the
    // stalks' own green skin.
    const eyes = stalks.map((k, i) => {
      const e = makeEye(kit, { radius: k.R, pupil: 'slit', seed: 40 + i * 3, detail: i === 0 ? 1 : 0.5, membrane: i === 0,
        inner: Math.cos(k.az) > 0 ? 1 : -1, palette: { skin: kit.shade(PALETTE.green, 0.08) } });
      root.add(e.group);
      return e;
    });

    const v = new THREE.Vector3(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
    const bud = new THREE.Vector3(), budIn = new THREE.Vector3(), rad = new THREE.Vector3(), tang = new THREE.Vector3();
    const by = new THREE.Vector3(), bz = new THREE.Vector3(), g = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    const STILL_BUD = new THREE.Vector3(0.0, -0.06, -0.62);
    const CY = new Float32Array(SU + 1), CZ = new Float32Array(SU + 1), CA = new Float32Array(SU + 1);

    // Pose one petal: its hinge angle at the base (theta) and how far its tip has peeled back (curl, radians
    // at the tip, growing along it), written into its ring's buffers.
    function placePetal(p, theta, curl, at, cl) {
      const pa = p.a + spinOff;
      rad.set(Math.cos(pa), Math.sin(pa), 0);
      tang.set(Math.sin(pa), -Math.cos(pa), 0);           // -t, so (x, y, z) stays right-handed
      by.copy(Z).multiplyScalar(Math.cos(theta)).addScaledVector(rad, Math.sin(theta));
      bz.copy(Z).multiplyScalar(Math.sin(theta)).addScaledVector(rad, -Math.cos(theta));
      v.copy(at).addScaledVector(rad, p.ring + cl * p.layer);
      p.base.copy(v);
      // closed (cl 1): narrower, the cup undone and the blade wrapped round the bud's curve instead
      const wf = lerp(1, p.wfC, cl), cupK = cl * p.tpl.cup, wrK = cl * wf * wf / (2 * p.Rb), rw = p.tpl.rw;
      const dl = p.L / SU;
      let cy = 0, cz = 0;
      for (let i = 0; i <= SU; i++) {
        const u = i / SU;
        CA[i] = p.bend * u + curl * Math.pow(u, 1.6); CY[i] = cy; CZ[i] = cz;
        if (i < SU) { const um = (i + 0.5) / SU, am = p.bend * um + curl * Math.pow(um, 1.6); cy += dl * Math.cos(am); cz -= dl * Math.sin(am); }
      }
      const P = p.mesh.geometry.attributes.position.array, N = p.mesh.geometry.attributes.normal.array, T0 = p.tpl.pos, N0 = p.tpl.nor;
      const off = p.k * PV * 3;
      for (let i = 0; i <= SU; i++) {
        const ca = Math.cos(CA[i]), sa = Math.sin(CA[i]);
        const w = rw[i];
        for (let j = 0; j <= SV; j++) {
          const o = (i * (SV + 1) + j) * 3, x0 = T0[o], x = x0 * wf, z = T0[o + 2] + (cupK / w + wrK) * x0 * x0;
          const ly = CY[i] + z * sa, lz = CZ[i] + z * ca;
          P[off + o] = v.x + tang.x * x + by.x * ly + bz.x * lz;
          P[off + o + 1] = v.y + tang.y * x + by.y * ly + bz.y * lz;
          P[off + o + 2] = v.z + tang.z * x + by.z * ly + bz.z * lz;
          // (the normal tilted by the change of slope across the blade)
          const n0z = N0[o + 2], sx = 2 * x0 * (cupK / w + wrK) / wf;
          let nx = N0[o] / wf - sx * n0z;
          const nl = 1 / Math.hypot(nx, N0[o + 1], n0z); nx *= nl;
          const ny = (N0[o + 1] * ca + n0z * sa) * nl, nz = (-N0[o + 1] * sa + n0z * ca) * nl;
          N[off + o] = tang.x * nx + by.x * ny + bz.x * nz;
          N[off + o + 1] = tang.y * nx + by.y * ny + bz.y * nz;
          N[off + o + 2] = tang.z * nx + by.z * ny + bz.z * nz;
        }
      }
      p.tip.copy(v).addScaledVector(by, CY[SU]).addScaledVector(bz, CZ[SU]);
    }
    // How far the petal's outer half (its edges and midline) is into the boards, as kit.keepOut would push it.
    const PR = 0.006, pq = new THREE.Vector3();
    function petalInto(p) {
      const P = p.mesh.geometry.attributes.position.array, off = p.k * PV * 3;
      let worst = 0;
      for (let i = SU >> 1; i <= SU; i++) for (const j of [0, SV >> 1, SV]) {
        const o = off + (i * (SV + 1) + j) * 3;
        pq.set(P[o], P[o + 1], P[o + 2]);
        const x = pq.x, y = pq.y, z = pq.z;
        kit.keepOut(pq, PR, 0);
        worst = Math.max(worst, Math.hypot(pq.x - x, pq.y - y, pq.z - z));
      }
      return worst;
    }

    // Waking (look): set while the static form is re-posed with the pointer's pull added.
    let woke = null;
    // The pointer's pull on the pose: the waking's while woken, or the one on screen at a replay's click, eased
    // out with s.fromStatic (w is how much of its gaze and roll replace the performance's)
    let pull = null, lastPull = null;
    const replayPull = { wake: 0, lean: 0, at: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, w: 0 };
    const eyeAim = kit.follow({ hold: 0.6, cut: 0.8, rate: 0.9 });
    const lagged = new THREE.Vector3(), T = new THREE.Vector3();
    const yawOf = (u) => Math.atan2(u.x, u.z), pitchOf = (u) => Math.asin(Math.max(-1, Math.min(1, u.y)));

    // ---- Motion (docs/MOTION.md, round 3). Everything on smooth time. The bud is the body: it crawls,
    // lunges and stops dead, late, with a slow heave under it. Each stalk point is on its own late time
    // (the thick end later than the tip, motion.mass), and each stalk's shape is drawn by integrating its
    // curvature from the bud, a hydrostat like day 1's tentacles:
    //   curl    a coil rolling in from the tip, in the stalk's own plane (out, or twisted to one side)
    //   wave    two slow bends travelling from base to tip, one out and one sideways
    //   flap    the loose end swinging and reversing, driven from behind
    //   elbow   a temporary kink part way along
    //   tip     the tip's own small clock
    //   sweep   the whole stalk swinging round; lift, the whole stalk leaning out
    // with its length (ext); radius goes as 1/sqrt(stretch). While it unrolls, its tip is coiled and
    // uncoils as it comes, so the reach runs from base to tip.
    const ACTS = {
      reach: [1.18, 0.05, 0, 0.25, 0, 0], withdraw: [0.74, 0.62, 0, -0.1, 0, 0], curl: [0.95, 1.0, 0, 0.1, 0, 0],
      uncurl: [1.05, -0.3, 0, 0.15, 0, 0], flap: [1.0, 0.15, 0, 0.2, 1, 0], sweep: [1.0, 0.3, 1, 0.05, 0, 0],
      fetch: [0.92, 0.05, 0, 0.12, 0, 1], hold: [0.98, 0.12, 0, 0, 0, 0],
    };
    const NEUTRAL = [1, 0, 0, 0, 0, 0];
    const ORDER = ['reach', 'curl', 'flap', 'hold', 'uncurl', 'sweep', 'withdraw', 'fetch'];
    // a stalk's key j: neighbours round the bouquet (slots q and q+1) are 5 apart in the order, so never the
    // same when their keys line up
    const keyOf = (k, q, j, o) => {
      const A = ACTS[ORDER[(((3 * j + 5 * q) % 8) + 8) % 8]], h = M.hash(q * 31 + j, 71) - 0.5;
      o[0] = A[0] * (1 + 0.1 * h); o[1] = A[1] * (1 + 0.3 * h); o[2] = A[2] * (M.hash(q, j + 90) < 0.5 ? 0.35 : -0.35);
      o[3] = A[3] * (1 + 0.4 * h); o[4] = A[4]; o[5] = A[5];
      return o;
    };
    const K0 = [0, 0, 0, 0, 0, 0], K1 = [0, 0, 0, 0, 0, 0], K2 = [0, 0, 0, 0, 0, 0], K3 = [0, 0, 0, 0, 0, 0];
    function actsAt(k, i, tau, o) {
      const x = (tau - k.t0) / k.D, j = Math.floor(x), f = x - j;
      const q = SLOT[i]; keyOf(k, q, j - 1, K0); keyOf(k, q, j, K1); keyOf(k, q, j + 1, K2); keyOf(k, q, j + 2, K3);
      for (let n = 0; n < 6; n++) {
        const a = K0[n], b = K1[n], c = K2[n], dd = K3[n];
        o[n] = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - dd) * f * f + (3 * b - a - 3 * c + dd) * f * f * f);
      }
      o[4] = Math.max(0, o[4]); o[5] = Math.max(0, o[5]);
      return o;
    }
    const KAP = [0, 0];
    function curvature(k, sN, OUT, tau, A) {
      const c = A[1], front = 1 - 0.75 * Math.min(1, Math.abs(c)), curl = c * (9 / OUT) * smooth(front, 1, sN);
      const cw = Math.cos(k.twist), sw = Math.sin(k.twist);
      let kt = curl * cw, kp = curl * sw;
      kt += (1.1 / OUT) * (0.3 + sN) * Math.sin(6.283 * (1.2 * sN - k.fw * tau) + k.ph3);
      kp += (0.8 / OUT) * (0.3 + sN) * Math.sin(6.283 * (1.0 * sN - k.fw2 * tau) + k.ph6);
      kp += A[4] * (6 / OUT) * smooth(0.35, 1, sN) * Math.sin(6.283 * (k.fF * tau - 0.8 * sN) + k.ph4);
      kt -= A[5] * (2.0 / (0.115 * OUT)) * Math.exp(-(((sN - 0.42) / 0.065) ** 2));
      const tq = 0.6 * Math.sin(6.283 * 1.1 * tau + k.ph5) + 0.4 * Math.sin(6.283 * 1.7 * tau + k.ph3);
      kp += (1.6 / OUT) * tq * smooth(0.78, 1, sN);
      // a gentle S: bent one way near the bud and back the other way further out
      const sc = (k.sS / OUT) * Math.cos(Math.PI * sN);
      kt += sc * Math.cos(k.sTw); kp += sc * Math.sin(k.sTw);
      KAP[0] = kt; KAP[1] = kp;
    }

    // the bud at time tb: crawl, lunge and dead stop (jo-ha-kyu), with the body's heave on top
    // (jo-ha-kyu with the crawl carried on under the break, so the bud never sags to a halt before it lunges)
    // (round 6, "it shoots out more": the last stretch on a fifth power, so it arrives far faster)
    const jhk = (x) => { x = clamp01(x); if (x < 0.55) return 0.2 * (x / 0.55); const k = (x - 0.55) / 0.45; return 0.2 + 0.1636 * k + 0.6364 * k ** 5; };
    // the lunge carries it past where it stops, and it snaps back: a hard, quickly damped spring
    const overshoot = (x) => (x <= 0 ? 0 : Math.sin(6.283 * 2.4 * x) * Math.exp(-x / 0.11));
    // Then the whole flower jerks left and right (Robin, 2026-12-05: "The flower itself needs to be jerking
    // left and right a bit"): held, then snapped to the next place in about three frames, each a different
    // distance and wait so it never settles into a rhythm. [seconds after the stop, x]
    // (and twice more once the heads have tilted, before it settles)
    const JERK = [[0, 0], [0.35, -0.075], [0.95, 0.065], [2.3, -0.06], [3.0, 0.05], [3.6, 0]];
    // (each one a flinch, not a cut: there in a few frames, a little past, back, and never quite still
    // between, so it reads as a muscle and not a stepped animation)
    const flinch = (x) => { if (x <= 0) return 0; const a = x / 0.05, w = 6.283 * 1.6 * x; return 1 - Math.exp(-a) * ((1 + a) * Math.cos(w) + 0.25 * Math.sin(w)); };
    const jerkAt = (x) => {
      let v = 0;
      for (let j = 1; j < JERK.length; j++) v += (JERK[j][1] - JERK[j - 1][1]) * flinch(x - JERK[j][0]);
      return v;
    };
    // (tb is on the performance's own clock, already lagged: the freeze stops every part on the same frame)
    function budAt(tb, live, o) {
      const cb = tb, u = tb <= 0 ? 0 : jhk(cb / LUNGE);
      o.set(0.05 + jerkAt(cb - LUNGE), -0.04, lerp(-0.82, 0.42, u) + 0.075 * overshoot(cb - LUNGE));
      o.x += live * 0.03 * (M.heave(cb, 5, 2.3) - 0.5);
      o.y += live * 0.026 * (M.heave(cb, 6, 3.1) - 0.5);
      o.z += live * 0.024 * (M.heave(cb, 7, 2.7) - 0.5);
      o.lerp(STILL_BUD, 1 - live);
      if (pull) {
        // the bud leans a little towards the pointer
        T.set(pull.at.x - o.x, pull.at.y - o.y, 0);
        const l = T.length();
        if (l > 1e-4) o.addScaledVector(T, (Math.min(l, 0.5) / l) * 0.06 * pull.lean);
        o.z += 0.025 * pull.wake;
      }
      return u;
    }

    // The hinge side's unrolling, caught on the boards: it reaches 0.42, is held there while the length
    // behind it piles up, then slips past in a few frames.
    const catchAt = (s) => (s <= 0.42 ? s : s <= 0.72 ? 0.42 : s - 0.3 * (1 - smooth(0, 1, (s - 0.72) / 0.1)));
    // A yank, smeared: the pull lands over eight frames, most of it on the first two, so it reads as a snap
    const YW = [14, 8, 5, 3, 2, 2, 1, 1];
    const yankS = (k, t) => { let s = 0; for (let j = 0; j < 8; j++) s += YW[j] * M.yank(t - j / 60, k.seed, k.yopt); return s / 36; };

    // Each stalk's own character, laid over the shared keyed actions once it is out, so no two move alike:
    // the bud's eye bobs, one scans left and right with its eye going ahead of it, the reacher pushes out
    // much further, holds, pulls back and pushes again, two coil and uncoil their tips, the one straight
    // at the viewer nods and cocks its head, the two low ones rise to peer over the cup, the two
    // drooping ones swing like pendulums and lift their heads at the ends of the swing; the hinge side
    // keeps to its feeling along the boards. [ext, curl, sweep, lift]; NaN leaves the shared key's value.
    const CHAR = ['bob', 'scan', 'coil', 'push', 'coil', 'cock', 'peer', 'peer', 'sway', 'sway', null];
    const CW = [0.5, 0.85, 0.7, 0.9, 0.7, 0.75, 0.8, 0.8, 0.8, 0.8, 0];
    // (a sine that dwells at its ends and crosses quickly between them: a look one way, then the other)
    const dwell = (x) => { const y = Math.sin(x); return y * (1.5 - 0.5 * y * y); };
    // the reacher's push: out, held, recoiling short as if stung (the one fast move, a lunge backwards),
    // then easing out again (key times after it is out; eased between, the recoil hard)
    const PUSH = [[0, 0], [0.55, 1], [1.3, 0.92], [1.48, -0.3], [2.0, -0.2], [2.5, 1], [9, 1]];
    // (it recoils sideways as well as back, since straight back is along the line of sight and barely shows)
    const RECOIL = 3;
    let pushSide = 0;
    const pushAt = (x) => {
      pushSide = 0;
      if (x <= 0) return 0;
      for (let j = 1; j < PUSH.length; j++) if (x < PUSH[j][0]) {
        const [a, va] = PUSH[j - 1], [b, vb] = PUSH[j], f = (x - a) / (b - a);
        if (j === RECOIL) pushSide = M.ease.lunge(f);
        else if (j === RECOIL + 1) pushSide = 1 - f * f * (3 - 2 * f);
        return lerp(va, vb, j === RECOIL ? M.ease.lunge(f) : f * f * (3 - 2 * f));
      }
      return 1;
    };
    const CH = [0, 0, 0, 0];
    function character(k, i, tau) {
      const kind = CHAR[i], x = Math.max(0, tau - k.delay - 0.5 * k.T), ph = k.ph4;
      CH[0] = NaN; CH[1] = NaN; CH[2] = NaN; CH[3] = NaN;
      if (kind === 'bob') CH[3] = 0.25 * Math.sin(6.283 * 0.55 * x + ph);
      else if (kind === 'scan') { CH[2] = (0.62 / k.side) * dwell(6.283 * 0.4 * x + ph); CH[0] = 1.05; }
      else if (kind === 'push') { const v = pushAt(x); CH[0] = 1 + 0.42 * v; CH[1] = 0.05 - 0.6 * Math.min(0, v); CH[3] = 0.2 * v; CH[2] = (-0.6 / k.side) * pushSide; }
      else if (kind === 'coil') { const c = Math.sin(6.283 * 0.42 * x + ph); CH[1] = 0.6 + 0.95 * c; CH[0] = 1 - 0.1 * c; }
      else if (kind === 'cock') { CH[0] = 1.08 + 0.12 * Math.sin(6.283 * 0.3 * x + ph); CH[3] = 0.25 * Math.sin(6.283 * 0.62 * x + ph); }
      else if (kind === 'peer') { const r = 0.5 + 0.5 * Math.sin(6.283 * 0.36 * x + ph - 1.57); CH[3] = 0.55 * r; CH[0] = 1 + 0.25 * r; CH[1] = 1.3 * r - 0.2; }   // (rising, its neck hooks over the rim)
      else if (kind === 'sway') { const w = Math.sin(6.283 * (i % 2 ? 0.27 : 0.34) * x + ph); CH[2] = (0.5 / k.side) * w; CH[3] = 0.35 * w * w; CH[1] = 0.9 * w * w - 0.1; }   // (its head lifting at the ends)
      return kind ? CW[i] * smooth(0, 0.6, x) : 0;
    }
    // where its eye looks while it does it: [yaw, roll, how much of the head stays on its stalk not the viewer]
    const CG = [0, 0, 0];
    // (the one straight at the viewer cocks its head like a bird: held, then cut to the next angle in a frame)
    const COCK = [0.35, -0.75, 0.6, -0.55], COCK_T = 0.8;
    const cockN = (k, tau) => Math.floor(Math.max(0, tau - k.delay - 0.5 * k.T) / COCK_T);
    function charGaze(k, i, tau) {
      const kind = CHAR[i], x = Math.max(0, tau - k.delay - 0.5 * k.T), ph = k.ph4, w = smooth(0, 0.6, x);
      CG[0] = 0; CG[1] = 0; CG[2] = 0;
      if (kind === 'scan') { CG[0] = 0.5 * dwell(6.283 * 0.4 * (x + 0.15) + ph) * w; CG[2] = 0.55 * w; }
      else if (kind === 'cock') CG[1] = COCK[Math.floor(x / COCK_T) % 4] * w;
      else if (kind === 'sway') { CG[0] = -0.25 * Math.sin(6.283 * (i % 2 ? 0.27 : 0.34) * x + ph) * w; CG[2] = 0.3 * w; }
      else if (kind === 'peer') CG[0] = 0.3 * Math.sin(6.283 * 0.2 * x + ph) * w;
      return CG;
    }

    // One stalk point c at time t, into out. Each point is on its own late time.
    const A = [0, 0, 0, 0, 0, 0], Bp = new THREE.Vector3(), dv = new THREE.Vector3();
    const ST = { g: 0, Lv: 0, Lfull: 1, spread: 0, ext: 1 };
    function stalkState(k, i, ct, t, live) {
      let gr = clamp01((ct - k.delay) / k.T);
      if (k.catches) gr = catchAt(gr);
      ST.g = gr;
      const ub = jhk(ct / LUNGE), feel = k.catches ? 1 - clamp01((ub - 0.15) / 0.5) : 0;
      actsAt(k, i, ct, A);
      const cw = character(k, i, ct);
      if (cw > 0) for (let n = 0; n < 4; n++) if (CH[n] === CH[n]) A[n] = lerp(A[n], CH[n], cw);
      const act = smooth(0.55, 1, gr) * live * k.amp;
      for (let n = 0; n < 6; n++) A[n] = lerp(NEUTRAL[n], A[n], act);
      // still unrolling: the tip is coiled and uncoils as it comes
      A[1] = lerp(0.9, A[1], smooth(0.3, 1, gr));
      ST.ext = A[0];
      ST.Lfull = k.len * A[0] * (1 + 0.25 * feel);
      const sL = i === 0 ? 0.33 : 0.08;
      ST.Lv = lerp(sL, lerp(sL, ST.Lfull, gr), live) * (pull && i === 0 ? 1 + 0.07 * pull.wake : 1);
      const tl = smooth(0, 1, (t - TILT) / 0.07) * live;
      ST.spread = lerp(i === 0 ? 0 : 0.2, lerp(lerp(0.2, k.spread, smooth(0, 0.3, gr)), 1.2, feel * Math.min(1, gr * 4)) + 0.1 * tl, live);
    }
    function stalkPoint(k, i, c, ctNow, t, live, out) {
      // (a stalk still folded in the bud rides with it; the thick end lags the tip only once it is out)
      const u = c / (CP - 1), w = Math.pow(1 - u, 1.1) * smooth(0, 0.5, k.g || 0);
      const ct = ctNow - LAG * w;
      budAt(ct, live, Bp);
      stalkState(k, i, ct, t, live);
      const Lv = ST.Lv, OUT = Math.max(ST.Lfull, Lv), sc = u * Lv;
      // (out of the bud it splays a little first, then bends up and out along its lean in the bouquet)
      const k0 = (lerp(0.9, 0.15, live) * ST.spread) / Math.max(0.05, Lv);
      let th = lerp(0.35 * ST.spread, 0.3 * ST.spread + 0.4 * A[3], live), ph = live * A[2] * k.side;
      // the eye's weight: a stalk held out bends down most near the bud (a loaded cantilever)
      const dro = live * k.droop * ST.g;
      const n = Math.max(2, Math.ceil(sc / 0.025)), ds = sc / n;
      out.copy(Bp).addScaledVector(k.rad, i === 0 ? 0.015 * live : 0.02);
      for (let s = 0; s < n; s++) {
        const sN = ((s + 0.5) * ds + OUT - Lv) / OUT;
        curvature(k, sN, OUT, ct, A);
        th += (k0 + live * KAP[0]) * ds * 0.5; ph += live * KAP[1] * k.side * ds * 0.5;
        const cp = Math.cos(ph);
        dv.copy(k.ax).multiplyScalar(Math.cos(th) * cp).addScaledVector(k.rad, Math.sin(th) * cp).addScaledVector(k.tang, Math.sin(ph));
        if (dro > 0) {
          const f = Math.min(1, ((s + 0.5) * ds) / Math.max(1e-3, Lv)), cA = Math.max(-1, Math.min(1, -dv.y)), al = Math.acos(cA);
          const al2 = Math.max(0, al - dro * f * (2 - f));
          if (al > 1e-4) { const k1 = Math.sin(al2) / Math.sin(al); dv.y += cA; dv.multiplyScalar(k1); dv.y -= Math.cos(al2); }
        }
        out.addScaledVector(dv, ds);
        th += (k0 + live * KAP[0]) * ds * 0.5; ph += live * KAP[1] * k.side * ds * 0.5;
      }
      // pulled sideways by nothing now and then, hardest at the tip
      const yk = live > 0 ? yankS(k, ct) : 0;
      out.addScaledVector(k.yd, yk * 0.15 * u * u * live);
      // it sags a little under its own weight, more the further out it is
      out.y -= 0.07 * u * u * live * ST.g * Lv;
      if (c === CP - 1) { k.yk = yk; k.g = ST.g; k.gir = lerp(1, 1 / Math.sqrt(Math.max(0.6, ST.ext)), live); }
      return out;
    }

    // Silhouette (docs/MOTION.md): two stalks whose edges run alongside each other on screen read as one
    // shape. Where the gap between their outlines falls inside a few pixels, both are eased apart
    // sideways just past it; the push rises steeply from the touching point, so the passage from in
    // front to clear takes a frame. Measured as the camera sees it, from the stalks' outer halves (the inner
    // halves meet at the bud by construction) and against the stem below the bud.
    // (the viewer is where the scene's camera stands when this door is open, in the horror's own frame:
    // fixed, so the motion is the same whether or not a frame has been drawn yet)
    const VIEW = new THREE.Vector3(5.8157, 0.3681, 16.1149);
    const /* a pixel of the scene camera's 800-high frame */ PX = Math.tan(13 * Math.PI / 180) / 400, BAND = 3.6 * PX, EPS = 0.4 * PX;
    const vF = new THREE.Vector3(), vR = new THREE.Vector3(), vU = new THREE.Vector3(), vT = new THREE.Vector3();
    const scr = (p, o) => { vT.copy(p).sub(VIEW); const z = Math.max(1e-3, vT.dot(vF)); o[0] = vT.dot(vR) / z; o[1] = vT.dot(vU) / z; o[2] = z; return o; };
    const sA = [0, 0, 0], sB = [0, 0, 0], sC = [0, 0, 0], sD = [0, 0, 0];
    function segGap(a0, a1, b0, b1, out) {
      // closest points of two screen segments (x, y), as [distance, s, t, nx, ny] with n from b to a
      const ux = a1[0] - a0[0], uy = a1[1] - a0[1], vx = b1[0] - b0[0], vy = b1[1] - b0[1], wx = a0[0] - b0[0], wy = a0[1] - b0[1];
      const Aa = ux * ux + uy * uy, Bq = ux * vx + uy * vy, C = vx * vx + vy * vy, D = ux * wx + uy * wy, E = vx * wx + vy * wy, den = Aa * C - Bq * Bq;
      let sc = den > 1e-14 ? clamp01((Bq * E - C * D) / den) : 0, tc = C > 1e-14 ? (Bq * sc + E) / C : 0;
      if (tc < 0) { tc = 0; sc = Aa > 1e-14 ? clamp01(-D / Aa) : 0; } else if (tc > 1) { tc = 1; sc = Aa > 1e-14 ? clamp01((Bq - D) / Aa) : 0; }
      const dx = wx + sc * ux - tc * vx, dy = wy + sc * uy - tc * vy, dd = Math.hypot(dx, dy);
      out[0] = dd; out[1] = sc; out[2] = tc; out[3] = dd > 1e-12 ? dx / dd : 1; out[4] = dd > 1e-12 ? dy / dd : 0;
      return out;
    }
    const gapOut = [0, 0, 0, 0, 0], sideW = new THREE.Vector3(), hv = new THREE.Vector3();
    const rStalk = (k, c) => k.radius(c / (CP - 1)) * (c / (CP - 1) > 0.25 ? k.gir : 1);
    function push(pts, c, s, nx, ny, z, amt) {
      // a screen-space nudge on a segment's two ends, as world offsets at that depth
      // (weighted so the nearest point itself moves the full amount)
      amt /= (1 - s) * (1 - s) + s * s;
      sideW.copy(vR).multiplyScalar(nx * z * amt).addScaledVector(vU, ny * z * amt);
      pts[c].addScaledVector(sideW, 1 - s); pts[c + 1].addScaledVector(sideW, s);
    }
    const orient = (p, qq, rr) => Math.sign((qq[0] - p[0]) * (rr[1] - p[1]) - (qq[1] - p[1]) * (rr[0] - p[0]));
    // whether the outer halves of two stalks cross on screen
    function crossing(a, b) {
      const H = CP >> 1;
      for (let x = H; x < CP - 1; x++) for (let y = H; y < CP - 1; y++) {
        scr(a.pts[x], sA); scr(a.pts[x + 1], sB); scr(b.pts[y], sC); scr(b.pts[y + 1], sD);
        if (orient(sA, sB, sC) * orient(sA, sB, sD) < 0 && orient(sC, sD, sA) * orient(sC, sD, sB) < 0) return true;
      }
      return false;
    }
    vF.set(4.3775, 0.0328, 11.5397).sub(VIEW).normalize(); vR.crossVectors(vF, UP).normalize(); vU.crossVectors(vR, vF);
    // each stalk's lean in the bouquet, from the viewer's screen axes
    for (const k of stalks) {
      const sx = Math.cos(k.az), sy = Math.sin(k.az);
      hv.copy(vR).multiplyScalar(sx).addScaledVector(vU, sy);
      k.axL.copy(vF).negate().multiplyScalar(Math.cos(k.off)).addScaledVector(hv, Math.sin(k.off)).normalize();
      k.radL.copy(hv).addScaledVector(k.axL, -hv.dot(k.axL)).normalize();
    }
    const was = stalks.map(() => stalks.map(() => false)), kept = stalks.map(() => Array.from({ length: CP }, () => new THREE.Vector3()));
    function apart(live) {
      // (two stalks lying along one line on screen, one behind the other, must not be eased through each
      // other: any that the easing makes cross go back as they were)
      for (let i = 0; i < STALKS; i++) { for (let c = 0; c < CP; c++) kept[i][c].copy(stalks[i].pts[c]); for (let j = i + 1; j < STALKS; j++) was[i][j] = crossing(stalks[i], stalks[j]); }
      easeApart(live);
      for (let i = 0; i < STALKS; i++) for (let j = i + 1; j < STALKS; j++) {
        if (stalks[i].hid || stalks[j].hid || was[i][j] || !crossing(stalks[i], stalks[j])) continue;
        for (let c = 0; c < CP; c++) { stalks[i].pts[c].copy(kept[i][c]); stalks[j].pts[c].copy(kept[j][c]); }
      }
    }
    function easeApart(live) {
      const H = CP >> 1;
      // (a few passes, as easing one pair apart can close another)
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i < STALKS; i++) for (let j = -1; j < STALKS; j++) {
        if (j >= 0 && j <= i) continue;
        const a = stalks[i], b = j < 0 ? null : stalks[j];
        if (a.hid || (b && b.hid)) continue;
        const bp = b ? b.pts : stemPts, y0 = b ? H : 1, y1 = b ? CP - 1 : stemPts.length - 1 - (stemPts.length - 1 >> 1);
        let best = Infinity, bx = 0, byy = 0, bs = 0, bt = 0, bnx = 0, bny = 0, bzz = 1;
        for (let x = H; x < CP - 1; x++) for (let y = y0; y < y1; y++) {
          scr(a.pts[x], sA); scr(a.pts[x + 1], sB); scr(bp[y], sC); scr(bp[y + 1], sD);
          segGap(sA, sB, sC, sD, gapOut);
          const rr = rStalk(a, x) / sA[2] + (b ? rStalk(b, y) : stemR(y / (stemPts.length - 1))) / sC[2];
          const gg = gapOut[0] - rr;
          if (gg < best) { best = gg; bx = x; byy = y; bs = gapOut[1]; bt = gapOut[2]; bnx = gapOut[3]; bny = gapOut[4]; bzz = sA[2]; }
        }
        if (best >= BAND || best <= -EPS) continue;
        // (a stalk only just poking out is too short to have a steady side to be eased to: it is left be)
        const extra = (BAND + 0.2 * PX - best) * smooth(-EPS, 0, best) * live * smooth(0.12, 0.45, Math.min(a.g, b ? b.g : 1));
        if (extra <= 0) continue;
        if (b) { push(a.pts, bx, bs, bnx, bny, bzz, extra / 2); push(b.pts, byy, bt, -bnx, -bny, bzz, extra / 2); }
        else push(a.pts, bx, bs, bnx, bny, bzz, extra);
      }
    }


    // Copy each stalk's tube into the one mesh (a stalk not yet out collapses to the bud), and pose the
    // thorns on the stem.
    const TP = thornGeo.attributes.position.array, TN = thornGeo.attributes.normal.array, Y = new THREE.Vector3(0, 1, 0), od = new THREE.Vector3(), tw = new THREE.Vector3(), mid = new THREE.Vector3();
    function writeStalks() {
      for (let s = 0; s < STALKS; s++) {
        const k = stalks[s], gg = k.m.geometry.attributes, o = s * VS;
        if (k.hid) {
          for (let x = 0; x < VS; x++) { mpos[(o + x) * 3] = bud.x; mpos[(o + x) * 3 + 1] = bud.y; mpos[(o + x) * 3 + 2] = bud.z - 0.02; }
          continue;
        }
        mpos.set(gg.position.array, o * 3); mnor.set(gg.normal.array, o * 3); mund.set(gg.under.array, o);
      }
      for (let j = 0; j < THORNS; j++) {
        const th = thorns[j], fr = stem.frameAt(th.u);
        // pointing out from the stem (a fixed way round it, so it does not spin), raked towards the bud
        od.set(Math.cos(th.a), Math.sin(th.a), 0.2).addScaledVector(fr.t, -od.dot(fr.t)).normalize();
        g.copy(od).addScaledVector(fr.t, 0.55).normalize();
        q.setFromUnitVectors(Y, g);
        // a thorn against the boards folds flat rather than through them
        v.copy(g).multiplyScalar(0.034 * th.s).add(fr.p).addScaledVector(od, fr.r * 0.8);
        tw.copy(v); kit.keepOut(tw, 0.006, 0);
        const sc = th.s * clamp01(1 - tw.distanceTo(v) / 0.02);
        const o = STALKS * VS + j * TV;
        for (let x = 0; x < TV; x++) {
          v.set(TP[x * 3] * sc, TP[x * 3 + 1] * sc, TP[x * 3 + 2] * sc).applyQuaternion(q).add(fr.p).addScaledVector(od, fr.r * 0.8);
          mpos[(o + x) * 3] = v.x; mpos[(o + x) * 3 + 1] = v.y; mpos[(o + x) * 3 + 2] = v.z;
          v.set(TN[x * 3], TN[x * 3 + 1], TN[x * 3 + 2]).applyQuaternion(q);
          mnor[(o + x) * 3] = v.x; mnor[(o + x) * 3 + 1] = v.y; mnor[(o + x) * 3 + 2] = v.z;
        }
      }
      // the branchlets: out from their stalk a fixed way round it, raked towards its tip, swaying a little,
      // folding flat against the boards like the thorns; nothing until their stalk is well out
      for (let j = 0; j < branches.length; j++) {
        const b = branches[j], k = stalks[b.i], o = STALKS * VS + THORNS * TV + j * BV;
        const sc = k.hid ? 0 : b.sc * smooth(0.35, 0.75, k.grow);
        if (sc <= 1e-4) {
          for (let x = 0; x < BV; x++) { mpos[(o + x) * 3] = bud.x; mpos[(o + x) * 3 + 1] = bud.y; mpos[(o + x) * 3 + 2] = bud.z - 0.02; }
          continue;
        }
        const fr = k.m.frameAt(b.u), sw = b.a + 0.25 * Math.sin(b.ph + b.w * nowT) * clamp01(k.grow);
        od.copy(fr.n).multiplyScalar(Math.cos(sw)).addScaledVector(fr.b, Math.sin(sw)).normalize();
        g.copy(od).addScaledVector(fr.t, 0.7).normalize();
        mid.copy(fr.t).addScaledVector(g, -fr.t.dot(g)); if (mid.lengthSq() < 1e-8) mid.copy(fr.n); mid.normalize();
        // its own x towards the stalk's tip, so it bends that way
        tw.crossVectors(g, mid); m4.makeBasis(mid, g, tw.negate()); q.setFromRotationMatrix(m4);
        v.copy(g).multiplyScalar(0.07 * sc).add(fr.p).addScaledVector(od, fr.r * 0.7);
        tw.copy(v); kit.keepOut(tw, 0.008, 0);
        const sf = sc * clamp01(1 - tw.distanceTo(v) / 0.03);
        for (let x = 0; x < BV; x++) {
          v.set(BP[x * 3] * sf, BP[x * 3 + 1] * sf, BP[x * 3 + 2] * sf).applyQuaternion(q).add(fr.p).addScaledVector(od, fr.r * 0.7);
          mpos[(o + x) * 3] = v.x; mpos[(o + x) * 3 + 1] = v.y; mpos[(o + x) * 3 + 2] = v.z;
          v.set(BN[x * 3], BN[x * 3 + 1], BN[x * 3 + 2]).applyQuaternion(q);
          mnor[(o + x) * 3] = v.x; mnor[(o + x) * 3 + 1] = v.y; mnor[(o + x) * 3 + 2] = v.z;
        }
      }
      mg.attributes.position.needsUpdate = true; mg.attributes.normal.needsUpdate = true; mg.attributes.under.needsUpdate = true;
    }
    const BP = branchGeo.attributes.position.array, BN = branchGeo.attributes.normal.array;

    // Each grain from where the bud's mouth was when it left: fast out, slowed by the air, sinking, drifting,
    // shrinking away. A pure function of the bud's time.
    const pAt = new THREE.Vector3(), pS = new THREE.Vector3(), pQ = new THREE.Quaternion();
    function writePollen(tb, live, staticPose) {
      let any = false;
      for (let j = 0; j < POLLEN; j++) {
        const gr = grains[j], age = tb - gr.t0;
        let sz = 0;
        if (!staticPose && live > 0 && age > 0 && age < gr.life) {
          budAt(gr.t0, 1, pAt); pAt.z += 0.06;
          const fly = gr.sp * 0.24 * (1 - Math.exp(-age * 5));
          pAt.addScaledVector(gr.dir, fly);
          pAt.x += 0.02 * Math.sin(gr.ph + age * 2.3) * age;
          pAt.y += -0.05 * age * age + 0.012 * Math.sin(gr.ph * 1.7 + age * 3.1);
          kit.keepOut(pAt, 0.01, 0);
          sz = gr.sz * smooth(0, 0.03, age) * (1 - smooth(gr.life * 0.45, gr.life, age)) * live;
        }
        if (sz > 1e-3) any = true; else pAt.copy(bud);
        pS.setScalar(Math.max(sz, 1e-4));
        m4.compose(pAt, pQ, pS);
        pollen.setMatrixAt(j, m4);
      }
      pollen.visible = any;
      pollen.instanceMatrix.needsUpdate = true;
    }

    // An eye on its stalk tip: the head (the eye and its lids) turns between the stalk's own direction and
    // the viewer, rolled by `roll`; the globe does the rest of the looking, with an eye's small drift.
    const fx = new THREE.Vector3(), fy = new THREE.Vector3(), fz = new THREE.Vector3(), up2 = new THREE.Vector3(), qi = new THREE.Quaternion();
    function headTowards(e, face, roll) {
      fz.copy(face).normalize();
      up2.set(Math.sin(roll), Math.cos(roll), 0);
      fx.crossVectors(up2, fz); if (fx.lengthSq() < 1e-8) fx.set(1, 0, 0); fx.normalize();
      fy.crossVectors(fz, fx);
      m4.makeBasis(fx, fy, fz);
      e.group.quaternion.setFromRotationMatrix(m4);
    }
    const gazeOf = (e, dirWorld, out) => { qi.copy(e.group.quaternion).invert(); g.copy(dirWorld).applyQuaternion(qi); out[0] = Math.atan2(g.x, g.z); out[1] = Math.atan2(g.y, Math.hypot(g.x, g.z)); return out; };
    const GZ = [0, 0];
    // a glance smeared over six frames, for the eyes that look about
    const GW = [6, 5, 4, 3, 2, 1];
    // Round 6 again (Robin, 2026-12-05, second note: "still not looking around enough", "it looks a bit too
    // random"): the eyes look about together, the way a flock does, not each on its own dice. One scan of the
    // room, held on each place and snapped to the next in a few frames; every stalk follows it a beat behind
    // its neighbour, so the turn ripples through the bouquet. Before the dead stop, and again after the tilt.
    // [clock seconds, yaw, pitch]
    const SCAN = [[0, 0, 0], [0.7, 0.55, 0.1], [1.15, -0.6, 0.3], [1.55, 0.3, -0.35], [1.95, -0.5, -0.05], [2.35, 0.65, 0.3], [2.72, 0, 0],
      [3.45, -0.7, 0.15], [3.95, 0.55, -0.25], [4.5, -0.3, 0.35], [5.05, 0.6, 0.05], [5.6, 0, 0]];
    const SC = [0, 0];
    const scanAt = (x) => {
      SC[0] = 0; SC[1] = 0;
      for (let j = 1; j < SCAN.length; j++) { const k = smooth(0, 0.07, x - SCAN[j][0]); SC[0] += (SCAN[j][1] - SCAN[j - 1][1]) * k; SC[1] += (SCAN[j][2] - SCAN[j - 1][2]) * k; }
      return SC;
    };
    const glanceS = (t, seed) => { let s = 0; for (let j = 0; j < 6; j++) s += GW[j] * M.glance(t - j / 60, seed, { every: 0.6 }); return s / 21; };

    let probe = {};
    const PROBE = {};
    root.userData.probe = () => probe;
    // the parts, for the motion lab and tools/motion/: the stem from the back wall to the bud, each petal
    // as its base and tip, each stalk from the bud to the eye (thick to thin), and each eye (eye.js's own
    // parts: the globe and the lids), one organ with its stalk
    root.userData.parts = [
      { name: 'stem', objects: [stem], probe: () => stemPts.map((p, c) => [p.x, p.y, p.z, stemR(c / (stemPts.length - 1))]) },
      ...petals.map((p, i) => ({ name: i < OUTER ? `petal ${i + 1}` : `inner petal ${i - OUTER + 1}`, group: 'petals', objects: [p.mesh],
        probe: () => [[p.base.x, p.base.y, p.base.z, 0.06], [p.tip.x, p.tip.y, p.tip.z, 0.03]] })),
      ...stalks.map((k, i) => ({ name: `stalk ${i + 1}${k.catches ? ' (hinge)' : ''}`, group: `stalk ${i + 1}`, objects: [stalkMesh],
        probe: () => k.pts.map((p, c) => [p.x, p.y, p.z, k.hid ? 0 : rStalk(k, c)]) })),
      ...stalks.flatMap((k, i) => eyes[i].parts(root, `eye ${i + 1}`).map((pt) => ({ ...pt, group: `stalk ${i + 1}`,
        probe: () => { const x = pt.probe(); if (k.grow < 0.05 || k.hid) for (const y of x) y[3] = 0; return x; } }))),
    ];

    // sound (docs/HORROR-CONTRACT.md, "Sound"): what was heard last frame, to cue each change once
    const heard = { t: -1e9, minor: -1e9, cock: -1, last: {}, recent: [], peel: petals.map(() => 0), yk: stalks.map(() => 0), grow: stalks.map(() => 0),
      held: stalks.map(() => false), tip: stalks.map(() => new THREE.Vector3()), usual: stalks.map(() => -1),
      face: stalks.map(() => new THREE.Vector3()), fusual: stalks.map(() => -1), mem: 0 };
    let nowT = 0;
    function cue(name, o, minor = false, must = false) {
      // (one sound covers a cluster: the same cue again within a few frames is the same event; and the
      // scrape, sounded for as long as a part drags, is not counted against the rest)
      const last = heard.last[name];
      if (!must && last !== undefined && nowT - last < 4 / 60 && nowT >= last) return;
      heard.last[name] = nowT;
      if (name === 'scrape') { kit.cue(name, o); return; }
      while (heard.recent.length && heard.recent[0] < nowT - 1) heard.recent.shift();
      const n = heard.recent.length, big = must || name === 'thud' || name === 'snap' || name === 'creak';
      if (minor && (nowT - heard.minor < 9 / 60 || n >= 4)) return;
      if (!big && n >= 7) return;
      if (big && !must && n >= 8) return;
      if (minor) heard.minor = nowT;
      heard.recent.push(nowT);
      kit.cue(name, o);
    }
    const crossed = (x, at, now) => at < x && now >= x;
    // a damped spring from 0 to 1, starting at rest at x = 0 (seconds), overshooting a little and settling
    const spring = (x, w, z) => { if (x <= 0) return 0; const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * x); return 1 - e * (Math.cos(wd * x) + (z * w / wd) * Math.sin(wd * x)); };
    const peels = new Float32Array(petals.length);

    return {
      root,
      update(s) {
        // the settle: an even withdrawal, ending exactly on the static form. A replay runs it the other way: it
        // starts on the form that was on screen at the click (fromStatic 1, already eased) and comes out of it.
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const live = staticPose ? 0 : Math.min(1 - M.ease.creep(s.settle), 1 - fs);
        if (staticPose && !woke) lastPull = null;
        pull = woke;
        if (!woke && fs > 0 && lastPull && s.fromWake > 0) {
          const P = replayPull; pull = P;
          P.wake = s.fromWake * fs; P.lean = smooth(0.15, 1, s.fromWake) * fs; P.w = fs;
          P.at.copy(lastPull.at); P.yaw = lastPull.yaw; P.pitch = lastPull.pitch; P.roll = lastPull.roll;
        }
        const t = staticPose ? 0 : s.t, ct = clock(t);
        nowT = t;
        // the rosette turns only at rest; while it plays, the CPU pose holds the angle it stopped at
        spinning.on = staticPose; spinOn.value = staticPose ? 1 : 0; spinOff = staticPose ? 0 : spinU.value;
        // every head tilts to the same wrong angle at once, in a few quick frames
        const tilt = smooth(0, 1, (t - TILT) / 0.035) * live;

        // The bud, late: it crawls forward from the back of the box, then comes the rest at once and stops dead.
        const tb = ct - LAG, out = budAt(tb, live, bud);
        budAt(tb - 1 / 60, live, budIn);
        budBase.position.copy(bud);
        spinAt.value.copy(bud);
        writePollen(tb, live, staticPose);
        // the stem, later still towards its root
        const s3 = tb - 0.03, s2 = tb - 0.06, s1 = tb - 0.09;
        stemPts[0].set(0, -0.12, back + 0.03);
        stemPts[1].set(0.03, -0.14, lerp(back + 0.18, back + 0.3, live));
        stemPts[1].x += live * 0.03 * (M.heave(s1, 8, 2.9) - 0.5);
        stemPts[1].y += live * 0.025 * (M.heave(s1, 9, 2.1) - 0.5);
        const u2 = budAt(s2, live, v);
        stemPts[2].set(0.0, lerp(-0.1, -0.12, live), lerp(back + 0.32, -0.45, live * u2));
        stemPts[2].x += live * 0.018 * (M.heave(s2, 10, 2.5) - 0.5);
        stemPts[2].y += live * 0.015 * (M.heave(s2, 11, 3.4) - 0.5);
        budAt(s3, live, v);
        stemPts[3].set(v.x * 0.6, v.y - 0.03, v.z - 0.14);
        stemPts[4].copy(bud).z += 0.02;
        for (const p of stemPts) kit.keepOut(p, 0.06, staticPose ? 0 : 0.5 * live);
        if (!staticPose && kit.interior) for (const p of stemPts) kit.interior.touch(p, 0.5 * live, 0.06);
        stem.setPoints(stemPts);

        // Petals: each on its own beat, in one unbroken move: the wrap lets go, the tip peels back, and
        // the petal swings open from its base, on springs so each overshoots a little and settles. Once
        // open each breathes on its own slow heave, and flinches a few frames after the stalk beside it is
        // yanked. In the settle (live going to 0) every one folds back up into the closed bud.
        for (let j = 0; j < petals.length; j++) {
          const p = petals[j], tp = (p.mesh === outer ? tb : tb - 1 / 60), cp = tp;
          const h = spring(cp - p.at - 0.06, 5.2 / p.dur, 0.42);
          const c = spring(cp - p.at, 6 / p.dur, 0.48);
          const wx = clamp01((cp - p.at + 0.06) / 0.34), wr = 1 - wx * wx * (3 - 2 * wx);
          const br = 0.035 * (M.heave(cp, p.seed, 2.2) - 0.5) * (0.4 + 0.6 * clamp01(h * 2));
          const near = stalks[p.near];
          const fl = live > 0 ? Math.abs(yankS(near, tp - 4 / 60)) * 0.16 : 0;
          const wk = pull && p.mesh === outer ? 0.2 * pull.wake : 0;
          // (the settle folds the inner ring a beat behind the outer, so the bud closes from the outside in)
          const lv = p.mesh === outer ? live : Math.min(1, live * 1.25);
          // (from the resting rosette, which a replay starts on and the settle ends on)
          const th = lerp(p.thS, lerp(p.closedT, p.open, h) + br + fl, lv) + wk;
          const cu = lerp(lerp(p.closedC, p.curl, p.cS), lerp(p.closedC, p.curl, c), lv) + 0.4 * wk;
          const at = p.mesh === outer ? bud : budIn, cl = lerp(p.clS, wr, lv) * (1 - wk);
          placePetal(p, th, cu, at, cl);
          // (a petal opening against a board, as the bud comes past the open door, opens only as far as it lets it)
          if (live > 0 && petalInto(p) > 1e-4) {
            let lo = 0, hi = 1;
            for (let n = 0; n < 8; n++) { const f = 0.5 * (lo + hi); placePetal(p, lerp(p.closedT, th, f), lerp(p.closedC, cu, f), at, cl); if (petalInto(p) > 1e-4) hi = f; else lo = f; }
            placePetal(p, lerp(p.closedT, th, lo), lerp(p.closedC, cu, lo), at, cl);
          }
          peels[j] = h;
        }
        outer.geometry.attributes.position.needsUpdate = true; outer.geometry.attributes.normal.needsUpdate = true;
        inner.geometry.attributes.position.needsUpdate = true; inner.geometry.attributes.normal.needsUpdate = true;

        // Stalks: each point on its own late time.
        for (let i = 0; i < STALKS; i++) {
          const k = stalks[i];
          // its lean, from straight out of the closed bud to its place in the bouquet
          k.ax.copy(Z).lerp(k.axL, live).normalize();
          k.rad.copy(k.rad0).lerp(k.radL, live); k.rad.addScaledVector(k.ax, -k.rad.dot(k.ax)).normalize();
          k.tang.crossVectors(k.ax, k.rad);
          // (a yank is across the line of sight, so it reads as one)
          k.yd.copy(k.tang).addScaledVector(vF, -k.tang.dot(vF)); if (k.yd.lengthSq() > 1e-6) k.yd.normalize(); else k.yd.copy(k.tang);
          for (let c = 0; c < CP; c++) stalkPoint(k, i, c, ct, t, live, k.pts[c]);
          k.held = k.catches && live > 0 && k.g > 0.4199 && k.g < 0.4201;
          // leaning on the boards while it is caught; brushing them otherwise
          for (let c = 1; c < CP; c++) kit.keepOut(k.pts[c], rStalk(k, c) + 0.012 + (c === CP - 1 ? k.R * 1.25 : 0), staticPose ? 0 : (k.held ? 1 : 0.4) * live);
          // the eye swells into being as the stalk starts to unroll, overshooting a little
          const x = clamp01((ct - k.delay + 0.2) / 0.45);
          k.grow = i === 0 ? lerp(0.8, 1, live) : live * (1 - Math.pow(1 - x, 3) + 0.15 * Math.sin(Math.PI * x));
          // a stalk still folded inside the closed bud, its eye not yet there, is not drawn
          k.hid = !staticPose && live >= 1 && i > 0 && ct < k.start;
        }
        if (live > 0) {
          apart(live);
          // (the easing round the fan can turn a stalk back into the boards: they win)
          // and a chord round a board's edge cuts the corner, so the midpoints are kept off too
          for (let i = 0; i < STALKS; i++) {
            const k = stalks[i]; if (k.hid) continue;
            for (let pass = 0; pass < 2; pass++) {
              for (let c = 1; c < CP; c++) kit.keepOut(k.pts[c], rStalk(k, c) + 0.03, 0);
              for (let c = 1; c < CP - 1; c++) {
                tw.copy(k.pts[c]).add(k.pts[c + 1]).multiplyScalar(0.5); mid.copy(tw);
                kit.keepOut(tw, rStalk(k, c + 0.5) + 0.03, 0);
                tw.sub(mid); if (tw.lengthSq() > 0) { k.pts[c].add(tw); k.pts[c + 1].add(tw); }
              }
            }
            for (let c = 1; c < CP; c++) kit.keepOut(k.pts[c], rStalk(k, c) + 0.03, 0);
          }
        }

        for (let i = 0; i < STALKS; i++) {
          const k = stalks[i], e = eyes[i], R = k.R * k.grow;
          k.m.setRadius(k.girth);
          k.m.setPoints(k.pts);
          const fr = k.m.frameAt(1);
          // (the head faces along the last quarter of the stalk, not its last step, which on a short or
          // pressed stalk is too small to give a steady direction)
          k.dir.copy(k.pts[CP - 1]).sub(k.pts[CP - 4]).addScaledVector(fr.t, 0.03).normalize();
          k.pos.copy(fr.p).addScaledVector(k.dir, R * 0.72);
          kit.keepOut(k.pos, R * 1.25, staticPose ? 0 : 0.6 * live);
          // feeling about the room it knocks what it passes (kit.interior): the chair rocks, the picture swings
          if (!staticPose && kit.interior && R > 1e-3) kit.interior.touch(k.pos, 0.6 * live, R);
          const shown = !k.hid && R > 1e-4;
          e.group.visible = shown;
          e.group.position.copy(k.pos);
          e.group.scale.setScalar(Math.max(1e-4, k.grow));
          // the head: between the stalk's direction and the viewer; the bud's own eye turns on to the
          // viewer early in one quick move; the shared wrong tilt
          g.copy(VIEW).sub(k.pos).normalize();
          charGaze(k, i, ct);
          const look = (i === 0 ? smooth(0, 1, (t - 0.12) / 0.14) : 1) * live * (1 - CG[2]);
          d.copy(k.dir).multiplyScalar(1 - 0.7 * look).addScaledVector(g, 0.7 * look);
          // the ones that look about turn their heads with it, not only their eyes (round 6: "it needs to kind of
          // be looking around more"), until everything stops dead before the tilt
          const mt = ct - LAG;
          const dart = (i === 0 ? 0.5 * smooth(0.3, 0.45, t) : smooth(k.delay + 0.2, k.delay + 0.4, t)) * (1 - smooth(2.8, 2.95, ct) + smooth(TILT + 0.3, TILT + 0.45, t)) * live;
          const sc = scanAt(mt - 0.035 * ((i * 3) % STALKS));
          const sy = sc[0] + 0.12 * glanceS(mt, k.seed + 7), sp = sc[1] + 0.08 * glanceS(mt, k.seed + 57);
          if (dart > 0) d.normalize().addScaledVector(vR, 0.55 * sy * dart).addScaledVector(vU, 0.35 * sp * dart);
          if (d.lengthSq() < 1e-6) d.copy(g);
          let roll = 0.62 * tilt + CG[1] * live;
          if (pull && i === 0) roll = lerp(roll, pull.roll, pull.w);
          headTowards(e, d, roll);
          k.face.copy(d).normalize().multiplyScalar(R).add(k.pos);
          // the globe: on the viewer (or the pointer), with a staring eye's drift; a few look about
          gazeOf(e, g, GZ);
          let yaw = Math.max(-0.6, Math.min(0.6, GZ[0])) * look, pitch = Math.max(-0.45, Math.min(0.45, GZ[1])) * look;
          yaw += CG[0] * live;
          yaw += 0.02 * M.fixate(mt, k.seed) * live; pitch += 0.015 * M.fixate(mt, k.seed + 3) * live;
          if (dart > 0) { yaw += 0.45 * sy * dart; pitch += 0.3 * sp * dart; }
          if (pull && i === 0) { yaw = lerp(yaw, pull.yaw, pull.w); pitch = lerp(pitch, pull.pitch, pull.w); }
          e.setGaze(yaw, pitch);
          // heavy lids, never blinking; the bud's eye opens a little as it wakes
          let open = i === 0 ? lerp(0.34, 0.5, live) : 0.5;
          if (pull && i === 0) open += 0.15 * pull.wake;
          e.setLids(open);
          // the slit narrows as the heads tilt
          e.setPupil(lerp(0.28, 0.1, tilt) + (k.darts ? 0.08 * live : 0));
          // the bud's eye draws its third lid across once, just after the tilt
          if (i === 0) { const x = clamp01((t - TILT - 0.12) / 0.5); e.setMembrane(live * 0.8 * Math.sin(Math.PI * x) ** 2); }
        }
        writeStalks();

        // sound: the petals starting to peel, the yanks, the catch and the slip, the eyes arriving, the
        // bud's dead stop, the tilt, the third lid, and any other big jump of a stalk's tip. One budget, so
        // it never chatters.
        nowT = t;
        const sound = !woke && !staticPose && s.settle < 1 && s.dt > 0 && t > heard.t;
        if (sound && heard.t > -1e8) {
          if (crossed(LUNGE, clock(heard.t) - LAG, tb)) cue('thud', { p: bud, strength: 0.85, bulk: 1 }, false, true);
          if (crossed(0.16, heard.t, t)) cue('snap', { p: stalks[0].pos, strength: 0.3, bulk: 0.3 }, false, true);
          if (crossed(TILT, heard.t, t)) cue('snap', { p: stalks[0].pos, strength: 0.6, bulk: 0.5 }, false, true);
          if (crossed(TILT + 0.12, heard.t, t)) cue('wet', { p: stalks[0].pos, strength: 0.25, bulk: 0.05 }, true);
          for (let j = 0; j < petals.length; j++) if (peels[j] > 0.02 && heard.peel[j] <= 0.02) cue('creak', { p: petals[j].tip, strength: 0.18, bulk: 0.1 }, true);
          for (let i = 0; i < STALKS; i++) {
            const k = stalks[i];
            if (CHAR[i] === 'push' && crossed(k.delay + 0.5 * k.T + PUSH[RECOIL - 1][0], clock(heard.t) - LAG, ct - LAG)) cue('snap', { p: k.pos, strength: 0.45, bulk: 0.4 }, false, true);
            if (CHAR[i] === 'cock' && cockN(k, ct) !== heard.cock && heard.cock >= 0) cue('snap', { p: k.face, strength: 0.3, bulk: 0.2 });
            if (Math.abs(k.yk) > 0.15 && Math.abs(heard.yk[i]) <= 0.15) cue('snap', { p: k.pos, strength: 0.35, bulk: k.thick * 10 });
            if (k.held && !heard.held[i]) cue('creak', { p: k.pts[CP - 1], strength: 0.35, bulk: 0.3 });
            if (!k.held && heard.held[i]) { cue('scrape', { p: k.pts[CP - 1], strength: 0.4, bulk: 0.3 }); cue('snap', { p: k.pts[CP - 1], strength: 0.35, bulk: 0.3 }); }
            if (k.grow > 0.05 && heard.grow[i] <= 0.05 && i > 0) cue('wet', { p: k.pos, strength: 0.2 + 0.02 * i, bulk: 0.05 }, true);
            const jump = k.pts[CP - 1].distanceTo(heard.tip[i]);
            // a tip thrown far in one frame snaps; a smaller jump ticks
            if (heard.usual[i] >= 0 && jump > 0.09 && jump > 6 * heard.usual[i]) cue('snap', { p: k.pts[CP - 1], strength: Math.min(0.5, 0.2 + jump), bulk: k.thick * 10 });
            else if (heard.usual[i] >= 0 && jump > Math.max(0.03, 5 * heard.usual[i])) cue('tick', { p: k.pts[CP - 1], strength: Math.min(0.45, 0.1 + jump * 4), bulk: 0.1 }, true);
            heard.usual[i] = heard.usual[i] < 0 ? jump : heard.usual[i] + (jump - heard.usual[i]) * 0.08;
            // and a head flung round in one frame (as it pokes out, or as its stalk bends under it) snaps or ticks
            const fj = k.grow > 0.02 ? k.face.distanceTo(heard.face[i]) : 0;
            if (heard.fusual[i] >= 0 && fj > Math.max(0.04, 6 * heard.fusual[i])) cue('snap', { p: k.face, strength: Math.min(0.45, 0.2 + fj * 2), bulk: 0.2 });
            else if (heard.fusual[i] >= 0 && fj > Math.max(0.012, 4 * heard.fusual[i])) cue('tick', { p: k.face, strength: Math.min(0.4, 0.1 + fj * 4), bulk: 0.05 }, true);
            heard.fusual[i] = k.grow <= 0.02 ? -1 : heard.fusual[i] < 0 ? 0.004 : heard.fusual[i] + (fj - heard.fusual[i]) * 0.08;
          }
        }
        if (!woke) {
          if (t < heard.t || (heard.t <= -1e8 && !staticPose)) { heard.minor = -1e9; heard.last = {}; heard.usual.fill(-1); heard.fusual.fill(-1); heard.recent.length = 0; heard.cock = -1; }   // replayed from the start, or starting from the static form
          heard.t = staticPose || s.settle >= 1 ? -1e9 : t;
          for (let j = 0; j < petals.length; j++) heard.peel[j] = peels[j];
          heard.cock = cockN(stalks[CHAR.indexOf('cock')], ct);
          for (let i = 0; i < STALKS; i++) { const k = stalks[i]; heard.yk[i] = k.yk; heard.held[i] = k.held; heard.grow[i] = k.grow; heard.tip[i].copy(k.pts[CP - 1]); heard.face[i].copy(k.face); }
          probe = PROBE; PROBE.ct = ct; PROBE.out = out; PROBE.live = live; PROBE.tilt = tilt; PROBE.budZ = bud.z;
        }
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        if (s.t <= s.dt + 1e-6) lagged.copy(s.pointer); else lagged.lerp(s.pointer, 1 - Math.exp(-s.dt * 0.6));
        const k0 = stalks[0];
        T.copy(s.pointer).sub(k0.pos).normalize();
        const gy = Math.max(-0.6, Math.min(0.6, yawOf(T) - yawOf(k0.dir)));
        const gp = Math.max(-0.45, Math.min(0.45, pitchOf(T) - pitchOf(k0.dir)));
        const a = eyeAim.update(gy, gp, s);
        // the head rolls to the performance's wrong angle in the same cut that re-aims it
        const amp = clamp01(s.wake / 0.35);
        const rolled = Math.min(1, Math.floor(clamp01((s.t - 0.6) / 0.1) * 3 + 1e-6) / 3);
        woke = { wake: s.wake, lean: smooth(0.15, 1, s.wake), at: lagged, yaw: a.yaw, pitch: a.pitch, roll: 0.5 * rolled * amp, w: 1 };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { lastPull = woke; lastPull.at = lagged.clone(); woke = null; }
      },
    };
  },
};
