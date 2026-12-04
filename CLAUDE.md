# liminal-advent-calendar

A floating advent calendar in a liminal void. Twenty-four doors, an eldritch thing behind each, animated in three.js WebGPU with screen-space GI, then left behind greyed out.

## Notes

- Plain ES modules, no bundler. three 0.187.0 from npm, copied into `public/vendor/three` by
  `tools/vendor.sh` (gitignored; run it after `npm ci`). The importmap in `public/index.html` maps
  `three`, `three/webgpu`, `three/tsl` and `three/addons/`.
- WebGPURenderer (falls back to WebGL 2), RenderPipeline: scene pass with MRT, SSGI (AO and GI
  textures composited by hand), bloom above 1.0, TRAA. `public/js/render/pipeline.js`.
- Layout of the 24 doors: `public/js/calendar/layout.js`. Box and doors: `box.js`. Door lifecycle and
  persistence: `doors.js`. Void: `public/js/world/void.js`. Boot and input: `public/js/main.js`.
- Horrors: one module per day, `public/js/horrors/dayNN.js`, built with `kit.js`. The rules are
  `docs/HORROR-CONTRACT.md`; `day01.js` is the worked example.
- URL switches: `?all` (ignore the date), `?reset` (forget opened doors), `?day=N`, `?still`,
  `?tier=high|medium|low`. Debug API: `window.__advent`.
- Verify with `node tools/shot.mjs` (timed screenshots, state and console errors).

## Learnings

- The SSGI node samples to its AO texture when used as a value; the bounce light is
  `getGINode()`. Treating the node as `vec4(gi, ao)` doubled every colour (2026-12-04).
- `directionToColor`/`colorToDirection` are now `packNormalToRGB`/`unpackRGBToNormal`, and
  WebGPURenderer has no PCFSoftShadowMap (falls back to PCF).
