# Day 24: Cthulhu

**The idea:** inside the box is a small plank door in a wall, on a chain. Cthulhu is behind it. It tries to force
its way out through that door, can't, and creeps round the outside of the calendar instead: one tentacle over the
top left corner, then another, then another, then all of it, and the whole calendar shakes. Then it is gone as fast
as it came.

Door: 2x2. Room: void (the vestibule, the wall with its doorway and iron frame, and the black beyond are room,
interiors.js; unchanged from master). Code: `public/js/horrors/day24.js`, branch r15-d24. Material: one wet hide
(`materials.js` 'wet') for head, body, tentacles and hands. presentFor 9, replayFrom 0.3.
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

At rest the door is ajar 0.38 rad on a slack chain, an eye at the crack with its lids low and two tentacle tips
curled round the door's edge. Master's rest was the same idea at 0.42 rad without the chain.

## Beats (present, 9 s)

1. 0 to 0.75: the door is drawn to; the boards bow as the weight comes on behind them.
2. 0.78, 1.5, 2.22: three shoves, each harder. The door is thrown to the end of its chain, bounces, is held hard,
   and falls back as the thing gathers itself. Hide and an eye fill the crack. Tentacles come through the gap
   between the leaf and the jamb: two take hold of the door, one gropes up the wall, one goes out over the lip,
   one along the floor. The third shove racks the leaf on its hinges.
3. 2.95 to 3.6: it gives up. The tentacles go back in, the last one pulls the door to, and the door clacks shut.
4. 4.15, 4.7, 5.25: three tentacles over the top left corner, one at a time, each landing with a thud.
5. 5.85 to 6.75: the head comes round the corner, the body a moment behind it; the hands take the top and left
   edges; the wings open one finger after another.
6. 6.75 to 7.95: it has hold of the calendar and hauls on it three times. Each haul draws back first.
7. 8.0: gone, the body a moment before the head.
