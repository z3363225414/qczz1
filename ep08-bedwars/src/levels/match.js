// 一整局（出生 → 商店 → 升级 → 钻石 / 绿宝石 → 铺床 → 冲家拆床 → 被反打、复活 → 最终击杀 → 胜利）：一个模拟从头跑到尾。
// 地图见 ../bwmap.js（蓝队在南 (0, 26)，红队在西 (−26, 0)）。场景之间用 teleport 跳过路上的时间（smoothtest 把传送当硬切）。
// 我们是蓝队：队友 Kestrel、Marlo、Sprig；红队 Ash、Bramble、Cinder、Dusk；绿队、黄队各两人只在远处。
import { build as buildLevel } from './lib.js';
import { makeBedwarsMap, defenseLayers } from '../bwmap.js';

export const SCENE = 'victory';
export const T0 = 'spawn';
const M = makeBedwarsMap();
export const MAP = M;
export const CELLS = M.CELLS;
const B = M.TEAMS.blue, R = M.TEAMS.red;
const solidMap = (x, y, z) => CELLS.has(`${x},${y},${z}`);
// 我们的床：末地石 → 防爆玻璃 → 木板 → 羊毛；红队的床：末地石 → 木板 → 羊毛（还没铺玻璃）
export const BLUE_DEF = defenseLayers(B.bed, ['end_stone', 'glass', 'planks', 'wool_blue'], solidMap);
export const RED_DEF = defenseLayers(R.bed, ['end_stone', 'planks', 'wool_red'], solidMap);

export const START = [0.5, 1, 19.5];
export const START_YAW = 0;
// 起床战争里击杀不掉经验球（noOrbs）；画面外被击杀的（offscreen）连死亡白烟也不出
const OFF = new Set(['r1', 'r2', 'r3', 'g1', 'g2', 'y1', 'y2']);
const P = (id, kind, name, pos, team, o = {}) => ({ id, kind, name, pos, hp: 20, team, noOrbs: true, offscreen: OFF.has(id), ...o });
export const MOBS = [
  P('b1', 'player', 'Kestrel', [-2.5, 1, 25.5], 'blue'), P('b2', 'player', 'Marlo', [4.5, 1, 25.5], 'blue'), P('b3', 'player', 'Sprig', [1.5, 1, 30.0], 'blue'),
  P('r1', 'player', 'Ash', [-28.5, 1, 2.5], 'red'), P('r2', 'player', 'Bramble', [-30.5, 1, -1.5], 'red'), P('r3', 'player', 'Cinder', [-27.5, 1, -3.5], 'red'), P('r4', 'player', 'Dusk', [-31.5, 1, 1.5], 'red'),
  P('g1', 'player', 'Thistle', [0.5, 1, -27.5], 'green'), P('g2', 'player', 'Yarrow', [2.5, 1, -29.5], 'green'),
  P('y1', 'player', 'Saffron', [27.5, 1, 0.5], 'yellow'), P('y2', 'player', 'Marigold', [29.5, 1, 2.5], 'yellow'),
];
// helper：看不见的工作人员（跳剪时把剩下的路一下子放完）
export const ALLIES = [{ id: 'helper', pos: [0.5, 1, 80.5] }];
export const TEAM_OF = Object.fromEntries([['me', 'blue'], ...MOBS.map(m => [m.id, m.team])]);

