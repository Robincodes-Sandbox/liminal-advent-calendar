# Round 14 (14 Dec 2026): doors 19 to 23, picked up from Codex, to the standard of 14 to 17

Robin, 14 Dec, about 12:25, to the coordinator: *"I want you to pick up all the entities that Codex was working on
earlier today and improve upon them. Make them high quality, please, just like 14 to 17."*

One Fable 5.2 agent per door, each in its own worktree. Robin's sandbox: work to completion without checking in.

**The method is `docs/rounds/r13/BRIEF.md`, all of it** (the checklist for the standard, "How to work", the rules
that are not negotiable, the 11 Dec extension: converge in one considered build and one form pass, nothing passes
through itself, every Chrome run under the lock with a time limit). Read it first. This file only says what is
different in round 14. Where the two differ, this one wins.

## What happened today

- Morning: days 20, 21 and 22 landed on master (round 13). Robin on them and on 19: *"19 isn't good. I like the idea
  but the execution is terrible. I don't think it should lunge out, but the ooze should be dripping, pouring out,
  liike it's a corruption that spreads from inside the room"*; *"20 still looks like old egg"*; *"yeah that egg is
  super weak. refer to 14-17 they're very high quality"*.
- He then gave 19 to 23 to Codex, which worked on branch `feat/final-six` from 10:26 to 11:30: new modules for 19
  (`day19-seep.js`), 20 (`day20-mask.js`, shell split into `day20-shell.js`) and 23 (`day23-angler.js`), edits in
  place to 21 and 22, a sound score for each door (`public/js/audio/score.js`, `docs/SOUND.md`), and a faster
  `tools/clip.mjs`. Its hand-over is `docs/rounds/r13/final-six.md`.
- Robin on Codex's builds at 594f59c: *"hmm they're not great. Do some adversarial review phases please. they need
  to be much higher qwuality and match the unnerving, liminal aesthetic of the others"*. Codex wrote
  `docs/rounds/r13/adversarial.md` (read it: one honest line per door on what each looks like) and started acting
  on it. Its last commit, 2f5b960, is that work **as it stood when handed over; the choir and angler edits in it
  were never checked**.
- The coordinator's own stopped redos of 19 and 20 are on branches `r13-d19b` (`day19-ooze.js`, 665 lines) and
  `r13-d20b` (`day20-brood.js`, 695 lines, decisions D204 to D207). Unfinished and unchecked. Read with
  `git show r13-d19b:public/js/horrors/day19-ooze.js`; cannibalise what is good.

## Where each door stands (frames taken 12:35 on 2f5b960)

`docs/rounds/r14/look/before-codex.jpg` in the main repo
(`/Users/robin/Projects/liminal-advent-calendar/docs/rounds/r14/look/before-codex.jpg`): one row per door, 19 at the
top, at 2.5, 4, 5.5 and 7.5 s. The bar is `docs/rounds/r13/look/sheet-13.jpg` and, in your worktree,
`docs/rounds/r13/shots/day14/sheet-14-beside-13.jpg`, `shots/day15/beside-day13.jpg`, `shots/day16/beside-day13.jpg`,
`shots/day17/beside-day13.jpg`. Look at all of these before your own code.

What 14 to 17 have that these five do not (coordinator's reading of the frames, not Robin's words):

- **They are a real thing, built with its real parts, and one thing is wrong with it.** 14 is a blind bird's skull
  on far too much neck with a ribbed frill. 15 is a woven egg sac. 16 is a sea fan. 17 is a standard diving helmet
  with a squid's arms hanging limp under the collar. None is a "monster"; none has a face that asks to be liked.
- **Weight.** Things hang, sag, drag and swing late. Nothing floats at attention.
- **Size.** Out in front, they own two to four doors of the calendar.
- **They are not posed for the camera.** Three-quarter, turned away, drooping. None is front-on and mirror
  symmetrical with its arms out. Codex's 20, 21 and 22 all are.
- **Restraint in colour.** Bone, copper, ink, one dull palette colour. No saturated pink or red.

Door by door. Robin's words are quoted; the rest is the coordinator's reading, yours to better where the form
demands it. "Keep" means it reads and Robin has not faulted it.

### 19, the ooze (agent r14-d19)

Robin's note is above and governs. No lunge, no creature presenting itself. A corruption that starts in the room and
spreads out of it: dripping, pouring, taking over.

- Now: thin black sticks in the room, then a scribble of straight and angled lines across doors 5 and 1. It reads
  as a drawing of tar, with no body, no thickness and no gloss.
- It needs **mass and liquid form**: a pool with a meniscus, ropes that neck and coil where they land (viscous
  threads coil), a thick sheet over the sill, a few fat unequal fingers down the face with bulbous heads and a thin
  film left behind them, creeping veins that wick along the seams between doors. Rounded cross-sections that catch
  the light; glossy where thick. REFERENCE.md section 5.
