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

Stillness and sudden, wrong motion working against each other. A part either creeps at an even,
inanimate speed with no wind-up, or holds dead still, or changes speed and direction at once and stops
without slowing down. The parts of one creature keep different time: the body drifts smoothly while a
limb is on held frames, or is yanked by something that is not the body. Limbs lead from the tip, as if
pulled. Eyes jump and fixate. Nothing springs or settles the way physics would, except the door it
pushes against, which gives and springs back, so the creature is the wrong thing in a room that obeys
the rules.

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
| `hash(a, b)` | 0..1 | the seeded hash behind them |

## Rules for a horror

1. **Hold more than you move.** At any moment most parts are dead still or creeping. A move is an event.
2. **No ease on both ends.** Start at speed or end at speed (`strike`, `lunge`, `snap`, `creep`). One
   part per creature may be smooth, as the contrast.
3. **No anticipation, no overshoot, no moving hold** on the creature. (`kit.ease.outBack` and
   `outElastic` stay banned.)
4. **Parts keep different time.** At least two clocks per creature: smooth time, `frames(t, 8 to 12)`, a
   `freeze` clock. Seed per part, so no two limbs yank or breathe together.
5. **Limbs lead from the tip** (`lead`), or yank from outside. Never the natural root-first drag on
   every limb.
6. **Eyes saccade** (`glance`, or `kit.follow`'s stepped re-aim). No smooth eye glides.
7. **One jo-ha-kyū per performance**: the big move gathers slowly and ends at once.
8. **Make contact.** When a part reaches a wall, the lip, the lamp or the boards it catches (`caught`):
   it stops there for a beat, then slips past. On the boards, call `kit.touch` for as long as it presses
   (`kit.keepOut(v, r, press)` does this for you), and the door gives and springs back. The creature
   never springs; the room does.
9. **The settle** is a withdrawal on `creep` or `steps`, ending exactly on the static form.
10. **Not a jitter.** Held frames and yanks are seeded and sparse. If it reads as noise or shivering,
    there is too much.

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
