/* Day 13: the wheels. Decision D60 (docs/entities/DECISIONS.md) picks which wheels stand in the room:
 * the armillary rebuilt on the entity system (chosen), or the gimbal of eyed rims as it stood before
 * Robin's note of 6 Dec (alt, day13-gimbal.js, untouched). */
import armillary from './day13-armillary.js';
import gimbal from './day13-gimbal.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D60') ? armillary : gimbal;
