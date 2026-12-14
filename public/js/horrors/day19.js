/* Day 19. Codex's seep is in force (D193 set to its alt on Robin's word, 14 Dec: the seep "was better, subtler");
 * round 14's ooze is ?decide=D193:chosen, the round 13 tar behind D199 and the first drip behind D190.
 * See docs/entities/day19.md. */
import ooze from './day19-ooze.js';
import seep from './day19-seep.js';
import tar from './day19-tar.js';
import drip from './day19-drip.js';
import { chosen } from '../entities/decisions.js';

export default !chosen('D190') ? drip : !chosen('D199') ? tar : chosen('D193') ? ooze : seep;
