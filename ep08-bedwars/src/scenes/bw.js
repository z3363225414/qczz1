// EP08 v4 精装重制版全片场景：
//   晨曦大厅 → 荣耀晨岛建筑群飞越 → 出生 → 精炼商店/升级 → 钻石岛+中岛激战 → 铺床+挖掘疲劳陷阱反杀
//   → 冲家（火球炸桥 + TNT 空中炸床 + 破末地石拆床 + 360° 慢镜回放）→ 被反打复活
//   → 末影珍珠绕后终结（最终击杀）→ 晚霞烟花胜利结算。
import * as THREE from 'three';
import { W, H, clamp, env, prog, L, SCENE, wordTime, E } from '../util.js';
import { makePlayer, makeBed, makeMerchant, makeVillager, makeItem, TEAM } from '../entities.js';
import { itemMesh, blockMesh } from '../voxel.js';
import * as O from '../overlay.js';
import * as HUD from '../hud.js';
import * as F from '../fx.js';
import { sample, heldAt } from '../motion.js';
import { mixPreset } from '../world.js';
import * as LB from '../levels/lobby.js';
import * as MT from '../levels/match.js';
import { levelWorld, levelSim, playFrame, placedBlocks, blurSamples, once, poseAgent, project, spline, flash } from './kit.js';
import { makeCloudSea, makeDebrisBurst, makeFireballFx, makeTntFx, makeEnderPearlFx, makeTrapFx } from '../bwfx.js';

const ls = id => L(id).start, le = id => L(id).end, w = wordTime;
const S0 = id => SCENE[id].start, S1 = id => SCENE[id].end;
const lobbySim = () => levelSim(LB), sim = () => levelSim(MT);
const TCSS = { red: '#ff5555', blue: '#5599ff', green: '#55ff55', yellow: '#ffff55' };
const TNAME = { red: '红队', blue: '蓝队', green: '绿队', yellow: '黄队' };
const NAME = id => (id === 'me' ? '我' : MT.MOBS.find(m => m.id === id).name);
const TEAM_OF = MT.TEAM_OF;
const yawTo = (x, z, px, pz) => Math.atan2(px - x, -(pz - z));
const sea = (S, y = -28) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ color: '#386a9a' })); m.rotation.x = -Math.PI / 2; m.position.y = y; S.st.add(m); };

function placeBed(st, team, foot, head) {
  const bed = makeBed(team), b = bed.group, dx = foot[0] - head[0], dz = foot[2] - head[2];
  b.rotation.y = Math.atan2(-dz, dx);
  b.position.set((foot[0] + head[0]) / 2 + 0.5, foot[1], (foot[2] + head[2]) / 2 + 0.5);
  b.userData.bed = bed;
  st.add(b);
  return b;
}

const blockItem = c => () => { const g = new THREE.Group(), b = blockMesh(c, 0.36); b.rotation.set(0.5, 0.7, 0); g.add(b); g.userData.block = true; return g; };
const orbItem = pal => { const g = itemMesh('orb', pal, 0.62); g.userData.orb = true; return g; };
const HAND_ITEMS = () => ({
  sword: itemMesh('sword', 'sword_wood', 0.62),
  sword_iron: itemMesh('sword', 'sword_iron', 0.64),
  sword_diamond: itemMesh('sword', 'sword_diamond', 0.64),
  pickaxe: itemMesh('pickaxe', 'pickaxe_iron', 0.62),
  axe: itemMesh('axe', 'axe_iron', 0.62),
  shears: itemMesh('shears', 'shears', 0.52),
  fireball: orbItem('fireball'),
  ender_pearl: orbItem('ender_pearl'),
  tnt: blockItem('tnt')(),
  wool_blue: blockItem('wool_blue')(),
  end_stone: blockItem('end_stone')(),
  glass: blockItem('glass')(),
  planks: blockItem('planks')(),
});
const BAR = [
  ['sword', 'sprite:sword:sword_wood'],
  ['wool_blue', 'tile:wool_blue'],
  ['pickaxe', 'sprite:pickaxe:pickaxe_iron'],
  ['axe', 'sprite:axe:axe_iron'],
  ['fireball', 'sprite:orb:fireball'],
  ['tnt', 'tile:tnt'],
  ['ender_pearl', 'sprite:orb:ender_pearl'],
  ['end_stone', 'tile:end_stone'],
  ['glass', 'tile:glass'],
];

// ===================================================================== 资源计数器
function inventory(t, mk) {
  const k = [
    [-Infinity, 0, 0, 0, 0],
    [mk.pickup, 48, 12, 0, 0],
    [mk.shopClose, 24, 8, 0, 0],
    [S0('mid') + 11, 24, 8, 9, 0],
    [mk.sharp, 24, 8, 1, 0],
    [mk.midKill + 0.5, 24, 8, 1, 10],
    [mk.armor, 24, 8, 1, 4],
    [mk.buyPearl, 24, 8, 1, 0],
    [mk.trap, 0, 8, 0, 0],
    [mk.tntDrop, 0, 0, 0, 0],
  ];
  let cur = k[0], at = -Infinity;
  for (const e of k) if (t >= e[0]) { cur = e; at = e[0]; }
  return { iron: cur[1], gold: cur[2], dia: cur[3], em: cur[4], at };
}
function resources(g, t, mk, a = 1) {
  const v = inventory(t, mk), pop = 1 + 0.25 * Math.max(0, 1 - (t - v.at) / 0.35);
  const items = [['ingot', 'ingot_iron', v.iron, '#e8e8ec'], ['ingot', 'ingot_gold', v.gold, '#ffd84a'], ['gem', 'gem_diamond', v.dia, '#5fe8de'], ['gem', 'gem_emerald', v.em, '#2fd36a']];
  g.save(); g.globalAlpha = a;
  items.forEach(([shape, pal, n, col], i) => {
    const x = 40 + i * 130, y = 40;
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, y, 116, 54);
    O.pixelIcon(g, `sprite:${shape}:${pal}`, x + 28, y + 27, 40 * (n > 0 ? pop : 1));
    HUD.mcText(g, String(n), x + 100, y + 39, { size: 30, color: n ? col : '#888888', align: 'right' });
  });
  g.restore();
}

