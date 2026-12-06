# r6-d hand-over (note 2026-12-05-223307, lines 328-456)

Worktree /tmp/r6-d-wt (branch r6-d), server http://127.0.0.1:8746/ (python http.server from public/).
Never commit public/lab/days.json (measured locally for 8/9/10), tools/r6d-probe-tmp.mjs, node_modules/public/vendor symlinks.

- Swap 8 and 10 (#82): DONE, f21ea05. layout.js WIDE and TALL: 8 now top long door, 10 bottom long door.
- Day 10 ocean (#82): DONE, d9a8d1a. Grey storm sea, silver translucent wriggling fish. Review.
- Day 9 jellyfish (#84): DONE, c1cd0db (shared dim hook) + b8c7da8 (day 9). Review.
- Day 8 (#83): DONE, 369b253. Swirl, 5 red eyes a side blinking in series, glossy poison glow, cavern lit (glowing colonies, glow-worm threads, lake specks, red eyes). clip 0 plain and --wake. Review.
- Day 10 interior (#82): DONE, 92edaed. sea() lit grey all the time, not black between flashes.
- Finished. Server on 8746 stopped. Nothing uncommitted except days.json and the probe (not for commit).

## Round paused 2026-12-05 late (follow-up note 2026-12-05-233423)

### Day 9 crash: found nothing for certain, nothing fixed
- Robin: on Chrome desktop at ?all with 8 doors open, opening door 9 hangs the browser ("system's hanging").
- Probe: tools/r6d-crash-tmp.mjs (uncommitted, not for commit). It runs headless Chromium on Metal against the local server. Each run resets, opens all, opens day N, then times main-thread round trips for 12 s. `DAY=N RUNS=n node tools/r6d-crash-tmp.mjs`.
- Headless results for day 9, three runs: each run has one main-thread stall of 1.1-1.3 s after open(9), and no hang. In run 1, day 9 was still in phase "opening" at t=-1.0 twelve seconds after opening. That is suspicious and not explained.
- Control, day 10: the same kind of stall, 1.4 s on the first open. Reset plus open-all cycles sometimes take 40-75 s in headless, for both days.
- So headless does not reproduce the hang. The next step is a headed Chrome on the Caddy URL (HEADED=1 in the probe).
- Prime suspect: day 9 is the only horror that adds a light. It adds a PointLight with castShadow, a cube shadow map, at build time.
  - In three.js WebGPU, adding a light changes the lights hash, so every material in the scene rebuilds its pipeline.
  - With castShadow, every material also compiles cube shadow sampling, and each redraw renders the scene's casters 6 times.
  - With many doors open, that adds up to a lot of pipelines at once on Metal.
- Fix to try first: no light added at run time.
  - Either drop the PointLight and fake the purple wash (emissive, plus the existing dim hook)...
  - ...or create one shared, shadowless "horror light" in main.js at startup (intensity 0), which a horror drives through root.userData, the way the dim hook works.
  - Then prove it with the probe, five or more runs, plus a headed run.
- Secondary suspects:
  - The many transparent meshes casting shadows (bell, gas, arms, tendrils).
  - The dim hook. It is unlikely: it only scales two light intensities.

### Days 8 and 10 follow-ups (not started)
- Day 8: background hazier, as green turbulent clouds; the eel needs to read clearly.
- Day 10: no background, only waves running into the distance, a turbulent racing sea; crashing-wave sound and a more ominous sound as the fish swim. On "get rid of that tail ... have that tail coming out at the top": frames 233642-233700 not yet read.

### Lessons, days 8 to 10
- What worked:
  - Shader interiors (portalCard) are cheap to iterate.
  - The dim hook is small and general.
  - Clip and motion checks caught real faults: rings through the floor, a fin through a board, tangents read from mutated points.
- What didn't:
  - Adding a real shadow-casting light inside a horror: likely the crash.
  - Patching the eel's glow and colour in rounds: Robin still finds it unclear.
  - The cavern and sea interiors were tuned against my screenshot brightness, not his display. Both were too dark at first.
- Rebuild from scratch rather than patch:
  - Day 9's lighting: no run-time light; a shared pre-made light or a fake.
  - Day 10's interior: a dedicated racing-sea shader with no sky. The current sea() is a sky-and-horizon card with waves bolted on.
  - Day 8's eel silhouette and material: start from a clear readable read (strong rim light, simpler skin) rather than stacking glow on the old body.
