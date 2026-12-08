# 没有 case.json 时，今天（12/08）做什么

> 现状：`D:\华为杯` 里没有 `project\cases`，也没有 `validate_cases.py`。
> 结论：**不等文件**。今天改做「零起点六方包」——文件到位后直接合并、跑 strict，不浪费一天。

---

## 1. 今天的替代任务（按依赖价值排序）

| 顺序 | 任务 | 产出 | 预计 | 为什么先做 |
|---|---|---|---|---|
| 1 | **六方 `case.json` 骨架草稿**（meta/parties/issues） | `sixparty-2005/case.json` 草稿 | 1.5h | 唯一能解锁 A/C 的东西；资料清单已给全 6 方 5 议题，不依赖旧文件 |
| 2 | **来源核验表**（S01–S12 逐条打开） | `sixparty-2005/sources.md` | 2h | 最长前置；URL 死一条，facts/timeline 全得改 |
| 3 | **纸面体检表**（用分工 §2 的数字先填） | 三案例缺口表 | 30min | 今天就能发群，不用等 strict |
| 4 | **六方结局 8 个草稿** | `endings` 数组 | 1h | 纯内容，condition 五键已定 |
| 5 | **六方 briefing 背景 + 时间线** | `briefing.md` 前半 | 1h | 背景 300–500 字、时间线 8 条，资料清单已有 |
| 6 | **coach_notes 扩到 10 条**（六方 5 议题 ×2） | notes 数组 | 1.5h | 已有 2 条示范，照颗粒度批量写 |

> 通用事件池 8 张、3 个议题名已经完成，今天不用再动。

---

## 2. 纸面体检表（先填，A 级条数待核）

| 案例 | parties | issues | sources（A 级） | facts | timeline | events | endings | notes | 12/09 前补 |
|---|---|---|---|---|---|---|---|---|---|
| sixparty-2005 | 6 | 5 | 12（待核） | 6 | 6 | 6→8 | 8 | 5→10+ | facts 8–10；events +2；notes +5；暗线 |
| chip-2025 | 2 | 4 | 17（待核） | 9 | 10 | 10 | 6 | 4→8+ | notes +4；epilogue；材料卡 3–5 |
| us-france-dst-2021 | 2 | 5 | 10（待核） | 7 | 8 | 7→8 | 6 | 4→10+ | events +1；notes +6（含 I2）；epilogue |

A 级条数等拿到项目后跑一条命令填：

```powershell
python -c "import json,glob,os; [print(os.path.basename(os.path.dirname(p)), 'A', sum(1 for s in d.get('sources',[]) if s.get('confidence')=='A')) for p in glob.glob('project/cases/*/case.json') for d in [json.load(open(p,encoding='utf-8'))]]"
```

---

## 3. 零起点骨架提示词（P10）

