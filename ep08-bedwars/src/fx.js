// EP06 第四轮：RPG 的技能特效（全部是“给定时间 t 算出样子”的纯函数，渲染哪一帧都一样，分段渲染不会对不上）。
// - Glow：发光粒子（加法混合、不受光照），每个效果是一个“发射器”：t0、位置、粒子怎么动（函数），寿命
// - ring / rune / pillar / arc / orb：冲击波环、法阵、光柱、剑弧、能量球
import * as THREE from 'three';
import { rng, clamp, E } from './util.js';

const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false };

// ---------------------------------------------------------------- 发光粒子
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Glow {
  constructor(max = 4000) {
    this.max = max;
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.siz = new Float32Array(max);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.siz, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: dotTexture() }, scale: { value: 1080 / 2 } },
      vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; uniform float scale; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec3 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.a, t.a); }',
      ...add,
    });
    this.points = new THREE.Points(this.geo, mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    this.list = [];
  }
  // fn(i, u, r, out) → 第 i 个粒子在归一化时间 u（0..1）的位置写进 out=[x,y,z]，返回 [大小, 亮度]；n 个粒子
  emit(t0, life, n, fn, colors, seed = 1) { this.list.push({ t0, life, n, fn, colors: colors.map(c => new THREE.Color(c)), seed }); return this; }
  update(t) {
    let k = 0; const out = [0, 0, 0];
    for (const e of this.list) {
      const dt = t - e.t0; if (dt < 0 || dt > e.life) continue;
      const r = rng(e.seed);
      for (let i = 0; i < e.n && k < this.max; i++) {
        const rr = [r(), r(), r(), r(), r()];
        const res = e.fn(i, dt / e.life, rr, out, dt); if (!res) continue;
        const [s, b] = res; if (s <= 0 || b <= 0) continue;
        this.pos.set(out, k * 3);
        const c = e.colors[Math.floor(rr[4] * e.colors.length)];
        this.col[k * 3] = c.r * b; this.col[k * 3 + 1] = c.g * b; this.col[k * 3 + 2] = c.b * b;
        this.siz[k] = s; k++;
      }
    }
    this.geo.setDrawRange(0, k);
    for (const a of ['position', 'color', 'size']) this.geo.attributes[a].needsUpdate = true;
  }
}

// 常用的粒子动作
export const P = {
  // 炸开：从中心往外，带重力
  burst: (c, speed = 4, grav = 6, size = 0.18) => (i, u, r, o, dt) => { const th = r[0] * 6.283, ph = Math.acos(2 * r[1] - 1), sp = speed * (0.4 + r[2] * 0.8); o[0] = c[0] + Math.sin(ph) * Math.cos(th) * sp * dt; o[1] = c[1] + Math.cos(ph) * sp * dt * 0.8 + 1.5 * dt - 0.5 * grav * dt * dt; o[2] = c[2] + Math.sin(ph) * Math.sin(th) * sp * dt; return [size * (1 - u * u), 1 - u]; },
  // 往上升的光点（光柱、升级）
  rise: (c, rad = 0.8, h = 3, size = 0.14) => (i, u, r, o) => { const th = r[0] * 6.283, rr = rad * Math.sqrt(r[1]), k = (u * (0.8 + r[2] * 0.6) + r[3] * 0.3) % 1; o[0] = c[0] + Math.cos(th) * rr; o[1] = c[1] + k * h; o[2] = c[2] + Math.sin(th) * rr; return [size * (1 - k * 0.6), Math.sin(k * Math.PI) * (1 - u)]; },
  // 绕着转着往上（升级）
  spiral: (c, rad = 1.0, h = 3.2, size = 0.16) => (i, u, r, o) => { const ph = r[0] * 6.283 + u * 9, k = (u + r[1] * 0.5) % 1; o[0] = c[0] + Math.cos(ph) * rad * (1 - k * 0.4); o[1] = c[1] + k * h; o[2] = c[2] + Math.sin(ph) * rad * (1 - k * 0.4); return [size * (1 - k), Math.sin(k * Math.PI) * (1 - u * u)]; },
  // 飘落（花瓣）：在一个盒子里慢慢落、左右摆
  drift: (box, fall = 1.2, size = 0.12) => (i, u, r, o, dt) => { const T = 9 + r[2] * 6, k = ((dt / T) + r[3]) % 1; o[0] = box[0][0] + r[0] * (box[1][0] - box[0][0]) + Math.sin(dt * 1.3 + r[1] * 9) * 0.8; o[1] = box[1][1] - k * (box[1][1] - box[0][1]); o[2] = box[0][2] + r[1] * (box[1][2] - box[0][2]) + Math.cos(dt * 1.1 + r[0] * 7) * 0.6; return [size, Math.min(1, Math.min(k, 1 - k) * 6)]; },
  // 萤火虫：在一个盒子里慢慢游荡、一闪一闪
  wander: (box, size = 0.12) => (i, u, r, o, dt) => { o[0] = box[0][0] + (box[1][0] - box[0][0]) * (0.5 + 0.5 * Math.sin(dt * 0.3 * (0.5 + r[0]) + r[1] * 9)); o[1] = box[0][1] + (box[1][1] - box[0][1]) * (0.5 + 0.5 * Math.sin(dt * 0.45 * (0.5 + r[2]) + r[3] * 9)); o[2] = box[0][2] + (box[1][2] - box[0][2]) * (0.5 + 0.5 * Math.sin(dt * 0.27 * (0.5 + r[3]) + r[0] * 9)); return [size, 0.35 + 0.65 * Math.max(0, Math.sin(dt * 2.4 + r[4] * 20))]; },
  // 火苗：从一个点往上冒、缩小
  flame: (c, size = 0.12) => (i, u, r, o, dt) => { const k = ((dt * 1.6) + r[0]) % 1; o[0] = c[0] + (r[1] - 0.5) * 0.15 * (1 + k); o[1] = c[1] + k * 0.45; o[2] = c[2] + (r[2] - 0.5) * 0.15 * (1 + k); return [size * (1 - k), 1 - k]; },
  // 从 a 飞向 b（经验球）：先弹出去一点，再被吸过去
  homing: (a, bFn, size = 0.14) => (i, u, r, o, dt) => { const b = bFn(dt); const k = E.inCubic(clamp((u - 0.15 * r[0]) / 0.85)); const pop = [(r[1] - 0.5) * 1.6, 0.8 + r[2], (r[3] - 0.5) * 1.6]; const s = Math.sin(Math.min(1, u * 3) * Math.PI / 2); for (let j = 0; j < 3; j++) o[j] = a[j] + pop[j] * s * (1 - k) + (b[j] - a[j]) * k; return [size, k > 0.97 ? 0 : 1]; },
};

