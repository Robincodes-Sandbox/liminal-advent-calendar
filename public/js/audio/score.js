/**
 * The motifs played in time with the entities (D90): one instrument and one idea a day, its notes placed on
 * the entity's own cues as they fire and on its phases, so the music moves when it moves. The engine
 * (engine.js) calls start() when the entity's clock passes 0, cue() at the exact time of each cue it fires,
 * and end() when it starts to settle. Figures that run on after a cue are grouped and cancelled by the next
 * cue, so nothing plays on past the movement. Notes go through the day's own bus, which the engine fades in
 * 0.2 s when the entity is cut by another door (D94).
 *
 * k.note(P, name, at, o) plays a recorded one-shot (tools/audio/sfx.json, the inst-* entries): o.rate,
 * o.rateTo (a glide over the note), o.level in dB about a common loudness, o.len, o.fadeIn, o.fadeOut,
 * o.pick (variant), o.group (for k.cancel), o.fx (the entity's voice bus, not the motif's), o.dirty (through a
 * soft distortion). Pitches are rates: k.r(n) is n semitones, n = 0.5 a quarter-tone.
 */
import { chosen } from '../entities/decisions.js';

const r = (n) => 2 ** (n / 12);
// a cue must be this far after the last note of the same kind to sound again
// the prepared piano recording is a run of attacks 0.1 s apart: one note is its first 0.09 s, longer when slowed
const one = (n) => 0.09 / r(n);
// the tuba recording blows twice, 0.18 s apart: one note is the first blast, from 25 ms in, where it has spoken
const blat = (n) => 0.145 / r(n);
const gap = (P, kind, at, s) => { if (at - (P.last[kind] ?? -9) < s) return false; P.last[kind] = at; return true; };

/* D129 (Robin, voice note 2026-12-07-150846: "slightly creepy rhythms ... a pulsing sort of drum bass ... a bit more
 * gentle"): day 3's sound as a soft drum and bass pulse, synthesised (k.tone), at 112 to the minute so that the bud's
 * dead stop (the thud at 1.38 s) is a downbeat and the head's first jerk (2.45 s) lands two beats after it. Bars of
 * eight eighths: a felt kick on 1 and 3, ghost taps dragging 35 ms late on the third and sixth eighths, the bass on
 * every eighth (the unaccented ones 30 ms late) accented 3 + 3 + 2, the last accent a semitone up in the first bar
 * and a tritone up in the second. The crawl before the stop is two low beats and a pickup. Each jerk of the head
 * adds a kick and a bass note a semitone up (the second lands off the grid). At the wrong-angle tilt the pulse drops
 * out to one low B bending a quarter-tone flat, and comes back on the next downbeat; as it settles, three last beats
 * slow and fall away. Under it all, quiet and dull, the day's bowed glass on B and F. */
