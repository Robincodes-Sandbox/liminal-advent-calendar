# Day 19: The drip

**The idea:** tar hangs from the ceiling of a tall white-tiled box and drips in long stretching strands; it
wells out under the lintel and hangs down the face of the calendar in a heavy curtain; an eye opens in the
biggest drop, it looks at you, and it plunges; then the tar draws back up the way it came.

Door: 1x2, tall. Room: white tiles (unchanged). Code: `public/js/horrors/day19-ooze.js` (14 Dec, D193; see the extension below), entry `day19.js`; the tar this
file was written for is `day19-tar.js`, now D193:alt; the 5 Dec kit.js module is `day19-drip.js`, moved and not edited, behind D190:alt.

## Robin's words

- No note on day 19 itself. Everything below that is not a quote is the coordinator's direction (round 13 brief
  and task) or the builder's reading, and is labelled so.
- 6 Dec: *"they can move out of the room to grow i.e. floating in front of the calendar so they're not limited by
  size"*; *"use cutting edge animation techniques to preserve e.g. muscle mass, movement"*.
- 6 Dec, note 224128 (family key D122): *"take away any of the freezes"*.
- 11 Dec, relayed: converge (one considered build, one pass on form, fix faults, check, land); nothing passes
  through itself.
- 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Round 13 extension, 14 Dec 2026: the ooze (`horrors/day19-ooze.js`, decision D193)

Robin, 14 Dec, of the tar below: *"19 isn't good. I like the idea but the execution is terrible. I don't think it
should lunge out, but the ooze should be dripping, pouring out, liike it's a corruption that spreads from inside the
room"*. The tar module is kept, untouched, as `?decide=D193:alt`. Everything in this section that is not that quote
is the r13-d19b agent's reading of it and of the coordinator's brief (BRIEF.md, "Extension, 14 Dec, later: day 19 again").

**What went:** the curtain hung in front of the door, the big eyed drop and its plunge at the viewer. **What
stayed:** tar from the ceiling of the tall white-tiled room, the material, one eye.

| piece | what it is | built with |
|---|---|---|
| Pool | a low lumpy dome on the ceiling at the back of the room | one half sphere, scaled; tar material |
| Sheet | one skin from under the pool down the back wall (a stream that widens as it comes down, white tiles either side), through a fillet in the corner, across the floor, over the sill in a roll, and down the face of the calendar, where it is six blunt fingers of unequal length and width with the face showing between them. Thick at its rim, thicker at a finger's end | `entities/surface.js`, 96 wrapped columns by 93 rows along a fixed path; the front is a length along the path per column |
| Blister and eye | a dome on the wall film with one `eye.js` eye (slit pupil, tar lids) set looking out and down. Shut in the static form; opens at 4.55 s, follows the pointer | half sphere + `makeEye` |
| Drips (10) | three stalactites from the pool (two neck and let go in the first 1.3 s, their threads snapping back in a hook), one from each of two fingers (they let go at 5.0 and 5.45 s), five that grow from the level stretches of the runs once the front has passed | `entities/strands.js`, 36 rows |
| Falling drops (4) | what has let go, under gravity, drawn out along its fall | one instanced sphere |
| Runs (4) | fronts that creep from the seam under the door along the seams and the frame: left under doors 5 and 8's column and down; up the seam beside the door and along the seam between the doors to its left; right and down the frame; right and up the frame. A thin trail (thinner the further it has gone), beads moving down it about nine radii apart, a rounded front | `entities/strands.js`, 72 rows, laid on z = 0.108 (the face's boards, lips and rivets stand 0.096 proud) |

**Rules it keeps.** A run stops 0.1 short of any door's opening (from `kit.neighbours()`) and of the panel's edge
(`kit.face()`), so nothing enters another room and the performance does not depend on which doors are open. The static
form is the script at t = 0: pool, the film part way down the wall with its fingers, three short stalactites, the eye
shut; all inside the room. The way home is in the script (runs back, fingers back, the sheet back over the sill,
across the floor and up the wall), `presentFor` 8.5 s. No spring and no stop: the gather at the sill is a slowing
(`?decide=D122.19:alt` puts a 0.3 s stop there).

**Beats.** 0 to 1.3 s the pool swells, two stalactites neck and fall, the film comes down the wall in two surges;
1.45 to 2.4 the corner and the floor; 2.4 to 2.95 it gathers at the sill; 2.95 to 3.4 it pours over (the one big
move, `jhk`, wet then thud); 3.3 to 5.3 the fingers run down the face each on its own clock of runs and stalls;
3.45 to 6.15 the four runs, each run-stall-run; 4.55 the eye opens; 5.0 and 5.45 two fingers drop; 6.1 to 8.4 home.

