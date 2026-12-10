/* The life of a door: closed, pressed, opening, the horror present for 3 to 5 seconds, settling into
 * its greyed static form, then static and frozen. The director owns the timeline and drives each
 * horror's kit uniforms; the horror module only builds geometry and poses it from the state it
 * is handed. See docs/HORROR-CONTRACT.md. */
import { Vector3, Matrix4, Ray, Box3, Color, DynamicDrawUsage, StaticDrawUsage } from 'three/webgpu';
import { makeKit, ease, smooth, clamp01 } from '../horrors/kit.js';
import { buildInterior } from './interiors.js';
import { ease as motion } from '../horrors/motion.js';
import { BEAT, SIGNATURES, LOCKED, makeFx, clearFx, play, emits, onsets, lengthOf, makeDust } from './knocks.js';
import { LAMP_HEX, FACE_R } from './box.js';
import { BOX_W, BOX_H, DEPTH } from './layout.js';
import { chosen } from '../entities/decisions.js';

/* The swing. A press starts the door's own click at once (knocks.js), which holds the boards shut and
 * worked on from inside while the horror loads. The fold starts once the horror and its room are built
 * and compiled and the click has had MIN_HOLD, however long that takes: folded early, the door showed an
 * empty room for seconds (Robin, 2026-12-05: "It's blank, empty until it loads, so you need to make sure
 * it's all loaded before it starts"). Doors that can open are built in quiet moments beforehand
 * (PRELOAD_QUIET), so a press rarely waits at all. The fold itself: a jolt to a third,
 * caught there, then the rest accelerating into a dead stop against the side. Nothing eases out,
 * nothing bounces (Robin, 2026-12-04: "sharper movements, jarring easing - though standardised"). */
const MIN_HOLD = 0.4;             // seconds of click before the fold may start
const COMPILE_WAIT = 12000;       // ms a pipeline compile may take before the horror is shown anyway (one that never settles)
const PRELOAD_QUIET = 0.8;        // seconds of a still page before the next openable door is built ahead of its press
const FOLD_TIME = 1.2;            // seconds from the fold starting to the boards stacked
const FOLD_LEAD = 0.85;           // seconds into the fold before the horror starts (kit.keepOut follows the boards)
const JOLT = 0.36, JOLT_T = 0.14, CATCH_T = 0.3;
function foldCurve(s) {
  if (s <= 0) return 0;
  if (s < JOLT_T) return JOLT * motion.lunge(s / JOLT_T);
  if (s < CATCH_T) return JOLT;
  return JOLT + (1 - JOLT) * motion.strike((s - CATCH_T) / (FOLD_TIME - CATCH_T));
}

const REPLAY_LEAD = BEAT;         // seconds the click plays on the folded stack before a replay starts
const REPLAY_K = 0.6;             // a replay's click is this much of the first one
// A replay starts from the form that was clicked, not the first frame (Robin, voice note 2026-12-05-142805: "when
// I click on it, it jumps back to that kind of initial, so it needs to continue from the initial form"). It holds
// that form through the click, starts the performance at the module's `replayFrom` and eases out of the clicked
// form over this many seconds; the horror reads `s.fromStatic` (HORROR-CONTRACT.md, "Replay").
const REPLAY_BLEND = 1.2;
// A replay's click moves the boards and the box this much of the click it plays, through two lags at this rate a
// second, so the picture eases rather than jumping at the press and springing back under the performance (Robin,
// 2026-12-05: the replay must start from exactly what he sees). Sound, lamp and dust play in full.
const REPLAY_FOLD = 0.12, REPLAY_EASE = 6;
export const SETTLE_TIME = 1.6;   // seconds from present to static
const CUT_TIME = 0.2;             // D79: seconds a performing horror takes to freeze when another door is opened
const STORE = 'liminal-advent:opened';
// Lamp levels inside an open door: bright while its horror performs, dim once it is static.
// D59 (Robin, 2026-12-06, note 162956: "The internal world should have light"): a room whose door has been open a
// while keeps nearly half its lamp, where it kept a fifth and read as a dark box
export const LAMP_ACTIVE = 1, LAMP_OLD = chosen('D59') ? 0.45 : 0.2;
// Waking a static horror under the pointer (Robin, 2026-12-04: "when hovering over an inactive entity it
// should come to life slightly"): seconds to wake and to fall back asleep, and how much colour returns.
export const WAKE_IN = 0.35, WAKE_OUT = 1.2, WAKE_COLOUR = 0.25;
const FALLBACK_TILT = 0.06;       // radians a horror without a look() leans towards the pointer
// Prefetch: the module is fetched as soon as the pointer is over an openable door; after this long on
// the same door, with no other horror performing, it is built and its pipelines compiled too.
const DWELL = 0.3;

/* Contact (docs/HORROR-CONTRACT.md, "Touching the door"): a horror or the pointer pressing on the boards.
 * Pressure 1 folds the boards nearest the point up to TOUCH_FOLD further and sinks them up to TOUCH_SINK
 * (horror units) into the cavity, and pushes the whole stack TOUCH_DEPTH deeper. A folded stack has almost
 * no fold left to give, so there the sinking is what shows. When the pressure stops a damped spring brings
 * them back: one small overshoot, settled in about 0.6 s. Nothing leans towards the side wall: the stack
 * is hinged against it and would pass into it. */
const TOUCH_FOLD = 0.12, TOUCH_SINK = 0.06, TOUCH_DEPTH = 0.05, TOUCH_REACH = 0.4;
const SPRING_W = 14, SPRING_Z = 0.5;
// A part brushing the top lip, within LIP_REACH of it, dips the lamp by up to LAMP_DIP on the same spring.
const LIP_REACH = 0.15, LAMP_DIP = 0.45;
const BRUSH_MAX = 0.35;           // the pointer is never more than a brush

const placeholder = {
  name: 'Something not yet arrived',
  presentFor: 3,
  build(kit) {
    const { THREE } = kit;
    const root = new THREE.Group();
    const m = kit.mesh(new THREE.IcosahedronGeometry(0.22, 2), kit.mat(kit.PALETTE.slate, { flat: true }));
    root.add(m);
    return {
      root,
      update(s) {
        const k = 1 - s.settle;
        m.position.z = -0.45 + 0.6 * ease.outCubic(clamp01(s.t / 1.6)) * k;
        m.rotation.set(s.t * 0.7 * k, s.t * 1.1 * k, 0);
        m.scale.setScalar(1 - 0.35 * s.settle);
      },
    };
  },
};

