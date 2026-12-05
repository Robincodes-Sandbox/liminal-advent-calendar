# Reference: craft and biology behind the motion

Companion to `docs/MOTION.md`. That file covers what we already use (Sadako's reversed walk, Botet's yanks, Troy James, the twelve principles, jo-ha-kyu, saccades). This one adds the craft techniques from stop-motion and horror performance, and real biology with formulas.

Method note: every quote below was read on the page named, through a page fetch. Quotes are given as the fetch returned them, so check against the page before you print one anywhere public. Anything I could not read at source is listed at the end.

## 1. Ray Harryhausen

### Seven skeletons against three actors

Quote: "there were seven skeletons fighting three men, with each skeleton having five appendages to move in each frame of film" and "an unprecedented 35 animated movements had to be synchronized with three live actors' movements."
Source: https://animationobsessive.substack.com/p/how-ray-harryhausen-conjured-the

Quote: "On slow days, maybe 13 frames got finished."
Source: same page.

What it means for us: 35 simultaneous decisions per frame is the ceiling he worked to. Each of our creatures should have about five independently clocked channels per limb group (see MOTION.md rule 4), not one global ease. In code, give every appendage its own seeded `frames(t, rate)` clock and its own pose list. A day's work was about half a second of film, so a horror that runs 3 to 5 s should read as the output of roughly 90 to 150 chosen frames, not a curve.

### He counted frames against the actors

Quote: "I had to count each frame of film on the rear projection plate" and "to determine exactly where the actor's sword".
Source: https://animationobsessive.substack.com/p/how-ray-harryhausen-conjured-the

Quote: "sometimes move the model about half a millimeter per frame"
Source: same page.

What it means: contact is planned frame by frame, not found by accident. This supports MOTION.md rule 8. Implementation: where a tentacle meets a wall, lamp or board, author the contact frame explicitly (a `caught` hold of 2 to 4 frames at 30 fps), then the slip. Between contacts, small per-frame moves (a few percent of limb length) are correct; large moves only on yanks.

### Filling time with small movements

Quote: "killing time means that the model action is not completed" and the page describes "fleshing out" time with subtle movements.
Source: https://animationobsessive.substack.com/p/how-ray-harryhausen-conjured-the

What it means: when a skeleton waits for a sword, it does not freeze, it shifts weight. This is the same point as Robin's "too many larger pauses". Rule: while a part holds, run a second-layer micro motion on it (0.5 to 2 percent of limb length, a different clock) so a hold is never a dead stop. The single dead stop per performance stays the exception.

### Rehearsal with numbered jerseys

Quote: "Over three Sundays, we did rehearsals." and "they all wore numbered jerseys" and "fighting thin air, following the movements exactly that we had practiced".
Source: https://animationobsessive.substack.com/p/how-ray-harryhausen-conjured-the

What it means: the live action is choreographed first, the creature is animated to it. For us the "live" element is the room: the door, boards, lamp and the camera. Author the creature's contact beats from the room's geometry first (`tools/interiors/contact.mjs` already finds contacts), then fill in the rest.

### Character comes from how a skeleton moves like a person

Quote: "a skeleton has to move in a way you expect a human to move" and "You have to conceal all the joints to make it appear there is just bone."
Source: https://theasc.com/articles/ray-harryhausen-talks-about-his-cinematic-magic

What it means: the unsettling comes from a known movement vocabulary with something removed. Our horrors should keep one readable human or animal gesture (reach, recoil, peer) done by a body that cannot do it that way. Concretely, give each creature one recognisable gesture and run it with the wrong joint order (see tip-led motion in section 4).

### Slight unreality is the point

Quote: "If you make things too real, sometimes you bring it down to the mundane."
Source: https://animationobsessive.substack.com/p/how-ray-harryhausen-conjured-the

Quote: "makes the model far too sharp in relation to the background" (on a model that looks too crisp against the plate).
Source: https://theasc.com/articles/ray-harryhausen-talks-about-his-cinematic-magic

