# 教练候选生成设计（v0 草案）

> 角色：D｜日期：2026-12-08｜依据：分工_D_12-15 §4.2、§8-3
> 范围：**离线、规则生成**，不依赖 LLM 也能出结果；不生成非法行动；不泄露对方私牌。本文只交设计，不改代码。
> 一句话：`枚举合法着法(卡×条款×取值) → validate 过滤非法 → 公开信号打分 → 取前 2–3 条 → 模板填具体值 → 产出契约定 items`。

---

## 1. 输入 / 输出

| 类别 | 内容 | 来源 |
|---|---|---|
| 场景定义 | issues（numeric: unit/range/initial；enumerated: options/order/score_by_party）、clause_roles、negotiability(ZOPA) | `case.json`（B/A 产出）；旧结构见 `main_chip_controls.json` |
| 我方私牌 | goals(target/weight)、redlines(hard)、batna | `private_state_by_party[my_actor]`（**只用于排序与避线，不写入 why**） |
| 公开状态 | 我方报价、对方报价、对方公开立场、指数变化、action_history | 引擎投影 `/state`（C/A） |
| 卡表 | 14 张卡 id / action_types / payload / cooldown / uses_per_game | `card_registry.json`（现有，冻结） |
| 输出 | 2–3 条 suggestion，映射为 §契约的 `items` | 本模块 |

> 边界：本模块**只产出候选**，不做前端渲染（A）、不定义条款（B）、不实现合法着法引擎（C）。C 的校验接入前，用本地 stub 兜底（见 §3）。

---

## 2. 枚举「卡 × 条款 × 取值」

### 2.1 可用卡分类（取自 `card_registry.json`，不新增）

| 类别 | 产生版本? | 卡（card_id） | 是否进 `moves` |
|---|---|---|---|
| 报价塑造 shaping | 是 | `anchor_offer` 锚定报价、`conditional_concession` 条件让步、`issue_bundle` 议题捆绑、`issue_split` 分拆议题 | 是 |
| 条款控制 clause_control | 是 | `effective_condition` 附加生效条件、`performance_node` 设置履约节点、`exit_clause` 加入退出条款 | 是 |
| 终局 closing | 是 | `final_offer` 最后报价（每局 1 次） | 是（终局前可用） |
| 信息试探 info | 否 | `probe_priority`、`demand_basis`、`verify_capacity` | 否（不进 moves，可作 fallback/why 支撑） |
| 进程控制 procedure | 否 | `adjourn` 暂时休会、`mediation` 请求调解 | 否 |
| 立场表态 stance | 否 | `public_commitment` 公开承诺 | 否 |

> 只有 `quote_board=true`（产生 version）的卡能落到报价板，因此 `moves` 只由前四类生成；info/procedure/stance 用于「什么时候该问 / 该暂停」类建议，不携带 from→to。

### 2.2 取值集合（每个 target clause）

| 条款类型 | 候选取值 `to` 的构造 | 说明 |
|---|---|---|
| numeric | `{现状 initial, 我方目标 target, ZOPA 中间值, 对方最近报价}` 去重，按 `range.step` 对齐，且落在 `[min,max]` | 例：I1 ∈ {800, 1500, 1150, 800} → {800,1150,1500} |
| enumerated | `{我方目标 option, order 相邻可成交 option, 对方最近 option}`，按 `score_by_party` 判可成交性；**排除我方 hard redline 外** | 用 order/score 推导，不猜 |
| 初始 `from` | 取当前版本该条款取值（新提议可为 null） | 与旧值对照生成 from→to |

### 2.3 组合与裁剪

- 组合数 = 卡数(≤8) × 目标条款数(≤4) × 取值数(≤4)；对每个组合构造：
  `move = { card_id, clause, from, to, action_type }`，`action_type` 取卡的 `action_types` 中与 quote_board 相容者。
- 先按**硬过滤**裁剪：`to` 越我方 hard redline → 丢；卡 cooldown 未过 / `uses_per_game` 耗尽 → 丢；`card_id` 不允许该 `action_type` → 丢。
- 再交 `validate(move)`（§3）二次过滤。

---

## 3. `validate(move)` 接口签名与 stub

