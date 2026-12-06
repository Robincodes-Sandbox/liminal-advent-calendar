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
