/* An eye, built properly: a globe with its cornea as a real bulge, an iris seen through that cornea
 * (refracted, two layers deep, so it shifts as you move), a pupil cut in the iris (a goat's horizontal
 * slit, round, or a keyhole), a retro-reflecting layer behind the pupil that throws the light back
 * when the eye looks straight down the line of it (a cat's eyeshine), iridescent flecks in the iris
 * that catch the light as the eye turns, and lids that are thick folds of the creature's own skin
 * with a wet rim, a tear line along it and a caruncle in the inner corner. A nictitating membrane
 * slides across from the inner corner.
 *
 * Shared by any horror with an eye (day 1's knot, 6's moths, 13's rings, 24's void). Three draws at
 * most: the globe, the lids (one mesh, caruncle included), and the membrane while it is out. The
 * materials stay in the house shading: flat palette tones, lit by the scene, greyed by the door.
 * docs/EYE.md has the research behind it and how to drive it.
 *
 *   const eye = makeEye(kit, { radius: 0.14, pupil: 'slit' });
 *   root.add(eye.group);
 *   eye.setGaze(yaw, pitch);  or  eye.aim(targetWorld, t)
 *   eye.setLids(0..1); eye.setPupil(0..1); eye.setMembrane(0..1); eye.setShine(0..1); eye.setFlecks(0..1)
 *   root.userData.parts.push(...eye.parts(root));
 */
import {
  vec2, vec3, vec4, float, mix, smoothstep, step, max, min, abs, length, normalize, dot, pow, sqrt, clamp,
  fwidth, refract, positionLocal, modelWorldMatrixInverse, cameraPosition, mx_noise_float, uniform, uv, color,
  luminance, select, attribute, sin, cross, sign, normalView, positionView, faceDirection,
} from 'three/tsl';

const IOR = 1.336;   // aqueous humour; the cornea's own index barely bends it more

/**
 * @param {object} kit  the door's kit
 * @param {object} [o]
 * @param {number} [o.radius=0.14]       the globe's radius, horror units
 * @param {number} [o.iris=0.6]          limbus radius as a fraction of the globe's
 * @param {'slit'|'round'|'keyhole'} [o.pupil='slit']
 * @param {object} [o.palette]           {iris, inner, deep, limbus, sclera, vein, skin, wet, caruncle, membrane, shine, fleckA, fleckB}
 * @param {number} [o.width=1.0]         half-width of the opening (the canthi), radians round the globe
 * @param {number} [o.lidOpen=0.72]      how far the upper lid lifts at setLids(1), radians
 * @param {number} [o.thick=0.17]        lid thickness, fraction of the radius
 * @param {boolean} [o.lids=true]
 * @param {boolean} [o.membrane=true]
 * @param {number} [o.inner=-1]          which side the inner corner (caruncle, membrane) is on: -1 left, 1 right
 * @param {number} [o.seed=7]
 * @param {number} [o.detail=1]          1 full, 0.5 for many small eyes
 */
