# Day 15: The nest

**The idea:** a net of eggs on a rope dashes out of the attic, stops dead in the doorway, opens like a pot
turned out and throws guy lines onto the calendar, and the eggs all turn round to look at you.

Door: 1x1. Room: attic (unchanged). Code: `public/js/horrors/day15.js`, 90000ee. Material stalk,
presentFor 4.6, replayFrom 0.

## Robin's words

- No note on day 15 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

90000ee scores 24/25; the miss is S15 (counterpoint).

## What must exist

### Anatomy (tentacle and frond chains: a woven net)

- **Net.** Two families of threads on separate shells (5 blue one way, 5 bone the other), each thread a chain
  of 90 rings, crossing without ever touching. A hoop at the rim and a collar. The body is smooth and its back
  end late (mass).
- **Rope.** One thick chain from the net back to an iron ring in the floor of the room.
- **Guy lines.** Three thin chains that shoot from the rim and collar and stick: one to the calendar face, one
  round the door's edge, one hooking the folded boards and tugging them.
- **Eggs.** Seven amber eggs inside the inner shell, each with a horizontal slit eye; they can turn as a whole.
- Surfaces: threads matte, eggs translucent amber with a faint emissive core.

### Static state

The small net low at the back of the attic, eggs looking out, one still turned away.

### Presentation (4.6 s)

| t (s) | beat |
|---|---|
| 0.30 | The crawl starts: forward on its rope. |
| 1.69 | The dash; the rope snaps taut. |
| 2.05 | The mouth stops dead in the doorway; the back end slams in behind. Hold. |
| 2.40 to 3.00 | Opens in three held cuts, creeping between, like a pot turned out. |
| 2.72, 2.88, 3.06 | The guy lines shoot out and stick. |
| 3.34 | All eggs but one turn at once to look at you through horizontal slits. |
| 3.92 | The last egg turns. |
| settle (1.6) | The lines let go, the net closes in steps and is drawn back on its rope. |

Proposal: the opened net may come further out than the doorway and hang in front of the calendar on its guy
lines, since it is free to leave the room.

### Mouse-over and click

- Woken: the eggs follow the pointer a little, each on its own beat.
- Click: replay from 0, from the clicked form.

### Light

Faint emissive in the eggs. No run-time light.

### Sound cues

- creak at the crawl start; snap at the dash (rope taut).
- thud at the dead stop.
- tick per guy line landing (three).
- wet at the egg turn; tick at the late one.

## Keep and drop

- **Keep from 90000ee:** the whole beat script, the two thread families on separate shells.
- **Fix:** S15. Stagger accents where threads and eggs overlap on screen.

## Open questions for Robin

- Leave it in the doorway, or bring the open net out in front of the calendar?
