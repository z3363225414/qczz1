// EP08 v4 精装重制版一整局对局编排：
//   出生 → 商店 → 升级 → 钻石岛 + 中岛对刀抢绿宝石（换钻石甲 + 末影珍珠）
//   → 四层铺床 + 挖掘疲劳陷阱实战反杀红队偷家手
//   → 冲红队：火球炸桥掀飞守桥手 + 空投闪烁 TNT 炸破防线 + 破末地石拆床 + 360° 慢镜回放
//   → 被夹击打落虚空 + 床在复活
//   → 末影珍珠绕后贴脸三刀暴击最终击杀 → 胜利烟花结算。
import { build as buildLevel } from './lib.js';
import { makeBedwarsMap, defenseLayers } from '../bwmap.js';

export const SCENE = 'victory';
export const T0 = 'spawn';
const M = makeBedwarsMap();
export const MAP = M;
export const CELLS = M.CELLS;
const B = M.TEAMS.blue, R = M.TEAMS.red;
const solidMap = (x, y, z) => CELLS.has(`${x},${y},${z}`);
export const BLUE_DEF = defenseLayers(B.bed, ['end_stone', 'glass', 'planks', 'wool_blue'], solidMap);
export const RED_DEF = defenseLayers(R.bed, ['end_stone', 'planks', 'wool_red'], solidMap);

export const START = [0.5, 1, 19.5];
export const START_YAW = 0;
const OFF = new Set(['g2', 'y1', 'y2']);
const P = (id, kind, name, pos, team, o = {}) => ({ id, kind, name, pos, hp: 20, team, noOrbs: true, offscreen: OFF.has(id), ...o });
export const MOBS = [
  P('b1', 'player', 'Kestrel', [-2.5, 1, 25.5], 'blue'),
  P('b2', 'player', 'Marlo', [4.5, 1, 25.5], 'blue'),
  P('b3', 'player', 'Sprig', [1.5, 1, 30.0], 'blue'),
  P('r1', 'player', 'Ash', [-28.5, 1, 2.5], 'red'),
  P('r2', 'player', 'Bramble', [-30.5, 1, -1.5], 'red'),
  P('r3', 'player', 'Cinder', [-27.5, 1, -3.5], 'red'),
  P('r4', 'player', 'Dusk', [-31.5, 1, 1.5], 'red'),
  P('g1', 'player', 'Thistle', [0.5, 1, -27.5], 'green'),
  P('g2', 'player', 'Yarrow', [2.5, 1, -29.5], 'green'),
  P('y1', 'player', 'Saffron', [27.5, 1, 0.5], 'yellow'),
  P('y2', 'player', 'Marigold', [29.5, 1, 2.5], 'yellow'),
];
export const ALLIES = [{ id: 'helper', pos: [0.5, 1, 80.5] }];
export const TEAM_OF = Object.fromEntries([['me', 'blue'], ...MOBS.map(m => [m.id, m.team])]);

