// EP07 场景工具箱：EP06 scenes.js 里通用的部分（第一人称的手、怪物动作层、过场样条、对话框 / 卡片 / 提示），原样搬过来改成导出；
// 再加上每一关共用的：建世界（方块 + 远处的地 + 粒子）、战斗特效（砍中火花、剑弧、经验球、伤害数字）、相机（第一人称 + 挨打歪头 + 过场接管）、HUD。
import * as THREE from 'three';
import { W, H, TL, L, clamp, lerp, E, prog, env } from '../util.js';
import { Stage, Voxels, buildVoxelMesh } from '../world.js';
import { makeMob } from '../mobs.js';
import * as F from '../fx.js';
import { makePlayer, Bursts } from '../entities.js';
import { itemMesh } from '../voxel.js';
import * as O from '../overlay.js';
import * as HUD from '../hud.js';
import { once, at } from '../kit.js';
import { sample, placeCamera, swingAt, heldAt, limbs } from '../motion.js';
import { swingAtPose, ease as EZ } from '../anim.js';

export { once, at };

// 第一人称的手（EP08 第三版，按原版第一人称的规则做；用户反馈："武器是往前的，手持应该是靠里的"）：
//   拿着东西时看不到手臂，只画物品。物品的位置 = 原版 ItemInHandRenderer 的右手偏移 (0.56, −0.52, −0.72)（拿出来时往下 0.6）
//   + 物品模型的第一人称右手显示参数：手持类（剑、工具，handheld.json）旋转 [0, −90°, 25°]、平移 [1.13, 3.2, 1.13]/16、缩放 0.68；
//   方块（block.json）旋转 [0, 45°, 0]、缩放 0.4。所以剑柄在右下角，剑刃斜着往左上（往屏幕中间）指。
//   挥剑沿原版的路线（往左下扫、手腕下压），但用光滑的 arc / pull / follow 曲线代替原版的 sin(√p)（起点导数无穷大）。
//   空手时才画手臂（大厅）。
export function makeHand(extra = {}) {
  const PX = 0.9 / 16, D = Math.PI / 180;
  const pl = makePlayer({ skin: { shirt: '#3a7bd5', seed: 2 } });
  const arm = new THREE.Mesh(pl.armR.children[0].geometry, pl.armR.children[0].material);
  const root = new THREE.Group(), sway = new THREE.Group(), equip = new THREE.Group(), swing = new THREE.Group(), grip = new THREE.Group();
  root.add(sway); sway.add(equip); equip.add(swing); swing.add(grip);
  grip.add(arm); arm.position.set(0, -6 * PX, 0);
  // 原版第一人称右手的物品挂点：equip（偏移 + 挥动时的平移）→ vSwing（挥动时的旋转）→ holder（显示参数）→ 物品
  const vEquip = new THREE.Group(), vSwing = new THREE.Group(), holder = new THREE.Group();
  sway.add(vEquip); vEquip.add(vSwing); vSwing.add(holder);
  // 随相机柔和手持补光，确保玩家背光朝向时原版像素剑纹理与金属光泽依然清晰饱满
  const handLight = new THREE.PointLight('#fff8ee', 1.65, 2.4, 1.4);
  handLight.position.set(0.18, 0.28, -0.18);
  root.add(handLight);
  const items = { ...extra, sword_iron: itemMesh('sword', 'sword_iron', 1), sword_diamond: itemMesh('sword', 'sword_diamond', 1), sword_jade: itemMesh('sword', 'sword_jade', 1) };
  let cur = null;
  const q = new THREE.Quaternion(), qa = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
  return {
    group: root,
    update(s, sw, held, bv, dyn = {}) {
      const TV = (typeof window !== 'undefined' && window.__HANDP && window.__HANDP.v) || 0;
      if (held.item !== cur || TV !== this.lastV) {
        this.lastV = TV;
        if (cur && items[cur]) holder.remove(items[cur]);
        cur = held.item;
        const m = cur && items[cur];
        if (m) {
          const blk = m.userData.block, orb = m.userData.orb;
          m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1);
          if (blk) { m.children.forEach(c => { c.rotation.set(0, 0, 0); c.scale.setScalar(1); }); }
          holder.position.set(...(blk ? [0, 0, 0] : orb ? [-0.02, 0.04, 0.04] : [0.05, 0.14, 0.03]));
          const T = (typeof window !== 'undefined' && window.__HANDP) || {};
          // EP08 v4 修正原版《我的世界》第一人称持刀姿势：
          //   SPR.sword 对角线从左下(-X,-Y)指右上(+X,+Y)（45°）。
          //   先绕 Z 轴 +25° 把剑抬起到 70° 修长竖挺（之前写反成 -25° 导致剑平躺在右下角！），
          //   再绕 Y 轴 +58° 使剑刃自然指向前上方并呈现明亮像素剑面与立体边缘，还原原版 MC 手持感！
          holder.rotation.set(...(T.rot || (blk ? [0, -45 * D, 0] : orb ? [0, 14 * D, 0] : [0, 58 * D, 25 * D])), 'XYZ');
          holder.scale.setScalar(blk ? 0.38 : orb ? 0.48 : 0.60);
          holder.add(m);
        }
      }
      const hasItem = !!(cur && items[cur]);
      equip.visible = !hasItem; vEquip.visible = hasItem;
      // 手的动态：转头惯性、走路划弧、呼吸、冲刺压低、砍中顿挫后坐、被打下沉
      const t = dyn.t || 0, yv = clamp((dyn.yawV || 0) / 4, -1, 1), pv = clamp((dyn.pitchV || 0) / 4, -1, 1);
      const run = clamp(((dyn.sp || 0) - 4.4) / 1.3), still = clamp(1 - (dyn.sp || 0) / 1.5);
      const br = Math.sin(t * 1.9) * still, hit = dyn.hitK || 0, hurt = dyn.hurtK || 0;
      sway.rotation.set((s.pitch - s.armPitch) * 0.28 - pv * 0.09 + br * 0.012 + run * 0.06 - hit * 0.14, -(s.yaw - s.armYaw) * 0.28 - yv * 0.14, -yv * 0.08 + bv.roll * 1.4);
      sway.position.set(bv.x * 1.15 - yv * 0.045, bv.y * 1.2 + br * 0.006 - run * 0.025 + pv * 0.025 - hurt * 0.065, hit * 0.065 + run * 0.02);
      const pull = sw ? sw.pull : 0, arc = sw ? sw.arc : 0, fo = sw ? sw.follow : 0;
      if (hasItem) {
        // 原版 Minecraft 第一人称挥剑轨迹：
        //   蓄力(pull)：剑尖微向右上回收蓄势；挥出(arc)：沿前左下方利落斜劈；收势(fo)：柔和回弹归位
        const f1 = arc, f = arc * arc, up = 0.16 * Math.sin(Math.PI * arc);
        vEquip.position.set(0.58 - 0.36 * f1 + 0.05 * pull, -0.56 - 0.58 * (1 - held.equip) + up - 0.08 * f + 0.05 * pull, -0.78 - 0.18 * f1 + 0.04 * pull);
        q.setFromAxisAngle(Y, (42 - 22 * f) * D);
        qa.setFromAxisAngle(Z, (-26 * f1 + 8 * pull) * D); q.multiply(qa);
        qa.setFromAxisAngle(X, (-78 * f1 + 16 * pull - 12 * fo) * D); q.multiply(qa);
        qa.setFromAxisAngle(Y, -42 * D); q.multiply(qa);
        vSwing.quaternion.copy(q);
      } else {
        equip.position.set(0.5, -0.56 - 0.6 * (1 - held.equip), -0.62);
        swing.position.set(-0.24 * arc + 0.05 * pull, 0.10 * Math.sin(arc * Math.PI) + 0.06 * pull, -0.13 * arc + 0.09 * pull);
        swing.rotation.set(-arc * 0.85 + 0.38 * pull + fo * 0.3, -0.38 * arc + fo * 0.25, -arc * 0.4 - 0.12 * pull);
        grip.rotation.set(1.95, 0.42, 0.05);
      }
    },
  };
}

