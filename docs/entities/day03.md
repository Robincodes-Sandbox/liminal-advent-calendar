# Day 3: The bouquet

**The idea:** a red bud with an eye in its tip opens into a flower of fleshy petals, throws out a puff of
pollen, and lets loose a bunch of eyed stalks that look around on their own clocks.

Door: 1x1. Room: parlour (unchanged; Robin's "strange green foggy space" is a room request, see below).
Code: `public/js/horrors/day03.js` on master; WIP de1941b on r6-a. Material stalk, presentFor 4.4,
replayFrom 0.55.

## Robin's words

- 2026-12-05-142805 +1s: *"needs a bit more form ... too crumpled up ... come out further ... stay out for a
  few seconds ... too jerky ... different motion in each of the different stalks ... looking left and right ...
  sticking out a bit further ... work on the petals and then refold up"*.
- 2026-12-05-223307 +37s (frame 223345, door 3 open): *"this little flower is good, but it needs to kind of be
  looking around more"*; *"jerking left and right a bit"*.
- 223307 +66s to +107s: *"a little puff of pollen comes out as it opens ... more forceful"*, *"it shoots out
  more"*, *"a few little branchlets"*, *"In its inactive state, I want to see a few more petals and kind of
  rotating"*. The room: *"strange green foggy space with a sort of internal light"*.
- 2026-12-05-233423 +215s to +221s: *"I think three ... It just needs more movement ... more realistic ... it
  looks a bit too random at the moment"* (said straight after day 2; it may refer to either).

## What must exist

### Anatomy

- **Bud and head.** A fleshy receptacle with two whorls of petals: 8 outer, 6 inner (the r6-a count Robin
  has not yet seen; "a few more petals"). Each petal is a curved sheet with a thick base, a thinner blade
  and a tip that curls back. Two bones per petal (base hinge, mid-blade) so it can open, overshoot and curl
  separately; the tip curl is a third, smaller bend.
- **Central eye.** The shared eye (eye.js), goat slit, heavy lids, third lid. It is the anchor part.
- **Stalks.** Eleven green stalks from the heart, each a chain of 10 to 12 points swept as a tapered tube
  with an eye at the tip. Each carries one or two **branchlets**: a short side chain of 4 to 5 points, budded
  off two thirds of the way up, with a small closed bud or a tiny eye (6 branchlets in total, as on r6-a).
- **Pollen.** About 60 instanced grains (r6-a has 56), pale amber, emissive, with a short life.
- **Neck.** One stem chain of 6 to 8 points from the back wall to the receptacle. It carries the shoot.
- Surfaces: petals red with a darker vein pattern and a translucent edge (subsurface fake through emissive
  rim, not a light); stalks green with a paler underside, like day 1's arms.

### Static state

A closed bud on a short stem in the cavity, outer petals parted a crack so more of them read than now
(Robin: "a few more petals"), turning slowly on its stem axis (Robin: "kind of rotating"; about one turn in
20 s, a pure function of time, no spring). One half-lidded eye peers out of the tip. Stalks fully inside.

### Presentation (beat script, 4.4 s; Robin asked for it to "stay out for a few seconds", so 6.0 s is
proposed, as r6-a has)

| t (s) | beat |
|---|---|
| 0.00 | Eye at the tip already open on the viewer. |
| 0.05 to 0.55 | The neck crawls the bud forward at a dead even speed. |
| 0.55 to 0.80 | The shoot: the rest of the way at once, out past the frame to about z +0.9 (Robin: "come out further", "shoots out more"). Stops dead. |
| 0.80 to 1.60 | Petals peel back one at a time, outer whorl first, tip curling first, each overshooting and settling part-way. |
| 1.00 | The pollen puff: grains thrown out from the heart in one burst along a cone, fast then dragging (Robin: "more forceful"). |
| 1.10 to 2.00 | Stalks unroll tip first; hinge-side ones catch on the folded boards (keepOut), lean on them still creeping, and slip past (D122.3; in its alt they stop on the boards and slip past in a few frames). Branchlets unfurl a beat after their stalk. |
| 2.00 to 3.80 | The look-around: each stalk on its own job and clock (reach, curl, flap, sweep, kink, hold; no two neighbours alike). The head turns left, holds, cuts right, holds (Robin: "looking left and right"), the stalk eyes leading their stalks. |
| 3.80 | Every head tilts to the same wrong angle in one cut; the bud's third lid crosses once. The stalks, petals and pollen run on through it (D122.3, 7 Dec; its alt is a dead stop, 0.25 s at 4.70 in the 6.0 s build, and everything after it comes 0.25 s later). |
| 4.20 onward | Settle (1.6 s): stalks coil and draw back along their paths, petals close inner whorl last, the bud withdraws on the neck. |

The ±1.5 limit holds only for the static state; the opened flower may grow to about 1.5x while it is out.

### Mouse-over and click

- Woken: the bud leans after the pointer and the outer petals part a crack; the eye holds, then cuts round to
  the pointer at the wrong angle, lid a little wider. The rotation slows while woken.
- Click: replay from 0.55, the start of the shoot, so it leaves from the static bud with no jump.

### Light

Emissive only: pollen grains, the petal rims, a faint glow in the heart that rises as the petals open.
No run-time light.

### Sound cues

- wet at 0.05 (eye, bud).
- snap at the shoot's dead stop (0.80).
- creak for each of the first three petals (stalk material).
- tick at the pollen puff.
- snap at the head-tilt cut.
- scrape where a stalk drags on the boards.

## Keep and drop

- **Keep from r6-a de1941b:** the petal counts (8 + 6), the pollen system, the branchlets, the SCAN table
  (authored look targets per stalk), presentFor 6.0. Its own hand-over judged it 22/25 and recommended a
  rebuild from key poses rather than more tuning.
- **Keep from master:** the jo-ha-kyu crawl then shoot, petals peeling one at a time with overshoot, the
  wrong-angle head tilt, the hinge-side catch on the boards.
- **Drop:** the jitter Robin calls "jerking left and right" and "too random". The look-around must be authored
  key poses with holds, not noise. Drop the crumpled petal shapes ("too crumpled up").

## Open questions for Robin

- The green foggy room is a room change and the brief freezes rooms this round. It is WIP on r6-a. Leave it
  for a later round?
- Does "more realistic ... too random" at 233423 +215s refer to day 3 or day 2?
- Is presentFor 6.0 (as on r6-a) right for "stay out for a few seconds"?
