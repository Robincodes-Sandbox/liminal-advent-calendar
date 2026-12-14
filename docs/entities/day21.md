# Day 21: The choir

## 14 December

The three wheels bring in three choir notes as their throats light up. The conductor cuts the voices
with the iris. An off-centre pointer now raises the neck in door space, including on replay.

## Original round 13 brief

**The idea:** a rose window of small red hoods rises out of a drowned cathedral, three rings of them turning
like the wheels of a lock and singing in waves, round a conductor whose too-long neck lurches out to stare.

Door: 1x1. Room: drowned cathedral (unchanged). Code: `public/js/horrors/day21-choir.js` (round 13), entry
`day21.js`; the 5 December module is `day21-kit.js`, not edited, behind `?decide=D210:alt`. presentFor 6.2,
replayFrom 0.3.

## Robin's words

- No note on day 21 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- Round 12: *"bring them up to the high standard of all the others"*.
- Round 13: *"rebuild all entities from first principles ... they can move out of the room to grow i.e. floating
  in front of the calendar"*; *"still retaining our shading style overall but increasing realism of form and
  structure"*.
- 6 Dec, note 224128: *"take away any of the freezes"* (D122). *"yes keep the grey"*.
- 11 Dec: *"I don't think we need that many more iterations. I think 14 is clipping through itself quite a lot."*

Readings that are mine (r13-d21), not Robin's:

- The idea stands as written above; nothing in his notes asks for a different creature. The old rose read at
  calendar size as a small dark-red burr about 1.3 doors wide (`docs/rounds/r13/look/sheet-21.jpg`), so "realism
  of form and structure" here means hooded figures large enough to read as figures, and wheels that are built
  things with a reason to turn.
- "Out of the room to grow": the rose is carried out of the door and grows in front of the calendar to about
  three doors across. The size is behind a key (D212).
- "Take away any of the freezes": the old module's 0.45 s dead stop goes; the wheels never stand dead still
  while it is out. The dead stop is the alt of D122.21.
- The banned sound list names choirs and voices, so the singing is seen, not heard: mouths open in waves and
  the only sounds are the wheels (tick, creak, thud), the neck (snap) and the water (wet).

## Status

Round 13 full rebuild on the entity system (agent r13-d21, 14 December 2026). The 5 December module scored
25 of 25 on motion and is kept untouched as the alt of D210. Figures for the rebuild are in
`docs/rounds/r13/r13-d21.md`.

## Anatomy, with sources

Sources are named from memory of the pages; they were not fetched again for this round.

- **The rose is a wheel window.** A rose or wheel window is a round opening filled with stone tracery: mullions
  run like spokes from a central eye (oculus) to a moulded rim, and each bay between two spokes ends in a
  cusped arch (Wikipedia, "Rose window"). So each of the three rings here is a stone wheel in its own right: a
  moulded rim, short mullions, and a niche with a pointed arch for each figure. Pale stone, not bronze, so it
  does not repeat day 13.
- **The wheels turn as a lock's wheel pack does.** In a rotary combination lock the spindle turns a drive cam;
  a pin on the cam meets a tab (the fly) on the first wheel and carries it round, that wheel's pin picks up the
  next, and so on; each wheel has a notch in its edge (the gate) (Wikipedia, "Combination lock"). So the
  wheels sit one behind another on a common hub at their own depths, the innermost in front; the inner one
  turns first and picks the next up with a knock, never all three starting together; each rim carries one
  gate notch and one drive lug, and when the three gates come into line the hub opens and the conductor comes
  out through it. The depths are what keeps the wheels out of each other.
- **The figures wear a pointed hood and a shoulder cape.** A cowl is a hood with a short cape over the
  shoulders (Wikipedia, "Cowl"); the capirote of Spanish penitents is the tall pointed hood (Wikipedia,
  "Capirote"). Each figure is a bust: a cape with folds, a deep hood with a drooping point and a rolled edge
  round the face opening, a dark face set back in it, and a pale jaw that drops. The throat behind the jaw is
  amber (D213).
