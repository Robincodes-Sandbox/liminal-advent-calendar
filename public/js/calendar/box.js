/* The calendar itself: a bevelled box with a front panel cut with 24 holes, a tray behind each
 * hole, and a hinged door in each. The box is old riveted iron, rusted through; the doors are
 * sea-blasted boards still carrying faded, flaking paint in the palette colours, numbers in IM Fell
 * English SC painted over them (materials in world/weathered.js, their relief in relief.js). */
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { uv, smoothstep, vec2, vec3, float, positionLocal, normalLocal, abs, min, max, attribute, uniform, color, length } from 'three/tsl';
import { seaWood, rustIron, planarST } from '../world/weathered.js';
import { DOORS, BOX_W, BOX_H, DEPTH, PANEL, holeOf } from './layout.js';
import { PALETTE } from '../horrors/kit.js';
import { buildFoldingDoor, BOARD_T, boardCount } from './folding.js';

// The door numerals: IM Fell English SC, whose old-style figures sit unevenly on the line. The
// canvas draws them once at build time, so the face must be loaded first or it falls back silently.
const NUMERAL_FONT = 'IM Fell English SC';
try {
  const face = new FontFace(NUMERAL_FONT, 'url(fonts/im-fell-english-sc.woff2)', { weight: '400' });
  document.fonts.add(await face.load());
} catch (e) { console.warn('numeral font', e); }

