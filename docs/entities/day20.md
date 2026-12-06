# Day 20: The egg

**The idea:** a speckled egg is drawn out of the box, cracks round its waist with a glowing line and bursts,
and a green thing with five amber eyes rises out of the cup and opens two pairs of ribbed fans.

Door: 1x1. Room: warm plaster (unchanged). Code: `public/js/horrors/day20.js`, fdff464. Material bone,
presentFor 5.0, replayFrom 3.0.

## Robin's words

- No note on day 20 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

fdff464 scores 20/25. The coordinator accepted it as stiff-winged in #72.

## What must exist

### Anatomy (hard shell, plus skeletal wings)

- **Egg.** A shell (radius 0.2, height 0.56, thickness 0.013) with speckles, in three parts after the burst:
  the cup (14 rows), side shards (7 rows each), the cap (6 rows); 48 columns round. Rigid pieces; the shards
  fly and stop dead in the air.
- **Crack.** A glowing line of 60 points that crawls round the waist.
- **Creature.** Green, rising head first, with five amber eyes (one looks elsewhere).
- **Wings.** Two pairs of ribbed fans; each spar a chain of 6 points (bones with hinge limits), the membrane a
  6 by 10 grid per panel stretched between spars. The spars fold and open joint by joint, so the fans can bend
  and not only rotate stiffly (that is the "stiff-winged" note).

### Static state

The broken bottom half of the shell back in the cavity, the creature sunk inside it, one folded wing poking
over the jagged rim.

### Presentation (5.0 s)

| t (s) | beat |
|---|---|
| 0.12 | Knocks against the boards from inside. |
| 0.12 to 1.90 | Drawn out of the opening at an even, unnatural pace, growing as it comes; knocks at 1.95 and 2.30. |
| 1.90 to 2.75 | The glowing crack crawls round its waist, slowly, then all at once (jo-ha-kyu). |
| 2.75 | The top bursts into shards that fly and stop dead in the air. |
| 2.90 to 3.50 | The creature rises out of the cup head first, already facing you, eyes fixed (one elsewhere). |
| 3.30 to 4.00 | The fans open in held steps, one pair after the other, and beat out of time: lifted evenly, dropped in a cut. |
| 4.05 | Everything stops for a beat (0.36 s). |
| 4.55 | The head tips over in one cut; the eyes stay level. |

### Mouse-over and click

- Woken: the head lifts out of the cup a little and turns to the pointer; the odd eye keeps looking elsewhere.
- Click: replay from 3.0, the creature rising out of the cup.

### Light

The crack's glow is emissive; the amber eyes faintly emissive. No run-time light.

### Sound cues

- thud for each knock (three).
- crumble as the crack crawls; snap at the burst.
- creak for each fan opening step (grouped).
- thud at the dead stop; snap at the head tip.

## Keep and drop

- **Keep from fdff464:** the beat script, the crack, the frozen shards, the odd eye.
- **Improve:** the fans. Bend along their spars as they beat (curl, V4), each fan on its own clock.

## Open questions for Robin

- Should the wings stay stiff (accepted in #72) or bend along their spars?
