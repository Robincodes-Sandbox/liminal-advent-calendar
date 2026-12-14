/* Day 22, the fold beast. Decision D220 (docs/entities/DECISIONS.md): the round 13 build on the entity
 * system; the 5 December module is kept whole as day22-kit.js behind ?decide=D220:alt. */
import fold from './day22-fold.js';
import packet from './day22-kit.js';
import { chosen } from '../entities/decisions.js';
export default chosen('D220') ? fold : packet;
