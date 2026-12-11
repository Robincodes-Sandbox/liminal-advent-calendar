# Day 16: the coral

Round 13 plan (r13-d16, 11 Dec 2026). Round 12's module (`horrors/day16-coral.js`) is a small red tree that stays
in its room; it becomes the alt of D163. This file is the list the round 13 module (`horrors/day16-fan.js`) is built
from.

## What Robin said, and the readings that are mine

- Round 13: days 14 to 17 to the standard of 1 to 13 in form, staging and motion. The coordinator's note on this
  day: a toy in a box; rebuild the body so it is coral, stage it so the growth comes out through the opening and
  spreads over the face of the calendar at a size that owns part of it, as day 13 does, gripping what it grows over,
  then goes home the way it came; take the habit from real corals; make one thing wrong.
- Robin, 6 Dec, entity rebuild: horrors may "move out of the room to grow i.e. floating in front of the calendar so
  they're not limited by size".
- Robin, 5 Dec: "bubbling mass grows way too linearly". My reading: growth here comes in surges at the tips with
  stalls between, never one ramp.
- My reading of "make one thing wrong": it is a coral in every part, and it watches. Every polyp turns its crown to
  the viewer at once, and one low on the trunk has an eye (D161, kept from round 12, one eye only). Nothing else is
  borrowed from an animal.
- My reading of "gripping what it grows over": three branches end in flattened pads that press on the calendar's
  face between the doors, and the fan clenches on them before it blooms; the boards of its own door are tugged by a
  runner as in round 12.

Robin's words, 11 Dec, typed, about all four round 13 builds after watching them live (day 16 included), as relayed by the coordinator: "these are really good." Then: "I don't think we need that many more iterations ... Yeah, I'm liking it." He named one fault, on day 14 only: it clips through itself. The coordinator's instruction from that: the sea fan's direction is approved, no further form redesign; check for parts passing through each other or the calendar, fix, run the checks, save frames, land, report.

## Anatomy, with sources

Read 11 Dec 2026 (Wikipedia; paraphrased here, not quoted):

- **Staghorn habit** (Wikipedia, "Staghorn coral", "Acropora"): cylindrical branches a few centimetres thick that
  fork like antlers; colonies reach two metres; polyps about 2 mm across; growth is fast at the tips; broken
  fragments reattach and grow. Used for: branch thickness and taper, forking at a wide angle then curving back
  parallel to the parent, blunt pale growing tips.
- **Sea fan habit** (Wikipedia, "Alcyonacea"): gorgonian colonies are erect, flattened and branching, like a fan,
  set across the current, several feet across and a few inches thick, on a flexible skeleton; each polyp has eight
  tentacles. Used for: the whole colony lying in one plane (here parallel to the calendar's face, so the camera sees
  it broadside), its flex, and eight tentacles a crown.
- **Corallites** (Wikipedia, "Corallite"): the corallite is the skeletal cup a polyp sits in; in branching corals
  axial corallites sit at the branch tips and radial corallites on the sides; most are under 3 mm; the skeleton
  between cups is the coenosteum. Used for: a cup at every polyp site, rows of radial cups on every branch, one
  larger axial cup and polyp at every tip.
- **Polyps** (Wikipedia, "Coral"): a column with a mouth in the middle of the oral disc, ringed by tentacles;
  octocorals have eight feathered tentacles; most corals keep them drawn in by day and out at night; longitudinal
  muscle draws the tentacles in and circular muscle pushes them out; colonies grow by budding. Used for: crowns that
  are shut and sunk in their cups until the bloom, open by spreading from a bunched bud, and shut by drawing in and
  down; new cups budding in behind a growing tip.

The mix of a stony staghorn's thickness with a sea fan's flat, flexible habit and eight-tentacled polyps is mine; no
real coral is both.

## What must exist

| Piece | What it is | System part |
|---|---|---|
| Holdfast and trunk | A spreading foot on the tiles at the back right of the room, a trunk about 0.075 thick that arches up and out through the mouth of the opening to a hub about 0.3 in front of the face | `strands.js` (the "mains" set), explicit curve through the opening, `kit.keepOutChain`, round 12's `clearStack` and `funnel` |
| Primaries | Six branches from the hub and the leader, 0.9 to 1.5 long, about 0.045 thick at the fork, fanned in a plane parallel to the face and 0.12 to 0.3 in front of it, towards the middle of the calendar | `strands.js`, shape integrated once a frame from curvature (in the fan and out of it) |
| Secondaries and twigs | About 16 secondaries (0.3 to 0.6) and about 36 twigs (0.1 to 0.22), forking at 45 to 60 degrees and curving back parallel | `strands.js` (two more sets) |
| Stubs | Three short branches low on the trunk, inside the room | same sets |
| Corallites | About 650 radial cups (tilted towards the tip, a dark calyx) over the side of every branch that faces the viewer, an axial cup at every tip | one instanced mesh, `materials.js` bone with the `under` colour for the calyx |
| Polyps | About 260 crowns: column, oral disc, ink mouth, eight tentacles; shut they are a bud sunk in the cup; each turns on its own spring | one instanced mesh, `spring.js` |
| Watcher | One larger polyp on the trunk where it leaves the door, an eye in its mouth | `eye.js` (D161) |
| Grip pads | Three branch tips flattened on the face between doors, clear of open neighbours | `kit.neighbours()`, `kit.face()`, `kit.keepOut` with press |
| Runners | One along the floor to the folded boards (tugs them), one up the pipe | kept from round 12 |

