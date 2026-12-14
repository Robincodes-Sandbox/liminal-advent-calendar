# liminal-advent-calendar

A floating advent calendar in a liminal void. Twenty-four doors, an eldritch thing behind each, animated in three.js WebGPU with screen-space GI, then left behind greyed out.

## Notes

- Plain ES modules, no bundler. three 0.187.0 from npm, copied into `public/vendor/three` by
  `tools/vendor.sh` (gitignored; run it after `npm ci`). The importmap in `public/index.html` maps
  `three`, `three/webgpu`, `three/tsl` and `three/addons/`.
- WebGPURenderer (falls back to WebGL 2), RenderPipeline: scene pass with MRT, SSGI (AO and GI
  textures composited by hand), bloom above 1.0, TRAA. `public/js/render/pipeline.js`.
- Layout of the 24 doors: `public/js/calendar/layout.js`. Box and doors: `box.js`. Door lifecycle and
  persistence: `doors.js`. Void: `public/js/world/void.js`. Boot and input: `public/js/main.js`.
- Horrors: one module per day, `public/js/horrors/dayNN.js`, built with `kit.js`. The rules are
  `docs/HORROR-CONTRACT.md`; `day01.js` is the worked example.
- URL switches: `?all` (ignore the date), `?reset` (forget opened doors), `?day=N`, `?still`,
  `?tier=high|medium|low`. Debug API: `window.__advent`.
- Verify with `node tools/shot.mjs` (timed screenshots, state and console errors).

## Learnings

- The SSGI node samples to its AO texture when used as a value; the bounce light is
  `getGINode()`. Treating the node as `vec4(gi, ao)` doubled every colour (2026-12-04).
- `directionToColor`/`colorToDirection` are now `packNormalToRGB`/`unpackRGBToNormal`, and
  WebGPURenderer has no PCFSoftShadowMap (falls back to PCF).
- Robin, 2026-12-04, direction: weathering and sea-wear stay in the solarise.dev diagram language
  (*"still a sense that everything belongs to my site styling"*); nothing swings outward, so doors
  are boards folding inward (`calendar/folding.js`); a bright lamp inside the active door, a dimmer
  glow in older open ones. Days 1 to 3 go to him for sign-off before the other days carry on.
- Robin, 2026-12-04, on the world behind the calendar: *"I dont want that rendered as much in the ... "block
  colour" format - that can be more realistic, faded, distant. make the lighthouse really old looking,
  ominous, susbtantial, on a rocky issland"*. The calendar and horrors stay flat; the sea, sky and
  lighthouse go realistic and hazy.
