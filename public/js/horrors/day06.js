/* Day 6: moths. A moth is pinned to the back wall with its wings shut. They open in one cut and
 * show two eyes, the dull eye-spots on its hindwings, which fix on the viewer. The floor of the box
 * is open onto a night sky (interiors.js, 'sky'), and moths come up out of it one after another, forty
 * of them, far more than could have been there, each glowing violet or green along its veins and
 * fringe, and circle wide and fast round the door, each on a ring of its own that wanders, with their
 * backs, and so their eyes, always turned to the viewer. A few go round the other way. Then, one at a
 * time in no order, each is pulled back in through the opening and joins a tight, fast swirl inside
 * the box. The swirl stops dead in the air all at once, wings flat, every eye on the viewer, and the
 * swarm draws back a little deeper in steps. The pinned one's wings jerk at the first few out and the
 * first and last back in. Motion: docs/MOTION.md.
 * Robin, voice note 2026-12-05-223307: glow a lot more, purple and green, less regular; the circle
 * twice as big and twice as fast; twice as many; fly back in and keep swirling; swirl fast under the
 * pointer, as if you'd be terrified to go in; click and they come out again.
 * Static form: the swarm hung dead still inside the box mid-swirl, wings flat, the pinned one among
 * them. Woken by the pointer: the swarm spins up from where it hangs into the fast swirl, and settles
 * back to the same places as the pointer leaves. A click sends them back out through the opening. */

import { attribute, float, vec2, vec3, vec4, color, mix, smoothstep, abs, length, fract, sin, floor, step, fwidth, luminance, mx_noise_float, dot, select, normalViewGeometry, positionView, normalView, normalize, uniform, uv } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRig } from '../entities/rig.js';
import { makeSprings } from '../entities/spring.js';
import { chosen } from '../entities/decisions.js';

const REPLAY_AT = 0.12;

