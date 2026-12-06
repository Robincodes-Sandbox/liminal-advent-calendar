# Day 6: Moths

**The idea:** a pinned moth opens its wings onto two eye-spots, and a glowing swarm of flat moths pours up out
of a night sky under the floor, circles wide and fast in front of the calendar, then swirls back inside.

Door: 1x1. Room: sky below (the floor open onto a night sky; unchanged). Code: `public/js/horrors/day06.js`,
e267c22. Material panel, presentFor 4.8, replayFrom REPLAY_AT (0.12).

## Robin's words

- 2026-12-05-223307 +237s to +301s (frame 223713, door 6): *"glow a lot more like purple and green and not be so
  regular"*; *"flutter a lot further around, like make the circle twice as big"*; *"very erratic ... even though
  they're flat they look really menacing and there's twice as much"*; *"they just stop and they sort of turn into
  little lines and disappear back in. So that's not great."*; *"fly back in and continue kind of swirling round
  and round really really quickly"*; *"when you move your mouse over them, they are swirling fast, as if you're
  terrified to go in there"*; *"When you click on them, they come out again"*, *"circle twice as fast"*.

## Status

e267c22 scored 24/25. The ring reached only 1.75x of the asked 2x because of the ±1.5 limit. That limit now
applies only to the static state, so the full 2x is allowed.

## What must exist

### Anatomy

- **Moths.** 40 (Robin asked for twice as many; e267c22 has 40), instanced. Each is a body (short capsule) and four wings, every wing a
  flat sheet hinged at the body, so the wing beat is a rotation, not a scale. Hindwings carry eye-spots
  that read as eyes. Flat is fine (Robin: "even though they're flat"); turning edge-on must not read as a line,
  so the wings never go fully edge-on to the camera except mid-beat.
- **Pinned moth.** One larger moth fixed to the back wall, wings shut, its hindwing eye-spots the anchor.
- **Glow.** Violet or green per moth along veins and fringe, emissive, uneven in strength (Robin: "not so
  regular").
- **Motion model.** A swarm, not a solver per moth: each moth is a point on its own wandering ring (centre,
  radius, tilt and speed drifting on its own slow noise), with a few going the other way; the wing beat has
  its own clock per moth. One shared update for the swarm.

### Static state

The swarm hung dead still inside the box mid-swirl, wings flat, the pinned moth among them.

### Presentation (4.8 s)

| t (s) | beat |
|---|---|
| 0.00 | The pinned moth's wings open in one cut: two eye-spots fix on the viewer. |
| 0.12 to 1.20 | Moths come up out of the sky one after another, more than could fit, out through the opening. |
| 0.50 to 3.20 | The wide circle: each on its own wandering ring round the door, twice the radius of the ring before e267c22, in front of the calendar and never through it, erratic speed changes and darts, backs and eyes turned to the viewer. |
| 3.20 to 4.40 | One at a time in no order, each is pulled back in through the opening and joins a tight, fast swirl inside the box (Robin: "fly back in and continue ... swirling"). No moth stops and fades out as a line. |
| 4.40 | The swirl stops dead in the air all at once, wings flat, every eye on the viewer; the swarm draws back a little deeper in steps. |

The pinned moth's wings jerk at the first few out and the first and last back in.

### Mouse-over and click

- Woken: the hung swarm spins up from where it hangs into the fast swirl (Robin: "as if you're terrified to go
  in there"), and settles back to the same places as the pointer leaves. look() must reach the same static
  positions when s.wake returns to 0.
- Click: they come out again (Robin), at twice the speed: replay from 0.12.

### Light

Emissive glow on veins and fringe only. No run-time light.

### Sound cues

- snap at the pinned moth's wing cut.
- tick in a sparse run as the first moths leave (a few a second at most).
- creak (panel material) as the swirl spins up under the pointer, once per wake.
- thud at the dead stop.

## Keep and drop

- **Keep from e267c22:** the 40 moths, the eye-spots facing the viewer, the wandering rings, the pull-back one at
  a time, the hung static swarm, the spin-up on hover.
- **Change:** the ring radius to the full 2x now that the room limit is lifted outside the static state.
- **Drop:** any return that collapses a moth to a line or fades it out.

## Open questions for Robin

- None new.
