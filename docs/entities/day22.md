# Day 22: The fold beast

## 14 December

[Matched frames at 3.7 and 4.4 seconds](../rounds/r13/shots/day22/review.jpg). The earlier fan
is on top. The pleats now have an inset return, red edges and ochre lozenges. The breast overlaps
in five sharp folds. The neck opens across the wing plane, turns to look and hangs over the breast.
When the tied leg catches, the low wing folds in and the tail swings clear of the cord.
Prepared piano follows the little creases, a dry scratch follows each unfolding and a low harp
note sounds when the cord goes taut. The tether stays attached through hover and replay.

## Original round 13 brief

**The idea:** a folded paper packet is pulled out of a maroon office and unfolds, joint by joint, into a paper
beast that rears at you and is caught short on a cord, straining.

Door: 1x1. Room: maroon office with the iron ring (unchanged). Code: `public/js/horrors/day22.js` is the entry;
the round 13 build is `day22-fold.js`, the 5 December module is `day22-kit.js` behind `?decide=D220:alt`.

## Robin's words

- No note on day 22 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

Round 13 (14 December 2026): rebuilt on the entity system. The numbers and beat tables this file held before
described the 5 December module (0efc810, 23 of 25, V2 at 43%) and no longer bind. Figures for the new build are
in `docs/rounds/r13/r13-d22.md`.

## What Robin said, and the readings that are mine

- No note on day 22 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- 6 Dec: *"rebuild all entities from first principles ... they can move out of the room to grow i.e. floating in
  front of the calendar so they're not limited by size"*. 11 Dec: *"build the rest ... 18 through to 24"*.
- 5 Dec: *"still retaining our shading style overall but increasing realism of form and structure"*.
- Mine: that the beast is winged and held by one leg, as a hawk is on a jess; that the paper's reverse is the
  sea-dark blue and the cord is red; the size; the count of two eyes; the teeth. Each is a decision key below.

## Paper, with sources

What was read, and what the build takes from each. Where only an abstract or a search summary of the abstract
was read, that is said.

1. **A crease is a hinge with a rest angle, joining panels that stay flat.** Lechenault, Thiria and Adda-Bedia,
   "Mechanical response of a creased sheet", Phys. Rev. Lett. 112, 244301 (2014), arXiv:1404.1243 (abstract
   read): the response of a creased sheet depends on "the bending deformation of the panels and the hinge-like
   intrinsic response of the crease", and "a characteristic length scale, defined by the ratio of bending to
   hinge energies, governs whether the structure's response consists in angle opening or panel bending".
   Taken: every piece of the beast is a rigid flat panel; all motion is at creases (`rig.solid` panels on bones
   set at the crease lines). Small stiff panels open at the crease; nothing bends like cloth.
2. **A released fold opens fast, then creeps.** Thiria and Adda-Bedia, "Relaxation mechanisms in the unfolding
   of thin sheets", Phys. Rev. Lett. 107, 025506 (2011) (a search summary of the abstract was read, not the
   paper): unfolding is "a quick opening at first and then a progressive slow relaxation of the crease", and
   the force to hold it open falls logarithmically in time; measured on Mylar and on paper. Taken: each crease
   opens in a snap to most of its angle with a sprung overshoot, then keeps opening slowly on a logarithm of
   the time since release, so nothing arrives and stops.
3. **A crease remembers.** Jules, Lechenault and Adda-Bedia, "Plasticity and aging of folded elastic sheets",
   arXiv:2004.11825 (abstract read): "plasticity mostly affects the rest angle of the creases", and relaxation
   with memory "can give rise to a non-monotonic response", described by "a classical double-logarithmic time
   evolution". Taken: no crease ever opens flat (the wings stay a zigzag, the body keeps its ridges); going
   home, every crease closes along the line it opened on, in reverse order.
4. **Four creases at a vertex move as one.** "Explicit kinematic equations for degree-4 rigid origami
   vertices", arXiv:2206.12691 (a search summary was read): a degree-4 vertex has one degree of freedom, and
   for a flat-foldable one the fold angles are proportional in tan(angle/2). Taken: the reverse folds at the
   neck's base and the head, and the crimps at knee and ankle, each run off one number; the two side creases
   follow the main one through tan of the half angle.
