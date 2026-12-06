# r6-a hand-over (note 2026-12-05-223307 lines 1-105, plus note 2026-12-05-233423)
Worktree /tmp/r6-a-wt, branch r6-a (pushed). Server stopped. Round paused by Robin 2026-12-05.

| # | Request | Status |
|---|---|---|
| 1 | Day 1 tentacles clip the wall | done 7ad3fcb, #92 review. Note 233423: remaining clip is fine ("we can get away with that"). |
| 2 | Day 2 blob transparent + refraction | done 1b89cdf. Note 233423 (frames auto-2026-12-05-233716..233741 show door 2): "still not looking around enough, still not luminous enough", "needs more movement ... more realistic ... too random". NOT started. |
| 3 | Optimisation, mobile | partly: a76409c, #93 review (phones alternate key/beam shadow redraws). Cold load time ("still takes a while to load") NOT measured yet. |
| 4 | Door opening noise | done da53d74 |
| 5 | Day 3 flower + green foggy room | WIP de1941b on branch r6-a, not on master, #94 in progress |

## Day 3 state (de1941b)
- interiors.js: BEYOND.greenfog, INTERIORS[3] = greenfog. Renders; could use more wisp contrast.
- day03.js: 8 outer + 6 inner petals, static rosette turns (shader positionNode, spinU/spinOn, pure at settle=1),
  pollen puff (56 grains, pure function of time), 6 branchlets, rim glow on all materials, presentFor 6.0,
  eye SCAN table (whole bouquet looks around together with a ripple), bud JERK beats as damped "flinch" springs.
- Motion lab: 22 of 25 (baseline r3-iter-10 was 25/25). Remaining fails: S17 crossings 6.7% (stalk 3x4 and 4x9/10
  around 3.8-4.15 s, after the tilt scan beat at 3.45 yaw -0.7), J1 roughness 0.38 (limit 0.35), S22 4 of 9 snaps cued.
- Not re-verified: clip.mjs 3 and --wake after outer petal thS 0.95 -> 0.8 (was a 0.0085 floor hit in --wake).
- Lab reads presentFor from public/lab/days.json: run tools/motion/measure.mjs 3 locally first, never commit days.json.

## What worked / didn't (day 3)
- Experiments (run.mjs with a flag hook): removing the JERK steps alone took it 17 -> 21 of 25. The hard 0.05 s
  hold-then-snap steps were the cause of most roughness/holds. Fewer beats + critically damped flinch
  (tau 0.05, 1.6 Hz, ~3% overshoot) got 22. Overshoot and scan were not the main cost.
- Next steps I'd take: cue a 'snap' at each JERK beat (crossed(LUNGE+JERK[j][0], clock(heard.t)-LAG, tb)) and a
  'tick' per eye at its SCAN arrival for S22; lengthen scanAt's smooth from 0.07 to ~0.12 for J1; cut the post-tilt
  scan yaw (-0.7 at 3.45) or head-turn gain (0.55) for S17.
- Rebuild rather than patch: day 3's motion is now many stacked additive layers (spring petals, jerk, overshoot,
  scan, glance, dart gates) on a 1000+ line file; each Robin round adds a layer and the lab fights it. A rebuild
  would drive bud, heads and eyes from one small set of authored key poses (a timeline of looks/beats) with one
  spring per part, so "looking around" and "realistic, not random" come from the same source and sound cues fall
  out of the beat list.

## Day 2 (not started)
- Asks: much more looking around, much more luminous, more and more realistic movement, less random.
- Same lesson as day 3 applies: author a look/beat timeline rather than more noise (glance) layers; luminous via
  emissive/rim on the blob material, checked against the refraction from 1b89cdf.

## Load time (not started)
- Measure cold load: asset fetch, shader compile (WebGPU pipeline creation), first frame. Not done.

Temp tools (never commit): /tmp/r6-a-perf/shot2.mjs, d3probe.mjs. Untracked in worktree: public/vendor, tools/audio/door-tmp.mjs.
