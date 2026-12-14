# Day 14: The neck

**The idea:** a small head with too many eyes rises out of a shaft on a long frilled neck, stares, tips its
head on its side, and hangs swaying in front of you.

Door: 1x2, tall (col 0, row 3). Room: shaft (unchanged): the back of the box is a traced window into the side
of a square brick shaft, amber glow far below, lightning from the open top. Cavity w 1, h 2.154, d 1.288.
Code: `public/js/horrors/day14.js` is the entry; `day14-neck.js` is the rebuild (round 12 system, round 13 body and staging), `day14-tube.js`
the 5 Dec module (db3d453) moved and not edited, behind `?decide=D140:alt`. Material flesh, presentFor 4.8,
replayFrom 0.

## Robin's words

- No note on day 14 itself. 2026-12-05-153145: *"complete them all to the same quality as number one"*.
- 6 Dec brief: *"everything else is also ok but I really want to improve the quality and standardise across
  the board"*.
- 6 Dec, note 162956, of the whole calendar: *"I think there's just too many eyeballs in all of this"*.
- 6 Dec, note 224128: *"take away any of the freezes"* (D122).
- 10 Dec, typed: *"ok let's work on the entities for 14, 15, 16, bring them up to the high standard of all the
  others plz"*.
- 11 Dec, typed, having watched the round 13 build live (relayed by the coordinator): *"these are really good."*
  Then: *"I don't think we need that many more iterations. I think 14 is clipping through itself quite a lot.
  Yeah, I'm liking it."* So: no more redesign; the body must not pass through itself.

## Status

Before (db3d453, round 12 baseline on this branch): 24 of 25 motion standards; the miss is S15 (counterpoint,
32% over 2 pairs). Dead stop 15 frames at 2.07 s (the hold before the cut). D122 measure: longest run of
frames with every probe under 0.0005 a frame, 15 at 2.07 s; largest change of step between frames 0.132 at
0.40 s (the first snap). Clip 0 hits in 460 frames. It is built on kit.js, not the entity system: a kit.tube
neck with a hand-made curve, its own five-mesh eyes (not eye.js), the motion on held tracks.

## Round 13 (11 Dec 2026): what the frames showed

The round 12 build passed 24 of 25 motion standards and still read as "a putty-coloured potato of a head with
dot eyes on a plain tube ... a friendly cartoon worm" with a frill that "does not read at all" (coordinator's
assessment, docs/rounds/r13/BRIEF.md, frames in docs/rounds/r13/look/sheet-14.jpg). The gap is form and
presence. Round 13 keeps round 12's beat script, springs, path-from-the-shaft neck and keys, and rebuilds the
body and the staging.

## What was read (sources for the anatomy)