5. **The folds themselves.** Wikipedia, "Yoshizawa-Randlett system" (read through a summary): valley ("folded
   in front of itself") and mountain folds, the pleat ("also called an accordion fold"), reverse folds
   ("typically used to produce feet or birds heads"), crimps, and the bird base. Wikipedia, "Crease pattern":
   Maekawa's theorem "gives the mountain-valley count condition" and Kawasaki's "the angle condition" for
   flat folding at a vertex. Taken: the anatomy below is those folds. Each wing is a pleated fan whose creases
   alternate mountain and valley and whose sectors are equal, so it folds flat into one blade.
6. **The tether.** Wikipedia, "Jess (falconry)": "A jess is a thin strap ... used in falconry to tether a
   trained hawk, falcon, or owl", looped round the leg just above the ankle. Taken: the cord is tied above one
   ankle and runs back to the room's iron ring. (That a tethered hawk throws itself off the fist and is
   brought up short is from the agent's memory, not from a page read today.)

## Anatomy, and the system part for each piece

One paper rig (`entities/rig.js`, `rig.solid` panels, one draw): white outside, sea-dark blue reverse through
the material's `under` colour. Every limb section is a ridge with two faces (a tent in section), so it has a
lit face and a shaded face and shows its reverse from below.

| Piece | Folds | Panels | Driven by |
|---|---|---|---|
| Body | a bird base's body: back ridge, a hump at the centre point, chest facets, open belly | 12 | one bone; flight bob, the cord |
| Neck | three ridge sections, a reverse fold at the base and one behind the head | 6 | a spring a joint, each a few frames behind the last |
| Head | upper jaw a long ridge; lower jaw hinged; two swept horns (rabbit ears); teeth crimped along both jaws | about 40 | jaw channel, gaze |
| Eyes | two `eye.js` eyes (`makeEyes`), one in each face of the head, paper lids | 2 draws | lids channel, pointer |
| Wings | two pleated fans of seven sectors, 15 degrees each (105 degrees a fan, rays 1.3 down to 0.68 of a body length), creases alternating; flat-folded they are one blade | 14 | each pleat reads the script 0.03 s after the one before it, so the fan opens and shuts as a wave from the leading edge (no springs: the build is a pure function of the clock); flap |
| Tail | five ridge sections tapering to a spade, crimped | 12 | a chain of springs, late |
| Legs | thigh, shank, three-clawed foot, crimped at knee and ankle | 2 x 9 | hang; the tied leg is pulled straight down the cord |
| Cord | a red cord from the ring: a coil on the floor by the ring that pays out, over the door's lip, to the ankle | `rig.rod`, second rig, 1 draw | arc length; sag from the slack; `kit.keepOut` |

Budget: under 1,500 triangles of paper, the eyes, about 600 for the cord; four draws.

## Static form

Folded in the room on the floor right of the folded boards: wings shut to two blades along the flanks, neck
pleated in front of the chest with the head on top of it, the tail a ladder of crimps over the rump, legs folded under, the cord coiled by the ring
with one turn of slack to the ankle. Eyes shut to a slit. A pure function of settle = 1 (the cord is a curve
worked out from the two ends and the slack, not a simulation). Hover wakes it: the head lifts off the pleat,
both eyes open and follow the pointer, the upper wing blade parts a few degrees and closes.

## The route out and the size

Out through the mouth of the door along `stage.route`, small and still folded (`stage.fitScale`), leaning on
the folded boards as it passes (`kit.keepOut` with press); then up and toward the middle of the calendar to a
hover point about one door up and 1.55 in front of the face (0.9 in the plan; moved out so a raised wing clears the face without being pushed), where it grows. Spread, the wings span about 3.4
door openings and it stands about 2.4 tall (D221), scaled by `stage.fitView` to stay in view on a phone. The
cord leaves through the mouth and bends over the lip where a straight line would cut the face. Home is the same
route backwards, wings first.

## Beat script (present 6.0 s; settle 1.6 s)

| At | What | Cue |
|---|---|---|
| 0.00 | the packet jumps on the floor: the first crease lets go (the body's ridge opens, legs drop) | snap |
| 0.2 to 1.25 | out through the mouth, the cord paying off the coil behind it; the left blade leans on the folded boards and they give | scrape |
| 0.95 to 1.85 | grows and rears to 49 degrees; the tail lets go section by section; from 1.12 the two folded blades are drawn out to the sides | tick each |
| 1.25, 1.6 | the neck's reverse fold opens, then the head's; eyes open after the second | snap, tick |
| 1.9 to 2.4 | the wing pleats part one at a time from the leading edge | tick each (limited) |
| 2.55 | **the big move**: both fans snap to full spread across the face, overshoot (scripted, 12%) and close back to rest | snap, strength 1 |
| 2.7 to 3.86 | two slow beats of the wings; the head finds you | creak on each downstroke |
| 3.88 | it throws itself at the viewer, jaw open | snap |
| 4.06 | the cord comes taut: the tied leg is pulled straight along it, the foot square to it, the pleats part shut, the ring jumps on its plate (`kit.interior.touch`) | thud, creak |
| 4.2 to 5.4 | strains on the cord: three hard wingbeats (4.46, 4.84, 5.22) each ending in a paper snap, jaw open, the cord quivering | snap per beat |
| 5.6 to 6.0 | slackens, drifts back toward the door | |
| settle | fans shut from the trailing pleat, it shrinks, legs, tail and blades fold, the two reverse folds close, and only then it goes back in through the mouth | creak, tick, scrape, thud |

Each limb has its own job at each time (the wings beat, the neck aims, the tail counters, the free leg paddles,
the tied leg is the cord's) to keep neighbouring limbs from doing the same thing at once (V2, the old module's
miss). Nothing holds still: every crease keeps the slow creep of source 2 (D122; `?decide=D122.22:alt` stops
the clock dead when the cord comes taut).

Click replays from 0. No run-time light. Sound: the cues above through `kit.cue`, at most seven a second.

## Nothing passes through anything

Joint limits keep the neck off the wings and the jaw off the throat; the wings' roots are above the flanks and
their stroke stops short of the body and of each other; the tail and legs are below. The cord is tied on the
side away from the body and is kept off the face and the boards by `kit.keepOut`. `root.userData.chains`
gives neck, tail, legs, wing edges and cord to `tools/chains.mjs`.

## Decisions

| Key | Chosen | Alternative |
|---|---|---|
| D220 | the round 13 fold beast (`day22-fold.js`) | the 5 December module (`day22-kit.js`) |
| D221 | wings span about 3.4 doors out in front | 60% of that |
| D222 | two `eye.js` eyes in the head | a blank paper head |
| D223 | tied by one leg to the ring; the cord catches the lunge | no cord; the lunge runs out on its own |
| D224 | the paper's reverse is sea-dark blue | the reverse is red |
| D225 | teeth crimped along both jaws | plain jaws |
| D122.22 | nothing stops dead | the clock stops for 0.3 s as the cord comes taut |

## Kept and rebuilt

Kept: the idea, the room, the ring and its jump, the cord catch. Rebuilt: everything drawn and every motion.
The 5 December module is kept whole as `day22-kit.js`.

## Open questions for Robin

- None.
