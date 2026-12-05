# The eye

`public/js/horrors/eye.js` exports `makeEye(kit, opts)`, the eye every horror with one shares: day 1's knot and day 13's middle eye now, and later day 6's moth spots and day 24's void. The lab is `public/lab/eye.html` (https://liminal-advent-calendar.projects.localhost/lab/eye.html). It uses the real pipeline and lights, with sliders for lids, pupil, membrane, eyeshine, grey and aim, a pupil-shape picker, a close-up view and an in-scene-size view. Ticket: liminal-advent-calendar#26.

## What it is made of

The eye draws three meshes at most: the globe, the lids (one mesh with the caruncle) and the membrane, which is hidden while drawn back. It is about 14k triangles.

- **Globe:** one sphere, pole on +z. The cap inside the limbus (0.6 R) is pushed out onto a smaller cornea sphere, so the cornea is a real bulge (0.13 R) and turns with the eye.
- **Iris:** has no geometry of its own. The globe's shader refracts the view ray at the cornea (IOR 1.336) and intersects three planes behind it:
  - the iris, 0.035 R behind the limbus;
  - a dark layer 0.09 R under that, seen through crypts in the stroma;
  - the back of the eye, which vignettes the eyeshine.
  
  Because the planes sit at different depths, the iris moves against the cornea as the eye or the camera moves.
- **Iris detail:**
  - three sets of radial fibres (26, 48 and 90 round the iris), each fading out before it aliases (`fwidth` of the angle);
  - a collarette that follows the pupil's shape, broken up by noise so it is not a clean frame, with a lighter, lower-contrast inner zone;
  - small crypts in two bands, near the collarette and further out, showing the dark layer through them;
  - concentric contraction furrows in the outer zone;
  - a dark pupillary ruff and a dark limbal ring.
- **Iris colour:** the house amber is greyed by about a third towards a warm grey and broken up by a broad wash towards the deep colour. It is lighter at the collarette, and darker and duller towards the rim. One wedge of it, placed by the seed, is another colour, as in sectoral heterochromia: a narrow radial sector (about 11 degrees each side of its axis) from the collarette out to the limbus. Its edges are cut by the fibre noise, so they run with the fibres, and the fibres carry on through it. The colour is a hue shift at the same saturation (amber to brown, the hue turned 0.18 rad and darkened to 0.64), not a separate palette colour. `sector: false` leaves it out.
- **Corpora nigra (slit pupil only):** dark lumps hanging along the upper edge of the slit, as on a goat or horse.
- **Pupil:** a distance field, `slit` (goat: a long bar with blunt ends and a slight sag), `round` or `keyhole`, with a ragged edge. `setPupil(0..1)` runs it from a line to blown wide.
- **Pupil:** near-black by default. The depth and the menace come from that black.
- **Eyeshine (tapetum):** retro-reflection, so it shows only when a lamp sits close to the line from the viewer to the eye. The eyes find the scene's lamps themselves: every visible point and spot light, the brightest four, rescanned once a second (a shared `onRenderUpdate` uniform reads `frame.scene`). Each globe tests them against its own view line in world space. The shine is full within about 1 degree of the line and gone at 4.6 degrees (`CONE`, 0.08 rad). At a grazing angle a faint blue-green rim shows just inside the pupil's edge whatever the lights. `setShine(k)` forces it on for a day that wants it, whatever the lights.
  - In the calendar the lamp that lines up is the pointer lamp, held over the eye. The lighthouse beam's stand-in light sits about 25 degrees off the view and never lines up, and the lantern itself is behind the calendar. A day that wants the beam to set the eyes off should call `setShine` as the beam passes.
  - It sits deep in the pupil and never at the pupil's edge.
  - Its colour is the tapetum's angle shift: gold dead on the line, green just off it, then blue, varied across the pupil by depth and a noise in the fundus.
  - It is kept under the bloom threshold.
- **Flecks:** sparse plates in the stroma, each tilted its own way, with a specular flash against the light (`setLight`). They are broad enough to flash rather than crawl under TRAA.
- **Sclera:** bone, warmer towards the back, a cool ring at the limbus, and faint veins that fade out at a distance.
- **Against the lids:** the globe's shader works out where the lid margins fall on it as seen (`seenAngles` marches the view ray out to the lid's height before taking the angle, because the lids float above the cornea), and from that:
  - the lids' shadow: a soft dark band under the upper lid and a lighter one over the lower, so the eye sits inside the lids rather than being evenly lit up to the margin;
  - the tear meniscus: a thin bright wet line where the lower lid meets the globe, with a fine dark edge above it. It fades out once a pixel is wider than the line, which keeps it off the calendar-size shimmer;
  - the conjunctiva: the sclera darkens, warms and pinks towards the corners (the inner more) and under the margins, and the veins show more there.
