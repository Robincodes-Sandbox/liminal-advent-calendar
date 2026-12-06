# Day 13: The wheels

**The idea:** wheels within wheels: five burnished metal rings pinned like a gimbal, their rims full of
different eyes, two razor-fine blades whirling between them, a biblical angel at twice the size.

Door: 1x1. Room: blue-grey institutional paint (unchanged). Code: `public/js/horrors/day13.js`, af81789.
Material metal, presentFor 7.4, replayFrom 0.12.

## Robin's words

All from 2026-12-05-223307 +551s to +557s (frame 224207, door 13), all answered in af81789:

- *"This thing, I like this thing. Give that three more seconds, make it really metallic, almost like two more
  series of rings, more eyes kind of darting around"*.
- *"Make some of the rings spin incredibly fast ... it would get chopped off ... a couple of very fine rings that
  look extremely sharp"*.
- *"Click on it, make it come out, make it twice as big when it comes out"*; *"different eyes on each level"*;
  *"Think like Biblical Angel ... That level of terror"*.

## What must exist

### Anatomy (hard shell and rings)

- **Rings.** Five nested rings, each a torus with a flattened, bevelled cross-section, pinned to the one
  outside it on a pin axis (a gimbal). Each keeps to its own shell of radius, so whatever the angles nothing
  passes through anything else. One rotation per ring; rigid.
- **Blades.** Two fine toothed blades, very thin rings with a knife edge and teeth, folded flat between rings
  until they flick up. Each stands across the pin axis of the ring inside it and spins in its own plane.
- **Eyes.** Rims full of eyes, instanced, a different kind on each ring (Robin: "different eyes on each
  level"): for example round and staring, slit and darting, many small and blinking in waves. The middle eye
  at the centre is the shared eye (eye.js).
- **Surface.** Burnished metal: high metalness, low roughness, anisotropic streaks along each ring, engraved
  bands. Blades brighter and sharper-edged.

### Static state

The rings locked flat on the tray floor, blades folded, every eye shut.

### Presentation (7.4 s)

| t (s) | beat |
|---|---|
| 0.30 | Snaps up onto its edge; the outer ring swings side-on. |
| 0.36 to 0.86 | Creeps back against the folded boards, scraping them. |
| 0.55 to 0.80 | The inner four unlock onto their own axes one after another. |
| 0.86 to 1.00 | Lunges out of the door. |
| 1.10, 1.42, 1.76 | Grows in three snaps to twice its old size (Robin: "twice as big when it comes out"). |
| 1.50, 1.62 | The blades flick up across the rings and start to spin. |
| 1.10 to 5.70 | Hangs in front of the calendar, swaying; the heavy outer rings turn on their own clocks; the inner three spin up one after another until they whirl (2.75, 2.90, 3.60); eyes open in no order, each ring's eyes darting in their own way. |
| 5.70 | Everything stops dead, whirling rings and blades included; every eye turns on the viewer, pupils wide. |
| 6.10 | A jolt; the eyes shut. |
| 6.45 to 7.40 | Shrinks and is snatched back in; blades fold; rings lock flat one after another; it drops (7.02) and rattles down like a coin. |

### Mouse-over and click

- Woken: the lids part a little and the middle eye opens and follows the pointer.
- Click: replay from 0.12.

### Light

Metal reflects the room's environment; the blades may carry a thin emissive edge so they read as sharp.
No run-time light.

### Sound cues

- snap at 0.30, and at each of the three growth snaps.
- scrape on the boards (0.36 to 0.86).
- tick for each ring unlocking.
- metal creak as the inner rings spin up (one, not per frame).
- thud at the dead stop; crumble or tick in the coin rattle.

## Keep and drop

- **Keep from af81789:** the whole beat script, the nesting rule, the different eyes per ring, the size growth.
- **Change:** the fast spin. With a whirling ring the lab reports failures on J1 to J3 (smoothness) and S7/S8
  (lulls, longest hold): a probe on a fast-spinning rim reads as rough, stepped motion. Spin the ring's texture and teeth in the shader (a UV
  rotation along the ring) while the mesh turns slowly, or give the lab a "spinning part" class it leaves out
  of J and S checks.

## Open questions for Robin

- Spin in the shader, or should the motion checks exempt spinning parts? (A decision for Robin or the
  coordinator; both look the same on screen.)
