import angler from './day23-angler.js';
import kitDay from './day23-kit.js';
import { chosen } from '../entities/decisions.js';

// D230: the anglerfish on the entity system (alt: the 5 Dec module, untouched).
export default chosen('D230') ? angler : kitDay;
