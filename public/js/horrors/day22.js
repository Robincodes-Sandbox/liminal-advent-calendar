/* Day 22, the fold beast. Decision D226 (docs/entities/DECISIONS.md): the round 14 build, day22-pleat.js; the
 * round 13 build is kept whole as day22-fold.js behind ?decide=D226:alt, and the 5 December module as
 * day22-kit.js behind ?decide=D220:alt. */
import pleat from './day22-pleat.js';
import fold from './day22-fold.js';
import packet from './day22-kit.js';
import { chosen } from '../entities/decisions.js';
export default chosen('D220') ? (chosen('D226') ? pleat : fold) : packet;
