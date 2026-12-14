# Day 22: The fold beast

> As built (14 December 2026): the module is ahead of this plan. Settle is 1.6 s (calendar/doors.js:46), not 1.8; the static layout, the route out of the door and the beat times changed while it was made to clear the room. The module `public/js/horrors/day22-pleat.js` and `docs/rounds/r14/r14-d22.md` are the record.

**The idea (kept):** a folded paper packet in a maroon office unfolds into a paper beast, flies, and is caught
short on a cord tied from one leg to the iron ring on the floor.

Door: 1x1. Room: maroon office with the iron ring (unchanged). Code: `public/js/horrors/day22.js` is the entry.
Round 14's build is `day22-pleat.js` (D226). The round 13 build as Codex left it is `day22-fold.js` behind
`?decide=D226:alt`; the 5 December module is `day22-kit.js` behind `?decide=D220:alt`.

## Robin's words

- No note on day 22 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- 6 Dec: *"rebuild all entities from first principles ... they can move out of the room to grow i.e. floating in
  front of the calendar so they're not limited by size"*. 5 Dec: *"still retaining our shading style overall but
  increasing realism of form and structure"*.
- 14 Dec, as quoted in `docs/rounds/r14/BRIEF.md` (read there, not heard): of Codex's doors 19 to 23, *"hmm
  they're not great. Do some adversarial review phases please. they need to be much higher qwuality and match the
  unnerving, liminal aesthetic of the others"*; then, handing them over, *"Make them high quality, please, just
  like 14 to 17."*
- 14 Dec, of day 19 (CLAUDE.md): *"I don't think it should lunge out"*; the note there: not every day has to
  come at the viewer.

## Whose reading is whose

- The round 14 coordinator's, from the brief (not Robin's words): long, asymmetrical and heavy for paper; a neck
  and a tail of many pleats that carry on unfolding well past where they should stop; a head that hangs and
  swings instead of standing up; wings that are not a matched pair (one opens fully, one stays half crushed and
  water-stained and buckles under load); no ears; strains against the cord at an angle across the calendar;
  wet paper (sagging panels, soft torn edges, tide lines); eyes seen inside the folds of the head.
- Mine (r14-d22): everything below that turns those into a thing. In particular: that the neck is a chevron
  pleat (a paper-dragon body) and not a closed bellows; that the cord holds the body and the neck is what keeps
  coming (D227); that it flies like a wet kite and slides down an arc on the taut cord when the bad wing gives;
  that the paper is a ledger sheet from the office, faintly ruled (D228); that the cord is a dull tarred red and
  not the palette red (the brief: no saturated red); that the eyes are behind slats on the sides of the head.

## What it is: a real thing with one thing wrong

A beast someone folded from the office's ledger paper, tied by the leg like a hawk, and left in a damp room.
It is real paper: flat panels that only move at creases, white on one side and sea-dark on the other, gone soft
where it has been wet. The one thing wrong: there is far more neck folded into it than the packet could hold.
The cord stops the body. The neck goes on unfolding.

## Paper, with sources

Sources 1 to 6 were read by the round 13 agent and are cited from this file as it stood; I did not re-read them.
7 was fetched today. What has no source is marked.

1. Lechenault, Thiria and Adda-Bedia, Phys. Rev. Lett. 112, 244301 (2014) (abstract): a creased sheet answers
   by "the bending deformation of the panels and the hinge-like intrinsic response of the crease". Taken: every
   piece is a flat panel; all motion is at creases.
2. Thiria and Adda-Bedia, Phys. Rev. Lett. 107, 025506 (2011) (search summary of the abstract): unfolding is "a
   quick opening at first and then a progressive slow relaxation of the crease". Taken: a pleat lets go fast
   and then creeps on a logarithm of time; nothing arrives and stops.
3. Jules, Lechenault and Adda-Bedia, arXiv:2004.11825 (abstract): "plasticity mostly affects the rest angle of
   the creases". Taken: no crease opens flat on its own; going home each closes along its own line.
4. arXiv:2206.12691 (search summary): a degree-4 vertex has one degree of freedom. Taken: the chevron pleat of
   the neck and tail (each station a ridge point and two edge points) runs off one number, its pitch.
