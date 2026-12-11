/* Day 15: the nest. Decision D153 (docs/entities/DECISIONS.md) picks round 13's layered sac (chosen,
 * day15-sac.js) or what stood before it; there D150 picks round 12's nest (chosen, day15-nest.js) or the
 * net as it stood on 5 Dec (alt, day15-net.js, untouched). */
import sac from './day15-sac.js';
import nest from './day15-nest.js';
import net from './day15-net.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D153') ? sac : chosen('D150') ? nest : net;
