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

- 6 Dec, through the coordinator (r7 round): *"6 - butterflies I want some sort of strange little tall figure,
  think e.g. slenderman proportions but white, glowing slightly floating in the midst of the butterflies, looks
  menacing as if they draw their power from the butterflies. on returning into the box they are still surrounded
  but coccooned"*.

- 2026-12-06-190128, on the figure: *"Little butterfly, good, looks alright, but it needs to look more just like a
  sort of straight and not so thin."*; *"It looks a little bit too thin there."*; *"Still, it's kind of slightly
  just perfect, but more like a little guy just sort of hanging there, just sort of limply hanging in."*; *"You
  know, again, it's a library, so it's almost like a sort of, I don't know, really kind of a little figure of
  height, sort of suspended in space, really going quite bright, like a huge jar."*; *"A bit bigger as well, it
  can be a bit bigger than two kind of zones out in space"*; *"moving a bit more realistically like that."*;
  *"There he looks a bit straight."*; *"He doesn't look like he's connected upright right now."*; *"It's like the
  gaps between some of these things."*

## The figure (D23, 6 Dec)

Behind its own key, D23; `?decide=D23:alt` is the swarm with no figure, as landed on 5 Dec, and everything
below about the swirl and the hung swarm describes that alternative.

- **Anatomy.** About 0.6 tall: a small head with no face, a long thin neck and torso, long arms whose hands hang
  below the hips with three long fingers each, long legs with the feet hanging and the toes pointed. One rig
  (`entities/rig.js` jointed rods: spine, arms, fingers, legs) and an ellipsoid head. White, a little emissive on
  its rim, and a soft additive halo on a quad facing the camera; both fade with grey. No run-time light. The halo adds into the colour and leaves the alpha as it is, so the
  lab's clear canvas does not show a dark square round it.
- **Floating.** Mama (2013), MOTION.md: the body is carried smoothly (a slow bob and drift, a slow turn), the
  limbs are yanked now and then on their own (`motion.yank`), arms a little out. The yanks are the springs' stand-in:
  deterministic, so replay and the clip check see the same pose.
- **Presentation** (on a clock that stands still through the dead stop, `motion.freeze`, 0.4 s at 2.85):

| t (s) | beat |
|---|---|
| 0.12 to 1.25 | It rises from low at the back of the box with the moths and drifts out through the opening to the middle of their ring, about 0.56 in front. |
| 1.32 | Its head comes round from the moths to the viewer in a few frames, and holds there to the end. |
| 1.40 to 2.75 | Eight moths, one after another, fly in to the tip of its middle finger, crawl up the arm to its chest and fly back out to the ring; its glow steps up as each reaches the chest. Its hands are held out to them. |
| 2.45 | It throws its arms up: the ring closes in to 60% and races, the glow jumps, it grows by 12%. |
| 2.85 to 3.25 | Everything stops dead: figure, moths, wings. |
| 3.25 | It lets go: arms down, the swarm thrown wide, it sags and stoops. |
| 3.40 to 4.45 | It drifts back into the box, folding arms over its chest and drawing its knees up; the moths are pulled back in one at a time and settle on a long egg round it, wing over wing in four layers, crawling round it. |
| about 5.5 | The cocoon stops, wings bent round it, every eye-spot outward; the glow drops to a glimmer. Under D122.6 it brakes into the stop over 0.3 s and the wings fold down over a quarter of a second; before, it stopped dead all at once. |

- **Static form.** The cocoon in the box, dead still, the figure a faint glow inside it.
- **Woken.** The cocoon stirs: the moths crawl a little way round and back, every fifth opens and works its
  wings, the figure's fingers flex, its head turns to the pointer, the glow lifts. Back to the same form exactly
  as the pointer leaves.
- **Replay.** Out of the cocoon: the figure unfolds and drifts out, the moths lift off it to their rings.
- **Sound** (existing cues only): creak as the head comes round, a tick as each moth reaches the chest, snap as
  the arms go up, thud at the dead stop, tick at the release; the rest as before.

## The figure reworked (D67 to D70, 6 Dec evening)

From note 190128. The coordinator's reading, not Robin's words: the moths stay as they are; the figure gets body
and volume and stays small and pale; it hangs limp, suspended, with secondary motion; "a little figure of height
... going quite bright" is heard as a figure of light, glowing; a bit bigger, and it may come out in front of the
room but never through the calendar; no gaps between its parts in any pose. "it's a library", "like a huge jar"
and "more just like a sort of straight" are left as transcribed, with nothing built on them.

