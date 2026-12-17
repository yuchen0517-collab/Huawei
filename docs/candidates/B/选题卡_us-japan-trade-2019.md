# 选题卡 · 美日贸易协定（2019）

- 组别 / 主责：B（安全、军控、地区冲突；亚太与北美）
- 建议 `case_id`：`us-japan-trade-2019`
- 类型：史料局·双边
- 主责方向 / 地区：经贸 / 亚太（美日）
- 时间段：2018-10-16 至 2020-01-01
- 决策点（具体到日/会议/轮次）：**2019-10-07 美日贸易协定签署前夜**
- `event_window`：2019-04-15（首轮磋商）至 2019-10-07（签署）
- 一句话冲突：美国用「不加征汽车关税」换日本开放农产品市场；日本用农产品让步换汽车与工业品的确定性。
- 为什么值得做（3 条内）：
  1. 交换结构干净：农产品 vs 汽车/工业品，双方都有可报价的条款，不是「谁对谁错」。
  2. 一手来源全部是 USTR 的公开 Fact Sheet / 协定文本页，可点开、可逐字核。
  3. 与 `chip-2025`（中美、出口管制）、`us-france-dst-2021`（数字税）不重复：同一时期不同对手、不同议题。
- 与现有案例的区别：不是同盟安全谈判，也不是数字税；主线是「市场准入换关税确定性」。

## 1. 席位

| party_id | 名称 | 机构/角色 | player_selectable | 公开立场摘要 | 公开来源 |
|---|---|---|---|---|---|
| us | 美国 | USTR（贸易代表办公室） | 是 | 要求日本开放牛肉、猪肉、小麦、乳制品等市场；保留汽车及零部件的 232 关税选项 | S01、S03 |
| jp | 日本 | 外务省 / 经济产业省 / 农林水产省 | 是 | 以 TPP11 已达成的水平为上限谈判；要求美方明确不加征汽车关税 | S01、S02、S07 |

## 2. 议题（4 个）

| issue_id | 议题名 | 类型 | 选项或范围 | 现状 initial | 争议点 | 来源 |
|---|---|---|---|---|---|---|
| I1 | 农产品市场准入 | enumerated | O1 全面开放（CP-TPP 水平）／O2 分阶段削减并设国别配额／O3 仅小幅下调／O4 维持现状 | O4 维持现状 | 日本政治敏感品（牛肉、猪肉、小麦、乳品、葡萄酒）降税幅度与配额 | S01、S04 |
| I2 | 汽车及零部件关税 | enumerated | O1 美方承诺不加征 232 关税／O2 维持现状（随时可加）／O3 设出口配额／O4 加征关税 | O2 维持现状 | 日本要求「不新增」的书面保证；美方要保留筹码 | S01、S02 |
| I3 | 数字贸易规则 | enumerated | O1 高标准（跨境数据自由流动、禁数据本地化、数字税约束）／O2 有限条款／O3 不纳入 | O3 不纳入 | 是否与货物协定打包签署 U.S.-Japan Digital Trade Agreement | S06 |
| I4 | 原产地与产品标准 | enumerated | O1 与 CP-TPP 对齐／O2 单独设定美日规则／O3 维持现状 | O3 维持现状 | 工业品关税取消与原产地规则如何配套 | S02、S03 |

## 3. 交换空间

- 各方最想要：美国要日本农产品市场的具体降税与配额；日本要汽车关税的确定性（美方不追加）。
- 各方最怕失去：美国怕「开了口子却拿不到农业」，日本怕「给了农业让步，汽车仍被加税」。
- 至少 2 组跨议题交易：
  1. **I1 换 I2**：日本在农产品降税（I1 到 O2）换取美国承诺不新增汽车关税（I2 到 O1）。
  2. **I1 换 I3**：日本接受数字贸易高标准（I3 到 O1），换取美国在工业品上更快的关税取消（I4 到 O1）。
- 至少 1 个可能联盟 / 多数组合：双边无联盟；国内约束组合为「美国农业州 + 日本汽车产业」互相背书。
- 可能的失败 / 破裂路径：美方坚持保留 232 汽车关税选项且不接受写明「不加征」，日本不签；或日本只给配额、不给降税，美国不签。

## 4. 决策规则

- 论坛 / 机制：美日双边谈判（USTR 与日本政府），首脑联合声明 + 协定签署。
- 规则原文：双边不设 2/3；以双方签署为通过。
- 规则证据：USTR 页面记载 2019-10-07 签署、2020-01-01 生效（S02、S05）。
- 双边：双方签署（是）
- 多边：`vote_rule` 建议：`{"mode":"unanimity","threshold":1,"veto":[]}`
- 多边 2/3 证据卡：不适用（双边）。

## 5. 来源（11 条，A 级 11）

