# Day 16: The coral

**The idea:** a stump of red coral on a dry pool floor grows branch by branch, leans out at you covered in
far too many polyps, and they all turn to face you.

Door: 1x1. Room: dry pool tiles (unchanged). Code: `public/js/horrors/day16.js`, a99e21f. Material bone,
presentFor 4.5, replayFrom 0.25.

## Robin's words

- No note on day 16 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

a99e21f scores 21/25; the misses are V1 to V4 (variety): the branches do too few kinds of action, neighbours
move alike and bend too little.

## What must exist

### Anatomy (branching)

- **Tree.** A trunk and three levels of branches (MAX_LEVEL 3), each a chain of 20 rings, forking from its
  parent, radius tapering with level. Every point timed by its thickness (mass): the trunk smooth and late,
  the thin tips leading on their own clocks.
- **Polyps.** Pale tubes with dark mouths, far too many, instanced along every branch; each can open, shut
  and turn on its own.
- **Runners.** Two thin chains along the floor: one hooks the folded boards and tugs, one climbs the dry pipe
  in the corner and grips it.
- Surfaces: red coral with a rough pitted texture; polyps pale and soft.

### Static state

A short stump with three stubs, its polyps shut but one, which watches.

### Presentation (4.5 s)

| t (s) | beat |
|---|---|
| 0.00 to 1.20 | Grows branch by branch at an even, dead speed, like a film with frames missing. |
| 0.80, 1.25 | The runners shoot out along the floor. |
| 1.20 to 1.85 | The whole tree leans out of the doorway at you, faster and faster. |
| 1.85 | Stops dead with its tips past the face of the calendar (0.45 s hold); the heavy base lands a beat after. |
| 2.00 | The polyps open in a wave up the tree. |
| 2.62 | All but one turn at once to face you. |
| 3.20 | The last turns. |
| 2.30 to 4.50 | Variety, the part that fails now: each main branch takes its own job (one reaches further, one curls its tip, one sweeps sideways, one flaps its tips, one holds), no two neighbours the same, tips bending more. |
| settle (1.6) | Runners let go, mouths shut, the tree draws back into its stump in held steps, tips first. |

### Mouse-over and click

- Woken: the watching polyp follows the pointer a little.
- Click: replay from 0.25.

### Light

None of its own. No run-time light.

### Sound cues

- tick as each runner shoots out; snap as it hooks.
- creak as the growth starts.
- thud at the stop; thud for the base landing.
- wet at the polyp wave; snap at the turn; wet at the late one.

## Keep and drop

- **Keep from a99e21f:** the growth, the lean and stop, the polyp turn with one late, the runners.
- **Fix:** V1 to V4 with per-branch jobs from the action repertoire, as day 1 deals them round its arms.

## Open questions for Robin

- None.
