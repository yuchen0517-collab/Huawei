/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */
(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})["sixparty-2005"] = {
  "meta": {
    "case_id": "sixparty-2005",
    "title": "2005·六方会谈第四轮：弃核与安全保障的分阶段交换",
    "type": "historical",
    "timeframe": "2003-08-27 至 2005-09-19",
    "decision_point": "2005-09-19 共同声明签署前夜",
    "max_rounds": 16,
    "historical": {
      "ending_id": "E03",
      "terminal_type": "FULL_AGREEMENT",
      "clause_values": {
        "弃核范围与时限": "O1",
        "安全保障形式": "O1",
        "能源与经济援助": 50,
        "核查与履约": "O1",
        "退出与重返": "O5"
      },
      "passed_clauses": [
        "弃核范围与时限",
        "安全保障形式",
        "能源与经济援助",
        "核查与履约"
      ],
      "signatories": [
        "cn",
        "us",
        "kp",
        "kr",
        "jp",
        "ru"
      ]
    },
    "relationships_initial": {
      "cn": {
        "us": 50,
        "kp": 55,
        "kr": 55,
        "jp": 30,
        "ru": 70
      },
      "us": {
        "cn": 55,
        "kp": 15,
        "kr": 70,
        "jp": 80,
        "ru": 40
      },
      "kp": {
        "cn": 50,
        "us": 15,
        "kr": 35,
        "jp": 10,
        "ru": 45
      },
      "kr": {
        "cn": 60,
        "us": 65,
        "kp": 40,
        "jp": 25,
        "ru": 45
      },
      "jp": {
        "cn": 25,
        "us": 75,
        "kp": 10,
        "kr": 30,
        "ru": 30
      },
      "ru": {
        "cn": 70,
        "us": 40,
        "kp": 50,
        "kr": 45,
        "jp": 35
      }
    },
    "seats": [
      {
        "party_id": "cn",
        "label": "中国（主席国）",
        "player_selectable": true
      },
      {
        "party_id": "us",
        "label": "美国",
        "player_selectable": true
      },
      {
        "party_id": "kp",
        "label": "朝鲜",
        "player_selectable": true
      },
      {
        "party_id": "kr",
        "label": "韩国",
        "player_selectable": true
      },
      {
        "party_id": "jp",
        "label": "日本",
        "player_selectable": true
      },
      {
        "party_id": "ru",
        "label": "俄罗斯",
        "player_selectable": true
      }
    ],
    "vote_rule": {
      "mode": "two_thirds",
      "threshold": 0.6667,
      "veto": []
    },
    "decision_nodes": [
      {
        "round": 1,
        "label": "先谈弃核还是先给安全保证",
        "options": [
          "先弃核",
          "同步行动",
          "先安全保证"
        ]
      },
      {
        "round": 4,
        "label": "核查主体",
        "options": [
          "IAEA 核查",
          "六方联合核查",
          "行动对行动"
        ]
      },
      {
        "round": 7,
        "label": "能源援助是否写进共同声明",
        "options": [
          "写入具体规模",
          "只写原则",
          "留待后续"
        ]
      }
    ],
    "case_type_label": "史料局·多边",
    "briefing_source_ids": [
      "S01",
      "S02",
      "S13",
      "S17",
      "S19"
    ]
  },
  "background": "2005年9月，第四轮六方会谈进入第二阶段。自2003年首轮会谈启动以来，中国、美国、朝鲜、韩国、日本、俄罗斯围绕朝鲜半岛核问题已举行多轮磋商，进程多次陷入停滞又反复重启。前几轮会谈中，各方在弃核范围、安全保障、能源补偿与核查安排上分歧明显，文本屡经修改仍未定稿。本轮第二阶段复会后，各方围绕一份由主席国汇总的共同声明草案密集交换意见，草案涉及无核化目标、安全保障、经济与能源合作、可核查性及重返机制等条目。会谈采取全体会议与双边接触交替推进的方式，主席国负责汇总各方意见、形成并修订文本。临近9月19日，草案仍有关键措辞悬而未决，各方代表团在会场内外继续磋商，尚未就最终文本达成一致，签署前景取决于最后阶段能否就争议条款取得妥协。",
  "assumptions": [
    {
      "assumption_id": "A1",
      "text": "各方 goals 权重、redlines、batna.utility 与事件卡 effects 均为教学推演，不代表史料记载或真实谈判立场。",
      "reason": "案例用于对局推演，需要可判定的数值，但无公开权威来源给出此类权重与效用刻度。",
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
      "text": "parties.public.key_quotes 只收可在来源页逐字定位的公开表态；未能定位者留空，不编造引文。",
      "reason": "引文须可回溯到 URL 与原文，宁可少写也不补虚构句。",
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
      "text": "议题选项为训练用分类，措辞不直接对应条约或共同声明原文。",
      "reason": "选项服务于可报价与可判定，不是史实文本摘录。",
      "affects": [
        "I1",
        "I2",
        "I4",
        "I5"
      ]
    },
    {
      "assumption_id": "A4",
      "text": "I1/I2/I5 各设 O5「现状」，I4 设 O4「无核查（现状）」；initial 分别取 O5/O5/O4/O5。",
      "reason": "原选项均为未来方案，没有现状选项时 initial 只能近似，会污染开局判定。",
      "affects": [
        "I1",
        "I2",
        "I4",
        "I5"
      ]
    },
    {
      "assumption_id": "A5",
      "text": "共同声明相关条目（ALL-01–ALL-04 等） 摘自 2005-09-19 共同声明，作为本轮目标文本与既有共识草案援引，不代表 decision_point 前已生效。",
      "reason": "9·19 文本是谈判目标，不是前夜已签署文件；列明用途可避免把结局当成开局事实。",
      "affects": [
        "I1",
        "I2",
        "I3",
        "I4",
        "I5"
      ]
    },
    {
      "assumption_id": "A6",
      "text": "S17、S18、S19 晚于 decision_point，仅用于角色卡、结局文案与交叉核验，不作前夜事件卡的日期依据。",
      "reason": "三份材料均晚于 9·19 前夜；事件卡只收 9·19 前已发生且可追来源的事件。",
      "affects": [
        "I1",
        "I2",
        "I5"
      ]
    },
    {
      "assumption_id": "A7",
      "text": "E02「朝美密约」为训练假设剧情；史料未记载 2005-09-19 前存在此类双边密约。",
      "reason": "该结局用于演练暗线，不对未发生事件作史实断言。",
      "affects": [
        "I1",
        "I2"
      ]
    },
    {
      "assumption_id": "A8",
      "text": "部分结局的 signatories_min 只表示签署方数量；在 unanimity 表决下如何生成五方文本，由 C 的终局求值器裁定。",
      "reason": "案例数据只写数量，不写表决程序；五方签署与六方共识决的关系属规则侧口径。",
      "affects": [
        "I5"
      ]
    },
    {
      "assumption_id": "A9",
      "text": "S11、S15、S16、S17、S18 的原始媒体稿 URL 未恢复；现以 china.org.cn 官方转载页为 B 级核查页，原始稿 URL 待补。",
      "reason": "转载页可逐字核对，原始发布方 URL 未取得；不猜 URL，避免把转载页冒充原始稿。",
      "affects": [
        "I1",
        "I2",
        "I5"
      ]
    },
    {
      "assumption_id": "A10",
      "text": "meta.relationships_initial 为按 2005 年 9 月共同声明前夜史实关系设定的教学估值（0–100，<35 冷淡 / 35–64 一般 / ≥65 热络）：朝美、朝日敌对；韩日、中日处 2005 年历史争端低点；中朝、朝俄为有限友好；中俄、美日、美韩同盟热络。",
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
      "name": "中国",
      "role_label": "我方",
      "public": {
        "institution": "中华人民共和国外交部·六方会谈中国代表团",
        "position": "主席国与东道主，主张通过对话和平解决半岛核问题，推动各方在相互尊重、平等协商基础上形成共同文件；强调六方会谈以共识决推进，任何一方都有否决权，各方关切都应成为共同关切。中国反对制裁升级与单方面改变现状，也不把签署共同文件本身当作本轮成败的唯一标志，愿在全体会与双边接触之间继续斡旋，把分歧收进可谈条款。",
        "position_highlights": [
          "主张通过对话和平解决半岛核问题",
          "强调六方会谈以共识决推进，任何一方都有否决权",
          "中国反对制裁升级与单方面改变现状"
        ],
        "style": "稳健斡旋、兼顾各方、强调程序与文本平衡。",
        "public_constraints": [
          "维持会谈不破裂",
          "文本须体现无核化目标",
          "照顾各方基本关切"
        ],
        "key_quotes": [
          {
            "text": "Any party has the veto power",
            "source_id": "S13"
          },
          {
            "text": "The concern of any party should be the common concern of all the parties",
            "source_id": "S13"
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
            "target": 60,
            "weight": 0.2,
            "direction": "higher_better"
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
              "O1",
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "不接受朝鲜永久拥核（O4/O5）"
          }
        ],
        "batna": {
          "utility": 45,
          "description": "会谈破裂则斡旋信誉与地区稳定受损，替代方案效用偏低。",
          "basis": "主席国斡旋信誉与地区稳定"
        },
        "hidden_task": "促成共同声明签署，保住主席国斡旋信誉。",
        "priority_ranking": [
          "I1",
          "I5",
          "I2",
          "I3",
          "I4"
        ],
        "win_condition": "在弃核目标写入文本的前提下，六方就共同声明达成一致并由主席国宣布通过。"
      }
    },
    {
      "party_id": "us",
      "name": "美国",
      "role_label": "美国代表团",
      "public": {
        "institution": "美国国务院·六方会谈美国代表团",
        "position": "美国要求朝鲜以全面、可核查、不可逆方式放弃核武器与现有核计划，拒绝承认其拥核地位。美方重申在半岛无核武器，且无意以核武器或常规武器攻击、入侵朝鲜；但明确表示不可能缔结互不侵犯条约，只愿在后续轮次讨论朝方安全关切。美国主张以核查与履约约束朝鲜，保留制裁与金融措施，同时表示愿与其他方一道提供能源援助、推动关系正常化。",
        "position_highlights": [
          "全面、可核查、不可逆方式放弃核武器与现有核计划",
          "拒绝承认其拥核地位",
          "无意以核武器或常规武器攻击、入侵朝鲜",
          "不可能缔结互不侵犯条约",
          "保留制裁与金融措施"
        ],
        "style": "立场强硬，强调核查与履约，善用制裁与关税压力。",
        "public_constraints": [
          "不得承认朝鲜拥核地位",
          "须保留可核查要求"
        ],
        "key_quotes": [
          {
            "text": "no intention to attack or invade the DPRK with nuclear or conventional weapons",
            "source_id": "S01"
          },
          {
            "text": "the conclusion of a non-aggression treaty is not possible",
            "source_id": "S05"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O1",
            "weight": 0.3,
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
            "target": 0,
            "weight": 0.1,
            "direction": "lower_better"
          },
          {
            "issue_id": "I4",
            "target": "O1",
            "weight": 0.3,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O4",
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
            "hard": true,
            "reason": "必须是全面、可核查、不可逆的弃核（CVID）"
          },
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": true,
            "reason": "必须可核查，不接受无核查或纯行动对行动"
          }
        ],
        "batna": {
          "utility": 40,
          "description": "维持制裁与压力路线，但缺乏多边背书，效用偏低。",
          "basis": "制裁与同盟压力"
        },
        "hidden_task": "维持对朝压力的同时避免会谈破裂、避免被指破坏共识。",
        "priority_ranking": [
          "I1",
          "I4",
          "I5",
          "I2",
          "I3"
        ],
        "win_condition": "文本明确全面弃核并写入严格核查条款。"
      }
    },
    {
      "party_id": "kp",
      "name": "朝鲜",
      "role_label": "朝鲜代表团",
      "public": {
        "institution": "朝鲜外务省·六方会谈朝鲜代表团",
        "position": "朝鲜称实现半岛无核化是其总目标，「拥有核武器不是其目标」，前提是美国改变敌视政策。朝方要求美朝缔结互不侵犯条约，不认为多边安全保证足够；反对先拆核设施、不接受早期核查，主张朝美同步行动。朝鲜同时强调和平利用核能的权利，坚持以安全与能源对价换取弃核步骤，反对单方面弃核和先弃核后补偿的安排。",
        "position_highlights": [
          "实现半岛无核化是其总目标",
          "前提是美国改变敌视政策",
          "要求美朝缔结互不侵犯条约",
          "反对先拆核设施、不接受早期核查，主张朝美同步行动",
          "和平利用核能的权利",
          "以安全与能源对价换取弃核步骤"
        ],
        "style": "以进为守、善用筹码、强调对等与安全关切。",
        "public_constraints": [
          "不接受单方面弃核",
          "要求先获安全保障"
        ],
        "key_quotes": [
          {
            "text": "not its goal to have nuclear weapons",
            "source_id": "S05"
          },
          {
            "text": "if the U.S. makes a switchover in its hostile policy",
            "source_id": "S05"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O4",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I2",
            "target": "O3",
            "weight": 0.3,
            "direction": "ranked"
          },
          {
            "issue_id": "I3",
            "target": 100,
            "weight": 0.25,
            "direction": "higher_better"
          },
          {
            "issue_id": "I4",
            "target": "O3",
            "weight": 0.15,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O1",
            "weight": 0.1,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I2",
            "op": "in",
            "value": [
              "O1",
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "必须获得安全安排，不接受只给关系正常化"
          },
          {
            "issue_id": "I3",
            "op": "min",
            "value": 10,
            "hard": true,
            "reason": "必须有实质能源援助，否则冻结没有对价"
          }
        ],
        "batna": {
          "utility": 35,
          "description": "维持现状与核计划，但面临持续制裁与孤立，效用最低。",
          "basis": "维持核计划与制裁承受力"
        },
        "hidden_task": "以核计划为筹码换取安全保障与能源援助。",
        "priority_ranking": [
          "I2",
          "I3",
          "I1",
          "I4",
          "I5"
        ],
        "win_condition": "在保留和平利用权的前提下取得安全保障与实质能源援助。"
      }
    },
    {
      "party_id": "kr",
      "name": "韩国",
      "role_label": "韩国代表团",
      "public": {
        "institution": "韩国外交通商部·六方会谈韩国代表团",
        "position": "韩国坚持半岛无核化，主张南北和解与经济合作并行。首轮提出三阶段方案：各方先表明解决意愿，朝鲜拆核同时其他方采取对应措施，再全面推进关系改善。韩方表示愿在研究后向朝鲜提供能源援助，并于 2005 年 7 月 12 日重申提供 200 万千瓦电力的提案。韩国反对军事手段，担心制裁升级冲击南北关系与地区经济，倾向以能源援助换取弃核进展。",
        "position_highlights": [
          "坚持半岛无核化",
          "南北和解与经济合作并行",
          "三阶段方案",
          "200 万千瓦电力",
          "反对军事手段"
        ],
        "style": "务实调和，兼顾同胞情谊与同盟安全，愿用能源换对话。",
        "public_constraints": [
          "坚持半岛无核化",
          "避免南北关系倒退"
        ],
        "key_quotes": [
          {
            "text": "the provision of 2 million kilowatts of electric power to the DPRK",
            "source_id": "S01"
          },
          {
            "text": "First stage: all parties state the willingness to resolve the issue",
            "source_id": "S05"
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
            "target": 80,
            "weight": 0.25,
            "direction": "higher_better"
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
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "半岛不得拥核（不接受 O4/O5）"
          }
        ],
        "batna": {
          "utility": 50,
          "description": "南北缓和与经贸合作仍有空间，替代方案效用中等。",
          "basis": "南北缓和与经贸合作"
        },
        "hidden_task": "争取能源援助主导权，维持南北和解势头。",
        "priority_ranking": [
          "I1",
          "I3",
          "I2",
          "I5",
          "I4"
        ],
        "win_condition": "达成无核化共识并主导对朝能源援助方案。"
      }
    },
    {
      "party_id": "jp",
      "name": "日本",
      "role_label": "日本代表团",
      "public": {
        "institution": "日本外务省·六方会谈日本代表团",
        "position": "日本要求朝鲜以全面、可核查、不可逆方式消除核计划，并与美韩共同敦促朝方接受 CVID。日方强调核查必须可验证，反对在核查与绑架问题未解决前提供实质性援助；会谈中提出绑架问题，主张在六方框架内继续寻求解决。日本支持对朝施压，同时表示愿与美方及其他国家协调推进半岛无核化。",
        "position_highlights": [
          "全面、可核查、不可逆方式消除核计划",
          "反对在核查与绑架问题未解决前提供实质性援助",
          "支持对朝施压"
        ],
        "style": "谨慎强硬，强调核查与绑架问题，借多边场合施压。",
        "public_constraints": [
          "坚持全面弃核",
          "要求可核查"
        ],
        "key_quotes": [
          {
            "text": "Only after North Korea implements its commitment to abandon all nuclear weapons and existing nuclear programs in a verifiable manner, may we discuss the issue of a light-water reactor",
            "source_id": "S18"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O1",
            "weight": 0.28,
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
            "target": 0,
            "weight": 0.12,
            "direction": "lower_better"
          },
          {
            "issue_id": "I4",
            "target": "O1",
            "weight": 0.3,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O4",
            "weight": 0.15,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I4",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": true,
            "reason": "必须可核查"
          },
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O1"
            ],
            "hard": true,
            "reason": "必须全面弃核"
          }
        ],
        "batna": {
          "utility": 45,
          "description": "依靠美日同盟施压，替代方案效用偏低。",
          "basis": "美日同盟与既有制裁"
        },
        "hidden_task": "将绑架问题与弃核进程挂钩。",
        "priority_ranking": [
          "I1",
          "I4",
          "I5",
          "I2",
          "I3"
        ],
        "win_condition": "文本写入全面弃核与严格核查，并推动绑架问题进入议程。"
      }
    },
    {
      "party_id": "ru",
      "name": "俄罗斯",
      "role_label": "俄罗斯代表团",
      "public": {
        "institution": "俄罗斯外交部·六方会谈俄罗斯代表团",
        "position": "俄罗斯支持半岛无核化与多边安全框架，主张通过政治对话解决危机。俄方在首轮强调朝鲜弃核与解决其安全关切应同时推进；第四轮第二阶段，俄方谈判代表称中方修订稿已写入和平利用核能与轻水反应堆，且「各方可接受」，并判断若周六下午仍未通过将宣布休会。俄罗斯希望保留在六方进程中的调解角色，避免被边缘化。",
        "position_highlights": [
          "支持半岛无核化与多边安全框架",
          "朝鲜弃核与解决其安全关切应同时推进",
          "保留在六方进程中的调解角色，避免被边缘化"
        ],
        "style": "务实平衡，强调多边机制，避免在进程中被边缘化。",
        "public_constraints": [
          "支持无核化",
          "保持多边参与"
        ],
        "key_quotes": [
          {
            "text": "The draft common document presented by China is acceptable to all parties",
            "source_id": "S16"
          },
          {
            "text": "We have a chance to get a joint document of principles tomorrow",
            "source_id": "S16"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O2",
            "weight": 0.22,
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
            "target": 50,
            "weight": 0.18,
            "direction": "higher_better"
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
              "O2",
              "O3"
            ],
            "hard": true,
            "reason": "半岛必须无核化（不接受 O4/O5）"
          }
        ],
        "batna": {
          "utility": 40,
          "description": "在多边框架外影响有限，替代方案效用偏低。",
          "basis": "多边框架外的影响力"
        },
        "hidden_task": "保持多边框架，避免在进程中被边缘化。",
        "priority_ranking": [
          "I2",
          "I1",
          "I4",
          "I3",
          "I5"
        ],
        "win_condition": "推动形成多边安全框架并保留自身在进程中的关键角色。"
      }
    }
  ],
  "issues": [
    {
      "issue_id": "I1",
      "name": "弃核范围与时限",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "全面弃核",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "冻结+分阶段",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "先冻结核计划",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "保留和平利用",
          "order": 4
        },
        {
          "option_id": "O5",
          "label": "核计划继续（现状）",
          "order": 5
        }
      ],
      "initial": "O5",
      "description": "确定弃核覆盖范围与推进节奏。现状是核计划仍在运行（O5），从全面弃核到保留和平利用四种方案都在桌上；争议在于先弃核还是先冻结、时限是否写死，以及和平利用核能算不算例外。"
    },
    {
      "issue_id": "I2",
      "name": "安全保障形式",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "书面安全保证",
          "order": 2
        },
        {
          "option_id": "O2",
          "label": "多边安全框架",
          "order": 1
        },
        {
          "option_id": "O3",
          "label": "和平协定",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "关系正常化",
          "order": 4
        },
        {
          "option_id": "O5",
          "label": "无正式安全安排（现状）",
          "order": 5
        }
      ],
      "initial": "O5",
      "description": "确定向朝鲜提供安全保障的方式与载体。2005 年 9 月尚无任何正式安全安排（O5），书面保证、多边框架、和平协定、关系正常化四种方案并存；争议在双边还是多边、有无法律约束力。"
    },
    {
      "issue_id": "I3",
      "name": "能源与经济援助",
      "type": "numeric",
      "unit": "万吨/年",
      "range": {
        "min": 0,
        "max": 100,
        "step": 10
      },
      "initial": 0,
      "description": "确定对朝能源与经济援助的年度规模（0–100 万吨重油）。现状为 0，重油是朝方最直接的对价；争议在于先给油还是先冻核、援助是否逐批绑定核查，以及韩日美如何分担出资。"
    },
    {
      "issue_id": "I4",
      "name": "核查与履约",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "IAEA 核查",
          "order": 2
        },
        {
          "option_id": "O2",
          "label": "六方联合核查",
          "order": 1
        },
        {
          "option_id": "O3",
          "label": "行动对行动",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "无核查（现状）",
          "order": 4
        }
      ],
      "initial": "O4",
      "description": "确定核查主体与履约验证机制。现状是没有核查安排（O4），IAEA 核查、六方联合核查、行动对行动三种方案并存；争议在核查授权范围、申报清单深度，以及「先冻后查」的顺序。"
    },
    {
      "issue_id": "I5",
      "name": "退出与重返",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "自愿退出",
          "order": 3
        },
        {
          "option_id": "O2",
          "label": "暂停",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "有条件重返",
          "order": 1
        },
        {
          "option_id": "O4",
          "label": "制裁恢复",
          "order": 4
        },
        {
          "option_id": "O5",
          "label": "无退出机制（现状）",
          "order": 5
        }
      ],
      "initial": "O5",
      "description": "确定退出与重返机制及违约后的处理方式。现状是没有机制（O5），自愿退出、暂停、有条件重返、制裁恢复四种方案并存；争议在谁先触发救济、退出后是否补偿，以及重返门槛。"
    }
  ],
  "sources": [
    {
      "source_id": "S01",
      "name": "Joint Statement of the Fourth Round of the Six-Party Talks",
      "issuer": "U.S. Department of State, Bureau of Public Affairs",
      "doc_no": "2005/T13-28",
      "url": "https://2001-2009.state.gov/r/pa/prs/ps/2005/53490.htm",
      "published_at": "2005-09-19",
      "confidence": "A",
      "quote": "The DPRK committed to abandoning all nuclear weapons and existing nuclear programs",
      "locator": "第 1 条，朝鲜承诺段"
    },
    {
      "source_id": "S02",
      "name": "第四轮六方会谈共同声明（中文版，中国驻朝鲜大使馆）",
      "issuer": "中华人民共和国驻朝鲜民主主义人民共和国大使馆",
      "doc_no": "",
      "url": "https://kp.china-embassy.gov.cn/zt/cxbdhwt/cxbdhwtzl/200701/t20070108_1345212.htm",
      "published_at": "2005-09-19",
      "confidence": "A",
      "quote": "朝方承诺，放弃一切核武器及现有核计划，早日重返《不扩散核武器条约》，并回到国际原子能机构保障监督。",
      "locator": "第一段，朝方承诺句"
    },
    {
      "source_id": "S05",
      "name": "王毅副部长谈第一轮北京六方会谈结果",
      "issuer": "中国外交部",
      "doc_no": null,
      "url": "https://www.mfa.gov.cn/web/wjbxw_673019/200308/t20030829_363044.shtml",
      "published_at": "2003-08-29",
      "confidence": "A",
      "quote": "各方都主张半岛应无核化，同时也都认识到需要考虑和解决朝鲜在安全等方面提出的关切",
      "locator": "中外记者招待会，「重要共同点」第 2 条"
    },
    {
      "source_id": "S06",
      "name": "第二轮北京六方会谈闭幕",
      "issuer": "中国外交部",
      "doc_no": null,
      "url": "https://www.mfa.gov.cn/web/zyxw/200402/t20040228_280451.shtml",
      "published_at": "2004-02-28",
      "confidence": "A",
      "quote": "会谈取得了一系列有益成果，尤其是就下轮会谈和成立工作组等达成共识，对推进和谈进程具有重要意义",
      "locator": "李肇星致辞第 2 段"
    },
    {
      "source_id": "S07",
      "name": "第三轮六方会谈主席声明",
      "issuer": "中国外交部",
      "doc_no": null,
      "url": "https://www.mfa.gov.cn/web/zyxw/200406/t20040626_281817.shtml",
      "published_at": "2004-06-26",
      "confidence": "A",
      "quote": "各方授权工作组尽早开会，具体确定以无核化为目标的第一阶段措施的范围、期限、核查以及对应措施",
      "locator": "第 7 条"
    },
    {
      "source_id": "S11",
      "name": "Business as Usual for Macao Bank Accused of Money Laundering",
      "issuer": "Xinhua News Agency / china.org.cn",
      "doc_no": null,
      "url": "http://www.china.org.cn/english/2005/Sep/142863.htm",
      "published_at": "2005-09-20",
      "confidence": "B",
      "quote": "BDA had aided the Democratic People's Republic of Korea in a series of money laundering cases",
      "locator": "第 3 段"
    },
    {
      "source_id": "S13",
      "name": "Vice Foreign Minister Wu Dawei Issues Chairman's Statement on the Fourth Round of the Six-Party Talks",
      "issuer": "Consulate-General of the PRC in San Francisco / Ministry of Foreign Affairs",
      "doc_no": null,
      "url": "https://sanfrancisco.china-consulate.gov.cn/eng/xw/200508/t20050807_4372079.htm",
      "published_at": "2005-08-07",
      "confidence": "A",
      "quote": "They decided to have a brief recess so that the delegations can go back to report",
      "locator": "Chairman's Statement，第 2 段"
    },
    {
      "source_id": "S15",
      "name": "Six-Party Talks Conclude with Joint Statement Adopted",
      "issuer": "Xinhua News Agency / china.org.cn",
      "doc_no": null,
      "url": "http://www.china.org.cn/features/talks/2005-09/19/content_1142741.htm",
      "published_at": "2005-09-19",
      "confidence": "B",
      "quote": "unanimously adopted a common statement",
      "locator": "第 3 段"
    },
    {
      "source_id": "S16",
      "name": "Russian Negotiator Says Joint Document May Come out Saturday",
      "issuer": "Xinhua News Agency / china.org.cn",
      "doc_no": null,
      "url": "http://www.china.org.cn/features/talks/2005-09/16/content_1142508.htm",
      "published_at": "2005-09-16",
      "confidence": "B",
      "quote": "China put forward a revised draft of a common document at the delegation heads' meeting",
      "locator": "第 7 段"
    },
    {
      "source_id": "S17",
      "name": "Joint Statement Offers Ray of Hope for World",
      "issuer": "China Daily / china.org.cn",
      "doc_no": null,
      "url": "http://www.china.org.cn/features/talks/2005-09/20/content_1142778.htm",
      "published_at": "2005-09-20",
      "confidence": "B",
      "quote": "they agreed to discuss \"at an appropriate time\" giving North Korea a light-water nuclear reactor",
      "locator": "第 8 段"
    },
    {
      "source_id": "S18",
      "name": "Japan Welcomes Joint Statement of Six-party Talks",
      "issuer": "Xinhua News Agency / china.org.cn",
      "doc_no": null,
      "url": "http://www.china.org.cn/features/talks/2005-09/20/content_1142815.htm",
      "published_at": "2005-09-20",
      "confidence": "B",
      "quote": "Only after North Korea implements its commitment to abandon all nuclear weapons",
      "locator": "第 3 段"
    },
    {
      "source_id": "S19",
      "name": "Finding That Banco Delta Asia SARL Is a Financial Institution of Primary Money Laundering Concern",
      "issuer": "U.S. Department of the Treasury, Financial Crimes Enforcement Network",
      "doc_no": "70 FR 55214 / 05-18660",
      "url": "https://www.federalregister.gov/documents/2005/09/20/05-18660/finding-that-banco-delta-asia-sarl-is-a-financial-institution-of-primary-money-laundering-concern",
      "published_at": "2005-09-20",
      "confidence": "A",
      "quote": "Banco Delta Asia is a financial institution of primary money laundering concern",
      "locator": "III. Finding；签署日 2005-09-12，生效日 2005-09-20"
    },
    {
      "source_id": "S12",
      "name": "朝鲜外务省声明：退出六方会谈（KCNA 朝中社）",
      "issuer": "KCNA / DPRK Foreign Ministry",
      "doc_no": null,
      "url": "http://www.kcna.co.jp/item/2009/200904/news14/20090414-23ee.html",
      "published_at": "2009-04-14",
      "confidence": "A",
      "quote": "The DPRK will never participate in such six-party talks",
      "locator": "声明第二点；决策点之后事件，仅供简报时间线引用"
    },
    {
      "source_id": "S03",
      "name": "Initial Actions for the Implementation of the Joint Statement",
      "issuer": "Ministry of Foreign Affairs, Republic of Korea",
      "doc_no": null,
      "url": "https://www.mofa.go.kr/eng/brd/m_5476/view.do?seq=298755",
      "published_at": "2007-02-13",
      "confidence": "A",
      "quote": "shut down and seal for the purpose of eventual abandonment the Yongbyon nuclear facility",
      "locator": "II. 第 1 项；决策点之后，仅供简报时间线引用"
    },
    {
      "source_id": "S04",
      "name": "Second-Phase Actions for the Implementation of the September 2005 Joint Statement",
      "issuer": "U.S. Department of State (text by Chinese MFA)",
      "doc_no": null,
      "url": "https://2001-2009.state.gov/r/pa/prs/ps/2007/oct/93217.htm",
      "published_at": "2007-10-03",
      "confidence": "A",
      "quote": "The DPRK agreed to disable all existing nuclear facilities",
      "locator": "I. 第 1 项；决策点之后，仅供简报时间线引用"
    },
    {
      "source_id": "S09",
      "name": "Security Council Resolution 1718 (2006)",
      "issuer": "United Nations Security Council",
      "doc_no": "S/RES/1718 (2006)",
      "url": "https://documents.un.org/doc/undoc/gen/n06/572/07/pdf/n0657207.pdf",
      "published_at": "2006-10-14",
      "confidence": "A",
      "quote": "Adopted by the Security Council at its 5551st meeting, on 14 October 2006",
      "locator": "决议首部；决策点之后，仅供简报时间线引用"
    },
    {
      "source_id": "S22",
      "name": "DPRK Successfully Conducts Underground Nuclear Test (KCNA)",
      "issuer": "Korean Central News Agency",
      "doc_no": null,
      "url": "http://kcna.co.jp/item/2006/200610/news10/10.htm",
      "published_at": "2006-10-09",
      "confidence": "A",
      "quote": "successfully conducted an underground nuclear test under secure conditions on October 9",
      "locator": "报道第 1 段；决策点之后，仅供简报时间线引用"
    }
  ],
  "facts": [
    {
      "fact_id": "ALL-01",
      "text": "六方一致重申：六方会谈的目标是以和平方式实现可验证的半岛无核化。",
      "type": "立场",
      "source_id": "S01",
      "quote": "verifiable denuclearization of the Korean Peninsula in a peaceful manner",
      "applies_to": [
        "I1"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "KP-01",
      "text": "朝鲜承诺放弃一切核武器与现有核计划，并尽早重返 NPT 与 IAEA 保障监督。",
      "type": "行动",
      "source_id": "S01",
      "quote": "abandoning all nuclear weapons and existing nuclear programs",
      "applies_to": [
        "I1",
        "I4"
      ],
      "usable_by": "kp"
    },
    {
      "fact_id": "US-01",
      "text": "美国申明在半岛无核武器，且无意以核武器或常规武器攻击、入侵朝鲜。",
      "type": "立场",
      "source_id": "S01",
      "quote": "no intention to attack or invade the DPRK with nuclear or conventional weapons",
      "applies_to": [
        "I2"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "KP-02",
      "text": "朝鲜声明拥有和平利用核能的权利，其他方表示尊重。",
      "type": "立场",
      "source_id": "S01",
      "quote": "the DPRK stated that it has the right to peaceful uses of nuclear energy",
      "applies_to": [
        "I1"
      ],
      "usable_by": "kp"
    },
    {
      "fact_id": "ALL-02",
      "text": "中、日、韩、俄、美表示愿向朝鲜提供能源援助。",
      "type": "行动",
      "source_id": "S01",
      "quote": "willingness to provide energy assistance to the DPRK",
      "applies_to": [
        "I3"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-03",
      "text": "六方同意按「承诺对承诺、行动对行动」原则分阶段落实共识。",
      "type": "引用",
      "source_id": "S01",
      "quote": "commitment for commitment, action for action",
      "applies_to": [
        "I4",
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-04",
      "text": "六方同意 2005 年 11 月初在北京举行第五轮会谈。",
      "type": "行动",
      "source_id": "S01",
      "quote": "hold the Fifth Round of the Six-Party Talks in Beijing in early November 2005",
      "applies_to": [
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-05",
      "text": "第二轮六方会谈同意成立工作组，为下一轮全体会议做准备。",
      "type": "行动",
      "source_id": "S06",
      "quote": "agreed to set up a working group in preparation for the plenary",
      "applies_to": [
        "I4",
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-06",
      "text": "第一轮六方会谈六国同意以和平方式与对话解决核问题，并按分阶段、同步并进的方式推进。",
      "type": "立场",
      "source_id": "S05",
      "quote": "in step-by-step manner and in a simultaneous and parallel way",
      "applies_to": [
        "I1",
        "I4"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-07",
      "text": "第三轮会谈授权工作组界定弃核第一步的范围、期限与核查，并据此向第四轮提出建议。",
      "type": "行动",
      "source_id": "S07",
      "quote": "define the scope, duration and verification as well as corresponding measures for first steps for denuclearization",
      "applies_to": [
        "I4",
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "CN-01",
      "text": "中方以主席国身份宣布第四轮第一阶段休会，并定于 8 月 29 日当周复会。",
      "type": "行动",
      "source_id": "S13",
      "quote": "The fourth round of the Six-Party Talks will resume in the week starting from August 29, 2005",
      "applies_to": [
        "I5"
      ],
      "usable_by": "cn"
    },
    {
      "fact_id": "CN-02",
      "text": "中方强调六方会谈一切议题须协商一致，任何一方都拥有否决权。",
      "type": "立场",
      "source_id": "S13",
      "quote": "all the issues must be agreed by consensus. Any party has the veto power",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "cn"
    },
    {
      "fact_id": "CN-03",
      "text": "中方认为六方会谈主要议程是半岛无核化，其他问题可通过双边渠道解决。",
      "type": "立场",
      "source_id": "S13",
      "quote": "The major agenda of the six-party talks is to realize the denuclearization of the Korean Peninsula and other issues can be solved through bilateral channels",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "cn"
    },
    {
      "fact_id": "CN-04",
      "text": "中方 9 月 16 日在团长会上提出共同文件修订稿，要求次日下午前答复。",
      "type": "行动",
      "source_id": "S16",
      "quote": "China put forward a revised draft of a common document at the delegation heads' meeting Friday afternoon, asking for a reply before Saturday afternoon",
      "applies_to": [
        "I1",
        "I4"
      ],
      "usable_by": "cn"
    },
    {
      "fact_id": "US-02",
      "text": "美方称将采取与朝方弃核行动相应的措施，并以美朝关系正常化为目标。",
      "type": "立场",
      "source_id": "S05",
      "quote": "there will be measures corresponding to the actions of the DPRK to dismantle its nuclear program",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "US-03",
      "text": "美方与韩日共同要求朝鲜以全面、可核查、不可逆方式弃核。",
      "type": "立场",
      "source_id": "S05",
      "quote": "urged the DPRK to eliminate its nuclear program in a complete, verifiable and irreversible manner",
      "applies_to": [
        "I1",
        "I4"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "KP-03",
      "text": "朝方坚持「同步行动」，称不能先拆核设施、不接受「早期核查」。",
      "type": "立场",
      "source_id": "S05",
      "quote": "cannot take the first step of dismantling its nuclear facility nor accept an 'early inspection'",
      "applies_to": [
        "I1",
        "I4"
      ],
      "usable_by": "kp"
    },
    {
      "fact_id": "KR-01",
      "text": "韩方提出三阶段方案：各方表明意愿、朝弃核并获相应措施、全面改善关系。",
      "type": "立场",
      "source_id": "S05",
      "quote": "the ROK delegation proposed to resolve North Korea's nuclear issue by implementing the following three stages",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "kr"
    },
    {
      "fact_id": "KR-02",
      "text": "韩方称弃核将为韩国大规模援助、发展朝鲜经济铺路。",
      "type": "立场",
      "source_id": "S05",
      "quote": "the resolution of the DPRK's nuclear issue would pave the way for the ROK's bold assistance",
      "applies_to": [
        "I3"
      ],
      "usable_by": "kr"
    },
    {
      "fact_id": "KR-03",
      "text": "韩方与美日共同要求朝鲜全面、可核查、不可逆弃核。",
      "type": "立场",
      "source_id": "S05",
      "quote": "urged the DPRK to eliminate its nuclear program in a complete, verifiable and irreversible manner",
      "applies_to": [
        "I1",
        "I4"
      ],
      "usable_by": "kr"
    },
    {
      "fact_id": "JP-01",
      "text": "日方在第四轮提出绑架问题，并准备在六方框架内继续寻求解决。",
      "type": "行动",
      "source_id": "S13",
      "quote": "The Japanese delegation raised the hostage-taking issue during this round of talks",
      "applies_to": [
        "I2"
      ],
      "usable_by": "jp"
    },
    {
      "fact_id": "JP-02",
      "text": "日本外相称，只有在朝鲜以可核查方式弃核后，才可讨论轻水反应堆。",
      "type": "立场",
      "source_id": "S18",
      "quote": "Only after North Korea implements its commitment to abandon all nuclear weapons and existing nuclear programs in a verifiable manner, may we discuss the issue of a light-water reactor",
      "applies_to": [
        "I1",
        "I3"
      ],
      "usable_by": "jp"
    },
    {
      "fact_id": "JP-03",
      "text": "日本与美韩共同要求朝鲜全面、可核查、不可逆弃核。",
      "type": "立场",
      "source_id": "S05",
      "quote": "urged the DPRK to eliminate its nuclear program in a complete, verifiable and irreversible manner",
      "applies_to": [
        "I1",
        "I4"
      ],
      "usable_by": "jp"
    },
    {
      "fact_id": "RU-01",
      "text": "俄方首席谈判代表称，中方提出的共同文件修订稿「各方均可接受」。",
      "type": "引用",
      "source_id": "S16",
      "quote": "The draft common document presented by China 'is acceptable to all parties'",
      "applies_to": [
        "I1",
        "I4"
      ],
      "usable_by": "ru"
    },
    {
      "fact_id": "RU-02",
      "text": "俄方称朝鲜要求和平利用核能的权利，其他方尊重这一权利。",
      "type": "引用",
      "source_id": "S16",
      "quote": "North Korea demands a right to peaceful nuclear power or programs, and other states do respect this right",
      "applies_to": [
        "I1"
      ],
      "usable_by": "ru"
    },
    {
      "fact_id": "RU-03",
      "text": "中俄强调无核化与朝鲜安全关切应同时解决。",
      "type": "立场",
      "source_id": "S05",
      "quote": "The Chinese and the Russian delegations stressed the need for a nuclear-free Korean Peninsula",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": [
        "ru",
        "cn"
      ]
    },
    {
      "fact_id": "RU-04",
      "text": "俄方否认曾提出向朝鲜提供轻水反应堆。",
      "type": "引用",
      "source_id": "S16",
      "quote": "When asked if Russia has shown an interest in providing a light-water reactor to North Korea, Alexeyev said 'I never said this.'",
      "applies_to": [
        "I3"
      ],
      "usable_by": "ru"
    }
  ],
  "timeline": [
    {
      "date": "2003-08-27",
      "event": "第一轮六方会谈在北京开始，六国同意以和平方式解决核问题。",
      "source_id": "S05"
    },
    {
      "date": "2004-02-25",
      "event": "第二轮六方会谈在北京开始。",
      "source_id": "S06"
    },
    {
      "date": "2004-02-28",
      "event": "第二轮会谈结束，各方同意成立工作组。",
      "source_id": "S06"
    },
    {
      "date": "2005-07-26",
      "event": "第四轮六方会谈第一阶段在北京开始。",
      "source_id": "S01"
    },
    {
      "date": "2005-08-07",
      "event": "第四轮第一阶段会议结束。",
      "source_id": "S01"
    },
    {
      "date": "2005-09-13",
      "event": "第四轮第二阶段复会。",
      "source_id": "S01"
    },
    {
      "date": "2005-09-15",
      "event": "美国财政部指控澳门汇业银行协助朝鲜洗钱。",
      "source_id": "S11"
    },
    {
      "date": "2005-09-19",
      "event": "六方在闭幕会一致通过《第四轮六方会谈共同声明》。",
      "source_id": "S15"
    }
  ],
  "events": [
    {
      "event_id": "EV-01",
      "title": "第一轮会谈开幕",
      "date": "2003-08-27",
      "actors": [
        "cn",
        "us",
        "kp",
        "kr",
        "jp",
        "ru"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S05",
      "effects": {
        "cn": {
          "trust": 1
        },
        "us": {
          "trust": 1
        },
        "kp": {
          "trust": 1
        },
        "kr": {
          "trust": 1
        },
        "jp": {
          "trust": 1
        },
        "ru": {
          "trust": 1
        }
      },
      "text": "第一轮六方会谈在北京开幕，六国首次坐到同一张桌前，同意通过对话和平解决半岛核问题，并同意六方会谈继续，具体日期与地点通过外交渠道商定。",
      "flavor": "六方同桌，本身就是进展。",
      "note": null,
      "art": "assets/events/EV-01.jpg"
    },
    {
      "event_id": "EV-02",
      "title": "第二轮谈实质问题",
      "date": "2004-02-25",
      "actors": [
        "cn",
        "us",
        "kp",
        "kr",
        "jp",
        "ru"
      ],
      "issue_ids": [
        "I1",
        "I2",
        "I4"
      ],
      "source_id": "S06",
      "effects": {
        "cn": {
          "image": 1
        },
        "us": {
          "image": 1
        },
        "kp": {
          "image": 1
        },
        "kr": {
          "image": 1
        },
        "jp": {
          "image": 1
        },
        "ru": {
          "image": 1
        }
      },
      "text": "第二轮六方会谈在北京举行，各方首次就实质问题展开讨论，同意以协调一致的步骤处理核问题与相关安全关切，并共同承诺和平共处。",
      "flavor": "从表态走向谈条件。",
      "note": null,
      "art": "assets/events/EV-02.jpg"
    },
    {
      "event_id": "EV-03",
      "title": "工作组机制成立",
      "date": "2004-02-28",
      "actors": [
        "cn",
        "us",
        "kp",
        "kr",
        "jp",
        "ru"
      ],
      "issue_ids": [
        "I4",
        "I5"
      ],
      "source_id": "S06",
      "effects": {
        "cn": {
          "interest": 1
        },
        "us": {
          "interest": 1
        },
        "kp": {
          "interest": 1
        },
        "kr": {
          "interest": 1
        },
        "jp": {
          "interest": 1
        },
        "ru": {
          "interest": 1
        }
      },
      "text": "第二轮会谈结束，各方同意成立工作组，为下一轮全体会议做准备；工作组职权范围通过外交渠道确定，分歧第一次被拆成可谈的条目。",
      "flavor": "工作组，把谈判变成流程。",
      "note": null,
      "art": "assets/events/EV-03.jpg"
    },
    {
      "event_id": "EV-04",
      "title": "第四轮开场",
      "date": "2005-07-26",
      "actors": [
        "cn",
        "us",
        "kp",
        "kr",
        "jp",
        "ru"
      ],
      "issue_ids": [
        "I1",
        "I2",
        "I4"
      ],
      "source_id": "S13",
      "effects": {
        "cn": {
          "image": 2
        },
        "us": {
          "trust": 1
        },
        "kp": {
          "trust": 1
        },
        "kr": {
          "trust": 1
        },
        "jp": {
          "trust": 1
        },
        "ru": {
          "trust": 1
        }
      },
      "text": "第四轮六方会谈第一阶段在北京举行，自 7 月 26 日至 8 月 7 日，历时 13 天；各方围绕一份共同文件磋商，主席国称已看到山顶，但关键措辞仍未落定。",
      "flavor": "十三天，只为一页纸。",
      "note": null,
      "art": "assets/events/EV-04.jpg"
    },
    {
      "event_id": "EV-05",
      "title": "十三天后休会",
      "date": "2005-08-07",
      "actors": [
        "cn",
        "us",
        "kp",
        "kr",
        "jp",
        "ru"
      ],
      "issue_ids": [
        "I1",
        "I4"
      ],
      "source_id": "S13",
      "effects": {
        "cn": {
          "image": 2
        },
        "us": {
          "interest": -1
        },
        "kp": {
          "interest": -1
        },
        "kr": {
          "interest": -1
        },
        "jp": {
          "interest": -1
        },
        "ru": {
          "interest": -1
        }
      },
      "text": "第一阶段会议在 8 月 7 日休会，各方回国请示；主席国宣布第四轮将在 8 月 29 日当周复会，具体日期待商定，共同文件的关键措辞仍未落定。",
      "flavor": "暂停，是为了爬得更高。",
      "note": null,
      "art": "assets/events/EV-05.jpg"
    },
    {
      "event_id": "EV-06",
      "title": "第二阶段复会",
      "date": "2005-09-13",
      "actors": [
        "cn",
        "us",
        "kp",
        "kr",
        "jp",
        "ru"
      ],
      "issue_ids": [
        "I1",
        "I2",
        "I4"
      ],
      "source_id": "S16",
      "effects": {
        "cn": {
          "trust": 1
        },
        "us": {
          "trust": 1
        },
        "kp": {
          "trust": 1
        },
        "kr": {
          "trust": 1
        },
        "jp": {
          "trust": 1
        },
        "ru": {
          "trust": 1
        }
      },
      "text": "第四轮第二阶段在休会五周后复会，各方带着国内授权回到北京；共同文件已写入和平利用核能与轻水反应堆，弃核范围仍待定，主席国在全体会与双边接触间协调。",
      "flavor": "带着授权回来，也带着底线回来。",
      "note": null,
      "art": "assets/events/EV-06.jpg"
    },
    {
      "event_id": "EV-07",
      "title": "汇业银行被指控",
      "date": "2005-09-15",
      "actors": [
        "us",
        "kp",
        "cn"
      ],
      "issue_ids": [
        "I2",
        "I5"
      ],
      "source_id": "S11",
      "effects": {
        "kp": {
          "interest": -2,
          "trust": -3
        },
        "us": {
          "image": -1
        },
        "cn": {
          "image": -1
        }
      },
      "text": "美国财政部副部长 Levey 在报告中指控澳门汇业银行协助朝鲜洗钱，并批评澳门反洗钱措施宽松；报告称该行协助朝鲜处理多起洗钱案件。",
      "flavor": "金融制裁，比发言更伤人。",
      "note": "官方认定文件为 70 FR 55214（05-18660），签署 2005-09-12、生效 2005-09-20；本条按 9-15 新闻报道记日。",
      "art": "assets/events/EV-07.jpg"
    },
    {
      "event_id": "EV-08",
      "title": "修订稿与轻水反应堆",
      "date": "2005-09-16",
      "actors": [
        "cn",
        "us",
        "kp",
        "ru"
      ],
      "issue_ids": [
        "I1",
        "I2",
        "I3"
      ],
      "source_id": "S16",
      "effects": {
        "cn": {
          "image": 2
        },
        "kp": {
          "interest": 1
        },
        "us": {
          "trust": -1
        },
        "ru": {
          "trust": 1
        }
      },
      "text": "中方在团长会上提出共同文件修订稿，要求各方次日下午前答复；俄方称文件已写入和平利用核能与轻水反应堆，且各方可接受；若周六下午仍未通过，将宣布休会。",
      "flavor": "一份草案，卡在一个括号里。",
      "note": null,
      "art": "assets/events/EV-08.jpg"
    }
  ],
  "endings": [
    {
      "ending_id": "E01",
      "title": "朝美密约",
      "type": "coalition",
      "condition": {
        "terminal": [
          "WALK_AWAY"
        ],
        "clauses": {
          "I1": {
            "op": "in",
            "value": [
              "O3",
              "O4"
            ]
          }
        },
        "signatories_min": 2,
        "indices": {},
        "flags": [
          "darkline_used"
        ]
      },
      "summary": "朝美场下达成默契，其他四方被留在门外。",
      "epilogue": "走廊里的接触最终变成一纸双边默契：冻结换安全保证，写得含糊，却足够让双方各自回国交代。闭幕会上没有六方共同声明，其他四方才发现文本之外还有文本。密约没有六方背书，随时可能被下一轮风波撕毁；这一轮以正式会谈终止收场，但朝美之间留下了一条可以续接的暗线。",
      "unlock_hint": "在正式议程之外另开一条通道",
      "rarity": "hidden"
    },
    {
      "ending_id": "E02",
      "title": "五方联合声明",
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
          "I4": {
            "op": "in",
            "value": [
              "O2"
            ]
          }
        },
        "signatories_min": 5,
        "indices": {},
        "flags": []
      },
      "summary": "朝鲜拒签，其余五方发表联合声明。",
      "epilogue": "五国在闭幕会上签署联合声明，重申半岛无核化与分阶段落实；朝鲜代表团没有在文本上签字，但也没有退出会场。声明留下了「欢迎朝方在下一轮加入」的空行，主席国把这句话读了两遍。对五国来说，这是一次止损；对朝方来说，这是一次没有输的缺席。",
      "unlock_hint": "五方签字、朝方缺席",
      "rarity": "common"
    },
    {
      "ending_id": "E03",
      "title": "完整共同声明",
      "type": "full",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "in",
            "value": [
              "O1",
              "O2"
            ]
          },
          "I2": {
            "op": "in",
            "value": [
              "O1",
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
          "I3": {
            "op": ">=",
            "value": 40
          }
        },
        "signatories_min": 6,
        "indices": {},
        "flags": []
      },
      "summary": "六方签署共同声明，弃核与援助同时落笔。",
      "epilogue": "六国代表依次在共同声明上签字：朝鲜承诺放弃一切核武器与现有核计划，美国申明无意攻击或入侵，各方承诺能源援助与关系正常化，并同意按「承诺对承诺、行动对行动」分阶段落实。主席国宣布结果时，会场安静了几秒，随后才是掌声。文本只是开始，但九·一九这一天，六方第一次把同一个目标写进了同一张纸。",
      "unlock_hint": "六方全签、条款达标",
      "rarity": "rare"
    },
    {
      "ending_id": "E04",
      "title": "人道突破",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
            "op": "in",
            "value": [
              "O3"
            ]
          },
          "I3": {
            "op": ">=",
            "value": 20
          }
        },
        "signatories_min": 6,
        "indices": {},
        "flags": []
      },
      "summary": "有限援助换冻结，人道通道先开。",
      "epilogue": "共同声明没有成形，但六方接受了一份更小的安排：朝方冻结核计划，各方提供 20 万吨重油与粮食援助，核查由六方联合小组承担。文本很短，只够写清「冻结换援助」四个字，却让停摆的会谈重新有了可执行的下一步。主席国把它称为「人道突破」，朝方称之为「第一阶段」。",
      "unlock_hint": "冻结换 20 万吨援助",
      "rarity": "common"
    },
    {
      "ending_id": "E05",
      "title": "框架协议",
      "type": "framework",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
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
          "I3": {
            "op": "<=",
            "value": 10
          }
        },
        "signatories_min": 6,
        "indices": {},
        "flags": []
      },
      "summary": "只就原则达成一致，时间表留待下一轮。",
      "epilogue": "六方通过一份原则声明：确认半岛无核化目标，确认分阶段、同步并进，确认下一轮继续谈。声明没有时间表，也没有核查条款，朝方把它读成「可以先不动」，美方把它读成「至少没崩」。主席国在闭幕词里用了「框架」这个词，而不是「协议」。",
      "unlock_hint": "只签原则、不写时间表",
      "rarity": "common"
    },
    {
      "ending_id": "E06",
      "title": "僵局",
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
      "summary": "连续两轮无进展，主席国宣布休会。",
      "epilogue": "文本停在原地。各方把同一段话读了三遍，谁也没有新的授权。主席国宣布本轮休会，没有共同声明，也没有下一轮日期；制裁继续，援助冻结，六方机制进入最长的一次休眠。主席国在会后只说了一句：机制不会消失，但下一轮要等各方都愿意重新付出来谈。",
      "unlock_hint": "连续两轮无进展",
      "rarity": "common"
    },
    {
      "ending_id": "E07",
      "title": "轮次用尽",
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
      "summary": "轮次用尽，六方未达成任何文本。",
      "epilogue": "第八轮结束，时钟走到零。六方没有签署任何文件，也没有宣布破裂；主席国只用一句「会谈将在适当时候继续」收尾。对在场的人来说，这不是结束，也不是开始，而是一次被时间打断的谈判。记者们在门外等了很久，只拍到代表们低头离场的背影。",
      "unlock_hint": "打满轮次仍未成交",
      "rarity": "common"
    },
    {
      "ending_id": "E08",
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
      "summary": "五项条款全部未形成新约定，六方确认维持现状。",
      "epilogue": "五项条款逐项表决，没有一项达到通过门槛。六方仍在共同声明上签了字，但文本里除了「确认现状、下轮再谈」之外没有新的承诺：弃核范围、安全保障、能源援助、核查安排、退出机制全部照旧。主席国把这一轮称为「没有倒退的一轮」——没有人拿到想要的东西，也没有人被迫接受不想要的东西。散会时没有人鼓掌，但也没有人离场。",
      "unlock_hint": "五项条款全部未通过、仍完成签署",
      "rarity": "common"
    },
    {
      "ending_id": "E09",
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
      "epilogue": "表决一项一项走完，有的条款写进了新文本，有的停在原样。最终声明因此既不是完整协议，也不是一纸空文：拿到新约定的议题被写进正文，没谈成的议题被明确标注「维持现状、下轮续议」。各方在签字前都翻到了自己最在意的那一条——有人满意，有人只是能接受。主席国说，这就是多边谈判的常态：不指望一次谈成全部，但要让每一步都能被签下来。",
      "unlock_hint": "部分条款通过、其余维持现状并完成签署",
      "rarity": "common"
    }
  ],
  "coach_notes": [
    {
      "issue_id": "I1",
      "leverage": "美方要 CVID、朝方要安全保证，两边都把「顺序」当命门；主席国掌握议程顺序，这是中国最便宜的杠杆。",
      "common_mistake": "首轮就把 O1 全面弃核写进主席草案，朝鲜直接退场，后面连 O3 都谈不回来。",
      "specific_advice": "第 1 轮 motion 把议程锁成「弃核与安全保证同步」；第 2 轮 phased 把 I1 从 O5 推到 O3、I2 从 O5 推到 O2；第 3 轮 exchange 把 I1 从 O3 换到 O2，对价是 I3 的 30 万吨/年。",
      "if_rejected": "朝鲜拒绝 O2 时，退回 O3 + I2 的 O2 单独成文，把 O2 留到第五轮；不要加援助换 O2。",
      "red_flag": "朝鲜开始要求「先给轻水反应堆再谈冻结」，且拒绝工作组会期，说明它在拖时间，立即收束本轮文本。",
      "apply_hint": {
        "card_id": "performance_node",
        "clause": "弃核范围与时限",
        "from": "O5",
        "to": "O3",
        "why": "先把弃核写成阶段节点，避免一步到位",
        "cost": {
          "ap": 1,
          "concession": "I2 到 O2"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "弃核范围与时限",
          "to": "O2"
        },
        "expected": "形成分阶段路线图，不自动提交"
      }
    },
    {
      "issue_id": "I1",
      "leverage": "中国红线只排除 O4/O5（永久拥核/核计划继续），O3 是可接受的下限；把 O3 明确成「停」而不是「弃」，朝方才敢接。",
      "common_mistake": "把 O3 说成「临时冻结」，朝鲜担心被无限期锁死，反而不签。",
      "specific_advice": "第 1 轮 fact 引 S01「abandoning all nuclear weapons and existing nuclear programs」，把 O1 定义为最终目标；第 2 轮 concede 用 O3 换朝方接受 I4 的 O2 联合核查。",
      "if_rejected": "美方坚持先写 O1 时间表时，用 conditional：O1 作为「最终目标」写进序言，时间表留空。",
      "red_flag": "美方逐条引用 CVID 定义、拒绝把「同步」写进文本，说明本轮不准备给对价。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "弃核范围与时限",
        "from": "O5",
        "to": "O3",
        "why": "以冻结换联合核查",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O2"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "弃核范围与时限",
          "to": "O2"
        },
        "expected": "把 O1 留作最终目标"
      }
    },
    {
      "issue_id": "I1",
      "leverage": "I1 单独谈一定僵；把它和 I3 能源、I4 核查打包，朝方才有「一揽子」的台阶。",
      "common_mistake": "先谈 I1 再谈援助，朝方认为先弃核后拿钱，直接拒绝。",
      "specific_advice": "第 2 轮 bundle 把 I1 的 O3、I3 的 40 万吨/年、I4 的 O2 绑成同一段；第 3 轮 package 整体提交，O1 只写目标不写时限。",
      "if_rejected": "打包被拒时拆成两段：先签 I3 + I4，I1 留原则；不要拆掉 I4。",
      "red_flag": "任何一方要求把 I1 从打包文本中单列，都是准备推翻整包的信号。",
      "apply_hint": {
        "card_id": "issue_bundle",
        "clause": "弃核范围与时限",
        "from": "O5",
        "to": "O3",
        "why": "三议题打包提交",
        "cost": {
          "ap": 1,
          "concession": "I3 到 40 万吨/年"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "弃核范围与时限",
          "to": "O1"
        },
        "expected": "一次提交打包文本"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "朝方要的是「美国不再威胁」的可验证承诺，形式本身可以谈；中国可以用 O2 多边框架把美国的双边承诺多边化。",
      "common_mistake": "直接替美朝起草 O3 和平协定，美国认为中国越位，反而退出。",
      "specific_advice": "第 1 轮 probe 问清美方「书面保证」是否包含不使用核武；第 2 轮 mediation 请俄方共同提出 I2 的 O2 多边框架，把 O1 装进 I2 的 O2 第一条。",
      "if_rejected": "美方拒绝 O2 时，退回 O1 + I4 的 O2，把多边框架写成「未来议程」。",
      "red_flag": "美方说「安全保证不能与弃核挂钩」，等于拒绝同步，别再加码。",
      "apply_hint": {
        "card_id": "mediation",
        "clause": "安全保障形式",
        "from": "O5",
        "to": "O2",
        "why": "借俄方共同提出多边框架",
        "cost": {
          "ap": 1,
          "concession": "-"
        },
        "fallback": {
          "card_id": "public_commitment",
          "clause": "安全保障形式",
          "to": "O1"
        },
        "expected": "把安全保证写成多边条款"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "朝方真正怕的是政权更替，不是缺一纸保证；中国能做的是把「不颠覆」写进程序性条款。",
      "common_mistake": "只给经济援助、不给安全表述，朝方认为中国在替美国压价。",
      "specific_advice": "第 1 轮 clarify 公开重申中国反对改变朝政权；第 2 轮 conditional 支持 I2 的 O2，条件是美方书面确认不对朝使用武力。",
      "if_rejected": "朝方仍拒 O2 时，改走 O1 + I5 的 O3（有条件重返），先保住会谈。",
      "red_flag": "朝方把「和平协定」与「弃核」完全脱钩，说明它只要安全、不准备让步。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "安全保障形式",
        "from": "O5",
        "to": "O2",
        "why": "以公开表态换美方书面确认",
        "cost": {
          "ap": 1,
          "concession": "-"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "安全保障形式",
          "to": "O1"
        },
        "expected": "先拿到不使用武力的书面确认"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "韩日都怕被美朝双边交易甩开；中国可以用「六方背书」把他们拉进担保结构。",
      "common_mistake": "让美朝先谈成 O3，再通知韩日，韩日会联手反对。",
      "specific_advice": "第 2 轮 joint 拉韩日共同署名 I2 的 O2 框架；第 3 轮 pledge 由六方公开承诺尊重结果。",
      "if_rejected": "韩日拒绝署名时，降为 O1 书面保证 + 六方会议记录。",
      "red_flag": "日本把绑架问题设为签署前提，说明它准备投否决票。",
      "apply_hint": {
        "card_id": "public_commitment",
        "clause": "安全保障形式",
        "from": "O5",
        "to": "O2",
        "why": "韩日联署降低美方单边成本",
        "cost": {
          "ap": 1,
          "concession": "-"
        },
        "fallback": {
          "card_id": "public_commitment",
          "clause": "安全保障形式",
          "to": "O1"
        },
        "expected": "形成六方共同承诺"
      }
    },
    {
      "issue_id": "I3",
      "leverage": "重油是朝方最直接的对价；0→40 万吨/年足以换 O3 冻结，60 万吨才换 O2。",
      "common_mistake": "首轮就承诺 100 万吨，后面没有加价空间，朝方还会要更多。",
      "specific_advice": "第 1 轮 aid 报 20 万吨/年；第 2 轮 exchange 加到 40 万吨换 I1 的 O3；第 3 轮 bundle 再加到 60 万吨换 O2。",
      "if_rejected": "朝方嫌少时，改分阶段：先 20 万吨 + 50 万吨电力设备，不直接加现金。",
      "red_flag": "朝方把援助与「弃核第一步」脱钩、要求先付钱，说明它不准备履约。",
      "apply_hint": {
        "card_id": "anchor_offer",
        "clause": "能源与经济援助",
        "from": 0,
        "to": 20,
        "why": "先报低锚点，留加价空间",
        "cost": {
          "ap": 1,
          "concession": "I1 到 O4"
        },
        "fallback": {
          "card_id": "anchor_offer",
          "clause": "能源与经济援助",
          "to": 40
        },
        "expected": "建立援助基线"
      }
    },
    {
      "issue_id": "I3",
      "leverage": "中国不必独自出钱；韩日美都有出资能力，中国出「组织权」比出「钱」更划算。",
      "common_mistake": "中国大包大揽，最后钱出了、话语权没拿到。",
      "specific_advice": "第 1 轮 motion 设 I3 的「能源援助工作组」，由中方任主席；第 2 轮 joint 让韩日美按 4:3:3 分担。",
      "if_rejected": "日美拒绝分担时，改为中韩 6:4，把美国排除在执行机制外。",
      "red_flag": "美国只愿意「研究」援助、不肯写数字，说明它在拖。"
    },
    {
      "issue_id": "I3",
      "leverage": "援助必须与 I4 核查绑定，否则朝方拿钱不冻核。",
      "common_mistake": "先给油、后谈核查，钱一到手朝方就翻脸。",
      "specific_advice": "第 2 轮 conditional 把 40 万吨与 I4 的 O2 绑定：每批援助对应一次联合核查；第 3 轮 phased 分三批交付。",
      "if_rejected": "朝方拒绝绑定核查时，降到 20 万吨 + 粮食，不签长期承诺。",
      "red_flag": "朝方要求「援助不设条件」，这是拿钱不办事的信号。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "能源与经济援助",
        "from": 0,
        "to": 40,
        "why": "援助与联合核查绑定",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O2"
        },
        "fallback": {
          "card_id": "anchor_offer",
          "clause": "能源与经济援助",
          "to": 20
        },
        "expected": "每批援助对应一次核查"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "中国要 O3 行动对行动（弱核查），美日要 O1 IAEA；O2 六方联合核查是中间地带，也是中国能接受的。",
      "common_mistake": "直接接受 IAEA 主导，朝方认为这是投降条款，退出。",
      "specific_advice": "第 1 轮 probe 问清 IAEA 的授权范围；第 2 轮 mediation 提 I4 的 O2 六方联合核查，中方任协调方；第 3 轮 concede 让到 I4 的 O2 + IAEA 观察员。",
      "if_rejected": "美日坚持 O1 时，用 conditional：O1 只用于「申报核实」，不用于「随时突查」。",
      "red_flag": "美方要求「随时、随地」核查，等于要朝方交出主权，本轮谈不成。",
      "apply_hint": {
        "card_id": "mediation",
        "clause": "核查与履约",
        "from": "O4",
        "to": "O2",
        "why": "中方做协调方换核查主体",
        "cost": {
          "ap": 1,
          "concession": "-"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "核查与履约",
          "to": "O1"
        },
        "expected": "把核查写成六方联合"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "「行动对行动」是朝方底线，也是中国写进声明的原话；用 S01 的措辞压美方接受分阶段。",
      "common_mistake": "要求朝方先申报、再给援助，朝方拒绝「先行动」。",
      "specific_advice": "第 2 轮 fact 引 S01「commitment for commitment, action for action」；第 3 轮 phased 把 I4 的申报、核查、援助排成三轮同步表。",
      "if_rejected": "美方拒绝同步时，改 O3 行动对行动，不写具体时限。",
      "red_flag": "美方要求「先弃核再谈核查」，说明它只要结果、不给对价。",
      "apply_hint": {
        "card_id": "performance_node",
        "clause": "核查与履约",
        "from": "O4",
        "to": "O3",
        "why": "行动对行动，排三轮同步表",
        "cost": {
          "ap": 1,
          "concession": "-"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "核查与履约",
          "to": "O2"
        },
        "expected": "把申报核查援助排成同步表"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "中国需要的是「可恢复」机制，不是自动制裁；把违约处理写成「六方磋商」而非「自动恢复制裁」。",
      "common_mistake": "写自动恢复制裁，朝方认为这是套在脖子上的绳子。",
      "specific_advice": "第 2 轮 motion 设 I4 的「履约审议会」，违约先磋商 30 天；第 3 轮 joint 由六方共同担保。",
      "if_rejected": "美方坚持自动制裁时，退到「主席国裁定 + 六方复议」。",
      "red_flag": "任何一方要求把「自动恢复制裁」写成唯一选项，谈判会破裂。",
      "apply_hint": {
        "card_id": "public_commitment",
        "clause": "核查与履约",
        "from": "O4",
        "to": "O2",
        "why": "设履约审议会替代自动制裁",
        "cost": {
          "ap": 1,
          "concession": "-"
        },
        "fallback": {
          "card_id": "mediation",
          "clause": "核查与履约",
          "to": "O3"
        },
        "expected": "违约先磋商 30 天"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "朝方 2003 年曾退出 NPT；给它一个「暂停而非退出」的台阶，比惩罚条款更能留住它。",
      "common_mistake": "写「退出即制裁」，朝方干脆先退出再谈。",
      "specific_advice": "第 1 轮 motion 把 I5 的 O1 自愿退出改为 O2 暂停；第 2 轮 conditional 暂停期内保留观察员地位。",
      "if_rejected": "朝方坚持 O1 时，写「退出需提前 90 天通知」，不写惩罚。",
      "red_flag": "朝方提前讨论退出程序，说明它在准备掀桌。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "退出与重返",
        "from": "O5",
        "to": "O2",
        "why": "把自愿退出改为暂停",
        "cost": {
          "ap": 1,
          "concession": "-"
        },
        "fallback": {
          "card_id": "performance_node",
          "clause": "退出与重返",
          "to": "O3"
        },
        "expected": "退出前先走暂停程序"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "重返条件是朝方最在意的「不丢面子」；写成「满足条件自动重返」而不是「申请获准」。",
      "common_mistake": "要求朝方「申请并获六方同意」，等于让它认错。",
      "specific_advice": "第 2 轮 phased 把 I5 的 O3 有条件重返拆成三步：冻核→核查→自动复会；第 3 轮 pledge 六方承诺不附加新条件。",
      "if_rejected": "朝方不接受自动重返时，改为「主席国邀请 + 六方默许」。",
      "red_flag": "美方要求重返需「重新审查」，说明它想留一个随时翻脸的借口。",
      "apply_hint": {
        "card_id": "performance_node",
        "clause": "退出与重返",
        "from": "O5",
        "to": "O3",
        "why": "重返拆成冻核核查复会三步",
        "cost": {
          "ap": 1,
          "concession": "-"
        },
        "fallback": {
          "card_id": "public_commitment",
          "clause": "退出与重返",
          "to": "O2"
        },
        "expected": "自动复会机制"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "退出条款是 I1 的安全阀：朝方敢签 O2，是因为知道谈崩还能回到 O3。",
      "common_mistake": "把退出条款写死，朝方不敢签 O2。",
      "specific_advice": "第 3 轮 bundle 把 I5 的 O3 与 I1 的 O2 绑定：朝方履约则重返自动生效，违约则回到 O3。",
      "if_rejected": "朝方仍拒 O2 时，保留 O3 + I5 的 O2 暂停，把 O2 留到下一轮。",
      "red_flag": "朝方要求「退出后不受任何制裁」，说明它只想要保险、不想要协议。",
      "apply_hint": {
        "card_id": "issue_bundle",
        "clause": "退出与重返",
        "from": "O5",
        "to": "O3",
        "why": "重返与弃核绑定",
        "cost": {
          "ap": 1,
          "concession": "I1 到 O2"
        },
        "fallback": {
          "card_id": "final_offer",
          "clause": "退出与重返",
          "to": "O2"
        },
        "expected": "履约即重返，违约回 O3"
      }
    }
  ]
};