const B1 = 61.74, BEAT = 0.535, E = BEAT / 2, THUD3 = 1.38;
function bar(P, at, k, n) {
  const top = n % 2 ? 6 : 1;
  for (let i = 0; i < 8; i++) {
    const t = at + i * E, acc = i === 0 || i === 3 || i === 6;
    if (i === 0 || i === 4) k.tone(P, t, { kind: 'kick', f: 110, f1: 46, len: 0.5, level: i ? -9 : -5, group: 'pulse' });
    if (i === 2 || i === 5) k.tone(P, t + 0.035, { kind: 'kick', f: 190, f1: 95, len: 0.16, level: -19, group: 'pulse' });
    k.tone(P, t + (acc ? 0 : 0.03), { f: B1 * r(i === 6 ? top : 0), len: acc ? 0.42 : 0.2, level: acc ? -4 : -15, lp: acc ? 900 : 550, group: 'pulse' });
  }
}
const BOUQUET = {
  gain: 2,
  names: ['motif-glass'],
  start(P, at, k) {
    const T0 = at + THUD3;
    k.tone(P, T0 - 2 * BEAT, { kind: 'kick', f: 100, f1: 46, len: 0.45, level: -15, group: 'crawl' });
    k.tone(P, T0 - BEAT, { kind: 'kick', f: 105, f1: 46, len: 0.45, level: -11, group: 'crawl' });
    k.tone(P, T0 - BEAT, { f: B1, len: 0.3, level: -16, lp: 420, group: 'crawl' });
    k.tone(P, T0 - E + 0.035, { kind: 'kick', f: 190, f1: 95, len: 0.16, level: -18, group: 'crawl' });
  },
  cue(P, name, s, at, k) {
    const ct = at - P.off;
    if (name === 'thud' && s >= 0.7 && P.T0 === undefined) {
      P.T0 = at;
      k.cancel(P, 'crawl', at);
      // both glass recordings, B and F (the bank fills in the order they load, so neither pick alone is a fixed pitch)
      for (const i of [0, 1]) k.note(P, 'motif-glass', at - 0.2, { pick: i, from: 3, len: 6.4, fadeIn: 1.2, fadeOut: 1.5, lp: 1500, level: -20, group: 'glass' });
      bar(P, at, k, 0);
      bar(P, at + 8 * E, k, 1);
      return;
    }
    if (name !== 'snap' || P.T0 === undefined || P.tilted) return;
    if (s >= 0.44 && s < 0.55 && (Math.abs(ct - 2.45) < 0.12 || Math.abs(ct - 3.12) < 0.12) && gap(P, 'jerk', at, 0.4)) {
      k.tone(P, at, { kind: 'kick', f: 120, f1: 50, len: 0.4, level: -7 });
      k.tone(P, at, { f: B1 * r(1), len: 0.32, level: -6, lp: 800 });
    }
    if (s >= 0.55 && ct > 4.4 && ct < 5.4) {
      P.tilted = true;
      k.cancel(P, 'pulse', at);
      k.tone(P, at, { f: B1, fTo: B1 * r(-0.5), len: 1.0, level: -5, lp: 380, fadeIn: 0.02, fadeOut: 0.35 });
      bar(P, P.T0 + Math.ceil((at + 0.5 - P.T0) / (8 * E)) * 8 * E, k, 2);
    }
  },
  end(P, at, k) {
    k.cancel(P, 'pulse', at);
    for (const [d, n, l] of [[0.2, 0, -8], [0.75, 0, -12], [1.45, -1, -17]]) {
      k.tone(P, at + d, { kind: 'kick', f: 105, f1: 46, len: 0.45, level: l - 2 });
      k.tone(P, at + d, { f: B1 * r(n), len: 0.5, level: l, lp: 450 });
    }
    k.release(P, 'glass', at + 0.4, 1.4);
  },
};