What it means: do not smooth the stepping out. Keep the visible frame-to-frame change. Where the model looked too sharp he softened it into the plate; we can do the equivalent with a small temporal blur (section 2) and by matching the creature's light and grain to the room so the stepping is the only unreal thing.

### Planning and patience

Quote: "I find it is very important to layout all the major sequences in rough diagram form"
Source: https://theasc.com/articles/ray-harryhausen-talks-about-his-cinematic-magic

Quote: "you get it in a certain pose and that suggests another pose."
Source: https://historyproject.org.uk/interview/ray-harryhausen (auto transcript, wording unreliable)

What it means: author key poses first (3 to 6 per limb per performance), then let each pose suggest the next, which gives the variety between limbs. Implementation: per limb, a seeded list of key poses with unequal gaps (0.15 to 0.7 s) and a different "next pose" chosen by the previous pose's direction, so limbs never repeat each other.

## 2. Other stop-motion and creature work

### Go-motion and motion blur (Tippett, ILM)

Quote: go motion "incorporates motion blur into each frame involving motion."
Source: https://en.wikipedia.org/wiki/Go_motion

Quote: stop motion "can create a distinctive and disorienting staccato effect."
Source: same page.

What it means: this is the opposite choice to Harryhausen's, and it is the one that makes steps read as smooth rather than jittery, which is what Robin asked for. Implementation: when a part is stepped (held on twos or threes), do not teleport it. Render it at a held pose but add a short streak: interpolate the part's position over the last 20 to 35 percent of the held interval (a "smear window") so the jump is a fast move rather than a cut. In three.js, either sub-sample 2 to 3 poses per frame and accumulate, or lerp inside a 1 to 2 frame window with a steep ease-out (`1 - (1-u)^3`). Keep full cuts only for the yank moments.

### Different frame rates for different parts of one body (Across the Spider-Verse)

Quote: "But his jacket is on 4s, his body's on 3s, sometimes other parts of his body are on 2s." and the guitar "it's 6s sometimes."
Source: https://beforesandafters.com/2023/06/17/the-across-the-spider-verse-spider-punk-character-hobie-was-animated-with-different-frame-rates-for-different-parts-of-his-own-body-and-accessories/

Quote: "if a character like him changes very suddenly it pops a lot more." and "people accept it" once the visual language is set.
Source: same page.

What it means: this is close to the on-twos strategy MOTION.md already uses, with numbers. Use hold lengths in frames at 30 fps: thick body 3 to 4 (about 10 fps), mid limbs 2 to 3, thin tips 1 to 2, accessory-like parts (hanging bits, the loose tail) 6. Fix the rates per part for the whole performance. Do not change a part's rate in the middle of a move, since a sudden change "pops". Change rate only at a break, and let that be the event.

### Replacement animation (Laika)

Quote: "The animators use 3-D printing to design and print limitless versions of a character's facial features" "which they swap out with different iterations between each frame to achieve subtle expressions".
Source: https://www.bu.edu/articles/2019/making-the-moon-beast/

Quote: older methods produced "jittery, jerky" films and Laika aimed to make the animation "as perfect as we can."
Source: same page.

What it means: smooth stop-motion is a matter of many tiny, small changes per frame, not fewer. Implementation: keep per-frame increments small (a step under about 4 percent of limb length) except on chosen yanks, and keep the stepped parts on a grid so the viewer's eye can lock onto the rhythm. Eyes and mouths can use replacement: pick from 5 to 8 pre-made shapes per frame instead of tweening, for example swapping an eye's pupil slit width between discrete values.

### The Quays on materiality and light

Quote: "We use virgin olive oil, and oil the eye."
Source: https://bfi.org.uk/interviews/quay-brothers-sanatorium-under-the-sign-of-the-hourglass

Quote: "Sometimes adding a lens approximates movement – you move your head slightly and you get the sense that the space is being animated within."
Source: same page.

Quote: the still sets are animated by "sudden shifts of light".
Source: same page (as the page describes it).

What it means: motion does not have to be geometry. Add a light layer: a slow drift of the key light by a few degrees and wet specular on the eye and any slick surface that flickers on a stepped clock. Cost is low and it gives "the space is moving" without moving the creature.

