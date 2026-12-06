/* The entity system: what every rebuilt horror is made from. docs/ENTITY-SYSTEM.md is the guide.
 *   rig        bones, a GPU-skinned skin round them, corrective joints that keep volume at the bends
 *   springs    critically damped secondary motion on a fixed step
 *   xpbd       particles and constraints (rods, ropes, flesh that keeps its volume)
 *   ik         FABRIK with hinge limits
 *   chains     limbs that bend round each other instead of passing through (capsule against capsule)
 *   beats      the one written script that drives every channel and every sound cue
 *   materials  bone, skin, wet, chitin, glass, metal, petal, fur, feather
 *   stage      leaving the room: the route out, the camera-safe zone, the size limits
 *   decisions  Robin's decisions, one revertible key each (?decide=Dn:alt to test the other option) */
export { makeRig } from './rig.js';
export { makeSprings } from './spring.js';
export { makeXPBD } from './xpbd.js';
export { makeIK } from './ik.js';
export { makeChains } from './chains.js';
export { makeBeats } from './beats.js';
export { makeMaterials } from './materials.js';
export { makeStage } from './stage.js';
export { decide, chosen, inForce, DECISIONS } from './decisions.js';
