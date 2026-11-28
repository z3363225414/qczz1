// EP06 第四轮：更丰满的怪物模型（都是原创的配色和造型，用玩家模型的骨架 + 额外的部件）
//   僵尸：绿皮肤、黑眼睛、青色上衣、蓝裤子；骷髅：骨白色、细胳膊细腿；小妖：紫皮肤、两只小角、发红光的眼睛；
//   Boss：两米多高的盔甲巨人——弯角、发光的眼睛、肩甲、深红披风、一把发紫光的巨剑
import * as THREE from 'three';
import { makePlayer } from './entities.js';
import { itemMesh } from './voxel.js';

const PX = 0.9 / 16;   // 和 entities.js 的玩家模型同一个比例
const glowMat = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const lam = c => new THREE.MeshLambertMaterial({ color: c });
function box(parent, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w * PX, h * PX, d * PX), mat); m.position.set(x * PX, y * PX, z * PX); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; }
// 头上加东西：head 是 pivot（脖子），头的方块中心在 pivot 上方 4 像素；脸朝 +z
function eyes(P, color, y = 4.6, sep = 1.6) { const g = glowMat(color); box(P.head, 1.2, 0.9, 0.3, -sep, y, 4.05, g); box(P.head, 1.2, 0.9, 0.3, sep, y, 4.05, g); }

// EP07：洞穴蜘蛛（低矮的身子、八条腿、四只红眼睛）。骨架和玩家一样有 head / body / armR / armL / legR / legL，poseAgent 直接能用：
//   左右各四条腿分别挂在 legL / legR 的枢轴上，走路时跟着摆；armR / armL 是空的。
function makeSpider() {
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff' }), dark = '#2a2228';
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const piv = (x, y, z) => { const p = new THREE.Group(); p.position.set(x * PX, y * PX, z * PX); body.add(p); return p; };
  const tint = c => { const m = mat.clone(); m.color.set(c); return m; };
  const shared = tint(dark);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(10 * PX, 8 * PX, 12 * PX), shared); torso.position.set(0, 9 * PX, -6 * PX); torso.castShadow = true; body.add(torso);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(6 * PX, 6 * PX, 6 * PX), shared); neck.position.set(0, 9 * PX, 3 * PX); body.add(neck);
  const head = piv(0, 9, 6); const hm = new THREE.Mesh(new THREE.BoxGeometry(8 * PX, 8 * PX, 8 * PX), shared); hm.position.set(0, 0, 4 * PX); hm.castShadow = true; head.add(hm);
  const eye = glowMat('#ff2020');
  for (const [x, y] of [[-2.2, 1.2], [2.2, 1.2], [-1.2, -0.6], [1.2, -0.6]]) { const e = new THREE.Mesh(new THREE.BoxGeometry(1.2 * PX, 1 * PX, 0.3 * PX), eye); e.position.set(x * PX, y * PX, 8.1 * PX); head.add(e); }
  const legR = piv(-4, 9, 0), legL = piv(4, 9, 0);
  for (const [pv, s] of [[legR, -1], [legL, 1]]) for (let k = 0; k < 4; k++) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(14 * PX, 2 * PX, 2 * PX), shared); leg.castShadow = true;
    const z = (k - 1.5) * 3.2; leg.position.set(s * 6 * PX, -2 * PX, z * PX); leg.rotation.set(0, (k - 1.5) * -0.35 * s, -0.55 * s); pv.add(leg);
  }
  const armR = piv(0, 0, 0), armL = piv(0, 0, 0);
  root.scale.setScalar(1.1);
  return { group: root, head, body, armR, armL, legR, legL, material: shared, hold() {}, pose() { return this; } };
}

// EP07：白虎之影（四足兽：白身黑纹、青色发光的眼睛、长尾巴；原创造型）。前腿挂在 armR / armL，后腿挂在 legR / legL，poseAgent 直接能用。
function makeBeast(o = {}) {
  const base = o.color || '#e8ecf2', stripe = o.stripe || '#2a2e3a';
  const mat = new THREE.MeshLambertMaterial({ color: base }), dark = lam(stripe);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const piv = (x, y, z) => { const p = new THREE.Group(); p.position.set(x * PX, y * PX, z * PX); body.add(p); return p; };
  const torso = new THREE.Mesh(new THREE.BoxGeometry(10 * PX, 10 * PX, 22 * PX), mat); torso.position.set(0, 15 * PX, 0); torso.castShadow = true; body.add(torso);
  for (const z of [-7, -2, 3, 8]) box(body, 10.4, 1.4, 2, 0, 19.5, z, dark);
  const head = piv(0, 18, 11);
  const hm = new THREE.Mesh(new THREE.BoxGeometry(10 * PX, 9 * PX, 9 * PX), mat); hm.position.set(0, 1 * PX, 4 * PX); hm.castShadow = true; head.add(hm);
  box(head, 6, 4, 4, 0, -1, 10, mat); box(head, 2.4, 2.4, 1, -3.2, 6, 2, dark); box(head, 2.4, 2.4, 1, 3.2, 6, 2, dark);
  box(head, 10.4, 1.2, 1, 0, 4, 8.6, dark);
  const eg = glowMat(o.eye || '#5ff0ff'); box(head, 2, 1.2, 0.3, -2.4, 2.4, 8.7, eg); box(head, 2, 1.2, 0.3, 2.4, 2.4, 8.7, eg);
  const leg = (x, z) => { const p = piv(x, 10, z); const m = new THREE.Mesh(new THREE.BoxGeometry(4 * PX, 10 * PX, 4 * PX), mat); m.position.y = -5 * PX; m.castShadow = true; p.add(m); box(p, 4.4, 1.2, 4.4, 0, -6, 0, dark); return p; };
  const armR = leg(-3.5, 8), armL = leg(3.5, 8), legR = leg(-3.5, -8), legL = leg(3.5, -8);
  const tail = new THREE.Group(); tail.position.set(0, 18 * PX, -11 * PX); body.add(tail); box(tail, 2, 2, 12, 0, 0, -6, mat); tail.rotation.x = -0.5;
  root.scale.setScalar(o.scale || 1.7);
  return { group: root, head, body, armR, armL, legR, legL, tail, material: mat, hold() {}, pose() { return this; } };
}

