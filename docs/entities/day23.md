# Day 23: The lure

**The idea (unchanged):** an anglerfish in a black hold lights its lure. The light comes out of the dark
first and alone; the fish follows it.

Door: 1x1. Room: black hold (`interiors.js` not touched). presentFor 8.8, replayFrom 0.
Round 14 module: `public/js/horrors/day23-seadevil.js` with its shape in `day23-seadevil-shape.js`, picked by
`day23.js` behind D234. Codex's `day23-angler.js` is D234's alt; the 5 Dec `day23-kit.js` is still D230's alt.

## Robin's words

- 14 Dec, on Codex's builds of 19 to 23, through the coordinator: *"hmm they're not great. Do some adversarial
  review phases please. they need to be much higher qwuality and match the unnerving, liminal aesthetic of the
  others"*; then *"I want you to pick up all the entities that Codex was working on earlier today and improve
  upon them. Make them high quality, please, just like 14 to 17."* No note on door 23 itself.
- 14 Dec, on 19 and 20: *"refer to 14-17 they're very high quality"*; of 19, *"I don't think it should lunge
  out"*. (Said of other doors. My reading: not every day has to come at the viewer, so this one does not.)
- 11 Dec: *"I think 14 is clipping through itself quite a lot."* Part against part is checked on this door.
- 6 Dec: *"they can move out of the room to grow i.e. floating in front of the calendar so they're not limited
  by size"*; note 224128: *"take away any of the freezes"* (D122).
- 5 Dec, form: *"still retaining our shading style overall but increasing realism of form and structure"*.

## What is wrong with what is there (round 14 brief and `docs/rounds/r13/adversarial.md`)

Coordinator: "a blue-grey cartoon angler, round eye with a brass ring, comb of even teeth, smooth body ...
still reads as a toy fish." Codex's own review: "23 looks like a round toy fish. Keep the light coming out
alone. Lose the round belly, show the spine and the length of the fin rays, and give the open jaw time to
register in the dark." My look at `/tmp/liminal-r14/before/d23-d.png`: a blue-green banded body about three
doors wide with a striped tail fan and a cyan bulb; it reads as segmented, not as skin over bone.

## Anatomy read at source

Read on 14 Dec 2026 through a fetch tool that summarises; quoted phrases are as it returned them.

- https://en.wikipedia.org/wiki/Humpback_anglerfish (*Melanocetus johnsonii*): "short, globular bodies"; "a black
  soft-bodied anglerfish"; "dark brown or black in color"; the mouth "nearly vertical"; "long pointed teeth
  capable of eating prey larger than themselves"; "small, subcutaneous eyes"; an esca with "compressed posterior
  and anterior crests"; the stomach "highly distensible"; females to 153 mm, males 15.5 to 28 mm.
- https://en.wikipedia.org/wiki/Fanfin and https://en.wikipedia.org/wiki/Caulophryne_jordani : "They have
  highly elongated dorsal and anal fins, with the soft rays of these fins resembling long threads."; "The
  sensory cells of the lateral line system are at the tips of the filamentous rays of the dorsal and anal
  fins."; "The skin is naked and they do not have any dermal spines."; "The teeth in the jaws are thin,
  backwards curving and depressible."; *C. jordani* has "between 16 and 19 rays in the dorsal fin, and between
  14 and 18 rays in the anal fin" and "8 fin rays in the caudal fin"; the male "bites her and the tissue and
  circulatory systems of the pair may fuse". Of the fish filmed alive: "The extended fin rays were observed to
  billow all around the female.", "adorned with pinpoints of bioluminescence", "a kind of sphere of tactility
  around the fish", each ray "independently controlled by muscles at the base".
- https://en.wikipedia.org/wiki/Anglerfish : "The teeth can be depressed (swept back) so as to offer no
  impediment to prey gliding towards the stomach."; "their bones are thin and flexible"; in the triplewart
  seadevil the illicium is moved "by five distinct pairs of muscles"; deep-sea anglers "often drift without
  actively swimming".