// gain: the day's trim in dB, so the motifs sit at one loudness across the days and under each entity's own sounds
// (measured with tools/audio/motifs.py: L90 about -34 dBFS, at least 3 dB under the day's effects)
export const SCORES = {
  // The knot: a double bass. A snap pizzicato on each thud and snap, walking a small set of pitches; under each
  // run of scrapes one long bowed note sliding down.
  1: {
    gain: -4,
    names: ['inst-bass', 'inst-bassbow'],
    start(P, at, k) { k.note(P, 'inst-bass', at, { pick: 1, rate: r(-2), level: -6 }); },
    cue(P, name, s, at, k) {
      if ((name === 'thud' || name === 'snap') && s >= 0.3 && gap(P, 'pz', at, 0.15)) {
        const step = [0, 1, -2, 3, -1, 2][P.n++ % 6];
        k.note(P, 'inst-bass', at, { pick: P.n & 1, rate: r(step + (P.n % 3 === 2 ? 0.5 : 0)), level: -4 + 6 * (s - 0.5) });
      }
      if (name === 'scrape' && gap(P, 'bow', at, 0.4)) {
        // a run of scrapes is one call every frame; the first of a run starts the slide
        if (at - (P.scr ?? -9) > 0.3) k.note(P, 'inst-bassbow', at, { from: 0.45, rate: r(1), rateTo: r(-3), len: 1.6, fadeIn: 0.12, fadeOut: 0.7, level: -10 });
      }
      if (name === 'scrape') P.scr = at;
    },
    end(P, at, k) { k.note(P, 'inst-bass', at, { pick: 1, rate: r(-5), level: -8 }); },
  },

  // The bubbling mass: a flutter-tongued tuba. Low blurts on the wells, each a semitone under the last; the
  // big snap and the thud get a falling pair.
  2: {
    gain: -5,
    names: ['inst-tuba'],
    cue(P, name, s, at, k) {
      if (name === 'wet' && s >= 0.3 && gap(P, 'w', at, 0.25)) {
        const n = 2 - (P.n++ % 8);
        k.note(P, 'inst-tuba', at, { from: 0.025, rate: r(n), len: blat(n), fadeOut: 0.04, level: -7 + 8 * (s - 0.4) });
      }
      if ((name === 'snap' || name === 'thud') && s >= 0.5 && gap(P, 'big', at, 0.3)) {
        k.cancel(P, 'fig', at);
        k.note(P, 'inst-tuba', at, { from: 0.025, rate: r(-5), len: blat(-5), fadeOut: 0.04, level: -2 });
        k.note(P, 'inst-tuba', at + 0.33, { from: 0.025, rate: r(-6.5), len: blat(-6.5), fadeOut: 0.04, level: -5, group: 'fig' });
      }
    },
  },

  // The bouquet (D129): a soft drum and bass pulse in B at 112 to the minute, its downbeat on the bud's dead stop (see
  // BOUQUET above). D129 alt, the violin: a glassy plucked harmonic on each flick, climbing a whole-tone scale and
  // dropping back; on the thud, a held harmonic with a second a quarter-tone off.
  3: chosen('D129') ? BOUQUET : {
    gain: -3,
    names: ['inst-violin', 'inst-violinhold'],
    cue(P, name, s, at, k) {
      if (name === 'snap' && gap(P, 'f', at, 0.12)) {
        const step = (P.n++ % 6) * 2 - 6;
        k.note(P, 'inst-violin', at, { pick: P.n & 1, rate: r(step), level: -9 + 8 * (s - 0.4) });
      }
      if (name === 'thud' && gap(P, 'h', at, 1)) {
        k.note(P, 'inst-violinhold', at, { from: 0.2, rate: r(-2), len: 2.2, fadeIn: 0.25, fadeOut: 0.8, level: -11 });
        k.note(P, 'inst-violinhold', at + 0.04, { from: 0.2, rate: r(-1.5), len: 2.0, fadeIn: 0.4, fadeOut: 0.8, level: -15 });
      }
    },
    end(P, at, k) { k.note(P, 'inst-violin', at, { pick: 0, rate: r(-7), level: -12 }); },
  },

  // The present: a prepared piano. A muted thunk on each creak, clack and wet, stepping up in whole tones;
  // a low cluster on the thud and again as it settles.
  4: {
    gain: 3,
    names: ['inst-piano'],
    cue(P, name, s, at, k) {
      if (name === 'thud') {
        for (const n of [-12, -11, -9.5]) k.note(P, 'inst-piano', at, { rate: r(n), len: one(n), fadeOut: 0.03, level: -2 });
        return;
      }
      if (gap(P, 'p', at, 0.15)) { const n = -4 + 2 * (P.n++ % 5); k.note(P, 'inst-piano', at, { rate: r(n), len: one(n), fadeOut: 0.03, level: -6 + 6 * (s - 0.4) }); }
    },
    end(P, at, k) { for (const n of [-14, -13, -11.5]) k.note(P, 'inst-piano', at, { rate: r(n), len: one(n), fadeOut: 0.03, level: -8 }); },
  },

  // The maw-flower: two trombones a quarter-tone apart, swelling as it opens and with each pulse, sliding down
  // with the sweep; a short low note on each snap.
  5: {
    gain: -4,
    names: ['inst-trombone'],
    start(P, at, k) { pair(P, at, k, 0, 0, -9); },
    cue(P, name, s, at, k) {
      if (name === 'thud' && gap(P, 'pair', at, 0.5)) pair(P, at, k, -2, -4, -5);
      else if (name === 'snap' && s >= 0.5 && gap(P, 's', at, 0.3)) k.note(P, 'inst-trombone', at, { from: 0.7, rate: r(-7), len: 0.45, fadeOut: 0.15, level: -7 });
    },
  },

  // The moths with the figure: an alto flute, a breathy flutter note on each moth reaching the figure,
  // turning round a small set of pitches. The figure's wail is D91.
  6: {
    gain: 2,
    names: ['inst-flute', 'figure-wail', 'inst-violinhold', 'inst-choir', 'inst-bassbow'],
    cue(P, name, s, at, k) {
      if (chosen('D116') && (name === 'stare' || name === 'away')) {
        // (D116) the stare: on each 'stare' pulse (about every 1.9 s) a layer of a held violin harmonic, a choir
        // through the soft distortion and a low bowed drone, each slow in and overlapping the next, the violin a
        // semitone higher each time and the choir drifting down a quarter-tone, louder as it builds. On 'away', the
        // look-away, all of it goes in 0.2 s
        if (name === 'away') { k.release(P, 'stare', at, 0.2); return; }
        const n = P.sn = (P.sn ?? -1) + 1, lv = -18 + 12 * Math.min(1, s);
        k.note(P, 'inst-bassbow', at, { group: 'stare', from: 0.3, rate: r(-5), rateTo: r(-6), len: 2.5, fadeIn: 0.7, fadeOut: 0.8, level: lv });
        k.note(P, 'inst-violinhold', at + 0.05, { group: 'stare', from: 0.2, rate: r(-2 + n), len: 2.7, fadeIn: 0.9, fadeOut: 0.9, level: lv - 3 });
        k.note(P, 'inst-choir', at + 0.1, { group: 'stare', dirty: true, rate: r(-5 - 0.5 * n), len: 3.0, fadeIn: 1.2, fadeOut: 1.0, level: lv - 5 });
        return;
      }
      if (name === 'tick' && gap(P, 't', at, 0.15)) {
        const step = [0, 3, 1, 4, 2, 5, 1][P.n++ % 7];
        k.note(P, 'inst-flute', at, { rate: r(step), level: -10 + 10 * (s - 0.2) });
      }
      if (!chosen('D91')) return;
      // the figure lifts its arms (the lift cue, the day's first snap) and wails through the release and the
      // letting go; if the lift is missed, the release (the day's only thud) starts it. Keyed to the cues, so it
      // follows the script's clock wherever the lift falls (D80 moves it)
      if ((name === 'snap' || name === 'thud') && !P.wailed) {
        P.wailed = true;
        k.note(P, 'figure-wail', at, { fx: true, pick: 0, rate: r(-1), len: 2.3, fadeIn: 0.06, fadeOut: 0.9, level: -3 });
        k.note(P, 'figure-wail', at + 0.07, { fx: true, pick: 1, rate: r(-1.6), len: 2.1, fadeIn: 0.1, fadeOut: 0.9, level: -11 });
      }
    },
  },

  // The fingers: a frame drum and a low tom. Each tap is a tom on the beat and two drum hits after it on the
  // off-beats (half a beat, then a beat and a half), cut short by the next tap; an accent on the snaps and the thud
  // (the flammed drum take).
  7: {
    gain: -5,
    names: ['inst-drum', 'inst-tom'],
    cue(P, name, s, at, k) {
      const B = 0.36;
      if ((name === 'tick' || name === 'creak') && gap(P, 'tap', at, 0.18)) {
        k.cancel(P, 'fig', at);
        k.note(P, 'inst-tom', at, { rate: r(-2 + (P.n++ % 3)), len: 0.25, fadeOut: 0.08, level: -4 + 6 * (s - 0.3) });
        k.note(P, 'inst-drum', at + B / 2, { pick: 1, len: 0.2, fadeOut: 0.06, level: -6, group: 'fig' });
        k.note(P, 'inst-drum', at + 1.5 * B, { pick: 1, rate: r(-3), len: 0.2, fadeOut: 0.06, level: -8, group: 'fig' });
      }
      if ((name === 'snap' || name === 'thud') && gap(P, 'acc', at, 0.08)) {
        k.cancel(P, 'fig', at);
        k.note(P, 'inst-drum', at, { pick: 0, rate: r(-5), level: name === 'thud' ? 0 : -3 });
        k.note(P, 'inst-tom', at + 0.025, { rate: r(-6), len: 0.3, level: -5 });
      }
    },
  },

  // The long one: two muted trumpets a quarter-tone apart. A low held pair as it starts, the pair bending apart
  // on the big moves, a short blare on each hard snap.
  8: {
    gain: 0,
    names: ['inst-trumpet'],
    start(P, at, k) { horns(P, at, k, -5, -4.5, 0, 2.0, -12); },
    cue(P, name, s, at, k) {
      if (name === 'thud' && gap(P, 'h', at, 0.5)) horns(P, at, k, -2, -1.5, 0.7, 1.6, -7);
      else if (name === 'snap' && s >= 0.6 && gap(P, 'b', at, 0.3)) horns(P, at, k, 0, 0.5, 0, 0.35, -5);
      else if (name === 'creak' && s >= 0.4 && gap(P, 'h', at, 0.5)) horns(P, at, k, -7, -6.5, -1, 1.0, -10);
    },
  },

  // The bell: a bowed vibraphone swelling on each of its three contractions, a crotale on the ring, a long low
  // bowed note on the creaks.
  9: {
    gain: 0,
    names: ['inst-vibes', 'inst-crotale'],
    cue(P, name, s, at, k) {
      if (name === 'snap' && gap(P, 'c', at, 0.3)) k.note(P, 'inst-crotale', at, { level: -6 + 4 * (s - 0.8) });
      if (name === 'wet' && s >= 0.5 && gap(P, 'v', at, 0.4)) {
        k.note(P, 'inst-vibes', at, { from: 0.75, rate: r([0, 1, -1, 2][P.n++ % 4]), len: 1.8, fadeIn: 0.05, fadeOut: 0.6, level: -8 });
        k.note(P, 'inst-crotale', at, { rate: r(-12), level: -16 });
      }
      if (name === 'creak' && gap(P, 'lo', at, 0.8)) {
        k.note(P, 'inst-vibes', at, { from: 0.5, rate: r(-5), len: 2.5, fadeIn: 0.3, fadeOut: 1.0, level: -11 });
        k.note(P, 'inst-crotale', at + 0.02, { rate: r(-0.5), level: -14 });
      }
    },
  },

  // The galleon: a contrabassoon. A lurching two-note roll on each wave, the second a little after, a different
  // pair each time; a heavy accent on the slams. Her spirits' noises are D120: a breathy moan sliding down as
  // one goes over the side, rounds the far end of its circle or climbs back aboard, a hollow whistle bending up
  // as one sweeps round the near end, under her bow; each at its own pitch, so the overlaps never sound in
  // unison.
  10: {
    gain: -6,
    names: ['inst-bassoon', ...(chosen('D120') ? ['ghost-moan', 'ghost-whistle'] : [])],
    cue(P, name, s, at, k) {
      if (name === 'moan' && gap(P, 'gm', at, 0.1)) {
        const n = [0, -2, 1, -3, 2, -1][(P.gm = (P.gm ?? -1) + 1) % 6];
        k.note(P, 'ghost-moan', at, { fx: true, rate: r(n), rateTo: r(n - 2.5), len: 2.1, fadeIn: 0.3, fadeOut: 0.9, level: -2 + 6 * (s - 0.6) });
        return;
      }
      if (name === 'whistle' && gap(P, 'gw', at, 0.08)) {
        const n = [0, 3, -2, 5, 1, -1, 4][(P.gw = (P.gw ?? -1) + 1) % 7];
        k.note(P, 'ghost-whistle', at, { fx: true, rate: r(n - 1), rateTo: r(n + 1.5), len: 1.3, fadeIn: 0.12, fadeOut: 0.7, level: -7 + 6 * (s - 0.6) });
        return;
      }
      if (name === 'wet' && s >= 0.5 && gap(P, 'w', at, 0.2)) {
        const [a, b] = [[0, -1], [2, -3], [0, 1], [-2, -1]][P.n++ % 4];
        k.cancel(P, 'fig', at);
        k.note(P, 'inst-bassoon', at, { rate: r(a), level: -5 + 5 * (s - 0.7) });
        k.note(P, 'inst-bassoon', at + 0.22, { rate: r(b), level: -8, group: 'fig' });
      }
      if ((name === 'thud' || name === 'snap') && gap(P, 'acc', at, 0.3)) {
        k.note(P, 'inst-bassoon', at, { rate: r(-5), level: -1 });
        k.note(P, 'inst-bassoon', at + 0.015, { rate: r(-4.5), level: -8 });
      }
    },
  },

  // The shell: a soft marimba winding up one step a cue through an odd scale, an octave each turn, then starting
  // again from the bottom; a low note on the thuds.
  11: {
    gain: -4.5,
    names: ['inst-marimba'],
    cue(P, name, s, at, k) {
      if (name === 'thud') { k.note(P, 'inst-marimba', at, { pick: 0, rate: r(3), level: -6 }); return; }
      if (!gap(P, 'm', at, 0.1)) return;
      const i = P.n++ % 18, deg = [0, 2, 3, 7, 8, 10][i % 6] + 12 * Math.floor(i / 6) - 12;
      k.note(P, 'inst-marimba', at, { pick: 1, rate: r(deg), level: -7 + 6 * (s - 0.5) });
    },
  },

  // The bloom: an accordion. A bellows breath on each wet swell, alternating two clusters; a short stab on each
  // punch.
  12: {
    gain: 3,
    names: ['inst-accordion'],
    cue(P, name, s, at, k) {
      if (name === 'snap' && gap(P, 'st', at, 0.06)) k.note(P, 'inst-accordion', at, { from: 0.35, rate: r(2), len: 0.18, fadeOut: 0.06, level: -6 });
      else if (name === 'wet' && gap(P, 'br', at, 0.3)) k.note(P, 'inst-accordion', at, { rate: r(P.n++ & 1 ? -1 : 0), len: 0.9, fadeIn: 0.12, fadeOut: 0.4, level: -9 + 8 * (s - 0.3) });
    },
  },

  // The wheels: a harp, warm, on every turn (tick, snap, creak), walking a bright major set but warped: each
  // note slides off its pitch and has a second a little sharp behind it (D92). Behind it a choir holds an 'ah'
  // that is off key (its thirds and fifths a quarter-tone out) and through a soft distortion, swelling on the
  // creaks and on the drop, and a last chord on the closing thud.
  13: {
    gain: -9.5,
    names: ['inst-harp', 'inst-choir'],
    start(P, at, k) { if (chosen('D92')) choir(P, at, k, 0, -14, 1.2); },
    cue(P, name, s, at, k) {
      const warp = chosen('D92');
      if ((name === 'tick' || name === 'snap' || name === 'creak') && gap(P, 'h', at, 0.1)) {
        const n = [0, 4, 7, 11, 14, 7, 4, 12][P.n++ % 8] - 5, w = warp ? (P.n & 1 ? 0.35 : -0.3) : 0;
        k.note(P, 'inst-harp', at, { pick: 0, rate: r(n), rateTo: warp ? r(n + w) : 0, len: warp ? 1.0 : 0, fadeOut: 0.4, level: -6 + 6 * (s - 0.5) });
        if (warp) k.note(P, 'inst-harp', at + 0.03, { pick: 0, rate: r(n + 0.4), len: 0.9, fadeOut: 0.4, level: -13 });
      }
      if (!warp) return;
      if (name === 'creak' && s >= 0.45 && gap(P, 'ch', at, 1.2)) choir(P, at, k, [-2, 0, 3][P.c++ % 3], -12, 0.6);
      if (name === 'thud' && s >= 0.6 && gap(P, 'end', at, 1)) choir(P, at, k, -5, -9, 0.15);
    },
  },
  // Each drop that lands is one pitched drip. A bowed bass sinks a quarter-tone with each surge. The gurgle is
  // for where it pours and for where it goes over the sill.
  19: chosen('D193') ? {
    gain: -5, names: ['drip', 'gurgle', 'inst-bassbow'],
    cue(P, name, s, at, k) {
      // round 14's ooze: 'tick' is a drop landing, 'wet' a rope landing or the pool taking it, 'creak' a surge down
      // the door or along a seam, 'thud' the one time it goes over the sill; a neck breaking ('snap') is left to
      // the ooze's own squelch
      if (name === 'tick' && gap(P, 'drop', at, 0.14)) {
        const rate = r([1, -6, -2, -9, 3][P.n++ % 5]);
        k.note(P, 'drip', at, { fx: true, rate, from: 0.045, len: 0.51, fadeOut: 0.2, level: -8 + 5 * s });
      }
      if (name === 'wet' && gap(P, 'pour', at, 0.3)) k.note(P, 'gurgle', at, { fx: true, rate: 0.9, rateTo: 0.68, lp: 900, len: 0.55, fadeOut: 0.3, level: -15 + 6 * s, group: 'pour' });
      if (name === 'creak' && gap(P, 'creep', at, 0.4)) {
        // each surge a quarter-tone under the last, sliding a quarter-tone further as it goes
        const n = -3 - 0.5 * P.c++;
        k.cancel(P, 'creep', at);
        k.note(P, 'inst-bassbow', at, { rate: r(n), rateTo: r(n - 0.5), len: 0.9, fadeIn: 0.18, fadeOut: 0.45, level: -6 + 6 * s, group: 'creep' });
      }
      if (name !== 'thud' || !gap(P, 'pool', at, 0.52)) return;
      k.cancel(P, 'pool', at); k.cancel(P, 'creep', at);
      k.note(P, 'gurgle', at, { fx: true, rate: 0.76, rateTo: 0.45, lp: 1250, len: 1.4, fadeOut: 0.45, level: -8, group: 'pool' });
      k.note(P, 'inst-bassbow', at, { rate: r(-3), rateTo: r(-7), len: 1.65, fadeIn: 0.23, fadeOut: 0.6, level: 0, group: 'pool' });
    },
  } : {
    // the seep (D193 alt): drops shrink as their pitch rises, each fresh feed into the pool drowns the last
    gain: -5, names: ['drip', 'gurgle', 'inst-bassbow'],
    cue(P, name, s, at, k) {
      if (name === 'wet' && gap(P, 'drop', at, 0.14)) {
        const rate = r([1, -6, -2, -9, 3][P.n++ % 5]);
        k.note(P, 'drip', at, { fx: true, rate, from: 0.045, len: 0.51, fadeOut: 0.2, level: -8 + 5 * s });
      }
      if (name !== 'thud' || !gap(P, 'pool', at, 0.52)) return;
      k.cancel(P, 'pool', at);
      k.note(P, 'gurgle', at, { fx: true, rate: 0.76, rateTo: 0.45, lp: 1250, len: 1.4, fadeOut: 0.45, level: -8, group: 'pool' });
      k.note(P, 'inst-bassbow', at, { rate: r(-3), rateTo: r(-7), len: 1.65, fadeIn: 0.23, fadeOut: 0.6, level: 0, group: 'pool' });
    },
  },

  // The shell rings higher at each knock and chip until the cap goes. What comes out of it is wet: each slip of
  // the neck and each drag lets go a step lower, one bowed string is held and bent flat under the gape, and the
  // emptied shell rings once more, low, as it is drawn back in.
  20: {
    gain: -7, names: ['inst-marimba', 'sucker', 'flesh-slap', 'inst-violinhold'],
    cue(P, name, s, at, k) {
      const out = P.t > 2.3;      // the cap is thrown off at 2.35 s
      if (!out && (name === 'tick' || name === 'thud' || name === 'crumble')) {
        k.note(P, 'inst-marimba', at, { pick: 0, rate: r(-9 + P.n++ * 1.4), len: 0.33, level: -6 });
      } else if (name === 'snap') {
        k.note(P, 'flesh-slap', at, { fx: true, rate: 1.3 - 0.75 * s, level: -7, lp: 2300 });
        if (s > 0.75 && P.t > 5) k.note(P, 'inst-violinhold', at, { rate: 0.65, rateTo: 0.51, len: 0.95, fadeIn: 0.19, fadeOut: 0.4, level: -11 });
      } else if (out && (name === 'creak' || name === 'wet') && gap(P, 'slip', at, 0.3)) {
        k.note(P, 'sucker', at, { fx: true, rate: r(-3 - P.c++ * 1.5), level: -8, len: 0.55 });
      } else if (out && name === 'thud') {
        if (P.t > 8) k.note(P, 'inst-marimba', at, { pick: 0, rate: r(-12), len: 0.6, fadeOut: 0.3, level: -8 });
        else k.note(P, 'flesh-slap', at, { fx: true, rate: 0.62, level: -8, lp: 1300 });
      }
    },
  },

  // One voice for each wheel as it engages, cut off by the conductor. All three answer the bow.
  21: {
    gain: -5, names: ['inst-choir', 'inst-crotale'],
    cue(P, name, s, at, k) {
      const voice = (n, length, attack) => k.note(P, 'inst-choir', at, { rate: r(n), rateTo: r(n - 0.65),
        len: length, fadeIn: attack, fadeOut: 0.25, lp: 1400, level: -7, group: 'voices' });
      if (name === 'thud' && P.t > 4) {
        for (const n of [-10, -3.2, 1.4]) voice(n, 0.74, 0.08);
        k.note(P, 'inst-crotale', at + 0.14, { rate: 0.23, len: 1.35, fadeOut: 0.55, level: -8 });
      } else if (name === 'thud' || (name === 'tick' && s >= 0.6 && P.t < 3)) {
        voice([-10, -3.2, 1.4][P.n++ % 3], 2.1, 0.24);
      } else if (name === 'snap') {
        k.cancel(P, 'voices', at);
        k.note(P, 'inst-crotale', at, { rate: 0.38, len: 0.72, fadeOut: 0.45, level: -9 });
      }
    },
  },

  // Paper chatters up a scale. The tether rings much lower than the paper.
  22: {
    gain: -3, names: ['scratch', 'inst-piano', 'inst-harp'],
    cue(P, name, s, at, k) {
      if (name === 'tick' && gap(P, 'crease', at, 0.07)) {
        const n = [-7, 0, 1, 5, 8, 9, 12][P.n++ % 7];
        k.note(P, 'inst-piano', at, { rate: r(n), len: one(n), fadeOut: 0.02, level: -6 });
      } else if (name === 'creak' || name === 'snap') {
        k.note(P, 'scratch', at, { fx: true, hp: 740, rate: r(7 - 9 * s), len: 0.19, fadeOut: 0.11, level: -7 });
      } else if (name === 'thud' && s > 0.7) {
        k.note(P, 'inst-harp', at, { rate: 0.58, rateTo: 0.44, len: 1.35, fadeOut: 0.6, level: -2 });
      }
    },
  },

  // The esca sounds alone while it hangs in front of the calendar. The fish comes out on a low pressure, its
  // teeth stand with dry ticks under a lower, longer note; that note is cut with the light, the two rows of the
  // jaw shut in the silence, and one thin note comes back with the ember.
  23: {
    gain: -5, names: ['inst-vibes', 'bone-click', 'hull-splash'],
    cue(P, name, s, at, k) {
      if (name === 'tick' && P.t < 3) {
        k.cancel(P, 'light', at);
        k.note(P, 'inst-vibes', at, { rate: r([5, 6, 5][P.n++ % 3]), len: 1.7, fadeOut: 0.74, level: -2, group: 'light' });
      } else if (name === 'creak' && P.t > 4 && P.t < 5.5) {
        k.cancel(P, 'light', at);
        k.note(P, 'inst-vibes', at, { rate: r(-1), len: 2.6, fadeOut: 0.5, level: -3, group: 'light' });
      } else if (name === 'tick' && P.t < 5.5) {
        k.note(P, 'bone-click', at, { fx: true, rate: 1.5 + 0.5 * s, level: -15 });
      } else if (name === 'tick' && P.t < 7) k.cancel(P, 'light', at);
      else if (name === 'tick') k.note(P, 'inst-vibes', at, { rate: r(5), len: 1.3, fadeOut: 0.7, level: -10, group: 'light' });
      if (name === 'wet' && s > 0.5) k.note(P, 'hull-splash', at, { fx: true, rate: 0.6, lp: 890, len: 1.35, fadeOut: 0.6, level: -9 });
      if (name === 'snap' && s > 0.8) {
        k.note(P, 'bone-click', at, { fx: true, rate: 0.72, level: -3 });
        k.note(P, 'bone-click', at + 0.045, { fx: true, rate: 1.18, level: -6 });
      }
      if (name === 'thud' && s > 0.7) k.note(P, 'hull-splash', at, { fx: true, rate: 0.45, lp: 520, len: 1.35, fadeOut: 0.6, level: -6 });
    },
  },
};

