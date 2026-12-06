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

### Checks (6 Dec)

- Motion (tools/motion/run.mjs 10): 25 of 25 with D31. J1 0.29, J2 0.38, J3 0.7%; S15 81% with the declared
  wake (3.0 s); V2 19%, V3 0.1; every snap cued. `?decide=D31:alt`: 21 of 25 (S12, S15 59%, V1, V2 57%).
- Clip (tools/clip.mjs 10): 0 frames with hits; with `--wake` 0, static restored exactly.
- The keep-out: the bow first swept round the left and met the folded boards (pushed 0.175 at 0.6 s); the
  turn now goes round the right and is pushed on none of the 550 frames.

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
