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
| `materials.js` | `makeMaterials(kit).make(kind, hex, opts)`: kinds bone, skin, wet, chitin, glass, metal, petal, fur, feather, each with a rim; any `kit.mat` option passes through, `paint` included (a function from the flat colour node to the surface's own colour: veins, mottling, a second face; applied before the grey; day 5's petals); `refract(kit, m, { bend })` makes any of them see-through jelly | every surface |
| `surface.js` | `makeSurface(kit, material, { cols, rows })`: a grid whose every vertex the caller writes each frame, normals by central differences; `gerstner(waves)`, a sharp-crested ocean wave sum | water, a pouring sheet, a membrane: a surface that is a field, not a body |
| `swim.js` | `wave(points, ...)`: a fish's travelling body wave; `along(points, curve, s, spacing)`: follow-the-leader on a path | a fish, an eel, a snake |
| `stage.js` | `makeStage(kit)`: `view`, `route`, `fitScale`, `maxScale`, `safe`, `fitView` | leaving the room |
| `decisions.js` | `decide(key)`, `chosen(key)` | every choice Robin may want back |
| `chains.js` | `makeChains(opts)`: `add({ pts, radius, give, head, from, firm, root })`, `solve(t, collide)`, `heads()`, `clearance()`, `reset()` | limbs that must bend round each other instead of passing through: stalks, tentacles, fingers |
| `strands.js` | `makeStrands(kit, material, { count, rows, radial })`: many thin tubes posed in the vertex shader from a float texture of points; `begin`, `set(c, points, radii)`, `done` once a frame | a crowd of fronds, hairs, roots or threads too many for a bone each |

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

`rod(n, { jointed: true })` stands bone k straight from point k to point k + 1, with no curve: the n + 1
points are the joints of a skeleton. Day 7's fingers are jointed rods, so a knuckle bends at the knuckle
and nowhere else.

The rig winds its triangles outwards, front faces out, with outward normals. `kit.tube` wound them inwards,
so a day that was approved on `kit.tube` and should keep that look reverses its index after `build` (day 1
does: three lines, commented where it happens).

`blade(n, { length, width(u), shape(u, v), rows, across })` is a sheet along n free bones: a petal, a leaf, a
fin. Each frame `set(stations, across, scale)` stands bone k on station k, aims it at the next and turns its
x to `across[k]`. Each vertex blends the two nearest bones, so the sheet bends through any curve the stations
make. Its front faces +z; give the material `side: 'double'` where both faces show. Day 3's fourteen petals
are blades.

`solid(bone, geometry, { under })` binds a rigid piece wholly to one bone: a panel, a plate, a shell. The
geometry is any BufferGeometry in the bone's frame; every vertex is weighted 1 to that bone and keeps the
normal it came with, so flat faces and hard edges stay flat and hard. A hinged net (day 4's box, its walls
each a chain of panels) is bones parented at their hinge lines, each with a solid on it, posed by turning
each bone about its hinge. All the pieces of a rig are still one SkinnedMesh and one draw, and moving
panels get TRAA's velocity like any skinned part. `under(p, n)` (position and normal in the bone's frame)
picks the second colour, as on a limb: the paper's inside.

