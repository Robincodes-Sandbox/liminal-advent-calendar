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

**Not built.** The round 14 rebuild was stopped on 14 December 2026 at the plan, before any code: there is no
`day21-wheels.js` and no D214. The door in force is still `day21-choir.js` (round 13 with Codex's edits), and
everything from here down describes a build that does not exist; the round 13 plan for the module in force is
in git at 3017c1c. Where it stopped, the design as it was worked out after this plan, and the faults read in
the module in force: `docs/rounds/r14/r14-d21.md`.

Round 14 rebuild (agent r14-d21, 14 December 2026): a new module, `public/js/horrors/day21-wheels.js`, behind
D214. The round 13 module with Codex's edits (`day21-choir.js`) is its alt and is not edited; the 5 December
module stays the alt of D210. Robin, 14 December, of the Codex builds of 19 to 23: *"hmm they're not great ...
they need to be much higher quality and match the unnerving, liminal aesthetic of the others"*; then *"Make
them high quality, please, just like 14 to 17"*. The round 14 brief on this door: it "reads as a rose window
ornament or a dreamcatcher: flat, front-on, symmetrical, and the figures are beads". Everything below this
line is the round 14 plan; the round 13 plan it replaces is in git (3017c1c and before). Figures are in
`docs/rounds/r14/r14-d21.md`.

Readings that are mine (r14-d21), not Robin's:

- "Just like 14 to 17" for this door: one built thing with real parts and one thing wrong with it, hung weight,
  two to three doors of size, seen at three-quarter and never front-on, dull colour. Robin has said nothing
  about door 21 itself.
- The one thing wrong: where a wheel of this kind carries its lamps or bells, this one carries hung singers.
- "The iris closing the mouths" (round 14 brief): the conductor's own eye. Its pupil shuts to a slit and its
  lids close, and the mouths shut wheel by wheel. The round 13 six-leaf shutter at the hub is not rebuilt.
- "Found by the viewer slowly": the conductor hangs with its back to the viewer and turns on its rope.
- The singing is still seen and not heard in the sense of the banned list (choirs, voices, breathing): see
  "Light and sound" for what the score does with Codex's choir notes.

## Anatomy, with sources

- **The frame.** A wheel chandelier is "a lighting installment, in the form of a chandelier ... hanging from
  the ceiling in the form of a spoked wheel"; the surviving Romanesque ones are "fire-gilt copper and not from
  pure gold" (Hezilo's at Hildesheim is 6 metres across, Hartwig's at Comburg 5 metres)
  ([Wikipedia, Wheel chandelier](https://en.wikipedia.org/wiki/Wheel_chandelier), read 14 December). So: a
  hoop with a moulded section, spokes to a hub, and a hook for each thing it carries. Here three such wheels
  stand on edge on one shaft and turn, as a wheel of altar bells does. That such bell wheels exist in churches
  is from memory: the two pages I read for it today (Wikipedia, Altar bell and Sanctus bell) do not mention one.
- **Section and age.** As day 13's bands (`day13-armillary.js`, `band`): a hoop is a solid of revolution with
  flat faces, two raised lands and a sunk channel, and each vertex carries its wear (uv.y: 0 a recess, 0.5 a
  face, 1 an edge rubbed bright). The copper is day 17's method (`day17-squid.js`): verdigris in the recesses
  and in runs, an environment as a function of the reflected ray, no light.
- **A hung robe.** A cowl is a hood sewn to a cape over the shoulders; a monk's habit under it has wide sleeves
  that hang past the hands. Hung by the point of the hood, the cape and the two sleeves hang from the
  shoulders and the gown from the neck, and wet cloth hangs straight and swings as a pendulum: the hem arrives
  after the shoulders (from general knowledge; nothing read for it).
- **A hung body turns.** Something heavy on one rope turns slowly as the rope's twist lets go, and turns back
  (general knowledge). That is how the conductor is found.
- **The eye.** `eye.js`, slit pupil, as day 13 and 17 use it: lids, pupil and aim.

## What must exist

One list, each line a thing built. Units are the frame's own (the large wheel's radius is 1).

1. **A shaft** with collars, a finial at the back and a crook at the front end. The frame hangs in the air as
   the other doors' creatures do. Rigid, one bone. (`rig.solid`)
2. **Three wheels** on the shaft, radii 1.0, 0.7 and 0.44, 0.47 and 0.36 apart along it, the largest at the
   back: each a moulded hoop, turned spokes (5, 6 and 4), a hub, and an arm with a hook standing forward off
   the rim at each station. Each wheel is loose on the shaft and sits a few degrees crooked on it (4, 7 and
   10 degrees), so it wobbles as it turns and no two are in one plane. One bone each. (`rig.solid`, flat
   faces, wear in uv.y)
3. **Nine singers**, hung by the point of the hood from the hooks: four on the large wheel's five stations
   (the fifth hook carries a torn scrap), three on the middle wheel at unequal angles, two on the small one,
   not opposite. Heights 0.5 to 0.72 on the large wheel down to 0.3 on the small one, no two the same. Each is
   - a **hood and cape**, one rigid piece: a pointed cowl drawn up taut to the hook, a deep dark recess for the
     face, a cape flaring over the shoulders, wider than deep; (`rig.solid`)
   - a **gown**, a flattened tube that widens to its hem, on five free particles hung from the neck;
     (`rig.rod` on `xpbd.js`)
   - **two sleeves**, widening to an empty cuff, on four free particles each hung from the shoulders;
     (`rig.rod` on `xpbd.js`)
   - a **mouth** at the bottom of the recess: a pale lip ring and an amber throat behind it, a slit when shut
     and a tall O when open. (two instanced meshes; D213 alt: dark throats)
   The hood hangs plumb whichever way the wheel has carried its hook, leans against the hook's motion a moment
   late, and turns about the plumb line to face out of the calendar. So the singers at the top of a wheel hang
   down across it and those at the bottom dangle below it.
4. **The conductor**, 1.6 times the largest singer, not on a wheel: hung on a rope from the crook at the front
   of the shaft, below and in front of the small wheel. Hood and cape, gown and sleeves as the singers; no
   mouth; one slit eye deep in the hood (`eye.js`, D211; alt: an empty hood). It hangs with its back to the
   viewer and turns on the rope.
5. **Nothing passes through anything.** By construction: each wheel's singers hang in a slab of their own in
   front of that wheel (the hook arm is longer than the wheel's wobble plus the gown), the next wheel's wobble
   stays out of that slab, no gown is long enough to reach the shaft or the singer below it, and the sleeves
   are held outside the gown in the solver. Measured, not assumed: `root.userData.chains()` gives the frame
   (hoops, spokes, arms, shaft) and every gown, sleeve and hood as capsules, so `tools/chains.mjs` measures
   every hung piece against the frame and against every other.
6. **Materials.** Copper gone dull brown with verdigris, edges rubbed (metal); cloth in a dull red-brown
   (`redDark` into ink), darker and wetter to the hem, the recess of each hood ink (petal, double-sided);
   bone lips; amber throats that fade with the grey. No light of its own.
7. **Parts for the checks**: frame, three wheels, nine singers and the scrap grouped by wheel, the conductor.

## Static form

In the room at about 0.3 of its size out of the door, the shaft turned 50 degrees from the viewer's line, the
large wheel at the back right, the conductor hanging nearest the opening with its back to the viewer, its hem
just above the water. Gowns and sleeves hang at the rest the solver runs to once at build. Mouths shut, the
eye shut. Inside the cavity, clear of the folded boards. A pure function of settle = 1.

## The route out and the size

Edge-on: the shaft swings across the opening so the wheels come through the door as three upright edges,
gowns dragging behind, and it shoulders the folded boards as it passes (`kit.keepOut` with press). In front of
the calendar it grows (`stage`: `toward`, `safe`, `maxScale`, `fitView`, `route`) until the large wheel is
about 2.1 doors across and the whole, with the singers dangling under it and the conductor, about three doors
tall (D212; alt about two), then swings round to three-quarter: never square to the viewer. It goes home the
way it came.

## Beat script (present 7.6 s)

| at (s) | what | cue |
|---|---|---|
| 0.0 | in the room, the large wheel slips a notch; gowns stir; the water is touched | tick, wet |
| 0.45 to 1.9 | the shaft swings edge-on and it comes out through the door, brushing the boards, growing | scrape, creak |
| 2.0 | it stops short and drops a hand's width onto nothing; every gown swings on | thud |
| 2.1 to 3.1 | it swings round to three-quarter; the wheels begin to turn, each its own way and rate | creak |
| 3.0 to 4.1 | the conductor turns on its rope to face the viewer; its lids part; the pupil opens | (minor creak) |
| 4.25 | first nod: the large wheel's mouths open one after another round the wheel, hoods turning to the viewer | snap, ticks |
| 4.85 | second nod: the middle wheel | snap, ticks |
| 5.35 | third nod: the small wheel; all nine sing, the wheels at their fastest | snap, ticks |
| 6.35 | the cut-off: the pupil shuts to a slit, the lids close, the mouths shut wheel by wheel, the wheels catch | snap, thud |
| 6.4 to 7.6 | the wheels creep back a notch; gowns and sleeves swing on and die down; the conductor turns away | creak |

Nothing holds dead still (D122.21): the wheels creep through every hold and the gowns never stop swinging
while it is out.

## Mouse-over and click

Woken, from the static form: the conductor turns on its rope toward the pointer and its eye opens and follows
it; the wheels ease a few degrees with the pointer's side; the nearest mouths part a little; gowns sway.
All offsets scale with the wake level, so it returns to the static form exactly. A click replays from 0.3 s,
blended from the clicked form (`fromStatic`).

## Light and sound

No run-time light. The amber throats are emissive and are the only light it makes; they fade with the grey.

The score for door 21 (`public/js/audio/score.js`) is Codex's, keyed to cue names: three detuned choir entries
on thud and strong tick, cut by a snap, and a crotale. The new script fires thud, tick, snap, creak, scrape and
wet at other times, so the score is reworked to the new beats with the same instruments on the same bus, and
checked from an offline render. Nobody has listened to it. The choir recording is kept because it is the
door's instrument as it landed; whether a sung note belongs behind this door at all is Robin's call (the sound
rules ban choirs and voices as ambience).

## Decisions

| Key | In force | Alt |
|---|---|---|
| D214 | the round 14 build, `day21-wheels.js`: three copper wheels on a shaft, nine hung singers, a conductor on a rope | the round 13 build with Codex's edits, `day21-choir.js` |
| D210 | a round 13 or 14 rebuild (which one is D214) | the 5 December rose, `day21-kit.js` |
| D211 | the conductor has one slit eye | an empty dark hood |
| D212 | about three doors tall out of the door | about two |
| D213 | amber throats | dark throats |
| D122.21 | nothing holds dead still | (round 13 module only) the clock stops for 0.45 s |

## Kept and rebuilt

Kept: the idea (wheels of hooded singers and a conductor, voices in succession, the eye closing the mouths),
the room, the keys D210 to D213 and what they mean, the amber mouths, the cue vocabulary. Rebuilt: everything
drawn. Not carried over: the stone rose, the 25 small figures, the six-leaf shutter, the neck, the vestment
with its fringe and bells.
