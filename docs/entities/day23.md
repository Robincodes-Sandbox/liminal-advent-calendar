# Day 23: The lure

## 14 December

The light now travels ahead of the skull as the fish shoulders through the opening. A wider turn
gives the tail room. Each link follows an earlier head direction while keeping its length.
The fluted jaw and the gill lights pick out the near side. The vibraphone cuts off at blackout.
A splash and two bone clicks mark the strike. The hooks for the motion lab distinguish the head,
jaw, tail, fins, lure and eyes. See [the checks and frames](../rounds/r13/final-six.md).

## Original round 13 brief

**The idea (unchanged):** an anglerfish in a black hold lights its lure, follows it out, dangles it in
front of you, then strikes out of the dark with its jaw wide.

Door: 1x1. Room: black hold (unchanged, `interiors.js` not touched). Round 13 rebuild on the entity
system: `public/js/horrors/day23-angler.js`, picked by `day23.js` behind D230. The 5 Dec module is kept
unedited as `day23-kit.js` (D230 alt). presentFor 7.7, replayFrom 0. Keys D230 to D239 and D122.23.

## Robin's words

- No note on day 23 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- 6 Dec: *"they can move out of the room to grow i.e. floating in front of the calendar so they're not
  limited by size"*; *"use cutting edge animation techniques to preserve e.g. muscle mass, movement,
  highest quality skeletal physics"*.
- 5 Dec, form: *"still retaining our shading style overall but increasing realism of form and structure"*.
- 6 Dec, note 224128: *"take away any of the freezes"* (D122).
- Round 13, through the coordinator: one considered build, one form pass against the bar, then faults,
  checks, land.

## What the coordinator saw in the old module (round 13 assessment, `docs/rounds/r13/look/sheet-23.jpg`)

A dim point and a dark shape a few pixels across, never out of the door. Ticket #80: it scored 25 of 25
only because body, jaw, fins and tail shared one probe group.

## Anatomy read at source

Read on 11 Dec 2026:

- https://en.wikipedia.org/wiki/Anglerfish : the esca is "the tip of a fin ray, modified from the
  anterior (foremost) dorsal fin", the ray being the illicium; muscles "allow the esca to be positioned,
  extended, retraced, or waved in front of the mouth"; in the triplewart seadevil it is moved by "five
  distinct pairs of muscles, two intrinsic pairs and three extrinsic"; in many species it "may slot into
  a groove, trough, or cavity"; deep-sea escas "contain bioluminescent bacteria"; in *Gigantactis
  macronema* the illicium is "around 4.9 times SL"; the mouth extends round the front of the head; the
  teeth are "inwardly inclined" and can be depressed so prey slides in and cannot get out; jaw and
  stomach stretch, thin flexible bones, prey up to twice its own size; deep-sea forms have lost the
  pelvic fins and are weak swimmers; dark, grey to brown.
- https://en.wikipedia.org/wiki/Humpback_anglerfish (*Melanocetus johnsonii*, the model for the form):
  females have "short, globular bodies", "black soft-bodied", "large heads with a widened mouth that is
  nearly vertical", "long pointed teeth", "small, subcutaneous eyes", a short illicium ending in a
  bulbous esca with "compressed posterior and anterior crests", a "highly distensible" stomach; an
  ambush predator that sits and waits.

(Both pages were read through a fetch tool that summarises; the quoted phrases are as it returned them.)

What I take from them, and where I depart: the form is Melanocetus (globular, a face that is nearly
all lower jaw, a mouth line that runs steeply up); the stalk's length is Gigantactis's, not
Melanocetus's, because the staging needs the lure to come out alone (D232). Nothing here is from a
photograph or a paper; the two pages above are all I read.

## What must exist

### Parts and what builds each

One `makeRig` skin (one draw), plus the esca (one mesh) and two eyes (`eye.js`, lids off, one draw each).