- https://en.wikipedia.org/wiki/Ceratioidei : the illicium can be drawn back "into a groove on the skull";
  adult females' eyes are vestigial; "Lateral line pores are often raised on papillae"; "Sliding, vibrating,
  and twisting motions have been observed in living ceratioids."; a fused male's attachment "can resemble a
  nipple or stalk"; *Linophryne* usually carries one male at the ventral midline; approached by a vehicle, a
  female beat her pectoral fins in phase and undulated her tail.
- https://en.wikipedia.org/wiki/Linophryne : females have "well-developed spines on the sphenotic bone and
  the preoperculum"; the esca is a "single nearly oval bulb".
- http://tolweb.org/Ceratioidei/22000 (Pietsch): head length usually over 40% of standard length; "Pelvic
  fins absent"; dorsal rays "12–22 in Caulophrynidae and Melanocetidae"; caudal rays nearly always 9; the male
  fuses by outgrowths "from the snout and tip of the lower jaw of the male".
- Reports of the August 2016 Azores footage of a living *Caulophryne jordani* with a male attached
  (https://www.livescience.com/62102-anglerfish-parasitic-male-video.html and two others, read as search
  summaries only): whether the points of light on the rays glow or reflect the vehicle's lamps is not settled.

Not verified at source: the gill opening behind the pectoral fin (taken from the round 14 brief).
Read on 11 Dec for round 13 and kept: the illicium is the first dorsal ray and the esca its tip; in
*Gigantactis macronema* it is "around 4.9 times SL".

**The creature is a composite, and that is my choice, not a species.** Body, head and esca of *Melanocetus*
(the black seadevil); the free thread rays of *Caulophryne* with a pale point at each tip; the skull spines of
*Linophryne*; a stalk longer than any of those carries, because the staging needs the light out alone (D232).
The one wrong thing comes from nature: a dwarf male fused to her belly by his face.

## What must exist

### Parts and what builds each

Three draws: one `makeRig` skin, one `makeStrands` mesh for every free ray, one esca mesh.

