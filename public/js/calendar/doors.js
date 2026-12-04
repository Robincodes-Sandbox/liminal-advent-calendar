/* The life of a door: closed, opening, the horror present for 3 to 5 seconds, settling into its
 * greyed static form, then static and frozen. The director owns the timeline and drives each
 * horror's kit uniforms; the horror module only builds geometry and poses it from the state it
 * is handed. See docs/HORROR-CONTRACT.md. */
import { makeKit, ease, smooth, clamp01 } from '../horrors/kit.js';

/** The door's openness (0..1) at time t: it gives a crack, holds as if something is deciding, then
 * swings slowly open, slowing hard as it reaches the stop. No bounce. */
function swing(t) {
  const give = 0.05 * smooth(0, 0.35, t);
  const k = clamp01((t - 0.75) / (DOOR_TIME - 0.75));
  const open = ease.inOutCubic(k);
  return give + (1 - 0.05) * open;
}

export const OPEN_ANGLE = 1.95;   // radians a door swings out to
const DOOR_TIME = 2.8;            // seconds for the swing: a give, a held beat, a slow heavy swing
const HORROR_DELAY = 1.9;         // seconds into the swing before the horror starts (the leaf is mostly clear)
export const SETTLE_TIME = 1.6;   // seconds from present to static
const STORE = 'liminal-advent:opened';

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

export function makeDirector({ doors, onEvent = () => {} }) {
  const opened = loadOpened();
  const live = new Map(); // day -> runtime

  function runtimeFor(day) {
    let r = live.get(day);
    if (!r) {
      r = { day, phase: 'closed', door: 0, doorT: 0, t: 0, hover: 0, rattle: 0, horror: null, module: null, frozen: false };
      live.set(day, r);
    }
    return r;
  }

  async function mount(r) {
    const d = doors.get(r.day);
    const mod = await loadHorror(r.day);
    const kit = makeKit({ day: r.day, cavity: d.cavity });
    let h;
    try { h = mod.build(kit); } catch (e) { console.error(`day ${r.day} build:`, e); h = placeholder.build(kit); r.module = placeholder; }
    r.module = r.module || mod;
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
      r.phase = 'static';
      pose(r, 'static', r.presentFor + SETTLE_TIME, 0);
      r.frozen = true;
    } else {
      r.t = -HORROR_DELAY;
      onEvent({ type: 'open', day, name: r.module.name });
    }
    opened.add(day); saveOpened(opened);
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
      r.hover += ((r.hoverTarget || 0) - r.hover) * Math.min(1, dt * 10);
      r.rattle = Math.max(0, r.rattle - dt * 1.6);
      const shake = r.rattle > 0 ? Math.sin(r.rattle * 60) * 0.035 * r.rattle : 0;
      const ajar = r.phase === 'closed' ? r.hover * 0.07 : 0;
      d.pivot.rotation.y = -(r.door * OPEN_ANGLE + ajar + shake);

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
      day: r.day, phase: r.phase, t: +r.t.toFixed(3), door: +r.door.toFixed(3),
      name: r.module?.name || null, frozen: r.frozen,
      grey: r.kit ? +r.kit.uniforms.grey.value.toFixed(3) : 0,
    }));
  }

  function isActive() { for (const r of live.values()) if ((r.horror && !r.frozen) || r.rattle > 0 || Math.abs((r.hoverTarget || 0) - r.hover) > 0.001 || (r.phase !== 'closed' && r.doorT < DOOR_TIME)) return true; return false; }
  function activeDay() { let best = null; for (const r of live.values()) if (r.horror && !r.frozen && r.t >= 0 && (!best || r.t < best.t)) best = r; return best; }

  return { open, rattle, hover, update, state, opened, isActive, activeDay, runtimeFor };
}