const HORROR_LOADERS = {
  1: () => import('../horrors/day01.js'),
  2: () => import('../horrors/day02.js'),
  3: () => import('../horrors/day03.js'),
  4: () => import('../horrors/day04.js'),
  5: () => import('../horrors/day05.js'),
  6: () => import('../horrors/day06.js'),
  7: () => import('../horrors/day07.js'),
  8: () => import('../horrors/day08.js'),
  9: () => import('../horrors/day09.js'),
  10: () => import('../horrors/day10.js'),
  11: () => import('../horrors/day11.js'),
  12: () => import('../horrors/day12.js'),
  13: () => import('../horrors/day13.js'),
  14: () => import('../horrors/day14.js'),
  15: () => import('../horrors/day15.js'),
  16: () => import('../horrors/day16.js'),
  17: () => import('../horrors/day17.js'),
  18: () => import('../horrors/day18.js'),
  19: () => import('../horrors/day19.js'),
  20: () => import('../horrors/day20.js'),
  21: () => import('../horrors/day21.js'),
  22: () => import('../horrors/day22.js'),
  23: () => import('../horrors/day23.js'),
  24: () => import('../horrors/day24.js'),
};

async function loadHorror(day) {
  const load = HORROR_LOADERS[day];
  if (!load) return placeholder;
  try {
    const mod = await load();
    return mod.default;
  } catch (e) {
    if (!String(e).includes('Failed to fetch') && !String(e).includes('Importing a module script failed')) console.error(`day ${day}:`, e);
    return placeholder;
  }
}

export function loadOpened() {
  try { return new Set(JSON.parse(localStorage.getItem(STORE) || '[]')); } catch { return new Set(); }
}
function saveOpened(set) { try { localStorage.setItem(STORE, JSON.stringify([...set])); } catch {} }

/** A damped spring towards target, stepped in pieces short enough to stay stable on a slow frame. */
function spring(x, v, target, dt) {
  const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
  for (let i = 0; i < n; i++) {
    v += (-SPRING_W * SPRING_W * (x - target) - 2 * SPRING_Z * SPRING_W * v) * h;
    x += v * h;
  }
  return [x, v];
}

