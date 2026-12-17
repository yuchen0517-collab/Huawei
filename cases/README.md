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
| us-japan-trade-2019 | 2019·美日贸易协定：农产品准入与汽车关税的交换 | 史料局·双边 | 2 | 4 | 8 | 12 |
| us-australia-fta-2004 | 2004·美澳自由贸易协定：制造业关税、农业配额与规则让渡 | 史料局·双边 | 2 | 5 | 8 | 10 |
| us-mexico-minute-323 | 2017·美墨科罗拉多河 323 号纪要：短缺削减、储水与海水淡化 | 史料局·双边 | 2 | 4 | 8 | 8 |
| un-china-representation-1971 | 1971·联大第 2758 号：中国代表权与程序门槛 | 史料局·多边 | 6 | 4 | 8 | 8 |
| uniting-for-peace-1950 | 1950·联大第 377(V) 号：联合一致共策和平与安理会失灵 | 史料局·多边 | 6 | 3 | 8 | 9 |
| nile-waters-1959 | 1959·尼罗河水权分配协定：份额、阿斯旺高坝蓄水与苏丹项目的交换 | 史料局·双边 | 2 | 5 | 8 | 5 |
| itaipu-treaty-1973 | 1973·伊泰普条约：电价、共管治理与边界和解的交换 | 史料局·双边 | 2 | 5 | 8 | 5 |
| bakassi-greentree-2006 | 2006·巴卡西格林特里协定：撤军时限、居民权利与主权移交 | 史料局·双边 | 2 | 5 | 8 | 6 |
| un-nauru-trusteeship-1947 | 1947·瑙鲁托管协定：管理国安排、报告义务与自决时间表 | 史料局·多边 | 6 | 5 | 8 | 6 |
| un-southwest-africa-trusteeship-1947 | 1947·西南非洲托管问题：合并、监督与自决的 2/3 表决 | 史料局·多边 | 6 | 5 | 8 | 6 |
| un-palestine-partition-1947 | 1947·联大第 181(II) 号：巴勒斯坦分治与耶路撒冷地位 | 史料局·多边 | 6 | 5 | 8 | 7 |
| ru-ua-gas-transit-2019 | 2019·俄乌天然气过境协议：仲裁和解、五年过境与保证量 | 史料局·双边 | 2 | 5 | 8 | 6 |
| us-iran-algiers-1981 | 1981·美伊《阿尔及尔协议》：人质、资产与索赔的交换 | 史料局·双边 | 2 | 4 | 8 | 5 |
| us-ussr-recognition-1933 | 1933·美苏建交与债务换文：承认、反宣传与索赔让与 | 史料局·双边 | 2 | 5 | 8 | 5 |
| un-budget-2021 | 2021·联合国方案预算：总额、发展优先项与特别政治任务 | 史料局·多边 | 6 | 4 | 8 | 6 |
| un-scale-1972 | 1972·联合国会费 25% 上限：分摊比额与重要问题认定 | 史料局·多边 | 6 | 4 | 8 | 6 |
| un-scale-1957 | 1957·联合国会费 30% 上限：新会员份额与支付能力原则 | 史料局·多边 | 6 | 4 | 8 | 6 |

> D 组 6 案（2026-12-17 并入）：`nile-waters-1959`、`itaipu-treaty-1973`、`bakassi-greentree-2006`、`un-nauru-trusteeship-1947`、`un-southwest-africa-trusteeship-1947`、`un-palestine-partition-1947`。构建脚本为 `scripts/build_d_cases.py`；公开立场高亮来自 `cases/D组交付_1222/position_highlights.json`。

> C 组 6 案（2026-12-17 并入）：`ru-ua-gas-transit-2019`、`us-iran-algiers-1981`、`us-ussr-recognition-1933`、`un-budget-2021`、`un-scale-1972`、`un-scale-1957`。构建脚本为 `scripts/build_c_cases.py`；公开立场高亮来自 `cases/C/position_highlights.json`，事件插画来自 `cases/C/illustrations/`。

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
8. **自动推演 = 历史复刻**：有历史真结局的案例在 `meta.historical` 写 `ending_id / terminal_type / clause_values / passed_clauses / signatories`，并把 `max_rounds` 设为 `timeline + events` 的条数；自动推演按时间线 + 事件卡逐条展示史实并落到历史真结局。`chip-2025` 属「史料局·推演」、没有历史真结局，不写 `historical`，自动推演仍走 AI 对 AI。

## 生成脚本

sources.md/briefing.md 由一次性脚本从 case.json 生成；脚本未入库。要改内容，直接改 case.json 后重跑生成逻辑，或手改 md 并同步 JSON。
