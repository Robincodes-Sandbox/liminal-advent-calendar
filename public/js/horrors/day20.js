/* Day 20: the egg. D200 decides which build is in force: the hatchling on the entity system (round 13), or the
 * 5 December module (day20-kit.js). docs/entities/day20.md. */
import hatch from './day20-hatch.js';
import old from './day20-kit.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D200') ? hatch : old;