export function poseAgent(P, a, t, o = {}) {
  const kind = o.kind, dead = a.deadAt, s = sample(a, Math.min(t, dead + 0.02)), l = limbs(s), sp0 = swingAtPose(a.swings, t), sw = sp0 ? sp0.arc : null, pull = sp0 ? sp0.pull : 0;
  const sp = Math.hypot(s.vx, s.vz), mv = clamp(sp / 3), seed = o.seed || 0;
  let y = s.y, lean = 0, roll = 0;
  if (o.rise !== undefined) { const k = clamp((t - o.rise) / 1.3); y -= (1 - E.outCubic(k)) * 1.9; lean += (1 - k) * 0.5; roll += Math.sin(t * 14) * 0.08 * (1 - k); }
  at(P, s.x, y, s.z, Math.PI - s.body);
  P.legR.rotation.set(l.legR, 0, 0); P.legL.rotation.set(l.legL, 0, 0);
  P.armR.rotation.set(l.armR, 0, 0.05); P.armL.rotation.set(l.armL, 0, -0.05);
  P.armR.rotation.y = 0; P.armL.rotation.y = 0;
  let d = s.yaw - s.body; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  let hx = -s.pitch, hy = -d, hz = 0;
  const idle = clamp(1 - mv * 2) * (o.aggro === undefined || t < o.aggro ? 1 : 0.3);
  hy += idle * 0.55 * Math.sin(t * 0.7 + seed * 1.7) * Math.sin(t * 0.23 + seed);       // 没进入战斗前：东张西望
  if (kind === 'zombie' || kind === 'minion') {
    const fl = kind === 'minion' ? 1.6 : 1;
    P.armR.rotation.x = -1.45 + l.armR * 0.2 + 0.12 * Math.sin(t * 2.3 * fl + seed); P.armL.rotation.x = -1.45 + l.armL * 0.2 + 0.12 * Math.sin(t * 2.1 * fl + seed + 1);
    roll += Math.sin(s.walked * 1.3 + seed) * 0.09 * (0.4 + mv) + 0.03 * Math.sin(t * 1.4 + seed);
    hz = 0.18 * Math.sin(t * 0.9 + seed); lean += 0.12;
    if (sp0) { const k = sw; lean += 0.4 * k - 0.15 * pull; P.armR.rotation.x = -1.45 - 0.7 * k + 0.4 * pull; P.armL.rotation.x = -1.45 - 0.7 * k + 0.4 * pull; }   // 先往后缩一下，再往前一扑
    if (kind === 'minion') y += Math.abs(Math.sin(t * 9 + seed)) * 0.28 * mv;                 // 小妖：一蹦一蹦
  }
  if (kind === 'skeleton') {
    roll += 0.04 * Math.sin(t * 1.7 + seed);
    for (const sh of o.shots || []) {
      const u = (t - (sh.t - 1.2)) / 1.75; if (u < 0 || u > 1) continue;
      const aim = E.outCubic(clamp(u / 0.18)) * (1 - clamp((u - 0.88) / 0.12)), draw = clamp((u - 0.18) / 0.5), rel = t >= sh.t;
      P.armR.rotation.x = lerp(P.armR.rotation.x, -Math.PI / 2 - s.pitch, aim); P.armR.rotation.y = lerp(0, 0.1, aim);
      P.armL.rotation.x = lerp(P.armL.rotation.x, -Math.PI / 2 - s.pitch, aim); P.armL.rotation.y = lerp(0, rel ? 0.2 : 0.2 + 0.7 * draw, aim);
      lean += (rel ? -0.1 * (1 - clamp((t - sh.t) / 0.3)) : 0);
    }
  }
  if (kind === 'boss') {
    P.body.scale.set(1, 1 + 0.018 * Math.sin(t * 2.2), 1);                          // 呼吸
    roll += 0.05 * Math.sin(t * 1.1) + Math.sin(s.walked * 0.9) * 0.06 * mv;          // 走起来很沉，左右晃
    lean += 0.05;
    for (const th of o.slams || []) {
      const w0 = th - 0.7;
      if (t >= w0 && t < th - 0.08) { const k = E.outCubic((t - w0) / 0.62); P.armR.rotation.x = -3.0 * k; P.armL.rotation.x = -2.7 * k; lean -= 0.22 * k; hx -= 0.25 * k; }
      else if (t >= th - 0.08 && t < th + 0.5) { const k = E.outCubic(clamp((t - th + 0.08) / 0.12)), back = clamp((t - th - 0.15) / 0.35); P.armR.rotation.x = lerp(-3.0, -0.5, k) * (1 - back) + P.armR.rotation.x * back; P.armL.rotation.x = lerp(-2.7, -0.6, k) * (1 - back); lean += 0.35 * k * (1 - back); }
    }
    if (o.roar !== undefined && t >= o.roar - 0.4 && t < o.roar + 1.8) {
      const k = Math.min(E.outCubic(clamp((t - o.roar + 0.4) / 0.4)), clamp((o.roar + 1.8 - t) / 0.4));
      hx = lerp(hx, -0.7, k); lean -= 0.25 * k; P.armR.rotation.z = lerp(0.05, 1.3, k); P.armL.rotation.z = lerp(-0.05, -1.3, k); P.armR.rotation.x *= 1 - k; P.armL.rotation.x *= 1 - k;
      roll += 0.04 * Math.sin(t * 40) * k;
    } else { P.armR.rotation.z = 0.05; P.armL.rotation.z = -0.05; }
    if (o.raise) { const k = o.raise; P.armR.rotation.x = lerp(P.armR.rotation.x, -2.9, k); }
  }
  if (sp0 && kind !== 'zombie' && kind !== 'minion' && kind !== 'boss') { const k = sw; P.armR.rotation.x = -1.6 * k - 0.2 * (k + pull) - 0.9 * pull; P.armR.rotation.y = -0.4 * k + 0.2 * pull; }   // 举剑蓄力 → 劈下来
  // 挨打：往后一仰
  // 挨打：0.05 秒内往后仰过去（不是瞬间），再用 0.5 秒缓缓回来；身体压扁一点再弹回（受击形变）
  let squash = 0;
  for (const kk of a.kicks) if (t >= kk.t && t < kk.t + 0.55) { const u = t - kk.t, e = u < 0.05 ? EZ.smoother(u / 0.05) : 1 - EZ.smoother((u - 0.05) / 0.5); lean -= 0.4 * e; hx += 0.2 * e; squash = Math.max(squash, e); }
  if (o.cheer) { const c = o.cheer, ph = t * 7 + seed * 2; P.armR.rotation.set(0, 0, 2.6 * c + 0.25 * Math.sin(ph)); P.armL.rotation.set(0, 0, -2.6 * c - 0.25 * Math.sin(ph + 1)); y += Math.abs(Math.sin(ph * 0.5)) * 0.35 * c; hx -= 0.25 * c; }
  P.group.position.y = y;
  P.head.rotation.set(hx, hy, hz);
  P.body.position.y = 0; P.body.rotation.set(lean, 0, roll);
  if (kind !== 'boss') P.body.scale.set(1 + 0.05 * squash, 1 - 0.08 * squash, 1 + 0.05 * squash);
  const hurt = a.kicks.some(k => t >= k.t && t < k.t + 0.5) || t >= dead;
  P.material.color.set(hurt ? '#ff6060' : (P.base || '#ffffff'));
  if (P.cape) P.cape.rotation.x = 0.15 + 0.12 * Math.sin(t * 3.1) + Math.min(0.5, sp * 0.12) + Math.max(0, -lean) * 0.8;
  if (t >= dead) { const k = E.inCubic(clamp((t - dead) / 0.5)); P.body.rotation.z = k * Math.PI / 2; P.body.position.y = k * 0.1; const g = clamp((t - dead - 0.5) / 0.3); P.group.scale.setScalar((P.s0 || 1) * (1 - 0.6 * g)); }
  else P.group.scale.setScalar(P.s0 || 1);
  P.group.visible = t < dead + 0.78 && (o.from === undefined || t >= o.from);
  return s;
}

