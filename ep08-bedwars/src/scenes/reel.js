// EP08 动作样片（约 15 秒，原样 1080p120）：直走 → 弧线转弯 → 两段路连着走 → 视线在两个敌人之间切换 → 连砍三刀 → 被打一下击退 → 反击 → 转身搭 6 格路。
// 给用户确认"流畅了"再做全片（计划 Task 3 的检查点）。角落标出正在演示的动作。
import * as THREE from 'three';
import { W, H, clamp, env } from '../util.js';
import { makePlayer } from '../entities.js';
import { itemMesh } from '../voxel.js';
import * as O from '../overlay.js';
import * as HUD from '../hud.js';
import * as R from '../levels/motiontest.js';
import { levelWorld, levelSim, playFrame, hud, placedBlocks, blurSamples, once } from './kit.js';
import { mixPreset } from '../world.js';

const sim = () => levelSim(R);
import { blockMesh } from '../voxel.js';
const woolItem = () => { const g = new THREE.Group(), b = blockMesh('wool_blue', 0.36); b.rotation.set(0.5, 0.7, 0); g.add(b); g.userData.block = true; return g; };
const SKY = () => once('reel:sky', () => mixPreset('cine_day', 'cine_morning', 0.35));
function world() {
  return levelWorld(R, { preset: SKY(), focus: [0, 0, -10], shadowSpan: 30, ground: '#4f7a3a', groundY: -1.6, clouds: true, cloudY: 40,
    extra(S) { const sea = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshLambertMaterial({ color: '#3a6aa0' })); sea.rotation.x = -Math.PI / 2; sea.position.y = -12; S.st.add(sea); } });
}
const LABELS = [[0, '走路：晃动无尖角、起步平滑'], [1.6, '弧线转弯：拐弯前自己收油门'], [2.4, '两段路连着走：中间不停'], [4.4, '视线切换：限制角加速度的稳定器'], [6.0, '连击：蓄力 → 挥出 → 收势'], [8.0, '被击退：带起势的缓出抛物线'], [9.0, '反击'], [10.6, '冲刺到缺口边'], [11.6, '转身搭路：蹲下平滑、一格一格接上']];
export const reelScene = {
  trans: 'cut', bars: () => 0, tone: false, glow: 0.12, satGuard: false, look: () => 'contrast(1.04)',
  bloom: () => ({ strength: 0.5, radius: 0.4, threshold: 0.85 }),
  blur: t => blurSamples(sim(), t),
  subLift: () => 120,
  frame(t) {
    const S = world(), G = sim();
    S.st.setPreset(SKY());
    placedBlocks(S, G, t);
    playFrame(S, G, t, { makeModel: m => { const P = makePlayer({ skin: { shirt: '#c8423b', seed: 11 + m.id.length } }); P.hold(itemMesh('sword', 'sword_iron', 0.5)); P.base = '#ffffff'; P.s0 = 1; return P; }, items: { wool_blue: woolItem() } });
    return S.st;
  },
  overlay(g, t, s, st) {
    hud(g, t, sim(), st, { level: 3, slots: [{ icon: 'tile:wool_blue', n: 64 }] });
    let cur = LABELS[0][1]; for (const [t0, l] of LABELS) if (t >= t0) cur = l;
    O.kicker(g, '动作样片 · 1080p 120 帧', 60, 70, 1, { align: 'left', size: 26, spacing: 6, color: '#ffd36a', family: O.FONT.serif, weight: 600 });
    HUD.mcText(g, cur, 60, 120, { size: 32, color: '#ffffff' });
    void W; void H; void clamp; void env;
  },
  cues: () => [],
};
