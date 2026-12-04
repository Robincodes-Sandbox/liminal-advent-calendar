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
    };
  },
};
```

`update(s)` is called every frame until the horror reaches its static form, then never again. The
last call is `update` with `s.settle === 1`.

| field | meaning |
|---|---|
| `s.t` | seconds since the horror started (it starts 0.22 s into the door swing) |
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
- While present a horror may come out of the box: up to z = 2.5 and x, y within plus or minus 1.5. It
  can overlap neighbouring doors. It is the moment; make it worth it.
- The camera leans in towards the open door while a horror is present.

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
- Detailed, not horrible to look at. Eldritch and strange, never gory: no blood, no flesh wounds, no
  realistic teeth. Think wrong geometry, too many eyes, things that should not bend, bubbling,
  unfolding, blooming.
- Colour carries identity. One or two palette colours per horror plus bone, ink and amber for
  details. Emissive amber sparingly; it blooms.
- Movement with weight and follow-through. Ease out, overshoot, settle. Something should happen in
  the first half second.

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
