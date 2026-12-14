# Day 18: the antlers

**The idea (unchanged):** something heaves up in the room, antlers jerk out of it, forking and forking again, eyes
open in the tips, and they all turn on you at once.

Door: 1x1. Room: green wallpaper, no props (unchanged, `interiors.js`). Code: `public/js/horrors/day18-stag.js`
(round 13, D180), entry `day18.js`; the 5 December module is `day18-kit.js`, untouched, behind `?decide=D180:alt`.

## What Robin said, and the readings that are mine

- No note on day 18 itself. Round 13's brief: bring 14 to 23 *"up to the high standard of all the others"*.
- 6 Dec: *"rebuild all entities from first principles ... they can move out of the room to grow i.e. floating in
  front of the calendar so they're not limited by size"*.
- 5 Dec: *"still retaining our shading style overall but increasing realism of form and structure"*.
- D122: *"take away any of the freezes ... remove all of the attempted glitches"*. The old spec's dead stop of
  0.32 s at 2.72 s is therefore out.
- 11 Dec: *"I don't think we need that many more iterations. I think 14 is clipping through itself quite a lot."*
- He has said "too many eyeballs" of another day (as the coordinator passed it on; I have not seen the note).

Readings that are mine, not his:

- That the "mound" is a stag's skull on a neck of hide. He never said what the mound is; the coordinator asked for
  "a body, not a ball: skull or hide that the pedicles visibly root in".
- That six eyes is the count (D181). The idea says an eye on every tip; the rack has twenty tips.
- That the big move is the stag lowering its head at you (the rack tipping forward off the face), all six eyes
  opening on you as it lands.
- That velvet stays on the eyed tips (D183). Hanging strips were built and are switched off.

## Anatomy, with sources

Read at source on 11 December 2026:

- Wikipedia, "Antler", https://en.wikipedia.org/wiki/Antler : each antler grows from an attachment point on the
  skull called a pedicle; "Growth occurs at the tip, and is initially cartilage, which is later replaced by bone
  tissue"; the growing antler is covered in highly vascular skin, velvet, which supplies oxygen and nutrients;
  once the antler is full size "the velvet is lost and the antler's bone dies"; hunters' names in order up the
  beam: brow, bez (bay), trez (tray), royal, surroyal; grooves on the surface left by growth.
- Wikipedia, "Red deer", https://en.wikipedia.org/wiki/Red_deer : antlers typically 71 cm, large ones 115 cm and
  5 kg; they grow "2.5 cm (1 in) a day"; European antlers are fairly straight and rugose, and in larger males the
  fourth and fifth tines form a "crown" or "cup"; bez tines are absent or smaller than the brow tines in western
  European red deer.
- British Deer Society, "Antlers", https://bds.org.uk/information-advice/about-deer/antlers/ : velvet is "soft,
  vascular tissue"; as testosterone rises "blood flow to the velvet is cut off", the tissue dies and is shed,
  "often through rubbing against trees and shrubs"; red deer clean around August or early September.