export function cat(p0, p1, p2, p3, u) { const u2 = u * u, u3 = u2 * u; return p1.map((_, i) => 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * u + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * u2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * u3)); }

export function spline(keys, k) { const n = keys.length - 1, f = clamp(k) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i; const g = j => keys[Math.max(0, Math.min(n, j))]; return cat(g(i - 1), g(i), g(i + 1), g(i + 2), u); }

export const eyeOf = (a, t) => { const s = sample(a, t), cp = Math.cos(s.pitch); return { pos: [s.x, s.y + s.eye, s.z], tgt: [s.x + Math.sin(s.yaw) * cp * 6, s.y + s.eye + Math.sin(s.pitch) * 6, s.z - Math.cos(s.yaw) * cp * 6] }; };

export const mixv = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

export function toast(g, t, t0, title, line, icon, o = {}) {
  const dur = o.dur ?? 4.2, k = E.outCubic(prog(t, t0, 0.35)) * (1 - E.inOutSine(prog(t, t0 + dur - 0.4, 0.4)));
  if (k <= 0) return;
  const w = 560, h = 104, x = W - 24 - w * k, y = 26;
  g.save();
  g.fillStyle = 'rgba(33,33,33,0.96)'; g.fillRect(x, y, w, h);
  g.fillStyle = '#555555'; g.fillRect(x, y, w, 4); g.fillRect(x, y + h - 4, w, 4); g.fillRect(x, y, 4, h); g.fillRect(x + w - 4, y, 4, h);
  O.pixelIcon(g, icon, x + 56, y + h / 2, 56);
  HUD.mcText(g, title, x + 104, y + 42, { size: 28, color: o.color || '#ffff55' });
  HUD.mcText(g, line, x + 104, y + 82, { size: 28, color: '#ffffff' });
  g.restore();
}