### Boiling and held frames: when they read as crafted

Not read at source in a form I could quote (see the end). The usable position from the sources above: held frames read as crafted when the rate is consistent per part (the Hobie case) and the step size is small; they read as broken when a part's rate changes mid-move, or the whole frame stalls with nothing else alive.

## 3. Horror performance

### Takako Fuji as Kayako

Quote: "I did ballet from the time I was four until I was about 11." and "I wasn't a great ballet dancer or anything, but it does help with the movements of Kayako."
Source: https://www.joblo.com/interview-takako-fuji/

She names the director as the one who created the movement style: "Shimizu-san."
Source: same page.

What it means: the unsettling crawl is controlled, trained movement bent out of shape, not random. That is the argument for authored, repeatable steps rather than noise. The page has nothing on the croak or butoh, so those stay open.

### Butoh as a movement vocabulary

Quote: "It is traditionally performed in white body makeup with slow hyper-controlled motion."
Source: https://en.wikipedia.org/wiki/Butoh

Quote: "Most butoh exercises use image work to varying degrees" and Butoh Fu is "largely based on incorporating visualizations that directly affect the nervous system."
Source: same page.

Quote: "rolled-up eyes and mouths opened in silent screams"
Source: same page.

What it means: butoh gives a tempo contrast to the yanks: very slow, evenly controlled drift in one part while another jerks. Use it as the thick-body clock: speed under 0.15 body-lengths per second, no ease in or out, with micro tremor (a 3 to 6 Hz, under 0.3 percent amplitude layer). Image work means each limb gets an "image" that sets its motion: pour, pull on a thread, wilt. Name those images in the code per limb so each has a different driver. I found no source tying Sadako to butoh (see the end).

### Doug Jones

Quote: "My challenge is to make this character not look like a guy in a suit." (from a featurette, quoted on the page)
Source: https://www.slashfilm.com/1131730/why-doug-jones-thought-he-was-going-to-ruin-pans-labyrinth

What it means: little beyond intent, since the page has no movement detail. Treat it as the rule that the body underneath must never read as a person; the "not a human in a suit" check is that no two limbs share a rhythm.

### Javier Botet

The pages I read had no quote from Botet about method. One page notes, in its own voice: "Botet can move his joints as he wishes, which is why "Mama" in Mama was more Botet than CGI". Source: https://thedodgy.com/2013/11/22/holy-mama-an-interview-with-javier-botet

What it means: nothing new beyond MOTION.md. The point to keep: real joints bending the wrong way, not a procedural wobble. Add a per-limb "reverse bend" pose option where a joint folds against its natural direction for 3 to 6 frames.

### The Thing (Bottin)

No movement-timing source read. Only a design quote: Winston said "One was to design a creature that was definitely a dog-thing, but at the same time was definitely not a dog." (from the search result, page not opened, so not used as a quote here).

## 4. Octopus arms

### Muscle architecture and constant volume

Quote: "an array of densely packed muscle fibers organized in three main directions" and "closely spaced, alternate layers of longitudinal and transverse muscle fibers," with "two peripheral layers of helical muscles (oblique muscles)."
Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC6793066 (Gutfreund et al., J Neurosci 1998)

Quote: movement and force "is dictated by this constant volume constraint."
Source: same page.

What it means: a hydrostat obeys volume conservation, so any bend or extension is paired with a change in thickness. Formulas for a limb of rest length L0 and radius r0 with a stretch s = L / L0:

- radius from stretch, constant volume: `r = r0 / sqrt(s)`
- under a bend, thicken the inside of the bend: `r_inside = r * (1 + 0.15 * curvature * r)` and thin the outside by the same amount (a visual rule, not from the paper)
- longitudinal contraction thickens and shortens, transverse contraction thins and lengthens. Drive extension by a transverse value `T in [0,1]`: `s = 1 + 0.5*T`, `r = r0 / sqrt(s)`.

Apply this to every tentacle: when a limb extends, its radius must fall; when it is pulled back, it must bulge. This is a cheap and strongly organic cue.

