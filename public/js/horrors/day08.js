/* Day 8. Decision D87 (Robin, 2026-12-06: "You need to rebuild 8.") picks the entity: the maw, eight arms
 * and a head too big for the window (day08-maw.js), or with D88 reverted the herald, an oarfish
 * (day08-herald.js). D87's alternative is day 8 as it stood: decision D20's tentacles out of the aurora
 * (day08-reach.js), or, with D20 reverted as well, the eel (day08-eel.js). The space beyond the door follows
 * D20 (interiors.js). */
import eel from './day08-eel.js';
import reach from './day08-reach.js';
import herald from './day08-herald.js';
import maw from './day08-maw.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D87') ? (chosen('D88') ? maw : herald) : (chosen('D20') ? reach : eel);