| Part | Anatomy | System |
|---|---|---|
| Head and body | One mass: head more than 40% of the length, a hump behind the skull, deeper than wide, the back edge of the hump carrying the spine as a row of knobs down to the tail stalk. Belly slack and hollow behind the throat, not round. Skull under the skin: a brow ridge each side, two sphenotic spines above the eyes, a preopercular spine at each jaw angle, a keel along the top of the hump. Lateral-line papillae in rows along the flank and round the eye. Skin folds behind the head. | A loft (sections along the body, each its own outline) with the relief displaced in; `rig.solid` on the body bone. Spines are cones on the same bone. |
| Palate and throat | The underside of the snout in front of the jaw hinge and the wall behind it, dished, near black. | Part of the loft, marked inner |
| Lower jaw | A U of bone with a deep skin pouch under it, longer than the upper jaw, so the lower rim stands outside the upper one. Mouth line 53 degrees above straight ahead when clenched; it rests 14 degrees ajar (the mouth never shuts: a cage of needles) and drops 72. | A shell turned about the hinge axis; `rig.solid` on the jaw bone |
| Gular skin | The loose skin between jaw and belly, in folds when the mouth is up, drawn out when it drops. | Two nested shells of revolution about the hinge axis, each on its own bone turning a third and two thirds of the gape, so they slide inside one another and cannot cross |
| Teeth | Lower about 14, 0.03 to 0.11 long; upper about 16, 0.02 to 0.06: uneven, thin, curved back, pale and glassy. Each on its own hinge: they lie back as the mouth works and stand again. | `rig.solid` per tooth on its own bone |
| Eyes | Tiny dull beads sunk in the skin. No iris, no ring, no follow. | Two small solids on the body bone |
| Gill opening and pectoral fins | A small paddle each side on a fleshy lobe, a dark slit behind it under a flap that lifts as it breathes. | `rig.blade` x2; the flap a `rig.solid` on its own bone |
| Tail stalk and caudal fin | A short thin stalk that bends; a ragged web between the bases of 8 rays. | `rig.rod`; `rig.blade` |
| Free rays | 17 dorsal, 15 anal, 8 caudal threads, each as long as the body or longer, a pale point at the tip. Furled along the body in the room, paid out in front of the calendar. They trail, swing late and billow; each has its own slow curl. | `makeStrands`; each point follows the body's pose of a little earlier, later toward the tip, at fixed segment lengths, pushed out of the body |
| Illicium | Thin stalk from a groove on the snout; it slides out of the groove to lengthen. Tip leads, root late. | `rig.rod` |
| Esca | A bulb with a crest fore and aft and a short papilla, a brighter core inside. The only saturated colour on the door. Three short filaments hang from it. | One mesh, emissive; the filaments are three more strands |
| Male | A dwarf a tenth of her length fused by the snout to her belly midline, on a short stalk of her skin. Hangs limp, swings late, his tail flicks now and then. | `rig.rod` on a lagged pose |
| Skin | Near black, a little mottle, wet. A faint cold grey rim so the outline can be found on black. Mouth lining near black, not red. Greys with the door (the kit's uniform). | `kit.mat` with `paint`; the lure's light is a term in the same shader |

Probe groups, one per organ: `body`, `jaw`, `tail`, `fins` (pectorals, gill flaps), `rays`, `lure`, `male`.

### Static form

She hangs in the middle of the room at about z -0.62, scale 0.9, mostly side-on with her head to the right
and turned a little toward the door, nose slightly up, jaw ajar, rays furled back along her, the male under
her. The dead esca hangs in front of her mouth, nearer the door than her head. Wholly inside the room and
clear of the folded boards. A pure function of settle = 1.

### Route out and size

`makeStage`. The lure leaves first through the mouth of the door on the stalk. The fish follows along
`stage.route`, three-quarter on, no larger than the opening lets her be while any of her is level with the
face. Out front she turns side-on and drifts left across the calendar, growing to about 3.4 times her room
size: body and tail about 2.3 doors, with the rays three doors or more (D231; `stage.maxScale` and
`stage.fitView` cap it where the view is tighter). She never comes at the viewer. Home: she turns away,
showing her back and tail, shrinks along the route and goes in head first with the rays drawn in after her.

### Beat script (8.8 s, one `makeBeats`, no clock stop)

| t (s) | beat | cue |
|---|---|---|
| 0.00 to 0.30 | The room and calendar dim. | |
| 0.15 | The ember in the esca lights. | tick |
| 0.30 to 1.20 | The stalk pays out through the door: the light is out in front of the calendar, alone. | creak |
| 1.20 to 2.90 | It hangs and wanders in front of the neighbouring doors. Two bait twitches. Nothing else is lit. In the room she turns to face out, unseen. | tick, tick |
| 2.60 to 3.20 | The head arrives in the opening behind the light: a shape against the pool of light on the calendar before the light reaches it. | scrape |
| 3.00 to 4.30 | She comes out three-quarter on under her own lure, growing; the stalk shortens into its groove. The rays pay out behind. | wet |
| 4.30 to 5.60 | Side-on, drifting left. Pectorals beat together, slowly. The jaw goes down like a drawbridge over 1.2 s, lit only by the esca; the teeth stand in a ripple from the corners. | creak, tick |
| 5.60 | The lure goes out. | tick |
| 5.60 to 6.25 | Dark. Only the points on the rays, drifting. | |
| 6.25 to 6.34 | The jaw shuts: heard, and seen only as every point whipping at once. | snap, thud |
| 6.45 to 7.50 | The ember comes back. Her mouth is shut and working, teeth lying back; she is already turning away. The rays sweep round after her; the male swings late. | wet |
| 7.50 to 8.80 | Home head first, shrinking; the rays are drawn in last; the light sinks to its ember; the room's light returns. | scrape, tick |

Order inside each exchange: the lure leads, then head and jaw, then the pectorals, then tail stalk, rays
and the male, each from the body's pose a little earlier.

### Hover and click

- Hover (woken): the ember brightens and the stalk carries the esca toward the pointer; she yaws a little
  toward it, the jaw drops a few degrees, the rays lift and spread. Stays grey.
- Click: replays from the clicked form with no jump (`fromStatic`, `fromWake`).

### Light

No run-time light is made. The esca is emissive and, while lit, borrows the one startup lamp
(`root.userData.glow`), so its light falls on her own face and on the calendar. The scene dims through
`root.userData.dim` from the start until she goes home. D233 alt: emissive only, no lamp.

### Nothing through itself

Designed in, then measured. Jaw, gular shells and throat are surfaces about one axis at separate radii.
A node script (`tools/d23-shape-check.mjs`) tests, over the whole range of gape and tooth fold the script
uses: every tooth against the opposite jaw's surface and against every tooth of the other row; the body's
surface against the jaw shell and gular shells. As built: every frame the rays, the lure's filaments, the stalk, the lure and the male are pushed out of
the loft itself (`SH.insideBody`), the lure's parts also out of an ellipsoid that holds the jaw's whole swing
and every tooth (`SH.MOUTH`), and the rays out of the tail stalk's flattened section. `tools/d23-self.mjs`
steps the running page through the performance and a wake and tests every such point against the loft, the
three shells at their gape, every tooth at its fold and the tail, and counts pops (a single-frame step of a
point in the body's frame that stands alone among the steps either side). It does not test ray against ray.
Out in front, a ray whose place is behind the calendar's face lies on the face; over the opening it dips in
only as far as it is from the lip. Figures are in the hand-over (`docs/rounds/r14/r14-d23.md`).

### Sound

As built, with the three recordings the door already had: three vibraphone notes while the lure is alone
(it lights, and each bait twitch); a low splash as she comes out; a lower, longer vibraphone note as the jaw
starts down, with two dry ticks as the teeth stand; that note cut when the lure goes out; nothing in the
dark until the two bone clicks 45 ms apart and a lower splash at the snap; one quiet note as the light
sinks at home. The plan's bowed low note under the turn away was not written. Checked from an offline
render (`docs/SOUND.md`); nobody has listened.

### Decision keys

| Key | Chosen | Alt |
|---|---|---|
| D234 | Round 14's seadevil (`day23-seadevil.js`) | Codex's angler (`day23-angler.js`), as handed over |
| D230 | An entity-system fish (whichever D234 picks) | The 5 Dec module, unedited (`day23-kit.js`) |
| D231 | Leaves the room and grows to about 3.4 times | Stays about the size of its door out front (1.5 times its room size) |
| D232 | The stalk is long: the lure comes out first and alone | Short stalk: lure and fish come out together |
| D233 | The lit esca borrows the startup lamp | Emissive only |
| D122.23 | No clock stop | The 5 Dec dead stop: the clock holds 0.45 s with the light out |

## Keep and rebuild

- **Keep:** the idea; the light out alone and first; the dark before the jaw shuts; from Codex's module the
  contract plumbing (static, wake and replay handling, the stage route, the lure-light shader term, the lamp
  hook, the probe groups).
- **Rebuild:** the whole creature, its materials, its route and its script. It no longer strikes at the
  viewer: it passes side-on and the jaw shuts in the dark.

## History

- 5 Dec: `day23-kit.js`, a dim point and a dark shape that never left the door.
- 11 Dec, round 13: `day23-angler.js` on the entity system, paused part-built.
- 14 Dec, Codex: finished that module on `feat/final-six` (`docs/rounds/r13/final-six.md`); its last edits
  (2f5b960) were handed over unchecked.
- 14 Dec, round 14 (agent r14-d23): `day23-seadevil.js` and `day23-seadevil-shape.js` behind D234, built from
  this list; the lure hangs up and to the left over the next door (16 on the desk layout) so its light reads on the doors beside it.

## Open questions for Robin

- None blocking. The readings that are mine are marked above and listed in the hand-over.
