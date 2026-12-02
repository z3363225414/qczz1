// EP08 动作流畅度自检（node 里跑模拟，不渲染）：按 1/120 秒采样第一人称相机（眼睛 + 视角晃动）和别的玩家的四肢，量化"顺不顺"。
//   node tools/smoothtest.mjs ep08-bedwars --level motiontest      # 单独的动作测试场景（用 mod.DURATION，不依赖旁白时间轴）
//   node tools/smoothtest.mjs ep08-bedwars [--scene id]             # 按时间轴跑 src/levels/*.js（全片 / 某一段）
// 判失败（退出码 1）：
//   最快转身 > 180°/秒；带方向的角加速度 > 1500°/s²（传送 / 硬切前后 0.05 秒不算）；
//   相机位置的 jerk > JERK_MAX；晃动的竖直速度有跳变（尖角）；连着走的两段路之间速度掉到步速一半以下；
//   我的挥剑没有 ≥ 2 帧蓄力、≥ 4 帧收势（swing 记录的 pre / post）；别的玩家腿 / 手臂角度的二阶差分有尖峰。
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const ep = process.argv[2] || 'ep09-rpgcraft';
const arg = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
const HZ = 120, DEG = 180 / Math.PI;
// jerk：EP07 基线 129803 m/s³；设计要求至少降一个量级（≤ 12980），这里收紧到 4000
const LIM = { turn: 180, acc: 1500, jerk: Number(process.env.JERK_MAX || 4000), bobDv: 0.25, chainDip: 0.5, pre: 2, post: 4, limbJump: 0.08 };
const M = await import(pathToFileURL(path.resolve(ep, 'src/motion.js')).href);
const { Sim, sample, bobView } = M;
const dir = path.resolve(ep, 'src/levels');
let jobs = [];
if (arg('level')) {
  const mod = await import(pathToFileURL(path.join(dir, arg('level') + '.js')).href);
  const D = mod.DURATION;
  jobs.push({ id: arg('level'), G: mod.build(Sim, D + 1, { L: () => ({ start: 0, end: 0 }), w: () => 0, S: () => ({ start: 0, end: D }), t0: 0, t1: D }), t0: 0, t1: D });
} else {
  const TL = JSON.parse(fs.readFileSync(path.join(ep, 'data/timeline.json'), 'utf8'));
  const LINE = Object.fromEntries(TL.lines.map(l => [l.id, l])), SC = Object.fromEntries(TL.scenes.map(s => [s.id, s]));
  const w = (id, word) => { const ln = LINE[id], idx = ln.sub.indexOf(word); if (idx < 0) throw new Error(`no ${word} in ${id}`); return ln.start + (ln.end - ln.start) * ([...ln.sub.slice(0, idx)].length / [...ln.sub].length); };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'lib.js' && f !== 'motiontest.js')) {
    const mod = await import(pathToFileURL(path.join(dir, f)).href); const sc = SC[mod.SCENE]; if (!sc) continue;
    if (arg('scene') && arg('scene') !== mod.SCENE) continue;
    const t0 = mod.T0 ? SC[mod.T0].start : sc.start, t1 = mod.T1 ? SC[mod.T1].end : sc.end;
    jobs.push({ id: f.slice(0, -3), G: mod.build(Sim, TL.duration + 1, { L: i => LINE[i], w, S: i => SC[i], t0: sc.start, t1: sc.end }), t0, t1 });
  }
}
let bad = 0;
const fmt = (v, d = 0) => v.toFixed(d);
for (const { id, G, t0, t1 } of jobs) {
  const me = G.me, cuts = (G.cuts || []).concat(me.tasks.filter(k => k.kind === 'teleport').map(k => k.t0 ?? k.t));
  const off = G.offcam || [];   // 不是第一人称镜头的时间段（例如死了以后的旁观镜头）
  const nearCut = t => cuts.some(c => Math.abs(t - c) < 0.05) || off.some(([a, b]) => t >= a - 0.05 && t <= b + 0.05);
  // 相机：眼睛位置 + 晃动（在相机自己的坐标系里平移）、朝向 + 晃动的俯仰
  const cam = t => {
    const s = sample(me, t), b = bobView(s), cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
    // 相机右方向（yaw 0 朝 −z 时右是 +x）
    return { x: (s.camX ?? s.x) + cy * b.x, y: (s.camY ?? s.y) + s.eye + b.y, z: (s.camZ ?? s.z) + sy * b.x, yaw: s.yaw, pitch: s.pitch - b.pitch, bobY: b.y, sp: Math.hypot(s.vx, s.vz) };
  };
  const N = Math.floor((t1 - t0) * HZ), C = [];
  for (let i = 0; i <= N; i++) C.push({ t: t0 + i / HZ, ...cam(t0 + i / HZ) });
  let maxTurn = { v: 0 }, maxAcc = { v: 0 }, maxJerk = { v: 0 }, maxBobDv = { v: 0 };
  const W = [];
  for (let i = 1; i < C.length; i++) { let dy = C[i].yaw - C[i - 1].yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; W.push([dy * Math.cos(C[i].pitch) * HZ * DEG, (C[i].pitch - C[i - 1].pitch) * HZ * DEG]); }
  for (let i = 0; i < W.length; i++) {
    const t = C[i + 1].t; if (nearCut(t)) continue;
    const turn = Math.hypot(...W[i]); if (turn > maxTurn.v) maxTurn = { v: turn, t };
    if (i > 0) { const a = Math.hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1]) * HZ; if (a > maxAcc.v) maxAcc = { v: a, t }; }
  }
  // 位置 jerk（三阶差分）、晃动竖直速度的跳变（二阶差分 × HZ，尖角处特别大）
  for (let i = 3; i < C.length; i++) {
    const t = C[i].t; if (nearCut(t) || [1, 2, 3].some(k => nearCut(C[i - k].t))) continue;
    const j = ['x', 'y', 'z'].map(k => (C[i][k] - 3 * C[i - 1][k] + 3 * C[i - 2][k] - C[i - 3][k]) * HZ * HZ * HZ);
    const jm = Math.hypot(...j); if (jm > maxJerk.v) maxJerk = { v: jm, t };
    const dv = Math.abs((C[i].bobY - 2 * C[i - 1].bobY + C[i - 2].bobY) * HZ); if (dv > maxBobDv.v) maxBobDv = { v: dv, t };
  }
  // 连着走的两段路：中间速度不该掉下去
  const gotos = me.tasks.filter(k => k.kind === 'goto' && k.t0 !== undefined);
  let worstDip = { v: 1 };
  for (let k = 1; k < gotos.length; k++) {
    const a = gotos[k - 1], b = gotos[k]; if (b.t > (a.tEnd ?? b.t0) + 0.05) continue;   // 计划里本来就要停下的不算
    for (let t = b.t0 - 0.25; t <= b.t0 + 0.25; t += 1 / HZ) { const s = sample(me, t), r = Math.hypot(s.vx, s.vz) / 4.317; if (r < worstDip.v) worstDip = { v: r, t }; }
  }
  // 挥剑的蓄力 / 收势
  const swings = me.swings.filter(s => s.kind === 'attack' && s.t >= t0 && s.t < t1);
  const badSw = swings.filter(s => (s.pre ?? 0) * HZ < LIM.pre - 0.01 || (s.post ?? 0) * HZ < LIM.post - 0.01);
  // 别的玩家：腿 / 手臂角度的二阶差分（尖峰 = 一下子甩过去）
  let limbJump = { v: 0 };
  for (const a of G.sim.agents) {
    if (a === me) continue;
    let p0 = null, p1 = null;
    for (let t = t0; t < Math.min(t1, a.deadAt); t += 1 / HZ) {
      const L = M.limbs(sample(a, t)), v = L.legR;
      if (p0 !== null && p1 !== null && !nearCut(t)) { const d = Math.abs(v - 2 * p1 + p0); if (d > limbJump.v) limbJump = { v: d, t, who: a.name }; }
      p0 = p1; p1 = v;
    }
  }
  const rows = [
    ['最快转身 °/s', maxTurn.v, LIM.turn, maxTurn.t], ['角加速度 °/s²', maxAcc.v, LIM.acc, maxAcc.t], ['位置 jerk m/s³', maxJerk.v, LIM.jerk, maxJerk.t],
    ['晃动尖角 Δv', maxBobDv.v, LIM.bobDv, maxBobDv.t], ['段间最低速度比', worstDip.v, LIM.chainDip, worstDip.t, true], ['别人四肢尖峰 rad', limbJump.v, LIM.limbJump, limbJump.t],
  ];
  console.log(`== ${id}  ${t0.toFixed(2)}–${t1.toFixed(2)}`);
  for (const [name, v, lim, t, lower] of rows) {
    const fail = lower ? v < lim : v > lim; bad += fail;
    console.log(`  ${fail ? 'FAIL' : 'ok  '} ${name.padEnd(14)} ${fmt(v, v < 10 ? 3 : 0).padStart(8)}  (限 ${lower ? '≥' : '≤'} ${lim})${t !== undefined ? `  @ ${t.toFixed(2)}s` : ''}`);
  }
  const swFail = badSw.length > 0; bad += swFail;
  console.log(`  ${swFail ? 'FAIL' : 'ok  '} 挥剑蓄力/收势   ${swings.length - badSw.length}/${swings.length} 次合格（蓄力 ≥ ${LIM.pre} 帧、收势 ≥ ${LIM.post} 帧）`);
}
console.log(bad ? `${bad} problems` : 'smooth OK');
process.exit(bad ? 1 : 0);
