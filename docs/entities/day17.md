# Day 17: The diver

**The idea:** a brass diving helmet walks out of the dark on six slate tentacles where a suit should be, and
its portholes fill with eyes pressed to the glass.

Door: 1x1. Room: universe (unchanged). Code: `public/js/horrors/day17.js`, 12a9abc. Material metal,
presentFor 4.4, replayFrom 1.0.

## Robin, 6 Dec 2026 (typed, outranks the anatomy below where they differ)

*"the diver idea is good, I like the idea of some sort of ominous squid creature with tentacles hanging down limply"*

- Keep the diver: the brass helmet, portholes and hose stay.
- The thing in the helmet is a squid. Ominous, not busy: it hangs or drifts with its tentacles dangling limp under the
  collar, heavy and slack, swaying with the body's motion and settling, rather than six legs walking with a role each.
- So the legs become hanging chains (the chain/tentacle pattern with gravity, mass and damping, not a gait). Life
  comes from small, slow movements: a curl that travels down one tentacle, a twitch at a tip, the body breathing,
  eyes at the portholes. It still floats out in front of the calendar per D5.
- Its rebuild belongs with the chains (batch B) rather than the skeletal limbs (batch A).

## Robin's words

- No note on day 17 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.

## Status

12a9abc scores 18/25. The legs cross and touch (S17/S18). The diver replaced the entity HORRORS.md lists for
day 17 ("the hole").

## What must exist

### Anatomy (shell or hard surface, plus tentacle chains)

- **Helmet.** Brass-rimmed, rigid: a dome, a collar ring, bolts, seven portholes (one large at the front, two at
  the sides, four smaller) with thick glass. Metal with patina.
- **Eyes.** One per porthole, pressed against the glass from inside; they fill in at once (all but one).
- **Legs.** Six slate tentacles of 26 rings, with nine suckers each, rooted round the collar. Each a chain with
  its own spring and its own role: walk, reach, probe, walk, flap, curl. Walkers plant their tips where the
  helmet will be (foot placement leading the body). The roots are spread round the collar and each leg keeps
  to its own sector, so no two legs cross on screen.
- **Hose.** A thick chain of 40 points from the back of the helmet into the dark behind the door; it can be
  yanked and drag.

### Static state

The small helmet slumped at the back on its tentacles, hose behind, one eye in the front porthole.

### Presentation (4.4 s)

| t (s) | beat |
|---|---|
| 0.33, 0.88 | Two lurches forward. |
| 0.95 to 2.05 | A long gathering walk, the walking feet reaching to where the helmet will be; the reach leg grips the lip (0.95, 1.5), the probe leg taps the boards and recoils (1.1). |
| 2.05 | Stops dead in the doorway (0.4 s). |
| 2.30 | Every porthole but one fills at once with an eye on you. |
| 2.62, 3.12 | The hose is yanked twice from behind; the helmet is pulled back and up against it, leaning on the boards; the curl leg snaps tight on the yank. |
| 2.82, 3.34 | The last porthole fills looking away, then turns. |
| settle (1.6) | The eyes go back into the dark, the legs go limp, the hose drags the helmet back in three pulls. |

Proposal: it may walk out over the sill onto the face of the calendar before the yanks, since it is free to
leave the room.

### Mouse-over and click

- Woken: the front eye follows the pointer.
- Click: replay from 1.0, the walk.

### Light

The portholes may carry a faint inner glow behind each eye (emissive). No run-time light.

### Sound cues

- creak and thud for each lurch.
- thud at the dead stop.
- creak for the reach.
- wet when the eyes fill; wet and tick for the late eye.
- snap and creak per yank; tick for the hose settling.
- creak for each of the three pulls home; scrape while dragged.

## Keep and drop

- **Keep from 12a9abc:** the beat script, the leg roles, foot placement leading the body, the hose yanks.
- **Fix:** S17/S18. Give each leg its own sector round the collar and keep its tip path inside it.

## Open questions for Robin

- Keep the diver, or go back to HORRORS.md's "the hole" for day 17?
