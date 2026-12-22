# The horror contract

Each door has one horror, in `public/js/horrors/dayNN.js` (two digits: `day01.js` to `day24.js`). A
horror module builds its geometry once and poses it from the state it is handed. The lifecycle
(`public/js/calendar/doors.js`) owns time, greying and dissolving. A missing or broken module shows a
grey placeholder rather than breaking the page.

Geometry you rewrite each frame: set `needsUpdate` (and an update range if only part is in use) on every
frame that changes it. Once the horror freezes, the lifecycle makes its `DynamicDrawUsage` attributes
static, so they stop being re-sent every render call, and makes them dynamic again on a wake or replay
(PERFORMANCE.md, "At rest"). A large buffer you always flag can be static from the start, as day 2's are.

`day01.js` (tentacles) is the worked example. Read it and `kit.js` before writing one.

## The module

```js
export default {
  name: 'The knot',        // shown to screen readers when the door opens; short, sentence case
  presentFor: 4.2,         // seconds of full performance, 3 to 9 (clamped; most sit at 4 to 5)
  build(kit) {             // called once when the door opens
    const root = new kit.THREE.Group();
    // ... build meshes with kit.mat / kit.mesh / kit.instanced / kit.tube
    return {
      root,
      update(s) { /* pose everything from s */ },
      look(s) { /* optional: the static form, woken by the pointer (below) */ },
    };
  },
};
```

`update(s)` is called every frame until the horror reaches its static form, then never again. The
last call is `update` with `s.settle === 1`.

| field | meaning |
|---|---|
| `s.t` | seconds since the horror started. It starts 1.9 s into the 2.8 s door fold, while the boards are still folding back across the left of the opening; `kit.keepOut` follows them |
| `s.dt` | seconds since the last frame (0 on the static call) |
| `s.phase` | `'present'` (t < presentFor), `'settle'` (the next 1.6 s), `'static'` |
| `s.settle` | 0 while present, rising 0 to 1 through settle, 1 when static |
| `s.presentFor` | the clamped presentFor |
| `s.cavity` | `{w, h, d}`, the cavity in horror units (below) |

## Space and scale

Local frame: x right, y up, z out of the door towards the viewer. Origin is the centre of the opening,
on the front face of the calendar.

- A 1 by 1 door's cavity spans x and y from -0.5 to 0.5 and z from about -1.3 (the back) to 0 (the
  opening). Big doors are scaled up by their shorter side, so a horror is the same at every size;
  long doors give a wider `cavity.w` or taller `cavity.h` instead. Use `s.cavity`, not constants.
- While present a horror may come out of the box, up to z = 2.5 and x, y within plus or minus 1.5,
  but it must never pass through anything solid (Robin, 2026-12-04: "shouldn't clip through things"):
  - Inside the cavity, stay off the walls: x and y within plus or minus (`cavity.w/2`, `cavity.h/2`)
    less the part's own radius, z above `-cavity.d` plus its radius.
  - Outside the opening, nothing may go behind the calendar's front face: wherever |x| > w/2 or
    |y| > h/2, z must be at least the part's radius. Things leaving the box go out through the opening,
    then can lie on or slide over the front face, resting on it rather than sinking into it.
  - The door: nothing swings outward any more (Robin, 2026-12-04: *"nothing swings outwards"*). Each
    door is a row of upright boards that fold inward like a concertina and stack against the left side
    of the opening, inside the cavity: fully open, the stack is about 15% of the door's width across
    and 0.3 to 0.5 deep, from x = -w/2. `kit.keepOut` knows where the boards are on every frame, so a
    horror that calls it never passes through them. Static forms should leave that strip clear.
  - Your own parts should not interpenetrate either (a tentacle through the eye, petals through each
    other). Clamp control points with the part's radius, not just its centre line.
