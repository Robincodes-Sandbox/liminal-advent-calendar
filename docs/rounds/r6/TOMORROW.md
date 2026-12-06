# Tomorrow, 6 December 2026: rebuild, don't patch

Robin, 5 Dec 23:4x, pausing round 6: "I think you've missed quite a few things. I think you might be getting stuck in
terms of what's already there ... tomorrow let's start some of them again ... learn from what you've done already and
then rebuild them based on your understanding of what needs to be in place for each [day]."

## How to start
1. Read Robin's two notes in full, frames included: ~/Notes/voice/2026-12-05-223307 (days 1-12, 9 min) and
   ~/Notes/voice/2026-12-05-233423 (follow-up, 4 min). Then the round 6 hand-overs: /tmp/liminal-r6/r6-a.md to r6-d.md
   (what each agent learned, what it would rebuild).
2. For each day, write down what has to be in place (his requests, point by point) and compare it with what is on
   screen now. Where the current build is a patch on an old idea, rebuild that day from that list rather than adjust
   it. Keep what worked; the hand-overs say what that was.
3. Check each request off against the frames he recorded, not against the agent's own summary. Round 6 reported
   things "done" that he then found missing.

## Open at the pause
- Day 9 hangs and crashes his browser (Chrome, desktop). Fix first.
- Day 2 and 3: movement more realistic, less random, more of it. Day 3 flower: looking around, much more luminous,
  pollen, harder opening, branchlets, more petals, green fog room (round 6 day 3 never landed).
- Day 4 present: grows 3x, unfolds wrongly, grappling feelers, ribbon. Not landed.
- Day 8: hazier background, green turbulent clouds; the eel doesn't read clearly.
- Day 10: no background, waves going into the distance, turbulent racing sea; crashing-wave sound, ominous sound as
  they swim; "that tail" out of the top.
- Day 12: fungus forest inside, more detail. Not landed.
- Load time: sometimes slow to start.
- Day 1 background clipping: accepted by Robin, leave it.

## Day 9 crash, what r6-d found before the pause
Not reproduced headless (three runs, one 1.1-1.3 s stall each; day 10 stalls similarly). Prime suspect: day 9 adds a
shadow-casting PointLight at open (b8c7da8). In three.js WebGPU a new light rebuilds every material's pipeline, with
cube-shadow sampling, across all open doors at once. Fix to try first: no light added at run time (fake the purple
wash with emissive + the dim hook, or one shared shadowless light created at startup and driven via userData). Prove it
with repeated probe runs (/tmp/r6-d-wt/tools/r6d-crash-tmp.mjs, uncommitted) and a headed Chrome on the Caddy URL.

## r6-c at the pause
- Day 12 fungus forest is on branch origin/r6-c (a23b5cf) only, unchecked: rebase, run clip/wake/motion, then land
  (or rebuild, if it doesn't meet the list).
- Days 7 and 13 fail some motion standards by design (crossing sub-fingers, fast spin). Robin to decide: measure only
  the hand's five main fingers, and move day 13's spin into the shader.
- Suggested shared helper in interiors.js for the window/ground/depth rows the desert and fungus spaces copy.
- CopyExternalImageToTexture warning appears on day 7 too; source untraced.

## r6-a at the pause
- Day 3 is on branch origin/r6-a (de1941b) only: green fog room, 8+6 petals turning at rest, pollen puff, six
  branchlets, rim glow, eyes looking round together, springy flinches. Motion 22/25 (S17 6.7%, J1 0.38, S22 4/9);
  clip not re-run. Robin's 23:34 note wants more looking around, more glow, more realistic and less random.
- Rebuild suggestion for days 2 and 3: drive the bud, heads and eyes from one short written list of where they look
  and when, one spring per part, with the sounds keyed off the same list, instead of stacking random layers
  (day03.js is past 1000 lines and the motion check fights each new layer).
- Robin to decide: shadows lag a frame on phones (a76409c). Real phone speed fix is merging each horror's meshes.
- Not measured: cold load time, a real phone.

## r6-b at the pause
- Day 4 is on branch origin/r6-b (039ff6d) only: flies out, 3x, five jerky unfolds, 14 feelers in three volleys,
  ribbon unties and reties, hovers and turns. Fails clip (112 frames, hooks through the calendar front, floor and
  neighbouring boards) and 15 motion standards. Cause: at 3x the box exceeds its allowed space and the push-back code
  shoves it 0.1-0.3 at a time. Rebuild suggestion: open at 1.6-2x or fold along a path that stays inside; feelers as
  slow-swaying limbs while they hold, not a fast whip.
- Days 5 and 6 are on master with every check run.

## The thread through all four hand-overs
Several of Robin's asks were cut down by the ±1.5 space each horror is allowed: the present at 3x, the butterfly
circle at 1.75x instead of 2x, the day 5 flower stopping at ±1.47, the day 8 eel rearing out of the frame. He keeps
asking for things to burst out further than the box lets them. Decide with him first thing whether a horror may
leave its space (and how far) before rebuilding those days, or the rebuild hits the same wall.
