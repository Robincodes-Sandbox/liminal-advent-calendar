/* Day 15: the nest. Decision D150 (docs/entities/DECISIONS.md) picks which nest crawls out of the attic: the
 * net rebuilt on the entity system (chosen, day15-nest.js), or the net as it stood on 5 Dec (alt,
 * day15-net.js, untouched). */
import nest from './day15-nest.js';
import net from './day15-net.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D150') ? nest : net;
