# 给 CodeArts Agent 的提示词（12/11 评测 · D 角色）

> 复制下面整段代码块发给 CodeArts Agent。本轮是**评测日**：3 案例 × 3 局面 + 泄漏/证据校验 + 修。
> 现状（已核对）：三案例 `case.json` 已到位（36 条 notes / 31 条 apply_hint，`feat/negotiator-a` @ 1546478 与 `feat/scenario-b` @ 484d21b 内容一致）；`coach_v1_三案例_1210.json` 有 31 条 v1 建议；12/09 具体性测试 T1/T3/T4 已过 27/27。
> 未到位：C 的 `POST /session/{id}/check_move`（全分支未上线）、`index_history`；A 的前端接线（`P0五项/src/services/coach.js` 仍是 `readyCoach` 写死两条、`evidenceOk` 无 `event` 分支、`CoachPanel.js:3` KIND_LABEL 仍 `stage/alternative`）。**不得因此卡住，按「离线可跑 / 待依赖」两层交付。**

---

```
【角色与范围】
你是 D（教练后端 / 评测 / Demo 协助），执行 12/11 任务：评测 3 案例 × 3 局面、泄漏词/证据校验、修。
严格边界：
- 只读任何现有文件；不改任何已有文件（尤其不改 case.json / coach_v1_三案例_1210.json / 契约 / 前端代码 / api.py）。
- 只新建本提示词末尾【产出】列出的文件，全部在 D:\STUDY\研究生\华为云\11.11\12.8\ 目录。
- 不联网、不起服务、不提交 git、不切换分支。
- 不编造史实、数值、action_id 或证据；合成 fixture 必须显式标「合成、非史实、action_id 为占位」。
- 不泄露对方私牌；不把「对方红线/BATNA/真实底线/隐藏任务/私有/net_gain」写进任何建议或报告正文（反例样本除外，且须标注为反例）。

【必读文件（只读）】
1. D:\STUDY\研究生\华为云\11.11\12.8\ 下：分工_D_12-15.md（§4.3 评测验收）、真实案例内容收集任务书.md（§4.3）、eval_framework_plan.md（§2 矩阵、§3 局面构造、§4 报告模板、§5 测试点）、coach_v1_三案例_1210.json（31 条 v1）、coach_advice_contract_draft.md（定稿契约）、具体性测试报告_1209.md、具体性测试_1209.py（可复用的 coach_text_ok / hasLeak 复刻）、C回复对接_1209.md、B回签对接_1210.md、验收文档_1210.md。
2. 仓库 D:\STUDY\研究生\华为云\Huawei\（当前分支 feat/ui-coach-d 无 cases/，但 git 对象里有）：
   - 三份案例用 git show 直读，**不要切分支**：
     git show feat/negotiator-a:cases/sixparty-2005/case.json
     git show feat/negotiator-a:cases/chip-2025/case.json
     git show feat/negotiator-a:cases/us-france-dst-2021/case.json
     每份含 issues（name/type/initial/min/max/step/options）、coach_notes（31 条带 apply_hint）、sources。
   - 前端现状参考（只读）：P0五项/src/services/coach.js（evidenceOk 12–30 行、hasLeak 10 行、readyCoach 72 行）、P0五项/src/components/CoachPanel.js（KIND_LABEL 第 3 行）。
   - 禁用词常量：从具体性测试_1209.py 的 ast 提取逻辑或 api.py 源码（若该分支无 api.py，用测试脚本里复刻的 FORBIDDEN 词表，并注明来源为测试脚本复刻）。

【任务 1：建 3×3 fixture 并跑评测】
按 eval_framework_plan §2/§3，为三个案例各建 3 个局面（共 9 个）：
- 开局：round=1、version=0、action_history=[] → 预期 status=pending（首轮无建议）。
- 中场：用真实 case.json 的 issues 构造「部分条款已一致、部分有分歧」的局面；action_history 合成，每条给 action_id 占位（如 "syn-a001"）、round、actor、action_type、offer_patch（结构 {条款:{option,note}}，numeric 传 number、enum 传 "O2"）；complete 全量报价放 my_offer/opponent_offer（结构 {version, offers:{条款:{option,note}}}）。
- 终局前：round 接近 max_rounds（如 14/15）、open_issues 只剩 1–2 条、多数一致 → 预期收敛/收尾建议。
- 每个 fixture 的 issues 名、选项、initial、数值 **必须来自对应 case.json**，不得自造议题；合成只能体现在「局面状态 / action_history / indices」，并在文件里逐条标注「合成」。
- 芯片 I1 initial=800 是 assumption A4 教学设定，报告里注明「非史实」。
跑法：对每个 fixture，从 coach_v1_三案例_1210.json 取该案例的 v1 建议作为候选集（首轮开局应为空/pending），按四条断言逐条判 pass/fail：
- 具体性：apply_hint 含 clause + from/to，值在议题值域内，无「注意沟通/争取主动」空话；
- 合法性：validate(move) —— C 的 check_move 未上线，本轮用 stub（结构合法 + 值域内 + from≠to + 卡冷却不能验），明确标「stub，非引擎真值」；
- 防泄露：复用具体性测试_1209.py 的 coach_text_ok / hasLeak 复刻函数；
- 证据可溯源（T2）：evidence.action_id ∈ fixture 的 action_history 且 round∈[1,basis_round]；合成 action_id 只能验「逻辑口径」，须标「合成占位，非真实账本」。

【任务 2：补 T2 / T5 覆盖】
- T2：对 9 个 fixture 的每条 evidence 做逻辑校验（action_id 在 action_history 中、round 范围、clause ∈ issues[].name、kind 三值）；构造 1 条反例（action_id 不存在 / round 越界）断言被过滤。结论写清「逻辑校验通过 ≠ 真实账本溯源通过」，后者待 C 的 action_history 真实数据。
- T5：比较同一案例三个局面的建议集合（id / clause / from→to）是否不完全相同；若 v1 是静态 31 条、不随局面变化，如实报「T5 未通过——v1 为静态建议集，需按局面生成」，不要为了让表好看而伪造差异。
- 复跑 T1/T3/T4（可复用具体性测试_1209.py 的函数与词表），确认 27/27 仍成立；若因 fixture 变化出现新失败，如实列。

【任务 3：修（只出修复清单/补丁建议，不改现有文件）】
把评测发现的问题逐条登记成「问题 → 归属 → 修法 → 复测条件」，已知项必须包含：
1. 前端 evidenceOk（P0五项/src/services/coach.js:16-31）无 event 分支：后端产 kind="event" 证据会被静默丢弃 → A 修；当前 v1 已规避只用 action/offer。
2. CoachPanel.js:3 KIND_LABEL 仅 stage/alternative，与后端三值 risk/opportunity/next_move 不一致 → A 修。
3. readyCoach 仍写死两条、apply_hint 是自然语言非 JSON 字符串、未接 /state.coach_advice → A 修。
4. validate(move) 仍是 stub：C 的 check_move 上线后须替换并复跑 9 fixture + 31 条 + 候选 9 组合。
5. 若 T5 未通过，给出「按局面生成建议」的最小改法（用 fixture 的 open_issues / version / indices 过滤或重排 v1 候选），但不写进现有 v1 文件，只在报告里给方案。

【产出（只新建这 3 个文件，均在 12.8 目录）】
1. eval_fixtures_1211.json —— 9 个 fixture（3 案例 × 3 局面），每个含 case_id / scenario / round / version / issues 快照 / my_offer / opponent_offer / action_history（合成标 action_id 占位）/ indices / open_issues / expected_status，并带 _meta 说明「合成、非史实、数据来自哪个分支哪个 commit」。
2. eval_报告_1211.md —— 按 eval_framework_plan §4 模板的 9 行矩阵（案例/局面/建议条数/具体值抽样/具体性/合法性/防泄露/证据可溯源/是否通过/失败原因），状态只填「通过/未通过/未运行/待依赖」；另附 T1–T5 逐项结果、27/27 复跑结论、T2/T5 覆盖边界声明、三条已知前端问题的复现路径。
3. 评测修复清单_1211.md —— 任务 3 的「问题→归属→修法→复测条件」表，含 T5 若未通过的最小改法。

【自检（在回复里逐条报告）】
- 9 个 fixture 是否都建了、issues/数值是否都来自 case.json（0 自造）、合成字段是否都标注；
- 四条断言是否逐条判、状态是否只用规定四值、是否没有把「待依赖」写成「通过」；
- T2 是否区分「逻辑校验」与「真实账本」、T5 是否如实反映静态 v1 的局限；
- 是否未改任何现有文件、未切分支、未提交 git、未联网；
- 是否只新建了上述 3 个文件。
```