- The loading screen is a small WebGL2 shader in the inline script after `#loader` in index.html (Robin,
  2026-12-04: a buoy with a rusted Christmas tree and weak bulbs, alone on a dreadful purple sea, "desolate
  and lonely"), with a tentacle under it that unrolls with real progress: `window.__progress(f)` from
  main.js, `__loaded` takes it to 100%. `tools/loader.py` only builds the still SVG shown without WebGL2;
  edit the script and rerun it, never that SVG. `?loader` holds the screen up for checking.
- Never toggle `visible` or `castShadow` on a light per frame in three.js 0.187: the light set is part of
  every material's cache key, so each toggle recompiles every lit pipeline (a hitch per beam pass). Keep the
  lighthouse's `beamLight` in the scene, set `intensity` 0 when it is round the back, and stop its shadow
  pass with `shadow.autoUpdate = false` (2026-12-04).
- The lighthouse beam and glare are in the world shaders, not the bloom: bloom is masked past the calendar.
  `window.__lighthouse.at(s)` holds the turn at s seconds (0, 9, 18... a beam at the viewer, glare peak;
  4.5 between sweeps), `.at(null)` lets it run. Transparent world layers (fog banks, figures) use renderOrder
  12 so they draw after the elders' far cylinder (11) and the depthless sea and cloud (10) (2026-12-04).
- HDR (render/hdr.js): r187 WebGPU takes `outputType: HalfFloatType` at construction (an rgba16float
  canvas with toneMapping mode 'extended'), then `ExtendedSRGBColorSpace` from addons/math/ColorSpaces.js
  as the output colour space. On by default where `matchMedia('(dynamic-range: high)')` matches; `?hdr=on`
  forces it, `?hdr=off` stops it; WebGL ignores outputType and stays SDR. The tone curve's white point is
  `outputWhite` (1 SDR, 3 HDR), so only what is above 0.8 changes. Headless shows the path runs; whether a
  screen shows the headroom has to be seen on an HDR display (2026-12-04).
- The world is near black at rest; the beam, the glare and the elders' pulses are its light. Measure it
  from frames, not by eye: mean sRGB per region (sky, horizon, fog, sea near and far, calendar)
  at `__lighthouse.at(4.5)` rest, `at(0)` glare and `__elders.freeze(1)` pulse. At rest the sky sits near
  10 and the sea under 8; the calendar must read the same in every frame. The elders' glow reaches the
  world through `eG` in void.js, its peaks compressed, so the elders agent can raise their glow without
  greying out the sea and fog (2026-12-04).
- Robin's direction, 2026-12-04, in order:
  - Pointer light, scene light down 40%, self-shadowed relief, chthonic font (IM Fell English), hover wakes an open horror.
  - Lighthouse beam every 9 s, turbulent fog, dreadful water, shuffling figures, elder gods behind the clouds.
  - "sky should be much darker, lightning should be vaster, more volumetric, clearly light up massive forms in the distance, slow moving, ominous"; "a lot more contrast ... even use hdr if available".
  - Water: "much darker in contrasty, real depth to it ... starts off somewhat emerald/purple/liminescent".
  - "clicking on any one should replay it" (an open door replays its horror).
  - Input must feel immediate: "fps is good but e.g. mouse light trails cursor by .5s ... clicking on doors feels slow". Doors answer on the press; a unique, punchy click event per door hides the load.
  - Motion: "a lot more sharper movements, jarring easing - though standardised so everything feels similarly themed ... genuinely unsettling ... not cliched". Keep 1-3's look; only the movement changes. Horrors visibly make contact, "brushing past the door should concertina it inwards a bit more ... springing back a little". docs/MOTION.md holds the researched vocabulary.
  - Motion, 5 Dec: "simulating stop motion but with computer gfx": a mix of jerky and smooth, pleasing to watch and still exceedingly unnerving; "too many larger pauses"; movement matched to the bulk of each arm or part; parts in front and behind should complement each other. Day 1 is refined against a measured standard in a motion lab first, then 2 and 3.
  - Motion, 5 Dec, after round 2: "too jittering right now, looks almost intentionally broken. still needs to look smooth in terms of 'someone artistic has thought about how best to move this at every 1/30th of a second'". And "more degrees of motion": tips reaching out, flapping, some arms reaching round, others curling; "very little variety in motion across the board". Stepping and boil are seasoning, never the texture; every frame should read as a chosen pose.
  - Form, 5 Dec: "still retaining our shading style overall but increasing realism of form and structure". Tentacles built like real ones ("how the muscles in tentacles work, how the suckers will move ... lots of little things"); the eye "well structured ... very well modelled", with depth, "almost shimmer like a cats eye".
  - Entities, 5 Dec: "bubbling mass grows way too linearly"; think through what each entity specifically involves. Everything learned about building entities is in the `liminal-entities` skill (`.claude/skills/liminal-entities/`), with the craft and biology research Robin asked for (Harryhausen's skeletons, Sadako) in docs/REFERENCE.md.
- **Rebuild a day from its list, don't patch the old one** (Robin, 2026-12-05, pausing round 6: *"I think you might be getting stuck in terms of what's already there ... learn from what you've done already and then rebuild them"*). Before changing a day, list what has to be in place from his notes and check each point against his frames; where the build is a patch on an old idea, rebuild it.
- **Entity rebuild, 6 Dec 2026** (Robin: *"back to basics - rebuild all entities from first principles, learn from what needs to exist for each, create unified design system for all ... they can move out of the room to grow i.e. floating in front of the calendar so they're not limited by size. keep all rooms, sound etc same for now. just reworking the entities. note 1 and the slime blob are good ... improve the quality and standardise across the board, use cutting edge animation techniques to preserve e.g. muscle mass, movement, highest quality skeletal physics"*). Horrors may leave their room and float in front of the calendar to grow. Rooms and sound are frozen during the rebuild. Days 1 and 2 are the quality bar and stay as they are. Plan and system: docs/ENTITY-SYSTEM.md, specs in docs/entities/.
- **Keep the whole record for an article** (Robin, 6 Dec 2026: *"ensure we are keeping all conversation logs and notes for this, I want to write up an article about the process once we're done!"*). ~/Notes/liminal-process holds copies of the session and agent transcripts, the voice notes with all their frames, hand-overs, docs, git log and tickets; run its sync.sh after each agent report and milestone. Briefs and hand-overs also go into docs/rounds/. Don't prune frames of calendar notes until they are in the archive.
- **The resting grey stays** (Robin, 2026-12-06, typed: *"yes keep the grey"*, asked whether every entity turning pale grey once it settles and when woken should be kept). It is the kit's grey uniform (`kit.js`, "Grey a colour node by the door's grey uniform"). Do not tint resting or woken entities; appearance work is on the performance.
- **One headless Chrome across everything, by lock** (6 Dec 2026, about 20:29: the Mac reached load 113 and Robin could not type; three agents each running one check plus the coordinator's batch were the cause, and another session killed them). Every clip, chains, gate, motion, sweep, wake, shot and look job, from the coordinator and every agent, runs as `lockf -k /tmp/liminal-chrome.lock nice -n 15 node tools/...`, one command per lock. "One at a time" per agent is not enough when several agents run. Put the lock line in every agent brief.
- Trailers, 9 December 2026: `video/liminal-advent-days-6-8` (doors 6 to 8) and `video/liminal-advent-days-1-8-cuts` (26 s, one cut per door, 16:9 and `-square`). Recorder takes `--days` to open chosen doors; `tools/video/montage.mjs REC OUT --spans start:len,...` joins spans of one recording (frames hard-linked, sound sample-aligned with 8 ms fades) so `cut.mjs` and `check.py` run on the result unchanged. Thud lands 18 to 110 ms after each door on both sizes.
- Snappy trailer, 10 December 2026 (Robin: *"start off maybe the first three seconds of one opening and then show the most interesting parts of each new window for 1.2 seconds and then finish on the last one. Linger on it for a bit... Don't have any sound effects or any of the sound, but overlay a suitable soundtrack, just a really subtle kind of beat"*): `video/liminal-advent-days-1-9-snappy.mp4`, 15.4 s, 3 s of door 1, 1.2 s each of doors 2 to 8, 4 s on door 9. `tools/video/pick.py REC` scores each door's busiest 1.2 s while its horror is out (frame change, damped where the camera moves) but check it on a contact sheet: it chose day 5's door before the flower came out, and day 9's jellyfish is only out about 2.5 s after the press. No game sound: `tools/video/music.sh` encodes the frames with only the music (ElevenLabs, 100 BPM, `tools/video/music-plan.json`, take in `video/music/take-b.mp3`), so every 1.2 s cut lands on a kick.
- Load and return visits (Robin, 10 December 2026: *"when you revisit the calendar ... it opens all the doors one at a time ... just have them automatically open"*, and a fresh load on mobile is "very jerky"): saved doors are opened instantly behind the loader in main.js and compiled by the warm pass with the scene (`open(day, {instant, precompile: false})`), never restored after the first frames. Phones (`preloadFew`) build ahead only today's door and the lowest one still shut; any other door builds on the finger-down. `tools/perf/load.mjs [fresh|back]` measures a phone first load (`CPU=4` throttles, `Q=&webgl`, `ROUTE=` serves local copies), run under the chrome lock.
- **Live means solarise.dev, not smallmill** (Robin, 10 December 2026: *"no on solarise.dev it shouldn't be on smallmill"*). The public calendar is https://solarise.dev/apps/eldritch-advent-calendar/, a bundled snapshot in `~/Work/sol-sep-26`: `node tools/host-calendar.mjs [commit]` there, then `deploy/deploy.sh` (dry run) and `deploy/deploy.sh --go`. That deploys the whole site, so first check nothing else in its build is unreleased. The untracked `deploy.json` here ships a password-protected staging copy to liminal.smallmill.app with `ship`; that is not live.
- **Agents on this project run on Fable 5.2** (Robin, 11 December 2026: *"if assigning agents use Fable 5.2 please"*): pass `model: "fable"` on every agent, over the global Sonnet default.
- Passing the motion standards is not the bar (11 December 2026): round 12's days 14 to 16 scored 24 to 25 of 25 and still read as small, friendly or toy-like beside day 13. Judge every build at the calendar's own framing next to `docs/rounds/r13/look/sheet-13.jpg`: size out in front, real anatomy, eye.js eyes.
- Robin, 11 December 2026, on the first round 13 builds of 14 to 17 seen in the agents' worktrees: *"these are really good. I think just go ahead and build the rest ... 18 through to 24. 24 needs to be something ... I've got ideas for actually. Just build up to 23. We'll do 24 later."* Days 18 to 23 get the same rebuild; **day 24 is his, leave it alone** until he says what it is.
- Robin, 11 December 2026, same sitting: *"I don't think we need that many more iterations. I think 14 is clipping through itself quite a lot. Yeah, I'm liking it."* A first build to the round 13 brief is close enough: fix faults, run the checks, land; no further form redesigns. Self-intersection is a fault he sees at once and `clip.mjs` does not measure it (creature against room only): check part against part (`chains.mjs`, or segment distances against radii) on every day.
- Robin, 11 December 2026, evening: *"let's for now just focus on 18 and 19 tbh, finish off those. The others can come later"*. Days 20 and 23 were paused part-built on branches r13-d20 and r13-d23 (hand-overs in docs/rounds/r13/ on those branches); 21 and 22 not started. Day 14 carried on, since its self-clipping was a fault he had named.
- Close-up trailer, 11 December 2026 (Robin: *"create a video of 5 to 10. Show them more close up ... snappier cuts ... on day 11, sort of just tap that door a few times ... opening slightly and then slamming shut again"*; then "doesnt need to be 4k, just for x", "can be 1.5s per entity", "slam can come through music"): `video/liminal-advent-days-5-11-closeup.mp4`, 1280x720, 13.2 s, 1.5 s each of doors 5 to 10 then 4.2 s of door 11 tapped three times. `record.mjs --close day:heights[:lift]` puts the camera on a door by taking over the page's `camera.lookAt` (no site change); `--rattle 11@t,t --locked tools/video/door11-taps.json` plays a replaced locked knock on a shut door (boards fold in 0.42 with the lamp flared, slam at 0.29 s). Music is `video/music/closeup-b.mp3` (80 BPM, plan `tools/video/music-plan-closeup.json`); its kick fades in over 6 s, so the 6.0 to 9.0 s bar is looped three times under the doors and 11.55 s onward plays under door 11, with that span's game sound mixed over it. zsh does not split `$ins` into words: build file lists as arrays.
- Day 14's pose (Robin, 12 December 2026: *"the way it twists its head it's like on its side constantly. Make it twist that so you see more of its head ... when it comes out the angle means that most of its neck is hidden ... dip its head so we see more of its neck"*): in `day14-neck.js` the roll channel now comes back from 1 to 0.24 as it comes down (it stayed at 1 from 2.28 s), `DIP` 0.34 tips the face down and `ARCH` 0.95 (was 0.55) lifts the neck over the frill. Chains at four `--dt`, clip, clip `--wake`, wake and the three gates pass. Local only; the live copy is still f9082a6.
- Comparison video, 12 December 2026 (Robin: three doors of 13 or before against three after 13, close up, alternating, labels at the bottom, Opus left and Fable right, 1.8 s each, no sound): `video/liminal-advent-opus-vs-fable.mp4`, 1280x720, 19.8 s, doors 13, 14, 8, 15, 10, 17 at 3.3 s each (Robin, same day: *"maybe it lingered for a second and a half longer each one"*, and *"don't do the drippy ceiling one. I'm not so keen on that one at the moment"*, asking for "the squid in the diving helmet" instead; so day 19 is not a favourite as it stands). Days 1 to 13 were built with Opus 5.5 (transcripts 1 to 10 Dec), 14 on with Fable 5.2. `--close day:heights:lift:right` takes a sideways shift. Day 18 sizes itself to the camera, so a close camera keeps it in its room; day 17 was recorded at 2560x1440 from further back and cropped. Check each span on a contact sheet so the horror is out for the whole clip (day 14 is out from about 2.6 to 6.2 s after the press, day 15 from 4.4 to 6.8 s). This ffmpeg has no `drawtext`: draw labels as PNGs with magick (`-font` a .ttf or .ttc; it cannot read the site's woff2) and `overlay` them with `enable=`.
