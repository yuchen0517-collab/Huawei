window.CASE_DATA = {
  "case": {
    "case_id": "un-palestine-partition-1947",
    "title": "1947·联大第 181(II) 号：巴勒斯坦分治与耶路撒冷地位",
    "case_type_label": "史料局·多边",
    "decision_point": "1947-11-29 联大第 2 届全体会议 A/PV.128 以 33-13-10 通过第 181(II) 号决议",
    "max_rounds": 9
  },
  "parties": [
    {
      "party_id": "us",
      "seat": "美国",
      "short": "美国",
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
            "text": "Future government of Palestine",
            "cite": "Future government of Palestine · 1947-11-29"
          },
          {
            "text": "A/RES/181(II) A ... 22 A/PV.128 29 Nov. 1947 33-13-10 A/516",
            "cite": "Resolutions adopted at the 2nd session · 1947"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "领土划分方案",
            "target": "分治两国",
            "weight": 30
          },
          {
            "issue": "耶路撒冷地位",
            "target": "国际共管",
            "weight": 15
          },
          {
            "issue": "经济联盟与关税",
            "target": "经济联盟",
            "weight": 20
          },
          {
            "issue": "自决与 minority 保障",
            "target": "表述性保障",
            "weight": 15
          },
          {
            "issue": "国际监督与执行主体",
            "target": "联合国委员会",
            "weight": 20
          }
        ],
        "redlines": [
          {
            "issue": "领土划分方案",
            "reason": "不能接受单一国家 O1",
            "hard": false
          },
          {
            "issue": "耶路撒冷地位",
            "reason": "不接受耶路撒冷归入单方",
            "hard": false
          },
          {
            "issue": "国际监督与执行主体",
            "reason": "不接受托管国单独执行 O1",
            "hard": false
          }
        ],
        "batna": {
          "utility": 60,
          "description": "不支持分治则继续托管，失去建立国家的窗口。",
          "basis": "美国支持分治，但国内对承担执行义务有保留。"
        },
        "hidden_task": "凑足 2/3 通过分治并保留经济联盟与耶路撒冷国际共管。",
        "priority_ranking": [
          "领土划分方案",
          "国际监督与执行主体",
          "经济联盟与关税",
          "耶路撒冷地位",
          "自决与 minority 保障"
        ],
        "win_condition": "I1=O2 且 I2=O2，I3=O2。"
      }
    },
    {
      "party_id": "su",
      "seat": "苏联",
      "short": "苏联",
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
            "text": "a two-thirds majority was essential",
            "cite": "The Origins and Evolution of the Palestine Problem, Part II · 1990"
          },
          {
            "text": "Future government of Palestine",
            "cite": "Future government of Palestine · 1947-11-29"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "领土划分方案",
            "target": "分治两国",
            "weight": 30
          },
          {
            "issue": "耶路撒冷地位",
            "target": "国际共管",
            "weight": 15
          },
          {
            "issue": "经济联盟与关税",
            "target": "经济联盟",
            "weight": 15
          },
          {
            "issue": "自决与 minority 保障",
            "target": "表述性保障",
            "weight": 20
          },
          {
            "issue": "国际监督与执行主体",
            "target": "联合国委员会",
            "weight": 20
          }
        ],
        "redlines": [
          {
            "issue": "领土划分方案",
            "reason": "不能接受单一国家 O1",
            "hard": false
          },
          {
            "issue": "自决与 minority 保障",
            "reason": "需要少数权利保障",
            "hard": false
          }
        ],
        "batna": {
          "utility": 55,
          "description": "维持反殖民叙事，支持分治但强调苏联影响。",
          "basis": "苏联支持分治，但希望与美国的方案保持区别。"
        },
        "hidden_task": "支持分治但把反殖民与民族自决叙事写进保障条款。",
        "priority_ranking": [
          "领土划分方案",
          "自决与 minority 保障",
          "经济联盟与关税",
          "耶路撒冷地位",
          "国际监督与执行主体"
        ],
        "win_condition": "I1=O2 且 I4 为 O2/O3。"
      }
    },
    {
      "party_id": "uk",
      "seat": "英国",
      "short": "英国",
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
            "text": "Future government of Palestine",
            "cite": "Future government of Palestine · 1947-11-29"
          },
          {
            "text": "the two-thirds majority required by our rules",
            "cite": "The Origins and Evolution of the Palestine Problem, Part II · 1990"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "领土划分方案",
            "target": "联邦制",
            "weight": 15
          },
          {
            "issue": "耶路撒冷地位",
            "target": "国际共管",
            "weight": 20
          },
          {
            "issue": "经济联盟与关税",
            "target": "经济联盟",
            "weight": 15
          },
          {
            "issue": "自决与 minority 保障",
            "target": "表述性保障",
            "weight": 20
          },
          {
            "issue": "国际监督与执行主体",
            "target": "托管国执行",
            "weight": 30
          }
        ],
        "redlines": [
          {
            "issue": "国际监督与执行主体",
            "reason": "不接受多国共管 O3 把执行强加给英国",
            "hard": false
          },
          {
            "issue": "领土划分方案",
            "reason": "不能接受单一国家 O1",
            "hard": false
          }
        ],
        "batna": {
          "utility": 50,
          "description": "继续托管，避免承担执行责任。",
          "basis": "英国作为托管国希望退场，但不愿被要求执行分治。"
        },
        "hidden_task": "避免被要求强制执行分治，维持托管国退场空间。",
        "priority_ranking": [
          "国际监督与执行主体",
          "领土划分方案",
          "耶路撒冷地位",
          "自决与 minority 保障",
          "经济联盟与关税"
        ],
        "win_condition": "I5=O1 且 I1 不高于 O2。"
      }
    },
    {
      "party_id": "fr",
      "seat": "法国",
      "short": "法国",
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
            "text": "Future government of Palestine",
            "cite": "Future government of Palestine · 1947-11-29"
          },
          {
            "text": "Report of the Ad Hoc Committee on the Palestinian Question",
            "cite": "Report of the Ad Hoc Committee on the Palestinian Question · 1947"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "领土划分方案",
            "target": "分治两国",
            "weight": 30
          },
          {
            "issue": "耶路撒冷地位",
            "target": "国际共管",
            "weight": 30
          },
          {
            "issue": "经济联盟与关税",
            "target": "经济联盟",
            "weight": 10
          },
          {
            "issue": "自决与 minority 保障",
            "target": "表述性保障",
            "weight": 15
          },
          {
            "issue": "国际监督与执行主体",
            "target": "联合国委员会",
            "weight": 15
          }
        ],
        "redlines": [
          {
            "issue": "领土划分方案",
            "reason": "不能接受单一国家 O1",
            "hard": false
          },
          {
            "issue": "耶路撒冷地位",
            "reason": "支持耶路撒冷国际安排",
            "hard": false
          }
        ],
        "batna": {
          "utility": 55,
          "description": "支持分治，但避免被拖入圣地执行。",
          "basis": "法国支持分治，但在圣地与阿拉伯世界有传统影响。"
        },
        "hidden_task": "推动耶路撒冷国际共管与圣地安排。",
        "priority_ranking": [
          "领土划分方案",
          "耶路撒冷地位",
          "自决与 minority 保障",
          "国际监督与执行主体",
          "经济联盟与关税"
        ],
        "win_condition": "I2=O2 且 I1=O2。"
      }
    },
    {
      "party_id": "eg",
      "seat": "埃及",
      "short": "埃及",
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
            "text": "Future government of Palestine",
            "cite": "Future government of Palestine · 1947-11-29"
          },
          {
            "text": "a two-thirds majority was essential",
            "cite": "The Origins and Evolution of the Palestine Problem, Part II · 1990"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "领土划分方案",
            "target": "单一国家",
            "weight": 35
          },
          {
            "issue": "耶路撒冷地位",
            "target": "归属一国",
            "weight": 15
          },
          {
            "issue": "经济联盟与关税",
            "target": "无联盟",
            "weight": 10
          },
          {
            "issue": "自决与 minority 保障",
            "target": "表述性保障",
            "weight": 20
          },
          {
            "issue": "国际监督与执行主体",
            "target": "联合国委员会",
            "weight": 20
          }
        ],
        "redlines": [
          {
            "issue": "领土划分方案",
            "reason": "不能接受分治 O2/O3",
            "hard": false
          },
          {
            "issue": "耶路撒冷地位",
            "reason": "耶路撒冷不能交给国际共管",
            "hard": false
          }
        ],
        "batna": {
          "utility": 35,
          "description": "反对分治，联合阿拉伯国家施压。",
          "basis": "埃及在阿拉伯集团中有动员能力，但难以单独否决 2/3。"
        },
        "hidden_task": "阻止分治，保住单一国家与阿拉伯自决。",
        "priority_ranking": [
          "领土划分方案",
          "耶路撒冷地位",
          "自决与 minority 保障",
          "国际监督与执行主体",
          "经济联盟与关税"
        ],
        "win_condition": "I1=O1。"
      }
    },
    {
      "party_id": "sa",
      "seat": "沙特阿拉伯",
      "short": "沙特阿拉伯",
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
            "text": "Future government of Palestine",
            "cite": "Future government of Palestine · 1947-11-29"
          },
          {
            "text": "a two-thirds majority was essential",
            "cite": "The Origins and Evolution of the Palestine Problem, Part II · 1990"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "领土划分方案",
            "target": "单一国家",
            "weight": 40
          },
          {
            "issue": "耶路撒冷地位",
            "target": "归属一国",
            "weight": 20
          },
          {
            "issue": "经济联盟与关税",
            "target": "无联盟",
            "weight": 10
          },
          {
            "issue": "自决与 minority 保障",
            "target": "表述性保障",
            "weight": 15
          },
          {
            "issue": "国际监督与执行主体",
            "target": "联合国委员会",
            "weight": 15
          }
        ],
        "redlines": [
          {
            "issue": "领土划分方案",
            "reason": "坚持单一国家 O1，反对分治/联邦",
            "hard": false
          },
          {
            "issue": "耶路撒冷地位",
            "reason": "圣地不能交给国际共管",
            "hard": false
          }
        ],
        "batna": {
          "utility": 35,
          "description": "反对分治，强调圣地与统一国家。",
          "basis": "沙特在阿拉伯与伊斯兰世界有宗教地位，但票数有限。"
        },
        "hidden_task": "阻止分治并保住圣地诉求。",
        "priority_ranking": [
          "领土划分方案",
          "耶路撒冷地位",
          "自决与 minority 保障",
          "国际监督与执行主体",
          "经济联盟与关税"
        ],
        "win_condition": "I1=O1 且 I2=O1。"
      }
    }
  ]
};
