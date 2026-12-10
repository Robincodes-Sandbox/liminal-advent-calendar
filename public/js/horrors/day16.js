import coral from './day16-coral.js';
import kitDay from './day16-kit.js';
import { chosen } from '../entities/decisions.js';

export default chosen('D160') ? coral : kitDay;
