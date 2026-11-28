// 动作测试场景（也是 Task 3 动作样片的底子）：一块平地 + 几级台阶 + 一段要搭路的缺口。
// 动作：直走 → 弧线转弯 → 两段路连着走（不停）→ 看左边的敌人、再看右边的敌人（切换目标）→ 迎上去连砍三刀 → 被另一个打一下击退 → 反击 → 搭 5 格路过缺口。
import { makeMap, build as buildLevel } from './lib.js';

export const SCENE = 'reel';
export const DURATION = 19;
const M = makeMap();
export const CELLS = M.CELLS;
const { box, clear } = M;
box(-14, 14, -1, 0, 12, -26, (x, y) => (y === 0 ? ((x + 100) % 4 < 2 ? 'grass' : 'grass') : 'dirt'));
box(-3, 4, 1, 1, -6, -8, 'cobble');                 // 一级台阶（自动跳上去）
clear(-14, 14, -1, 0, -27, -31); box(-14, 14, -1, 0, -32, -40, (x, y) => (y === 0 ? 'grass' : 'dirt'));   // 5 格宽的缺口
export const START = [0.5, 1, 10.5];
export const START_YAW = 0;
export const MOBS = [
  { id: 'e1', kind: 'player', name: '红队 · Ash', pos: [-5.5, 1, -14.5], hp: 20 },
  { id: 'e2', kind: 'player', name: '红队 · Bramble', pos: [6.5, 1, -17.5], hp: 20 },
];
export const ALLIES = [];

export function plan(G, A, K) {
  const { me } = G, { walk, fight } = K;
  me.hold(0, 'sword_iron');
  // 直走 → 弧线转弯（右）→ 第二段紧接着走（不停）
  walk(0.2, [[0.5, 4], [1.5, 0], [3.5, -3]], { pitch: -0.05 });
  walk(2.4, [[2.0, -6.5], [0.5, -10]], { pitch: -0.05 });
  // 两个敌人走过来；先看左边的、再看右边的
  G.e1.goto(3.0, [[-3.5, -12.5]], 'walk', { look: { at: me } });
  G.e2.goto(3.4, [[4.5, -14.5]], 'walk', { look: { at: me } });
  me.look(4.6, { at: G.e1, w: 4, vmax: 2.4 });
  me.look(5.6, { at: G.e2, w: 4, vmax: 2.4 });
  // 迎上去打 e1（三刀），中间被 e2 打一下
  const f1 = fight('e1', 6.6, [0, 0.55, 1.1], [], { lead: 1.0 });
  G.e2.chase(6.4, me, { dist: 1.7, strafe: 0.1, gait: 'walk' });
  G.e2.swing(f1 + 0.35, 'attack'); me.hurtBy(f1 + 0.4, G.e2, { power: 3.2, up: 3.6 }); K.hits.push([f1 + 0.4, 'e2', 'me', 2]);
  const f2 = fight('e2', f1 + 1.2, [0, 0.5, 1.0], [], { lead: 0.2 });
  // 走到缺口边，转身搭 5 格路过去
  walk(f2 + 0.4, [[0.5, -25.5]], { pitch: -0.1, gait: 'sprint' });
  me.bridge(f2 + 0.4, [0, -1], 6, { hold: 'wool_blue', block: 'wool_blue' });
  G.marks.clear = DURATION - 0.5;
}

export const build = (Sim, duration, A) => buildLevel(Sim, { CELLS, START, START_YAW, MOBS, ALLIES, plan }, duration, A);
