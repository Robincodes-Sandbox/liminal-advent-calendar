# The eye

`public/js/horrors/eye.js` exports `makeEye(kit, opts)`, the eye every horror with one shares: day 1's knot now, and later day 6's moth spots, day 13's rings and day 24's void. The lab is `public/lab/eye.html` (https://liminal-advent-calendar.projects.localhost/lab/eye.html). It uses the real pipeline and lights, with sliders for lids, pupil, membrane, eyeshine, grey and aim, a pupil-shape picker, a close-up view and an in-scene-size view. Ticket: liminal-advent-calendar#26.

## What it is made of

The eye draws three meshes at most: the globe, the lids (one mesh with the caruncle) and the membrane, which is hidden while drawn back. It is about 14k triangles.

- **Globe:** one sphere, pole on +z. The cap inside the limbus (0.6 R) is pushed out onto a smaller cornea sphere, so the cornea is a real bulge (0.13 R) and turns with the eye.
- **Iris:** has no geometry of its own. The globe's shader refracts the view ray at the cornea (IOR 1.336) and intersects three planes behind it:
  - the iris, 0.035 R behind the limbus;
  - a dark layer 0.09 R under that, seen through crypts in the stroma;
  - the back of the eye, which vignettes the eyeshine.
  
  Because the planes sit at different depths, the iris moves against the cornea as the eye or the camera moves.
- **Iris detail:** fibres that fade out before they alias (`fwidth`), crypts, a collarette that follows the pupil's shape rather than a circle, a dark pupillary ruff and a limbal ring.
- **Pupil:** a distance field, `slit` (goat: a long bar with blunt ends and a slight sag), `round` or `keyhole`, with a ragged edge. `setPupil(0..1)` runs it from a line to blown wide.
- **Eyeshine (tapetum):** retro-reflection, so it shows only when the light is near the viewer's line and the eye faces both. By default the shader assumes a lamp just above the viewer (the calendar's pointer lamp); `setLight(dir)` switches it to a given world direction.
  - It sits deep in the pupil and never at the pupil's edge.
  - Its colour runs from gold on the line to green just off it.
  - It is kept under the bloom threshold.
- **Flecks:** sparse plates in the stroma, each tilted its own way, with a specular flash against the light (`setLight`). They are broad enough to flash rather than crawl under TRAA.
- **Sclera:** bone, warmer towards the back and the corners, a cool ring at the limbus, and faint veins from the corners that fade out at a distance.
- **Lids:** one ring of skin built in angle space round the globe's axis, CPU-posed when the lids or the gaze change. Each column is a cross-section:
  - mucosa under the lid;
  - the tear line against the globe;
  - a rounded wet rim;
  - the skin, with a fold and a crease;
  - a flare back into the body.
  
  The opening is an almond: the upper lid's peak sits towards the inner corner, the lower's towards the outer. The rim thins into the corners, and the upper lid is heavier. The lids follow the gaze up and down. A fixed per-column irregularity keeps them from being even.
- **Caruncle:** a small lump in the inner corner, in the lids' buffer.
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
root.userData.parts.push(...eye.parts(root));   // motion lab and tools/motion probes
```

Options: `radius`, `iris` (limbus fraction), `pupil`, `palette` (any of iris, inner, deep, limbus, sclera, vein, skin, wet, caruncle, membrane, shine, fleckA, fleckB), `width` (the half-width of the opening, in radians), `lidOpen`, `thick`, `lids`, `membrane`, `inner` (-1 for the left corner, 1 for the right), `seed`, `detail` (0.5 for many small eyes), `shineFromView`.

In day 1 the lid track and the jump timing are unchanged:
- The pupil goes from 0.22 to 0.05 in one cut at the jump.
- While woken, the lids open to 0.5 + 0.2 × wake and the pupil widens to 0.22 + 0.2 × wake.

## Numbers (2026-12-05)

- `node tools/clip.mjs 1`: 0 hits. `node tools/clip.mjs 1 --wake`: 0 hits; the static pose comes back to within 9e-6.
- Day 1 in the calendar: 542 draws and 280k triangles while present. Before, it was 550 draws and 229k triangles, but the tentacles changed in the same window, so the eye's own share is about 14k triangles (lab count).
- Eye lab: 8 to 10 ms a frame at 1300 x 900, DPR 2, high tier, with 25 to 29 draws.
- 0 console errors.

## Not done yet (hand-over)

- **Lids:** they read as a hood more than lids. Thinner skin above the fold, and a lower lid that sits closer to the globe, would help. The fold crease is faint at calendar size.
- **Iris:** the crypts read as blotches at close range. Smaller, more of them and lower contrast would look less like a pumpkin.
- **Shimmer under TRAA:** this was judged on stills only. A frame-to-frame difference of the eye's crop, with and without `?off=traa`, has not been measured.
- **Caruncle:** it is a plain lump. A fold (the plica) beside it would sell the corner.
- **Other days:** 6, 13 and 24 have not adopted it. For day 13's rings, use `detail: 0.5`; consider an instanced variant if the count is high.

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
