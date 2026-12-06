# Day 14: The neck

**The idea:** a small head with too many eyes rises out of a shaft on a long frilled neck, stares, tips its
head on its side in one cut, and hangs swaying in front of you.

Door: 1x2, tall. Room: shaft (unchanged). Code: `public/js/horrors/day14.js`, db3d453. Material flesh,
presentFor 4.8, replayFrom 0.

## Robin's words

- No note on day 14 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- 6 Dec brief: *"everything else is also ok but I really want to improve the quality and standardise across
  the board"*.

## Status

db3d453 scores 24/25; the miss is S15 (counterpoint: parts overlapping on screen should accent one at a time).

## What must exist

### Anatomy (skeletal limb: a vertebral neck)

- **Neck.** A chain of 8 control points driving about 20 vertebrae, each a short bone with a dorsal ridge
  (20 ridges now), so the neck bends only as a spine bends: limited angle between neighbours, length kept.
  One solver. The thick end runs late behind the head (mass lag).
- **Frill.** A membrane down the neck on 9 fin rays, each ray its own short spring, so the frill trails every
  turn and ripples.
- **Head.** Small (half-sizes 0.165 by 0.148 by 0.2), with 13 eyes; 6 more eyes along the neck that open late.
  Eyes are the five-part instanced eye (sclera, iris cap, slit pupil, two lids).
- Surfaces: pale flesh, darker ridges, translucent frill edge (emissive rim, no light).

### Static state

The neck folded up the back wall like a swan's, the head hanging bowed, eyes shut but one.

### Presentation (4.8 s)

| t (s) | beat |
|---|---|
| 0.00 | The head is already at the top of the cavity, every eye on the viewer. |
| 0.34 | The bowed head jerks up. |
| 0.42 | It snaps its face square to the viewer. |
| 0.40 to 1.90 | Rises out past the folded boards, the frill pressing them, the neck paying out of the shaft and lagging the head. Proposal: the neck may rise above the door and over the face of the calendar, since it is free to leave the room. |
| 1.95 | Dead stop. |
| 2.30 | Between one frame and the next the head is tipped on its side and the frill flares. |
| 2.35 | The neck eyes are open too; the head jumps again. |
| 2.40 to 3.90 | Comes down slowly, one more jolt at 3.05, to hang in front of the viewer, head on its side, swaying, frill rippling. |
| 4.20 | A blink runs round the head's eyes. |
| 4.40 | It jerks at the viewer. |

The eyes follow the pointer throughout.

### Mouse-over and click

- Woken: the lids part a little and the eyes follow the pointer.
- Click: replay from 0.

### Light

None of its own beyond a faint emissive in the eyes. No run-time light.

### Sound cues

- snap at 0.34 and 0.42 (one each).
- scrape as the frill presses the boards.
- thud at the dead stop; snap at the 2.30 cut.
- wet for the blink.

## Keep and drop

- **Keep from db3d453:** the whole beat script; the frill; the eye counts.
- **Fix:** S15. Where the head and the frill overlap on screen, let the head accent and the frill answer a few
  frames later, not on the same frame.

## Open questions for Robin

- Should the neck leave the room and rise over the calendar face, or stay framed by its tall door?