- **Lids:** one ring of skin built in angle space round the globe's axis, CPU-posed when the lids or the gaze change (72 columns, 36 at `detail: 0.5`). Each column is a cross-section, a list of rows `P_(kind, s, r, ...)` for the upper and lower lid, blended across the corners:
  - mucosa under the lid;
  - the tear line, then a sharp wet back edge;
  - a flat lid margin facing the eye, with the lash line darker at its front edge;
  - thin lid skin hugging the globe up to the crease;
  - the fold, overhanging the crease slightly on the upper lid and much flatter on the lower;
  - the body, flaring back into the creature.
  
  The opening is a lens, pinched to points at both corners and tilted (the outer corner higher). The rim and the lid skin thin into the corners, the upper lid skin lengthens as it closes, and the lids follow the gaze up and down. A fixed per-column irregularity keeps them from being even.
- **Skin wrinkles:** a bump in the shader, not geometry: concentric lines round the opening on the lid skin and crow's feet at the outer corner, from a procedural height. three's `bumpMap` needs a texture, so the normal is perturbed by hand with the surface-gradient method (screen derivatives of the position and the height). The height is in world units, so the lines keep their depth at any size, and they fade out with `fwidth` before they alias.
- **Inner corner:** the caruncle, a lumpy wet mound with its own fine bump, and the plica beside it, a pink crescent fold lying on the globe. Both are in the lids' buffer.
- **Membrane:** a cap just over the cornea that slides across from the inner corner with `setMembrane(0..1)`. It is milky, with a brighter leading edge and faint pleats.

Colours come from the house palette and are greyed by `kit.uniforms.grey` the same way `kit.mat` greys. Emission fades with grey.

## Using it

```js
import { makeEye } from './eye.js';
const eye = makeEye(kit, { radius: 0.14, pupil: 'slit', seed: 11 });
root.add(eye.group);
eye.setGaze(yaw, pitchUp);       // radians; or eye.aim(worldPoint, t) with micro-saccades
eye.setLids(open01);             // 0 shut, about 0.5 half, 1 wide
eye.setPupil(d01);               // 0 a line, 1 blown
eye.setMembrane(k01);
eye.setShine(k01);               // eyeshine forced on (0 by default: only a lamp on the view line shows it)
eye.setFlecks(k01);              // the iris flecks' flashes (1 by default)
root.userData.parts.push(...eye.parts(root));   // motion lab and tools/motion probes
```

Options: `radius`, `iris` (limbus fraction), `pupil`, `palette` (any of iris, inner, deep, limbus, sclera, vein, skin, wet, caruncle, membrane, shine, fleckA, fleckB), `width` (the half-width of the opening, in radians), `lidOpen`, `thick`, `lids`, `membrane`, `inner` (-1 for the left corner, 1 for the right), `seed`, `detail` (0.5 for many small eyes), `shine` (forced eyeshine, 0 by default), `sector` (false for no wedge). `setLight(dir)` now aims only the flecks.

In the lab, "Lamp on the view line" puts the pointer lamp on the camera, which lights the eyeshine; "Eyeshine, forced" is `setShine`.

In day 1 the lid track and the jump timing are unchanged:
- The pupil goes from 0.22 to 0.05 in one cut at the jump.
- While woken, the lids open to 0.5 + 0.2 × wake and the pupil widens to 0.22 + 0.2 × wake.

## Many eyes: makeEyes

`makeEyes(kit, count, opts)` is the light eye, for a crowd of small ones (day 3's stalks, day 13's rim). All of them draw in two instanced meshes, the globes and the lids, whatever the count, where each `makeEye` is two or three draws of its own.