// ---------------------------------------------------------------- 贴图
function canvasTex(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const ringTex = () => canvasTex(256, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, s * 0.30, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.85, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
// 法阵：两圈圆、一个六芒星、一圈“符文”（小方块拼的，原创图案）
const runeTex = () => canvasTex(512, (g, s) => {
  const c = s / 2; g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 6;
  for (const r of [0.47, 0.40, 0.22]) { g.beginPath(); g.arc(c, c, s * r, 0, Math.PI * 2); g.stroke(); }
  g.lineWidth = 5;
  for (const off of [0, Math.PI]) { g.beginPath(); for (let k = 0; k <= 3; k++) { const a = off + k * 2 * Math.PI / 3 - Math.PI / 2; const x = c + Math.cos(a) * s * 0.40, y = c + Math.sin(a) * s * 0.40; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  const r0 = rng(77);
  for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2; g.save(); g.translate(c + Math.cos(a) * s * 0.435, c + Math.sin(a) * s * 0.435); g.rotate(a); for (let j = 0; j < 4; j++) if (r0() < 0.6) g.fillRect(-8 + (j % 2) * 8, -8 + Math.floor(j / 2) * 8, 6, 6); g.restore(); }
});
const arcTex = () => canvasTex(256, (g, s) => { const gr = g.createLinearGradient(0, 0, s, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.95, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, s * 0.25, s, s * 0.5); });
const crescentTex = () => canvasTex(256, (g, s) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(s / 2, s * 0.62, s * 0.46, Math.PI * 1.05, Math.PI * 1.95); g.arc(s / 2, s * 0.80, s * 0.40, Math.PI * 1.9, Math.PI * 1.1, true); g.fill(); const gr = g.createRadialGradient(s / 2, s * 0.3, 0, s / 2, s * 0.3, s * 0.5); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, s, s); });

let _tex = null;
const TEX = () => _tex || (_tex = { ring: ringTex(), rune: runeTex(), arc: arcTex(), crescent: crescentTex(), dot: dotTexture() });

// 地上一圈往外扩的冲击波（或光环）
export function makeRing(color) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: TEX().ring, color, ...add, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 4; return m; }
export function ringAt(m, t, t0, dur, pos, r0, r1, op = 1) { const u = (t - t0) / dur; m.visible = u >= 0 && u < 1; if (!m.visible) return; const k = E.outCubic(u); m.position.set(pos[0], pos[1] + 0.06, pos[2]); m.scale.setScalar(2 * (r0 + (r1 - r0) * k)); m.material.opacity = op * (1 - u); }
// 法阵：慢慢转，出现、消失时淡入淡出
export function makeRune(color) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: TEX().rune, color, ...add, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 4; return m; }
export function runeAt(m, t, t0, t1, pos, r, op = 1) { m.visible = t >= t0 && t < t1; if (!m.visible) return; const a = Math.min(clamp((t - t0) / 0.4), clamp((t1 - t) / 0.5)); m.position.set(pos[0], pos[1] + 0.05, pos[2]); m.scale.setScalar(2 * r * (0.85 + 0.15 * E.outBack(clamp((t - t0) / 0.5)))); m.rotation.z = (t - t0) * 0.9; m.material.opacity = op * a; }
// 光柱
export function makePillar(color, h = 14, r = 0.9) { const g = new THREE.CylinderGeometry(r, r * 1.3, h, 24, 1, true); g.translate(0, h / 2, 0); const col = [], p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - p.getY(i) / h; col.push(k, k, k); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, vertexColors: true, ...add, side: THREE.DoubleSide })); m.visible = false; return m; }
export function pillarAt(m, t, t0, dur, pos, op = 0.8) { const u = (t - t0) / dur; m.visible = u >= 0 && u < 1; if (!m.visible) return; m.position.set(pos[0], pos[1], pos[2]); m.scale.set(1 + u * 0.4, E.outCubic(Math.min(1, u * 4)), 1 + u * 0.4); m.material.opacity = op * Math.sin(Math.min(1, u * 1.2) * Math.PI) ; }
// 剑弧：挂在相机上，砍的那一下从右上扫到左下（原版横扫攻击的样子放大、发光）
export function makeArc(color) { const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.05, 48, 1, 0, Math.PI * 0.75), new THREE.MeshBasicMaterial({ map: TEX().arc, color, ...add, side: THREE.DoubleSide })); m.visible = false; m.renderOrder = 6; return m; }
export function arcAt(m, t, t0, dur = 0.22, flip = false, scale = 1) { const u = (t - t0) / dur; m.visible = u >= 0 && u < 1; if (!m.visible) return; m.position.set(0.05, -0.05, -1.25); m.rotation.set(0, 0, (flip ? Math.PI * 0.95 : -0.55) + (flip ? -1 : 1) * u * 1.4); m.scale.set(scale * (flip ? -1 : 1), scale, scale); m.material.opacity = Math.sin(u * Math.PI) * 0.95; }
// 月牙形的剑气 / 能量球（面向相机的板）
export function makeCrescent(color) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX().crescent, color, ...add })); m.visible = false; m.renderOrder = 6; return m; }
export function makeOrb(color, size = 1) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX().dot, color, ...add })); m.scale.setScalar(size); m.visible = false; m.renderOrder = 6; return m; }

