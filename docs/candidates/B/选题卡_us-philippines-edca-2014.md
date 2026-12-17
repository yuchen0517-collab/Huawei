# 选题卡 · 美菲《强化防务合作协议》（2014）

- 组别 / 主责：B / 安全、防务、地区冲突；亚太
- 建议 `case_id`：`us-philippines-edca-2014`
- 类型：史料局·双边
- 主责方向 / 地区：防务合作与地区安全 / 东南亚
- 时间段：2013-08-14 至 2014-06-25
- 决策点：**2014-04-28 美菲签署《强化防务合作协议》（EDCA）**
- `event_window`：2013-08-14 至 2014-04-28
- 一句话冲突：菲律宾需要美军的轮换准入、设施与预置来支撑现代化，但 1987 年宪法划出无永久基地、无核武、逐项同意与菲方控制的红线；美国要更稳定的准入，又必须接受这些约束。
- 为什么值得做（3 条内）：
  1. B 组追加的第 4 个双边（安全/防务项），补上 B 组主责方向。
  2. 两个真实决策者、清晰签署点；四个议题都可拆成可交换条款。
  3. 与经贸/水资源案不同：这是准入与主权约束之间的交换，不是关税或水量分配。
- 与现有案例的区别：不是六方会谈、不是中美芯片、不是美法数字税；是美菲双边防务准入，使用 `ph` 旗。
- **配额与插画说明**：本卡为按组员要求追加的第 4 个双边（原任务单配额 3+3）。**5 张插画待生成**，prompt 见 `illustrations/us-philippines-edca-2014/插画清单.md`。

## 1. 席位

| party_id | 名称 | 机构/角色 | player_selectable | 公开立场摘要 | 公开来源 |
|---|---|---|---|---|---|
| us | 美国 | 国防部 / 国务院 | 是 | 推动轮换准入、设施建设与预置，服务 HADR 与地区安全；不寻求永久基地 | S03、S04 |
| ph | 菲律宾 | 国防部 / 外交部 | 是 | 遵守 1987 年宪法、无永久基地、无核武、逐项同意、菲方控制；以 EDCA 支持 AFP 现代化 | S01、S05 |

## 2. 议题（4 个）

| issue_id | 议题名 | 类型 | 选项或范围 | 现状 initial | 争议点 | 来源 |
|---|---|---|---|---|---|---|
| I1 | 美军轮换准入与地点 | enumerated | O1 指定若干 AFP 基地／O2 仅现有设施／O3 不新增 | O3 不新增（现状：1951 MDT + 1998 VFA 框架下的演训与临时访问） | 准入范围、地点选择；是否写入无永久基地 | S01、S04 |
| I2 | 设施建设与装备预置 | enumerated | O1 设施升级 + 装备预置／O2 仅预置／O3 仅联合演训 | O3 仅演训与临时 HADR | 建设范围、预置品类与用途；菲方控制 | S01 |
| I3 | 永久基地与核武器 | enumerated | O1 无永久基地 + 禁核／O2 仅无永久基地／O3 不设限 | O1（宪法与既有政策红线） | 1987 年宪法、无核武与主权限制 | S01 |
| I4 | 菲方同意与控制 | enumerated | O1 逐项同意 + 菲方控制／O2 年度磋商／O3 美方自主 | O2 年度磋商与逐案协调 | 每个活动是否需菲方同意；设施归属与使用规则 | S01 |

## 3. 交换空间

- 各方最想要：美国要可预期的轮换准入、可建设的设施与预置能力；菲律宾要 AFP 现代化、海防与灾害响应能力，同时保住主权与宪法红线。
- 各方最怕失去：美国怕限制过多、准入不确定；菲律宾怕变成永久基地、核武进入、设施不受本国控制。
- 至少 2 组跨议题交易：
  1. **I1 换 I4**：美国得到更多/更固定的轮换地点（I1 到 O1），换取菲律宾保留逐项同意与设施控制（I4 到 O1）。
  2. **I2 换 I3**：美国得到设施建设与预置（I2 到 O1），菲律宾把无永久基地与禁核写死（I3 到 O1）。
- 国内约束组合：菲律宾国防部/军方支持以 EDCA 换能力建设；左翼与民族主义团体反对扩大美军存在，要求严格审查。
- 至少 2 个可能结局：
  1. 签署完整 EDCA：指定地点、设施建设、预置、菲方同意权与无永久基地原则一并写入。
  2. 仅签有限版本：只做 HADR 预置/演训合作，不设新设施或不新增地点。
  3. 谈崩或无限期推迟：菲方要求先解决法律性质与参议院/国内程序，美方不接受。
- 失败路径：美方要价被读成“永久基地/核武”，菲方国内反对升高；或菲方把逐项同意做成否决权，美方认为准入不可预期。

## 4. 决策规则

