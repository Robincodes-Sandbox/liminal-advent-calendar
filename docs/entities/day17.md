# Day 17: The diver

**The idea:** a copper diving helmet hangs in the dark at the top of its room, its air hose running up and back out
of sight, and what wears it is a squid: an eye behind the thick glass, eight arms and two long tentacles hanging limp
from the collar where a diver's shoulders would be. It drifts out of the door and hangs in front of the calendar,
finds you through the faceplate, and is hauled back in by its hose.

## Robin, 6 Dec 2026 (typed, outranks the anatomy below where they differ)

*"the diver idea is good, I like the idea of some sort of ominous squid creature with tentacles hanging down limply"*

- Keep the diver: the brass helmet, portholes and hose stay.
- The thing in the helmet is a squid. Ominous, not busy: it hangs or drifts with its tentacles dangling limp under the
  collar, heavy and slack, swaying with the body's motion and settling, rather than six legs walking with a role each.
- So the legs become hanging chains (the chain/tentacle pattern with gravity, mass and damping, not a gait). Life
  comes from small, slow movements: a curl that travels down one tentacle, a twitch at a tip, the body breathing,
  eyes at the portholes. It still floats out in front of the calendar per D5.
- Its rebuild belongs with the chains (batch B) rather than the skeletal limbs (batch A).

## Robin's words

- No note on day 17 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- 11 Dec 2026, typed, relayed by the coordinator, after watching the four round 13 builds live (the first build of
  this day included), about all four: "these are really good." Then: "I don't think we need that many more
  iterations ... Yeah, I'm liking it." (He named one fault, on day 14 only: it clips through itself.) So the squid in
  the helmet stands as built; what follows is checking it for parts passing through parts, not another redesign.

## Status

Round 13 (11 Dec 2026): full rebuild from the list below on the entity system, `horrors/day17-squid.js`, with
`horrors/day17.js` as the entry (as `day13.js` is). The 5 Dec module (a helmet walking on six keyed tentacles, score
18/25, S17 and S18 failing) is moved unedited to `horrors/day17-walker.js` and stays reachable behind `?decide=D170:alt`.
Room unchanged: `universe`.

## Sources read for the anatomy

