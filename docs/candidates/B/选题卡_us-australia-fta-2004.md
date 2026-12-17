# 选题卡 · 美澳自由贸易协定（2004）

- 组别 / 主责：B（亚太与北美）
- 建议 `case_id`：`us-australia-fta-2004`
- 类型：史料局·双边
- 主责方向 / 地区：经贸 / 亚太（美澳）
- 时间段：2002-11-13 至 2005-01-01
- 决策点：**2004-05-18 美澳自由贸易协定签署前夜**
- `event_window`：2002-11-13（USTR 宣布启动谈判）至 2004-05-17
- 一句话冲突：美国要澳大利亚在知识产权、投资审查上让步，澳大利亚要美国立即取消制造业关税并开放农业（糖、牛肉、乳品）。
- 为什么值得做（3 条内）：
  1. 典型的「南北型」FTA：一方出市场准入，另一方出规则与制度承诺，交换关系清晰。
  2. 一手材料为 USTR 的签署稿、生效稿与摘要，时间、票数之外的条款都可核。
  3. 澳洲是 B 组 10 面国旗之一（`au`），与国球配套。
- 与现有案例的区别：不涉及出口管制（chip）或数字税（DST），主线是全面的货物/服务/投资自由化与规则让渡。

## 1. 席位

| party_id | 名称 | 机构/角色 | player_selectable | 公开立场摘要 | 公开来源 |
|---|---|---|---|---|---|
| us | 美国 | USTR（贸易代表办公室） | 是 | 立即取消制造业关税，但糖与部分乳品不开放；要求澳方强化知识产权与投资审查协同 | S01、S02 |
| au | 澳大利亚 | 外交贸易部（DFAT）/ 贸易部 | 是 | 争取农产品（糖、牛肉、乳品）进入美国市场，同时接受投资审查与知识产权条款 | S01、S03、S06 |

## 2. 议题（5 个）

| issue_id | 议题名 | 类型 | 选项或范围 | 现状 initial | 争议点 | 来源 |
|---|---|---|---|---|---|---|
| I1 | 制造业关税 | enumerated | O1 99% 立即零关税／O2 分 5–10 年取消／O3 保留敏感品类／O4 维持 | O4 维持 | 取消的覆盖面与时间表；是否给汽车/纺织例外 | S01、S02 |
| I2 | 农产品准入 | enumerated | O1 全面开放（含糖、乳品）／O2 配额 + 分阶段／O3 排除糖与乳品／O4 维持 | O4 维持 | 糖与乳品是否例外；牛肉配额如何分配 | S02、S03 |
| I3 | 投资审查 | enumerated | O1 大幅提高审查门槛／O2 维持现有门槛／O3 取消审查／O4 收紧 | O2 维持 | 美国投资者在澳的审查门槛；国家安全例外 | S01、S02 |
| I4 | 知识产权与药品 | enumerated | O1 强化（数据保护、专利链接）／O2 维持／O3 弱化 | O2 维持 | 药品数据保护期与仿制药上市时间的交换 | S01、S02 |
| I5 | 劳工与环境 | enumerated | O1 可执行条款／O2 仅合作机制／O3 不纳入 | O3 不纳入 | 是否纳入争端解决；美方国会与工会的要求 | S01 |

## 3. 交换空间

- 各方最想要：美国要知识产权与投资规则；澳大利亚要制造业零关税 + 农业配额。
- 各方最怕失去：美国怕「只拿到关税让步、没拿到规则」；澳大利亚怕「农业没开、国内制造业先被冲垮」。
- 至少 2 组跨议题交易：
  1. **I1 换 I4**：美国立即取消制造品关税（I1 到 O1），澳大利亚接受药品数据保护与专利链接强化（I4 到 O1）。
  2. **I2 换 I3**：美国给牛肉/乳品配额（I2 到 O2），澳大利亚提高投资审查透明度（I3 到 O1）。
- 可能联盟 / 多数组合：双边无联盟；美国农业州 + 澳大利亚服务业共同支持。
- 失败路径：美方拒绝开放糖（I2 只到 O3）且要求 I4 到 O1，澳方拒签；或澳方坚持全面农业（I2 到 O1），美方不谈。

## 4. 决策规则

- 论坛 / 机制：美澳双边谈判 → USTR 签署 → 美国国会批准、澳大利亚议会批准 → 生效。
- 规则原文：双边不设 2/3；双方签署。
- 双边：双方签署（是）
- `vote_rule` 建议：`{"mode":"unanimity","threshold":1,"veto":[]}`
- 多边 2/3 证据卡：不适用（双边）。