### Bend propagation from base to tip

Quote: reaching uses "a bend traveling from the base of the arm toward the tip," with a wave of muscle activation that precedes it.
Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC6793066

Quote: muscle activity began "300–200 msec before the bend reached the recording site" and the EMG delay between electrodes spaced 2 cm apart was "∼160 msec".
Source: same page.

Quote: natural velocities were "0–50 cm/sec".
Source: same page.

What it means: in a reach, the bend point travels along the arm at roughly 2 cm / 0.16 s = about 12 cm/s for the muscle wave, with the arm tip moving at up to 50 cm/s on a 26 cm arm (the model arm in the paper). So the bend front crosses the arm in about 1 to 2 s and the tip speed peaks late. Code:

```
// bend front position along the limb, u in [0,1], base to tip
front(t) = clamp((t - t0) / T_reach, 0, 1)          // T_reach 0.8 to 1.6 s
// each point at arclength a in [0,1] bends once the front passes it
bend(a, t) = smoothstep(front(t) - w, front(t), a) ... 
//  w = 0.15 to 0.25, a soft front. Points beyond the front stay straight.
// activation leads the bend by 0.2 to 0.3 s: stiffen (reduce wobble) at a > front + lead
```

This is base-to-tip, the "natural" order. MOTION.md rule 5 asks for tip-led limbs for contrast. Use both: reaches follow the octopus order (the front travels base to tip), yanks and drags run tip first. Mixing the two orders per limb gives the variety.

### Stereotyped, with a peripheral program

Quote: "Octopuses reach toward a target in a stereotyped manner using a basic invariant motor structure."
Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC6793066

What it means: each reach has the same shape (bell-shaped tip velocity, bend wave out), scaled in size. Build one reach function and vary its parameters per limb (length, T_reach, w, lead) rather than hand-animating each. The shared shape is what makes the variation read as one creature.

### Suckers: attach, hold, release

Quote: "the infundibular part changes its shape, from a conical shape to a completely flat shape."
Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC3672162 (Tramacere et al.)

Quote: "Contraction (black arrow) of acetabular radial muscles creates suction."
Source: same page.

Quote: "the protuberance maintains contact with the upper part of the sidewalls of the orifice," held by passive elastic force with no muscle active, for "over extended periods of time."
Source: same page.

Quote: the infundibular circular muscles contract "in order to release the seal." and "The contraction of the acetabular circular muscles increases the pressure in the acetabulum".
Source: same page.

Caveat from the page: the sequence is a hypothesis from morphology and ultrasound, with no durations given.

What it means: a sucker is a state machine with four states. Suggested timings (mine, not from the paper) at 30 fps:

```
state: open(cone) -> flatten (3-5 frames) -> seal+suck (4-8 frames, cup depth rises) -> hold (static, no motion) -> release (2-3 frames, quick pop, rim flares out then relaxes)
```

Drive each sucker by its own timer offset from its neighbour by 2 to 6 frames, in order along the arm, base to tip, with 15 percent random jitter, so they "ripple" rather than switch together. A held sucker does not move at all, which gives a clear static cue next to moving ones. On release, add a 1 to 2 frame flare in the rim radius (x1.3) and a tiny jump in the limb.

## 5. Viscous masses and bubbling mud

### Spreading of a viscous mass: the t^(1/8) law

Quote (the governing equation and similarity solution, from a paper that restates Huppert 1982): "rS (t) = ξS (βV 3 )1/8 t1/8" with "β = g∆ρ/(3µ)" and "ξS = (210 /34 π 3 )1/8 = 0.894...".
Source: https://warwick.ac.uk/fac/sci/maths/people/staff/tball/publications/similarity_preprint.pdf (Ball and Huppert, restating Huppert 1982, J. Fluid Mech. 121, 43-58). The PDF text I read was decoded locally with `pdftotext`.

Same page, the profile: "ψ(z) = (3/16)1/3 (1 − z 2 )1/3" and the aspect ratio "γ = 0.594(β 3 V )−1/8 t−3/8".

Formulas, for a fixed volume V released instantly onto a flat surface (axisymmetric):

