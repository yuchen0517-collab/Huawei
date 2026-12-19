window.CASE_DATA = {
  "case": {
    "case_id": "us-france-dst-2021",
    "title": "2019·美法数字服务税争端：301 报复与征税权",
    "case_type_label": "史料局·双边",
    "decision_point": "2021-10-21 美法 DST 过渡协议前夜",
    "max_rounds": 16
  },
  "parties": [
    {
      "party_id": "us",
      "seat": "美国（USTR/财政部）",
      "short": "美国",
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
            "cite": "Initiation of a Section 301 Investigation of France's Digital Services Tax · 2019-07-10"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "DST 税率与门槛",
            "target": "取消 DST",
            "weight": 30
          },
          {
            "issue": "追溯期",
            "target": "不追溯",
            "weight": 20
          },
          {
            "issue": "市场国征税权",
            "target": "有限市场国征税",
            "weight": 20
          },
          {
            "issue": "301 报复关税",
            "target": "与 OECD 挂钩",
            "weight": 20
          },
          {
            "issue": "过渡期与多边衔接",
            "target": "过渡至 2025",
            "weight": 10
          }
        ],
        "redlines": [
          {
            "issue": "DST 税率与门槛",
            "reason": "不接受维持3%的单边税",
            "hard": true
          },
          {
            "issue": "市场国征税权",
            "reason": "不接受按销售额分配征税权",
            "hard": true
          }
        ],
        "batna": {
          "utility": 42,
          "description": "对法国商品加征301关税，DST继续。",
          "basis": "USTR已准备报复清单。"
        },
        "hidden_task": "用关税暂停换取法国撤税，同时把问题推回OECD。",
        "priority_ranking": [
          "DST 税率与门槛",
          "市场国征税权",
          "301 报复关税",
          "追溯期",
          "过渡期与多边衔接"
        ],
        "win_condition": "法国承诺撤税或降至仅覆盖超大型平台，美国暂停关税。"
      }
    },
    {
      "party_id": "fr",
      "seat": "法国（财政部/数字事务部）",
      "short": "法国",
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
            "cite": "法国 DST 法条（参议院通过文本，Art. 299） · 2019-07-24"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "DST 税率与门槛",
            "target": "维持 3%",
            "weight": 30
          },
          {
            "issue": "追溯期",
            "target": "追溯至 2019",
            "weight": 15
          },
          {
            "issue": "市场国征税权",
            "target": "按销售额分配",
            "weight": 25
          },
          {
            "issue": "301 报复关税",
            "target": "取消",
            "weight": 15
          },
          {
            "issue": "过渡期与多边衔接",
            "target": "与支柱一同步",
            "weight": 15
          }
        ],
        "redlines": [
          {
            "issue": "DST 税率与门槛",
            "reason": "不接受完全取消DST",
            "hard": true
          },
          {
            "issue": "市场国征税权",
            "reason": "必须保留市场国征税权",
            "hard": true
          }
        ],
        "batna": {
          "utility": 45,
          "description": "维持DST并承受美国关税，等待OECD。",
          "basis": "法国公开表示不撤税。"
        },
        "hidden_task": "把DST并入OECD支柱一，避免单方面撤税。",
        "priority_ranking": [
          "市场国征税权",
          "DST 税率与门槛",
          "过渡期与多边衔接",
          "301 报复关税",
          "追溯期"
        ],
        "win_condition": "保住市场国征税权，DST 只在多边方案落地后调整。"
      }
    }
  ]
};
