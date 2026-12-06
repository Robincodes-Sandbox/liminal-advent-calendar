/* Robin's decisions, one key each, every one revertible on its own. docs/entities/DECISIONS.md has the
 * questions and why; docs/ENTITY-SYSTEM.md, "Decisions", has the method.
 *
 * Each key holds the option in force: 'chosen' (what was decided) or 'alt' (the alternative, which is
 * built and kept working behind the key). Flipping a key here restores the other option and nothing else
 * changes. For testing, the URL overrides any key without an edit: ?decide=D8:alt, several as
 * ?decide=D8:alt,D11:alt (':chosen' forces the decided option back). Keys that run per day are written
 * with the day, D5.14.
 *
 * An entity reads a decision from here only, never by testing the day or hard-coding the outcome:
 *
 *   import { decide, chosen } from '../entities/decisions.js';
 *   if (chosen('D8')) scale *= stage.fitView(p, radius);   // or: decide('D8') === 'alt'
 *
 * A key lands with its implementation in its own commit, "Decision Dn: ...", so `git revert` takes back
 * that one decision as well.
 */

export const DECISIONS = {
  // the static key set: { key: { day, value, chosen: what 'chosen' does, alt: what 'alt' does } }
  D1: { day: 10, value: 'chosen',
    chosen: 'a tail rises out of the top of the calendar, lifts towards the viewer and slaps the face in spray',
    alt: 'no tail: the slam and the spray come from the foot of the falls' },
  D3: { day: 9, value: 'chosen',
    chosen: 'the bell\'s light faked: the dim hook, emissive bell and rings, a purple wash and a soft shadow on the face; no light',
    alt: 'one shared shadowless lamp made at startup (main.js) borrowed through root.userData.glow, moved and coloured purple' },
  D4: { day: 4, value: 'chosen',
    chosen: '3x the whole way: out of its room and floating in front of the calendar, the present and its open crown at three times its size',
    alt: '3x while closed, then 1.8x once the crown opens, so the crown reads smaller and further from the frame' },
  D8: { day: 'all', value: 'chosen',
    chosen: 'out of the room on a narrow screen, scaled to keep the whole entity in the viewport (stage.fitView)',
    alt: 'the desktop size and placing, free to leave the frame' },
  D9: { day: 7, value: 'chosen',
    chosen: 'the motion checks measure the five main fingers, the forearm and the carpus; the grown fingers are exempt (root.userData.exempt) and checked for crossing by tools/chains.mjs',
    alt: 'every finger measured: each grown finger is a part of its own in the motion checks' },
  D11: { day: 2, value: 'chosen',
    chosen: 'day 2 frozen as the bar, as Robin approved it on 6 Dec',
    alt: "his 233423 asks: a written look script for the eyes (more looking around, less random) and the jelly glowing from within (more luminous)" },
  D14: { day: 7, value: 'chosen',
    chosen: "the five main fingers are scored as one organ for overlap, crossing and kissing (group 'fingers', as day 3's petals are 'petals'): a hand's fingers lie over each other on screen whenever it curls or is seen from the side; the forearm and carpus are still scored against every finger, and tools/chains.mjs still checks that no finger passes through another in 3D. Each finger gives the palm's frame (part.frame), so its follow-through and variety (S12, V2, V3) are judged on its own bending, not on the palm's turning that all five ride",
    alt: 'every pair of main fingers scored on screen as separate limbs, and their follow-through and variety judged in world space' },
  D13: { day: 3, value: 'chosen',
    chosen: "his 112246 ask: the stalks never pass through each other, they curve round each other (makeChains)",
    alt: 'day 3 as Robin approved it on 6 Dec: where two stalks\' paths meet they pass through each other' },
  D16: { day: 9, value: 'chosen',
    chosen: "the jellyfish's four oral arms hang inside its curtain of fronds and are measured with it as one hanging mass (motion group 'tendrils')",
    alt: 'the oral arms measured as limbs of their own (group \'arms\'): seen from the front they cross the fronds hanging in front of them' },
  D15: { day: 9, value: 'chosen',
    chosen: "the fronds and arms hang from the bell: each lurch carries them and they stream back together until they settle. That wake is declared, and counterpoint and neighbour variety are measured over the rest of the performance",
    alt: 'every frame measured, the wake included: the fronds read as moving alike and in step with the bell, as their attachment makes them' },
  D17: { day: 11, value: 'chosen',
    chosen: "each of the shell's seven arms gives the shell's frame (part.frame), so its follow-through (S12) and variety (V2, V3) are judged on its own bending, not on the shell's travel that all seven ride, as day 7's fingers are judged in the palm's frame (D14)",
    alt: 'the arms judged on screen: the shell carries their roots 2.0 to 2.6 px a frame against their own 0.7 to 1.5 at the tip, so tip and thick end move in step and the lag reads 0 on every arm' },
  D18: { day: 11, value: 'chosen',
    chosen: 'the arms take half the lag of the shell\'s lurches (CARRY 0.5): smooth, and counterpoint (S15) reads 73% against 75%, the arms and eye accenting with the shell that carries them',
    alt: 'the arms take three quarters (CARRY 0.75): S15 passes at 76%, but the arms whip, roughness J1 0.38, crossing S17 4.3%, V3 0.23, and snaps go uncued (S22)' },
  D19: { day: 3, value: 'chosen',
    chosen: "while the stalks wrap round each other (D13), the eleven stalks and their eyes are scored as one organ for overlap, crossing and kissing (group 'stalks', as day 7's fingers are 'fingers'): a stalk that curves round another lies across it on screen; the stem is still scored against every stalk, and tools/chains.mjs still checks that no stalk or eye passes through another in 3D. Each stalk gives the bud's turn (part.frame), so its follow-through and variety (S12, V2, V3) are judged on its own bending, not on the head's jerks that all eleven ride. Two stalks pressed together push each other, so the contact is declared (root.userData.contact, band = the solver's margin) and a variety (V2) sample where the two are touching is not scored",
    alt: 'every pair of stalks scored on screen as separate limbs, and their follow-through and variety judged in world space' },
  D20: { day: 8, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): an aurora borealis in the sky beyond the box over a flowing fog bank; far off, vast tentacles rise out of the fog, hook a tower and smash its top to pieces; near, three tentacles reach out of the window, one hooking over the top of the frame, one gripping the face, one knocking on the folded door. No eyes',
    alt: 'day 8 as landed before: the long one, the eel on the lake of the glowing cavern' },
  D21: { day: 5, value: 'chosen',
    chosen: 'no eye in the maw-flower: a swirling disc across its throat, bone on ink, arms winding in over arms winding the other way, on the eye\'s old times (Robin, 6 Dec)',
    alt: 'the slit-pupilled eye at the centre of the mouth, as landed on 6 Dec: it darts ahead of the mouth, pinches on the viewer and blinks in the gulp' },
  D22: { day: 12, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "change the room of 12 and make that a forest or a dark wood, a dark sort of damp wood ... lots of tree trunks in the distance and just a bright white light ... god shafts shining through ... small kind of god shafts shining out the window": a space beyond the door (BEYOND wood), six rows of trunks on wet black ground fading into fog, one white light far back with shafts through the gaps, and six faint beams fanning out of the window over the face; day 12 alone has them',
    alt: 'the papered room as landed before, with the chair and the bulb' },
  D23: { day: 6, value: 'chosen',
    chosen: 'a tall thin white figure floats in the middle of the ring, feeding on the moths: they crawl up its arms to its chest and its glow steps up, it lifts its arms and the swarm closes in, everything stops dead; it drifts back into the box and the moths close over it in a cocoon, which is the static form',
    alt: 'no figure: the moths circle, come back in and swirl, and hang mid-swirl in the box (as landed on 5 Dec)' },
  D30: { day: 10, value: 'chosen',
    chosen: 'Robin, 2026-12-06: "10 at the bottom all you should see is choppy ocean, should be a broken looking haunted galleon that moves forward, sticking prow and front of hull out of window. light screaming and drowning sounds": a choppy sea in the room and the cavity, a broken galleon that comes forward and pushes its prow out of the window, and distant drowning voices under the creaks',
    alt: 'day 10 as landed before: the calm sea, the tide over the lip and the falls, D1\'s tail and its own alt beneath it, the ooze sounds' },
  D31: { day: 10, value: 'chosen',
    chosen: "while the galleon is day 10 (D30), its five lines and two sail rags give the ship's frame (part.frame), so their follow-through and variety (S12, V1, V3) are judged on their own swinging, not on the ship's turning that all seven ride (as D17 for day 11's arms); and they hang from the ship and have no motion of their own while it lurches, so a wake is declared over its three lurches (the turn and the slam, 0.3 to 1.95 s; the lunge and the thud, 2.4 to 3.2 s; the roll's snap, 4.35 to 4.9 s; 3.0 s in all, as D15 for day 9), and counterpoint and neighbour variety (S15, V2, V3) are measured over the rest of the performance",
    alt: "the lines and rags judged on screen, every frame: they read as moving with the ship that carries them; 21 of 25, counterpoint (S15) 59% against 75%, neighbour variety (V2) 57% against 35%, 4 kinds of action against 5 (V1), follow-through (S12) on 3 limbs of 7" },
  D40: { day: 3, value: 'chosen',
    chosen: 'Robin, voice note 2026-12-06-162956: "get rid of the eyes actually, just make them kind of thin tentacles and pointy ends ... lots of variety in length and how they kind of flap around ... a few glowing lights on the end that kind of pulse": no eye anywhere, eleven thin tentacles tapering to a point, 0.26 to 1.45 long, each with its own stiffness, swing and lash, four with a small light on the point pulsing on its own clock (emissive, no light)',
    alt: 'day 3 as landed before: eleven green stalks each ending in an eye, the bud\'s own eye in its mouth' },
  D41: { day: 9, value: 'chosen',
    chosen: 'Robin, voice note 2026-12-06-162956: "it grows too much. Make it half size. It also jerks at some point ... get rid of the eyes. Have a lot more tentacles ... blowing in a breeze ... something floating in the core of it ... a spiky object that\'s rotating through ... the tendrils need to be blown realistically in the wind. They\'re really, really fine": half the peak size; the tie catches the bell over a sixth of a second, crown forward and back, where it used to snap it through a 27 degree roll between two frames; no eyes; 44 hair-fine fronds blown by one gusting wind that travels across them, each also pushed and turned by eddies of its own; a slowly tumbling knot of glowing spines inside the gas; each stroke gathers speed over its squeeze rather than leaving at full speed on its first frame',
    alt: 'day 9 as landed before: the bell grows to about two and a half doors across, eight rim eyes, sixteen fronds swaying underwater, and the yank that tilts it sideways in one frame and holds' },
  D50: { day: 'all', value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "all the backgrounds move in parallax at the same rate ... make it so that the parallax is different in each one": each space beyond a door has its own lag, its own turn towards the viewer and its own depth of layers (LEAN in calendar/interiors.js)',
    alt: 'every space turns to face the viewer in the same six seconds, all the way, with its layers as first drawn' },
  D51: { day: 'all', value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "the colours and texture on it flash and flicker a lot" (day 11). Below the high tier the shadow maps were redrawn every other frame, so a thing drawing back from the light stood in its own shadow of the frame before and went dark on alternate frames. While a door is presenting or awake the maps are redrawn every frame; the split stays for a calendar at rest',
    alt: 'the key light\'s and the beam\'s shadow maps take turns below the high tier at all times: one shadow pass fewer on those frames (the saving is not measured yet, #108), and anything that draws back from the light flickers' },
  D52: { day: 11, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "I don\'t think it\'s right in the centre there, it kind of ends up to the right". The calendar stands turned, so a thing deep in the room is seen about 0.2 to the right of where it sits: the shell rests at x -0.14, the middle of the opening as seen',
    alt: 'the shell rests at x 0.06, which is seen half way to the right edge of the opening with its rim behind the frame' },
  D53: { day: 11, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "11 glitches a lot. I think it\'s not moving very smoothly". The ribs sit about 15 degrees apart and the fastest rolls stepped 17 to 51 degrees in a frame, so the ribs strobed. Every roll eases in and out, the knocks roll less than half as far, the spin out takes 0.44 s, the shy duck eases over 0.26 s, and it rolls home the short way, arriving a tenth to the right of where it rests and settling across: no frame turns more than 7 degrees (was up to 51), 24 of 25 as before (S15 69%, was 73%)',
    alt: 'the knocks roll up to 1.9 rad in a tenth of a second, the spin out snaps back in 0.05 s, and the duck is a 0.2 s lunge, and it turns once and a quarter on the way home in 0.46 s' },
  D67: { day: 6, value: 'chosen',
    chosen: 'Robin, voice note 2026-12-06-190128, on the figure in day 6: "not so thin", "It looks a little bit too thin there", "He doesn\'t look like he\'s connected upright right now. It\'s like the gaps between some of these things": one body with volume, a torso with a chest, a waist and hips, a round head over the neck, arms and legs thick at the root and rounded at the ends, each part rooted inside the one it hangs from so no pose opens a gap',
    alt: 'the thin figure as landed on 6 Dec (D23): jointed rods 0.004 to 0.02 thick, the arms and legs starting beside the spine rather than inside it, flat-ended where they meet' },
  D68: { day: 6, value: 'chosen',
    chosen: 'Robin, voice note 2026-12-06-190128: "more like a little guy just sort of hanging there, just sort of limply hanging in", "sort of suspended in space", "moving a bit more realistically", "There he looks a bit straight": the figure hangs from its upper back as if on a line, head dropped forward, shoulders slack, arms and legs hanging with soft bends; its body swings like a pendulum as it drifts and every limb and the head lag on their own springs, the far ends slower. Seen from the front: the head lolls to one side, the body lists a little while the legs hang plumb, the knees bend unevenly with the shins slanting in and the toes turned in, and at the lift the arms are drawn up by the wrists with the elbows sagging. The feeding and the lift are kept, played limp',
    alt: 'upright as landed on 6 Dec (D23): head up, arms held out from the body, straight legs, the arms moved by sharp yanks' },
  D69: { day: 6, value: 'chosen',
    chosen: 'Robin, voice note 2026-12-06-190128: "A bit bigger as well, it can be a bit bigger than two kind of zones out in space": once out of the box the figure grows to about 1.45 times its 6 Dec size and hangs further out in front, 0.72 from the face (was 0.56); it is back to its old size in the cocoon, so the static form is unchanged',
    alt: 'the size and place as landed on 6 Dec (D23): about 0.6 tall, 0.56 in front of the face' },
  D70: { day: 6, value: 'chosen',
    chosen: 'Robin, voice note 2026-12-06-190128: "a little figure of height, sort of suspended in space, really going quite bright" (the coordinator reads "of height" as "of light"): the figure glows all over, not only at the rim, whiter and brighter while it is out, with a stronger halo; capped short of blowing out at the lift so its outline holds; no light is added',
    alt: 'the rim glow as landed on 6 Dec (D23): pale grey with a violet rim and a faint halo' },
};

const override = (() => {
  const o = {};
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('decide') : null;
  if (!q) return o;
  for (const part of q.split(',')) {
    const [k, v] = part.split(':').map((s) => s.trim());
    if (k && (v === 'alt' || v === 'chosen')) o[k] = v;
    else if (k) console.warn(`decisions: ?decide=${part} ignored; write ${k}:alt or ${k}:chosen`);
  }
  return o;
})();

/** The option in force for a key, 'chosen' or 'alt'. A per-day key (D5.14) falls back to its family (D5). */
export function decide(key) {
  if (override[key]) return override[key];
  if (DECISIONS[key]) return DECISIONS[key].value;
  const fam = key.split('.')[0];
  if (fam !== key) { if (override[fam]) return override[fam]; if (DECISIONS[fam]) return DECISIONS[fam].value; }
  throw new Error(`decisions: no key "${key}"; there are ${Object.keys(DECISIONS).join(', ') || 'none yet'}`);
}

/** True when the decided option is in force. */
export const chosen = (key) => decide(key) === 'chosen';

/** Every key with the option in force, for the lab and the reports. */
export const inForce = () => Object.fromEntries(Object.keys(DECISIONS).map((k) => [k, decide(k)]));