| Part | Anatomy | System |
|---|---|---|
| Skull | A spheroid whose cross-section round the jaw hinge is a circle, so the lower jaw turns inside it without passing through it. Covers the top and back of the head and the gular pouch under the jaw. Inner surface: palate and throat, dark red-black. | `rig.solid` on the head bone; inner faces marked through the `under` attribute |
| Lower jaw | The whole front of the face: a quarter-spheroid scoop hinged at the cheeks, mouth line 35 degrees above straight ahead when shut (planned at 45; 35 keeps the shut lower fangs clear of the eyes and the stalk's base), underbite (its rim stands out past the upper lip). Opens 72 degrees. | `rig.solid` on a jaw bone, child of the head |
| Teeth | 15 lower and 13 upper needles of mixed length, long at the front and short at the corners, curved inward, each on its own hinge at the gum so it can fold inward (depressible). Lower ones pass outside the upper lip when the mouth shuts; upper ones go inside the lower jaw. | `rig.solid` per tooth on its own bone |
| Trunk | Short and deep, belly hanging below the line of the spine, tapering fast to a thin tail stalk. The belly swells and sinks (breath; distensible). Flattened side to side. | `rig.rod`, `across` and `girth` |
| Tail fin | A rayed fan. | `rig.blade` |
| Dorsal and anal fins | Small soft fins near the tail. | `rig.blade` each |
| Pectoral fins | Two paddles behind the head that scull out of phase. | `rig.blade` each |
| Illicium | A thin stalk from the top of the snout, extensible, the tip leading and the root late. | `rig.rod`, its middle on a spring |
| Esca | A bulb with a crest fore and aft, emissive; three short filaments hanging from it that lag behind its moves. | a mesh for the bulb; `rig.rod` x3 on springs for the filaments |
| Eyes | Two, small, round pupils, no lids, sunk in the skin; they shine back when the lure is lit. | `makeEye` |
| Skin | Near black with a little mottle, wet; a cold additive rim so the outline reads on black; the rim and the mottle grey with the door. | `kit.mat` with `paint` |

Probe groups, one per organ (ticket #80): `body` (head), `jaw`, `tail` (trunk to tail fin), `fins`
(pectorals, dorsal, anal), `lure` (stalk, esca, filaments), `eye`.

### Static form

The fish lies on the boards right of centre at about z -0.6, three-quarters on to the door, jaw shut
with the lower teeth standing outside the upper lip, the stalk drooping forward so the dead esca hangs
in front of its mouth, fins folded back. Scale 0.9: about 0.55 long, wholly inside the room and clear
of the folded boards. A pure function of settle = 1.

### Route out and size

`makeStage`: the head lifts off the floor to the middle of the opening, leaves through the mouth of the
door (`stage.route`), and hangs on the line from the door to the viewer. While any of it is level with
the face it is no larger than the opening lets a section of it be. Out front it is about half its full
size for the dangle; for the strike it comes at the viewer and grows to full size: the gape about 2.3
doors high (D231; `stage.maxScale` and `stage.fitView` cap it where the view is tighter). Home: it backs
in tail first, still facing the viewer, shrinking, along the same route.

### Beat script (7.7 s, one `makeBeats`, no clock stop)

| t (s) | beat | cue |
|---|---|---|
| 0.10 | The ember in the esca lights in one quick ease. Fins already sculling. | tick |
| 0.15 to 0.90 | The stalk lifts and feels toward the door; the head lifts off the boards. | |
| 0.90 to 1.55 | The stalk runs out through the door: the lure is out, alone, in front of the calendar. | creak |
| 1.55 to 2.20 | It bobs there and twitches twice like bait. | tick, tick |
| 1.90 to 2.50 | The fish comes up to the door after it, brushing the boards. | scrape |
| 2.50 to 3.30 | It glides out under its own lure and grows; the lure stays where it was and the stalk shortens. | wet |
| 3.30 to 4.45 | The dangle: lure between its face and you, the fish three-quarters on so its profile reads, a twitch (the lure follows the pointer only when woken: the contract gives no live pointer during a presentation); the jaw creeps open; the teeth fold in and stand again in a ripple from the corners. | tick, creak |
| 4.45 to 5.00 | The lure goes out (the room dims with it). The fish sinks back a little and the jaw gathers; it keeps sculling: no freeze. | tick |
| 5.00 to 5.28 | The strike: at the viewer, to full size, jaw to its widest, the stalk whipped up and back over the head out of the way. | wet |
| 5.30 to 5.39 | The jaw snaps shut on nothing; the lure flares back on. | snap, thud |
| 5.45 to 6.30 | It hangs, turns side on as it eases off, the jaw works once, the lure swings back in front. | wet |
| 6.30 to 7.60 | Home tail first, shrinking, still watching; the stalk draws in last and the lure dies to its ember. | scrape, tick |

Order inside each exchange (#80): the lure leads, then head and jaw, then the pectorals, then the tail:
the trunk's points are the head's pose some hundredths of a second ago, later toward the tail.

### Hover and click

- Hover (woken): the eyes turn to the pointer, the ember brightens, the stalk lifts the esca toward the
  pointer, the jaw parts a little, the fins scull slowly. Stays grey (the kit's uniform).
- Click: replays from the clicked form with no jump (`fromStatic`, `fromWake`).

### Light

No run-time light is made. The esca is emissive and, while lit, borrows the one startup lamp
(`root.userData.glow`) so its light falls on the fish's own face and on the calendar. The room dims
through `root.userData.dim` while the lure is out before the strike. D233 alt: emissive only, no lamp.

### Nothing through itself

Designed in, then measured: the jaw turns inside a body of revolution; tooth tips are tested against
the opposite jaw's surface at build across the jaw's whole range; the stalk and esca are kept outside a
ball round the head and whipped back before the jaw moves fast. The figures go in the hand-over.

### Decision keys

| Key | Chosen | Alt |
|---|---|---|
| D230 | The entity-system anglerfish (`day23-angler.js`) | The 5 Dec module, unedited (`day23-kit.js`) |
| D231 | Leaves the room; strike at about 2.3 doors of gape | Stays about the size of its door out front (1.5 times its room size) |
| D232 | The stalk is long: the lure comes out first and alone | Short stalk: lure and fish come out together |
| D233 | The lit esca borrows the startup lamp | Emissive only |
| D122.23 | No clock stop before the strike | The 5 Dec dead stop: the clock holds 0.45 s with the light out |

## Keep and rebuild

- **Keep:** the idea and its order of events; the lure leading its stalk; the dark before the strike.
- **Rebuild:** everything built: form, materials, staging (it now leaves the room), the script, probes.

## Open questions for Robin

- None blocking. The readings that are mine are listed in the hand-over.