```
beta = g * drho / (3 * mu)
R(t) = 0.894 * (beta * V^3)^(1/8) * t^(1/8)
h(r,t) = xiS^(2/3) * (V/beta)^(1/4) * t^(-1/4) * (3/16)^(1/3) * (1 - (r/R)^2)^(1/3)
height_at_centre h(0,t) = 0.594 * R(t) * (beta^3 V)^(-1/8) * t^(-3/8)   // aspect ratio times R
```

What it means: the front moves fast at first and then barely at all: R grows as t^(1/8), so at t = 0.1 s versus 4 s the radius ratio is (1/40)^(1/8) = 0.63, hence 63 percent of the final radius is reached in the first 2.5 percent of the time. For a 3 to 5 s animation, a lump that is meant to keep pushing out must be fed (more volume), because a bare drop stalls. The profile is a dome: `(1 - x^2)^(1/3)`, steep at the rim.

Feeding it: the paper's family has volume growing as q t^α (α = 0 is the fixed volume, α = 1 is a steady flux). Page: https://cambridge.org/core/journals/journal-of-fluid-mechanics/article/propagation-of-twodimensional-and-axisymmetric-viscous-gravity-currents-over-a-rigid-horizontal-surface/84F12436224D90DC80344AEFC94427F8 says the critical exponent "αc" is 3 for an axisymmetric current. The porous medium paper at https://arxiv.org/pdf/physics/0512168v1 gives "r ∼ t(α+1)/4" for that medium, which is a different problem (not used). For a fed viscous current the standard result is `R ∝ t^((3*alpha+1)/8)` (my derivation from Huppert's similarity form, not read at source). With α = 1 that gives R ∝ t^(1/2), a mass that keeps spreading at a falling speed.

Implementation for our mass: do not use a single t^(1/8). Use `R(t) = R0 + A * (t / T)^p` with p = 0.125 for a stall, p = 0.5 for a fed push, and switch between the two as surges. A "surge" is a step in the feed rate: `q(t) = q0 * (1 + 3 * pulse(t))` where `pulse` is a 0.3 to 0.6 s bump. Each surge restarts a fast-then-stalling front, and the sequence of surges gives the lurching growth.

### Bubbles in mud: ascent, dimple, thinning, many holes, fast hole growth

Quote: "bubbles ascend through the mud as elliptical caps that develop a dimple at the apex" (abstract).
Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC11289644 (Rudolph et al., Royal Society Open Science 2024)

Quote: "the fluid overlying the bubble is deformed upward into a hemispherical thin sheet that undergoes thinning".
Source: same page.

Quote: "multiple holes appear within less than 1 ms" and "the number of holes appears to grow linearly in time" and, in the abstract, "multiple holes, which form at a near-constant rate and in quick succession."
Source: same page.

Quote: "the terminal hole expansion rate depends only on the surface tension and the density of the film". The text gives the Taylor-Culick speed as `u = sqrt(2 * sigma / (rho * H))` with H the film thickness; the page's rendering lost the root, so the form is the standard one, not a verbatim copy. Example from the page: 0.29 m/s for H = 1 mm. Measured terminal hole speeds: "24–54 cm/s" at one vent and "57–93 cm/s" in lab mud.
Source: same page.

Quote: holes reach constant speed "after a few milliseconds".
Source: same page.

What it means (the timings are the useful part):

- Rise: a bubble is a dimpled cap, wider than tall (aspect about 1.5 to 2 : 1), not a sphere. Model it as an ellipsoid with a dent on the top that deepens as it nears the surface.
- Swell and thin: the dome of mud above it swells upward into a thin skin over about 0.3 to 0.8 s. Drive thickness `H(t) = H0 * (1 - k * smoothstep(0, 1, tn))`, with `tn` the normalised swell time. Colour or opacity rises as H falls.
- Burst: a burst is not one crack. Seed 3 to 7 holes over 1 to 3 frames, offset from the apex, at a near-constant rate (the page says the count grows linearly). Each hole grows at near-constant speed, which at 30 fps is 1 to 3 cm per frame for the 0.3 to 0.9 m/s quoted. Holes meet and leave filament strings.
- Real bursts last milliseconds, far below one frame. For our screen that means the burst is a hard cut on a frame, and the filament after-life (2 to 6 frames of collapsing strings) is where the animation lives. Hold the burst frame one frame longer than natural for readability.

