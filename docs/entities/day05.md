# Day 5: The maw-flower

**The idea:** a red bud on a fleshy neck shoots out of the dark and opens into a mouth of pulsing petals
round an eye, then sweeps the room like a menacing spotlight.

Door: 1x1. Room: the hold (ship's planking, with a newer room on master; unchanged). Code:
`public/js/horrors/day05.js`, a9eaade. Material bone, presentFor 6.4, replayFrom 0.75.

## Robin's words

- 2026-12-05-223307 +176s to +237s (frame 223605, door 5): *"This is good."* *"The background needs to be
  better ... too bland"* (a room change). *"much more menacing"*, *"shoots out further ... looking around like a
  menacing spotlight for maybe two additional seconds"*. *"think of Death Stranding ... the weird little light
  that comes off Sam's shoulder and kind of pulses"*. *"like an eye, but the petals around it ... pulsating.
  They're looking for something"*. *"looks too small ... just the size of the window, but I want it to grow so
  the petals kind of expand outwards more"*. *"ripple and they shimmer a lot more"*.

## Status

a9eaade answered every one of these and passes every motion standard. It is the best of the middle days.
The rebuild is a port onto the shared system with the same beats, not a redesign.

## What must exist

### Anatomy

- **Neck.** A fleshy chain of 8 to 10 points from the back wall, one solver, carrying the shoot and the
  sweep; the root stays fixed.
- **Head.** A receptacle with a ring of 8 to 10 petals, each a sheet with three bones (base, mid, tip) so it
  can peel tip first, ripple along its length and grow. The petals grow as they open, so the spread is wide
  past the window.
- **Throat.** Concentric rings of rounded bone ridges that ratchet round against each other (each ring its
  own rotation, stepped).
- **Eye.** One shared eye at the centre, slit pupil, blink.
- **Disc (Decision D21, in force).** Robin, 6 Dec: *"don't have an eye in the middle, just a swirling hypnotic
  uneasy eerie disc thing"*. The eye is not built. In its place a dished disc sits across the throat behind the
  first ring of ridges, bone on ink, drawn by a shader in the disc's own polar coordinates: three arms winding
  in on a log spiral, two winding the other way under them, rings drawn inward through both, about a middle
  that circles slowly off the middle so it never reads as a pupil. Wherever the script below says the eye, the
  disc does the matching thing: it widens as the petals peel, jolts round on each tick, winds tight and turns
  back the other way when the mouth finds the viewer, clenches and flares in the gulp. Every term is a function
  of the performance's clock, so the alt's dead stop (D122.5) holds it. Static: small, grey, the three arms alone, still.
  Woken: a little wider, twisting and leaning with the pointer. The eye is `?decide=D21:alt`.
- **Surfaces.** Petals deep red, wet, with a shimmer band: an emissive stripe that runs out along each petal
  (the Death Stranding pulse Robin named).

### Static state

A small closed bud on its neck in the cavity, the tips just parted on the first ring of ridges, the eye all
but shut.

### Presentation (6.4 s)

| t (s) | beat |
|---|---|
| 0.00 | The tips part with a wet click. |
| 0.05 to 0.75 | The neck crawls it out. |
| 0.75 to 1.10 | Breaks into speed and shoots it well out of the opening; stops dead in front of the box. |
| 1.10 to 2.00 | Petals peel back one at a time, tip first, growing as they open until they spread far past the window. |
| 2.00 to 4.00 | The search (Robin's two seconds): the mouth sweeps slowly across the room and snaps to a new bearing, the eye darting ahead; petals pulse in a beat that runs round the ring, ripple along their length, shimmer bands running out. |
| 4.00 | It finds the viewer, the pupil pinches, and it stares, the petals still pulsing and the neck still swaying (D122.5, 7 Dec; its alt is a dead stop of 0.45 s at 4.20 in the build, and everything after it comes 0.45 s later). |
| 4.40 to 5.00 | Swings on; gulps once (petals snap half shut one after another, rings jump, eye blinks, opens slowly). |
| 5.00 to 6.40 | Lurches a little closer and drifts, each petal at its own job. |
| settle (1.6) | In one ease (D122.5; in smeared steps in its alt) the petals close and shrink first, then the neck draws it back into the dark. |

### Mouse-over and click

- Woken: the head turns a little after the pointer, the tips part a crack wider and the eye opens a little on
  it.
- Click: replay from 0.75, the end of the crawl, out of the settled bud.

### Light

The pulse is emissive: the shimmer band on each petal and a soft glow in the throat that beats with it.
No run-time light. If the pulse should light the room (Robin's Death Stranding reference), that is the
dim hook plus emissive, as on day 9.

### Sound cues

- wet at 0.0 (tips part).
- snap at the shoot's dead stop.
- creak, low, per bearing snap in the search (three at most).
- crumble or tick for the ratcheting rings.
- thud at the gulp.

## Round 11 checks (7 Dec, D122.5 chosen)

Before is the alt (`?decide=D122.5:alt`), after is D122.5; figures from the motion lab
(`tools/motion/out/day05/before-r11-alt` and `after-r11`).

- Longest run of frames where the largest step of any part is under 0.0005: 27 frames from 4.22 s before (the
  dead stop), none after. No still run in the settle either way.
- Largest change of step between frames: in the performance 0.516 either way (petal 2's snap, now at 5.03 s
  instead of 5.48 s as everything after the stare comes 0.45 s sooner). In the settle it falls from 0.103 at
  7.0 s (petal 2 setting off from a smeared step) to 0.025 (petal 3).
- Standards: 25 of 25 before and after. 6 of 7 snaps cued either way (the one at 1.7 s, untouched). S23 6 cues
  in the busiest second. J1 0.29 to 0.28, J2 0.33 to 0.32, J3 2.0% to 1.9%.
- Clipping: 0 hits in 556 frames; with waking, 0 hits in 989 and the static form restored exactly
  (difference 0).
- Gate (replay, hover, open all, no console errors): desk, portrait and WebGL2 with no fails and no errors.
  Frame time p50 and p95: desk 8.6 and 24.9 ms, portrait 8.4 and 18.1, WebGL2 17 and 50. Waking
  (`tools/wake.mjs`): no fails.
- Sound: the creak still sounds at 4.20 s; every cue after it comes 0.45 s sooner, so the last tick (6.62 s in
  the alt, after the performance had ended) now falls inside it at 6.17 s. Nobody has listened.
- Frames judged from: `docs/rounds/r11/shots/day05/desk-stare-and-settle-after.jpg` (desk at 3.9, 4.5, 5.1 and
  6.9 s, then the static form).

## Keep and drop

- **Keep:** all of a9eaade's beats, the search timing, the pulse running round the ring, the ratcheting rings,
  the growth past the window.
- **Drop:** nothing of substance. Port only.

## Open questions for Robin

- The bland background is a room change and rooms are frozen this round: confirm it waits.
