// EP08 v4 专属 3D 特效模块：
//   - 日出云海 + 4 层远景浮空岛群
//   - 熊熊燃烧的 3D 火球弹道 + 爆炸火球与冲击波环
//   - 闪烁膨胀的 3D 引爆 TNT + 双层冲击波 + 碎块飞溅
//   - 发光旋转 3D 末影珍珠 + 紫光瞬移爆发
//   - 挖掘疲劳陷阱警报光环
//   - 材质崩裂 3D 方块碎块群（羊毛 / 木板 / 末地石 / 红床碎块）
import * as THREE from 'three';
import { clamp, lerp, E, rng } from './util.js';
import { blockMesh } from './voxel.js';

// ---------------------------------------------------------------- 1. 远景云海 + 4 层错落浮空岛群
export function makeCloudSea(baseY = -16) {
  const group = new THREE.Group();
  const r = rng(808);
  const cloudMat = new THREE.MeshLambertMaterial({ color: '#eef4ff', transparent: true, opacity: 0.72 });
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 2 + r() * 0.25;
    const rad = 42 + r() * 110;
    const w = 10 + r() * 20, d = 8 + r() * 16, h = 1.4 + r() * 1.4;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cloudMat);
    m.position.set(Math.cos(ang) * rad, baseY + (r() - 0.5) * 6, Math.sin(ang) * rad);
    group.add(m);
  }
  // 远景 4 层浮空体素小岛（让天空地平线宏伟有纵深，杜绝光秃秃）
  const grassMat = new THREE.MeshLambertMaterial({ color: '#5c9646' });
  const dirtMat = new THREE.MeshLambertMaterial({ color: '#78553a' });
  const stoneMat = new THREE.MeshLambertMaterial({ color: '#6b6f78' });
  const leafMat = new THREE.MeshLambertMaterial({ color: '#45893a' });
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#63442a' });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + 0.22;
    const rad = 64 + (i % 3) * 26 + r() * 14;
    const y = -4 + (i % 4) * 5.5 + (r() - 0.5) * 4;
    const sc = 1.0 + (i % 3) * 0.45;
    const isl = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(6.5 * sc, 1.1, 6.5 * sc), grassMat);
    const mid = new THREE.Mesh(new THREE.BoxGeometry(5.0 * sc, 2.2, 5.0 * sc), dirtMat); mid.position.y = -1.6;
    const bot = new THREE.Mesh(new THREE.BoxGeometry(3.2 * sc, 2.8, 3.2 * sc), stoneMat); bot.position.y = -4.0;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.5 * sc, 2.0, 1.5 * sc), stoneMat); tip.position.y = -6.2;
    isl.add(top, mid, bot, tip);
    if (i % 2 === 0) {
      const tr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 0.9), trunkMat); tr.position.set(0.6, 2.1, 0.4);
      const lf = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 3.2), leafMat); lf.position.set(0.6, 4.1, 0.4);
      isl.add(tr, lf);
    }
    isl.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
    isl.rotation.y = r() * Math.PI;
    group.add(isl);
  }
  return group;
}

// ---------------------------------------------------------------- 2. 材质崩裂 3D 碎块爆发
export function makeDebrisBurst(origin, colors, opts = {}) {
  const n = opts.n || 24, seed = opts.seed || 31;
  const r = rng(seed);
  const group = new THREE.Group();
  const pieces = [];
  for (let i = 0; i < n; i++) {
    const sz = (opts.size || 0.24) * (0.65 + r() * 0.75);
    const mat = new THREE.MeshLambertMaterial({ color: colors[i % colors.length] });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sz, sz, sz), mat);
    const ang = r() * Math.PI * 2;
    const spd = (opts.speed || 5.2) * (0.45 + r() * 0.85);
    const vy = (opts.up || 4.8) * (0.5 + r() * 0.85);
    group.add(mesh);
    pieces.push({
      mesh,
      ox: origin[0] + (r() - 0.5) * (opts.spread || 0.9),
      oy: origin[1] + (r() - 0.5) * 0.6,
      oz: origin[2] + (r() - 0.5) * (opts.spread || 0.9),
      vx: Math.cos(ang) * spd, vy, vz: Math.sin(ang) * spd,
      rx: (r() - 0.5) * 14, ry: (r() - 0.5) * 14, rz: (r() - 0.5) * 14,
    });
  }
  group.visible = false;
  return {
    group,
    update(t, t0, dur = 1.35) {
      const dt = t - t0;
      if (dt < 0 || dt > dur) { group.visible = false; return; }
      group.visible = true;
      const g = opts.gravity || 14.5;
      const fade = 1 - E.inCubic(clamp((dt - dur * 0.6) / (dur * 0.4)));
      for (const p of pieces) {
        p.mesh.position.set(p.ox + p.vx * dt, p.oy + p.vy * dt - 0.5 * g * dt * dt, p.oz + p.vz * dt);
        p.mesh.rotation.set(p.rx * dt, p.ry * dt, p.rz * dt);
        p.mesh.scale.setScalar(Math.max(0.01, fade));
      }
    },
  };
}

