// EP08 对局地图自检：node tools/test_bwmap.mjs
// 每队的床、资源点、商店 / 升级 NPC 位都在自家岛上；岛和岛之间不能直接走过去（必须搭路）。
import assert from 'assert';
import path from 'path';
import { pathToFileURL } from 'url';
const { makeBedwarsMap, TEAMS } = await import(pathToFileURL(path.resolve('ep08-bedwars/src/bwmap.js')).href);
const M = makeBedwarsMap();
const solid = (x, y, z) => M.CELLS.has(`${x},${y},${z}`);
const fl = v => Math.floor(v);
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

test('four teams, red/blue/green/yellow', () => assert.deepStrictEqual(Object.keys(M.TEAMS).sort(), ['blue', 'green', 'red', 'yellow']));
test('TEAMS export matches map', () => assert.deepStrictEqual(Object.keys(TEAMS).sort(), Object.keys(M.TEAMS).sort()));
for (const [id, T] of Object.entries(M.TEAMS)) {
  test(`${id}: bed is two cells on solid ground`, () => {
    assert.strictEqual(T.bed.length, 2);
    for (const [x, y, z] of T.bed) { assert(solid(x, y - 1, z), `${id} bed floor ${x},${y - 1},${z}`); assert(!solid(x, y, z), `${id} bed cell must be free`); }
  });
  test(`${id}: generator, shop, upgrade stand on the island`, () => {
    for (const k of ['gen', 'shop', 'upgrade', 'spawn']) { const [x, y, z] = T[k]; assert(solid(fl(x), y - 1, fl(z)), `${id}.${k} floor`); assert(!solid(fl(x), y, fl(z)), `${id}.${k} head room`); }
  });
}
test('four diamond generators and one emerald generator (two pads)', () => {
  assert.strictEqual(M.DIAMONDS.length, 4); assert(M.EMERALDS.length >= 1);
  for (const [x, y, z] of [...M.DIAMONDS, ...M.EMERALDS]) assert(solid(fl(x), y - 1, fl(z)));
});
// 只能在 y = 1 这一层走（地面 y = 0）：从每座岛出发按四邻域找连通的地面格子
function region(x0, z0) {
  const seen = new Set([`${x0},${z0}`]), q = [[x0, z0]];
  while (q.length) { const [x, z] = q.pop(); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${z + dz}`; if (!seen.has(k) && solid(x + dx, 0, z + dz)) { seen.add(k); q.push([x + dx, z + dz]); } } }
  return seen;
}
test('islands are separate (gaps must be bridged)', () => {
  const pts = [...Object.values(M.TEAMS).map(T => T.spawn), ...M.DIAMONDS, ...M.EMERALDS.slice(0, 1)];
  const regs = pts.map(p => region(fl(p[0]), fl(p[2])));
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const sameIsland = regs[i].has(`${fl(pts[j][0])},${fl(pts[j][2])}`);
    const bothMid = i >= 8 && j >= 8;
    if (!bothMid) assert(!sameIsland, `islands ${i} and ${j} are connected`);
  }
});
test('gap from blue island to its diamond island is 6–14 blocks', () => {
  const g = M.gap(M.TEAMS.blue.spawn, M.DIAMONDS[M.TEAMS.blue.diamond]);
  assert(g >= 6 && g <= 14, `gap ${g}`);
});
test('beds face the middle', () => {
  for (const T of Object.values(M.TEAMS)) { const [a, b] = T.bed; const d = Math.hypot(b[0], b[2]) - Math.hypot(a[0], a[2]); assert(d < 0, 'foot→head points to centre'); }
});
const { defenseLayers } = await import(pathToFileURL(path.resolve('ep08-bedwars/src/bwmap.js')).href);
test('defense layers wrap the bed, inner layer touches it', () => {
  const T = M.TEAMS.blue, L = defenseLayers(T.bed, ['end_stone', 'glass', 'planks', 'wool_blue'], solid);
  assert.strictEqual(L.length, 4); assert.strictEqual(L[0].cells.length, 8);
  for (const l of L) assert(l.cells.length > 0);
  const all = L.flatMap(l => l.cells.map(c => c.join(','))); assert.strictEqual(new Set(all).size, all.length);
  // 上面一格一定有东西托着
  const set = new Set([...all, ...T.bed.map(c => c.join(','))]); for (const [x, y, z] of L.flatMap(l => l.cells)) if (y > 1) assert(set.has(`${x},${y - 1},${z}`));
  console.log('   layer sizes', L.map(l => l.cells.length).join(' '));
});
console.log(`${n} tests passed`);
