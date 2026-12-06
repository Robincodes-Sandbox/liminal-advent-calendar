# The entity system

Every rebuilt horror is made from the same parts in `public/js/entities/`. The horror contract
(`docs/HORROR-CONTRACT.md`) is unchanged: `build(kit)` returns `{ root, update(s), look(s) }`, the static form
is a pure function at `settle = 1`, and `root.userData.parts` carries the probes the motion lab measures.
The system only decides how a body is made and moved. Rooms, sound, the calendar, doors and the world are
not part of it.

The rules it keeps:

- One short script of beats drives every channel and fires every sound cue (`beats.js`).
- One spring or one solver per part, never stacked random layers (`spring.js`, `xpbd.js`, `ik.js`).
- Skin is skinned on the GPU; per frame only bone matrices change (`rig.js`).
- No light is added at run time. Glow is emissive colour and a rim term (`materials.js`).
- An entity may leave its room, but never through the calendar's solid geometry (`stage.js`).
- Every decision Robin has made about an entity is a key in `decisions.js`, revertible on its own.

## Parts

| File | What it gives | Use it for |
|---|---|---|
| `rig.js` | `makeRig(kit)`: `bone`, `limb` (tube round a chain, half-angle helpers at each joint), `sheet` (palm, web, fin), `rod` (a jointless limb stood on a curve each frame), `blade` (a thin sheet on a chain of free bones), `build(material)` returns one `SkinnedMesh` | anything with a skeleton, a soft limb, a petal or a fin |
| `spring.js` | `makeSprings(n, { omega })`: critically damped springs on a fixed 1/120 s step, `advance(t, goalFn)` | lag, mass, follow-through without overshoot |
| `xpbd.js` | `makeXPBD(n)`: distance, bend, volume and pin constraints, small steps | ropes, flesh that keeps volume, hanging things |
| `ik.js` | `makeIK(THREE).solve(chain, goal)`: FABRIK with hinge limits | fingers, legs, a reach to a point |
| `beats.js` | `makeBeats({ init, beats })`: `get(channel, t)`, `cues(tPrev, t, emit)`, `holds` | the performance, written down |
| `materials.js` | `makeMaterials(kit).make(kind, hex, opts)`: kinds bone, skin, wet, chitin, glass, metal, petal, fur, feather, each with a rim; `refract(kit, m, { bend })` makes any of them see-through jelly | every surface |
| `surface.js` | `makeSurface(kit, material, { cols, rows })`: a grid whose every vertex the caller writes each frame, normals by central differences; `gerstner(waves)`, a sharp-crested ocean wave sum | water, a pouring sheet, a membrane: a surface that is a field, not a body |
| `swim.js` | `wave(points, ...)`: a fish's travelling body wave; `along(points, curve, s, spacing)`: follow-the-leader on a path | a fish, an eel, a snake |
| `stage.js` | `makeStage(kit)`: `view`, `route`, `fitScale`, `maxScale`, `safe`, `fitView` | leaving the room |
| `decisions.js` | `decide(key)`, `chosen(key)` | every choice Robin may want back |

### Rig

A bone points along its local +y. `limb(chain, { radius })` generates a closed tube round the chain and, at
each nested joint, a helper bone that turns half as far as the joint. Linear blend skinning loses
`1 - cos(theta/2)` of the radius at a joint bent by theta; with the helper each blend spans theta/2, and
the helper widens to the mitre `1 / cos(theta/2)` and pushes out to the knuckle. Call `rig.update()` after
posing.

`rod(n, { radius, toward, under })` is for limbs with no joints of their own: tentacles, stalks, tails.
Each frame `rod.set(points, { girth, across })` runs a centripetal Catmull-Rom curve through the control points,
stands one of the n bones on each chord, aims it down the chord and stretches it to length. The skin
follows the curve on the GPU and the velocity pass gets last frame's bones from three, so there is no CPU
vertex rewrite and no `prevPos` attribute. `toward(T, u, out)` turns each bone's local x towards a
direction, which is how a pale underside (`under`) stays facing where the caller wants. `rod.frameAt(u)`
gives the point, tangent, side and radius for hanging suckers or eyes. `girth(u)` scales the rod's thickness all round; `across(u)` scales its
local x alone, the side `toward` turns it to, which flattens it into a fish's flank or an eel's ribbon.

The rig winds its triangles outwards, front faces out, with outward normals. `kit.tube` wound them inwards,
so a day that was approved on `kit.tube` and should keep that look reverses its index after `build` (day 1
does: three lines, commented where it happens).

`blade(n, { length, width(u), shape(u, v), rows, across })` is a sheet along n free bones: a petal, a leaf, a
fin. Each frame `set(stations, across, scale)` stands bone k on station k, aims it at the next and turns its
x to `across[k]`. Each vertex blends the two nearest bones, so the sheet bends through any curve the stations
make. Its front faces +z; give the material `side: 'double'` where both faces show. Day 3's fourteen petals
are blades.

