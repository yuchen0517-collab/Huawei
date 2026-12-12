# `/state.coach_advice` 接线方案（12·10）

> 角色：D（教练后端 / 评测 / Demo）｜日期：2026-12-10｜范围：**只出方案，不改前端代码、不改 api.py**
> 契约基线：`coach_advice_contract_draft.md`（A 12/09 定稿）；数据基线：`coach_v1_三案例_1210.json`（31 条，已校验）
> 关联：`给A交付包_1210.md`、`C回复对接_1209.md`（checker / 状态口径）、`具体性测试报告_1209.md`

---

## 1. 字段（后端下发 / 前端消费）

### 1.1 信封（`/state.coach_advice` 整块）

| 字段 | 类型 | 口径 |
|---|---|---|
| `status` | string | `pending` / `ready` / `failed` 三态 |
| `basis_round` | int | 建议所基于的轮次（终局 `k:R{basis_round}` 用它；无则退化当前轮） |
| `basis_version` | int | 建议所基于的「已提交行动数」；前端按它记账，避免同轮重复弹 |
| `generated_at` | string | 生成时间（ISO 或 `YYYY-MM-DD`） |
| `items` | array | 建议条目（见 1.2），`pending/failed` 可为 `[]` |
| `fail_reason` | string \| null | `failed` 时的中文原因 |

### 1.2 item（顶层固定 7 字段，`apply_hint` 是 JSON 字符串）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 同批唯一（v1 用 `{case}-{issue}-n{seq}`） |
| `kind` | `risk`/`opportunity`/`next_move` | 三值；`apply_hint` 只有 `next_move` 承载 |
| `title` | string | ≤16 字，过禁用词 |
| `text` | string | 展示正文；与 `apply_hint.why` **同文** |
| `evidence` | array | `{kind:"action"/"offer"/"event", round, action_id?, clause?, label, quote?}`；`label≤20`；前端渲染 `R{round} · {label}` |
| `ap_cost` | int \| null | 保留给旧渲染；结构化成本在 `apply_hint.cost` |
| `apply_hint` | string(JSON) | 单条 `clause/from/to`，**不放数组**；多条款→拆多条 item |

`apply_hint` 内层（`next_move` 时）：
`{card_id | action_type, clause, from, to, why, cost:{ap:int,concession:string}, fallback:{card_id?,clause,to}, expected}`（`risk` 不进 v1）。

> v1 落盘文件额外带 `note_source`（非 schema 溯源字段），**上线前剥离**，不进入 `/state.coach_advice`。

---

## 2. 生成时机

| 时机 | 行为 | 依据 |
|---|---|---|
| 会话首轮 | `status=pending`、`items=[]`；**规则生成、无模型调用**，ready 前不会有转圈阻塞 | 1117 回签「教练触发非 debrief」、契约 |
| 每次提交行动后 | 更新 `coach_advice`，`basis_version` 对齐「已提交行动数」，`basis_round`=当轮 | 1117 回签「双读同源」 |
| `GET /state` | 与提交响应**同一 `basis_version` 下逐字节一致** | 1117 回签 |
| 终局 `debrief` | **只做终局复盘**，不触发教练；终局「关键转折」取 coach 的 `risk+next_move`，「复盘要点」取三者 text | 1117 回签 |

生成方式（与 `分工_D §4.2` 一致）：**枚举合法着法（卡×条款×取值）→ 过滤 → 公开信号打分 → 取前 2–3 条模板化**；打分只用公开信号 + viewer 本人私牌，**不把对方私牌写进 why**；LLM 仅可选润色，离线不依赖。

---

## 3. 离线降级路径

| 场景 | 路径 | 结果 |
|---|---|---|
| `httpBase` 空 / 无后端 / 断网 | 走**本地规则生成**（`coach_v1` 同一 schema） | 直接产出 `status=ready` 的 items，**schema 与在线完全一致**，不另起字段 |
| 请求异常 / 生成失败 | `status=failed` + `fail_reason` | 前端展示「暂不可用 + 重试」，保留旧 `fetchCoach` 回退，**草稿不丢、不阻塞出牌、不自动提交** |
| `pending` 期间 | 面板默认折叠、异步 | 选卡/改条款/提交无禁用、无遮罩 |

> 离线一致性是硬约束（契约 §2「离线结果必须与在线同一 schema」）：本地规则生成器直接输出 `apply_hint` JSON 字符串，不在前端另造 `moves` 数组。

---

## 4. 与前端 `CoachPanel.js` 的字段映射

### 4.1 字段映射表

| 后端字段 | 前端消费 | 说明 |
|---|---|---|
| `status` | 三态渲染 | `pending`→「生成中」；`ready`→N 条；`failed`→`fail_reason`+重试 |
| `item.kind` | `KIND_LABEL[kind]` | 现 `CoachPanel.js:3` 只认 `stage/alternative`，**A 需扩为 `risk/opportunity/next_move`** → 风险提示/机会/下一步 |
| `item.title` | 卡片标题 | 直接展示 |
| `item.text` | 卡片正文 | 直接展示 |
| `item.evidence[]` | 证据区 | 渲染 `R{round} · {label}`；**`evidenceOk` 缺 `event` 分支需 A 修**（本 v1 只用 action/offer 规避） |
| `item.apply_hint` | 小报价单 | `JSON.parse` 后：卡名 + `clause: from→to` + `cost` + `fallback` + `expected` |
| `basis_round` | 终局 `k:R{basis_round}` | 缺失退化当前轮 |
| `basis_version` | 记账去重 | 同版本不重复弹 |

### 4.2 `apply_hint` 如何定位报价板行（纯 DOM，不写状态）

1. `JSON.parse(item.apply_hint)` 得 `{card_id, clause, from, to, cost, fallback, expected}`。
2. 在报价板 DOM 中用 `clause`（== `issues[].name`，与报价板行一一对应）**按文本匹配**定位该行（如 `[data-clause="芯片算力门槛"]`），不依赖行号下标。
3. 行内渲染 `from → to`（numeric 显示数字、enumerated 显示 option 标签）；点击仅做 `outline` 高亮淡出，**不修改 `round/version/ap`、不写 `selectedIds` 草稿**（落表由玩家手动操作）。
4. `card_id` 查卡表显示卡名与 `cooldown`（前端查 `card_registry`，v1 的 `cost` 不含 cooldown/risk）。
5. **禁止**：不放「一键应用/自动提交」按钮；定位交互纯 DOM，不触发提交链路。

> 字段命名：前端透传后端 snake_case 是**有意例外**（`basis_version / apply_hint / ap_cost` 等保持 snake_case），不在前端做 camelCase 转换，与既有约定一致。

---

## 5. 与 C / A 的接缝（待办，仅登记不改）

| # | 事项 | 归属 |
|---|---|---|
| 1 | `validate(move)` 替换 stub 第 7 项为 `POST /session/{id}/check_move`，接入后复跑 31 条 + 候选 9 组合 | C 出接口 / D 复跑 |
| 2 | `apply_hint.cost` 投影：`ap` 取 checker 的 `cost.action_points`，`concession` 由 D 从 note 让步描述生成；`risk` 只内部用、不进 JSON | D（投影方案，A 12/09 拍板） |
| 3 | `evidenceOk` 补 `event` 分支；`KIND_LABEL` 扩三值 | A |
| 4 | `apply_hint` 按 `clause` 定位报价板行 | A |

> 本方案只定义接线口径，不改前端代码；`CoachPanel.js / coach.js / api.py` 的实际改动由 A/D 按排期执行。