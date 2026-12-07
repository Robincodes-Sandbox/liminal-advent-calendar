# Day 13: The armillary

**The idea:** wheels within wheels: four heavy bronze bands hung one inside the next like a gimbal, a steel
rotor and two razors spinning between them, one eye in the hub that stays shut until the whole thing locks
flat on you. It comes out of the door and stands about three door widths across.

Door: 1x1. Room: blue-grey institutional paint, chair and bulb (frozen, unchanged). Code:
`public/js/horrors/day13-armillary.js`, chosen by decision D60 in `public/js/horrors/day13.js`; the day as it
stood on 5 Dec is `public/js/horrors/day13-gimbal.js`, untouched, at `?decide=D60:alt`. Material metal,
presentFor 7.47, replayFrom 0.12.

## Robin's words

- 2026-12-05-223307 +551s to +557s (door 13): *"This thing, I like this thing ... make it really metallic"*;
  *"Make some of the rings spin incredibly fast ... a couple of very fine rings that look extremely sharp"*;
  *"make it twice as big when it comes out"*; *"Think like Biblical Angel ... That level of terror"*.
- 2026-12-06-162956 +317s to +321s: *"13, I think we [re]work 13. The concept's good"*.
- Same note, +36s, of the whole calendar: *"I think there's just too many eyeballs in all of this"*.
- 6 Dec, typed, evening: *"let's now focus entirely on getting the appearance of the entities for 1-13
  finalised now"*.

## What changed on 6 Dec, and why

- **Eyes: 113 down to 1** (D61). The reading of "too many eyeballs" as "far fewer, and not what the piece
  leans on" is the coordinator's and the builder's, not Robin's words. The one eye is in the hub, lidded in
  dark bronze so it reads as a boss, and opens only for the dead stop.
- **Weight carries it.** Five thin rims became four thick bands of rectangular section with cut corners,
  pins and a turned stand. It moves in two ways only: slow, even turning, and cuts of three frames.