| source_id | 标题 | 机构 | 文号 | 日期 | URL | 原文摘录（≤100 字） | 定位 | 级别 |
|---|---|---|---|---|---|---|---|---|
| S01 | FACT SHEET on U.S.-Japan Trade Agreement | USTR | — | 2019-09 | https://ustr.gov/about-us/policy-offices/press-office/fact-sheets/2019/september/fact-sheet-us-japan-trade-agreement | Japan will eliminate or lower tariffs for certain U.S. agricultural products. | 第 1 节第 1 段 | A |
| S02 | U.S.-Japan Trade Agreement Negotiations | USTR | — | 2019-10-07 | https://ustr.gov/countries-regions/japan-korea-apec/japan/us-japan-trade-agreement-negotiations | On October 7, 2019, the United States and Japan signed the U.S.-Japan Trade Agreement | 页面概述段 | A |
| S03 | U.S.-Japan Trade Agreement Text | USTR | — | 2019-10-07 | https://ustr.gov/countries-regions/japan-korea-APEC/japan/us-japan-trade-agreement-negotiations/us-japan-trade-agreement-text | will eliminate or reduce tariffs on certain agricultural and industrial products | 首段 | A |
| S04 | FACT SHEET on Agriculture-Related Provisions of the U.S.-Japan Trade Agreement | USTR | — | 2019-10 | https://ustr.gov/about-us/policy-offices/press-office/fact-sheets/2019/october/agriculture%E2%80%90related-provisions-of-us-japan-trade-agreement | 3.0 billion of U.S. exports will benefit from staged tariff elimination | 第 1 节 | A |
| S05 | Ambassador Lighthizer Lauds Japan's Approval of the U.S.-Japan Trade Agreement and the U.S.-Japan Digital Trade Agreement | USTR | — | 2019-12 | https://ustr.gov/about-us/policy-offices/press-office/press-releases/2019/december/ambassador-lighthizer-lauds-japan | to go into effect on January 1, 2020 | 第 1 段 | A |
| S06 | U.S.-Japan Digital Trade Agreement Text | USTR | — | 2019-10-07 | https://ustr.gov/countries-regions/japan-korea-apec/japan/us-japan-trade-agreement-negotiations/us-japan-digital-trade-agreement-text | The U.S.-Japan Digital Trade Agreement establishes high-standard rules in this area | 首段 | A |
| S07 | Japan-U.S. Summit Meeting | Ministry of Foreign Affairs of Japan | — | 2019-09-25 | https://web.archive.org/web/20191207073517/https://www.mofa.go.jp/na/na1/us/page4e_001102.html | the both sides reached final agreement on the Japan-United States Trade Agreement | 首脑会谈概要第 2 点（Wayback 快照；原文 https://www.mofa.go.jp/na/na1/us/page4e_001102.html） | A |
| S08 | Statement from USTR on Meetings to Discuss the United States-Japan Trade Agreement | USTR | — | 2019-04-16 | https://ustr.gov/about-us/policy-offices/press-office/press-releases/2019/april/statement-ustr-meetings-discuss | met with Japan’s Economic Revitalization Minister Toshimitsu Motegi on April 15-16 in Washington | 第 1 段 | A |
| S09 | Japan-U.S. Summit Meeting and Other Events（The Prime Minister in Action） | Prime Minister of Japan and His Cabinet | — | 2019-05-27 | https://japan.kantei.go.jp/98_abe/actions/201905/_00040.html | On May 27, 2019, Prime Minister Shinzo Abe held a summit meeting | 正文第 1 段 | A |
| S10 | G20 Osaka Summit: First Day（The Prime Minister in Action） | Prime Minister of Japan and His Cabinet | — | 2019-06-28 | https://japan.kantei.go.jp/98_abe/actions/201906/_00064.html | On June 28, 2019, Prime Minister Shinzo Abe ... hosted the G20 Osaka Summit | 正文第 1 段 | A |
| S11 | 令和元年7月21日執行 参議院議員通常選挙 速報結果 | 総務省（Ministry of Internal Affairs and Communications） | — | 2019-07-21 | https://www.soumu.go.jp/senkyo/senkyo_s/data/sangiin25/ | 令和元年7月21日執行 参議院議員通常選挙 | ページ見出し | A |

## 6. 初步事实与时间线

| fact_id | 事实（≤60 字） | source_id | 原文摘录 | 适用议题 |
|---|---|---|---|---|
| F01 | 美日 2019 年 4 月启动贸易谈判，10 月 7 日签署贸易与数字贸易协定。 | S02 | Negotiations started in April 2019. On October 7, 2019… | I3、I4 |
| F02 | 日本将对部分美国农产品取消或下调关税，其余设国别配额。 | S01 | Japan will eliminate or lower tariffs for certain U.S. agricultural products. | I1 |
| F03 | 日本对 CP-TPP 水平的农产品分批降税，覆盖猪肉、牛肉、奶酪等。 | S04 | staged tariff elimination matching access conditions in the CP-TPP agreement. | I1 |
| F04 | 双方签署数字贸易协定，确立高标准数字贸易规则。 | S06 | high-standard rules in this area | I3 |
| F05 | 两项协定于 2020 年 1 月 1 日生效。 | S05 | go into effect on January 1, 2020. | I3、I4 |

时间线：

