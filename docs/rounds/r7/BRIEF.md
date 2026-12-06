# Round 7: rebuild every entity on one system (6 Dec 2026)

Robin, typed 6 Dec: "back to basics - rebuild all entities from first principles, learn from what needs to exist for
each, create unified design system for all. note r.e. present etc they can move out of the room to grow i.e. floating
in front of the calendar so they're not limited by size. keep all rooms, sound etc same for now. just reworking the
entities. note 1 and the slime blob are good, everything else is also ok but I really want to improve the quality and
standardise across the board, use cutting edge animation techniques to preserve e.g. muscle mass, movement, highest
quality skeletal physics etc"

Project: ~/Projects/liminal-advent-calendar (three.js r187, WebGPU with WebGL2 fallback, 24 doors, an entity behind each).
Robin's sandbox: work to completion without checking in.

## Fixed for this round
- Rooms (public/js/calendar/interiors.js), sound (public/js/audio), the calendar, doors and world stay as they are.
  Only the entities change.
- Days 1 (tentacle monster) and 2 (slime blob) are the quality bar. Don't rebuild them; study why they work.
- An entity may leave its room: fly out, grow, float in front of the calendar, then return. The ±1.5 box in
  docs/HORROR-CONTRACT.md no longer caps size or reach for the presentation; it still governs the static state.
  Nothing may pass THROUGH the calendar's solid geometry (front, boards, floor of its room) on the way.
- Lessons from round 6, all in /tmp/liminal-r6/r6-a.md .. r6-d.md and docs/TOMORROW-2026-12-06.md:
  stacked random layers fight the motion checks; drive each entity from one short written script of beats (where it
  looks and moves, when), one spring or solver per part, sounds keyed to the same beats; check every request against
  Robin's frames, not your own summary; a light added at run time (day 9, b8c7da8) probably crashes Chrome: no new
  lights at run time.

## Working
- Own git worktree and branch (git worktree add /tmp/<name>-wt -b <name> origin/master). Commit each step with
  explicit paths and descriptive messages, no AI attribution of any kind (no Co-Authored-By, no Claude-Session line,
  no tool name). Never commit public/lab/days.json, deploy.json, tools/*-tmp.mjs. Land with git fetch, rebase on
  origin/master, checks, push to origin master; never force-push.
- Verify from recorded data (tools/motion/run.mjs + analyse.mjs, tools/clip.mjs incl. --wake, sampled bone and vertex
  positions, frame times), screenshots for the look only; desktop and ?portrait; no console errors; WebGPU and the
  WebGL2 path. Serve public/ on a free port; kill only your own processes (pgrep -fl first, options before pattern).
- Tickets: tix project liminal-advent-calendar, parent #95. export TIX_AUTHOR=<name> TIX_MODEL=opus-5.5.
  tix start / note / review; no `tix comment`.
- Usage: weekly hard cap is 50% (Robin raised it 6 Dec) (`claude-usage`). At 50% stop where you stand: commit to your branch, push, hand-over
  in /tmp/liminal-r7/<name>.md current.
- Packages: ~/.npmrc has min-release-age=14 and ignore-scripts; leave it. Prefer a small, well-kept library over
  hand-rolling where one fits; name any install before running it; pin it.
- Never invent facts. Cite what you read for each technique.
- Push your branch to origin after every commit (git push -u origin <name>), so nothing lives only on this Mac.
  Robin asked 6 Dec that all work is committed and pushed.
- Gate (Robin, 6 Dec: "show me 1 2 3 before proceeding too with the new system"): days 1 and 2 are ported onto the
  system and day 3 is rebuilt on it, served from the branch for Robin to see. No other day is rebuilt until he approves.
- Decisions (Robin, 6 Dec: "I'm cool with your decisions! Just make sure we can easily revert any individual one
  back"): docs/entities/DECISIONS.md. Build public/js/entities/decisions.js with every key, both options implemented,
  the ?decide=Dn:alt URL override, and land each decision in its own "Decision Dn:" commit.
- Robin, 6 Dec 11:22 (note 2026-12-06-112246): "one, two, and three are really good now ... I am super happy ... just
  fix up three and basically continue on. let's go all the way up to 12". Days 1-3 on the system are the bar now.
  Scope of this round: days 3 (stalk fix) to 12.
- Robin, 6 Dec: "keep plodding on up to day 12. ensure all are tested and work well and pass validation/aesthetics
  tests". Before a day lands: (a) validation as above, all green, plus replay, hover and Open all on that day;
  (b) aesthetics: record the presentation (tools/motion video or frames at each beat), look at it yourself against
  days 1-3 on the system and against Robin's words and frames in the spec: same material language, clear silhouette,
  readable at desktop and portrait size, nothing flickering, popping, smeared or z-fighting, the beats legible.
  Save those frames under docs/rounds/r7/shots/dayNN/ (small JPEGs) and name them in your report. A coordinator review
  of days 1-12 together follows the landing.
