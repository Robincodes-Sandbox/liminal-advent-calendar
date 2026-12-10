# Round 12 (10 Dec 2026): days 14, 15 and 16 up to the standard of 1 to 13

Robin, typed 10 Dec: "ok let's work on the entities for 14, 15, 16, bring them up to the high standard of all the
others plz".

Read, in order: /tmp/liminal-r7/BRIEF.md (project and working rules; everything stands except where this file or
BRIEF-r11 says otherwise), ~/Notes/liminal-process/tmp-handovers/liminal-r7/BRIEF-r11.md (round 11 rules: worktree,
Chrome lock, decision keys, D122 no freezes, the checks before landing, landing), then docs/ENTITY-SYSTEM.md,
docs/MOTION.md, your day's docs/entities/dayNN.md, and the project CLAUDE.md Learnings. Usage cap below replaces
both older figures.

## Where your day stands

Days 1 to 13 are on the entity system (public/js/entities: rig, strands, beats, springs and solvers, surfaces,
stage, chains against the calendar and each other, eye.js) and have been through Robin's notes in rounds 7 to 11.
Days 14, 15 and 16 have not: they are the 5 Dec modules (day14.js db3d453/d38bc1a, day15.js 90000ee, day16.js
a99e21f), built on kit.js before the system existed, with the held cuts, dead stops and stepped motion Robin later
asked to have taken out everywhere (D122). Robin has left no notes on these three days. The bar is what he approved
in 1 to 13: study days 1, 2, 3 and 13 (the most recent rebuild, day13-armillary.js, day13-gimbal.js) before
building, and say in your report which of their qualities you matched and how.

**Rebuild from the list, don't patch** (CLAUDE.md, Robin 5 Dec). First step, before any code: rewrite your
docs/entities/dayNN.md "What must exist" for the rebuild on the system (parts, which system pattern each uses,
static state, beat script with no freezes, hover, click replay, light, sound cues), commit and push it. Then build
it as public/js/horrors/dayNN-<name>.js (plus dayNN.js as the entry, the way day 13 does), keeping the old module
behind a decision key so `?decide=<key>:alt` brings it back.

What the other days have that these lack (check each against your day): one beat script driving everything; one
spring or solver per part, tip leading root, mass kept (Robin: "preserve muscle mass ... highest quality skeletal
physics"); continuous eased motion, no freezes, holds, stutters or cut-between-frames (D122; quick snaps cued with
a sound may stay); variety between neighbouring limbs (V1 to V3) and counterpoint (S15); eye.js eyes following the
pointer; the entity may leave its room and grow in front of the calendar (it must pass through nothing solid);
resting and woken entities pale grey (kit's grey uniform, "yes keep the grey"); woken on hover; click replays from
the clicked form; works on the phone (?portrait) as well as desk, WebGPU and WebGL.

Rooms stay as they are. Sound may change (Robin lifted it in 2026-12-06-214832); check from an offline render and
say nobody has listened.

## Your keys and names

- Day 14 (the neck): agent r12-d14, branch r12-d14, worktree /tmp/r12-d14-wt, port 8714, keys D140 to D149, D122.14.
- Day 15 (the nest): agent r12-d15, branch r12-d15, worktree /tmp/r12-d15-wt, port 8715, keys D150 to D159, D122.15.
- Day 16 (the coral): agent r12-d16, branch r12-d16, worktree /tmp/r12-d16-wt, port 8716, keys D160 to D169, D122.16.

Shared files (decisions.js, DECISIONS.md, score.js, anything in public/js/entities/): three of you edit them, so
rebase before landing and keep both sides. A change to a shared entities/ module must not change days 1 to 13:
re-run clip on two days that use it.

Doors 14 to 16 stay locked on the public site (LAST_READY 13, D128); localhost and ?all open them. Don't change
LAST_READY: Robin unlocks days.

## Usage

The weekly hard cap is 95% (Robin, 10 Dec); it was 93% at the start of this round, so you may be stopped early
and restarted after the weekly reset (Fri 08:59). So: commit and push your branch after every step, and keep
/tmp/liminal-r12/<name>.md current at every commit (what is landed, what is on the branch, what is unchecked, the
exact next command). Copy it to docs/rounds/r12/<name>.md in your branch when you commit. Read `claude-usage` at
each milestone; at 95% stop where you stand.

## Report

Your final message is a report for the coordinator: what landed (hashes), figures before and after (motion
standards, clip, gate, frame cost), what failed or was not checked, the frames Robin should look at (paths and
?day=N&all URLs on https://liminal-advent-calendar.projects.localhost/), each reading of his words that is yours.
Facts only.
