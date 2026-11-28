// EP08 起床战争 · 场景注册（占位：Task 1 骨架；关卡和场景在后面的任务里加）
import * as THREE from 'three';
import { TL } from './util.js';
import { Stage } from './world.js';

export const SCENES = {};
let st = null;
const stage = () => { if (!st) { st = new Stage({ preset: 'cine_day', focus: [0, 0, 0] }); const g = new THREE.Mesh(new THREE.BoxGeometry(20, 1, 20), new THREE.MeshLambertMaterial({ color: '#6a9a4a' })); g.position.y = -0.5; st.add(g); st.look([8, 5, 8], [0, 0, 0], 50); } return st; };
const placeholder = { trans: 'cut', bars: () => 0, tone: false, glow: 0.1, satGuard: false, frame: () => stage(), overlay() {}, cues: () => [] };
for (const s of TL.scenes) SCENES[s.id] = placeholder;
SCENES.__cover = placeholder; SCENES.__cover43 = placeholder;
window.__camProbe = () => [0, 0, 0, 0, 0];
