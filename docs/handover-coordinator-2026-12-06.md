# Coordinator hand-over, 6 December 2026, about 23:40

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

## Stopped at the 80% hard cap, 7 December about 00:15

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

## Voice note 2026-12-07-090010 (09:00, 234 s): picked, NOT ticketed, not started

The cap blocked `tix`, so there is no ticket yet: make one first (one per door is tidier), attach the frames
named here, then start. Transcript and 153 frames: `~/Notes/voice/2026-12-07-090010/note.md`. Robin was on the
live page with doors 1 to 8 open. His words, by door (which door is read from where the pointer was):

- **Day 1, the knot** (frames 090023, 090031, 090037): "make the Christmas tree less foggy. remove some of the
  fog here. make it stand out a lot more"; "there's still gaps. it's still clipping the wall slightly. I can see
  the wall behind it. can you, like, maybe put a blob behind it so it fills it?"; "it's missing a tentacle. I
  know seven tentacles kind of looks kind of weird, but I think let's give that tentacle here on the left."
  Coordinator's reading: the tree is in day 1's room (the pointer crossed door 2 on the way, and `interiors.js`
  has no "christmas" or "tree" in a room's code, so find it by eye first). He lifts the room freeze for that fog.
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
