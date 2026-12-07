# Day 8: The long one

**The idea:** a long segmented eel with five red eyes a side slides out of the top wide door at a dead even
speed, swirls in front of the calendar, rears up and stares, glistening with poison.

Door: 2x1, the top wide door (after the swap with 10 in f21ea05). Room: cavern (unchanged; Robin's hazy
green clouds are a room request). Code: `public/js/horrors/day08.js`, 369b253. Material flesh,
presentFor 5, replayFrom 0.02.

## Robin's words

- 2026-12-05-223307 +361s (frame 223910, then in the bottom wide door): *"really good ... needs a bit more
  work ... swirl around and swirl around"*; *"five red eyes on each side of its head that kind of blink in
  series"*; *"glisten ... covered in a sort of luminescent, poisonous material"*; the cave *"bioluminescent ...
  glowing ... creepy"*.
- 2026-12-05-233423 +0s to +15s (frames 233427, 233433): *"number eight is good"*; the background *"more hazy
  ... green turbulent clouds"* (a room change); *"The snake as well isn't terribly clear ... I need to rework
  it"*.

- 2026-12-06-162956 (voice note): *"Eight, I think we do eight entirely, try and figure out how you'd present
  something like that a bit better. Change the background as well into an aurora borealis, like it exists in the
  sky with the aurora. ... Or maybe actually have something in the distance, like a full thing, just loads of
  tentacles, kind of emerging from a stormy, a sort of a foggy bank. Like have a sort of a flowing fog and have
  these massive tentacles kind of hooking in. Or have a sort of building emerging from the fog and this is kind of
  reaching at the fog and smashing it to pieces."*

- 2026-12-06-214832 (voice note): *"You need to rebuild 8."* *"8 is nothing."* *"It's good effort, but it
  doesn't..."* *"It's not the quality of our world."*

- 2026-12-06-224600 (voice note, with the old day 8 open): *"I want 8 to be a real fuller moment. I want it to
  be like just loads of tentacles slapping out almost like it's trying to escape, and you see this massive kind
  of it's like it's too big to get out the window and you see its like jaws snap like snapping repeatedly like
  three or four times or five times, and it's like all tongue and saliva pouring out, and it snaps snaps snaps
  and then it disappears and splashes away into the ocean like its tentacles kind of slither back in"*

## The maw (D87, 6 Dec, night)

Behind its own key, D87; `?decide=D87:alt` is day 8 as it stood (the reach below, or the eel with D20 reverted
as well). Code: `public/js/horrors/day08-maw.js`; `day08.js` picks. Name "The maw", presentFor 8.2, replayFrom 0.
The room is the aurora, unchanged. It follows Robin's 22:46 words above, beat for beat.

- **Arms.** Eight jointed rods in one rig (`entities/rig.js`), 22 bones each, 3.4 long. Each has its own curve
  (centripetal Catmull-Rom through nine points): in through the back of the room, down a lane in a corner beside
  the head, out of the opening, over the lip, and then either reared in the air or lying on the calendar's face.
  The joints sit at fixed distances down that curve from the root, so an arm goes over the lip by its length and
  never through anything; `kit.keepOut` is not used, so its single-frame jumps cannot happen. A slap moves only
  the points beyond the lip, in about a tenth of a second. Six arms slap the face (left, down-left, down,
  down-right, right); two lash in the air above, because door 8 is in the top row. Outside the door an arm swells
  to twice its girth. Painted from its own uv: dark and blotched above, pale below with two rows of suckers.
- **Head.** Two rigid shells (upper and lower jaw, a half dome each with the roof or floor of the mouth inside)
  on one hinge, a bulk behind them that fills the window, needle teeth, an eye on each side of the snout. It
  moves only along the room's axis. This door's folded boards stand inside the room at the left (x -1.08 to
  -0.83), so the head is centred 0.14 to the right and is 1.56 wide in an opening of 2.15. The jaws are 1.3
  long and the room is 1.29 deep: rammed in, the hinge is 0.42 inside and the jaws are out through the door,
  which is the only place there is height for them to open. The rest of the animal is never seen.
- **Tongue.** One flat rod on the floor of the mouth, out over the front teeth and hanging, with a sway.
- **Spit and the splash.** One instanced mesh of 106 small spheres: six strings between upper and lower teeth
  that thin and break as the jaws open, four runs of drops off the lip and the tongue, and sixty drops thrown
  up from the back of the room when the head goes. A drop is hidden wherever it would not be in open space.