- **Scale** (D62). The outer band is 0.27 door widths in radius on its stand, 1.36 out of the door and 1.70
  after the jolt (measured in the lab from the band's rim probes).
- **Built on the entity system** like days 4, 6, 8 and 12: one beat script (`entities/beats.js`), one rig and
  one skin (`entities/rig.js`), one spring for the core's aim (`entities/spring.js`), the stage for where and
  how large (`entities/stage.js`), materials from `entities/materials.js`.

## The look, 6 Dec evening (D63, D64, D65)

Close-ups made by zooming the page's own camera showed three things wrong with the look as it landed: the
bronze read as flat paint, the bands were plain rectangles in section, and at rest everything lay in one
plane facing the door and read as a target on a trophy stand. Each is fixed under its own key.

- **Burnished** (D63). A metal with nothing to reflect is dark wherever no lamp's highlight falls, and the
  scene has no environment. This one material is given its surroundings as a function of the reflected ray
  (`material.envNode`, which three's `EnvironmentNode` uses as radiance and irradiance when it is not a
  texture; read in `public/vendor/three/build/three.webgpu.nodes.js`). It is not a light and nothing else
  is lit by it. In the room: the bulb overhead, the walls, the pale door. Out of the door: the night sky,
  the horizon, the sea, the moon over the viewer's shoulder, the calendar's painted face behind. The two
  are mixed by how far out of the door it is.
- **Wear** (D63). The rig carries one extra value per vertex (`under`, bronze to steel), so wear and marks
  ride in the uv: uv.y is wear (0 a recess: dark, rough and shaded from the surroundings; 0.5 a face; 1 an
  edge, rubbed bright), and a mark is drawn wherever uv.x crosses a whole number, cut dark into a face and
  standing bright in a recess.
- **Moulded** (D64). Same envelope for each band, so clearances are as they were. Each flat side is two
  rounded lands either side of a sunk channel that carries the degree marks; the outer face is two barrels
  with a groove cut between; the inside is hollowed. Rim: twelve six-sided spikes on collars. Pins: turned,
  with a collar in the gap and a six-sided nut outside. Finials top and bottom. Rotor spokes of diamond
  section. The stand is turned: grooved plinth, ogee foot, bead, vase stem, knop, beaded cup.
- **Crossed at rest** (D65). The outer band stands turned 0.5 rad on its spindle and the second tipped
  0.8 rad back in it; the inner two are solved as ever, so the core still faces the door.
- The resting grey that every entity takes from its door is untouched (a question for Robin).

## What exists

### Anatomy (rigid solids on bones)

- **Bands.** Four, radius 0.43, 0.345, 0.27 and 0.2 wheel units, each pinned to the one outside it on an axis
  at right angles to the last. Their shells do not overlap, so no band can meet another at any angle.
- **Gimbal, solved.** The outer two angles are scripted. The inner two are whatever points the core where it
  is looking, so the core holds its aim while the frame turns round it.
- **Rotor.** A spoked steel wheel in the innermost band, 2.2 turns a second.
- **Razors.** Two thin toothed steel rings, folded flat against the bands until they flick upright and spin.
- **Eye.** The shared eye (`horrors/eye.js`), one, in the hub. D61 alt: a bronze cap and no eye.
- **Stand.** A turned stand with a cup, in the room. The spindle's lower finial sits in the cup.

### Static state

On its stand with its bands crossed (D65): the outer band turned on its spindle, the second tipped well
back in it, the core facing the door; razors folded, rotor still, the eye shut. D65 alt: all four in one
upright plane facing the door.

### Presentation (7.47 s, of which 0.42 s is the stare)

Times are on the script's clock, which stands for the stare. Under D122.13 the frame's bob and the eye's aim run
on the performance's own time, so they go on through it; under its alt everything holds dead still there.

| t (s) | beat | cue |
|---|---|---|
| 0.00 | Rocks in its cup. | |
| 0.30 | The second band unlocks in one cut; the core looks round the room while the frame turns about it. | creak, three ticks |
| 0.55 | Lifts off the stand. | |
| 0.90 to 1.35 | Creeps to the door and shoulders the folded boards. | creak |
| 1.35 | Lunges out of the door. The crossing of the bands unwinds over the next 0.9 s (D65). | thud |
| 1.75, 2.05, 2.35 | Grows in three cuts, the outer band first and each inner one two frames behind. From 1.75 the frame tips towards the viewer and turns, slow and even, and does not stop until the lock. | snap on each |
| 2.20, 2.52 | The razors flick upright and spin. | snap (minor) |
| 3.00 | The second band tips the other way; the core looks across the calendar and up at it. | creak |
| 4.20 | The outer bands spin up and whirl about the core, which holds its aim. | creak, scrape while it whirls |
| 5.18 to 5.64 | The whirl runs down (D83) and the frame comes round to face the viewer in one ease, flat by 5.64 (D122.13; its alt in two catches with a chatter). The eye opens as it seats. | tick at 5.37 and 5.50, snap at 5.62 |
| 5.66 | The stare, 0.42 s: the eye stays on the viewer and the frame bobs where it hangs (D122.13; its alt is a dead stop). | |
| 5.66 (after the stare) | Each band cracks a quarter larger, from the eye outwards, two frames apart. It looms towards the viewer; the frame turns a little. | snap, creak (minor) |
| 6.32 | The eye closes over 0.12 s (D123; its alt snaps it shut). | tick |
| 6.38 to 6.72 | Shrinks in one ease, the inner bands a frame ahead, the crack let go in the same move; the frame stays calm as the lock lets go (D123; its alt shrinks in two cuts at 6.40 and 6.62 and wobbles at 6.82). | snap at 6.40 and 6.62 |
| 6.52 to 7.02 | Drawn back through the door and set down in its cup, slowing as it lands (D123; its alt is snatched back faster and faster and drops dead into the cup). | thud |

### Mouse-over and click

- Woken: the second band tips towards flat, the core turns towards the pointer and the eye opens a slit.
- Click: replay from 0.12.

### Light and sound

No run-time light. No new sounds: creak, tick, thud, snap and scrape from the existing set, each keyed to a
beat in the same script.

## Checks (lab, 6 Dec)

- Motion standards: no fails among the 25 (24 scored, S24 is information only). The old day, measured the
  same evening at `?decide=D60:alt`, fails 7: S7, S8, S14, S15, J1, J2, J3. 9 snaps, 8 cued; roughness median
  0.28, 90th percentile 0.32, reversals 2.8%; dead stop 24 frames at 5.68 s; 20 cues, at most 5 in any second.
- The uncued snap is the outer band at 6.2 s, arriving 6 frames after the core in the jolt's ripple. The
  second band's step between them is under its own threshold, so the analyser reads two events and the one
  snap cue covers the first.
- The four bands are declared one group, `wheel` (docs/MOTION.md, "Parts and groups"): they are one
  concentric body and move together by design, so they are not scored against each other for counterpoint.
  Ungrouped, S15 read 42% over 12 pairs against the 75% asked for.
- The rotor and razors are exempt from the motion checks (D10): a rim going round several times a second
  reads as roughness however even the spin. They are still tested for clipping. Measured with the rest
  (`?decide=D10:alt`) there are still no fails: J1 0.32, J2 0.63.
- The other sides: `?decide=D61:alt` (no eye) no fails; `?decide=D62:alt` (three quarters the size) one
  fail, J1 printed as 0.35 against a limit of 0.35 (just over before rounding), and 7 snaps. `?decide=D60:alt` gives the old day's probes
  exactly: 35,706 coordinates over 541 frames compared with the day at commit 7c37d1b, largest difference 0.
- Clipping: 0 hits in 620 frames; with waking, 0 hits in 1,053 frames.
- Neighbouring frames: the stepped scene recording (564 frames at 60 a second) has no frame where the frame
  after next is closer than the next one, so nothing on it alternates.
- Cost of one update in the lab, both measured back to back on a loaded machine: 0.44 ms mean (p95 0.9)
  against 0.34 ms (p95 0.9) for the old day; at four times CPU throttle 1.41 ms against 1.36 ms. In the page
  the frame time is level: desk p50 16.6 ms against 17.4 ms for the old day, p95 25.1 against 33.4.
- Gate (replay, hover, open all, no console errors): desk, portrait and WebGL2 all clean. Frames in
  `docs/rounds/r7/shots/day13/`.

## Checks on the look (lab and page, 6 Dec evening, D63 to D65 chosen)

- Motion standards: no fails among the 25. 9 snaps, 8 cued; roughness median 0.28, 90th percentile 0.32,
  reversals 2.5%; one dead stop of 24 frames; 5 cues in the busiest second.
- Clipping: 0 hits in 620 frames; with waking, 0 hits.
- All three on their other side (`?decide=D63:alt,D64:alt,D65:alt`): the page loads with no errors, the 24
  scored standards pass, and the probes match the first landing's: of 26,160 numbers 24 differ, each by
  0.0001, at the two frames where it shoulders the boards (the measured fold keys read 51 against 52
  between the two measures); the 490 cue numbers are identical.
- Gate (replay, hover, open all, no console errors): desk, portrait and WebGL2 with no fails and no errors.
  Frame time on the desk p50 16.6 ms, p95 25 (the first landing: 16.6 and 25.1); portrait p50 8.9, p95 25;
  WebGL2 p50 16.6, p95 50 on a loaded machine, the long frames only while the door opens.
- Each key alone on its other side (`?decide=D63:alt`, `D64:alt`, `D65:alt`): the page loads, plays to the
  lock at 5.75 s and returns to its static state with no console errors.
- Close-ups before and after: `docs/rounds/r7/shots/day13/look-before-*.jpg` and `look-after-*.jpg`.

## Round 11 checks (7 Dec, D122.13 and D123 chosen)

Before is the base the round started from (f648734); the alt is `?decide=D122.13:alt,D123:alt`. Figures from the
motion lab (`tools/motion/out/day13/before-r11` and `after-r11`) and from bone traces of the way home.

- Longest run of frames where the largest step of any part is under 0.0005: 24 frames from 5.68 s before (the
  dead stop at the lock), 1 frame after (the last frame of the performance). There is no dead stop now; the
  longest moment with everything still is 1 frame.
- Largest change of step between frames: before 0.358 at 6.93 s, the outer band as it is snatched home. After,
  0.349 at 1.37 s over the whole performance (the core spinning up, not touched this round) and 0.034 from the
  shut at 6.7 s on. The bone traces from the shut (script clock 6.30 on) give the bands 0.384 before and 0.036
  after, and the eye 0.205 and 0.027; a second trace of the committed code gives the same figures, and the alt's
  matches the before. The step into the static form is 0 (the eye's was 0.0002).
- Standards: before 24 of 25 (J1 at 0.35 failed), after 25 of 25. J1 0.29, J2 0.32, J3 2.8%. 6 snaps (before 8),
  5 cued; the one without a cue is the shrink's fastest frame at 6.97 s, five frames before the second shrink snap
  at 7.05 s. 5 cues in the busiest second. The settle is 95 still frames from 7.48 s.
- Clipping: 0 hits in 620 frames; with waking, 0 hits. The wake restore leaves a largest difference of 2.92e-6
  from the static form (the alt 2.53e-7), over `clip.mjs`'s 1e-6, so `clip.mjs 13 --wake` exits 1. These keys do
  not change the static or waking code and the cause was not found. Days 1 and 3 landed with 9.15e-6 and 1.17e-6.
- Gate (replay, hover, open all, no console errors): desk, portrait and WebGL2 with no fails and no errors. Frame
  time p50 and p95: desk 8.4 and 17.1 ms, portrait 8.4 and 17.5, WebGL2 16.4 and 50 (the long frames while the
  door opens). Waking (`tools/wake.mjs`): no fails, wake reaches 1, no clock restarts.
- Sound: the lock's three cues sound at 5.37, 5.50 and 5.62 s and the way home's where they did. Nobody has
  listened to it and nothing was rendered offline.
- Frames judged from: `docs/rounds/r11/shots/day13/desk-way-home-after.jpg` (desk at 5.7, 6.3, 6.9 and 7.5 s,
  then the static form).
