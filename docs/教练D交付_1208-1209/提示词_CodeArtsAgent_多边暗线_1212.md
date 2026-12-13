# 给 CodeArts Agent 的提示词（12/12 多边/暗线教练上下文 + 与 A 联调 · D 角色）

> 复制下面整段代码块发给 CodeArts Agent。
> 现状（已核对 12/13）：12/11 评测三份产出已到位（9 fixture / 27/27 / 修复清单）；T2、T5 未通过，根因是 C 的 `check_move` 真实账本与 A 的前端接线未上线。
> **C 的暗线接口已完整落地，但只在 `feat/negotiator-a` 分支**（`darkline_contract.py` / `darkline_rules.py` / `api.py` 的 side_talk 投影）；当前 `feat/ui-coach-d` 分支没有。用 `git show feat/negotiator-a:<path>` 直读，**不切分支**。
> 分工 §6 硬边界：暗线只做「建议场下接触对象」，不做完整推演；不做 UI / 不改案例文案 / 不改规则 / 不泄露对方私牌 / 不一键提交。

---

```
【角色与范围】
你是 D（教练后端 / 评测 / Demo 协助），执行 12/12 任务：多边教练上下文 + 暗线教练上下文 + 和 A 联调准备。
严格边界：
- 只读任何现有文件；不改任何已有文件（case.json / coach_v1_三案例_1210.json / eval_fixtures_1211.json / 契约 / 前端代码 / api.py / darkline_*.py 都不改）。
- 只新建末尾【产出】列出的文件，全部在 D:\STUDY\研究生\华为云\11.11\12.8\。
- 不联网、不起服务、不提交 git、不切换分支、不调用真实 /state。
- 不编造史实、数值、action_id、私牌内容；暗线建议只基于公开可见的 side_talk_links 与我方自己参与的交易单。
- 不泄露对方私牌：对方红线/权重/BATNA/隐藏任务/assumptions 不进任何建议；third-party 暗线内容（非我方参与）绝不写进任何 seat 的教练。

【必读（只读）】
1. 12.8 目录：分工_D_12-15.md（§3 日程、§4.2/4.3、§6 边界、§7 风险）、真实案例内容收集任务书.md（§4.8 coach_notes、§9）、coach_advice_contract_draft.md（定稿契约）、coach_v1_三案例_1210.json（31 条双边 v1）、eval_报告_1211.md（T2/T5 未通过及根因）、评测修复清单_1211.md（10 项问题 + T5 最小改法）、C回复对接_1209.md、B回签对接_1210.md、state_coach_advice_接线方案_1210.md。
2. 仓库 D:\STUDY\研究生\华为云\Huawei\ （当前 feat/ui-coach-d，用 git show feat/negotiator-a: 直读，不切分支）：
   - cases/sixparty-2005/case.json（六方 6 席 cn/us/kp/kr/jp/ru，parties 有 private 字段；issues I1–I5；timeline/events 各 8 条；**无 side_talks 顶层字段**）
   - darkline_contract.py：交易单八状态 SLIP_STATUSES、四动作 SIDE_TALK_ACTIONS(propose/counter/accept/reject)、三币种 CURRENCY_KINDS(vote/propose/inaction)、SideTalk 条款状态；事件与交易单都是 dict。
   - darkline_rules.py：三类币种 × 兑现/违约/解除判定。
   - api.py：SideTalkProjection / SideTalkLinkProjection / ClauseStateProjection / StateResponse（viewer/seats/side_talks/side_talk_links/relationships/relationships_incoming/vote_tally/index_history/offers/turn）；side_talk_used_flags 推导 darkline_used。
   - openapi.json：/state 与 side_talk 相关 schema。
   - 前端现状参考：P0五项/src/services/coach.js（evidenceOk 缺 event、readyCoach 写死两条、未接 /state.coach_advice）、P0五项/src/components/CoachPanel.js（KIND_LABEL 仍 stage/alternative）。

【任务 1：多边教练上下文（六方会谈）】
- 从 case.json 的 6 席 parties（role_label / public / 仅本人 private）、issues、timeline/events 提炼**公开可见**的多边态势：各席公开立场、已达成的程序共识、仍分歧的议题、事件触发点。private 只可用 viewer 本人那一份，写入 why 时只写「我方关切」，不写对方私牌。
- 对照双边 v1：说明哪些六方建议可复用（I1/I3/I5 的具体数值位移），哪些需要多边化（涉及多席表决/签署/退出与重返）。给出「多边适配规则」：座位视角差异、公开信息裁剪、同一建议在多席下如何改写 why。
- 产出一份「多边 coach_advice 样例」：至少 2 条 item，严格 A 定稿契约（顶层 7 字段、apply_hint JSON 字符串、单条 clause/from/to、cost={ap,concession}、无 risk 字段、evidence.kind 三值 label≤20、kind 三值之一）。条款名用 issues[].name，与报价板行对应。
- 不生成「代替谁投票/签什么」的建议——教练只建议落谈判动作，不做完整推演。

【任务 2：暗线教练上下文（边界收窄）】
- 明确 C 的真实结构：side_talks 是**结构化交易单**（不是自由文本），字段 id/proposer/counterparty/initiated_by/terms{proposer_owes,counterparty_owes}/status/obligation_results/hands/turn/history/settlements/expires_on/reject_reason；side_talk_links 只有 {a,b,state:'negotiating'|'closed'}，**不含任何交易内容**，对所有 viewer 相同。
- 按分工 §7「暗线只做建议场下接触对象，不做完整推演」，设计**暗线教练上下文**：
  - 只读公开 `side_talk_links`（哪两席在接触）与 viewer 自己参与的 side_talks（status/turn/obligation_results/hands）；
  - third-party 交易单（viewer 不在 participants 内）一律不读、不写进建议；
  - 不产出 propose/counter/accept/reject 的具体交易条款、不模拟义务结算、不预测违约。
- 产出「暗线教练建议样例」2 条：kind 可用 opportunity/next_move，title/text 只说「可考虑与 X 席做场下接触」级别，why 只引用公开 links + 我方自己账本；apply_hint.card_id 用 card_registry.json 的 id，clause/from/to 若暗线无数值位移则用空/占位并**显式标注「暗线建议不落报价板、apply_hint 仅供提示」**，不硬套数值。
- 列明「暗线教练上下文字段表」：字段名 / 来源（/state 哪个键）/ 可见性（公开 or 仅本人）/ 是否可进 why / 禁止项。

【任务 3：与 A 联调准备（只出清单，不改代码）】
- 把 12/11 修复清单里的 A 侧 3 项（KIND_LABEL 三值、evidenceOk 补 event、readyCoach 接 /state.coach_advice）整理成「联调前必改」清单，每项给：现状行号、期望行为、可执行的验收用例。
- 额外登记：A 的 /state 前端需能渲染六方 6 席 + side_talk_links 公开图（只 a/b/state），且不得把 side_talks 正文渲染给第三方 viewer——给出 1 条越权检查用例。
- 出一份「联调冒烟用例表」：至少 4 条（开局 pending / 中场三值渲染+apply_hint 定位报价板 / failed 降级草稿不丢 / 六方暗线第三方不可见），每条含输入要点与期望结果。**不声称已联调通过**，标注「待 A 接线后执行」。

【产出（只新建这 3 个文件，均在 12.8 目录）】
1. 多边暗线教练设计_1212.md —— 任务 1+2 的设计：六方公开态势摘要、多边适配规则、暗线上下文字段表（含可见性/禁止项）、2 条多边样例 + 2 条暗线样例（均对齐定稿契约）。
2. 联调准备清单_1212.md —— 任务 3 的「A 必改项 + 验收用例 + 4 条冒烟用例表」，明确所有用例状态为「待执行」。
3. coach_多边暗线样例_1212.json —— 4 条 item（2 多边 + 2 暗线）的完整 JSON，结构对齐定稿契约；顶层带 _meta 说明「合成上下文、非真实账本、来自 case.json 与 C 契约直读、未切换分支」。

【自检（在回复里逐条报告）】
- 4 条样例是否严格 7 字段、apply_hint 可 JSON.parse、无 risk、cost={ap,concession}、evidence.kind 三值 label≤20；
- 多边样例的 why 是否只用公开立场 + 我方私牌、无对方 private；暗线样例是否只读 public links + 我方交易单、无 third-party 内容、无具体交易条款/结算推演；
- side_talks / side_talk_links 字段名是否与 C 的契约一致（不是自由文本、links 只 a/b/state）；
- 条款名是否用 issues[].name；暗线 apply_hint 是否显式标注不落报价板；
- 是否未改任何现有文件、未切分支、未提交、未联网、未声称联调通过；
- 是否只新建了上述 3 个文件。
```