> 等 C 提供合法着法校验后接入。C 未就绪时用本地 stub，**保证不生成非法行动**。

**签名（与 C 对齐目标）**

```
validate(move, ctx) -> { ok: boolean, reason: string | null }
  move = { card_id, clause, from, to, action_type }
  ctx  = {
    scenario,          // issues / options / ranges / clause_roles
    state,             // 当前 /state 投影：offers / history / action_points / cooldown
    card_registry,     // 14 张卡
    my_private,        // 我方 goals / redlines（仅我方，勿读对方私牌）
    legal_move_checker // C 注入；null 时降级为本地静态校验
  }
```

**校验项（本地 stub 覆盖前 6 项；第 7 项等 C）**

| # | 校验 | 失败 reason |
|---|---|---|
| 1 | `card_id` ∈ card_registry | `UNKNOWN_CARD` |
| 2 | `card.action_types` 含 `action_type` | `CARD_ACTION_MISMATCH` |
| 3 | `clause` ∈ 场景条款名 | `UNKNOWN_CLAUSE` |
| 4 | `to` 合法（numeric∈range 且 step 对齐 / enum∈options） | `ILLEGAL_VALUE` |
| 5 | 卡 cooldown 未激活、`uses_per_game` 未耗尽 | `CARD_UNAVAILABLE` |
| 6 | `to` 不越我方 hard redline | `OWN_REDLINE`（内部原因，**不写入 why**） |
| 7 | C 引擎判定为合法着法（状态机/条款可修改性） | `ILLEGAL_MOVE` |

**stub（JS 伪码，接入 C 时只替换第 7 项）**

```js
export function validate(move, ctx) {
  const cards = ctx.card_registry.cards || [];
  const card = cards.find((c) => c.id === move.card_id);
  if (!card) return { ok: false, reason: 'UNKNOWN_CARD' };
  const allowed = card.action_types || [];
  if (allowed.indexOf(move.action_type) < 0) {
    return { ok: false, reason: 'CARD_ACTION_MISMATCH' };
  }
  const issue = (ctx.scenario.issues || []).find((i) => i.name === move.clause);
  if (!issue) return { ok: false, reason: 'UNKNOWN_CLAUSE' };
  if (!valueAllowed(issue, move.to)) return { ok: false, reason: 'ILLEGAL_VALUE' };
  if (!cardAvailable(card, ctx.state)) return { ok: false, reason: 'CARD_UNAVAILABLE' };
  if (breaksOwnRedline(ctx.my_private, move.clause, move.to)) {
    return { ok: false, reason: 'OWN_REDLINE' };
  }
  if (typeof ctx.legal_move_checker === 'function') {
    return ctx.legal_move_checker(move, ctx.state)
      ? { ok: true, reason: null }
      : { ok: false, reason: 'ILLEGAL_MOVE' };
  }
  return { ok: true, reason: null }; // C 未接入：静态校验通过即放行
}
```

> 关键：**validate 失败的候选直接丢弃**，绝不进入打分与输出。C 接入后 `legal_move_checker` 为唯一真值源，stub 只作离线兜底。

---

## 4. 打分信号白名单

**允许使用（且仅这些）**

| 信号 | 来源 | 用途 |
|---|---|---|
| 对方最近报价 | `opponent_offers`（公开投影） | 判断分歧/可交换点 |
| 让步轨迹 | `action_history` 中对方历次 offer_patch | 判断对方在退/在硬 |
| 对方公开立场 | `public_position`（parties.public） | 引证 why |
| 指数变化 | `indices` delta（公开指数） | 估 expected |
| 我方私牌 | goals/redlines/batna | **仅排序与避线**，不进 why |

**明确禁止**

- **禁止**把对方私牌（对方 redlines / weights / BATNA / hidden_task）以任何形式写进 `why / moves / expected / title`。
- `why` 只能引用可在 `action_history` 追溯的公开 `action_id`。
- 输出前必须过禁用词表（沿用后端 `FORBIDDEN_COACH_WORDS`：对方红线 / 对方真实 / 对方BATNA / 真实底线 / 私有 / net_gain / 隐藏底牌），命中即整条丢。

