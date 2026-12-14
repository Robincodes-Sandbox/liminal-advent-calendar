# State

Updated 14 Dec 2026.

14 Dec: days 20, 21 and 22 running, one Fable 5.2 agent each (r13-d20, r13-d21, r13-d22; worktrees /tmp/r13-dNN-wt, ports 8720 to 8722; brief extension "14 Dec" in docs/rounds/r13/BRIEF.md). Hard cap 30% (Robin, 14 Dec), week 19% at start. Day 23 stays paused, 24 is Robin's.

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
