/* Folding doors. Each door is a row of upright boards hinged to one another, folding inward like a
 * concertina shutter and stacking against the left side of its opening. Nothing swings out of the
 * calendar: every board stays inside the opening or behind it.
 *
 * Folding: board 0 is hinged to the frame on the left and turns inward by theta; each next board
 * turns the other way, so the boards zig-zag and the free end runs back along the door's own
 * plane towards the hinge. There is an even number of boards, so the free end stays in that plane.
 * The hinge pins sit on the face inside each fold, so neighbouring boards close face to face and
 * never pass through each other.
 *
 * Door frame: x from 0 (the hinge side) to w, y centred, z = 0 at the middle of the closed door. */
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const BOARD_T = 0.032;     // board thickness
export const FOLD_MAX = 1.54;     // radians each board turns at fully open
const FOLD_LIMIT = Math.PI / 2 - 0.01; // no further, pushed or not: past it the boards would pass through each other
const TARGET_W = 0.4;             // about how wide a board is

/** An even number of boards, about TARGET_W wide each. */
export function boardCount(w) {
  let n = Math.max(2, Math.round(w / TARGET_W));
  if (n % 2) n += 1;
  return n;
}

/** Hinge pin offsets, on the inside face of each fold. */
const pinRight = (i) => (i % 2 === 0 ? BOARD_T / 2 : -BOARD_T / 2);
const pinLeft = (i) => (i === 0 ? -BOARD_T / 2 : pinRight(i - 1));

/**
 * Pose a folded door. k is 0 shut to 1 fully folded. Writes each board's position (its left edge,
 * mid thickness) and turn into out[i] = {x, z, a}. Returns the bounding box of every board, in the
 * door frame: {x0, x1, z0, z1}. `extra`, if given, adds a further inward fold per board (radians), as
 * a click or a horror pressing on them does. It acts on pairs: boards 2j and 2j+1 take the larger of
 * their two extras, so each V deepens evenly, its far end stays on the door's plane and the boards
 * beyond are drawn along, never pushed out through the front. No board turns outward past shut.
 */
export function foldPose(n, w, k, out, extra = null) {
  const p = w / n, base = k * FOLD_MAX;
  let px = 0, pz = -BOARD_T / 2;            // the frame hinge, on the back face
  let x0 = 0, x1 = 0, z0 = -BOARD_T / 2, z1 = BOARD_T / 2;
  for (let i = 0; i < n; i++) {
    const theta = extra ? Math.max(0, Math.min(FOLD_LIMIT, base + Math.max(extra[i & ~1], extra[i | 1] ?? extra[i & ~1]))) : base;
    const a = i % 2 === 0 ? theta : -theta;
    const c = Math.cos(a), s = Math.sin(a);
    // R(a)(x, z) = (x c + z s, -x s + z c): three's rotation about y
    const zl = pinLeft(i), zr = pinRight(i);
    const ox = px - zl * s, oz = pz - zl * c;
    out[i].x = ox; out[i].z = oz; out[i].a = a;
    // the four corners of this board, for the bounds
    for (const [lx, lz] of [[0, -BOARD_T / 2], [0, BOARD_T / 2], [p, -BOARD_T / 2], [p, BOARD_T / 2]]) {
      const cx = ox + lx * c + lz * s, cz = oz - lx * s + lz * c;
      if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cz < z0) z0 = cz; if (cz > z1) z1 = cz;
    }
    px = ox + p * c + zr * s;
    pz = oz - p * s + zr * c;
  }
  return { x0, x1, z0, z1 };
}

/** Write a door-space attribute so one material reads across all the boards as one surface. */
function doorSpace(geo, offsetX, w) {
  const pos = geo.attributes.position, arr = new Float32Array(pos.count * 2);
  for (let v = 0; v < pos.count; v++) {
    arr[v * 2] = pos.getX(v) + offsetX - w / 2 + pos.getZ(v) * 3;
    arr[v * 2 + 1] = pos.getY(v);
  }
  geo.setAttribute('doorP', new THREE.BufferAttribute(arr, 2));
  return geo;
}

