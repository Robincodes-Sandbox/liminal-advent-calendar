# Day 19: The drip

**The idea:** tar hangs from the ceiling of a tall white-tiled box and drips in long stretching strands;
everything stops, an eye opens in the biggest drop, and it plunges all the way to the floor.

Door: 1x2, tall. Room: white tiles (unchanged). Code: `public/js/horrors/day19.js`, 5dd04cf. Material ooze,
presentFor 4.6, replayFrom 0.2.

## Robin's words

- No note on day 19 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

5dd04cf scores 24/26. The coordinator accepted it in #72.

## What must exist

### Anatomy (soft body and fluid strands)

- **Mass.** A black tar mass on the ceiling of the box (a few metaball lobes), glossy, that swells in three
  pulses.
- **Strands.** Several long strands (22 rings each) sagging out of the mass, each with a drop on the end. A
  strand stretches slowly and then faster (the tip ahead of the thick end), thins at its neck until it lets
  go; the drop falls under gravity (6.5 units/s²) and splats; the strand snaps back up and starts again.
  Volume is kept: as a strand stretches it thins.
- **The long strand.** The thickest, down the middle, with the eye in its drop.
- **Splats.** Flattened drops on the floor that spread and stay.
- **Eye.** The shared eye in the big drop, under a film of tar.
- Surfaces: tar black, very glossy, a sharp specular and a thin rim so it reads against the dark; day 2's
  refraction is not wanted here (tar is opaque).

### Static state

A hanging stalactite of tar with a drop on its tip, the eye in the drop shut.

### Presentation (4.6 s)

| t (s) | beat |
|---|---|
| 0.20 to 1.20 | The mass swells in three pulses; the strands sag out. |
| 0.40 to 2.20 | Strands stretch and break in turn, drops falling and splatting; one strand swings over and leans on the folded boards. The thick strand comes down the middle on a slow gather. |
| 2.20 | Everything stops dead, drops in the air included (0.32 s). |
| 2.52 | The eye opens in the big drop and finds you. |
| 2.85 to 3.00 | The long strand plunges to the floor and lands. Hold. |
| 3.00 to 4.60 | Climbs back up; the eye follows the pointer. |

Proposal: in the tall door, the long strand could run out over the sill and down the calendar face below,
as day 2 does, since it is free to leave the room.

### Mouse-over and click

- Woken: the drop sags a little and the eye opens a crack and looks at the pointer.
- Click: replay from 0.2.

### Light

None. No run-time light.

### Sound cues

- wet for each pulse (three).
- snap at each break (a few a second at most), wet at each splat (grouped).
- thud at the dead stop; wet at the landing of the long strand.

## Keep and drop

- **Keep from 5dd04cf:** the stretch-and-break cycle, the frozen drops at the dead stop, the plunge.

## Open questions for Robin

- Should the long strand run out of the door and down the calendar, or stay inside the tall box?
