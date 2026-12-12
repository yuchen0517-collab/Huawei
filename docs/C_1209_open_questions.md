# C · 12/09 对 B 回执的四问答复（Open Questions 收敛）

- 回答人：成员 C（规则 / 引擎 / 离线策略 / 语音）
- 日期：2026-12-09
- 基线分支：`feat/tts-broadcast`（4865bff）
- 状态约定：**★ 推荐** = C 默认实现；**🔴 待 B 拍板** = C 已给默认值但需 B 书面确认后才改数据。

---

## Q1 「少于 4 票」时：回谈判还是 DEADLOCK？

### C 的结论（★ 推荐）
**回谈判，不产生终局。**

票数不足只说明「这一版报价没通过」，不等于谈判僵局。真正进入僵局的信号是
「连续 N 轮无新报价 / 轮次耗尽」，不是「一次投票没过」。若把「投票失败」直接
判 DEADLOCK，会把正常的来回博弈误杀成终局，玩家连补票、换方案的机会都没有。

### 默认实现
- 票数 `<` 阈值时：会话保持 `status = "active"`，写 `vote_failed` 标记，回合照常继续；
- 记 `vote_failed` 进运行时状态（不进 `signatures`，不改 `terminal`）；
- `vote_rule.on_fail` 取值为 `"continue" | "deadlock"`，**默认 `"continue"`**；
- 两种行为都写成可切换分支，测试同时覆盖，B 一旦拍板只改数据、不改代码。

### 需要 B 确认的点
如果 B 坚持「投完票就必须有终局」，则把数据改成 `vote_rule.on_fail = "deadlock"`，
并明确写进 B 的场景数据。**B 未回执前按 `continue` 实现。**

---

## Q2 六方 E02「五方签署（朝鲜拒签）」归哪？

### C 的结论（★）
不另设专属码，用 **`COALITION_AGREEMENT` + `signatories_min = 5`**。

### 理由
- 6/6 已由 `FULL_AGREEMENT` 表达；
- 4–5 方同属「联盟协议」大类，5 方是其中更具体的一档，`signatories_min = 5`
  正好把「4 方也算」收紧为「5 方才算」；
- 若另设 E02 专属码：同一类结果出现两个 id，图鉴、复盘、统计都要特判，
  后续再有「四方」「三方」变体会无限裂变，维护成本失控。

### 落地
E02 在 `endings[]` 中即一条 `id: "COALITION_AGREEMENT"` 的规则（或同码不同 case 数据），
`condition.signatories_min = 5`；多条同 id 规则由数组顺序 + fallback 兜底区分。

---

## Q3 E07「人道突破」可能 0 签署，`signatories_min` 写多少？

### C 的结论（★）
**先回答「E07 是不是协议类结局」。**

- 若 E07 **不是协议类**（只是「人道通道开通」，本就没有人签字）：
  **不要用 `signatories_min`**，改用 `flags`（如 `["humanitarian_corridor"]`）或
  `clauses` 判定。用签署数去套一个不靠签署成立的事件，语义本身是错的。
- 若一定要表达「0 方签署也算成立」：写 **`signatories_min: 0`**（B 已确认 0 合法）。

### B 未确认前的处理
- E07 的 `condition` **先留空并标 `TODO`**，不编条件；
- 加载器允许「条件缺失」的结局存在，但**求值时跳过并记 warning**，不参与匹配；
- 一旦 B 给出 `flags` / `clauses` / `signatories_min` 三者之一，直接填回即可。

### 需要 B 确认的点
1. E07 是否为协议类结局？
2. 若是，签署门槛是不是 0？若不是，用什么 flag / clause 表达成立条件？

---

## Q4 `vote_rule` 与 `signatories_min` 自洽性——必须改的一个数

### 问题
B 给的六方配置：

```json
{ "mode": "majority", "threshold": 0.6667, "veto": [] }
```

但：

```
4/6 = 0.66666...
threshold = 0.6667
ceil(0.6667 × 6) = ceil(4.0002) = 5   → 4 票会被判不过
```

