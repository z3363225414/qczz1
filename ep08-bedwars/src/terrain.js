// EP06 第四轮：一直连到地平线的地形（不再是“虚空里飘着一块地”）。纯函数：给 CELLS（玩的那条路），生成周围的山、森林、湖、瀑布。
// 只用来画（不参与碰撞：人只在中间那条路上走）。
//   中间那条路（x −17..17，z 9..−133）保持平地；离路越远越高：先是缓坡和树林，再远是群山（山顶积雪）。
//   西边一个湖；古城东边一面悬崖，崖上一条小河，水从崖顶落进下面的水潭（瀑布）；地牢上面盖一座小山，城门就是山洞口。
import { hash2 } from './util.js';

const lerp = (a, b, t) => a + (b - a) * t;
const sm = t => t * t * (3 - 2 * t);
function vnoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi; const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1); return lerp(lerp(a, b, sm(xf)), lerp(c, d, sm(xf)), sm(zf)); }
function fbm(x, z, o = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += vnoise(x * f + i * 17.3, z * f - i * 9.1) * a; n += a; a *= 0.5; f *= 2.03; } return s / n; }
const ridge = (x, z) => 1 - Math.abs(fbm(x, z, 4) * 2 - 1);

export const BOUNDS = { x0: -100, x1: 120, z0: -220, z1: 70 };
const CORR = { x0: -17, x1: 17, z0: -133, z1: 9 };
export const LAKE = { x: -44, z: -40, r: 13 };
export const FALLS = { x: 44, z0: -104, z1: -102, top: 26, pond: { x0: 30, x1: 43, z0: -110, z1: -96 } };
export const DUNGEON_HILL = { x0: -10, x1: 11, z0: -72, z1: -48 };

export function heightAt(x, z) {
  const dx = Math.max(CORR.x0 - x, 0, x - CORR.x1), dz = Math.max(CORR.z0 - z, 0, z - CORR.z1), d = Math.hypot(dx, dz);
  let h;
  if (d < 3) h = 0;
  else if (d < 30) { const k = sm((d - 3) / 27); h = k * (2 + 7 * fbm(x * 0.035, z * 0.035)); }
  else { const k = Math.min(1, (d - 30) / 40); h = 9 * fbm(x * 0.035, z * 0.035) + k * (14 + 30 * ridge(x * 0.018, z * 0.018)) + (d - 30) * 0.12; }
  // 北边、塔后面的群山更高（开场从这里飞进来）
  if (z < -150) h += Math.min(14, (-150 - z) * 0.35) * ridge(x * 0.02 + 3, z * 0.02);
  // 北边一条山谷（开场镜头从两边雪山中间飞进来），谷底一条小河
  if (z < CORR.z0) { const dv = Math.abs(x - 0.5), v = sm(Math.min(1, Math.max(0, (dv - 7) / 30))); h = lerp(1 + 2 * fbm(x * 0.1, z * 0.1), h, v); if (dv < 2.5 && z < CORR.z0 - 4) h = -2; }
  // 湖
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (dl < LAKE.r) h = -3; else if (dl < LAKE.r + 6) h = Math.min(h, lerp(0, h, (dl - LAKE.r) / 6));
  // 瀑布的崖和水潭
  const P = FALLS.pond;
  if (x >= P.x0 && x <= P.x1 && z >= P.z0 && z <= P.z1) h = -3;
  else if (x > P.x1 && z >= -116 && z <= -90) h = Math.max(h, FALLS.top);
  else if (x >= P.x0 - 6 && x <= P.x1 && z >= P.z0 - 6 && z <= P.z1 + 6) h = Math.min(h, 1);
  // 地牢的小山
  const D = DUNGEON_HILL;
  if (x >= D.x0 - 6 && x <= D.x1 + 6 && z >= D.z0 - (x >= CORR.x0 && x <= CORR.x1 ? 0 : 4) && z <= D.z1) { const e = Math.max(0, D.x0 - x, x - D.x1, D.z0 - z) ; h = Math.max(h, Math.round(8 - e * 1.4 + 1.5 * fbm(x * 0.2, z * 0.2))); }
  return Math.round(Math.min(48, h));
}