A turn applied in the material (day 3's resting rosette, so the static form is posed once and never again)
goes in `positionNode`, which runs after skinning. Skinning has already written last frame's skinned position
into `positionPrevious`, so apply last frame's turn to that as well, or TRAA sees no motion and smears.

### Strands

A rod costs a bone per chord. Sixteen fronds at a dozen bones each is two hundred matrices a frame before
the body has moved, so a crowd of thin tubes uses `strands.js` instead. The caller gives each strand its
points (root first) and a radius per point, as `kit.tube` took them. The CPU carries a parallel-transport
frame down the strand and writes point, radius, normal and binormal into a float texture, three texels a
row. The vertex shader reads its strand, row and angle from an attribute and places itself on the ring with
`textureLoad`, so nothing else is uploaded and no vertex is written on the CPU.

```js
const fr = makeStrands(kit, material, { count: 16, rows: 30, radial: 5 });
root.add(fr.mesh);
// each frame
fr.begin();                       // this frame's texture becomes last frame's
for (let c = 0; c < 16; c++) fr.set(c, points[c], radii[c]);
fr.done();                        // upload
```

Last frame's texture is kept beside this one and the shader writes `positionPrevious` from it, so TRAA sees
a swinging frond as moving. Call `begin()` only once per rendered frame: a second update at the same `t`
(the lab re-poses for probes) should skip it, or the frond looks still to the velocity pass. The shadow pass
uses the material's `positionNode` (three r187), so strands cast their own shadows. The mesh's
`positionNode` is the material's, so give each strand mesh its own material. WebGL2 reads RGBA32F in a
vertex shader; `textureLoad` becomes `texelFetch` there.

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
the frame its beat starts, or `cueAt` seconds later where the movement lands after the beat's start (a
`snap`'s first held step, a fingertip arriving after its knuckle), so sound cannot drift from motion. `script.holds` feeds `motion.freeze` when the
creature's clock stops dead.

### Springs and solvers

One per part. A spring lags a part behind its beat-driven goal (the heavy end arrives late). XPBD holds
shape where the body is soft. IK puts a tip on a goal. All three run on a fixed step from their own clock
and restart warm from the kinematic pose after a seek, so the result depends only on t and a replay matches
a play-through.

A chain of points on separate springs (a frond's rows) stretches when its goal moves faster than the slow tip
can follow. `followLeader(P, max, n)` in spring.js shortens each link to its limit from the root out
(Müller, Kim and Chentanez, "Fast Simulation of Inextensible Hair and Fur", VRIPHYS 2012). `springs.g` is the
goal at the last step, so a limit can be the goal's own link length with a little give. Then
`kit.keepOutChain`, then write what moved back into the springs (day 9).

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

### Chains against the calendar

`kit.keepOut` keeps a point clear; a strand or rope is points joined by straight links, and two clear points
either side of the sill's corner join through it. `kit.keepOutChain(P, r, n, { from = 1, passes = 3, through })`
keeps each point out, then each link's middle; a link whose middle is inside moves both its ends by the
middle's push (twice it next to a pinned root) and keeps them out again. Points before `from` are pinned.
It moves P in place: a caller driving the points with springs writes back what moved, at rest, so the
spring does not drag the point into the solid again on the next frame (day 9 does). It cannot rescue a
link much longer than the corner it straddles; keep the goal itself out of the calendar. Measured by
`tools/clip.mjs`, which tests every link (edge) of the tube, not only its points. A chain that reaches into a
neighbour's room passes `through` (the open entries of `kit.neighbours()`), as `kit.keepOut` takes it: inside
an open neighbour's opening its points are kept in that door's cavity and off its folded boards (day 4's
feelers).

### Chains against each other

`makeChains` keeps limbs out of each other (Robin, 6 Dec 2026, day 3: "they kind of clip through each other
... they can kind of be curving around each other"). A chain is the caller's own control points (the ones a
`rig.rod` is drawn through) with a radius at each, so between two points it is a capsule. Each frame, pose the
points as the script wants them, then `solve(t)` moves them in place until no capsule is inside another
(plus `margin`).

```js
const set = makeChains({ margin: 0.008, iterations: 12, collar: { c: heart, c2: bud, r: 0.13 }, carry: 0.08 });
const a = set.add({ pts: k.pts, radius: (c) => r(c), give: (c) => smooth(0, CP, c),
  head: { radius: () => R, ahead: () => R * 0.72 } });          // an eye or fingertip pad on the tip
set.add({ pts: stemPts, radius: stemR, give: () => 0 });          // give 0: an obstacle only
// each frame, after posing: a.on = visible; set.solve(t, (ch, c, p) => kit.keepOut(p, r(c), 0)); set.heads();
// hang the head's mesh on a.hp
```

- **It bends, it does not dent.** A push at a contact is spread along the whole chain: nothing at the root,
  the full amount at the contact, easing off to `tip` of it beyond (a swell), so the chain curves round
  whatever is in its way. `give(c)` (0 rooted, 1 free) splits each push between the two, so where two paths
  meet the freer one bends round the other.
- **It wraps, it does not pass through.** Nearest points alone cannot tell which side two crossing axes
  belong on, so the solver remembers, per pair of segments that came near, the side each was on last frame
  and keeps it there; a chain driven through another wraps round it and slides off its end. A pair meeting
  for the first time takes the side of a neighbouring pair that already met.
- **Heads** (`head: { radius, ahead, back = 3 }`) are spheres carried `ahead()` past the tip along the last
  `back` points. They are placed from the points, so they keep out with the chain; `chain.hp` is where the
  head ended up. Call `heads()` after anything else (`kit.keepOut`) has moved the points.
- **The drawn curve, not the chords.** A Catmull-Rom tube bows out of each chord; the bow (at most 2/27 of
  the second differences, capped at `maxBow`) is added to the radius, so the tube as drawn is kept clear.
- **The collar** is where the chains leave one body together (a bud, a palm): a sphere `{ c, r }` or a capsule
  `{ c, c2, r }`. Contacts with both nearest points inside it are left to the body, easing in over `ramp`
  inside its edge. Heads are never exempt.
- **Carry.** Where a chain was pushed to last frame carries on, fading over `carry` seconds, so a pose that
  drives one chain deep into another starts from where they were kept apart, not from inside.
- **Depends only on t.** A call at the same t is the same frame posed again and lands where the first did. A
  pose held exactly (a dead stop) holds where it was put, so two pressed limbs do not rock between two
  answers. When t goes backward or jumps more than `gap` (a seek, a replay) the memory is cleared. A static
  form calls `reset()` before solving, so it is the same form however it was reached; a woken form runs on
  its own clock (day 3 uses `1e4 + wake.t`) so the waking is continuous and the sleep restores it.
- **Cost.** `iterations` is per sixtieth of a second, scaled up for a longer frame (up to 3x), and up to three
  times as many again while a contact is still deeper than half the margin; segment pairs are rejected by
  bounding spheres first. Day 3's eleven stalks and stem: 2.2 ms a frame at desktop speed, 9.3 ms at 4x
  throttle, against 1.2 and 4.3 without. Day 7's five fingers and their grown fingers (two passes, 20
  chains in the second): 0.12 ms at desktop speed, 0.47 ms at 4x.
- **From.** `add({ from })`: the segments before `from` never collide. A chain rooted on another (a finger
  grown out of a fingertip) starts inside its parent and its siblings by construction.

#### Pinned against the calendar

Solids win over chains: `collide` runs after the contacts, so a chain pressed onto the face by one that will
not give is pushed into the face, put back by `collide`, and ends inside the other: on day 7, a finger tapping
down on a finger grown out along the face. Three options together let the pinned one get out from under:

- `makeChains({ slide: true })`: a point `collide` moved remembers the way the solid pushed it for the rest of
  that solve, and a push into that solid is turned along it. Where nearly all of it was into the wall (a pinch
  head-on) the point rolls out sideways, square to the wall's push and to the other segment, on the side it is
  already on (position-based contact with friction-free sliding: Müller et al., "Position Based Dynamics",
  2007, section 3.5; Macklin et al., "Unified Particle Physics", 2014, section 6).
- `firm(c)` on a chain that will not give (0 to 1, how hard it presses at c): a chain it pins head-on against
  the wall takes that share of the push and rides up over it.
- `root` on a chain grown from another's tip: its root never pinches it, and after the contacts it moves with
  wherever the solver put its root's tip, all of it alike.

Off by default, so a day that does not ask for them solves as before (day 3 measured the same).

#### Worked example: day 7's hand

```js
const chMain = makeChains({ margin: 0.004, iterations: 8, tip: 0.5, collar, ramp: 0.03, carry: 0.08 });
const chAll = makeChains({ margin: 0.004, iterations: 8, tip: 0.6, collar, ramp: 0.03, carry: 0.08, slide: true });
// pass one: the five fingers keep out of each other; the palm is the collar
f.ch = chMain.add({ pts: f.cp, radius: (c) => fRad(f, c), give: (c) => c / (m - 1), curved: false, head });
// pass two: the fingers are fixed and press as hard as they are far out; the grown fingers bend round them
f.ob = chAll.add({ pts: f.cp, radius: (c) => fRad(f, c), give: () => 0, curved: false, firm: (c) => Math.min(1, c / (m - 1)), head });
g.ch = chAll.add({ pts: g.J, radius: (c) => gRad(g, c), give, curved: false, from: 1, root: g.parent.ob, head });
```

The grown fingers' own pose helps: on the face, a finger grows out along it, never down into it, so a pad
pressed flat to the board does not start its grown fingers inside the board and its own head. Measured with
`tools/chains.mjs 7` at 1/20, 1/30, 1/60 and 1/120 s: least clearance 3.99, 3.83, 3.53 and 3.10 mm against
a margin of 4, no frame with one finger inside another.

To measure it, the horror exposes `root.userData.chains()`: each chain as drawn (`pts: [[x, y, z, r], ...]`, an
optional `head: [x, y, z, r]` and `collar: [cx, cy, cz, c2x, c2y, c2z, r]`). `node tools/chains.mjs N` steps the
director through the performance, a waking under the pointer and a replay, and prints the least clearance per
phase; below zero is one limb inside another. The tool's collar rule is stricter than the solver's: a contact is
the body's only when the two skins meet inside the collar and one axis is inside there, and the parts of the
two segments outside the collar are then measured instead.

What it cannot do: if the script drives several limbs into the same space at once, the chains are pushed a long
way off their poses and the knot can come undone in one frame (a visible pop). The solver keeps them apart; the
script has to keep them from piling up. On day 3 the wrap also reads as crossing on screen to the analyser's S17
(it sees two limbs over each other in the picture, which is what curving round looks like) and adds snaps the
script did not cue (S22), which is why it waits behind decision D13.

### Skipping the test when nothing is near

`keepOut` on every point of every part, every frame, is most of a horror's CPU time once it has many parts
(day 11's shell outline is several hundred points, its seven arms 22 each). `kit.clear(c, R)` is the broad
test in front of it: true when nothing in a ball of radius R round c can touch a solid, so keepOut would
leave every point of radius r in it where it is (pass R = the part's reach + r). The ball must be wholly in
front of the face or wholly inside the opening's prism, and clear of the folded boards' box. It is
conservative: false means "test properly", not "touching". Day 11 tests the whole shell first, then each
ring of its outline, then each arm's bounding box as a ball, and runs keepOut and keepOutChain only on what
fails; the poses are the same as without it, and the horror's frame cost fell from 0.081 to 0.058 ms.

### Shader-posed meshes

A mesh placed in its vertex shader (strands, day 9's bell) has a position attribute of zeros, so a checker
reading the geometry on the CPU would test nothing. Each one sets `mesh.userData.vertexAt(i, v)`, which
writes vertex i as the shader places it this frame into v, in the mesh's own space; `tools/clip.mjs` asks it
for every vertex, as it asks a skinned mesh's bones. `strands.js` sets it from the texture it uploads; a
custom positionNode needs its own (day 9 evaluates the same surface function on the CPU). Keep the two in
step: the CPU copy is what the clip check believes.

### The face

`kit.face()` is the calendar's front panel in the door's horror units: `{x0, x1, y0, y1, r}`, its outline
at z = 0 and its corner radius, or null in the motion lab. Anything drawn on the face round the opening (a
light's wash, a shadow, a stain) masks itself to it, so it stops at the panel's edge and never shows on the
sky behind. Day 9's faked light is the first use: an additive quad a little in front of the face, its
falloff multiplied by a rounded-rectangle mask from `face()` and kept off the opening itself. Where `face()`
is null, use a radial window that reaches zero inside the quad, so no quad edge ever shows.

### Light

No entity makes a light at run time (a shadow-casting PointLight added on day 9, b8c7da8, hung Chrome).
Two hooks on the root reach the scene's own lights instead, and doors.js takes the strongest of the horrors
out:

- `root.userData.dim` (0 to 1) darkens the room's key and fill light, by up to three quarters at 1.
- `root.userData.glow = { k, colour, at, distance, decay }` borrows the one lamp main.js makes at startup
  (shadowless): `at` in the horror's own units, `k` its intensity and `distance` in them too, both scaled by
  the door; `k` at 0 hands it back. While lent it does not light the performing door's tray. Only decisions
  should reach for it (D3's alternative does); the default is to fake the light on the face, as above.

## Decisions

`docs/entities/DECISIONS.md` lists the questions Robin settled on 6 Dec 2026 (D1 to D12), and the keys added since. Each one is a key in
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

Day 7 has two. D9: the motion checks measure the five fingers, the forearm and the carpus, and leave the grown
fingers to `tools/chains.mjs` (`root.userData.exempt`). D14: the five fingers are one organ for overlap,
crossing and kissing (group `fingers`, as day 3's petals are `petals`), because a hand's fingers lie over each
other on screen whenever it curls or turns side-on; each finger gives the palm's frame (`frame()`, see
MOTION.md), so its lag and variety are its own bending and not the palm's turn.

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
  skinned meshes on the CPU the way the GPU does (`applyBoneTransform`), and asks a shader-posed mesh for its
  vertices (`userData.vertexAt`, "Shader-posed meshes"); without either it would see a zero array and pass.
- The tools measure master (`https://liminal-advent-calendar.projects.localhost/`) unless told otherwise. For a
  branch served elsewhere: `MOTION_BASE=http://127.0.0.1:PORT/` for `run.mjs` and `measure.mjs`,
  `--url http://127.0.0.1:PORT/` for `clip.mjs`. `MOTION_QUERY=decide=D11:alt` adds URL parameters.
- Frame cost: time `pose(i)` plus `updateMatrixWorld` in the motion lab (`window.__lab.pose`, `.root`), at
  desktop speed and at 4x CPU throttle.
- A part riding a turning root gives `frame()`; the lab records `rootFrames` and the analyser judges the part
  in that frame (MOTION.md, "Parts that ride a turning root").
- `node tools/chains.mjs N [--dt s]`: no limb inside another ("Chains against each other"). Run it at 1/20, 1/30,
  1/60 and 1/120 s; a solver that holds at one step can fail at another.
- Desktop and `?portrait`, WebGPU and `?webgl`, no console errors.

### A declared wake

Some limbs hang from a body and have no motion of their own while the body lurches: each lurch carries them
and they stream back together until they settle. Counterpoint (S15) and neighbour variety (V2, V3) would read
that as a fault, but it is what the attachment makes them do. A horror can declare those stretches:

```js
root.userData.wake = { groups: ['tendrils', 'arms'], at: [[0.75, 3.45], [3.9, 4.9]] };   // scene seconds
```

For parts in the named groups, inside those windows, the analyser skips S15 pairs, V2 samples (either end of
the 0.2 s label window) and V3 frames. Every other standard still measures every frame, and the report says
what was declared next to each of the three: "(wake of tendrils, arms declared: 3.70 s)". The motion lab passes
it through as `data.wake`.

A wake is a decision, never a quiet exemption: it lives behind a key in `decisions.js` whose `alt` measures every
frame, with a row in `docs/entities/DECISIONS.md` saying how long it is and why (day 9, D15). Keep the windows
to what the physics gives: from the first carrying move to the last, plus a few time constants of the limb's
slowest spring.

### A declared contact

Limbs that wrap round each other (`makeChains`, "Chains against each other") keep apart by pushing: where two
are pressed together, the solver moves both at once. Neighbour variety (V2) reads that as two limbs doing the same
thing at once, though neither chose it. A horror can declare the contact:

```js
root.userData.contact = { groups: ['stalks'], band: MARGIN };   // band: the solver's margin, world units
```

A V2 sample is skipped when both limbs are in a named group and their skins come within `band` of each other in
any frame of the label's half second (every second frame). The gap is 3D, probe segment to probe segment, skin to
skin (Ericson, *Real-Time Collision Detection*, 5.1.9). Limbs that are apart are still scored, as are S15, V3 and
every other standard, and the report says how many samples it skipped: "(contact of stalks declared: 55 samples
pushed)". The motion lab passes it through as `data.contact`.

Use a contact when the limbs touch throughout, and a wake (above) when a body carries them for a stretch. On
day 3 some pair of stalks is pressed in every sample of the performance, so a wake would cover all of it and switch
V2 off for the whole day; the contact skips only the pairs that are touching. Like a wake, a contact is a decision:
it sits behind a key in `decisions.js` whose `alt` scores every sample (day 3, D19).