**`0.6667` 与「4/6 通过」直接矛盾。**

### 二选一，请 B 拍板

| 方案 | 数据 | 判定 |
|---|---|---|
| **A（★ C 推荐）** | `mode:"two_thirds", threshold:null` | 整数判定 `yes*3 >= 2*N`；4/6 过、3/6 不过；无浮点误差 |
| B | `mode:"majority", threshold:0.666` | `yes/N >= 0.666`；4/6 = 0.6666… 过 |

### 在 B 回复前
- **代码按 `two_thirds` 的整数判定实现**：`yes * 3 >= 2 * N`（N = 参与方数）；
- **数据先留 B 的原值**（`majority / 0.6667`），并在本文件标红 🔴；
- 测试必须覆盖：`4/6 → 通过`、`3/6 → 不通过`、`5/6 → 通过`、`6/6 → 通过`。

> 为什么推荐 A：浮点阈值的边界永远说不清（0.6667 只是 2/3 的粗略近似），
> 而「三分之二」在议事规则里就是整数比较。用整数判定后，任何 N 都不会出现
> 「差 0.0002 导致 4 变 5」这种事。

---

## 口径速查（B 12/09 已确认，实现照此）

### condition 只允许五个键
`terminal` / `clauses` / `signatories_min` / `indices` / `flags`。
出现其它键 → **加载期报 `E_CONDITION_KEY`**。

### clauses 的 op 只有四种
`>=`、`<=`、`==`、`in`。没有 `>`、`<`、`not_in`、`exists`；出现即 `E_CONDITION_OP`。

```json
{ "I1": { "op": ">=", "value": 800 },
  "I3": { "op": "in", "value": ["O1", "O2"] },
  "I4": { "op": "==", "value": "O1" } }
```

- `>=` / `<=` / `==`：只用于数值条款（I1、I2 这类）；
- 枚举条款只能用 `in`，`value` 必须是数组，元素类型与条款类型一致；
- 全部条目 AND；`clauses: {}` 表示不约束。

### terminal 码表（引擎闭集）
| 值 | 含义 | 触发 |
|---|---|---|
| `FULL_AGREEMENT` | 6/6 全签 | 全员签署 |
| `COALITION_AGREEMENT` | 4/6 联合 | 达到阈值但未全签 |
| `DEADLOCK` | 僵局 | 无进展 / 轮次耗尽 / 投票失败（若 B 选 deadlock） |
| `WITHDRAWAL` | 退出 | 主动退出、硬红线越界 |
| `ROUNDS_EXHAUSTED` | 超时 | 轮次用完 |

B 文档里的 `WALK_AWAY` 一律写 `WITHDRAWAL`（引擎闭集没有 `WALK_AWAY`，不做映射）。

### 红线 flag（B 12/08 已定，沿用）
- 硬红线严格越界 → `redline_breached` + `redline_breached__<party_id>`，终局前置，任一方即生效；
- 软红线只置 `redline_soft_touched`，不改终局；
- 这三类 flag 是运行时状态，**B 的数据里出现即报错**。

### 多结局命中
按 `endings[]` 数组顺序取第一条；`ending_id` 唯一；每个 case 的 collapse 类 ≤ 1；
至少一条 fallback 在末尾。

---

## 🔴 待 B 拍板清单（不阻塞开发，阻塞「数据定稿」）

1. **Q1**：投票失败是 `continue`（C 默认）还是 `deadlock`？
2. **Q2**：E02 用 `COALITION_AGREEMENT + signatories_min=5` 是否认可？
3. **Q3**：E07 是否协议类？条件用 `flags` / `clauses` / `signatories_min=0` 哪种？
4. **Q4**：`two_thirds`（C 默认，整数判定）还是 `majority + 0.666`？

## 待 A 的 endpoint 清单
- `/session/{id}/vote`、`/session/{id}/sign` 的请求/响应字段以 A 的契约为准；
  C 侧先按任务书 §2.2 的字段实现，A 若改字段名需同步。