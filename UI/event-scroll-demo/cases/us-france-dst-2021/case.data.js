/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */
(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})["us-france-dst-2021"] = {
  "meta": {
    "case_id": "us-france-dst-2021",
    "title": "2019·美法数字服务税争端：301 报复与征税权",
    "type": "historical",
    "case_type_label": "史料局·双边",
    "timeframe": "2019-07 至 2023-10",
    "decision_point": "2021-10-21 美法 DST 过渡协议前夜",
    "max_rounds": 16,
    "historical": {
      "ending_id": "E03",
      "terminal_type": "PARTIAL_AGREEMENT",
      "clause_values": {
        "DST 税率与门槛": "O1",
        "追溯期": "O1",
        "市场国征税权": "O3",
        "301 报复关税": "O4",
        "过渡期与多边衔接": "O3"
      },
      "passed_clauses": [
        "301 报复关税",
        "过渡期与多边衔接"
      ],
      "signatories": [
        "us",
        "fr"
      ]
    },
    "relationships_initial": {
      "us": {
        "fr": 60
      },
      "fr": {
        "us": 55
      }
    },
    "seats": [
      {
        "party_id": "us",
        "label": "美国（USTR/财政部）",
        "player_selectable": true
      },
      {
        "party_id": "fr",
        "label": "法国（财政部/数字事务部）",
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
        "round": 2,
        "label": "先撤税还是先撤关税",
        "options": [
          "先撤税",
          "先撤关税",
          "同步"
        ]
      },
      {
        "round": 4,
        "label": "是否接受 OECD 多边框架",
        "options": [
          "接受",
          "拒绝",
          "有条件"
        ]
      },
      {
        "round": 6,
        "label": "过渡期长度",
        "options": [
          "立即",
          "1 年",
          "到 2025"
        ]
      }
    ],
    "briefing_source_ids": [
      "S01",
      "S04",
      "S06",
      "S07"
    ]
  },
  "background": "2019年，法国通过数字服务税，对全球营收超过7.5亿欧元、法国营收超过2500万欧元的数字企业征收3%的税，并追溯至2019年初。美国认为该税歧视美国平台企业，依据301条款发起调查，2019年12月认定其不合理并提出最高100%关税清单；2020年7月改为25%并暂缓180天，2021年1月无限期暂停。2021年，OECD推动双支柱方案，美国与法、英、意、西、奥五国就DST过渡安排谈判；本局从2021年10月21日协议签署前夜开始，双方要在税率、追溯、征税权、关税与过渡期五处找到交换。到这一刻，法国仍在征收DST，美国把关税悬在半空，企业要同时面对两套规则；这份协议只是把争端延期，而不是解决。",
  "assumptions": [
    {
      "assumption_id": "A1",
      "text": "本局假定美法双方在2021年10月仍愿意谈一份过渡协议。",
      "reason": "史实上双方在10月21日达成过渡安排；本局保留谈崩可能。",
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
      "text": "法国把征税权看得比短期税收收入更重。",
      "reason": "公开材料显示法国坚持市场国征税权；权重为教学假设。",
      "affects": [
        "I1",
        "I3"
      ]
    },
    {
      "assumption_id": "A3",
      "text": "meta.relationships_initial 为按 2021 年 10 月过渡协议前夜史实关系设定的教学估值：同盟基本面仍在且 OECD 双支柱方案已达成（10/8），故处一般区间上沿；但 2019 年 301 关税威胁（葡萄酒、奢侈品）的记忆未消，法国作为被单独针对一方值略低。",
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
      "party_id": "us",
      "name": "美国（USTR/财政部）",
      "role_label": "对方",
      "public": {
        "institution": "美国贸易代表办公室/财政部",
        "position": "反对单边数字服务税，认定其歧视美国平台企业；以301关税为杠杆，要求法国先承诺撤税或仅覆盖超大型平台，再谈暂停或取消关税；主张把征税权问题交回OECD支柱一，不接受按销售额分配成为先例，同时要面对国会两党的强硬压力，撤税与撤关税的顺序是它的核心条件。",
        "position_highlights": [
          "反对单边数字服务税，认定其歧视美国平台企业",
          "以301关税为杠杆",
          "主张把征税权问题交回OECD支柱一",
          "撤税与撤关税的顺序是它的核心条件"
        ],
        "style": "先设标准再谈细节，以关税为杠杆换法国撤税。",
        "public_constraints": [
          "国会两党对DST强硬",
          "保护平台企业",
          "不愿开单边征税先例"
        ],
        "key_quotes": [
          {
            "text": "301 investigation into France's digital services tax",
            "source_id": "S03"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue_id": "I1",
            "target": "O4",
            "weight": 0.3,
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
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I4",
            "target": "O4",
            "weight": 0.2,
            "direction": "ranked"
          },
          {
            "issue_id": "I5",
            "target": "O2",
            "weight": 0.1,
            "direction": "ranked"
          }
        ],
        "redlines": [
          {
            "issue_id": "I1",
            "op": "in",
            "value": [
              "O3",
              "O4"
            ],
            "hard": true,
            "reason": "不接受维持3%的单边税"
          },
          {
            "issue_id": "I3",
            "op": "in",
            "value": [
              "O1",
              "O2"
            ],
            "hard": true,
            "reason": "不接受按销售额分配征税权"
          }
        ],
        "batna": {
          "utility": 42,
          "description": "对法国商品加征301关税，DST继续。",
          "basis": "USTR已准备报复清单。"
        },
        "hidden_task": "用关税暂停换取法国撤税，同时把问题推回OECD。",
        "priority_ranking": [
          "I1",
          "I3",
          "I4",
          "I2",
          "I5"
        ],
        "win_condition": "法国承诺撤税或降至仅覆盖超大型平台，美国暂停关税。"
      }
    },
    {
      "party_id": "fr",
      "name": "法国（财政部/数字事务部）",
      "role_label": "我方",
      "public": {
        "institution": "法国经济与财政部/数字事务部",
        "position": "维护数字服务税与市场国征税权，认为单边关税威胁不可接受；主张把DST并入OECD支柱一，在支柱一生效后再调整税率与追溯安排；拒绝在缺乏多边保障时先行撤税，也拒绝被国内舆论视为对美屈服，并强调欧盟内部需要协调立场，把「同步」写进文本生效条款是底线。",
        "position_highlights": [
          "维护数字服务税与市场国征税权",
          "认为单边关税威胁不可接受",
          "主张把DST并入OECD支柱一",
          "拒绝在缺乏多边保障时先行撤税"
        ],
        "style": "以主权与欧洲立场定框，用多边方案换撤税。",
        "public_constraints": [
          "国内财政与主权压力",
          "欧盟协调",
          "不愿被视为对美屈服"
        ],
        "key_quotes": [
          {
            "text": "taxe sur les services numériques",
            "source_id": "S01"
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
            "target": "O3",
            "weight": 0.25,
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
            "reason": "不接受完全取消DST"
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
            "reason": "必须保留市场国征税权"
          }
        ],
        "batna": {
          "utility": 45,
          "description": "维持DST并承受美国关税，等待OECD。",
          "basis": "法国公开表示不撤税。"
        },
        "hidden_task": "把DST并入OECD支柱一，避免单方面撤税。",
        "priority_ranking": [
          "I3",
          "I1",
          "I5",
          "I4",
          "I2"
        ],
        "win_condition": "保住市场国征税权，DST 只在多边方案落地后调整。"
      }
    }
  ],
  "issues": [
    {
      "issue_id": "I1",
      "name": "DST 税率与门槛",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "维持 3%",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "降至 2%",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "仅对超大型平台",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "取消 DST",
          "order": 4
        }
      ],
      "initial": "O1",
      "description": "法国 2019 年法律设 3% 税率与营收门槛（全球 7.5 亿欧元、法国 2500 万欧元），美国要求取消或大幅缩小适用范围；争议在于税率降档与「仅对超大型平台」的界定。"
    },
    {
      "issue_id": "I2",
      "name": "追溯期",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "追溯至 2019",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "不追溯",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "部分追溯",
          "order": 3
        }
      ],
      "initial": "O1",
      "description": "法国 DST 自 2019 年追溯征收，美国企业要求不追溯；争议在于追溯的法律依据、已缴税款是否退还、企业能否申请退税、追溯期能否按年度拆分，以及欧盟内部如何协调。"
    },
    {
      "issue_id": "I3",
      "name": "市场国征税权",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "仅来源地征税",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "有限市场国征税",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "按销售额分配",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "全球公式分配",
          "order": 4
        }
      ],
      "initial": "O3",
      "description": "OECD 支柱一的核心：把部分征税权分配给市场国；美国担心歧视美国企业。争议在于按销售额分配还是按剩余利润分配、是否写入非歧视条款，以及金额 A 的门槛怎么定。"
    },
    {
      "issue_id": "I4",
      "name": "301 报复关税",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "立即加征",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "暂停 1 年",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "取消",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "与 OECD 挂钩",
          "order": 4
        }
      ],
      "initial": "O2",
      "description": "USTR 已准备对法国商品加征关税（葡萄酒、奢侈品等），法国要求取消；争议在于先撤税还是先撤关税、报复清单能否收窄、清单如何分档，以及关税与 OECD 进度如何挂钩。"
    },
    {
      "issue_id": "I5",
      "name": "过渡期与多边衔接",
      "type": "enumerated",
      "unit": "",
      "options": [
        {
          "option_id": "O1",
          "label": "立即撤 DST",
          "order": 1
        },
        {
          "option_id": "O2",
          "label": "过渡至 2025",
          "order": 2
        },
        {
          "option_id": "O3",
          "label": "与支柱一同步",
          "order": 3
        },
        {
          "option_id": "O4",
          "label": "无过渡",
          "order": 4
        }
      ],
      "initial": "O3",
      "description": "双方如何从单边 DST 过渡到 OECD 支柱一：法国要「与支柱一同步」，美国要明确的撤税时间表；争议在于过渡期长度、到期未落地时的回退安排，以及谁先动第一步。"
    }
  ],
  "sources": [
    {
      "source_id": "S01",
      "name": "法国 DST 法条（参议院通过文本，Art. 299）",
      "issuer": "Sénat",
      "doc_no": "LOI n° 2019-759（参议院文本 tas18-101）",
      "url": "https://www.senat.fr/leg/tas18-101.html",
      "published_at": "2019-07-24",
      "confidence": "A",
      "quote": "Il est institué, pour les années 2019 à 2021, une taxe due à raison des sommes encaissées",
      "locator": "Article 1er，Art. 299 I",
      "status": "verified"
    },
    {
      "source_id": "S02",
      "name": "法国财政部 DST 说明",
      "issuer": "DGFiP",
      "doc_no": "",
      "url": "https://www.impots.gouv.fr/actualite/presentation-de-la-taxe-sur-les-services-fournis-par-les-grandes-entreprises-du-secteur",
      "published_at": "2019",
      "confidence": "A",
      "quote": "La taxe est calculée en appliquant un taux de 3 % sur le montant des sommes perçues",
      "locator": "全文",
      "status": "verified"
    },
    {
      "source_id": "S03",
      "name": "Initiation of a Section 301 Investigation of France's Digital Services Tax",
      "issuer": "USTR/Federal Register",
      "doc_no": "",
      "url": "https://www.federalregister.gov/documents/2019/07/16/2019-15081/initiation-of-a-section-301-investigation-of-frances-digital-services-tax",
      "published_at": "2019-07-10",
      "confidence": "A",
      "quote": "Section 301 investigation",
      "locator": "待补",
      "status": "verified"
    },
    {
      "source_id": "S04",
      "name": "USTR 修改 301 措施：无限期暂停对法关税",
      "issuer": "USTR/Federal Register",
      "doc_no": "2021-00425",
      "url": "https://www.federalregister.gov/documents/full_text/xml/2021/01/12/2021-00425.xml",
      "published_at": "2021-01-12",
      "confidence": "A",
      "quote": "suspending, until further notice, the additional duties on products of France",
      "locator": "SUMMARY",
      "status": "verified"
    },
    {
      "source_id": "S11",
      "name": "USTR 对法国 DST 的 301 认定与拟议行动（84 FR 66956）",
      "issuer": "USTR/Federal Register",
      "doc_no": "2019-26325",
      "url": "https://www.govinfo.gov/content/pkg/FR-2019-12-06/html/2019-26325.htm",
      "published_at": "2019-12-06",
      "confidence": "A",
      "quote": "France's Digital Services Tax is unreasonable or discriminatory",
      "locator": "SUMMARY",
      "status": "verified"
    },
    {
      "source_id": "S05",
      "name": "USTR 终止对法 DST 报复",
      "issuer": "USTR/Federal Register",
      "doc_no": "2021-25199",
      "url": "https://www.federalregister.gov/documents/2021/11/18/2021-25199/termination-of-actions-in-the-section-301-digital-services-tax-investigations-of-austria-france",
      "published_at": "2021-11-18",
      "confidence": "A",
      "quote": "USTR will monitor implementation of the removal of these countries' DSTs",
      "locator": "全文",
      "status": "verified"
    },
    {
      "source_id": "S06",
      "name": "USTR 欢迎五国 DST 协议",
      "issuer": "USTR",
      "doc_no": "",
      "url": "https://ustr.gov/about-us/policy-offices/press-office/press-releases/2021/october/ustr-welcomes-agreement-austria-france-italy-spain-and-united-kingdom-digital-services-taxes",
      "published_at": "2021-10-21",
      "confidence": "A",
      "quote": "terminate the currently-suspended additional duties on goods of Austria, France",
      "locator": "全文",
      "status": "verified"
    },
    {
      "source_id": "S07",
      "name": "G20/OECD 包容性框架就“双支柱”方案达成共识（国家税务总局转载）",
      "issuer": "国家税务总局（转载 G20/OECD 声明）",
      "doc_no": "",
      "url": "https://www.chinatax.gov.cn/chinatax/n810219/n810724/c5169582/content.html",
      "published_at": "2021-10-09",
      "confidence": "A",
      "quote": "136个辖区就国际税收制度重大改革达成共识",
      "locator": "正文第 1 段",
      "status": "verified"
    },
    {
      "source_id": "S08",
      "name": "OECD 支柱一金额 A 多边公约",
      "issuer": "OECD",
      "doc_no": "",
      "url": "https://www.oecd.org/content/dam/oecd/en/topics/policy-issues/cross-border-and-international-tax/multilateral-convention-to-implement-amount-a-of-pillar-one.pdf",
      "published_at": "2023-10-11",
      "confidence": "A",
      "quote": "THE MULTILATERAL CONVENTION TO IMPLEMENT AMOUNT A OF PILLAR ONE",
      "locator": "封面标题（第 1 页；PDF 共 212 页）",
      "status": "verified"
    },
    {
      "source_id": "S09",
      "name": "美英法意西关于支柱一的过渡声明",
      "issuer": "UK Government",
      "doc_no": "",
      "url": "https://www.gov.uk/government/news/statement-on-transition-to-new-pillar-1-international-tax-rules",
      "published_at": "2021-10-21",
      "confidence": "A",
      "quote": "Austria, France, Italy, Spain and the United States have today announced the terms of an agreement",
      "locator": "正文第 3 段",
      "status": "verified"
    },
    {
      "source_id": "S10",
      "name": "法国参议院 DST 立法档案",
      "issuer": "Sénat",
      "doc_no": "",
      "url": "https://www.senat.fr/dossier-legislatif/pjl18-452.html",
      "published_at": "2019",
      "confidence": "B",
      "quote": "Création d'une taxe sur les services numériques",
      "locator": "全文",
      "status": "verified"
    }
  ],
  "facts": [
    {
      "fact_id": "FR-01",
      "text": "法国2019年7月24日法律设立3%数字服务税，全球营收7.5亿欧元、法国营收2500万欧元以上适用。",
      "type": "行动",
      "source_id": "S01",
      "quote": "Le montant de la taxe est calculé en appliquant à l’assiette définie au I du présent article un taux de 3 %.",
      "applies_to": [
        "I1",
        "I2"
      ],
      "usable_by": "fr"
    },
    {
      "fact_id": "US-01",
      "text": "美国于2019年7月对法国DST发起301调查，并准备对法国商品加征关税。",
      "type": "行动",
      "source_id": "S03",
      "quote": "Section 301 investigation",
      "applies_to": [
        "I4"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "US-02",
      "text": "USTR 2019 年 12 月认定法国 DST 歧视，提议对 63 个税号加征最高 100% 关税。",
      "type": "行动",
      "source_id": "S11",
      "quote": "France's Digital Services Tax is unreasonable or discriminatory and burdens or restricts U.S. commerce.",
      "applies_to": [
        "I1",
        "I4"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "US-04",
      "text": "2021 年 1 月 12 日 USTR 公告：原定 1 月 6 日生效的 25% 对法 301 关税无限期暂停。",
      "type": "行动",
      "source_id": "S04",
      "quote": "suspending, until further notice, the additional duties on products of France",
      "applies_to": [
        "I4"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "ALL-01",
      "text": "OECD2021年10月8日声明提出双支柱方案，包括15%全球最低税与市场国征税权。",
      "type": "立场",
      "source_id": "S07",
      "quote": "支柱二全球最低税税率为15%",
      "applies_to": [
        "I3",
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "ALL-02",
      "text": "2021年10月21日，美国与法国等五国就DST过渡安排达成协议。",
      "type": "行动",
      "source_id": "S06",
      "quote": "the United States will terminate the currently-suspended additional duties on goods of Austria, France, Italy, Spain, and the United Kingdom",
      "applies_to": [
        "I1",
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "US-03",
      "text": "2021年11月18日，USTR终止对法国DST的301报复行动。",
      "type": "行动",
      "source_id": "S05",
      "quote": "USTR will monitor implementation of the removal of these countries' DSTs as provided for under Pillar 1",
      "applies_to": [
        "I4"
      ],
      "usable_by": "us"
    },
    {
      "fact_id": "ALL-03",
      "text": "2023年10月11日，OECD支柱一金额A多边公约开放签署。",
      "type": "行动",
      "source_id": "S08",
      "quote": "Amount A",
      "applies_to": [
        "I3",
        "I5"
      ],
      "usable_by": "all"
    },
    {
      "fact_id": "FR-02",
      "text": "法国财政部说明，DST 自 2019 年 11 月起按预缴方式开征，依据 2018 年营收。",
      "type": "行动",
      "source_id": "S02",
      "quote": "acquitter un acompte en novembre 2019",
      "applies_to": [
        "I2"
      ],
      "usable_by": "fr"
    },
    {
      "fact_id": "FR-03",
      "text": "法国财政部列明 DST 覆盖定向广告、平台中介与在线数据销售三类服务。",
      "type": "立场",
      "source_id": "S02",
      "quote": "La taxe est calculée en appliquant un taux de 3 % sur le montant des sommes perçues",
      "applies_to": [
        "I1"
      ],
      "usable_by": "fr"
    }
  ],
  "timeline": [
    {
      "date": "2019-07-10",
      "event": "USTR 对法国 DST 发起 301 调查",
      "source_id": "S03"
    },
    {
      "date": "2019-07-24",
      "event": "法国通过数字服务税法律",
      "source_id": "S01"
    },
    {
      "date": "2019-12-06",
      "event": "USTR 认定 DST 歧视并提议最高 100% 关税",
      "source_id": "S11"
    },
    {
      "date": "2021-01-12",
      "event": "USTR 无限期暂停对法 301 关税",
      "source_id": "S04"
    },
    {
      "date": "2021-10-08",
      "event": "OECD 双支柱声明",
      "source_id": "S07"
    },
    {
      "date": "2021-10-21",
      "event": "美法/五国 DST 过渡协议",
      "source_id": "S06"
    },
    {
      "date": "2021-11-18",
      "event": "USTR 终止 301 报复",
      "source_id": "S05"
    },
    {
      "date": "2023-10-11",
      "event": "支柱一金额 A 多边公约开放签署",
      "source_id": "S08"
    }
  ],
  "events": [
    {
      "event_id": "EV-02",
      "title": "USTR 发起 301 调查",
      "date": "2019-07-10",
      "actors": [
        "us"
      ],
      "issue_ids": [
        "I4"
      ],
      "source_id": "S03",
      "effects": {
        "us": {
          "interest": 2,
          "image": -1
        },
        "fr": {
          "trust": -2
        }
      },
      "text": "美国依据301条款对法国数字服务税发起调查，指控其歧视美国平台企业，并启动公开听证与征求意见程序，为后续关税清单铺路，企业界开始游说。",
      "flavor": "关税清单是谈判桌的另一半。",
      "art": "assets/events/EV-02.jpg"
    },
    {
      "event_id": "EV-01",
      "title": "法国通过 DST",
      "date": "2019-07-24",
      "actors": [
        "fr"
      ],
      "issue_ids": [
        "I1",
        "I2"
      ],
      "source_id": "S01",
      "effects": {
        "fr": {
          "interest": 3,
          "image": 1
        },
        "us": {
          "interest": -2,
          "trust": -1
        }
      },
      "text": "法国通过法律设立3%数字服务税，对全球营收7.5亿欧元、法国营收2500万欧元以上的企业征税，并追溯至2019年初，平台企业强烈反对。",
      "flavor": "一笔税，掀翻了一张跨大西洋的桌子。",
      "art": "assets/events/EV-01.jpg"
    },
    {
      "event_id": "EV-03",
      "title": "301 认定与拟议报复",
      "date": "2019-12-06",
      "actors": [
        "us",
        "fr"
      ],
      "issue_ids": [
        "I1",
        "I4"
      ],
      "source_id": "S11",
      "effects": {
        "fr": {
          "interest": -3,
          "trust": -1
        },
        "us": {
          "image": -1
        }
      },
      "text": "美国认定法国数字服务税不合理、歧视美国企业，提议对63个税号、约24亿美元商品加征最高100%关税，并公开征求意见，清单覆盖农产品与奢侈品。",
      "flavor": "把税率写进酒标。",
      "art": "assets/events/EV-03.jpg"
    },
    {
      "event_id": "EV-08",
      "title": "301 关税无限期暂停",
      "date": "2021-01-12",
      "actors": [
        "us"
      ],
      "issue_ids": [
        "I4"
      ],
      "source_id": "S04",
      "effects": {
        "fr": {
          "trust": 1,
          "interest": 1
        },
        "us": {
          "image": 1
        }
      },
      "text": "USTR发布公告，原定1月6日生效的对法25%关税无限期暂停，把筹码留给OECD谈判，双方均未宣布撤税或撤关税，法国继续征税。",
      "flavor": "关税按下暂停键，谈判桌才腾出位置。",
      "art": "assets/events/EV-08.jpg"
    },
    {
      "event_id": "EV-04",
      "title": "OECD 双支柱声明",
      "date": "2021-10-08",
      "actors": [
        "us",
        "fr"
      ],
      "issue_ids": [
        "I3",
        "I5"
      ],
      "source_id": "S07",
      "effects": {
        "fr": {
          "interest": 3,
          "image": 2
        },
        "us": {
          "interest": 2
        }
      },
      "text": "OECD发布双支柱声明，把市场国征税权与全球最低税打包，为撤税与撤关税同时提供台阶，双方都称可接受，但都要求对方先动，谈判进入倒计时。",
      "flavor": "多边框架是给双边僵局的梯子。",
      "art": "assets/events/EV-04.jpg"
    },
    {
      "event_id": "EV-05",
      "title": "美法过渡协议",
      "date": "2021-10-21",
      "actors": [
        "us",
        "fr"
      ],
      "issue_ids": [
        "I1",
        "I5"
      ],
      "source_id": "S06",
      "effects": {
        "fr": {
          "interest": 2,
          "trust": 2
        },
        "us": {
          "interest": 2,
          "trust": 1
        }
      },
      "text": "美国与法、英、意、西、奥五国就DST过渡安排达成协议：支柱一生效后撤税，美国暂停301关税，争端被推入多边轨道，五国各自保留 DST。",
      "flavor": "谁先撤，成了最后一根稻草。",
      "art": "assets/events/EV-05.jpg"
    },
    {
      "event_id": "EV-06",
      "title": "USTR 终止报复",
      "date": "2021-11-18",
      "actors": [
        "us"
      ],
      "issue_ids": [
        "I4"
      ],
      "source_id": "S05",
      "effects": {
        "fr": {
          "trust": 2
        },
        "us": {
          "image": 1
        }
      },
      "text": "USTR终止对法国DST的301报复行动，关税不再恢复，法国则继续按过渡协议征收数字税，直到支柱一落地，双方各自宣布胜利。",
      "flavor": "关税撤了，税还在。",
      "art": "assets/events/EV-06.jpg"
    },
    {
      "event_id": "EV-07",
      "title": "支柱一公约签署",
      "date": "2023-10-11",
      "actors": [
        "us",
        "fr"
      ],
      "issue_ids": [
        "I3",
        "I5"
      ],
      "source_id": "S08",
      "effects": {
        "fr": {
          "interest": 2
        },
        "us": {
          "interest": 1
        }
      },
      "text": "OECD支柱一金额A多边公约开放签署，征税权分配终于有了文本依据，但批准程序仍待各国议会，DST 的去留继续悬着，企业仍要面对双重规则。",
      "flavor": "多边方案终于有了文本。",
      "art": "assets/events/EV-07.jpg"
    }
  ],
  "endings": [
    {
      "ending_id": "E01",
      "title": "双支柱式妥协",
      "type": "full",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT"
        ],
        "clauses": {
          "I1": {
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
          },
          "I4": {
            "op": "in",
            "value": [
              "O3",
              "O4"
            ]
          }
        },
        "signatories_min": 2
      },
      "summary": "DST 调整，支柱一落地。",
      "epilogue": "法国把 DST 并入多边框架，美国撤下 301 关税、改为与 OECD 进程挂钩，双方都宣称保住了核心：巴黎保住了征税权，华盛顿保住了「不再单边」。这正是 2021-10-21 五国过渡协议与 11-18 USTR 终止报复的逻辑——撤税换撤税，把争议搬进 OECD 的会议室。",
      "unlock_hint": "在税率、征税权与关税上同时找到交换。",
      "rarity": "common"
    },
    {
      "ending_id": "E02",
      "title": "单边征税 + 报复",
      "type": "collapse",
      "condition": {
        "terminal": [
          "WITHDRAWAL"
        ],
        "clauses": {
          "I1": {
            "op": "==",
            "value": "O1"
          },
          "I4": {
            "op": "==",
            "value": "O1"
          }
        }
      },
      "summary": "美国加税，法国不退。",
      "epilogue": "DST 与 301 关税同时生效，跨大西洋贸易摩擦升级。2019 年 12 月的报复清单已经点到葡萄酒、手袋与奶酪；真加征，法国农业与奢侈品先受伤，美国科技企业也躲不开对等反制。双方都赢了口号，输了生意。",
      "unlock_hint": "让双方都选择硬碰硬。",
      "rarity": "common"
    },
    {
      "ending_id": "E03",
      "title": "过渡期安排",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I5": {
            "op": "in",
            "value": [
              "O2",
              "O3"
            ]
          }
        }
      },
      "summary": "DST 暂停 2 年，等 OECD。",
      "epilogue": "把难题推给多边进程：法国保留 DST 至支柱一落地，美国暂停报复两年。这是 2021 年协议的真实结构——不是解决，是延期；不是撤税，是「等到那天再说」。延期到期后若支柱一仍未批准，争端会原样回来，这也是当年协议里最真实的一句潜台词。",
      "unlock_hint": "只谈成过渡期。",
      "rarity": "common"
    },
    {
      "ending_id": "E04",
      "title": "谈判破裂",
      "type": "deadlock",
      "condition": {
        "terminal": [
          "DEADLOCK"
        ]
      },
      "summary": "无协议，301 报复生效。",
      "epilogue": "谈判没有结果，关税与 DST 继续并行。2019 到 2021 年间这种状态持续了很久：301 调查在走程序，DST 在收税，OECD 在开会，三方都不肯先动。僵局的成本由跨境平台与两国消费者分摊，谁也没有赢。",
      "unlock_hint": "让谈判无新报价。",
      "rarity": "common"
    },
    {
      "ending_id": "E05",
      "title": "有限市场国征税",
      "type": "partial",
      "condition": {
        "terminal": [
          "PARTIAL_AGREEMENT"
        ],
        "clauses": {
          "I3": {
            "op": "==",
            "value": "O2"
          }
        }
      },
      "summary": "法国接受缩水版征税权。",
      "epilogue": "法国接受缩水版征税权：只对超大型、高利润企业按剩余利润分配，税基比 DST 窄得多。这正是支柱一金额 A 的落地形态——征税权从「按销售额」退到「按剩余利润」，巴黎拿到面子，华盛顿拿到里子，企业拿到一张更复杂的税表。",
      "unlock_hint": "把征税权降到「有限市场国」",
      "rarity": "rare"
    },
    {
      "ending_id": "E06",
      "title": "最低税 + 征税权分配",
      "type": "full",
      "condition": {
        "terminal": [
          "FULL_AGREEMENT"
        ],
        "clauses": {
          "I3": {
            "op": "in",
            "value": [
              "O3",
              "O4"
            ]
          },
          "I5": {
            "op": "==",
            "value": "O3"
          }
        }
      },
      "summary": "一揽子协议，DST 与支柱一同步。",
      "epilogue": "DST、征税权与 15% 全球最低税打包成一份方案：法国撤税、美国不报复、跨国公司补税。支柱一管征税权分配，支柱二管最低税，两者互为条件——这也是 2021 年双支柱声明之后各国谈判的真实骨架：对法国是把单边税换成多边税，对美国是把报复换成规则。",
      "unlock_hint": "把征税权与过渡期绑成一揽子",
      "rarity": "rare"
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
      "summary": "五项议题全部未形成新约定，DST 与报复关税维持原样。",
      "epilogue": "五项议题逐项表决，没有一项跨过双方一致的门槛。双方仍然签了字，但内容只有「确认现状、下轮再议」：法国的数字服务税照旧征收，美国的 301 报复清单照旧挂着，追溯期与过渡期都没有着落。市场把这份文本读成「一年内不会有变化」，企业继续两头计提。",
      "unlock_hint": "各项议题全部未通过、仍完成签署",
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
      "summary": "部分议题写进新安排，其余维持现状。",
      "epilogue": "有的议题谈成了，有的停在原样。最终文本是「一半新、一半旧」：谈成的部分（税率、追溯期或征税权）立刻生效，没谈成的部分明确标注维持现状。巴黎和华盛顿都能说自己拿到了东西，也都被对方指出让步不够。",
      "unlock_hint": "部分议题通过、其余维持现状并完成签署",
      "rarity": "common"
    }
  ],
  "coach_notes": [
    {
      "issue_id": "I1",
      "leverage": "法国最在意征税权，不在3%税率；用 I3 换 I1。",
      "common_mistake": "一上来要求法国取消DST，直接触发主权红线。",
      "specific_advice": "先给 I3=O3（按销售额分配），再要求 I1 从 O1 降到 O2；不要先碰 I2。",
      "if_rejected": "改打包 I1+I5，用过渡期换降税。",
      "red_flag": "法国如果坚持 I1=O1 且不谈 I3，说明它准备硬扛关税。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "DST 税率与门槛",
        "from": "O1",
        "to": "O2",
        "why": "以征税权不动换降税",
        "cost": {
          "ap": 1,
          "concession": "I3 保持 O3"
        },
        "fallback": {
          "card_id": "issue_bundle",
          "clause": "DST 税率与门槛",
          "to": "O3"
        },
        "expected": "先把税率谈下来"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "追溯期是法国财政部的账面收入，不是华盛顿的核心关切；美国真正在意的是「是否承认 2019 年起存在征税权」。",
      "common_mistake": "把 I2 当独立议题死磕一整轮，AP 花光，I4 的报复关税还停在 O2 没动。",
      "specific_advice": "用 issue_bundle 卡把「追溯期」从 O1 让到 O3（部分追溯），同一份文本要求 I4 从 O2 退到 O1 之外——即「立即加征」改「暂停 1 年」。",
      "if_rejected": "改 conditional_concession：I2 守 O3，换 I1 从 O1 到 O3（仅对超大型平台），把税基缩小当补偿。",
      "red_flag": "美方要求 I2 写「不追溯」(O2)，同时要求 I4 立即加征 (O1)，说明它要的是政治姿态，不是交换。",
      "apply_hint": {
        "card_id": "issue_bundle",
        "clause": "追溯期",
        "from": "O1",
        "to": "O3",
        "why": "用部分追溯换报复关税暂停",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O2"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "追溯期",
          "to": "O3"
        },
        "expected": "形成可提交报价，不自动提交"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "法国可以用「部分追溯」换美国撤下葡萄酒与奢侈品的报复清单——清单上的州，恰好是华盛顿的票仓。",
      "common_mistake": "为了显得「合作」直接让到 O2（不追溯），却没换到 I4，等于白送一年预算收入且国内挨骂。",
      "specific_advice": "先用 demand_basis 卡引用 S01（法律原文）把 O1 钉成现状，再用 issue_split 把 2020 与 2021 拆开：2020 追溯、2021 不追溯。",
      "if_rejected": "退到 O3，并要求 I5 从 O3 到 O2（过渡至 2025），把时间表写成对价。",
      "red_flag": "美方开始引用 301 法定复审时限（4 年），说明它在等程序节点，不是等你的条款。",
      "apply_hint": {
        "card_id": "issue_split",
        "clause": "追溯期",
        "from": "O1",
        "to": "O3",
        "why": "把追溯期按年度拆开，换时间表",
        "cost": {
          "ap": 1,
          "concession": "I5 到 O2"
        },
        "fallback": {
          "card_id": "demand_basis",
          "clause": "追溯期",
          "to": "O1"
        },
        "expected": "把金额争议拆成年度安排"
      }
    },
    {
      "issue_id": "I2",
      "leverage": "追溯期直接决定法国 2020 年预算收入，财政部不会轻易放；这反而让它成为可用来换「支柱一时间表」的硬筹码。",
      "common_mistake": "在 I2 上主动提「取消追溯」，国内舆论反弹，代表团的授权当场被收回。",
      "specific_advice": "用 anchor_offer 先锚 O3（部分追溯），把 O1 留作最后一轮让步；同时把 I3 走到 O2（有限市场国征税）作为配套。",
      "if_rejected": "用 mediation 卡引入 OECD 秘书处技术意见，把 I2 挂到 I5 的支柱一时间表上。",
      "red_flag": "美方把 I2 与 I1 捆绑，要求「先撤税再谈追溯」，说明它要整体否决 DST。",
      "apply_hint": {
        "card_id": "anchor_offer",
        "clause": "追溯期",
        "from": "O1",
        "to": "O3",
        "why": "先锚部分追溯，把全额追溯留作让步",
        "cost": {
          "ap": 1,
          "concession": "I3 到 O2"
        },
        "fallback": {
          "card_id": "mediation",
          "clause": "追溯期",
          "to": "O3"
        },
        "expected": "把追溯期锚在可接受区间"
      }
    },
    {
      "issue_id": "I3",
      "leverage": "美国真正怕的是歧视性征税权；用「有限市场国」换撤税。",
      "common_mistake": "把 I3 直接压到 O1，法国不会签。",
      "specific_advice": "先提 O2，附「仅对超大型平台」；给美国一个非歧视的表述。",
      "if_rejected": "退到 O2+O3 混合，按业务线分配。",
      "red_flag": "美国如果坚持 O1，说明它不打算接受任何市场国征税。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "市场国征税权",
        "from": "O3",
        "to": "O2",
        "why": "缩水版征税权换降税",
        "cost": {
          "ap": 1,
          "concession": "I1 到 O2"
        },
        "fallback": {
          "card_id": "issue_split",
          "clause": "市场国征税权",
          "to": "O3"
        },
        "expected": "给美国非歧视表述"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "301关税是美国的杠杆，也是法国的痛点；用暂停换撤税。",
      "common_mistake": "先取消关税，失去对法国的压力。",
      "specific_advice": "先给 O2 暂停1年，绑定 I1 降税；不要先给 O3。",
      "if_rejected": "改 O4 与OECD挂钩，把关税与多边进度绑定。",
      "red_flag": "美国如果坚持 O1 立即加征，说明它想升级。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "301 报复关税",
        "from": "O1",
        "to": "O2",
        "why": "用暂停一年换降税",
        "cost": {
          "ap": 1,
          "concession": "I1 到 O2"
        },
        "fallback": {
          "card_id": "issue_bundle",
          "clause": "301 报复关税",
          "to": "O3"
        },
        "expected": "关税暂停与降税写进同一段"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "过渡期是双方都能接受的台阶；法国要同步，美国要时间表。",
      "common_mistake": "写「立即撤税」，法国无法接受。",
      "specific_advice": "用 O3 与支柱一同步，附「2025 前完成」；给美国一个时间表。",
      "if_rejected": "退到 O2 过渡至2025，不写同步。",
      "red_flag": "法国如果拒绝任何时间表，说明它在拖。",
      "apply_hint": {
        "card_id": "anchor_offer",
        "clause": "过渡期与多边衔接",
        "from": "O1",
        "to": "O3",
        "why": "把撤税挂在支柱一上",
        "cost": {
          "ap": 1,
          "concession": "I2 到 O3"
        },
        "fallback": {
          "card_id": "mediation",
          "clause": "过渡期与多边衔接",
          "to": "O2"
        },
        "expected": "给美国一个可核对的日期"
      }
    },
    {
      "issue_id": "I1",
      "leverage": "3% 是政治符号，2% 才是可交易区间；法国的底线是「不取消」，不是「不减」。",
      "common_mistake": "直接把 I1 从 O1 让到 O3（仅超大型平台），却没换到 I4 的取消，等于替美方完成了国内政治目标。",
      "specific_advice": "用 conditional_concession 卡把「DST 税率与门槛」从 O1 降到 O2，条件写死 I4 从 O2 到 O3（取消 301 关税）；一次只降一档，O3 留到第三轮。",
      "if_rejected": "退回 O1 不动，改 issue_bundle 把 I2 的 O3（部分追溯）与 I5 的 O3（与支柱一同步）捆一起，换 I4 到 O3。",
      "red_flag": "美方只谈 I1、拒绝把 I4 写进同一段文本，说明它要的是先行撤税，不是交换。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "DST 税率与门槛",
        "from": "O1",
        "to": "O2",
        "why": "用一档降税换取消关税",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O3"
        },
        "fallback": {
          "card_id": "issue_bundle",
          "clause": "DST 税率与门槛",
          "to": "O1"
        },
        "expected": "把降税与撤关税写进同一份文本"
      }
    },
    {
      "issue_id": "I3",
      "leverage": "I3 是法国的红线，也是美国最怕的歧视性征税权；把「按销售额分配」拆成两层，比直接退到 O2 值钱。",
      "common_mistake": "为换撤税先把 I3 让到 O2（有限市场国），I1 却还停在 O1，国内会读成税权与关税两头空。",
      "specific_advice": "用 issue_split 卡把「市场国征税权」拆开：超大型平台维持 O3（按销售额分配），其余按 O2（有限市场国），同一份文本要求 I4 从 O2 到 O3。",
      "if_rejected": "改用 mediation 卡引入 OECD 秘书处技术意见，把 I3 挂到 I5 的支柱一时间表，避免单独让步。",
      "red_flag": "美方要求 I3=O1（仅来源地征税）且拒绝在文本里出现「市场国」，说明它要否定征税权本身。",
      "apply_hint": {
        "card_id": "issue_split",
        "clause": "市场国征税权",
        "from": "O3",
        "to": "O2",
        "why": "分层征税权换撤关税",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O3"
        },
        "fallback": {
          "card_id": "mediation",
          "clause": "市场国征税权",
          "to": "O3"
        },
        "expected": "把征税权拆成两层再换关税"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "取消关税比暂停关税更能让华盛顿向国会交代；法国用「支柱一生效即撤税」给它一个台阶。",
      "common_mistake": "只要求取消关税却不给撤税路径，美方无法对国内解释，只能守住 O2（暂停 1 年）。",
      "specific_advice": "用 issue_bundle 卡把「301 报复关税」从 O2 推到 O3（取消），捆绑 I5 的 O3（与支柱一同步），文本里写「支柱一生效即撤 DST」。",
      "if_rejected": "退到 O4（与 OECD 挂钩），保留暂停，但要求附件写「2025-12-31 前完成多边批准」。",
      "red_flag": "美方把 I4 从 O2 拉回 O1（立即加征），说明它准备用关税逼法国先撤税。",
      "apply_hint": {
        "card_id": "issue_bundle",
        "clause": "301 报复关税",
        "from": "O2",
        "to": "O3",
        "why": "撤关税换同步撤税",
        "cost": {
          "ap": 1,
          "concession": "I5 到 O3"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "301 报复关税",
          "to": "O4"
        },
        "expected": "撤关税与撤税写进同一段"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "过渡期是双方唯一都能宣称胜利的条款：法国要「同步」，美国要「日期」，写在同一句里就能成交。",
      "common_mistake": "接受 O1（立即撤 DST），等于在支柱一落地前先交枪，国内与欧盟都会反对。",
      "specific_advice": "用 anchor_offer 卡把「过渡期与多边衔接」从 O3 让到 O2（过渡至 2025），附件写「支柱一批准即恢复 O3」，换 I4 到 O3。",
      "if_rejected": "守住 O3，改用 mediation 卡把时间表交 OECD 秘书处核定，避免双边对表。",
      "red_flag": "美方要求「撤税在前、支柱一在后」且拒绝写具体日期，说明它想把过渡期变成单方义务。",
      "apply_hint": {
        "card_id": "anchor_offer",
        "clause": "过渡期与多边衔接",
        "from": "O3",
        "to": "O2",
        "why": "用日落条款换撤关税",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O3"
        },
        "fallback": {
          "card_id": "mediation",
          "clause": "过渡期与多边衔接",
          "to": "O3"
        },
        "expected": "把同步与日期写进同一句"
      }
    },
    {
      "issue_id": "I1",
      "leverage": "税率每年可重估，法国可以接受 2% 但只给两年，把问题推到下一次立法。",
      "common_mistake": "接受永久降至 2%，等于拿税率换一个口头承诺，国内无法交代。",
      "specific_advice": "用 performance_node 卡把「DST 税率与门槛」从 O1 降到 O2，节点写「2023 年重估，支柱一未生效则恢复 3%」，换 I4 到 O3。",
      "if_rejected": "维持 O1，改 issue_bundle 把 I2 的部分追溯与 I5 的同步绑一起。",
      "red_flag": "美方要求「永久 2% 或取消」，说明它不接受日落条款。",
      "apply_hint": {
        "card_id": "performance_node",
        "clause": "DST 税率与门槛",
        "from": "O1",
        "to": "O2",
        "why": "用日落条款换撤关税",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O3"
        },
        "fallback": {
          "card_id": "issue_bundle",
          "clause": "DST 税率与门槛",
          "to": "O1"
        },
        "expected": "把降税写成有期限的"
      }
    },
    {
      "issue_id": "I3",
      "leverage": "市场国征税权的落点是金额 A 的门槛（全球营收 200 亿欧元、利润率 10%）；法国可以用「支持门槛下调」换美国接受 O3。",
      "common_mistake": "只争「按销售额分配」四个字、不谈门槛，美方无法评估影响，直接拒绝。",
      "specific_advice": "用 conditional_concession 卡把「市场国征税权」守在 O3，条件是美方接受金额 A 门槛降到 100 亿欧元，并配 I2 到 O3。",
      "if_rejected": "退到 O2，但要求把「按销售额分配」保留在欧盟层面。",
      "red_flag": "美方只谈 O1 且拒绝讨论金额 A 门槛，说明它要否定征税权本身。",
      "apply_hint": {
        "card_id": "conditional_concession",
        "clause": "市场国征税权",
        "from": "O1",
        "to": "O3",
        "why": "用门槛下调换征税权",
        "cost": {
          "ap": 1,
          "concession": "I2 到 O3"
        },
        "fallback": {
          "card_id": "issue_bundle",
          "clause": "市场国征税权",
          "to": "O2"
        },
        "expected": "把征税权与门槛绑一起"
      }
    },
    {
      "issue_id": "I4",
      "leverage": "301 清单里有奶酪、葡萄酒、手袋，正好是法国农业与奢侈品选区；「清单收窄」比「全面取消」更容易成交。",
      "common_mistake": "一上来要求全部取消，美方无法向国会解释，只能维持 O2。",
      "specific_advice": "用 issue_split 卡把「301 报复关税」拆成清单与税率：税率维持 O2（暂停 1 年），清单从 63 个税号缩到 20 个，换 I1 维持 O1。",
      "if_rejected": "退到 O4（与 OECD 挂钩），但要求写「2025 年前完成」。",
      "red_flag": "美方坚持 O1（立即加征）且拒绝缩清单，说明它要用关税逼法国先撤税。",
      "apply_hint": {
        "card_id": "issue_split",
        "clause": "301 报复关税",
        "from": "O1",
        "to": "O2",
        "why": "用清单收窄换税率不动",
        "cost": {
          "ap": 1,
          "concession": "I1 停在 O1"
        },
        "fallback": {
          "card_id": "conditional_concession",
          "clause": "301 报复关税",
          "to": "O4"
        },
        "expected": "把清单与税率分开谈"
      }
    },
    {
      "issue_id": "I5",
      "leverage": "过渡期长度可以换「审查机制」：接受 2025 年截止，但要求每年 OECD 审查一次，把撤税变成有条件的。",
      "common_mistake": "接受「固定日期、无审查」，到期就只能撤税，没有回退抓手。",
      "specific_advice": "用 performance_node 卡把「过渡期与多边衔接」从 O3 改为 O2（过渡至 2025），节点写「每年 6 月 OECD 审查一次」，换 I4 到 O3。",
      "if_rejected": "守住 O3，改 mediation 由 OECD 秘书处核定时间表。",
      "red_flag": "美方要求「固定日期、无审查」，说明它想把撤税变成硬义务。",
      "apply_hint": {
        "card_id": "performance_node",
        "clause": "过渡期与多边衔接",
        "from": "O3",
        "to": "O2",
        "why": "用年度审查换过渡期",
        "cost": {
          "ap": 1,
          "concession": "I4 到 O3"
        },
        "fallback": {
          "card_id": "mediation",
          "clause": "过渡期与多边衔接",
          "to": "O3"
        },
        "expected": "把审查写进时间表"
      }
    }
  ]
};