// 生成地形方块：返回 { vox 项列表, water 列表, trees }；skip(x,y,z) 为真的格子不放（路上的东西、地牢里面）
export function buildTerrain(Voxels, tree, CELLS) {
  const v = new Voxels(), H = new Map();
  const hk = (x, z) => x * 10000 + z;
  for (let x = BOUNDS.x0; x <= BOUNDS.x1; x++) for (let z = BOUNDS.z0; z <= BOUNDS.z1; z++) H.set(hk(x, z), heightAt(x, z));
  const hAt = (x, z) => H.get(hk(x, z)) ?? 0;
  const inCorr = (x, z) => x >= CORR.x0 && x <= CORR.x1 && z >= CORR.z0 && z <= CORR.z1;
  const dungeonInside = (x, y, z) => x >= -3 && x <= 4 && z <= -47 && z >= -73 && y >= 0 && y <= 5;
  const taken = (x, y, z) => CELLS.has(`${x},${y},${z}`);
  for (let x = BOUNDS.x0; x <= BOUNDS.x1; x++) for (let z = BOUNDS.z0; z <= BOUNDS.z1; z++) {
    let h = hAt(x, z);
    // 路上：只在没有方块的地方垫一层地（不碰原来的地图）；地牢小山照常盖
    const lo = Math.min(h, hAt(x + 1, z), hAt(x - 1, z), hAt(x, z + 1), hAt(x, z - 1)) - 1;
    const steep = Math.max(hAt(x + 1, z), hAt(x - 1, z), hAt(x, z + 1), hAt(x, z - 1)) - h > 2 || h - lo > 3;
    for (let y = Math.min(lo, -2); y <= h; y++) {
      if (taken(x, y, z) || dungeonInside(x, y, z)) continue;
      if (inCorr(x, z) && y > 0 && !(x >= DUNGEON_HILL.x0 - 6 && x <= DUNGEON_HILL.x1 + 6 && z >= DUNGEON_HILL.z0 && z <= DUNGEON_HILL.z1)) continue;
      if (inCorr(x, z) && y >= -1 && (taken(x, 0, z) || taken(x, -1, z))) continue;
      const top = y === h;
      let t = top ? (h > 30 ? 'snow' : steep ? 'stone' : h < -1 ? 'sand_like' : 'grass') : y > h - 3 && !steep ? 'dirt' : 'stone';
      if (t === 'sand_like') t = 'sandstone';
      v.set(x, y, z, t);
    }
    // 水：湖和水潭的水面在 y = 0
    if (h < 0 && !inCorr(x, z)) for (let y = h + 1; y <= 0; y++) v.set(x, y, z, 'water');
  }
  // 崖顶的小河 + 瀑布（一面水墙从崖顶落到水潭）
  for (let x = FALLS.x; x <= FALLS.x + 16; x++) for (let z = FALLS.z0; z <= FALLS.z1; z++) { v.del(x, FALLS.top, z); v.set(x, FALLS.top, z, 'water'); v.set(x, FALLS.top - 1, z, 'stone'); }
  for (let y = 0; y < FALLS.top; y++) for (let z = FALLS.z0; z <= FALLS.z1; z++) v.set(FALLS.x - 1, y, z, 'water');
  // 树：坡上的林子（不进路、不进水、不上雪山）
  const trees = [];
  for (let x = BOUNDS.x0 + 3; x <= BOUNDS.x1 - 3; x += 1) for (let z = BOUNDS.z0 + 3; z <= BOUNDS.z1 - 3; z += 1) {
    const dx = Math.max(CORR.x0 - x, 0, x - CORR.x1), dz = Math.max(CORR.z0 - z, 0, z - CORR.z1), d = Math.hypot(dx, dz);
    if (d < 5 || d > 60) continue;
    const h = hAt(x, z); if (h < 1 || h > 22) continue;
    const dens = 0.035 * fbm(x * 0.05 + 40, z * 0.05);
    if (hash2(x * 3 + 1, z * 7 + 2) > dens) continue;
    if (trees.some(([a, b]) => Math.abs(a - x) < 4 && Math.abs(b - z) < 4)) continue;
    if (v.get(x, h, z) !== 'grass') continue;
    tree(v, x, h + 1, z, x * 31 + z, 4 + Math.floor(hash2(x, z) * 3)); trees.push([x, z]);
  }
  return { v, trees, hAt };
}
