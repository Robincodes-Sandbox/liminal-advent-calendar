/* An eye, built properly: a globe with its cornea as a real bulge, an iris seen through that cornea
 * (refracted, two layers deep, so it shifts as you move), a pupil cut in the iris (a goat's horizontal
 * slit, round, or a keyhole), black, with a retro-reflecting layer behind it that throws a lamp's
 * light back only when the lamp sits on the line from the viewer to the eye (a cat's eyeshine), iridescent flecks in the iris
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
  luminance, select, attribute, sin, cross, sign, normalView, positionView, faceDirection, cos, acos,
  positionGeometry, varying, positionWorld, uniformArray, hue,
} from 'three/tsl';
import { Vector3, Vector4 } from 'three/webgpu';

const IOR = 1.336;   // aqueous humour; the cornea's own index barely bends it more
const TILT = 0.05;   // the canthal tilt: the outer corner sits higher than the inner

/* ---- Shared between the full eye and the light one ---- */

/* Eyeshine. A tapetum throws light back along the line it came in on, so an eye shines only when a
 * light sits close to the line from the viewer to the eye: the pointer lamp held over it, say. The
 * eyes find the scene's lit point and spot lights themselves (the pointer lamp, a door's lamp, the
 * beam's stand-in), the brightest four, and each globe tests them against its own view line. */
const SHINE_N = 4;
const shineLights = uniformArray(Array.from({ length: SHINE_N }, () => new Vector4()), 'vec4');
const CONE = 0.08;  // radians off the view line at which the shine is gone; full inside about a quarter of that
let shineFound = [], shineScan = -1e9, shineScene = null;
const _lp = new Vector3();
const shineTick = uniform(0).onRenderUpdate((frame) => {
  const scene = frame.scene;
  if (!scene) return 0;
  if (scene !== shineScene || frame.frameId - shineScan > 60) {
    shineFound = [];
    scene.traverse((o) => { if (o.isPointLight || o.isSpotLight) shineFound.push(o); });
    shineScene = scene; shineScan = frame.frameId;
  }
  const lit = shineFound.filter((l) => l.visible && l.intensity > 0).sort((a, b) => b.intensity - a.intensity);
  for (let i = 0; i < SHINE_N; i++) {
    const l = lit[i], v = shineLights.array[i];
    if (l) { l.getWorldPosition(_lp); v.set(_lp.x, _lp.y, _lp.z, Math.min(1, l.intensity / 2)); } else v.set(0, 0, 0, 0);
  }
  return 0;
});
/** how much light comes back along the view line here (k), and how far off the line the nearest lit
 * lamp is, 0 on it and 1 at the edge of the cone (t), which turns the tapetum's colour */
function shineLine() {
  const pw = positionWorld, Vw = normalize(cameraPosition.sub(pw));
  let k = float(0), t = float(1);
  for (let i = 0; i < SHINE_N; i++) {
    const Lp = shineLights.element(i);
    const a = clamp(float(1).sub(dot(normalize(Lp.xyz.sub(pw)), Vw)).div(1 - Math.cos(CONE)), 0, 1);
    k = k.add(pow(float(1).sub(a), 3).mul(Lp.w));
    t = min(t, select(Lp.w.greaterThan(0), a, float(1)));
  }
  return { k: min(k, 1).add(shineTick), t };
}
/** a wedge of the iris in another colour, as in sectoral heterochromia: a clean radial sector from the
 * collarette out to the limbus, its edges running with the fibres (the same noise), brown on amber */
function sectorOf(iris, dir, rho, collar, s, seed, n3) {
  const sa = float(seed).mul(2.399);
  const off = acos(clamp(dot(dir, vec2(cos(sa), sin(sa))), -1, 1));
  const half = float(0.1).add(n3(vec3(dir.mul(26), rho.mul(1.3).add(s))).mul(0.025));
  const aa = fwidth(off).add(0.004);
  const k = down(half.add(aa), half.sub(aa), off).mul(smoothstep(0.0, 0.03, collar)).mul(down(0.96, 0.92, rho));
  return mix(iris, hue(iris, -0.18).mul(0.64), k.mul(0.92));
}

/** a unit globe with its cornea: the limbus at irisK, the apex BULGE in front, as fractions of the radius */
function corneaOf(irisK, R = 1) {
  const rL = irisK * R, zL = Math.sqrt(R * R - rL * rL), BULGE = 0.13 * R;
  const apex = R + BULGE;
  const cz = (apex * apex - rL * rL - zL * zL) / (2 * (apex - zL));
  const Rc = apex - cz;
  /** distance from the centre to the surface along a direction at polar angle g from the axis */
  const surfaceAt = (g) => {
    if (g >= Math.asin(irisK)) return R;
    const dc = cz * Math.cos(g);
    return dc + Math.sqrt(dc * dc - cz * cz + Rc * Rc);
  };
  return { rL, zL, apex, cz, Rc, surfaceAt };
}

