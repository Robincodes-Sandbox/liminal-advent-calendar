# The horror contract

Each door has one horror, in `public/js/horrors/dayNN.js` (two digits: `day01.js` to `day24.js`). A
horror module builds its geometry once and poses it from the state it is handed. The lifecycle
(`public/js/calendar/doors.js`) owns time, greying and dissolving. A missing or broken module shows a
grey placeholder rather than breaking the page.

`day01.js` (tentacles) is the worked example. Read it and `kit.js` before writing one.

## The module

```js
export default {
  name: 'The knot',        // shown to screen readers when the door opens; short, sentence case
  presentFor: 4.2,         // seconds of full performance, 3 to 5 (clamped)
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
- Without `look`, the whole root leans a few degrees towards the pointer about its own centre.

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
- `kit.keepOut(v, r, press = 0)`: moves point `v` (radius `r`) off every solid surface: the cavity walls and back,
  the front face outside the opening, the lip of the opening and the folded door boards where they
  are that frame, keeping a rounded distance `r` round their edges. Run it on every tube control point
  and every part centre you pose, instanced ones included (eyes, suckers), with the part's real
  radius; it is the no-clipping rule in one call. It moves points, not surfaces: a marching-cubes or
  other field surface also needs its field kept clear (day02 empties the cells round `kit.fold`, the
  boards' box in horror units). Your own parts colliding with
  each other are still yours to prevent.
- `kit.motion`: the motion vocabulary (see Motion, and `docs/MOTION.md`).
- `kit.touch(p, pressure)`: a part pressing on the door's boards this frame (see Touching the door).
- `kit.rng(seed)` (seeded: `()`, `.range(a, b)`, `.pick(arr)`, `.sign()`), `kit.noise1(x, seed)`,
  `kit.ease` (inOutCubic, outCubic, inCubic, outBack, outElastic, outQuint), `kit.smooth`,
  `kit.lerp`, `kit.clamp01`.
- Colour: `kit.PALETTE` (ink, slate, red, blue, green, amber, purple, wash, laneFloor, grid, grey,
  paper, bone), with `kit.tint(hex, k)`, `kit.shade(hex, k)`, `kit.blend(a, b, k)`.
- `kit.uniforms.time` is the horror's clock as a TSL uniform, for shader-side motion in custom
  nodes. If you write your own node material, build it from `kit.mat` and extend its nodes so the
  grey and dissolve still apply.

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