export function card(g, t, t0, t1, kicker, text, o = {}) {
  const a = env(t, t0, t1, 0.35, 0.35);
  if (a <= 0) return;
  const x = 40, y = o.y ?? 40;
  O.setFont(g, o.size || 34, O.FONT.serif, 600);
  const w = Math.max(g.measureText(text).width, O.measure(g, kicker, 20, O.FONT.sans, 700) * 1.25) + 64;
  g.save(); g.globalAlpha = a;
  g.fillStyle = 'rgba(8,10,16,0.72)'; g.fillRect(x, y, w, 112);
  g.fillStyle = O.COL.brass; g.fillRect(x, y, 4, 112);
  O.kicker(g, kicker, x + 28, y + 38, 1, { align: 'left', size: 20, spacing: 4, color: O.COL.brass });
  O.txt(g, text, x + 28, y + 86, { size: o.size || 34, family: O.FONT.serif, weight: 600, color: O.COL.bone, shadow: false });
  g.restore();
}

export function dialog(g, t, t0, t1, name, text) {
  const a = env(t, t0, t1, 0.2, 0.3); if (a <= 0) return;
  const n = Math.floor(clamp((t - t0 - 0.2) / 0.06, 0, text.length));
  const w = 980, h = 150, x = W / 2 - w / 2, y = 120;
  g.save(); g.globalAlpha = a;
  g.fillStyle = 'rgba(12,10,20,0.78)'; g.fillRect(x, y, w, h);
  g.fillStyle = '#c9a227'; g.fillRect(x, y, w, 4); g.fillRect(x, y + h - 4, w, 4);
  HUD.mcText(g, `[${name}]`, x + 32, y + 50, { size: 32, color: '#ffd36a' });
  HUD.mcText(g, text.slice(0, n), x + 32, y + 104, { size: 34, color: '#ffffff' });
  g.restore();
}

