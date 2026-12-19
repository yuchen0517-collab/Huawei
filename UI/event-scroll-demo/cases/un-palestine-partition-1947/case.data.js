/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */
(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})["un-palestine-partition-1947"] = {
  "meta": {
    "case_id": "un-palestine-partition-1947",
    "title": "1947·联大第 181(II) 号：巴勒斯坦分治与耶路撒冷地位",
    "type": "historical",
    "case_type_label": "史料局·多边",
    "timeframe": "1947-09-16 至 1947-11-29",
    "decision_point": "1947-11-29 联大第 2 届全体会议 A/PV.128 以 33-13-10 通过第 181(II) 号决议",
    "max_rounds": 9,
    "relationships_initial": {
      "us": {
        "su": 35,
        "uk": 65,
        "fr": 60,
        "eg": 30,
        "sa": 25
      },
      "su": {
        "us": 35,
        "uk": 20,
        "fr": 30,
        "eg": 40,
        "sa": 35
      },
      "uk": {
        "us": 65,
        "su": 20,
        "fr": 60,
        "eg": 35,
        "sa": 30
      },
      "fr": {
        "us": 60,
        "su": 30,
        "uk": 60,
        "eg": 40,
        "sa": 35
      },
      "eg": {
        "us": 30,
        "su": 40,
        "uk": 35,
        "fr": 40,
        "sa": 70
      },
      "sa": {
        "us": 25,
        "su": 35,
        "uk": 30,
        "fr": 35,
        "eg": 70
      }
    },
    "seats": [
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
        "party_id": "uk",
        "label": "英国",
        "player_selectable": true
      },
      {
        "party_id": "fr",
        "label": "法国",
        "player_selectable": true
      },
      {
        "party_id": "eg",
        "label": "埃及",
        "player_selectable": true
      },
      {
        "party_id": "sa",
        "label": "沙特阿拉伯",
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
        "label": "先争领土划分还是先争耶路撒冷",
        "options": [
          "先领土",
          "先耶路撒冷",
          "同步"
        ]
      },
      {
        "round": 6,
        "label": "经济联盟与少数保障",
        "options": [
          "无联盟",
          "经济联盟",
          "共同货币"
        ]
      },
      {
        "round": 8,
        "label": "执行主体",
        "options": [
          "托管国",
          "联合国委员会",
          "多国共管"
        ]
      }
    ],
    "briefing_source_ids": [
      "S01",
      "S02",
      "S03",
      "S05",
      "S06"
    ],
    "historical": {
      "ending_id": "E01",
      "terminal_type": "FULL_AGREEMENT",
      "clause_values": {
        "领土划分方案": "O2",
        "耶路撒冷地位": "O2",
        "经济联盟与关税": "O2",
        "自决与 minority 保障": "O2",
        "国际监督与执行主体": "O2"
      },
      "passed_clauses": [
        "领土划分方案",
        "耶路撒冷地位",
        "经济联盟与关税",
        "自决与 minority 保障",
        "国际监督与执行主体"
      ],
      "signatories": [
        "us",
        "su",
        "fr"
      ]
    }
  },
  "background": "1947 年 11 月 29 日，联合国大会第 2 届第 128 次全体会议以 33 赞成、13 反对、10 弃权通过第 181(II) 号决议，采纳分治及经济联盟计划：终止英国委任统治，巴勒斯坦分为犹太国与阿拉伯国，耶路撒冷置于国际特殊政权，设联合国巴勒斯坦委员会执行。此前特设委员会于 11 月 25 日以 25 赞成、13 反对、17 弃权推荐分治案。英国表示不愿承担强制分割执行，埃及与沙特阿拉伯等阿拉伯国家反对。本局 6 席按真实投票阵营简化为美国、苏联、法国（赞成）、英国（弃权）、埃及、沙特阿拉伯（反对），按出席并投票 2/3 表决。",
  "assumptions": [
    {
      "assumption_id": "A1",
      "text": "真实联大第 2 届有 57 个会员国，本局只取 6 席简化；历史票数 33-13-10 只作规则与史实背景。",
      "reason": "引擎一桌最多 6 席；选题卡已按真实投票阵营简化。",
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
      "text": "历史回放按 A/RES/181(II) 收口：分治两国（O2）、耶路撒冷国际共管（O2）、经济联盟（O2）、表述性少数保障（O2）、联合国委员会执行（O2）。",
      "reason": "181(II) 的 A 部分含分治计划与经济联盟；耶路撒冷为国际特殊政权；执行主体为联合国巴勒斯坦委员会。",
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
      "text": "6 席真实阵营为美苏法 3 赞成、英 1 弃权、埃及沙特 2 反对；按出席并投票 3/5=60%，未达 2/3。游戏内若要通过，需要至少一席转向（如英国不再弃权或埃及/沙特改票）；自动历史回放按真实票数 33-13-10 强制收口到 E01。",
      "reason": "选题卡的 6 席映射是简化模拟，真实票数与 6 席票号不能等同；本局如实呈现这个简化落差。",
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
      "party_id": "us",
      "name": "美国",
      "role_label": "分治推动方",
      "public": {
        "institution": "联大代表团 / 分治主要推动方",
        "position": "支持分治并推动经济联盟，对边界与保障条款有主导诉求",
        "position_highlights": [
          "支持分治并推动经济联盟",
          "对边界与保障条款有主导诉求"
        ],
        "style": "以分治与 2/3 票数为目标，用经济联盟与耶路撒冷共管换摇摆席",
        "public_constraints": [
          "推动分治并通过 2/3",
          "耶路撒冷国际共管与经济联盟是文本核心",
          "避免被要求承担执行军事义务",
          "需要英国或阿拉伯阵营的摇摆票"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "Future government of Palestine"
          },
          {
            "source_id": "S01",
            "text": "A/RES/181(II) A ... 22 A/PV.128 29 Nov. 1947 33-13-10 A/516"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O2",
            "weight": 0.3,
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
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受单一国家 O1"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不接受耶路撒冷归入单方"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不接受托管国单独执行 O1"
          }
        ],
        "batna": {
          "utility": 60,
          "description": "不支持分治则继续托管，失去建立国家的窗口。",
          "basis": "美国支持分治，但国内对承担执行义务有保留。"
        },
        "hidden_task": "凑足 2/3 通过分治并保留经济联盟与耶路撒冷国际共管。",
        "priority_ranking": [
          "I1",
          "I5",
          "I3",
          "I2",
          "I4"
        ],
        "win_condition": "I1=O2 且 I2=O2，I3=O2。"
      }
    },
    {
      "party_id": "su",
      "name": "苏联",
      "role_label": "分治支持方",
      "public": {
        "institution": "联大代表团 / 分治支持方",
        "position": "支持两个国家方案，强调反殖民与民族自决叙事",
        "position_highlights": [
          "支持两个国家方案",
          "强调反殖民与民族自决叙事"
        ],
        "style": "支持分治但强调反殖民与民族自决叙事",
        "public_constraints": [
          "支持两国方案与民族自决",
          "强调反殖民叙事",
          "避免被看作单纯追随美国",
          "关注执行机构与保障条款"
        ],
        "key_quotes": [
          {
            "source_id": "S05",
            "text": "a two-thirds majority was essential"
          },
          {
            "source_id": "S02",
            "text": "Future government of Palestine"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O2",
            "weight": 0.3,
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
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受单一国家 O1"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "需要少数权利保障"
          }
        ],
        "batna": {
          "utility": 55,
          "description": "维持反殖民叙事，支持分治但强调苏联影响。",
          "basis": "苏联支持分治，但希望与美国的方案保持区别。"
        },
        "hidden_task": "支持分治但把反殖民与民族自决叙事写进保障条款。",
        "priority_ranking": [
          "I1",
          "I4",
          "I3",
          "I2",
          "I5"
        ],
        "win_condition": "I1=O2 且 I4 为 O2/O3。"
      }
    },
    {
      "party_id": "uk",
      "name": "英国",
      "role_label": "托管国/关键摇摆",
      "public": {
        "institution": "联大代表团 / 托管国",
        "position": "托管国，1939 白皮书后立场摇摆，最终弃权、不愿强制执行",
        "position_highlights": [
          "1939 白皮书后立场摇摆",
          "最终弃权、不愿强制执行"
        ],
        "style": "以避开强制执行为主线，在分治与反对阵营之间摇摆",
        "public_constraints": [
          "托管国退场但避免强制执行",
          "不承担单方治安责任",
          "维持与阿拉伯世界的关系",
          "关注耶路撒冷与圣地安排"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "Future government of Palestine"
          },
          {
            "source_id": "S05",
            "text": "the two-thirds majority required by our rules"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O3",
            "weight": 0.15,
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
            "target": "O1",
            "weight": 0.3,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不接受多国共管 O3 把执行强加给英国"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "不能接受单一国家 O1"
          }
        ],
        "batna": {
          "utility": 50,
          "description": "继续托管，避免承担执行责任。",
          "basis": "英国作为托管国希望退场，但不愿被要求执行分治。"
        },
        "hidden_task": "避免被要求强制执行分治，维持托管国退场空间。",
        "priority_ranking": [
          "I5",
          "I1",
          "I2",
          "I4",
          "I3"
        ],
        "win_condition": "I5=O1 且 I1 不高于 O2。"
      }
    },
    {
      "party_id": "fr",
      "name": "法国",
      "role_label": "分治支持方",
      "public": {
        "institution": "联大代表团 / 分治支持方",
        "position": "支持分治，关注圣地与国际共管安排",
        "position_highlights": [
          "支持分治",
          "关注圣地与国际共管安排"
        ],
        "style": "支持分治与圣地国际共管，避免被拖入执行",
        "public_constraints": [
          "支持分治与圣地国际共管",
          "避免被拖入执行",
          "维护在圣地的影响",
          "关注经济联盟安排"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "Future government of Palestine"
          },
          {
            "source_id": "S06",
            "text": "Report of the Ad Hoc Committee on the Palestinian Question"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O2",
            "weight": 0.3,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O2",
            "weight": 0.3,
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
            "target": "O2",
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
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "不能接受单一国家 O1"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O2",
              "O3"
            ],
            "hard": false,
            "reason": "支持耶路撒冷国际安排"
          }
        ],
        "batna": {
          "utility": 55,
          "description": "支持分治，但避免被拖入圣地执行。",
          "basis": "法国支持分治，但在圣地与阿拉伯世界有传统影响。"
        },
        "hidden_task": "推动耶路撒冷国际共管与圣地安排。",
        "priority_ranking": [
          "I1",
          "I2",
          "I4",
          "I5",
          "I3"
        ],
        "win_condition": "I2=O2 且 I1=O2。"
      }
    },
    {
      "party_id": "eg",
      "name": "埃及",
      "role_label": "反对阵营",
      "public": {
        "institution": "联大代表团 / 反对阵营",
        "position": "反对分治，主张单一国家与自决，代表阿拉伯国家立场",
        "position_highlights": [
          "反对分治",
          "主张单一国家与自决",
          "代表阿拉伯国家立场"
        ],
        "style": "反对分治，主张单一国家与阿拉伯自决",
        "public_constraints": [
          "反对分治",
          "主张单一国家与阿拉伯自决",
          "耶路撒冷归属不能让步",
          "代表阿拉伯国家立场"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "Future government of Palestine"
          },
          {
            "source_id": "S05",
            "text": "a two-thirds majority was essential"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O1",
            "weight": 0.35,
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
            "weight": 0.1,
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
            "reason": "不能接受分治 O2/O3"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "耶路撒冷不能交给国际共管"
          }
        ],
        "batna": {
          "utility": 35,
          "description": "反对分治，联合阿拉伯国家施压。",
          "basis": "埃及在阿拉伯集团中有动员能力，但难以单独否决 2/3。"
        },
        "hidden_task": "阻止分治，保住单一国家与阿拉伯自决。",
        "priority_ranking": [
          "I1",
          "I2",
          "I4",
          "I5",
          "I3"
        ],
        "win_condition": "I1=O1。"
      }
    },
    {
      "party_id": "sa",
      "name": "沙特阿拉伯",
      "role_label": "反对阵营",
      "public": {
        "institution": "联大代表团 / 反对阵营",
        "position": "反对分治，坚持统一国家与宗教圣地诉求",
        "position_highlights": [
          "反对分治",
          "坚持统一国家与宗教圣地诉求"
        ],
        "style": "反对分治，坚持统一国家与宗教圣地诉求",
        "public_constraints": [
          "反对分治",
          "坚持统一国家与宗教圣地",
          "避免被孤立",
          "关注阿拉伯集团的共同立场"
        ],
        "key_quotes": [
          {
            "source_id": "S02",
            "text": "Future government of Palestine"
          },
          {
            "source_id": "S05",
            "text": "a two-thirds majority was essential"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O1",
            "weight": 0.4,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O1",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O1",
            "weight": 0.1,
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
            "weight": 0.15,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O1"
            ],
            "hard": false,
            "reason": "坚持单一国家 O1，反对分治/联邦"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": false,
            "reason": "圣地不能交给国际共管"
          }
        ],
        "batna": {
          "utility": 35,
          "description": "反对分治，强调圣地与统一国家。",
          "basis": "沙特在阿拉伯与伊斯兰世界有宗教地位，但票数有限。"
        },
        "hidden_task": "阻止分治并保住圣地诉求。",
        "priority_ranking": [
          "I1",
          "I2",
          "I4",
          "I5",
          "I3"
        ],
        "win_condition": "I1=O1 且 I2=O1。"
      }
    }
  ],
  "issues": [
    {
      "issue_id": "I1",
      "name": "领土划分方案",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "单一国家",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "分治两国",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "联邦制",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "分治 vs 统一 vs 联邦"
    },
    {
      "issue_id": "I2",
      "name": "耶路撒冷地位",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "归属一国",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "国际共管",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "分治共管",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "圣地管理与国际政权"
    },
    {
      "issue_id": "I3",
      "name": "经济联盟与关税",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "无联盟",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "经济联盟",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "共同货币",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "两国经济一体 vs 独立"
    },
    {
      "issue_id": "I4",
      "name": "自决与 minority 保障",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "无保障条款",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "表述性保障",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "强制执行保障",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "反对阵营要求自决与少数权利保障"
    },
    {
      "issue_id": "I5",
      "name": "国际监督与执行主体",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "托管国执行",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "联合国委员会",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "多国共管",
          "order": 3
        }
      ],
      "initial": "O2",
      "description": "谁执行、是否强制"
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
      "quote": "\"A/RES/181(II) A ... 22 A/PV.128 29 Nov. 1947 33-13-10 A/516\"",
      "locator": "表内 181(II) A 行",
      "status": "verified"
    },
    {
      "source_id": "S02",
      "name": "Future government of Palestine",
      "issuer": "UN General Assembly",
      "doc_no": "A/RES/181(II)",
      "url": "https://undocs.org/A/RES/181(II)",
      "published_at": "1947-11-29",
      "confidence": "A",
      "quote": "\"Future government of Palestine\"",
      "locator": "决议标题",
      "status": "verified"
    },
    {
      "source_id": "S03",
      "name": "General Assembly official records, 128th plenary meeting",
      "issuer": "UN General Assembly",
      "doc_no": "A/PV.128",
      "url": "https://undocs.org/A/PV.128",
      "published_at": "1947-11-29",
      "confidence": "A",
      "quote": "\"A/PV.128\"（会议记录）",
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
      "quote": "\"decisions ... shall be made by a two-thirds majority\"",
      "locator": "第 18 条",
      "status": "verified"
    },
    {
      "source_id": "S05",
      "name": "The Origins and Evolution of the Palestine Problem, Part II",
      "issuer": "United Nations",
      "doc_no": "ST/SG/SER.F/1 (Part II)",
      "url": "https://digitallibrary.un.org/record/77014/files/ST_SG_SER.F_1%28PartII%29-EN.pdf",
      "published_at": "1990",
      "confidence": "A",
      "quote": "\"a two-thirds majority was essential\"；\"the two-thirds majority required by our rules\"",
      "locator": "第 IV 章正文",
      "status": "verified"
    },
    {
      "source_id": "S06",
      "name": "Report of the Ad Hoc Committee on the Palestinian Question",
      "issuer": "UN General Assembly",
      "doc_no": "A/516",
      "url": "https://undocs.org/A/516",
      "published_at": "1947",
      "confidence": "A",
      "quote": "\"Report of the Ad Hoc Committee on the Palestinian Question\"",
      "locator": "报告标题",
      "status": "verified"
    },
    {
      "source_id": "S07",
      "name": "Voting records search, 2nd session",
      "issuer": "UN Digital Library",
      "doc_no": "Voting Data",
      "url": "https://digitallibrary.un.org/record/660461",
      "published_at": "",
      "confidence": "A",
      "quote": "181(II) 表决数据检索",
      "locator": "检索页",
      "status": "verified"
    }
  ],
  "facts": [
    {
      "fact_id": "F01",
      "text": "181(II) 于 1947-11-29 第 2 届全会通过",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"A/PV.128 29 Nov. 1947\"",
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
      "text": "表决为 33 赞成 13 反对 10 弃权",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"33-13-10\"",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F03",
      "text": "议程项 22「Future government of Palestine」",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"22 ... Future government of Palestine\"",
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
      "fact_id": "F04",
      "text": "1990 联合国官方史册记全会须达 2/3",
      "type": "事实",
      "source_id": "S05",
      "quote": "\"a two-thirds majority was essential\"",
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
      "text": "A/516 为特设委员会提交全会的报告文号",
      "type": "事实",
      "source_id": "S01",
      "quote": "\"A/516\"",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "F06",
      "text": "特设委员会 11-25 以 25-13-17 推荐分治案",
      "type": "事实",
      "source_id": "S05",
      "quote": "\"25 votes to 13 with 17 abstentions\"",
      "applies_to": [
        "I1"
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
      "date": "1947-11-22",
      "event": "两小组委员会报告提交特设委员会",
      "source_id": "S05"
    },
    {
      "date": "1947-11-25",
      "event": "特设委员会以 25-13-17 通过分治建议并上报全会",
      "source_id": "S05"
    },
    {
      "date": "1947-11-29",
      "event": "A/PV.128 全会以 33-13-10 通过 181(II)",
      "source_id": "S01"
    }
  ],
  "events": [
    {
      "event_id": "EV-01",
      "title": "联大开幕列入议程",
      "date": "1947-09-16",
      "actors": [
        "us",
        "su",
        "uk",
        "fr",
        "eg",
        "sa"
      ],
      "issue_ids": [
        "I1"
      ],
      "source_id": "S01",
      "effects": {
        "us": {
          "trust": 1
        },
        "su": {
          "trust": 1
        },
        "uk": {
          "trust": 1
        },
        "fr": {
          "trust": 1
        },
        "eg": {
          "trust": 1
        },
        "sa": {
          "trust": 1
        }
      },
      "text": "第2届联大开幕，英国将巴勒斯坦问题提交联合国，特设委员会筹备就托管地未来展开辩论，各方开始争取票型。",
      "flavor": "纽约秋日开会",
      "art": "assets/events/EV-01.jpg"
    },
    {
      "event_id": "EV-02",
      "title": "小组委员会分治案",
      "date": "1947-11-22",
      "actors": [
        "us",
        "su",
        "fr",
        "eg"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S05",
      "effects": {
        "us": {
          "interest": 1
        },
        "su": {
          "interest": 1
        },
        "fr": {
          "interest": 1
        },
        "eg": {
          "interest": -1
        }
      },
      "text": "特设委员会两小组分别提出分治与单一国家方案，分治案主张建两国、耶路撒冷国际共管，反对阵营指其违反自决原则。",
      "flavor": "两套方案对峙",
      "art": "assets/events/EV-02.jpg"
    },
    {
      "event_id": "EV-03",
      "title": "特设委员会推荐",
      "date": "1947-11-25",
      "actors": [
        "us",
        "su",
        "uk",
        "fr",
        "eg",
        "sa"
      ],
      "issue_ids": [
        "I1"
      ],
      "source_id": "S05",
      "effects": {
        "us": {
          "image": 1
        },
        "su": {
          "image": 1
        },
        "fr": {
          "image": 1
        },
        "eg": {
          "interest": -1
        },
        "sa": {
          "interest": -1
        }
      },
      "text": "特设委员会以25赞成、13反对、17弃权通过分治建议并上报全会；委员会表决无需2/3，但全会通过必须达到三分之二。",
      "flavor": "25票上报",
      "art": "assets/events/EV-03.jpg"
    },
    {
      "event_id": "EV-04",
      "title": "全会前争取票数",
      "date": "1947-11-28",
      "actors": [
        "us",
        "su",
        "uk",
        "eg"
      ],
      "issue_ids": [
        "I4",
        "I5"
      ],
      "source_id": "S05",
      "effects": {
        "us": {
          "trust": 1
        },
        "su": {
          "trust": 1
        },
        "uk": {
          "trust": -1
        },
        "eg": {
          "trust": -1
        }
      },
      "text": "最后四天游说密集，反对阵营以少数权利保障质疑分治合法性，分治阵营强化经济联盟与保障措辞争取摇摆国。",
      "flavor": "最后四天拉票",
      "art": "assets/events/EV-04.jpg"
    },
    {
      "event_id": "EV-05",
      "title": "全会表决 181(II)",
      "date": "1947-11-29",
      "actors": [
        "us",
        "su",
        "uk",
        "fr",
        "eg",
        "sa"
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
        "fr": {
          "trust": 2,
          "image": 1
        },
        "uk": {
          "trust": -1
        },
        "eg": {
          "trust": -1,
          "interest": -1
        },
        "sa": {
          "trust": -1,
          "interest": -1
        }
      },
      "text": "全会在A/PV.128以33赞成、13反对、10弃权通过181(II)，按出席并投票46票计算超过三分之二，分治决议成立。",
      "flavor": "33票定音",
      "art": "assets/events/EV-05.jpg"
    }
  ],
  "endings": [
    {
      "ending_id": "E01",
      "title": "181(II) 分治决议通过",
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
              "O2"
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
              "O2"
            ]
          }
        },
        "signatories_min": 3,
        "indices": {},
        "flags": []
      },
      "summary": "联大通过 181(II)：分治两国、耶路撒冷国际共管、经济联盟与联合国委员会执行。",
      "epilogue": "1947-11-29 联大第 128 次全体会议以 33 赞成、13 反对、10 弃权通过第 181(II) 号决议，采纳分治及经济联盟计划：终止英国委任统治，建立犹太国与阿拉伯国，耶路撒冷置于国际特殊政权，设联合国巴勒斯坦委员会执行。六席模拟中真实阵营为美苏法 3 赞成、英 1 弃权、埃及沙特 2 反对；历史回放按真实票数 33-13-10 收口。",
      "unlock_hint": "以分治两国方案通过 181(II)",
      "rarity": "common"
    },
    {
      "ending_id": "E02",
      "title": "单一国家方案",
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
              "O1",
              "O2"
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
      "summary": "大会以多数支持单一国家，分治案未获通过。",
      "epilogue": "这是未发生的推演结局：反对阵营与部分摇摆席促成单一国家方案，分治案被否决。耶路撒冷与少数保障仍有争议，但 181(II) 的分治计划没有成为大会决议。它展示了 6 席中反对阵营若能凑足票数并争取中间席的结果。",
      "unlock_hint": "单一国家方案获得多数",
      "rarity": "rare"
    },
    {
      "ending_id": "E03",
      "title": "联邦制妥协",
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
          }
        },
        "signatories_min": 4,
        "indices": {},
        "flags": []
      },
      "summary": "双方接受联邦制安排，耶路撒冷国际共管，经济联盟保留。",
      "epilogue": "这是未发生的推演结局：分治两国方案被联邦制替代，国家结构更松，但耶路撒冷国际共管与经济联盟保留。它比 181(II) 更接近阿拉伯阵营的单一国家诉求，也给分治阵营留下经济与圣地安排。",
      "unlock_hint": "联邦制替代分治两国",
      "rarity": "rare"
    },
    {
      "ending_id": "E04",
      "title": "巴勒斯坦表决僵局",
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
      "summary": "分治与单一国家互不相让，2/3 表决陷入僵局。",
      "epilogue": "分治阵营凑不足 2/3，反对阵营也无法推动单一国家方案。巴勒斯坦问题留在特设委员会，委任统治的终结没有伴随新的政治安排。",
      "unlock_hint": "谈判陷入僵局",
      "rarity": "common"
    },
    {
      "ending_id": "E05",
      "title": "分治阵营退出",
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
      "summary": "分治阵营退出协商，英国拒绝承担执行。",
      "epilogue": "美国与苏联无法让英国接受执行，阿拉伯阵营拒绝任何分治措辞。谈判破裂，181(II) 没有形成，巴勒斯坦问题被推回下一届大会。",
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
      "summary": "谈判拖到届会结束，181(II) 未能表决。",
      "epilogue": "第 2 届联会议程耗尽，特设委员会只留下报告。分治计划没有交付全会表决，委任统治结束后的安排继续悬置。",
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
      "leverage": "领土划分是分治阵营与反对阵营的核心；O2 分治两国是历史落点，但 6 席需要至少 4 票才能通过。",
      "common_mistake": "只盯美苏法三票，忽略英国弃权与埃及/沙特的反对比票；3/5 只有 60%。",
      "specific_advice": "先锁 I2=O2 与 I3=O2，给英国一个不执行的台阶，再争取它从弃权转向赞成。",
      "if_rejected": "若英国不转向，就给沙特或埃及 I4=O3 的保障措辞，换取 I1=O2。",
      "red_flag": "分治阵营说票数够却拒绝给保障条款，摇摆席会回到反对阵营。"
    },
    {
      "issue_id": "I2",
      "leverage": "耶路撒冷地位是法国与英国都关心的圣地问题；国际共管（O2）是历史落点。",
      "common_mistake": "把耶路撒冷直接划给一方，会失去法国与摇摆席。",
      "specific_advice": "用 I2=O2 换法国在 I1=O2 与 I3=O2 上的支持。",
      "if_rejected": "若阿拉伯阵营拒绝国际共管，就退到 I2=O1 并给 I4=O3 作为保障。",
      "red_flag": "分治阵营只谈领土却拒绝圣地安排，法国会降低支持力度。"
    },
    {
      "issue_id": "I3",
      "leverage": "经济联盟是分治计划的配套条款，对英美与法国都有吸引力；O2 是历史落点。",
      "common_mistake": "只谈国界不谈经济联盟，会让分治方案显得不可行。",
      "specific_advice": "用 I3=O2 换 I2=O2（耶路撒冷国际共管）与 I1=O2。",
      "if_rejected": "若反对阵营拒绝经济联盟，就退到 I3=O1 并给 I4=O3。",
      "red_flag": "分治阵营只要政治独立却拒绝经济联盟，摇摆席会质疑两国能否生存。"
    },
    {
      "issue_id": "I4",
      "leverage": "自决与少数权利保障是反对阵营最容易接受的措辞；O2 表述性保障、O3 强制执行保障。",
      "common_mistake": "把保障写成空话（O1），反对阵营会认为分治没有合法性。",
      "specific_advice": "用 I4=O2 换 I1=O2，并用 O3 换取摇摆席支持。",
      "if_rejected": "若反对阵营坚持 O3，就把它写成表述性保障并加国际监督。",
      "red_flag": "反对阵营只要求保障却拒绝任何分治讨论，说明它只想拖延。"
    },
    {
      "issue_id": "I5",
      "leverage": "执行主体是英国最敏感的条款：托管国执行（O1）会把责任压给英国，联合国委员会（O2）是历史落点。",
      "common_mistake": "把 I5 写成英国单方执行，英国会转向反对或继续弃权。",
      "specific_advice": "用 I5=O2（联合国委员会）换英国从弃权转向赞成。",
      "if_rejected": "若英国拒绝 O2，就退到 I5=O1 并给 I1=O2 的保障条款。",
      "red_flag": "英国只接受 O1 却拒绝联合国委员会，分治阵营就要另找摇摆票。"
    }
  ]
};