- **Static.** No head. The eight tips hang in from the sea at the back and lie on the floor of the room; grey.
- **Presentation (8.2 s), one script of beats** (`entities/beats.js`): the tips stir (0.38); four arms come out
  and slap down (1.11), then the other four (1.56); they beat on the face again (2.05, 2.57); the head is rammed
  into the window (2.2 to 2.6); the jaws open, tongue and spit (3.0); four snaps, quicker each time, each with a
  shove forward (3.80, 4.25, 4.65, 5.03); it gapes while all eight arms rear and come down together (5.55); a fifth
  snap (6.08); the head is pulled straight back out (6.2 to 6.62) and the sea goes up (6.52); the arms are
  dragged in after it, writhing (6.5 to 7.97).
- **Wake.** The snout slides in at the back of the room, jaws a little apart, eyes on the pointer; the tips
  creep forward.
- **Sound cues** (`kit.cue`): 'thud' on each slap and on the ram, 'snap' on each jaw snap, 'wet' on the arms
  coming out, the tongue and the splash, 'creak' as the jaws open, 'scrape' as it is dragged back.

### The fog bank (D124, 7 Dec)

Robin, notes 2026-12-07-115051 (*"it should be coming out like a sort of foggy bank ... make a kind of sort of
liminal fog layer"*) and 133727 (*"the whole box is just full of fog, and you can't see like the plane that is
clipping through"*). `?decide=D124:alt` is the aurora as before.

- **The plane he saw** was the aurora space's portal card (`interiors.js`, `portalCard`): the flat sheet at the
  room's back that every beyond-the-window space is painted on. Woken, the maw's head sits at 0.42, which puts most
  of it behind that card, so the card cut the head and the green sky showed through the open mouth and over the
  lower jaw. It was the room's back, not a stray mesh.
- **The room** (`interiors.js`, `fogbank`; colour in `world/fogbank.js`). The card is fog: a dark grey-green base
  lifting towards a paler glow low in the middle, under four layers of noise at different depths of parallax,
  each drifting its own way and slower the further back. No sky, no tower, no light added.
- **The head in the fog.** Every material on the maw is mixed towards the same fog colour, read along the same
  ray, by how far behind the opening that point is (nothing at the door, nearly all at the card), with drifting
  noise in the depth. So the snout comes out of the bank first, the head is never cut off at the card, and fog
  meets fog where it was. The SSGI bounce is fogged by the same amount.
- **Wisps.** Ten soft sheets of fog colour, one instanced mesh, curl out over the lip round the head as it rams in
  (from 2.3 s) and as it pulls out (from 6.2 s), and a wreath of fog thickens on the head's back half on its way
  out. They fade where they would cross the head. Hidden at rest.

### The flesh head (D125, 7 Dec)

Robin, notes 2026-12-07-115051 (*"it looks a bit cheesy, though. can you really kind of do a higher quality
head?"*) and 133727 (*"it just looks really cheesy and cheap ... pretty horrific"*). `?decide=D125:alt` is the
smooth head as before. Motion, colours at rest and woken, and lights are unchanged; only shapes and surfaces.

- **Hide.** Both shells are displaced by value noise: lumps, ridges and folds, strongest at the mouth corners and
  nothing on the lip line, so the jaws still close. Wetter and less rough than before. The pale lip band is gone.
- **Gums.** A swollen raw tube along each jaw (`gumOf`), with a collar round each tooth where it comes out.
- **Teeth.** Uneven in length and lean, hooked inwards; about one in five snapped off short and jagged, about one in
  three with a second tooth behind it. Stained at the root, with cracks.
- **Mouth.** The roof is ridged across like a palate. The throat is a ringed tube going down into the head, dark red
  to black with depth, in place of the shallow cup.
- **Eyes.** Slit pupils.

### The herald (D88's alternative)

The first rebuild that night, before the 22:46 note: an oarfish, one silver ribbon of 115 bones with a crimson
fin, that pours out of the door and drops its jaw (`public/js/horrors/day08-herald.js`, `?decide=D88:alt`). Set
aside when Robin described the maw. It was run and looked at but never measured with `clip.mjs`.

## The reach (D20, 6 Dec)

Behind its own key, D20; `?decide=D20:alt` is the eel in the cavern as landed before, and everything below this
section describes that alternative. Code: `public/js/horrors/day08-reach.js` (the eel is `day08-eel.js`;
`day08.js` picks one). Name "The reach", presentFor 5, replayFrom 0.

- **The room** (`interiors.js`, `aurora`; the room freeze is lifted for day 8 only). A night sky with three
  curtains of aurora, green going violet upwards, drifting, over a fog bank that flows sideways in two layers,
  its top lit green. Out of the fog stands a dark tower with a stepped crown and a few lit windows. On a 36 s
  cycle five vast tentacles, far off, rise out of the fog, hook round the tower and squeeze; the crown shears off
  in eight blocks that turn as they fall into the fog; the tentacles sink, the fog surges over the stump and the
  tower stands whole again. The aurora is the light on everything there: the fog's top, the tentacles' top edges,
  the tower's flank. No eyes anywhere. D50 gives the space day 8's own lag, turn and layer depth.
- **The entity.** Three tentacles rooted behind the back wall (the wall is open round each root,
  `root.userData.through`), one rig rod each (12 bones), near-black skin with rows of print, the aurora's green
  as a faint emissive and a lighter underside, and rows of pale suckers along the underside (instanced). The
  green on the skin is the aurora spilling into the room; no light is added at run time.
- **Static.** All three lie coiled on the floor of the box, tips curled; grey.
- **Presentation (5 s).** The thin one creeps forward along the left wall from 0.15 s and its tip feels at the
  folded door, then strikes it (a tick). The big one rises from 0.3 s, out of the window in a question-mark
  arc towards the viewer, then whips up and over the top of the frame (jhk into the dead stop: everything stops
  for 0.4 s at 2.05 s), and snaps its hook down onto the face (2.48 s). The right one creeps out round the right
  edge of the opening and grips the face. The thin one knocks the door again (snap, 3.28 s). The big one lets go
  at 3.0 s and slides back in; the right one slips down the face and lunges back in at 4.15 s; all three creep
  back to their coils. Tips writhe all the way and now and then yank (a tick on each).
- **Wake.** The tips lift and turn a little towards the pointer.
- **Sound.** wet as it starts and as the hook lets go, creaks as the big one and the thin one strain, the thud
  at the end of the whip, the snap of the hook, ticks on the door and on each yank, the right one's snap as it
  lunges back. 16 cues.
- **Contact.** Every point from the third bone on is kept out of the face, lip and folded boards (kit.keepOut),
  pressing at the tips; the thin tip's knocks touch the folded door and the room.

## What must exist

### Anatomy (eel/fish, shared with 23)

- **Spine.** One chain of about 24 vertebra nodes, head to tail, driven as a follow-the-leader path: the head
  is steered, every node behind it follows the head's track at a fixed spacing. One solver for the whole
  spine. Length about 4 while present (LEN 4.15 now).
- **Body.** A tube swept along the spine (161 rows now), radius tapering to the tail, slightly flattened
  side to side, with segment rings (a shallow groove every few rows) so it reads as segmented.
- **Head.** A distinct wedge with a jaw that can part, wider than the neck, so the silhouette reads as a
  head and not the end of a tube.
- **Eyes.** Ten small red eyes, five a side in a row down the head, each with a lid; they blink in series
  front to back (Robin), and six search while the last pair stays on the viewer.
- **Flank lights.** A row of glowing dots down each flank (22 now), emissive.
- **Skin.** Dark, wet and glistening with a luminescent green film (Robin: "poisonous"). The read Robin calls
  unclear needs a **strong rim** (a fresnel emissive edge in the film colour) and a **simpler skin** (fewer,
  larger markings); that is the r6 hand-over's diagnosis.

### Static state

Coiled small on the tray floor, head resting on the coil, eyes sunk shut.

### Presentation (5 s)

| t (s) | beat |
|---|---|
| 0.02 | The eyes crack open in series, front to back. |
| 0.10 to 1.40 | The body slides out over the sill at a dead even speed, like a thing drawn on a line; the head is yanked sideways now and then by something else. Its bends brush the folded boards. |
| 1.40 to 3.00 | The swirl (Robin: "swirl around and swirl around"): out in front of the calendar the head leads a wide loop and then a second, tighter one, the body following its own track. |
| 3.00 | It gathers, rears into a tall curve and stops dead; back in the box the tail tip lifts to point the same way. |
| 3.00 to 4.00 | Six eyes search in quick jumps; the last pair never leave the viewer. The eyes blink in series once. |
| 4.00 | Its neck is suddenly longer and its head tilted (one cut). |
| 4.00 to 5.00 | It draws back along its own track on held frames, still watching. |

The body may go well outside the room; no segment passes through the calendar front.

### Mouse-over and click

- Woken: the head lifts off the coil a little and the front eyes open on the pointer, then blink in series.
- Click: replay from 0.02.

### Light

Emissive only: flank lights, the eyes, the rim of the film. The film's glow may pulse slowly head to tail.
No run-time light.

### Sound cues

- wet as the eyes open.
- scrape for the slide over the sill (one long cue at the start, then quiet).
- thud at the rear and stop.
- snap at the neck cut.

## Keep and drop

- **Keep from 369b253:** the even-speed slide with sideways yanks, the rear and tail echo, the stepped
  withdrawal along its own track (the coordinator kept it in #72), ten eyes blinking in series.
- **Drop:** the busy skin that makes it hard to read; the rebuild leans on silhouette (head shape, rim)
  instead.

## Open questions for Robin

- The hazy green clouds are a room change; rooms are frozen this round. Confirm it waits.
