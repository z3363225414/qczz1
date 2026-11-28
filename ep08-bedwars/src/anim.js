// EP08 动作曲线（纯函数，不依赖 THREE；node 里 tools/test_anim.mjs 测）。
// 目标：所有曲线一阶导数连续——120 帧下任何"尖角""突然弹出"都看得出来（用户反馈 EP07 走路、攻击都不够流畅）。

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = {
  inOutSine: t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t)),
  outCubic: t => 1 - Math.pow(1 - clamp(t), 3),
  inOutCubic: t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  // 五次平滑（Perlin smootherstep）：两端一阶、二阶导数都是 0
  smoother: t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); },
};

// 视角晃动：原版是 y = −|cos(πw)|·b（每一步落脚处有尖角），这里换成 cos²：周期、波峰位置一样，但处处光滑。
// 左右（x）、侧倾（roll）本来就是光滑的 sin，保留原版的幅度。walked = 走过的距离（原版的 distanceWalkedModified）。
export function bob(walked, amp) {
  if (!amp) return { x: 0, y: 0, roll: 0, pitch: 0 };
  const f = -walked * Math.PI, c = Math.cos(f), cp = Math.cos(f - 0.2);
  return { x: Math.sin(f) * amp * 0.5, y: -c * c * amp * 1.1, roll: Math.sin(f) * amp * 3 * Math.PI / 180, pitch: cp * cp * amp * 5 * Math.PI / 180 };
}

// 挥剑：p 以一次挥动的时长（0.3 秒）为单位；p ∈ [−pre, 0) 蓄力，[0, 1] 挥出，(1, 1 + follow] 收势。
//   pull：手往后收（蓄力）0..1；arc：挥出去的程度 0..1；follow：挥过头再回来的一点余势 0..0.3。三条曲线都连续、起点导数有限。
export const SWING = { dur: 0.3, pre: 0.25, follow: 0.6 };
export function swingPose(p) {
  const { pre, follow } = SWING;
  const pull = p < -pre ? 0 : p < 0 ? Math.sin(Math.PI / 2 * (p + pre) / pre) ** 2 : p < 0.35 ? Math.cos(Math.PI / 2 * p / 0.35) ** 2 : 0;
  const up = ease.smoother(p / 0.55), down = ease.smoother((p - 0.75) / (1 + follow - 0.75));
  const arc = p <= 0 ? 0 : up * (1 - down);
  const fo = p <= 0.55 ? 0 : 0.3 * Math.sin(Math.PI * clamp((p - 0.55) / (0.45 + follow))) ** 2;
  return { pull, arc, follow: fo };
}
// 某个人在 t 时刻的挥剑姿势：把所有正在进行的挥动合起来（arc 取最大、pull / follow 相加再封顶），
// 所以连击时前一刀的收势和后一刀的蓄力重叠也是连续的，手不会在交接时跳回原位；没有在挥就返回 null
export function swingAtPose(swings, t) {
  const d = SWING.dur; let out = null;
  for (const s of swings) {
    const p = (t - s.t) / d; if (p < -SWING.pre || p > 1 + SWING.follow) continue;
    const q = swingPose(p);
    if (!out) out = { p, pull: 0, arc: 0, follow: 0, kind: s.kind };
    out.pull = Math.min(1, out.pull + q.pull); out.arc = Math.max(out.arc, q.arc); out.follow = Math.min(0.3, out.follow + q.follow); out.p = p; out.kind = s.kind;
  }
  return out;
}

// 击退：u ∈ [0, 1] 是这次击退的归一化时间；d 是水平走过的比例（缓出：一开始快、慢慢停），h 是抛物线的高度比例（起落都是 0）
export function knockArc(u) {
  u = clamp(u);
  return { d: 1 - (1 - u) * (1 - u), h: 4 * u * (1 - u) };
}
