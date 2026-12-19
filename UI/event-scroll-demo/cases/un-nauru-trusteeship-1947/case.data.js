/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */
(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})["un-nauru-trusteeship-1947"] = {
  "meta": {
    "case_id": "un-nauru-trusteeship-1947",
    "title": "1947·瑙鲁托管协定：管理国安排、报告义务与自决时间表",
    "type": "historical",
    "case_type_label": "史料局·多边",
    "timeframe": "1947-09-16 至 1947-11-01",
    "decision_point": "1947-11-01 联大第 2 届第四委员会（C.4），A/PV.104 表决通过（46-6-1）",
    "max_rounds": 8,
    "relationships_initial": {
      "au": {
        "nz": 70,
        "uk": 65,
        "us": 60,
        "su": 20,
        "in": 45
      },
      "nz": {
        "au": 70,
        "uk": 65,
        "us": 55,
        "su": 20,
        "in": 45
      },
      "uk": {
        "au": 65,
        "nz": 65,
        "us": 70,
        "su": 15,
        "in": 45
      },
      "us": {
        "au": 60,
        "nz": 55,
        "uk": 70,
        "su": 15,
        "in": 45
      },
      "su": {
        "au": 20,
        "nz": 20,
        "uk": 15,
        "us": 15,
        "in": 40
      },
      "in": {
        "au": 45,
        "nz": 45,
        "uk": 45,
        "us": 45,
        "su": 40
      }
    },
    "seats": [
      {
        "party_id": "au",
        "label": "澳大利亚",
        "player_selectable": true
      },
      {
        "party_id": "nz",
        "label": "新西兰",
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
        "label": "先谈报告义务还是先谈自决时间表",
        "options": [
          "先报告",
          "先自决",
          "同步"
        ]
      },
      {
        "round": 5,
        "label": "战略与军事安排",
        "options": [
          "保留",
          "限制",
          "国际化"
        ]
      },
      {
        "round": 7,
        "label": "磷矿资源与收益",
        "options": [
          "管理国支配",
          "共享收益",
          "国际托管"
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
        "托管协定条款": "O2",
        "年度报告义务": "O2",
        "战略与军事安排": "O1",
        "自决时间表": "O1",
        "磷矿资源与收益": "O1"
      },
      "passed_clauses": [
        "托管协定条款",
        "年度报告义务",
        "战略与军事安排",
        "自决时间表",
        "磷矿资源与收益"
      ],
      "signatories": [
        "au",
        "nz",
        "uk",
        "us",
        "in"
      ]
    }
  },
  "background": "1947 年 11 月 1 日，联合国大会第 2 届第四委员会以 46 赞成、6 反对、1 弃权通过第 140(II) 号决议，核准澳大利亚、新西兰、英国提出的瑙鲁托管协定（A/402/Rev.1）。瑙鲁此前由澳大利亚依国际联盟委任统治管理；托管协定把瑙鲁置于国际托管制度。管理国强调行政成本与战略安排，苏联、印度等反殖民阵营要求更详细的报告义务与自决时间表。本局把真实联大 57 个会员国简化为 6 席，按《宪章》第 18 条第 2 款以出席并投票 2/3 表决。",
  "assumptions": [
    {
      "assumption_id": "A1",
      "text": "真实联大第 2 届有 57 个会员国，本局只取 6 席简化；历史票数 46-6-1 只作规则与史实背景，游戏内多数以 6 席模拟。",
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
      "text": "历史回放按 A/RES/140(II) 收口：核准澳大利亚、新西兰、英国提出的瑙鲁托管协定（A/402/Rev.1）；I1–I5 取标准托管、标准报告、保留战略安排、无自决时间表、管理国支配磷矿收益。",
      "reason": "决议正文只说核准协定，未逐条复刻协定文本；本局以选题卡选项表示协定的标准条款。",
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
      "assumption_id": "A4",
      "text": "各方目标权重、红线、BATNA 与成对信任为教学设定；联大多数通过允许反对者不签署，故各方红线记为软红线。",
      "reason": "公开来源没有公布谈判授权与内部权重；硬红线会把未签署方的反对改判为退出。",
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
      "text": "I5 磷矿资源与收益不在 140(II) 决议正文中逐项规定，本局按托管协定的管理国安排做教学简化，不写成磷矿历史承诺。",
      "reason": "选题卡把磷矿收益列为议题，但阶段来源未给逐项分配数字；只能做成选项。",
      "affects": [
        "I5"
      ]
    }
  ],
  "parties": [
    {
      "party_id": "au",
      "name": "澳大利亚",
      "role_label": "管理国/提案方",
      "public": {
        "institution": "联大代表团 / 瑙鲁管理国、提案方",
        "position": "主张以托管协定稳定行政管理，控制成本与战略安排",
        "position_highlights": [
          "主张以托管协定稳定行政管理",
          "控制成本与战略安排"
        ],
        "style": "以低成本托管与战略稳定为锚，守住管理国安排",
        "public_constraints": [
          "控制托管行政成本",
          "保留战略与安全安排",
          "不接受过强国际监督",
          "磷矿收益不能完全国际化"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "Proposed Trusteeship Agreement for Nauru"
          },
          {
            "source_id": "S01",
            "text": "A/RES/140(II) ... C.4 25 A/PV.104 01 Nov. 1947 46-6-1"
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
            "target": "O1",
            "weight": 0.15,
            "direction": "ranked"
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
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受强化监督 O3"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受详细报告义务 O3"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "战略安排不能被国际化"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "磷矿收益不能交给国际托管"
          }
        ],
        "batna": {
          "utility": 55,
          "description": "维持现行管理，不接受强化国际监督。",
          "basis": "澳大利亚作为管理国已实际承担瑙鲁的行政与财政。"
        },
        "hidden_task": "以标准托管条款和低成本报告义务过关，保住战略安排与磷矿收益。",
        "priority_ranking": [
          "I1",
          "I5",
          "I3",
          "I4",
          "I2"
        ],
        "win_condition": "I1 不高于 O2 且 I3=O1，I5=O1。"
      }
    },
    {
      "party_id": "nz",
      "name": "新西兰",
      "role_label": "共同提案方",
      "public": {
        "institution": "联大代表团 / 共同提案与见证",
        "position": "支持托管安排，强调区域合作",
        "position_highlights": [
          "支持托管安排",
          "强调区域合作"
        ],
        "style": "在区域合作与报告义务之间当桥梁",
        "public_constraints": [
          "维持区域合作与行政分担",
          "报告义务可接受标准",
          "不介入澳英美安全争议"
        ],
        "key_quotes": [
          {
            "source_id": "S01",
            "text": "A/RES/140(II) ... C.4 25 A/PV.104 01 Nov. 1947 46-6-1"
          },
          {
            "source_id": "S04",
            "text": "The General Assembly shall meet ... decisions ... two-thirds majority"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O2",
            "weight": 0.25,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O2",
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
            "target": "O2",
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
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受强化监督 O3"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "报告义务不宜写成详细 O3"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "可接受分阶段但不是明确年限 O3"
          }
        ],
        "batna": {
          "utility": 50,
          "description": "继续与澳英共管，接受现状。",
          "basis": "新西兰与澳大利亚共同管理瑙鲁，拥有行政经验。"
        },
        "hidden_task": "用报告义务细节换取管理国在区域合作上的让步。",
        "priority_ranking": [
          "I2",
          "I1",
          "I4",
          "I5",
          "I3"
        ],
        "win_condition": "I1=O2 且 I2=O2，I4 不高于 O2。"
      }
    },
    {
      "party_id": "uk",
      "name": "英国",
      "role_label": "共同提案方",
      "public": {
        "institution": "联大代表团 / 共同提案与见证",
        "position": "支持托管协定，关注太平洋战略利益",
        "position_highlights": [
          "支持托管协定",
          "关注太平洋战略利益"
        ],
        "style": "支持托管但关注太平洋战略利益，避免被反殖民阵营孤立",
        "public_constraints": [
          "关注太平洋战略利益",
          "不愿承担额外行政成本",
          "避免公开与苏联对抗"
        ],
        "key_quotes": [
          {
            "source_id": "S01",
            "text": "A/RES/140(II) ... C.4 25 A/PV.104 01 Nov. 1947 46-6-1"
          },
          {
            "source_id": "S04",
            "text": "The General Assembly shall meet ... decisions ... two-thirds majority"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O2",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O2",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O1",
            "weight": 0.25,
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
            "target": "O2",
            "weight": 0.2,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "战略安排不能国际化 O3"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "磷矿收益不能交给国际托管"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受强化监督 O3"
          }
        ],
        "batna": {
          "utility": 50,
          "description": "维持现状与帝国利益，避免与南非或反殖民阵营正面冲突。",
          "basis": "英国在太平洋有战略利益，但不愿为瑙鲁承担额外行政成本。"
        },
        "hidden_task": "守住战略利益，不作为强化监督的牵头方。",
        "priority_ranking": [
          "I3",
          "I5",
          "I1",
          "I4",
          "I2"
        ],
        "win_condition": "I3=O1 且 I5 不高于 O2。"
      }
    },
    {
      "party_id": "us",
      "name": "美国",
      "role_label": "摇摆席",
      "public": {
        "institution": "联大代表团 / 安理会常任",
        "position": "关注战略托管与安全安排，倾向有条件支持",
        "position_highlights": [
          "关注战略托管与安全安排",
          "倾向有条件支持"
        ],
        "style": "有条件支持托管，以安全安排与可控报告为条件",
        "public_constraints": [
          "安全安排与战略托管是支持前提",
          "报告义务不能变成持续审判",
          "需要可核查的稳定安排"
        ],
        "key_quotes": [
          {
            "source_id": "S01",
            "text": "A/RES/140(II) ... C.4 25 A/PV.104 01 Nov. 1947 46-6-1"
          },
          {
            "source_id": "S04",
            "text": "The General Assembly shall meet ... decisions ... two-thirds majority"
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
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O1",
            "weight": 0.3,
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
            "target": "O2",
            "weight": 0.2,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受把战略安排国际化 O3"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受过于宽松的 O1"
          }
        ],
        "batna": {
          "utility": 45,
          "description": "保留战略托管与安全安排，不支持无自决时间表的方案。",
          "basis": "美国关注太平洋安全安排，但对托管成本与监督强度有保留。"
        },
        "hidden_task": "用安全安排与报告标准换支持票，避免被拖入详细报告。",
        "priority_ranking": [
          "I3",
          "I1",
          "I5",
          "I4",
          "I2"
        ],
        "win_condition": "I3=O1 且 I1 不高于 O2。"
      }
    },
    {
      "party_id": "su",
      "name": "苏联",
      "role_label": "反对阵营",
      "public": {
        "institution": "联大代表团 / 反对阵营",
        "position": "批评托管延续殖民，要求自决与更强监督",
        "position_highlights": [
          "批评托管延续殖民",
          "要求自决与更强监督"
        ],
        "style": "以反殖民立场要求自决与强化监督，动员反对票",
        "public_constraints": [
          "反对托管延续殖民",
          "要求自决时间表与强化监督",
          "不得把磷矿收益留给管理国"
        ],
        "key_quotes": [
          {
            "source_id": "S04",
            "text": "The General Assembly shall meet ... decisions ... two-thirds majority"
          },
          {
            "source_id": "S01",
            "text": "A/RES/140(II) ... C.4 25 A/PV.104 01 Nov. 1947 46-6-1"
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
            "target": "O3",
            "weight": 0.2,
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
            "target": "O3",
            "weight": 0.15,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受宽松 O1"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受简要报告 O1"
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
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "战略安排不能完全保留 O1"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "磷矿收益不能全归管理国 O1"
          }
        ],
        "batna": {
          "utility": 25,
          "description": "在联大反对并通过舆论批评托管的殖民色彩。",
          "basis": "苏联在反殖民议题上有阵营动员能力，但票数不足以单独否决。"
        },
        "hidden_task": "把自决时间表、强化监督与磷矿国际托管写进文本。",
        "priority_ranking": [
          "I1",
          "I4",
          "I2",
          "I3",
          "I5"
        ],
        "win_condition": "I1=O3 且 I4=O3，I2=O3。"
      }
    },
    {
      "party_id": "in",
      "name": "印度",
      "role_label": "摇摆席",
      "public": {
        "institution": "联大代表团 / 反殖民与亚洲集团",
        "position": "要求明确自决时间表与报告义务，是摇摆席",
        "position_highlights": [
          "要求明确自决时间表与报告义务",
          "是摇摆席"
        ],
        "style": "在反殖民与英美之间摇摆，用自决时间表换谈判空间",
        "public_constraints": [
          "要求明确自决与报告义务",
          "在反殖民集团与英美之间保持摇摆",
          "磷矿收益应有国际监督"
        ],
        "key_quotes": [
          {
            "source_id": "S01",
            "text": "A/RES/140(II) ... C.4 25 A/PV.104 01 Nov. 1947 46-6-1"
          },
          {
            "source_id": "S04",
            "text": "The General Assembly shall meet ... decisions ... two-thirds majority"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O3",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O3",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O2",
            "weight": 0.1,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O3",
            "weight": 0.3,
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
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不接受无自决时间表 O1"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不接受简要报告 O1"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受宽松托管 O1"
          }
        ],
        "batna": {
          "utility": 40,
          "description": "在不结盟与反殖民集团内继续施压，暂不承诺支持。",
          "basis": "印度在亚洲集团中有发言权，但需要避免与英美全面对抗。"
        },
        "hidden_task": "拿到自决时间表与报告义务，再决定是否支持协定。",
        "priority_ranking": [
          "I4",
          "I2",
          "I1",
          "I5",
          "I3"
        ],
        "win_condition": "I4=O3 且 I2=O3。"
      }
    }
  ],
  "issues": [
    {
      "issue_id": "I1",
      "name": "托管协定条款",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "宽松",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "标准",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "强化监督",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "管理国权限 vs 国际监督"
    },
    {
      "issue_id": "I2",
      "name": "年度报告义务",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "简要",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "标准",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "详细",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "报告频率与公开性"
    },
    {
      "issue_id": "I3",
      "name": "战略与军事安排",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "保留",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "限制",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "国际化",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "澳新英美安全关切"
    },
    {
      "issue_id": "I4",
      "name": "自决时间表",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "无时间表",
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
      "name": "磷矿资源与收益",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "管理国支配",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "共享收益",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "国际托管",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "资源收益分配"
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
      "quote": "\"A/RES/140(II) ... C.4 25 A/PV.104 01 Nov. 1947 46-6-1\"",
      "locator": "表内 140(II) 行",
      "status": "verified"
    },
    {
      "source_id": "S02",
      "name": "Proposed Trusteeship Agreement for Nauru",
      "issuer": "UN General Assembly",
      "doc_no": "A/RES/140(II)",
      "url": "https://undocs.org/A/RES/140(II)",
      "published_at": "1947-11-01",
      "confidence": "A",
      "quote": "\"Proposed Trusteeship Agreement for Nauru\"",
      "locator": "决议标题",
      "status": "verified"
    },
    {
      "source_id": "S03",
      "name": "General Assembly official records, 104th plenary meeting",
      "issuer": "UN General Assembly",
      "doc_no": "A/PV.104",
      "url": "https://undocs.org/A/PV.104",
      "published_at": "1947-11-01",
      "confidence": "A",
      "quote": "\"A/PV.104\"（会议记录）",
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
      "quote": "\"The General Assembly shall meet ... decisions ... two-thirds majority\"",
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
      "quote": "\"Voting Data\"（第2届表决检索）",
      "locator": "检索页",
      "status": "verified"
    },
    {
      "source_id": "S06",
      "name": "Proposed Trusteeship Agreement for Nauru (draft A/420)",
      "issuer": "UN General Assembly",
      "doc_no": "A/420",
      "url": "https://undocs.org/A/420",
      "published_at": "1947",
      "confidence": "A",
      "quote": "\"Proposed Trusteeship Agreement for Nauru\"（见 UN 第2届决议表 140(II) 行）",
      "locator": "决议表对应行",
      "status": "verified"
    }
  ],
  "facts": [
    {
      "fact_id": "F01",
      "text": "瑙鲁托管协定列入第2届联大 C.4 议程项25",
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
      "text": "1947-11-01 以 46-6-1 通过",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"46-6-1\"",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F03",
      "text": "托管协定标题为 Proposed Trusteeship Agreement for Nauru",
      "type": "事实",
      "source_id": "S02",
      "quote": "\"Proposed Trusteeship Agreement for Nauru\"",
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
      "text": "A/420 为瑙鲁托管协定草案，见第2届决议表 140(II) 行",
      "type": "事实",
      "source_id": "S06",
      "quote": "\"Proposed Trusteeship Agreement for Nauru\"",
      "applies_to": [
        "I2"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F06",
      "text": "第2届表决数据可在 UN Digital Library 检索",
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
      "date": "1947-09-16",
      "event": "第 2 届联大开幕",
      "source_id": "S01"
    },
    {
      "date": "1947-10",
      "event": "C.4 审议瑙鲁托管协定（具体日待核实）",
      "source_id": "S01"
    },
    {
      "date": "1947-11-01",
      "event": "A/PV.104 表决通过瑙鲁托管协定",
      "source_id": "S01"
    }
  ],
  "events": [
    {
      "event_id": "EV-01",
      "title": "联大开幕",
      "date": "1947-09-16",
      "actors": [
        "au",
        "nz",
        "uk",
        "us",
        "su",
        "in"
      ],
      "issue_ids": [],
      "source_id": "S01",
      "effects": {
        "au": {
          "trust": 1
        },
        "nz": {
          "trust": 1
        },
        "uk": {
          "trust": 1
        },
        "us": {
          "trust": 1
        },
        "su": {
          "trust": 1
        },
        "in": {
          "trust": 1
        }
      },
      "text": "第2届联大开幕，托管协定与殖民地问题列入议程，反殖民阵营准备在 C.4 就报告义务与自决发起攻势。",
      "flavor": "纽约秋日开会",
      "art": "assets/events/EV-01.jpg"
    },
    {
      "event_id": "EV-02",
      "title": "托管协定草案",
      "date": "1947-10-01",
      "actors": [
        "au",
        "in"
      ],
      "issue_ids": [
        "I2"
      ],
      "source_id": "S06",
      "effects": {
        "au": {
          "trust": -1
        },
        "in": {
          "interest": 1
        }
      },
      "text": "瑙鲁托管协定草案 A/420 提交 C.4，管理国强调行政安排，反殖民阵营质疑报告义务过简、要求公开更多治理与资源信息。",
      "flavor": "草案引发追问",
      "art": "assets/events/EV-02.jpg"
    },
    {
      "event_id": "EV-03",
      "title": "战略安排争议",
      "date": "1947-10-15",
      "actors": [
        "au",
        "us",
        "su"
      ],
      "issue_ids": [
        "I3"
      ],
      "source_id": "S01",
      "effects": {
        "au": {
          "trust": 1
        },
        "us": {
          "trust": 1
        },
        "su": {
          "trust": -1
        }
      },
      "text": "澳新英美就托管下的战略与军事安排交换，苏联批评其延续殖民控制，美国要求安全条款，成为票型关键。",
      "flavor": "安全还是自决",
      "art": "assets/events/EV-03.jpg"
    },
    {
      "event_id": "EV-04",
      "title": "自决时间表动议",
      "date": "1947-10-25",
      "actors": [
        "in",
        "su",
        "au"
      ],
      "issue_ids": [
        "I4"
      ],
      "source_id": "S01",
      "effects": {
        "in": {
          "interest": 1
        },
        "su": {
          "interest": 1
        },
        "au": {
          "trust": -1
        }
      },
      "text": "印度与苏联要求写入自决时间表，管理国反对硬性年限，双方以「分阶段」措辞妥协，留待大会表决。",
      "flavor": "时间表之争",
      "art": "assets/events/EV-04.jpg"
    },
    {
      "event_id": "EV-05",
      "title": "全会表决",
      "date": "1947-11-01",
      "actors": [
        "au",
        "nz",
        "uk",
        "us",
        "su",
        "in"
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
        "au": {
          "trust": 2,
          "image": 1
        },
        "nz": {
          "trust": 2,
          "image": 1
        },
        "uk": {
          "trust": 2,
          "image": 1
        },
        "us": {
          "trust": 2,
          "image": 1
        },
        "in": {
          "trust": 2,
          "image": 1
        },
        "su": {
          "trust": -1
        }
      },
      "text": "C.4 表决瑙鲁托管协定，以 46 赞成、6 反对、1 弃权通过，2/3 门槛按出席并投票 52 计算。",
      "flavor": "46 票定音",
      "art": "assets/events/EV-05.jpg"
    }
  ],
  "endings": [
    {
      "ending_id": "E01",
      "title": "瑙鲁托管协定通过",
      "type": "full",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT"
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
              "O1"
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
      "summary": "联大核准澳大利亚、新西兰、英国提出的瑙鲁托管协定。",
      "epilogue": "1947-11-01 联大第 104 次全体会议以 46 赞成、6 反对、1 弃权通过第 140(II) 号决议，核准澳大利亚、新西兰、英国提出的瑙鲁托管协定（A/402/Rev.1）。托管协定把瑙鲁置于国际托管制度，管理国保留行政与战略安排；反殖民阵营要求的详细报告与自决时间表没有写入。六席模拟中五席赞成、一席反对，真实票数仍以大会议事录为准。",
      "unlock_hint": "以标准托管条款通过 140(II)",
      "rarity": "common"
    },
    {
      "ending_id": "E02",
      "title": "强化监督托管协定",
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
              "O2"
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
        "signatories_min": 4,
        "indices": {},
        "flags": []
      },
      "summary": "托管协定加入强化监督、详细报告与分阶段自决。",
      "epilogue": "这不是 1947 年的历史文本，而是反殖民阵营成功加码后的推演结果：托管协定保留但加入强化监督、详细报告与分阶段自决，战略安排受限，磷矿收益改为共享或国际托管。它显示了六席中反殖民阵营若凑足 2/3 可能得到的条款。",
      "unlock_hint": "反殖民阵营凑足 2/3 加码监督",
      "rarity": "rare"
    },
    {
      "ending_id": "E03",
      "title": "标准托管加分阶段自决",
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
          "I4": {
            "op": "in",
            "value": [
              "O2"
            ]
          }
        },
        "signatories_min": 4,
        "indices": {},
        "flags": []
      },
      "summary": "托管条款与报告义务维持标准，自决改为分阶段。",
      "epilogue": "双方在标准托管条款上达成一致，并在自决时间表上写入分阶段安排；战略安排与磷矿收益没有同时解决。协定可以先行通过，但自决路径仍取决于后续报告与大会审议。",
      "unlock_hint": "标准托管换分阶段自决",
      "rarity": "common"
    },
    {
      "ending_id": "E04",
      "title": "托管表决僵局",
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
      "summary": "自决时间表与报告义务谈不拢，表决陷入僵局。",
      "epilogue": "管理国要求标准条款，反殖民阵营要求时间表与强化监督；双方都不愿让步。托管协定没有得到所需的 2/3，瑙鲁问题被推回第四委员会。",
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
      "summary": "反殖民阵营退出协商，动员否决托管协定。",
      "epilogue": "苏联与印度把争议升级为对托管制度本身的攻击，管理国拒绝接受加码条款。表决未能通过，瑙鲁的托管安排出现空窗。",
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
      "summary": "谈判拖到届会结束，瑙鲁托管协定未能表决。",
      "epilogue": "第 2 届联会的议程时间耗尽，双方只留下第四委员会的报告。瑙鲁托管协定没有在本轮通过，管理国继续按旧委任统治安排行政。",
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
      "leverage": "托管协定条款是管理国最在意的行政安排；O2 标准托管是历史落点，O3 强化监督是反殖民阵营的加码。",
      "common_mistake": "一上来要求 O3 强化监督，管理国会把整份协定说成殖民接管。",
      "specific_advice": "先用 I2=O2（标准报告）换 I1=O2，再谈 I4 的分阶段自决。",
      "if_rejected": "若管理国坚持 O1 宽松，就要求 I2=O3 与 I5=O2 作为补偿。",
      "red_flag": "管理国只肯给 O1 宽松条款却拒绝任何报告义务，反殖民阵营会动员否决。"
    },
    {
      "issue_id": "I2",
      "leverage": "报告义务是反殖民阵营最容易量化监督的条款；管理国怕详细报告变成持续审判。",
      "common_mistake": "把报告义务写成 O3 详细，管理国会认为成本失控。",
      "specific_advice": "用 I2=O2 换 I1=O2 与 I4=O2（分阶段自决）。",
      "if_rejected": "若管理国只肯 O1，就退到 I2=O1 并坚持 I4=O2 或 I3=O2。",
      "red_flag": "管理国说报告义务不重要却要求保留战略安排，说明它只想拿控制权。"
    },
    {
      "issue_id": "I3",
      "leverage": "战略与军事安排牵动澳新英美安全关切，是管理国支持的前提。",
      "common_mistake": "忽略美国的战略要求，只压管理国在报告与自决上让步，会失去关键票。",
      "specific_advice": "用 I3=O1（保留）换美国支持，再在 I4=O2 上给反殖民阵营一个交代。",
      "if_rejected": "若反殖民阵营坚持 O3 国际化，就把它降到 O2 限制并换 I1=O2。",
      "red_flag": "美国只谈安全安排却拒绝报告义务，反殖民阵营会把它归入管理国阵营。"
    },
    {
      "issue_id": "I4",
      "leverage": "自决时间表是苏联与印度的核心诉求；O1 无时间表是历史落点，O2 分阶段可作折中。",
      "common_mistake": "把自决写成 O3 明确年限，管理国会认为失去托管空间。",
      "specific_advice": "用 I4=O2 换 I1=O2 与 I2=O2，作为反殖民阵营的让步。",
      "if_rejected": "若管理国拒绝 O2，就要求 I1=O3 与 I2=O3 作为替代。",
      "red_flag": "管理国拒绝任何时间表却接受 I5=O3 国际托管，说明它只想保住行政权。"
    },
    {
      "issue_id": "I5",
      "leverage": "磷矿收益是瑙鲁议题的隐性冲突点；管理国要控制收益，反殖民阵营要求共享或国际托管。",
      "common_mistake": "完全忽略磷矿收益，只谈报告与自决，会漏掉管理国的财政动机。",
      "specific_advice": "用 I5=O2（共享收益）换 I1=O2 或 I2=O2。",
      "if_rejected": "若管理国坚持 O1，就退到 I5=O1 并坚持 I4=O2（分阶段自决）。",
      "red_flag": "管理国只谈行政成本却拒绝公开磷矿收益，反殖民阵营会质疑托管动机。"
    }
  ]
};