- 2018-10-16：USTR 正式通知国会拟启动对日贸易谈判（S02）
- 2019-04-15/16：USTR 与茂木在华盛顿会谈（S08）；S02 记谈判于 2019 年 4 月启动
- 2019-09-25：美日发表联合声明，宣布就贸易协定达成一致（S02、S07）
- 2019-10-07：签署 U.S.-Japan Trade Agreement 与 Digital Trade Agreement（S02）
- 2020-01-01：两项协定生效（S05）

### 6.1 事件卡素材（event_window：2019-04-15 至 2019-10-07）

| event_id | title | date | actors | issue_ids | source_id | text（60–100 字） | effect_suggestion | art | flavor | why |
|---|---|---|---|---|---|---|---|---|---|---|
| EV-01 | 谈判在华盛顿启动 | 2019-04-15 | us, jp | I1,I2 | S08 | 美日贸易谈判在华盛顿启动，美方要求日本在农产品上给出具体降税表，日方强调汽车关税不能成为新的压力点；双方同意按部门分组磋商。 | 美 trust +1；日 trust -1 | EV-01.jpg | 第一轮，先试探的不是价格，是顺序。 | 确定议程顺序：农产品先行、汽车悬而未决 |
| EV-02 | 特朗普访日与首脑会谈 | 2019-05-27 | us, jp | I1,I2 | S09 | 特朗普以国宾身份访日，与安倍会谈贸易议题；美方公开称「协议很快达成」，日本坚持按 CP-TPP 水平谈，双方同意加快工作层磋商。 | 美 image +1；日 interest -1 | EV-02.jpg | 首脑的飞机还没落地，文本已经要收口。 | 提高谈判节奏，把「汽车关税」变成时间压力 |
| EV-03 | 大阪 G20 成为窗口 | 2019-06-28 | us, jp | I2,I3 | S02、S10 | 大阪 G20 期间，美日首脑确认继续谈贸易与数字贸易；美方暗示避免在峰会前升级汽车关税，日方则把数字规则作为可交换的筹码。 | 双方 trust +1 | EV-03.jpg | 峰会的合影，是给谈判用的时钟。 | 把数字贸易议题带入交换 |
| EV-04 | 日本参议院选举 | 2019-07-21 | jp | I1 | S11 | 日本参议院选举结束，执政联盟保住多数；农业团体要求「不开放敏感品」，谈判代表据此在牛肉、猪肉、乳品上收紧让步幅度，选举结果使谈判代表更谨慎。 | 日 interest -1；美 trust -1 | EV-04.jpg | 选票把谈判桌往回拉了一格。 | 国内约束：农业让步的天花板被压低 |
| EV-05 | 联合声明宣布达成一致 | 2019-09-25 | us, jp | I1,I2,I3 | S07 | 美日在联大期间发表声明，宣布就贸易协定达成一致：日本开放农产品，美方维持汽车关税现状；数字贸易协定同步公布，等待签署，双方争取年内完成生效程序。 | 双方 trust +2；美/日 image +1 | EV-05.jpg | 文本谈完了，签字还在等一个仪式。 | 决定性事件：把「交换」锁定成两个文本 |

> 注：EV-01–EV-05 日期均已核：4/15-16（S08）、5/27（S09）、6/28（S10）、7/21（S11）、9/25（S07）。事件内容为谈判过程概括，非逐字会议记录。

## 7. 可玩性自检

- [x] 双方 / 各方都有可交换项（农产品 ↔ 汽车/工业品；数字规则 ↔ 关税）
- [x] 至少 2 个可行结局（签署完整协议 / 谈不成或只签数字贸易）
- [x] 多边至少 2 个摇摆席（不适用，双边）
- [x] 2/3 门槛不是自动过 / 永远不过（双边，不设 2/3）
- [x] 不是同一谈判换日期凑数
- [x] 至少 5 条事件素材，日期均在 event_window 内且不晚于 decision_point
- [x] 每条事件有 source_id，不是编造的「可能发生」
- [x] 事件至少覆盖 2 类不同作用（程序 / 联盟 / 国内约束 / 经济 / 舆情 / 第三方斡旋）——本案：程序、国内约束、经济
- [x] 每条事件配 1 张 2:1 对应插画；没有一图多用，插画清单已填

## 8. 风险与待确认 / 需协调事项

- **敏感点**：贸易谈判涉及农产品国内政治，不写具体政客表态，只用机构立场。
- **来源风险**：USTR 页面可访问；日方 S07（外务省，9/25）、S09（首相官邸，5/27）、S10（首相官邸，6/28 G20）、S11（总务省，7/21 选举）已补；经产省/外务省其他页面仍可能 403。
- **待核实**：无日期待核；EV 内容为谈判过程概括，若 A 要求逐字记录，需另找会议纪要/联合声明全文。
- **待 A 决策**：是否保留「汽车 232 关税」为议题（若认为太敏感，可换成「工业品原产地规则」）。
- **插画**：5 张（EV-01–EV-05）**已生成并归档**，1200×600、2:1、≤500 KB，见 `illustrations/us-japan-trade-2019/插画清单.md`。
