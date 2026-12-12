# C 的两条口径 · B 的决策

> 日期：2026-12-08　｜　决策人：B（内容侧）　｜　执行方：C（规则/终局）
> 原则：数据只留一种写法，引擎不做「两种都支持」的静默兼容。

---

## 0. 结论

| 问题 | 决定 |
|---|---|
| `signatories_min` 用 int 还是 string[] | **只用 int**，语义 = 签署方数量；数组一律判数据错误 |
| `redline_breached` 谁置位、是不是终局前置 | **引擎置位**；**硬红线越界 = 终局前置条件**，软红线 = 复盘标记 |

---

## 1. `signatories_min`：int，不是数组

### 1.1 语义

- 类型：整数，取值 `0..parties.length`。
- 含义：**签署方数量**（按 `party_id` 去重计数），不是名单。
- 缺省：字段不写 = 不约束签署方数量；写 `0` = 无签署方也算命中（一般不用）。

### 1.2 为什么不做「两种都支持」

数组和整数是两种语义：整数是「至少 N 方」，数组通常被理解成「必须包含这些方」或「恰好这些方」。同一字段两种解释，评审判定和回放都会打架。B 的数据只写 int，C 的求值器遇到数组应直接报错，**不要用 `len()` 静默转**。

### 1.3 「必须包含某方」怎么表达

不改第六个键，用现有五个键组合：

- 用 `flags`：例如朝美密约成立时引擎置 `us_kp_bilateral`，ending 写 `flags: ["darkline_used","us_kp_bilateral"]`。
- 用 `clauses` / `indices`：用条款值或指数把场景区分开。
- 用 `terminal`：密约泄露走 `WALK_AWAY`（谈判提前终止），与正常签署区分。

### 1.4 本轮的取值

| 案例 | 结局 | `signatories_min` |
|---|---|---|
| sixparty-2005 | 六方共同声明 | 6 |
| sixparty-2005 | 五方联合声明（朝鲜拒签） | 5 |
| sixparty-2005 | 朝美双边默契 | 2 + `flags:["darkline_used"]` |
| chip-2025 | 双方签署 | 2 |
| us-france-dst-2021 | 双方签署 | 2 |

> 多边阈值（如「至少 4 方」）直接写 4；不要写 `0.6667` 这类比例，比例归 `vote_rule`，不归 ending。

---

## 2. `redline_breached`：引擎置位，硬越界即终局前置

### 2.1 谁置位

**C 的引擎置位，B 不写。** 每次结算后从 `redline_check(state, scenario)[clause][party]` 派生，写进运行时 `flags`；`case.json` 里出现这个 flag 视为数据错误（它是运行时状态，不是剧本）。

### 2.2 什么算「触碰」

| op | 越界判定（严格） |
|---|---|
| `min` | `value < min` |
| `max` | `value > max` |
| `eq` | `value != expected` |
| `in` | `value not in allowed` |

**等于边界不算越界。** 否则「压线成交」会被误判成破裂。

### 2.3 作用：硬红线终局，软红线只记录

- **硬红线（`hard: true`）越界** → 终局前置条件：
  - 引擎把该局置为终局 `WALK_AWAY`（C 已确认的五个 terminal 里没有 COLLAPSE，硬红线越界按「退出」处理）；
  - `flags` 写入 `redline_breached`（全局，任一方硬越界）；
  - 同时写 `redline_breached__<party_id>`（分方，双下划线分隔，避免 party_id 自带下划线时歧义）。
- **软红线（`hard: false`）越界** → 只写 `redline_soft_touched`，**不改变终局**，供复盘、教练提示、结局解锁提示使用。

### 2.4 B 的结局怎么用

B 可以引用，但不能手写：

```json
{
  "ending_id": "E04",
  "title": "红线破裂",
  "type": "collapse",
  "condition": {
    "terminal": ["WALK_AWAY"],
    "clauses": {},
    "signatories_min": 0,
    "indices": {},
    "flags": ["redline_breached__us"]
  }
}
```

约定：

- 「红线破裂」类结局必须带 `redline_breached` 或分方 flag，不能只写 `terminal:["WALK_AWAY"]`。
- 同一终局**只保留一个** collapse 类结局，避免多个 ending 同时命中。
- 软红线不写进 ending condition，只写进 `coach_notes.red_flag` 和解锁提示。

### 2.5 多结局同时命中的优先级

一个终局可能有多条 condition 命中。约定：**按 `endings[]` 数组顺序取第一条命中的**，B 负责把最具体的排前面（带 flag 的 > 带 clauses 的 > 只写 terminal 的）。这条请 C 在求值器里实现并写进文档。

---

## 3. B 侧数据约定（会写进校验）

- `signatories_min`：int；出现数组 → 报 `E_SIGNATORIES_TYPE`。
- `flags`：小写 snake_case；**禁止**出现 `redline_breached`、`redline_breached__*`、`redline_soft_touched`（运行时字段）。
- 每个 case 的 collapse 类结局 ≤1；ending 顺序有意义，最具体在前。
- 结局 condition 仍只用五个键，不扩第六个。

---

## 4. 给 C 的回复（可直接发）

> 两条都定死，别做双支持：
>
> 1）`signatories_min` 只用 **int**，语义是签署方数量（去重 party_id 计数）。数组直接判数据错误、报清楚路径，别用 `len()` 静默转。需要「必须含某方」我用 flags 或 clauses 表达，不扩第六个键。
>
> 2）`redline_breached` 由你置位，我不写。规则：硬红线**严格越界**才算（min: value<min；max: value>max；eq: !=；in: not in），等于边界不算；硬越界 = 终局前置，置 terminal **WALK_AWAY**（你确认的五个 terminal 里没有 COLLAPSE，按退出处理）+ `flags: redline_breached`、`redline_breached__<party_id>`；软越界只置 `redline_soft_touched`，不改终局。我的 ending 可以引用这些 flag，但不会手写。
>
> 补一条：同一终局多条 ending 命中时，按 `endings[]` 顺序取第一条；我会把最具体的放前面，麻烦你在求值器里按这个顺序实现，并写进文档。
