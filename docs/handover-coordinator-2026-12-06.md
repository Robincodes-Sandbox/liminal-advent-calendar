# Coordinator hand-over, updated 7 December 2026, about 09:45

The sections below the line "Record from 6 December" are the earlier hand-over, corrected where they were wrong.
Read this top part first.

## State at 10:50 on 7 December (read this first; the 09:45 section below still holds except where this differs)

- **Usage**: week 89% of a hard cap of 100 at 10:45, rising about 1% every 10 to 15 minutes with the agents running.
- **Master**: 7ccafad plus this doc. **Day 8 (the maw) is landed** (D87; D88 alt is the oarfish, never
  clip-checked). '#134' is in review, notes 224600 and 214832 are handled, the server on 8808 is stopped. Open on
  day 8: motion S19 (16 snaps against 3 to 10) and J1 0.61 as built, not retimed until Robin has seen it; no
  sound motif.
- **Nothing from round 11 is on master yet.** Every agent has pushed its branch: origin/r11-d1 (D104 so far),
  origin/r11-d4 (D122.4 and others), origin/r11-d6 (D112 and others), origin/r11-smooth (D122.3, .5, .7, .9, .11,
  .12, .13 and D123). r11-d10 had not pushed at 10:45. Each agent lands itself; if one is stopped at the cap,
  restart it from its branch and `/tmp/liminal-r7/<name>.md`.
- **r11-smooth** handed back once with nothing committed and was sent back to commit per key, push, and land a
  day at a time. Its runners are `chain2.sh` A and B and a server on 8813 (`pgrep -fl "chain2.sh|checks2.sh"`
  first); its land script is `/tmp/liminal-r7/r11s/land.sh DAY`. Only day 13 was measured when it reported:
  24 still frames from 5.683 s before, none after. Day 11's two uncued snaps on the way home were not found.
  Sound cue times shift on days 3, 5, 7, 11 and 13 and nobody has listened.
