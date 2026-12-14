# Day 19, The ooze

**In force since 14 December, 14:10: Codex's seep (`day19-seep.js`).** Robin, shown the round 14 ooze: *"go back to the
version before this one, it was better, subtler"*. D193 is set to `alt`; the ooze below is `?decide=D193:chosen`. The
coordinator read "the version before this one" as the seep, the build this one replaced.

Round 14 (14 December 2026): the module is `public/js/horrors/day19-ooze.js` behind D193. Codex's seep
(`day19-seep.js`) is `?decide=D193:alt`, the round 13 tar `?decide=D199:alt`, the 5 December drip `?decide=D190:alt`.

## What must exist (round 14 plan, written before the code)

### Robin's words, and what is my reading

- 14 Dec, of the round 13 tar: *"19 isn't good. I like the idea but the execution is terrible. I don't think it
  should lunge out, but the ooze should be dripping, pouring out, liike it's a corruption that spreads from inside
  the room"*.
- 14 Dec, of Codex's doors 19 to 23: *"hmm they're not great ... they need to be much higher quality and match the
  unnerving, liminal aesthetic of the others"*; then *"high quality, please, just like 14 to 17"*.
- 6 Dec: *"take away any of the freezes"* (D122). 6 Dec: *"yes keep the grey"*.
- The round 14 brief (the coordinator's, not Robin's) names what is missing: mass and liquid form, a pool with a
  meniscus, ropes that neck and coil, a thick sheet over the sill, a few fat unequal fingers with bulbous heads and
  a thin film behind them, veins along the seams, glossy where thick, far down the right side over door 1, a stain
  and a few hanging drips left, one wrong thing small and late, no eye.
- **My readings**, none of them Robin's words: "dripping" is the ceiling's stalactites that neck and let go;
  "pouring out" is two ropes from ceiling to floor and the sheet that rolls over the sill; "spreads from inside the
  room" is the order (ceiling, floor, sill, face, seams) and that nothing is ever in front of the door's own
  opening or comes towards the viewer; "corruption" is that it leaves a stain where it has been. How far it gets,
  the number of fingers and the wrong thing are mine.

### What the liquid does (sources)

The physics is what the round 13 builder read and quoted in "What tar does, read at source" below and in
docs/REFERENCE.md section 5; I have read those two files, not the pages behind them again. What each gives here:

- Pitch drop: a drop gathers for nearly all its life and separates at once. The stalactites neck slowly, let go
  inside two frames, and the thread left behind snaps back in a hook.
- Plateau-Rayleigh: a thread gathers into beads about 9.02 thread radii apart; they run down the ropes and veins.
- Rayleigh-Taylor: a heavy layer's lower edge goes into spikes at a spacing, not evenly. The sheet's edge under the
  sill goes into five fingers of unequal width and length, each on its own clock.
- Huppert's viscous current (REFERENCE.md section 5): the front goes as t^(1/8), so it stalls unless fed, and its
  profile `(1 - x^2)^(1/3)` is steep at the rim. Every front (pool, sheet, finger, vein) moves in surges with
  creeping stalls and has a thick rounded rim, never a feathered edge.
- Volume kept (REFERENCE.md finding 6): radius = r0 / sqrt(stretch). Ropes thin as they fall, a finger's trail is
  thinner and narrower than its head, a vein thins with distance.
- Liquid rope coiling: a viscous thread that lands buckles and lays itself in a rotating helix. Each rope stacks a
  coil where it lands, and the coil slumps into the pool.
- No bounce: nothing rebounds; sway is heavily damped.
- From my memory only, not read at source this round: a film draining down a wall thickens into a ridge at its
  front before it fingers (Huppert, Nature 1982). Used only as the reason a finger's head is thicker than its trail.

### Anatomy, and the system part for each piece

