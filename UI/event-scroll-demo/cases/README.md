# Cases · 12·15 案例库

本目录是 3.1 的真实案例数据源。每个案例一个文件夹：

~~~text
cases/<case_id>/
  case.json        # 机器可读：meta/parties/issues/sources/facts/timeline/events/endings/coach_notes
  sources.md       # 人读来源清单（由 case.json 生成，可手改）
  briefing.md      # 背景 + 角色卡文案（由 case.json 生成，可手改）
  darkline.json    # 仅 sixparty：朝美暗线 3 拍，A 做弹窗、C 记账
  darkline.md      # 仅 sixparty：暗线说明、每拍接口与 E01 机制
~~~

## 当前案例

| case_id | 标题 | 类型 | 席位 | 议题 | 结局 | 来源 |
|---|---|---|---|---|---|---|
| sixparty-2005 | 2005·六方会谈第四轮：弃核与安全保障的分阶段交换 | 史料局 | 6 | 5 | 9 | 17 |
| chip-2025 | 2025·稀土出口管制之后：芯片许可与关键矿产的交换 | 史料局·推演 | 2 | 5 | 8 | 17 |
| us-france-dst-2021 | 2019·美法数字服务税争端：301 报复与征税权 | 史料局 | 2 | 5 | 8 | 11 |
| un-natural-resources-1962 | 1962·联大第1803号决议：自然资源永久主权与补偿标准 | 史料局·多边 | 6 | 5 | 8 | 34 |

索引：index.json（案例库 UI / /cases 读它）。

## 校验

~~~powershell
cd project/Huawei
.\.venv\Scripts\python.exe validate_cases.py         # 结构 + 引用；pending 只警告
.\.venv\Scripts\python.exe validate_cases.py --strict  # pending URL 也算错误
~~~

当前两条命令均通过（strict=True, errors=0）。

校验内容：

- meta/seats/vote_rule 完整；party 与 seat 一致。
- goals.weight 之和 = 1.0；红线引用合法 issue。
- issues 3–5；enum ≥3 选项；numeric 的 initial 在 range 内。
- sources 唯一；verified 必须有 URL + quote；facts/timeline/events 引用合法 source。
- events 的 actors/issue_ids 合法。
- endings ≥6；condition 只允许 terminal/clauses/signatories_min/indices/flags。
- coach_notes 引用合法 issue。

## 编辑约定

1. **先改 case.json**，再重新生成 sources.md/briefing.md；手改 md 不会回写 JSON。
2. 新增资料必须带 source_id/name/url/published_at/confidence/quote。
3. 没有 URL 的写 status: "pending"，12/9 前补齐；不要编。
4. 议题名由 B 牵头、组员 12/9 前定稿；命名公式：时间 + 事件/决策点 + 核心交换。
5. 结局是叙事标签，不替代四维评分；条件必须机器可判定。
6. 芯片是「史料局·推演」；数字税采用美法 DST；六方 6 席、2/3 投票（现行实现）。第4案例 `un-natural-resources-1962` 采用 2/3（出席并投票，弃权不计入分母），来源 34 条、事实 45 条，`facts` 与 `public_facts` 均可被六方引用。
7. briefing.md 里的「各方机密页」只是内容源，**不能直接下发给前端**；/briefing 必须按 viewer 裁剪，只给本人自己的机密页。

## 生成脚本

sources.md/briefing.md 由一次性脚本从 case.json 生成；脚本未入库。要改内容，直接改 case.json 后重跑生成逻辑，或手改 md 并同步 JSON。