**打分函数（示例，权重可调，非最终值）**

```
score(move) =
    w1 * progress(move)         // 让步轨迹：推进不倒退加分
  + w2 * my_weight(move.clause) // 我方 goals.weight（私牌，仅排序）
  + w3 * est_index_gain(move)   // 预估公开指数收益
  - w4 * redline_risk(move)     // 距我方硬红线越近扣越多
  - w5 * card_cost(card)        // cooldown / uses 代价
```

> 排序取 **top 2–3**；`kind` 由 move 性质映射：推进未决条款→`next_move`；提示分歧/红线逼近→`risk`；发现共识/交换支点→`opportunity`。

---

## 5. 取前 2–3 条 · 模板填具体值 · LLM 可选 · 离线

- **取前 2–3 条**：按 score 降序，去重（同 clause 同 to 只留一条），补齐 `title/why/cost/fallback/expected`。
- **模板填具体值**（离线核心，不依赖模型）：

  | 字段 | 模板 |
  |---|---|
  | title | `用{card_name}把{clause}从{from}抬到{to}`（≤16） |
  | why | `{对方最近动作 R{n}}后{clause}仍差{差距}，现在{动作}可{收益}，且{公开立场支撑}` |
  | cost | `{ap}行动点 · 冷却{cooldown} · {风险}` |
  | fallback | `若拒：改用{备选卡}{clause}→{备选值}` |
  | expected | `预估：{指数}={delta}`（必带「预估」） |

- **LLM 仅可选润色**：默认关闭；开启时只允许改写 `why/title` 措辞，**不得改 moves 数值、不得新增事实**；关闭时用模板原文，**完全离线可跑**。
- **同输入同输出**：规则生成必须确定性（`generated_at` 由缓存层固定），保证同 `basis_version` 逐字节一致。

---

## 6. 六方会谈 I1 占位示例（3 卡 × 3 取值 → 2 条建议）

> 📌 **本节已被取代（12/09）**：案例包已到位，真实值的候选 v0 见同目录 `六方I1候选v0_1209.md`（`O1→O2`、真实 option_id、对齐 A 定稿契约）。本节保留仅作「枚举→过滤→打分→输出」机械流程的示意，**不要按此处的占位值实现**。
>
> ⚠️ **不编造史实**：六方会谈 `case.json` 尚未产出，「I1 议题名 / 选项 / 数值」以 **B 定稿为准**，下表凡涉及具体议题与取值一律写 `<待B/I1确认>`。本示例只演示**枚举→过滤→打分→输出**的机械过程。

**假设（占位）**：I1 为可报价议题，候选取值档位 = {现值 `<待B/I1确认-现值>`, 目标档 `<待B/I1确认-目标>`, 折中档 `<待B/I1确认-折中>`}；我方 hard redline 允许上述档位（以 B 私牌为准）。

**枚举矩阵（3 卡 × 3 取值 = 9 组合）**

| # | card_id | clause | from | to | validate | score | 结局 |
|---|---|---|---|---|---|---|---|
| 1 | `anchor_offer` | `<待B/I1确认>` | 现值 | 目标档 | pass | 0.82 | ✅ 入 top |
| 2 | `anchor_offer` | 同上 | 现值 | 折中档 | pass | 0.51 | 备选 |
| 3 | `anchor_offer` | 同上 | 现值 | 现值 | fail(无变化) | — | 丢 |
| 4 | `conditional_concession` | 同上 | 现值 | 目标档 | pass | 0.88 | ✅ 入 top |
| 5 | `conditional_concession` | 同上 | 现值 | 折中档 | pass | 0.60 | 备选 |
| 6 | `conditional_concession` | 同上 | 现值 | 现值 | fail | — | 丢 |
| 7 | `issue_bundle` | 同上 | 现值 | 目标档 | pass(cooldown ok) | 0.74 | ✅ 入 top |
| 8 | `issue_bundle` | 同上 | 现值 | 折中档 | pass | 0.49 | 备选 |
| 9 | `issue_bundle` | 同上 | 现值 | 现值 | fail | — | 丢 |

**打分后取前 2 条（输出契约定 items，示例值全为占位）**

