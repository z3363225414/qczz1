// EP08：build 任务（一格一格连续放方块，铺床用）。node tools/test_motion_build.mjs
import assert from 'assert'; import path from 'path';
const { Sim } = await import(path.resolve('ep08-bedwars/src/motion.js'));
const world = { solid: (x, y, z) => y === 0 && Math.abs(x) < 20 && Math.abs(z) < 20 };
const mk = () => { const sim = new Sim(world, 6); const a = sim.add({ name: 'a', pos: [0.5, 1, 0.5], yaw: 0 }); return { sim, a }; };
let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok', name); };
test('places every cell at dt intervals, in order', () => {
  const { sim, a } = mk(); const cells = [[2, 1, 0], [2, 1, 1], [2, 2, 0], [3, 1, 0]];
  a.build(1, cells, 'end_stone', { dt: 0.2 }); sim.run();
  const ev = sim.events.filter(e => e.kind === 'place');
  assert.deepStrictEqual(ev.map(e => [e.x, e.y, e.z]), cells);
  ev.forEach((e, i) => assert(Math.abs(e.t - (1 + 0.2 * i)) < 0.02, `t ${e.t}`));
  assert(ev.every(e => e.block === 'end_stone'));
  assert(a.tasks[0].done);
});
test('skips cells that are already solid without wasting a beat', () => {
  const { sim, a } = mk();
  a.build(1, [[2, 0, 0], [2, 1, 0]], 'glass', { dt: 0.3 }); sim.run();
  const ev = sim.events.filter(e => e.kind === 'place'); assert.strictEqual(ev.length, 1); assert(Math.abs(ev[0].t - 1) < 0.02);
});
test('looks at the middle of the cells unless still', () => {
  const s1 = mk(); s1.a.build(1, [[4, 1, 0], [4, 1, 2]], 'planks', { dt: 0.2 }); s1.sim.run();
  const L = s1.a.looks.find(l => l.at); assert(L, 'look added'); assert.deepStrictEqual(L.at, [4.5, 1.5, 1.5]);
  const s2 = mk(); s2.a.build(1, [[4, 1, 0]], 'planks', { dt: 0.2, still: true }); s2.sim.run();
  assert(!s2.a.looks.some(l => l.at));
});
console.log(`${n} tests passed`);