export default {
  name: 'Moths',
  presentFor: chosen('D23') && chosen('D80') ? (chosen('D114') ? 12 : chosen('D98') ? 9.8 : 6.8) : 4.8,
  // the director holds a performance to 10 s unless the module asks for more (D114)
  presentCap: 12,
  // a replay starts once the pinned one's wings are open, as they are at rest, so it comes out of the static
  // form (s.fromStatic) and the others rise round it
  replayFrom: REPLAY_AT,

  build(kit) {
    const { THREE, PALETTE, clamp01, lerp, motion: M } = kit;
    const r = kit.rng(606);
    const root = new THREE.Group();
    const D = kit.cavity.d, FLOOR = -kit.cavity.h / 2;

    const N = 41;                     // the pinned one, then the rest
    const MS = 1.25;                  // the pinned one's size
    const HX = 0.006;                 // wing hinge offset from the body's axis
    const E = new THREE.Vector2(0.05, -0.037);    // the eye-spot, on the hindwing
    const P0 = new THREE.Vector3(0.04, 0.2, -D + 0.024);
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.14));
    const PRESENT = 4.8, SETTLE = 1.6, RET = 3.0;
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
      // each moth its own glow, violet or green (the house purple and green, lit), how strong and how it
      // flickers its own too (Robin, 5 Dec: "glow a lot more, like purple and green, and not be so regular")
      const mi = floor(A.w.div(7));
      const h = fract(sin(mi.mul(12.9898).add(1.7)).mul(43758.5453)), h2 = fract(h.mul(7.31)), h3 = fract(h.mul(13.7));
      // (D131) red and green for Christmas, where they were violet and green (Robin, note 2026-12-07-153828)
      const gc = mix(color(chosen('D131') ? '#E0402F' : '#9466F0'), color('#47D18E'), step(0.5, h)).mul(h2.mul(0.55).add(0.7));
      c = mix(c, gc.mul(0.4), 0.22);
      const l = luminance(c);
      wingMat.colorNode = mix(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), U.grey);
      const ring = aa(0.0185, rr).sub(aa(0.0142, rr)).max(0).mul(hind);
      const line = aa(0.02, abs(pm.add(0.008)));
      const flick = sin(U.time.mul(h3.mul(5).add(3)).add(h.mul(40))).mul(0.5).add(0.5).mul(0.35).add(0.65);
      const lit = fringe.mul(0.95).add(vein.mul(0.42)).add(line.mul(0.5)).add(ring.mul(1.3)).add(smoothstep(0.7, 0.99, f).mul(0.12));
      wingMat.emissiveNode = gc.mul(lit.mul(flick).mul(h3.mul(0.5).add(0.75))).mul(float(1).sub(U.grey));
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
    body.onBeforeRender = (renderer, scene, camera) => { if (camera.isPerspectiveCamera && kit.isView(camera)) camera.getWorldPosition(camWorld); };

    // ---- The others: each its own size, and the size sets its pace. They come up through the open floor,
    // circle wide round the door, come back in and swirl inside the box.
    const GOLD = 2.39996, TAU = Math.PI * 2;
    // the swirl inside: round a vertical axis in the middle of the box, and where it hangs at rest,
    // drawn a little back
    const CI = new THREE.Vector3(0.04, 0, -0.7), CS = new THREE.Vector3(0.04, 0, -0.75), SHRINK = 0.85;
    const fl = [];
    for (let i = 1; i < N; i++) {
      const sz = r.range(0.72, 1.7), b = sz / 1.25;
      const e = 0.03 + (i - 1) * 0.027 + r.range(0, 0.02);
      const phi = i * GOLD + r.range(-0.3, 0.3);
      const dir = r() < 0.16 ? -1 : 1;
      const m = {
        i, sz, b, e, dOut: 0.75 * b, a: e + 0.75 * b, phi, dir,
        // the ring: wide and fast (Robin: "twice as big", "twice as fast"), each its own and wandering
        R: r.range(0.98, 1.3), ey: r.range(0.78, 1), z: r.range(0.32, 0.78), w: dir * r.range(3.6, 5) / b,
        seed: 30 + i, bs: r.range(0, 50), ret: 0, dRet: 0.5 * b,
        c: new THREE.Vector2(Math.cos(phi), Math.sin(phi)),
        up: new THREE.Vector3(r.range(-0.3, 0.38), FLOOR + 0.05, r.range(-D + 0.3, -0.35)),
        tone: r.range(0, 0.25),
        // the swirl inside: most one way, a few against it
        rx: r.range(0.17, 0.3), rz: r.range(0.24, 0.4), yi: r.range(-0.1, 0.27), pi: r() * TAU,
        wi: (r() < 0.1 ? -1 : 1) * r.range(6, 8.5),
        // at rest: the wings flat and a little uneven; how late it lifts when woken
        thS: r.range(0.04, 0.3), dw: r(),
        // the dead stop in the settle, all within a frame or three of each other
        stop: PRESENT + SETTLE * 0.42 + r.range(0, 0.05),
        q: new THREE.Quaternion(), qt: -1,
        fq: r.range(3.4, 4.4) / Math.sqrt(b), ph: r(), amp: r.range(0.95, 1.15), gl: r.range(0.4, 0.62),
      };
      m.scI = sz * 0.6; m.scS = sz * 0.5;
      fl.push(m);
    }
    // they go back in an order of their own
    const order = fl.map((m, j) => j);
    for (let j = order.length - 1; j > 0; j--) { const x = Math.floor(r() * (j + 1)); [order[j], order[x]] = [order[x], order[j]]; }
    order.forEach((j, rank) => { fl[j].ret = RET + 0.06 + rank * 0.018; fl[j].end = fl[j].ret + fl[j].dRet; });
    // three that dart (Robin: "more erratic"), each on the ring well before it turns for home
    [[6, 1.9], [17, 2.25], [28, 2.6]].forEach(([j, at]) => { const m = fl[j]; if (at > m.a + 0.1 && at < m.ret - 0.7) m.dart = at; });

    // ---- The figure (D23; Robin, 6 Dec: "some sort of strange little tall figure, think e.g. slenderman
    // proportions but white, glowing slightly floating in the midst of the butterflies, looks menacing as if
    // they draw their power from the butterflies. on returning into the box they are still surrounded but
    // coccooned"). Tall, thin, long-limbed, a small head with no face. It floats as Mama's ghost does
    // (MOTION.md, "Mama (2013)"): the body carried smoothly on its rig, the limbs yanked now and then on
    // their own. It rises with the moths, takes the middle of their ring, turns its head to the viewer and
    // holds it there; eight of them come to its hands and crawl up its arms to its chest, and each that
    // arrives steps its glow up; it lifts its arms and the swarm closes in and races, it grows a little, and
    // everything stops dead; it lets go, the swarm scatters, it sags, and it drifts back into the box as the
    // moths come back in and close over it, wing over wing. Its light is faked: an emissive rim and an
    // additive halo, both fading with grey; no light.
    const FIG = chosen('D23');
    // Robin, voice note 2026-12-06-190128, on the figure: "it needs to look more just like a sort of straight and
    // not so thin", "It looks a little bit too thin there", "He doesn't look like he's connected upright right
    // now. It's like the gaps between some of these things."
    //   D67 its body: one body with volume, each part rooted inside the one it hangs from (alt: thin jointed rods)
    const THICK = FIG && chosen('D67');
    // Robin, same note: "more like a little guy just sort of hanging there, just sort of limply hanging in",
    // "moving a bit more realistically like that", "There he looks a bit straight."
    //   D68 how it hangs: limp from a point at the back of its neck, head and shoulders dropped, swinging behind
    //   where it is carried, arms and legs lagging after the body (alt: held upright, yanked)
    const LIMP = FIG && chosen('D68');
    // Robin, same note: "A bit bigger as well, it can be a bit bigger than two kind of zones out in space"
    //   D69 its size out of the box: about 1.45 times as big once out, and further out in front (alt: as it was)
    const BIG = FIG && chosen('D69');
    // Robin, same note: "a little figure of height, sort of suspended in space, really going quite bright"
    // (the coordinator reads "of height" as "of light")
    //   D70 its light: glows all over, whiter, with a stronger halo; no light added (alt: a rim glow)
    const BRIGHT = FIG && chosen('D70');
    const HOLD = FIG ? [[2.85, 0.4, 0]] : [];
    // Robin, voice notes 2026-12-06-214832 and 215350, on the figure and the moths: "Like he freezes at one point.
    // Don't make him freeze. Don't make the butterflies freeze. This should be a smooth animation. It should be
    // really slow and creepy. Like, think like the ring", "make him linger a bit longer. like, give him another
    // couple of seconds".
    //   D80 no freeze, slow, and longer: the clock never stands still. It slows to about two fifths through his
    //   time out in front and runs at full pace either side, so the same script takes 6.8 s; his head and arms
    //   move in eases, not snaps; the moths go round and beat on the director's time, so they keep their pace
    //   (alt: the frozen clock, 4.8 s, the snaps)
    const NOFREEZE = FIG && chosen('D80');
    // (D122.6) Robin, 6 Dec: "take away any of the freezes". What still went in held steps or stopped dead goes on a
    // smooth ease: the pinned moth's wings opening, its tremble against the pin, the glow stepping up as it feeds, the
    // cocoon's crawl braking into its stop and the wings folding down there, and the settle. Snaps cued with a sound
    // stay (the darts, the jerks out of the box and against the pin, the look to the pointer); so do the yanks, which
    // never stop the moth
    const NF6 = chosen('D122.6');
    // a clock that runs into s and stops there, braking over d either side instead of stopping dead
    const brake = (t, s, d) => { if (!NF6) return Math.min(t, s); const x = (t - s + d) / (2 * d); return x <= 0 ? t : x >= 1 ? s : s - d + 2 * d * (x - x * x * x + 0.5 * x * x * x * x); };
    // Robin, voice note 2026-12-06-224506, on the figure: "it's almost like he's pulling the camera in and everything
    // else becomes static, and it's like he's sort of overwriting your mind as he pulls you in and everything else
    // starts to swirl. and his eyes, he's got tiny little eyes that kind of fix on you, and it lasts about 3 seconds
    // longer than one of the other ones, so add another 3 seconds to it and then all of a sudden it stops, resets
    // immediately and disappears", "the camera's sort of zooming into it slowly, and he's looking right at you. he's
    // got these kind of really dark, beady eyes, making like 1.5 times bigger. the butterflies stay the same size,
    // but he's bigger".
    //   D97 half as big again once out, the moths as they were (alt: D69's size)
    //   D98 three more seconds out in front: 9.8 s (alt: 6.8 s)
    //   D99 the sudden end: at the height of it, arms up and the swarm closed in, it is cut to its static form in
    //   a tenth of a second and is gone into the cocoon (alt: it lets go, sags and drifts back in as it is cocooned)
    //   D100 two small dark eyes that stay on the viewer, and its head comes up to look as it pulls (alt: no face)
    //   D101 the camera is drawn slowly in on it until the cut (alt: the usual lean to an open door)
    //   D102 the moths slow almost to a hover as the pull begins, then swirl round it faster and faster (the
    //   coordinator's reading of "everything else becomes static ... starts to swirl"; alt: the ring at its pace)
    // Robin, voice note 2026-12-07-090010, on the figure: "two or three seconds longer than normal", "but then all of a
    // sudden, he looks away and then slowly slides back. so at the moment, you've got him snapping straight back into
    // the box, but he slides back slowly. the camera jumps back within like 0.3, 0.2 seconds back to normal".
    //   D114 about 12 s out in front, the stare taking the extra time (the coordinator's reading; alt: 9.8 s)
    //   D115 at the height of the stare, PEAK, he looks away and lets go, everything on the screen is back to normal in
    //   a quarter of a second, and he slides slowly back into the box (alt: D99's cut)
    const TWELVE = NOFREEZE && chosen('D114'), AWAY = NOFREEZE && chosen('D115');
    // (D111) "he needs to pop out. as soon as he pops out, he needs to stare at you": out of the box in under half a
    // second with a small overshoot towards the viewer, and from then his head and eyes are on the viewer exactly, the
    // pointer ignored, until he looks away (alt: the slow rise, the head coming round at 1.3 s)
    const POP = NOFREEZE && chosen('D111');
    const HUGE = BIG && chosen('D97'), LONG = NOFREEZE && chosen('D98'), ENDCUT = NOFREEZE && chosen('D99') && !AWAY;
    const HAT = FIG && chosen('D132'); let hat = null;
    const EYES = FIG && chosen('D100'), CAMPULL = NOFREEZE && chosen('D101'), SWIRL = NOFREEZE && chosen('D102');
    // (D99, D115) the script crawls through a long stretch on the director's time, so what hangs and sways is on that time
    const CRAWL = ENDCUT || AWAY;
    const LINGER = TWELVE ? 7.2 : LONG ? 5 : 2, LOST = FIG ? HOLD[0][1] : 0;
    // (D99) the cut: asked of the director CUT_D before the end, on the script's moment CUT_S (arms up, the swarm
    // closed in: STOP). The pull runs from PULL0 to the cut, on the director's time. (D115) PEAK: the height of the
    // stare, when he looks away, on the script's REL
    const TOT = PRESENT + LINGER, CUT_D = 0.1, CUT_AT = TOT - CUT_D, CUT_S = 2.855, PULL0 = 3.6, PEAK = TOT - 3.9;
    const LIFT = 2.45, STOP = 2.85, REL = 2.86, RET_F = 3.0, HEAD_AT = 1.32;
    const pullAt = (x) => (AWAY ? kit.smooth(PULL0, PEAK, x) * (1 - kit.smooth(PEAK, PEAK + 0.15, x))
      : kit.smooth(PULL0, CUT_AT, x) * (ENDCUT ? 1 : 1 - kit.smooth(TOT - 1.9, TOT - 1.4, x)));
    // (D112) the stare builds from the pop to its height (D115's look-away, or the end) on the director's time: a
    // little at once, the rest gathering towards the end (u), and let go in 0.15 to 0.25 s
    const DOLLY = NOFREEZE && chosen('D112');
    const BLD0 = 0.55, END_B = AWAY ? PEAK : ENDCUT ? CUT_AT : TOT - 1.9;
    const buildU = (x) => Math.pow(clamp01((x - BLD0) / (END_B - BLD0)), 1.6);
    const letGo = (x, d) => (AWAY ? 1 - kit.smooth(PEAK, PEAK + d, x) : ENDCUT ? 1 : 1 - kit.smooth(TOT - 1.9, TOT - 1.4, x));
    const focus6 = new THREE.Vector3();
    // (D113) the screen as he stares (render/pipeline.js draws it): the edges blur and swirl, static builds, the
    // fisheye comes up, and the shake comes in late; each 0 to 1, dropped in 0.15 s at the look-away
    const FX = NOFREEZE && chosen('D113');
    const screen6 = { blur: 0, swirl: 0, noise: 0, fish: 0, shake: 0, tunnel: 0 };
    // (D126) the static comes up from nothing: barely there for the stare's first second, full only at its height.
    // (D127) tunnel vision: black closes in from the edges over the stare until only he is left, and clears with the
    // static; main.js centres it on .focus and sizes the window from .focusR
    const NOISE0 = FX && chosen('D126'), TUNNEL = FX && chosen('D127');
    // (D116) the music under the stare (audio/score.js): a 'stare' cue about every 1.9 s from the pop, stronger each
    // time, and 'away' at the look-away; on the director's time
    const MUSIC = NOFREEZE && chosen('D116');
    let prevS = -1;
    // (D117) "he needs to move a bit more ... a few more surreal movements". Through the stare, on the director's time as
    // a fraction of it, each let go slowly as he slides back:
    //   the head tips over, about the line of sight, further than a neck goes, then slowly over to the other side
    //   the turn under the head: the body tilts and turns away beneath the head, which stays on the viewer, and comes back
    //   the legs drawn up: one knee to the chest, then the other, as if he sat on nothing
    //   the reach: one arm comes down out of the raise and reaches out to the viewer, the fingers spread
    const SURREAL = LIMP && POP && chosen('D117');
    const sur = { tip: 0, roll: 0, turn: 0, leg: [0, 0], reach: 0 };
    const REACH = [0.3, 1.45, 0.08, 0.95, 0, 0], DRAWN = [0.12, 1.35, 2.2];
    // (D115) how far he has looked away, and (D111) how fully he stares, on the director's time
    let awayNow = 0, stareNow = 0;
    // (D111) the pop: out along his path in 0.43 s from REPLAY_AT, overshooting by about 5%, which carries him a
    // little past his place towards the viewer and back. It starts from rest and is quickest 0.12 s in, near halfway
    // out: leaving at full speed took him through the door's boards while the door was still swinging
    const popU = (tt) => { const u = clamp01((tt - REPLAY_AT) / 0.43); return u * u * (9 - 14 * u + 6 * u * u); };
    let pullNow = 0, swirlNow = 0;
    // (D102) how far round the ring the moths are ahead of (or behind) their usual pace: slower, then far faster
    const swirlAt = (() => {
      const H = 1 / 60, n = Math.round(TOT / H), tab = [0];
      const f = (x) => -0.75 * kit.smooth(PULL0, PULL0 + 0.6, x) * (1 - kit.smooth(PULL0 + 1.2, PULL0 + 2.6, x)) + 2.4 * pullAt(x) ** 2;
      for (let i = 0; i < n; i++) tab.push(tab[i] + f((i + 0.5) * H) * H);
      return (x) => { if (x <= 0) return 0; const g = Math.min(n - 1e-6, x / H), i = Math.floor(g); return tab[i] + (tab[i + 1] - tab[i]) * (g - i); };
    })();
    const slowed = (() => {
      // the rate dips between A and B (director time) by as much as loses LOST + LINGER seconds of script
      const A0 = 1.0, A1 = 1.5, B0 = TOT - 1.9, B1 = TOT - 1.4, END = TOT, H = 1 / 240, n = Math.round(END / H);
      if (AWAY) {
        // (D115) the pace drops to PA from A0 as before, by as much as brings the script to REL (he lets go) at PEAK;
        // there it rises to PS over 0.3 s, so the slide back fills the time to the end, and to full pace over the last
        // 0.7 s, where the script is where it always was at the end. Never still
        const sA = (x) => kit.smooth(A0, A1, x), sD = (x) => kit.smooth(PEAK, PEAK + 0.3, x), sE = (x) => kit.smooth(TOT - 0.7, TOT, x);
        let IAp = 0, IAt = 0, IDt = 0, IEt = 0;
        for (let i = 0; i < n; i++) {
          const x = (i + 0.5) * H, a = sA(x) * H;
          IAt += a; if (x < PEAK) IAp += a; IDt += sD(x) * H; IEt += sE(x) * H;
        }
        const PA = 1 - (PEAK - REL) / IAp, PS = (PRESENT - LOST - TOT + (1 - PA) * IAt + PA * IDt - IEt) / (IDt - IEt), tab = [0];
        for (let i = 0; i < n; i++) { const x = (i + 0.5) * H; tab.push(tab[i] + (1 - (1 - PA) * sA(x) + (PS - PA) * sD(x) + (1 - PS) * sE(x)) * H); }
        return (x) => {
          if (x <= 0) return x;
          if (x >= END) return tab[n] + (x - END);
          const f = x / H, i = Math.min(n - 1, Math.floor(f));
          return tab[i] + (tab[i + 1] - tab[i]) * (f - i);
        };
      }
      if (ENDCUT) {
        // (D99) no return to play: the pace drops to P1 as before, then again from the start of the pull to
        // whatever brings the script to CUT_S as the cut is asked for. If no one cuts, it runs on at full pace
        const P1 = 0.49, m = Math.round(CUT_AT / H), sA = (x) => kit.smooth(A0, A1, x), sC = (x) => kit.smooth(PULL0, PULL0 + 0.8, x);
        let IA = 0, IC = 0;
        for (let i = 0; i < m; i++) { IA += sA((i + 0.5) * H) * H; IC += sC((i + 0.5) * H) * H; }
        const P2 = P1 - (CUT_AT - (1 - P1) * IA - CUT_S) / IC, tab = [0];
        for (let i = 0; i < m; i++) { const x = (i + 0.5) * H; tab.push(tab[i] + (1 - (1 - P1) * sA(x) - (P1 - P2) * sC(x)) * H); }
        return (x) => {
          if (x <= 0) return x;
          if (x >= CUT_AT) return tab[m] + (x - CUT_AT);
          const f = x / H, i = Math.min(m - 1, Math.floor(f));
          return tab[i] + (tab[i + 1] - tab[i]) * (f - i);
        };
      }
      const win = (x) => kit.smooth(A0, A1, x) * (1 - kit.smooth(B0, B1, x));
      let area = 0;
      for (let i = 0; i < n; i++) area += win((i + 0.5) * H) * H;
      const dip = (LOST + LINGER) / area, tab = [0];
      for (let i = 0; i < n; i++) tab.push(tab[i] + (1 - dip * win((i + 0.5) * H)) * H);
      return (x) => {
        if (x <= 0) return x;
        if (x >= END) return x - LOST - LINGER;
        const f = x / H, i = Math.min(n - 1, Math.floor(f));
        return tab[i] + (tab[i + 1] - tab[i]) * (f - i);
      };
    })();
    const clock = NOFREEZE ? slowed : M.freeze(HOLD);
    // (D80) how far the director's time is ahead of the script's: the moths' rings and wings run on the sum
    let ahead = 0;
    // a move that was a cut in held steps: under D80 an ease over three times as long
    const stepUp = (tt, at, d, n) => (NOFREEZE ? kit.smooth(at, at + 3 * d, tt) : M.snap(tt, at, d, n));
    const FS = 0.85;                                        // the figure's size, about 0.6 tall
    const FO = new THREE.Vector3(0.04, BIG ? 0.02 : -0.03, HUGE ? 0.92 : BIG ? 0.72 : 0.56);   // out in front, in the middle of the ring (D69: further out)
    const FB = new THREE.Vector3(0.06, -0.12, -0.62);       // where it rises from, low at the back
    const CC = new THREE.Vector3(0.04, -0.03, -0.62);       // the cocoon
    let eyeMeshes = null;
    const ev1 = new THREE.Vector3(), ev2 = new THREE.Vector3(), ev3 = new THREE.Vector3(), ev4 = new THREE.Vector3(), ev5 = new THREE.Vector3(), evq = new THREE.Quaternion();
    const fig = { on: FIG, glow: 0, grow: 1, fed: 0, eyeK: 0, pos: new THREE.Vector3(), centre: new THREE.Vector3(),
      arms: [[], []], q: new THREE.Quaternion() };
    // the eight it feeds on: on the ring by then, none of the three that dart
    const FEED = FIG ? [2, 4, 8, 10, 12, 14, 16, 19].map((i, k) => {
      const m = fl[i - 1]; m.feed = 1.4 + k * 0.1; m.feedK = k; return m;
    }).filter((m) => m.a < m.feed - 0.05) : [];
    const FEED_D = 0.65, FEED_AT = 0.62;                     // how long a visit takes; when it reaches the chest
    // in FIG, the settle's dead stop is on the warped clock
    if (FIG) for (const m of fl) m.stop -= HOLD[0][1];
    const FSTOP = Math.min(...fl.map((m) => m.stop));   // the cocoon's dead stop
    // the cocoon: each moth its own place on a long egg round the figure, wing over wing in four layers
    const CR = new THREE.Vector3(0.1, 0.3, 0.115);
    for (const m of fl) {
      const k = m.i - 1, y = 1 - 2 * (k + 0.5) / fl.length;
      m.cy = y; m.cr = Math.sqrt(1 - y * y); m.cphi = k * GOLD + r.range(-0.25, 0.25);
      m.lay = 1 + 0.12 * ((k * 7) % 4) / 3;
      m.thC = -0.3 + 0.12 * m.dw;                             // wings bent round the egg, tips in
      m.scC = m.sz * 0.56;
      m.opens = m.i % 5 === 0;                               // woken, these open their wings
    }

    let figParts = null;
    // (D67) the figure's side in the root, which the torso is widest across, and its scale for the girth
    const LAT = new THREE.Vector3(1, 0, 0);
    // (D68) where it hangs from (figure space, the back of the neck), world down in figure space, and temps
    const PH = new THREE.Vector3(0, 0.215, -0.02), DN = new THREE.Vector3(0, -1, 0);
    const fe2 = new THREE.Euler(), pq = new THREE.Quaternion(), yq = new THREE.Quaternion(), hv6 = new THREE.Vector3(), hv7 = new THREE.Vector3();
    let gR = 1;
    const girthR = () => gR;
    if (FIG) {
      const rig = makeRig(kit, { radial: THICK ? 12 : 10 });
      const prof = (pts) => (u) => {
        for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (u - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
        return pts[pts.length - 1][1];
      };
      let spine, arm, fing, leg, across = null;
      if (THICK) {
        // D67: one body with volume (radii in figure units, scaled with it by the girth). The torso runs on a
        // curve from inside the head down to the crotch, so its flat end is hidden in the head, and is wider
        // than deep (across, turned to the figure's side): shoulders, a chest, a waist, hips. Each arm starts
        // inside the chest and runs through shoulder, elbow and wrist into the hand; each leg starts inside
        // the pelvis and runs through hip, knee and ankle to the toe; each finger starts inside the palm. On a
        // curve, a bend is spread over several bones, so no joint thins and no pose opens a gap.
        spine = rig.rod(12, { radius: prof([[0, 0.013], [1 / 6, 0.0135], [2 / 6, 0.031], [0.5, 0.034], [4 / 6, 0.026], [5 / 6, 0.031], [1, 0.02]]),
          rings: 2, cap: 'round', toward: (T, u, out) => out.copy(LAT) });
        across = prof([[0, 1], [1 / 6, 1.05], [2 / 6, 1.55], [0.5, 1.35], [4 / 6, 1.22], [5 / 6, 1.35], [1, 1.2]]);
        arm = [0, 1].map(() => rig.rod(8, { radius: prof([[0, 0.016], [0.25, 0.0175], [0.4, 0.0142], [0.5, 0.0118], [0.6, 0.0124], [0.75, 0.0088], [0.88, 0.0102], [1, 0.0086]]),
          rings: 2, cap: 'point', capLen: 2.5 }));
        fing = [0, 1].map(() => [0, 1, 2].map(() => rig.rod(2, { radius: prof([[0, 0.0058], [0.5, 0.0045], [1, 0.0032]]), rings: 2, side: 6, cap: 'point', capLen: 0.5, jointed: true })));
        leg = [0, 1].map(() => rig.rod(8, { radius: prof([[0, 0.022], [0.25, 0.022], [0.42, 0.0162], [0.5, 0.0134], [0.6, 0.0142], [0.75, 0.0086], [0.86, 0.0094], [1, 0.0076]]),
          rings: 2, cap: 'point', capLen: 2 }));
      } else {
        spine = rig.rod(4, { radius: prof([[0, 0.004], [0.06, 0.019], [0.3, 0.014], [0.6, 0.021], [0.8, 0.008], [1, 0.0065]]), rings: 3, cap: 'point', capLen: 0.2, jointed: true });
        arm = [0, 1].map(() => rig.rod(3, { radius: prof([[0, 0.006], [0.3, 0.0085], [0.66, 0.0062], [1, 0.0042]]), rings: 3, cap: 'point', capLen: 0.3, jointed: true }));
        fing = [0, 1].map(() => [0, 1, 2].map(() => rig.rod(2, { radius: prof([[0, 0.0038], [0.5, 0.0026], [1, 0.0014]]), rings: 2, side: 6, cap: 'point', capLen: 0.4, jointed: true })));
        leg = [0, 1].map(() => rig.rod(3, { radius: prof([[0, 0.0095], [0.33, 0.0066], [0.66, 0.0046], [1, 0.0024]]), rings: 3, cap: 'point', capLen: 0.3, jointed: true }));
      }
      const glowU = uniform(0), haloU = uniform(0);
      const figMat = kit.mat(BRIGHT ? '#F2F0F6' : '#E9E7EE', { rough: 0.55 });
      {
        const rim = float(1).sub(abs(dot(normalView, normalize(positionView.negate())))).pow(1.4);
        // (D70: lit from inside, the whole body glowing and the rim most)
        if (BRIGHT) figMat.emissiveNode = color('#F3EEFF').mul(glowU.mul(rim.mul(0.6).add(0.7))).mul(float(1).sub(U.grey));
        else figMat.emissiveNode = color('#F1ECFF').mul(glowU.mul(rim.mul(0.8).add(0.2))).mul(float(1).sub(U.grey));
      }
      const skin = rig.build(figMat);
      skin.frustumCulled = false;
      root.add(skin);
      const head = kit.mesh(new THREE.SphereGeometry(1, 18, 12), figMat);
      root.add(head);
      // (D132) a Santa hat, in head space for a head 0.026 x 0.043 x 0.03 (scaled with the head): a red cone from a
      // white fur brim round the crown, flopping back away from the face, a white bobble at its tip. Red and white
      // in the performance, pale grey with everything else at rest
      if (HAT) {
        const greyed = (hex) => { const m = kit.mat(hex, { rough: 0.9 }); const c = color(hex); m.colorNode = mix(c, vec3(luminance(c).mul(0.42).add(0.36)), U.grey); return m; };
        const red = greyed('#B3201C'), fur = greyed('#F2EFEA');
        hat = new THREE.Group();
        const brim = kit.mesh(new THREE.TorusGeometry(0.025, 0.0075, 8, 24), fur);
        brim.rotation.x = Math.PI / 2; brim.position.y = 0.022; brim.scale.set(0.95, 1.1, 1);
        const flop = new THREE.Group(); flop.position.y = 0.024; flop.rotation.x = -0.75;
        const cone = kit.mesh(new THREE.ConeGeometry(0.025, 0.09, 18, 1, true), red);
        cone.position.y = 0.045;
        const bob = kit.mesh(new THREE.SphereGeometry(0.0115, 12, 8), fur);
        bob.position.y = 0.092;
        flop.add(cone, bob); hat.add(brim, flop);
        hat.traverse((o) => { o.frustumCulled = false; });
        root.add(hat);
      }
      // (D100) two small dark beads for eyes, on the head's own surface, kept turned to the viewer
      if (EYES) {
        const eyeMat = kit.mat('#07060A', { rough: 0.2 });
        eyeMeshes = [0, 1].map(() => { const e = kit.mesh(new THREE.SphereGeometry(1, 10, 8), eyeMat); e.scale.setScalar(0); e.frustumCulled = false; root.add(e); return e; });
      }
      // the halo: added light on a quad that faces the camera, gone well before its edge
      const haloMat = kit.mat('#000000', { rough: 1, opacity: 0.999 });
      // added to the colour only: the alpha already there is kept, so a see-through canvas (the lab) stays clear
      haloMat.blending = THREE.CustomBlending;
      haloMat.blendEquation = THREE.AddEquation; haloMat.blendSrc = THREE.OneFactor; haloMat.blendDst = THREE.OneFactor;
      haloMat.blendSrcAlpha = THREE.ZeroFactor; haloMat.blendDstAlpha = THREE.OneFactor;
      {
        const d = length(uv().sub(0.5)).mul(2), fall = smoothstep(1, 0, d).pow(2.2);
        haloMat.outputNode = vec4(color('#CFC2FF').mul(fall.mul(haloU)).mul(float(1).sub(U.grey)), 1);
      }
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haloMat);
      halo.castShadow = false; halo.receiveShadow = false; halo.frustumCulled = false; halo.renderOrder = 2;
      halo.raycast = () => {};
      root.add(halo);
      figParts = { rig, spine, arm, fing, leg, across, glowU, haloU, skin, head, halo };
    }

    // Posing it. Figure space: the pelvis at the origin, y up, facing +z; FM takes it to the root.
    const SH = 0.205, SHX = 0.062, HIPX = 0.028;
    const L_UP = 0.15, L_FORE = 0.15, L_HAND = 0.045, L_FING = 0.06, L_THIGH = 0.17, L_SHIN = 0.17, L_FOOT = 0.055;
    const L_PALM = 0.03, L_FING_T = 0.042;                  // (D67) the palm, and the shorter fingers out of it
    const FM = new THREE.Matrix4(), FMi = new THREE.Matrix4(), fe = new THREE.Euler(), fsv = new THREE.Vector3();
    const fv = () => new THREE.Vector3();
    const SP = Array.from({ length: 5 }, fv), AP = [0, 1].map(() => Array.from({ length: 4 }, fv));
    const FP = [0, 1].map(() => [0, 1, 2].map(() => Array.from({ length: 3 }, fv))), LP = [0, 1].map(() => Array.from({ length: 4 }, fv));
    // (D67) the curves the thick body is drawn on: the torso head to crotch, each arm chest to hand, each leg pelvis to toe
    const TP = Array.from({ length: 7 }, fv), AR = [0, 1].map(() => Array.from({ length: 5 }, fv)), LR = [0, 1].map(() => Array.from({ length: 5 }, fv));
    const hc = fv(), hq = new THREE.Quaternion(), he = new THREE.Euler(0, 0, 0, 'YXZ');
    const ud = fv(), pd = fv(), fd = fv(), sv = fv(), td = fv(), tgt = fv(), dk = fv();
    // a direction d bent towards `toward` by angle b (perpendicular part of toward, in the plane of the two)
    function bendDir(out, d, toward, b) {
      pd.copy(toward).addScaledVector(d, -toward.dot(d));
      if (pd.lengthSq() < 1e-6) pd.set(0, 1, 0).addScaledVector(d, -d.y);
      pd.normalize();
      return out.copy(d).multiplyScalar(Math.cos(b)).addScaledVector(pd, Math.sin(b)).normalize();
    }
    // o: { pos, yaw, grow, hunch, head: [yaw, pitch] in figure space, arms: [[ab, fw, bend, splay, curl, in]],
    //      legs: [[spread, fw, bend]] }
    function posture(o) {
      if (LIMP) {
        // (D68) turned about the point it hangs from, at the back of the neck, so it swings from there
        fe.set(o.pitch, o.yaw, o.roll, 'YXZ');
        fig.q.setFromEuler(fe);
        fe2.set(o.pitch, 0, o.roll, 'YXZ'); pq.setFromEuler(fe2); fe2.set(0, o.yaw, 0, 'YXZ'); yq.setFromEuler(fe2);
        hv6.copy(PH).sub(hv7.copy(PH).applyQuaternion(pq)).applyQuaternion(yq).multiplyScalar(FS * o.grow * o.limp);
        FM.compose(hv6.add(o.pos), fig.q, fsv.setScalar(FS * o.grow));
        DN.set(0, -1, 0).applyQuaternion(pq.copy(fig.q).invert());
      } else {
        fe.set(0.06 * o.hunch, o.yaw, 0);
        fig.q.setFromEuler(fe);
        FM.compose(o.pos, fig.q, fsv.setScalar(FS * o.grow));
      }
      FMi.copy(FM).invert();
      LAT.set(1, 0, 0).applyQuaternion(fig.q);
      const h = o.hunch;
      SP[0].set(0, 0, 0); SP[1].set(0, 0.07, -0.004); SP[2].set(0, 0.15, 0.004 + 0.012 * h);
      SP[3].set(0, SH + 0.008 - 0.008 * h, 0.022 * h); SP[4].set(0, SH + 0.042 - 0.014 * h, 0.006 + 0.04 * h);
      for (let s = 0; s < 2; s++) {
        const sg = s ? -1 : 1, [ab, fw, bend, splay, curl, inw] = o.arms[s], A = AP[s];
        // (D67: the arm's root inside the chest, the shoulder inside the torso's width)
        if (THICK) { A[0].set(sg * 0.014, SH - 0.026, 0.004 + 0.01 * h); A[1].set(sg * 0.056, SH - 0.014, 0.008 * h); }
        else { A[0].set(sg * 0.016, SH - 0.004, 0.012 * h); A[1].set(sg * SHX, SH - 0.01, 0.008 * h); }
        ud.set(sg * Math.sin(ab), -Math.cos(ab) * Math.cos(fw), Math.cos(ab) * Math.sin(fw));
        A[2].copy(A[1]).addScaledVector(ud, L_UP);
        tgt.set(-sg * lerp(0.25, 0.9, inw), lerp(0.15, 0.5, inw), lerp(1, 0.35, inw));
        if (LIMP) tgt.y += 2.5 * o.sag;                       // (D68) lifted by the wrists, the elbows sag
        bendDir(fd, ud, tgt, bend);
        A[3].copy(A[2]).addScaledVector(fd, L_FORE);
        // the hand: three long fingers fanned from the wrist, curled the way the forearm bends
        bendDir(td, fd, tgt, 0.25 * curl);
        if (LIMP) td.lerp(DN, 0.6 * o.limp * (s ? 1 : 1 - 0.7 * (o.reach || 0))).normalize();   // (D68) the hand dangles from the wrist (D117: less as it reaches)
        sv.crossVectors(td, pd).normalize();
        // (D67: a palm, and shorter, thicker fingers rooted inside it)
        if (THICK) AR[s][4].copy(A[3]).addScaledVector(td, L_PALM);
        for (let k = 0; k < 3; k++) {
          const F = FP[s][k];
          dk.copy(td).addScaledVector(sv, splay * (k - 1)).normalize();
          if (THICK) {
            F[0].copy(A[3]).addScaledVector(td, 0.4 * L_PALM);
            F[1].copy(A[3]).addScaledVector(dk, 1.2 * L_PALM);
          } else {
            F[0].copy(A[3]);
            F[1].copy(A[3]).addScaledVector(dk, L_HAND);
          }
          bendDir(dk, dk, tgt, curl);
          F[2].copy(F[1]).addScaledVector(dk, (THICK ? L_FING_T : L_FING) * (k === 1 ? 1.15 : 1));
        }
      }
      for (let s = 0; s < 2; s++) {
        const sg = s ? -1 : 1, [sp, fw, bend] = o.legs[s], L = LP[s];
        // (D67: the leg's root inside the pelvis)
        if (THICK) { LR[s][0].set(sg * 0.012, 0.016, 0); L[0].set(sg * 0.026, -0.02, 0); }
        else L[0].set(sg * HIPX, -0.008, 0);
        ud.set(sg * Math.sin(sp), -Math.cos(sp) * Math.cos(fw), Math.cos(sp) * Math.sin(fw));
        L[1].copy(L[0]).addScaledVector(ud, L_THIGH);
        tgt.set(LIMP ? -sg * 0.32 * o.limp : 0, 0, -1);    // (D68: the shins slant in as they dangle)
        bendDir(fd, ud, tgt, bend);
        L[2].copy(L[1]).addScaledVector(fd, L_SHIN);
        // the feet hang, toes pointed
        tgt.set(LIMP ? -sg * 0.35 * o.limp : 0, 0, 1); bendDir(td, fd, tgt, 0.3);
        if (LIMP) td.lerp(DN, 0.45 * o.limp).normalize();     // (D68) the foot hangs from the ankle
        L[3].copy(L[2]).addScaledVector(td, L_FOOT);
      }
      // the head on the neck, turned in figure space and carried by the body
      hc.set(0, SH + 0.042 - 0.014 * h, 0.006 + 0.04 * h);
      he.set(o.head[1], o.head[0], LIMP ? o.head[2] : 0);
      hq.setFromEuler(he);
      // (D67: the torso's top end, inside the head)
      if (THICK) TP[0].set(0, 0.016, 0.004).applyQuaternion(hq).add(hc);
      // to the root, each joint kept out of the calendar's solids
      const R = FS * o.grow;
      const out = (p, r) => { p.applyMatrix4(FM); kit.keepOut(p, r * R + 0.01, 0); return p; };
      if (THICK) {
        SP.forEach((p, i) => out(p, i < 3 ? 0.036 : 0.02));
        out(TP[0], 0.03); TP[6].set(0, -0.03, 0); out(TP[6], 0.02);
        for (let i = 0; i < 5; i++) TP[5 - i].copy(SP[i]);
        for (let s = 0; s < 2; s++) {
          AP[s].forEach((p, i) => { out(p, i < 2 ? 0.018 : 0.013); AR[s][i].copy(p); });
          out(AR[s][4], 0.009);
          for (const F of FP[s]) { out(F[0], 0.006); out(F[1], 0.0055); out(F[2], 0.0035); }
          out(LR[s][0], 0.022);
          LP[s].forEach((p, i) => { out(p, i < 2 ? 0.022 : 0.01); LR[s][i + 1].copy(p); });
        }
      } else {
        SP.forEach((p, i) => out(p, i < 3 ? 0.022 : 0.01));
        for (let s = 0; s < 2; s++) {
          AP[s].forEach((p) => out(p, 0.009));
          for (const F of FP[s]) { F[0].copy(AP[s][3]); out(F[1], 0.004); out(F[2], 0.003); }
          LP[s].forEach((p) => out(p, 0.0095));
        }
      }
      fig.head.q.copy(fig.q).multiply(hq);
      fig.head.p.set(0, THICK ? 0.034 : 0.036, THICK ? 0.006 : 0.004).applyQuaternion(hq).add(hc).applyMatrix4(FM);
      kit.keepOut(fig.head.p, 0.045 * R + 0.01, 0);
      fig.centre.set(0, 0.04, 0.012).applyMatrix4(FM);
      fig.grow = o.grow;
    }
    fig.head = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
    // what the posture puts on the screen
    function drawFigure() {
      if (!figParts) return;
      const { spine, arm, fing, leg, across, rig, skin, head, halo, glowU, haloU } = figParts;
      const R = FS * fig.grow;
      if (THICK) {
        gR = R;
        spine.set(TP, { girth: girthR, across });
        for (let s = 0; s < 2; s++) { arm[s].set(AR[s], { girth: girthR }); for (let k = 0; k < 3; k++) fing[s][k].set(FP[s][k], { girth: girthR }); leg[s].set(LR[s], { girth: girthR }); }
      } else {
        spine.set(SP);
        for (let s = 0; s < 2; s++) { arm[s].set(AP[s]); for (let k = 0; k < 3; k++) fing[s][k].set(FP[s][k]); leg[s].set(LP[s]); }
      }
      rig.update();
      head.position.copy(fig.head.p); head.quaternion.copy(fig.head.q);
      if (THICK) head.scale.set(0.031 * R, 0.04 * R, 0.035 * R); else head.scale.set(0.026 * R, 0.043 * R, 0.03 * R);
      if (hat) { hat.position.copy(fig.head.p); hat.quaternion.copy(fig.head.q); hat.scale.set(head.scale.x / 0.026, head.scale.y / 0.043, head.scale.z / 0.03); }
      if (eyeMeshes) {
        // half way between where the head faces and where the viewer is, so they find the viewer before the head does
        ev1.copy(cam).sub(fig.head.p).normalize();
        ev2.set(0, 0, 1).applyQuaternion(fig.head.q);
        ev1.multiplyScalar(0.9 * (fig.eyeCam ?? 1)).add(ev2).normalize();
        if (fig.eyeFix) ev1.lerp(ev2.copy(cam).sub(fig.head.p).normalize(), fig.eyeFix).normalize();
        ev3.set(0, 1, 0).applyQuaternion(fig.head.q);
        ev4.crossVectors(ev3, ev1).normalize();
        evq.copy(fig.head.q).invert();
        for (let s = 0; s < 2; s++) {
          ev5.copy(ev1).addScaledVector(ev4, s ? -0.42 : 0.42).addScaledVector(ev3, 0.1).normalize();
          ev5.applyQuaternion(evq).multiply(head.scale).applyQuaternion(fig.head.q).multiplyScalar(0.94).add(fig.head.p);
          eyeMeshes[s].position.copy(ev5); eyeMeshes[s].scale.setScalar(0.0085 * R * fig.eyeK);
        }
      }
      halo.position.copy(fig.centre).lerp(SP[3], 0.5);
      halo.scale.setScalar(0.62 * R * (fig.haloK ?? 1));
      if (halo.parent) { halo.updateMatrixWorld(); halo.lookAt(camWorld); }
      glowU.value = fig.glow; haloU.value = (BRIGHT ? 0.65 : 0.34) * fig.glow;
      skin.visible = head.visible = halo.visible = true;
    }
    // where its head looks, as [yaw, pitch] in figure space, for a point in the root
    const lp6 = new THREE.Vector3(), gz6 = new THREE.Vector3();
    function headAt(p) {
      lp6.copy(p).applyMatrix4(FMi).sub(hc);
      return [Math.max(-1.2, Math.min(1.2, Math.atan2(lp6.x, lp6.z))), Math.max(-0.6, Math.min(0.6, Math.atan2(lp6.y, Math.hypot(lp6.x, lp6.z))))];
    }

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

    // the back to the eye point (the camera), the head along the way it is going (or up, when it comes
    // straight on)
    const UP = new THREE.Vector3(0, 1, 0), bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3();
    const B = new THREE.Matrix4();
    function orient(q, p, vel, eye = cam) {
      bz.copy(eye).sub(p).normalize();
      by.copy(vel).addScaledVector(bz, -bz.dot(vel));
      const sp = by.length(), vl = vel.length();
      const up = Math.max(0, 0.35 * vl - sp) + 1e-4;
      by.addScaledVector(UP, up).addScaledVector(bz, -bz.dot(UP) * up).normalize();
      bx.crossVectors(by, bz).normalize();
      by.crossVectors(bz, bx);
      return q.setFromRotationMatrix(B.makeBasis(bx, by, bz));
    }
    // where the static form faces: straight out of the door, a fixed point so a reload shows the same
    const EYE_S = new THREE.Vector3(0, 0, 6);

    // its postures: [abduct, forward, elbow, finger splay, curl, inward] per arm, [spread, forward, knee] per leg
    const HANG = [0.32, 0.12, 0.3, 0.35, 0.35, 0], OFFER = [0.55, 0.6, 0.5, 0.55, 0.15, 0], RAISE = [1.95, 0.35, 0.2, 0.75, 0.05, 0];
    const FOLD = [0.1, 0.32, 2.3, 0.22, 0.9, 1], LEGH = [0.05, 0.06, 0.14], LEGF = [0.03, 0.72, 1.5];
    const pst = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, limp: 0, sag: 0, reach: 0, grow: 1, hunch: 0.4, head: [0, 0, 0], arms: [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]], legs: [[0, 0, 0], [0, 0, 0]] };
    const mixA = (out, a, b, k) => { for (let i = 0; i < out.length; i++) out[i] = lerp(a[i], b[i], k); return out; };
    const FBz = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    function fbez(out, a, b, c, d, u) {
      const v = 1 - u;
      return out.set(0, 0, 0).addScaledVector(a, v * v * v).addScaledVector(b, 3 * v * v * u).addScaledVector(c, 3 * v * u * u).addScaledVector(d, u * u * u);
    }
    const SM = kit.smooth;
    // his arms: up at LIFT and down at REL. Under D80 both are eases (about 0.9 s up on the slowed clock, 0.6 s down), where they
    // were lunges that did most of the move in a frame
    const armK = (tt) => (ENDCUT ? SM(LIFT, CUT_S - 0.004, tt) : NOFREEZE ? SM(LIFT, LIFT + 0.36, tt) * (1 - SM(REL, REL + 0.6, tt)) : M.ease.lunge((tt - LIFT) / 0.16) * (1 - M.ease.lunge((tt - REL) / 0.25)));
    // the swarm's surge when it lifts its arms (and the integral of it, for the extra turn of the ring), and
    // the scatter when it lets go
    const iSmooth = (a, b, t) => { const x = (t - a) / (b - a); return x <= 0 ? 0 : x >= 1 ? (b - a) / 2 + (t - b) : (b - a) * (x * x * x - x * x * x * x / 2); };
    const surgeK = (t) => (FIG ? SM(LIFT, LIFT + 0.25, t) * (1 - SM(REL, REL + 0.3, t)) : 0);
    const surgeI = (t) => (FIG ? iSmooth(LIFT, LIFT + 0.25, t) - iSmooth(REL, REL + 0.3, t) : 0);
    const scatterK = (t) => (FIG ? M.ease.lunge((t - REL) / 0.14) * (1 - SM(REL + 0.2, RET_F + 0.15, t)) : 0);
    const fedAt = (m) => m.feed + FEED_D * FEED_AT;
    // the figure's performance on the warped clock: o = posture written into pst
    const ex = new THREE.Vector3(), aimV = new THREE.Vector3();
    // where it is carried on the live clock: out of the back to the middle of the ring, drifting, and back in
    function pathAt(tt, out) {
      const from = rep ? CC : FB;
      FBz[0].copy(from); FBz[1].copy(from).add(ex.set(0, 0.12, 0.25)); FBz[2].copy(FO).add(ex.set(0, 0, -0.35)); FBz[3].copy(FO);
      fbez(out, FBz[0], FBz[1], FBz[2], FBz[3], POP ? popU(tt) : SM(REPLAY_AT, 1.25, tt));
      out.y += 0.012 * Math.sin(1.9 * tt) * SM(0.8, 1.4, tt);
      out.x += 0.02 * kit.noise1(tt * 0.4, 71) * SM(0.6, 1.2, tt);
      if (CRAWL) {
        // (D99, D115) the script crawls through the long pull, so it hangs and sways on the director's time: never still
        const d = tt + ahead, k = kit.smooth(1.5, 3.2, d);
        out.x += 0.024 * Math.sin(0.8 * d + 1.3) * k; out.y += 0.017 * Math.sin(1.15 * d) * k; out.z += 0.02 * Math.sin(0.6 * d + 0.4) * k;
      }
      if (LIMP) {
        // (D68) a slow drift as it hangs, jerked up on its line when it lifts its arms, dropped when it lets go
        out.x += 0.03 * Math.sin(0.9 * tt + 0.6) * SM(0.9, 1.6, tt);
        out.z += 0.025 * Math.sin(0.7 * tt + 2.1) * SM(0.9, 1.6, tt);
        out.y += FS * (0.05 * stepUp(tt, LIFT, 0.034, 2) - 0.05 * stepUp(tt, REL, 0.05, 3));
      }
      if (tt > RET_F) {
        const ur = SM(RET_F, RET_F + 1.05, tt);
        FBz[0].copy(FO).y += 0.012 * Math.sin(1.9 * RET_F); FBz[0].x += 0.02 * kit.noise1(RET_F * 0.4, 71);
        if (LIMP) FBz[0].x += 0.03 * Math.sin(0.9 * RET_F + 0.6), FBz[0].z += 0.025 * Math.sin(0.7 * RET_F + 2.1);
        FBz[1].copy(FBz[0]).add(ex.set(0, 0.03, -0.3)); FBz[2].copy(CC).add(ex.set(0, 0, 0.45)); FBz[3].copy(CC);
        fbez(aimV, FBz[0], FBz[1], FBz[2], FBz[3], ur);
        out.lerp(aimV, SM(RET_F, RET_F + 0.12, tt));
      }
      return out;
    }
    // (D68) the limp hang. Its body swings from the neck the way the carry pushes it (a pendulum's lean,
    // atan of the acceleration over the pull of its line), and lags behind; its arms and legs swing the same
    // way and lag more, the heavy end arriving late. Critically damped springs: lag, never a wobble.
    //   0 body pitch, 1 body roll, 2 head pitch, 3 head roll, 4-7 arm pitch and roll, 8-9 elbows,
    //   10-13 leg pitch and roll, 14-15 knees, 16 the lift of the arms, 17 the offer
    // (D80) the springs step on the script's clock, which runs at about two fifths of its pace while he lingers: at the
    // usual 1/120 one frame in four would have no step and the hang would stand still for it, so the step is an eighth
    const LS = LIMP ? makeSprings(18, { omega: [4.2, 4.2, 5, 4.4, 3.4, 3.4, 3.8, 3.8, 4.5, 4.1, 3.9, 3.9, 3.5, 3.5, 3.4, 3.1, 10, 6], step: CRAWL ? 1 / 3840 : NOFREEZE ? 1 / 960 : 1 / 120 }) : null;
    const lpA = new THREE.Vector3(), lpB = new THREE.Vector3(), lpC = new THREE.Vector3();
    const GL = 12, cl6 = (x, a) => Math.max(-a, Math.min(a, x));
    function limpGoal(tt, g) {
      const hh = 1 / 60;
      pathAt(tt - hh, lpA); pathAt(tt, lpB); pathAt(tt + hh, lpC);
      lpA.add(lpC).addScaledVector(lpB, -2).multiplyScalar(1 / (hh * hh));
      const ax = cl6(lpA.x, 40), ay = cl6(lpA.y, 40), az = cl6(lpA.z, 40);
      const pz = cl6(Math.atan(az / GL), 0.6), rx = cl6(-Math.atan(ax / GL), 0.6);
      const sw = SM(0.7, 1.4, tt);
      g[0] = 0.16 * sw + pz + 0.05 * Math.sin(0.9 * tt + 1) * sw + 0.04 * kit.noise1(tt * 0.6, 131);
      g[1] = rx + (0.06 + 0.1 * Math.sin(1.25 * tt)) * sw + 0.05 * kit.noise1(tt * 0.5, 133);
      const lift = stepUp(tt, HEAD_AT, 0.1, 3) * (1 - 0.6 * SM(REL, REL + 0.4, tt));
      g[2] = lerp(lerp(0.85, 0.35, lift), 0.08, EYES ? pullNow : 0) + 0.4 * pz;   // (D100) up to the viewer as it pulls
      g[3] = (0.24 + 0.22 * Math.sin(0.8 * tt + 0.5) + 0.14 * kit.noise1(tt * 0.7, 137)) * (1 - 0.4 * lift) + 0.6 * rx;
      for (let s = 0; s < 2; s++) {
        g[4 + s] = 1.25 * pz + 0.05 * kit.noise1(tt * 0.8, 141 + s);
        g[6 + s] = 1.25 * rx + 0.05 * kit.noise1(tt * 0.8, 143 + s);
        g[8 + s] = 0.28 + cl6(-ay * 0.03, 0.5) + 0.12 * kit.noise1(tt * 0.6, 145 + s);
        g[10 + s] = 1.15 * pz + 0.04 * kit.noise1(tt * 0.7, 147 + s);
        g[12 + s] = 1.15 * rx + 0.04 * kit.noise1(tt * 0.7, 149 + s);
        g[14 + s] = 0.34 + 0.34 * s + cl6(-ay * 0.035, 0.6) + 0.12 * kit.noise1(tt * 0.5, 151 + s);
      }
      g[16] = armK(tt);
      g[17] = 0.5 * SM(1.3, 1.6, tt) * (1 - SM(LIFT - 0.06, LIFT, tt));
    }
    function figureAt(tt, mode, look, k, wk) {
      const o = pst;
      // static, or a replay that has not set off yet: folded in the cocoon
      const yk = (seed, a) => a * M.yank(tt, seed, { every: 1.1, chance: 0.6, hit: 0.04, hold: 0.3, back: 0.7, from: 0.5 });
      let fold, glow;
      o.yaw = 0.22 * kit.noise1((tt + (CRAWL ? ahead : 0)) * 0.35, 73);
      o.hunch = 0.4;
      if (mode === 'static') {
        o.pos.copy(CC); o.yaw = 0.1; fold = 1; o.grow = 1;
        glow = 0.18 + (wk ? 0.55 * wk.wake : 0);
      } else {
        const t0 = REPLAY_AT;
        pathAt(tt, o.pos);
        fold = rep ? 1 - SM(t0, 0.9, tt) : 0;
        if (rep) o.yaw = lerp(0.1, o.yaw, SM(t0, 0.8, tt));
        o.grow = (rep ? 1 : lerp(0.72, 1, SM(t0, POP ? 0.4 : 0.6, tt))) + 0.12 * SM(LIFT, LIFT + 0.4, tt) * (1 - SM(REL, REL + 0.35, tt));
        o.hunch = 0.4 + 0.6 * SM(REL, REL + 0.3, tt) * (1 - SM(RET_F + 0.3, RET_F + 1, tt));
        // (D69) bigger once it is out, back to its size as it goes in
        if (BIG) o.grow *= 1 + (HUGE ? 1.175 : 0.45) * (POP ? SM(0.22, 0.6, tt) : SM(0.35, 1.15, tt)) * (1 - SM(RET_F, RET_F + 0.9, tt));
        // fed: each moth that reaches its chest steps the glow up, in two frames (D122.6: over 0.15 s)
        let fed = 0;
        for (const m of FEED) fed += NF6 ? kit.smooth(fedAt(m), fedAt(m) + 0.15, tt) : M.snap(tt, fedAt(m), 0.034, 2);
        glow = (rep ? lerp(0.18, 0.3, SM(t0, 0.6, tt)) : 0.3 * SM(t0, 0.9, tt)) + 0.11 * fed + 0.45 * SM(LIFT, LIFT + 0.2, tt) - 0.3 * SM(REL, REL + 0.3, tt);
        if (BRIGHT) glow = Math.min(0.9, glow + 0.25 * SM(t0, 0.9, tt) * (1 - SM(RET_F, RET_F + 1, tt)));   // (D70) brighter while it is out, never blown out
        if (tt > RET_F) {
          // back into the box, folding as it goes
          const ur = SM(RET_F, RET_F + 1.05, tt);
          fold = SM(RET_F + 0.15, RET_F + 1.1, tt);
          o.yaw = lerp(o.yaw, 0.1, ur);
          // inside, it still heaves and turns until the cocoon stops dead, landing on the static form
          const hv = Math.min(tt, FSTOP) - FSTOP, hk = SM(RET_F + 0.7, RET_F + 1.1, tt);
          // (D80) the heave dies away into the stop where it was cut off mid-swing
          const hq = NOFREEZE ? hk * (1 - SM(FSTOP - 0.3, FSTOP, tt)) : hk;
          o.grow += 0.04 * Math.sin(5 * hv) * hq; o.yaw += 0.3 * Math.sin(2.3 * hv) * hq;
        }
        glow = lerp(glow, 0.18, k);
      }
      // arms: hanging and yanked, offered to the moths, raised, folded over the chest
      const lv = LIMP && mode !== 'static' ? LS.advance(tt, limpGoal) : null;
      // (D68) the lift is a jerk on its line, not sprung: the arms are snatched up and let drop (two snaps)
      const kl = lv ? armK(tt) : 0;
      o.limp = lv ? 1 - fold : 0; o.sag = kl * (1 - fold);
      if (LIMP) {
        o.pitch = lv ? lerp(lv[0], 0.06 * o.hunch, fold) : 0.06 * o.hunch;
        o.roll = lv ? lv[1] * (1 - fold) : 0;
        if (lv) o.hunch = lerp(0.85, o.hunch, fold), o.yaw += 0.18 * Math.sin(0.8 * tt) * (1 - fold);
        if (SURREAL && lv) { o.yaw += sur.turn * (1 - fold); o.roll += sur.roll * (1 - fold); }   // (D117) the turn under the head
      }
      o.reach = SURREAL && lv ? sur.reach * (1 - fold) : 0;
      for (let s = 0; s < 2; s++) {
        const a = o.arms[s];
        if (lv) {
          // (D68) hanging limp: each arm swings from the shoulder as the body swings, lagging after it
          const sg = s ? -1 : 1;
          a[0] = Math.max(-0.05, 0.12 + sg * (lv[6 + s] - lv[1])); a[1] = lv[0] - lv[4 + s] + 0.02; a[2] = lv[8 + s];
          a[3] = 0.3; a[4] = 0.5; a[5] = 0;
          mixA(a, a, OFFER, lv[17]);
          mixA(a, a, RAISE, kl); a[2] += 0.6 * kl; a[0] -= 0.25 * kl;
          if (SURREAL && s === 0) mixA(a, a, REACH, sur.reach);
          mixA(a, a, FOLD, fold);
          const l = o.legs[s];
          l[0] = Math.max(0, 0.07 + 0.03 * s + sg * (lv[12 + s] - lv[1])); l[1] = lv[0] - lv[10 + s] + (s ? 0.16 : -0.02); l[2] = lv[14 + s];
          if (SURREAL) mixA(l, l, DRAWN, sur.leg[s]);
          mixA(l, l, LEGF, fold);
          continue;
        }
        mixA(a, HANG, OFFER, mode === 'static' ? 0 : SM(1.3, 1.6, tt) * (1 - SM(LIFT - 0.06, LIFT, tt)));
        if (mode !== 'static') {
          const kl = armK(tt);
          mixA(a, a, RAISE, kl);
          a[0] += yk(81 + s, 0.22 * (1 - fold)); a[2] += yk(91 + s, 0.3 * (1 - fold));
        }
        mixA(a, a, FOLD, fold);
        const l = o.legs[s];
        mixA(l, LEGH, LEGF, fold);
        if (mode !== 'static') { l[1] += yk(101 + s, 0.18 * (1 - fold)); l[2] += yk(111 + s, 0.25 * (1 - fold)); }
      }
      // woken in the cocoon: the fingers flex and it leans to the pointer
      if (wk) for (let s = 0; s < 2; s++) { o.arms[s][4] += 0.5 * wk.wake * (0.5 + 0.5 * Math.sin(wk.t * 2.3 + s)); o.arms[s][3] += 0.2 * wk.wake; }
      // the head: down at the moths, then turned to the viewer in a few frames, and held
      o.head[0] = 0; o.head[1] = 0;
      posture(o);
      const hv = headAt(look);
      const hk = mode === 'static' || rep ? 1 : stepUp(tt, HEAD_AT, 0.1, 3);
      o.head[0] = lerp(-0.55 + 0.1 * kit.noise1(tt * 0.5, 77), hv[0], hk);
      o.head[1] = lerp(-0.4, hv[1], hk);
      if (lv) {
        // (D68) the head hangs forward and lolls, lifted to the viewer for a while, with lag
        const hp = EYES ? pullNow : 0;
        o.head[0] *= lerp(0.7, 1, hp); o.head[1] = lerp(lv[2], o.head[1], fold); o.head[2] = lv[3] * (1 - fold) * (1 - 0.7 * hp);
      } else o.head[2] = 0;
      if (POP && mode !== 'static' && stareNow > 0) {
        // (D111) the stare: the head turned exactly onto the viewer from where it sits on the body now (the roll, about
        // the line of sight, is left to the hang). Pitch is down for positive values: forward is (cos p sin y, -sin p, cos p cos y)
        lp6.copy(cam).applyMatrix4(FMi).sub(hc);
        const sk = stareNow * (1 - fold);
        o.head[0] = lerp(o.head[0], Math.atan2(lp6.x, lp6.z), sk);
        o.head[1] = lerp(o.head[1], Math.atan2(-lp6.y, Math.hypot(lp6.x, lp6.z)), sk);
      }
      if (SURREAL && mode !== 'static') o.head[2] += sur.tip * (1 - fold);   // (D117) the head tips over
      if (AWAY && mode !== 'static') {
        // (D115) at the height of the stare he looks away: the head turns aside and drops in a quarter of a second, and
        // stays turned as he slides back in
        const ak = awayNow * (1 - fold);
        o.head[0] = lerp(o.head[0], 1.05, ak); o.head[1] = lerp(o.head[1], 0.55, ak); o.head[2] += 0.3 * ak;
      }
      posture(o);
      fig.glow = Math.max(0, glow);
      fig.eyeK = mode === 'static' ? 0 : 1 - fold;
      fig.eyeCam = mode === 'static' ? 1 : 1 - awayNow;   // (D115) the eyes go with the head when he looks away
      fig.eyeFix = POP && mode !== 'static' ? stareNow : 0;  // (D111) and on the viewer exactly while he stares
      // D97: the halo is a quad of light, and at half as big again its corners crossed the door's face for a frame as
      // he came through (clip check, 0.029 deep at 0.72 s). It keeps the size it had under D69 until he is clear.
      { const g = POP ? SM(0.22, 0.6, tt) : SM(0.35, 1.15, tt), c = POP ? SM(0.55, 0.9, tt) : SM(1.1, 2.0, tt); fig.haloK = HUGE && mode !== 'static' ? lerp((1 + 0.45 * g) / (1 + 1.175 * g), 1, c * (1 - fold)) : 1; }
      // (D111) coming out this fast, even at that size, and at 0.7 of it, the quad touched the door's boards as the door
      // swung (clip check, 0.20 and 0.22 s); it starts from almost nothing and grows to it as he clears the door
      if (POP && mode !== 'static') fig.haloK *= lerp(0.05, 1, SM(0.22, 0.42, tt));
    }

    // the cocoon: moth m's place on the egg round the figure, turning slowly until it stops dead
    const cn = new THREE.Vector3(), cl = new THREE.Vector3(), EYE_N = new THREE.Vector3();
    function cocoon(m, t, out, vel, dAng = 0, dLay = 0) {
      const tc = brake(t, m.stop, 0.15);
      // they crawl round it, and the whole egg heaves, until it stops dead (D122.6: braking into it over 0.3 s)
      const ang = m.cphi + 1.2 * tc + 0.3 * kit.noise1(tc * 1.4 + m.bs, m.seed + 11) + dAng;
      const ca = Math.cos(ang), sa = Math.sin(ang), R = FS * fig.grow * (m.lay + dLay) * (1 + 0.05 * Math.sin(4 * (tc - m.stop) + 2 * m.cy));
      cl.set(CR.x * m.cr * ca, CR.y * m.cy, CR.z * m.cr * sa).multiplyScalar(R).applyQuaternion(fig.q);
      out.copy(fig.centre).add(cl);
      cn.set(m.cr * ca / CR.x, m.cy / CR.y, m.cr * sa / CR.z).applyQuaternion(fig.q).normalize();
      EYE_N.copy(out).add(cn);
      if (vel) vel.copy(UP);
      return out;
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

    // ---- Where each one is.
    const P = new THREE.Vector3(), V = new THREE.Vector3(), F = new THREE.Vector3(), Q = new THREE.Quaternion();
    const Qf = new THREE.Quaternion(), Vr = new THREE.Vector3(), Ow = new THREE.Vector3(), Ov = new THREE.Vector3();
    const C = new THREE.Vector3(), EYE = new THREE.Vector3();
    const st = { sc: 0, th: 0, press: 0, show: 0, lift: 0, eye: cam, smooth: true };
    // round the door: its ring wanders in and out, up and down and in speed, and is yanked off it now and then
    function circle(m, tt, out, vel) {
      // a few dart: a hard jink along the ring in one frame, drifting back over half a second
      const dart = m.dart ? M.snap(tt, m.dart, 0.034, 1) * (1 - kit.smooth(m.dart + 0.08, m.dart + 0.6, tt)) : 0;
      // (with the figure: closing in and racing as it lifts its arms, thrown wide as it lets go)
      const sg = surgeK(tt), sc = scatterK(tt);
      const ph = m.phi + m.w * (tt + ahead + swirlNow - m.a + 0.9 * surgeI(tt)) + 0.45 * kit.noise1(tt * 0.9 + m.bs, m.seed + 3) + 0.4 * m.dir * dart;
      const yk = M.yank(tt, m.seed, { every: 1.0, chance: 0.5, hit: 0.03, hold: 0.18, back: 0.4, from: m.a });
      if (vel) m.yk = yk;
      const rr = Math.min(1.3, m.R + 0.2 * yk + 0.09 * kit.noise1(tt * 1.6 + m.bs, m.seed + 5)) * (1 - 0.4 * sg + 0.2 * sc);
      out.set(rr * Math.cos(ph), rr * m.ey * Math.sin(ph), Math.max(0.3, lerp(m.z + 0.12 * kit.noise1(tt * 1.2 + m.bs, m.seed + 9), FO.z, 0.5 * sg)));
      if (vel) vel.set(-Math.sin(ph) * m.dir, Math.cos(ph) * m.ey * m.dir, 0);
      return out;
    }
    // the swirl inside, at phase ps; k 0 the live swirl, 1 where it hangs at rest
    function swirl(m, ps, k, out, vel) {
      C.lerpVectors(CI, CS, k);
      const sh = lerp(1, SHRINK, k);
      const cx = Math.cos(ps), sx = Math.sin(ps);
      out.set(C.x + m.rx * sh * cx, lerp(m.yi, m.yi * 0.9, k) + 0.05 * Math.sin(ps * 2 + m.bs), C.z + m.rz * sh * sx);
      if (vel) vel.set(-m.rx * sx * Math.sign(m.wi), 0.1 * Math.cos(ps * 2 + m.bs) * Math.sign(m.wi), m.rz * cx * Math.sign(m.wi)).normalize();
      return out;
    }
    // the swirl's phase in the performance: fast and even, then stopped dead at m.stop
    const swirlPhase = (m, t) => m.pi + m.wi * Math.min(t, m.stop);
    const wave = (x) => (x < 0.36 ? 0.5 + 0.5 * Math.cos(Math.PI * x / 0.36) : 0.5 - 0.5 * Math.cos(Math.PI * (x - 0.36) / 0.64));
    const burst = (m, t) => kit.smooth(-0.25, 0.35, kit.noise1(t * 1.3 + m.bs, m.seed));
    // the wing angle (0 flat, 1.4 shut over the back) and, from the same stroke, how far the body lifts
    function flap(m, t) {
      const env = Math.max(burst(m, t), 1 - kit.smooth(0.3, 0.8, t - m.e));
      const w = wave(((t + ahead - m.e) * m.fq + m.ph) % 1);
      st.lift = env * (0.5 - w) * 0.014 * m.b;
      return lerp(m.gl, lerp(0.08, 1.32 * m.amp, w), env);
    }
    // in the swirl they beat hard and without a break
    const flapFast = (m, t) => lerp(0.08, 1.3 * m.amp, wave(((t * m.fq * 1.7 + m.ph) % 1 + 1) % 1));

    // the form a replay starts from: each as last drawn at rest (static or woken)
    const held = fl.map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), sc: 0, th: 0 }));
    let rep = false;

    function flier(m, t, settle) {
      // a replay starts at replayFrom: the ones already under way by then set off from where they hung
      const e0 = rep ? Math.max(m.e, REPLAY_AT) : m.e;
      if (t < e0 && !rep) return false;
      st.press = 0; st.show = 1; st.eye = cam; st.smooth = true;
      const h = held[m.i - 1];
      if (t < e0) {
        // a replay: where it hung, until its turn to go
        P.copy(h.p); Q.copy(h.q); st.sc = h.sc; st.th = h.th; st.smooth = false;
        if (h.sc <= 0) return false;
        V.set(0, 0, 0);
      } else if (t < m.a) {
        // up out of the sky under the floor (or, replayed, from where it hung), through the opening, to its
        // place on the ring; over the last of the way it merges into that place as it moves on, so it is
        // already circling when it gets there
        const x = clamp01((t - e0) / (m.a - e0)), u = M.ease.lunge(x), j = kit.smooth(0.55, 1, x);
        if (rep) { B0.copy(h.p); B1.set(h.p.x * 0.5 + 0.02, h.p.y * 0.5, Math.max(h.p.z + 0.35, -0.2)); }
        else { B0.copy(m.up); B1.set(m.up.x, m.up.y + 0.45, m.up.z * 0.7); }
        B2.set(0.12 * m.c.x, 0.12 * m.c.y, 0.3); circle(m, m.a, B3, null);
        // the first few come out while the door is still swinging back from the left: they take the right
        // of the opening, clear of it
        if (!rep && m.e < 0.4) { B1.x = Math.max(B1.x, 0.22); B2.x = Math.max(B2.x, 0.3); }
        bez(P, u); bezd(V, Math.max(u, 0.02)).normalize();
        circle(m, t, F, Vr);
        P.lerp(F, j); V.lerp(Vr, j); orient(Q, P, V);
        st.th = flap(m, t);
        if (rep) {
          const k = kit.smooth(0, 0.35, x);
          st.sc = lerp(h.sc, m.sz, kit.smooth(0, 0.6, u));
          st.th = lerp(h.th, st.th, k);
          Qf.copy(h.q); Q.copy(Qf.slerp(Q, k));
          if (k < 1) st.smooth = false;
        } else st.sc = m.sz * lerp(0.25, 1, clamp01(u / 0.3));
        st.press = 0.3;
      } else if (t < m.ret) {
        // round and round
        circle(m, t, P, V); orient(Q, P, V);
        st.sc = m.sz;
        st.th = flap(m, t);
        P.y += st.lift;
        if (m.feed && t > m.feed && t < m.feed + FEED_D) {
          // to the figure: onto a fingertip, up the arm to the chest, and back out to its ring
          const x = (t - m.feed) / FEED_D;
          feedAt(m, x, P); feedAt(m, Math.min(1, x + 0.02), Vr);
          V.subVectors(Vr, P); if (V.lengthSq() < 1e-10) V.set(0, 1, 0); V.normalize();
          orient(Q, P, V);
          const on = SM(0.22, 0.32, x) * (1 - SM(0.6, 0.72, x));
          st.sc = lerp(m.sz, m.sz * 0.6, on);
          st.th = lerp(st.th, 0.2 + 0.25 * Math.abs(Math.sin(t * 9 + m.bs)), on);
        }
      } else if (t < m.end) {
        // pulled back in: slowly at first, then all at once, through the middle of the opening and into
        // its place in the swirl as that place goes round
        const x = clamp01((t - m.ret) / m.dRet), u = x < 0.35 ? 0.1 * x / 0.35 : 0.1 + 0.9 * ((x - 0.35) / 0.65) ** 1.6;
        const j = kit.smooth(0.6, 1, x);
        circle(m, m.ret, B0, null);
        B1.set(B0.x * 0.55, B0.y * 0.55, Math.max(B0.z, 0.45));
        B2.set(0.08 * m.c.x, 0.08 * m.c.y, 0.18);
        if (FIG) cocoon(m, t, B3, null); else swirl(m, swirlPhase(m, m.end), 0, B3, null);
        bez(P, u); bezd(V, Math.min(Math.max(u, 0.02), 0.98)).normalize();
        if (FIG) cocoon(m, t, F, Vr); else swirl(m, swirlPhase(m, t), 0, F, Vr);
        P.lerp(F, j); V.lerp(Vr, j);
        if (FIG) { st.eye = EYE.lerpVectors(cam, EYE_N, j); orient(Q, P, V, st.eye); } else orient(Q, P, V);
        st.sc = lerp(m.sz, FIG ? m.scC : m.scI, kit.smooth(0.4, 1, x));
        st.th = lerp(flap(m, t), FIG ? crawl(m, t) : flapFast(m, t), kit.smooth(0.5, 1, x));
        st.press = 0.2;
      } else {
        if (FIG) {
          // on the cocoon, crawling round it; in the settle it stops dead all at once, wings down round it (D122.6: braking)
          cocoon(m, t, P, V);
          orient(Q, P, V, EYE_N);
          st.sc = m.scC;
          st.th = lerp(crawl(m, t), m.thC, (NF6 ? kit.smooth(m.stop - 0.1, m.stop + 0.15, t) : M.snap(t, m.stop, 0.06, 2)));
          if (t >= m.stop) st.smooth = false;
          return finish(m, t);
        }
        // the swirl, fast; in the settle it stops dead all at once, wings flat, then draws back in steps (D122.6: in one ease)
        const wd = NF6 ? kit.smooth(0.55, 0.95, settle) : M.steps((settle - 0.55) / 0.4, 4);
        swirl(m, swirlPhase(m, t), wd, P, V);
        st.eye = EYE.lerpVectors(cam, EYE_S, Math.min(1, settle / 0.5));
        orient(Q, P, V, st.eye);
        st.sc = lerp(m.scI, m.scS, wd);
        st.th = lerp(flapFast(m, t), m.thS, (NF6 ? kit.smooth(m.stop - 0.1, m.stop + 0.15, t) : M.snap(t, m.stop, 0.06, 2)));
        if (t >= m.stop) st.smooth = false;
      }
      return finish(m, t);
    }
    // the body turns to its heading over a few frames, never in one (heading straight at the viewer, the
    // way it is going can swing round at once)
    function finish(m, t) {
      const dq = t - m.qt;
      if (st.smooth && dq > 0 && dq < 0.1) { m.q.slerp(Q, 1 - Math.exp(-dq * 14)); Q.copy(m.q); }
      else m.q.copy(Q);
      m.qt = t;
      return true;
    }
    // on the cocoon the wings work slowly, half open, each its own beat
    const crawl = (m, t) => lerp(m.thC, 0.6, 0.5 + 0.5 * Math.sin(t * (4.5 + 2 * m.dw) + m.bs));
    // a visit to the figure, x 0..1: in to the tip of its middle finger, up the arm to the chest, back to the ring
    const fa = new THREE.Vector3(), fb = new THREE.Vector3(), fc = new THREE.Vector3(), fo = new THREE.Vector3();
    function feedAt(m, x, out) {
      const s = m.feedK % 2, A = AP[s], tip = FP[s][1][2];
      if (x < 0.3) {
        circle(m, m.feed, fa, null);
        fb.copy(tip).add(fo.set(0, 0.06, 0.1));
        const u = M.ease.smooth(x / 0.3);
        fc.copy(fa).lerp(fb, 0.5).add(fo.set(0, 0.08, 0.05));
        fbez(out, fa, fc, fb, tip, u);
        circle(m, m.feed + x * FEED_D, fa, null);
        return out.lerp(fa, 1 - SM(0, 0.12, x));
      }
      if (x < FEED_AT) {
        // the arm, tip to wrist, elbow, shoulder, chest, each stretch in the same time; a little proud of it
        const w = M.ease.smooth((x - 0.3) / (FEED_AT - 0.3)) * 4, k = Math.min(3, Math.floor(w)), f = w - k;
        const pts = [tip, A[3], A[2], A[1], SP[2]];
        out.lerpVectors(pts[k], pts[k + 1], f);
        return out.add(fo.subVectors(cam, out).normalize().multiplyScalar(0.016 * FS * fig.grow));
      }
      fa.copy(SP[2]).add(fo.subVectors(cam, SP[2]).normalize().multiplyScalar(0.016 * FS * fig.grow));
      circle(m, m.feed + x * FEED_D, fb, null);
      return out.lerpVectors(fa, fb, M.ease.lunge((x - FEED_AT) / (1 - FEED_AT)));
    }
    // at rest, and woken: from where it hangs it spins up into the fast swirl, each a moment after the
    // last, and settles back exactly as the pointer leaves (the pose is absolute in wake and its own clock)
    function rest(m, wk) {
      if (FIG) {
        // the cocoon, dead still; woken, it stirs: they crawl a little way round and back, and a few open
        let dA = 0, dL = 0;
        st.sc = m.scC; st.th = m.thC; st.press = 0; st.show = 1;
        if (wk && wk.wake > 0) {
          const w = clamp01(wk.wake * 1.35 - m.dw * 0.35);
          dA = 0.22 * w * Math.sin(wk.t * 1.1 + m.bs);
          if (m.opens) { dL = 0.1 * w; st.th = lerp(m.thC, 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(wk.t * 4.5 + m.bs)), w); }
        }
        cocoon(m, 1e9, P, V, dA, dL);
        orient(Q, P, V, EYE_N);
        m.q.copy(Q);
        return true;
      }
      swirl(m, swirlPhase(m, 1e9), 1, P, V);
      st.sc = m.scS; st.th = m.thS; st.press = 0; st.show = 1; st.eye = EYE_S;
      if (wk && wk.wake > 0) {
        const w = clamp01(wk.wake * 1.35 - m.dw * 0.35);
        swirl(m, swirlPhase(m, 1e9) + m.wi * 1.25 * wk.t, 0, Ow, Ov);
        P.lerp(Ow, w); V.lerp(Ov, w);
        st.sc = lerp(m.scS, m.scI, w);
        st.th = lerp(m.thS, flapFast(m, wk.t * 1.25), w);
      }
      orient(Q, P, V, EYE_S);
      m.q.copy(Q);
      return true;
    }

    const JERK_OUT = new Set([1, 6, 13]);
    const byEnd = [...fl].sort((a, b) => a.end - b.end), firstBack = byEnd[0], lastBack = byEnd[byEnd.length - 1];
    const jerk = (j) => (j < 0 || j > 0.36 ? 0 : j < 0.034 ? 1 : 1 - (j - 0.034) / 0.326);
    const stopAt = Math.min(...fl.map((m) => m.stop));
    // ---- Waking, sound, probe.
    let woke = null;
    const eyeAim = kit.follow({ hold: 0.5, cut: 0.8, rate: 0.9 });
    const g = new THREE.Vector3(), aim = new THREE.Vector3();
    let prevT = -1, prevK = 0;
    let now = 0, nowS = 0, lastName = '', lastAt = -1, lastTick = -1;
    function say(name, o) {
      if (name === lastName && now === lastAt) return;
      // ticks a tenth of a second apart on the director's time: on the script's, which runs at about a quarter through
      // D115's stare, the gap came to 0.4 s and swallowed the tick on the second dart
      if (name === 'tick') { if (nowS - lastTick < 0.1 && nowS >= lastTick) return; lastTick = nowS; }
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
    const lookAt = new THREE.Vector3(), lookF = new THREE.Vector3(), figLook = new THREE.Vector3();
    // The form a replay starts from: the pinned one's wings and eyes as last drawn at rest (static or woken).
    const heldPin = { thR: 0.3, thL: 0.1, ox: [0, 0], oy: [0, 0] };
    function hold(thR, thL) {
      heldPin.thR = thR; heldPin.thL = thL;
      for (let s2 = 0; s2 < 2; s2++) { heldPin.ox[s2] = waArr[4 * s2]; heldPin.oy[s2] = waArr[4 * s2 + 1]; }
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
    // the figure: its head, chest, the tips of its middle fingers and its toes
    if (figParts) root.userData.parts.push({ name: 'figure', objects: [figParts.skin, figParts.head, figParts.halo], probe: () => {
      const R = FS * fig.grow, at = (p, r) => [p.x, p.y, p.z, r * R];
      return [at(fig.head.p, 0.03), at(SP[2], 0.02), at(FP[0][1][2], 0.004), at(FP[1][1][2], 0.004), at(LP[0][3], 0.004), at(LP[1][3], 0.004)];
    } });

    return {
      root,
      update(s) {
        const staticPose = s.phase === 'static';
        const live = 1 - (NF6 ? kit.smooth(0, 1, s.settle) : M.steps(s.settle, 14)), k = 1 - live;
        // (the performance runs on the warped clock, which stands still through the dead stop: D23)
        const t = clock(staticPose ? 0 : s.t);
        const cue = !staticPose && !woke && s.settle < 1 ? say : null;
        now = t; nowS = s.t;
        ahead = NOFREEZE && !staticPose ? Math.max(0, s.t - t) : 0;
        // (D99 to D102) the pull, on the director's time: the head and eyes, the camera, the swirl, and the cut
        pullNow = NOFREEZE && !staticPose && !woke ? pullAt(s.t) : 0;
        swirlNow = SWIRL && !staticPose && !woke ? swirlAt(s.t) : 0;
        awayNow = AWAY && !staticPose && !woke ? kit.smooth(PEAK, PEAK + 0.25, s.t) : 0;
        stareNow = POP && !staticPose && !woke ? kit.smooth(0.42, 0.6, s.t) * (1 - awayNow) : 0;
        root.userData.pull = CAMPULL && !DOLLY ? pullNow : 0;
        if (DOLLY) {
          // (D112) how far the camera is drawn in on him (main.js does the dolly zoom), and on what
          const u = !staticPose && !woke ? buildU(s.t) : 0;
          root.userData.dolly = !staticPose && !woke ? (0.15 * kit.smooth(BLD0, BLD0 + 1, s.t) + 0.85 * u) * letGo(s.t, 0.25) : 0;
          root.userData.focus = focus6;
        }
        if (SURREAL) {
          // (D117) the surreal movements, as fractions v of the stare, let go over 1.6 s from its height
          const v = (s.t - BLD0) / (END_B - BLD0), S = (a, b) => kit.smooth(a, b, v);
          const g = !staticPose && !woke ? 1 - kit.smooth(END_B, END_B + 1.6, s.t) : 0;
          sur.tip = g * (1.05 * S(0.06, 0.26) - 1.9 * S(0.32, 0.58) + 0.55 * S(0.7, 0.95));
          const tw = S(0.16, 0.42) * (1 - S(0.5, 0.74));
          sur.turn = g * 0.8 * tw; sur.roll = g * 0.35 * tw;
          sur.leg[0] = g * S(0.24, 0.4); sur.leg[1] = g * S(0.42, 0.58);
          sur.reach = g * S(0.6, 0.92);
        }
        if (FX) {
          const on = !staticPose && !woke, x = s.t, u = on ? buildU(x) : 0, g = on ? letGo(x, 0.15) : 0, at = (d) => kit.smooth(BLD0, BLD0 + d, x);
          screen6.blur = (0.3 * at(0.8) + 0.7 * u) * g;
          screen6.swirl = (0.25 * at(1) + 0.75 * u) * g;
          const v = clamp01((x - BLD0) / (END_B - BLD0));
          screen6.noise = (NOISE0 ? Math.pow(v, 1.9) : 0.25 * at(0.6) + 0.75 * Math.pow(u, 1.2)) * g;
          screen6.tunnel = TUNNEL ? kit.smooth(0.04, 0.94, v) * g : 0;
          if (TUNNEL) root.userData.focus = focus6;
          screen6.fish = u * g;
          screen6.shake = kit.smooth(0.35, 1, u) * u * g;
          root.userData.screen = screen6;
        }
        if (ENDCUT && !staticPose && !woke && s.phase === 'present' && s.t >= CUT_AT) root.userData.cut = CUT_D;
        if (t < prevT) prevT = -1;
        if (s.t < prevS) prevS = -1;
        const crossedS = (at) => prevS >= 0 && prevS < at && s.t >= at;
        const fs = staticPose ? 0 : (s.fromStatic || 0);
        // a new run: a replay when it starts from the form that was on screen
        if (!staticPose && !woke && prevT < 0) rep = fs > 0.5;
        const crossed = (at) => prevT >= 0 && prevT < at && t >= at;
        cam.copy(camWorld); root.worldToLocal(cam);
        // where the eyes look: the viewer, or the pointer while it is on the door
        const pn = pA.n, pa = !staticPose && !woke ? pointerAim(s, t) : null;
        lookAt.copy(cam);
        if (pa && pa.k > 0) lookAt.lerp(pa.p, pa.k);
        if (FIG) {
          const lf = staticPose ? (woke ? figLook.lerpVectors(EYE_S, woke.p, woke.wake) : EYE_S) : figLook.lerpVectors(lookAt, EYE_S, Math.max(fs, s.settle));
          figureAt(t, staticPose ? 'static' : 'live', lf, k, woke);
          drawFigure();
          // (D111) how far the head is turned off the viewer, in degrees, for the measuring tools
          if (DOLLY || TUNNEL) { focus6.lerpVectors(fig.centre, fig.head.p, 0.5); root.userData.focusR = fig.centre.distanceTo(fig.head.p); }
          if (POP) root.userData.gaze = staticPose ? null : Math.round(gz6.set(0, 0, 1).applyQuaternion(fig.head.q).angleTo(lp6.copy(cam).sub(fig.head.p)) * 573) / 10;
        }

        // the others
        let out = 0, twR = 0, twL = 0;
        for (const m of fl) {
          const ok = staticPose ? rest(m, woke) : flier(m, t, s.settle);
          if (ok) {
            out++;
            P.copy(kit.keepOut(P, 0.11 * st.sc, s.phase === 'present' && !woke ? st.press : 0));
            // the eyes on the viewer (or the pointer) while it plays; at rest, straight out of the door
            const lk = staticPose ? EYE_S : lookF.lerpVectors(lookAt, EYE_S, Math.max(fs, s.settle));
            pose(m.i, P, Q, st.sc, st.th, st.th, lk, 1, m.tone, st.show);
            if (staticPose) { const h = held[m.i - 1]; h.p.copy(P); h.q.copy(Q); h.sc = st.sc; h.th = st.th; }
            // the swirl inside brushes whatever hangs in the room: the bulb swings, the jars tick
            else if (!woke && s.settle < 0.6 && P.z < -0.15 && kit.interior?.touch && (m.i + Math.floor(s.t * 12)) % 9 === 0) kit.interior.touch(P, 0.25, 0.11 * st.sc);
          } else hide(m.i);
          if (staticPose) continue;
          // the pinned one's wings jerk against the pin as the first few come out and the first and last go
          // back: in two frames, then easing back down over a third of a second
          const jo = JERK_OUT.has(m.i) && !rep, jb = m === firstBack || m === lastBack;
          if (jo) { const j = jerk(t - m.e) * (m.i === 1 ? 1.15 : 0.75); if (m.i % 2) twR = Math.max(twR, j); else twL = Math.max(twL, j); }
          if (jb) { const j = jerk(t - m.end) * 0.3; twR = Math.max(twR, j); twL = Math.max(twL, j); }
          // and when the last is in, it beats against the pin three times, each weaker, then gives up
          if (m === lastBack) {
            const a = t - m.end;
            if (a > 0 && a < 0.5) { const b = (1 - a / 0.5) * Math.abs(Math.sin(a * Math.PI * 6.2)); twR = Math.max(twR, 0.42 * b); twL = Math.max(twL, 0.34 * b); }
          }
          if (cue) {
            if (JERK_OUT.has(m.i) && crossed(m.e)) cue('snap', { p: P0, strength: m.i === 1 ? 0.35 : 0.22, bulk: 0.2 });
            // a yank off its ring
            if ((m.yk || 0) - (m.ykPrev || 0) > 0.3 && !(FIG && t > 1.3 && t < 2.9)) cue('tick', { p: P, strength: 0.14, bulk: 0.08 });
            if (m.dart && crossed(m.dart + 0.03)) cue('tick', { p: P, strength: 0.22, bulk: 0.1 });
            if (jb && crossed(m.end)) cue('snap', { p: P0, strength: m === lastBack ? 0.4 : 0.25, bulk: 0.2 });
          }
          m.ykPrev = m.yk || 0;
        }

        // the pinned one: wings shut, open in one cut (D122.6: over 0.2 s); eyes on the viewer; at rest, open and uneven
        const open = rep ? 1 : NF6 ? kit.smooth(0.02, 0.22, t) : M.snap(t, 0.02, 0.08, 3);
        const base = lerp(1.3, 0.08, open);
        const wk = clamp01(k / 0.6), lk = (t >= 0.3 || rep ? 1 : 0) * (1 - clamp01((k - 0.35) / 0.65));
        // and pinned, it still breathes against the pin, a few hundredths of a radian, on smooth time
        const br = staticPose ? 0 : live * open;
        // and it trembles against the pin on eighths of a second (D122.6: on smooth noise), never quite still while the swarm is out
        const tq = Math.floor(t * 8), trem = br * (NF6 ? 0.035 * kit.noise1(t * 8, 7) : (tq % 2 ? 1 : -1) * (0.02 + 0.02 * M.hash(tq, 7)));
        let thR = lerp(base + twR + trem + 0.07 * br * Math.sin(t * 3.3), 0.3, wk), thL = lerp(base + twL - 0.8 * trem + 0.06 * br * Math.sin(t * 2.7 + 1.2), 0.1, wk);
        let look = lookAt, lookK = staticPose ? 0 : lk;
        if (woke) {
          thR += 0.2 * woke.wake; thL += 0.24 * woke.wake;
          aim.set(Math.sin(woke.yaw), Math.sin(woke.pitch), Math.cos(woke.yaw)).multiplyScalar(10).add(P0);
          look = aim; lookK = woke.wake;
        }
        // a replay: out of the form it was clicked in, into the live pose
        if (fs > 0) { thR = lerp(thR, heldPin.thR, fs); thL = lerp(thL, heldPin.thL, fs); }
        pose(0, P0, q0, MS, thR, thL, look, lookK, 0.99, staticPose ? 1 : open, -0.0026, -0.003);
        if (fs > 0) for (let w = 0; w < 2; w++) { waArr[4 * w] = lerp(waArr[4 * w], heldPin.ox[w], fs); waArr[4 * w + 1] = lerp(waArr[4 * w + 1], heldPin.oy[w], fs); }
        if (staticPose) hold(thR, thL);

        if (cue) {
          if (crossed(0.02) && !rep) cue('tick', { p: P0, strength: 0.35, bulk: 0.2 });
          if (crossed(0.3)) cue('tick', { p: P0, strength: 0.2, bulk: 0.1 });
          // the swarm pours back in through the opening, and stops dead
          if (crossed(RET + 0.3)) cue('scrape', { p: new THREE.Vector3(0, 0, 0.1), strength: 0.3, bulk: 0.5 });
          if (crossed(stopAt)) cue('snap', { p: FIG ? CC : CS, strength: 0.6, bulk: 0.6 });
          if (FIG) {
            // the figure: its head comes round, each moth reaches its chest, the arms go up, the dead stop, letting go
            if (crossed(POP ? 0.5 : HEAD_AT)) cue('creak', { p: fig.head.p, strength: 0.25, bulk: 0.15 });
            for (const m of FEED) if (crossed(fedAt(m))) cue('tick', { p: SP[2], strength: 0.12 + 0.02 * m.feedK, bulk: 0.06 });
            if (crossed(LIFT)) cue('snap', { p: SP[2], strength: 0.45, bulk: 0.4 });
            if (crossed(STOP)) cue('thud', { p: SP[2], strength: 0.5, bulk: 0.6 });
            if (crossed(REL + 0.02)) cue('tick', { p: SP[2], strength: 0.3, bulk: 0.2 });
            if (MUSIC) {
              for (let i = 0, at = 0.5; at < END_B - 0.6; at = 0.5 + 1.9 * ++i) if (crossedS(at)) cue('stare', { p: fig.head.p, strength: 0.4 + 0.8 * at / END_B, bulk: 0.1 });
              if (AWAY && crossedS(PEAK)) cue('away', { p: fig.head.p, strength: 0.5, bulk: 0.1 });
            }
          }
          if (k > 0 && prevK === 0) cue('creak', { p: P0, strength: 0.2, bulk: 0.2 });
          if (pA.n !== pn && t > 0.3) cue('tick', { p: P0, strength: 0.1, bulk: 0.03 });
        }

        // nothing out: draw the pinned one alone
        const n = out > 0 ? N : 1;
        body.count = n;
        wings.count = 2 * n;
        for (const x of parts) x.instanceMatrix.needsUpdate = true;
        wa.needsUpdate = true;
        if (!staticPose && !woke) { prevT = t; prevK = k; prevS = s.t; }
        if (!woke) probe = { t, out, glow: +fig.glow.toFixed(3), thR: +thR.toFixed(2), thL: +thL.toFixed(2), lookK, live, rep };
      },

      // The static form re-posed every frame with the pointer's pull added, so it ends exactly there.
      look(s) {
        g.copy(s.pointer).sub(P0).normalize();
        const a = eyeAim.update(Math.max(-0.7, Math.min(0.7, Math.atan2(g.x, g.z))), Math.max(-0.5, Math.min(0.5, Math.asin(Math.max(-1, Math.min(1, g.y))))), s);
        woke = { wake: s.wake, yaw: a.yaw, pitch: a.pitch, t: s.t, p: s.pointer };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