function teamState(t, G, team) {
  const mk = G.marks, ids = MT.MOBS.filter(m => m.team === team).map(m => m.id).concat(team === 'blue' ? ['me'] : []);
  const bedGone = team === 'red' ? t >= mk.bedBreak : team === 'blue' ? false : t >= S0('counter') + 3.5;
  if (!bedGone) return 'yes';
  const alive = ids.filter(id => id === 'me' || !G.feed.some(f => f.victim === id && f.final && f.t <= t)).length;
  return alive ? alive : 'no';
}
function board(g, t, G, a = 1) {
  const teams = ['red', 'blue', 'green', 'yellow'].map(tm => ({ name: TNAME[tm] + (tm === 'blue' ? '（我们）' : ''), color: TCSS[tm], state: teamState(t, G, tm) }));
  const fk = G.feed.filter(f => f.killer === 'me' && f.t <= t && f.final).length;
  HUD.scoreboard(g, '起床战争', teams, [['最终击杀：', fk], ['拆床：', t >= G.marks.bedBreak ? 1 : 0]], { alpha: a });
}
function feed(G) {
  return once('bw:feed', () => {
    const out = G.feed.map(f => ({
      t: f.t,
      parts: f.void
        ? [[NAME(f.victim), TCSS[TEAM_OF[f.victim]]], [' 被 ', '#aaaaaa'], [NAME(f.killer), TCSS[TEAM_OF[f.killer]]], [' 轰进了虚空。', '#aaaaaa']]
        : [[NAME(f.victim), TCSS[TEAM_OF[f.victim]]], [' 被 ', '#aaaaaa'], [NAME(f.killer), TCSS[TEAM_OF[f.killer]]], [' 击杀了。', '#aaaaaa'], ...(f.final ? [[' 最终击杀！', '#55ffff']] : [])],
    }));
    out.push({ t: G.marks.trapTrigger, life: 5, parts: [['陷阱警报 > ', '#ff5577'], ['红队 Cinder', '#ff5555'], [' 触发了挖掘疲劳陷阱！', '#ffdd88']] });
    out.push({ t: G.marks.bedBreak + 0.05, life: 7, parts: [['床被摧毁 > ', '#ffffff'], ['红队的床', '#ff5555'], [' 被 ', '#aaaaaa'], ['我', '#5599ff'], [' 拆掉了！', '#aaaaaa']] });
    out.push({ t: S0('counter') + 3.4, parts: [['床被摧毁 > ', '#ffffff'], ['绿队的床', '#55ff55'], [' 被 ', '#aaaaaa'], ['Saffron', '#ffff55'], [' 拆掉了！', '#aaaaaa']] });
    out.push({ t: S0('counter') + 4.1, parts: [['床被摧毁 > ', '#ffffff'], ['黄队的床', '#ffff55'], [' 被 ', '#aaaaaa'], ['Marlo', '#5599ff'], [' 拆掉了！', '#aaaaaa']] });
    return out.sort((a, b) => a.t - b.t);
  });
}

// ===================================================================== 动态天光演进（晨曦 → 正午 → 金黄落日 → 晚霞）
const DAWN = () => once('bw:dawn', () => mixPreset('cine_morning', 'cine_day', 0.15));
const NOON = () => once('bw:noon', () => mixPreset('cine_day', 'cine_morning', 0.18));
const GOLDEN = () => once('bw:golden', () => mixPreset('cine_day', 'golden', 0.58));
const SUNSET = () => once('bw:sunset', () => mixPreset('golden', 'dusk', 0.42));

function skyAt(t) {
  if (t < S0('shop')) return DAWN();
  if (t < S0('defend')) return NOON();
  if (t < S0('counter')) return GOLDEN();
  return SUNSET();
}

// ===================================================================== 对局世界（建筑群岛 + 远景云海浮岛 + 全套 3D 特效）
function world() {
  return levelWorld(MT, {
    preset: NOON(), focus: [0, 0, 20], shadowSpan: 44, clouds: true, cloudY: 36, glowMax: 9000,
    extra(S) {
      sea(S, -30);
      S.st.add(makeCloudSea(-15));
      const G = sim(), mk = G.marks;
      S.beds = {};
      for (const [id, T] of Object.entries(MT.MAP.TEAMS)) S.beds[id] = placeBed(S.st, id, T.bed[0], T.bed[1]);
      S.npcs = [];
      for (const [id, T] of Object.entries(MT.MAP.TEAMS)) {
        const sp = T.spawn;
        for (const [k, P] of [['shop', makeMerchant(3 + id.length, '#' + TEAM[id].getHexString(), '#3a2a1a')], ['upgrade', makeVillager({ robe: '#6a4a8a', robeD: '#4a2f66' })]]) {
          const p = T[k], g = P.group || P;
          g.position.set(p[0], 1, p[2]);
          g.rotation.y = Math.PI - yawTo(p[0], p[2], sp[0], sp[2]);
          S.st.add(g);
          S.npcs.push({ team: id, kind: k, P, p });
        }
      }
      S.gens = [];
      for (const T of Object.values(MT.MAP.TEAMS)) {
        for (const [pal, dx] of [['ingot_iron', -0.35], ['ingot_gold', 0.35]]) {
          const it = makeItem('ingot', pal, 0.42);
          it.group.position.set(T.gen[0] + dx, 1, T.gen[2]);
          S.st.add(it.group);
          S.gens.push(it);
        }
        // 锻炉温和上升金光粒子
        S.glow.emit(0, 400, 12, F.P.wander([[T.gen[0] - 0.8, 1.2, T.gen[2] - 0.8], [T.gen[0] + 0.8, 3.8, T.gen[2] + 0.8]], 0.16), ['#ffd36a', '#fff4c8'], 20 + T.c[0]);
      }
      S.spin = [];
      for (const [type, list] of [['diamond', MT.MAP.DIAMONDS], ['emerald', MT.MAP.EMERALDS]]) {
        for (const p of list) {
          const b = blockMesh(type, 0.65);
          b.position.set(p[0], p[1] + 2.5, p[2]);
          S.st.add(b);
          S.spin.push(b);
          const it = makeItem('gem', 'gem_' + type, 0.42);
          it.group.position.set(p[0], p[1], p[2]);
          S.st.add(it.group);
          S.gens.push(it);
        }
      }
      // 中岛柔和青绿环境浮尘
      S.glow.emit(0, 400, 60, F.P.wander([[-7, 1.5, -7], [7, 8, 7]], 0.14), ['#5fe8de', '#55ff88', '#ffe9a0'], 77);

      // 四大高光 3D 特效挂载
      const fx = G.fxPos;
      S.trapFx = makeTrapFx([0.5, 1, 23.0]);
      S.st.add(S.trapFx.group);

      S.fireballFx = makeFireballFx({ from: fx.fbFrom, to: fx.fbTo, t0: mk.fbThrow, dur: mk.fbDur });
      S.st.add(S.fireballFx.group);
      S.glow.emit(mk.fbBoom, 0.9, 55, F.P.burst(fx.fbTo, 6.2, 5.5, 0.24), ['#fff8c8', '#ff9030', '#ff4018'], 211);

      S.tntFx = makeTntFx({ dropFrom: fx.tntFrom, landAt: fx.tntAt, tDrop: mk.tntDrop, tLand: mk.tntLand, tBoom: mk.tntBoom });
      S.st.add(S.tntFx.group);
      S.glow.emit(mk.tntBoom, 1.1, 75, F.P.burst(fx.tntAt, 7.5, 6.0, 0.28), ['#ffffff', '#ffd440', '#ff6a18'], 222);

      const bedPos = [-23.5, 1.5, 0.5];
      S.bedDebris = makeDebrisBurst(bedPos, ['#c8423b', '#e8e8e8', '#b08a57', '#ff5555'], { n: 36, speed: 6.8, up: 6.2, size: 0.26, seed: 333 });
      S.st.add(S.bedDebris.group);
      S.bedRing = F.makeRing('#ff4545');
      S.st.add(S.bedRing);
      S.glow.emit(mk.bedBreak, 1.1, 65, F.P.burst(bedPos, 6.4, 5.5, 0.26), ['#ff5555', '#ffd36a', '#ffffff'], 233);

      S.pearlFx = makeEnderPearlFx({ from: fx.pearlFrom, to: fx.pearlTo, t0: mk.pearlThrow, dur: mk.pearlDur });
      S.st.add(S.pearlFx.group);
      S.glow.emit(mk.pearlLand, 0.85, 50, F.P.burst(fx.pearlTo, 5.2, 4.5, 0.22), ['#c480ff', '#4df2d8', '#ffffff'], 244);

      S.meModel = makePlayer({ skin: { shirt: '#3c6fd1', seed: 2 }, armor: '#5fe8de' });
      S.meModel.hold(itemMesh('sword', 'sword_iron', 0.55));
      S.st.add(S.meModel);
      S.meModel.group.visible = false;
    },
  });
}

