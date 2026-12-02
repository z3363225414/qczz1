// EP07 关卡自检：每一关（src/levels/<id>.js）按时间轴跑一遍模拟，列出每件事实际开始的时间（晚了多少）、谁没做完、关键时间点。
//   node tools/leveltest.mjs ep07-rpgmaps [levelId] [-v]
// 判失败（退出码 1）：任何任务晚了 0.3 秒以上、没做完；marks.clear 没有、或者离这一关结束不到 1.0 秒（要留出回大厅的转场）。
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const ep = process.argv[2] || 'ep09-rpgcraft';
const only = process.argv[3] && !process.argv[3].startsWith('-') ? process.argv[3] : null;
const { Sim, sample } = await import(pathToFileURL(path.resolve(ep, 'src/motion.js')).href);
const TL = JSON.parse(fs.readFileSync(path.join(ep, 'data/timeline.json'), 'utf8'));
const LINE = Object.fromEntries(TL.lines.map(l => [l.id, l]));
const SCENE = Object.fromEntries(TL.scenes.map(s => [s.id, s]));
const isHan = c => c >= '一' && c <= '鿿';
const w = (id, word) => { const ln = LINE[id]; if (!ln) throw new Error(`no line ${id}`); const idx = ln.sub.indexOf(word); if (idx < 0) throw new Error(`no ${word} in ${id}`);
  if (ln.ht && isHan(word[0])) { const k = [...ln.sub.slice(0, idx)].filter(isHan).length; if (k < ln.ht.length) return ln.start + ln.ht[k]; }
  return ln.start + (ln.end - ln.start) * ([...ln.sub.slice(0, idx)].length / [...ln.sub].length); };
const dir = path.resolve(ep, 'src/levels');
// motiontest 是动作样片的关卡（只在样片时间轴里），全片检查跳过
const ids = fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'lib.js' && f !== 'motiontest.js').map(f => f.slice(0, -3)).filter(id => !only || id === only);
if (!ids.length) { console.log('no levels'); process.exit(1); }
let bad = 0;
for (const id of ids) {
  const mod = await import(pathToFileURL(path.join(dir, id + '.js')).href);
  const sc = SCENE[mod.SCENE || id];
  if (!sc) { console.log(`${id}: scene ${mod.SCENE || id} not in timeline`); bad++; continue; }
  const A = { L: i => LINE[i], w, S: i => SCENE[i], t0: sc.start, t1: sc.end };
  const G = mod.build(Sim, TL.duration + 1, A);
  console.log(`== ${id}  scene ${sc.start.toFixed(2)}–${sc.end.toFixed(2)}`);
  for (const a of G.sim.agents) for (const k of a.tasks) {
    const late = (k.t0 ?? Infinity) - k.t;
    const isLate = late > 0.3, notDone = !k.done && k.kind !== 'chase';
    if (a === G.me || isLate || notDone) console.log(`  ${a.name.padEnd(5)} ${k.kind.padEnd(8)} plan ${k.t.toFixed(2).padStart(6)} start ${(k.t0 ?? NaN).toFixed(2).padStart(6)}${isLate ? `  LATE ${late.toFixed(2)}` : ''}${notDone ? '  NOT DONE' : ''}`);
    if (isLate || notDone) bad++;
  }
  const marks = G.marks || {};
  console.log('  marks', Object.entries(marks).map(([k, v]) => `${k}=${(+v).toFixed(2)}`).join(' '));
  if (marks.clear === undefined) { console.log('  FAIL: no marks.clear'); bad++; }
  else if (marks.clear > sc.end - 1.0) { console.log(`  FAIL: clear ${marks.clear.toFixed(2)} too close to scene end ${sc.end.toFixed(2)}`); bad++; }
  if (process.argv.includes('-v')) for (let t = sc.start; t < sc.end; t += 1) { const q = sample(G.me, t); console.log('   ', t.toFixed(1), q.x.toFixed(2), q.y.toFixed(2), q.z.toFixed(2), (q.yaw * 57.3).toFixed(0), (q.pitch * 57.3).toFixed(0)); }
}
console.log(bad ? `${bad} problems` : 'all levels OK');
process.exit(bad ? 1 : 0);