- Frilled lizard, *Chlamydosaurus kingii* (https://en.wikipedia.org/wiki/Frilled_lizard, read 11 Dec 2026): the
  frill is "supported by rod-like hyoid bones" and Grey's cartilage; at rest it lies "like a cape over the neck
  and shoulders"; the two sides "are attached at the bottom in a V-shape"; extended it is "disc-shaped", about
  30 cm across on an animal of 27 cm head and body; the display comes with "a gaping mouth"; frills are red,
  orange, yellow or white on a grey, brown or black body with a paler underside.
- Bird anatomy (https://en.wikipedia.org/wiki/Bird_anatomy, first 100,000 characters read 11 Dec 2026): 8 to as
  many as 25 cervical vertebrae in swans; the atlas meets the skull's occipital condyles; the skull's major
  bones are the frontal, parietal, premaxillary, nasal and mandible; "the eye occupies a considerable amount of
  the skull" and is "surrounded by a scleral ring", "a ring of tiny overlapping bones".
- In the repo: `.claude/skills/liminal-entities/SKILL.md` (form, volume, eyes, not friendly), ENTITY-SYSTEM.md.

Proportions taken from them: a swan's count of neck vertebrae, each about as long as the neck is thick; a frill
whose disc is wider than the head is long; a skull that is mostly orbit and rostrum. **The one thing wrong:**
the eyes. Where one orbit belongs on the left side there is a row of three, marching down the snout, each in
its own bony ring, and a fifth sits off-centre on the brow. (The neck having no body is the room's doing.)

## What must exist (round 13)

One beat script drives everything (kept from round 12). Each part is one system pattern.

### Parts

| Part | What it is | System pattern |
|---|---|---|
| Neck | One fixed-length spine, 8 units, 36 bones (one per vertebra), paid out of the shaft through the back wall along a path, as in round 12. Dark slate-green back, pale belly, a darker saddle over each vertebra. Deeper than wide. | `makeRig` rod (GPU skinned), control points on `makeSprings` with omega falling from head to root, `keepOutChain` against the boards; `under` for the belly, `paint` for the saddles |
| Vertebrae under the skin | On every visible vertebra a neural spine (a raked bone blade breaking the dorsal outline, tall at the shoulders, small under the skull) and a pair of side processes (low knobs that catch the light either side of the spine). They fan apart on the outside of a bend and close up inside it. | `rig.solid` on the rod's own bones: no bones or per-frame work added |
| Volume | The neck swells where it bends hard (the muscle bunching) and the whole upper neck grows with the head out in front | the rod's `girth(u)` from the local bend |
| Skull | A long skull built as a loft with planes: a flat cranial table with a low sagittal crest, brow ridges over hollow orbits, a cheek bar, a hollow temple, a tapering rostrum with a nasal ridge and a blunt hooked tip, a flat palate. Pale bone with dark hollows (orbits, nostrils, the mouth's lining). | `rig.solid` on a head bone, creased normals so planes stay planes; `under` for the hollows; head orientation on the round 12 spring |
| Mandible | A separate lower jaw, two rami meeting at the tip, hinged under the orbit. Shut at rest; it gapes as the frill flares (the lizard's display), no teeth | `rig.solid` on a jaw bone parented to the head bone, one channel in the script |
| Eyes | Five `eye.js` eyes (D141) of three sizes, each sunk in a socket with a raised scleral ring of bone: one where it belongs on the right, three in a row down the left of the snout, one off-centre on the brow. Slit pupils, lids, saccades on the pointer. The alt has 13 and six along the neck. | `makeEyes` (instanced, two draws), sockets from the loft's own surface |
| Frill | A lizard's frill behind the skull: 12 rays of bone round the neck from a notch at the nape to a V under the throat, a membrane between them. Folded, the rays lie back along the neck like a cape and the membrane pleats between them; flared, they stand out into a disc wider than the head is long, cupped forward, scalloped between the ray tips, which poke past the rim. Red membrane, dark at the root and along the rays. | ray tips on their own `makeSprings` in the world (round 12), rays drawn by `makeStrands` (one draw), the membrane a `makeSurface` grid written from the rays each frame |
| Surfaces | Slate-green skin with a pale belly (`skin`), bone for the skull, spines, rings and rays (`bone`), red membrane (`petal`), ink hollows. No glow. All through the kit's grey uniform. | `makeMaterials` |

### Space and size

- D142 (kept): the head leaves the room. D143 (new): out in front it grows to about 3.6 times and goes to the
  right, over the face of the calendar, so the neck draws an S across the neighbouring doors and the flared
  frill is about three doors across. The alt is the round 12 staging (straight up over its own door, 2.4 at most
  but capped small by the view at the calendar's edge).
- Growth follows the head's distance in front of the face, so it is the room's size at the mouth both ways.
  `stage.safe`, `maxScale` and `fitView` keep it in view on desk and phone.
- Through nothing solid: out through the mouth, `keepOutChain` on the neck with its grown radius, `keepOut` on
  the head, the jaw tip and every ray tip; behind the back wall only through the declared opening.

- Through none of itself (Robin, 11 Dec: "I think 14 is clipping through itself quite a lot"). Each frame, after
  the path is laid: `untangle()` moves the vertebrae so no joint bends tighter than the tube's widest radius and
  the spines on the inside of the bend allow, and no two stretches of neck come closer than their radii, the
  spines that face each other and 0.012. Each frill ray is a hinge in one plane (the neck's axis and the ray's
  own way out), so two rays cannot cross; its angle is its spring's, or the nearest angle clear of the neck, the
  face, the lip, the walls and the boards. A ray with no clear angle (squeezing past a jamb) is drawn in toward
  its root, at once, and let out again at 2.5 lengths a second. The membrane lies against the room where it
  spans a jamb or a board. `root.userData.chains()` gives the neck (at the section's widest), the rays, the
  skull and the jaw as capsules for `tools/chains.mjs`, with the frill's root and the skull as their collar.
  Each vertebra's back direction (spines, frill) is carried on from the vertebra before and only blended toward
  the wanted direction where the neck does not run along it, so the roll cannot spin where the two line up (it
  did at the frill at rest: over 100 degrees in 5 frames on waking). The back wall pushes a vertebra only by
  as much of its radius as is inside the room, so one coming out of the hole is not thrown forward. The head hangs
  0.12 nearer the opening at rest and from 0.2 s into the performance than while the boards fold, so the folded
  frill has room off the back wall; the woken pose comes in over the whole of the door's wake ramp.
  Performing, a ray turns no faster than its spring did plus 5 radians a second: where the clear angle leaps
  (the neck bends onto the ray, a jamb comes onto it) it follows at that rate and is drawn in only as far as it
  must be to stay clear on the way; where even a fifth of its length is not clear there, it takes the leap. A
  ray that leaps or is drawn in by a quarter of its length at once is heard (a tick, at most one each 0.25 s).

### Static state

As round 12: the neck climbs the back wall like a swan's folded neck and the head hangs bowed under the top of
the room, face down, jaw shut, the frill folded back along the neck as a pleated cape. One eye half open, the
rest shut. Pale grey.

### Presentation (4.8 s), no freezes (D122.14)

The round 12 script, with two channels added:

| t (s) | Beat | Cue |
|---|---|---|
| 0.00 to 0.34 | the half-open eye rolls to you, the head lifts off its bow | |
| 0.34, 0.44 | the head jerks up; its face turns to you; the frill answers three frames later | snap, snap |
| 0.47 to 1.92 | it rises out of the room, the neck paying out of the shaft and bearing on the lintel, then up and to the right over the face, growing | creak, scrape |
| 0.9 to 1.65 | the other eyes open one by one | tick |
| 1.55 to 2.28 | it hovers, never still; a small look aside and back | tick, tick |
| 2.28 | the head tips over on its side; the frill flares open to its disc over the next 0.25 s, ray by ray from the nape round to the throat; the jaw drops open with it | snap; a low creak for the frill |
| 2.42 to 3.92 | it comes down at you slowly, the neck sagging into its S; at 3.05 the neck takes the weight in a jolt and the frill shivers | creak, thud |
| 3.6 to 4.1 | the jaw closes slowly to a slit; the frill stays up, rippling | |
| 4.20 | a blink runs round the eyes | wet |
| 4.40 | it jerks at you; the frill snaps wider and the jaw with it | snap |

Settle (1.6 s): every channel eases back the way it came; the frill folds, the jaw shuts, it goes back over the
lintel and lands on the static pose exactly.

### Mouse-over and click

As round 12: woken, the head lifts and turns to the pointer, lids half open, eyes on the pointer, the frill
lifts a little. Click replays from the clicked form.

### Light and sound

No run-time light. Cue names unchanged from round 12 (the flesh voice set); one creak added for the frill.
Checked from an offline render; nobody has listened.

## Decision keys

| Key | Chosen | Alt |
|---|---|---|
| D140 | The rebuild on the entity system (`day14-neck.js`) | The 5 Dec module (`day14-tube.js`) |
| D122.14 | No freezes | The 0.35 s dead stop at 1.92 s and the tip-over between two frames |
| D141 | Five eyes on the skull | Thirteen on the skull and six along the neck |
| D142 | The head leaves the room | It stays within 0.36 of the face |
| D143 | Out in front it goes right over the calendar's face and grows to about 3.6 | Straight up over its own door, as round 12 |
| D144 | The jaw gapes with the frill (the lizard's display) | The mouth stays shut |

## Keep and rebuild (round 13)

- **Keep from round 12:** the beat script and its times, the path out of the shaft and the fixed-length neck,
  the springs (head, path, ray tips), the quick moves riding on the springs, the lintel contact, the gaze, the
  wake and click replay, the keys, the probes.
- **Rebuild:** the neck's skin and build, the skull, the jaw, the eye sockets, the frill, the colours, the
  places it goes and the size it reaches.

## Open questions for Robin

- Five eyes or thirteen (D141)? Right over the calendar or over its own door (D143)? The gape (D144)?