Each is its own key, and `alt` is the D23 figure above for that aspect:

- **D67, body.** One rod on a curve for the torso, from inside the head to the crotch, wider than deep (shoulders,
  chest, waist, hips); each arm from inside the chest through shoulder, elbow and wrist into a palm; each leg from
  inside the pelvis to a pointed toe; each finger from inside the palm. Every rod starts inside the one it grows
  from, so no pose opens a gap.
- **D68, the hang.** It hangs from a point at the back of its neck, as if on a line. Its body swings from there the
  way it is carried (a pendulum's lean from the path's acceleration) and drifts; the head, arms and legs swing on
  their own critically damped springs (`entities/spring.js`) and lag, the far ends later. From the front: the head
  lolls to one side, the body lists a little while the legs hang plumb, one knee bends more than the other, the
  shins slant in and the toes turn in, the hands dangle from the wrists. The feeding and the lift are kept,
  played limp: at the lift it is jerked up on its line and its arms drawn up by the wrists, elbows sagging; at the
  release it drops. No yanks.
- **D69, size.** About 1.45 times as big once out (0.35 to 1.15 s), hanging 0.72 in front of the face (was 0.56);
  back to its old size as it goes in, so the cocoon and the static form are unchanged.
- **D70, light.** A whiter body glowing all over, strongest at the rim (was the rim only), brighter while it is
  out, the glow capped so the lift keeps its outline; a stronger halo at its old size (a wider one clipped the
  calendar). No light added.

Revert any one: https://liminal-advent-calendar.projects.localhost/?reset&day=6&decide=D67:alt (or D68, D69, D70;
several as `decide=D67:alt,D68:alt`).

## The stare (D111 to D117, 7 Dec)

From voice note 2026-12-07-090010: *"the little dude is good, but he needs to pop out. as soon as he pops out, he
needs to stare at you"*, *"he looks straight up at you, and he doesn't look away, and he zooms in. two or three
seconds longer than normal"*, *"but then all of a sudden, he looks away and then slowly slides back"*. Each part is
its own key, so any one can go with `?decide=Dn:alt`.

- **D111, the pop and the stare.** He is out of the box in 0.43 s, not 1.1, overshooting about 5% towards the viewer
  and settling back, full size by 0.6 s. He starts from rest and is quickest 0.12 s in, near halfway out; leaving
  at full speed put his skin into the door's boards while it was still swinging. From 0.42 s his head turns onto the
  viewer and by 0.6 s it is on the viewer exactly, worked out every frame from where the head sits on the body as he
  sways, and the eyes are locked with it; the pointer no longer pulls them. It holds until D115's look-away. D97's
  halo starts from almost nothing and grows to its smaller size as he clears the door (0.22 to 0.42 s), keeping it
  until 0.55 s, so the faster pop doesn't push it through the door.
