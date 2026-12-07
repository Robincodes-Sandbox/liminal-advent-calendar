# Day 2: The bubbling mass (reference, not rebuilt)

**The idea:** a heavy green jelly wells up out of a cellar, folds over the sill and sheets down the doors
below, with amber eyes sunk in it. With day 1 it is the quality bar; it is not rebuilt this round.

Door: wide, row 3 (the doors below are 18 and 11). Room: dressed cellar with specimen jars (unchanged).
Code: `public/js/horrors/day02.js`, last change 1b89cdf (see-through and refracting).

## Robin's words

- 2026-12-05-142805 +62s to +90s (pointer on door 2; ticket #39): *"not coming out as far as it was before"*,
  *"too slow and it's not coming all the way down, which was good before"*, *"the eyes need to be more prominent
  because they need to stick out of the globe a bit better"*.
- 2026-12-05-152844 +35s (frame 152920, door 2 open): *"It's really good, the eyes are popping in there, it's
  gross, a lot of it."*
- 2026-12-05-223307 +11s: *"Blob monster, I really like."* +16s: *"Can we make it transparent with even
  refraction effects relatively cheaply?"* (done, 1b89cdf).
- 2026-12-05-233423 +173s (frame 233722, the blob out): *"still not looking around enough. It's still not
  luminous enough."* +213s to +221s: *"number two ... It just needs more movement ... more realistic ... it looks
  a bit too random at the moment."*
- 6 Dec brief: *"note 1 and the slime blob are good"*.

## Why it works (what the system has to be able to express)

- **Anatomy: a soft body with no skeleton.** One metaball field (marching cubes, 46 cells across a 2.2 cube)
  for the mass; the sheet on the face of the calendar is a height field over the panel cut by a signed
  distance. Seven amber eyes half sunk in the skin, two more as bulges under it. Bubble domes (4 at once,
  5 holes each) that thin, tear and collapse.
- **Weight.** It surges, stalls and surges again, each push a different size; a lobe swells ahead and sags
  back; the top slumps and spreads instead of doming. Wider than tall.
- **Contact with the calendar.** It folds over the sill in a thick roll; the rim splits into fingers that
  catch on the door frames below, swell and break over; the strip between doors has no edge so that finger
  runs on. Beads hang; two neck into a string that snaps.
- **Material.** See-through green jelly refracting the room behind it, cheaply: `viewportSharedTexture`
  sampled at a screen UV bent by the view normal (`backdropNode`), tinted green. Day 11 reuses it.
- **No dead stop** (D122.2, 7 Dec): the biggest push lands with its thud at 2.0 s and the slump runs straight on;
  everything after it comes 0.24 s sooner than it did. `?decide=D122.2:alt` brings back the 0.24 s stop.
- **Static form:** a low lumpy puddle on the floor with three bubbles and one eye open. **Woken:** the eye
  turns and widens, the puddle swells a little on that side, a second eye opens a crack. **Replay** from 0.7 s.
- **Sound:** material ooze (bubble, squelch, slither), gurgle voices, reed organ motif.

## Outstanding asks (recorded, not scheduled by this round's brief)

Robin's 233423 asks postdate the "it is good" verdict only by a few hours, and the 6 Dec brief still calls it
good. If it is touched again, the r6-a hand-over's advice stands: author a look timeline for the eyes (where
each looks, when) instead of adding glance noise; raise luminosity through emissive and rim on the jelly,
checked against the refraction; return the reach and the run down the doors below to what it was before.

## What the rebuilt days should take from it

- A soft body keeps its volume: what spreads thins, what piles up thickens.
- Eyes sit in the body (sunk, bulging, opening one by one), not stuck on top.
- It uses the calendar itself as terrain.
- The refraction trick is the cheap translucency for every glassy or jelly entity (9, 10, 11, 19).

## Open questions for Robin

- The 233423 asks (look around more, more luminous, less random): do them in this round as a patch, or leave
  day 2 frozen as the bar?
