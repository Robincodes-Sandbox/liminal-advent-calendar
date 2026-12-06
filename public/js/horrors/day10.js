/* Day 10. Decision D30 (Robin, 2026-12-06) picks the entity: the broken galleon over a choppy sea, or, as
 * the alternative, the tide as it landed before (day10-tide.js, with D1 and its alt beneath it). */
import tide from './day10-tide.js';
import galleon from './day10-galleon.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D30') ? galleon : tide;