/** TSL: a point in the globe's own space turned back into the socket's (undoing setGaze's Euler(-pitch, yaw, 0)) */
function toSocket(v, yaw, pitch) {
  const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
  const x1 = v.x.mul(cy).add(v.z.mul(sy)), z1 = v.z.mul(cy).sub(v.x.mul(sy));
  return vec3(x1, v.y.mul(cp).add(z1.mul(sp)), z1.mul(cp).sub(v.y.mul(sp)));
}

/**
 * TSL: where a point on the globe is seen against the lids. The lid margins sit out from the globe
 * (they clear the cornea as it turns under them), so the line where lid meets globe on screen is
 * not the margin's own direction: follow the ray from the point back towards the viewer to the
 * lids' height and read the angles there. ps and ws, the point (radius units) and the direction to
 * the viewer, both in the socket's frame.
 */
function seenAngles(ps, ws, cn, irisK, lift) {
  const g0 = acos(clamp(normalize(ps).z, -1, 1));
  const gg = max(g0.sub(0.45), 0);
  const dc = cos(gg).mul(cn.cz);
  const rc = dc.add(sqrt(max(dc.mul(dc).sub(cn.cz * cn.cz - cn.Rc * cn.Rc), 0)));
  const rl = select(gg.lessThan(Math.asin(irisK)), rc, float(1)).add(lift);
  const b = dot(ps, ws);
  const t = sqrt(max(b.mul(b).sub(dot(ps, ps)).add(rl.mul(rl)), 0)).sub(b);
  return toAngles(normalize(ps.add(ws.mul(max(t, 0)))));
}

/** TSL: a unit direction in the socket to the lids' angle space (polar angle from +z, turned round it) */
function toAngles(n) {
  const g = acos(clamp(n.z, -1, 1));
  return n.xy.mul(g.div(max(length(n.xy), 1e-4)));
}

/**
 * TSL: how far a point q (angle space, radians) is inside the lid opening: `up` below the upper
 * margin, `lo` above the lower one, `x` in from the corners; all positive inside. The same lens as
 * makeEye's marginY: pointed corners, the outer one higher, upper margin height hu and lower hl.
 */
function openingAt(q, hu, hl, W, side) {
  const ct = clamp(q.x.div(W), -1, 1);
  const sp = pow(max(sqrt(max(float(1).sub(ct.mul(ct)), 0)), 1e-5), 1.35);
  const tilt = ct.mul(TILT * side);
  const yU = hu.mul(sp).mul(ct.mul(0.16 * side).add(1)).sub(tilt).add(0.003);
  const yL = hl.mul(sp).mul(ct.mul(-0.16 * side).add(1)).negate().sub(tilt).sub(0.003);
  return { up: yU.sub(q.y), lo: q.y.sub(yL), x: float(W).sub(abs(q.x)), ct };
}

/**
 * TSL: what the lids do to the globe's colour, from how far inside the opening the point is.
 *  - ao: the upper lid's shadow, a soft band under its margin (the lid overhangs and its lashes and
 *    thickness keep light off the globe), and a weaker one over the lower lid
 *  - men: the tear meniscus, a thin wet line where the lower lid meets the globe
 *  - conj: how much of the conjunctiva's pink and warmth shows: in the corners and under the lids
 */
function lidCues(op, W, side) {
  const fwU = fwidth(op.up), fwL = fwidth(op.lo);
  const ao = float(1).sub(down(0.16, 0.0, op.up).mul(0.42)).mul(float(1).sub(down(0.07, 0.0, op.lo).mul(0.22)));
  // the meniscus is about a fiftieth of a radian wide. It starts under the lid (where exactly the
  // lid's edge falls varies along it), so what shows is a line hugging the margin. Once it would be
  // under a pixel it fades rather than flickers.
  const mw = max(min(fwL, 0.02).mul(1.5), 0.03);
  // gone once a pixel spans more than the line (calendar size), so TRAA's jitter has nothing to crawl on
  const edgeK = float(0.03).div(mw).mul(smoothstep(0.0, 0.12, op.x)).mul(down(0.022, 0.01, fwL));
  const men = down(mw.add(0.008), mw, op.lo).mul(smoothstep(-0.035, -0.025, op.lo)).mul(edgeK);
  // and above it the meniscus's concave top, which mirrors the dark lid: a fine dark line
  const menTop = smoothstep(mw, mw.add(0.008), op.lo).mul(down(mw.add(0.026), mw.add(0.012), op.lo)).mul(edgeK);
  const corner = smoothstep(0.5, 0.98, abs(op.ct));
  const inner = smoothstep(0.3, 0.95, op.ct.mul(side));   // the inner corner is pinker still
  const near = down(0.22, 0.0, min(op.up, op.lo.mul(1.6)));
  const conj = clamp(corner.mul(0.75).add(inner.mul(0.35)).add(near.mul(0.55)), 0, 1);
  return { ao: ao.mul(float(1).sub(menTop.mul(0.35))), men, conj, fwU };
}
/** 1 below lo, 0 above hi, smooth between (smoothstep with its edges the right way round) */
function down(hi, lo, x) { return float(1).sub(smoothstep(lo, hi, x)); }

