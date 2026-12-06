# Motion

How the horrors move, why, and the code that does it (`public/js/horrors/motion.js`, handed to every
horror as `kit.motion` and exported from `kit.js` as `motion`).

Robin, 2026-12-04: *"the movement feels too fluid too, like there should be a lot more sharper
movements, jarring easing - though standardised so everything feels similarly themed ... genuinely
unnerving, jarring movements for creatures (think all limbs etc, the way different parts move in
relation to each other and so on) - not cliched movement"*. Then: *"keep the general look and feel of 1 2
3 but the movements should be genuinely unsettling"*, and *"should look very much like they're making
contact with things, even the door"*.

## The language in one paragraph

Smooth, designed motion broken by a few sudden, wrong moments. Every frame of the creature lies on a
curve someone chose: limbs reach, curl, unroll and flap each in their own way and their own time, and
neighbouring limbs are never doing the same thing. Against that, a handful of accents (three to ten in
a performance): a dead stop, a jump, a shove, a part that changes speed and direction at once. Each
accent is heard as it lands. A fast move that is not an accent travels as a smear, stretched along its
path over a frame or two, not as a jump. The parts of one creature keep different time: the thick
body drifts and heaves slowly while the thin tips move quickly and early. Eyes jump and fixate. Nothing
springs or settles the way physics would, except the door it pushes against, which gives and springs
back, so the creature is the wrong thing in a room that obeys the rules.

Round 3 (2026-12-05) moved the default from stepped to smooth. The sections below on judder, held
frames and boil still describe accents; they are no longer the texture of every frame.

## Where it comes from

Each principle below was read at its source; the quotes are verbatim.

### 1. Reversed motion