/** A plane across part of the door, its uv the slice of the whole door's face it covers. */
function slicePlane(x0, x1, h, inset, w, mirror) {
  const geo = new THREE.PlaneGeometry(x1 - x0, h);
  const uvs = geo.attributes.uv, pos = geo.attributes.position;
  const span = w - 2 * inset;
  for (let v = 0; v < pos.count; v++) {
    const x = pos.getX(v) + (x0 + x1) / 2;            // door x
    const u = (x - inset) / span;
    uvs.setX(v, mirror ? 1 - u : u);
  }
  return geo;
}

/**
 * Build the boards of one door. bodyMat reads attribute 'doorP'; faceMat and insideMat read uv as
 * the whole door's face would. Returns {group, boards, pickables, n, p}.
 */
export function buildFoldingDoor({ w, h, bodyMat, faceMat, insideMat, day }) {
  const n = boardCount(w), p = w / n;
  const group = new THREE.Group();
  const boards = [], pickables = [], faces = [];
  const GAP = 0.004, FACE_IN = 0.015, BACK_IN = 0.025;
  for (let i = 0; i < n; i++) {
    const board = new THREE.Group();
    const bw = p - GAP;
    const bodyGeo = doorSpace(new RoundedBoxGeometry(bw, h, BOARD_T, 2, 0.012), i * p + p / 2, w);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.x = p / 2;
    body.castShadow = body.receiveShadow = true;
    // the painted face: inset at the outer edges of the door only
    const fx0 = Math.max(i * p + GAP, FACE_IN), fx1 = Math.min((i + 1) * p - GAP, w - FACE_IN);
    const face = new THREE.Mesh(slicePlane(fx0, fx1, h - 2 * FACE_IN, FACE_IN, w, false), faceMat);
    face.position.set((fx0 + fx1) / 2 - i * p, 0, BOARD_T / 2 + 0.0015);
    face.receiveShadow = true;
    const bx0 = Math.max(i * p + GAP, BACK_IN), bx1 = Math.min((i + 1) * p - GAP, w - BACK_IN);
    const inside = new THREE.Mesh(slicePlane(bx0, bx1, h - 2 * BACK_IN, BACK_IN, w, true), insideMat);
    inside.position.set((bx0 + bx1) / 2 - i * p, 0, -BOARD_T / 2 - 0.0015);
    inside.rotation.y = Math.PI;
    inside.receiveShadow = true;
    board.add(body, face, inside);
    face.userData.rest = face.position.clone();
    faces.push(face);
    for (const m of [body, face, inside]) m.userData.day = day;
    pickables.push(body, face);
    group.add(board);
    boards.push(board);
  }
  const pose = Array.from({ length: n }, () => ({ x: 0, z: 0, a: 0 }));
  /** Fold to k (0 shut, 1 open); returns the bounds in the door frame. `fx` (calendar/knocks.js) adds
   *  per board: a further fold `a`, a lift `y`, a thump outward `bz` and the painted face sliding `sx`, `sy`;
   *  and `z`, the whole door pushed in. */
  function setFold(k, fx = null) {
    const b = foldPose(n, w, k, pose, fx && fx.a);
    const dz = fx ? fx.z : 0;
    let lo = 0, hi = 0;
    for (let i = 0; i < n; i++) {
      if (fx) { lo = Math.min(lo, fx.bz[i]); hi = Math.max(hi, fx.bz[i]); }
      boards[i].position.set(pose[i].x, fx ? fx.y[i] : 0, pose[i].z + dz + (fx ? fx.bz[i] : 0));
      boards[i].rotation.y = pose[i].a;
      const f = faces[i], r = f.userData.rest;
      f.position.set(r.x + (fx ? fx.sx[i] : 0), r.y + (fx ? fx.sy[i] : 0), r.z);
    }
    b.z0 += dz + lo; b.z1 += dz + hi;
    return b;
  }
  setFold(0);
  return { group, boards, pickables, faces, n, p, setFold };
}
