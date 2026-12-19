/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */
(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})["nile-waters-1959"] = {
  "meta": {
    "case_id": "nile-waters-1959",
    "title": "1959·尼罗河水权分配协定：份额、阿斯旺高坝蓄水与苏丹项目的交换",
    "type": "historical",
    "case_type_label": "史料局·双边",
    "timeframe": "1958-10 至 1959-11-08（1959-12-12 生效）",
    "decision_point": "1959-11-08 开罗签署《全面利用尼罗河水协定》（UAR—苏丹）",
    "max_rounds": 9,
    "relationships_initial": {
      "eg": {
        "sd": 45
      },
      "sd": {
        "eg": 40
      }
    },
    "seats": [
      {
        "party_id": "eg",
        "label": "阿拉伯联合共和国（UAR，今埃及）",
        "player_selectable": true
      },
      {
        "party_id": "sd",
        "label": "苏丹共和国",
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
        "label": "先锁份额还是先谈高坝蓄水",
        "options": [
          "先份额",
          "先蓄水",
          "同步"
        ]
      },
      {
        "round": 5,
        "label": "联合技术委员会权限",
        "options": [
          "仅监测",
          "监测+建议",
          "有约束裁定"
        ]
      },
      {
        "round": 7,
        "label": "苏丹项目清单",
        "options": [
          "最小",
          "现有清单",
          "扩展"
        ]
      }
    ],
    "briefing_source_ids": [
      "S01",
      "S02",
      "S03",
      "S05"
    ],
    "historical": {
      "ending_id": "E01",
      "terminal_type": "FULL_AGREEMENT",
      "clause_values": {
        "UAR 年度净份额": 480,
        "苏丹年度净份额": 40,
        "阿斯旺高坝蓄水与多年调节": "O2",
        "联合技术委员会权限": "O2",
        "苏丹灌溉与水电项目清单": "O2"
      },
      "passed_clauses": [
        "UAR 年度净份额",
        "苏丹年度净份额",
        "阿斯旺高坝蓄水与多年调节",
        "联合技术委员会权限",
        "苏丹灌溉与水电项目清单"
      ],
      "signatories": [
        "eg",
        "sd"
      ]
    }
  },
  "background": "1959 年 11 月 8 日，阿拉伯联合共和国（UAR，今埃及）与苏丹在开罗签署《全面利用尼罗河水协定》，以年度净份额、阿斯旺高坝蓄水与多年调节、联合技术委员会及苏丹灌溉水电项目清单构成一揽子安排。UAR 要保住 480 亿 m³ 的既有份额与高坝蓄水控制，苏丹要更高份额、项目落地与更强的技术监督。本轮为 1959-11-08 签署前夜的封闭式双边磋商；协定于 1959-12-12 生效。",
  "assumptions": [
    {
      "assumption_id": "A1",
      "text": "I1/I2 的 480/40 亿 m³ 按 UNTS 原文；蓄水节奏与联合技术委员会权限为教学参数。",
      "reason": "选题卡按 UNTS 原文给出份额，游戏把蓄水与监督权限做成可交换条款。",
      "affects": [
        "I1",
        "I2",
        "I3",
        "I4"
      ]
    },
    {
      "assumption_id": "A2",
      "text": "阿斯旺高坝多年调节与苏丹项目清单的选项为教学设定，不逐项复刻条约附件。",
      "reason": "游戏需要可报价的枚举选项；历史回放按条约 480/40 与配套安排收口。",
      "affects": [
        "I3",
        "I5"
      ]
    },
    {
      "assumption_id": "A3",
      "text": "各方目标权重、红线、BATNA 与成对信任为教学设定，不代表各方正式授权。",
      "reason": "公开来源没有公布谈判授权与内部权重，本局只保证方向与相对排序符合选题卡。",
      "affects": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ]
    },
    {
      "assumption_id": "A4",
      "text": "UAR 国号按条约原文写 UAR（阿拉伯联合共和国），席位名注「今埃及」。",
      "reason": "1959 年埃及与叙利亚组成 UAR；条约签署方为 UAR。",
      "affects": [
        "I1",
        "I2"
      ]
    }
  ],
  "parties": [
    {
      "party_id": "eg",
      "name": "阿拉伯联合共和国（UAR，今埃及）",
      "role_label": "UAR（今埃及）",
      "public": {
        "institution": "政府 / 尼罗河水务与灌溉部门",
        "position": "维护既得用水与阿斯旺高坝蓄水安排，主张上游不得单方减流",
        "position_highlights": [
          "维护既得用水与阿斯旺高坝蓄水安排",
          "主张上游不得单方减流"
        ],
        "style": "以 480 亿 m³ 既得份额与阿斯旺高坝蓄水为锚，用项目清单换苏丹让步",
        "public_constraints": [
          "国内灌溉与电力需求要求保住 480 亿 m³ 年度净份额",
          "阿斯旺高坝蓄水与多年调节不可被外部否决",
          "联合技术委员会不得拥有有约束裁定权",
          "上游来水波动时不得单方减流"
        ],
        "key_quotes": [
          {
            "source_id": "S01",
            "text": "Agreement (with annexes) for the full utilization of the Nile waters. Signed at Cairo, on 8 November 1959"
          },
          {
            "source_id": "S03",
            "text": "in force 12 December 1959 ... 6519 U.N.T.S. 63"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": 480,
            "weight": 0.3,
            "direction": "higher_better"
          },
          {
            "issue_id": "I2",
            "target": 30,
            "weight": 0.15,
            "direction": "lower_better"
          },
          {
            "issue_id": "I3",
            "target": "O3",
            "weight": 0.25,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O1",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O2",
            "weight": 0.15,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I1",
            "op": "min",
            "value": 450,
            "hard": true,
            "reason": "不得低于 450 亿 m³/年的 UAR 净份额"
          },
          {
            "issue_id": "I2",
            "op": "max",
            "value": 60,
            "hard": false,
            "reason": "苏丹份额不得压到 UAR 无法承受"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O2",
              "O3",
              "O4"
            ],
            "hard": true,
            "reason": "不接受低蓄 O1，否则高坝调节失去意义"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": true,
            "reason": "不接受有约束裁定权（O3）"
          }
        ],
        "batna": {
          "utility": 50,
          "description": "按 1929 年旧协定与实际取水维持现状，继续单方推进阿斯旺高坝蓄水。",
          "basis": "UAR 实际控制下游流量与阿斯旺高坝工程，但需要苏丹签署以避免上游争议。"
        },
        "hidden_task": "在保住 480 亿 m³ 份额与高坝蓄水的前提下，让苏丹接受联合技术委员会仅具监测或建议权。",
        "priority_ranking": [
          "I1",
          "I3",
          "I4",
          "I5",
          "I2"
        ],
        "win_condition": "I1 ≥ 470 且 I3 为 O2/O3/O4，I4 不高于 O2。"
      }
    },
    {
      "party_id": "sd",
      "name": "苏丹共和国",
      "role_label": "苏丹",
      "public": {
        "institution": "政府 / 灌溉与水电部",
        "position": "要求明确年度份额、扩大灌溉与水电项目，并设联合技术监督",
        "position_highlights": [
          "要求明确年度份额",
          "扩大灌溉与水电项目",
          "设联合技术监督"
        ],
        "style": "以 40 亿 m³ 现状为底线，用项目与监督诉求换取份额上调",
        "public_constraints": [
          "苏丹年度份额不得低于 40 亿 m³",
          "需要明确灌溉与水电项目清单",
          "联合技术委员会要有监督与建议权",
          "国内新政府需要可见的谈判成果"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "Agreement ... for the full utilization of the Nile waters signed at Cairo, 8 November 1959"
          },
          {
            "source_id": "S01",
            "text": "Agreement (with annexes) for the full utilization of the Nile waters. Signed at Cairo, on 8 November 1959"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": 450,
            "weight": 0.15,
            "direction": "lower_better"
          },
          {
            "issue_id": "I2",
            "target": 60,
            "weight": 0.3,
            "direction": "higher_better"
          },
          {
            "issue_id": "I3",
            "target": "O2",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O2",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O3",
            "weight": 0.2,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I2",
            "op": "min",
            "value": 40,
            "hard": true,
            "reason": "不接受低于 40 亿 m³ 的年度净份额"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O2",
              "O4"
            ],
            "hard": false,
            "reason": "不愿接受高蓄 O3 挤压下游流量"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "联合技术委员会至少要有监督与建议权"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "苏丹项目不能延期或只留最小清单"
          }
        ],
        "batna": {
          "utility": 35,
          "description": "维持 40 亿 m³ 现状，继续单方面推进灌溉项目。",
          "basis": "苏丹已获 40 亿 m³ 现状份额，但缺少高坝调蓄保障与项目资金。"
        },
        "hidden_task": "把份额从 40 亿 m³ 抬到 60 亿 m³，并换取项目扩展与更强监督。",
        "priority_ranking": [
          "I2",
          "I5",
          "I4",
          "I1",
          "I3"
        ],
        "win_condition": "I2 ≥ 60 且 I5 为 O3，I4 为 O2/O3。"
      }
    }
  ],
  "issues": [
    {
      "issue_id": "I1",
      "name": "UAR 年度净份额",
      "type": "numeric",
      "unit": "亿 m³/年",
      "range": {
        "min": 400,
        "max": 550,
        "step": 10
      },
      "initial": 480,
      "description": "上游来水波动时是否固定 480"
    },
    {
      "issue_id": "I2",
      "name": "苏丹年度净份额",
      "type": "numeric",
      "unit": "亿 m³/年",
      "range": {
        "min": 20,
        "max": 80,
        "step": 10
      },
      "initial": 40,
      "description": "苏丹要求按灌溉扩项上调"
    },
    {
      "issue_id": "I3",
      "name": "阿斯旺高坝蓄水与多年调节",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "低蓄",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "中蓄",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "高蓄",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "分阶段蓄",
          "order": 4
        }
      ],
      "initial": "O2",
      "description": "蓄水节奏影响下游流量"
    },
    {
      "issue_id": "I4",
      "name": "联合技术委员会权限",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "仅监测",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "监测+建议",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "有约束裁定",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "苏丹要更强监督，UAR 要保留主权"
    },
    {
      "issue_id": "I5",
      "name": "苏丹灌溉与水电项目清单",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "最小",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "现有清单",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "扩展",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "延期审议",
          "order": 4
        }
      ],
      "initial": "O2",
      "description": "项目规模与水量挂钩"
    }
  ],
  "sources": [
    {
      "source_id": "S01",
      "name": "Agreement for the full utilization of the Nile waters",
      "issuer": "UN Treaty Series",
      "doc_no": "Vol.453, No.6519",
      "url": "https://treaties.un.org/doc/Publication/UNTS/Volume%20453/volume-453-I-6519-English.pdf",
      "published_at": "1959-11-08",
      "confidence": "A",
      "quote": "\"Agreement (with annexes) for the full utilization of the Nile waters. Signed at Cairo, on 8 November 1959\"",
      "locator": "条约首页/第1条",
      "status": "verified"
    },
    {
      "source_id": "S02",
      "name": "Agreement between Sudan and UAR for full utilization of Nile waters",
      "issuer": "FAO",
      "doc_no": "W7414B 第37项",
      "url": "https://www.fao.org/4/W7414B/w7414b13.htm",
      "published_at": "1959-11-08",
      "confidence": "A",
      "quote": "\"Agreement ... for the full utilization of the Nile waters signed at Cairo, 8 November 1959\"",
      "locator": "条目页首段",
      "status": "verified"
    },
    {
      "source_id": "S03",
      "name": "UAR and Sudan Agreement",
      "issuer": "International Water Law Project",
      "doc_no": "",
      "url": "https://www.internationalwaterlaw.org/documents/regionaldocs/uar_sudan.html",
      "published_at": "1959-11-08",
      "confidence": "B",
      "quote": "\"in force 12 December 1959 ... 6519 U.N.T.S. 63\"",
      "locator": "页首说明",
      "status": "verified"
    },
    {
      "source_id": "S04",
      "name": "The long shadow of the 1959 Nile Waters Agreement",
      "issuer": "IWA Publishing",
      "doc_no": "26(9):859",
      "url": "https://iwaponline.com/wp/article/26/9/859/104258/The-long-shadow-of-the-1959-Nile-Waters-Agreement",
      "published_at": "2024",
      "confidence": "B",
      "quote": "\"The 1959 Nile Waters Agreement created a strong disincentive for Sudan...\"",
      "locator": "摘要",
      "status": "verified"
    },
    {
      "source_id": "S05",
      "name": "Nile Waters Agreement (Hansard)",
      "issuer": "UK Parliament",
      "doc_no": "HC Deb 11 Nov 1959",
      "url": "https://api.parliament.uk/historic-hansard/commons/1959/nov/11/nile-waters-agreement",
      "published_at": "1959-11-11",
      "confidence": "B",
      "quote": "\"NILE WATERS AGREEMENT (Hansard, 11 November 1959)\"",
      "locator": "第17段",
      "status": "verified"
    }
  ],
  "facts": [
    {
      "fact_id": "F01",
      "text": "1959-11-08 在开罗签署全面利用尼罗河水协定",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"Signed at Cairo, on 8 November 1959\"",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F02",
      "text": "协定于 1959-12-12 生效",
      "type": "事实",
      "source_id": "S03",
      "quote": "\"in force 12 December 1959\"",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F03",
      "text": "条约确立双方年度净份额（UAR 480、苏丹 40 亿 m³）",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"480\" / \"40\"（附件数值）",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F04",
      "text": "阿斯旺高坝承担多年调节与蓄水",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"Sudd el Aali at Aswan\"（附件说明）",
      "applies_to": [
        "I3"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F05",
      "text": "设立联合技术委员会处理水量与项目",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"Permanent Joint Technical Committee\"",
      "applies_to": [
        "I4",
        "I5"
      ],
      "usable_by": "all"
    }
  ],
  "timeline": [
    {
      "date": "1958-10",
      "event": "双方重启尼罗河水权谈判（具体日程待核实）",
      "source_id": "S03"
    },
    {
      "date": "1959-11-08",
      "event": "开罗签署《全面利用尼罗河水协定》",
      "source_id": "S01"
    },
    {
      "date": "1959-11-11",
      "event": "英国下院就尼罗河水协定进行讨论",
      "source_id": "S05"
    },
    {
      "date": "1959-12-12",
      "event": "协定生效",
      "source_id": "S03"
    }
  ],
  "events": [
    {
      "event_id": "EV-01",
      "title": "开罗谈判重启",
      "date": "1958-10-01",
      "actors": [
        "eg",
        "sd"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S03",
      "effects": {
        "eg": {
          "trust": 1
        },
        "sd": {
          "interest": 1
        }
      },
      "text": "苏丹独立后双方就尼罗河旧协定重开谈判，围绕年度份额与阿斯旺高坝蓄水安排各自提出方案，谈判进入技术—政治双层轨道。",
      "flavor": "旧约已不合时宜",
      "art": "assets/events/EV-01.jpg"
    },
    {
      "event_id": "EV-02",
      "title": "苏丹政局变动",
      "date": "1958-11-17",
      "actors": [
        "sd"
      ],
      "issue_ids": [
        "I2",
        "I5"
      ],
      "source_id": "S03",
      "effects": {
        "sd": {
          "interest": -1,
          "image": -1
        }
      },
      "text": "苏丹军方接管政权，新政府急于以灌溉与水电项目稳固统治，对尼罗河份额与项目清单采取更强硬立场。",
      "flavor": "政变改变谈判节奏",
      "art": "assets/events/EV-02.jpg"
    },
    {
      "event_id": "EV-03",
      "title": "高坝蓄水方案",
      "date": "1959-03-01",
      "actors": [
        "eg",
        "sd"
      ],
      "issue_ids": [
        "I3"
      ],
      "source_id": "S01",
      "effects": {
        "eg": {
          "trust": 1
        },
        "sd": {
          "trust": 1
        }
      },
      "text": "双方技术代表就阿斯旺高坝多年调节库容与下游流量交换测算，UAR 要更高蓄水、苏丹要保障枯水期流量。",
      "flavor": "水位就是筹码",
      "art": "assets/events/EV-03.jpg"
    },
    {
      "event_id": "EV-04",
      "title": "份额文本定稿",
      "date": "1959-10-15",
      "actors": [
        "eg",
        "sd"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S01",
      "effects": {
        "eg": {
          "interest": 1
        },
        "sd": {
          "interest": 1
        }
      },
      "text": "条约附件逐步定稿，UAR 年度净份额与苏丹份额写入文本，联合技术委员会与苏丹项目清单成为配套条款。",
      "flavor": "数字落纸",
      "art": "assets/events/EV-04.jpg"
    },
    {
      "event_id": "EV-05",
      "title": "开罗签署",
      "date": "1959-11-08",
      "actors": [
        "eg",
        "sd"
      ],
      "issue_ids": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "source_id": "S01",
      "effects": {
        "eg": {
          "trust": 2,
          "image": 1
        },
        "sd": {
          "trust": 2,
          "image": 1
        }
      },
      "text": "UAR 与苏丹代表在开罗签署《全面利用尼罗河水协定》，以份额、蓄水与项目清单一揽子交换，结束本轮谈判。",
      "flavor": "签字即定局",
      "art": "assets/events/EV-05.jpg"
    }
  ],
  "endings": [
    {
      "ending_id": "E01",
      "title": "尼罗河水协定签署",
      "type": "full",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": ">=",
            "value": 470
          },
          "I2": {
            "op": ">=",
            "value": 40
          },
          "I3": {
            "op": "in",
            "value": [
              "O2",
              "O3",
              "O4"
            ]
          },
          "I4": {
            "op": "in",
            "value": [
              "O2",
              "O3"
            ]
          },
          "I5": {
            "op": "in",
            "value": [
              "O2",
              "O3"
            ]
          }
        },
        "signatories_min": 2,
        "indices": {},
        "flags": []
      },
      "summary": "UAR 与苏丹以 480/40 亿 m³ 份额、高坝蓄水与项目清单一揽子签署协定。",
      "epilogue": "1959-11-08 开罗签署的《全面利用尼罗河水协定》把 UAR 480 亿 m³、苏丹 40 亿 m³ 的年度净份额写入附件，阿斯旺高坝承担多年调节与蓄水，并设联合技术委员会处理水量与项目。本轮若在份额、蓄水与项目清单上同时落定，即重演这一历史真结局；份额数值以 UNTS 原文为准。",
      "unlock_hint": "份额、蓄水与项目清单同时落定",
      "rarity": "common"
    },
    {
      "ending_id": "E02",
      "title": "高坝优先、份额搁置",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I3": {
            "op": "in",
            "value": [
              "O2",
              "O3",
              "O4"
            ]
          },
          "I4": {
            "op": "in",
            "value": [
              "O1"
            ]
          },
          "I5": {
            "op": "in",
            "value": [
              "O1",
              "O2"
            ]
          }
        },
        "signatories_min": 2,
        "indices": {},
        "flags": []
      },
      "summary": "先就高坝蓄水与联合技术委员会达成安排，年度份额留到下一轮。",
      "epilogue": "双方把阿斯旺高坝蓄水与联合技术委员会权限先行写入，但 UAR 与苏丹的年度净份额没有同时调整。协议的技术部分先行，份额部分留下缺口，下一轮仍需面对 480/40 的旧数字。",
      "unlock_hint": "先锁蓄水与监督，份额后谈",
      "rarity": "common"
    },
    {
      "ending_id": "E03",
      "title": "项目换监督",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I4": {
            "op": "in",
            "value": [
              "O2",
              "O3"
            ]
          },
          "I5": {
            "op": "in",
            "value": [
              "O2",
              "O3"
            ]
          }
        },
        "signatories_min": 2,
        "indices": {},
        "flags": []
      },
      "summary": "苏丹以接受更强监督换取项目清单扩展，份额仍未落定。",
      "epilogue": "UAR 在苏丹灌溉与水电项目上作出扩展，苏丹在联合技术委员会权限上接受监测加建议。份额与高坝蓄水仍未完全绑定，但技术与项目安排已经形成新的执行框架。",
      "unlock_hint": "项目扩展换监督权限",
      "rarity": "common"
    },
    {
      "ending_id": "E04",
      "title": "开罗谈判僵局",
      "type": "deadlock",
      "condition": {
        "terminal": [
          "DEADLOCK"
        ],
        "clauses": {},
        "signatories_min": 0,
        "indices": {},
        "flags": []
      },
      "summary": "份额与高坝蓄水互不相让，谈判陷入僵局。",
      "epilogue": "UAR 坚持 480 亿 m³ 与高坝蓄水，苏丹坚持更高份额与项目扩展。双方都不愿先让，协定未能签署，尼罗河问题被推回下一轮。",
      "unlock_hint": "谈判陷入僵局",
      "rarity": "common"
    },
    {
      "ending_id": "E05",
      "title": "苏丹拒签",
      "type": "collapse",
      "condition": {
        "terminal": [
          "WITHDRAWAL"
        ],
        "clauses": {},
        "signatories_min": 0,
        "indices": {},
        "flags": []
      },
      "summary": "苏丹拒绝在份额未上调的文本上签字。",
      "epilogue": "苏丹代表团退出签署程序，认为 40 亿 m³ 的现状份额无法向国内交代；UAR 则继续推进高坝蓄水。没有协定，双方回到单方行动与相互指责。",
      "unlock_hint": "一方退出或谈判破裂",
      "rarity": "rare"
    },
    {
      "ending_id": "E06",
      "title": "期限耗尽",
      "type": "deadlock",
      "condition": {
        "terminal": [
          "TIMEOUT"
        ],
        "clauses": {},
        "signatories_min": 0,
        "indices": {},
        "flags": []
      },
      "summary": "谈判拖到决策点，协定未能按时签署。",
      "epilogue": "1959-11-08 的签署窗口被耗尽，双方只留下技术层面的备忘录。协定的生效日 1959-12-12 没有到来，尼罗河水权继续处在旧协定与单方行动之间。",
      "unlock_hint": "拖到轮次用尽",
      "rarity": "common"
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
      "summary": "全部条款维持现状，未形成新约定。",
      "epilogue": "这一轮没有形成新的约定，各方退回原有立场。旧文本与旧安排继续有效，但问题本身没有被解决，下一轮还需要重新排议程。",
      "unlock_hint": "一条新约定都没形成",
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
      "summary": "部分条款形成新约定，其余维持现状。",
      "epilogue": "部分条款写进了新文本，其余保持原有安排。协议在执行上留下缺口，但已通过的条款为下一轮提供了起点。",
      "unlock_hint": "只谈成一部分条款",
      "rarity": "common"
    }
  ],
  "coach_notes": [
    {
      "issue_id": "I1",
      "leverage": "480 亿 m³ 是 UAR 的既得份额，苏丹最想要的是把它压下来换自己的份额上调；I1 与 I2 是连体条款。",
      "common_mistake": "只谈苏丹份额、不碰 UAR 份额，苏丹会认为你在要求它单方面让步。",
      "specific_advice": "先把 I1 从 480 放到 470，作为换取 I2 上调与 I3 中蓄的价格。",
      "if_rejected": "若 UAR 拒绝 470，就改在 I5 给项目扩展，换苏丹在 I1 维持 480。",
      "red_flag": "UAR 一边说尊重条约一边拒绝讨论任何份额调整，说明它只想锁死现状。"
    },
    {
      "issue_id": "I2",
      "leverage": "苏丹份额从 40 亿 m³ 往上调，是苏丹新政府最需要的可见成果；UAR 的容忍上限约在 60 亿 m³。",
      "common_mistake": "把苏丹份额写成固定数字却不碰蓄水与项目，苏丹会拿国内压力拒绝签字。",
      "specific_advice": "用 I2=60 换 I5=O3（项目扩展）和 I4=O2（监测+建议）。",
      "if_rejected": "若 UAR 只肯给 50，就把 I3 从 O2 降到 O1（低蓄）作为补偿。",
      "red_flag": "苏丹只口头说要更高份额却不愿在项目清单上配合，说明它想把份额当免费筹码。"
    },
    {
      "issue_id": "I3",
      "leverage": "阿斯旺高坝蓄水节奏决定下游流量，是 UAR 的核心安全利益，也是苏丹最怕被卡住的地方。",
      "common_mistake": "把 I3 当成单纯技术条款，忽略它直接牵动 I1/I2 的份额谈判。",
      "specific_advice": "UAR 可接受 O2/O3/O4，关键是让苏丹看到枯水期流量保障；苏丹可接受分阶段蓄水（O4）。",
      "if_rejected": "若苏丹坚持 O1，就用 I5=O3 和 I4=O2 换取它接受 O2。",
      "red_flag": "UAR 要求 O3 高蓄却拒绝任何流量保障，苏丹会转向拒签。"
    },
    {
      "issue_id": "I4",
      "leverage": "联合技术委员会是低成本交换项：UAR 要主权，苏丹要监督，O2「监测+建议」是中间点。",
      "common_mistake": "一开始就给苏丹 O3（有约束裁定），UAR 会认为主权被侵蚀。",
      "specific_advice": "用 I4=O2 换苏丹在 I5 或 I2 上让步；UAR 可保留最终裁量。",
      "if_rejected": "若苏丹坚持 O3，就把它降到 O2，并在 I5 给项目扩展作为替代。",
      "red_flag": "苏丹拒绝任何监测安排，说明它只想拿份额、不想承担核查。"
    },
    {
      "issue_id": "I5",
      "leverage": "苏丹灌溉与水电项目清单是苏丹的国内政绩，也是 UAR 可以低成本给的让步。",
      "common_mistake": "把项目清单写成 O1 最小，苏丹会认为这是空头承诺。",
      "specific_advice": "用 I5=O3（扩展）换苏丹在 I4=O2 或 I2 上限上的让步。",
      "if_rejected": "若 UAR 不肯扩展，就退到 I5=O2（现有清单），换取 I3=O4（分阶段蓄水）。",
      "red_flag": "苏丹只谈项目不谈水量来源，UAR 会担心项目扩张挤压高坝蓄水。"
    }
  ]
};
