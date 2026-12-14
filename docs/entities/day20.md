# Day 20, The brood

Door: 1x1, bottom left. Room: warm plaster (unchanged, frozen). Entry `public/js/horrors/day20.js`; the round 14
build is `public/js/horrors/day20-brood.js`, with the shell from `day20-shell.js` (kept as it is).

**The idea (kept):** a speckled egg is knocked from inside, chipped round its girdle and loses its cap.
**What comes out (new, round 14):** a naked hatchling that plainly never fitted in the shell. Its head flops out
over the rim, too heavy for its neck, and its weight pulls the cup over; then it keeps coming, neck and more neck,
a ribbed chest with two stub wings stuck to it, a pot belly of gut in thin skin, until three doors of wet animal
hang head down from a shell the size of a fist, held only by its toes hooked over the rim. Once it throws its head
up at the viewer and gapes: there is an eye in its throat.

## Robin's words

- 14 Dec, of the round 13 hatchling: *"20 still looks like old egg"*, then *"yeah that egg is super weak. refer to
  14-17 they're very high quality"*.
- 14 Dec, of Codex's doors 19 to 23: *"hmm they're not great ... they need to be much higher quality and match the
  unnerving, liminal aesthetic of the others"*; to be made *"high quality, please, just like 14 to 17"*.
- The round 14 brief (the coordinator's reading of those words, not Robin's own): keep the hatch, replace what comes
  out; a hatchling, not a small adult; "three doors of wet folded animal out of a shell the size of a fist"; wings,
  if any, a bat's or pterosaur's arm and hand with skin between, folded and wet, opened once and unevenly; no horns,
  no ears, no mask, no pink.

## What must exist (round 14, agent r14-d20, 14 Dec)

Readings that are mine, not Robin's: that the animal hangs from the shell instead of standing out of it; that its
eyes are sealed and the only open eye is the one in its throat; the colours ("no pink" read as a dark liver-brown
mouth); the toes hooked over the rim, the organs showing through the belly, the crop, the slow swing of the egg
through the knocks; every figure below. This section was brought into line with what is built on 14 Dec, after the
build; where the first plan differed, the build is what is written here.

### Sources (read 14 Dec)

