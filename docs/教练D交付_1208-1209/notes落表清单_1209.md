# 三案例 coach_notes 落表清单（T1 交付 · 12/09）

> 交付：D → B。数据：`Huawei/cases/{sixparty-2005,chip-2025,us-france-dst-2021}/case.json`（取自 `feat/negotiator-a` @ c7a34d2）。
> 判定口径：A 于 12/09 定稿的契约——一条建议＝一个 item，一个 item 只放**一个** `clause/from/to`，多条款拆多条 item；`from/to` 以 case.json 的 `initial` 为默认起点。
> 结论：13 条 notes 中 **1 条可直接落表、3 条可拆后落、4 条需 B 澄清、5 条落不成**。逐条如下。

---

## 一、判定分类

| 标记 | 含义 |
|---|---|
| ✅ 可落 | 单条款、起点=initial、终点明确、from≠to |
| 🔧 可拆 | 内容有效但混了多条款，D 可按「拆 item」规则处理，需 B 确认卡 |
| ⚠️ 澄清 | 起点与 initial 冲突／同一议题同时取两个 option／疑似写串议题 |
| ⛔ 落不成 | from=to 无报价变化，或关键动作是空话，改不成 `{clause,from,to}` |

---

## 二、六方会谈（5 条）

| # | 议题 | note 关键原文 | 判定 | 问题 | 建议改法 / 卡映射 |
|---|---|---|---|---|---|
| 1 | I1 | 「先把 I2 给到 O2，再要求 I1 **从 O4 走到 O2**；不要先碰 I4」 | ⚠️ 澄清 | ① I1 的 `initial=O1`，note 起点写 O4；② 一条混 I2+I1+I4 三条款；③ if_rejected「I1 O2 + I3 50 打包」是双条款，fallback 结构只有单 clause/to | 起点请 B 确认：若以 initial 为准应写「O1→O2」。主建议用 `conditional_concession`；拆 I2 为独立 item；打包改 `issue_bundle` 并拆两条 |
| 2 | I2 | 「先提 O2 多边框架，附一条「不首先使用武力」；**给美方保留面子**」 | ⛔ 落不成 | I2 `initial=O2`，目标也是 O2 → from=to，无报价变化；「给美方保留面子」是空话，不能进 `why` | 若真要让步，目标改为 O3/O4；若只是加附加条件，改用 `effective_condition`，`clause=I2`、`to=O2` 但要注明「条件变化」而非取值变化 |
| 3 | I3 | 「先给 30，绑定 I4 的核查节点；每完成一步再加 20」 | ✅ 可落 | 主建议清楚：I3 numeric `initial=0` → `to=30`；「每步加 20」是履约节点 | `from=0,to=30` 用 `performance_node`；「绑定 I4」拆成另一条 item，卡 `effective_condition` |
| 4 | I4 | 「先用 O3 行动对行动，**配六方联合核查**；把 IAEA 留到第二阶段」 | ⚠️ 澄清 | I4 是枚举、只能取一个 option，但 note 同时要 O3（行动对行动）和 O2（六方联合核查）；`initial=O1` 也没体现 | 请 B 明确：主报价取 O3 还是 O2？另一个作为 `effective_condition` 的附加条件还是下一阶段？ |
| 5 | I5 | 「先写 O3 有条件重返，制裁恢复放在附件；**给朝方一个台阶**」 | ⛔ 落不成 | I5 `initial=O3`，目标也是 O3 → from=to；「给朝方一个台阶」是空话 | 若从更硬立场退到 O3，请 B 写明起点；否则改 `exit_clause` 且 `to=O2`（暂停）或 O3 但注明是「把制裁恢复移入附件」这一条款变化 |

---

## 三、芯片管制（4 条）

