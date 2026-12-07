# Day 4: The present

**The idea:** a proper little Christmas present with a bow flies out of a cracked hole, grows, unties itself
and unwraps into a horrible geometric crown full of eyes, while tendrils shoot out and grapple the calendar.

Door: 1x1. Room: red papered wall with a cracked hole (unchanged). Code: `public/js/horrors/day04.js` on
master; WIP 039ff6d on r6-b. Material panel, presentFor 4.4, replayFrom 2.55.

## Robin's words

- 2026-12-05-142805 +94s to +110s: *"little Christmas present that kind of unwraps into this horrible,
  terrifying geometric form"*, the ribbon unties, *"inside should be just eyes. loads of eyes"*, tendrils
  *"snake around on the outside ... if some of the doors are open it snakes inside of the other rooms"*,
  *"emerge from ... a broken cracked hole in the wall"*.
- 2026-12-05-153145: *"a proper little present with the bow around it"*.
- 2026-12-05-223307 +109s to +176s (frame 223500, door 4): *"I want more of it"*, *"the present to be bigger"*,
  *"pops out and grows three times in size"*; *"opens up very kind of jerkily"*; *"unfolds several times ...
  a cube, but it unfolds in a way that is unnatural"*; *"feelers ... slap out ... the thing in the movie"*,
  *"shoot out and attach to surfaces ... grappling hooks"*, *"maybe 10, 20 ... hitting the surfaces around
  it"*; *"the present has to fly out of the door, and it comes back in, and then when it folds back up, it
  just goes into present form"*; *"a ribbon around it which ties and unties"*; *"as it's static ... hovering
  in the space, rotating soft, slowly when you move the mouse over it"*.
- 2026-12-06-224128: *"for the present the tendrils aren't attaching that well to things. they're looking a bit
  glitchy as well."*
- 2026-12-07-090010: *"I like the present, the present's good. maybe make the box opening slightly smoother. the
  tentacles as well, there's a glitch, I think. I think you're trying to connect them to it. they don't have hooks on
  the end of them either. it's like the ends of them are sticky, not hooks. and the bubbly bits, the knobbly bits
  along the arms, can you make them kind of bubbly and dripping? and have them textured as well, like sort of
  different splotches and more kind of like not uniform pink."*

## What must exist

### Anatomy

- **The box.** A cube of six panels (lid, four walls, base), red paper with a printed pattern, hinged at the
  edges. Each wall is not one panel but a fold chain: 3 to 4 panels hinged end to end, so a wall unfolds
  "several times" into far more paper than the box holds. The crown is the unfolded state: every fold at a
  wrong angle, hard planes, no curves. Hinges are rigid rotations, one solver per wall chain.
- **Ribbon and bow.** A gold ribbon both ways round the box (two closed strips that follow the box faces),
  a knot and two bow loops on top, two tails. The bow is a short chain per loop so it can pull through. The
  ribbon can untie (loops pull through, knot slips, strips slide off) and tie again in reverse.
- **The knot of eyes.** 20 to 30 shared eyes packed in a ball inside, more set on the inner faces of the
  walls. Different sizes. They open in a cascade, glance, then all turn on the viewer at once.
- **Feelers (grappling tendrils).** 12 to 16 limbs (Robin: "maybe 10, 20"), each a chain of 12 to 16 points,
  thin, with a soft sticky pad at the tip (D108; a hooked tip with barbs before 7 Dec). They are limbs with lead and lag (the r6-b lesson): the tip
  leads, the root follows, one solver per feeler. Tips that land stick to the surface they hit.
- **The cord.** One thick flesh chain from the base of the box back into the hole, always attached.
- **The wall.** The cracked hole and broken plaster are room dressing and stay as they are.

### Static state

The closed present at its gift size, bow tied, hovering just off the floor of the room, turning slowly. The
cord runs back into the hole. Feelers fully inside. (Robin: "hovering in the space, rotating".)

### Presentation (beat script; proposed 6 to 7 s, clamped to 9)

