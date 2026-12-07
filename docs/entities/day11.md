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

## Keep and drop

- **Keep from 353197d:** the shell geometry and texture, the shimmer and translucency, the personality beats
  (peek, duck, taps, preen), and the staggered shy withdrawal, which is the part that worked.
- **Fix:** the failures on S12 (no travelling lag from tip to root), S16 (the front part does not accent
  first) and S17 (arms cross on screen). One spring per arm with mass, front arms accenting before back ones,
  and arm paths laid out so they fan rather than cross.

## Open questions for Robin

- None new.