Colour: red branches (`PALETTE.red`, dots print, rim), pale tips (bone), bone crowns with ink mouths, amber only in
the eye. No textures. The resting grey is the kit's.

## Static form

A stump: the trunk's first part (inside the room, top below z -0.1), the three stubs, their cups, every crown shut,
the watcher's eye open and on the viewer. A pure function of settle 1; the same after a reload. Round 12's stump was
smaller; this one is about 0.5 tall so it reads in the cell.

## The route out and the size

Growth is the route: a part exists only where it has grown. The trunk grows through the mouth (the curve is inside
the opening's prism until z 0, then the hub), the fan grows from the hub over the face. Fully grown the fan is about
2.9 across and 2.3 high in door units (the opening is 1), aimed from the door towards the middle of the calendar
(straight up in the lab), scaled down by `stage.fitView` and `stage.maxScale` where the view is tighter (portrait).
D164's alt is about 60% of that. Going home is growth reversed: crowns shut, twigs draw in, then secondaries,
primaries, and the trunk down to the stump.

## Beat script (present about 5.4 s, replay from 0.25 s)

| t | Beat | Cue |
|---|---|---|
| 0 | the stump stirs: stubs flex, the eye looks round the room | |
| 0.15 to 1.0 | the trunk grows out of the door in three surges, cups budding behind the tip; the runners shoot out and catch the pipe and the boards | creak; tick, snap twice |
| 0.9 to 2.5 | the fan spreads over the face, each branch in two or three surges of its own, tips wagging as they search; parents before children; the three grip tips come down on the face | ticks as tips fork, snap at each grip |
| 2.5 to 2.85 | clench (anticipation): every primary curls in toward the face and the hub, the grips press, the boards are tugged | creak |
| 2.85 to 3.05 | the big move: the fan flares open and lunges off the face toward the viewer while the two outer grips hold and the middle one lets go (it could not hold without passing through its neighbour) | thud |
| 3.0 to 3.6 | bloom: the crowns open in a wave from the hub to the tips | wet, twice |
| 3.75 | every crown turns to the viewer; the watcher last (4.1), lid wide | snap; wet |
| 3.1 to 5.4 | primaries carry on with their own jobs on their own clocks (reach, curl, flap, sweep, fetch, withdraw: round 12's repertoire); twigs flap after their branch | swish on a fast tip |
| settle 1.6 s | crowns shut tips first, the fan draws in tips first, the trunk backs into the room | snap, wet |

Nothing stops dead (D122.16): surges overlap between branches so some tip is always extending, and jobs run through
the thud. D122.16 alt puts the held steps and the freeze back.

- **Hover (woken)**: the eye follows the pointer and opens wider; the stubs lean toward it; the stubs' crowns part.
- **Click replay**: from the clicked form (the stump), 0.25 s in.
- **Light**: none added.
- **Sound**: the kit's cues only, at most 7 a second through round 12's limiter. Checked from the cue log, not by ear.

## Decisions

- D160 (kept): the entity-system coral; alt the 5 Dec module.
- D161 (kept): the watcher's eye; alt a dark mouth.
- D162 (round 12 module only): its size out of the door.
- D163 (new): the round 13 body and staging (`day16-fan.js`); alt round 12's small tree (`day16-coral.js`).
- D164 (new): the fan owns about 2.3 by 2.5 times its own door (read from desk frames at SIZE 1.5, not measured); alt about 60% of that.
- D165 (new): crowns of eight tentacles in corallite cups; alt bare branches with plain tubes and dark mouths.
- D122.16: no freezes; alt the held steps and the stop.

## Kept from round 12, and rebuilt

Kept: the beat script, the job repertoire and its dealing round the fan, curvature-integrated branches, a spring per
polyp for the turn, the watcher and its eye, the runners and the jars' rattle, `clearStack`, `funnel`, the cue
limiter, the parts list for the lab. Rebuilt: the skeleton (habit, thickness, three orders of branching), the
surface (cups), the polyps (crowns), growth (surges at the tips), the staging (out over the face, grips, the clench
and bloom as the big move), the static stump's size. Each branch is integrated once a frame (round 12 re-integrated
it for every row).

Budget: about 110k triangles, 9 draws plus the eye's.