- 论坛 / 机制：美菲双边谈判（国防部/外交部渠道）；成果为 2014-04-28 签署的《强化防务合作协议》。
- 规则原文 / 协议名：Agreement between the Government of the Republic of the Philippines and the Government of the United States of America on Enhanced Defense Cooperation（EDCA）。
- 规则证据：UNTC 登记 52821（2014-04-28 签署；2014-06-25 生效）；菲律宾 Official Gazette 文本与 Q&A。
- 双边：双方签署（是）；`vote_rule` 建议：`{"mode":"unanimity","threshold":1,"veto":[]}`。
- 关键节点：2014-04-28 签署；2014-06-25 依第十二条生效。

## 5. 来源（7 条，A 级 5）

| source_id | 标题 | 机构 | 文号 | 日期 | URL | 原文摘录（≤100 字） | 定位 | 级别 |
|---|---|---|---|---|---|---|---|---|
| S01 | Q&A on the Enhanced Defense Cooperation Agreement | Official Gazette of the Republic of the Philippines (DFA) | — | 2014-04-28 | https://web.archive.org/web/20210928101015/https://www.officialgazette.gov.ph/2014/04/28/qna-on-the-enhanced-defense-cooperation-agreement/ | No permanent presence or base by US troops in the Philippines | 第 5 问（原则） | A |
| S02 | UNTC Registration 52821: Agreement ... on enhanced defense cooperation | UN Treaty Collection | 52821 | 2014-04-28 | https://treaties.un.org/Pages/showDetails.aspx?objid=080000028044706b | Places/dates of conclusion: Quezon City, 28/04/2014 | Record fields | A |
| S03 | Hagel Thanks Philippine Defense Minister for Accord With U.S. | U.S. Department of Defense / American Forces Press Service (DVIDS) | — | 2014-05-04 | https://www.dvidshub.net/news/506211/hagel-thanks-philippine-defense-minister-accord-with-us | the recent signing of the U.S.-Philippines Enhanced Defense Cooperation Agreement | 第 1 段 | B |
| S04 | Treaties and Other International Acts Series 14-625: Philippines—Defense Cooperation | U.S. Department of State | TIAS 14-625 | 2014-06-25 | https://2017-2021.state.gov/wp-content/uploads/2019/02/14-625-Philippines-Defense-Cooperation.pdf | TREATIES AND OTHER INTERNATIONAL ACTS SERIES 14-625 | 封面 | A |
| S05 | Document: Enhanced Defense Cooperation Agreement between the Philippines and the United States | Official Gazette of the Republic of the Philippines | — | 2014-04-29 | https://www.officialgazette.gov.ph/2014/04/29/document-enhanced-defense-cooperation-agreement/ | Enhanced Defense Cooperation Agreement | 标题 | A |
| S06 | PHOTO RELEASE: First Round of Negotiations — PH-US Executive Agreement | Department of National Defense (Philippines) | — | 2013-08-14 | http://dnd.gov.ph/pdf/DND-OPA%20-%20Photo%20Release%20-%2020130814%20-%20First%20Round%20of%20Negotiations%20-%20PH-US%20Executive%20Agreement.pdf | First Round of Negotiations - PH-US Executive Agreement | 标题/文件名 | A |
| S07 | Philippines, US resume talks on troops' presence today | The Peninsula (Qatar) | — | 2013-08-30 | https://thepeninsulaqatar.com/article/30/08/2013/philippines-us-resume-talks-on-troops-presence-today | Philippines, US resume talks on troops' presence today | 标题 | B |

## 6. 初步事实与时间线

| fact_id | 事实（≤60 字） | source_id | 原文摘录 | 适用议题 |
|---|---|---|---|---|
| F01 | EDCA 于 2014-04-28 在奎松市签署，2014-06-25 生效。 | S02 | Quezon City, 28/04/2014；EIF 25 June 2014 | I1–I4 |
| F02 | EDCA 旨在推进 1951 年美菲共同防御条约（MDT）的实施。 | S01 | advance the implementation of the Philippine-U.S. Mutual Defense Treaty (MDT) | I1 |
| F03 | 美军可在双方商定的 AFP 基地内建设设施、预置装备。 | S01 | designated areas within a few AFP bases to be agreed upon by both Parties | I1、I2 |
| F04 | 菲律宾坚持无永久基地、无核武、逐项同意和菲方控制。 | S01 | No permanent presence or base by US troops in the Philippines; ... Prohibition of nuclear weapons | I3、I4 |
| F05 | 美防长哈格尔在签署后致电菲防长祝贺。 | S03 | Hagel called his Philippine counterpart yesterday to congratulate him on the recent signing | I4 |
| F06 | 首轮扩大防务合作谈判于 2013-08-14 在马尼拉举行。 | S06 | First Round of Negotiations - PH-US Executive Agreement | I1、I2 |

时间线：

- 2013-08-14：首轮扩大防务合作谈判在马尼拉举行（S06）
- 2013-08-30：双方恢复谈判（S07）
- 2013-11-08：台风海燕重创菲律宾中部（S01）
- 2014-04-28：EDCA 在奎松市签署（S02）
- 2014-06-25：EDCA 依第十二条生效（S02）

