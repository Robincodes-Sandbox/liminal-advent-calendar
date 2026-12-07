# Day 12: The bloom

**The idea:** pale threads race out over the sill, then nine mushrooms punch up through the doorway on long
curving stems, open their green caps and breathe out spores towards you.

Door: 1x1. Room: brown damp wallpaper (unchanged; the fungus forest is a room request, WIP on r6-c a23b5cf).
Code: `public/js/horrors/day12.js`, master b5e3f9c. Material stalk, presentFor 4.4, replayFrom 0.2.

## Robin's words

- 2026-12-05-223307 +557s (frame 224213, door 12): *"I really like this one actually. Don't change it much.
  Just add some more detail ... The inside should be like a fungus forest"*.

## What must exist

Robin asked for little change. The rebuild is a port onto the shared system with more detail, not a redesign.

### Anatomy (branching, plus a particle swarm)

- **Mycelium.** Twelve pale threads (26 points each), chains that race out of the box, over the sill and down
  the front, branching once or twice near their tips (more detail).
- **Stems.** Nine long curving stems (65 points), each a chain with its own spring, a ring (annulus) about
  three quarters of the way up, a bulb at the base, fine fibrous striation along the length. Five are routed
  by hand so they clear the boards and the walls before they leave the opening.
- **Caps.** Each a surface of revolution, 13 rows outer and 10 underside, 64 round: starts as a closed egg,
  opens into a wide dome with an upturned edge, squashes on each exhale (volume kept: it widens as it flattens).
  Green, with seven warts each, and 16 gills underneath that glow.
- **Spores.** About 200 instanced spores, plus 72 glow motes, blown from the gills on each exhale and
  drifting with slow turbulence.
- More detail (Robin), all proposals: a veil torn at the cap margin, slime beads on the caps, a few small
  satellite buttons budding at the stem bases.

### Static state

A little cluster of short closed caps in the tray, threads curled on the floor.

### Presentation (4.4 s)

| t (s) | beat |
|---|---|
| 0.00 to 0.20 | The threads race out over the sill and down the front. |
| 0.20 to 1.20 | Four stems punch up in three jerks each (a crack, then a knock as the last lands); the rest push up smoothly and knock as the cap clears the lip. |
| 1.20 to 1.60 | The caps tear open. |
| 1.60 to 3.60 | Each stem takes a job for two seconds: one droops and snaps back, two pulse wetly, two nod, three sweep after the pointer, while every cap leans towards it. The caps breathe; each exhale blows a puff of spores. |
| 3.40 to 4.10 | The jobs ease off and the breath dies away in one ease, the spores still drifting (D122.12, 7 Dec; in its alt the breath dies in three held steps). |
| 4.00 onward | Settle: the caps close, the stems sink back, the threads draw in, each stage easing into the next (D122.12; in held steps in its alt). |

### Mouse-over and click

- Woken: the closed caps lean towards the pointer and one opens a crack, breathing out a thin puff.
- Click: replay from 0.2, blending out of the held static pose.

### Light

Gills and glow motes emissive. No run-time light.

### Sound cues

- snap per jerking stem's crack (four), thud for the last knock.
- wet for the cap tears and the pulses.
- No cue per spore puff.

## Round 11 checks (7 Dec, D122.12 chosen)

Before is the alt (`?decide=D122.12:alt`), after is D122.12; figures from the motion lab
(`tools/motion/out/day12/before-r11-alt` and `after-r11`).

- Longest run of frames where the largest step of any part is under 0.0005: none in the performance before or
  after; in the settle, 7 frames from 5.75 s before (a held step), none after.
- Largest change of step between frames: in the performance 0.299 at 2.2 s before and after (mushroom 9's cued
  snap back, untouched). In the settle it falls from 0.579 at 4.95 s (mushroom 9 stopping dead at the first held
  step, 0.584 to 0.005 a frame) to 0.062 at 5.62 s (the threads).
- Standards: 20 of 25 before and after, the same five fails with the same values (S17 crossing 21.7%, S18
  kissing 51.7%, S19 11 snaps, V2 47%, V3 0.22), all from the performance, which this key does not change.
  10 of 11 snaps cued; 7 cues in the busiest second. J1 0.23, J2 0.4, J3 0%.
- Clipping: 0 hits in 436 frames; with waking, 0 hits in 869 and the static form restored exactly (difference 0).
- Gate (replay, hover, open all, no console errors): desk, portrait and WebGL2 with no fails and no errors. Frame
  time p50 and p95: desk 8.4 and 18.6 ms, portrait 8.4 and 24, WebGL2 17 and 34.8. Waking (`tools/wake.mjs`):
  no fails, wake reaches 1, no clock restarts.
- Sound: no cue moved. Nobody has listened to it.
- Frames judged from: `docs/rounds/r11/shots/day12/desk-settle-after.jpg` (desk at 3.9, 4.5, 5.1 and 5.7 s, then
  the static form).

## Keep and drop

- **Keep from b5e3f9c:** all of it, as Robin asked.
- **Add:** detail only, as listed above.

## Open questions for Robin

- The fungus forest on r6-c a23b5cf was never checked or landed. Rooms are frozen this round: land it later,
  or now as a separate change?