- **The conductor's neck is a bird's.** A bird's neck has 13 to 25 cervical vertebrae with saddle-shaped
  (heterocoelous) joints, which is what lets a swan or heron hold an S and strike out of it (Wikipedia, "Bird
  anatomy"). The neck is 18 vertebrae on one tapering cord, folded in an S inside the hub at rest, and it
  strikes by straightening the S, the head arriving last. The head is a larger hood with one slit eye in the
  dark where a face would be (D211).

## What must exist

| Piece | Made with | Notes |
|---|---|---|
| Three stone wheels (rim, mullions, niches, gate notch, drive lug) | one merged, indexed geometry each, `materials.js` bone | rim radii 0.97, 0.66, 0.40 of the rose; depths 0, +0.08, +0.16; 12, 8 and 5 bays |
| Hub with an iris of six leaves | instanced leaves, bone | opens when the gates line up |
| 25 figures: cape, hood, face, jaw, throat | six instanced meshes, indexed: cape and hood in `materials.js` petal, a bone mask with two dark pits, a bone jaw, an emissive amber mouth (D213) | each figure reads the one script late by its own seeded amount (0 to 0.11 s), so nothing is carried from frame to frame and the static form stays a pure function |
| Conductor's neck | `strands.js`, one strand of 24 rows; 18 instanced vertebra collars | paid out of a flat coil behind the hub; the head goes straight up the axis through the hub and only then sideways, so it clears the inner wheel's figures |
| Conductor's head | the hood geometry, 1.9 times its folded size once clear of the hub; `eye.js` slit eye | lids and pupil scripted; aims at the viewer, the wheels, the pointer |
| Script | `beats.js`, one script for every move and cue | |
| Route and size | `stage.js` (`view`, `fitView`), `kit.calendar()` | |

Nothing passes through itself by construction: the wheels are on their own depths and radii with gaps wider
than a figure; figures bow forwards (away from the wheel behind); the neck leaves through the hub and stays in
front of the front wheel; the head is held further forward than the tallest figure. `root.userData.chains`
exposes the neck, and three figure chains per wheel (cape to hood tip), for `tools/chains.mjs`.

## Static form

Inside the cavity, pure function of settle = 1: the rose at 0.36 radius, standing upright facing the door at
z about -0.7, its lower third under the black water; the wheels turned so their gates are out of line; every
figure bowed with its jaw shut; the hub's iris shut with the conductor's neck folded behind it and its eye
shut. Grey, as every resting form.

## The route out and the size

The rose is wider than the gap beside the folded boards, so it is carried through the door as a wheel is
carried through a doorway: turned edge-on, slid past the stack (the rim scrapes the front board and presses
it, `kit.keepOut` with press), then swung to face the viewer once clear of the face and grown in three surges
to about three doors across (D212; alt two doors), drifting towards the middle of the calendar. `stage.fitView`
holds it inside the view on desk and portrait. It goes back the same way: shrinks, turns edge-on, slides in,
turns to face the door and sinks into the water (`kit.interior.touch`, wet cue).

## Beat script (present 6.2 s)

| t | What | Cue |
|---|---|---|
| 0.0 | the rose lifts out of the water, figures still bowed | wet |
| 0.35 | turns edge-on, slides out past the boards; rim presses the stack | scrape, creak |
| 1.2 | clear of the face: swings round to face you, first surge of growth | thud |
| 1.5 to 2.6 | inner wheel starts; picks up the middle at 1.9 (knock), the outer at 2.3 (knock); second and third surges; heads lift round each wheel in a wave and the jaws drop, wave after wave, each wheel its own speed and direction | tick on each pick-up, creak |
| 2.9 | the three gates line up: wheels slow to a crawl (not a stop), the iris opens | snap |
| 3.1 | the neck strikes out of the hub, head last; the eye opens on you | snap, then tick |
| 3.6 to 4.9 | the conductor looks round the wheels: where it looks the figures clap shut and bow, and open again behind its gaze; the wheels are let go one by one and turn the other way | tick per sector, creak |
| 4.9 | it looks back at you; every jaw drops at once; the rose leans in | thud |
| 5.4 | neck folds back, iris shuts, figures bow in a wave from the outside in | snap, tick |
| 5.35 to 6.2 | the figures bow, the wheels creep | tick |
| the settle | shrinks, turns edge-on, slides back in, turns to face the door and sinks | creak, scrape, wet |

Snaps (3 to 10, each cued): the two pick-ups, the gates lining up, the strike, the eye, the all-at-once jaw
drop, the iris shutting. Nothing holds dead still while it is out: the wheels always creep and the figures
breathe on a micro layer (D122.21; alt: the old dead stop, 0.45 s after the strike).

## Mouse-over and click

Woken: the iris opens part way, the conductor's head comes a short way out and its eye opens a slit on the
pointer; the figures nearest the pointer lift their heads towards it and the inner wheel creeps. Click replays
from 0.3 s.

## Light and sound

No run-time light. The throats are emissive amber; the room's own dim is asked for through
`root.userData.dim` while the rose is out. Sounds: wet, scrape, creak, tick, thud, snap only; at most seven a
second. No choir, voice or breath sound of any kind.

## Decisions

| Key | In force | Alt |
|---|---|---|
| D210 | this rebuild (`day21-choir.js`) | the 5 December module (`day21-kit.js`, not edited) |
| D211 | the conductor has one slit eye (`eye.js`) | no eye: its hood is empty dark |
| D212 | grows to about three doors across in front of the calendar | about two doors |
| D213 | amber throats | dark throats, no glow |
| D122.21 | no dead stop | the 0.45 s dead stop after the strike |

## Kept and rebuilt

- **Kept:** the idea, the room, three wheels of hoods round a conductor, the lock-like turning, mouths
  opening in waves, the strike of the neck, the single slit eye, the resting form shrunk into the cavity.
- **Rebuilt:** everything else. The wheels are now built stone wheels on a hub with lugs and gates; the
  figures are busts with capes, hoods, faces and jaws; the neck is a vertebral strand; the rose leaves the
  room and grows; the sound rings (six emissive tori) are gone; the dead stop is gone.
