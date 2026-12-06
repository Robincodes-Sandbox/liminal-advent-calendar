# r6-b hand-over (days 4, 5, 6)

Paused by Robin, 2026-12-05. Worktree /tmp/r6-b-wt, branch r6-b. Finished days land on origin master; work in progress goes on origin r6-b only. Server stopped. To restart it: `cd /tmp/r6-b-wt/public && python3 -m http.server 8747 --bind 127.0.0.1`. public/vendor is an untracked symlink.

The scratch tools are never committed: tools/r6b-*-tmp.mjs and tools/motion/r6b-analyse-tmp.mjs.
- `r6b-replay-tmp`: the per-frame jump around a replay.
- `r6b-shot-tmp`: screenshots.
- `r6b-sync-tmp`: S14 frames.
- `r6b-probe-tmp`: samples the horror's probe() through a live open.

public/lab/days.json is measured locally and never committed. Stash it before a rebase.

## Done (on master)

### Day 6, the moths (#89, review): e267c22
- Checks:
  - clip 0/0 and --wake 0/0.
  - Motion 24/25. The S8 fail is the pinned moth hold, which was already on master.
  - Replay first-frame jump 0.02.
- What worked: a swirl driven from the static ring, with the ring as a pure function of state.
- What didn't: the ring can only reach about 1.75x the requested 2x before it hits the ±1.5 limit.
- Rebuild or patch: patch is fine. Nothing to rebuild.

### Day 5, the maw-flower (#90, review): ea4db30 (room), a9eaade (flower)
- presentFor 6.4.
- Checks:
  - clip 0/0 and --wake 0/0.
  - Motion: all standards pass.
  - Replay jump 0.
  - No console errors.
  - Portrait checked.
- What worked:
  - The bud brushes the boards on its way past, with a keepOut press, which fixed S21.
  - Two search keys use a 'strike' ease with an explicit cue time, which fixed S14 and S22 together.
  - A continuous eye lead (LEAD 0.2) instead of discrete saccades kept S19 in range.
- What didn't: lagging the petals to break the sync broke J1.
- Rebuild or patch: patch is fine.

## Day 4, the present (#91): work in progress on branch r6-b only (039ff6d)
NOT on master. Master still has the old day 4 (presentFor 4.4), which fails only S16, S17 and S18.

### What the WIP does
The present flies out and pops to 3x scale at z ≈ 1.1. It unfolds in 5 jerks (U1-U5), using per-node `M.track` angle tracks (`n.ang`). The ribbon unties, hangs and re-ties, with the width scaling with `m.w`.

14 grappling feelers fire in 3 volleys, each with 3 prongs. They anchor to:
- the neighbour doors (inside them when they stand open);
- the boards (a press);
- the room walls (interior.touch);
- the face.

The yanks pull the body. Then the box refolds, shrinks and flies home to a hovering static form. In look(), it spins with the pointer yaw plus a slow wake spin. This is more than the contract's "a few degrees", because Robin asked for rotation.

### State of the checks
- No console errors.
- Replay jump 0.
- days.json re-measured (presentFor 6.6).
- clip FAILS, with 112 frames of hits. The hits are mainly the feeler prongs and tubes through the face, lip, floor and neighbour boards, around t 3.9-4.1, plus one fold contact around t 5.9.
- Motion FAILS S1, S2, S4, S7, S12, S15, S17, S18, S19 (19 snaps), S22 (8 of 19 cued), J1 0.54, J2, J3, V1 and V2. S5, S14, S21 and S23 pass.

### Causes found from the data
1. `M.freeze` puts ct 0.32 s behind t after the dead stop. With LAUNCH at ct 1.64, nothing moves from t 1.64 to 1.96, which is the S7 lull. Fix: pull every constant after STOP earlier by about 0.3 (LAUNCH about 1.34). Remember that the real time is ct + 0.32.
2. Entrance lull (S7, at t 0 to 1.0): the inching runs at about 7% of the whole run's median motion, because the 3x box dominates the median. It needs about twice as much entrance motion, for example the lid knocking from inside and a bigger rock.
3. solve() runs from frame 0 in the WIP. At ct 0 it shoves the box 0.37 out of the wall before the punch. The old file only solves when `ct > DASH || toStatic > 0`. Restore that.
4. The 3x open net exceeds ±1.47 and z 2.45. The panels are 0.72 each, up to 3 deep. solve() shift jumps by 0.1-0.3 (probe at t 2.7-3.3), giving whole-body snaps and roughness. This is the core problem.
5. The feeler whip, cos(32t), the quiver, sin(19t), and the body shudder, sin(23t), are too fast at 30 fps. Feelers are 112 of the 200 probes, so they dominate J1. Their held tips also drive S1.
6. Snaps: the launch lunge, turn and pop each snap separately, as do U3, U5, the yanks, the fold steps and HOME. Aim for about 9 snaps: POP, U1, U2, U4, two volleys of 7, SHRINK and BOW. Stagger each feeler's rip, rather than tearing them all free together.

### Rebuild vs patch
I would rebuild the open phase, not patch it:
- Open the net at about 1.6-2x once it is out, after popping to 3x closed. Alternatively, keep 3x but fold the crown extras along a path computed to stay inside ±1.47 and z 2.45, so solve() never has to shove. The rigid solve() shift is the wrong tool at this scale.
- Write the feelers as limbs with lead/lag (S12) and slow sway while held, not as a fast whip.
- Keep from the WIP: the timing skeleton, the flight tracks, the hover static form and look(), the ribbon hang/tie, the anchor choice (aimFeeler) and the probes.
