# Day 1: The knot (reference, not rebuilt)

**The idea:** eight tentacles round one eye (seven until D105, 7 Dec), in a flooded washroom. It is the quality bar for the round.
It is not rebuilt; this page records why it works, so the other 23 can be measured against it.

Door: 2x2 (row 3 and 4, right). Room: dressed washroom, cracked white tiles, water behind glass
(interiors.js, unchanged). Code: `public/js/horrors/day01.js`, last change 7ad3fcb.

## Robin's words

- 2026-12-05-135059 +6s: *"if you want you're kind of smashing through the wall but I need to see holes in the
  plaster crumbling down"*; +15s *"smooth that out because that's good but I need that smoothness"*; +27s
  *"When I click on this I want it to start from that"* (the static form).
- 2026-12-05-142805 +31s: *"a bit too many pauses in the whole thing"* and the click must *"continue from the
  initial form"*; +174s the hole has *"bits chipped off the edge of the hole where the tentacles stick through"*;
  +202s *"The H1 should react on [mouse] as well as animating, so they should look at things"* (the eye).
- 2026-12-05-152844 +4s: *"The tentacles are clipping the eye as well. But overall, that's very good."*
- 2026-12-05-153145 +0s: *"complete them all to the same quality as number one"*.
- 2026-12-05-223307 +1s: *"The tentacle monster is awesome, but you still see it clipping through the wall."*
- 2026-12-05-233423 +161s (frames 233700 to 233713, day 1 presenting): *"The tentacles are good. They still clip
  the background, don't they? ... I think we can get away with that."*
- 6 Dec brief: *"note 1 and the slime blob are good"*.
- 2026-12-07-090010 +17s to +34s (frames 090026 to 090043, day 1 on screen): *"there's still gaps. it's still clipping
  the wall slightly. I can see the wall behind it. can you, like, maybe put a blob behind it so it fills it?
  also, it's missing a tentacle. I know seven tentacles kind of looks kind of weird, but I think let's give that
  tentacle here on the left. I feel bad for it. it's looking really good, though."* (D104, D105)

## Why it works (what the system has to be able to express)

- **Anatomy.** One shared eye (eye.js: cornea, iris, limbal ring, lids with thickness). Eight tentacles of 14
  control points each (D105: the eighth sits in the gap on the left, by the hinge, with its own seed and its own
  place in the deal of actions; its lip is in front of the folded boards, so its inside run goes forward beside the stack, round its front corner and across its front, never through it; seven under `?decide=D105:alt`), swept as tubes with a taper, a paler underside (`under`) and 16 suckers in two alternating
  rows that shrink to the tip. Webs between neighbouring arms (6 by 10 grid), closing the ring when there are
  eight. The tentacles grow from behind the eye, so the eye is the anchor and the arms frame it.
- **Mass behind the eye (D104, 7 Dec).** A flattened lump of the same skin (purple into slate, dotted print)
  sits between the wall and the back of the eye, a little wider than the eye, so the wall no longer shows
  between the roots. Its back stays 0.02 off the wall; its front follows the eye as it heaves, recedes and is
  pushed back, so it thins rather than going through. Not a measured part. `?decide=D104:alt` removes it.
- **One clock, written as beats.** The eye cracks open first (0.05 s, wet cue), already looking at you. The
  arms crawl out at an even, dead speed over 2 s of clock (`REACH`) and straight over the lip. At 2.15 s the
  knot is driven back (thud) and at 2.47 s the eye is suddenly looking past you (snap, `AWAY` 0.35 s), the
  arms surging on for two seconds. One big move: the hinge-side arm gathers and shoves the door in at 3.35 s
  (jo-ha-kyu, lands 0.9 s later). Then they draw back the way they came.
- **No freezes (D122.1, 7 Dec).** Robin, 6 Dec (note 224128): *"take away any of the freezes"*. Gone: the
  clock's dead stop at 2.15 s for 0.32 s and its jump of 1 s of motion in three frames, each tip's beat on the
  lip (`CATCH`), the lids opening in held frames, the shove letting go in three frames, and, woken, the stubs'
  held-then-stepped lean, the eye's re-aim in three held steps and the two-frame sideways pull. In their
  place: the clock gains the skipped 0.68 s over the two seconds after 2.15 s (`SURGE`, eased, at most half as
  fast again), so from 4.15 s every arm is where the approved run had it; inside it each arm's action values
  are eased toward the mean of their neighbouring keys (`actsOn`, most at the surge's fastest), so the
  catch-up sweeps rather than whips; and the arms' own sounds give way once the last second and the beats
  due in the next make eight cues, scrapes not counted; a point coming over the lip rises to its
  height over its first 5 cm out instead of in one frame; the lids open and the shove lets go in one quick eased move on the same sounds; the
  lean eases in from rest; the re-aim moves on every frame of its tenth of a second; the woken pull is smeared
  over eight frames as the live one already was. Kept, as quick moves on a sound: the pupil's snap and the
  eye's look past you, its glances, and the three pushes back against the wall. `?decide=D122.1:alt` brings
  back all of the above.
- **Per-arm jobs.** Eight actions (`reach, curl, flap, hold, uncurl, sweep, withdraw, fetch`) dealt round the
  arms so no two neighbours do the same thing. Sway runs tip to root (`LAG` 0.08 s, `motion.mass`): the arm
  is pulled by something outside it.
- **Contact.** Tips crawl over the lip, each point rising over its first 5 cm out (alt of D122.1: stop on it and flop over); the two hinge-side arms (three with D105's eighth) drag along the folded boards
  and the boards give (`keepOut` with press, `kit.touch`).
- **Static form.** Eight short coiled stubs (seven under D105:alt) round an eye that stays half open; a pure function of settle = 1.
- **Woken.** The eye turns to the pointer (`kit.follow`: held stare, one quick re-aim, slow lag), opens a
  little further, the stubs ease after it.
- **Replay** from 1.1 s, out of the clicked form, no jump.
- **Sound.** Cues on the beats it already has: wet at the eye opening, thud as the knot is driven back, snap as
  the eye looks past you.
  Material flesh, motif strings.
- **Rendering detail kept by 7ad3fcb:** arms and webs carry their previous positions so TRAA does not smear
  them see-through over the boards.

## What the rebuilt days should take from it

- One anchor part that the viewer reads first (here the eye), and limbs that frame it.
- Real structure that changes the silhouette (suckers, taper, underside), not surface noise.
- One even-speed crawl, one cut of the eye on a sound, one big move, one retreat on the same path (the held stop
  it had until 7 Dec went with D122.1).
- Each limb has its own job and its own clock; tips lead, roots follow.
- It touches the room and the door, and the door answers.

## Known faults left as they are

- Slight clipping against the back wall: Robin accepted it on 5 Dec (233423).
- The hole in the plaster (tickets #33 and #37) belongs to the room, which is frozen this round.

## Open questions for Robin

- None for the entity. It is the bar.
