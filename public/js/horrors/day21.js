/* Day 21: the choir. The round 13 rebuild on the entity system is day21-choir.js (decision D210); the
 * 5 December module is day21-kit.js, not edited, behind ?decide=D210:alt. Spec: docs/entities/day21.md. */
import choir from './day21-choir.js';
import rose from './day21-kit.js';
import { chosen } from '../entities/decisions.js';
export default chosen('D210') ? choir : rose;