const SHIRT = { red: '#c8423b', blue: '#3c6fd1', green: '#4caf3f', yellow: '#e2bd35' };
const makeModel = m => {
  const P = makePlayer({ skin: { shirt: SHIRT[m.team], seed: 11 + m.id.charCodeAt(1) * 3 + m.id.length } });
  P.hold(itemMesh('sword', 'sword_iron', 0.52));
  return P;
};

function frameMatch(t, o = {}) {
  const S = world(), G = sim(), mk = G.marks;
  S.st.setPreset(o.preset || skyAt(t));
  const ts = o.simT ?? t;
  placedBlocks(S, G, ts);
  if (o.cutaway) for (const b of S.placed) { const p = b.m.position; if (p.x < -19 && p.x > -30 && p.z > 1 && p.y > 1) b.m.visible = false; }
  S.beds.red.visible = ts < mk.bedBreak;
  {
    const e = G.sim.events.find(q => q.kind === 'mine' && q.x === MT.MAP.TEAMS.red.bed[1][0] && q.y === 1 && q.z === MT.MAP.TEAMS.red.bed[1][2]);
    S.beds.red.userData.bed.setCrack(e ? clamp((ts - e.t) / e.dur) : 0);
  }
  S.beds.green.visible = ts < S0('counter') + 3.4;
  S.beds.yellow.visible = ts < S0('counter') + 4.1;
  for (const it of S.gens) it.update(ts, it.group.position.x * 0.7);
  S.spin.forEach((b, i) => { b.rotation.y = ts * 1.4 + i; b.position.y = 3.5 + Math.sin(ts * 1.8 + i) * 0.14; });
  for (const n of S.npcs) { const P = n.P; if (P.update) P.update(ts); }

  // 更新四大高光 3D 特效
  S.trapFx.update(ts, mk.trapTrigger, 3.6);
  S.fireballFx.update(ts);
  S.tntFx.update(ts);
  S.bedDebris.update(ts, mk.bedBreak, 1.4);
  F.ringAt(S.bedRing, ts, mk.bedBreak, 0.85, [-23.5, 1.2, 0.5], 0.8, 9.5, 0.9);
  S.pearlFx.update(ts);

  // 爆炸与拆床额外镜头震屏
  const extraShake = tt => {
    let sh = o.shake ? o.shake(tt) : 0;
    if (tt >= mk.fbBoom && tt < mk.fbBoom + 0.42) sh = Math.max(sh, 0.15 * Math.pow(1 - (tt - mk.fbBoom) / 0.42, 2));
    if (tt >= mk.tntBoom && tt < mk.tntBoom + 0.55) sh = Math.max(sh, 0.22 * Math.pow(1 - (tt - mk.tntBoom) / 0.55, 2));
    if (tt >= mk.bedBreak && tt < mk.bedBreak + 0.45) sh = Math.max(sh, 0.18 * Math.pow(1 - (tt - mk.bedBreak) / 0.45, 2));
    return sh;
  };

  const fr = playFrame(S, G, ts, { makeModel, items: once('bw:hand', HAND_ITEMS), cut: o.cut, shake: extraShake });
  S.meModel.group.visible = !!o.third;
  if (o.third) {
    if (S.meModel.showArmor) S.meModel.showArmor(ts >= mk.armor ? 1 : 0);
    poseAgent(S.meModel, G.me, ts, { kind: 'player', seed: 5 });
  }
  return fr;
}

function npcTags(g, st, t) {
  const S = world();
  for (const n of S.npcs) {
    if (n.team !== 'blue') continue;
    const p = project(st, n.p[0], 3.05, n.p[2]); if (!p) continue;
    const d = Math.hypot(n.p[0] - st.camera.position.x, n.p[2] - st.camera.position.z); if (d > 12) continue;
    g.save(); g.globalAlpha = clamp(1.6 - d / 8);
    HUD.mcText(g, n.kind === 'shop' ? '物品商店' : '团队升级', p[0], p[1], { size: 30, color: n.kind === 'shop' ? '#55ffff' : '#ffaa00', align: 'center' });
    HUD.mcText(g, '右键打开', p[0], p[1] + 30, { size: 22, color: '#ffff55', align: 'center' });
    g.restore();
  }
}

