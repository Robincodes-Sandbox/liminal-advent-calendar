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
  `root.userData.through`), one rig rod each (18 bones, 14 sides), each with its own outline: the big one a
  stalk that ends in a club, the right one a heavy arm, the thin one a whip (D75). The skin is wet, pale and
  cold grey with dark indigo saddles, a bone-pale underside and a green rim where the aurora catches its upper
  edge (D74), with two staggered rows of pale suckers along the underside (instanced). The green on the skin
  is the aurora spilling into the room; no light is added at run time. The look pass below has the detail and
  what each alt brings back.
- **Static.** All three lie coiled on the floor of the box, tips curled; grey.
- **Presentation (5 s).** The thin one creeps forward along the left wall from 0.15 s and its tip feels at the
  folded door, then strikes it (a tick). The big one rises from 0.3 s, out of the window, and rears up over the
  top of the calendar, seen from the side (D76; jhk into the dead stop: everything stops for 0.4 s at 2.05 s),
  then snaps down hooked over the top of the frame with its club flat on the face (2.48 s). The right one
  creeps out round the right edge of the opening, goes along the face over door 19 and grips it. The thin one knocks the door again (snap, 3.28 s). The big one lets go
  at 3.0 s and slides back in; the right one slips down the face and lunges back in at 4.15 s; all three creep
  back to their coils. Tips writhe all the way and now and then yank (a tick on each).
- **Wake.** The tips lift and turn a little towards the pointer.
- **Sound.** wet as it starts and as the hook lets go, creaks as the big one and the thin one strain, the thud
  at the end of the whip, the snap of the hook, ticks on the door and on each yank, the right one's snap as it
  lunges back. 16 cues.
- **Contact.** Every point past the root is kept out of the face, lip and folded boards (kit.keepOut),
  pressing at the tips, at its own swollen radius plus a margin in front of the face; the root's points are
  held off the floor of the box (D75). The thin tip's knocks touch the folded door and the room.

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