Sadako in *Ring* (1998). Rie Inō "walked backwards in a disjointed manner. The footage was then reversed
to create a creepy and unnatural sense of movement."
([Wikipedia, Rie Inō](https://en.wikipedia.org/wiki/Rie_In%C5%8D)). Den of Geek: she "was filmed walking
backwards in that jolting, jarring way and the footage was reversed to achieve a truly uncanny effect"
([Den of Geek](https://www.denofgeek.com/movies/ringu-the-ring-best-moment/)).

Why it works, in animation terms: played backwards, every natural deceleration becomes an acceleration
from rest with no wind-up, and every push-off becomes a stop with no slowing. **In code:** `ease.strike`
(accelerates into a dead stop) and `ease.lunge` (full speed from the first frame, braking into the pose);
never `smooth` on both ends of a move.

### 2. Limbs pulled by something else

*Mama* (2013). Visual effects supervisor Aaron Weintraub: Javier Botet was "hung from a wire rig ...
while monofilament tied to his limbs was tugged at random times to give his character her trademark
jerky movements. 'Every once in a while Andy would shout, 'Yank him!'' ... 'Javier's arms would jut in
these really strange, unnatural ways that look amazing.'"
([MPA, Mommy Issues](https://www.motionpictures.org/2013/01/mommy-issues-making-monsters-with-mama-visual-effects-supervisor-aaron-weintraub/)).

The body floats smoothly on the rig; the limbs are moved by an outside force at moments the body did not
choose. **In code:** `yank(t, seed)` on a limb, layered over a body moving by `creep` or a slow clock.
Seeded per limb, so they never fire together.

### 3. A body that is not entirely the creature's

Contortionist Troy James: "Am I a possessed victim? Well, there might be a disconnect as the body isn't
entirely mine. It might be more twitchy, the style of movement might not match up to that of a regular
person, because something is very wrong." And: "Javier Botet in Mama is also an incredible study. Wires
and shooting in reverse made for such a wild viewing experience."
([Gayly Dreadful interview](https://gaylydreadful.com/blog/interview-the-twisted-world-of-twisty-troy-the-flash-scary-stories-to-tell-in-the-dark-hell-boy-channel-zero)).

**In code:** parts of one creature run on different clocks. One part on `frames(t, 8)` (held frames),
another on smooth time, a third on a `freeze` clock. The mismatch is the point.

### 4. Stop-motion judder

Robert Morgan, stop-motion horror animator: "The way everything moves has an unnatural, uncanny feeling,
a weird jerkiness." "Everything is somehow alive and dead at the same time."
([Cartoon Brew](https://www.cartoonbrew.com/interviews/art-animating-horror-interview-robert-morgan-129043.html)).

**In code:** `frames(t, fps)` holds a part's pose for whole frames at 8 or 12 per second while the
render runs at 60. `steps(x, n)` and `snap(t, at)` cross a move in a few held cuts.

### 5. A glitch that stretched

*Still Wakes the Deep* (2024), Develop:Brighton. Larsson-De Wet: "There was this technical glitch where
the physics freaked out and stretched this blob thing, and we've all gone 'that's it!'" Dodds: "It was so
unpredictable in the way that it moved ... It genuinely unnerved everyone, the way that it moved."
McCormack: "The bug stretched out every part of it".
([GamesRadar](https://www.gamesradar.com/games/horror/still-wakes-the-deeps-creature-movements-were-created-by-a-technical-glitch-and-they-were-so-good-it-immediately-unnerved-everyone/)).

**In code:** a part that is suddenly longer, further or elsewhere for a few frames, then holds there:
a `track` key with `'snap'` over two to five frames, applied to a stretch or offset rather than a
rotation.

### 6. Speed and direction changing at once reads as alive

Träuble, Pauen and colleagues tested 7-month-olds with a shape that "either changed speed and direction
in an animate way, or it moved along a straight path at a constant speed (i.e., in an inanimate way)";
the title is the finding: "Speed and direction changes induce the perception of animacy in 7-month-old
infants" ([Front. Psychol. 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4193193/)). It builds on
Scholl and Tremoulet (2000), cited there.

Both halves are useful. Constant speed on a straight path reads as a thing being moved; a simultaneous
change of speed and direction reads as a thing deciding. **In code:** `creep` (constant speed, the
inanimate half) for most travel, broken by `decide` (a strike after a hold, the animate half). Long
inanimate stretches make the one decision land.

### 7. Cues that disagree

Kätsyri and colleagues' review of uncanny valley studies found "good support ... for the perceptual
mismatch hypothesis", which "suggests that negative affinity would be caused by an inconsistency between
the human-likeness levels of specific sensory cues"; the studies "failed to provide consistent support for
the naïve uncanny valley hypothesis or the modulatory effects of movement"
([Front. Psychol. 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4392592/)).

So movement alone is not what makes it uncanny; the mismatch is. **In code:** give each creature exactly
one part that moves naturally (`ease.smooth`, the rare one) so everything else reads as wrong against it,
and let parts keep different rhythms (`breath` has its own period per seed).

### 8. The twelve principles, turned over

From [Twelve basic principles of animation](https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation):

- Anticipation "is used to prepare the audience for an action, and to make the action appear more
  realistic". **Ours: no anticipation.** Moves start at speed (`lunge`, `snap`) or from dead still.
- Follow-through and drag: "drag, where a character starts to move and parts of them take a few frames to
  catch up"; "the torso is the core, with arms, legs, head and hair appendices that normally follow the
  torso's movement". **Ours: reversed.** The tip leads and the root follows (`lead(u, spread, 'tip')`),
  or the order is scrambled (`'scatter'`).
- Moving hold: "animates between two very similar positions ... This prevents the animation from becoming
  'lifeless'." **Ours: the dead hold.** Holds are exactly still (`freeze`, a repeated `track` key).
  Lifeless is the aim.
- Slow in and slow out: things need time to accelerate and slow down. **Ours: only one or the other**,
  never both, except the one natural part.

### 9. Jo-ha-kyū

"'beginning, break, rapid', it essentially means that all actions or efforts should begin slowly, speed
up, and then end swiftly" ([Wikipedia, Jo-ha-kyū](https://en.wikipedia.org/wiki/Jo-ha-ky%C5%AB)), the
Noh rhythm adapted by Zeami. **In code:** `ease.jhk`: an even crawl for the first 55% of the time covering
15% of the distance, then a break into speed and a dead stop. For a performance's one big move.

### 10. Saccades

"Saccades are one of the fastest movements produced by the human eye ... The peak angular speed of the
eye during a saccade reaches up to 700°/s in humans" ([Wikipedia, Saccade](https://en.wikipedia.org/wiki/Saccade)).
Eyes do not glide; they fixate, jump, fixate. A gliding eye looks mechanical. **In code:**
`glance(t, seed)`: holds, then jumps to a new target in two frames.

Not used because they could not be read at source: interviews with Javier Botet and Doug Jones, Takako
Fuji's own account of Kayako, butoh as a source for Sadako, and the Tremoulet and Feldman (2000) paper
itself (only its abstract was seen, in search results).

## The vocabulary

All pure functions of time and a seed: no state, the same answer for the same `t`. Pose from `s.t`.

| Function | Returns | Use |
|---|---|---|
| `frames(t, fps = 12)` | t held to whole frames | a part on stop-motion time (8 or 12) |
| `steps(x, n = 3)` | 0..1 in n held cuts | cut any progress into held steps |
| `snap(t, at, dur = 0.08, n = 3)` | 0 then 1, crossed in n cuts | "suddenly at a new angle" |
| `ease.creep` | linear | travel, reaching, withdrawing: the default |
| `ease.strike` | cubic in, dead stop | a decision, the end of a hold |
| `ease.lunge` | full speed out, hard brake | a part flung at something and caught |
| `ease.jhk` | slow, break, swift stop | the performance's one big move |
| `ease.smooth` | smoothstep | the one natural part per creature, only |
| `ease.cut`, `ease.step3`, `ease.step6` | held | inside `track` |
| `track([[t, v, how], ...])` | `at(t)` | pose to pose with holds; `how` names the ease into each key, `'snap'` for a cut |
| `freeze([[at, for, jump], ...])` | a warped clock | the whole creature holds dead still, then is suddenly `jump` seconds further on |
| `lead(u, spread, 'tip' \| 'root' \| 'scatter', seed)` | a delay | per segment along a limb: tip first |
| `yank(t, seed, {every, chance, hit, hold, back, from})` | -1..1 | a limb pulled at seeded moments: jump, hold, creep back |
| `glance(t, seed, {every, jitter, hit})` | -1..1 | eye or head aim: fixate, jump, fixate |
| `breath(t, seed, period)` | 0..1 | in evenly, hold, out in two cuts, hold empty; own period per seed |
| `decide(t, at, dur, how = 'strike')` | 0..1 | stillness, then one move |
| `caught(s, at, hold)` | path distance | a part meets something, stops there, then slips past in a snap |
| `onGrid(t, n, phase)` | t held to a grid of n frames at 60 fps | a part on twos or threes; phase keeps two parts on the same n apart |
| `poseIndex(t, n, phase)` | an integer per pose | seed anything that should change once per pose |
| `mass(w, {lag, from, to})` | `{lag, smooth, twitch}` | weight by thickness: w 1 at the root, 0 at the tip; pose at `t - lag`, mix smooth and grid time by `smooth`, add `twitch` on top |
| `boil(t, seed, n, phase)` | -1..1, held per pose | the hand-moved wobble; a few thousandths, off the smooth layer |
| `heave(t, seed, period)` | 0..1 | the body's slow weight and breath on the smooth layer |
| `fixate(t, seed, {every})` | -1..1 | a staring eye: drift plus a microsaccade about twice a second |
| `hash(a, b)` | 0..1 | the seeded hash behind them |

## Stop-motion in CG

Robin, 2026-12-05: *"Think "simulating stop motion but with computer gfx" in terms of e.g. some mix or
jerkiness, some smoothness, done in a way that looks aesthetically pleasing, still unnerving (exceedingly)
but a sort of mix of natural, animated, horiffic, jarring"*, and *"how to embed movements in a way that
matches e.g. bulk of a specific arm or element, also e.g. if elements are in front of another how does
the movement complement"*.

The films that faked stop-motion in CG did it with frame rates chosen per part and per moment, not one
setting for everything. Each quote below was checked word for word on the page.

- **Spider-Verse, rates per part.** Alan Hawkins on Hobie in *Across the Spider-Verse*: "his jacket is on
  4s, his body's on 3s, sometimes other parts of his body are on 2s", and "his guitar has the lowest frame
  rate" ([befores & afters](https://beforesandafters.com/2023/06/17/the-across-the-spider-verse-spider-punk-character-hobie-was-animated-with-different-frame-rates-for-different-parts-of-his-own-body-and-accessories/)).
  In our terms: the heavy thing on the longest hold, the parts on top of it on shorter ones.
- **Spider-Verse, rates per moment.** Josh Beveridge: "Animating on 2s doesn't mean mathematically every
  other frame. More often than not, it's 12 frames per second, but it's a fluid scale." He names the
  limits: "Our boundaries are to stay away from strobe and mush." Danny Dimian: "If you stop on any frame
  in the movie, it's solid, sharp." ([VFX Voice](https://vfxvoice.com/?p=5908138)). So no motion blur, and
  holds that are short enough not to strobe.
- **The Lego Movie.** Alfie Olivier, Animal Logic: "We would also animate 'on twos and threes,' so it
  wasn't so smooth." "We would hold the same pose for two or three frames, instead of just one." "We only
  moved the CG characters the way a kid would be able to move a little mini-figure in his basement."
  ([MPA](https://www.motionpictures.org/2014/02/how-the-lego-movie-got-its-stop-motion-look/)). Two or
  three frames, not twenty: that is the size of a hold.
- **Tippett.** "with stop-motion animation, you know, it's more organic." Phil Tippett, comparing it with
  go-motion ([Film Freak Central](https://filmfreakcentral.net/2022/06/phil-tippett-interview/)).
- **Robert Morgan, horror.** "The way everything moves has an unnatural, uncanny feeling, a weird
  jerkiness." "Everything is somehow alive and dead at the same time." ([Cartoon Brew](https://www.cartoonbrew.com/interviews/art-animating-horror-interview-robert-morgan-129043.html)).
  And on the puppet as a body with its own mass: "It's like the inertia of the puppets pushing me in a
  slightly different direction." ([Fangoria](https://www.fangoria.com/original/phil-tippett-stopmotion-robert-morgan-interview/)).

What this gives the horrors, beyond the earlier sections:

- **Smooth under stepped.** The body's weight and breath run on ones (smooth); limbs on twos and threes;
  the thinnest tips twitch in small steps on top. The mix is what reads as handled rather than
  simulated: alive and dead at once.
- **Bulk sets the rate.** Thick roots slow, smooth, late; thin tips quick, stepped, early (the tip still
  leads). A heavy part corrects seldom; a thin one often and by a little.
- **Uneven but intentional spacing.** Step sizes vary (a real animator's increments do), but the path
  underneath is one designed curve, so it never reads as noise.
- **Boil.** The tiny pose-to-pose wobble of a hand-moved puppet. No quote from Laika or Aardman on boil was
  found at a source, so this rests on the look, not on a citation: a few thousandths of a unit on step
  frames only, smaller at the root, never on the smooth layer.
- **No motion blur, no long holds.** Every frame solid; a hold is 2 to 6 frames. Robin's note on day 1
  (98% held, a 0.75 s dead stop and 2 s stares) is the failure this replaces.
- **Fixational eye movement.** A staring eye that is perfectly still reads as a glass eye. Real fixation
  drifts slowly and makes tiny jumps (microsaccades). Our eyes drift on the smooth layer and make
  microsaccades on the stepped one, with the big saccades kept for the moments that matter. (This one is
  physiology, not a film quote.)

## Standards

Measured, not judged by eye. `tools/motion/analyse.mjs` reads every part's probes on every frame (the
motion lab's sweep at 60 fps), projects them through the scene's own camera for that door, and scores
these. Distances are pixels at the scene's framing (a 1280 x 800 window). A point "holds" on a frame
when it moves under 0.02 px, or under a quarter of its mean speed over the 9 frames round it (a tip on
twos riding a slowly heaving body still reads as held between its steps). The present phase is scored;
the settle is reported only.

| | Standard | Pass when |
|---|---|---|
| S1 | Held share over every point (holds are accents, not texture) | 20% or less |
| S2 | Smooth points (hold under 10% of frames) | 50% of points or more |
| S4 | Points that hold over 80% of frames | at most 10% |
| S5 | Dead stops: every part still 6+ frames | at most one, 12 to 36 frames |
| S6 | Any other moment with everything still | none longer than 3 frames |
| S7 | Lulls: the whole creature under 10% of its median motion for 0.2 s+ | none outside the dead stop |
| S8 | Longest a whole part holds, dead stop aside | 10 frames |
| S12 | Mass: a travelling lag between the tip and the thick end, either way (screen velocity cross-correlated) | 2+ frames, over the run or in half the moving seconds, on 5 of 7 limbs |
| S14 | Frames where most parts step together | 3 or fewer |
| S15 | Counterpoint: parts overlapping on screen accent one at a time | 75% of accent frames |
| S16 | The front part accents first | in half the overlapping pairs or more |
| S17 | Limbs crossing on screen | 2% of frames or fewer |
| S18 | Limbs kissing edge to edge (within 3 px) | 8% of frames or fewer |
| S19 | Snaps: a part jumps 6x its usual step and 8 px or more | 3 to 10 in the performance |
| J1 | Smooth: roughness of every point at 30 fps (change in step over step), accents left out | median 0.35 or less |
| J2 | Smooth: the roughest points | 90th percentile 0.7 or less |
| J3 | Jitter: a moving point reversing direction from one 30 fps step to the next | median 5% of moving frames or less |
| V1 | Variety: kinds of action across the limbs in each second | mean 3 or more, and 5 of the 6 kinds over the performance |
| V2 | Variety: neighbouring limbs doing the same kind of action at once | 35% of the time both act, or less |
| V3 | Variety: neighbouring limbs moving alike (tip velocity correlation, root frame) | mean 0.2 or less |
| V4 | Curl: range of bend down a limb (1 - chord over length) | 0.25 or more on half the limbs |
| S21 | Contact: the boards and the room are touched | both above 0 |
| S22 | Sound: the horror cues, and snaps are cued within 2 frames | 80% of snaps |
| S23 | Sound: cues in any one second | 8 or fewer |
| G1 | Growth, for a part named or grouped `mass`: its volume (the probes' radii cubed, summed) from the start to 95% of its peak | 3+ surges of different sizes (largest 1.5x the smallest), 2+ stalls of 0.1 s+ between them, 60% of the growth in surges, R² against a straight ramp under 0.98 |

Round 3 (2026-12-05, Robin: *"too jittering right now, looks almost intentionally broken. still needs to
look smooth in terms of 'someone artistic has thought about how best to move this at every 1/30th of a
second'"* and *"more degrees of motion ... tips of arms kinda reaching out, flapping around, some arms
reaching round, others curling"*) retired the checks that rewarded stepping and boil: S3 (stepped points
at least 30%), S9 (hold percentile), S10 and S11 (thin parts step more often and move rougher), S13
(step-onset overlap) and S20 (uneven spacing of stepped points). Held frames and snaps stay, as accents.
J1 to J3 measure smoothness at the 30 fps an animator poses to: positions two frames apart, so a part
on twos counts as smooth when its poses lie on an arc, and frames within 3 of a snap and the dead stop
are left out. V1 to V4 read what each limb (a part with more than three probes) is doing from its own
shape every 6 frames over a 0.2 s window: reach or withdraw (the tip's distance from the root), curl or
uncurl (the bend), sweep (the tip crossing the chord), flap (the tip's sideways motion reversing three
or more times in half a second), or rest. With fewer than three limbs, V1 to V4 read n/a.

How some of these are measured, since the numbers depend on it:

- **Parts and groups.** A part may name a `group` (day 1's eye and lids are one group, `eye`). Parts in
  one group are one organ, so they are never scored as an overlapping pair.
- **Overlap and who leads (S15, S16).** Two parts overlap on a frame when their closest segments come
  within their radii on screen; front and back come from the depth of those closest segments, not the
  parts' mean depth. Only accents on overlap frames count, and a pair counts for S16 only after three
  or more exchanges, since one or two are a coincidence rather than an order. With no such pair, S16
  reads n/a and passes.
- **Joined limbs (S17, S18).** Where two limbs grow from one point (day 3's stalks from the bud, the
  stalks and the stem), the half of each next to the joint is left out: they meet there by construction,
  which is anatomy, not a silhouette fault. Day 3 scores the outer halves of the stalks and the stem's
  first segment only. A bunch leaves the joint together, so past the half each limb's exclusion runs on
  for as long as its next probe is still within kissing distance (3 px, edge to edge) of the other
  limb's stretch no further out along it, up to three quarters of the limb (`bunched()` in
  `analyse.mjs`, added 2026-12-05 for day 3's bouquet). Two limbs that part and come back together are
  still scored where they meet again. On `r3-bouquet` the half rule alone gave S18 11.8%, every kiss
  between the probes at 0.45 to 0.55 of two stalks running out of the bud side by side; with the
  bunch rule it reads 0.0%. It only ever excludes more, so no other day can score worse; `r3-iter-10`
  still scores 25 of 25.
- **Limbs seen end on (S17, S18).** A limb is scored for crossing and kissing only where its scored
  length on screen is at least twice its width. A short stub pointing at the camera reads as a disc,
  not a line, so it has no edge to run alongside another.
- **Parts that are not there yet.** A part whose probes all have a radius under 0.004 on a frame is
  hidden (an eye not yet open, a drip not yet welled up). Hidden frames neither hold nor move, appearing
  is not a step, a hidden part is in no overlapping pair, and a probe's radius is taken where the part
  is thickest, so a part that grows in is measured grown.
- **Lag (S12).** The tip's and the second probe's screen velocities, each smoothed over 9 frames, are
  cross-correlated as vectors over -12 to 12 frames; the best offset is the lag. Positive means the tip
  leads (a yank, a drag, a whip); negative means the base leads (a reach, a bend front running out to the
  tip). Either passes. The same is done a second at a time (60-frame windows, 30 apart, normalised, -8 to
  8 frames) over the seconds where both points move, and a limb also passes when half of those seconds
  show 2 frames or more. A lag of 0 or 1 frame is the limb moving rigidly, all at once, and fails.
- **Parts that ride a turning root (S12, V1, V2, V3).** A part can give its root's frame each frame
  (`frame()` on the part, a quaternion whose +z is the limb's back, the side it curls away from). The sweep
  records it as `rootFrames`, and the analyser then judges the part on its own movement: each probe relative
  to the root, turned into that frame. Without it, five fingers riding a turning palm read as five limbs doing
  the same thing at once with no lag down them, which is the palm moving, not the fingers. In that frame the
  lag (S12) uses 3D velocities scaled to pixels at the root's distance, a sweep towards the back and one away
  from it are two kinds of action (`sweep`, `sweepback`), and V3 correlates the root-relative tip velocities.
  Parts that give no frame are scored as before. Day 7's fingers give the palm's frame (decision D14).
- **Growth (G1).** Only for a horror with a part named or grouped `mass`. The rate is taken over 5
  frames against the mean rate of the whole growth: a surge is 4+ frames over 1.5 times the mean, a
  stall 6+ frames under 0.35 times it, counted only between the first and last surge. An eased ramp
  (one big surge) and a straight ramp both fail; a seeded run of jo-ha-kyū surges with holds between
  passes. The report's `growth` carries the surges, the stalls and the volume every 6 frames.
- **Layers (S2 to S4)** leave out the dead stop and 9 frames either side of it, so the cascade into and
  out of the one stop does not count against the smooth layer.
- **Cues (S22, S23)** leave out `scrape`, which runs every frame a part drags. A snap is cued when a cue
  falls within 2 frames of it.

And, outside the analyser: `node tools/clip.mjs N` and `--wake` at 0 hits, the static form unchanged
(`tools/clip.mjs` compares it), and the look, forms, colours and composition kept.

## The motion lab

https://liminal-advent-calendar.projects.localhost/lab/motion.html?day=1 plays one door's horror on its
own: flat light, a fixed camera at the scene's angle, no post, grain or fog. A frame scrubber, play and
pause, 0.25x to 1x, a frame at a time (comma and full stop), onion skin of 2 or 3 frames, per-part show
and solo, the opening and folded door as guides, and a strip of every part's motion frame by frame (bright
moving, grey held, black everything held, ticks for sound cues). "Watch it in the scene" opens the
calendar on that door.

- `node tools/motion/measure.mjs 1 2 3` takes the cavity, the folded door over the clock and the camera
  from the real scene into `public/lab/days.json`. Run it again if a door's size or the camera changes.
- `node tools/motion/run.mjs DAY NAME` records an iteration in `tools/motion/out/dayNN/NAME/`: the sweep,
  the report against the standards, videos on its own and in the scene at real time and half speed, and
  a frame sheet. `tools/motion/out/dayNN/index.html` shows every iteration side by side. `out/` stays on
  this machine.
- `node tools/motion/analyse.mjs data.json` scores a saved sweep again (after changing a standard).
- A horror shows its parts to the lab with `root.userData.parts`: `[{ name, group, objects, probe(), frame() }]`,
  where `probe()` returns `[x, y, z, radius]` points in horror units for that frame, and `group` and
  `frame()` (the root's frame, `[x, y, z, w]`, above) are optional.

## Rules for a horror

1. **Something is always moving.** Robin, 2026-12-05: *"At the moment too many larger pauses."* The thick
   body drifts and heaves on smooth time while the thin parts move quicker on their own curves, so a
   hold is a few frames, not a second. One dead stop per performance, everything frozen together, is
   the exception, and it is short (0.2 to 0.6 s). See "Standards".
2. **No ease on both ends.** Start at speed or end at speed (`strike`, `lunge`, `snap`, `creep`). One
   part per creature may be smooth, as the contrast.
3. **No anticipation, no overshoot** on the creature. (`kit.ease.outBack` and `outElastic` stay
   banned.) A moving hold is allowed as a micro layer only: 0.5 to 2% of the limb's length, slow and
   seeded per limb (a flap, a breath), so a held pose is alive without the pose itself drifting.
4. **Parts keep different time.** At least two clocks per creature: smooth time, `frames(t, 8 to 12)`, a
   `freeze` clock. Seed per part, so no two limbs yank or breathe together.
5. **Limbs lead from the tip** (`lead`), or yank from outside. Never the natural root-first drag on
   every limb.
   And weight by thickness (`mass`): the thick end is slow, smooth and late; the thin end quick, stepped
   and twitchy, in small increments.
6. **Eyes saccade** (`glance`, or `kit.follow`'s stepped re-aim). No smooth eye glides.
7. **One jo-ha-kyū per performance**: the big move gathers slowly and ends at once.
8. **Make contact.** When a part reaches a wall, the lip, the lamp or the boards it catches (`caught`):
   it stops there for a beat, then slips past. On the boards, call `kit.touch` for as long as it presses
   (`kit.keepOut(v, r, press)` does this for you), and the door gives and springs back. The creature
   never springs; the room does.
9. **The settle** is a withdrawal on `creep` or `steps`, ending exactly on the static form.
10. **Not a jitter.** Held frames and yanks are seeded and sparse: 3 to 10 snaps a performance, each
    one cued (S19, S22). If it reads as noise or shivering, there is too much. A fast move that is not
    meant as an accent is a smear: let it cover the distance over two or three frames along its path
    (day 1's `yankSmear`) so no single frame jumps more than about 8 px.

## Hand-over

- 2026-12-04: `motion.js` first version and `kit.touch` (the horror side) committed. Days 1 to 3 next.
- 2026-12-04: days 1, 2 and 3 reworked to this language; forms, materials and composition unchanged.
  Each exposes `root.userData.probe()` for sampling. Board contact: day 1's hinge arm lies along the
  board face and leans on it (manual `kit.touch`), day 2's mass shoulders into the boards on its surge
  and leans with its breathing, day 3's hinge-side stalks feel sideways inside the box, catch on the
  boards and are dragged across them when the bud lunges (`keepOut` with `press`). All three pass
  `tools/clip.mjs N` and `--wake` with 0 hits and touch 0 times in the static form and while awake.
- Open: contact with the lamp (a part passing the top lip dipping or swinging it) is not in the
  contract; it would be a director-side reaction like the boards. The director should copy `p` in
  its touch handler, since horrors pass scratch vectors.
- 2026-12-05: the motion lab, the standards and the analyser (above). Day 1 from 12 to 24 of 24 (iterations
  in `tools/motion/out/day01/`). What changed: every point of a tentacle is timed by its thickness
  (`mass`, LAG 0.08 s), so the root runs smooth and late and the tip on twos with boil; the crawl is on
  twos for every arm until the dead stop, then each arm on its own grid; the one dead stop (0.3 s at
  2.25 s) cascades tip first and the eye joins it on the body's clock; the eye fixates (drift and
  microsaccades) and its big cuts make the tentacle tips behind it flinch 3 frames later (counterpoint,
  the front part leading); the bulk never flinches. Sound: wet on the reach and the release, a thud on
  board contact, a snap on each yank (0.3 s apart at least), a tick on any jump four times an arm's
  usual step, a creak on the dead stop; small ticks share a budget of one per 10 frames. Each tentacle
  touches the room with its thickness, so a tip brushing the hanging bulb sets it swinging (9 touches
  in `node tools/interiors/contact.mjs 1`, from 0).
- 2026-12-05: day 2 from 17 to 24 of 24 (iterations in `tools/motion/out/day02/`, `iter-18-final` with
  video). What changed: one dead stop (0.33 s at 2.7 s, the mass's thud, a creak on release) in place of
  two; each body ball is timed by its bulk (`mass`, LAG 0.08 s), the thick core smooth and late, the thin
  lip on twos and threes with boil, a second slower heave across it so nothing rests; the drips are in
  front, so they lead: they run on threes and all hitch forward on a shared, uneven beat (0.3 to 0.5 s),
  and four frames after each beat the thin balls behind them shudder and catch up a little of their
  growth (S16 needs the back part's accents sparser than the front's, or ties go the wrong way); a drip
  catches on the sill edge while its trail piles up behind it, then slips over in one frame; the middle
  drip holds, then drops a hand's width in one cut at 3.1 s; the eyes drift and fixate between cuts.
  Sound: wet on each eye opening and each drip or trail slipping over the edge, a snap on the middle
  drop, a thud and a creak on the dead stop, a tick on any big jump of a body ball, a budget of 8 cues
  in a second and one minor cue per 9 frames. The build's random stream is unchanged (new randomness
  comes from `hash`), so the static form is exactly as before. Contact: pipe 25 touches, jars 9.
- 2026-12-05: day 3 from 14 to 24 of 24 (iterations in `tools/motion/out/day03/`, `iter-18-final` with
  video). What changed: each stalk is posed whole twice, once on the body's smooth, late time and once
  on its own grid of twos or threes, and each point is weighted between the two poses by its thickness
  (`mass`), so the bend passes along the stalk in one piece instead of zigzagging; the thin end boils
  and twitches in its own radial plane, so it never twitches across a neighbour. The bud's crawl and
  lunge run as jo-ha-kyu with the crawl carried on under the break, and through the lunge the bud and
  its petals are shot on twos (the inner ring a frame behind the outer) in front of a stem and stalks on
  ones, so the head lurches in held steps while the body pours after it. The petals snap open in
  volleys (the outer ring in two, the inner in one). A silhouette pass measures the stalks as the
  camera sees them (a fixed viewpoint, so the lab and the page agree) and eases apart any two whose
  outlines come within 3.6 px, steeply from the touching point; a push that would make two stalks
  cross is undone. Folded stalks that have not started yet are hidden rather than drawn as stubs.
  Sound: one snap cue per petal volley, a snap for a tip thrown far in one frame and a tick for a
  smaller jump, the same cue within 4 frames counted once, and the scrape (sounded every frame a stalk
  drags) kept out of the budget. The analyser gained the joined-limbs and end-on rules above. Static
  form unchanged (max difference 0), `tools/clip.mjs 3` and `--wake` at 0 hits.
- 2026-12-05, round 3, day 1 in progress (de6769f, `tools/motion/out/day01/iter-24`): 20 of 25 under the
  round 3 standard, from 18. The outer length of each arm is now drawn by integrating its curvature from
  the lip, all on smooth time: a curl rolling in from the tip (the bend growing towards the tip, so it
  coils as a spiral), a slow bend wave from base to tip, a damped flap, a temporary elbow, the tip's own
  clock and a sweep. Each arm keys through reach, curl, flap, hold, uncurl, sweep, withdraw and fetch
  every 0.58 s on a Catmull-Rom spline (neighbours five apart in the order), offset per arm. The crawl
  comes in surges with small slips back, the tip coiled and unrolling as it comes. Radius goes as
  1/sqrt(stretch); the bulk answers the outer length late. Suckers: lathe cups in two alternating rows
  on a paler underside (kit.tube `under`), pulsing out of step on a free arm, flaring then gripping one
  by one from the root as a stretch comes down to the face. kit.tube has `setRadius` and `crease` (skin
  bunching inside a bend). Grid poses, boil and twitch are gone; the dead stop, the lip catch, the
  yanks and the shove are the accents. J1 0.22, J2 0.33, V1 4.6 a second with all six kinds, V3 0.07,
  V4 0.3 to 0.52. Still failing: S15 73%, S17 7% (tentacles 4 and 5, 6 and 7 cross), S19 11 snaps,
  V2 43% (every arm reads as reach through the crawl, and many read as sweep late on), S22 5 of 11
  snaps cued. Next: thin the crawl's shared reach (stagger the starts further, or let some arms hold at
  the lip curling), keep neighbouring tips apart, cue the uncued snaps (tentacle 7 at 1.57 and 1.8 s,
  the arms at 2.7 to 3.45 s), then the root web, Gutfreund's bend-front reach (T 0.8 to 1.6 s, front
  width 0.15 to 0.25) as one move in the repertoire, and the before and after videos. Clip and wake 0
  hits, static pose unchanged (max difference 0).
- 2026-12-05, round 3, day 1 (42c2cad, `iter-29`): 21 of 25. Neighbouring arms are eased apart in the
  face's plane before the tubes are built (`separate`), sweeps lean away from the way an arm curls, and
  yanks are smaller. V2 now passes (sweeps no longer shared). Still failing: S12 (4 of 7 limbs show the
  thick end lagging; the base-to-tip bend wave pulls the other way, which the skill asks for, so S12
  may want rewording to "a travelling lag either way"), S17 3.1% (tentacles 4 and 5, frames 230 to 244,
  not cured by the separation, so look at the inner points or the depth), S19 13 snaps (the five lip
  flops, the jump, the shove and six more), S22 7 of 13 snaps cued. The analyser's report now carries
  `crossPairs`, the frames each pair crosses. Days 2 and 3 are not started under round 3; day 2's brief
  is the skill's "The bubbling mass" (surges and stalls, not a ramp) and a volume-over-time measure
  that fails a straight ramp.
- 2026-12-05, standard (motion): S12 is now "a travelling lag either way". A limb passes with a lag of 2
  frames or more over the run in either direction (positive: the tip leads, as in a yank or drag;
  negative: the base leads, as in a reach's bend front), or when half its moving seconds, taken a second
  at a time, show such a lag. A lag of 0 or 1 frame, the limb moving rigidly, fails. Re-run on the
  latest saved runs: day 17 diver2 now passes S12 (its third limb travels both ways); days 2, 3, 15, 16
  and 21 still pass; days 20 and 22 still fail; day 1 iter-29 now passes (6 of 7). Pull before your next
  lab run.
- 2026-12-05, standard (motion): new check G1 for day 2's bubbling mass (any part named or grouped
  `mass`): the volume must grow in 3+ surges of different sizes with 2+ stalls between, 60% of the
  growth in the surges, and R² against a straight ramp under 0.98. Day 2's iter-18-final fails it (one
  eased surge, R² 0.94); a synthetic four-step staircase passes. Other days are unaffected.
- 2026-12-05, round 3, day 1 (`iter-56`, video beside it): 25 of 25. Crossings gone (S17 0%): `separate`
  now pushes each pair the same way round the eye (A clockwise, B anticlockwise), so a point that
  crosses is pushed back, not through. Snaps down to 10 (S19), 9 cued (S22): the lip flops, the dead
  stop, the jump, the eye's glance and the shove's release, plus one tentacle 4 move at 3.6 s. A jump
  is now measured across the face and heard once, as it starts: a step 5.5 times the arm's usual (a
  jolt: a tick, or wet just over the lip) or a smooth swing past about 11 px a frame (a soft wet
  swish). The flap is slower (1.3 to 2.2 Hz, each arm its own). Arms 2, 4 and 7 wait in the dark
  0.45 s longer and come out by Gutfreund's reach (`reachBend`: rolled up, then a bend that travels
  base to tip, bell-shaped in speed, T 1.2 to 1.6 s, bend width 0.15 to 0.25, per-arm strength), so
  the arms come out in two waves and V2 drops to 35%. A post-jump reach on every arm was tried and
  dropped: unrolling a coil moves the tip at 5 units a second, which added seven snaps and a crossing.
  The web between the roots (`setWebs`): skin from each root to the next, scalloped back between
  them, sagging less as the arms spread; shown only while live, so the static stub is unchanged.
  Margins are thin (S19 at 10, V2 at 35%): re-run the lab after any change to day01.js. Clip and wake
  0 hits, contact errors 0, console clean; wake max difference 9.18e-6, the eye's, as before.
  `tools/motion/run.mjs` takes `MOTION_BASE` to point the lab at another server (a worktree).
- 2026-12-05, standard (motion): "The language in one paragraph" and rules 1, 3 and 10 now say round 3
  in words. Smooth designed curves are the default and held frames are accents; a moving hold is
  allowed as a micro layer of 0.5 to 2% of a limb's length; 3 to 10 snaps a performance, each cued, and
  any other fast move goes as a smear over two or three frames. No check changed.
- 2026-12-05, round 3, day 2 (`tools/motion/out/day02/r3-07`, video beside it): 26 of 26, from 21 of 26
  (`r3-00-before`). G1 passes: 5 surges, 4 stalls, sizes x3.65, 92% of the growth in surges, R² 0.91
  (was 1 surge, 0 stalls, R² 0.94). J1 0.14 (was 0.68), J2 0.28 (was 1.08), S15 82%, S8 8 frames.
  Growth is five pushes (`PUSH`: start, length, share, lobe ball, front shove) on a Beta(3,2) curve,
  so each lands late and stops short, with stalls between; the lip rides a separate front that lurches
  ahead (Beta(2,4)) and the slump after each push lowers and spreads the mass. Tongues creep out of the
  lip, catch on the sill edge and swell there, then break over and run down (a gamma-shaped run, tau
  24 to 29 ms, which is what makes the break a snap); three neck and pinch, the drop falls and the
  thread springs back. Seven snaps, every one cued (wet on the break, snap on the pinch). Bubbles rise
  under the skin, swell as a dome and burst in ragged holes over 3 to 6 frames, leaving a crater (a
  negative ball) that relaxes; big ones slow and rare, small ones quick. Counterpoint came from three
  things: the eyes open in the stalls between pushes, the bubbles that swell during a push sit on the
  calm right-hand balls (the left side shoulders into the folded door and carries the mass's accents),
  and each eye lags the skin under it (`dragOf`, a critically damped look back over half a second,
  so it is still a pure function of the clock). Clip and wake 0 hits, wake max difference 0, contact
  errors 0. Day 2 alone: about 20k tris and 7 draws at most, update mean 0.9 ms, p95 1.2 ms.
- 2026-12-05, round 3, day 2 form rework (`tools/motion/out/day02/r3-17`, video beside it, with
  `before-3-5-7.png` and `after-3-5-7.png`): 26 of 26 kept. G1 5 surges, 4 stalls, x3.32, 96% in
  surges, R² 0.90; S8 7 frames; S15 92%; S19 4 snaps, every one cued. Review asked for weight, a sheet
  down the front, varied drips and bunched eyes. Weight: the field cube moved down (S 1.1, centre y
  -0.8) and the body is low and wide; the lip is a roll hanging just over the sill (five lip balls, a
  fill ball between each pair and a bridge ball from each to the heap, live only), and the slump
  lowers the top and fattens the roll. Sheet: a height-field mesh on the face below (88 x 52 grid, z =
  face + film), cut out by a signed distance (a band under the roll with a lumpy edge, smin'd with
  tapered-capsule fingers), thicker near the roll, with a rim and a gather behind each tip. The band
  creeps out, is caught at the top of doors 18 and 11, gives way with the thud and creeps on. Eight
  fingers: five catch at the door tops, swell, then lurch over (a third of the run in a frame, then a
  gamma run) with their tips drawn into a board seam or the strip between the doors; one is caught
  and never breaks; two wide lobes just seep. Drips: five beads at finger tips, sizes 0.044 to 0.085,
  three just hang and sag, two slide ahead on a lengthening string that necks and snaps (0.17 and 0.36
  long), the bead runs off down the door and the string springs back. Eyes: seven bunched on balls 0
  and 2 at uneven sizes (0.62 to 1.14), half sunk (sink 0.5 to 0.8 eye radii), plus two field-only
  bulges under the skin that roll about (analysed as eyes 8 and 9). Static puddle identical (mass and
  drip balls 0 difference to r3-07), clip and wake 0 hits, contact errors 0. About 21k tris, 8 draws;
  update p95 4.4 ms against 3.1 ms for r3-07 measured under the same machine load (the extra balls and
  the sheet). Open: kit.touch only presses day 2's own boards, so the sheet cannot press doors 18 and 11
  without a change to doors.js; in the front-on lab sheet the fingers late in the run can still read
  as a fairly even row.
- 2026-12-05, round 3, day 3 (`tools/motion/out/day03/r3-iter-10`, video beside it): 25 of 25, from 17 of
  25 (`r3-before`). Rebuilt to the round 3 brief. Each stalk's outer length is drawn by integrating its
  curvature from the bud on smooth time, every point late by its thickness (LAG 0.08 s after the
  freeze, so the dead stop holds whole): a curl rolling in from the tip and split by a per-stalk twist
  between the stalk's own plane and sideways, two bend waves, a damped flap, a temporary elbow and the
  tip's own clock. Each stalk keys through the same eight actions as day 1 on a Catmull-Rom spline,
  neighbours offset, with alternating start delays so they unroll in two waves; hinge-side stalks catch
  on the folded boards and are dragged. A screen-space wedge pass eases each stalk into its own angular
  slice round the bud as the camera sees it (so they fan rather than cross), then `kit.keepOut` runs
  again on the points and on the midpoints between them, since the easing can swing a stalk back into
  the boards and a chord round a board's edge cuts the corner. The roots stay within the analyser's
  joint distance of each other (a ring of 0.02, 0.015 for stalk 1), so stalks are scored as joined at
  the bud; before that they were scored along their whole length and S18 failed at 15%. Petals are
  modelled leaves (midrib, five lateral veins, a keel at the base, cupped and rolled back at the tip),
  one merged mesh per ring, opened on staggered springs with the curl leading the hinge, breathing from
  t = 0 and flinching when the nearest stalk is yanked. The stalks and the stem's thorns are one merged
  mesh; a thorn against the boards folds flat. The eyes are the shared `makeEye` (slit pupil, detail 1
  for stalk 1 with its membrane, 0.5 for the rest). The one tilt (3.3 s) and the wake are as before.
  Numbers: J1 0.23, J2 0.4, J3 2.1%, S18 4.9%, S19 5 snaps, S22 4 of 5 cued, V1 5.4 a second with six
  kinds, V2 33% (margin thin: re-run after any change), V3 0.05. Clip and wake 0 hits, wake max
  difference 1.25e-6, contact errors 0 (picture 23, chair 16 answered). Day 3 alone: 27 draws and about
  71k tris open; no allocation in update. `safeProbe` in day03 covers `rr` being undefined in eye.js's
  lids probe at 864b9a7 (fixed in the eye agent's working copy); it can go once that lands.
- 2026-12-05, round 3, day 3 bouquet (`tools/motion/out/day03/r3-bouquet`, video beside it): 25 of 25.
  The radial starburst of `r3-iter-10` read as a molecule model, so the stalks are placed as a bouquet
  sits in a hand. A role table in day03.js gives each stalk an angle round the view axis, a lean off it
  towards the viewer, a length, a droop and how far it sways: five lean up and out to the upper right
  in a loose sheaf (one of them, 1.1 long, the reacher), two short ones stay low in the cup, two droop
  over the sill, the bud's own eye stays central, and the hinge-side stalk catches on the folded door
  as before. The lean is set in the viewer's frame, so the stalks overlap in depth rather than spreading
  across the screen, and the screen-space wedge pass is gone. Stalks are thicker at the base and taper,
  with a gentle S (a cosine curvature term in a per-stalk plane), and swell into a socket under the
  eye, which sits 0.72 of its radius into it; the head faces along the stalk's last quarter, not its
  last step. Stalks whose eyes end up side by side come out most of a second apart (a fixed delay table,
  first wave from 1.9 s after the lunge's thud), neighbours curl their tips in opposite planes, a stalk
  still folded in the bud rides with it instead of lagging, and the yank is across the line of sight
  with most of it in the first two frames. A head flung round in one frame now cues a snap or tick.
  The analyser's joined-limbs rule was extended for bunches (above); without it S18 is 11.8%. Numbers:
  S15 77%, S16 11 of 17, S17 0.0%, S18 0.0%, S19 4 snaps, S22 4 of 4 cued, J1 0.19, J3 2.5%, V1 5.2 a
  second with six kinds, V2 15%, V3 0.09. Clip and wake 0 hits, wake max difference 1.17e-6, contact
  errors 0 (picture 23, chair 12 answered). Mesh structure unchanged from `r3-iter-10` (same tube and
  eye counts); whole calendar on `?reset&all&day=3` p95 10.2 ms. `safeProbe` is gone (eye.js 99b1f2b).
  Open: the hinge stalk reaches left over door 24's frame and one drooper hangs over door 2; that is
  the intended one or two.
- 2026-12-05, day 1 wall (`tools/motion/out/day01/wall-final`): 25 of 25. Robin (voice note
  2026-12-05-135059) saw the knot pressing into the back wall and asked for it to smash through, holes
  in the plaster crumbling down, the smoothness kept. Three break-throughs, each a fixed time: a tip at
  0.95 s (small, high right), the lunge at the dead stop (`HOLD_AT`, upper left) and the top of the
  shove (`SHOVE_AT + 0.9`, lower right, the largest). Each pushes the bulk back a couple of centimetres
  into the wall (`slamAt`, eased in over 0.3 s, held, let go after the hold, 0 at static), cracks run out
  ahead of it, the hole opens half in three frames and the rest over 0.4 s, and plaster falls: 28 tile
  shards that sink into the water, flakes and grit that float, one instanced mesh each, every piece's
  flight and rest a function of its seed and t, so a scrub or replay lands the same. The holes are a
  shader mask on the back wall (`spec.damage` in interiors.js, `kit.interior.damage.set`): ragged rim,
  tiles knocked off round it, lath slats with parallax, a dark cavity. Damage is a pure function of t
  (Infinity at static), so the static pose shows all three holes and the debris at rest. Sound: a thud at
  the first break (the other two already had one), a new `'crumble'` cue (grit sample) 80 ms after each,
  and a shard landing touches the water. A break's thud covers any snap cue in the next 0.1 s, which
  keeps S23 at 8. Numbers: S19 10 snaps, S22 9 of 10, S23 8, S5 19 frames at 2.25 s, J1 0.25, J2 0.38,
  V2 34% (all as `iter-57-final` bar V2 35%). Clip and wake 0 hits, wake max difference 9.05e-6, contact
  errors 0. Cost: +4 draws and +4k tris with door 1 open; day 1 update p95 1.3 to 1.8 ms against 1.6 to
  1.7 ms before, under a machine load of about 7 (the 0.1 ms timer cannot split them).
- 2026-12-05, day 1 round 5 (`tools/motion/out/day01/r5-i`): 25 of 25. The wall is whole again. Robin
  (typed): *"remove the holes in the background ... make sure the eyeball is kind of just floating in front
  of the wall so it doesn't clip the wall and the tentacles come out from behind the eyeball"*. The eye
  sits 0.2 in front of the back wall and the seven arms are rooted on a ring of radius 0.09, 0.07 behind
  the eye; the three pushes back stay (`PUSHES`, `slamAt`) but stop short of the wall. No damage, debris
  or crumble. Shorter holds (Robin: fewer, shorter pauses): `HOLD_FOR` 0.32 (was 0.4), `SHOVE_HOLD` 1.04,
  `AWAY` 0.35, `GLANCE` 0.4, the lip catch 0.05, the eye held half open 0.29 s (was 0.62). The eye follows
  the pointer through the performance (`s.pointerNow`), a stepped re-aim every 0.28 to 0.58 s, layered on
  its own gaze and damped during the look away. Without the wall's sounds two snaps went uncued, so the
  arms now make a soft wet as a length of them flops forward over the lip (one every third of a second
  between all of them, clear of the jolts) and a swing counts as a swish from 0.046 a frame (was 0.052).
  Numbers: S5 14 frames at 2.25 s, S7 none, S19 9 snaps, S22 8 of 9, S23 8, J1 0.27, V2 27%. Clip and
  wake 0 hits, wake max difference 9.15e-6; no arm crosses the tank's glass (minimum clearance 0.065).
  Replay starts at 1.1 s (`replayFrom`) and the frame-to-frame change ramps from 0 (2.1, 5.5, 6.1 ...),
  where it jumped 65.7 before.
- 2026-12-05: day 4 rebuilt as the present (liminal-advent-calendar#41), 22 of 25 (iterations in
  `tools/motion/out/day04/`, `r6-final` with video, `r6-neigh` the scene with doors 11, 22 and 1 open). A
  present (red paper, a flat gold ribbon round it both ways, a bow of two loops on the lid) punches out of a
  cracked hole in the back wall (the interior's `damage`), dashes forward and stops dead with a thud; the
  ribbon unties and slides to the floor; the lid pops and the walls fold down in a crown of eyes on smooth
  time (no held 12 fps fold, which broke J1 to J3); five tendrils grow out, each lagging along its length
  (`M.lead`, 0.13 s, the tip leading on even ones and the root on odd), with a travelling wave, yanks and a
  hook that turns, and snake over the face or into an open neighbour (`kit.neighbours`, `keepOut` with
  `through`), tapping on shut boards. The settle draws them back in five held steps. Sound: a crumble as the
  wall breaks, a scrape and a thud on the dash, a snap as the bow pulls and as the ribbon slips, a snap on
  the lid and a thud as the walls drop, a creak as the crown starts to fold, a wet on any frame where a
  tip's step jumps past 4x the last one (every snap is heard, S22 7 of 7), ticks yielding to wets within
  0.2 s (S23 at 8). Open: S16 (6 of 17), S17 (5.3%, the right tendril crosses the cord of flesh for 14 frames
  from frame 214) and S18 (16%); left as they are to ship.
- 2026-12-05, day 1 round 6 (`tools/motion/out/day01/r6-l`): 25 of 25. Robin (voice note 152844): *"the
  tentacles are clipping the eye as well"*. Every arm point is kept outside the eye and its lids (0.19 from
  the eye's centre at full size, measured, times its scale) by its own thickness plus 0.012, pushed out
  sideways at its own depth (`clearEye`, in the performance, the replay, the wake and the static coil), and
  the roots sit on a ring of 0.13 at 0.045 in front of the back wall, where the eye hides them. Minimum
  clearance over the performance, a wake and a replay: 0.012, nothing inside (it was -0.10, through the
  eye). Arm points and the webs between them stop at the wall when the pushes drive the roots back. Sound
  rebalanced for the new roots: a jolt counts from 5 times the arm's usual step (was 5.5), knocks may come
  2.5 frames apart (was 4), a swish waits 0.1 s after a knock, and the flops over the lip come at most every
  half second, 0.3 s clear of a knock. Numbers: S5 14 frames at 2.25 s, S19 9 snaps, S22 8 of 9, S23 8,
  J1 0.28, J2 0.41, V2 33%. Clip and wake 0 hits, wake max difference 9.15e-6; replay ramps from 0.
  The tank stands 0.3 m back from the tray's front (`inset`), behind the folded door, and its water is
  lit: a paler green-teal body, a bright meniscus, a lit band under it and moving caustics on the face and
  the surface (Robin: *"the water there needs to look like it fills the whole place ... it's just too
  dark"*, and *"it needs to be behind the door"*). No arm crosses the glass (minimum clearance 0.043).
