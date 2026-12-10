# Day 15: The nest

**The idea:** a net of eggs on a rope crawls out of the attic, dashes for the door until the rope snaps
taut, opens like a pot turned out and throws guy lines onto the calendar, and the eggs all turn round to
look at you.

Door: 1x1. Room: attic (unchanged; its iron ring in the floor and the jars on the back wall are touched).
Code: `public/js/horrors/day15-nest.js`, chosen by decision D150 in `public/js/horrors/day15.js`; the day as it
stood on 5 Dec (90000ee) is `public/js/horrors/day15-net.js`, moved and not edited, at `?decide=D150:alt`.
Material stalk.

## Robin's words

- No note on day 15 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- Round 12 (10 Dec, typed): *"ok let's work on the entities for 14, 15, 16, bring them up to the high standard
  of all the others plz"*.
- What he approved in 1 to 13 and asked of all of them: one script, one spring or solver per part, mass kept
  (*"preserve muscle mass ... highest quality skeletal physics"*), no freezes (D122: *"take away any of the
  freezes ... just remove all of the attempted glitches"*), *"yes keep the grey"*, entities may leave the room
  and grow in front of the calendar, *"clicking on any one should replay it"*.

## Status before the rebuild

90000ee (on kit.js, before the system): 24/25, the miss S15 (counterpoint). It has the held cuts and dead
stops D122 takes out: a 0.34 s freeze of the whole clock at the doorway, the opening in three held cuts,
the threads twitching on stepped grids, the guy lines firing in three held steps, the settle closing in six
steps and hauled home in ten.

## What must exist (the rebuild)

### Parts, and which system pattern each uses

| Part | What it is | Pattern |
|---|---|---|
| Body | The net's frame: 7 sections collar to rim, each a centre, an aim, a radius and an opening angle | `makeSprings`, one spring per section channel, stiffest at the rim and softest at the collar: the mouth leads and the back end arrives late (mass) |
| Threads | Two families on separate shells, 5 blue winding one way, 5 bone the other, crossing without touching, each 48 rows | `strands.js` (two meshes, own material each), laid on the body's shells every frame; no grid twitch |
| Hoop and collar | A closed ring round the rim and the base | `strands.js` (one mesh with the rope) |
| Rope | From the bottom of the collar back to the iron ring in the attic floor, 24 particles | `makeXPBD`: distance constraints at a fixed length, gravity, ring end and collar end pinned, `kit.keepOutChain` after each step. It sags as the net crawls and goes taut by itself when the net reaches the end of it |
| Guy lines | Three thin lines shot from the rim and collar: to the face above, to the face at the right, and round the door's edge to hook the folded boards | one `makeSprings` per line over its rows, tip stiffest (the tip leads, the line pays out behind), `followLeader` so a line never stretches, `keepOutChain` against the calendar |
| Eggs | Seven amber eggs on the inner shell, each with a slit eye in its front | an instanced egg shell, and `makeEyes` (eye.js, goat slit, the egg's amber as its lid skin) set in each (D152); one spring per egg for its turn, a different stiffness each |

Mass kept: the net's area is held as it opens. The shell is a spherical cap of radius R and opening angle a;
its area 2 pi R^2 (1 - cos a) is kept at the static value, so as the rim flares (R grows) the bag grows
shallower (a falls) and the threads, which lie on it, keep their length. Nothing on the net stretches or
shrinks as it opens or closes.

### Static state

The small net low at the back of the attic, rope slack to the ring, eggs looking out through their slits,
one (the late egg) still turned away. Pure function of `settle = 1`.

### Beat script (no freezes, D122.15)

One `makeBeats` script on the performance's own clock (no `motion.freeze`), every cue from it. Times in
seconds; presentFor 5.4, so the way home is in the script and the settle only blends what is left.

| t (s) | beat | cue |
|---|---|---|
| 0.00 | The net breathes where it hangs; the eggs shift in it. | |
| 0.30 | The crawl: forward on its rope, slow and even, the rope dragging. | creak |
| 1.69 | The dash: the rim lunges for the door; the rope comes taut a frame later. | snap |
| 2.05 | The mouth arrives in the doorway with a strike ease (fast in, braking hard); the back end slams in behind on its softer spring, 0.08 to 0.1 s later. Nothing stops: the sections settle into each other. | thud, then a lighter thud on the back end |
| 2.12 to 2.75 | It opens in one ease like a pot turned out, area kept, and (D151) comes out of the doorway to hang in front of the calendar, as far as the rope lets it. | creak at the start, tick as it is full |
| 2.72, 2.88, 3.06 | The three guy lines shoot (a quick snap each) and stick: face above, face right, the boards. | snap on each shot, tick on each landing |
| 3.10 to 4.60 | The boards line tugs the boards in slow eased pulls; the net rides its lines, breathing. | tick on each pull |
| 3.34 | Six eggs start to turn at once to look at you; each lands on its own spring, the quickest in 0.1 s, the slowest in 0.3 s. | wet |
| 3.92 | The last egg turns. | tick |
| 4.60 | The lines let go, one after another, and spring back to the rim. | snap (one) |
| 4.70 to 5.40 | The net closes, area kept, and is drawn back on its rope to the back of the attic, slowing as it lands. | scrape while hauled, creak |

D122.15 alt: the old freezes rebuilt in the new module: a 0.34 s dead stop on arrival, the opening in three
held cuts, the closing and haul in held steps.

### Hover

Woken (eased by `wake`, posed from the static form, never accumulated): the six eggs that face out follow the
pointer, each on its own spring stiffness, so they arrive one after another; the net swells a little and
leans towards the pointer; the late egg never turns.

### Click

Replay from 0 (`replayFrom 0`), every posed value blended from the clicked form (static plus the woken offsets
for `fromWake` and the pointer then) by `fromStatic`.

### Light

No run-time light. The eggs' amber shell carries a faint emissive core; the eyes are eye.js's own.

### Sound cues

Existing names only: creak, snap, thud, tick, wet, scrape. At most 7 in any second. Nobody has listened.

### Decisions

| Key | Chosen | Alt |
|---|---|---|
| D150 | the rebuild on the entity system (`day15-nest.js`) | the 5 Dec module (`day15-net.js`) |
| D151 | the opened net comes out of the doorway and hangs in front of the calendar on its rope and guy lines | it opens in the doorway |
| D152 | each egg carries an eye.js slit eye | an amber egg with an ink slit, as on 5 Dec |
| D122.15 | no freezes: continuous eased motion | the dead stop, held cuts and stepped haul |

### Checks before landing

clip and clip `--wake` 0 hits; gate desk, portrait, webgl no fails; wake; motion standards against the old
module's 24/25; longest still run and largest change of step, before and after; frame cost; frames under
`docs/rounds/r12/shots/day15/`.

## Open questions for Robin

- D151: out in front of the calendar on its lines, or left in the doorway?

## Results (r12-d15, 10 Dec)
- Motion (tools/motion/out/day15, not committed): before (`?decide=D150:alt`) 23 of 25, failing S15 counterpoint 21% and J3 jitter 7.7%, a 15-frame dead stop at 2.15 s; after (r12-after7) 25 of 25: snaps at 2.78, 2.93, 4.60, 4.70 s, all cued; S8 6 frames; J1 0.24, J2 0.35, J3 0.0%; S12 lags 2 and -2 frames; S15 100% over 2 pairs with the eggs declared as the net's wake (0.3 to 2.95 s, 4.5 to 5.4 s: they ride it); S23 6 cues a second at most.
- What it took, against the plan: the guy lines shot as 0.05 s strikes on springs 34 to 80 rad/s and anchored wide on the face, because shots towards the face travel in depth and barely move on screen; their releases are snaps too, each cued; the body's omegas run 7 to 34 rad/s (squared over the sections) and the breathing ripple travels in about 0.14 s, so the rim leads the collar by a few frames.
- Clip: 0 hits over 496 frames. Gates desk and portrait: no fails (portrait has a 3.5 s long frame while opening, the pipelines compiling).
- D122: longest run with every step under 0.0005, 15 frames before, none after.
