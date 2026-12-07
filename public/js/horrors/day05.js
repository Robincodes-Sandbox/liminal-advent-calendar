/* Day 5: the maw-flower. Deep in the hold a red bud sits on a fleshy neck that grows out of the back
 * wall. Its tips part with a wet click. The neck crawls it out at once, then breaks into speed and shoots
 * it well out of the opening, stopping dead in front of the box. The petals peel back one at a time, tip
 * first, and grow as they open until they spread far past the window, round a throat lined with rings of
 * rounded bone ridges that ratchet round against each other, and an eye at its centre, slit-pupilled.
 * Then it searches (Robin, 5 Dec: "it's looking around like a menacing spotlight for maybe two additional
 * seconds"): for two seconds the whole mouth sweeps slowly across the room and snaps to a new bearing,
 * the eye darting ahead of it, the petals pulsing in a beat that runs round the ring, rippling along
 * their length and shimmering where the light runs out along them. It finds the viewer, the pupil
 * pinches, it stares, the petals still pulsing (D122.5; its alt holds dead still for a beat), swings on again, gulps once (the petals snap half shut one
 * after another, the rings jump, the eye blinks, then it opens again slowly), lurches a little closer and
 * stays there, drifting, each petal at its own job. As it settles, in one ease (D122.5; its alt in smeared
 * steps), the petals close and shrink first and the neck draws it back into the dark. Motion: docs/MOTION.md.
 * Static form: a small closed bud on its neck, the tips just parted on the first ring of ridges, the eye
 * all but shut inside.
 * Woken by the pointer: the head turns a little after it, the tips part a crack wider and the eye opens a
 * little on the pointer.
 * Replay (HORROR-CONTRACT.md, "Replay"): from 0.75 s, the end of the crawl, where the live bud is about
 * where the static one sits; the clicked form opens out of the settle in reverse.
 *
 * Round 7 (docs/entities/day05.md): a port of a9eaade onto the entity system with the same beats. The
 * search, the stare and every sound cue are one beat script; the neck is a rod through ten points, each
 * on a spring on the performance's clock, kept out of the calendar as a chain; each petal is a blade on six
 * bones, posed from the same bend, ripple and growth as before; the eye is the shared one. No light at run
 * time: the shimmer and the throat's glow are emissive.
 *
 * Decision D21 (Robin, 6 Dec: "don't have an eye in the middle, just a swirling hypnotic uneasy eerie disc
 * thing"): wherever this says the eye, the build in force has a disc instead. A dished disc across the throat
 * behind the first ring of ridges, bone on ink, three arms winding in and two winding the other way under
 * them with rings drawn inward through both, its middle never quite in the middle. It widens as the petals
 * peel, jolts round on each of the eye's old ticks, winds tight and turns back the other way when it finds
 * the viewer, and clenches in the gulp. Static: small, grey and still. Woken: it widens a little and twists
 * with the pointer. All of it is a function of the performance's clock, so the alt's dead stop holds it. The eye
 * is the alt. */

import { makeEyes } from './eye.js';
import { makeRig } from '../entities/rig.js';
import { makeBeats } from '../entities/beats.js';
import { makeMaterials } from '../entities/materials.js';
import { makeSprings, followLeader } from '../entities/spring.js';
import { chosen } from '../entities/decisions.js';
import { uv as uvNode, float, color, smoothstep, sin, abs, uniform, normalView, vec2, vec3, atan, length, log, mix, attribute, faceDirection, mx_noise_float } from 'three/tsl';