5. Wikipedia, "Yoshizawa-Randlett system" (summary): pleat, reverse fold, crimp. Taken: the vocabulary.
6. Wikipedia, "Jess (falconry)": "A jess is a thin strap ... used in falconry to tether a trained hawk".
   Taken: the cord is tied above one ankle. That a tethered hawk throws itself off and hangs flapping at the end
   of the leash (bating) is from memory; the page fetched today (Wikipedia, "Falconry training and technique")
   does not have the word.
7. Wikipedia, "Wet strength" (fetched 14 Dec): "The residual strength of a wetted paper can be less than 10% of
   the original strength"; the web "is mainly held together by hydrogen bonds" that "can be broken by wetting
   of the fibres". Taken: the wet parts (one wing, the tail's end, the lower edges) do not hold their creases:
   panels sag between ribs, the wing buckles where no crease was folded, edges are torn along the folds.
- No source read: tide lines (a darker line where a stain's edge dried; conservation-wiki.com returned 403),
  and that a kite's tail steadies it. Both from memory.

## Anatomy, and the system part for each piece

All the paper is one mesh written on the CPU each frame (as `entities/surface.js` does for a field): a list of
crease points placed by the pose, flat triangles between them, a flat normal per triangle. Panels spanning two
stations of a pleat cannot ride one bone, and paper's look is its facets, so the normals are computed from the
posed triangles rather than skinned. Double sided; the reverse is the paint's second colour. About 1,600
triangles, one draw.

| Piece | Built as | Driven by |
|---|---|---|
| Hull (body) | a keeled wedge: back ridge with a hump where the wings root, chest facets, open belly; 14 panels | one frame, scripted: route, the cord's arc, bank |
| Neck | chevron pleat, 28 stations (ridge and two edges each), tapering to the head; a reserve of shut pleats kept as a ruff at the collar | 12 particles in XPBD (`entities/xpbd.js`) under gravity, stiff at the root and limp at the tip; pitch of each pleat from the script, paying out from the head end first, then the ruff |
| Head | a long tent (upper jaw) and a narrower one (lower jaw) hinged at the back; three overlapping slats on each side; crimped teeth along both jaws (D225); no ears | hangs from the neck's last particle as a weighted segment in the same solver; turned toward the eye line by a soft pull that the script raises |
| Eyes | two `eye.js` eyes (`makeEyes`) inside the head, behind the slats; the slats part to show them (D222) | saccades to the pointer or the viewer |
| Full wing | pleated fan, 8 sectors, rays in four bands so panels sag; opens flat-out | pleats part as a wave from the leading edge; three heavy beats |
| Crushed wing | the same fan, shorter, 6 sectors of which two never part; stained; torn along two creases; a diagonal buckle line across the outer half | opens half way; folds at the buckle on each downstroke and when the cord catches |
| Tail | flat chevron pleat, 20 stations, torn end, stained | 9 particles in the solver, root pinned, kept off the calendar's face (`kit.keepOut`) so it drapes; pays out through the whole performance |
| Legs | ridge strips crimped at the knee; three-toed feet | free leg hangs (2 particles); tied leg is pulled straight down the cord when taut |
| Cord | dull red `rig.rod` on its own rig (round 13's, kept): ring, a coil that pays out, the door's lip, the ankle | arc length and slack; quivers when taut; jerks the ring (`kit.interior.touch`) (D223) |

Paint (one function of the sheet's own uv and a per-vertex wetness): dry paper off-white; stained paper buff
with a hard edge and a thin darker tide line where the stain stops, a second faint line inside it; faint ledger
ruling and one dull margin line (D228); reverse sea-dark blue (D224), darker where wet. No red lozenges.
Budget: paper about 1,600 triangles, eyes, cord about 800; five draws.

## Static form

A folded packet on the floor right of the folded boards, by the ring: the hull lying on its keel, both wings
shut to blades along the flanks (the crushed one bent), the neck a tight stack of pleats curled round in front
of the chest with the head lying on it, slats shut over the eyes, the tail a stack behind, the cord coiled with
one turn of slack to the ankle. A pure function of settle = 1: at rest the neck and tail are placed by the pose,
not the solver. Hover wakes it: the head lifts off the stack and turns to the pointer, the slats part, the eyes
follow; three neck pleats ease open and shut again.

## Route, staging and size

Head first: the neck pays out along the floor and the head tips over the sill and hangs down the face. The hull
is dragged out through the mouth after it (`stage.route`), leaning on the boards (`kit.keepOut` with press), and
grows as it leaves (`stage.fitView`, about 2.3 times the packet; D221's alt 60% of that). It climbs up, right
and out to the end of the cord, about 1.7 from the mouth, and is stopped there. From then on the hull lives on
the sphere the taut cord allows: it slides down an arc toward the viewer and the left, and climbs back on each
beat of the good wing. The cord runs straight from the mouth to the tied leg; the tail hangs from the stern down
across the doors below; the neck leaves the bow up and toward the viewer, arcs over and hangs. At full reach it
spans from upper right to lower left across about four doors, the head lowest and nearest. Home is the same
route backwards.

## Beat script (present 6.4 s; settle 1.8 s)

| At | What | Cue |
|---|---|---|
| 0.00 | the head slides off the stack; the first pleats let go one at a time | tick each |
| 0.15 to 1.0 | the neck pays out across the floor; the head goes over the sill and drops down the face, swinging | scrape; thud (minor) as it drops |
| 0.9 to 1.7 | the hull is dragged to the mouth and out, the bad wing's blade scraping the boards; it grows | scrape, creak |
| 1.75 | the good wing lets go: its pleats part from the leading edge in a run | snap, ticks |
| 1.8 to 2.55 | it climbs on that wing, up and right and out, banked, the neck and tail dragging behind and below; the bad wing opens half way and sticks | creak |
| 2.6 | **the cord catches**: the tied leg is pulled straight, the hull pitches over its ankle, the ring jumps, the bad wing buckles, the head is thrown past the hull and the neck's pleats open in a run | thud (strength 1), snap, ticks |
| 2.7 to 4.3 | on the taut cord it slides down the arc toward the viewer; two heavy beats of the good wing (3.15, 3.85) lift it, each one folding the bad wing at the buckle; the head swings under and comes round; the slats part and the eyes find you | creak a beat, snap as the buckle folds, tick |
| 4.3 to 5.9 | the hull can come no further. The ruff at the collar pays out pleat by pleat and the neck goes on lengthening, lowering the hanging head toward the viewer; the jaw opens; a third beat at 4.7; the tail still paying out below | tick each pleat (limited), creak |
| 5.55 | a last lurch on the cord, the head jerks nearer | thud (minor), snap |
| 5.9 to 6.4 | hangs there, pleats creeping, head swinging | |
| settle | the neck re-pleats from the head back, the jaw shuts, wings fold from the trailing pleat, it sinks back on the slackening cord, in through the mouth, onto the floor | creak, ticks, scrape, thud |

Nothing holds still (D122; `?decide=D122.22:alt` stops the clock 0.3 s as the cord catches). Click replays from
0. No run-time light. Sound: the cues above through `kit.cue`, at most seven a second; door 22's score in
`audio/score.js` is reworked to the new cues with the instruments it has (prepared piano for pleats, scratch
for creaks and snaps, the falling harp note for the cord).

## Nothing passes through anything

By design: neck from the bow and out toward the viewer, tail from the stern and against the face, wings to the
sides, legs and cord below and back to the door. In the solver: neck and tail particles are pushed out of
spheres on the hull and along the wings' leading edges, and out of the calendar (`kit.keepOut`). Measured:
`root.userData.chains` gives neck, head, tail, legs, wing edges and cord to `tools/chains.mjs`, run at four
`--dt` over the performance; the wake is checked the same way.

## Decisions

| Key | Chosen | Alternative |
|---|---|---|
| D220 | an entity-system fold beast | the 5 December module (`day22-kit.js`) |
| D226 | round 14's build (`day22-pleat.js`) | the round 13 build as Codex left it (`day22-fold.js`) |
| D227 | the cord stops the hull and the neck goes on unfolding toward the viewer | the neck stops at its first length |
| D228 | ledger ruling on the paper | plain paper |
| D221 | full size, about four doors corner to corner | 60% of that |
| D222 | two `eye.js` eyes inside the head | a blank head |
| D223 | tied by one leg to the ring | no cord drawn |
| D224 | the paper's reverse is sea-dark blue | the reverse is dull red |
| D225 | teeth crimped along both jaws | plain jaws |
| D122.22 | nothing stops dead | the clock stops for 0.3 s as the cord comes taut |

## Kept and rebuilt

Kept: the idea, the room, the ring and its jump, the cord and its analytic curve, the arrest, paper as flat
panels on creases, the blue reverse, the teeth. Rebuilt: the animal, its staging and every motion.

## Open questions for Robin

- None.
