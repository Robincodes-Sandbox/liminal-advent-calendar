# r6-c hand-over (note 2026-12-05-223307, lines 278-327 and 457-end: days 7, 11, 13, 12)
Worktree /tmp/r6-c-wt, branch r6-c.

Frame mapping: day 7 = top row next to 15 (hand), shots/auto-2026-12-05-223817.jpg. Day 11 ("Levin") = spiral shell
right of 18, 224150. "This thing" = day 13, the wheels (rings + eyes, bottom-right cell): frames run ~10 s ahead of
the speech here; he clicks 13 at 224207 just before "This thing" (+551s), then clicks 12 at 224210 and the mushrooms
are out at 224213/224216, which is the "12. ... fungus forest" part. Frames end at 224225.

| # | Request | Frame | Status |
|---|---|---|---|
| 7a | Fingers grow fingers: 2-4 extra fingers from each fingertip, random lengths | 223817, 223819 | done, 9e83269 |
| 7b | Hand 1.5x (he says "twice ... one and a half"), more obviously a hand, rotated slightly so he can see it; proper bony hand | 223824-223831 | done, 9e83269 |
| 7c | Movement: less regular, feels around, reaches/taps, further from and closer to the window, flips to look on the other side; ominous | 223841-223902 | done, 9e83269 |
| 11a | More shell-textured, shimmering translucent shell | 224150, 224159 | done, 353197d |
| 11b | Three more seconds, a few personality touches | 224153 | done, 353197d |
| 11c | Inside: vast dry desert, not a beach | 224204-224215 | done, 353197d |
| 13a | Three more seconds, really metallic, two more series of rings, more eyes darting, different eyes per level | 224207 (click on 13), 224220 | done, af81789 |
| 13b | Some rings spin incredibly fast; a couple of very fine sharp rings | 224220 | done, af81789 |
| 13c | Comes out twice as big on click; biblical angel terror | 224220 | done, af81789 |
| 12a | Change little: more detail; inside a fungus forest | 224213, 224216 | partly: built, on branch r6-c a23b5cf, NOT on master, checks not run |

Shared change landed: c849e6b doors.js presentFor clamp 3..9 s (was 3..5). Day 7 now runs its full 5.3 s.

Day 7 landed 9e83269 (7 s, scale 1.35 = palm ~1.5x old). Clip/wake clean. Motion fails left: S12, S14, S15, S17/S18 (sub-fingers cross by design), S19 20 snaps (10 taps), V2/V3, S21. Next: day 13.

Day 13 landed af81789 (7.4 s, 5 rings, 2 blades, 2.8x out). Clip/wake clean, S22/S23 pass. Motion fails left: S7/S8, S14, S15 74%, J1-J3 (spin blur, tremble). Next: day 11, then 12.

Day 11 landed 353197d (rebased on a9eaade, pushed to master). presentFor 7.4 (+3 s). Clip 0 hits, --wake frozen max diff 0
(re-run after the rebase). Motion fails S12, S16, S17; master had S12, S15, S16, S17. Desktop and portrait shot, no
console errors. #86 in review.

Day 12: work in progress, committed to branch r6-c only (a23b5cf, pushed to origin/r6-c). Paused by the coordinator
(Robin paused the round) while the clip/wake/motion run was going; it was killed before any result. To finish: rebase
r6-c on master, serve public/, run `node tools/clip.mjs 12 [--wake]` and `tools/motion/run.mjs 12`, desktop and
?portrait shots, then land. The colour/texture changes cannot move anything; the 26 button caps are fixed geometry in
the tray (z -0.3 to -D+0.06, x within halfW-0.05) so the clip check is the one to watch. Ticket #88 not started in tix.

## What I learned, per day

Day 7 (hand). Worked: a skeleton-first hand (metacarpals, phalanx chains) with sub-fingers grown from each tip reads as
a hand and is creepy; irregular feel-around/tap/flip beats from tracks. Didn't: the sub-fingers cross each other by
design, so S17/S18 will never pass, and ten taps trip S19 (snaps). Rebuild rather than patch: the motion standards
treat every finger as a limb; a hand with 15+ fingers wants its own exemption or a probe set of the five main fingers
only, decided once, not argued per run.

Day 13 (wheels). Worked: concentric metallic rings with per-ring eyes and a couple of razor-thin fast rings; the 2.8x
come-out. Didn't: anything spinning fast fails J1-J3 and S7/S8 (blur, tremble) by definition. Rebuild: the spin should
be a shader rotation (uv offset on a ring) rather than a transform the motion lab samples, or the lab needs a
"spinning part" class. Patching numbers won't clear those.

Day 11 (shell). Worked: day 2's backdrop trick (viewportSharedTexture + facing alpha) gives real translucency cheaply;
texture only showed once it had a bump normal and the flames were limited to the outer whorl (v > ~1.0). The +3 s
beats (shy pull-back, tap at the viewer, rib wave, preen) improved the motion report rather than hurting it, once
the shy withdrawal was staggered per arm; all arms moving together broke S18/V2/V3. Didn't: first desert attempt was
invisible because I designed in the wrong units. Measured fact worth keeping: in a BEYOND window the q units span
about -3..+2.5 close up (camera 6 from the door) and about 4x less from home (z 26), so scale q by ~0.25 and design
for both. Dunes only read with an asymmetric profile (long lit windward rise, short shaded slip face).

Day 12 (bloom). Worked: kept everything, added detail only in shaders plus a separate rng (kit.rng(1213)) so existing
random draws (threads, spores, lumps) did not shift; gill grooves needed 32 plates, not 96, to read at that size.
Fungus forest: rows of mushrooms on the ground plane at fixed depths (q.y = base + h/Dk, x = q.x*Dk) works and is
cheap; spores and moss glow must be sparse (noise mask) or it looks like snow. Would rebuild: BEYOND spaces share a lot
(window setup, ground plane, depth fog, rows-at-depth); desert and fungus each copy ~15 lines of it. A small helper
(window(q), groundAt(q), rowAt(q, Dk)) in interiors.js would make the next space a 30-line job.

Tools: tools/interiors/crops-tmp.mjs (never commit) takes CLOSE=6 to put the camera at the door and NOHORROR=1;
crops.mjs upstream could take both. The CopyExternalImageToTexture warning appears on day 7 too, so it is not from
these days.
