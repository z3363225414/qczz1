# qczz1 仓库：我的世界小游戏起源 EP08《起床战争 · 一局打到底》

这个仓库只放第八期。新会话打开后**先读**：

1. `ep08-bedwars/PROGRESS.md`：做到哪一步、下一步做什么、断了怎么接（**以它为准**）
2. `FEEDBACK.md`：用户每次的要求、避雷清单（第一节表格必读；EP08 的要求在最后）
3. `docs/superpowers/specs/2026-11-28-ep08-bedwars-design.md`（设计）、`docs/superpowers/plans/2026-11-28-ep08-bedwars.md`（计划）
4. `README.md`：成品在哪（`ep08-bedwars/out/`）

## 用户的硬性要求（EP08，2026-11-28）

- 题材：**起床战争**，比第一期**更详细**；历史 + 玩法结合、**侧重玩法细节**；形式：一整局第一人称实况做主线。
- **按 rpgsc（EP07）的高标准**：史实 / 规则查证（`facts.md`）；旁白只用调好的那套（Qwen3-TTS Base 克隆 `narrator_ref.wav`，lint、encheck、绝不变速）；1080p **120 帧**；多会话配音和渲染；每一步提交推送。
- **动作要明显更流畅（走路、攻击都是），要有惊喜优化**：先做动作样片给用户确认；验收数字见计划的 Global Constraints（`tools/smoothtest.mjs`、`render.mjs probe`）。
- 规则以 Hypixel 起床战争为例（旁白里说明）；不报 IP、不排名、不推广；地图 / UI / 皮肤 / 名字原创。
- 成品只放 `ep08-bedwars/out/`：分段成片（每段 ≤ 90 MB）+ 两张封面 + 字幕；拼回整条用 `tools/join_chapters.sh`。
- **做完先把成片存进仓库，再发预览**；额度用完前推送；定时任务自动续做（全部完成后删掉）。

## 工作习惯

- 每做完一小步：更新 `ep08-bedwars/PROGRESS.md` → commit → `git push origin main`。
- 用户提了新要求：先记进 `FEEDBACK.md`（新开一节），再改。
- **渲染期间不要往 main 推改画面的东西**（渲染会话推段前会 pull）。
- 模型放 `models/`（不进仓库）；字体源的取法见 PROGRESS"环境"。EP07 的仓库 `z3363225414/rpgsc` 只读参考。
