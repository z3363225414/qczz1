// EP08 v4 精装建筑化对局地图（纯数据，不依赖 THREE；tools/test_bwmap.mjs 全过）。
// 原创地图"晨岛 · 荣耀版"：四座主题城门队伍岛 + 四座水晶祭坛钻石岛 + 中央双层圣殿绿宝石岛（带垂瀑）。
// 坐标约定完全兼容：地面 y = 0，人站 y = 1；北为 -z。蓝队南(0,26)、红队西(-26,0)、绿队北(0,-26)、黄队东(26,0)。
import { makeMap, hash } from './levels/lib.js';

const R_TEAM = 26, R_DIA = 18;
export const TEAMS = {
  blue: { c: [0, R_TEAM], f: [0, -1] },
  red: { c: [-R_TEAM, 0], f: [1, 0] },
  green: { c: [0, -R_TEAM], f: [0, 1] },
  yellow: { c: [R_TEAM, 0], f: [-1, 0] },
};
const DIA = [[-R_DIA, R_DIA], [-R_DIA, -R_DIA], [R_DIA, -R_DIA], [R_DIA, R_DIA]];
const TEAM_DIA = { blue: 0, red: 1, green: 2, yellow: 3 };

export function makeBedwarsMap() {
  const M = makeMap(), { put, box, disc } = M;
  const top = (x, z, d, r, wool) => {
    if (d > r - 0.85) return hash(x, z) < 0.6 ? wool : 'stone_bricks';
    if (d < 2.2) return 'stone_bricks';
    return hash(x * 3, z) < 0.2 ? 'mossy_cobble' : hash(x, z * 5) < 0.14 ? 'stone' : 'grass';
  };
  const islandBody = (cx, cz, r, deep, mat = 'dirt') => {
    for (let k = 1; k <= deep; k++) {
      const rk = r * (1 - k / (deep + 1.15));
      disc(cx, cz, rk, -k, (x, z) => (k >= deep - 1 ? 'stone_dark' : hash(x + k * 7, z) < 0.35 ? 'cobble' : k === 1 ? mat : 'stone'));
    }
    // 底部悬垂尖石增加浮空岛轮廓剪影
    put(Math.floor(cx), -deep - 1, Math.floor(cz), 'stone_dark');
    put(Math.floor(cx), -deep - 2, Math.floor(cz), 'stone_dark');
  };
  const L = (T, u, v) => [T.c[0] + (-T.f[1]) * u + T.f[0] * v, T.c[1] + T.f[0] * u + T.f[1] * v];
  const cell = p => [Math.floor(p[0]), Math.floor(p[1])];
  const putL = (T, u, y, v, type) => { const [x, z] = cell(L(T, u + 0.5, v + 0.5)); put(x, y, z, type); };
  const out = { TEAMS: {}, DIAMONDS: [], EMERALDS: [] };

  for (const [id, T] of Object.entries(TEAMS)) {
    const wool = 'wool_' + id;
    disc(T.c[0], T.c[1], 7.4, 0, (x, z, d) => top(x, z, d, 7.4, wool));
    islandBody(T.c[0], T.c[1], 7.4, 6);

    // 往前伸出的石砖桥梁出击平台（3格宽 × 2格长，三向桥接 100% 畅通）
    for (let u = -1; u <= 1; u++) for (let v = 7; v <= 8; v++) putL(T, u, 0, v, u === 0 ? 'quartz_gold' : 'stone_bricks');
    // 前台双侧队伍城门石柱 + 顶拱（外扩至 u = ±3, v = 6，确保正前方与侧向钻石桥路口完全无遮挡）
    for (const su of [-3, 3]) {
      putL(T, su, 0, 6, 'stone_bricks');
      for (let y = 1; y <= 4; y++) putL(T, su, y, 6, y === 1 || y === 4 ? 'quartz_gold' : 'stone_bricks');
      putL(T, su, 5, 6, wool);
      putL(T, su, 6, 6, 'lantern');
    }
    for (let u = -2; u <= 2; u++) putL(T, u, 5, 6, u === 0 ? 'glow_gold' : 'quartz');

    // 资源锻炉区（最后方 3×3 台面 + 背后立体石砌发光锻炉龛，侧柱外扩至 u = ±3 不挡队友走位）
    for (let u = -1; u <= 1; u++) for (let v = -6; v <= -4; v++) putL(T, u, 0, v, u === 0 && v === -5 ? 'iron' : 'stone_dark');
    for (let u = -2; u <= 2; u++) {
      putL(T, u, 0, -7, 'stone_bricks');
      putL(T, u, 1, -7, u === 0 ? 'glow_gold' : 'stone_bricks');
      putL(T, u, 2, -7, u === 0 ? 'lava' : 'stone_dark');
      putL(T, u, 3, -7, 'stone_bricks');
      putL(T, u, 4, -7, u === 0 ? 'quartz_gold' : wool);
    }
    for (const su of [-3, 3]) { putL(T, su, 0, -6, 'stone_bricks'); for (let y = 1; y <= 3; y++) putL(T, su, y, -6, y === 3 ? 'quartz_gold' : 'stone_bricks'); }
    for (let u = -2; u <= 2; u++) putL(T, u, 4, -6, 'stone_bricks');

    // 商店（左后 u=-5, v=-3）与团队升级（右后 u=5, v=-3）木梁雨棚摊位（头顶 y=4，脚下 y=1..2 畅通）
    for (const side of [-1, 1]) {
      const pu = side * 6;
      putL(T, pu, 0, -4, 'stone_bricks'); putL(T, pu, 0, -2, 'stone_bricks');
      for (let y = 1; y <= 3; y++) { putL(T, pu, y, -4, 'log'); putL(T, pu, y, -2, 'log'); }
      for (let dv = -4; dv <= -2; dv++) {
        putL(T, pu, 4, dv, dv === -3 ? wool : 'planks');
        putL(T, pu - side, 4, dv, dv === -3 ? 'quartz' : wool);
      }
      putL(T, pu - side, 3, -4, 'lantern');
      // 角落飘扬队旗杆
      const fu = side * 5;
      putL(T, fu, 0, -5, 'stone_bricks');
      for (let y = 1; y <= 6; y++) putL(T, fu, y, -5, y <= 4 ? 'fence' : wool);
      putL(T, fu, 7, -5, 'glow_gold');
      putL(T, fu - side, 5, -5, wool);
      putL(T, fu - side, 6, -5, wool);
    }

    // 床位底板（两格木板，床脚在后、床头朝中岛）
    const b0 = cell(L(T, 0.5, 1.5)), b1 = cell(L(T, 0.5, 2.5));
    for (const [x, z] of [b0, b1]) put(x, 0, z, 'planks');
    const at = (u, v) => { const [x, z] = L(T, u, v); return [x, 1, z]; };
    out.TEAMS[id] = {
      color: id, wool, c: T.c, f: T.f, L: (u, v) => L(T, u, v),
      bed: [[b0[0], 1, b0[1]], [b1[0], 1, b1[1]]],
      gen: at(0.5, -4.5), shop: at(-4.5, -2.5), upgrade: at(5.5, -2.5), spawn: at(0.5, -1.5),
      diamond: TEAM_DIA[id],
    };
    for (const k of ['shop', 'upgrade']) { const [x, , z] = out.TEAMS[id][k]; put(Math.floor(x), 0, Math.floor(z), 'stone_bricks'); }
  }

  // 4 座钻石岛：石英镶边水晶祭坛 + 外角发光方尖碑（避开桥接正交方向，通道畅通）
  for (const [cx, cz] of DIA) {
    disc(cx, cz, 3.4, 0, (x, z, d) => (d > 2.6 ? 'quartz' : d < 1.5 ? 'prismarine' : hash(x, z) < 0.35 ? 'stone_bricks' : 'grass'));
    islandBody(cx, cz, 3.4, 4, 'stone');
    put(Math.floor(cx), 0, Math.floor(cz), 'diamond');
    // 外角双柱祭坛（沿远离中心的外对角放置，不挡任何方向的桥）
    const sx = Math.sign(cx), sz = Math.sign(cz);
    for (const [ox, oz] of [[sx * 2, sz * 2], [sx * 2, 0]]) {
      const px = Math.floor(cx) + ox, pz = Math.floor(cz) + oz;
      put(px, 0, pz, 'quartz');
      put(px, 1, pz, 'quartz_gold');
      put(px, 2, pz, 'prismarine');
      put(px, 3, pz, 'glow_cyan');
    }
    out.DIAMONDS.push([cx + 0.5, 1, cz + 0.5]);
  }

  // 中央绿宝石圣殿岛（半径 7.5 保持 10 格标准桥距）：四角石英神殿拱柱 + 中心神龛 + 四角流水/岩浆垂瀑
  disc(0, 0, 7.5, 0, (x, z, d) => {
    if (d < 2.6) return 'quartz_gold';
    if (d > 6.6) return 'stone_bricks';
    if (Math.abs(x) <= 1 || Math.abs(z) <= 1) return 'stone_bricks';
    return hash(x, z) < 0.25 ? 'prismarine' : hash(x * 2, z) < 0.18 ? 'mossy_cobble' : 'grass';
  });
  islandBody(0, 0, 7.5, 7, 'stone');

  // 中心神龛四角短柱（不挡中轴通道）
  for (const px of [-2, 1]) for (const pz of [-2, 1]) {
    put(px, 1, pz, 'stone_bricks');
    put(px, 2, pz, 'quartz_gold');
    put(px, 3, pz, 'glow_gold');
  }
  put(-1, 0, -1, 'emerald'); put(0, 0, 0, 'emerald');
  out.EMERALDS.push([-0.5, 1, -0.5], [0.5, 1, 0.5]);

  // 圣殿外圈四角高耸神殿拱柱 + 悬空灯桥 + 四角垂瀑
  const corners = [[-5, -5], [5, -5], [5, 5], [-5, 5]];
  corners.forEach(([px, pz], idx) => {
    for (let y = 1; y <= 6; y++) put(px, y, pz, y === 1 || y === 6 ? 'quartz_gold' : y === 4 ? 'prismarine' : 'stone_bricks');
    put(px, 7, pz, 'beacon_core');
    // 向邻角伸出的半拱装饰
    const sx = -Math.sign(px), sz = -Math.sign(pz);
    put(px + sx, 6, pz, 'quartz'); put(px + sx * 2, 6, pz, 'stone_bricks');
    put(px, 6, pz + sz, 'quartz'); put(px, 6, pz + sz * 2, 'stone_bricks');
    // 外角垂瀑（两道清蓝水瀑 + 两道熔岩金瀑直泻云海）
    const fx = px + Math.sign(px), fz = pz + Math.sign(pz);
    const fluid = idx % 2 === 0 ? 'water' : 'lava';
    put(fx, 0, fz, fluid);
    for (let y = -1; y >= -14; y--) put(fx, y, fz, fluid);
  });

  // 两点之间要搭多少格
  const gap = (a, b) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) * 2); let empty = 0, run = 0;
    for (let i = 0; i <= n; i++) {
      const x = Math.floor(a[0] + (b[0] - a[0]) * i / n), z = Math.floor(a[2] + (b[2] - a[2]) * i / n);
      if (!M.CELLS.has(`${x},0,${z}`)) run++; else { empty = Math.max(empty, run); run = 0; }
    }
    return Math.round(Math.max(empty, run) / 2);
  };
  return { ...M, ...out, gap };
}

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
