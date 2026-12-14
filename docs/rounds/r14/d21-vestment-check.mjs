// Arithmetic only (no browser; run with plain node after npm ci): does the vestment in day21-choir.js pass through
// the outer wheel's hoods and capes? Result on 14 December 2026 is in docs/rounds/r14/r14-d21.md, fault 1.
// Rose frame, radius 1 (RM identity). Formulas copied from day21-choir.js at a4b738f (lines 46, 161-187, 407-423, 549-562).
import * as THREE from '../../../node_modules/three/build/three.module.js';
const TAU = Math.PI * 2, W = { n: 12, base: 0.744, h: 0.25, z: 0 };
const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const hoodR = [[0.002, -0.3], [0.1, -0.285], [0.19, -0.23], [0.255, -0.13], [0.28, 0], [0.275, 0.1], [0.25, 0.17], [0.225, 0.2]];
const rHood = (z) => { if (z < -0.3 || z > 0.2) return 0; for (let i = 1; i < hoodR.length; i++) if (z <= hoodR[i][1]) { const [r0, z0] = hoodR[i - 1], [r1, z1] = hoodR[i]; return r0 + (r1 - r0) * (z - z0) / (z1 - z0); } return 0; };
const capeR = [[0.4, 0], [0.385, 0.05], [0.31, 0.24], [0.21, 0.4], [0.13, 0.5]];
const rCape = (y) => { if (y < 0 || y > 0.5) return 0; for (let i = 1; i < capeR.length; i++) if (y <= capeR[i][1]) { const [r0, y0] = capeR[i - 1], [r1, y1] = capeR[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0; };
const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), mF = new THREE.Matrix4(), mH = new THREE.Matrix4(), inv = new THREE.Matrix4(), invF = new THREE.Matrix4(), eul = new THREE.Euler(), p = new THREE.Vector3(), q = new THREE.Vector3();
function run(upK, big, label) {
  let worstHood = 0, worstCape = 0, hitFrames = 0, frames = 0, hitVerts = 0;
  const wet = sm((big - 0.28) / 0.7);
  for (let th = 0; th < 30; th += 1.5) for (let live = 0; live < 2.8; live += 0.14) {
    frames++;
    let any = false;
    for (let j = 0; j < 12; j++) {
      const phi = th * Math.PI / 180 + Math.PI / 2 + j * TAU / 12 + Math.PI / 12;
      const ang = ((phi + Math.PI / 2) % TAU + TAU) % TAU;           // 0 at the bottom
      const off = Math.min(ang, TAU - ang); if (off > 1.4) continue;  // only figures near the vestment's arc
      const pitch = 1.15 + (-0.1 - 1.15) * upK;
      const stand = upK * big, width = W.h * (1 + 0.47 * stand);
      mA.makeRotationZ(phi - Math.PI / 2);
      mB.makeScale(width, W.h * (1 + 0.68 * stand), width); mB.setPosition(0, W.base, 0.32 * W.h + 0.024 + 0.027 * stand);
      mF.multiplyMatrices(mA, mB);
      mA.makeRotationFromEuler(eul.set(pitch, 0, 0, 'XYZ')); mA.setPosition(0, 0.45, 0);
      mB.makeTranslation(0, 0.25, 0.03);
      mH.multiplyMatrices(mF, mA).multiply(mB);
      inv.copy(mH).invert(); invF.copy(mF).invert();
      for (let i = 0; i <= 32; i++) for (let c = 0; c <= 144; c++) {
        const u = c / 144, v = i / 32, a = (u - 0.5) * 2.14;
        const phase = 2.3 * live - 2.8 * v + a, fold = TAU * 9 * u + 0.36 * v * Math.sin(phase);
        const hem = 0.46 + 0.26 * Math.cos(9 * a) + 0.082 * Math.sin(41 * a) + 0.19 * Math.cos(3 * a), l = v * wet;
        const billow = 0.075 * Math.sin(phase) + 0.025 * Math.cos(1.6 * phase), scallop = 0.069 * Math.sin(fold) + 0.018 * Math.cos(2 * fold);
        p.set(0.976 * Math.sin(a) + l * (billow - 0.095 * a), -0.976 * Math.cos(a) - l * (0.128 + hem), -0.012 + l * (0.24 + scallop + 0.13 * Math.sin(phase + a)));
        q.copy(p).applyMatrix4(inv);
        const dh = rHood(q.z) - Math.hypot(q.x, q.y);
        if (dh > 0) { any = true; hitVerts++; worstHood = Math.max(worstHood, dh * width); }
        q.copy(p).applyMatrix4(invF);
        const dc = rCape(q.y) - Math.hypot(q.x, q.z / 0.8);
        if (dc > 0) { any = true; hitVerts++; worstCape = Math.max(worstCape, dc * width); }
      }
    }
    if (any) hitFrames++;
  }
  console.log(label, { frames, hitFrames, hitVerts, worstHoodDepth: +worstHood.toFixed(3), worstCapeDepth: +worstCape.toFixed(3) }, 'depths in rose radii; times 1.62 in door units at full size');
}
run(1, 1, 'heads up, full size (2.85 to 5.35 s):');
run(0, 1, 'bowed, full size:');
// lowest point of the cloth, fringe and bells, rose radii below the centre
let low = 0; for (let c = 0; c <= 144; c++) { const a = (c / 144 - 0.5) * 2.14; const hem = 0.46 + 0.26 * Math.cos(9 * a) + 0.082 * Math.sin(41 * a) + 0.19 * Math.cos(3 * a); low = Math.max(low, 0.976 * Math.cos(a) + 0.128 + hem); }
console.log('lowest hem below the centre, rose radii:', +low.toFixed(3), '; with the longest cord (0.225) and bell (0.108):', +(low + 0.333).toFixed(3));