export function makeMob(kind) {
  if (kind === 'beast') { const P = makeBeast(); P.base = '#e8ecf2'; P.s0 = P.group.scale.x; return P; }
  let P;
  if (kind === 'golem') {
    // EP07：神殿的石像守卫——灰石身子、青色发光的眼睛和胸口符文、石块肩甲（原创造型）
    P = makePlayer({ skin: { skin: '#8a8a86', hair: '#6a6a66', eye: '#5ff0ff', shirt: '#7a7a76', pants: '#6a6a66', shoes: '#5a5a56', seed: 41 } });
    const rock = lam('#9a9890'), rune = glowMat('#5ff0ff');
    eyes(P, '#5ff0ff', 4.4, 1.7);
    for (const [arm, sd] of [[P.armR, -1], [P.armL, 1]]) box(arm, 6, 4, 6, 0.6 * sd, 1.4, 0, rock);
    box(P.body, 2, 5, 0.4, 0, 19, 2.2, rune); box(P.body, 5, 1.4, 0.4, 0, 19.6, 2.2, rune);
    box(P.head, 9, 2, 9, 0, 8.6, 0, rock);
    P.group.scale.setScalar(2.1);
    P.base = '#ffffff'; P.s0 = P.group.scale.x; return P;
  }
  if (kind === 'spider') { P = makeSpider(); P.base = '#2a2228'; P.s0 = P.group.scale.x; return P; }
  if (kind === 'whiteeye') {
    // EP07：大宅之主——深色衣服的人形，一双发白光的眼睛，周围一圈暗影（原创造型）
    P = makePlayer({ skin: { skin: '#b89a7a', hair: '#3a2614', eye: '#ffffff', shirt: '#2a5a8a', pants: '#2a2a5a', shoes: '#1a1a1a', seed: 40 } });
    eyes(P, '#ffffff', 4.2, 1.8);
    P.hold(itemMesh('sword', 'sword_dark', 0.9));
    P.group.scale.setScalar(1.35);
    P.base = '#ffffff'; P.s0 = P.group.scale.x; return P;
  }
  if (kind === 'zombie') {
    P = makePlayer({ skin: { skin: '#5f9a4a', hair: '#3c6a2c', eye: '#101010', shirt: '#2f8f8f', pants: '#3a3896', shoes: '#3a3a3a', seed: 31 } });
  } else if (kind === 'skeleton') {
    P = makePlayer({ skin: { skin: '#d9d9cf', hair: '#c9c9bf', eye: '#141414', shirt: '#cfcfc5', pants: '#c3c3b9', shoes: '#b8b8ae', seed: 32 } });
    [P.armR, P.armL, P.legR, P.legL].forEach(p => p.scale.set(0.5, 1, 0.5));
    P.hold(itemMesh('bow', 'bow', 0.55));
  } else if (kind === 'minion') {
    P = makePlayer({ skin: { skin: '#7a4aa8', hair: '#2a1040', eye: '#ff4040', shirt: '#2a1e36', pants: '#1e1428', shoes: '#120a18', seed: 33 } });
    const horn = lam('#1a1020');
    box(P.head, 1.5, 3, 1.5, -2.6, 9, 0.5, horn, 0, 0, 0.35); box(P.head, 1.5, 3, 1.5, 2.6, 9, 0.5, horn, 0, 0, -0.35);
    eyes(P, '#ff3030');
  } else {
    // Boss
    P = makePlayer({ skin: { skin: '#4a2f5a', hair: '#140a1c', eye: '#ff3030', shirt: '#26262e', pants: '#1c1c22', shoes: '#101014', seed: 34 } });
    const armor = lam('#3a3a46'), trim = lam('#b08a2a'), horn = lam('#e8e0cc');
    // 弯角（两段）、发光的眼睛、头盔的边
    for (const s of [-1, 1]) { box(P.head, 2, 4, 2, 4.6 * s, 8.4, 0, horn, 0, 0, -0.6 * s); box(P.head, 1.6, 3.4, 1.6, 6.6 * s, 11.6, 0, horn, 0, 0, -0.15 * s); }
    box(P.head, 9, 1.4, 9, 0, 8.4, 0, armor);
    eyes(P, '#ff2a2a', 4.4, 1.7);
    // 肩甲、胸甲上的金边
    for (const [arm, s] of [[P.armR, -1], [P.armL, 1]]) { box(arm, 6, 3, 6, 0.6 * s, 1.2, 0, armor); box(arm, 6.4, 0.8, 6.4, 0.6 * s, 2.9, 0, trim); }
    box(P.body, 8.6, 1.2, 4.6, 0, 22.4, 0, trim); box(P.body, 8.6, 6, 4.6, 0, 19, 0, armor);
    // 披风（身后一片，稍微往后飘）
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(9 * PX, 16 * PX), new THREE.MeshLambertMaterial({ color: '#6a1020', side: THREE.DoubleSide }));
    cape.position.set(0, 16 * PX, -2.6 * PX); cape.rotation.x = 0.12; cape.castShadow = true; P.body.add(cape); P.cape = cape;
    P.hold(itemMesh('sword', 'sword_dark', 1.25));
    P.group.scale.setScalar(1.9);
  }
  P.base = '#ffffff'; P.s0 = P.group.scale.x;
  return P;
}
