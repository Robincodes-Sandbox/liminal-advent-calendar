# Day 10: The tide

**The idea:** a storm-grey sea heaves up in the bottom long door, pours over the sill and down the calendar,
carrying silvery see-through fish that wriggle against it, with a great tail fluke rising out of the falls.

Door: 2x1, the bottom wide door (after the swap with 8 in f21ea05). Room: open sea (unchanged; Robin's
"waves going off into the distance" and "turbulent racing" are a room request). Code:
`public/js/horrors/day10.js`, d9a8d1a and 92edaed. Material ooze, presentFor 4.6, replayFrom 0.

## Now: the galleon (Decision D30, 6 Dec)

Robin, 2026-12-06, typed: *"10 at the bottom all you should see is choppy ocean, should be a broken looking
haunted galleon that moves forward, sticking prow and front of hull out of window. light screaming and drowning
sounds"*. His words lift the room and sound freeze for day 10 only, behind D30. `?decide=D30:alt` brings back
the tide below, as landed (its own D1 alt still works under it). Code: `public/js/horrors/day10.js` picks
`day10-galleon.js` or `day10-tide.js`; the room is `sea` with `choppy` in `public/js/calendar/interiors.js`.

- **Room:** the eye drops into the troughs and the horizon goes above the opening, so the window holds only
  water: short steep seas on faster held frames, broken white on the crests, the lightning's flash on the wet.
- **Cavity:** one Gerstner surface (four waves, steepness 0.5 to 0.8), its front row folded down to the sill
  and darkened so it reads as water seen through, not a lit face; white only where a crest breaks, and round
  the hull at the waterline.
- **The wreck:** a lofted hull with planking stove in (ribs showing, a sickly green glow inside the holes and
  the stern ports), three masts snapped to stumps, a broken bowsprit, a yard hanging off the main stump with
  two torn sails, and five lines, some made fast at both ends and some parted and trailing (XPBD).
- **Static:** across the cavity, low in the swell, listing, still. Woken: it lifts and noses towards the
  pointer, its rigging stirring; asleep again it returns exactly (clip --wake: maximum difference 0).
- **Presentation (6.3 s, one beat script):** a crack and it rights itself (0.02 s, snap); it turns its bow to
  the window round the right of the cavity, clear of the folded boards on the left (0.32 to 1.57 s, creak);
  it drops into a trough (1.25 s, wet); it rides forward, then lunges, prow and fore hull out through the
  opening, bow up and shedding water (2.45 s, creak); it slams down on the sill and stops dead (2.93 s, thud);
  it heaves, a timber parts and it rolls (3.9 s, snap), the bow drops again (4.65 s, wet), and it eases back a
  little (5.3 s).
- **Light:** emissive only, faded by the grey uniform; no light added at run time.
- **Sound:** material `wreck` (timber knocks and creaks, the slam with water under it, bubbles and drips as it
  sheds). Its voice is a sailor going under, far off (ElevenLabs `drown`, three variants), on the snaps,
  thuds and creaks, with 2.5 to 5 s between, at -19 and -22 dB, about 10 dB under the timber; the motif adds
  `motif-drowning`, faint cries over a rough sea, 6 dB under the reeds. In a 30 s tape two cries land in the
  presentation, the windows with them sit 1.5 dB over the bed, peak -9.3 dB, nothing clipped.

### Look pass (6 Dec, night): Decisions D71 to D73

