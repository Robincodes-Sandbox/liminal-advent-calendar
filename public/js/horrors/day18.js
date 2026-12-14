/* Day 18: the antlers. D180 decides which build is in force: the stag's skull and its rack (round 13), or the
 * 5 December mound (day18-kit.js). docs/entities/day18.md. */
import stag from './day18-stag.js';
import mound from './day18-kit.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D180') ? stag : mound;
