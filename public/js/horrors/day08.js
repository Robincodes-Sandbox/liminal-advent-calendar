/* Day 8. Decision D20 (Robin, 2026-12-06) picks the entity: tentacles out of the aurora and the fog that
 * reach out of the window (day08-reach.js), or, as the alternative, the eel as it landed before
 * (day08-eel.js). The space beyond the door follows the same key (interiors.js). */
import eel from './day08-eel.js';
import reach from './day08-reach.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D20') ? reach : eel;
