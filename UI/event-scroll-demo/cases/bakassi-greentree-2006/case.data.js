/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */
(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})["bakassi-greentree-2006"] = {
  "meta": {
    "case_id": "bakassi-greentree-2006",
    "title": "2006·巴卡西格林特里协定：撤军时限、居民权利与主权移交",
    "type": "historical",
    "case_type_label": "史料局·双边",
    "timeframe": "2002-10-10（ICJ 判决）至 2006-06-12",
    "decision_point": "2006-06-12 纽约 Greentree 签署《格林特里协定》",
    "max_rounds": 9,
    "relationships_initial": {
      "ng": {
        "cm": 30
      },
      "cm": {
        "ng": 35
      }
    },
    "seats": [
      {
        "party_id": "ng",
        "label": "尼日利亚联邦共和国",
        "player_selectable": true
      },
      {
        "party_id": "cm",
        "label": "喀麦隆共和国",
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
        "label": "先定撤军时限还是先定居民保障",
        "options": [
          "先时限",
          "先居民",
          "同步"
        ]
      },
      {
        "round": 5,
        "label": "过渡行政安排",
        "options": [
          "立即移交",
          "过渡期",
          "分阶段"
        ]
      },
      {
        "round": 7,
        "label": "国际监督机制",
        "options": [
          "联合国观察",
          "混合委员会",
          "见证国小组"
        ]
      }
    ],
    "briefing_source_ids": [
      "S01",
      "S02",
      "S05",
      "S06"
    ],
    "historical": {
      "ending_id": "E01",
      "terminal_type": "FULL_AGREEMENT",
      "clause_values": {
        "尼日利亚撤军时限": 60,
        "主权移交与过渡行政": "O2",
        "巴卡西居民权利保障": "O2",
        "边界标记与地图核对": "O2",
        "国际见证与监督机制": "O2"
      },
      "passed_clauses": [
        "尼日利亚撤军时限",
        "主权移交与过渡行政",
        "巴卡西居民权利保障",
        "边界标记与地图核对",
        "国际见证与监督机制"
      ],
      "signatories": [
        "ng",
        "cm"
      ]
    }
  },
  "background": "2002 年 10 月 10 日，国际法院就喀麦隆—尼日利亚陆地与海洋边界作出判决，巴卡西半岛主权归喀麦隆。2006 年 6 月 12 日，两国在联合国秘书长见证下于纽约 Greentree 签署执行协定，约定尼日利亚在 60 天内撤军，并在移交后保障当地尼日利亚居民的基本权利与自由，设混合委员会监督执行。本轮为 2006-06-12 签署前夜的封闭式双边磋商。",
  "assumptions": [
    {
      "assumption_id": "A1",
      "text": "I1 的 60 天撤军时限为《格林特里协定》原文；I2–I5 的选项是执行安排的简化，不逐条复刻协定。",
      "reason": "选题卡把 60 天列为协定原文事实；其他条款需要可报价的枚举选项。",
      "affects": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ]
    },
    {
      "assumption_id": "A2",
      "text": "2002-10-10 的 ICJ 判决是法律基线，Greentree 是执行协定；本局不把判决写成双方谈判结果。",
      "reason": "选题卡风险栏明确区分判决与执行；本局只在执行条款上谈判。",
      "affects": [
        "I1",
        "I2",
        "I4",
        "I5"
      ]
    },
    {
      "assumption_id": "A3",
      "text": "各方目标权重、红线、BATNA 与成对信任为教学设定，不代表两国正式授权。",
      "reason": "公开来源没有公布谈判授权与内部权重，本局只保证方向与相对排序符合选题卡。",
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
      "party_id": "ng",
      "name": "尼日利亚联邦共和国",
      "role_label": "尼日利亚",
      "public": {
        "institution": "联邦政府 / 外交部、国防部",
        "position": "要求保障巴卡西尼日利亚居民权利，撤军要有台阶与时限",
        "position_highlights": [
          "要求保障巴卡西尼日利亚居民权利",
          "撤军要有台阶与时限"
        ],
        "style": "以居民权利与体面撤军为底线，用撤军时限换监督与过渡安排",
        "public_constraints": [
          "巴卡西尼日利亚居民的权利必须写入文本",
          "撤军需要台阶与时限，不能仓促撤离",
          "国际监督不能变成对尼日利亚主权的否定",
          "国内舆论要求体面交接"
        ],
        "key_quotes": [
          {
            "source_id": "S01",
            "text": "The agreement calls for Nigeria to withdraw its troops from the Bakassi Peninsula within a sixty day time frame"
          },
          {
            "source_id": "S05",
            "text": "Land and Maritime Boundary between Cameroon and Nigeria"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": 90,
            "weight": 0.25,
            "direction": "higher_better"
          },
          {
            "issue_id": "I2",
            "target": "O2",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O3",
            "weight": 0.25,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O2",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O2",
            "weight": 0.2,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I1",
            "op": "min",
            "value": 60,
            "hard": true,
            "reason": "撤军时限不能低于 60 天"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "居民权利至少要是财产+居留（O2）"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不接受立即移交、无过渡安排"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "监督不能只有单方观察"
          }
        ],
        "batna": {
          "utility": 35,
          "description": "拒绝签署并继续控制巴卡西，承受 ICJ 判决与国际压力。",
          "basis": "尼日利亚在巴卡西有实际控制与大量居民，但 ICJ 判决对其不利。"
        },
        "hidden_task": "在 60 天撤军框架内拿到居民权利与监督机制，实现体面交接。",
        "priority_ranking": [
          "I3",
          "I1",
          "I5",
          "I4",
          "I2"
        ],
        "win_condition": "I1 ≥ 60 且 I3 为 O2/O3，I5 为 O2/O3。"
      }
    },
    {
      "party_id": "cm",
      "name": "喀麦隆共和国",
      "role_label": "喀麦隆",
      "public": {
        "institution": "政府 / 外交部、领土管理部",
        "position": "要求按 ICJ 判决实现主权移交，反对无限期拖延",
        "position_highlights": [
          "要求按 ICJ 判决实现主权移交",
          "反对无限期拖延"
        ],
        "style": "以 ICJ 判决与主权移交为锚，用居民保障换快速执行",
        "public_constraints": [
          "ICJ 判决必须执行，巴卡西主权归喀麦隆",
          "移交时间表不能被无限拖延",
          "过渡期不能失控",
          "居民保障不能稀释主权"
        ],
        "key_quotes": [
          {
            "source_id": "S05",
            "text": "Land and Maritime Boundary between Cameroon and Nigeria"
          },
          {
            "source_id": "S06",
            "text": "It shall be composed of representatives of Cameroon, Nigeria, the United Nations and the witness States"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": 30,
            "weight": 0.25,
            "direction": "lower_better"
          },
          {
            "issue_id": "I2",
            "target": "O1",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O2",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O1",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O1",
            "weight": 0.2,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I1",
            "op": "max",
            "value": 60,
            "hard": true,
            "reason": "撤军时限不能超过 60 天"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受无限期分阶段移交"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受第三方核查取代 ICJ 地图"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "居民权利安排不能演变为主权分享"
          }
        ],
        "batna": {
          "utility": 40,
          "description": "执行 ICJ 判决并单方面推进移交，承受与尼日利亚的冲突风险。",
          "basis": "ICJ 判决支持喀麦隆主权，但喀麦隆需要和平交接与居民稳定。"
        },
        "hidden_task": "把主权移交与时间表锁死，避免过渡期失控。",
        "priority_ranking": [
          "I1",
          "I4",
          "I2",
          "I5",
          "I3"
        ],
        "win_condition": "I1 ≤ 60 且 I2 为 O1/O2，I4 为 O1/O2。"
      }
    }
  ],
  "issues": [
    {
      "issue_id": "I1",
      "name": "尼日利亚撤军时限",
      "type": "numeric",
      "unit": "天",
      "range": {
        "min": 30,
        "max": 120,
        "step": 10
      },
      "initial": 60,
      "description": "尼方要更长，喀方要更短"
    },
    {
      "issue_id": "I2",
      "name": "主权移交与过渡行政",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "立即移交",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "过渡期",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "分阶段",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "过渡期治理安排"
    },
    {
      "issue_id": "I3",
      "name": "巴卡西居民权利保障",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "最低",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "财产+居留",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "全面保障",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "尼日利亚侨民权利"
    },
    {
      "issue_id": "I4",
      "name": "边界标记与地图核对",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "按 ICJ 图",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "联合勘界",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "第三方核查",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "界桩与地图差异"
    },
    {
      "issue_id": "I5",
      "name": "国际见证与监督机制",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "联合国观察",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "混合委员会",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "见证国小组",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "谁来监督执行"
    }
  ],
  "sources": [
    {
      "source_id": "S01",
      "name": "Agreement between Cameroon and Nigeria (Greentree)",
      "issuer": "UN Peacemaker",
      "doc_no": "node 9619",
      "url": "https://peacemaker.un.org/en/node/9619",
      "published_at": "2006-06-12",
      "confidence": "A",
      "quote": "\"The agreement calls for Nigeria to withdraw its troops from the Bakassi Peninsula within a sixty day time frame\"",
      "locator": "摘要",
      "status": "verified"
    },
    {
      "source_id": "S02",
      "name": "Letter to Security Council transmitting Greentree Agreement",
      "issuer": "UN Security Council",
      "doc_no": "S/2006/454",
      "url": "https://digitallibrary.un.org/record/577942/files/S_2006_454-EN.pdf",
      "published_at": "2006-06-13",
      "confidence": "A",
      "quote": "\"informed the Security Council of the Greentree Agreement of 12 June 2006\"",
      "locator": "文件正文",
      "status": "verified"
    },
    {
      "source_id": "S03",
      "name": "UN Communiqué following signing",
      "issuer": "UNIS Vienna",
      "doc_no": "SG/2113",
      "url": "https://unis.unvienna.org/unis/en/pressrels/2006/sg2113.html",
      "published_at": "2006-06-13",
      "confidence": "A",
      "quote": "\"United Nations Communiqué Following Signing of Boundary Agreement ... 12 June 2006\"",
      "locator": "标题/首段",
      "status": "verified"
    },
    {
      "source_id": "S04",
      "name": "Nigeria and Cameroon sign border agreement",
      "issuer": "UN News",
      "doc_no": "story 182162",
      "url": "https://news.un.org/en/story/2006/06/182162",
      "published_at": "2006-06-12",
      "confidence": "B",
      "quote": "\"presidents of Nigeria and Cameroon today signed an agreement settling a decades-old ... border dispute\"",
      "locator": "首段",
      "status": "verified"
    },
    {
      "source_id": "S05",
      "name": "Land and Maritime Boundary between Cameroon and Nigeria",
      "issuer": "International Court of Justice",
      "doc_no": "Case 94",
      "url": "https://www.icj-cij.org/case/94",
      "published_at": "2002-10-10",
      "confidence": "A",
      "quote": "\"Land and Maritime Boundary between Cameroon and Nigeria\"",
      "locator": "案件页",
      "status": "verified"
    },
    {
      "source_id": "S06",
      "name": "Greentree Agreement (AU copy)",
      "issuer": "African Union",
      "doc_no": "cn-agreement-12-06-2006",
      "url": "https://www.peaceau.org/uploads/cn-agreement-12-06-2006.pdf",
      "published_at": "2006-06-12",
      "confidence": "A",
      "quote": "\"It shall be composed of representatives of Cameroon, Nigeria, the United Nations and the witness States\"",
      "locator": "混合委员会条款",
      "status": "verified"
    }
  ],
  "facts": [
    {
      "fact_id": "F01",
      "text": "2002-10-10 ICJ 就喀麦隆—尼日利亚陆地与海洋边界作出判决",
      "type": "事实",
      "source_id": "S05",
      "quote": "\"Land and Maritime Boundary between Cameroon and Nigeria\"",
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
      "text": "2006-06-12 两国在 Greentree 签署执行协定",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"signed ... 12 June 2006 at Greentree\"",
      "applies_to": [
        "I2"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F03",
      "text": "协定要求尼日利亚 60 天内撤军",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"within a sixty day time frame\"",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F04",
      "text": "移交后喀麦隆保障当地尼日利亚居民权利",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"guarantees the fundamental rights and freedoms\"",
      "applies_to": [
        "I3"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F05",
      "text": "设混合委员会，含联合国与见证国",
      "type": "事实",
      "source_id": "S06",
      "quote": "\"representatives of Cameroon, Nigeria, the United Nations and the witness States\"",
      "applies_to": [
        "I5"
      ],
      "usable_by": "all"
    }
  ],
  "timeline": [
    {
      "date": "2002-10-10",
      "event": "国际法院就喀麦隆—尼日利亚陆地与海洋边界作出判决",
      "source_id": "S05"
    },
    {
      "date": "2002-11",
      "event": "联合国推动成立喀麦隆—尼日利亚混合委员会（具体日待核实）",
      "source_id": "S06"
    },
    {
      "date": "2006-06-12",
      "event": "两国在纽约 Greentree 签署执行协定",
      "source_id": "S01"
    },
    {
      "date": "2006-06-13",
      "event": "联合国秘书长向安理会转交 Greentree 协定",
      "source_id": "S02"
    }
  ],
  "events": [
    {
      "event_id": "EV-01",
      "title": "ICJ 边界判决",
      "date": "2002-10-10",
      "actors": [
        "ng",
        "cm"
      ],
      "issue_ids": [
        "I4"
      ],
      "source_id": "S05",
      "effects": {
        "cm": {
          "interest": 1,
          "image": 1
        },
        "ng": {
          "interest": -1
        }
      },
      "text": "国际法院就喀麦隆—尼日利亚陆地与海洋边界作出判决，巴卡西半岛主权归喀麦隆，为后续撤军与移交设定法律基线。",
      "flavor": "法槌落下",
      "art": "assets/events/EV-01.jpg"
    },
    {
      "event_id": "EV-02",
      "title": "混合委员会成立",
      "date": "2002-11-01",
      "actors": [
        "ng",
        "cm"
      ],
      "issue_ids": [
        "I5"
      ],
      "source_id": "S06",
      "effects": {
        "ng": {
          "trust": 1
        },
        "cm": {
          "trust": 1
        }
      },
      "text": "联合国推动成立喀麦隆—尼日利亚混合委员会，双方与见证国在监督撤军、勘界与居民安置上开始技术对接。",
      "flavor": "第三方入场",
      "art": "assets/events/EV-02.jpg"
    },
    {
      "event_id": "EV-03",
      "title": "撤军时限谈判",
      "date": "2005-06-01",
      "actors": [
        "ng",
        "cm"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S01",
      "effects": {
        "ng": {
          "trust": -1
        },
        "cm": {
          "interest": -1
        }
      },
      "text": "围绕尼日利亚撤军时限与过渡行政安排，双方在 30–120 天区间反复拉锯，喀方要快、尼方要体面与居民保障。",
      "flavor": "天数就是筹码",
      "art": "assets/events/EV-03.jpg"
    },
    {
      "event_id": "EV-04",
      "title": "居民权利方案",
      "date": "2006-03-01",
      "actors": [
        "ng",
        "cm"
      ],
      "issue_ids": [
        "I3"
      ],
      "source_id": "S01",
      "effects": {
        "ng": {
          "interest": 1
        },
        "cm": {
          "trust": 1
        }
      },
      "text": "双方就巴卡西居民财产、居留与安全保障磋商，尼方要求明确保障，喀方要求主权不被稀释，形成财产+居留组合。",
      "flavor": "人心比土地重",
      "art": "assets/events/EV-04.jpg"
    },
    {
      "event_id": "EV-05",
      "title": "Greentree 签署",
      "date": "2006-06-12",
      "actors": [
        "ng",
        "cm"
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
        "ng": {
          "trust": 2,
          "image": 1
        },
        "cm": {
          "trust": 2,
          "image": 1
        }
      },
      "text": "两国总统在联合国秘书长见证下签署《格林特里协定》，以 60 天撤军、居民权利与混合委员会监督一揽子解决巴卡西交接。",
      "flavor": "握手移交",
      "art": "assets/events/EV-05.jpg"
    }
  ],
  "endings": [
    {
      "ending_id": "E01",
      "title": "格林特里协定签署",
      "type": "full",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "<=",
            "value": 90
          },
          "I2": {
            "op": "in",
            "value": [
              "O1",
              "O2"
            ]
          },
          "I3": {
            "op": "in",
            "value": [
              "O2",
              "O3"
            ]
          },
          "I4": {
            "op": "in",
            "value": [
              "O1",
              "O2"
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
      "summary": "尼日利亚在 60 天撤军框架内获得居民保障，喀麦隆实现主权移交。",
      "epilogue": "2006-06-12 的《格林特里协定》把 60 天撤军、移交后居民基本权利保障、混合委员会监督与边界核对写成执行安排。尼日利亚体面撤出，喀麦隆取得主权，混合委员会把联合国与见证国纳入监督。",
      "unlock_hint": "撤军时限、居民保障与监督同时落定",
      "rarity": "common"
    },
    {
      "ending_id": "E02",
      "title": "只移交不等居民安排",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "<=",
            "value": 90
          },
          "I2": {
            "op": "in",
            "value": [
              "O1",
              "O2"
            ]
          },
          "I3": {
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
      "summary": "主权移交与撤军先行，居民权利只给最低安排。",
      "epilogue": "双方把撤军与移交先行写入，居民权利只留下最低限度。喀麦隆拿到主权，尼日利亚拿到撤军台阶，但巴卡西居民财产与居留问题没有解决，执行阶段仍会争议。",
      "unlock_hint": "先移交，居民权利后补",
      "rarity": "common"
    },
    {
      "ending_id": "E03",
      "title": "居民保障优先、移交分阶段",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "<=",
            "value": 120
          },
          "I2": {
            "op": "in",
            "value": [
              "O2",
              "O3"
            ]
          },
          "I3": {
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
      "summary": "居民权利与分阶段移交落定，撤军时限与监督留待后续。",
      "epilogue": "双方把居民财产、居留与安全安排写入，移交改为分阶段；撤军时限被放宽，国际监督机制没有同步确定。协议更人道，但执行时间表与监督仍有缺口。",
      "unlock_hint": "先保居民，移交分阶段",
      "rarity": "common"
    },
    {
      "ending_id": "E04",
      "title": "巴卡西谈判僵局",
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
      "summary": "撤军时限与居民权利互不相让，谈判陷入僵局。",
      "epilogue": "尼日利亚坚持更长撤军时限与居民保障，喀麦隆坚持 ICJ 判决与快速移交，双方都不愿让步。Greentree 会谈未能形成协定，巴卡西交接继续悬置。",
      "unlock_hint": "谈判陷入僵局",
      "rarity": "common"
    },
    {
      "ending_id": "E05",
      "title": "尼日利亚拒签",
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
      "summary": "尼日利亚拒绝在居民权利未定的文本上签字。",
      "epilogue": "尼日利亚代表团退出签署，认为文本会把巴卡西居民置于无保障境地。喀麦隆继续主张执行 ICJ 判决，双方关系重新紧张。",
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
      "summary": "谈判拖到 2006-06-12，协定未能按时签署。",
      "epilogue": "Greentree 的签署窗口耗尽，双方只留下技术层面的边界清单。撤军与移交没有新时间表，巴卡西问题继续依赖国际压力。",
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
      "leverage": "撤军时限是尼日利亚的体面问题、喀麦隆的安全问题；60 天是协定原文，30–120 是谈判区间。",
      "common_mistake": "一上来就要求 30 天撤军，尼日利亚会把它当成主权羞辱并拒签。",
      "specific_advice": "先接受 60 天，换 I3=O2（财产+居留）与 I5=O2（混合委员会）。",
      "if_rejected": "若尼日利亚坚持 90 天，就退到 90 并加 I3=O3（全面保障）。",
      "red_flag": "尼日利亚只谈居民权利却拒绝任何撤军时限，说明它在拖延执行。"
    },
    {
      "issue_id": "I2",
      "leverage": "移交与过渡行政是喀麦隆最在意的执行安排；立即移交（O1）是喀方目标，过渡期（O2）是尼方要的价格。",
      "common_mistake": "接受无限期分阶段移交，喀麦隆国内会认为主权落空。",
      "specific_advice": "用 I2=O2 换 I1=60 天与 I3=O2，让双方都有台阶。",
      "if_rejected": "若尼日利亚坚持 O3，就把它降为 O2 并给 I5=O2 监督。",
      "red_flag": "尼日利亚要求无限期过渡却说不出时间表，喀麦隆会转向拒签。"
    },
    {
      "issue_id": "I3",
      "leverage": "居民权利是尼日利亚的国内底线，也是国际人权压力点；O2「财产+居留」是 Greentree 的历史落点。",
      "common_mistake": "只给 O1 最低保障，尼日利亚无法向巴卡西居民交代。",
      "specific_advice": "用 I3=O2 换 I1≤60 与 I2=O1/O2；喀麦隆可换得 I5=O2。",
      "if_rejected": "若喀麦隆只肯给 O1，尼日利亚就要求 I1=90 天与 I5=O3。",
      "red_flag": "喀麦隆把居民权利说成主权问题、拒绝任何具体保障，尼日利亚会退出。"
    },
    {
      "issue_id": "I4",
      "leverage": "边界标记与地图核对是低成本的技术条款；按 ICJ 图（O1）对喀麦隆有利，联合勘界（O2）给尼日利亚台阶。",
      "common_mistake": "把 I4 与主权归属混为一谈，忽略它只是执行技术问题。",
      "specific_advice": "用 I4=O2（联合勘界）换 I5=O2（混合委员会），满足双方体面。",
      "if_rejected": "若喀麦隆坚持 O1，就用 I5=O2 或 I3=O2 换取尼日利亚接受。",
      "red_flag": "尼日利亚要求在 I4 上引入第三方核查（O3），喀麦隆会认为判决被质疑。"
    },
    {
      "issue_id": "I5",
      "leverage": "国际监督机制是双方都能接受的执行保障，但形式敏感：联合国观察（O1）、混合委员会（O2）与见证国小组（O3）。",
      "common_mistake": "把监督机制写成单方观察，另一方会认为是在监视自己。",
      "specific_advice": "用 I5=O2（混合委员会，含联合国与见证国）换 I1=60 与 I4=O2。",
      "if_rejected": "若尼日利亚拒绝 O2，就退到 O1（联合国观察）并给 I1=90。",
      "red_flag": "尼日利亚要求监督机制排除联合国，喀麦隆会担心执行失去国际见证。"
    }
  ]
};