export function plan(G, A, K) {
  const { me } = G, { walk, sec, end, hits } = K;
  const S = id => A.S(id);
  const mk = G.marks;
  const cut = t => (G.cuts || (G.cuts = [])).push(t);
  // 搭路的跳剪：先实打实搭 nShow 格，切一刀，剩下的格子已经搭好（helper 在画面外一下子放完），我站到对岸
  const jumpBridge = (t, from, dir, nShow, total, tc, land, yaw) => {
    tc = Math.max(tc, t + nShow * 1.15 + 1.7);   // 蹲着搭一格大约 1.1 秒（含转身）
    me.bridge(t, dir, nShow, { hold: 'wool_blue', block: 'wool_blue', open: true });
    const rest = []; for (let i = nShow + 1; i <= total; i++) rest.push([from[0] + dir[0] * i, 0, from[1] + dir[1] * i]);
    G.helper.build(tc - 0.12, rest, 'wool_blue', { dt: 0.001, still: true });
    tp(me, tc, land, yaw);
    return tc;
  };
  const tp = (a, t, pos, yaw) => { a.teleport(t, pos, yaw); if (a === me) cut(t); };
  const kill = (t, killer, victim, final = false) => { G[victim].die(t); (G.feed || (G.feed = [])).push({ t, killer, victim, final }); };
  me.hold(0, 'sword');

  // ---------- 出生：转身看床 → 绕过床走到资源点
  const s0 = S('spawn').start;
  me.look(s0 + 0.2, { yaw: 0, pitch: -0.05 });
  me.look(sec('S01') + 0.3, { at: [0.5, 1.35, 24], w: 3, vmax: 1.7 });
  walk(sec('S04') - 0.2, [[2.6, 21.8], [2.4, 26.6], [0.9, 29.2]], { pitch: -0.12 });
  me.act(end('S04') - 0.6, 'pickup', { dur: 0.3, swing: null });
  mk.pickup = () => me.when('pickup');
  G.b3.goto(s0 + 1.0, [[2.5, 31.8]], 'walk');

  // ---------- 商店
  walk(sec('P01') - 0.6, [[-2.4, 29.4]], { pitch: -0.1 });
  me.look(sec('P01') - 0.2, { at: [B.shop[0], 2.4, B.shop[2]], w: 4, vmax: 2.0 });
  mk.shopOpen = sec('P01') + 0.25; mk.shopClose = end('P07') + 0.35;
  me.hold(mk.shopClose, 'sword_iron');
  // 队友 Kestrel：趁我们买东西，往中间搭路（9 格，从前台往北）
  G.b1.goto(sec('P02'), [[0.5, 18.5]], 'walk');
  G.b1.bridge(sec('P03'), [0, -1], 10, { hold: 'wool_blue', block: 'wool_blue' });

  // ---------- 团队升级
  walk(sec('U01') - 0.7, [[0.8, 30.2], [3.4, 29.3]], { pitch: -0.1 });
  me.look(sec('U01') - 0.3, { at: [B.upgrade[0], 2.4, B.upgrade[2]], w: 4, vmax: 2.0 });
  mk.upOpen = sec('U01') + 0.25; mk.upClose = end('U06') - 0.4;

  // ---------- 钻石岛（搭 14 格过去）→ 回家买锋利 → 中间岛拿绿宝石 → 换钻石甲
  const m0 = S('mid').start;
  tp(me, m0 + 0.05, [-0.6, 1, 18.5], Math.PI / 2);
  me.hold(m0 + 0.05, 'wool_blue');
  const mtc = jumpBridge(m0 + 0.25, [-1, 18], [-1, 0], 7, 14, sec('M02') - 0.35, [-16.4, 1, 18.5], -Math.PI / 2 - 0.2);
  walk(mtc + 0.1, [[-17.2, 18.6]], { pitch: -0.2 });
  me.hold(sec('M02') - 0.3, 'sword_iron');
  me.act(Math.max(sec('M02') + 1.2, mtc + 1.5), 'diamond', { dur: 0.3, swing: null });
  me.look(Math.max(sec('M02') + 1.4, mtc + 1.7), { at: [R.c[0], 2, R.c[1]], w: 3, vmax: 1.5 });
  // 红队的 Ash 也在往这边看（站在自家前台上）
  G.r1.goto(sec('M01'), [[-18.5, 1.5]], 'walk', { look: { at: me } });
  G.r1.goto(sec('M03'), [[-27.5, -1.5]], 'walk');
  tp(me, sec('M03') - 0.25, [3.3, 1, 29.4], Math.atan2(B.upgrade[0] - 3.3, -(B.upgrade[2] - 29.4)));
  me.look(sec('M03') - 0.2, { at: [B.upgrade[0], 2.4, B.upgrade[2]], w: 6, vmax: 2.5 });
  me.act(sec('M03') + 0.9, 'sharp', { dur: 0.3 });
  mk.sharp = () => me.when('sharp');
  // 中间岛：沿 Kestrel 搭的路过去
  tp(me, sec('M04') - 0.25, [0.5, 1, 9.0], 0);
  walk(sec('M04') - 0.15, [[0.4, 3.2]], { pitch: -0.3 });
  me.act(sec('M04') + 2.6, 'emerald', { dur: 0.3, swing: null });
  tp(me, sec('M05') - 0.25, [-2.4, 1, 29.4], -Math.PI / 2 - 0.35);
  me.look(sec('M05') - 0.2, { at: [B.shop[0], 2.4, B.shop[2]], w: 6, vmax: 2.5 });
  me.act(sec('M05') + 1.0, 'armor', { dur: 0.3 });
  mk.armor = () => me.when('armor');

  // ---------- 铺床：我和 Marlo、Sprig 一起一层一层包（我包朝外的那一面）
  const d0 = S('defend').start;
  // 站在床后面、资源点旁边（离床 7 格多），整个床罩都在画面里
  tp(me, d0 + 0.05, [1.6, 1, 31.6], Math.atan2(0.5 - 1.6, -(23.5 - 31.6)));
  me.look(d0 + 0.1, { at: [0.5, 1.4, 23.5], w: 3, vmax: 1.5 });
  me.hold(d0 + 0.05, 'end_stone');
  const builders = [me, G.b2, G.b3];
  G.b2.goto(d0 - 2, [[-4.6, 21.0]], 'walk'); G.b3.goto(d0 - 2, [[4.6, 21.0]], 'walk');
  const layerAt = [sec('D02'), A.w('D02', '防爆玻璃'), A.w('D02', '木板'), A.w('D02', '羊毛')];
  BLUE_DEF.forEach((L, i) => {
    const share = [[], [], []];
    for (const c of L.cells) share[c[2] > 24 ? 0 : c[0] > 0 ? 2 : 1].push(c);   // 我包后半边，Sprig 包右前，Marlo 包左前
    const t = layerAt[i] - 0.6, span = Math.max(1.0, (i < 3 ? layerAt[i + 1] : end('D02') + 1.2) - layerAt[i] - 0.1);
    builders.forEach((a, j) => { if (share[j].length) a.build(t, share[j], L.mat, { dt: Math.min(0.32, span / share[j].length), hold: L.mat }); });
  });
  me.hold(end('D02') + 1.0, 'sword_iron');
  tp(me, sec('D04') - 0.25, [3.3, 1, 29.4], Math.atan2(B.upgrade[0] - 3.3, -(B.upgrade[2] - 29.4)));
  me.look(sec('D04') - 0.2, { at: [B.upgrade[0], 2.4, B.upgrade[2]], w: 6, vmax: 2.5 });
  me.act(sec('D04') + 1.2, 'trap', { dur: 0.3 });
  mk.trap = () => me.when('trap');

  // 红队早就把床包了三层（我们不在的时候）
  RED_DEF.forEach((L, i) => G.r2.build(S('upgrade').start + i * 3, L.cells, L.mat, { dt: 0.08, hold: L.mat, still: true }));

  // ---------- 冲家：钻石岛往北搭 13 格到红队前台 → 剪羊毛、劈木板、挖末地石 → 拆床
  const r0 = S('raid').start;
  tp(me, r0 + 0.05, [-17.5, 1, 15.6], Math.PI);
  me.hold(r0 + 0.05, 'wool_blue');
  jumpBridge(r0 + 0.25, [-18, 15], [0, -1], 6, 13, sec('R02') + 1.2, [-17.6, 1, 1.2], -0.35);
  walk(sec('R03') - 1.6, [[-18.6, 0.5], [-19.25, 0.5]], { pitch: -0.15 });
  const bedRow = (x) => [x, 1, 0];
  me.hold(sec('R03') - 0.2, 'shears'); me.mine(sec('R03'), bedRow(-21), { dur: 0.45 });
  me.hold(A.w('R03', '斧子') - 0.3, 'axe'); me.mine(A.w('R03', '斧子'), bedRow(-22), { dur: 0.7 });
  // 不往洞里走（一格宽的羊毛隧道里镜头全是红墙）：站在外面就够得着（末地石 3.2 格、床 4.2 格）
  me.hold(sec('R04') + 0.4, 'pickaxe'); me.mine(sec('R04') + 0.5, bedRow(-23), { dur: 1.3 });
  me.mine(sec('R05') - 0.6, R.bed[1], { dur: 0.25, bed: 'red' });
  mk.bedBreak = () => G.sim.events.find(e => e.kind === 'break' && e.x === R.bed[1][0] && e.z === R.bed[1][2])?.t ?? Infinity;
  mk.replay0 = () => sec('R06') - 0.3; mk.replay1 = end('R06') + 1.4;

  // ---------- 被反打：Ash、Bramble 从红队前台那边冲过来，把我打下虚空 → 床在，几秒后复活
  const c0 = S('counter').start;
  me.hold(c0, 'sword_iron');
  walk(c0 + 0.1, [[-19.0, 0.5], [-17.5, 2.6], [-17.5, 4.0]], { pitch: -0.05, look: { at: G.r1, w: 4, vmax: 2.2 } });
  tp(G.r1, sec('R05'), [-25.5, 1, 3.5]); tp(G.r2, sec('R05'), [-26.5, 1, -2.5]);
  G.r1.chase(c0 + 0.2, me, { dist: 1.6, gait: 'sprint', strafe: 0.1, until: sec('C02') + 1.2 });
  G.r2.chase(c0 + 0.5, me, { dist: 1.9, gait: 'sprint', strafe: 0.1, until: sec('C02') + 1.2 });
  const hitA = sec('C02') - 0.2, hitB = hitA + 0.55;
  G.r1.swing(hitA - 0.05, 'attack'); me.hurtBy(hitA, G.r1, { power: 6.5, up: 4.5 }); hits.push([hitA, 'r1', 'me', 4]);
  G.r2.swing(hitB - 0.05, 'attack'); me.hurtBy(hitB, G.r2, { power: 9.0, up: 5.0 }); hits.push([hitB, 'r2', 'me', 4]);
  mk.fall = hitB + 0.25;
  mk.died = hitB + 1.3;
  G.offcam = [[mk.died, mk.respawn0 = sec('C03') + 2.6]];   // 死了以后是旁观镜头（画面那边做），不算第一人称 (G.feed || (G.feed = [])).push({ t: mk.died, killer: 'r2', victim: 'me', void: true });
  mk.respawn = sec('C03') + 2.6;
  tp(me, mk.respawn, [0.5, 1, 30.2], 0);
  me.look(mk.respawn + 0.05, { yaw: 0, pitch: -0.55, w: 3, vmax: 1.2 });
  me.look(sec('C04') + 1.2, { yaw: 0, pitch: -0.05, w: 3, vmax: 1.2 });
  // Kestrel、Sprig 去红队岛收拾 Ash、Bramble（画面外；击杀消息）
  kill(end('C04') + 0.4, 'b1', 'r1', true);
  kill(sec('F01') + 0.8, 'b3', 'r2', true);
  kill(sec('F01') + 2.2, 'b1', 'r3', true);

  // ---------- 最终击杀：Dusk 沿我们的路冲到蓝队前台 → 三刀
  const f0 = S('final').start;
  tp(me, f0 + 0.05, [0.2, 1, 18.0], -Math.PI / 2 + 0.3);
  tp(G.r4, f0 + 0.05, [-12.5, 1, 18.5], Math.PI / 2);
  me.look(f0 + 0.2, { at: G.r4, w: 3, vmax: 1.6 });
  const ft = sec('F03') + 0.05;
  G.r4.chase(sec('F02') - 0.4, me, { dist: 1.7, gait: 'sprint', strafe: 0.1 });
  me.look(ft - 0.6, { at: G.r4, w: 5, vmax: 2.6 });
  me.chase(ft - 0.3, G.r4, { dist: 2.2, strafe: 0.12, gait: 'walk' });
  const dts = [0, 0.48, 0.96];
  dts.forEach((dt, i) => { const t = ft + dt; me.swing(t - 0.05, 'attack'); G.r4.hurtBy(t, me, { power: 6.0, up: 5.0 }); hits.push([t, 'me', 'r4', 7]); void i; });
  G.r4.swing(ft + 0.25, 'attack'); me.hurtBy(ft + 0.3, G.r4, { power: 2.6, up: 3.2 }); hits.push([ft + 0.3, 'r4', 'me', 2]);
  kill(ft + 0.98, 'me', 'r4', true); mk.finalKill = ft + 0.98;
  walk(ft + 1.6, [[0.5, 17.6]], { pitch: -0.05 });
  // 绿队、黄队：刚才已经被别的队打光了
  ['g1', 'g2', 'y1', 'y2'].forEach((id, i) => kill(sec('F04') + 0.2 + i * 0.45, i < 2 ? 'y1' : 'b2', id, true));
  mk.win = sec('F05') + 0.6;
  mk.clear = A.S('victory').end - 1.5;
}

export const build = (Sim, duration, A) => buildLevel(Sim, { CELLS, START, START_YAW, MOBS, ALLIES, plan }, duration, A);
