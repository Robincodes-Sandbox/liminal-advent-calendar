import fan from './day16-fan.js';
import coral from './day16-coral.js';
import kitDay from './day16-kit.js';
import { chosen } from '../entities/decisions.js';

// D160: on the entity system (alt: the 5 Dec module). D163: round 13's sea fan (alt: round 12's small tree).
export default chosen('D160') ? (chosen('D163') ? fan : coral) : kitDay;