```text
你是「Diplomat」六方会谈案例包的内容编辑。只输出一个 JSON 对象，不要解释、不要围栏。

任务：生成 sixparty-2005 的骨架，只包含 meta / background / assumptions / parties / issues 五块；
不要生成 sources / facts / timeline / events / endings / coach_notes（后面单独做）。

设定：
- 时间切片：2005-09-19 第四轮共同声明签署前夜
- 6 方：中国（主席国，parties[0]）、美国、朝鲜、韩国、日本、俄罗斯
- party_id 用 cn/us/kp/kr/jp/ru
- 5 个议题，直接采用下面给定选项，不要自创：
  I1 弃核范围与时限：O1 全面弃核 / O2 冻结+分阶段 / O3 先冻结核计划 / O4 保留和平利用
  I2 安全保障形式：O1 书面安全保证 / O2 多边安全框架 / O3 和平协定 / O4 关系正常化
  I3 能源与经济援助：numeric，0–100 万吨/年，step 10，initial 0
  I4 核查与履约：O1 IAEA 核查 / O2 六方联合核查 / O3 行动对行动 / O4 无核查
  I5 退出与重返：O1 自愿退出 / O2 暂停 / O3 有条件重返 / O4 制裁恢复

约束：
- 每方 goals 覆盖全部 5 个 issue，weight 之和 = 1.0（容差 0.001）
- 每方 hard redline ≤2 条；soft redline 写 hard:false
- batna.utility 取 0–100，必须低于该方目标效用
- 每方 private 必须含 win_condition（一句话，只进机密页）
- 每个 issue 必须有 initial；I1/I2/I4/I5 的 initial 填选项 id，I3 填 0
- 中国排 parties[0]，role_label 写「我方」；其他方 role_label 写「对方」或具体席位
- 不确定的底线/权重不要编成事实，在 assumptions 里写一条说明「权重与红线为教学推演设定」
- background 300–500 字，只讲局面不讲立场

输出字段名逐字使用，不得自创（不要出现 desired / constraint / id / categorical / 数字 seats）：

meta{case_id,title,type:"historical"|"open",timeframe:"YYYY-MM-DD 至 YYYY-MM-DD",decision_point,max_rounds,seats:[{party_id,label,player_selectable}],vote_rule:{mode:"unanimity"|"majority"|"consensus_minus_one",threshold,veto:[]},decision_nodes:[{round,label,options}]}
background
assumptions[{assumption_id,text,reason,affects:[issue_id]}]
parties[{party_id,name,role_label,public{institution,position,style,public_constraints,key_quotes[]},private{goals:[{issue_id,target,weight,direction}],redlines:[{issue_id,op,value,hard,reason}],batna:{utility,description,basis},hidden_task,priority_ranking,win_condition}}]
issues[{issue_id,name,type:"enumerated"|"numeric",unit,options:[{option_id,label,order}]|range:{min,max,step},initial,description}]

额外硬性要求：
- 每个 enumerated issue 必须有一个「现状」选项（label 里带「现状」），initial 取这个选项；不要用未来方案冒充现状。
- numeric 的 initial 必须落在 range 内并与 step 对齐。
- public.position 120–180 字；没有可引用的原文时 key_quotes 写 []，不要编。
```

---

## 4. 来源核验表（今天逐条打开）

> 自动抓取被官网挡了（mofa.go.jp / state.gov 对脚本返回 403），**必须浏览器人工打开**，这也是为什么 quote 只能人工摘。

| ID | 资料 | 状态 | 要摘的原文（≤100 字） |
|---|---|---|---|
| S01 | 第四轮共同声明（日本外务省） | 待核 | 「承诺对承诺、行动对行动」那段 |
| S02 | 同上（美国国务院版） | 待核 | 英文原文核对措辞 |
| S03 | 起步行动（中国外交部） | 待核 | 60 天起步、五个工作组 |
| S04 | 第二阶段行动（美国国务院） | 待核 | 去功能化、完整申报 |
| S05 | 第一轮主席声明 | 待补 | — |
| S06 | 第二轮主席声明 | 待补 | — |
| S07 | 第三轮主席声明 | 待补 | — |
| S08 | 第五轮第一阶段主席声明 | 待补 | — |
| S09 | 安理会 1718 号决议 | 待核 | 制裁条款、投票 |
| S10 | 安理会 1874 号决议 | 待核 | 制裁升级、核查 |
| S11 | 澳门汇业银行认定 | 待补 | — |
| S12 | 朝鲜退出声明 | 待补 | — |

核验标准：**能打开 + 能摘到原句 + 发布方对得上**，三条缺一就降级为 C 或写「待补」，不要标 A。

---

## 5. 文件到位后的合并步骤（10 分钟）

1. 备份：`Copy-Item project\cases -Recurse project\cases.bak -Force`
2. 把今天的骨架和 sources/facts/timeline 合并进 `sixparty-2005/case.json`（只替换对应数组，不动别人的字段）。
3. 语法：`python -m json.tool project\cases\sixparty-2005\case.json > $null`
4. 校验：`python project\tools\validate_cases.py --strict`
5. 报错逐条改，改完再跑，直到 0。

---

## 6. 今天结束时的交付（发群）

- 纸面体检表（A 级条数标「待核」）
- 3 个议题名（已定稿）
- 通用事件池 8 张（已校验）
- 六方 `case.json` 骨架草稿（meta/parties/issues）
- 来源核验表（哪些通了、哪些待补）
- 2 条 coach_notes 示范 + 六方 10 条草稿

> 只要骨架和来源表出来，明天文件一到就能直接进 strict，不会因为「等文件」浪费今天。
