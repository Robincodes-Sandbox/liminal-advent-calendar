/* Day 19: the drip. Decision D193: the ooze that spreads from inside the room (day19-ooze.js). Its alt is
 * decision D190: the tar of round 13 (day19-tar.js), or the 5 Dec module. */
import ooze from './day19-ooze.js';
import tar from './day19-tar.js';
import drip from './day19-drip.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D193') ? ooze : chosen('D190') ? tar : drip;