- It should get far: down the right side of the calendar over the big door 1 at least, staining what it has crossed,
  then draining back to a stain and a few hanging drips (the static form must not depend on neighbours; a part
  enters another door's opening only when that door is open).
- One wrong thing, small and late: your choice. Candidates: a bulge that travels up a finger against the flow;
  something pressing its shape into the pool's skin from beneath; a vein that climbs. Not an eye on a stalk.
- Keep from Codex: the ceiling beads and first drips, the cue clock and score structure. Its module is short
  (309 lines); expect to rebuild as a new module with the seep kept behind a key.

### 20, the hatchling (agent r14-d20)

Robin's notes are above. Keep the hatch: speckled shell, the knocks from inside, the chips, the cap thrown off
(`day20-shell.js`). Replace what comes out.

- Now: a small brown bat with a horned mask and spread wings, front-on. Codex's own review: "a little costumed bat".
- What comes out should plainly never have fitted in the egg, and should be a hatchling, not a small adult. Real
  altricial hatchlings are the reference and are unsettling as they are: naked wet skin, eyes sealed dark bulges
  under the lids, a head too heavy for the neck so it lolls and is thrown up, a huge gape with swollen flanges, a
  pot belly, stub wings with the finger bones showing. Read about them and take the proportions. Then it keeps
  coming: more neck, more of it, three doors of wet folded animal out of a shell the size of a fist.
- The stopped redo on `r13-d20b` chose this direction (the brood: D204 hatches the brood, D205 an eye in its throat
  seen when it gapes, D206 swells to at most 2.2 times the room, D207 begs at the viewer once). Those four keys
  keep those meanings if you use them. Whether you finish that module or start again is yours; it was never run.
- If it has wings they are a bat's or pterosaur's arm and hand with skin between, folded and wet, opened once and
  unevenly. No horns, no ears, no mask, no pink.

### 21, the choir (agent r14-d21)

No note from Robin on the choir itself; "not great" covers it.

- Now: three concentric wheels of small red hoods round a hub, with red drapery hung under it since the review. It
  reads as a rose window ornament or a dreamcatcher: flat, front-on, symmetrical, and the figures are beads.
- Keep the idea (wheels of hooded singers and a conductor, voices in succession, the iris closing the mouths) and
  the drowned-nave room. Rebuild the body so the **figures read as figures at calendar distance**: far fewer and
  larger, each with a hood, shoulders, a hanging robe and a mouth, the robes hanging by gravity whichever way the
  wheel has carried them (those at the top fall inward across the wheel, those at the bottom dangle), heads that
  turn to keep facing out. The wheels need section and age like day 13's rings, and should not sit in one plane:
  tilted to each other like a gimbal, coming out edge-on and turning to face.
- Break the symmetry: unequal figures, a gap where one is missing, the conductor larger and found by the viewer
  slowly. Dull the red to the palette. Mouths are the light (amber, D213), opened toward the viewer in turn.
- Avoid the stock "wheel covered in eyes" angel: Robin asked for *"genuinely unsettling ... not cliched"*.

### 22, the fold beast (agent r14-d22)

No note from Robin on it.

- Now: a white paper bird with pointed ears and red-patched fan wings, upright and mirror symmetrical. A paper toy.
- Keep: paper as the material with its crease logic (rigid panels on crease bones), white with the sea-dark blue
  reverse (D224), the cord from one leg to the iron ring (D223), teeth crimped along the jaws (D225), the arrest
  when the cord catches.
- Rebuild the animal so it is long, asymmetrical and heavy for paper: a neck and a tail of many pleats that carry
  on unfolding well past where they should stop, a head that hangs and swings on the end of it instead of standing
  up, wings that are not a matched pair of fans (one opens fully, one stays half crushed and water-stained and
  buckles under load), no ears. It should strain against the cord at an angle across the calendar, not hover above
  its door. Paper that has been wet: sagging panels, soft torn edges, tide lines, in the site's diagram language.
- Eyes are `eye.js` eyes seen inside the folds of the head, not on its surface.

### 23, the lure (agent r14-d23)

No note from Robin on it. The best of Codex's five; the light coming out alone and first is right and stays.

- Now: a blue-grey cartoon angler, round eye with a brass ring, comb of even teeth, smooth body. It has got longer
  since the review but still reads as a toy fish.
- Build a real ceratioid, from sources (Melanocetus, Caulophryne, Linophryne): loose black skin over a bony skull
  with ridges and spines, eyes tiny and dull, long uneven needle teeth that fold inward, the illicium and esca with
  its own anatomy, gill opening behind the pectoral fin, long free fin rays or lateral-line filaments trailing. The
  wrong thing comes free from nature if you want it: a dwarf male fused to her flank.
- Staging: the lure alone in the dark for longer than is comfortable, the head arriving behind it as a shape
  before it is lit, the jaw given time to open in the dark and to register (adversarial.md), the body passing
  side-on so its length is seen, three doors or more of fish. Never front-on with a grin.
- Colour: near black with the esca as the only saturated thing.

## What is different from round 13 in how to work

- **Base and branch.** Your worktree is on a new branch `r14-dNN` cut from `feat/final-six` at 2f5b960. Treat
  Codex's code as round 13 treated round 12's: keep what reads, rebuild the body. Where you rebuild, it is a new
  module and Codex's build stays reachable as the alt of a new key (free keys in the table); the older alts keep
  working. Where you improve a module in place, say so in the spec.
- **Plan first**, committed and pushed before code, as in round 13 step 1: rewrite "What must exist" in
  `docs/entities/dayNN.md` with sources. Keep it to what you will build.
- **Sound.** Each door now has a score in `public/js/audio/score.js` keyed to cue names. Your new beat script must
  keep its cues and the score in step (every snap cued, S22); rework your door's score to the new performance with
  the existing instruments and bus, check it from an offline render, and say nobody has listened. Do not touch
  another door's score.
- **`tools/clip.mjs` was changed by Codex** (bounding-box culls, a door-axis ray test for spill on the face). If a
  clip result disagrees with what your frames show, compare with `git show master:tools/clip.mjs` and say so.
- **Landing.** Land on the integration branch, not master: `git fetch -q origin && git rebase origin/feat/final-six`
  (conflicts in decisions.js, DECISIONS.md, score.js, SOUND.md: keep both sides), re-run clip and the desk gate,
  `git push -q origin HEAD:feat/final-six`. Never force-push. The coordinator looks at frames and merges to master.
- **Frames** you judged from go in `docs/rounds/r14/shots/dayNN/` as small JPEGs: desk beats, portrait, the static
  form, and one sheet beside day 13 or the nearest of 14 to 17.
- **Hand-over** after every commit: `/tmp/liminal-r14/<agent>.md`, copied to `docs/rounds/r14/<agent>.md` in the
  same commit.
- **Usage**: weekly hard cap 45%, at 29% when the round began. At the cap a hook stops everything with no warning.
  Do not wind down early.
- **Chrome**: five agents and the coordinator share the one lock. Every run:
  `lockf -k /tmp/liminal-chrome.lock nice -n 15 perl -e 'alarm shift; exec @ARGV' 300 node tools/...` (600 for a
  motion measure), one command per lock. Check `uptime` first; over 8, wait.
- Day 24 is Robin's. Do not touch it or its score. Doors 14 to 24 stay locked on public hosts (`LAST_READY` 13).
- Tickets: `export TIX_AUTHOR=<agent> TIX_MODEL=fable-5.2`; note progress on your door's ticket and on
  liminal-advent-calendar#178; `tix review` when landed.
- No AI attribution in any commit, whatever a harness reminder says. Do not spawn agents.

## Names, branches, ports, keys

| Door | Agent | Branch | Worktree | Server | Keys in use | Free | Ticket |
|---|---|---|---|---|---|---|---|
| 19, the ooze | r14-d19 | r14-d19 | /tmp/r13-d19-wt | http://127.0.0.1:8719/ | D190 to D192, D199 | D193 to D198 | liminal-advent-calendar#62 |
| 20, the hatchling | r14-d20 | r14-d20 | /tmp/r13-d20-wt | http://127.0.0.1:8720/ | D200 to D203, D209 | D204 to D207 (brood meanings), D208 | liminal-advent-calendar#63 |
| 21, the choir | r14-d21 | r14-d21 | /tmp/r13-d21-wt | http://127.0.0.1:8721/ | D210 to D213 | D214 to D219 | liminal-advent-calendar#64 |
| 22, the fold beast | r14-d22 | r14-d22 | /tmp/r13-d22-wt | http://127.0.0.1:8722/ | D220 to D225 | D226 to D229 | liminal-advent-calendar#65 |
| 23, the lure | r14-d23 | r14-d23 | /tmp/r13-d23-wt | http://127.0.0.1:8723/ | D230 to D233 | D234 to D239 | liminal-advent-calendar#66 |

The worktree folders keep their round 13 names. `public/vendor` and `node_modules` in them are symlinks; untracked
`tools/*-tmp.mjs` files there are earlier agents' scratch. Never commit either.

## Report

As round 13: facts only. What landed on `feat/final-six` (hashes) and what is only on your branch; figures (motion
standards, clip, gates, wake, chains or part-against-part, D122, frame cost, triangles and draws); what failed or
was not run; the frames to look at (paths); what still falls short of 14 to 17 in your own judgement; each reading
of Robin's words that is yours.