A turn applied in the material (day 3's resting rosette, so the static form is posed once and never again)
goes in `positionNode`, which runs after skinning. Skinning has already written last frame's skinned position
into `positionPrevious`, so apply last frame's turn to that as well, or TRAA sees no motion and smears.

### Beats

```js
const script = makeBeats({
  init: { open: 0, head: [0, 0] },
  beats: [
    { at: 0.05, dur: 0.5, how: 'creep', set: { open: 1 }, cue: ['wet', { strength: 0.3 }] },
    { at: 2.0, dur: 0.12, how: 'snap', set: { head: [0.4, 0.1] }, cue: ['snap', { strength: 0.5 }] },
    { at: 3.8, hold: 0.4 },
  ],
});
```

A channel moves from wherever it is to the new value along `motion.ease[how]`, then holds. Two beats on
one channel may not overlap: that is an error at build. `script.cues(tPrev, t, emit)` fires each cue on
the frame its beat starts, so sound cannot drift from motion. `script.holds` feeds `motion.freeze` when the
creature's clock stops dead.

### Springs and solvers

One per part. A spring lags a part behind its beat-driven goal (the heavy end arrives late). XPBD holds
shape where the body is soft. IK puts a tip on a goal. All three run on a fixed step from their own clock
and restart warm from the kinematic pose after a seek, so the result depends only on t and a replay matches
a play-through.

### Surfaces

`makeSurface(kit, material, { cols, rows })` is for a surface whose shape is a field rather than a body:
water, a pouring sheet, a membrane. Each frame `write((i, j, u, v, out) => out.set(x, y, z))` places every
vertex (`u` runs across the grid, `v` along it), then `done()` works out normals by central differences and
flags the upload. The grid and its index are built once at build time. `at(i, j, out)` reads a written point
back, for probes or for something riding the surface. Use it sparingly: every vertex is a CPU write per frame,
so a 40 x 72 grid (about 3,000 vertices) is the scale to aim for. A body that bends is a rig, not a surface.

`gerstner(waves)` returns `sample(x, z, t, out, gain)`, a sum of Gerstner (trochoidal) waves: each moves points
in a circle, forward on the crest and back in the trough, so crests pinch sharp and troughs flatten, which is
what reads as a sea rather than a sine sheet (Tessendorf, "Simulating Ocean Water", 2001, section 3; Finch,
GPU Gems 1, ch. 1, 2004, eq. 9). A wave is `{ dir: [dx, dz], len, amp, speed, steep, phase }`; steepness is
Finch's Q spread across the waves as `Q_i = steep / (k_i A_i N)`, so 1 is a cusp and the sum never loops.

### Swimmers

`swim.js` gives the two ways a long body follows its head, both pure functions of their phase so replays,
held frames and the static pose agree.

`wave(points, { head, fwd, side, len, amp, k, phase })` is a fish. A carangiform swimmer bends in a wave that
runs head to tail and grows towards the tail: offset `amp(x) sin(k x - phase)`, x 0 at the head and 1 at the
tail, with `amp` small at the head and largest at the tail, about quadratic (Lighthill, J. Fluid Mech. 9,
1960; Videler, "Fish Swimming", 1993, ch. 7: tail beat about a tenth of the body, body wave about one body
length; Tu and Terzopoulos, "Artificial Fishes", SIGGRAPH 1994). Each point is placed one segment from the
last along the curve, so a hard wriggle never stretches the fish. Feed the points to a `rod`.

`along(points, curve, s, spacing, tmp)` is an eel or a snake: the head at arc length `s` on a three.js curve
and every point `spacing` further back on the same track (follow-the-leader), so the body slides along its
own path instead of swinging. Points behind the start carry straight on along the start's tangent.

### Stage

The route out goes through the mouth of the opening, never through the face. While any part is behind or
level with the face it is no larger than `fitScale(radius)`. Out in front, `safe(p, radius)` keeps it in the
camera-safe zone and `maxScale(p, radius)` caps its size. `fitView(p, radius)` is decision D8: the scale that
keeps the whole body in the viewport on a narrow screen (1 when D8 is reverted). The camera comes from
`kit.camera()`, live, in the door's horror units.

`kit.calendar()` gives the calendar's outer box in the same units, `{ x0, x1, y0, y1, z0, z1 }`: its sides,
bottom and top edges, the back and the front of the face (a little proud of it, for the frame's studs). Past
any of those there is nothing solid, so an entity may rise above the top edge, hang off a side or pass behind
the back without touching the calendar; `tools/clip.mjs` counts everything outside the box as open air. It
is read live (the object is reused; copy what you keep) and is null outside the calendar. The lab gets the
box `tools/motion/measure.mjs` recorded for the day.

## Decisions

`docs/entities/DECISIONS.md` lists the questions Robin settled on 6 Dec 2026 (D1 to D12). Each one is a key in
`public/js/entities/decisions.js` with both options built:

```js
import { chosen } from '../entities/decisions.js';
if (chosen('D8')) scale *= stage.fitView(p, radius);
```

- Flip a key's `value` to `'alt'` to restore the other option; nothing else changes.
- Test without editing: `?decide=D8:alt`, several as `?decide=D8:alt,D11:alt`.
- Per-day keys are written with the day (`D5.14`) and fall back to their family (`D5`).
- An entity reads a decision only through `decide` or `chosen`, never by testing the day.
- A key lands with its implementation in its own commit, message `Decision Dn: ...`, so `git revert` works on
  one decision alone.

A per-day decision reads the same way. D11 freezes day 2 as the bar; the alternative is his 233423 requests,
built and waiting:

```js
const FROZEN = chosen('D11');
const look = makeBeats({ init, beats: FROZEN ? [] : [ /* the written look script */ ] });
// per eye, each frame: the script's look when reverted, the approved drift when frozen
if (!FROZEN) look.get(`e${i}`, mt, lookAt);
```

Measure both sides: `MOTION_QUERY=decide=D11:alt` for the motion run, `?decide=D11:alt` in the browser.

## Worked example: day 1's tentacles on a rod

Day 1 was the quality bar and kept its pose code verbatim. Only the skin changed, from `kit.tube` (a CPU
rewrite of 65 x 13 vertices per arm per frame, plus a `prevPos` upload for motion vectors) to a rod:

```js
import { makeRig } from '../entities/rig.js';

const rig = makeRig(kit, { radial: 12 });
const rod = rig.rod(22, {
  radius,                                     // the same taper as before
  rings: 3, side: 12,
  toward: (T, u, out) => underOf(arm)(T, u, out),   // the side the suckers face
  under: (u, d) => (d.x > 0.25 ? 1 : d.x > 0.05 ? (d.x - 0.05) / 0.2 : 0),
});
const skin = rig.build(body);                // one SkinnedMesh per arm
root.add(skin);

// each frame, after the existing pose code has filled arm.pts:
rod.set(arm.pts, { girth: (s) => lerp(1, arm.gir, smooth(0.15, 0.45, s)) });
const fr = rod.frameAt(u);                    // suckers hang from fr.p, fr.t, fr.r as before
```

The control points, and so the probes the motion lab reads, are identical; what changes is cost and
skin detail (the tube's crease bunching on the inside of a bend is not reproduced; see the day 1 report).

## Worked example: day 3's flower, rebuilt

Day 3 was rebuilt from Robin's notes rather than ported. How the parts carry it:

- **One script.** `makeBeats` writes the look about the room (to the hinge side, across, up, back to the
  viewer), the heads following a beat late, the head's jerks left and right, the yanks and the dead stop
  (`{ at: HOLD_AT, hold: HOLD }`, fed to `M.freeze` as the performance's clock). The same script fires every cue.
- **Written actions, not noise.** Each stalk runs a keyed sequence (reach, curl, flap, hold, uncurl, sweep,
  withdraw, fetch), Catmull-Rom between keys. Neighbours round the bouquet are five apart in the order, so
  they never do the same thing at once, and the sweeps alternate direction by slot.
- **Weight.** The bud lags the performance's clock by 0.08 s, each stalk's thick end lags its tip by 0.1 s,
  and the head's jerk drags the sheaf round after it, softened over a tenth of a second.
- **Petals are blades.** Each checks its clearance from the folded boards every third of a bone and across
  the blade (edges, midline and halfway), and opens only as far as the boards let it.
- **Stalks that would touch on screen are eased apart** by bending them from the bud: the touching point moves
  the whole way, the root not at all, the tip a third as far, so the heads barely swing. The bend goes
  through one spring per stalk (`makeSprings(STALKS * 4, { omega: 22 })`) advanced on the performance's clock,
  so the dead stop holds the springs too. Run on wall time, they kept moving through the stop and the
  analyser lost it.

## Checking an entity

Data first, screenshots for the look only:

- `node tools/motion/run.mjs N NAME`: the motion standards on the probes.
- `node tools/clip.mjs N` and `--wake`: nothing through the calendar, and the static form restored. It poses
  skinned meshes on the CPU the way the GPU does (`applyBoneTransform`).
- The tools measure master (`https://liminal-advent-calendar.projects.localhost/`) unless told otherwise. For a
  branch served elsewhere: `MOTION_BASE=http://127.0.0.1:PORT/` for `run.mjs` and `measure.mjs`,
  `--url http://127.0.0.1:PORT/` for `clip.mjs`. `MOTION_QUERY=decide=D11:alt` adds URL parameters.
- Frame cost: time `pose(i)` plus `updateMatrixWorld` in the motion lab (`window.__lab.pose`, `.root`), at
  desktop speed and at 4x CPU throttle.
- Desktop and `?portrait`, WebGPU and `?webgl`, no console errors.
