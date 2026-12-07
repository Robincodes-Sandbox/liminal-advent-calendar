# Day 11: The shell

**The idea:** a coiled, shimmering, translucent shell spins out of a desert room, growing as it comes, and
the soft thing living in it looks out with an eye and seven arms, shy and curious.

Door: 1x1. Room: a desert (353197d, from Robin's ask; unchanged). Code: `public/js/horrors/day11.js`,
353197d. Material bone, presentFor 7.4, replayFrom 0.46.

## Robin's words

All from 2026-12-05-223307 +521s to +547s, frames 224150 to 224215 ("Levin", the transcript's spelling of
eleven), all done in 353197d:

- *"I really like this, make it more shell textured"*.
- *"Give it three more seconds, give it a few more little personality things"*.
- *"a proper shimmering translucent kind of shell"*.
- Inside, *"a vast, Desert ... not a beach"*.

## What must exist

### Anatomy (hard shell, plus tentacle chains)

- **Shell.** A logarithmic spiral tube (each whorl 2x the one inside, 3.2 whorls, tube radius a third of the
  spiral radius, flattened side to side), 210 rows by 24 round. Rigid: one transform. Surface: growth lines
  along the whorl, red ribs (14 a whorl over the outer 2.6 whorls) that flick up from the centre outwards, a
  row of spines along the keel. Translucent with a nacre shimmer: the day 2 backdrop for see-through plus an
  iridescent thin-film tint by view angle.
- **Aperture.** A glowing mouth (emissive) that can close.
- **Eye.** One shared eye, slit pupil, follows the pointer.
- **Arms.** Seven soft arms (22 points each), one chain and one spring per arm, each with its own job:
  reaching, flapping, sweeping, coiling. Never two neighbours unrolling together.

### Static state

A small, tight shell standing on its edge on the tray floor, spines short, the aperture closed.

### Presentation (7.4 s)

| t (s) | beat |
|---|---|
| 0.00 to 0.46 | Knocks against the boards inside the door, then against the back wall. |
| 0.46 to 1.40 | Spins out, growing as it comes; ribs flick up from the centre outwards; spines pop along the keel. |
| 1.40 to 2.60 | The arms unroll from the aperture one after another; the eye peeks, opens and finds the pointer. |
| 2.60 to 3.20 | Lurches at the viewer and holds there 0.3 s looking at it, its sway, arms and springs still running (D122.11, 7 Dec; in its alt it stands dead still for those 0.3 s; the beats keep their times either way). |
| 3.20 to 4.20 | Ducks shyly half into its shell, arms withdrawn in a stagger, then peeks back out. |
| 4.20 to 5.20 | Taps the air at the viewer twice with its reaching arm. |
| 5.20 to 6.00 | Preens a wave up its ribs. |
| 6.00 to 7.40 | Snatches its arms back in, every other one whipping into a coil, and is yanked home, rocking to rest. |

### Mouse-over and click

- Woken: the aperture opens a crack and the eye looks out at the pointer; one arm tip shows.
- Click: replay from 0.46, the spin-out, blending out of the held pose.

### Light

The aperture glow and the shimmer are emissive. No run-time light.

### Sound cues

- thud for each knock (two).
- crumble or creak as the ribs flick up.
- wet as the arms unroll.
- tick for each air tap.
- snap as the arms are snatched in, and a smaller snap each for the second arm in and the last (D122.11, 7 Dec;
  those two went without a sound of their own in its alt).

## Round 11 checks (7 Dec, D122.11 chosen)

Before is the alt (`?decide=D122.11:alt`), after is D122.11; figures from the motion lab
(`tools/motion/out/day11/before-r11-alt` and `after-r11`).

- Longest run of frames where the largest step of any part is under 0.0005: 24 frames from 3.72 s before (the
  dead stop after the lurch), none in the performance after. The settle is still for all its 95 frames either
  way: it is home and at rest before the performance ends, and this key does not touch that.
- Largest change of step between frames: 0.187 at 0.63 s before and after (the shell coming through, untouched).
  Round the hold (3.4 to 4.4 s) 0.039 either way; on the way home (8 to 9 s) 0.076 at 8.4 s before and 0.074
  after (arm 6).
- Standards: 23 of 25 before, 24 of 25 after. S22 cued snaps 4 of 6 to 5 of 5: the second arm in (8.317 s) and
  the last (8.6 s) were quick, strike-eased snatches at about ten times their usual step, so each has a smaller
  snap on its frame (8.30 and 8.60 s); nothing was slowed. S15 (overlapping parts accent one at a time) fails
  either way, 70% over 36 pairs to 63% over 34. S23 5 to 7 cues in the busiest second. J1 0.27 to 0.26, J2 0.3,
  J3 1.3% to 1.2%. Every other cue is on the same frame in both runs.
- Clipping: 0 hits in 771 frames; with waking, 0 hits in 1204 and the static form restored exactly
  (difference 0).
- Gate (replay, hover, open all, no console errors): desk, portrait and WebGL2 with no fails and no errors.
  Frame time p50 and p95: desk 8.4 and 24.7 ms, portrait 8.4 and 17.6, WebGL2 16.7 and 50.
- Waking (`tools/wake.mjs`) fails on the eye and its lids jumping in one frame as it wakes: 0.025 at 0.89 s on
  the alt, 0.047 and 0.046 at 0.71 and 0.77 s on two runs of D122.11. The waking pose runs on the page's wake
  value with the clock at 0, which this key does not touch, so it predates it; the size and the frame move
  between runs. Ticketed as liminal-advent-calendar#149.
- Sound: two smaller snaps added (strength 0.4 and 0.35). Nobody has listened.
- Frames judged from: `docs/rounds/r11/shots/day11/desk-hold-and-home-after.jpg` (desk at 2.7, 3.3, 3.9, 8.1 and
  8.7 s).

## Keep and drop

- **Keep from 353197d:** the shell geometry and texture, the shimmer and translucency, the personality beats
  (peek, duck, taps, preen), and the staggered shy withdrawal, which is the part that worked.
- **Fix:** the failures on S12 (no travelling lag from tip to root), S16 (the front part does not accent
  first) and S17 (arms cross on screen). One spring per arm with mass, front arms accenting before back ones,
  and arm paths laid out so they fan rather than cross.

## Open questions for Robin

- None new.
