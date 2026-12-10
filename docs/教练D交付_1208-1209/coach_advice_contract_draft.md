# 教练建议 JSON 契约（A 已全部确认 · 定稿）

> 角色：D（教练后端 / 评测 / Demo）｜初稿：12/08｜冻结单：12/08｜A 最终回签：12/09 18:35
> 依据：分工_D_12-15 §4.1、`接口冻结单_1208.md` §5、`交接_接口冻结回签_1208.md`、A 于 12/09 的《接口回签确认 + 案例包路径》回复。
> **状态：定稿**。A 逐条确认无异议，item 顶层 7 字段不变，小报价单放在 `next_move.apply_hint` 的 **JSON 字符串**里。此前草案里的顶层 `card_id / moves / cost / fallback / expected` 已作废。
> **A 最终两点裁定（12/09）**：① 多条款建议＝拆成多条 item，`apply_hint` 内**不放数组**、每条只保留单条 `clause/from/to`；② `expected` 为自由文本，**不强制含「预估」**，分工 D §4.1 的「预估」要求作废。

---

## 1. 信封与 item 顶层（冻结，不改语义）

信封：`{status:"pending"/"ready"/"failed", basis_round, basis_version, generated_at, items[], fail_reason}`。

每个 item 固定 7 个字段：

| 字段 | 类型 | 口径 |
|---|---|---|
| `id` | string | 同批内唯一 |
| `kind` | `risk` / `opportunity` / `next_move` | 后端三值；A 负责把 `CoachPanel.js:3` 的 `stage/alternative` 扩成三值 |
| `title` | string | ≤16 字，过禁用词 |
| `text` | string | 展示用正文；`apply_hint.why` 与它同文 |
| `evidence[]` | array | 固定 `{kind:"action"/"offer"/"event", round, action_id?, clause?, label, quote?}`；label≤20（后端 `_coach_clamp` 已裁），前端渲染 `R{round} · {label}`；`strategy` 分支已由 A 改为 `event` |
| `ap_cost` | int \| null | 保留给旧渲染；结构化成本只在 `apply_hint.cost` |
| `apply_hint` | string（JSON 字符串） | **仅 `next_move` 使用**；存放小报价单，**单条 `clause/from/to`、不放数组**；多条款建议＝拆成多条 item；其他 kind 可为 null/空串 |

---

## 2. `next_move.apply_hint` 的 JSON 结构

A 冻结单 §5 示例：

```json
{
  "card_id": "issue_bundle",
  "clause": "芯片算力门槛",
  "from": 800,
  "to": 1200,
  "why": "用矿产快速通道换许可空间",
  "cost": {"ap": 1, "concession": "I4 到 O2"},
  "fallback": {"card_id": null, "clause": "芯片算力门槛", "to": 1000},
  "expected": "形成可提交报价，不自动提交"
}
```

字段口径（12/08 与 C 确认，A 回执重申）：

| 字段 | 类型 | 规则 |
|---|---|---|
| `card_id` | string \| null | 取 `card_registry.json` 的 **`id`** 键（14 张：anchor_offer / conditional_concession / issue_bundle / issue_split / effective_condition / performance_node / exit_clause / final_offer / probe_priority / demand_basis / verify_capacity / adjourn / mediation / public_commitment）；**基础行动改用 `action_type`**，不用「C03」式编号 |
| `action_type` | string | 基础行动时替代 card_id，取 `card_registry.basic_actions[].action_type`：offer / counter_offer / conditional_exchange / accept / reject / walk_away |
| `clause` | string | 条款名，需与报价板行一一对应（B 定稿后锁定） |
| `from` | number \| string | numeric 议题填数字（800）；enumerated 填 `option_id` 字符串（`"O2"`） |
| `to` | number \| string | 同上；必须过 `validate(move)` |
| `why` | string | `text` 的同文机器可读摘要，只引用公开证据 + viewer 本人私牌，不写对方私牌 |
| `cost` | object | 固定 `{ap:int, concession:string}`；`cooldown` 前端查卡表，**risk v1 不出** |
| `fallback` | object | 被拒后的备选：`{card_id?, clause, to}`（可带 `action_type`） |
| `expected` | string | 自由文本，**不强制含「预估/预估」**；A 示例「形成可提交报价，不自动提交」为准；分工 D §4.1「预估」要求作废 |

**离线一致性**：规则离线结果必须直接生成同一 schema，不另起一套字段。

---