// two trombones a quarter-tone apart, swelling, sliding from a to b
function pair(P, at, k, a, b, level) {
  k.note(P, 'inst-trombone', at, { from: 0.3, rate: r(a), rateTo: r(b), len: 2.0, fadeIn: 0.35, fadeOut: 0.7, level });
  k.note(P, 'inst-trombone', at + 0.03, { from: 0.3, rate: r(a + 0.5), rateTo: r(b + 0.4), len: 2.0, fadeIn: 0.45, fadeOut: 0.7, level: level - 2 });
}
// two muted trumpets a quarter-tone apart, bending apart by bend semitones over len; the recording swells for 1.7 s,
// so the notes start inside it
function horns(P, at, k, a, b, bend, len, level) {
  const from = len > 0.6 ? 1.3 : 1.9;
  k.note(P, 'inst-trumpet', at, { from, rate: r(a), rateTo: bend ? r(a - bend) : 0, len, fadeIn: len > 1 ? 0.3 : 0.02, fadeOut: Math.min(0.6, len / 3), level });
  k.note(P, 'inst-trumpet', at + 0.02, { from, rate: r(b), rateTo: bend ? r(b + bend) : 0, len, fadeIn: len > 1 ? 0.35 : 0.02, fadeOut: Math.min(0.6, len / 3), level: level - 1.5 });
}
// a choir chord out of key: root, a third a quarter-tone sharp, a fifth a quarter-tone flat, through the dirt
function choir(P, at, k, root, level, fadeIn) {
  for (const [n, d] of [[0, 0], [4.5, -3], [6.5, -4]]) k.note(P, 'inst-choir', at, { dirty: true, rate: r(root + n - 5), len: 3.2, fadeIn, fadeOut: 1.4, level: level + d });
}

export const scoreNames = (day) => SCORES[day]?.names || [];
