# 给 CodeArts Agent 的提示词（12/10 · 3 案例 v1 + 给 A 交付包）

> 复制下面整段代码块发给 CodeArts Agent。上一轮的具体性测试（27/27 PASS）已完成，本轮是续做，不要推翻或重写已有文件。

---

```
【角色与范围】
你是 D（教练后端 / 评测 / Demo 协助）。今天是 2026-12-10，按分工 D §3/§5 完成「3 案例教练 v1、接 /state.coach_advice、离线可用」，并产出「给 A 的三件套交付包」。只做 D 的活：不碰 UI（A）、案例文案（B）、规则/投票/结局/语音（C）、14 张卡重做。

【必读（只读，一律不修改）】
1. D:\STUDY\研究生\华为云\11.11\12.8\分工_D_12-15.md（§3 日程、§4 验收、§5 依赖）
2. D:\STUDY\研究生\华为云\11.11\12.8\真实案例内容收集任务书.md（§3 骨架、§4.8 notes、§9 进度）
3. D:\STUDY\研究生\华为云\11.11\12.8\coach_advice_contract_draft.md（A 已全部确认的定稿契约）
4. D:\STUDY\研究生\华为云\11.11\12.8\B回签对接_1210.md（B 口径、5 条决策、数据状态）
5. D:\STUDY\研究生\华为云\11.11\12.8\C回复对接_1209.md（checker / 状态口径；A 已拍板投影方案，risk 不进 v1）
6. D:\STUDY\研究生\华为云\11.11\12.8\六方I1候选v0_1209.md（v0 样例，格式参照）
7. D:\STUDY\研究生\华为云\11.11\12.8\具体性测试报告_1209.md（27/27 PASS，直接引用，不重跑）
8. D:\STUDY\研究生\华为云\11.11\12.8\qa_checklist_draft.md（Q1–Q12，降级项）
9. 三案例 case.json（见下）

【数据位置 —— 重要】
仓库已切到 feat/scenario-b @ 484d21b，cases/ 目录已就位。直接读取 D:\STUDY\研究生\华为云\Huawei\cases\{sixparty-2005,chip-2025,us-france-dst-2021}\case.json（只读），不要切换分支。
不要从 Diplomat_webdemo2.0、scenario agent v2/main_chip_controls.json 或旧 backup_dst_bilateral.json（中美版）取数据——都是旧版/编译产物，不用于枚举条款。

【数据现状（已核实，直接采用）】
- 六方会谈 15 条 notes：14 条有 apply_hint。议题与取值示例：I1 弃核范围与时限 O5→O3（×3）、I2 安全保障形式 O5→O2（×3）、I3 能源与经济援助 0→20 / 0→40（numeric）、I4 核查与履约 O4→O2 / O4→O3（×3）、I5 退出与重返 O5→O2 / O5→O3（×3）。
- 芯片 10 条 notes：8 条有 apply_hint。I1 芯片算力门槛 800→1200（×2）、I2 许可审批时限 90→60 / 90→120（numeric）、I3 第三国再出口限制 O3→O2、I4 关键矿产出口安排 O1→O2（×2）、I5 协议退出与救济安排 O2→O3。
- 美法数字税 11 条 notes：9 条有 apply_hint。I1 DST 税率与门槛 O1→O2（×2）、I2 追溯期 O1→O3（×3）、I3 市场国征税权 O3→O2（×2）、I4 301 报复关税 O2→O3、I5 过渡期与多边衔接 O3→O2。
- 5 条【无】apply_hint：六方 I3「设能源援助工作组」、芯片 I3「先提 O2 附实体清单例外」、芯片 I5「用 O2 协商延期」、数字税 I4「先给 O2 暂停 1 年」、数字税 I5「O3 与支柱一同步」。D 已决定「改写 a/c/d/e、删 b」，B 尚未执行 → 本轮 v1 跳过这 5 条，只在报告里列出，不编造 hint。
- 权威口径：chip-2025 实际是【5 议题，含 I2 许可审批时限】（B 回签说没有 I2，以文件为准）；I1 initial=800 是教学假设 A4，不是史实；clause 用 issues[].name（与报价板行一一对应）；数字税用 us-france-dst-2021。

【契约（定稿，不得改动）】
- 信封：{status:"pending"/"ready"/"failed", basis_round, basis_version, generated_at, items[], fail_reason}
- item 顶层固定 7 字段：id / kind / title / text / evidence / ap_cost / apply_hint
- apply_hint 是 JSON 字符串，内容单条：{card_id 或 action_type, clause, from, to, why, cost:{ap,concession}, fallback:{card_id?,clause,to}, expected}
- 多条款建议拆成多条 item，apply_hint 内【不放数组】；每条只保留一条 clause/from/to
- expected 为自由文本，不强制含「预估」
- cost 固定 {ap:int, concession:string}；ap 取 checker 的 action_points（投影方案）；risk 不进 v1（A 12/09 拍板），仅 D 内部打分用
- card_id 取 card_registry.json 的 id 键（14 张：anchor_offer / conditional_concession / issue_bundle / issue_split / effective_condition / performance_node / exit_clause / final_offer / probe_priority / demand_basis / verify_capacity / adjourn / mediation / public_commitment）；基础行动用 action_type（offer / counter_offer / conditional_exchange / accept / reject / walk_away）
- from/to：numeric 议题填 number，enumerated 填 option_id 字符串（如 "O2"）
- why 与 text 同文，只引用公开信号 + viewer 本人私牌，不写对方私牌（红线/权重/BATNA/隐藏任务/assumptions 原文）
- evidence.kind 只用 action / offer / event，label ≤20 字
- 离线结果必须与在线同一 schema

【产出（新建 3 个文件，都放 D:\STUDY\研究生\华为云\11.11\12.8\）】
1. coach_v1_三案例_1210.json
   把 31 条可落 apply_hint 逐条转成符合定稿契约的 coach_advice item，按案例分组。每条在文件内用非 schema 字段 `*_source` 标注来源 note 序号（便于溯源，注明该字段不进正式协议）。每个议题至少 1 条。from/to 严格取 note 的 apply_hint，不自行改数值；card_id 按 note 语义映射并在报告里说明依据。

2. 给A交付包_1210.md
   ① coach_advice JSON 样例：从 v1 里挑 3 条（每案例 1 条），说明 next_move / risk / opportunity 的渲染预期；
   ② 失败降级方案：status=failed 时的 fail_reason、旧 fetchCoach 回退、草稿不丢、不阻塞出牌、不自动提交；
   ③ 评测结果汇总：直接引用具体性测试 27/27 PASS，注明 T2 证据溯源 / T5 局面差异未覆盖、validate(move) 仍是 stub 待接 C 的 legal_move_checker、前端 evidenceOk 缺 event 分支需 A 修。

3. state_coach_advice_接线方案_1210.md
   /state.coach_advice 的字段、生成时机、离线降级路径、与前端 CoachPanel.js 的字段映射（kind 三值、evidence、apply_hint 如何定位报价板行）；只出方案，不改前端代码。

【硬约束】
- 不改任何现有文件（含 4 份已有草案、case.json、card_registry.json、api.py、前端代码）。
- 不编造史实、数值、action_id 或证据；来源缺失就标「待补」，宁缺勿假。
- 不把对方私牌写进 why/text；不做一键提交，教练只建议。
- 不联网、不起服务。
- 5 条无 hint 的 notes 不生成建议，只在报告的「跳过清单」列原因。
- 若发现契约与案例文件冲突，只报告，不擅自决定。
- 不要切换分支，也不要提交 git（仓库已在 feat/scenario-b，由用户自行处理提交）。

【产出前自检（逐条确认并在回复里报告）】
- 31 条 hint 是否全部转出、5 条跳过是否单列；
- 每条 item 是否恰好 7 字段、apply_hint 是否能 JSON.parse、是否单条 clause/from/to；
- from/to 类型是否与议题类型一致（numeric=number、enum="O2"）；
- why 与 text 是否同文、是否含禁区词；
- cost 是否 {ap,concession}、是否无 risk 字段、是否无「预估」强制；
- evidence.kind 是否只在三值内、label 是否 ≤20；
- 是否未修改任何现有文件、是否未切换分支。
```

---

> 备注给用户：仓库已手动切到 `feat/scenario-b`，提示词里的切换/切回指令已删除，Agent 直接读 cases/ 即可。产出后由你自行决定是否提交或切回分支。
