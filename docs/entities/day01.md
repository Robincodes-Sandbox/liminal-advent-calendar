# Day 1: The knot (reference, not rebuilt)

**The idea:** seven tentacles round one eye, in a flooded washroom. It is the quality bar for the round.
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

## Why it works (what the system has to be able to express)

- **Anatomy.** One shared eye (eye.js: cornea, iris, limbal ring, lids with thickness). Seven tentacles of 14
  control points each, swept as tubes with a taper, a paler underside (`under`) and 16 suckers in two alternating
  rows that shrink to the tip. Webs between neighbouring arms (6 by 10 grid). The tentacles grow from behind the
  eye, so the eye is the anchor and the arms frame it.
- **One clock, written as beats.** The eye cracks open first (0.05 s, wet cue), already looking at you. The
  arms crawl out at an even, dead speed over 2 s of clock (`REACH`), each tip catching on the lip (`CATCH`)
  and flopping over in a few frames. One held stop at 2.15 s for 0.32 s, then a jump: every arm somewhere
  else and the eye looking past you (`AWAY` 0.35 s). One big move: the hinge-side arm gathers and shoves the
  door in at 3.35 s (jo-ha-kyu, lands 0.9 s later). Then they draw back the way they came.
- **Per-arm jobs.** Eight actions (`reach, curl, flap, hold, uncurl, sweep, withdraw, fetch`) dealt round the
  arms so no two neighbours do the same thing. Sway runs tip to root (`LAG` 0.08 s, `motion.mass`): the arm
  is pulled by something outside it.
- **Contact.** Tips stop on the lip and flop over it; the two hinge-side arms drag along the folded boards
  and the boards give (`keepOut` with press, `kit.touch`).
- **Static form.** Seven short coiled stubs round an eye that stays half open; a pure function of settle = 1.
- **Woken.** The eye turns to the pointer (`kit.follow`: held stare, one stepped re-aim, slow lag), opens a
  little further, the stubs lean after it.
- **Replay** from 1.1 s, out of the clicked form, no jump.
- **Sound.** Cues on the beats it already has: wet at the eye opening, thud at the hold, snap at the jump.
  Material flesh, motif strings.
- **Rendering detail kept by 7ad3fcb:** arms and webs carry their previous positions so TRAA does not smear
  them see-through over the boards.

## What the rebuilt days should take from it

- One anchor part that the viewer reads first (here the eye), and limbs that frame it.
- Real structure that changes the silhouette (suckers, taper, underside), not surface noise.
- One even-speed crawl, one held stop, one cut, one big move, one retreat on the same path.
- Each limb has its own job and its own clock; tips lead, roots follow.
- It touches the room and the door, and the door answers.

## Known faults left as they are

- Slight clipping against the back wall: Robin accepted it on 5 Dec (233423).
- The hole in the plaster (tickets #33 and #37) belongs to the room, which is frozen this round.

## Open questions for Robin

- None for the entity. It is the bar.