Helmet, from Wikipedia, "Standard diving dress" (https://en.wikipedia.org/wiki/Standard_diving_dress), read 11 Dec 2026:

- The bonnet is "usually a spun copper shell with soldered brass or bronze fittings"; a faceplate in front, a right
  and left sideplate and a top plate; the lights are "usually protected by brass or bronze grilles"; the front port
  screws out or swings on a hinge.
- Gooseneck fittings for the air line and the telephone, usually at the back, with a non-return valve where the air
  line connects. A spring-loaded exhaust valve, on the lower right of the bonnet. The spitcock: an extra manual
  exhaust, usually a quarter-turn valve, through which the diver can also draw water to spray a fogged port.
- The corselet (breastplate): an oval or rectangular piece on the shoulders, chest and back; the suit's rubber collar
  is clamped to it under brass brails held down by wing nuts on studs along its rim. Six and twelve bolt bonnets join
  the corselet by a one-eighth turn interrupted thread, with a safety lock at the rear.
- Helmets are named by lights and bolts ("four light, twelve bolt"). Weights hang from studs on the breastplate.

Squid, from Wikipedia, "Squid" (https://en.wikipedia.org/wiki/Squid) and "Cephalopod limb"
(https://en.wikipedia.org/wiki/Cephalopod_limb), and the Tree of Life cephalopod glossary
(https://tolweb.org/accessory/Cephalopoda_Glossary?acc_id=587), read 11 Dec 2026:

- Eight arms and two longer, retractile tentacles round the mouth. Arms carry suckers along most of their length; a
  tentacle has a suckerless stalk and a distal club that carries them.
- The club: the carpus (its wrist), the manus (the broad proximal part, usually expanded on both margins and often
  with enlarged suckers), the dactylus (the narrow distal part). Many species have a keel, a muscular vane along the
  aboral side of the club; arms have one too (the "swimming membrane").
- A sucker is a cup (the acetabulum) inside a flat outer ring (the infundibulum) that meets the surface; in squid it
  stands on a stalk "constricted into a conical pillar" and has horny rings, the inner often toothed.
- The mantle is heavily muscled; breathing is the mantle's circular muscle contracting to drive water out through the
  funnel, a ventral muscular tube, then relaxing to draw it in. The funnel can be aimed.
- The eye is large, set in the head, "very similar to that of a fish eye" with a globular lens; the pupil is
  slit-shaped and widens and narrows with the light. Oceanic squid (Oegopsida) have no cornea over it.
- Skin: chromatophores, pigment cells that muscles spread flat under nervous control, so spots swell and shrink.

Motion and build, from this repository: the skill's tentacle notes (a muscular hydrostat: reach thins, withdrawal
thickens, radius about 1 over the root of the length change; a bend travels from base to tip in 1 to 2 s; suckers in
two alternating rows shrinking to the tip), `entities/xpbd.js` (Macklin et al. 2016 and 2019, as cited there), the
galleon's rigging (`day10-galleon.js`, ropes on XPBD with pinned ends and a kinematic hang), day 1's suckers on a rod
(`day01.js`, `placeSuckers`), day 13's solids, wear and reflected surroundings (`day13-armillary.js`, `revolve`, D63).

## What must exist

### Anatomy

The helmet, a four light, twelve bolt standard dress helmet, rigid, one mesh (hard-edged solids of revolution as day
13's, merged), in burnished copper and brass with verdigris in the recesses (day 13's wear and reflected
surroundings, no light added):

- Bonnet: a copper dome a little taller than round, with a rolled seam round it, cut open at each light so the inside
  is seen; a dark lining inside.
- Four lights: the faceplate in front (the largest, a screwed brass frame with lugs round it), a light on each side
  and one on the brow, each a brass turret standing out of the dome with a thick glass in it; the side and brow
  lights have a grille of brass bars over the glass.
- Neck ring: the interrupted thread, a stepped band of lugs between bonnet and corselet, with the safety lock at the
  rear.
- Corselet: an oval breastplate sloping out over where shoulders would be, twelve studs with wing nuts round its rim
  and four brails clamped under them, two weight studs on the breast. A torn skirt of the suit's rubber collar hangs
  under the brails.
- Fittings: the air gooseneck and the telephone gooseneck at the back of the bonnet, the exhaust valve low on its
  right, the spitcock low on its left front.
- The air hose: a ribbed rubber line from the air gooseneck up and back to the top of the room, out of sight. A rope
  of particles on XPBD (`entities/xpbd.js`), pinned to the gooseneck and to the anchor, drawn as a rod of its own rig.
  Its slack is paid out and taken in by the script.

The squid, in one flesh rig (`entities/rig.js` rods and solids), dark wine red above and bone pale beneath, with
chromatophore spots from noise on its own surface:

- The mantle, inside the bonnet: a mottled wet mass seen through the lights, swelling and sinking as it breathes.
- One eye (`horrors/eye.js`, no lids, slit pupil, as a squid has neither lid nor cornea), at the faceplate. It sits
  back in the dark and comes up to the glass. (The plan had a second at the left side light; built with one, for
  "too many eyeballs in all of this".)
- The arm crown, hanging out of the neck of the corselet: a collar of flesh the limbs root in, and the funnel, a short
  tube under the front of it that opens and closes with the breathing.
- Eight arms, each a tapering rod with a pale underside and two alternating rows of stalked suckers shrinking to the
  tip (instanced, day 1's rim and cup), and a keel. Each is a chain of particles on XPBD under gravity, its first two
  points held by the crown, damped, so it hangs, lags the body, swings and settles; nothing is keyed.
- Two tentacles, the fourth pair: a thin suckerless stalk and a club (a wrist, a broad manus with larger suckers, a
  narrow dactylus, a keel). Also chains under gravity. Their rest length is set by the script: contracted to the
  arms' length in the room, paid out to about twice that out in front, thinning as they lengthen.
- The limbs keep out of each other through `entities/chains.js` and out of the calendar through `kit.keepOut`.
- What life there is rides on top of the hang, small and slow, each limb with its own job and clock: a curl that
  travels from base to tip of one arm in about 1.5 s; a tip that lifts and coils; a pair of arms that draw up a
  little and let go; one tentacle that lifts its club towards the viewer and holds it there, swaying, until the yank.

### Static state

The helmet hangs upright in the upper half of the room, a little back from the middle, faceplate out of the door,
the hose running up and back to the top of the back wall. The arms and tentacles hang straight down in a still
curtain, clear of the floor and of the folded boards; the tentacles are contracted. The eye is a little back from
the faceplate. The hang is the solver's own rest, found once at build with the helmet at home, so the performance
ends on it. A pure function at settle 1.

### Presentation (about 8.1 s; D122.17: nothing holds still)

It starts from the static form (so a replay starts from the clicked form; `replayFrom` is the first beat).

| at (s) | beat | cue |
|---|---|---|
| 0.0 | hanging in the room, breathing; the hose slack | |
| 0.3 | the eye comes up to the faceplate | wet, small |
| 0.7 to 2.7 | it drifts out through the door along the stage's route, slow to start; the corselet shoulders the boards, the arms drag over the sill; the hose pays out behind | creak at the boards, scrape at the sill |
| 1.7 to 3.2 | clear of the face it grows to the size the stage allows and hangs, turning a little | |
| 2.4 to 4.0 | the tentacles pay out to twice their length | wet |
| 3.2 to 5.2 | it hangs. The eye finds the viewer and the pupil narrows. A curl runs down one arm, a tip coils, two arms draw up and drop, one tentacle lifts its club towards the viewer | tick as the eye finds you |
| 4.8 to 5.3 | the hose draws taut | creak, rising |
| 5.35 | the big move: the hose yanks the helmet back and up towards the door in about 0.12 s, the helmet pitching back; every limb is left behind, swings out towards the viewer and whips back | snap and thud on the frame it lands |
| 5.5 to 6.4 | it swings on the taut hose and the limbs settle; the tentacles draw in | |
| 6.4 to 8.0 | hauled home along the way it came, in two pulls that run into each other, shrinking as it nears the door; the limbs trail and drag back over the sill | creak at each pull, scrape at the sill |
| 8.0 to 8.3, then the 1.6 s settle | it comes to its place and the hang settles onto the static form; the eye sinks back from the glass | |

One beat script (`entities/beats.js`) drives every channel and cue. The body's turn and tilt go through one spring
(`entities/spring.js`); the limbs and hose through one XPBD solver. Size and place come from `entities/stage.js`
(`route`, `toward`, `safe`, `maxScale`, `fitView`). The solver runs in door space, so the body's own motion is what
swings the limbs, and a larger body swings slower.

### Mouse-over and click

Hover wakes it from the static form: the eye comes up to the glass and follows the pointer, the pupil narrows, the
mantle breathes deeper, a curl runs down one arm and a tip coils, on the wake level, with no solver running (the
rest hang plus the same small motions). A click on the open door replays from the static form.

### Light

None added. The copper and brass see their surroundings as a function of the reflected ray (day 13, D63): the room
inside, the night and the calendar's face outside, mixed by how far out it is. The eyes use eye.js's own shine.

### Sound cues

wet (the eye, the tentacles), creak (the boards, the hose taking up, each haul), scrape (the sill, out and home),
tick (the eye finds you), snap and thud (the yank). Under 7 in any second.

### Decision keys

| key | chosen | alt |
|---|---|---|
| D170 | the squid in the helmet, rebuilt (this spec) | the 5 Dec walking helmet, `day17-walker.js` unedited |
| D122.17 | nothing holds still: it drifts and the limbs sway through every beat | the script's clock stops for 0.35 s before the yank, everything dead still |
| D171 | out in front it grows to the size the stage allows (about 2.6x) | it floats out at 1.5x |
| D172 | the hose yanks it back (the big move) | no yank: it turns and drifts home |
| D173 to D179 | free; used only if a check needs a declared exemption or a look needs a choice | |

## Keep and rebuild

- Kept from 5 Dec: the idea (helmet, lights, hose, something looking out), the room, the name.
- Rebuilt: everything else. The helmet was a sphere with seven round ports and dot eyes; the limbs were six keyed
  walking tentacles; it never left its room. None of the old code is carried over.

## Readings of Robin's words that are the agent's (r13-d17)

- "tentacles hanging down limply": taken as all ten limbs passive under gravity for the whole performance, with the
  small motions riding on top, and one tentacle's slow lift the only reach.
- The eye at the glass rather than a face: he asked for a squid creature in the diver; the count of eyes (one, at
  the faceplate) follows "too many eyeballs in all of this" (6 Dec, said of the whole calendar).
- The hose leading up and back out of sight (to a surface) rather than to a point on the back wall.
- The yank as the one big move, and a length of about 8.1 s, for "ominous" and unhurried.

## As built and checked, 11 Dec 2026 (r13-d17)

- Parts through parts, checked after Robin's note on day 14: the air hose went through the lip of the opening for 13
  frames at the yank (deepest 0.021) and once through the room's ceiling; woken, arm 6's coiling tip went 0.017 into
  arm 7; the bases of neighbouring arms met by up to 0.017 on the way home at 60 and 120 frames a second. Fixed: the
  hose is never fully taut (slack 0.05) and is kept out of the lip, the ceiling, the bonnet and the corselet after
  the solver; the chains keep apart when woken as well as in the performance (margin 0.008, 12 iterations); the crown
  (where the arm bases are joined, radius 0.11 of the body) is the body's, not a clash; a last keep-out pass puts no
  limb in a board. clip 0 hits (and with --wake), chains clear at 1/20, 1/30, 1/60 and 1/120.
- The yank eases in over 0.13 s (it was 0.36 units in one frame, now at most 0.146 a frame). The helmet stirs on its
  hose from 0.12 s, so nothing stands still while the door finishes opening. The performance ends at 8.08 s.
- Going out and coming home it passes close by the folded boards, so the corselet's rim brushes them.
- The agent's readings: the crown collar as the body's own; the 0.13 s onset of the yank.