/**
 * TSL: the colour the tapetum throws back. Eyeshine shifts with the angle it is seen at, and over the
 * fundus from the centre out: gold dead on, green, then blue at the edge of where it shows at all.
 * k: 0 dead on .. 2 well off the line.
 */
function tapetum(PALETTE, tint, blend, k) {
  const gold = color(blend(PALETTE.amber, '#F2D040', 0.45)), green = color(tint(PALETTE.green, 0.18)), blue = color(tint(PALETTE.blue, 0.3));
  return mix(mix(gold, green, smoothstep(0.0, 1.0, k)), blue, smoothstep(1.0, 2.0, k));
}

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
 * @param {number} [o.shine=0]           eyeshine forced on whatever the lights (setShine); the lamps add their own
 * @param {boolean} [o.sector=true]      the one wedge of the iris in another colour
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
    pupil: uniform(0.25), shine: uniform(o.shine ?? 0), flecks: uniform(1), membrane: uniform(0),
    // the lids as the globe's shader sees them: margin heights (radians) and the gaze they are posed for
    hu: uniform(0.36), hl: uniform(0.22), yaw: uniform(0), pitch: uniform(0), lidK: uniform(o.lids === false ? 0 : 1),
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
    const aaP = fwidth(pd).mul(1.2).add(0.004);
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
    // colour: an uneven wash, greyed: a real iris is far less saturated than its name. Lightest at the
    // collarette, darker and duller out to the rim, with one wedge the wrong colour (sectoral
    // heterochromia: a patch of the stroma with more or less pigment than the rest)
    const wash = n3(vec3(P.mul(2.2), s.add(41)));
    let iris = mix(color(pal.iris).mul(0.8), color(blend(pal.iris, pal.deep, 0.35)), smoothstep(-0.3, 0.6, wash).mul(0.65));
    iris = mix(iris, vec3(luminance(iris)).mul(vec3(0.97, 0.9, 0.84)).mul(0.92), 0.38);
    // the pupillary zone and the collarette: lighter, but broken up by the same fibres
    const collarLift = innerZone.mul(mix(0.3, 0.5, fibre2)).add(down(0.08, 0.0, abs(collar.sub(0.02))).mul(0.25));
    iris = mix(iris, color(blend(pal.inner, pal.iris, 0.35)).mul(1.04), collarLift);
    const outer = smoothstep(0.45, 0.97, rho);
    iris = mix(iris, vec3(luminance(iris)).mul(0.62).add(iris.mul(0.18)), outer.mul(0.6));
    if (o.sector !== false) iris = sectorOf(iris, dir, rho, collar, s, seed, n3);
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

    // the pupil: black, unless a lamp sits on the view line (shineLine) or the day asks for the shine
    // (setShine). Then the tapetum shows at the back: gold dead on the line, green then blue off it
    // and out across the fundus, speckled, and sliding behind the pupil as the eye turns
    const along = clamp(V.z.negate(), 0, 1);
    const sl = shineLine();
    const line = max(pow(along, 3).mul(sl.k), pow(along, 2).mul(U.shine));
    const fundusN = n3(vec3(P3.mul(9), s.add(51)));
    const fundus = down(1.1, 0.2, length(P3)).mul(0.7).add(0.3).mul(mix(0.6, 1.15, smoothstep(-0.4, 0.5, fundusN)));
    const tapK = sl.t.mul(1.6).add(float(1).sub(along).mul(3)).add(length(P3).mul(0.55)).add(fundusN.mul(0.25));
    const tap = mix(tapetum(PALETTE, tint, blend, tapK), color(pal.shine), 0.15);
    // deep in the pupil only: its edge stays dark, so the shine sits back inside the eye, not on it
    const shineK = line.mul(fundus).mul(down(-0.01, -0.09, pd));
    // and seen at a grazing angle, a faint blue-green rim of it just inside the pupil's edge
    const rimK = smoothstep(0.35, 0.8, float(1).sub(along)).mul(smoothstep(-0.09, -0.025, pd)).mul(0.1);
    const pupilCol = mix(color(PALETTE.ink).mul(0.18), tap.mul(0.1), shineK);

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
    // where this point sits against the lids: back in the socket's frame, then into the lids' angles
    const op = openingAt(seenAngles(toSocket(g, U.yaw, U.pitch), toSocket(V.negate(), U.yaw, U.pitch), corneaOf(irisK), irisK, 0.026),
      U.hu.add(0.02), U.hl.add(0.028), W, side);   // the lids' wet back edge lies a little out from the margin line
    const cue = lidCues(op, W, side);
    // the conjunctiva over the sclera: warmer, darker and faintly red in the corners and under the
    // lids, where it is thicker and its vessels show; bone only where the opening is widest
    const conj = cue.conj.mul(U.lidK);
    let sclera = mix(color(pal.sclera), color(blend(pal.sclera, pal.wet, 0.4)), down(0.75, -0.2, g.z).mul(0.5));
    sclera = mix(sclera, color(blend(blend(pal.sclera, PALETTE.red, 0.3), pal.wet, 0.2)).mul(0.86), conj.mul(0.75));
    sclera = mix(sclera, color(blend(pal.sclera, pal.limbus, 0.4)), down(rL + 0.18 * R, rL, rxy).mul(0.6));
    const vn = abs(n3(g.mul(vec3(2.2, 5.0, 2.2)).add(vec3(s, 0, 0))).add(n3(g.mul(9)).mul(0.12)));
    const vw = fwidth(vn).mul(1.2).add(0.035);
    const vein = down(vw, 0, vn).mul(smoothstep(0.4, 0.85, abs(g.x))).mul(down(0.9, 0.3, g.z))
      .mul(down(0.07, 0.02, fwidth(g.x)));
    sclera = mix(sclera, color(pal.vein), vein.mul(mix(0.42, 0.6, conj)));

    const inside = mix(iris, pupilCol, inPupil);
    // the lids' shadow over everything they overhang, iris included, then the tear line on top
    const ao = mix(float(1), cue.ao, U.lidK);
    const men = cue.men.mul(U.lidK);
    const wetLine = color(tint(blend(pal.sclera, pal.wet, 0.1), 0.55)).mul(1.2);
    globeMat.colorNode = greyed(mix(mix(sclera, inside, cornea).mul(ao), wetLine, men.mul(0.85)));
    globeMat.roughnessNode = mix(mix(float(0.24), float(0.07), cornea), float(0.03), men);
    globeMat.emissiveNode = tap.mul(shineK.mul(inPupil).mul(cornea).mul(0.55))
      .add(tapetum(PALETTE, tint, blend, float(1.7)).mul(rimK.mul(inPupil).mul(cornea)))
      .add(fleckCol.mul(flash.mul(cornea).mul(0.3).mul(U.flecks)))
      .add(wetLine.mul(men.mul(0.22)))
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
    U.hu.value = hu; U.hl.value = hl;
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
      U.yaw.value = yaw; U.pitch.value = pitch;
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
    /** eyeshine forced on, 0 to 1, whatever the lights (0 by default: only a lamp on the view line shows it) */
    setShine(k) { U.shine.value = k; },
    /** the iris flecks' flashes, 0..1 (1 by default) */
    setFlecks(k) { U.flecks.value = k; },
    /** world direction to the light the flecks catch (the eyeshine finds the scene's lamps itself) */
    setLight(v) { U.light.value.copy(v).normalize(); },
    /** for the motion lab and tools/motion: the eye's parts with their probes, in `space`'s coordinates */
    parts(space, name = 'eye') {
      const wp = (obj, x, y, z, r) => { obj.localToWorld(local.set(x, y, z)); space.worldToLocal(local); return [local.x, local.y, local.z, r]; };
      const margin = (up) => { const h = up ? lidState.upper : -lidState.lower; return toSphere(0, h, R + TH, new THREE.Vector3()); };
      return [
        { name, group: name, objects: [globeMesh], probe: () => [wp(globe, 0, 0, apex, R)] },
        { name: `${name} lids`, group: name, objects: [lids], probe: () => { const a = margin(true), b = margin(false); return [wp(group, a.x, a.y, a.z, TH), wp(group, b.x, b.y, b.z, TH)]; } },
        ...(o.membrane !== false ? [{ name: `${name} membrane`, group: name, objects: [membrane], probe: () => [wp(globe, -side * R * (1 - 2 * U.membrane.value), 0, R, 0.01)] }] : []),
      ];
    },
    /** numbers for checks: lid margins (radians), pupil, membrane */
    state: () => ({ upper: lidState.upper, lower: lidState.lower, pupil: U.pupil.value, membrane: U.membrane.value, yaw: globe.rotation.y, pitch: -globe.rotation.x }),
  };
  return api;
}