- Altricial young, [Precociality and altriciality](https://en.wikipedia.org/wiki/Precociality_and_altriciality):
  "newly hatched or born young are relatively immobile, lack hair or down, are not able to obtain food on their own";
  "closed eyes are common, though not ubiquitous."
- Gape and flanges, [Beak, "Gape"](https://en.wikipedia.org/wiki/Beak#Gape): "Gapes of juvenile altricial birds are
  often brightly coloured"; "When born, the chick's gape flanges are fleshy."
- Egg tooth, [Beak, "Egg tooth"](https://en.wikipedia.org/wiki/Beak#Egg_tooth): "Full-term chicks of most bird
  species have a small sharp, calcified projection on their beak", "which they use to chip their way out of their egg."
- Wing skin, [Patagium](https://en.wikipedia.org/wiki/Patagium), bats: "Dactylopatagium: the portion found within the
  digits."; "Plagiopatagium: the portion found between the last digit and the hindlimbs."
- Not found at a source and so from general knowledge, labelled as such: the pot belly, the head large for the body,
  the dark eyeballs showing through the sealed lids, the dotted feather tracts under the skin of the back, the head
  thrown up on a wobbling neck to beg and dropped again. The Wikipedia page "Pipping" is a disambiguation and gave
  nothing on how the cap is cut.

### Anatomy (the thing's own units, times its size C; the shell's are egg units times S)

| Piece | System part | Notes |
|---|---|---|
| Shell: cup, cap, six chips | `makeShell` (`day20-shell.js`), unchanged | Egg R 0.2, H 0.56. Stays small: S 0.9 in the room, at most 1.4 out front |
| Spine: tail, hips, chest, neck | one `rig.rod`, 22 bones, `wet` skin | 2.0 long, 1.9 of it ever out of the cup. Radius: tail 0.03, hips 0.135, chest 0.128 to 0.105, neck 0.05 down to 0.037. Hips and chest 22% wider than deep. Paid out of the cup's mouth by arc length; inside the cup it is bunched and no wider than the mouth, and it fills over the first 0.3 past the rim. The tail never leaves |
| Neck and crop | the rod's own radius, `rig.solid` on its bones | A plain tapering tube with no rings, thin under the skull and widening to the shoulders, hung in an S when limp. A crop low on the front, to one side; folds of loose skin down the throat; vertebrae show only along the back of the bend at its base |
| Backbone, ribs, breastbone | `rig.solid` on the rod's bones | A knob per vertebra on the back; six ribs a side as ridges under the skin, slanted to the tail; a keel between them; a ball at each shoulder |
| Pot belly | `rig.solid` on a belly bone | One taut pear 0.175 by 0.255 hung off the front of the hips, heavy at the end that hangs lowest, with a navel slit. No lobes. The liver (two lobes) and the yolk sac are flat dark patches painted under the skin, with the vessels over them |
| Legs, two | per leg a jointed `rig.rod` of three bones (thigh 0.16, shank 0.21, tarsus 0.15) | From each foot on the rim the tarsus stands out of the cup's mouth to a swollen hock; shank and thigh fold from there to a hip at 0.22 of the spine, the knee out to its own side and behind (two-bone IK). Shown once the hips are out. The hocks stand wider while the rump passes between them, and a knee turns away from the belly as the bag swings near |
| Feet | `rig.solid` on two foot bones | Three toes of each hooked over the cup's rim with a claw down the outside, and a pad at the ankle: all that holds it |
| What it drags | two `rig.rod`s | A strap of the shell's wet membrane stuck down the rump, to one side; a strand of yolk from just inside the cup's mouth to the navel |
| Head | `rig.solid` lathes on a head bone and a jaw bone, 1.22 times the body's scale | Cranium 0.14, short wide soft bill to 0.28 with an egg tooth, a swollen flange at each corner of the mouth on both jaws, a hinged lower jaw. Two eyeballs (0.097) as dark bulges under sealed lids, each with a lid seam; they never open |
| Throat eye (D205) | `makeEyes(kit, 1)` (eye.js), round pupil | At the back of the mouth, shown only while the jaw is open (from a gape of 0.12). Radius 0.052, mostly iris (0.76), its white stained by the lining, lids at 0.74 and rolled 0.5 rad so the throat's tissue covers part of it. It looks at the viewer, and at the pointer when woken |
| Stub wings, two | per wing: a jointed arm rod (humerus 0.17, forearm 0.23), a wrist knob, a palm pad on its own bone, three knuckled finger rods (0.44, 0.38, 0.3) rooted side by side across the palm on the side away from the forearm, a thumb claw, one written surface (`makeSurface`, 12 by 8) for the skin between the fingers and from the last finger to the flank | Folded against the flank and stuck (fingers at 62, 75 and 88 degrees, lying together). The left peels off and hangs; the right sticks. Opened once, in the beg, to -40, 6 and 52 degrees: the left whole, about a door wide, and the right 0.43 |

Colour, all blends of the palette: dusky skin (the sallow bone and amber mixed 0.45 toward the slate-purple bruise),
veined; bone-pale only where it is stretched over the belly and the skull; the feather tracts as dark stippled bands
down the back and flanks; the wing hands, toes, legs below the knee, sealed lids and the skin round the bill
bruise-dark; a liver and the yolk sac dark under the belly's skin; ink-blue eyeballs under the lids; horn-dark bill;
bone-amber flanges; the mouth's lining a dark liver brown and the throat near black; the wings' skin slate-purple
taken 0.42 toward ink, veined, a little paler at its free edge. No pink. The resting grey is the kit's and is
untouched.

Nothing passes through itself, by construction and then measured:
- the spine is one curve whose direction turns smoothly from the cup's axis to straight down, with a swing that
  grows from nothing at the shoulders; when it begs the neck curls up in the vertical plane towards the viewer, which
  is square to the plane the wings lie in;
- the cup is tipped 2.2 radians over by the time 0.16 of the spine is out, before the hips come, so the belly
  clears the rim's outside (`cupGap` in the probe);
- each wing is laid out flat in its own half plane (left and right of the chest) with a fixed order of angles, then
  bent as one sheet; the folded fingers stay outside the neck's radius plus its sway at that distance;
- `root.userData.chains()`: the neck from the shoulders with the head as a ball, each leg once it shows, each arm,
  each finger (collar: the wrist, 0.08). A wing is left out until it is a tenth of its size (my decision: before that it is inside the
  body's skin). `tools/chains.mjs` at four step sizes; the belly against the cup (`cupGap`) and the head against
  the body and belly (`selfGap`) by probe figures. `selfGap` also takes each leg's knee, mid shank and hock against
  the trunk, the head and the belly (`legGap`); `legCup` is those and the tarsus against the cup.

### Static state

The cup lying on its side on the room's floor (resting on its lowest point, `lowY`), mouth to the right and a little
forward, away from the folded boards. The head lies out of the mouth on the floor on a length of neck (`pay` 0.25),
lids sealed, jaw shut. Everything else is inside the cup. Pure function of settle 1.

### Route out and size

`stage.route` from the floor out through the mouth at room size, then up and towards the camera's line to hang with
its top in the upper part of the safe zone. The ball the stage keeps in view covers the whole hanging animal (radius
1.35 C about a point 1.0 C below the cup). The animal grows from 0.8 in the room to at most 2.2 (D206; alt 1.4),
lowered by `stage.maxScale` and `stage.fitView`; the shell to at most 1.4. Replays blend every channel and the route
parameter by K = max(settle, fromStatic), never position.

### Presentation (9.56 s; replayFrom 2.6, chips and cap hidden on a replay)

| t | What | Cue |
|---|---|---|
| 0.06, 0.83, 1.29 | knocks from inside; the egg rocks; it is drawn out past the folded boards (0.1 to 1.55) and up, and from the third knock it swings slowly round on its line until the cap goes | thud; creak; scrape; room touched |
| 1.55 to 2.23 | six chips of the girdle, faster each time | crumble, ticks |
| 2.35 | the cap is struck off and thrown clear; the head squeezes out and flops over the rim | snap, wet |
| 2.6 to 5.1 | it keeps coming, in creeps and three slips (3.25, 4.1, 4.9): neck, the chest squeezing through, the belly dropping out. Each slip swings the head as a pendulum and bobs the shell; the cup is pulled over 2.2 radians as soon as the head is out. The left wing peels off the flank at 3.7; the right sticks and gropes | wet, creak, snap at each slip, tick |
| 5.1 to 5.8 | hangs, turning slowly; the head rolls on its neck; a small blind gape | wet |
| 5.8 to 6.4 | the beg (D207), the one big move: the neck gathers into a J and the head is thrown up at the viewer (6.3, 0.12 s), the gape whole, the throat eye on the viewer, the left wing thrown wide and the right half open | snap |
| 6.4 to 7.1 | it cannot hold it: the head wobbles and sags | creak |
| 7.1 | the jaw claps shut; the neck gives and the head falls and swings | tick, wet |
| 7.6 to 8.7 | drawn back into the cup, belly first, the cup righting as the weight leaves | wet |
| 8.4 to 9.3 | home along the route, the head dragged over the sill; down on the floor at 9.32, then still to 9.56 | creak, scrape, tick, thud; room touched |

No freeze or dead stop (D122.20): the slow turn, the swing and the breathing run on real time.

### Mouse-over and click

Hover: the head lifts off the floor and turns its blind face to the pointer, the jaw opens a crack and the throat
eye (D205) follows the pointer. The head turns between its resting and woken directions on an arc (a slerp) and rises
over 0.7 s, so it never jumps; woken again while falling, it carries on from where it was. Click: replays from 2.6 s.

### Light

None at run time. The throat eye has eye.js's own shine only.

### Sound

Door 20's entry in `public/js/audio/score.js` is reworked to these cues with the same four recordings and bus: the
marimba rises at each knock and chip until the cap goes (2.35 s); a slap on each snap; suction a step and a half
lower at each wet and creak once it is out; one bowed string bent flat under the gape (6.36 s); a slow slap as the
belly drops (4.95 s); one low marimba note as the shell lands (9.32 s). Checked from an offline render
(`tools/audio/motifs.mjs --plan "20@1" --seconds 14`): 22 notes, none clipped, motif level -36.7 dBFS against -36.9
with the score as it was. Nobody has listened to it.

### Decision keys

| Key | Chosen | Alt |
|---|---|---|
| D204 | day 20 hatches the brood (`day20-brood.js`) | Codex's bone hood (`day20-mask.js`; with `D209:alt` as well, the green hatchling) |
| D205 | an eye in its throat, seen when it gapes | no eye; a dark throat |
| D206 | swells to at most 2.2 times its room size | at most 1.4 |
| D207 | it begs at the viewer once, as its one big move | it hangs and goes home |
| D122.20 | no hold | (existing) |

### Keep and rebuild

Keep: the shell, the knocks, the chips, the cap (`day20-shell.js`), the route out, the room, the door.
Rebuild: everything that comes out. Not carried over from the stopped `r13-d20b` module: its pink skin, its two open
eyes, its wings as the main event, its upright pose. Carried over: the spine paid out of the mouth by arc length, the
flat wing plan bent as one sheet.

## Codex build (the bone hood, `day20-mask.js`; now D204's alternative)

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

## Round 13 plan (the green hatchling, `day20-hatch.js`; now reached with `D204:alt` and `D209:alt` together)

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