export function makeDirector({ doors, onEvent = () => {}, compile = null, allowed = () => true, onCue = null, onKnock = null, onContact = null, camera = null, preloadFew = false }) {
  const opened = loadOpened();
  const live = new Map(); // day -> runtime
  const first = doors.values().next().value;
  const calendar = first.pivot.parent;
  const calendarRest = { x: calendar.position.x, y: calendar.position.y, z: calendar.position.z, rz: calendar.rotation.z };
  const dust = makeDust(calendar, doors);
  const lampRest = new Color(LAMP_HEX), lampTint = new Color();

  function runtimeFor(day) {
    let r = live.get(day);
    if (!r) {
      const n = doors.get(day).door.n;
      r = { day, phase: 'closed', door: 0, doorT: 0, t: 0, hover: 0, horror: null, module: null, frozen: false,
        lamp: 0, lampOut: 0, foldBox: { x0: 0, x1: 0, z0: 0, z1: 0 }, foldAt: null, click: null, fx: makeFx(n),
        wake: 0, wakeK: 0, wakeTarget: 0, wakeT: 0, pointer: new Vector3(), aim: new Vector3(), pivot: null,
        // contact: this frame's pressure per board, and the springs it drives
        press: new Float32Array(n), pressMax: 0, ca: new Float32Array(n), cv: new Float32Array(n),
        depth: 0, depthV: 0, dip: 0, dipV: 0, lip: 0, touched: 0,
        brush: null, brushPrev: null, modP: null, prepP: null, hoverFor: 0, pressAt: 0, readyMs: null };
      live.set(day, r);
    }
    return r;
  }

  /* ---- Contact ---- */
  /** A part of r's horror (or the pointer) presses on the boards at p (horror units) this frame. */
  function touch(r, p, pressure) {
    if (!(pressure > 0) || r.phase === 'closed') return;
    // p is read here and never kept: horrors pass scratch vectors
    const d = doors.get(r.day), f = d.doorFrame, u = f.unit, half = d.door.p / 2;
    const below = d.cavity.h / 2 - (p.y ?? -Infinity);
    if (below < LIP_REACH) r.lip = Math.min(1, r.lip + pressure * (1 - Math.max(0, below) / LIP_REACH));
    let any = 0;
    for (let i = 0; i < r.press.length; i++) {
      const b = d.door.boards[i], a = b.rotation.y;
      const cx = f.x + (b.position.x + Math.cos(a) * half) * u, cz = f.z + (b.position.z - Math.sin(a) * half) * u;
      const dist = Math.hypot(cx - p.x, cz - p.z);
      if (dist >= TOUCH_REACH) continue;
      const w = (1 - dist / TOUCH_REACH) ** 2;
      r.press[i] = Math.min(1, r.press[i] + pressure * w);
      any = Math.max(any, r.press[i]);
    }
    r.pressMax = Math.max(r.pressMax, any);
  }

  function stepContact(r, dt) {
    if (r.pressMax === 0 && r.lip === 0 && r.touched === 0) return;
    let moving = 0;
    for (let i = 0; i < r.ca.length; i++) {
      [r.ca[i], r.cv[i]] = spring(r.ca[i], r.cv[i], TOUCH_FOLD * r.press[i], dt);
      moving += Math.abs(r.ca[i]) + Math.abs(r.cv[i]) * 0.1;
    }
    [r.depth, r.depthV] = spring(r.depth, r.depthV, TOUCH_DEPTH * r.pressMax, dt);
    moving += Math.abs(r.depth) + Math.abs(r.depthV) * 0.1;
    [r.dip, r.dipV] = spring(r.dip, r.dipV, LAMP_DIP * r.lip, dt);
    moving += Math.abs(r.dip) + Math.abs(r.dipV) * 0.1;
    if (onContact) onContact(r.day, r.pressMax);
    r.lip = 0;
    r.press.fill(0); r.pressMax = 0;
    r.touched = moving > 1e-4 ? 1 : 0;
    if (!r.touched) { r.ca.fill(0); r.cv.fill(0); r.depth = r.depthV = r.dip = r.dipV = 0; }
  }

  /* ---- Neighbours: the doors within reach of one, in its horror units, and whether each stands open
   * (kit.neighbours, docs/HORROR-CONTRACT.md "Neighbours"). The rectangles are fixed; open and the
   * folded boards are read live. ---- */
  const near = new Map();
  /** The front panel's outline in a door's horror units (kit.face, docs/ENTITY-SYSTEM.md "The face"). */
  const faceIn = (d) => (d.face ??= { x0: (-BOX_W / 2 - d.hole.x) / d.scale, x1: (BOX_W / 2 - d.hole.x) / d.scale,
    y0: (-BOX_H / 2 - d.hole.y) / d.scale, y1: (BOX_H / 2 - d.hole.y) / d.scale, r: FACE_R / d.scale });
  function neighboursOf(day) {
    const d = doors.get(day);
    let list = near.get(day);
    if (!list) {
      list = [];
      for (const e of doors.values()) {
        if (e === d) continue;
        const k = e.scale / d.scale, x = (e.hole.x - d.hole.x) / d.scale, y = (e.hole.y - d.hole.y) / d.scale;
        const w = e.hole.w / d.scale, h = e.hole.h / d.scale;
        if (Math.abs(x) - w / 2 > 2.5 || Math.abs(y) - h / 2 > 2.5) continue;
        list.push({ day: e.day, x, y, w, h, d: e.cavity.d * k, k, open: false, fold: null, box: { x0: 0, x1: 0, z0: 0, z1: 0 } });
      }
      near.set(day, list);
    }
    for (const n of list) {
      const q = live.get(n.day);
      n.open = !!q && q.phase !== 'closed' && q.door > 0.97;
      if (n.open && q.foldBox && q.foldBox.x1 > q.foldBox.x0) {
        const f = q.foldBox;
        n.box.x0 = n.x + f.x0 * n.k; n.box.x1 = n.x + f.x1 * n.k; n.box.z0 = f.z0 * n.k; n.box.z1 = f.z1 * n.k;
        n.fold = n.box;
      } else n.fold = null;
    }
    return list;
  }

  /* The camera in a door's horror units, for an entity that leaves its room (kit.camera). One object, reused. */
  const camView = { position: [0, 0, 0], target: [0, 0, 0], fov: 26, aspect: 1 }, camP = new Vector3(), camF = new Vector3();
  function cameraIn(d) {
    camP.copy(camera.position); camF.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    d.anchor.worldToLocal(camP); d.anchor.worldToLocal(camF);
    camP.toArray(camView.position); camF.toArray(camView.target);
    camView.fov = camera.fov; camView.aspect = camera.aspect;
    return camView;
  }

  /* The calendar's outer box in a door's horror units (kit.calendar): the box is centred on its group's origin,
   * the face at z 0 (the frame's studs stand a little proud of it), the back DEPTH behind. Worked out on every call into one object per door; copy what you keep. */
  const CAL_RIM = 0.08, CAL_PROUD = 0.1;
  function calendarIn(d) {
    const o = d.hole, k = d.scale, c = d.calBox || (d.calBox = {});
    c.x0 = (-BOX_W / 2 - CAL_RIM - o.x) / k; c.x1 = (BOX_W / 2 + CAL_RIM - o.x) / k;
    c.y0 = (-BOX_H / 2 - CAL_RIM - o.y) / k; c.y1 = (BOX_H / 2 + CAL_RIM - o.y) / k;
    c.z0 = (-DEPTH - CAL_RIM) / k; c.z1 = CAL_PROUD / k;
    return c;
  }

  /* ---- Loading: shared by prefetch and open, so a hovered door's work is never done twice. ---- */
  // ownCompile false: the caller compiles it with the rest of the scene (a return visit's doors, behind the loader)
  function prepare(r, full, ownCompile = true) {
    if (!r.modP) r.modP = loadHorror(r.day);
    if (!full) return r.modP;
    if (!r.prepP) {
      r.prepP = r.modP.then(async (mod) => {
        const d = doors.get(r.day);
        // every contact also reaches the interior's props (interiors.js)
        const kit = makeKit({ day: r.day, cavity: d.cavity, fold: r.foldBox, touch: (p, pressure) => { touch(r, p, pressure); kit.interior?.touch(p, pressure); },
          cue: onCue && ((name, o) => onCue(r.day, name, o)), neighbours: () => neighboursOf(r.day),
          camera: camera && (() => cameraIn(d)), isView: camera && ((c) => c === camera), face: () => faceIn(d), calendar: () => calendarIn(d) });
        let inter = null;
        try { inter = buildInterior(r.day, d); } catch (e) { console.error(`day ${r.day} interior:`, e); }
        kit.interior = inter ? inter.api : null;
        let h;
        try { h = mod.build(kit); } catch (e) { console.error(`day ${r.day} build:`, e); h = placeholder.build(kit); mod = placeholder; }
        // Build its GPU pipelines before it is drawn: compiled on first draw they stalled the page 300-900 ms.
        // The director only sees the horror once they are ready (render/precompile.js).
        if (compile && ownCompile && inter) { try { await settle(compile(inter.root, d.anchor)); } catch (e) { console.warn(`day ${r.day} interior precompile:`, e); } }
        if (compile && ownCompile) { try { await settle(compile(h.root, d.anchor)); } catch (e) { console.warn(`day ${r.day} precompile:`, e); } }
        return { mod, kit, h, inter };
      });
    }
    return r.prepP;
  }

  // a compile that never settles must not hold a door shut for good
  const settle = (p) => {
    let timer;
    const late = new Promise((res) => { timer = setTimeout(() => { console.warn(`precompile still running after ${COMPILE_WAIT} ms`); res(); }, COMPILE_WAIT); });
    return Promise.race([Promise.resolve(p).finally(() => clearTimeout(timer)), late]);
  };

  /* Built ahead: once the page has been still for PRELOAD_QUIET, the next door that can open and has not
   * been built is built and compiled, one at a time, latest day first (today's door, for a visitor).
   * Nothing is drawn for it until it opens, so a still page costs nothing once they are all done.
   * preloadFew (phones): only today's door and the lowest one still shut, the two a visitor most likely taps.
   * Each build compiles in 8 ms slices a frame; on a phone's 16.7 ms frame, ten doors in a row made the first
   * half minute of a fresh visit jerky (Robin, 10 Dec 2026). Any other door starts building on the finger-down. */
  let quiet = 0, preloading = null;
  const shut = (day) => (live.get(day)?.phase ?? 'closed') === 'closed';
  function preloadStep(dt) {
    quiet = isActive() || hoverDay ? 0 : quiet + dt;
    if (preloading || quiet < PRELOAD_QUIET) return;
    const days = [];
    for (let day = 24; day >= 1; day--) if (doors.has(day) && allowed(day)) days.push(day);
    const order = preloadFew ? [days.find(shut), days.findLast(shut)] : days;
    for (const day of order) {
      if (!day) continue;
      const r = live.get(day);
      if (r && (r.phase !== 'closed' || r.prepP)) continue;
      preloading = prepare(runtimeFor(day), true).catch(() => {}).finally(() => { preloading = null; quiet = 0; });
      return;
    }
  }

  /** Start loading a door's horror before it is pressed: the pointer is on it, or a finger is down on it. */
  function prefetch(day, full = false) {
    if (!day || !allowed(day)) return;
    const r = runtimeFor(day);
    if (r.phase === 'closed') prepare(r, full);
  }

  async function mount(r, ownCompile = true) {
    const d = doors.get(r.day);
    const { mod, kit, h, inter } = await prepare(r, true, ownCompile);
    r.module = mod;
    r.kit = kit;
    r.horror = h;
    r.presentFor = Math.min(mod.presentCap || 10, Math.max(3, mod.presentFor || 4));
    if (inter) inter.mount();
    d.anchor.add(h.root);
  }

  function pose(r, phase, t, dt) {
    const settle = phase === 'static' ? 1 : phase === 'settle' ? clamp01((t - r.presentFor) / SETTLE_TIME) : 0;
    r.kit.uniforms.time.value = t;
    r.kit.uniforms.grey.value = smooth(0.12, 1, settle);
    r.kit.uniforms.dissolve.value = smooth(0, 0.85, settle);
    const rp = r.replay;
    const fromStatic = rp && phase !== 'static' ? 1 - smooth(rp.from, rp.from + REPLAY_BLEND, t) : 0;
    if (fromStatic > 0) {
      const g = r.kit.uniforms.grey, dv = r.kit.uniforms.dissolve;
      g.value += (1 - WAKE_COLOUR * rp.wake - g.value) * fromStatic;
      dv.value += (1 - dv.value) * fromStatic;
    }
    if (rp) {   // the lean a hover gave the whole root eases back out with the rest; update may still set its own
      const root = r.horror.root;
      root.position.copy(rp.pos).multiplyScalar(fromStatic);
      root.rotation.set(rp.rot.x * fromStatic, rp.rot.y * fromStatic, rp.rot.z * fromStatic);
    }
    const s = { t, dt, phase, settle, presentFor: r.presentFor, cavity: r.kit.cavity, touch: r.kit.touch, cue: r.kit.cue,
      fromStatic, fromWake: rp ? rp.wake : 0, pointer: rp ? rp.pointer : null, pointerNow: r.pointerNow || null };
    try { r.horror.update(s); } catch (e) {
      if (!r.errored) { console.error(`day ${r.day} update:`, e); r.errored = true; }
    }
  }

  /* D79 (Robin, 2026-12-06, note 214832: "Whenever you activate one, if I activate another one, make the previous
   * one reset to static within like 200 milliseconds, like a fast freezing"). A horror that is still performing
   * when another door is pressed goes from wherever it is to its static form in CUT_TIME. No horror is asked to
   * do this itself: the director takes what the horror looks like now (every object's place and every vertex and
   * instance), has it pose its static form once, and blends the one into the other. Where a mesh's make-up differs
   * between the two (a different vertex or instance count, other indices) it is swapped half way instead. A
   * horror's own shader uniforms take their static values on the first frame; the grey and the dissolve blend. */
  const CUT = chosen('D79');
  const same = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
  function cutSnap(root) {
    const objs = [], bufs = new Map();
    const take = (h, entry) => {
      if (!h || !h.array) return;
      let b = bufs.get(h);
      if (!b) bufs.set(h, b = { h, a: h.array.slice(), users: [] });
      b.users.push(entry);
    };
    root.traverse((o) => {
      const e = { o, v: o.visible, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(),
        m: o.matrixAutoUpdate ? null : o.matrix.clone(), n: o.isInstancedMesh ? o.count : null,
        d: o.geometry ? [o.geometry.drawRange.start, o.geometry.drawRange.count] : null };
      objs.push(e);
      const g = o.geometry;
      if (g) {
        for (const a of Object.values(g.attributes)) take(a.isInterleavedBufferAttribute ? a.data : a, e);
        take(g.index, e);
      }
      take(o.instanceMatrix, e); take(o.instanceColor, e);
    });
    return { objs, bufs };
  }
  function cut(r) {
    if (r.phase === 'closed' || r.frozen || r.cut) return;
    if (!r.horror) { r.cutWanted = true; return; }   // not built yet: it arrives already static (open)
    const U = r.kit.uniforms, tStatic = r.presentFor + SETTLE_TIME;
    const from = { grey: U.grey.value, dissolve: U.dissolve.value, time: U.time.value };
    const A = cutSnap(r.horror.root);
    r.replay = null; r.wake = r.wakeK = r.wakeTarget = r.wakeT = 0;
    pose(r, 'static', tStatic, 0);
    const to = { grey: U.grey.value, dissolve: U.dissolve.value, time: U.time.value };
    const tmp = { p: new Vector3(), q: r.horror.root.quaternion.clone(), s: new Vector3() };
    const objs = [];
    for (const e of A.objs) {
      const o = e.o, g = o.geometry;
      e.v1 = o.visible; e.p1 = o.position.clone(); e.q1 = o.quaternion.clone(); e.s1 = o.scale.clone();
      if (e.m) {   // placed by its matrix: blend what the matrix decomposes to
        e.m.decompose(e.p, e.q, e.s); o.matrix.decompose(e.p1, e.q1, e.s1);
      }
      e.n1 = o.isInstancedMesh ? o.count : null;
      e.d1 = g ? [g.drawRange.start, g.drawRange.count] : null;
      e.swap = e.n !== e.n1 || (e.d && (e.d[0] !== e.d1[0] || e.d[1] !== e.d1[1]));
      e.moves = !e.p.equals(e.p1) || !e.q.equals(e.q1) || !e.s.equals(e.s1);
    }
    const bufs = [];
    for (const b of A.bufs.values()) {
      const now = b.h.array;
      if (same(b.a, now)) continue;
      b.b = now.slice();
      // only floats on an unchanged make-up can be blended: indices, and anything on a mesh whose counts moved, swap
      b.swap = !(now instanceof Float32Array) || b.users.some((e) => e.swap);
      if (!(now instanceof Float32Array)) for (const e of b.users) e.swap = true;
      bufs.push(b);
    }
    for (const b of bufs) if (!b.swap && b.users.some((e) => e.swap)) b.swap = true;
    for (const e of A.objs) if (e.moves || e.swap || e.v !== e.v1) objs.push(e);
    r.cut = { t: 0, objs, bufs, from, to, tmp, half: false };
    r.phase = 'settle';
    cutApply(r, 0);
  }
  function cutApply(r, k) {
    const c = r.cut, U = r.kit.uniforms, first = k < 0.5;
    for (const key of ['grey', 'dissolve', 'time']) U[key].value = c.from[key] + (c.to[key] - c.from[key]) * k;
    for (const e of c.objs) {
      const o = e.o;
      o.visible = k >= 1 ? e.v1 : e.v || (e.v1 && !first);
      if (e.moves) {
        const p = e.m ? c.tmp.p : o.position, q = e.m ? c.tmp.q : o.quaternion, s = e.m ? c.tmp.s : o.scale;
        p.copy(e.p).lerp(e.p1, k); q.copy(e.q).slerp(e.q1, k); s.copy(e.s).lerp(e.s1, k);
        if (e.m) { o.matrix.compose(p, q, s); o.matrixWorldNeedsUpdate = true; }
      }
      if (e.swap) {
        const d = first ? e.d : e.d1;
        if (d) o.geometry.setDrawRange(d[0], d[1]);
        if (e.n !== null) o.count = first ? e.n : e.n1;
      }
    }
    for (const b of c.bufs) {
      const out = b.h.array;
      if (k >= 1) out.set(b.b);
      else if (b.swap) { if (first !== b.first) { out.set(first ? b.a : b.b); b.first = first; } else continue; }
      else { const a = b.a, to = b.b; for (let i = 0; i < out.length; i++) out[i] = a[i] + (to[i] - a[i]) * k; }
      b.h.needsUpdate = true;
    }
  }
  function cutStep(r, dt) {
    const c = r.cut;
    c.t += dt;
    const x = clamp01((c.t + 1e-6) / (c.dur || CUT_TIME));
    cutApply(r, 1 - (1 - x) ** 3);   // fast, then stopped
    if (x < 1) return;
    r.cut = null;
    cutDone(r);
  }
  function cutDone(r) {
    r.t = r.presentFor + SETTLE_TIME;
    r.phase = 'static'; r.frozen = true; r.wasCut = true;
    rest(r);
    onEvent({ type: 'static', day: r.day, name: r.module.name, cut: true });
  }
  /** Freeze every horror still performing behind a door other than `day`. */
  function cutOthers(day) { if (CUT) for (const r of live.values()) if (r.day !== day) cut(r); }

  /* At rest a horror's geometry does not change, but three re-uploads every DynamicDrawUsage attribute on every
   * render call (scene and each shadow pass), moved or not: with all doors open that was about 300 MB a second
   * and most of the frame. Frozen, those attributes go static (one last upload of the rest pose); a wake or
   * replay gives them back their dynamic usage before the horror moves again. Instance matrices are left as
   * they are: three chooses their buffer from the usage when the pipeline is built. */
  function rest(r) {
    if (r.rested || !r.horror) return;
    const list = r.rested = [];
    r.horror.root.traverse((o) => {
      const g = o.geometry;
      if (!g) return;
      for (const a of [...Object.values(g.attributes), g.index]) {
        if (a && a.usage === DynamicDrawUsage) { a.usage = StaticDrawUsage; a.needsUpdate = true; list.push(a); }
      }
    });
  }
  function unrest(r) {
    if (!r.rested) return;
    for (const a of r.rested) a.usage = DynamicDrawUsage;
    r.rested = null;
  }

  /** Start a door's click: its signature (or the locked knock) from this frame. */
  function click(r, events, k = 1) {
    r.click = { events, k, t: 0, prev: -1e-6, len: lengthOf(events) };
  }

  /** Open a door. `instant` puts it straight into its static form (a reload). `precompile` false leaves its
   *  pipelines to the caller: main.js restores a return visit's doors before its warm pass, which builds them. */
  async function open(day, { instant = false, precompile = true } = {}) {
    const r = runtimeFor(day);
    if (r.phase !== 'closed') return false;
    r.phase = 'opening';
    r.doorT = 0; r.foldAt = null;   // shut until its room is built and compiled, instant or not
    if (!instant) {
      cutOthers(day);
      r.t = -(MIN_HOLD + FOLD_LEAD);
      r.pressAt = performance.now();
      click(r, SIGNATURES[day] || SIGNATURES[1]);
    }
    await mount(r, precompile);
    if (instant) {
      r.foldAt = 0; r.doorT = FOLD_TIME; r.door = 1;
      r.lamp = r.lampOut = LAMP_OLD;
      setDoor(r, doors.get(day), 1, null);
      r.phase = 'static';
      pose(r, 'static', r.presentFor + SETTLE_TIME, 0);
      r.frozen = true;
      rest(r);
    } else {
      r.readyMs = performance.now() - r.pressAt;
      // the fold waits out the click's opening beats
      r.foldAt = Math.max(r.doorT, MIN_HOLD);
      r.t = Math.min(0, r.doorT - r.foldAt - FOLD_LEAD);
      onEvent({ type: 'open', day, name: r.module.name });
      if (r.cutWanted) {   // D79: another door was pressed while this one was still being built
        r.cutWanted = false;
        pose(r, 'static', r.presentFor + SETTLE_TIME, 0);
        cutDone(r);
      }
    }
    opened.add(day); saveOpened(opened);
    return true;
  }

  /** Fold a door to k with this frame's effects and record where its boards are, in horror units, for kit.keepOut. */
  function setDoor(r, d, k, fx) {
    const b = d.door.setFold(k, fx), f = d.doorFrame, u = f.unit;
    r.foldBox.x0 = f.x + b.x0 * u; r.foldBox.x1 = f.x + b.x1 * u;
    r.foldBox.z0 = f.z + b.z0 * u; r.foldBox.z1 = f.z + b.z1 * u;
  }

  /* ---- Waking: the pointer over an open door brings its static horror partly back. ---- */
  const toLocal = new Matrix4(), localRay = new Ray(), hit = new Vector3(), box = new Box3(), qa = new Vector3();

  /** Point a static horror's attention at p (horror units, local to its door), or let it sleep (p null). */
  function wakeAt(day, p) {
    const r = live.get(day);
    if (!r || !r.horror) return;
    r.wakeTarget = p && r.frozen ? 1 : 0;
    if (p) r.pointer.copy(p);
  }

  /** The pointer's ray in world space (or null): wakes whichever open door it falls in, sleeps the rest,
   *  and notes where it crosses a folded stack so dragging across the boards brushes them. */
  function gaze(ray) {
    let found = null;
    for (const r of live.values()) {
      if (r.brush) { r.brushPrev = r.brushPrev || new Vector3(); r.brushPrev.copy(r.brush); r.brushHad = true; } else r.brushHad = false;
      r.brushOn = false;
      if (!r.horror || r.phase === 'closed') { r.wakeTarget = 0; continue; }
      const d = doors.get(r.day);
      let inside = false;
      if (ray) {
        toLocal.copy(d.anchor.matrixWorld).invert();
        localRay.copy(ray).applyMatrix4(toLocal);
        const dz = localRay.direction.z;
        if (dz < -1e-6) {
          hit.copy(localRay.origin).addScaledVector(localRay.direction, -localRay.origin.z / dz);
          const c = r.kit.cavity;
          inside = Math.abs(hit.y) < c.h / 2 && Math.abs(hit.x) < c.w / 2 + 0.1;
          const fb = r.foldBox;
          if (inside && hit.x > fb.x0 - 0.08 && hit.x < fb.x1 + 0.08) {
            r.brush = r.brush || new Vector3();
            r.brush.set(hit.x, hit.y, (fb.z0 + fb.z1) / 2);
            r.brushOn = true;
          }
          inside = inside && Math.abs(hit.x) < c.w / 2;
        }
      }
      if (inside && r.frozen && !found) { found = r; wakeAt(r.day, hit); continue; }
      if (!r.frozen) {   // performing: where the pointer is, for a horror that watches it as it plays (s.pointerNow)
        if (inside) (r.pointerNow = r.pointerNow || new Vector3()).copy(hit); else r.pointerNow = null;
      }
      r.wakeTarget = 0;
    }
    for (const r of live.values()) if (!r.brushOn) r.brush = null;
    return found ? found.day : null;
  }

  /** Without a look(), the whole horror leans a few degrees towards the pointer, about its own middle. */
  function fallbackLook(r, s) {
    const root = r.horror.root;
    if (!r.pivot) {
      root.updateMatrixWorld(true);
      box.setFromObject(root);
      r.pivot = box.isEmpty() ? new Vector3(0, 0, -0.5) : box.getCenter(new Vector3());
      root.parent.worldToLocal(r.pivot);
    }
    qa.copy(s.pointer).sub(r.pivot);
    const yaw = Math.max(-1, Math.min(1, Math.atan2(qa.x, Math.max(0.2, qa.z)))) * FALLBACK_TILT;
    const pitch = Math.max(-1, Math.min(1, Math.atan2(qa.y, Math.max(0.2, qa.z)))) * FALLBACK_TILT;
    r.aim.x += (yaw - r.aim.x) * Math.min(1, s.dt * 1.5);
    r.aim.y += (pitch - r.aim.y) * Math.min(1, s.dt * 1.5);
    root.rotation.set(-r.aim.y * s.wake, r.aim.x * s.wake, 0);
    root.position.copy(r.pivot).sub(qa.copy(r.pivot).applyEuler(root.rotation));
  }

  function wakeStep(r, dt) {
    const was = r.wakeK;
    r.wakeK = clamp01(r.wakeK + (r.wakeTarget > 0 ? dt / WAKE_IN : -dt / WAKE_OUT));
    r.wake = ease.inOutCubic(r.wakeK);
    if (r.wakeK > 0) {
      if (was === 0) { r.wakeT = 0; r.aim.set(0, 0, 0); unrest(r); }
      r.wakeT += dt;
      r.kit.uniforms.grey.value = 1 - WAKE_COLOUR * r.wake;
      const s = { wake: r.wake, pointer: r.pointer, dt, t: r.wakeT, cavity: r.kit.cavity, presentFor: r.presentFor, touch: r.kit.touch, cue: r.kit.cue };
      try { if (r.horror.look) r.horror.look(s); else fallbackLook(r, s); } catch (e) {
        if (!r.lookErrored) { console.error(`day ${r.day} look:`, e); r.lookErrored = true; }
      }
    } else {
      // asleep again: exactly the static form a reload shows
      r.wakeT = 0;
      r.horror.root.position.set(0, 0, 0); r.horror.root.rotation.set(0, 0, 0);
      pose(r, 'static', r.presentFor + SETTLE_TIME, 0);
      rest(r);
    }
  }

  /** Play an open door's horror again from the start (Robin, 2026-12-04: "clicking on any one should replay it").
   *  Its click plays again on the folded stack, shorter and lighter, then the whole performance and settle run again. */
  function replay(day) {
    const r = live.get(day);
    if (!r || !r.horror || !r.frozen) return false;
    const from = Math.max(0, Math.min(r.presentFor - REPLAY_BLEND, r.module.replayFrom || 0));
    const root = r.horror.root;
    r.replay = { from, wake: r.wake, pointer: r.pointer ? r.pointer.clone() : new Vector3(0, 0, 0),
      pos: root.position.clone(), rot: root.rotation.clone() };
    r.wakeK = r.wake = r.wakeTarget = r.wakeT = 0;
    r.errored = r.lookErrored = false;
    cutOthers(day);
    r.wasCut = false;
    unrest(r);
    r.frozen = false; r.phase = 'opening'; r.t = from - REPLAY_LEAD;
    click(r, SIGNATURES[day] || SIGNATURES[1], REPLAY_K);
    r.click.replay = true;
    onEvent({ type: 'open', day, name: r.module.name, replay: true });
    return true;
  }

  /** A door not yet allowed: it knocks against its catch. */
  function rattle(day) { const r = runtimeFor(day); if (r.phase === 'closed') click(r, LOCKED); }

  let hoverDay = null, hoverFor = 0;
  function hover(day) {
    for (const r of live.values()) r.hoverTarget = r.day === day ? 1 : 0;
    if (day) runtimeFor(day).hoverTarget = 1;
    if (day !== hoverDay) { hoverDay = day; hoverFor = 0; prefetch(day); }
  }

  const EASED = ['a', 'bz', 'y', 'sx', 'sy'], LURCH = ['x', 'y', 'z', 'rz'];
  function easeReplay(r, fx, dt) {
    const n = fx.n, size = EASED.length * n + 1 + LURCH.length;
    const e = r.eased ||= { one: new Float32Array(size), two: new Float32Array(size) };
    const go = r.click && r.click.replay ? REPLAY_FOLD : 0, k = 1 - Math.exp(-REPLAY_EASE * dt);
    let left = 0, j = 0;
    const lag = (v) => {
      e.one[j] += (v * go - e.one[j]) * k; e.two[j] += (e.one[j] - e.two[j]) * k;
      left = Math.max(left, Math.abs(e.one[j]), Math.abs(e.two[j]));
      return e.two[j++];
    };
    for (const f of EASED) for (let i = 0; i < n; i++) fx[f][i] = lag(fx[f][i]);
    fx.z = lag(fx.z);
    for (const f of LURCH) fx.lurch[f] = lag(fx.lurch[f]);
    if (!go && left < 1e-5) r.eased = null;
  }

  const lurch = { x: 0, y: 0, z: 0, rz: 0 };
  function update(dt) {
    // a door the pointer has rested on is built ahead of the press, unless a horror is performing
    if (hoverDay) {
      hoverFor += dt;
      if (hoverFor >= DWELL && !busy()) prefetch(hoverDay, true);
    }
    preloadStep(dt);
    lurch.x = lurch.y = lurch.z = lurch.rz = 0;
    for (const r of live.values()) {
      const d = doors.get(r.day), fx = r.fx;
      clearFx(fx);
      if (r.phase !== 'closed') {
        r.doorT += dt;
        r.door = r.foldAt === null ? 0 : foldCurve(r.doorT - r.foldAt);
        if (!r.horror) r.t = -Math.max(0, (r.foldAt ?? Math.max(MIN_HOLD, r.doorT)) - r.doorT) - FOLD_LEAD;
      }
      // the click: this door's signature, echoing while it waits for its horror
      if (r.click) {
        const c = r.click;
        c.t += dt;
        const waiting = r.phase === 'opening' && !r.frozen && r.foldAt === null;
        const waitUntil = waiting ? Infinity : r.phase === 'opening' && r.doorT > 0 && r.foldAt !== null && c.k === 1 ? r.foldAt : 0;
        play(c.events, c.t, fx, { k: c.k, waitUntil });
        emits(c.events, c.prev, c.t, (kind, seam, count, colour) => dust.emit(r.day, kind, seam, count, colour), { k: c.k, waitUntil });
        if (onKnock) onsets(c.events, c.prev, c.t, fx.n, (kind, prm, k, delays) => onKnock(r.day, kind, prm, k, delays), { k: c.k, waitUntil });
        c.prev = c.t;
        if (!waiting && c.t > c.len + (waitUntil > 0 ? waitUntil : 0)) r.click = null;
      }
      if (r.eased || (r.click && r.click.replay)) easeReplay(r, fx, dt);
      // on a folded stack the boards cannot fold much further: the click sinks them into the cavity instead
      if (r.door > 0.6) {
        const k = clamp01((r.door - 0.6) / 0.4) * 0.35;
        for (let i = 0; i < fx.n; i++) fx.bz[i] -= fx.a[i] * k;
      }
      // contact: the pointer dragged across the stack brushes it, then every press this frame is sprung
      if (r.brush && r.brushHad && dt > 0) {
        const speed = r.brush.distanceTo(r.brushPrev) / dt;
        if (speed > 0.05) touch(r, r.brush, Math.min(BRUSH_MAX, speed * 0.12));
      }
      stepContact(r, dt);
      if (r.touched) {
        const u = d.doorFrame.unit;
        for (let i = 0; i < fx.n; i++) { fx.a[i] += r.ca[i]; fx.bz[i] -= (r.ca[i] / TOUCH_FOLD) * TOUCH_SINK / u; }
        fx.z -= r.depth / u;
      }
      r.hover += ((r.hoverTarget || 0) - r.hover) * Math.min(1, dt * 25);
      // hover parts the boards a crack
      const ajar = r.foldAt === null ? r.hover * 0.06 : 0;
      setDoor(r, d, Math.min(1, r.door + ajar), fx);
      lurch.x += fx.lurch.x; lurch.y += fx.lurch.y; lurch.z += fx.lurch.z; lurch.rz += fx.lurch.rz;
      // the lamp inside: up from the press, held while the horror is live, down to a glow once static
      const lampTo = r.phase === 'closed' ? 0 : r.frozen ? LAMP_OLD : LAMP_ACTIVE * smooth(0, 0.5, r.doorT);
      r.lamp += (lampTo - r.lamp) * Math.min(1, dt * (r.frozen ? 0.8 : 10));
      r.lampOut = Math.max(0, r.lamp + fx.lamp - (r.touched ? r.dip * r.lamp : 0));
      d.lamp.value = r.lampOut;
      if (fx.tintK > 0) d.lampColour.value.copy(lampRest).lerp(lampTint.set(fx.tint), fx.tintK);
      else d.lampColour.value.copy(lampRest);

      if (r.cut) { cutStep(r, dt); continue; }
      if (r.horror && r.frozen && (r.wakeTarget > 0 || r.wakeK > 0)) wakeStep(r, dt);
      if (!r.horror || r.frozen) continue;
      r.t += dt;
      if (r.replay && r.t < r.replay.from) continue;   // the click plays on the form it was clicked in
      if (r.replay && r.t > r.replay.from + REPLAY_BLEND) r.replay = null;
      if (r.t < 0) { pose(r, 'present', 0, 0); continue; }
      let phase = r.t < r.presentFor ? 'present' : r.t < r.presentFor + SETTLE_TIME ? 'settle' : 'static';
      if (phase !== r.phase && r.phase !== 'opening') onEvent({ type: phase, day: r.day, name: r.module.name });
      if (r.phase === 'opening' && phase === 'present') onEvent({ type: 'present', day: r.day, name: r.module.name });
      r.phase = phase;
      pose(r, phase, r.t, dt);
      // (D99) a horror may ask for the cut itself, at the end of its own performance: root.userData.cut = seconds
      const ask = r.horror.root.userData.cut;
      if (ask) { r.horror.root.userData.cut = 0; cut(r); if (r.cut) r.cut.dur = ask; }
      if (phase === 'static') { r.frozen = true; rest(r); }
    }
    // the whole box lurches with whatever moved inside it
    calendar.position.set(calendarRest.x + lurch.x, calendarRest.y + lurch.y, calendarRest.z + lurch.z);
    calendar.rotation.z = calendarRest.rz + lurch.rz;
    dust.update(dt);
  }

  /** What is going on, for the debug API and recorded verification. */
  function state() {
    return [...live.values()].map((r) => {
      const f = r.fx, L = f.lurch;
      let a = 0, m = f.lamp + 10 * (Math.abs(f.z) + Math.abs(L.x) + Math.abs(L.y) + Math.abs(L.z)) + Math.abs(L.rz) * 5;
      for (let i = 0; i < f.n; i++) {
        a = Math.max(a, Math.abs(f.a[i]));
        m += Math.abs(f.a[i]) + 10 * (Math.abs(f.bz[i]) + Math.abs(f.y[i]) + Math.abs(f.sx[i]) + Math.abs(f.sy[i]));
      }
      return {
        day: r.day, phase: r.phase, t: +r.t.toFixed(3), door: +r.door.toFixed(3), lamp: +r.lampOut.toFixed(3),
        name: r.module?.name || null, frozen: r.frozen, cut: !!(r.cut || r.wasCut), wake: +r.wake.toFixed(3),
        grey: r.kit ? +r.kit.uniforms.grey.value.toFixed(3) : 0,
        ready: !!r.horror, foldAt: r.foldAt, readyMs: r.readyMs === null ? null : Math.round(r.readyMs),
        click: r.click ? +r.click.t.toFixed(3) : null,
        fx: { m: +m.toFixed(4), a: +a.toFixed(4), z: +r.fx.z.toFixed(4), lamp: +r.fx.lamp.toFixed(3) },
        contact: r.touched ? +r.depth.toFixed(4) : 0,
      };
    });
  }

  /** A horror is performing or a door is mid-swing: no prefetch builds then. */
  function busy() {
    for (const r of live.values()) if ((r.horror && !r.frozen) || (r.phase === 'opening' && !r.horror)) return true;
    return false;
  }
  function isActive() {
    if (dust.live()) return true;
    for (const r of live.values()) {
      if (busy() || r.click || r.touched || r.wakeK > 0 || r.wakeTarget > 0 || Math.abs((r.hoverTarget || 0) - r.hover) > 0.001) return true;
      if (r.phase !== 'closed' && (r.foldAt === null || r.doorT < r.foldAt + FOLD_TIME)) return true;
    }
    return false;
  }
  function activeDay() { let best = null; for (const r of live.values()) if (r.horror && !r.frozen && r.t >= 0 && (!best || r.t < best.t)) best = r; return best; }

  /** The brightest lamp, for the one real light; it fades to nothing as that door's lamp drops to the old glow.
   *  A click's flare lifts it too. */
  function litDay() {
    let best = null;
    for (const r of live.values()) if (r.lampOut > LAMP_OLD + 0.005 && (!best || r.lampOut > best.lampOut)) best = r;
    return best ? { day: best.day, lamp: best.lampOut } : null;
  }

  /** How far a horror asks for the room to darken (root.userData.dim, 0 to 1), the strongest of those out. */
  function dim() {
    let k = 0;
    for (const r of live.values()) if (r.horror && !r.frozen) k = Math.max(k, r.horror.root.userData.dim || 0);
    return k;
  }

  /** The strongest light a horror asks to borrow (root.userData.glow: {k, colour, at, distance, decay}, at in
   *  its own units), for the one real lamp made at startup. Null when none asks; the lamp then goes back to
   *  the door lamp. Nothing here makes a light. */
  function glow() {
    let best = null;
    for (const r of live.values()) {
      const g = r.horror && !r.frozen && r.horror.root.userData.glow;
      if (g && g.k > 1e-3 && (!best || g.k > best.g.k)) best = { day: r.day, g, root: r.horror.root };
    }
    return best;
  }

  /** For checks and tools: press on day's boards at p (horror units) this frame, as a horror would. */
  function touchDay(day, p, pressure) { const r = live.get(day); if (r) touch(r, p, pressure); }

  return { open, replay, rattle, hover, prefetch, gaze, wakeAt, update, state, opened, isActive, activeDay, litDay, dim, glow, runtimeFor, touch: touchDay, dust };
}
