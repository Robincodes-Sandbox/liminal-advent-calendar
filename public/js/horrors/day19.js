/* Day 19: the drip. Decision D190: the tar rebuilt on the entity system (day19-tar.js), or the 5 Dec module. */
import tar from './day19-tar.js';
import drip from './day19-drip.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D190') ? tar : drip;