The appearance pass on days 1 to 13 (Robin, 2026-12-06: *"let's now focus entirely on getting the appearance
of the entities for 1-13 finalised now"*). Three things read badly in the close-ups, and each is fixed under
its own key. The motion, the path, the beats and the sound are not touched.

- **D71, the figurehead.** The pale capsule-and-sphere figure hanging off the hull was the figurehead: three
  primitives in the ribs' colour at the foot of the stem, below the keel line. It is now one lofted carving at
  the stem head under the bowsprit: a robe in folds swept back along the stem, folded arms, a hood, a dark
  hollow where the face was (no eyes). Dark weathered oak, bleached by salt where the carving stands proud,
  black and weedy in the folds. The ship's keep-out outline keeps its two old points as well as the new
  figure's, so the path is the same. `?decide=D71:alt` brings the primitives back.
- **D72, hull, deck, spars and sails.** The surfaces are drawn in the materials from each mesh's own uv, so
  they ride the ship: strakes with tarred seams and staggered butts, weed and barnacles below the waterline,
  a black wale, bleached topsides with what is left of a red strake, rust under the sheer; a planked deck;
  grained spars with iron bands and splintered ends; canvas sails in four sewn panels with a reef band, five
  vertices across so they belly, torn at the foot and holed. The water shed off the bow is sea-coloured.
  `?decide=D72:alt` brings back the flat colours, the printed stripes and the two-vertex sails.
- **D73, ports, lantern and hold.** Each gunport is a framed opening with a lid propped above it and a dark
  pane whose glow is graded, brightest low in the middle. The stern lantern is built (six panes in an iron
  cage, cap, finial, foot). Where planking is stove in, the inner skin is the hold seen through the breach:
  dark frames, a dim green in the bays between them, the ceiling planks' seams across it. `?decide=D73:alt`
  brings back the bright boxes and the flat pale inner skin.

The grey every surface takes at rest is made as before, from its own colour. Whether the resting grey stays
is a question for Robin and is not touched here.

### Checks (6 Dec, look pass)

- Motion (tools/motion/run.mjs 10): 23 of 25 with D71 to D73 chosen and 23 of 25 with all three on alt, the
  same two failing in both (S12 on 3 limbs of 7 against 5, S15 35% against 75%, as in the second pass below).
  J1 0.24, J2 0.3, J3 1.1%, V2 15%, V3 -0.1, the same figures on both sides: the look pass moves nothing.
- Clip (tools/clip.mjs 10): 0 frames with hits; with `--wake` 0, static restored exactly (difference 0).
- Gate (tools/gate.mjs 10): desk, portrait and webgl pass, no errors. Frame time on desk p50 8.4 ms, p95
  16.8 ms; with the three on alt p50 8.5 ms, p95 17.2 ms. Portrait p50 8.3 ms, webgl p50 16.7 ms.
- Shots: `docs/rounds/r7/shots/day10/look-before-*.jpg` and `look-after-*.jpg`.

### Second pass (6 Dec, evening)

Robin on the version above (voice note 2026-12-06-162956): *"I shouldn't see the background, I should just
see the water ... from the angle we're looking down on the water, I should just see a choppy sea. If you try and
make it bob a little more, do lots more splooshing noises ... it's not really bobbing properly, it looks very
jerky ... how can you make that creepy?"*, and *"there's just too many eyeballs in all of this"*. The coordinator
added that the ship was too small (about 60 px in a 235 px window) and the sea's front face read as a brown slab.

- **Size:** the ship is the same size at rest (it already spans the cavity), then grows to 1.15 once it has
  turned for the window, and everything in front of the face is warped larger as it comes out (x and y scaled
  by up to 3.4 about the sill line by z 1.1; z unchanged, so nothing behind the face moves). At the lunge the
  bow, bowsprit, sails and fore-rigging cover doors 6, 18, 11, 4 and 16, about 1.5 times the window.
- **Sea:** the surface is raked up towards the back wall (forced perspective, as a raked stage: y rises by 0.82
  times the square of the depth past z -0.45), so looking down into the window shows water to the top of the
  opening and no back wall. Deep green-black with pale foam, and a cold glow off it (emissive 0.06 to 0.16).
- **The jerky bob:** measured from the motion data, not the look. The bow keel sat below the cavity floor and
  the rigid keep-out held the whole ship up by it; each time the lowest keel point crossed the face it stopped
  counting and the hull dropped 7 to 10 mm in one frame (steps at 1.10, 1.18, 1.28 and 1.47 s; 30 frames where
  the hull stood still). A soft lift now keeps the keel off the floor before the hard push is needed, fading
  out as each point passes the face; the hard push acts only on the door fold (frames 0 to 8) and briefly on
  the figurehead (frames 53 to 55). Height: largest second difference 6.4 mm per frame squared outside the
  lunge (was 18.9), one still frame (was 30). The swell is larger (heave 0.03 + 0.012, pitch 0.075 + 0.025 rad).
- **Creepier, no eyes:** no crew, sails in rags, a list, the green glow in the holes, a skeletal figurehead
  at the stem (bone body, skull, one arm reaching forward), masts broken shorter, the white drops shrunk so
  they no longer read as eyes. The drowning voices are 4 dB louder (-15 and -19 dB).
- **Splashes:** a `hull-splash` (ElevenLabs, four takes, cached in `tools/audio/raw/`) each time the bow comes
  down on a wave (the bottom of each pitch, at least 0.18 s apart, harder the faster it fell), as the wreck's
  `wet` cue. 14 cues in the presentation.

### Checks (6 Dec, second pass)

- Motion (tools/motion/run.mjs 10): 23 of 25 (was 25). J1, J2, J3 pass (smooth); every snap cued (S22, 9 of
  9). Two fail, both on the rigging: S15 counterpoint 35% against 75%, and S12 follow-through on 3 limbs of 7
  against 5. The ship now bobs all through the performance, so the lines and rags ride and accent with it
  outside the wake D31 declares. More bob was Robin's request; widening D31's wake to the whole presentation
  would pass them but measure nothing, so they are left failing and reported.
- Clip (tools/clip.mjs 10): 0 frames with hits; with `--wake` 0, static restored exactly.
- Gate (tools/gate.mjs 10): desk, portrait and webgl pass, no errors; desk p50 16.4 ms, webgl p50 24.9 ms.
- Shots: `docs/rounds/r7/shots/day10/gal-*`.

### Checks (6 Dec, first pass)

- Motion (tools/motion/run.mjs 10): 25 of 25 with D31. J1 0.29, J2 0.38, J3 0.7%; S15 81% with the declared
  wake (3.0 s); V2 19%, V3 0.1; every snap cued. `?decide=D31:alt`: 21 of 25 (S12, S15 59%, V1, V2 57%).
- Clip (tools/clip.mjs 10): 0 frames with hits; with `--wake` 0, static restored exactly.
- The keep-out: the bow first swept round the left and met the folded boards (pushed 0.175 at 0.6 s); the
  turn now goes round the right and is pushed on none of the 550 frames.

### D84 to D86: ship-shaped, weight, clear of the door (6 Dec, late)

Robin, voice note 2026-12-06-214832: "It's a bit kind of jerky and it kind of clips the door." "we need to make
the ship a bit more ship-shaped."

- **D84, shape:** stepped sheer (poop, quarterdeck, waist, forecastle), narrow tall stern, bluff bow, lower masts
  to above their tops, tops, a main yard with a furled course, a lateen yard, shroud panels with ratlines, stays
  and backstays. All rigid; the seven simulated and measured lines and rags are unchanged.
- **D85, motion:** every move eased; the surge takes 0.8 s; she comes home on the script through the settle.
  Frame-by-frame trace of the calendar (530 frames): frames with a jerk 24 before, 4 after; largest change of
  velocity 172.9 thousandths of a unit per frame before, 11.4 after.
- **D86, the door:** rest pose 0.10 deeper and 0.02 left, fore yard braced round. Frames on which the keep-out
  moved the ship: 94 of 530 before (up to 0.109), 3 after (0.917 to 0.95 s, up to 0.0041, the figurehead's lower
  point over the sill). The last commit lifts her a further 0.010 there; that commit has NOT been traced.
- Checks on the commit before the last: clip 0 frames with hits, `--wake` 0 and static restored exactly; motion
  23 of 25 on both sides (S12 and S15 fail as before, S15 39% against 35% on the alt); desk p50 8.4 ms and p95
  17.4 (alt 8.4 and 16.9). The desk, portrait and webgl gates FAILED on one console warning (the stays used the
  rope material, which reads a `strand` attribute they lack); the last commit gives the stays their own material
  and has NOT been gated. Not landed on master until those are re-run.
- Re-run on the last commit by the coordinator (6 Dec, about 23:50), before landing: clip 0 frames with hits,
  `--wake` 0 and static restored exactly; gates desk, portrait and webgl pass (no console warning), desk alt
  passes; motion 23 of 25 on both sides (S12 and S15 fail as before); the trace has 1 frame of 530 where the
  keep-out moved the ship (0.933 s, by 0.0005) and 3 frames with a jerk, largest change of velocity 11.4. The
  desk gate passes again after the rebase on master. Close-ups at 0.3, 3.0, 3.6 and 4.8 s were looked at.
  Not compared with the before frames: the moment around 0.9 s where she looks tilted above the sea.
- Frames: `docs/rounds/r7/shots/day10/ship-before-*` and `ship-after-*`.

## Before D30: the tide

## Robin's words

- 2026-12-05-223307 +474s (frame 224102): *"really good"*; swap 8 and 10 (done); *"a full ocean"*,
  *"undulating ... stormy"*, *"grey stormy sea ... black and white"*; *"those are quite regular shapes, I want
  them to wriggle like fish"*; *"silvery and translucent"*.
- 2026-12-05-233423 +99s to +152s (frames 233603 to 233653): *"Still takes a little bit to load"*; *"The intent
  looks good"*; *"sound more like crashing waves"* (sound is frozen this round); *"don't have a background. Just
  have waves going off into the distance"*; *"a turbulent racing"*; *"Get rid of that tail, actually"* (frame
  233640, pointer at the top of the calendar); *"Have that tail coming out at the top"* (233653); *"more ominous
  sound as they swim"*. In frame 233628 a white fluke hangs over door 10's sill.

