/**
 * The sound on the page: an AudioContext made on the first press, the engine (engine.js) driven from
 * the scene, the recorded textures loaded after that (assets.js), the sound control, and a tape of
 * every call so the same mix can be rendered offline (render.js, tools/audio/tape.mjs).
 *
 * On by default, starting on the first press and fading in over four seconds. The control (#sound)
 * turns it off and is remembered in localStorage. ?sound=off and ?sound=on override for one visit;
 * ?sound=on also starts at once where autoplay is allowed (the checks run Chrome with it allowed).
 */
import { Vector3 } from 'three/webgpu';
import { makeEngine, motifNames } from './engine.js';
import { scoreNames } from './score.js';
import { chosen } from '../entities/decisions.js';
import { loadBank, loadSome } from './assets.js';
import { makeSonifier } from './sonify.js';
import { glareU } from '../world/lighthouse.js';

const KEY = 'liminal-advent:sound';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const r3 = (x) => Math.round(x * 1000) / 1000;

export function makeSound({ director, doors, camera, elders, params, button }) {
  const override = params.get('sound');
  let enabled = override === 'on' ? true : override === 'off' ? false : localStorage.getItem(KEY) !== 'off';
  let ctx = null, eng = null, t0 = 0, frame = 0, sceneAt = -1, playing = false, started = false;
  const bank = {}, tape = [], log = [], TAPE_MAX = 200000, LOG = params.has('soundlog');
  const sonify = makeSonifier();
  const v = new Vector3();
  const pans = new Map(), doorWas = new Map();
  let motifDay = 0, motifSeen = -1;
  const LINGER = 24; // seconds a motif plays on after its horror has settled
  // D90: the motif is played in time with the entity (score.js) instead of the drifting loops
  const SCORE = chosen('D90');
  const perfWas = new Map(), cutWas = new Map(), frozenWas = new Map(), scoreLoaded = new Set();

  /* ---- The tape: every call to the engine, timed from the start, with the frame it came in ---- */
  function call(name, ...args) {
    if (!eng || ctx.state !== 'running') return;
    const at = ctx.currentTime;
    if (tape.length < TAPE_MAX) tape.push([name, r3(at - t0), frame, ...args]);
    eng[name](at, ...args);
  }

  function startEngine() {
    if (!enabled || !playing || started || !ctx || ctx.state !== 'running') return;
    started = true;
    const fresh = !tape.length;
    if (fresh) t0 = ctx.currentTime;
    tape.push(['start', r3(ctx.currentTime - t0), frame, fresh ? 4 : 0.3]);
    eng.start(ctx.currentTime, fresh ? 4 : 0.3);
  }

  function nudgeIOS() {
    if (!ctx) return;
    try {
      const b = ctx.createBuffer(1, 1, ctx.sampleRate);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
    } catch {}
  }

  function begin() {
    if (!enabled) return;
    // Allow WebAudio to play even when an iPhone's hardware silent switch is on (iOS 17+ Safari).
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC({ latencyHint: 'interactive' });
      ctx.addEventListener('statechange', () => {
        if (ctx.state === 'running' && enabled && playing && !started) startEngine();
      });
      eng = makeEngine(ctx, { seed: 7, bank });
      loadBank(ctx, bank).catch((e) => console.warn('sound: textures not loaded', e));
    }
    playing = true;
    if (ctx.state === 'running') {
      startEngine();
    } else {
      nudgeIOS();
      ctx.resume().then(() => {
        if (ctx.state === 'running') startEngine();
      }).catch(() => {});
    }
  }

  function setEnabled(on, remember = true) {
    enabled = on;
    if (remember) localStorage.setItem(KEY, on ? 'on' : 'off');
    if (on) begin();
    else if (playing) {
      playing = false;
      started = false;
      if (ctx && ctx.state === 'running') {
        tape.push(['stop', r3(ctx.currentTime - t0), frame]);
        eng.stop(ctx.currentTime);
        setTimeout(() => { if (!enabled) ctx.suspend(); }, 700);
      }
    }
    show();
  }

  function show() {
    if (!button) return;
    button.hidden = false;
    button.textContent = enabled ? 'Sound: on' : 'Sound: off';
    button.setAttribute('aria-pressed', String(enabled));
  }
  if (button) button.addEventListener('click', () => setEnabled(!enabled));
  show();

  // Listen on touchend and click as well as pointerdown: iOS Safari rejects AudioContext.resume()
  // inside pointerdown, so retrying on touchend/click unlocks it reliably on iPhone.
  const first = (e) => { if (enabled && !(button && button.contains(e.target))) begin(); };
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, first, { capture: true });
  if (override === 'on') begin();

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (enabled) ctx.resume();
  });

  /* ---- Where a sound is: the door's place on screen, left to right ---- */
  function pan(day) {
    let p = pans.get(day);
    if (p === undefined) {
      const d = doors.get(day);
      p = d ? clamp(d.anchor.getWorldPosition(v).project(camera).x * 0.8, -0.9, 0.9) : 0;
      pans.set(day, p);
    }
    return r3(p);
  }

  /* ---- From the director (calendar/doors.js) ---- */
  function knock(day, kind, prm, k, delays) {
    call('move', kind, prm, r3(k), pan(day), doors.get(day).door.n, delays, day); // day: for the tape only
  }

  function cue(day, name, o = {}) {
    sonify.silence(day); // this horror cues for itself
    const d = doors.get(day);
    let p = pan(day), depth = 0;
    if (o.p && d) {
      depth = clamp(-(o.p.z ?? 0) / (d.cavity.d || 1));
      v.set(o.p.x ?? 0, o.p.y ?? 0, o.p.z ?? 0).applyMatrix4(d.anchor.matrixWorld).project(camera);
      p = clamp(v.x * 0.8, -0.9, 0.9);
    }
    call('cue', name, { strength: r3(o.strength ?? 0.5), bulk: r3(o.bulk ?? 0.3), pan: r3(p), depth: r3(depth), key: day * 100 + (o.id | 0), day });
  }

  function contact(day, pressure) {
    call('contact', day, r3(pressure), pan(day));
  }

  /* ---- Once a frame, after the render ---- */
  function update(t, dt) {
    pans.clear();
    if (eng && ctx.state === 'running') {
      const now = ctx.currentTime;
      const states = director.state();
      // ten times a second: the light in the cloud, the lantern, an open door
      if (now - sceneAt >= 0.1) {
        sceneAt = now;
        let open = 0, live = 0, keep = false;
        for (const s of states) if (s.phase !== 'closed' && !s.frozen) {
          open = Math.max(open, s.ready && s.t >= 0 ? 1 : 0.5);
          if (s.day === motifDay) keep = true; else if (s.door > 0) live = s.day;
        }
        call('scene', { L: r3(elders?.strength ?? 0), G: r3(glareU.value), open, az: r3(Math.sin(elders?.azimuth ?? 0)) });
        // the open door's motif, from when its boards start to fold until it settles
        if (keep || live) motifSeen = now;
        const want = keep ? motifDay : live || (now - motifSeen < LINGER ? motifDay : 0);
        if (SCORE) {
          // the day's instruments, as its boards start to fold
          for (const s of states) if (s.door > 0 && !scoreLoaded.has(s.day)) {
            scoreLoaded.add(s.day);
            loadSome(ctx, bank, scoreNames(s.day)).catch((e) => console.warn('sound: motif not loaded', e));
          }
        } else if (want !== motifDay) {
          motifDay = want;
          if (want) loadSome(ctx, bank, motifNames(want)).catch((e) => console.warn('sound: motif not loaded', e));
          call('motif', want);
        }
      }
      for (const s of states) {
        // the boards start to fold
        const was = doorWas.get(s.day) ?? s.door;
        if (was === 0 && s.door > 0 && !s.frozen) call('fold', pan(s.day), 1, s.day);
        doorWas.set(s.day, s.door);
        // a live horror that does not cue for itself is listened to
        const r = director.runtimeFor(s.day);
        // the timed motif (D90) and the cut (D79, D94): the entity's clock and phase while it performs, and the
        // moment it is cut by another door or settles by itself
        const cut = !!s.cut;
        if (cut && !cutWas.get(s.day)) {
          call('hush', s.day, 1);
          if (motifDay === s.day) motifDay = 0;
        }
        cutWas.set(s.day, cut);
        if (s.frozen && !frozenWas.get(s.day) && !cut) call('hush', s.day, 0);
        frozenWas.set(s.day, s.frozen);
        if (s.phase !== 'closed' && !s.frozen && !cut) {
          const w = perfWas.get(s.day);
          if (!w || w.phase !== s.phase || now - w.at >= 0.1 || (w.t < 0 && s.t >= 0) || s.t < w.t) {
            call('perform', s.day, r3(s.t), s.phase, r.presentFor);
            perfWas.set(s.day, { phase: s.phase, at: now, t: s.t });
          }
        }
        if (r.horror && s.phase !== 'closed' && (!s.frozen || s.wake > 0.05)) {
          sonify.update(s.day, r.horror.root, t, dt, (name, o) => {
            v.copy(o.p).project(camera);
            call('cue', name, { strength: r3(o.strength), bulk: r3(o.bulk), pan: r3(clamp(v.x * 0.8, -0.9, 0.9)), depth: 0, key: s.day * 100 + 99, day: s.day });
          });
        }
      }
      if (LOG) log.push({ frame, at: r3(now - t0), doors: states.filter((s) => s.phase !== 'closed').map((s) => [s.day, s.fx.m, s.door, s.t, s.phase, s.frozen ? 1 : 0, s.cut ? 1 : 0]) });
    }
    frame++;
  }

  const api = {
    begin, update, knock, cue, contact, setEnabled,
    get enabled() { return enabled; },
    tape: () => tape, log: () => log,
    state: () => ({ enabled, ctx: ctx?.state ?? null, sampleRate: ctx?.sampleRate, baseLatency: ctx?.baseLatency, outputLatency: ctx?.outputLatency,
      loaded: Object.fromEntries(Object.entries(bank).map(([k, a]) => [k, a.length])), frame, tape: tape.length }),
    level() {
      if (!eng) return null;
      const a = new Float32Array(eng.meter.fftSize); eng.meter.getFloatTimeDomainData(a);
      let pk = 0, e = 0; for (const x of a) { pk = Math.max(pk, Math.abs(x)); e += x * x; }
      return { peakDb: r3(20 * Math.log10(pk + 1e-9)), rmsDb: r3(10 * Math.log10(e / a.length + 1e-12)), reduction: eng.limiter.reduction };
    },
  };
  window.__sound = api;
  return api;
}