export function makeEye(kit, o = {}) {
  const { THREE, PALETTE, blend, tint, shade, motion: M } = kit;
  const R = o.radius ?? 0.14;
  const irisK = o.iris ?? 0.6;
  const shape = o.pupil ?? 'slit';
  const W = o.width ?? 1.0;
  const UP = o.lidOpen ?? 0.72, DOWN = UP * 0.62;
  const TH = (o.thick ?? 0.17) * R;
  const side = o.inner ?? -1;
  const seed = o.seed ?? 7;
  const detail = o.detail ?? 1;
  const pal = {
    iris: PALETTE.amber, inner: tint(PALETTE.amber, 0.16), deep: blend(PALETTE.redDark, PALETTE.ink, 0.45),
    limbus: blend(PALETTE.slate, PALETTE.ink, 0.35), sclera: PALETTE.bone, vein: blend(PALETTE.purple, PALETTE.redDark, 0.55),
    skin: blend(PALETTE.purple, PALETTE.slate, 0.25), wet: blend(PALETTE.redDark, PALETTE.purple, 0.5),
    caruncle: blend(blend(PALETTE.red, PALETTE.purple, 0.3), PALETTE.bone, 0.2), membrane: blend(PALETTE.bone, PALETTE.purple, 0.18),
    shine: blend(PALETTE.green, PALETTE.amber, 0.25), fleckA: tint(PALETTE.green, 0.25), fleckB: tint(PALETTE.amber, 0.4),
    ...(o.palette || {}),
  };
  const u = kit.uniforms;
  const greyed = (c) => {
    const l = luminance(c);
    return mix(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), u.grey);
  };
  const alive = float(1).sub(u.grey);
  /** 1 below lo, 0 above hi, smooth between (smoothstep with its edges the right way round) */
  const down = (hi, lo, x) => float(1).sub(smoothstep(lo, hi, x));

  // The cornea: a smaller sphere through the limbus circle, its apex BULGE in front of the globe.
  const rL = irisK * R, zL = Math.sqrt(R * R - rL * rL), BULGE = 0.13 * R;
  const apex = R + BULGE;
  const cz = (apex * apex - rL * rL - zL * zL) / (2 * (apex - zL));   // centre on the axis
  const Rc = apex - cz;
  const zIris = zL - 0.035 * R;            // the iris plane, a little behind the limbus
  const zDeep = zIris - 0.09 * R;          // the dark layer under the stroma
  const zBack = zIris - 0.9 * R;           // the back of the eye, where the eyeshine comes from
  /** distance from the globe's centre to its surface, along a direction at polar angle g from the axis */
  const surfaceAt = (g) => {
    if (g >= Math.asin(irisK)) return R;
    const dc = cz * Math.cos(g);
    return dc + Math.sqrt(dc * dc - cz * cz + Rc * Rc);
  };

  /* ---- Uniforms the motion drives ---- */
  const U = {
    pupil: uniform(0.25), shine: uniform(1), flecks: uniform(1), membrane: uniform(0),
    // 1: the eyeshine assumes a lamp just above the viewer (the calendar's pointer lamp); 0: it uses `light`
    fromView: uniform(o.shineFromView === false ? 0 : 1),
    light: uniform(new THREE.Vector3(0.1, 0.55, 1).normalize()),   // world direction to the light the flecks catch
  };

  /* ---- The globe ---- */
  const group = new THREE.Group();
  group.userData.isEye = true; group.userData.radius = R;
  const globe = new THREE.Group();     // turns with the gaze
  group.add(globe);
  const seg = Math.round(72 * detail), rings = Math.round(56 * detail);
  const gGeo = new THREE.SphereGeometry(R, seg, rings);
  gGeo.rotateX(Math.PI / 2);           // pole on +z, so the limbus is a ring of the mesh
  {
    const p = gGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, y);
      if (z > 0 && r < rL) p.setZ(i, cz + Math.sqrt(Rc * Rc - r * r));
    }
    gGeo.computeVertexNormals();
  }
  const globeMat = kit.mat(pal.sclera, { rough: 0.25 });
  {
    const p = positionLocal;
    const cam = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
    const V = normalize(p.sub(cam));                         // the view ray, in the eye's own space
    const rxy = length(p.xy);
    const cornea = down(rL + 0.004 * R, rL - 0.004 * R, rxy).mul(step(0, p.z));
    // refract at the cornea, then find the iris plane, the layer under it and the back of the eye
    const nC = normalize(p.sub(vec3(0, 0, cz)));
    const d = refract(V, nC, 1 / IOR);
    const dz = min(d.z, -1e-3);
    const hitAt = (z) => p.xy.add(d.xy.mul(float(z).sub(p.z).div(dz))).div(rL);
    const P = hitAt(zIris), P2 = hitAt(zDeep), P3 = hitAt(zBack);
    const rho = length(P), dir = P.div(max(rho, 1e-4));
    const n3 = (v) => mx_noise_float(v);
    const s = float(seed * 1.37);

    // the pupil as a distance in iris units (negative inside), its edge a little ragged
    const dl = U.pupil;
    // noise on P, not on the angle: a slit passes close to the centre, where the angle swings wildly
    const ragged = n3(vec3(P.mul(3.5), s)).mul(0.02).add(n3(vec3(P.mul(11), s.add(3))).mul(0.008));
    let pd;
    if (shape === 'round') pd = rho.sub(mix(0.12, 0.72, dl));
    else {
      const box = (c, hw, hh, rr) => {
        const qv = abs(P.sub(c)).sub(vec2(hw.sub(rr), hh.sub(rr)));
        return length(max(qv, vec2(0))).add(min(max(qv.x, qv.y), 0)).sub(rr);
      };
      if (shape === 'keyhole') {
        const hw = mix(0.035, 0.26, dl);
        const circ = length(P.sub(vec2(0, 0.16))).sub(mix(0.1, 0.42, dl));
        pd = min(circ, box(vec2(0, -0.2), hw, float(0.52), hw.mul(0.95)));
      } else {
        // a goat's: a long bar with blunt ends, the top edge flatter than the bottom
        const hh = mix(0.03, 0.44, dl), hw = mix(0.5, 0.8, dl);
        const sag = P.x.mul(P.x).mul(0.12).mul(float(1).sub(dl));
        pd = box(vec2(0, sag.negate()), hw, hh, min(hh.mul(0.85), 0.14));
      }
    }
    pd = pd.add(ragged);
    // a goat's corpora nigra: dark lumps hanging off the upper edge of the slit, into the pupil
    let nodK = float(0);
    if (shape === 'slit') {
      const nod = smoothstep(0.05, 0.45, n3(vec3(P.x.mul(8), s.add(43), 0.5))).mul(smoothstep(0.0, 0.05, P.y))
        .mul(down(0.7, 0.4, abs(P.x)));
      pd = pd.add(nod.mul(0.06));
      nodK = nod.mul(down(0.07, 0.0, pd));
    }
    const aaP = fwidth(pd).mul(0.8).add(0.004);
    const inPupil = down(aaP, aaP.negate(), pd);

    // stroma. Fibres are noise round a circle of the iris's direction, so they run radially; each set
    // fades out once a fibre would be thinner than about a pixel. Crypts are small, many and radially
    // drawn out, in two bands: a heavier one just outside the collarette, a sparse one further out.
    const aaR = down(0.06, 0.02, fwidth(rho));
    const angW = length(fwidth(dir));
    const fib = (F, k, o) => float(1).sub(abs(n3(vec3(dir.mul(F), rho.mul(k).add(s.add(o)))))).mul(down(0.7, 0.3, angW.mul(F)));
    const fibre = fib(26, 1.3, 0), fibre2 = fib(48, 2.2, 7), fibre3 = fib(90, 3.5, 13);
    // the collarette follows the pupil's shape, not a circle: the zone round the pupil is paler
    const collar = pd.sub(mix(0.17, 0.11, dl)).add(n3(vec3(P.mul(2.5), s.add(5))).mul(0.07)).add(n3(vec3(dir.mul(9), s.add(6))).mul(0.025));
    const innerZone = down(0.06, -0.05, collar);
    const ridge = down(0.03, 0.0, abs(collar)).mul(aaR);
    const cryptN = n3(vec3(dir.mul(17), rho.mul(8).add(s.add(11))));
    const band1 = smoothstep(-0.01, 0.03, collar).mul(down(0.32, 0.14, collar));
    const band2 = smoothstep(0.25, 0.4, collar).mul(down(0.92, 0.8, rho)).mul(0.55);
    const crypt = smoothstep(0.22, 0.5, cryptN).mul(band1.add(band2)).mul(down(0.1, 0.035, fwidth(rho).mul(8)));
    // contraction furrows: broken rings round the outer iris
    const furrowPh = rho.mul(26).add(n3(vec3(dir.mul(5), s.add(19))).mul(2.2));
    const furrow = pow(abs(furrowPh.sin()), 10).mul(smoothstep(0.2, 0.5, n3(vec3(dir.mul(9), s.add(29)))))
      .mul(smoothstep(0.5, 0.65, rho)).mul(down(0.92, 0.8, rho)).mul(down(0.2, 0.08, fwidth(furrowPh)));
    // colour: an uneven wash, lighter and warmer inside the collarette, darker towards the rim
    const wash = n3(vec3(P.mul(2.2), s.add(41)));
    let iris = mix(color(pal.iris).mul(0.86), color(blend(pal.iris, pal.deep, 0.3)), smoothstep(-0.3, 0.6, wash).mul(0.6));
    // the pupillary zone: lighter and yellower, but only by a little, and broken up by the same fibres
    iris = mix(iris, color(blend(pal.inner, pal.iris, 0.4)), innerZone.mul(mix(0.25, 0.45, fibre2)));
    iris = mix(iris, iris.mul(color(blend(pal.iris, pal.deep, 0.5))).mul(1.4), smoothstep(0.45, 0.95, rho).mul(0.55));
    iris = mix(iris, vec3(luminance(iris)), 0.12);
    const fibs = fibre.mul(0.45).add(fibre2.mul(0.35)).add(fibre3.mul(0.2));
    iris = iris.mul(mix(0.84, 1.1, fibs));
    iris = mix(iris, color(tint(pal.inner, 0.1)), ridge.mul(0.12));
    // seen into: the dark layer, on its own deeper plane, with its own furrows
    const deepPat = n3(vec3(P2.mul(9), s.add(17))).mul(0.5).add(0.5);
    const deep = mix(iris.mul(0.45), color(pal.deep).mul(mix(0.6, 1.0, deepPat)), 0.6);
    iris = mix(iris, deep, crypt.mul(0.5));
    iris = iris.mul(float(1).sub(furrow.mul(0.18)));
    // the ruff at the pupil's edge, and a dark limbal ring at the rim
    iris = mix(iris, color(pal.deep).mul(0.6), down(0.04, 0.0, pd).mul(0.75));
    iris = mix(iris, color(pal.deep).mul(0.5), nodK.mul(0.8));
    iris = mix(iris, color(pal.limbus).mul(0.55), smoothstep(0.82, 0.96, rho).mul(0.9));
    // beyond the iris (only at grazing angles through the cornea): the limbus, then sclera
    iris = mix(iris, color(pal.limbus), smoothstep(0.98, 1.02, rho));

    // the pupil: dark, with the eyeshine at the back when the eye looks straight down the view line
    // eyeshine is retro-reflection: it comes back only along the light's own line, so it shows when
    // the light sits near the viewer and the eye faces them both, and slides green to gold off-axis
    const along = clamp(V.z.negate(), 0, 1);
    const Lr = normalize(mix(normalize(modelWorldMatrixInverse.mul(vec4(U.light, 0)).xyz), V.negate().add(vec3(0, 0.06, 0)), U.fromView));
    const retro = clamp(dot(Lr, V.negate()), 0, 1);
    const line = pow(along, 3).mul(pow(retro, 20));
    const tap = mix(color(pal.shine), color(tint(PALETTE.green, 0.1)), down(0.995, 0.96, retro));
    // the tapetum is speckled, and seen on the back plane it slides behind the pupil as the eye turns
    const fundus = down(1.1, 0.2, length(P3)).mul(0.7).add(0.3).mul(mix(0.6, 1.15, smoothstep(-0.4, 0.5, n3(vec3(P3.mul(9), s.add(51))))));
    // deep in the pupil only: its edge stays dark, so the shine sits back inside the eye, not on it
    const shineK = line.mul(U.shine).mul(fundus).mul(down(-0.01, -0.09, pd));
    const pupilCol = mix(color(PALETTE.ink).mul(0.25), tap.mul(0.1), shineK);

    // flecks: scattered plates in the stroma, each tilted its own way, flashing when it lines up
    // with the light; broad enough (a few pixels at the size the eye is seen) to flash, not crawl
    const cellP = P.mul(7.5);
    const fleckMask = smoothstep(0.42, 0.62, n3(vec3(cellP, s.add(23)))).mul(float(1).sub(inPupil))
      .mul(down(1.0, 0.8, rho)).mul(aaR);
    const nF = normalize(vec3(n3(vec3(cellP, s.add(31))), n3(vec3(cellP, s.add(37))), 0.9));
    const L = normalize(modelWorldMatrixInverse.mul(vec4(U.light, 0)).xyz);
    const H = normalize(L.sub(V));
    const flash = pow(clamp(dot(nF, H), 0, 1), 18).mul(fleckMask);
    const fleckCol = mix(color(pal.fleckA), color(pal.fleckB), smoothstep(-0.3, 0.3, dot(nF.xy, vec2(0.8, 0.6))));

    // sclera: bone, warmer towards the back and the corners, a cool grey ring round the limbus,
    // and a few faint veins running in from the corners
    const g = p.div(R);
    const warm = down(0.75, -0.2, g.z).mul(0.5).add(smoothstep(0.55, 0.95, abs(g.x)).mul(0.3));
    let sclera = mix(color(pal.sclera), color(blend(pal.sclera, pal.wet, 0.45)), warm);
    sclera = mix(sclera, color(blend(pal.sclera, pal.limbus, 0.4)), down(rL + 0.18 * R, rL, rxy).mul(0.6));
    const vn = abs(n3(g.mul(vec3(2.2, 5.0, 2.2)).add(vec3(s, 0, 0))).add(n3(g.mul(9)).mul(0.12)));
    const vw = fwidth(vn).mul(1.2).add(0.035);
    const vein = down(vw, 0, vn).mul(smoothstep(0.4, 0.85, abs(g.x))).mul(down(0.9, 0.3, g.z))
      .mul(down(0.07, 0.02, fwidth(g.x)));
    sclera = mix(sclera, color(pal.vein), vein.mul(0.42));

    const inside = mix(iris, pupilCol, inPupil);
    globeMat.colorNode = greyed(mix(sclera, inside, cornea));
    globeMat.roughnessNode = mix(float(0.24), float(0.07), cornea);
    globeMat.emissiveNode = tap.mul(shineK.mul(inPupil).mul(cornea).mul(0.28))
      .add(fleckCol.mul(flash.mul(cornea).mul(0.3).mul(U.flecks)))
      .mul(alive);
  }
  const globeMesh = kit.mesh(gGeo, globeMat);
  globe.add(globeMesh);

  /* ---- The lids: one ring of skin round an almond opening ----
   * Built in angle space round the globe's axis: a point q = (qx, qy) is the direction at polar angle
   * |q| from +z, turned by atan(qy, qx), so the skin can wrap past the sides without a pole. Each column
   * is a cross-section from under the lid, round the wet rim, over the skin and back into the body. */
  const COLS = Math.round(72 * detail);
  /* The cross-section, from under the lid out to the body. Each row: s, the distance outward from the
   * margin (angle units), and r, the height above the globe (R units), for the upper lid and the lower;
   * wet 0..1; crease darkens; kind says how a row moves. The margin is squared off: a wet back edge on
   * the globe, a flat face, then the lash line. The lid itself is thin and lies on the globe up to the
   * crease; above it the fold overhangs, then the skin rises into the body. */
  const K = TH / (0.17 * R);
  const P_ = (kind, sU, rU, sL, rL_, wet, cU, cL = cU) => ({ kind, s: [sU, sL], r: [rU, rL_], wet, crease: [cU, cL] });
  const prof = [
    P_('under', 0.5, 0.006, 0.5, 0.006, 0.6, 0),
    P_('under', 0.2, 0.006, 0.2, 0.006, 1, 0),
    P_('under', 0.07, 0.004, 0.07, 0.004, 1, 0),
    P_('rim', 0.022, 0.006, 0.02, 0.005, 1, 0),           // the tear line, tucked against the globe
    P_('rim', 0.006, 0.02, 0.005, 0.016, 1, 0),           // the back edge of the margin, sharp and wet
    P_('rim', -0.002, 0.04, -0.002, 0.034, 0.85, 0),
    P_('rim', -0.004, 0.068, -0.004, 0.056, 0.6, 0.15),   // the margin's flat face
    P_('rim', 0.0, 0.094, 0.0, 0.076, 0.25, 1.7, 1.2),     // the lash line
    P_('rim', 0.014, 0.106, 0.012, 0.084, 0.08, 0.9, 0.6),
    P_('lid', 0.05, 0.108, 0.04, 0.086, 0.06, 0.2),
    P_('lid', 0.1, 0.108, 0.08, 0.088, 0.03, 0),
    P_('lid', 0.16, 0.106, 0.12, 0.09, 0, 0),
    P_('lid', 0.22, 0.104, 0.16, 0.092, 0, 0.1),
    P_('lid', 0.29, 0.098, 0.2, 0.095, 0, 0.35, 0.1),
    P_('lid', 0.33, 0.088, 0.24, 0.098, 0, 1.2, 0.35),    // the crease
    P_('fold', 0.345, 0.11, 0.28, 0.1, 0, 1.0, 0.3),
    P_('fold', 0.34, 0.15, 0.32, 0.105, 0, 0.45, 0.1),    // the fold hangs back a little over the crease
    P_('fold', 0.37, 0.2, 0.37, 0.115, 0, 0.1, 0),
    P_('fold', 0.43, 0.25, 0.43, 0.135, 0, 0),
    P_('fold', 0.52, 0.29, 0.52, 0.16, 0, 0),
    P_('body', 0.65, 0.31, 0.65, 0.19, 0, 0),
    P_('body', 0.82, 0.29, 0.82, 0.205, 0, 0),
    P_('body', 1.0, 0.25, 1.0, 0.2, 0, 0),
    P_('body', 1.22, 0.19, 1.22, 0.17, 0, 0),
    P_('body', 1.45, 0.12, 1.45, 0.11, 0, 0),
  ];
  const ROWS = prof.length;
  // the caruncle in the inner corner, and the plica beside it: their own vertices after the ring's
  const carGeo = new THREE.SphereGeometry(1, 10, 8);
  const CAR = carGeo.attributes.position.count;
  const PL_N = 12, PL_W = 6, PLI = PL_N * PL_W;
  const nLid = COLS * ROWS;
  const nAll = nLid + CAR + PLI;
  const lpos = new Float32Array(nAll * 3), luv = new Float32Array(nAll * 2);
  const lidx = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS - 1; r++) {
    const a = c * ROWS + r, b = ((c + 1) % COLS) * ROWS + r;
    lidx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  // uv.y carries the crease; it is set per column in poseLids, since upper and lower differ
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) luv[(c * ROWS + r) * 2] = prof[r].wet;
  const ci = carGeo.index.array;
  for (let k = 0; k < ci.length; k++) lidx.push(ci[k] + nLid);
  for (let k = 0; k < CAR; k++) { luv[(nLid + k) * 2] = 2; luv[(nLid + k) * 2 + 1] = 0; }
  const pl0 = nLid + CAR;
  for (let j = 0; j < PL_N - 1; j++) for (let k = 0; k < PL_W - 1; k++) {
    const a = pl0 + j * PL_W + k, b = a + PL_W;
    lidx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  for (let k = 0; k < PLI; k++) { luv[(pl0 + k) * 2] = 3; luv[(pl0 + k) * 2 + 1] = k % PL_W === 0 ? 0.8 : 0; }
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3).setUsage(THREE.DynamicDrawUsage));
  lGeo.setAttribute('uv', new THREE.BufferAttribute(luv, 2));
  // where each vertex is on the lids: (s from the margin, signed + upper / - lower; cos and sin round)
  const lc = new Float32Array(nAll * 3);
  lGeo.setAttribute('lc', new THREE.BufferAttribute(lc, 3).setUsage(THREE.DynamicDrawUsage));
  lGeo.setIndex(lidx);
  // per-column irregularity, fixed at build: the creature's lids are not quite even
  const rn = kit.rng(seed * 31 + 5);
  const bumps = Array.from({ length: COLS }, (_, c) => 1 + 0.16 * kit.noise1(c / COLS * 9, seed) + 0.05 * (rn() - 0.5));
  const lidMat = kit.mat(pal.skin, { rough: 0.6 });
  {
    const wet = clamp(uv().x, 0, 1), car = step(1.5, uv().x), crease = uv().y;
    // the skin is mottled and a little blotchy; thin and flushed towards the margin
    const mottle = mx_noise_float(positionLocal.mul(5.3 / R)).mul(0.035);
    const blot = smoothstep(-0.2, 0.7, mx_noise_float(positionLocal.mul(3 / R).add(seed))).mul(0.025);
    const pores = mx_noise_float(positionLocal.mul(45 / R)).mul(0.012);
    let c = mix(color(pal.skin), color(pal.wet), smoothstep(0.0, 0.7, wet).mul(0.85));
    c = c.mul(float(1).sub(crease.mul(0.3))).add(mottle.add(pores).mul(float(1).sub(wet))).sub(blot);
    c = mix(c, color(pal.caruncle), car);
    c = mix(c, color(blend(pal.sclera, pal.caruncle, 0.4)), step(2.5, uv().x));
    /* Wrinkles, as a height in world units bumped onto the normal (Mikkelsen's surface-gradient bump,
     * unnormalised so it holds at any size on screen): fine concentric lines on the lid skin, broken
     * up; deeper ones in the lower lid; crow's feet fanning out of the corners. Each fades before it
     * would alias. */
    const L = attribute('lc', 'vec3'), sl = abs(L.x), ac = abs(L.y);
    const wob = mx_noise_float(vec3(L.y.mul(6), L.z.mul(6), seed)).mul(2.2);
    const valley = (ph) => float(1).sub(smoothstep(0.0, 0.75, abs(sin(ph.mul(0.5))))).mul(down(1.3, 0.5, fwidth(ph)));
    const conc = valley(sl.mul(110).add(wob)).mul(smoothstep(0.03, 0.07, sl)).mul(down(0.5, 0.3, sl))
      .mul(smoothstep(0.0, 0.5, mx_noise_float(vec3(L.y.mul(5), L.z.mul(5), sl.mul(14).add(seed + 3)))));
    const feetPh = L.z.mul(45).add(mx_noise_float(vec3(sl.mul(12), L.y, seed + 5)).mul(2.5));
    const feet = valley(feetPh).mul(smoothstep(0.82, 0.97, ac)).mul(smoothstep(0.03, 0.1, sl)).mul(down(0.6, 0.3, sl));
    const caruncleOnly = car.mul(float(1).sub(step(2.5, uv().x)));
    const wr = conc.add(feet.mul(0.8)).mul(float(1).sub(wet)).mul(float(1).sub(car));
    const hgt = wr.mul(-0.0028 * R).add(mx_noise_float(positionLocal.mul(40 / R)).mul(0.0007 * R))
      .add(mx_noise_float(positionLocal.mul(70 / R)).mul(caruncleOnly).mul(0.0025 * R));
    const sx = positionView.dFdx(), sy = positionView.dFdy();
    const nN = normalView, R1 = cross(sy, nN), R2 = cross(nN, sx);
    const det = dot(sx, R1).mul(faceDirection);
    const grad = sign(det).mul(hgt.dFdx().mul(R1).add(hgt.dFdy().mul(R2)));
    lidMat.normalNode = abs(det).mul(nN).sub(grad).normalize();
    c = c.mul(float(1).sub(wr.mul(0.06)));
    lidMat.colorNode = greyed(c);
    lidMat.roughnessNode = select(car.greaterThan(0.5), float(0.22), mix(float(0.66), float(0.1), wet));
  }
  const lids = kit.mesh(lGeo, lidMat);
  lids.frustumCulled = false;
  if (o.lids !== false) group.add(lids);

  const q2 = new THREE.Vector2(), v3 = new THREE.Vector3();
  const toSphere = (qx, qy, rad, out) => {
    const g = Math.hypot(qx, qy), k = g > 1e-6 ? Math.sin(g) / g : 1;
    return out.set(qx * k * rad, qy * k * rad, Math.cos(g) * rad);
  };
  // the radius the lid's underside must clear at polar angle g, with the cornea free to turn under it
  const clear = (g) => surfaceAt(Math.max(0, g - 0.45));
  // the canthal tilt: the outer corner sits higher than the inner
  const TILT = 0.05;
  const marginY = (ct, st, H) => {
    // a lens, not an ellipse: the margins meet at an angle in each corner rather than rounding off
    const skew = 1 + 0.16 * ct * side * (st > 0 ? 1 : -1);
    return H * Math.sign(st) * Math.pow(Math.abs(st), 1.35) * skew - TILT * ct * side + (st > 0 ? 0.003 : -0.003);
  };
  const lidState = { open: 0.5, up: 0, upper: 0, lower: 0 };
  function poseLids() {
    const op = kit.clamp01(lidState.open);
    // the lids follow the eye up and down a little, the upper more than the lower
    const hu = Math.max(0, op * UP + lidState.up * 0.55), hl = Math.max(0, op * DOWN - lidState.up * 0.3);
    lidState.upper = hu; lidState.lower = hl;
    // as the upper lid opens, its skin folds up under the crease
    const stretch = 1.25 - 0.45 * op;
    for (let c = 0; c < COLS; c++) {
      const th = (c / COLS) * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th);
      const H = st > 0 ? hu : hl;
      const mx = W * ct, my = marginY(ct, st, H);
      // upper and lower profiles blend across the corners so the ring has no seam
      const wu = kit.smooth(-0.2, 0.2, st);
      q2.set(ct * 0.75, st * 1.15).normalize();
      const ast = Math.abs(st);
      const thin = 0.45 + 0.55 * Math.sqrt(ast);             // the margin and lid thin into the corners
      const conv = 0.35 + 0.65 * ast;                         // the crease closes in on the corners
      for (let r = 0; r < ROWS; r++) {
        const pr = prof[r];
        let s = kit.lerp(pr.s[1], pr.s[0], wu), h = kit.lerp(pr.r[1], pr.r[0], wu) * R;
        if (pr.kind === 'rim') { s *= thin; h *= thin; }
        else if (pr.kind === 'lid') { s *= conv * (wu > 0.5 ? kit.lerp(1, stretch, wu) : 1); h *= thin; }
        else if (pr.kind === 'fold') { s *= kit.lerp(conv, 1, 0.4) * kit.lerp(1, stretch, wu * 0.6) * bumps[c]; h *= K * kit.lerp(0.7, 1, Math.sqrt(ast)) * bumps[c]; }
        else if (pr.kind === 'body') { s *= bumps[c]; h *= K * bumps[c]; }
        const qx = mx + q2.x * s, qy = my + q2.y * s, g = Math.hypot(qx, qy);
        toSphere(qx, qy, clear(g) + 0.006 * R + h, v3);
        const i = (c * ROWS + r) * 3;
        lpos[i] = v3.x; lpos[i + 1] = v3.y; lpos[i + 2] = v3.z;
        luv[(c * ROWS + r) * 2 + 1] = kit.lerp(pr.crease[1], pr.crease[0], wu);
        lc[i] = (wu - 0.5) * 2 * (pr.kind === 'under' ? 0 : s); lc[i + 1] = ct; lc[i + 2] = st;
      }
    }
    lGeo.attributes.position.needsUpdate = true;
    lGeo.attributes.uv.needsUpdate = true;
    lGeo.attributes.lc.needsUpdate = true;
    lGeo.computeVertexNormals();
  }
  // the caruncle sits in the inner corner on the globe, tucked under where the lids meet
  {
    const cp = carGeo.attributes.position;
    const at = toSphere(side * (W - 0.2), -TILT - 0.01, R + 0.01 * R, new THREE.Vector3());
    for (let k = 0; k < CAR; k++) {
      const i = (nLid + k) * 3;
      const wob = 1 + 0.15 * Math.sin(cp.getX(k) * 5 + cp.getY(k) * 3) + 0.1 * Math.sin(cp.getY(k) * 11 + cp.getZ(k) * 7);
      lpos[i] = at.x + cp.getX(k) * 0.075 * R * wob; lpos[i + 1] = at.y + cp.getY(k) * 0.07 * R * wob; lpos[i + 2] = at.z + cp.getZ(k) * 0.035 * R;
    }
  }
  // the plica: a crescent fold of wet membrane on the globe just outside the caruncle, its concave side
  // towards the iris. Static; the lids cover its ends.
  {
    const x0 = side * (W - 0.36);
    for (let j = 0; j < PL_N; j++) {
      const t = j / (PL_N - 1) * 2 - 1;                   // -1 bottom .. 1 top
      const y = t * 0.34 - TILT;
      const bow = side * 0.1 * (1 - t * t);              // bulges towards the inner corner
      for (let k = 0; k < PL_W; k++) {
        const across = k / (PL_W - 1);                    // 0 at the outer (free) edge .. 1 on the globe
        const end = Math.sqrt(1 - t * t);
        const lift = [0.0, 0.008, 0.01, 0.007, 0.003, 0.0][k] * R * end;
        const xx = x0 + bow + side * across * 0.12 * (0.3 + 0.7 * end);
        toSphere(xx, y, R + lift, v3);
        const i = (pl0 + j * PL_W + k) * 3;
        lpos[i] = v3.x; lpos[i + 1] = v3.y; lpos[i + 2] = v3.z;
      }
    }
  }
  poseLids();

  /* ---- The membrane: slides across from the inner corner, under the lids, over the cornea ---- */
  const mGeo = new THREE.SphereGeometry(R, Math.round(48 * detail), Math.round(24 * detail), 0, Math.PI * 2, 0, 1.25);
  mGeo.rotateX(Math.PI / 2);
  {
    const p = mGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v3.fromBufferAttribute(p, i);
      const g = Math.acos(Math.min(1, v3.z / R));
      v3.setLength(surfaceAt(g) + 0.008 * R);
      p.setXYZ(i, v3.x, v3.y, v3.z);
    }
    mGeo.computeVertexNormals();
  }
  const memMat = kit.mat(pal.membrane, { rough: 0.15, opacity: 0.99 });
  {
    const g = positionLocal.div(R);
    // the leading edge runs from beyond the inner corner to beyond the outer one
    const xIn = g.x.mul(side).negate();   // 0 at the centre, 1 at the outer side
    const edge = mix(-1.15, 1.15, U.membrane);
    const cover = down(edge.add(0.03), edge.sub(0.03), xIn);
    const lip = down(0.12, 0.0, edge.sub(xIn)).mul(cover);
    const pleat = mx_noise_float(vec3(g.y.mul(6), g.x.mul(1.2), float(seed))).mul(0.5).add(0.5);
    memMat.colorNode = greyed(mix(color(pal.membrane).mul(mix(0.88, 1.0, pleat)), color(tint(pal.membrane, 0.4)), lip));
    memMat.opacityNode = cover.mul(mix(0.5, 0.88, lip).add(pleat.mul(0.08)));
  }
  const membrane = kit.mesh(mGeo, memMat);
  membrane.castShadow = false;
  membrane.visible = false;
  if (o.membrane !== false) globe.add(membrane);

  /* ---- Driving it ---- */
  const lim = { yaw: 0.6, pitch: 0.45 };
  const local = new THREE.Vector3();
  const api = {
    group, globe, radius: R, uniforms: U,
    /** turn the globe: yaw to the right, pitch up, radians */
    setGaze(yaw, pitch) {
      globe.rotation.set(-pitch, yaw, 0);
      if (Math.abs(pitch - lidState.up) > 1e-4) { lidState.up = pitch; poseLids(); }
    },
    /** look at a world point, with the micro-saccades of an eye that is fixating (micro 0 for none) */
    aim(target, t = 0, { micro = 1 } = {}) {
      group.worldToLocal(local.copy(target));
      let yaw = Math.atan2(local.x, local.z), pitch = Math.atan2(local.y, Math.hypot(local.x, local.z));
      yaw = Math.max(-lim.yaw, Math.min(lim.yaw, yaw)) + 0.012 * micro * M.fixate(t, seed);
      pitch = Math.max(-lim.pitch, Math.min(lim.pitch, pitch)) + 0.009 * micro * M.fixate(t, seed + 3);
      api.setGaze(yaw, pitch);
      return { yaw, pitch };
    },
    /** 0 shut, 1 wide (the whites above the iris show) */
    setLids(open01) { if (Math.abs(open01 - lidState.open) > 1e-5) { lidState.open = open01; poseLids(); } },
    /** 0 pinched to a line, 1 blown wide */
    setPupil(d) { U.pupil.value = kit.clamp01(d); },
    /** 0 drawn back into the inner corner, 1 right across */
    setMembrane(k) { U.membrane.value = kit.clamp01(k); membrane.visible = k > 0.002; },
    /** how much the eyeshine throws back, 0 to 1 */
    setShine(k) { U.shine.value = k; },
    /** the iris flecks' flashes, 0..1 (1 by default) */
    setFlecks(k) { U.flecks.value = k; },
    /** world direction to the light the flecks catch (and the eyeshine, once this has been called) */
    setLight(v) { U.light.value.copy(v).normalize(); U.fromView.value = 0; },
    /** for the motion lab and tools/motion: the eye's parts with their probes, in `space`'s coordinates */
    parts(space, name = 'eye') {
      const wp = (obj, x, y, z, r) => { obj.localToWorld(local.set(x, y, z)); space.worldToLocal(local); return [local.x, local.y, local.z, r]; };
      const margin = (up) => { const h = up ? lidState.upper : -lidState.lower; return toSphere(0, h, R + TH, new THREE.Vector3()); };
      return [
        { name, group: name, objects: [globeMesh], probe: () => [wp(globe, 0, 0, apex, R)] },
        { name: `${name} lids`, group: name, objects: [lids], probe: () => { const a = margin(true), b = margin(false); return [wp(group, a.x, a.y, a.z, rr), wp(group, b.x, b.y, b.z, rr)]; } },
        ...(o.membrane !== false ? [{ name: `${name} membrane`, group: name, objects: [membrane], probe: () => [wp(globe, -side * R * (1 - 2 * U.membrane.value), 0, R, 0.01)] }] : []),
      ];
    },
    /** numbers for checks: lid margins (radians), pupil, membrane */
    state: () => ({ upper: lidState.upper, lower: lidState.lower, pupil: U.pupil.value, membrane: U.membrane.value, yaw: globe.rotation.y, pitch: -globe.rotation.x }),
  };
  return api;
}