export function actionBar(g, t, t0, str, color = '#ffaa00', dur = 2.4) {
  const a = env(t, t0, t0 + dur, 0.15, 0.4); if (a <= 0) return;
  g.save(); g.globalAlpha = a; HUD.mcText(g, str, W / 2, H * 0.6, { size: 34, color, align: 'center' }); g.restore();
}

export const project = (st, x, y, z) => { const v = new THREE.Vector3(x, y, z).project(st.camera); return v.z > 1 ? null : [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };

// =================================================================== EP07：每一关共用的部分
import { Sim } from '../motion.js';
import { SCENE, wordTime } from '../util.js';

// 一关的模拟（按真时间轴；关卡模块见 src/levels/*.js）
export function levelSim(mod) {
  return once('sim:' + mod.SCENE, () => {
    const sc = SCENE[mod.SCENE];
    return mod.build(Sim, TL.duration + 1, { L, w: wordTime, S: id => SCENE[id], t0: sc.start, t1: sc.end });
  });
}

// 一关的世界：方块（mod.CELLS，skip 里的类型另做）、远处的地、粒子；o.extra(S) 加这一关自己的东西
export function levelWorld(mod, o = {}) {
  return once('world:' + mod.SCENE, () => {
    const st = new Stage({ preset: o.preset || 'cine_day', focus: o.focus || [0, 0, 0], shadowSpan: o.shadowSpan || 34, clouds: o.clouds ?? false, cloudY: o.cloudY || 90 });
    st.scene.add(st.camera);
    const skip = o.skip || new Set();
    const v = new Voxels();
    const skipCells = o.skipCells || new Set(Object.keys(mod.GATES || {}));
    for (const [k, type] of mod.CELLS) { if (skip.has(type) || skipCells.has(k)) continue; const [x, y, z] = k.split(',').map(Number); v.set(x, y, z, type); }
    st.add(buildVoxelMesh(v));
    if (o.ground) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshLambertMaterial({ color: o.ground })); m.rotation.x = -Math.PI / 2; m.position.set(0, o.groundY ?? -1.6, 0); m.receiveShadow = true; st.add(m); }
    const S = { st, v, mod, fx: new Bursts(1600), glow: new F.Glow(o.glowMax || 6000) };
    st.add(S.fx.mesh); st.add(S.glow.points);
    if (o.extra) o.extra(S);
    return S;
  });
}

// 怪的模型和动作选项（第一次用到时建）
export function ensureModels(S, G, o = {}) {
  if (S.models) return;
  S.models = {}; S.mobOpt = {};
  for (const m of G.mobs) {
    const P = (o.makeModel && o.makeModel(m)) || makeMob(m.kind); S.st.add(P); S.models[m.id] = P;
    const a = G[m.id], ch = a.tasks.find(k => k.kind === 'chase');
    S.mobOpt[m.id] = { kind: m.poseAs || m.kind, seed: m.id.charCodeAt(m.id.length - 1) + m.id.length * 3, aggro: ch ? ch.t0 : undefined, from: m.from, rise: m.rise,
      shots: (G.shots || []).filter(q => q.from === m.id), slams: m.boss ? G.hits.filter(h => h[1] === m.id).map(h => h[0]) : [], roar: m.roar };
  }
}

