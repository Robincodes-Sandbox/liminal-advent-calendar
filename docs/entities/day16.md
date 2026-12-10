# Day 16: The coral

**The idea:** a stump of red coral on a dry pool floor grows branch by branch, leans out of the door at you
covered in far too many polyps, and they all turn to face you; one of them has an eye, and it is the last to
turn.

Door: 1x1. Room: dry pool tiles, the pipe in the corner, the jars on the back wall (unchanged). Code:
`public/js/horrors/day16-coral.js` (the rebuild on the entity system), chosen by decision D160 in
`public/js/horrors/day16.js`; the day as it stood on 5 Dec (a99e21f, built on kit.js) is
`public/js/horrors/day16-kit.js`, untouched, at `?decide=D160:alt`. Material bone, presentFor 5.0, replayFrom
0.25.

## Robin's words

- No note on day 16 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- Round 12 (10 Dec, typed): *"ok let's work on the entities for 14, 15, 16, bring them up to the high standard of
  all the others plz"*.
- What he approved across 1 to 13 and asked for everywhere: no freezes, holds or stutters (D122, note
  2026-12-06-224128: *"take away any of the freezes ... just remove all of the attempted glitches"*); preserve
  muscle mass, highest quality skeletal physics (6 Dec); entities may leave the room and grow in front of the
  calendar (6 Dec); the resting grey stays (*"yes keep the grey"*); *"too many eyeballs"* (6 Dec, of the
  whole calendar).

## Status

a99e21f scores 21 of 25 in the motion lab (round 12 before, `tools/motion/out/day16/before-r12`): V1 2.8 kinds
a second, V2 69%, V3 0.84, V4 0.17 0.11 0.12. The three reaches ride one lean and bend too little; neighbours
move alike. One dead stop, 18 frames at 2.02 s.

## What must exist (the rebuild, round 12)

### Parts, and the system pattern each uses

| Part | What | Pattern |
|---|---|---|
| Trunk | One thick stem, flared at the foot on the tiles, tapering up; 20 rows. | `strands.js` (one strand). Each row posed at its own late time by thickness (`motion.mass`): the foot latest. |
| Five main branches | Fork off the upper trunk in a fan (a sea fan, so the lean turns the fan to face you); 24 rows each, tapering to a fine tip. Their shape is integrated from curvature from the fork, as day 3's stalks: a coil rolling in from the tip, a sweep round, a lift, a flap at the loose end, an elbow. | `strands.js`. Each branch runs a keyed sequence from the action repertoire (reach, curl, flap, hold, uncurl, sweep, withdraw, fetch), Catmull-Rom between keys, as day 3 deals them round its stalks; neighbours round the fan are dealt apart in the order so no two neighbours do the same thing at once, and each starts and keys on its own clock. Thick end late, tip first. |
| Twigs | Four per main branch (20), short, forking off it at their own angles in the fan plane; they take more of their branch's curl and flap at their tips. | `strands.js`. Rooted on the posed main branch; their own small curl and a lag of their own. |
| Polyps | Pale tubes with dark mouths, far too many (about 120), along every branch and twig. Each opens, shuts and turns on its own. | `kit.instanced` (two draws: tubes, mouths). Each polyp's aim is a critically damped spring (`spring.js`), its stiffness by its size, so a turn "at once" lands polyp by polyp within a few frames and none of them steps. |
| The watcher | One polyp on the second main branch, a little larger, with an eye in its mouth: the only eye. | `eye.js` `makeEye` (lids, slit pupil). Aimed by `eye.aim`; saccades are the eye's own. D161 alt: a dark mouth like the rest. |
| Two runners | Thin chains along the floor: one hooks the folded boards and tugs at them, one climbs the dry pipe in the corner and grips it. 24 rows, five probes each, so the lab scores them as limbs. | `strands.js`; points along a floor curve, extension led by the tip, the tug a bow travelling from the hook back (yank from outside). `kit.keepOut` with press on the boards (they give and spring back), `room.touch` on the pipe. |
| Surfaces | Red coral, rough and pitted (`materials.js` bone kind in red with the dots print and a small rim); polyps pale bone; mouths ink. | `materials.js`. No run-time light. |