## Status

Round 13 (11 Dec 2026): rebuilt on the entity system (`horrors/day19-tar.js`, decision D190); the plan is below, then what was built and the results. Before it: 5dd04cf, a kit.js build that
scored 24/26 on motion and read at the calendar's framing as a small black blot on the ceiling with a few thin
strands, a few dozen pixels in all (docs/rounds/r13/look/sheet-19.jpg).

## What must exist (round 13 plan)

### What tar does, read at source

- **It is slow until it is not.** Pitch drop experiment (https://en.wikipedia.org/wiki/Pitch_drop_experiment):
  "Each droplet forms and falls over a period of about a decade"; "the ninth drop snapped away from the funnel".
  A drop gathers for nearly all of its life and separates at once. Our strands neck slowly, then faster, and let
  go inside two frames.
- **A neck forms and stretches; the thread then breaks into beads.** Plateau-Rayleigh
  (https://en.wikipedia.org/wiki/Plateau%E2%80%93Rayleigh_instability): "liquids, by virtue of their surface
  tensions, tend to minimize their surface area"; "a neck is formed and then stretched"; the fastest growing
  wavelength is "λmax≈9.02a", a the thread's radius. So a thread left behind after a break gathers into beads
  spaced about nine of its radii apart, and the beads run down it; a drop is round below and drawn out above.
- **A layer under a ceiling drips at a spacing.** Rayleigh-Taylor
  (https://en.wikipedia.org/wiki/Rayleigh%E2%80%93Taylor_instability): "spikes" of the heavy fluid grow down into
  the light one, and "surface tension stabilises large wavenumbers or small length scales", with the fastest
  growth at a third of the critical wavenumber. So the pool's underside and the curtain's lower edge do not sag
  evenly: they go into fingers at a regular but not equal spacing, and each finger becomes a strand.
- **A front runs and stalls.** docs/REFERENCE.md section 5 (Huppert 1982 as restated by Ball and Huppert): the
  front of a viscous current goes as t^(1/8), "63 percent of the final radius is reached in the first 2.5
  percent of the time", profile `(1 - x^2)^(1/3)`, steep at the nose; growth has to be fed in surges. The tongue
  that comes out under the lintel has a thick rounded nose and moves in surges with creeping stalls between.
- **Volume is kept.** docs/REFERENCE.md finding 6: radius = r0 / sqrt(stretch). A strand thins as it lengthens and
  thickens as it is drawn back up; the drop swells only with what the thread delivers.
- **A thread that lands coils.** Liquid rope coiling (https://en.wikipedia.org/wiki/Liquid_rope_coil_effect): a
  "steadily rotating helical structure formed when pouring a thin stream of viscous fluid", "a buckling
  instability in which the initially vertical fluid stream becomes unstable to bending". The room strand that
  reaches the tiled floor lays itself down in a small coil.
- **No bounce.** Day 2's notes (liminal-entities skill): viscous means slow to start, slow to stop, nothing
  rebounds; sway is heavily damped and the tip lags the root.

### Anatomy and which system part each piece uses

| piece | what it is | built with |
|---|---|---|
| Pool | the tar on the ceiling of the room, a low dome with lumps, that the rest is fed from | one sphere mesh, flattened, breathing by scale; tar material |
| Tongue and curtain | a thick sheet with a rounded nose that creeps forward along the ceiling, rolls out under the lintel and hangs down in front of the opening and the face: a roll at the lintel, a film below it, a thicker rim along the lower edge drawn into five fingers of unequal length | `entities/surface.js` grid wrapped into a flattened tube round a spine (ceiling, quarter turn, straight down), written on the CPU each frame; the seam at the back |
| Curtain strands (5) | one from each finger: a root flare, a thread, beads running down it, a teardrop on the end; two let go (the drop falls, the thread snaps back and beads) | `entities/strands.js`, rows denser at the tip, radius per row from kept volume; one spring pair per strand for sway (`entities/spring.js`), tip lagging the root |
| The long strand | the thickest, from the middle finger, hung further out than the others, carrying the big drop | same strands mesh |
| The big drop | a teardrop that swells in front of door 1 to about a third of that door's width, with the eye in its front | the long strand's last rows |
| Eye | one eye.js slit eye, lids in the tar's own colour (the film), set in the front of the drop so the cornea stands just proud of it; a nictitating flick as it opens | `makeEye` (eye.js), `kit.follow` for the pointer |
| The tear (D192) | as the eye opens a thin strand necks from the underside of the drop and lets go: it weeps. The builder's addition | one more strand, one falling drop |
| Room strands (2) | one from the pool to the tiled floor, landing and coiling; one beside the folded boards whose drop leans on them | same strands mesh; `kit.keepOut(.., press)` so the boards give; `kit.interior.touch` on the floor |
| Falling drops | what lets go: a sphere under gravity (6.5 units/s², as the 5 Dec module), drawn out along its fall | `kit.instanced`, transient |

Surfaces: tar black (ink towards purple), roughness about 0.15 for a sharp specular from the door lamp and the
pointer lamp, and a painted rim (a Fresnel term mixed towards slate) so its edge reads against the dark sea and
against itself. Opaque; day 2's refraction is not used. The kit's grey uniform is kept.

### Static state

Inside the room (z < -0.05, clear of the board strip): the pool on the ceiling, the tongue lying short along the
ceiling behind the lintel, short stalactites where the fingers are, and the long strand as a stalactite about
0.85 long with a drop of radius about 0.13, the eye shut. A pure function of settle = 1.

### The route out and the size it reaches (D191)

Out under the lintel through the top of the mouth, never through the face: while the tongue is level with the
face it is no wider than the opening less the board strip (half-width 0.36 about x = +0.08) and hangs below the
lintel by its own thickness. Once past the face it turns down, widens to about 1.3, and hangs with its back
0.09 or more in front of the face (the lips and the neighbours' boards stand proud of it). The curtain's fingers
reach to about the sill of its own door; the strands go on down over door 1, the longest to about 2.6 below the
lintel; the long strand hangs 0.5 or more out from the face so the big drop (radius up to about 0.38, limited by
`stage.maxScale` and `stage.fitView`, placed with `stage.safe`) clears the curtain behind it. The plunge takes
the drop down towards the bottom of the calendar, as far as the view allows. The way home is the same route
reversed. Alt (D191:alt): it all stays in the room at room size and the drop plunges to the floor.

Clearance is designed in: strands are spaced in x by more than their drops and sway; short ones sit beside the
long strand and end above where the big drop swells; the long strand is further out in z than the rest.
`root.userData.selfCheck` measures strand against strand, drop against curtain and falling drops against
strands every frame.

### Beat script (as planned at about 6.6 s; built at presentFor 7.2 s, see "As built"; one `makeBeats` script, no freeze)

| t (s) | beat | cue |
|---|---|---|
| 0.04 to 1.2 | **Seep.** The pool swells in two surges; the tongue creeps to the lintel in surges with stalls; the room strand necks to the floor and lands at about 1.0, then coils; the boards strand's drop swings onto the folded boards (they give) | wet at each surge; tick at the landing; scrape on the boards |
| 1.2 to 2.5 | **Slump.** The nose rolls out under the lintel and the curtain slumps down the front in two surges, widening; fingers form along its edge and the curtain strands start one after another (staggered about 0.2 s, never two neighbours together) | creak as it goes over; wet |
| 2.2 to 3.6 | **The long strand.** It comes down the middle, slowly then faster, the drop swelling in front of door 1; two curtain strands neck and let go (2.9, 3.5), threads snapping back and beading | snap on the frame of each break |
| 3.55 to 4.6 | **The eye.** It opens under its film, finds the viewer (then the pointer); the tear necks from the drop and falls (D192). The gather: everything slows, heavily, but the pool still breathes, the beads still run and the drop still turns (D122.19) | wet at the opening; tick at the tear |
| 4.6 to 4.85 | **Plunge.** The drop goes down in under a quarter of a second, the thread drawn to almost nothing; it is caught at the bottom and the jolt travels up the thread into the curtain, each strand answering a little later than the one nearer | snap at the start, thud at the catch |
| 4.85 to 5.4 | It hangs low, swinging once, heavily, the eye on you | creak |
| 5.4 to 6.6 | **Home.** The thread thickens as it shortens, strands draw up into their fingers, the curtain is drawn back under the lintel and along the ceiling, last of all the nose | wet |

Viscous timing throughout: slow to start, slow to stop, no rebound. D122.19:alt restores a 0.32 s dead stop
before the eye opens.

### Mouse-over and click

- Woken (hover on the open, settled door): the stalactite's drop sags a little and swings towards the pointer on
  its spring, the eye opens a crack and follows the pointer (`kit.follow`: a hold, one quick move, then
  following), a bead runs down the thread.
- Click: replay from the static form (replayFrom 0).

### Light

None added. No run-time light. The eye's own eyeshine comes from the lamps already in the scene (eye.js).

### Sound cues

wet (surges, the eye), tick (landings, the tear), scrape (boards), creak (the lintel, the hang), snap (each
break, the plunge), thud (the catch). At most 8 in any second; each snap cued on its frame.

### Decision keys

| key | chosen | alt |
|---|---|---|
| D190 | the rebuild, `day19-tar.js` | the 5 Dec module, `day19-drip.js`, moved and not edited |
| D191 | the tar leaves the room and hangs over the calendar (coordinator's direction; Robin, 6 Dec, on entities leaving the room to grow) | it stays in the room |
| D192 | the tear (builder's addition) | no tear |
| D122.19 | no dead stop: the gather is a slowing with life in it | the 0.32 s dead stop before the eye opens |

## As built (11 Dec 2026, `horrors/day19-tar.js`)

Where the build differs from the plan above:

- presentFor is 7.2 s. Home runs 5.3 to 7.18 s; the plunge is 4.6 to 4.82 s.
- Six fingers and five curtain strands beside the long one (xi -0.88, -0.55, 0.27, 0.66, 0.92; the long strand
  at -0.12). Strands 2 and 5 let go (2.95 and 3.5 s).
- One room strand, not two: the floor strand lands at 0.86 s and lays a coil. The contact with the folded boards
  is strand 1's drop, which sticks to them on its way past (0.92 to 1.35 s, `kit.keepOut` with press, `kit.touch`)
  and is pulled off. `kit.touch` reaches only the door's own boards, so "the boards below" in the coordinator's
  brief is read as these and the room's floor: the builder's reading.
- The curtain reaches a half-width of 1.05 about x = -0.42 and 1.35 below the lintel; the big drop's radius is
  up to 0.46.
- A thread that has let go, and strands 1 and 4 as they are drawn up, curl at the end (up to three quarters of
  a turn over the last 0.36 of their length, length kept): the builder's licence.
- Each drop follows its root 0.12 s late, so a move of the curtain runs down the thread; the lag never takes
  more than half a thread's length.
- The pool is part of the curtain for the motion measure, and the three falling drops are not measured parts
  (their number of probes would change, which the lab does not take).
- Self-clearance (`root.userData.selfCheck`): strand against strand, falling drops against strands, the big
  drop and the lower strand rows against the curtain's front; a strand's own finger is left out.

### Results (11 Dec 2026)

| check | figure |
|---|---|
| clip, performance and wake | 0 frames with hits in 603; 0 in the wake run |
| part against part, stepped at 1/60 | never touching: closest 0.0027 clear (strands 1 and 2 at 6.55 s), 0.0069 in a wake sweep |
| D122 | 0 frames with every part still; longest run of the big drop's step under 0.0005, 4 frames; largest change of step 0.313 at 4.83 s (the catch, cued) |
| motion (run r13i) | 19 of 25. Fails: S12 (a lag on 3 of 7 limbs), S15 34%, S16 0 of 1, S18 kissing 23.9%, V2 59%, V3 0.26 |
| gates | desk, portrait and WebGL pass, no console errors; wake.mjs passes |
| frame cost in the gate | p50 8.4 ms desk and portrait (WebGPU), 16.6 ms WebGL |
| triangles, draws | 26,268 and 6 (the 5 Dec module: 22,258 and 9) |
| static form | the same probe positions after a reload |
| sound | 19 cues, at most 5 in any second; no offline render made, nobody has listened |

Frames: `docs/rounds/r13/shots/day19/`.

## Keep and rebuild

- **Kept from 5dd04cf as ideas:** tar on the ceiling, strands that stretch, neck and break with volume kept, the
  eye in the biggest drop under a film, the plunge, a strand leaning on the folded boards, gravity 6.5.
- **Rebuilt:** everything else. One beat script in place of per-strand cycles on a frozen clock; a pool, a tongue
  and a curtain in place of three lobes; strands on the GPU with a radius per row; the route out; the size; the
  way home; springs for weight; self-clearance measured.

## Open questions for Robin

- None blocking. Each reading above that is not his own words has a decision key.
