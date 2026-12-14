# State

Updated 14 Dec 2026, 15:45.

## Now

- Master is 7e060c7 plus this file: round 14 merged (`feat/final-six` into master), pushed. Local at
  https://liminal-advent-calendar.projects.localhost/?all&reset. No agents running, no preview servers.
- Live is still commit f9082a6 on https://solarise.dev/apps/eldritch-advent-calendar/ (since 11 Dec 20:43, release
  20261211-204340, calendar only; rollback `deploy/deploy.sh --rollback 20261210-115821` in ~/Work/sol-sep-26).
  Nothing from 12 Dec on is deployed. Doors 14 to 24 are locked on public hosts (`LAST_READY` 13, D128); only Robin unlocks.
- Days 1 to 13: entity system, live. Days 14 to 18: round 13, on master. Days 19 to 23: round 14, below. Day 24 is
  Robin's and untouched.
- Usage cap this week: 50 (Robin, 14 Dec). 46% at the merge.

## Round 14, doors 19 to 23 (finalised 14 Dec at Robin's word: "finalise and tidy up at whatever versions we're on")

Brief `docs/rounds/r14/BRIEF.md`, hand-overs `docs/rounds/r14/r14-dNN.md`, frames `docs/rounds/r14/shots/dayNN/`,
ticket #178. Each door's other builds stay behind keys: `?all&day=N&decide=Dnnn:alt`.

| Door | In force | Robin | Checks on the merged tree | Open |
|---|---|---|---|---|
| 19 | the ooze, `day19-ooze.js`, D193 (alt: Codex's seep) | "the ooze ... that's the one" | clip 0, desk gate clean | which state he called "subtler" is unanswered (`D195:alt` is a shorter reach); score is a two-way choice with the seep's, not re-rendered |
| 20 | the brood hatchling, `day20-brood.js`, D204 | not seen since the form pass | clip 0, desk gate clean (p50 16.6 ms) | belly is one smooth pale ovoid and can read as an egg under the egg; quieter than 14; chains, wake, portrait and WebGL gates last run before the rebase |
| 21 | Codex's choir, `day21-choir.js`, D210, unchanged | not seen | clip 0, clip --wake 0, three gates and wake clean | **#179: the red vestment cloth passes through the outer hoods and capes**, no check measures it. Rebuild design (three copper wheels, `day21-wheels.js`) is on branch r14-d21, no code |
| 22 | the pleat, `day22-pleat.js`, D226 (alt: Codex's fold) | not seen | clip 0, clip --wake 0, wake clean, desk, portrait and WebGL gates clean | motion never scored or judged in motion; tail pleats pinch shut at 2.6 to 3.2 s; more origami than wet paper; `tools/d22-self.mjs` (part against part) last run before the wake fix |
| 23 | the seadevil, `day23-seadevil.js`, D234 (alt: Codex's angler) | "yeah 23 looks good" | clip 0, desk gate clean | 2 ray pops at 30 fps (`tools/d23-self.mjs --dt 0.0333`), ray against ray untested, motion not re-run |

Nobody has listened to any round 14 sound.

## Waiting on Robin

- A look at 20, 21 and 22 as merged; whether door 21 gets its cloth fixed or the wheels rebuild.
- Whether doors 14 on unlock on solarise.dev (#175); where door 11 shows as a ball.
- Day 24: his ideas.

## Next

- Door 21: cheapest fix for #179 is to stop the cloth short of the arc's ends or drop its `stand` growth, then put
  the cloth in `userData.chains` so chains.mjs measures it.
- Not built: #164 number tag on open doors, #165 day 9 wall of water.
- Agents: Fable 5.2, one per door, a worktree and server each, every Chrome job under the lock (CLAUDE.md). Worktrees
  in /tmp do not survive a reboot: `git worktree prune`, `git worktree add /tmp/<name> <branch>`, symlink
  `public/vendor` and `node_modules` from this repo, serve `public/` with `python3 -m http.server PORT --bind 127.0.0.1`.
- After each report and milestone: `~/Notes/liminal-process/sync.sh`.