// ---------------------------------------------------------------- 3. 3D 火焰火球弹道 + 烈焰爆炸球 + 扩散光环
export function makeFireballFx({ from, to, t0, dur, boomDur = 0.7 }) {
  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.46, 0.46),
    new THREE.MeshBasicMaterial({ color: '#fff4b8', toneMapped: false })
  );
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.68, 0.68),
    new THREE.MeshBasicMaterial({ color: '#ff6a18', transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  const proj = new THREE.Group();
  proj.add(core, shell);
  group.add(proj);

  // 爆炸炽焰核心 + 橙红冲击球 + 扩散冲击波圆环（控亮度防泛白，保持清晰层次）
  const blast = new THREE.Mesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#ff7018', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  const flashSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 14, 10),
    new THREE.MeshBasicMaterial({ color: '#ffd870', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 1.0, 32),
    new THREE.MeshBasicMaterial({ color: '#ffbb44', transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  blast.position.set(...to);
  flashSphere.position.set(...to);
  ring.position.set(to[0], to[1] + 0.15, to[2]);
  group.add(blast, flashSphere, ring);

  const debris = makeDebrisBurst(to, ['#c8423b', '#3c6fd1', '#ff7820', '#ffd440'], { n: 26, speed: 6.5, up: 5.5, size: 0.24, seed: 51 });
  group.add(debris.group);

  const tHit = t0 + dur;
  return {
    group,
    tHit,
    update(t) {
      const flying = t >= t0 && t < tHit;
      proj.visible = flying;
      if (flying) {
        const u = clamp((t - t0) / dur);
        proj.position.set(
          lerp(from[0], to[0], u),
          lerp(from[1], to[1], u) + Math.sin(u * Math.PI) * 0.45,
          lerp(from[2], to[2], u)
        );
        proj.rotation.set(t * 14, t * 18, t * 11);
        shell.scale.setScalar(1 + 0.16 * Math.sin(t * 36));
      }
      const bd = t - tHit;
      const exploding = bd >= 0 && bd < boomDur;
      blast.visible = flashSphere.visible = ring.visible = exploding;
      if (exploding) {
        const k = clamp(bd / boomDur);
        const s = 0.45 + 2.3 * E.outCubic(k);
        blast.scale.setScalar(s);
        blast.material.opacity = 0.56 * (1 - k) * (1 - k);
        flashSphere.scale.setScalar(0.35 + 1.35 * E.outCubic(clamp(k * 1.8)));
        flashSphere.material.opacity = 0.55 * Math.pow(1 - clamp(k * 1.6), 2);
        ring.scale.setScalar(0.7 + 4.0 * E.outCubic(k));
        ring.material.opacity = 0.68 * (1 - k);
      }
      debris.update(t, tHit, 1.3);
    },
  };
}

// ---------------------------------------------------------------- 4. 闪烁膨胀 3D 空投 TNT + 爆炸冲击波
export function makeTntFx({ dropFrom, landAt, tDrop, tLand, tBoom }) {
  const group = new THREE.Group();
  const cube = blockMesh('tnt', 0.96);
  const whiteFlash = new THREE.Mesh(
    new THREE.BoxGeometry(1.01, 1.01, 1.01),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 })
  );
  const tntHolder = new THREE.Group();
  tntHolder.add(cube, whiteFlash);
  group.add(tntHolder);

  const blast = new THREE.Mesh(
    new THREE.SphereGeometry(1, 18, 14),
    new THREE.MeshBasicMaterial({ color: '#ff7b24', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.74, 1.0, 36),
    new THREE.MeshBasicMaterial({ color: '#ffcf60', transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  blast.position.set(landAt[0], landAt[1] + 0.4, landAt[2]);
  ring.position.set(landAt[0], landAt[1] + 0.18, landAt[2]);
  group.add(blast, ring);

  const debris = makeDebrisBurst([landAt[0], landAt[1] + 0.5, landAt[2]], ['#c8423b', '#b08a57', '#e2e0a6', '#ff8030'], { n: 36, speed: 7.4, up: 6.4, size: 0.28, seed: 89 });
  group.add(debris.group);

  return {
    group,
    update(t) {
      const armed = t >= tDrop && t < tBoom;
      tntHolder.visible = armed;
      if (armed) {
        if (t < tLand) {
          const u = clamp((t - tDrop) / Math.max(0.05, tLand - tDrop));
          tntHolder.position.set(
            lerp(dropFrom[0], landAt[0], u),
            lerp(dropFrom[1], landAt[1] + 0.5, E.inCubic(u)),
            lerp(dropFrom[2], landAt[2], u)
          );
          tntHolder.rotation.set(0, u * 1.4, 0);
        } else {
          const bounce = Math.abs(Math.sin((t - tLand) * 14)) * Math.exp(-(t - tLand) * 4) * 0.25;
          tntHolder.position.set(landAt[0], landAt[1] + 0.5 + bounce, landAt[2]);
          tntHolder.rotation.set(0, 1.4, 0);
        }
        // 原版 TNT 引爆前白色高频闪烁 + 最后 0.35 秒明显膨胀！
        const rem = tBoom - t;
        const blink = Math.floor((t - tDrop) / (rem < 0.6 ? 0.09 : 0.18)) % 2 === 0;
        whiteFlash.material.opacity = blink ? 0.88 : 0.0;
        const swell = rem < 0.35 ? 1 + 0.32 * E.inCubic(1 - rem / 0.35) : 1.0;
        tntHolder.scale.setScalar(swell);
      }
      const bd = t - tBoom;
      const exploding = bd >= 0 && bd < 0.85;
      blast.visible = ring.visible = exploding;
      if (exploding) {
        const k = clamp(bd / 0.85);
        blast.scale.setScalar(0.6 + 2.9 * E.outCubic(k));
        blast.material.opacity = 0.62 * Math.pow(1 - k, 1.9);
        ring.scale.setScalar(0.9 + 5.0 * E.outCubic(k));
        ring.material.opacity = 0.68 * (1 - k);
      }
      debris.update(t, tBoom, 1.45);
    },
  };
}

// ---------------------------------------------------------------- 5. 3D 末影珍珠抛物线 + 紫光瞬移环
export function makeEnderPearlFx({ from, to, t0, dur }) {
  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({ color: '#4df2d8', toneMapped: false })
  );
  const halo = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 0),
    new THREE.MeshBasicMaterial({ color: '#b46cff', transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  const pearl = new THREE.Group();
  pearl.add(core, halo);
  group.add(pearl);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.0, 32),
    new THREE.MeshBasicMaterial({ color: '#c480ff', transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(to[0], to[1] + 0.25, to[2]);
  group.add(ring);

  const tLand = t0 + dur;
  return {
    group,
    tLand,
    update(t) {
      const flying = t >= t0 && t < tLand;
      pearl.visible = flying;
      if (flying) {
        const u = clamp((t - t0) / dur);
        pearl.position.set(
          lerp(from[0], to[0], u),
          lerp(from[1], to[1], u) + 4.0 * u * (1 - u) * 3.8,
          lerp(from[2], to[2], u)
        );
        pearl.rotation.set(t * 16, t * 20, t * 12);
      }
      const dt = t - tLand;
      const bursting = dt >= 0 && dt < 0.7;
      ring.visible = bursting;
      if (bursting) {
        const k = clamp(dt / 0.7);
        ring.scale.setScalar(0.5 + 4.0 * E.outCubic(k));
        ring.material.opacity = 0.88 * (1 - k);
      }
    },
  };
}

// ---------------------------------------------------------------- 6. 挖掘疲劳陷阱警报光环
export function makeTrapFx(center) {
  const group = new THREE.Group();
  const ring1 = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1.0, 36),
    new THREE.MeshBasicMaterial({ color: '#ff4070', transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  const ring2 = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.0, 36),
    new THREE.MeshBasicMaterial({ color: '#c060ff', transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  ring1.rotation.x = ring2.rotation.x = -Math.PI / 2;
  ring1.position.set(center[0], center[1] + 0.16, center[2]);
  ring2.position.set(center[0], center[1] + 0.55, center[2]);
  group.add(ring1, ring2);
  return {
    group,
    update(t, t0, dur = 3.2) {
      const dt = t - t0;
      const on = dt >= 0 && dt < dur;
      group.visible = on;
      if (!on) return;
      const pulse = (dt * 1.4) % 1;
      const envFade = clamp(dt / 0.2) * clamp((dur - dt) / 0.5);
      ring1.scale.setScalar(1.2 + 5.5 * E.outCubic(pulse));
      ring1.material.opacity = 0.75 * (1 - pulse) * envFade;
      const p2 = ((dt * 1.4) + 0.5) % 1;
      ring2.scale.setScalar(1.0 + 4.8 * E.outCubic(p2));
      ring2.material.opacity = 0.65 * (1 - p2) * envFade;
    },
  };
}
