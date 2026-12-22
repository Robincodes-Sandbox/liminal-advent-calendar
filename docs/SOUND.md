# Sound

The calendar has a low drone under everything, a slow drone that reads as music, and far-off thunder,
rumbles and the odd roar of something very large. Doors open with a rusty creak and a real thud. Each
horror has its own material (flesh, ooze, stalk, panel, bone, metal), its own voice (gurgles, shrieks,
wet pops) as punctuation on its moves, and a quiet discordant motif on its own instrument while its door
is open. The horrors move like stop-motion, so their sounds come in short, separate hits on the frames
where a pose changes, never as a continuous soundtrack. Everything in the background stays subdued.

## How to switch it on

- Sound is **on by default**. It starts on the first press or key anywhere on the page and fades in over
  four seconds. Nothing plays before that, so browsers' autoplay rules are never in the way.
- The control is top right, "Sound: on" / "Sound: off", in the same italic IM Fell English as the count.
  The choice is kept in `localStorage` under `liminal-advent:sound`.
- `?sound=off` and `?sound=on` override it for one visit without changing the stored choice.
  `?sound=on` also starts at once where autoplay is allowed (the headless checks run with it allowed).
- When the tab is hidden the AudioContext is suspended, and it resumes when the tab comes back.
- `window.__sound` (also `__advent.sound`) has `state()`, `level()`, `tape()`, `log()` (with `?soundlog`)
  and `setEnabled(on)`.

Examples:

- https://liminal-advent-calendar.projects.localhost/?sound=on
- https://liminal-advent-calendar.projects.localhost/?sound=on&elders=pulse (lightning every 9 s)
- https://liminal-advent-calendar.projects.localhost/?sound=off

## Research

The direction comes from composers and sound designers who make dread out of restraint. Every quotation
below was checked word for word against the page it links to on 5 December 2026.

### Ben Frost