Not found at a source I could open (two pages refused the fetch), so these are from what I know of the standard
terms and are marked as mine: the burr or coronet (the rough ring of bone at the foot of the beam, above the
pedicle), pearling (the beading on the lower beam), gutters (the long grooves the velvet's blood vessels leave),
that velvet comes away in hanging, bloody strips, that a growing tip is blunt and clubbed, not pointed, and that a
twelve-pointer is called a royal.

What is built from that:

| Part | From life | Made wrong | System part |
|---|---|---|---|
| Skull | A red deer's skull seen as a trophy mount hangs: frontal bone to you, muzzle down, orbits at the sides, nasal opening, no lower jaw | The orbits are empty; its eyes are elsewhere | One lofted indexed mesh, bone, dark `under` in orbits and nose |
| Neck | The hide still on it, from the floor at the back of the room to the occiput | It stretches further than a neck should to push the skull out of the door, thinning as it lengthens (volume kept) | One strand, fur |
| Pedicles and burrs | Two stumps on the frontal bone, each with a rough coronet | none | Part of the beam's radius; burrs are two instances of a lumpy ring |
| Beams | Heavy, a lyre curve out and up, gutters along the lower half | Grow while you watch, in surges, from the tip | Strands set A (2), growth as three seeded surges and a creep |
| Tines | Brow, bez, trez off the outer side of the curve, a crown of three at the top | Two more tines off the inner side of each beam, where a stag has none; the trez, bez, second crown point and upper inner tine fork again: twenty-four points on a head that should have twelve. No fork on a tine with an eye (its club swings through where the fork would be) | Strands sets B (10 hard tines), E (4 eyed tines) and C (8 forks) |
| Velvet | Dark skin over whatever is still growing; bone behind it | It never finishes: the eyed tips stay clubbed and in velvet | `paint` along each strand's length |
| Shed strips | Velvet hanging off cleaned antler | none | Built (ten thin strands on springs) and switched off, `SHED_STRIPS` in the module: a strip hangs across the tines under it and passed through them |
| Eyes | none | Six, seated in the clubbed tips as sockets: each beam's tip, each brow tine, one crown point an antler. The pupil is a horizontal bar, as a deer's is | `makeEyes` (eye.js, pupil 'slit', which lies level as the eyes are seated), two draws |

## What must exist

1. Real parts at visible scale: skull with orbits and nose, pedicles, burrs, beams with gutters, named tines,
   velvet. Flat matte palette through `materials.js`; no texture files.
2. Size: the rack spreads over about 3.2 by 2.2 doors of the calendar's face in front of the neighbouring doors
   (D182), aimed toward the middle of the calendar, scaled by `stage.fitView` to stay in view on desk and phone.
3. Nothing passes through anything. By construction: the two antlers lie either side of the skull's midline; the
   tines leave the outer, convex side of each beam so they diverge; forks leave the outer side of their tine.
   As a guard: day 16's lift (a later branch is raised toward the viewer over an earlier one it would cross).
   Measured: `root.userData.chains` for `tools/chains.mjs` at 1/20, 1/30, 1/60 and 1/120 s.
4. Mass decides timing: the neck and skull slow, the beams slower than the tines, tips quick. Every
   strand's rows are posed at their own late time so the tip leads the root.
5. No freeze, no held frame, no stepping (D122.18). The gather before the big move has breath, creeping growth
   and darting eyes in it.
6. Contact: three tines come down on the face and press the boards under them (`kit.keepOut` with press, which
   calls `kit.touch`); the neck brushes the back wall (`kit.interior.touch`).
7. One beat script (`beats.js`) for every channel and cue; no run-time light.

## Static form

In the room, behind the opening, clear of the folded boards: the skull low and facing you, on its short neck, a
velvet stub on each pedicle (the first 13% of each beam), each ending in an open eye. A pure function of
settle = 1. Woken: the skull lifts and turns toward the pointer, the two eyes follow it and open wider, the stubs
lean. Click replays from about 0.2 s, out of the clicked form.

## The route out and the size

The neck straightens and pushes the skull through the middle of the opening to just in front of the face. The
beams grow from the pedicles there, so nothing wide has to pass the opening. Going home is growth reversed, tips
first: eyes shut, forks, tines, beams draw in to the stubs, then the neck takes the skull back the way it came.

## Beat script (present 5.5 s)

| At | What | Cue |
|---|---|---|
| 0.03 | The skull lifts off its rest; the neck arches | creak (bulk) |
| 0.25 to 1.0 | The neck pushes the skull out of the door in two surges; the stub eyes look about the room | creak, thud as it clears the mouth |
| 0.8 to 2.65 | The beams grow in three surges each, out of step; each tine starts as the beam's tip passes its fork, each fork as its tine's tip passes | creak for beams, tick or snap at forks, limited to 7 a second |
| 2.0 to 2.5 | Three tines come down on the face one after another and press | snap each |
| 2.1 to 2.6 | The other four eyes open as their clubs finish, each looking somewhere else | wet |
| 2.7 to 3.2 | The gather: the rack draws up and back against the face, the skull lifts, the boards under the tines give | creak |
| 3.25 | The big move: the head drops and the rack tips forward at you, all six eyes on you and wide | thud |
| 3.4 to 5.5 | It stays lowered and alive: the neck swings the weight of the rack slowly and every row of it follows the skull late, tips last; eyes follow the pointer, the brow and crown tines feel about; two short lunges | wet, soft, thud |
| settle | Home, tips first | wet, snap, creak |

## Decisions

| Key | Built | Alternative |
|---|---|---|
| D180 | The stag's skull and its rack out over the calendar | The 5 December mound and twigs (`day18-kit.js`) |
| D181 | Six large eyes, three an antler | An eye in every one of the twenty tips, smaller |
| D182 | The rack over about four doors by two and a half; the skull grows to twice its room size as it leaves the door | 60% of that |
| D183 | Velvet on the growing tips | Clean bone |
| D122.18 | The gather is continuous | The clock stops dead for 0.32 s at 2.72 s as the old spec had it |

## Kept and rebuilt

Kept: the idea, the door, the room, the bone colour of the antlers, the blue of the hide, the wall being touched.
Rebuilt: everything else. The mound becomes a skull and neck; the antlers have a red deer's structure and leave the
room; the eyes are eye.js eyes; the dead stop is gone.
