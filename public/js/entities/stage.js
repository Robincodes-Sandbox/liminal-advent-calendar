/* Leaving the room: an entity comes out of its door, grows, floats in front of the calendar and goes
 * back to its static form. docs/ENTITY-SYSTEM.md, "Staging".
 *
 * The rules it keeps (docs/HORROR-CONTRACT.md, the round 7 brief):
 *  - nothing passes through the calendar's solid geometry: the route goes out through the mouth of the
 *    opening, never through the face, and while any part is behind or level with the face it is no
 *    larger than the opening lets it be (fitScale);
 *  - out in front it stays in a camera-safe zone: in front of the face by its radius, no nearer the
 *    camera than `minDist`, inside the view with a margin, and never filling more than `maxFrac` of the
 *    view's height (maxScale);
 *  - the static form is untouched: the stage only shapes the presentation; the entity's settle brings it
 *    home along the same route reversed, and its static pose is inside the ±1.5 box as before.
 *
 * The camera comes from kit.camera() (the scene's camera in this door's horror units, read live, so on an
 * upright phone, where the camera comes in close, the zone moves in with it), or the motion lab's fixed
 * camera, or a default straight out of the door.
 *
 *   const stage = makeStage(kit, { clear: 0.3 });
 *   stage.route(u, inside, outside, out)       // the path out through the mouth, u 0..1
 *   stage.fitScale(radius)                     // the scale at which a body of that radius passes the mouth
 *   stage.maxScale(p, radius)                  // the largest scale it may have at p
 *   stage.safe(p, radius, out)                 // p moved into the safe zone
 *   stage.toward(dist, out)                    // the point on the line from the door to the camera, dist from the camera
 *   stage.fitView(p, radius)                   // decision D8: the scale (at most 1) that keeps a body wholly in view
 */
import { chosen } from './decisions.js';

// the desktop frame's shape, which a body keeps to when D8 is reverted (the same size as on a desktop,
// free to leave a narrower frame)
const DESKTOP_ASPECT = 1.6;
export function makeStage(kit, { clear = 0.3, margin = 0.1, maxFrac = 0.6, minDist = 1.6, edge = 0.12 } = {}) {
  const { THREE, cavity } = kit;
  const w2 = cavity.w / 2, h2 = cavity.h / 2;
  const cam = { pos: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(), tanV: 0.23, aspect: 1.6 };
  const fallback = { position: [0, 0.2, 12], target: [0, 0, 0], fov: 26, aspect: 1.6 };
  const tgt = new THREE.Vector3(), d = new THREE.Vector3(), M = new THREE.Vector3(), C = new THREE.Vector3(), a = new THREE.Vector3();

  /** Read the camera (call once a frame, before the rest). */
  function view() {
    const c = (kit.camera && kit.camera()) || fallback;
    cam.pos.fromArray(c.position); tgt.fromArray(c.target);
    cam.fwd.subVectors(tgt, cam.pos).normalize();
    cam.right.crossVectors(cam.fwd, a.set(0, 1, 0)).normalize();
    cam.up.crossVectors(cam.right, cam.fwd);
    cam.tanV = Math.tan((c.fov * Math.PI) / 360); cam.aspect = c.aspect || DESKTOP_ASPECT;
    // D8 reverted: placed as on a desktop, whatever the screen
    if (!chosen('D8')) cam.aspect = Math.max(cam.aspect, DESKTOP_ASPECT);
    return cam;
  }

  const fitScale = (radius) => Math.max(0.05, (Math.min(w2, h2) - edge) / Math.max(1e-6, radius));

  function maxScale(p, radius) {
    const dist = d.subVectors(p, cam.pos).dot(cam.fwd);
    return Math.max(0.05, (Math.max(0.01, dist) * cam.tanV * maxFrac) / Math.max(1e-6, radius));
  }

  function safe(p, radius, out = p) {
    out.copy(p);
    // inside the view, with the body's own size and a margin kept from every edge
    let dist = d.subVectors(out, cam.pos).dot(cam.fwd);
    dist = Math.max(minDist + radius, dist);
    const hv = dist * cam.tanV, hh = hv * cam.aspect;
    let x = d.subVectors(out, cam.pos).dot(cam.right), y = d.dot(cam.up);
    const lx = Math.max(0, hh * (1 - margin) - radius), ly = Math.max(0, hv * (1 - margin) - radius);
    x = Math.max(-lx, Math.min(lx, x)); y = Math.max(-ly, Math.min(ly, y));
    out.copy(cam.pos).addScaledVector(cam.fwd, dist).addScaledVector(cam.right, x).addScaledVector(cam.up, y);
    // in front of the face by its radius (the face is z = 0 everywhere round the opening)
    if (out.z < radius + 0.06) out.z = radius + 0.06;
    return out;
  }

  /** Decision D8 (docs/entities/DECISIONS.md): out of the room on a narrow screen (an upright phone, #81),
   *  the scale that keeps a body of `radius` at p wholly inside the view with the margin, never above 1.
   *  Reverted ('alt'): 1, the desktop size, and the body may leave the frame. */
  function fitView(p, radius) {
    if (!chosen('D8')) return 1;
    const dist = Math.max(0.01, d.subVectors(p, cam.pos).dot(cam.fwd));
    const hv = dist * cam.tanV, hh = hv * cam.aspect;
    const x = Math.abs(d.dot(cam.right)), y = Math.abs(d.dot(cam.up));
    // the body's reach from p must stay inside the frame less its margin, on both axes
    const room = Math.min(hh * (1 - margin) - x, hv * (1 - margin) - y);
    return Math.max(0.05, Math.min(1, room / Math.max(1e-6, radius)));
  }

  function toward(dist, out) {
    d.copy(cam.pos).negate().normalize();          // from the camera to the door's centre
    return out.copy(cam.pos).addScaledVector(d, dist);
  }

  /** The path from a point inside the cavity to one in front: straight to the mouth (the opening at
   *  z = clear, x and y held `edge` inside the lip), then a curve that leaves along the same line and
   *  bends to the destination. Every point of it is either inside the cavity's box or at z >= clear. */
  function route(u, inside, outside, out) {
    M.set(Math.max(-(w2 - edge), Math.min(w2 - edge, inside.x)), Math.max(-(h2 - edge), Math.min(h2 - edge, inside.y)), clear);
    const l1 = inside.distanceTo(M);
    d.subVectors(M, inside).normalize();
    if (d.z < 0.3) { d.z = 0.3; d.normalize(); }
    const l2 = M.distanceTo(outside);
    C.copy(M).addScaledVector(d, l2 * 0.45);
    if (C.z < clear) C.z = clear;
    const s = u * (l1 + l2);
    if (s <= l1) return out.copy(inside).lerp(M, l1 > 0 ? s / l1 : 1);
    const k = Math.min(1, (s - l1) / Math.max(1e-6, l2)), k1 = 1 - k;
    return out.set(
      k1 * k1 * M.x + 2 * k1 * k * C.x + k * k * outside.x,
      k1 * k1 * M.y + 2 * k1 * k * C.y + k * k * outside.y,
      k1 * k1 * M.z + 2 * k1 * k * C.z + k * k * outside.z);
  }

  return { cam, view, fitScale, maxScale, safe, fitView, toward, route, clear };
}