### 6.1 事件卡素材（event_window：2013-08-14 至 2014-04-28）

| event_id | title | date | actors | issue_ids | source_id | text（60–100 字） | effect_suggestion | art | flavor | why |
|---|---|---|---|---|---|---|---|---|---|---|
| EV-01 | 首轮扩大防务合作谈判 | 2013-08-14 | us, ph | I1,I2 | S06 | 美国与菲律宾关于扩大防务合作的首轮谈判在马尼拉举行；美方要求增加轮换准入与预置地点，菲方要求任何安排都必须符合宪法、尊重主权并接受菲方控制。 | 双方 trust +1 | EV-01.jpg | 谈的不是基地，是能让多少东西留下来。 | 程序起点：把准入、设施、预置摆上桌 |
| EV-02 | 双方恢复谈判 | 2013-08-30 | us, ph | I1,I2 | S07 | 双方在八月下旬恢复谈判，继续讨论美军轮换驻扎、设施使用与预置物资；马尼拉要求先厘清法律性质与国内程序，谈判仍在工作层推进。 | 美 interest +1；菲 trust -1 | EV-02.jpg | 复谈，说明分歧还没算完。 | 恢复谈判：测试授权与耐心 |
| EV-03 | 台风海燕 | 2013-11-08 | us, ph | I2,I3 | S01 | 台风海燕重创菲律宾中部，菲美军方投入救灾与重建；联合训练、预置物资与灾害响应由此成为 EDCA 谈判的现实理由，也抬高了菲方对设施的需求。 | 菲 trust +1；美 image +1 | EV-03.jpg | 灾害把军事合作推到了人道议程前面。 | 危机/舆情：HADR 成为合作理由 |
| EV-04 | 美菲签署 EDCA | 2014-04-28 | us, ph | I1,I2,I3,I4 | S02 | 美菲在奎松市签署《强化防务合作协议》：美军可在双方商定的 AFP 基地内轮换准入、建设设施并预置装备，文本写入无永久基地原则。 | 双方 interest +2 | EV-04.jpg | 没有永久基地，只有轮换、建设和预置。 | 结果：锁定有限准入与主权约束 |
| EV-05 | 菲律宾公布五项原则 | 2014-04-28 | ph, us | I3,I4 | S01 | 菲律宾政府发布 EDCA 问答，强调无永久基地、禁止核武器、逐项同意与菲方控制；这些原则压缩了美方要价，也成为协议执行的国内底线。 | 菲 trust +1；美 trust -1 | EV-05.jpg | 五项原则，既是承诺，也是缰绳。 | 国内约束：公开原则压缩美方要价 |

> 注：EV-02 的日期取自《The Peninsula》报道标题；EV-01 取自 DND 照片稿标题；EV-03 为通称日期，S01 只称「台风 Yolanda（Haiyan）后的救灾合作」。上述日期/标题需 A 浏览器复核；5 张插画待生成。

## 7. 可玩性自检

- [x] 双方都有可交换项（轮换准入 ↔ 无永久基地/菲方同意；设施建设 ↔ 主权控制）
- [x] 至少 2 个可行结局（完整 EDCA / 仅 HADR 预置 / 谈崩或延期）
- [x] 多边至少 2 个摇摆席（不适用，双边）
- [x] 2/3 门槛不是自动过 / 永远不过（双边，双方签署）
- [x] 不是同一谈判换日期凑数
- [x] 至少 5 条事件素材，日期均在 event_window 内且不晚于 decision_point
- [x] 每条事件有 source_id，不是编造的「可能发生」
- [x] 事件至少覆盖 2 类不同作用（程序 / 联盟 / 国内约束 / 经济 / 舆情 / 第三方斡旋）——本案：程序、国内约束、舆情（台风/救灾）
- [ ] 每条事件配 1 张 2:1 对应插画；没有一图多用，插画清单已填（**5 张待生成**）

## 8. 风险与待确认 / 需协调事项

- **敏感点**：美菲防务合作、美军在菲轮换/预置与南海安全环境；只写 2014 年史料，不评价当前局势，不涉及领导人私生活。
- **来源风险**：Official Gazette 与 DND 页面在本环境常被 Cloudflare/403；S01 使用 Wayback 快照，S06 为 PDF，S07 为 B 级新闻；需 A 浏览器复核日期与标题。
- **待核实**：EV-01/EV-02/EV-04/EV-05 已由 S06/S07/S02/S01 的标题/日期支持；EV-03 海燕日期 2013-11-08 为通称，S01 Q&A 未逐日写明；S04 TIAS 的出版日期仍待核。
- **配额**：本卡为 B 组追加的第 4 个双边（超出原任务单 3+3），使用 `ph` 旗；A 合并时可作为追加项或备选。
- **插画**：5 张（EV-01–EV-05）**待生成**，prompt 见 `illustrations/us-philippines-edca-2014/插画清单.md`。
