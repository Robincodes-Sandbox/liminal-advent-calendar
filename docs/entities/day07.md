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

## Round 11 checks (7 Dec, D122.7 chosen)

Before is the alt (`?decide=D122.7:alt`), after is D122.7 with f9bfa04; figures from the motion lab
(`tools/motion/out/day07/before-r11-alt` and `after-r11b`; `after-r11` is D122.7 before f9bfa04).

- Longest run of frames where the largest step of any part is under 0.0005: 22 frames from 6.05 s before (the
  freeze at the glass; the lab's dead stop, 21 frames at 6.07 s), 2 frames after (at 0.02 s, the first frames).
  No still run in the settle either way.
- Largest change of step between frames: in the performance 0.196 at 1.07 s before and after (the thumb as the
  hand comes out, untouched). In the settle 0.298 at 7.50 s before and 0.313 at 7.53 s after: the ring's
  fingertip leaving the face for the lip in one frame (see below).
- Standards: 25 of 25 before and after. J1 roughness 0.34 either way, J2 0.39 to 0.38, J3 3.0% either way,
  S22 cued snaps 6 of 7 to 7 of 8, S23 8 cues in the busiest second either way (0.35 s, the taps). Snaps after
  at 0.63, 0.78, 1.07, 3.03, 3.97, 4.13, 5.68 and 6.98 s.
- The first after run (`after-r11`) failed two: J1 0.36 and S22 6 of 9. Its two new snaps were not new
  motion: the ring at 4.57 s and the index at 6.98 s moved the same pixels a frame as in the alt (11.8 and
  14.2). The lab calls a move a snap when it is six times the part's usual step, and the usual step fell when
  the freeze went (the frozen frames were left out of it, the slow frames that replace them count: ring 2.12
  to 1.96 px, index 2.49 to 2.23). f9bfa04 answers each: the pull-back's "all at once" at 6.98 s is a quick
  move cued only by a scrape, which the lab does not count, so it now has a jerk on its frame; the ring's
  smooth sweep from 4.26 s is a tenth slower (0.55 s; the slow drift after it starts 0.05 s later and ends when it
  did), so its fastest frame is under the threshold. Without the ring's snap J1 is back to 0.34.
- Still glitchy, in the alt as well: in the settle each fingertip that was lying on the face outside the
  opening jumps to the lip in one frame (ring 0.35 at 7.52 s, index 0.31 at 7.55 s, little 0.15 at 7.72 s,
  middle 0.27 at 7.80 s), then drops behind the face a few frames later. The wrist is already in the box, so
  `rest` no longer holds a joint on the face, and once the spring draws the tip behind the face plane
  `kit.keepOut` puts it inside the opening's outline at once. The alt does the same with more of them (the
  middle tip flicks between face and lip three times from 7.30 to 7.50 s). Not changed in round 11.
- Clipping: 0 hits in 591 frames; with waking, 0 hits in 1024 and the static form restored exactly
  (difference 0).
- Gate (replay, hover, open all, no console errors): desk, portrait and WebGL2 with no fails and no errors.
  Frame time p50 and p95 (after-r11b): desk 8.4 and 16.8 ms, portrait 8.4 and 16.9, WebGL2 16.6 and 50.
  Waking (`tools/wake.mjs`): no fails, no clock restarts.
- Sound: the second tap on the glass ticks 0.31 s sooner (6.53 to 6.22 s), as the tap no longer waits out the
  freeze; the settle scrapes once at 7.02 s instead of eight times from 7.12 to 7.22 s; and a jerk is new at
  6.98 s, on the pull-back. Nobody has listened.
- Frames judged from: `docs/rounds/r11/shots/day07/desk-slow-and-pull-back-after.jpg` (desk at 5.7, 6.3, 6.9 and
  7.5 s, then the static form).

## Keep and drop

- **Keep from 9e83269:** the beat order (creep, search right, back and closer, flip, search left, glass taps),
  the bone layout, taps down fast and up slow.
- **Drop:** grown fingers that cross (S17/S18). Ten taps that trip the S19 cue rate; aim for six to eight.
- **Lab:** probe the five main fingers only, and treat the grown fingers as decoration for S-checks, or give
  each its own non-crossing check.

## Open questions for Robin

- For the motion checks, measure the five main fingers only (the grown fingers would be checked for
  crossing alone)?
