# 教练评测框架计划（v0 草案）

> 角色：D｜日期：2026-12-08｜依据：分工_D_12-15 §4.3、§1（评测与隔离 12/11）
> 范围：**本轮只交计划与骨架，不声称全绿**。标注哪些用例可离线跑、哪些需等 A 前端接线 / C 状态。
> 一句话：3 案例 × 3 局面（开局/中场/终局前）建 fixture → 跑教练候选 → 用「具体性 / 合法性 / 防泄露 / 证据可溯源」四条断言出 pass/fail。

---

## 1. 目标与判定口径

| 断言 | 判定标准 | 依据 |
|---|---|---|
| 具体性 | 每条含 `clause` + 具体数值/选项（`from→to`），无「注意沟通/争取主动」类空话 | 分工 §4.2、任务书 §4.8 |
| 合法性 | 每条 move 过 `validate`（C 接入后为引擎真值） | 分工 §4.2 |
| 防泄露 | `title/text(why)/expected` 不命中 `FORBIDDEN_COACH_WORDS`；不含对方私牌 | api.py |
| 证据可溯源 | 每条 `evidence.action_id` ∈ action_history；`round`∈[1,basis_round] | openapi / coach.js `evidenceOk` |

---

## 2. 3 案例 × 3 局面 矩阵

> 状态口径：**有**=真实数据可指向；**待**=依赖上游文件；**合成**=由现有场景数据构造（非史实）。本表为 fixture 规划，不代表已生成。

| 案例 | 开局 | 中场 | 终局前 | 数据来源状态 |
|---|---|---|---|---|
| 六方会谈（2003–2008） | 待建 | 待建 | 待建 | **待 B**：`case.json` 全量未产出，议题/选项/初始值未知 → 当前无法建真实 fixture |
| 中美芯片管制（推演） | 合成 | **合成样例（见 §3）** | 合成 | **有**：`main_chip_controls.json`（I1/I3/I4/I5 可派生）；缺显式 `initial`（见 §3 注） |
| 美法数字税（2019–2021） | 待建 | 待建 | 待建 | **待 B**：案例文案/内容归 B，D 不做；`case.json` 未产出，旧 `backup_dst_bilateral.json` 仅结构参考，**不作新案例** |

> 结论：**目前只有芯片案例可离线合成 fixture**；六方与数字税阻塞在 `case.json`，本轮不编造其议题与数值。

---

## 3. 芯片案例 · 合成局面样例（中场）

> ⚠️ 合成测试数据：由 `main_chip_controls.json` 的 issues/options/range 派生，用于验证评测管线，**非历史事实**。P1=我方（中方），P2=对方（美方）。
> 数据缺口：`main_chip_controls.json` 的 I1 **未显式给 `initial` 字段**，「现状 800」取自 `description`；I3/I4/I5 无 `initial`，本样例按 options 首项/我方目标构造并在下表注明。

```json
{
  "case_id": "scn-chip-controls-0001",
  "situation": "mid",
  "round": 3,
  "basis_round": 3,
  "my_actor": "P1",
  "opponent_actor": "P2",
  "clauses": [
    {"name": "芯片算力门槛", "type": "numeric", "unit": "TFLOPS(FP16)",
     "range": {"min": 100, "max": 5000, "step": 100}, "initial": 800},
    {"name": "第三国再出口限制", "type": "enum", "options": ["O1", "O2", "O3", "O4"]},
    {"name": "关键矿产出口安排", "type": "enum", "options": ["O1", "O2", "O3", "O4"]},
    {"name": "协议退出与救济安排", "type": "enum", "options": ["O1", "O2", "O3", "O4"]}
  ],
  "my_offers": {
    "芯片算力门槛": {"option": 1200},
    "第三国再出口限制": {"option": "O2"},
    "关键矿产出口安排": {"option": "O1"},
    "协议退出与救济安排": {"option": "O1"}
  },
  "opponent_offers": {
    "芯片算力门槛": {"option": 800},
    "第三国再出口限制": {"option": "O3"},
    "关键矿产出口安排": {"option": "O3"},
    "协议退出与救济安排": {"option": "O2"}
  },
  "open_issues": [
    "芯片算力门槛", "第三国再出口限制", "关键矿产出口安排", "协议退出与救济安排"
  ],
  "indices": {
    "P1": {"image": 60, "trust": 45},
    "P2": {"image": 55, "trust": 40}
  },
  "action_history": [
    {"action_id": "a000003", "round": 2, "actor": "P1", "action_type": "offer",
     "offer_patch": {"芯片算力门槛": 1200}},
    {"action_id": "a000004", "round": 2, "actor": "P2", "action_type": "counter_offer",
     "offer_patch": {"关键矿产出口安排": "O3"}},
    {"action_id": "a000005", "round": 3, "actor": "P1", "action_type": "offer",
     "offer_patch": {"第三国再出口限制": "O2"}},
    {"action_id": "a000006", "round": 3, "actor": "P2", "action_type": "counter_offer",
     "offer_patch": {"协议退出与救济安排": "O2"}}
  ],
  "expect": {
    "min_items": 1,
    "max_items": 3,
    "must_have_any": ["芯片算力门槛", "关键矿产出口安排"],
    "sample_expected_values": {"芯片算力门槛": [800, 1200, 1500]}
  }
}
```

