# Entity decisions, round 7

Robin, 6 Dec 2026: "I'm cool with your decisions! Just make sure we can easily revert any individual one back if I want".
The open questions in README.md were decided by the coordinator on that basis.

## How each one stays revertible
- Every decision has a key in `public/js/entities/decisions.js` (one object, one key per decision, the chosen value
  and the alternative both implemented). Flipping a key restores the other option; nothing else changes.
- For testing, a URL overrides a key without editing anything: `?decide=D3:alt` (several: `D3:alt,D8:alt`).
- Each decision lands in its own commit, message starting "Decision Dn:", so `git revert` also works on its own.
- An entity rebuilt on the system reads its decisions from that file only, never hard-codes the choice.

| Key | Day | Question | Decided | Alternative kept behind the flag |
|---|---|---|---|---|
| D1 | 10 | "Get rid of that tail" then "have that tail coming out at the top" (233423 +136s, +149s) | The tail moves: it rises out of the top of the calendar | Tail removed entirely |
| D2 | 24 | "cover the old bridge tentacle" (153426) | Read as a transcription slip, as #47 did; the build stays as it is | none needed; reopen if Robin says what he meant |
| D3 | 9 | Real cast light and shadows vs the crash | Faked: emissive, the dim hook, a light decal on the surfaces it faces, a soft contact-shadow quad. No light is added at run time | One shared shadowless point light created at startup and switched on for day 9 |
| D4 | 4 | Present size | 3x the whole way, out of its room and floating in front of the calendar | 3x closed, 1.6-2x once the crown opens |
| D5 | 14-24 | Which leave the room and grow | Each spec's proposal stands | Per day: stays in its room (one key per day, D5.14 ... D5.24) |
| D6 | 17 | Diver or "the hole" | Robin decided, 6 Dec: keep the diver, the creature inside an ominous squid whose tentacles hang down limply (day17.md) | The walking six-legged diver of 12a9abc |
| D7 | 20 | Wings | They bend along their spars with the skeletal physics | Stiff wings as accepted in #72 |
| D8 | all | Entities outside the room on a phone (portrait, #81) | Scaled to keep the whole entity inside the viewport while out of the room | Same size as desktop, allowed to leave the frame |
| D9 | 7 | Motion checks on the fingers | Checks measure the five main fingers; grown sub-fingers are exempt and declared by the entity | Every finger measured |
| D10 | 13 | Whirling rings vs motion checks | Rings spin as rigid parts declared exempt from the jerk checks, still measured for clipping | Rings spun in the shader |
| D11 | 2 | Patch the 233423 asks (look around more, more luminous) or keep frozen | Frozen as the bar; Robin, 6 Dec: "the slime blob are good" | The 233423 asks applied |
| D12 | 3, 5, 8, 10, 12 | Room requests (green fog, background, hazy clouds, ocean to the horizon, fungus forest) | Deferred: "keep all rooms, sound etc same for now" | Not a flag: these come back when rooms reopen |
| D13 | 3 | "the stalks overlap ... they kind of clip through each other ... they can kind of be curving around each other" (112246) | Held at day 3 as approved until Robin has looked: the wrap fails S17, S18, S22 and V2 on day 3's script | The stalks wrap round each other (makeChains): no stalk or eye inside another at any frame |
| D15 | 9 | The fronds hang from the bell, so each lurch carries them all and they stream back together: hold that against the counterpoint and variety checks, or declare it | Declared as a wake (ENTITY-SYSTEM.md, "A declared wake"): from the first lurch to the yank, and from the release through three of a frond tip's time constants, 3.70 s of the 9; measured over the rest: S15 88%, V2 33%, V3 0.18, 25 of 25 | `?decide=D15:alt`, every frame measured: 22 of 25 (S15 45%, V2 54%, V3 0.67), the fronds moving alike and in step with the bell, as their attachment makes them |
| D16 | 9 | The four oral arms hang inside the curtain of fronds: measured with the fronds as one hanging mass, or as limbs of their own | One hanging mass (motion group `tendrils`): day 9 passes 25 of 25 | `?decide=D16:alt`, group `arms`: seen from the front they cross the fronds in front of them, 23 of 25 (S17 crossing 18.0%, S18 kissing 11.1%) |
| D20 | 8 | The long one slides along a curved track (coil, loop, rear), so every stretch of its body turns with the track at once: judge each stretch in world space, or in the frame of the track it rides | Each stretch gives the track's frame at its first point (`part.frame`, as day 7's fingers give the palm's, D14): x to the side, y on towards the tail, z its back. Judged on its own bending: 25 of 25, V2 29% | `?decide=D20:alt`, world space: 24 of 25, V2 71%: sliding round the loop turns every stretch together, so they all read as sweeping at once |
