/* Day 4: the present. A proper little Christmas present, red paper printed with dots and a gold ribbon
 * tied in a bow, hovers in the room on a fleshy cord that runs back into a cracked hole low in the wall,
 * turning slowly. When the door opens the plaster gives and it noses out of the hole on its cord; then it
 * flies out of the door (Robin, 5 Dec: "the present has to fly out of the door"), growing to three times
 * its size as it clears the opening ("pops out and grows three times in size"), and stops dead in front of
 * the calendar. The bow's loops pull through in two cuts, the knot slips and the ribbon slides off and
 * hangs round the cord. Then it opens, jerkily and several times ("opens up very kind of jerkily",
 * "unfolds several times"): the lid flips, the walls drop, and each wall's fold chain keeps opening, panel
 * after panel, into a crown of hard planes at wrong angles, full of eyes ("inside should be just eyes.
 * loads of eyes"). The eyes open in a cascade, glance about and all turn on the viewer at once. Feelers
 * slap out in three volleys and grapple the calendar like hooks ("shoot out and attach to surfaces ...
 * grappling hooks"): its own door's frame, the neighbouring doors (into their rooms where they stand
 * open), the folded boards, the floor of its room. Then, for two and a half seconds more than it used to,
 * the outer ones spread over the boards like growths (Robin, 6 Dec: "tentacles need to last 2-3 seconds
 * longer and explore more and look like horrible growths spreading out"): each tip creeps on along the
 * board's surface in legs, reach then pause then feel sideways along an edge then a new direction, the
 * flesh swelling just behind the tip as it goes and leaving a knot with a side bud at every stop and
 * smaller buds along the trail; neighbours take turns, so one creeps while the next is still. The ones
 * in the room and the neighbours feel about a little where they hold. It hangs there breathing; one
 * taps. It holds dead still, then lets go: the feelers whip back in steps, the crown folds up, the ribbon ties itself
 * round again and it flies home through the door, small again, into present form ("when it folds back up,
 * it just goes into present form"). Motion: docs/MOTION.md. Spec: docs/entities/day04.md.
 * Static form: the closed present at its gift size, bow tied, hovering just off the floor of the room on
 * its cord, turning slowly; the hole open and its plaster on the floor.
 * Woken by the pointer: it turns a little faster ("rotating soft, slowly when you move the mouse over
 * it"), leans towards the pointer and the bow's loops lift.
 * Replay (HORROR-CONTRACT.md, "Replay"): from 0.3 s, the start of the fly-out, where the live present
 * hovers where the static one does.
 *
 * Round 7: built on the entity system. One beat script holds the flight, the untying, every unfolding
 * step, the dead stop and every cue. The box is a hinged net of rigid panels on one rig; the ribbon is two
 * blades round it with a knot, loops and tails; the cord and the feelers are rods through points on
 * springs, kept out of the calendar as chains (into open neighbours through their openings); the eyes are
 * the shared ones. Out of the room it keeps to the stage (entities/stage.js): out through the mouth, in
 * front of the face by its own size, in view. Decision D4 holds the size: 3x the whole way (chosen) or
 * 3x closed and smaller once the crown opens (alt). No light at run time: the glow inside is emissive. */

import { makeEyes } from './eye.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeChains } from '../entities/chains.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSprings, followLeader } from '../entities/spring.js';
import { makeStage } from '../entities/stage.js';
import { chosen } from '../entities/decisions.js';
import { Fn, uniform, positionLocal, positionPrevious, normalLocal, cos, sin, vec3, float, color, mix, dot, smoothstep,
  positionGeometry, normalView, positionView, instanceIndex, hash, varying, mx_noise_float, attribute, luminance, fract, exp } from 'three/tsl';

