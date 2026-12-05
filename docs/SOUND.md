# Sound

The calendar has a low drone under everything and small, dry sounds where things move. It should feel
slow, liminal and uneasy: clean rather than horrific, and never friendly. The horrors move like
stop-motion, so their sounds come in short, separate hits on the frames where a pose changes, never as a
continuous soundtrack.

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

### Clichés kept out

- Stingers: no sudden loud hit on a door opening. The opening's sound is the door's own knock signature.
- Choirs, voices, whispers, breathing.
- Heartbeats or any steady pulse.
- Creaky-door samples used as a creaky door. The creak recordings are cut into short stick-slip slices.
- Music boxes, toy pianos, children's songs, detuned nursery melodies.
- Reversed cymbals, risers, "braams".
- Reverb tails that announce a cathedral. The room is 3.4 s but sits 9 dB down, and only the high partials
  and a few effects reach it.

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
- A slow random walk moves the bed's tone (360 to 700 Hz low-pass) and level (-3 to +2 dB) every 2.5 to 6 s.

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
- **The boards folding**: a long low creak, then a thud 1.05 s later.
- **Horror cues** (`kit.cue`, see `HORROR-CONTRACT.md`, "Sound"): tick, snap, thud, wet, creak, and scrape
  as a held loop that lasts while the cues keep coming.
- **The sonifier**, for horrors that do not cue: it watches up to eight parts (meshes or single instances
  of instanced meshes, most horrors move through instance matrices) in the horror's own space. A jump after
  stillness is a tick or a snap, a fast part stopping dead is a thud. Parts that move in the same frame give
  one sound; at most three a second per horror. Its first `kit.cue` turns the sonifier off for that door.
- **Stereo**: each sound is panned by where it is on screen, the door's place or the cue's point projected
  through the camera, scaled by 0.8.

The master is a limiter (DynamicsCompressor at -3 dB, ratio 20, 1 ms attack) and then the on/off gain.
At most 28 effect voices sound at once.

### The recordings

Made with ElevenLabs sound generation (`eleven_text_to_sound_v2`) by `tools/audio/sfx.mjs`, from the
prompts in `tools/audio/sfx.json`. 16 sounds, several variants each; 37 files shipped.

- The raw MP3s are cached in `tools/audio/raw/` (2.8 MB, committed) with their SHA-256 in the manifest,
  so nothing is generated twice. The script only asks for files that are not there.
- Shipped files are trimmed, loudness-normalised (-20 LUFS, -3 dBTP for one-shots; loops get a fixed gain
  so their wrap is untouched) and encoded to mono Opus in WebM (40 kbit/s, 24 for loops) and MP3 (56, 48
  for loops). Totals: **WebM 408 KB, MP3 804 KB** in `public/audio/`.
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

Renders are made offline from tapes recorded in headless Chrome (`node tools/audio/tape.mjs bed|doors`,
then `node tools/audio/rerender.mjs` to re-render a tape with other levels). Loudness from ffmpeg `ebur128`,
spectrum and repetition from `tools/audio/measure.py bed`.

| Render | Integrated | True peak | Notes |
|---|---|---|---|
| Bed, 60 s, `?elders=pulse` | -24.6 LUFS | -9.6 dBFS | Lightning every 9 s, far more than the page has; LRA 4.8 LU |
| Bed, 300 s, no lightning | -27.3 LUFS | -11.0 dBFS | Beam passing every 9 s |
| Bed and doors 1, 2, 3 | -26.3 LUFS | -5.4 dBFS | Doors opened at 6, 24, 42 s |
| The same, bed only | -29.7 LUFS | -14.2 dBFS | Shows the duck under open doors |
| The same, effects only | -32.3 LUFS | -3.8 dBFS | |

No sample clipped in any render.

- **Spectrum** (60 s bed): 97.2% of the energy below 200 Hz (30 to 60 Hz 67%, 60 to 120 Hz 15%, 120 to
  200 Hz 11%), 0.3% in 1 to 3 kHz from the partials, centroid 70 Hz.
- **Effects against the bed**: the momentary loudness peaks 5 to 6 LU above the bed around each opening
  (door 1: bed median -26.7 before it, peak -20.5 LUFS momentary).
- **No loop**: the envelope's autocorrelation peaks at 3.0 s (0.30 to 0.43): that is the designed E1 beat.
  Past 20 s, longer than any buffer the bed loops, the highest is 0.12 over 60 s and 0.35 over 300 s
  (a looped bed shows close to 1.0). The drift loops never replay the same segment at the same rate.
- **Sync**: in the doors run the first knock of doors 1, 2 and 3 was taped on frames 544, 1847 and 3544,
  the same frames on which the door's visual effect first rose. The rendered onsets fall 6.5 to 12.6 ms
  after the call (the recordings' own attack). A live sound is scheduled at `currentTime`, so it leaves the
  speaker after the context's latency: base 5.8 ms plus output 32 ms in headless Chrome at 44.1 kHz. A
  frame also reaches the screen a frame or two after it is drawn, so the two roughly cancel.
- **First press**: pressing door 1 with no override made the AudioContext, started the sound and played the
  first knock all in the frame the door reacted (frame 90 in the check). The master opens at once on the
  first start so that knock is not faded; the bed fades in over four seconds under it.
- **Control**: toggling stores `off`, suspends the context, and the next visit starts silent;
  `?sound=on` plays without changing the stored value; `?sound=off` stays silent with nothing stored.

Renders (made by the checks, not kept in the repo):

- file:///tmp/sound/bed-60s.wav and file:///tmp/sound/bed-60s.png
- file:///tmp/sound/bed-doors-1-3.wav and file:///tmp/sound/bed-doors-1-3.png
- file:///tmp/sound/bed-300s.wav

## Left to do

- **Listen.** Every level and pick here is from numbers and spectrograms. The bed's balance between the
  synthesised drone and the recorded hold, and the knock levels, want a pair of ears and a laptop speaker.
- The sonifier is tuned on days 1 to 3 only. Horrors with long continuous motion (not pose cuts) may need
  their own `kit.cue` calls to sound right; the contract says how.
- Days that call `kit.cue` for scrape fire it every frame from more than one part with the same key, so the
  parts share one held scrape voice. Passing `id` per part would give each its own.
- Output latency on real hardware has not been measured (headless reports 32 ms). If the knock feels late,
  the fix is a short visual delay, not an earlier sound.
- Safari: the MP3 fallback path is written but has only run in Chrome.
