/* Day 8, D20: the reach. Beyond the door is a night sky with an aurora over a fog bank, and far off in it
 * something vast, all tentacles, hooks a tower and breaks it (interiors.js, 'aurora'). Three of its
 * tentacles have come through the back of the box out of that fog and lie curled on the floor. The thin one
 * on the left feels forward to the folded door and presses on it. The big one gathers, slowly and then all
 * at once, and rears up out of the window and over the top of the calendar (D76; before it, straight out at
 * the viewer), and stops dead; then it is suddenly hooked over the top of the frame, the way the far ones
 * hook the tower, and squeezes. The one on the right has crept out along the right wall and wraps the edge
 * of the opening, slipping on along the face. Then all three are drawn back into the box, the right one all
 * at once. No eyes (Robin: "too many eyeballs").
 * Static form: the three curled on the floor of the box, their roots running back into the fog.
 * The look (6 Dec evening): D74 the skin (pale, wet, saddled like a mackerel, the aurora on its upper edge),
 * D75 the outlines (a clubbed tentacle, a blunt arm, a whip; all swell as they come out), D76 the reach. */

import { makeRig } from '../entities/rig.js';
import { chosen } from '../entities/decisions.js';
import { float, color, attribute, vec3, luminance, smoothstep, dot, normalView, positionView, mx_noise_float,
  uv as texUV, mix as blendN, sin as sinN, cos as cosN } from 'three/tsl';

// The performance, in seconds of the clock that stops for the dead stop (docs/MOTION.md):
const A_AT = 0.3;          // the big one starts to gather
const STOP = 2.05;         // ...strikes out of the window and stops dead here
const HOLD = 0.4;          // the dead stop (24 frames): nothing moves
const HOOK = 2.12;         // then, in three frames, it is hooked over the top of the frame
const LET = 3.0;           // it lets go and is drawn back
const END = 4.9;           // most of the way in again; the settle takes the rest
const B_LET = 4.15;        // the right one lets go of the face
const C_KNOCK = 2.95;      // the thin one's second knock on the door

const N0 = 12;             // bones down each tentacle (D75: 18, so the longer curves stay round)