| Piece | Built as | Notes |
|---|---|---|
| Ceiling pool, in the back top corner | `surface.js`, a polar grid | lobed edge, steep rim (the meniscus), sagging lumps where each stalactite and rope hangs so they grow out of it; Codex's ceiling beads round it (instanced) |
| Stalactites (5) | `strands.js` drips: thread, drawn-out top, round underside | unequal; three neck and let go (a falling drop each); the hanging drips of the static form |
| Ropes (2), ceiling to floor | `strands.js`, 72 rows | flared root, thinning with the fall, beads running down, a helix where it lands; ends by necking at the top and falling in |
| Wall trickles (4) | `strands.js`, lying on the back wall | from the pool's edge down the tiles, bulb heads, unequal; the stain of the static form |
| The mass: floor pool, sill, face | `surface.js`, one wrapped sheet 112 by 102 | heaps at the sill before it goes over (a slowing, no freeze); rolled lip; over the seam under the door one sheet with a thick rim; below that five fingers whose columns pinch in behind the head, so the head is wider and thicker than its trail |
| Finger drips (2) and lintel drips (3) | `strands.js` drips | neck and fall |
| Veins (4) | `strands.js`, 72 rows, on rounded-corner routes | along the seam under the door and down the seam beside door 1; up the seam beside the door; two down the frame at the right, one fat and long. Each stops short of any door's opening and the panel's edge (`kit.face`, `kit.neighbours`) |
| Falling drops | instanced spheres under gravity | drawn out along the fall |

Material: one tar (near black with purple in it), low roughness where thick and matte where thin (a per-vertex
`wet` attribute on the sheet), a rim towards slate, and a reflection function on the material in the manner of day
17's helmet (D63: what it reflects is a function, not a lamp), greyed with the door. No lights, no eye.

### Where it goes

Door 19 is top right, one wide and two high; big door 1 is under it. Everything on the face lies in front of the
boards and lips (back of anything at z 0.127), so it reads the same whether door 1 is shut (over its boards) or
open (hanging from its lintel in front of the opening); it never goes into another door's opening. The longest
finger reaches about 1.75 below the sheet's edge, most of the way down door 1; the fat vein goes down the frame
past door 1's lower edge. Portrait puts door 17 under 19; the routes are cut where a door or the edge is, so
they are checked in portrait frames, not assumed.

### Static form

All inside the room and clear of the folded boards: the ceiling pool at its resting size, five stalactites of
unequal length, four short trickles on the back wall, a low dark lip of pool on the floor behind the sill. It is
the script at t = 0, a pure function. On the pointer the stalactites lengthen a little and lean after it, slowly.

### Beat script (one `makeBeats` script, about 8.4 s, no freeze)

1. 0 to 1.3 s, it drips: the pool swells; stalactites neck and let go at different times (snap, then tick where
   each lands); the trickles creep down the wall in surges.
2. 1.2 to 2.9 s, it pours: rope A comes down and coils, then rope B, thicker; the floor pool rises and heaps
   against the sill, slower and slower (creak).
3. 2.9 to 3.5 s, it goes over: the heap rolls over the sill in one move (wet, then thud as it hangs).
4. 3.4 to 6.2 s, it spreads: five fingers down the face in surges and stalls, a neighbour stalling while one
   runs; veins along the seams and down the frame; two fingers and the lintel grow drops that fall.
5. 6.0 to 7.4 s, the wrong thing: one bulge, the size of a fist, travels up the longest finger against the flow,
   over the sill and into the room. Nothing else answers it.
6. 6.6 to 8.4 s, it drains: the ropes neck at the top and fall in; the heads empty into their trails and the face
   is left with a thin matte film (the stain) and hanging drips. The settle then draws what is left back the way
   it came while the film on the face is eaten away (a mask on the material above the sill, driven by the kit's
   dissolve), and the room is left as the static form.

Cues: `wet`, `thud`, `creak`, `snap`, `tick`, from the script, at most 7 a second. Door 19's score is reworked to
these with the instruments it already has.

### Decision keys