- **Globe:** a sphere with the cornea's bulge, about 1,000 triangles. The shader keeps what reads at a few dozen pixels: the cornea's refraction and the iris's depth, the greyed iris with its collarette, one set of fibres, the dark rim and the off-colour wedge, the slit or round pupil, the eyeshine with its tapetum colours, and the lids' shadow, tear line and pink corners.
- **Lids:** a shell of skin round each globe, clearing the cornea as makeEye's lids do, with the almond opening cut out of it in the shader (the same lens, tilt and corners). It is wet and flushed at the margin, darker along the lash line, creased over the upper lid and mottled. It does not cast a shadow; the globe casts the eye's.
- **Per eye:** position, radius, the globe's turn, the lid heights, gaze, pupil, shine and seed are instance attributes. Every setter writes them straight away; there is no `update()`.
- **What it leaves out:** the lid cross-section (margin, fold, wrinkles), the caruncle and plica, the membrane, the flecks and the crypts.

```js
import { makeEyes } from './eye.js';
const eyes = makeEyes(kit, 11, { pupil: 'slit', seed: 40, palette: { skin: PALETTE.greenDark } });
root.add(eyes.group);
const e = eyes.at(i);                          // a handle with makeEye's calls
e.place(position, quaternion, radius);         // the socket in eyes.group's space: +z out of the face, +y up
e.setMatrix(m4);                               // or from a matrix whose scale is the radius
e.setGaze(yaw, pitchUp);  e.aim(worldPoint, t, { micro });   // same clamp and micro-saccades as makeEye
e.setLids(open01); e.setPupil(d01); e.setShine(k01); e.hide();
root.userData.parts.push(...e.parts(root, `eye ${i + 1}`));  // a globe part and a lids part, as makeEye's
eyes.each((h, i) => h.setLids(0.5));
```

Options: `iris`, `pupil` (`slit` or `round`), `palette` (makeEye's keys), `width`, `lidOpen`, `inner`, `seed` (each eye adds 1.37), `segments` (28 by default). An eye is hidden until it is placed.

Moving from makeEye: where a horror makes an eye and moves `eye.group`, place the handle instead, with the group's position, quaternion and the radius. `setGaze`, `aim`, `setLids`, `setPupil`, `setShine` and `parts` are the same calls. There is no `setMembrane`, `setFlecks` or per-eye `setLight`.

The lab's Kind picker shows one light eye at the full eye's size and eleven in a cluster.

## Numbers (2026-12-05, fourth round)

- `node tools/clip.mjs 1`: 0 hits over 460 frames; `--wake`: 0 hits over 893, the static pose back to within 9e-6. Days 3 and 13: 0 hits over 436 frames each.
- `tools/motion/run.mjs` on days 1 and 3: no failures; S24 (settle) is information only.
- Day 1 in the calendar: 542 to 548 draws and 282k triangles while present, unchanged.
- Eye lab: 10 to 22 ms a frame at 1300 x 900, DPR 2, headless, 29 draws, 34.9k triangles for the whole lab scene, unchanged. With one light eye in place of the full one: 27 draws and 4.6k triangles. With eleven light eyes: still 27 draws, 49.9k triangles.
- 0 console errors.

## Shimmer, measured

The question was whether the eye's shimmer is designed or aliasing. The lab has two hooks for this: `?raw` renders without the post stack (no TRAA, no GI), and `__eyeLab.drive(frame)` / `__eyeLab.after(canvas, frame)` set the gaze and read each frame as it is drawn. `eye.setFlecks(0)` turns the flecks off. The script is `/tmp/eyework/shimmer.mjs` (not in the repo).

Method: 90 consecutive frames of the eye's crop after 30 frames of settling, gaze still or sweeping 0.12 rad over 240 frames (about the creature's slow follow). The measure is the mean absolute second difference in time of luminance (0 to 1) inside the iris and pupil, so steady motion scores near zero and flicker scores high. The control is the same measure on a patch of the cavity wall.

At calendar size (the eye about 70 px across):

| Run | Eye | Wall |
|---|---|---|
| Raw, still | 0 | 0 |
| Raw, sweep | 0.0016 | 0 |
| TRAA off, still | 0.018 | 0.019 |
| TRAA on, still | 0.0048 | 0.0041 |
| TRAA on, sweep | 0.0066 | 0.0041 |

