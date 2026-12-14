/* Day 19. See docs/rounds/r13/final-six.md. */
import seep from './day19-seep.js';
import tar from './day19-tar.js';
import drip from './day19-drip.js';
import { chosen } from '../entities/decisions.js';

export default !chosen('D190') ? drip : chosen('D199') ? seep : tar;
