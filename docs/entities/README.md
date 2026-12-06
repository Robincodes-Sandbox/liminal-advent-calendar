# Entity specs, round 7

What has to exist for each of the 24 entities, written from first principles so each can be rebuilt on the
shared entity system (`public/js/entities`, ticket #96). One file per day, all in the same shape: the idea,
Robin's words with note and frame, anatomy, static state, beat script, hover and click, light, sound cues,
what to keep and drop, open questions.

Robin, typed 6 Dec: *"back to basics - rebuild all entities from first principles, learn from what needs to
exist for each, create unified design system for all ... they can move out of the room to grow i.e. floating
in front of the calendar so they're not limited by size ... note 1 and the slime blob are good ... use cutting
edge animation techniques to preserve e.g. muscle mass, movement, highest quality skeletal physics etc"*.

Fixed this round: rooms, sound, the calendar, doors and world. Days 1 and 2 are the quality bar and are not
rebuilt. Nothing adds a light at run time. Room requests in the notes (days 3, 5, 8, 10, 12) are recorded in
each spec and deferred.

## The 24

| Day | Entity | Idea | Status | Biggest gap |
|---|---|---|---|---|
| [1](day01.md) | The knot | Seven tentacles round one eye | The bar | None; slight clipping accepted |
| [2](day02.md) | The bubbling mass | Green jelly wells up and sheets down the doors | The bar | Robin's 233423 asks: look around, luminous |
| [3](day03.md) | The bouquet | A bud opens into petals and eyed stalks, puffs pollen | WIP on r6-a, 22/25 | Too random and jerky; needs key poses, more petals, branchlets |
| [4](day04.md) | The present | A gift flies out, unties, unfolds into a crown of eyes, grapples the calendar | WIP on r6-b fails clip | Feelers as limbs; 3x size without passing through the front |
| [5](day05.md) | The maw-flower | A bud shoots out and opens into a searching mouth | a9eaade, passes all | Port only |
| [6](day06.md) | Moths | A glowing swarm circles wide in front of the calendar | e267c22, 24/25 | Ring to the full 2x now the limit is lifted |
| [7](day07.md) | The fingers | A bony hand with fingers on its fingers searches the calendar | 9e83269; r7-sys rebuilding | Grown fingers cross; too regular |
| [8](day08.md) | The long one | A ten-eyed eel swirls out of the top wide door | 369b253 | "isn't terribly clear": silhouette, rim, simpler skin |
| [9](day09.md) | The bell | A purple-gassed jellyfish pulses out on a tie, ringed by sharp light | c1cd0db, b8c7da8; crashes | Run-time PointLight; fake light and shadow |
| [10](day10.md) | The tide | A grey sea pours down the calendar with silver fish and a fluke | 92edaed | The tail request is ambiguous; load time |
| [11](day11.md) | The shell | A shimmering shell spins out and its soft tenant peeks | 353197d | S12, S16, S17 on the arms |
| [12](day12.md) | The bloom | Mushrooms punch up and breathe spores | b5e3f9c | More detail only |
| [13](day13.md) | The wheels | Burnished gimbal rings full of eyes, whirling blades | af81789 | The fast spin fails smoothness checks |
| [14](day14.md) | The neck | Too-many-eyed head on a frilled neck rises from a shaft | db3d453, 24/25 | S15 counterpoint |
| [15](day15.md) | The nest | A net of eggs dashes out and throws guy lines | 90000ee, 24/25 | S15 counterpoint |
| [16](day16.md) | The coral | Coral grows, leans out, polyps turn | a99e21f, 21/25 | V1 to V4: branches lack variety |
| [17](day17.md) | The diver | A helmet walks on six tentacles, eyes at the portholes | 12a9abc, 18/25 | Legs cross (S17/S18); diver or "the hole" |
| [18](day18.md) | The antlers | A mound grows forking antlers with eyes on the tips | f630fdc, accepted | Port only |
| [19](day19.md) | The drip | Tar strands drip; an eye opens in the big drop | 5dd04cf, 24/26, accepted | Port only |
| [20](day20.md) | The egg | An egg cracks and a winged thing rises | fdff464, 20/25, accepted | Stiff wings |
| [21](day21.md) | The choir | A rose of singing hoods turns like a lock round a conductor | fb978ff, 25/25 | Port only |
| [22](day22.md) | The fold beast | A paper packet unfolds into a beast caught on a cord | 0efc810, 23/25 | V2 43%: neighbouring limbs alike |
| [23](day23.md) | The lure | An anglerfish follows its lure out and strikes | f051f4e, 25/25 by grouping | S15/S16 fail ungrouped (#80) |
| [24](day24.md) | The last door | A door inside the door, a vast eye, wheels, arms | c415091, 25/25 | Port; "old bridge tentacle" unclear |

## Recurring anatomy

Nine patterns cover every entity. Each is a part type the shared system should provide once, with its own
solver or spring, so a day is assembled from parts and driven by its beat script.

| Pattern | Days | What the system needs |
|---|---|---|
| Skeletal limb | 7, 14, 20 (wing spars), 21 (conductor's neck), 22 (paper creases) | Rigid bones, hinge joints with angle limits, IK to a target (FABRIK or CCD) for reaches and taps, keyed poses with holds. Where a skin covers bones, volume-keeping skinning (dual quaternion, or radius scaled against stretch) for Robin's "preserve muscle mass". |
| Tentacle or frond chain | 1, 3 (stalks), 4 (feelers), 9 (fronds), 11 (arms), 15 (threads), 16 and 12 (runners), 17 (legs), 24 (arms) | A chain of points with length constraints and one spring per chain, tip leading root (mass lag), tapered sweep with underside and instanced suckers, contact through keepOut, a job per limb dealt from the action repertoire so neighbours differ. |
| Soft body | 2, 9 (bell), 10 (sea and falls), 18 (mound), 19 (tar) | Metaball field or height field over the panel, volume kept as it spreads or stretches, the viewportSharedTexture refraction backdrop for jelly and glass. |
| Swarm and particles | 6 (moths), 3 (pollen), 10 (spray), 12 (spores) | Instanced agents with their own clocks in one update, short-lived bursts. |
| Eye | Every day but 10, 12 and 16; 6 has painted eye-spots and 22 ink eyes on paper | One eye part (eye.js), kit.follow for the pointer, saccades and holds, lids, the odd one that looks away. |
| Shell or hard surface | 4 (box), 11 (shell), 13 (rings), 17 (helmet), 20 (egg), 21 (rings), 24 (door and wheels) | Rigid transforms and hinges, nested shells of radius so parts cannot intersect, a "spinning part" (shader spin or a lab class), metal and nacre materials. |
| Petals | 3, 5 | A sheet on two or three bones: peel tip first, swing from the base, overshoot, grow while opening. |
| Branching | 12, 16, 18 | A recursive tree whose timing is set by thickness (trunk late, tips lead), growth level by level with a snap per fork. |
| Eel or fish | 8, 10 (fish), 23 | A follow-the-leader spine with a travelling wave or kick train head to tail, a distinct head shape, a strong rim to read in the dark. |

## Rebuild order and batching

r7-sys builds day 7 first on the new system (#96): it proves the skeletal limb, the beat script and the eye
part. After it lands, four agents work in parallel, one per anatomy family, so each pattern is built once and
reused inside its batch. Inside a batch the order is: the day with the biggest gap from Robin first, fixes next,
ports last.

| Agent | Family | Days, in order | Why this order |
|---|---|---|---|
| A | Skeletal limbs | 22, 14, 20, 21, 17 | 22 is the only skeletal day with a variety failure; 14 and 20 reuse its joints; 21's neck and 17's walking legs come last. |
| B | Chains, fronds and petals | 9, 3, 11, 5, 15, 24 | 9 crashes and is Robin's biggest list; 3 is the WIP he has commented on most; 11 needs the chain fixes; 5, 15 and 24 are ports. |
| C | Hard surfaces and branching | 4, 13, 16, 12, 18 | 4 is the largest unfinished brief (box folds plus grappling feelers); 13 needs the spinning part; 16 needs variety; 12 and 18 are ports. |
| D | Soft body, fluid, swarm and fish | 10, 8, 23, 6, 19 | 10 and 8 are Robin's open asks; 23 needs the restagger; 6 and 19 are ports. |

Day 4's feelers are tentacle chains; agent C should take the chain part from agent B rather than build its own.
Day 17's legs are chains too; agent A takes them from B. Every batch checks its days against the motion lab,
`tools/clip.mjs` and Robin's frames before landing.

## Open questions for Robin

1. Day 10: "Get rid of that tail" then "Have that tail coming out at the top" (233423 +136s, +149s). Move the
   fluke to the top of the calendar, or remove it?
2. Day 24: "cover the old bridge tentacle" (153426). A slip, or something specific?
3. Day 9: real cast light and shadows were asked for, and a shadow-casting light is the crash suspect. Fake it
   (dim hook, glow, light decal, soft shadow quad), or allow one shared shadowless light made at startup?
4. Day 4: 3x the whole way, or 3x closed and 1.6 to 2x once the crown opens?
5. Day 13: spin the whirling rings in the shader, or have the motion checks exempt spinning parts?
6. Day 7: measure only the five main fingers in the motion checks?
7. Days 14 to 24 have no voice notes of their own: which should leave the room and grow in front of the
   calendar? Each spec carries a proposal.
8. Day 17: keep the diver, or return to HORRORS.md's "the hole"?
9. Day 20: keep the wings stiff (accepted in #72), or let them bend along their spars?
10. Day 2: patch the 233423 asks (look around, more luminous, less random) this round, or keep it frozen?
11. Rooms: the green fog (3), a better background (5), hazy green clouds (8), ocean to the horizon (10) and the
    fungus forest (12, on r6-c a23b5cf) all wait under "keep all rooms the same". Confirm.
12. Portrait framing (#81): entities that leave the room leave the 390 by 844 frame. Accept, or scale outside
    the room to the viewport?
