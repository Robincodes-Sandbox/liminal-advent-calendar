# Day 7: The fingers

**The idea:** a skeletal hand whose fingertips grow more fingers rises off a waiting-room chair, comes out of
the door and feels its way across the calendar, looking for something, then taps on the inside of the glass.

Door: 1x1. Room: waiting room (unchanged). Code: `public/js/horrors/day07.js`, 9e83269. Material bone,
presentFor 7.0, replayFrom 0.02. **r7-sys is rebuilding this day as the reference entity for the new system
(ticket #96).**

## Robin's words

All from 2026-12-05-223307, +301s to +361s, frames 223810 to 223902 (door 7 open, the hand out):

- *"really good, it needs to be creepier"*.
- *"Fingers need to grow fingers ... at the end of each fingertip, anywhere between two and four extra fingers
  ... Each finger is a random length"*.
- *"twice as big ... one and a half times bigger, more obviously a hand"*; *"Rotate it slightly so I can see"*;
  *"Look at how to build a proper bony hand"*.
- *"The fingers are good, but they're not great. It's moving too regularly ... really, really creepy ...
  feeling around ... reaching out and tapping ... getting a bit further from the window and then closer ...
  looking for something and then it flips and it looks on the other side"*.
- *"really, really ominous, creepy hand"*.

From 2026-12-06-162956 (frames 163126 and 163127, door 7 open):

- *"Seven's looking really good."*
- *"We'll have the skeleton hand coming out of the hole on the wall as well, same sort of hole that the
  little present comes out of."* *"It doesn't need to burst through it, it just needs to have a hole where
  the arms stop and show."*

## What must exist

### Anatomy (a skeletal limb, the pattern for 14, 20 and 22)

- **Forearm.** Radius and ulna, two long bones running back into the dark, rigid, one solver for the wrist's
  position and orientation.
- **The hole** (decision D66). Where the two bones stop there is a hole broken in the room's back wall,
  made as day 4's is (the room's `damage` in `calendar/interiors.js`: plaster edge, lath, the dark behind),
  0.1 door widths in radius with short cracks. It stands open from the first frame and nothing bursts. The
  bones run back through it; the rest of the arm and all of its motion are as they were. The wall is
  painted plaster, so it breaks in a ragged edge and no square pieces come off round it (day 4's papered
  wall loses whole squares), and the room's picture hangs 0.13 higher so the hole shows whole beneath it.
  `?decide=D66:alt`: no hole, the forearm starting in the air a hand's width in front of the wall, and the
  picture where it hung.
- **Carpus.** Eight small rounded bones in two rows at the wrist, fixed to each other.
- **Metacarpals.** Five, fanning from the carpus, the thumb's set lower and turned.
- **Phalanges.** Three per finger (two in the thumb), each shorter than the one before, with knobbed
  joints, the last pointed. Each joint is a hinge with limits (flexion about 0 to 100 degrees, no
  hyperextension past about 10), and the knuckle (metacarpophalangeal) also allows a little spread.
- **Grown fingers.** At each of the five fingertips, two to four extra fingers, each two or three phalanges
  of a random length, rooted at the tip joint and splaying outward so they never cross each other or their
  parent (the S17/S18 failure on 9e83269). They grow out in one ease (D122.7; in its alt in jerks, each phalanx
  scaling up in held steps).
- **Size.** About 1.5x the earlier hand (SC 1.35 in 9e83269), turned a little so the palm and fingers read as
  a hand from the front (Robin: "Rotate it slightly so I can see").
- Surfaces: old bone, a darker joint colour, a slight wet sheen at the tips.

### Static state

On the chair at the back of the box, palm down, fingers bent back up over it like a dead spider's legs, the
grown fingers shrunk to stubs.

### Presentation (7.0 s)

| t (s) | beat |
|---|---|
| 0.02 | It twitches. |
| 0.10 to 1.00 | Rises; creeps to the opening on its fingertips. |
| 1.00 to 1.60 | Comes out with its back to the viewer, turned so it reads as a hand; the stubs grow out into fingers of their own (D122.7; in jerks in its alt). |
| 1.60 to 3.20 | Searches right: reaches over the calendar face, taps along it (a tap is down fast, lifted slowly); pulls back from the window. |
| 3.20 to 3.80 | Comes at it again, closer (Robin: "further from the window and then closer"). |
| 3.80 to 4.20 | Flips over in held steps, palm out (Robin: "it flips and it looks on the other side"). |
| 4.20 to 5.60 | Searches left the same way. |
| 5.60 to 6.40 | Comes right up to the viewer, fingers splayed; taps on the inside of the glass twice, and slows there to about a third of its pace without stopping (D122.7, 7 Dec; its alt is a dead stop of 0.36 s at 6.04). The pull back keeps its time. |
| 6.40 to 7.00 | Pulled back in, the grown fingers shrinking first; lies down on the chair in one ease (D122.7; in held steps in its alt). |

Every finger feels about on its own clock, the grown ones continuously (D122.7; on held frames in its alt); no two
fingers in phase (Robin: "moving too regularly").
The hand may leave the room and grow outside it; it must not pass through the calendar front or the
folded boards.

### Mouse-over and click

- Woken: the fingers loosen a little and the hand turns towards the pointer.
- Click: replay from 0.02, the twitch, out of the static curl.

### Light

None of its own. Bone catches the room's existing light. No run-time light.

### Sound cues

- creak at the twitch.
- tick for each tap (bone on wood), grouped so it stays a few a second at most.
- snap at the flip.
- scrape as it is pulled back in.

## Checks on the hole (lab and page, 6 Dec evening, D66 chosen)

- Motion standards: 25 of 25 pass, and the same on the other side (`?decide=D66:alt`). Every figure is the
  same on both sides but one: the forearm's bend range reads 0.21 with the hole against 0.46 without,
  because the bones now start behind the wall and the stretch of them in the hole is straight. 7 snaps, 6
  cued; roughness median 0.34, 90th percentile 0.39; reversals 3.0%; one dead stop of 21 frames at 6.07 s.
- Clipping: 0 hits; with waking, 0 hits, and the static pose after waking and sleeping is the same to the
  last digit. The hole is declared (`root.userData.through`), so the bones in it are not counted as passing
  through the wall. Chains: 0 frames with a chain inside another.
- Gate (replay, hover, open all, no console errors): desk, portrait and WebGL2 with no fails and no errors.
  Frame time on the desk p50 16.8 ms, p95 25.8; portrait p50 8.5, p95 17.7; WebGL2 p50 17, p95 50, the long
  frames only while the door opens.
- Frames: `docs/rounds/r7/shots/day07/hole-before-*.jpg`, `hole-after-*.jpg` and `hole-strip.jpg`.

## Keep and drop

- **Keep from 9e83269:** the beat order (creep, search right, back and closer, flip, search left, glass taps),
  the bone layout, taps down fast and up slow.
- **Drop:** grown fingers that cross (S17/S18). Ten taps that trip the S19 cue rate; aim for six to eight.
- **Lab:** probe the five main fingers only, and treat the grown fingers as decoration for S-checks, or give
  each its own non-crossing check.

## Open questions for Robin

- For the motion checks, measure the five main fingers only (the grown fingers would be checked for
  crossing alone)?
