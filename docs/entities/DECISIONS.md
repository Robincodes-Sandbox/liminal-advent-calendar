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
| D17 | 11 | Follow-through of arms carried by a travelling shell: judged on screen, or in the shell's frame | In the shell's frame (part.frame, as day 7's fingers in the palm's, D14): S12 passes on 5 of 7 arms (thick end 1 to 3 frames ahead of the tip, travelling in 40 to 73% of moving seconds); 24 of 25 | `?decide=D17:alt`, on screen: the shell moves the arms' roots 2.0 to 2.6 px a frame against the tips' own 0.7 to 1.5, so S12 reads lag 0 on all 7; 23 of 25 |
| D18 | 11 | Counterpoint (S15) at 73% against 75%: the arms and eye ride the shell, so they accent when it lurches | Keep the arms smooth (CARRY 0.5): S15 73%, every other check passes, 24 of 25 | `?decide=D18:alt`, CARRY 0.75: S15 76%, but the arms whip: J1 roughness 0.38, S17 crossing 4.3%, V3 0.23, S22 7 of 9 snaps cued; 21 of 25 |
| D19 | 3 | While the stalks wrap round each other (D13), a stalk curving round another lies across it on screen and both are pushed at once: score each pair as separate limbs, or the stalks as one organ | One organ (group `stalks`, as D14's fingers), each stalk judged in the bud's frame, and the contact declared (ENTITY-SYSTEM.md, "A declared contact"): 25 of 25, V2 23% with 55 samples excused. The stem is still scored against every stalk, and tools/chains.mjs checks that no stalk or eye passes through another. A declared wake does not fit: some pair is pressed in all 60 samples across the performance, so the wake would switch V2 off for the whole of day 3 | `?decide=D19:alt`: every pair of stalks scored on screen as separate limbs, in world space: 22 of 25 (S17 3.1%, S18 15.0%, V2 37%). The crossings are the scan stalk riding over stalks 3 and 4, and the flap is the contact pushing both stalks at once: 60 of the 89 shared flap samples are pairs within 20 mm of touching |
