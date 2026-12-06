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
  D66: { day: 7, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "We\'ll have the skeleton hand coming out of the hole on the wall as well, same sort of hole that the little present comes out of." "It doesn\'t need to burst through it, it just needs to have a hole where the arms stop and show." A hole stands broken in the back wall where the forearm starts, there from the first frame, and the two bones run back into it; the room\'s picture hangs a little higher, clear of it',
    alt: 'no hole: the forearm starts in the air a hand\'s width in front of the back wall and the picture hangs where it did, as on 6 Dec' },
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
  D78: { day: 5, value: 'chosen',
    chosen: 'coordinator, 6 Dec (appearance pass, not Robin\'s words): the petals have a surface: a pale wet throat at the mouth blotched dark, a midrib and side veins, a darkening tip, a duller back with pale ribs, and the pulse running out along the veins',
    alt: 'the petals as landed before: one flat dark red, with the pulse as a bright band across each' },
  D79: { day: 'all', value: 'chosen',
    chosen: 'opening or replaying a door freezes whichever entity is still performing: it goes from where it is to its grey static form in 0.2 s (Robin, 6 Dec, note 214832: "make the previous one reset to static within like 200 milliseconds, like a fast freezing")',
    alt: 'as before: an entity that is performing carries on to the end of its performance when another door is opened' },
  D90: { day: 'all', value: 'chosen',
    chosen: 'each entity on days 1 to 13 has its own motif, one instrument and one idea a day, its notes placed on the entity\'s cues as they fire and on its start and settle, so the music moves when it moves (Robin, 6 Dec, note 214832: "Try and have some interesting kind of motifs for each one that can play as they do their thing. Try and do it in time as well")',
    alt: 'the motifs as on master: two recorded loops drifting in when a door opens and lingering 24 s after it settles, not in time with anything' },
  D91: { day: 6, value: 'chosen',
    chosen: 'the figure wails: a long wordless cry, falling, from the moment it lifts its arms (the day\'s first snap cue, the release cue if that is missed) through the letting go (Robin, 6 Dec, note 214832: "Make him wail or something, give him a wail")',
    alt: 'no wail: the moths\' flute alone' },
  D92: { day: 13, value: 'chosen',
    chosen: 'the wheels\' harp is warped (each note slides off its pitch and has a second a little sharp behind it) and an off-key choir sings behind it through a soft distortion, swelling on the creaks and the drop (Robin, 6 Dec, note 214832: "almost like an angelic harp but it sounds really really warm ... a sort of choir in the background but it sounds very distorted or off key")',
    alt: 'the harp in tune, no choir' },
  D21: { day: 5, value: 'chosen',
    chosen: 'no eye in the maw-flower: a swirling disc across its throat, bone on ink, arms winding in over arms winding the other way, on the eye\'s old times (Robin, 6 Dec)',
    alt: 'the slit-pupilled eye at the centre of the mouth, as landed on 6 Dec: it darts ahead of the mouth, pinches on the viewer and blinks in the gulp' },
  D22: { day: 12, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "change the room of 12 and make that a forest or a dark wood, a dark sort of damp wood ... lots of tree trunks in the distance and just a bright white light ... god shafts shining through ... small kind of god shafts shining out the window": a space beyond the door (BEYOND wood), six rows of trunks on wet black ground fading into fog, one white light far back with shafts through the gaps, and six faint beams fanning out of the window over the face; day 12 alone has them',
    alt: 'the papered room as landed before, with the chair and the bulb' },
  D23: { day: 6, value: 'chosen',
    chosen: 'a tall thin white figure floats in the middle of the ring, feeding on the moths: they crawl up its arms to its chest and its glow steps up, it lifts its arms and the swarm closes in, everything stops dead; it drifts back into the box and the moths close over it in a cocoon, which is the static form',
    alt: 'no figure: the moths circle, come back in and swirl, and hang mid-swirl in the box (as landed on 5 Dec)' },
  D24: { day: 12, value: 'chosen',
    chosen: 'the nine stems and their caps keep out of each other: posed as the script wants, then solved as chains (makeChains, every fourth row, each cap a sphere on its tip); stem 4\'s foot stands a little right of and forward of where it grew (-0.09, -0.36 against -0.12, -0.44), clear of stems 2 and 9; the rest of the bloom as designed, without one cap inside another',
    alt: 'each stem posed and drawn in turn, as landed before: the caps pass into each other as they punch up (chains.mjs: up to 0.185 deep, 1004 frames with one inside another)' },
  D25: { day: 12, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 181946), pointer on the wood door: "the god rays coming out, just get rid of that a bit": four shafts out of the window, not six, at 0.15 strength, not 0.28 (each beam a little over half as bright)',
    alt: 'the six shafts at 0.28 strength, as landed with D22' },
  D80: { day: 6, value: 'chosen',
    chosen: 'nothing stops during the performance: the dead stop is gone, the figure moves slowly and smoothly on a clock that slows through his time out in front and never stands still, the moths keep their pace round him, and he is out about two seconds longer, 6.8 s in all (Robin, 6 Dec, notes 214832 and 215350: "Don\'t make him freeze. Don\'t make the butterflies freeze. This should be a smooth animation. It should be really slow and creepy", "make him linger a bit longer. like, give him another couple of seconds")',
    alt: 'the 4.8 s performance with everything stopped dead for 0.4 s as he lifts his arms, and his head and arms moved in snaps' },
  D81: { day: 11, value: 'chosen',
    chosen: 'the shell performs at about three quarters of the speed: the same beats in the same order, every move 1.35 times as long, the performance 10 s where it was 7.4 (Robin, 6 Dec, note 214832: "11 moves too fast. We need to slow down")',
    alt: 'the performance at its first speed, 7.4 s' },
  D83: { day: 13, value: 'chosen',
    chosen: 'the whirl winds down into the flat stare over about 0.4 s: the bands slow, catch twice on the way round with a chatter of a degree or two in the frame, and seat, and the eye opens as they seat (Robin, 6 Dec, note 214832: "there\'s too much of a jump there ... it should be a smooth transition. Add a little bit of jitter in it but that\'s too sudden")',
    alt: 'everything locks flat in one cut of three frames and the eye is open with it' },
  D96: { day: 'all', value: 'chosen',
    chosen: 'no text in the left corners of the page (Robin, 6 Dec, note 224310: "get rid of the text at the top left and the bottom left as well, we don\'t need that"): the title with its line under it, and the count of doors opened, are not shown; the heading stays in the page for screen readers',
    alt: 'the title "Liminal advent calendar" with "Click a door. Days after today stay shut." top left, and "N of 24 opened" bottom left' },
  D82: { day: 12, value: 'chosen',
    chosen: 'no light shafts come out of the wood\'s door (Robin, 6 Dec, note 214832: "Remove those shafts that come out of the door on 12. The light shafts."); the light between the trunks inside the room stays',
    alt: 'the four shafts out of the window at 0.15 strength, as landed with D25' },
  D26: { day: 4, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 181946): "I don\'t want to have eyeballs in it ... clusters of almost these kind of sickly looking jewels ... crystal growths coming out of the base of the present ... really neat and luminous ... stuff moving inside them": no eyes; 35 stubby six-sided crystals with short faceted points grow up out of the floor of the box as it opens, in seven separate clusters of mixed sizes (one big off the middle, two middling, four small), each crystal pale bile yellow, acid green or bruised violet over a dark root, hard flat facets with a glint that moves across them, lit from inside by a slow cloud and motes rising up each one (the material\'s own, one instanced mesh, no light)',
    alt: 'the eyes, as landed before: a ball of 22 in the middle and eight on the second panels, opening in a cascade and turning on the viewer' },
  D27: { day: 4, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 181946): "can the inside of it be almost like a sort of metallic sort of shimmering surface that seems to reflect light in a strange way?": the inside faces of the box (every face the net marks under) are dark brushed bronze under a thin oily film, bronze through bile green to a bruised violet as the angle changes, drifting slowly across each panel, lit on the faces that turn away from you (a cosine palette on the view angle in the material, metalness 0.72, no light, no env map, no extra pass)',
    alt: 'the inside as landed before: pale bone-coloured paper, matte' },
  D28: { day: 4, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 181946): "Make them look a bit more fluid and organic. At the moment they\'re a little bit jerky ... It\'s like they don\'t quite attach to the right points": the feelers grow from the floor inside the box, where you can see them come from, and rise out over the crown\'s edge (they came from under the base, behind it); each is thrown out over a third of a second, overshoots a little and settles, takes hold only once it has settled, easing into the hold, and is let go with an easing in rather than a jerk, the outer ones over about a second, the two long ones inside taking turns; the knots and buds along them are welded and smooth-shaded, and swell out of the feeler (laid along it, set into it, every other one, so there is bare feeler between) instead of sitting on it as faceted beads; the volley and the let-go are cued wet rather than as snaps',
    alt: 'the feelers as landed before: rooted under the base plate, slapped out in 0.07 s and let go in a 0.04 s jerk, faceted knots, snap cues' },
  D29: { day: 4, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 181946): "they look really neat and luminous. and like there\'s stuff moving inside them": inside each crystal a bright core rises slowly up the prism, each at its own pace, while a darker inclusion sinks down it the other way, and the lower third keeps a faint glow of its own colour so the jewels hold some light in the dark of the box (in the crystals\' material on a time uniform, the same one instanced mesh, no light, no extra draw call); still grey at rest',
    alt: 'the jewels as landed at 552a612: the slow cloud and glint only' },
  D30: { day: 10, value: 'chosen',
    chosen: 'Robin, 2026-12-06: "10 at the bottom all you should see is choppy ocean, should be a broken looking haunted galleon that moves forward, sticking prow and front of hull out of window. light screaming and drowning sounds": a choppy sea in the room and the cavity, a broken galleon that comes forward and pushes its prow out of the window, and distant drowning voices under the creaks',
    alt: 'day 10 as landed before: the calm sea, the tide over the lip and the falls, D1\'s tail and its own alt beneath it, the ooze sounds' },
  D31: { day: 10, value: 'chosen',
    chosen: "while the galleon is day 10 (D30), its five lines and two sail rags give the ship's frame (part.frame), so their follow-through and variety (S12, V1, V3) are judged on their own swinging, not on the ship's turning that all seven ride (as D17 for day 11's arms); and they hang from the ship and have no motion of their own while it lurches, so a wake is declared over its three lurches (the turn and the slam, 0.3 to 1.95 s; the lunge and the thud, 2.4 to 3.2 s; the roll's snap, 4.35 to 4.9 s; 3.0 s in all, as D15 for day 9), and counterpoint and neighbour variety (S15, V2, V3) are measured over the rest of the performance",
    alt: "the lines and rags judged on screen, every frame: they read as moving with the ship that carries them; 21 of 25, counterpoint (S15) 59% against 75%, neighbour variety (V2) 57% against 35%, 4 kinds of action against 5 (V1), follow-through (S12) on 3 limbs of 7" },
  D71: { day: 10, value: 'chosen',
    chosen: 'the galleon\'s figurehead is a carved figure at the stem head under the bowsprit: hooded and robed, arms folded, a dark hollow where the face was, in dark weathered oak, bleached by salt where the carving stands proud and black and weedy in its folds',
    alt: 'as before: a capsule, a sphere and a capsule in the ribs\' colour, hung below the forefoot' },
  D72: { day: 10, value: 'chosen',
    chosen: 'the galleon\'s surfaces: planked timber with tarred seams and butts, weed and barnacles below the waterline, a black wale, bleached topsides with what is left of a red strake, rust weeping down; spars of grained wood with iron bands and raw splintered ends; sails of stained canvas in sewn panels with a reef band, bellied across the yard and torn at the foot and in holes; the water it sheds is sea-coloured',
    alt: 'as before: hull, deck and spars flat colours with printed stripes, the sails flat grey ribbons with a hatch, the shed water white' },
  D73: { day: 10, value: 'chosen',
    chosen: 'the galleon\'s gunports are openings in the planking: a timber frame round each, a lid hinged above it and propped at its own angle (one hanging shut, one gone), and inside a glow that is brightest low in the middle and falls off to the frame; the stern lantern is a lantern, six panes in an iron cage with a cap and a finial; where planking is stove in, the hold shows dark frames with the green light in the bays between them, strongest in the bilge',
    alt: 'as before: each port a flat bright box on the planking, the lantern the same box scaled up' },
  D40: { day: 3, value: 'chosen',
    chosen: 'Robin, voice note 2026-12-06-162956: "get rid of the eyes actually, just make them kind of thin tentacles and pointy ends ... lots of variety in length and how they kind of flap around ... a few glowing lights on the end that kind of pulse": no eye anywhere, eleven thin tentacles tapering to a point, 0.26 to 1.45 long, each with its own stiffness, swing and lash, four with a small light on the point pulsing on its own clock (emissive, no light)',
    alt: 'day 3 as landed before: eleven green stalks each ending in an eye, the bud\'s own eye in its mouth' },
  D41: { day: 9, value: 'chosen',
    chosen: 'Robin, voice note 2026-12-06-162956: "it grows too much. Make it half size. It also jerks at some point ... get rid of the eyes. Have a lot more tentacles ... blowing in a breeze ... something floating in the core of it ... a spiky object that\'s rotating through ... the tendrils need to be blown realistically in the wind. They\'re really, really fine": half the peak size; the tie catches the bell over a sixth of a second, crown forward and back, where it used to snap it through a 27 degree roll between two frames; no eyes; 44 hair-fine fronds blown by one gusting wind that travels across them, each also pushed and turned by eddies of its own; a slowly tumbling knot of glowing spines inside the gas; each stroke gathers speed over its squeeze rather than leaving at full speed on its first frame',
    alt: 'day 9 as landed before: the bell grows to about two and a half doors across, eight rim eyes, sixteen fronds swaying underwater, and the yank that tilts it sideways in one frame and holds' },
  D42: { day: 3, value: 'chosen',
    chosen: 'Robin, voice note 2026-12-06-175940: "this one, the green, I think it\'s really good, only three times as big": once the bud has stopped dead in the door the whole head (petals, receptacle, tentacles and their lights) swells to three times its size about the bud on a stiff spring, the bud carried further out as it does, so the bouquet opens in front of the calendar and lies over its face, never into it; it shrinks back early in the settle, so the static form in the box is as it was',
    alt: 'day 3 at the size it landed at: the bouquet opens about two doors across in the opening' },
  D43: { day: 3, value: 'chosen',
    chosen: 'Robin, voice note 2026-12-06-175940: "a snowy scene inside ... a brighter way to put it": the papered room drifted with snow, banked against the walls and half burying the chair, snow falling through it behind the resting bouquet, and one bare white bulb near the ceiling; no light is added, the bulb glows past the bloom threshold and what it casts is baked into the snow\'s emission; the snow falls in its vertex shader and the frost creeps out to the door once the boards have folded past it, one uniform a frame on the CPU',
    alt: 'day 3\'s papered room with the picture and the chair, as landed' },
  D44: { day: 3, value: 'chosen',
    chosen: 'Robin, typed 6 Dec: "getting the appearance of the entities for 1-13 finalised", with D40\'s "thin tentacles ... Really kind of thin and unnerving" seen close up at three times the size: grown, the tentacles are drawn half again as thick and their roots twice, not three times, and the lights on their points half again; the receptacle\'s face is pale flesh and unprinted, so the closed bud\'s mouth no longer shows a dark pupil with a glint; the tentacles lose the printed dots that grew into a grid; the outer petals\' printed rows fade out as the head grows, so they are not bold stripes at three times; at rest the outer petals\' tips curl in less, so the rosette\'s edge is their round ends',
    alt: 'day 3 as D42 and D43 left it: the tentacles, their lights and the dots on them three times as thick when grown, a dark dotted receptacle in the bud\'s mouth, the outer petals striped when grown, the resting rosette edged by eight straight folds' },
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
  D54: { day: 1, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "that\'s still clipping the wall, so just bring it forward a bit so that it doesn\'t clip the wall". Nothing crossed the wall, but the eye\'s lids sat 0.04 off it and the arms\' roots lay on it: the eye and the ring the arms root on stand 0.1 further out into the room. The boards sweep the front of the room as they fold, so it waits at its old place until they are stacked and comes forward over the next 0.6 s',
    alt: 'the eye floats 0.2 in front of the back wall and the arms root 0.045 from it, as landed on 5 Dec' },
  D55: { day: 11, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 181946): "it\'s a bit jerky as it leaves the room ... It kind of shakes a little bit". It grew as it came through the opening, was too big for it for two frames, and was shoved aside off the boards and let go again: 19 px back across the screen in a sixtieth of a second. It comes through at its resting size and grows once it is out. Once out, its roll changed direction three times in 0.6 s; it rolls back once, over half a second',
    alt: 'the shell grows from the moment it leaves its resting place and rolls back, on and back again once out, as landed under D53' },
  D56: { day: 'all', value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 181946): "have quality options as well, high, medium, low, and automatically detect. and you can have ultra as well". A Quality button beside Open all and Reset steps through auto, low, medium, high and ultra, and the choice is kept in the browser. Auto follows the frame time between low, medium and high as before; ultra is by choice only: full retina resolution, more light samples and more steps in the air and the relief',
    alt: 'no control on the page: quality follows the frame time, or ?tier= fixes it' },
  D57: { day: 'all', value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "work on the lighting, because that looks very dim. That desert looks really dim. That should be like a really bright light shining out. Same for all of them." The spaces beyond days 6, 8, 10, 11 and 12 are drawn brighter than their own colours: the desert nearly twice, the others by a sixth to a third, so the brightest parts bloom',
    alt: 'each space beyond at its own colours, as before' },
  D58: { day: 'all', value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "The internal world should have light. It should illuminate slightly." The spaces beyond days 6, 8, 10 and 11 throw a little of their colour on the bars and boards round their opening, as a soft rim that stays inside the bar between two openings (0.15 of a door pitch of 1.2), so it never lies over the room next door. Day 12 already has its shafts (D22)',
    alt: 'no light out of an opening except day 12 and the lamp of the door being presented' },
  D59: { day: 'all', value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "Same for all of them. The internal world should have light." A room whose door has been open a while keeps 45% of its lamp',
    alt: 'a room at rest keeps 20% of its lamp, as before' },
  // Day 13, the wheels, reworked (liminal-advent-calendar#116)
  D60: { day: 13, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "13, I think we rework 13. The concept\'s good". The armillary: four heavy bronze bands in a gimbal, toothed steel razors and a spinning rotor, built on the entity system, out of the door on the stage',
    alt: 'the gimbal of five thin rims lined with eyes, as it stood on 5 Dec (day13-gimbal.js, untouched)' },
  D61: { day: 13, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (note 162956): "I think there\'s just too many eyeballs in all of this". One eye, in the hub, shut and reading as a boss until the dead stop, when it opens on the viewer. 113 eyes down to 1',
    alt: 'no eye at all: a bronze cap on the hub' },
  D62: { day: 13, value: 'chosen',
    chosen: 'Robin, 2026-12-05: "really metallic ... biblical angel, that level of terror". Out of the door the outer band is about 1.4 door widths in radius and 1.7 after the jolt, as large as the stage allows it',
    alt: 'three quarters of that, close to the 5 Dec size' },
  D77: { day: 11, value: 'chosen',
    chosen: 'the animal in the shell is wet mollusc flesh: a rose skin that separates from the room, dark freckles that swell and shrink, a pale underside with suckers on the arms, the eye lids in the same skin, the arm tips finer over their last third, and the lid a domed, ringed operculum with a rim (coordinator, 2026-12-06, from the close-ups: the animal was plain clay against a finished shell)',
    alt: 'as before: body and arms a flat tan, the lid a flat brown disc' },
  D63: { day: 13, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (typed): "let\'s now focus entirely on getting the appearance of the entities for 1-13 finalised now"; 5 Dec: "really metallic". Burnished: the bronze reflects the room and the night sky, is rubbed bright on its edges and dark in its engraving',
    alt: 'the flat bronze as it landed on 6 Dec: one colour, lit by the lamps only' },
  D64: { day: 13, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (typed): "let\'s now focus entirely on getting the appearance of the entities for 1-13 finalised now". Moulded: each band has two raised lands either side of a sunk channel that carries the degree marks, a groove cut round its outer face and a hollowed inside; spikes on collars round the rim, turned pins with nuts, a turned stand',
    alt: 'the plain bands of 6 Dec: a rectangular section with cut corners, four-sided studs, a plain stand' },
  D65: { day: 13, value: 'chosen',
    chosen: 'Robin, 2026-12-06 (typed): "let\'s now focus entirely on getting the appearance of the entities for 1-13 finalised now". At rest the bands stand crossed, as an armillary sphere does: the outer band turned on its spindle, the second tipped well back in it, the core still facing the door',
    alt: 'at rest the four bands lie in one plane facing the door, as on 6 Dec' },
  D10: { day: 13, value: 'chosen',
    chosen: 'the rotor and the two razors spin as rigid parts declared exempt from the motion checks (root.userData.exempt), still measured for clipping; the four bands are measured',
    alt: 'the rotor and the razors are measured by the motion checks like every other part' },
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
