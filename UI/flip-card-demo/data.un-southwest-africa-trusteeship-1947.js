window.CASE_DATA = {
  "case": {
    "case_id": "un-southwest-africa-trusteeship-1947",
    "title": "1947·西南非洲托管问题：合并、监督与自决的 2/3 表决",
    "case_type_label": "史料局·多边",
    "decision_point": "1947-11-01 联大第 2 届 C.4，A/PV.105 表决通过（41-10-4）",
    "max_rounds": 9
  },
  "parties": [
    {
      "party_id": "za",
      "seat": "南非联邦",
      "short": "南非联邦",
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
            "text": "question of South West Africa",
            "cite": "Consideration of proposed new trusteeship agreements: question of South West Africa · 1947-11-01"
          },
          {
            "text": "A/RES/141(II) ... C.4 25 A/PV.105 01 Nov. 1947 41-10-4",
            "cite": "Resolutions adopted at the 2nd session · 1947"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "是否提交托管协定",
            "target": "拒绝",
            "weight": 25
          },
          {
            "issue": "西南非洲地位",
            "target": "合并入南非",
            "weight": 30
          },
          {
            "issue": "国际监督与报告",
            "target": "无",
            "weight": 15
          },
          {
            "issue": "自决时间表",
            "target": "无",
            "weight": 15
          },
          {
            "issue": "领土完整与边界",
            "target": "维持",
            "weight": 15
          }
        ],
        "redlines": [
          {
            "issue": "西南非洲地位",
            "reason": "不接受托管或独立 O3",
            "hard": false
          },
          {
            "issue": "是否提交托管协定",
            "reason": "不能现在就提交托管协定 O1",
            "hard": false
          },
          {
            "issue": "国际监督与报告",
            "reason": "绝不接受实地视察 O3",
            "hard": false
          },
          {
            "issue": "领土完整与边界",
            "reason": "领土现状不能被国际确认改变",
            "hard": false
          }
        ],
        "batna": {
          "utility": 60,
          "description": "继续依委任统治现状管理西南非洲，拒绝国际监督。",
          "basis": "南非实际控制西南非洲并拥有国内支持，但面临国际法院与联大压力。"
        },
        "hidden_task": "顶住国际压力，把合并或至少现状维持写进结果。",
        "priority_ranking": [
          "西南非洲地位",
          "是否提交托管协定",
          "国际监督与报告",
          "领土完整与边界",
          "自决时间表"
        ],
        "win_condition": "I2=O1 且 I1=O3。"
      }
    },
    {
      "party_id": "uk",
      "seat": "英国",
      "short": "英国",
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
            "text": "question of South West Africa",
            "cite": "Consideration of proposed new trusteeship agreements: question of South West Africa · 1947-11-01"
          },
          {
            "text": "A/RES/141(II) ... C.4 25 A/PV.105 01 Nov. 1947 41-10-4",
            "cite": "Resolutions adopted at the 2nd session · 1947"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "是否提交托管协定",
            "target": "拖延",
            "weight": 15
          },
          {
            "issue": "西南非洲地位",
            "target": "委任统治延续",
            "weight": 25
          },
          {
            "issue": "国际监督与报告",
            "target": "年度报告",
            "weight": 15
          },
          {
            "issue": "自决时间表",
            "target": "分阶段",
            "weight": 20
          },
          {
            "issue": "领土完整与边界",
            "target": "维持",
            "weight": 25
          }
        ],
        "redlines": [
          {
            "issue": "西南非洲地位",
            "reason": "不接受托管或独立 O3",
            "hard": false
          },
          {
            "issue": "是否提交托管协定",
            "reason": "不能接受立即提交 O1",
            "hard": false
          },
          {
            "issue": "领土完整与边界",
            "reason": "边界现状不能被国际确认改变",
            "hard": false
          }
        ],
        "batna": {
          "utility": 50,
          "description": "维持现状与帝国利益，避免与南非冲突。",
          "basis": "英国与南非有紧密的帝国联系，但也要顾及与英联邦及美国的关系。"
        },
        "hidden_task": "在支持现状与避免被孤立之间留有余地。",
        "priority_ranking": [
          "西南非洲地位",
          "是否提交托管协定",
          "领土完整与边界",
          "自决时间表",
          "国际监督与报告"
        ],
        "win_condition": "I2 为 O1/O2 且 I5=O1。"
      }
    },
    {
      "party_id": "us",
      "seat": "美国",
      "short": "美国",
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
            "text": "question of South West Africa",
            "cite": "Consideration of proposed new trusteeship agreements: question of South West Africa · 1947-11-01"
          },
          {
            "text": "two-thirds majority",
            "cite": "Charter of the United Nations, Article 18 · 1945-06-26"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "是否提交托管协定",
            "target": "提交",
            "weight": 15
          },
          {
            "issue": "西南非洲地位",
            "target": "托管/独立",
            "weight": 25
          },
          {
            "issue": "国际监督与报告",
            "target": "实地视察",
            "weight": 25
          },
          {
            "issue": "自决时间表",
            "target": "分阶段",
            "weight": 15
          },
          {
            "issue": "领土完整与边界",
            "target": "国际确认",
            "weight": 20
          }
        ],
        "redlines": [
          {
            "issue": "西南非洲地位",
            "reason": "不能接受合并入南非 O1",
            "hard": false
          },
          {
            "issue": "国际监督与报告",
            "reason": "不能接受无监督 O1",
            "hard": false
          },
          {
            "issue": "是否提交托管协定",
            "reason": "不能接受南非无限期拖延 O3",
            "hard": false
          }
        ],
        "batna": {
          "utility": 45,
          "description": "推动国际监督并反对单方合并，但不愿为托管承担执行成本。",
          "basis": "美国支持反殖民原则，但国内对承担托管义务兴趣有限。"
        },
        "hidden_task": "用国际监督与反合并立场争取中间票。",
        "priority_ranking": [
          "西南非洲地位",
          "国际监督与报告",
          "是否提交托管协定",
          "领土完整与边界",
          "自决时间表"
        ],
        "win_condition": "I2=O3 且 I3 为 O2/O3。"
      }
    },
    {
      "party_id": "su",
      "seat": "苏联",
      "short": "苏联",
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
            "text": "two-thirds majority",
            "cite": "Charter of the United Nations, Article 18 · 1945-06-26"
          },
          {
            "text": "question of South West Africa",
            "cite": "Consideration of proposed new trusteeship agreements: question of South West Africa · 1947-11-01"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "是否提交托管协定",
            "target": "提交",
            "weight": 20
          },
          {
            "issue": "西南非洲地位",
            "target": "托管/独立",
            "weight": 25
          },
          {
            "issue": "国际监督与报告",
            "target": "实地视察",
            "weight": 20
          },
          {
            "issue": "自决时间表",
            "target": "明确年限",
            "weight": 20
          },
          {
            "issue": "领土完整与边界",
            "target": "国际确认",
            "weight": 15
          }
        ],
        "redlines": [
          {
            "issue": "西南非洲地位",
            "reason": "不能接受合并入南非 O1",
            "hard": false
          },
          {
            "issue": "自决时间表",
            "reason": "不能接受无自决时间表 O1",
            "hard": false
          },
          {
            "issue": "是否提交托管协定",
            "reason": "不能接受南非继续拒绝提交 O3",
            "hard": false
          }
        ],
        "batna": {
          "utility": 25,
          "description": "在联大与托管委员会持续批评南非。",
          "basis": "苏联在反殖民议题上有道义与阵营动员能力，但票数不足以单独形成 2/3。"
        },
        "hidden_task": "把自决与实地视察写进决议。",
        "priority_ranking": [
          "西南非洲地位",
          "自决时间表",
          "是否提交托管协定",
          "国际监督与报告",
          "领土完整与边界"
        ],
        "win_condition": "I2=O3 且 I4=O3。"
      }
    },
    {
      "party_id": "in",
      "seat": "印度",
      "short": "印度",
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
            "text": "question of South West Africa",
            "cite": "Consideration of proposed new trusteeship agreements: question of South West Africa · 1947-11-01"
          },
          {
            "text": "two-thirds majority",
            "cite": "Charter of the United Nations, Article 18 · 1945-06-26"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "是否提交托管协定",
            "target": "提交",
            "weight": 20
          },
          {
            "issue": "西南非洲地位",
            "target": "托管/独立",
            "weight": 25
          },
          {
            "issue": "国际监督与报告",
            "target": "实地视察",
            "weight": 20
          },
          {
            "issue": "自决时间表",
            "target": "明确年限",
            "weight": 20
          },
          {
            "issue": "领土完整与边界",
            "target": "国际确认",
            "weight": 15
          }
        ],
        "redlines": [
          {
            "issue": "西南非洲地位",
            "reason": "不能接受合并入南非 O1",
            "hard": false
          },
          {
            "issue": "自决时间表",
            "reason": "不能接受无自决时间表 O1",
            "hard": false
          }
        ],
        "batna": {
          "utility": 40,
          "description": "在反殖民集团内继续施压，同时保留与英美的沟通。",
          "basis": "印度在亚非集团中有发言权，但需要避免与英美全面对抗。"
        },
        "hidden_task": "在反殖民与英美之间当摇摆票，换取自决时间表。",
        "priority_ranking": [
          "自决时间表",
          "西南非洲地位",
          "是否提交托管协定",
          "国际监督与报告",
          "领土完整与边界"
        ],
        "win_condition": "I4 为 O2/O3 且 I2=O3。"
      }
    },
    {
      "party_id": "eg",
      "seat": "埃及",
      "short": "埃及",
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
            "text": "question of South West Africa",
            "cite": "Consideration of proposed new trusteeship agreements: question of South West Africa · 1947-11-01"
          },
          {
            "text": "two-thirds majority",
            "cite": "Charter of the United Nations, Article 18 · 1945-06-26"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "是否提交托管协定",
            "target": "提交",
            "weight": 15
          },
          {
            "issue": "西南非洲地位",
            "target": "托管/独立",
            "weight": 25
          },
          {
            "issue": "国际监督与报告",
            "target": "年度报告",
            "weight": 20
          },
          {
            "issue": "自决时间表",
            "target": "明确年限",
            "weight": 20
          },
          {
            "issue": "领土完整与边界",
            "target": "国际确认",
            "weight": 20
          }
        ],
        "redlines": [
          {
            "issue": "西南非洲地位",
            "reason": "不能接受合并入南非 O1",
            "hard": false
          },
          {
            "issue": "是否提交托管协定",
            "reason": "不能接受南非继续拒绝 O3",
            "hard": false
          }
        ],
        "batna": {
          "utility": 45,
          "description": "以阿拉伯—非洲集团声援自决。",
          "basis": "埃及在阿拉伯与非洲集团中有动员能力，但对南非直接影响力有限。"
        },
        "hidden_task": "结束委任统治，明确自决时间表。",
        "priority_ranking": [
          "西南非洲地位",
          "自决时间表",
          "是否提交托管协定",
          "国际监督与报告",
          "领土完整与边界"
        ],
        "win_condition": "I2=O3 且 I4=O3。"
      }
    }
  ]
};
