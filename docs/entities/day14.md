# Day 14: The neck

**The idea:** a small head with too many eyes rises out of a shaft on a long frilled neck, stares, tips its
head on its side, and hangs swaying in front of you.

Door: 1x2, tall (col 0, row 3). Room: shaft (unchanged): the back of the box is a traced window into the side
of a square brick shaft, amber glow far below, lightning from the open top. Cavity w 1, h 2.154, d 1.288.
Code: `public/js/horrors/day14.js` is the entry; `day14-neck.js` is the rebuild (round 12), `day14-tube.js`
the 5 Dec module (db3d453) moved and not edited, behind `?decide=D140:alt`. Material flesh, presentFor 4.8,
replayFrom 0.

## Robin's words

- No note on day 14 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- 6 Dec brief: *"everything else is also ok but I really want to improve the quality and standardise across
  the board"*.
- 6 Dec, note 162956, of the whole calendar: *"I think there's just too many eyeballs in all of this"*.
- 6 Dec, note 224128: *"take away any of the freezes"* (D122).
- 10 Dec, typed: *"ok let's work on the entities for 14, 15, 16, bring them up to the high standard of all the
  others plz"*.

## Status

Before (db3d453, round 12 baseline on this branch): 24 of 25 motion standards; the miss is S15 (counterpoint,
32% over 2 pairs). Dead stop 15 frames at 2.07 s (the hold before the cut). D122 measure: longest run of
frames with every probe under 0.0005 a frame, 15 at 2.07 s; largest change of step between frames 0.132 at
0.40 s (the first snap). Clip 0 hits in 460 frames. It is built on kit.js, not the entity system: a kit.tube
neck with a hand-made curve, its own five-mesh eyes (not eye.js), the motion on held tracks.

## What must exist (the rebuild)

One beat script drives everything. Each part is one system pattern; nothing is keyed per frame by hand.

### Parts

| Part | What it is | System pattern |
|---|---|---|
| Neck | One fixed-length spine, about 3.4 units, 18 bones, thick at the root (0.11) and thin under the head (0.045). It comes up out of the shaft through the back of the box: the neck is laid along a path that runs from deep in the shaft, up to an opening in the back wall low in the room (`root.userData.through`, the room drawn as it is), then on to the head. The last 3.4 units of that path ending at the head are the neck, so its length never changes: as the head rises the neck pays out of the shaft, as it settles it is drawn back in. | `makeRig` rod (18 bones, skinned on the GPU, one draw), control points on `makeSprings` with omega falling from head to root (tip leads, the thick end late), `followLeader` from the head for length, `keepOutChain` against the boards |
| Vertebral ridges | A dorsal ridge on every other vertebra (9), tall at the shoulders and small under the skull, bone-coloured | `rig.solid` on the rod's bones, so they ride the skin with no extra pass |
| Frill | A membrane down the back of the upper neck on 7 rays, each ray its own short spring hung off the neck's frame, so the frill answers every turn of the head a few frames after it (counterpoint, S15) and ripples | `rig.blade` per ray between ridges, ray tips on their own `makeSprings` (omega 9 to 14, a different one each, so neighbours never move alike) |
| Head | Small and long (half-sizes 0.15, 0.13, 0.2), skull plates on one bone at the neck's tip, a lipless slit of a mouth. The head turns on its own spring (orientation goal from the script, turned toward the pointer), separate from the neck's position spring | `rig.solid` on the head bone, orientation on a spring (quaternion goal, `makeSprings` on a look vector and an up vector) |
| Eyes | Five on the head, of three sizes, set unevenly round the front of the skull (D141; the alt has 13 and six along the neck opening late). They fixate and saccade on the pointer when it is over the canvas, and on the viewer when it is not; lids from the script | `makeEyes` (eye.js, instanced, two draws), placed each frame from the head's frame, `aim(target, t, {micro})` |
| Surfaces | Pale flesh neck (`skin`), bone ridges and skull plates (`bone`), the frill `petal` (translucent, a faint rim), no glow of its own | `makeMaterials`, all through the kit grey uniform so the static and woken forms are pale grey |

### Space

- It may leave its room and hang in front of the calendar (D142): the head goes out of the opening, up and
  forward over the face, and hangs about 0.9 in front of the boards, at most 1.4 above the door's centre.
  The stage (`makeStage`) routes it out through the mouth and keeps it inside the view on desk and phone
  (`fitView`, `safe`). The alt keeps the head within 0.35 of the face, framed by the tall door.
- It passes through nothing solid: the neck leaves through the mouth, never through the lintel or the side
  bars (`keepOutChain` with press, so it bears on the lintel as it goes over, the contact S21 wants); behind
  the back wall only through the declared opening.

