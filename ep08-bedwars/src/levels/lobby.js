// 开场：起床战争的等候大厅（原创）。不是虚空里的浮岛（避雷 #21）——一座有窗、有柱子的木石大厅，窗外是云海和远处的对局地图。
// 我在大厅里走一圈：中间展台上摆着一张床 → 西墙的"历史墙"三块牌子（旁白讲 2017 年的三件事）→ 北边的传送门，人满倒计时。
import { makeMap, build as buildLevel, hash } from './lib.js';

export const SCENE = 'lobby';
const M = makeMap();
export const CELLS = M.CELLS;
const { box, clear, put } = M;
// 地板 25 × 25，木板和石头相间；四周墙高 6，窗户是玻璃
box(-12, 12, 0, 0, -16, 8, (x, y, z) => ((x + z) % 7 === 0 ? 'stone' : (x + 100) % 6 < 3 ? 'planks' : 'dark_planks'));
box(-12, 12, -3, -1, -16, 8, 'stone');
for (const x of [-13, 13]) box(x, x, 1, 6, -16, 8, (xx, y, z) => (y >= 2 && y <= 4 && (z + 100) % 4 !== 0 ? 'glass' : (z + 100) % 4 === 0 ? 'log' : 'plaster'));
for (const z of [-17, 9]) box(-13, 13, 1, 6, z, z, (x, y) => (y >= 2 && y <= 4 && (x + 100) % 4 !== 0 && Math.abs(x) > 3 ? 'glass' : (x + 100) % 4 === 0 ? 'log' : 'plaster'));
// 北墙中间开门：传送门的框（黑曜石），门里由画面做光
clear(-2, 2, 1, 4, -17, -17);
box(-3, 3, 1, 5, -18, -18, 'obsidian'); clear(-2, 2, 1, 4, -18, -18);
// 中间的展台：一圈石头台阶，上面放床（床的模型画面那边加）
box(-2, 2, 1, 1, -7, -4, 'cobble'); box(-1, 1, 1, 1, -6, -5, 'stone');
// 西墙的历史墙：三块深色木板做底（牌子上的字由画面叠加）
for (const z0 of [-9, -5, -1]) box(-12, -12, 2, 4, z0, z0 + 2, 'dark_planks');
// 东边几个装饰：四队颜色的羊毛柱
[['wool_red', -12], ['wool_blue', -8], ['wool_green', -4], ['wool_yellow', 0]].forEach(([w, z]) => box(11, 11, 1, 3, z, z, w));
void hash; void put;

export const PANELS = [[-11.4, 3, -7.5], [-11.4, 3, -3.5], [-11.4, 3, 0.5]];
export const BED = [[0, 2, -5], [0, 2, -6]];
export const PORTAL = [0.5, 2.5, -17.5];
export const START = [0.5, 1, 6.5];
export const START_YAW = 0;
const NAMES = ['Pebble', 'Mossy', 'Quill', 'Ember', 'Rook', 'Tansy', 'Juniper', 'Wren', 'Sorrel', 'Flint', 'Basil', 'Clove'];
// 别的玩家站在我走的路线（x −7.5…0.5）以外：东半边和西北角
const SPOTS = [[6.5, -12.5], [8.5, -8.5], [5.5, -3.5], [9.5, 0.5], [6.5, 4.5], [-9.5, -13.5], [-5.5, -14.5], [4.5, -15.0], [-10.5, 4.5], [9.0, -14.0], [3.5, 3.5], [8.0, -5.5]];
export const MOBS = NAMES.map((n, i) => ({ id: 'p' + i, kind: 'player', name: n, pos: [SPOTS[i][0], 1, SPOTS[i][1]], hp: 20, yaw: hash(i, 3) * 6.28 }));
export const ALLIES = [];

export function plan(G, A, K) {
  const { me } = G, { walk, sec } = K;
  const t0 = A.t0;
  me.hold(t0, 'none');
  // 别的玩家：慢慢晃来晃去，最后都往传送门那边聚
  G.mobs.forEach((m, i) => {
    const a = G[m.id], p = m.pos;
    a.goto(t0 + 1 + hash(i, 5) * 4, [[p[0] + (hash(i, 6) - 0.5) * 4, p[2] + (hash(i, 7) - 0.5) * 3]], 'walk');
    a.goto(t0 + 12 + hash(i, 8) * 6, [[p[0] + (p[0] > 0 ? 1 : -1) * hash(i, 9) * 1.5, p[2] - 1 + (hash(i, 10) - 0.5) * 2]], 'walk');
    const side = i % 2 ? 1 : -1;   // 在传送门两边排队，中间留给我
    a.goto(sec('L06') + hash(i, 11) * 2, [[0.5 + side * (2.4 + (Math.floor(i / 2) % 3) * 1.5), -14.6 + Math.floor(i / 6) * 1.7]], 'walk', { look: { at: PORTAL } });
  });
  // 我：往前走到展台前，看床
  walk(t0 + 0.3, [[0.5, 1.5], [0.2, -1.2]], { pitch: -0.08 });
  me.look(sec('L02') - 0.2, { at: [0.5, 1.6, -5.5], w: 3, vmax: 1.6 });
  // 历史墙：走到西边，一块一块看
  walk(sec('L03') - 0.6, [[-3.5, -1.5], [-7.2, -3.5]], { pitch: -0.05 });
  me.look(sec('L03') + 0.4, { at: PANELS[0], w: 3, vmax: 1.4 });
  me.look(sec('L04') - 0.1, { at: PANELS[1], w: 3, vmax: 1.2 });
  me.look(sec('L05') - 0.1, { at: PANELS[2], w: 3, vmax: 1.2 });
  // 人满：转向传送门，走过去
  walk(sec('L06') - 0.3, [[-4.5, -7.5], [-0.5, -11.5], [0.5, -13.6]], { pitch: -0.02 });
  G.marks.p1 = sec('L03'); G.marks.p2 = sec('L04'); G.marks.p3 = sec('L05');
  G.marks.countdown = A.L('L06').end - 4.2;
  G.marks.clear = A.t1 - 1.2;
}

export const build = (Sim, duration, A) => buildLevel(Sim, { CELLS, START, START_YAW, MOBS, ALLIES, plan }, duration, A);
