# Day 22: The fold beast

**The idea:** a folded paper packet is pulled out of a maroon office and unfolds, joint by joint, into a paper
beast that rears at you and is caught short on a cord, straining.

Door: 1x1. Room: maroon office (unchanged). Code: `public/js/horrors/day22.js`, 0efc810. Material panel,
presentFor 4.6, replayFrom 0.

## Robin's words

- No note on day 22 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

0efc810 scores 23/25. The worst miss is V2 at 43% (neighbouring limbs doing the same kind of action at once;
the target is 35% or less).

## What must exist

### Anatomy (skeletal limbs built from folds, plus a hard surface)

- **Packet.** A square sheet folded into a packet; four corners that snap open one at a time.
- **Beast.** Paper, white outside and sea-dark blue on the reverse. A spine of fold segments, a head with a jaw
  that opens on the dark reverse, two forelegs and two hind legs, a tail. Every limb is a chain of rigid flat
  panels joined at crease hinges (the skeletal-limb pattern, with creases as joints and hard angle limits);
  it unfolds from the spine outwards, each limb from its tip in, growing as it goes.
- **Eyes.** Three ink eyes a side, printed on the paper, with a flat ink pupil that can move.
- **Cord.** A paper cord (9 points) from the neck back into the door to an iron ring on the floor.

### Static state

The packet folded shut, leaning against the back of the cavity, the cord running to the ring.

### Presentation (4.6 s)

| t (s) | beat |
|---|---|
| 0.00 to 0.50 | The packet creeps up to the lip, shoved by the boards as they fold. |
| 0.50 to 0.85 | Pulled out; stops dead in the air and hangs dead still. |
| 1.10, 1.17, 1.27, 1.35 | The corners snap open one at a time. |
| 1.45 to 2.20 | The body unfolds from the spine outwards, then each limb from its tip in, growing. |
| 2.20 | The head turns to you and stays there whatever the body does. |
| 2.20 to 3.19 | Stretches chest down with its tail curling up, then rears at you. |
| 3.19 | Caught: the cord goes taut, yanks it back and jerks the ring up. |
| 3.20 to 4.60 | It strains: neck drawn too long, jaw open on the dark reverse, one foreleg reaching out, the other curled tight, tail wrapping round. |
| settle (1.6) | Folds back in tip first, corners shut, the cord reels the packet back in. |

V2 fix: give each limb its own job in the strain (reach, curl, wrap, scrabble) and during the unfold (one
limb holds while its neighbour unfolds), so neighbours are not doing the same thing at once.

### Mouse-over and click

- Woken: the packet's lid lifts a crack and the jaw shows (r6 code cues creak and snap on these).
- Click: replay from 0.

### Light

None. Paper catches the room's light. No run-time light.

### Sound cues

- scrape as the boards shove it.
- snap for the dead stop; tick for each corner (four, grouped); creak for the unfold.
- snap at the cord going taut; creak while it strains.

## Keep and drop

- **Keep from 0efc810:** the beat script, the paper look, the cord catch.
- **Fix:** V2 (see above).

## Open questions for Robin

- None.