## What must exist

### Anatomy (soft body: fluid sheet; plus eel/fish)

- **Sea in the cavity.** A height field across the tray (crossing swells, sharp crests: a sum of a few
  Gerstner waves with steepness, not sine bumps).
- **The falls.** A sheet that pours over the sill and runs down the calendar face to its bottom edge, lobed at
  the front edge (64 by 96 grid now): a height field over the panel, as day 2's sheet, with a thicker rim
  and foam where it breaks.
- **Fish.** Three silver fish, half see-through (day 2's refraction backdrop, silver tint, strong fresnel),
  each a short spine of 6 to 8 nodes with a travelling-wave wriggle whose amplitude grows to the tail, so they
  read as swimming (Robin: "wriggle like fish"), with a row of pale lights down each flank.
- **Spray.** About 70 instanced drops, short life.
- **Tail fluke.** A charcoal fluke on a short chain, rising out of the falling water. Where it rises is open
  (see questions).
- Colour: black and white throughout (Robin), with silver on the fish.

### Static state

A still, shallow pool across the tray floor with one fin in it.

### Presentation (4.6 s)

| t (s) | beat |
|---|---|
| 0.00 to 0.80 | The water heaves up in crossing swells. |
| 0.80 to 1.60 | It pours over the sill and runs down the face in a lobed sheet. |
| 1.00 to 3.40 | The fish ride the flow out and down the falls, wriggling hard against it. |
| 2.20 to 3.00 | The fluke rises, lifts towards the viewer and slaps down in a burst of spray. Dead stop of the fish at the slap. |
| 3.40 to 4.60 | The tide goes out, back up over the sill, the fish with it. |

### Mouse-over and click

- Woken: the pool ripples out from under the pointer; the fin turns and cuts across.
- Click: replay from 0.

### Light

Emissive flank lights on the fish; foam is bright white unlit material. No run-time light.

### Sound cues

- wet at the pour over the sill.
- thud at the fluke slap.
- No other cues; the sea sound belongs to the room and is frozen.

## Keep and drop

- **Keep from d9a8d1a and 92edaed:** the black and white grade, the falls down the face, the wriggling fish,
  the spray burst.
- **Drop:** regular fish shapes; anything that delays the first frame ("Still takes a little bit to load"),
  so build the grids up front and keep the first-frame cost small.

## Open questions for Robin

- The tail: at 233640 he says *"Get rid of that tail"*, then at 233653 *"Have that tail coming out at the
  top"*. Does he want the fluke to rise out of the top of the calendar (above door 8, say) instead of over door
  10's sill, or gone?
- The ocean to the horizon and the crashing-wave sound are room and sound changes, frozen this round. Confirm
  they wait.
