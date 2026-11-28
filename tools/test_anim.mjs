// src/anim.js 的单元测试：node tools/test_anim.mjs ep08-bedwars
import path from 'path';
const ep = process.argv[2] || 'ep08-bedwars';
const A = await import(path.resolve(ep, 'src/anim.js'));
let n = 0; const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exit(1); } n++; };
// bob：一个步频周期里竖直位移的一阶差分没有跳变（原版 −|cos| 在落脚处有尖角）
{ let prev = null, maxJump = 0; const h = 1e-3; for (let w = 0; w < 2; w += h) { const b = A.bob(w, 0.1), b2 = A.bob(w + h, 0.1), d = (b2.y - b.y) / h; if (prev !== null) maxJump = Math.max(maxJump, Math.abs(d - prev)); prev = d; } ok(maxJump < 0.01, `bob 竖直速度有跳变 ${maxJump}`); }
{ const b = A.bob(0.5, 0.1); ok(Math.abs(b.y) <= 0.1 + 1e-9 && b.y <= 0, 'bob 幅度：往下、不超过 amp'); ok(A.bob(0.3, 0).y === 0, 'amp 0 时不晃'); }
// swingPose：蓄力（p<0）时手往后收 pull>0；起点导数有限；收势（p>1）回到 0
{ const s = A.swingPose(-0.1); ok(s.pull > 0, '蓄力时 pull > 0'); }
{ const h = 1e-4, d0 = (A.swingPose(h).arc - A.swingPose(0).arc) / h; ok(Number.isFinite(d0) && Math.abs(d0) < 20, `挥剑起点导数有限 ${d0}`); }
{ const e = A.swingPose(A.SWING.follow + 1 - 1e-6); ok(Math.abs(e.arc) < 0.02 && Math.abs(e.follow) < 0.02 && Math.abs(e.pull) < 0.02, '收势结束回到 0'); }
{ let prev = A.swingPose(-A.SWING.pre).arc, jump = 0; for (let p = -A.SWING.pre; p < 1 + A.SWING.follow; p += 1e-3) { const v = A.swingPose(p).arc; jump = Math.max(jump, Math.abs(v - prev)); prev = v; } ok(jump < 0.02, `挥剑整条曲线连续 ${jump}`); }
// knockArc：水平速度单调减小，落地时高度回到 0
{ let pv = Infinity, mono = true; for (let u = 0.01; u <= 1; u += 0.01) { const v = A.knockArc(u).d - A.knockArc(u - 0.01).d; if (v > pv + 1e-9) mono = false; pv = v; } ok(mono, 'knockArc 水平速度单调减小'); ok(Math.abs(A.knockArc(1).h) < 1e-6 && A.knockArc(0.4).h > 0, 'knockArc 起落'); }
// 连击：两刀相隔 0.45 秒（前一刀的收势和后一刀的蓄力重叠），合起来的姿势随时间连续，不会在交接时跳一下
{ const sw = [{ t: 1.0, kind: 'attack' }, { t: 1.45, kind: 'attack' }]; let prev = null, jump = 0;
  for (let t = 0.8; t < 2.2; t += 1 / 480) { const q = A.swingAtPose(sw, t) || { pull: 0, arc: 0, follow: 0 }; if (prev) jump = Math.max(jump, Math.abs(q.arc - prev.arc), Math.abs(q.pull - prev.pull), Math.abs(q.follow - prev.follow)); prev = q; }
  ok(jump < 0.06, `连击交接处姿势跳变 ${jump}`); }
// ease
ok(A.ease.inOutSine(0) === 0 && Math.abs(A.ease.inOutSine(1) - 1) < 1e-12, 'ease 端点');
console.log(`OK (${n} tests)`);
