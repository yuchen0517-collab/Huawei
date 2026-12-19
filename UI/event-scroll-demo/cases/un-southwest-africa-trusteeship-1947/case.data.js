/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */
(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})["un-southwest-africa-trusteeship-1947"] = {
  "meta": {
    "case_id": "un-southwest-africa-trusteeship-1947",
    "title": "1947·西南非洲托管问题：合并、监督与自决的 2/3 表决",
    "type": "historical",
    "case_type_label": "史料局·多边",
    "timeframe": "1947-09-16 至 1947-11-01",
    "decision_point": "1947-11-01 联大第 2 届 C.4，A/PV.105 表决通过（41-10-4）",
    "max_rounds": 9,
    "relationships_initial": {
      "za": {
        "uk": 65,
        "us": 35,
        "su": 15,
        "in": 20,
        "eg": 25
      },
      "uk": {
        "za": 65,
        "us": 65,
        "su": 15,
        "in": 40,
        "eg": 35
      },
      "us": {
        "za": 35,
        "uk": 65,
        "su": 15,
        "in": 45,
        "eg": 35
      },
      "su": {
        "za": 15,
        "uk": 15,
        "us": 15,
        "in": 45,
        "eg": 40
      },
      "in": {
        "za": 20,
        "uk": 40,
        "us": 45,
        "su": 45,
        "eg": 50
      },
      "eg": {
        "za": 25,
        "uk": 35,
        "us": 35,
        "su": 40,
        "in": 50
      }
    },
    "seats": [
      {
        "party_id": "za",
        "label": "南非联邦",
        "player_selectable": true
      },
      {
        "party_id": "uk",
        "label": "英国",
        "player_selectable": true
      },
      {
        "party_id": "us",
        "label": "美国",
        "player_selectable": true
      },
      {
        "party_id": "su",
        "label": "苏联",
        "player_selectable": true
      },
      {
        "party_id": "in",
        "label": "印度",
        "player_selectable": true
      },
      {
        "party_id": "eg",
        "label": "埃及",
        "player_selectable": true
      }
    ],
    "vote_rule": {
      "mode": "two_thirds_present_voting",
      "threshold": 0.6667,
      "veto": []
    },
    "decision_nodes": [
      {
        "round": 3,
        "label": "先谈是否提交托管协定还是先谈合并",
        "options": [
          "先托管",
          "先合并",
          "同步"
        ]
      },
      {
        "round": 5,
        "label": "国际监督强度",
        "options": [
          "无",
          "年度报告",
          "实地视察"
        ]
      },
      {
        "round": 7,
        "label": "自决时间表",
        "options": [
          "无",
          "分阶段",
          "明确年限"
        ]
      }
    ],
    "briefing_source_ids": [
      "S01",
      "S02",
      "S03",
      "S04",
      "S06"
    ],
    "historical": {
      "ending_id": "E01",
      "terminal_type": "FULL_AGREEMENT",
      "clause_values": {
        "是否提交托管协定": "O3",
        "西南非洲地位": "O2",
        "国际监督与报告": "O2",
        "自决时间表": "O1",
        "领土完整与边界": "O1"
      },
      "passed_clauses": [
        "是否提交托管协定",
        "西南非洲地位",
        "国际监督与报告",
        "自决时间表",
        "领土完整与边界"
      ],
      "signatories": [
        "us",
        "su",
        "in",
        "eg"
      ]
    }
  },
  "background": "1947 年 11 月 1 日，联合国大会第 2 届第四委员会以 41 赞成、10 反对、4 弃权通过第 141(II) 号决议。决议注意到南非决定不推进合并西南非洲、维持现状并继续依委任统治精神管理，同时重申把西南非洲置于托管制度的建议，敦促南非向大会提出托管协定，并授权托管委员会审议南非提交的报告。南非在 1947 年 7 月 23 日的来函中表示不进行合并，但也不接受立即托管。本局把 57 个会员国简化为 6 席，按《宪章》第 18 条第 2 款以出席并投票 2/3 表决。",
  "assumptions": [
    {
      "assumption_id": "A1",
      "text": "真实联大第 2 届有 57 个会员国，本局只取 6 席简化；历史票数 41-10-4 只作规则与史实背景，游戏内多数以 6 席模拟。",
      "reason": "引擎一桌最多 6 席；选题卡已按关键行为体简化。",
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
      "text": "历史回放按 A/RES/141(II) 收口：南非未提交托管协定（I1=O3）、维持委任统治现状（I2=O2）、年度报告交托管委员会审议（I3=O2）、无自决时间表（I4=O1）、领土现状维持（I5=O1）。",
      "reason": "141(II) 正文没有批准托管协定，而是维持托管建议并敦促南非提交；本局按该决议的实际措辞收口。",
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
      "text": "选题卡把 I1 记为 O3「拒绝提交托管协定」；决议原文记南非未执行托管建议、维持现状，本局在历史回放中保留 O3 的选题卡口径。",
      "reason": "南非来函明确不推进合并，但也未提交托管协定；为与选题卡席位立场一致，保留 O3。",
      "affects": [
        "I1",
        "I2"
      ]
    },
    {
      "assumption_id": "A4",
      "text": "本局按选题卡使用 two_thirds_present_voting / 0.6667；6 席 4 赞成 2 反对为 66.7%，引擎取整口径待 C 确认。",
      "reason": "选题卡 8 问门槛测试已注明 4-2 的引擎 ceil 取整问题；本局不自行改票数。",
      "affects": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ]
    },
    {
      "assumption_id": "A5",
      "text": "各方目标权重、红线、BATNA 与成对信任为教学设定；联大多数通过允许反对者不签署，故各方红线记为软红线。",
      "reason": "公开来源没有公布谈判授权与内部权重；硬红线会把未签署方的反对改判为退出。",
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
      "party_id": "za",
      "name": "南非联邦",
      "role_label": "管理国",
      "public": {
        "institution": "联大代表团 / 管理国",
        "position": "拒绝提交托管协定，主张合并西南非洲",
        "position_highlights": [
          "拒绝提交托管协定",
          "主张合并西南非洲"
        ],
        "style": "以合并或至少维持现状为目标，抵住托管与实地视察",
        "public_constraints": [
          "拒绝提交托管协定",
          "坚持合并或至少维持现状",
          "反对任何国际视察",
          "国内选民要求保住西南非洲"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "question of South West Africa"
          },
          {
            "source_id": "S01",
            "text": "A/RES/141(II) ... C.4 25 A/PV.105 01 Nov. 1947 41-10-4"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O3",
            "weight": 0.25,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O1",
            "weight": 0.3,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O1",
            "weight": 0.15,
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
            "weight": 0.15,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受托管或独立 O3"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能现在就提交托管协定 O1"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1"
            ],
            "hard": false,
            "reason": "绝不接受实地视察 O3"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O1"
            ],
            "hard": false,
            "reason": "领土现状不能被国际确认改变"
          }
        ],
        "batna": {
          "utility": 60,
          "description": "继续依委任统治现状管理西南非洲，拒绝国际监督。",
          "basis": "南非实际控制西南非洲并拥有国内支持，但面临国际法院与联大压力。"
        },
        "hidden_task": "顶住国际压力，把合并或至少现状维持写进结果。",
        "priority_ranking": [
          "I2",
          "I1",
          "I3",
          "I5",
          "I4"
        ],
        "win_condition": "I2=O1 且 I1=O3。"
      }
    },
    {
      "party_id": "uk",
      "name": "英国",
      "role_label": "现状维持方",
      "public": {
        "institution": "联大代表团 / 见证与安理会常任",
        "position": "倾向维持现状，关注帝国利益",
        "position_highlights": [
          "倾向维持现状",
          "关注帝国利益"
        ],
        "style": "维持现状与帝国利益，避免与南非或反殖民阵营正面冲突",
        "public_constraints": [
          "避免与南非正面冲突",
          "维持帝国与战略利益",
          "不接受强制托管时间表",
          "避免被反殖民阵营孤立"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "question of South West Africa"
          },
          {
            "source_id": "S01",
            "text": "A/RES/141(II) ... C.4 25 A/PV.105 01 Nov. 1947 41-10-4"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O2",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O2",
            "weight": 0.25,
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
            "target": "O2",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O1",
            "weight": 0.25,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受托管或独立 O3"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受立即提交 O1"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "边界现状不能被国际确认改变"
          }
        ],
        "batna": {
          "utility": 50,
          "description": "维持现状与帝国利益，避免与南非冲突。",
          "basis": "英国与南非有紧密的帝国联系，但也要顾及与英联邦及美国的关系。"
        },
        "hidden_task": "在支持现状与避免被孤立之间留有余地。",
        "priority_ranking": [
          "I2",
          "I1",
          "I5",
          "I4",
          "I3"
        ],
        "win_condition": "I2 为 O1/O2 且 I5=O1。"
      }
    },
    {
      "party_id": "us",
      "name": "美国",
      "role_label": "摇摆席",
      "public": {
        "institution": "联大代表团 / 安理会常任",
        "position": "要求国际监督，反对单方合并",
        "position_highlights": [
          "要求国际监督",
          "反对单方合并"
        ],
        "style": "反对单方合并，用国际监督与反合并立场争取中间票",
        "public_constraints": [
          "反对单方合并",
          "要求国际监督与报告",
          "避免被拖入实地视察",
          "保持与英国及南非的沟通"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "question of South West Africa"
          },
          {
            "source_id": "S04",
            "text": "two-thirds majority"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O1",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O3",
            "weight": 0.25,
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
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受合并入南非 O1"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受无监督 O1"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不能接受南非无限期拖延 O3"
          }
        ],
        "batna": {
          "utility": 45,
          "description": "推动国际监督并反对单方合并，但不愿为托管承担执行成本。",
          "basis": "美国支持反殖民原则，但国内对承担托管义务兴趣有限。"
        },
        "hidden_task": "用国际监督与反合并立场争取中间票。",
        "priority_ranking": [
          "I2",
          "I3",
          "I1",
          "I5",
          "I4"
        ],
        "win_condition": "I2=O3 且 I3 为 O2/O3。"
      }
    },
    {
      "party_id": "su",
      "name": "苏联",
      "role_label": "反对阵营",
      "public": {
        "institution": "联大代表团 / 反对阵营",
        "position": "强烈反对南非合并，要求自决",
        "position_highlights": [
          "强烈反对南非合并",
          "要求自决"
        ],
        "style": "以反殖民与自决为动员口号，推动托管、监督与明确时间表",
        "public_constraints": [
          "要求自决与结束委任统治",
          "反对南非合并",
          "支持实地视察",
          "把西南非洲问题变成反殖民旗帜"
        ],
        "key_quotes": [
          {
            "source_id": "S04",
            "text": "two-thirds majority"
          },
          {
            "source_id": "S02",
            "text": "question of South West Africa"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O1",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O3",
            "weight": 0.25,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O3",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O3",
            "weight": 0.2,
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
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受合并入南非 O1"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受无自决时间表 O1"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不能接受南非继续拒绝提交 O3"
          }
        ],
        "batna": {
          "utility": 25,
          "description": "在联大与托管委员会持续批评南非。",
          "basis": "苏联在反殖民议题上有道义与阵营动员能力，但票数不足以单独形成 2/3。"
        },
        "hidden_task": "把自决与实地视察写进决议。",
        "priority_ranking": [
          "I2",
          "I4",
          "I1",
          "I3",
          "I5"
        ],
        "win_condition": "I2=O3 且 I4=O3。"
      }
    },
    {
      "party_id": "in",
      "name": "印度",
      "role_label": "反殖民集团",
      "public": {
        "institution": "联大代表团 / 反殖民集团",
        "position": "要求托管与自决，是摇摆席",
        "position_highlights": [
          "要求托管与自决",
          "是摇摆席"
        ],
        "style": "在反殖民与英美之间当摇摆票，用自决时间表换谈判空间",
        "public_constraints": [
          "要求托管与自决",
          "支持监督但保留谈判空间",
          "是摇摆票",
          "关注阿拉伯—非洲集团立场"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "question of South West Africa"
          },
          {
            "source_id": "S04",
            "text": "two-thirds majority"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O1",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O3",
            "weight": 0.25,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O3",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O3",
            "weight": 0.2,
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
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受合并入南非 O1"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受无自决时间表 O1"
          }
        ],
        "batna": {
          "utility": 40,
          "description": "在反殖民集团内继续施压，同时保留与英美的沟通。",
          "basis": "印度在亚非集团中有发言权，但需要避免与英美全面对抗。"
        },
        "hidden_task": "在反殖民与英美之间当摇摆票，换取自决时间表。",
        "priority_ranking": [
          "I4",
          "I2",
          "I1",
          "I3",
          "I5"
        ],
        "win_condition": "I4 为 O2/O3 且 I2=O3。"
      }
    },
    {
      "party_id": "eg",
      "name": "埃及",
      "role_label": "阿拉伯—非洲集团",
      "public": {
        "institution": "联大代表团 / 阿拉伯—非洲集团",
        "position": "要求结束委任统治、明确自决",
        "position_highlights": [
          "要求结束委任统治",
          "明确自决"
        ],
        "style": "要求结束委任统治、明确自决，代表阿拉伯—非洲集团立场",
        "public_constraints": [
          "要求结束委任统治",
          "明确自决时间表",
          "关注阿拉伯—非洲集团立场",
          "反对南非合并"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "question of South West Africa"
          },
          {
            "source_id": "S04",
            "text": "two-thirds majority"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O1",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O3",
            "weight": 0.25,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O2",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O3",
            "weight": 0.2,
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
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受合并入南非 O1"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不能接受南非继续拒绝 O3"
          }
        ],
        "batna": {
          "utility": 45,
          "description": "以阿拉伯—非洲集团声援自决。",
          "basis": "埃及在阿拉伯与非洲集团中有动员能力，但对南非直接影响力有限。"
        },
        "hidden_task": "结束委任统治，明确自决时间表。",
        "priority_ranking": [
          "I2",
          "I4",
          "I1",
          "I3",
          "I5"
        ],
        "win_condition": "I2=O3 且 I4=O3。"
      }
    }
  ],
  "issues": [
    {
      "issue_id": "I1",
      "name": "是否提交托管协定",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "提交",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "拖延",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "拒绝",
          "order": 3
        }
      ],
      "initial": "O3",
      "description": "南非拒绝托管"
    },
    {
      "issue_id": "I2",
      "name": "西南非洲地位",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "合并入南非",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "委任统治延续",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "托管/独立",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "合并 vs 自决"
    },
    {
      "issue_id": "I3",
      "name": "国际监督与报告",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "无",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "年度报告",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "实地视察",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "监督强度"
    },
    {
      "issue_id": "I4",
      "name": "自决时间表",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "无",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "分阶段",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "明确年限",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "反殖民阵营要求明确"
    },
    {
      "issue_id": "I5",
      "name": "领土完整与边界",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "维持",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "国际确认",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "并入邻国",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "沃尔维斯湾等争议"
    }
  ],
  "sources": [
    {
      "source_id": "S01",
      "name": "Resolutions adopted at the 2nd session",
      "issuer": "UN Dag Hammarskjöld Library",
      "doc_no": "2nd session table",
      "url": "https://research.un.org/en/docs/ga/quick/regular/2",
      "published_at": "1947",
      "confidence": "A",
      "quote": "\"A/RES/141(II) ... C.4 25 A/PV.105 01 Nov. 1947 41-10-4\"",
      "locator": "表内 141(II) 行",
      "status": "verified"
    },
    {
      "source_id": "S02",
      "name": "Consideration of proposed new trusteeship agreements: question of South West Africa",
      "issuer": "UN General Assembly",
      "doc_no": "A/RES/141(II)",
      "url": "https://undocs.org/A/RES/141(II)",
      "published_at": "1947-11-01",
      "confidence": "A",
      "quote": "\"question of South West Africa\"",
      "locator": "决议标题",
      "status": "verified"
    },
    {
      "source_id": "S03",
      "name": "General Assembly official records, 105th plenary meeting",
      "issuer": "UN General Assembly",
      "doc_no": "A/PV.105",
      "url": "https://undocs.org/A/PV.105",
      "published_at": "1947-11-01",
      "confidence": "A",
      "quote": "\"A/PV.105\"（会议记录）",
      "locator": "记录首页",
      "status": "verified"
    },
    {
      "source_id": "S04",
      "name": "Charter of the United Nations, Article 18",
      "issuer": "United Nations",
      "doc_no": "",
      "url": "https://www.un.org/en/about-us/un-charter",
      "published_at": "1945-06-26",
      "confidence": "A",
      "quote": "\"two-thirds majority\"",
      "locator": "第18条",
      "status": "verified"
    },
    {
      "source_id": "S05",
      "name": "Voting records search, 2nd session",
      "issuer": "UN Digital Library",
      "doc_no": "Voting Data",
      "url": "https://digitallibrary.un.org/search?ln=en&cc=Voting+Data&p=791%3A%5BA2%5D",
      "published_at": "",
      "confidence": "A",
      "quote": "\"Voting Data\"",
      "locator": "检索页",
      "status": "verified"
    },
    {
      "source_id": "S06",
      "name": "Consideration of proposed new trusteeship agreements: question of South West Africa (draft A/422, amended by A/429)",
      "issuer": "UN General Assembly",
      "doc_no": "A/422（经 A/429 修正）",
      "url": "https://undocs.org/A/422",
      "published_at": "1947",
      "confidence": "A",
      "quote": "\"question of South West Africa\"（见 UN 第2届决议表 141(II) 行）",
      "locator": "决议表对应行",
      "status": "verified"
    }
  ],
  "facts": [
    {
      "fact_id": "F01",
      "text": "西南非洲托管问题列入第2届 C.4 议程项25",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"C.4 25\"",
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
      "text": "1947-11-01 以 41-10-4 通过",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"41-10-4\"",
      "applies_to": [
        "I2"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F03",
      "text": "决议标题含 question of South West Africa",
      "type": "事实",
      "source_id": "S02",
      "quote": "\"question of South West Africa\"",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F04",
      "text": "第18条第2款要求重要问题 2/3",
      "type": "事实",
      "source_id": "S04",
      "quote": "\"two-thirds majority\"",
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
      "fact_id": "F05",
      "text": "A/422（经 A/429 修正）为西南非洲托管协定草案，见第2届决议表 141(II) 行",
      "type": "事实",
      "source_id": "S06",
      "quote": "\"question of South West Africa\"",
      "applies_to": [
        "I3"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F06",
      "text": "第2届表决数据可检索",
      "type": "事实",
      "source_id": "S05",
      "quote": "\"Voting Data\"",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "all"
    }
  ],
  "timeline": [
    {
      "date": "1947-07-23",
      "event": "南非致函联合国：不推进合并西南非洲，维持现状",
      "source_id": "S02"
    },
    {
      "date": "1947-09-16",
      "event": "第 2 届联大开幕",
      "source_id": "S01"
    },
    {
      "date": "1947-10",
      "event": "C.4 审议西南非洲托管问题（具体日待核实）",
      "source_id": "S01"
    },
    {
      "date": "1947-11-01",
      "event": "A/PV.105 表决通过 141(II)",
      "source_id": "S01"
    }
  ],
  "events": [
    {
      "event_id": "EV-01",
      "title": "南非拒交托管",
      "date": "1947-09-20",
      "actors": [
        "za",
        "uk"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S02",
      "effects": {
        "za": {
          "trust": 1
        },
        "uk": {
          "trust": 1
        }
      },
      "text": "南非在 C.4 明确拒绝提交西南非洲托管协定，主张将其并入南非，引发反殖民阵营强烈反对，成为全场焦点。",
      "flavor": "拒交即摊牌",
      "art": "assets/events/EV-01.jpg"
    },
    {
      "event_id": "EV-02",
      "title": "西南非洲草案",
      "date": "1947-10-01",
      "actors": [
        "za",
        "in"
      ],
      "issue_ids": [
        "I3"
      ],
      "source_id": "S06",
      "effects": {
        "za": {
          "trust": -1
        },
        "in": {
          "interest": 1
        }
      },
      "text": "西南非洲托管协定草案 A/422（经 A/429 修正）提交 C.4，南非坚持合并，印度等要求实地视察与年度报告，双方僵持。",
      "flavor": "草案成导火索",
      "art": "assets/events/EV-02.jpg"
    },
    {
      "event_id": "EV-03",
      "title": "合并与自决之争",
      "date": "1947-10-15",
      "actors": [
        "za",
        "su",
        "eg"
      ],
      "issue_ids": [
        "I2",
        "I4"
      ],
      "source_id": "S01",
      "effects": {
        "za": {
          "trust": -1
        },
        "su": {
          "interest": 1
        },
        "eg": {
          "interest": 1
        }
      },
      "text": "南非坚持合并，苏联与埃及要求明确自决时间表，英美试图以分阶段措辞折中，票型随辩论分化。",
      "flavor": "合并还是独立",
      "art": "assets/events/EV-03.jpg"
    },
    {
      "event_id": "EV-04",
      "title": "报告义务折中",
      "date": "1947-10-25",
      "actors": [
        "uk",
        "us",
        "in"
      ],
      "issue_ids": [
        "I3",
        "I4"
      ],
      "source_id": "S01",
      "effects": {
        "uk": {
          "trust": 1
        },
        "us": {
          "trust": 1
        },
        "in": {
          "interest": -1
        }
      },
      "text": "英美提出年度报告+分阶段自决的折中方案，印度要求更硬时间表，南非拒绝实地视察，方案悬而未决。",
      "flavor": "折中难落地",
      "art": "assets/events/EV-04.jpg"
    },
    {
      "event_id": "EV-05",
      "title": "全会表决",
      "date": "1947-11-01",
      "actors": [
        "za",
        "uk",
        "us",
        "su",
        "in",
        "eg"
      ],
      "issue_ids": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "source_id": "S03",
      "effects": {
        "us": {
          "trust": 2,
          "image": 1
        },
        "su": {
          "trust": 2,
          "image": 1
        },
        "in": {
          "trust": 2,
          "image": 1
        },
        "eg": {
          "trust": 2,
          "image": 1
        },
        "za": {
          "trust": -1
        },
        "uk": {
          "trust": -1
        }
      },
      "text": "C.4 表决西南非洲托管问题，以 41 赞成、10 反对、4 弃权通过，2/3 门槛按出席并投票 51 计算。",
      "flavor": "41 票过关",
      "art": "assets/events/EV-05.jpg"
    }
  ],
  "endings": [
    {
      "ending_id": "E01",
      "title": "141(II) 通过：维持托管建议",
      "type": "full",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "in",
            "value": [
              "O3"
            ]
          },
          "I2": {
            "op": "in",
            "value": [
              "O2"
            ]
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
              "O1"
            ]
          },
          "I5": {
            "op": "in",
            "value": [
              "O1"
            ]
          }
        },
        "signatories_min": 4,
        "indices": {},
        "flags": []
      },
      "summary": "联大通过 141(II)：南非未提交托管协定，维持现状并继续敦促托管。",
      "epilogue": "1947-11-01 联大第 105 次全体会议以 41 赞成、10 反对、4 弃权通过第 141(II) 号决议。决议注意到南非决定不推进合并、维持现状并继续依委任统治精神管理，重申把西南非洲置于托管制度的建议，敦促南非提出托管协定，并授权托管委员会审议南非提交的报告。南非没有提交协定，措辞保留现状；六席模拟中四席赞成，真实票数仍以大会议事录为准。",
      "unlock_hint": "以 141(II) 维持托管建议与现状",
      "rarity": "common"
    },
    {
      "ending_id": "E02",
      "title": "南非接受托管",
      "type": "full",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "in",
            "value": [
              "O1"
            ]
          },
          "I2": {
            "op": "in",
            "value": [
              "O3"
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
              "O2",
              "O3"
            ]
          }
        },
        "signatories_min": 4,
        "indices": {},
        "flags": []
      },
      "summary": "南非提交托管协定并接受国际监督与自决时间表。",
      "epilogue": "这是未发生的推演结局：南非在联大 2/3 压力下提交托管协定，西南非洲置于国际托管制度，报告义务与自决时间表写入文本。它与 141(II) 的历史结果不同，但展示了反殖民阵营凑足票数后的可能路径。",
      "unlock_hint": "南非提交托管协定并接受监督",
      "rarity": "rare"
    },
    {
      "ending_id": "E03",
      "title": "软决议维持现状",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "in",
            "value": [
              "O2"
            ]
          },
          "I2": {
            "op": "in",
            "value": [
              "O2"
            ]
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
              "O1"
            ]
          },
          "I5": {
            "op": "in",
            "value": [
              "O1"
            ]
          }
        },
        "signatories_min": 4,
        "indices": {},
        "flags": []
      },
      "summary": "以拖延代替提交，维持现状并保留年度报告。",
      "epilogue": "南非没有提交托管协定，但以拖延姿态接受年度报告；联大保留托管建议，没有写入自决时间表。决议比 141(II) 更软，问题被再次推给下一届会议。",
      "unlock_hint": "南非拖延，报告义务维持",
      "rarity": "common"
    },
    {
      "ending_id": "E04",
      "title": "西南非洲表决僵局",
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
      "summary": "合并与自决互不相让，2/3 表决陷入僵局。",
      "epilogue": "南非要合并或至少现状，反殖民阵营要托管与自决，双方都不愿让步。决议没有获得 2/3，西南非洲问题被推回第四委员会。",
      "unlock_hint": "谈判陷入僵局",
      "rarity": "common"
    },
    {
      "ending_id": "E05",
      "title": "反殖民阵营动员否决",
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
      "summary": "反殖民阵营退出协商，动员否决南非的方案。",
      "epilogue": "苏联、印度与埃及把争议升级为对南非合并企图的否决，英国与南非拒绝加码监督。表决失败，西南非洲的法律地位继续悬而未决。",
      "unlock_hint": "一方退出或谈判破裂",
      "rarity": "rare"
    },
    {
      "ending_id": "E06",
      "title": "届会期限耗尽",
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
      "summary": "谈判拖到届会结束，西南非洲案未能表决。",
      "epilogue": "第 2 届联会议程耗尽，双方只留下第四委员会的报告。141(II) 未能形成，托管建议与南非的现状管理并行，问题留给下一届。",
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
        "signatories_min": 4,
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
        "signatories_min": 4,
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
      "leverage": "是否提交托管协定是南非的立场底线，也是反殖民阵营的起点；O1 提交、O2 拖延、O3 拒绝。",
      "common_mistake": "一上来要求南非立即提交托管协定，南非会直接退出谈判。",
      "specific_advice": "先用 I2=O2（维持现状）换 I1=O2（拖延），再谈 I3 报告与 I4 时间表。",
      "if_rejected": "若南非坚持 O3，就把 I1 记为 O3 并换 I3=O2（年度报告）。",
      "red_flag": "南非只肯 O3 却拒绝任何报告义务，反殖民阵营会动员否决。"
    },
    {
      "issue_id": "I2",
      "leverage": "西南非洲地位是全场核心：合并入南非（O1）、委任统治延续（O2）、托管/独立（O3）。",
      "common_mistake": "把 I2 当成程序条款，忽略它决定整个西南非洲的法律地位。",
      "specific_advice": "用 I2=O2 交换 I3=O2（年度报告）与 I4=O2（分阶段自决），是折中路径。",
      "if_rejected": "若南非坚持 O1，就退到 I4=O2 与 I5=O2，换取反殖民阵营不否决。",
      "red_flag": "南非把 I2=O1 说成技术问题却拒绝任何监督，反殖民阵营会退出。"
    },
    {
      "issue_id": "I3",
      "leverage": "国际监督与报告是反殖民阵营最容易量化的条款；南非怕实地视察变成主权审查。",
      "common_mistake": "接受实地视察（O3）却不谈报告义务，南非会认为是在查账。",
      "specific_advice": "用 I3=O2（年度报告）换 I1=O2 与 I4=O1，避免把南非逼到墙角。",
      "if_rejected": "若南非只肯 O1，就要求 I4=O2 与 I2=O2 作为补偿。",
      "red_flag": "南非拒绝任何报告却接受 I1=O2，说明它只想拖延。"
    },
    {
      "issue_id": "I4",
      "leverage": "自决时间表是反殖民阵营的核心诉求；O1 无时间表、O2 分阶段、O3 明确年限。",
      "common_mistake": "把 I4=O3 明确年限写得太硬，南非会认为托管意味着被迫交出主权。",
      "specific_advice": "用 I4=O2（分阶段）换 I1=O2 与 I3=O2，作为反殖民阵营的让步。",
      "if_rejected": "若反殖民阵营坚持 O3，就用 I1=O1 与 I2=O3 作为交换。",
      "red_flag": "反殖民阵营只说自决却拒绝任何过渡安排，南非会拒绝签字。"
    },
    {
      "issue_id": "I5",
      "leverage": "领土完整与边界（含沃尔维斯湾等争议）是南非与反殖民阵营都能接受的低成本条款。",
      "common_mistake": "忽略 I5，把边界问题与托管议题混为一谈。",
      "specific_advice": "用 I5=O2（国际确认）换 I2=O2，作为双方都能接受的中间点。",
      "if_rejected": "若南非坚持 O1，就退到 I5=O1 并坚持 I3=O2（年度报告）。",
      "red_flag": "南非只谈领土完整却拒绝任何国际确认，反殖民阵营会质疑其承诺。"
    }
  ]
};