function fpHud(g, t, st, o = {}) {
  const G = sim(), mk = G.marks, held = heldAt(G.me, t).item;
  const hp = Math.max(0, 20 - G.hits.filter(h => h[2] === 'me' && h[0] <= t && (t < mk.respawn || h[0] > mk.respawn)).reduce((s, h) => s + h[3], 0));
  if (!o.noCross) HUD.crosshair(g, 0.9);
  const swordIcon = t >= mk.shopClose ? 'sprite:sword:sword_iron' : 'sprite:sword:sword_wood';
  const slots = BAR.map(([k, ic], i) => {
    if (i === 0) return { icon: swordIcon };
    if (k === 'wool_blue') return { icon: ic, n: 64 };
    if (['pickaxe', 'axe', 'fireball', 'tnt'].includes(k)) {
      if (t < mk.shopClose) return null;
      if (k === 'fireball' && t >= mk.fbThrow + 0.1) return null;
      if (k === 'tnt' && t >= mk.tntDrop + 0.1) return null;
      return { icon: ic, n: k === 'fireball' || k === 'tnt' ? 1 : undefined };
    }
    if (k === 'ender_pearl') return (t >= mk.buyPearl && t < mk.pearlThrow + 0.1) ? { icon: ic, n: 1 } : null;
    if (['end_stone', 'glass'].includes(k)) return t < S0('defend') ? null : { icon: ic, n: k === 'end_stone' ? 12 : 4 };
    return { icon: ic };
  });
  const selKey = held === 'sword_iron' ? 'sword' : held === 'planks' ? 'end_stone' : held;
  const sel = Math.max(0, BAR.findIndex(([k]) => k === selKey));
  HUD.hotbar(g, slots, sel, { hearts: (t >= mk.respawn ? 20 : hp) / 2, xp: 0, level: 0, armor: t >= mk.armor ? 10 : 4 });
  resources(g, t, mk);
  board(g, t, G);
  HUD.chat(g, t, feed(G), { bottom: 790, size: 24 });
}

// ===================================================================== 商店与团队升级界面
const SHOP = [
  ['羊毛 ×16', 'tile:wool_blue', '4 铁', 'P01'], ['石剑', 'sprite:sword:sword_stone', '10 铁', 'P01'], ['铁剑', 'sprite:sword:sword_iron', '7 金', 'P04'],
  ['锁链甲', 'sprite:chest:chest_iron', '24 铁', 'P04'], ['铁甲', 'sprite:chest:chest_iron', '12 金', 'P04'], ['钻石甲', 'sprite:gem:gem_diamond', '6 绿宝石', 'P04'],
  ['镐子', 'sprite:pickaxe:pickaxe_iron', '10 铁', 'P06'], ['斧子', 'sprite:axe:axe_iron', '10 铁', 'P06'], ['剪刀', 'sprite:shears:shears', '20 铁', 'P06'],
  ['末地石 ×12', 'tile:end_stone', '24 铁', 'P06'], ['木板 ×16', 'tile:planks', '4 金', 'P06'], ['黑曜石 ×4', 'tile:obsidian', '4 绿宝石', 'P06'],
  ['TNT', 'tile:tnt', '8 金', 'P07'], ['火球', 'sprite:orb:fireball', '40 铁', 'P07'], ['末影珍珠', 'sprite:orb:ender_pearl', '4 绿宝石', 'P07'],
];
const UPG = [
  ['锋利', 'sprite:sword:sword_iron', '8 钻石', 'U02'], ['护甲 I–IV', 'sprite:chest:chest_iron', '5 / 10 / 20 / 30', 'U02'], ['疯狂矿工', 'sprite:pickaxe:pickaxe_iron', '4 / 6', 'U04'],
  ['锻炉', 'sprite:ingot:ingot_gold', '4 / 8 / 12 / 16', 'U04'], ['治疗池', 'sprite:heart:heart', '3', 'U04'], ['末影龙增援', 'sprite:star:star', '5', 'U04'],
  ['挖掘疲劳陷阱', 'tile:wool_blue', '1 钻石', 'U05'], ['警报陷阱', 'tile:wool_red', '2 钻石', 'U05'], ['反击陷阱', 'tile:wool_yellow', '4 钻石', 'U05'],
];
function gui(g, t, t0, t1, title, rows, note, hot) {
  const a = env(t, t0, t1, 0.2, 0.25); if (a <= 0) return;
  const k = E.outBack(prog(t, t0, 0.35)), cols = 3, cw = 330, rh = 92, pw = cols * cw + 40, ph = Math.ceil(rows.length / cols) * rh + 120;
  const x0 = W / 2 - pw / 2 - 260, y0 = H / 2 - ph / 2 - 40;
  g.save(); g.globalAlpha = a;
  g.translate(x0 + pw / 2, y0 + ph / 2); g.scale(0.92 + 0.08 * k, 0.92 + 0.08 * k); g.translate(-(x0 + pw / 2), -(y0 + ph / 2));
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c6c6c6'; g.fillRect(x0, y0, pw, ph); g.fillStyle = '#ffffff'; g.fillRect(x0, y0, pw, 4); g.fillRect(x0, y0, 4, ph); g.fillStyle = '#555555'; g.fillRect(x0, y0 + ph - 4, pw, 4); g.fillRect(x0 + pw - 4, y0, 4, ph);
  HUD.mcText(g, title, x0 + 24, y0 + 46, { size: 32, color: '#404040', shadow: false });
  rows.forEach(([name, icon, price, line], i) => {
    const x = x0 + 20 + (i % cols) * cw, y = y0 + 70 + Math.floor(i / cols) * rh, on = hot(line);
    g.fillStyle = on ? '#fff3a8' : '#8b8b8b'; g.fillRect(x, y, cw - 14, rh - 12);
    g.fillStyle = on ? '#ffffff' : '#373737'; g.fillRect(x + 6, y + 6, 68, 68);
    O.pixelIcon(g, icon, x + 40, y + 40, on ? 56 : 48);
    HUD.mcText(g, name, x + 86, y + 34, { size: 26, color: on ? '#202020' : '#ffffff', shadow: !on });
    HUD.mcText(g, price, x + 86, y + 66, { size: 24, color: on ? '#a05a00' : '#ffff55', shadow: !on });
  });
  if (note) HUD.mcText(g, note, x0 + pw - 20, y0 + ph - 18, { size: 20, color: '#404040', shadow: false, align: 'right' });
  g.restore();
}
const lineHot = (t, line) => { const l = L(line); return l && t >= l.start - 0.1 && t < l.end + 0.4; };

// 顶部紧凑事件警告横幅（陷阱触发 / 火球轰击 / TNT 破防）
function alertBanner(g, t, t0, dur, main, sub, col = '#ff5555') {
  const a = env(t, t0, t0 + dur, 0.15, 0.35);
  if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  const y = 110;
  const gr = g.createLinearGradient(W * 0.2, 0, W * 0.8, 0);
  gr.addColorStop(0, 'rgba(12,6,10,0)'); gr.addColorStop(0.5, 'rgba(18,8,14,0.78)'); gr.addColorStop(1, 'rgba(12,6,10,0)');
  g.fillStyle = gr; g.fillRect(W * 0.15, y - 48, W * 0.7, 108);
  HUD.mcText(g, main, W / 2, y + 2, { size: 42, color: col, align: 'center' });
  HUD.mcText(g, sub, W / 2, y + 42, { size: 24, color: '#fff2d8', align: 'center' });
  g.restore();
}

