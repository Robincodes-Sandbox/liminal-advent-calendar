import seadevil from './day23-seadevil.js';
import angler from './day23-angler.js';
import kitDay from './day23-kit.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D230') ? (chosen('D234') ? seadevil : angler) : kitDay;
