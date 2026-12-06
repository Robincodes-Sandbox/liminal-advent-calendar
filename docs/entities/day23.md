# Day 23: The lure

**The idea:** a dark anglerfish curled at the back of a black hold lights its lure, follows it out in one
rush, dangles it in front of you, then strikes out of the dark with its jaw wide.

Door: 1x1. Room: black hold (unchanged). Code: `public/js/horrors/day23.js`, f051f4e. Material flesh,
presentFor 4.4, replayFrom 0.

## Robin's words

- No note on day 23 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

f051f4e scores 25/25, but only because body, jaw, fins and tail share one probe group (ticket #80).
Ungrouped it fails S15 (counterpoint) and S16 (the front part accents first). The fix is to restagger the
accents, not to regroup.

## What must exist

### Anatomy (eel/fish, shared with 8)

- **Body.** A spine of 7 points following the head along one path, with a train of kicks running down it head
  to tail (each a lunge and a glide; the tail kick 0.15 s behind the head's).
- **Jaw.** Hinged under the skull, opening wide, seven teeth; it gathers open in one jo-ha-kyu and snaps.
- **Fins.** Left and right pectorals that flutter on their own stepped clocks; a tail fin.
- **Lure.** A stalk of 6 points from the head, the lure at its tip leading the stalk (the root late by
  0.12 s), with an emissive bulb.
- **Eyes.** Two, small, with lids.
- Surfaces: dark, matte, with a faint wet sheen and a thin rim so the silhouette reads in a black room.

### Static state

The fish curled on the floor at the back, jaw shut, eyes almost closed, the lure stalk drooping in front of its
face with a faint ember in the lure.

### Presentation (4.4 s)

| t (s) | beat |
|---|---|
| 0.00 | The lure lights in one cut; its stalk lifts; the eyes are already open. |
| 0.10 to 1.60 | The lure goes ahead and the fish follows under it, edging along the floor. |
| 1.60 to 2.00 | Out of the dark in one rush past the folded boards, brushing them; stops dead in front of the door with the lure in front of you. |
| 2.00 to 2.90 | The lure turns after the pointer in stepped cuts and twitches like bait (2.16, 2.50); the jaw gathers open. |
| 2.90 | Everything stops; the light goes out (0.45 s). |
| 3.35 | The fish strikes out of the dark, jaw wide, snaps it shut on nothing. |
| 3.62 to 4.40 | A last lure twitch; it backs off, still watching. |

Counterpoint fix (#80): head and jaw accent first, then the fins, then the tail, a few frames apart, so the
front part leads every exchange.

### Mouse-over and click

- Woken: the lure brightens and turns to the pointer; the eyes open a little.
- Click: replay from 0.

### Light

The lure is the only light, and it is emissive: no run-time light. Going dark at 2.90 is the lure's emissive
to zero plus the dim hook on the room.

### Sound cues

- tick at the lure lighting.
- scrape as it brushes the boards; thud at the dead stop in front of the door.
- snap at the jaw closing.

## Keep and drop

- **Keep from f051f4e:** the beat script, the lure leading its stalk, the kick train.
- **Fix:** restagger body, jaw, fins and tail accents so S15 and S16 pass with the parts in separate groups.

## Open questions for Robin

- None.
