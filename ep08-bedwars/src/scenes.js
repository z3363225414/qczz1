// EP08 起床战争 · 场景注册。Task 3：只有动作样片（reel）；全片的场景在 Task 9 加。
import { TL } from './util.js';
import { sample } from './motion.js';
import { reelScene } from './scenes/reel.js';
import { levelSim } from './scenes/kit.js';
import * as R from './levels/motiontest.js';

export const SCENES = { reel: reelScene };
for (const s of TL.scenes) if (!SCENES[s.id]) SCENES[s.id] = reelScene;
SCENES.__cover = reelScene; SCENES.__cover43 = reelScene;
window.__camProbe = t => { const s = TL.scenes.find(x => t >= x.start && t < x.end) || TL.scenes[TL.scenes.length - 1]; const st = SCENES[s.id].frame(t, s); st.camera.updateMatrixWorld(); const p = st.camera.position, d = st.camera.getWorldDirection(st.camera.position.clone()); return [p.x, p.y, p.z, Math.atan2(d.x, -d.z), Math.asin(Math.max(-1, Math.min(1, d.y)))]; };
void sample; void levelSim; void R;
