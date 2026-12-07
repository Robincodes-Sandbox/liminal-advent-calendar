/* Day 11: the shell. docs/entities/day11.md.
 *
 * A coiled, shimmering, translucent shell knocks against the boards inside the door, then the back wall,
 * and spins out, growing as it comes; red ribs flick up from the centre outwards and spines pop along the
 * keel. The soft thing living in it looks out: its lid flips open, seven arms unroll from the glowing
 * aperture one after another (never two neighbours together), fanned so they never cross, each with its own
 * job (reaching, flapping, sweeping, coiling), and a slit-pupil eye peeks, opens and finds the pointer. It
 * lurches at the viewer and holds there, swaying, its arms still at work (D122.11; its alt stops dead), ducks shyly half into its shell (the arms drawn in a stagger), peeks
 * back out, taps the air at you twice with its reaching arm, preens a wave up its ribs, then snatches its
 * arms in (every other one whipping into a coil) and is yanked home, rocking to rest on its edge.
 *
 * On the entity system (docs/ENTITY-SYSTEM.md): one beat script drives the shell and fires every cue; the
 * arms are strands, each row of each arm on its own critically damped spring in the horror's space, so the
 * tip trails the root through every lurch and spin (the travelling lag the old arms lacked), held to its
 * length by followLeader and kept off the calendar by keepOutChain. The shell is rigid: one transform. The
 * eye is the shared one (makeEyes). No light at run time: the aperture's glow and the nacre are emissive.
 * Static: a small, tight shell on its edge on the tray floor, spines short, the lid shut.
 *
 *  - Decision D17: each arm gives the shell's frame to the analyser, so its follow-through is judged on its own
 *    bending, not on the shell's travel that all seven ride.
 *  - Decision D18: the arms take half the shell's lurches as lag (CARRY 0.5), smooth, and S15 reads 73%. */

import { color, mix, vec3, vec2, float, uv, sin, cos, fract, length, attribute, smoothstep, luminance, normalView, positionLocal, mx_noise_float, viewportSharedTexture, screenUV,
  normalViewGeometry, faceDirection, positionView, cross, dot, abs, sign } from 'three/tsl';
import { makeEyes } from './eye.js';
import { makeBeats } from '../entities/beats.js';
import { makeSprings, followLeader } from '../entities/spring.js';
import { makeStrands } from '../entities/strands.js';
import { chosen } from '../entities/decisions.js';

const TWO_PI = Math.PI * 2;
const EXPAND = 2.0;                  // each whorl is this much bigger than the one inside it
const B_RATE = Math.log(EXPAND) / (Math.PI * 2);
const K_TUBE = 0.33;                 // tube radius as a share of the spiral radius
const WHORLS = 3.2;
const ROWS = 210, RADIAL = 24;
const RIBS_PER_WHORL = 14;
const RIB_WHORLS = 2.6;
const ARMS = 7, A_ROWS = 22;
const FLAT = 0.8;                    // the tube's cross-section is squashed side to side
// D81 (Robin, 2026-12-06, note 214832: "11 moves too fast. We need to slow down"): the script runs on a clock
// 1.35 times slower than the director's, so every beat keeps its place and takes 1.35 times as long.
const SLOW = chosen('D81') ? 1.35 : 1;
const PRESENT = 7.4 * SLOW;

