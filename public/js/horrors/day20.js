/* Day 20, the hatchling. Round 14's build is the brood (day20-brood.js, Decision D204): a naked hatchling
 * paid out of the chipped egg, hanging head down from the tipped shell. D204's alternative is Codex's bone
 * hood (day20-mask.js); with D209 at alt as well, the first round 13 hatchling (day20-hatch.js); D200's
 * alternative is the egg of 5 December (day20-kit.js). */
import brood from './day20-brood.js';
import mask from './day20-mask.js';
import hatch from './day20-hatch.js';
import old from './day20-kit.js';
import { chosen } from '../entities/decisions.js';

export default !chosen('D200') ? old : chosen('D204') ? brood : chosen('D209') ? mask : hatch;
