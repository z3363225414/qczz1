// EP08 起床战争 · 场景注册：全片（scenes/bw.js）+ 动作样片（reel，Task 3 的检查点，时间轴里只有 reel 时用它）
import { TL } from './util.js';
import { reelScene } from './scenes/reel.js';
import { SCENES_BW, coverScene, cover43Scene } from './scenes/bw.js';

export const SCENES = { reel: reelScene, ...SCENES_BW };
for (const s of TL.scenes) if (!SCENES[s.id]) SCENES[s.id] = reelScene;
SCENES.__cover = coverScene; SCENES.__cover43 = cover43Scene;
window.__camProbe = t => { const s = TL.scenes.find(x => t >= x.start && t < x.end) || TL.scenes[TL.scenes.length - 1]; const st = SCENES[s.id].frame(t, s); st.camera.updateMatrixWorld(); const p = st.camera.position, d = st.camera.getWorldDirection(st.camera.position.clone()); return [p.x, p.y, p.z, Math.atan2(d.x, -d.z), Math.asin(Math.max(-1, Math.min(1, d.y)))]; };