// 战斗特效（全部挂在模拟出来的事件上）：砍中火花 + 重击金星、剑弧（挂在相机上）、击杀经验球、死亡白烟、Boss 砸地冲击波、镜头抖动
export function combatFX(S, G) {
  if (S.cfx) return S.cfx;
  const { st, glow } = S;
  const eye = t => { const s = sample(G.me, t); return [s.x, s.y + 1.3, s.z]; };
  const posOf = (id, t) => { const s = sample(G[id], Math.min(t, G[id].deadAt)); return [s.x, s.y, s.z]; };
  const bossIds = new Set(G.mobs.filter(m => m.boss).map(m => m.id));
  const hy = id => (bossIds.has(id) ? 2.6 : 1.3);
  const myHits = G.hits.filter(h => h[1] === 'me');
  const hurtHits = G.hits.filter(h => h[2] === 'me');
  myHits.forEach(([t, , tgt, dmg], i) => {
    const p = posOf(tgt, t), c = [p[0], p[1] + hy(tgt), p[2]];
    // EP08 v4 饱满打击感：高亮白金暴击星花 + 冰蓝锐刃火花 + 明显红白受击粒
    glow.emit(t, 0.55, 34, F.P.burst(c, 4.6, 4.8, 0.22), ['#ffffff', '#ffe990', '#ffd36a', '#7ef6ff'], 100 + i);
    if (dmg >= 7) glow.emit(t, 0.72, 26, F.P.burst(c, 5.8, 3.6, 0.24), ['#ffd36a', '#ffae30', '#ffffff'], 300 + i);
    S.fx.add(t, c, { n: 18, speed: 2.2, gravity: 7.5, size: 0.085, colors: ['#ff5555', '#ffd36a', '#ffffff'], seed: 400 + i, life: 0.55 });
  });
  for (const m of G.mobs) {
    const a = G[m.id]; if (a.deadAt === Infinity || m.offscreen) continue;   // EP08：画面外被击杀的不出特效
    const p = posOf(m.id, a.deadAt), c = [p[0], p[1] + 0.6, p[2]], t0 = a.deadAt + 0.8;
    if (!m.noOrbs) glow.emit(t0, 1.3, m.boss ? 60 : 9, F.P.homing(c, dt => eye(t0 + dt), 0.16), ['#b8ff50', '#f0ff70', '#80ff40'], 500 + m.id.length * 7 + m.id.charCodeAt(m.id.length - 1));
    S.fx.add(a.deadAt + 0.7, c, { n: m.boss ? 160 : 38, speed: m.boss ? 3 : 1.9, gravity: -0.8, size: m.boss ? 0.16 : 0.12, colors: m.boss ? ['#ffd36a', '#fff2b0', '#ffffff'] : ['#ffffff', '#ffe9a0', '#7ef6ff'], seed: 600 + m.id.charCodeAt(m.id.length - 1), life: 1.0, up: 0.65 });
  }
  const slams = G.hits.filter(h => bossIds.has(h[1])).map(h => ({ t: h[0] - 0.05, id: h[1] }));
  const slamRings = slams.map(() => { const m = F.makeRing('#c070ff'); st.add(m); return m; });
  const warn = slams.map(() => { const m = F.makeRune('#ff3030'); st.add(m); return m; });
  slams.forEach((s, i) => { const p = posOf(s.id, s.t); glow.emit(s.t, 0.8, 40, F.P.burst([p[0], p[1] + 0.3, p[2]], 4, 6, 0.2), ['#8a6a5a', '#b09080', '#c070ff'], 800 + i); });
  const arcs = [F.makeArc('#88d8f8'), F.makeArc('#e4be64')], bigArc = F.makeArc('#f0c858');
  [...arcs, bigArc].forEach(m => { if (m.material) m.material.opacity = 0.68; st.camera.add(m); });
  const finals = new Set(G.mobs.filter(m => m.boss).map(m => G[m.id].deadAt - 0.02));
  const pvpKills = new Set(G.mobs.filter(m => !m.boss && !m.offscreen && G[m.id].deadAt < Infinity).map(m => G[m.id].deadAt));
  S.cfx = {
    slams,
    update(t) {
      arcs.forEach(m => { m.visible = false; }); bigArc.visible = false;
      myHits.forEach(([ht, , , dmg], i) => { if (t >= ht - 0.07 && t < ht + 0.22) (finals.has(ht) || dmg >= 10 ? F.arcAt(bigArc, t, ht - 0.07, 0.28, false, 1.45) : F.arcAt(arcs[i % 2], t, ht - 0.07, 0.24, i % 2 === 1, 1.2)); });
      slams.forEach((s, i) => { const p = posOf(s.id, s.t); F.ringAt(slamRings[i], t, s.t, 0.7, [p[0], p[1] + 0.08, p[2]], 0.6, 7, 0.9); F.runeAt(warn[i], t, s.t - 0.75, s.t, [p[0], p[1] + 0.06, p[2] - 1.2], 3.2, 0.8); });
      let sh = 0;
      for (const s of slams) sh = Math.max(sh, 0.12 * env(t, s.t, s.t + 0.35, 0.02, 0.33));
      for (const tf of finals) sh = Math.max(sh, 0.18 * env(t, tf, tf + 0.6, 0.02, 0.5));
      // EP08 v4 饱满打击震屏：每次 PvP 劈砍命中触发干脆利落的微震，终结击杀额外加重！
      for (const [ht, , , dmg] of myHits) if (t >= ht && t < ht + 0.18) sh = Math.max(sh, (dmg >= 9 ? 0.085 : 0.052) * Math.pow(1 - (t - ht) / 0.18, 2));
      for (const [ht] of hurtHits) if (t >= ht && t < ht + 0.22) sh = Math.max(sh, 0.068 * Math.pow(1 - (t - ht) / 0.22, 2));
      for (const tk of pvpKills) if (t >= tk && t < tk + 0.32) sh = Math.max(sh, 0.095 * Math.pow(1 - (t - tk) / 0.32, 2));
      return sh;
    },
  };
  return S.cfx;
}