Frost wants the low end felt in the body rather than heard in the ears: "When there is a low transient I
don't want it to hit me in my shoulders, I want it in my ankles." The sentence before it: "I want there to
be more extreme relationships between things."
([Stereogum](https://stereogum.com/1680914/qa-ben-frost-talks-auroras-violent-beauty-the-nature-of-rhythm-and-bringing-noise-to-dance-music/interviews))

Used here: the door knocks and thuds are almost all below 200 Hz (the chosen knock and thud recordings
have spectral centroids of 33 to 78 Hz), and the bed sits under them rather than competing.

### Mica Levi (Under the Skin)

"A lot of it's microtonal – and I like that, it sounds like unison." And: "Instead of the 12 tones we're
used to, it's wavering in between them, and [using] the clashes that they create".
([BFI, Sight and Sound](https://www.bfi.org.uk/news-opinion/sight-sound-magazine/interviews/away-picture-mica-levi-her-under-skin-soundtrack))

Used here: the drone's root is E1 (41.2 Hz) against a copy a third of a hertz sharp, so it beats once every
three seconds, with an F2 a semitone above the octave E2 rubbing against it. The high partials drift a few
cents and bend with the lighthouse beam.

### Hildur Guðnadóttir and Sam Slater (Chernobyl)

"We intended to use the building as an instrument." They recorded the Ignalina power plant with Chris
Watson and built the score from that material.
([Sound on Sound](https://www.soundonsound.com/people/hildur-gudnadottir-sam-slater))

Used here: the recorded layers are of the place the calendar implies, a steel hold and a hull at night
(`drone-hold`, `sea-hull`, `hull-groan`), rather than of instruments.

### Akira Yamaoka (Silent Hill)

"Rather than simply writing scary music, I wanted to express loneliness, sadness, anxiety, and the
psychological aspects of fear".
([MusicRadar](https://www.musicradar.com/artists/rather-than-simply-writing-scary-music-i-wanted-to-express-loneliness-sadness-anxiety-and-the-psychological-aspects-of-fear-we-speak-to-video-game-horror-soundtrack-godfather-akira-yamaoka-about-the-legacy-of-silent-hill))

Used here: the bed is lonely rather than scary. No melody, no pulse, nothing that resolves.

### Martin Stig Andersen (Limbo)

"The more identity the sounds had, the more I would distort them," and "So I wouldn't include sounds that
gave too strong associations."
([Game Developer](https://www.gamedeveloper.com/audio/-i-limbo-i-sound-design-ambiguity-is-the-key-to-atmosphere))
On the analogue processing: it "helped specific sounds to be loud without actually being loud".
([Designing Sound, 2011](https://designingsound.org/2011/08/01/limbo-exclusive-interview-with-martin-stig-andersen/))

Used here: every recording is low-passed, slowed (playback rates 0.6 to 1.0) and cut to slices, so a knock
reads as "something heavy on wood" and never as a sample of a door. Effects stay a few LU above the bed
instead of jumping out.

### Lustmord

"Regardless of low-bitrate downloads or anything like that, I know that most people don't have the kind of
soundsystem that can reproduce that level of bass."
([FACT, 2010](https://factmag.com/2010/11/03/lustmord-the-last-heretic/2))

Used here: most people will hear this on laptop speakers, which play almost nothing below 100 Hz. A
sawtooth on the same E1 through a moving 190 Hz low-pass gives the drone harmonics a small speaker can
play, so the drone is still there when its fundamental is not.

### Infrasound

Vic Tandy, at Coventry University, on his "ghost" in a lab: "the presence of infrasound at or about 19
Hertz may explain apparitions."
([Times Higher Education](https://www.timeshighereducation.com/node/27482))
Sarah Angliss's concert experiment with infrasound under live music was more careful: "when the infrasound
is present, people did report more feelings of unease, a sense of presence," and "It was a tantalising but
inconclusive result".
([Infrasonic – haunted music?](https://www.sarahangliss.com/?p=27293))

Used here: **not** used. Browser audio goes to speakers that cannot play 19 Hz, and energy down there only
eats headroom and pumps the limiter. The bed is high-passed at 28 Hz (before that, brown noise put half the
bed's energy below 30 Hz).

### Restraint, silence and stingers

Randy Thom: "Starving the eye will inevitably bring the ear, and therefore the imagination, more into
play." ([filmsound.org](https://filmsound.org/articles/designing_for_sound.htm))

David Ireland (University of Leeds): "Drones (sustained notes or repeated figures) also effectively help
shape tense atmospheres." and "Sudden silence can work similarly, as in Oppenheimer during the
test-detonation of a nuclear bomb." He also notes that sudden loud bursts "(stingers) that work like jump
scares also often feature".
([The Conversation](https://theconversation.com/what-makes-a-film-score-frightening-expert-explains-the-techniques-that-build-tension-and-make-us-jump-216121))

Used here: an open door does not add a sound, it takes one away. The bed ducks about 5 dB and darkens when a
door opens, so the horror's small sounds have room.

### What changed on 5 December

Robin asked for a creaking door, voices and music (5 Dec 2026: wood creaking, really rusty, real thuds; a
discordant motif per entity on its own instrument, in the background; thunder, rumbles and deep roars; "it
can make things shriek and scream and gurgle"). So the earlier rules against creaky-door samples, voices
and music boxes are dropped. What still holds:

- No stinger on a door opening. The door's own creak and thud are the event.
- No heartbeats or steady pulse, no risers or "braams". Day 3 is the exception since 7 Dec (D129): Robin asked for "a
  pulsing sort of drum bass" there.
- Voices are punctuation on a move, never a bed: one per horror, then that horror rests for seconds.
- The motif, the roars and the rumbles stay well under the effects (see Measurements).
- The room is 3.4 s but sits 9 dB down.

## How it is built

All of it is in `public/js/audio/`; the sound owns nothing else apart from the hooks listed below.

| File | What it does |
|---|---|
| `engine.js` | The Web Audio graph: bed, effects, limiter. Every call takes an explicit time, so it renders offline too. |
| `sound.js` | The live side: AudioContext on the first press, scene feed, control, storage, visibility, tape. |
| `assets.js` | Loads `public/audio/manifest.json` and the recordings, Opus in WebM or MP3, after the sound starts. |
| `sonify.js` | Listens to a horror's motion when that horror does not cue sounds itself. |
| `render.js` | Renders a tape offline to a 16-bit WAV. |

Hooks outside the folder, kept small:

- `calendar/knocks.js` `onsets()`: every knock signature move whose moment falls in the frame, echoes
  included, with a wave's board order.
- `calendar/doors.js`: `onKnock` (from `onsets`, called right after the visual effect is played, in the
  same update) and `onContact` (board pressure). `onCue` was already there for `kit.cue`.
- `main.js`: passes the three hooks to the director, imports `sound.js` after `ready`, calls
  `sound.update()` after each render.
- `index.html`: the `#sound` button and its style.

### The bed

Stage levels are in `MIX` at the top of `engine.js` (dB), so a part can be soloed when rendering:

- **Drone** (-30): E1 41.2 Hz and 41.53 Hz (a three-second beat), B1, E2 (triangle), F2. Each level wanders
  on an LFO; the periods (23.7, 37.1, 51.3, 29.9, 71.9 s) share no common factor.
- **Saw** (-29): E1 sawtooth through a 190 Hz low-pass whose cutoff wanders, for small speakers.
- **Sea** (-15): brown noise low-passed at 105 Hz, its playback rate wandering so the 17.3 s buffer never
  lines up with itself. **Band** (-14): the same at 240 Hz, band-passed, 23.9 s buffer.
- **Layers** (-11): the ElevenLabs `drone-hold` and `sea-hull` loops through a 420 Hz low-pass, played as
  drift loops: 8 to 18 s segments from random offsets at rates of 0.93 to 1.02, crossfaded over 4 s.
- **High partials** (-44): 1174.7, 1318.5, 1864.7, 2489 Hz, each one silent most of the time and swelling
  rarely (a rectified LFO, periods 47.9 to 97.1 s), plus a narrow band of air near 2.3 kHz.
- **Drone music** (-21): the `drone-music` recording, a slow low organ-like drone, through an 1100 Hz
  low-pass as a drift loop (rates 0.995 to 1.005, 6 s crossfades). It follows the walk's level, rises with
  lightning and drops 4 dB under an open door.
- **Far bus** (-6, under the bed level): every 35 to 80 s a distant rumble (`far-rumble` or `thunder`,
  rate 0.6 to 0.8, 150 to 220 Hz low-pass); every 75 to 160 s a roar of something huge (`roar`, rate 0.5
  to 0.68, 170 to 260 Hz low-pass, an echo 14 dB down and `sub-rumble` under it), kept 12 s clear of
  lightning. Thunder after lightning goes through the same bus.
- A slow random walk moves the bed's tone (360 to 700 Hz low-pass) and level (-3 to +2 dB) every 2.5 to 6 s.
- The whole bed sits at -5 dB (`MIX.bed`).

The bed reacts to the scene ten times a second:

- **Lightning** (`elders.strength`): the bed opens up (+4 dB and a brighter low-pass at full strength).
  1.4 to 3.2 s after a flash passes 0.3, the `thunder` recording rolls in at a 320 Hz low-pass, with
  `sub-rumble` 0.4 s ahead of it.
- **Lighthouse beam** (`glareU`): the high partials rise about 2 dB and bend up to 14 cents sharp, and the
  sea and the layers brighten.
- **An open door**: the bed ducks 5 dB, the low-pass drops by almost half, the partials go 6 dB down and
  20 cents flat.

### Effects

- **Door knocks**, one per signature move, on the frame the visual starts (see Sync below): `give` (knock
  and a low thud), `push` (sub thud and the thud recording), `jerk` (tick and a creak slice), `wave` (a
  small knock per board at its own moment, quantised to 12 fps, panned across the door), `knock`, `lift`
  (latch), `shiver` and `tremble` (rattles), `flare` (a hum), `flicker`, `lurch` (thud and a hull groan),
  and the emits: rust and paint (grit), drip, dust and spore (a filtered hush), suck (a rising hush),
  fibre (a tiny tick). Echoes play at half strength.
- **Pressing the boards** (`onContact`): a soft press on first contact, a short creak slice when the
  pressure jumps, never more than one creak every 1.4 s.
- **The door opening** (`fold`), timed to the 1.2 s fold (a jolt to 0.36 by 0.14 s, a hold, then an
  accelerating swing to a dead stop). Robin, 2026-12-05: the old one "sounds a bit like a creaky sort of
  spring"; he wants "proper, heavy, wooden ... really rusty hinges ... cracking and creaking under the
  strain", varying per door. The recorded hinge played with a rising rate was a thin whine whose peak climbed
  from about 1.1 to 1.8 kHz through the swing (spectral centroid 1.3 to 1.9 kHz): the spring. Now the creak
  is synthesised (`creakBuffer` in `engine.js`, about 1 ms, cached per door): a stick-slip pulse train (a few
  slips a second through the jolt and hold, each its own groan; then a wandering 18 to 80 a second, with one
  to three catches where it sticks and lurches) rings four wood body modes (95 Hz to 1.6 kHz) and, where the
  rust bites (one to three spans of 70 to 220 ms), runs at 150 to 260 a second through an iron ring at 0.85
  to 1.25 kHz for a short rough squeal. Two to five fibre cracks on the jolt. `door-strain` stays under it,
  the recorded hinge only as a slowed grain on the jolt, then `door-thud` at 1.18 s with a synthesised sub
  and a settle creak 0.25 to 0.45 s after. Every number is drawn from a seed on the day. Offline renders
  (`renderTape` with a `start` and one `fold` call, the bed muted): swing centroid now 270 to 830 Hz
  by door, 80 to 500 Hz holding 26 to 72% of the swing's energy and 500 Hz to 1.5 kHz 12 to 54%, no rising
  glide in the peak.
- **Horror cues** (`kit.cue`, see `HORROR-CONTRACT.md`, "Sound"): tick, snap, thud, wet, creak, crumble,
  and scrape as a held loop that lasts while the cues keep coming. `rumble` is door 24's alone: the
  `sub-rumble` recording (low-passed at 160 Hz, 2.6 s) under `hull-groan` (700 Hz, 2.4 s), cued once as the
  calendar starts to shake. Each day has a material in
  `DAY_MATERIAL` (`engine.js`), and `MATERIALS` maps every cue kind to layered recordings for it (name,
  level, rate range, slice and filter). The synthesised clicks only stand in until the recordings load.
- **Materials for days 1 to 5**: 1 flesh (`wet-click`, `flesh-slap`, `sucker`), 2 ooze (`bubble`,
  `squelch`, `slither`), 3 stalk (`stalk`, `stem-snap`), 4 panel (`panel-clack`, `creak`), 5 bone
  (`bone-click`, `knock`). Days 6 to 24 reuse the six families, plus metal (`rust-scrape`, `scratch`).
- **Voices** (`VOICES` in `engine.js`): a cue of a listed kind at or above a strength sets off one voice
  from the material's list, then that horror rests for a few seconds. Flesh gurgles or shrieks (rest 5 to
  10 s), ooze gurgles (2.5 to 6 s), stalk pops eyes and sometimes shrieks (1.2 to 3 s), panel chitters,
  bone wails, metal shrieks. They play through the effects bus with a little room, under the limiter.
- **Motifs** (`MOTIFS` in `engine.js`): while a horror's door is open its motif drifts in over a few
  seconds and stays 24 s after the horror is gone. Day 1 strings (a detuned cello sliding), day 2 a reed
  organ wheezing a cluster, day 3 bowed glass (two recordings on B and F together), day 4 a prepared
  piano, day 5 bowed metal. Days 6 to 24 share these and add reeds and a music box at half speed; day 24
  has strings and reeds. The motif bus is high-passed at 90 Hz and low-passed at 2.6 kHz, at -27 dB.
  Motif files are fetched only when their door opens.
- **Day 10's spirits** (D120; Robin, 7 Dec, note 090010: *"go lots of ghost noises"*): while the seven
  spirits circle under the galleon, soft moans and whistles that overlap. The galleon cues them straight to
  the kit at times fixed by the spirits' paths, from where each spirit's head is: a `moan` as the first,
  third, fifth and seventh go over her side (2.75 to 3.35 s), a `whistle` each time one sweeps round the
  near end of its circle, under her bow (ten, 4.04 to 5.39 s), a `moan` as each one-lap spirit rounds the far
  end, under her waist (5.29 to 5.71 s) and
  as the second and sixth climb back aboard (6.26 and 6.5 s): twenty in all. The score (`score.js`, day 10)
  plays `ghost-moan` sliding down 2.5 semitones over 2.1 s and `ghost-whistle` bending up 2.5 semitones over
  1.3 s, each at the next pitch of its own short row (six for the moans, seven for the whistles) so the
  overlaps never sound in unison, through the day's effects bus with its small send to the room. So D94's
  cut silences them with the rest of the day. Two new recordings (`sfx.json`: `ghost-moan` variants 2 and
  3, `ghost-whistle` 1 to 3), lazy, fetched when door 10 opens. Nobody has listened to them; the checks are
  offline renders (Measurements).
- **Day 3's drum and bass** (D129; Robin, 7 Dec, note 150846: *"slightly creepy rhythms ... a pulsing sort of
  drum bass ... a bit more gentle"*): the violin score is replaced by a pulse synthesised in the engine
  (`k.tone` in `engine.js`: a felt kick, a sine falling from 110 to 46 Hz with its second harmonic; a bass of
  two detuned saws through a closing lowpass with a quiet sine under them and one an octave up), at 112 to the
  minute in B. The tempo puts a downbeat on the bud's dead stop (the thud at 1.38 s) and the head's first jerk
  (2.45 s) two beats after it. From the thud, bars of eight eighths: a kick on 1 and 3, ghost taps 35 ms late
  on the third and sixth eighths, the bass on every eighth (the unaccented ones 30 ms late) accented 3 + 3 + 2,
  the last accent a semitone up in the first bar and a tritone up in the second. Before the thud, two low beats
  and a pickup under the crawl. Each jerk of the head (2.45 and 3.12 s, the second off the grid) adds a kick and
  a bass note a semitone up. At the wrong-angle tilt (4.72 s) the pulse drops out to one low B bending a
  quarter-tone flat and comes back on the next downbeat (5.66 s); at settle three last beats slow and fall a
  semitone. Under it, both bowed glass recordings (B and F) at -20 dB, lowpassed at 1.5 kHz. The stalk sounds
  on day 3 use a softer, duller copy (`MATERIALS.bouquet`, 4 to 6 dB down) and no eye-pops or shrieks; days 12
  and 15 keep `stalk`. Nobody has listened to it; the checks are offline renders (Measurements).
- **The sonifier**, for horrors that do not cue: it watches up to eight parts (meshes or single instances
  of instanced meshes, most horrors move through instance matrices) in the horror's own space. A jump after
  stillness is a tick or a snap, a fast part stopping dead is a thud. Parts that move in the same frame give
  one sound; at most three a second per horror. Its first `kit.cue` turns the sonifier off for that door.
- **Stereo**: each sound is panned by where it is on screen, the door's place or the cue's point projected
  through the camera, scaled by 0.8.

The master is a limiter (DynamicsCompressor at -3 dB, ratio 20, 1 ms attack), a soft clip (straight below
-6 dBFS, a tanh knee to a -3.3 dBFS ceiling, 4x oversampled) that catches what the compressor's attack
lets through, and then the on/off gain.
At most 28 effect voices sound at once.

### The recordings

Made with ElevenLabs sound generation (`eleven_text_to_sound_v2`) by `tools/audio/sfx.mjs`, from the
prompts in `tools/audio/sfx.json`. 43 sounds, several variants each; 93 files shipped.

- The raw MP3s are cached in `tools/audio/raw/` (10 MB, committed) with their SHA-256 in the manifest,
  so nothing is generated twice. The script only asks for files that are not there.
- Shipped files are trimmed, loudness-normalised (-20 LUFS, -3 dBTP for one-shots; loops get a fixed gain
  so their wrap is untouched) and encoded to mono Opus in WebM (40 kbit/s, 24 for loops) and MP3 (56, 48
  for loops; motifs, fetched only when their door opens, at 16 and 40). Totals: **WebM 1569 KB, MP3
  2570 KB** in `public/audio/`. What loads at start is the WebM set without the motifs.
- A bug in the encode chain made 21 shipped files almost silent before 5 Dec, among them every `roar`,
  `thunder`, `far-rumble`, `sub-rumble` and `hull-groan`: a fade-out with `st=0` came after the second
  `areverse`, so everything after the first millisecond was cut. The fade is now a fade-in on the reversed
  signal. All 93 files were re-encoded and checked; the quietest one-shot RMS is now -23 dB.
- `public/audio/manifest.json` holds each sound's prompt, what it is for, the request, the date, why that
  variant was picked, and the bytes of each file.
- Nothing is fetched before the first press. The bed and the synthesised effects play straight away; each
  recording takes over from its synthesised stand-in once it has loaded.
- To regenerate or add one: edit `sfx.json`, then
  `source ~/.config/elevenlabs/env && node tools/audio/sfx.mjs [name]`, and `--measure` to decode the
  candidates to `/tmp/sound/cand/` with spectrograms and numbers.

The picks were made by measurement and spectrogram, not by ear (the agent that made them cannot listen).
Rejected: `tick` 1 and 4 (near silent, peaks of -45 and -49 dBFS), `thud` 3 (a second hit 285 ms before the
main one), `press` 1 (attack 366 ms late), `drone-hold` 2 and 3 (a 3 dB jump at the loop point). Robin
should listen to the shipped variants; changing a pick is one line in `sfx.json`.

## Measurements

Renders are made offline from tapes recorded in headless Chrome (`node tools/audio/tape.mjs bed|bed300|doors`,
then `node tools/audio/rerender.mjs` to re-render a tape with other levels or from a later second).
Loudness from ffmpeg `ebur128`, spectrum and repetition from `tools/audio/measure.py bed`. The doors run
opens doors 1 to 5 at 6, 40, 74, 108 and 142 s and lasts 176 s. Measured 5 Dec 2026.

| Render | Integrated | True peak | Notes |
|---|---|---|---|
| Bed, 60 s, `?elders=pulse` | -29.2 LUFS | -13.9 dBFS | Lightning every 9 s, far more than the page has |
| Bed, 300 s | -30.2 LUFS | -13.7 dBFS | Rumbles and roars as scheduled, no forced lightning |
| Bed, 300 s, far bus alone | -40.5 LUFS | -21.4 dBFS | Ten events peaking near -22 dBFS |
| Bed, 300 s, drone music alone | -37.4 LUFS | -24.7 dBFS | |
| Doors 1 to 5, full mix | -29.6 LUFS | -4.1 dBFS | |
| The same, bed alone | -30.5 LUFS | -13.2 dBFS | Momentary median -31.1, 95th -26.9 |
| The same, effects alone | -28.7 LUFS | -4.4 dBFS | Momentary max -20.4, 95th -23.3 |
| The same, motif alone | -41.2 LUFS | -24.8 dBFS | Momentary max -33.7 |
| Door 1 opening, 30 s | -28.1 LUFS | -5.5 dBFS | From 4 s |
| Door 2 opening, 30 s | -28.3 LUFS | -4.1 dBFS | From 38 s |
| Door 3 opening, 30 s | -29.3 LUFS | -7.9 dBFS | From 72 s |
| Door 4 opening, 30 s | -27.6 LUFS | -8.4 dBFS | From 106 s |
| Door 5 opening, 30 s | -27.4 LUFS | -5.2 dBFS | From 140 s |

No sample clipped in any render, and every true peak is under -3 dBFS. Before the soft clip and a lower
`lurch` thud, day 2's lurch reached -1.2 dBFS true peak.

- **Bed against effects**: the effects' loudest moments are 10.7 LU above the bed's median and 6.5 LU above
  its 95th percentile. The motif peaks 13 LU under the effects and 2.6 LU under the bed's median.
- **Voices**: in the doors run, qualifying cues came 4 times on day 1, 12 on day 2, 14 on day 3 and 6 each
  on days 4 and 5, so each horror speaks at least once and the rests keep it to a few.
- **Spectrum** (60 s bed): 97.2% of the energy below 200 Hz, 0.3% in 1 to 3 kHz from the partials,
  centroid 74 Hz.
- **No loop**: the envelope's autocorrelation peaks at 3.0 s (0.29 over 60 s, 0.36 over 300 s): that is the
  designed E1 beat. Past 20 s the highest is 0.20 over 60 s and 0.32 over 300 s (a looped bed shows close
  to 1.0).
- **Page**: loads with no console errors (Chrome prints a `CopyExternalImageToTexture` warning that master
  prints too). `?sound=off` makes no AudioContext and fetches only the four sound modules, no recordings.
  `?sound=on` with door 3 opened fetched `motif-glass-1` and `-2` and no other motif.
- **Sync**: the earlier checks still hold (first knock on the frame the door's visual rises, onsets 6.5 to
  12.6 ms after the call, headless output latency 32 ms).

Renders (made by the checks, not kept in the repo):

- file:///tmp/sound/bed-60s.wav
- file:///tmp/sound/bed-300s.wav and file:///tmp/sound/bed300-far.wav
- file:///tmp/sound/bed-doors-1-5.wav
- file:///tmp/sound/door-1.wav to file:///tmp/sound/door-5.wav

## Left to do

- **Listen.** Every level and pick here is from numbers and spectrograms, including the door creaks, the
  voices and the motifs. The variants, the voice levels and how often they speak want a pair of ears and a
  laptop speaker. Changing a pick is one line in `sfx.json`; levels are in `MIX`, `MATERIALS` and `VOICES`.
- Days 6 to 24 have materials, voices and motifs from the shared families but have not been heard or
  measured on their own.
- The sonifier is tuned on days 1 to 3 only. Horrors with long continuous motion (not pose cuts) may need
  their own `kit.cue` calls to sound right; the contract says how.
- Days that call `kit.cue` for scrape fire it every frame from more than one part with the same key, so the
  parts share one held scrape voice. Passing `id` per part would give each its own.
- Output latency on real hardware has not been measured (headless reports 32 ms). If the knock feels late,
  the fix is a short visual delay, not an earlier sound.
- Safari: the MP3 fallback path is written but has only run in Chrome.

## Doors 19 through 23, 14 December

The five scores in `public/js/audio/score.js` follow the entity cues. D90 and the existing per-door
fade apply. All the recordings come from the current bank.

| Door | Movement | Sound |
|---|---|---|
| 19 | Drops land, ropes land, it surges down the door and along the seams, it goes over the sill | A pitched drip for each drop, a short low gurgle for each pour, a bowed bass a quarter-tone lower at each surge, and at the sill the gurgle and the bowed bass sliding down |
| 20 | Shell is knocked and chipped from inside, the cap goes, the neck slips out in stages, one gape, drawn back | Marimba rising to the cap, a slap, suction a step lower at each slip, one bowed string bent flat under the gape, a low marimba note as the shell is drawn back (round 14) |
| 21 | Wheels engage, conductor cuts off, ensemble answers | Three detuned choir entries and a low crotale |
| 22 | Pleats open, tether arrests the flight | Short prepared piano notes and scratches, then a falling harp note |
| 23 | Lure hangs alone, the fish passes side-on, the lure goes out and the jaw shuts in the dark | Three vibraphone notes for the lure alone, a low splash as the fish comes out, a lower vibraphone note under dry ticks as the jaw drops and the teeth stand, cut with the light; two bone clicks 45 ms apart and a lower splash in the dark; one quiet note as it goes home (round 14, r14-d23) |

Measured with `tools/audio/motifs.mjs --plan "19@1,20@13,21@26,22@37,23@48" --seconds 61 --name doors-19-23`.
The first render put 13.4 dB between the strongest and weakest motifs. After balancing the parts, the
range was 1.5 dB. The full mix peaked at −3.80 dBFS. No samples clipped in the mix or any of the three
stems. This is a browser recording rendered offline. Listening on speakers is still outstanding.

### Door 19, round 14 (14 December)

The ooze was rebuilt (`horrors/day19-ooze.js`) and its cues mean different things, so the score was reworked
with the same three recordings and the same bus. `tick` is a drop landing on the floor: one pitched drip, the run
of intervals Codex wrote (it was on `wet`). `wet` is a rope landing or the pool taking it: a short gurgle,
low-passed at 900 Hz, falling. `creak` is a surge down the door or along a seam: a bowed bass note of 0.9 s that
starts a quarter-tone under the last one and slides a quarter-tone further, no closer than 0.4 s apart. `thud` is
the one time it goes over the sill: Codex's gurgle and bowed bass sliding down, unchanged, and it cuts a surge
note still sounding. `snap` (a neck breaking, a rope starting or letting go) is left to the ooze's own squelch.

Measured with `tools/audio/motifs.mjs --plan "19@1" --seconds 13 --name r14-d19-c`: 16 notes scheduled, none
stopped, no sample clipped in the mix or any stem, mix peak -3.46 dBFS, motif level (L90) -39.0 dBFS. In one run
with doors 20 and 23 as they stood on this branch (`--plan "19@1,20@13,23@26"`, before the surge notes were raised
4 dB) door 19 read -39.1 against -35.3 and -36.2. The note at the sill alone reads -37.0 over its own 1.85 s; the
surge notes sit about 7 dB under it (-43.9 to -44.3) and pull the door's 90th percentile down. They were left
under the sill note on purpose. Nobody has listened to it.

### Door 23, round 14 (14 December)

Door 23's score was rewritten in round 14 to the seadevil's script (agent r14-d23). Measured with
`tools/audio/motifs.mjs --plan "22@1,23@14" --seconds 27 --name r14-d23-b`: 11 notes scheduled for door 23
(vibraphone at 0.19, 1.52 and 2.18 s of the performance, splash at 3.15, vibraphone at 4.45, ticks at 5.07 and
5.22, two clicks at 6.28 and a splash at 6.36, vibraphone at 8.6), motif level -35.6 dBFS against door 22's
-36.1, mix peak -3.73 dBFS, no samples clipped in the mix or the stems. An offline render only: nobody has
listened to it.