/**
 * Many eyes in two draws: one instanced mesh for the globes and one for the lids. For a horror with
 * a crowd of small eyes (day 3's stalks, day 13's rim), where makeEye's three draws each would add up.
 * The globe keeps what reads at a few dozen pixels: the cornea's bulge and refraction, a greyed iris
 * with its collarette, fibres, dark rim and one off-colour wedge, the slit or round pupil, the
 * eyeshine with its tapetum colours, the lids' shadow, the tear line and the pink of the corners.
 * The lids are a shell of skin round each globe with the almond opening cut out of it in the shader
 * (the same lens as makeEye's), darkened and wet towards the margin, with a crease over the upper lid.
 *
 * Each eye has a handle with makeEye's calls, so moving a horror from one to the other is mechanical:
 *
 *   const eyes = makeEyes(kit, 11, { pupil: 'slit', palette: { skin } });
 *   root.add(eyes.group);
 *   const e = eyes.at(i);
 *   e.place(position, quaternion, radius)   // or e.setMatrix(m4): the socket, in eyes.group's space; +z out, +y up
 *   e.setGaze(yaw, pitch)  or  e.aim(targetWorld, t, { micro })
 *   e.setLids(0..1); e.setPupil(0..1); e.setShine(0..1); e.hide()
 *   root.userData.parts.push(...e.parts(root, 'eye 3'));
 *
 * An eye is hidden until it is placed, and again after hide() or a radius of 0.
 *
 * @param {object} kit
 * @param {number} count
 * @param {object} [o]  iris, pupil ('slit'|'round'), palette (makeEye's keys), width, lidOpen, inner, seed, segments
 */