| # | 议题 | note 关键原文 | 判定 | 问题 | 建议改法 / 卡映射 |
|---|---|---|---|---|---|
| 6 | I1 | 「先用 I4 的 O2 换 I3 的 O2，再把 I1 抬到 1200」 | 🔧 可拆 | I1 `initial=800 → to=1200` 清楚，但一条混 I4/I3/I1 三条款 | 拆 3 条 item：I4 O1→O2（`issue_bundle`）、I3 O3→O2（`conditional_concession`）、I1 800→1200（`anchor_offer`）；卡请 B 确认 |
| 7 | I3 | 「先提 O2，附「**实体清单例外**」；不要碰 O1」 | ⚠️ 澄清 | I3 的 O2 label 本身就是「仅对实体清单对象要求许可」，note 把 O2 的内容当成附加例外；起点 `initial=O3→O2` 倒是清楚 | 请 B 明确「实体清单例外」是 O2 的固有内容（则删除该短语）还是额外条件（则用 `effective_condition` 单列） |
| 8 | I4 | 「先给 O2 民用快速通道，换 I1 到 1200；禁运只作为备选」 | 🔧 可拆 | I4 `initial=O1 → to=O2` 清楚；「换 I1 到 1200」是跨条款；「禁运」不在 I4 的 option 集合里 | 拆 2 条：I4 O1→O2（`issue_bundle`）、I1 800→1200；「禁运」改为 option O3/O4 的描述或删 |
| 9 | I5 | 「用 O2 协商延期，配 O3 第三方仲裁作为备选」 | ⛔ 落不成 | I5 `initial=O2`，目标也是 O2 → from=to；O3 是 if_rejected 备选，可作为 fallback | 起点请 B 写明；若以 initial 为准，主建议应改 `to=O3` 或 O1，O2 作为 fallback |

---

## 四、美法数字税（4 条）

| # | 议题 | note 关键原文 | 判定 | 问题 | 建议改法 / 卡映射 |
|---|---|---|---|---|---|
| 10 | I1 | 「先给 I3=O3，再要求 I1 **从 O1 降到 O2**；不要先碰 I2」 | 🔧 可拆 | I1 `O1→O2` 清楚，但一条混 I3+I1+I2 | 拆 2–3 条：I3 O3→O3 无变化需另定起点；I1 O1→O2 用 `conditional_concession`；卡请 B 确认 |
| 11 | I3 | 「先提 O2，附「仅对超大型平台」；给美国一个非歧视的表述」 | ⚠️ 澄清 | 「仅对超大型平台」是 **I1 的 O3** label，不是 I3 的；疑似写串议题；I3 `initial=O3→O2` 本身可落 | 请 B 确认该短语归属 I1 还是 I3；「非歧视的表述」是空话，不进 `why` |
| 12 | I4 | 「先给 O2 暂停1年，绑定 I1 降税；不要先给 O3」 | ⛔ 落不成 | I4 `initial=O2`，目标也是 O2 → from=to；「绑定 I1 降税」跨条款 | 起点请 B 写明；若以 initial 为准，改 `to=O3`（取消）或 O1（立即加征）作为主建议，O2 作 fallback |
| 13 | I5 | 「用 O3 与支柱一同步，附「2025 前完成」；给美国一个时间表」 | ⛔ 落不成 | I5 `initial=O3`，目标也是 O3 → from=to；「给美国一个时间表」是空话 | 请 B 写明起点；或改用 `effective_condition` 表达「2025 前完成」这一条件变化，而非取值变化 |

---

## 五、给 B 的修改请求（可直接发送）

> B，我按 A 定稿的契约（一条 item 只放一个 clause/from/to，起点默认取 case.json 的 initial）把三份 case.json 的 13 条 coach_notes 过了一遍，清单在 `12.8/notes落表清单_1209.md`。13 条里 1 条可直接落、3 条拆后能落、**4 条要你澄清、5 条落不成**。最集中的两类问题：
>
> 1. **from=to**：六方 I2/I5、芯片 I5、数字税 I4/I5 这 5 条，note 建议的目标值正好等于 initial，报价板不会有变化。请补一个真实起点，或把这些改成条件/条款变化（用 effective_condition / exit_clause）。
> 2. **起点与 initial 冲突**：六方 I1 写「从 O4 走到 O2」但 initial=O1；芯片 I1/I4、数字税 I1/I4/I5 的「换/退到 X」也请注明起点是 initial 还是某个谈判中局面。
>
> 另有 3 处可能写串：六方 I4 同时要 O3 和 O2 两个 option；芯片 I3 的「实体清单例外」其实是 O2 的 label；数字税 I3 的「仅对超大型平台」其实是 I1 的 O3 label。
>
> 还有：13 条 notes **全部没写 card_id**。我按语义做了映射建议（见清单右列），但按 A 的回执，字段口径和内容质量归你，麻烦确认或改正。改完发我，我直接生成候选。

---

## 需确认项

- [ ] B：上述 4 条澄清 + 5 条落不成的起点/改法。
- [ ] B：13 条 notes 的 card_id 映射确认。
- [ ] B：多条款 note 拆 item 后，`why` 是否允许引用被拆掉的另一条款作为公开理由（我认为可以，因为理由可用公开信息）。
- [ ] C：`validate(move)` 合法着法校验接口（T3 的候选需过它）。