export default {
  name: 'The maw-flower',
  presentFor: 6.4,
  replayFrom: 0.75,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, blend, motion: M } = kit;
    const r = kit.rng(505);
    const root = new THREE.Group();
    const head = new THREE.Group();
    root.add(head);
    const MAT = makeMaterials(kit);
    const sm = M.ease.smooth;

    // ---- The timing. The search's bearings off the line to the viewer [yaw, pitch], each reached over its
    // own time: a slow sweep across (a searchlight's), a snap to a new bearing (lunge), or a strike (gathering
    // speed into a dead stop); then found (AIM[0]), the swing on (AIM[1]) and the last cut (AIM[2]). One stare
    // after the find (D122.5; a dead stop in its alt). The script itself is written once the petals' own times are drawn (below).
    const HOLD = 4.2;
    const ARRIVE = 1.2, BREAK = 0.62, CRAWL = 0.28, AIM = [3.35, 4.6, 5.55], GULP = 5.0, LURCH = 5.75;
    const LEAD = 0.2;   // the eye is where the mouth will be this long from now
    // [reached at, yaw, pitch, takes, how, (a strike's snap reads at)]
    const SEARCH = [
      [1.95, -0.2, -0.38, 0.5, 'smooth'],
      [2.13, 0.5, 0.02, 0.18, 'strike', 2.0],
      [2.62, 0.6, 0.36, 0.45, 'smooth'],
      [2.77, -0.12, 0.45, 0.15, 'strike', 2.715],
      [3.2, -0.58, 0.24, 0.4, 'smooth'],
      [AIM[0], 0.13, 0.07, 0.12, 'lunge'],
      [AIM[1] + 0.2, 0, 0, 0.2, 'smooth'],
      [AIM[2] + 0.06, 0.04, -0.03, 0.06, 'lunge'],
    ];
    // the first ring of ridges clicks round every 1/1.65 s from 0.7 (ratchet, below); each click a tick
    const RING_TICKS = [];
    for (let k = 2; 0.7 + k / 1.65 < 6.4; k++) RING_TICKS.push(0.7 + k / 1.65);

    // ---- Throat: a short lathe from the mouth (head z 0) back into the head. A dark red outside with
    // rows printed round it, ink inside, a dull amber glow at the bottom.
    const DEPTH = 0.34;
    const throatR = (d) => 0.05 + 0.15 * Math.exp(-d * 6);
    const prof = [], profIn = [];
    for (let i = 0; i <= 20; i++) {
      const d = (i / 20) * DEPTH;
      prof.push(new THREE.Vector2(throatR(d) + 0.014, -d));
      profIn.push(new THREE.Vector2(throatR(d), -d));
    }
    const lathe = (pts) => { const g = new THREE.LatheGeometry(pts, 40); g.rotateX(Math.PI / 2); return g; };
    const neckHead = kit.mesh(lathe(prof), MAT.make('skin', PALETTE.redDark, { rough: 0.62, print: 'rows', printScale: 14 }));
    const gullet = kit.mesh(lathe(profIn), kit.mat(PALETTE.ink, { rough: 0.5 }));
    gullet.material.side = THREE.BackSide;
    const rim = kit.mesh(new THREE.TorusGeometry(0.207, 0.02, 10, 48), MAT.make('wet', PALETTE.redDark, { rough: 0.5 }));
    const glow = kit.mesh(new THREE.SphereGeometry(0.045, 18, 10), kit.mat(PALETTE.amber, { rough: 0.5, emissive: 0.8 }));
    glow.position.z = -DEPTH * 0.85;
    head.add(neckHead, gullet, rim, glow);

    // ---- The eye at the centre of the mouth (the shared one), a slit in lids of the petals' own skin, sat
    // in the throat inside the first ring of ridges
    const EYE_Z = -0.05;
    const DISC = chosen('D21');
    let theEye = null;
    if (!DISC) {
      const eyes = makeEyes(kit, 1, { pupil: 'slit', seed: 55, palette: { skin: blend(PALETTE.redDark, PALETTE.ink, 0.35) } });
      eyes.group.traverse((o) => { o.frustumCulled = false; });
      head.add(eyes.group);
      theEye = eyes.at(0);
      theEye.place(new THREE.Vector3(0, 0, EYE_Z), new THREE.Quaternion(), 0.1);
    }

    // ---- Decision D21: no eye, a disc. Dished, across the throat just behind the first ring of ridges.
    // The pattern is drawn in the disc's own polar coordinates about a middle that wanders (uOff): three
    // arms winding in on a log spiral (uTwist how tightly, uSpin where), two winding the other way under
    // them and rings drawn inward through both (those two only while it is live, uLive, so the static disc
    // is the three arms alone). Bone on ink, lit from itself by uLit, fading with the grey like any glow.
    const DISC_Z = -0.062, DISC_R = 0.152, DISH = 0.04;
    const uSpin = uniform(0), uSpin2 = uniform(0), uDraw = uniform(0), uTwist = uniform(2.6), uLive = uniform(0), uLit = uniform(0);
    const uOff = uniform(new THREE.Vector2());
    let disc = null;
    if (DISC) {
      const dg = new THREE.RingGeometry(0, DISC_R, 72, 10);
      const dp = dg.attributes.position;
      for (let i = 0; i < dp.count; i++) dp.setZ(i, -DISH * (1 - (dp.getX(i) ** 2 + dp.getY(i) ** 2) / (DISC_R * DISC_R)));
      dg.computeVertexNormals();
      const dm = kit.mat(PALETTE.bone, { rough: 0.7 });
      const c = uvNode().mul(2).sub(1), rim = smoothstep(1, 0.86, length(c));
      const q2 = c.sub(uOff), rho = length(q2), th = atan(q2.y, q2.x), wind = log(rho.add(0.02));
      const arms = sin(th.mul(3).add(wind.mul(uTwist)).sub(uSpin));
      const under = sin(th.mul(-2).add(wind.mul(uTwist).mul(0.55)).sub(uSpin2));
      const rings = sin(rho.mul(13).add(uDraw));
      const k = arms.mul(0.62).add(under.mul(0.24).add(rings.mul(0.26)).mul(uLive));
      // the bands, soft-edged; too fine to draw at the very middle, where they fade to a mid tone
      const band = mix(float(0.45), smoothstep(-0.22, 0.22, k), smoothstep(0.02, 0.22, rho)).mul(rim);
      dm.colorNode = dm.colorNode.mul(band.mul(0.94).add(0.06));
      dm.emissiveNode = mix(color('#2A0F14'), color(PALETTE.bone), band).mul(band.mul(0.9).add(0.1)).mul(uLit).mul(float(1).sub(kit.uniforms.grey));
      disc = kit.mesh(dg, dm);
      disc.position.z = DISC_Z;
      disc.frustumCulled = false;
      head.add(disc);
    }
    // each jolt of the disc sits on one of the eye's ticks (the dart ahead of each snap of the mouth)
    const JOLTS = SEARCH.filter((s, i) => i < 6 && s[4] === 'lunge').map((s) => s[0] - s[3] - LEAD);

    // ---- The neck: a rod out of the back wall, thick at the root, through ten points each on its own
    // spring, the middle slowest, both ends held (the root in the wall, the far end in the back of the head)
    const NN = 10;
    const neckR = (u) => lerp(0.078, 0.05, u);
    const neckRig = makeRig(kit);
    const neckRod = neckRig.rod(NN - 1, { radius: neckR, cap: 'round' });
    const neck = neckRig.build(MAT.make('skin', blend(PALETTE.redDark, PALETTE.ink, 0.2), { rough: 0.66, print: 'rows', printScale: 22 }));
    root.add(neck);
    const ROOT = new THREE.Vector3(0.1, -0.3, -1.288 + 0.085);
    const goalPts = Array.from({ length: NN }, () => new THREE.Vector3()), neckPts = Array.from({ length: NN }, () => new THREE.Vector3());
    const knot = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const curve = new THREE.CatmullRomCurve3(knot, false, 'centripetal');
    const NW = [400, 60, 30, 20, 16, 15, 17, 24, 60, 400];
    const neckSp = makeSprings(NN * 3, { omega: NW.flatMap((x) => [x, x, x]) });
    const neckRad = Array.from({ length: NN }, (_, i) => neckR(i / (NN - 1)) + 0.03);
    const linkMax = (i) => goalPts[i].distanceTo(goalPts[i - 1]) * 1.06 + 1e-4;
    const was = new THREE.Vector3();
    const prevNeck = neckPts.map(() => new THREE.Vector3()), prevHead = new THREE.Vector3();

    // ---- Ridges: rings of bone capsules on the throat wall, leaning in and round the ring so the
    // rings read as a spiral going down. Each ring ratchets round on its own clock, against the next.
    const RINGS = [20, 18, 15, 12];
    const NR = RINGS.reduce((a, b) => a + b, 0);
    const ridges = kit.instanced(new THREE.CapsuleGeometry(0.016, 0.05, 4, 10), MAT.make('bone', null, { rough: 0.45 }), NR);
    ridges.frustumCulled = false;
    head.add(ridges);
    const ring = RINGS.map((n, i) => {
      const d = 0.025 + i * 0.07;
      return { n, d, r: throatR(d), s: 1 - i * 0.12, dir: i % 2 ? -1 : 1, off: i * 0.42, rate: 0.55 + 0.17 * i, start: 1.2 + 0.09 * i };
    });

    // ---- Petals: nine blades on one rig, six bones each. Each petal's centreline bends in its own radial
    // plane; its angle runs along the petal (a at the base, a + b at the tip) with a ripple running out along
    // it, so it can close over the mouth, peel right back and ripple. Long and narrow, drawn to a point,
    // cupped across.
    const NP = 9, PB = 6, SUB = 3, NV = PB * SUB + 1, R0 = 0.2, W = 0.145, CUP = 0.34;
    const width = (u) => W * Math.pow(Math.sin(Math.PI * Math.min(u * 0.8 + 0.08, 1)), 0.7) * (1 - 0.6 * u) + 0.002;
    // (Decision D78) The petal has a surface of its own, drawn in its uv (x across, y from the mouth to the tip),
    // with its number round the ring in the blade's `under` attribute so no two are marked alike: a pale wet
    // throat at the mouth, blotched dark; a midrib and side veins running out and up from it; the tip
    // darkening; and a duller back with the ribs standing pale on it. The pulse then runs out along the veins
    // rather than as a flat bright band. Alt: one flat colour and the band.
    const D78 = chosen('D78');
    const petalBase = blend(PALETTE.redDark, PALETTE.ink, 0.45);
    const veins = () => {
      const pv = uvNode(), ax = pv.x.mul(2).sub(1), across = abs(ax), along = pv.y, which = attribute('under', 'float');
      const rib = smoothstep(0.11, 0.0, across).mul(float(1).sub(along.mul(0.75)));
      const line = smoothstep(0.84, 0.98, sin(along.mul(12).sub(across.mul(2.3)).add(which.mul(7)).mul(6.2832)).mul(0.5).add(0.5));
      const side = line.mul(smoothstep(0.98, 0.45, across)).mul(smoothstep(1.0, 0.78, along));
      return { ax, across, along, which, rib, vein: side.max(rib) };
    };
    const petalMat = MAT.make('petal', petalBase, {
      rough: 0.5,
      paint: !D78 ? null : (base) => {
        const { ax, along, which, rib, vein } = veins();
        const blotch = smoothstep(0.1, 0.3, mx_noise_float(vec3(ax.mul(3.2), along.mul(15), which.mul(31)))).mul(smoothstep(0.6, 0.12, along));
        let front = mix(base, color(blend(PALETTE.redDark, PALETTE.ink, 0.72)), smoothstep(0.45, 1, along));
        front = mix(front, color(blend(PALETTE.bone, PALETTE.red, 0.4)), smoothstep(0.46, 0.04, along).mul(0.85));
        front = mix(front, color(blend(PALETTE.redDark, PALETTE.ink, 0.6)), blotch.mul(0.8));
        front = mix(front, color(blend(PALETTE.redDark, PALETTE.ink, 0.85)), vein.mul(0.62));
        const back = mix(color(blend(petalBase, PALETTE.slate, 0.5)), color(blend(PALETTE.bone, petalBase, 0.45)), rib.mul(0.7).add(vein.mul(0.25)));
        // the blade's own back face is the one that turns to the room as it opens, so the inside is drawn there
        return mix(front, back, faceDirection.mul(0.5).add(0.5));
      },
    });
    // the shimmer: light that runs out along the petals in bands, brightest at their edges and where they
    // are seen edge on, on the beat of the pulse (uPulse); it fades with the grey like any glow
    const uPulse = uniform(0), uRun = uniform(0);
    if (D78) {
      const { across, along, vein } = veins();
      const band = smoothstep(0.2, 1, sin(along.mul(9).sub(uRun).add(across.mul(1.5))).mul(0.5).add(0.5)).mul(along.mul(0.8).add(0.2));
      const edge = smoothstep(0.8, 1, across).mul(0.35);
      const grazing = float(1).sub(normalView.z.abs()).pow(2).mul(0.45);
      petalMat.emissiveNode = color('#D8452E').mul(band.mul(vein.mul(1.5).add(0.2)).add(edge).add(grazing).mul(uPulse)).mul(float(1).sub(kit.uniforms.grey));
      petalMat.roughnessNode = mix(float(0.26), float(0.58), smoothstep(0.02, 0.5, along)).sub(vein.mul(0.1));
    } else {
      const pv = uvNode(), across = abs(pv.x.mul(2).sub(1));
      const band = smoothstep(0.55, 1, sin(pv.y.mul(9).sub(uRun).add(across.mul(1.5))).mul(0.5).add(0.5)).mul(pv.y.mul(0.8).add(0.2));
      const edge = smoothstep(0.78, 1, across).mul(0.6);
      const grazing = float(1).sub(normalView.z.abs()).pow(2).mul(0.5);
      petalMat.emissiveNode = color('#D8452E').mul(band.add(edge).add(grazing).mul(uPulse)).mul(float(1).sub(kit.uniforms.grey));
    }
    const petalRig = makeRig(kit);

    // shapes as [base angle, curl]: closed (tips meet over the mouth), parted, still (static), open (spread
    // out flat and wide round the mouth, the tips just turning back: Robin, 5 Dec, "I want it to grow so the
    // petals kind of expand outwards more")
    const CLOSED = [0.05, -1.3], PARTED = [0.09, -0.95], STILL = [0.13, -0.62], OPEN = [0.8, 1.0];
    const order = Array.from({ length: NP }, (_, i) => i).sort(() => r() - 0.5);
    const pet = Array.from({ length: NP }, (_, p) => {
      const L = r.range(0.34, 0.5);
      const bl = petalRig.blade(PB, { length: L, width, shape: (u, v) => -CUP * width(u) * (2 * v - 1) ** 2, rows: 18, across: 8, under: D78 ? () => (p + 0.5) / NP : null });
      return {
        bl, L, Lnow: L, a: 0, b: 0, rip: 0,
        part: 0.12 + order.indexOf(p) * 0.025,                     // when its tip first parts
        open: [OPEN[0] + r.range(-0.06, 0.06), OPEN[1] + r.range(-0.2, 0.1)],
        st: Array.from({ length: PB + 1 }, () => new THREE.Vector3()), X: new THREE.Vector3(),
        acr: Array.from({ length: PB }, () => new THREE.Vector3()),
      };
    });
    const petalSkin = petalRig.build(petalMat);
    root.add(petalSkin);
    let widthK = 1;
    const scaleK = () => widthK;

    const crow = new Float32Array(NV * 2), cth = new Float32Array(NV);
    const Mh = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3();
    let pressPetals = 0, pushedMax = 0;
    const shift = new THREE.Vector3();
    let runT = 0;   // the ripple's clock
    const LIM = 1.47;
    // the centreline in the petal's radial plane, then its stations (one a bone) in root space, each kept
    // off the walls, the face and the boards, and the edges either side of it measured for the push
    function shapePetal(p, keep) {
      const e = pet[p], { a, b, rip, rph } = e, L = e.Lnow;
      const phi = (p / NP) * Math.PI * 2 + 0.2;
      const cx = Math.cos(phi), cy = Math.sin(phi);
      const r0 = R0 + (p % 2) * 0.012;
      let rad = 0, z = 0;
      const ds = L / (NV - 1);
      for (let j = 0; j < NV; j++) {
        const vj = j / (NV - 1);
        // the ripple: a wave running out along the petal, growing towards the tip
        const th = a + b * vj + rip * vj * Math.sin(2 * Math.PI * (1.4 * vj - runT) + rph);
        cth[j] = th;
        if (j > 0) { const m = (th + cth[j - 1]) * 0.5; rad += Math.sin(m) * ds; z += Math.cos(m) * ds; }
        crow[j * 2] = rad; crow[j * 2 + 1] = z;
      }
      // across the petal: round the ring, in the head's turn
      e.X.set(-cy, cx, 0).applyQuaternion(head.quaternion);
      for (let k = 0; k <= PB; k++) {
        const j = k * SUB, R = r0 + crow[j * 2];
        const s = e.st[k].set(cx * R, cy * R, crow[j * 2 + 1]).applyMatrix4(Mh);
        const hw = width(k / PB) * widthK;
        for (const side of [-1, 1, 0]) {
          v.copy(s).addScaledVector(e.X, side * hw); w.copy(v);
          kit.keepOut(v, 0.05, side === 0 && keep ? pressPetals : 0);
          pushedMax = Math.max(pushedMax, v.distanceToSquared(w));
          if (side === 0 && keep) s.copy(v);
        }
        // and never past the space a horror may use (HORROR-CONTRACT.md: x, y within 1.5)
        s.x = Math.max(-LIM, Math.min(LIM, s.x)); s.y = Math.max(-LIM, Math.min(LIM, s.y));
      }
      if (keep) {
        for (let k = 0; k < PB; k++) e.acr[k].copy(e.X);
        e.bl.set(e.st, e.acr, scaleK);
      }
    }

    // Where the camera is, in root space, caught as the head is drawn (never in the static pose).
    const camWorld = new THREE.Vector3(0, 0, 10), camLocal = new THREE.Vector3();
    rim.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera && kit.isView(camera)) camera.getWorldPosition(camWorld); };

    // ---- The head's path. The bud crawls out from the back at once, then breaks into speed and stops dead
    // at the opening (jo-ha-kyu, the crawl's speed carried into the break so it never hesitates). x and y
    // take the same path on their own powers of it, so the head travels an arc, lifting late.
    // (the last tenth is a hard brake over a tenth of a second, taken at the speed it arrives with)
    const RHO = 0.099, BRK = ARRIVE - 0.1, KA = (CRAWL / BREAK) * (BRK - BREAK) / (1 - CRAWL - RHO);
    const reach = (t) => {
      if (t <= 0) return 0;
      if (t >= ARRIVE) return 1;
      if (t < BREAK) return CRAWL * t / BREAK;
      if (t < BRK) { const k = (t - BREAK) / (BRK - BREAK); return CRAWL + (1 - CRAWL - RHO) * (KA * k + (1 - KA) * k * k * k); }
      return 1 - RHO * Math.pow(1 - (t - BRK) / (ARRIVE - BRK), 3);
    };
    // the pulse: a flare and a slower fall, every 0.58 s, starting round the ring from one petal
    const beat = (x) => { x = ((x % 0.58) + 0.58) % 0.58 / 0.58; return x < 0.34 ? sm(x / 0.34) : 1 - sm((x - 0.34) / 0.66); };
    const FROM = { x: 0.18, y: -0.2, z: -0.98, s: 0.62 }, AT = { x: 0.05, y: 0.03, z: 0.68, s: 1.25 };
    const STAT = { x: 0.12, y: -0.16, z: -0.62, s: 0.55 };
    const Q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, -0.3, 0.1));
    const QS = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, -0.25, 0.15));
    const qAim = new THREE.Quaternion(), q = new THREE.Quaternion(), qw = new THREE.Quaternion(), qr = new THREE.Quaternion(), ew = new THREE.Euler();
    const Zf = new THREE.Vector3(0, 0, 1), hp = new THREE.Vector3(), axis = new THREE.Vector3();
    const Mi = new THREE.Matrix4();
    const P = new THREE.Vector3(), S = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
    const Mr = new THREE.Matrix4(), Qr = new THREE.Quaternion();
    const wave = (t, per, ph) => Math.sin(2 * Math.PI * (t / per + ph));
    // a held step smeared into the next over its last 40%: the settle comes back in steps without stopping
    const smeared = (x, n) => { if (x <= 0) return 0; if (x >= 1) return 1; const f = x * n, i = Math.floor(f); return Math.min(1, (i + sm((f - i - 0.6) / 0.4)) / n); };
    // a ring's ratchet: always turning a little, then each click taken quickly, never held
    const ratchet = (x) => { const i = Math.floor(x), f = x - i; return i + 0.4 * f + 0.6 * sm((f - 0.5) / 0.5); };

    // Each petal peels on its own: the tip curls first and the base follows, over its own time, some
    // lunging out and braking, some gathering speed into the open pose. Then each keeps a job of its own
    // while it is open: a quick flap at the tip, a slow reach out and back, or a base that sways.
    const petalCues = [{ at: pet[order[0]].part, cue: ['wet', { strength: 0.3, bulk: 0.15 }] }];   // the tips part
    pet.forEach((e, p) => {
      const n = order.indexOf(p);
      e.at = 0.92 + n * 0.11 + M.hash(p, 3) * 0.05;
      e.dur = n === 0 ? 0.16 : 0.26 + 0.2 * M.hash(p, 4);
      e.lagB = 0.06 + 0.06 * M.hash(p, 5);
      e.snap = n % 3 === 0;
      e.ease = n === 3 ? M.ease.strike : e.snap ? M.ease.lunge : n % 3 === 1 ? sm : (x) => Math.sin(clamp01(x) * Math.PI / 2);
      e.gulp = GULP + 0.012 * ((n * 4) % 9);
      e.job = n % 3;
      e.per = (e.job === 0 ? 0.95 : e.job === 1 ? 2.1 : 1.5) * (0.85 + 0.3 * M.hash(p, 6));
      e.ph = M.hash(p, 7); e.ph2 = M.hash(p, 8);
      e.L1 = 0.68 + 0.17 * M.hash(p, 9);                         // how long it grows, open
      e.rph = 2 * Math.PI * M.hash(p, 10);                      // where its ripple starts
      if (e.snap) petalCues.push({ at: e.ease === M.ease.strike ? e.at + e.dur * 0.85 : e.at + 0.01, cue: [p === order[0] ? 'wet' : 'tick', { strength: 0.35, bulk: 0.15, minor: p !== order[0] }] });
    });

    // ---- The script: the search, the stare and every sound cue, on the one clock.
    const script = makeBeats({
      init: { brg: [-0.55, -0.22] },
      beats: [
        ...SEARCH.map(([at, y, p, dur, how], i) => ({
          at: at - dur, dur, how, set: { brg: [y, p] },
          // each slow sweep a low creak as it starts, each snap a snap (finding the viewer the loudest)
          ...(i < 6 && how !== 'strike' ? { cue: how === 'smooth' ? ['creak', { strength: 0.18, bulk: 0.3, minor: true }] : ['snap', { strength: i === 5 ? 0.45 : 0.28, bulk: 0.5 }] } : {}),
        })),
        ...SEARCH.filter((s, i) => i < 6 && s[4] === 'strike').map((s) => ({ at: s[5], cue: ['snap', { strength: 0.28, bulk: 0.5 }] })),
        // the eye's dart ahead of each snap
        ...SEARCH.filter((s, i) => i < 6 && s[4] === 'lunge').map((s) => ({ at: s[0] - s[3] - LEAD, cue: ['tick', { strength: 0.15, bulk: 0.05, minor: true }] })),
        { at: ARRIVE, cue: ['thud', { strength: 0.8, bulk: 0.9 }] },
        { at: HOLD, hold: 0.45, cue: ['creak', { strength: 0.3, bulk: 0.4, minor: true }] },
        { at: AIM[1], cue: ['snap', { strength: 0.45, bulk: 0.6 }] },
        { at: GULP, cue: ['wet', { strength: 0.5, bulk: 0.4 }] },
        { at: GULP + 0.07, cue: ['thud', { strength: 0.6, bulk: 0.6 }] },
        { at: AIM[2], cue: ['snap', { strength: 0.45, bulk: 0.6 }] },
        { at: LURCH, cue: ['thud', { strength: 0.5, bulk: 0.8 }] },
        ...RING_TICKS.filter((t) => t > 1.4).map((at) => ({ at, cue: ['tick', { strength: 0.22, bulk: 0.1, minor: true }] })),
        ...petalCues,
      ],
    });
    // D122.5 (Robin, 6 Dec, note 224128: "take away any of the freezes"): the clock runs on through the stare, so
    // the petals, the neck and the disc never stop dead; the creak still sounds at HOLD and everything after it
    // comes 0.45 s sooner. D122.5 alt: the clock stands for 0.45 s at HOLD and everything holds dead still
    const D122_5 = chosen('D122.5');
    const clock = D122_5 ? (t) => t : M.freeze(script.holds.map(([at, f]) => [at, f, 0]));
    const brgNow = [0, 0], brgAhead = [0, 0];

    let woke = null, lastWoke = null;   // lastWoke: the woken form as it was last on screen, for a replay
    const aimF = kit.follow({ hold: 0.5, cut: 0.75, rate: 0.9 });
    const g = new THREE.Vector3();

    // Sound: the script's cues, never in a static or replayed static pose; at most 7 in a second, and the
    // minor ones (tick, creak) give way first.
    let prevT = -1, now = 0;
    const heard = [];
    function say(name, o) {
      while (heard.length && (heard[0] > now || now - heard[0] >= 1)) heard.shift();
      if (heard.length >= (o.minor ? 5 : 7)) return;
      heard.push(now);
      const { minor, ...rest } = o;
      kit.cue(name, { ...rest, p: hp });
    }

    let probe = {};
    root.userData.probe = () => probe;
    // the parts, for the motion lab and tools/motion/: the neck from its root in the wall to the head (a
    // limb), and the head on its end: its mouth, each ring of ridges as one ridge on it, each petal as
    // base, middle and tip. All one organ, as day 3's stalks and the eyes on their ends are: the neck's
    // end is the back of the head, so the two always move together there.
    const ringRot = new Float32Array(RINGS.length);
    const pp = (p, k) => { const s = pet[p].st[k]; return [s.x, s.y, s.z, Math.max(0.012, width(k / PB) * 0.5)]; };
    const rp = new THREE.Vector3();
    root.userData.parts = [
      { name: 'neck', group: 'head', objects: [neck], probe: () => neckPts.map((p, i) => [p.x, p.y, p.z, neckR(i / (NN - 1))]) },
      { name: 'head', group: 'head', objects: [neckHead, gullet, rim, glow], probe: () => [[head.position.x, head.position.y, head.position.z, 0.207 * head.scale.x]] },
      ...ring.map((R, i) => ({ name: `ring ${i + 1}`, group: 'head', objects: [ridges], probe: () => {
        rp.set(Math.cos(ringRot[i]) * R.r, Math.sin(ringRot[i]) * R.r, -R.d).applyMatrix4(head.matrix);
        return [[rp.x, rp.y, rp.z, 0.02 * R.s * head.scale.x]];
      } })),
      ...pet.map((e, p) => ({ name: `petal ${p + 1}`, group: 'head', objects: [petalSkin], probe: () => [pp(p, 0), pp(p, PB >> 1), pp(p, PB)] })),
      ...(theEye ? theEye.parts(root, 'eye').map((x) => ({ ...x, group: 'head' })) : []),
      ...(disc ? [{ name: 'disc', group: 'head', objects: [disc], probe: () => {
        rp.set(0, 0, DISC_Z).applyMatrix4(head.matrix);
        return [[rp.x, rp.y, rp.z, DISC_R * disc.scale.x * head.scale.x]];
      } }] : []),
    ];
    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        // the settle in one ease (D122.5; its alt in smeared steps); a replay runs it the other way, starting on
        // the form that was on screen at the click (fromStatic 1, already eased) and coming out of it
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        const K = staticPose ? 1 : Math.max(D122_5 ? sm(clamp01(s.settle || 0)) : smeared(s.settle, 10), fs), live = 1 - K;
        if (staticPose && !woke) lastWoke = null;
        const Wk = woke || (fs > 0 && lastWoke && s.fromWake > 0 ? { wake: s.fromWake * fs, yaw: lastWoke.yaw * fs, pitch: lastWoke.pitch * fs } : null);
        const t = staticPose ? 0 : s.t, ct = clock(t);
        const sounding = !staticPose && !woke && fs < 0.5 && s.settle < 1;
        now = t;
        if (t < prevT) prevT = -1;
        const pct = prevT >= 0 ? clock(prevT) : -1;

        // the settle in two overlapping parts: the petals close, then the neck draws it back
        const shut = clamp01(K / 0.5), away = clamp01((K - 0.3) / 0.7);

        // ---- the head: out along its arc, then alive where it stops, drifting, rolling, never still (in D122.5's
        // alt, still in the one dead stop)
        const u = reach(ct), on = sm((ct - ARRIVE) / 0.6) * live;
        const gulpIn = M.snap(ct, GULP, 0.06, 2), gulpOut = clamp01((ct - GULP - 0.3) / 0.55);
        const gulp = gulpIn * (1 - gulpOut), gulpHead = sm((ct - GULP - 0.05) / 0.14) * (1 - gulpOut);
        const lurch = M.snap(ct, LURCH, 0.08), side = sm((ct - AIM[1]) / 0.3);
        // the search: the head leans the way the mouth is turned while it hunts
        script.get('brg', ct, brgNow);
        const by = brgNow[0], bp = brgNow[1];
        const hunt = sm((ct - 1.25) / 0.3) * (1 - sm((ct - AIM[0]) / 0.25));
        // on its way out it swerves left and drags along the stacked boards, then swings clear
        const brush = Math.sin(Math.PI * clamp01((u - 0.2) / 0.55));
        const lx = lerp(FROM.x, AT.x, Math.pow(u, 0.8)) - 0.28 * brush - 0.07 * side + on * 0.022 * wave(ct, 2.7, 0.1) + 0.16 * by * hunt * live;
        const ly = lerp(FROM.y, AT.y, Math.pow(u, 1.4)) + on * 0.016 * wave(ct, 1.9, 0.6) + 0.12 * bp * hunt * live;
        const lz = lerp(FROM.z, AT.z, u) + 0.05 * lurch - 0.04 * gulpHead + on * 0.02 * wave(ct, 2.3, 0.35);
        hp.set(lerp(lx, STAT.x, away), lerp(ly, STAT.y, away), lerp(lz, STAT.z, away));
        const sc = lerp(lerp(FROM.s, AT.s, Math.pow(u, 1.6)), STAT.s, away);
        // the mouth turns from bearing to bearing off the line to the viewer, finds it, and slowly wheels
        // about its own axis
        camLocal.copy(camWorld); root.worldToLocal(camLocal);
        qAim.setFromUnitVectors(Zf, g.copy(camLocal).sub(hp).normalize());
        qAim.multiply(qw.setFromEuler(ew.set(-bp, by, 0, 'YXZ')));
        const aim = sm((ct - 1.1) / 0.35) * (1 - away);
        q.copy(Q0).slerp(qAim, aim).slerp(QS, away);
        q.multiply(qr.setFromAxisAngle(Zf, (0.35 * u + 0.08 * on * wave(ct, 3.1, 0.2)) * live));
        if (Wk) q.premultiply(qw.setFromEuler(ew.set(-0.5 * Wk.pitch, 0.6 * Wk.yaw, 0, 'XYZ')));
        // the head is kept off the walls as a whole, by its rim
        kit.keepOut(hp, 0.23 * sc, s.phase === 'present' && !woke && fs === 0 ? 0.6 : 0);
        head.quaternion.copy(q); head.scale.setScalar(sc);

        // ---- the petals: parted early, then each peels, tip first, and keeps its own job once open
        pressPetals = s.phase === 'present' && !woke && fs === 0 ? 0.6 : 0;
        const wk = Wk ? 0.35 * Wk.wake : 0;
        // the pulse is strongest while it hunts and keeps on, lower, once it has found the viewer; the ripple
        // and shimmer come in as the petals open
        const throb = sm((ct - 1.2) / 0.3) * (0.45 + 0.55 * (1 - sm((ct - AIM[0] - 0.2) / 0.4))) * live;
        const ripK = sm((ct - 1.0) / 0.6) * live;
        runT = ct * 1.15;
        let openAll = 0;
        for (let p = 0; p < NP; p++) {
          const e = pet[p];
          // round the ring from the petal nearest the top, a quarter beat across all nine
          const pls = beat(ct - ((p + 2) % NP) * 0.04) * throb;
          const parted = M.ease.lunge((ct - e.part) / 0.14);
          const curl = e.ease(clamp01((ct - e.at) / e.dur));
          const baseO = e.ease(clamp01((ct - e.at - e.lagB) / (e.dur + 0.06)));
          const alive = sm((ct - e.at - e.dur) / 0.5) * live;
          let da = 0, db = 0;
          if (e.job === 0) { db = 0.16 * wave(ct, e.per, e.ph); }
          else if (e.job === 1) { db = -0.45 * (0.5 - 0.5 * Math.cos(2 * Math.PI * (ct - e.at) / e.per)); da = 0.04 * wave(ct, e.per * 1.3, e.ph); }
          else { da = 0.07 * wave(ct, e.per, e.ph); db = 0.06 * wave(ct, e.per * 0.6, e.ph2); }
          let a = lerp(lerp(CLOSED[0], PARTED[0], parted), e.open[0], baseO) + da * alive;
          let b = lerp(lerp(CLOSED[1], PARTED[1], parted), e.open[1], curl) + db * alive;
          // the gulp: half shut in one cut, open again slowly
          const gp = M.snap(ct, e.gulp, 0.05, 2) * (1 - gulpOut);
          a = lerp(a, CLOSED[0], 0.55 * gp); b = lerp(b, CLOSED[1], 0.6 * gp);
          // the pulse flares it out and flattens it, reaching
          a += 0.16 * pls; b -= 0.42 * pls;
          e.a = lerp(a, STILL[0], shut) + wk * 0.08;
          e.b = lerp(b, STILL[1], shut) + wk;
          // it grows as it peels and shrinks back as it shuts; the gulp draws it in
          e.Lnow = lerp(e.L, e.L1 * (1 + 0.05 * pls), baseO * (1 - shut) * (1 - 0.35 * gp));
          e.rip = (0.2 + 0.12 * pls) * ripK * (1 - shut);
          openAll += baseO * (1 - shut) / NP;
        }
        // closed, the petals are a little narrower, so their edges meet over the mouth rather than cross
        widthK = sc * lerp(0.86, 1, openAll);
        // the petals are posed with the head and the whole head moved forward, rigidly, until they are
        // clear of whatever they would go through (the folded boards, the lip); then posed for good, each
        // station kept out on its own
        shift.set(0, 0, 0);
        for (let it = 0; it < 4; it++) {
          head.position.copy(hp).add(shift); head.updateMatrix(); Mh.copy(head.matrix);
          pushedMax = 0;
          for (let p = 0; p < NP; p++) shapePetal(p, false);
          if (it === 3 || pushedMax < 1e-8) break;
          // forward only: out of the opening, away from the boards and the lip
          shift.z += Math.sqrt(pushedMax);
        }
        for (let p = 0; p < NP; p++) shapePetal(p, true);
        petalRig.update(0);
        hp.copy(head.position);

        // ---- the rings ratchet round against each other, each click quick, and jump in the gulp
        let n = 0;
        for (let i = 0; i < ring.length; i++) {
          const R = ring[i];
          const click = ratchet(Math.max(0, ct - R.start + 0.5) * R.rate * 3) / 3;
          const rot = R.off + R.dir * (0.4 * click + 0.5 * M.snap(ct, GULP + 0.07 + 0.03 * i, 0.05, 2)) * (1 - away);
          ringRot[i] = rot;
          for (let j = 0; j < R.n; j++) {
            const phi = (j / R.n) * Math.PI * 2 + rot;
            const cx = Math.cos(phi), cy = Math.sin(phi);
            Y.set(-cx - cy * 0.55, -cy + cx * 0.55, -0.4).normalize();
            X.set(-cy, cx, 0);
            Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
            Mr.makeBasis(X, Y, Z);
            Qr.setFromRotationMatrix(Mr);
            const rr = 0.032 * R.s;
            P.set(cx * (R.r - 0.004) + Y.x * rr, cy * (R.r - 0.004) + Y.y * rr, -R.d + Y.z * rr);
            S.setScalar(R.s);
            Mr.compose(P, Qr, S);
            ridges.setMatrixAt(n++, Mr);
          }
        }
        ridges.instanceMatrix.needsUpdate = true;
        // the glow comes up as it opens, flares in the gulp
        const open = sm((ct - 0.9) / 1.3);
        const thump = beat(ct - 0.05) * throb;
        glow.scale.setScalar(lerp(0.6, 0.8 + 0.25 * open + 0.4 * gulp + 0.3 * thump, live));
        uPulse.value = 0.06 + (0.25 * ripK + 0.9 * thump + 0.5 * gulp) * (1 - shut);
        uRun.value = runT * 2 * Math.PI;

        // ---- the eye: opens as the petals peel, darts ahead of the mouth to each new bearing while it
        // hunts, then holds on the viewer, the slit pinched, and blinks in the gulp. All but shut when
        // static; woken, it opens a little on the pointer.
        let ey = 0, ep = 0;
        if (theEye && live > 0) {
          if (ct < AIM[0] - 0.12) {
            // scanning: a new point every 0.21 s, each reached in a quick flick, on top of looking where the
            // mouth is going to be in 0.2 s (so it darts ahead of each snap)
            const k = Math.floor(ct / 0.21), f = M.ease.lunge((ct - k * 0.21) / 0.05);
            ey = lerp(0.2 * (M.hash(k - 1, 41) - 0.5), 0.2 * (M.hash(k, 41) - 0.5), f);
            ep = lerp(0.16 * (M.hash(k - 1, 42) - 0.5), 0.16 * (M.hash(k, 42) - 0.5), f);
            script.get('brg', ct + LEAD, brgAhead);
            ey += 0.9 * (brgAhead[0] - by); ep += 0.9 * (brgAhead[1] - bp);
          } else {
            // on the viewer, wherever the mouth points: the camera in the head's own space
            g.copy(camLocal).applyMatrix4(Mi.copy(head.matrix).invert());
            ey = Math.atan2(g.x, g.z - EYE_Z); ep = Math.atan2(g.y, Math.hypot(g.x, g.z - EYE_Z));
          }
          ey = Math.max(-0.55, Math.min(0.55, ey)) * live; ep = Math.max(-0.4, Math.min(0.4, ep)) * live;
        }
        if (Wk) { ey += 0.4 * Wk.yaw * (1 - live); ep += 0.4 * Wk.pitch * (1 - live); }
        const blink = M.snap(ct, GULP + 0.02, 0.05, 2) * (1 - gulpOut);
        if (theEye) {
          theEye.setGaze(ey, ep);
          const lidsLive = sm((ct - 0.95) / 0.3) * lerp(1, 0.72, sm((ct - AIM[0]) / 0.15)) * (1 - 0.9 * blink);
          theEye.setLids(lerp(0.1 + (Wk ? 0.25 * Wk.wake : 0), lidsLive, live));
          theEye.setPupil(lerp(0.3, lerp(0.55 + 0.15 * thump, 0.06, M.snap(ct, AIM[0], 0.06)), live));
        }
        // ---- the disc (Decision D21), in the eye's place and on the eye's times. It widens as the petals
        // peel; turns steadily while the mouth hunts, jolting on a step at each tick; when it finds the
        // viewer the arms wind tight in one cut and it eases into turning back the other way, slower; it
        // clenches and flares in the gulp. Everything is scaled by `live`, so it comes to rest exactly on
        // the static disc, and woken it widens a little and twists with the pointer.
        if (disc) {
          const found = Math.max(0, ct - AIM[0]);
          let spin = 3 * ct - 5 * found * found / (found + 0.25) + 0.3 * wave(ct, 2.3, 0.1);
          for (let i = 0; i < JOLTS.length; i++) spin += 0.9 * M.snap(ct, JOLTS[i], 0.05, 2);
          const wkT = Wk ? (1 - live) : 0;
          uSpin.value = spin * live + (Wk ? (1.6 * Wk.yaw - 1.1 * Wk.pitch) * wkT : 0);
          uSpin2.value = (-1.05 * ct + 0.5 * wave(ct, 3.7, 0.4)) * live;
          uDraw.value = 2.6 * ct * live;
          uTwist.value = 2.6 + (2.6 * M.snap(ct, AIM[0], 0.06) + 0.5 * thump - 1.2 * gulp) * live;
          uLive.value = live;
          // its middle circles slowly off the middle, and leans to the pointer when woken
          const off = 0.07 * sm((ct - 1.2) / 0.5) * live;
          uOff.value.set(off * wave(ct, 2.9, 0) + (Wk ? 0.16 * Wk.yaw * wkT : 0), off * wave(ct, 2.9, 0.25) + (Wk ? 0.16 * Wk.pitch * wkT : 0));
          const wide = sm((ct - 0.95) / 0.3) * (1 - 0.5 * blink);
          disc.scale.setScalar(lerp(0.4 + (Wk ? 0.3 * Wk.wake : 0), lerp(0.4, 1, wide), live));
          uLit.value = (0.5 + 0.3 * sm((ct - 0.95) / 0.5) + 0.3 * thump + 0.6 * gulp) * live;
        }

        // ---- the neck: out of the back wall, sagging and swaying on its own slow clock, into the back of
        // the head. The goal is a sagging curve through five knots, sampled at ten points; each point
        // follows its goal on a spring (on the performance's clock, so the alt's dead stop holds it too), no link
        // stretches past the goal's own, and the chain is kept out of the calendar.
        axis.set(0, 0, 1).applyQuaternion(q);
        knot[0].copy(ROOT);
        knot[1].copy(ROOT).add(v.set(0, 0.02, 0.16));
        knot[4].copy(hp).addScaledVector(axis, -DEPTH * 0.92 * sc);
        knot[3].copy(knot[4]).addScaledVector(w.copy(axis).add(Zf).normalize(), -0.2 * sc);
        knot[2].copy(knot[1]).lerp(knot[3], 0.5); knot[2].y -= 0.08 * clamp01((knot[3].z - ROOT.z) / 0.8);
        knot[2].x += 0.03 * wave(ct, 2.9, 0.15) * live; knot[2].y += 0.025 * wave(ct, 2.1, 0.7) * live;
        for (let i = 0; i < NN; i++) curve.getPoint(i / (NN - 1), goalPts[i]);
        // (between frames the goal is this frame's: the springs step at 120 Hz towards where the neck is now)
        const goalFn = (tt, gg) => { for (let i = 0; i < NN; i++) { gg[i * 3] = goalPts[i].x; gg[i * 3 + 1] = goalPts[i].y; gg[i * 3 + 2] = goalPts[i].z; } };
        const xs = staticPose || woke ? neckSp.rest(ct, goalFn) : neckSp.advance(ct, goalFn);
        for (let i = 0; i < NN; i++) neckPts[i].set(xs[i * 3], xs[i * 3 + 1], xs[i * 3 + 2]);
        neckPts[0].copy(goalPts[0]); neckPts[NN - 1].copy(goalPts[NN - 1]);
        followLeader(neckPts, linkMax, NN - 1);
        kit.keepOutChain(neckPts, neckRad, NN, { press: staticPose || woke || fs > 0 ? 0 : 0.5 * live });
        // what the chain moved goes back into the springs, at rest, so they do not drag it in again
        for (let i = 1; i < NN; i++) {
          was.set(xs[i * 3], xs[i * 3 + 1], xs[i * 3 + 2]);
          if (was.distanceToSquared(neckPts[i]) > 1e-12) {
            neckSp.x[i * 3] = neckPts[i].x; neckSp.x[i * 3 + 1] = neckPts[i].y; neckSp.x[i * 3 + 2] = neckPts[i].z;
            neckSp.v[i * 3] = neckSp.v[i * 3 + 1] = neckSp.v[i * 3 + 2] = 0;
          }
        }
        neckRod.set(neckPts);
        neckRig.update(0);
        // the props in the hold answer only to parts on the move: the head swinging past, the neck jolting
        if (!staticPose && !woke && kit.interior && s.dt > 0) {
          const fast = (a, b, rr) => { const sp = prevT >= 0 ? a.distanceTo(b) / s.dt : 0; b.copy(a); return sp > 0.25 ? clamp01(sp / 1.2) * rr : 0; };
          for (let i = 1; i < NN; i++) { const k = fast(neckPts[i], prevNeck[i], 0.5 * live); if (k > 0) kit.interior.touch(neckPts[i], k, 0.08); }
          const kh = fast(hp, prevHead, 0.7 * live);
          if (kh > 0) kit.interior.touch(hp, kh, 0.2 * sc);
        }

        // ---- sound: the script's cues, on the performance's clock
        if (sounding && pct >= 0) script.cues(pct, ct, say);
        if (!staticPose && !woke) prevT = t;
        if (!woke) probe = { ct, z: +hp.z.toFixed(3), sc: +sc.toFixed(2), aim: +aim.toFixed(2), brg: [+by.toFixed(2), +bp.toFixed(2)], eye: [+ey.toFixed(2), +ep.toFixed(2)], throb: +throb.toFixed(2), gulp: +gulp.toFixed(2), live, fs, pushed: +Math.sqrt(pushedMax).toFixed(3) };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        g.copy(s.pointer).sub(head.position).normalize();
        const a = aimF.update(Math.max(-0.6, Math.min(0.6, Math.atan2(g.x, g.z))), Math.max(-0.4, Math.min(0.4, Math.asin(Math.max(-1, Math.min(1, g.y))))), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { lastWoke = { ...woke }; woke = null; }
      },
    };
  },
};
