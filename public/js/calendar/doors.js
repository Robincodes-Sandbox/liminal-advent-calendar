/* The life of a door: closed, opening, the horror present for 3 to 5 seconds, settling into its
 * greyed static form, then static and frozen. The director owns the timeline and drives each
 * horror's kit uniforms; the horror module only builds geometry and poses it from the state it
 * is handed. See docs/HORROR-CONTRACT.md. */
import { Vector3, Matrix4, Ray, Box3 } from 'three/webgpu';
import { makeKit, ease, smooth, clamp01 } from '../horrors/kit.js';

/** The door's fold (0..1) at time t: the boards jolt a crack on the press, hold a beat as if something
 * is deciding, then fold inward, slowing hard as they stack against the side. No bounce, nothing comes
 * outward. (Robin, 2026-12-04: "need a lot more immediate feedback": the give lands within 0.1 s.) */
const GIVE = 0.07, HOLD = 0.3;
function swing(t) {
  const give = GIVE * smooth(0, 0.1, t);
  const k = clamp01((t - HOLD) / (DOOR_TIME - HOLD));
  const open = ease.inOutCubic(k);
  return give + (1 - GIVE) * open;
}

const DOOR_TIME = 2.0;            // seconds for the swing: a give, a held beat, a heavy swing
const REPLAY_LEAD = 0.15;         // seconds the lamp warms on the opening pose before a replay moves
const HORROR_DELAY = 1.25;        // seconds into the fold before the horror starts (kit.keepOut follows the boards)
export const SETTLE_TIME = 1.6;   // seconds from present to static
const STORE = 'liminal-advent:opened';
// Lamp levels inside an open door: bright while its horror performs, dim once it is static.
export const LAMP_ACTIVE = 1, LAMP_OLD = 0.2;
// Waking a static horror under the pointer (Robin, 2026-12-04: "when hovering over an inactive entity it
// should come to life slightly"): seconds to wake and to fall back asleep, and how much colour returns.
export const WAKE_IN = 0.35, WAKE_OUT = 1.2, WAKE_COLOUR = 0.25;
const FALLBACK_TILT = 0.06;       // radians a horror without a look() leans towards the pointer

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