### Lava lamp and mud pot as non-linear growth references

I did not read a source on lava lamps or on mud pots as a whole, so no quotes here. The mud paper above covers the mud case. For the lamp, the rule I would use from the bubble material is the same: slow, pulsed filling, a dimple, a neck, a break.

## 6. The most useful findings, for code

See the report that accompanied this file. A short list:

1. Per-part frame rates 6 / 4 / 3 / 2 and never change one mid-move.
2. Held frames get a smear window (a fast move over the last 20 to 35 percent of the hold) so steps read as smooth, not jittery.
3. A hold is never dead: second-layer micro motion on a different clock, 0.5 to 2 percent of limb length.
4. Octopus reach: a bend front travelling base to tip in 0.8 to 1.6 s, with activation leading by 0.2 to 0.3 s.
5. One reach shape, parameterised per limb, for variety within one creature.
6. Constant volume: radius = r0 / sqrt(stretch). Extension thins, retraction bulges.
7. Suckers as a 4-state machine, rippled base to tip with 2 to 6 frame offsets, held ones perfectly still.
8. Viscous front: R ~ t^(1/8) stalls; feed it in surges to restart the push. Dome profile `(1 - x^2)^(1/3)`.
9. Mud bubble: elliptical cap with a dimple, a thinning skin, then 3 to 7 holes in 1 to 3 frames, then filament strings that carry the animation.
10. Contact beats authored frame by frame, with the creature animated to the room.
11. A reverse-bend joint pose for 3 to 6 frames (the human gesture done wrongly).
12. A light and wet-specular layer on its own stepped clock, so the space moves too.

## Not read at source

- Harryhausen: the Dynamation definition from his own mouth (the Foundation site returned HTTP 425, the ASC piece did not define it), a first-hand quote on the 1963 skeleton timing in his own words beyond what the Animation Obsessive piece reports, and the exact "dream world" quote (I found only a search summary of the CBC page, not the page).
- The Harryhausen interview transcript at historyproject.org.uk was read to 100,000 of 200,358 characters, and its text is machine-generated, so those quotes are weak.
- Willis O'Brien: no page read.
- Phil Tippett: no first-hand interview read; only the Wikipedia article on go motion. Dennis Muren's ASC piece was in the search results but not opened.
- Jan Švankmajer: only search summaries, no page read.
- Brothers Quay: BFI interview read, but it said nothing on timing, frame rate or jerk.
- Laika: only the BU article, with nothing on twos versus ones or tentacle motion.
- "On twos" and "boiling" as a craft debate: the Spider-Verse sources above cover rates but not the word "boil". The Creative Bloq and Gizmodo Beveridge interview were in search results but not opened.
- Takako Fuji on the croak and the crawl: the only page read has nothing on either. Butoh and Sadako: no source ties them; the film-history search result mentioned Rie Ino as a kabuki actress and repeated the reversed-walk story already in MOTION.md.
- Doug Jones: no first-hand description of creature movement (NPR transcript timed out, Slashfilm article had no movement quotes).
- Javier Botet: no quote about his own method on any page read. The Dread Central Mama movement test and the Mara interview were in search results but not opened.
- Rob Bottin and The Thing: no movement source read. Mimic and Flatwoods: not searched.
- Octopus suckers: the Tramacere paper gives no timings, so the frame counts in section 4 are mine. The Sumbre 2001 and Levy and Hochner reviews (on fixed "joints" where two waves meet) were seen in search summaries only.
- Huppert 1982 itself is paywalled. The t^(1/8) law and constants come from a later paper that restates it (Ball and Huppert). The fed-current exponent `(3*alpha+1)/8` is my own derivation and must be checked before it is relied on. Lava lamps and mud pots as whole systems: not read.
