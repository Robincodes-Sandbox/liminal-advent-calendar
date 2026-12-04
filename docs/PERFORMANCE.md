# Performance

A sweep on 2026-12-04 after Robin's report that the calendar felt laggy: "fps is good but e.g. mouse
light trails cursor by .5s etc, movement, clicking on doors feels slow". Everything here was measured
in headless Chrome (WebGPU, Metal) on this Mac, with the scripts in `tools/perf/`. The machine was
running other agents throughout (load average 7 to 9), so single runs vary by about 3 ms. The
numbers that decided anything come from interleaved runs in one browser (`ab.mjs`) or from toggling
two states in one page (`pair.mjs`).

## Where the time went

The frame was GPU-bound. Before the fixes, at 1512x945 with a device pixel ratio of 2 (a MacBook
screen) on the high tier:

| Measure | Before |
|---|---|
| Frame interval, mean | 33 to 49 ms |
| Frame interval, p95 | 49 to 72 ms |
| Main-thread work per frame, p50 | 3.4 ms |
| Draw calls | 494 |
| Triangles | 192k |
| Long tasks | none |
| Heap allocated per frame | about 330 KB |

At 1440x900 and a pixel ratio of 1 on the automatic tier the p50 was 17.4 ms and the p95 49.6 ms.

The main thread had plenty of room. The cost was in the post-processing, measured with `?off=` and
paired toggles on the high tier at Retina size:

| Stage | Cost |
|---|---|
| SSGI at full resolution | 12.1 ms |
| GI denoise, inline | 5 to 7 ms |
| TRAA | about 5 ms (it also hides the GI noise, so it stays) |
| Lighthouse beam in the composite | about 2 ms on one run, within noise on another |
| Grade | about 1 ms |
| Bloom passes | 0.6 ms |
| Sea | 1.3 ms |
| Fog banks | 1.0 ms |
| Lighthouse and island | 0.9 ms |
| Beam light shadow redraw | 0.9 ms |
| Key light shadow redraw | 0.7 ms |
| Cloud, figures, elders while dark | within noise |

## Fixes

Each is its own commit with the measurement in its message.

| Commit | Change | Before | After | Switch back |
|---|---|---|---|---|
| 12a24d3 | SSGI renders at half resolution | mean 33.2, p95 49.3, p99 53.2 ms | mean 19.6, p95 30.6, p99 36.7 ms | `?ssgi=1` |
| b73de4c | The low tier skips the eleven bloom passes instead of drawing and discarding them | 0.6 ms on low | 0 | none needed, output identical |
| 1188835 | The GI denoise renders once into a half-float texture at the GI's resolution. It used to run per pixel at full resolution in the composite and again in bloom's bright pass | mean 25.8, p95 34.3, p99 40.4 ms | mean 20.8, p95 32.4, p99 33.4 ms | `?dn=inline` |

The loader and click agents' commits landed at the same time (67fc89b, b976098, 01326b8) and cover
first-frame pipeline builds and door-click feedback.

Visual checks, against a second capture of the old path for scale:

- Half-resolution SSGI: mean pixel difference 0.48/255 over the whole frame, p99 5/255. A crop of the
  calendar shows no visible change.
- Denoise into a texture: 0.33/255 on the calendar crop, against 0.29/255 between two captures of the
  old path. Within run-to-run noise.

`?off=shafts,bloom,denoise,beam,grade,traa` turns a stage off, for measuring what it costs.

## Where it is now

The automatic tier, 25 seconds from load, after the fixes:

| Size | Tier reached | Frame p50 | p95 | p99 | Main thread p50 | Heap per frame |
|---|---|---|---|---|---|---|
| 1440x900, ratio 1 | low at 11 s | 8.6 ms | 24.3 ms | 26.6 ms | 2.9 ms | 262 KB |
| 1512x945, ratio 2 | low at 11 s | 8.8 ms | 25.0 ms | 34.1 ms | 2.9 ms | 265 KB |

The p95 and p99 include the first seconds on the high and medium tiers. Fixed tiers at Retina size,
interleaved:

| Tier | Mean | p50 | p95 |
|---|---|---|---|
| high | 18.9 ms | 16.6 ms | 34.5 ms |
| medium | 14.2 ms | 10.8 ms | 29.1 ms |
| low | 8.6 ms | 8.3 ms | 14.6 ms |

Medium is mostly 8.3 ms frames with a missed one every four to six frames. With the machine this
loaded the adapter settles on low even at 1440x900. On an idle machine it may hold medium; that
needs checking on Robin's screen with `__advent.tierLog()`.

