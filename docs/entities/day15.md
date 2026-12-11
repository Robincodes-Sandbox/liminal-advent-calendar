# Day 15: The nest

**The idea:** a net of eggs on a rope crawls out of the attic, dashes for the door until the rope snaps
taut, opens like a pot turned out and throws guy lines onto the calendar, and the eggs all turn round to
look at you.

Door: 1x1. Room: attic (unchanged; its iron ring in the floor and the jars on the back wall are touched).
Code: `public/js/horrors/day15-sac.js` (round 13, decision D153), chosen in `public/js/horrors/day15.js`; round 12's
nest is `public/js/horrors/day15-nest.js` at `?decide=D153:alt`; the day as it stood on 5 Dec (90000ee) is
`public/js/horrors/day15-net.js`, moved and not edited, at `?decide=D150:alt`.
Material stalk.

## Robin's words

- No note on day 15 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- Round 12 (10 Dec, typed): *"ok let's work on the entities for 14, 15, 16, bring them up to the high standard
  of all the others plz"*.
- Round 13 (11 Dec, as the brief quotes him): days 14 to 17 are *"not to the same standard as the others"*; the
  brief's reading is that the gap is form, staging and motion at the calendar's framing, not the motion score.
- What he approved in 1 to 13 and asked of all of them: one script, one spring or solver per part, mass kept
  (*"preserve muscle mass ... highest quality skeletal physics"*), no freezes (D122: *"take away any of the
  freezes ... just remove all of the attempted glitches"*), *"yes keep the grey"*, entities may leave the room
  and grow in front of the calendar, *"clicking on any one should replay it"*.

11 Dec 2026, typed, after watching the four round 13 builds live, day 15 included (as relayed to this agent by the
coordinator): "these are really good." Then: "I don't think we need that many more iterations ... Yeah, I'm liking it."
He named one fault, on day 14 only: it clips through itself. The coordinator's reading, followed here: the egg sac's
direction is approved, no further form redesign; check day 15 for parts passing through each other or the calendar,
run the checks, land.

## Where round 12 stood (measured 11 Dec, r13-d15)

Frames of `?all&reset&day=15` at 1440x900, 0.7 s apart (`/tmp/liminal-r13/d15/p0`): the nest is a dish a little
wider than its own door for about 2 s and never reads as out in front. Why, from the code and the frames:

- **Scale.** `Gout = min(1.5, stage.maxScale(...))` on a radius of 0.42: the opened net is at most 0.63 across
  its radius. Day 13 reaches `RB 0.49 * SBIG 4.2`, about 2.
- **Route.** `OUTP = (0.02, 0.03, 0.4)`: 0.4 in front of the face at the door's own centre. It never uses
  `stage.toward`, `stage.safe` or `stage.route`, so it never travels over the calendar's face.
- **Thickness.** Thread radii of 0.010 to 0.016 do not grow with the net; at about 100 px a unit they are 2 to 3 px.
- **Timing.** Out and open from 2.75 to 4.6 s of 5.4 s; a sheet at wide intervals catches two frames of it.
- **Form.** Ten threads round a hoop with nothing between them is a wire cage, and the eggs are plain amber
  ovoids with an eye a fifth of their width.

## What was read for the form (round 13)

- Orb weaver egg sac: *Argiope aurantia* lays on a sheet of silk, covers the eggs with a second layer and then
  "a protective outer layer that is brownish", and shapes it "into a ball with an upturned neck"; 5/8 to 1 inch
  across, hung near the web (https://en.wikipedia.org/wiki/Argiope_aurantia). A search summary of the University
  of Florida page (https://ask.ifas.ufl.edu/publication/in1273, not opened: the fetch failed) and of a paper on
  *Zygiella x-notata* (Journal of Arachnology 33(2), not opened) gives a wool-like "flocculent" layer between
  the eggs and the tough outer shell. Taken: the wall in layers (a pale inner lining the eggs sit on, a darker
  woven cover outside it), the closed form a ball with a neck where the rope takes it.
- Silk: dragline for "the web's outer rim and spokes, also for lifeline"; attachment cement from the piriform
  gland "is used to connect and fix different lines"; dragline shrinks "up to 50% in length" when wet and is
  "like a weak rubber under tension" (https://en.wikipedia.org/wiki/Spider_silk). Taken: each guy line ends
  in an attachment disc, a fan of short threads splayed on the calendar's face, not a tack; a line that has
  stuck shortens and hauls (the haul beat), and the rim is drawn out to a point where a loaded line leaves it.
- Weaver bird: the village weaver starts with an attachment and "a ring he constructs", works with his feet in
  the same place, the nest "roofed, ovoid or kidney-shaped", the strip poked through and pulled back "regularly
  reversing the direction", about 300 strips (https://en.wikipedia.org/wiki/Village_weaver). Collias and
  Collias 1962 (Auk 79:568) was found but not opened. Taken: the rim is a ring heavier than the wall, built as
  two plies twisted; the wall is two families of strands that pass over and under each other at each crossing.
- In the house: day 13's staging (`stage.toward`, `safe`, `maxScale`, `fitView`, `route`) and its built-up
  form (bands, pins, a stand) are the model for "out over the calendar" and "parts that fit together".

## What must exist (round 13)

Kept from round 12: the beat script's order and its cues, the seven sections on springs (collar heavy, rim
quick) with the area kept as it opens, the XPBD rope paid out through the ring, guy lines a spring a row, eggs
on springs of their own, the wake declaration, D150 to D152 and D122.15. Rebuilt: the body's form and the
staging, as a new module so round 12 stays one switch away.

### Parts, and which system pattern each uses

| Part | Form | Pattern |
|---|---|---|
| Cover | two families of eight strands, blue one way and bone the other, each passing over then under the other family at every crossing (radial offset by crossing parity), radius growing with the net | `strands.js`, laid on the sections' shells |
| Lining | the pale inner wall, a faceted sheet just inside the cover from the back pole to the rim: the eggs sit on it, the cover shows as bands across it | `surface.js` (CPU grid) |
| Rim ring | two plies twisted round the mouth, heavier than any strand; drawn out to a point where a loaded guy line leaves it | `strands.js` |
| Neck and rope | a collar of two plies at the back; the rope two plies twisted, thick at the neck, thin at the iron ring | `strands.js` on the XPBD chain |
| Eggs | seven, seated on the lining each in a collar of thread; a pale waxy shell, and set in it an eye.js slit eye three fifths the egg's width with its lids in the shell's colour (D152). An egg turns in its collar as an eye turns in a socket | instanced shells and collars, `eye.js makeEyes` |
| Guy lines | four: three thrown to the calendar's face (near its top edge, far to the right, down to the left), one from the neck to the folded boards. Each ends in an attachment disc: five short threads splayed on the face round a knot | `strands.js`, a spring a row |
| The wrong thing (D155) | an eighth collar near the rim holds an empty split shell, and one thread runs from it over the rim and hangs down past the doors below, swaying | instanced half shell, one strand |

### Route out and size (D154)

`stage.toward` and `stage.safe` place the centre out towards the camera, pulled 0.9 towards the middle of the
calendar's face (`kit.face()`), at `min(3.4, stage.maxScale) * stage.fitView` times its room size: an opened
bowl about 1.3 in radius, hung in front of the doors beside and below its own. It leaves closed through the
mouth on `stage.route`; each section's size is capped by how far in front of the face it is, so nothing wider
than the opening is ever level with it, out or home. The anchors are on the calendar's face in its own box,
moved off any open neighbour's opening.

### Static state

The closed sac low at the back of the attic, as before: neck to the rope, rope slack to the ring, six eyes
looking out through the mouth and one turned away, the empty shell just inside the rim with its thread hanging
short to the floor. A pure function of settle 1.

### Beat script (no freezes, D122.15)

| s | Beat | Cue |
|---|---|---|
| 0.3 to 1.69 | crawl forward on the rope | creak, scrapes |
| 1.69 | dash to the doorway, rope taut | snap; thuds 2.05, 2.14 |
| 2.12 to 2.9 | out through the mouth along the route, closed, growing as it clears the face | scrape |
| 2.6 to 3.05 | turned out half way, like a pot | creak |
| 3.0, 3.14, 3.28, 3.42 | four guy lines thrown, each sticks | snap and tick each |
| 3.5 to 3.72 | the haul: the stuck lines shorten, the bowl is pulled fully open and to full size, the rim drawn to points, the boards pulled in | creak, thud |
| 3.95 | six eggs turn in their collars to look at you | wet |
| 3.9, 4.35, 4.8 | the boards line tugs | ticks |
| 4.7 | the late egg turns | tick |
| 5.3 to 5.45 | lines let go one after another | snaps |
| 5.36 to 6.15 | closes and is drawn home on its rope | creak, scrapes |

`presentFor` 6.3 s (5.4 before: the travel is about four times as far).

### Hover, click

Hover as before: woken = static + offsets through the module's own static update; six eyes follow the pointer
each on its own spring, the sac swells and leans. Click replays from 0, blended from the clicked form.

### Light

None at run time. The eggs' amber is emissive and fades with the grey.

### Sound

The kit's cues only (creak, scrape, snap, thud, tick, wet), at most 7 a second. One new cue, the haul's thud.
To be checked from an offline render; nobody will have listened.

### Decisions

| Key | Chosen | Alt |
|---|---|---|
| D153 | the round 13 body (`day15-sac.js`): layered wall, woven cover, plied ring and rope, seated eggs | round 12's nest (`day15-nest.js`) |
| D154 | out over the calendar's face at up to 3.4 times its size, four guy lines with attachment discs, the haul | round 12's staging: 0.4 in front of its door at up to 1.5 |
| D155 | the empty shell and its thread | seven eggs, nothing hatched |
| D150, D151, D152, D122.15 | as round 12 | as round 12 |

### Checks before landing

The brief's list: clip and clip --wake (0 hits), gates desk, portrait and webgl, wake, motion measure and run,
the D122 figures, each alt loads, static form the same after a reload, frame cost, triangles and draws, frames
at the calendar's framing beside days 13 and 3, desk and portrait.

## Open questions for Robin

- D154: is a bowl of eyes about a quarter of the calendar wide the right size, or should it be larger still?
- D155: is one hatched egg the right wrong thing?

## Results, round 13 (r13-d15, 11 Dec)
The build is `public/js/horrors/day15-sac.js` (D153), chosen by `day15.js`; D154 its size and place out over the calendar, D155 the hatched egg.
- Clip: 0 hits over 550 frames, and 0 with `--wake` (static pose after waking and sleeping, difference 0). On the way: the three-quarter hang put the sac's back wall through the face lip and door 12's board (46 frames, deepest 0.027); each section's cap is now held 0.09 in front of the face once out, and the guy lines are kept off it by their own radii.
- Parts through each other (`selfCheck`, stepped at 60 fps by an uncommitted tool): worst 0.0088 door units, an egg against a cover strand at 6.17 s, inside the room in the last 0.13 s of the way home (the test pads the egg by 10%, 0.008); blue against bone strands 0.0081 at 6.13 s in the doorway; egg against egg never; static form clear (-0.0039). Before the wall's springs were brought closer (22 to 36 rad/s) the eggs came 0.096 through the cover on the way home.
- Gates: desk, portrait and webgl, no fails, no console errors, ends static, wake and replay answer. Frame p50 8.8 ms desk and portrait (WebGPU), 15.4 ms webgl2 headless; one long frame of 134 to 144 ms while the door opens. wake.mjs: no fails, median 8.2 ms.
- Motion (tools/motion/out/day15/r13c, not committed): 23 of 25. Fails: S12 mass lag (1 and 0 frames on the two strand families; it read 12 and -2 and passed one run earlier, so the measure is unsteady on a cup with two "limbs") and S15 counterpoint 63% over 3 pairs (the eggs and the cover behind them accent together while the lines tug). Round 12's smaller build passed 25 of 25; both fails are new this round. Moving the tugs between the eggs' turns made S15 worse (57%, and S16 failed), so they are as they were. Snaps 10, all cued (S19 and S22 pass); J1 0.3, J2 0.59, J3 0.4%; S8 7 frames.
- D122: no frame in which every probe's step is under 0.0005 (longest run 0); largest change of step between frames 0.35 door units at 5.25 s (a guy line let go, at 3.4 times size).
- Cost: 48,078 triangles, 12 draws, largest scale 3.4.
- Alts: D153, D154, D155, D151, D152, D150 and D122.15 each load and end static with no console errors.
- Sound: the cue names are round 12's (creak, scrape, snap, thud, tick, wet), retimed to the new script, at most 7 in any second; the four ticks after the lines' snaps were dropped so the haul's creak and the eggs' wet turn are not crowded out. No offline render was made and nobody has listened.
- Frames: docs/rounds/r13/shots/day15/ (desk beats, static, portrait sheets from the gate, `beside-day13.jpg`).
- Short of day 13: the sac holds one pose once out (it breathes, sways and is tugged, but does not travel or turn as the orrery does); the strands press together in the doorway on the way home; the eyes are small at desk size; S12 and S15.

## Results, round 12 (r12-d15, 10 Dec)
- Motion (tools/motion/out/day15, not committed): before (`?decide=D150:alt`) 23 of 25, failing S15 counterpoint 21% and J3 jitter 7.7%, a 15-frame dead stop at 2.15 s; after (r12-after7) 25 of 25: snaps at 2.78, 2.93, 4.60, 4.70 s, all cued; S8 6 frames; J1 0.24, J2 0.35, J3 0.0%; S12 lags 2 and -2 frames; S15 100% over 2 pairs with the eggs declared as the net's wake (0.3 to 2.95 s, 4.5 to 5.4 s: they ride it); S23 6 cues a second at most.
- What it took, against the plan: the guy lines shot as 0.05 s strikes on springs 34 to 80 rad/s and anchored wide on the face, because shots towards the face travel in depth and barely move on screen; their releases are snaps too, each cued; the body's omegas run 7 to 34 rad/s (squared over the sections) and the breathing ripple travels in about 0.14 s, so the rim leads the collar by a few frames.
- Clip: 0 hits over 496 frames. Gates desk and portrait: no fails (portrait has a 3.5 s long frame while opening, the pipelines compiling).
- D122: longest run with every step under 0.0005, 15 frames before, none after.