- The camera leans in towards the open door while a horror is present.
- Light (Robin, 2026-12-04: *"a bright light on the inside of any that are active. dimmer light on older
  open days"*): a warm lamp hidden behind the top lip of the opening lights the active door's cavity
  brightly, and fades to a dim glow once the horror is static. Horrors are lit from above-front inside
  the box, so an eye or a face turned up into it catches the light.

### Door 24

Door 24 is the one exception to the limits above (Robin, 2026-12-22: *"yes this is day 24 it's allowed"*).
Its horror leaves the cavity, goes round behind the calendar and comes back round the calendar's top left
corner, far outside x, y within 1.5: three tentacles over the corner, then its head from behind it. Three
things make that possible, and no other door uses them:

- `kit.calendar()` gives the whole box in door units. The horror keeps every part off that box by the
  part's radius, lying on the front face, the top and the left side or hanging in the open air behind and
  beside them. Once it has left its own cavity it treats the door opening as solid too, so nothing
  crossing the front face dips into it. "Never pass through anything solid" still holds in full, and
  `tools/clip.mjs 24` tests it against the whole calendar.
- `root.userData.quake`, an object `{ x, y, rz, rx }` or null, read by `main.js` every frame while the
  horror is live: where the calendar's holder (the box, every door and every horror in it) has been knocked
  to, x and y in door widths and the two twists in radians. The horror works it out as a sum of single
  blows, each one lurch that swings back and dies, so the shake is a row of jolts and never a steady buzz;
  door 24 keeps it under about 0.06 door widths. It dies away in about a quarter of a second when the
  value goes, is null outside `present`, and is ignored under reduced motion.
- `root.userData.pull` may go outside 0 to 1. Above 1 (door 24 uses up to 2, for its small inner door) a
  desk camera goes on past the usual lean towards a point 0.42 of its home distance straight out from the
  door; other doors' 0 to 1 behaves exactly as before. Negative takes the camera back towards its home
  framing and slides the view across and up towards door 24's corner, so what comes round it is on the
  screen: across by 0.42 of the way, up by 0.55 of the door's height and back by 15% on a desk screen; on
  an upright phone, where the calendar fills the width at home, across by 1.15, up by 0.45 and back by 40%.
- `root.userData.glow` is lent from the small door's clack (3.0 s) to the end of `present`: the room's own
  lamp, same colour, moved low in the room with its reach stopping at the calendar's top, so the head and
  tentacles outside the box are never lit from below. It is null in `settle` and `static`.

Its interior is the `void` space as master had it: a plaster vestibule, a wall with a doorway in an iron
frame, and the black beyond. The horror builds the small plank door that hangs in that doorway, and the
chain that stops it. Besides `kit.keepOut` it keeps its own limbs off the wall's two jambs and lintel and
off the leaf where the leaf is that frame, since the kit knows neither.

## The static form

When the performance ends the horror settles, over 1.6 s, into a small, cut-back version of itself,
and the lifecycle greys it out. That is what stays behind the open door for good, and what a reload
shows.

- It must be a pure function of `settle = 1`: no `t`, no randomness at pose time (a seeded `kit.rng`
  at build time is fine). A reload calls `update` once with the static state and nothing else.
- It must fit inside the cavity: every vertex with z below about -0.05, inside x and y of plus or
  minus `cavity.w/2` and `cavity.h/2`, with a little margin.
- Smaller or cut back, still recognisably the same creature: tentacles coiled to stubs, a mass sunk
  to a puddle, an eye half shut.
- Make the settle a real movement (retract, deflate, curl, sink), easing from the live pose to the
  static pose, not a cut.

Practical pattern (day01): compute `live = 1 - ease.inOutCubic(s.settle)` and scale every time-driven
term by it, lerping lengths, sizes and openness between their static and live values.

A settle that lerps straight from the live pose to the static one cuts through whatever is between
them: day 1's tentacles went through the face and the folded boards that way. Retract along the path
the part came out by, and only blend into the static pose once everything is back inside.

## Woken by the pointer

Robin, 2026-12-04: *"when hovering over an "inactive" entity it should come to life slightly, not
growing much, but interact slightly with the mouse e.g. looking at it, tilting towards it, colour
should fade in 25%"*.

When the pointer is over an open door whose horror is static, the lifecycle wakes it: `wake` eases 0
to 1 over 0.8 s and back over 1.2 s after the pointer leaves, a quarter of the colour comes back
(grey 1 to 0.75), and `look(s)` is called every frame while `wake > 0`. When `wake` reaches 0 the
lifecycle calls `update` with the static state once more, so the form is exactly what a reload shows.

| field | meaning |
|---|---|
| `s.wake` | 0 to 1, eased |
| `s.pointer` | a Vector3, where the pointer meets the plane of the opening (z = 0), in horror units |
| `s.t`, `s.dt` | seconds since this waking began, and since the last frame |
| `s.cavity`, `s.presentFor` | as in `update` |

- Pose absolutely from the static form plus offsets scaled by `wake`, never by accumulating, so it
  ends exactly at the static form. The simplest way (days 2 and 3): set a few "woken" values, call
  your own `update` with `{phase: 'static', settle: 1, t: 0}`, and read them there.
- Slight: growth of a few percent at most, a few degrees of lean. Slow and deliberate, no bounce.
  `kit.follow()` gives the house motion for attention: a held stare, one stepped re-aim, then a slow
  lag; `follow.update(yaw, pitch, s)` returns the angles to use, already faded with `wake`.
- `kit.keepOut` still applies to everything you move.
  For a chain of points (a strand, a rope), `kit.keepOutChain(P, r, n, {from})` keeps each point and the
  middle of each link out, so two clear points cannot join through the sill's corner.
- Without `look`, the whole root leans a few degrees towards the pointer about its own centre.

## Replay

Robin, voice note 2026-12-05-142805: *"when there's a static on and I click on it ... it jumps back to that
kind of initial, so it needs to continue from the initial form"*.

Clicking an open door plays its horror again. The lifecycle holds whatever form was on screen (the static
form, or the woken form under the pointer) while the click plays, then starts the performance at the module's
`replayFrom` (seconds into the present, default 0) and passes `s.fromStatic`, falling 1 to 0 over 1.2 s.

| field | meaning |
|---|---|
| `replayFrom` (module) | where in the performance a replay starts. Skip an entrance that begins hidden, so a replay picks up from what is already out |
| `s.fromStatic` | 1 at the click, eased to 0 over 1.2 s; 0 on a first opening and once the blend is over |
| `s.fromWake`, `s.pointer` | how woken the form was when clicked, and the pointer then, so the first replayed frame matches what was on screen |
| `s.pointerNow` | in `update`: where the pointer meets the plane of the opening now (a Vector3, horror units), or null when it is off the door or the door is not live. For a horror that watches the pointer while it performs; layer it on the performance, never replace it |

- At `fromStatic = 1` the pose must be exactly what was on screen at the click: the static form with the
  woken offsets for `fromWake` and `pointer`. Blend each value you pose from that toward the live value by
  `1 - fromStatic`, the way the settle blends the other way.
- Lerp angles and lengths, not vertex positions, so a part does not cut through another on the way.
- Grey, dissolve and the root's hover lean are eased by the lifecycle.
- Check it: `?reset&all&still`, wake the form, click, and record the frame-to-frame change. There must be
  no one-frame jump at the start of the performance.

## Motion

Every horror moves in the house language: `docs/MOTION.md` has the research, the rules and the
vocabulary; `kit.motion` is the code (`public/js/horrors/motion.js`, pure functions of time and a seed).
In short:

- Hold more than you move. Most parts are dead still or creeping at an even speed; a move is an event.
- No ease on both ends of a move: start at speed or stop dead (`ease.strike`, `ease.lunge`, `snap`,
  `ease.creep`). One part per creature may move naturally (`ease.smooth`), as the contrast.
- No anticipation, no overshoot, no moving hold on the creature.
- Parts keep different time: at least two clocks per creature (smooth `s.t`, `frames(t, 8 to 12)`, a
  `freeze` clock), seeded per part so no two limbs yank or breathe together.
- Limbs lead from the tip (`lead`) or are yanked from outside (`yank`); eyes jump and fixate (`glance`).
- One jo-ha-kyū move per performance (`ease.jhk`): it gathers slowly and ends at once.
- Make contact: a part that reaches a wall, the lip, the lamp or the boards catches there (`caught`),
  then slips on; on the boards it touches them (next section) and the door gives.
- The settle is a withdrawal on `creep` or `steps`, ending exactly on the static form.

Build tracks and clocks once in `build` (`motion.track`, `motion.freeze`) and read them in `update`.

## Touching the door

Robin, 2026-12-04: *"should look very much like they're making contact with things, even the door, eg.
brushing past the door should concertina it inwards a bit more etc, springing back a little as it eases"*.

`kit.touch(p, pressure)` (also handed as `s.touch` in `update` and `look`) tells the director that a part
is pressing on the door's boards this frame:

- `p` is the point of contact in horror units (a Vector3 or any `{x, y, z}`), usually a part's centre
  after `kit.keepOut` has pushed it off the boards, or the point on the boards nearest it.
- `pressure` runs 0 to 1. 1 is a firm shove: the boards within about 0.4 units of `p` fold in up to
  0.12 rad further (closer boards more) and the whole stack gives about 0.05 deeper into the cavity.
  0.2 to 0.4 is a brush.
- Call it on every frame the contact lasts; touches in one frame add up, capped at 1. When the calls
  stop the boards spring back with one small overshoot and settle in about 0.6 s. The spring lives in
  the director, so `update` stays a function of its state.
- The boards move on the next frame and `kit.fold` follows them, so `kit.keepOut` stays right.
- Never touch in the static call (`settle === 1`): the static form is what a reload shows, boards at rest.
- Typical use: after `kit.keepOut(v, r)`, if `v` moved and the part was heading into the boards, touch at
  `v` with a pressure from how far it was moved or how fast it was going. `kit.keepOut(v, r, press)`
  does this itself: when `press > 0` and the boards pushed `v` back, it calls `kit.touch(v, pressure)`
  with `pressure = press * (0.35 + pushed / r)`, capped at 1. Pass `press` only in the performance and
  the wake, never in the static call.
- On the horror's side the contact shows too: the part catches (`kit.motion.caught`), holds against the
  boards for a beat while it presses, then slips on. The creature does not spring; the door does.
- The director's side: `makeKit({ ..., touch })` takes the handler, or the director sets
  `kit.onTouch = (p, pressure) => ...` after `build`. `kit.touch` calls whichever is set (nothing until
  then), so horrors can call it before the boards answer. `s.touch` is the same function.

The pointer does the same, gently, when it is dragged across an open door's folded boards.

## Neighbours

Robin, 2026-12-05, day 4: *"remember if some of the doors are open it snakes inside of the other rooms"*.

- `kit.neighbours()` returns the doors whose openings lie within 2.5 units of this one's, as
  `[{day, x, y, w, h, d, k, open, fold}]` in this door's horror units: the opening's centre and size, its
  cavity's depth, the scale from that door to this one, whether it stands open this frame (not closed,
  boards fully folded) and its folded boards' box (`{x0, x1, z0, z1}`, or null). The rectangles are fixed;
  `open` and `fold` are read live each call (director, `neighboursOf` in `doors.js`). It is empty in the
  motion lab.