export default {
  name: 'The shell',
  presentFor: PRESENT,
  replayFrom: 0.46 * SLOW,

  build(kit) {
    const { THREE, PALETTE, smooth, clamp01, lerp, cavity } = kit;
    const M = kit.motion;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const r = kit.rng(1111);
    const root = new THREE.Group();
    const floorY = -cavity.h / 2;

    const greyOf = (c) => { const l = luminance(c); return mix(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), kit.uniforms.grey); };
    const shellMat = kit.mat(kit.shade(PALETTE.bone, 0.3), { rough: 0.3, side: 'double' });
    {
      // A nacre shell (Robin, 2026-12-05: "more shell textured ... a proper shimmering translucent kind of
      // shell"). Growth lines across the tube, fine and in bands, with brown flame bands between them and
      // faint spiral cords round it; a mother-of-pearl film over that whose hue turns with the angle you
      // see it from and drifts slowly, brightest towards the rim; and the room behind seen through it,
      // bent a little (day 2's cheap way: the frame drawn so far, read off where the normal points).
      const v = uv().y, w = uv().x, P = positionLocal, tm = kit.uniforms.time;
      const fine = sin(v.mul(700)).mul(0.5).add(0.5).pow(8);
      const band = sin(v.mul(130)).mul(0.5).add(0.5).pow(12);
      // flame stripes across the whorl, wavering, fading out towards the aperture as a nautilus's do
      const zig = sin(v.mul(95).add(sin(w.mul(TWO_PI)).mul(1.1)).add(mx_noise_float(vec3(v.mul(20), w.mul(2), 3.1)).mul(1.4)));
      const flame = smoothstep(0.2, 0.55, zig).mul(smoothstep(1.16, 1.0, v));
      const cord = sin(w.mul(TWO_PI * 9)).mul(0.5).add(0.5).pow(4);
      let c = mix(color('#F1E9D8'), color('#9A6236'), flame.mul(0.8));
      c = mix(c, color('#6E4C30'), band.mul(0.45)).mul(fine.mul(-0.3).add(1)).mul(cord.mul(0.08).add(0.96));
      const facing = normalView.z.abs(), graze = facing.oneMinus();
      const ph = graze.mul(2.2).add(mx_noise_float(P.mul(5)).mul(0.8)).add(v.mul(4)).add(tm.mul(0.12));
      const irid = vec3(cos(ph.mul(TWO_PI)), cos(ph.add(0.33).mul(TWO_PI)), cos(ph.add(0.67).mul(TWO_PI))).mul(0.5).add(0.5);
      c = mix(c, irid.mul(0.55).add(0.5), graze.pow(1.5).mul(0.5).add(0.1).mul(flame.mul(-0.6).add(1)));
      shellMat.colorNode = greyOf(c);
      shellMat.roughnessNode = float(0.22).add(fine.mul(0.14)).add(band.mul(0.25)).add(flame.mul(0.1)).add(kit.uniforms.grey.mul(0.35));
      // the growth lines raised a little, so the light catches every one
      {
        const Ng = normalViewGeometry.mul(faceDirection).normalize();
        const dpx = positionView.dFdx(), dpy = positionView.dFdy();
        const h = fine.add(band.mul(2.5)).mul(0.004), hx = h.dFdx(), hy = h.dFdy();
        const r1 = cross(dpy, Ng), r2 = cross(Ng, dpx), det = dot(dpx, r1);
        shellMat.normalNode = abs(det).mul(Ng).sub(sign(det).mul(r1.mul(hx).add(r2.mul(hy)))).normalize();
      }
      shellMat.emissiveNode = irid.mul(graze.pow(3).mul(0.3)).mul(float(1).sub(kit.uniforms.grey));
      shellMat.backdropNode = viewportSharedTexture(screenUV.add(normalView.xy.mul(-0.035))).rgb.mul(vec3(1.0, 0.92, 0.82));
      shellMat.backdropAlphaNode = smoothstep(0.2, 0.9, facing).mul(0.34).mul(float(1).sub(band.mul(0.6)).sub(flame.mul(0.6)).max(0)).mul(float(1).sub(kit.uniforms.grey.mul(0.6)));
    }
    const ribMat = kit.mat(PALETTE.red, { rough: 0.6 });
    const spineMat = kit.mat(PALETTE.redDark, { rough: 0.6 });
    const glowMat = kit.mat(PALETTE.amber, { rough: 0.4, emissive: 0.9 });
    // D77 (the close-ups of 2026-12-06, after Robin's "focus entirely on getting the appearance of the entities
    // for 1-13 finalised"): the shell was finished and the animal in it was plain tan clay, the colour of the
    // wall behind it, with a flat brown disc for a lid. Now wet mollusc flesh, in the shell's own way of
    // building a surface (a colour node, greyed by the door): a rose skin that stands off the room, dark
    // freckles that swell and shrink slowly as a cuttlefish's do, a wet rim; on the arms a pale underside
    // with two rows of suckers and a darker tip. Nothing here moves a vertex.
    const FLESH = chosen('D77');
    const SKIN = FLESH ? '#A4544C' : kit.tint(PALETTE.amber, 0.22);
    const armMat = kit.mat(SKIN, { rough: FLESH ? 0.3 : 0.6 });
    const bodyMat = FLESH ? kit.mat(SKIN, { rough: 0.3 }) : kit.mat(SKIN, { rough: 0.6, print: 'dots', printScale: 10 });
    // the lid a whelk shuts its door with (the operculum): horny, brown, ringed
    const lidMat = kit.mat(kit.blend(PALETTE.redDark, '#6B4A2E', 0.6), { rough: FLESH ? 0.36 : 0.45, side: 'double' });
    if (FLESH) {
      const tm = kit.uniforms.time, grey = kit.uniforms.grey;
      const rimOf = (pw, k) => normalView.z.abs().oneMinus().pow(pw).mul(k).add(1);
      // the skin at a point q of some pattern space: freckles on a slow breath, fine pale flecks between them
      const skinAt = (q) => {
        const breath = sin(tm.mul(0.8).add(q.y.mul(1.7)).add(q.x)).mul(0.07);
        const spot = smoothstep(float(0.16).sub(breath), float(0.36).sub(breath), mx_noise_float(q.mul(6.5)));
        const fleck = smoothstep(0.42, 0.6, mx_noise_float(q.mul(23)));
        const c = mix(mix(color(SKIN), color('#C98670'), fleck.mul(0.5)), color('#5E2530'), spot.mul(0.7));
        return { c, spot };
      };
      {
        const { c, spot } = skinAt(positionLocal);
        // paler where it goes back into the shell (the sphere's -z is down the mouth), as a snail's mantle is
        const belly = smoothstep(0.35, -0.5, positionLocal.z);
        bodyMat.colorNode = greyOf(mix(c, color('#E2C2AC'), belly.mul(0.55)).mul(rimOf(3, 0.55)));
        bodyMat.roughnessNode = float(0.24).add(spot.mul(0.12)).add(grey.mul(0.4));
      }
      {
        // strands' uv: x round the arm, y root to tip. The pattern is laid in a space that closes round the arm.
        const a = uv().x.mul(TWO_PI), v = uv().y, arm = attribute('strand', 'vec3').x;
        const { c, spot } = skinAt(vec3(cos(a).mul(0.42), sin(a).mul(0.42), v.mul(2.6).add(arm.mul(3.7))));
        // the underside, a pale stripe a third of the way round from the side the viewer sees at the root
        const ax = fract(uv().x.add(0.32)).sub(0.5);
        const under = smoothstep(0.25, 0.15, ax.abs());
        const cell = vec2(ax.abs().sub(0.07).div(0.052), fract(v.mul(13)).sub(0.5).div(0.38));
        const d = length(cell), cup = smoothstep(1.0, 0.82, d), pit = smoothstep(0.55, 0.3, d);
        let col = mix(c, color('#E9CFB9'), under.mul(0.9));
        col = mix(col, color('#F4E4D2'), cup.mul(under).mul(0.8));
        col = mix(col, color('#8A3F3E'), pit.mul(under).mul(0.85));
        col = mix(col, color('#7C2E34'), smoothstep(0.6, 1.0, v).mul(0.4).mul(under.oneMinus()));
        armMat.colorNode = greyOf(col.mul(rimOf(3, 0.6)));
        armMat.roughnessNode = float(0.24).add(spot.mul(0.12)).add(cup.mul(under).mul(0.2)).add(grey.mul(0.4));
      }
      {
        // the lid: horn, in growth rings from its middle, streaked along the radius; uv.y runs middle to rim
        const v = uv().y, w = uv().x;
        const ring = sin(v.mul(v).mul(TWO_PI * 5).add(mx_noise_float(vec3(cos(w.mul(TWO_PI)).mul(1.6), sin(w.mul(TWO_PI)).mul(1.6), v.mul(3))).mul(2.4))).mul(0.5).add(0.5);
        const streak = mx_noise_float(vec3(cos(w.mul(TWO_PI)).mul(9), sin(w.mul(TWO_PI)).mul(9), v.mul(1.5))).mul(0.5).add(0.5);
        let c = mix(color('#4A2E1E'), color('#7E5230'), ring.mul(0.5).add(streak.mul(0.5)));
        c = mix(c, color('#B07E4C'), smoothstep(0.8, 1.0, ring).mul(streak).mul(0.4));
        c = mix(c, color('#2A1810'), smoothstep(0.86, 1.0, v).mul(0.6));
        lidMat.colorNode = greyOf(c.mul(rimOf(2.5, 0.5)));
        lidMat.roughnessNode = float(0.3).add(ring.mul(0.25)).add(grey.mul(0.35));
      }
    }

    // Shell space: the spiral lies in the xy plane, the aperture at theta 0 (radius 1, pointing +y).
    const spiral = (th, p) => { const e = Math.exp(B_RATE * th); return p.set(e * Math.cos(th), e * Math.sin(th), 0); };
    const frame = (th, T, N) => {
      const c = Math.cos(th), s = Math.sin(th);
      T.set(B_RATE * c - s, B_RATE * s + c, 0).normalize();
      N.set(T.y, -T.x, 0);
    };
    const shell = new THREE.Group();
    root.add(shell);

    // The tube, built once.
    let tubeMesh = null;
    {
      const cols = RADIAL + 1, rows = ROWS + 1;
      const pos = new Float32Array(rows * cols * 3), nor = new Float32Array(rows * cols * 3), uvs = new Float32Array(rows * cols * 2);
      const idx = [];
      const C = V(0, 0, 0), T = V(0, 0, 0), N = V(0, 0, 0), n = V(0, 0, 0);
      for (let i = 0; i < rows; i++) {
        const u = i / ROWS, th = -WHORLS * Math.PI * 2 * (1 - u);
        spiral(th, C); frame(th, T, N);
        const e = Math.exp(B_RATE * th);
        const rr = K_TUBE * e * (1 + 0.02 * Math.sin(th * 46));
        for (let j = 0; j < cols; j++) {
          const ph = (j / RADIAL) * Math.PI * 2, cp = Math.cos(ph), sp = Math.sin(ph);
          const k = (i * cols + j) * 3;
          pos[k] = C.x + N.x * rr * cp; pos[k + 1] = C.y + N.y * rr * cp; pos[k + 2] = rr * sp * FLAT;
          n.set(N.x * cp, N.y * cp, sp / FLAT).normalize();
          nor[k] = n.x; nor[k + 1] = n.y; nor[k + 2] = n.z;
          uvs[(i * cols + j) * 2] = j / RADIAL; uvs[(i * cols + j) * 2 + 1] = u * WHORLS * 0.35 + (1 - e) * 0.2;
          if (i < ROWS && j < RADIAL) { const a = i * cols + j, b = a + cols; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex(idx);
      tubeMesh = kit.mesh(g, shellMat); shell.add(tubeMesh);
    }

    // Ribs (red collars round the tube) and spines on the keel of every other rib.
    const NRIB = Math.floor(RIBS_PER_WHORL * RIB_WHORLS);
    const ribs = kit.instanced(new THREE.TorusGeometry(1, 0.17, 8, 30), ribMat, NRIB);
    const spineGeo = new THREE.ConeGeometry(0.22, 1, 10, 1);
    spineGeo.translate(0, 0.5, 0);
    const NSP = Math.ceil(NRIB / 2);
    const spines = kit.instanced(spineGeo, spineMat, NSP);
    shell.add(ribs, spines);
    const ribTh = [];
    for (let i = 0; i < NRIB; i++) ribTh.push(-((i + 0.6) / RIBS_PER_WHORL) * Math.PI * 2);   // i = 0 nearest the aperture

    // The aperture: a flared lip, an amber glow inside, the soft body, and the lid that shuts it.
    const C0 = spiral(0, V(0, 0, 0)), T0 = V(0, 0, 0), N0 = V(0, 0, 0), Z = V(0, 0, 1);
    frame(0, T0, N0);
    const mN0 = N0.clone().negate(), mouthBasis = new THREE.Matrix4().makeBasis(mN0, Z, T0), qMouth = new THREE.Quaternion().setFromRotationMatrix(mouthBasis);
    const lip = kit.mesh(new THREE.TorusGeometry(K_TUBE * 1.02, 0.03, 8, 36), ribMat);
    const glow = kit.mesh(new THREE.CircleGeometry(K_TUBE * 0.92, 32), glowMat);
    lip.quaternion.copy(qMouth); lip.position.copy(C0); lip.scale.set(1, FLAT, 1);
    glow.quaternion.copy(qMouth); glow.position.copy(C0).addScaledVector(T0, -0.05); glow.scale.set(1, FLAT, 1);
    const soft = kit.mesh(new THREE.SphereGeometry(1, 28, 18), bodyMat);
    // the lid hangs on a hinge along the back of the mouth (-z) and swings back, away from the viewer
    // D77: the lid is a shallow dome in ridged rings with a thick rim, bulging out of the mouth when shut
    // (the disc's +z); before, a flat disc.
    const lidGeo = () => {
      if (!FLESH) return new THREE.CircleGeometry(K_TUBE * 0.98, 32);
      const R = K_TUBE * 0.98, pts = [];
      for (let i = 0; i <= 28; i++) {
        const u = i / 28;
        pts.push(new THREE.Vector2(R * u, R * (0.17 * (1 - u * u) + 0.011 * u * Math.cos(u * u * Math.PI * 10))));
      }
      const g = new THREE.LatheGeometry(pts, 40);
      g.rotateX(Math.PI / 2);
      return g;
    };
    const hinge = new THREE.Group(), lidDisc = kit.mesh(lidGeo(), lidMat);
    lidDisc.position.set(0, K_TUBE * FLAT * 0.98, 0); lidDisc.scale.set(1, FLAT, 1);
    if (FLESH) lidDisc.add(kit.mesh(new THREE.TorusGeometry(K_TUBE * 0.98, 0.016, 8, 40), spineMat));
    hinge.add(lidDisc);
    const hingeBase = new THREE.Quaternion().copy(qMouth), qh = new THREE.Quaternion(), HINGE_AT = V(0, 0, 0).copy(C0).addScaledVector(T0, 0.01).add(V(0, 0, -K_TUBE * FLAT * 0.98));
    hinge.position.copy(HINGE_AT);
    shell.add(lip, glow, soft, hinge);
    const setLid = (open) => {
      // closed: the disc lies across the mouth; open: swung back about the mouth's N0 axis
      qh.setFromAxisAngle(V(1, 0, 0), 2.1 * open);
      hinge.quaternion.copy(hingeBase).multiply(qh);
      glow.visible = open > 0.02;
    };

    // The eye: the shared one, a goat's slit, on the near flank of the body just out of the mouth.
    const eyes = makeEyes(kit, 1, { pupil: 'slit', seed: 1111, palette: { skin: FLESH ? kit.blend(SKIN, '#55202B', 0.25) : kit.tint(PALETTE.amber, 0.22) } });
    eyes.group.traverse((o) => { o.frustumCulled = false; });
    shell.add(eyes.group);
    const eye = eyes.at(0);
    const EYE_AT = V(0, 0, 0).copy(C0).addScaledVector(T0, 0.1).addScaledVector(N0, -0.02);
    EYE_AT.z = K_TUBE * FLAT * 0.7;
    const EYE_HIDE = V(0, 0, 0).copy(C0).addScaledVector(T0, -0.12);
    const qEye = new THREE.Quaternion();

    // The arms: seven strands, posed in the horror's space (each row on its own spring).
    const arms = makeStrands(kit, armMat, { count: ARMS, rows: A_ROWS, radial: 8 });
    root.add(arms.mesh);
    // Round the rim of the mouth like the petals of a flower (the old file's layout, which kept them apart
    // on screen), each splayed out from its own place on the rim and curling outwards, away from the
    // others, so neighbours never cross. One job each, neighbours never the same (Robin's personality
    // beats). The front of the creature is the rim nearest the viewer (+z in the shell).
    const JOBS = ['coil', 'flap', 'reach', 'sweep', 'coil', 'flap', 'sweep'];
    const TAPPER = 2;
    // the order they unroll and are snatched in: the front first, never two neighbours one after the other
    const ORDER = [2, 0, 3, 5, 1, 6, 4];
    const armInfo = [];
    for (let a = 0; a < ARMS; a++) {
      const ang = (a / ARMS) * Math.PI * 2 + 0.2;
      armInfo.push({
        ang, job: JOBS[a], rank: ORDER.indexOf(a),
        front: 0.5 + 0.5 * Math.sin(ang),
        len: (a === TAPPER ? 0.9 : 0.78) * r.range(0.92, 1.06),
        ph: r.range(0, TWO_PI),
        per: [1.1, 1.37, 1.61, 0.83, 1.23, 0.97, 1.49][a],   // every arm on its own period
      });
    }
    const UNROLL0 = 1.4, UNROLL_GAP = 0.15, UNROLL_DUR = 0.34;
    const SNATCH = 6.0, SNATCH_GAP = 0.045;
    const shyAt = (A) => 3.2 + A.rank * 0.05;
    // how far arm A is out at t (0 in, 1 out), and how wound it is (0 open, 1 the tight coil it unrolls from)
    const outOf = (A, t) => {
      const u = M.ease.lunge((t - (UNROLL0 + A.rank * UNROLL_GAP)) / UNROLL_DUR);
      const back = M.ease.strike((t - (SNATCH + A.rank * SNATCH_GAP)) / 0.12);
      return u * (1 - back);
    };

    // Poses.
    const LIVE_POS = V(0.05, 0.12, 1.25), L_SCALE = 0.66;
    // Where it rests. The calendar stands turned from the viewer, so a thing this deep in the room is seen
    // about 0.2 to the right of where it sits: at x 0.06 it rested half way to the right edge of the
    // opening with its rim behind the frame (Robin, 2026-12-06: "it kind of ends up to the right"). D52
    // sets it left of the room's middle, which is the middle of the opening as seen.
    const S_POS = V(chosen('D52') ? -0.14 : 0.06, floorY + 0.302, -cavity.d * 0.55), S_SCALE = 0.25;
    const S_ROT = [0.08, 0.32, 0.55];
    const qS = new THREE.Quaternion().setFromEuler(new THREE.Euler(S_ROT[0], S_ROT[1], S_ROT[2]));
    const VIEW = V(0, 0.3, 8);
    const TAU = Math.PI * 2;
    const addV = (a, b) => a.map((v, i) => v + b[i]);
    const SP = [S_POS.x, S_POS.y, S_POS.z], LP = [LIVE_POS.x, LIVE_POS.y, LIVE_POS.z], MID = [0.06, 0.04, 0.85];
    // the knocks land where they always did (the boards, then the back wall), wherever it rests
    const KP = [0.06, S_POS.y, S_POS.z];
    // D53: no roll turns faster than the eye can follow at 30 frames a second. The ribs sit about 15 degrees
    // apart, and the knocks, the spin out and the full turn on the way home each stepped 17 to 51 degrees in
    // a frame, so the ribs strobed (Robin, 2026-12-06: "it's not moving very smoothly"). A lunge puts a third
    // of its move in its first frame and a strike two thirds in its last, which suits a place and not a turn:
    // the rolls ease in and out (RS), the knocks roll less than half as far, the spin out takes 0.44 s, the
    // duck 0.26, and it rolls home the short way, arriving a tenth to the right of where it rests and settling
    // across (straight to the rest it catches the folded boards and blips 8 px).
    const SOFT = chosen('D53');
    const KR = SOFT ? [0.45, 0.35, 0.75, 0.6] : [1.0, 0.8, 1.9, 1.6], TURN = SOFT ? 0 : TAU;
    const RS = (v) => (SOFT ? [v, 'smooth'] : v);
    const LURCH = 2.6, STOP = 2.74, HOLD = 0.3, YANK = 6.38, HOME = 6.98;
    const D122_11 = chosen('D122.11');
    // D55 (Robin, 2026-12-06, note 181946: "it's a bit jerky as it leaves the room ... It kind of shakes a little bit"):
    // it grew as it came, so for two frames in the opening it was too big for it, kit.keepOut shoved it 0.17 aside
    // off the boards and let go the frame after: 19 px back across the screen in a sixtieth. It comes through at
    // its resting size and grows once it is out. Once out, its roll went back 26 degrees in 0.12 s, forward 6 and back
    // 11: three changes of direction in 0.6 s, which is the shake. It rolls back once, over half a second
    const LATE = chosen('D55'), GROW0 = 0.52;

    // The script: Robin's beats, in the spec's order, and every cue on its beat.
    const script = makeBeats({
      init: { pos: SP, tilt: [S_ROT[0], S_ROT[1]], roll: S_ROT[2], scale: S_SCALE, hang: 0, body: 0, eye: 0, lid: 0, lurch: 0, shy: 0, tap: 0, jab: 0, preen: 0 },
      beats: [
        // knocks against the folded boards, then the back wall
        { at: 0, dur: 0.16, how: 'strike', set: { pos: addV(KP, [-0.1, 0.03, 0.42]), roll: RS(S_ROT[2] + KR[0]) } },
        { at: 0.13, cue: ['thud', { strength: 0.4, bulk: 0.25 }] },
        { at: 0.16, dur: 0.1, how: 'smooth', set: { pos: addV(KP, [-0.06, 0.02, 0.18]), roll: S_ROT[2] + KR[1] } },
        { at: 0.26, dur: 0.1, how: 'strike', set: { pos: addV(KP, [0.08, 0.02, -0.24]), roll: RS(S_ROT[2] + KR[2]) } },
        { at: 0.33, cue: ['thud', { strength: 0.5, bulk: 0.3, jars: true }] },
        { at: 0.36, dur: 0.1, how: 'smooth', set: { pos: addV(KP, [0.04, 0.02, -0.16]), roll: S_ROT[2] + KR[3] } },
        // spins out, growing as it comes; the ribs creak up from the centre out
        ...(LATE ? [{ at: 0.46, dur: 0.4, how: 'lunge', set: { pos: LP }, cue: ['scrape', { strength: 0.4, bulk: 0.4 }] }, { at: GROW0, dur: 0.9 - GROW0, how: 'smooth', set: { scale: L_SCALE } }]
          : [{ at: 0.46, dur: 0.4, how: 'lunge', set: { pos: LP, scale: L_SCALE }, cue: ['scrape', { strength: 0.4, bulk: 0.4 }] }]),
        { at: 0.47, cue: ['push', { strength: 0.45, bulk: 0.4 }] },
        ...(SOFT ? [{ at: 0.46, dur: 0.44, how: 'smooth', set: { roll: -0.85 } }] : [{ at: 0.46, dur: 0.26, how: 'lunge', set: { roll: -1.0 } }]),
        { at: 0.46, dur: 0.4, how: 'lunge', set: { tilt: [0.06, -0.38] } },
        ...(LATE ? [{ at: 0.9, dur: 0.56, how: 'smooth', set: { roll: -0.3 } }] : SOFT ? [{ at: 0.9, dur: 0.12, how: 'smooth', set: { roll: -0.4 } }]
          : [{ at: 0.72, dur: 0.05, how: 'snap', set: { roll: -0.55 } }, { at: 0.77, dur: 0.21, how: 'smooth', set: { roll: -0.3 } }]),
        { at: 0.7, cue: ['creak', { strength: 0.45, bulk: 0.35 }] },
        // the spin carries past and rolls back as the ribs flick up, and it drifts in at the viewer
        { at: 1.02, dur: 0.2, how: 'smooth', set: LATE ? { tilt: [0.12, -0.3] } : { tilt: [0.12, -0.3], roll: -0.5 } },
        { at: 1.22, dur: 0.3, how: 'smooth', set: LATE ? { tilt: [0.06, -0.38] } : { tilt: [0.06, -0.38], roll: -0.3 } },
        { at: 0.88, dur: 0.6, how: 'smooth', set: { pos: addV(LP, [0, 0.04, 0.08]) } },
        { at: 0.86, dur: 0.3, how: 'smooth', set: { hang: 1 } },
        // the lid flips open, the body swells into the mouth; the arms unroll (wet), the eye peeks and opens
        { at: 1.12, dur: 0.16, how: 'lunge', set: { lid: 1 }, cue: ['tick', { strength: 0.35, bulk: 0.2 }] },
        { at: 1.2, dur: 0.3, how: 'smooth', set: { body: 1 } },
        { at: UNROLL0, cue: ['wet', { strength: 0.55, bulk: 0.4 }] },
        { at: 1.55, dur: 0.08, how: 'lunge', set: { eye: 0.4 } },
        { at: 1.72, dur: 0.12, how: 'lunge', set: { eye: 1 }, cue: ['wet', { strength: 0.35, bulk: 0.25 }] },
        // lurches at the viewer, and holds there while its sway and arms run on (D122.11; alt: stops dead)
        { at: LURCH, dur: STOP - LURCH, how: 'lunge', set: { lurch: 1 }, cue: ['lurch', { strength: 0.75, bulk: 0.7 }] },
        { at: STOP, hold: HOLD },
        { at: STOP + HOLD, dur: 0.3, how: 'smooth', set: { lurch: 0 } },
        // ducks shyly half in, then peeks back out
        { at: 3.2, dur: SOFT ? 0.26 : 0.2, how: SOFT ? 'smooth' : 'lunge', set: { shy: 1 }, cue: ['wet', { strength: 0.5, bulk: 0.35 }] },
        { at: 3.52, cue: ['wet', { strength: 0.3, bulk: 0.2 }] },
        { at: 3.72, dur: 0.45, how: 'smooth', set: { shy: 0 } },
        // taps the air at the viewer twice with its reaching arm
        { at: 4.25, dur: 0.3, how: 'smooth', set: { tap: 1 } },
        { at: 4.62, dur: 0.08, how: 'strike', set: { jab: 1 }, cue: ['tick', { strength: 0.55, bulk: 0.15 }] },
        { at: 4.7, dur: 0.1, how: 'smooth', set: { jab: 0 } },
        { at: 4.86, dur: 0.08, how: 'strike', set: { jab: 1 }, cue: ['tick', { strength: 0.6, bulk: 0.15 }] },
        { at: 4.94, dur: 0.14, how: 'smooth', set: { jab: 0 } },
        { at: 4.95, dur: 0.3, how: 'smooth', set: { tap: 0 } },
        // preens a wave up its ribs
        { at: 5.25, dur: 0.37, how: 'smooth', set: { preen: 1 }, cue: ['creak', { strength: 0.3, bulk: 0.2 }] },
        { at: 5.62, dur: 0.33, how: 'smooth', set: { preen: 0.3 } },
        { at: 5.95, dur: 0.3, how: 'smooth', set: { preen: 0 } },
        // snatches its arms in, the eye shut, the body gone, the lid slammed; yanked home, rocking to rest
        { at: 5.96, dur: 0.08, how: 'strike', set: { eye: 0 } },
        { at: SNATCH + 0.1, cue: ['snap', { strength: 0.7, bulk: 0.5 }] },
        // D122.11: the second arm in and the last were the two snaps with no sound of their own (motion lab, 7 Dec:
        // 8.317 and 8.6 s at D81's pace); each has a smaller snap on its frame, as the first arm has
        ...(D122_11 ? [{ at: SNATCH + 0.1 + SNATCH_GAP, cue: ['snap', { strength: 0.4, bulk: 0.25 }] },
          { at: SNATCH + 0.1 + 6 * SNATCH_GAP, cue: ['snap', { strength: 0.35, bulk: 0.2 }] }] : []),
        { at: 6.04, dur: 0.16, how: 'strike', set: { body: 0 }, cue: ['suck', { strength: 0.5, bulk: 0.35 }] },
        { at: 6.2, dur: 0.18, how: 'smooth', set: { hang: 0 } },
        { at: 6.22, dur: 0.1, how: 'strike', set: { lid: 0 }, cue: ['tick', { strength: 0.4, bulk: 0.2 }] },
        { at: YANK, dur: 0.14, how: 'lunge', set: { pos: MID, scale: 0.56, roll: RS(0.4) } },
        { at: YANK - 0.05, cue: ['jerk', { strength: 0.75, bulk: 0.6 }] },
        { at: 6.6, cue: ['knock', { strength: 0.3, bulk: 0.25 }] },
        { at: YANK + 0.14, dur: HOME - YANK - 0.14, how: 'smooth', set: { pos: addV(SP, [SOFT ? 0.1 : 0, 0.03, 0.12]), tilt: [S_ROT[0], S_ROT[1]], roll: S_ROT[2] + TURN + 0.25 } },
        // it shrinks first, so it is small before it passes the lip and the folded boards
        // D81: at the slower pace one more frame falls where a rib's tip catches the lip on the way in, and the
        // shove (0.025 across, a frame, 4 px) reads as a blip. It is a tenth smaller through the opening
        { at: YANK + 0.14, dur: 6.72 - YANK - 0.14, how: 'smooth', set: { scale: SLOW > 1 ? 0.275 : 0.31 } },
        { at: 6.72, dur: HOME - 6.72, how: 'smooth', set: { scale: 0.3 } },
        { at: HOME - 0.02, cue: ['thud', { strength: 0.55, bulk: 0.4 }] },
        { at: HOME, dur: SOFT ? 0.26 : 0.18, how: 'smooth', set: { pos: SP, scale: S_SCALE } },
        { at: HOME, dur: 0.13, how: 'smooth', set: { roll: S_ROT[2] + TURN - 0.3 } },
        { at: 7.11, dur: 0.12, how: 'smooth', set: { roll: S_ROT[2] + TURN + 0.18 }, cue: ['tick', { strength: 0.25, bulk: 0.15 }] },
        { at: 7.23, dur: 0.09, how: 'smooth', set: { roll: S_ROT[2] + TURN - 0.07 } },
        { at: 7.32, dur: 0.08, how: 'smooth', set: { roll: S_ROT[2] + TURN } },
      ],
    });
    // D122.11 (Robin, 6 Dec, note 224128: "take away any of the freezes"): at the end of the lurch it holds
    // where it is for the same 0.3 s, but what moves on its own (the sway, the arms' jobs, the springs) runs on
    // through it, so it looks at the viewer rather than standing dead. ?decide=D122.11:alt: the dead stop holds
    // all of it.
    const still = D122_11 ? (t) => t : M.freeze(script.holds.map(([at, dur]) => [at, dur, 0]));
    const unstill = D122_11 ? (tc) => tc : (tc) => { let x = tc; for (const [at, dur] of script.holds) if (x > at) x += dur; return x; };

    // ribs flick up from the centre outwards, overshoot a little and settle; spines pop after them
    const RIB = [], SPN = [];
    for (let i = 0; i < NRIB; i++) {
      const o = (NRIB - 1 - i) / NRIB, at = 0.62 + o * 0.7;
      RIB.push(M.track([[0, 1], [0.12 + o * 0.12, 0.62, 'smooth'], [at, 0.62], [at + 0.08, 1.18, 'lunge'], [at + 0.2, 1.08, 'smooth'],
        [6.36 + o * 0.25, 1.08], [6.56 + o * 0.25, 1, 'smooth']]));
      const sa = 1.0 + o * 0.6;
      SPN.push(M.track([[0, 0.45], [sa, 0.45], [sa + 0.07, 1.08, 'lunge'], [sa + 0.18, 1, 'smooth'], [6.4, 1], [6.75, 0.45, 'smooth']]));
    }
    const WAVE0 = 5.3, WAVE_SPAN = 0.45;

    /* ---- The shell at a moment: the script's pose plus its own heave, sway and roll while it hangs ---- */
    const pv = [0, 0, 0], rv = [0, 0, 0], eu = new THREE.Euler();
    function perform(t, pos, quat) {
      const tc = still(t);
      script.get('pos', t, pv); script.get('tilt', t, rv); rv[2] = script.get('roll', t);
      const hang = script.get('hang', t), lz = script.get('lurch', t), shy = script.get('shy', t), tap = script.get('tap', t), preen = script.get('preen', t);
      pos.set(pv[0] + 0.03 * Math.sin(TAU * tc / 1.7) * hang + 0.05 * shy,
        pv[1] + 0.035 * Math.sin(TAU * tc / 1.15 + 1) * hang + 0.06 * lz - 0.04 * shy + 0.03 * preen,
        pv[2] + 0.26 * lz - 0.14 * shy + 0.06 * tap);
      eu.set(rv[0] + 0.06 * Math.sin(TAU * tc / 1.3) * hang - 0.18 * lz + 0.12 * shy,
        rv[1] + 0.12 * Math.sin(TAU * tc / 2.1 + 0.5) * hang + 0.5 * shy,
        rv[2] + 0.08 * Math.sin(TAU * tc / 0.95 + 2) * hang - 0.2 * shy + 0.35 * preen * Math.sin(TAU * (t - 5.25) / 0.8));
      quat.setFromEuler(eu);
      return script.get('scale', t) * (1 + 0.1 * lz);
    }

    // The shell's outline in shell space, sampled on the rim of the tube and the spine tips, so the whole
    // shell (not just its centre) is kept off the boards, the lip and the walls.
    // Each ring of it carries its own centre and reach, so a ring well clear of the calendar is skipped whole.
    const OUTLINE = [], RINGS = [];
    for (let th = -WHORLS * Math.PI * 2 + 2.5; th <= 0.001; th += 0.2) {
      const c = spiral(th, V(0, 0, 0)), t1 = V(0, 0, 0), n1 = V(0, 0, 0);
      frame(th, t1, n1);
      const rr = K_TUBE * Math.exp(B_RATE * th);
      RINGS.push({ c, r: rr * 2.12, from: OUTLINE.length, to: OUTLINE.length + 9 });
      for (let a = 0; a < 8; a++) {
        const ca = Math.cos(a * Math.PI / 4), sa = Math.sin(a * Math.PI / 4);
        OUTLINE.push(c.clone().addScaledVector(n1, rr * 1.2 * ca).add(V(0, 0, rr * 1.2 * FLAT * sa)));
      }
      OUTLINE.push(c.clone().addScaledVector(n1, rr * 2.12));
    }
    const ow = V(0, 0, 0), op = V(0, 0, 0), mS = new THREE.Matrix4();
    // the outline's reach from the shell's origin, for kit.clear
    const OUT_R = OUTLINE.reduce((m, o) => Math.max(m, o.length()), 0);
    const keepShell = (press) => {
      for (let pass = 0; pass < 5; pass++) {
        mS.compose(shell.position, shell.quaternion, shell.scale);
        if (kit.clear(shell.position, OUT_R * shell.scale.x + 0.016)) break;
        let best = 0; op.set(0, 0, 0);
        for (const R of RINGS) {
          if (kit.clear(ow.copy(R.c).applyMatrix4(mS), R.r * shell.scale.x + 0.016)) continue;
          for (let k = R.from; k < R.to; k++) {
            ow.copy(OUTLINE[k]).applyMatrix4(mS); const x = ow.x, y = ow.y, z = ow.z;
            kit.keepOut(ow, 0.016, pass === 0 ? press : 0);
            const d2 = (ow.x - x) ** 2 + (ow.y - y) ** 2 + (ow.z - z) ** 2;
            if (d2 > best) { best = d2; op.set(ow.x - x, ow.y - y, ow.z - z); }
          }
        }
        if (best < 1e-10) break;
        shell.position.add(op);
      }
      mS.compose(shell.position, shell.quaternion, shell.scale);
    };

    /* ---- An arm at a moment, in shell space ---- */
    const bmin = V(0, 0, 0), bmax = V(0, 0, 0), bc = V(0, 0, 0);
    const dir = V(0, 0, 0), toV = V(0, 0, 1), side = V(0, 0, 0), rad = V(0, 0, 0), tmp = V(0, 0, 0), tmp2 = V(0, 0, 0);
    /** Arm A's points at t (shell space) into out[]; returns how far it is out. tc: the stopped clock.
     *  toward: the viewer, in shell space (for the taps). woke: the pose at rest, this far out. */
    // how far a job's wave has travelled from root to tip (radians over the arm)
    const WK = 0.5;
    function armAt(A, a, t, tc, out, toward, woke) {
      const o = woke ? woke : outOf(A, t);
      const shy = woke ? 0 : script.get('shy', t - A.rank * 0.05);
      const tap = woke || a !== TAPPER ? 0 : script.get('tap', t), jab = woke || a !== TAPPER ? 0 : script.get('jab', t);
      const coy = a % 2;
      // shy: the even arms drawn half in, the odd ones left out but wound into coils
      const body = o * (1 - (coy ? 0.15 : 0.6) * shy);
      // snatched: every other arm whips into a coil as it goes
      const whip = !woke && t > SNATCH && coy ? 1 + 1.8 * (1 - o) : 1;
      const unwound = woke ? 0.15 : M.ease.smooth(Math.min(1, o));
      const job = A.job, w = A.per, ph = A.ph;
      let ang = A.ang;
      if (job === 'sweep') ang += 0.2 * Math.sin(TAU * tc / w + ph) * body;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      // out from the axis of the mouth (rad), and round the rim (side)
      rad.copy(N0).multiplyScalar(ca).add(tmp2.set(0, 0, sa));
      side.copy(N0).multiplyScalar(-sa).add(tmp2.set(0, 0, ca));
      const curl = lerp(3.6, 0.9, unwound) * whip * (1 + (coy ? 0.9 : 0.15) * shy) * (1 - 0.75 * tap);
      const len = A.len * Math.max(0.02, body) * (1 + 0.45 * tap + 0.25 * jab * tap);
      const seg = len / (A_ROWS - 1);
      out[0].copy(C0).addScaledVector(N0, ca * K_TUBE * 0.45).add(tmp2.set(0, 0, sa * K_TUBE * 0.45 * FLAT)).addScaledVector(T0, -0.04);
      for (let i = 1; i < A_ROWS; i++) {
        const f = i / (A_ROWS - 1);
        // a slow wave travelling down every arm, the tip behind the root, and the arm's job on top
        const ta = TAU * tc / (w * 1.6) + ph - f * 1.5;
        let c = curl * f * f * (0.78 + 0.22 * Math.sin(ta)), flap = 0.12 * f * Math.sin(ta);
        if (job === 'coil') c *= 1 + 0.5 * Math.sin(TAU * tc / w + ph - f * 1.4 * WK);
        else if (job === 'flap') flap = 0.75 * f * f * Math.sin(TAU * tc / (w * 0.6) + ph - f * 1.3 * WK) * body;
        else if (job === 'sweep') flap = -0.25 * f * f * Math.sin(TAU * tc / w + ph - f * 0.9 * WK) * body;
        const sg = job === 'reach' ? seg * (1 + 0.3 * Math.sin(TAU * tc / (w * 0.6) + ph - f * 1.0 * WK) * body) : seg;
        const cc = c * Math.min(1, body + 0.3);
        dir.copy(T0).multiplyScalar(Math.cos(cc)).addScaledVector(rad, Math.sin(cc) + 0.7).addScaledVector(side, flap);
        if (tap > 0) dir.normalize().lerp(toward, tap * Math.min(1, f * 1.6) * 0.85);
        out[i].copy(out[i - 1]).addScaledVector(dir.normalize(), sg);
      }
      return body;
    }
    // D77: the same thickness at the root, drawn out to a fine tip (before, a straight cone); never thicker than it was
    const armRad = (f, body) => (0.085 * (1 - 0.8 * f) + 0.008) * (FLESH ? 1 - 0.5 * Math.min(1, Math.max(0, (f - 0.66) / 0.34)) ** 2 : 1) * (0.4 + 0.6 * Math.min(1, body));

    /* ---- The springs: every arm row, in shell space, behind its kinematic place ----
     * The shell carries its arms; down each arm the rows answer the arm's own motion later and later, the
     * front arms a little sooner (one spring per arm, its mass graded root to tip). */
    const DIMS = ARMS * A_ROWS * 3;
    const omega = new Array(DIMS);
    for (let a = 0; a < ARMS; a++) for (let i = 0; i < A_ROWS; i++) {
      const f = i / (A_ROWS - 1);
      const w = i === 0 ? 400 : lerp(26, 6.5, Math.sqrt(f)) * lerp(0.85, 1.2, armInfo[a].front);
      for (let d = 0; d < 3; d++) omega[(a * A_ROWS + i) * 3 + d] = w;
    }
    // (D81) the springs step on the script's clock: their step shrinks with it, so a frame at 60 a second is still one
    // whole step (at 1/60 on the slowed clock one frame in four had none, and the arms stood still for it)
    const springs = makeSprings(DIMS, { omega, step: 1 / 60 / SLOW, warm: 0.8 });
    // and the arms' mass against the shell's own moves: the same arms on springs in the horror's space, whose
    // lag behind their place (not the place itself) is added, part strength, to the arms above
    const carried = makeSprings(DIMS, { omega, step: 1 / 60 / SLOW, warm: 0.8 });
    const CARRY = chosen('D18') ? 0.5 : 0.75;
    const gp = V(0, 0, 0), gq = new THREE.Quaternion(), gqi = new THREE.Quaternion(), gs = V(1, 1, 1), gm = new THREE.Matrix4();
    const AP = Array.from({ length: A_ROWS }, () => V(0, 0, 0));
    const goalLen = new Float64Array(ARMS * A_ROWS);
    // both goals are the same arms at the same moment (the springs step together), so the arms are posed once
    // a step, in shell space, and the carried goal moves that pose out with the shell
    const goalCache = new Float64Array(DIMS);
    let cacheT = NaN;
    const goalAt = (tc) => {
      if (tc === cacheT) return;
      cacheT = tc;
      const t = unstill(tc);
      gs.setScalar(perform(t, gp, gq)); gm.compose(gp, gq, gs);
      toV.copy(VIEW).sub(gp).applyQuaternion(gqi.copy(gq).invert()).normalize();
      for (let a = 0; a < ARMS; a++) {
        armAt(armInfo[a], a, t, tc, AP, toV, 0);
        for (let i = 0; i < A_ROWS; i++) {
          const o = (a * A_ROWS + i) * 3;
          goalCache[o] = AP[i].x; goalCache[o + 1] = AP[i].y; goalCache[o + 2] = AP[i].z;
          if (i) goalLen[a * A_ROWS + i] = Math.hypot(goalCache[o] - goalCache[o - 3], goalCache[o + 1] - goalCache[o - 2], goalCache[o + 2] - goalCache[o - 1]);
        }
      }
    };
    const springGoal = (tc, g) => { goalAt(tc); g.set(goalCache); };
    // the carried goal: the arms as the shell holds them, out in the horror's space
    const cv = V(0, 0, 0);
    const carriedGoal = (tc, g) => {
      goalAt(tc);
      for (let o = 0; o < DIMS; o += 3) { cv.set(goalCache[o], goalCache[o + 1], goalCache[o + 2]).applyMatrix4(gm); g[o] = cv.x; g[o + 1] = cv.y; g[o + 2] = cv.z; }
    };

    /* ---- The eye's aim, and the held form a replay starts from ---- */
    const want = V(0, 0, 0), aimW = V(0, 0, 0);
    const held = { pos: S_POS.clone(), quat: qS.clone(), scale: S_SCALE, eo: 0, lid: 0 };
    const woke = { on: false, wake: 0, at: V(0, 0, 0) };
    const eyeAim = kit.follow({ hold: 0.3, cut: 0.8, rate: 1.4 });

    // Parts for the motion lab and the clip check, in root space: the shell, each arm, the eye.
    const SHELL_PTS = [C0.clone(), V(0, 0, 0), spiral(-Math.PI, V(0, 0, 0))];
    const PICK = [0, 4, 8, 12, 16, A_ROWS - 1];
    const armProbe = Array.from({ length: ARMS }, () => PICK.map(() => [0, 0, 0, 0]));
    const probeOf = (p, rr) => { tmp.copy(p).applyMatrix4(mS); return [tmp.x, tmp.y, tmp.z, rr]; };
    root.userData.parts = [
      { name: 'shell', objects: [tubeMesh, ribs, spines, lip, glow, soft, lidDisc], probe: () => SHELL_PTS.map((p, k) => probeOf(p, (k === 1 ? 0.25 : 0.35) * shell.scale.x)) },
      // D17: each arm in the shell's frame (part.frame), as day 7's fingers are in the palm's
      ...armInfo.map((A, a) => ({ name: `arm ${a + 1}`, objects: a === 0 ? [arms.mesh] : [],
        ...(chosen('D17') ? { frame: () => [shell.quaternion.x, shell.quaternion.y, shell.quaternion.z, shell.quaternion.w] } : {}), probe: () => armProbe[a] })),
      ...eye.parts(root, 'eye'),
    ];

    const P = Array.from({ length: A_ROWS }, () => V(0, 0, 0)), Q = Array.from({ length: A_ROWS }, () => V(0, 0, 0));
    const RB = new Float32Array(A_ROWS), RK = new Float32Array(A_ROWS);
    const mSi = new THREE.Matrix4(), m4 = new THREE.Matrix4(), sc = V(1, 1, 1), C = V(0, 0, 0), T = V(0, 0, 0), N = V(0, 0, 0), qa = new THREE.Quaternion();
    let prevT = -1, lastFrame = -1, linkOff = 0;
    const linkMax = (i) => goalLen[linkOff + i] * 1.08 + 1e-4;

    const self = {
      root,
      update(s) {
        const isStatic = s.phase === 'static' || s.settle >= 1;
        const t = isStatic ? 0 : s.t / SLOW;
        const live = isStatic ? 0 : 1 - M.ease.smooth(s.settle || 0), k = 1 - live;
        const fs = isStatic ? 0 : (s.fromStatic || 0);
        const tc = isStatic ? 0 : still(t);
        const newFrame = s.t !== lastFrame; lastFrame = s.t;

        // the shell: the script's pose, blended to the static form as it settles and from the held one on a replay
        const scl = perform(t, gp, gq);
        shell.position.copy(gp).lerp(S_POS, k).lerp(held.pos, fs);
        shell.quaternion.copy(gq).slerp(qS, k).slerp(held.quat, fs);
        shell.scale.setScalar(lerp(lerp(scl, S_SCALE, k), held.scale, fs));
        // it shoves the folded boards on its way about, inside and on the way out
        keepShell(!isStatic && t < 1.0 ? 0.8 : 0);

        // ribs and spines
        for (let i = 0; i < NRIB; i++) {
          const th = ribTh[i];
          spiral(th, C); frame(th, T, N);
          const e = Math.exp(B_RATE * th), rr = K_TUBE * e;
          const wv = clamp01(1 - Math.abs((t - WAVE0 - ((NRIB - 1 - i) / NRIB) * WAVE_SPAN) / 0.1));
          const g = lerp(lerp(RIB[i](t) + 0.24 * wv * wv * (3 - 2 * wv), 1, k), 1, fs);
          m4.makeBasis(N, Z, T);
          m4.scale(sc.set(rr * g, rr * FLAT * g, rr));
          m4.setPosition(C);
          ribs.setMatrixAt(i, m4);
          if (i % 2 === 0) {
            const sg = lerp(lerp(SPN[i](t), 0.45, k), 0.45, fs);
            tmp.copy(C).addScaledVector(N, rr * 0.92);
            m4.makeBasis(T, N, Z);
            m4.scale(sc.set(rr * 0.9, rr * 1.1 * sg, rr * 0.9));
            m4.setPosition(tmp);
            spines.setMatrixAt(i / 2, m4);
          }
        }
        ribs.instanceMatrix.needsUpdate = true; spines.instanceMatrix.needsUpdate = true;

        // the lid and the body in the mouth
        const lidOpen = woke.on ? 0.22 * woke.wake : lerp(script.get('lid', t) * live, held.lid, fs);
        setLid(lidOpen);
        const shyNow = isStatic ? 0 : script.get('shy', t);
        const bodyAll = isStatic ? 0.25 * (woke.on ? woke.wake : 0) : live * (1 - fs) * script.get('body', t) * (1 - 0.55 * shyNow);
        if (bodyAll > 0.001) {
          m4.makeBasis(mN0, Z, T0); m4.scale(sc.set(K_TUBE * 0.85, K_TUBE * FLAT * 0.85, K_TUBE * (0.4 + 0.5 * bodyAll)));
          m4.setPosition(tmp.copy(C0).addScaledVector(T0, -0.06 + 0.05 * bodyAll));
          m4.decompose(soft.position, soft.quaternion, soft.scale);
        } else { soft.position.copy(C0).addScaledVector(T0, -0.15); soft.scale.setScalar(1e-4); }

        // the arms: on their springs while it plays, posed outright at rest; one tip shows when woken.
        // The springs live in shell space; the walls in the horror's, so each arm goes out to be kept off
        // the calendar and what the walls moved comes back to its springs.
        if (newFrame) arms.begin();
        let x = null;
        let y = null;
        if (!isStatic && live > 0.001) { x = springs.advance(tc, springGoal); if (CARRY > 0) y = carried.advance(tc, carriedGoal); }
        toV.copy(VIEW).sub(shell.position).applyQuaternion(qa.copy(shell.quaternion).invert()).normalize();
        mSi.copy(mS).invert();
        for (let a = 0; a < ARMS; a++) {
          const A = armInfo[a];
          const wk = isStatic && woke.on && a === TAPPER ? 0.16 * woke.wake : 0;
          const body = isStatic ? wk : armAt(A, a, t, tc, AP, toV, 0) * live * (1 - fs);
          if (isStatic) armAt(A, a, 0, 0, AP, toV, Math.max(1e-3, wk));
          for (let i = 0; i < A_ROWS; i++) {
            const o = (a * A_ROWS + i) * 3;
            P[i].copy(AP[i]);
            // the springs only while it plays fully; blended to the kinematic pose as it settles or replays
            if (x && i > 0) P[i].lerp(tmp.set(x[o], x[o + 1], x[o + 2]), live * (1 - fs));
          }
          if (y) {
            // the carried lag, turned into shell space, on top
            const kk = CARRY * live * (1 - fs) / shell.scale.x;
            for (let i = 1, o = a * A_ROWS * 3 + 3; i < A_ROWS; i++, o += 3) {
              tmp.set(y[o] - carried.g[o], y[o + 1] - carried.g[o + 1], y[o + 2] - carried.g[o + 2]).applyQuaternion(qa.copy(shell.quaternion).invert());
              P[i].addScaledVector(tmp, kk);
            }
          }
          if (x) { linkOff = a * A_ROWS; followLeader(P, linkMax, A_ROWS); }
          for (let i = 0; i < A_ROWS; i++) {
            const f = i / (A_ROWS - 1);
            RB[i] = body > 0.002 ? armRad(f, body) * shell.scale.x : 1e-4;
            RK[i] = RB[i] + 0.006;
            P[i].applyMatrix4(mS); Q[i].copy(P[i]);
          }
          if (body > 0.002) {
            // the arm's box, as a ball for kit.clear: most frames it is nowhere near the calendar
            bmin.copy(P[0]); bmax.copy(P[0]); let rk = 0;
            for (let i = 0; i < A_ROWS; i++) { bmin.min(P[i]); bmax.max(P[i]); rk = Math.max(rk, RK[i]); }
            bc.addVectors(bmin, bmax).multiplyScalar(0.5);
            if (!kit.clear(bc, bmin.distanceTo(bmax) / 2 + rk)) kit.keepOutChain(P, RK, A_ROWS);
          }
          if (x) for (let i = 1, o = a * A_ROWS * 3 + 3; i < A_ROWS; i++, o += 3) {
            if (P[i].equals(Q[i])) continue;
            tmp.copy(P[i]).applyMatrix4(mSi);
            springs.x[o] = tmp.x; springs.x[o + 1] = tmp.y; springs.x[o + 2] = tmp.z;
            springs.v[o] = springs.v[o + 1] = springs.v[o + 2] = 0;
          }
          arms.set(a, P, RB);
          const pr = armProbe[a];
          for (let j = 0; j < PICK.length; j++) { const p = P[PICK[j]]; pr[j][0] = p.x; pr[j][1] = p.y; pr[j][2] = p.z; pr[j][3] = RB[PICK[j]]; }
        }
        arms.done();

        // the eye: peeks once the arms are coming, watches the viewer, and the pointer when there is one
        let eo = woke.on ? 0.6 * woke.wake : live * script.get('eye', t) * (1 - 0.5 * shyNow);
        eo = lerp(eo, held.eo, fs);
        if (eo < 0.01) eye.hide();
        else {
          tmp.copy(EYE_HIDE).lerp(EYE_AT, M.ease.smooth(eo / 0.15));
          eye.place(tmp, qEye, 0.1 * lerp(0.3, 1.5, eo));
          if (woke.on) want.copy(woke.at);
          else if (s.pointerNow) want.subVectors(s.pointerNow, VIEW).multiplyScalar(4 / Math.max(0.5, VIEW.z - s.pointerNow.z)).add(VIEW);
          else want.copy(VIEW);
          root.updateMatrixWorld();
          root.localToWorld(aimW.copy(want));
          const g = eye.aim(aimW, isStatic ? 0 : tc, { micro: isStatic ? 0 : 1 });
          eye.setGaze(g.yaw, g.pitch);
          // blinks at written moments, and narrowed while it ducks
          let blink = 0;
          if (!isStatic) for (const b of [2.05, 3.5, 4.3, 5.85]) blink = Math.max(blink, Math.sin(Math.PI * clamp01((t - b) / 0.16)));
          eye.setLids(Math.min(1, eo) * (1 - blink) * (1 - 0.45 * shyNow));
          eye.setPupil(0.3);
        }

        if (isStatic) {
          held.pos.copy(shell.position); held.quat.copy(shell.quaternion); held.scale = shell.scale.x;
          held.eo = eo; held.lid = lidOpen;
          prevT = -1;
          return;
        }

        // sound: the script's cues; the second knock rattles the jars
        if (fs < 0.9 && prevT >= 0) script.cues(prevT, s.t / SLOW, (name, o) => {
          const p = shell.position;
          kit.cue(name, { p, strength: o.strength, bulk: o.bulk });
          if (o.jars && kit.interior) { const j = kit.interior.prop?.('jars'); kit.interior.touch(j ? j.p : p, 0.9, 0.1); }
        });
        prevT = s.t / SLOW;
      },

      // Woken: the lid opens a crack, the eye looks out at the pointer, one arm tip shows.
      look(s) {
        const g = eyeAim.update(Math.max(-0.8, Math.min(0.8, s.pointer.x * 0.8)), Math.max(-0.6, Math.min(0.6, s.pointer.y * 0.8)), s);
        woke.on = true; woke.wake = s.wake;
        woke.at.set(S_POS.x + Math.sin(g.yaw) * 4, S_POS.y + Math.sin(g.pitch) * 4 + 0.3, S_POS.z + Math.cos(g.yaw) * 4);
        try { self.update({ phase: 'static', settle: 1, t: 0 }); } finally { woke.on = false; }
      },
    };
    return self;
  },
};
