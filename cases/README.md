# Cases · 12·15 案例库

本目录是 3.1 的真实案例数据源。每个案例一个文件夹：

~~~text
cases/<case_id>/
  case.json        # 机器可读：meta/parties/issues/sources/facts/timeline/events/endings/coach_notes
  sources.md       # 人读来源清单（由 case.json 生成，可手改）
  briefing.md      # 背景 + 角色卡文案（由 case.json 生成，可手改）
~~~

## 当前案例

| case_id | 标题 | 类型 | 席位 | 议题 | 结局 | 来源 |
|---|---|---|---|---|---|---|
| sixparty-2005 | 2005·六方会谈第四轮：弃核与安全保障的分阶段交换 | 史料局·多边 | 6 | 5 | 7 | 13 |
| chip-2025 | 2025·稀土出口管制之后：芯片许可与关键矿产的交换 | 史料局·推演 | 2 | 5 | 6 | 17 |
| us-france-dst-2021 | 2019·美法数字服务税争端：301 报复与征税权 | 史料局·双边 | 2 | 5 | 6 | 11 |

索引：index.json（案例库 UI / `/cases` 读它）。**index.json 的头信息、席位、`vote_rule` 与各类数量必须与 `case.json` 一致，`validate_cases.py` 会交叉校验。**

六方案例的表决口径：`vote_rule.mode = two_thirds`（2/3，六方 = 4/6 通过），不用 `majority + 0.6667`——浮点上取整会把 4 算成 5。

## 校验

~~~powershell
cd project/Huawei
.\.venv\Scripts\python.exe validate_cases.py         # 结构 + 引用；pending 只警告
.\.venv\Scripts\python.exe validate_cases.py --strict  # pending URL 也算错误
~~~

当前两条命令均通过（strict=True, errors=0）。

校验内容：

- meta/seats/vote_rule 完整；party 与 seat 一致；seats.label 非空且唯一。
- vote_rule.mode 只允许 two_thirds / 2/3 / unanimity / consensus_minus_one / majority；threshold 在 0..1；veto 是本局席位。
- goals.weight 之和 = 1.0；红线引用合法 issue。
- issues 3–5；条款名唯一；enum ≥3 选项；numeric 的 initial 在 range 内。
- sources 唯一；verified 必须有 URL + quote；facts/timeline/events 引用合法 source。
- meta.briefing_source_ids：3–5 条、必须存在、必须带 URL 与原文摘录。
- events 的 actors/issue_ids 合法；effects 的键必须是本局 party_id（拒绝 player/agent），值只允许 interest/image/trust 的数值。
- endings ≥6；condition 只允许 terminal/clauses/signatories_min/indices/flags，且 clauses 的 issue、indices 的 party、terminal 的终局都必须可判定。
- coach_notes 引用合法 issue。
- index.json 的标题/类型/席位/vote_rule/source_count/ending_count/event_count/issue_count 必须与 case.json 一致。

## 编辑约定

1. **先改 case.json**，再重新生成 sources.md/briefing.md；手改 md 不会回写 JSON。
2. 新增资料必须带 source_id/name/url/published_at/confidence/quote。
3. 没有 URL 的写 status: "pending"，12/9 前补齐；不要编。
4. 议题名由 B 牵头、组员 12/9 前定稿；命名公式：时间 + 事件/决策点 + 核心交换。
5. 结局是叙事标签，不替代四维评分；条件必须机器可判定。
6. 芯片是「史料局·推演」；数字税采用美法 DST；六方 6 席、2/3 投票。
7. briefing.md 里的「各方机密页」只是内容源，**不能直接下发给前端**；/briefing 必须按 viewer 裁剪，只给本人自己的机密页。

## 生成脚本

sources.md/briefing.md 由一次性脚本从 case.json 生成；脚本未入库。要改内容，直接改 case.json 后重跑生成逻辑，或手改 md 并同步 JSON。