const BEVEL = 0.035;
const CLEAR = 0.012;          // gap between a door and its hole
const PANEL_BACK = -(PANEL + 2 * BEVEL);
const CAVITY = 1.15;          // tray depth behind the panel
export const LAMP_HEX = '#EFD98E'; // the tray lamp's own colour
export const FACE_R = 0.22;         // the front panel's corner radius (kit.face)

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
  g.font = `400 ${Math.round(s * (day > 9 ? 0.5 : 0.58))}px "${NUMERAL_FONT}", serif`;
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
  const outline = roundedRect(new THREE.Shape(), -BOX_W / 2, -BOX_H / 2, BOX_W, BOX_H, FACE_R);
  for (const d of DOORS) {
    const o = holeOf(d), pad = CLEAR + BEVEL;
    outline.holes.push(roundedRect(new THREE.Path(), o.x - o.w / 2 - pad, o.y - o.h / 2 - pad, o.w + 2 * pad, o.h + 2 * pad, 0.05));
  }
  const panelGeo = new THREE.ExtrudeGeometry(outline, {
    depth: PANEL, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 3, curveSegments: 6,
  });
  const inX = BOX_W / 2 - 0.24, inY = BOX_H / 2 - 0.24;
  const panelMat = rustIron({
    st: planarST(), seed: 1, edge: frontEdge(), front: smoothstep(0.75, 0.95, abs(normalLocal.z)),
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
  const wallShape = roundedRect(new THREE.Shape(), -BOX_W / 2, -BOX_H / 2, BOX_W, BOX_H, FACE_R);
  wallShape.holes.push(roundedRect(new THREE.Path(), -BOX_W / 2 + 0.14, -BOX_H / 2 + 0.14, BOX_W - 0.28, BOX_H - 0.28, 0.1));
  const wallDepth = DEPTH + PANEL_BACK - BEVEL * 2;
  const walls = new THREE.Mesh(
    new THREE.ExtrudeGeometry(wallShape, { depth: wallDepth, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL * 0.6, bevelSegments: 2, curveSegments: 6 }),
    rustIron({ st: planarST(), seed: 2, edge: frontEdge().mul(0.6), darken: 0.15 }),
  );
  walls.position.z = -DEPTH + BEVEL;
  walls.castShadow = walls.receiveShadow = true;
  group.add(walls);
  const back = new THREE.Mesh(new RoundedBoxGeometry(BOX_W, BOX_H, 0.12, 3, 0.05), rustIron({ st: planarST(), seed: 3, darken: 0.3 }));
  back.position.z = -DEPTH + 0.06;
  back.castShadow = back.receiveShadow = true;
  group.add(back);

  // Inside each tray: the same iron, darker and less streaked, so a horror stands clear of it. Each
  // tray has its own lamp level: a light hidden behind the top lip, bright while its horror is
  // performing and for the newest open door, dim in the older ones (the director sets `lamp`).
  // each tray's lamp colour is its own uniform, so a click can flare it another colour (knocks.js)
  const trayMatFor = (lamp, lampColour, hh) => {
    const m = rustIron({ st: planarST(), seed: 4, streak: 0.4, darken: 0.1, depth: 0.018 });
    m.side = THREE.BackSide;
    const toLamp = positionLocal.sub(vec3(0, uniform(hh / 2), CAVITY / 2 - 0.18));
    const fall = float(1).div(float(1).add(length(toLamp).div(0.42).pow(2)));
    m.emissiveNode = lampColour.mul(lamp).mul(fall.mul(0.85).add(0.1));
    return m;
  };
  const doors = new Map();

  for (const d of DOORS) {
    const o = holeOf(d), hw = o.w + 2 * CLEAR, hh = o.h + 2 * CLEAR;

    // Tray: a box seen from inside, so its front face culls away and leaves the opening.
    const lamp = uniform(0), lampColour = uniform(new THREE.Color(LAMP_HEX));
    const tray = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, CAVITY, 1, 1, 1), trayMatFor(lamp, lampColour, hh));
    tray.position.set(o.x, o.y, PANEL_BACK - CAVITY / 2 + 0.001);
    tray.receiveShadow = true;
    tray.castShadow = false;
    group.add(tray);

    // Door: upright boards that fold inward and stack against the left of the opening (folding.js).
    const hex = doorColour(d.day);
    const n = boardCount(o.w);
    const bodyMat = seaWood({ p: attribute('doorP', 'vec2'), size: [o.w, o.h], planks: n, paint: hex, seed: d.day + 40, edgeWear: 2.5 });
    const num = numberTexture(d.day, o.w, o.h, hex);
    const faceSize = uniform(new THREE.Vector2(o.w - 0.03, o.h - 0.03));
    const faceMat = seaWood({ p: uv().sub(0.5).mul(faceSize), size: [o.w - 0.03, o.h - 0.03], planks: n, paint: hex, seed: d.day, number: num.tex, numberHex: num.ink });
    // the back of the door: bare boards with a ghost of the paint, the colour it bounces into the cavity
    const insideSize = uniform(new THREE.Vector2(-(o.w - 0.05), o.h - 0.05));
    const insideMat = seaWood({ p: uv().sub(0.5).mul(insideSize), size: [o.w - 0.05, o.h - 0.05], planks: n, paint: pale(hex, 0.2), seed: d.day + 80, edgeWear: 3 });
    const door = buildFoldingDoor({ w: o.w, h: o.h, bodyMat, faceMat, insideMat, day: d.day });
    const pivot = door.group;
    pivot.position.set(o.x - o.w / 2, o.y, -BOARD_T / 2 - 0.012);
    group.add(pivot);

    // Where the horror lives: the centre of the opening, z = 0 at the panel's front face,
    // scaled so a 1 x 1 horror fills a small hole and grows with the big ones.
    const scale = Math.min(o.w, o.h);
    const anchor = new THREE.Group();
    anchor.position.set(o.x, o.y, 0);
    anchor.scale.setScalar(scale);
    group.add(anchor);

    doors.set(d.day, {
      ...d, hole: o, pivot, door, hex, anchor, lamp, lampColour, scale,
      lampAt: new THREE.Vector3(o.x, o.y + o.h / 2 - 0.1, PANEL_BACK - 0.16),
      cavity: { w: o.w / scale, h: o.h / scale, d: (CAVITY - PANEL_BACK) / scale },
      // the door in horror units, for kit.keepOut: its frame origin is the hinge, at the door's mid thickness
      doorFrame: { x: -o.w / 2 / scale, z: (-BOARD_T / 2 - 0.012) / scale, unit: 1 / scale },
      pickables: door.pickables,
    });
    doors.get(d.day).tray = tray; // interiors.js lines it or opens its back
  }

  return { group, doors };
}