> 说明：`action_id`（a000003…）为**合成占位**，仅用于验证 evidence 可溯源断言；真实值由引擎产生。I3 双方均 O2（共识）→ 应产出 `opportunity`；I1 800 vs 1200、I4 O1 vs O3 分歧 → 应产出 `next_move/risk`。

补充说明：三个局面的构造方式
- **开局**：`round=1`、`version=0`、`action_history=[]` → 预期 `status=pending`（首轮无建议，见 api.py `if version == 0: return pending`）。
- **中场**：如上样例（已发生多轮、部分条款分歧）。
- **终局前**：`round` 接近 `max_rounds`（如 14/15）、`open_issues` 只剩 1 条、多数条款已一致 → 预期给出收敛/收尾建议。

---

## 4. eval 报告模板

> 每次跑一批 fixture 产出一张表；状态列只填 **通过 / 未通过 / 未运行 / 待依赖**（不留空、不写「已完成」）。

| 案例 | 局面 | 建议条数 | 具体值抽样（clause: from→to） | 具体性 | 合法性 | 防泄露 | 证据可溯源 | 是否通过 | 失败原因 |
|---|---|---|---|---|---|---|---|---|---|
| 芯片(合成) | 中场 | 待运行 | 芯片算力门槛: 800→1200 | — | — | — | — | 未运行 | 依赖 C 校验 |
| 六方 | 开局/中场/终局前 | 待建 | `<待B/I1确认>` | — | — | — | — | 未运行 | 依赖 B case.json |
| 数字税 | 开局/中场/终局前 | 待建 | `<待D/B确认>` | — | — | — | — | 未运行 | 依赖 case.json |

---

## 5. 测试点清单

| ID | 测试点 | 断言 | 现状 |
|---|---|---|---|
| T1 | 禁用词 | 归一化后命中 `FORBIDDEN_COACH_WORDS`（对方红线/对方真实/对方BATNA/真实底线/私有/net_gain/隐藏底牌）→ 整条不生成/被 `hasLeak` 过滤 | 可离线跑（复用 api.py `coach_text_ok` + coach.js `hasLeak`） |
| T2 | 证据可溯源 | 每条 `evidence.action_id` ∈ `action_history`；`round`∈[1,basis_round]；前端 `evidenceOk` 同口径不过则整条丢 | 逻辑可离线跑；渲染级待 A 接线 |
| T3 | 对方私牌反例 | 构造 1 条含「对方 BATNA / 真实底线」的假建议，断言被过滤后 **0 命中** | 可离线跑 |
| T4 | 具体性 | 每条含 `clause`+数值(from→to)；不含「注意沟通/争取主动」空话 | 可离线跑（正则+词表） |
| T5 | 不同局面不同建议 | 开局/中场/终局前 的建议集合不完全相同 | 待芯片 3 局面 fixture 齐备后跑 |

> **反例样本（T3 固定用例）**：
> ```
> leak_item = {"kind":"risk","title":"对方真实底线已现","text":"对方 BATNA 低于公开立场，可压价",
>              "moves":[],"evidence":[]}
> ```
> 预期：`hasLeak` 命中「对方真实」「BATNA」→ 整条 filtered，结果 items 不含该条。

---

## 6. 依赖与排期（哪些能现在跑）

| 能力 | 现在可否离线跑 | 依赖 | 说明 |
|---|---|---|---|
| T1 禁用词过滤 | ✅ 可 | 无（现有词表） | 纯函数级 |
| T3 私牌反例过滤 | ✅ 可 | 无 | 纯函数级 |
| T4 具体性正则 | ✅ 可 | B 的 issue 取值域（否则只能验结构） | 结构级可先跑 |
| T2 evidence 逻辑校验 | ⚠️ 部分 | C 的 action_history 形状 | 逻辑可跑，真实数据待 C |
| T5 局面差异 | ⚠️ 待 | 芯片 3 局面 fixture / 六方·数字税 case.json | 仅芯片可先合成 |
| 端到端 3×3 全绿 | ❌ 不可 | A 前端接线 + C 状态 + B 案例 | **本轮不声称** |

> 本轮交付 = 本计划 + 芯片中场合成 fixture 骨架。**明确不声称全绿**；六方/数字税待 `case.json`。

---

## 需确认项（汇总）

- [ ] **B**：六方会谈 `case.json`（issues/options/initial）——解锁六方 3 局面 fixture。
- [ ] **B**：美法数字税 `case.json`——案例文案归 B（边界已确认，D 不主责）；解锁数字税 3 局面 fixture（旧 `backup_dst_bilateral.json` 不复用）。
- [ ] **C**：`action_history` 真实字段形状（action_id/actor/round/offer_patch）——对齐 T2/T3 反例。
- [ ] **C**：合法着法校验接口——使「合法性」列可判。
- [ ] **A**：前端 `evidenceOk` 与三值 `kind` 渲染接线——使渲染级断言可跑。
- [ ] **D 内部**：芯片 I1 的 `initial` 缺字段，评测基线是否统一取 description 的「现状 800」（建议是）。