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

## At rest (2026-12-05)

Robin, liminal-advent-calendar#34: *"try and optimize so that when everything else is in kind of a static
state, it's not using up a lot of cycles. when I click on this, I want it to start from that."* Measured
with `tools/perf/idle.mjs` over 20 s, tier high, 1512 x 945 at DSF 2, machine loaded. Headless Chrome
runs rAF at 90 to 100 a second rather than at vsync, and its GPU timestamps include queue waits (they
read over 100% busy), so the GPU process's CPU time stands in for GPU cost.

**Frozen horrors were re-uploaded every frame.** three r187 (`Attributes.update`) re-sends every
`DynamicDrawUsage` attribute on every render call, the scene and each shadow pass, changed or not. With
all doors open that was about 300 MB a second and 64% of the main thread, for horrors that were not
moving. `calendar/doors.js` now switches a horror's dynamic attributes to static when it freezes
(`rest`, one last upload of the rest pose) and back when it wakes or replays (`unrest`), before it moves.
Instance matrices are left alone: three picks their buffer from the usage when the pipeline is built.
Day 2's marching-cubes and sheet attributes are static all the time, since every frame that changes
them flags them; while it plays, uploads went from 2.9 to 0.65 MB a frame.

**The page draws at 30 fps when nothing is happening** (`main.js`, `?idlefps=N`, 0 to turn it off). At
rest means no door or horror moving, no input for 1.5 s, the box and torch settled on the pointer, no
camera lean and the beam's wash round the back. Any input wakes it on the next frame (3 to 8 ms after
the event in `wake` tests, no long first frame). The sea, fog and beam keep moving, at 30 fps. While
at rest the key light's shadow redraws every 8th frame (about 4 a second) and the adapter ignores the
slow frames (`adapt.pause`). `__advent.idle()` reports the state.

| State | main thread busy | renderer process | GPU process | loop CPU p50/p95 |
|---|---|---|---|---|
| All open, before | 99.9% | 32.8% | 30.8% | 28.6 / 32.4 ms |
| All open, after | 27.1% | 33.1% | 26.7% | 6.9 / 8.0 ms |
| First visit, before | 26.7% | 32.2% | 32.5% | 3.7 / 4.2 ms |
| First visit, after | 17.1% | 22.5% | 22.1% | 3.6 / 4.3 ms |

Before, the all-open page managed 35 fps with the main thread saturated; after, it can draw at full rate
the moment anything moves. Shimmer (EYE.md measure at doors 1, 9 and 13) and `clip.mjs 1 --wake` are
unchanged.

Not done, and why:

- Dropping resolution at rest: the tier switch hitches 25 to 42 ms and the look changes.
- Stopping TRAA once converged, or freezing SSGI: the sea, fog and jitter keep moving, so the shimmer
  would come back and SSGI's noise needs TRAA's accumulation.
- Resting through the beam's wash: its shadows move about 50 px a frame at 30 fps and would judder. The
  wash is lit about a quarter of the time, so the page runs at full rate then.

For Robin: the rest rate (30), resting through the beam wash, the key shadow's rest rate (every 8th
frame), and whether hovering an awake horror should rest too (it runs at full rate now).

## Phone (2026-12-05, round 6)

Robin, voice note 2026-12-05-223307: *"I want full optimization as well, so that this runs a lot faster,
especially on mobile."* Measured with `PHONE=1 OPEN=all node tools/perf/prof.mjs "?all&idlefps=0" 8`: a
phone in portrait (390 x 844 at DSF 3, touch) with the CPU throttled 4 times, every door open, the
machine shared with other agents' runs, so single runs vary by 10 ms and only same-page comparisons count.

| Run | tier | frame p50 / p95 | loop CPU p50 | GPU p50 | draws |
|---|---|---|---|---|---|
| Desktop 1440 x 900, before | high | 17.1 / 41.7 ms | 9.5 ms | | 1090 |
| Phone, before | medium | 41.6 / 56.9 ms | 39.7 ms | 21.1 ms | 1195 |

In later runs of the same command the adapter dropped to low within 16 s, before and after the change
alike (frame p50 40 to 50 ms either way), so run-to-run numbers cannot show a 3 ms change; the table
below is from one page.

**The phone is CPU-bound on draws.** The profile's top entries are three's per-object work
(`_renderObjectDirect`, `_update`, `writeBuffer`, `setVertexBuffer`), not shaders. With every door open
the horrors are 542 meshes, 392 of them shadow casters, so each shadow map redraw costs about 400 more
draws. In one page (`tools/perf/shadow-ab.mjs`, 3 s blocks, three rounds) the key light's redraw is about
400 render objects and 7 ms of throttled CPU:

| Key shadow | loop CPU mean (3 rounds) | render objects a frame |
|---|---|---|
| every frame (before) | 51.5, 54.4, 52.6 ms | 1240 to 1360 |
| every other frame (now) | 46.0, 50.8, 51.0 ms | 1040 to 1160 |
| never | 46.3, 45.7, 44.0 ms | 830 to 920 |

**Shadow cadence** (`main.js`, `shadowCadence`). Below the high tier, and on any touch screen, the key
light's and the beam's maps take turns, each redrawn every other frame, so a frame never pays for both.
What moves under them is a frame late in its shadow. That saves about 3.5 ms of the 7 a frame on the
throttled phone. Desktop at high tier with a fine pointer is unchanged, by design.

Not done, and why:

- Leaving small parts out of the shadow: only 60 of the 392 casters are under 5 cm across, so it would
  save little.
- Merging each horror's parts into fewer meshes: the real fix for the draw count, but it is inside every
  day's own module and the shared `doors.js`, so it is for each day's owner.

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
   frame on the high tier (below it, and on touch screens, they take turns: "Phone", above). The key
   could redraw only when a door or horror moves, as the torch does a few times a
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
9. **About 6000 small uniform writes a frame with all doors open.** The velocity pass makes three
   refresh every object's uniforms on every render call. It is most of what the all-open page still
   costs at rest; it is inside three.js.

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

The scripts take the site at https://liminal-advent-calendar.projects.localhost (`BASE=` another, e.g.
a worktree's server) and use the Playwright install in `~/Projects/node_modules`.

- `tools/perf/idle.mjs`: what the page costs in real time while nothing happens: main-thread busy,
  renderer and GPU process CPU, frames drawn, and the rest state. `node tools/perf/idle.mjs all+mouse 20`
  (states `all` and `first`, with `+mouse` or `+hover`; `Q="&idlefps=0"` to compare against no rest).

- `tools/perf/ab.mjs`: interleaved A/B of query strings or patched files, one browser, a fresh page
  per run. `VW=1512 VH=945 DSF=2 FR=200 node tools/perf/ab.mjs 4 "head=?reset&all&still&tier=high" "x=?reset&all&still&tier=high&off=denoise"`
- `tools/perf/shadow-ab.mjs`: the key light's shadow every frame, on the cadence and never, in one
  throttled phone page. `PHONE=1` on `prof.mjs` gives the same phone for a full profile.
- `tools/perf/pair.mjs`: toggles two states in one page in alternating blocks, which cancels drift.
  Best for the cost of one scene object.
- `tools/perf/prof.mjs`: frame time, GPU time per pass, draw calls, long tasks, heap churn and CPU
  self-time.
- `tools/perf/lag.mjs`: frames for the torch to follow a pointer jump, read from the pixels.
- `tools/perf/heap.mjs`: top allocators per frame.
- `tools/perf/tierhitch.mjs`: the longest frame after each tier switch.