async function loadHorror(day) {
  const file = `../horrors/day${String(day).padStart(2, '0')}.js`;
  try {
    const mod = await import(file);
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

export function makeDirector({ doors, onEvent = () => {}, compile = null }) {
  const opened = loadOpened();
  const live = new Map(); // day -> runtime

  function runtimeFor(day) {
    let r = live.get(day);
    if (!r) {
      r = { day, phase: 'closed', door: 0, doorT: 0, t: 0, hover: 0, rattle: 0, horror: null, module: null, frozen: false,
        lamp: 0, foldBox: { x0: 0, x1: 0, z0: 0, z1: 0 },
        wake: 0, wakeK: 0, wakeTarget: 0, wakeT: 0, pointer: new Vector3(), aim: new Vector3(), pivot: null };
      live.set(day, r);
    }
    return r;
  }

  async function mount(r) {
    const d = doors.get(r.day);
    const mod = await loadHorror(r.day);
    const kit = makeKit({ day: r.day, cavity: d.cavity, fold: r.foldBox });
    let h;
    try { h = mod.build(kit); } catch (e) { console.error(`day ${r.day} build:`, e); h = placeholder.build(kit); r.module = placeholder; }
    r.module = r.module || mod;
    // Build its GPU pipelines before it is drawn: compiled on first draw they stalled the page 300-900 ms.
    // The director only sees the horror once they are ready (render/precompile.js).
    if (compile) { try { await compile(h.root, d.anchor); } catch (e) { console.warn(`day ${r.day} precompile:`, e); } }
    r.kit = kit;
    r.horror = h;
    r.presentFor = Math.min(5, Math.max(3, mod.presentFor || 4));
    d.anchor.add(h.root);
  }

  function pose(r, phase, t, dt) {
    const settle = phase === 'static' ? 1 : phase === 'settle' ? clamp01((t - r.presentFor) / SETTLE_TIME) : 0;
    r.kit.uniforms.time.value = t;
    r.kit.uniforms.grey.value = smooth(0.12, 1, settle);
    r.kit.uniforms.dissolve.value = smooth(0, 0.85, settle);
    const s = { t, dt, phase, settle, presentFor: r.presentFor, cavity: r.kit.cavity };
    try { r.horror.update(s); } catch (e) {
      if (!r.errored) { console.error(`day ${r.day} update:`, e); r.errored = true; }
    }
  }

  /** Open a door. `instant` puts it straight into its static form (a reload). */
  async function open(day, { instant = false } = {}) {
    const r = runtimeFor(day);
    if (r.phase !== 'closed') return false;
    r.phase = 'opening';
    r.doorT = instant ? DOOR_TIME : 0;
    await mount(r);
    if (instant) {
      r.door = 1;
      r.lamp = LAMP_OLD;
      setDoor(r, doors.get(day), 1);
      r.phase = 'static';
      pose(r, 'static', r.presentFor + SETTLE_TIME, 0);
      r.frozen = true;
    } else {
      r.t = Math.min(0, r.doorT - HORROR_DELAY); // the swing ran on while it compiled
      onEvent({ type: 'open', day, name: r.module.name });
    }
    opened.add(day); saveOpened(opened);
    return true;
  }

  /** Fold a door to k and record where its boards are, in horror units, for kit.keepOut. */
  function setDoor(r, d, k) {
    const b = d.door.setFold(k), f = d.doorFrame, u = f.unit;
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

  /** The pointer's ray in world space (or null): wakes whichever open door it falls in, sleeps the rest. */
  function gaze(ray) {
    let found = null;
    for (const r of live.values()) {
      if (!r.horror || !r.frozen) { r.wakeTarget = 0; continue; }
      const d = doors.get(r.day);
      if (ray && !found) {
        toLocal.copy(d.anchor.matrixWorld).invert();
        localRay.copy(ray).applyMatrix4(toLocal);
        const dz = localRay.direction.z;
        if (dz < -1e-6) {
          hit.copy(localRay.origin).addScaledVector(localRay.direction, -localRay.origin.z / dz);
          const c = r.kit.cavity;
          if (Math.abs(hit.x) < c.w / 2 && Math.abs(hit.y) < c.h / 2) { found = r; wakeAt(r.day, hit); continue; }
        }
      }
      r.wakeTarget = 0;
    }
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
      if (was === 0) { r.wakeT = 0; r.aim.set(0, 0, 0); }
      r.wakeT += dt;
      r.kit.uniforms.grey.value = 1 - WAKE_COLOUR * r.wake;
      const s = { wake: r.wake, pointer: r.pointer, dt, t: r.wakeT, cavity: r.kit.cavity, presentFor: r.presentFor };
      try { if (r.horror.look) r.horror.look(s); else fallbackLook(r, s); } catch (e) {
        if (!r.lookErrored) { console.error(`day ${r.day} look:`, e); r.lookErrored = true; }
      }
    } else {
      // asleep again: exactly the static form a reload shows
      r.wakeT = 0;
      r.horror.root.position.set(0, 0, 0); r.horror.root.rotation.set(0, 0, 0);
      pose(r, 'static', r.presentFor + SETTLE_TIME, 0);
    }
  }

  /** Play an open door's horror again from the start (Robin, 2026-12-04: "clicking on any one should replay it").
   *  The lamp comes back up over a short beat on the opening pose, then the whole performance and settle run again. */
  function replay(day) {
    const r = live.get(day);
    if (!r || !r.horror || !r.frozen) return false;
    r.wakeK = r.wake = r.wakeTarget = r.wakeT = 0;
    r.horror.root.position.set(0, 0, 0); r.horror.root.rotation.set(0, 0, 0);
    r.errored = r.lookErrored = false;
    r.frozen = false; r.phase = 'opening'; r.t = -REPLAY_LEAD;
    onEvent({ type: 'open', day, name: r.module.name, replay: true });
    return true;
  }

  function rattle(day) { runtimeFor(day).rattle = 1; }
  function hover(day) { for (const r of live.values()) r.hoverTarget = r.day === day ? 1 : 0; if (day) runtimeFor(day).hoverTarget = 1; }

  function update(dt) {
    for (const r of live.values()) {
      const d = doors.get(r.day);
      // door swing, hover lift and the locked rattle
      if (r.phase !== 'closed') {
        r.doorT = Math.min(DOOR_TIME, r.doorT + dt);
        r.door = swing(r.doorT);
      }
      r.hover += ((r.hoverTarget || 0) - r.hover) * Math.min(1, dt * 25);
      r.rattle = Math.max(0, r.rattle - dt * 1.6);
      // hover parts the boards a crack; a locked door's boards knock against their catch
      const shake = r.rattle > 0 ? Math.abs(Math.sin(r.rattle * 60)) * 0.03 * r.rattle : 0;
      const ajar = r.phase === 'closed' ? r.hover * 0.06 : 0;
      setDoor(r, d, Math.min(1, r.door + ajar + shake));
      // the lamp inside: up with the fold, held while the horror is live, down to a glow once static
      const lampTo = r.phase === 'closed' ? 0 : r.frozen ? LAMP_OLD : LAMP_ACTIVE * smooth(0, 0.5, r.doorT);
      r.lamp += (lampTo - r.lamp) * Math.min(1, dt * (r.frozen ? 0.8 : 10));
      d.lamp.value = r.lamp;

      if (r.horror && r.frozen && (r.wakeTarget > 0 || r.wakeK > 0)) wakeStep(r, dt);
      if (!r.horror || r.frozen) continue;
      r.t += dt;
      if (r.t < 0) { pose(r, 'present', 0, 0); continue; }
      let phase = r.t < r.presentFor ? 'present' : r.t < r.presentFor + SETTLE_TIME ? 'settle' : 'static';
      if (phase !== r.phase && r.phase !== 'opening') onEvent({ type: phase, day: r.day, name: r.module.name });
      if (r.phase === 'opening' && phase === 'present') onEvent({ type: 'present', day: r.day, name: r.module.name });
      r.phase = phase;
      pose(r, phase, r.t, dt);
      if (phase === 'static') r.frozen = true;
    }
  }

  /** What is going on, for the debug API and recorded verification. */
  function state() {
    return [...live.values()].map((r) => ({
      day: r.day, phase: r.phase, t: +r.t.toFixed(3), door: +r.door.toFixed(3), lamp: +r.lamp.toFixed(3),
      name: r.module?.name || null, frozen: r.frozen, wake: +r.wake.toFixed(3),
      grey: r.kit ? +r.kit.uniforms.grey.value.toFixed(3) : 0,
    }));
  }

  function isActive() { for (const r of live.values()) if ((r.horror && !r.frozen) || r.wakeK > 0 || r.wakeTarget > 0 || r.rattle > 0 || Math.abs((r.hoverTarget || 0) - r.hover) > 0.001 || (r.phase !== 'closed' && r.doorT < DOOR_TIME)) return true; return false; }
  function activeDay() { let best = null; for (const r of live.values()) if (r.horror && !r.frozen && r.t >= 0 && (!best || r.t < best.t)) best = r; return best; }

  /** The brightest lamp, for the one real light; it fades to nothing as that door's lamp drops to the old glow. */
  function litDay() { let best = null; for (const r of live.values()) if (r.lamp > LAMP_OLD + 0.005 && (!best || r.lamp > best.lamp)) best = r; return best; }

  return { open, replay, rattle, hover, gaze, wakeAt, update, state, opened, isActive, activeDay, litDay, runtimeFor };
}