export default {
  name: 'The reach',
  presentFor: 5,
  replayFrom: 0,

  build(kit) {
    const { THREE, clamp01, lerp, cavity, motion: M } = kit;
    const D75 = chosen('D75');
    const N = D75 ? 18 : N0;
    const Q = Math.floor(N / 4), TIP = N / 4;     // the root's share of the points, and the tip's (3 of 12)
    const root = new THREE.Group();
    const W2 = cavity.w / 2, D = cavity.d;
    const ZR = -D - 0.1;   // the roots, behind the back of the box, in the space beyond it
    const P = (a) => a.map(([x, y, z]) => new THREE.Vector3(x, y, z === 'R' ? ZR : z));

    // D74 alt: dark and wet, lit green along the top by the aurora, pale underneath where the suckers are.
    const D74 = chosen('D74');
    const skin = D74 ? kit.mat('#8E9AA8', { rough: 0.2, emissive: 0.05, glow: '#4DFFA6', under: '#D9D6C4' })
      : kit.mat('#0D1318', { rough: 0.28, metal: 0.3, print: 'rows', printScale: 34, emissive: 0.05, glow: '#4DFFA6', under: '#6E7E76' });
    if (D74) {
      /* D74: a wet, pale, drowned skin that stands off the night behind it. Everything is drawn in the rod's
       * own uv (x along the arm, y round it) and its `under` attribute, so it rides the skin as it bends.
       * Saddles and mottling are noise on a ring round the arm (no seam), short along it and wide round it:
       * bands and blotches, never a ring or a spot that could read as an eye. */
      const grey = kit.uniforms.grey;
      const greyed = (c) => { const l = luminance(c); return blendN(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), grey); };
      const st = texUV(), along = st.x, a = st.y.mul(Math.PI * 2);
      const ring = vec3(along.mul(17), cosN(a).mul(0.75), sinN(a).mul(0.75));
      const n1 = mx_noise_float(ring), n2 = mx_noise_float(ring.mul(vec3(2.9, 2.4, 2.4)).add(7.3)), n3 = mx_noise_float(ring.mul(vec3(9, 7, 7)).add(3.1));
      const tipward = smoothstep(0.72, 1.0, along);
      const saddle = smoothstep(-0.04, 0.2, n1.add(n2.mul(0.4))).mul(float(1).sub(tipward.mul(0.55)));
      const fleck = smoothstep(0.18, 0.42, n3).mul(0.35);
      const und = smoothstep(0.3, 0.7, attribute('under', 'float').add(n2.mul(0.28)));
      const top = blendN(blendN(color('#96A2AE'), color('#C4C7C2'), tipward.mul(0.6)), color('#1A2031'), saddle.mul(0.88).add(fleck).clamp(0, 1));
      const belly = blendN(color('#C6CCD2'), color('#A88E96'), smoothstep(0.1, 0.5, n2).mul(0.3));   // (cool: under the warm lamp a cream belly went banana yellow)
      // the roots go into the fog: the first third fades to the fog bank's own dark blue-grey, so a root seen
      // end-on from the window is a shape in the fog and not a pale bulb on the floor
      const inFog = smoothstep(0.04, 0.36, along);
      skin.colorNode = greyed(blendN(color('#232B33'), blendN(top, belly, und), inFog));
      // (wet, but not a mirror: at 0.14 the room's lamp drew a white streak down it where it crossed the lip.
      // A narrower warm one remains at any roughness, as on the old skin: the lamp is a hand's width away there)
      skin.roughnessNode = blendN(float(0.26), float(0.44), saddle.mul(float(1).sub(und)));
      // the aurora on its wet upper edge: a rim, strongest where the skin turns away and faces up. Emissive
      // only, no light added, and it goes with the grey so the static form never glows.
      const facing = dot(normalView, positionView.normalize().negate()).clamp(0, 1);
      const rim = float(1).sub(facing).pow(2.4).mul(normalView.y.mul(0.5).add(0.5));
      skin.emissiveNode = color('#4DFFA6').mul(rim.mul(0.6).add(0.015)).mul(float(1).sub(grey));
    }
    const suckMat = kit.mat('#B9C6B2', { rough: 0.45, emissive: 0.12, glow: '#4DFFA6' });

    /* D76: the moment it comes out past the frame. The big one no longer points end-on at the viewer, where
     * it reads as a small disc: it rears up out of the window and stands over the top of the calendar, seen
     * from the side, and stops dead there; then it comes down hooked over the top of the frame with its club
     * flat on the face. The right one goes half a door further along the face and slips below the frame.
     * All of it in front of the face: over the lip of the opening, never through the panel. */
    const D76 = chosen('D76');
    // Each tentacle: its poses (K points each, root first), its radius, which way its suckers face.
    const T = [
      { name: 'big tentacle', r0: 0.14, r1: 0.01, sucks: 18, club: 0.3, under: new THREE.Vector3(0.4, -1, -0.3).normalize(), poses: [
        // rest: along the floor from the back in an S, the tip curled up
        P([[-0.35, -0.36, 'R'], [-0.36, -0.4, -1.12], [-0.25, -0.41, -0.92], [-0.05, -0.42, -0.86], [0.15, -0.43, -0.92], [0.3, -0.44, -1.02], [0.38, -0.45, -0.9], [0.32, -0.42, -0.78], [0.22, -0.34, -0.8]]),
        // out: up out of the window in a long arc that comes over at the viewer
        // (D76: reared up out of the window and over the top of the calendar, the club hanging over the frame)
        // (and tall, the club raised: hung over the frame already, the hook that follows was a third of the old one's
        // travel on screen and no longer read as a strike)
        D76 ? P([[-0.35, -0.36, 'R'], [-0.38, -0.3, -1.05], [-0.46, -0.12, -0.7], [-0.46, 0.12, -0.32], [-0.36, 0.34, 0.1], [-0.2, 0.78, 0.42], [0.04, 1.16, 0.58], [0.36, 1.36, 0.56], [0.66, 1.3, 0.5]])
          : P([[-0.35, -0.36, 'R'], [-0.38, -0.3, -1.05], [-0.42, -0.12, -0.72], [-0.36, 0.12, -0.38], [-0.22, 0.28, -0.02], [0.0, 0.44, 0.34], [0.26, 0.46, 0.6], [0.44, 0.28, 0.78], [0.38, 0.08, 0.9]]),
        // hooked: up through the top of the opening, over the frame, the tip curled down onto the face
        // (D76: further over, the club flat on the face above the window)
        D76 ? P([[-0.35, -0.36, 'R'], [-0.38, -0.3, -1.05], [-0.44, -0.1, -0.7], [-0.42, 0.16, -0.34], [-0.34, 0.36, 0.06], [-0.2, 0.66, 0.26], [0.06, 0.84, 0.26], [0.36, 0.82, 0.14], [0.56, 0.66, 0.08]])
          : P([[-0.35, -0.36, 'R'], [-0.38, -0.3, -1.05], [-0.4, -0.1, -0.7], [-0.33, 0.16, -0.36], [-0.24, 0.34, 0.0], [-0.14, 0.52, 0.22], [0.0, 0.64, 0.2], [0.13, 0.69, 0.09], [0.2, 0.61, 0.04]]),
      ] },
      { name: 'right tentacle', r0: 0.095, r1: 0.008, sucks: 15, blunt: 0.26, under: new THREE.Vector3(-1, -0.4, 0).normalize(), poses: [
        P([[0.62, -0.36, 'R'], [0.64, -0.41, -1.12], [0.76, -0.43, -0.98], [0.92, -0.44, -0.94], [0.98, -0.45, -0.8], [0.9, -0.45, -0.68], [0.8, -0.44, -0.72], [0.78, -0.4, -0.8]]),
        // out along the right wall and out of the opening
        D76 ? P([[0.62, -0.36, 'R'], [0.7, -0.34, -1.0], [0.82, -0.28, -0.66], [0.9, -0.2, -0.3], [0.92, -0.12, 0.04], [0.98, -0.02, 0.26], [1.12, 0.06, 0.42], [1.3, 0.02, 0.44]])
          : P([[0.62, -0.36, 'R'], [0.7, -0.34, -1.0], [0.82, -0.28, -0.66], [0.9, -0.2, -0.3], [0.92, -0.14, 0.02], [0.95, -0.1, 0.18], [1.02, -0.1, 0.3], [1.1, -0.14, 0.34]]),
        // round the edge of the opening and onto the face
        D76 ? P([[0.62, -0.36, 'R'], [0.7, -0.34, -1.0], [0.84, -0.28, -0.66], [0.95, -0.2, -0.3], [1.0, -0.1, 0.06], [1.1, 0.02, 0.2], [1.3, 0.1, 0.1], [1.48, 0.0, 0.05]])
          : P([[0.62, -0.36, 'R'], [0.7, -0.34, -1.0], [0.84, -0.28, -0.66], [0.95, -0.2, -0.3], [1.0, -0.12, 0.05], [1.08, -0.04, 0.16], [1.2, 0.0, 0.06], [1.27, -0.08, 0.03]]),
        // slipping down the face
        D76 ? P([[0.62, -0.36, 'R'], [0.7, -0.34, -1.0], [0.84, -0.3, -0.64], [0.95, -0.24, -0.28], [1.0, -0.2, 0.06], [1.12, -0.16, 0.16], [1.32, -0.26, 0.08], [1.44, -0.54, 0.05]])
          : P([[0.62, -0.36, 'R'], [0.7, -0.34, -1.0], [0.84, -0.3, -0.64], [0.95, -0.24, -0.28], [1.0, -0.2, 0.06], [1.1, -0.18, 0.14], [1.22, -0.25, 0.05], [1.26, -0.38, 0.03]]),
      ] },
      { name: 'thin tentacle', r0: 0.06, r1: 0.006, sucks: 12, under: new THREE.Vector3(1, -0.3, 0).normalize(), poses: [
        P([[-0.8, -0.22, 'R'], [-0.82, -0.3, -1.15], [-0.78, -0.42, -1.02], [-0.66, -0.45, -0.92], [-0.52, -0.45, -0.95], [-0.46, -0.44, -1.08], [-0.54, -0.4, -1.14]]),
        // forward along the left wall to the folded door, the tip pressing on it
        P([[-0.8, -0.22, 'R'], [-0.82, -0.18, -1.0], [-0.82, -0.12, -0.78], [-0.8, -0.08, -0.6], [-0.8, -0.06, -0.46], [-0.82, -0.04, -0.34], [-0.86, -0.02, -0.26]]),
      ] },
    ];

    // The clock: one dead stop as the big one lands, then a cut onwards (motion.freeze)
    const clock = M.freeze([[STOP, HOLD, 0]]);
    // where each one is between its poses (0 rest, 1 out, 2 hooked or slipped on), by time
    const reachA = M.track([[A_AT, 0], [STOP, 1, 'jhk'], [HOOK, 2, 'snap'], [LET, 2.06, 'creep'], [LET + 0.6, 1, 'creep'], [END, 0.3, 'creep']]);
    // the right one wraps the edge and slips down the face, then lets go and is pulled back in one go
    const reachB = M.track([[0.7, 0], [1.6, 1, 'creep'], [STOP, 2, 'creep'], [B_LET, 3, 'creep'], [B_LET + 0.45, 0.6, 'lunge'], [END, 0.45, 'creep']]);
    // the thin one feels its way to the door and knocks on it, drawing back a little between knocks
    const reachC = M.track([[0.15, 0], [1.5, 1, 'creep'], [1.9, 0.78, 'creep'], [STOP, 1.1, 'strike'], [2.75, 0.8, 'creep'], [C_KNOCK, 1.12, 'snap'], [3.6, 0.9, 'creep'], [END, 0.3, 'creep']]);
    const reach = [reachA, reachB, reachC];
    /* D76: the way out. Straight from rest to these poses the outer points crossed the face's plane at the
     * lip, or beside the opening and so through the panel, and what keeps them out moved them a seventh of
     * the window's height in one frame. Between rest and out the outer points now swing in towards the middle
     * of the window and forward (nothing at either pose), so they leave through the opening and then rise. */
    if (D76) {
      const via = (v, w) => w.map((k) => v.clone().multiplyScalar(k));
      T[0].via = via(new THREE.Vector3(0, -0.2, 0.14), [0, 0, 0, 0, 0.5, 1, 1, 1, 1]);
      T[1].via = via(new THREE.Vector3(-0.14, 0, 0.1), [0, 0, 0, 0, 0, 0.3, 0.5, 1]);
    }
    // the tip goes first and the rest follows it, as if it were pulled (motion.lead)
    const spread = [0.32, 0.28, 0.36];

    const rig = makeRig(kit, { radial: D75 ? 14 : 10 });   // (D75: at ten sides the thick roots, seen end-on, had corners)
    for (const t of T) {
      t.rad = (u) => lerp(t.r0, t.r1, Math.pow(u, 0.85));
      if (D75) {
        /* D75: each arm has its own outline. The big one is a squid's tentacle: a stalk that thins to two
         * fifths, then a club, flattened into a paddle (set()'s `across`), drawn out to a point. The right
         * one is a heavy arm with a blunt taper. The thin one stays a whip. */
        const club = t.club || 0;
        if (club) {
          t.rad = (u) => (lerp(t.r0, t.r0 * 0.38, kit.smooth(0, 0.65, u)) + t.r0 * club * Math.exp(-(((u - 0.84) / 0.1) ** 2))) * (1 - 0.85 * kit.smooth(0.88, 1, u));
          t.flat = (u) => 1 - 0.5 * Math.exp(-(((u - 0.84) / 0.12) ** 2));
        } else if (t.blunt) t.rad = (u) => lerp(t.r0, t.r0 * t.blunt, Math.pow(u, 0.9)) * (1 - 0.6 * kit.smooth(0.9, 1, u));
      }
      t.rod = rig.rod(N, { radius: t.rad, rings: 2, cap: 'point', capLen: 0.5,
        toward: (_, __, out) => out.copy(t.under),
        under: (u, d) => (d.x > 0.35 ? 1 : d.x > 0.1 ? (d.x - 0.1) / 0.25 : 0) });
      t.K = t.poses[0].length;
      t.ctl = Array.from({ length: t.K }, () => new THREE.Vector3());
      t.pts = Array.from({ length: N + 1 }, () => new THREE.Vector3());
      t.rest = Array.from({ length: N + 1 }, () => new THREE.Vector3());
      t.curve = new THREE.CatmullRomCurve3(t.ctl, false, 'centripetal');
      // (the last two have room for the point of the tip, which runs on past the last bone)
      t.R = Array.from({ length: N + 1 }, (_, i) => t.rad(i / N) * 1.08 + 0.012 + (i >= N - 1 ? 0.02 : 0) + (D75 && i === N - 2 ? 0.01 : 0));
    }
    const body = rig.build(skin);
    body.frustumCulled = false;
    root.add(body);
    const SUCKS = T.reduce((n, t) => n + t.sucks, 0);
    const suckers = kit.instanced(new THREE.CylinderGeometry(1, 0.8, 0.45, 10), suckMat, SUCKS);
    suckers.frustumCulled = false;
    root.add(suckers);

    // a pose, v of the way along the tentacle's poses, into out
    const between = (poses, v, j, out, via) => {
      const top = poses.length - 1, x = Math.max(0, Math.min(top, v)), i = Math.min(top - 1, Math.floor(x));
      out.lerpVectors(poses[i][j], poses[i + 1][j], x - i);
      if (via && x < 1) out.addScaledVector(via[j], Math.sin(Math.PI * x) ** 2);
      return out;
    };
    // the control points through a curve, down to N + 1 points
    const resample = (t, out) => { t.curve.points = t.ctl; for (let i = 0; i <= N; i++) t.curve.getPoint(i / N, out[i]); };
    // the static form, worked out once
    for (const t of T) { for (let j = 0; j < t.K; j++) t.ctl[j].copy(t.poses[0][j]); resample(t, t.rest); for (let i = Q; i <= N; i++) kit.keepOut(t.rest[i], t.R[i]); }

    /* D75: it swells as it comes out. Nothing at the back of the box, where it rests (so the static form
     * is its own size), and up to 1.6 times as thick in front of the face. The same factor goes to
     * everything that knows its thickness: what keeps it off the lip and the face, the suckers, the probes. */
    const gz = D75 ? (z) => 1 + 0.6 * kit.smooth(-0.45, 0.35, z) : () => 1;
    // What a point is kept out by. Swollen, the tube between two of its points stood 7 mm into the lip for
    // three frames of the strike, so in front it is kept a little further off (D75 only).
    const off = D75 ? (t, n) => t.R[n] * gz(t.pts[n].z) + 0.016 * kit.smooth(-0.45, 0.1, t.pts[n].z) : (t, n) => t.R[n];
    // The root's own points come through the back and are not kept out. The old taper left them within the
    // floor's tolerance; D75's stalk keeps its thickness further along and went 12 mm into the floor, so
    // under D75 the root's points inside the box are held off the floor like the rest.
    const FLOOR = -cavity.h / 2;
    const offFloor = D75 ? (t, pts) => { for (let n = 1; n < Q; n++) if (pts[n].z > -D) pts[n].y = Math.max(pts[n].y, FLOOR + t.R[n]); } : () => {};
    for (const t of T) offFloor(t, t.rest);
    /* D75: a point whose pose puts it inside the panel beside the opening. kit.keepOut sends it to the wall
     * of the box or out onto the face according to which side of the face's plane it is on, so a point that
     * crosses that plane inside the panel jumps from one to the other, and at the swollen radius the jump
     * shows. Here it is rolled round the lip instead: down the wall, round the edge at its own radius, out
     * along the face, by how far through the corner it is. keepOut then finds it clear and leaves it. */
    const H2 = cavity.h / 2;
    const roll = D75 ? (v, r) => {
      if (v.z >= 0) return v;
      const ex = Math.abs(v.x) - W2, ey = Math.abs(v.y) - H2, e = Math.max(ex, ey);
      if (e <= 0) return v;
      const s = v.z + e + r * Math.atan2(e, -v.z), turn = r * Math.PI / 2;
      const ne = s <= 0 ? -r : s < turn ? -r * Math.cos(s / r) : s - turn, nz = s <= 0 ? s : s < turn ? r * Math.sin(s / r) : r;
      if (ex >= ey) v.x = Math.sign(v.x) * (W2 + ne); else v.y = Math.sign(v.y) * (H2 + ne);
      v.z = nz;
      return v;
    } : (v) => v;
    for (const t of T) {
      t.shape = D75 ? { girth: (u) => { const k = Math.min(N - 1, Math.floor(u * N)); return gz((t.pts[k].z + t.pts[k + 1].z) / 2); }, across: t.flat || null } : undefined;
    }
    const side = new THREE.Vector3();
    const Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), sp = new THREE.Vector3();
    const tw = new THREE.Vector3(), aim = new THREE.Vector3();
    const draw = () => {
      let k = 0;
      for (const t of T) {
        t.rod.set(t.pts, t.shape);
        for (let s = 0; s < t.sucks; s++) {
          const u = 0.3 + (0.66 * s) / (t.sucks - 1), f = t.rod.frameAt(u), rs = f.r * 0.34;
          sp.copy(f.p).addScaledVector(f.x, f.r * 0.9 * (t.flat ? t.flat(u) : 1));
          // D75: two staggered rows, as on an arm, where there was one line of them
          if (D75) sp.addScaledVector(side.crossVectors(f.t, f.x), f.r * 0.3 * (s % 2 ? 1 : -1));
          q.setFromUnitVectors(Y, f.x);
          m4.compose(sp, q, sc.set(rs, rs, rs));
          suckers.setMatrixAt(k++, m4);
        }
      }
      suckers.instanceMatrix.needsUpdate = true;
      rig.update();
    };

    // Kept from frame to frame for the cues (compared, never fed back into the pose).
    let prevC = -1, prevY = [0, 0, 0], woke = null;
    const say = (name, p, strength, bulk) => kit.cue(name, { p, strength, bulk });

    // A live pose at time c (on the stopping clock) into t.pts, with whatever it brushes.
    function livePose(t, i, c, amp, press) {
      const tr = reach[i];
      for (let j = 0; j < t.K; j++) {
        const u = j / (t.K - 1);
        between(t.poses, tr((c - M.lead(u, spread[i], 'tip'))), j, t.ctl[j], t.via);
      }
      resample(t, t.pts);
      // it is never quite still: a slow writhe down its length, and the tip yanked now and then
      const y = M.yank(c, 31 + i * 7, { every: 1.2 + 0.3 * i, chance: 0.65, hold: 0.22, back: 0.5, from: 0.5 });
      for (let n = 1; n <= N; n++) {
        const u = n / N, w = u * u * amp, ph = c * (1.7 + 0.3 * i) - u * 4 + i * 2;
        tw.set(Math.sin(ph), Math.cos(ph * 0.8 + 1), Math.sin(ph * 0.6 + 2) * 0.5).multiplyScalar(0.05 * w);
        tw.addScaledVector(t.under, -0.05 * y * Math.max(0, (u - 0.6) / 0.4) * amp);
        t.pts[n].add(tw);
      }
      offFloor(t, t.pts);
      for (let n = Q; n <= N; n++) { const r = off(t, n); kit.keepOut(roll(t.pts[n], r), r, press * (n > N - TIP ? 1 : 0.4)); }
      return y;
    }

    root.userData.through = () => T.map((t) => ({ x: t.poses[0][0].x, y: t.poses[0][0].y, r: 0.24 }));
    root.userData.parts = T.map((t) => ({ name: t.name, objects: [body, suckers], probe: () =>
      [0.35, 0.6, 0.8, 0.93, 1].map((u) => { const i = Math.round(u * N), p = t.pts[i]; return [p.x, p.y, p.z, Math.max(0.01, t.rad(u)) * gz(p.z)]; }) }));

    let probe = null;
    root.userData.probe = () => probe;

    return {
      root,
      update(s) {
        if (s.phase === 'static') {
          for (const t of T) for (let n = 0; n <= N; n++) t.pts[n].copy(t.rest[n]);
          if (woke) {
            // the coils stir and the tips lift off the floor and turn to the pointer, a little
            for (const t of T) {
              aim.copy(woke.p).sub(t.pts[N]); const l = aim.length() || 1;
              for (let n = 2; n <= N; n++) { const w = ((n - 2) / (N - 2)) ** 2 * 0.13 * woke.wake; t.pts[n].addScaledVector(aim, w / l); t.pts[n].y += 0.04 * w / 0.13; }
              for (let n = Q; n <= N; n++) kit.keepOut(t.pts[n], off(t, n));
            }
          }
          draw();
          return;
        }
        const c = clock(s.t), fs = s.fromStatic || 0;
        const amp = clamp01(s.t / 0.3) * (1 - fs);
        const set = M.ease.creep(s.settle);
        const press = s.phase === 'present' ? 1 : 0;
        if (c < prevC) prevC = -1;
        T.forEach((t, i) => {
          const y = livePose(t, i, c, amp, press);
          if (set > 0) for (let n = 0; n <= N; n++) t.pts[n].lerp(t.rest[n], set);
          if (set > 0) for (let n = Q; n <= N; n++) { const r = off(t, n); kit.keepOut(roll(t.pts[n], r), r); }
          // a yank is heard as it lands
          if (s.settle < 1 && prevC >= 0 && Math.abs(y) > 0.2 && Math.abs(prevY[i]) < 0.05) say('tick', t.pts[N], 0.25 + 0.1 * i, 0.15);
          prevY[i] = y;
        });
        // the thin one feels the folded door, and the big one squeezes the frame it has hooked
        if (press && c > 1.2 && c < 3.6) kit.interior?.touch?.(T[2].pts[N], 0.3, T[2].R[N]);
        if (prevC >= 0 && s.settle < 1) {
          const crossed = (at) => prevC < at && c >= at;
          if (crossed(A_AT + 0.05)) say('wet', T[0].pts[N], 0.3, 0.2);
          if (crossed(1.5)) say('creak', T[2].pts[N], 0.3, 0.2);
          if (crossed(1.98)) say('thud', T[0].pts[N - Q], 0.8, 0.9);
          if (crossed(STOP + 0.01)) say('snap', T[0].pts[N - Math.round(N / 6)], 1, 0.8);
          if (crossed(2.5)) say('creak', T[0].pts[N], 0.5, 0.6);
          if (crossed(LET + 0.05)) say('wet', T[0].pts[N], 0.45, 0.4);
          if (crossed(2.02)) say('tick', T[2].pts[N], 0.35, 0.15);
          if (crossed(C_KNOCK - 0.01)) say('tick', T[2].pts[N], 0.4, 0.15);
          if (crossed(B_LET + 0.02)) say('snap', T[1].pts[N], 0.6, 0.5);
        }
        prevC = c;
        draw();
        probe = { t: s.t, c, a: +reachA((c)).toFixed(3), b: +reachB((c)).toFixed(3), cc: +reachC((c)).toFixed(3) };
      },

      look(s) {
        woke = { wake: s.wake, p: s.pointer };
        try { this.update({ phase: 'static', settle: 1, t: 0, dt: s.dt }); } finally { woke = null; }
      },
    };
  },
};