- **D122.follow** ('#146', coordinator's own): `kit.follow` turned every woken entity to the pointer in a cut of
  3 held steps over 0.1 s; it is now one eased move over the same time. Branch `r11-kit` (4bf39c4, pushed),
  worktree `/tmp/r11-kit-wt`, server on 8821. Queued behind the Chrome lock: `wake.mjs 2`, `gate.mjs 7 --mode
  desk`, and the same gate with `--query "decide=D122.follow:alt"` (outputs `/tmp/kit-wake2.out`,
  `/tmp/kit-gate7.out`, `/tmp/kit-gate7alt.out`). If all three are clean: `git fetch -q origin && git rebase
  origin/master`, `git push -q origin HEAD:master`, ff the main tree, `tix review` '#146', stop 8821. Reading
  that is the coordinator's: Robin's "remove all of the attempted glitches" covers the stepped re-aim.
- **The Chrome lock is the bottleneck**: 33 waiters at 10:45. Do not add checks that are not needed.
- **Corner text**: the gate frames show "Sound: on" top right and "Open all / Reset / Quality: auto (high)"
  bottom right. D96 is "no corner text": check what D96 covers during the portrait sweep.
- **Outreach topic 100** ('outreach#158', doing): board stored (127 cards), then note 101653 moved the subject
  to how a person keeps from handing over more and more control to a persuasive tool. Draft 3 is stored with
  feedback; the board agent (a79673dc7558935e0) is adding a section on that. When it reports: check the board,
  update topic 100's `point` in part-H.json and its row in `strategy/2026-11-brand-alignment.md` to the new
  subject, relay contradictions, `tix review`, ack 101653 handled with `--project outreach`.

## State at 15:20 on 7 December

- **r11-d10 spirit pass landed (a43144d, e24f1bd), #143 note added.** D118 out front: hot core plus additive glow
  shell, head 13 px desk / 10 px portrait, hue 124-135. D119 hovered on deck: twice the size, 1.6x bright, above the
  rail; spirits 2-4 and 5-7 read as two clumps of three. Clip 0, gates green. Looked at desk 4.5 s and the hovered
  close-up: reads as green ghosts. Found, not fixed: day 10 `ropes` never call `begin()`, so TRAA history is stuck.
- Robin asked (14:30) for a note about splitting his site's experiments into apps and tech demos. Not found in any
  voice note, typed message (30 days, every chat), ticket or the strategy roadmap; the ~/Projects chat found
  nothing at 10:57 either.
- Cap 75, reading 71%. Out: r11-d8 (#150) only.

## State at 15:05 on 7 December

- **r11-d6c landed (272b2b0, 4eb02ef, 02e50b8, af62b83), #151 and #147 in review.** D126 static pow(v,1.9) over the
  stare (0.12 at 3 s, 0.95 at 7.9 s); D127 oval tunnel centred on .focus, full from 7.65 s; reduced motion now drops
  dolly, fisheye, swirl, shake. Clip 0, gates green, motion unchanged. Looked at desk 3, 6, 7.9 s: reads right; his
  raised arm is clipped by the oval at 7.9 s. origin/r11-d6c and r11-d6c2 are stale; leave them.
- Cap 75, reading 70%. Out: r11-d10 spirit pass, r11-d8 (#150).

## State at 14:45 on 7 December

- **r11-smooth finished: D122.3, .5, .7, .9, .11, .12, .13 and D123 on master (to a286fa1), #145 in review.** Open:
  #148 day 3 settle whip, #149 day 11 one-frame eye jump on wake (alt too), #152 day 7 fingertips jump to the lip in
  one frame while settling (alt worse; fix sketched in the ticket). Lab finding: the relative snap threshold falls
  when freezes become slow frames. Nobody has listened to the new cues on days 7 and 11.
- **Typed 14:25: gradual static and tunnel vision, read as day 6 (he said 11), #151.** r11-d6 resumed: D126 static
  from nothing, D127 black closing in to the little guy, and #147 reduced motion.
- Stale servers 8750 and 8785 stopped. Cap 75, reading 69%. Out: r11-d6 (#151), r11-d10 spirit pass, r11-d8 (#150).

## State at 14:20 on 7 December

- **Notes 115051 (first minute; the rest is filler) and 133727 picked: day 8 fog and head, #150.** Agent r11-d8 started
  (keys D124 fog fills the box and the maw emerges from it, D125 higher-quality horrific head; hand-over
  /tmp/liminal-r7/r11-d8.md; told the cap is 75). "Living on the terrace" left unread, flagged to Robin.
- Cap 75, reading 68%. Out: r11-smooth (days 5, 7, 9, 11), r11-d10 spirit pass, r11-d8.

## State at 14:05 on 7 December

- **r11-d10 landed (9f67a5d..3d02faa), #143 in review.** D118 seven spirits circle, D119 on deck on hover, D120 ghost
  noises, D121 1.5 s longer. Clip 0 both, gates green. Motion 23/25 to 17/25: the analyser counts spirits as limbs.
  Sent back for one pass: spirits read as flat mint shards out front and are 3 px on deck when hovered (invisible).
  Asked for glowing heads with wisp tails, hue 120 to 135, 10 to 16 px at desk, visible on deck. origin/r11-d10 is stale.
- Cap 75, reading 68%. Still out: r11-smooth (days 5, 7, 9, 11), the d10 spirit pass.

## State at 13:50 on 7 December

- **Day 4 cue pass landed (cddc8f1, 334a76c, d07cbc1).** S22 6 of 11 to 8 of 11 (still fails, limit 80%); S19 11 and V2
  40% unchanged. Remaining uncued: fly-out one frame early (try ease end 0.98 s), feeler 7 at 8.133 and 8.733 s. Clip 0,
  desk gate clean. r11-d4 finished; origin/r11-d4b stale at df4ce86, leave it.
- **r11-smooth landed day 12 (D122.12: 9333394, 71cf60c).** Days 3, 12, 13 of its set are on master.
- Cap 75, reading 68%. Still out: r11-d10, r11-smooth (days 5, 7, 9, 11).

## State at 13:20 on 7 December

- **r11-d4 landed (ec97aa2..6628d50), #142 in review.** D106 smoother opening, D107 feeler jump fixed, D108 sticky
  pads, D109 bubbly dripping knobs, D110 blotchy pink, D122.4 freezes out. Clip 0, gates green. New fails: S19 11
  (limit 10), V2 40% (35), S22 6 of 11 (80%), mostly because D106's eases peak 0.05 to 0.09 s after their creaks.
  Agent resumed for one pass to start the eases earlier (hand-over /tmp/liminal-r7/r11-d4.md). origin/r11-d4 is
  stale at 0adb66a; never force it.
- Cap 75, reading 68%. Still out: r11-d10, r11-smooth (days 3, 5, 7, 9, 11, 12), the d4 cue pass.

## State at 13:05 on 7 December

- **r11-d6 landed (efc8f8f..c2b17ac), #141 in review.** Pop and stare (D111), dolly zoom (D112), screen blur, swirl,
  static, shake and fisheye (D113), about 12 s (D114), look away and slow slide back (D115), eerie music (D116), four
  surreal movements (D117), freezes out (D122.6). Clip 0 hits woken, desk and portrait gates green. Fails against the
  base, none new from D122.6: S7 lull at 11.70 s, S8 pinned moth breathing below threshold, S12 mass lag. D116 not
  listened to. Dolly zoom and fisheye still run under reduced motion: new ticket.
- **r11-smooth has landed day 13 (D122.13, D123: 06d331e, c4cadf9, 9129b37)**; the rest of its days are not on master.
- Cap 75, reading 68%. Still out: r11-d4, r11-d10, r11-smooth (days 3, 5, 7, 9, 11, 12).

## State at 12:50 on 7 December

- **r11-d1 landed (2a5abc5..ffdbe5b), #140 in review.** Loader tree (D103), day 1 blob (D104), eighth arm (D105),
  day 1 and 2 freezes out (D122.1, D122.2). Day 1 lands with two known fails written in its rows: S22 3 of 7 (snaps
  one frame outside the sound window) and V2 36% (limit 35). Clip 0 hits live and woken, gates green on desk,
  portrait and webgl. Agent finished; worktree /tmp/r11-d1-wt kept.
- Cap 75, reading 67%. Still out: r11-d4, r11-d6, r11-d10, r11-smooth.

## State at 12:10 on 7 December

- **Cap set to 75/75 at 12:30 by Robin ("cap to 75"), after he switched this chat to Opus 5.5.** The meter then
  read 65%. At 75 every agent is stopped where it stands and restarted later from its branch and hand-over.
- (Superseded) **Usage cap was off.** Another chat (~/Work, session 03dd4079) ran `claude-usage cap none` at 11:03 on Robin's
  words there: "yeah don't worry about the cap I've got a fable reset to use". Week read 98% at 12:05. Agents
  are not stopped at 100; keep reading usage at each report and say the figure.
- **D122.follow is on master (8385021)**, ticket #146 in review. Checks: wake 2 passed, gate 7 desk passed with
  the change and with its alt. Server 8821 stopped. The stale origin/r11-kit branch points at the pre-rebase
  commit 4bf39c4; leave it (never force-push).
- Round 11 branches still not on master: r11-d1, r11-d4, r11-d6, r11-d10, r11-smooth. Each agent rebases on
  master at landing (kit.js changed under them; no agent edits kit.js).

## Correction at 11:35 on 7 December: the Christmas tree is on the LOADING SCREEN

Frame `~/Notes/voice/2026-12-07-090010/shots/auto-2026-12-07-090017.jpg` shows the loader (a buoy dressed as a
tree, in haze, "Loading the calendar" under it) with the pointer on the tree as Robin says "make the Christmas
tree less foggy". Every line below that puts the tree in day 1's or day 2's room is wrong, and so is the
coordinator's earlier "correction". r11-d1 found this from the frames and is building D103 in the loader shader
in `public/index.html`. No room is touched by it.

Usage 94% at 11:30. Nothing from round 11 on master yet; all five branches are pushed (r11-d1 6 commits ahead,
r11-d4 3, r11-d6 6, r11-d10 4, r11-smooth 9). About 15 checks queued for the one Chrome. `wake.mjs 2` on the
r11-kit branch passed (wakeMax 1, no clock restarts); its two day 7 gates are still queued.

## State at 09:45 on 7 December

- **Cap**: Robin typed "set cap to 100" at about 09:10. `claude-usage cap 100 100`. Week read 85% at 09:40.
  Work and start agents as normal up to 100; at the cap everything stops where it stands.
- **Master**: f648734 (D122 registered as a family key, no per-day work under it yet). Main tree clean on it.
- **Round 11 agents running** (brief `/tmp/liminal-r7/BRIEF-r11.md`, hand-overs `/tmp/liminal-r7/<name>.md`),
  each in its own worktree and landing on master itself:

  | Agent | Ticket | Work | Keys |
  |---|---|---|---|
  | r11-d1 | '#140' | day 1 blob behind the knot, eighth arm; day 2 room's tree fog | D103 to D105 |
  | r11-d4 | '#142' | day 4 smoother lid, tendril glitch, sticky ends, bubbly dripping splotched arms | D106 to D110 |
  | r11-d6 | '#141' | day 6 stare, dolly zoom, edge blur, swirl, static, shake, look away, slow slide back | D111 to D117 |
  | r11-d10 | '#143' | day 10 six or seven green spirits on deck, circling when she is out, ghost noises, longer | D118 to D121 |
  | r11-smooth | '#145' | note 224128: freezes out of days 3, 5, 7, 9, 11, 12, 13 (D122.N); day 13's return | D123 |

  D124 onward is spare. D89 and D95 are unused. Each r11 agent also takes the freezes out of its own day.
- **After each agent report**: `claude-usage`; `git fetch -q origin && git merge -q --ff-only origin/master` in
  the main tree (the live URL serves it); `~/Notes/liminal-process/sync.sh`; look at the landed work;
  `tix review` its ticket. Ack 090010 and 224128 handled when all their parts are on master.
- **The Christmas tree is in day 2's room**, not day 1's (the 6 December text had this wrong; Robin's pointer was
  on door 2). Robin's words lift the room freeze for that fog only.
- **Note 2026-12-06-224128** (picked, '#145'): "take away any of the freezes ... just remove all of the attempted
  glitches"; "for the present the tendrils aren't attaching that well"; "Biblical Angel is looking good. it
  doesn't seem to reset itself that well ... that needs to be snuggled as well"; "little dude ... needs to move a
  bit more ... a few more surreal movements". Coordinator's readings: "snuggled" is smoothed, the angel is day 13,
  the little dude is day 6.
- **Day 8** (worktree `/tmp/r10-d8-wt`, branch `r10-day08`, head d2a7b52, rebased on f648734, not on master):
  landing checks in `/tmp/d8land.out`. Passed on the rebased head: clip 0 hits (663 frames), clip --wake 0 hits
  with the pose restored, gates desk, portrait and webgl with `fails: []` and no errors (long frames on opening
  only: 174 ms desk, 144 ms portrait, 696 ms and 151 ms webgl), wake (wakeMax 1, no clock restarts). Last step
  is the gate with `?decide=D87:alt`. Then: rebase if master moved (decisions.js and DECISIONS.md conflicts keep
  both sides), `git push -q origin HEAD:master`, ff the main tree, `tix review` '#134', ack 224600 and 214832
  handled, stop the server on 8808. Still true: motion fails S19 (16 snaps) and J1 0.61 as built, and the maw has
  no sound motif.
- **Mobile** ('#144'): after the day work lands, the portrait sweep below, a portrait frame per door looked at,
  day 6's camera on portrait, D96 on a narrow screen, then `ship` so the phone copy is current.
- **Not calendar work, same chat**: outreach topic 100 ('outreach#158'), notes 090450 and 093740. Draft 2 is on
  the topic page; a research agent is building its board.
- **Housekeeping when the agents are done**: stale `http.server` processes on 8750, 8785 and 8808 and old wait
  loops (`pgrep -fl` first), branch r10-sound-2. Old worktrees stay: Robin wants comparisons with first versions.

---

# Record from 6 December, about 23:40

Written as the weekly usage cap (80%) came up, so the next session can carry on without the conversation.
Robin's standing direction: "let's now focus entirely on getting the appearance of the entities for 1-13 finalised now".

## On master and pushed

- D79 (a second door freezes the first in 0.2 s), D82 (day 12's shafts gone), D96 (no corner text).
- D81, day 11 at three quarters speed (c092d5c). Open: 2 of 6 snaps on the way home have no sound cue
  ('liminal-advent-calendar#106').
- D83, day 13 eases into the flat stare (32cdee6). The motion standards run was not repeated for it.
- D90 to D94, sound: timed motifs, day 6's wail, day 13's harp and choir, heavier doors, sound cut in 0.2 s
  (28fc550). Measured from offline renders only. Nobody has listened to it.

## Day 6: LANDED at 1f99652 after this was written (the text below is the record of what it was)

Files: `public/js/horrors/day06.js`, `public/js/main.js`, `public/js/entities/decisions.js` (D97 to D102 added).
`public/js/calendar/doors.js` already has the horror-requested cut (committed with D81).

- D80 (note 214832, '#132'): no freeze. The script runs on a slowed clock in place of the 0.4 s hold.
  Measured before: figure and every moth still for 24 frames from 2.87 s, largest step 0.2395.
  After (D80 alone): never still, largest step 0.0578, largest change of step 0.0407.
- Note 224506 ('#139'), one key each:
  - D97 half as big again, moths unchanged. D98 three more seconds (9.8 s).
  - D99 the sudden end: the module sets `root.userData.cut = 0.1` at 9.7 s and the director cuts to the static
    form in 0.1 s. No return to the box is played.
  - D100 two dark eyes that stay on the viewer, head comes up during the pull.
  - D101 the camera is drawn in from 3.6 s (`root.userData.pull`, read in main.js as `pullK`).
  - D102 the moths slow to a near hover, then swirl faster until the cut. This is the coordinator's reading of
    "everything else becomes static ... starts to swirl".
- First measurement (/tmp/d06-p139.txt): never still by the tool's threshold, no page errors, but the figure
  moved under 0.0004 a frame from 4.2 to 5.4 s and from 9.2 s to the cut. Fix written: a slow sway on director
  time, the arm lift spread from LIFT to the cut, P1 0.49. Re-measure is /tmp/d06-p139b.txt (script /tmp/d06c.sh),
  with clip 6, a cut from another door, and the alternatives. First queue's results (clip --wake, three gates,
  wake) are in the output of /tmp/d06b.sh.
- To land: read those results; want 0 clip hits, gates passing, no page errors, the figure's step above about
  0.001 a frame through the pull. Write DECISIONS rows for D80 and D97 to D102, commit day06.js, main.js,
  decisions.js and the doc, push, `tix review` '#132' and '#139', ack notes 224506 and 215350 handled.
- Not checked: the camera pull as numbers (the still tool steps the director, the camera runs on real time);
  the wail (D91) against the new clock; 120 Hz.

## Day 10: LANDED at 39d0b99 after this was written (D84 to D86; '#127' in review)

D84 ship shape, D85 eased motion, D86 no door clip. Agent r9-a stopped at the cap. Its last fix (stays' own
material, figurehead lift) was unchecked; `/tmp/r9-a-tools/checks10b.sh` was started at about 23:40 and writes to
`/tmp/r9-a-gate/d10b/`. Wanted: three gates green, trace at 0 pushed frames. Then update figures in
`docs/entities/day10.md`, `git checkout -- public/lab/days.json` in `/tmp/r9-a-wt10`, rebase on origin/master,
push to master, `tix review 'liminal-advent-calendar#127'`. The agent's own open point: around 0.9 s she looks
tilted and airborne above the sea. Its hand-over: /tmp/liminal-r7/r9-a.md.

## Stopped at the 80% hard cap, 7 December about 00:15 (lifted: the cap is 100 since 09:10)

The usage gate now refuses everything except reading, git and markdown notes. Robin's last typed words (00:10):
"Alright, let's just carry on with this then. Yeah, just whatever's left, just make sure it all works on mobile
as well when I test." Nothing below can move until he changes the cap (`claude-usage cap 85 85` or `cap none`)
or the week resets on Friday 09:00. He has been told.

## Day 8: built, pushed, NOT on master

Rebuild from Robin's notes 214832 and 224600 ('#134'). Agent r10-d8 stopped at the cap; its hand-over, with the
report it could not deliver, is `/tmp/liminal-r7/r10-d8.md` (copy the "Final report" section here if `/tmp` is
at risk). Worktree `/tmp/r10-d8-wt`, local branch `r10-day08`.

- Branch `origin/r10-day08-maw`, head 212c90e, based on master 32cdee6 (so it needs a rebase over D80, D84 to
  D86 and D97 to D102; expect conflicts in `decisions.js` and `DECISIONS.md`, keep both sides).
  `origin/r10-day08` is the older oarfish commit and is not the target.
- D87: day 8 is "The maw" (`public/js/horrors/day08-maw.js`): eight arms out in two groups slapping the
  calendar, a head too wide for the window, tongue and spit, five jaw snaps, pulled back with a splash, arms
  dragged in. `?decide=D87:alt` is day 8 as on master. D88:alt is the oarfish, never clip-checked.
- Green on 212c90e: clip 0 hits (663 frames), clip --wake 0 hits and pose restored, gates desk, portrait and
  webgl with no fails or errors.
- Failing: motion 13 of 25. S19 16 snaps (standard 3 to 10), J1 0.61 (standard 0.35). The agent's ways to try:
  one group of arms, lifts of 0.45 s or more, the slither's writhe at 6 rad/s, the jaw reopening in one 0.3 s
  move. Motion was last run on cec8c0c, two commits before the head.
- Not looked at: `/tmp/r10-d8-look/m3/sheet.jpg` (whether the head shows before it arrives); the comparison
  sheet beside days 1, 4 and 13; arm joints bending up to 63 degrees over the lip.
- Coordinator's view, not Robin's: five fast snaps and slapping arms are what he asked for, and they are what
  S19 and J1 count against. Show him it as built (land behind D87, alt one link away) and let him say whether
  the snaps want to be slower, before retiming to meet the standards.
- Sound: day 8 has no motif for the maw yet. The cue table is in the agent's hand-over.
- Housekeeping the cap blocked: a server on port 8808 (`pgrep -fl "http.server 8808"`) and up to eight wait
  loops (`pgrep -fl "until ! pgrep"`), which only sleep.
- Ack 224600 and 214832 handled when it lands.

## Voice note 2026-12-07-090010 (09:00, 234 s): picked, ticketed '#140' to '#144', being built

Transcript and 153 frames: `~/Notes/voice/2026-12-07-090010/note.md`. Robin was on the live page with doors 1 to
8 open. His words, by door (which door is read from where the pointer was):

- **Day 2's room** (frame 090023): "make the Christmas tree less foggy. remove some of the fog here. make it
  stand out a lot more".
- **Day 1, the knot** (frames 090031, 090037): "there's still gaps. it's still clipping the wall slightly. I can
  see the wall behind it. can you, like, maybe put a blob behind it so it fills it?"; "it's missing a tentacle. I
  know seven tentacles kind of looks kind of weird, but I think let's give that tentacle here on the left."
- **Day 6, the figure** (frames 090056, 090105 to 090145): "he needs to pop out. as soon as he pops out, he needs
  to stare at you"; "the edges of the screen start to blur, and it's like a swirling effect, like you're being
  drawn in"; "lots of static starts appearing on the screen"; "he doesn't look away, and he zooms in. two or
  three seconds longer than normal, and it's like the screen starts to shake, and there's lots of eerie music.
  but then all of a sudden, he looks away and then slowly slides back. so at the moment, you've got him snapping
  straight back into the box, but he slides back slowly. the camera jumps back within like 0.3, 0.2 seconds back
  to normal. the static disappears within 0.2 seconds"; "the his motions are good"; "a dolly zoom, a little bit.
  you can also do a bit of fisheye, just for fun."
  So D99 changes: the snap back becomes camera, static, blur and shake cutting out in 0.2 to 0.3 s while he looks
  away and slides back slowly. D101 becomes a dolly zoom (camera moves in while the field of view widens, or the
  reverse) with screen-space edge blur, swirl, static, shake and a little fisheye: these are post effects on the
  whole page, new work in `main.js`, and need a WebGL2 and a phone check. Whether "two or three seconds longer"
  is on top of the 9.8 s is not clear: ask, or take it as 12 s and keep the key.
- **Day 4, the present** (frames 090226 to 090252): "I like the present, the present's good. maybe make the box
  opening slightly smoother. the tentacles as well, there's a glitch, I think. I think you're trying to connect
  them to it. they don't have hooks on the end of them either. it's like the ends of them are sticky, not hooks.
  and the bubbly bits, the knobbly bits along the arms, can you make them kind of bubbly and dripping? and have
  them textured as well, like sort of different splotches and more kind of like not uniform pink."
- **Day 8**: "eight still needs a lot of work. are you working on eight?" He was looking at the old day 8; the
  maw is on its branch (above).
- **Day 10, the ship** (frames 090309 to 090352): "that looks really good. it looks weird though, it kind of
  deforms as it's going back in, but that kind of works actually. I think, as it comes out, I think I have
  little green ghosts that are kind of circling it. underneath, so like six or seven kind of little spirits go
  lots of ghost noises. and when you hover over it, you see the tiny little green spirits kind of on this on
  deck of the ship. and as soon as it comes out, they start like circling it round and round. give it one or two
  more seconds."
- Liked as they are: 2, 3 ("these are all good"), "hand's good" (7), 9, 11 ("really cute"), 12.
- "let's just tidy these up and get out of there. test on mobile thoroughly as well, please".

Note 2026-12-07-085513 (08:55, the "who we are" section for the Solarise and II sites) is not calendar work:
left unpicked for the chat that owns those sites.

## Mobile, for Robin's phone test

- Portrait gates pass for day 6 (1f99652), day 10 (39d0b99) and day 8's branch. Days 1 to 5, 7, 9 and 11 to 13
  were not re-run in portrait after tonight's commits (D79, D81 to D83, D90 to D96).
- To do first once the cap moves: `lockf -k /tmp/liminal-chrome.lock nice -n 15 node tools/sweep.mjs 1-13
  --modes portrait --skip motion,clip,openall`, then look at a portrait frame per door, day 6's camera pull
  (`dist * (1 - 0.22 * pullK)`) and D96 with no corner text on a narrow screen.
- The phone copy is the `liminal` site on smallmill (`deploy.json`, basic auth). When it was last shipped was
  not checked (the cap blocked it). The coordinator shipped nothing after 23:00 on 6 Dec, so assume a phone test
  there shows an older build until `ship` is run again.

## Notes still open

- 214832: handled only when day 8 has landed (days 6 and 10 have). 215238, 215350, 224506: handled.
- 224600 (day 8): picked.
- 232639 (23:26, a number above a line and a scale arrow): about the space page, not the calendar. Left unpicked.
- 162956: the optimisation sweep ('#108'), paused behind appearance.

## Readings that are the coordinator's, to tell Robin

"Think like the ring" as the film; "heart ... warm" as a harp that sounds wrong; "door drawers" as door sounds;
1.35 times as the size of "slow down"; the sudden end as a cut at the peak with no return; "disappears" as folded
into the cocoon in grey; "static" then "swirl" as the moths slowing then circling faster. "He looks ridiculous"
is answered only by the motion, size and eyes.

## Rules that bit

One headless Chrome at a time: `lockf -k /tmp/liminal-chrome.lock nice -n 15 node tools/...`. Never commit
`public/lab/days.json`, `deploy.json` or `tools/*-tmp.mjs`. No AI attribution in commits. Never force-push.
A key goes into `decisions.js` before any module calls `chosen()` on it.

## State at 15:40 (7 Dec)

- D128 landed (668b37c): on a public host in December a door opens on or after its date and no later than 13
  (`LAST_READY` in public/js/main.js; raise it as days are finished). Checked with fixed dates: 7 Dec opens 1-7,
  14 Dec opens 1-13, D128:alt opens 1-14. #153 in review.
- r11-d8 landed D124 (fog bank) and D125 (wet-flesh head), 3562d5d to 8103901, #150 in review. The green plane
  was the aurora portal card cutting through the head; the fog space replaces it. Clip 0/0, gates clean, motion
  standards unchanged (same 12 fail before and after). Cost: first-open shader compile on webgl 831-1024 ms
  (was 142-661). origin/r11-d8 is the pre-rebase copy, safe to delete.
- No agents of mine running. work-44 (solarise.dev chat) copies the calendar to solarise.dev/apps from
  origin/master; told that day 8 is in.
- Next: mobile pass (#144): `lockf -k /tmp/liminal-chrome.lock nice -n 15 node tools/sweep.mjs 1-13 --modes portrait --skip motion,clip,openall`.