## Input latency

`lag.mjs` jumps the pointer and samples the screen each frame until the torch's lit patch has
arrived. On the high tier at 1440x900, after the fixes:

- With TRAA: 90% of the way there in 65 to 152 ms (4 to 7 frames).
- With TRAA off: 64 to 170 ms. TRAA adds no measurable lag, so it was left as it is.

What is left is the torch's own smoothing (a 35/s lerp reaches 90% in 66 ms) plus a frame or two of
GPU queue. Before the fixes, with 30 to 50 ms frames, the same 4 to 7 frames came to 170 to 350 ms
before the browser's own compositor latency, which matches the half second Robin saw. The frame time
was the lag; the smoothing constants from d1f84f0 were not changed.

## What is left, ranked

1. **The adapter drops to low on a loaded machine.** Low looks plainer (no bloom, one GI slice).
   Check on Robin's screen whether it holds medium when nothing else is running. If it drops when it
   need not, the thresholds in `render/adapt.js` are the place: it steps down when the p95 is over
   20 ms for two 2-second windows, and the first window after load still holds warm-up hitches.
2. **Sea and fog, 2.3 ms together.** The sea's fragment shader runs several `mx_noise` calls; the five
   fog planes run four `mx_noise` each plus `sky()` and `beamLit`, and are taller (height x 1.9 + 4)
   than what they cover needs (about 1.35 x height). Trimming the planes and baking one noise octave
   into a texture are the likely wins. Both change the look and need Robin's eye.
3. **SSGI further down.** Scale 0.35 saves about 2.0 ms more and 8 steps instead of 12 about 1.2 ms on
   the high tier. Not applied: the GI would get softer and the high tier is the one meant to look best.
4. **Shadow redraws, 1.6 ms.** The key light's 2048 map and the beam light's 1024 map redraw every
   frame. The key could redraw only when a door or horror moves, as the torch does a few times a
   second, but the horrors animate constantly, so shadows would step. A switch, not a default.
5. **Tier switch hitch.** One or two frames of 25 to 42 ms after each `setTier`. It is not the elder
   material swap (the same with the swap disabled); it is most likely the render targets resizing for
   the new pixel ratio. It happens at most a few times per visit.
6. **Heap churn, about 265 KB a frame.** Nearly all of it is inside three.js's renderer (the sort,
   render-object updates, cache keys); the app's own share is small (elders `grow` about 5 KB). No
   long tasks or GC pauses showed in the traces. Not worth chasing.
7. **WebGL's first frame blocks 3 to 5 s.** r187 deletes programs while polling
   KHR_parallel_shader_compile. WebGPU is the main path; low priority.
8. **Elders mask upload warning during warm-up.** The 1536x400 mask canvases upload before
   `elders.update` paints them, which logs a harmless CopyExternalImageToTexture warning. Drawing them
   once at creation would silence it.

## Smaller things noted in code

- `main.js`: `updateTorch` allocates a `Vector3` each frame, the camera code clones `focus` each frame,
  and `director.state()` runs every frame. Each is a few objects; the heap profile shows them as noise.
- `calendar/doors.js`: `state()` builds an object per live door per frame and `gaze()` raycasts per
  live door per frame while the pointer is over the calendar. Cheap at today's door counts.
- `main.js`: `dt` is clamped to 50 ms, so any frame longer than that runs the animations slowly. Rare
  now frames are shorter.
- `world/elders.js`: the figure redraw runs every 1.1 s and costs 0.2 to 0.7 ms of main thread. Not a
  hitch.

## Measuring

The scripts take the site at https://liminal-advent-calendar.projects.localhost and use the
Playwright install in `~/Projects/node_modules`.

- `tools/perf/ab.mjs`: interleaved A/B of query strings or patched files, one browser, a fresh page
  per run. `VW=1512 VH=945 DSF=2 FR=200 node tools/perf/ab.mjs 4 "head=?reset&all&still&tier=high" "x=?reset&all&still&tier=high&off=denoise"`
- `tools/perf/pair.mjs`: toggles two states in one page in alternating blocks, which cancels drift.
  Best for the cost of one scene object.
- `tools/perf/prof.mjs`: frame time, GPU time per pass, draw calls, long tasks, heap churn and CPU
  self-time.
- `tools/perf/lag.mjs`: frames for the torch to follow a pointer jump, read from the pixels.
- `tools/perf/heap.mjs`: top allocators per frame.
- `tools/perf/tierhitch.mjs`: the longest frame after each tier switch.
