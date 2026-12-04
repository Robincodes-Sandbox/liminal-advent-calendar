/* The calendar itself: a bevelled box with a front panel cut with 24 holes, a tray behind each
 * hole, and a hinged door in each. The box is old riveted iron, rusted through; the doors are
 * sea-blasted boards still carrying faded, flaking paint in the palette colours, numbers in Inter
 * Tight painted over them (materials in world/weathered.js). */
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { uv, smoothstep, vec2, float, positionLocal, normalLocal, abs, min, max } from 'three/tsl';
import { seaWood, rustIron } from '../world/weathered.js';
import { DOORS, BOX_W, BOX_H, DEPTH, PANEL, holeOf } from './layout.js';
import { PALETTE } from '../horrors/kit.js';

const BEVEL = 0.035;
const CLEAR = 0.012;          // gap between a door and its hole
const DOOR_T = 0.08;          // door thickness
const PANEL_BACK = -(PANEL + 2 * BEVEL);
const CAVITY = 1.15;          // tray depth behind the panel

/* Door colours, assigned by hand-checked search so that no two doors touching along an edge or at
 * a corner share a colour. Bone is not used: bone doors on the bone panel read as empty holes.
 * Frost, a pale blue, takes its place as the one light door colour. */
const FROST = '#93B4D6'; // the blue's hue, lifted: a linear tint toward white went grey
const C = { red: PALETTE.red, blue: PALETTE.blue, green: PALETTE.green, amber: PALETTE.amber, purple: PALETTE.purple, slate: PALETTE.slate, frost: FROST };
const BY_DAY = ('amber frost green slate blue purple red amber red green red purple purple blue amber frost green '
  + 'slate purple frost blue green red amber').split(' ');
export const doorColour = (day) => C[BY_DAY[day - 1]];

