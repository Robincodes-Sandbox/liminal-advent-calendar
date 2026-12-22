# Day 24: Cthulhu

**The idea:** inside the box is a small plank door in a wall, on a chain. Cthulhu is behind it. It tries to force
its way out through that door, can't, and creeps round the outside of the calendar instead: one tentacle round the
top left corner, then another, then another, then its head, huge and slowly pulsing, peering round the corner
while the whole calendar jolts. The head is a heavy folded mantle, dark olive bruised to purple, with seven small
sunk eyes and a beard of thirteen tentacles. Then it is gone as fast as it came.

Door: 2x2. Room: void (the vestibule, the wall with its doorway and iron frame, and the black beyond are room,
interiors.js; unchanged from master). Code: `public/js/horrors/day24.js`, branch r15-d24. Material: one matte hide
(`materials.js` 'skin' at roughness 0.86) for head and tentacles. presentFor 9, replayFrom 0.3.
The build notes, measurements and open questions are in `docs/rounds/r15/r15-d24.md`.

## Robin's words

- 22 Dec 2026: *"it's cthulu. first we see it peeking through the door, trying to squeeze through, tentacles
  flapping out. then it retreats. but then it appears around the top left corner of the calendar, first one
  tentacle, then another, then another then finally its full form, and as it appears the whole calendar shakes
  lol. Then disappears as fast as it arrived."*
- 22 Dec 2026, on the first build: *"yeah 24 looks ok. more iteration please, a couple more highly adversarial,
  critical review phases. it looks ok but too weird and artifical. movement isn't great. also keep the door that
  was there before (the door inside the door from previous 24) - cthulu tries to get out of that, can't, creeps
  round outside."*
- 22 Dec 2026, on the second build: *"24 - better, buut the big cthulu reveal looks ridiculous haha. do a better
  cthulu, maybe just its bulbous pulsating head peeking round"*
- 22 Dec 2026, on the third build: *"haha. 24 better. looks like squidward. make it look less like squidward (just
  the head needs work)"*
- 2026-12-05-153426: *"Oh, put a lot of effort into 24 as well and cover the old bridge tentacle."* The frame
  (153430) shows door 24 open with the old placeholder ball. Ticket #47 read the second clause as a
  transcription slip.
  That was about the first door 24 (the eye and wheels, c415091), which this horror replaces; its small door is kept.
- On breaking the space limits: *"yes this is day 24 it's allowed haha"*, *"yeah go fucking nuts haha"*.

## Inner door

Five planks on two iron straps, hinge knuckles on the left, a lock plate, ring and keyhole on the right, hung in
the wall's doorway (x -0.17 to 0.27, top 0.3, at z -0.26) and opening outward. It is master's door (c415091) with
two changes. Each plank is its own piece, so the leaf can bow, part between the boards and shudder when it is
leant on. And a chain of 14 links runs from a staple on the wall to a plate by the lock: its length is the gap at
0.5 rad, so that is as far as the door goes, and the chain sags and swings when the door is nearer shut.

At rest the door is ajar 0.44 rad on a slack chain, an eye at the crack with its lids low and five tentacles out
round the door's edge, blunt ends and pale suckered undersides showing. Master's rest was 0.42 rad without the chain.

## Beats (present, 9 s)

The camera is right in on the small door for beats 1 to 3 (`pull` 2), then draws back, across and up for the corner.

1. 0 to 0.6: the door is drawn to; the boards bow as the weight comes on behind them.
2. 0.65, 1.25, 1.85: three shoves, each harder. The door is thrown to the end of its chain, held hard, and falls
   back. Hide and an eye fill the crack. Tentacles slide out through the gap between the leaf and the jamb: two
   take hold of the door, one gropes up the wall, one goes out over the lip, one along the floor.
3. 2.45 to 3.0: it gives up. The tentacles slide back in, the last one pulls the door to, and the door clacks shut.
4. 3.2, 3.8, 4.4: three tentacles round the top left corner, one at a time: down the corner post, along the top
   rail, over the corner itself with its end hanging into the opening. Each takes half a second to slide round,
   slaps down and jolts the calendar.
5. 5.1, 5.55, 6.0: three pulls on them, each one a jolt. The first brings the head low round the left edge,
   face along the edge, so its eyes show first; the next two lift it over the corner and turn it to us. Only the
   head: the calendar hides the rest. Two more tentacles drop over the top and the left side.
6. 6.3 to 8.1: it holds: the mantle swells and throbs, the beard writhes, it leans in a little, the small eyes
   jump about and the two big ones stay on us.
7. 8.1: gone in 0.3 s, head first, the tentacles sliding back round the corner tip last.

A tentacle never changes length: each slides along a fixed path from a hidden root. No springs, overshoot or
draw-backs anywhere; the timing is linear slides that stop dead, `ease.lunge` pulls and an `ease.strike` exit.
