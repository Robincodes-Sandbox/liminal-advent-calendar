/**
 * Sound from motion, for a horror that does not call kit.cue itself (docs/HORROR-CONTRACT.md, "Sound").
 * A few of its parts are watched each frame, in the horror's own space so the calendar's drift does not
 * count. A part is a mesh or one instance of an instanced mesh (most horrors move their pieces through
 * instance matrices). The motion language holds poses and cuts between them (horrors/motion.js), so a
 * part that has been still and then jumps gets a tick (a snap if the jump is big for its size), and a
 * part that was moving fast and stops dead gets a thud. Bigger parts sound lower and louder. A part
 * rests a while after it sounds. Parts that move on the same frame (one pose cut moving several)
 * make one sound, the strongest, a little louder for each; a horror makes three sounds a second at most. The parts are chosen
 * again every few seconds, since instances come and go.
 */
import { Vector3, Matrix4, Quaternion } from 'three/webgpu';

const PARTS = 8, STILL = 0.002, REST = 0.15, PER_SECOND = 3, REPICK = 3;
const m = new Matrix4(), inv = new Matrix4(), im = new Matrix4(), v = new Vector3(), q = new Quaternion(), sc = new Vector3();

function visible(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }

/** Every candidate part with its size. */
function candidates(root) {
  root.updateWorldMatrix(true, true);
  const out = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !visible(o)) return;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    const r0 = g.boundingSphere.radius, ws = o.matrixWorld.getMaxScaleOnAxis();
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, im); im.decompose(v, q, sc);
        const r = r0 * Math.max(sc.x, sc.y, sc.z) * ws;
        if (r > 1e-5) out.push({ key: `${o.uuid}:${i}`, o, i, r });
      }
    } else out.push({ key: o.uuid, o, i: -1, r: r0 * ws });
  });
  return out;
}

/** Three points on the part (centre, and one radius out on x and y), in the root's space. */
function points(p, root) {
  const g = p.o.geometry, c = g.boundingSphere.center, r = Math.max(1e-6, g.boundingSphere.radius);
  m.multiplyMatrices(inv.copy(root.matrixWorld).invert(), p.o.matrixWorld);
  if (p.i >= 0) { if (p.i >= p.o.count) return null; p.o.getMatrixAt(p.i, im); m.multiply(im); }
  return [[0, 0, 0], [r, 0, 0], [0, r, 0]].map(([x, y, z]) => new Vector3(c.x + x, c.y + y, c.z + z).applyMatrix4(m));
}

export function makeSonifier() {
  const horrors = new Map(); // day -> watch state
  const quiet = new Set();   // days whose horror cues for itself

  function pick(h, root) {
    const all = candidates(root).sort((a, b) => b.r - a.r);
    if (!all.length) { h.parts = []; return; }
    h.whole = Math.max(1e-6, all[0].r * 2);
    // the biggest few and a spread of the rest: bodies and their small moving ends
    const chosen = all.slice(0, PARTS / 2), rest = all.slice(PARTS / 2), step = Math.max(1, Math.floor(rest.length / (PARTS / 2)));
    for (let i = 0; i < rest.length && chosen.length < PARTS; i += step) chosen.push(rest[i]);
    const old = new Map((h.parts || []).map((p) => [p.key, p]));
    h.parts = chosen.map((c) => old.get(c.key) || { ...c, prev: null, still: 0, ema: 0, fast: 0, restUntil: -1 });
  }

  return {
    /** The horror on this day cues for itself: stop listening to it. */
    silence(day) { quiet.add(day); horrors.delete(day); },
    forget(day) { horrors.delete(day); },
    /** Once a frame per live horror; out(name, { p (world), strength, bulk }). */
    update(day, root, t, dt, out) {
      if (quiet.has(day) || !root) return;
      let h = horrors.get(day);
      if (!h || h.root !== root) { h = { root, tokens: PER_SECOND, pickedAt: -1e9, parts: [] }; horrors.set(day, h); }
      if (t - h.pickedAt > REPICK) { h.pickedAt = t; pick(h, root); }
      h.tokens = Math.min(PER_SECOND, h.tokens + dt * PER_SECOND);
      let best = null, count = 0;
      for (const p of h.parts) {
        const now = visible(p.o) ? points(p, root) : null;
        if (!now) { p.prev = null; continue; }
        if (!p.prev) { p.prev = now; continue; }
        let d = 0;
        for (let i = 0; i < now.length; i++) d = Math.max(d, now[i].distanceTo(p.prev[i]));
        p.prev = now;
        d /= p.r;
        const bulk = Math.min(1, p.r / h.whole);
        let cue = null;
        if (d < STILL) {
          if (p.fast >= 4 && p.ema > 0.04) cue = ['thud', Math.min(1, p.ema * 8)];
          p.still++; p.fast = 0;
        } else {
          if (p.still >= 2 && d > Math.max(0.03, 3 * p.ema)) cue = [d > 0.15 ? 'snap' : 'tick', Math.min(1, 0.25 + d * 3)];
          p.still = 0;
          p.fast = d > 0.04 ? p.fast + 1 : 0;
        }
        p.ema = p.ema * 0.8 + d * 0.2;
        if (cue && t >= p.restUntil) {
          p.restUntil = t + REST; count++;
          const rank = (c) => (c.name === 'thud' ? 2 : c.name === 'snap' ? 1 : 0) + c.strength * 0.5 + c.bulk * 0.5;
          const c = { name: cue[0], strength: cue[1], bulk, at: now[0] };
          if (!best || rank(c) > rank(best)) best = c;
        }
      }
      if (best && h.tokens >= 1) {
        h.tokens -= 1;
        out(best.name, { p: best.at.clone().applyMatrix4(root.matrixWorld), strength: Math.min(1, best.strength * (1 + 0.15 * (count - 1))), bulk: best.bulk });
      }
    },
  };
}