export function makeEyes(kit, count, o = {}) {
  const { THREE, PALETTE, blend, tint, motion: M } = kit;
  const N = count;
  const irisK = o.iris ?? 0.6;
  const shape = o.pupil ?? 'slit';
  const W = o.width ?? 1.0;
  const UP = o.lidOpen ?? 0.72, DOWN = UP * 0.62;
  const side = o.inner ?? -1;
  const seed0 = o.seed ?? 7;
  const pal = {
    iris: PALETTE.amber, inner: tint(PALETTE.amber, 0.16), deep: blend(PALETTE.redDark, PALETTE.ink, 0.45),
    limbus: blend(PALETTE.slate, PALETTE.ink, 0.35), sclera: PALETTE.bone, vein: blend(PALETTE.purple, PALETTE.redDark, 0.55),
    skin: blend(PALETTE.purple, PALETTE.slate, 0.25), wet: blend(PALETTE.redDark, PALETTE.purple, 0.5),
    shine: blend(PALETTE.green, PALETTE.amber, 0.25),
    ...(o.palette || {}),
  };
  const u = kit.uniforms;
  const greyed = (c) => {
    const l = luminance(c);
    return mix(c, vec3(l.mul(0.42).add(0.36), l.mul(0.42).add(0.37), l.mul(0.42).add(0.39)), u.grey);
  };
  const alive = float(1).sub(u.grey);
  const cn = corneaOf(irisK);
  const zIris = cn.zL - 0.035, zBack = zIris - 0.9;
  const clear = (g) => cn.surfaceAt(Math.max(0, g - 0.45));

  /* per-eye numbers the shaders read: where it is and how it is turned (mesh space), the lids, the state */
  const inst = (n) => new THREE.InstancedBufferAttribute(new Float32Array(N * n), n).setUsage(THREE.DynamicDrawUsage);
  const aPos = inst(4);   // socket position, radius
  const aQ = inst(4);     // the globe's orientation: the socket's, then the gaze
  const aLid = inst(4);   // upper and lower margin heights, yaw, pitch
  const aSt = inst(4);    // pupil, shine, seed, open

  /* ---- The globes ---- */
  const seg = o.segments ?? 28;
  const gGeo = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.72));
  gGeo.rotateX(Math.PI / 2);
  {
    const p = gGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, y);
      if (z > 0 && r < cn.rL) p.setZ(i, cn.cz + Math.sqrt(cn.Rc * cn.Rc - r * r));
    }
    gGeo.computeVertexNormals();
  }
  for (const [k, a] of [['ePos', aPos], ['eQ', aQ], ['eLid', aLid], ['eSt', aSt]]) gGeo.setAttribute(k, a);
  const qrot = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
  const globeMat = kit.mat(pal.sclera, { rough: 0.25 });
  {
    const P0 = attribute('ePos', 'vec4'), Q = attribute('eQ', 'vec4'), LID = attribute('eLid', 'vec4'), ST = attribute('eSt', 'vec4');
    const p = positionGeometry;
    // the viewer in the eye's own unit space, worked out once a vertex
    const camMesh = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
    const camL = varying(qrot(vec4(Q.xyz.negate(), Q.w), camMesh.sub(P0.xyz)).div(P0.w));
    const V = normalize(p.sub(camL));
    const rxy = length(p.xy);
    const cornea = down(cn.rL + 0.006, cn.rL - 0.006, rxy).mul(step(0, p.z));
    const d = refract(V, normalize(p.sub(vec3(0, 0, cn.cz))), 1 / IOR);
    const dz = min(d.z, -1e-3);
    const hitAt = (z) => p.xy.add(d.xy.mul(float(z).sub(p.z).div(dz))).div(cn.rL);
    const P = hitAt(zIris), P3 = hitAt(zBack);
    const rho = length(P), dir = P.div(max(rho, 1e-4));
    const s = ST.z;
    const n3 = (v) => mx_noise_float(v);
    const dl = ST.x;
    let pd;
    if (shape === 'round') pd = rho.sub(mix(0.12, 0.72, dl));
    else {
      const hh = mix(0.03, 0.44, dl), hw = mix(0.5, 0.8, dl), rr = min(hh.mul(0.85), 0.14);
      const qv = abs(P.sub(vec2(0, P.x.mul(P.x).mul(0.12).mul(float(1).sub(dl)).negate()))).sub(vec2(hw.sub(rr), hh.sub(rr)));
      pd = length(max(qv, vec2(0))).add(min(max(qv.x, qv.y), 0)).sub(rr);
    }
    pd = pd.add(n3(vec3(P.mul(3.5), s)).mul(0.02));
    const aaP = fwidth(pd).mul(1.2).add(0.006);
    const inPupil = down(aaP, aaP.negate(), pd);
    // the iris: fibres (one set, faded before it aliases), collarette, a greyed wash darkening and
    // dulling to the rim, the wrong-coloured wedge, the ruff and the limbal ring
    const angW = length(fwidth(dir));
    const fibre = float(1).sub(abs(n3(vec3(dir.mul(26), rho.mul(1.3).add(s))))).mul(down(0.7, 0.3, angW.mul(26)));
    const collar = pd.sub(mix(0.17, 0.11, dl)).add(n3(vec3(dir.mul(9), s.add(6))).mul(0.03));
    const wash = n3(vec3(P.mul(2.2), s.add(41)));
    let iris = mix(color(pal.iris).mul(0.8), color(blend(pal.iris, pal.deep, 0.35)), smoothstep(-0.3, 0.6, wash).mul(0.65));
    iris = mix(iris, vec3(luminance(iris)).mul(vec3(0.97, 0.9, 0.84)).mul(0.92), 0.38);
    iris = mix(iris, color(blend(pal.inner, pal.iris, 0.35)).mul(1.04), down(0.06, -0.05, collar).mul(0.4).add(down(0.08, 0.0, abs(collar.sub(0.02))).mul(0.25)));
    iris = mix(iris, vec3(luminance(iris)).mul(0.62).add(iris.mul(0.18)), smoothstep(0.45, 0.97, rho).mul(0.6));
    if (o.sector !== false) iris = sectorOf(iris, dir, rho, collar, s, s, n3);
    iris = iris.mul(mix(0.86, 1.08, fibre));
    iris = mix(iris, color(pal.deep).mul(0.6), down(0.04, 0.0, pd).mul(0.75));
    iris = mix(iris, color(pal.limbus).mul(0.55), smoothstep(0.82, 0.96, rho).mul(0.9));
    iris = mix(iris, color(pal.limbus), smoothstep(0.98, 1.02, rho));
    // eyeshine as the full eye's: black unless a lamp is on the view line or setShine asks for it
    const along = clamp(V.z.negate(), 0, 1);
    const sl = shineLine();
    const fundusN = n3(vec3(P3.mul(9), s.add(51)));
    const shineK = max(pow(along, 3).mul(sl.k), pow(along, 2).mul(ST.y)).mul(down(1.1, 0.2, length(P3)).mul(0.7).add(0.3)).mul(down(-0.01, -0.09, pd));
    const tap = mix(tapetum(PALETTE, tint, blend, sl.t.mul(1.6).add(float(1).sub(along).mul(3)).add(length(P3).mul(0.55)).add(fundusN.mul(0.25))), color(pal.shine), 0.15);
    const rimK = smoothstep(0.35, 0.8, float(1).sub(along)).mul(smoothstep(-0.09, -0.025, pd)).mul(0.1);
    const pupilCol = mix(color(PALETTE.ink).mul(0.18), tap.mul(0.1), shineK);
    // against the lids: their shadow, the tear line, the conjunctiva's pink
    const ps = toSocket(p, LID.z, LID.w), ws = toSocket(V.negate(), LID.z, LID.w);
    const op = openingAt(seenAngles(ps, ws, cn, irisK, 0.03), LID.x.add(0.01), LID.y.add(0.015), W, side);
    const cue = lidCues(op, W, side);
    let sclera = mix(color(pal.sclera), color(blend(blend(pal.sclera, PALETTE.red, 0.3), pal.wet, 0.2)).mul(0.86), cue.conj.mul(0.75));
    sclera = mix(sclera, color(blend(pal.sclera, pal.limbus, 0.4)), down(cn.rL + 0.18, cn.rL, rxy).mul(0.6));
    const vn = abs(n3(p.mul(vec3(2.2, 5.0, 2.2)).add(vec3(s, 0, 0))));
    sclera = mix(sclera, color(pal.vein), down(fwidth(vn).mul(1.2).add(0.035), 0, vn).mul(cue.conj).mul(down(0.07, 0.02, fwidth(p.x))).mul(0.5));
    const wetLine = color(tint(blend(pal.sclera, pal.wet, 0.1), 0.55)).mul(1.2);
    globeMat.colorNode = greyed(mix(mix(sclera, mix(iris, pupilCol, inPupil), cornea).mul(cue.ao), wetLine, cue.men.mul(0.85)));
    globeMat.roughnessNode = mix(mix(float(0.24), float(0.07), cornea), float(0.03), cue.men);
    globeMat.emissiveNode = tap.mul(shineK.mul(inPupil).mul(cornea).mul(0.55)).add(tapetum(PALETTE, tint, blend, float(1.7)).mul(rimK.mul(inPupil).mul(cornea))).add(wetLine.mul(cue.men.mul(0.22))).mul(alive);
  }
  const globes = kit.instanced(gGeo, globeMat, N);
  globes.frustumCulled = false;

  /* ---- The lids: a shell of skin with the opening cut out ---- */
  const sGeo = new THREE.SphereGeometry(1, Math.round(seg * 1.15), Math.round(seg * 0.8));
  sGeo.rotateX(Math.PI / 2);
  {
    // the shell clears the cornea as it turns, like makeEye's lids, and sits a little proud of it
    const p = sGeo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const g = Math.acos(Math.max(-1, Math.min(1, v.z)));
      v.setLength(clear(g) + 0.03 + 0.05 * kit.smooth(0.9, 1.6, g));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    sGeo.computeVertexNormals();
  }
  sGeo.setAttribute('eLid', aLid); sGeo.setAttribute('eSt', aSt);
  const lidMat = kit.mat(pal.skin, { rough: 0.6, side: 'double' });
  {
    const LID = attribute('eLid', 'vec4'), ST = attribute('eSt', 'vec4');
    const n = normalize(positionGeometry);
    const op = openingAt(toAngles(n), LID.x, LID.y, W, side);
    const inside = min(min(op.up, op.lo), op.x);
    lidMat.maskNode = inside.lessThan(0);
    const out = inside.negate();
    // the margin wet and flushed, then a darker lash line, a crease over the upper lid, mottled skin
    const rim = down(0.05, 0.012, out);
    const lash = down(0.018, 0.0, abs(out.sub(0.04))).mul(smoothstep(0.0, 0.2, op.x));
    const crease = down(0.05, 0.0, abs(op.up.add(0.22).add(ST.w.mul(0.08)))).mul(down(0.75, 0.2, abs(op.ct))).mul(step(0, n.y.add(0.05)));
    const mottle = mx_noise_float(n.mul(9).add(ST.z)).mul(0.04);
    let c = color(pal.skin).add(mottle);
    c = mix(c, color(pal.wet), rim.mul(0.8));
    c = c.mul(float(1).sub(lash.mul(0.35)).sub(crease.mul(0.3)));
    // seen from inside (only at a grazing angle, through the opening): the wet underside
    c = select(faceDirection.lessThan(0), color(pal.wet).mul(0.55), c);
    lidMat.colorNode = greyed(c);
    lidMat.roughnessNode = mix(float(0.62), float(0.12), rim);
  }
  const lids = kit.instanced(sGeo, lidMat, N);
  lids.castShadow = false;            // the globe casts the eye's shadow; the shell would shade its own globe
  lids.frustumCulled = false;

  const group = new THREE.Group();
  group.userData.isEye = true;
  group.add(globes, lids);

  /* ---- Driving them ---- */
  const lim = { yaw: 0.6, pitch: 0.45 };
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), gq = new THREE.Quaternion(), qG = new THREE.Quaternion();
  const eul = new THREE.Euler(), local = new THREE.Vector3(), qi = new THREE.Quaternion();
  const st = Array.from({ length: N }, (_, i) => ({
    pos: new THREE.Vector3(), quat: new THREE.Quaternion(), r: 0, yaw: 0, pitch: 0, open: 0.5, pupil: 0.25, shine: o.shine ?? 0,
    seed: seed0 + i * 1.37, shown: false,
  }));
  function write(i) {
    const e = st[i];
    gq.setFromEuler(eul.set(-e.pitch, e.yaw, 0));
    qG.copy(e.quat).multiply(gq);
    if (e.shown) {
      sc.setScalar(e.r);
      globes.setMatrixAt(i, m4.compose(e.pos, qG, sc));
      lids.setMatrixAt(i, m4.compose(e.pos, e.quat, sc));
    } else { globes.setMatrixAt(i, ZERO); lids.setMatrixAt(i, ZERO); }
    globes.instanceMatrix.needsUpdate = true; lids.instanceMatrix.needsUpdate = true;
    const hu = Math.max(0, e.open * UP + e.pitch * 0.55), hl = Math.max(0, e.open * DOWN - e.pitch * 0.3);
    aPos.setXYZW(i, e.pos.x, e.pos.y, e.pos.z, Math.max(e.r, 1e-6));
    aQ.setXYZW(i, qG.x, qG.y, qG.z, qG.w);
    aLid.setXYZW(i, hu, hl, e.yaw, e.pitch);
    aSt.setXYZW(i, e.pupil, e.shine, e.seed, e.open);
    aPos.needsUpdate = aQ.needsUpdate = aLid.needsUpdate = aSt.needsUpdate = true;
  }
  for (let i = 0; i < N; i++) write(i);
  const wp = (space, x, y, z, r) => { group.localToWorld(local.set(x, y, z)); space.worldToLocal(local); return [local.x, local.y, local.z, r]; };
  const handles = st.map((e, i) => {
    const h = {
      index: i,
      /** the socket: position, orientation (+z out of the face, +y up) and radius, in eyes.group's space */
      place(position, quaternion, radius) { e.pos.copy(position); e.quat.copy(quaternion); e.r = radius; e.shown = radius > 1e-6; write(i); return h; },
      /** the same from a matrix (its scale is the radius) */
      setMatrix(m) { m.decompose(e.pos, e.quat, sc); e.r = sc.x; e.shown = e.r > 1e-6; write(i); return h; },
      hide() { e.shown = false; write(i); return h; },
      /** yaw to the right, pitch up, radians, as makeEye */
      setGaze(yaw, pitch) { e.yaw = yaw; e.pitch = pitch; write(i); return h; },
      /** look at a world point, with the micro-saccades of an eye that is fixating (micro 0 for none) */
      aim(target, t = 0, { micro = 1 } = {}) {
        group.worldToLocal(local.copy(target)).sub(e.pos).applyQuaternion(qi.copy(e.quat).invert());
        let yaw = Math.atan2(local.x, local.z), pitch = Math.atan2(local.y, Math.hypot(local.x, local.z));
        yaw = Math.max(-lim.yaw, Math.min(lim.yaw, yaw)) + 0.012 * micro * M.fixate(t, e.seed);
        pitch = Math.max(-lim.pitch, Math.min(lim.pitch, pitch)) + 0.009 * micro * M.fixate(t, e.seed + 3);
        h.setGaze(yaw, pitch);
        return { yaw, pitch };
      },
      setLids(k) { e.open = k; write(i); return h; },
      setPupil(k) { e.pupil = kit.clamp01(k); write(i); return h; },
      setShine(k) { e.shine = k; write(i); return h; },
      /** for the motion lab and tools/motion, as makeEye's: the globe's front and the two lid margins */
      parts(space, name = `eye ${i + 1}`) {
        const front = () => { local.set(0, 0, cn.apex).applyQuaternion(qG.copy(e.quat).multiply(gq.setFromEuler(eul.set(-e.pitch, e.yaw, 0)))).multiplyScalar(e.r).add(e.pos); return wp(space, local.x, local.y, local.z, e.shown ? e.r : 0); };
        const margin = (upper) => {
          const hh = upper ? Math.max(0, e.open * UP + e.pitch * 0.55) : -Math.max(0, e.open * DOWN - e.pitch * 0.3);
          local.set(0, Math.sin(hh), Math.cos(hh)).multiplyScalar(clear(Math.abs(hh)) + 0.03).applyQuaternion(e.quat).multiplyScalar(e.r).add(e.pos);
          return wp(space, local.x, local.y, local.z, e.shown ? e.r * 0.12 : 0);
        };
        return [
          { name, group: name, objects: [globes], probe: () => [front()] },
          { name: `${name} lids`, group: name, objects: [lids], probe: () => [margin(true), margin(false)] },
        ];
      },
      state: () => ({ upper: Math.max(0, e.open * UP + e.pitch * 0.55), lower: Math.max(0, e.open * DOWN - e.pitch * 0.3), pupil: e.pupil, yaw: e.yaw, pitch: e.pitch, shown: e.shown }),
    };
    return h;
  });
  return {
    group, globes, lids, count: N,
    at: (i) => handles[i],
    /** the same call on every eye */
    each(fn) { handles.forEach(fn); },
  };
}
