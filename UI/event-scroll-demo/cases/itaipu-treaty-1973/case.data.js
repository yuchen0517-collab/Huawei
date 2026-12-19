/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */
(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})["itaipu-treaty-1973"] = {
  "meta": {
    "case_id": "itaipu-treaty-1973",
    "title": "1973·伊泰普条约：电价、共管治理与边界和解的交换",
    "type": "historical",
    "case_type_label": "史料局·双边",
    "timeframe": "1966（伊瓜苏纪要）至 1973-04-26",
    "decision_point": "1973-04-26 巴西—巴拉圭签署《伊泰普条约》",
    "max_rounds": 8,
    "relationships_initial": {
      "br": {
        "py": 55
      },
      "py": {
        "br": 45
      }
    },
    "seats": [
      {
        "party_id": "br",
        "label": "巴西联邦共和国",
        "player_selectable": true
      },
      {
        "party_id": "py",
        "label": "巴拉圭共和国",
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
        "label": "先谈电价还是先谈共管治理",
        "options": [
          "先电价",
          "先治理",
          "同步"
        ]
      },
      {
        "round": 5,
        "label": "装机与机组投运节奏",
        "options": [
          "分阶段",
          "一次到位",
          "延后"
        ]
      },
      {
        "round": 7,
        "label": "边界表述与生态补偿",
        "options": [
          "维持现状",
          "明确界河",
          "联合委员会"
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
        "售电价格与收益分配": 0.035,
        "装机与机组投运节奏": 14000,
        "共管公司治理与人事": "O2",
        "边界与领土表述": "O2",
        "水库环境与淹没补偿": "O2"
      },
      "passed_clauses": [
        "售电价格与收益分配",
        "装机与机组投运节奏",
        "共管公司治理与人事",
        "边界与领土表述",
        "水库环境与淹没补偿"
      ],
      "signatories": [
        "br",
        "py"
      ]
    }
  },
  "background": "1966 年巴西与巴拉圭签署伊瓜苏纪要，同意共同开发巴拉那河水能。1973 年 4 月 26 日两国签署《伊泰普条约》，设立由两国共管的伊泰普公司，在界河上建设当时世界最大的水电站。巴西要稳定电力与统一调度，巴拉圭要更高售电收益、电价与主权可见度，并关注边界与淹没区。本轮为 1973-04-26 签署前夜的封闭式双边磋商。",
  "assumptions": [
    {
      "assumption_id": "A1",
      "text": "I1 电价与 I5 生态补偿为可玩性参数，不是历史条约数字；I2 的 14,000 MW 来自 Itaipu 官方（20 台 700 MW 机组）。",
      "reason": "选题卡已注明电价/收益数值为区间示意；装机数据有官方来源。",
      "affects": [
        "I1",
        "I2",
        "I5"
      ]
    },
    {
      "assumption_id": "A2",
      "text": "历史回放按条约签署时的基本安排收口：对等共管（O2）、明确界河（O2）、标准生态补偿（O2）、14,000 MW、电价取中点 0.035 的示意参数。",
      "reason": "游戏需要可判定的历史最终条款；条约原文未给逐项电价数值，故只给示意参数并在结论中注明。",
      "affects": [
        "I1",
        "I2",
        "I3",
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
      "party_id": "br",
      "name": "巴西联邦共和国",
      "role_label": "巴西",
      "public": {
        "institution": "联邦政府 / 矿业与能源部、外交部",
        "position": "要确保电力供应与上游开发，主张共管公司与统一调度",
        "position_highlights": [
          "确保电力供应与上游开发",
          "主张共管公司与统一调度"
        ],
        "style": "以稳定电力与统一调度为核心，用治理对等换成本可控的电价",
        "public_constraints": [
          "工业负荷与上游开发需要稳定电力供应",
          "不接受过高电价与收益分成",
          "共管公司治理不能完全让渡控制权",
          "边界表述不能引发新的领土争议"
        ],
        "key_quotes": [
          {
            "source_id": "S01",
            "text": "directly created by the Treaty between Brazil and Paraguay on April 26, 1973"
          },
          {
            "source_id": "S02",
            "text": "partnership between the governments of Brazil and Paraguay ... started in 1974"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": 0.03,
            "weight": 0.25,
            "direction": "lower_better"
          },
          {
            "issue_id": "I2",
            "target": 14000,
            "weight": 0.2,
            "direction": "higher_better"
          },
          {
            "issue_id": "I3",
            "target": "O1",
            "weight": 0.2,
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
            "target": "O1",
            "weight": 0.2,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I1",
            "op": "max",
            "value": 0.04,
            "hard": true,
            "reason": "电价高于 0.040 将挤压巴西工业用电成本"
          },
          {
            "issue_id": "I2",
            "op": "min",
            "value": 10000,
            "hard": true,
            "reason": "装机不能低于 10,000 MW，否则无法保障负荷"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": true,
            "reason": "不接受轮值共管（O3）架空巴西调度"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "尊重现有边界表述"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "环境补偿不能推到巴西无法承受的水平"
          }
        ],
        "batna": {
          "utility": 55,
          "description": "维持伊瓜苏纪要后的双边协商，暂不签约，继续推进本国电力项目。",
          "basis": "巴西体量大、电力需求强，但巴拉那河水能的替代成本高。"
        },
        "hidden_task": "用共管公司与统一调度锁定电力供应，同时把电价压在可承受区间。",
        "priority_ranking": [
          "I1",
          "I2",
          "I3",
          "I4",
          "I5"
        ],
        "win_condition": "I1 ≤ 0.040 且 I3 为 O1/O2，I2 ≥ 10,000。"
      }
    },
    {
      "party_id": "py",
      "name": "巴拉圭共和国",
      "role_label": "巴拉圭",
      "public": {
        "institution": "政府 / 公共工程与外交部",
        "position": "要更高售电收益、电价与主权可见度，关注边界与淹没区",
        "position_highlights": [
          "更高售电收益、电价与主权可见度",
          "关注边界与淹没区"
        ],
        "style": "以售电收益与主权体面为锚，用边界与治理问题换电价和补偿",
        "public_constraints": [
          "电力出口收益是国内财政支柱",
          "共管公司人事必须对等或轮值",
          "边界与淹没区补偿必须写入文本",
          "国内舆论不接受只做卖电附庸"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "partnership between the governments of Brazil and Paraguay ... started in 1974"
          },
          {
            "source_id": "S03",
            "text": "Itaipu Dam ... on the Paraná River between Brazil and Paraguay"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": 0.05,
            "weight": 0.3,
            "direction": "higher_better"
          },
          {
            "issue_id": "I2",
            "target": 7000,
            "weight": 0.15,
            "direction": "lower_better"
          },
          {
            "issue_id": "I3",
            "target": "O2",
            "weight": 0.2,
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
            "target": "O3",
            "weight": 0.2,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I1",
            "op": "min",
            "value": 0.035,
            "hard": true,
            "reason": "电价不能低于现阶段 0.035 的示意水平"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "不接受巴西单方主导（O1）"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "边界表述至少应明确界河或设联合委员会"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "淹没区补偿不能只给最低标准"
          }
        ],
        "batna": {
          "utility": 30,
          "description": "不接受条约，继续寻求对巴拉圭更有利的电力出口安排。",
          "basis": "巴拉圭电力出口的单一最大买家是巴西，替代市场有限。"
        },
        "hidden_task": "把电价与收益抬上去，并让共管公司治理对等、边界表述明确。",
        "priority_ranking": [
          "I1",
          "I3",
          "I5",
          "I4",
          "I2"
        ],
        "win_condition": "I1 ≥ 0.040 且 I3 为 O2/O3，I4 为 O2/O3。"
      }
    }
  ],
  "issues": [
    {
      "issue_id": "I1",
      "name": "售电价格与收益分配",
      "type": "numeric",
      "unit": "美元/千瓦时或指数",
      "range": {
        "min": 0.02,
        "max": 0.06,
        "step": 0.005
      },
      "initial": 0.035,
      "description": "巴拉圭要更高电价与收益份额"
    },
    {
      "issue_id": "I2",
      "name": "装机与机组投运节奏",
      "type": "numeric",
      "unit": "MW",
      "range": {
        "min": 7000,
        "max": 14000,
        "step": 1000
      },
      "initial": 14000,
      "description": "分期投运与两国份额"
    },
    {
      "issue_id": "I3",
      "name": "共管公司治理与人事",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "巴西主导",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "对等共管",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "轮值",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "巴拉圭要对称话语权"
    },
    {
      "issue_id": "I4",
      "name": "边界与领土表述",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "维持现状",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "明确界河",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "设联合委员会",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "历史边界争议需一并处理"
    },
    {
      "issue_id": "I5",
      "name": "水库环境与淹没补偿",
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
          "label": "标准",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "强化生态",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "淹没区与生态保护"
    }
  ],
  "sources": [
    {
      "source_id": "S01",
      "name": "Itaipu — Legal nature / Treaty of Itaipu",
      "issuer": "Itaipu Binacional",
      "doc_no": "",
      "url": "https://www.itaipu.gov.br/en/itaipu/itaipu-treaty",
      "published_at": "1973-04-26",
      "confidence": "A",
      "quote": "\"directly created by the Treaty between Brazil and Paraguay on April 26, 1973\"",
      "locator": "Legal nature 段",
      "status": "verified"
    },
    {
      "source_id": "S02",
      "name": "Itaipu — The company / The powerplant",
      "issuer": "Itaipu Binacional",
      "doc_no": "",
      "url": "https://www.itaipu.gov.br/en",
      "published_at": "",
      "confidence": "A",
      "quote": "\"partnership between the governments of Brazil and Paraguay ... started in 1974\"",
      "locator": "The company 段",
      "status": "verified"
    },
    {
      "source_id": "S03",
      "name": "Itaipu Dam",
      "issuer": "Encyclopaedia Britannica",
      "doc_no": "",
      "url": "https://www.britannica.com/topic/Itaipu-Dam",
      "published_at": "",
      "confidence": "B",
      "quote": "\"Itaipu Dam ... on the Paraná River between Brazil and Paraguay\"",
      "locator": "条首",
      "status": "verified"
    },
    {
      "source_id": "S04",
      "name": "Itaipu Dam",
      "issuer": "Wikipedia",
      "doc_no": "",
      "url": "https://en.wikipedia.org/wiki/Itaipu_Dam",
      "published_at": "",
      "confidence": "B",
      "quote": "\"Itaipu Dam is a hydroelectric dam on the Paraná River\"",
      "locator": "首段",
      "status": "verified"
    },
    {
      "source_id": "S05",
      "name": "Act of Iguaçu / Treaty of Itaipu references",
      "issuer": "Itaipu Binacional",
      "doc_no": "",
      "url": "https://www.itaipu.gov.br/en/itaipu/itaipu-treaty",
      "published_at": "1966",
      "confidence": "A",
      "quote": "\"Previously, both countries had already signed the Act of Iguaçu\"",
      "locator": "Legal nature 段",
      "status": "verified"
    }
  ],
  "facts": [
    {
      "fact_id": "F01",
      "text": "1966 年两国签署伊瓜苏纪要，同意合作开发巴拉那河",
      "type": "事实",
      "source_id": "S05",
      "quote": "\"signed the Act of Iguaçu, agreeing to explore the Paraná River\"",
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
      "text": "1973-04-26 签署《伊泰普条约》建立共管实体",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"Treaty between Brazil and Paraguay on April 26, 1973\"",
      "applies_to": [
        "I3"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F03",
      "text": "电站位于巴拉那河两国边界",
      "type": "事实",
      "source_id": "S02",
      "quote": "\"located at the Paraná River, the border between the two countries\"",
      "applies_to": [
        "I4"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F04",
      "text": "共 20 台 700MW 机组、总装机 14GW",
      "type": "事实",
      "source_id": "S02",
      "quote": "\"20 generating units of 700 Megawatts ... 14,000 Megawatts\"",
      "applies_to": [
        "I2"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F05",
      "text": "两国各占一半电力",
      "type": "事实",
      "source_id": "S02",
      "quote": "\"belongs equally to Brazil and Paraguay\"",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    }
  ],
  "timeline": [
    {
      "date": "1966-06-22",
      "event": "两国签署伊瓜苏纪要，同意共同开发巴拉那河水能（具体日待核实）",
      "source_id": "S05"
    },
    {
      "date": "1973-04-26",
      "event": "巴西与巴拉圭签署《伊泰普条约》",
      "source_id": "S01"
    },
    {
      "date": "1974",
      "event": "伊泰普公司成立",
      "source_id": "S02"
    }
  ],
  "events": [
    {
      "event_id": "EV-01",
      "title": "伊瓜苏纪要签署",
      "date": "1966-06-22",
      "actors": [
        "br",
        "py"
      ],
      "issue_ids": [
        "I2",
        "I4"
      ],
      "source_id": "S05",
      "effects": {
        "br": {
          "trust": 1,
          "interest": 1
        },
        "py": {
          "trust": 1,
          "interest": 1
        }
      },
      "text": "两国签署伊瓜苏纪要，同意共同开发巴拉那河水能，为后续条约与共管公司奠定政治基础，也把历史边界争议纳入一揽子框架。",
      "flavor": "一纸纪要开场",
      "art": "assets/events/EV-01.jpg"
    },
    {
      "event_id": "EV-02",
      "title": "技术方案对接",
      "date": "1970-06-01",
      "actors": [
        "br",
        "py"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S02",
      "effects": {
        "br": {
          "interest": 1
        },
        "py": {
          "interest": 1
        }
      },
      "text": "双方工程与电力团队就坝址、装机与送电方案对接，巴西关注负荷中心，巴拉圭关注本地用电与售电收益。",
      "flavor": "图纸上的博弈",
      "art": "assets/events/EV-02.jpg"
    },
    {
      "event_id": "EV-03",
      "title": "条约文本谈判",
      "date": "1972-09-01",
      "actors": [
        "br",
        "py"
      ],
      "issue_ids": [
        "I3",
        "I4"
      ],
      "source_id": "S01",
      "effects": {
        "br": {
          "trust": -1
        },
        "py": {
          "trust": -1
        }
      },
      "text": "双方就共管公司治理、人事对等与界河表述反复磋商，巴拉圭要求对等话语权，巴西要求调度效率。",
      "flavor": "对等还是效率",
      "art": "assets/events/EV-03.jpg"
    },
    {
      "event_id": "EV-04",
      "title": "附件与财务安排",
      "date": "1973-03-01",
      "actors": [
        "br",
        "py"
      ],
      "issue_ids": [
        "I1",
        "I5"
      ],
      "source_id": "S01",
      "effects": {
        "br": {
          "interest": 1
        },
        "py": {
          "interest": 1,
          "trust": 1
        }
      },
      "text": "附件就售电、财务与环境补偿作出安排，电价与收益分配成为最后争议点，双方以分期投运与生态补偿换取平衡。",
      "flavor": "电价最后一公里",
      "art": "assets/events/EV-04.jpg"
    },
    {
      "event_id": "EV-05",
      "title": "巴西利亚签署",
      "date": "1973-04-26",
      "actors": [
        "br",
        "py"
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
        "br": {
          "trust": 2,
          "image": 1
        },
        "py": {
          "trust": 2,
          "image": 1
        }
      },
      "text": "巴西与巴拉圭签署《伊泰普条约》，以共管公司、电力分配与边界和解一揽子解决，结束本轮谈判。",
      "flavor": "签字定共管",
      "art": "assets/events/EV-05.jpg"
    }
  ],
  "endings": [
    {
      "ending_id": "E01",
      "title": "伊泰普条约签署",
      "type": "full",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "<=",
            "value": 0.04
          },
          "I2": {
            "op": ">=",
            "value": 12000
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
      "summary": "巴西与巴拉圭以对等共管、明确界河、标准生态补偿与 14,000 MW 装机签署条约。",
      "epilogue": "1973-04-26 的《伊泰普条约》设立由两国共管的伊泰普公司，在巴拉那河界河上建设 20 台 700 MW 机组、总装机 14,000 MW 的水电站。电力由两国各占一半；边界与淹没区安排写入配套文本。电价档位是本局示意参数，不是历史条约数字。",
      "unlock_hint": "对等共管、界河与装机同时落定",
      "rarity": "common"
    },
    {
      "ending_id": "E02",
      "title": "电力购售安排先行",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "<=",
            "value": 0.045
          },
          "I2": {
            "op": ">=",
            "value": 10000
          },
          "I3": {
            "op": "in",
            "value": [
              "O1",
              "O2"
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
      "summary": "先签电力购售与装机安排，共管治理与边界留待后续。",
      "epilogue": "双方先把电力购售、装机与技术调度写成安排，共管公司治理与边界表述没有一并解决。巴拉圭拿到部分收益，但主权与边界问题被推后；巴西拿到电力供应的确定性，却留下治理争议。",
      "unlock_hint": "先锁电力，治理后谈",
      "rarity": "common"
    },
    {
      "ending_id": "E03",
      "title": "共管与边界一揽子",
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
              "O3"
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
      "summary": "共管治理、边界表述与生态补偿落定，电价与装机仍留白。",
      "epilogue": "双方把共管公司治理、界河表述与淹没区补偿写进文本，巴拉圭得到主权体面与生态安排；但电价与装机节奏没有同时锁定。协议留下了收入分配的下一轮争议。",
      "unlock_hint": "先解决治理与边界，电价后谈",
      "rarity": "common"
    },
    {
      "ending_id": "E04",
      "title": "伊泰普谈判僵局",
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
      "summary": "电价与共管治理互不相让，谈判陷入僵局。",
      "epilogue": "巴西坚持低电价与调度权，巴拉圭坚持高收益与对等治理，双方都不愿先让。条约未能签署，巴拉那河水能开发停在纪要阶段。",
      "unlock_hint": "谈判陷入僵局",
      "rarity": "common"
    },
    {
      "ending_id": "E05",
      "title": "巴拉圭拒签",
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
      "summary": "巴拉圭拒绝在只给卖电地位的文本上签字。",
      "epilogue": "巴拉圭代表团退出签署，认为条约会让它沦为巴西的卖电附庸。巴西继续推进本国电力规划，双边关系进入冷却期。",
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
      "summary": "谈判拖到 1973-04-26，条约未能按时签署。",
      "epilogue": "签署窗口耗尽，双方只留下技术附件。伊泰普工程的政治时刻被错过，电价与治理问题被推回下一轮谈判。",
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
      "leverage": "电价是巴拉圭的现金流，也是巴西的成本；用 I3 治理对等或 I5 生态补偿换 I1 的档位。",
      "common_mistake": "只盯装机容量，忽略电价与收益分配；巴拉圭最敏感的是收入。",
      "specific_advice": "先把 I1 放到 0.035–0.040 的中间带，换巴拉圭在 I3=O2。",
      "if_rejected": "若巴拉圭坚持 0.050，就退到 I1=0.040 并给 I5=O2（标准补偿）。",
      "red_flag": "巴西把电价压到 0.020 却要求对等共管，巴拉圭会认为没有收益空间。"
    },
    {
      "issue_id": "I2",
      "leverage": "装机节奏影响融资与投运，巴西要一次到位，巴拉圭担心债务与电力消纳。",
      "common_mistake": "把 I2 当成纯工程问题，不与电价、治理挂钩。",
      "specific_advice": "用 I2=14,000 换巴拉圭在 I1≤0.040 和 I3=O2 上接受。",
      "if_rejected": "若巴拉圭要求分阶段，就接受 I2=10,000 并把它与 I5 生态补偿绑定。",
      "red_flag": "巴西只谈满装机却不肯承担融资与环境成本，巴拉圭会拖延签字。"
    },
    {
      "issue_id": "I3",
      "leverage": "伊泰普公司治理是巴拉圭的主权体面问题；O2 对等共管是历史落点。",
      "common_mistake": "把治理写成巴西主导（O1），再好的电价也难让巴拉圭签字。",
      "specific_advice": "用 I3=O2 换巴拉圭在 I1 上接受较低电价，是核心对价。",
      "if_rejected": "若巴西坚持 O1，就改给 I5=O3 与 I4=O2，换取巴拉圭在治理上让步。",
      "red_flag": "巴西要求人事全由自己控制，巴拉圭会拿边界与补偿问题反击。"
    },
    {
      "issue_id": "I4",
      "leverage": "边界表述是低成本但高敏感的条款；明确界河（O2）能换取巴拉圭在其他条款的配合。",
      "common_mistake": "把边界当成已经解决的问题，忽略巴拉圭国内对主权表述的要求。",
      "specific_advice": "用 I4=O2 换 I5=O2（标准补偿），或换 I1 的让步。",
      "if_rejected": "若巴西不愿明确界河，就退到 I4=O1 并给 I5=O3 作为补偿。",
      "red_flag": "巴西坚持维持现状又拒绝任何补偿，巴拉圭会把边界问题政治化。"
    },
    {
      "issue_id": "I5",
      "leverage": "淹没区与生态补偿是巴拉圭最容易动员国内舆论的条款；I5=O2 是历史落点。",
      "common_mistake": "把生态补偿当成可忽略的附件，最后在环保与移民问题上被卡住。",
      "specific_advice": "用 I5=O2 换 I4=O2，或用 I5=O3 换 I1/I3 的让步。",
      "if_rejected": "若巴西只肯给 O1，就退到 I5=O1 并坚持 I1≥0.040。",
      "red_flag": "巴西只给最低补偿却要求满装机，巴拉圭会认为风险全部由自己承担。"
    }
  ]
};
