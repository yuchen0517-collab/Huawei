# 给 CodeArts Agent 的提示词（12/13 Demo 教练片段 + QA 清单定稿 + 修 bug · D 角色）

> 复制下面整段代码块发给 CodeArts Agent。
> 现状（已核对 2026-12-13 16:06）：
> - 12/12 三份产出已齐：`多边暗线教练设计_1212.md`、`联调准备清单_1212.md`、`coach_多边暗线样例_1212.json`；未切分支、未联网、未起服务、未声称联调通过。
> - 但 `coach_多边暗线样例_1212.json` 有 3 个契约缺陷：4 条 item 顶层各多一个 `_scope`（严格 7 字段被破坏）；2 条暗线 `apply_hint.why` 与 `text` 不同文；2 条暗线 `ap_cost=null` 但 `apply_hint.cost.ap=1`。`多边暗线教练设计_1212.md` 开头“已过 7 字段”的声明需同步更正。
> - A 侧三项（`evidenceOk` 补 event、`KIND_LABEL` 三值、`readyCoach` 接 `/state.coach_advice`）在仓库 HEAD 仍是 2026-11-20 的旧代码，未接线；C 已于 12/13 功能冻结（`/state`、`check_move`、`side_talk`、`card_registry` 形状不再改）。冻结说明在 `origin/feat/tts-broadcast @ 15e3677`，当前 `feat/ui-coach-d` HEAD 为 `e1c29ce`（12.10），工作区不含该文件，须用 `git show origin/feat/tts-broadcast:docs/C_1213_freeze.md` 直读。
> - 因此 12/13 只能交付**脚本、清单、离线修复与离线复测**；不能声称真实联调、录屏或 3×3 全绿通过。
> 分工依据：`分工_D_12-15.md` §3（12/13 = Demo 教练片段 / QA 清单 / 修 bug）、§4.4、§6。

---

