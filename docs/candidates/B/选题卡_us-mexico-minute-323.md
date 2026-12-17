# 选题卡 · 美墨科罗拉多河 323 号纪要（2017）

- 组别 / 主责：B（北美与水资源）
- 建议 `case_id`：`us-mexico-minute-323`
- 类型：史料局·双边
- 主责方向 / 地区：水资源与能源 / 北美（美墨）
- 时间段：2017-01-20 至 2017-09-21
- 决策点：**2017-09-21 美墨 323 号纪要（Minute 323）签署前夜**
- `event_window`：2017-02-01 至 2017-09-21
- 一句话冲突：墨西哥在干旱年份少取水、把节余存在美国水库，换取美国对墨海水淡化项目与供水稳定的承诺。
- 为什么值得做（3 条内）：
  1. 国际水谈判是典型的「数量 + 时间 + 设施」交换，条款可报价、可验证。
  2. 一手文件为两国边界水资源委员会（IBWC）的 Minute 323 与联合报告，均为政府间文书。
  3. 与贸易/安全案例不重复，补足「水资源」这一议题领域。
- 与现有案例的区别：不是贸易、不是安全，是跨境水资源的年度分配与应急机制。

## 1. 席位

| party_id | 名称 | 机构/角色 | player_selectable | 公开立场摘要 | 公开来源 |
|---|---|---|---|---|---|
| us | 美国 | 内政部 / 国际边界和水委员会（IBWC，美方） | 是 | 要求墨西哥在短缺时削减取水，并将节水存入美国水库；反对无上限的额外供水 | S01、S02 |
| mx | 墨西哥 | 外交部 / 国家水资源委员会（CONAGUA） | 是 | 要求确保 1944 年条约执行、换取美国对海水淡化与边境水基础设施的资金与承诺 | S01、S06 |

## 2. 议题（4 个）

| issue_id | 议题名 | 类型 | 选项或范围 | 现状 initial | 争议点 | 来源 |
|---|---|---|---|---|---|---|
| I1 | 短缺年份削减量 | numeric | 0–25 万英亩英尺／年（步长 5 万） | 0（319 号纪要的削减安排到期） | 削减触发条件、由谁宣布短缺、削减由哪一方承担 | S01 |
| I2 | 墨西哥水储备（ICMA/周转账户） | enumerated | O1 扩大 ICMA 并新增墨西哥水储备／O2 仅维持 319 号纪要既有 ICMA／O3 取消 ICMA | O2 维持既有 ICMA（319 号纪要） | 储存容量、蒸发损失、调取优先权 | S01 |
| I3 | 海水淡化项目 | enumerated | O1 太平洋沿岸海水淡化厂投运／O2 先做可研与融资／O3 推迟 | O2 可研 | 产能规模、水价、谁买单、水权归属 | S01 |
| I4 | 节水与效率项目 | enumerated | O1 双方分摊投资／O2 仅墨方出资／O3 仅美方出资 | O2 仅墨方 | 项目清单、节余归属；与移民/边境议题脱钩 | S01 |

## 3. 交换空间

- 各方最想要：美国要「短缺时有减供、节余存美国、供应稳定」；墨西哥要「年度水权有保障、海水淡化与基础设施投资」。
- 各方最怕失去：美国怕墨西哥把水存起来却不在短缺时兑现削减；墨西哥怕削减量被无限扩大、储水取不出来。
- 至少 2 组跨议题交易：
  1. **I1 换 I2**：墨西哥接受短缺削减（I1 > 0），换取节余水可存入美国水库（I2 到 O1）。
  2. **I3 换 I1**：美国支持海水淡化项目（I3 到 O1），墨西哥接受更明确的削减触发规则（I1 提高）。
- 可能联盟：美墨边境州/水务局联盟；失败路径：削减条款谈不拢，纪要延期一年或回到 1944 条约的最低义务。

## 4. 决策规则

- 论坛 / 机制：IBWC 双边协商 → 纪要（Minute）签署 → 两国政府执行。
- 规则原文：双边不设投票；双方代表签署。
- 双边：双方签署（是）
- `vote_rule` 建议：`{"mode":"unanimity","threshold":1,"veto":[]}`
- 多边 2/3 证据卡：不适用（双边）。

## 5. 来源（6 条，A 级 6）