// ===================================================================== 场景定义
const base = { trans: 'cut', bars: () => 0, tone: false, glow: 0.14, satGuard: false, look: () => 'contrast(1.05)', bloom: () => ({ strength: 0.46, radius: 0.38, threshold: 0.86 }), subLift: () => 126 };
const fpBlur = t => blurSamples(sim(), t);
const cutsIn = id => () => (sim().cuts || []).filter(c => c > S0(id) + 0.1 && c < S1(id) - 0.05).map(t => ({ t, style: 'whip' }));

const LOBBY_SKY = () => once('bw:lsky', () => mixPreset('cine_morning', 'cine_day', 0.35));
function lobbyWorld() {
  return levelWorld(LB, {
    preset: LOBBY_SKY(), focus: [0, 0, -4], shadowSpan: 30, clouds: true, cloudY: -6,
    extra(S) {
      sea(S, -30);
      S.st.add(makeCloudSea(-14));
      placeBed(S.st, 'red', LB.BED[0], LB.BED[1]);
      const portal = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), new THREE.MeshBasicMaterial({ color: '#b070ff', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
      portal.position.set(0.5, 3, -17.6);
      S.st.add(portal);
      S.portal = portal;
    },
  });
}
const PANEL_TEXT = [['2017.01.19', '原型大厅上线 · 起床战争开始测试'], ['2017.01.21', '官方宣布：做成正式游戏'], ['2017.01.31', '加入四队 × 每队四人']];
export const lobbyScene = {
  ...base, trans: 'dip',
  blur: t => blurSamples(lobbySim(), t),
  frame(t) {
    const S = lobbyWorld(), G = lobbySim();
    S.st.setPreset(LOBBY_SKY());
    S.portal.material.opacity = 0.55 + 0.2 * Math.sin(t * 3);
    playFrame(S, G, t, { makeModel: m => { const P = makePlayer({ skin: { shirt: ['#7a5230', '#4a6a8a', '#8a4a6a', '#5a7a3a'][m.id.charCodeAt(1) % 4], seed: 20 + m.id.length * 5 + m.id.charCodeAt(1) } }); P.base = '#ffffff'; return P; } });
    return S.st;
  },
  overlay(g, t, s) {
    const G = lobbySim(), mk = G.marks;
    HUD.crosshair(g, 0.9);
    const n = Math.min(16, 9 + Math.floor((t - s.start) / 3.2));
    HUD.scoreboard(g, '起床战争', [], [['地图：', '晨岛 · 荣耀'], ['玩家：', `${t >= mk.countdown - 1 ? 16 : n}/16`], ['模式：', '4v4v4v4'], ['状态：', t >= mk.countdown ? '即将开始' : '等待中…']]);
    [mk.p1, mk.p2, mk.p3].forEach((t0, i) => O.dateCard(g, t, t0 + 0.2, 120, 560, PANEL_TEXT[i][0], PANEL_TEXT[i][1], { t1: (i < 2 ? [mk.p2, mk.p3][i] : ls('L06')) - 0.1, size: 84 }));
    O.dateCard(g, t, ls('L06') + 0.3, 120, 560, '2017.06.29', '1.0 正式上线 · 核心模式不卖平衡性技能', { t1: mk.countdown - 0.2, size: 84 });
    if (t >= mk.countdown) { const k = Math.floor(t - mk.countdown); if (k < 5) HUD.title(g, t, mk.countdown + k, mk.countdown + k + 1, String(5 - k), '游戏即将开始', { size: 140, color: k > 2 ? '#ff5555' : '#ffff55' }); }
    flash(g, t, mk.countdown + 5, 0.6, '255,255,255', 0.8);
    O.kicker(g, '规则以 Hypixel 起床战争为例', 60, 70, env(t, ls('L02'), le('L02') + 1.5, 0.3, 0.5), { align: 'left', size: 26, spacing: 6, color: '#ffd36a', family: O.FONT.serif, weight: 600 });
  },
  cues: s => [{ t: s.start + 0.2, sfx: 'score', name: 'lobby' }, ...[0, 1, 2, 3, 4].map(k => ({ t: lobbySim().marks.countdown + k, sfx: 'tick' }))],
};

const FLY = () => {
  const s = S0('flyover'), e = S1('flyover');
  return { s, e, keys: [[34, 32, 62, 0, 2, 8], [-44, 24, 38, -26, 2, 0], [-36, 20, -34, -18, 2, -18], [24, 22, -46, 0, 2, -26], [44, 18, 8, 26, 2, 0], [10, 15, 22, -14, 2, 16], [0, 6.5, 13.5, 0, 1.8, 23]] };
};
export const flyoverScene = {
  ...base, trans: 'dissolve', blur: () => 1,
  frame(t) {
    const f = FLY(), u = E.inOutSine(clamp((t - f.s) / (f.e - f.s)));
    const k = spline(f.keys, u);
    frameMatch(Math.min(t, S0('spawn') - 0.1), { preset: DAWN(), cut: () => ({ pos: [k[0], k[1], k[2]], tgt: [k[3], k[4], k[5]], fov: 54 }) });
    return world().st;
  },
  overlay(g, t, s, st) {
    const lab = (txt, x, y, z, col, t0, t1) => { const p = project(st, x, y, z); if (!p) return; const a = env(t, t0, t1, 0.4, 0.4); if (a <= 0) return; g.save(); g.globalAlpha = a; HUD.mcText(g, txt, p[0], p[1], { size: 40, color: col, align: 'center' }); g.restore(); };
    for (const [id, T] of Object.entries(MT.MAP.TEAMS)) lab(TNAME[id], T.c[0], 7.5, T.c[1], TCSS[id], ls('Y01'), ls('Y03'));
    MT.MAP.DIAMONDS.forEach(p => lab('钻石祭坛', p[0], 5.5, p[2], '#5fe8de', ls('Y02'), le('Y02') + 1));
    lab('中央圣殿 · 绿宝石', 0, 8.5, 0, '#55ff55', w('Y02', '正中间'), le('Y02') + 1.2);
    O.kicker(g, '原创地图 · 晨岛荣耀版', 60, 70, env(t, s.start + 0.5, ls('Y02'), 0.4, 0.5), { align: 'left', size: 26, spacing: 6, color: '#ffd36a', family: O.FONT.serif, weight: 600 });
  },
  cues: s => [{ t: s.start + 0.1, sfx: 'whoosh' }, { t: s.start + 0.3, sfx: 'score', name: 'bed' }],
};

// 全场通用战斗与动作音效点导出（加入挥剑破空 swing + 暴击 crit + 饱满 hit！）
function matchSfx(s) {
  const G = sim(), inS = t => t >= s.start && t < s.end, out = [];
  for (const e of G.sim.events) if (inS(e.t) && e.who === 'me' && e.kind === 'place') out.push({ t: e.t, sfx: 'place' });
  for (const e of G.sim.events) if (inS(e.t) && e.kind === 'break' && e.who === 'me') out.push({ t: e.t, sfx: 'break' });
  // 每次我挥剑攻击都配一声凌厉破空风声！
  for (const sw of G.me.swings) if (inS(sw.t) && sw.kind === 'attack') out.push({ t: sw.t, sfx: 'swing' });
  // 每次命中按伤害区分普通饱满打击与高能暴击！
  for (const [t, who, tgt, dmg] of G.hits) {
    if (!inS(t) || (who !== 'me' && tgt !== 'me')) continue;
    out.push({ t, sfx: who === 'me' && dmg >= 8 ? 'crit' : 'hit' });
  }
  return out;
}

function fp(id, extra = {}) {
  return {
    ...base, blur: fpBlur, cuts: cutsIn(id), cutStyle: 'whip',
    frame(t) { frameMatch(t, extra.frameOpt ? extra.frameOpt(t) : {}); return world().st; },
    overlay(g, t, s, st) { const o = extra.frameOpt ? extra.frameOpt(t) : {}; if (!o.cut) { npcTags(g, st, t); fpHud(g, t, st); } if (extra.overlay) extra.overlay(g, t, s, st, o); },
    cues: s => [...(extra.cues ? extra.cues(s) : []), ...matchSfx(s)],
    ...extra.props,
  };
}

const toast = (g, t, t0, main, sub, col) => {
  const a = env(t, t0, t0 + 2.3, 0.15, 0.38); if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  g.fillStyle = 'rgba(0,0,0,0.58)'; g.fillRect(W / 2 - 310, 148, 620, 96);
  HUD.mcText(g, main, W / 2, 194, { size: 36, color: col, align: 'center' });
  HUD.mcText(g, sub, W / 2, 230, { size: 24, color: '#ffffff', align: 'center' });
  g.restore();
};

export const spawnScene = fp('spawn', {
  props: { trans: 'dip' },
  overlay(g, t) { if (t < ls('S02')) HUD.title(g, t, S0('spawn') + 0.3, S0('spawn') + 2.8, '起床战争', '保护你的床，摧毁别人的床', { color: '#ffff55', size: 110 }); },
  cues: s => [{ t: s.start + 0.2, sfx: 'score', name: 'run' }, { t: sim().marks.pickup, sfx: 'coin' }],
});

export const shopScene = fp('shop', {
  overlay(g, t) { const mk = sim().marks; gui(g, t, mk.shopOpen, mk.shopClose, '物品商店', SHOP, '以 Hypixel 为例 · 2020 年价格（2023 年起锁链甲 24 铁）', line => lineHot(t, line)); },
  cues: s => [{ t: sim().marks.shopOpen, sfx: 'chest' }, { t: s.start + 0.2, sfx: 'score', name: 'shop' }],
});

export const upgradeScene = fp('upgrade', {
  overlay(g, t) { const mk = sim().marks; gui(g, t, mk.upOpen, mk.upClose, '团队升级（只收钻石）', UPG, '三、四人队价格 · 参考 2021 年攻略', line => lineHot(t, line)); },
  cues: () => [{ t: sim().marks.upOpen, sfx: 'chest' }],
});

export const midScene = fp('mid', {
  overlay(g, t) {
    const mk = sim().marks;
    toast(g, t, mk.sharp, '已购买：锋利 I', '全队的剑伤害提升', '#55ffff');
    toast(g, t, mk.armor, '已购买：钻石甲', '永久护甲，死亡不掉落', '#5fe8de');
    toast(g, t, mk.buyPearl, '已购买：末影珍珠', '4 绿宝石 · 关键时刻绕后翻盘', '#d090ff');
  },
  cues: s => [
    { t: s.start + 0.2, sfx: 'score', name: 'chain' },
    { t: sim().marks.sharp, sfx: 'ding' },
    { t: sim().marks.midKill, sfx: 'ding' },
    { t: sim().marks.armor, sfx: 'equip' },
    { t: sim().marks.buyPearl, sfx: 'coin' },
  ],
});

export const defendScene = fp('defend', {
  overlay(g, t) {
    const mk = sim().marks, at = [ls('D02'), w('D02', '防爆玻璃'), w('D02', '木板'), w('D02', '羊毛')], names = ['末地石', '防爆玻璃', '木板', '羊毛'];
    const a = env(t, ls('D02') - 0.2, le('D03') + 0.5, 0.3, 0.4);
    if (a > 0) {
      g.save(); g.globalAlpha = a;
      names.forEach((n, i) => {
        const on = t >= at[i];
        g.fillStyle = on ? 'rgba(0,0,0,0.62)' : 'rgba(0,0,0,0.28)';
        g.fillRect(60, 300 + i * 64, 300, 54);
        O.pixelIcon(g, ['tile:end_stone', 'tile:glass', 'tile:planks', 'tile:wool_blue'][i], 92, 327 + i * 64, 40);
        HUD.mcText(g, `${i + 1}. ${n}`, 124, 338 + i * 64, { size: 28, color: on ? '#ffffff' : '#777777' });
      });
      HUD.mcText(g, '四层防御（从里到外）', 60, 284, { size: 24, color: '#ffd36a' });
      g.restore();
    }
    toast(g, t, mk.trap, '已购买：挖掘疲劳陷阱', '敌人闯入基地自动触发', '#ffaa00');
    alertBanner(g, t, mk.trapTrigger, 3.0, '⚠ 陷阱已触发！', '挖掘疲劳生效 · 红队偷家手移速与挖掘骤降', '#ff5577');
    flash(g, t, mk.trapTrigger, 0.35, '255,60,100', 0.24);
  },
  cues: () => [
    { t: sim().marks.trap, sfx: 'ding' },
    { t: sim().marks.trapTrigger, sfx: 'trap' },
    { t: sim().marks.trapKill, sfx: 'ding' },
  ],
});

const REPLAY = () => { const mk = sim().marks; return { r0: mk.replay0, r1: mk.replay1, b: mk.bedBreak }; };
export const raidScene = fp('raid', {
  frameOpt(t) {
    const r = REPLAY(); if (t < r.r0 || t >= r.r1) return {};
    const u = (t - r.r0) / (r.r1 - r.r0), simT = r.b - 1.5 + u * 2.3;
    const c = [-22.4, 1.5, 0.5], ang = -0.6 + u * 1.05, rad = 6.2 - u * 1.1;
    return { simT, third: true, cutaway: true, cut: () => ({ pos: [c[0] + Math.sin(ang) * rad, c[1] + 2.3 - u * 0.7, c[2] + Math.cos(ang) * rad], tgt: c, fov: 50 }) };
  },
  overlay(g, t, s, st, o) {
    const mk = sim().marks;
    if (o.cut) {
      g.fillStyle = 'rgba(0,0,0,1)'; g.fillRect(0, 0, W, 90); g.fillRect(0, H - 90, W, 90);
      HUD.mcText(g, '◀◀ 拆床慢放回放 · 0.4× · 剖面视角', 60, 60, { size: 32, color: '#ffd36a' });
      if (o.simT >= mk.bedBreak) flash(g, o.simT, mk.bedBreak, 0.5, '255,235,190', 0.5);
    } else {
      alertBanner(g, t, mk.fbBoom, 2.2, '火球轰击！', '桥面炸断 · 红队守桥手坠入虚空', '#ff9030');
      alertBanner(g, t, mk.tntBoom, 2.2, 'TNT 轰破防线！', '外层羊毛与木板被炸开，暴露末地石', '#ffd440');
      HUD.title(g, t, mk.bedBreak + 0.05, mk.bedBreak + 2.5, '床被摧毁！', '红队失去复活能力', { color: '#ff5555', size: 108 });
      flash(g, t, mk.fbBoom, 0.28, '255,150,55', 0.16);
      flash(g, t, mk.tntBoom, 0.35, '255,215,130', 0.20);
      flash(g, t, mk.bedBreak, 0.36, '255,80,80', 0.22);
    }
  },
  cues: s => {
    const mk = sim().marks;
    return [
      { t: s.start + 0.2, sfx: 'score', name: 'duel' },
      { t: mk.fbThrow, sfx: 'fireball' },
      { t: mk.fbBoom, sfx: 'explode' },
      { t: mk.fbBoom + 0.12, sfx: 'fall' },
      { t: mk.tntDrop, sfx: 'tnt_fuse' },
      { t: mk.tntBoom, sfx: 'explode' },
      { t: mk.bedBreak, sfx: 'bed_break' },
      { t: mk.bedBreak + 0.08, sfx: 'shatter' },
      { t: mk.replay0, sfx: 'rewind' },
    ];
  },
});

export const counterScene = fp('counter', {
  frameOpt(t) {
    const mk = sim().marks; if (t < mk.died || t >= mk.respawn) return {};
    const u = clamp((t - mk.died) / (mk.respawn - mk.died));
    return { cut: () => ({ pos: [-10 + u * 4, 14 + u * 4, 14 + u * 6], tgt: [-18, 0, 4 + u * 10], fov: 55 }) };
  },
  overlay(g, t, s, st, o) {
    const mk = sim().marks;
    if (o.cut) {
      const a = prog(t, mk.died, 0.4);
      g.fillStyle = `rgba(120,0,0,${0.25 * a})`; g.fillRect(0, 0, W, H);
      HUD.title(g, t, mk.died, mk.respawn, '你死了！', '床还在 · 等待复活……', { color: '#ff5555' });
      const k = prog(t, mk.died, mk.respawn - mk.died);
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(W / 2 - 300, H * 0.42 + 120, 600, 14);
      g.fillStyle = '#55ff55'; g.fillRect(W / 2 - 300, H * 0.42 + 120, 600 * k, 14);
      board(g, t, sim());
      HUD.chat(g, t, feed(sim()), { bottom: 790 });
    }
    HUD.title(g, t, mk.respawn, mk.respawn + 1.5, '已复活！', '钻石甲保留', { color: '#55ff55', size: 96 });
    if (!o.cut && t >= mk.fall && t < mk.died) { g.fillStyle = `rgba(0,0,0,${0.5 * prog(t, mk.fall, mk.died - mk.fall)})`; g.fillRect(0, 0, W, H); }
  },
  cues: s => [{ t: s.start + 0.1, sfx: 'score', name: 'duel' }, { t: sim().marks.fall, sfx: 'fall' }, { t: sim().marks.respawn, sfx: 'swell' }],
});

export const finalScene = fp('final', {
  overlay(g, t) {
    const mk = sim().marks;
    alertBanner(g, t, mk.pearlLand, 2.0, '末影珍珠瞬移绕后！', '抢占侧翼贴脸先手', '#d090ff');
    flash(g, t, mk.pearlLand, 0.38, '195,120,255', 0.36);
    HUD.title(g, t, mk.finalKill + 0.05, mk.finalKill + 2.5, '最终击杀！', '红队 全员出局', { color: '#55ffff', size: 108 });
    flash(g, t, mk.finalKill, 0.35, '255,245,200', 0.34);
  },
  cues: s => {
    const mk = sim().marks;
    return [
      { t: s.start + 0.2, sfx: 'score', name: 'peak' },
      { t: mk.pearlThrow, sfx: 'whoosh' },
      { t: mk.pearlLand, sfx: 'pearl' },
      { t: mk.finalKill, sfx: 'kill' },
      { t: mk.finalKill + 0.08, sfx: 'ding' },
    ];
  },
});

export const victoryScene = {
  ...base, trans: 'cut', blur: () => 1,
  frame(t) {
    const S = world(), G = sim(), mk = G.marks;
    const u = clamp((t - S0('victory')) / (S1('victory') - S0('victory')));
    const c = (() => { const s = sample(G.me, t); return [s.x, s.y + 1.2, s.z]; })();
    const ang = -0.6 + u * 1.85, rad = 4.8 + u * 2.8;
    if (!S.fw) {
      S.fw = true;
      for (let i = 0; i < 12; i++) {
        const t0 = mk.win + 0.2 + i * 0.65, x = c[0] + (i % 3 - 1) * 6, z = c[2] - 6 - (i % 2) * 5;
        S.glow.emit(t0, 3.2, 130, F.firework([x, 1, z], [x + (i % 2 ? 1.8 : -1.8), 11 + (i % 3) * 2.4, z], 1.0, 4.8, 0.32), [['#ff5555', '#ffd36a'], ['#5599ff', '#7ef6ff'], ['#55ff88', '#ffff55']][i % 3], 900 + i);
      }
    }
    frameMatch(t, { preset: SUNSET(), third: true, cut: () => ({ pos: [c[0] + Math.sin(ang) * rad, c[1] + 1.1 + u * 1.6, c[2] - Math.cos(ang) * rad], tgt: c, fov: 50 }) });
    return S.st;
  },
  overlay(g, t, s) {
    const G = sim();
    HUD.title(g, t, s.start + 0.1, s.start + 3.2, '胜利！', '蓝队获胜', { color: '#ffd36a', size: 120 });
    const a = env(t, ls('V01') - 0.2, s.end + 1, 0.4, 0.3); if (a <= 0) return;
    const x0 = W - 640, y0 = 190;
    g.save(); g.globalAlpha = a;
    g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(x0, y0, 560, 420);
    HUD.mcText(g, '本局结算', x0 + 280, y0 + 54, { size: 40, color: '#ffff55', align: 'center' });
    const rows = [['击杀', 3], ['最终击杀', 1], ['拆床', 1], ['死亡', 1], ['搭的方块', G.sim.events.filter(e => e.kind === 'place' && e.who === 'me').length]];
    rows.forEach(([k, v], i) => {
      const on = t >= ls('V01') + 0.3 + i * 0.35;
      g.globalAlpha = a * (on ? 1 : 0.25);
      HUD.mcText(g, k, x0 + 40, y0 + 120 + i * 56, { size: 32, color: '#ffffff' });
      HUD.mcText(g, String(v), x0 + 520, y0 + 120 + i * 56, { size: 32, color: '#55ff55', align: 'right' });
    });
    g.restore();
    board(g, t, G, env(t, s.start, ls('V01'), 0.3, 0.4));
  },
  cues: s => [{ t: s.start + 0.05, sfx: 'confetti' }, { t: s.start + 0.85, sfx: 'confetti' }, { t: s.start + 0.1, sfx: 'score', name: 'outro' }],
};

export const SCENES_BW = { lobby: lobbyScene, flyover: flyoverScene, spawn: spawnScene, shop: shopScene, upgrade: upgradeScene, mid: midScene, defend: defendScene, raid: raidScene, counter: counterScene, final: finalScene, victory: victoryScene };
void TEAM_OF; void blockMesh;

// ===================================================================== 新版落日高燃双封面（16:9 / 4:3）
function coverStage(pos, tgt, fov, hero) {
  const S = world(), G = sim(), st = S.st, tb = G.marks.bedBreak + 0.45;
  st.setPreset(GOLDEN());
  placedBlocks(S, G, tb);
  S.beds.red.visible = false;
  for (const it of S.gens) it.update(tb, it.group.position.x * 0.7);
  if (!S.coverHero) {
    S.coverHero = makePlayer({ skin: { shirt: '#3c6fd1', seed: 2 }, armor: '#5fe8de' });
    if (S.coverHero.showArmor) S.coverHero.showArmor(1);
    S.coverHero.hold(itemMesh('sword', 'sword_diamond', 0.72));
    st.add(S.coverHero);
  }
  const P = S.coverHero;
  P.group.position.set(...hero); P.group.rotation.y = 0.45;
  P.pose({ look: [0.35, 0.15] }); P.armR.rotation.set(-1.25, 0.15, -0.58); P.armL.rotation.set(0.25, 0, -0.25);
  S.bedDebris.update(tb, G.marks.bedBreak, 1.4);
  if (!S.coverFx) {
    S.coverFx = true;
    S.fx.add(0, [-22.5, 1.6, 0.5], { n: 70, speed: 2.5, gravity: 3, size: 0.13, colors: ['#ff6a18', '#ffd440', '#c8423b', '#ffffff'], seed: 77, life: 99 });
  }
  S.fx.update(0.32);
  st.camera.rotation.order = 'YXZ'; st.camera.position.set(...pos); st.camera.lookAt(...tgt);
  st.camera.fov = fov; st.camera.updateProjectionMatrix(); st.camera.updateMatrixWorld();
  st.focus.set(-22, 1, 0); st.placeSun();
  if (S.hand) S.hand.group.visible = false;
  if (S.meModel) S.meModel.group.visible = false;
  return st;
}
const coverBase = { bars: () => 0, satGuard: false, glow: 0.18, tone: false, look: () => 'saturate(1.12) brightness(1.03)', bloom: () => ({ strength: 0.58, radius: 0.45, threshold: 0.80 }) };
export const coverScene = {
  ...coverBase,
  frame: () => coverStage([-14.2, 2.5, 4.4], [-20.8, 2.6, -0.5], 56, [-18.3, 1, 1.5]),
  overlay(g) {
    const gr = g.createLinearGradient(W, 0, W * 0.38, 0); gr.addColorStop(0, 'rgba(10,6,14,0.88)'); gr.addColorStop(0.7, 'rgba(10,6,14,0.44)'); gr.addColorStop(1, 'rgba(10,6,14,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const x = W - 110;
    O.kicker(g, '我的世界小游戏起源 · 第八期', x, 280, 1, { align: 'right', size: 40, spacing: 8, color: O.COL.brass, family: O.FONT.serif, weight: 600 });
    O.txt(g, '起床战争', x, 505, { size: 200, family: O.FONT.serif, weight: 900, color: O.COL.bone, spacing: 12, align: 'right', shadowBlur: 40, shadowColor: 'rgba(0,0,0,0.65)' });
    O.txt(g, '一局打到底', x, 665, { size: 120, family: O.FONT.serif, weight: 900, color: '#ffe8a0', spacing: 10, align: 'right', shadowBlur: 30, shadowColor: 'rgba(255,180,60,0.5)' });
    O.txt(g, '火球、TNT、陷阱、拆床，一局打透', x, 808, { size: 52, family: O.FONT.serif, weight: 600, color: O.COL.bone, spacing: 4, align: 'right', shadowBlur: 24, shadowColor: 'rgba(0,0,0,0.85)' });
  },
};
export const cover43Scene = {
  ...coverBase,
  frame: () => coverStage([-14.4, 2.0, 4.6], [-21.0, 4.2, -0.2], 58, [-18.4, 1, 1.4]),
  overlay(g) {
    const gr = g.createLinearGradient(0, 0, 0, H * 0.6); gr.addColorStop(0, 'rgba(10,6,14,0.86)'); gr.addColorStop(0.7, 'rgba(10,6,14,0.38)'); gr.addColorStop(1, 'rgba(10,6,14,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H * 0.6);
    O.kicker(g, '我的世界小游戏起源 · 第八期', W / 2, 120, 1, { size: 40, spacing: 8, color: O.COL.brass, family: O.FONT.serif, weight: 600 });
    O.txt(g, '起床战争 · 一局打到底', W / 2, 300, { size: 128, family: O.FONT.serif, weight: 900, color: O.COL.bone, spacing: 8, align: 'center', shadowBlur: 40, shadowColor: 'rgba(0,0,0,0.65)' });
    O.txt(g, '火球、TNT、陷阱、拆床，一局打透', W / 2, 400, { size: 54, family: O.FONT.serif, weight: 600, color: '#ffe8a0', spacing: 4, align: 'center', shadowBlur: 24, shadowColor: 'rgba(0,0,0,0.7)' });
  },
};