```
【角色与范围】
你是 D（教练后端 / 评测 / Demo 协助），执行 12/13 任务：Demo 教练片段脚本 + QA 清单定稿 + 修 bug（D 自身产出与 T5 离线复测）+ 12/12 修正版归档。

严格边界：
- 不联网、不起服务、不切分支、不提交 git、不调用真实 /state、不生成录屏文件、不声称真实联调通过。
- 不改 A/C/B 的任何文件：`P0五项/src/services/coach.js`、`P0五项/src/components/CoachPanel.js`、`教练Agent/src/core/coach.js`、`api.py`、任一 `case.json`、`card_registry.json`、`openapi.json`、契约文件一律只读。
- 允许且仅允许修改 D 自己产出的 2 个既有文件：`coach_多边暗线样例_1212.json`、`多边暗线教练设计_1212.md`；后者的修改范围仅限开头自检声明、§5.2 暗线样例说明、§6 契约对齐声明，不动六方态势/字段表等其他内容。
- 只新建【产出】列出的文件，全部在 `D:\STUDY\研究生\华为云\11.11\12.8\`；归档副本写到仓库 `D:\STUDY\研究生\华为云\Huawei\docs\教练D交付_1208-1209\`，不提交。
- 不编造史实、数值、action_id、真实账本、真实轮次；合成数据必须在文件与讲稿中显式标注“合成/示例局面”。
- Demo 口径硬要求：说“引擎枚举 + 公开信号打分”，禁止说“AI 建议 / AI 生成 / 智能推荐”；教练只建议、不自动提交、不替玩家改 round/version/ap/草稿。

【必读（只读）】
1. `分工_D_12-15.md`（§3/§4.4/§6）、`coach_advice_contract_draft.md`（定稿契约：item 顶层严格 7 字段、apply_hint 为 JSON 字符串、why 与 text 同文、cost={ap,concession}、无 risk）。
2. `qa_checklist_draft.md`（Q1–Q12 与 Demo 讲法）、`docs/demo-storyboard.md`（仓库内，10 镜 03:20 主分镜；本任务只补教练片段，不改写主分镜）、`联调准备清单_1212.md`（A 必改 3 项 + 越权用例 + 5 条冒烟用例，状态全为待执行）。
3. `eval_报告_1211.md`、`评测修复清单_1211.md`（T2/T5 未通过；T5 最小改法在 §2；T2 保持未通过）、`eval_fixtures_1211.json`（9 fixture，含 open_issues/version/indices）、`coach_v1_三案例_1210.json`（31 条静态 v1，禁止改写）。
4. `coach_多边暗线样例_1212.json`、`多边暗线教练设计_1212.md`（本轮纠偏对象）、`C_1213_freeze.md`（当前 HEAD `e1c29ce` 不含该文件；用 `git show origin/feat/tts-broadcast:docs/C_1213_freeze.md` 直读 `15e3677` 版本；确认冻结范围与已知缺口）。
5. 仓库现状只读核对：`P0五项/src/services/coach.js`、`P0五项/src/components/CoachPanel.js`（确认 A 三项仍未改）；`docs/教练D交付_1208-1209/`（归档目标目录）。

【任务 1：先修 12/12 产出（D 自身 bug）】
- 对 `coach_多边暗线样例_1212.json` 做最小修复：
  1. 删除 4 条 item 顶层的 `_scope`，使每条严格只剩 `id/kind/title/text/evidence/ap_cost/apply_hint` 七个字段；原 `_scope` 信息若有保留价值，合并进 `_meta`，不得留在 item 层。
  2. 2 条暗线 item 令 `apply_hint.why` 与 `text` **完全同文**；“暗线建议不落报价板、apply_hint 仅供提示、不自动提交”的显式标注必须同时留在 `text` 与 `why`。
  3. 2 条暗线的 `ap_cost` 与 `apply_hint.cost` 对齐为：`ap_cost=null`、`apply_hint.cost={"ap":0,"concession":"-"}`；并在 `text`/`why` 写明“仅场下接触提示，不消耗行动点、不落报价板”。`cost.ap` 保持 int，符合契约。
  4. 更新 `_meta` 的 `apply_hint_note` / `evidence_note`，说明暗线为占位、不进 /state 正式协议、前端需补 event 分支后才显示。
- 同步更正 `多边暗线教练设计_1212.md`：开头“已过 7 字段”的声明改为“经 12/13 纠偏后过 7 字段”；§5.2 表格补 ap_cost=null/cost.ap=0 口径；§6 补一句“暗线样例为联调设计输入，不作为正式 coach_advice 下发”。其他章节不动。
- 修复后做机器校验并在回复逐条报告：4 条 item 顶层字段集合完全等于 7 字段；`apply_hint` 均可 `JSON.parse`；无 `risk`；`cost` 键恰为 `{ap,concession}`；`evidence.kind∈{action,offer,event}` 且 `label≤20`；`title≤16`；4 条 `why==text`；`ap_cost` 与 `cost.ap` 口径一致；无对方私牌与 third-party 暗线内容。

【任务 2：Demo 教练片段脚本】
- 新建 `demo_教练片段脚本_1213.md`，作为仓库 `docs/demo-storyboard.md` 的**补充片段**，不改写主分镜、不增加未实现功能出镜。
- 内容要求：
  1. 时长 60–90 秒，5–6 镜，逐镜给时间码、画面、操作、旁白（每镜 ≤2 句）、截图证据点。
  2. 用纠偏后的 `coach_多边暗线样例_1212.json` 中 **1 条多边 next_move**（建议 `sixparty-2005-I1-multi-01`）走全链路：卡片三值标签 → `JSON.parse(apply_hint)` → `clause` 定位报价板行并高亮 → 玩家手动改条款/提交 → 新建议 basis_version 变化。明确“教练不写 round/version/ap/草稿、不自动提交”。
  3. 每镜标注数据性质：本片段使用**合成示例局面**（`_meta.synthetic_note`），不是真实 action_history；不得声称来自真实后端账本。
  4. 写清 A 未接线时的降级讲法：用静态图/离线回放展示卡片与高亮，旁白改口“这是按定稿契约生成的示例建议，接线后由 /state.coach_advice 下发”；不得假装在真实页面里跑通。
  5. 附“不能说的话”清单：AI 建议 / AI 生成 / 智能推荐、对方真实底线或 BATNA、胜率赔率、点一下自动提交、数据来自模型推断。
  6. 附录制前置检查：浏览器 100%、1440×900 与 1920×1080、版本号三处一致、无横向滚动条、点击停留 ≥1s、不遮挡版本号——引用主分镜第 2 节，不重复造标准。

【任务 3：QA 清单定稿】
- 新建 `QA清单_定稿_1213.md`，合并 `qa_checklist_draft.md` 的 Q1–Q12 与 `联调准备清单_1212.md` 的 5 条冒烟用例，形成一张主表。
- 每行固定列：`ID / 检查项 / 输入或复现步骤 / 期望结果 / 归属 / 当前状态 / 依赖 / 证据位置`。ID 沿用 Q1–Q12、SMOKE-1–SMOKE-5，不重编号。
- 状态只允许四值：`已验证 / 待验证 / 需依赖 / 待执行`。**只有本轮实际跑过并留下命令与输出的行可写“已验证”**；A/C 依赖项一律“需依赖”或“待执行”，不得写“已完成/通过”。
- 表后补三节：① C 12/13 冻结后不可变更项（接口形状、卡牌、ending、语音、case 结构）；② 已知未闭环项（T2 真实溯源未过、合法性仍是 stub、T5 仅离线模拟过、A 三项未接线）；③ 12/12 纠偏后的复测结果摘要（机器校验 12 项逐条结果是/否）。

【任务 4：修 bug — T5 离线过滤/重排（纯函数，不写回 v1）】
- 新建 `coach_局面过滤_1213.py`：实现纯函数 `select_items(case_id, open_issues, version, indices, v1_items)`，严格按 `评测修复清单_1211.md` §2：
  1. `version==0` 返回 `status=pending, items=[]`；
  2. 中场/终局前只保留 `apply_hint.clause ∈ open_issues` 的条目；
  3. `indices.trust` 越低越优先；终局前（`open_issues` 1–2 条）只留剩余 open issue 的收敛建议，并追加 1 条“收尾/accept 准备”文本；
  4. 不改 `coach_v1_三案例_1210.json`、不改 fixture、不改契约；输出仍是原 item 结构。
- 新建 `局面过滤复测报告_1213.md`：用 `eval_fixtures_1211.json` 的 9 fixture 跑该纯函数，逐一列出“案例 / 中场签名 / 终局前签名 / 是否不同 / 保留条数”，并复现修复清单 §2 表格里的 8/4/5 与 3/1/1 口径。
- 报告结论口径必须写：**“T5 在本纯函数离线模拟中通过；真实运行时 T5 仍待 A 接线后验证”**；同时写明 T2 仍“未通过”、合法性仍“stub”，不得扩大结论。

【任务 5：归档 12/12 修正版（不提交）】
- 将纠偏后的 `coach_多边暗线样例_1212.json`、`多边暗线教练设计_1212.md`、`联调准备清单_1212.md` 复制（不是移动）到 `D:\STUDY\研究生\华为云\Huawei\docs\教练D交付_1208-1209\`。
- 不覆盖该目录已有 15 份文件；若同名文件不存在则新建，存在则跳过并在回复中列出。不执行 git add / commit。

【产出清单（严格限定）】
修改（仅这 2 个既有文件）：
1. `coach_多边暗线样例_1212.json`
2. `多边暗线教练设计_1212.md`（仅自检声明 / §5.2 / §6）

新建（均在 12.8 目录）：
3. `demo_教练片段脚本_1213.md`
4. `QA清单_定稿_1213.md`
5. `coach_局面过滤_1213.py`
6. `局面过滤复测报告_1213.md`

仓库副本（复制，不提交）：
7. `Huawei/docs/教练D交付_1208-1209/coach_多边暗线样例_1212.json`
8. `Huawei/docs/教练D交付_1208-1209/多边暗线教练设计_1212.md`
9. `Huawei/docs/教练D交付_1208-1209/联调准备清单_1212.md`

【自检（在回复里逐条报告，不要写进文件）】
- 任务 1 的 12 项机器校验是否全部为“是”；若否，列出具体 item id 与失败项。
- Demo 脚本是否 60–90 秒、5–6 镜、每镜旁白 ≤2 句、无禁用说法、明确“合成示例局面”与 A 未接线降级讲法。
- QA 主表是否 17 行（Q1–Q12 + SMOKE-1–5）、状态是否只用四值、是否有任何未经实测却写“已验证/通过”的行。
- T5 报告是否覆盖 9 fixture、是否明确“离线模拟通过、真实运行时待验证”、是否保持 T2 未通过 / 合法性 stub。
- 是否只改了 D 自己的 2 个既有文件；是否未改 A/C/B 文件、未切分支、未联网、未起服务、未提交 git、未声称联调或录屏完成。
- 是否只新建了上述 4 个 12.8 文件 + 3 个仓库副本；仓库副本是否为复制而非移动、是否未覆盖既有文件。
```