D193: the ooze (alt: Codex's seep). D122.19 already exists (no freezes; the alt is a dead stop at the sill).
D194: the bulge that goes up the finger (alt: none). D195: how far it gets (alt: fingers at 0.45 of the length and
no veins on the frame).

### Kept from Codex, and rebuilt

Kept: the idea and its order (ceiling, pool, sill, seams), the ceiling beads and first drips, the cue names and
the score's structure, `presentFor` near 8 s. Rebuilt: every form (the film, the sticks along the seams, the
flat stain), the material, the spread over the face, the drain.

## As built (round 14), where it differs from the plan above

- **Resting form behind the boards.** Door 19 has four boards, each a quarter of the door wide, and they fold
  across the front of the room while the static form is on show. `clip.mjs` hit the floor pool and the ceiling
  beads until everything that rests was put behind `sweep(x)` in the module (an ellipse for the second fold's
  point, an astroid for the last board, plus 0.095).
- **How far off the face.** The sheet's back is 0.03 off the boards (`ZB`) and the veins lie 0.012 off them
  (`ZC0`); the plan's 0.127 was not needed for `clip.mjs` to pass, and lower reads as lying on the wood.
- **Veins.** Four routes: left along the seam under the door, up the seam beside the door, down the frame at the
  right, and one beside it that forks off the frame's vein (as two separate veins they overlapped at the root).
  The plan had the settle draw them back the way they came; they crossed each other doing it, so they thin and
  dry where they lie.
- **Ropes and stalactites.** A rope takes over from the stalactite it grows out of, and the stalactite regrows
  only behind the rope's falling end. A stalactite that is nearly gone draws up as it thins (it vanished at full
  length, which the motion measure saw as a snap).
- **Cues.** At most 8 in any second, 6 of the minor ones (the plan said 7). `tick` is a drop landing, `wet` a rope
  landing or the pool taking it, `creak` a surge, `thud` the sill, `snap` a neck breaking or a rope starting or
  letting go. The score for them is in `docs/SOUND.md`, "Door 19, round 14".
- **The room.** `kit.interior.touch` is called where a rope lands. Door 19's room is tiles and water with no
  props (`interiors.js`), so nothing in it answers; the motion measure's S21 counts the calls.
- **Portrait.** Door 17 is under door 19 there. The routes are cut with `kit.face()` and `kit.neighbours()`;
  `clip.mjs` with `MOTION_QUERY=portrait` passes. It is small on a phone.
- **Part against part.** `root.userData.chains()` gives `chains.mjs` every strand; `root.userData.selfCheck()`
  tests drips and ropes against the sheet. Left out of the chains, by the builder's choice: a rope's coil (it lies
  on itself by design), a rope's first 0.12 and a drip's first 0.07 to 0.1 (inside the pool they grow from), and
  a forked vein's first 0.1 or 0.17 (inside the vein it leaves).

### Checks (14 December, on the landed build)

| Check | Result |
|---|---|
| `clip.mjs 19` (desk) | 675 frames, 0 hits |
| `clip.mjs 19 --wake` (desk) | 1108 frames, 0 hits, static pose restored (max difference 0) |
| `clip.mjs 19 --wake`, `MOTION_QUERY=portrait` | 1108 frames, 0 hits, static pose restored |
| `chains.mjs 19` at --dt 0.05, 0.0333, 0.0167, 0.00833 | least clearance 15.62, 15.56, 15.56, 15.56 (x1000, vein left against a seam drip), 0 frames inside each other |
| `selfCheck()` every step of performance and settle | worst -0.029 (a gap; a finger drip against the sheet at 5.85 s) |
| `gate.mjs` desk (webgpu) | no fails, no errors; frame p50 16.6 ms, p95 25.1, max 50; long frame 262 ms while the door opens. The same gate one commit earlier read p50 8.7 |
| `gate.mjs` portrait | no fails, no errors; p50 8.4, p95 33.3, max 50; long frame 205 ms while the door opens |
| `gate.mjs` webgl | no fails, no errors; p50 16.7, p95 33.6, max 50; long frame 255 ms while the door opens |
| `wake.mjs 19` | no fails, no errors; frame median 8.4 ms, p95 12.7, max 48.4; wake reaches 1, the clock never restarts |
| Static form after a reload | 7 meshes, 92,398 numbers compared, greatest difference 0 |
| Alts | D194, D195, D122.19, D193, D199, D190 each load and reach static with no page error |
| Size | 61,532 triangles in 7 meshes (7 draws) |
| D122 | no frame of the performance with every probe still; at the sill (2.5 to 3.6 s) the slowest frame still has a probe stepping 0.0136 |
| Motion (`tools/motion/out/day19/r14-d`) | 15 of 25. Pass: S5, S6, S7, S14, S15, S16, J1, J2, J3, V1, V4, S21 (283 board frames, 361 room), S22 (12 of 13 snaps cued), S23 (8 in the busiest second). Fail: S1 64% held, S2 0%, S4 20%, S8 449 frames, S12, S17 6.4%, S18 18.7%, S19 13 snaps, V2 68%, V3 0.31 |

