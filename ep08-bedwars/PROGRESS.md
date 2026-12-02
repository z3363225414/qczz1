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
- [x] 3. 动作样片：第三版（原版第一人称手持）用户"勉强可以"→ 通过（FEEDBACK 最后一节）。
  已做：`main.js` 自适应动态模糊（快速转头 / 挥剑 / 冲刺的帧 4 个子帧、180° 快门）；`src/scenes/reel.js`；剑身朝向修正；搭路方块 `placedBlocks`。
  实测：静止帧约 0.4 秒 / 帧，模糊帧约 1.0 秒 / 帧（本机，2 workers）。样片 18.2 秒 = 2184 帧，本机渲。
- [x] 4. 史实与规则查证 → `facts.md`（20 条；Hypixel 官方论坛公告带日期：原型大厅 2017-01-19、批准 2017-01-21、4v4v4v4 2017-01-31、v1.0 2017-06-29；价格来自 2020 / 2021 论坛指南 + 2023 官方调价）
- [x] 5. 旁白稿 `script.json`（55 句、11 个场景，lint 0 错 0 警告；按字数估 300.4 秒；章节切点 shop / mid / raid / final → 5 段）。临时时间轴等样片渲染完再生成（渲染还在读 data/timeline.json）
- [x] 6. 配音：55 句（5 句重配：镐子念“稿子”、拖腔），最终时间轴 295.0 秒；混音 −15.2 LUFS / −1.1 dBTP（`assets/audio/mix.m4a`）。
- [x] 7. 地图（大厅 + 对局地图）（`src/bwmap.js` 原创地图：四座队伍岛、四座钻石岛和前台对齐（直搭 13–14 格）、中间绿宝石岛；`defenseLayers` 铺床；`src/levels/lobby.js` 大厅；`tools/test_bwmap.mjs` 15 项）
- [x] 8. 对局编排（一整局一个模拟）（`src/levels/match.js` 一个模拟从出生跑到胜利；搭路跳剪；`build` 任务；挖方块的挥手也有蓄力收势；按估计时间轴 leveltest / smoothtest 全过——真时间轴出来后要重跑）
- [x] 9. 场景与 HUD（`src/scenes/bw.js`）：联系表 36 帧检查过；封面两张（`out/cover.png`、`out/cover-4x3.png`）。
- [x] 10. 全片复查：leveltest all OK；smoothtest 整局 OK（转身 175°/s、角加速度 1380、jerk 2739、挥剑 16/16）；probe 只有 186.4 秒搭路跳剪一处（硬切）。→ `EP08: render-ready`。
- [x] 11. 120 帧分段渲染：15 个云端会话 × 2 段（共 30 段、35405 帧）→ 拼接 + 按 shop / mid / raid / final 切 5 段（76–80 MB），帧数逐段核对。分段已从仓库撤掉。
- [x] 12. 预览（60 帧帧混合、5 Mbps、5 段）已发用户；publish.md、README 成品表；定时任务已删。第一版成片已发；**用户反馈（FEEDBACK 最后一节）后返工中**，见下面“返工（第二版成片）”。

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


## 返工（第二版成片，2026-11-28 用户反馈后）

- [x] 记 FEEDBACK（音乐太大、床没盖住 / 没露出来、回放旁白对不上、没结束语、敌人不打）
- [x] 稿子：R06 改成说床被挖掉；加结束语 V05–V07；music_gain 0.6 → 0.3（`a159f4b`）→ 配音会话 01Gwq2xKHFzz41CTA2zAmRW5 配这 4 句
- [x] 床模型按中心摆（之前偏出去一格多）；挖床有裂纹；拆床通道两格高；敌人真打（不横移、打中我）；中间岛和绿队正面交手；红队沿桥追；计分板按最终击杀（`3d4ea16`）
- [x] audio.py：music_gain 管整条配乐，打印“说话时音乐比人声低多少 dB”（0.3 时 21 dB）（`21672f6`）
- [x] 4 句到齐 → 时间轴 308.8 秒（58 句）→ leveltest / smoothtest OK（挥剑 26/26）→ 92 个 cues → 混音 −15.3 LUFS、说话时音乐低 21.1 dB → 封面 → 联系表（又修了：队友挡在中间岛路口、红队两人复活在床罩上）→ `EP08: render-ready (v2)`
- [x] 16 个渲染会话、31 段（render_parts.sh 已修好游离 HEAD 的推送）：22:16 开的那批一开始就撞上额度用完、全部失败；11-29 00:21 额度恢复后给 16 个会话发消息重开。收尾脚本（拼接 + 切段 + 核对 + 提交 + 预览）在本机后台等 31 段到齐。→ 拼接切段 → 提交 → 预览发用户

- [x] 第二版成片：31 段 37051 帧 → 5 段（76–80 MB，45faafe），无缝音轨（直接拼接接缝 0 ms）+ 每段 srt（d66b432）→ 60 帧预览已发用户（2026-11-29 01:45），**等用户反馈**。

## 返工（第三版成片，2026-11-29 用户反馈"看起来全是波纹状的模糊"）

