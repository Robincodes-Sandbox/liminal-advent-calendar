# Round 13 (11 Dec 2026): days 14, 15, 16 and 17 up to the standard of 1 to 13

Robin, typed 11 Dec: "assess the full project, I want to build out entities 14-17 to the same high quality as 1-13,
same considerations, read all previous conversations about it."

This file is self-contained: it replaces the round 7, 11 and 12 briefs. One agent per day, in its own worktree.
Robin's sandbox: work to completion without checking in.

## What the coordinator found (read this before your day's code)

Days 1 to 13 are on the entity system and have each been through Robin's notes. Round 12 (10 Dec) rebuilt 14, 15
and 16 on the system in about half an hour before the usage cap stopped it; nothing landed. Day 17 is still the
5 Dec module. The round 12 builds pass the motion standards, and they are still well short of the bar, because the
standards measure motion and the gap is in **form and presence**. Frames at the calendar's own framing, taken
11 Dec, are in `docs/rounds/r13/look/` (sheet-13.jpg and sheet-3.jpg are the bar; sheet-14 to 17 and crops.jpg are
where your day stands). Look at them first. What they show:

- **Day 13 (the bar)** comes out of its door, grows to a quarter of the calendar, and is modelled: rings with
  section, a frame, a stand, an eye. It reads from across the room.