- A part may leave its own cavity only into an open neighbour's opening. Pass
  `kit.neighbours().filter((n) => n.open)` to `kit.keepOut` as `through`, and give every reach a route
  for when that door is shut (day 4's tips tap on the shut boards instead).
- A door can open or close while the horror performs; read the list every frame, never cache `open`.
- The static form must not depend on the neighbours: a reload shows it whatever else is open, so the
  parts are back in their own cavity before settle ends.
- A horror that breaks through its own back wall (an interior with `damage`) reports the opening as
  `root.userData.through = () => [{x, y, r}]` in horror units. `tools/clip.mjs` counts those holes and
  every open neighbour's opening as open space.

## Sound

Robin, 2026-12-05: *"sound effects, light, not cliche, not excessive, complementing movement, think more
dreadful menacing ticking scratching, almost like exaggerated siubliminal motion, bassier sounds"*.
`docs/SOUND.md` has the research and the mix.

`kit.cue(name, o)` (also handed as `s.cue` in `update` and `look`) marks a moment of motion that should
be heard. It is a no-op while sound is off or not yet started, so call it freely.

| name | when | what it sounds like |
|---|---|---|
| `'tick'` | a small part jumps to a new pose: a held-frame step, a saccade, a snap of a tip | a dry, tiny click with a little low body |
| `'snap'` | a bigger cut: a limb yanked, a stretch glitch, a part suddenly elsewhere | a crack with a short sub thump under it |
| `'thud'` | a heavy part stops dead or lands (the end of a `strike` or `lunge`) | low and felt more than heard |
| `'scrape'` | a part dragged along a surface; call every frame it drags | a rasp that lasts while the calls do |
| `'wet'` | a mouth, a membrane, a sucker letting go, an eye opening | a short wet click |
| `'creak'` | strain: a part pressing and holding | a low groan, slow to start |
| `'crumble'` | something breaks and falls: plaster off a wall, grit, rubble | a trickle of grit falling, about a second |
| `'rumble'` | the whole calendar shaken (door 24's `quake`); cue once as it starts | a sub rumble with a hull groan over it, about two and a half seconds |

- `o.p`: where, in horror units (a Vector3 or `{x, y, z}`); it places the sound left to right and
  front to back. Read at once and never kept, so scratch vectors are fine.
- `o.strength`: 0 to 1 (0.5 by default). 1 is the loudest move of the performance; most cues sit at
  0.2 to 0.5.
- `o.bulk`: 0 to 1 (0.3 by default), how heavy the part is: 0 a fingertip or an eyelid, 1 the whole
  body. Pitch drops and the low body grows with it, so a limb's jump ticks and a mass's move thuds.
- Cue the moment the pose changes, on the same frame: a `snap(t, at)` cues when `t` first passes
  `at`, a `yank` when its value jumps. Compare with last frame's value (keep it in a closure) and
  cue once per change, not every frame of a hold. `scrape` is the exception: call it every frame.
- Hold more than you cue. A few cues a second at the busiest, most of them ticks. Silence between
  moves is part of the sound.
- Never cue from the static call (`settle === 1`) or a replayed static pose.
- Horrors that never call `kit.cue` are heard anyway: the director samples a few parts of every live
  horror each frame and turns their jumps into ticks and thuds by size (`public/js/audio/sonify.js`).
  The first `kit.cue` a horror makes switches that off for its door, so cue every move you want heard.

## The kit

`build(kit)` gets a kit for its door. Everything it makes through the kit is greyed and dissolved
automatically.

- `kit.mat(hex, opts)`: a MeshStandardNodeMaterial in a flat palette colour. Options: `rough` (0.88),
  `metal` (0), `emissive` (strength of a glow, which fades as it greys), `glow` (glow colour), `print`
  (`'dots' | 'rows' | 'grid' | 'hatch'`, the diagrams' faint surface prints), `printScale` (8),
  `transient` (true: eaten away by noise with a hot amber rim during settle, gone when static; use
  for spray, slime, drips, the parts that are only there for the show), `side` (`'double'` for
  sheets), `flat` (faceted shading), `opacity` (below 1 for membranes, sparingly).
- `kit.mesh(geometry, material)` and `kit.instanced(geometry, material, count)`: shadows on.
  Instanced meshes are set for per-frame matrix updates.
- `kit.tube(material, {segments, radial, radius(u)})`: a bending tube. Call
  `tube.setPoints(vec3[])` each frame with a few control points; `tube.frameAt(u)` gives the point,
  tangent, normal, binormal and radius there, to hang suckers, spines or eyes on.
- `kit.keepOut(v, r, press = 0, through = null)`: moves point `v` (radius `r`) off every solid surface: the cavity walls and back,
  the front face outside the opening, the lip of the opening and the folded door boards where they
  are that frame, keeping a rounded distance `r` round their edges. Run it on every tube control point
  and every part centre you pose, instanced ones included (eyes, suckers), with the part's real
  radius; it is the no-clipping rule in one call. It moves points, not surfaces: a marching-cubes or
  other field surface also needs its field kept clear (day02 empties the cells round `kit.fold`, the
  boards' box in horror units). Your own parts colliding with
  each other are still yours to prevent. `through` is a list of open neighbours (see Neighbours): a
  point in front of the face inside one's opening is kept in that door's cavity and off its folded
  boards instead of being pushed back onto the face.
- `kit.neighbours()`: the doors round this one and whether each stands open (see Neighbours).
- `kit.face()`: the front panel's outline in this door's horror units, `{x0, x1, y0, y1, r}`, or null in the
  motion lab (docs/ENTITY-SYSTEM.md, "The face").
- `kit.motion`: the motion vocabulary (see Motion, and `docs/MOTION.md`).
- `kit.touch(p, pressure)`: a part pressing on the door's boards this frame (see Touching the door).
- `kit.cue(name, {p, strength, bulk})`: a moment of motion to be heard (see Sound).
- `kit.interior`: the door's interior and its props, null for a bare tray (see Interior).
- `kit.rng(seed)` (seeded: `()`, `.range(a, b)`, `.pick(arr)`, `.sign()`), `kit.noise1(x, seed)`,
  `kit.ease` (inOutCubic, outCubic, inCubic, outBack, outElastic, outQuint), `kit.smooth`,
  `kit.lerp`, `kit.clamp01`.
- Colour: `kit.PALETTE` (ink, slate, red, blue, green, amber, purple, wash, laneFloor, grid, grey,
  paper, bone), with `kit.tint(hex, k)`, `kit.shade(hex, k)`, `kit.blend(a, b, k)`.
- `kit.uniforms.time` is the horror's clock as a TSL uniform, for shader-side motion in custom
  nodes. If you write your own node material, build it from `kit.mat` and extend its nodes so the
  grey and dissolve still apply.

## Interior

Robin, 2026-12-04: *"the interior of each window should be different too, some can be normal "boxes" wth
different textures, matierals, other objects alongside the creatures to give each a sense of being a scene
etc - others can open into unimaginable spaces"*.

Every door has an interior, defined in `public/js/calendar/interiors.js` (`INTERIORS`, one entry per day).
It is built with the horror, in the director's `prepare`, never during the page's first frames;
its pipelines go through the same precompile as the horror, before the horror's (`render/precompile.js`),
and it is added to the door's anchor in `mount`, just before the horror.

Nothing is ever shown empty (Robin, 2026-12-05: *"It's blank, empty until it loads, so you need to make sure
it's all loaded before it starts then"*). `prepare` runs at three moments: once the page has been still for
`PRELOAD_QUIET` (0.8 s), the director builds and compiles the next door that can open, one at a time,
latest day first, so today's door is ready before it is pressed; a hover prefetches the door under the
pointer; and a press on a door not yet built starts it. The door's fold waits until the horror and its
interior are built and both compiled, however long that takes, and never starts before `MIN_HOLD`. A
compile that has not settled after `COMPILE_WAIT` (12 s) is logged and the horror is shown anyway. A door
restored open at load is built by the loader's warm-up, before the first frame.

### The two families

- **Dressed**: the box is a small room. A liner just inside the tray takes one procedural surface on its
  walls, floor and ceiling, and the tray's own iron is hidden. Surfaces (`SURFACES`, all shader-only, no
  textures): `tiles` (cracked tiles with a tidemark above standing water), `plaster` (wet, blistered),
  `wallpaper` (a faded print torn back to rust), `planks` (ship's boards), `paint` (two-tone with a
  dado stripe). Props (`PROPS`): `pipe`, `bulb` on a cord, `water`, `jars` on a shelf, `chair`, `picture`.
  Every prop is lit by the door's own lamp.
- **Beyond**: the back of the box is gone and the opening looks into a space far larger than the box.
  Built: `corridor` and `universe` (`BEYOND`).

An entry is `{ kind: 'dressed', surface: [name, opts], props: [[name, opts], ...] }`,
`{ kind: 'beyond', space: [name, opts] }`, or `{ kind: 'plain' }` (the bare tray, for a space specified
below and not built yet).

### How a beyond space is drawn

One card, a plane just behind the tray, larger than the back opening. Its shader ray-traces the space from
the camera through each fragment, so the space has true parallax and costs one draw call. No stencil (the
scene pass's depth has none, and SSGI and TRAA read that pass):

- `maskNode` keeps a fragment only where its ray from the camera passes through the door's front opening,
  so a space never shows anywhere but its own door.
- `depthNode` presses the whole space into a thin slice just behind the tray's back plane, so the tray
  walls, the folded door and the horror always cover it.
- The MRT normal faces the camera and `diffuseColor` is 0, so SSGI neither darkens nor bounces off it.
- The tray is hidden. A liner of four walls (no front, no back) takes its place with the card's material,
  so from a steep angle the walls, floor and ceiling show the space too and the opening reads as a way
  through, not an empty box. The walls keep their own depth (the card's is pressed into the slice), so
  they still cover the neighbouring trays as the iron did. Both meshes carry `userData.portal`.
- The space is laid out round the line from the camera to the back of the box. The opening covers about
  2.3 degrees of view from the camera's home (about 3 once the camera has gone to an open door), so
  whatever matters sits within a degree of that line. The line follows the camera with a lag of about
  6 s for small drifts, so a lean shows parallax and the space slowly turns back to face the viewer; a
  large move, such as the camera going to a door just opened, is caught up in about a second.

Leak check (2026-12-05, days 4, 8 and 17 open, walls lined): with every portal mesh painted magenta and
the camera at the front, right, left and high, nothing lands outside an opening or on its edge, except
a dotted row of 10 single pixels on door 8's top edge in the high view, within a pixel of the edge.

### Touching the props

`kit.interior` is the door's interior (null for a plain tray):

- `kit.interior.kind`: `'dressed'` or `'beyond'`.
- `kit.interior.props`: `{ name, p, r }` per prop, `p` its centre in horror units, `r` its reach.
- `kit.interior.prop(name)`: one of those, or null.
- `kit.interior.waterLevel`: the water's height (y, horror units), or null in a dry room.
- `kit.interior.tank`: with `['water', { glass: true }]`, the glass pane in front of the water,
  `{ z, top, wave }`: the pane's z and the top of its rail (horror units), and the three standing-wave
  heights now (metres, for checks). Keep parts in front of the pane above `top`. Null without a tank.
  The water's own options: `level`, and with `glass` the slosh (`rise`, `slosh`, `kick`) and `inset`
  (metres from the tray's front to the pane; day 1 uses 0.3 so the tank stands behind the folded door).
- `kit.interior.damage` (with `damage` in the spec): holes broken through the back wall. Spec options
  `holes` (how many), `cracked` (only the first n grow cracks, the rest are clean punches), `up` (cracks
  run that much further up than down) and `rings` (broken rings of crack round each cracked hole). Day 1
  no longer uses it; it is there for things that do come out of a wall.
- `kit.interior.touch(p, pressure, r = 0)`: a part at `p` (horror units, radius `r`) presses on whatever
  prop is within reach. Call it on every frame the contact lasts, like `kit.touch`; each prop answers at
  most every 0.3 s, so held contact reads as knocks. The bulb and picture swing, the chair rocks, the
  jars rattle, the water rings where a part crosses its surface. Pressure 0 to 1, as for `kit.touch`.
- `kit.interior.hits`: how many touches each prop has answered, by name, for checks.
- Every `kit.touch` (a part on the boards) is also passed to `kit.interior.touch`.

Use it in the performance and the wake only, never in the static call. Typical use: after `kit.keepOut`
on a part, `if (!staticPose && kit.interior) kit.interior.touch(v, 0.6 * live, radius)`. Days 1 to 3 do
this: day 1's tentacles ring the water, day 2's mass rattles the jars, day 3's stem and eyes swing the
picture and rock the chair. Props do not keep the horror out; place them beside its path, not in it.

### Adding an interior

- A dressed room: an entry with a surface and props. A new surface is a function in `SURFACES` returning
  `{ col, rough, h }` nodes (colour, roughness, height for the bump) from the liner's position; a new prop
  is a function in `PROPS` that builds its meshes into `ctx.w` (metres, the tray's frame) and returns
  `addProp(ctx, name, object, centre, reach, spring)`, with `onTouch` and `step(dt)` if it needs more
  than a swing.
- A beyond space: a function in `BEYOND` that calls `portalCard(ctx, shade)`, where `shade({ C, D, R, F, C0 })`
  gets the camera `C`, the ray direction `R`, the lagged line of sight `F` from the lagged camera `C0`, and
  returns `{ col, far }` (colour, and 0 to 1 for how far away; it feeds the bloom mask).
- TSL's `hash` takes the integer part of its seed, so a negative seed gives the same value everywhere. Use
  `hash2` and `hash3` in `interiors.js`, which offset and chain it.

### Budget and checks

- Dressed: one liner plus one to four draw calls of props, instanced where repeated. Beyond: one card
  and one wall liner.
  No textures, no files, no per-frame allocation.
- Frame time, five doors open (days 1, 2, 3, 4, 17) at the high tier, 1512 x 945 at 2x, six interleaved
  rounds against an empty interiors module: mean 15.7 ms before, 15.5 ms after; p95 17.7 and 17.6 ms.
  No measurable cost; the page is vsync-bound there.
- Again on 2026-12-05 with the wall liners and six doors open (1, 2, 3, 4, 8, 17), same method: p50 8.4 ms
  before and after (120 Hz vsync), mean 9.8 to 11.3 ms, p95 16.7 to 17.2 ms. The tier adapted down to
  medium and low during that run and other agents' browsers shared the GPU, so the means are noisy.
- `scene.getObjectByName('interior-N').userData.interior` is the same object as `kit.interior`, for tests.
- Checks live in `tools/interiors/`: `leak.mjs [out] [days]` (the leak check above, counted by
  `leakcount.py`), `contact.mjs DAY` (how close the performance comes to each prop and how many touches
  each answers, then a direct press of each), `crops.mjs DAYS OUT [wait] [dx:dy]` (crops of each open door,
  front or with the camera's home moved; `NOHORROR=1` hides the horrors) and `sheet.py` (lays crop runs
  out as one sheet). They drive the dev site in headless Chrome with WebGPU and write to the paths given.

### The twenty-four

Seventeen dressed and seven beyond (day 24 is the void behind its small door, see "Door 24"). Of the two built beyond spaces, `universe` is day 17's;
`corridor` has been free since day 4 became dressed.

| Day | Horror | Interior | Why it suits |
|---|---|---|---|
| 1 | The knot | Dressed: cracked white tiles, standing water to a tidemark, an iron pipe, a bulb on a cord | A flooded washroom the eye has been waiting in; its tentacles trail rings across the water. |
| 2 | The bubbling mass | Dressed: wet blistered plaster, a low shelf of specimen jars, a thin pipe | A cellar it has been fermenting in; it wells up beside the jars and they rattle. |
| 3 | The bouquet | Dressed: faded wallpaper torn back to rust, a portrait gone dark, a doll's-house chair | A parlour where the bud is the only thing looking back; the portrait swings as it pulls away. |
| 4 | The present | Dressed: dark red-brown wallpaper, a tilted picture, and one cracked hole broken through the back wall | A parlour wall something has punched through from behind; the present comes out of the hole. |
| 5 | The maw-flower | Dressed: dark ship's planking | A bloom out of a ship's hold, where nothing should grow. |
| 6 | Moths | Beyond, specified: sky below. The box opens downward onto a night sky seen from above, cloud lit from beneath, one lit window far down | The moths come up from a light that is under the world. |
| 7 | The fingers | Dressed: two-tone institutional paint with a dado stripe | A waiting room; the fingers drum on its walls as if waiting too. |
| 8 | The long one | Beyond, specified: cavern. Wet rock running back far past the box, pale pools, the eel's coils vanishing into it | The eel's tail never ends; the cavern is where the rest of it is. |
| 9 | The bell | Dressed: dark ship's planking, wider boards | A jellyfish in a dry hold, the wrong place for it. |
| 10 | The tide | Beyond, specified: open sea. The back opens onto the night sea at eye level, a low horizon, lightning far off | The water pouring out has to come from somewhere. |
| 11 | The shell | Dressed: pale damp plaster | A bare specimen room for a specimen that has not finished growing. |
| 12 | The bloom | Dressed: brown wallpaper, damp | Mushrooms grow in a damp papered room; this one has been shut a long time. |
| 13 | The wheels | Dressed: blue-grey institutional paint | Clean, symmetrical and official; the rings of eyes are the only thing out of order. |
| 14 | The neck | Beyond, specified: shaft. A square shaft rising far above the tall door, rungs, a small square of light at the top | The neck comes down from much higher than the box. |
| 15 | The nest | Dressed: narrow attic boards | An attic corner, where things spin nests unseen. |
| 16 | The coral | Dressed: pale green tiles, dry | An emptied swimming bath, with coral growing where the water was. |
| 17 | The hole | Beyond, built: another world's night seen from its ground. The horizon curves up at both ends like the inside of a bowl and is lit to its edge; a ribbed arch too big to be anything crosses the sky, its ribs creeping, with grey pillars lost in the haze; the stars all go out at once for a third of a second every 7.3 s; a far lamp low on the right turns its two beams in time with the lighthouse outside | The hole pulls in light; behind it is a place that is almost ours and is not. |
| 18 | The antlers | Dressed: green wallpaper | A hunting lodge where the trophy grows its own eyes. |
| 19 | The drip | Dressed: white tiles, a low tidemark | Tar dripping onto a tiled floor that has been mopped before. |
| 20 | The egg | Dressed: warm pale plaster | A bare incubation room, kept for one egg. |
| 21 | The choir | Beyond, specified: drowned cathedral. A flooded nave, arches going back under the water line, a rose window lit from far behind | The hoods rise as a rose window; the cathedral they sing in is drowned. |
| 22 | The fold beast | Dressed: maroon and cream paint | An office, where paper is kept and something has unfolded out of it. |
| 23 | The lure | Dressed: near-black planking | A lightless hold; the lure is the only light in it. |
| 24 | Cthulhu | Beyond, built: the void. A plaster vestibule, a wall with a small chained plank door in it, and black space behind | The last door opens onto the space the other twenty-three were small views of, and what lives there is bigger than the calendar. |

Days 5 to 24 have their surface and no props yet; a prop goes in when its horror is tuned to touch it.

## Style

- The solarise.dev diagram look in proper 3D: flat palette colours, matte, lit from the top left,
  faint prints on big faces. Curves are allowed here (the diagrams are blocky; this is not).
- Clean, not horrific, still unnerving (Robin, 2026-12-04: *"styling should be clean, not horrific looking but still unnerving to look at"*): crisp forms, smooth surfaces, few well-chosen parts, flat colour, nothing slimy, ragged or gory. The unease comes from the idea and the motion, not from texture.
- How far to push it (Robin, 2026-12-04, after seeing the first days: *"these are all really good I just want to notch the liminal, unnerving dial up about 50%"*): keep what works in each creature and turn it, don't replace it. More stillness, more fixed attention, one more thing that is wrong.
- Less friendly, plenty of character (Robin, 2026-12-04: *"make all the entities a bit less 'friendly', though still give each a lot of character"*): no cute proportions, no big round eyes with highlights, no smiles or waving. Something that watches without blinking, too many of a thing, a scale that is off, an attention that is fixed on the viewer. Each still has a personality: patient, curious, territorial, shy, hungry, indifferent.
- Liminal: quiet, empty, faintly wrong, like a place you should not be in. Detailed, not horrible to look at. Eldritch and strange, never gory: no blood, no flesh wounds, no
  realistic teeth. Think wrong geometry, too many eyes, things that should not bend, bubbling,
  unfolding, blooming.
- Colour carries identity. One or two palette colours per horror plus bone, ink and amber for
  details. Emissive amber sparingly; it blooms.
- Movement: slow, deliberate, wrong. Robin, 2026-12-04: *"more liminal, less cartoonish movements,
  more sort of slow, deliberate, jarring, liminal, uneasy."* No bounce, no springy overshoot
  (`outBack`, `outElastic`), no flailing or wobbling for its own sake. Instead:
  - long, even, patient motion that takes its time (things extend the way a hand reaches in the
    dark), with stillness as a tool: hold a pose for a beat, then move;
  - unease from wrongness, not speed: a joint that turns the wrong way, a part that moves when the
    rest is still, something that is already looking at you, symmetry that breaks;
  - jarring through the rhythm: long stillness broken by sudden, wrong moves with no wind-up and a
    dead stop, parts on different clocks, limbs that are pulled rather than lifted. Robin, 2026-12-04:
    *"a lot more sharper movements, jarring easing - though standardised so everything feels
    similarly themed"*. The Motion section and `docs/MOTION.md` set the language; sparse and seeded,
    never a jitter;
  - something should still begin in the first half second, but it can be small: an eye opening, a
    first finger on the sill.
  - The settle into the static form is the same: a slow withdrawal, not a snap back.

## Budget

- About 150k triangles and 30 draw calls at most while present, a fraction of that static. Prefer
  instancing for anything repeated.
- No per-frame allocation in `update`: make vectors and matrices once in `build`.
- No textures loaded from files, no new dependencies. Canvas textures are fine.
- Rebuilding a BufferGeometry per frame is fine for a few thousand vertices (as `kit.tube` does).

## Checking a horror

- `https://liminal-advent-calendar.projects.localhost/?all&reset&day=N` opens door N on load.
  `?still` stops the drift.
- `window.__advent.open(n)`, `.state()` (phase, t, grey per door), `.frames()` (frame times).
- `node tools/shot.mjs "?reset&all&still" out.png 7500 "__advent.open(N)" "900:a.png,2200:b.png,3600:c.png"`
  takes timed screenshots and prints the state and any console errors.
- Check the static form after a reload: open it, then load `?all&still` without `reset`.
- `node tools/clip.mjs N` steps door N's whole performance a frame at a time and lists every frame
  where any part passes through the boards, the bevelled lip, the face or the cavity walls. `--wake`
  also sweeps the pointer over the static form and checks it returns exactly. A horror is done when
  both report 0 hits.