| t (s) | beat |
|---|---|
| 0.00 | The plaster gives in three frames (crumble); the present noses out of the hole on its cord. |
| 0.30 to 0.90 | It flies out of the door (Robin: "fly out of the door") on a curved track to a point in front of the calendar, growing to 3x as it comes (Robin: "pops out and grows three times"). Brakes into its stop (D106; it stopped dead before 7 Dec). |
| 0.90 to 1.40 | The bow loops pull through in two cuts; the knot slips; the ribbon slides off and falls, hanging from the cord. |
| 1.40 to 2.40 | The unfolding, in held steps, several times (Robin): lid flips, each wall drops open, then its fold chain keeps opening panel after panel into the crown. Each step is a quick hinge move, 0.18 s from rest to rest with a slight overshoot, and a hold (D106; before 7 Dec each left at full speed and was done in 0.07 s). |
| 1.80 to 2.60 | The eyes open in a cascade as the walls fall and swell outward; they glance, then all turn on the viewer at once. |
| 2.40 to 3.40 | The grapple: feelers shoot out in quick succession, each tip slapping onto a surface (the calendar face, a neighbouring door's frame, the sill) and sticking. Where a neighbouring door is open, a feeler goes in (kit.neighbours()). |
| 3.40 to 4.60 | Held: the crown hangs in front of the calendar on its stretched feelers, which flex as it breathes; one feeler taps. |
| 4.60 | It holds on 0.4 s longer, still breathing and creeping; no dead stop (D122.4; a 0.4 s dead stop before 7 Dec). |
| 5.00 onward | Return (Robin: "it comes back in, and then when it folds back up, it just goes into present form"): feelers let go and whip back in; the crown folds up in reverse; the ribbon ties itself back round; it shrinks and flies back through the door into the room. |

Size: Robin asked for 3x. r6-b's hand-over recommends opening at 1.6 to 2x, or keeping 3x with crown paths
that never pass through the calendar's front or the boards. Outside the room the size is free; the crown
must not intersect the solid front. Nothing passes through the boards.

### Mouse-over and click

- Woken (static): the present turns slowly towards the pointer, a little faster than its idle turn (Robin:
  "rotating soft, slowly when you move the mouse over it"); the bow loops lift a little.
- Click: replay from the fly-out (0.3 s), starting from the hovering present.

### Light

Emissive only: the eyes' glints, a faint glow from inside the box as the lid lifts, the gold ribbon's sheen
from the room's existing light. No run-time light.

### Sound cues

- crumble at the hole (0.0).
- snap at the fly-out's stop.
- tick per bow cut.
- creak for each unfolding step (panel material); thud on the last.
- wet at the eye cascade.
- snap for each feeler landing (a few a second at most; group them).
- scrape on the return.

## Keep and drop

- **Keep from 039ff6d:** the timing skeleton, the flight tracks, the hovering static state and look() spin,
  the ribbon tie and untie, aimFeeler and the surface probes.
- **Drop:** feelers as straight rays; they become limbs with lead and lag. Any crown path that passes through
  the calendar front (r6-b failed the clip check on 112 frames). Aim for about 9 snaps in total, not 20 cues.

## Round 11 (7 Dec)

Each change is its own decision key; `?decide=Dn:alt` gives the 6 Dec behaviour.

- **D107, the feeler glitch.** A feeler point behind the face outside every opening takes the shortest way out of
  the calendar's body, not a jump into the present's own room; a held tip stays where it holds. Tip jumps 664 to 137
  (largest 4.04 to 0.099 a frame), stretched links 2614 to 248 (longest link 9.26 to 0.65).
- **D106, a smoother opening.** The fly-out brakes into its stop; the bow loops draw in over 0.12 s; the lid, walls
  and folds each open over 0.18 s from rest to rest with a slight overshoot, on the same beats and sounds. Over the
  box (centre, wall tips, lid tip), stepped at 60 fps, the largest change of step from one frame to the next: in the
  fly-out 0.544 to 0.057, in the unfolding 1.037 to 0.135; the slide starts at about 0.004 a frame, not 0.023 from
  rest.
- **D122.4, no freezes.** No 0.4 s dead stop at 7.1 s (it holds 0.4 s longer, still moving); the settle is one ease,
  not eight held steps; the growths' legs ease off and on. Everything still (every tracked point under 0.0005 a
  frame) for 6 frames or more: before, 23 frames at 7.13 s and held steps of 7, 10 and 25 frames in the settle;
  after, none until the settle's last ease into rest, under 0.0005 from 9.8 s to the end at 10.58 s and slowing all
  the way. Largest change of step on the way back 0.040 to 0.022.
- **D108, sticky ends.** Each feeler ends in a soft round pad, not a hook: a bulb in flight, flattened and spread on
  what it holds, swelling a little while held; let go, it pulls off on a thread that thins and parts, and leaves a
  wet print that shrinks away. The feeler's tube keeps its pointed end under the pad: a round end is built along the
  last link and stretched with it (about 2.8 times here), and reached up to 0.10 behind the calendar's face (180
  frames through the face, walls and neighbours' boards in clip before this was found). clip 0 of 711 frames, clip
  --wake 0. Swellings mesh peak 86 of 344 instances (82 of 320 with the hook), prints and threads included; no new
  lights.
- **D109, bubbly and dripping.** Two or three round bubbles over each swelling, pulsing on their own beats; under
  about half of them a drop gathers, draws out on a thread and falls, or runs down the face where the feeler lies on
  it. Peak instanced triangles 57,560 (bubbles and drops 172 of 320 at 180 triangles each), against 112,040 for the
  alt, whose swellings mesh draws every slot.
- **D110, splotches.** The flesh is mottled in bruise purple, raw red and a pale sickly yellow-pink with a darker
  speckle, each feeler with its own pattern; it greys to the same pale grey as before at rest and when woken. At
  grey 1 the mottle mixes back to the flat colour exactly, so the grey at rest and when woken is the old one (the
  gates read grey 1 at rest). No new geometry; peak instanced triangles unchanged. With all six of D106 to D110 and
  D122.4, gates on desk, portrait and WebGL2 pass with no page errors: portrait p50 8.4 ms, p95 18.1 (15.8 and 25.1
  on master the same morning, load 7 to 8 both times, so the difference is mostly load); wake no fails, median 8.3
  ms.

## Open questions for Robin

- 3x the whole way, or 3x closed and 1.6 to 2x once the crown opens (so it stays clear of the front)?
- Do feelers into open neighbouring rooms stay as they are, or grapple the calendar face only?
