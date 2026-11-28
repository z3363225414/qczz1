// EP08 对局地图（纯数据，不依赖 THREE；tools/test_bwmap.mjs 测）。原创地图"晨岛"：四座队伍岛 + 四座钻石岛 + 中间的绿宝石岛。
// 坐标：地面是 y = 0，人站在 y = 1；往北是 −z。蓝队在南（我们），红队在西，绿队在北，黄队在东。
// 每座队伍岛按"朝向中间"的局部坐标搭：u 往右、v 往前（朝中间）。床在岛中间偏前，资源点在最后面，商店在左后、团队升级在右后。
import { makeMap, hash } from './levels/lib.js';

const R_TEAM = 26, R_DIA = 18;   // 钻石岛和两边队伍的前台对齐：蓝队前台往西直搭 13 格到钻石岛，钻石岛往北直搭 13 格到红队前台
export const TEAMS = {
  blue: { c: [0, R_TEAM], f: [0, -1] },
  red: { c: [-R_TEAM, 0], f: [1, 0] },
  green: { c: [0, -R_TEAM], f: [0, 1] },
  yellow: { c: [R_TEAM, 0], f: [-1, 0] },
};
// 钻石岛：四个对角；每队"旁边"的钻石岛按顺时针取（蓝 → 西南那座，离红队也近）
const DIA = [[-R_DIA, R_DIA], [-R_DIA, -R_DIA], [R_DIA, -R_DIA], [R_DIA, R_DIA]];
const TEAM_DIA = { blue: 0, red: 1, green: 2, yellow: 3 };

export function makeBedwarsMap() {
  const M = makeMap(), { put, box, disc } = M;
  const top = (x, z, d, r, wool) => (d > r - 0.9 && hash(x, z) < 0.55 ? wool : hash(x * 3, z) < 0.18 ? 'stone' : 'grass');
  // 岛身：上大下小的倒锥（下面是云海和远处的海，不是虚空——画面那边处理）
  const islandBody = (cx, cz, r, deep, mat = 'dirt') => {
    for (let k = 1; k <= deep; k++) disc(cx, cz, r * (1 - k / (deep + 1.2)), -k, (x, z) => (k === deep || hash(x + k, z) < 0.25 ? 'stone' : mat));
  };
  const L = (T, u, v) => [T.c[0] + (-T.f[1]) * u + T.f[0] * v, T.c[1] + T.f[0] * u + T.f[1] * v];   // 局部 → 世界（右 = (−f.z, f.x)）
  const cell = p => [Math.floor(p[0]), Math.floor(p[1])];
  const out = { TEAMS: {}, DIAMONDS: [], EMERALDS: [] };

  for (const [id, T] of Object.entries(TEAMS)) {
    const wool = 'wool_' + id;
    disc(T.c[0], T.c[1], 7.2, 0, (x, z, d) => top(x, z, d, 7.2, wool));
    islandBody(T.c[0], T.c[1], 7.2, 5);
    // 往前伸出去的小平台（三格宽、两格长）：搭路从这里出发
    for (let u = -1; u <= 1; u++) for (let v = 7; v <= 8; v++) { const [x, z] = cell(L(T, u + 0.5, v + 0.5)); put(x, 0, z, 'stone'); }
    // 资源点：最后面 3×3 的石台，中间一块铁块（铁和金从这里刷出来）
    for (let u = -1; u <= 1; u++) for (let v = -6; v <= -4; v++) { const [x, z] = cell(L(T, u + 0.5, v + 0.5)); put(x, 0, z, u === 0 && v === -5 ? 'iron' : 'cobble'); }
    // 床：两格，床脚在后、床头朝中间
    const b0 = cell(L(T, 0.5, 1.5)), b1 = cell(L(T, 0.5, 2.5));
    for (const [x, z] of [b0, b1]) put(x, 0, z, 'planks');
    const at = (u, v) => { const [x, z] = L(T, u, v); return [x, 1, z]; };
    out.TEAMS[id] = {
      color: id, wool, c: T.c, f: T.f, L: (u, v) => L(T, u, v),
      bed: [[b0[0], 1, b0[1]], [b1[0], 1, b1[1]]],
      gen: at(0.5, -4.5), shop: at(-4.5, -2.5), upgrade: at(5.5, -2.5), spawn: at(0.5, -1.5),
      diamond: TEAM_DIA[id],
    };
    // 商店 / 升级 NPC 脚下垫一块平整的石头（站在上面不会陷进草里）
    for (const k of ['shop', 'upgrade']) { const [x, , z] = out.TEAMS[id][k]; put(Math.floor(x), 0, Math.floor(z), 'stone'); }
  }
  for (const [cx, cz] of DIA) {
    disc(cx, cz, 3.2, 0, (x, z) => (hash(x, z) < 0.3 ? 'stone' : 'grass'));
    islandBody(cx, cz, 3.2, 3);
    put(Math.floor(cx), 0, Math.floor(cz), 'diamond');
    out.DIAMONDS.push([cx + 0.5, 1, cz + 0.5]);
  }
  // 中间岛：半径 7.5，中间一座两层的小台子，台子上两处绿宝石资源点
  disc(0, 0, 7.5, 0, (x, z, d) => (d < 2.2 ? 'stone' : hash(x, z) < 0.15 ? 'cobble' : 'grass'));
  islandBody(0, 0, 7.5, 6, 'stone');
  box(-2, 1, 1, 1, -2, 1, (x, y, z) => ((x === -2 || x === 1) && (z === -2 || z === 1) ? 'cobble' : null));
  put(-1, 0, -1, 'emerald'); put(0, 0, 0, 'emerald');
  out.EMERALDS.push([-0.5, 1, -0.5], [0.5, 1, 0.5]);

  // 两点之间要搭多少格（沿直线数空着的地面格子）
  const gap = (a, b) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) * 2); let empty = 0, run = 0;
    for (let i = 0; i <= n; i++) { const x = Math.floor(a[0] + (b[0] - a[0]) * i / n), z = Math.floor(a[2] + (b[2] - a[2]) * i / n); if (!M.CELLS.has(`${x},0,${z}`)) run++; else { empty = Math.max(empty, run); run = 0; } }
    return Math.round(Math.max(empty, run) / 2);
  };
  return { ...M, ...out, gap };
}

// 铺床：按离床的曼哈顿距离一层一层包（第 1 层贴着床）。只在 y ≥ 1；每层只要下面有东西托着（地面或者里面一层）
// mats：从里到外每层的方块，例如 ['end_stone', 'glass', 'planks', 'wool_blue']；solidAt(x, y, z) = 地图本来的方块
export function defenseLayers(bed, mats, solidAt) {
  const out = [], taken = new Set(bed.map(c => c.join(',')));
  const dist = (x, y, z) => Math.min(...bed.map(([bx, by, bz]) => Math.abs(x - bx) + Math.abs(y - by) + Math.abs(z - bz)));
  const [cx, , cz] = bed[0], n = mats.length;
  mats.forEach((mat, i) => {
    const d = i + 1, cells = [];
    for (let x = cx - n - 1; x <= cx + n + 1; x++) for (let z = cz - n - 1; z <= cz + n + 1; z++) for (let y = 1; y <= 1 + n; y++) {
      if (dist(x, y, z) !== d || solidAt(x, y, z)) continue;
      const below = y === 1 ? solidAt(x, 0, z) : taken.has(`${x},${y - 1},${z}`);
      if (below) cells.push([x, y, z]);
    }
    cells.forEach(c => taken.add(c.join(',')));
    out.push({ mat, cells });
  });
  return out;
}