function roundedRect(path, x, y, w, h, r) {
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

/** Mix toward white in sRGB, as a printer would: kit's tint() mixes in linear light and greys. */
function pale(hex, k) {
  const c = new THREE.Color(hex), o = {};
  c.getRGB(o, THREE.SRGBColorSpace);
  return '#' + new THREE.Color().setRGB(o.r + (1 - o.r) * k, o.g + (1 - o.g) * k, o.b + (1 - o.b) * k, THREE.SRGBColorSpace).getHexString();
}

/** The number on a door face, drawn once to a canvas as alpha; the material paints it. Ink or
 * bone, whichever has the higher contrast against the door's colour (WCAG relative luminance). */
function numberTexture(day, w, h, hex) {
  const px = 220;
  const c = document.createElement('canvas');
  c.width = Math.round(px * w); c.height = Math.round(px * h);
  const g = c.getContext('2d');
  const lum = new THREE.Color(hex).getRGB({}, THREE.LinearSRGBColorSpace);
  const L = 0.2126 * lum.r + 0.7152 * lum.g + 0.0722 * lum.b;
  const dark = 1.05 / (L + 0.05) > (L + 0.05) / 0.0617;
  const s = Math.min(c.width, c.height);
  g.fillStyle = '#fff';
  g.font = `600 ${Math.round(s * (day > 9 ? 0.4 : 0.46))}px "Inter Tight", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(day), c.width / 2, c.height / 2 + s * 0.03);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return { tex: t, ink: dark ? PALETTE.bone : PALETTE.ink };
}

/** Distance-to-edge wear for the box: 1 at the outer edge of the front, fading inwards, plus the
 * bevels round every hole. */
const frontEdge = () => {
  const d = min(float(BOX_W / 2).sub(abs(positionLocal.x)), float(BOX_H / 2).sub(abs(positionLocal.y)));
  return max(float(1).sub(smoothstep(0.0, 0.45, d)), float(1).sub(abs(normalLocal.z)).mul(0.8));
};

export function buildBox() {
  const group = new THREE.Group();
  group.name = 'calendar';

  // Front panel: the outline with every hole cut, extruded with a bevel that rims each hole.
  const outline = roundedRect(new THREE.Shape(), -BOX_W / 2, -BOX_H / 2, BOX_W, BOX_H, 0.22);
  for (const d of DOORS) {
    const o = holeOf(d), pad = CLEAR + BEVEL;
    outline.holes.push(roundedRect(new THREE.Path(), o.x - o.w / 2 - pad, o.y - o.h / 2 - pad, o.w + 2 * pad, o.h + 2 * pad, 0.05));
  }
  const panelGeo = new THREE.ExtrudeGeometry(outline, {
    depth: PANEL, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 3, curveSegments: 6,
  });
  const inX = BOX_W / 2 - 0.24, inY = BOX_H / 2 - 0.24;
  const panelMat = rustIron({
    st: positionLocal.xy, seed: 1, edge: frontEdge(),
    rivetRows: [
      { y: inY, a0: -inX, a1: inX, step: (2 * inX) / 22 },
      { y: -inY, a0: -inX, a1: inX, step: (2 * inX) / 22 },
      { col: true, x: -inX, a0: -inY, a1: inY, step: (2 * inY) / 15 },
      { col: true, x: inX, a0: -inY, a1: inY, step: (2 * inY) / 15 },
    ],
  });
  const panel = new THREE.Mesh(panelGeo, panelMat);
  panel.position.z = -(PANEL + BEVEL);
  panel.castShadow = panel.receiveShadow = true;
  panel.name = 'panel';
  group.add(panel);

  // The shell: four walls and a back, behind the panel.
  const wallShape = roundedRect(new THREE.Shape(), -BOX_W / 2, -BOX_H / 2, BOX_W, BOX_H, 0.22);
  wallShape.holes.push(roundedRect(new THREE.Path(), -BOX_W / 2 + 0.14, -BOX_H / 2 + 0.14, BOX_W - 0.28, BOX_H - 0.28, 0.1));
  const wallDepth = DEPTH + PANEL_BACK - BEVEL * 2;
  const walls = new THREE.Mesh(
    new THREE.ExtrudeGeometry(wallShape, { depth: wallDepth, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL * 0.6, bevelSegments: 2, curveSegments: 6 }),
    rustIron({ st: vec2(positionLocal.x.add(positionLocal.z), positionLocal.y), seed: 2, edge: frontEdge().mul(0.6), darken: 0.15 }),
  );
  walls.position.z = -DEPTH + BEVEL;
  walls.castShadow = walls.receiveShadow = true;
  group.add(walls);
  const back = new THREE.Mesh(new RoundedBoxGeometry(BOX_W, BOX_H, 0.12, 3, 0.05), rustIron({ st: positionLocal.xy, seed: 3, darken: 0.3 }));
  back.position.z = -DEPTH + 0.06;
  back.castShadow = back.receiveShadow = true;
  group.add(back);

  // Inside each tray: the same iron, darker and less streaked, so a horror stands clear of it.
  const trayMat = rustIron({ st: vec2(positionLocal.x.add(positionLocal.z.mul(0.7)), positionLocal.y.add(positionLocal.z.mul(0.4))), seed: 4, streak: 0.4, darken: 0.1 });
  trayMat.side = THREE.BackSide;
  const doors = new Map();

  for (const d of DOORS) {
    const o = holeOf(d), hw = o.w + 2 * CLEAR, hh = o.h + 2 * CLEAR;

    // Tray: a box seen from inside, so its front face culls away and leaves the opening.
    const tray = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, CAVITY, 1, 1, 1), trayMat);
    tray.position.set(o.x, o.y, PANEL_BACK - CAVITY / 2 + 0.001);
    tray.receiveShadow = true;
    tray.castShadow = false;
    group.add(tray);

    // Door: hinged on its left edge.
    const hex = doorColour(d.day);
    const pivot = new THREE.Group();
    pivot.position.set(o.x - o.w / 2, o.y, -DOOR_T / 2 - 0.012);
    const body = new THREE.Mesh(new RoundedBoxGeometry(o.w, o.h, DOOR_T, 2, 0.018),
      seaWood({ p: vec2(positionLocal.x.add(positionLocal.z.mul(3)), positionLocal.y), size: [o.w, o.h], paint: hex, seed: d.day + 40, edgeWear: 2.5 }));
    body.position.x = o.w / 2;
    body.castShadow = body.receiveShadow = true;
    const num = numberTexture(d.day, o.w, o.h, hex);
    const faceMat = seaWood({ p: uv().sub(0.5).mul(vec2(o.w - 0.03, o.h - 0.03)), size: [o.w - 0.03, o.h - 0.03], paint: hex, seed: d.day, number: num.tex, numberHex: num.ink });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 0.03, o.h - 0.03), faceMat);
    face.position.set(o.w / 2, 0, DOOR_T / 2 + 0.0015);
    face.receiveShadow = true;
    // the back of the door: bare boards with a ghost of the paint, the colour it bounces into the cavity
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 0.05, o.h - 0.05),
      seaWood({ p: uv().sub(0.5).mul(vec2(o.w - 0.05, o.h - 0.05)).mul(vec2(-1, 1)), size: [o.w - 0.05, o.h - 0.05], paint: pale(hex, 0.2), seed: d.day + 80, edgeWear: 3 }));
    inside.position.set(o.w / 2, 0, -DOOR_T / 2 - 0.0015);
    inside.rotation.y = Math.PI;
    inside.receiveShadow = true;
    pivot.add(body, face, inside);
    for (const m of [body, face, inside]) m.userData.day = d.day;
    group.add(pivot);

    // Where the horror lives: the centre of the opening, z = 0 at the panel's front face,
    // scaled so a 1 x 1 horror fills a small hole and grows with the big ones.
    const scale = Math.min(o.w, o.h);
    const anchor = new THREE.Group();
    anchor.position.set(o.x, o.y, 0);
    anchor.scale.setScalar(scale);
    group.add(anchor);

    doors.set(d.day, {
      ...d, hole: o, pivot, body, face, hex, anchor,
      cavity: { w: o.w / scale, h: o.h / scale, d: (CAVITY - PANEL_BACK) / scale },
      pickables: [body, face],
    });
  }

  return { group, doors };
}