All of it is kept off the calendar by `kit.keepOutChain` on each strand (with `kit.clear` first, as day 11), and
the stack of folded boards is cleared as a99e21f did.

### Out of the room (D162)

The tree stays rooted on the tiles. As it leans it grows, so the fan comes out of the mouth of the opening at
the scale the opening allows and, once the fan is in front of the face, swells to about 1.6 times its size in
front of the calendar, kept inside the view (`stage.fitView`, D8). It draws back to its own size before it goes
home. D162 alt: a99e21f's size, the tips just past the face.

### Static state

A short stump with five stubs, its polyps shut but the watcher, whose eye is open and on you. Pale grey, as
every day.

### Beat script (5.0 s), no freezes (D122.16)

One script (`entities/beats.js`) drives every channel and fires every cue. Nothing stops dead, holds or steps:
every move is a continuous ease, and while the big moves rest the branches go on with their jobs.

| t (s) | beat | cue |
|---|---|---|
| 0.00 | The stubs stir; the watcher's eye glances round the room. | |
| 0.25 to 1.40 | Grows, branch by branch: the trunk first, then each main branch in turn, unrolling tip first, the twigs budding off as it passes them. An even, slow creep, never stepped. | creak at 0.25 |
| 0.80, 1.15 | The runners shoot out along the floor, tip first; one hooks the boards, one climbs the pipe. | tick as each goes, snap as each grips |
| 1.40 to 2.05 | The whole tree leans out of the doorway at you, faster and faster, and grows as it comes out (jo-ha-kyu). | creak (minor) |
| 2.05 | It brakes hard with its tips past the face, a short heavy stop on a lunge ease, and the thin tips carry on into place a few frames later; the heavy foot lands a beat after (mass). The jars rattle. | thud; thud at the foot |
| 2.10 to 2.60 | The polyps open in a wave up the tree. | wet |
| 2.20 to 4.40 | Each main branch takes its own job from the repertoire, neighbours never alike: one reaches further, one curls its tip, one sweeps across, one flaps its tips, one fetches; the jobs change over every 0.5 to 0.7 s on each branch's own clock. The fan heaves slowly under them. | |
| 2.62 | All the polyps but the watcher turn to face you. | snap |
| 2.62 to 3.30 | The watcher keeps its eye on the pointer, or on the runner at the pipe when there is none. | |
| 2.90, 3.75 | The boards runner tugs at the boards, each tug a bow running down it from the hook. | creak |
| 3.30 | The watcher turns last, its eye coming to you. | wet |
| 4.40 to 5.00 | The fan shrinks back to its own size as it draws back through the mouth. | |
| settle (1.6) | Runners let go, mouths shut, the tree is drawn back into its stump in one ease, tips first; the watcher's eye stays open. | snap at the let-go, wet at the shut |

D122.16 alt: a99e21f's freezes on the new module (the dead stop at the end of the lean, 0.45 s, and the
growth and the settle in held steps).

### Mouse-over and click

- Woken: the watcher's eye follows the pointer and opens a little wider; the stubs lean a little towards it.
- Click: replay from 0.25, easing out of the clicked form.

### Light

None of its own. No run-time light.

### Sound cues

The existing set only: creak, tick, snap, thud, wet, each on a beat of the script. At most 8 in any second.

## Checks to pass before landing

Motion lab 25 of 25 or each fail named against the before (V1 to V4 above all); clip and clip --wake 0 hits;
gate desk, portrait and webgl with no fails or page errors; wake.mjs; frame cost in the lab against a99e21f;
the longest run of near-still frames and the largest change of step, before and after (D122); each decision's
alt loads.

## Open questions for Robin

- None.