| source_id | 标题 | 机构 | 文号 | 日期 | URL | 原文摘录（≤100 字） | 定位 | 级别 |
|---|---|---|---|---|---|---|---|---|
| S01 | Minute No. 323: Extension of Cooperative Measures and Adoption of a Binational Water Scarcity Contingency Plan in the Colorado River Basin | IBWC | Minute 323 | 2017-09-21 | https://ibwc.azurewebsites.net/Files/Minutes/Min323.pdf | The Commissioners met in Ciudad Juarez, Chihuahua on September 21, 2017 | p.1 首段 | A |
| S02 | Boundaries and Boundary Waters: Minute No. 323 of the International Boundary and Water Commission, United States of America and Mexico, Signed at Ciudad Juarez, September 21, 2017 | U.S. Department of State / GPO | TIAS 17-927.1 | 2017（签署 2017-09-21） | https://www.govinfo.gov/content/pkg/GOVPUB-S-PURL-gpo195043/pdf/GOVPUB-S-PURL-gpo195043.pdf | Signed at Ciudad Juarez, September 21, 2017 | govinfo 记录标题/封面 | A |
| S03 | Joint Report of the Principal Engineers with the Implementing Details of the Binational Water Scarcity Contingency Plan in the Colorado River Basin | IBWC | — | 2019-07-11 | https://ibwc.azurewebsites.net/wp-content/uploads/2023/04/joint_report_min323_bi_water_scarcity_contingency_plan_final.pdf | provisions for the implementation of a Binational Water Scarcity Contingency Plan | p.1 第1段 | A |
| S04 | Minutes Archive（IBWC 纪要索引） | IBWC | — | — | https://ibwc.azurewebsites.net/minutes/ | new Colorado River Agreement, Minute 323 | Minute 323 条目（datePublished 2017-09-27） | A |
| S05 | United States and Mexico Conclude Colorado River Agreement（IBWC press release） | IBWC | — | 2017-09-27 | https://web.archive.org/web/2023id_/https://www.ibwc.gov/Files/Press_Release_092717.pdf | signed the Minute on September 21 in Ciudad Juarez, Chihuahua | p.1 第1段 | A |
| S06 | México y Estados Unidos concluyen acuerdo sobre el Río Colorado | CILA / SRE (México) | — | 2017-09-27 | https://cila.sre.gob.mx/cilanorte/index.php/prensa/140-mexeuacuerdorc | con este acuerdo se da certidumbre a las operaciones hidráulicas de ambos países | 墨西哥专员 Roberto Salmón 发言（CILA 新闻稿） | A |

## 6. 初步事实与时间线

| fact_id | 事实（≤60 字） | source_id | 原文摘录 | 适用议题 |
|---|---|---|---|---|
| F01 | 两国于 2017-09-21 在 Ciudad Juarez 签署第 323 号纪要。 | S01 | MINUTE NO. 323 … September 21, 2017 | I1–I4 |
| F02 | 纪要包含 Binational Water Scarcity Contingency Plan（低水位节水安排）。 | S01 | BINATIONAL WATER SCARCITY CONTINGENCY PLAN | I1 |
| F03 | 纪要设墨西哥水储备（含 ICMA），墨方节余水可储存在美国水库。 | S01 | a Revolving Account for Mexican waters in storage in the United States | I2 |
| F04 | 纪要包含海水淡化与节水项目安排。 | S01 | Water Conservation Projects；Binational Desalination Plant at the Pacific Ocean coast | I3、I4 |
| F05 | 纪要依据 1944 年水条约签署，双方签署。 | S01、S02 | in furtherance of the 1944 Water Treaty；Signed at Ciudad Juarez, September 21, 2017 | 背景 |

时间线：

- 2017-01-20：美国新政府就职（背景，不影响事实）
- 2017-09-21：323 号纪要签署（S01）
- 2017-09-27：双方政府批准 Minute 323（S05）；TIAS 17-927.1 于 2017 年发布（S02）
- 2019-07-11（后续）：IBWC 联合报告发布实施细节（S03）

### 6.1 事件卡素材（event_window：2017-02-01 至 2017-09-21）