export default {
  name: 'The present',
  presentFor: 9,           // doors.js caps it at 9
  replayFrom: 0.3,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, blend, tint, shade, motion: M } = kit;
    const r = kit.rng(404);
    const root = new THREE.Group();
    const cav = kit.cavity, D = cav.d, W2 = cav.w / 2, H2 = cav.h / 2, FLOOR = -H2;
    const MAT = makeMaterials(kit);
    const stage = makeStage(kit, { clear: 0.3 });
    const sm = M.ease.smooth;
    const wave = (t, per, ph) => Math.sin(2 * Math.PI * (t / per + ph));
    const XA = new THREE.Vector3(1, 0, 0), YA = new THREE.Vector3(0, 1, 0), ZA = new THREE.Vector3(0, 0, 1);

    // ---- The timing, on the performance's clock (ct): one dead stop at HOLD.
    const EMERGE = 0.28, FLY = 0.3, STOP = 0.9;
    const CUT = [0.88, 1.0], SLIP = 1.12, SLIP_T = 0.3;
    const LID = 1.45, WALLS = 1.62, P2 = 1.84, P3 = 2.02, STEP = 0.07;
    const CASCADE = 1.8, LOCK = 2.55;
    const VOLLEY = [2.45, 2.75];
    // the feelers spread over the boards for SPREAD seconds more before it lets go (Robin, 2026-12-06: "tentacles
    // need to last 2-3 seconds longer and explore more and look like horrible growths spreading out")
    const SPREAD = 2.5, SLOT = 0.9, BACK = 0.5;   // BACK: the growths take longer to draw back in
    // D122.4 (Robin, 6 Dec: "take away any of the freezes"): the clock no longer stops at HOLD; it holds on the
    // boards that much longer instead, still breathing and creeping, so everything after lands when it did
    const NOFRZ = chosen('D122.4'), HOLD_T = 0.4, SHIFT = NOFRZ ? HOLD_T : 0;
    const TAP = 3.9 + SPREAD, HOLD = 4.6 + SPREAD, REL = 4.62 + SPREAD + SHIFT;
    const FOLD = 4.7 + SPREAD + SHIFT, HOME = 5.28 + SPREAD + BACK + SHIFT, HOME_T = 0.75, TIE = 5.34 + SPREAD + BACK + SHIFT, TIE_T = 0.55, RSTEP = 0.29;
    const SPIN = 0.35;

    // ---- The hole, low in the back wall at the skirting, and the plaster off its rim
    const HOLE = { x: 0.08, y: FLOOR + 0.16, R: 0.27 };
    const holeR = (t) => HOLE.R * (0.55 * clamp01(t / 0.05) + 0.45 * sm(clamp01((t - 0.05) / 0.4)));
    const crackL = (t) => 0.42 * (0.5 * sm(clamp01(t / 0.05)) + 0.5 * sm(clamp01((t - 0.05) / 0.6)));
    root.userData.through = () => [{ x: HOLE.x, y: HOLE.y, r: HOLE.R * 0.8 }];
    const NDB = 14, dr = kit.rng(211), debris = [], G = 3.2;
    for (let j = 0; j < NDB; j++) {
      const th = dr.range(0.15, Math.PI - 0.15) * (dr() < 0.8 ? 1 : -1), size = dr.range(0.008, 0.022);
      debris.push({
        p0: new THREE.Vector3(HOLE.x + Math.cos(th) * HOLE.R * 0.8, HOLE.y + Math.sin(th) * HOLE.R * 0.8, -D + 0.01),
        v: new THREE.Vector3(Math.cos(th) * dr.range(0.15, 0.45), dr.range(0, 0.3), dr.range(0.15, 0.5)),
        at: dr.range(0, 0.12), size, spin: new THREE.Vector3(dr.range(-9, 9), dr.range(-9, 9), dr.range(-9, 9)),
      });
    }
    const chunks = kit.instanced(new THREE.IcosahedronGeometry(1, 0).scale(1, 0.55, 0.8), kit.mat('#B9AE98', { rough: 0.95 }), NDB);
    chunks.frustumCulled = false;
    root.add(chunks);

    // ---- The spin at rest: the static form is posed once, so its turn is the shader's (as day 3's): after
    // skinning, box and ribbon turn about the vertical through the box's centre by spinU, which runs only
    // while it rests. When it plays the bones take the angle it stopped at, so nothing jumps.
    const spinning = { on: false, at: 0, rate: SPIN };
    const spinPrev = uniform(0), spinAt = uniform(new THREE.Vector3()), spinOn = uniform(0);
    const spinU = uniform(0).onFrameUpdate(function () {
      const now = performance.now() / 1000, dt = spinning.at ? Math.min(0.1, now - spinning.at) : 0;
      spinning.at = now;
      spinPrev.value = this.value;
      return spinning.on ? (this.value + dt * spinning.rate) % (2 * Math.PI) : this.value;
    });
    let spinOff = 0;
    const turned = (p, a) => { const c = cos(a), sn = sin(a), q = p.sub(spinAt); return vec3(q.x.mul(c).add(q.z.mul(sn)), q.y, q.x.negate().mul(sn).add(q.z.mul(c))).add(spinAt); };
    const spinMat = (mat) => {
      mat.positionNode = Fn(() => {
        const a = spinU.mul(spinOn), c = cos(a), sn = sin(a), n = normalLocal;
        normalLocal.assign(vec3(n.x.mul(c).add(n.z.mul(sn)), n.y, n.x.negate().mul(sn).add(n.z.mul(c))));
        positionPrevious.assign(turned(positionPrevious, spinPrev.mul(spinOn)));
        return turned(positionLocal, a);
      })();
      return mat;
    };

    // ---- The box: a hinged net of rigid panels on one rig. bb carries it (position, turn, size). Box space:
    // y up, the box A on a side. Each wall hinges on the base's edge and is a fold chain of three panels:
    // the wall, a second panel folded down inside it from its top edge, and a third folded back up inside
    // that, so a wall opens out into nearly three times the paper. The lid hinges on the back wall's top.
    const A = 0.26, H = A / 2, TH = 0.012, F = Math.PI - 0.09, PW2 = 0.32 * A, PW3 = 0.24 * A;
    const slab = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; };
    const qOf = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
    const boxRig = makeRig(kit);
    const bb = boxRig.bone('box', null, [0, 0, 0]);
    boxRig.solid(bb, slab(-H, H, -H - TH, -H, -H, H), { under: (p, n) => (n.y > 0.5 ? 1 : 0) });
    const OUTS = [[0, 1], [1, 0], [0, -1], [-1, 0]], YAW = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    // the crown: each wall leaning out, its second panel bent on past it, its third back, all at angles a
    // folding box never takes (hard planes, no curves)
    // each wall's crown: its own drop, the second and third panels' wrong hinge angles, and the twist and skew
    // no hinge allows (the second panel turned about its length, the third bent sideways), so the arms of the
    // crown stand at odd heights and angles rather than lying in one flat cross
    const CROWN = [[0.72, 0.95, -1.35, 0.5, -0.6], [1.42, -0.7, 1.5, -0.4, 0.55], [0.95, 1.2, -0.8, 0.65, 0.42], [1.28, 0.25, 1.25, -0.55, -0.5]];
    const walls = [];
    for (let i = 0; i < 4; i++) {
      const q0 = qOf(YA, YAW[i]);
      const w = boxRig.bone(`wall${i}`, bb, [OUTS[i][0] * H, -H, OUTS[i][1] * H], { quat: q0 });
      const hx = i % 2 ? H - TH : H;
      boxRig.solid(w, slab(-hx, hx, 0, A, -TH, 0), { under: (p, n) => (n.z < -0.5 ? 1 : 0) });
      const p2 = boxRig.bone(`p2.${i}`, w, [0, A, -TH], { quat: qOf(XA, -F) });
      boxRig.solid(p2, slab(-PW2, PW2, 0, 0.8 * A, 0, TH), { under: (p, n) => (n.z < -0.5 ? 1 : 0) });
      const p3 = boxRig.bone(`p3.${i}`, p2, [0, 0.8 * A, TH], { quat: qOf(XA, F) });
      boxRig.solid(p3, slab(-PW3, PW3, 0, 0.72 * A, -TH, 0), { under: (p, n) => (n.z > 0.5 ? 1 : 0) });
      walls.push({ w, q0, p2, p3, crown: CROWN[i], ph: M.hash(i, 17) });
    }
    const lid = boxRig.bone('lid', walls[2].w, [0, A, 0], { quat: qOf(XA, -Math.PI / 2) });
    boxRig.solid(lid, slab(-H, H, 0, A, 0, TH), { under: (p, n) => (n.z < -0.5 ? 1 : 0) });
    const boxMat = spinMat(MAT.make('skin', PALETTE.red, { rough: 0.72, print: 'dots', printScale: 9, under: blend(PALETTE.bone, PALETTE.redDark, 0.22) }));
    // D27: the inside of the box (every face the net marks `under`) is a thin film over metal: its colour
    // turns with the angle you see it at and drifts slowly across the paper, with a fine brushed grain, so
    // it seems to catch light from nowhere. All in the material: a cosine palette on the view angle and
    // the panel's own position, a little metal and a sheen on the grazing faces; no light, no env map,
    // no extra pass. It greys with the rest in the static form.
    const filmT = uniform(0);
    if (chosen('D27')) {
      const uA = attribute('under', 'float'), pg = positionGeometry;
      const f = dot(normalView, positionView.normalize().negate()).clamp(0, 1);
      const drift = mx_noise_float(pg.mul(6).add(vec3(0, filmT.mul(0.22), filmT.mul(0.08))));
      // brushed: fine lines across each panel, shown in the highlight more than the colour
      const grain = sin(pg.x.mul(0.8).add(pg.z.mul(0.6)).add(pg.y.mul(0.3)).mul(240).add(mx_noise_float(pg.mul(30)).mul(2.5))).mul(0.5).add(0.5);
      const graze = float(1).sub(f);
      const ph = graze.mul(1.1).add(pg.x.mul(1.3)).add(pg.z.mul(0.9)).add(pg.y.mul(1.1)).add(drift.mul(0.35)).add(filmT.mul(0.05));
      // a narrow oil-slick film: bronze through bile green to a bruised violet, never the whole rainbow
      const film = vec3(0.46, 0.43, 0.36).add(vec3(0.2, 0.22, 0.26).mul(cos(vec3(ph, ph.add(0.24), ph.add(0.5)).mul(6.283))));
      const metalBase = color(blend(PALETTE.amber, PALETTE.ink, 0.45));
      const tinted = mix(metalBase, film, graze.pow(0.8).mul(0.55).add(0.3)).mul(grain.mul(0.08).add(0.96));
      const l = luminance(tinted);
      const filmG = mix(tinted, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), kit.uniforms.grey);
      boxMat.colorNode = mix(boxMat.colorNode, filmG, uA);
      boxMat.metalnessNode = uA.mul(0.72);
      boxMat.roughnessNode = mix(float(0.72), float(0.2).add(grain.mul(0.08)), uA);
      // the strange light: the film's colour lit on the faces turned away from you, and a slow shimmer
      const sheen = graze.pow(2.5).mul(0.42).add(drift.mul(0.5).add(0.5).pow(4).mul(0.12)).mul(grain.mul(0.3).add(0.85));
      boxMat.emissiveNode = film.mul(sheen).mul(uA).mul(float(1).sub(kit.uniforms.grey));
    }
    const boxSkin = boxRig.build(boxMat);
    root.add(boxSkin);
    // the faint glow inside, seen as the lid lifts
    const glow = kit.mesh(new THREE.SphereGeometry(0.07, 16, 10), kit.mat(PALETTE.amber, { rough: 0.5, emissive: 0.9 }));
    glow.visible = false; glow.castShadow = false;
    root.add(glow);

    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    // pose the net: o = { lid 0..1, w[i], p2[i], p3[i] } (0 closed, 1 the crown), plus a breath on the hinges
    function poseNet(o, breath) {
      lid.quaternion.setFromAxisAngle(XA, -Math.PI / 2 + 2.3 * o.lid + 0.05 * breath * o.lid);
      for (let i = 0; i < 4; i++) {
        const W = walls[i], c = W.crown, b = breath * Math.sin(6.28 * W.ph + i);
        W.w.quaternion.copy(W.q0).multiply(qa.setFromAxisAngle(XA, c[0] * o.w[i] + 0.06 * b * o.w[i]));
        W.p2.quaternion.setFromAxisAngle(XA, lerp(-F, c[1], o.p2[i]) + 0.08 * b * o.p2[i]).multiply(qa.setFromAxisAngle(YA, c[3] * o.p2[i]));
        W.p3.quaternion.setFromAxisAngle(XA, lerp(F, c[2], o.p3[i]) - 0.1 * b * o.p3[i]).multiply(qa.setFromAxisAngle(ZA, c[4] * o.p3[i]));
      }
    }
    // the crown's reach from the box's centre (box space), measured once on the full crown
    const net0 = { lid: 0, w: [0, 0, 0, 0], p2: [0, 0, 0, 0], p3: [0, 0, 0, 0] };
    const netC = { lid: 1, w: [1, 1, 1, 1], p2: [1, 1, 1, 1], p3: [1, 1, 1, 1] };
    const tipLocal = new THREE.Vector3();
    let CR = 0;
    {
      poseNet(netC, 0);
      bb.position.set(0, 0, 0); bb.quaternion.identity(); bb.scale.setScalar(1);
      bb.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(bb.matrixWorld).invert(), v = new THREE.Vector3(), m = new THREE.Matrix4();
      for (const W of walls) for (const [b, len] of [[W.w, A], [W.p2, 0.8 * A], [W.p3, 0.72 * A]]) for (const x of [-H, H]) {
        v.set(x, len, 0).applyMatrix4(m.multiplyMatrices(inv, b.matrixWorld));
        CR = Math.max(CR, v.length());
      }
      poseNet(net0, 0);
    }
    const RBOX = 0.25;   // the closed present's reach, bow and all

    // ---- The ribbon: two closed bands round the box (blades through eight stations each, the ninth the
    // first again), a knot and two loops on top and two tails. One rig, gold, both faces.
    const ribRig = makeRig(kit);
    const RW = 0.05, TOP = H + TH;
    const bandAt = (k, o) => {
      // [box y, along] for the 9 stations round a band in its own plane, `o` off the surface
      const t = TOP + o, b = -H - TH - o, s = H + o;
      return [[t, 0], [t, s], [0, s], [b, s], [b, 0], [b, -s], [0, -s], [t, -s], [t, 0]][k];
    };
    const bands = [0, 1].map((k) => {
      const o = k ? 0.007 : 0.004;
      // band 0 runs over front and back (x = 0), band 1 over the sides (z = 0)
      const local = Array.from({ length: 9 }, (_, j) => { const [y, a] = bandAt(j, o); return k ? new THREE.Vector3(a, y, 0) : new THREE.Vector3(0, y, a); });
      return {
        bl: ribRig.blade(8, { length: 1, width: () => RW / 2, rows: 16, across: 2 }), local,
        across: k ? ZA : XA,
        st: local.map(() => new THREE.Vector3()), acr: Array.from({ length: 8 }, () => new THREE.Vector3()),
        ph: k * 1.7,
      };
    });
    const tails = [-1, 1].map((sd) => ({
      sd, bl: ribRig.blade(3, { length: 1, width: (u) => (RW / 2) * (1 - 0.3 * u), rows: 6, across: 2 }),
      local: [new THREE.Vector3(0, TOP + 0.012, 0), new THREE.Vector3(sd * 0.04, TOP + 0.01, 0.05), new THREE.Vector3(sd * 0.08, TOP + 0.007, 0.1), new THREE.Vector3(sd * 0.1, TOP - 0.035, H + 0.012)],
      st: Array.from({ length: 4 }, () => new THREE.Vector3()), acr: Array.from({ length: 3 }, () => new THREE.Vector3()),
    }));
    const knotB = ribRig.bone('knot', null);
    ribRig.solid(knotB, new THREE.BoxGeometry(0.045, 0.03, 0.04));
    const loops = [-1, 1].map((sd) => {
      const b = ribRig.bone(`loop${sd}`, null);
      const g = new THREE.TorusGeometry(0.036, 0.008, 6, 16).scale(1, 0.85, 3);
      g.translate(sd * 0.036, 0.008, 0);
      ribRig.solid(b, g);
      return { sd, b };
    });
    const ribSkin = ribRig.build(spinMat(MAT.make('metal', PALETTE.amber, { rough: 0.32, side: 'double' })));
    root.add(ribSkin);

    // ---- The eyes: a ball of them inside, more on the second panels' faces (the side that faces into the
    // crown once it is open), different sizes; all hidden while the box is shut
    // D26 (docs/entities/DECISIONS.md): crystal growths out of the base in place of the eyes (chosen), or the eyes
    const CRYST = chosen('D26');
    const NBALL = 22, NPAN = 8, NE = NBALL + NPAN;
    const eyes = CRYST ? null : makeEyes(kit, NE, { pupil: 'slit', seed: 4, palette: { skin: blend(PALETTE.redDark, PALETTE.purple, 0.45) } });
    if (eyes) { eyes.group.traverse((o) => { o.frustumCulled = false; }); root.add(eyes.group); }
    const eyeSpec = [];
    for (let i = 0; i < NBALL; i++) {
      const y = 1 - ((i + 0.5) / NBALL) * 1.35, rr = Math.sqrt(Math.max(0, 1 - y * y)), ph = i * 2.39996;
      const dir = new THREE.Vector3(Math.cos(ph) * rr, y, Math.sin(ph) * rr).normalize();
      eyeSpec.push({ ball: true, dir, q: new THREE.Quaternion().setFromUnitVectors(ZA, dir), size: r.range(0.022, 0.04), open: CASCADE + 0.5 * M.hash(i, 31) });
    }
    // which face of each second panel looks into the crown, found on the full crown
    {
      poseNet(netC, 0);
      bb.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(bb.matrixWorld).invert(), m = new THREE.Matrix4(), n = new THREE.Vector3();
      for (let i = 0; i < 4; i++) {
        m.multiplyMatrices(inv, walls[i].p2.matrixWorld);
        n.set(0, 0, 1).transformDirection(m);
        const face = n.y > 0 ? 1 : -1;   // +z or -z of the panel
        for (const sd of [-1, 1]) {
          const size = r.range(0.026, 0.036);
          eyeSpec.push({ ball: false, wall: i, face, at: new THREE.Vector3(sd * 0.1 * A, (0.42 + 0.12 * (sd + 1)) * A, face > 0 ? TH + 0.6 * size : -0.6 * size),
            q: face > 0 ? new THREE.Quaternion() : qOf(YA, Math.PI), size, open: CASCADE + 0.2 + 0.3 * M.hash(i * 2 + sd, 33) });
        }
      }
      poseNet(net0, 0);
    }

    // ---- D26, the crystals: clusters grown up out of the floor of the box (Robin, 2026-12-06: "crystal growths
    // coming out of the base of the present ... really neat and luminous ... stuff moving inside them"). One
    // instanced six-sided point; a big clump in the middle and a small one by each wall's hinge, leaning out.
    // The light in them is the material's own: a slow cloud and motes rising up each one, from the
    // instance's index and the performance's clock, fading as the horror greys. No light, no mesh per crystal.
    const crystT = uniform(0), crySpec = [];
    let cryst = null, cryShown = false;
    if (CRYST) {
      // a hexagonal prism with a short six-faced point, radius 1 and height 1 (scaled per crystal), flat shaded
      // so every facet is one hard plane
      const prof = [[0, 0], [0.94, 0], [1, 0.05], [1, 0.72], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y));
      const cg = new THREE.LatheGeometry(prof, 6);
      // each crystal its own sickliness: a pale bile yellow, an acid green or a bruised violet, by its index
      const YEL = '#D9D35C', GRN = '#8FBF2A', VIO = '#7B4A9C', ROOT = '#2E1F3D', HOT = '#F2F59A';
      const hI = hash(instanceIndex.add(17)), ph = varying(hash(instanceIndex).mul(6.283));
      const tintI = varying(mix(mix(color(GRN), color(YEL), smoothstep(0.35, 0.7, hI)), color(VIO), smoothstep(0.66, 0.74, hI)));
      const yG = positionGeometry.y;
      const facing = dot(normalView, positionView.normalize().negate()).clamp(0, 1);
      const body = mix(color(ROOT), tintI, smoothstep(0.0, 0.3, yG)).mul(facing.mul(0.45).add(0.55));
      const bl = luminance(body);
      const cm = kit.mat(ROOT, { rough: 0.12, metal: 0.1, flat: true });
      cm.colorNode = mix(body.mul(0.55), vec3(bl.mul(0.42).add(0.36), bl.mul(0.42).add(0.37), bl.mul(0.42).add(0.39)), kit.uniforms.grey);
      // inside: a slow cloud and bright motes rising up through it, seen most where you look into a face
      const cloud = mx_noise_float(vec3(positionGeometry.x.mul(2.2), yG.mul(2.4).sub(crystT.mul(0.5)), positionGeometry.z.mul(2.2).add(ph))).mul(0.5).add(0.5);
      const motes = sin(yG.mul(6.5).sub(crystT.mul(1.8)).add(ph)).mul(0.5).add(0.5).pow(5);
      const core = tintI.mul(cloud.mul(1.1).add(0.25)).add(color(HOT).mul(motes.mul(1.1)))
        .mul(facing.pow(1.5).mul(0.8).add(0.35)).mul(smoothstep(0.0, 0.25, yG).mul(0.8).add(0.2));
      // a glint: a facet catches a light that wanders, so it flashes as the crystal grows and turns
      const gd = vec3(sin(crystT.mul(0.7).add(ph)).mul(0.6), cos(crystT.mul(0.53).add(ph.mul(1.7))).mul(0.5).add(0.35), 0.7).normalize();
      const glint = dot(normalView, gd).clamp(0, 1).pow(28).mul(1.6);
      // D29: something moving inside each one, slow enough to follow from the door: a bright core of light
      // rising up the prism every three to five seconds, a dark inclusion sinking down through it the other
      // way, and a glow of its own under both so it holds in the dark of the box (all on the performance's
      // clock, so the rest pose is as before)
      let lit = core;
      if (chosen('D29')) {
        const look = facing.pow(2).mul(0.65).add(0.35), hV = varying(hI);
        const rise = fract(crystT.mul(hV.mul(0.12).add(0.2)).add(hV.mul(3.7))).mul(1.4).sub(0.2);
        const band = exp(yG.sub(rise).div(0.14).pow(2).negate());
        const fall = float(1.15).sub(fract(crystT.mul(0.13).add(ph.mul(0.31))).mul(1.3));
        const sink = exp(yG.sub(fall).div(0.09).pow(2).negate());
        const inner = mix(tintI, color(HOT), 0.55).mul(band).mul(look).mul(2.4);
        lit = core.mul(float(1).sub(sink.mul(0.7))).add(inner).add(tintI.mul(0.3).mul(smoothstep(0.0, 0.3, yG)));
      }
      cm.emissiveNode = lit.add(color(HOT).mul(glint)).mul(float(1).sub(kit.uniforms.grey));
      const cr = kit.rng(4041);
      // a cluster: n crystals round (cx, cz), the biggest in the middle, the rest leaning out from it
      const cluster = (cx, cz, n, rad, hMax, rMax, lean, t0) => {
        for (let i = 0; i < n; i++) {
          const a = i * 2.39996 + cr.range(0, 6.28), rr = i === 0 ? 0 : rad * Math.sqrt(i / n);
          const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, k = i / Math.max(1, n - 1);
          const dir = new THREE.Vector3(i === 0 ? cr.range(-0.15, 0.15) : Math.cos(a) * lean * (0.5 + k), 1, i === 0 ? cr.range(-0.15, 0.15) : Math.sin(a) * lean * (0.5 + k));
          dir.x += cr.range(-0.12, 0.12); dir.z += cr.range(-0.12, 0.12); dir.normalize();
          const h = 1.45 * hMax * lerp(1, 0.4, k) * cr.range(0.85, 1.1), r = 1.45 * rMax * lerp(1, 0.55, k) * cr.range(0.85, 1.1);
          crySpec.push({ at: new THREE.Vector3(x, -H + 0.002, z), q: new THREE.Quaternion().setFromUnitVectors(YA, dir).multiply(qOf(YA, cr.range(0, 1.05))), h, w: r, t0: t0 + 0.07 * i });
        }
      };
      // one big cluster off the middle, two middling, and small ones in the corners and by a wall
      cluster(-0.2 * H, -0.12 * H, 9, 0.3 * H, 0.17, 0.026, 0.55, CASCADE - 0.3);
      cluster(0.42 * H, 0.3 * H, 6, 0.2 * H, 0.12, 0.02, 0.7, CASCADE - 0.1);
      cluster(0.3 * H, -0.5 * H, 5, 0.18 * H, 0.1, 0.018, 0.75, CASCADE);
      cluster(-0.55 * H, 0.5 * H, 5, 0.17 * H, 0.09, 0.017, 0.8, CASCADE + 0.1);
      cluster(-0.68 * H, -0.62 * H, 3, 0.1 * H, 0.06, 0.013, 0.9, CASCADE + 0.2);
      cluster(0.7 * H, -0.05 * H, 3, 0.1 * H, 0.055, 0.012, 0.9, CASCADE + 0.25);
      cluster(0.05 * H, 0.72 * H, 4, 0.12 * H, 0.07, 0.014, 0.85, CASCADE + 0.3);
      cryst = kit.instanced(cg, cm, crySpec.length);
      cryst.frustumCulled = false;
      for (let i = 0; i < crySpec.length; i++) cryst.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
      root.add(cryst);
    }

    // ---- The cord and the feelers: rods through points on springs, one flesh rig
    const fleshRig = makeRig(kit);
    const NCD = 8;
    const cordR = (u) => lerp(0.03, 0.022, u);
    // (D110: each part of the flesh carries its own seed for the splotches, in the rig's spare `under` channel)
    const SPLOTCH = chosen('D110');
    const cordRod = fleshRig.rod(9, { radius: cordR, cap: 'round', ...(SPLOTCH ? { under: () => 0.97 } : {}) });
    const cordPts = Array.from({ length: NCD }, () => new THREE.Vector3()), cordGoal = Array.from({ length: NCD }, () => new THREE.Vector3());
    const cordSp = makeSprings(NCD * 3, { omega: Array.from({ length: NCD }, (_, i) => [400, 400, 16, 13, 12, 14, 20, 400][i]).flatMap((x) => [x, x, x]) });
    const cordKnot = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const cordCurve = new THREE.CatmullRomCurve3(cordKnot, false, 'centripetal');
    const cordRad = Array.from({ length: NCD }, (_, i) => cordR(i / (NCD - 1)) + 0.012);

    // Feelers: twelve, each a rod through twelve points, with a hook at the tip. Ten reach out round the crown
    // to the calendar face, past the crown's edge so they read against it; where one lands on an open door it
    // goes into that room (Robin: "if some of the doors are open it snakes inside of the other rooms"). One
    // goes back into its own room and one onto the folded boards.
    const NF = 12, FN = 16;
    const fR = (u) => lerp(0.068, 0.02, Math.pow(u, 0.8));
    const OUTER = 10;
    const TARGETS = [
      ...Array.from({ length: OUTER }, (_, j) => ({ side: 'face', j, ang: (j / OUTER) * Math.PI * 2 + 0.35 + 0.28 * (M.hash(j, 71) - 0.5), reach: 0.04 + 0.22 * M.hash(j, 72), door: j % 3 === 1 })),
      { side: 'room', j: OUTER, at: [-0.22, FLOOR + 0.03, -0.32] }, { side: 'boards', j: OUTER + 1 },
    ];
    const feelRig = fleshRig;
    // (D108: the ends are sticky, not hooks (Robin, 7 Dec): a soft pad on the tip, a bulb in flight that
    // flattens on what it holds; its local Z is the surface's normal once it is laid flat)
    const STICKY = chosen('D108'), PAD_R = 0.036;
    let padGeo = null;
    if (STICKY) {
      padGeo = new THREE.IcosahedronGeometry(PAD_R, 2); padGeo.deleteAttribute('normal'); padGeo.deleteAttribute('uv'); padGeo = mergeVertices(padGeo);
      const pa = padGeo.attributes.position, bv = new THREE.Vector3();
      for (let i = 0; i < pa.count; i++) { bv.fromBufferAttribute(pa, i).multiplyScalar(1 / PAD_R); const k = 1 + 0.06 * Math.sin(bv.x * 3.1 + 0.7) * Math.sin(bv.y * 2.7 + 1.9) + 0.04 * Math.cos(bv.z * 4.3 + bv.x * 1.7); pa.setXYZ(i, bv.x * k * PAD_R, bv.y * k * PAD_R, bv.z * k * PAD_R); }
      padGeo.computeVertexNormals();
    }
    const feelers = TARGETS.map((tg, f) => {
      const omega = Array.from({ length: FN }, (_, i) => lerp(13, 30, i / (FN - 1))).flatMap((x) => [x, x, x]);
      const hook = feelRig.bone(`hook${f}`, null);
      if (STICKY) feelRig.solid(hook, padGeo, SPLOTCH ? { under: () => (f + 0.5) / 16 } : {});
      else {
        const hg = new THREE.ConeGeometry(0.032, 0.13, 6); hg.translate(0, 0.065, 0);
        const barb = new THREE.ConeGeometry(0.02, 0.09, 5); barb.translate(0, 0.045, 0); barb.rotateZ(2.3); barb.translate(0, 0.1, 0);
        const barb2 = barb.clone(); barb2.rotateY(Math.PI);
        feelRig.solid(hook, hg); feelRig.solid(hook, barb); feelRig.solid(hook, barb2);
      }
      // the outer ten fire in three volleys, neighbours round the crown never in the same one; the last two
      // with the second volley; they let go in three steps the same way
      const j = tg.j, slot = j < OUTER ? j % 2 : 1 - (j - OUTER);
      return {
        tg, rod: feelRig.rod(14, { radius: fR, cap: 'point', capLen: 0.03, ...(SPLOTCH ? { under: () => (f + 0.5) / 16 } : {}) }), hook,
        pts: Array.from({ length: FN }, () => new THREE.Vector3()), goal: Array.from({ length: FN }, () => new THREE.Vector3()),
        sp: makeSprings(FN * 3, { omega }),
        T: new THREE.Vector3(), B: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], inside: false, n: null,
        d: new THREE.Vector3(), side: new THREE.Vector3(), slide: new THREE.Vector3(), nrm: new THREE.Vector3(),
        at: VOLLEY[slot] + 0.017 * ((j * 5) % 3), rel: REL + RSTEP * ((j + 1) % 2) + 0.008 * (j % 3) + (j === OUTER && chosen('D28') ? 0.25 : 0), wdT: 0.95 - 0.15 * ((j + 1) % 2),
        ph: M.hash(f, 51), ph2: M.hash(f, 52), per: 0.9 + 0.8 * M.hash(f, 53), sn: M.hash(f, 54) < 0.5 ? -1 : 1, us: new Float32Array(FN),
        e: 0, girth: 0, gripped: false, gk: 1,
        W: [], gm: new Float32Array(FN).fill(1), rl: new Float32Array(FN), rk: new Float32Array(FN), s: new Float32Array(FN),
        fx: null, trail: 0, uBez: 1, spreadK: 0, grip: false, tap: 0, nLeg: 0, np: 0, chain: null,
        shown: true,   // so the first frame lays the rod down hidden
      };
    });
    // (D110: "different splotches and more kind of like not uniform pink" (Robin, 7 Dec): the flesh mottled from
    // noise on its own surface at rest (so the pattern stays on it as it moves), each part from its own seed:
    // bruise purple, raw red and a pale sickly yellow-pink, with a darker fine speckle. It fades back to the flat
    // colour as the horror greys, so the grey at rest and when woken is the one it always had.)
    const splotch = (pN, seedN) => (base) => {
      const p = pN.add(seedN.mul(vec3(71.3, 13.7, 37.1)));
      const n1 = mx_noise_float(p), n2 = mx_noise_float(p.mul(2.3).add(5.1)), n3 = mx_noise_float(p.mul(6.1).add(11.7));
      let c = mix(base, color(blend(PALETTE.purple, PALETTE.ink, 0.42)), smoothstep(0.12, 0.5, n1).mul(0.72));
      c = mix(c, color(blend(PALETTE.red, PALETTE.redDark, 0.25)), smoothstep(0.18, 0.55, n2.negate()).mul(0.62));
      c = mix(c, color(blend(blend(PALETTE.bone, PALETTE.amber, 0.3), PALETTE.red, 0.22)), smoothstep(0.3, 0.62, n2).mul(smoothstep(0.1, -0.35, n1)).mul(0.78));
      c = mix(c, color(blend(PALETTE.redDark, PALETTE.ink, 0.62)), smoothstep(0.42, 0.75, n3).mul(0.5));
      return mix(c, base, kit.uniforms.grey);
    };
    const fleshSkin = fleshRig.build(MAT.make('wet', tint(blend(PALETTE.redDark, PALETTE.purple, 0.3), 0.3), { rough: 0.35,
      ...(SPLOTCH ? { paint: splotch(positionGeometry.mul(vec3(13, 30, 13)), attribute('under', 'float')) } : {}) }));
    root.add(fleshSkin);
    const fRad = Array.from({ length: FN }, (_, i) => fR(i / (FN - 1)) + 0.006);
    // the growths' knots: where a spreading feeler stopped, its flesh swells into a knot on the boards with a
    // bud beside it (two to a stop, up to WP stops on each of the ten that spread over the face)
    const WP = 14, NBUD = OUTER * 32 + (chosen('D108') ? NF * 2 : 0);
    // (D28: welded and finer, so the knots shade round like flesh rather than showing their facets)
    const FLUID = chosen('D28');
    let budGeo = new THREE.IcosahedronGeometry(1, FLUID ? 3 : 1);
    if (FLUID) { budGeo.deleteAttribute('normal'); budGeo.deleteAttribute('uv'); budGeo = mergeVertices(budGeo); }
    { const pa = budGeo.attributes.position, bv = new THREE.Vector3(); for (let i = 0; i < pa.count; i++) { bv.fromBufferAttribute(pa, i); const k = FLUID ? 1 + 0.07 * Math.sin(bv.x * 2.3 + 1.3) * Math.sin(bv.y * 2.1 + 0.5) * Math.cos(bv.z * 1.9 + 0.4) : 1 + 0.18 * Math.sin(bv.x * 7.1 + 1.3) * Math.sin(bv.y * 6.3) * Math.cos(bv.z * 5.7 + 0.4); pa.setXYZ(i, bv.x * k, bv.y * k, bv.z * k * 0.55); } budGeo.computeVertexNormals(); }
    const buds = kit.instanced(budGeo, MAT.make('wet', tint(blend(PALETTE.redDark, PALETTE.purple, 0.38), 0.24), { rough: 0.3,
      ...(SPLOTCH ? { paint: splotch(positionGeometry.mul(2.2), hash(instanceIndex).mul(0.9).add(0.05)) } : {}) }), NBUD);
    buds.frustumCulled = false;
    root.add(buds);
    // (D109: bubbly and dripping (Robin, 7 Dec): round bubbles of the same flesh over each swelling, and the
    // drops gathering under them, on their own lighter mesh; only as many drawn as are out)
    const BUBBLY = chosen('D109'), NBL = OUTER * 32;
    let blobs = null;
    if (BUBBLY) {
      let blGeo = new THREE.IcosahedronGeometry(1, 2); blGeo.deleteAttribute('normal'); blGeo.deleteAttribute('uv'); blGeo = mergeVertices(blGeo);
      const pa = blGeo.attributes.position, bv = new THREE.Vector3();
      for (let i = 0; i < pa.count; i++) { bv.fromBufferAttribute(pa, i); const k = 1 + 0.035 * Math.sin(bv.x * 3.3 + 0.4) * Math.sin(bv.y * 2.9 + 1.1) * Math.cos(bv.z * 3.1); pa.setXYZ(i, bv.x * k, bv.y * k, bv.z * k); }
      blGeo.computeVertexNormals();
      blobs = kit.instanced(blGeo, buds.material, NBL);
      blobs.frustumCulled = false; blobs.count = 0;
      root.add(blobs);
      buds.count = 0;
    }
    // the way each feeler has gone, as a polyline: NBZ points on the throw's curve, then its legs
    const NBZ = 10, pathP = Array.from({ length: NBZ + WP + 2 }, () => new THREE.Vector3()), pathS = new Float32Array(NBZ + WP + 2);
    const gTip = new THREE.Vector3();
    // the feelers and the cord as chains (docs/ENTITY-SYSTEM.md, "Chains against each other"): they bend round
    // each other where they meet; where they leave the base together is the base's (the collar)
    const baseC = new THREE.Vector3(), feelCollar = { c: baseC, r: 0.2 };
    const feelSet = makeChains({ margin: 0.006, iterations: 6, tip: 0.5, collar: feelCollar, ramp: 0.04, carry: 0.08 });
    for (const fe of feelers) { fe.chain = feelSet.add({ pts: fe.pts, radius: (c) => fe.rk[c], give: (c) => c / (FN - 1) }); fe.chain.fe = fe; }
    feelSet.add({ pts: cordPts, radius: (c) => cordRad[c], give: () => 0 });
    // how far the tip stands off what it grips: the hook's widest, at its largest, lies flat on the surface
    // (D108: the pad, flattened at its largest, just clear of it)
    const PAD_FLAT = 0.45, PAD_UP = PAD_R * 1.1 * PAD_FLAT * 1.6 + 0.006;
    const HOOK_UP = STICKY ? PAD_UP : 0.032 * 1.6 + 0.014;
    // (D108: let go, a pad pulls off on a thread from the spot it held, which thins and parts; the spot keeps a
    // flat wet print that shrinks away)
    const STR_T = 0.26, PRINT_T = 0.7;
    const hookM = new THREE.Matrix4(), hx = new THREE.Vector3(), hy = new THREE.Vector3();
    // tips land on the panel, inside the frame's moulding and studs round the calendar's edge
    const EDGE = 0.45;
    // (D107: kit.keepOut takes any point behind the face into this door's own room, from wherever it is. A
    // feeler gone into a neighbour's room, or hanging past the calendar's edge, has points and link middles
    // behind the face outside both openings, and those were thrown into this room in one frame and left there
    // as long straight sticks. Here such a point takes the shortest way out of the calendar's body instead: out
    // in front of the face, into this opening or an open neighbour's, or past the calendar's edge.)
    const SAFE = chosen('D107');
    const keepOutF = (v, r, press, thr) => {
      if (!SAFE || v.z >= 0 || (Math.abs(v.x) < W2 && Math.abs(v.y) < H2)) return kit.keepOut(v, r, press, thr);
      if (thr) for (const n of thr) if (Math.abs(v.x - n.x) < n.w / 2 && Math.abs(v.y - n.y) < n.h / 2) return kit.keepOut(v, r, press, thr);
      const cal = kit.calendar();
      if (cal && (v.x >= cal.x1 + r || v.x <= cal.x0 - r || v.y >= cal.y1 + r || v.y <= cal.y0 - r || v.z <= cal.z0 - r)) return v;
      let best = r - v.z, ox = v.x, oy = v.y, oz = r, open = false;
      const into = (cx, cy, hw, hh) => {
        const fx = Math.max(0, hw - r), fy = Math.max(0, hh - r);
        const tx = cx + Math.max(-fx, Math.min(fx, v.x - cx)), ty = cy + Math.max(-fy, Math.min(fy, v.y - cy)), dd = Math.hypot(tx - v.x, ty - v.y);
        if (dd < best) { best = dd; ox = tx; oy = ty; oz = v.z; open = false; }
      };
      into(0, 0, W2, H2);
      if (thr) for (const n of thr) into(n.x, n.y, n.w / 2, n.h / 2);
      if (cal) {
        const past = (dd, x, y, z) => { if (dd < best) { best = dd; ox = x; oy = y; oz = z; open = true; } };
        past(cal.x1 + r - v.x, cal.x1 + r, v.y, v.z); past(v.x - cal.x0 + r, cal.x0 - r, v.y, v.z);
        past(cal.y1 + r - v.y, v.x, cal.y1 + r, v.z); past(v.y - cal.y0 + r, v.x, cal.y0 - r, v.z);
        past(v.z - cal.z0 + r, v.x, v.y, cal.z0 - r);
      }
      v.set(ox, oy, oz);
      return open ? v : kit.keepOut(v, r, press, thr);
    };
    // keepOutChain through keepOutF; a gripped tip (pin) stays where it holds and its link's push goes to the
    // point behind it
    const chainMid = new THREE.Vector3(), chainWas = new THREE.Vector3();
    function keepChain(P, rad, n, press, thr, pin) {
      for (let i = 1; i < n; i++) keepOutF(P[i], rad[i], press, thr);
      for (let pass = 0; pass < 2; pass++) {
        let moved = false;
        for (let i = 1; i < n; i++) {
          chainMid.addVectors(P[i - 1], P[i]).multiplyScalar(0.5);
          chainWas.copy(chainMid);
          keepOutF(chainMid, (rad[i - 1] + rad[i]) / 2, 0, thr);
          chainMid.sub(chainWas);
          if (chainMid.lengthSq() < 1e-12) continue;
          moved = true;
          const endPinned = pin && i === n - 1;
          if (i - 1 >= 1) keepOutF(P[i - 1].addScaledVector(chainMid, endPinned ? 2 : 1), rad[i - 1], 0, thr); else chainMid.multiplyScalar(2);
          if (!endPinned) keepOutF(P[i].add(chainMid), rad[i], 0, thr);
        }
        if (!moved) break;
      }
      return P;
    }
    // (D109) the bubbles over one swelling: two or three, round, each swelling and sinking on its own beat;
    // under the first of some of them a drop gathers, draws out on a thread and lets go, falling, or where the
    // feeler lies on the face running down it, shrinking away. All from the clock, so a replay is the same.
    const blP = new THREE.Vector3(), blD = new THREE.Vector3(), blO = new THREE.Vector3(), blM = new THREE.Matrix4();
    function bubbles(fe, f, q, fr, gB, ac, bZ, bY, n, ct, thr) {
      if (n > NBL - 5) return n;
      const nb = 2 + (M.hash(f * 23 + q, 61) < 0.5 ? 1 : 0);
      let rDrop = 0;
      for (let i = 0; i < nb; i++) {
        const key = f * 211 + q * 7 + i, h1 = M.hash(key, 62), h2 = M.hash(key, 63), h3 = M.hash(key, 64);
        const rb0 = ac * (0.42 + 0.36 * h3) * (0.45 + 0.55 * gB);
        const rb = rb0 * (1 + 0.14 * Math.sin(ct * (2.1 + 1.7 * h1) + 6.28 * h2));
        const ang = (i - (nb - 1) / 2) * 0.9 + (h2 - 0.5) * 0.6;   // round the feeler from its top
        blO.copy(bZ).multiplyScalar(Math.cos(ang)).addScaledVector(bY, Math.sin(ang));
        blP.copy(fr.p).addScaledVector(fr.t, fr.r * (1.6 + 1.6 * gB) * (h1 - 0.5) * 1.1).addScaledVector(blO, ac * 0.78);
        keepOutF(blP, rb * 1.04 + 0.002, 0, thr);
        blobs.setMatrixAt(n++, blM.makeScale(rb, rb, rb).setPosition(blP));
        if (i === 0) { blD.copy(blP); rDrop = rb0; }
      }
      const hd = M.hash(f * 29 + q, 66);
      if (M.hash(f * 29 + q, 65) > 0.55 || fe.spreadK <= 0) return n;
      const per = 1.6 + 1.2 * hd, ph = (((ct + 9.7 * hd) / per) % 1 + 1) % 1;
      const rd = rDrop * 0.6 * fe.spreadK, bottom = blD.y - rDrop, yDet = bottom - rd * 2.75;
      const onFace = fe.tg.side === 'face' && !fe.inside && blD.z < 0.25;
      let r, y, z = blD.z, sy = 1;
      if (ph < 0.5) { r = rd * sm(ph / 0.5); y = bottom - r * 0.55; }
      else if (ph < 0.68) {
        const s = (ph - 0.5) / 0.18, rt = rd * 0.32 * Math.sin(Math.PI * s);
        r = rd; y = bottom - rd * 0.55 - rd * 2.2 * sm(s); sy = 1 + 0.35 * Math.sin(Math.PI * s);
        if (rt > 5e-4) {
          const top = bottom + rd * 0.25, len = top - y;
          blP.set(blD.x, (top + y) / 2, blD.z);
          keepOutF(blP, rt * 1.04 + 0.002, 0, thr);
          blobs.setMatrixAt(n++, blM.makeScale(rt, len / 2, rt).setPosition(blP));
        }
      } else {
        const tf = (ph - 0.68) * per;
        r = rd * (1 - sm((ph - 0.68) / 0.32));
        if (onFace) { y = yDet - 0.26 * tf; z = lerp(blD.z, r * 1.08 + 0.003, sm(tf / 0.15)); sy = 1 + 0.5 * sm(tf / 0.12); }
        else { y = yDet - 1.3 * tf * tf; sy = 1 + 0.25 * sm(tf / 0.1); }
      }
      if (r > 5e-4) {
        blP.set(blD.x, y, z);
        keepOutF(blP, r * sy * 1.04 + 0.002, 0, thr);
        blobs.setMatrixAt(n++, blM.makeScale(r, r * sy, r).setPosition(blP));
      }
      return n;
    }

    // where feeler f takes hold (T), whether that is inside an opening, and the way out to it (d, across the
    // face from the crown's centre). The crown's centre and size as seen on the face, from the live camera.
    const reachOut = { cx: 0, cy: 0, sil: 1 };
    function aimFeeler(fe, sc) {
      const tg = fe.tg, a = fe.T;
      fe.inside = false; fe.n = null;
      const cp = stage.cam.pos, kz = cp.z / Math.max(0.2, cp.z - P.z);
      reachOut.cx = cp.x + (P.x - cp.x) * kz; reachOut.cy = cp.y + (P.y - cp.y) * kz; reachOut.sil = CR * sc * kz;
      fe.nrm.set(0, 0, 0);
      if (tg.side === 'room') { a.fromArray(tg.at); a.y = FLOOR + HOOK_UP; fe.nrm.set(0, 1, 0); fe.inside = true; }
      else if (tg.side === 'boards') {
        const fd = kit.fold;
        if (fd) a.set(fd.x1 + HOOK_UP, 0.06, lerp(fd.z0, fd.z1, 0.5)); else a.set(-W2 + HOOK_UP, 0.06, -0.14);
        fe.nrm.set(1, 0, 0);
        fe.inside = true;
      } else {
        const R = reachOut.sil + tg.reach;
        let tx = reachOut.cx + Math.cos(tg.ang) * R, ty = reachOut.cy + Math.sin(tg.ang) * R;
        const fc = kit.face();
        if (fc) { tx = Math.max(fc.x0 + EDGE, Math.min(fc.x1 - EDGE, tx)); ty = Math.max(fc.y0 + EDGE, Math.min(fc.y1 - EDGE, ty)); }
        a.set(tx, ty, Math.max(fRad[FN - 1] + 0.004, HOOK_UP)); fe.nrm.set(0, 0, 1);
        // an open door near its line takes it in, to the far half of that room
        let best = null, bd = 0.9;
        for (const n of kit.neighbours()) {
          if (!n.open) continue;
          const da = Math.abs(Math.atan2(Math.sin(Math.atan2(n.y - reachOut.cy, n.x - reachOut.cx) - tg.ang), Math.cos(Math.atan2(n.y - reachOut.cy, n.x - reachOut.cx) - tg.ang)));
          const inHole = Math.abs(tx - n.x) < n.w / 2 && Math.abs(ty - n.y) < n.h / 2;
          if (inHole || (tg.door && da < bd)) { best = n; bd = inHole ? -1 : da; }
        }
        if (best) { a.set(best.x + 0.2 * (M.hash(tg.j, 73) - 0.5) * best.w, best.y - 0.5 * best.h + HOOK_UP, -0.35 * best.k); fe.nrm.set(0, 1, 0); fe.inside = true; fe.n = best; }
      }
      fe.d.set(a.x - reachOut.cx, a.y - reachOut.cy, 0);
      if (fe.d.lengthSq() < 1e-6) fe.d.set(Math.cos(tg.ang || 0), Math.sin(tg.ang || 0), 0);
      fe.d.normalize();
      fe.side.set(-fe.d.y * fe.sn, fe.d.x * fe.sn, 0);
      planGrowth(fe);
    }

    // ---- How a feeler spreads once it has hold (Robin, 2026-12-06: "explore more and look like horrible
    // growths spreading out"). From where it lands the tip creeps on over the boards, never up into the air,
    // and the flesh is laid down behind it along the way it went: a reach outward, a dead stop, a slow feel
    // round (along the panel's edge where it has come to it), a turn back the other way and a reach somewhere
    // new. Each leg is an even creep, no ease in, then a dead stop. Each of the ten keeps to its own wedge
    // round the crown, so two never cross, and starts, stops and turns at its own times; one in a room feels
    // along its floor, the one on the boards along them. fe.W: legs {x, y, z, at, dur, kind}, each from the
    // last leg's end (the first from where it landed).
    function planGrowth(fe) {
      const W = fe.W, tg = fe.tg, j = tg.j, T = fe.T;
      W.length = 0;
      let tm = fe.at + 0.48 + 0.55 * M.hash(j, 81);
      const end = fe.rel - 0.06;
      let px = T.x, py = T.y, pz = T.z;
      // neighbours take turns: a feeler creeps only in its own half of each SLOT seconds (alternate ones in
      // alternate halves), so while one moves the one beside it is still; a leg longer than its turn stops
      // dead and goes on at its next (the ones in rooms are out of the way, and keep no turns)
      const par = j % 2, S0 = VOLLEY[0] + 0.4;
      const leg = (x, y, z, v, kind, rest) => {
        let dur = Math.hypot(x - px, y - py, z - pz) / v;
        if (dur < 0.05 || tm >= end) return false;
        const X = x, Y = y, Z = z, ax = px, ay = py, az = pz, D = dur;
        let done = 0;
        for (let guard = 0; done < D - 1e-6 && W.length < WP && guard < 64; guard++) {
          const n = Math.floor((tm - S0) / SLOT + 1e-6);
          if (!fe.inside && ((n % 2) + 2) % 2 !== par) { tm = S0 + (n + 1) * SLOT; continue; }
          if (tm >= end) break;
          const piece = Math.min(D - done, S0 + (n + 1) * SLOT - tm, end - tm);
          if (piece < 0.03) { tm = S0 + (n + 1) * SLOT; continue; }
          const k0 = done / D, k1 = (done + piece) / D;
          W.push({ x: ax + (X - ax) * k1, y: ay + (Y - ay) * k1, z: az + (Z - az) * k1, at: tm, dur: piece, kind,
            x0: ax + (X - ax) * k0, y0: ay + (Y - ay) * k0, z0: az + (Z - az) * k0, last: false });
          done += piece; tm += piece;
        }
        if (!W.length) return false;
        const L = W[W.length - 1];
        L.last = true; px = L.x; py = L.y; pz = L.z; tm += rest;
        return true;
      };
      if (fe.inside) {
        // in a room the tip itself goes looking (the curve from the base follows it, no trail): across the
        // floor or up and down the boards, then deeper in or back out, a new way each time
        const n = fe.n, cx = n ? n.x : 0, hw = (n ? n.w / 2 : W2) - 0.18, fd = kit.fold;
        let z0 = tg.side === 'boards' && fd ? Math.min(fd.z0, fd.z1) + 0.06 : -D + 0.16;
        let z1 = tg.side === 'boards' && fd ? Math.max(fd.z0, fd.z1) - 0.06 : -0.12;
        if (n) { z0 = T.z - 0.12; z1 = Math.min(-0.12, T.z + 0.12); }   // a neighbour's room: near where it landed
        let sx = fe.sn;
        for (let k = 0; k < 8 && tm < end; k++) {
          const h1 = M.hash(j * 5 + k, 85), h2 = M.hash(j * 5 + k, 86), h3 = M.hash(j * 5 + k, 87);
          const across = k % 2 === 0, v = across ? 0.3 + 0.12 * h2 : 0.45 + 0.15 * h2, rest = 0.2 + 0.35 * h3;
          if (across) {
            if (tg.side === 'boards') leg(px, Math.max(FLOOR + 0.08, Math.min(H2 - 0.2, py + sx * (0.14 + 0.16 * h1))), pz, v, 'feel', rest);
            else leg(Math.max(cx - hw, Math.min(cx + hw, px + sx * (0.12 + 0.14 * h1))), py, pz, v, 'feel', rest);
            sx = -sx;
          } else {
            const zt = pz + ((k >> 1) % 2 ? 1 : -1) * (0.1 + 0.12 * h1);
            leg(px, py, Math.max(z0, Math.min(z1, zt)), v, 'reach', rest);
          }
        }
        return;
      }
      const cx = reachOut.cx, cy = reachOut.cy, fc = kit.face();
      const a0 = Math.atan2(T.y - cy, T.x - cx);
      let half = 0.24;
      let a = a0, R = Math.hypot(T.x - cx, T.y - cy), dir = fe.sn;
      // the furthest out it can go along angle a: inside the face's edge and clear of every open door
      const at = (aa, RR) => {
        let r = RR;
        const c = Math.cos(aa), sn = Math.sin(aa);
        if (fc) {
          if (c > 1e-4) r = Math.min(r, (fc.x1 - EDGE - cx) / c); else if (c < -1e-4) r = Math.min(r, (fc.x0 + EDGE - cx) / c);
          if (sn > 1e-4) r = Math.min(r, (fc.y1 - EDGE - cy) / sn); else if (sn < -1e-4) r = Math.min(r, (fc.y0 + EDGE - cy) / sn);
        }
        for (let g = 0; g < 40; g++) {
          const x = cx + c * r, y = cy + sn * r;
          let hit = false;
          for (const nb of kit.neighbours()) if (nb.open && Math.abs(x - nb.x) < nb.w / 2 + 0.1 && Math.abs(y - nb.y) < nb.h / 2 + 0.1) hit = true;
          if (!hit) break;
          r -= 0.04;
        }
        return Math.max(r, 0);
      };
      // one that lands against the panel's edge has nowhere further out to go: it feels further along the edge
      if (at(a0, 99) - R < 0.4) half = 0.42;
      for (let k = 0, feel = false; k < 16 && W.length < WP && tm < end; k++, feel = !feel) {
        const h1 = M.hash(j * 11 + k, 82), h2 = M.hash(j * 11 + k, 83), h3 = M.hash(j * 11 + k, 84);
        if (feel) a = Math.max(a0 - half, Math.min(a0 + half, a + dir * half * (0.9 + 0.7 * h2)));
        else a = Math.max(a0 - half, Math.min(a0 + half, a + dir * half * 0.35 * h2));
        const Rn = at(a, R + (feel ? 0.04 : 0.32 + 0.36 * h1));
        // (at the panel's edge it can go no further out: it feels along the edge instead)
        R = Math.min(Rn, Math.max(R, Rn - 0.5));
        const v = feel ? 0.22 + 0.1 * h3 : 0.55 + 0.3 * h3, rest = feel ? 0.15 + 0.25 * h1 : 0.25 + 0.4 * h2;
        leg(cx + Math.cos(a) * R, cy + Math.sin(a) * R, pz, v, feel ? 'feel' : 'reach', rest);
        if (feel) dir = -dir;
      }
    }

    // ---- The script: flight, untying, each unfolding step, the dead stop and every sound cue.
    // (D106, Robin, 2026-12-07: "make the box opening slightly smoother": the fly-out brakes into its stop
    // instead of arriving at full speed, the bow loops draw into the knot over a few frames instead of going in
    // one, and each unfolding step starts and ends at rest with a small overshoot, on the same starts and cues)
    // each creaking step starts LEAD early so its top speed lands on its creak; the thud's panels already hit
    // on theirs; the fly-out runs on past the snap to FLY_END, its top speed between the creak and the snap
    const SOFT = chosen('D106'), OPEN_T = 0.18, LOOP_T = 0.12, CROWN_T = 0.3, LEAD = 0.08, FLY_END = STOP + 0.06;
    const openAt = {};
    const step = (at, ch, v, cue, lead = true) => { openAt[ch] = { at: lead ? at - LEAD : at, v }; return { at, dur: SOFT ? OPEN_T : STEP, how: SOFT ? 'smooth' : 'lunge', set: { [ch]: v }, ...(cue ? { cue } : {}) }; };
    // from rest to rest, about 1% past the pose at nine tenths of the way and settling back by the end
    const openEase = (x) => { x = clamp01(x); return x * x * (3 - 2 * x) + 8 * x * x * (1 - x) * (1 - x) * (x - 0.3); };
    // the fly-out: a slow start that gathers pace, as the jo-ha-kyu did, then a brake into the stop; the small
    // x(1-x)^3 term starts it creeping at once, so it does not sit still for a tenth of a second after the emerge
    const flyEase = (x) => { x = clamp01(x); const u = x * x; return u * u * (3 - 2 * u) + 0.05 * x * (1 - x) ** 3; };
    const chan = (ch, ct) => { const o = SOFT && ct < FOLD && openAt[ch]; return o ? o.v * openEase((ct - o.at) / OPEN_T) : script.get(ch, ct); };
    const script = makeBeats({
      init: { em: 0, fly: 0, tie: 1, l0: 1, l1: 1, lid: 0, w0: 0, w1: 0, w2: 0, w3: 0, a0: 0, a1: 0, a2: 0, a3: 0, b0: 0, b1: 0, b2: 0, b3: 0, crown: 0 },
      beats: [
        { at: 0, dur: EMERGE, how: 'lunge', set: { em: 1 }, cue: ['crumble', { strength: 0.75, bulk: 0.8 }] },
        { at: FLY, dur: STOP - FLY, how: 'jhk', set: { fly: 1 } },
        { at: STOP - 0.1, cue: ['creak', { strength: 0.3, bulk: 0.5 }] },
        { at: STOP, cue: ['snap', { strength: 0.5, bulk: 0.5 }] },
        { at: CUT[0], dur: SOFT ? LOOP_T : 0.02, how: SOFT ? 'smooth' : 'cut', set: { l0: 0 }, cue: ['tick', { strength: 0.3, bulk: 0.1, minor: true }] },
        { at: CUT[1], dur: SOFT ? LOOP_T : 0.02, how: SOFT ? 'smooth' : 'cut', set: { l1: 0 } },
        { at: SLIP, dur: SLIP_T, how: 'smooth', set: { tie: 0 } },
        { at: SLIP + 0.09, cue: ['tick', { strength: 0.3, bulk: 0.2, minor: true }] },
        step(LID, 'lid', 1, ['creak', { strength: 0.4, bulk: 0.3 }]),
        // the walls drop most of the way, nearly together; each second panel swings up; each third panel
        // kicks out and every hinge jerks on to its wrong angle at once
        ...[0, 1, 2, 3].map((i) => step(WALLS + 0.014 * i, `w${i}`, 0.72, i === 0 ? ['creak', { strength: 0.45, bulk: 0.4 }] : null)),
        ...[0, 1, 2, 3].map((i) => step(P2 + 0.014 * ((i * 3) % 4), `a${i}`, 1, i === 0 ? ['creak', { strength: 0.45, bulk: 0.4 }] : null)),
        ...[0, 1, 2, 3].map((i) => step(P3 + 0.014 * ((i * 2) % 4), `b${i}`, 1, i === 0 ? ['thud', { strength: 0.65, bulk: 0.7 }] : null, false)),
        { at: P3, dur: SOFT ? CROWN_T : STEP, how: SOFT ? 'smooth' : 'lunge', set: { crown: 1 } },
        { at: CASCADE, cue: ['wet', { strength: 0.4, bulk: 0.3 }] },
        ...VOLLEY.map((at, v) => ({ at: at + 0.035, cue: [chosen('D28') ? 'wet' : 'snap', { strength: 0.45 + 0.05 * v, bulk: 0.4 }] })),
        // the growths creeping on over the boards, wet
        { at: 3.55, cue: ['wet', { strength: 0.3, bulk: 0.35, minor: true }] },
        { at: 5.25, cue: ['wet', { strength: 0.35, bulk: 0.4, minor: true }] },
        { at: TAP + 0.18, cue: ['tick', { strength: 0.3, bulk: 0.1 }] },
        { at: HOLD, ...(NOFRZ ? {} : { hold: HOLD_T }), cue: ['creak', { strength: 0.25, bulk: 0.4, minor: true }] },
        { at: REL, cue: [chosen('D28') ? 'wet' : 'snap', { strength: 0.5, bulk: 0.5 }] },
        ...[0, 1].map((k) => ({ at: REL + RSTEP * k + 0.125, cue: ['tick', { strength: 0.3, bulk: 0.2, minor: true }] })),
        // the return: the crown folds up smoothly in reverse, the ribbon ties itself round again
        { at: FOLD, dur: 0.3, how: 'smooth', set: { crown: 0, b0: 0, b1: 0, b2: 0, b3: 0 }, cue: ['creak', { strength: 0.3, bulk: 0.3, minor: true }] },
        { at: FOLD + 0.15, dur: 0.3, how: 'smooth', set: { a0: 0, a1: 0, a2: 0, a3: 0 } },
        { at: FOLD + 0.24, dur: 0.28, how: 'smooth', set: { w0: 0, w1: 0, w2: 0, w3: 0 } },
        { at: FOLD + 0.3, dur: 0.22, how: 'smooth', set: { lid: 0 }, cue: ['creak', { strength: 0.3, bulk: 0.3, minor: true }] },
        { at: TIE, dur: TIE_T, how: 'smooth', set: { tie: 1 } },
        { at: TIE + TIE_T + 0.04, dur: SOFT ? LOOP_T : 0.02, how: SOFT ? 'smooth' : 'cut', set: { l0: 1 }, cue: ['tick', { strength: 0.25, bulk: 0.1, minor: true }] },
        { at: TIE + TIE_T + 0.1, dur: SOFT ? LOOP_T : 0.02, how: SOFT ? 'smooth' : 'cut', set: { l1: 1 }, cue: ['tick', { strength: 0.25, bulk: 0.1, minor: true }] },
        { at: HOME, dur: HOME_T, how: 'smooth', set: { fly: 0 }, cue: ['scrape', { strength: 0.5, bulk: 0.6 }] },
      ],
    });
    const clock = M.freeze(script.holds.map(([at, f]) => [at, f, 0]));

    // ---- Waking, replay and sound
    let woke = null, lastWoke = null;
    const aimF = kit.follow({ hold: 0.45, cut: 0.75, rate: 1.0 });
    let prevT = -1, now = 0, replayRun = false, feelCt = -1;
    const heard = [];
    const P = new THREE.Vector3();
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: name === 'crumble' ? v1.set(HOLE.x, HOLE.y, -D) : P });
    }
    const smeared = (x, n) => { if (x <= 0) return 0; if (x >= 1) return 1; const f = x * n, i = Math.floor(f); return Math.min(1, (i + sm((f - i - 0.6) / 0.4)) / n); };

    // scratch
    const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), g = new THREE.Vector3();
    const upW = new THREE.Vector3(), bdZ = new THREE.Vector3(), bdY = new THREE.Vector3();
    const HOV = new THREE.Vector3(0.1, Math.max(FLOOR + H + 0.14, -0.27), -0.62);
    const IN = new THREE.Vector3(HOLE.x, HOLE.y + 0.03, -D - 0.12);
    const OUT = new THREE.Vector3(), Pr = new THREE.Vector3(), Pl = new THREE.Vector3();
    const Q = new THREE.Quaternion(), qUp = new THREE.Quaternion(), qYaw = new THREE.Quaternion(), qT = new THREE.Quaternion();
    const Mb = new THREE.Matrix4(), Mp = new THREE.Matrix4(), Mi = new THREE.Matrix4();
    const toCam = new THREE.Vector3(), upDir = new THREE.Vector3();
    const net = { lid: 0, w: [0, 0, 0, 0], p2: [0, 0, 0, 0], p3: [0, 0, 0, 0] };
    const ZM = new THREE.Matrix4().makeScale(0, 0, 0), eul = new THREE.Euler(), qe = new THREE.Quaternion(), u3 = new THREE.Vector3();
    const camWorld = new THREE.Vector3(0, 0, 10);
    glow.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera && kit.isView(camera)) camera.getWorldPosition(camWorld); };
    boxSkin.onBeforeRender = glow.onBeforeRender;
    const prevBox = new THREE.Vector3(), prevCord = cordPts.map(() => new THREE.Vector3());
    let eyesShown = false, crownK = 0, sNow = 1, outK = 0;

    let probe = {};
    root.userData.probe = () => probe;
    const pv = (p, rr) => [p.x, p.y, p.z, rr];
    const tipW = walls.map(() => new THREE.Vector3());
    const cryTip = [0, 9, 20].map(() => new THREE.Vector3());   // three: a rigid clump, not a limb (motion takes 4+ as one)
    root.userData.parts = [
      { name: 'box', group: 'present', objects: [boxSkin, glow], probe: () => [pv(P, RBOX * sNow * 0.6), ...tipW.map((p) => pv(p, 0.02 * sNow))] },
      { name: 'ribbon', group: 'present', objects: [ribSkin], probe: () => [pv(bands[0].st[0], 0.02 * sNow), pv(bands[0].st[4], 0.02 * sNow), pv(bands[1].st[2], 0.02 * sNow)] },
      { name: 'cord', group: 'present', objects: [fleshSkin], probe: () => cordPts.map((p, i) => pv(p, cordR(i / (NCD - 1)))) },
      ...feelers.map((fe, f) => ({ name: `feeler ${f + 1}`, group: 'present', objects: [fleshSkin],
        probe: () => [0, 3, 6, 9, 12, 14, 15].map((i) => pv(fe.pts[i], fe.shown ? fe.rl[i] : 0)) })),
      ...(eyes ? [...eyes.at(0).parts(root, 'eye 1'), ...eyes.at(NBALL).parts(root, 'panel eye 1')].map((x) => ({ ...x, group: 'present' })) : []),
      ...(cryst ? [{ name: 'crystals', group: 'present', objects: [cryst], probe: () => cryTip.map((p) => pv(p, 0.02 * sNow)) }] : []),
    ];

    // the feelers as drawn, for tools/chains.mjs (pairs of them share a root and split from it as one flesh,
    // a little further out than the solver lets them touch)
    root.userData.chains = () => feelers.filter((fe) => fe.shown).map((fe, f) => ({
      name: `feeler ${feelers.indexOf(fe) + 1}`, collar: [baseC.x, baseC.y, baseC.z, feelCollar.r + 0.06],
      pts: fe.rod.points.map((p, c) => [p.x, p.y, p.z, fe.rod.frameAt(c / 14).r]) }));

    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        // (D122.4: it settles in one ease, not in eight held steps)
        const K = staticPose ? 1 : Math.max(NOFRZ ? sm(s.settle) : smeared(s.settle, 8), fs), live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const t = staticPose ? 0 : s.t, ct = clock(t);
        const sounding = !staticPose && !woke && fs < 0.5 && s.settle < 1;
        now = t;
        if (t < prevT) prevT = -1;
        if (!staticPose && !woke) { if (fs > 0) replayRun = true; else if (t <= s.dt + 1e-6) replayRun = false; }
        const pct = prevT >= 0 ? clock(prevT) : -1;
        const presenting = s.phase === 'present' && !woke && fs === 0;
        stage.view();

        // the rest turns in the shader; while it plays the bones hold the angle it stopped at
        spinning.on = staticPose; spinOn.value = staticPose ? 1 : 0; spinOff = staticPose ? 0 : spinU.value;
        spinning.rate = SPIN * (1 + 2 * (Wk ? Wk.wake : 0));

        // ---- the hole and its plaster: open and settled in the static form and a replay
        const holeT = staticPose || replayRun ? 99 : ct;
        kit.interior?.damage?.set(0, HOLE.x, HOLE.y, holeR(holeT), crackL(holeT));
        for (let j = 0; j < NDB; j++) {
          const c = debris[j], tt = holeT - c.at;
          if (tt < 0) { chunks.setMatrixAt(j, ZM); continue; }
          const y0 = c.p0.y - (FLOOR + c.size * 0.55), tl = (c.v.y + Math.sqrt(c.v.y * c.v.y + 2 * G * y0)) / G, k = Math.min(tt, tl);
          v1.set(c.p0.x + c.v.x * k, c.p0.y + c.v.y * k - 0.5 * G * k * k, c.p0.z + c.v.z * k);
          v1.x = Math.max(-W2 + c.size, Math.min(W2 - c.size, v1.x));
          eul.set(c.spin.x * k, c.spin.y * k, c.spin.z * k, 'XYZ'); qe.setFromEuler(eul);
          chunks.setMatrixAt(j, Mp.compose(v1, qe, u3.setScalar(c.size)));
        }
        chunks.instanceMatrix.needsUpdate = true;

        // ---- where it is, how it is turned and how big: out of the hole, out of the door along the stage's
        // route, growing as it clears the face, and home the same way
        const em = staticPose ? 1 : script.get('em', ct);
        const fly = (SOFT && ct < HOME ? flyEase((ct - FLY) / (FLY_END - FLY)) : script.get('fly', ct)) * live;
        crownK = script.get('crown', ct) * live;
        const breath = live * sm(clamp01((ct - STOP) / 0.4));
        // where it floats: on the line from the door to the viewer, in front of the face by its size
        const SF0 = 3;
        stage.toward(stage.cam.pos.length() - (CR * SF0 + 0.25), OUT);
        stage.safe(OUT, CR * SF0, OUT);
        const fitMax = Math.min(stage.maxScale(OUT, CR), stage.maxScale(OUT, RBOX * 1.3));
        const SF = Math.min(SF0, fitMax) * stage.fitView(OUT, CR);
        // D4 (docs/entities/DECISIONS.md): 3x the whole way, or 3x closed and smaller once the crown opens
        const SFc = chosen('D4') ? SF : Math.min(SF, 1.8);
        Pl.copy(IN).lerp(HOV, em);
        stage.route(fly, Pl, OUT, Pr);
        Pr.x += 0.03 * breath * wave(ct, 2.6, 0.2); Pr.y += 0.025 * breath * wave(ct, 1.9, 0.5); Pr.z += 0.02 * breath * wave(ct, 2.2, 0.1);
        P.copy(Pr).lerp(HOV, staticPose ? 1 : K);
        const sFly = lerp(SF, SFc, sm(clamp01((ct - LID) / 0.6)) * (1 - sm(clamp01((ct - FOLD) / 0.5))));
        let s0 = staticPose ? 1 : lerp(0.62, 1, em);
        // its size follows how far out of the face it is, on a curve that stays under the most it can be there
        // ((z - 0.04) / RBOX, so it always passes the door at a size the door takes) and eases in and out of
        // full size, so the growth never changes pace in one frame
        const z0 = 0.04 + RBOX, z1 = 0.04 + RBOX * sFly * 1.6;
        s0 += (sFly - 1) * sm(clamp01((P.z - z0) / Math.max(0.1, z1 - z0)));
        const sc = lerp(s0 * (1 + 0.015 * breath * wave(ct, 1.3, 0)), 1, staticPose ? 1 : K);
        sNow = sc;
        outK = clamp01(P.z / 0.4);
        // it keeps off the boards and the walls as a whole
        if (P.z < 0.4 && em > 0.999) kit.keepOut(P, RBOX * sc, presenting ? 0.6 : 0);

        // turned: upright and on the angle it rested at in the room; out in front it tips its top towards
        // the viewer so the crown opens at them, and wheels slowly
        toCam.subVectors(stage.cam.pos, P).normalize();
        upDir.set(0, 0.8, 0).addScaledVector(toCam, 0.6).normalize();
        qUp.setFromUnitVectors(YA, upDir);
        const turn = spinOff + 0.6 * sm(fly) + 0.12 * breath * wave(ct, 3.4, 0.3);
        qYaw.setFromAxisAngle(YA, turn);
        qT.copy(qUp).multiply(qYaw);
        Q.setFromAxisAngle(YA, spinOff).slerp(qT, sm(fly));
        // the lean towards the pointer goes as the wake does, so the form it falls asleep in is the static one
        if (Wk) { const wl = sm(clamp01(Wk.wake / 0.35)); Q.premultiply(qa.setFromEuler(eul.set(-0.3 * Wk.pitch * wl, 0.7 * Wk.yaw * wl, 0, 'YXZ'))); }
        bb.position.copy(P); bb.quaternion.copy(Q); bb.scale.setScalar(sc);
        spinAt.value.copy(P);

        // ---- the net, step by step
        net.lid = chan('lid', ct) * live;
        for (let i = 0; i < 4; i++) {
          const c = crownK;
          net.w[i] = lerp(chan(`w${i}`, ct), 1, c) * live;
          net.p2[i] = chan(`a${i}`, ct) * live;
          net.p3[i] = chan(`b${i}`, ct) * live;
        }
        poseNet(net, breath * wave(ct, 1.1, 0) * crownK);
        boxRig.update(0);
        bb.updateMatrix(); Mb.copy(bb.matrix);
        for (let i = 0; i < 4; i++) {
          const W = walls[i];
          Mp.copy(Mb).multiply(W.w.matrix).multiply(W.p2.matrix).multiply(W.p3.matrix);
          tipW[i].set(0, 0.72 * A, 0).applyMatrix4(Mp);
        }
        const open = clamp01(net.lid);
        glow.visible = open > 0.01 && !CRYST;
        if (glow.visible) { glow.position.copy(P); glow.scale.setScalar(sc * (0.6 + 0.6 * crownK + 0.08 * breath * wave(ct, 0.9, 0.3)) * open); }

        // ---- the cord: from deep in the hole to the middle of the base, sagging, on springs
        cordKnot[0].set(HOLE.x, HOLE.y - 0.02, -D - 0.25);
        cordKnot[1].set(HOLE.x, HOLE.y - 0.03, -D + 0.04);
        cordKnot[4].set(0, -H - TH, 0).applyMatrix4(Mb);
        cordKnot[3].set(0, -H - TH - 0.12, -0.02).applyMatrix4(Mb);
        // once the present is out, the cord leaves the room low through the mouth of the opening
        v1.lerpVectors(cordKnot[1], cordKnot[3], 0.5); v1.y -= 0.08;
        v2.set(Math.max(-W2 + 0.3, Math.min(W2 - 0.3, cordKnot[3].x * 0.4)), Math.max(FLOOR + 0.12, Math.min(-0.15, cordKnot[3].y)), -0.1);
        cordKnot[2].copy(v1).lerp(v2, clamp01((cordKnot[4].z + 0.1) / 0.5));
        cordKnot[2].x += 0.03 * breath * wave(ct, 2.4, 0.4); cordKnot[2].y += 0.02 * breath * wave(ct, 1.7, 0.1);
        for (let i = 0; i < NCD; i++) cordCurve.getPoint(i / (NCD - 1), cordGoal[i]);
        const cordFn = (tt, gg) => { for (let i = 0; i < NCD; i++) { gg[i * 3] = cordGoal[i].x; gg[i * 3 + 1] = cordGoal[i].y; gg[i * 3 + 2] = cordGoal[i].z; } };
        const xs = staticPose || woke ? cordSp.rest(ct, cordFn) : cordSp.advance(ct, cordFn);
        for (let i = 0; i < NCD; i++) cordPts[i].set(xs[i * 3], xs[i * 3 + 1], xs[i * 3 + 2]);
        cordPts[0].copy(cordGoal[0]); cordPts[1].copy(cordGoal[1]); cordPts[NCD - 1].copy(cordGoal[NCD - 1]);
        followLeader(cordPts, (i) => cordGoal[i].distanceTo(cordGoal[i - 1]) * 1.08 + 1e-4, NCD - 1);
        kit.keepOutChain(cordPts, cordRad, NCD - 1, { from: 2, press: presenting ? 0.4 * live : 0 });
        for (let i = 2; i < NCD - 1; i++) {
          v1.set(xs[i * 3], xs[i * 3 + 1], xs[i * 3 + 2]);
          if (v1.distanceToSquared(cordPts[i]) > 1e-12) {
            cordSp.x[i * 3] = cordPts[i].x; cordSp.x[i * 3 + 1] = cordPts[i].y; cordSp.x[i * 3 + 2] = cordPts[i].z;
            cordSp.v[i * 3] = cordSp.v[i * 3 + 1] = cordSp.v[i * 3 + 2] = 0;
          }
        }
        cordRod.set(cordPts);

        // ---- the ribbon: tied round the box, or slid off and hanging in a loose loop round the cord
        const tie = staticPose ? 1 : lerp(script.get('tie', ct), 1, K);
        const C = cordPts[NCD - 3], Tc = v3.subVectors(cordPts[NCD - 2], cordPts[NCD - 4]).normalize();
        const e1 = v1.crossVectors(Tc, YA); if (e1.lengthSq() < 1e-6) e1.set(1, 0, 0); e1.normalize();
        const e2 = v2.crossVectors(e1, Tc).normalize();
        for (const bd of bands) {
          const ax = g.copy(bd.across).applyQuaternion(Q);
          for (let j = 0; j < 9; j++) {
            const st = bd.st[j];
            st.copy(bd.local[j]).applyMatrix4(Mb);
            const k = sm(clamp01(((1 - tie) * 1.4) - 0.4 * Math.abs(Math.sin(Math.PI * j / 8))));
            if (k > 0) {
              const phi = (j / 8) * Math.PI * 2 + bd.ph, R = 0.1 * sc;
              u3.copy(C).addScaledVector(e1, Math.cos(phi) * R).addScaledVector(e2, Math.sin(phi) * R);
              u3.y -= R * (0.7 + 0.5 * Math.sin(phi + 0.4)) + 0.02 * live * wave(ct, 1.6, bd.ph + j * 0.05);
              // sliding off, it lifts away from the box rather than through it
              st.lerp(u3, k).addScaledVector(g.subVectors(st, P).normalize(), 0.06 * sc * Math.sin(Math.PI * k));
              g.copy(bd.across).applyQuaternion(Q);
            }
            if (j < 8) bd.acr[j].copy(ax).lerp(Tc, k).normalize();
          }
          bd.bl.set(bd.st, bd.acr, () => sc);
        }
        // the knot rides the top of the first band; the loops are cut and tied back; the tails hang from it
        const kTop = sm(clamp01((1 - tie) * 1.4));
        knotB.position.set(0, TOP + 0.012, 0).applyMatrix4(Mb).lerp(bands[0].st[0], kTop);
        knotB.quaternion.copy(Q); knotB.scale.setScalar(sc);
        const lift = Wk ? 0.5 * Wk.wake : 0;
        for (const L of loops) {
          const on = (L.sd < 0 ? script.get('l0', ct) : script.get('l1', ct)) * (1 - kTop);
          const shown = staticPose ? 1 : lerp(on, 1, K);
          L.b.position.copy(knotB.position);
          L.b.quaternion.copy(Q).multiply(qa.setFromAxisAngle(ZA, L.sd * (0.45 + lift) + 0.05 * breath * wave(ct, 0.8, L.sd)));
          L.b.scale.setScalar(sc * Math.max(1e-4, shown));
        }
        for (const tl of tails) {
          for (let j = 0; j < 4; j++) {
            const st = tl.st[j];
            st.copy(tl.local[j]).applyMatrix4(Mb);
            if (kTop > 0) {
              u3.copy(knotB.position); u3.x += tl.sd * 0.018 * j * sc; u3.y -= 0.055 * j * sc;
              u3.z += 0.02 * j * sc * live * wave(ct, 1.3, tl.sd * 0.2 + j * 0.1);
              st.lerp(u3, kTop);
            }
            if (j < 3) tl.acr[j].copy(XA).applyQuaternion(Q);
          }
          tl.bl.set(tl.st, tl.acr, () => sc);
        }
        ribRig.update(0);

        // ---- the eyes: grown as the box opens, opening in a cascade, glancing about, then all on the viewer
        filmT.value = staticPose ? 0 : ct;
        if (CRYST) {
          // the crystals: each grows up out of the floor in its turn as the box opens, a slow ease, and draws
          // back down before the walls fold over it
          crystT.value = ct;
          const gK = staticPose ? 0 : clamp01(open * 1.5) * live * (1 - sm(clamp01((ct - FOLD + 0.12) / 0.3)));
          if (gK > 0.002) {
            cryShown = true;
            for (let i = 0; i < crySpec.length; i++) {
              const c = crySpec[i], g = gK * sm(clamp01((ct - c.t0) / 0.45));
              if (g < 0.01) { cryst.setMatrixAt(i, ZM); continue; }
              const wv = 1 + 0.04 * breath * wave(ct, 1.7, i * 0.11);
              Mi.compose(c.at, c.q, u3.set(c.w * wv * (0.4 + 0.6 * g), c.h * g, c.w * wv * (0.4 + 0.6 * g)));
              cryst.setMatrixAt(i, Mp.multiplyMatrices(Mb, Mi));
            }
            cryst.instanceMatrix.needsUpdate = true;
          } else if (cryShown) {
            for (let i = 0; i < crySpec.length; i++) cryst.setMatrixAt(i, ZM);
            cryst.instanceMatrix.needsUpdate = true;
            cryShown = false;
          }
          [0, 9, 20].forEach((i, k) => { const c = crySpec[i]; cryTip[k].set(0, c.h * gK * sm(clamp01((ct - c.t0) / 0.45)), 0).applyQuaternion(c.q).add(c.at).applyMatrix4(Mb); });
        }
        const eyeK = staticPose || CRYST ? 0 : clamp01(open * 1.5) * live;
        if (eyeK > 0.002) {
          eyesShown = true;
          const lock = sm(clamp01((ct - LOCK) / 0.06));
          const shutK = sm(clamp01((ct - FOLD + 0.08) / 0.12));
          const RB = lerp(0.05, 0.095, crownK), yc = lerp(-0.02, 0.05, crownK);
          for (let i = 0; i < NE; i++) {
            const es = eyeSpec[i], h = eyes.at(i);
            let grow;
            if (es.ball) {
              grow = eyeK * (0.55 + 0.45 * crownK);
              v1.copy(es.dir).multiplyScalar(RB); v1.y += yc;
              v1.applyMatrix4(Mb);
              qb.copy(Q).multiply(es.q);
            } else {
              const W = walls[es.wall];
              grow = clamp01(net.p2[es.wall] * 1.2 - 0.2) * live;
              Mp.copy(Mb).multiply(W.w.matrix).multiply(W.p2.matrix);
              v1.copy(es.at).applyMatrix4(Mp);
              Mp.decompose(v2, qb, u3); qb.multiply(es.q);
            }
            if (grow < 0.01) { h.hide(); continue; }
            h.place(v1, qb, es.size * sc * grow);
            const lidK = sm(clamp01((ct - es.open) / 0.12)) * (1 - shutK);
            h.setLids(lidK * (0.85 + 0.1 * breath * wave(ct, 2.2, i * 0.13)));
            h.setPupil(lerp(0.5, 0.1, lock));
            if (lock > 0) {
              h.aim(camWorld, ct, { micro: 1 });
            } else {
              const kk = Math.floor(ct / 0.23 + M.hash(i, 61)), f = M.ease.lunge((ct / 0.23 + M.hash(i, 61) - kk) / 0.25);
              h.setGaze(lerp(0.9 * (M.hash(kk - 1, i) - 0.5), 0.9 * (M.hash(kk, i) - 0.5), f), lerp(0.6 * (M.hash(kk - 1, i + 40) - 0.5), 0.6 * (M.hash(kk, i + 40) - 0.5), f));
            }
          }
        } else if (eyesShown) {
          for (let i = 0; i < NE; i++) eyes.at(i).hide();
          eyesShown = false;
        }

        // ---- the feelers: slapped out in three volleys from round the base, each tip leading, sticking where
        // it lands; they flex as it breathes, one taps, then all let go and whip back in steps
        let anyShown = false;
        const through = [];
        for (const n of kit.neighbours()) if (n.open) through.push(n);
        // a feeler's reach at time x: slapped out in 0.07 s, a small overshoot, held; let go in a jerk, then
        // whipped back in held steps
        // (drawn back at an even pace, the long growths too, and in before the box flies home; the ones let go
        // second are pulled in a little faster to catch up)
        const wd = (u) => 0.35 * sm(u) + 0.65 * u;
        // (D28: the same reach thrown out softly over a third of a second and settled, and let go with an
        // easing in rather than a jerk)
        const outF = (x) => sm(Math.sqrt(clamp01(x)));
        const inF = (u) => (u < 0.12 ? 1.1364 * u * u / 0.24 : u < 0.88 ? 1.1364 * (u - 0.06) : 1 - 1.1364 * (1 - u) * (1 - u) / 0.24);
        const reachAt = (fe, x) => {
          let e = 0;
          const tt = x - fe.at;
          if (FLUID) {
            if (tt > 0) e = tt < 0.32 ? 1.05 * outF(tt / 0.32) : tt < 0.72 ? 1 + 0.05 * (1 - sm((tt - 0.32) / 0.4)) : 1;
            // (the two long ones inside take turns: the boards' one is drawn in quickly, the room's one after it)
            const tr = x - fe.rel, dur = fe.tg.j >= OUTER ? (fe.tg.j === OUTER ? 0.75 : 0.6) : 0.24 + fe.wdT;
            if (tr > 0) e = Math.max(0, 1 - inF(clamp01(tr / dur)));
            return e;
          }
          if (tt > 0) e = tt < 0.07 ? 1.06 * M.ease.lunge(tt / 0.07) : tt < 0.25 ? 1 + 0.06 * (1 - sm((tt - 0.07) / 0.18)) : 1;
          const tr = x - fe.rel;
          if (tr > 0) e = tr < 0.04 ? lerp(1, 0.82, M.ease.lunge(tr / 0.04)) : 0.82 * (1 - wd(clamp01((tr - 0.04) / fe.wdT)));
          return e;
        };
        // the body behind the tip: thrown most of the way with it, then laid down along its curve over a
        // third of a second, so the slap stops at the tip and the rest settles after it
        const bodyAt = (fe, x) => {
          const tt = x - fe.at;
          if (tt <= 0 || x > fe.rel) return reachAt(fe, x);
          if (FLUID) return tt < 0.32 ? 0.86 * outF(tt / 0.32) : 0.86 + 0.14 * sm(clamp01((tt - 0.32) / 0.4));
          return tt < 0.07 ? 0.86 * M.ease.lunge(tt / 0.07) : 0.86 + 0.14 * sm(clamp01((tt - 0.07) / 0.35));
        };
        const LEAD = 0.1;   // the tip leads: the root end's reach is this much behind it
        baseC.set(0, FLUID ? -H + 0.004 : -H - TH, 0).applyMatrix4(Mb);
        upW.set(0, 1, 0).applyQuaternion(Q);
        feelCollar.r = 1.1 * H * sc + 0.06;
        let nbud = 0, nbl = 0;
        // while the clock is held nothing is recomputed: solving again from the last solution would creep
        const feelSame = presenting && ct === feelCt;
        feelCt = presenting ? ct : -1;
        for (let f = 0; f < NF; f++) {
          const fe = feelers[f];
          if (feelSame) { if (fe.shown) anyShown = true; continue; }
          let e = 0;
          if (!staticPose && !woke) e = reachAt(fe, ct) * live;
          fe.e = e;
          const show = e > 0.01;
          fe.girth = show ? Math.min(1, e * 3) : 0;
          fe.chain.on = show;
          if (!show) {
            if (fe.shown) { for (const p of fe.pts) p.set(0, -H - TH, 0).applyMatrix4(Mb); fe.rod.set(fe.pts, { girth: () => 0 }); fe.hook.scale.setScalar(1e-4); fe.shown = false; fe.gripped = false; }
            fe.chain.on = false;
            continue;
          }
          anyShown = true;
          if (!fe.shown || ct < fe.at + 0.02) aimFeeler(fe, sc);
          const outer = fe.tg.side === 'face', spread = outer && !fe.inside;   // spread: it grows over the boards
          // the root on the base's rim, on the side its target lies
          v1.subVectors(fe.T, P).applyQuaternion(qa.copy(Q).invert());
          const ang = Math.atan2(v1.z, v1.x);
          const B = fe.B, hold = sm(clamp01((ct - fe.at - 0.25) / 0.3)) * live;
          // (D28: on the floor inside, where it can be seen to come from, and up out of the box from there)
          B[0].set(Math.cos(ang) * 0.8 * H, FLUID ? -H + 0.004 : -H - TH, Math.sin(ang) * 0.8 * H).applyMatrix4(Mb);
          B[3].copy(fe.T);
          if (outer) {
            // out past the crown's edge, swung to one side, then over and down onto the face: a hook
            const Rc = CR * sc * 1.05;
            B[1].copy(P).addScaledVector(fe.d, Rc).addScaledVector(fe.side, 0.3 * sc);
            if (FLUID) B[1].addScaledVector(upW, 0.3 * sc); else B[1].z = P.z - 0.15 * sc;
            B[2].copy(fe.T).addScaledVector(fe.d, 0.45).addScaledVector(fe.side, -0.2); B[2].z = Math.max(fe.T.z, 0) + 0.7;
          } else {
            B[1].subVectors(B[0], P).normalize().multiplyScalar(0.45 * sc).add(B[0]);
            if (FLUID) B[1].addScaledVector(upW, 0.3 * sc); else B[1].z -= 0.25 * sc;
            B[2].copy(fe.T); B[2].z = Math.max(fe.T.z, 0) + 0.45;
          }
          // the way it has gone: the throw from the crown's base onto the boards (a curve), then the legs it has
          // crept since, to where the tip is now; A is how much flesh is on the move behind the tip (a creep
          // swells it, a stop lets the swelling down into a knot)
          const tc = Math.min(ct, fe.rel), Wl = fe.W;
          let nLeg = 0, A = 0;
          gTip.copy(fe.T);
          for (const L of Wl) {
            if (tc <= L.at) break;
            // (D122.4: each leg eases off and on again rather than creeping evenly into a dead stop)
            const u = NOFRZ ? sm(clamp01((tc - L.at) / L.dur)) : Math.min(1, (tc - L.at) / L.dur);
            gTip.set(L.x0 + (L.x - L.x0) * u, L.y0 + (L.y - L.y0) * u, L.z0 + (L.z - L.z0) * u);
            nLeg++;
            A = Math.max(A, Math.min(sm(clamp01((tc - L.at) / 0.25)), 1 - sm(clamp01((tc - L.at - L.dur) / 0.45))));
          }
          A *= live * (1 - sm(clamp01((ct - fe.rel) / 0.12)));
          if (!spread && nLeg) { v3.subVectors(gTip, fe.T); B[2].add(v3); B[3].copy(gTip); nLeg = 0; }
          B[1].x += 0.1 * hold * wave(ct, fe.per, fe.ph); B[1].y += 0.1 * hold * wave(ct, fe.per * 1.3, fe.ph2);
          B[2].z += 0.06 * hold * wave(ct, fe.per * 0.7, fe.ph2);
          if (fe.inside) {
            const cx = fe.n ? fe.n.x : 0, cy = fe.n ? fe.n.y : 0, hw = (fe.n ? fe.n.w / 2 : W2) - 0.15, hh = (fe.n ? fe.n.h / 2 : H2) - 0.15;
            B[2].x = Math.max(cx - hw, Math.min(cx + hw, B[2].x)); B[2].y = Math.max(cy - hh, Math.min(cy + hh, B[2].y));
          }
          // the tap: the sill's feeler lifts off and slaps down again
          let tap = 0;
          if (f === 3) tap = (ct < TAP + 0.15 ? sm(clamp01((ct - TAP) / 0.15)) : 1 - M.ease.strike(clamp01((ct - TAP - 0.15) / 0.05))) * live;

          let np = 0;
          for (let q = 0; q < NBZ; q++) {
            const u = q / (NBZ - 1), k1 = 1 - u;
            pathP[np++].set(0, 0, 0).addScaledVector(B[0], k1 * k1 * k1).addScaledVector(B[1], 3 * k1 * k1 * u)
              .addScaledVector(B[2], 3 * k1 * u * u).addScaledVector(B[3], u * u * u);
          }
          for (let q = 0; q < nLeg - 1; q++) pathP[np++].set(Wl[q].x, Wl[q].y, Wl[q].z);
          if (nLeg) pathP[np++].copy(gTip);
          pathS[0] = 0;
          for (let q = 1; q < np; q++) pathS[q] = pathS[q - 1] + pathP[q].distanceTo(pathP[q - 1]);
          const Lbez = pathS[NBZ - 1], Ltot = pathS[np - 1];
          // how far along it each point lies: the tip leads, the thick end catches up; all of them spread out
          // along it as it grows, so the flesh moves out with the tip
          const eT = e, base = !staticPose && !woke ? live : 0;
          for (let i = FN - 1; i >= 0; i--) {
            const k = i / (FN - 1), ei = i === FN - 1 ? eT : bodyAt(fe, ct - LEAD * (1 - k)) * base;
            // never bunched behind the tip: no link more than twice its share of the curve, so the rod's
            // curve through the points stays on the path (a long last link bows through the face)
            fe.us[i] = i === FN - 1 ? k * ei : Math.max(fe.us[i + 1] - 2 / (FN - 1), Math.min(k * ei, fe.us[i + 1] - 0.004 / (FN - 1)));
          }
          // thicker the longer it has hold; a swelling rides behind the tip while it creeps, the root giving
          // up a little of its girth to it
          const gBase = 0.85 + (spread ? 0.55 * sm(clamp01((ct - fe.at - 0.5) / 3.5)) * live : 0);
          const sTip = Math.max(0, Math.min(1, fe.us[FN - 1])) * Ltot, sB = sTip - 0.14;
          const reachK = 1 - hold, snake = (0.16 * reachK + 0.04) * sc / 3;
          for (let i = 0; i < FN; i++) {
            const k = i / (FN - 1), si = Math.max(0, Math.min(1, fe.us[i])) * Ltot;
            fe.s[i] = si;
            // never past the path's end: beyond it the curve runs on into the face, and keepOut would take a
            // point behind the face for one in the opening and throw it there
            let q = 1;
            while (q < np - 1 && pathS[q] < si) q++;
            const span = pathS[q] - pathS[q - 1], f01 = span > 1e-9 ? clamp01((si - pathS[q - 1]) / span) : 0;
            fe.goal[i].copy(pathP[q - 1]).lerp(pathP[q], f01);
            const ub = Lbez > 1e-6 ? Math.min(1, si / Lbez) : 1;
            const w = Math.sin(Math.PI * Math.min(1, ub * 1.15)) * Math.sin(Math.PI * 2 * (1.4 * ub - ct / fe.per) + fe.ph * 6.28);
            fe.goal[i].addScaledVector(fe.side, snake * w);
            if (tap > 0) fe.goal[i].z += 0.14 * tap * Math.pow(k, 2);
            // (the root stays as it came out: the feelers leave the box side by side)
            fe.gm[i] = (0.85 + (gBase - 0.85) * sm(clamp01((k - 0.1) / 0.2))) * (1 + 0.65 * A * Math.exp(-(((si - sB) / 0.1) ** 2))) * (1 - 0.1 * A * (1 - k));
            fe.rl[i] = fR(k) * fe.gm[i] * fe.girth;
            fe.rk[i] = fe.rl[i] + 0.006;
            // on the boards the flesh lies on them, only the tip held up off them by its hook
            if (spread && i < FN - 1 && si > Lbez + 0.02) {
              const close = sm(clamp01(1 - (sTip - si) / 0.22));
              fe.goal[i].z = lerp(fe.rl[i] + 0.008, fe.T.z, close) + (tap > 0 ? 0.14 * tap * k * k : 0);
            }
          }
          // whipped back in, an outer feeler coils up across the face, tighter towards the tip, a step at a
          // time with the reach (about the face's normal, so no point moves nearer the face than it was), and
          // uncoiling again as the last of it goes in, so the loop never collapses at once
          // (D107: one gone into a neighbour's room draws straight back out of it, uncoiled: coiling, its points
          // were swung behind the face beside the opening)
          const coil = outer && ct > fe.rel && !(SAFE && fe.inside) ? 3.6 * fe.sn * sm(clamp01((ct - fe.rel) / 0.2)) * sm(clamp01((e - 0.04) / 0.3)) * live : 0;
          if (coil !== 0) {
            let turn = 0;
            v2.copy(fe.goal[0]);   // the previous point as it was before the coil
            for (let i = 1; i < FN; i++) {
              turn += coil * Math.pow(i / (FN - 1), 1.5) * 2.5 / FN;
              v3.subVectors(fe.goal[i], v2).applyQuaternion(qa.setFromAxisAngle(ZA, turn));
              v2.copy(fe.goal[i]);
              fe.goal[i].copy(fe.goal[i - 1]).add(v3);
            }
          }
          const fn = (tt, gg) => { for (let i = 0; i < FN; i++) { gg[i * 3] = fe.goal[i].x; gg[i * 3 + 1] = fe.goal[i].y; gg[i * 3 + 2] = fe.goal[i].z; } };
          const fx = !fe.shown ? fe.sp.rest(ct, fn) : fe.sp.advance(ct, fn);
          fe.fx = fx;
          for (let i = 0; i < FN; i++) fe.pts[i].set(fx[i * 3], fx[i * 3 + 1], fx[i * 3 + 2]);
          fe.pts[0].copy(fe.goal[0]);
          fe.grip = e >= 0.999 && ct < fe.rel && tap === 0 && (!FLUID || ct - fe.at > 0.72);
          fe.gk = FLUID ? sm(clamp01((ct - fe.at - 0.72) / 0.25)) : 1;   // (D28: the hold taken up, not jumped to)
          if (fe.grip) fe.pts[FN - 1].lerp(fe.goal[FN - 1], fe.gk);
          fe.tap = tap; fe.nLeg = nLeg; fe.np = np; fe.trail = Ltot - Lbez;
          fe.uBez = Ltot > 1e-6 ? Lbez / Ltot : 1; fe.spreadK = spread ? live * (1 - sm(clamp01((ct - fe.rel) / 0.15))) : 0;
          // the knots where it stopped and went on (not where the tip is), and a bud beside each; drawn back in
          // with it as the tip passes them on its way home
          if (spread) for (let q = 0; q < nLeg - 1 && nbud < NBUD - 1; q++) {
            if (!Wl[q].last) continue;
            const L = Wl[q], grow = sm(clamp01((tc - L.at - L.dur) / 0.5)), back = clamp01((sTip - pathS[NBZ + q] + 0.02) / 0.08);
            const rK = (0.075 + 0.04 * M.hash(f * 13 + q, 88)) * grow * back * fe.girth * (0.85 + 0.15 * gBase);
            if (rK < 1e-3) continue;
            v2.set(L.x - Wl[q > 0 ? q - 1 : q].x0, L.y - Wl[q > 0 ? q - 1 : q].y0, 0).normalize();
            // (D28: a swelling of the feeler itself, drawn out along it and lower, not a bead threaded on it)
            v1.set(L.x, L.y, (FLUID ? 0.4 : 0.55) * rK + 0.006);
            qe.setFromAxisAngle(ZA, FLUID ? Math.atan2(v2.y, v2.x) : 6.28 * M.hash(f * 13 + q, 89));
            buds.setMatrixAt(nbud++, Mp.compose(v1, qe, FLUID ? u3.set(2.1 * rK, 0.8 * rK, 0.75 * rK) : u3.setScalar(rK)));
            const sd = q % 2 ? 1 : -1, rS = rK * (0.45 + 0.2 * M.hash(f * 13 + q, 90));
            v1.set(L.x - v2.y * sd * (rK + rS * 0.7), L.y + v2.x * sd * (rK + rS * 0.7), 0.55 * rS + 0.006);
            qe.setFromAxisAngle(ZA, 6.28 * M.hash(f * 13 + q, 91));
            buds.setMatrixAt(nbud++, Mp.compose(v1, qe, u3.setScalar(rS)));
          }
          // and budding all along the way it has crept, either side of it, as the flesh thickens behind the tip
          if (spread && np > NBZ) for (let q = 1; nbud < NBUD && Lbez + 0.2 * q < sTip - 0.16; q++) {
            const sq = Lbez + 0.2 * q - 0.05 * M.hash(f * 17 + q, 92);
            let m = NBZ;
            while (m < np - 1 && pathS[m] < sq) m++;
            const span = pathS[m] - pathS[m - 1], f01 = span > 1e-9 ? clamp01((sq - pathS[m - 1]) / span) : 0;
            v1.copy(pathP[m - 1]).lerp(pathP[m], f01);
            v2.subVectors(pathP[m], pathP[m - 1]); v2.z = 0; v2.normalize();
            const grow = clamp01((sTip - 0.16 - sq) / 0.25), sd = q % 2 ? 1 : -1;
            const rB = (0.03 + 0.03 * M.hash(f * 17 + q, 93)) * sm(grow) * fe.girth, off = 0.035 * gBase * (0.4 + 0.6 * M.hash(f * 17 + q, 94));
            if (rB < 1e-3) continue;
            v1.set(v1.x - v2.y * sd * off, v1.y + v2.x * sd * off, 0.55 * rB + 0.006);
            qe.setFromAxisAngle(ZA, FLUID ? Math.atan2(v2.y, v2.x) : 6.28 * M.hash(f * 17 + q, 95));
            buds.setMatrixAt(nbud++, Mp.compose(v1, qe, FLUID ? u3.set(1.6 * rB, 0.9 * rB, 0.9 * rB) : u3.setScalar(rB)));
          }
        }

        // the feelers keep out of each other and the cord, bending round where they meet (makeChains); where
        // they leave the base together is the base's
        if (anyShown && !feelSame) feelSet.solve(ct, (ch, c, p) => { if (ch.fe && c > 0) { if (SAFE) keepOutF(p, ch.fe.rk[c], 0, through.length ? through : null); else kit.keepOut(p, ch.fe.rk[c], 0); } });
        for (let f = 0; f < NF; f++) {
          const fe = feelers[f];
          if (!fe.chain.on) continue;
          if (feelSame) { if (fe.grip && fe.tg.side === 'boards') kit.touch(fe.pts[FN - 1], 0.25 + 0.1 * wave(ct, 0.7, fe.ph)); continue; }
          if (fe.grip) fe.pts[FN - 1].lerp(fe.goal[FN - 1], fe.gk);
          if (SAFE) keepChain(fe.pts, fe.rk, FN, presenting && fe.tg.side === 'boards' ? 0.6 : 0, through.length ? through : null, fe.grip);
          else kit.keepOutChain(fe.pts, fe.rk, FN, { from: 1, passes: 2, press: presenting && fe.tg.side === 'boards' ? 0.6 : 0, through: through.length ? through : null });
          const grip = fe.grip;
          // where a hook lands: the boards give under it, the room's things are knocked
          if (presenting && grip && !fe.gripped) {
            if (fe.tg.side === 'boards') kit.touch(fe.pts[FN - 1], 0.7);
            else if (fe.tg.side === 'room' && kit.interior) kit.interior.touch(fe.pts[FN - 1], 0.6, 0.1);
          } else if (presenting && grip && fe.tg.side === 'boards') kit.touch(fe.pts[FN - 1], 0.25 + 0.1 * wave(ct, 0.7, fe.ph));
          fe.gripped = grip;
          const fx = fe.fx;
          for (let i = 1; i < FN; i++) {
            v1.set(fx[i * 3], fx[i * 3 + 1], fx[i * 3 + 2]);
            if (v1.distanceToSquared(fe.pts[i]) > 1e-12) { fe.sp.x[i * 3] = fe.pts[i].x; fe.sp.x[i * 3 + 1] = fe.pts[i].y; fe.sp.x[i * 3 + 2] = fe.pts[i].z; fe.sp.v[i * 3] = fe.sp.v[i * 3 + 1] = fe.sp.v[i * 3 + 2] = 0; }
          }
          const gm = fe.gm, gth = fe.girth;
          fe.rod.set(fe.pts, { girth: (u) => { const x = u * (FN - 1), i0 = Math.min(FN - 2, Math.floor(x)); return gth * lerp(gm[i0], gm[i0 + 1], x - i0); } });
          // growths bud out of the flesh from the root outwards while it holds on, on its upper side, and go
          // back in as it lets go
          if (fe.spreadK > 0) {
            const front = sm(clamp01((ct - fe.at - 0.4) / 3.2)) * fe.uBez * 0.85;
            for (let q = 0; q < 11 && nbud < NBUD; q++) {
              const uq = 0.1 + 0.075 * q + 0.03 * M.hash(f * 19 + q, 96);
              if (uq > front) break;
              const fr = fe.rod.frameAt(uq), h = M.hash(f * 19 + q, 97);
              const rB = (0.05 + 0.07 * h) * sm(clamp01((front - uq) / 0.12)) * fe.spreadK * gth;
              if (rB < 1e-3) continue;
              v2.crossVectors(fr.t, fr.x);
              const an = (q % 2 ? 1 : -1) * (0.5 + 0.9 * M.hash(f * 19 + q, 98));
              v1.copy(fr.x).multiplyScalar(Math.cos(an)).addScaledVector(v2, Math.sin(an));
              if (v1.z < 0) v1.z = -v1.z;
              if (FLUID) {
                // (D28: drawn out along the feeler and set into it, so the flesh swells rather than wears a bead)
                // centred near the axis and only a little wider than the feeler there, so the feeler goes into it
                // and comes out of its far end, thickening and thinning again
                // (every other one, so there is bare feeler between them)
                const gB = clamp01(rB / 0.12);
                if (q % 2 || gB < 0.06) continue;
                bdZ.copy(v1).addScaledVector(fr.t, -v1.dot(fr.t)).normalize(); bdY.crossVectors(bdZ, fr.t);
                v1.multiplyScalar(fr.r * 0.3 * gB).add(fr.p);
                const ac = fr.r * (0.95 + 0.5 * gB);
                Mp.makeBasis(fr.t, bdY, bdZ).scale(u3.set(fr.r * (1.6 + 1.6 * gB), ac, ac / 0.55)).setPosition(v1);
                buds.setMatrixAt(nbud++, Mp);
                if (BUBBLY) nbl = bubbles(fe, f, q, fr, gB, ac, bdZ, bdY, nbl, ct, through.length ? through : null);
                continue;
              }
              v1.multiplyScalar(fr.r * 0.85).add(fr.p);
              qe.setFromAxisAngle(ZA, 6.28 * M.hash(f * 19 + q, 99));
              buds.setMatrixAt(nbud++, Mp.compose(v1, qe, u3.setScalar(rB)));
            }
          }
          // the hook on the tip, along the last link
          fe.hook.position.copy(fe.pts[FN - 1]);
          // along the last link, laid flat on what it grips as it nears it (claws splayed on the surface,
          // never driven into it)
          hy.subVectors(fe.pts[FN - 1], fe.pts[FN - 2]).normalize();
          const flat = fe.nrm.lengthSq() > 0 ? sm(clamp01(1 - (v1.subVectors(fe.pts[FN - 1], fe.T).dot(fe.nrm) - 0.05) / 0.3)) : 0;
          if (flat > 0) {
            hx.copy(hy).addScaledVector(fe.nrm, -hy.dot(fe.nrm));
            if (hx.lengthSq() < 1e-6) hx.copy(fe.d);
            hy.lerp(hx.normalize(), flat).normalize();
            hx.crossVectors(hy, fe.nrm);
            if (hx.lengthSq() > 1e-6) {
              hx.normalize(); v1.crossVectors(hx, hy);
              fe.hook.quaternion.setFromRotationMatrix(hookM.makeBasis(hx, hy, v1));
            } else fe.hook.quaternion.setFromUnitVectors(YA, hy);
          } else fe.hook.quaternion.setFromUnitVectors(YA, hy);
          const hS = Math.max(1e-4, gth * Math.min(1.6, 0.8 + 0.25 * sc));
          if (STICKY) {
            // a bulb drawn out along the feeler in flight, flattened and spread on what it holds as it nears it;
            // held, it swells and settles on its own slow beat, and never reaches below the surface
            const hk = fe.gk * (1 - sm(clamp01((ct - fe.rel) / 0.15)));
            const b = 0.06 * hk * Math.sin(ct * 2.3 + fe.ph * 6.28);
            let kz = lerp(0.88, PAD_FLAT, flat) * (1 - b);
            if (flat > 0) { const h = PAD_UP + v1.subVectors(fe.pts[FN - 1], fe.T).dot(fe.nrm); kz = Math.min(kz, Math.max(0.12, (h - 0.004) / (PAD_R * 1.1 * hS))); }
            fe.hook.scale.set(hS * lerp(0.88, 1.38, flat) * (1 + b), hS * lerp(1.22, 1.3, flat) * (1 + b), hS * kz);
            // the thread and the print, from the moment it lets go of a hold
            const k = (ct - fe.rel) / STR_T, kp = (ct - fe.rel) / PRINT_T;
            if (k > 0 && kp < 1 && fe.gk > 0.99 && fe.nrm.lengthSq() > 0 && nbud < NBUD - 1) {
              v2.copy(fe.T).addScaledVector(fe.nrm, -PAD_UP);   // the spot on the surface
              // the print: flat on the spot, shrinking
              const pr = PAD_R * 1.3 * hS * (1 - sm(kp)), pz = 0.004 * (1 - kp) + 0.0015;
              if (pr > 1e-3) {
                v3.set(Math.abs(fe.nrm.y) < 0.9 ? 0 : 1, Math.abs(fe.nrm.y) < 0.9 ? 1 : 0, 0).cross(fe.nrm).normalize(); g.crossVectors(fe.nrm, v3);
                Mp.makeBasis(v3, g, fe.nrm).scale(u3.set(pr, pr * 0.85, pz)).setPosition(v1.copy(v2).addScaledVector(fe.nrm, pz * 0.6 + 0.002));
                buds.setMatrixAt(nbud++, Mp);
              }
              // the thread: from just off the spot to the pad, thinner as it draws out, gone at its full reach
              const LMAX = fe.inside ? 0.22 : 0.34;
              v1.subVectors(fe.pts[FN - 1], v2); const len = v1.length();
              const rS = 0.012 * hS * (1 - sm(clamp01(k))) * (1 - sm(clamp01(len / LMAX))) * Math.min(1, 0.05 / Math.max(0.05, len)) ** 0.5;
              if (k < 1 && rS > 6e-4 && len > 1e-3) {
                v2.addScaledVector(fe.nrm, rS + 0.002);
                v1.subVectors(fe.pts[FN - 1], v2); const l2 = v1.length();
                v3.copy(v1).normalize(); g.set(Math.abs(v3.y) < 0.9 ? 0 : 1, Math.abs(v3.y) < 0.9 ? 1 : 0, 0).cross(v3).normalize();
                bdY.crossVectors(v3, g);
                Mp.makeBasis(v3, g, bdY).scale(u3.set(l2 / 2, rS, rS / 0.55)).setPosition(v1.multiplyScalar(0.5).add(v2));
                buds.setMatrixAt(nbud++, Mp);
              }
            }
          } else fe.hook.scale.setScalar(hS);
          fe.shown = true;
        }
        if (!feelSame) {
          for (let j = nbud; j < NBUD; j++) buds.setMatrixAt(j, ZM);
          buds.instanceMatrix.needsUpdate = true;
          if (BUBBLY) { buds.count = nbud; blobs.count = nbl; blobs.instanceMatrix.needsUpdate = true; }
        }
        fleshRig.update(0);

        // the props in the room answer to the present going past and the cord dragging
        if (!staticPose && !woke && kit.interior && s.dt > 0) {
          const fast = (a, b, rr) => { const sp = prevT >= 0 ? a.distanceTo(b) / s.dt : 0; b.copy(a); return sp > 0.25 ? clamp01(sp / 1.2) * rr : 0; };
          for (let i = 2; i < NCD - 1; i++) { const k = fast(cordPts[i], prevCord[i], 0.5 * live); if (k > 0 && cordPts[i].z < 0) kit.interior.touch(cordPts[i], k, 0.08); }
          const kb = fast(P, prevBox, 0.6 * live);
          if (kb > 0 && P.z < 0) kit.interior.touch(P, kb, 0.15 * sc);
        }

        // ---- sound
        if (sounding && pct >= 0) script.cues(pct, ct, say);
        if (!staticPose && !woke) prevT = t;
        if (!woke) probe = { ct: +ct.toFixed(3), P: [+P.x.toFixed(2), +P.y.toFixed(2), +P.z.toFixed(2)], sc: +sc.toFixed(2), SF: +SF.toFixed(2), CR: +CR.toFixed(3), fit: +fitMax.toFixed(2), crown: +crownK.toFixed(2), tie: +tie.toFixed(2), feel: anyShown, live: +live.toFixed(2), fs, cam: +stage.cam.pos.length().toFixed(2) };
      },

      // The static form re-posed with the pointer's pull: it leans and turns a little towards the pointer
      look(s) {
        g.copy(s.pointer).sub(HOV).normalize();
        const a = aimF.update(Math.max(-0.6, Math.min(0.6, Math.atan2(g.x, g.z))), Math.max(-0.4, Math.min(0.4, Math.asin(Math.max(-1, Math.min(1, g.y))))), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
  },
};
