// Day 23's seadevil, part against part, in node (no browser): the teeth against the head and the jaw
// and each other, the body's skin against the jaw's shell and the two gular shells, and shell against
// shell, over the whole gape and the folds the teeth make. Exit 1 if anything passes through anything.
//   node tools/d23-shape-check.mjs [--gapes 36]
import { readFileSync } from 'node:fs';
// the site's modules are plain .js under a commonjs package.json, so node is handed the source as a module
const src = readFileSync(new URL('../public/js/horrors/day23-seadevil-shape.js', import.meta.url));
const { check, bodyGeo, teeth, SHELLS, GAPE, DEG } = await import('data:text/javascript;base64,' + src.toString('base64'));

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const res = check({ gapes: arg('--gapes', 36) });
const g = bodyGeo(64);
let bad = 0;
for (const v of g.pos) if (!Number.isFinite(v)) bad++;
const mm = (v) => (v === Infinity ? 'not met' : (v * 1000).toFixed(1) + ' per mille of a unit');
console.log(`body: ${g.pos.length / 3} vertices, ${g.idx.length / 3} triangles, ${bad} bad numbers; ${teeth().length} teeth; shells ${Object.keys(SHELLS).join(', ')}; gape to ${(GAPE / DEG).toFixed(0)} degrees`);
console.log(`least clearance  lower teeth and head: ${mm(res.lowerVsBody)}`);
console.log(`                 upper teeth and jaw:  ${mm(res.upperVsJaw)}`);
console.log(`                 upper teeth and roof: ${mm(res.upperVsRoof)}`);
console.log(`                 tooth and tooth:      ${mm(res.toothVsTooth)}`);
console.log(`                 body and shells:      ${mm(res.bodyVsShells)}`);
console.log(`                 shell and shell:      ${mm(res.shellVsShell)}`);
console.log(`samples through: ${res.fails}`);
for (const k in res.at) console.log(`  least ${k}: ${res.at[k]}`);
for (const w of res.worst) console.log('  ' + w);
process.exit(res.fails || bad ? 1 : 0);
