# Day 9: The bell

**The idea:** a see-through jellyfish bell full of purple gas pulses out of the box in three contractions,
trailing long fronds, and hangs tied by one of them, ringed by three sharp spiralling bands of light, bobbing
for longer than you'd expect.

Door: 1x1. Room: ship's planking (unchanged). Code: `public/js/horrors/day09.js`, c1cd0db and b8c7da8.
Material ooze, presentFor 9, replayFrom 0.

## Robin's words

- 2026-12-05-223307 +398s (frame 223946, door 9): *"much more translucent"*; *"The inside of that needs to be
  three times bigger dark and look like it's filled with a strange sort of purple gas"*; *"more transparent and
  ... move much more gracefully"*.
- Same note: *"The fronds should kind of drag out of the room and dangle down ... really long and it kind of bobs
  around for like five more seconds than you'd expect"*; *"Very much like it looks like it's underwater"*.
- Same note: *"three rings of light that are spiraling around and around as if they look sharp ... might damage
  you"*; *"it casts light on me"*; *"the ambient light dims, and you see this kind of strong purple light
  emanating from it"*; *"It casts shadows on everything"*.
- 2026-12-05-233423 +20s to +80s: *"Nine crashes"* (it hung the browser).

## Status

b8c7da8 added a PointLight with castShadow at run time; it is the crash suspect. The brief bans run-time
lights. The rebuild fakes the light.

## What must exist

### Anatomy (soft body plus tentacle and frond chains)

- **Bell.** A dome as two surfaces (outer skin, inner skin), 48 columns round, 18 rows apex to margin, driven
  by one contraction curve: the margin pulls in, the dome lengthens, then a slow even release. Outer skin
  refracting and see-through, using day 2's `viewportSharedTexture` backdrop, with a strong fresnel rim.
- **Inner cavity.** A second, smaller dome inside, three times the old volume (Robin), dark, filled with
  purple gas: a volume faked with a few layered back-face shells or a ray-marched noise in the material,
  emissive purple, no light.
- **Rim eyes.** Eight small eyes round the margin, opening one at a time out of order.
- **Fronds.** Sixteen long tendrils (30 points each) from the margin and four thicker oral arms (22 points),
  each a chain with its own spring and its own clock, lagging the bell so they trail and coil as it pulses
  (underwater drag: heavy damping, slow return). One frond is tied to an iron ring at the back of the box.
- **Light rings.** Three thin, sharp-edged bands of emissive purple-white that spiral round the bell at
  different heights and speeds, each a flat ribbon with a hard edge (Robin: "look sharp ... might damage you").
- **The fake light.** The `root.userData.dim` hook darkens the room while the bell is out; a purple emissive
  glow on the bell and rings; a soft purple decal or additive quad on the calendar face and boards behind it
  where it "casts light"; a dark blurred quad on the calendar under the bell for its "shadow". All built at
  startup, none of them a light.

### Static state

The bell deflated on the tray floor, eyes shut, tendrils pooled round it, the tied one running to the ring.

### Presentation (9 s; Robin: "bobs around for like five more seconds")

| t (s) | beat |
|---|---|
| 0.00 to 0.80 | The bell fills in one ease (D122.9, 7 Dec; in held frames in its alt); the rim eyes open one at a time, out of order, all on the viewer. |
| 0.80, 1.50, 2.15 | Three contractions: each squeeze arrives at full force, then a slow even release; the bell lurches forward on each and is still between. |
| 0.80 to 2.80 | The fronds drag over the sill and slip off it one by one, dropping to dangle down the calendar face (Robin: "drag out of the room and dangle down"). |
| 1.50 | The room dims (dim hook ramps over 0.6 s); the rings light and start to spiral. |
| 3.45 | The tied frond goes taut: the bell is pulled up short, tilted all at once, and holds 0.42 s. This is D41's alt; under D41 (chosen) the bell is carried to the end of the line, stopped over a sixth of a second, pitched crown-forward and swings on the line, with no dead stop (see the head of `day09.js`). The taut tie trembles continuously (D122.9; on held frames in its alt). |
| 3.90 to 8.40 | It bobs, held by the tie: slow pulses, the fronds swaying with long lag, the rings spiralling. |
| 8.40 onward | Settle: the rings go out, the dim lifts, the bell deflates and is drawn back in on the tie, fronds following. |

### Mouse-over and click

- Woken: the deflated bell gives one small pulse, two rim eyes open on the pointer, the fronds nearest it lift.
- Click: replay from 0.

### Light

No run-time light. The dim hook plus emissive plus the decal and shadow quads above. If the faked light
does not read, one shared shadowless light made at startup and only moved at run time is the fallback, and
needs Robin's agreement.

### Sound cues

- wet at each contraction (three).
- creak at the yank and the ring's rattle.
- No cue for the long bob; the room sound carries it.

## Round 11 checks (7 Dec, D122.9 chosen)

Before is the alt (`?decide=D122.9:alt`), after is D122.9; figures from the motion lab
(`tools/motion/out/day09/before-r11-alt` and `after-r11`).

- Longest run of frames where the largest step of any part is under 0.0005: none before or after, in the
  performance or the settle.
- Largest change of step between frames: 0.083 at 1.52 s before and after (the bell's first stroke, a cued
  snap, untouched). In the settle 0.062 at 10.08 s either way (a frond).
- The bell's fill: before, it moved on one frame in five over the first 0.8 s (0.76, 2.0, 2.9 and 3.5 px on
  those frames, about 0.01 px on the four between); after, it moves every frame, rising evenly from 0.04 to
  0.75 px a frame. Bell held frames 7% to 1%, longest hold 4 to 3 frames. The tie's longest hold 4 to 3.
- Standards: 22 of 25 either way, one failure traded for another. S7 (a lull: the whole creature under 10% of
  its usual motion for 12 frames at the start) now passes. S8 (no part held more than 10 frames) now fails on
  arm0, still for 14 frames from the start. The arm's own motion has not changed: it eases in from rest at
  0.007 to 0.04 px a frame over its first 24 frames in both runs. What broke its holds up before was the bell's
  held-frame steps jolting it every fifth frame. S19 (two snaps) and V2 fail either way. S22 2 of 2 cued, S23
  2, J1 0.18 either way, J2 0.33 to 0.27, J3 0%.
- Clipping: 0 hits in 711 frames; with waking, 0 hits in 1144 and the static form restored exactly
  (difference 0).
- Gate (replay, hover, open all, no console errors): desk, portrait and WebGL2 with no fails and no errors.
  Frame time p50 and p95: desk 8.4 and 24.9 ms, portrait 8.3 and 16.7, WebGL2 16.6 and 50. Waking
  (`tools/wake.mjs`): no fails, no clock restarts.
- Sound: the five cues (wet three times, creak twice) fall on the same frames before and after. Nobody has
  listened.
- Frames judged from: `docs/rounds/r11/shots/day09/desk-fill-and-out-after.jpg` (desk at 0.3, 0.9, 1.5, 3.9 and
  6.9 s, then the static form).

## Keep and drop

- **Keep:** the three contractions, the slip off the sill, the tie and yank, the long bob (presentFor 9),
  c1cd0db's translucency and purple gas.
- **Drop:** the run-time PointLight with castShadow (b8c7da8). Anything that makes a shadow map at run time.

## Open questions for Robin

- He asked for real cast light and shadows. Fake it (dim, glow, a light decal and a soft shadow quad), or
  allow one shared shadowless light made at startup? A real shadow-casting light is what hung the browser.
