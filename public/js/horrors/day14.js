/* Day 14, the neck: which module plays it (D140). The rebuild on the entity system is day14-neck.js;
 * ?decide=D140:alt brings back the neck as it stood on 5 Dec (day14-tube.js, untouched). */
import neck from './day14-neck.js';
import tube from './day14-tube.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D140') ? neck : tube;