- [x] 找到原因：`main.js` 里旧的整屏虚化 `blurred()`（缩到 1/8 再放大）被 `sc.blur(t)`（EP08 里是动态模糊子帧数，总 ≥ 1）每帧触发 → 改成只认 `sc.screenBlur`（`2318f5b`）；切成 10 段（每段 18–47 秒，码率 ≥ 13.8 Mbps）（`304eadc`）→ `EP08: render-ready (v3)`（`6876c1d`）
- [x] 16 个渲染会话开渲 31 段（02:04）；02:06 起撞额度，只推上 14 段（2 4–11 26–30）。05:22 额度恢复后给 16 个会话重新分配缺的 17 段（0 1 3 12–25，每会话 1 段，0-1 那个 2 段）
- [x] 用户要求：分段合成总对不上 → `tools/make_join_helpers.sh`（out/ 里放 `合并成整条.bat` / `.command`）+ 手动触发的 Actions `.github/workflows/full-video.yml`（拼好发 Releases）（`a6b6726`）；本会话不能直接建 Release（403）
- [x] 本机收尾脚本（scratchpad/finish_v3.sh，丢了就照下面重做）：等 31/31 → `tools/render_parts.sh ep08-bedwars`（拼接 + 切 10 段 + chapter_audio）→ **自查**：每个 part 的提交都在 `6876c1d`（render-ready v3）之后（防混进第二版旧段）、段帧数和 = 37051、每段 ≤ 85 MiB、chapter_audio OK、`make_join_helpers.sh ep08-bedwars` 后用 `.command` 实拼一遍（接缝 0 ms、帧数 37051）、清晰度（成片 176 秒中间 960×540 的拉普拉斯方差 ÷ 原始渲染 `out/stills/t0176.00.png` > 0.5；旧的模糊版是 0.02）→ 提交 10 段 + srt + 合并脚本、撤掉 parts → 推送
- [x] 60 帧预览（8 Mbps，10 段）→ 看几帧确认床 / 回放 / 结束语都在、画面清楚 → 发用户
- [x] README 成品表改成 10 段、publish.md 分段说明改成 10 段 + 三种拿整条的办法；归档渲染会话；删定时任务

- [x] 第三版成片（`530e42a`）：31 段全是 v3 → 10 段 55–79 MiB，37051 帧；chapter_audio OK；合并脚本实拼：10 个接缝 0 ms、37051 帧；清晰度 0.81（第二版 0.02）；联系表看过（床被包住、回放说的是床、结束语在）。预览 2026-11-29 06:31 已发用户，16 个渲染会话已归档，定时任务已删。

## 精装重制（第四版成片 v4，2026-12-03 用户反馈后全面升级）

针对用户反馈（内容偏干缺亮点、BGM 换清澈轻音乐、打击感更饱满、修正原版持刀姿势），执行方案 A 全面重制：

- [x] 地图与 3D 特效升级（`src/textures.js`、`src/bwmap.js`、`src/bwfx.js`）：四队城堡门拱/发光锻炉/商店棚/队旗、钻石方尖碑祭坛、中岛绿宝石天空圣殿（含岩浆与瀑布）、远景日出云海与 16 座 4 层浮空小岛；新增 3D 火焰火球、闪烁膨胀空投 TNT、3D 末影珍珠瞬移、挖掘疲劳陷阱警报环与材质崩裂碎块；`test_bwmap.mjs` 15/15 通过。
- [x] 原版第一人称持刀与打击感升级（`src/scenes/kit.js`）：修正 `holder.rotation` 为 `[0, 58°, +25°]` 与柔和随相机补光，还原原版《我的世界》修长斜竖持剑与前左斜劈轨迹；强化近战方向微震屏、34 粒子金青暴击星爆与克制不泛白的剑弧。
- [x] 剧本、对局高光与双封面重做（`script.json`、`src/levels/match.js`、`src/scenes/bw.js`）：精简干巴价格背诵，新增 10 句高光实战解说（61 句总计，复用 51 句旧缓存）；串起中岛三刀拼杀抢绿宝石、挖掘疲劳陷阱实战反杀、火球炸桥掀飞守桥手、高跳空投 TNT 轰破红床外层暴露末地石、拆床 0.4× 剖面慢放回放、末影珍珠绕后贴脸三刀终结；重绘落日拱门亮剑 16:9 / 4:3 双封面。
- [x] 轻音乐 BGM 与饱满分层打击音效（`tools/audio.py`）：新增 92 BPM **清澈钢琴 + 原声木吉他指弹分解和弦** 轻音乐引擎（`"music": "light"`，平时舒缓无鼓、高光段落柔入爵士鼓刷与暖低音），重做 `swing / hit / crit / fireball / tnt_fuse / explode / bed_break / pearl / trap / kill` 10 套饱满分层音效。
- [x] 云端 10 路补配音（Run `#46932710996`，10/10 绿灯，CER `0.00–0.10`，`encheck` 全清）→ 真实时间轴 **`306.25s`**（36,750 帧）→ `leveltest`（`all levels OK`）、`smoothtest`（`smooth OK`，17/17 挥剑）、120fps `probe`（最大角速度 `175°/s`、角加速度 `1379°/s²`、0 跳变）→ S4 混音（**`-14.8 LUFS` / `-1.0 dBFS`**，说话时轻音乐低于人声 **`18.6 dB`**）。
- [x] 云端 20 路 1080p120 渲染与打包（Run `#46934060828`，`f4d0de2`，S1–S13 全部自动门禁绿灯）：10 段成片 `46.43–79.35 MiB`（全部 ≤ 85 MiB，总计精确 36,750 帧）、`chapter_audio --check` 全通；90 kHz MPEG-TS 无损整条成片 `706.95 MiB`（精确 `120/1` CFR、显示序 PTS 唯一 `[128]`、9 处接缝全部 **`+0.00 ms`**）、60fps 预览版 `295.13 MiB`（`8,083 kbps`）均已发布至 GitHub Release `ep08-bedwars-full` 并归档至 `D:\我的世界素材\起床战争1\`。
