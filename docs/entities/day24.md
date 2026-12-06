# Day 24: The last door

**The idea:** inside the box is a small door in a wall; something knocks, drags it open and flings it back, and
beyond it in black space is a vast eye ringed by three toothed wheels and wreathed in arms that pour out at you.

Door: 2x2. Room: void (the wall, the inner door's frame and the black beyond are room, interiors.js; unchanged).
Code: `public/js/horrors/day24.js`, c415091. Material flesh, presentFor 5, replayFrom 0.95.

## Robin's words

- 2026-12-05-153426: *"Oh, put a lot of effort into 24 as well and cover the old bridge tentacle."* The frame
  (153430) shows door 24 open with the old placeholder ball. Ticket #47 read the second clause as a
  transcription slip.

## Status

c415091 landed with 25/25 in the lab, built at the day 1 quality bar (ticket #47). Port onto the shared system.

## What must exist

### Anatomy (tentacle chains, rings, eye, hinged door)

- **Inner door.** A small door of the calendar's own amber planks, hinged on the left, a leaf that swings out
  towards the viewer (ajar 0.42 rad, open 1.72 rad). Rigid.
- **Eye.** One vast eye in the doorway, behind the door: shared eye with a keyhole pupil, lids that open in held
  frames.
- **Wheels.** Three toothed rings round the eye (24 teeth each), each with a pawl and a red mark; each turns on
  its own clock and its own way, and locks with its mark under its pawl.
- **Arms.** Seven tentacles of 16 points: four that pour out through the doorway (one over the sill and down the
  calendar face, one to the folded boards, one up onto the face above, one at the viewer) and three that wreathe
  the eye. Tapered, suckered, one spring and one job each, as day 1's.

### Static state

The inner door ajar, the eye closed behind it, the arms coiled round it, the wheels stopped with their marks
astray.

### Presentation (5 s)

| t (s) | beat |
|---|---|
| 0.00 to 0.40 | Something behind the inner door knocks, twice. |
| 0.40 to 0.95 | A tip comes through the crack and curls round the edge; the door is dragged open on held frames, groaning. |
| 0.95 | Flung back against the wall. Black space beyond; the vast closed eye ringed by the wheels. |
| 1.00 to 2.40 | The arms pour out through the doorway to their four targets, the wreath arms uncoiling round the eye. |
| 1.60 to 2.75 | The wheels turn, each its own way, and lock one by one with their marks under the pawls: clack, clack, CLACK (2.45, 2.60, 2.75). |
| 2.75 | Everything stops (0.3 s). |
| 3.05 to 5.00 | The eye opens in held frames, keyhole pupil, and looks at you and wherever the pointer goes; the wheels spin again; the arms reach and slap. |
| settle (1.6) | The arms slide back the way they came, the eye shuts, the door swings to, ajar. |

Proposal: the outward arms may reach well beyond the 2x2 door across the calendar face, since they are free to
leave the room.

### Mouse-over and click

- Woken: the lids part a little and the eye follows the pointer through the gap; the door gives a few degrees, a
  wheel creeps, a tip twitches.
- Click: replay from 0.95, the door flung open.

### Light

None added. The keyhole pupil may carry a faint emissive. No run-time light.

### Sound cues

- thud for each knock (two).
- creak while the door is dragged; snap when it is flung.
- tick for each wheel lock, the last loudest (strength rising).
- thud at the dead stop; wet as the eye opens; snap per arm slap (grouped).

## Keep and drop

- **Keep:** all of c415091.

## Open questions for Robin

- "Cover the old bridge tentacle": #47 read it as a transcription slip. Did he mean something specific (an old
  tentacle to hide or replace)?
