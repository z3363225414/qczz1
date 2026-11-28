# EP08 起床战争 · 制作进度（断点续做用）

> 下次打开会话（或定时任务唤醒时）先读这里，从第一个没打勾的步骤接着做。命令在仓库根目录运行。每完成一步：更新本文件 → 提交 → `git push origin main`。
> 详细步骤：`docs/superpowers/plans/2026-11-28-ep08-bedwars.md`。

## 代码从哪来

- `tools/`、`ep08-bedwars/{index.html,vendor,assets/fonts,assets/voice,src/*.js,src/scenes/kit.js,src/levels/lib.js}` 复制自 EP07（`z3363225414/rpgsc`，提交 30e496c）。
- `tools/split_chapters.sh` 的切点改成读 `script.json` 的 `"chapters"`（场景 id 列表）。

## 进度

- [x] 1. 仓库骨架
- [x] 2. 动作系统重做（`src/anim.js`、`motion.js`、`tools/smoothtest.mjs`、`tools/test_anim.mjs`；第一人称 + 别的玩家）
  对比 EP07（motiontest 场景）：角加速度 4806 → 1139°/s²；位置 jerk 129803 → 3197 m/s³；晃动尖角 1.62 → 0.17；段间速度 0 → 63%；别人四肢尖峰 0.097 → 0.012；挥剑蓄力 / 收势 0/6 → 6/6。
- [ ] 3. 动作样片：第一版已发用户；**用户反馈（FEEDBACK 最后一节）：手持太死板、物品陷进手里** → 已改（物品按柄握在拳头里、手的惯性 / 走路划弧 / 呼吸 / 冲刺压低 / 砍中后坐 / 被打下沉），样片重渲中（`.superpowers/reelep` 用样片时间轴渲染，输出覆盖 `out/reel/`）→ 发用户再确认。
  已做：`main.js` 自适应动态模糊（快速转头 / 挥剑 / 冲刺的帧 4 个子帧、180° 快门）；`src/scenes/reel.js`；剑身朝向修正；搭路方块 `placedBlocks`。
  实测：静止帧约 0.4 秒 / 帧，模糊帧约 1.0 秒 / 帧（本机，2 workers）。样片 18.2 秒 = 2184 帧，本机渲。
- [x] 4. 史实与规则查证 → `facts.md`（20 条；Hypixel 官方论坛公告带日期：原型大厅 2017-01-19、批准 2017-01-21、4v4v4v4 2017-01-31、v1.0 2017-06-29；价格来自 2020 / 2021 论坛指南 + 2023 官方调价）
- [x] 5. 旁白稿 `script.json`（55 句、11 个场景，lint 0 错 0 警告；按字数估 300.4 秒；章节切点 shop / mid / raid / final → 5 段）。临时时间轴等样片渲染完再生成（渲染还在读 data/timeline.json）
- [ ] 6. 配音：55 句已全部配完、真时间轴已生成（272 秒）。ASR 回听：L03 / P03 / U02 / U04 的“错字”都是同音字（没问题）；“镐子”被听成“袄子” → P06 / R06 / C04 改 say_qwen“稿子”、C03 / V01（拖腔）一起 take 1 × 8 遍，**重配会话 01Gwq2xGLwRPcw4bVopkEfsq 进行中**；动作处加了停顿（预计约 295 秒）。到齐后 `python3 tools/tts.py ep08-bedwars` 重新出时间轴 → leveltest / smoothtest。
- [x] 7. 地图（大厅 + 对局地图）（`src/bwmap.js` 原创地图：四座队伍岛、四座钻石岛和前台对齐（直搭 13–14 格）、中间绿宝石岛；`defenseLayers` 铺床；`src/levels/lobby.js` 大厅；`tools/test_bwmap.mjs` 15 项）
- [x] 8. 对局编排（一整局一个模拟）（`src/levels/match.js` 一个模拟从出生跑到胜利；搭路跳剪；`build` 任务；挖方块的挥手也有蓄力收势；按估计时间轴 leveltest / smoothtest 全过——真时间轴出来后要重跑）
- [ ] 9. 场景与 HUD　**初稿已提交**（`src/scenes/bw.js`：大厅、飞越、对局第一人称 + 商店 / 升级界面、计分板、资源、击杀消息、拆床回放、死亡旁观、胜利结算；还没抽帧检查——等样片渲染完、真时间轴出来后用 `render.mjs sheet` 逐场景看）
- [ ] 10. 合成与全片复查 → `EP08: render-ready`
- [ ] 11. 120 帧分段渲染（多会话）→ 切段 → 提交 out/
- [ ] 12. 预览（帧混合 60 帧）、publish.md、README、删定时任务

## 环境（新会话要先装好）

```bash
pip install --break-system-packages "sherpa-onnx>=1.12" numpy soundfile scipy fonttools brotli praat-parselmouth
pip install --break-system-packages --index-url https://download.pytorch.org/whl/cpu torch torchaudio && pip install --break-system-packages qwen-tts
mkdir -p models && python3 tools/hf_download.py Qwen/Qwen3-TTS-12Hz-1.7B-Base
cd models && curl -fsSLO https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17.tar.bz2 && tar xjf sherpa-onnx-sense-voice-*.tar.bz2 && rm sherpa-onnx-sense-voice-*.tar.bz2
```

字体源：`npm pack @expo-google-fonts/noto-sans-sc@0.4.4 @expo-google-fonts/noto-serif-sc@0.4.4`；像素字体用 `git ls-remote --tags https://github.com/TakWolf/fusion-pixel-font` 取 tag，
下载 `releases/download/<tag>/fusion-pixel-font-12px-proportional-ttf-v<tag>.zip`；按 `NotoSansSC-{Medium,Bold,Black}.otf`、`NotoSerifSC-{SemiBold,Black}.otf`、`fusion-pixel.ttf` 软链接到 `/home/user/fontsrc`。
环境 `mc-video（我的世界视频）` 已放行 huggingface、pytorch、GitHub 附件等。渲染需要 playwright 和 Chromium（云端容器里已预装）。
