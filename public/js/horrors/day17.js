/* Day 17, the diver. Decision D170: the squid in the helmet (day17-squid.js, on the entity system);
 * the alternative is the walker of 5 Dec (day17-walker.js, untouched). docs/entities/day17.md. */
import squid from './day17-squid.js';
import walker from './day17-walker.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D170') ? squid : walker;
