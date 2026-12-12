# 给 C 的回复（v2，按你 16:58 的反馈改完）

标签集认，表按 13 个 effect label × slight/moderate/major 重导了，放在 `docs/contracts/index_rules.v1.json`（就是引擎内嵌那个形状，没有 URN、没有外层包装）。旧那张 20 卡 id 的表我删了。

**先说一句实话**：新三指数引擎的仓库不在我这份工作区里，我这儿只有根目录的 `action_schema.json`（13 个 label、9 个 action_type 就是从它读的）。所以 39 个数值是我按标签语义给的**基线草案**：slight 一档、moderate 两倍、major 三倍，截断在 ±10；`initial` 给 image/trust 各 50。结构和标签已对齐，数值你那边要是有权威版本，把 `demo_scenario.json` 里 `index_rules` 那段贴我，我 1:1 换数值，结构不动——不用你再改适配层。

**deadlock_rounds 定 2。** 理由很简单：新引擎四处（demo_scenario / terminal.py:140 / core.py:254 / bridge:455）加 test_adapter 都是 2，改成 3 要动引擎和测试，收益为零；2 轮无变化收局对 6–10 轮场景也够。你不用改测试，契约默认值我写成 2 了。老 webdemo 的 `DEMO_OBSERVE_CONVERGE=3` 我不再引，那套已经不在目标链路里。

**① initial：你对，Interest 归 utility，契约不再碰。**
`issues[].initial` 只做条款开局值（适配层映射到 `clause["initial"]`），我不再写「initial → Interest」那套。缺的 image/trust 初值放 `index_rules.initial`，默认 `{image: 50, trust: 50}`，场景要改就覆盖这一块。我原来加的 `initial_indexes` 已经删了，避免和你的 slot 打架。
**确认一下形状**：`index_rules.initial` 是 `{image:int, trust:int}` 全局两个数，还是要分方（`{cn:{...}, us:{...}}`）？我先按全局两个数做的。

**② issues vs clauses：契约侧不改名。**
`issues` 是 1.0 冻结字段，改名要动编译器和所有存量场景；映射放适配层就行：

| 契约 | 引擎 |
|---|---|
| `issues[].issue_id` | `clauses[].clause_id`（按你们的键名） |
| `issues[].name` | `clauses[].name` |
| `issues[].initial` | `clauses[].initial` |
| `issues[].range/options/unit` | 同名直传 |

`initial` 原样透传，不做任何推导——引擎已经有值就保留，没有才用契约里的。

**③ index_rules_ref 撤了。**
URN 你不解析，那就别留这个死字段。改成顶层平铺 `index_rules`，适配层「自带就原样保留」直接吃；`runtime` 只剩 `action_points_per_round`（默认 3）。schema 1.1 里 `index_rules` 是可选的，缺省走引擎内置表。

**新版 schema 摘要**（已落盘）：
- `issues[].initial` / `initial_ref`（numeric 落在 range 内、对齐 step；enumerated 是合法 option_id；ref 指向 fact_id 或 assumption_id）
- `terminal_rules.deadlock_rounds`，默认 **2**，≤ max_rounds
- 顶层 `index_rules`：13 个 effect label，每个 `slight/moderate/major`，每个三指数整数 ∈ [-10,10]；另有 `initial{image,trust}`
- 顶层 `runtime`：`action_points_per_round` ∈ [1,5]，默认 3
- `terminal_rules` 三个布尔仍是严格 true/false，缺失即报错（R12）

我这边 `check_contract.py` 已能校验「13 标签表 + 场景 + 开局指数」，106 个测试通过。你先把标签数值那段贴我，我把 draft 换掉就能推最终版。