// ---------------------------------------------------------------- 第五轮
// 闪电：从 a 到 b 的一段折线（细长的发光方块），seed 决定形状
export function makeBolt(a, b, seed = 1, color = '#e8f0ff', w = 0.16) {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, transparent: true });
  const r0 = rng(seed), n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2.5));
  let p = a;
  for (let i = 1; i <= n; i++) {
    const u = i / n, j = i === n ? 0 : 1.2;
    const q = [a[0] + (b[0] - a[0]) * u + (r0() - 0.5) * j * 2, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u + (r0() - 0.5) * j * 2];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, w), mat); m.position.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); m.lookAt(...q); m.rotateX(Math.PI / 2); g.add(m);
    p = q;
  }
  g.visible = false; g.renderOrder = 6; g.userData.mat = mat; return g;
}
// 一支箭（杆、箭头、尾羽），+z 朝前
export function makeArrow() {
  const g = new THREE.Group(), PX = 1 / 16;
  const add2 = (w, h, d, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w * PX, h * PX, d * PX), new THREE.MeshLambertMaterial({ color: c })); m.position.z = z * PX; g.add(m); };
  add2(1, 1, 12, 0, '#6b4a2a'); add2(2, 2, 2, 7, '#9a9a9a'); add2(3, 0.4, 3, -5.5, '#eeeeee'); add2(0.4, 3, 3, -5.5, '#eeeeee');
  g.visible = false; return g;
}
// 烟花：先从 a 升到 b（拖着火星），再在 b 炸开成一个球、慢慢往下落
export const firework = (a, b, rise = 1.0, rad = 9, size = 0.32) => (i, u, r, o, dt) => {
  if (dt < rise) { if (i > 14) return null; const k = E.outCubic(dt / rise), lag = i * 0.03, k2 = E.outCubic(clamp((dt - lag) / rise)); for (let j = 0; j < 3; j++) o[j] = a[j] + (b[j] - a[j]) * k2; o[0] += (r[0] - 0.5) * 0.2; o[2] += (r[1] - 0.5) * 0.2; return [0.22 * (1 - i / 15), k > 0.98 ? 0.6 : 1]; }
  const d = dt - rise, th = r[0] * 6.283, ph = Math.acos(2 * r[1] - 1), sp = rad * (0.85 + r[2] * 0.3), e = 1 - Math.exp(-d * 2.6);
  o[0] = b[0] + Math.sin(ph) * Math.cos(th) * sp * e; o[1] = b[1] + Math.cos(ph) * sp * e - 1.2 * d * d; o[2] = b[2] + Math.sin(ph) * Math.sin(th) * sp * e;
  const life = 2.2 + r[3] * 0.6, f = clamp(1 - d / life); return f > 0 ? [size * (0.6 + 0.4 * f), f * (0.75 + 0.25 * Math.sin(d * 30 + r[3] * 9))] : null;
};