Close up (the eye about 730 px across): TRAA on, still 0.0005 against 0.0020 on the wall; TRAA on, sweep 0.0034; raw sweep 0.0038.

These are the fourth round's readings. They are up on the third round's (0.0041 still, 0.0058 sweep) because the pupil is now black against amber: TRAA leaves a little more on a harder edge. With the shine forced on, as the third round's pupil was, the readings go back to 0.0041 and 0.0058; with the wedge or the lab lamp off they do not change. Widening the pupil edge's antialiasing to about 2.4 pixels took the sweep from 0.0069 to 0.0066. The rest is the cost of the black pupil, which was asked for.

The third round's note: With the tear line drawn at every size, a still eye at calendar size read 0.0049 against 0.0042: the line is thinner than a pixel there and TRAA's jitter made it crawl. Fading it out once a pixel is wider than the line brought it back to the second round's figures.

What it shows:

- The eye's own shading is steady: a still eye with no post stack is identical frame to frame.
- The flicker seen with `?off=traa` is the screen-space GI and AO's per-frame noise. The wall flickers as much as the eye does.
- With TRAA on, a still eye is as quiet as the wall at calendar size and quieter close up.
- Moving the eye adds about 0.002, the same as the raw sweep. That is the iris and eyeshine moving against the cornea, the depth effect, not TRAA failing.
- The flecks change about 9,000 pixels by up to 38/255 close up, yet turning them off leaves the measure unchanged to three figures. They brighten and fade smoothly as the eye turns rather than popping, which is what was intended.

## Not done yet (hand-over)

- **Lashes:** none. The lash line is only a darker edge.
- **Tear line close up:** it is there but quiet; on the cream sclera a pale line has little to contrast with.
- **Day 3:** uses `makeEye` for its 11 stalk eyes (detail 1 on the first, 0.5 on the rest). Moving it to `makeEyes` is its agent's call (liminal-advent-calendar#20).
- **Day 13:** the middle eye uses `makeEye`. The 56 rim eyes are still day 13's own instanced eyes; `makeEyes` is the way to give them lids and the iris.
- **Day 6 and day 24:** not adopted. Day 6 was being worked on by the days 2 to 7 agent (liminal-advent-calendar#22, commits within the hour); day 24 belongs to the days 20 to 24 agent (liminal-advent-calendar#25).

## Research read

- Digital Ira (USC ICT, poster): eye refraction and caustics, citing Jimenez et al. 2012, "Separable subsurface scattering and photorealistic eyes rendering". https://vgl.ict.usc.edu/Research/DigitalIra/digitalIraPoster.pdf
- Domon et al. 2024, Animal Logic, "Eye refraction". It says light refraction at the cornea plays a large part in the perceived shape of the iris and pupil. Their first approach treated the iris and pupil as a circular plane and intersected refracted rays with it, which is what the globe shader does. https://animallogic.com/wp-content/uploads/2024/08/Eye_Refraction_Siggraph_Submission_.pdf
- INRIA 2007, real-time refraction at the corneal interface. https://core.ac.uk/download/50367538.pdf
- Unreal Engine shading models, Eye: iris shape and depth controls. https://dev.epicgames.com/documentation/en-us/unreal-engine/shading-models-in-unreal-engine
- MetaHuman eye layers (community thread, unverified): sclera, iris, outer cornea and moisture, with an IOR of about 1.336. https://forums.unrealengine.com/t/metahuman-eyes-help-needed/2802326
- Reallusion, eye and eye-occlusion shaders: the tear line and the occlusion layer. https://manual.reallusion.com/CC_and_IC_Auto_Setup_Plugin/ENU/CC_and_iC_Auto_Setup/1.2/02_for_Unreal/Eye-and-Eye-Occlusion.htm
- Tapetum lucidum: a retroreflector. A cat's is iridescent, and its colour shifts with angle. https://en.wikipedia.org/wiki/Tapetum_lucidum
- NPR, why animals' eyes glow: cats usually shine green, Siamese yellow. https://www.npr.org/2008/10/31/96414364/why-do-animals-eyes-glow-in-the-dark
- Jimenez, GDC 2013 (iryoku): only the announcement page was reachable, so the slides were not read.