- **Day 14, the neck (branch r12-d14):** a putty-coloured potato of a head with dot eyes on a plain tube. It reads
  as a friendly cartoon worm, which is the first thing Robin dialled out (*"make all the entities a bit less
  'friendly'"*, *"realism of form and structure"*). The frill does not read at all. It does leave the room.
- **Day 15, the nest (branch r12-d15):** a small dish of orange eggs that never leaves the door at the calendar's
  framing, though D151 says it hangs out in front. The net, rope and guy lines are invisible at this size.
- **Day 16, the coral (branch r12-d16):** the best formed of the three, but a toy in a box: it never leaves the
  room or grows, and five thin branches with blobs are not yet coral.
- **Day 17, the diver (master):** a small helmet walking on wire legs inside the door. Robin's direction for it has
  not been built at all (below).

So this round is not "finish the checks and land". For 14 to 16, take what round 12 got right (the beat scripts,
the springs, the passing motion figures, the decision keys) and rebuild the body and the staging until the frames
stand beside days 3 and 13. For 17, rebuild from the list. A passing report is necessary and not sufficient:
Robin judges by watching.

## Robin's words that govern these four days

- 10 Dec, typed: *"bring them up to the high standard of all the others"*. He has left no voice note on 14, 15
  or 16; the bar is what he approved in 1 to 13.
- Day 17, 6 Dec, typed: *"the diver idea is good, I like the idea of some sort of ominous squid creature with
  tentacles hanging down limply"*. Keep the brass helmet, portholes and hose. The thing in it is a squid: ominous,
  not busy, drifting, its tentacles hanging limp and heavy under the collar (hanging chains with gravity, mass and
  damping, never a gait). Life is small and slow: a curl travelling down one tentacle, a tip twitching, the body
  breathing, eyes at the portholes.
- 6 Dec, the rebuild: *"rebuild all entities from first principles ... they can move out of the room to grow i.e.
  floating in front of the calendar so they're not limited by size ... use cutting edge animation techniques to
  preserve e.g. muscle mass, movement, highest quality skeletal physics"*.
- 5 Dec, form: *"still retaining our shading style overall but increasing realism of form and structure"*; tentacles
  *"how the muscles in tentacles work, how the suckers will move ... lots of little things"*; eyes *"well
  structured ... very well modelled"*.
- 5 Dec: *"I think you might be getting stuck in terms of what's already there ... learn from what you've done
  already and then rebuild them"*. Rebuild from the list, don't patch.
- 6 Dec, note 224128 (D122): *"take away any of the freezes. I think it's starting to look glitchy ... just remove
  all of the attempted glitches."* No dead stops, holds, stutters, catches or held-frame cuts. A quick snap cued
  with a sound may stay.
- 6 Dec: *"yes keep the grey"*: resting and woken entities are pale grey (kit's grey uniform).
- What he rejected on other days, so you do not repeat it: day 8 *"It's not the quality of our world"* and its
  head *"looks really cheesy and cheap"*; day 10 *"make the ship a bit more ship-shaped"* (the silhouette must
  say what the thing is); day 11 *"moves too fast"*, *"glitches a lot"*; day 7's fingers as plain rods "read as a
  toy"; day 6's moths as cartoons were sent back.

## Read, in order

1. `.claude/skills/liminal-entities/SKILL.md` (the why: mood, form, motion, per-entity biology, contact, sound).
2. `docs/ENTITY-SYSTEM.md` (the parts in `public/js/entities/` and how to check an entity).
3. `docs/MOTION.md` (the standards the motion run scores) and `docs/HORROR-CONTRACT.md` (the module shape).
4. Your day's `docs/entities/dayNN.md` (14 to 16: read it on your branch, where round 12 rewrote it) and your
   branch's `docs/rounds/r12/r12-dNN.md` hand-over.
5. The bar, in code: `public/js/horrors/day13-armillary.js` and `day13-gimbal.js` (the latest rebuild, with its
   `day13.js` entry), `day03.js` (limbs, blades, chains), `day01.js` (tentacles with suckers on a rod) and, for
   wet flesh, `day08-maw.js`. Say in your report which of their qualities you matched and how.
6. `docs/REFERENCE.md` when you need the biology or the craft at source. Research before guessing: where your
   creature has a real counterpart (a bird's or snake's neck and a frill's rays; an orb weaver's egg sac and silk;
   a branching coral's skeleton, polyps and their tentacle crowns; a squid's mantle, arms, two long tentacles and
   their clubs; a standard diving helmet's bonnet, corselet, wing nuts and spitcock), read about it and cite what
   you read in your day's spec. Take proportions from the real thing, then make one thing wrong.

## What "the standard of 1 to 13" means, as a checklist

Form
- The parts the real thing has, at the scale they are seen, each breaking the silhouette or catching the light.
  Flat palette colours, matte, one or two palette colours plus bone, ink and amber, through `materials.js`
  (rim term, `paint` for veins and mottling). No texture files.
- Volume kept: what stretches thins, what shortens thickens.
- Not friendly: no round dot eyes, no smile, no cute proportions. Eyes are `eye.js` eyes, never a sphere and a disc.
- It reads at the calendar's framing on a desk screen and on a phone. If it is a few dozen pixels, it has failed
  whatever its triangles say.

Staging
- It may leave its room and grow in front of the calendar (`stage.js`: `route`, `fitScale`, `maxScale`, `safe`,
  `fitView`), out through the mouth of the opening and through nothing solid, then go home along the way it came
  and land exactly on the static form. Days 3, 4, 9, 10, 11 and 13 all do. Use it: each of these four should have
  a moment out in front at a size that owns part of the calendar.
- One big move per performance, gathered slowly and ending at once. Begin in the first half second.

Motion
- One beat script (`beats.js`) drives every channel and fires every cue. One spring or solver per part, tip
  leading root, mass kept. Continuous eased motion, no freezes (D122, behind `chosen('D122.<day>')`).
- Each limb has its own job and clock; neighbours never do the same thing at once (V1 to V4, S15).
- Contact is visible: pressing the boards calls `kit.touch` / `kit.keepOut(v, r, press)`; props in the room respond.
- Eyes follow the pointer when woken; hover wakes it; a click on the open door replays from the clicked form.

The rest
- No light added at run time (`root.userData.dim`, `.glow`, or a faked wash on the face).
- Rooms (`public/js/calendar/interiors.js`), the calendar, doors and world stay as they are. Sound may change;
  check it from an offline render and say nobody has listened.
- Budget: about 150k triangles and 30 draws while present, a fraction when static; instancing for anything
  repeated; no allocation per frame. Frame p50 under 9 ms on desk.
- Desk and `?portrait`, WebGPU and `?webgl`, no console errors.
- Doors 14 to 24 stay locked on the public site (`LAST_READY` 13, D128). Do not change it: Robin unlocks days.

## How to work

1. **Plan first, committed and pushed before any code**: rewrite your `docs/entities/dayNN.md` "What must exist"
   (anatomy with sources, which system part each piece uses, static form, the route out and the size it reaches,
   beat script with cues, hover, click replay, light, sound, decision keys). Say what you keep from the existing
   module and what you rebuild.
2. Build as `public/js/horrors/dayNN-<name>.js` with `dayNN.js` as the entry (as day 13). Every choice Robin
   may want back is a key in `public/js/entities/decisions.js` with both sides working: add the key BEFORE any
   module calls `chosen()` on it (an unknown key throws and the page will not load; so does an unescaped
   apostrophe in that file), a row in `docs/entities/DECISIONS.md` in the existing format, one `Decision Dn:`
   commit each. The 5 Dec module stays reachable behind your day's first key.
3. **Look at it, at the calendar's framing, beside the bar, every pass.** Take frames with
   `BASE=http://127.0.0.1:PORT/ lockf -k /tmp/liminal-chrome.lock nice -n 15 node tools/shot.mjs "?all&reset&day=N" OUT.png 11000 "" "1200:a.png,2400:b.png,..."`
   and compare with `docs/rounds/r13/look/sheet-13.jpg` and `sheet-3.jpg`. Ask, honestly: would a stranger say the
   same hand made this and day 13? If not, name what is missing and build it. Also `?portrait`. Do not stop at
   the first build that passes its numbers; expect several passes on form.
4. Checks before landing (each as its own lock command, below):
   - `node tools/clip.mjs N --url http://127.0.0.1:PORT/` and `--wake`: 0 hits.
   - `node tools/gate.mjs N --mode desk`, `portrait`, `webgl`: no fails, no page errors (pass your URL as the
     tool takes it; read the tool's header).
   - `node tools/wake.mjs N`; `node tools/chains.mjs N` at `--dt` 1/20, 1/30, 1/60, 1/120 if limbs can meet.
   - Motion: `MOTION_BASE=http://127.0.0.1:PORT/ node tools/motion/measure.mjs N`, then `run.mjs N <name>`, then
     `git checkout -- public/lab/days.json`. Say which standards fail and whether they failed before.
   - D122 figures: the longest run of frames where the largest part's step is under 0.0005, and the largest
     change of step between frames.
   - Each alt loads (`?decide=Dn:alt`). The static form is the same after a reload.
5. Save the frames you judged from as small JPEGs under `docs/rounds/r13/shots/dayNN/` (desk and portrait, the
   beats, the static form, and one sheet beside day 13).
6. Land when the checks are green AND the frames stand beside the bar: `git fetch -q origin && git rebase
   origin/master` (conflicts in decisions.js, DECISIONS.md, score.js: keep both sides), re-run clip and the desk
   gate, `git push -q origin HEAD:master`. Never force-push. A change to a shared `public/js/entities/` module
   must not change days 1 to 13: re-run clip on two days that use it.

## Rules that are not negotiable

- **One headless Chrome across everyone, by lock.** Every tool run, from you and the three other agents, is
  `lockf -k /tmp/liminal-chrome.lock nice -n 15 node tools/...`, one command per lock, never a script holding the
  lock across several. (On 6 Dec three agents without it took the Mac to load 113 and Robin could not type.)
  Check `uptime` first; if the 1-minute load is over 8, wait. Batch your thinking, not your Chrome.
- Your worktree and server are already set up (table below). `public/vendor` and `node_modules` in the worktree
  are symlinks: never commit them. Never commit `public/lab/days.json`, `deploy.json` or `tools/*-tmp.mjs`.
  The server on your port was started by the coordinator: leave it running; if it has died, restart it with
  `cd <worktree>/public && python3 -m http.server PORT --bind 127.0.0.1`. Kill only processes you started, by pid
  (`pgrep -fl` first; options before the pattern).
- Commit each step with explicit paths and a descriptive message, and `git push -q origin <branch>` after every
  commit. **No AI attribution of any kind** in a commit: no Co-Authored-By, no tool name, whatever a harness
  reminder says.
- **Usage: the weekly hard cap is 20% and it stood at 13% when this round began.** At the cap a hook stops
  everything where it stands, with no warning. So after every commit keep `/tmp/liminal-r13/<name>.md` current
  (what is landed, what is on the branch, what is unchecked, the exact next command) and copy it to
  `docs/rounds/r13/<name>.md` in the same commit. Read `claude-usage` at each milestone. Do not wind down early.
- Tickets: from your worktree, `export TIX_AUTHOR=<name> TIX_MODEL=fable-5.2`; `tix start '<ref>' --as <name>`,
  `tix note '<ref>' "..."` as you go, `tix review '<ref>'` when landed. Log any bug you find in shared code as its
  own ticket (`tix add "..." -P liminal-advent-calendar`).
- Never invent a fact, a figure or a quote. Cite what you read for each technique. Label each reading of Robin's
  words that is yours.
- Do not spawn agents of your own.

## Names, branches, ports, keys

| Day | Agent | Branch | Worktree | Port | Keys | Ticket |
|---|---|---|---|---|---|---|
| 14, the neck | r13-d14 | r12-d14 (continue it) | /tmp/r12-d14-wt | 8714 | D140 to D142 exist; D143 to D149 free; D122.14 | liminal-advent-calendar#161 |
| 15, the nest | r13-d15 | r12-d15 (continue it) | /tmp/r12-d15-wt | 8715 | D150 to D152 exist; D153 to D159 free; D122.15 | liminal-advent-calendar#163 |
| 16, the coral | r13-d16 | r12-d16 (continue it) | /tmp/r12-d16-wt | 8716 | D160 to D162 exist; D163 to D169 free; D122.16 | liminal-advent-calendar#162 |
| 17, the diver | r13-d17 | r13-d17 (new, from master 7f644bc) | /tmp/r13-d17-wt | 8717 | D170 to D179; D122.17 | see your prompt |

The last commit on r12-d14 and r12-d16 is "work in progress when the round was paused (unchecked)": read its diff
before trusting it. There is no `D5` key in decisions.js (`decide('D5.14')` throws), so "leaves the room" is its
own key per day (D142, D151, and D161/D162 as round 12 defined them: read the file).

## Report

Your final message is a report for the coordinator, facts only: what landed (hashes) and what is only on the
branch; figures before and after (motion standards, clip, gates, D122, frame cost, triangles and draws); what
failed or was not checked; the frames Robin should look at (paths, and `?all&reset&day=N` on
https://liminal-advent-calendar.projects.localhost/ once landed); what in your day still falls short of day 13
in your own judgement; each reading of his words that is yours.

## Extension, 11 Dec, 16:20: days 18 to 23

Robin watched the first builds of 14 to 17 in the agents' worktrees and typed: *"these are really good. I think just
go ahead and build the rest ... 18 through to 24. 24 needs to be something ... I've got ideas for actually. Just
build up to 23. We'll do 24 later."* So days 18 to 23 get the same rebuild, to everything above. **Day 24 is not to
be touched**: Robin has his own ideas for it.

He has left no note on any of 18 to 23; each spec's "Robin's words" says so. Their modules on master are the
5 Dec kit.js builds (as day 17's was): full rebuilds from the list, `dayNN-<name>.js` on the entity system with
`dayNN.js` as the entry and the 5 Dec module kept untouched behind the day's first key. The idea of each day in its
spec stands; the anatomy numbers and beat tables there describe the old module and are not binding.

| Day | Agent | Branch | Worktree | Port | Keys | Ticket |
|---|---|---|---|---|---|---|
| 18, the antlers | r13-d18 | r13-d18 | /tmp/r13-d18-wt | 8718 | D180 to D189; D122.18 | liminal-advent-calendar#61 |
| 19, the drip | r13-d19 | r13-d19 | /tmp/r13-d19-wt | 8719 | D190 to D199; D122.19 | liminal-advent-calendar#62 |
| 20, the egg | r13-d20 | r13-d20 | /tmp/r13-d20-wt | 8720 | D200 to D209; D122.20 | liminal-advent-calendar#63 |
| 21, the choir | r13-d21 | r13-d21 | /tmp/r13-d21-wt | 8721 | D210 to D219; D122.21 | liminal-advent-calendar#64 |
| 22, the fold beast | r13-d22 | r13-d22 | /tmp/r13-d22-wt | 8722 | D220 to D229; D122.22 | liminal-advent-calendar#65 |
| 23, the lure | r13-d23 | r13-d23 | /tmp/r13-d23-wt | 8723 | D230 to D239; D122.23 | liminal-advent-calendar#66 |

The weekly hard cap now stands at 30%. Up to ten agents share the one Chrome lock, so expect to queue: write and
reason while you wait, and make each run count.

### Robin, a few minutes later, on the same builds

*"I don't think we need that many more iterations. I think 14 is clipping through itself quite a lot. Yeah, I'm
liking it."* This changes two things above, for every day:

- **Converge.** One considered build to this brief, one pass on form against the bar, then fix faults, run the
  checks and land. "Expect several passes on form" no longer holds.
- **Nothing passes through itself.** `tools/clip.mjs` measures the creature against the room only. Check part
  against part over the whole performance and the wake (`tools/chains.mjs` at the four `--dt` values for limb
  against limb; where it does not cover a pair, segment distances against radii) and report the figures. Design it
  in from the start: self-collision or separation in the solver, joint limits, routes that keep parts apart.

### Every Chrome run has a time limit (11 Dec, 17:25)

A day 16 clip run sat on the lock for 24 minutes with a runaway loop on the page (renderer at 240% CPU, node idle;
`page.evaluate` has no timeout) and every other agent queued behind it. So the lock line is now
`lockf -k /tmp/liminal-chrome.lock nice -n 15 perl -e 'alarm 300; exec @ARGV' node tools/...` (five minutes; a
motion measure may take 600). If a run of yours is killed by the alarm, the fault is in your module: find the loop
before queueing another. If someone else's run has held the lock for over ten minutes, tell the coordinator; do not
kill what you did not start.

### From day 16's report (landed 7c11fe6)

- `tools/clip.mjs` tests every vertex of every visible instance against all 106 boards each frame, so its time
  goes with vertex count: 270,000 unindexed vertices took over 24 minutes. Index instanced geometry
  (`mergeVertices`), keep small repeated parts simple, and run clip with `--dt 0.0333` if the default is slow.
- The wrapper with the limit as an argument: `lockf -k /tmp/liminal-chrome.lock nice -n 15 perl -e 'alarm shift; exec @ARGV' 300 node tools/...`.
- zsh reads `$a:alt` as a modifier: write `${a}:alt` when building `?decide=` URLs in a loop, or the default loads
  and the alt looks fine when it was never tested.
- Motion standards still count: day 16 landed at 19 of 25 where round 12's module had 25. Run the motion measure
  early, while there is still time to stagger limbs (V2), put curl down them (V4) and cue the snaps (S22).


## Extension, 14 Dec: days 20, 21 and 22

Robin, 14 Dec: *"Let's create three more entities ... Work on the next three ... there's already been work done on
those but yeah let's finish it up."* Days 14 to 19 have landed; 20, 21 and 22 are next, one Fable 5.2 agent each, to
everything above (the 11 Dec extension and its two follow-ups included: converge in one considered build and one form
pass, nothing passes through itself, every Chrome run under the time limit). Day 23 stays paused on r13-d23 and day 24
stays Robin's.

- Day 20 has a hand-over on its branch (`docs/rounds/r13/r13-d20.md`): what was read, the order of work and a
  candidate build. Nothing was built. Day 21 and day 22 start from master.
- The usage hard cap is now **30%** (19% when this extension began). Keep the hand-over current after every commit.
- Since the extension, day 19 has landed and Robin has said it is "not a favourite as it stands" (the drippy ceiling).
  Read the day 17 and day 18 builds (`day17-squid.js`, `day18-*.js`) as the latest examples of the bar.
- Branches were brought up to origin/master by the coordinator before you started (day 20 by a merge, 21 and 22 by
  fast-forward). Land with `git fetch -q origin && git rebase origin/master` as above; if your branch carries a merge
  commit, `git rebase origin/master` flattens it, which is fine, and push with `git push -q origin HEAD:master`.

## Extension, 14 Dec, later: day 19 again

Robin, 14 Dec, typed, of the landed day 19 (`day19-tar.js`): *"19 isn't good. I like the idea but the execution is
terrible. I don't think it should lunge out, but the ooze should be dripping, pouring out, liike it's a corruption
that spreads from inside the room"*.

- What goes: the plunge at the viewer, and the stiff dark flap that hangs in front of the door with one big eyed drop
  (frames in `docs/rounds/r13/shots/day19/desk-sheet-1.jpg`). What stays: the idea, tar or ooze from the ceiling of
  the tall white-tiled room. Keep the eye only if it serves the spread; it no longer comes at you.
- The performance is a spread. The corruption starts inside the room and comes out: it drips, then pours over the
  lip, runs down the face of the calendar, finds the seams between doors and the frame and creeps along them, so it
  reads as something leaking out of the room and taking over, not a creature presenting itself. It is liquid that
  behaves (REFERENCE.md section 5 has viscous fronts, fingering, threads), heavy and slow with sudden runs, glossy
  where it is thick. How far it gets and how it goes home are yours to design within the contract (Neighbours: a
  part enters another door's opening only when that door is open; the static form does not depend on neighbours).
- Rebuild, don't patch: start a new module (`day19-ooze.js`), keep the current one as the alt of a new key (D193 or
  the next free), so `day19.js` chooses between ooze, tar and the 5 Dec drip. One considered build, one form pass,
  nothing passes through itself, no freezes (D122). Branch `r13-d19b` (the old `r13-d19` on origin holds pre-rebase
  commits; leave it), worktree `/tmp/r13-d19-wt`, server http://127.0.0.1:8719/. Ticket: liminal-advent-calendar#62
  reopened, or a new one.
- Usage hard cap 30% (25% when this began). Keep the hand-over `docs/rounds/r13/r13-d19.md` current after every commit.

## Extension, 14 Dec, later: day 20 again

Robin, 14 Dec, of the landed day 20 (`day20-hatch.js`): *"20 still looks like old egg"*, then *"yeah that egg is
super weak. refer to 14-17 they're very high quality"*.

- The landed build rebuilt the 5 Dec egg nearly beat for beat: the same green thing, five eyes, two pairs of flat
  straight-edged fans (they read as card, not skin), a head too small to carry at calendar distance, wings that do
  the same thing most of the time (V1 to V3 fail). Frames: `docs/rounds/r13/shots/day20/`.
- Keep the hatch (the knocks from inside, the chips, the cap thrown off): it reads. Replace what comes out. It
  should plainly not have fitted in the egg: it keeps coming, folded and wet, far bigger than the shell, real
  membrane wings with skin between fingers, a head with presence at calendar framing. Design it fresh from the
  biology (hatchlings, bats and pterosaur wing membranes, embryonic folding); the 5 Dec spec is not binding.
- The bar is days 14 to 17 (`day14-neck.js`, `day15-sac.js`, `day16-fan.js`, `day17-squid.js`), which Robin calls
  "very high quality", and day 13 (`docs/rounds/r13/look/sheet-13.jpg`). Read at least two of them before planning.
- New module `day20-brood.js` (or a name that fits), `day20-hatch.js` kept as the alt of a new key (D204 or the
  next free), so `day20.js` chooses between the new build, the hatch and the 5 Dec egg. One considered build, one
  form pass, nothing passes through itself, no freezes. Branch `r13-d20b` (the old `r13-d20` on origin holds
  pre-rebase commits; leave it), worktree `/tmp/r13-d20-wt`, server http://127.0.0.1:8720/. Ticket
  liminal-advent-calendar#63 reopened, or a new one.
- Usage hard cap 30%. Keep the hand-over `docs/rounds/r13/r13-d20.md` current after every commit.