## 3. A 负责的改动（回签里已认领）

- `CoachPanel.js` 的 `KIND_LABEL` 从 `stage/alternative` 扩为三值。
- `moves / card_id / fallback / expected` 的渲染，按 `clause` 定位报价板行（纯 DOM 定位，不写状态）。
- `readyCoach` 写死的两条 + 提交后本地 mock 按新契约替换；旧 `fetchCoach` 保留回退。
- `coach.js` 的 `strategy` evidence kind 改为 `event`。
- 简报/多边桌按线框接：briefing 只下发 sources 精选 3–5 条、issues 公开字段、parties 的 public + 仅本人 private；图鉴不下发 `condition` 和私牌。

---

## 4. D 的回签点（冻结单 §7）

需要明确回复 A：

1. 确认 §5 的 `apply_hint` JSON **能由规则直接生成**，离线结果使用同一 schema。
2. 确认只使用公开信息与 viewer 本人私牌，不含对手私牌，不提供「一键提交」。
3. 确认 `card_id` 用 `card_registry.id`、基础行动用 `action_type`，`from/to` 类型、`cost={ap,concession}`、`expected` 字符串、`why` 同文。
4. 未回签前不改旧字段语义；新增字段只可选追加。

---

## 5. 与分工 D §4.1 的差异 / 待 A 澄清

| # | 分工 D §4.1 原写法 | A 冻结单写法 | 处理 |
|---|---|---|---|
| 1 | item 顶层新增 `card_id/moves/why/cost/fallback/expected` | 全部收进 `next_move.apply_hint` JSON 字符串，顶层 7 字段不变 | **以冻结单为准**，旧草案作废 |
| 2 | `moves` 为数组，可多条 `{clause,from,to}` | 示例只有单条 `clause/from/to` | **A 已裁定**：拆成多条 item，`apply_hint` 内不放数组，每条只保留单条 `clause/from/to` |
| 3 | `expected` 需标「预估」 | A 示例「形成可提交报价，不自动提交」未含「预估」 | **A 已裁定**：取消预估要求，`expected` 为自由文本，分工 D §4.1 该条作废 |
| 4 | `fallback` 为 string | `fallback` 为 object `{card_id?,clause,to}` | 以冻结单为准 |
| 5 | `evidence` 可含 `{round,action_id,label}` | 固定 `{kind,round,action_id?,clause?,label,quote?}`，kind 三值 | 以冻结单为准 |

---

## 6. 案例包状态（12/09 18:35 已拉取到位 ✅）

此前找不到是因为本地分支 `feat/negotiator-a` 落后一个 commit。按 A 指引 `git checkout feat/negotiator-a && git pull` 后已拉到（HEAD `c7a34d2`，A 提到的 `06c320f` 在同内容的 `feat/scenario-b` 分支上）。仓库位于 `D:\STUDY\研究生\华为云\Huawei`，案例包路径：

| 案例 | 路径 | issues | coach_notes |
|---|---|---|---|
| 芯片 | `Huawei/cases/chip-2025/case.json` | I1 算力门槛 numeric **initial=800**、I3/I4/I5 枚举 | **4 条**（每条含 specific_advice/if_rejected） |
| 六方会谈 | `Huawei/cases/sixparty-2005/case.json` | I1–I5（I3 numeric、其余枚举） | **5 条** |
| 美法数字税 | `Huawei/cases/us-france-dst-2021/case.json` | I1–I5 枚举 | **4 条** |

三份均含完整顶层：`meta / background / assumptions / parties / issues / sources / facts / timeline / events / endings / coach_notes`。**T1（读 notes 列不具体清单）与 T3（六方 I1 候选 v0）的数据前置已解除**，可以填实。

> 注意：芯片 case.json 的 I1 这次**带 `initial=800`**（旧 `main_chip_controls.json` 缺该字段），评测基线以案例包为准。

---

## 剩余待确认（A 的两项已裁定，划掉）

- [x] A：多条款建议的表示方式 → **拆成多条 item**
- [x] A：`expected` 是否仍需「预估」 → **取消**
- [x] A/B：案例包路径/同步 → **已从 `feat/negotiator-a` 拉取**
- [ ] B：哪些现有 notes 落不成 JSON（案例内容质量归 B，D 出清单）
- [ ] B：`clause` 名与 issue 名的唯一对应（A：字段口径与内容质量直接找 B）
- [ ] C：`validate(move)` 合法着法校验接口，替换 stub
