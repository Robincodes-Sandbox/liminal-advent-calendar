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
  - concentric contraction furrows in the outer zone, which is darker and slightly desaturated;
  - a dark pupillary ruff and a dark limbal ring.
- **Corpora nigra (slit pupil only):** dark lumps hanging along the upper edge of the slit, as on a goat or horse.
- **Pupil:** a distance field, `slit` (goat: a long bar with blunt ends and a slight sag), `round` or `keyhole`, with a ragged edge. `setPupil(0..1)` runs it from a line to blown wide.
- **Eyeshine (tapetum):** retro-reflection, so it shows only when the light is near the viewer's line and the eye faces both. By default the shader assumes a lamp just above the viewer (the calendar's pointer lamp); `setLight(dir)` switches it to a given world direction.
  - It sits deep in the pupil and never at the pupil's edge.
  - Its colour runs from gold on the line to green just off it.
  - It is kept under the bloom threshold.
- **Flecks:** sparse plates in the stroma, each tilted its own way, with a specular flash against the light (`setLight`). They are broad enough to flash rather than crawl under TRAA.
- **Sclera:** bone, warmer towards the back and the corners, a cool ring at the limbus, and faint veins from the corners that fade out at a distance.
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
eye.setShine(k01);               // eyeshine strength
eye.setFlecks(k01);              // the iris flecks' flashes (1 by default)
root.userData.parts.push(...eye.parts(root));   // motion lab and tools/motion probes
```

Options: `radius`, `iris` (limbus fraction), `pupil`, `palette` (any of iris, inner, deep, limbus, sclera, vein, skin, wet, caruncle, membrane, shine, fleckA, fleckB), `width` (the half-width of the opening, in radians), `lidOpen`, `thick`, `lids`, `membrane`, `inner` (-1 for the left corner, 1 for the right), `seed`, `detail` (0.5 for many small eyes), `shineFromView`.

In day 1 the lid track and the jump timing are unchanged:
- The pupil goes from 0.22 to 0.05 in one cut at the jump.
- While woken, the lids open to 0.5 + 0.2 × wake and the pupil widens to 0.22 + 0.2 × wake.

## Numbers (2026-12-05, second round)

- `node tools/clip.mjs 1`: 0 hits over 460 frames. `node tools/clip.mjs 1 --wake`: 0 hits; the static pose comes back to within 9e-6.
- Day 1 in the calendar: 542 draws and 282k triangles while present (280k after the first round).
- Eye lab: 9 to 12 ms a frame at 1300 x 900, DPR 2, high tier, 29 draws, 34.9k triangles for the whole lab scene.
- 0 console errors.

## Shimmer, measured

The question was whether the eye's shimmer is designed or aliasing. The lab has two hooks for this: `?raw` renders without the post stack (no TRAA, no GI), and `__eyeLab.drive(frame)` / `__eyeLab.after(canvas, frame)` set the gaze and read each frame as it is drawn. `eye.setFlecks(0)` turns the flecks off. The script is `/tmp/eyework/shimmer.mjs` (not in the repo).

Method: 90 consecutive frames of the eye's crop after 30 frames of settling, gaze still or sweeping 0.12 rad over 240 frames (about the creature's slow follow). The measure is the mean absolute second difference in time of luminance (0 to 1) inside the iris and pupil, so steady motion scores near zero and flicker scores high. The control is the same measure on a patch of the cavity wall.

At calendar size (the eye about 70 px across):

| Run | Eye | Wall |
|---|---|---|
| Raw, still | 0 | 0 |
| Raw, sweep | 0.0017 | 0 |
| TRAA off, still | 0.018 | 0.019 |
| TRAA on, still | 0.0040 | 0.0041 |
| TRAA on, sweep | 0.0061 | 0.0039 |

Close up (the eye about 730 px across): TRAA on, still 0.0005 against 0.0020 on the wall; TRAA on, sweep 0.0033.

What it shows:

- The eye's own shading is steady: a still eye with no post stack is identical frame to frame.
- The flicker seen with `?off=traa` is the screen-space GI and AO's per-frame noise. The wall flickers as much as the eye does.
- With TRAA on, a still eye is as quiet as the wall at calendar size and quieter close up.
- Moving the eye adds about 0.002, the same as the raw sweep. That is the iris and eyeshine moving against the cornea, the depth effect, not TRAA failing.
- The flecks change about 9,000 pixels by up to 38/255 close up, yet turning them off leaves the measure unchanged to three figures. They brighten and fade smoothly as the eye turns rather than popping, which is what was intended.

## Not done yet (hand-over)

- **Iris colour:** still the house amber and fairly saturated. A duller, browner base with the amber only in the inner zone would read more like an animal's eye.
- **Eyeshine in the lab:** under the torch it reads olive and flat. It could use more depth falloff across the pupil.
- **Lashes:** none. The lash line is only a darker edge.
- **Day 13:** the middle eye uses it (full detail, round pupil, lids in the rings' lid colour), at +4 draws and +23k triangles. The 56 rim eyes stay instanced: as separate `makeEye`s they would be about 110 more draws and 56 sets of uniforms. They need an instanced variant: one globe and one lid mesh with per-instance gaze, lids and pupil in instance attributes.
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
