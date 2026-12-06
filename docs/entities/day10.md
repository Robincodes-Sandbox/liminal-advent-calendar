# Day 10: The tide

**The idea:** a storm-grey sea heaves up in the bottom long door, pours over the sill and down the calendar,
carrying silvery see-through fish that wriggle against it, with a great tail fluke rising out of the falls.

Door: 2x1, the bottom wide door (after the swap with 8 in f21ea05). Room: open sea (unchanged; Robin's
"waves going off into the distance" and "turbulent racing" are a room request). Code:
`public/js/horrors/day10.js`, d9a8d1a and 92edaed. Material ooze, presentFor 4.6, replayFrom 0.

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