| event_id | title | date | actors | issue_ids | source_id | text（60–100 字） | effect_suggestion | art | flavor | why |
|---|---|---|---|---|---|---|---|---|---|---|
| EV-01 | 新政府上台，谈判气氛收紧 | 2017-02-01 | us, mx | I2,I4 | S04 | 美国新政府上台后，边境议题升温；墨方要求把水资源谈判与移民、贸易分开，美方则把「短缺削减」与「储水安排」放在同一份纪要里推进。 | 美 trust -1；墨 trust -1 | EV-01.jpg | 新政府的第一个月，所有水都带上了政治味道。 | 国内约束：谈判被政治议程挤压 |
| EV-02 | 319 号纪要临近到期 | 2017-03-01 | us, mx | I1 | S01 | 319 号纪要的削减与储水安排即将到期，若谈不成新纪要，墨西哥的年度调水与科罗拉多河下游供水将回到旧规则。双方加快技术磋商。 | 双方 interest +1 | EV-02.jpg | 到期日，比谈判桌更有说服力。 | 时间压力：续约与否的节点 |
| EV-03 | 干旱预报压低水位 | 2017-05-01 | us, mx | I1,I2 | S01 | 科罗拉多河流域干旱持续，米德湖水位走低；美方要求墨方在短缺年份削减取水并把节余存入美国水库，墨方要求以海水淡化与节水投资作为补偿。 | 美 interest +1；墨 trust -1 | EV-03.jpg | 水位线一降，条款就要重新写。 | 经济/自然冲击：把削减从假设变成数字 |
| EV-04 | 海水淡化与融资方案 | 2017-07-01 | us, mx | I3,I4 | S01 | 双方工作组就边境海水淡化项目与节水项目的融资结构交换方案：美方要水权与调度规则，墨方要项目落地与成本分担，留给纪要去锁定。 | 双方 interest +1 | EV-04.jpg | 海水淡化的账本，比咸水还难算。 | 交换成形：新水源换削减义务 |
| EV-05 | 纪要签署 | 2017-09-21 | us, mx | I1–I4 | S01 | 美墨签署 323 号纪要：延续 319 号纪要的框架，加入短缺削减、节余储水与海水淡化等安排，作为 1944 年水条约的补充。 | 双方 trust +2；image +1 | EV-05.jpg | 签完这一页，河水还是同一河水，规则换了。 | 把交换锁定为文本 |

> 注：EV-01–EV-05 的日期为谈判阶段推演（非一手记录逐日确认）；EV-04 的融资安排以 S01 最终文本为据，不代表 2017-07-01 有该会议记录。S01–S05 引文已于 2026-12-17 用页面图像/存档核读并回填。

## 7. 可玩性自检

- [x] 双方都有可交换项（削减 ↔ 储水；削减 ↔ 海水淡化投资）
- [x] 至少 2 个可行结局（签署新纪要 / 未续约回到 1944 年条约）
- [x] 多边至少 2 个摇摆席（不适用）
- [x] 2/3 门槛不是自动过 / 永远不过（双边）
- [x] 不是同一谈判换日期凑数
- [x] 至少 5 条事件素材，日期均在 event_window 内且不晚于 decision_point
- [x] 每条事件有 source_id，不是编造的「可能发生」
- [x] 事件至少覆盖 2 类不同作用（程序 / 联盟 / 国内约束 / 经济 / 舆情 / 第三方斡旋）——本案：国内约束、程序、经济
- [x] 每条事件配 1 张 2:1 对应插画；没有一图多用，插画清单已填

## 8. 风险与待确认 / 需协调事项

- **链接/来源更新（2026-12-17）**：S01/S03 用 `ibwc.azurewebsites.net` 镜像；S02 用 GPO/govinfo 官方法定副本；S04 用镜像 Minutes Archive；S05 用 Wayback。**S03 原 URL 实为 2021 年环境用水联合报告，已更正为 2019-07-11 的《实施细节》联合报告**。
- **来源风险**：S01/S03 为扫描件，quote 已用页面图像核读并回填；S05 为新闻稿；EV-01–EV-05 日期为推演，非一手记录逐日确认。
- **事实风险/已核数字**：削减档位 5/7/12.5 万 acre-feet（S01 III.A）；墨西哥水储备上限 150 万 acre-feet（S01 V.E.16）；海水淡化项目仍为研究/待具体协议阶段（S01 IX.B）。
- **双方来源结构**：S01/S03 为双方共同文件；S02 为美国国务院文件；**S06 为墨西哥 CILA/SRE 新闻稿（墨西哥专员发言人）**。
- **待 A 决策**：是否接受该题；事件日期为推演，若 A 要求逐日史料，需删事件或另找会议记录。
- **插画**：5 张（EV-01–EV-05）**已生成并归档**，1200×600、2:1、≤500 KB，见 `illustrations/us-mexico-minute-323/插画清单.md`。