// 每一帧：摆怪、放相机（第一人称；cut(t) 返回 {pos, tgt, fov} 时由过场接管）、手、特效。返回 { st, cut, me }
export function playFrame(S, G, t, o = {}) {
  const st = S.st;
  ensureModels(S, G, o);
  for (const m of G.mobs) poseAgent(S.models[m.id], G[m.id], t, { ...S.mobOpt[m.id], ...(o.mobOpt ? o.mobOpt(m, t) : {}) });
  const me = sample(G.me, t);
  let roll = 0; for (const kk of G.me.kicks) if (t >= kk.t && t < kk.t + 0.5) { const k = 1 - (t - kk.t) / 0.5; roll = -Math.sin(k * k * k * k * Math.PI) * 14 * Math.PI / 180; }
  const bv = placeCamera(st.camera, me, { roll });
  const cut = o.cut ? o.cut(t) : null;
  if (cut) { st.camera.rotation.order = 'YXZ'; st.camera.position.set(...cut.pos); st.camera.lookAt(...cut.tgt); st.camera.updateMatrixWorld(); }
  const fov = (cut && cut.fov) || 70;
  if (st.camera.fov !== fov) { st.camera.fov = fov; st.camera.updateProjectionMatrix(); }
  st.focus.set(cut ? cut.tgt[0] : me.x, cut ? cut.tgt[1] - 2 : me.y, cut ? cut.tgt[2] : me.z); st.placeSun();
  if (!S.hand) { S.hand = makeHand(o.items || {}); st.camera.add(S.hand.group); }
  S.hand.group.visible = !cut;
  // 手的动态：转头角速度（前后 25 毫秒差分，模拟是光滑的）、速度、砍中 / 被打的衰减量
  const m0 = sample(G.me, t - 0.025), m1 = sample(G.me, t + 0.025);
  let dyw = m1.yaw - m0.yaw; while (dyw > Math.PI) dyw -= 2 * Math.PI; while (dyw < -Math.PI) dyw += 2 * Math.PI;
  let hitK = 0; for (const h of G.hits) if (h[1] === 'me' && t >= h[0]) hitK = Math.max(hitK, Math.exp(-(t - h[0]) / 0.07) * clamp((t - h[0]) / 0.015));
  let hurtK = 0; for (const k of G.me.kicks) if (t >= k.t) hurtK = Math.max(hurtK, Math.sin(Math.PI * clamp((t - k.t) / 0.35)));
  S.hand.update(me, swingAtPose(G.me.swings, t), heldAt(G.me, t), bv, { t, yawV: dyw / 0.05, pitchV: (m1.pitch - m0.pitch) / 0.05, sp: Math.hypot(me.vx, me.vz), hitK, hurtK });
  S.fx.update(t);
  const shake = combatFX(S, G).update(t) + (o.shake ? o.shake(t) : 0);
  S.glow.update(t);
  if (shake > 0) { st.camera.translateX(Math.sin(t * 91) * shake * (cut ? 0.6 : 1)); st.camera.translateY(Math.sin(t * 77 + 1) * shake * 0.7 * (cut ? 0.6 : 1)); }
  return { st, cut, me };
}

// HUD：准星、快捷栏（血、经验）、怪头上的名字和血条、伤害数字、Boss 血条
export function hud(g, t, G, st, o = {}) {
  HUD.crosshair(g, 0.9);
  const held = heldAt(G.me, t).item;
  HUD.hotbar(g, [held ? { icon: held.startsWith('sword') ? `sprite:sword:${held}` : `tile:${held}` } : null, ...(o.slots || [{ icon: 'sprite:apple:apple', n: 5 }])], 0, { hearts: G.hpAt('me', t) / 2, xp: clamp(o.xp ?? ((t / TL.duration) * 3.3) % 1), level: o.level ?? 1 });
  for (const m of G.mobs) {
    if (m.boss) continue;
    const a = G[m.id]; if (t >= a.deadAt + 0.6 || (m.from !== undefined && t < m.from + 0.4)) continue;
    const s = sample(a, Math.min(t, a.deadAt));
    const p = project(st, s.x, s.y + (m.labelY || 2.3), s.z); if (!p) continue;
    const d = Math.hypot(s.x - st.camera.position.x, s.z - st.camera.position.z); if (d > 15) continue;
    const hp = G.hpAt(m.id, t), k = clamp(1.4 - d / 15);
    g.save(); g.globalAlpha = k;
    HUD.mcText(g, `${m.name}  ${hp}/${m.hp}`, p[0], p[1], { size: 26, color: hp < m.hp / 2 ? '#ff5555' : '#ffffff', align: 'center' });
    g.restore();
  }
  const bossIds = new Set(G.mobs.filter(m => m.boss).map(m => m.id));
  for (const [tt, who, tgt, dmg] of G.hits) {
    if (who !== 'me' || t < tt || t > tt + 0.9) continue;
    const s = sample(G[tgt], tt), u = (t - tt) / 0.9, p = project(st, s.x + 0.3, s.y + (bossIds.has(tgt) ? 3.4 : 2.0) + u * 0.8, s.z); if (!p) continue;
    g.save(); g.globalAlpha = 1 - u * u;
    HUD.mcText(g, `-${dmg}`, p[0], p[1], { size: 40 - u * 8, color: dmg >= 15 ? '#ffaa00' : '#ffff55', align: 'center' });
    g.restore();
  }
  for (const m of G.mobs) {
    if (!m.boss) continue;
    const a = env(t, m.barFrom ?? -1, G[m.id].deadAt + 1.2, 0.3, 0.4); if (a <= 0) continue;
    const hp = G.hpAt(m.id, t) / m.hp, w = 760, x = W / 2 - w / 2, y = 64;
    g.save(); g.globalAlpha = a;
    HUD.mcText(g, m.name, W / 2, y - 12, { size: 30, color: '#ffffff', align: 'center' });
    g.fillStyle = m.barBack || '#3a1030'; g.fillRect(x, y, w, 16); g.fillStyle = m.barColor || '#d0308a'; g.fillRect(x, y, w * hp, 16);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y, w * hp, 4);
    g.restore();
  }
}