- **D112, the dolly zoom.** Robin asked for "a mix of zoom and dolly". The camera moves in on him while the
  field of view widens, which on its own would keep him the same size and stretch the room away behind him (the
  Vertigo shot); a plain zoom on top makes him grow as well, 1.8 times at the height of it. At the full the camera
  is 78% of the way to him and the field of view about 60°, from 26°. It replaces D101's slow pull. Day 6 says how
  far (`root.userData.dolly`) and on what (`.focus`); `main.js` moves the camera. The fisheye is part of D113. Under reduced motion there is no dolly zoom (#147).
- **D113, the screen.** From the pop the edges of the screen blur in towards the middle and turn, grey static comes
  up over it (heavier at the edges, with the odd torn line), a slight fisheye swells the middle, and in the last
  third the screen shakes. About a quarter of it comes up in the first second; the rest gathers until he looks away,
  and it is gone in 0.15 s from then. It is one extra pass at the end of the render (`render/pipeline.js`), after
  TRAA, behind a single uniform test while no door asks for it; `main.js` drops it in 0.2 s whenever day 6 stops
  being the live door. Reduced motion keeps the blur and static and loses the swirl, shake and (since 7 Dec, #147) the fisheye. On this Mac
  it costs nothing measurable: frame time p95 9.0 ms on desk with it drawing and without, 17.3 against 17.2 under
  WebGL2; not measured on a phone.
- **D114, length.** 12 s out in front, against 9.8 under D98. "Two or three seconds longer than normal" read as
  about 12 is the coordinator's reading, not Robin's number. The director held every performance to 3 to 10 s;
  a module can now raise the top with `presentCap`, and day 6 asks for 12. No other day changes.
- **D115, looking away.** At 8.1 s, 3.9 s before the end, he looks away: his head turns aside and drops over a
  quarter of a second, the eyes with it, and he lets go. Everything the stare built (the camera, the screen, the
  music) is back to normal in 0.2 to 0.3 s, and he slides slowly back into the box, from 8.6 to 11.6 s, reaching the
  resting form at 12 s. Under D99 he was cut to his resting form in a tenth of a second; that cut is off under D115.
  How: his own clock runs at about a quarter of the director's from 1.5 s, chosen so the lift (arms up) comes at
  6.35 s and the release exactly at the look-away; then at a third, so the arms come down and the slide back fills
  the time left; then full pace for the last 0.7 s, so he is where he always was at the end. It never stops. The
  moths' ticks are spaced 0.1 s apart on the director's time; on the slowed clock the gap was 0.4 s and the second
  dart's tick was lost.
- **D116, the music.** Under the stare, a cue every 1.9 s from 0.5 s: a held violin harmonic, a low bowed drone and
  a slightly dirty choir chord, each swelling in and a little louder than the last, the violin rising a semitone and
  the choir sinking a quarter-tone each time. At the look-away the lot fades out in 0.2 s. The flute and the wail
  (D91) are as they were. Offline render: layers at 0.5, 2.4, 4.3 and 6.2 s, all faded by 8.3 s, nothing clipped;
  with day 7 opened mid-stare, day 6 is 59 dB down 0.2 s after the cut (D94). Nobody has listened to it yet.
- **D117, surreal movements.** Robin, 6 Dec: "a few more surreal movements". Through the stare, each slow and each
  let go as he slides back: the head tips over sideways, further than a neck goes, then over to the other side, the
  eyes never leaving you; the body turns and leans away beneath the head, which stays put; the legs draw up one then
  the other, as if he sat on nothing; one arm comes down out of the raise and reaches out to you. The head goes over
  from 1.0 to 2.5 s (about 60°), across to about 49° the other way by 4.9 s and most of the way back by 7.7 s; the
  turn (about 46°) from 1.8 s and back by 6.1 s; the legs 2.4 to 4.9 s; the reach 5.1 to 7.5 s. The eyes are off the
  viewer by at most 1.0° on desk and 1.5° in portrait through all of it. Which movements is the coordinator's
  reading of "surreal".
- **D122.6, no freezes.** Robin, 6 Dec: "take away any of the freezes". Everything on day 6 that went in held steps
  or stopped dead now eases: the pinned moth's wings opening (0.2 s) and its tremble against the pin (smooth noise),
  the glow as each moth reaches him (0.15 s), the cocoon braking into its stop (0.3 s), the swirl's wings drawing
  back and the settle (one ease each). Snaps with a sound stay, the pin's jerks among them. Against the base, dead
  stops go from 15 to 0 (14 were the pinned moth's tremble). The motion tool's longest hold reads longer (165 to 490
  frames), but that is the pinned moth breathing under its threshold, now moving 0.0001 to 0.0005 a frame against
  0.00002.

## Static and tunnel vision (D126, D127, 7 Dec)

Robin, typed 7 Dec 14:25: *"make the static appear gradually and also a sort of a black, almost like a ... tunnel
vision kind of thing. It's like black, kind of encroaching from the sides until all you can see is the little guy"*,
*"the static increases from nothing ... it slowly appears"*.

- **D126, static from nothing.** The static no longer comes up a quarter of the way within the first second. It
  starts at nothing and builds over the whole stare, slowly at first: 0.005 at 1 s (not visible), 0.12 at 3 s (a fine
  grain over the dark), half by about 6 s, full only at the look-away. It still goes in 0.15 s from there.
- **D127, tunnel vision.** Black closes in from the edges over the stare: an oval the shape of the screen that
  narrows round him, past halfway by 4.5 s, both sides black by 6 s, and from about 7.65 s a soft-edged window a
  little taller than wide with only him and his box in it. It is part of D113's pass, after the corner darkening,
  so the static goes black too. Day 6 says where he is (`.focus`) and how big (`.focusR`); `main.js` projects it to
  the screen every frame, so the window follows him through the dolly zoom and the movements. It clears with the
  static, in 0.15 s from the look-away.

Both stay under reduced motion; the dolly zoom, fisheye, swirl and shake do not (#147).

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
