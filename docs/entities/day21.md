# Day 21: The choir

**The idea:** a rose window of small red hoods rises out of a drowned cathedral, three rings of them turning
like the wheels of a lock and singing in waves, round a conductor whose too-long neck lurches out to stare.

Door: 1x1. Room: drowned cathedral (unchanged). Code: `public/js/horrors/day21.js`, fb978ff. Material metal,
presentFor 4.4, replayFrom 0.35.

## Robin's words

- No note on day 21 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

fb978ff scores 25/25. Port onto the shared system; no redesign.

## What must exist

### Anatomy (hard rings, plus a skeletal neck)

- **Rings.** Three rings of hoods: 12 at radius 0.66, 9 at 0.44, 6 at 0.24, each ring turning on its own and
  clicking round a notch (half a hood's spacing) at a time. Each hood faces out, tip pointing away from the
  centre.
- **Hoods.** Red cloth shells that part to show a featureless dark face with a round mouth that opens on an
  amber glow.
- **Sound rings.** Rings of light spreading from the middle as they sing (6 waves), emissive, flat.
- **Conductor.** A head with one slit eye under a hood, on a neck with six joints (too many), gathering out of
  the middle and lurching; its thick end runs late behind the head.

### Static state

The rose shrunk back into the cavity, every hood drawn shut and bowed, the conductor's head bowed in the
middle with its eye shut.

### Presentation (4.4 s)

| t (s) | beat |
|---|---|
| 0.45 to 0.90 | The rose rises out of the drowned dark at an even speed and heaves; each ring follows the one inside it (lag 0.3, 0.2, 0.1). |
| 1.60 to 3.70 | The rings wind like a lock: each surges round in turn and clicks a notch on (inner first at 1.6). |
| 1.75 | The hoods part; the mouths open on amber and sing in a wave round each ring; rings of light spread. |
| 1.75 to 2.95 | The conductor's neck gathers out of the middle (jo-ha-kyu). |
| 2.95 | The last clicks line the rings up; every mouth shuts; everything stops dead (0.45 s). |
| 3.40 | The neck lurches out; its hood falls open on one slit eye that finds you; every face turns to stare where it stares. |

Proposal: the rose may grow larger than the door when it rises, since it is free to leave the room.

### Mouse-over and click

- Woken: the conductor's head lifts a little and its eye opens a crack on the pointer; the nearest hoods turn.
- Click: replay from 0.35.

### Light

The amber mouths and the sound rings are emissive. No run-time light.

### Sound cues

- tick per click of a ring (grouped so it stays a few a second).
- creak as the neck gathers; thud at the dead stop; snap at the lurch.

## Keep and drop

- **Keep:** all of fb978ff.

## Open questions for Robin

- Should the rose grow beyond the door when it rises?
