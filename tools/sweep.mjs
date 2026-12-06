// Every check on a run of doors, one table at the end:
//   node tools/sweep.mjs 1-12|1,2,5 [--modes desk,portrait,webgl] [--out DIR] [--url BASE] [--skip motion,clip,openall]
// Per door: the gate in each mode (tools/gate.mjs), clip and clip --wake (tools/clip.mjs), motion (tools/motion).
// Open all is done once per mode. Writes DIR/sweep-DAYS.json and DIR/sweep-DAYS.md; DIR defaults to tools/gate-out.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const days = [];
for (const part of (args[0] || '1-12').split(',')) { const [a, z] = part.split('-').map(Number); for (let d = a; d <= (z || a); d++) days.push(d); }
const tag = (args[0] || '1-12').replace(/,/g, '_');
const modes = opt('--modes', 'desk,portrait,webgl').split(','), dir = opt('--out', 'tools/gate-out'), url = opt('--url', '');
const skip = opt('--skip', '').split(',');
const run = (cmd, env = {}) => { const r = spawnSync('node', cmd, { encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 1 << 26 }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };
const u = url ? ['--url', url] : [];
const rows = {};
const save = () => {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}/sweep-${tag}.json`, JSON.stringify(rows, null, 1));
  const cell = (v) => (v == null ? '-' : String(v).replace(/\|/g, '/'));
  const head = ['day', ...modes.map((m) => `gate ${m}`), 'clip', 'wake', 'motion', 'notes'];
  const lines = [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`];
  for (const d of days) {
    const r = rows[d] || {}; const notes = [];
    for (const m of modes) { const g = r[m]; if (g) { if (g.fails?.length) notes.push(`${m}: ${g.fails.join('; ')}`); if (g.errors?.length) notes.push(`${m} console: ${g.errors.slice(0, 3).join(' // ')}`); if (g.longFrames?.length) notes.push(`${m} long: ${g.longFrames.join(', ')}`); } }
    if (r.clipNote) notes.push(r.clipNote); if (r.wakeNote) notes.push(r.wakeNote); if (r.motionFails) notes.push(`motion fails: ${r.motionFails}`);
    lines.push(`| ${[d, ...modes.map((m) => (r[m] ? (r[m].fails?.length ? 'FAIL' : 'ok') : '-')), cell(r.clip), cell(r.wake), cell(r.motion), notes.join(' ; ')].join(' | ')} |`);
  }
  if (rows.openall) lines.push('', 'Open all: ' + JSON.stringify(rows.openall));
  fs.writeFileSync(`${dir}/sweep-${tag}.md`, lines.join('\n') + '\n');
};
for (const d of days) {
  const r = (rows[d] = {});
  for (const m of modes) {
    const g = run(['tools/gate.mjs', d, '--mode', m, '--out', dir, '--no-openall', ...u]);
    try { r[m] = JSON.parse(g.out.trim().split('\n').filter((l) => l.startsWith('{')).pop()); } catch { r[m] = { fails: ['gate crashed: ' + g.out.slice(-300)] }; }
    save();
  }
  if (!skip.includes('clip')) {
    for (const [k, extra] of [['clip', []], ['wake', ['--wake']]]) {
      const c = run(['tools/clip.mjs', d, ...extra, ...u]);
      const hits = /(\d+) frames with hits/.exec(c.out), rest = /max difference ([\d.e+-]+)/.exec(c.out), err = /errors:\n([\s\S]*)$/.exec(c.out);
      r[k] = hits ? +hits[1] : 'crashed';
      if (c.code) r[k + 'Note'] = `${k}: ${hits ? hits[1] + ' frames with hits' : c.out.slice(-200)}${rest ? ', restore ' + rest[1] : ''}`;
      if (err) r[k + 'Note'] = (r[k + 'Note'] || '') + ` ${k} errors: ${err[1].slice(0, 200)}`;
      save();
    }
  }
  if (!skip.includes('motion')) {
    const env = url ? { MOTION_BASE: url } : {};
    run(['tools/motion/measure.mjs', d], env);
    run(['tools/motion/run.mjs', d, 'sweep', '--no-video'], env);
    try {
      const rep = JSON.parse(fs.readFileSync(`tools/motion/out/day${String(d).padStart(2, '0')}/sweep/report.json`, 'utf8'));
      const list = rep.standards || rep.checks || rep.results || [];
      const failed = list.filter((s) => s.pass === false || s.ok === false).map((s) => s.id || s.key);
      r.motion = `${list.length - failed.length}/${list.length}`; if (failed.length) r.motionFails = failed.join(' ');
    } catch (e) { r.motion = 'no report'; }
    save();
  }
}
for (const m of skip.includes('openall') ? [] : modes) {
  const g = run(['tools/gate.mjs', days[0], '--mode', m, '--out', dir + '/openall', ...u]);
  try { const j = JSON.parse(g.out.trim().split('\n').filter((l) => l.startsWith('{')).pop()); (rows.openall ||= {})[m] = { notStatic: j.openall, frames: j.frameTimes, errors: j.errors }; } catch { (rows.openall ||= {})[m] = 'crashed'; }
  save();
}
console.log(fs.readFileSync(`${dir}/sweep-${tag}.md`, 'utf8'));