The motion fails are a liquid's: most of it lies still most of the time (S1, S2, S4, S8), fingers and veins run
side by side and do the same thing (S17, S18, V2, V3), and every drop that lets go is a snap (S19). They were not
chased. The one snap with no cue is stalactite 1 drawing up at 1.88 s as rope 1 takes over from it.

Sound: `docs/SOUND.md`, "Door 19, round 14". Checked from an offline render only; nobody has listened.

Frames: `docs/rounds/r14/shots/day19/`.

## Codex's seep (D193:alt), its own description

14 December. Robin asked for a corruption spreading out of the room. The eye and the plunge are gone.
The script in `day19-seep.js` runs for 7.8 s, then drains away. Replay starts at zero.

Six threads neck at different times. The pinch travels down a thread before the bulb breaks away.
The falling bulb accelerates for 0.42 s. Two threads turn into streams, while the others continue to drip.
A single grid runs from the back tiles round the sill. Its leading edge divides under load into five
unequal fingers with round tips. Fine runs take the joints in the other direction, up the frame and
sideways. See [the liquid references](../REFERENCE.md) section 5. The runs follow the accessible face
even if a neighbour opens. The sleeping threads incline towards the pointer.

The larger necks make a small wet sound as they break. The floor takes the impact, then the pool
answers with a slowing gurgle and bowed bass. `D199:alt` returns to the eyed tar below. `D190:alt`
selects the 5 December drip.

## Earlier design, The drip

**The idea:** tar hangs from the ceiling of a tall white-tiled box and drips in long stretching strands; it
wells out under the lintel and hangs down the face of the calendar in a heavy curtain; an eye opens in the
biggest drop, it looks at you, and it plunges; then the tar draws back up the way it came.

Door: 1x2, tall. Room: white tiles (unchanged). Code: `public/js/horrors/day19-tar.js` (round 13, entity system), entry
`day19.js`; the 5 Dec kit.js module is `day19-drip.js`, moved and not edited, behind D190:alt.

## Robin's words

- No note on day 19 itself. Everything below that is not a quote is the coordinator's direction (round 13 brief
  and task) or the builder's reading, and is labelled so.
- 6 Dec: *"they can move out of the room to grow i.e. floating in front of the calendar so they're not limited by
  size"*; *"use cutting edge animation techniques to preserve e.g. muscle mass, movement"*.
- 6 Dec, note 224128 (family key D122): *"take away any of the freezes"*.
- 11 Dec, relayed: converge (one considered build, one pass on form, fix faults, check, land); nothing passes
  through itself.
- 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

Round 13 (11 Dec 2026): rebuilt on the entity system (`horrors/day19-tar.js`, decision D190); the plan is below, then what was built and the results. Before it: 5dd04cf, a kit.js build that
scored 24/26 on motion and read at the calendar's framing as a small black blot on the ceiling with a few thin
strands, a few dozen pixels in all (docs/rounds/r13/look/sheet-19.jpg).

## Round 13 plan (the tar, D199:alt)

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