### Static state

The neck comes out of the opening low on the back wall, climbs the back wall like a swan's folded neck, arcs
forward under the top of the room, and the head hangs bowed under the lintel, face down. One eye half open, the
rest shut. Frill folded flat along the neck. Pale grey. Every point exactly the pose the settle ends on (the
wake check, 1e-6).

### Presentation (4.8 s), no freezes (D122.14)

Ease names are `beats.js` eases. Every beat on a channel runs into the next; there is no hold, no dead stop and
no cut between frames. The quick moves are snaps over 3 to 5 frames, each on a sound.

| t (s) | Beat | Channel, ease | Cue |
|---|---|---|---|
| 0.00 to 0.34 | The half-open eye rolls toward you, the head lifts a few centimetres off its bow (jo) | head, creep | |
| 0.34 | The head jerks up out of the bow | head, snap (4 frames) | snap |
| 0.44 | Its face turns square to you; the frill answers three frames later | head turn, snap | snap |
| 0.45 to 1.90 | It rises out of the room past the lintel, the neck paying out of the shaft and the thick end late, the frill pressing over the lintel, then forward and up over the face (ha) | head, lunge then smooth | scrape (while the frill bears), creak |
| 0.9 to 1.6 | The other eyes open one by one, uneven, each over 0.12 s | eyes | tick on the first |
| 1.90 to 2.28 | It slows into a hover at the top: still creeping, a small drift in a figure of eight, the neck still settling under it. In place of the dead stop | head, creep | |
| 2.28 | The head tips over onto its side, 80 degrees in 0.1 s; the frill flares a few frames later | head roll, strike | snap |
| 2.40 to 3.90 | It comes down toward you slowly (kyū), the neck sagging; at 3.05 the neck takes its weight in a jolt | head, smooth; 3.05 jhk | thud at 3.05 |
| 3.90 to 4.80 | It hangs in front of you, swaying as a pendulum, frill rippling | sway on the neck's springs | |
| 4.20 | A blink runs round the eyes, one after another, lids from below | eyes | wet |
| 4.40 | It jerks at you, 0.12 forward | head, snap | snap |

The eyes follow the pointer throughout, with fixations and saccades.

The settle (1.6 s) retracts the way it came: rolls upright, rises and goes back over the lintel, is drawn back
into the shaft, and lands on the static pose exactly. One ease, no steps. Cue: a creak as it goes over the
lintel, a thud as the head comes to rest.

### Mouse-over and click

- Woken (hover): the head lifts off its bow and turns to the pointer (`kit.follow`, as day 13), the lids part
  to half, the eyes follow the pointer, the frill lifts a little. Pale grey all the while.
- Click: replays the presentation from the clicked form: the woken offsets are carried into the replay and
  eased out over the first 1.2 s (`s.fromStatic`, `s.fromWake`), so nothing jumps.

### Light

None. No run-time light. The frill is translucent and takes the room's own amber from below through the scene
as it is.

### Sound cues

snap (0.34, 0.44, 2.28, 4.40), scrape while the frill bears on the lintel, creak on the rise, tick on the first
eye, thud at 3.05, wet for the blink; the settle's creak and thud. At most 7 a second. The cue names are the
ones the 5 Dec module used, so the flesh voice set is unchanged; the timing changes, so the sound is checked
from an offline render (nobody has listened).

## Decision keys

| Key | Chosen | Alt |
|---|---|---|
| D140 | The rebuild on the entity system (`day14-neck.js`) | The 5 Dec module as it was (`day14-tube.js`) |
| D122.14 | No freezes: the hover in place of the dead stop, the tip-over as a 0.1 s eased snap on a sound | The rebuild with the 0.35 s dead stop at 1.92 s and the tip-over between two frames |
| D141 | Five eyes on the head, none on the neck (Robin, 6 Dec, of the calendar: "too many eyeballs"; the reading is the agent's) | Thirteen on the head and six along the neck, opening late |
| D142 | The head leaves the room and hangs in front of the calendar | It stays framed by its door, within 0.35 of the face |

## Keep and drop

- **Keep from db3d453:** the idea, the beat order and its times, the frill, the cue names, the static pose's
  shape (the swan's fold up the back wall), presentFor 4.8.
- **Drop:** kit.tube and the hand-made curve, the five-mesh eyes, the held tracks, the dead stop, the cut, the
  neck eyes opening on a hard step, the pointer aim held still through the stop.
- **Fix:** S15 (the frill answers the head, never on the same frame).

## Open questions for Robin

- Five eyes or thirteen (D141)?
- Out over the calendar (D142) or framed by the tall door?