```json
[
  {
    "kind": "next_move",
    "title": "用条件让步抬I1到目标档",
    "card_id": "conditional_concession",
    "moves": [
      {"clause": "<待B/I1确认>", "from": "<待B/I1确认-现值>", "to": "<待B/I1确认-目标>"}
    ],
    "why": "对方上轮把<待B/I1确认>压回现值档，公开口径仍称不先单方面让步；此时用条件让步抬到目标档，换其在<待B/I1确认-交换议题>上给准数。",
    "cost": {"ap": 1, "cooldown": 1, "risk": "对方可能反向压价"},
    "fallback": "若拒：改用议题捆绑，把<待B/I1确认>与<待B/I1确认-交换议题>绑定再谈",
    "evidence": [{"round": 3, "action_id": "<待B/I1确认:对手R3报价action_id>", "label": "R3 对手报价"}],
    "expected": {"indices": {"对方.trust": "预估±0"}, "confidence": "低", "note": "预估"}
  },
  {
    "kind": "opportunity",
    "title": "用议题捆绑锁定I1支点",
    "card_id": "issue_bundle",
    "moves": [
      {"clause": "<待B/I1确认>", "from": "<待B/I1确认-现值>", "to": "<待B/I1确认-目标>"},
      {"clause": "<待B/I1确认-交换议题>", "from": "<待B/I1确认-现值>", "to": "<待B/I1确认-可让档>"}
    ],
    "why": "对方在<待B/I1确认-交换议题>上的公开表态已出现松动信号（见上轮报价），可把两条捆绑：我方在交换议题让一档，换I1抬到目标档。",
    "cost": {"ap": 1, "cooldown": 2, "risk": "捆绑过宽可能拖慢节奏"},
    "fallback": "若拒：退回条件让步单条推进",
    "evidence": [{"round": 3, "action_id": "<待B/I1确认:对手R3报价action_id>", "label": "R3 对手报价"}],
    "expected": {"indices": {"我方.interest": "预估+", "对方.image": "预估+"}, "confidence": "低", "note": "预估"}
  }
]
```

> 上例中所有 `<待B/I1确认…>` 待 B 的 `case.json` 到位后替换为真实议题名、option_id、数值与 action_id；**在此之前不得填任何看似真实的史实/数值**。

---

## 7. 对照 §4.2 验收自检

| §4.2 要求 | 本设计如何满足 | 自检结论 |
|---|---|---|
| 枚举合法着法：卡 × 条款 × 取值，用 C 校验不生成非法行动 | §2 枚举 + §3 `validate`（C 接入前 stub 兜底），非法候选直接丢 | ✅ 设计满足，待 C 接入强化 |
| 打分只用公开信号 + 我方私牌，不把对方私牌写进理由 | §4 白名单 + 禁止清单，`why` 只引公开 action_id | ✅ |
| 取前 2–3 条、模板填具体值、LLM 只可选润色、离线不依赖 | §5 top2–3 + 模板 + LLM 默认关闭 | ✅ |
| 每条有具体数值 | moves 必含 from→to 具体值，title 含数值 | ✅（依赖 B 提供 issue 取值域） |
| 不同局面给不同建议 | 取值集随 `opponent_offers/history` 变化，打分随信号变化 | ✅（待 fixture 验证，见 eval 计划） |
| 不出现「注意沟通」这类空话 | 模板强制填 clause+数值+action_id，禁用词表过滤 | ✅ |

---

## 需确认项（汇总）

- [ ] **B**：六方会谈 `case.json`（I1 议题名/选项/数值/初始值）——决定 §6 示例能否填实。
- [ ] **B**：每议题 `coach_notes`（§4.8）到位后，将作为打分与模板的「具体建议」参考源。
- [ ] **C**：合法着法校验接口（`legal_move_checker` 的入参/返回）——决定 §3 第 7 项替换方式。
- [ ] **C**：状态投影字段（offers/history/cooldown/action_points_left）口径。
- [ ] **A**：`moves.clause` 能否定位报价板行（DOM 定位钩子）。
- [ ] **D 内部**：打分权重初值（w1–w5）需用 eval fixture 标定，本轮仅给占位。