export function plan(G, A, K) {
  const { me } = G, { walk, sec, end, hits } = K;
  const S = id => A.S(id);
  const mk = G.marks;
  const fx = G.fxPos = {};
  const cut = t => (G.cuts || (G.cuts = [])).push(t);
  const tp = (a, t, pos, yaw) => { a.teleport(t, pos, yaw); if (a === me) cut(t); };
  const jumpBridge = (t, from, dir, nShow, total, tc, land, yaw) => {
    tc = Math.max(tc, t + nShow * 1.15 + 1.6);
    me.bridge(t, dir, nShow, { hold: 'wool_blue', block: 'wool_blue', open: true });
    const rest = [];
    for (let i = nShow + 1; i <= total; i++) rest.push([from[0] + dir[0] * i, 0, from[1] + dir[1] * i]);
    G.helper.build(tc - 0.12, rest, 'wool_blue', { dt: 0.001, still: true });
    tp(me, tc, land, yaw);
    return tc;
  };
  const kill = (t, killer, victim, final = false, isVoid = false) => {
    if (!(G[victim].deadAt < t)) G[victim].die(t);
    (G.feed || (G.feed = [])).push({ t, killer, victim, final, void: isVoid });
  };
  me.hold(0, 'sword');

  // ---------- 1. 出生：转身看床 → 走向发光锻炉捡铁金
  const s0 = S('spawn').start;
  me.look(s0 + 0.2, { yaw: 0, pitch: -0.05 });
  me.look(sec('S01') + 0.3, { at: [0.5, 1.35, 24], w: 3, vmax: 1.7 });
  walk(sec('S04') - 0.2, [[2.6, 21.8], [2.4, 26.6], [0.9, 29.2]], { pitch: -0.12 });
  me.act(end('S04') - 0.6, 'pickup', { dur: 0.3, swing: null });
  mk.pickup = () => me.when('pickup');
  G.b3.goto(s0 + 1.0, [[2.2, 31.2]], 'walk');

  // ---------- 2. 商店（节奏紧凑，仅 4 句直击核心道具与火球/TNT）
  walk(sec('P01') - 0.5, [[-2.4, 29.4]], { pitch: -0.08 });
  me.look(sec('P01') - 0.2, { at: [B.shop[0], 2.4, B.shop[2]], w: 4, vmax: 2.0 });
  mk.shopOpen = sec('P01') + 0.25;
  mk.shopClose = end('P07') + 0.25;
  me.hold(mk.shopClose, 'sword_iron');
  // 队友 Kestrel 趁我们买装备往中央圣殿岛搭桥（10 格）
  G.b1.goto(sec('P01') + 0.5, [[0.5, 18.5]], 'walk');
  G.b1.bridge(sec('P04'), [0, -1], 10, { hold: 'wool_blue', block: 'wool_blue' });
  G.b1.goto(sec('U01') + 0.5, [[0.5, 4.5], [-4.2, 1.5]], 'walk');
  // 绿队早已搭好北桥到中岛
  G.helper.build(S('spawn').start, Array.from({ length: 10 }, (_, i) => [0, 0, -17 + i]), 'wool_green', { dt: 0.001, still: true });

  // ---------- 3. 团队升级
  walk(sec('U01') - 0.5, [[0.8, 30.2], [3.4, 29.3]], { pitch: -0.08 });
  me.look(sec('U01') - 0.2, { at: [B.upgrade[0], 2.4, B.upgrade[2]], w: 4, vmax: 2.0 });
  mk.upOpen = sec('U01') + 0.25;
  mk.upClose = end('U05') - 0.2;

  // ---------- 4. 钻石岛 + 锋利 + 中央圣殿岛高燃三刀拼杀抢绿宝石 + 钻石甲 & 末影珍珠
  const m0 = S('mid').start;
  tp(me, m0 + 0.05, [-0.6, 1, 18.5], Math.PI / 2);
  me.hold(m0 + 0.05, 'wool_blue');
  const mtc = jumpBridge(m0 + 0.25, [-1, 18], [-1, 0], 4, 14, sec('M02') - 0.2, [-16.4, 1, 18.5], -Math.PI / 2 - 0.2);
  walk(mtc + 0.1, [[-17.2, 18.6]], { pitch: -0.18 });
  me.hold(sec('M02') - 0.2, 'sword_iron');
  me.act(Math.max(sec('M02') + 1.0, mtc + 1.2), 'diamond', { dur: 0.3, swing: null });
  me.look(Math.max(sec('M02') + 1.2, mtc + 1.4), { at: [R.c[0], 2, R.c[1]], w: 3, vmax: 1.5 });
  G.r1.goto(sec('M01'), [[-18.5, 1.5]], 'walk', { look: { at: me } });
  G.r1.goto(sec('M03'), [[-27.5, -1.5]], 'walk');

  // 回家买锋利
  tp(me, sec('M03') - 0.2, [3.3, 1, 29.4], Math.atan2(B.upgrade[0] - 3.3, -(B.upgrade[2] - 29.4)));
  me.look(sec('M03') - 0.15, { at: [B.upgrade[0], 2.4, B.upgrade[2]], w: 5.5, vmax: 2.3 });
  me.act(sec('M03') + 0.75, 'sharp', { dur: 0.3 });
  mk.sharp = () => me.when('sharp');

  // 中岛高燃对刀（M04 登岛 → M04B 三刀暴击斩杀绿队 Thistle 收绿宝石）
  tp(me, sec('M04') - 0.2, [0.5, 1, 9.0], 0);
  walk(sec('M04') - 0.1, [[0.5, 4.2]], { pitch: -0.12 });
  const g1 = G.g1, gf = sec('M04B') + 0.75;
  g1.goto(sec('M04') - 2.0, [[0.5, -17.5], [0.5, -6.5]], 'sprint', { look: { path: -0.05 } });
  g1.chase(gf - 1.5, me, { dist: 1.85, gait: 'sprint', strafe: 0 });
  me.look(gf - 1.2, { at: g1, w: 4.5, vmax: 2.4 });
  me.chase(gf - 0.35, g1, { dist: 2.2, strafe: 0, gait: 'walk' });
  [[gf - 0.32, 3], [gf + 0.44, 2]].forEach(([t, dmg]) => {
    g1.swing(t - 0.05, 'attack');
    me.hurtBy(t, g1, { power: 2.8, up: 3.2 });
    hits.push([t, 'g1', 'me', dmg]);
  });
  [[0, 8], [0.48, 8], [0.96, 10]].forEach(([dt, dmg]) => {
    const t = gf + dt;
    me.swing(t - 0.05, 'attack');
    g1.hurtBy(t, me, { power: 6.8, up: 5.2 });
    hits.push([t, 'me', 'g1', dmg]);
  });
  kill(gf + 0.98, 'me', 'g1', false);
  mk.midKill = gf + 0.98;
  me.act(gf + 1.65, 'emerald', { dur: 0.3, swing: null });

  // 回家换钻石甲 + 末影珍珠（M05 + M05B）
  tp(me, sec('M05') - 0.2, [-2.4, 1, 29.4], -Math.PI / 2 - 0.35);
  me.look(sec('M05') - 0.15, { at: [B.shop[0], 2.4, B.shop[2]], w: 5.5, vmax: 2.3 });
  me.act(sec('M05') + 0.85, 'armor', { dur: 0.3 });
  mk.armor = () => me.when('armor');
  me.hold(sec('M05B') + 0.9, 'ender_pearl');
  me.act(sec('M05B') + 1.1, 'buyPearl', { dur: 0.3 });
  mk.buyPearl = () => me.when('buyPearl');

  // ---------- 5. 四层铺床 + 挖掘疲劳陷阱实战反杀红队偷家手 Cinder（高光 #2）
  const d0 = S('defend').start;
  tp(me, d0 + 0.05, [1.6, 1, 31.4], Math.atan2(0.5 - 1.6, -(23.5 - 31.4)));
  me.look(d0 + 0.1, { at: [0.5, 1.4, 23.5], w: 3, vmax: 1.5 });
  me.hold(d0 + 0.05, 'end_stone');
  const builders = [me, G.b2, G.b3];
  G.b2.goto(d0 - 2, [[-4.6, 21.0]], 'walk');
  G.b3.goto(d0 - 2, [[4.6, 21.0]], 'walk');
  const layerAt = [sec('D02'), A.w('D02', '防爆玻璃'), A.w('D02', '木板'), A.w('D02', '羊毛')];
  BLUE_DEF.forEach((L, i) => {
    const share = [[], [], []];
    for (const c of L.cells) share[c[2] > 24 ? 0 : c[0] > 0 ? 2 : 1].push(c);
    const t = layerAt[i] - 0.55, span = Math.max(0.95, (i < 3 ? layerAt[i + 1] : end('D02') + 0.9) - layerAt[i] - 0.1);
    builders.forEach((a, j) => { if (share[j].length) a.build(t, share[j], L.mat, { dt: Math.min(0.3, span / share[j].length), hold: L.mat }); });
  });
  me.hold(end('D02') + 0.8, 'sword_iron');

  // 挂上挖掘疲劳陷阱（自然走位到升级村民前，无原地瞬移跳变）
  walk(sec('D04') - 0.85, [[3.3, 29.4]], { pitch: -0.05 });
  me.look(sec('D04') - 0.25, { at: [B.upgrade[0], 2.4, B.upgrade[2]], w: 4.0, vmax: 1.9 });
  me.act(sec('D04') + 1.0, 'trap', { dur: 0.3 });
  mk.trap = () => me.when('trap');

  // 实战触发陷阱！红队偷家手 Cinder (r3) 从中桥冲上蓝队门前 → 警报触发 + 贴身两刀横扫收掉！
  const tTrap0 = sec('D05') - 0.15;
  tp(me, tTrap0, [1.5, 1, 20.6], 0.18);
  tp(G.r3, tTrap0 - 0.5, [0.5, 1, 13.5], Math.PI);
  G.r3.goto(tTrap0, [[0.5, 18.8]], 'sprint', { look: { at: [0.5, 1.4, 23.5] } });
  mk.trapTrigger = sec('D05') + 1.1;
  me.look(tTrap0 + 0.1, { at: G.r3, w: 4.5, vmax: 2.2 });
  // 踩中挖掘疲劳陷阱后 Cinder 步履变慢，我在 D06 两刀干脆利落收掉他！
  const tk0 = sec('D06') + 0.95;
  me.chase(tk0 - 0.5, G.r3, { dist: 2.1, strafe: 0, gait: 'walk' });
  [[0, 10], [0.52, 12]].forEach(([dt, dmg]) => {
    const t = tk0 + dt;
    me.swing(t - 0.05, 'attack');
    G.r3.hurtBy(t, me, { power: 7.2, up: 5.2 });
    hits.push([t, 'me', 'r3', dmg]);
  });
  kill(tk0 + 0.55, 'me', 'r3', false);
  mk.trapKill = tk0 + 0.55;

  // 红队提前把床包好三层（末地石 + 木板 + 羊毛，还没来得及铺防爆玻璃）
  RED_DEF.forEach((L, i) => G.r2.build(S('upgrade').start + i * 2.5, L.cells, L.mat, { dt: 0.06, hold: L.mat, still: true }));

  // ---------- 6. 冲红队高光连击：搭桥 → 火球炸桥掀飞 Ash → 空投闪烁 TNT 轰破红床防御 → 镐破末地石拆床 + 慢镜回放！
  const r0 = S('raid').start;
  tp(me, r0 + 0.05, [-17.5, 1, 15.6], Math.PI);
  me.hold(r0 + 0.05, 'wool_blue');
  // 先搭 4 格，干净跳剪到桥前段 [-17.5, 1, 8.2] 迎战冲桥的红队守桥手 Ash (r1)
  jumpBridge(r0 + 0.25, [-18, 15], [0, -1], 4, 13, sec('R02B') - 0.25, [-17.5, 1, 8.2], 0);
  me.hold(sec('R02B') - 0.2, 'sword_iron');
  // Ash 从红队门台沿着我们搭的羊毛桥杀过来！
  tp(G.r1, sec('R02B') - 0.3, [-17.5, 1, 1.5], Math.PI);
  G.r1.goto(sec('R02B'), [[-17.5, 4.6]], 'sprint', { look: { at: me } });
  me.look(sec('R02B') + 0.1, { at: G.r1, w: 4.0, vmax: 2.0 });
  // R02C：切出火球正手轰过去！
  const fbThrow = sec('R02C') + 0.65, fbDur = 0.42, fbBoom = fbThrow + fbDur;
  me.hold(sec('R02C') - 0.1, 'fireball');
  me.swing(fbThrow - 0.04, 'use');
  mk.fbThrow = fbThrow;
  mk.fbDur = fbDur;
  mk.fbBoom = fbBoom;
  fx.fbFrom = [-17.5, 2.35, 7.6];
  fx.fbTo = [-17.5, 1.45, 4.6];
  // 火球命中把桥面炸断一格并把 Ash 斜向掀进虚空！
  const fbSide = { get x() { return G.r1.x + 1.8; }, get z() { return G.r1.z + 1.0; } };
  G.r1.hurtBy(fbBoom, fbSide, { power: 11.5, up: 6.5 });
  G.helper.mine(fbBoom, [-18, 0, 4], { dur: 0.01 });
  kill(fbBoom + 0.85, 'me', 'r1', false, true);
  mk.fbKill = fbBoom + 0.85;

  // R03B + R03C：跳剪到红队床前高地，空投闪烁 TNT 直接轰开外层羊毛与木板！
  tp(me, sec('R03B') - 0.2, [-18.9, 1, 1.6], Math.PI / 2 - 0.28);
  me.hold(sec('R03B') - 0.15, 'tnt');
  me.look(sec('R03B') - 0.1, { at: [-22.2, 2.0, 0.5], w: 4.0, vmax: 2.0 });
  const tntDrop = sec('R03B') + 1.35, tntLand = tntDrop + 0.42, tntBoom = sec('R03C') + 0.35;
  me.swing(tntDrop - 0.04, 'use');
  mk.tntDrop = tntDrop;
  mk.tntLand = tntLand;
  mk.tntBoom = tntBoom;
  fx.tntFrom = [-19.3, 4.2, 1.2];
  fx.tntAt = [-20.5, 2.55, 0.5];
  // 真实体素破坏：TNT 引爆瞬间炸飞红床外层前侧羊毛与木板，直接暴露末地石！
  const blastCells = [
    [-21, 1, 0], [-22, 2, 0], [-21, 1, 1], [-21, 1, -1],
    [-22, 1, 0], [-23, 2, 0], [-22, 1, 1], [-22, 1, -1],
  ];
  blastCells.forEach((c, idx) => G.helper.mine(tntBoom + idx * 0.004, c, { dur: 0.01 }));

  // R04 + R05：切镐子破掉最后一层末地石 → 一举砸碎红队的床！
  walk(sec('R04') - 0.3, [[-19.25, 0.5]], { pitch: -0.15 });
  me.hold(sec('R04') - 0.1, 'pickaxe');
  me.mine(sec('R04') + 0.2, [-23, 1, 0], { dur: 1.15 });
  me.mine(sec('R05') - 0.75, R.bed[1], { dur: 0.55, bed: 'red' });
  mk.bedBreak = () => G.sim.events.find(e => e.kind === 'break' && e.x === R.bed[1][0] && e.z === R.bed[1][2])?.t ?? Infinity;
  mk.replay0 = () => sec('R06') - 0.25;
  mk.replay1 = () => end('R06') + 0.9;

  // ---------- 7. 被反打：红队残部夹击打落虚空 → 床在复活（装备保留）
  const c0 = S('counter').start;
  me.hold(c0, 'sword_iron');
  // 先把桥面被火球炸断的那格偷偷补回方便红队追击过来（或者从北侧追）
  G.helper.build(c0 - 0.1, [[-18, 0, 4]], 'wool_blue', { dt: 0.001, still: true });
  walk(c0 + 0.1, [[-19.0, 0.5], [-17.5, 2.6], [-17.5, 4.0]], { pitch: -0.05, look: { at: G.r2, w: 4, vmax: 2.2 } });
  tp(G.r2, sec('R05'), [-20.5, 1, 3.5]);
  tp(G.r4, sec('R05'), [-20.5, 1, -3.5]);
  G.r2.goto(c0 + 0.1, [[-19.6, 1.4], [-17.6, 0.5]], 'sprint', { look: { at: me } });
  G.r4.goto(c0 + 0.3, [[-19.6, -0.4], [-17.6, 0.6]], 'sprint', { look: { at: me } });
  G.r2.chase(c0 + 0.3, me, { dist: 1.7, gait: 'sprint', strafe: 0, until: sec('C02') + 1.2 });
  G.r4.chase(c0 + 0.55, me, { dist: 1.9, gait: 'sprint', strafe: 0, until: sec('C02') + 1.2 });
  const hitA = sec('C02') - 0.2, hitB = hitA + 0.55, h0 = hitA - 0.72;
  G.r2.swing(h0 - 0.05, 'attack'); me.hurtBy(h0, G.r2, { power: 2.8, up: 3.2 }); hits.push([h0, 'r2', 'me', 3]);
  me.swing(h0 + 0.3, 'attack'); G.r2.hurtBy(h0 + 0.35, me, { power: 4.5, up: 4.2 }); hits.push([h0 + 0.35, 'me', 'r2', 8]);
  G.r2.swing(hitA - 0.05, 'attack'); me.hurtBy(hitA, G.r2, { power: 6.5, up: 4.5 }); hits.push([hitA, 'r2', 'me', 4]);
  const r4Side = { get x() { return G.r4.x - 1.6; }, get z() { return G.r4.z; } };
  G.r4.swing(hitB - 0.05, 'attack'); me.hurtBy(hitB, r4Side, { power: 9.2, up: 5.0 }); hits.push([hitB, 'r4', 'me', 4]);
  mk.fall = hitB + 0.25;
  mk.died = hitB + 1.25;
  mk.respawn = sec('C03') + 2.4;
  G.offcam = [[mk.died, mk.respawn]];
  (G.feed || (G.feed = [])).push({ t: mk.died, killer: 'r4', victim: 'me', void: true });
  tp(me, mk.respawn, [0.5, 1, 30.2], 0);
  me.look(mk.respawn + 0.05, { yaw: 0, pitch: -0.5, w: 3, vmax: 1.2 });
  me.look(sec('C04') + 1.0, { yaw: 0, pitch: -0.05, w: 3, vmax: 1.2 });
  // 队友清理其余红队成员（最终击杀广播）
  kill(end('C04') + 0.3, 'b1', 'r1', true);
  kill(sec('F01') + 0.7, 'b3', 'r2', true);
  kill(sec('F01') + 1.8, 'b1', 'r3', true);

  // ---------- 8. 终局高光：末影珍珠绕后贴脸 + 三刀满暴击最终击杀！
  const f0 = S('final').start;
  tp(me, f0 + 0.05, [-0.8, 1, 18.0], Math.PI / 2 - 0.12);
  tp(G.r4, f0 + 0.05, [-12.5, 1, 18.5], Math.PI / 2);
  me.look(f0 + 0.2, { at: G.r4, w: 3.5, vmax: 1.8 });
  G.r4.goto(sec('F01B') - 0.2, [[-7.2, 18.5]], 'sprint', { look: { at: me } });

  // F01B：掏出末影珍珠甩向侧翼桥头 [-4.2, 1, 18.5]（门拱前开阔视野，无遮挡）！
  const pThrow = sec('F01B') + 2.4, pDur = 0.78, pLand = pThrow + pDur;
  me.hold(sec('F01B') + 0.6, 'ender_pearl');
  me.swing(pThrow - 0.04, 'use');
  mk.pearlThrow = pThrow;
  mk.pearlDur = pDur;
  mk.pearlLand = pLand;
  fx.pearlFrom = [-1.1, 2.35, 18.0];
  fx.pearlTo = [-4.2, 1.25, 18.5];

  // F02B：紫光瞬移绕后贴脸！切铁剑迎战 Dusk 并抢先手三刀满暴击终结！
  tp(me, pLand, [-4.2, 1, 18.5], Math.PI / 2);
  me.hold(pLand + 0.08, 'sword_iron');
  const ft = sec('F03') + 0.05;
  G.r4.chase(pLand + 0.45, me, { dist: 1.85, gait: 'sprint', strafe: 0 });
  me.look(pLand + 0.1, { at: G.r4, w: 4.8, vmax: 2.4 });
  me.chase(ft - 0.35, G.r4, { dist: 2.15, strafe: 0, gait: 'walk' });
  [[ft - 0.35, 3], [ft + 0.32, 2]].forEach(([t, dmg]) => {
    G.r4.swing(t - 0.05, 'attack');
    me.hurtBy(t, G.r4, { power: 2.5, up: 3.0 });
    hits.push([t, 'r4', 'me', dmg]);
  });
  [[0, 8], [0.46, 8], [0.92, 12]].forEach(([dt, dmg]) => {
    const t = ft + dt;
    me.swing(t - 0.05, 'attack');
    G.r4.hurtBy(t, me, { power: 6.8, up: 5.4 });
    hits.push([t, 'me', 'r4', dmg]);
  });
  kill(ft + 0.94, 'me', 'r4', true);
  mk.finalKill = ft + 0.94;
  walk(ft + 1.5, [[0.5, 18.2]], { pitch: -0.05 });

  // 绿队与黄队已被队友清光
  ['g1', 'g2', 'y1', 'y2'].forEach((id, i) => kill(sec('F04') + 0.2 + i * 0.45, i < 2 ? 'y1' : 'b2', id, true));
  mk.win = sec('F05') + 0.5;
  mk.clear = A.S('victory').end - 1.5;
}

export const build = (Sim, duration, A) => buildLevel(Sim, { CELLS, START, START_YAW, MOBS, ALLIES, plan }, duration, A);
