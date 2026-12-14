# Day 20, The hatchling

14 December. Robin wanted the creature inside the egg rebuilt to the standard of days 14 to 17.
The egg now opens onto a hooked bone mask, a long breast and one pair of membranous wings.
`day20-mask.js` plays for 8.5 s. `day20-shell.js` supplies both hatchlings with the same shell.

Three knocks start the egg rocking. Six chips spin out before the cap lifts off at 2.35 s. Each loss
raises the pitch. The left wrist comes up first, the right follows. Each has a thumb hook and five
jointed rays. A fold travels from wrist to tip in 0.17 s. Skin pinned to the rays bows between them
and runs back along the arm to the shoulder. The wrinkles slacken as the fingers open, informed by
[Cheney and colleagues on membrane architecture](https://pmc.ncbi.nlm.nih.gov/articles/PMC4424667/).
The third eye opens before the hands cup forwards. The second spread cracks like wet leather.

The mask sinks into the broken cup. Hover raises it and opens the eyes. Replay from 2.48 s leaves
the cap and chips off. `D209:alt` selects the green hatchling, `D200:alt` the 5 December egg.

## Earlier design, The egg

**The idea:** a speckled egg is drawn out of the box, cracks round its waist with a glowing line and bursts,
and a green thing with five amber eyes rises out of the cup and opens two pairs of ribbed fans.

Door: 1x1. Room: warm plaster (unchanged). Code: `public/js/horrors/day20.js`, fdff464. Material bone,
presentFor 5.0, replayFrom 3.0.

## Robin's words

- No note on day 20 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

fdff464 scores 20/25. The coordinator accepted it as stiff-winged in #72.

## What must exist

Round 13 plan (agent r13-d20, 14 Dec). New module `public/js/horrors/day20-hatch.js` on the entity system,
`day20.js` the entry; the 5 Dec module kept untouched as `day20-kit.js` behind D200. Pattern: `day17-squid.js`.
Units below are egg units (the egg's own frame, origin its centre, +y up its axis), times the size S.

Sources: none read at source yet (the cap was lowered to 30% before the research step). What follows is from
general knowledge and is labelled so; nothing here is quoted. To check if a later run has budget: a bird's egg has a
blunt end holding the air cell, two shell membranes under the calcified shell, and a hatching chick pips and then cuts
round the blunt end with its egg tooth so the cap comes off; an insect's wings come out small and crumpled and are
pumped open through their veins.

### Anatomy

| Piece | System part | Notes |
|---|---|---|
| Shell: cup, cap, six chips of the girdle band | `rig.solid` on one bone each, one rig, `bone` material | Egg R 0.2, H 0.56, blunt end up, r = R sin(phi)(1 - 0.14 cos(phi)). 48 columns. Crack line at v about 0.60, cap line at about 0.70, both jagged on the grid so the closed egg is whole. Each piece: outer face, inner face 0.012 in, rim strips; `under` pale on the inner face. Speckles painted from the bind position |
| Shell membrane | part of the cup's geometry | A pale lining standing 0.01 to 0.035 proud of the broken edge, inside the shell's inner radius, so no chip touches it |
| Body and neck | `rig.rod`, 7 points, `wet` material, second rig | Anchored in the cup's floor (y -0.2), stretches as it rises; girth 1/sqrt(stretch). Kept inside the mouth's inner radius less its own where it passes the rim |
| Head and jaw | two `rig.solid`s on a head and a jaw bone | Lathed cranium, hooked beak with an egg tooth, lower jaw hinged under it and opening down only |
| Five eyes | `makeEyes(kit, 5)` (eye.js, two draws) | Two large at the sides of the face, three smaller up the crown; one of them looks somewhere else (D203) |
| Four wings | per wing: arm `rig.rod`, 3 rib rods (upper pair) or 2 (lower), a `rig.blade` panel between each two neighbours | Grown from stubs (pump 0..1 sets length, girth, fan angle and uncurl) |

Nothing passes through itself, by construction:
- every rib of a wing lies in the wing's plane (normal = the body's forward) and bends only out of that plane, so
  two ribs can only meet where their in-plane lines meet; ribs are rooted at spaced points along the arm with fan
  angles growing towards the shoulder, so those lines diverge. Where they join the arm is the collar for `tools/chains.mjs`;
- the four wings have separate sectors (upper arm +58 degrees, ribs to +10; lower arm -8, ribs to -36) and the lower
  shoulders sit below the upper, so the wings' in-plane shadows never overlap;
- the lowest rib clears the cup's rim because the body rises until the lower shoulders are 0.14 above it; wings and
  size are both multiplied by how far out of the door it is (`hang`), so in the doorway it is a cup with stubs;
- chips and cap leave outwards and fall; the cap rides up clear of the head before it tips off.
`root.userData.chains()` gives arms and ribs; `root.userData.parts` shell, cap, body, head, four wings.

### Static state

The cup lying a little tilted on the room's floor (its lowest point found from the profile, so it rests on the floor,
not in it), the thing sunk in it with the top of its head and the two large eyes over the rim, wings as stubs inside
the cup except the upper right, part grown (pump 0.2), its arm poking up through the mouth. Pure function of
settle 1; eyes not aimed at the live camera in the static call (day 17's lesson).

### Route out and size

`stage.route` from the floor of the room out through the mouth at room size (S0 1.0), then grows by `hang` to
`min(SBIG, stage.maxScale(OUT, 0.95)) * stage.fitView(OUT, 0.95)`, SBIG 2.0 (D201; alt 1.3), the ball centred at
the shoulders; OUT from `stage.toward` and `stage.safe`. Brushes the folded boards on the way (kit.keepOut with press).
Every channel is blended to its static value by K = max(settle, fromStatic), and position only through the route's
parameter, so a replay never takes a straight line through the face.

### Presentation (8.2 s; replayFrom 3.2, chips and cap hidden on a replay)

| t | What | Cue |
|---|---|---|
| 0.04 | knock from inside, the egg rocks on the floor | thud; room touched |
| 0.1 to 1.55 | drawn out along the route past the folded boards, rocking; grows 0.8 to 1.8 | creak; scrape at the boards |
| 1.0, 1.35 | two knocks, the egg jolts in the air | thud |
| 1.55 to 2.23 | six chips of the girdle pop out one after another, faster each time, and fall; each one jolts the egg | crumble, then ticks |
| 2.35 | the cap is struck off and thrown clear to the left under gravity; the head comes up (rise -1 to 0.35 in 0.22 s, then to 1 by 3.4), the rise arriving late up the neck | snap |
| 2.5 | eyes open | wet |
| 2.9 to 4.55 | wings pumped open, each on its own clock (upper left 2.9, upper right 3.05, lower right 3.45, lower left 3.75), uncurling from hooks; the two upper wings lock out with a snap (3.9, 4.25) | creak, snap |
| 3.5 to 6.3 | hangs with each wing doing its own thing: upper left flaps, upper right sweeps in its plane, lower left curls and uncurls, lower right reaches and draws in; ribs lag the arm; head on the viewer, tipping over at 4.7 | tick |
| 5.9 | the one big move (D202): the whole thing lunges at the viewer, wings thrown forward one after another, beak open | snap |
| 6.3 to 7.4 | wings let down to stubs one after another, body sinks to the static level | wet |
| 7.0 to 8.1 | shrinks and goes home along the route | scrape; thud and room touch at 8.05 |

No freeze, hold or dead stop (D122.20): bob, breathing and beating run on real time; shards fall out of view and
never stop in the air. Alt: the clock stops 0.35 s before the lunge.

### Mouse-over and click

Hover: the head lifts a little out of the cup and turns to the pointer (kit.follow), pupils open; the odd eye keeps
looking elsewhere. Click: replay from 4.3 out of the static form.

### Light

None at run time. The crack does not glow (the 5 Dec glowing line is dropped: realism of form).

### Sound cues

thud (knocks, landing), crumble and tick (chips), snap (cap, lunge), creak (wings, draw out), wet (eyes, sinking),
scrape (boards). At most 7 a second.

### Decision keys

D200 the hatchling module (alt: 5 Dec module). D201 size out of the room 2.0 (alt 1.3). D202 the lunge (alt none).
D203 five eyes, one astray (alt: the two large ones only). D122.20 no hold (alt: 0.35 s hold before the lunge).

## Keep and drop

Kept: the idea (egg drawn out, cracks round the waist, a green thing with five amber eyes and two pairs of ribbed
fans), the static idea, the knocks. Rebuilt: everything else. Dropped: `M.freeze` dead stop, shards stopping in the
air, the glowing crack, stiff straight spars.

## Open questions for Robin

- Should the wings stay stiff (accepted in #72) or bend along their spars?
