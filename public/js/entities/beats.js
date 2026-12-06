/* The beat script: one short written list of moments drives every channel of an entity (positions, look
 * targets, IK goals, poses, growth) and fires its sound cues, so motion and sound cannot drift apart.
 * docs/ENTITY-SYSTEM.md, "Beats". Round 6's lesson: stacked random layers fight the motion checks; one
 * script with one spring or solver per part reads as intent.
 *
 *   const script = makeBeats({
 *     init: { reach: 0, wrist: [0, -0.3, -0.6], curl: 0.7 },
 *     beats: [
 *       { at: 0.6, dur: 1.1, how: 'creep', set: { reach: 1 } },
 *       { at: 1.7, dur: 0.07, how: 'snap', set: { curl: 0.2 }, cue: ['snap', { strength: 0.6 }] },
 *       { at: 2.3, hold: 0.4 },                                  // a dead stop: written, not implied
 *       { at: 2.8, dur: 0.12, how: 'snap', set: { curl: 0.9 }, cue: ['snap'], cueAt: 0.04 },   // cued on the first step
 *     ],
 *   });
 *   script.get('reach', t)        -> number
 *   script.get('wrist', t, out)   -> out filled (array channels)
 *   script.cues(tPrev, t, (name, o, beat) => kit.cue(name, { ...o, p }))
 *   script.holds                  -> [[at, for]] for motion.freeze, if the entity wants a frozen clock
 *
 * A beat moves each channel it sets from wherever that channel is when the beat starts to the new value,
 * along motion.ease[how] ('snap' is three held steps). A channel holds between beats. Beats on one channel
 * may not overlap; that is an error at build, not a blend at run time. `how` may be given per channel:
 * set: { curl: [0.2, 'strike'] } for a number channel, or { wrist: { v: [..], how: 'lunge' } } for any.
 * A cue fires when its beat starts, or `cueAt` seconds later: a 'snap' beat's first held step lands a third
 * of the way through, and the sound belongs on the step, not on the beat's start.
 */
import { track } from '../horrors/motion.js';

export function makeBeats({ init = {}, beats = [] }) {
  const list = beats.slice().sort((a, b) => a.at - b.at);
  const keys = {};          // channel -> [[t, v, how], ...] per component
  const dims = {};
  for (const [ch, v] of Object.entries(init)) {
    dims[ch] = Array.isArray(v) ? v.length : 0;
    keys[ch] = [[0, v, 'creep']];
  }
  const last = {};
  for (const b of list) {
    for (const [ch, raw] of Object.entries(b.set || {})) {
      if (!(ch in keys)) throw new Error(`beats: channel "${ch}" has no init value`);
      let v = raw, how = b.how || 'creep';
      if (raw && typeof raw === 'object' && 'v' in raw) { v = raw.v; how = raw.how || how; }
      else if (!dims[ch] && Array.isArray(raw)) { v = raw[0]; how = raw[1] || how; }
      const dur = Math.max(1e-3, b.dur ?? 0.3);
      if (last[ch] !== undefined && b.at < last[ch] - 1e-9) throw new Error(`beats: "${ch}" moves again at ${b.at} before its last move ends at ${last[ch]}`);
      const k = keys[ch], prev = k[k.length - 1][1];
      k.push([b.at, prev, 'creep'], [b.at + dur, v, how]);
      last[ch] = b.at + dur;
    }
  }
  const tracks = {};
  for (const [ch, k] of Object.entries(keys)) {
    // track() needs rising times; a hold key at the same time as the previous end is nudged a hair
    for (let i = 1; i < k.length; i++) if (k[i][0] <= k[i - 1][0]) k[i][0] = k[i - 1][0] + 1e-6;
    tracks[ch] = dims[ch] ? Array.from({ length: dims[ch] }, (_, d) => track(k.map(([t, v, how]) => [t, v[d], how]))) : track(k);
  }
  const cueList = list.filter((b) => b.cue);
  return {
    channels: Object.keys(tracks),
    get(ch, t, out) {
      const tr = tracks[ch];
      if (!tr) throw new Error(`beats: no channel "${ch}"`);
      if (!Array.isArray(tr)) return tr(t);
      for (let d = 0; d < tr.length; d++) out[d] = tr[d](t);
      return out;
    },
    /** Every cue due in (tPrev, t] (its beat's start plus cueAt); call once a frame with the previous frame's t. */
    cues(tPrev, t, emit) {
      if (!(t > tPrev) || t - tPrev > 0.25) return;
      for (const b of cueList) { const at = b.at + (b.cueAt || 0); if (at > tPrev && at <= t) emit(b.cue[0], b.cue[1] || {}, b); }
    },
    holds: list.filter((b) => b.hold).map((b) => [b.at, b.hold]),
    beats: list,
    end: Math.max(0, ...Object.values(last)),
  };
}
