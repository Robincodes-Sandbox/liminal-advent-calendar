# State

Updated 14 Dec 2026, 14:30.

14 Dec: days 20, 21 and 22 landed on master (396e03d), local only; live is still f9082a6 and doors 14 on stay locked. Each keeps its 5 Dec module behind its first key (D200, D210, D220). Day 21 (choir wheels, 22/25 motion) and day 22 (paper dragon on a cord, 22/25) are new forms. Day 20 (egg, 20/25) is the old egg's design rebuilt almost beat for beat; Robin: "20 still looks like old egg". Proposed: keep the hatch, replace what comes out with something far larger than the shell; waiting on his yes. Not rerun after the last change: day 21 wake and webgl gate, day 20 everything but clip and desk gate after the rebase. Nobody has listened to 14 on. Remote branches r13-d20/21/22 hold pre-rebase commits (no force-push); master is the record. Week 25% of a 30% hard cap. Day 23 paused, 24 Robin's.

14 Dec, later: Robin stopped the coordinator's redos of 19 and 20 ("I've got another LLM working on it"). Unfinished, unchecked work saved on branches r13-d19b (9863a97, day19-ooze.js) and r13-d20b (a75b8e3, day20-brood.js); not on master. Briefs for both are in docs/rounds/r13/BRIEF.md.

14 Dec, 14:30: round 14 part landed, on `origin feat/final-six` (not master). Integration worktree `/tmp/liminal-final-six`, served at http://127.0.0.1:8730/.
- 19, the ooze (`day19-ooze.js`, D193 chosen): landed, Robin picked it over Codex's seep from two links. Clip 0 and desk gate clean on the integrated tree. Its score block is now a two-way choice with the seep's; not re-rendered offline. Unanswered: which state he called "better, subtler"; `?decide=D195:alt` is a shorter reach.
- 23, the seadevil (`day23-seadevil.js`, D234): landed, Robin: "yeah 23 looks good". Clip 0 and desk gate clean on the integrated tree. Open: 2 ray pops at 30 fps, 1 under D231:alt, motion not re-run after the ray fix, ray against ray untested.
- 20, the hatchling (`day20-brood.js`, D204): first build landed (3017c1c). Six form passes (neck, darks, wings, legs, belly, throat eye) are committed on branch r14-d20 in `/tmp/r13-d20-wt`; checks and second landing were still to run. Not judged by Robin or the coordinator since the pass.
- 22, the fold beast (`day22-pleat.js`, D226): work in progress on branch r14-d22, `/tmp/r13-d22-wt`. Hand-over `docs/rounds/r14/r14-d22.md` there.
- 21, the choir: plan only on branch r14-d21, `/tmp/r13-d21-wt` (three copper wheels on a shaft, nine hung singers, a conductor on a rope). Hand-over `docs/rounds/r14/r14-d21.md` there.
- To carry on: a fresh Fable agent per unfinished door with `docs/rounds/r14/BRIEF.md`, its branch and its hand-over. Then clip and the three gates per door on the integrated tree, merge `feat/final-six` into master, push. Nobody has listened to any round 14 sound. Doors 14 to 24 stay locked on public hosts; day 24 is Robin's.

14 Dec, 12:45: round 14. Robin: "pick up all the entities that Codex was working on earlier today and improve upon them. Make them high quality, please, just like 14 to 17." Codex's work is doors 19 to 23 on feat/final-six (snapshot 2f5b960; Robin on it: "not great"). Brief docs/rounds/r14/BRIEF.md, ticket #178, before frames docs/rounds/r14/look/before-codex.jpg. One Fable agent per door on branch r14-dNN in /tmp/r13-dNN-wt, server 127.0.0.1:87NN, hand-over /tmp/liminal-r14/r14-dNN.md and docs/rounds/r14/ on each branch. Running: 19, 20, 22, 23. Waiting for a slot: 21. Agents land on origin feat/final-six, not master; the coordinator looks at frames, pulls /tmp/liminal-final-six (served on 8730), runs the gates on the integrated tree and merges to master. Hard cap 45%, 29% at the start. Restart a stopped agent from its branch and hand-over with the prompt pattern in the brief's table.

## Now

- Days 1 to 13 are on the entity system, landed on master and live on https://solarise.dev/apps/eldritch-advent-calendar/. Live copy is commit f9082a6 since 11 Dec 20:43 (release 20261211-204340, calendar only; rollback `deploy/deploy.sh --rollback 20261210-115821` in ~/Work/sol-sep-26); it carries days 14 to 19 but they stay locked.
  Doors 14 to 24 are locked on public hosts (`LAST_READY` 13, D128); only Robin unlocks.
- Round 13 is running: days 14, 15, 16 and 17 to the standard of 1 to 13. Brief `docs/rounds/r13/BRIEF.md`,
  assessment frames `docs/rounds/r13/look/`, ticket liminal-advent-calendar#166.

## In flight

Four Fable 5.2 agents, one per day, each in a worktree with its own server. Hand-overs in `/tmp/liminal-r13/<agent>.md`,
copied to `docs/rounds/r13/<agent>.md` on each branch.

| Day | Agent | Branch | Worktree | Port | Ticket |
|---|---|---|---|---|---|
| 14 neck | r13-d14 | r12-d14 | /tmp/r12-d14-wt | 8714 | #161 |
| 15 nest | landed 3ea7b3a (egg sac), agent finished | r12-d15 | /tmp/r12-d15-wt | 8715 | #163 review |
| 16 coral | landed 7c11fe6 (sea fan), agent finished | r12-d16 | /tmp/r12-d16-wt | 8716 | #162 review |
| 17 diver | landed 74ba5c7 (squid in a helmet), agent finished | r13-d17 | /tmp/r13-d17-wt | 8717 | #167 review |

If stopped at the usage cap (hard 20% this week): restart each from its branch and hand-over with the same brief.
Worktrees in /tmp do not survive a reboot: `git worktree prune`, `git worktree add /tmp/<name> <branch>`, symlink
`public/vendor` and `node_modules` from this repo, serve `public/` with `python3 -m http.server PORT --bind 127.0.0.1`.

Days 18 to 23 (Robin, 11 Dec: build up to 23, leave 24 to him): worktrees /tmp/r13-dNN-wt, branches r13-dNN, ports 87NN, set up;
agents start as slots free (four at once at most). Robin, 11 Dec evening: finish 18 and 19 first, the others later. Day 19 landed 09ba1de (tar, #62 review). Day 14 landed efcbae6 (#161 review). Day 18 landed 84b4de3 (#61 review). No agents running. Close-up trailer made (#171 review): video/liminal-advent-days-5-11-closeup.mp4, waiting on Robin's look. Paused: 20 (r13-d20, hand-over only), 23 (r13-d23, first build, last commit unverified). Not started: 21, 22. Rows in the brief's extension.

## Next

- Review each agent's report against frames beside day 13 (not the numbers alone), land, run `~/Notes/liminal-process/sync.sh`.
- Robin watches 14 to 17 and decides on unlocking.
- Day 24 waits on Robin's ideas.
- Not built: #164 number tag on open doors, #165 day 9 wall of water.

12 Dec: day 14 pose changed to Robin's note (head turned to the viewer, dipped, neck arched over the frill; all checks pass; #176 review; local only, live is still f9082a6). Comparison video video/liminal-advent-opus-vs-fable.mp4 made (#177 review). Waiting on Robin: where door 11 shows as a ball; whether doors 14 to 19 unlock on solarise.dev (#175).
