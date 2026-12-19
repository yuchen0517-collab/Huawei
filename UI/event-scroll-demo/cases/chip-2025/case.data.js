/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */
(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})["chip-2025"] = {
  "meta": {
    "case_id": "chip-2025",
    "title": "2025·稀土出口管制之后：芯片许可与关键矿产的交换",
    "type": "historical",
    "case_type_label": "史料局·推演",
    "timeframe": "2022-10 至 2026-12",
    "decision_point": "2025-10-09 中国稀土出口管制之后",
    "max_rounds": 10,
    "relationships_initial": {
      "cn": {
        "us": 25
      },
      "us": {
        "cn": 20
      }
    },
    "seats": [
      {
        "party_id": "cn",
        "label": "中国（商务部/工信部）",
        "player_selectable": true
      },
      {
        "party_id": "us",
        "label": "美国（BIS/商务部）",
        "player_selectable": true
      }
    ],
    "vote_rule": {
      "mode": "unanimity",
      "threshold": 1,
      "veto": []
    },
    "decision_nodes": [
      {
        "round": 3,
        "label": "先谈芯片许可还是先谈矿产",
        "options": [
          "先芯片",
          "先矿产",
          "同步"
        ]
      },
      {
        "round": 6,
        "label": "是否接受第三方核查",
        "options": [
          "接受",
          "拒绝",
          "有限接受"
        ]
      },
      {
        "round": 9,
        "label": "是否把退出条款写进协议",
        "options": [
          "写入",
          "不写",
          "附件"
        ]
      }
    ],
    "briefing_source_ids": [
      "S-BIS22",
      "S-MOF23",
      "S-MOF24",
      "S61",
      "S-WP21"
    ]
  },
  "background": "两国就先进计算芯片的出口许可条件长期僵持。2022年10月，美方以国家安全为由把先进计算芯片与制造设备纳入管制，对华出口改为逐案许可；2023年起荷兰、日本跟进设备许可，中方则以镓、锗出口管制反制。2024年12月，美方再收紧半导体清单，中方禁止镓、锗、锑对美出口。2025年，H20 等型号被要求逐案申请，英伟达计提巨额减值，审批时限成为企业最关心的变量；中方则以稀土与关键矿产许可作为对等筹码。双方都表示愿意谈，但不接受先单方面让步。本轮为封闭式双边磋商，议题限定在算力门槛、审批时限、第三国再出口、关键矿产与退出救济五项；2025年10月中国进一步收紧稀土管制后，双方在日内瓦闭门磋商，谈判过程为推演。",
  "assumptions": [
    {
      "assumption_id": "A1",
      "text": "假定中方国产替代可在两年内部分补足中端算力，使其谈不成时不至于完全被动。",
      "reason": "否则中方 BATNA 过低，会谈在任何报价下都只能接受，失去训练意义。",
      "affects": [
        "I1"
      ]
    },
    {
      "assumption_id": "A2",
      "text": "假定美方在关键矿产议题上的可接受下限为「民用快速通道 + 终端用途承诺」，即选项 O2。",
      "reason": "现实中美方公开坚持第三方核查（O3），本场景为制造可成交区间而下调其底线，属教学假设。",
      "affects": [
        "I4"
      ]
    },
    {
      "assumption_id": "A3",
      "text": "本场景为双边简化，只保留中美两个主体，第三方盟友与多边机制的立场不予建模。",
      "reason": "本轮范围冻结为双边谈判，多边重构不在范围内。",
      "affects": [
        "I3",
        "I4"
      ]
    },
    {
      "assumption_id": "A4",
      "text": "I1 门槛现状值 800 TFLOPS 为教学设定：BIS 2022/2023 规则以「总性能 + 性能密度」双阈值管制，未直接给出单一 TFLOPS 门槛，本局折算为可报价的数值区间。",
      "reason": "谈判需要一个可加价的连续变量，史料只给参数口径而非单一数字。",
      "affects": [
        "I1"
      ]
    },
    {
      "assumption_id": "A5",
      "text": "I2 现状值 90 天为教学设定：BIS 逐案许可不公布统一时限，仅 NAC 通知有 25 天决定程序；本局把「无时限」折算为 90 天的可报价基准。",
      "reason": "谈判需要一个可压缩的连续变量，史料只有局部时限（25 天）而无整体时限。",
      "affects": [
        "I2"
      ]
    },
    {
      "assumption_id": "A6",
      "text": "meta.relationships_initial 为按 2025 年 10 月稀土管制升级后史实关系设定的教学估值：多年出口管制与反制的螺旋使中美互处冷淡区间（美方担忧军民两用流向，值更低；中方视谈判为对冲手段，值略高）。",
      "reason": "无公开权威来源给出成对信任刻度，数值只保证方向与相对排序符合史实，不代表可核查数据。",
      "affects": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ]
    }
  ],
  "parties": [
    {
      "party_id": "cn",
      "name": "中方（商务部·工信部）",
      "role_label": "我方",
      "public": {
        "institution": "中方（商务部·工信部）",
        "position": "反对泛化国家安全概念与滥用出口管制，认为单边限制只会加速国产替代；主张把可获许可的算力门槛从 800 提高到 1200 以上，把逐案审批改为有上限的时限条款、超期视为许可；关键矿产维持现行许可制度，不接受第三方核查，但可对民用终端开 30 天快速通道。",
        "position_highlights": [
          "反对泛化国家安全概念与滥用出口管制",
          "把可获许可的算力门槛从 800 提高到 1200 以上",
          "把逐案审批改为有上限的时限条款、超期视为许可",
          "关键矿产维持现行许可制度，不接受第三方核查"
        ],
        "style": "以原则定框，用程序换空间，先立规则再谈具体数字",
        "public_constraints": [
          "产业侧不接受门槛低于 800 TFLOPS",
          "不接受第三方核查进入矿产许可",
          "稀土配额须与国内产业政策一致"
        ],
        "key_quotes": []
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": 1500,
            "weight": 0.36,
            "direction": "higher_better"
          },
          {
            "issue_id": "I3",
            "target": "O2",
            "weight": 0.14,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O1",
            "weight": 0.22,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O1",
            "weight": 0.18,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": 60,
            "weight": 0.1,
            "direction": "lower_better"
          }
        ],
        "redlines": [
          {
            "issue_id": "I1",
            "op": "min",
            "value": 800,
            "hard": true,
            "reason": "不得低于现行 800 TFLOPS 的可获许可线，否则产业侧无法交代"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": true,
            "reason": "不接受第三方核查（O3）与取消出口许可（O4）"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受一律事前许可及转口禁令"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "退出安排优先内部整改或协商延期，不接受直接单方退出"
          }
        ],
        "batna": {
          "utility": 40,
          "description": "维持现状并加速国产替代：先进算力短期缺口扩大，但关键矿产杠杆仍在自己手上。",
          "basis": "假设 A1；公开事实 CN-11 显示国内智算规模仍在快速增长"
        },
        "hidden_task": "把第三国转口条款的讨论拖到关键矿产安排之后，用矿产让步换许可门槛",
        "priority_ranking": [
          "I1",
          "I4",
          "I5",
          "I2",
          "I3"
        ],
        "win_condition": "守住算力门槛不低于 800，用关键矿产换许可空间。"
      }
    },
    {
      "party_id": "us",
      "name": "美方（商务部 BIS）",
      "role_label": "对方",
      "public": {
        "institution": "美方（商务部 BIS）",
        "position": "以国家安全为由管制先进计算半导体，防止先进算力经第三国转口规避管制；要求中方在关键矿产上接受第三方核查与终端用途承诺，才考虑上调算力门槛；不接受把审批时限写成自动许可，认为许可裁量必须保留，并要求盟友协同跟进，许可节奏与盟友的执法行动挂钩。",
        "position_highlights": [
          "以国家安全为由管制先进计算半导体",
          "防止先进算力经第三国转口规避管制",
          "要求中方在关键矿产上接受第三方核查与终端用途承诺",
          "不接受把审批时限写成自动许可"
        ],
        "style": "先设标准再谈细节，用许可节奏与盟友协同施压",
        "public_constraints": [
          "国会两党要求保留对华芯片管制",
          "不接受自动许可条款",
          "盟友协同是公开承诺"
        ],
        "key_quotes": []
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": 800,
            "weight": 0.22,
            "direction": "lower_better"
          },
          {
            "issue_id": "I3",
            "target": "O3",
            "weight": 0.27,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O3",
            "weight": 0.22,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O4",
            "weight": 0.19,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": 120,
            "weight": 0.1,
            "direction": "higher_better"
          }
        ],
        "redlines": [
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O2",
              "O3",
              "O4"
            ],
            "hard": true,
            "reason": "不接受仅凭终端用户声明的转口安排（O1）"
          },
          {
            "issue_id": "I1",
            "op": "max",
            "value": 1500,
            "hard": false,
            "reason": "门槛高于 1500 将使管制失去实质意义"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O2",
              "O3",
              "O4"
            ],
            "hard": false,
            "reason": "希望有可核查安排，但快速通道加用途承诺（O2）可接受"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O2",
              "O3",
              "O4"
            ],
            "hard": false,
            "reason": "保留仲裁与退出权，不接受仅内部整改"
          }
        ],
        "batna": {
          "utility": 35,
          "description": "维持现管制且不达成交换：关键矿产供应继续面临逐案审批的不确定性。",
          "basis": "公开事实 US-09：VEU 授权已撤销，对华出口须逐案许可"
        },
        "hidden_task": "把稀土议题与芯片许可解耦，避免形成对等交换的先例",
        "priority_ranking": [
          "I3",
          "I4",
          "I1",
          "I5",
          "I2"
        ],
        "win_condition": "维持管制效力，避免形成对等交换先例。"
      }
    }
  ],
  "issues": [
    {
      "issue_id": "I1",
      "name": "芯片算力门槛",
      "type": "numeric",
      "unit": "TFLOPS(FP16)",
      "range": {
        "min": 100,
        "max": 5000,
        "step": 100
      },
      "options": [],
      "description": "低于该门槛的芯片可获出口许可。数值越高，中方能拿到的芯片越强；美方希望压低以维持管制效力。现状 800 TFLOPS，区间 100–5000、步长 100，是可逐档加价的连续变量。",
      "initial": 800
    },
    {
      "issue_id": "I2",
      "name": "许可审批时限",
      "type": "numeric",
      "unit": "天",
      "range": {
        "min": 30,
        "max": 180,
        "step": 30
      },
      "initial": 90,
      "description": "现状是逐案许可、没有统一时限，本局按 90 天计。中方要求把审批时限写进协议并设上限，美方希望保留逐案裁量；争议点在于「时限」是硬约束还是目标值，以及超期是否自动视为许可。"
    },
    {
      "issue_id": "I3",
      "name": "第三国再出口限制",
      "type": "enumerated",
      "unit": "",
      "range": null,
      "options": [
        {
          "option_id": "O1",
          "label": "仅需终端用户声明",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "仅对实体清单对象要求许可",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "第三国再出口一律事前许可",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "禁止经第三国转口",
          "order": 4
        }
      ],
      "description": "现状是第三国再出口一律事前许可（O3），美方以「经第三国转口」为主要漏洞；中方主张只对实体清单对象要求许可（O2），并愿意接受清单公示作为交换。争议点在于许可覆盖面与核查成本。",
      "initial": "O3"
    },
    {
      "issue_id": "I4",
      "name": "关键矿产出口安排",
      "type": "enumerated",
      "unit": "",
      "range": null,
      "options": [
        {
          "option_id": "O1",
          "label": "维持现行出口许可制度",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "对民用终端设 30 天快速通道",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "设年度配额并接受第三方核查",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "取消出口许可",
          "order": 4
        }
      ],
      "description": "现状是维持现行出口许可制度（O1），中方按矿种逐案审批；美方要求对民用终端设 30 天快速通道（O2），中方则希望以此换芯片门槛上调。争议点在于「快」的边界与终端核查。",
      "initial": "O1"
    },
    {
      "issue_id": "I5",
      "name": "协议退出与救济安排",
      "type": "enumerated",
      "unit": "",
      "range": null,
      "options": [
        {
          "option_id": "O1",
          "label": "违约方限期整改并补偿损失",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "双方协商延长履约期",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "提交第三方仲裁",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "单方暂停履行并退出协议",
          "order": 4
        }
      ],
      "description": "现状是双方协商延长履约期（O2），没有强制救济。美方倾向程序化仲裁（O3），中方要防止退出被滥用；争议在于谁先触发救济、退出后的补偿怎么算，以及仲裁地与裁决是否公开。",
      "initial": "O2"
    }
  ],
  "sources": [
    {
      "source_id": "S01",
      "name": "人民日报（外交部发言人林剑）",
      "issuer": "人民日报（外交部发言人林剑）",
      "doc_no": "",
      "url": "http://paper.people.com.cn/zgnyb/pc/content/202412/09/content_30046238.html",
      "published_at": "2024-12-03",
      "confidence": "A",
      "quote": "中方一贯坚决反对美方泛化国家安全概念、滥用出口管制措施，对中国进行恶意封锁和打压。",
      "locator": "",
      "status": "verified"
    },
    {
      "source_id": "S02",
      "name": "商务部公告2025第61号（对境外相关稀土物项实施出口管制）",
      "issuer": "商务部",
      "doc_no": "商务部公告2025年第61号",
      "url": "https://www.mofcom.gov.cn/zfxxgk/gkml/art/2025/art_439da9350b8d439cba2b9f0ed57a1de6.html",
      "published_at": "2025-10-09",
      "confidence": "A",
      "quote": "四、最终用途为研发、生产14纳米及以下逻辑芯片或者256层及以上存储芯片，以及制造上述制程半导体的生产设备、测试设备和材料，或者研发具有潜在军事用途的人工智能的出口申请，逐案审批。",
      "locator": "第四条",
      "status": "verified"
    },
    {
      "source_id": "S03",
      "name": "商务部",
      "issuer": "商务部",
      "doc_no": "",
      "url": "https://www.mofcom.gov.cn/zcfb/blgg/gg/2025/art/2025/art_135b05aa9ee34123a210e392797e1e54.html",
      "published_at": "2025-09-13",
      "confidence": "A",
      "quote": "商务部决定自2025年9月13日起就美国被调查措施启动反歧视调查。",
      "locator": "",
      "status": "verified"
    },
    {
      "source_id": "S04",
      "name": "工信部/国新办",
      "issuer": "工信部/国新办",
      "doc_no": "",
      "url": "https://www.gov.cn/lianbo/202607/content_7076114.htm",
      "published_at": "2026-06-30",
      "confidence": "A",
      "quote": "截至6月底，智能算力规模达2185EFLOPS（FP16），同比增长177%",
      "locator": "",
      "status": "verified"
    },
    {
      "source_id": "S05",
      "name": "美国商务部工业和安全局 BIS",
      "issuer": "美国商务部工业和安全局 BIS",
      "doc_no": "",
      "url": "https://www.bis.gov/press-release/commerce-strengthens-restrictions-advanced-computing-semiconductors-semiconductor-manufacturing-equipment",
      "published_at": "2023-10-17",
      "confidence": "A",
      "quote": "the U.S. government will determine within 25 days whether the transaction may proceed",
      "locator": "",
      "status": "verified"
    },
    {
      "source_id": "S06",
      "name": "美国商务部工业和安全局 BIS",
      "issuer": "美国商务部工业和安全局 BIS",
      "doc_no": "",
      "url": "https://www.bis.gov/press-release/department-commerce-announces-recission-biden-era-artificial-intelligence-diffusion-rule-strengthens-chip",
      "published_at": "2025-05-13",
      "confidence": "A",
      "quote": "announced a rescission of the Biden Administration's AI Diffusion Rule",
      "locator": "",
      "status": "verified"
    },
    {
      "source_id": "S07",
      "name": "美国商务部工业和安全局 BIS",
      "issuer": "美国商务部工业和安全局 BIS",
      "doc_no": "",
      "url": "https://www.bis.gov/press-release/department-commerce-revises-license-review-policy-semiconductors-exported-china",
      "published_at": "2026-01-15",
      "confidence": "A",
      "quote": "BIS will now review export license applications for the Nvidia H200, AMD MI325X",
      "locator": "",
      "status": "verified"
    },
    {
      "source_id": "S08",
      "name": "美国商务部 BIS",
      "issuer": "美国商务部 BIS",
      "doc_no": "",
      "url": "https://www.govinfo.gov/content/pkg/FR-2025-09-02/html/2025-16735.htm",
      "published_at": "2025-09-02",
      "confidence": "A",
      "quote": "by removing Intel Semiconductor (Dalian) Ltd; Samsung China Semiconductor Co. Ltd",
      "locator": "",
      "status": "verified"
    },
    {
      "source_id": "S61",
      "name": "商务部公告2025第61号：对境外相关稀土物项实施出口管制",
      "issuer": "商务部",
      "doc_no": "公告2025年第61号",
      "url": "http://www.mofcom.gov.cn/zcfb/blgg/gg/2025/art/2025/art_e2587592fd774f23a62925ee51641071.html",
      "published_at": "2025-10-09",
      "confidence": "A",
      "quote": "对境外相关稀土物项实施出口管制",
      "locator": "全文",
      "status": "verified"
    },
    {
      "source_id": "S-BIS22",
      "name": "BIS 先进计算与半导体制造出口管制规则（87 FR 62186）",
      "issuer": "BIS / Federal Register",
      "doc_no": "2022-21658",
      "url": "https://www.govinfo.gov/content/pkg/FR-2022-10-13/html/2022-21658.htm",
      "published_at": "2022-10-13",
      "confidence": "A",
      "quote": "implement necessary controls on advanced computing integrated circuits (ICs)",
      "locator": "SUMMARY",
      "status": "verified"
    },
    {
      "source_id": "S-MOF23",
      "name": "商务部/海关总署2023年第23号公告（镓、锗）",
      "issuer": "商务部",
      "doc_no": "公告2023年第23号",
      "url": "https://www.mofcom.gov.cn/zwgk/zcfb/art/2023/art_ee1756db75754420b820d34d4fd3d2d3.html",
      "published_at": "2023-07-03",
      "confidence": "A",
      "quote": "根据《中华人民共和国出口管制法》《中华人民共和国对外贸易法》《中华人民共和国海关法》有关规定，为维护国家安全和利益，经国务院批准，决定对镓、锗相关物项实施出口管制。",
      "locator": "公告正文首段",
      "status": "verified"
    },
    {
      "source_id": "S-BIS24",
      "name": "BIS 2024 半导体管制修订（89 FR 96790）",
      "issuer": "BIS / Federal Register",
      "doc_no": "2024-28270",
      "url": "https://www.govinfo.gov/content/pkg/FR-2024-12-05/html/2024-28270.htm",
      "published_at": "2024-12-02",
      "confidence": "A",
      "quote": "changes to the Export Administration Regulations (EAR) controls for certain advanced computing items",
      "locator": "SUMMARY",
      "status": "verified"
    },
    {
      "source_id": "S-MOF24",
      "name": "商务部2024年第46号公告（对美两用物项）",
      "issuer": "商务部",
      "doc_no": "公告2024年第46号",
      "url": "http://www.mofcom.gov.cn/zcfb/blgg/gg/2024/art/2024/art_1f22e2926a1d49b88d6b329549afcbdc.html",
      "published_at": "2024-12-03",
      "confidence": "A",
      "quote": "二、原则上不予许可镓、锗、锑、超硬材料相关两用物项对美国出口；对石墨两用物项对美国出口，实施更严格的最终用户和最终用途审查。",
      "locator": "第二条",
      "status": "verified"
    },
    {
      "source_id": "S-WP21",
      "name": "中国的出口管制（白皮书英文版）",
      "issuer": "国务院新闻办",
      "doc_no": "",
      "url": "https://english.www.gov.cn/archive/whitepaper/202112/29/content_WS61cc01b8c6d09c94e48a2df0.html",
      "published_at": "2021-12-29",
      "confidence": "A",
      "quote": "build an export control system that is commensurate with its international standing",
      "locator": "Preamble/II. China's Basic Position on Export Controls",
      "status": "verified"
    },
    {
      "source_id": "S-GVA25",
      "name": "中美日内瓦经贸会谈联合声明（新华网）",
      "issuer": "USTR/商务部",
      "doc_no": "",
      "url": "https://english.news.cn/20250512/3bfe051fddb1495abced83014ba39298/c.html",
      "published_at": "2025-05-12",
      "confidence": "B",
      "quote": "suspending 24 percentage points of that rate for an initial period of 90 days",
      "locator": "待补",
      "status": "verified"
    },
    {
      "source_id": "S-SIA22",
      "name": "SIA Statement on New Export Controls",
      "issuer": "Semiconductor Industry Association",
      "doc_no": "",
      "url": "https://www.semiconductors.org/sia-statement-on-new-export-controls/",
      "published_at": "2022-10",
      "confidence": "B",
      "quote": "The Semiconductor Industry Association (SIA) today released the following statement",
      "locator": "声明首段",
      "status": "verified"
    },
    {
      "source_id": "S-CSIA22",
      "name": "中国半导体行业协会声明（CSIA 官网）",
      "issuer": "中国半导体行业协会",
      "doc_no": "",
      "url": "https://web.csia.net.cn/newsinfo/4464385.html",
      "published_at": "2022-10",
      "confidence": "A",
      "quote": "中国半导体行业协会（CSIA）反对美国商务部用如此武断的方式为国际贸易带来干扰。我们非常担心美方将国家安全用于歧视性贸易政策",
      "locator": "声明第二段（官网正文为图片 37958248.jpg，人工转录；导语「2022年10月7日…」为页面文字）",
      "status": "verified"
    }
  ],
  "facts": [
    {
      "fact_id": "CN-02",
      "text": "中方坚决反对美方泛化国家安全概念、滥用出口管制，将采取坚决措施维护中国企业正当合法权益",
      "type": "立场",
      "source_id": "S01",
      "quote": "中方一贯坚决反对美方泛化国家安全概念、滥用出口管制措施，对中国进行恶意封锁和打压。",
      "applies_to": [
        "I1"
      ],
      "usable_by": "cn"
    },
    {
      "fact_id": "CN-06",
      "text": "商务部就美国对华集成电路措施发起反歧视立案调查（公告2025年第50号）",
      "type": "行动",
      "source_id": "S03",
      "quote": "商务部决定自2025年9月13日起就美国被调查措施启动反歧视调查。",
      "applies_to": [
        "I1"
      ],
      "usable_by": "cn"
    },
    {
      "fact_id": "CN-11",
      "text": "截至2026年6月底，中国智能算力规模达2185 EFLOPS（FP16），同比增长177%",
      "type": "数字",
      "source_id": "S04",
      "quote": "截至6月底，智能算力规模达2185EFLOPS（FP16），同比增长177%",
      "applies_to": [
        "I1"
      ],
      "usable_by": "cn"
    },
    {
      "fact_id": "US-01",
      "text": "BIS以保护国家安全为由管制先进计算半导体，聚焦「军事用途」及中国「军民融合」威胁",
      "type": "立场",
      "source_id": "S05",
      "quote": "the threats to our national security posed by the PRC Government's military-civil fusion strategy",
      "applies_to": [
        "I1"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "US-04",
      "text": "BIS 撤销拜登时期《AI 扩散规则》，同时加强对全球芯片出口的管制。",
      "type": "行动",
      "source_id": "S06",
      "quote": "announced a rescission of the Biden Administration's AI Diffusion Rule, while rolling out additional steps to strengthen export controls on semiconductors worldwide",
      "applies_to": [
        "I3"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "US-05",
      "text": "BIS修订对华芯片许可政策，将英伟达H200等从「推定拒绝」改为满足安全条件的逐案审查",
      "type": "行动",
      "source_id": "S07",
      "quote": "BIS will now review export license applications for the Nvidia H200, AMD MI325X, and similar chips on a case-by-case basis",
      "applies_to": [
        "I1"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "US-09",
      "text": "BIS撤销三星中国、SK海力士中国、英特尔大连的VEU授权，对华出口须逐案许可",
      "type": "行动",
      "source_id": "S08",
      "quote": "by removing Intel Semiconductor (Dalian) Ltd; Samsung China Semiconductor Co. Ltd; and SK hynix Semiconductor (China) Ltd",
      "applies_to": [
        "I3"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "CN-61",
      "text": "商务部2025年第61号公告对境外相关稀土物项实施出口管制，14nm及以下逻辑芯片相关申请逐案审批。",
      "type": "行动",
      "source_id": "S61",
      "quote": "最终用途为研发、生产14纳米及以下逻辑芯片或者256层及以上存储芯片，以及制造上述制程半导体的生产设备、测试设备和材料，或者研发具有潜在军事用途的人工智能的出口申请，逐案审批。",
      "applies_to": [
        "I4"
      ],
      "usable_by": "cn"
    },
    {
      "fact_id": "CN-23",
      "text": "商务部 2023 年第 23 号公告对镓、锗相关物项实施出口管制，2023-08-01 生效。",
      "type": "行动",
      "source_id": "S-MOF23",
      "quote": "经国务院批准，决定对镓、锗相关物项实施出口管制",
      "applies_to": [
        "I4"
      ],
      "usable_by": "cn"
    },
    {
      "fact_id": "ALL-01",
      "text": "中美 2025-05-12 联合声明同意暂停 24 个百分点关税 90 天，并建立经贸磋商机制。",
      "type": "行动",
      "source_id": "S-GVA25",
      "quote": "suspending 24 percentage points of that rate for an initial period of 90 days",
      "applies_to": [
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-02",
      "text": "联合声明规定磋商可在中国、美国或经双方同意的第三国轮流举行。",
      "type": "引用",
      "source_id": "S-GVA25",
      "quote": "These discussions may be conducted alternately in China and the United States, or a third country upon agreement of the Parties",
      "applies_to": [
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-03",
      "text": "BIS 对「通知式先进计算」许可例外，须在 25 天内决定可否凭例外出口。",
      "type": "行动",
      "source_id": "S05",
      "applies_to": [
        "I2"
      ],
      "usable_by": "all",
      "quote": "the U.S. government will determine within 25 days whether the transaction may proceed under the license exception or instead require a license"
    },
    {
      "fact_id": "US-10",
      "text": "BIS 对 H200、MI325X 等改为逐案审查，未设统一审批时限。",
      "type": "行动",
      "source_id": "S07",
      "applies_to": [
        "I2"
      ],
      "usable_by": "us",
      "quote": "BIS will now review export license applications for the Nvidia H200, AMD MI325X, and similar chips on a case-by-case basis provided certain security requirements are met."
    }
  ],
  "timeline": [
    {
      "date": "2022-10-07",
      "event": "美国 BIS 对先进计算与半导体制造实施出口管制",
      "source_id": "S-BIS22"
    },
    {
      "date": "2023-07-03",
      "event": "中国对镓、锗实施出口管制",
      "source_id": "S-MOF23"
    },
    {
      "date": "2023-10-17",
      "event": "BIS 更新先进计算管制规则",
      "source_id": "S05"
    },
    {
      "date": "2024-12-02",
      "event": "BIS 新一轮半导体管制",
      "source_id": "S-BIS24"
    },
    {
      "date": "2024-12-03",
      "event": "中国禁止镓、锗、锑对美出口",
      "source_id": "S-MOF24"
    },
    {
      "date": "2025-05-13",
      "event": "BIS 撤销 AI 扩散规则、加强芯片管制",
      "source_id": "S06"
    },
    {
      "date": "2025-10-09",
      "event": "中国对境外稀土物项实施出口管制",
      "source_id": "S02"
    },
    {
      "date": "2026-01-15",
      "event": "BIS 修订 H200 等对华许可政策",
      "source_id": "S07"
    }
  ],
  "events": [
    {
      "event_id": "C01",
      "title": "先进芯片管制升级",
      "date": "2022-10-07",
      "actors": [
        "cn",
        "us"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S01",
      "effects": {
        "cn": {
          "interest": -5,
          "trust": -2
        },
        "us": {
          "interest": 2,
          "image": -2,
          "trust": -2
        }
      },
      "text": "美国商务部把先进计算芯片与半导体制造设备纳入新管制，对华出口改为逐案许可，全球供应链被迫重排，台积电与三星同步评估对华发货。",
      "flavor": "一份管制清单，既可能是安全屏障，也可能是谈判桌上最昂贵的墙。"
    },
    {
      "event_id": "C03",
      "title": "荷兰光刻机许可收紧",
      "date": "2023-06-30",
      "actors": [
        "cn",
        "us"
      ],
      "issue_ids": [
        "I1",
        "I3"
      ],
      "source_id": "S01",
      "effects": {
        "cn": {
          "interest": -4,
          "trust": -1
        },
        "us": {
          "interest": 1,
          "image": -1
        }
      },
      "text": "荷兰把部分先进光刻设备纳入出口许可，ASML 对华交付周期拉长到一年以上，欧洲设备链被卷入管制，日方随后跟进同类许可，管制链条继续外溢。",
      "flavor": "最精密的机器，往往也最容易被政治按住开关。"
    },
    {
      "event_id": "C02",
      "title": "镓锗出口反制",
      "date": "2023-07-03",
      "actors": [
        "cn",
        "us"
      ],
      "issue_ids": [
        "I4"
      ],
      "source_id": "S01",
      "effects": {
        "cn": {
          "interest": 2,
          "image": 2,
          "trust": -1
        },
        "us": {
          "interest": -3,
          "trust": -2
        }
      },
      "text": "中国对镓、锗相关物项实施出口管制，半导体材料供应收紧，欧美日买家紧急寻找替代来源，部分化合物半导体报价一周内翻倍，替代产能短期难补。",
      "flavor": "当材料变成筹码，每一张出口许可证都在重新标价。"
    },
    {
      "event_id": "C05",
      "title": "DeepSeek R1 冲击",
      "date": "2025-01-20",
      "actors": [
        "cn",
        "us"
      ],
      "issue_ids": [
        "I1"
      ],
      "source_id": "S01",
      "effects": {
        "cn": {
          "interest": 3,
          "image": 3,
          "trust": 1
        },
        "us": {
          "interest": -3,
          "image": -1,
          "trust": -2
        }
      },
      "text": "中国团队发布 R1 推理模型，以更低算力成本逼近前沿水平，市场开始重估算力壁垒与出口管制的效果，算力板块当日大幅波动，算力叙事被动摇。",
      "flavor": "如果算法能省下算力，那堵墙的价格就要重算。"
    },
    {
      "event_id": "C10",
      "title": "Stargate 5000 亿美元算力计划",
      "date": "2025-01-21",
      "actors": [
        "cn",
        "us"
      ],
      "issue_ids": [
        "I1"
      ],
      "source_id": "S01",
      "effects": {
        "cn": {
          "interest": -2,
          "trust": -1
        },
        "us": {
          "interest": 4,
          "image": 2,
          "trust": 1
        }
      },
      "text": "美国宣布 Stargate 计划，拟投入 5000 亿美元建设 AI 数据中心，首批选址落地德州，全球算力军备竞赛升温，电力与先进封装同时吃紧。",
      "flavor": "当算力被写成国家计划，谈判桌上的每一度电都开始有立场。"
    },
    {
      "event_id": "C07",
      "title": "新加坡芯片转运案",
      "date": "2025-03-15",
      "actors": [
        "cn",
        "us"
      ],
      "issue_ids": [
        "I3"
      ],
      "source_id": "S01",
      "effects": {
        "cn": {
          "interest": -2,
          "trust": -1
        },
        "us": {
          "image": 2,
          "trust": 1
        }
      },
      "text": "新加坡检方加控涉嫌经第三地转运英伟达芯片的嫌疑人，涉案货值数亿美元，转口贸易与最终用户审查成为焦点，东南亚转运通道收紧。",
      "flavor": "芯片绕了一圈，最后绕回的是执法清单。"
    },
    {
      "event_id": "C04",
      "title": "H20 许可与 55 亿美元减记",
      "date": "2025-04-15",
      "actors": [
        "cn",
        "us"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S01",
      "effects": {
        "cn": {
          "interest": -4,
          "trust": -1
        },
        "us": {
          "interest": 2,
          "image": -2,
          "trust": -2
        }
      },
      "text": "美国要求 H20 对华出口逐案许可，英伟达计提约 55 亿美元减值，AI 芯片交付被迫中止，中国云厂商转向国产替代与租赁算力。",
      "flavor": "账面上的减记，是会议室里最直白的一张战损表。"
    },
    {
      "event_id": "C06",
      "title": "AI 扩散规则撤销",
      "date": "2025-05-13",
      "actors": [
        "cn",
        "us"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S01",
      "effects": {
        "cn": {
          "interest": 2,
          "image": 1
        },
        "us": {
          "interest": 1,
          "image": -2,
          "trust": -2
        }
      },
      "text": "美国商务部撤销拜登时期的 AI 扩散框架，改为逐案审批，盟友与对手同时面对政策不确定性，中东与东南亚买家重新排队申请许可。",
      "flavor": "规则撤得太快，盟友不知道该跟谁对齐。"
    },
    {
      "event_id": "C09",
      "title": "联合国 AI 科学小组",
      "date": "2025-09-25",
      "actors": [
        "cn",
        "us"
      ],
      "issue_ids": [
        "I1"
      ],
      "source_id": "S01",
      "effects": {
        "cn": {
          "interest": 1,
          "image": 2,
          "trust": 2
        },
        "us": {
          "interest": 1,
          "image": 2,
          "trust": 2
        }
      },
      "text": "联合国大会通过设立 AI 科学小组与全球对话机制，发展中国家要求在治理议程中有平等席位，算力与数据跨境流动首次进入多边文本。",
      "flavor": "技术治理的桌子，终于要给更多人加椅子。"
    },
    {
      "event_id": "C08",
      "title": "昇腾 910C 量产",
      "date": "2026-01-15",
      "actors": [
        "cn",
        "us"
      ],
      "issue_ids": [
        "I1"
      ],
      "source_id": "S01",
      "effects": {
        "cn": {
          "interest": 3,
          "image": 2,
          "trust": 1
        },
        "us": {
          "interest": -2,
          "image": -1
        }
      },
      "text": "华为昇腾 910C 良率与产能爬坡，国产算力替代提速，训练集群交付周期缩短，海外供应链重新评估中国市场，多家云厂商开始小批量采购。",
      "flavor": "被卡住的那一环，正在变成新的谈判筹码。"
    }
  ],
  "endings": [
    {
      "ending_id": "E01",
      "title": "完整交换",
      "type": "full",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": ">=",
            "value": 1200
          },
          "I3": {
            "op": "in",
            "value": [
              "O2"
            ]
          },
          "I4": {
            "op": "in",
            "value": [
              "O2"
            ]
          },
          "I5": {
            "op": "in",
            "value": [
              "O2"
            ]
          }
        },
        "signatories_min": 2
      },
      "summary": "芯片许可与关键矿产一揽子交换。",
      "epilogue": "复盘：门槛抬到 1200 TFLOPS，第三国转口退回实体清单许可，民用矿产走 30 天快速通道，退出争议按协商延期处理——四条同时落笔，协议才有执行力。现实中 2022-10-07 的 BIS 规则与 2023 年起的镓锗、稀土许可构成这场交换的全部分量；本局是推演，不宣称曾签署这样一份文本。",
      "unlock_hint": "在四条议题上同时找到交换点。",
      "rarity": "common"
    },
    {
      "ending_id": "E02",
      "title": "部分协议",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ]
      },
      "summary": "只谈成芯片许可，矿产搁置。",
      "epilogue": "只把芯片许可写进文本、矿产留到下一轮，是最省政治成本的走法：双方都能向国内交代「先解决最急的」。代价是矿产这张牌继续悬在桌上，下一轮的门槛只会更高。2025 年日内瓦磋商与 10 月稀土新规说明，分拆谈判在现实里确实反复出现。",
      "unlock_hint": "只关闭部分议题。",
      "rarity": "common"
    },
    {
      "ending_id": "E03",
      "title": "管制维持",
      "type": "deadlock",
      "condition": {
        "terminal": [
          "DEADLOCK"
        ],
        "clauses": {
          "I1": {
            "op": "<=",
            "value": 800
          }
        }
      },
      "summary": "美方不让，门槛停在 800。",
      "epilogue": "门槛停在 800，等于承认本轮不谈。美方保住了「不放松」的姿态，中方保住了「不先让」的姿态，成本转给两国企业：许可逐案审批、交付周期拉长。历史上 BIS 的门槛是按性能密度逐年加码的，「维持」从来不是静止，而是下一次加码前的间歇。",
      "unlock_hint": "让算力门槛停在 800，拖到轮次用尽",
      "rarity": "common"
    },
    {
      "ending_id": "E04",
      "title": "反制升级",
      "type": "collapse",
      "condition": {
        "terminal": [
          "WITHDRAWAL"
        ],
        "flags": [
          "mineral_ban"
        ]
      },
      "summary": "中方收紧矿产，谈判破裂。",
      "epilogue": "矿产反制升级、谈判破裂，双方回到对抗轨道：一方扩大实体清单，一方收紧许可甚至禁运。2023 年 8 月镓锗许可、2024 年 12 月对美禁运都是这条路走出来的结果——短期疼的是对方，长期疼的是自己的产业链。",
      "unlock_hint": "在矿产议题上走向禁运并退出。",
      "rarity": "rare"
    },
    {
      "ending_id": "E05",
      "title": "僵局",
      "type": "deadlock",
      "condition": {
        "terminal": [
          "DEADLOCK"
        ]
      },
      "summary": "无协议，双方维持现状。",
      "epilogue": "技术层面停摆，双方都没有付出政治成本的准备。谈判桌空着，但许可审批没停：企业成了事实上的谈判方，用申请材料替两国政府试探底线。这种「冷僵局」能拖很久，直到某一方的产业界先喊疼，或者国内政治周期逼出一轮新接触。",
      "unlock_hint": "让谈判无新报价。",
      "rarity": "common"
    },
    {
      "ending_id": "E06",
      "title": "第三方调解",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "flags": [
          "third_party"
        ]
      },
      "summary": "欧盟/新加坡提出核查方案。",
      "epilogue": "第三方把核查做成可接受的技术安排：终端用户声明、第三方审计、异常流向通报——不碰主权表述，只解决「东西去哪了」。双方各退一步签字，把最难的算力门槛留给下一轮。现实中的半导体许可争议，也常以这类技术性核查作为台阶。",
      "unlock_hint": "引入第三方调解并达成部分协议。",
      "rarity": "rare"
    },
    {
      "ending_id": "E07",
      "title": "维持现状",
      "type": "deadlock",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT",
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {},
        "signatories_min": 2,
        "indices": {},
        "flags": [
          "clauses_all_maintained"
        ]
      },
      "summary": "各项议题全部未形成新约定，双方确认维持现行管制。",
      "epilogue": "五项议题逐项表决，没有一项跨过双方一致的门槛。双方仍然在文本上签了字，但内容只有一条：确认现行管制与许可安排不变，下一轮再议。没有新的门槛数字，也没有新的豁免清单；企业继续按旧许可办事，市场读到的信号是「没有变化」。",
      "unlock_hint": "各项议题全部未通过、仍完成签署",
      "rarity": "common"
    },
    {
      "ending_id": "E08",
      "title": "部分条款通过",
      "type": "partial",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT",
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {},
        "signatories_min": 2,
        "indices": {},
        "flags": [
          "clauses_partially_passed"
        ]
      },
      "summary": "部分议题写进新安排，其余维持现状。",
      "epilogue": "有的议题谈成了具体的数字与清单，有的停在原样。最终文本因此是「一半新、一半旧」：谈成的部分立刻生效，没谈成的部分被明确标注维持现行管制、留待下一轮。双方都拿到了可以回国交代的东西，也都没拿到全部。",
      "unlock_hint": "部分议题通过、其余维持现状并完成签署",
      "rarity": "common"
    }
  ],
  "coach_notes": [
    {
      "issue_id": "I1",
      "leverage": "中方真正的杠杆在 I4；不要先动 I1。",
      "common_mistake": "一上来把 I1 报到 1500，暴露上限。",
      "specific_advice": "先用 I4 的 O2 换 I3 的 O2，再把 I1 抬到 1200。",
      "if_rejected": "改打包 I1+I5，用退出条款换门槛。",
      "red_flag": "对方如果坚持 I3=O3，说明核查授权未到位。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "芯片算力门槛",
        "from": 800,
        "to": 1200,
        "why": "先换转口再谈门槛",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O2"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "芯片算力门槛",
          "to": 1000
        },
        "expected": "先换 I3 再报门槛"
      }
    },
    {
      "issue_id": "I1",
      "leverage": "门槛数字是给国内产业看的，真正可交易的是许可审批时限与第三国转口；I1 只是用来换 I3/I4 的筹码。",
      "common_mistake": "第一轮把 800 喊成红线再抬价，美方会把 I1 与 I4 解耦，矿产杠杆当场作废。",
      "specific_advice": "用 conditional_concession 卡把「芯片算力门槛」从 800 抬到 1200，条件写死 I4 到 O2；一次只动一档，留 1600 给第二轮。",
      "if_rejected": "退到 1000，并把 I5 从 O2 改到 O1（违约整改+补偿），给对方一个可向国内交代的安全阀。",
      "red_flag": "美方要求「门槛提高但转口一律事前许可」（I1 升 + I3 到 O3/O4），说明它要的是覆盖面，不是算力。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "芯片算力门槛",
        "from": 800,
        "to": 1200,
        "why": "用矿产快速通道换许可空间",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O2"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "芯片算力门槛",
          "to": 1000
        },
        "expected": "形成可提交报价，不自动提交"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "审批时限是美方唯一能低成本让步的程序性条款，不影响管制范围，只影响企业排期。",
      "common_mistake": "一上来把 90 天压到 30 天，美方判定为限制其裁量，直接拒绝并回到逐案。",
      "specific_advice": "用 performance_node 卡把「许可审批时限」从 90 天压到 60 天，节点写「先执行 6 个月再评估」，换 I1 到 1000。",
      "if_rejected": "退到 120 天，但要求把「超期视为许可」写进附件。",
      "red_flag": "美方坚持「逐案审查、不设时限」，说明它不打算在程序上让步。",
      "apply_hint": {
        "card_id": "performance_node",
        "clause": "许可审批时限",
        "from": 90,
        "to": 60,
        "why": "用程序时限换算力空间",
        "cost": {
          "ap": 1,
          "concession": "I1 到 1000"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "许可审批时限",
          "to": 120
        },
        "expected": "把无时限折成可执行的 60 天"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "时限拖长本身就是管制工具——企业等不起，订单会自己走掉。",
      "common_mistake": "只谈天数不谈超期后果，最后谈成一个没有约束力的目标值。",
      "specific_advice": "用 effective_condition 卡把「许可审批时限」设为 120 天，附「超期默认许可」生效条件，换 I4 到 O2。",
      "if_rejected": "改用 demand_basis 卡引用 25 天 NAC 决定程序，要求同类程序适用于全部先进计算许可。",
      "red_flag": "美方要求「时限仅作参考、不产生法律义务」，说明它在保留无限期搁置权。",
      "apply_hint": {
        "card_id": "effective_condition",
        "clause": "许可审批时限",
        "from": 90,
        "to": 120,
        "why": "用可接受天数换超期默认许可",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O2"
        },
        "fallback": {
          "card_id": "demand_basis",
          "clause": "许可审批时限",
          "to": 90
        },
        "expected": "把时限写成带后果的条款"
      }
    },
    {
      "issue_id": "I3",
      "leverage": "美方在 I3 上最硬；用 I1 的让步换 I3 的 O2。",
      "common_mistake": "在 I3 上直接退到 O1，暴露底线。",
      "specific_advice": "先提 O2，附「实体清单例外」；不要碰 O1。",
      "if_rejected": "把 I3 与 I4 捆绑，用矿产快速通道换转口许可。",
      "red_flag": "对方如果要求 O3 一律事前许可，说明它不打算成交。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "第三国再出口限制",
        "from": "O3",
        "to": "O2",
        "why": "用实体清单例外换门槛不动",
        "cost": {
          "ap": 1,
          "concession": "I1 停在 800"
        },
        "fallback": {
          "card_id": "issue_bundle",
          "clause": "第三国再出口限制",
          "to": "O3"
        },
        "expected": "先锁清单范围，再谈许可面"
      }
    },
    {
      "issue_id": "I3",
      "leverage": "美方最在意「经第三国转口」，I3 是它唯一愿意为矿产让步的议题；O3 现状是它的默认立场。",
      "common_mistake": "把 O3（一律事前许可）当既得利益不动，美方会在 I4 上一分不让，谈判只剩宣读立场。",
      "specific_advice": "用 effective_condition 卡把「第三国再出口限制」从 O3 改到 O2，附加「实体清单 30 天公示」作为生效条件，换 I1 再加 200。",
      "if_rejected": "改用 verify_capacity 卡：保持 O3，但加「联合终端核查」，把许可变成可核查的流程而不是封锁。",
      "red_flag": "美方要求 O4（禁止转口）且拒绝讨论实体清单范围，说明它要的是全面封锁，交换已无空间。",
      "apply_hint": {
        "card_id": "effective_condition",
        "clause": "第三国再出口限制",
        "from": "O3",
        "to": "O2",
        "why": "用可核查的清单许可换门槛上调",
        "cost": {
          "ap": 1,
          "concession": "I1 到 1000"
        },
        "fallback": {
          "card_id": "verify_capacity",
          "clause": "第三国再出口限制",
          "to": "O3"
        },
        "expected": "把转口争议转成流程问题，不自动提交"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "中方矿产杠杆最大；但用一次少一次。",
      "common_mistake": "一开始就禁运，失去交换空间。",
      "specific_advice": "先给 O2 民用快速通道，换 I1 到 1200；禁运只作为备选。",
      "if_rejected": "退到 O3 年度配额，但要求第三方核查不入门。",
      "red_flag": "对方如果要求 O4 取消许可，说明它想脱钩。",
      "apply_hint": {
        "card_id": "anchor_offer",
        "clause": "关键矿产出口安排",
        "from": "O1",
        "to": "O2",
        "why": "先给民用通道换门槛",
        "cost": {
          "ap": 1,
          "concession": "I1 到 1200"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "关键矿产出口安排",
          "to": "O1"
        },
        "expected": "矿产让步换算力空间"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "稀土、镓锗的许可节奏是中方唯一能即时加码的杠杆，但每用一次，对方的替代投资就多一分。",
      "common_mistake": "第一轮就把 O2 民用快速通道全给，后面再想要 I1 就没有筹码了。",
      "specific_advice": "用 performance_node 卡把「关键矿产出口安排」从 O1 到 O2，节点写成「美方先放 I1 到 1000 后 30 天生效」，分步兑现。",
      "if_rejected": "保持 O1，改用 issue_split：只对成熟制程民用终端开 30 天通道，先进制程不在此列。",
      "red_flag": "美方把 I4 与 I3 的 O3 捆绑，且拒绝给任何审批时限承诺，说明它想把矿产锁在现状。",
      "apply_hint": {
        "card_id": "performance_node",
        "clause": "关键矿产出口安排",
        "from": "O1",
        "to": "O2",
        "why": "分节点给快速通道，先要许可落地",
        "cost": {
          "ap": 1,
          "concession": "I4 分期兑现"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "关键矿产出口安排",
          "to": "O1"
        },
        "expected": "把矿产让步拆成可验证的节点"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "退出条款是双方保险绳；写得太硬没人签。",
      "common_mistake": "把 I5 写成单方退出，对方拒签。",
      "specific_advice": "用 O2 协商延期，配 O3 第三方仲裁作为备选。",
      "if_rejected": "把退出条款放附件，不写进主文本。",
      "red_flag": "对方如果坚持 O4，说明它准备随时掀桌。",
      "apply_hint": {
        "card_id": "effective_condition",
        "clause": "协议退出与救济安排",
        "from": "O2",
        "to": "O3",
        "why": "协商延期失败即自动进入仲裁",
        "cost": {
          "ap": 1,
          "concession": "I1 到 1000"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "协议退出与救济安排",
          "to": "O2"
        },
        "expected": "让退出条款自带升级路径"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "退出条款是双方的保险绳：写太硬没人签，写太软等于没约束；它是最后一块可以低成本交换的条款。",
      "common_mistake": "接受 O4（单方暂停并退出），等于给对方随时翻脸的权利，签了也白签。",
      "specific_advice": "用 exit_clause 卡把「协议退出与救济安排」从 O2 改到 O3（第三方仲裁），换取 I1 门槛「不再回撤」的书面承诺。",
      "if_rejected": "保留 O2，但加附件「90 天冷却期 + 公开说明义务」，把退出成本显性化。",
      "red_flag": "美方只接受 O4 且拒绝约定仲裁地，说明它预留了单方退出通道。",
      "apply_hint": {
        "card_id": "exit_clause",
        "clause": "协议退出与救济安排",
        "from": "O2",
        "to": "O3",
        "why": "用仲裁换门槛不回撤的承诺",
        "cost": {
          "ap": 1,
          "concession": "I5 到 O3"
        },
        "fallback": {
          "card_id": "performance_node",
          "clause": "协议退出与救济安排",
          "to": "O2"
        },
        "expected": "把退出成本写成可执行条款"
      }
    },
    {
      "issue_id": "I1",
      "leverage": "美方软红线在 1500 TFLOPS，超过就触发反制；1200–1400 才是可成交带。",
      "common_mistake": "把 1600 当首报锚点却不准备回撤方案，美方直接引用 1500 上限拒绝，整轮变成宣读立场。",
      "specific_advice": "用 anchor_offer 卡把「芯片算力门槛」先锚 1600，第二轮退到 1200，同时把 I2 从 90 天压到 60 天作为对价。",
      "if_rejected": "退到 1000，改 issue_split：训练级留在 1000、消费级抬到 1600，分档报。",
      "red_flag": "美方引用 1500 上限并拒绝讨论分档，说明它准备把 I1 锁死在 800。",
      "apply_hint": {
        "card_id": "anchor_offer",
        "clause": "芯片算力门槛",
        "from": 800,
        "to": 1600,
        "why": "高锚留回撤空间",
        "cost": {
          "ap": 1,
          "concession": "I2 到 60"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "芯片算力门槛",
          "to": 1200
        },
        "expected": "把锚点与回撤写在同一轮"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "25 天 NAC 决定程序是公开规则，可以当成「最短时限」的锚，而不是从 90 天硬砍。",
      "common_mistake": "只谈总时限、不谈分段，美方一句「逐案裁量」挡回，AP 白花。",
      "specific_advice": "用 issue_split 卡把「许可审批时限」拆成 NAC 25 天 + 部际审查 65 天，合计 90 天不变，但把 25 天写死。",
      "if_rejected": "退到 120 天，改 conditional_concession：每超 30 天自动延期一次并公开说明。",
      "red_flag": "美方拒绝把 25 天 NAC 程序写进文本，说明它要保留无限期搁置权。",
      "apply_hint": {
        "card_id": "issue_split",
        "clause": "许可审批时限",
        "from": 120,
        "to": 90,
        "why": "用分段把 25 天写死",
        "cost": {
          "ap": 1,
          "concession": "I1 停在 1000"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "许可审批时限",
          "to": 120
        },
        "expected": "总时限不变但分段可核"
      }
    },
    {
      "issue_id": "I3",
      "leverage": "转口的关键不是许可，是谁来查；把核查交给第三方（新加坡/欧盟），比在 O2 与 O3 之间反复更省成本。",
      "common_mistake": "在 O3 与 O2 之间来回报价，忽略「核查主体」才是美方真正的顾虑。",
      "specific_advice": "若美方把 I3 推到 O4，用 mediation 卡拉回 O3，并附第三方核查，换 I1 抬到 1200。",
      "if_rejected": "退到 O2，但要求最终用户声明电子化并 30 天公示。",
      "red_flag": "美方要求 O4 且拒绝任何第三方核查，说明它要的是全面封锁。",
      "apply_hint": {
        "card_id": "mediation",
        "clause": "第三国再出口限制",
        "from": "O4",
        "to": "O3",
        "why": "用第三方核查换不封锁",
        "cost": {
          "ap": 1,
          "concession": "I1 到 1200"
        },
        "fallback": {
          "card_id": "issue_bundle",
          "clause": "第三国再出口限制",
          "to": "O2"
        },
        "expected": "把转口争议转成核查安排"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "美方企业怕的不是配额，是不知道要等多久；「审查时长」比「配额」更值钱。",
      "common_mistake": "只谈配额与矿种、不谈出证时间，美方拿不到能向企业交代的东西，不会为它加价。",
      "specific_advice": "用 performance_node 卡把「关键矿产出口安排」从 O1 改到 O2，节点写「30 天内出结果，超期视为同意」，换 I1 抬到 1400。",
      "if_rejected": "退到 O3（年度配额 + 第三方核查），但要求配额按季度释放。",
      "red_flag": "美方只谈「取消许可」（O4）不谈时限，说明它要的是脱钩而不是稳定供应。",
      "apply_hint": {
        "card_id": "performance_node",
        "clause": "关键矿产出口安排",
        "from": "O1",
        "to": "O2",
        "why": "用出证时限换门槛",
        "cost": {
          "ap": 1,
          "concession": "I1 到 1400"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "关键矿产出口安排",
          "to": "O3"
        },
        "expected": "把「快」写成可执行天数"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "退出条款的价值在「谁先动」：把触发条件写成客观指标，比写成「一方认定」更容易签。",
      "common_mistake": "接受「一方认定即可退出」，等于给对方随时掀桌的权利，签了也白签。",
      "specific_advice": "用 effective_condition 卡把触发写成两个客观指标：I1 回撤超过 200，或 I2 停发超过 60 天，自动进入 O3 仲裁。",
      "if_rejected": "保留 O2，但加「90 天冷却期 + 公开说明」附件，把退出成本显性化。",
      "red_flag": "美方要求把触发条件写成「一方认定」，说明它想保留单方退出权。",
      "apply_hint": {
        "card_id": "effective_condition",
        "clause": "协议退出与救济安排",
        "from": "O2",
        "to": "O3",
        "why": "用客观指标触发仲裁",
        "cost": {
          "ap": 1,
          "concession": "I1 不回撤"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "协议退出与救济安排",
          "to": "O2"
        },
        "expected": "把触发条件写成数字"
      }
    }
  ]
};
