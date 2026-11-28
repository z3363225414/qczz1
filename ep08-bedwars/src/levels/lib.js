// EP07 关卡公共库（不依赖 THREE：node 里 tools/leveltest.mjs 直接跑模拟自检）。
// 每一关一个模块：export SCENE（时间轴里的场景 id）、CELLS、START、MOBS、ALLIES、plan(G, A, K)，再用这里的 build 建模拟。
// 坐标：y 是方块所在的格子（站在 y + 1）；往北是 −z（yaw 0），往东是 +x。每一关是自己的一个世界（各自的 Stage），互不干扰。

export function makeMap() {
  const CELLS = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  const put = (x, y, z, type) => CELLS.set(key(x, y, z), type);
  const del = (x, y, z) => CELLS.delete(key(x, y, z));
  const get = (x, y, z) => CELLS.get(key(x, y, z));
  const rng3 = (x0, x1) => [Math.min(x0, x1), Math.max(x0, x1)];
  const box = (x0, x1, y0, y1, z0, z1, type) => {
    const [ax, bx] = rng3(x0, x1), [ay, by] = rng3(y0, y1), [az, bz] = rng3(z0, z1);
    for (let x = ax; x <= bx; x++) for (let y = ay; y <= by; y++) for (let z = az; z <= bz; z++) {
      const t = typeof type === 'function' ? type(x, y, z) : type; if (t) put(x, y, z, t);
    }
  };
  const clear = (x0, x1, y0, y1, z0, z1) => { const [ax, bx] = rng3(x0, x1), [ay, by] = rng3(y0, y1), [az, bz] = rng3(z0, z1); for (let x = ax; x <= bx; x++) for (let y = ay; y <= by; y++) for (let z = az; z <= bz; z++) del(x, y, z); };
  // 圆：中心 (cx, cz)，半径 r，y 层，type(x, z, d) → 方块
  const disc = (cx, cz, r, y, type) => { for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) { const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz); if (d <= r) { const t = typeof type === 'function' ? type(x, z, d) : type; if (t) put(x, y, z, t); } } };
  return { CELLS, put, del, get, box, clear, disc };
}

export const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const PASS = new Set(['water', 'wheat_block', 'cherry_petal', 'carpet']);

// 建模拟：mod = { CELLS, START, START_YAW, MOBS, ALLIES, plan, doors? }，A = { L, w, S, t0, t1 }
export function build(Sim, mod, duration, A) {
  const G = { marks: {}, hits: [], openAt: {} };
  const world = { now: 0, solid: (x, y, z) => { const t = mod.CELLS.get(`${x},${y},${z}`); if (!t || PASS.has(t)) return false; const g = mod.GATES && mod.GATES[`${x},${y},${z}`]; return !(g && world.now >= (G.openAt[g] ?? Infinity)); } };
  const sim = new Sim(world, duration);
  G.sim = sim;
  G.me = sim.add({ name: 'me', pos: mod.START, yaw: mod.START_YAW ?? 0, pitch: 0 });
  for (const m of mod.MOBS || []) G[m.id] = sim.add({ name: m.id, pos: m.pos, yaw: m.yaw ?? Math.PI });
  for (const a of mod.ALLIES || []) G[a.id] = sim.add({ name: a.id, pos: a.pos, yaw: a.yaw ?? Math.PI });
  G.mobs = mod.MOBS || [];
  mod.plan(G, A, kit(G, A));
  sim.run();
  // 时间点可以写成函数（要等模拟跑完才知道的，例如 me.when('enter')）
  for (const [k, v] of Object.entries(G.marks)) if (typeof v === 'function') G.marks[k] = v();
  const MOB = Object.fromEntries(G.mobs.map(m => [m.id, m]));
  G.maxHp = id => (id === 'me' ? 20 : MOB[id].hp);
  G.hpAt = (id, t) => Math.max(0, G.maxHp(id) - G.hits.filter(h => h[2] === id && h[0] <= t).reduce((s, h) => s + h[3], 0));
  return G;
}

// 写任务用的小工具（和 EP06 rpg.js 的 walk / fight 一样的手感）
export function kit(G, A) {
  const { me } = G, hits = G.hits;
  const sec = id => A.L(id).start, end = id => A.L(id).end;
  const walk = (t, pts, o = {}) => me.goto(t, pts, o.gait || 'walk', { look: o.look || { path: o.pitch ?? -0.12, w: 4, vmax: 2.2 }, ...o });
  // 一场战斗：怪从 t0 − lead 开始朝我冲；我 t0 迎上去；dts 是我砍中的时间（相对 t0），最后一下砍死；back 是怪砍中我的时间
  const fight = (mob, t0, dts, back = [], o = {}) => {
    const m = G[mob];
    m.chase(t0 - (o.lead ?? 1.4), me, { dist: o.dist ?? 1.6, strafe: 0.15, gait: o.mobGait || 'walk' });
    me.look(t0 - 0.6, { at: m, w: 5, vmax: 2.6 });
    me.chase(t0, m, { dist: o.myDist ?? 2.2, strafe: o.strafe ?? 0.12, gait: 'walk', hold: o.hold });   // EP08：横移幅度 0.35 → 0.12（镜头不再左右晃）
    dts.forEach((dt, i) => { const t = t0 + dt; me.swing(t - 0.05, 'attack'); m.hurtBy(t, me, { power: o.power ?? 6.5, up: o.up ?? 5.5 }); hits.push([t, 'me', mob, o.dmg ? o.dmg[i] : 7]); });
    back.forEach(dt => { const t = t0 + dt; m.swing(t - 0.05, 'attack'); me.hurtBy(t, m, { power: 3.2, up: 3.6 }); hits.push([t, mob, 'me', 2]); });
    const tk = t0 + dts[dts.length - 1];
    if (!o.noDie) m.die(tk + 0.02);
    return tk;
  };
  return { sec, end, walk, fight, hits };
}