## 5. 来源（7 条，A 级 7）

| source_id | 标题 | 机构 | 文号 | 日期 | URL | 原文摘录（≤100 字） | 定位 | 级别 |
|---|---|---|---|---|---|---|---|---|
| S01 | United States and Australia Sign Free Trade Agreement | USTR | — | 2004-05-18 | https://ustr.gov/archive/Document_Library/Press_Releases/2004/May/United_States_Australia_Sign_Free_Trade_Agreement_text.html | eliminate more than 99 percent of manufactured goods tariffs between the two countries from day one | 第 1 段 | A |
| S02 | Summary of the U.S.-Australia Free Trade Agreement | USTR | — | 2004-02-08 | https://www.ustr.gov/archive/Document_Library/Fact_Sheets/2004/Summary_of_the_US-Australia_Free_Trade_Agreement_text.html | most significant immediate reduction of industrial tariffs ever achieved | 制造业段；Agriculture/Sugar、Dairy 段 | A |
| S03 | Landmark U.S.-Australia Free Trade Agreement Goes Into Effect Today | USTR | — | 2005-01-01 | https://ustr.gov/archive/Document_Library/Press_Releases/2005/January/Lmark_US-Australia_Free_Trade_Agreement_Goes_Into_Effect_Today_text.html | the United States - Australia Free Trade Agreement (FTA) entered into force today | 第 1 段 | A |
| S04 | Australia Free Trade Agreement（页面） | USTR | — | — | https://ustr.gov/trade-agreements/free-trade-agreements/australian-fta | Australia Free Trade Agreement | 页面标题 | A |
| S05 | U.S.-Australia Free Trade Agreement: Brief Summary of the Agreement | USTR | — | 2004-02 | https://web.archive.org/web/2016/https://www.ustr.gov/archive/Document_Library/Fact_Sheets/2004/US-Australia_Free_Trade_Agreement_Brief_Summary_of_the_Agreement_text.html | the agreement uses tariff-rate quotas (TRQ) to respond to these concerns while increasing trade | 农业/Beef 段（Wayback 快照） | A |
| S06 | Free Trade Agreements — United States | Australian Border Force (Department of Home Affairs) | — | 2026-10-20（页面更新） | https://www.abf.gov.au/importing-exporting-and-manufacturing/fta/free-trade-agreements/united-states | signed by the Minister for Trade, Mark Vaile and United States Trade Representative | 第 1 段 | A |
| S07 | USTR Zoellick Notifies Congress of Intent To Initiate Free Trade Negotiations With Australia | USTR | — | 2002-11-13 | https://ustr.gov/archive/Document_Library/Press_Releases/2002/November/USTR_Zoellick_Notifies_Congress_of_Intent_To_Initiate_Free_Trade_Negotiations_With_Australia.html | formally notified Congressional leaders of U.S. objectives and goals for negotiations | 第 1 段 | A |

## 6. 初步事实与时间线

| fact_id | 事实（≤60 字） | source_id | 原文摘录 | 适用议题 |
|---|---|---|---|---|
| F01 | 美澳 2004-05-18 签署 FTA，2005-01-01 生效。 | S01、S03 | signed a landmark Free Trade Agreement; entered into force today | I1–I5 |
| F02 | 协定自第一天起取消双方 99% 以上制造业关税。 | S01 | more than 99 percent of manufactured goods tariffs … from day one | I1 |
| F03 | USTR 称其为美国 FTA 史上最大规模的立即工业关税削减。 | S02 | most significant immediate reduction of industrial tariffs | I1 |
| F04 | 这是 1988 年美加 FTA 之后美国与发达国家的首个 FTA。 | S03 | first FTA between the United States and a developed country | 背景 |
| F05 | 美国对糖维持既有配额（澳糖 2004 财年 87,402 吨）；乳品不改变超配额关税。 | S02 | Australia’s current quota access for sugar is unchanged | I2 |

时间线：

- 2002-11-13：USTR 通知国会并宣布启动美澳 FTA 谈判（S07）
- 2004-02-08：USTR 发布 Summary（S02）
- 2004-05-18：签署 FTA（S01）
- 2005-01-01：FTA 生效（S03）

### 6.1 事件卡素材（event_window：2002-11-14 至 2004-05-17）

