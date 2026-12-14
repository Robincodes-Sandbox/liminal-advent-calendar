/* Day 20: the egg. The brood (Decision D204) is what hatches; the round 13 hatchling is its alternative, and
 * the 5 Dec egg the alternative of D200. */
import brood from './day20-brood.js';
import hatch from './day20-hatch.js';
import old from './day20-kit.js';
import { chosen } from '../entities/decisions.js';
export default chosen('D200') ? (chosen('D204') ? brood : hatch) : old;
