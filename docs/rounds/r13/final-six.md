# Doors 19 to 23

14 December. Robin asked to finish 19 through 23 to the standard of 14 through 17, with sound. Keep the rooms, date lock, grey wake and replay. Look at the shapes from the calendar camera, especially in portrait. Use the existing effects bus and cue clock so a cut to another door silences the whole performance.

* 19, D199. Begin with wet beads under the tiled ceiling. A neck thins, breaks, hits the floor and fills a glossy pool. Unequal feeds push it over the sill. The heavy front divides into fingers running down the calendar. Lighter veins wick sideways along the seams and climb against gravity. Drain back into a stain and a few suspended drips that lean on hover. Use the viscous fronts and necking in REFERENCE section 5. Drop the eye. Keep both earlier builds available.
* 20, D209. Keep the speckled shell, knocks, spinning cap, six chips and route. Replace the small hatchling with a long keeled breast and a hood of bone around a low, watchful face. One pair of outsized wings. Each wrist opens at a different time, with a hooked thumb and long jointed fingers carrying scalloped, cambered skin. Show folds under compression and light through stretched skin, following [Cheney et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC4424667/). Sweep and wrap, then sink back into the cup. Wake through the eyes. Replay from the break.
* 21. Keep the three wheels and conductor. Follow the successive wheels with distant voices and close the mouths with the iris. Check the wake and WebGL on the integrated tree.
* 22. Keep the paper skeleton and tether. Give the pleats a sequence of dry attacks and a different, resonant sound at the arrest. Check that the folds read against the calendar.
* 23. Bring back the paused angler on r13-d23. Check the silhouette at the side-on turns, the darkness before the strike and the jaw in the resting form. Keep its fins, trunk, jaw, eyes and lure separate in the lab. Follow the lure with a high narrow sound that disappears before the jaw shuts.

Robin reserved 24, including its sound, on 14 December.

## What to watch

Each sheet shows four frames at calendar distance and one phone frame. Use `?all&day=19` on a
local build, switch on sound, then replay. Public unlocks are unchanged.

| Frames | Where to look | Earlier builds |
|---|---|---|
| [19](shots/day19/performance.jpg) | Two streams thicken as four threads continue to drip. Follow the first seam to the left and look above it for the returning vein. | D199:alt, D190:alt |
| [20](shots/day20/performance.jpg) | The cap leaves before either wrist clears the rim. The fingers fan out after the arm, as on the day 14 frill. Look through the skin between them when the hands come forward. | D209:alt, D200:alt |
| [21](shots/day21/performance.jpg) | Follow each throat lighting up in turn. The voices stop together on the iris. Move the pointer across the grey window. | D210:alt |
| [22](shots/day22/performance.jpg) | Look for the border switching from the lit to the dark side, then the leg pulling against the tether. Replay while the eye is following the pointer. | D220:alt |
| [23](shots/day23/performance.jpg) | See how long the light is alone. The fins follow the body through the turn like the trailing limbs on 17. The second side view shows the gills, jaw and bulb separately. | D230:alt |

The earlier coordinator studies on r13-d19b and r13-d20b remain separate. The shell shared by
both egg builds on this branch lives in `day20-shell.js`. D199 and D209 leave the other branches'
decision numbers free. The fish picks up the paused r13-d23 work, with the older handover retained.

[Sound measurements](../../SOUND.md#doors-19-through-23-14-december) cover the full sequence.
The score uses the existing effects and instruments. No new samples, network requests to services,
or changes to the sound preference are required.

## Verification

The desktop WebGPU, portrait and WebGL2 gates and the pointer sweep passed for each door.
The motion lab scores each of 25 standards separately. The shortfalls are below so the sheets
can be compared with the numbers. No movement has a dead stop.

| Day | Motion | What missed the target |
|---|---|---|
| 19 | 20/25 | The liquid threads overlap and move alike. They curl less than limbs, with one abrupt surge. |
| 20 | 23/25 | The hands share the shell's travel. The measured leading edges have no sharp jumps. |
| 21 | 22/25 | Overlapping wheel accents, their order and the roughest points on the wheels. |
| 22 | 22/25 | The wings have correlated velocities. The creases miss the median roughness and reversal targets. |
| 23 | 24/25 | The head, jaw and fins still accent together through the turn. |

The motion probes at the end of settle and the first frame of replay matched the resting and
woken poses to floating-point precision. Day 19's first probe on a thread is pinned to the ceiling.
A separate sweep of the moving tips at 30, 60 and 120 Hz returned to rest exactly at each rate.
Day 20's ten finger chains cleared each other at 60 Hz across 1,513 frames including replay.
The fish initially overtook the light and clipped the adjacent doors with its tail. On the revised
route the light leads, the turn happens clear of the calendar and all nine measured snaps are cued.

The room and board checks ran with `--wake --dt 0.03333`, including the calendar face. They
checked 538, 559, 490, 484 and 535 frames respectively. No collisions. Every door returned to
grey with zero difference in the recorded geometry. In `tools/clip.mjs`, bounding boxes now
exclude distant boards and solids before the original tests run. Forcing a board through the
choir produced the same 655 part hits as before. A grid of 8,505 rays over door 19 agreed with
the original on the nearest object and distance for every sample, including 18 hits.