// 屏幕闪一下（打雷、终结技、升级）
export function flash(g, t, t0, dur, rgb, a0) { const k = 1 - (t - t0) / dur; if (k > 0 && k <= 1) { g.fillStyle = `rgba(${rgb},${a0 * k * k})`; g.fillRect(0, 0, W, H); } }

// 关卡标题（进门后：地图名 + 作者 + 年份，像 RPG 地图里的区域标题）
export function areaTitle(g, t, t0, t1, big, small, o = {}) {
  const a = env(t, t0, t1, 0.5, 0.6); if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  const y = o.y ?? 250;
  const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(8,6,4,0)'); gr.addColorStop(0.5, 'rgba(8,6,4,0.62)'); gr.addColorStop(1, 'rgba(8,6,4,0)');
  g.fillStyle = gr; g.fillRect(0, y - 110, W, 170);
  O.kicker(g, small, W / 2, y - 62, 1, { size: 26, spacing: 12, color: o.color || '#ffd36a', family: O.FONT.serif, weight: 600 });
  O.txt(g, big, W / 2, y + 22, { size: o.size || 78, family: O.FONT.serif, weight: 900, color: '#fff6dc', spacing: 8, align: 'center', shadowBlur: 24, shadowColor: o.shadow || 'rgba(255,190,60,0.5)' });
  const wv = 560 * E.outCubic(prog(t, t0 + 0.2, 0.9)); g.fillStyle = o.color || '#c9a227'; g.fillRect(W / 2 - wv / 2, y + 44, wv, 3);
  g.restore();
}

// =================================================================== EP08：搭路 / 垫高放下的方块（模拟里的 place 事件）
// 每一块在放下的时刻出现，0.08 秒里从 0.6 倍弹到 1 倍（"咔哒"一下接上），破坏的方块（break 事件）在那一刻消失
import { blockMesh } from '../voxel.js';
export function placedBlocks(S, G, t) {
  if (!S.placed) {
    S.placed = G.sim.events.filter(e => e.kind === 'place').map(e => { const m = blockMesh(e.block || 'wool_blue', 1); m.position.set(e.x + 0.5, e.y + 0.5, e.z + 0.5); m.castShadow = m.receiveShadow = true; S.st.add(m);
      const br = G.sim.events.find(b => b.kind === 'break' && b.x === e.x && b.y === e.y && b.z === e.z && b.t > e.t); return { m, t: e.t, end: br ? br.t : Infinity }; });
  }
  for (const b of S.placed) { const u = (t - b.t) / 0.08; b.m.visible = u >= 0 && t < b.end; if (b.m.visible) b.m.scale.setScalar(0.6 + 0.4 * EZ.outCubic(Math.min(1, u)) + 0.06 * Math.sin(Math.min(1, u) * Math.PI)); }
}

// 这一帧要不要动态模糊：快速转头（> 90°/秒）、挥剑、冲刺 → 4 个子帧
export function blurSamples(G, t) {
  const a = sample(G.me, t - 1 / 240), b = sample(G.me, t + 1 / 240);
  let dy = b.yaw - a.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
  const turn = Math.hypot(dy, b.pitch - a.pitch) * 120 * 180 / Math.PI;
  const sw = swingAtPose(G.me.swings, t), sp = Math.hypot(a.vx, a.vz);
  return turn > 90 || (sw && sw.arc > 0.05 && sw.arc < 0.98) || sp > 5 ? 4 : 1;
}