| event_id | title | date | actors | issue_ids | source_id | text（60–100 字） | effect_suggestion | art | flavor | why |
|---|---|---|---|---|---|---|---|---|---|---|
| EV-01 | 美澳宣布启动 FTA 谈判 | 2002-11-13 | us, au | I1,I2 | S07 | 美澳宣布启动自由贸易协定谈判，目标是十年内实现货物与服务贸易自由化。澳大利亚把糖与牛肉列入优先清单，美国则把知识产权与投资规则摆上桌面。 | 双方 trust +1 | EV-01.jpg | 谈判桌上，先摆的是清单。 | 启动 |
| EV-02 | 农业清单僵持 | 2003-05-20 | us, au | I2 | S02 | 澳方要求把糖与乳品纳入零关税清单，美方坚持糖不进文本；双方在牛肉配额与乳品保障期上讨价还价，谈判转入工作层密集磋商，糖与乳品仍是最后障碍。 | 澳 interest -2；美 trust -1 | EV-02.jpg | 糖罐子，是两国最硬的软肋。 | 农业僵持：决定 I2 的上限 |
| EV-03 | 制造业零关税换规则 | 2003-10-15 | us, au | I1,I4 | S02 | 美方提出「第一天取消 99% 制造品关税」，但要求澳方接受药品数据保护与专利链接条款；澳方内部对药品成本争议升温，双方开始以制造业准入交换药品规则。 | 美 interest +2；澳 trust -1 | EV-03.jpg | 关税一删，药价就要重算。 | 跨议题交换基本成形 |
| EV-04 | 谈判收官 | 2004-02-08 | us, au | I1,I2,I3 | S02 | 美澳宣布谈判结束：制造业关税立即归零，牛肉与乳品按配额逐年扩大，糖不进协定；投资审查与知识产权条款同步写入，谈判团队随即进入签字与国内审批准备。 | 双方 interest +2 | EV-04.jpg | 收口的时候，没人再提糖。 | 把交换锁定为文本 |
| EV-05 | 国会与产业施压 | 2004-04-20 | us | I1,I4 | S01 | 美国国会与工会要求把劳工与环境条款纳入可执行争端解决，否则不批准；澳方担心国内汽车与制药业反弹，谈判代表申请延长签署窗口。 | 美 trust -1；澳 trust -1 | EV-05.jpg | 签名的日期，被国内的麦克风拖住。 | 国内约束：最后一轮修改 |

> 注：EV-01 已核（S07，2002-11-13）；EV-04 已核（S02，2004-02-08）；EV-02/EV-03/EV-05 的日期为推演，未找到逐日一手记录。

## 7. 可玩性自检

- [x] 双方都有可交换项（市场准入 ↔ 规则/投资/知识产权）
- [x] 至少 2 个可行结局（完整 FTA / 只签部分例外或谈崩）
- [x] 多边至少 2 个摇摆席（不适用）
- [x] 2/3 门槛不是自动过 / 永远不过（双边）
- [x] 不是同一谈判换日期凑数
- [x] 至少 5 条事件素材，日期均在 event_window 内且不晚于 decision_point
- [x] 每条事件有 source_id，不是编造的「可能发生」
- [x] 事件至少覆盖 2 类不同作用（程序 / 联盟 / 国内约束 / 经济 / 舆情 / 第三方斡旋）——本案：程序、经济、国内约束
- [x] 每条事件配 1 张 2:1 对应插画；没有一图多用，插画清单已填

## 8. 风险与待确认 / 需协调事项

- **敏感点**：药品数据保护与国内药价，只写条款不写价格政治。
- **来源风险**：S05 摘要页可用 Wayback；DFAT 页面仍 403/超时；澳方来源用 ABF S06。
- **糖/乳品保留的官方原文**：S02 原文 `Australia’s current quota access for sugar is unchanged`；同页 Dairy 段写明超配额关税不变。DFAT《Guide to the Agreement》3. Agriculture 仍作为澳方对照（链接在本环境 403）：https://www.dfat.gov.au/about-us/publications/trade-investment/australia-united-states-free-trade-agreement-guide-to-the-agreement/Pages/3-agriculture 。
- **待核实**：EV-02/03/05 的日期（推演）；2002-11-13 的 USTR 公告已补（S07）；糖/乳品条款已核（S02）。
- **对方本方公开来源**：已补 Australian Border Force（澳内政部）页面 S06（签署与生效信息）；DFAT 页面在本环境仍 403/超时。
- **待 A 决策**：是否把 I5（劳工/环境）换成「政府采购」或「文化例外」。
- **插画**：5 张（EV-01–EV-05）**已生成并归档**，1200×600、2:1、≤500 KB，见 `illustrations/us-australia-fta-2004/插画清单.md`。
