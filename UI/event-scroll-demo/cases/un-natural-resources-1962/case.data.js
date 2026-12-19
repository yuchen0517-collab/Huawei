/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */
(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})["un-natural-resources-1962"] = {
  "meta": {
    "case_id": "un-natural-resources-1962",
    "title": "1962·联大第1803号决议：自然资源永久主权与补偿标准",
    "type": "historical",
    "case_type_label": "史料局·多边",
    "timeframe": "1952-04-16 至 1962-12-14",
    "decision_point": "1962-12-14 联大表决第1803号决议前夜",
    "max_rounds": 17,
    "historical": {
      "ending_id": "E01",
      "terminal_type": "FULL_AGREEMENT",
      "clause_values": {
        "永久主权确认": "O3",
        "外资准入与利润": "O3",
        "国有化与补偿": "O3",
        "外资协议遵守": "O3",
        "争端解决": "O3"
      },
      "passed_clauses": [
        "永久主权确认",
        "外资准入与利润",
        "国有化与补偿",
        "外资协议遵守",
        "争端解决"
      ],
      "signatories": [
        "cl",
        "us",
        "uk",
        "fr",
        "su",
        "gh"
      ]
    },
    "relationships_initial": {
      "cl": {
        "us": 45,
        "uk": 45,
        "fr": 40,
        "su": 55,
        "gh": 70
      },
      "us": {
        "cl": 50,
        "uk": 75,
        "fr": 65,
        "su": 20,
        "gh": 40
      },
      "uk": {
        "cl": 45,
        "us": 75,
        "fr": 65,
        "su": 20,
        "gh": 45
      },
      "fr": {
        "cl": 45,
        "us": 65,
        "uk": 65,
        "su": 30,
        "gh": 40
      },
      "su": {
        "cl": 55,
        "us": 20,
        "uk": 20,
        "fr": 30,
        "gh": 55
      },
      "gh": {
        "cl": 70,
        "us": 40,
        "uk": 45,
        "fr": 40,
        "su": 55
      }
    },
    "seats": [
      {
        "party_id": "cl",
        "label": "智利（起草国）",
        "player_selectable": true
      },
      {
        "party_id": "us",
        "label": "美国",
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
        "party_id": "su",
        "label": "苏联",
        "player_selectable": true
      },
      {
        "party_id": "gh",
        "label": "加纳",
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
        "round": 2,
        "label": "是否把决议列为重要问题、按2/3表决",
        "options": [
          "列为重要问题",
          "简单多数表决",
          "推迟表决"
        ]
      },
      {
        "round": 4,
        "label": "国有化补偿写国内法还是国际法",
        "options": [
          "国内法加国际法适当补偿",
          "充分及时有效补偿",
          "仅国内法补偿",
          "不写补偿"
        ]
      },
      {
        "round": 6,
        "label": "外资协议是否必须善意遵守",
        "options": [
          "必须遵守",
          "可重新谈判",
          "东道国可单方修改",
          "留给国内法"
        ]
      }
    ],
    "briefing_source_ids": [
      "S01",
      "S03",
      "S04",
      "S06",
      "S07"
    ]
  },
  "background": "20世纪50年代，亚非拉新独立国家要求在政治独立之后进一步掌握本国自然资源和经济发展。1952年智利在人权委员会提出把自然资源永久主权纳入自决权；1958年联大设立自然资源永久主权委员会，1961年委员会以智利草案为基础形成八项原则。1962年第二委员会经过十五次会议、二十六次表决，以60票赞成、5票反对、22票弃权通过草案并提交联大。发达国家强调国际法、补偿与投资保护，发展中国家强调国家控制、国有化与经济发展，法律程序与南北利益交织。12月14日，美国动议把决议列为《宪章》第18条下的重要问题，要求出席并投票会员国2/3多数。现在六方代表在联大表决前夜就文本最后表述进行磋商。",
  "assumptions": [
    {
      "assumption_id": "A1",
      "text": "本局以智利、美国、英国、法国、苏联、加纳六个关键行为体模拟联大全体会员国表决；实际大会有更多会员国，最终票数为87-2-12。",
      "reason": "游戏固定席位上限为六席；六席覆盖起草国、主要资本输出国、社会主义阵营和新独立国家。",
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
      "text": "六方私有目标、权重、红线与BATNA为依据公开立场和投票记录作出的训练设定，不是历史人物真实底线。",
      "reason": "史料未记录所有代表的内部谈判底线；不把推演伪装成史实。",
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
      "text": "本局把《宪章》第18条的“出席并投票会员国2/3多数”落实为六席中出席并投票者的2/3，弃权不计入分母。",
      "reason": "这是本案例的2/3投票机制；与史实87-2-12的全体会员国表决形式不同。",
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
      "text": "本局决策点定为1962年12月14日联大表决前夜，文本为第二委员会提交的草案，允许六方提出最后修改。",
      "reason": "把真实表决前夜改造成可操作的六方谈判桌。",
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
      "text": "加纳与苏联最终弃权的具体动机史料记载有限；其私有目标中的“保留”设定为训练假设，不作为被引用的史实。",
      "reason": "已有记录确认两国弃权，但弃权的详细内部理由需保持谨慎。",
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
      "party_id": "cl",
      "name": "智利",
      "role_label": "起草国",
      "public": {
        "institution": "智利常驻联合国代表团",
        "position": "智利自1952年起推动把自然资源永久主权写入自决权，主张各国人民有权自主决定资源的勘探、开发与处置，国有化与征收应基于公共目的并给予补偿。智利倾向支持大会宣言，同时愿在补偿标准和争端解决上与资本输出国寻求折中，避免宣言因措辞过激而流产。",
        "position_highlights": [
          "把自然资源永久主权写入自决权",
          "国有化与征收应基于公共目的并给予补偿",
          "愿在补偿标准和争端解决上与资本输出国寻求折中"
        ],
        "style": "原则先行，愿意用程序与措辞交换空间",
        "public_constraints": [
          "不能放弃自然资源永久主权与自决的联系",
          "补偿须有适当标准并顾及国内法"
        ],
        "key_quotes": [
          {
            "text": "The right of the peoples to self-determination shall also include permanent sovereignty over their natural wealth and resources.",
            "source_id": "S06"
          },
          {
            "text": "The right of peoples and nations to permanent sovereignty over their natural wealth and resources must be exercised for the benefit of the people of the State concerned.",
            "source_id": "S07"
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
            "target": "O4",
            "weight": 0.15,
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
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O3",
            "weight": 0.25,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "hard": true,
            "reason": "不接受无偿征收（O5）"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "hard": true,
            "reason": "不接受绝对主权、不受约束的表述（O5）"
          }
        ],
        "batna": {
          "utility": 45,
          "description": "若宣言未能通过，智利可继续通过联合国经社理事会与双边渠道推动资源主权，但缺乏普遍政治宣言。",
          "basis": "1952年以来智利草案与委员会报告"
        },
        "hidden_task": "让宣言在最后文本中保留“永久主权”与适当补偿，避免被改写成纯投资保护文本。",
        "priority_ranking": [
          "I1",
          "I5",
          "I3",
          "I4",
          "I2"
        ],
        "win_condition": "宣言明确永久主权，并含适当补偿；智利被视为起草推动者。"
      }
    },
    {
      "party_id": "us",
      "name": "美国",
      "role_label": "资本输出国",
      "public": {
        "institution": "美国常驻联合国代表团",
        "position": "美国支持各国对自然资源的主权，但强调主权须伴随国际法义务：对外资的征收应给予适当补偿，投资协定应善意遵守，争端应可提交国际仲裁。美方认为1962年草案在主权与投资保护之间基本平衡，但反对为加强主权而采取不受国际法约束的措施；为推动宣言通过，美方主张把草案作为《宪章》第18条重要问题表决。",
        "position_highlights": [
          "主权须伴随国际法义务",
          "对外资的征收应给予适当补偿",
          "主张把草案作为《宪章》第18条重要问题表决"
        ],
        "style": "法律措辞优先，先定标准再谈金额与程序",
        "public_constraints": [
          "不接受无偿征收或仅按国内法补偿",
          "投资协定与资本流动须受保护"
        ],
        "key_quotes": [
          {
            "text": "my delegation moves that the General Assembly decides, pursuant to Article 18, paragraph 3, of the Charter, and rule 87 of the rules of procedure, that this resolution constitutes an important question, the adoption of which will require a two-thirds majority of the Members present and voting.",
            "source_id": "S03"
          },
          {
            "text": "If operative paragraph 5 is retained … the United States will regretfully have to vote against the draft resolution.",
            "source_id": "S03"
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
            "target": "O3",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O2",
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
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "不能接受仅按国内法补偿或无偿征收"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O1",
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "自由缔结的投资协定必须受到保护"
          }
        ],
        "batna": {
          "utility": 55,
          "description": "维持现行双边投资条约与外交压力，阻止不利宣言。",
          "basis": "美国投资与外交影响力"
        },
        "hidden_task": "把国际法、补偿和投资协定保护留在文本中，同时避免美国被贴上反对宣言的标签。",
        "priority_ranking": [
          "I3",
          "I4",
          "I5",
          "I2",
          "I1"
        ],
        "win_condition": "宣言承认国际法、补偿与投资协定保护，未给无偿征收留下空间。"
      }
    },
    {
      "party_id": "uk",
      "name": "英国",
      "role_label": "资本输出国",
      "public": {
        "institution": "英国常驻联合国代表团",
        "position": "英国承认各国对自然资源的永久主权，同时关注国际投资与资本流动：征收应遵循国际法并给予补偿，投资协定应受尊重，否则可能 deter 资本流入发展中国家。英方支持宣言，但要求删除或限制可能被解释为无限制支持征收的措辞；1962年英方要求对争议段落单独表决，最终对决议投赞成票。",
        "position_highlights": [
          "承认各国对自然资源的永久主权",
          "要求删除或限制可能被解释为无限制支持征收的措辞",
          "最终对决议投赞成票"
        ],
        "style": "低调务实，先改措辞再谈票",
        "public_constraints": [
          "不能接受无限制支持征收的措辞",
          "须保护投资者与资本流动"
        ],
        "key_quotes": [
          {
            "text": "this goes far towards nullifying many of the other aspects of the draft resolution to which we attach great importance",
            "source_id": "S03"
          },
          {
            "text": "there was a danger that this draft resolution … might have the effect of deterring investors",
            "source_id": "S03"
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
            "target": "O3",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O2",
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
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "投资者须得到国际法下的补偿"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O1",
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "投资协定必须受到尊重"
          }
        ],
        "batna": {
          "utility": 50,
          "description": "维持现有投资保护安排，避免接受无补偿征收。",
          "basis": "英国投资利益与既有条约网络"
        },
        "hidden_task": "阻止无限制支持征收的措辞，并维持英国的投资保护立场。",
        "priority_ranking": [
          "I3",
          "I4",
          "I5",
          "I2",
          "I1"
        ],
        "win_condition": "投资者保护与资本流动受到保障，宣言仍获通过。"
      }
    },
    {
      "party_id": "fr",
      "name": "法国",
      "role_label": "法律审查派",
      "public": {
        "institution": "法国常驻联合国代表团",
        "position": "法国不否认各国对自然资源的主权，但认为这项议题涉及复杂、微妙的法律问题，应由第六委员会或国际法委员会等法律机构研究，而不是由第二委员会直接定稿。法方强调补偿与国际法标准，主张争端解决应有国际仲裁渠道；1962年法国对最终决议投反对票，理由是程序与法律依据不足，而非单纯反对主权原则。",
        "position_highlights": [
          "应由第六委员会或国际法委员会等法律机构研究",
          "法方强调补偿与国际法标准",
          "1962年法国对最终决议投反对票"
        ],
        "style": "法律程序优先，突出问题定性",
        "public_constraints": [
          "法律问题应交由法律机构审查",
          "补偿与争端解决须有国际法标准"
        ],
        "key_quotes": [
          {
            "text": "we do not think that the Second Committee is equipped to settle a problem with such complex and delicate legal implications",
            "source_id": "S04"
          },
          {
            "text": "the opinion of United Nations organs competent to deal with legal questions, such as the Sixth Committee … or the International Law Commission, should have been sought",
            "source_id": "S04"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O2",
            "weight": 0.1,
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
            "weight": 0.3,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "不能放弃国际法与补偿标准"
          },
          {
            "issue_id": "I5",
            "op": "in",
            "value": [
              "O1",
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "争端解决不能排除国际仲裁渠道"
          }
        ],
        "batna": {
          "utility": 40,
          "description": "把问题留在法律机构讨论，维持既有国际法立场。",
          "basis": "第六委员会/国际法委员会渠道"
        },
        "hidden_task": "把法律标准问题推给第六委员会或国际法委员会，或至少把国际法标准写进文本。",
        "priority_ranking": [
          "I5",
          "I3",
          "I2",
          "I4",
          "I1"
        ],
        "win_condition": "文本经过法律机构审查或明确国际法标准；否则保留反对票。"
      }
    },
    {
      "party_id": "su",
      "name": "苏联",
      "role_label": "社会主义阵营",
      "public": {
        "institution": "苏联常驻联合国代表团",
        "position": "苏联支持反殖民和自然资源永久主权，主张各国人民有权不受阻碍地实施国有化、征收及其他维护主权的措施；认为西方提出的补偿标准与投资保护会限制发展中国家。苏方在1962年提出强化国有化权利的修正案，但未获通过；最终对未足够强硬的文本投弃权票。",
        "position_highlights": [
          "不受阻碍地实施国有化、征收",
          "西方提出的补偿标准与投资保护会限制发展中国家",
          "最终对未足够强硬的文本投弃权票"
        ],
        "style": "以反殖民原则定调，修正案先行",
        "public_constraints": [
          "国有化与征收不得被国际法或投资保护阻断",
          "主权须服务于人民利益与反殖民目标"
        ],
        "key_quotes": [
          {
            "text": "Confirms the inalienable rights of peoples and nations to the unobstructed execution of nationalization, expropriation and other essential measures aimed at protecting and strengthening their sovereignty over their natural wealth and resources.",
            "source_id": "S16"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O5",
            "weight": 0.25,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O5",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O5",
            "weight": 0.25,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O5",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O4",
            "weight": 0.2,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O1",
              "O3",
              "O4",
              "O5"
            ],
            "hard": true,
            "reason": "不接受投资者母国标准（O2）"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O3",
              "O4",
              "O5"
            ],
            "hard": true,
            "reason": "不接受充分及时有效补偿条款（O2）"
          }
        ],
        "batna": {
          "utility": 35,
          "description": "继续通过社会主义阵营和反殖民议程推动更激进的国有化主张。",
          "basis": "苏联阵营与反殖民支持"
        },
        "hidden_task": "把“不受阻碍的国有化”与反殖民语言写进文本；如达不到，保留弃权姿态。",
        "priority_ranking": [
          "I3",
          "I1",
          "I2",
          "I5",
          "I4"
        ],
        "win_condition": "宣言写入不受阻碍的国有化或征收权，或至少不被西方投资保护条款绑死。"
      }
    },
    {
      "party_id": "gh",
      "name": "加纳",
      "role_label": "新独立国家",
      "public": {
        "institution": "加纳常驻联合国代表团",
        "position": "加纳是1957年独立的新国家，把自然资源主权视为经济自决与发展权的一部分，主张东道国有权按本国利益决定资源开发、外资条件与利润分配，并要求联合国继续研究经济自决问题。加纳在1962年第二委员会支持草案，但在联大最终表决中弃权，反映其对文本力度与后续安排仍有保留。",
        "position_highlights": [
          "把自然资源主权视为经济自决与发展权的一部分",
          "东道国有权按本国利益决定资源开发、外资条件与利润分配",
          "加纳在1962年第二委员会支持草案，但在联大最终表决中弃权"
        ],
        "style": "发展权与反殖民并重，强调后续行动",
        "public_constraints": [
          "主权须服务于经济自决与发展",
          "反对削弱东道国控制"
        ],
        "key_quotes": [
          {
            "text": "In plenary session, Ghana proposed that the item be allocated to the Second Committee as the question in fact dealt with economic self-determination.",
            "source_id": "S21"
          },
          {
            "text": "Abstaining: … Ghana.",
            "source_id": "S04"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O4",
            "weight": 0.25,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O4",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": "O4",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O4",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O3",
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
              "O3",
              "O4",
              "O5"
            ],
            "hard": true,
            "reason": "不接受弱化为主权须依国际法（O2）"
          },
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O1",
              "O3",
              "O4",
              "O5"
            ],
            "hard": true,
            "reason": "不接受投资者母国标准（O2）"
          }
        ],
        "batna": {
          "utility": 30,
          "description": "继续在联合国推动经济自决与发展融资的后续议程。",
          "basis": "新独立国家集团与经社理事会渠道"
        },
        "hidden_task": "把经济自决与后续联合国研究写入文本，强调发展中国家的发展权。",
        "priority_ranking": [
          "I1",
          "I5",
          "I3",
          "I4",
          "I2"
        ],
        "win_condition": "宣言把主权与经济自决、发展合作联系起来，并推动后续联合国行动。"
      }
    }
  ],
  "issues": [
    {
      "issue_id": "I1",
      "name": "永久主权确认",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "无专门宣言（现状）",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "主权须依国际法",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "主权服务本国发展",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "主权优先于外资利益",
          "order": 4
        },
        {
          "option_id": "O5",
          "label": "绝对主权不受约束",
          "order": 5
        }
      ],
      "initial": "O1",
      "description": "是否以大会宣言确认各国人民对自然资源的永久主权，以及它与自决、国际法和外资保护的关系。1952年以来智利等发展中国家推动主权入宣言，美英法强调国际法义务，苏联主张更强的主权控制；现状是只有零散决议、无统一宣言。"
    },
    {
      "issue_id": "I2",
      "name": "外资准入与利润",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "无统一规则（现状）",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "投资者母国标准",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "东道国规则加国际法",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "东道国法律",
          "order": 4
        },
        {
          "option_id": "O5",
          "label": "东道国单方决定",
          "order": 5
        }
      ],
      "initial": "O1",
      "description": "外资的勘探、开发、处置与利润分配按谁的规则：投资者母国标准、东道国规则与国际法结合，还是东道国单方决定。资源国要控制资源，资本输出国要保护投资，折中方案是东道国规则加国际法。"
    },
    {
      "issue_id": "I3",
      "name": "国有化与补偿",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "无一般规则（现状）",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "充分及时有效补偿",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "公共目的加适当补偿",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "仅按国内法补偿",
          "order": 4
        },
        {
          "option_id": "O5",
          "label": "无偿征收",
          "order": 5
        }
      ],
      "initial": "O1",
      "description": "国有化、征收或征用的条件与补偿是核心。草案主张公共目的与适当补偿，资本输出国希望充分、及时、有效补偿，资源国强调国内法与主权，苏联主张不受阻碍的国有化；补偿争议的管辖也会影响本条款。"
    },
    {
      "issue_id": "I4",
      "name": "外资协议遵守",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "无统一规则（现状）",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "条约和国际法优先",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "善意遵守自由缔结协议",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "可依情势变更重谈",
          "order": 4
        },
        {
          "option_id": "O5",
          "label": "东道国可单方修改",
          "order": 5
        }
      ],
      "initial": "O1",
      "description": "主权国家间自由缔结的外国投资协定是否必须遵守，能否因情势变更重新谈判，还是东道国可以单方修改。草案第8段要求善意遵守；资源国担心旧条约锁死，资本输出国要求合同稳定。"
    },
    {
      "issue_id": "I5",
      "name": "争端解决",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "无统一安排（现状）",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "国际仲裁或国际法院",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "国内管辖优先经同意仲裁",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "仅国内法院",
          "order": 4
        },
        {
          "option_id": "O5",
          "label": "政治协商或联合国机构",
          "order": 5
        }
      ],
      "initial": "O1",
      "description": "补偿或投资争端由谁裁决：国际仲裁或国际法院、东道国法院优先但经同意可国际仲裁，还是仅国内管辖。草案第4段主张国内管辖优先、经当事方同意可公断或国际裁判；资本输出国更希望国际渠道。"
    }
  ],
  "sources": [
    {
      "source_id": "S01",
      "name": "联合国大会第1803(XVII)号决议：天然资源之永久主权（中文）",
      "issuer": "联合国",
      "doc_no": "A/RES/1803(XVII)",
      "url": "https://www.un.org/zh/documents/treaty/A-RES-1803%28XVII%29",
      "published_at": "1962-12-14",
      "confidence": "A",
      "quote": "一、各国人民及各民族行使其对自然财富与资源的永久主权，必须为其国家的发展着想，并以关系国人民的福利为依归。",
      "locator": "宣布第1段",
      "status": "verified"
    },
    {
      "source_id": "S02",
      "name": "Permanent sovereignty over natural resources (A/RES/1803(XVII), English text)",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/RES/1803(XVII)",
      "url": "https://documents.un.org/doc/resolution/gen/nr0/193/11/pdf/nr019311.pdf?OpenElement",
      "published_at": "1962-12-14",
      "confidence": "A",
      "quote": "The right of peoples and nations to permanent sovereignty over their natural wealth and resources must be exercised in the interest of their national development and of the well-being of the people of the State concerned.",
      "locator": "operative paragraph 1",
      "status": "verified"
    },
    {
      "source_id": "S03",
      "name": "General Assembly Official Records, Seventeenth Session, 1193rd Plenary Meeting",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/PV.1193",
      "url": "https://docs.un.org/en/A/PV.1193",
      "published_at": "1962-12-14",
      "confidence": "A",
      "quote": "my delegation moves that the General Assembly decides, pursuant to Article 18, paragraph 3, of the Charter, and rule 87 of the rules of procedure, that this resolution constitutes an important question, the adoption of which will require a two-thirds majority of the Members present and voting.",
      "locator": "para. 76 (United States delegation)",
      "status": "verified"
    },
    {
      "source_id": "S04",
      "name": "General Assembly Official Records, Seventeenth Session, 1194th Plenary Meeting",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/PV.1194",
      "url": "https://docs.un.org/en/A/PV.1194",
      "published_at": "1962-12-14",
      "confidence": "A",
      "quote": "The draft resolution, as amended, was adopted by 87 votes to 2, with 12 abstentions.",
      "locator": "para. 8",
      "status": "verified"
    },
    {
      "source_id": "S05",
      "name": "Report of the Second Committee (A/5344/Add.1 and Add.1/Corr.1)",
      "issuer": "United Nations General Assembly, Second Committee",
      "doc_no": "A/5344/Add.1",
      "url": "https://docs.un.org/en/A/5344/Add.1",
      "published_at": "1962-12-12",
      "confidence": "A",
      "quote": "the draft resolution (A/C.2/L.705 and Corr.1) as a whole, as amended, was approved by 60 votes to 5, with 22 abstentions.",
      "locator": "Second Committee report, vote on draft resolution A/C.2/L.705",
      "status": "verified"
    },
    {
      "source_id": "S06",
      "name": "Draft resolution submitted by Chile: self-determination and permanent sovereignty over natural resources",
      "issuer": "United Nations Commission on Human Rights",
      "doc_no": "E/CN.4/L.24",
      "url": "https://docs.un.org/en/E/CN.4/L.24",
      "published_at": "1952-04-16",
      "confidence": "A",
      "quote": "The right of the peoples to self-determination shall also include permanent sovereignty over their natural wealth and resources.",
      "locator": "draft resolution, para. 1",
      "status": "verified"
    },
    {
      "source_id": "S07",
      "name": "Chile: draft resolution (Commission on Permanent Sovereignty over Natural Resources)",
      "issuer": "United Nations Commission on Permanent Sovereignty over Natural Resources",
      "doc_no": "A/AC.97/L.3",
      "url": "https://docs.un.org/en/A/AC.97/L.3",
      "published_at": "1961-05-10",
      "confidence": "A",
      "quote": "The right of peoples and nations to permanent sovereignty over their natural wealth and resources must be exercised for the benefit of the people of the State concerned",
      "locator": "draft resolution, para. 1",
      "status": "verified"
    },
    {
      "source_id": "S08",
      "name": "Report of the Commission on Permanent Sovereignty over Natural Resources (Third Session)",
      "issuer": "United Nations Commission on Permanent Sovereignty over Natural Resources",
      "doc_no": "E/3511",
      "url": "https://docs.un.org/en/E/3511",
      "published_at": "1961-05-22",
      "confidence": "A",
      "quote": "The revised Chilean draft resolution, as amended, was adopted by 8 votes to 1, with no abstentions.",
      "locator": "para. 19",
      "status": "verified"
    },
    {
      "source_id": "S09",
      "name": "Recommendations concerning international respect for the right of peoples and nations to self-determination",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/RES/1314(XIII)",
      "url": "https://docs.un.org/en/A/RES/1314(XIII)",
      "published_at": "1958-12-12",
      "confidence": "A",
      "quote": "Decides to establish a Commission composed of Afghanistan, Chile, Guatemala, the Netherlands, the Philippines, Sweden, the Union of Soviet Socialist Republics, the United Arab Republic and the United States of America",
      "locator": "para. 1",
      "status": "verified"
    },
    {
      "source_id": "S10",
      "name": "Concerted action for economic development of economically less developed countries",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/RES/1515(XV)",
      "url": "https://docs.un.org/en/A/RES/1515(XV)",
      "published_at": "1960-12-15",
      "confidence": "A",
      "quote": "Recommends further that the sovereign right of every State to dispose of its wealth and its natural resources should be respected in conformity with the rights and duties of States under international law",
      "locator": "para. 5",
      "status": "verified"
    },
    {
      "source_id": "S11",
      "name": "Right to exploit freely natural wealth and resources",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/RES/626(VII)",
      "url": "https://docs.un.org/en/A/RES/626(VII)",
      "published_at": "1952-12-21",
      "confidence": "A",
      "quote": "the right of peoples freely to use and exploit their natural wealth and resources is inherent in their sovereignty",
      "locator": "preamble",
      "status": "verified"
    },
    {
      "source_id": "S12",
      "name": "Integrated economic development and commercial agreements",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/RES/523(VI)",
      "url": "https://docs.un.org/en/A/RES/523(VI)",
      "published_at": "1952-01-12",
      "confidence": "A",
      "quote": "the under-developed countries have the right to determine freely the use of their natural resources",
      "locator": "preamble",
      "status": "verified"
    },
    {
      "source_id": "S13",
      "name": "Recommendations concerning international respect for the right of peoples and nations to self-determination",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/RES/837(IX)",
      "url": "https://docs.un.org/en/A/RES/837(IX)",
      "published_at": "1954-12-14",
      "confidence": "A",
      "quote": "Requests the Commission on Human Rights to complete its recommendations concerning international respect for the right of peoples and nations to self-determination, including recommendations concerning their permanent sovereignty over their natural wealth and resources",
      "locator": "para. 1",
      "status": "verified"
    },
    {
      "source_id": "S14",
      "name": "Permanent sovereignty over natural resources",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/RES/1720(XVI)",
      "url": "https://docs.un.org/en/A/RES/1720(XVI)",
      "published_at": "1961-12-19",
      "confidence": "A",
      "quote": "Decides that the United Nations work on permanent sovereignty over natural wealth and resources shall be continued and recommends that priority be given for the discussion of this matter in the Second Committee at its next session",
      "locator": "para. 3",
      "status": "verified"
    },
    {
      "source_id": "S15",
      "name": "Draft resolution approved by the Second Committee: Permanent sovereignty over natural resources",
      "issuer": "United Nations General Assembly, Second Committee",
      "doc_no": "A/C.2/L.705",
      "url": "https://docs.un.org/en/A/C.2/L.705",
      "published_at": "1962-12-03",
      "confidence": "A",
      "quote": "Permanent sovereignty over natural resources",
      "locator": "draft resolution approved by the Second Committee on 3 December 1962",
      "status": "verified"
    },
    {
      "source_id": "S16",
      "name": "Union of Soviet Socialist Republics: amendment to the draft resolution",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/L.414",
      "url": "https://docs.un.org/en/A/L.414",
      "published_at": "1962-12-14",
      "confidence": "A",
      "quote": "Confirms the inalienable rights of peoples and nations to the unobstructed execution of nationalization, expropriation and other essential measures aimed at protecting and strengthening their sovereignty over their natural wealth and resources.",
      "locator": "amendment to operative paragraph 4",
      "status": "verified"
    },
    {
      "source_id": "S17",
      "name": "Report of the Third Committee: Recommendations concerning international respect for the right of peoples and nations to self-determination",
      "issuer": "United Nations General Assembly, Third Committee",
      "doc_no": "A/2829",
      "url": "https://docs.un.org/en/A/2829",
      "published_at": "1954-12-04",
      "confidence": "A",
      "quote": "The Third Committee therefore recommends to the General Assembly the adoption of resolution I contained in section V below.",
      "locator": "conclusion",
      "status": "verified"
    },
    {
      "source_id": "S18",
      "name": "The Status of Permanent Sovereignty over Natural Wealth and Resources (Revised Study)",
      "issuer": "United Nations Secretariat",
      "doc_no": "A/AC.97/5/Rev.1",
      "url": "https://docs.un.org/en/A/AC.97/5/Rev.1",
      "published_at": "1960-12-27",
      "confidence": "A",
      "quote": "The Status of Permanent Sovereignty over Natural Wealth and Resources",
      "locator": "title page",
      "status": "verified"
    },
    {
      "source_id": "S19",
      "name": "Charter of the United Nations, Article 18",
      "issuer": "United Nations",
      "doc_no": "UN Charter",
      "url": "https://www.un.org/en/about-us/un-charter/chapter-4",
      "published_at": "1945-06-26",
      "confidence": "A",
      "quote": "Decisions of the General Assembly on important questions shall be made by a two-thirds majority of the members present and voting.",
      "locator": "Article 18(2)",
      "status": "verified"
    },
    {
      "source_id": "S20",
      "name": "Permanent Sovereignty over Natural Resources, General Assembly resolution 1803 (XVII)",
      "issuer": "United Nations Audiovisual Library of International Law",
      "doc_no": "",
      "url": "https://legal.un.org/avl/ha/ga_1803/ga_1803.html",
      "published_at": "1962-12-14",
      "confidence": "A",
      "quote": "The General Assembly adopted resolution 1803 (XVII) on the “Permanent Sovereignty over Natural Resources” on 14 December 1962 by 87 votes in favour to 2 against, with 12 abstentions.",
      "locator": "Introductory note",
      "status": "verified"
    },
    {
      "source_id": "S21",
      "name": "The Story of the United Nations Declaration on Permanent Sovereignty over Natural Resources",
      "issuer": "Stephen M. Schwebel / Cambridge University Press",
      "doc_no": "",
      "url": "https://www.cambridge.org/core/books/abs/justice-in-international-law/story-of-the-united-nations-declaration-on-permanent-sovereignty-over-natural-resources/A41190BDECCD34A3955595ED01880905",
      "published_at": "2009-11-06",
      "confidence": "B",
      "quote": "It was adopted by a vote of eighty-seven in favor, two opposed and twelve abstentions. The United States voted with the majority; the Communist bloc (including Cuba) and, for varying reasons, Ghana and Burma, abstained.",
      "locator": "Chapter 24",
      "status": "verified"
    },
    {
      "source_id": "S22",
      "name": "General Assembly Resolution 1803 (XVII): Permanent sovereignty over natural resources",
      "issuer": "UNCTAD Investment Policy Hub",
      "doc_no": "A/RES/1803(XVII)",
      "url": "https://investmentpolicy.unctad.org/international-investment-agreements/treaty-files/2772/download",
      "published_at": "1962-12-14",
      "confidence": "A",
      "quote": "Permanent sovereignty over natural resources",
      "locator": "text of resolution 1803 (XVII)",
      "status": "verified"
    },
    {
      "source_id": "S23",
      "name": "联合国大会一九六二年十二月十四日第1803(XVII)号决议：自然资源的永久主权（中文）",
      "issuer": "联合国人权事务高级专员办事处",
      "doc_no": "A/RES/1803(XVII)",
      "url": "https://www.ohchr.org/sites/default/files/Issues/Documents/other_instruments/09.PDF",
      "published_at": "1962-12-14",
      "confidence": "A",
      "quote": "四、收归国有、征收或征用应以公认为远较纯属本国或外国个人或私人利益为重要的公用事业、安全或国家利益等理由为根据。",
      "locator": "第4段",
      "status": "verified"
    },
    {
      "source_id": "S24",
      "name": "Historical Summary of Discussions Relating to the Question of Permanent Sovereignty of Peoples and Nations over their Natural Wealth and Resources",
      "issuer": "United Nations Secretariat",
      "doc_no": "A/AC.97/1",
      "url": "https://docs.un.org/en/A/AC.97/1",
      "published_at": "1959-05-12",
      "confidence": "A",
      "quote": "Historical Summary of Discussions Relating to the Question of Permanent Sovereignty of Peoples and Nations over their Natural Wealth and Resources",
      "locator": "title page",
      "status": "verified"
    },
    {
      "source_id": "S25",
      "name": "Official Records of the General Assembly, Seventeenth Session, Supplement No. 17",
      "issuer": "United Nations General Assembly",
      "doc_no": "A/5217",
      "url": "https://docs.un.org/en/A/5217",
      "published_at": "1962-12-31",
      "confidence": "A",
      "quote": "Permanent sovereignty over natural resources",
      "locator": "resolution 1803 (XVII)",
      "status": "verified"
    },
    {
      "source_id": "S26",
      "name": "Chile: revised draft resolution (Commission on Permanent Sovereignty over Natural Resources)",
      "issuer": "United Nations Commission on Permanent Sovereignty over Natural Resources",
      "doc_no": "A/AC.97/L.3/Rev.2",
      "url": "https://docs.un.org/en/A/AC.97/L.3/Rev.2",
      "published_at": "1961-05-18",
      "confidence": "A",
      "quote": "Chile: revised draft resolution",
      "locator": "title page",
      "status": "verified"
    },
    {
      "source_id": "S27",
      "name": "Permanent Sovereignty over Natural Resources: Procedural History",
      "issuer": "United Nations Audiovisual Library of International Law",
      "doc_no": "",
      "url": "https://legal.un.org/avl/pdf/ha/ga_1803/ga_1803_ph_e.pdf",
      "published_at": "1962-12-14",
      "confidence": "A",
      "quote": "On 22 May 1961, following minor amendments to the text, a modified version of the Chilean draft resolution was adopted by the Commission.",
      "locator": "Procedural History",
      "status": "verified"
    },
    {
      "source_id": "S28",
      "name": "United Kingdom and United States of America: revised amendments to the draft resolution",
      "issuer": "United Nations General Assembly, Second Committee",
      "doc_no": "A/C.2/L.686/Rev.2",
      "url": "https://docs.un.org/en/A/C.2/L.686/Rev.2",
      "published_at": "1962-11-30",
      "confidence": "A",
      "quote": "United Kingdom and United States of America: revised amendments to the draft resolution",
      "locator": "title page",
      "status": "verified"
    },
    {
      "source_id": "S29",
      "name": "Union of Soviet Socialist Republics: revised draft resolution (Commission on Permanent Sovereignty over Natural Resources)",
      "issuer": "United Nations Commission on Permanent Sovereignty over Natural Resources",
      "doc_no": "A/AC.97/L.2/Rev.1",
      "url": "https://docs.un.org/en/A/AC.97/L.2/Rev.1",
      "published_at": "1961-05-16",
      "confidence": "A",
      "quote": "to carry out nationalization and expropriation measures without let or hindrance",
      "locator": "revised draft resolution, para. 1",
      "status": "verified"
    },
    {
      "source_id": "S30",
      "name": "Second Committee, Summary Record of the 857th Meeting",
      "issuer": "United Nations General Assembly, Second Committee",
      "doc_no": "A/C.2/SR.857",
      "url": "https://docs.un.org/en/A/C.2/SR.857",
      "published_at": "1962-12-03",
      "confidence": "A",
      "quote": "the words “State … plans” … should be replaced by the words “national … plans”",
      "locator": "statement by the United States representative",
      "status": "verified"
    },
    {
      "source_id": "S31",
      "name": "Afghanistan and United Arab Republic: amendments to the revised draft resolution submitted by Chile",
      "issuer": "United Nations Commission on Permanent Sovereignty over Natural Resources",
      "doc_no": "A/AC.97/L.7",
      "url": "https://docs.un.org/en/A/AC.97/L.7",
      "published_at": "1961-05-19",
      "confidence": "A",
      "quote": "replace the word “appropriate” by the word “adequate”",
      "locator": "amendment to operative paragraph 4",
      "status": "verified"
    },
    {
      "source_id": "S32",
      "name": "United States: amendments to the Chilean revised draft resolution",
      "issuer": "United Nations Commission on Permanent Sovereignty over Natural Resources",
      "doc_no": "A/AC.97/L.9",
      "url": "https://docs.un.org/en/A/AC.97/L.9",
      "published_at": "1961-05-22",
      "confidence": "A",
      "quote": "insert “in conformity with the rights and duties of States under international law”",
      "locator": "amendment to the draft resolution",
      "status": "verified"
    },
    {
      "source_id": "S33",
      "name": "United Arab Republic: amendment to the joint amendment submitted by Afghanistan and Sweden to the revised Chilean draft resolution",
      "issuer": "United Nations Commission on Permanent Sovereignty over Natural Resources",
      "doc_no": "A/AC.97/L.10",
      "url": "https://docs.un.org/en/A/AC.97/L.10",
      "published_at": "1961-05-22",
      "confidence": "A",
      "quote": "In any case where the question of compensation gives rise to a controversy, national jurisdiction should be resorted to. Upon agreement by the parties concerned settlement of the dispute may be made through arbitration or international adjudication.",
      "locator": "amendment to draft resolution",
      "status": "verified"
    },
    {
      "source_id": "S34",
      "name": "Chile: draft resolution (Commission on Permanent Sovereignty over Natural Resources, first revision)",
      "issuer": "United Nations Commission on Permanent Sovereignty over Natural Resources",
      "doc_no": "A/AC.97/L.3/Rev.1",
      "url": "https://docs.un.org/en/A/AC.97/L.3/Rev.1",
      "published_at": "1961-05-10",
      "confidence": "A",
      "quote": "Chile: draft resolution",
      "locator": "title page",
      "status": "verified"
    }
  ],
  "facts": [
    {
      "fact_id": "ALL-01",
      "text": "1962年12月14日，联大以87票赞成、2票反对、12票弃权通过第1803(XVII)号决议。",
      "type": "行动",
      "source_id": "S04",
      "quote": "The draft resolution, as amended, was adopted by 87 votes to 2, with 12 abstentions.",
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
      "fact_id": "ALL-02",
      "text": "美国在表决前动议将该决议列为《宪章》第18条下的重要问题，要求出席并投票会员国2/3多数。",
      "type": "行动",
      "source_id": "S03",
      "quote": "my delegation moves that the General Assembly decides ... that this resolution constitutes an important question, the adoption of which will require a two-thirds majority of the Members present and voting.",
      "applies_to": [
        "I1",
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-03",
      "text": "第二委员会以60票赞成、5票反对、22票弃权通过该宣言草案。",
      "type": "行动",
      "source_id": "S05",
      "quote": "the draft resolution ... as a whole, as amended, was approved by 60 votes to 5, with 22 abstentions.",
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
      "fact_id": "ALL-04",
      "text": "《联合国宪章》第18条第2款规定，重要问题须由出席并投票会员国2/3多数决定。",
      "type": "引用",
      "source_id": "S19",
      "quote": "Decisions of the General Assembly on important questions shall be made by a two-thirds majority of the members present and voting.",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-05",
      "text": "决议第4段规定国有化、征收或征用须有公共目的，并按国内法及国际法给予适当补偿。",
      "type": "引用",
      "source_id": "S02",
      "quote": "Nationalization, expropriation or requisitioning shall be based on grounds or reasons of public utility, security or the national interest ... and in accordance with international law.",
      "applies_to": [
        "I3"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-06",
      "text": "决议第4段还规定补偿争议尽量诉诸国内管辖，经当事方同意可提交公断或国际裁判。",
      "type": "引用",
      "source_id": "S01",
      "quote": "倘补偿问题引起争执，则应尽量诉诸国内管辖。但如经主权国家及其他当事各方同意，得以公断或国际裁判办法解决争端。",
      "applies_to": [
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-07",
      "text": "决议第8段要求主权国家自由缔结的外国投资协定应诚意遵守。",
      "type": "引用",
      "source_id": "S02",
      "quote": "Foreign investment agreements freely entered into by or between sovereign States shall be observed in good faith.",
      "applies_to": [
        "I4"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-08",
      "text": "决议第2段要求资源勘探、开发、处置及外资输入符合各国自主规定的许可、限制或禁止条件。",
      "type": "引用",
      "source_id": "S01",
      "quote": "此种资源的查勘、开发与处置，以及为此目的而输入所需外国资本时，均应符合各国人民及各民族自行认为在许可、限制或禁止此等活动上所必要或所应有的规则及条件。",
      "applies_to": [
        "I2"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-09",
      "text": "决议第3段要求输入资本及收益受许可条款、国内法与国际法管辖，利润按自由议定比例分配。",
      "type": "引用",
      "source_id": "S01",
      "quote": "输入的资本及其收益应受许可条款、现行国内法及国际法的管辖。所获的利润必须按投资者与受助国双方对每一项情事自由议定的比例分派。",
      "applies_to": [
        "I2"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-10",
      "text": "1958年联大第1314(XIII)号决议设立九国自然资源永久主权委员会。",
      "type": "行动",
      "source_id": "S09",
      "quote": "Decides to establish a Commission composed of Afghanistan, Chile, Guatemala, the Netherlands, the Philippines, Sweden, the Union of Soviet Socialist Republics, the United Arab Republic and the United States of America",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-11",
      "text": "1960年联大第1515(XV)号决议建议尊重各国处置财富与自然资源的自主权。",
      "type": "行动",
      "source_id": "S10",
      "quote": "Recommends further that the sovereign right of every State to dispose of its wealth and its natural resources should be respected in conformity with the rights and duties of States under international law",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-12",
      "text": "1952年联大第626(VII)号决议确认人民自由使用和开发自然财富的权利固有于主权。",
      "type": "行动",
      "source_id": "S11",
      "quote": "the right of peoples freely to use and exploit their natural wealth and resources is inherent in their sovereignty",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-13",
      "text": "1952年联大第523(VI)号决议确认欠发达国家有权自由决定其自然资源的使用。",
      "type": "行动",
      "source_id": "S12",
      "quote": "the under-developed countries have the right to determine freely the use of their natural resources",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-14",
      "text": "1954年联大第837(IX)号决议要求人权委员会完成关于自决与自然资源永久主权的建议。",
      "type": "行动",
      "source_id": "S13",
      "quote": "Requests the Commission on Human Rights to complete its recommendations concerning international respect for the right of peoples and nations to self-determination, including recommendations concerning their permanent sovereignty over their natural wealth and resources",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-15",
      "text": "1961年联大第1720(XVI)号决议要求下届会议在第二委员会优先讨论自然资源永久主权问题。",
      "type": "行动",
      "source_id": "S14",
      "quote": "recommends that priority be given for the discussion of this matter in the Second Committee at its next session",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-16",
      "text": "1961年5月22日，委员会以8票赞成、1票反对、无弃权通过以智利草案为基础的决议I。",
      "type": "行动",
      "source_id": "S08",
      "quote": "The revised Chilean draft resolution, as amended, was adopted by 8 votes to 1, with no abstentions.",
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
      "fact_id": "ALL-17",
      "text": "1962年第二委员会就本议题举行十五次会议，并进行二十六次表决。",
      "type": "数字",
      "source_id": "S03",
      "quote": "the Second Committee devoted fifteen meetings ... and ... twenty-six different votes were taken.",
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
      "fact_id": "ALL-18",
      "text": "决议第5段规定各国应依主权平等原则相互尊重，促进对自然资源主权的自由有利行使。",
      "type": "引用",
      "source_id": "S01",
      "quote": "各国必须根据主权平等原则，互相尊重，以促进各国人民及各民族自由有利行使其对自然资源的主权。",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "CL-01",
      "text": "1952年4月16日，智利在人权委员会提出草案：自决权应包括对自然财富与资源的永久主权。",
      "type": "行动",
      "source_id": "S06",
      "quote": "The right of the peoples to self-determination shall also include permanent sovereignty over their natural wealth and resources.",
      "applies_to": [
        "I1"
      ],
      "usable_by": "cl"
    },
    {
      "fact_id": "CL-02",
      "text": "智利于1961年5月向自然资源永久主权委员会提交决议草案，把主权与自决、经济独立相连。",
      "type": "行动",
      "source_id": "S07",
      "quote": "The right of peoples and nations to permanent sovereignty over their natural wealth and resources must be exercised for the benefit of the people of the State concerned",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "cl"
    },
    {
      "fact_id": "CL-03",
      "text": "1962年最终表决中，智利在赞成名单内。",
      "type": "行动",
      "source_id": "S04",
      "quote": "In favour: ... Chile ...",
      "applies_to": [
        "I1"
      ],
      "usable_by": "cl"
    },
    {
      "fact_id": "CL-04",
      "text": "智利草案规定国有化、征收或征用应以公共事业、安全或国家利益为理由，并给予适当补偿。",
      "type": "立场",
      "source_id": "S07",
      "quote": "Nationalization, expropriation or requisitioning shall be effected on grounds or for reasons of public utility, security or the national interest ... the owner shall be paid appropriate compensation",
      "applies_to": [
        "I3"
      ],
      "usable_by": "cl"
    },
    {
      "fact_id": "CL-05",
      "text": "1961年委员会通过的草案以智利案文为基础，并要求经社理事会建议联大通过八项原则宣言。",
      "type": "行动",
      "source_id": "S08",
      "quote": "The revised Chilean draft resolution, as amended, was adopted by 8 votes to 1, with no abstentions.",
      "applies_to": [
        "I1",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "cl"
    },
    {
      "fact_id": "US-01",
      "text": "美国代表称该宣言涉及联大最重要事项之一，并动议将其列为重要问题。",
      "type": "立场",
      "source_id": "S03",
      "quote": "the draft resolution ... relates to one of the most important matters ever to come before this General Assembly",
      "applies_to": [
        "I1",
        "I3"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "US-02",
      "text": "美国表示若保留第5段、无限制支持加强主权的措施，将投票反对整个决议草案。",
      "type": "立场",
      "source_id": "S03",
      "quote": "If operative paragraph 5 is retained as a part of the draft resolution ... the United States will regretfully have to vote against the draft resolution",
      "applies_to": [
        "I1",
        "I2",
        "I3"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "US-03",
      "text": "美国认为宣言应平衡主权权利与义务，强调国际法、补偿与投资保护；最终投赞成票。",
      "type": "立场",
      "source_id": "S03",
      "quote": "the draft resolution strikes a healthy balance between the rights and the obligations of sovereignty",
      "applies_to": [
        "I1",
        "I3",
        "I4"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "US-04",
      "text": "美国反对苏联关于“不受阻碍地执行国有化”的修正案，认为其无视国内法与国际法。",
      "type": "立场",
      "source_id": "S03",
      "quote": "the Soviet amendment would provide for the unobstructed execution of nationalization ... without regard either to national or to international law",
      "applies_to": [
        "I3",
        "I5"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "UK-01",
      "text": "英国代表认为，保留第5段会抵消决议中许多重要内容，并可能 deter 投资者。",
      "type": "立场",
      "source_id": "S03",
      "quote": "this goes far towards nullifying many of the other aspects of the draft resolution to which we attach great importance",
      "applies_to": [
        "I1",
        "I2",
        "I3"
      ],
      "usable_by": "uk"
    },
    {
      "fact_id": "UK-02",
      "text": "英国要求对第5段单独表决；第5段未获通过后，英国对整份决议投赞成票。",
      "type": "行动",
      "source_id": "S04",
      "quote": "a separate vote by roll-call on operative paragraph 5 ... as proposed by the United Kingdom",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "uk"
    },
    {
      "fact_id": "UK-03",
      "text": "英国支持以国际法和补偿保护外资，认为决议不应鼓励无限制征收。",
      "type": "立场",
      "source_id": "S03",
      "quote": "there was a danger that this draft resolution ... might have the effect of deterring investors from placing in developing countries capital",
      "applies_to": [
        "I3",
        "I4"
      ],
      "usable_by": "uk"
    },
    {
      "fact_id": "FR-01",
      "text": "法国代表在表决后解释，法国反对决议，因第二委员会不适合处理如此复杂的法律问题。",
      "type": "立场",
      "source_id": "S04",
      "quote": "we do not think that the Second Committee is equipped to settle a problem with such complex and delicate legal implications",
      "applies_to": [
        "I1",
        "I5"
      ],
      "usable_by": "fr"
    },
    {
      "fact_id": "FR-02",
      "text": "法国认为应先征求第六委员会或国际法委员会意见，而不是由第二委员会直接确定法律标准。",
      "type": "立场",
      "source_id": "S04",
      "quote": "the opinion of United Nations organs competent to deal with legal questions ... should have been sought",
      "applies_to": [
        "I1",
        "I5"
      ],
      "usable_by": "fr"
    },
    {
      "fact_id": "FR-03",
      "text": "法国在最终表决中投反对票；最终投票为87赞成、2反对（法国、南非）、12弃权。",
      "type": "行动",
      "source_id": "S04",
      "quote": "Against: South Africa, France. ... adopted by 87 votes to 2, with 12 abstentions.",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "fr"
    },
    {
      "fact_id": "SU-01",
      "text": "苏联代表称其代表团在第二委员会努力加强国家对自然资源的控制，并提出修正案。",
      "type": "立场",
      "source_id": "S03",
      "quote": "my delegation made every effort to improve ... by adding provisions embodying the strongest possible safeguards for the sovereignty of States over their natural resources",
      "applies_to": [
        "I1",
        "I3"
      ],
      "usable_by": "su"
    },
    {
      "fact_id": "SU-02",
      "text": "苏联修正案要求确认各国人民不受阻碍地实施国有化、征收及其他维护主权措施的权利。",
      "type": "立场",
      "source_id": "S16",
      "quote": "Confirms the inalienable rights of peoples and nations to the unobstructed execution of nationalization, expropriation and other essential measures",
      "applies_to": [
        "I3"
      ],
      "usable_by": "su"
    },
    {
      "fact_id": "SU-03",
      "text": "苏联在1962年12月14日最终表决中弃权；同批弃权者包括东欧国家、古巴、加纳、缅甸等。",
      "type": "行动",
      "source_id": "S04",
      "quote": "Abstaining: ... Union of Soviet Socialist Republics, ... Ghana ...",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "su"
    },
    {
      "fact_id": "GH-01",
      "text": "加纳在第二委员会表决时出现在赞成名单。",
      "type": "行动",
      "source_id": "S05",
      "quote": "In favour: ... Ghana ...",
      "applies_to": [
        "I1"
      ],
      "usable_by": "gh"
    },
    {
      "fact_id": "GH-02",
      "text": "加纳在1962年12月14日联大最终表决中弃权。",
      "type": "行动",
      "source_id": "S04",
      "quote": "Abstaining: ... Ghana ...",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "gh"
    },
    {
      "fact_id": "GH-03",
      "text": "加纳曾提议把本议题交给第二委员会，理由是它本质上是经济自决问题。",
      "type": "行动",
      "source_id": "S21",
      "quote": "Ghana proposed that the item be allocated to the Second Committee as the question in fact dealt with economic self-determination.",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "gh"
    },
    {
      "fact_id": "SU-04",
      "text": "苏联1961年修订草案主张各国可不受阻碍地实行国有化与征收，并控制外资活动。",
      "type": "立场",
      "source_id": "S29",
      "quote": "to carry out nationalization and expropriation measures without let or hindrance",
      "applies_to": [
        "I1",
        "I3"
      ],
      "usable_by": "su"
    },
    {
      "fact_id": "US-05",
      "text": "1962年12月3日，美国在第二委员会继续就草案序言与术语提出修改。",
      "type": "行动",
      "source_id": "S30",
      "quote": "the words “State … plans” … should be replaced by the words “national … plans”",
      "applies_to": [
        "I1"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "CL-06",
      "text": "1961年5月10日，智利向委员会提交决议草案，要求经社理事会建议联大通过。",
      "type": "行动",
      "source_id": "S34",
      "quote": "Chile: draft resolution",
      "applies_to": [
        "I1"
      ],
      "usable_by": "cl"
    },
    {
      "fact_id": "ALL-19",
      "text": "1961年阿联修正案主张补偿争议先诉国内管辖，经当事方同意可提交仲裁或国际裁判。",
      "type": "立场",
      "source_id": "S33",
      "quote": "In any case where the question of compensation gives rise to a controversy, national jurisdiction should be resorted to. Upon agreement by the parties concerned settlement of the dispute may be made through arbitration or international adjudication.",
      "applies_to": [
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-20",
      "text": "1961年阿富汗与阿联修正案要求把“适当补偿”改为“充分补偿”，并加入“公正”等措辞。",
      "type": "行动",
      "source_id": "S31",
      "quote": "replace the word “appropriate” by the word “adequate”",
      "applies_to": [
        "I3"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "US-06",
      "text": "美国1961年修正案要求把国际法上的权利与义务写入草案相关条款。",
      "type": "行动",
      "source_id": "S32",
      "quote": "insert “in conformity with the rights and duties of States under international law”",
      "applies_to": [
        "I2",
        "I3"
      ],
      "usable_by": "us"
    }
  ],
  "public_facts": [
    {
      "fact_id": "ALL-01",
      "text": "1962年12月14日，联大以87票赞成、2票反对、12票弃权通过第1803(XVII)号决议。",
      "type": "行动",
      "source_id": "S04",
      "quote": "The draft resolution, as amended, was adopted by 87 votes to 2, with 12 abstentions.",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "all",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1194th Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1194",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-02",
      "text": "美国在表决前动议将该决议列为《宪章》第18条下的重要问题，要求出席并投票会员国2/3多数。",
      "type": "行动",
      "source_id": "S03",
      "quote": "my delegation moves that the General Assembly decides ... that this resolution constitutes an important question, the adoption of which will require a two-thirds majority of the Members present and voting.",
      "applies_to": [
        "I1",
        "I5"
      ],
      "usable_by": "all",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1193rd Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1193",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-03",
      "text": "第二委员会以60票赞成、5票反对、22票弃权通过该宣言草案。",
      "type": "行动",
      "source_id": "S05",
      "quote": "the draft resolution ... as a whole, as amended, was approved by 60 votes to 5, with 22 abstentions.",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "all",
      "source": {
        "name": "Report of the Second Committee (A/5344/Add.1 and Add.1/Corr.1)",
        "url": "https://docs.un.org/en/A/5344/Add.1",
        "published_at": "1962-12-12",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-04",
      "text": "《联合国宪章》第18条第2款规定，重要问题须由出席并投票会员国2/3多数决定。",
      "type": "引用",
      "source_id": "S19",
      "quote": "Decisions of the General Assembly on important questions shall be made by a two-thirds majority of the members present and voting.",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all",
      "source": {
        "name": "Charter of the United Nations, Article 18",
        "url": "https://www.un.org/en/about-us/un-charter/chapter-4",
        "published_at": "1945-06-26",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-05",
      "text": "决议第4段规定国有化、征收或征用须有公共目的，并按国内法及国际法给予适当补偿。",
      "type": "引用",
      "source_id": "S02",
      "quote": "Nationalization, expropriation or requisitioning shall be based on grounds or reasons of public utility, security or the national interest ... and in accordance with international law.",
      "applies_to": [
        "I3"
      ],
      "usable_by": "all",
      "source": {
        "name": "Permanent sovereignty over natural resources (A/RES/1803(XVII), English text)",
        "url": "https://documents.un.org/doc/resolution/gen/nr0/193/11/pdf/nr019311.pdf?OpenElement",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-06",
      "text": "决议第4段还规定补偿争议尽量诉诸国内管辖，经当事方同意可提交公断或国际裁判。",
      "type": "引用",
      "source_id": "S01",
      "quote": "倘补偿问题引起争执，则应尽量诉诸国内管辖。但如经主权国家及其他当事各方同意，得以公断或国际裁判办法解决争端。",
      "applies_to": [
        "I5"
      ],
      "usable_by": "all",
      "source": {
        "name": "联合国大会第1803(XVII)号决议：天然资源之永久主权（中文）",
        "url": "https://www.un.org/zh/documents/treaty/A-RES-1803%28XVII%29",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-07",
      "text": "决议第8段要求主权国家自由缔结的外国投资协定应诚意遵守。",
      "type": "引用",
      "source_id": "S02",
      "quote": "Foreign investment agreements freely entered into by or between sovereign States shall be observed in good faith.",
      "applies_to": [
        "I4"
      ],
      "usable_by": "all",
      "source": {
        "name": "Permanent sovereignty over natural resources (A/RES/1803(XVII), English text)",
        "url": "https://documents.un.org/doc/resolution/gen/nr0/193/11/pdf/nr019311.pdf?OpenElement",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-08",
      "text": "决议第2段要求资源勘探、开发、处置及外资输入符合各国自主规定的许可、限制或禁止条件。",
      "type": "引用",
      "source_id": "S01",
      "quote": "此种资源的查勘、开发与处置，以及为此目的而输入所需外国资本时，均应符合各国人民及各民族自行认为在许可、限制或禁止此等活动上所必要或所应有的规则及条件。",
      "applies_to": [
        "I2"
      ],
      "usable_by": "all",
      "source": {
        "name": "联合国大会第1803(XVII)号决议：天然资源之永久主权（中文）",
        "url": "https://www.un.org/zh/documents/treaty/A-RES-1803%28XVII%29",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-09",
      "text": "决议第3段要求输入资本及收益受许可条款、国内法与国际法管辖，利润按自由议定比例分配。",
      "type": "引用",
      "source_id": "S01",
      "quote": "输入的资本及其收益应受许可条款、现行国内法及国际法的管辖。所获的利润必须按投资者与受助国双方对每一项情事自由议定的比例分派。",
      "applies_to": [
        "I2"
      ],
      "usable_by": "all",
      "source": {
        "name": "联合国大会第1803(XVII)号决议：天然资源之永久主权（中文）",
        "url": "https://www.un.org/zh/documents/treaty/A-RES-1803%28XVII%29",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-10",
      "text": "1958年联大第1314(XIII)号决议设立九国自然资源永久主权委员会。",
      "type": "行动",
      "source_id": "S09",
      "quote": "Decides to establish a Commission composed of Afghanistan, Chile, Guatemala, the Netherlands, the Philippines, Sweden, the Union of Soviet Socialist Republics, the United Arab Republic and the United States of America",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all",
      "source": {
        "name": "Recommendations concerning international respect for the right of peoples and nations to self-determination",
        "url": "https://docs.un.org/en/A/RES/1314(XIII)",
        "published_at": "1958-12-12",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-11",
      "text": "1960年联大第1515(XV)号决议建议尊重各国处置财富与自然资源的自主权。",
      "type": "行动",
      "source_id": "S10",
      "quote": "Recommends further that the sovereign right of every State to dispose of its wealth and its natural resources should be respected in conformity with the rights and duties of States under international law",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "all",
      "source": {
        "name": "Concerted action for economic development of economically less developed countries",
        "url": "https://docs.un.org/en/A/RES/1515(XV)",
        "published_at": "1960-12-15",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-12",
      "text": "1952年联大第626(VII)号决议确认人民自由使用和开发自然财富的权利固有于主权。",
      "type": "行动",
      "source_id": "S11",
      "quote": "the right of peoples freely to use and exploit their natural wealth and resources is inherent in their sovereignty",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all",
      "source": {
        "name": "Right to exploit freely natural wealth and resources",
        "url": "https://docs.un.org/en/A/RES/626(VII)",
        "published_at": "1952-12-21",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-13",
      "text": "1952年联大第523(VI)号决议确认欠发达国家有权自由决定其自然资源的使用。",
      "type": "行动",
      "source_id": "S12",
      "quote": "the under-developed countries have the right to determine freely the use of their natural resources",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "all",
      "source": {
        "name": "Integrated economic development and commercial agreements",
        "url": "https://docs.un.org/en/A/RES/523(VI)",
        "published_at": "1952-01-12",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-14",
      "text": "1954年联大第837(IX)号决议要求人权委员会完成关于自决与自然资源永久主权的建议。",
      "type": "行动",
      "source_id": "S13",
      "quote": "Requests the Commission on Human Rights to complete its recommendations concerning international respect for the right of peoples and nations to self-determination, including recommendations concerning their permanent sovereignty over their natural wealth and resources",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all",
      "source": {
        "name": "Recommendations concerning international respect for the right of peoples and nations to self-determination",
        "url": "https://docs.un.org/en/A/RES/837(IX)",
        "published_at": "1954-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-15",
      "text": "1961年联大第1720(XVI)号决议要求下届会议在第二委员会优先讨论自然资源永久主权问题。",
      "type": "行动",
      "source_id": "S14",
      "quote": "recommends that priority be given for the discussion of this matter in the Second Committee at its next session",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all",
      "source": {
        "name": "Permanent sovereignty over natural resources",
        "url": "https://docs.un.org/en/A/RES/1720(XVI)",
        "published_at": "1961-12-19",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-16",
      "text": "1961年5月22日，委员会以8票赞成、1票反对、无弃权通过以智利草案为基础的决议I。",
      "type": "行动",
      "source_id": "S08",
      "quote": "The revised Chilean draft resolution, as amended, was adopted by 8 votes to 1, with no abstentions.",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "all",
      "source": {
        "name": "Report of the Commission on Permanent Sovereignty over Natural Resources (Third Session)",
        "url": "https://docs.un.org/en/E/3511",
        "published_at": "1961-05-22",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-17",
      "text": "1962年第二委员会就本议题举行十五次会议，并进行二十六次表决。",
      "type": "数字",
      "source_id": "S03",
      "quote": "the Second Committee devoted fifteen meetings ... and ... twenty-six different votes were taken.",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "all",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1193rd Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1193",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-18",
      "text": "决议第5段规定各国应依主权平等原则相互尊重，促进对自然资源主权的自由有利行使。",
      "type": "引用",
      "source_id": "S01",
      "quote": "各国必须根据主权平等原则，互相尊重，以促进各国人民及各民族自由有利行使其对自然资源的主权。",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all",
      "source": {
        "name": "联合国大会第1803(XVII)号决议：天然资源之永久主权（中文）",
        "url": "https://www.un.org/zh/documents/treaty/A-RES-1803%28XVII%29",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "CL-01",
      "text": "1952年4月16日，智利在人权委员会提出草案：自决权应包括对自然财富与资源的永久主权。",
      "type": "行动",
      "source_id": "S06",
      "quote": "The right of the peoples to self-determination shall also include permanent sovereignty over their natural wealth and resources.",
      "applies_to": [
        "I1"
      ],
      "usable_by": "cl",
      "source": {
        "name": "Draft resolution submitted by Chile: self-determination and permanent sovereignty over natural resources",
        "url": "https://docs.un.org/en/E/CN.4/L.24",
        "published_at": "1952-04-16",
        "confidence": "A"
      }
    },
    {
      "fact_id": "CL-02",
      "text": "智利于1961年5月向自然资源永久主权委员会提交决议草案，把主权与自决、经济独立相连。",
      "type": "行动",
      "source_id": "S07",
      "quote": "The right of peoples and nations to permanent sovereignty over their natural wealth and resources must be exercised for the benefit of the people of the State concerned",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "cl",
      "source": {
        "name": "Chile: draft resolution (Commission on Permanent Sovereignty over Natural Resources)",
        "url": "https://docs.un.org/en/A/AC.97/L.3",
        "published_at": "1961-05-10",
        "confidence": "A"
      }
    },
    {
      "fact_id": "CL-03",
      "text": "1962年最终表决中，智利在赞成名单内。",
      "type": "行动",
      "source_id": "S04",
      "quote": "In favour: ... Chile ...",
      "applies_to": [
        "I1"
      ],
      "usable_by": "cl",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1194th Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1194",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "CL-04",
      "text": "智利草案规定国有化、征收或征用应以公共事业、安全或国家利益为理由，并给予适当补偿。",
      "type": "立场",
      "source_id": "S07",
      "quote": "Nationalization, expropriation or requisitioning shall be effected on grounds or for reasons of public utility, security or the national interest ... the owner shall be paid appropriate compensation",
      "applies_to": [
        "I3"
      ],
      "usable_by": "cl",
      "source": {
        "name": "Chile: draft resolution (Commission on Permanent Sovereignty over Natural Resources)",
        "url": "https://docs.un.org/en/A/AC.97/L.3",
        "published_at": "1961-05-10",
        "confidence": "A"
      }
    },
    {
      "fact_id": "CL-05",
      "text": "1961年委员会通过的草案以智利案文为基础，并要求经社理事会建议联大通过八项原则宣言。",
      "type": "行动",
      "source_id": "S08",
      "quote": "The revised Chilean draft resolution, as amended, was adopted by 8 votes to 1, with no abstentions.",
      "applies_to": [
        "I1",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "cl",
      "source": {
        "name": "Report of the Commission on Permanent Sovereignty over Natural Resources (Third Session)",
        "url": "https://docs.un.org/en/E/3511",
        "published_at": "1961-05-22",
        "confidence": "A"
      }
    },
    {
      "fact_id": "US-01",
      "text": "美国代表称该宣言涉及联大最重要事项之一，并动议将其列为重要问题。",
      "type": "立场",
      "source_id": "S03",
      "quote": "the draft resolution ... relates to one of the most important matters ever to come before this General Assembly",
      "applies_to": [
        "I1",
        "I3"
      ],
      "usable_by": "us",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1193rd Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1193",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "US-02",
      "text": "美国表示若保留第5段、无限制支持加强主权的措施，将投票反对整个决议草案。",
      "type": "立场",
      "source_id": "S03",
      "quote": "If operative paragraph 5 is retained as a part of the draft resolution ... the United States will regretfully have to vote against the draft resolution",
      "applies_to": [
        "I1",
        "I2",
        "I3"
      ],
      "usable_by": "us",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1193rd Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1193",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "US-03",
      "text": "美国认为宣言应平衡主权权利与义务，强调国际法、补偿与投资保护；最终投赞成票。",
      "type": "立场",
      "source_id": "S03",
      "quote": "the draft resolution strikes a healthy balance between the rights and the obligations of sovereignty",
      "applies_to": [
        "I1",
        "I3",
        "I4"
      ],
      "usable_by": "us",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1193rd Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1193",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "US-04",
      "text": "美国反对苏联关于“不受阻碍地执行国有化”的修正案，认为其无视国内法与国际法。",
      "type": "立场",
      "source_id": "S03",
      "quote": "the Soviet amendment would provide for the unobstructed execution of nationalization ... without regard either to national or to international law",
      "applies_to": [
        "I3",
        "I5"
      ],
      "usable_by": "us",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1193rd Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1193",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "UK-01",
      "text": "英国代表认为，保留第5段会抵消决议中许多重要内容，并可能 deter 投资者。",
      "type": "立场",
      "source_id": "S03",
      "quote": "this goes far towards nullifying many of the other aspects of the draft resolution to which we attach great importance",
      "applies_to": [
        "I1",
        "I2",
        "I3"
      ],
      "usable_by": "uk",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1193rd Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1193",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "UK-02",
      "text": "英国要求对第5段单独表决；第5段未获通过后，英国对整份决议投赞成票。",
      "type": "行动",
      "source_id": "S04",
      "quote": "a separate vote by roll-call on operative paragraph 5 ... as proposed by the United Kingdom",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "uk",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1194th Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1194",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "UK-03",
      "text": "英国支持以国际法和补偿保护外资，认为决议不应鼓励无限制征收。",
      "type": "立场",
      "source_id": "S03",
      "quote": "there was a danger that this draft resolution ... might have the effect of deterring investors from placing in developing countries capital",
      "applies_to": [
        "I3",
        "I4"
      ],
      "usable_by": "uk",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1193rd Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1193",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "FR-01",
      "text": "法国代表在表决后解释，法国反对决议，因第二委员会不适合处理如此复杂的法律问题。",
      "type": "立场",
      "source_id": "S04",
      "quote": "we do not think that the Second Committee is equipped to settle a problem with such complex and delicate legal implications",
      "applies_to": [
        "I1",
        "I5"
      ],
      "usable_by": "fr",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1194th Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1194",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "FR-02",
      "text": "法国认为应先征求第六委员会或国际法委员会意见，而不是由第二委员会直接确定法律标准。",
      "type": "立场",
      "source_id": "S04",
      "quote": "the opinion of United Nations organs competent to deal with legal questions ... should have been sought",
      "applies_to": [
        "I1",
        "I5"
      ],
      "usable_by": "fr",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1194th Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1194",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "FR-03",
      "text": "法国在最终表决中投反对票；最终投票为87赞成、2反对（法国、南非）、12弃权。",
      "type": "行动",
      "source_id": "S04",
      "quote": "Against: South Africa, France. ... adopted by 87 votes to 2, with 12 abstentions.",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "fr",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1194th Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1194",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "SU-01",
      "text": "苏联代表称其代表团在第二委员会努力加强国家对自然资源的控制，并提出修正案。",
      "type": "立场",
      "source_id": "S03",
      "quote": "my delegation made every effort to improve ... by adding provisions embodying the strongest possible safeguards for the sovereignty of States over their natural resources",
      "applies_to": [
        "I1",
        "I3"
      ],
      "usable_by": "su",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1193rd Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1193",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "SU-02",
      "text": "苏联修正案要求确认各国人民不受阻碍地实施国有化、征收及其他维护主权措施的权利。",
      "type": "立场",
      "source_id": "S16",
      "quote": "Confirms the inalienable rights of peoples and nations to the unobstructed execution of nationalization, expropriation and other essential measures",
      "applies_to": [
        "I3"
      ],
      "usable_by": "su",
      "source": {
        "name": "Union of Soviet Socialist Republics: amendment to the draft resolution",
        "url": "https://docs.un.org/en/A/L.414",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "SU-03",
      "text": "苏联在1962年12月14日最终表决中弃权；同批弃权者包括东欧国家、古巴、加纳、缅甸等。",
      "type": "行动",
      "source_id": "S04",
      "quote": "Abstaining: ... Union of Soviet Socialist Republics, ... Ghana ...",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "su",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1194th Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1194",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "GH-01",
      "text": "加纳在第二委员会表决时出现在赞成名单。",
      "type": "行动",
      "source_id": "S05",
      "quote": "In favour: ... Ghana ...",
      "applies_to": [
        "I1"
      ],
      "usable_by": "gh",
      "source": {
        "name": "Report of the Second Committee (A/5344/Add.1 and Add.1/Corr.1)",
        "url": "https://docs.un.org/en/A/5344/Add.1",
        "published_at": "1962-12-12",
        "confidence": "A"
      }
    },
    {
      "fact_id": "GH-02",
      "text": "加纳在1962年12月14日联大最终表决中弃权。",
      "type": "行动",
      "source_id": "S04",
      "quote": "Abstaining: ... Ghana ...",
      "applies_to": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "usable_by": "gh",
      "source": {
        "name": "General Assembly Official Records, Seventeenth Session, 1194th Plenary Meeting",
        "url": "https://docs.un.org/en/A/PV.1194",
        "published_at": "1962-12-14",
        "confidence": "A"
      }
    },
    {
      "fact_id": "GH-03",
      "text": "加纳曾提议把本议题交给第二委员会，理由是它本质上是经济自决问题。",
      "type": "行动",
      "source_id": "S21",
      "quote": "Ghana proposed that the item be allocated to the Second Committee as the question in fact dealt with economic self-determination.",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "gh",
      "source": {
        "name": "The Story of the United Nations Declaration on Permanent Sovereignty over Natural Resources",
        "url": "https://www.cambridge.org/core/books/abs/justice-in-international-law/story-of-the-united-nations-declaration-on-permanent-sovereignty-over-natural-resources/A41190BDECCD34A3955595ED01880905",
        "published_at": "2009-11-06",
        "confidence": "B"
      }
    },
    {
      "fact_id": "SU-04",
      "text": "苏联1961年修订草案主张各国可不受阻碍地实行国有化与征收，并控制外资活动。",
      "type": "立场",
      "source_id": "S29",
      "quote": "to carry out nationalization and expropriation measures without let or hindrance",
      "applies_to": [
        "I1",
        "I3"
      ],
      "usable_by": "su",
      "source": {
        "name": "Union of Soviet Socialist Republics: revised draft resolution (Commission on Permanent Sovereignty over Natural Resources)",
        "url": "https://docs.un.org/en/A/AC.97/L.2/Rev.1",
        "published_at": "1961-05-16",
        "confidence": "A"
      }
    },
    {
      "fact_id": "US-05",
      "text": "1962年12月3日，美国在第二委员会继续就草案序言与术语提出修改。",
      "type": "行动",
      "source_id": "S30",
      "quote": "the words “State … plans” … should be replaced by the words “national … plans”",
      "applies_to": [
        "I1"
      ],
      "usable_by": "us",
      "source": {
        "name": "Second Committee, Summary Record of the 857th Meeting",
        "url": "https://docs.un.org/en/A/C.2/SR.857",
        "published_at": "1962-12-03",
        "confidence": "A"
      }
    },
    {
      "fact_id": "CL-06",
      "text": "1961年5月10日，智利向委员会提交决议草案，要求经社理事会建议联大通过。",
      "type": "行动",
      "source_id": "S34",
      "quote": "Chile: draft resolution",
      "applies_to": [
        "I1"
      ],
      "usable_by": "cl",
      "source": {
        "name": "Chile: draft resolution (Commission on Permanent Sovereignty over Natural Resources, first revision)",
        "url": "https://docs.un.org/en/A/AC.97/L.3/Rev.1",
        "published_at": "1961-05-10",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-19",
      "text": "1961年阿联修正案主张补偿争议先诉国内管辖，经当事方同意可提交仲裁或国际裁判。",
      "type": "立场",
      "source_id": "S33",
      "quote": "In any case where the question of compensation gives rise to a controversy, national jurisdiction should be resorted to. Upon agreement by the parties concerned settlement of the dispute may be made through arbitration or international adjudication.",
      "applies_to": [
        "I5"
      ],
      "usable_by": "all",
      "source": {
        "name": "United Arab Republic: amendment to the joint amendment submitted by Afghanistan and Sweden to the revised Chilean draft resolution",
        "url": "https://docs.un.org/en/A/AC.97/L.10",
        "published_at": "1961-05-22",
        "confidence": "A"
      }
    },
    {
      "fact_id": "ALL-20",
      "text": "1961年阿富汗与阿联修正案要求把“适当补偿”改为“充分补偿”，并加入“公正”等措辞。",
      "type": "行动",
      "source_id": "S31",
      "quote": "replace the word “appropriate” by the word “adequate”",
      "applies_to": [
        "I3"
      ],
      "usable_by": "all",
      "source": {
        "name": "Afghanistan and United Arab Republic: amendments to the revised draft resolution submitted by Chile",
        "url": "https://docs.un.org/en/A/AC.97/L.7",
        "published_at": "1961-05-19",
        "confidence": "A"
      }
    },
    {
      "fact_id": "US-06",
      "text": "美国1961年修正案要求把国际法上的权利与义务写入草案相关条款。",
      "type": "行动",
      "source_id": "S32",
      "quote": "insert “in conformity with the rights and duties of States under international law”",
      "applies_to": [
        "I2",
        "I3"
      ],
      "usable_by": "us",
      "source": {
        "name": "United States: amendments to the Chilean revised draft resolution",
        "url": "https://docs.un.org/en/A/AC.97/L.9",
        "published_at": "1961-05-22",
        "confidence": "A"
      }
    }
  ],
  "timeline": [
    {
      "date": "1952-04-16",
      "event": "智利在人权委员会提出把永久主权纳入自决权的草案（E/CN.4/L.24）",
      "source_id": "S06"
    },
    {
      "date": "1954-12-14",
      "event": "联大第837(IX)号决议要求人权委员会完成自决与资源主权建议",
      "source_id": "S13"
    },
    {
      "date": "1958-12-12",
      "event": "联大第1314(XIII)号决议设立九国自然资源永久主权委员会",
      "source_id": "S09"
    },
    {
      "date": "1960-12-15",
      "event": "联大第1515(XV)号决议建议尊重各国处置财富与自然资源的自主权",
      "source_id": "S10"
    },
    {
      "date": "1961-05-22",
      "event": "委员会以智利修订草案为基础通过决议I",
      "source_id": "S08"
    },
    {
      "date": "1961-12-19",
      "event": "联大第1720(XVI)号决议要求下届优先讨论",
      "source_id": "S14"
    },
    {
      "date": "1962-12-03",
      "event": "第二委员会以60票赞成、5票反对、22票弃权通过宣言草案",
      "source_id": "S05"
    },
    {
      "date": "1962-12-14",
      "event": "美国动议列为重要问题；联大通过第1803(XVII)号决议（87-2-12）",
      "source_id": "S04"
    }
  ],
  "events": [
    {
      "event_id": "EV-01",
      "title": "智利把永久主权写入自决权草案",
      "date": "1952-04-16",
      "actors": [
        "cl"
      ],
      "issue_ids": [
        "I1"
      ],
      "source_id": "S06",
      "effects": {
        "cl": {
          "image": 2,
          "interest": 1
        }
      },
      "text": "智利在人权委员会提出草案，主张自决权应包括对自然财富与资源的永久主权。草案把经济独立与政治自决联系起来，为后来的宣言奠定概念基础。",
      "flavor": "资源主权，从一句权利开始。",
      "art": "assets/events/EV-01.jpg"
    },
    {
      "event_id": "EV-02",
      "title": "联大要求完成自决与资源主权建议",
      "date": "1954-12-14",
      "actors": [
        "cl",
        "us",
        "uk",
        "fr",
        "su",
        "gh"
      ],
      "issue_ids": [
        "I1"
      ],
      "source_id": "S13",
      "effects": {
        "cl": {
          "interest": 1
        },
        "us": {
          "trust": 1
        },
        "su": {
          "trust": 1
        }
      },
      "text": "联大通过第837(IX)号决议，要求人权委员会完成关于自决权和自然资源永久主权的建议。各国开始把资源主权视为需要联合国持续处理的议题。",
      "flavor": "把原则交给委员会，也把问题留给了下一届大会。",
      "art": "assets/events/EV-02.jpg"
    },
    {
      "event_id": "EV-03",
      "title": "九国自然资源永久主权委员会成立",
      "date": "1958-12-12",
      "actors": [
        "cl",
        "us",
        "su"
      ],
      "issue_ids": [
        "I1"
      ],
      "source_id": "S09",
      "effects": {
        "cl": {
          "image": 1
        },
        "us": {
          "trust": 1
        },
        "su": {
          "trust": 1
        }
      },
      "text": "联大第1314(XIII)号决议设立由九国组成的委员会，要求它调查自然资源永久主权的状况并提出加强建议。智利、美国和苏联都进入委员会。",
      "flavor": "九把椅子，比一场全体会议更容易谈出文字。",
      "art": "assets/events/EV-03.jpg"
    },
    {
      "event_id": "EV-04",
      "title": "联大确认各国处置资源的自主权",
      "date": "1960-12-15",
      "actors": [
        "cl",
        "us",
        "uk",
        "fr",
        "su",
        "gh"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S10",
      "effects": {
        "cl": {
          "interest": 1
        },
        "gh": {
          "interest": 1
        },
        "us": {
          "trust": 1
        }
      },
      "text": "联大第1515(XV)号决议建议尊重各国处置其财富与自然资源的自主权，并要求依国际法尊重国家的权利与义务。南北双方都把这句建议视为下一步立法的支点。",
      "flavor": "同一句“尊重”，各方读出不同的边界。",
      "art": "assets/events/EV-04.jpg"
    },
    {
      "event_id": "EV-05",
      "title": "委员会以智利草案为基础通过原则",
      "date": "1961-05-22",
      "actors": [
        "cl",
        "us",
        "su"
      ],
      "issue_ids": [
        "I1",
        "I3"
      ],
      "source_id": "S08",
      "effects": {
        "cl": {
          "image": 2
        },
        "us": {
          "trust": 1
        }
      },
      "text": "自然资源永久主权委员会以8票赞成、1票反对、无弃权通过以智利修订草案为基础的决议I，并要求经社理事会建议联大通过八项原则宣言。文本进入第二委员会。",
      "flavor": "八票赞成，一部宣言的骨架。",
      "art": "assets/events/EV-05.jpg"
    },
    {
      "event_id": "EV-06",
      "title": "联大要求下届优先审议资源主权",
      "date": "1961-12-19",
      "actors": [
        "cl",
        "us",
        "uk",
        "fr",
        "su",
        "gh"
      ],
      "issue_ids": [
        "I1"
      ],
      "source_id": "S14",
      "effects": {
        "cl": {
          "interest": 1
        },
        "gh": {
          "interest": 1
        }
      },
      "text": "联大第1720(XVI)号决议要求继续自然资源永久主权的工作，并建议下届会议在第二委员会优先讨论。宣言草案从委员会文件变成大会优先事项。",
      "flavor": "议程上的优先级，就是一次表决的预演。",
      "art": "assets/events/EV-06.jpg"
    },
    {
      "event_id": "EV-07",
      "title": "第二委员会以60比5通过草案",
      "date": "1962-12-03",
      "actors": [
        "cl",
        "us",
        "uk",
        "fr",
        "su",
        "gh"
      ],
      "issue_ids": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ],
      "source_id": "S05",
      "effects": {
        "cl": {
          "image": 2
        },
        "us": {
          "trust": 1
        },
        "su": {
          "trust": -1
        },
        "gh": {
          "trust": 1
        }
      },
      "text": "第二委员会经过十五次会议和二十六次表决，以60票赞成、5票反对、22票弃权通过宣言草案。草案提交联大，但保留着补偿、外资协议和争端解决的争议。",
      "flavor": "起草完成不等于表决完成。",
      "art": "assets/events/EV-07.jpg"
    },
    {
      "event_id": "EV-08",
      "title": "美国动议把宣言列为重要问题",
      "date": "1962-12-14",
      "actors": [
        "cl",
        "us",
        "uk",
        "fr",
        "su",
        "gh"
      ],
      "issue_ids": [
        "I1",
        "I3"
      ],
      "source_id": "S03",
      "effects": {
        "us": {
          "image": 2
        },
        "su": {
          "trust": -2
        },
        "fr": {
          "trust": -1
        }
      },
      "text": "美国代表在大会动议，按《宪章》第18条第3款和议事规则第87条，把这项决议定为重要问题，须由出席并投票会员国2/3多数通过。表决门槛突然抬高。",
      "flavor": "2/3，不是程序细节，是谈判筹码。",
      "art": "assets/events/EV-08.jpg"
    },
    {
      "event_id": "EV-09",
      "title": "苏联要求写入不受阻碍的国有化权",
      "date": "1962-12-14",
      "actors": [
        "su",
        "us",
        "uk"
      ],
      "issue_ids": [
        "I3",
        "I4"
      ],
      "source_id": "S16",
      "effects": {
        "su": {
          "interest": 1
        },
        "us": {
          "trust": -1
        },
        "uk": {
          "trust": -1
        }
      },
      "text": "苏联在大会提出修正案，要求确认各国人民不受阻碍地实施国有化、征收及其他维护主权措施的权利。美英认为这会无视国内法与国际法，声明反对。",
      "flavor": "最强的主权措辞，往往换来最硬的反对。",
      "art": "assets/events/EV-09.jpg"
    }
  ],
  "endings": [
    {
      "ending_id": "E01",
      "title": "完整宣言",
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
              "O3"
            ]
          },
          "I4": {
            "op": "in",
            "value": [
              "O3"
            ]
          },
          "I5": {
            "op": "in",
            "value": [
              "O3"
            ]
          }
        },
        "signatories_min": 6,
        "indices": {},
        "flags": []
      },
      "summary": "六方签署完整的八项原则宣言。",
      "epilogue": "第二委员会草案以“适当补偿、东道国规则加国际法、善意遵守协议、国内管辖优先”的措辞收束。六方在最后文本上签字，宣言以87票赞成、2票反对、12票弃权的史实方向通过。它不是条约，却把自然资源永久主权写进了联合国大会的政治语言，成为此后资源国与投资者争辩时反复引用的文本。",
      "unlock_hint": "六方全签、五项条款落在折中方案",
      "rarity": "rare"
    },
    {
      "ending_id": "E02",
      "title": "部分条款宣言",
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
      "summary": "部分条款写进宣言，其余维持现状。",
      "epilogue": "有的条款在2/3门槛下通过，有的被保留在原状。最终文件仍以宣言形式发布，但投资者保护和资源国控制之间留下了明显的空白段落。支持者说这是第一步，反对者说这是把分裂写进了纸面。联大表决的历史方向仍在，文本却比委员会草案更薄。",
      "unlock_hint": "部分条款通过并获至少四票签署",
      "rarity": "common"
    },
    {
      "ending_id": "E03",
      "title": "激进国有化宣言",
      "type": "coalition",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT",
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "in",
            "value": [
              "O5"
            ]
          },
          "I3": {
            "op": "in",
            "value": [
              "O5"
            ]
          }
        },
        "signatories_min": 4,
        "indices": {},
        "flags": []
      },
      "summary": "资源国以绝对主权和无偿征收重塑宣言。",
      "epilogue": "苏联与资源国的强硬措辞占据了上风，宣言把永久主权解释为不受外部约束的绝对权利，并拒绝为征收设置补偿门槛。文本在部分国家之间获得签署，却让资本输出国拒绝背书。它以宣言形式存在，却把南北之间的分歧推到了下一次大会。",
      "unlock_hint": "主权与征收条款走到最激进一端",
      "rarity": "rare"
    },
    {
      "ending_id": "E04",
      "title": "投资者保护框架",
      "type": "framework",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT",
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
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
        "signatories_min": 4,
        "indices": {},
        "flags": []
      },
      "summary": "宣言写入国际法标准、投资协定与仲裁。",
      "epilogue": "资本输出国成功把“充分、及时、有效补偿”“条约优先”“国际仲裁”写进文本。资源国仍拿到主权确认和适当补偿原则，但宣言更像一份投资者保护声明。它可能以多数票通过，却让发展中国家觉得联合国再一次把规则写成了资本的语言。",
      "unlock_hint": "补偿、协议与争端解决按国际法标准收束",
      "rarity": "common"
    },
    {
      "ending_id": "E05",
      "title": "全部条款未过、维持现状",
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
      "summary": "五项条款均未达2/3，宣言只剩程序性确认。",
      "epilogue": "逐项表态走完，没有任何条款达到本局通过门槛。代表们仍然在文本上签字，但内容只剩“确认现状、下轮再议”。资源国没有得到新的主权确认，资本输出国也没有得到新的保护条款；下一届大会继续讨论，联合国的资源主权工作留在原地。",
      "unlock_hint": "五项条款全部未过但仍获签署",
      "rarity": "common"
    },
    {
      "ending_id": "E06",
      "title": "大会僵局",
      "type": "deadlock",
      "condition": {
        "terminal": [
          "DEADLOCK",
          "TIMEOUT"
        ],
        "clauses": {},
        "signatories_min": 0,
        "indices": {},
        "flags": []
      },
      "summary": "谈判无法形成可提交表决的文本。",
      "epilogue": "补偿标准、投资协定与争端解决三组措辞互相锁死，主席国无法把任何一份文本推进到正式表决。大会最终宣布休会，问题退回第二委员会或法律机构。资源主权的原则仍在，但这一届联大没有把它变成新的宣言。",
      "unlock_hint": "谈判轮次耗尽或进入僵局",
      "rarity": "common"
    },
    {
      "ending_id": "E07",
      "title": "单方退出",
      "type": "walkout",
      "condition": {
        "terminal": [
          "WITHDRAWAL",
          "WALK_AWAY"
        ],
        "clauses": {},
        "signatories_min": 0,
        "indices": {},
        "flags": []
      },
      "summary": "一方退出，宣言谈判中止。",
      "epilogue": "一个关键席位宣布退出，其他代表在会场内外等待，却再也凑不齐所需的出席并投票多数。宣言草案被搁置，资源国的期待与资本输出国的防线同时落空。联合国大会的政治宣言向来需要广泛共识，一次退场足以让数年的筹备停在门口。",
      "unlock_hint": "有席位在终局前退出",
      "rarity": "hidden"
    },
    {
      "ending_id": "E08",
      "title": "发展型资源宣言",
      "type": "framework",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT",
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "in",
            "value": [
              "O4"
            ]
          },
          "I2": {
            "op": "in",
            "value": [
              "O4"
            ]
          },
          "I3": {
            "op": "in",
            "value": [
              "O4"
            ]
          }
        },
        "signatories_min": 4,
        "indices": {},
        "flags": []
      },
      "summary": "资源国主导，主权与东道国法律优先。",
      "epilogue": "资源国以较大票数推动宣言，强调东道国法律对资源、外资和补偿的主导权。资本输出国保留少数反对，国际法标准被挤到附注。宣言被发展中国家视为经济独立的里程碑，却也提醒投资者：未来每一份合同都需要重新计算政治风险。",
      "unlock_hint": "主权、外资和补偿均按东道国法律收束",
      "rarity": "rare"
    }
  ],
  "coach_notes": [
    {
      "issue_id": "I1",
      "leverage": "永久主权是宣言的概念入口：资源国要从原则走向可执行文本，资本输出国则要求把它放进国际法框架。",
      "common_mistake": "第一轮就把主权抬到 O5 的绝对表述，导致美英法同时退到反对票。",
      "specific_advice": "第1轮用“议题捆绑”：I1→O3，同时把 I2 放 O3、I3 放 O3，用补偿与外资条款换取美英接受主权确认；先锁定 O3，不要首轮抬到 O5。",
      "if_rejected": "美英坚持 O2 时，保留 O3 的正文并加“依国际法”的限定语，不要把 O2 说成放弃主权。",
      "red_flag": "对方把“主权”与“国际法”完全对立，说明其红线在 O4 以下，不再加价。",
      "apply_hint": {
        "card_id": "issue_bundle",
        "clause": "永久主权确认",
        "from": "O1",
        "to": "O3",
        "why": "把主权与补偿、外资条款打包，降低美英的单独抵抗",
        "cost": {
          "ap": 1,
          "concession": "I2→O3；I3→O3"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "永久主权确认",
          "to": "O2"
        },
        "expected": "形成可被美英接受的折中主权段落"
      }
    },
    {
      "issue_id": "I1",
      "leverage": "加纳、智利等资源国的票仓支持更强主权；苏联的 O5 可以当谈判杠杆，但不能当最终落点。",
      "common_mistake": "被苏联的 O5 牵引，忽视拆票，结果美英一起投反对，2/3 门槛凑不齐。",
      "specific_advice": "第2轮用“条件让步”：支持 O3，对价是 I3 的 O3 和 I4 的 O3；先与加纳、智利确认票，再逼美英接受。",
      "if_rejected": "若加纳坚持 O4，改走 I1=O3 + I2=O4 的交换，接受东道国法律主导外资准入。",
      "red_flag": "美英同时强调“国际法优先”且拒绝任何 O3 措辞，说明它们准备把主权降为 O2。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "永久主权确认",
        "from": "O1",
        "to": "O3",
        "why": "以补偿和协议条款换取资源国接受折中主权",
        "cost": {
          "ap": 1,
          "concession": "I3→O3；I4→O3"
        },
        "fallback": {
          "card_id": "public_commitment",
          "clause": "永久主权确认",
          "to": "O3"
        },
        "expected": "锁住资源国与温和资本输出国的四票"
      }
    },
    {
      "issue_id": "I1",
      "leverage": "本局2/3按出席并投票计算，弃权不算赞成；4票赞成、2票反对也能过。",
      "common_mistake": "把2/3误当成全体六票一致，花时间追求全票而丢掉关键条款。",
      "specific_advice": "先确认智利、加纳、英国中至少两票，再逼美国或法国改变弃权/反对；如果苏联坚持 O5，让它在程序上弃权，不必把它的票算进通过线。",
      "if_rejected": "若美国坚持 O2，保留 O3 的主权段落，另以 O2 的措辞写国际法限定，争取4票通过。",
      "red_flag": "若法国要求先把文本交法律机构，说明其红线在程序，不在主权。"
    },
    {
      "issue_id": "I2",
      "leverage": "外资准入连接资源国控制与资本输出国安全：O3 允许东道国规则，同时保留国际法约束。",
      "common_mistake": "直接用 O5 的东道国单方决定，让美英无法向国内投资者解释。",
      "specific_advice": "第1轮“锚定报价”：I2 从 O1 到 O3，并引用决议草案第2、3段；把 O3 作为东道国规则加国际法的落脚点。",
      "if_rejected": "若资本输出国坚持 O2，改用 O3 + I4 的 O3，以协议遵守换取母国标准的部分措辞。",
      "red_flag": "美国或英国要求把“国际法”写成唯一标准，说明它们要 O2 而非 O3。",
      "apply_hint": {
        "card_id": "anchor_offer",
        "clause": "外资准入与利润",
        "from": "O1",
        "to": "O3",
        "why": "以东道国规则加国际法为锚点，兼顾资源国与资本输出国",
        "cost": {
          "ap": 1,
          "concession": "I4→O3"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "外资准入与利润",
          "to": "O2"
        },
        "expected": "把准入与利润条款锁定在折中文本"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "资源国担心外资控制；资本输出国更在意利润汇出和投资安全。",
      "common_mistake": "只谈准入，不谈利润分配和资本保护，导致美英认为 O4 是没收的前奏。",
      "specific_advice": "第2轮用“附加生效条件”：I2=O3，但利润分配与资本保护按决议第3段写；对价是英方接受 O3。",
      "if_rejected": "若美英拒绝 O3，保留 O3 准入条款，把利润分配留给 I4 的善意遵守条款。",
      "red_flag": "资本输出国开始把 O3 说成“没有可执行性”，说明它们要国际仲裁或条约优先。",
      "apply_hint": {
        "card_id": "effective_condition",
        "clause": "外资准入与利润",
        "from": "O1",
        "to": "O3",
        "why": "用资本保护和利润分配条款安抚投资者",
        "cost": {
          "ap": 1,
          "concession": "I4→O3"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "外资准入与利润",
          "to": "O3"
        },
        "expected": "文本写清准入、利润与资本保护的交换"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "O3 是南北都能接受的词：它既写东道国规则，也写国际法，不必二选一。",
      "common_mistake": "把“东道国规则”和“国际法”当成互相排斥，结果各方都不愿先退。",
      "specific_advice": "引用第2、3段，把 O3 表述为“东道国规则加国际法约束”；把 O2 说成投资者的最低保护，而不是唯一标准。",
      "if_rejected": "若苏联或加纳拒绝 O3，先让 O3 以4票通过，再在后续条款给它们更强的主权表述。",
      "red_flag": "苏联或加纳直接要求 O5，说明它们准备以主权条款做否决筹码。"
    },
    {
      "issue_id": "I3",
      "leverage": "国有化与补偿是真正决定宣言能否落地的条款；O3 的“公共目的加适当补偿”是历史文本的收束点。",
      "common_mistake": "把“适当补偿”写成“仅国内法补偿”，导致美英法同时反对，2/3票流失。",
      "specific_advice": "第1轮用“条件让步”：I3 从 O1 到 O3；用 O3 换取苏联不把国有化修正案推向 O5，同时向美英说明 O3 已含国际法。",
      "if_rejected": "若美英坚持 O2，保留 O3 正文，加“依国内法及国际法”的括号说明，争取它们不投反对。",
      "red_flag": "美国或英国开始引用“充分、及时、有效补偿”并拒绝 O3，说明它们准备在I3上硬碰。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "国有化与补偿",
        "from": "O1",
        "to": "O3",
        "why": "用适当补偿与国际法措辞换取美英不反对",
        "cost": {
          "ap": 1,
          "concession": "I5→O3"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "国有化与补偿",
          "to": "O2"
        },
        "expected": "把补偿条款锁在公共目的与适当补偿"
      }
    },
    {
      "issue_id": "I3",
      "leverage": "补偿标准决定4票还是6票：美英法要国际法，苏联加纳要东道国控制。",
      "common_mistake": "只给美英 O2，忽视加纳与苏联的底线，导致资源国集体反对。",
      "specific_advice": "第2轮用“议题捆绑”：I3=O3，同时把 I5 留 O3、I2 留 O3，让资源国看到主权没有被国际法完全覆盖。",
      "if_rejected": "若加纳拒绝 O3，改走 I3=O3 + I1=O3 的组合，用主权条款换取补偿妥协。",
      "red_flag": "美英把“国际法”与“补偿”并列成不可谈的前提，说明它们要 O2 或更高。",
      "apply_hint": {
        "card_id": "issue_bundle",
        "clause": "国有化与补偿",
        "from": "O1",
        "to": "O3",
        "why": "用主权、补偿和争端条款打包，避免单独暴露",
        "cost": {
          "ap": 1,
          "concession": "I1→O3；I5→O3"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "国有化与补偿",
          "to": "O3"
        },
        "expected": "以4票通过补偿条款"
      }
    },
    {
      "issue_id": "I3",
      "leverage": "苏联的 O5 和加纳的 O4 能抬高资源国要价，但真正的通过线仍在O3。",
      "common_mistake": "把苏联修正案当决议正文，结果美英拒绝签署，宣言无法形成。",
      "specific_advice": "让苏联修正案作为“解释性声明”或附注处理，正文用 O3；这能保留反殖民姿态，又不丢美英的票。",
      "if_rejected": "若苏联坚持 O5，先以O3过条款，再在大会记录中保留其修正案发言。",
      "red_flag": "苏联要求把“不受阻碍的国有化”写成唯一标准，说明它宁可弃权也不签。"
    },
    {
      "issue_id": "I4",
      "leverage": "外资协议是资本输出国的安全感来源；决议第8段用“善意遵守”折中，既保留合同神圣性，也留下情势变更的空间。",
      "common_mistake": "把O5的单方修改写成宣言原则，导致美英法直接反对。",
      "specific_advice": "第1轮用“公开承诺”：I4=O3，明确“自由缔结”的前提；对价是I3的O3和I5的O3。",
      "if_rejected": "若资源国不接受O3，退到O3 + 附注“情势变更可重新谈判”，不要写单方修改。",
      "red_flag": "资本输出国要求条约或国际法绝对优先（O2），说明它们要排除情势变更。",
      "apply_hint": {
        "card_id": "public_commitment",
        "clause": "外资协议遵守",
        "from": "O1",
        "to": "O3",
        "why": "用善意遵守条款换取资本输出国的接受",
        "cost": {
          "ap": 1,
          "concession": "I3→O3"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "外资协议遵守",
          "to": "O2"
        },
        "expected": "形成自由缔结协议的善意遵守条款"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "资源国担心旧条约锁死发展；资本输出国担心单方修改吓跑投资。",
      "common_mistake": "只谈合同稳定，不谈情势变更，资源国认为宣言不解决殖民时期的旧合同。",
      "specific_advice": "第2轮用“附加生效条件”：I4=O3，并加“情势变更可重新谈判”的限定；对价是I2的O3。",
      "if_rejected": "若美英拒绝重新谈判措辞，保留O3正文，把情势变更放到解释性声明。",
      "red_flag": "美英拒绝“自由缔结”的前提，说明它们想把所有投资协定都推到国际法绝对优先。",
      "apply_hint": {
        "card_id": "effective_condition",
        "clause": "外资协议遵守",
        "from": "O1",
        "to": "O3",
        "why": "以情势变更限定换取资源国接受善意遵守",
        "cost": {
          "ap": 1,
          "concession": "I2→O3"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "外资协议遵守",
          "to": "O3"
        },
        "expected": "在合同稳定与资源国主权之间写入限定"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "O3是决议第8段的原话，能给资本输出国强安全感，也能被资源国接受。",
      "common_mistake": "把“善意遵守”说成“不得修改”，资源国立刻反对。",
      "specific_advice": "引用第8段，明确O3只覆盖“自由缔结”和“善意”，不排除情势变更；本条款用O3收束。",
      "if_rejected": "若美英坚持O2，保留O3但加“依国际法”限定，争取4票。",
      "red_flag": "美英把O3说成“不够稳定”，说明它们要条约优先（O2）。"
    },
    {
      "issue_id": "I5",
      "leverage": "争端解决是法国的程序红线，也是资本输出国要求国际仲裁的入口；第4段的“国内管辖优先、同意后国际仲裁”是最细的折中。",
      "common_mistake": "直接写O2强制国际仲裁，法国和资源国同时反对，条款失去2/3。",
      "specific_advice": "第1轮用“调解”：I5=O3，把“当事方同意”写清；对价是I3的O3，先让法国不反对。",
      "if_rejected": "若法国坚持O2，保留O3正文，加“可依协议提交国际仲裁”的附注，不写强制。",
      "red_flag": "法国要求把问题整体转交第六委员会或国际法委员会，说明它准备在I5上投反对。",
      "apply_hint": {
        "card_id": "mediation",
        "clause": "争端解决",
        "from": "O1",
        "to": "O3",
        "why": "以国内管辖优先加同意仲裁的折中拉住法国与资源国",
        "cost": {
          "ap": 1,
          "concession": "I3→O3"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "争端解决",
          "to": "O2"
        },
        "expected": "形成同意后仲裁的折中条款"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "补偿争议的管辖决定投资争端是否国际化：O3让资源国保留国内法院，O2让投资者更安心。",
      "common_mistake": "忽略法国“法律机构审查”的程序要求，把它推成纯粹的主权对立。",
      "specific_advice": "第2轮用“议题捆绑”：I5=O3，并在I3写“依国内法及国际法”；用国际法限定换取法国不反对。",
      "if_rejected": "若法国仍反对，让I5以O3争取4票通过，法国保留反对票，不妨碍宣言成立。",
      "red_flag": "法国要求把整个宣言交法律机构，说明它不准备在本次表决中投赞成。",
      "apply_hint": {
        "card_id": "issue_bundle",
        "clause": "争端解决",
        "from": "O1",
        "to": "O3",
        "why": "把补偿标准与争端管辖打包，回应法国的法律关切",
        "cost": {
          "ap": 1,
          "concession": "I3→O3"
        },
        "fallback": {
          "card_id": "final_offer",
          "clause": "争端解决",
          "to": "O3"
        },
        "expected": "以国内管辖优先、同意后仲裁收束"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "2/3门槛下，法国和苏联的反对不必然阻断裂项；关键是拿到4票。",
      "common_mistake": "为了一票全票，把I5改成O2，反而丢掉加纳和智利。",
      "specific_advice": "确认智利、加纳、英国中至少两票，保留O3；如果美国要O2，用I3=I5=O3的折中换取不反对。",
      "if_rejected": "若无法凑到4票，保留O3原文，把争端解决部分移到解释性声明，让主决议先过。",
      "red_flag": "法国、苏联同时把I5说成宣言的“致命条款”，说明它们准备联手反对。"
    }
  ]
};
