/* Day 20. See docs/rounds/r13/final-six.md. */
import mask from './day20-mask.js';
import hatch from './day20-hatch.js';
import old from './day20-kit.js';
import { chosen } from '../entities/decisions.js';

export default !chosen('D200') ? old : chosen('D209') ? mask : hatch;
